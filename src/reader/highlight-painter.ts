/**
 * highlight-painter.ts — Pintor híbrido no destructivo de subrayados, indicadores
 * de notas, marcadores de posición y coincidencias de búsqueda:
 *
 *  1. Vía rápida nativa (`CSS.highlights` + `::highlight(...)`) cuando el navegador
 *     lo soporta (Chrome, Edge, Safari 17.2+, Firefox 140+): cero nodos añadidos al
 *     artículo, reflujo instantáneo en GPU.
 *  2. Capa superpuesta universal (`#readerOverlayer` fuera de `#readerArticle`) que:
 *     - Dibuja los rectángulos de subrayado y búsqueda en navegadores sin `CSS.highlights`
 *       (p. ej. iOS Safari anteriores o entornos de test),
 *     - Coloca insignias interactivas discretas para Notas (`✎`) y Marcadores (`🔖`)
 *       en el margen/borde del bloque, sin tocar jamás un solo nodo de `#readerArticle`.
 *  3. Hit-testing geométrico (`findHighlightAtPoint`) para abrir la píldora de edición
 *     al tocar cualquier subrayado.
 */

import type { BookmarkRecord, HighlightColor, HighlightRecord } from './annotations-store';
import {
  extractIntersectingTranslation,
  listAnchorBlocks,
  resolveHighlightSegmentsToRanges,
} from './dom-anchors';

export interface ResolvedHighlightEntry {
  record: HighlightRecord;
  ranges: Range[];
  liveTranslation?: string;
}

interface SearchOverlayState {
  matches: Range[];
  activeIndex: number;
}

function supportsCssCustomHighlights(): boolean {
  try {
    return (
      typeof CSS !== 'undefined' &&
      'highlights' in CSS &&
      typeof (globalThis as unknown as { Highlight?: unknown }).Highlight === 'function'
    );
  } catch {
    return false;
  }
}

type CssHighlightSet = Map<string, unknown>;
type CssHighlightCtor = new (...ranges: AbstractRange[]) => unknown;

const HL_REGISTRY_NAMES: Record<HighlightColor, string> = {
  amber: 'r-hl-amber',
  green: 'r-hl-green',
  blue: 'r-hl-blue',
  pink: 'r-hl-pink',
};

const SEARCH_ALL_NAME = 'r-search-match';
const SEARCH_ACTIVE_NAME = 'r-search-active';

export class ReaderHighlightPainter {
  private readonly stageEl: HTMLElement;
  private readonly articleEl: HTMLElement;
  private readonly overlayerEl: HTMLElement;
  private readonly onNoteBadgeClick: (highlight: HighlightRecord, anchorRect: DOMRect) => void;
  private readonly onBookmarkBadgeClick: (bookmark: BookmarkRecord) => void;

