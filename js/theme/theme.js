// Shared with templates.html, which uses the same `scriben-theme` key
// ('auto' is treated as 'system' for backwards compatibility).
const MODES = ['system', 'light', 'dark'];

const MODE_UI = {
  system: { icon: 'devices', label: 'Theme: System' },
  light: { icon: 'light_mode', label: 'Theme: Light' },
  dark: { icon: 'dark_mode', label: 'Theme: Dark' },
};

export class ThemeManager {
  #mode = 'system';
  #media = null;

  constructor() {
    const stored = localStorage.getItem('scriben-theme');
    this.#mode = stored === 'auto' ? 'system' : MODES.includes(stored) ? stored : 'system';
    this.#media = window.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
    this.#media?.addEventListener?.('change', () => {
      if (this.#mode === 'system') this.apply();
    });
  }

  get mode() { return this.#mode; }
  resolve() {
    if (this.#mode === 'light' || this.#mode === 'dark') return this.#mode;
    return this.#media?.matches ? 'dark' : 'light';
  }

  set(mode) {
    if (!MODES.includes(mode)) return this.#mode;
    this.#mode = mode;
    localStorage.setItem('scriben-theme', mode);
    this.apply();
    return this.#mode;
  }

  /** Cycle System -> Light -> Dark -> System. */
  cycle() {
    return this.set(MODES[(MODES.indexOf(this.#mode) + 1) % MODES.length]);
  }

  /** Backwards-compatible alias: previously toggled light <-> dark. */
  toggle() { return this.cycle(); }

  apply() {
    const resolved = this.resolve();
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.dataset.themeMode = this.#mode;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = resolved === 'dark' ? '#9ED1FA' : '#42A5F5';
    const btn = document.getElementById('theme-btn');
    if (btn) {
      btn.icon = MODE_UI[this.#mode].icon;
      btn.setAttribute('aria-label', MODE_UI[this.#mode].label);
      btn.title = MODE_UI[this.#mode].label;
    }
    return resolved;
  }
}
export const theme = new ThemeManager();
