// Shared Material Symbols Outlined icon sync: discovers the icons actually
// used by the project and downloads the missing SVGs into img/M3-icons/.
//
// Used by:
//   - scripts/download-m3-icons.js (CLI: `npm run icons`, `npm run build`)
//   - vite.config.js (dev only: run on startup and re-run on .html/.js
//     changes, so `npm run dev` picks up new icon usages automatically)
//
// Non-fatal: a failed download only warns, so builds/dev stay usable offline.
// Existing SVGs are left untouched — only missing ones are fetched.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = 'https://fonts.gstatic.com/s/i/short-term/release/materialsymbolsoutlined';

const PATTERNS = [
  // icon="name", trailing-icon="name", selected-icon="name", md-icon name="name"
  /\b(?:icon|trailing-icon|selected-icon|name)\s*=\s*["']([a-z][a-z0-9_]*)["']/g,
  // btn.icon = 'name'
  /\.icon\s*=\s*["']([a-z][a-z0-9_]*)["']/g,
  // icon: 'name'
  /\bicon\s*:\s*["']([a-z][a-z0-9_]*)["']/g,
];

// Only scan the app shell and the app code — not this script itself
// (its comments contain example patterns) or generated output.
const NOT_ICONS = new Set(['viewport']);

export function collectFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', 'dist', '.git', 'img', 'scripts'].includes(entry.name)) collectFiles(p, out);
    } else if (/\.(html|js)$/.test(entry.name)) out.push(p);
  }
  return out;
}

export function collectNeededIcons(root) {
  const needed = new Set();
  for (const file of collectFiles(root)) {
    const text = fs.readFileSync(file, 'utf-8');
    PATTERNS.forEach((re) => {
      for (const [, name] of text.matchAll(re)) {
        if (!NOT_ICONS.has(name)) needed.add(name);
      }
    });
  }

  // Icons rendered internally by material-components (dialog close, menu
  // checkmarks, ...): scan the library's dist chunks for literal
  // <md-icon name="..."> usages.
  const mcDir = path.join(root, 'node_modules', '@francofantomius', 'material-components', 'dist', 'chunks');
  if (fs.existsSync(mcDir)) {
    for (const file of fs.readdirSync(mcDir).filter((f) => f.endsWith('.js'))) {
      const text = fs.readFileSync(path.join(mcDir, file), 'utf-8');
      for (const [, name] of text.matchAll(/<md-icon\s[^>]*\bname=["']([a-z][a-z0-9_]*)["']/g)) needed.add(name);
    }
  }
  return [...needed].sort();
}

export async function syncIcons({ root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), log = true } = {}) {
  const outDir = path.join(root, 'img', 'M3-icons');
  const icons = collectNeededIcons(root);
  fs.mkdirSync(outDir, { recursive: true });

  const missing = icons.filter((name) => !fs.existsSync(path.join(outDir, `${name}.svg`)));
  const added = [];
  const failed = [];
  await Promise.allSettled(
    missing.map(async (name) => {
      try {
        const res = await fetch(`${BASE}/${name}/default/24px.svg`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        // The Google SVGs have no fill; make them inherit the host's color.
        const svg = (await res.text()).replace(/<svg\s/, '<svg fill="currentColor" ');
        fs.writeFileSync(path.join(outDir, `${name}.svg`), svg);
        added.push(name);
      } catch (e) {
        failed.push(name);
        if (log) console.warn(`[icons] skipped ${name}: ${e.message}`);
      }
    }),
  );

  // Prune SVGs for icons no longer used.
  const removed = [];
  for (const file of fs.readdirSync(outDir)) {
    if (file.endsWith('.svg') && !icons.includes(file.slice(0, -4))) {
      fs.unlinkSync(path.join(outDir, file));
      removed.push(file.slice(0, -4));
    }
  }

  if (log) {
    if (added.length) console.log(`[icons] downloaded ${added.length} new icon(s): ${added.join(', ')}`);
    if (removed.length) console.log(`[icons] pruned ${removed.length} unused icon(s): ${removed.join(', ')}`);
    if (!added.length && !removed.length && !failed.length) console.log(`[icons] up to date (${icons.length} icon(s) in img/M3-icons/)`);
  }
  return { icons, added: added.sort(), removed: removed.sort(), failed: failed.sort() };
}
