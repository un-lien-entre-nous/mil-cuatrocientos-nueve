# Proxy propio para 1409 (Cloudflare Worker)

El lector web es 100 % cliente y no puede fijar `User-Agent` / `Referer` en
`fetch` (el navegador los prohíbe). Este Worker reenvía las cabeceras del
perfil BPC que el lector envía en `X-1409-Forward-Headers` y devuelve el HTML
con CORS abierto.

## Desplegar (una vez, ~2 minutos, gratis)

1. Entra a <https://dash.cloudflare.com> → **Workers & Pages** → **Create Worker**.
2. Ponle nombre (ej. `1409-proxy`) y crea.
3. **Edit code** → borra lo que haya → pega todo `1409-proxy.js` → **Deploy**.
4. Copia la URL: `https://1409-proxy.<tu-subdominio>.workers.dev`.
5. En el lector: **Opciones → Proxy CORS (opcional)** → pega
   `https://1409-proxy.<tu-subdominio>.workers.dev/?url={url}` → **Guardar**.

## Probar

```bash
curl -s "https://1409-proxy.<tu-subdominio>.workers.dev/?url=https%3A%2F%2Fexample.com" | head
curl -s -H 'X-1409-Forward-Headers: {"User-Agent":"Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)","Referer":"https://www.google.com/"}' \
  "https://1409-proxy.<tu-subdominio>.workers.dev/?url=https%3A%2F%2Fwww.nytimes.com%2F..." | head -c 300
```

## Límites y notas

- Plan gratuito: 100 000 peticiones/día. Para uso personal sobra.
- La URL del Worker es pública: cualquiera que la conozca puede usarla. No
  guarda secretos ni datos; no es un problema para un proxy de lectura.
- Las cabeceras permitidas al reenviar están en `ALLOWED_FORWARD` (sin cookies
  ni `Authorization`).
- No garantiza el bypass en todos los sitios: algunos (NYT, WSJ, Bloomberg)
  además usan cookies/JS/DataDome que un cliente estático no replica. Funciona
  mejor en sitios con paywall blando (Googlebot / referer).
- Si algún día cambias de proveedor, sirve cualquier proxy que acepte
  `?url=` y reenvíe las cabeceras de `X-1409-Forward-Headers` (o un proxy que
  reciba las cabeceras por su cuenta).
