import { EditorController } from './EditorController.js';
import { initRibbon } from './ribbon/ui.js';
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

  // Cycles System -> Light -> Dark; theme.apply() syncs the button icon/label.
  $('theme-btn')?.addEventListener('click', () => theme.cycle());

  // File actions live in the ribbon's File panel (see ribbon/ui.js).
  initRibbon(controller);
  $('file-input')?.addEventListener('change', (e) => {
    controller.openFile(e.target.files?.[0]);
    e.target.value = '';
  });

  $('mode-set')?.addEventListener('change', (e) => {
    controller.setMode(e.detail?.value);
    syncModeButtons();
  });
  // Review-panel mode buttons use data-action; keep the header in sync.
  document.querySelectorAll('.ribbon-panel [data-action^="mode-"]')?.forEach((el) => {
    el.addEventListener('click', () => syncModeButtons());
  });

  $('doc-title')?.addEventListener('change', (e) => {
    const title = e.target.value?.trim();
    if (title) controller.rename(title);
  });

  return controller.mount().then(() => controller.setZoom(settings.get('zoom')));
}
