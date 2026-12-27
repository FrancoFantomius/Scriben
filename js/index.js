import './icons.js'; // local M3 icon SVGs instead of the Google Fonts icon font
import '../css/editor.css';
import '@francofantomius/material-components/theme';
import '@francofantomius/material-components/button';
import '@francofantomius/material-components/button-group';
import '@francofantomius/material-components/icon-button';
import '@francofantomius/material-components/text-field';
import '@francofantomius/material-components/menu';
import '@francofantomius/material-components/segmented-button';
import { initEditorUI } from './editor/ui.js';

initEditorUI().catch((e) => console.error('Failed to start editor', e));
