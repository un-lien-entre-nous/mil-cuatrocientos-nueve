/**
 * dom-anchors.ts — Anclaje bidireccional en espacio de texto original limpio
 * (100% compatible con contenedores .ext-trans-container y .ext-trans-fluid-container
 * de 1409, sin mutar jamás ningún nodo de #readerArticle).
 */

import { CONTAINER_SELECTOR } from '~/core/config';
import type { HighlightSegmentAnchor } from './annotations-store';

export const ANCHOR_BLOCK_SELECTOR =
  'p, h1, h2, h3, h4, h5, h6, li, pre, td, th, dt, dd, figcaption, blockquote';

const OWN_UI_SELECTOR = `${CONTAINER_SELECTOR}, .ext-trans-loading`;

interface CleanUnit {
  kind: 'text' | 'container';
  textNode: Text;
  containerEl?: HTMLElement;
  cleanStart: number;
  cleanEnd: number;
  cleanText: string;
  shownText: string;
}

/**
 * Devuelve todos los bloques anclables dentro de `#readerArticle` en orden
 * determinista de documento.
 */
export function listAnchorBlocks(articleEl: HTMLElement): HTMLElement[] {
  const blocks = Array.from(articleEl.querySelectorAll<HTMLElement>(ANCHOR_BLOCK_SELECTOR));
  return blocks.length > 0 ? blocks : [articleEl];
}

/**
 * Encuentra el bloque anclable más específico que contiene a `node` dentro de `articleEl`.
 */
export function findOwningBlock(
  node: Node | null,
  articleEl: HTMLElement,
): { block: HTMLElement; blockIndex: number } | null {
  if (!node || !articleEl.contains(node)) return null;
  const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
  if (!el) return null;

  const blocks = listAnchorBlocks(articleEl);
  if (blocks.length === 1 && blocks[0] === articleEl) {
    return { block: articleEl, blockIndex: 0 };
  }

  // Subir desde `el` buscando el primer ancestro que esté en `blocks`
  let cur: Element | null = el;
  while (cur && cur !== articleEl) {
    if (cur instanceof HTMLElement && cur.matches(ANCHOR_BLOCK_SELECTOR)) {
      const idx = blocks.indexOf(cur);
      if (idx >= 0) return { block: cur, blockIndex: idx };
    }
    cur = cur.parentElement;
  }
  return { block: blocks[0]!, blockIndex: 0 };
}

/**
 * Encuentra el título de sección (`h1..h4`) más cercano anterior o igual al bloque dado.
 */
export function findNearestSectionTitle(
  articleEl: HTMLElement,
  blockIndex: number,
): string | undefined {
  const blocks = listAnchorBlocks(articleEl);
  const limit = Math.min(blocks.length - 1, Math.max(0, blockIndex));
  for (let i = limit; i >= 0; i--) {
    const b = blocks[i]!;
    if (/^H[1-4]$/.test(b.tagName)) {
      const text = extractBlockCleanText(b).replace(/\s+/g, ' ').trim();
      if (text) return text;
    }
  }
  return undefined;
}

/**
 * Recorre las unidades limpias directas de un bloque (sin descender en bloques hijos
 * anidados como sub-listas `<li><ul><li>...`, para que cada text node pertenezca a un
 * único `blockIndex`).
 */
