/**
 * markdown-exporter.ts — Formateador y exportador limpio a Markdown (.md y portapapeles)
 * de subrayados, notas personales, traducciones de 1409 y marcadores de posición.
 */

import {
  HIGHLIGHT_COLORS,
  type BookmarkRecord,
  type HighlightColor,
  type HighlightRecord,
} from './annotations-store';

export interface ExportDocumentMetadata {
  title: string;
  subtitle?: string;
  sourceUrl?: string;
  byline?: string;
  entryKey?: string;
}

const COLOR_BADGES: Record<HighlightColor, string> = {
  amber: 'Ámbar',
  green: 'Salvia',
  blue: 'Cobalto',
  pink: 'Rosa',
};

export function getHighlightColorLabel(color: HighlightColor): string {
  return HIGHLIGHT_COLORS.find((c) => c.id === color)?.label ?? COLOR_BADGES[color];
}

function formatBlockquote(text: string): string {
  return text
    .split('\n')
    .map((line) => (line.trim() ? `> ${line}` : '>'))
    .join('\n');
}

function formatIsoDate(ts: number): string {
  try {
    return new Date(ts).toISOString().slice(0, 10);
  } catch {
    return '';
  }
}

/**
 * Construye un documento Markdown estructurado, limpio y compatible con Obsidian / Notion /
 * cualquier lector Markdown a partir de los subrayados, notas y marcadores del documento.
 */
export function buildAnnotationsMarkdown(opts: {
  doc: ExportDocumentMetadata;
  highlights: Array<{ record: HighlightRecord; liveTranslation?: string }>;
  bookmarks: BookmarkRecord[];
}): string {
  const { doc, highlights, bookmarks } = opts;
  const lines: string[] = [];

  lines.push(`# ${doc.title}`);
  lines.push('');

  const metaItems: string[] = [];
  if (doc.byline) metaItems.push(`- **Autor:** ${doc.byline}`);
  if (doc.sourceUrl) metaItems.push(`- **Fuente:** ${doc.sourceUrl}`);
  else if (doc.subtitle) metaItems.push(`- **Origen:** ${doc.subtitle}`);
  if (doc.entryKey) metaItems.push(`- **Archivo:** \`${doc.entryKey}\``);
  metaItems.push(`- **Exportado desde:** 1409 · Lector (${formatIsoDate(Date.now())})`);
  lines.push(...metaItems);
  lines.push('');

  const notesCount = highlights.filter((h) => h.record.note.trim().length > 0).length;
  lines.push(
    `*Resumen: ${highlights.length} ${highlights.length === 1 ? 'subrayado' : 'subrayados'}` +
      (notesCount > 0 ? ` (${notesCount} con nota)` : '') +
      (bookmarks.length > 0
        ? ` · ${bookmarks.length} ${bookmarks.length === 1 ? 'marcador' : 'marcadores'}`
        : '') +
      `*`,
  );
  lines.push('');

  if (highlights.length > 0) {
    lines.push('---');
    lines.push('');
    lines.push('## Subrayados y notas');
    lines.push('');

    let lastSection = '';
    for (const { record, liveTranslation } of highlights) {
      if (record.sectionTitle && record.sectionTitle !== lastSection) {
        lastSection = record.sectionTitle;
        lines.push(`### ${lastSection}`);
        lines.push('');
      }

      lines.push(formatBlockquote(record.quote));

      const translation = (liveTranslation || record.translatedText || '').trim();
      if (translation && translation.toLowerCase() !== record.quote.trim().toLowerCase()) {
        lines.push('>');
        lines.push(`> *Traducción (1409):* ${translation.replace(/\n+/g, ' ')}`);
      }
      lines.push('');

      if (record.note.trim()) {
        lines.push(`**Nota:** ${record.note.trim()}`);
        lines.push('');
      }

      const tagMeta = [`Color: ${COLOR_BADGES[record.color]}`];
      const dateStr = formatIsoDate(record.createdAt);
      if (dateStr) tagMeta.push(dateStr);
      lines.push(`<sub>${tagMeta.join(' · ')}</sub>`);
      lines.push('');
    }
  }

  if (bookmarks.length > 0) {
    lines.push('---');
    lines.push('');
    lines.push('## Marcadores de posición');
    lines.push('');

    for (const bm of bookmarks) {
      const pct = `${Math.round((bm.scrollProgress || 0) * 100)}%`;
      const sectionPart = bm.sectionTitle ? ` — *${bm.sectionTitle}*` : '';
      const labelPart = bm.label?.trim() ? ` **[${bm.label.trim()}]**` : '';
      lines.push(`- **${pct}**${sectionPart}:${labelPart} «${bm.excerpt}»`);
    }
    lines.push('');
  }

  return `${lines.join('\n').trimEnd()}\n`;
}

export function slugifyFilename(title: string): string {
  const clean = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || 'lectura-1409';
}

export function downloadMarkdownFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.md') ? filename : `${filename}.md`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
