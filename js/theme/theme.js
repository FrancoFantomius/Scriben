// Shared with templates.html, which uses the same `scriben-theme` key.
export class ThemeManager {
  #mode = localStorage.getItem('scriben-theme') || 'auto';
  get mode() { return this.#mode; }
  resolve() {
    if (this.#mode === 'light' || this.#mode === 'dark') return this.#mode;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  apply() { document.documentElement.setAttribute('data-theme', this.resolve()); }
  toggle() {
    const next = this.resolve() === 'dark' ? 'light' : 'dark';
    this.#mode = next;
    localStorage.setItem('scriben-theme', next);
    this.apply();
    return next;
  }
}
export const theme = new ThemeManager();
