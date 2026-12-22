#!/usr/bin/env node
/**
 * build-bpc-rules.mjs — Genera `src/reader/paywall/bpc-rules.ts` a partir de
 * `sites.js` de Bypass Paywalls Clean (v4.4.6.6+).
 *
 * Uso:
 *   node scripts/build-bpc-rules.mjs /ruta/a/bypass-paywalls-chrome-clean-master/sites.js
 *
 * Solo conserva reglas que aporten valor sin cookies en un cliente estático:
 * useragent, useragent_custom, referer, referer_custom, headers_custom,
 * cs_code y block_regex (más group/exception asociados).
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_OUT_PATH = path.resolve(__dirname, '../src/reader/paywall/bpc-rules.ts');

const USABLE_FIELDS = [
  'useragent',
  'useragent_custom',
  'referer',
  'referer_custom',
  'headers_custom',
  'cs_code',
  'block_regex',
];

function isRegExpLike(val) {
  return (
    val !== null &&
    typeof val === 'object' &&
    typeof val.source === 'string' &&
    typeof val.flags === 'string'
  );
}

function serializeBlockRegex(raw) {
  if (!raw) return undefined;
  if (isRegExpLike(raw)) {
    return { source: raw.source, flags: raw.flags };
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim();
  }
  return undefined;
}

function serializeCsCode(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const cleaned = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const entry = {};
    if (typeof item.hide_elem === 'string' && item.hide_elem.trim()) {
      entry.hide_elem = item.hide_elem.trim();
    }
    if (typeof item.cond === 'string' && item.cond.trim()) {
      entry.cond = item.cond.trim();
    }
    if (typeof item.rm_attrib === 'string' && item.rm_attrib.trim()) {
      entry.rm_attrib = item.rm_attrib.trim();
    }
    if (Object.keys(entry).length > 0) {
      cleaned.push(entry);
    }
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function pickUsableFields(obj) {
  const out = {};
  if (typeof obj.useragent === 'string' && obj.useragent.trim()) {
    out.useragent = obj.useragent.trim();
  }
  if (typeof obj.useragent_custom === 'string' && obj.useragent_custom.trim()) {
    out.useragent_custom = obj.useragent_custom.trim();
  }
  if (typeof obj.referer === 'string' && obj.referer.trim()) {
    out.referer = obj.referer.trim();
  }
  if (typeof obj.referer_custom === 'string' && obj.referer_custom.trim()) {
    out.referer_custom = obj.referer_custom.trim();
  }
  if (obj.headers_custom && typeof obj.headers_custom === 'object' && !Array.isArray(obj.headers_custom)) {
    const entries = Object.entries(obj.headers_custom).filter(
      ([k, v]) => typeof k === 'string' && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'),
    );
    if (entries.length > 0) {
      out.headers_custom = Object.fromEntries(entries.map(([k, v]) => [k, String(v)]));
    }
  }
  const csCode = serializeCsCode(obj.cs_code);
  if (csCode) out.cs_code = csCode;
  const blockRegex = serializeBlockRegex(obj.block_regex);
  if (blockRegex !== undefined) out.block_regex = blockRegex;
  return out;
}

function hasAnyUsableField(obj) {
  return USABLE_FIELDS.some((f) => obj[f] !== undefined);
}

function loadDefaultSites(sitesJsPath) {
  const code = fs.readFileSync(sitesJsPath, 'utf8');
  const extStub = {
    runtime: { getManifest: () => ({ version: '4.4.6.6' }) },
    storage: { local: { get: () => {} } },
  };
  const ctx = {
    chrome: extStub,
    browser: extStub,
    ext_api: extStub,
    console,
    navigator: { userAgent: '' },
  };
  vm.createContext(ctx);
  vm.runInContext(
    `${code}\nthis.__defaultSites = typeof defaultSites !== "undefined" ? defaultSites : null;`,
    ctx,
    { timeout: 5000 },
  );
  if (!ctx.__defaultSites || typeof ctx.__defaultSites !== 'object') {
    throw new Error('No se encontró `defaultSites` en el archivo sites.js proporcionado.');
  }
  return ctx.__defaultSites;
}

function main() {
  const sitesJsPath = process.argv[2];
  const outPath = process.argv[3] ? path.resolve(process.argv[3]) : DEFAULT_OUT_PATH;

  if (!sitesJsPath) {
    console.error('Uso: node scripts/build-bpc-rules.mjs <ruta-a-sites.js> [salida.ts]');
    process.exit(1);
  }

  const resolvedInput = path.resolve(sitesJsPath);
  if (!fs.existsSync(resolvedInput)) {
    console.error(`Archivo no encontrado: ${resolvedInput}`);
    process.exit(1);
  }

  const defaultSites = loadDefaultSites(resolvedInput);
  const rules = [];
  let expandedDomains = 0;

  for (const [name, raw] of Object.entries(defaultSites)) {
    if (!raw || typeof raw !== 'object' || typeof raw.domain !== 'string') continue;

    const usable = pickUsableFields(raw);

    // Extraer excepciones que tengan dominio y algún campo utilizable
    const exceptions = [];
    if (Array.isArray(raw.exception)) {
      for (const exc of raw.exception) {
        if (!exc || typeof exc !== 'object' || !exc.domain) continue;
        const excUsable = pickUsableFields(exc);
        if (hasAnyUsableField(excUsable) || hasAnyUsableField(usable)) {
          const dom = Array.isArray(exc.domain)
            ? exc.domain.filter((d) => typeof d === 'string' && d.trim()).map((d) => d.trim())
            : typeof exc.domain === 'string' && exc.domain.trim()
              ? exc.domain.trim()
              : null;
          if (!dom || (Array.isArray(dom) && dom.length === 0)) continue;
          exceptions.push({ domain: dom, ...excUsable });
        }
      }
    }

    if (!hasAnyUsableField(usable) && exceptions.every((e) => !hasAnyUsableField(e))) {
      continue;
    }

    const rule = {
      name,
      domain: raw.domain.trim(),
    };

    if (Array.isArray(raw.group) && raw.group.length > 0) {
      const group = raw.group.filter((d) => typeof d === 'string' && d.trim()).map((d) => d.trim());
      if (group.length > 0) {
        rule.group = group;
        expandedDomains += group.length;
      }
    } else if (!rule.domain.startsWith('###')) {
      expandedDomains += 1;
    }

    Object.assign(rule, usable);
    if (exceptions.length > 0) {
      rule.exception = exceptions;
    }
    rules.push(rule);
  }

  const header = `/* eslint-disable */
