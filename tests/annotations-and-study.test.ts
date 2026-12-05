import { beforeEach, describe, expect, it } from 'vitest';

import {
  clearAllAnnotations,
  createBookmarkId,
  createHighlightId,
  deleteAnnotationsForDocument,
  listBookmarksForDocument,
  listHighlightsForDocument,
  saveBookmark,
  saveHighlight,
  type BookmarkRecord,
  type HighlightRecord,
} from '../src/reader/annotations-store';
import {
  createHighlightAnchorsFromRange,
  extractIntersectingTranslation,
  resolveHighlightSegmentsToRanges,
} from '../src/reader/dom-anchors';
import { findRangesMatchingQuery } from '../src/reader/document-search';
import { buildAnnotationsMarkdown, slugifyFilename } from '../src/reader/markdown-exporter';

describe('Subrayados, notas, marcadores, búsqueda y convivencia con 1409', () => {
  beforeEach(async () => {
    document.body.innerHTML = '';
    await clearAllAnnotations();
  });

  it('1. Ancla con exactitud la 2ª ocurrencia repetida sin saltar jamás a la 1ª', () => {
    const article = document.createElement('article');
    article.innerHTML = `
      <h2>Acto III</h2>
      <p>To be or not to be, that is the real question here.</p>
    `;
    document.body.append(article);

    const p = article.querySelector('p')!;
    const textNode = p.firstChild as Text;
    const secondIdx = textNode.data.indexOf('to be', 5);
    expect(secondIdx).toBeGreaterThan(10);

    const range = document.createRange();
    range.setStart(textNode, secondIdx);
    range.setEnd(textNode, secondIdx + 5);

    const anchored = createHighlightAnchorsFromRange(range, article);
    expect(anchored).not.toBeNull();
    expect(anchored!.fullQuote).toBe('to be');
    expect(anchored!.sectionTitle).toBe('Acto III');
    expect(anchored!.segments).toHaveLength(1);
    expect(anchored!.segments[0]!.startOffset).toBe(secondIdx);

    const resolved = resolveHighlightSegmentsToRanges(anchored!.segments, article);
    expect(resolved).toHaveLength(1);
    expect(resolved[0]!.toString()).toBe('to be');
    expect(resolved[0]!.startOffset).toBe(secondIdx);
  });

  it('2. Soporta selecciones multi-párrafo unificadas en una sola cita y anclaje por bloque', () => {
    const article = document.createElement('article');
    article.innerHTML = `
      <h2>Capítulo 1</h2>
      <p>Primera oración de apertura. Final del primer párrafo.</p>
      <p>Inicio del segundo párrafo con continuación.</p>
    `;
    document.body.append(article);

    const [p1, p2] = article.querySelectorAll('p');
    const t1 = p1!.firstChild as Text;
    const t2 = p2!.firstChild as Text;

    const r = document.createRange();
    r.setStart(t1, t1.data.indexOf('Final del primer párrafo.'));
    r.setEnd(t2, 'Inicio del segundo párrafo'.length);

    const anchored = createHighlightAnchorsFromRange(r, article);
    expect(anchored).not.toBeNull();
    expect(anchored!.segments).toHaveLength(2);
    expect(anchored!.fullQuote).toBe('Final del primer párrafo.\n\nInicio del segundo párrafo');

    const resolved = resolveHighlightSegmentsToRanges(anchored!.segments, article);
    expect(resolved).toHaveLength(2);
    expect(resolved[0]!.toString()).toBe('Final del primer párrafo.');
    expect(resolved[1]!.toString()).toBe('Inicio del segundo párrafo');
  });

  it('3. Convivencia bidireccional 100% intacta con contenedores de traducción de 1409', () => {
    const article = document.createElement('article');
    article.innerHTML = `<p>The quick brown fox jumps over the lazy dog.</p>`;
    document.body.append(article);

    const p = article.querySelector('p')!;
    const initialTn = p.firstChild as Text;

    // A) Subrayar PRIMERO "quick brown fox"
    const hlRange = document.createRange();
    const start = initialTn.data.indexOf('quick brown fox');
    hlRange.setStart(initialTn, start);
    hlRange.setEnd(initialTn, start + 'quick brown fox'.length);

    const anchored = createHighlightAnchorsFromRange(hlRange, article)!;
    expect(anchored.fullQuote).toBe('quick brown fox');

    // Simular que 1409 traduce la palabra "quick" -> "rápido" (mostrando 'back')
    p.innerHTML = `The <span class="ext-trans-container ext-trans-flipped" data-original-text="quick" data-translated-text="rápido" data-showing="back">rápido</span> brown fox jumps over the lazy dog.`;

    const resolvedWhileWordTranslated = resolveHighlightSegmentsToRanges(anchored.segments, article);
    expect(resolvedWhileWordTranslated).toHaveLength(1);
    expect(resolvedWhileWordTranslated[0]!.toString()).toBe('rápido brown fox');
    expect(
      extractIntersectingTranslation(resolvedWhileWordTranslated[0]!, article),
    ).toBe('rápido');

    // Simular flip a 'front' (original visible)
    const spanWord = p.querySelector<HTMLElement>('.ext-trans-container')!;
    spanWord.textContent = 'quick';
    spanWord.dataset.showing = 'front';

    const resolvedWhenFlippedFront = resolveHighlightSegmentsToRanges(anchored.segments, article);
    expect(resolvedWhenFlippedFront[0]!.toString()).toBe('quick brown fox');

    // B) Seleccionar y subrayar DESPUÉS de que 1409 haya traducido toda la oración en modo fluido
    p.innerHTML = `<span class="ext-trans-fluid-container ext-trans-fluid-flipped" data-original-text="The quick brown fox jumps over the lazy dog." data-translated-text="El rápido zorro marrón salta sobre el perro perezoso." data-showing="back">El rápido zorro marrón salta sobre el perro perezoso.</span>`;
    const fluidEl = p.querySelector<HTMLElement>('.ext-trans-fluid-container')!;
    const selAll = document.createRange();
    selAll.selectNodeContents(fluidEl);

    const anchoredFromTranslated = createHighlightAnchorsFromRange(selAll, article)!;
    // Recupera el texto ORIGINAL limpio Y guarda la traducción de 1409
    expect(anchoredFromTranslated.fullQuote).toBe('The quick brown fox jumps over the lazy dog.');
    expect(anchoredFromTranslated.translatedText).toBe(
      'El rápido zorro marrón salta sobre el perro perezoso.',
    );
  });

  it('4. Persiste, ordena en orden de lectura, aísla entradas ZIP y limpia al borrar documento', async () => {
    const hLater: HighlightRecord = {
      id: createHighlightId(),
      docId: 'doc-1',
      entryKey: 'cap-1.md',
      color: 'blue',
      quote: 'Segundo párrafo citado',
      note: 'Mi segunda nota',
      segments: [
        {
          blockIndex: 4,
          startOffset: 0,
          endOffset: 22,
          quote: 'Segundo párrafo citado',
          prefix: '',
          suffix: '',
        },
      ],
      createdAt: 100,
      updatedAt: 100,
    };

    const hEarlier: HighlightRecord = {
      id: createHighlightId(),
      docId: 'doc-1',
      entryKey: 'cap-1.md',
      color: 'amber',
      quote: 'Primer párrafo citado',
      note: '',
      segments: [
        {
          blockIndex: 1,
          startOffset: 5,
          endOffset: 26,
          quote: 'Primer párrafo citado',
          prefix: '',
          suffix: '',
        },
      ],
      createdAt: 200,
      updatedAt: 200,
    };

    const hOtherChapter: HighlightRecord = {
      ...hEarlier,
      id: createHighlightId(),
      entryKey: 'cap-2.md',
    };

    await saveHighlight(hLater);
    await saveHighlight(hEarlier);
    await saveHighlight(hOtherChapter);

    const bm: BookmarkRecord = {
      id: createBookmarkId(),
      docId: 'doc-1',
      entryKey: 'cap-1.md',
      blockIndex: 3,
      scrollProgress: 0.42,
      excerpt: 'Punto intermedio del capítulo',
      label: 'Repasar mañana',
      createdAt: 300,
    };
    await saveBookmark(bm);

    const listCap1 = await listHighlightsForDocument('doc-1', 'cap-1.md');
    expect(listCap1.map((x) => x.quote)).toEqual([
      'Primer párrafo citado',
      'Segundo párrafo citado',
    ]);

    const bmsCap1 = await listBookmarksForDocument('doc-1', 'cap-1.md');
    expect(bmsCap1).toHaveLength(1);
    expect(bmsCap1[0]!.label).toBe('Repasar mañana');

    await deleteAnnotationsForDocument('doc-1');
    expect(await listHighlightsForDocument('doc-1')).toHaveLength(0);
    expect(await listBookmarksForDocument('doc-1')).toHaveLength(0);
  });

  it('5. Búsqueda interna encuentra texto ignorando tildes/mayúsculas y cruzando nodos inline sin mutar el DOM', () => {
    const article = document.createElement('article');
    article.innerHTML = `<p>La <em>canción</em> eléctrica resonó en el salón principal.</p>`;
    document.body.append(article);
    const htmlBefore = article.innerHTML;

    const hits = findRangesMatchingQuery(article, 'cancion electrica');
    expect(hits).toHaveLength(1);
    expect(hits[0]!.toString()).toBe('canción eléctrica');
    // Jamás muta el DOM de #readerArticle
    expect(article.innerHTML).toBe(htmlBefore);
  });

  it('6. Exporta subrayados, notas, traducciones de 1409 y marcadores en Markdown limpio', () => {
    const md = buildAnnotationsMarkdown({
      doc: {
        title: 'El arte de leer sin fronteras',
        byline: 'A. Autor',
        sourceUrl: 'https://example.com/article',
      },
      highlights: [
        {
          record: {
            id: 'hl-1',
            docId: 'doc-x',
            entryKey: '',
            color: 'pink',
            quote: 'Language is a living bridge.',
            note: 'Idea central del ensayo.',
            sectionTitle: 'Introducción',
            segments: [],
            createdAt: Date.UTC(2026, 11, 5),
            updatedAt: Date.UTC(2026, 11, 5),
          },
          liveTranslation: 'El lenguaje es un puente vivo.',
        },
      ],
      bookmarks: [
        {
          id: 'bm-1',
          docId: 'doc-x',
          entryKey: '',
          blockIndex: 5,
          scrollProgress: 0.65,
          sectionTitle: 'Conclusión',
          label: 'Cita clave',
          excerpt: 'Volver sobre este argumento final.',
          createdAt: Date.UTC(2026, 11, 5),
        },
      ],
    });

    expect(md).toContain('# El arte de leer sin fronteras');
    expect(md).toContain('### Introducción');
    expect(md).toContain('> Language is a living bridge.');
    expect(md).toContain('> *Traducción (1409):* El lenguaje es un puente vivo.');
    expect(md).toContain('**Nota:** Idea central del ensayo.');
    expect(md).toContain('## Marcadores de posición');
    expect(md).toContain('**65%** — *Conclusión*: **[Cita clave]** «Volver sobre este argumento final.»');
    expect(slugifyFilename('El arte de leer: ¡Sin fronteras!')).toBe(
      'el-arte-de-leer-sin-fronteras',
    );
  });
});
