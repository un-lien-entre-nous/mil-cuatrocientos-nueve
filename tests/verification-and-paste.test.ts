import { afterEach, describe, expect, it, vi } from 'vitest';
import * as corsProxies from '../src/bridge/cors-proxies';
import {
  VerificationPageError,
  fetchUrlForReader,
  isVerificationPageHtml,
  isVerificationPageMarkdown,
  tryJinaReaderFallback,
} from '../src/reader/url-loader';
import * as ruleMatcher from '../src/reader/paywall/rule-matcher';
import { buildPastedDocumentRecord, looksLikeHtmlPaste } from '../src/reader/paste-parser';
import { sanitizeHtmlFragment } from '../src/reader/html-sanitizer';
import { finalizeRenderedHtml } from '../src/reader/markdown-renderer';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('detección de páginas de verificación (HTML y Markdown)', () => {
  it('detecta señales positivas en HTML', () => {
    expect(isVerificationPageHtml('<html><head><title>Just a moment...</title></head><body></body></html>')).toBe(true);
    expect(
      isVerificationPageHtml('<html><head><title>Performing security verification</title></head><body></body></html>'),
    ).toBe(true);
    expect(
      isVerificationPageHtml('<html><head><title>Checking your browser</title></head><body></body></html>'),
    ).toBe(true);
    expect(
      isVerificationPageHtml(
        '<html><body><iframe src="https://geo.captcha-delivery.com/captcha/?t=bv"></iframe></body></html>',
      ),
    ).toBe(true);
    expect(
      isVerificationPageHtml('<div id="cf-browser-verification">Wait...</div>'),
    ).toBe(true);
    expect(
      isVerificationPageHtml('<script src="/cdn-cgi/challenge-platform/h/g/orchestrate/chl_page/v1"></script>'),
    ).toBe(true);
    expect(
      isVerificationPageHtml('<html><body><p>Please verify you are human to continue.</p></body></html>'),
    ).toBe(true);
    expect(
      isVerificationPageHtml('<html><body><p>Please enable JavaScript and cookies to continue.</p></body></html>'),
    ).toBe(true);
  });

  it('no marca artículos normales ni texto vacío como página de verificación en HTML', () => {
    expect(isVerificationPageHtml('')).toBe(false);
    expect(
      isVerificationPageHtml(`
        <!doctype html>
        <html>
          <head><title>Cómo leer mejor en pantalla</title></head>
          <body>
            <article>
              <h1>Cómo leer mejor en pantalla</h1>
              <p>Una buena tipografía y un ancho de columna equilibrado reducen la fatiga visual durante sesiones largas de estudio.</p>
            </article>
          </body>
        </html>
      `),
    ).toBe(false);

    // Un artículo largo que menciona de pasada la frase "verify you are human" no debe ser falso positivo
    const longEssay = Array.from({ length: 450 }, (_, i) => `palabra${i}`).join(' ');
    expect(
      isVerificationPageHtml(
        `<html><head><title>Historia de la web</title></head><body><article><p>${longEssay} verify you are human.</p></article></body></html>`,
      ),
    ).toBe(false);
  });

  it('detecta señales positivas y negativas en Markdown (Jina Reader)', () => {
    expect(
      isVerificationPageMarkdown(
        'Title: Just a moment...\nURL Source: https://example.com/\n\nMarkdown Content:\nPerforming security verification\n',
      ),
    ).toBe(true);
    expect(
      isVerificationPageMarkdown(
        'Title: Checking your browser\nURL Source: https://example.com/\n\nMarkdown Content:\nEnable JavaScript and cookies to continue.\n',
      ),
    ).toBe(true);
    expect(
      isVerificationPageMarkdown(
        'Markdown Content:\nPlease verify you are human before continuing.\n',
      ),
    ).toBe(true);
    expect(
      isVerificationPageMarkdown(
        'Markdown Content:\nBlocked by https://geo.captcha-delivery.com/captcha/\n',
      ),
    ).toBe(true);

    expect(isVerificationPageMarkdown('')).toBe(false);
    expect(
      isVerificationPageMarkdown(
        'Title: Ensayo sobre arquitectura\nURL Source: https://example.com/ensayo\n\nMarkdown Content:\n# Ensayo sobre arquitectura\n\nLa luz natural transforma los espacios interiores y guía el recorrido del visitante.\n',
      ),
    ).toBe(false);
  });
});

