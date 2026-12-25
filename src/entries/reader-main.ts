/**
 * reader-main.ts — Aplicación principal del Lector Web con 1409 integrado,
 * cuaderno de subrayados multicolor, notas personales, marcadores de posición,
 * búsqueda interna y exportación a Markdown (.md), diseñada con 1409-design,
 * emil-design-eng y mobile-native para iPhone 11 @ 125% zoom y escritorio.
 */

import 'katex/dist/katex.min.css';
import '../../vendor/1409/src/entrypoints/content/style.css';
import '../../vendor/1409/src/page/focus/focus.css';
import '../styles/reader.css';

import { browser } from '../bridge/shim-browser';
import { handleAction } from '~/services/dispatcher';
import { ContentSession } from '~/page/content-session';
import {
  disableAutoPage,
  enableAutoPage,
  isAutoPageEnabled,
} from '~/page/autopilot/page-auto';
import { doTranslatePage, isPageRunActive } from '~/page/engine/page-runner';
import {
  revertAllTranslations,
  setAllContainersFace,
} from '~/page/view/containers';
import { showPageNotice } from '~/page/view/page-badge';
import type { ExtensionMessage } from '~/core/domain';

import { extractZipBuffer, createZipAssetUrlResolver } from '../reader/zip-loader';
import {
  renderMarkdownDocument,
  renderPlainTextDocument,
  finalizeRenderedHtml,
  type TocItem,
} from '../reader/markdown-renderer';
import { sanitizeHtmlFragment } from '../reader/html-sanitizer';
import { buildPastedDocumentRecord, looksLikeHtmlPaste } from '../reader/paste-parser';
import {
  VerificationPageError,
  fetchUrlForReader,
  normalizeUserUrl,
} from '../reader/url-loader';
import {
  saveDocumentRecord,
  getDocumentRecord,
  listLibrarySummaries,
  deleteDocumentRecord,
  clearAllDocuments,
  updateScrollProgress,
  createNewDocId,
  createStableIdForUrl,
  type StoredDocumentRecord,
  type StoredDocumentSummary,
} from '../reader/library-store';
import {
  clearAllAnnotations,
  createBookmarkId,
  createHighlightId,
  deleteAnnotationsForDocument,
  deleteBookmark,
  deleteHighlight,
  listBookmarksForDocument,
  listHighlightsForDocument,
  readPreferredHighlightColor,
  saveBookmark,
  saveHighlight,
  savePreferredHighlightColor,
  sortBookmarksInReadingOrder,
  sortHighlightsInReadingOrder,
  type BookmarkRecord,
  type HighlightColor,
  type HighlightRecord,
} from '../reader/annotations-store';
import {
  captureViewportBookmarkAnchor,
  createHighlightAnchorsFromRange,
} from '../reader/dom-anchors';
import { ReaderHighlightPainter } from '../reader/highlight-painter';
import { findRangesMatchingQuery } from '../reader/document-search';
import {
  buildAnnotationsMarkdown,
  downloadMarkdownFile,
  getHighlightColorLabel,
  slugifyFilename,
} from '../reader/markdown-exporter';
import { installMobileGestures, type DoubleTapMode } from '../reader/mobile-gestures';
import { attachBottomSheetGesture } from '../reader/sheet-gesture';
import { DEMO_MARKDOWN } from '../reader/demo-content';

const FIRST_BOOT_KEY = '__tr1409_web_initialized_v1';
const TYPO_PREFS_KEY = '__tr1409_web_typo_v1';

interface TypoPrefs {
  theme: 'light' | 'sepia' | 'dark';
  fontSize: number;
  fontFamily: 'serif' | 'sans';
  width: 'normal' | 'wide';
}

type StudyTab = 'notes' | 'bookmarks' | 'toc';
type StudyFilter = 'all' | 'with-note' | HighlightColor;

const DEFAULT_TYPO: TypoPrefs = {
  theme: 'light',
  fontSize: 19,
  fontFamily: 'serif',
  width: 'normal',
};

const THEME_CHROME_COLORS: Record<TypoPrefs['theme'], string> = {
  light: '#fafafa',
  sepia: '#f4eee3',
  dark: '#111113',
};

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Elemento #${id} no encontrado`);
  return el as T;
};

let activeDoc: StoredDocumentRecord | null = null;
let activeToc: TocItem[] = [];
let activeUrlView: 'reader' | 'html' = 'reader';
let activeZipRevoke: (() => void) | null = null;
let allFacesFlippedBack = true;
let scrollSaveTimer: ReturnType<typeof setTimeout> | undefined;

// Estado en memoria del cuaderno para la lectura abierta
let activeHighlights: HighlightRecord[] = [];
let activeBookmarks: BookmarkRecord[] = [];
let activeStudyTab: StudyTab = 'notes';
let activeStudyFilter: StudyFilter = 'all';
let highlightPainter: ReaderHighlightPainter | null = null;

// Estado del modal de edición de notas
let editingHighlightId: string | null = null;
let editingHighlightColor: HighlightColor = 'amber';

// Estado de búsqueda dentro de la lectura
let searchMatches: Range[] = [];
let searchActiveIndex = -1;

function revokeCurrentZipUrls(): void {
  if (activeZipRevoke) {
    activeZipRevoke();
    activeZipRevoke = null;
  }
}

function getActiveEntryKey(doc: StoredDocumentRecord | null = activeDoc): string {
  if (!doc) return '';
  if (doc.kind === 'zip') return doc.activeZipEntryPath ?? '';
  if (doc.kind === 'url' && activeUrlView === 'html') return '__html__';
  return '';
}

/** Detecta si la entrada de la bandeja unificada es una URL web de una sola línea. */
export function isLikelySingleUrlInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('\n') || /\s/.test(trimmed)) return false;
  if (/^https?:\/\/\S+$/i.test(trimmed)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(trimmed);
}

function readTypoPrefs(): TypoPrefs {
  try {
    const raw = localStorage.getItem(TYPO_PREFS_KEY);
    if (!raw) return { ...DEFAULT_TYPO };
    const parsed = JSON.parse(raw) as Partial<TypoPrefs>;
    return {
      theme:
        parsed.theme === 'sepia' || parsed.theme === 'dark' ? parsed.theme : 'light',
      fontSize:
        typeof parsed.fontSize === 'number'
          ? Math.min(28, Math.max(14, parsed.fontSize))
          : 19,
      fontFamily: parsed.fontFamily === 'sans' ? 'sans' : 'serif',
      width: parsed.width === 'wide' ? 'wide' : 'normal',
    };
  } catch {
    return { ...DEFAULT_TYPO };
  }
}

function applyTypoPrefs(prefs: TypoPrefs): void {
  const root = document.documentElement;
  root.dataset.readerTheme = prefs.theme;
  root.dataset.readerFont = prefs.fontFamily;
  root.dataset.readerWidth = prefs.width;
  root.style.setProperty('--r-font-size', `${prefs.fontSize}px`);
  $('fontSizeReadout').textContent = String(prefs.fontSize);

  const chromeColor = THEME_CHROME_COLORS[prefs.theme];
  for (const metaId of ['metaThemeLight', 'metaThemeDark']) {
    document.getElementById(metaId)?.setAttribute('content', chromeColor);
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('#themeSeg button')) {
    btn.classList.toggle('is-active', btn.dataset.themeVal === prefs.theme);
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('#fontFamSeg button')) {
    btn.classList.toggle('is-active', btn.dataset.fontVal === prefs.fontFamily);
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('#widthSeg button')) {
    btn.classList.toggle('is-active', btn.dataset.widthVal === prefs.width);
  }

  try {
    localStorage.setItem(TYPO_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }

  for (const frameId of ['popupIframe', 'sheetIframe']) {
    const frame = document.getElementById(frameId) as HTMLIFrameElement | null;
    try {
      frame?.contentWindow?.postMessage({ type: 'tr1409:theme', theme: prefs.theme }, '*');
    } catch {
      // ignore
    }
  }
  highlightPainter?.scheduleRefresh();
}

function updateLiveBadge(cfg: {
  enabled?: boolean;
  sourceLang?: string;
  targetLang?: string;
}): void {
  const btn = $('openPopupBtn');
  const pair = $('liveLangPair');
  const enabled = cfg.enabled !== false;
  const src = String(cfg.sourceLang || 'auto').toUpperCase();
  const tgt = String(cfg.targetLang || 'es').toUpperCase();
  btn.classList.toggle('is-disabled', !enabled);
  pair.textContent = enabled ? `${src}·${tgt}` : 'OFF';
}

function setRouteQuery(params: Record<string, string | null>, replace = false): void {
  const url = new URL(window.location.href);
  url.hash = '';
  for (const [k, v] of Object.entries(params)) {
    if (v === null) url.searchParams.delete(k);
    else url.searchParams.set(k, v);
  }
  const nextHref = url.pathname + (url.search ? url.search : '');
  const curHref = window.location.pathname + window.location.search;
  if (nextHref === curHref) return;
  if (replace) history.replaceState(null, '', nextHref);
  else history.pushState(null, '', nextHref);
}

function syncAutoPageButtonUi(): void {
  const btn = $('autoPageBtn');
  const active = isAutoPageEnabled();
  btn.classList.toggle('is-active', active);
}

function formatWordsLabel(count: number): string {
  const formatted = new Intl.NumberFormat('es').format(Math.max(0, count));
  return `${formatted} ${count === 1 ? 'palabra' : 'palabras'}`;
}

// ---------------------------------------------------------------------------
// Subrayados, Notas y Marcadores de la lectura activa
// ---------------------------------------------------------------------------

function syncStudyBadgesUi(): void {
  const total = activeHighlights.length + activeBookmarks.length;
  const badge = $('studyCountBadge');
  badge.textContent = String(total);
  badge.classList.toggle('is-hidden', total === 0);
  syncViewportBookmarkButtonState();
}

function findBookmarkNearCurrentViewport(): BookmarkRecord | null {
  if (!activeDoc || activeBookmarks.length === 0) return null;
  const current = captureViewportBookmarkAnchor($('readerArticle'));
  for (const bm of activeBookmarks) {
    if (Math.abs(bm.blockIndex - current.blockIndex) <= 1) {
      return bm;
    }
    if (Math.abs(bm.scrollProgress - current.scrollProgress) <= 0.016) {
      return bm;
    }
  }
  return null;
}

function syncViewportBookmarkButtonState(): void {
  const btn = $('toggleBookmarkBtn');
  if (!activeDoc) {
    btn.classList.remove('is-bookmarked');
    return;
  }
  const near = findBookmarkNearCurrentViewport();
  btn.classList.toggle('is-bookmarked', Boolean(near));
  btn.title = near
    ? 'Quitar marcador de esta posición'
    : 'Guardar marcador en esta posición';
}

async function loadAnnotationsForActiveDoc(): Promise<void> {
  if (!activeDoc) {
    activeHighlights = [];
    activeBookmarks = [];
    highlightPainter?.clearAll();
    syncStudyBadgesUi();
    return;
  }

  const docId = activeDoc.id;
  const entryKey = getActiveEntryKey(activeDoc);
  const [hls, bms] = await Promise.all([
    listHighlightsForDocument(docId, entryKey),
    listBookmarksForDocument(docId, entryKey),
  ]);

  if (!activeDoc || activeDoc.id !== docId || getActiveEntryKey(activeDoc) !== entryKey) {
    return;
  }

  activeHighlights = hls;
  activeBookmarks = bms;
  highlightPainter?.setAnnotations(activeHighlights, activeBookmarks);
  syncStudyBadgesUi();
}

function segmentsAreIdentical(
  a: HighlightRecord['segments'],
  b: HighlightRecord['segments'],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i]!.blockIndex !== b[i]!.blockIndex ||
      a[i]!.startOffset !== b[i]!.startOffset ||
      a[i]!.endOffset !== b[i]!.endOffset
    ) {
      return false;
    }
  }
  return true;
}

