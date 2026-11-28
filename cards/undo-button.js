/**
 * Kokonut Undo Button → Lovelace.
 * Press it and a countdown ring starts; the action only runs when the ring
 * closes. Press again within the time to undo. Handy for "All off", "Leave
 * home", "Start vacuum".
 *
 *   type: custom:kokonut-undo-button
 *   name: All lights off
 *   icon: mdi:lightbulb-group-off
 *   duration: 5                 # seconds before it commits
 *   tap_action: { action: perform-action, perform_action: light.turn_off, target: { entity_id: all } }
 */
import { KokoCard, register, buttonForm, icon, escapeHtml, haptic, sel, field, row } from './core.js'

class UndoButton extends KokoCard {
  static tag = 'kokonut-undo-button'
  static cardName = 'Kokonut Undo Button'
  static description = 'A countdown ring gives you a few seconds to undo before the action runs.'
  static form() { return buttonForm([row(field('duration', sel.number(1, 30, 1, 's'), 'Undo window'), field('undo_label', sel.text(), 'Undo label'))]) }
  static defaults() { return { name: 'Delete', icon: 'mdi:trash-can-outline', duration: 5, undo_label: 'Undo' } }
  static getStubConfig(hass) { const e = hass && Object.keys(hass.states).find((x) => x.startsWith('script.')); return e ? { entity: e, name: 'Run script' } : { name: 'All off', tap_action: { action: 'none' } } }
  css() {
    return `.k-card { padding: 12px; display: flex; justify-content: center; }
:host([plain]) .k-card { padding: 0; }
button { position: relative; display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px 0 12px; border-radius: 10px; border: 1px solid transparent; font: 500 14px/1 inherit; cursor: pointer; background: #18181b; color: #fafafa; transition: background .2s, color .2s, transform .12s; min-width: 120px; justify-content: center; }
:host([dark]) button { background: #fafafa; color: #18181b; }
button.pending { background: var(--k-raised); color: var(--k-fg); border-color: var(--k-line); }
button:active { transform: scale(.97); } button:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }
.ring { position: relative; width: 20px; height: 20px; display: none; }
.pending .ring { display: block; } .pending .ic { display: none; }
.ring svg { position: absolute; inset: 0; transform: rotate(-90deg); }
.ring circle { fill: none; stroke-width: 2.2; } .ring .bg { stroke: var(--k-line); } .ring .fg { stroke: var(--k-accent); stroke-linecap: round; stroke-dasharray: 50.27; stroke-dashoffset: 0; }
.ring b { position: absolute; inset: 0; display: grid; place-items: center; font: 600 10px/1 ui-sans-serif, system-ui; font-variant-numeric: tabular-nums; }
.done { color: #10b981; }
.ic, .lb { display: inline-flex; }`
  }
  render() {
    const c = this.config
    return `<div class="k-card"><button type="button"><span class="ic">${c.icon ? icon(c.icon, 16) : ''}</span><span class="ring"><svg viewBox="0 0 20 20"><circle class="bg" cx="10" cy="10" r="8"/><circle class="fg" cx="10" cy="10" r="8"/></svg><b></b></span><span class="lb">${escapeHtml(c.name)}</span></button></div>`
  }
  build() {
    this.$('button').addEventListener('click', () => { haptic(); this.pending ? this.cancel() : this.start() })
  }
  start() {
    const c = this.config, total = (Number(c.duration) || 5) * 1000, b = this.$('button'), fg = this.$('.fg'), num = this.$('.ring b')
    this.pending = true; b.classList.add('pending'); this.$('.lb').textContent = c.undo_label
    b.setAttribute('aria-label', `${c.undo_label} ${c.name}`)
    const t0 = performance.now()
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / total)
      fg.style.strokeDashoffset = String(50.27 * p)
      num.textContent = String(Math.ceil((total - (now - t0)) / 1000))
      if (p >= 1) return this.commit()
      this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
  }
  cancel() {
    cancelAnimationFrame(this.raf); this.pending = false
    const b = this.$('button'); b.classList.remove('pending'); this.$('.lb').textContent = this.config.name; b.removeAttribute('aria-label')
  }
  commit() {
    this.cancel()
    haptic('success'); this.press()
    const lb = this.$('.lb'); lb.classList.add('done'); lb.textContent = 'Done'
    clearTimeout(this.t); this.t = setTimeout(() => { lb.classList.remove('done'); lb.textContent = this.config.name }, 1400)
  }
  update() {}
  disconnected() { cancelAnimationFrame(this.raf); clearTimeout(this.t); this.pending = false }
  getGridOptions() { return { columns: 6, rows: 1, min_columns: 3 } }
}

register(UndoButton)