describe('tryJinaReaderFallback y fetchUrlForReader ante páginas de verificación', () => {
  it('tryJinaReaderFallback descarta Markdown de verificación y devuelve null', async () => {
    const jinaChallenge = [
      'Title: Just a moment...',
      'URL Source: https://example.org/story',
      'Warning: Target URL returned error 403: Forbidden',
      '',
      'Markdown Content:',
      'Performing security verification. Please verify you are human.',
    ].join('\n');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(jinaChallenge, { status: 200, headers: { 'content-type': 'text/plain' } }),
    );

    const doc = await tryJinaReaderFallback('https://example.org/story');
    expect(doc).toBeNull();
  });

  it('tryJinaReaderFallback devuelve el artículo cuando Jina entrega Markdown legítimo', async () => {
    const jinaArticle = [
      'Title: Artículo legítimo',
      'URL Source: https://example.org/story',
      '',
      'Markdown Content:',
      '# Artículo legítimo',
      '',
      'Este es el primer párrafo de un artículo completo devuelto por Jina Reader con suficiente contenido para leer.',
    ].join('\n');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(jinaArticle, { status: 200, headers: { 'content-type': 'text/plain' } }),
    );

    const doc = await tryJinaReaderFallback('https://example.org/story');
    expect(doc).not.toBeNull();
    expect(doc?.title).toBe('Artículo legítimo');
    expect(doc?.via).toBe('Jina Reader');
  });

  it('fetchUrlForReader lanza VerificationPageError cuando todos los hops devuelven página de verificación', async () => {
    const targetUrl = 'https://example.org/protected-article';
    const verificationHtml =
      '<!doctype html><html><head><title>Just a moment...</title></head><body><iframe src="https://geo.captcha-delivery.com/captcha/?t=bv"></iframe></body></html>';
    const jinaVerification =
      'Title: Just a moment...\nURL Source: https://example.org/protected-article\n\nMarkdown Content:\nPerforming security verification\n';

    vi.spyOn(ruleMatcher, 'findRuleForUrl').mockResolvedValue(null);
    vi.spyOn(corsProxies, 'getHtmlPageHops').mockReturnValue([
      {
        name: 'MockProxy',
        buildUrl: (u) => `https://proxy.test/?url=${encodeURIComponent(u)}`,
        supportsHeaders: false,
      },
    ]);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.startsWith('https://r.jina.ai/')) {
        return new Response(jinaVerification, {
          status: 200,
          headers: { 'content-type': 'text/plain' },
        });
      }
      return new Response(verificationHtml, {
        status: 200,
        headers: { 'content-type': 'text/html' },
      });
    });

    await expect(fetchUrlForReader(targetUrl)).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(VerificationPageError);
      const vErr = err as VerificationPageError;
      expect(vErr.url).toBe(targetUrl);
      expect(vErr.message).toContain('página de verificación');
      return true;
    });
  });

  it('fetchUrlForReader mantiene el Error genérico si los fallos son de red y no páginas de verificación', async () => {
    const targetUrl = 'https://example.org/offline-article';

    vi.spyOn(ruleMatcher, 'findRuleForUrl').mockResolvedValue(null);
    vi.spyOn(corsProxies, 'getHtmlPageHops').mockReturnValue([
      {
        name: 'MockProxy',
        buildUrl: (u) => `https://proxy.test/?url=${encodeURIComponent(u)}`,
        supportsHeaders: false,
      },
    ]);

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(fetchUrlForReader(targetUrl)).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(Error);
      expect(err).not.toBeInstanceOf(VerificationPageError);
      return true;
    });
  });
});

describe('paste-parser: construcción de StoredDocumentRecord para texto plano, Markdown y HTML pegado', () => {
  it('detecta HTML pegado y produce un StoredDocumentRecord kind="html" válido y sanitizable', () => {
    const rawHtml = `
      <article>
        <h1>Crónica de viaje</h1>
        <p>El tren cruzó las montañas al amanecer mientras la niebla se disipaba lentamente.</p>
        <h2>Segunda parada</h2>
        <p>En la estación nos esperaba café recién hecho.</p>
        <script>window.__evil = true;</script>
      </article>
    `;

    expect(looksLikeHtmlPaste(rawHtml)).toBe(true);

    const record = buildPastedDocumentRecord(rawHtml, { now: 1700000000000, id: 'html-test-1' });
    expect(record.id).toBe('html-test-1');
    expect(record.kind).toBe('html');
    expect(record.title).toBe('Crónica de viaje');
    expect(record.subtitle).toBe('HTML pegado');
    expect(record.rawContent).toBe(rawHtml.trim());
    expect(record.wordCount).toBeGreaterThan(10);
    expect(record.toc?.length).toBeGreaterThanOrEqual(2);
    expect(record.createdAt).toBe(1700000000000);
    expect(record.updatedAt).toBe(1700000000000);

    // Verificar que el mismo pipeline de renderizado elimina scripts peligrosos
    const rendered = finalizeRenderedHtml(sanitizeHtmlFragment(record.rawContent ?? ''), record.title);
    expect(rendered.html).toContain('Crónica de viaje');
    expect(rendered.html).not.toContain('<script');
    expect(rendered.html).not.toContain('window.__evil');
  });

  it('produce un StoredDocumentRecord kind="txt" para texto plano y kind="md" para Markdown', () => {
    const plain = 'Primer párrafo de notas rápidas.\n\nSegundo párrafo con más detalles.';
    expect(looksLikeHtmlPaste(plain)).toBe(false);

    const txtRec = buildPastedDocumentRecord(plain, { now: 1700000000001, id: 'paste-txt-1' });
    expect(txtRec.id).toBe('paste-txt-1');
    expect(txtRec.kind).toBe('txt');
    expect(txtRec.subtitle).toBe('Nota local');
    expect(txtRec.rawContent).toBe(plain);
    expect(txtRec.wordCount).toBeGreaterThan(5);

    const md = '# Título en Markdown\n\nUn párrafo con **énfasis** y una lista:\n\n- Elemento 1\n- Elemento 2';
    expect(looksLikeHtmlPaste(md)).toBe(false);

    const mdRec = buildPastedDocumentRecord(md, { now: 1700000000002, id: 'paste-md-1' });
    expect(mdRec.kind).toBe('md');
    expect(mdRec.title).toBe('Título en Markdown');
    expect(mdRec.toc).toHaveLength(1);
    expect(mdRec.wordCount).toBeGreaterThan(5);
  });
});