async function createOrUpdateHighlightFromRange(
  range: Range,
  color: HighlightColor,
  openNoteEditorAfter = false,
): Promise<HighlightRecord | null> {
  if (!activeDoc) return null;
  const anchored = createHighlightAnchorsFromRange(range, $('readerArticle'));
  if (!anchored || !anchored.fullQuote.trim()) return null;

  savePreferredHighlightColor(color);
  const entryKey = getActiveEntryKey(activeDoc);
  const now = Date.now();

  // Si el usuario volvió a seleccionar exactamente el mismo tramo, actualiza el color sin duplicar
  const existing = activeHighlights.find((h) => segmentsAreIdentical(h.segments, anchored.segments));
  let record: HighlightRecord;

  if (existing) {
    record = {
      ...existing,
      color,
      translatedText: anchored.translatedText ?? existing.translatedText,
      updatedAt: now,
    };
    activeHighlights = sortHighlightsInReadingOrder(
      activeHighlights.map((h) => (h.id === record.id ? record : h)),
    );
  } else {
    record = {
      id: createHighlightId(),
      docId: activeDoc.id,
      entryKey,
      color,
      quote: anchored.fullQuote,
      translatedText: anchored.translatedText,
      note: '',
      sectionTitle: anchored.sectionTitle,
      segments: anchored.segments,
      createdAt: now,
      updatedAt: now,
    };
    activeHighlights = sortHighlightsInReadingOrder([...activeHighlights, record]);
  }

  await saveHighlight(record);
  highlightPainter?.setHighlights(activeHighlights);
  syncStudyBadgesUi();

  if (openNoteEditorAfter) {
    openNoteEditorModal(record.id);
  } else {
    showPageNotice(`✓ Subrayado (${getHighlightColorLabel(color)})`);
  }
  return record;
}

async function handleHighlightColorChange(
  highlightId: string,
  color: HighlightColor,
): Promise<void> {
  const target = activeHighlights.find((h) => h.id === highlightId);
  if (!target) return;
  savePreferredHighlightColor(color);
  const updated: HighlightRecord = {
    ...target,
    color,
    updatedAt: Date.now(),
  };
  activeHighlights = activeHighlights.map((h) => (h.id === highlightId ? updated : h));
  await saveHighlight(updated);
  highlightPainter?.setHighlights(activeHighlights);
  refreshStudySheetIfOpen();
}

async function handleHighlightDelete(highlightId: string): Promise<void> {
  activeHighlights = activeHighlights.filter((h) => h.id !== highlightId);
  await deleteHighlight(highlightId);
  highlightPainter?.setHighlights(activeHighlights);
  syncStudyBadgesUi();
  refreshStudySheetIfOpen();
  showPageNotice('Subrayado eliminado');
}

async function toggleBookmarkAtCurrentPosition(): Promise<void> {
  if (!activeDoc) return;
  const existing = findBookmarkNearCurrentViewport();
  if (existing) {
    activeBookmarks = activeBookmarks.filter((b) => b.id !== existing.id);
    await deleteBookmark(existing.id);
    highlightPainter?.setBookmarks(activeBookmarks);
    syncStudyBadgesUi();
    refreshStudySheetIfOpen();
    showPageNotice('Marcador eliminado');
    return;
  }

  await addBookmarkAtCurrentPosition();
}

async function addBookmarkAtCurrentPosition(): Promise<void> {
  if (!activeDoc) return;
  const snap = captureViewportBookmarkAnchor($('readerArticle'));
  const bm: BookmarkRecord = {
    id: createBookmarkId(),
    docId: activeDoc.id,
    entryKey: getActiveEntryKey(activeDoc),
    blockIndex: snap.blockIndex,
    scrollProgress: snap.scrollProgress,
    excerpt: snap.excerpt,
    sectionTitle: snap.sectionTitle,
    createdAt: Date.now(),
  };

  activeBookmarks = sortBookmarksInReadingOrder([...activeBookmarks, bm]);
  await saveBookmark(bm);
  highlightPainter?.setBookmarks(activeBookmarks);
  syncStudyBadgesUi();
  refreshStudySheetIfOpen();
  showPageNotice(`✓ Marcador guardado · ${Math.round(snap.scrollProgress * 100)}%`);
}

// ---------------------------------------------------------------------------
// Búsqueda dentro de la lectura (#docSearchBar)
// ---------------------------------------------------------------------------

function updateSearchCounterUi(): void {
  const countEl = $('docSearchCount');
  if (searchMatches.length === 0) {
    const hasQuery = $<HTMLInputElement>('docSearchInput').value.trim().length > 0;
    countEl.textContent = hasQuery ? 'Sin resultados' : '0/0';
    return;
  }
  countEl.textContent = `${searchActiveIndex + 1}/${searchMatches.length}`;
}

function scrollToActiveSearchMatch(): void {
  const r = searchMatches[searchActiveIndex];
  if (!r) return;
  const rect = r.getClientRects()[0] ?? r.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;
  const topReserve = 112;
  const bottomReserve = 96;
  if (rect.top < topReserve || rect.bottom > window.innerHeight - bottomReserve) {
    const targetY = Math.max(0, window.scrollY + rect.top - Math.round(window.innerHeight * 0.32));
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  }
}

function runDocSearch(query: string, keepNearestToViewport = true): void {
  if (!activeDoc || !query.trim()) {
    searchMatches = [];
    searchActiveIndex = -1;
    highlightPainter?.setSearchMatches([], -1);
    updateSearchCounterUi();
    return;
  }

  searchMatches = findRangesMatchingQuery($('readerArticle'), query);
  if (searchMatches.length === 0) {
    searchActiveIndex = -1;
    highlightPainter?.setSearchMatches([], -1);
    updateSearchCounterUi();
    return;
  }

  if (keepNearestToViewport) {
    let chosen = 0;
    for (let i = 0; i < searchMatches.length; i++) {
      const rect = searchMatches[i]!.getBoundingClientRect();
      if (rect.top >= 70) {
        chosen = i;
        break;
      }
    }
    searchActiveIndex = chosen;
  } else {
    searchActiveIndex = Math.max(0, Math.min(searchActiveIndex, searchMatches.length - 1));
  }

  highlightPainter?.setSearchMatches(searchMatches, searchActiveIndex);
  updateSearchCounterUi();
  scrollToActiveSearchMatch();
}

function stepDocSearchMatch(delta: 1 | -1): void {
  if (searchMatches.length === 0) return;
  searchActiveIndex = (searchActiveIndex + delta + searchMatches.length) % searchMatches.length;
  highlightPainter?.setSearchMatches(searchMatches, searchActiveIndex);
  updateSearchCounterUi();
  scrollToActiveSearchMatch();
}

function openDocSearch(): void {
  if (!activeDoc) return;
  delete document.body.dataset.chromeHidden;
  closeAllOverlays();
  const bar = $('docSearchBar');
  const input = $<HTMLInputElement>('docSearchInput');
  bar.classList.remove('is-hidden');
  $('openSearchBtn').classList.add('is-active');
  input.focus();
  input.select();
  if (input.value.trim()) {
    runDocSearch(input.value, true);
  }
}

