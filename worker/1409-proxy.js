/**
 * 1409-proxy.js — Cloudflare Worker: proxy CORS con reenvío de cabeceras
 * para Mil cuatrocientos nueve (lector web 100 % cliente).
 *
 * Qué hace:
 *   1. Recibe GET /?url=https%3A%2F%2F... (o /?url={url}).
 *   2. Reenvía la petición al destino con las cabeceras del perfil BPC que el
 *      lector envía en `X-1409-Forward-Headers` (JSON: User-Agent, Referer,
 *      X-Forwarded-For, headers_custom...). Sin esa cabecera, usa cabeceras
 *      normales de navegador.
 *   3. Devuelve el HTML con `Access-Control-Allow-Origin: *` para que el
 *      lector pueda leerlo desde GitHub Pages.
 *
 * Despliegue (una sola vez, ~2 min, plan gratuito):
 *   1. https://dash.cloudflare.com → Workers & Pages → Create Worker.
 *   2. Pega este archivo como código y Deploy.
 *   3. Copia la URL (https://<nombre>.<tu-subdominio>.workers.dev).
 *   4. En el lector: Opciones → Proxy CORS → pega
 *      https://<nombre>.<tu-subdominio>.workers.dev/?url={url} → Guardar.
 *
 * Nota: el plan gratuito de Workers permite 100 000 peticiones/día; para uso
 * personal es de sobra. La URL es pública (cualquiera podría usarla), así que
 * no la uses para datos sensibles ni le pongas secretos.
 */

const UA_DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'X-1409-Forward-Headers, Content-Type',
  'Access-Control-Expose-Headers': 'X-1409-Final-Url, X-1409-Status',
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

async function proxy(request) {
  const target = targetFromRequest(request);
  if (!target) {
    return json(
      { error: 'Uso: /?url=https%3A%2F%2Fejemplo.com%2Farticulo' },
      400,
    );
  }

  const forward = parseForwardHeaders(request);
  const headers = new Headers();
  headers.set('User-Agent', forward['User-Agent'] || forward['user-agent'] || UA_DESKTOP);
  headers.set('Accept', 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8');
  headers.set('Accept-Language', forward['Accept-Language'] || forward['accept-language'] || 'es-ES,es;q=0.9,en;q=0.8');
  for (const [k, v] of Object.entries(forward)) {
    headers.set(k, v);
  }

  let upstream;
  try {
    upstream = await fetch(target.href, {
      method: 'GET',
      headers,
      redirect: 'follow',
      cf: { cacheTtl: 60, cacheEverything: true },
    });
  } catch (err) {
    return json({ error: `No se pudo alcanzar el destino: ${err.message}` }, 502);
  }

  const body = await upstream.arrayBuffer();
  const out = new Headers(CORS_HEADERS);
  const ct = upstream.headers.get('content-type');
  if (ct) out.set('Content-Type', ct);
  out.set('X-1409-Status', String(upstream.status));
  out.set('X-1409-Final-Url', upstream.url || target.href);
  // El lector exige res.ok: normalizamos 3xx/4xx/5xx a 200 para que el HTML
  // (a veces con el artículo completo y solo un overlay de paywall) se procese.
  // El código real queda en X-1409-Status.
  return new Response(body, { status: 200, headers: out });
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ error: 'Solo GET' }, 405);
    }
    return proxy(request);
  },
};
