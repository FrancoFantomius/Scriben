import { read, write, remove } from '../storage/storage.js';

/** Persists document metadata (title, mode) locally. */
export class LocalStore {
  #key = 'documents';
  list() { return read(this.#key, []); }
  upsert(doc) {
    const docs = this.list().filter(d => d.id !== doc.id);
    docs.unshift({ ...doc, updatedAt: Date.now() });
    write(this.#key, docs.slice(0, 50));
    return docs;
  }
  remove(id) { write(this.#key, this.list().filter(d => d.id !== id)); }
}

export class DocumentService {
  constructor(store = new LocalStore()) { this.store = store; }
  recordOpened(name, mode) {
    return this.store.upsert({ id: crypto.randomUUID?.() ?? `${Date.now()}`, name, mode, source: 'local' });
  }
  list() { return this.store.list(); }
  download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  static filenameFor(title) {
    const clean = (title || 'Untitled document').trim().replace(/[\\/:*?"<>|]/g, '').slice(0, 80) || 'Untitled document';
    return `${clean}.docx`;
  }
}
