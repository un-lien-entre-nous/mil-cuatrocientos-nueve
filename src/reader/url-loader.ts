/**
 * url-loader.ts — Descargador inteligente de URLs para el lector web 100% en
 * navegador (GitHub Pages). Combina:
 *  1. Fetch directo (útil para raw GitHub `.md`/`.txt`, APIs abiertas, Wikipedia REST).
 *  2. Cascada automática de proxies CORS gratuitos (+ proxy propio opcional).
 *  3. Respaldo de extracción Markdown limpia (`r.jina.ai`) cuando un sitio es
 *     una SPA renderizada por cliente que devuelve un cascarón HTML vacío.
 */

import { getCustomCorsProxy, getHtmlPageHops } from '../bridge/cors-proxies';
import { extractArticleFromHtml, type ExtractedWebArticle } from './article-extractor';
import { renderMarkdownDocument, renderPlainTextDocument } from './markdown-renderer';
import type { BpcRule } from './paywall/bpc-rules';
import { applyBpcDomCleanup } from './paywall/dom-cleanup';
import { buildRequestProfile, findRuleForUrl } from './paywall/rule-matcher';

export interface LoadedUrlDocument extends ExtractedWebArticle {
  finalUrl: string;
  via: string;
}

export class VerificationPageError extends Error {
  readonly url: string;

  constructor(url: string, message?: string) {
    super(
      message ??
        'El sitio ha devuelto una página de verificación; ábrelo en una pestaña nueva o pega el texto.',
    );
    this.name = 'VerificationPageError';
    this.url = url;
  }
}

const VERIFICATION_TITLE_RE =
  /just a moment|performing security verification|checking your browser/i;
const VERIFICATION_MARKER_RE =
  /captcha-delivery\.com|cf-browser-verification|challenge-platform|dd\.datadome\.co/i;
const VERIFICATION_PHRASE_RE =
  /verify you are human|enable javascript and cookies|performing security verification|checking your browser|hold tight while we|you have been blocked|access to this page has been denied|unusual traffic/i;

function countApproxWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function isVerificationPageHtml(html: string): boolean {
  if (!html || !html.trim()) return false;

  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (titleMatch && VERIFICATION_TITLE_RE.test(titleMatch[1] ?? '')) {
    return true;
  }

  if (VERIFICATION_MARKER_RE.test(html)) {
    return true;
  }

  if (VERIFICATION_PHRASE_RE.test(html)) {
    const visibleText = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ');
    if (countApproxWords(visibleText) < 400) {
      return true;
    }
  }

  return false;
}

export function isVerificationPageMarkdown(md: string): boolean {
  if (!md || !md.trim()) return false;

  const titleMatch = /^Title:\s*(.+)$/m.exec(md);
  if (titleMatch && VERIFICATION_TITLE_RE.test(titleMatch[1] ?? '')) {
    return true;
  }

  if (VERIFICATION_MARKER_RE.test(md)) {
    return true;
  }

  const headingMatch = /^#\s+(.+)$/m.exec(md);
  if (
    headingMatch &&
    VERIFICATION_TITLE_RE.test(headingMatch[1] ?? '') &&
    countApproxWords(md) < 400
  ) {
    return true;
  }

  if (VERIFICATION_PHRASE_RE.test(md) && countApproxWords(md) < 400) {
    return true;
  }

  return false;
}

export function normalizeUserUrl(raw: string): string {
  let clean = raw.trim();
  if (!clean) throw new Error('Escribe una dirección URL válida.');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(clean)) {
    clean = `https://${clean}`;
  }
  const parsed = new URL(clean);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Solo se admiten direcciones http:// o https://.');
  }

  // Atajo útil: enlaces blob de GitHub a archivos .md o .txt → raw directo con CORS abierto
  const ghBlob = /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+\.(?:md|markdown|txt))$/i.exec(
    parsed.href,
  );
  if (ghBlob) {
    return `https://raw.githubusercontent.com/${ghBlob[1]}/${ghBlob[2]}/${ghBlob[3]}`;
  }

  return parsed.href;
}

function looksLikeMarkdownUrl(url: string, contentType: string): boolean {
  if (/text\/markdown|text\/x-markdown/i.test(contentType)) return true;
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    return /\.(md|markdown|mdx)$/.test(pathname);
  } catch {
    return false;
  }
}

function looksLikePlainTextUrl(url: string, contentType: string): boolean {
  if (/^text\/plain\b/i.test(contentType) && !looksLikeMarkdownUrl(url, contentType)) {
    try {
      const pathname = new URL(url).pathname.toLowerCase();
      if (pathname.endsWith('.txt')) return true;
    } catch {
      return false;
    }
  }
  return false;
}

