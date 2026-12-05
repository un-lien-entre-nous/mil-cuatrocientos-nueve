/**
 * document-search.ts — Búsqueda instantánea dentro del documento activo sin
 * mutar el DOM (encuentra tanto texto original como traducciones actualmente
 * visibles de 1409 y delega el resaltado al ReaderHighlightPainter).
 */

import { isHiddenByAncestor } from '~/page/view/dom-utils';

export interface SearchSummary {
  query: string;
  total: number;
  activeIndex: number; // 0-based, o -1 si no hay coincidencias
}

function foldDiacritics(input: string): string {
  // Mantiene longitud 1:1 en la inmensa mayoría de caracteres latinos precompuestos (á->a, ñ->n)
  // usando NFD y quitando marcas combinantes, pero verificamos longitud carácter a carácter
  // al construir el mapa de índices para que los offsets en Text nodes jamás se desplacen.
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Busca todas las coincidencias visibles de `rawQuery` dentro de `articleEl`
 * devolviendo `Range`s exactos sin insertar ni partir ningún nodo.
 */
export function findRangesMatchingQuery(articleEl: HTMLElement, rawQuery: string): Range[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const foldedQuery = foldDiacritics(trimmed);
  if (!foldedQuery) return [];

  const walker = document.createTreeWalker(articleEl, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest('[data-reader-ui="1"], script, style, noscript')) {
        return NodeFilter.FILTER_REJECT;
      }
      if (isHiddenByAncestor(node)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  // Agrupamos nodos de texto dentro de cada bloque para encontrar también frases
  // que cruzan spans inline (<em>, <a>, .ext-trans-container, etc.)
  interface SliceRef {
    node: Text;
    origStart: number;
    foldedStart: number;
    foldedEnd: number;
    origToFolded: number[];
  }

  const blockGroups = new Map<Element, Text[]>();
  let tn: Text | null;
  while ((tn = walker.nextNode() as Text | null)) {
    if (!tn.data) continue;
    const block =
      tn.parentElement?.closest(
        'p, h1, h2, h3, h4, h5, h6, li, pre, td, th, dt, dd, figcaption, blockquote',
      ) ?? articleEl;
    let arr = blockGroups.get(block);
    if (!arr) {
      arr = [];
      blockGroups.set(block, arr);
    }
    arr.push(tn);
  }

  const matches: Range[] = [];
  const MAX_MATCHES = 400;

  for (const nodes of blockGroups.values()) {
    const slices: SliceRef[] = [];
    let foldedBlock = '';

    for (const node of nodes) {
      const raw = node.data;
      const foldedStart = foldedBlock.length;
      const origToFolded: number[] = [];

      for (let i = 0; i < raw.length; ) {
        const cp = raw.codePointAt(i)!;
        const ch = String.fromCodePoint(cp);
        const foldedCh = foldDiacritics(ch);
        for (let k = 0; k < foldedCh.length; k++) {
          origToFolded.push(i);
        }
        foldedBlock += foldedCh;
        i += ch.length;
      }
      origToFolded.push(raw.length);

      slices.push({
        node,
        origStart: 0,
        foldedStart,
        foldedEnd: foldedBlock.length,
        origToFolded,
      });
    }

    if (!foldedBlock) continue;

    let pos = foldedBlock.indexOf(foldedQuery);
    while (pos >= 0) {
      const endPos = pos + foldedQuery.length;
      let startNode: Text | null = null;
      let startOffset = 0;
      let endNode: Text | null = null;
      let endOffset = 0;

      for (const sl of slices) {
        if (!startNode && pos >= sl.foldedStart && pos < sl.foldedEnd) {
          startNode = sl.node;
          startOffset = sl.origToFolded[pos - sl.foldedStart] ?? 0;
        }
        if (!endNode && endPos > sl.foldedStart && endPos <= sl.foldedEnd) {
          endNode = sl.node;
          endOffset = sl.origToFolded[endPos - sl.foldedStart] ?? sl.node.length;
          break;
        }
      }

      if (startNode && endNode) {
        const r = document.createRange();
        r.setStart(startNode, startOffset);
        r.setEnd(endNode, endOffset);
        matches.push(r);
        if (matches.length >= MAX_MATCHES) return matches;
      }

      pos = foldedBlock.indexOf(foldedQuery, pos + Math.max(1, foldedQuery.length));
    }
  }

  return matches;
}
