import { read, write } from '../storage/storage.js';

const DEFAULTS = {
  mode: 'editing', // 'editing' | 'suggesting' | 'viewing'
  zoom: 100,
  author: { name: 'Scriben user', email: '' },
  autosave: true,
};

export class EditorSettings {
  constructor() { this.data = { ...DEFAULTS, ...read('settings', {}) }; }
  get(key) { return this.data[key]; }
  set(key, value) { this.data[key] = value; write('settings', this.data); }
  getAll() { return { ...this.data }; }
}
export const settings = new EditorSettings();
