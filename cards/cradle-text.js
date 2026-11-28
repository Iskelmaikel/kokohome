/**
 * Kokonut Cradle Text → Lovelace.
 * A headline hung like a Newton's cradle: pull an end letter out and let go,
 * and the knock clacks through the word to the letter on the other side.
 *
 *   type: custom:kokonut-cradle-text
 *   text: Cradle          # or {state}
 */
import { TextCard, register, clamp, reducedMotion, escapeHtml } from './core.js'

const G = 2200, MAXA = 0.9

class CradleText extends TextCard {
  static tag = 'kokonut-cradle-text'
  static cardName = 'Kokonut Cradle Text'
  static description = "A headline hung like a Newton's cradle: knock a letter and it clacks through."
  static sample = 'Cradle'
  static form() { return TextCard.textForm() }
  static defaults() { return { ...TextCard.defaults(), size: 52 } }
  static getStubConfig() { return { text: 'Cradle' } }
  textCss() {
    return `.rig { position: relative; display: inline-flex; justify-content: center; padding-top: 1.6em; touch-action: none; user-select: none; }
.rig::before { content: ''; position: absolute; top: 0; left: -.2em; right: -.2em; height: .08em; border-radius: 1em; background: var(--k-fg-3); }
.bob { position: relative; display: inline-block; white-space: pre; transform-origin: 50% -1.6em; cursor: grab; }
.bob::before { content: ''; position: absolute; left: 50%; bottom: 100%; width: 1px; height: 1.6em; background: var(--k-fg-3); }
.bob.sp::before { display: none; }`
  }
  body() { return '<div class="rig"></div>' }
  setup() {
    const rig = this.$('.rig')
    rig.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.bob'); if (!b) return
      this.drag = { i: +b.dataset.i }; rig.setPointerCapture(e.pointerId)
    })
    rig.addEventListener('pointermove', (e) => {
      if (!this.drag) return
      const s = this.state[this.drag.i], el = this.bobs[this.drag.i], rr = rig.getBoundingClientRect()
      const px = rr.left + el.offsetLeft + el.offsetWidth / 2, py = rr.top
      s.a = clamp(Math.atan2(e.clientX - px, Math.max(10, e.clientY - py)), -MAXA, MAXA); s.w = 0
      this.paint(); this.kick()
    })
    const up = () => { this.drag = null; this.kick() }
    rig.addEventListener('pointerup', up); rig.addEventListener('pointercancel', up)
  }
  len() { return parseFloat(getComputedStyle(this.$('.rig')).fontSize) * 2.1 }
  show(text) {
    this.$('.rig').innerHTML = [...text].map((c, i) => `<span class="bob${c === ' ' ? ' sp' : ''}" data-i="${i}">${escapeHtml(c)}</span>`).join('')
    this.bobs = this.$$('.bob'); this.state = this.bobs.map(() => ({ a: 0, w: 0 }))
  }
  kick() {
    if (this.raf || reducedMotion()) return
    let last = performance.now()
    const step = (now) => {
      const dt = Math.min(0.03, (now - last) / 1000); last = now
      const L = this.len(), S = this.state, sub = 8
      for (let k = 0; k < sub; k++) {
        const h = dt / sub
        S.forEach((s, i) => { if (this.drag && this.drag.i === i) return; s.w += (-G / L) * Math.sin(s.a) * h; s.w *= 0.9995; s.a += s.w * h })
        // Neighbouring bobs touch at rest; a collision swaps their speeds.
        for (let i = 0; i < S.length - 1; i++) {
          const a = S[i], b = S[i + 1]
          if (a.a > b.a + 1e-4) { const m = (a.a + b.a) / 2; a.a = m; b.a = m; if (a.w > b.w) { const t = a.w; a.w = b.w; b.w = t } }
        }
      }
      this.paint()
      const moving = this.drag || S.some((s) => Math.abs(s.w) > 0.02 || Math.abs(s.a) > 0.004)
      this.raf = moving ? requestAnimationFrame(step) : 0
      if (!moving) { S.forEach((s) => { s.a = 0; s.w = 0 }); this.paint() }
    }
    this.raf = requestAnimationFrame(step)
  }
  disconnected() { cancelAnimationFrame(this.raf); this.raf = 0 }
  paint() { this.bobs.forEach((b, i) => { b.style.transform = `rotate(${(-this.state[i].a * 57.3).toFixed(2)}deg)` }) }
}

register(CradleText)
