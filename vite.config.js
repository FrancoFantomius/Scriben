import { defineConfig } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import path from 'path';
import fs from 'node:fs';
import { fileURLToPath } from 'url';
import { syncIcons } from './scripts/m3-icons.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Static assets live at the project root (icons/, img/, fonts.json,
// manifest.json, CNAME) instead of a public/ folder. This plugin serves
// them in dev and copies them into dist/ on build, replacing publicDir.
const ROOT_ASSETS = ['icons', 'img', 'fonts.json', 'manifest.json', 'CNAME'];
const MIME_TYPES = {
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.txt': 'text/plain',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

function rootAssetsPlugin() {
  return {
    name: 'root-assets',
    // Dev: serve /icons/..., /img/..., /fonts.json, /manifest.json, /CNAME
    // from the project root (publicDir is disabled).
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        const rel = urlPath.replace(/^\/+/, '');
        if (!ROOT_ASSETS.some((asset) => rel === asset || rel.startsWith(`${asset}/`))) return next();
        const file = path.resolve(__dirname, rel);
        if (!file.startsWith(__dirname + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
        res.setHeader('Content-Type', MIME_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream');
        res.end(fs.readFileSync(file));
      });
    },
    // Build: copy the same assets into dist/ (as publicDir would have).
    writeBundle() {
      const outDir = path.resolve(__dirname, 'dist');
      for (const asset of ROOT_ASSETS) {
        const src = path.resolve(__dirname, asset);
        if (fs.existsSync(src)) fs.cpSync(src, path.join(outDir, asset), { recursive: true });
      }
    },
  };
}

// Dev only: keep img/M3-icons/ in sync with icon usages. Runs once on
// startup and re-runs (debounced) whenever an .html/.js file changes, so
// newly added icons are downloaded automatically during `npm run dev`.
// Non-fatal: offline failures only warn and never block the server.
function m3IconsWatcherPlugin() {
  let timer;
  let running = false;
  let pending = false;
  const run = () => {
    if (running) { pending = true; return; }
    running = true;
    syncIcons({ root: __dirname })
      .catch((e) => console.warn(`[icons] sync failed: ${e.message}`))
      .finally(() => {
        running = false;
        if (pending) { pending = false; schedule(); }
      });
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(run, 300);
  };
  const isIconSource = (file) => {
    const rel = path.relative(__dirname, file).split(path.sep).join('/');
    return /\.(html|js)$/.test(rel) && !rel.startsWith('node_modules/') && !rel.startsWith('dist/') && !rel.startsWith('.git/') && !rel.startsWith('img/') && !rel.startsWith('scripts/');
  };
  return {
    name: 'm3-icons-watcher',
    apply: 'serve',
    configureServer(server) {
      run();
      server.watcher.on('change', (file) => { if (isIconSource(file)) schedule(); });
      server.watcher.on('add', (file) => { if (isIconSource(file)) schedule(); });
    },
  };
}

export default defineConfig({
  base: './',
  // Static assets are at the project root, handled by rootAssetsPlugin.
  publicDir: false,
  resolve: {
    alias: {
      // @filen/sdk's browser build imports fs-extra, which expects Node's
      // fs.realpath.native. Alias it to the local no-op mock so the SDK
      // evaluates in the browser (see js/mocks/fs-extra.js).
      'fs-extra': path.resolve(__dirname, 'js/mocks/fs-extra.js'),
      // Force the browser entry point; the package "main" is the Node build.
      '@filen/sdk': path.resolve(__dirname, 'node_modules/@filen/sdk/dist/browser/index.js'),
    },
  },

  plugins: [
    m3IconsWatcherPlugin(),
    rootAssetsPlugin(),
    nodePolyfills({
      globals: {
        Buffer: true,
        global: true,
        process: true,
      },
      protocolImports: true,
    }),
  ],
  server: {
    port: 5173,
    open: false
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        editor: path.resolve(__dirname, 'editor.html'),
        templates: path.resolve(__dirname, 'templates.html'),
        privacy: path.resolve(__dirname, 'privacy.html'),
        terms: path.resolve(__dirname, 'terms.html'),
      }
    }
  }
});
