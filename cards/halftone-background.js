/**
 * Kokonut Halftone Background → Lovelace.
 * Prints an image as a halftone dot screen; a loupe follows your finger and
 * shows the spot at twice the resolution. Without an image it prints a lit
 * sphere. A camera entity is printed from its live snapshot.
 *
 *   type: custom:kokonut-halftone-background
 *   image: /local/photo.jpg        # same origin, or served with CORS
 *   camera: camera.front_door      # or a camera's snapshot (refreshes)
 *   cell: 9                        # dot spacing in px
 *   angle: 45                      # screen angle in degrees
 *   loupe: true
 */
import { BackgroundCard, register, sel, field, row } from './core.js'

class HalftoneBackground extends BackgroundCard {
  static tag = 'kokonut-halftone-background'
  static cardName = 'Kokonut Halftone Background'
  static description = 'An image or camera printed as halftone dots, with a loupe under your finger.'
  static form() {
    return [...BackgroundCard.bgForm(),
      field('camera', sel.entity('camera'), 'Camera', 'Prints its snapshot'),
      field('image', sel.text(), 'Or image URL', 'Same origin (e.g. /local/…) or served with CORS'),
      row(field('cell', sel.number(4, 24, 1, 'px'), 'Dot spacing'), field('angle', sel.number(0, 90, 1, '°'), 'Screen angle'), field('loupe', sel.bool(), 'Loupe'))]
  }
  static defaults() { return { ...BackgroundCard.defaults(), cell: 9, angle: 45, loupe: true, speed: 1 } }
  static getStubConfig(hass) {
    const cam = hass && Object.keys(hass.states).find((x) => x.startsWith('camera.'))
    return cam ? { camera: cam } : { title: 'Halftone' }
  }
  watched() { return [...super.watched(), this.config.camera].filter(Boolean) }

  setup(w, h) {
    this.src = document.createElement('canvas'); this.src.width = Math.ceil(w); this.src.height = Math.ceil(h)
    this.sctx = this.src.getContext('2d', { willReadFrequently: true })
    this.paintSource(); this.loupe = { x: 0, y: 0, a: 0 }
  }
  onState() {
    const c = this.config, st = c.camera && this.hass && this.hass.states[c.camera]
    const url = st ? st.attributes.entity_picture : c.image
    if (url && (url !== this.url || Date.now() - (this.loaded || 0) > 10000)) this.load(url)
  }
  load(url) {
    this.url = url; this.loaded = Date.now()
    const img = new Image(); img.crossOrigin = 'anonymous'
    img.onload = () => { this.img = img; this.paintSource(); this.drawOnce() }
    img.src = url
  }
  paintSource() {
    if (!this.sctx) return
    const { width: w, height: h } = this.src, g = this.sctx
    g.clearRect(0, 0, w, h)
    if (this.img) {
      const s = Math.max(w / this.img.width, h / this.img.height)
      g.drawImage(this.img, (w - this.img.width * s) / 2, (h - this.img.height * s) / 2, this.img.width * s, this.img.height * s)
    } else {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h)
      const r = Math.min(w, h) * 0.38, cx = w * 0.62, cy = h * 0.52
      const grd = g.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.05, cx, cy, r)
      grd.addColorStop(0, '#fff'); grd.addColorStop(0.5, '#8a8a8a'); grd.addColorStop(1, '#111')
      g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill()
    }
    try { this.data = g.getImageData(0, 0, w, h).data } catch (_) { this.data = null }
  }
  lum(x, y) {
    const d = this.data, w = this.src.width
    if (!d) return 1
    const i = (Math.min(this.src.height - 1, Math.max(0, y | 0)) * w + Math.min(w - 1, Math.max(0, x | 0))) * 4
    return (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255
  }
  screen(ctx, cell, clip) {
    const { w, h } = this, ang = ((Number(this.config.angle) || 45) * Math.PI) / 180, co = Math.cos(ang), si = Math.sin(ang)
    const R = Math.hypot(w, h)
    for (let v = -R; v < R; v += cell) for (let u = -R; u < R; u += cell) {
      const x = w / 2 + u * co - v * si, y = h / 2 + u * si + v * co
      if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue
      if (clip && Math.hypot(x - clip.x, y - clip.y) > clip.r + cell) continue
      const r = (1 - this.lum(x, y)) * cell * 0.62
      if (r > 0.25) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill() }
    }
  }
  frame(ctx, t, dt, p) {
    const cell = Math.max(3, Number(this.config.cell) || 9), L = this.loupe
    ctx.fillStyle = this.ink(0.92)
    this.screen(ctx, cell)
    const on = this.config.loupe !== false && this.live && p.inside
    L.a += ((on ? 1 : 0) - L.a) * 0.2
    if (on) { L.x += (p.x - L.x) * 0.35; L.y += (p.y - L.y) * 0.35 }
    if (L.a > 0.02) {
      const r = 46 * L.a
      ctx.save(); ctx.beginPath(); ctx.arc(L.x, L.y, r, 0, Math.PI * 2); ctx.clip()
      ctx.fillStyle = this.dark ? '#18181b' : '#fff'; ctx.fillRect(L.x - r, L.y - r, r * 2, r * 2)
      ctx.fillStyle = this.ink(0.95); this.screen(ctx, cell / 2, { x: L.x, y: L.y, r })
      ctx.restore()
      ctx.strokeStyle = this.ink(0.5); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(L.x, L.y, r, 0, Math.PI * 2); ctx.stroke()
    }
  }
}

register(HalftoneBackground)
