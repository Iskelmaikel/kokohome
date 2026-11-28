/**
 * Kokonut V0 Button → Lovelace.
 * The original opens a component in an external editor. Here it is the same
 * crisp black pill with an outbound arrow, opening any link or running any
 * action: a router page, a NAS, a camera app.
 *
 *   type: custom:kokonut-v0-button
 *   name: Open router
 *   url: http://192.168.1.1        # shortcut for tap_action: url
 *   tap_action: { action: navigate, navigation_path: /lovelace/cameras }
 */
import { KokoCard, register, buttonForm, icon, escapeHtml, haptic, sel, field } from './core.js'

const ARROW = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>'

class V0Button extends KokoCard {
  static tag = 'kokonut-v0-button'
  static cardName = 'Kokonut V0 Button'
  static description = 'A crisp black pill that opens a link or runs an action.'
  static form() { return buttonForm([field('url', sel.text(), 'Link', 'Opens in a new tab; or use a tap action')]) }
  static defaults() { return { name: 'Open' } }
  static getStubConfig() { return { name: 'Open Home Assistant docs', url: 'https://www.home-assistant.io' } }
  css() {
    return `.k-card { padding: 12px; display: flex; justify-content: center; }
:host([plain]) .k-card { padding: 0; }
button { display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px 0 12px; border-radius: 999px; border: 1px solid #27272a; background: #09090b; color: #fafafa; font: 500 14px/1 inherit; cursor: pointer; transition: transform .15s cubic-bezier(.34,1.56,.64,1), background .15s; }
button:hover { background: #18181b; } button:active { transform: scale(.96); }
:host([dark]) button { background: #fafafa; color: #09090b; border-color: #e4e4e7; } :host([dark]) button:hover { background: #fff; }
.arrow { display: inline-flex; transition: transform .2s cubic-bezier(.34,1.56,.64,1); } button:hover .arrow { transform: translate(2px, -2px); }
button:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }`
  }
  render() {
    const c = this.config
    return `<div class="k-card"><button type="button">${c.icon ? icon(c.icon, 16) : ''}<span>${escapeHtml(c.name)}</span><span class="arrow">${ARROW}</span></button></div>`
  }
  build() {
    this.$('button').addEventListener('click', () => {
      haptic()
      const c = this.config
      if (!c.tap_action && c.url) window.open(c.url, '_blank', 'noopener')
      else this.press()
    })
  }
  update() {}
  getGridOptions() { return { columns: 6, rows: 1, min_columns: 3 } }
}

register(V0Button)
