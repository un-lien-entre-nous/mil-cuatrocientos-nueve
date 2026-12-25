/**
 * paste-parser.ts — Conversor puro de contenido pegado (HTML, Markdown o texto
 * plano) a un `StoredDocumentRecord` listo para guardar y renderizar en el lector.
 */

import { sanitizeHtmlFragment } from './html-sanitizer';
import { createNewDocId, type StoredDocumentRecord } from './library-store';
import {
  finalizeRenderedHtml,
  renderMarkdownDocument,
  renderPlainTextDocument,
} from './markdown-renderer';

const HTML_PASTE_RE = /<(?:article|div|p|h[1-6]|section)[\s>]/i;

const MARKDOWN_SYNTAX_RE = /^(#{1,6}\s|>\s|[-*+]\s|\d+\.\s|```|\|.+\|)/m;
const MARKDOWN_INLINE_RE = /\*\*[^*]+\*\*|\$[^$]+\$/;

export function looksLikeHtmlPaste(raw: string): boolean {
  return HTML_PASTE_RE.test(raw.trim());
}

export interface BuildPastedDocumentOptions {
  customTitle?: string;
  now?: number;
  id?: string;
}

export function buildPastedDocumentRecord(
  rawInput: string,
  options: BuildPastedDocumentOptions = {},
): StoredDocumentRecord {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('El contenido pegado está vacío.');
  }

  const now = options.now ?? Date.now();
  const customTitle = options.customTitle?.trim();

  if (looksLikeHtmlPaste(trimmed)) {
    const cleanHtml = sanitizeHtmlFragment(trimmed);
    const fallbackTitle = customTitle || 'Artículo pegado';
    const rendered = finalizeRenderedHtml(cleanHtml, fallbackTitle);

    return {
      id: options.id ?? createNewDocId('html'),
      kind: 'html',
      title: rendered.title || fallbackTitle,
      subtitle: 'HTML pegado',
      rawContent: trimmed,
      toc: rendered.toc,
      wordCount: rendered.wordCount,
      scrollProgress: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  const hasMarkdownSyntax =
    MARKDOWN_SYNTAX_RE.test(trimmed) || MARKDOWN_INLINE_RE.test(trimmed);
  const firstLine = trimmed
    .split('\n')[0]!
    .replace(/^[#>*-\s]+/, '')
    .trim()
    .slice(0, 80);
  const fallbackTitle = customTitle || firstLine || 'Texto pegado';

  const rendered = hasMarkdownSyntax
    ? renderMarkdownDocument(trimmed, { fallbackTitle })
    : renderPlainTextDocument(trimmed, fallbackTitle);

  return {
    id: options.id ?? createNewDocId('paste'),
    kind: hasMarkdownSyntax ? 'md' : 'txt',
    title: rendered.title || fallbackTitle,
    subtitle: 'Nota local',
    rawContent: trimmed,
    toc: rendered.toc,
    wordCount: rendered.wordCount,
    scrollProgress: 0,
    createdAt: now,
    updatedAt: now,
  };
}
