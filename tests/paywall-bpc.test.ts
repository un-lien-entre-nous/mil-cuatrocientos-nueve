import { describe, expect, it } from 'vitest';
import {
  CUSTOM_CORS_PROXY_KEY,
  FORWARD_HEADERS_HEADER,
  getHtmlPageHops,
} from '../src/bridge/cors-proxies';
import { BPC_RULES, type BpcRule } from '../src/reader/paywall/bpc-rules';
import { applyBpcDomCleanup } from '../src/reader/paywall/dom-cleanup';
import {
  FACEBOOKBOT_UA,
  GOOGLEBOT_UA,
  GOOGLEBOT_XFF,
  GOOGLE_REFERER,
  buildRequestProfile,
  findRuleForUrl,
  resolveEffectiveRule,
} from '../src/reader/paywall/rule-matcher';

describe('paywall-bpc: rule-matcher y snapshot de bpc-rules.ts', () => {
  it('resuelve dominio directo, subdominio, grupo y excepciones', () => {
    const sampleRules: BpcRule[] = [
      {
        name: 'Direct Site',
        domain: 'example.com',
        useragent: 'googlebot',
      },
      {
        name: 'Group Media',
        domain: '###_test_group',
        group: ['alpha.org', 'beta.org', 'gamma.org'],
        referer: 'google',
        exception: [
          {
            domain: ['beta.org', 'delta.org'],
            useragent: 'facebookbot',
          },
        ],
      },
    ];

    expect(resolveEffectiveRule(sampleRules, 'https://example.com/a')?.rule.name).toBe(
      'Direct Site',
    );
    expect(resolveEffectiveRule(sampleRules, 'https://news.example.com/a')?.rule.name).toBe(
      'Direct Site',
    );
    expect(resolveEffectiveRule(sampleRules, 'https://notexample.com/a')).toBeNull();

    const alphaMatch = resolveEffectiveRule(sampleRules, 'https://alpha.org/story');
    expect(alphaMatch?.rule.referer).toBe('google');
    expect(alphaMatch?.rule.useragent).toBeUndefined();

    // Excepción en array de dominios sobrescribe/añade campos sobre la regla base
    const betaMatch = resolveEffectiveRule(sampleRules, 'https://sub.beta.org/story');
    expect(betaMatch?.rule.useragent).toBe('facebookbot');
    expect(betaMatch?.rule.referer).toBe('google');
  });

  it('construye RequestProfile correcto para googlebot, facebookbot, UA/referer/headers custom', () => {
    const gbot = buildRequestProfile({
      name: 'G',
      domain: 'g.com',
      useragent: 'googlebot',
    });
    expect(gbot.headers['User-Agent']).toBe(GOOGLEBOT_UA);
    expect(gbot.headers['Referer']).toBe(GOOGLE_REFERER);
    expect(gbot.headers['X-Forwarded-For']).toBe(GOOGLEBOT_XFF);
    expect(gbot.label).toBe('Googlebot');

    const fbot = buildRequestProfile({
      name: 'F',
      domain: 'f.com',
      useragent: 'facebookbot',
    });
    expect(fbot.headers['User-Agent']).toBe(FACEBOOKBOT_UA);
    expect(fbot.label).toBe('Facebookbot');

    const custom = buildRequestProfile({
      name: 'C',
      domain: 'c.com',
      useragent_custom: 'Mozilla/5.0 (compatible; Google-InspectionTool/1.0)',
      referer_custom: 'https://www.drudgereport.com/',
      headers_custom: { ismobileapp: 'true', platform: 'app' },
      block_regex: 'temptation\\.{domain}\\/',
    });
    expect(custom.headers['User-Agent']).toBe(
      'Mozilla/5.0 (compatible; Google-InspectionTool/1.0)',
    );
    expect(custom.headers['Referer']).toBe('https://www.drudgereport.com/');
    expect(custom.headers['ismobileapp']).toBe('true');
    expect(custom.headers['platform']).toBe('app');
    expect(custom.blockedRegexes).toHaveLength(1);
    expect(custom.blockedRegexes[0]!.test('https://cdn.example/temptation.c.com/gate.js')).toBe(
      true,
    );
  });

  it('sanidad del snapshot generado desde BPC v4.4.6.6', async () => {
    expect(BPC_RULES.length).toBeGreaterThan(300);

    const nyt = await findRuleForUrl('https://www.nytimes.com/2026/01/01/world/story.html');
    expect(nyt).not.toBeNull();
    expect(nyt?.useragent_custom).toBe('Mozilla/5.0 (compatible; Google-InspectionTool/1.0)');

    const wsj = await findRuleForUrl('https://www.wsj.com/articles/test');
    expect(wsj).not.toBeNull();
    expect(wsj?.referer_custom).toBe('https://www.drudgereport.com/');

    const wapo = await findRuleForUrl('https://www.washingtonpost.com/politics/test');
    expect(wapo).not.toBeNull();
    expect(wapo?.useragent).toBe('googlebot');

    const ft = await findRuleForUrl('https://www.ft.com/content/abc');
    expect(ft).not.toBeNull();
    expect(ft?.referer).toBe('google');

    // Miembro de grupo Vox Media
    const verge = await findRuleForUrl('https://www.theverge.com/2026/test');
    expect(verge).not.toBeNull();
    expect(verge?.domain).toBe('###_usa_vox_media');
    expect(verge?.block_regex).toBeDefined();
  });
});