function closeDocSearch(): void {
  const bar = $('docSearchBar');
  if (bar.classList.contains('is-hidden')) return;
  bar.classList.add('is-hidden');
  $('openSearchBtn').classList.remove('is-active');
  searchMatches = [];
  searchActiveIndex = -1;
  highlightPainter?.setSearchMatches([], -1);
}

function toggleDocSearch(): void {
  if ($('docSearchBar').classList.contains('is-hidden')) {
    openDocSearch();
  } else {
    closeDocSearch();
  }
}

// ---------------------------------------------------------------------------
// Renderizado de documento en el escenario
// ---------------------------------------------------------------------------

function renderDocumentIntoStage(
  doc: StoredDocumentRecord,
  opts: { pushHistory?: boolean; preserveScroll?: boolean } = {},
): void {
  if (isAutoPageEnabled()) disableAutoPage();
  syncAutoPageButtonUi();
  closeDocSearch();
  revertAllTranslations();
  revokeCurrentZipUrls();

  activeDoc = doc;
  let titleToShow = doc.title;
  let bodyHtml = '';
  let toc: TocItem[] = [];

  if (doc.kind === 'url') {
    bodyHtml =
      activeUrlView === 'html' && doc.sanitizedFullHtml
        ? doc.sanitizedFullHtml
        : (doc.readerHtml ?? '');
    const finalized = finalizeRenderedHtml(bodyHtml, doc.title);
    bodyHtml = finalized.html;
    toc = finalized.toc;
  } else if (doc.kind === 'zip' && doc.zipEntries && doc.zipEntries.length > 0) {
    const chosenEntry =
      doc.zipEntries.find((e) => e.path === doc.activeZipEntryPath) ?? doc.zipEntries[0]!;
    doc.activeZipEntryPath = chosenEntry.path;

    const resolver = createZipAssetUrlResolver(doc.zipAssets ?? []);
    activeZipRevoke = resolver.revokeAll;
    const mapAsset = (ref: string) => resolver.resolve(ref, chosenEntry.path);

    if (chosenEntry.ext === 'md') {
      const rendered = renderMarkdownDocument(chosenEntry.content, {
        fallbackTitle: doc.title || chosenEntry.name,
        resolveAsset: mapAsset,
      });
      titleToShow = rendered.title || doc.title;
      bodyHtml = rendered.html;
      toc = rendered.toc;
    } else if (chosenEntry.ext === 'html') {
      const clean = sanitizeHtmlFragment(chosenEntry.content, { resolveAsset: mapAsset });
      const rendered = finalizeRenderedHtml(clean, doc.title || chosenEntry.name);
      titleToShow = rendered.title;
      bodyHtml = rendered.html;
      toc = rendered.toc;
    } else {
      const rendered = renderPlainTextDocument(chosenEntry.content, doc.title || chosenEntry.name);
      titleToShow = rendered.title;
      bodyHtml = rendered.html;
      toc = rendered.toc;
    }
  } else if (doc.kind === 'md' || doc.kind === 'paste') {
    const rendered = renderMarkdownDocument(doc.rawContent ?? '', {
      fallbackTitle: doc.title,
    });
    titleToShow = doc.title || rendered.title;
    bodyHtml = rendered.html;
    toc = rendered.toc;
  } else if (doc.kind === 'html') {
    const clean = sanitizeHtmlFragment(doc.rawContent ?? '');
    const rendered = finalizeRenderedHtml(clean, doc.title);
    titleToShow = doc.title || rendered.title;
    bodyHtml = rendered.html;
    toc = rendered.toc;
  } else {
    const rendered = renderPlainTextDocument(doc.rawContent ?? '', doc.title);
    titleToShow = doc.title || rendered.title;
    bodyHtml = rendered.html;
    toc = rendered.toc;
  }

  activeToc = toc;

  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = bodyHtml;
  const firstHeading = tempDiv.firstElementChild;
  if (
    firstHeading &&
    firstHeading.tagName === 'H1' &&
    firstHeading.textContent?.replace(/\s+/g, ' ').trim().toLowerCase() ===
      titleToShow.replace(/\s+/g, ' ').trim().toLowerCase()
  ) {
    firstHeading.remove();
    bodyHtml = tempDiv.innerHTML;
  }

  if (opts.pushHistory !== false) {
    if (doc.kind === 'url' && doc.sourceUrl) {
      setRouteQuery({ url: doc.sourceUrl, doc: null, shared_text: null, shared_title: null });
    } else {
      setRouteQuery({ doc: doc.id, url: null, shared_text: null, shared_title: null });
    }
  }

  document.body.dataset.reading = '1';
  $('navHomeLabel').textContent = 'Inicio';
  $('openTypoBtn').classList.remove('is-hidden');
  $('openSearchBtn').classList.remove('is-hidden');
  $('toggleBookmarkBtn').classList.remove('is-hidden');

  document.title = `${titleToShow} · 1409`;
  $('topbarDocTitle').textContent = titleToShow;
  $('topbarDocTitle').title = titleToShow;
  $('readerLeadTitle').textContent = titleToShow;
  $('readerArticle').innerHTML = bodyHtml;

  const metaEl = $('docSourceMeta');
  metaEl.replaceChildren();
  const badge = document.createElement('span');
  badge.className = 'kind-chip';
  badge.textContent = doc.kind.toUpperCase();
  metaEl.append(badge);

  const sub = document.createElement('span');
  sub.textContent = doc.byline ? `${doc.subtitle} · ${doc.byline}` : doc.subtitle;
  metaEl.append(sub);

  if (doc.kind === 'url' && doc.sourceUrl) {
    const extLink = document.createElement('a');
    extLink.href = doc.sourceUrl;
    extLink.target = '_blank';
    extLink.rel = 'noopener noreferrer';
    extLink.className = 'reader-source-link';
    extLink.textContent = 'Original ↗';
    metaEl.append(extLink);
  }

  const urlTabs = $('urlViewTabs');
  urlTabs.classList.toggle('is-hidden', doc.kind !== 'url');
  for (const tab of urlTabs.querySelectorAll<HTMLButtonElement>('button[data-url-view]')) {
    tab.classList.toggle('is-active', tab.dataset.urlView === activeUrlView);
  }

  const zipSelect = $<HTMLSelectElement>('zipEntrySelect');
  if (doc.kind === 'zip' && doc.zipEntries && doc.zipEntries.length > 1) {
    zipSelect.classList.remove('is-hidden');
    zipSelect.replaceChildren();
    for (const entry of doc.zipEntries) {
      const opt = document.createElement('option');
      opt.value = entry.path;
      opt.textContent = entry.path;
      opt.selected = entry.path === doc.activeZipEntryPath;
      zipSelect.append(opt);
    }
  } else {
    zipSelect.classList.add('is-hidden');
  }

  $('homeHub').classList.add('is-hidden');
  $('readerStage').classList.remove('is-hidden');
  $('readerDock').classList.remove('is-hidden');
  delete document.body.dataset.chromeHidden;

  void loadAnnotationsForActiveDoc();

  if (!opts.preserveScroll) {
    requestAnimationFrame(() => {
      if (doc.scrollProgress > 0.02 && doc.scrollProgress < 0.98) {
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll > 100) {
          window.scrollTo({
            top: Math.round(maxScroll * doc.scrollProgress),
            behavior: 'instant' as ScrollBehavior,
          });
          syncViewportBookmarkButtonState();
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      syncViewportBookmarkButtonState();
    });
  }
}

function showHomeHub(pushHistory = true): void {
  if (isAutoPageEnabled()) disableAutoPage();
  syncAutoPageButtonUi();
  closeDocSearch();
  revertAllTranslations();
  revokeCurrentZipUrls();
  activeDoc = null;
  activeToc = [];
  activeHighlights = [];
  activeBookmarks = [];
  highlightPainter?.clearAll();
  syncStudyBadgesUi();

  if (pushHistory) {
    setRouteQuery({ url: null, doc: null, shared_text: null, shared_title: null });
  }

  delete document.body.dataset.reading;
  delete document.body.dataset.chromeHidden;
  $('navHomeLabel').textContent = '1409';
  $('openTypoBtn').classList.add('is-hidden');
  $('openSearchBtn').classList.add('is-hidden');
  $('toggleBookmarkBtn').classList.add('is-hidden');

  document.title = '1409 · Lector';
  $('topbarDocTitle').textContent = '';
  $('readerStage').classList.add('is-hidden');
  $('readerDock').classList.add('is-hidden');
  $('homeHub').classList.remove('is-hidden');
  $('readingProgressBar').style.width = '0%';
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  void refreshHomeLibraryUi();
}

function renderLibraryItemsInto(
  container: HTMLElement,
  items: StoredDocumentSummary[],
  onAfterSelect?: () => void,
): void {
  container.replaceChildren();
  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'library-empty';
    empty.textContent = 'Aún no hay lecturas guardadas.';
    container.append(empty);
    return;
  }

  for (const item of items) {
    const row = document.createElement('div');
    row.className = 'library-item';

    const main = document.createElement('div');
    main.className = 'library-item-main';

    const title = document.createElement('div');
    title.className = 'library-item-title';
    title.textContent = item.title;
    title.title = item.title;

    const meta = document.createElement('div');
    meta.className = 'library-item-meta';

    const chip = document.createElement('span');
    chip.className = 'kind-chip';
    chip.textContent = item.kind;

    const pct = Math.round((item.scrollProgress || 0) * 100);
    const info = document.createElement('span');
    info.className = 'library-item-sub';
    const parts = [item.subtitle, formatWordsLabel(item.wordCount)];
    if (pct > 0) parts.push(`${pct}%`);
    info.textContent = parts.filter(Boolean).join(' · ');

    meta.append(chip, info);
    main.append(title, meta);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'library-delete-btn';
    delBtn.setAttribute('aria-label', `Eliminar ${item.title}`);
    delBtn.title = 'Eliminar';
    delBtn.textContent = '✕';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      void Promise.all([
        deleteDocumentRecord(item.id),
        deleteAnnotationsForDocument(item.id),
      ]).then(async () => {
        await refreshHomeLibraryUi();
        if ($('sheetPanel').dataset.open === 'true' && $('sheetTitle').textContent === 'Biblioteca') {
          await openLibrarySheet();
        }
      });
    });

    row.addEventListener('click', () => {
      void getDocumentRecord(item.id).then((full) => {
        if (!full) return;
        onAfterSelect?.();
        activeUrlView = 'reader';
        renderDocumentIntoStage(full);
      });
    });

    row.append(main, delBtn);
    container.append(row);
  }
}