function collectBlockUnits(block: HTMLElement, treatAsRootOnly = false): CleanUnit[] {
  const units: CleanUnit[] = [];
  const seenContainers = new WeakSet<HTMLElement>();
  let cleanPos = 0;

  const walker = document.createTreeWalker(block, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      if (node === block) return NodeFilter.FILTER_SKIP;
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement;
        if (!treatAsRootOnly && el.matches(ANCHOR_BLOCK_SELECTOR)) {
          return NodeFilter.FILTER_REJECT;
        }
        if (el.hasAttribute('data-reader-ui')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_SKIP;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let cur: Node | null;
  while ((cur = walker.nextNode())) {
    const tn = cur as Text;
    const host = tn.parentElement?.closest<HTMLElement>(OWN_UI_SELECTOR) ?? null;
    if (host && block.contains(host)) {
      if (seenContainers.has(host)) continue;
      seenContainers.add(host);
      const orig = host.classList.contains('ext-trans-loading')
        ? (host.textContent ?? '')
        : (host.dataset.originalText ?? host.textContent ?? '');
      const shown = host.textContent ?? '';
      // Localizar el primer nodo de texto dentro del contenedor (o crear referencia segura)
      const firstTn = findFirstTextNode(host) ?? tn;
      units.push({
        kind: 'container',
        textNode: firstTn,
        containerEl: host,
        cleanStart: cleanPos,
        cleanEnd: cleanPos + orig.length,
        cleanText: orig,
        shownText: shown,
      });
      cleanPos += orig.length;
      continue;
    }

    const raw = tn.data;
    units.push({
      kind: 'text',
      textNode: tn,
      cleanStart: cleanPos,
      cleanEnd: cleanPos + raw.length,
      cleanText: raw,
      shownText: raw,
    });
    cleanPos += raw.length;
  }

  return units;
}

function findFirstTextNode(root: Node): Text | null {
  if (root.nodeType === Node.TEXT_NODE) return root as Text;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  return w.nextNode() as Text | null;
}

export function extractBlockCleanText(block: HTMLElement): string {
  const isFallbackArticle = !block.matches(ANCHOR_BLOCK_SELECTOR);
  return collectBlockUnits(block, isFallbackArticle)
    .map((u) => u.cleanText)
    .join('');
}

function compareDomPoints(aNode: Node, aOffset: number, bNode: Node, bOffset: number): number {
  const ra = document.createRange();
  ra.setStart(aNode, aOffset);
  const rb = document.createRange();
  rb.setStart(bNode, bOffset);
  return ra.compareBoundaryPoints(Range.START_TO_START, rb);
}

/**
 * Convierte un punto de frontera DOM `(container, offset)` dentro de `block` a su
 * offset correspondiente en el espacio de texto original limpio del bloque.
 */
function domPointToCleanOffset(
  _block: HTMLElement,
  units: CleanUnit[],
  domNode: Node,
  domOffset: number,
  isEnd: boolean,
): number {
  if (units.length === 0) return 0;

  // Si el punto apunta directamente a un Element (p. ej. selectNodeContents(el) o bordes de bloque)
  if (domNode.nodeType === Node.ELEMENT_NODE) {
    let total = 0;
    for (const u of units) {
      const unitNode = u.containerEl ?? u.textNode;
      const unitEndOffset =
        u.containerEl !== undefined ? u.containerEl.childNodes.length : u.textNode.length;

      try {
        if (compareDomPoints(domNode, domOffset, unitNode, 0) <= 0) {
          return u.cleanStart;
        }
        if (compareDomPoints(domNode, domOffset, unitNode, unitEndOffset) >= 0) {
          total = u.cleanEnd;
          continue;
        }
        // El punto cae estrictamente dentro de esta unidad
        return isEnd ? u.cleanEnd : u.cleanStart;
      } catch {
        return isEnd ? units[units.length - 1]!.cleanEnd : 0;
      }
    }
    return total;
  }

  // Punto sobre un Text node
  const host = domNode.parentElement?.closest<HTMLElement>(OWN_UI_SELECTOR) ?? null;
  for (const u of units) {
    if (host && u.containerEl === host) {
      if (u.shownText.length === 0) return u.cleanStart;
      if (domOffset <= 0) return u.cleanStart;
      if (domOffset >= u.shownText.length) return u.cleanEnd;
      if (u.containerEl.dataset.showing === 'front' && u.shownText.length === u.cleanText.length) {
        return u.cleanStart + domOffset;
      }
      // Si el usuario seleccionó parcialmente una traducción mostrada en 'back',
      // mapear proporcionalmente o cubrir la palabra entera si es un contenedor de palabra
      if (u.containerEl.classList.contains('ext-trans-container')) {
        return isEnd ? u.cleanEnd : u.cleanStart;
      }
      const ratio = domOffset / u.shownText.length;
      const mapped = isEnd
        ? Math.ceil(ratio * u.cleanText.length)
        : Math.floor(ratio * u.cleanText.length);
      return Math.max(u.cleanStart, Math.min(u.cleanEnd, u.cleanStart + mapped));
    }
    if (u.kind === 'text' && u.textNode === domNode) {
      return u.cleanStart + Math.max(0, Math.min(domOffset, u.cleanText.length));
    }
  }

  return isEnd ? units[units.length - 1]!.cleanEnd : 0;
}

/**
 * Convierte un rango limpio `[cleanStart, cleanEnd]` dentro de `units` en un
 * `Range` vivo sobre los nodos actuales del DOM (incluso si hay traducciones de 1409).
 */
function cleanOffsetsToLiveRange(
  units: CleanUnit[],
  cleanStart: number,
  cleanEnd: number,
): Range | null {
  if (units.length === 0 || cleanEnd <= cleanStart) return null;

  let startNode: Text | null = null;
  let startOffset = 0;
  let endNode: Text | null = null;
  let endOffset = 0;

  for (const u of units) {
    if (!startNode && cleanStart >= u.cleanStart && cleanStart < u.cleanEnd) {
      startNode = u.textNode;
      if (u.kind === 'text') {
        startOffset = cleanStart - u.cleanStart;
      } else if (
        u.containerEl?.dataset.showing === 'front' &&
        u.shownText.length === u.cleanText.length
      ) {
        startOffset = Math.min(u.textNode.length, cleanStart - u.cleanStart);
      } else if (u.containerEl?.classList.contains('ext-trans-container')) {
        startOffset = 0;
      } else {
        const rel = (cleanStart - u.cleanStart) / Math.max(1, u.cleanText.length);
        startOffset = Math.min(u.textNode.length, Math.floor(rel * u.textNode.length));
      }
    }

    if (!endNode && cleanEnd > u.cleanStart && cleanEnd <= u.cleanEnd) {
      endNode = u.textNode;
      if (u.kind === 'text') {
        endOffset = cleanEnd - u.cleanStart;
      } else if (
        u.containerEl?.dataset.showing === 'front' &&
        u.shownText.length === u.cleanText.length
      ) {
        endOffset = Math.min(u.textNode.length, cleanEnd - u.cleanStart);
      } else if (u.containerEl?.classList.contains('ext-trans-container')) {
        endOffset = u.textNode.length;
      } else {
        const rel = (cleanEnd - u.cleanStart) / Math.max(1, u.cleanText.length);
        endOffset = Math.max(
          startNode === u.textNode ? startOffset + 1 : 1,
          Math.min(u.textNode.length, Math.ceil(rel * u.textNode.length)),
        );
      }
      break;
    }
  }

  if (!startNode || !endNode) return null;
  if (startNode === endNode && endOffset <= startOffset) {
    if (startOffset < startNode.length) endOffset = startOffset + 1;
    else return null;
  }

  const r = document.createRange();
  r.setStart(startNode, Math.max(0, Math.min(startOffset, startNode.length)));
  r.setEnd(endNode, Math.max(0, Math.min(endOffset, endNode.length)));
  return r;
}

/**
 * Extrae cualquier traducción de 1409 que intersecte `range` (útil al guardar o exportar).
 */
export function extractIntersectingTranslation(
  range: Range,
  articleEl: HTMLElement,
): string | undefined {
  const containers = Array.from(articleEl.querySelectorAll<HTMLElement>(CONTAINER_SELECTOR)).filter(
    (el) => range.intersectsNode(el) && Boolean(el.dataset.translatedText?.trim()),
  );
  if (containers.length === 0) return undefined;

  // Si un único contenedor fluido cubre toda la cita o viceversa, devolver su traducción limpia
  if (containers.length === 1) {
    return containers[0]!.dataset.translatedText?.trim();
  }

  // Si hay palabras traducidas sueltas dentro de la selección, reconstruir versión mixta traducida
  const frag = range.cloneContents();
  frag.querySelectorAll<HTMLElement>(CONTAINER_SELECTOR).forEach((el) => {
    const tr = el.dataset.translatedText;
    if (tr) el.textContent = tr;
  });
  const combined = frag.textContent?.replace(/\s+/g, ' ').trim();
  return combined || undefined;
}

/**
 * Crea anclajes por bloque en espacio original limpio a partir de un `Range` seleccionado
 * dentro de `#readerArticle` (soporta selecciones de 1 palabra, 1 frase o varios párrafos).
 */
export function createHighlightAnchorsFromRange(
  rawRange: Range,
  articleEl: HTMLElement,
): {
  segments: HighlightSegmentAnchor[];
  fullQuote: string;
  translatedText?: string;
  sectionTitle?: string;
} | null {
  if (!articleEl.contains(rawRange.commonAncestorContainer)) return null;

  const blocks = listAnchorBlocks(articleEl);
  const isFallbackArticle = blocks.length === 1 && blocks[0] === articleEl;
  const segments: HighlightSegmentAnchor[] = [];
  const quotes: string[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]!;
    if (!rawRange.intersectsNode(block)) continue;

    const units = collectBlockUnits(block, isFallbackArticle);
    if (units.length === 0) continue;

    const fullClean = units.map((u) => u.cleanText).join('');
    if (!fullClean.trim()) continue;

    const blockContainsStart = block.contains(rawRange.startContainer);
    const blockContainsEnd = block.contains(rawRange.endContainer);

    let startOffset = blockContainsStart
      ? domPointToCleanOffset(block, units, rawRange.startContainer, rawRange.startOffset, false)
      : 0;
    let endOffset = blockContainsEnd
      ? domPointToCleanOffset(block, units, rawRange.endContainer, rawRange.endOffset, true)
      : fullClean.length;

    // Recortar espacios sobrantes en los extremos del segmento para citas limpias
    while (startOffset < endOffset && /\s/.test(fullClean[startOffset] ?? '')) {
      startOffset++;
    }
    while (endOffset > startOffset && /\s/.test(fullClean[endOffset - 1] ?? '')) {
      endOffset--;
    }

    if (endOffset <= startOffset) continue;
    const quote = fullClean.slice(startOffset, endOffset);
    if (!quote.trim()) continue;

    const prefix = fullClean.slice(Math.max(0, startOffset - 32), startOffset);
    const suffix = fullClean.slice(endOffset, Math.min(fullClean.length, endOffset + 32));

    segments.push({
      blockIndex: i,
      startOffset,
      endOffset,
      quote,
      prefix,
      suffix,
    });
    quotes.push(quote);
  }

  if (segments.length === 0) return null;

  const firstBlockIdx = segments[0]!.blockIndex;
  const sectionTitle = findNearestSectionTitle(articleEl, firstBlockIdx);
  const translatedText = extractIntersectingTranslation(rawRange, articleEl);

  return {
    segments,
    fullQuote: quotes.join('\n\n'),
    translatedText,
    sectionTitle,
  };
}

/**
 * Busca la mejor ocurrencia de `seg.quote` dentro de `fullClean` puntuando `prefix`, `suffix`
 * y cercanía a `seg.startOffset` (garantiza que palabras repetidas como la 2ª ocurrencia
 * jamás salten a la 1ª).
 */
function matchQuoteWithContext(fullClean: string, seg: HighlightSegmentAnchor): [number, number] | null {
  if (!seg.quote) return null;

  // 1. Coincidencia exacta directa en el offset guardado
  if (fullClean.slice(seg.startOffset, seg.endOffset) === seg.quote) {
    return [seg.startOffset, seg.endOffset];
  }

  // 2. Búsqueda de todas las ocurrencias desambiguada por contexto y distancia
  let bestScore = -Infinity;
  let bestStart = -1;
  let idx = fullClean.indexOf(seg.quote);

  while (idx >= 0) {
    let score = 0;
    if (seg.prefix) {
      const actualPre = fullClean.slice(Math.max(0, idx - seg.prefix.length), idx);
      if (actualPre === seg.prefix) score += 50;
      else if (actualPre.endsWith(seg.prefix.slice(-10))) score += 20;
    }
    if (seg.suffix) {
      const endIdx = idx + seg.quote.length;
      const actualSuf = fullClean.slice(endIdx, endIdx + seg.suffix.length);
      if (actualSuf === seg.suffix) score += 50;
      else if (actualSuf.startsWith(seg.suffix.slice(0, 10))) score += 20;
    }
    const distPenalty = Math.min(45, Math.abs(idx - seg.startOffset) * 0.25);
    const total = score - distPenalty;
    if (total > bestScore) {
      bestScore = total;
      bestStart = idx;
    }
    idx = fullClean.indexOf(seg.quote, idx + 1);
  }

  if (bestStart >= 0) {
    return [bestStart, bestStart + seg.quote.length];
  }
  return null;
}

/**
 * Resuelve los segmentos guardados de un subrayado a `Range`s vivos en el DOM actual
 * de `#readerArticle`. Funciona antes, durante y después de traducir o voltear con 1409.
 */
export function resolveHighlightSegmentsToRanges(
  segments: HighlightSegmentAnchor[],
  articleEl: HTMLElement,
): Range[] {
  const blocks = listAnchorBlocks(articleEl);
  if (blocks.length === 0) return [];
  const isFallbackArticle = blocks.length === 1 && blocks[0] === articleEl;
  const liveRanges: Range[] = [];

  for (const seg of segments) {
    let targetBlock = blocks[seg.blockIndex] ?? null;
    let units = targetBlock ? collectBlockUnits(targetBlock, isFallbackArticle) : [];
    let fullClean = units.map((u) => u.cleanText).join('');
    let matched = targetBlock ? matchQuoteWithContext(fullClean, seg) : null;

    // Respaldo resiliente si el índice de bloque derivó ligeramente (p. ej. URL re-extraída)
    if (!matched) {
      const searchRadius = 6;
      const minIdx = Math.max(0, seg.blockIndex - searchRadius);
      const maxIdx = Math.min(blocks.length - 1, seg.blockIndex + searchRadius);
      for (let i = minIdx; i <= maxIdx; i++) {
        if (i === seg.blockIndex) continue;
        const candBlock = blocks[i]!;
        const candUnits = collectBlockUnits(candBlock, isFallbackArticle);
        const candClean = candUnits.map((u) => u.cleanText).join('');
        const candMatch = matchQuoteWithContext(candClean, seg);
        if (candMatch) {
          targetBlock = candBlock;
          units = candUnits;
          matched = candMatch;
          break;
        }
      }
    }

    if (!matched || !targetBlock) continue;
    const range = cleanOffsetsToLiveRange(units, matched[0], matched[1]);
    if (range) liveRanges.push(range);
  }

  return liveRanges;
}

/**
 * Detecta el bloque actualmente visible cerca del tercio superior de la pantalla
 * para guardar o consultar un Marcador de posición (Bookmark).
 */
export function captureViewportBookmarkAnchor(articleEl: HTMLElement): {
  blockIndex: number;
  excerpt: string;
  sectionTitle?: string;
  scrollProgress: number;
} {
  const blocks = listAnchorBlocks(articleEl);
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const scrollProgress =
    document.documentElement.scrollHeight - window.innerHeight > 40
      ? Math.max(0, Math.min(1, window.scrollY / maxScroll))
      : 0;

  const anchorLineY = Math.max(88, Math.round(window.innerHeight * 0.24));
  let chosenIdx = 0;
  let bestDistance = Infinity;

  for (let i = 0; i < blocks.length; i++) {
    const rect = blocks[i]!.getBoundingClientRect();
    if (rect.height === 0 && rect.width === 0) continue;
    if (rect.top <= anchorLineY && rect.bottom >= anchorLineY - 24) {
      chosenIdx = i;
      bestDistance = 0;
      break;
    }
    const dist = Math.abs(rect.top - anchorLineY);
    if (dist < bestDistance) {
      bestDistance = dist;
      chosenIdx = i;
    }
  }

  const chosenBlock = blocks[chosenIdx];
  const rawText = chosenBlock ? extractBlockCleanText(chosenBlock) : '';
  const cleanSnippet = rawText.replace(/\s+/g, ' ').trim();
  const excerpt =
    cleanSnippet.length > 120 ? `${cleanSnippet.slice(0, 117).trimEnd()}…` : cleanSnippet;

  return {
    blockIndex: chosenIdx,
    excerpt: excerpt || 'Posición de lectura',
    sectionTitle: findNearestSectionTitle(articleEl, chosenIdx),
    scrollProgress,
  };
}
