/**
 * Kokonut Drape Background → Lovelace.
 * A pleated curtain swaying in a light breeze. Push it with your finger, or
 * grab a fold and pull it around. (The original is WebGL cloth; this is a 2D
 * column-spring version with the same feel.)
 *
 *   type: custom:kokonut-drape-background
 *   title: Bedroom
 *   wind: 1          # breeze strength, 0 hangs still
 *   pleat: 34        # pleat width in px along the top
 *   color: '#b45309' # fabric colour
 */
import { BackgroundCard, register, sel, field, row } from './core.js'

const COLW = 4

class DrapeBackground extends BackgroundCard {
  static tag = 'kokonut-drape-background'
  static cardName = 'Kokonut Drape Background'
  static description = 'A pleated curtain swaying in a breeze; push it or grab a fold.'
  static form() { return [...BackgroundCard.bgForm(), row(field('wind', sel.number(0, 3, 0.1), 'Breeze'), field('pleat', sel.number(12, 80, 1, 'px'), 'Pleat width'), field('color', sel.text(), 'Fabric colour'))] }
  static defaults() { return { ...BackgroundCard.defaults(), wind: 1, pleat: 34 } }
  static getStubConfig() { return { title: 'Good night' } }
  bgCss() { return `.over h2, .over .state { color: #fff; text-shadow: 0 2px 14px rgb(0 0 0/.45); } .over p { color: #fde7d8; }` }

  setup(w) {
    const n = Math.ceil(w / COLW) + 2
    this.sway = new Float32Array(n); this.vel = new Float32Array(n)
    this.grab = null
  }
  press(x) { this.grab = { col: Math.round(x / COLW), x0: x } }
  release() { this.grab = null }

  fabric() {
    const c = this.config.color
    if (c) return c
    return this.dark ? '#7c2d12' : '#c2410c'
  }

  frame(ctx, t, dt, p) {
    const { w, h } = this, n = this.sway.length, wind = Number(this.config.wind ?? 1)
    const pleat = Math.max(8, Number(this.config.pleat) || 34)
    // Column springs: breeze + pointer push + grab, coupled to neighbours.
    for (let i = 0; i < n; i++) {
      const x = i * COLW
      let f = Math.sin(t * 0.9 + x * 0.006) * 2.2 * wind + Math.sin(t * 2.3 + x * 0.019) * 0.8 * wind
      if (this.live && p.inside && !this.grab) { const d = x - p.x; if (Math.abs(d) < 90) f += p.vx * 1.4 * (1 - Math.abs(d) / 90) }
      if (this.grab) { const d = Math.abs(i - this.grab.col) * COLW; if (d < 140) f += ((p.x - this.grab.x0) * 0.9 - this.sway[i]) * 0.5 * (1 - d / 140) ** 2 }
      const nb = ((this.sway[i - 1] ?? this.sway[i]) + (this.sway[i + 1] ?? this.sway[i])) / 2
      this.vel[i] += (f - this.sway[i] * 0.05 + (nb - this.sway[i]) * 0.3) * (dt ? 1 : 0)
      this.vel[i] *= 0.88
    }
    if (dt) for (let i = 0; i < n; i++) this.sway[i] += this.vel[i]
    // Each strip hangs from the rod at the top and swings more towards the hem.
    const base = this.fabric()
    for (let i = 0; i < n - 1; i++) {
      const x = i * COLW
      const phase = (x / pleat) * Math.PI * 2 + this.sway[i] * 0.04
      const light = 0.55 + Math.cos(phase) * 0.35 + Math.sin(phase * 0.5) * 0.05
      const s0 = this.sway[i], s1 = this.sway[i + 1]
      ctx.fillStyle = base
      ctx.beginPath()
      ctx.moveTo(x, 0); ctx.lineTo(x + COLW + 0.6, 0)
      ctx.quadraticCurveTo(x + COLW + s1 * 0.4, h * 0.55, x + COLW + 0.6 + s1, h)
      ctx.lineTo(x + s0, h); ctx.quadraticCurveTo(x + s0 * 0.4, h * 0.55, x, 0)
      ctx.fill()
      ctx.fillStyle = light > 0.55 ? `rgba(255,255,255,${(light - 0.55) * 0.7})` : `rgba(0,0,0,${(0.55 - light) * 0.9})`
      ctx.fill()
    }
    // Rod shadow and a soft top fade.
    const g = ctx.createLinearGradient(0, 0, 0, 18); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, 18)
  }
}

register(DrapeBackground)
