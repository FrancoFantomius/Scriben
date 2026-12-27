/**
 * Loads the font catalogue from fonts.json and turns it into the
 * `ui.toolbar.fontOptions` list SuperDoc renders in its font-family
 * dropdown. Google Fonts are loaded via a single <link> before the
 * editor is created, so previews and layout measurements use the real
 * faces instead of fallbacks. Fonts without a `googleFont` entry
 * (system fonts such as Arial/Georgia) need no download.
 */

let fontsPromise = null;

/** First family of a CSS font-family stack, e.g. `'Noto Sans', sans-serif` -> `Noto Sans`. */
export function primaryFamily(css) {
  const first = String(css ?? '').split(',')[0].trim();
  return first.replace(/^['"]+|['"]+$/g, '');
}

export function toFontOptions(fonts) {
  return fonts
    .filter((font) => font?.name && font?.css)
    .map((font) => ({
      // The value applied to the selection / exported to DOCX is the
      // primary family only; the full stack (fallbacks included) is
      // only used as the dropdown row preview.
      value: primaryFamily(font.css),
      label: font.name,
      previewFamily: font.css,
    }));
}

async function injectGoogleFonts(fonts) {
  const families = fonts
    .filter((font) => font?.googleFont)
    .map((font) => (font.googleFont.startsWith('family=') ? font.googleFont : `family=${font.googleFont}`))
    .join('&');
  if (!families) return;

  if (!document.querySelector('link[rel="preconnect"][href="https://fonts.googleapis.com"]')) {
    const preconnect = document.createElement('link');
    preconnect.rel = 'preconnect';
    preconnect.href = 'https://fonts.googleapis.com';
    document.head.appendChild(preconnect);
  }
  if (!document.querySelector('link[rel="preconnect"][href="https://fonts.gstatic.com"]')) {
    const preconnect = document.createElement('link');
    preconnect.rel = 'preconnect';
    preconnect.href = 'https://fonts.gstatic.com';
    preconnect.crossOrigin = 'anonymous';
    document.head.appendChild(preconnect);
  }

  // Reuse an already-injected stylesheet instead of appending a duplicate.
  const existing = document.getElementById('dynamic-google-fonts');
  if (existing) return;

  await new Promise((resolve) => {
    const link = document.createElement('link');
    link.id = 'dynamic-google-fonts';
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
    link.onload = resolve;
    link.onerror = resolve; // Fall back to system fonts; never block the editor.
    setTimeout(resolve, 5000); // Don't block creation if the CDN stalls.
    document.head.appendChild(link);
  });
}

/** Warm the FontFace cache so SuperDoc can measure the real faces at mount. */
async function warmFontFaces(fonts) {
  if (!document.fonts?.load) return;
  const loads = fonts
    .filter((font) => font?.googleFont)
    .map((font) => document.fonts.load(`400 16px "${primaryFamily(font.css)}"`).catch(() => {}));
  await Promise.race([
    Promise.allSettled(loads),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);
}

/**
 * Fetch fonts.json, load the Google Fonts it declares, and return
 * `{ fonts, fontOptions }`. On failure returns empty lists so the
 * editor falls back to SuperDoc's built-in font list.
 */
export function loadEditorFonts() {
  if (!fontsPromise) {
    fontsPromise = (async () => {
      try {
        const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
        const response = await fetch(`${base}fonts.json`);
        if (!response.ok) throw new Error(`Failed to load fonts.json: ${response.status}`);
        const fonts = await response.json();
        if (!Array.isArray(fonts)) throw new Error('fonts.json is not an array');
        await injectGoogleFonts(fonts);
        await warmFontFaces(fonts);
        return { fonts, fontOptions: toFontOptions(fonts) };
      } catch (err) {
        console.error('Error loading editor fonts:', err);
        return { fonts: [], fontOptions: [] };
      }
    })();
  }
  return fontsPromise;
}
