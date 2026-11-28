/**
 * Kokonut Rain Glass Background → Lovelace.
 * A view through a rainy window: drops gather and run down the glass, each
 * one a small lens on the view behind. Dragging wipes the fog off the glass,
 * and it slowly fogs up again.
 *
 *   type: custom:kokonut-rain-glass-background
 *   camera: camera.backyard     # view from a camera snapshot, or
 *   image: /local/garden.jpg    # an image (same origin or CORS)
 *   rain: 1                     # how hard it rains
 *   title: '{sensor.outside_temperature}'
 */
import { BackgroundCard, register, seeded, sel, field, row } from './core.js'

class RainGlassBackground extends BackgroundCard {
  static tag = 'kokonut-rain-glass-background'
  static cardName = 'Kokonut Rain Glass Background'
  static description = 'A view through a rainy window; drag to wipe the fog off the glass.'
  static form() {
    return [...BackgroundCard.bgForm(), field('camera', sel.entity('camera'), 'Camera', 'The view behind the glass'),
      field('image', sel.text(), 'Or image URL'), row(field('rain', sel.number(0, 3, 0.1), 'Rain'))]
  }
  static defaults() { return { ...BackgroundCard.defaults(), rain: 1 } }
  static getStubConfig(hass) {
    const w = hass && Object.keys(hass.states).find((x) => x.startsWith('weather.'))
    const cam = hass && Object.keys(hass.states).find((x) => x.startsWith('camera.'))
    return { ...(cam ? { camera: cam } : {}), ...(w ? { title: `{${w}}` } : { title: 'Rainy day' }) }
  }
  watched() { return [...super.watched(), this.config.camera].filter(Boolean) }
  bgCss() { return `.over h2, .over .state { color: #fff; text-shadow: 0 2px 12px rgb(0 0 0/.45); } .over p { color: #e4e4e7; }` }

  setup(w, h) {
    const mk = () => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c }
    this.sharp = mk(); this.blur = mk(); this.fog = mk(); this.comp = mk()
    const f = this.fog.getContext('2d'); f.fillStyle = '#000'; f.fillRect(0, 0, w, h)
    this.rand = seeded(4)
    this.beads = Array.from({ length: Math.round((w * h) / 2600) }, () => ({ x: this.rand() * w, y: this.rand() * h, r: 0.8 + this.rand() * 2.4 }))
    this.drops = []
    this.paintView()
  }
  onState() {
    const c = this.config, st = c.camera && this.hass && this.hass.states[c.camera]
    const url = st ? st.attributes.entity_picture : c.image
    if (url && (url !== this.url || Date.now() - (this.loaded || 0) > 15000)) {
      this.url = url; this.loaded = Date.now()
      const img = new Image(); img.crossOrigin = 'anonymous'
      img.onload = () => { this.img = img; this.paintView(); this.drawOnce() }
      img.src = url
    }
  }
  paintView() {
    if (!this.sharp) return
    const { width: w, height: h } = this.sharp, g = this.sharp.getContext('2d')
    if (this.img) { const s = Math.max(w / this.img.width, h / this.img.height); g.drawImage(this.img, (w - this.img.width * s) / 2, (h - this.img.height * s) / 2, this.img.width * s, this.img.height * s) } else {
      // No view given: dusk city lights.
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#1e293b'); sky.addColorStop(1, '#475569'); g.fillStyle = sky; g.fillRect(0, 0, w, h)
      const r = seeded(8)
      for (let i = 0; i < 60; i++) { const x = r() * w, y = h * 0.35 + r() * h * 0.65, rad = 6 + r() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, rad); const hue = [38, 48, 200, 12][i % 4]; gr.addColorStop(0, `hsla(${hue},95%,70%,.9)`); gr.addColorStop(1, `hsla(${hue},95%,60%,0)`); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2) }
    }
    const b = this.blur.getContext('2d'); b.clearRect(0, 0, w, h); b.filter = 'blur(14px) brightness(1.08) saturate(.8)'; b.drawImage(this.sharp, 0, 0); b.filter = 'none'
    b.fillStyle = 'rgba(255,255,255,.12)'; b.fillRect(0, 0, w, h)
  }
  frame(ctx, t, dt, p) {
    const { w, h } = this, rain = Number(this.config.rain ?? 1)
    const fg = this.fog.getContext('2d')
    // Wipe while dragging; the glass fogs up again slowly.
    if (this.live && p.down) { fg.globalCompositeOperation = 'destination-out'; fg.lineCap = 'round'; fg.lineWidth = 46; fg.beginPath(); fg.moveTo(p.x - p.vx, p.y - p.vy); fg.lineTo(p.x, p.y); fg.stroke(); fg.globalCompositeOperation = 'source-over' }
    if (dt) { fg.fillStyle = `rgba(0,0,0,${0.004 * (dt * 60)})`; fg.fillRect(0, 0, w, h) }
    const cg = this.comp.getContext('2d'); cg.clearRect(0, 0, w, h); cg.drawImage(this.blur, 0, 0); cg.globalCompositeOperation = 'destination-in'; cg.drawImage(this.fog, 0, 0); cg.globalCompositeOperation = 'source-over'
    ctx.drawImage(this.sharp, 0, 0, w, h); ctx.drawImage(this.comp, 0, 0, w, h)
    // Running drops.
    if (dt && this.rand() < 0.05 * rain) this.drops.push({ x: this.rand() * w, y: -6, r: 2.5 + this.rand() * 3, v: 30 + this.rand() * 80, trail: [] })
    for (const d of this.drops) {
      if (dt) { d.v += (this.rand() - 0.45) * 30; d.y += Math.max(10, d.v) * dt; d.x += Math.sin(d.y * 0.05 + d.r) * 0.3; if (this.rand() < 0.3) d.trail.push({ x: d.x, y: d.y, r: d.r * 0.35 }) }
      if (d.trail.length > 40) d.trail.shift()
    }
    this.drops = this.drops.filter((d) => d.y < h + 10)
    const lens = (x, y, r) => {
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip()
      // A drop flips and shrinks the view behind it, like a lens.
      ctx.translate(x, y); ctx.scale(-0.5, -0.5); ctx.drawImage(this.sharp, -x, -y, w, h); ctx.restore()
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(x, y + 0.5, r, 0.2, Math.PI - 0.2); ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.4, Math.max(0.5, r * 0.22), 0, Math.PI * 2); ctx.fill()
    }
    for (const b of this.beads) lens(b.x, b.y, b.r)
    for (const d of this.drops) { for (const s of d.trail) lens(s.x, s.y, s.r); lens(d.x, d.y, d.r) }
  }
}

register(RainGlassBackground)
