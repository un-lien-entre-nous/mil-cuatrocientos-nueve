# Proxy propio para 1409 (Cloudflare Worker)

El lector web es 100 % cliente y no puede fijar `User-Agent` / `Referer` en
`fetch` (el navegador los prohíbe). Este Worker reenvía las cabeceras del
perfil BPC que el lector envía en `X-1409-Forward-Headers` y devuelve el HTML
con CORS abierto.

Además, si el HTML recibido es un **challenge de Cloudflare** ("Just a
moment...", "Performing security verification", `cf-browser-verification`...)
y el Worker tiene el binding **Browser Rendering** (`env.BROWSER`), repite la
carga con un navegador headless que resuelve el challenge y devuelve el HTML
real. Si no hay binding, devuelve lo que haya (comportamiento anterior).

## Desplegar (una vez, ~2 minutos, gratis)

1. Entra a <https://dash.cloudflare.com> → **Workers & Pages** → **Create application**.
2. **Start with Hello World!** → nombre (ej. `1049`) → **Deploy**.
3. **Edit code** → borra todo → pega el contenido de `1409-proxy.js` → **Deploy**.
4. Copia la URL: `https://1049.<tu-subdominio>.workers.dev`.

### Opcional: resolver challenges (Browser Rendering)

Para sitios como The Economist (protegidos por el challenge de Cloudflare):

1. En el Worker: **Settings → Bindings → + Add binding → Browser Rendering**.
2. Nombre del binding: **`BROWSER`** (exacto; el código lo busca así).
3. **Deploy**.
4. Prueba:
   ```bash
   curl -s -D - -o /dev/null \
     -H 'X-1409-Forward-Headers: {"User-Agent":"Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)","Referer":"https://www.google.com/"}' \
     "https://1049.<tu-subdominio>.workers.dev/?url=https%3A%2F%2Fwww.economist.com%2F"
   ```
   La cabecera de respuesta `X-1409-Render` dirá `browser` si hubo que
   renderizar (o `fetch` si la petición normal bastó).

Nota: Browser Rendering tiene su propia cuota en el plan de Workers (revisa
Workers & Pages → Plans / Usage). El Worker solo lo usa cuando detecta
challenge, así que el consumo es mínimo.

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
  (DataDome, etc.) que un cliente estático no replica. Con Browser Rendering
  mejora bastante (challenges de Cloudflare), pero no es magia.
- Si algún día cambias de proveedor, sirve cualquier proxy que acepte
  `?url=` y reenvíe las cabeceras de `X-1409-Forward-Headers`.
