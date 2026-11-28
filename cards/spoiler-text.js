/**
 * Kokonut Spoiler Text → Lovelace.
 * Hides text under drifting specks, like a chat spoiler. A tap blows the
 * specks away from your finger and reveals the text; it covers itself again
 * after a while. Handy for a Wi-Fi password or an alarm code on a dashboard.
 *
 *   type: custom:kokonut-spoiler-text
 *   text: 'Guest Wi-Fi: {input_text.guest_wifi}'
 *   hide_after: 10        # seconds; 0 keeps it revealed
 */
import { TextCard, register, reducedMotion, sel, field } from './core.js'

class SpoilerText extends TextCard {
  static tag = 'kokonut-spoiler-text'
  static cardName = 'Kokonut Spoiler Text'
  static description = 'Text hidden under drifting specks; tap to blow them away.'
  static sample = 'Tap to reveal'
  static form() { return TextCard.textForm([field('hide_after', sel.number(0, 600, 1, 's'), 'Cover again after', '0 keeps it revealed')]) }
  static defaults() { return { ...TextCard.defaults(), size: 22, hide_after: 10 } }
  static getStubConfig() { return { text: 'The code is 4821' } }
  textCss() {
    return `.sp { position: relative; display: inline-block; cursor: pointer; padding: .1em .2em; border-radius: .3em; }
.sp .t { transition: opacity .35s, filter .35s; }
.sp.hidden .t { opacity: 0; filter: blur(6px); }
.sp canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }`
  }
  body() { return '<span class="sp hidden" role="button" tabindex="0" aria-label="Reveal hidden text"><span class="t"></span><canvas aria-hidden="true"></canvas></span>' }
  setup() {
    const sp = this.$('.sp')
    const reveal = (x, y) => { if (sp.classList.contains('hidden')) this.blow(x, y) }
    sp.addEventListener('click', (e) => { const r = sp.getBoundingClientRect(); reveal(e.clientX - r.left, e.clientY - r.top) })
    sp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const r = sp.getBoundingClientRect(); reveal(r.width / 2, r.height / 2) } })
    this.ro = new ResizeObserver(() => this.seed()); this.ro.observe(sp)
  }
  show(text) { this.$('.t').textContent = text; this.$('.sr').textContent = 'Hidden text'; this.seed() }
  seed() {
    const cv = this.$('canvas'), r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1)
    if (!r.width) return
    cv.width = r.width * dpr; cv.height = r.height * dpr; this.cw = r.width; this.chh = r.height
    this.ctx = cv.getContext('2d'); this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.specks = Array.from({ length: Math.round(r.width * r.height / 9) }, () => ({ x: Math.random() * r.width, y: Math.random() * r.height, vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 8, a: 0.4 + Math.random() * 0.6, gone: false }))
    this.kick()
  }
  blow(x, y) {
    for (const s of this.specks) { const dx = s.x - x, dy = s.y - y, d = Math.hypot(dx, dy) || 1; const f = 260 + Math.random() * 220; s.vx = (dx / d) * f; s.vy = (dy / d) * f; s.gone = true }
    const sp = this.$('.sp'); sp.classList.remove('hidden'); sp.setAttribute('aria-label', 'Hidden text revealed')
    this.$('.sr').textContent = this.shown
    clearTimeout(this.hideT)
    const after = Number(this.config.hide_after ?? 10)
    if (after > 0) this.hideT = setTimeout(() => { sp.classList.add('hidden'); sp.setAttribute('aria-label', 'Reveal hidden text'); this.$('.sr').textContent = 'Hidden text'; this.seed() }, after * 1000)
  }
  kick() {
    if (this.raf) return
    let last = performance.now()
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const c = this.ctx, fg = this.hasAttribute('dark') ? '244,244,245' : '24,24,27'
      c.clearRect(0, 0, this.cw, this.chh)
      let any = false
      for (const s of this.specks) {
        if (s.gone) { s.a -= dt * 2.2; if (s.a <= 0) continue } else if (!reducedMotion()) { s.vx += (Math.random() - 0.5) * 30 * dt; s.vy += (Math.random() - 0.5) * 30 * dt; s.vx *= 0.98; s.vy *= 0.98; if (s.x < 0 || s.x > this.cw) s.vx *= -1; if (s.y < 0 || s.y > this.chh) s.vy *= -1 }
        s.x += s.vx * dt; s.y += s.vy * dt; any = true
        c.fillStyle = `rgba(${fg},${Math.max(0, s.a).toFixed(2)})`; c.fillRect(s.x, s.y, 1.3, 1.3)
      }
      this.raf = any && this.isConnected && !reducedMotion() ? requestAnimationFrame(step) : 0
    }
    this.raf = requestAnimationFrame(step)
  }
  disconnected() { cancelAnimationFrame(this.raf); this.raf = 0; clearTimeout(this.hideT); this.ro && this.ro.disconnect() }
}

register(SpoilerText)
