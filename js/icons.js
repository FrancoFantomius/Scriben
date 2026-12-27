import { html } from 'lit'

// Replaces font-based icon glyphs in md-icon with local M3 SVG assets from
// img/M3-icons/ (downloaded by scripts/download-m3-icons.js), so the
// app does not need the Google Fonts Material Symbols font.
//
// Mirrors ../calculator/src/icons.js: patch MdIcon.prototype.render once and
// render a masked <span> pointing at the SVG, instead of the ligature text.
// Patching render (rather than observing/mutating the DOM) means Lit re-renders
// the icon whenever `name` changes, with no MutationObserver feedback loop.
let isPatched = false

function patchMdIcon(MdIcon) {
  if (!MdIcon || MdIcon._m3SvgPatched) return
  MdIcon._m3SvgPatched = true

  const originalRender = MdIcon.prototype.render

  MdIcon.prototype.render = function () {
    if (!this.name) {
      return originalRender ? originalRender.call(this) : html`<slot></slot>`
    }

    const iconUrl = `${import.meta.env.BASE_URL}img/M3-icons/${this.name}.svg`

    return html`<slot><span class="m3-icon-glyph" aria-hidden="true" style="display:inline-block;width:100%;height:100%;background-color:currentColor;-webkit-mask:url('${iconUrl}') no-repeat center / contain;mask:url('${iconUrl}') no-repeat center / contain;pointer-events:none;"></span></slot>`
  }

  isPatched = true
}

function initM3SvgIcons() {
  if (isPatched) return

  const existing = customElements.get('md-icon')
  if (existing) {
    patchMdIcon(existing)
  } else if (typeof customElements !== 'undefined' && customElements.whenDefined) {
    customElements.whenDefined('md-icon').then(() => {
      patchMdIcon(customElements.get('md-icon'))
    })
  }
}

// Auto-initialize upon import
initM3SvgIcons()
export default initM3SvgIcons
