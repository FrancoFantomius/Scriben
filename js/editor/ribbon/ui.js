import { settings } from '../../settings/settings.js';
import { theme } from '../../theme/theme.js';

const $ = (id) => document.getElementById(id);

const TABS = ['file', 'home', 'insert', 'layout', 'review', 'view', 'help'];
const DEFAULT_TAB = 'home';

/** Word-style ribbon: a button group whose selected tab reveals its panel.
 *  The built-in toolbar is a separate, always-visible row below the panels. */
export function initRibbon(controller) {
  let active = TABS.includes(settings.get('ribbon-tab')) ? settings.get('ribbon-tab') : DEFAULT_TAB;

  function selectTab(tab, { focus = false } = {}) {
    if (!TABS.includes(tab)) return;
    active = tab;
    settings.set('ribbon-tab', tab);

    document.querySelectorAll('#ribbon-tabs md-button').forEach((btn) => {
      const selected = btn.dataset.tab === tab;
      btn.setAttribute('aria-pressed', String(selected));
      btn.toggleAttribute('data-selected', selected);
      btn.variant = selected ? 'tonal' : 'text';
      if (selected && focus) btn.focus();
    });

    // The built-in SuperDoc toolbar lives in its own row below the panels
    // and is no longer tied to the Home tab; only ribbon panels toggle here.
    document.querySelectorAll('.ribbon-panel').forEach((panel) => {
      panel.classList.toggle('is-hidden', panel.dataset.panel !== tab);
    });
  }

  $('ribbon-tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('md-button[data-tab]');
    if (btn) selectTab(btn.dataset.tab);
  });

  $('ribbon-tabs')?.addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const idx = TABS.indexOf(active);
    const next = e.key === 'Home' ? 0
      : e.key === 'End' ? TABS.length - 1
      : e.key === 'ArrowRight' ? (idx + 1) % TABS.length
      : (idx - 1 + TABS.length) % TABS.length;
    selectTab(TABS[next], { focus: true });
  });

  document.querySelectorAll('.ribbon-panel [data-command]').forEach((el) => {
    el.addEventListener('click', () => controller.command(el.dataset.command));
  });

  document.querySelectorAll('.ribbon-panel [data-action]').forEach((el) => {
    el.addEventListener('click', () => {
      switch (el.dataset.action) {
        case 'open': $('file-input')?.click(); break;
        case 'new': controller.newDocument(); break;
        case 'save': controller.save(); break;
        case 'download': controller.exportDocx(); break;
        case 'zoom-in': controller.setZoom((settings.get('zoom') || 100) + 10); break;
        case 'zoom-out': controller.setZoom((settings.get('zoom') || 100) - 10); break;
        case 'zoom-fit': controller.setZoom(100); break;
        case 'theme': theme.toggle(); break;
        case 'mode-editing': controller.setMode('editing'); break;
        case 'mode-suggesting': controller.setMode('suggesting'); break;
        case 'mode-viewing': controller.setMode('viewing'); break;
      }
    });
  });

  selectTab(active);
  return { selectTab };
}
