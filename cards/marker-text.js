/**
 * Kokonut Marker Text → Lovelace.
 * Text with hand-drawn marks that draw themselves in reading order when the
 * card scrolls into view (and again when the value changes).
 *
 *   type: custom:kokonut-marker-text
 *   text: 'Bins go out ==tonight==. The ((recycling)) is __full__, not ~~empty~~. [[{sensor.bin_days}]]'
 *   marker: '#facc15'        # highlight colour; lines use the pen colour
 *   pen: '#ef4444'
 *
 * Marks: ==highlight==  __underline__  ((circle))  [[box]]  ~~strike~~
 */
import { TextCard, register, escapeHtml, reducedMotion, seeded, sel, field, row } from './core.js'

const MARKS = [['==', 'hl'], ['__', 'ul'], ['((', 'ci', '))'], ['[[', 'bx', ']]'], ['~~', 'st']]

class MarkerText extends TextCard {
  static tag = 'kokonut-marker-text'
  static cardName = 'Kokonut Marker Text'
  static description = 'Text with hand-drawn highlights, underlines, circles, boxes and strikes.'
  static sample = 'Mark ==this== and ((that))'
  static form() { return TextCard.textForm([row(field('marker', sel.text(), 'Highlight colour'), field('pen', sel.text(), 'Pen colour'))]) }
  static defaults() { return { ...TextCard.defaults(), size: 28, marker: '#fde047', pen: '#ef4444' } }
  static getStubConfig() { return { text: 'Bins go out ==tonight==, the ((green)) one is __full__.' } }
  textCss() {
    return `.mk { position: relative; display: inline-block; max-width: 100%; line-height: 1.5; }
.m { position: relative; white-space: pre-wrap; }
svg.ink { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
svg.ink path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
.hl-under { mix-blend-mode: multiply; } :host([dark]) .hl-under { mix-blend-mode: screen; opacity: .55; }`
  }
  body() { return '<span class="mk"></span>' }
  setup() {
    this.io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !this.drawn) this.draw() }, { threshold: 0.4 })
    this.io.observe(this)
  }
  disconnected() { this.io && this.io.disconnect() }
  parse(text) {
    // Split into plain runs and marked runs.
    const out = []; let s = text
    while (s.length) {
      let best = null
      for (const [open, kind, close = open] of MARKS) { const i = s.indexOf(open); if (i >= 0 && (!best || i < best.i)) { const j = s.indexOf(close, i + open.length); if (j > i) best = { i, j, open, close, kind } } }
      if (!best) { out.push({ t: s }); break }
      if (best.i) out.push({ t: s.slice(0, best.i) })
      out.push({ t: s.slice(best.i + best.open.length, best.j), kind: best.kind })
      s = s.slice(best.j + best.close.length)
    }
    return out
  }
  show(text) {
    const parts = this.parse(text)
    this.$('.mk').innerHTML = parts.map((p) => (p.kind ? `<span class="m" data-k="${p.kind}">${escapeHtml(p.t)}</span>` : escapeHtml(p.t))).join('') + '<svg class="ink" aria-hidden="true"></svg>'
    this.$('.sr').textContent = parts.map((p) => p.t).join('')
    this.drawn = false
    if (this.isConnected && this.getBoundingClientRect().top < innerHeight) requestAnimationFrame(() => this.draw())
  }
  draw() {
    this.drawn = true
    const svg = this.$('svg.ink'), box = this.$('.mk').getBoundingClientRect(), r = seeded(17)
    const j = (v, a = 2) => v + (r() - 0.5) * a
    const c = this.config
    let html = '', order = 0
    for (const el of this.$$('.m')) {
      for (const q of el.getClientRects()) {
        const x = q.left - box.left, y = q.top - box.top, w = q.width, h = q.height
        let d = '', stroke = c.pen, width = 2.2, cls = ''
        switch (el.dataset.k) {
          case 'hl': d = `M${j(x - 3)} ${j(y + h * 0.6)} C${x + w * 0.3} ${j(y + h * 0.55)} ${x + w * 0.7} ${j(y + h * 0.65)} ${j(x + w + 3)} ${j(y + h * 0.58)}`; stroke = c.marker; width = h * 0.75; cls = 'hl-under'; break
          case 'ul': d = `M${j(x - 2)} ${j(y + h * 0.95)} Q${x + w / 2} ${j(y + h * 1.05, 4)} ${j(x + w + 2)} ${j(y + h * 0.92)}`; break
          case 'st': d = `M${j(x - 3)} ${j(y + h * 0.55)} L${j(x + w + 3)} ${j(y + h * 0.5)}`; break
          case 'bx': d = `M${j(x - 4)} ${j(y)} L${j(x + w + 4)} ${j(y - 1)} L${j(x + w + 5)} ${j(y + h + 1)} L${j(x - 3)} ${j(y + h + 2)} Z`; width = 1.8; break
          case 'ci': { const cx = x + w / 2, cy = y + h / 2, rx = w / 2 + 10, ry = h / 2 + 5; d = `M${cx + rx} ${cy}`; for (let a = 0.3; a <= Math.PI * 2 + 0.6; a += 0.3) d += ` L${j(cx + Math.cos(a) * rx * (1 + a * 0.01), 1.5)} ${j(cy + Math.sin(a) * ry, 1.5)}`; break }
        }
        html += `<path class="${cls}" d="${d}" stroke="${escapeHtml(stroke)}" stroke-width="${width.toFixed(1)}" data-o="${order++}"/>`
      }
    }
    svg.innerHTML = html
    // Highlights sit under the text, pens over it.
    for (const p of svg.querySelectorAll('path')) {
      const len = p.getTotalLength(), delay = +p.dataset.o * 260
      if (reducedMotion()) continue
      p.style.strokeDasharray = `${len}`; p.style.strokeDashoffset = `${len}`
      p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 420, delay, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' })
    }
    svg.style.zIndex = '0'; for (const m of this.$$('.m')) m.style.zIndex = '1'
  }
}

register(MarkerText)
