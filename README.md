# Mil cuatrocientos nueve, un lector web con tecnología Tecté
Hace tiempo que quiero permitirme sentir la libertad en el bolsillo. Mil cuatrocientos nueve es una adaptación de tecnología Tecté, de una extensión web a un sitio web

La tentativa fue el hacer posible utilizar este juguete interactivo en la mayoría de dispositivos, y además, hace tiempo que mi cabeza se envuelve en la idea de 'algo' que me permita limpiar sitios web y que me den solo lo concreto que en este caso es el lenguaje

Todo esto puede converger en Readability [^1] y algo tan simple como el traductor que el propio navegador del usuario trae incluido (o más simple aún, usar el modo lectura y traductor del navegador)

Y, por otro lado, en la gigante 'ola' de alternativas de todo para todo, y eso contemporáneo que como un frescor para los usuarios es: Immersive Translator, Linguist, Simple Translate, ReadFrog...

Este repositorio simple es un experimento y existe para cumplir mis necesidades, como tal Mil cuatrocientos nueve es lo mismo. Sin embargo, este repositorio no necesariamente explica todo lo que hay detrás de Mil cuatrocientos nueve ni de la tecnología Tecté, ni de lo que impone Tecté en el mundo digital: el 'mío' y quizá el de otros. 

## Limpieza de muros de pago (subconjunto sin cookies de BPC)

El cargador de URLs (`src/reader/url-loader.ts`) integra de forma 100% cliente y con carga diferida (`import('./bpc-rules')`) el subconjunto sin cookies de **Bypass Paywalls Clean (BPC v4.4.6.6)**:

- **Portado:**
  - Reglas por dominio, subdominio, `group` y `exception` (`src/reader/paywall/rule-matcher.ts`).
  - Perfiles de cabecera (`useragent`, `useragent_custom`, `referer`, `referer_custom`, `headers_custom`).
  - Limpieza DOM previa a la extracción (`src/reader/paywall/dom-cleanup.ts`): `cs_code` (`hide_elem`, `cond` + `rm_attrib`) y eliminación de `<script>`/`<iframe>`/`<link>` coincidentes con `block_regex`.
  - Cadena de respaldo intacta: Wikipedia REST → perfil BPC (directo / proxy con cabeceras) → fetch directo / cascada CORS → Jina Reader.
- **No soportado en cliente estático (sin servidor):**
  - Manipulación de cookies (`remove_cookies*`, `allow_cookies`), bloqueo real de peticiones de red en vuelo, obtención desde `archive.is`/`archive.today`, variantes `ld_json*`, `random_ip`, `amp_redirect` y `add_ext_link`.
- **Nota sobre cabeceras y proxies:**
  - Los navegadores prohíben establecer `User-Agent`, `Referer` o `X-Forwarded-For` en `fetch`, y los proxies públicos gratuitos (`AllOrigins`, `CodeTabs`, `CorsProxy`) tampoco reenvían cabeceras personalizadas.
  - Por seguridad, **jamás** se envían cabeceras personalizadas a proxies públicos. Cuando configuras un **Proxy propio** (por ejemplo un Cloudflare Worker), el lector adjunta las cabeceras en `X-1409-Forward-Headers` (JSON) para que el worker las reenvíe del lado del servidor.
- **Cómo actualizar las reglas:**
  ```bash
  node scripts/build-bpc-rules.mjs /ruta/a/bypass-paywalls-chrome-clean-master/sites.js
  ```

20261129, Mil cuatrocientos nueve

[^1]: https://www.macworld.com/article/200379/readability.html
