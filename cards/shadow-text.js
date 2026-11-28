/**
 * Kokonut Shadow Text → Lovelace.
 * Each letter casts a long, soft shadow whose direction follows the clock,
 * like a sundial: long to the west in the morning, short at noon, long to the
 * east in the evening. Bring your pointer close and the letters behave like a
 * lamp lights them instead. With `sun: sun.sun` it follows the real sun.
 *
 *   type: custom:kokonut-shadow-text
 *   text: '{sensor.time}'
 *   sun: sun.sun            # optional: use the sun's azimuth and elevation
 */
import { TextCard, register, clamp, escapeHtml, sel, field } from './core.js'

class ShadowText extends TextCard {
  static tag = 'kokonut-shadow-text'
  static cardName = 'Kokonut Shadow Text'
  static description = 'A headline whose long shadows follow the time of day, like a sundial.'
  static sample = 'Sundial'
  static form() { return TextCard.textForm([field('sun', sel.entity('sun'), 'Sun', 'Use the real sun position instead of the clock')]) }
  static defaults() { return { ...TextCard.defaults(), size: 56 } }
  static getStubConfig(hass) { return { text: 'Sundial', ...(hass && hass.states['sun.sun'] ? { sun: 'sun.sun' } : {}) } }
  watched() { return [...super.watched(), this.config.sun].filter(Boolean) }
  textCss() { return '.sh { display: inline-block; font-weight: 800; } .lt { display: inline-block; white-space: pre; transition: text-shadow .25s linear; }' }
  body() { return '<span class="sh"></span>' }
  setup() {
    const card = this.$('.k-card')
    card.addEventListener('pointermove', (e) => { this.lamp = { x: e.clientX, y: e.clientY }; this.paint() })
    card.addEventListener('pointerleave', () => { this.lamp = null; this.paint() })
  }
  connected() { clearInterval(this.iv); this.iv = setInterval(() => this.paint(), 60000) }
  disconnected() { clearInterval(this.iv) }
  show(text) { this.$('.sh').innerHTML = [...text].map((c) => `<span class="lt">${escapeHtml(c)}</span>`).join(''); this.paint() }
  update(old) { super.update(old); this.paint() }

  /** Sun direction: azimuth (0 = north, 90 = east) and elevation in degrees. */
  sunPos() {
    const s = this.config.sun && this.hass && this.hass.states[this.config.sun]
    if (s && s.attributes.azimuth != null) return { az: s.attributes.azimuth, el: s.attributes.elevation }
    const d = new Date(), h = d.getHours() + d.getMinutes() / 60
    return { az: 90 + ((h - 6) / 12) * 180, el: 60 * Math.sin(((h - 6) / 12) * Math.PI) }
  }
  paint() {
    const els = this.$$('.lt'); if (!els.length) return
    const dark = this.hasAttribute('dark'), col = dark ? '0 0 0' : '24 24 27'
    if (this.lamp) {
      for (const el of els) {
        const r = el.getBoundingClientRect(), dx = r.left + r.width / 2 - this.lamp.x, dy = r.top + r.height / 2 - this.lamp.y
        const d = Math.hypot(dx, dy) || 1, len = clamp(1800 / d, 2, 40)
        el.style.textShadow = this.trail(dx / d, dy / d, len, col)
      }
      return
    }
    const { az, el: elev } = this.sunPos()
    if (elev <= 0) { for (const e of els) e.style.textShadow = `0 0 .35em rgb(${dark ? '96 165 250' : '59 130 246'}/.35)`; return }
    // Shadows point away from the sun: east sun throws them west (left).
    const a = ((az + 180) * Math.PI) / 180, dx = Math.sin(a), dy = 0.35 + 0.25 * Math.cos(a)
    const len = clamp(36 / Math.tan((Math.max(elev, 6) * Math.PI) / 180), 3, 60)
    const t = this.trail(dx, dy, len, col)
    for (const e of els) e.style.textShadow = t
  }
  trail(dx, dy, len, col) {
    const steps = 14, out = []
    for (let i = 1; i <= steps; i++) { const k = (i / steps) * len; out.push(`${(dx * k).toFixed(1)}px ${(dy * k).toFixed(1)}px ${(i * 0.4).toFixed(1)}px rgb(${col}/${(0.16 * (1 - i / steps) + 0.02).toFixed(3)})`) }
    return out.join(',')
  }
}

register(ShadowText)
