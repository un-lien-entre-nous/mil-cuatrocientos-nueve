/**
 * dom-cleanup.ts — Limpieza HTML en cliente equivalente al subconjunto seguro
 * de `contentScript.js` de Bypass Paywalls Clean:
 *  - `cs_code`: `hide_elem` (elimina nodos que coinciden) y `cond` + `rm_attrib`
 *    (elimina atributos de bloqueo/gate).
 *  - `block_regex`: elimina etiquetas `<script>`, `<link>` e `<iframe>` cuyas
 *    URLs coinciden con los scripts de paywall bloqueados, además de nodos de
 *    overlay claramente marcados.
 */

import type { BpcRule } from './bpc-rules';
import { compileBlockRegex } from './rule-matcher';

const PROTECTED_TAGS = new Set(['HTML', 'HEAD', 'BODY', 'MAIN', 'ARTICLE']);

function safeQueryAll(root: ParentNode, selector: string): Element[] {
  try {
    return Array.from(root.querySelectorAll(selector));
  } catch {
    return [];
  }
}

function getHostname(pageUrl: string): string | undefined {
  try {
    return new URL(pageUrl).hostname.replace(/^www\./i, '');
  } catch {
    return undefined;
  }
}

function resolveForMatch(rawRef: string, pageUrl: string): string {
  const trimmed = rawRef.trim();
  if (!trimmed) return '';
  try {
    return new URL(trimmed, pageUrl).href;
  } catch {
    return trimmed;
  }
}

function matchesAnyRegex(value: string, regexes: readonly RegExp[]): boolean {
  if (!value) return false;
  for (const re of regexes) {
    re.lastIndex = 0;
    if (re.test(value)) return true;
  }
  return false;
}

/**
 * Aplica las heurísticas DOM de una regla BPC sobre HTML crudo antes de
 * pasarlo a `extractArticleFromHtml`. Preserva `<head>` y sus `<meta>`
 * (título, autor, `og:site_name`).
 */
export function applyBpcDomCleanup(
  html: string,
  rule: BpcRule,
  pageUrl: string,
): string {
  if (!html || !rule) return html;

  const hasCsCode = Array.isArray(rule.cs_code) && rule.cs_code.length > 0;
  const host = getHostname(pageUrl);
  const blockedRegexes = compileBlockRegex(rule.block_regex, host);

  if (!hasCsCode && blockedRegexes.length === 0) {
    return html;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  // 1. Aplicar reglas `cs_code` (hide_elem, cond + rm_attrib)
  if (hasCsCode && rule.cs_code) {
    for (const item of rule.cs_code) {
      if (item.hide_elem) {
        for (const el of safeQueryAll(doc, item.hide_elem)) {
          if (!PROTECTED_TAGS.has(el.tagName)) {
            el.remove();
          }
        }
      }
      if (item.cond && item.rm_attrib) {
        for (const el of safeQueryAll(doc, item.cond)) {
          el.removeAttribute(item.rm_attrib);
        }
      }
    }
  }

  // 2. Aplicar heurísticas `block_regex` sobre recursos y posibles overlays
  if (blockedRegexes.length > 0) {
    for (const el of safeQueryAll(doc, 'script[src], iframe[src], link[href]')) {
      const attrName = el.tagName === 'LINK' ? 'href' : 'src';
      const rawVal = el.getAttribute(attrName) ?? '';
      const resolved = resolveForMatch(rawVal, pageUrl);
      if (matchesAnyRegex(rawVal, blockedRegexes) || matchesAnyRegex(resolved, blockedRegexes)) {
        el.remove();
      }
    }

    for (const el of safeQueryAll(doc, '[data-src], [data-paywall-src], [data-module]')) {
      const candidates = [
        el.getAttribute('data-src') ?? '',
        el.getAttribute('data-paywall-src') ?? '',
        el.getAttribute('data-module') ?? '',
      ];
      if (candidates.some((c) => matchesAnyRegex(resolveForMatch(c, pageUrl), blockedRegexes))) {
        if (!PROTECTED_TAGS.has(el.tagName)) {
          el.remove();
        }
      }
    }
  }

  return `<!doctype html>\n${doc.documentElement.outerHTML}`;
}
