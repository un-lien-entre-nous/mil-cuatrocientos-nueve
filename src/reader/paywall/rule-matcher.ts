/**
 * rule-matcher.ts — Resolución de reglas BPC (dominio, subdominio, grupo y
 * excepciones) y construcción del `RequestProfile` (cabeceras + regexes de
 * bloqueo) para el cargador de URLs del lector web.
 *
 * Carga `bpc-rules.ts` de forma diferida (`import()`) para no engrosar el
 * bundle inicial.
 */

import type { BpcBlockRegex, BpcRule, BpcRuleFields } from './bpc-rules';

export const GOOGLEBOT_UA =
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
export const FACEBOOKBOT_UA =
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
export const BINGBOT_UA =
  'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)';
export const GOOGLE_REFERER = 'https://www.google.com/';
export const GOOGLEBOT_XFF = '66.249.66.1';

export interface RequestProfile {
  /** Cabeceras HTTP sugeridas para la petición (solo efectivas en CORS abierto o proxy propio). */
  headers: Record<string, string>;
  /** Regexes de scripts/overlays de paywall compiladas para post-procesamiento del HTML. */
  blockedRegexes: RegExp[];
  /** Etiqueta breve para mostrar en `via` (ej. "Googlebot", "Google-InspectionTool"). */
  label: string;
}

export interface MatchedBpcRule {
  rule: BpcRule;
  matchedDomain: string;
}

let cachedRulesPromise: Promise<readonly BpcRule[]> | null = null;

/** Carga diferida (y cacheada en memoria) de la tabla de reglas BPC. */
export function loadBpcRules(): Promise<readonly BpcRule[]> {
  if (!cachedRulesPromise) {
    cachedRulesPromise = import('./bpc-rules').then((mod) => mod.BPC_RULES);
  }
  return cachedRulesPromise;
}

function normalizeHostname(rawUrlOrHost: string): string | null {
  const trimmed = rawUrlOrHost.trim();
  if (!trimmed) return null;
  try {
    const parsed = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
      ? new URL(trimmed)
      : new URL(`https://${trimmed}`);
    return parsed.hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    return null;
  }
}

export function domainMatches(hostname: string, domain: string): boolean {
  const host = hostname.toLowerCase();
  const target = domain.toLowerCase().trim();
  if (!target || target.startsWith('###')) return false;
  return host === target || host.endsWith(`.${target}`);
}

function mergeException(base: BpcRule, override: BpcRuleFields): BpcRule {
  return {
    name: base.name,
    domain: base.domain,
    group: base.group,
    useragent: override.useragent ?? base.useragent,
    useragent_custom: override.useragent_custom ?? base.useragent_custom,
    referer: override.referer ?? base.referer,
    referer_custom: override.referer_custom ?? base.referer_custom,
    headers_custom: override.headers_custom
      ? { ...(base.headers_custom ?? {}), ...override.headers_custom }
      : base.headers_custom,
    cs_code: override.cs_code ?? base.cs_code,
    block_regex: override.block_regex ?? base.block_regex,
  };
}

/**
 * Resuelve de forma síncrona la regla efectiva (con `group` y `exception` ya
 * aplicados) para una URL o hostname dado.
 */
export function resolveEffectiveRule(
  rules: readonly BpcRule[],
  rawUrlOrHost: string,
): MatchedBpcRule | null {
  const host = normalizeHostname(rawUrlOrHost);
  if (!host) return null;

  for (const rule of rules) {
    let matchedDomain: string | null = null;

    if (Array.isArray(rule.group) && rule.group.length > 0) {
      for (const candidate of rule.group) {
        if (domainMatches(host, candidate)) {
          matchedDomain = candidate;
          break;
        }
      }
    } else if (domainMatches(host, rule.domain)) {
      matchedDomain = rule.domain;
    }

    if (!matchedDomain) continue;

    // Buscar si el subdominio/dominio tiene una excepción específica
    let effective: BpcRule = rule;
    if (Array.isArray(rule.exception) && rule.exception.length > 0) {
      for (const exc of rule.exception) {
        const excDomains = Array.isArray(exc.domain) ? exc.domain : [exc.domain];
        const hit = excDomains.find((d) => domainMatches(host, d));
        if (hit) {
          effective = mergeException(rule, exc);
          matchedDomain = hit;
          break;
        }
      }
    }

    return { rule: effective, matchedDomain };
  }

  return null;
}

