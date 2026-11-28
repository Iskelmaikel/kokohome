/**
 * Kokonut Dot Field → Lovelace.
 * A halftone membrane of dots. Swiping pushes the dots and leaves a wake
 * (faster swipes, stronger wake); a tap sends a shockwave ring through it.
 *
 *   type: custom:kokonut-dot-field
 *   title: Good evening            # optional overlay; supports {state}
 *   entity: sensor.outside_temperature
 *   spacing: 16                    # grid pitch in px
 *   seed: 7                        # same pattern every load
 *   color: '#18181b'               # dot colour (default follows the theme)
 *   height: 260
 */
import { BackgroundCard, register, makeNoise, sel, field, row } from './core.js'

class DotField extends BackgroundCard {
  static tag = 'kokonut-dot-field'
  static cardName = 'Kokonut Dot Field'
  static description = 'A halftone field of dots you push around; a tap sends a shockwave.'
  static form() { return [...BackgroundCard.bgForm(), row(field('spacing', sel.number(8, 40, 1, 'px'), 'Dot spacing'), field('seed', sel.number(0, 9999)), field('color', sel.text(), 'Colour'))] }
  static defaults() { return { ...BackgroundCard.defaults(), spacing: 16, seed: 7 } }
  static getStubConfig() { return { title: 'Swipe across me' } }

  setup(w, h) {
    const s = Math.max(8, Number(this.config.spacing) || 16), noise = makeNoise(Number(this.config.seed) || 7)
    this.dots = []
    for (let y = s / 2; y < h; y += s) for (let x = s / 2; x < w; x += s) {
      const n = (noise(x * 0.012, y * 0.012) + noise(x * 0.04, y * 0.04) * 0.4 + 1.4) / 2.8
      this.dots.push({ x, y, ox: 0, oy: 0, vx: 0, vy: 0, r: 0.5 + n * (s * 0.12) })
    }
    this.rings = []
  }
  press(x, y) { this.rings.push({ x, y, r: 0, life: 1 }) }

  frame(ctx, t, dt, p) {
    const R = 70, live = this.live
    const pv = Math.min(40, Math.hypot(p.vx, p.vy))
    for (const ring of this.rings) { ring.r += 320 * Math.max(dt, 1 / 60); ring.life -= Math.max(dt, 1 / 60) * 0.7 }
    this.rings = this.rings.filter((r) => r.life > 0)
    ctx.fillStyle = this.config.color || this.ink(1)
    for (const d of this.dots) {
      const x = d.x + d.ox, y = d.y + d.oy
      if (live && p.inside) {
        const dx = x - p.x, dy = y - p.y, dist = Math.hypot(dx, dy)
        if (dist < R && dist > 0.01) {
          const f = (1 - dist / R) ** 2 * (1.5 + pv * 0.35)
          d.vx += (dx / dist) * f + p.vx * 0.02 * (1 - dist / R); d.vy += (dy / dist) * f + p.vy * 0.02 * (1 - dist / R)
        }
      }
      let boost = 0
      for (const ring of this.rings) {
        const dx = x - ring.x, dy = y - ring.y, dist = Math.hypot(dx, dy), band = Math.abs(dist - ring.r)
        if (band < 18 && dist > 0.01) { const f = (1 - band / 18) * ring.life * 2.2; d.vx += (dx / dist) * f; d.vy += (dy / dist) * f; boost = Math.max(boost, (1 - band / 18) * ring.life) }
      }
      d.vx += -d.ox * 0.06; d.vy += -d.oy * 0.06; d.vx *= 0.86; d.vy *= 0.86
      if (dt) { d.ox += d.vx; d.oy += d.vy }
      const moved = Math.min(1, Math.hypot(d.ox, d.oy) / 14)
      ctx.globalAlpha = 0.22 + moved * 0.5 + boost * 0.3
      ctx.beginPath(); ctx.arc(d.x + d.ox, d.y + d.oy, d.r * (1 + moved * 0.6 + boost * 0.8), 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 1
  }
}

register(DotField)
