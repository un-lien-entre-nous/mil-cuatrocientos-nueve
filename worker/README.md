# Proxy propio para 1409 (Cloudflare Worker)

El lector web es 100 % cliente y no puede fijar `User-Agent` / `Referer` en
`fetch` (el navegador los prohíbe). Este Worker reenvía las cabeceras del
perfil BPC que el lector envía en `X-1409-Forward-Headers` y devuelve el HTML
con CORS abierto.

Además, si el HTML recibido es un **challenge de Cloudflare** ("Just a
moment...", "Performing security verification", `cf-browser-verification`...)
y el Worker tiene el binding **Browser Run** (`env.BROWSER`), repite la carga
con un navegador headless (Quick Action `content`) que resuelve el challenge y
devuelve el HTML real. Si no hay binding, devuelve lo que haya.

Y si el HTML es el **CAPTCHA de DataDome** (The Economist: iframe de
`geo.captcha-delivery.com`), y el Worker tiene el secret **`CAPTCHA_KEY`**
(API key de 2Captcha) + el binding `BROWSER`, resuelve el captcha con 2Captcha
(`method=datadome`), inyecta la cookie `datadome` resultante en un navegador
Browser Run (`env.BROWSER.script(...)`, Playwright) y devuelve el artículo.

## Desplegar (una vez, ~2 minutos, gratis)

1. Entra a <https://dash.cloudflare.com> → **Workers & Pages** → **Create application**.
2. **Start with Hello World!** → nombre (ej. `1049`) → **Deploy**.
3. **Edit code** → borra todo → pega el contenido de `1409-proxy.js` → **Deploy**.
4. Copia la URL: `https://1049.<tu-subdominio>.workers.dev`.

### Opcional: resolver challenges (Browser Run)

Para sitios como The Economist (protegidos por el challenge de Cloudflare):

1. En el Worker: **Settings → Bindings → + Add binding → Browser Run**.
2. Nombre del binding: **`BROWSER`** (exacto; el código lo busca así).
3. **Compatibility date**: el código usa `env.BROWSER.quickAction('content', ...)`,
   que exige `compatibility_date` **>= 2026-03-24**. En el editor del Worker
   pon una fecha reciente (ej. `2026-12-24`) en la configuración, o en
   Wrangler: `"compatibility_date": "2026-12-24"`. Sin esto `quickAction`
   no existe y el Worker devuelve el challenge (con `X-1409-Render-Error`
   explicándolo).
4. **Deploy** (el binding no está activo hasta desplegar; si el editor no
   muestra botón, usa **Save and Deploy** / el botón superior derecho).
5. Prueba:
   ```bash
   curl -s -D - -o /dev/null \
     -H 'X-1409-Forward-Headers: {"User-Agent":"Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)","Referer":"https://www.google.com/"}' \
     "https://1049.<tu-subdominio>.workers.dev/?url=https%3A%2F%2Fwww.economist.com%2F"
   ```
   - `X-1409-Render: browser` → el navegador resolvió el challenge.
   - `X-1409-Render: fetch` → no hubo challenge (o no se pudo renderizar).
   - `X-1409-Render-Error: ...` → por qué falló el render (p. ej. compat
     date antigua o binding ausente).

Nota: el HTML que devuelve Browser Run se identifica como bot; en sitios con
challenge de Cloudflare normalmente pasa, pero no está garantizado al 100 %.

Nota: Browser Run tiene su propia cuota en el plan de Workers (revisa
Workers & Pages → Plans / Usage). El Worker solo lo usa cuando detecta
challenge, así que el consumo es mínimo.

### Opcional: DataDome con 2Captcha (The Economist)

The Economist usa **DataDome** (CAPTCHA `captcha-delivery.com`) después del
challenge de Cloudflare. Con una API key de 2Captcha:

1. En el Worker: **Settings → Variables and Secrets → + Add** → tipo
   **Secret** → nombre **`CAPTCHA_KEY`** → pega tu API key de 2Captcha.
2. Añade otro Secret **`CAPTCHA_PROXY`** con un proxy en formato
   `http://user:pass@host:port` (o `socks5://...`). El método
   `DataDomeSliderTask` de 2Captcha **exige** un proxy. Sirve un proxy
   residencial (o móvil) que no esté bloqueado por DataDome; el gratuito de
   tu proveedor de proxies suele valer para probar.
3. **Deploy**.
4. El binding `BROWSER` ya debe estar configurado (paso anterior).
5. Prueba:
   ```bash
   curl -s -D - -o /dev/null \
     "https://1049.<tu-subdominio>.workers.dev/?url=https%3A%2F%2Fwww.economist.com%2F"
   ```
   Cabeceras relevantes:
   - `X-1409-Render: browser` → se usó el navegador.
   - `X-1409-Captcha: datadome resuelto` → 2Captcha resolvió y la página
     recargó con la cookie.
   - `X-1409-Captcha: 2captcha: ERROR_...` → p. ej. `ERROR_CAPTCHA_UNSOLVABLE`
     (DataDome rechazó la IP; ver nota abajo).

**Notas sobre 2Captcha y la IP:**
- El Worker usa la **API v2** de 2Captcha (`api.2captcha.com/createTask` con
  `type: "DataDomeSliderTask"`), que es la que soporta DataDome; la v1
  (`in.php?method=datadome`) devuelve `ERROR_BAD_PARAMETERS`.
- `DataDomeSliderTask` **exige** proxy (`proxyType/proxyAddress/proxyPort`):
  por eso el secret `CAPTCHA_PROXY`.
- Si la URL del captcha que da Browser Run trae `t=bv` (DataDome marca la IP
  de Cloudflare), el Worker carga la página a través de `CAPTCHA_PROXY` para
  obtener una URL `t=fe` y resolver esa. Después recarga el artículo también
  a través del proxy (la cookie `datadome` está atada a esa IP).
- Si ves `ERROR_CAPTCHA_UNSOLVABLE` / `ERR_PROXY_CONNECTION_FAILED`, el proxy
  está bloqueado por DataDome o rechaza a 2Captcha (IP authorization).

### Modo Scraper API de 2Captcha (recomendado: "abre solo", sin binding ni proxy)

Alternativa que **no** necesita el binding `BROWSER` ni `CAPTCHA_PROXY`: el
Worker llama a la **Scraper API** de 2Captcha, que carga la página con su
propio navegador + proxy residencial y devuelve el HTML ya resuelto (Cloudflare
y DataDome incluidos). Sirve para cualquier sitio con paywall/anti-bot.

1. Secret **`CAPTCHA_KEY`** = tu API key de 2Captcha (el mismo del apartado
   anterior). Si quieres que **todas** las peticiones del Worker pasen por la
   Scraper API (abre solo sin tocar la URL), añade además el secret
   **`SCRAPER`** = `2captcha` → **Deploy**.
2. Sin el secret, actívalo por petición con `&scraper=2captcha` en la URL del
   proxy del lector (Opción A) o en una prueba con `curl` (Opción B):
   ```bash
   curl -s -D - -o /tmp/eco.html \
     "https://1049.<tu-subdominio>.workers.dev/?url=https%3A%2F%2Fwww.economist.com%2F&scraper=2captcha"
   wc -c /tmp/eco.html
   ```
   - `X-1409-Render: scraper` y `X-1409-Captcha: scraper 2captcha` → OK
     (el HTML debe pesar > 100 kB y contener el artículo).
   - `X-1409-Captcha: scraper 2captcha: sigue DataDome` / `sigue challenge`
     → 2Captcha devolvió igualmente la página bloqueada tras 3 intentos
     (`&tries=1..5` para ajustar). El Worker devuelve ese HTML tal cual (el
     lector muestra el aviso de verificación). Cada intento cuesta una página.
   - `X-1409-Captcha: scraper 2captcha: HTTP 401 ...` → error de 2Captcha
     (API key, saldo, red); el Worker devuelve un HTML vacío con el error en
     la cabecera (no encadena el flujo lento de Browser Run + DataDome).
   - En el lector: si `SCRAPER=2captcha` está configurado, basta con la URL
     normal `https://1049.<tu-subdominio>.workers.dev/?url={url}`; si no,
     usa `...?url={url}&scraper=2captcha` en Opciones → Proxy CORS.
3. Coste: ~0,5–3 $ / 1000 páginas (se cobra por página cargada). El Worker
   solo llama a la Scraper API en modo scraper; en modo normal sigue usando
   `fetch` directo y solo recurre a Browser Run/2Captcha si hay challenge.
4. En modo scraper **no** se usa `fetchDirect` antes: la petición va directa a
   2Captcha, así que no gasta cuota de Browser Run ni depende de la IP de
   Cloudflare.

## Configurar en el lector

**Opciones → Proxy CORS (opcional)** → pega:

```
https://1049.<tu-subdominio>.workers.dev/?url={url}
```

→ **Guardar**.

## Límites y notas

- Plan gratuito de Workers: 100 000 peticiones/día. Para uso personal sobra.
- La URL del Worker es pública: cualquiera que la conozca puede usarla. No
  guarda secretos ni datos; no es un problema para un proxy de lectura.
- Las cabeceras permitidas al reenviar están en `ALLOWED_FORWARD` (sin cookies
  ni `Authorization`).
- No garantiza el bypass en todos los sitios: algunos usan además cookies/JS
  (DataDome, etc.) que un cliente estático no replica. Con Browser Run mejora
  bastante (challenges de Cloudflare) y con 2Captcha los DataDome con IP no
  marcada, pero no es magia.
- 2Captcha cuesta ~1 $ / 1000 captchas; la Scraper API ~0,5–3 $ / 1000
  páginas; Browser Run tiene cuota mensual gratuita. El Worker solo llama a
  cada uno cuando el HTML es un challenge o un captcha (o siempre en modo
  `SCRAPER=2captcha`).
- Si algún día cambias de proveedor, sirve cualquier proxy que acepte
  `?url=` y reenvíe las cabeceras de `X-1409-Forward-Headers`.
