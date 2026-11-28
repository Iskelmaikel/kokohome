/**
 * Kokonut Ink Background → Lovelace.
 * A headline written in ink on water. Stirring makes the letters bleed, a tap
 * drops a new blot, and the headline gathers itself again. (The original is
 * WebGL fluid; this is a particle version with the same behaviour.)
 *
 *   type: custom:kokonut-ink-background
 *   text: Write freely.      # supports {state} and {sensor.x}
 *   entity: sensor.outside_temperature
 *   accent: '#2563eb'        # ink colour for blots (default: the headline's)
 */
import { BackgroundCard, register, fillTemplate, templateEntities, seeded, sel, field } from './core.js'

class InkBackground extends BackgroundCard {
  static tag = 'kokonut-ink-background'
  static cardName = 'Kokonut Ink Background'
  static description = 'A headline written in ink on water that bleeds when you stir it.'
  static form() {
    return [field('text', sel.text(), 'Headline', 'Written in ink; supports {state} and {sensor.x}'), field('accent', sel.text(), 'Blot colour'),
      ...BackgroundCard.bgForm().filter((f) => f.name !== 'card')]
  }
  static defaults() { return { ...BackgroundCard.defaults(), text: 'Write freely.' } }
  static getStubConfig() { return { text: 'Write freely.' } }
  watched() { return [...super.watched(), ...templateEntities(this.config.text)] }

  headline() { return fillTemplate(this.hass, this.config.text, this.config.entity) || 'Write freely.' }
  setup(w, h) { this.rand = seeded(9); this.blots = []; this.layout(w, h) }
  onState() { if (this.w && this.headline() !== this.written) this.layout(this.w, this.h) }
  layout(w, h) {
    const text = this.headline(); this.written = text
    const off = document.createElement('canvas'); off.width = Math.ceil(w); off.height = Math.ceil(h)
    const g = off.getContext('2d', { willReadFrequently: true })
    let size = Math.min(h * 0.34, 72)
    g.font = `700 ${size}px ui-serif, Georgia, serif`
    while (g.measureText(text).width > w * 0.86 && size > 14) { size -= 2; g.font = `700 ${size}px ui-serif, Georgia, serif` }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'
    g.fillText(text, w / 2, h / 2)
    const d = g.getImageData(0, 0, off.width, off.height).data, step = Math.max(2, Math.round(size / 26))
    const old = this.ps || []
    this.ps = []
    for (let y = 0; y < off.height; y += step) for (let x = 0; x < off.width; x += step) {
      if (d[(y * off.width + x) * 4 + 3] > 128) {
        const prev = old[this.ps.length]
        this.ps.push({ hx: x, hy: y, x: prev ? prev.x : x, y: prev ? prev.y : y, vx: 0, vy: 0, bleed: prev ? 1 : 0 })
      }
    }
    this.dot = step * 0.55
  }
  press(x, y) {
    const r = this.rand
    for (let i = 0; i < 160; i++) { const a = r() * Math.PI * 2, s = r() * 90; this.blots.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, r: 1 + r() * 2.5 }) }
  }
  frame(ctx, t, dt, p) {
    const stir = this.live && p.inside && Math.hypot(p.vx, p.vy) > 0.5
    const ink = this.ink(1)
    for (const q of this.ps) {
      if (stir) { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d < 60) { const f = (1 - d / 60); q.vx += p.vx * 0.25 * f + (Math.sin(q.hy * 0.3 + t * 3) * 0.6) * f; q.vy += p.vy * 0.25 * f + (Math.cos(q.hx * 0.3 + t * 3) * 0.6) * f; q.bleed = Math.min(1, q.bleed + f * 0.3) } }
      q.vx += (q.hx - q.x) * 0.012; q.vy += (q.hy - q.y) * 0.012
      q.vx *= 0.9; q.vy *= 0.9
      if (dt) { q.x += q.vx; q.y += q.vy; q.bleed *= 0.985 }
    }
    ctx.fillStyle = ink
    for (const q of this.ps) {
      const r = this.dot * (1 + q.bleed * 2.2)
      ctx.globalAlpha = 0.85 - q.bleed * 0.6
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill()
    }
    ctx.fillStyle = this.config.accent || ink
    for (const b of this.blots) {
      if (dt) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.94; b.vy *= 0.94; b.life -= dt * 0.25; b.r += dt * 4 }
      ctx.globalAlpha = Math.max(0, b.life) * 0.18
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill()
    }
    this.blots = this.blots.filter((b) => b.life > 0)
    ctx.globalAlpha = 1
  }
}

register(InkBackground)
