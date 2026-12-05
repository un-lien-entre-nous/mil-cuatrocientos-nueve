/**
 * annotations-store.ts — Almacén persistente en IndexedDB (100% local en navegador,
 * con fallback en memoria para tests o modos restringidos) para subrayados,
 * notas personales y marcadores de posición asociados a cada documento.
 */

export type HighlightColor = 'amber' | 'green' | 'blue' | 'pink';

export const HIGHLIGHT_COLORS: ReadonlyArray<{
  id: HighlightColor;
  label: string;
}> = [
  { id: 'amber', label: 'Ámbar' },
  { id: 'green', label: 'Salvia' },
  { id: 'blue', label: 'Cobalto 1409' },
  { id: 'pink', label: 'Rosa Tecté' },
];

export interface HighlightSegmentAnchor {
  /** Índice del bloque dentro de #readerArticle */
  blockIndex: number;
  /** Offset inicial en espacio de texto original limpio (sin UI de 1409) */
  startOffset: number;
  /** Offset final en espacio de texto original limpio */
  endOffset: number;
  /** Texto original exacto de este segmento */
  quote: string;
  /** Contexto previo (hasta 32 caracteres) para desempate resiliente */
  prefix: string;
  /** Contexto posterior (hasta 32 caracteres) para desempate resiliente */
  suffix: string;
}

export interface HighlightRecord {
  id: string;
  docId: string;
  /** Ruta interna cuando el documento es un paquete .zip multi-archivo; '' en el resto */
  entryKey: string;
  color: HighlightColor;
  /** Texto citado completo (unido por saltos de párrafo si abarca varios bloques) */
  quote: string;
  /** Traducción visible capturada opcionalmente si el pasaje estaba traducido */
  translatedText?: string;
  /** Nota personal del lector (vacía o ausente si es solo subrayado) */
  note: string;
  /** Encabezado de sección más cercano (p. ej. capítulo o h2) */
  sectionTitle?: string;
  /** Segmentos por bloque para soportar selecciones de uno o varios párrafos */
  segments: HighlightSegmentAnchor[];
  createdAt: number;
  updatedAt: number;
}

export interface BookmarkRecord {
  id: string;
  docId: string;
  entryKey: string;
  /** Índice del bloque visible de referencia al guardar el marcador */
  blockIndex: number;
  /** Progreso global 0..1 como respaldo exacto de scroll */
  scrollProgress: number;
  /** Extracto breve del párrafo en esa posición */
  excerpt: string;
  /** Encabezado de sección más cercano */
  sectionTitle?: string;
  /** Etiqueta opcional del lector */
  label?: string;
  createdAt: number;
}

const DB_NAME = 'tr1409_web_annotations_v1';
const HIGHLIGHTS_STORE = 'highlights';
const BOOKMARKS_STORE = 'bookmarks';
const DB_VERSION = 1;
const LAST_COLOR_KEY = '__tr1409_web_hl_color';

const memHighlights = new Map<string, HighlightRecord>();
const memBookmarks = new Map<string, BookmarkRecord>();

