/**
 * Kokonut Caustics Background → Lovelace.
 * The floor of a pool: light ripples across it and the heading floats on the
 * water, casting a wobbling shadow. A tap drops rings that bend the light.
 *
 *   type: custom:kokonut-caustics-background
 *   title: Swim before work.     # supports {state} and {sensor.x}
 *   entity: sensor.pool_temperature
 *   water: '#0e7490'
 */
import { BackgroundCard, register, sel, field } from './core.js'

const RES = 5

class CausticsBackground extends BackgroundCard {
  static tag = 'kokonut-caustics-background'
  static cardName = 'Kokonut Caustics Background'
  static description = 'Light rippling over a pool floor; the heading floats and casts a shadow.'
  static form() { return [...BackgroundCard.bgForm(), field('water', sel.text(), 'Water colour')] }
  static defaults() { return { ...BackgroundCard.defaults(), title: 'Swim before work.' } }
  static getStubConfig(hass) {
    const e = hass && Object.keys(hass.states).find((x) => /pool|water/.test(x) && x.startsWith('sensor.'))
    return e ? { entity: e, title: 'Pool' } : { title: 'Swim before work.' }
  }
  bgCss() { return `.over h2, .over .state { color: #f0fdff; text-shadow: var(--shadow, 0 18px 6px rgb(0 40 60/.35)); } .over p { color: #cffafe; }` }

  setup(w, h) {
    this.cw = Math.ceil(w / RES); this.ch = Math.ceil(h / RES)
    this.off = document.createElement('canvas'); this.off.width = this.cw; this.off.height = this.ch
    this.octx = this.off.getContext('2d'); this.img = this.octx.createImageData(this.cw, this.ch)
    this.rings = []
  }
  press(x, y) { this.rings.push({ x, y, r: 0, a: 1 }) }
  water() {
    const hex = (this.config.water || (this.dark ? '#0b4f63' : '#0e7490')).replace('#', '')
    const n = parseInt(hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex, 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  frame(ctx, t, dt) {
    const { cw, ch, img } = this, d = img.data, [wr, wg, wb] = this.water()
    for (const r of this.rings) { r.r += 120 * Math.max(dt, 1 / 60); r.a *= 0.985 }
    this.rings = this.rings.filter((r) => r.a > 0.04)
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      let x = i * RES, y = j * RES
      for (const r of this.rings) { const dd = Math.hypot(x - r.x, y - r.y), band = dd - r.r; if (Math.abs(band) < 50) { const k = Math.sin((band / 50) * Math.PI) * 14 * r.a; x += ((x - r.x) / (dd || 1)) * k; y += ((y - r.y) / (dd || 1)) * k } }
      const u = x * 0.018, v = y * 0.018
      const a = Math.sin(u + t * 0.9) + Math.sin(v * 1.3 - t * 1.1) + Math.sin((u + v) * 0.7 + t * 0.6)
      const b = Math.sin(u * 1.7 - t * 0.7 + Math.sin(v + t * 0.4)) + Math.sin(v * 1.9 + t * 0.8 + Math.sin(u * 0.8))
      const c1 = Math.pow(1 - Math.abs(Math.sin(a * 1.2)), 6), c2 = Math.pow(1 - Math.abs(Math.sin(b * 1.1)), 8)
      const L = Math.min(1, c1 * 0.7 + c2 * 0.6)
      const k = (j * cw + i) * 4
      d[k] = wr + (255 - wr) * L * 0.85; d[k + 1] = wg + (255 - wg) * L * 0.9; d[k + 2] = wb + (255 - wb) * L * 0.9; d[k + 3] = 255
    }
    this.octx.putImageData(img, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(this.off, 0, 0, this.w, this.h)
    // The floating heading's shadow wobbles with the water.
    const sx = Math.sin(t * 1.3) * 6, sy = 16 + Math.sin(t * 0.9) * 5, blur = 5 + Math.sin(t * 1.7) * 2
    this.$('.over').style.setProperty('--shadow', `${sx.toFixed(1)}px ${sy.toFixed(1)}px ${blur.toFixed(1)}px rgb(0 40 60/.38)`)
  }
}

register(CausticsBackground)