  private highlights: HighlightRecord[] = [];
  private bookmarks: BookmarkRecord[] = [];
  private resolved: ResolvedHighlightEntry[] = [];
  private searchState: SearchOverlayState = { matches: [], activeIndex: -1 };
  private spotlightRange: Range | null = null;
  private spotlightTimer: ReturnType<typeof setTimeout> | undefined;
  private rafId: number | null = null;
  private mutationObserver: MutationObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(opts: {
    stageEl: HTMLElement;
    articleEl: HTMLElement;
    overlayerEl: HTMLElement;
    onNoteBadgeClick: (highlight: HighlightRecord, anchorRect: DOMRect) => void;
    onBookmarkBadgeClick: (bookmark: BookmarkRecord) => void;
  }) {
    this.stageEl = opts.stageEl;
    this.articleEl = opts.articleEl;
    this.overlayerEl = opts.overlayerEl;
    this.onNoteBadgeClick = opts.onNoteBadgeClick;
    this.onBookmarkBadgeClick = opts.onBookmarkBadgeClick;

    this.mutationObserver = new MutationObserver(() => {
      this.scheduleRefresh();
    });
    this.mutationObserver.observe(this.articleEl, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.scheduleRefresh();
      });
      this.resizeObserver.observe(this.stageEl);
    }

    window.addEventListener('resize', () => this.scheduleRefresh(), { passive: true });
  }

  setAnnotations(highlights: HighlightRecord[], bookmarks: BookmarkRecord[]): void {
    this.highlights = highlights;
    this.bookmarks = bookmarks;
    this.refreshNow();
  }

  setHighlights(highlights: HighlightRecord[]): void {
    this.highlights = highlights;
    this.refreshNow();
  }

  setBookmarks(bookmarks: BookmarkRecord[]): void {
    this.bookmarks = bookmarks;
    this.refreshNow();
  }

  setSearchMatches(matches: Range[], activeIndex: number): void {
    this.searchState = { matches, activeIndex };
    this.paintAll();
  }

  clearAll(): void {
    this.highlights = [];
    this.bookmarks = [];
    this.resolved = [];
    this.searchState = { matches: [], activeIndex: -1 };
    this.spotlightRange = null;
    this.clearCssHighlights();
    this.overlayerEl.replaceChildren();
  }

  getResolvedHighlights(): ResolvedHighlightEntry[] {
    return this.resolved;
  }

  getFirstLiveRectForHighlight(id: string): DOMRect | null {
    const entry = this.resolved.find((e) => e.record.id === id);
    if (!entry || entry.ranges.length === 0) return null;
    const r = entry.ranges[0]!;
    const clientRect = r.getClientRects()[0] ?? r.getBoundingClientRect();
    if (clientRect.width === 0 && clientRect.height === 0) return null;
    return clientRect;
  }

  scrollToHighlight(id: string): boolean {
    const entry = this.resolved.find((e) => e.record.id === id);
    if (!entry || entry.ranges.length === 0) return false;
    const firstRange = entry.ranges[0]!;
    const rect = firstRange.getClientRects()[0] ?? firstRange.getBoundingClientRect();
    const targetTop = Math.max(0, window.scrollY + rect.top - Math.round(window.innerHeight * 0.28));
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
    this.pulseRangeSpotlight(firstRange);
    return true;
  }

  scrollToBookmark(bookmark: BookmarkRecord): void {
    const blocks = listAnchorBlocks(this.articleEl);
    const block = blocks[bookmark.blockIndex];
    if (block) {
      const rect = block.getBoundingClientRect();
      if (rect.height > 0 || rect.width > 0) {
        const targetTop = Math.max(0, window.scrollY + rect.top - 82);
        window.scrollTo({ top: targetTop, behavior: 'smooth' });
        const r = document.createRange();
        r.selectNodeContents(block);
        this.pulseRangeSpotlight(r);
        return;
      }
    }
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({
      top: Math.round(maxScroll * bookmark.scrollProgress),
      behavior: 'smooth',
    });
  }

  pulseRangeSpotlight(range: Range): void {
    this.spotlightRange = range.cloneRange();
    this.paintAll();
    if (this.spotlightTimer !== undefined) clearTimeout(this.spotlightTimer);
    this.spotlightTimer = setTimeout(() => {
      this.spotlightRange = null;
      this.paintAll();
    }, 1350);
  }

  /**
   * Detecta si las coordenadas de cliente `(clientX, clientY)` caen sobre algún
   * subrayado activo. Devuelve el subrayado y el rectángulo de la línea tocada.
   */
  findHighlightAtPoint(
    clientX: number,
    clientY: number,
  ): { record: HighlightRecord; rect: DOMRect } | null {
    // Recorremos en orden inverso para priorizar el subrayado más específico/reciente
    for (let i = this.resolved.length - 1; i >= 0; i--) {
      const entry = this.resolved[i]!;
      for (const range of entry.ranges) {
        const rects = range.getClientRects();
        for (let j = 0; j < rects.length; j++) {
          const r = rects[j]!;
          if (
            clientX >= r.left - 3 &&
            clientX <= r.right + 3 &&
            clientY >= r.top - 3 &&
            clientY <= r.bottom + 3
          ) {
            return { record: entry.record, rect: r };
          }
        }
      }
    }
    return null;
  }

  scheduleRefresh(): void {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.refreshNow();
    });
  }

  refreshNow(): void {
    if (this.highlights.length === 0 && this.bookmarks.length === 0 && this.searchState.matches.length === 0) {
      this.resolved = [];
      this.clearCssHighlights();
      this.overlayerEl.replaceChildren();
      return;
    }

    this.resolved = this.highlights.map((record) => {
      const ranges = resolveHighlightSegmentsToRanges(record.segments, this.articleEl);
      let liveTranslation = record.translatedText;
      if (ranges.length > 0) {
        const currentTr = extractIntersectingTranslation(ranges[0]!, this.articleEl);
        if (currentTr) liveTranslation = currentTr;
      }
      return { record, ranges, liveTranslation };
    });

    this.paintAll();
  }

  private clearCssHighlights(): void {
    if (!supportsCssCustomHighlights()) return;
    const registry = (CSS as unknown as { highlights: CssHighlightSet }).highlights;
    for (const name of Object.values(HL_REGISTRY_NAMES)) {
      registry.delete(name);
    }
    registry.delete(SEARCH_ALL_NAME);
    registry.delete(SEARCH_ACTIVE_NAME);
    registry.delete('r-spotlight');
  }

  private paintAll(): void {
    const useNativeCssHl = supportsCssCustomHighlights();

    if (useNativeCssHl) {
      const registry = (CSS as unknown as { highlights: CssHighlightSet }).highlights;
      const HighlightCtor = (globalThis as unknown as { Highlight: CssHighlightCtor }).Highlight;

      const byColor: Record<HighlightColor, Range[]> = {
        amber: [],
        green: [],
        blue: [],
        pink: [],
      };

      for (const entry of this.resolved) {
        byColor[entry.record.color].push(...entry.ranges);
      }

      for (const color of Object.keys(HL_REGISTRY_NAMES) as HighlightColor[]) {
        const regName = HL_REGISTRY_NAMES[color];
        if (byColor[color].length > 0) {
          registry.set(regName, new HighlightCtor(...byColor[color]));
        } else {
          registry.delete(regName);
        }
      }

      if (this.searchState.matches.length > 0) {
        registry.set(SEARCH_ALL_NAME, new HighlightCtor(...this.searchState.matches));
        const activeRange = this.searchState.matches[this.searchState.activeIndex];
        if (activeRange) {
          registry.set(SEARCH_ACTIVE_NAME, new HighlightCtor(activeRange));
        } else {
          registry.delete(SEARCH_ACTIVE_NAME);
        }
      } else {
        registry.delete(SEARCH_ALL_NAME);
        registry.delete(SEARCH_ACTIVE_NAME);
      }

      if (this.spotlightRange) {
        registry.set('r-spotlight', new HighlightCtor(this.spotlightRange));
      } else {
        registry.delete('r-spotlight');
      }
    }

    this.paintOverlayer(!useNativeCssHl);
  }

  private paintOverlayer(drawRectanglesFallback: boolean): void {
    this.overlayerEl.replaceChildren();
    const stageRect = this.stageEl.getBoundingClientRect();
    if (stageRect.width === 0 && stageRect.height === 0) return;

    const frag = document.createDocumentFragment();

    // 1. Si el navegador no soporta CSS.highlights, pintamos rectángulos precisos en el overlayer
    if (drawRectanglesFallback) {
      for (const entry of this.resolved) {
        for (const r of entry.ranges) {
          const rects = r.getClientRects();
          for (let i = 0; i < rects.length; i++) {
            const cr = rects[i]!;
            if (cr.width <= 0 || cr.height <= 0) continue;
            const markBox = document.createElement('span');
            markBox.className = `overlayer-hl-rect is-${entry.record.color}`;
            markBox.style.top = `${Math.round(cr.top - stageRect.top)}px`;
            markBox.style.left = `${Math.round(cr.left - stageRect.left)}px`;
            markBox.style.width = `${Math.round(cr.width)}px`;
            markBox.style.height = `${Math.round(cr.height)}px`;
            frag.append(markBox);
          }
        }
      }

      for (let idx = 0; idx < this.searchState.matches.length; idx++) {
        const sr = this.searchState.matches[idx]!;
        const isCurrent = idx === this.searchState.activeIndex;
        const rects = sr.getClientRects();
        for (let j = 0; j < rects.length; j++) {
          const cr = rects[j]!;
          if (cr.width <= 0 || cr.height <= 0) continue;
          const sBox = document.createElement('span');
          sBox.className = isCurrent ? 'overlayer-search-rect is-active' : 'overlayer-search-rect';
          sBox.style.top = `${Math.round(cr.top - stageRect.top)}px`;
          sBox.style.left = `${Math.round(cr.left - stageRect.left)}px`;
          sBox.style.width = `${Math.round(cr.width)}px`;
          sBox.style.height = `${Math.round(cr.height)}px`;
          frag.append(sBox);
        }
      }
    }

    // 2. Indicadores táctiles discretos para subrayados que tienen NOTA escrita
    for (const entry of this.resolved) {
      if (!entry.record.note.trim() || entry.ranges.length === 0) continue;
      const lastRange = entry.ranges[entry.ranges.length - 1]!;
      const rects = lastRange.getClientRects();
      const anchorRect = rects.length > 0 ? rects[rects.length - 1]! : lastRange.getBoundingClientRect();
      if (anchorRect.width === 0 && anchorRect.height === 0) continue;

      const noteChip = document.createElement('button');
      noteChip.type = 'button';
      noteChip.className = `overlayer-note-chip is-${entry.record.color}`;
      noteChip.title = entry.record.note;
      noteChip.setAttribute('aria-label', 'Ver o editar nota');
      noteChip.textContent = '✎';
      const maxLeft = Math.max(4, stageRect.width - 26);
      const rawLeft = anchorRect.right - stageRect.left + 2;
      noteChip.style.top = `${Math.max(0, Math.round(anchorRect.top - stageRect.top - 3))}px`;
      noteChip.style.left = `${Math.min(maxLeft, Math.max(4, Math.round(rawLeft)))}px`;

      noteChip.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onNoteBadgeClick(entry.record, noteChip.getBoundingClientRect());
      });
      frag.append(noteChip);
    }

    // 3. Cintas laterales discretas para Marcadores de posición (Bookmarks)
    if (this.bookmarks.length > 0) {
      const blocks = listAnchorBlocks(this.articleEl);
      for (const bm of this.bookmarks) {
        const block = blocks[bm.blockIndex];
        if (!block) continue;
        const bRect = block.getBoundingClientRect();
        if (bRect.width === 0 && bRect.height === 0) continue;

        const ribbon = document.createElement('button');
        ribbon.type = 'button';
        ribbon.className = 'overlayer-bookmark-pin';
        ribbon.title = bm.label ? `Marcador: ${bm.label}` : 'Marcador guardado';
        ribbon.setAttribute('aria-label', 'Marcador guardado');
        ribbon.innerHTML = `<svg viewBox="0 0 14 18" fill="currentColor" aria-hidden="true"><path d="M2 1.5A1.5 1.5 0 0 1 3.5 0h7A1.5 1.5 0 0 1 12 1.5v15.2a.5.5 0 0 1-.8.4L7 13.8l-4.2 3.3a.5.5 0 0 1-.8-.4V1.5Z"/></svg>`;
        ribbon.style.top = `${Math.max(0, Math.round(bRect.top - stageRect.top + 2))}px`;
        ribbon.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.onBookmarkBadgeClick(bm);
        });
        frag.append(ribbon);
      }
    }

    this.overlayerEl.append(frag);
  }
}
