/**
 * Kokonut Topo Background → Lovelace.
 * A slowly drifting contour map. The pointer raises a hill, a tap sends a
 * ripple, and index contours carry elevation labels like a survey map.
 *
 *   type: custom:kokonut-topo-background
 *   title: '{sensor.outside_temperature}'
 *   interval: 0.07     # height between contour lines (lower = more lines)
 *   labels: true
 *   seed: 26
 *   color: '#18181b'
 */
import { BackgroundCard, register, makeNoise, sel, field, row } from './core.js'

const CELL = 10

class TopoBackground extends BackgroundCard {
  static tag = 'kokonut-topo-background'
  static cardName = 'Kokonut Topo Background'
  static description = 'A drifting contour map; your finger raises a hill, a tap sends a ripple.'
  static form() { return [...BackgroundCard.bgForm(), row(field('interval', sel.number(0.03, 0.3, 0.01), 'Line interval'), field('seed', sel.number(0, 9999))), row(field('labels', sel.bool(), 'Elevation labels'), field('color', sel.text(), 'Colour'))] }
  static defaults() { return { ...BackgroundCard.defaults(), interval: 0.07, labels: true, seed: 26 } }
  static getStubConfig() { return { title: 'Contours' } }

  setup(w, h) {
    this.noise = makeNoise(Number(this.config.seed) || 26)
    this.cols = Math.ceil(w / CELL) + 1; this.rows = Math.ceil(h / CELL) + 1
    this.field = new Float32Array(this.cols * this.rows)
    this.hill = { x: 0, y: 0, a: 0 }; this.ripples = []
  }
  press(x, y) { this.ripples.push({ x, y, r: 0, a: 1 }) }

  frame(ctx, t, dt, p) {
    const { cols, rows, field: F, noise } = this, c = this.config
    const hill = this.hill, on = this.live && p.inside
    hill.a += ((on ? 1 : 0) - hill.a) * 0.06
    if (on) { hill.x += (p.x - hill.x) * 0.15; hill.y += (p.y - hill.y) * 0.15 }
    for (const r of this.ripples) { r.r += 160 * Math.max(dt, 1 / 60); r.a *= 0.985 }
    this.ripples = this.ripples.filter((r) => r.a > 0.05)
    const z = t * 0.04
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * CELL, y = j * CELL
      let v = noise(x * 0.004, y * 0.004, z) * 0.75 + noise(x * 0.011, y * 0.011, z * 1.6) * 0.25
      if (hill.a > 0.01) { const d2 = ((x - hill.x) ** 2 + (y - hill.y) ** 2) / (70 * 70); v += Math.exp(-d2) * 0.5 * hill.a }
      for (const r of this.ripples) { const d = Math.hypot(x - r.x, y - r.y), band = d - r.r; if (Math.abs(band) < 40) v += Math.cos((band / 40) * Math.PI) * 0.12 * r.a * (1 - Math.abs(band) / 40) }
      F[j * cols + i] = v
    }
    const step = Math.max(0.02, Number(c.interval) || 0.07), ink = c.color || this.ink(1)
    ctx.strokeStyle = ink; ctx.fillStyle = ink
    ctx.font = '600 9px ui-sans-serif, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    let k = 0
    for (let lvl = -1 + step; lvl < 1; lvl += step, k++) {
      const index = k % 5 === 0
      ctx.globalAlpha = index ? 0.42 : 0.18; ctx.lineWidth = index ? 1.1 : 0.7
      ctx.beginPath()
      let labelAt = null
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
        const a = F[j * cols + i], b = F[j * cols + i + 1], cc = F[(j + 1) * cols + i + 1], d = F[(j + 1) * cols + i]
        const idx = (a > lvl) | ((b > lvl) << 1) | ((cc > lvl) << 2) | ((d > lvl) << 3)
        if (idx === 0 || idx === 15) continue
        const x = i * CELL, y = j * CELL
        const top = [x + CELL * ((lvl - a) / (b - a)), y], right = [x + CELL, y + CELL * ((lvl - b) / (cc - b))]
        const bottom = [x + CELL * ((lvl - d) / (cc - d)), y + CELL], left = [x, y + CELL * ((lvl - a) / (d - a))]
        const seg = (p1, p2) => { ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); if (index && !labelAt && i > 3 && j > 2 && i < cols - 4 && j < rows - 3 && (i + j + k) % 7 === 0) labelAt = p1 }
        switch (idx) {
          case 1: case 14: seg(left, top); break
          case 2: case 13: seg(top, right); break
          case 3: case 12: seg(left, right); break
          case 4: case 11: seg(right, bottom); break
          case 6: case 9: seg(top, bottom); break
          case 7: case 8: seg(left, bottom); break
          case 5: seg(left, top); seg(right, bottom); break
          case 10: seg(top, right); seg(left, bottom); break
        }
      }
      ctx.stroke()
      if (index && labelAt && c.labels !== false) { ctx.globalAlpha = 0.6; ctx.fillText(String(Math.round((lvl + 1) * 600)), labelAt[0], labelAt[1] - 6) }
    }
    ctx.globalAlpha = 1
  }
}

register(TopoBackground)
