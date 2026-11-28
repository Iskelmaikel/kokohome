/**
 * Kokonut Plucked Text → Lovelace.
 * A headline resting on a string you can pluck, strum and let ring. The
 * string is a damped wave equation; each letter rides the string under it.
 *
 *   type: custom:kokonut-plucked-text
 *   text: Pluck me         # or {state}
 *   tension: 1
 */
import { TextCard, register, clamp, reducedMotion, escapeHtml, sel, field } from './core.js'

const N = 80

class PluckedText extends TextCard {
  static tag = 'kokonut-plucked-text'
  static cardName = 'Kokonut Plucked Text'
  static description = 'A headline on a string you can pluck and strum.'
  static sample = 'Pluck me'
  static form() { return TextCard.textForm([field('tension', sel.number(0.3, 2, 0.1), 'Tension')]) }
  static defaults() { return { ...TextCard.defaults(), size: 48, tension: 1 } }
  static getStubConfig() { return { text: 'Pluck me' } }
  textCss() {
    return `.stage { position: relative; padding: .35em 0 .45em; touch-action: pan-y; cursor: grab; user-select: none; }
.stage:active { cursor: grabbing; }
.word { position: relative; display: inline-block; white-space: pre; }
.lt { display: inline-block; white-space: pre; will-change: transform; }
svg.str { position: absolute; left: 0; width: 100%; height: 3em; top: calc(100% - 1.9em); overflow: visible; pointer-events: none; }
svg.str path { fill: none; stroke: var(--k-fg-3); stroke-width: 1.5; }`
  }
  body() { return '<div class="stage"><span class="word"></span><svg class="str" aria-hidden="true"><path/></svg></div>' }
  setup() {
    this.y = new Float32Array(N); this.v = new Float32Array(N); this.grab = -1
    const st = this.$('.stage')
    const at = (e) => { const r = st.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), e.clientY - (r.top + r.height - this.restY())] }
    st.addEventListener('pointerdown', (e) => { const [u, dy] = at(e); this.grab = Math.round(u * (N - 1)); this.hold = dy; st.setPointerCapture(e.pointerId); this.kick() })
    st.addEventListener('pointermove', (e) => {
      const [u, dy] = at(e)
      if (this.grab >= 0) { this.grab = Math.round(u * (N - 1)); this.hold = clamp(dy, -60, 60); this.kick() }
      else if (e.buttons === 0 && e.pointerType === 'mouse') { const i = Math.round(u * (N - 1)); if (Math.abs(dy) < 12 && i > 0 && i < N - 1) { this.v[i] += (e.movementY || 0) * 0.6; this.kick() } }
    })
    const let_go = () => { this.grab = -1; this.kick() }
    st.addEventListener('pointerup', let_go); st.addEventListener('pointercancel', let_go)
  }
  restY() { return this.$('.stage').getBoundingClientRect().height * 0.42 }
  show(text) { this.$('.word').innerHTML = [...text].map((c) => `<span class="lt">${escapeHtml(c)}</span>`).join(''); this.paint() }
  kick() {
    if (this.raf || reducedMotion()) return
    const step = () => {
      const k = 0.5 * (Number(this.config.tension) || 1), y = this.y, v = this.v
      for (let s = 0; s < 3; s++) {
        if (this.grab > 0 && this.grab < N - 1) { for (let i = 1; i < N - 1; i++) { const d = Math.abs(i - this.grab) / (N / 3); if (d < 1) y[i] += (this.hold * (1 - d) - y[i]) * 0.35 } }
        for (let i = 1; i < N - 1; i++) v[i] += (y[i - 1] + y[i + 1] - 2 * y[i]) * k
        for (let i = 1; i < N - 1; i++) { v[i] *= 0.992; y[i] += v[i] * 0.5 }
      }
      this.paint()
      let energy = 0; for (let i = 0; i < N; i++) energy += Math.abs(v[i]) + Math.abs(y[i]) * 0.1
      this.raf = this.grab >= 0 || energy > 0.6 ? requestAnimationFrame(step) : 0
      if (!this.raf) { this.y.fill(0); this.v.fill(0); this.paint() }
    }
    this.raf = requestAnimationFrame(step)
  }
  disconnected() { cancelAnimationFrame(this.raf); this.raf = 0 }
  paint() {
    const st = this.$('.stage'), r = st.getBoundingClientRect(), svg = this.$('svg.str')
    if (!r.width) return
    const sr = svg.getBoundingClientRect(), base = sr.height / 2
    let d = ''
    for (let i = 0; i < N; i++) d += `${i ? 'L' : 'M'}${((i / (N - 1)) * sr.width).toFixed(1)} ${(base + this.y[i]).toFixed(1)}`
    this.$('svg.str path').setAttribute('d', d)
    for (const l of this.$$('.lt')) {
      const lr = l.getBoundingClientRect(), u = (lr.left + lr.width / 2 - r.left) / r.width
      const f = u * (N - 1), i = clamp(Math.floor(f), 0, N - 2), t = f - i, off = this.y[i] * (1 - t) + this.y[i + 1] * t
      const slope = (this.y[i + 1] - this.y[i]) / (sr.width / (N - 1))
      l.style.transform = `translateY(${off.toFixed(2)}px) rotate(${(Math.atan(slope) * 57).toFixed(2)}deg)`
    }
  }
}

register(PluckedText)
