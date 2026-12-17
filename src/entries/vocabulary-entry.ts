/**
 * vocabulary-entry.ts — Monta «Mi vocabulario» original de 1409 intacto y
 * permite abrir enlaces de origen directamente dentro del lector web.
 */

import { installPanelThemeSync } from '../reader/panel-theme';

installPanelThemeSync();

document.addEventListener(
  'click',
  (event) => {
    const proxyBtn = (event.target as Element | null)?.closest<HTMLButtonElement>('button[data-proxy-click]');
    if (proxyBtn) {
      const targetId = proxyBtn.dataset.proxyClick;
      const realBtn = targetId ? (document.getElementById(targetId) as HTMLButtonElement | null) : null;
      if (realBtn && !realBtn.disabled) realBtn.click();
      return;
    }

    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a.source-link');
    if (!link) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    if (window.parent && window.parent !== window) {
      event.preventDefault();
      window.parent.postMessage({ type: 'tr1409:navigate-source', url: link.href }, '*');
    }
  },
  true,
);

function syncEmbeddedExportDisabledState(): void {
  const sync = (): void => {
    for (const btn of document.querySelectorAll<HTMLButtonElement>('button[data-proxy-click]')) {
      const real = document.getElementById(btn.dataset.proxyClick || '') as HTMLButtonElement | null;
      if (real) btn.disabled = real.disabled;
    }
  };
  const mo = new MutationObserver(sync);
  const attach = (): void => {
    for (const id of ['exportTxt', 'exportMd']) {
      const el = document.getElementById(id);
      if (el) mo.observe(el, { attributes: true, attributeFilter: ['disabled'] });
    }
    sync();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach);
  else attach();
}

syncEmbeddedExportDisabledState();

import '../../vendor/1409/src/entrypoints/vocabulary/main';
import '../styles/iframe-mobile-polish.css';
