/**
 * panel-theme.ts — Sincroniza el tema activo del lector (Claro · Sepia · Noche)
 * y el modo embebido en popup.html, vocabulary.html y options.html sin parpadeo.
 */

const TYPO_PREFS_KEY = '__tr1409_web_typo_v1';

export type PanelTheme = 'light' | 'sepia' | 'dark';

function readStoredTheme(): PanelTheme {
  try {
    const raw = localStorage.getItem(TYPO_PREFS_KEY);
    if (!raw) return 'light';
    const parsed = JSON.parse(raw) as { theme?: string };
    if (parsed.theme === 'sepia' || parsed.theme === 'dark') return parsed.theme;
  } catch {
    // ignore
  }
  return 'light';
}

export function applyPanelTheme(theme: PanelTheme): void {
  document.documentElement.dataset.readerTheme = theme;
}

export function installPanelThemeSync(): void {
  const root = document.documentElement;
  if (window.parent && window.parent !== window) {
    root.dataset.embedded = '1';
  }
  applyPanelTheme(readStoredTheme());

  window.addEventListener('storage', (e) => {
    if (e.key === TYPO_PREFS_KEY) {
      applyPanelTheme(readStoredTheme());
    }
  });

  window.addEventListener('message', (e: MessageEvent) => {
    const data = e.data as { type?: string; theme?: string } | null;
    if (data?.type === 'tr1409:theme') {
      const t: PanelTheme =
        data.theme === 'sepia' || data.theme === 'dark' ? data.theme : 'light';
      applyPanelTheme(t);
    }
  });
}
