/**
 * 1409-proxy.js — Cloudflare Worker: proxy CORS con reenvío de cabeceras y
 * resolución opcional de challenges (Cloudflare + DataDome con 2Captcha).
 *
 * Flujo:
 *   1. GET /?url=https%3A%2F%2F... (o /?url={url}).
 *   2. Reenvía la petición con las cabeceras del perfil BPC que el lector
 *      envía en `X-1409-Forward-Headers` (JSON: User-Agent, Referer,
 *      X-Forwarded-For, headers_custom...).
 *   3. Si el HTML recibido es un challenge de Cloudflare ("Just a moment...",
 *      "Performing security verification", "cf-browser-verification"...) y
 *      existe el binding `BROWSER` (Browser Run), repite la carga con un
 *      navegador headless (Quick Action `content`).
 *   4. Si el HTML recibido es un CAPTCHA de DataDome (`captcha-delivery.com`)
 *      y los secrets `CAPTCHA_KEY` (API key de 2Captcha) y `CAPTCHA_PROXY`
 *      (proxy para 2Captcha, p. ej. `http://user:pass@host:port`) están
 *      configurados, resuelve el captcha con 2Captcha (API v2,
 *      `DataDomeSliderTask`) y recarga la página con la cookie `datadome`
 *      resultante en un navegador headless (`env.BROWSER.script(...)`,
 *      Playwright) para obtener el artículo.
 *   5. Responde con CORS abierto (`Access-Control-Allow-Origin: *`).
 *
 * Despliegue (una sola vez, ~2 min, plan gratuito):
 *   1. https://dash.cloudflare.com → Workers & Pages → Create Worker.
 *   2. Pega este archivo como código y Deploy.
 *   3. (Opcional, para sitios con challenge) Settings → Bindings → Add
 *      binding → Browser Run → nombre `BROWSER` → Deploy. Pon
 *      compatibility_date >= 2026-03-24 (usa quickAction/script).
 *   4. (Opcional, para DataDome) Settings → Variables and Secrets → Add
 *      variable → tipo Secret → nombre `CAPTCHA_KEY` → pega tu API key de
 *      2Captcha. Añade también el secret `CAPTCHA_PROXY` con un proxy
 *      (`http://user:pass@host:port` o `socks5://...`), que 2Captcha exige
 *      para `DataDomeSliderTask` → Deploy.
 *   5. En el lector: Opciones → Proxy CORS → pega
 *      https://<nombre>.<tu-subdominio>.workers.dev/?url={url} → Guardar.
 *
 * Nota: el plan gratuito de Workers permite 100 000 peticiones/día; Browser
 * Run y 2Captcha tienen cuota/precio propios. La URL es pública: no la uses
 * para secretos.
 */

const UA_DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'X-1409-Forward-Headers, Content-Type',
  'Access-Control-Expose-Headers':
    'X-1409-Final-Url, X-1409-Status, X-1409-Render, X-1409-Render-Error, X-1409-Captcha',
  'Access-Control-Max-Age': '86400',
};

/** Cabeceras que el perfil BPC puede fijar (nunca se reenvían cookies ni auth del cliente). */
const ALLOWED_FORWARD = new Set([
  'user-agent',
  'referer',
  'x-forwarded-for',
  'accept-language',
  'ismobileapp',
  'platform',
  'renderingkind',
  'x-requested-with',
]);

/** Señales de que el HTML es una página de challenge de Cloudflare (no el artículo). */
const CHALLENGE_RE =
  /just a moment|performing security verification|cf-browser-verification|challenge-platform|cf_chl_|checking your browser|verify you are human|enable javascript and cookies/i;

/** Señales de que el HTML es el CAPTCHA de DataDome (no el artículo). */
const DATADOME_RE = /captcha-delivery\.com|geo\.captcha-delivery\.com|dd\.captcha-delivery/i;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function parseForwardHeaders(request) {
  const raw = request.headers.get('X-1409-Forward-Headers');
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && ALLOWED_FORWARD.has(k.toLowerCase())) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function targetFromRequest(request) {
  const u = new URL(request.url);
  let target = u.searchParams.get('url');
  if (!target) {
    // También acepta /?<encoded-url> o el formato "prefijo" (?url=...)
    const keys = [...u.searchParams.keys()];
    target = keys.length ? u.searchParams.get(keys[0]) : null;
  }
  if (!target) return null;
  try {
    const t = new URL(target);
    if (t.protocol !== 'http:' && t.protocol !== 'https:') return null;
    return t;
  } catch {
    return null;
  }
}