/** Busca de forma asíncrona (lazy-load) la regla BPC aplicable a una URL. */
export async function findRuleForUrl(url: string): Promise<BpcRule | null> {
  const rules = await loadBpcRules();
  return resolveEffectiveRule(rules, url)?.rule ?? null;
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function compileBlockRegex(
  raw: BpcBlockRegex | undefined,
  domain?: string,
): RegExp[] {
  if (!raw) return [];
  try {
    if (typeof raw === 'string') {
      const escapedDomain = domain ? escapeRegExp(domain.replace(/^www\./i, '')) : '[^/]+';
      const pattern = raw.replaceAll('{domain}', escapedDomain);
      return [new RegExp(pattern, 'i')];
    }
    const flags = raw.flags.includes('i') ? raw.flags : `${raw.flags}i`;
    return [new RegExp(raw.source, flags)];
  } catch {
    return [];
  }
}

function buildShortUaLabel(ua: string): string {
  if (/Google-InspectionTool/i.test(ua)) return 'Google-InspectionTool';
  if (/Googlebot/i.test(ua)) return 'Googlebot';
  if (/facebookexternalhit/i.test(ua)) return 'Facebookbot';
  if (/bingbot/i.test(ua)) return 'Bingbot';
  return 'Custom UA';
}

/**
 * Construye el perfil de petición HTTP y las regexes de limpieza DOM a partir
 * de una regla BPC ya resuelta.
 */
export function buildRequestProfile(rule: BpcRule, domain?: string): RequestProfile {
  const headers: Record<string, string> = {};
  const labelParts: string[] = [];

  if (rule.useragent_custom) {
    headers['User-Agent'] = rule.useragent_custom;
    labelParts.push(buildShortUaLabel(rule.useragent_custom));
  } else if (rule.useragent === 'googlebot') {
    headers['User-Agent'] = GOOGLEBOT_UA;
    headers['Referer'] = GOOGLE_REFERER;
    headers['X-Forwarded-For'] = GOOGLEBOT_XFF;
    labelParts.push('Googlebot');
  } else if (rule.useragent === 'facebookbot') {
    headers['User-Agent'] = FACEBOOKBOT_UA;
    labelParts.push('Facebookbot');
  } else if (rule.useragent === 'bingbot') {
    headers['User-Agent'] = BINGBOT_UA;
    labelParts.push('Bingbot');
  }

  if (rule.referer_custom) {
    headers['Referer'] = rule.referer_custom;
    if (labelParts.length === 0) labelParts.push('Referer');
  } else if (rule.referer === 'google') {
    headers['Referer'] = GOOGLE_REFERER;
    if (labelParts.length === 0) labelParts.push('Google Referer');
  }

  if (rule.headers_custom) {
    for (const [k, v] of Object.entries(rule.headers_custom)) {
      if (k && v !== undefined) headers[k] = v;
    }
    if (labelParts.length === 0) labelParts.push('Custom headers');
  }

  const effectiveDomain = domain || (rule.domain.startsWith('###') ? undefined : rule.domain);
  const blockedRegexes = compileBlockRegex(rule.block_regex, effectiveDomain);

  if (labelParts.length === 0) {
    if (rule.cs_code?.length || blockedRegexes.length > 0) {
      labelParts.push('DOM cleanup');
    } else {
      labelParts.push('Rule');
    }
  }

  return {
    headers,
    blockedRegexes,
    label: labelParts.join(' + '),
  };
}
