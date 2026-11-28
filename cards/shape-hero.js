/**
 * Kokonut Shape Hero → Lovelace.
 * Shapes drop in, pile up under the heading, and can be grabbed and thrown.
 *
 *   type: custom:kokonut-shape-hero
 *   title: Welcome home
 *   subtitle: '{sensor.outside_temperature} outside'
 *   shapes: 14
 *   colors: ['#f97316', '#18181b', '#a1a1aa', '#10b981']
 *   height: 300
 */
import { BackgroundCard, register, seeded, sel, field, row } from './core.js'

const KINDS = ['circle', 'square', 'triangle', 'pill']
const GRAVITY = 1500, BOUNCE = 0.35, FRICTION = 0.995

class ShapeHero extends BackgroundCard {
  static tag = 'kokonut-shape-hero'
  static cardName = 'Kokonut Shape Hero'
  static description = 'Shapes that drop in, pile up and can be grabbed and thrown.'
  static form() { return [...BackgroundCard.bgForm(), row(field('shapes', sel.number(3, 40), 'Shapes'), field('seed', sel.number(0, 9999))), field('colors', sel.text(), 'Colours', 'Comma-separated, e.g. #f97316, #18181b')] }
  static defaults() { return { ...BackgroundCard.defaults(), height: 300, shapes: 14, seed: 3 } }
  static getStubConfig() { return { title: 'Grab a shape' } }
  bgCss() { return `.over { justify-content: flex-start; padding-top: 28px; }` }

  colors() {
    const c = this.config.colors
    const list = Array.isArray(c) ? c : typeof c === 'string' && c.trim() ? c.split(',').map((x) => x.trim()) : null
    return list && list.length ? list : ['#f97316', this.dark ? '#e4e4e7' : '#18181b', '#a1a1aa', '#10b981', '#8b5cf6']
  }
  setup(w, h) {
    if (this.bodies && this.bodies.length && Math.abs(this.lastW - w) < 4) return
    this.lastW = w
    const r = seeded(Number(this.config.seed) || 3), cols = this.colors(), n = Math.max(3, Math.round(Number(this.config.shapes) || 14))
    const base = Math.max(14, Math.min(34, w / 18))
    this.bodies = Array.from({ length: n }, (_, i) => {
      const rad = base * (0.7 + r() * 0.6)
      return { x: rad + r() * (w - rad * 2), y: -rad - i * (h / n) * 0.9 - r() * 60, vx: (r() - 0.5) * 60, vy: 0, a: r() * 6, va: (r() - 0.5) * 2, r: rad, kind: KINDS[i % KINDS.length], color: cols[i % cols.length] }
    })
    this.held = null
  }
  press(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i]
      if (Math.hypot(b.x - x, b.y - y) < b.r * 1.15) { this.held = b; b.gx = x - b.x; b.gy = y - b.y; this.cv.setPointerCapture && this.cv.style.setProperty('cursor', 'grabbing'); return }
    }
  }
  release() { if (this.held) { this.held.vx = this.ptr.vx * 55; this.held.vy = this.ptr.vy * 55; this.held = null; this.cv.style.removeProperty('cursor') } }

  frame(ctx, t, dt, p) {
    const { w, h } = this, B = this.bodies
    if (dt) {
      const steps = 3, s = dt / steps
      for (let k = 0; k < steps; k++) {
        for (const b of B) {
          if (b === this.held) { const nx = p.x - b.gx, ny = p.y - b.gy; b.vx = (nx - b.x) / s / steps; b.vy = (ny - b.y) / s / steps; b.x = nx; b.y = ny; continue }
          b.vy += GRAVITY * s; b.vx *= FRICTION; b.x += b.vx * s; b.y += b.vy * s; b.a += b.va * s
          if (b.y > h - b.r) { b.y = h - b.r; b.vy *= -BOUNCE; b.vx *= 0.9; b.va = b.vx / b.r }
          if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * BOUNCE } else if (b.x > w - b.r) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * BOUNCE }
        }
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
          const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = (a.r + b.r) * 0.92
          if (d > 0 && d < min) {
            const nx = dx / d, ny = dy / d, push = (min - d) / 2
            const fa = a === this.held ? 0 : b === this.held ? 2 : 1, fb = b === this.held ? 0 : a === this.held ? 2 : 1
            a.x -= nx * push * fa; a.y -= ny * push * fa; b.x += nx * push * fb; b.y += ny * push * fb
            const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
            if (rel < 0) { const j2 = -rel * 0.6; if (fa) { a.vx -= nx * j2; a.vy -= ny * j2 } if (fb) { b.vx += nx * j2; b.vy += ny * j2 } a.va -= rel * 0.004; b.va += rel * 0.004 }
          }
        }
      }
    }
    for (const b of B) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.fillStyle = b.color
      ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3
      const r = b.r
      ctx.beginPath()
      if (b.kind === 'circle') ctx.arc(0, 0, r, 0, Math.PI * 2)
      else if (b.kind === 'square') ctx.roundRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7, r * 0.25)
      else if (b.kind === 'triangle') { ctx.moveTo(0, -r); ctx.lineTo(r * 0.95, r * 0.75); ctx.lineTo(-r * 0.95, r * 0.75); ctx.closePath() }
      else ctx.roundRect(-r * 1.1, -r * 0.5, r * 2.2, r, r * 0.5)
      ctx.fill(); ctx.restore()
    }
  }
}

register(ShapeHero)