function isChallenge(html, status) {
  // Un challenge de Cloudflare suele llegar como 403/503, pero también puede
  // llegar como 200 con el HTML del challenge; mirar siempre las señales.
  if (status >= 400 && status !== 403 && status !== 503) return false;
  return CHALLENGE_RE.test(html.slice(0, 8000));
}

function isDataDome(html) {
  return typeof html === 'string' && DATADOME_RE.test(html.slice(0, 20000));
}

/** Extrae el `src` del iframe del captcha de DataDome (y si es t=fe o t=bv). */
function extractDataDomeCaptchaUrl(html) {
  if (!html) return null;
  // 1) iframe src="https://geo.captcha-delivery.com/captcha/?..."
  const iframe = html.match(
    /<iframe[^>]+src=["']([^"']*captcha-delivery\.com\/captcha\/[^"']+)["']/i,
  );
  if (iframe) {
    const raw = iframe[1].replace(/&amp;/g, '&');
    return new URL(raw, 'https://geo.captcha-delivery.com/').href;
  }
  // 2) dd = { ... 'host': 'geo.captcha-delivery.com', ... }
  const dd = html.match(/var\s+dd\s*=\s*(\{[\s\S]*?\})\s*;/);
  if (dd) {
    try {
      const obj = JSON.parse(dd[1].replace(/'/g, '"'));
      if (obj && obj.cid && obj.host) {
        const q = new URLSearchParams();
        q.set('initialCid', obj.cid);
        if (obj.hsh) q.set('hash', obj.hsh);
        if (obj.cookie) q.set('cid', obj.cookie);
        if (obj.t) q.set('t', obj.t);
        if (obj.s) q.set('s', obj.s);
        if (obj.e) q.set('e', obj.e);
        if (obj.dm) q.set('dm', obj.dm);
        if (obj.referer) q.set('referer', obj.referer);
        return `https://${obj.host}/captcha/?${q.toString()}`;
      }
    } catch {
      /* seguir con búsqueda simple */
    }
  }
  // 3) cualquier URL de captcha suelta en el HTML
  const loose = html.match(/https?:\/\/[^"'\s<>]*captcha-delivery\.com\/captcha\/[^"'\s<>]+/i);
  return loose ? loose[0].replace(/&amp;/g, '&') : null;
}

function buildUpstreamHeaders(forward) {
  const headers = new Headers();
  headers.set('User-Agent', forward['User-Agent'] || forward['user-agent'] || UA_DESKTOP);
  headers.set('Accept', 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8');
  headers.set(
    'Accept-Language',
    forward['Accept-Language'] || forward['accept-language'] || 'es-ES,es;q=0.9,en;q=0.8',
  );
  for (const [k, v] of Object.entries(forward)) {
    headers.set(k, v);
  }
  return headers;
}

async function fetchDirect(target, forward) {
  try {
    const upstream = await fetch(target.href, {
      method: 'GET',
      headers: buildUpstreamHeaders(forward),
      redirect: 'follow',
      cf: { cacheTtl: 60, cacheEverything: true },
    });
    const body = await upstream.text();
    return {
      html: body,
      status: upstream.status,
      contentType: upstream.headers.get('content-type') || 'text/html; charset=utf-8',
      finalUrl: upstream.url || target.href,
      rendered: false,
    };
  } catch (err) {
    return { error: `No se pudo alcanzar el destino: ${err.message}` };
  }
}

/** Acepta respuestas de quickAction/script que pueden venir como JSON o como HTML/texto. */
async function readActionResponse(resp) {
  const ct = resp.headers.get('content-type') || '';
  const text = await resp.text();
  if (ct.includes('application/json') || text.trimStart().startsWith('{')) {
    try {
      const data = JSON.parse(text);
      return { json: data, text };
    } catch {
      return { text };
    }
  }
  return { text };
}

/**
 * Resuelve un challenge de Cloudflare con el binding Browser Run (`env.BROWSER`).
 * Usa Quick Action `content` (`env.BROWSER.quickAction('content', ...)`), que
 * devuelve el HTML ya renderizado. Requiere compatibility_date >= 2026-03-24.
 */
async function fetchWithBrowser(env, target, userAgent) {
  if (!env || !env.BROWSER) return { error: 'Sin binding BROWSER' };
  const browser = env.BROWSER;
  try {
    if (typeof browser.quickAction === 'function') {
      const payload = {
        url: target.href,
        gotoOptions: { waitUntil: 'networkidle0', timeout: 30000 },
      };
      if (userAgent) payload.userAgent = userAgent;
      const resp = await browser.quickAction('content', payload);
      if (!resp || !resp.ok) {
        return { error: `quickAction HTTP ${resp ? resp.status : '?'}` };
      }
      const { json: data, text } = await readActionResponse(resp);
      let html = text;
      if (data) {
        html = data.result ?? data.html ?? text;
        if (typeof html !== 'string') html = JSON.stringify(html);
      }
      if (!html) return { error: 'quickAction sin HTML' };
      return {
        html,
        status: 200,
        contentType: 'text/html; charset=utf-8',
        finalUrl: target.href,
        rendered: true,
      };
    }
    return {
      error: 'El binding no expone quickAction (¿compat date < 2026-03-24?)',
    };
  } catch (err) {
    return { error: String((err && err.message) || err).slice(0, 200) };
  }
}

// ---------------------------------------------------------------------------
// 2Captcha (DataDome)
// ---------------------------------------------------------------------------

/**
 * Resuelve el CAPTCHA de DataDome con 2Captcha usando la **API v2** (JSON),
 * que es la que soporta DataDome (`DataDomeSliderTask`, con proxy obligatorio).
 * Devuelve el valor de la cookie `datadome` o lanza un Error con el código de
 * 2Captcha (p. ej. ERROR_CAPTCHA_UNSOLVABLE).
 *
 * Nota: `DataDomeSliderTask` exige un proxy (`proxyType`, `proxyAddress`,
 * `proxyPort`). Aquí se toma del secret `CAPTCHA_PROXY` con el formato
 * `http://user:pass@host:port` (o `socks5://...`). Si no existe, se usa un
 * placeholder para que 2Captcha devuelva un error claro en vez de
 * ERROR_BAD_PARAMETERS.
 */
function parseProxyUrl(raw) {
  if (!raw) return null;
  let s = String(raw).trim();
  if (!/^[a-z0-9]+:\/\//i.test(s)) s = 'http://' + s;
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  const type = (u.protocol || '').replace(':', '').toLowerCase();
  const proxyType = type === 'socks5' ? 'socks5' : type === 'socks4' ? 'socks4' : 'http';
  const proxyAddress = u.hostname;
  const proxyPort = Number(u.port || (proxyType === 'http' ? 80 : 1080));
  if (!proxyAddress || !proxyPort) return null;
  const out = { proxyType, proxyAddress, proxyPort };
  if (u.username) out.proxyLogin = decodeURIComponent(u.username);
  if (u.password) out.proxyPassword = decodeURIComponent(u.password);
  return out;
}

async function solveDataDomeWith2Captcha({ captchaUrl, pageUrl, userAgent, apiKey, proxy, browser }) {
  // El `captchaUrl` debe ser `t=fe` (no `t=bv`). Si el HTML que dio DataDome a
  // Browser Run traía `t=bv` (IP de Cloudflare marcada), pedimos a `browser`
  // que cargue la página a través del proxy (IP no marcada) y extraiga de ahí
  // la URL del captcha.
  let finalCaptchaUrl = captchaUrl;
  let finalUserAgent = userAgent;
  let probe = null;
  let probeNote = '';
  if (/[?&]t=bv(&|$)/.test(captchaUrl) && typeof browser === 'function') {
    try {
      probe = await browser();
      if (probe && probe.captchaUrl && !/[?&]t=bv(&|$)/.test(probe.captchaUrl)) {
        finalCaptchaUrl = probe.captchaUrl;
        if (probe.userAgent) finalUserAgent = probe.userAgent;
        probeNote = 'proxy-fe';
      } else {
        probeNote = 'proxy-fail:' + JSON.stringify(probe || {}).slice(0, 220);
      }
    } catch (e) {
      probeNote = 'proxy-err:' + String((e && e.message) || e).slice(0, 100);
    }
  }
  const task = {
    type: 'DataDomeSliderTask',
    websiteURL: pageUrl,
    captchaUrl: finalCaptchaUrl,
    userAgent: finalUserAgent,
    ...(proxy || { proxyType: 'http', proxyAddress: '0.0.0.0', proxyPort: 80 }),
  };
  const createResp = await fetch('https://api.2captcha.com/createTask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientKey: apiKey, task }),
  });
  const createData = await createResp.json().catch(() => null);
  if (!createData || createData.errorId !== 0 || !createData.taskId) {
    const code = createData && createData.errorCode;
    const msg =
      (code ? `${code}${createData.errorDescription ? ' (' + createData.errorDescription + ')' : ''}` : '') ||
      (createData && createData.errorDescription) ||
      `HTTP ${createResp.status} ${JSON.stringify(createData || {}).slice(0, 120)}`;
    // Diagnóstico: código de error, t= de la URL enviada y resultado del probe por proxy.
    const tUsed = (/[?&]t=([a-z]+)/.exec(finalCaptchaUrl) || [])[1] || '?';
    throw new Error(`2captcha createTask: ${msg} | t=${tUsed} ${probeNote}`);
  }
  const taskId = createData.taskId;

  // Polling: DataDome tarda ~10-60 s en resolverse.
  for (let i = 0; i < 36; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const resResp = await fetch('https://api.2captcha.com/getTaskResult', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientKey: apiKey, taskId }),
    });
    const resData = await resResp.json().catch(() => null);
    if (!resData) continue;
    if (resData.errorId && resData.errorId !== 0) {
      throw new Error(
        `2captcha getTaskResult: ${resData.errorCode || resData.errorDescription || 'error'}`,
      );
    }
    if (resData.status === 'ready') {
      // solution.cookie: "datadome=...; Max-Age=...; Domain=...; Path=/; ..."
      const raw = String((resData.solution && resData.solution.cookie) || '');
      const m = raw.match(/datadome=([^;]+)/);
      if (!m) throw new Error('2captcha: respuesta sin cookie datadome');
      // Si el captcha se resolvió a través del proxy, usamos también su UA.
      return { cookie: m[1], userAgent: finalUserAgent };
    }
    // status === 'processing' → seguir esperando
  }
  throw new Error('2captcha: timeout esperando la solución');
}

/**
 * Carga la página en un navegador Browser Run con la cookie `datadome`
 * inyectada y devuelve el HTML renderizado. Usa `env.BROWSER.script(...)`
 * con la librería Playwright (no necesita imports).
 */
/** Ejecuta un script de Playwright en Browser Run y devuelve el JSON `result`. */
async function runBrowserScript(env, code, timeout = 90000) {
  if (!env || !env.BROWSER) return { error: 'Sin binding BROWSER' };
  if (typeof env.BROWSER.script !== 'function') {
    return { error: 'El binding no expone script() (¿compat date < 2026-03-24?)' };
  }
  let resp;
  try {
    resp = await env.BROWSER.script(code, {
      library: 'playwright',
      timeout,
      keepAlive: 120000,
    });
  } catch (err) {
    return { error: 'script: ' + String((err && err.message) || err).slice(0, 180) };
  }
  const sessionId = resp.headers.get('cf-browser-session-id');
  try {
    if (!resp.ok) {
      const { text } = await readActionResponse(resp);
      return { error: `browser script HTTP ${resp.status} ${String(text || '').slice(0, 120)}` };
    }
    const { json: data, text } = await readActionResponse(resp);
    if (!data) return { text };
    const r = data.result ?? data;
    if (r && typeof r === 'object' && !Array.isArray(r)) return r;
    if (typeof r === 'string') {
      try { const p = JSON.parse(r); if (p && typeof p === 'object') return p; } catch {}
      return { html: r };
    }
    return { text };
  } catch (err) {
    return { error: String((err && err.message) || err).slice(0, 200) };
  } finally {
    if (sessionId && typeof env.BROWSER.closeSession === 'function') {
      await env.BROWSER.closeSession(sessionId).catch(() => {});
    }
  }
}

/** Carga la página a través del proxy (IP no marcada) y devuelve la URL del
 *  captcha DataDome (`t=fe`) y el User-Agent real del navegador. */
async function probeDataDomeViaProxy(env, target, proxy) {
  const code = `
    async ({ browser }) => {
      const p = ${JSON.stringify(proxy)};
      const proxy = {
        server: p.proxyType + '://' + p.proxyAddress + ':' + p.proxyPort,
        ...(p.proxyLogin ? { username: p.proxyLogin } : {}),
        ...(p.proxyPassword ? { password: p.proxyPassword } : {}),
      };
      let ctx;
      try { ctx = await browser.newContext({ proxy }); } catch (e) { return { error: 'newContext: ' + String(e && e.message || e) }; }
      try {
        const pg = await ctx.newPage();
        await pg.goto(${JSON.stringify(target.href)}, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await pg.waitForTimeout(7000);
        return { html: await pg.content(), ua: await pg.evaluate(() => navigator.userAgent) };
      } catch (e) {
        return { error: 'goto: ' + String(e && e.message || e).slice(0, 160) };
      } finally {
        try { await ctx.close(); } catch (e) {}
      }
    }
  `;
  const r = await runBrowserScript(env, code, 90000);
  if (!r || r.error) return r || { error: 'sin resultado' };
  const html = r.html || '';
  const captchaUrl = extractDataDomeCaptchaUrl(html);
  return {
    captchaUrl,
    userAgent: r.ua,
    htmlLen: html.length,
    title: (html.match(/<title[^>]*>([^<]*)</i) || [])[1] || '',
    cf: /just a moment|cf-browser-verification|challenge-platform/i.test(html),
  };
}

/** Carga la página a través del proxy (IP no marcada) y devuelve el HTML. */
async function fetchViaProxyBrowser(env, target, proxy, userAgent) {
  const code = `
    async ({ browser }) => {
      const p = ${JSON.stringify(proxy)};
      const proxy = {
        server: p.proxyType + '://' + p.proxyAddress + ':' + p.proxyPort,
        ...(p.proxyLogin ? { username: p.proxyLogin } : {}),
        ...(p.proxyPassword ? { password: p.proxyPassword } : {}),
      };
      const ctx = await browser.newContext({ proxy });
      const pg = await ctx.newPage();
      try {
        try { await pg.setUserAgent(${JSON.stringify(userAgent || '')}); } catch (e) {}
        await pg.goto(${JSON.stringify(target.href)}, { waitUntil: 'networkidle0', timeout: 45000 });
        return { html: await pg.content(), url: pg.url() };
      } finally {
        await ctx.close();
      }
    }
  `;
  const r = await runBrowserScript(env, code, 90000);
  if (!r || r.error) return r || { error: 'sin resultado' };
  return { html: r.html, status: 200, contentType: 'text/html; charset=utf-8', finalUrl: r.url || target.href, rendered: true };
}

async function fetchWithDataDomeCookie(env, target, cookieValue, userAgent) {
  if (!env || !env.BROWSER) return { error: 'Sin binding BROWSER' };
  if (typeof env.BROWSER.script !== 'function') {
    return { error: 'El binding no expone script() (¿compat date < 2026-03-24?)' };
  }
  const host = target.hostname.replace(/^www\./, '');
  // Comillas simples escapadas para incrustar en el código JS del script.
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const code = `
    async ({ page, context }) => {
      const url = '${esc(target.href)}';
      const cookie = '${esc(cookieValue)}';
      const ua = '${esc(userAgent)}';
      await context.addCookies([{
        name: 'datadome', value: cookie, url: 'https://' + new URL(url).hostname + '/',
        path: '/', secure: true, httpOnly: false, sameSite: 'Lax',
      }]);
      try { await page.setUserAgent(ua); } catch (e) {}
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 45000 });
      const html = await page.content();
      return { html, url: page.url() };
    }
  `;
  const resp = await env.BROWSER.script(code, { library: 'playwright', timeout: 90000, keepAlive: 120000 });
  const sessionId = resp.headers.get('cf-browser-session-id');
  try {
    if (!resp.ok) {
      return { error: `browser script HTTP ${resp.status}` };
    }
    const { json: data, text } = await readActionResponse(resp);
    let html = text;
    let finalUrl = target.href;
    if (data) {
      const r = data.result ?? data;
      if (r && typeof r === 'object' && typeof r.html === 'string') {
        html = r.html;
        finalUrl = r.url || finalUrl;
      } else if (typeof r === 'string') {
        html = r;
      }
    }
    if (!html) return { error: 'browser script sin HTML' };
    return { html, status: 200, contentType: 'text/html; charset=utf-8', finalUrl, rendered: true };
  } catch (err) {
    return { error: String((err && err.message) || err).slice(0, 200) };
  } finally {
    if (sessionId && typeof env.BROWSER.closeSession === 'function') {
      await env.BROWSER.closeSession(sessionId).catch(() => {});
    }
  }
}

// ---------------------------------------------------------------------------
// 2Captcha Scraper API (alternativa "cero configuración")
// ---------------------------------------------------------------------------

/**
 * Pide a la Scraper API de 2Captcha que cargue la página (navegador + proxy
 * residencial propios de 2Captcha; ellos resuelven Cloudflare/DataDome) y
 * devuelve el HTML. Docs: https://2captcha.com/scraper/scraper-api/api
 * `POST https://scraper.2captcha.com/tasks/sync` con Bearer <API key>.
 * `timeout` en segundos (1-120). Si pasa el timeout, la tarea sigue viva y
 * se consulta `GET /tasks/result/<response_id>`.
 */
async function fetchWith2CaptchaScraper(env, target) {
  if (!env || !env.CAPTCHA_KEY) return { error: 'falta el secret CAPTCHA_KEY (2Captcha)' };
  const apiKey = env.CAPTCHA_KEY;
  const body = {
    task_type: 'scrape',
    url: target.href,
    data_format: 'raw',
    format: 'json',
    // El navegador de 2Captcha puede tardar ~50-60 s en pasar Cloudflare +
    // DataDome; con 60 s a veces devolvía "timeout: task not completed".
    timeout: 100,
  };
  let resp;
  try {
    resp = await fetch('https://scraper.2captcha.com/tasks/sync', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    return { error: `scraper 2captcha: ${String((err && err.message) || err).slice(0, 160)}` };
  }
  // 503 "Service overloaded": la cola de 2Captcha está llena; reintentar
  // tras el Retry-After (si es razonable, <= 20 s).
  if (resp.status === 503) {
    const ra = Number(resp.headers && resp.headers.get('retry-after')) || 0;
    if (ra > 0 && ra <= 20) {
      await new Promise((r) => setTimeout(r, ra * 1000));
      try {
        resp = await fetch('https://scraper.2captcha.com/tasks/sync', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      } catch (err) {
        return { error: `scraper 2captcha: ${String((err && err.message) || err).slice(0, 160)}` };
      }
    }
  }
  let data = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }
  // La tarea puede tardar ~1 min (DataDome + challenge). El sync espera
  // `timeout` s y, si no ha terminado, responde 408 con `response_id`
  // (o 422 "timeout: task not completed..." con el id en x-debug). Si no
  // hay id (p. ej. 422 "timeout" sin x-debug), no podemos consultarla:
  // lo tratamos como error normal.
  let taskId = resp.status === 408 && data && data.response_id ? data.response_id : '';
  if (!taskId) {
    const dbg = resp.headers && resp.headers.get('x-debug');
    if (dbg) {
      try { taskId = JSON.parse(dbg).response_id || ''; } catch { /* ignorar */ }
    }
  }
  if (taskId && resp.status !== 200) {
    const deadline = Date.now() + 70000;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 5000));
      try {
        const r2 = await fetch(`https://scraper.2captcha.com/tasks/result/${encodeURIComponent(taskId)}`, {
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        if (r2.status === 202) continue; // sigue en curso
        const j = await r2.json().catch(() => null);
        if (r2.ok && j) { data = j; break; }
        if (j && j.status === 'error') { data = j; break; }
        if (j && j.status === 'expired') { data = j; break; }
      } catch {
        /* reintentar */
      }
    }
  }
  if (!data || typeof data !== 'object') {
    return { error: `scraper 2captcha: HTTP ${resp.status} sin JSON` };
  }
  if (data.status === 'error' || !data.body) {
    return {
      error: `scraper 2captcha: HTTP ${resp.status} ${String(data.error || data.warning || data.status || 'sin body').slice(0, 200)}`,
    };
  }
  // Con format=json el campo es `http_code`; con format=raw viene en x-debug_response.
  let httpCode = Number(data.http_code) || 0;
  if (!httpCode) {
    const dbg = resp.headers && resp.headers.get('x-debug_response');
    if (dbg) {
      try { httpCode = Number(JSON.parse(dbg).http_code) || 0; } catch { /* ignorar */ }
    }
  }
  return {
    html: String(data.body),
    status: httpCode || 200,
    contentType: (data.headers && (data.headers['content-type'] || data.headers['Content-Type'])) || 'text/html; charset=utf-8',
    finalUrl: target.href,
    rendered: true,
  };
}

/**
 * Scraper API con reintento: a veces 2Captcha devuelve un challenge de
 * Cloudflare o un captcha de DataDome (cambia de sesión/IP entre intentos).
 * Hasta `tries` intentos, parando en cuanto el HTML no es challenge/captcha.
 */
async function fetchWith2CaptchaScraperRetry(env, target, tries = 2) {
  let last = null;
  let firstChallenge = null;
  for (let i = 0; i < tries; i++) {
    const scraped = await fetchWith2CaptchaScraper(env, target);
    last = scraped;
    if (scraped && scraped.html && !isChallenge(scraped.html, scraped.status) && !isDataDome(scraped.html)) {
      return scraped;
    }
    if (scraped && scraped.html && !firstChallenge) firstChallenge = scraped;
    if (scraped && scraped.error && /401|402|Balance|Unauthorized/i.test(scraped.error)) break;
    // 422 "timeout: task not completed" sin response_id: la tarea sigue en
    // 2Captcha; reintentamos una vez (el sync de 60 s da margen a que acabe).
    if (scraped && scraped.error && /timeout/i.test(scraped.error) && i < tries - 1) continue;
  }
  // Si 2Captcha devolvió un challenge/DataDome en algún intento, devolvemos
  // ese HTML (el lector muestra el aviso) aunque el último intento fallara.
  return firstChallenge || last;
}

// ---------------------------------------------------------------------------

async function proxy(request, env) {
  const target = targetFromRequest(request);
  if (!target) {
    return json(
      { error: 'Uso: /?url=https%3A%2F%2Fejemplo.com%2Farticulo' },
      400,
    );
  }

  const forward = parseForwardHeaders(request);
  const userAgent = forward['User-Agent'] || forward['user-agent'] || UA_DESKTOP;
  let renderError = '';
  let captchaInfo = '';

  // 0) Modo Scraper API de 2Captcha (?scraper=2captcha o secret SCRAPER=2captcha):
  //    va ANTES del fetch directo para no gastar cuota de Browser Run y para que
  //    un fallo de red del fetch directo no lo impida. Carga la página con el
  //    navegador + proxy residencial de 2Captcha (resuelven Cloudflare/DataDome).
  const scraperMode =
    new URL(request.url).searchParams.get('scraper') || (env && env.SCRAPER) || '';
  if (scraperMode === '2captcha') {
    const tries = Number(new URL(request.url).searchParams.get('tries')) || 3;
    const scraped = await fetchWith2CaptchaScraperRetry(env, target, Math.max(1, Math.min(5, tries)));
    if (scraped && scraped.html && !isChallenge(scraped.html, scraped.status) && !isDataDome(scraped.html)) {
      const out0 = new Headers(CORS_HEADERS);
      out0.set('Content-Type', scraped.contentType);
      out0.set('X-1409-Status', String(scraped.status));
      out0.set('X-1409-Final-Url', scraped.finalUrl);
      out0.set('X-1409-Render', 'scraper');
      out0.set('X-1409-Captcha', 'scraper 2captcha');
      return new Response(scraped.html, { status: 200, headers: out0 });
    }
    if (scraped && scraped.html) {
      // 2Captcha devolvió un challenge/captcha tras los reintentos: lo
      // devolvemos tal cual (el lector lo detecta y muestra el aviso), en vez
      // de encadenar el flujo normal (Browser Run + DataDome), que tarda
      // decenas de segundos y en este sitio ya sabemos que falla.
      const out0 = new Headers(CORS_HEADERS);
      out0.set('Content-Type', scraped.contentType);
      out0.set('X-1409-Status', String(scraped.status));
      out0.set('X-1409-Final-Url', scraped.finalUrl);
      out0.set('X-1409-Render', 'scraper');
      out0.set('X-1409-Captcha', isDataDome(scraped.html) ? 'scraper 2captcha: sigue DataDome' : `scraper 2captcha: sigue challenge (HTTP ${scraped.status})`);
      return new Response(scraped.html, { status: 200, headers: out0 });
    }
    // Error de 2Captcha (red, 401, 408...): no encadenamos el flujo normal
    // (Browser Run + 2Captcha DataDome), que en este sitio tarda ~30 s y falla;
    // devolvemos el error en la cabecera para verlo de inmediato.
    const outErr = new Headers(CORS_HEADERS);
    outErr.set('Content-Type', 'text/html; charset=utf-8');
    outErr.set('X-1409-Status', '502');
    outErr.set('X-1409-Final-Url', target.href);
    outErr.set('X-1409-Render', 'scraper');
    outErr.set('X-1409-Captcha', (scraped && scraped.error) || 'scraper 2captcha: error');
    return new Response('<html><head><title>Error del scraper</title></head><body></body></html>', { status: 200, headers: outErr });
  }

  let result = await fetchDirect(target, forward);
  const directError = result.error || '';
  if (result.error) {
    // Si el fetch directo falla (red), aún podemos intentar el navegador headless
    // para sitios con challenge/DataDome, en vez de devolver 502 a secas.
    if (!env || !env.BROWSER) return json({ error: result.error }, 502);
    const rendered = await fetchWithBrowser(env, target, userAgent);
    if (rendered && rendered.html && !rendered.error) {
      if (!isChallenge(rendered.html, rendered.status) || isDataDome(rendered.html)) {
        result = rendered;
      } else {
        renderError = `sigue challenge: ${(rendered.error || 'sin detalle').slice(0, 160)}`;
        result = { html: rendered.html, status: rendered.status, contentType: rendered.contentType, finalUrl: rendered.finalUrl || target.href, rendered: true };
      }
    } else {
      renderError = (rendered && rendered.error) || result.error;
      result = { html: '', status: 403, contentType: 'text/html; charset=utf-8', finalUrl: target.href, rendered: false };
    }
  }

  // 1) ¿Challenge de Cloudflare? Intentar con navegador headless si está el binding.
  if (isChallenge(result.html, result.status)) {
    const rendered = await fetchWithBrowser(env, target, userAgent);
    if (rendered && rendered.html && !isChallenge(rendered.html, rendered.status)) {
      result = rendered;
    } else if (rendered && rendered.error) {
      renderError = rendered.error;
    }
  }

  // 2) ¿DataDome? Resolver con 2Captcha (si hay CAPTCHA_KEY) y recargar con la cookie.
  if (isDataDome(result.html)) {
    const captchaUrl = extractDataDomeCaptchaUrl(result.html);
    if (!captchaUrl) {
      captchaInfo = 'sin URL de captcha DataDome';
    } else if (!env || !env.CAPTCHA_KEY) {
      captchaInfo = 'DataDome detectado; falta el secret CAPTCHA_KEY (2Captcha)';
    } else if (!env.CAPTCHA_PROXY) {
      captchaInfo = 'DataDome detectado; falta el secret CAPTCHA_PROXY (proxy para 2Captcha)';
    } else {
      // Nota: si t=bv, DataDome considera la IP bloqueada; 2Captcha exige t=fe
      // y una IP que no esté en blacklist, así que puede fallar (ERROR_CAPTCHA_UNSOLVABLE).
      const tBv = /[?&]t=bv(&|$)/.test(captchaUrl);
      if (tBv) captchaInfo = 'DataDome t=bv (IP marcada); probando 2captcha...';
      try {
        const proxy = parseProxyUrl(env.CAPTCHA_PROXY);
        const solved = await solveDataDomeWith2Captcha({
          captchaUrl,
          pageUrl: target.href,
          userAgent,
          apiKey: env.CAPTCHA_KEY,
          proxy,
          browser: () => probeDataDomeViaProxy(env, target, proxy),
        });
        captchaInfo = '2captcha resuelto';
        // La cookie está atada a la IP del proxy: recargamos a través de él.
        const loaded = await fetchViaProxyBrowser(env, target, proxy, solved.userAgent);
        if (loaded && loaded.html && !isDataDome(loaded.html)) {
          result = loaded;
          captchaInfo = 'datadome resuelto';
        } else if (loaded && loaded.error) {
          renderError = loaded.error;
          captchaInfo = 'datadome resuelto; recarga falló';
        } else {
          captchaInfo = 'datadome resuelto pero la página sigue mostrando el captcha';
        }
      } catch (err) {
        captchaInfo = `2captcha: ${String((err && err.message) || err).slice(0, 360)}`;
      }
    }
  }

  const out = new Headers(CORS_HEADERS);
  out.set('Content-Type', result.contentType);
  out.set('X-1409-Status', String(result.status));
  out.set('X-1409-Final-Url', result.finalUrl);
  out.set('X-1409-Render', result.rendered ? 'browser' : 'fetch');
  if (renderError) out.set('X-1409-Render-Error', renderError);
  else if (directError) out.set('X-1409-Render-Error', directError);
  if (captchaInfo) out.set('X-1409-Captcha', captchaInfo);
  // El lector exige res.ok: normalizamos 3xx/4xx/5xx a 200 para que el HTML
  // (a veces con el artículo completo y solo un overlay de paywall) se procese.
  // El código real queda en X-1409-Status.
  return new Response(result.html, { status: 200, headers: out });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ error: 'Solo GET' }, 405);
    }
    return proxy(request, env);
  },
};