/**
 * bpc-rules.ts — Subconjunto compacto de reglas sin cookies extraído de
 * Bypass Paywalls Clean (sites.js).
 *
 * ARCHIVO GENERADO AUTOMÁTICAMENTE por \`scripts/build-bpc-rules.mjs\`.
 * No editar a mano; volver a ejecutar el script para actualizar reglas.
 *
 * Reglas incluidas: ${rules.length} (dominios cubiertos: ${expandedDomains}).
 */

export type BpcBlockRegex = string | { source: string; flags: string };

export interface BpcCsCodeItem {
  hide_elem?: string;
  cond?: string;
  rm_attrib?: string;
}

export interface BpcRuleFields {
  useragent?: string;
  useragent_custom?: string;
  referer?: string;
  referer_custom?: string;
  headers_custom?: Record<string, string>;
  cs_code?: BpcCsCodeItem[];
  block_regex?: BpcBlockRegex;
}

export interface BpcException extends BpcRuleFields {
  domain: string | string[];
}

export interface BpcRule extends BpcRuleFields {
  name: string;
  domain: string;
  group?: string[];
  exception?: BpcException[];
}

export const BPC_RULES: readonly BpcRule[] = ${JSON.stringify(rules, null, 2)};
`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, header, 'utf8');
  console.log(`Generado ${outPath}: ${rules.length} reglas (${expandedDomains} dominios cubiertos).`);
}

main();