async function refreshHomeLibraryUi(): Promise<void> {
  const items = await listLibrarySummaries();
  const listEl = $('homeLibraryList');
  const countEl = document.getElementById('homeLibraryCount');
  const clearBtn = document.getElementById('clearLibraryHomeBtn');
  if (countEl) countEl.textContent = items.length > 0 ? String(items.length) : '';
  if (clearBtn) {
    clearBtn.classList.toggle('is-hidden', items.length === 0);
    delete clearBtn.dataset.armed;
    clearBtn.textContent = 'Limpiar';
  }
  renderLibraryItemsInto(listEl, items.slice(0, 15));
}

// ---------------------------------------------------------------------------
// Gestión de Overlays interrumpibles, Modal de Nota y Cuaderno 1409
// ---------------------------------------------------------------------------

let popupPreloaded = false;

function ensurePopupLoaded(): void {
  const iframe = $<HTMLIFrameElement>('popupIframe');
  if (!popupPreloaded) {
    popupPreloaded = true;
    iframe.src = './popup.html';
  }
}

function setOverlayState(el: HTMLElement, open: boolean): void {
  el.dataset.open = open ? 'true' : 'false';
  el.setAttribute('aria-hidden', open ? 'false' : 'true');
}

function syncBackdropState(): void {
  const isMobile = window.matchMedia('(max-width: 640px)').matches;
  const anyOpen =
    $('sheetPanel').dataset.open === 'true' ||
    $('noteEditorModal').dataset.open === 'true' ||
    (isMobile && ($('typoPopover').dataset.open === 'true' || $('popupPopover').dataset.open === 'true'));
  if (
    anyOpen ||
    $('popupPopover').dataset.open === 'true' ||
    $('typoPopover').dataset.open === 'true'
  ) {
    delete document.body.dataset.chromeHidden;
  }
  setOverlayState($('overlayBackdrop'), anyOpen);
}

function closeAllOverlays(): void {
  setOverlayState($('popupPopover'), false);
  setOverlayState($('sheetPanel'), false);
  setOverlayState($('typoPopover'), false);
  setOverlayState($('noteEditorModal'), false);
  setOverlayState($('overlayBackdrop'), false);
  editingHighlightId = null;
}

function syncNoteModalSwatches(color: HighlightColor): void {
  for (const dot of document.querySelectorAll<HTMLButtonElement>('button[data-modal-color]')) {
    dot.classList.toggle('is-selected', dot.dataset.modalColor === color);
  }
}

function openNoteEditorModal(highlightId: string): void {
  const record = activeHighlights.find((h) => h.id === highlightId);
  if (!record) return;

  closeAllOverlays();
  editingHighlightId = record.id;
  editingHighlightColor = record.color;

  $('noteModalQuote').textContent = `«${record.quote}»`;
  syncNoteModalSwatches(record.color);

  const textarea = $<HTMLTextAreaElement>('noteModalTextarea');
  textarea.value = record.note;

  setOverlayState($('noteEditorModal'), true);
  syncBackdropState();
  setTimeout(() => textarea.focus(), 60);
}

async function saveNoteFromModal(): Promise<void> {
  if (!editingHighlightId) return;
  const record = activeHighlights.find((h) => h.id === editingHighlightId);
  if (!record) {
    closeAllOverlays();
    return;
  }

  const noteText = $<HTMLTextAreaElement>('noteModalTextarea').value.trim();
  const updated: HighlightRecord = {
    ...record,
    color: editingHighlightColor,
    note: noteText,
    updatedAt: Date.now(),
  };

  savePreferredHighlightColor(editingHighlightColor);
  activeHighlights = activeHighlights.map((h) => (h.id === updated.id ? updated : h));
  await saveHighlight(updated);
  highlightPainter?.setHighlights(activeHighlights);
  syncStudyBadgesUi();
  closeAllOverlays();
  showPageNotice(noteText ? '✓ Nota guardada' : '✓ Subrayado actualizado');
}

function togglePopupPopover(): void {
  const pop = $('popupPopover');
  const opening = pop.dataset.open !== 'true';
  closeAllOverlays();
  if (opening) {
    ensurePopupLoaded();
    setOverlayState(pop, true);
    syncBackdropState();
  }
}

function toggleTypoPopover(): void {
  const typo = $('typoPopover');
  const opening = typo.dataset.open !== 'true';
  closeAllOverlays();
  if (opening) {
    setOverlayState(typo, true);
    syncBackdropState();
  }
}

function openExtensionSheet(panel: 'vocabulary' | 'options'): void {
  closeAllOverlays();
  const sheet = $('sheetPanel');
  const iframe = $<HTMLIFrameElement>('sheetIframe');
  const body = $('sheetScrollBody');

  sheet.classList.remove('is-narrow');
  sheet.dataset.sheetKind = panel;
  body.classList.add('is-hidden');
  iframe.classList.remove('is-hidden');

  $('sheetTitle').textContent = panel === 'vocabulary' ? 'Mi vocabulario' : 'Opciones';
  iframe.src = panel === 'vocabulary' ? './vocabulary.html' : './options.html';

  setOverlayState(sheet, true);
  syncBackdropState();
}

async function openLibrarySheet(): Promise<void> {
  closeAllOverlays();
  const sheet = $('sheetPanel');
  const iframe = $<HTMLIFrameElement>('sheetIframe');
  const body = $('sheetScrollBody');

  sheet.classList.add('is-narrow');
  sheet.dataset.sheetKind = 'library';
  iframe.classList.add('is-hidden');
  body.classList.remove('is-hidden');
  $('sheetTitle').textContent = 'Biblioteca';

  const items = await listLibrarySummaries();
  renderLibraryItemsInto(body, items, () => closeAllOverlays());

  setOverlayState(sheet, true);
  syncBackdropState();
}

function collectMarkdownForCurrentDoc(): string {
  if (!activeDoc) return '';
  const resolvedMap = new Map(
    (highlightPainter?.getResolvedHighlights() ?? []).map((r) => [r.record.id, r.liveTranslation]),
  );

  return buildAnnotationsMarkdown({
    doc: {
      title: $('readerLeadTitle').textContent || activeDoc.title,
      subtitle: activeDoc.subtitle,
      sourceUrl: activeDoc.sourceUrl,
      byline: activeDoc.byline,
      entryKey: activeDoc.kind === 'zip' ? activeDoc.activeZipEntryPath : undefined,
    },
    highlights: activeHighlights.map((record) => ({
      record,
      liveTranslation: resolvedMap.get(record.id) ?? record.translatedText,
    })),
    bookmarks: activeBookmarks,
  });
}

