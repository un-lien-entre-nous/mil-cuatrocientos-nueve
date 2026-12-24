/**
 * 1409-proxy.js — Cloudflare Worker: proxy CORS con reenvío de cabeceras y
 * resolución opcional de challenges de Cloudflare (Browser Rendering).
 *
 * Flujo:
 *   1. GET /?url=https%3A%2F%2F... (o /?url={url}).
 *   2. Reenvía la petición con las cabeceras del perfil BPC que el lector
 *      envía en `X-1409-Forward-Headers` (JSON: User-Agent, Referer,
 *      X-Forwarded-For, headers_custom...).
 *   3. Si el HTML recibido es un challenge de Cloudflare ("Just a moment...",
 *      "Performing security verification", "cf-browser-verification"...) y
 *      existe el binding `BROWSER` (Browser Rendering), repite la carga con
 *      un navegador headless que resuelve el challenge y devuelve el HTML.
 *   4. Responde con CORS abierto (`Access-Control-Allow-Origin: *`).
 *
 * Despliegue (una sola vez, ~2 min, plan gratuito):
 *   1. https://dash.cloudflare.com → Workers & Pages → Create Worker.
 *   2. Pega este archivo como código y Deploy.
 *   3. (Opcional, para sitios con challenge) Settings → Bindings → Add
 *      binding → Browser Rendering → nombre `BROWSER` → Deploy.
 *   4. En el lector: Opciones → Proxy CORS → pega
 *      https://<nombre>.<tu-subdominio>.workers.dev/?url={url} → Guardar.
 *
 * Nota: el plan gratuito de Workers permite 100 000 peticiones/día; Browser
 * Rendering tiene cuota propia. La URL es pública: no la uses para secretos.
 */

const UA_DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'X-1409-Forward-Headers, Content-Type',
  'Access-Control-Expose-Headers':
    'X-1409-Final-Url, X-1409-Status, X-1409-Render, X-1409-Render-Error',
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

/** Señales de que el HTML es una página de challenge (no el artículo). */
const CHALLENGE_RE =
  /just a moment|performing security verification|cf-browser-verification|challenge-platform|cf_chl_|checking your browser|verify you are human|enable javascript and cookies/i;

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

/**
 * Resuelve un challenge de Cloudflare con el binding Browser Run (`env.BROWSER`).
 *
 * Hay dos formas de usar el binding:
 *   A) Quick Action (recomendado, sin dependencias): `env.BROWSER.quickAction('content', {...})`.
 *      Devuelve la Response con el HTML renderizado. Requiere compatibility_date
 *      >= 2026-03-24 en el Worker.
 *   B) Puppeteer: `env.BROWSER` actúa como DevTools endpoint y hay que hacer
 *      `puppeteer.launch(env.BROWSER)`. Requiere importar `@cloudflare/puppeteer`.
 *
 * Se intenta A primero (no necesita `nodejs_compat` ni imports); si no existe,
 * se devuelve un error legible en `X-1409-Render-Error`.
 */
async function fetchWithBrowser(env, target) {
  if (!env || !env.BROWSER) return { error: 'Sin binding BROWSER' };
  const browser = env.BROWSER;
  try {
    // A) Quick Action
    if (typeof browser.quickAction === 'function') {
      const resp = await browser.quickAction('content', {
        url: target.href,
        gotoOptions: { waitUntil: 'networkidle0', timeout: 30000 },
      });
      if (!resp || !resp.ok) {
        return { error: `quickAction HTTP ${resp ? resp.status : '?'}` };
      }
      const ct = resp.headers.get('content-type') || '';
      const text = await resp.text();
      // El endpoint /content devuelve JSON { success, result } o HTML directo
      // según la versión; aceptamos ambos.
      let html = text;
      if (ct.includes('application/json') || text.trimStart().startsWith('{')) {
        try {
          const data = JSON.parse(text);
          html = data.result ?? data.html ?? text;
          if (typeof html !== 'string') html = JSON.stringify(html);
        } catch {
          /* dejar text tal cual */
        }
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
    // B) El binding es un endpoint DevTools pero no tenemos puppeteer importado.
    return { error: 'El binding no expone quickAction (¿compat date < 2026-03-24 o falta puppeteer?)' };
  } catch (err) {
    return { error: String((err && err.message) || err).slice(0, 200) };
  }
}

async function proxy(request, env) {
  const target = targetFromRequest(request);
  if (!target) {
    return json(
      { error: 'Uso: /?url=https%3A%2F%2Fejemplo.com%2Farticulo' },
      400,
    );
  }

  const forward = parseForwardHeaders(request);
  let result = await fetchDirect(target, forward);
  if (result.error) return json({ error: result.error }, 502);

  // ¿Challenge de Cloudflare? Intentar con navegador headless si está el binding.
  let renderError = '';
  if (isChallenge(result.html, result.status)) {
    const rendered = await fetchWithBrowser(env, target);
    if (rendered && rendered.html && !isChallenge(rendered.html, rendered.status)) {
      result = rendered;
    } else if (rendered && rendered.error) {
      renderError = rendered.error;
    }
  }

  const out = new Headers(CORS_HEADERS);
  out.set('Content-Type', result.contentType);
  out.set('X-1409-Status', String(result.status));
  out.set('X-1409-Final-Url', result.finalUrl);
  out.set('X-1409-Render', result.rendered ? 'browser' : 'fetch');
  if (renderError) out.set('X-1409-Render-Error', renderError);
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
