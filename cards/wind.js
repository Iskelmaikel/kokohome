/**
 * Kokonut Wind (flow field) → Lovelace.
 * Streamlines drifting like air currents. The pointer parts them and leaves a
 * swirling wake; a tap sends a gust that scatters them.
 *
 *   type: custom:kokonut-wind
 *   title: '{sensor.wind_speed}'
 *   density: 1        # 1 ≈ 700 particles on a wide card
 *   speed: 1
 *   color: '#18181b'
 */
import { BackgroundCard, register, makeNoise, seeded, sel, field, row } from './core.js'

class Wind extends BackgroundCard {
  static tag = 'kokonut-wind'
  static cardName = 'Kokonut Wind'
  static description = 'Air currents drawn as streamlines; your finger leaves a wake, a tap a gust.'
  static form() { return [...BackgroundCard.bgForm(), row(field('density', sel.number(0.2, 3, 0.1), 'Density'), field('color', sel.text(), 'Colour'))] }
  static defaults() { return { ...BackgroundCard.defaults(), density: 1 } }
  static getStubConfig(hass) {
    const e = hass && Object.keys(hass.states).find((x) => x.startsWith('sensor.') && /wind/.test(x))
    return e ? { entity: e, subtitle: 'Wind' } : { title: 'Wind' }
  }
  keep = true

  setup(w, h) {
    this.noise = makeNoise(11); this.rand = seeded(5)
    const n = Math.round(700 * (Number(this.config.density) || 1) * Math.min(1.4, (w * h) / (640 * 260)))
    this.ps = Array.from({ length: n }, () => this.spawn(true))
    this.gusts = []
  }
  spawn(anywhere) {
    const r = this.rand
    return { x: anywhere ? r() * this.w : -4, y: r() * this.h, age: r() * 200, life: 120 + r() * 220 }
  }
  press(x, y) { this.gusts.push({ x, y, s: 1 }) }

  frame(ctx, t, dt, p) {
    const { w, h } = this
    // Fade the previous frame for trails (transparent, so the card shows through).
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = `rgba(0,0,0,${dt ? 0.08 : 1})`; ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
    if (!dt) { for (let k = 0; k < 40; k++) this.step(1 / 60, t + k / 60, p, ctx) } else this.step(dt, t, p, ctx)
    for (const g of this.gusts) g.s *= 0.9
    this.gusts = this.gusts.filter((g) => g.s > 0.03)
  }
  step(dt, t, p, ctx) {
    const { w, h } = this, live = this.live && p.inside
    ctx.strokeStyle = this.config.color || this.ink(1); ctx.lineWidth = 1; ctx.globalAlpha = 0.35
    ctx.beginPath()
    for (const q of this.ps) {
      const a = this.noise(q.x * 0.0035, q.y * 0.0035, t * 0.08) * Math.PI * 2.2
      let vx = 46 + Math.cos(a) * 32, vy = Math.sin(a) * 32
      if (live) {
        const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy)
        if (d < 90 && d > 0.1) { const f = (1 - d / 90) ** 2; vx += (dx / d) * 140 * f - (dy / d) * 120 * f + p.vx * 6 * f; vy += (dy / d) * 140 * f + (dx / d) * 120 * f + p.vy * 6 * f }
      }
      for (const g of this.gusts) { const dx = q.x - g.x, dy = q.y - g.y, d = Math.hypot(dx, dy) || 1; if (d < 220) { const f = (1 - d / 220) * g.s * 900; vx += (dx / d) * f; vy += (dy / d) * f } }
      const nx = q.x + vx * dt, ny = q.y + vy * dt
      ctx.moveTo(q.x, q.y); ctx.lineTo(nx, ny)
      q.x = nx; q.y = ny; q.age += 1
      if (q.x > w + 4 || q.x < -8 || q.y < -8 || q.y > h + 8 || q.age > q.life) Object.assign(q, this.spawn(q.age > q.life))
    }
    ctx.stroke(); ctx.globalAlpha = 1
  }
}

register(Wind)