function renderStudyNotebookInto(body: HTMLElement): void {
  body.replaceChildren();
  const root = document.createElement('div');
  root.className = 'study-notebook';

  // Si no hay TOC y estaba seleccionada esa pestaña, volver a 'notes'
  if (activeStudyTab === 'toc' && activeToc.length === 0) {
    activeStudyTab = 'notes';
  }

  // 1. Cápsula segmentada de navegación (Subrayados · Marcadores · Índice)
  const tabsBar = document.createElement('div');
  tabsBar.className = 'study-tabs';
  tabsBar.setAttribute('role', 'tablist');

  const tabDefs: Array<{ id: StudyTab; label: string }> = [
    { id: 'notes', label: `Notas (${activeHighlights.length})` },
    { id: 'bookmarks', label: `Marcadores (${activeBookmarks.length})` },
  ];
  if (activeToc.length > 0) {
    tabDefs.push({ id: 'toc', label: 'Índice' });
  }

  for (const t of tabDefs) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `study-tab-btn${activeStudyTab === t.id ? ' is-active' : ''}`;
    btn.textContent = t.label;
    btn.addEventListener('click', () => {
      activeStudyTab = t.id;
      renderStudyNotebookInto(body);
    });
    tabsBar.append(btn);
  }
  root.append(tabsBar);

  // 2A. Vista de SUBRAYADOS Y NOTAS + EXPORTACIÓN MARKDOWN
  if (activeStudyTab === 'notes') {
    if (activeHighlights.length > 0 || activeBookmarks.length > 0) {
      const toolbar = document.createElement('div');
      toolbar.className = 'study-toolbar';

      const exportRow = document.createElement('div');
      exportRow.className = 'study-export-split';

      const copyMdBtn = document.createElement('button');
      copyMdBtn.type = 'button';
      copyMdBtn.className = 'study-export-btn';
      copyMdBtn.textContent = 'Copiar .md';
      copyMdBtn.addEventListener('click', async () => {
        const md = collectMarkdownForCurrentDoc();
        try {
          await navigator.clipboard.writeText(md);
          showPageNotice('✓ Subrayados y notas copiados en Markdown');
        } catch {
          downloadMarkdownFile(`${slugifyFilename(activeDoc?.title || 'notas')}-1409.md`, md);
        }
      });

      const downloadMdBtn = document.createElement('button');
      downloadMdBtn.type = 'button';
      downloadMdBtn.className = 'study-export-btn';
      downloadMdBtn.textContent = 'Descargar .md';
      downloadMdBtn.addEventListener('click', () => {
        const md = collectMarkdownForCurrentDoc();
        const fname = `${slugifyFilename(activeDoc?.title || 'lectura')}-notas-1409.md`;
        downloadMarkdownFile(fname, md);
        showPageNotice(`✓ Descargado ${fname}`);
      });

      exportRow.append(copyMdBtn, downloadMdBtn);
      toolbar.append(exportRow);

      if (activeHighlights.length > 0) {
        const filterRow = document.createElement('div');
        filterRow.className = 'study-filter-row';

        const chips = document.createElement('div');
        chips.className = 'study-filter-chips';

        const filterDefs: Array<{ id: StudyFilter; label: string }> = [
          { id: 'all', label: 'Todos' },
          { id: 'with-note', label: 'Con nota' },
        ];
        const usedColors = new Set(activeHighlights.map((h) => h.color));
        for (const c of ['amber', 'green', 'blue', 'pink'] as HighlightColor[]) {
          if (usedColors.has(c)) {
            filterDefs.push({ id: c, label: getHighlightColorLabel(c).split(' ')[0]! });
          }
        }

        for (const fd of filterDefs) {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = `study-chip${activeStudyFilter === fd.id ? ' is-active' : ''}`;
          chip.textContent = fd.label;
          chip.addEventListener('click', () => {
            activeStudyFilter = fd.id;
            renderStudyNotebookInto(body);
          });
          chips.append(chip);
        }

        filterRow.append(chips);
        toolbar.append(filterRow);
      }

      root.append(toolbar);
    }

    const filtered = activeHighlights.filter((h) => {
      if (activeStudyFilter === 'all') return true;
      if (activeStudyFilter === 'with-note') return h.note.trim().length > 0;
      return h.color === activeStudyFilter;
    });

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'study-empty-box';
      empty.textContent =
        activeHighlights.length === 0
          ? 'Selecciona cualquier palabra, frase o párrafo en la lectura para subrayarlo con colores o añadir una nota personal.'
          : 'No hay subrayados con este filtro.';
      root.append(empty);
    } else {
      const resolvedMap = new Map(
        (highlightPainter?.getResolvedHighlights() ?? []).map((r) => [
          r.record.id,
          r.liveTranslation,
        ]),
      );

      const list = document.createElement('div');
      list.className = 'study-list';

      for (const item of filtered) {
        const card = document.createElement('article');
        card.className = `study-card is-${item.color}`;

        const head = document.createElement('div');
        head.className = 'study-card-head';

        const meta = document.createElement('div');
        meta.className = 'study-card-meta';

        const sec = document.createElement('span');
        sec.className = 'study-section-tag';
        sec.textContent = item.sectionTitle || getHighlightColorLabel(item.color).split(' ')[0]!;
        if (item.sectionTitle) sec.title = item.sectionTitle;
        meta.append(sec);

        const actions = document.createElement('div');
        actions.className = 'study-card-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'study-card-icon-btn';
        editBtn.textContent = item.note.trim() ? 'Editar' : '+ Nota';
        editBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openNoteEditorModal(item.id);
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'study-card-icon-btn is-danger';
        delBtn.setAttribute('aria-label', 'Eliminar subrayado');
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          void handleHighlightDelete(item.id);
        });

        actions.append(editBtn, delBtn);
        head.append(meta, actions);
        card.append(head);

        const quoteP = document.createElement('p');
        quoteP.className = 'study-quote-text';
        quoteP.textContent = `«${item.quote}»`;
        card.append(quoteP);

        const tr = (resolvedMap.get(item.id) ?? item.translatedText ?? '').trim();
        if (tr && tr.toLowerCase() !== item.quote.trim().toLowerCase()) {
          const trP = document.createElement('p');
          trP.className = 'study-trans-text';
          trP.textContent = `→ ${tr}`;
          card.append(trP);
        }

        if (item.note.trim()) {
          const noteDiv = document.createElement('div');
          noteDiv.className = 'study-note-box';
          noteDiv.textContent = item.note.trim();
          card.append(noteDiv);
        }

        card.addEventListener('click', () => {
          closeAllOverlays();
          highlightPainter?.scrollToHighlight(item.id);
        });

        list.append(card);
      }

      root.append(list);
    }
  }

  // 2B. Vista de MARCADORES DE POSICIÓN
  if (activeStudyTab === 'bookmarks') {
    const snap = captureViewportBookmarkAnchor($('readerArticle'));
    const curPct = Math.round(snap.scrollProgress * 100);

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'study-bookmark-add-btn';
    addBtn.textContent = `+ Marcar posición actual (${curPct}%)`;
    addBtn.addEventListener('click', () => {
      void addBookmarkAtCurrentPosition();
    });
    root.append(addBtn);

    if (activeBookmarks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'study-empty-box';
      empty.textContent =
        'Guarda marcadores en cualquier punto de la lectura con el icono de cinta superior o el botón de arriba para volver al instante.';
      root.append(empty);
    } else {
      const list = document.createElement('div');
      list.className = 'study-list';

      for (const bm of activeBookmarks) {
        const card = document.createElement('article');
        card.className = 'study-card';

        const head = document.createElement('div');
        head.className = 'study-card-head';

        const meta = document.createElement('div');
        meta.className = 'study-card-meta';

        const pctBadge = document.createElement('span');
        pctBadge.className = 'study-pct-pill';
        pctBadge.textContent = `${Math.round(bm.scrollProgress * 100)}%`;
        meta.append(pctBadge);

        if (bm.sectionTitle) {
          const sec = document.createElement('span');
          sec.className = 'study-section-tag';
          sec.textContent = bm.sectionTitle;
          meta.append(sec);
        }

        const actions = document.createElement('div');
        actions.className = 'study-card-actions';

        const labelBtn = document.createElement('button');
        labelBtn.type = 'button';
        labelBtn.className = 'study-card-icon-btn';
        labelBtn.textContent = bm.label ? 'Etiqueta' : '+ Etiqueta';
        labelBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (card.querySelector('input.study-inline-input')) return;
          const input = document.createElement('input');
          input.type = 'text';
          input.className = 'study-inline-input';
          input.maxLength = 100;
          input.placeholder = 'Etiqueta del marcador…';
          input.value = bm.label ?? '';
          input.addEventListener('click', (ev) => ev.stopPropagation());
          const commit = (): void => {
            const updated: BookmarkRecord = { ...bm, label: input.value.trim() || undefined };
            activeBookmarks = activeBookmarks.map((x) => (x.id === bm.id ? updated : x));
            void saveBookmark(updated).then(() => {
              highlightPainter?.setBookmarks(activeBookmarks);
              renderStudyNotebookInto(body);
            });
          };
          input.addEventListener('keydown', (ev) => {
            ev.stopPropagation();
            if (ev.key === 'Enter') {
              ev.preventDefault();
              commit();
            } else if (ev.key === 'Escape') {
              ev.preventDefault();
              renderStudyNotebookInto(body);
            }
          });
          input.addEventListener('blur', commit, { once: true });
          head.after(input);
          input.focus();
          input.select();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'study-card-icon-btn is-danger';
        delBtn.setAttribute('aria-label', 'Eliminar marcador');
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          activeBookmarks = activeBookmarks.filter((x) => x.id !== bm.id);
          void deleteBookmark(bm.id).then(() => {
            highlightPainter?.setBookmarks(activeBookmarks);
            syncStudyBadgesUi();
            renderStudyNotebookInto(body);
          });
        });

        actions.append(labelBtn, delBtn);
        head.append(meta, actions);
        card.append(head);

        if (bm.label) {
          const lblEl = document.createElement('div');
          lblEl.className = 'study-note-box';
          lblEl.style.borderTop = 'none';
          lblEl.style.paddingTop = '0';
          lblEl.style.fontWeight = '600';
          lblEl.style.color = 'var(--r-text)';
          lblEl.textContent = bm.label;
          card.append(lblEl);
        }

        const ex = document.createElement('p');
        ex.className = 'study-quote-text';
        ex.textContent = `«${bm.excerpt}»`;
        card.append(ex);

        card.addEventListener('click', () => {
          closeAllOverlays();
          highlightPainter?.scrollToBookmark(bm);
        });

        list.append(card);
      }

      root.append(list);
    }
  }

  // 2C. Vista de ÍNDICE DE CAPÍTULOS / ENCABEZADOS
  if (activeStudyTab === 'toc') {
    const tocList = document.createElement('div');
    for (const item of activeToc) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `toc-item-btn toc-level-${item.level}`;
      btn.textContent = item.text;
      btn.addEventListener('click', () => {
        closeAllOverlays();
        document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      tocList.append(btn);
    }
    root.append(tocList);
  }

  body.append(root);
}

function openStudySheet(initialTab?: StudyTab): void {
  if (!activeDoc) return;
  if (initialTab) activeStudyTab = initialTab;
  closeAllOverlays();

  const sheet = $('sheetPanel');
  const iframe = $<HTMLIFrameElement>('sheetIframe');
  const body = $('sheetScrollBody');

  sheet.classList.add('is-narrow');
  sheet.dataset.sheetKind = 'study';
  iframe.classList.add('is-hidden');
  body.classList.remove('is-hidden');
  $('sheetTitle').textContent = 'Cuaderno de lectura';

  renderStudyNotebookInto(body);
  setOverlayState(sheet, true);
  syncBackdropState();
}

