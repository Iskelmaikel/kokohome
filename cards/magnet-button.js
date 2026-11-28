/**
 * Kokonut Magnet Button → Lovelace.
 * A button in a field of iron filings. The filings line up along the button's
 * magnetic field and tilt towards your pointer as it comes near.
 *
 *   type: custom:kokonut-magnet-button
 *   entity: script.movie_night
 *   name: Movie night
 *   density: 1        # 1 ≈ one filing every 12 px
 *   radius: 64        # how far the field reaches past the button
 */
import { KokoCard, register, buttonForm, icon, escapeHtml, haptic, reducedMotion, sel, field, row } from './core.js'

class MagnetButton extends KokoCard {
  static tag = 'kokonut-magnet-button'
  static cardName = 'Kokonut Magnet Button'
  static description = 'A button in a field of iron filings that tilt towards your pointer.'
  static form() { return buttonForm([row(field('density', sel.number(0.5, 3, 0.1), 'Filings'), field('radius', sel.number(24, 160, 1, 'px'), 'Field reach'))]) }
  static defaults() { return { name: 'Attract', density: 1, radius: 64 } }
  static getStubConfig(hass) { const e = hass && Object.keys(hass.states).find((x) => x.startsWith('script.') || x.startsWith('scene.')); return e ? { entity: e } : { name: 'Attract' } }
  css() {
    return `.k-card { position: relative; padding: 28px 12px; display: grid; place-items: center; min-height: 150px; box-sizing: border-box; }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
button { position: relative; display: inline-flex; align-items: center; gap: 8px; height: 42px; padding: 0 20px; border-radius: 10px; border: 0; cursor: pointer; font: 600 14px/1 inherit; background: #18181b; color: #fafafa; box-shadow: 0 1px 2px rgb(0 0 0/.2); transition: transform .15s cubic-bezier(.34,1.56,.64,1); }
:host([dark]) button { background: #fafafa; color: #18181b; }
button:active { transform: scale(.96); } button:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 3px; }`
  }
  render() { return `<div class="k-card"><canvas aria-hidden="true"></canvas><button type="button">${this.config.icon ? icon(this.config.icon, 16) : ''}<span class="lb"></span></button></div>` }
  build() {
    this.cv = this.$('canvas'); this.ctx = this.cv.getContext('2d'); this.ptr = { x: -1e4, y: -1e4, a: 0 }; this.tilt = 0
    const card = this.$('.k-card')
    card.addEventListener('pointermove', (e) => { const r = this.cv.getBoundingClientRect(); this.ptr.x = e.clientX - r.left; this.ptr.y = e.clientY - r.top; this.ptr.on = true; this.kick() })
    card.addEventListener('pointerleave', () => { this.ptr.on = false; this.kick() })
    this.$('button').addEventListener('click', () => { haptic(); this.press() })
    this.ro = new ResizeObserver(() => this.layout()); this.ro.observe(card)
  }
  update() { const st = this.stateObj; this.$('.lb').textContent = this.config.name || (st && st.attributes.friendly_name) || 'Attract' }
  layout() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1)
    if (!r.width) return
    this.cv.width = r.width * dpr; this.cv.height = r.height * dpr; this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const b = this.$('button').getBoundingClientRect(), R = Number(this.config.radius) || 64
    this.btn = { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height }
    const gap = 12 / (Number(this.config.density) || 1)
    this.filings = []
    for (let y = gap / 2; y < r.height; y += gap) for (let x = gap / 2; x < r.width; x += gap) {
      const dx = Math.max(this.btn.x - x, 0, x - (this.btn.x + this.btn.w)), dy = Math.max(this.btn.y - y, 0, y - (this.btn.y + this.btn.h)), d = Math.hypot(dx, dy)
      if (d > 4 && d < R) this.filings.push({ x, y, d, a: 0 })
    }
    this.R = R; this.w = r.width; this.h = r.height; this.draw()
  }
  /** Field of a bar magnet along the button: north pole left, south right. */
  field(x, y) {
    const b = this.btn, cy = b.y + b.h / 2, n = [b.x + 6, cy], s = [b.x + b.w - 6, cy]
    let fx = 0, fy = 0
    for (const [px, py, sign] of [[n[0], n[1], 1], [s[0], s[1], -1]]) { const dx = x - px, dy = y - py, d3 = Math.max(60, Math.hypot(dx, dy) ** 3); fx += (sign * dx) / d3; fy += (sign * dy) / d3 }
    return Math.atan2(fy, fx)
  }
  kick() {
    if (this.raf) return
    const step = () => {
      this.tilt += ((this.ptr.on ? 1 : 0) - this.tilt) * 0.12
      this.draw()
      this.raf = Math.abs(this.tilt - (this.ptr.on ? 1 : 0)) > 0.01 || this.ptr.on ? requestAnimationFrame(step) : 0
    }
    this.raf = reducedMotion() ? 0 : requestAnimationFrame(step)
    if (reducedMotion()) this.draw()
  }
  draw() {
    const c = this.ctx; if (!this.filings) return
    c.clearRect(0, 0, this.w, this.h)
    c.strokeStyle = this.hasAttribute('dark') ? 'rgba(228,228,231,.55)' : 'rgba(39,39,42,.5)'; c.lineCap = 'round'; c.lineWidth = 1.4
    c.beginPath()
    for (const f of this.filings) {
      let a = this.field(f.x, f.y)
      if (this.tilt > 0.01) {
        const dx = this.ptr.x - f.x, dy = this.ptr.y - f.y, d = Math.hypot(dx, dy), k = Math.max(0, 1 - d / 120) * this.tilt
        if (k > 0) { const pa = Math.atan2(dy, dx); let diff = ((pa - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (Math.abs(diff) > Math.PI / 2) diff -= Math.sign(diff) * Math.PI; a += diff * k }
      }
      const L = 3.5 * (1 - f.d / this.R) + 1.5, ca = Math.cos(a) * L, sa = Math.sin(a) * L
      c.moveTo(f.x - ca, f.y - sa); c.lineTo(f.x + ca, f.y + sa)
    }
    c.stroke()
  }
  disconnected() { cancelAnimationFrame(this.raf); this.raf = 0; this.ro && this.ro.disconnect() }
  getGridOptions() { return { columns: 6, rows: 3, min_columns: 4 } }
}

register(MagnetButton)
void escapeHtml
