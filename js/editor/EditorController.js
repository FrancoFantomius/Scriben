import { SuperDoc, BlankDOCX } from 'superdoc';
import { editorDefaults } from './EditorSettings.js';
import { settings } from '../settings/settings.js';
import { DocumentService } from '../documents/DocumentService.js';
import {
  getDocument,
  saveDocument,
  fetchDocumentContentFromCloud,
  setActiveDocId,
} from '../sync.js';

/**
 * Owns the SuperDoc v2 instance and the document's identity in the
 * templates.html flow: `editor.html?id=<docId>` loads the PouchDB record
 * (a base64 DOCX saved by a previous edit, or the HTML of a template),
 * and Save/autosave writes the exported DOCX back to the same record.
 * Formatting is left to the built-in toolbar.
 */
export class EditorController {
  #superDoc = null;
  #ready = false;
  #docId = null;
  #title = 'Untitled document';
  #saving = false;
  #saveTimer = null;
  #onStatus = () => {};
  #onWordCount = () => {};
  #service = new DocumentService();
  #fontOptions = [];

  constructor({ onStatus, onWordCount, fontOptions } = {}) {
    this.#onStatus = onStatus ?? this.#onStatus;
    this.#onWordCount = onWordCount ?? this.#onWordCount;
    this.#fontOptions = fontOptions ?? [];
    this.#docId = new URLSearchParams(window.location.search).get('id') || null;
  }

  get ready() { return this.#ready; }
  get mode() { return settings.get('mode'); }
  get docId() { return this.#docId; }
  get title() { return this.#title; }

  async mount() {
    if (this.#superDoc) return this.#superDoc;
    this.#status(this.#docId ? 'Loading document…' : 'Loading…');
    if (this.#docId) {
      setActiveDocId(this.#docId);
      const doc = await this.#loadRecord(this.#docId);
      if (doc?.docx) {
        this.#title = doc.title || 'Untitled document';
        this.#superDoc = this.#create(base64ToBlob(doc.docx), this.#title);
      } else if (doc && Array.isArray(doc.content) && doc.content.length) {
        this.#title = doc.title || 'Untitled document';
        this.#superDoc = this.#create(BlankDOCX, this.#title, doc.content.join('\n'));
      } else {
        this.#superDoc = this.#create(BlankDOCX, 'Untitled document');
      }
    } else {
      this.#superDoc = this.#create(BlankDOCX, 'Untitled document');
    }
    return this.#superDoc;
  }

  async #loadRecord(id) {
    try { return await getDocument(id); }
    catch (e) {
      if (e?.status === 404) return null;
      try { return await fetchDocumentContentFromCloud(id); } catch { return null; }
    }
  }

  #create(source, title, htmlContent) {
    this.#ready = false;
    this.#title = title;
    const toolbar = { ...editorDefaults.ui.toolbar };
    if (this.#fontOptions.length) toolbar.fontOptions = this.#fontOptions;
    const instance = new SuperDoc({
      selector: '#editor',
      document: source,
      documentMode: settings.get('mode'),
      user: settings.get('author'),
      ...editorDefaults,
      ui: { ...editorDefaults.ui, toolbar },
      onReady: async () => {
        this.#ready = true;
        this.#status(`Opened ${this.#title}`);
        if (htmlContent) {
          try {
            await instance.activeEditor?.doc?.insert({ value: htmlContent, type: 'html' });
          } catch { /* keep the blank document if the template HTML cannot be inserted */ }
          this.#refreshWordCount();
          this.#scheduleSave();
        } else {
          this.#refreshWordCount();
        }
        instance.on?.('documentChange', () => {
          this.#refreshWordCount();
          this.#scheduleSave();
        });
      },
    });
    this.#superDoc = instance;
    const titleField = globalThis.document.getElementById('doc-title');
    if (titleField) titleField.value = this.#title;
    return instance;
  }

  async #refreshWordCount() {
    try {
      const doc = this.#superDoc?.activeEditor?.doc;
      const text = doc ? await doc.extract() : null;
      const words = text ? String(text).trim().split(/\s+/).filter(Boolean).length : 0;
      this.#onWordCount(words);
    } catch { /* doc API not yet available */ }
  }

  async openFile(file) {
    if (!file) return;
    this.#status(`Opening ${file.name}…`);
    try {
      this.#superDoc?.destroy?.();
      this.#superDoc = this.#create(file, file.name.replace(/\.docx$/i, ''));
      this.#scheduleSave();
    } catch (e) {
      this.#status(`Could not open document: ${e.message}`);
    }
  }

  /** Create a new record in the templates.html flow and open it. */
  async newDocument() {
    try {
      const id = `doc_${crypto.randomUUID()}`;
      const now = Date.now();
      await saveDocument(id, {
        title: 'Untitled document', content: [], offlineUse: true,
        createdAt: now, updatedAt: now,
      });
      window.location.href = `./editor.html?id=${id}`;
    } catch (e) {
      this.#status(`Could not create document: ${e.message}`);
    }
  }

  /** Persist the current DOCX export to the PouchDB record (Save / autosave). */
  async save() {
    if (!this.#ready || !this.#superDoc) return;
    if (!this.#docId) { await this.newDocument(); return; }
    if (this.#saving) return;
    this.#saving = true;
    try {
      const blob = await this.#superDoc.export({ exportType: 'docx', triggerDownload: false });
      const title = document.getElementById('doc-title')?.value?.trim() || this.#title;
      this.#title = title;
      await saveDocument(this.#docId, {
        title, content: [], docx: await blobToBase64(blob), updatedAt: Date.now(),
      });
      this.#status('Saved');
    } catch (e) {
      this.#status(`Save failed: ${e.message}`);
    } finally {
      this.#saving = false;
    }
  }

  #scheduleSave() {
    clearTimeout(this.#saveTimer);
    this.#saveTimer = setTimeout(() => this.save(), 1500);
  }

  rename(title) {
    if (!title) return;
    this.#title = title;
    settings.set('title', title);
    if (this.#docId) {
      saveDocument(this.#docId, { title, updatedAt: Date.now() }).catch(() => {});
    }
  }

  async exportDocx() {
    if (!this.#superDoc) return;
    this.#status('Exporting .docx…');
    try {
      const blob = await this.#superDoc.export({ exportType: 'docx', triggerDownload: false });
      const title = document.getElementById('doc-title')?.value || this.#title;
      this.#service.download(blob, DocumentService.filenameFor(title));
      this.#status('Exported .docx');
    } catch (e) {
      this.#status(`Export failed: ${e.message}`);
    }
  }

  setMode(mode) {
    if (!['editing', 'suggesting', 'viewing'].includes(mode)) return;
    settings.set('mode', mode);
    try { this.#superDoc?.setDocumentMode(mode); } catch { /* not ready yet */ }
    this.#status(`Mode: ${mode}`);
  }

  setZoom(percent) {
    settings.set('zoom', percent);
    try { this.#superDoc?.ui?.zoom?.set?.(percent / 100); } catch { /* zoom API unavailable */ }
    return percent;
  }

  /** Run a built-in toolbar/UI command (e.g. from the ribbon panels). */
  command(id, payload) {
    try {
      this.#superDoc?.ui?.toolbar?.execute?.(id, payload)
        ?? this.#superDoc?.ui?.commands?.execute?.(id, payload);
    } catch { /* no editor yet */ }
  }

  destroy() { this.#superDoc?.destroy?.(); this.#superDoc = null; this.#ready = false; }

  #status(message) { this.#onStatus(message); }
}

async function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
