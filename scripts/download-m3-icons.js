// CLI wrapper around scripts/m3-icons.js: downloads the Material Symbols
// Outlined SVGs actually used by this project into img/M3-icons/, so the app
// does not need the Google Fonts icon font.
// Run with: node scripts/download-m3-icons.js  (npm run icons)
import { syncIcons } from './m3-icons.js';

await syncIcons();