function hasIndexedDb(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

function makeId(prefix: 'hl' | 'bm'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createHighlightId(): string {
  return makeId('hl');
}

export function createBookmarkId(): string {
  return makeId('bm');
}

export function readPreferredHighlightColor(): HighlightColor {
  try {
    const saved = localStorage.getItem(LAST_COLOR_KEY);
    if (saved === 'amber' || saved === 'green' || saved === 'blue' || saved === 'pink') {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'amber';
}

export function savePreferredHighlightColor(color: HighlightColor): void {
  try {
    localStorage.setItem(LAST_COLOR_KEY, color);
  } catch {
    // ignore
  }
}

function openAnnotationsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HIGHLIGHTS_STORE)) {
        const hlStore = db.createObjectStore(HIGHLIGHTS_STORE, { keyPath: 'id' });
        hlStore.createIndex('docId', 'docId', { unique: false });
      }
      if (!db.objectStoreNames.contains(BOOKMARKS_STORE)) {
        const bmStore = db.createObjectStore(BOOKMARKS_STORE, { keyPath: 'id' });
        bmStore.createIndex('docId', 'docId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('No se pudo abrir IndexedDB de anotaciones'));
  });
}

export function sortHighlightsInReadingOrder(list: HighlightRecord[]): HighlightRecord[] {
  return [...list].sort((a, b) => {
    if (a.entryKey !== b.entryKey) return a.entryKey.localeCompare(b.entryKey);
    const segA = a.segments[0];
    const segB = b.segments[0];
    if (segA && segB) {
      if (segA.blockIndex !== segB.blockIndex) return segA.blockIndex - segB.blockIndex;
      if (segA.startOffset !== segB.startOffset) return segA.startOffset - segB.startOffset;
    }
    return a.createdAt - b.createdAt;
  });
}

export function sortBookmarksInReadingOrder(list: BookmarkRecord[]): BookmarkRecord[] {
  return [...list].sort((a, b) => {
    if (a.entryKey !== b.entryKey) return a.entryKey.localeCompare(b.entryKey);
    if (a.blockIndex !== b.blockIndex) return a.blockIndex - b.blockIndex;
    if (Math.abs(a.scrollProgress - b.scrollProgress) > 0.001) {
      return a.scrollProgress - b.scrollProgress;
    }
    return a.createdAt - b.createdAt;
  });
}

export async function saveHighlight(record: HighlightRecord): Promise<void> {
  memHighlights.set(record.id, record);
  if (!hasIndexedDb()) return;

  const db = await openAnnotationsDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HIGHLIGHTS_STORE, 'readwrite');
      tx.objectStore(HIGHLIGHTS_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteHighlight(id: string): Promise<void> {
  memHighlights.delete(id);
  if (!hasIndexedDb()) return;

  const db = await openAnnotationsDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HIGHLIGHTS_STORE, 'readwrite');
      tx.objectStore(HIGHLIGHTS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function listHighlightsForDocument(
  docId: string,
  entryKey?: string,
): Promise<HighlightRecord[]> {
  let records: HighlightRecord[];

  if (!hasIndexedDb()) {
    records = Array.from(memHighlights.values()).filter((r) => r.docId === docId);
  } else {
    const db = await openAnnotationsDb();
    try {
      records = await new Promise<HighlightRecord[]>((resolve, reject) => {
        const tx = db.transaction(HIGHLIGHTS_STORE, 'readonly');
        const idx = tx.objectStore(HIGHLIGHTS_STORE).index('docId');
        const req = idx.getAll(IDBKeyRange.only(docId));
        req.onsuccess = () => resolve((req.result as HighlightRecord[]) ?? []);
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  }

  const filtered =
    entryKey !== undefined ? records.filter((r) => (r.entryKey || '') === entryKey) : records;
  return sortHighlightsInReadingOrder(filtered);
}

export async function saveBookmark(record: BookmarkRecord): Promise<void> {
  memBookmarks.set(record.id, record);
  if (!hasIndexedDb()) return;

  const db = await openAnnotationsDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BOOKMARKS_STORE, 'readwrite');
      tx.objectStore(BOOKMARKS_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteBookmark(id: string): Promise<void> {
  memBookmarks.delete(id);
  if (!hasIndexedDb()) return;

  const db = await openAnnotationsDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BOOKMARKS_STORE, 'readwrite');
      tx.objectStore(BOOKMARKS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function listBookmarksForDocument(
  docId: string,
  entryKey?: string,
): Promise<BookmarkRecord[]> {
  let records: BookmarkRecord[];

  if (!hasIndexedDb()) {
    records = Array.from(memBookmarks.values()).filter((r) => r.docId === docId);
  } else {
    const db = await openAnnotationsDb();
    try {
      records = await new Promise<BookmarkRecord[]>((resolve, reject) => {
        const tx = db.transaction(BOOKMARKS_STORE, 'readonly');
        const idx = tx.objectStore(BOOKMARKS_STORE).index('docId');
        const req = idx.getAll(IDBKeyRange.only(docId));
        req.onsuccess = () => resolve((req.result as BookmarkRecord[]) ?? []);
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  }

  const filtered =
    entryKey !== undefined ? records.filter((r) => (r.entryKey || '') === entryKey) : records;
  return sortBookmarksInReadingOrder(filtered);
}

export async function deleteAnnotationsForDocument(docId: string): Promise<void> {
  for (const [k, v] of memHighlights) {
    if (v.docId === docId) memHighlights.delete(k);
  }
  for (const [k, v] of memBookmarks) {
    if (v.docId === docId) memBookmarks.delete(k);
  }
  if (!hasIndexedDb()) return;

  const db = await openAnnotationsDb();
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction([HIGHLIGHTS_STORE, BOOKMARKS_STORE], 'readwrite');
      for (const storeName of [HIGHLIGHTS_STORE, BOOKMARKS_STORE]) {
        const store = tx.objectStore(storeName);
        const idx = store.index('docId');
        const req = idx.openKeyCursor(IDBKeyRange.only(docId));
        req.onsuccess = () => {
          const cursor = req.result;
          if (cursor) {
            store.delete(cursor.primaryKey);
            cursor.continue();
          }
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } finally {
    db.close();
  }
}

export async function clearAllAnnotations(): Promise<void> {
  memHighlights.clear();
  memBookmarks.clear();
  if (!hasIndexedDb()) return;

  const db = await openAnnotationsDb();
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction([HIGHLIGHTS_STORE, BOOKMARKS_STORE], 'readwrite');
      tx.objectStore(HIGHLIGHTS_STORE).clear();
      tx.objectStore(BOOKMARKS_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } finally {
    db.close();
  }
}
