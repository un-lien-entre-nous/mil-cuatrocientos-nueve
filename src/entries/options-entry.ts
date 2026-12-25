/**
 * options-entry.ts — Monta «Opciones» original de 1409 intacto y conecta el
 * campo opcional de Proxy CORS personalizado + navegación de regreso al lector.
 */

import { getCustomCorsProxy, setCustomCorsProxy } from '../bridge/cors-proxies';
import { installPanelThemeSync } from '../reader/panel-theme';

installPanelThemeSync();

document.addEventListener(
  'click',
  (event) => {
    const target = event.target as Element | null;
    if (!target || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;

    const vocabLink = target.closest<HTMLAnchorElement>('a.vocab-nav-link');
    if (vocabLink) {
      try {
        const topHost = window.top && window.top !== window ? window.top.__tr1409Host : null;
        if (topHost?.openPanel) {
          event.preventDefault();
          topHost.openPanel('vocabulary');
          return;
        }
      } catch {
        // Pestaña suelta
      }
    }

    const pageLink = target.closest<HTMLAnchorElement>('a.page-url');
    if (pageLink && window.parent && window.parent !== window) {
      event.preventDefault();
      window.parent.postMessage({ type: 'tr1409:navigate-source', url: pageLink.href }, '*');
    }
  },
  true,
);

function bindCustomCorsProxyCard(): void {
  const input = document.getElementById('customCorsProxyInput') as HTMLInputElement | null;
  const saveBtn = document.getElementById('saveCorsProxyBtn') as HTMLButtonElement | null;
  const clearBtn = document.getElementById('clearCorsProxyBtn') as HTMLButtonElement | null;
  const msg = document.getElementById('corsProxySavedMsg');
  if (!input || !saveBtn || !clearBtn || !msg) return;

  input.value = getCustomCorsProxy();
  // Las plantillas con `{url}` no son URLs válidas para type="url" y el
  // navegador puede bloquear/estilizar el envío; lo tratamos como texto.
  input.type = 'text';

  saveBtn.addEventListener('click', () => {
    let val = input.value.trim();
    // El campo es type="url": exige esquema y no acepta `{url}` ni `?url=...`
    // como URL válida en algunos navegadores. Aceptamos plantillas sin esquema
    // (ej. `1049.angelfrutaa.workers.dev/?url={url}`) añadiendo https://.
    if (val && !/^[a-z][a-z0-9+.-]*:\/\//i.test(val)) {
      val = `https://${val}`;
    }
    setCustomCorsProxy(val);
    msg.textContent = val
      ? '✓ Proxy personalizado guardado en este navegador.'
      : '✓ Usando cascada automática de proxies gratuitos.';
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    setCustomCorsProxy('');
    msg.textContent = '✓ Restaurada la cascada automática de proxies gratuitos.';
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindCustomCorsProxyCard);
} else {
  bindCustomCorsProxyCard();
}

import '../../vendor/1409/src/entrypoints/options/main';
import '../styles/iframe-mobile-polish.css';
