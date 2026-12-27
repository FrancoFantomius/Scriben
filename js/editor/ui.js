import { EditorController } from './EditorController.js';
import { loadEditorFonts } from './fonts.js';
import { settings } from '../settings/settings.js';
import { theme } from '../theme/theme.js';

const $ = (id) => document.getElementById(id);

const MODE_LABELS = {
  editing: 'Editing',
  suggesting: 'Suggesting',
  viewing: 'Viewing',
};

export async function initEditorUI() {
  // Load fonts.json (and its Google Fonts) before creating SuperDoc so
  // the toolbar font dropdown offers every listed font and the faces
  // are available for measurement when the document mounts.
  const { fontOptions } = await loadEditorFonts();

  const controller = new EditorController({
    onStatus: (msg) => { const el = $('status-message'); if (el) el.textContent = msg; },
    onWordCount: (n) => { const el = $('status-wordcount'); if (el) el.textContent = `${n} words`; },
    fontOptions,
  });

  // The segmented-button component always renders its label, so only the
  // selected segment gets one; the others stay icon-only.
  function syncModeButtons() {
    const mode = settings.get('mode');
    const el = $('status-mode');
    if (el) el.textContent = `Mode: ${mode}`;
    document.querySelectorAll('md-segmented-button').forEach((btn) => {
      const active = btn.value === mode;
      btn.selected = active;
      btn.label = active ? (MODE_LABELS[btn.value] ?? btn.value) : '';
    });
  }

  theme.apply();
  syncModeButtons();

  $('theme-btn')?.addEventListener('click', () => theme.toggle());
  $('undo-btn')?.addEventListener('click', () => controller.undo());
  $('redo-btn')?.addEventListener('click', () => controller.redo());

  $('file-menu')?.addEventListener('select', (e) => {
    switch (e.detail?.value) {
      case 'open': $('file-input')?.click(); break;
      case 'new': controller.newDocument(); break;
      case 'save': controller.save(); break;
      case 'download': controller.exportDocx(); break;
    }
  });
  $('file-input')?.addEventListener('change', (e) => {
    controller.openFile(e.target.files?.[0]);
    e.target.value = '';
  });

  $('mode-set')?.addEventListener('change', (e) => {
    controller.setMode(e.detail?.value);
    syncModeButtons();
  });

  $('doc-title')?.addEventListener('change', (e) => {
    const title = e.target.value?.trim();
    if (title) controller.rename(title);
  });

  return controller.mount().then(() => controller.setZoom(settings.get('zoom')));
}
