/**
 * Kokonut Glitch Text → Lovelace.
 * Flat text that breaks into hard-shifted bands, with a thin red/cyan split
 * along the edges during a burst. Bursts every few seconds, on hover/tap, or
 * only when the value changes.
 *
 *   type: custom:kokonut-glitch-text
 *   entity: alarm_control_panel.home
 *   text: '{state}'
 *   trigger: idle | hover | change
 *   intensity: subtle | medium | strong
 *   accent: '#ef4444'       # leading channel (the other is cyan)
 */
import { TextCard, register, reducedMotion, sel, field, row } from './core.js'

const LEVELS = { subtle: { bands: 3, shift: 0.04, split: 1 }, medium: { bands: 5, shift: 0.08, split: 2 }, strong: { bands: 8, shift: 0.16, split: 3 } }

class GlitchText extends TextCard {
  static tag = 'kokonut-glitch-text'
  static cardName = 'Kokonut Glitch Text'
  static description = 'Text that glitches into shifted bands with a red/cyan split.'
  static sample = 'Signal Text'
  static form() { return TextCard.textForm([row(field('trigger', sel.choose(['idle', 'hover', 'change']), 'Glitch on'), field('intensity', sel.choose(['subtle', 'medium', 'strong']))), field('accent', sel.text(), 'Leading colour')]) }
  static defaults() { return { ...TextCard.defaults(), trigger: 'idle', intensity: 'medium' } }
  static getStubConfig() { return { text: 'Signal Text' } }
  textCss() {
    return `.g { position: relative; display: inline-block; }
.g .l { position: absolute; inset: 0; pointer-events: none; opacity: 0; }
.g.on .l { opacity: 1; }
.g .r { color: var(--g-accent, #ef4444); mix-blend-mode: screen; } .g .c { color: #22d3ee; mix-blend-mode: screen; }
:host(:not([dark])) .g .r, :host(:not([dark])) .g .c { mix-blend-mode: multiply; }`
  }
  body() { return '<span class="g"><span class="base"></span><span class="l r" aria-hidden="true"></span><span class="l c" aria-hidden="true"></span></span>' }
  setup() {
    if (this.config.accent) this.$('.k-card').style.setProperty('--g-accent', this.config.accent)
    const g = this.$('.g')
    if (this.config.trigger === 'hover') { g.addEventListener('pointerenter', () => this.burst()); g.addEventListener('click', () => this.burst()) }
  }
  connected() { if (this.config.trigger === 'idle' || !this.config.trigger) this.schedule() }
  disconnected() { clearTimeout(this.idleT); clearInterval(this.bt) }
  schedule() { clearTimeout(this.idleT); this.idleT = setTimeout(() => { this.burst(); this.schedule() }, 4000 + Math.random() * 5000) }

  show(text, first) {
    for (const el of this.$$('.base, .l')) el.textContent = text
    if (!first) this.burst()
  }
  burst() {
    if (reducedMotion()) return
    const lv = LEVELS[this.config.intensity] || LEVELS.medium, g = this.$('.g'), base = this.$('.base')
    const r = this.$('.r'), c = this.$('.c')
    clearInterval(this.bt)
    let n = 0
    g.classList.add('on')
    this.bt = setInterval(() => {
      n++
      const cuts = []
      for (let i = 0; i < lv.bands; i++) { const top = Math.random() * 100, h = 4 + Math.random() * 18; cuts.push([top, Math.min(100, top + h), (Math.random() - 0.5) * 2 * lv.shift]) }
      const clip = (k) => `polygon(${cuts.map(([a, b]) => `0% ${a}%, 100% ${a}%, 100% ${b}%, 0% ${b}%, 0% ${a}%`).join(', ')})`
      const shift = cuts[0][2]
      base.style.transform = `translateX(${(shift * 0.5).toFixed(3)}em)`
      r.style.clipPath = clip(); c.style.clipPath = clip()
      r.style.transform = `translateX(${(shift - lv.split * 0.012).toFixed(3)}em)`
      c.style.transform = `translateX(${(-shift + lv.split * 0.012).toFixed(3)}em)`
      if (n > 7) { clearInterval(this.bt); g.classList.remove('on'); base.style.transform = '' }
    }, 55)
  }
}

register(GlitchText)
