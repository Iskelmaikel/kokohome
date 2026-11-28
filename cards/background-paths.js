/**
 * Kokonut Background Paths → Lovelace.
 * A ribbon of lines in one colour, in three depth layers, flowing endlessly and
 * parting around the pointer.
 *
 *   type: custom:kokonut-background-paths
 *   title: Living room
 *   count: 42          # lines across the three layers
 *   spread: 1          # how far the ribbon fans out (share of the height)
 *   angle: -8          # tilt in degrees
 *   color: '#18181b'
 */
import { BackgroundCard, register, sel, field, row } from './core.js'

class BackgroundPaths extends BackgroundCard {
  static tag = 'kokonut-background-paths'
  static cardName = 'Kokonut Background Paths'
  static description = 'A flowing ribbon of lines that parts around your finger.'
  static form() { return [...BackgroundCard.bgForm(), row(field('count', sel.number(6, 120), 'Lines'), field('spread', sel.number(0.2, 2, 0.1), 'Spread'), field('angle', sel.number(-45, 45, 1, '°'), 'Tilt')), field('color', sel.text(), 'Colour')] }
  static defaults() { return { ...BackgroundCard.defaults(), count: 42, spread: 1, angle: -8 } }
  static getStubConfig() { return { title: 'Kokohome' } }

  setup() { this.part = { x: -1e4, y: -1e4, a: 0 } }

  frame(ctx, t, dt, p) {
    const { w, h } = this, c = this.config
    const n = Math.max(3, Math.round(Number(c.count) || 42)), spread = Number(c.spread) || 1, tilt = Math.tan(((Number(c.angle) || 0) * Math.PI) / 180)
    // The parting eases in and out with the pointer.
    const q = this.part, on = this.live && p.inside
    q.a += ((on ? 1 : 0) - q.a) * 0.08
    if (on) { q.x += (p.x - q.x) * 0.2; q.y += (p.y - q.y) * 0.2 }
    ctx.strokeStyle = c.color || this.ink(1)
    for (let i = 0; i < n; i++) {
      const layer = i % 3, u = i / (n - 1) - 0.5
      const amp = [10, 18, 28][layer], spd = [0.35, 0.55, 0.8][layer]
      ctx.globalAlpha = [0.1, 0.18, 0.3][layer]
      ctx.lineWidth = [0.6, 0.9, 1.3][layer]
      ctx.beginPath()
      for (let x = -20; x <= w + 20; x += 12) {
        const fan = 0.35 + 0.65 * (x / w)
        let y = h / 2 + u * spread * h * fan + tilt * (x - w / 2) +
          Math.sin(x * 0.006 + t * spd + i * 0.35) * amp + Math.sin(x * 0.013 - t * spd * 0.6 + i) * amp * 0.3
        if (q.a > 0.01) {
          const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy * 1.4)
          if (d < 110) y += Math.sign(dy || 1) * (1 - d / 110) ** 2 * 46 * q.a
        }
        x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
}

register(BackgroundPaths)