function refreshStudySheetIfOpen(): void {
  const sheet = $('sheetPanel');
  if (sheet.dataset.open === 'true' && sheet.dataset.sheetKind === 'study') {
    renderStudyNotebookInto($('sheetScrollBody'));
  }
}

// ---------------------------------------------------------------------------
// Flujos de apertura: URL, ZIP OCR / Archivo local, Texto, Markdown o HTML
// ---------------------------------------------------------------------------

const DEFAULT_COMPOSER_PLACEHOLDER = 'Pega un enlace, texto o Markdown, o suelta un archivo…';
const PASTE_FALLBACK_PLACEHOLDER = 'Pega aquí el texto o el HTML del artículo…';

function clearVerificationActions(statusEl: HTMLElement): void {
  const parent = statusEl.parentElement;
  if (!parent) return;
  for (const el of Array.from(parent.querySelectorAll('[data-verification-actions="1"]'))) {
    el.remove();
  }
}

function renderVerificationActions(
  statusEl: HTMLElement,
  url: string,
  pushHistory: boolean,
): void {
  clearVerificationActions(statusEl);

  const actionsEl = document.createElement('div');
  actionsEl.className = 'composer-feedback-actions';
  actionsEl.dataset.verificationActions = '1';

  const openTabBtn = document.createElement('button');
  openTabBtn.type = 'button';
  openTabBtn.className = 'composer-tool-btn';
  openTabBtn.textContent = 'Abrir en pestaña nueva';
  openTabBtn.addEventListener('click', () => {
    window.open(url, '_blank', 'noopener');
  });

  const pasteBtn = document.createElement('button');
  pasteBtn.type = 'button';
  pasteBtn.className = 'composer-tool-btn';
  pasteBtn.textContent = 'Pegar contenido';
  pasteBtn.addEventListener('click', () => {
    if (document.body.dataset.reading === '1') {
      showHomeHub(false);
    }
    const input = $<HTMLTextAreaElement>('composerInput');
    if (isLikelySingleUrlInput(input.value)) {
      input.value = '';
    }
    input.placeholder = PASTE_FALLBACK_PLACEHOLDER;
    input.dispatchEvent(new Event('input'));
    input.focus();
  });

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className = 'composer-tool-btn';
  retryBtn.textContent = 'Reintentar';
  retryBtn.addEventListener('click', () => {
    void openExternalUrl(url, pushHistory);
  });

  actionsEl.append(openTabBtn, pasteBtn, retryBtn);
  statusEl.insertAdjacentElement('afterend', actionsEl);
}

async function openExternalUrl(rawUrl: string, pushHistory = true): Promise<void> {
  const statusEl = $('composerStatus');
  const submitBtn = $<HTMLButtonElement>('composerSubmitBtn');
  statusEl.classList.remove('is-error');
  clearVerificationActions(statusEl);
  submitBtn.disabled = true;

  try {
    const normalized = normalizeUserUrl(rawUrl);
    const id = createStableIdForUrl(normalized);
    const existing = await getDocumentRecord(id);

    const loaded = await fetchUrlForReader(normalized, (msg) => {
      statusEl.textContent = msg;
    });

    statusEl.textContent = '';
    clearVerificationActions(statusEl);
    const now = Date.now();
    const host = new URL(loaded.finalUrl).hostname.replace(/^www\./, '');
    const record: StoredDocumentRecord = {
      id,
      kind: 'url',
      title: loaded.title,
      subtitle: loaded.siteName || host,
      sourceUrl: loaded.finalUrl,
      faviconUrl: loaded.faviconUrl,
      byline: loaded.byline,
      readerHtml: loaded.readerHtml,
      sanitizedFullHtml: loaded.sanitizedFullHtml,
      toc: loaded.toc,
      wordCount: loaded.wordCount,
      scrollProgress: existing?.scrollProgress ?? 0,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await saveDocumentRecord(record);
    const composerInput = $<HTMLTextAreaElement>('composerInput');
    composerInput.value = '';
    composerInput.placeholder = DEFAULT_COMPOSER_PLACEHOLDER;
    composerInput.dispatchEvent(new Event('input'));
    activeUrlView = 'reader';
    renderDocumentIntoStage(record, { pushHistory });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    statusEl.classList.add('is-error');
    statusEl.textContent = msg;
    if (err instanceof VerificationPageError) {
      if (document.body.dataset.reading === '1') {
        showHomeHub(false);
      }
      renderVerificationActions(statusEl, err.url, pushHistory);
    }
    showPageNotice(msg.slice(0, 90));
  } finally {
    submitBtn.disabled = false;
  }
}

async function handleUploadedFile(file: File): Promise<void> {
  const statusEl = $('fileStatus');
  statusEl.classList.remove('is-error');
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    statusEl.classList.add('is-error');
    statusEl.textContent =
      'Por ahora sube el paquete .zip de OCR o archivo .md / .txt / .html.';
    return;
  }

  try {
    statusEl.textContent = `Abriendo ${file.name}…`;
    const now = Date.now();
    const baseTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || file.name;

    if (lowerName.endsWith('.zip') || file.type.includes('zip')) {
      const buffer = await file.arrayBuffer();
      const zipPkg = await extractZipBuffer(buffer);
      const firstEntry =
        zipPkg.entries.find((e) => e.path === zipPkg.defaultEntryPath) ?? zipPkg.entries[0]!;
      const previewRender =
        firstEntry.ext === 'md'
          ? renderMarkdownDocument(firstEntry.content, { fallbackTitle: baseTitle })
          : finalizeRenderedHtml(firstEntry.content, baseTitle);

      const subtitleParts = [file.name];
      if (zipPkg.entries.length > 1) subtitleParts.push(`${zipPkg.entries.length} docs`);
      if (zipPkg.assets.length > 0) {
        subtitleParts.push(
          `${zipPkg.assets.length} ${zipPkg.assets.length === 1 ? 'imagen' : 'imágenes'}`,
        );
      }

      const record: StoredDocumentRecord = {
        id: createNewDocId('zip'),
        kind: 'zip',
        title: previewRender.title || baseTitle,
        subtitle: subtitleParts.join(' · '),
        zipEntries: zipPkg.entries,
        activeZipEntryPath: zipPkg.defaultEntryPath,
        zipAssets: zipPkg.assets,
        toc: previewRender.toc,
        wordCount: previewRender.wordCount,
        scrollProgress: 0,
        createdAt: now,
        updatedAt: now,
      };

      await saveDocumentRecord(record);
      statusEl.textContent = '';
      renderDocumentIntoStage(record);
      return;
    }

    const rawText = await file.text();
    if (!rawText.trim()) {
      throw new Error('El archivo está vacío.');
    }

    let kind: 'md' | 'html' | 'txt' = 'md';
    if (lowerName.endsWith('.html') || lowerName.endsWith('.htm') || file.type === 'text/html') {
      kind = 'html';
    } else if (lowerName.endsWith('.txt')) {
      kind = 'txt';
    }

    const rendered =
      kind === 'md'
        ? renderMarkdownDocument(rawText, { fallbackTitle: baseTitle })
        : kind === 'html'
          ? finalizeRenderedHtml(sanitizeHtmlFragment(rawText), baseTitle)
          : renderPlainTextDocument(rawText, baseTitle);

    const record: StoredDocumentRecord = {
      id: createNewDocId(kind),
      kind,
      title: rendered.title || baseTitle,
      subtitle: file.name,
      rawContent: rawText,
      toc: rendered.toc,
      wordCount: rendered.wordCount,
      scrollProgress: 0,
      createdAt: now,
      updatedAt: now,
    };

    await saveDocumentRecord(record);
    statusEl.textContent = '';
    renderDocumentIntoStage(record);
  } catch (err) {
    statusEl.classList.add('is-error');
    statusEl.textContent = err instanceof Error ? err.message : String(err);
  }
}

async function openComposerInput(rawInput: string, customTitle?: string): Promise<void> {
  const trimmed = rawInput.trim();
  const composerInput = $<HTMLTextAreaElement>('composerInput');
  if (!trimmed) {
    composerInput.focus();
    return;
  }

  if (!customTitle && isLikelySingleUrlInput(trimmed)) {
    await openExternalUrl(trimmed);
    return;
  }

  const statusEl = $('composerStatus');
  statusEl.classList.remove('is-error');
  statusEl.textContent = '';
  clearVerificationActions(statusEl);

  const record = buildPastedDocumentRecord(trimmed, { customTitle });

  await saveDocumentRecord(record);
  composerInput.value = '';
  composerInput.placeholder = DEFAULT_COMPOSER_PLACEHOLDER;
  composerInput.dispatchEvent(new Event('input'));
  renderDocumentIntoStage(record);
}

// ---------------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------------