/** Wikipedia tiene API REST oficial con CORS `*`: carga instantánea y sin proxies. */
async function tryWikipediaRestHtml(targetUrl: string): Promise<string | null> {
  try {
    const u = new URL(targetUrl);
    if (!/^[a-z-]+\.(?:m\.)?wikipedia\.org$/i.test(u.hostname)) return null;
    const match = /^\/wiki\/([^#?]+)/.exec(u.pathname);
    if (!match) return null;
    const desktopHost = u.hostname.replace(/\.m\.wikipedia\.org$/i, '.wikipedia.org');
    const apiUrl = `https://${desktopHost}/api/rest_v1/page/html/${match[1]}`;
    const res = await fetch(apiUrl, { signal: AbortSignal.timeout(9000) });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export async function tryJinaReaderFallback(
  targetUrl: string,
): Promise<LoadedUrlDocument | null> {
  try {
    const jinaUrl = `https://r.jina.ai/${targetUrl}`;
    const res = await fetch(jinaUrl, {
      headers: { Accept: 'text/plain' },
      signal: AbortSignal.timeout(14000),
    });
    if (!res.ok) return null;
    const raw = await res.text();
    if (!raw || raw.trim().length < 40) return null;
    if (isVerificationPageMarkdown(raw)) return null;

    // Limpiar cabeceras de metadatos de Jina ("Title: ...\nURL Source: ...\nMarkdown Content:\n")
    let titleFromHeader = '';
    const titleMatch = /^Title:\s*(.+)$/m.exec(raw);
    if (titleMatch) titleFromHeader = titleMatch[1]!.trim();

    let mdBody = raw;
    const markerIdx = raw.indexOf('Markdown Content:');
    if (markerIdx >= 0) {
      mdBody = raw.slice(markerIdx + 'Markdown Content:'.length).trim();
    }

    const host = new URL(targetUrl).hostname.replace(/^www\./, '');
    const rendered = renderMarkdownDocument(mdBody, {
      fallbackTitle: titleFromHeader || host,
      baseUrl: targetUrl,
    });

    return {
      title: titleFromHeader || rendered.title,
      siteName: host,
      faviconUrl: new URL('/favicon.ico', targetUrl).href,
      readerHtml: rendered.html,
      sanitizedFullHtml: rendered.html,
      toc: rendered.toc,
      wordCount: rendered.wordCount,
      finalUrl: targetUrl,
      via: 'Jina Reader',
    };
  } catch {
    return null;
  }
}

function extractArticleWithOptionalBpc(
  rawHtml: string,
  pageUrl: string,
  bpcRule: BpcRule | null,
): ExtractedWebArticle {
  const cleanedHtml = bpcRule ? applyBpcDomCleanup(rawHtml, bpcRule, pageUrl) : rawHtml;
  return extractArticleFromHtml(cleanedHtml, pageUrl);
}

export async function fetchUrlForReader(
  rawUrl: string,
  onProgress?: (statusText: string) => void,
): Promise<LoadedUrlDocument> {
  const targetUrl = normalizeUserUrl(rawUrl);
  const host = new URL(targetUrl).hostname.replace(/^www\./, '');

  // 0. Vía rápida oficial para Wikipedia (CORS nativo)
  const wikiHtml = await tryWikipediaRestHtml(targetUrl);
  if (wikiHtml) {
    onProgress?.(`Extrayendo artículo de ${host}…`);
    const article = extractArticleFromHtml(wikiHtml, targetUrl);
    const cleanTitle = decodeURIComponent(
      new URL(targetUrl).pathname.replace(/^\/wiki\//, '').replace(/_/g, ' '),
    );
    return {
      ...article,
      title: cleanTitle || article.title,
      finalUrl: targetUrl,
      via: 'Wikipedia REST (directo)',
    };
  }

  // 0.5 Regla opcional de Bypass Paywalls Clean (lazy-load, sin cookies)
  const bpcRule = await findRuleForUrl(targetUrl).catch(() => null);
  const bpcProfile = bpcRule ? buildRequestProfile(bpcRule, host) : null;
  const hasProfileHeaders =
    bpcProfile !== null && Object.keys(bpcProfile.headers).length > 0;
  const errors: string[] = [];
  let lastHtmlWasVerification = false;
  let sawRealArticleHtml = false;

  if (bpcRule && bpcProfile && hasProfileHeaders) {
    // Intento directo con cabeceras de perfil (útil si el sitio expone CORS abierto)
    try {
      onProgress?.(`Conectando con ${host}…`);
      const directProfileRes = await fetch(targetUrl, {
        headers: bpcProfile.headers,
        signal: AbortSignal.timeout(6500),
      });
      if (directProfileRes.ok) {
        const text = await directProfileRes.text();
        if (text.trim().length > 0) {
          if (isVerificationPageHtml(text)) {
            lastHtmlWasVerification = true;
            errors.push(`BPC · ${bpcProfile.label} · Directo: página de verificación`);
          } else {
            lastHtmlWasVerification = false;
            const resolvedUrl = directProfileRes.url || targetUrl;
            const extracted = extractArticleWithOptionalBpc(text, resolvedUrl, bpcRule);
            if (extracted.wordCount >= 20) {
              return {
                ...extracted,
                finalUrl: resolvedUrl,
                via: `BPC · ${bpcProfile.label} · Directo`,
              };
            }
          }
        }
      } else {
        const errBody = await directProfileRes.text().catch(() => '');
        if (isVerificationPageHtml(errBody)) {
          lastHtmlWasVerification = true;
          errors.push(`BPC · ${bpcProfile.label} · Directo: página de verificación`);
        }
      }
    } catch {
      // Bloqueo CORS o cabeceras restringidas por el navegador
    }

    // Proxies que admiten reenvío de cabeceras (ej. proxy propio)
    const headerHops = getHtmlPageHops({ requireHeaders: true });
    for (const hop of headerHops) {
      try {
        onProgress?.(`Abriendo ${host} vía ${hop.name}…`);
        const init = hop.buildRequestInit?.(targetUrl, bpcProfile.headers) ?? {};
        const res = await fetch(hop.buildUrl(targetUrl), {
          ...init,
          signal: AbortSignal.timeout(11000),
        });
        if (!res.ok) {
          const errBody = await res.text().catch(() => '');
          if (isVerificationPageHtml(errBody)) {
            lastHtmlWasVerification = true;
            errors.push(`${hop.name}: página de verificación (HTTP ${res.status})`);
          } else {
            errors.push(`${hop.name}: HTTP ${res.status}`);
          }
          continue;
        }
        const unwrapped = hop.unwrap
          ? await hop.unwrap(res)
          : { body: await res.text(), status: res.status, finalUrl: targetUrl };
        const rawBody = unwrapped.body ?? '';
        if (!rawBody.trim()) {
          errors.push(`${hop.name}: respuesta vacía`);
          continue;
        }
        if (isVerificationPageHtml(rawBody)) {
          lastHtmlWasVerification = true;
          errors.push(`${hop.name}: página de verificación`);
          continue;
        }
        lastHtmlWasVerification = false;
        const resolvedUrl = unwrapped.finalUrl || targetUrl;
        const article = extractArticleWithOptionalBpc(rawBody, resolvedUrl, bpcRule);
        if (article.wordCount >= 18) {
          return {
            ...article,
            finalUrl: resolvedUrl,
            via: `BPC · ${bpcProfile.label} · ${hop.name}`,
          };
        }
        errors.push(`${hop.name}: contenido dinámico insuficiente (${article.wordCount} palabras)`);
      } catch (err) {
        errors.push(`${hop.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  // 1. Intento directo rápido (funciona en raw.githubusercontent.com, blogs estáticos con CORS *).
  //    Solo si el usuario tiene un proxy CORS propio configurado: si no, el
  //    navegador fallará por CORS en casi todos los dominios y solo añadiría
  //    6,5 s de espera y un error confuso ("Failed to fetch").
  if (!hasProfileHeaders && getCustomCorsProxy()) {
    try {
      onProgress?.(`Conectando con ${host}…`);
      const directRes = await fetch(targetUrl, { signal: AbortSignal.timeout(6500) });
      if (directRes.ok) {
        const ct = directRes.headers.get('content-type') ?? '';
        const text = await directRes.text();
        if (text.trim().length > 0) {
          if (looksLikeMarkdownUrl(targetUrl, ct)) {
            const rendered = renderMarkdownDocument(text, {
              fallbackTitle: host,
              baseUrl: targetUrl,
            });
            return {
              title: rendered.title,
              siteName: host,
              faviconUrl: new URL('/favicon.ico', targetUrl).href,
              readerHtml: rendered.html,
              sanitizedFullHtml: rendered.html,
              toc: rendered.toc,
              wordCount: rendered.wordCount,
              finalUrl: directRes.url || targetUrl,
              via: 'Directo',
            };
          }
          if (looksLikePlainTextUrl(targetUrl, ct)) {
            const rendered = renderPlainTextDocument(text, host);
            return {
              title: rendered.title,
              siteName: host,
              faviconUrl: new URL('/favicon.ico', targetUrl).href,
              readerHtml: rendered.html,
              sanitizedFullHtml: rendered.html,
              toc: rendered.toc,
              wordCount: rendered.wordCount,
              finalUrl: directRes.url || targetUrl,
              via: 'Directo (.txt)',
            };
          }
          if (isVerificationPageHtml(text)) {
            lastHtmlWasVerification = true;
            errors.push('Directo: página de verificación');
          } else {
            lastHtmlWasVerification = false;
            sawRealArticleHtml = true;
            const resolvedUrl = directRes.url || targetUrl;
            const extracted = extractArticleWithOptionalBpc(text, resolvedUrl, bpcRule);
            if (extracted.wordCount >= 20) {
              return {
                ...extracted,
                finalUrl: resolvedUrl,
                via: bpcProfile ? `BPC · ${bpcProfile.label} · Directo` : 'Directo',
              };
            }
          }
        }
      } else {
        const errBody = await directRes.text().catch(() => '');
        if (isVerificationPageHtml(errBody)) {
          lastHtmlWasVerification = true;
          errors.push(`Directo: página de verificación (HTTP ${directRes.status})`);
        } else {
          errors.push(`Directo: HTTP ${directRes.status}`);
        }
      }
    } catch (err) {
      // Bloqueo CORS esperado en la mayoría de dominios: pasamos a la cascada de proxies
      errors.push(`Directo: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 2. Cascada automática de proxies CORS
  const hops = getHtmlPageHops();

  for (const hop of hops) {
    // Si ya probamos este proxy con cabeceras BPC, no repetir la petición
    if (hasProfileHeaders && hop.supportsHeaders) continue;
    try {
      onProgress?.(`Abriendo ${host} vía ${hop.name}…`);
      const res = await fetch(hop.buildUrl(targetUrl), {
        signal: AbortSignal.timeout(11000),
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        if (isVerificationPageHtml(errBody)) {
          lastHtmlWasVerification = true;
          errors.push(`${hop.name}: página de verificación (HTTP ${res.status})`);
        } else {
          errors.push(`${hop.name}: HTTP ${res.status}`);
        }
        continue;
      }

      const unwrapped = hop.unwrap
        ? await hop.unwrap(res)
        : { body: await res.text(), status: res.status, finalUrl: targetUrl };

      const rawBody = unwrapped.body ?? '';
      if (!rawBody.trim()) {
        errors.push(`${hop.name}: respuesta vacía`);
        continue;
      }

      const resolvedUrl = unwrapped.finalUrl || targetUrl;
      if (looksLikeMarkdownUrl(resolvedUrl, '')) {
        const rendered = renderMarkdownDocument(rawBody, {
          fallbackTitle: host,
          baseUrl: resolvedUrl,
        });
        return {
          title: rendered.title,
          siteName: host,
          faviconUrl: new URL('/favicon.ico', resolvedUrl).href,
          readerHtml: rendered.html,
          sanitizedFullHtml: rendered.html,
          toc: rendered.toc,
          wordCount: rendered.wordCount,
          finalUrl: resolvedUrl,
          via: hop.name,
        };
      }

      if (isVerificationPageHtml(rawBody)) {
        lastHtmlWasVerification = true;
        errors.push(`${hop.name}: página de verificación`);
        continue;
      }
      lastHtmlWasVerification = false;
      sawRealArticleHtml = true;

      const article = extractArticleWithOptionalBpc(rawBody, resolvedUrl, bpcRule);
      if (article.wordCount >= 18) {
        return {
          ...article,
          finalUrl: resolvedUrl,
          via: bpcProfile ? `BPC · ${bpcProfile.label} · ${hop.name}` : hop.name,
        };
      }
      errors.push(`${hop.name}: contenido dinámico insuficiente (${article.wordCount} palabras)`);
    } catch (err) {
      errors.push(`${hop.name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 3. Respaldo para SPAs dinámicas o sitios que requieren renderizado lector
  onProgress?.(`Extrayendo vista de lectura de ${host}…`);
  const jinaDoc = await tryJinaReaderFallback(targetUrl);
  if (jinaDoc) return jinaDoc;

  // Si algún hop devolvió una página de verificación (p. ej. el challenge de
  // Cloudflare delante de DataDome), Jina también suele devolver otro challenge
  // y el artículo no llegó: avisamos con los botones de abrir/pegar/reintentar.
  // Si un hop llegó a devolver HTML real pero con pocas palabras, es un error
  // de extracción, no una verificación.
  if (lastHtmlWasVerification && !sawRealArticleHtml) {
    throw new VerificationPageError(targetUrl);
  }

  throw new Error(
    `No fue posible descargar esa URL desde el navegador (${errors.slice(0, 2).join(' · ') || 'bloqueo remoto'}). Puedes pegar el texto o configurar un proxy propio en Opciones.`,
  );
}
