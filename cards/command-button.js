/**
 * Kokonut Command Button → Lovelace.
 * A button that shows its keyboard shortcut as keycaps. Pressing the real keys
 * sinks the matching caps and runs the action, so a wall tablet with a
 * keyboard (or your desktop) gets real shortcuts.
 *
 *   type: custom:kokonut-command-button
 *   name: All lights off
 *   shortcut: mod+shift+l       # mod = ⌘ on Mac, Ctrl elsewhere
 *   global: true                # listen on the whole page
 *   tap_action: { action: perform-action, perform_action: light.turn_off, target: { entity_id: all } }
 */
import { KokoCard, register, buttonForm, icon, escapeHtml, haptic, sel, field } from './core.js'

const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
const CAP = { mod: MAC ? '⌘' : 'Ctrl', ctrl: MAC ? '⌃' : 'Ctrl', alt: MAC ? '⌥' : 'Alt', shift: '⇧', enter: '↵', space: 'Space', escape: 'Esc' }

class CommandButton extends KokoCard {
  static tag = 'kokonut-command-button'
  static cardName = 'Kokonut Command Button'
  static description = 'A button with its keyboard shortcut as keycaps; the real keys press it.'
  static form() { return buttonForm([field('shortcut', sel.text(), 'Shortcut', 'e.g. mod+k, mod+shift+l, alt+1'), field('global', sel.bool(), 'Whole page', 'Listen even when the card is not focused')]) }
  static defaults() { return { name: 'Search', shortcut: 'mod+k', global: true } }
  static getStubConfig() { return { name: 'Search', shortcut: 'mod+k', tap_action: { action: 'none' } } }
  css() {
    return `.k-card { padding: 12px; display: flex; justify-content: center; }
:host([plain]) .k-card { padding: 0; }
button { display: inline-flex; align-items: center; gap: 10px; height: 40px; padding: 0 8px 0 14px; border-radius: 10px; border: 1px solid var(--k-line); background: var(--k-raised); color: var(--k-fg); font: 500 14px/1 inherit; cursor: pointer; box-shadow: var(--k-shadow); transition: transform .12s; }
:host([dark]) button { background: #18181b; border-color: #27272a; }
button:active { transform: scale(.98); } button:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }
.caps { display: inline-flex; gap: 4px; }
kbd { display: inline-grid; place-items: center; min-width: 22px; height: 22px; padding: 0 5px; box-sizing: border-box; border-radius: 6px; font: 600 11px/1 ui-sans-serif, system-ui; color: var(--k-fg-2); background: var(--k-sunken); box-shadow: inset 0 -2px 0 var(--k-line), 0 1px 0 rgb(0 0 0/.06); transition: transform .08s, box-shadow .08s; }
:host([dark]) kbd { background: #27272a; box-shadow: inset 0 -2px 0 #09090b; }
kbd.down { transform: translateY(1.5px); box-shadow: inset 0 0 0 var(--k-line); background: var(--k-accent); color: #fff; }`
  }
  keys() { return String(this.config.shortcut || 'mod+k').toLowerCase().split('+').map((k) => k.trim()).filter(Boolean) }
  render() {
    const c = this.config
    return `<div class="k-card"><button type="button" aria-keyshortcuts="${escapeHtml(this.keys().join('+'))}">${c.icon ? icon(c.icon, 16) : ''}<span>${escapeHtml(c.name)}</span><span class="caps">${this.keys().map((k) => `<kbd data-k="${escapeHtml(k)}">${escapeHtml(CAP[k] || k.toUpperCase())}</kbd>`).join('')}</span></button></div>`
  }
  build() {
    this.$('button').addEventListener('click', () => { haptic(); this.press() })
    this.onKey = (e) => this.key(e, true); this.offKey = (e) => this.key(e, false)
  }
  connected() { window.addEventListener('keydown', this.onKey, true); window.addEventListener('keyup', this.offKey, true) }
  disconnected() { window.removeEventListener('keydown', this.onKey, true); window.removeEventListener('keyup', this.offKey, true) }
  update() {}
  key(e, down) {
    const keys = this.keys(), main = keys.find((k) => !['mod', 'ctrl', 'alt', 'shift'].includes(k))
    const mods = { mod: MAC ? e.metaKey : e.ctrlKey, ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey }
    for (const kbd of this.$$('kbd')) {
      const k = kbd.dataset.k
      const held = k in mods ? mods[k] && down : down && e.key && e.key.toLowerCase() === k
      if (k in mods) kbd.classList.toggle('down', !!(k === 'mod' ? (MAC ? e.metaKey : e.ctrlKey) : mods[k]) && down)
      else if (e.key && e.key.toLowerCase() === k) kbd.classList.toggle('down', !!held)
    }
    if (!down || !main || e.repeat) return
    if (!this.config.global && !this.matches(':focus-within')) return
    const path = e.composedPath ? e.composedPath() : []
    const typing = path.some((n) => n && (n.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(n.tagName)))
    const hasMod = keys.some((k) => ['mod', 'ctrl', 'alt'].includes(k))
    if (typing && !hasMod) return
    const ok = e.key.toLowerCase() === main && ['mod', 'ctrl', 'alt', 'shift'].every((m) => keys.includes(m) === !!mods[m] || (m === 'ctrl' && keys.includes('mod') && !MAC))
    if (!ok) return
    e.preventDefault(); e.stopPropagation()
    haptic(); this.press()
  }
  getGridOptions() { return { columns: 6, rows: 1, min_columns: 4 } }
}

register(CommandButton)