async function boot(): Promise<void> {
  try {
    if (!localStorage.getItem(FIRST_BOOT_KEY)) {
      localStorage.setItem(FIRST_BOOT_KEY, '1');
      const existing = await browser.storage.local.get('persistPageTranslations');
      if (existing.persistPageTranslations === undefined) {
        await browser.storage.local.set({ persistPageTranslations: true });
      }
    }
  } catch {
    // ignore
  }

  window.__tr1409Host = {
    dispatch: (msg: ExtensionMessage, sender) => handleAction(msg, sender),
    openPanel: (panel) => {
      if (panel === 'popup') togglePopupPopover();
      else openExtensionSheet(panel);
    },
    getSenderMeta: () => ({
      url: window.location.href,
      frameId: 0,
      tab: activeDoc?.faviconUrl ? { favIconUrl: activeDoc.faviconUrl } : undefined,
    }),
  };

  browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    void handleAction(msg as ExtensionMessage, sender as Record<string, unknown>)
      .then(sendResponse)
      .catch((err) => sendResponse({ error: String(err) }));
    return true;
  });

  let typoPrefs = readTypoPrefs();
  applyTypoPrefs(typoPrefs);

  highlightPainter = new ReaderHighlightPainter({
    stageEl: $('readerStage'),
    articleEl: $('readerArticle'),
    overlayerEl: $('readerOverlayer'),
    onNoteBadgeClick: (hl) => {
      openNoteEditorModal(hl.id);
    },
    onBookmarkBadgeClick: () => {
      openStudySheet('bookmarks');
    },
  });

  const contentSession = new ContentSession();
  await contentSession.start();

  const initialCfg = await browser.storage.local.get(['enabled', 'sourceLang', 'targetLang']);
  updateLiveBadge(initialCfg as { enabled?: boolean; sourceLang?: string; targetLang?: string });

  browser.storage.onChanged.addListener((changes) => {
    if (changes.enabled || changes.sourceLang || changes.targetLang) {
      updateLiveBadge(contentSession.getConfig());
      syncAutoPageButtonUi();
    }
  });

  // Control segmentado Palabra | Oración en el dock flotante
  const updateDblTapUi = (mode: DoubleTapMode): void => {
    $('dblTapSegmented').dataset.mode = mode;
    $('modeWordBtn').classList.toggle('is-active', mode === 'word');
    $('modeSentenceBtn').classList.toggle('is-active', mode === 'sentence');
  };

  const mobileGestures = installMobileGestures({
    articleEl: $('readerArticle'),
    pillEl: $('selectionPill'),
    getConfig: contentSession.getConfig,
    onDoubleTapModeChange: updateDblTapUi,
    onHighlightSelection: (range, color) => {
      void createOrUpdateHighlightFromRange(range, color, false);
    },
    onNoteSelection: (range) => {
      void createOrUpdateHighlightFromRange(range, readPreferredHighlightColor(), true);
    },
    findHighlightAtPoint: (x, y) => highlightPainter?.findHighlightAtPoint(x, y) ?? null,
    onChangeHighlightColor: (id, color) => {
      void handleHighlightColorChange(id, color);
    },
    onEditHighlightNote: (id) => {
      openNoteEditorModal(id);
    },
    onDeleteHighlight: (id) => {
      void handleHighlightDelete(id);
    },
  });
  updateDblTapUi(mobileGestures.getDoubleTapMode());

  $('modeWordBtn').addEventListener('click', () => {
    mobileGestures.setDoubleTapMode('word');
  });
  $('modeSentenceBtn').addEventListener('click', () => {
    mobileGestures.setDoubleTapMode('sentence');
  });

  // Gestos físicos 1:1 swipe-to-dismiss en los tres Bottom Sheets móviles
  const isMobileViewport = () => window.matchMedia('(max-width: 640px)').matches;
  const backdropEl = $('overlayBackdrop');

  attachBottomSheetGesture({
    handleEl: $('popupDragHandle'),
    sheetEl: $('popupPopover'),
    backdropEl,
    onDismiss: closeAllOverlays,
    isEnabled: isMobileViewport,
  });
  attachBottomSheetGesture({
    handleEl: $('typoDragHandle'),
    sheetEl: $('typoPopover'),
    backdropEl,
    onDismiss: closeAllOverlays,
    isEnabled: isMobileViewport,
  });
  attachBottomSheetGesture({
    handleEl: $('sheetDragHandle'),
    sheetEl: $('sheetPanel'),
    backdropEl,
    onDismiss: closeAllOverlays,
    isEnabled: isMobileViewport,
  });

  // Barra superior, búsqueda, marcadores y overlays
  $('navHomeBtn').addEventListener('click', () => {
    closeAllOverlays();
    syncComposerIntent();
    showHomeHub(true);
  });
  $('openLibraryBtn').addEventListener('click', () => void openLibrarySheet());
  $('openStudyBtn').addEventListener('click', () => openStudySheet());
  $('openSearchBtn').addEventListener('click', toggleDocSearch);
  $('toggleBookmarkBtn').addEventListener('click', () => void toggleBookmarkAtCurrentPosition());
  $('openVocabBtn').addEventListener('click', () => openExtensionSheet('vocabulary'));
  $('openPopupBtn').addEventListener('click', togglePopupPopover);
  $('openTypoBtn').addEventListener('click', toggleTypoPopover);
  $('closeSheetBtn').addEventListener('click', closeAllOverlays);
  backdropEl.addEventListener('click', closeAllOverlays);

  // Controles del modal de Nota Personal
  $('noteModalColors').addEventListener('click', (e) => {
    const dot = (e.target as Element | null)?.closest<HTMLButtonElement>('button[data-modal-color]');
    if (!dot) return;
    editingHighlightColor = (dot.dataset.modalColor as HighlightColor) || 'amber';
    syncNoteModalSwatches(editingHighlightColor);
  });
  $('noteModalCancelBtn').addEventListener('click', closeAllOverlays);
  $('noteModalSaveBtn').addEventListener('click', () => void saveNoteFromModal());
  $('noteModalDeleteBtn').addEventListener('click', () => {
    if (!editingHighlightId) return;
    const id = editingHighlightId;
    closeAllOverlays();
    void handleHighlightDelete(id);
  });
  $<HTMLTextAreaElement>('noteModalTextarea').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void saveNoteFromModal();
    }
  });

  // Controles de búsqueda interna
  const searchInput = $<HTMLInputElement>('docSearchInput');
  searchInput.addEventListener('input', () => {
    runDocSearch(searchInput.value, true);
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      stepDocSearchMatch(e.shiftKey ? -1 : 1);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeDocSearch();
    }
  });
  $('docSearchNextBtn').addEventListener('click', () => stepDocSearchMatch(1));
  $('docSearchPrevBtn').addEventListener('click', () => stepDocSearchMatch(-1));
  $('docSearchCloseBtn').addEventListener('click', closeDocSearch);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const anyOpen =
        $('popupPopover').dataset.open === 'true' ||
        $('sheetPanel').dataset.open === 'true' ||
        $('typoPopover').dataset.open === 'true' ||
        $('noteEditorModal').dataset.open === 'true';
      if (anyOpen) {
        closeAllOverlays();
        return;
      }
      if (!$('docSearchBar').classList.contains('is-hidden')) {
        closeDocSearch();
        return;
      }
      if (document.body.dataset.chromeHidden === '1') {
        delete document.body.dataset.chromeHidden;
      }
      return;
    }

    // Atajo '/' para buscar dentro de la lectura cuando no se está escribiendo en un campo
    if (
      e.key === '/' &&
      activeDoc &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !(e.target instanceof HTMLInputElement) &&
      !(e.target instanceof HTMLTextAreaElement) &&
      !(e.target as HTMLElement | null)?.isContentEditable
    ) {
      e.preventDefault();
      openDocSearch();
    }
  });

  document.addEventListener('pointerdown', (e) => {
    if (isMobileViewport()) return;
    const target = e.target as Element | null;
    const typo = $('typoPopover');
    if (typo.dataset.open === 'true' && !target?.closest('#typoPopover, #openTypoBtn')) {
      setOverlayState(typo, false);
    }
    const pop = $('popupPopover');
    if (pop.dataset.open === 'true' && !target?.closest('#popupPopover, #openPopupBtn')) {
      setOverlayState(pop, false);
    }
  });

  // Controles de tipografía (Aa)
  $('themeSeg').addEventListener('click', (e) => {
    const val = (e.target as HTMLElement | null)?.dataset.themeVal as TypoPrefs['theme'] | undefined;
    if (!val) return;
    typoPrefs = { ...typoPrefs, theme: val };
    applyTypoPrefs(typoPrefs);
  });
  $('fontFamSeg').addEventListener('click', (e) => {
    const val = (e.target as HTMLElement | null)?.dataset.fontVal as TypoPrefs['fontFamily'] | undefined;
    if (!val) return;
    typoPrefs = { ...typoPrefs, fontFamily: val };
    applyTypoPrefs(typoPrefs);
  });
  $('widthSeg').addEventListener('click', (e) => {
    const val = (e.target as HTMLElement | null)?.dataset.widthVal as TypoPrefs['width'] | undefined;
    if (!val) return;
    typoPrefs = { ...typoPrefs, width: val };
    applyTypoPrefs(typoPrefs);
  });
  $('fontDecBtn').addEventListener('click', () => {
    typoPrefs = { ...typoPrefs, fontSize: Math.max(14, typoPrefs.fontSize - 1) };
    applyTypoPrefs(typoPrefs);
  });
  $('fontIncBtn').addEventListener('click', () => {
    typoPrefs = { ...typoPrefs, fontSize: Math.min(28, typoPrefs.fontSize + 1) };
    applyTypoPrefs(typoPrefs);
  });

  // Autopilot Página y Flip global 1⇄2
  $('autoPageBtn').addEventListener('click', () => {
    const cfg = contentSession.getConfig();
    if (!cfg.enabled) {
      showPageNotice('Activa 1409 primero desde el botón 1409');
      return;
    }
    if (isAutoPageEnabled()) {
      if (isPageRunActive()) return;
      disableAutoPage();
      syncAutoPageButtonUi();
      showPageNotice('Auto-traducción desactivada');
      return;
    }
    enableAutoPage(contentSession.getConfig);
    syncAutoPageButtonUi();
    void doTranslatePage(contentSession.getConfig(), {
      spans: true,
      finishLabel: '✓ Página traducida · auto activada',
    });
  });

  $('flipAllBtn').addEventListener('click', () => {
    allFacesFlippedBack = !allFacesFlippedBack;
    setAllContainersFace(allFacesFlippedBack ? 'back' : 'front');
    highlightPainter?.scheduleRefresh();
    showPageNotice(allFacesFlippedBack ? 'Traducciones visibles' : 'Originales visibles');
  });

  $('urlViewTabs').addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-url-view]');
    if (!btn || !activeDoc || activeDoc.kind !== 'url') return;
    const nextView = btn.dataset.urlView === 'html' ? 'html' : 'reader';
    if (nextView === activeUrlView) return;
    activeUrlView = nextView;
    renderDocumentIntoStage(activeDoc, { pushHistory: false, preserveScroll: false });
  });

  $<HTMLSelectElement>('zipEntrySelect').addEventListener('change', (e) => {
    const nextPath = (e.target as HTMLSelectElement).value;
    if (!activeDoc || activeDoc.kind !== 'zip') return;
    activeDoc.activeZipEntryPath = nextPath;
    void saveDocumentRecord(activeDoc);
    renderDocumentIntoStage(activeDoc, { pushHistory: false, preserveScroll: false });
  });

  // Enlaces dentro de un artículo abren dentro del mismo lector 1409
  $('readerArticle').addEventListener('click', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) {
      return;
    }
    const target = e.target as HTMLElement | null;
    if (!target || target.closest('.ext-trans-container, .ext-trans-fluid-container, .ext-trans-loading')) {
      return;
    }
    const anchor = target.closest<HTMLAnchorElement>('a[href]');
    if (!anchor) return;
    const rawHref = anchor.getAttribute('href') ?? '';
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:')) return;

    try {
      const resolved = new URL(anchor.href, window.location.href);
      if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
        e.preventDefault();
        showPageNotice('Abriendo enlace en 1409…');
        void openExternalUrl(resolved.href, true);
      }
    } catch {
      // ignore
    }
  });

  // Bandeja unificada inteligente (URL o texto / Markdown)
  const composerInput = $<HTMLTextAreaElement>('composerInput');
  const modeBadge = $('composerModeBadge');
  const submitLabel = $('composerSubmitLabel');

  const syncComposerIntent = (): void => {
    const val = composerInput.value;
    if (!val.trim()) {
      modeBadge.textContent = '';
      modeBadge.classList.add('is-hidden');
      submitLabel.textContent = 'Abrir';
    } else if (isLikelySingleUrlInput(val)) {
      modeBadge.textContent = 'Enlace';
      modeBadge.classList.remove('is-hidden');
      submitLabel.textContent = 'Abrir URL';
    } else if (looksLikeHtmlPaste(val)) {
      modeBadge.textContent = 'HTML';
      modeBadge.classList.remove('is-hidden');
      submitLabel.textContent = 'Leer';
    } else {
      modeBadge.textContent = 'Texto';
      modeBadge.classList.remove('is-hidden');
      submitLabel.textContent = 'Leer';
    }
  };

  composerInput.addEventListener('input', syncComposerIntent);
  composerInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || (!e.shiftKey && isLikelySingleUrlInput(composerInput.value)))) {
      e.preventDefault();
      void openComposerInput(composerInput.value);
    }
  });

  $('composerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    void openComposerInput(composerInput.value);
  });

  $('composerPasteBtn').addEventListener('click', async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) {
        composerInput.value = clip;
        syncComposerIntent();
        if (isLikelySingleUrlInput(clip)) {
          void openExternalUrl(clip.trim());
        }
      }
    } catch {
      composerInput.focus();
    }
  });

  $('copyBookmarkletBtn').addEventListener('click', async () => {
    const baseHref = window.location.origin + window.location.pathname;
    const bookmarklet = `javascript:void(location.href='${baseHref}?url='+encodeURIComponent(location.href))`;
    try {
      await navigator.clipboard.writeText(bookmarklet);
      showPageNotice('✓ Atajo móvil copiado — guárdalo como marcador en Safari');
    } catch {
      prompt('Copia este atajo y guárdalo como marcador en Safari:', bookmarklet);
    }
  });

  const fileInput = $<HTMLInputElement>('fileInput');
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (f) void handleUploadedFile(f);
    fileInput.value = '';
  });

  const dropzone = $('fileDropzone');
  for (const evt of ['dragenter', 'dragover'] as const) {
    window.addEventListener(evt, (e) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      }
    });
  }
  window.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
  window.addEventListener('drop', (e) => {
    dropzone.classList.remove('is-dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      e.preventDefault();
      void handleUploadedFile(file);
    }
  });

  $('loadDemoBtn').addEventListener('click', () => {
    void openComposerInput(DEMO_MARKDOWN, 'Reading Without Borders · Guía 1409');
  });

  let clearLibraryTimer: ReturnType<typeof setTimeout> | undefined;
  const clearLibBtn = $('clearLibraryHomeBtn');
  clearLibBtn.addEventListener('click', () => {
    if (clearLibBtn.dataset.armed !== '1') {
      clearLibBtn.dataset.armed = '1';
      clearLibBtn.textContent = '¿Confirmar?';
      if (clearLibraryTimer !== undefined) clearTimeout(clearLibraryTimer);
      clearLibraryTimer = setTimeout(() => {
        delete clearLibBtn.dataset.armed;
        clearLibBtn.textContent = 'Limpiar';
      }, 3200);
      return;
    }
    if (clearLibraryTimer !== undefined) clearTimeout(clearLibraryTimer);
    delete clearLibBtn.dataset.armed;
    clearLibBtn.textContent = 'Limpiar';
    void Promise.all([clearAllDocuments(), clearAllAnnotations()]).then(refreshHomeLibraryUi);
  });

  // Mensajes desde popup.html / vocabulary.html / options.html
  window.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as { type?: string; height?: number; url?: string } | null;
    if (!data || typeof data !== 'object') return;

    if (data.type === 'tr1409:popup-height' && typeof data.height === 'number') {
      const iframe = $<HTMLIFrameElement>('popupIframe');
      const maxH = Math.round(window.innerHeight * 0.84) - 24;
      const clamped = Math.max(340, Math.min(maxH, data.height));
      iframe.style.height = `${clamped}px`;
    } else if (data.type === 'tr1409:navigate-source' && typeof data.url === 'string') {
      closeAllOverlays();
      void openRouteFromHref(data.url, true);
    }
  });

  // Progreso de scroll, estado del marcador y auto-ocultación inmersiva de barras al leer
  let lastScrollY = window.scrollY;
  const canHideReadingChrome = (): boolean =>
    Boolean(activeDoc) &&
    $('docSearchBar').classList.contains('is-hidden') &&
    $('selectionPill').classList.contains('is-hidden') &&
    $('popupPopover').dataset.open !== 'true' &&
    $('typoPopover').dataset.open !== 'true' &&
    $('sheetPanel').dataset.open !== 'true' &&
    $('noteEditorModal').dataset.open !== 'true';

  window.addEventListener(
    'scroll',
    () => {
      if (!activeDoc) {
        lastScrollY = window.scrollY;
        return;
      }
      const curY = Math.max(0, window.scrollY);
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const progress = maxScroll > 40 ? Math.max(0, Math.min(1, curY / maxScroll)) : 0;
      $('readingProgressBar').style.width = `${Math.round(progress * 100)}%`;
      syncViewportBookmarkButtonState();

      const delta = curY - lastScrollY;
      if (curY < 56 || !canHideReadingChrome()) {
        delete document.body.dataset.chromeHidden;
      } else if (delta > 12 && maxScroll - curY > 48) {
        document.body.dataset.chromeHidden = '1';
      } else if (delta < -10) {
        delete document.body.dataset.chromeHidden;
      }
      lastScrollY = curY;

      if (scrollSaveTimer !== undefined) clearTimeout(scrollSaveTimer);
      const docId = activeDoc.id;
      scrollSaveTimer = setTimeout(() => {
        void updateScrollProgress(docId, progress);
      }, 500);
    },
    { passive: true },
  );

  // Enrutamiento inicial (?url=..., ?doc=..., shared_text) y botón Atrás
  const openRouteFromHref = async (href: string, pushHistory: boolean): Promise<boolean> => {
    try {
      const parsed = new URL(href, window.location.href);
      if (parsed.origin !== window.location.origin) {
        await openExternalUrl(parsed.href, pushHistory);
        return true;
      }
      const qUrl = parsed.searchParams.get('url');
      const qDoc = parsed.searchParams.get('doc');
      const sharedText = parsed.searchParams.get('shared_text');
      const sharedTitle = parsed.searchParams.get('shared_title') ?? undefined;

      if (qUrl) {
        composerInput.value = qUrl;
        syncComposerIntent();
        await openExternalUrl(qUrl, pushHistory);
        return true;
      }
      if (qDoc) {
        const stored = await getDocumentRecord(qDoc);
        if (stored) {
          renderDocumentIntoStage(stored, { pushHistory });
          return true;
        }
      }
      if (sharedText) {
        const urlInShared = /https?:\/\/\S+/i.exec(sharedText)?.[0];
        if (urlInShared && sharedText.trim() === urlInShared) {
          await openExternalUrl(urlInShared, pushHistory);
        } else {
          await openComposerInput(sharedText, sharedTitle);
        }
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  };

  window.addEventListener('popstate', () => {
    void openRouteFromHref(window.location.href, false).then((handled) => {
      if (!handled) showHomeHub(false);
    });
  });

  const handledInitial = await openRouteFromHref(window.location.href, false);
  if (!handledInitial) {
    await refreshHomeLibraryUi();
  }

  setTimeout(ensurePopupLoaded, 500);
}

void boot();