describe('paywall-bpc: dom-cleanup', () => {
  it('aplica cs_code (hide_elem y cond+rm_attrib) y block_regex preservando meta tags y <article>', () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Sample</title>
          <meta property="og:title" content="Cleaned Title">
          <script src="https://cdn.zephr.com/zephr-browser/1.0/zephr-browser.umd.js"></script>
          <script src="https://example.org/app.js"></script>
        </head>
        <body>
          <div id="modal-register-popup">Sign up now</div>
          <div class="gating-banner">Subscribe</div>
          <article data-gated="true">
            <h1>Cleaned Title</h1>
            <p>Full article body stays intact.</p>
          </article>
        </body>
      </html>
    `;

    const rule: BpcRule = {
      name: 'Fixture',
      domain: 'example.org',
      cs_code: [
        { hide_elem: 'div#modal-register-popup, div.gating-banner' },
        { cond: 'article[data-gated]', rm_attrib: 'data-gated' },
      ],
      block_regex: { source: '\\.zephr\\.com\\/zephr-browser\\/', flags: '' },
    };

    const cleaned = applyBpcDomCleanup(html, rule, 'https://example.org/story');
    expect(cleaned).toContain('meta property="og:title" content="Cleaned Title"');
    expect(cleaned).toContain('Full article body stays intact.');
    expect(cleaned).toContain('https://example.org/app.js');
    expect(cleaned).not.toContain('modal-register-popup');
    expect(cleaned).not.toContain('gating-banner');
    expect(cleaned).not.toContain('data-gated');
    expect(cleaned).not.toContain('zephr-browser');
  });
});

describe('cors-proxies: filtrado de soporte de cabeceras', () => {
  it('omite proxies públicos cuando requireHeaders es true y habilita Proxy propio con X-1409-Forward-Headers', () => {
    localStorage.removeItem(CUSTOM_CORS_PROXY_KEY);
    expect(getHtmlPageHops({ requireHeaders: true })).toHaveLength(0);

    localStorage.setItem(CUSTOM_CORS_PROXY_KEY, 'https://worker.example.dev/?url={url}');
    const headerHops = getHtmlPageHops({ requireHeaders: true });
    expect(headerHops).toHaveLength(1);
    expect(headerHops[0]!.name).toBe('Proxy propio');

    const init = headerHops[0]!.buildRequestInit?.('https://nytimes.com/test', {
      'User-Agent': 'Mozilla/5.0 (compatible; Google-InspectionTool/1.0)',
    });
    const headers = init?.headers as Record<string, string>;
    expect(headers[FORWARD_HEADERS_HEADER]).toContain('Google-InspectionTool');

    localStorage.removeItem(CUSTOM_CORS_PROXY_KEY);
  });
});
