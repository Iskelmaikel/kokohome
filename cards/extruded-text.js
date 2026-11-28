/**
 * Kokonut Extruded Text → Lovelace.
 * A zinc headline with solid extruded depth, lit by your pointer: the
 * extrusion swings away from the light. Letters press in like keycaps.
 *
 *   type: custom:kokonut-extruded-text
 *   text: Extruded           # or {state}
 *   depth: 12                # stacked layers, 6–16
 *   length: 0.2              # extrusion length in em
 *   accent: '#f97316'        # deepest layer only
 *   tap_action: { action: toggle }   # optional: a press runs an action
 */
import { TextCard, register, clamp, escapeHtml, sel, field, row } from './core.js'

class ExtrudedText extends TextCard {
  static tag = 'kokonut-extruded-text'
  static cardName = 'Kokonut Extruded Text'
  static description = 'A 3D headline lit by your pointer; letters press in like keycaps.'
  static sample = 'Extruded'
  static form() { return TextCard.textForm([row(field('depth', sel.number(6, 16), 'Layers'), field('length', sel.number(0.05, 0.6, 0.01, 'em'), 'Depth')), field('accent', sel.text(), 'Deepest colour'), field('tap_action', sel.action(), 'Press action')]) }
  static defaults() { return { ...TextCard.defaults(), size: 64, depth: 12, length: 0.2 } }
  static getStubConfig() { return { text: 'Extruded' } }
  textCss() {
    return `.ex { display: inline-block; font-weight: 800; letter-spacing: -.01em; user-select: none; }
.lt { display: inline-block; position: relative; white-space: pre; color: var(--tx-color, #e4e4e7); cursor: pointer; transition: transform .12s cubic-bezier(.34,1.56,.64,1), text-shadow .12s; }
:host(:not([dark])) .lt { color: var(--tx-color, #fafafa); -webkit-text-stroke: .015em #d4d4d8; }
.lt.down { transition-duration: .05s; }`
  }
  body() { return '<span class="ex"></span>' }
  setup() {
    this.light = { x: -0.5, y: -1 }
    this.$('.k-card').addEventListener('pointermove', (e) => {
      const r = this.$('.ex').getBoundingClientRect()
      this.light = { x: clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2 + 60), -1.5, 1.5), y: clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2 + 60), -1.5, 1.5) }
      this.shade()
    })
    this.$('.k-card').addEventListener('pointerleave', () => { this.light = { x: -0.5, y: -1 }; this.shade() })
    const ex = this.$('.ex')
    ex.addEventListener('pointerdown', (e) => { const l = e.target.closest('.lt'); if (l) { l.classList.add('down'); l.dataset.down = '1'; this.shade() } })
    const up = (e) => { for (const l of this.$$('.lt.down')) { l.classList.remove('down'); delete l.dataset.down } this.shade(); if (e.type === 'pointerup' && this.config.tap_action) this.action('tap_action') }
    ex.addEventListener('pointerup', up); ex.addEventListener('pointerleave', up)
  }
  show(text) { this.$('.ex').innerHTML = [...text].map((c) => `<span class="lt">${escapeHtml(c)}</span>`).join(''); this.shade() }
  shade() {
    const c = this.config, n = clamp(Math.round(Number(c.depth) || 12), 6, 16), len = Number(c.length) || 0.2
    const dark = this.hasAttribute('dark')
    // Extrusion points away from the light.
    const L = Math.hypot(this.light.x, this.light.y) || 1, dx = -this.light.x / L, dy = -this.light.y / L
    for (const el of this.$$('.lt')) {
      const pressed = !!el.dataset.down, depth = pressed ? 0.35 : 1
      const layers = []
      for (let i = 1; i <= n; i++) {
        const t = i / n, k = len * t * depth
        const shade = dark ? 70 - t * 45 : 212 - t * 90
        const col = i === n && c.accent ? c.accent : `rgb(${shade},${shade},${shade + 4})`
        layers.push(`${(dx * k).toFixed(3)}em ${(dy * k).toFixed(3)}em 0 ${col}`)
      }
      layers.push(`${(dx * len * 1.6 * depth).toFixed(3)}em ${(dy * len * 1.6 * depth).toFixed(3)}em ${(len * 1.2).toFixed(2)}em rgb(0 0 0/.3)`)
      el.style.textShadow = layers.join(',')
      el.style.transform = pressed ? `translate(${(dx * len * 0.65).toFixed(3)}em, ${(dy * len * 0.65).toFixed(3)}em)` : ''
    }
  }
}

register(ExtrudedText)
