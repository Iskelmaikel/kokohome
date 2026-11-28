/**
 * Kokonut Dynamic Text → Lovelace.
 * Morphs one string into another: shared letters travel to their new places,
 * removed letters fall away, new letters land. Or "decode" (monospace cells
 * scramble and lock in left to right), or "cycle" through words.
 *
 *   type: custom:kokonut-dynamic-text
 *   entity: sensor.washing_machine_status   # morphs on every change
 *   text: '{state}'
 *   mode: morph | decode | cycle
 *   words: [Home, Away, Night]               # for cycle
 *   interval: 1800                           # ms per word
 */
import { TextCard, register, reducedMotion, escapeHtml, sel, field, row } from './core.js'

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=?'

class DynamicText extends TextCard {
  static tag = 'kokonut-dynamic-text'
  static cardName = 'Kokonut Dynamic Text'
  static description = 'Text that morphs, decodes or cycles whenever the value changes.'
  static sample = 'Dynamic'
  static form() {
    return TextCard.textForm([
      field('mode', sel.choose(['morph', 'decode', 'cycle'])),
      field('words', sel.text(), 'Words to cycle', null, { selector: { text: { multiple: true } } }),
      field('interval', sel.number(400, 20000, 100, 'ms'), 'Per word'),
    ])
  }
  static defaults() { return { ...TextCard.defaults(), mode: 'morph', interval: 1800 } }
  static getStubConfig() { return { mode: 'cycle', words: ['Home', 'Away', 'Night', 'Vacation'] } }
  textCss() {
    return `.line { position: relative; display: inline-block; white-space: pre; }
.ch { display: inline-block; white-space: pre; will-change: transform, opacity; }
.decode { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 0; }`
  }
  body() { return '<span class="line"></span>' }
  setup() {
    if (this.config.mode === 'cycle') {
      const words = (this.config.words || []).map(String)
      if (words.length) {
        let i = 0
        this.value = () => words[i % words.length]
        const tick = () => { i++; this.update(); this.timer = setTimeout(tick, Number(this.config.interval) || 1800) }
        this.timer = setTimeout(tick, (Number(this.config.interval) || 1800) * 1.6)
      }
    }
  }
  disconnected() { clearTimeout(this.timer); clearInterval(this.dec) }

  show(text, first) {
    const line = this.$('.line')
    if (first || reducedMotion()) { line.className = `line${this.config.mode === 'decode' ? ' decode' : ''}`; line.innerHTML = [...text].map((c) => `<span class="ch">${escapeHtml(c)}</span>`).join(''); return }
    if (this.config.mode === 'decode') return this.decode(line, text)
    this.morph(line, text)
  }

  morph(line, text) {
    const old = [...line.querySelectorAll('.ch:not(.gone)')]
    const from = old.map((el) => ({ el, ch: el.textContent, rect: el.getBoundingClientRect() }))
    const box = line.getBoundingClientRect()
    // Pair new letters with the nearest unused old copy of the same letter.
    const used = new Set(), next = []
    for (const ch of text) {
      const m = from.find((f) => !used.has(f) && f.ch === ch && ch !== ' ')
      if (m) used.add(m)
      next.push({ ch, from: m })
    }
    line.innerHTML = ''
    const els = next.map(({ ch }) => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; line.append(s); return s })
    const nbox = line.getBoundingClientRect()
    next.forEach(({ from: f }, i) => {
      const el = els[i]
      if (f) {
        const r = el.getBoundingClientRect()
        el.animate([{ transform: `translate(${f.rect.left - r.left}px, ${f.rect.top - r.top}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.22,1,.36,1)' })
      } else {
        el.animate([{ transform: 'translateY(-.6em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 140 + i * 18, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' })
      }
    })
    // Letters that are no longer needed fall away from where they were.
    for (const f of from) {
      if (used.has(f)) continue
      const g = document.createElement('span'); g.className = 'ch gone'; g.textContent = f.ch
      g.style.cssText = `position:absolute;left:${f.rect.left - nbox.left}px;top:${f.rect.top - nbox.top}px`
      line.append(g)
      g.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(.9em) rotate(${(Math.random() - 0.5) * 40}deg)`, opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' }).finished.then(() => g.remove(), () => g.remove())
    }
    void box
  }

  decode(line, text) {
    clearInterval(this.dec)
    line.className = 'line decode'
    const chars = [...text]
    line.innerHTML = chars.map(() => '<span class="ch"></span>').join('')
    const cells = [...line.children]
    let locked = 0, frame = 0
    this.dec = setInterval(() => {
      frame++
      if (frame % 2 === 0 && locked < chars.length) locked++
      cells.forEach((c, i) => { c.textContent = i < locked || chars[i] === ' ' ? chars[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0] })
      if (locked >= chars.length) clearInterval(this.dec)
    }, 40)
  }
}

register(DynamicText)
