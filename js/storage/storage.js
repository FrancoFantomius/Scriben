const PREFIX = 'scriben.';

export function read(key, fallback = null) {
  try { const raw = localStorage.getItem(PREFIX + key); return raw == null ? fallback : JSON.parse(raw); }
  catch { return fallback; }
}
export function write(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* quota/private mode */ }
}
export function remove(key) { try { localStorage.removeItem(PREFIX + key); } catch { /* noop */ } }
