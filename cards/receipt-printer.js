/**
 * Kokonut Receipt Printer → Lovelace.
 * A thermal receipt that prints out of a slot when it scrolls into view, line
 * by line. Each line can be a fixed amount or an entity × price (energy kWh ×
 * tariff, say). Pull the receipt down to tear it off and run an action, or
 * tap "Reprint".
 *
 *   type: custom:kokonut-receipt-printer
 *   title: Energy today
 *   currency: €
 *   lines:
 *     - { name: Electricity, entity: sensor.energy_today, price: 0.27 }
 *     - { name: Gas, entity: sensor.gas_today, price: 1.35 }
 *     - { name: Fixed costs, amount: 0.92 }
 *   footer: Thank you for saving energy
 *   tear_action: { action: navigate, navigation_path: /energy }
 */
import { KokoCard, register, runAction, escapeHtml, haptic, clamp, reducedMotion, sel, field, row } from './core.js'

class ReceiptPrinter extends KokoCard {
  static tag = 'kokonut-receipt-printer'
  static cardName = 'Kokonut Receipt Printer'
  static description = 'A thermal receipt that prints line by line; pull to tear it off.'
  static form() {
    return [
      row(field('title', sel.text(), 'Title'), field('currency', sel.text(), 'Currency')),
      field('lines', sel.list({ name: ['Line', sel.text(), true], entity: ['Quantity entity', sel.entity()], price: ['Unit price', sel.number(0, 100000, 0.001)], amount: ['Fixed amount', sel.number(-100000, 100000, 0.01)] }, 'name'), 'Lines'),
      field('footer', sel.text(), 'Footer'),
      field('tear_action', sel.action(), 'When torn off'),
    ]
  }
  static defaults() { return { title: 'Receipt', currency: '€', footer: 'Thank you', lines: [] } }
  static getStubConfig(hass) {
    const e = hass && Object.keys(hass.states).find((x) => x.startsWith('sensor.') && /energy|kwh/i.test(x + (hass.states[x].attributes.unit_of_measurement || '')))
    return { title: 'Energy today', lines: [...(e ? [{ name: 'Electricity', entity: e, price: 0.27 }] : []), { name: 'Fixed costs', amount: 0.92 }] }
  }
  validate(c) { if (c.lines && !Array.isArray(c.lines)) throw new Error('lines must be a list') }
  watched() { return (this.config.lines || []).map((l) => l && l.entity).filter(Boolean) }
  css() {
    return `.k-card { padding: 14px 14px 0; overflow: hidden; }
.slot { position: relative; height: 14px; margin: 0 6px; border-radius: 7px; background: #27272a; box-shadow: inset 0 3px 4px rgb(0 0 0/.6); z-index: 2; }
:host([dark]) .slot { background: #09090b; }
.clip { position: relative; margin: -7px 18px 0; overflow: hidden; }
.paper { position: relative; padding: 18px 16px 26px; background: #fdfdfb; color: #27272a; font: 13px/1.55 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; transform: translateY(-100%); box-shadow: 0 6px 14px -6px rgb(0 0 0/.25); touch-action: none; cursor: grab;
  -webkit-mask: linear-gradient(#000 calc(100% - 8px), transparent 0), conic-gradient(from 135deg at 50% 100%, #000 90deg, transparent 0) 0 100%/12px 8px repeat-x;
  mask: linear-gradient(#000 calc(100% - 8px), transparent 0), conic-gradient(from 135deg at 50% 100%, #000 90deg, transparent 0) 0 100%/12px 8px repeat-x; }
.paper::before { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(transparent 0 3px, rgb(0 0 0/.012) 3px 4px); pointer-events: none; }
.t { text-align: center; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.d { text-align: center; color: #71717a; font-size: 11px; margin-bottom: 8px; }
.hr { border-top: 1px dashed #a1a1aa; margin: 8px 0; }
.ln { display: flex; gap: 8px; opacity: 0; }
.ln .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ln .q { color: #71717a; font-size: 11px; }
.ln.on { opacity: 1; }
.tot { display: flex; font-weight: 700; font-size: 15px; }
.tot span:first-child { flex: 1; }
.ft { text-align: center; color: #71717a; font-size: 11px; margin-top: 8px; }
.bar { height: 26px; margin-top: 10px; background: repeating-linear-gradient(90deg, #27272a 0 2px, transparent 2px 3px, #27272a 3px 4px, transparent 4px 7px, #27272a 7px 10px, transparent 10px 11px); opacity: .85; }
.act { display: flex; justify-content: center; padding: 10px 0 12px; }
.act button { border: 0; background: none; color: var(--k-fg-3); font: 500 12px/1 inherit; cursor: pointer; }
.hint { position: absolute; left: 0; right: 0; bottom: 6px; text-align: center; font-size: 10px; color: #a1a1aa; letter-spacing: .08em; }`
  }
  render() {
    const c = this.config, lines = c.lines || []
    const date = new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    return `<div class="k-card"><div class="slot"></div><div class="clip"><div class="paper" role="group" aria-label="${escapeHtml(c.title)}">
<div class="t">${escapeHtml(c.title)}</div><div class="d">${escapeHtml(date)}</div><div class="hr"></div>
${lines.map((l, i) => `<div class="ln" data-i="${i}"><span class="nm">${escapeHtml(l.name)} <span class="q"></span></span><span class="v"></span></div>`).join('')}
<div class="hr"></div><div class="tot"><span>TOTAL</span><span class="sum"></span></div>
${c.footer ? `<div class="ft">${escapeHtml(c.footer)}</div>` : ''}<div class="bar"></div><div class="hint">PULL TO TEAR ↓</div></div></div>
<div class="act"><button type="button" class="re">Reprint</button></div></div>`
  }
  money(v) { return `${this.config.currency || ''}${v.toFixed(2)}` }
  line(l) {
    const h = this.hass, st = l.entity && h && h.states[l.entity]
    if (st) { const q = Number(st.state); const unit = st.attributes.unit_of_measurement || ''; const price = Number(l.price) || 0; return { v: Number.isFinite(q) ? q * price : 0, q: Number.isFinite(q) ? `${q.toFixed(2)}${unit ? ' ' + unit : ''} × ${price}` : st.state } }
    return { v: Number(l.amount) || 0, q: '' }
  }
  build() {
    this.io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && !this.printed) this.print() }, { threshold: 0.3 })
    this.io.observe(this.$('.k-card'))
    this.$('.re').addEventListener('click', () => this.print())
    const paper = this.$('.paper'); let sy = null
    paper.addEventListener('pointerdown', (e) => { if (!this.printed) return; sy = e.clientY; paper.setPointerCapture(e.pointerId); paper.style.transition = 'none' })
    paper.addEventListener('pointermove', (e) => { if (sy == null) return; const d = clamp(e.clientY - sy, 0, 140); paper.style.transform = `translateY(${d}px) rotate(${d / 40}deg)` })
    const up = (e) => {
      if (sy == null) return
      const d = e.clientY - sy; sy = null
      if (d > 70) this.tear()
      else { paper.style.transition = 'transform .35s cubic-bezier(.34,1.56,.64,1)'; paper.style.transform = 'translateY(0)' }
    }
    paper.addEventListener('pointerup', up); paper.addEventListener('pointercancel', up)
    this.update()
  }
  update() {
    let sum = 0
    ;(this.config.lines || []).forEach((l, i) => {
      const r = this.line(l), el = this.$(`.ln[data-i="${i}"]`)
      sum += r.v; el.querySelector('.v').textContent = this.money(r.v); el.querySelector('.q').textContent = r.q
    })
    this.$('.sum').textContent = this.money(sum)
  }
  print() {
    clearTimeout(this.t)
    const paper = this.$('.paper'), lines = this.$$('.ln')
    this.printed = true
    if (reducedMotion()) { paper.style.transition = 'none'; paper.style.transform = 'translateY(0)'; lines.forEach((l) => l.classList.add('on')); return }
    lines.forEach((l) => l.classList.remove('on'))
    paper.style.transition = 'none'; paper.style.transform = 'translateY(-100%)'; paper.style.opacity = '1'
    void paper.offsetHeight
    // The paper feeds out in small jerks, like a thermal printer.
    const steps = 6 + lines.length * 2
    let k = 0
    const feed = () => {
      k++
      paper.style.transition = 'transform .09s steps(2)'
      paper.style.transform = `translateY(${-100 + (100 * k) / steps}%)`
      const shown = Math.floor((k / steps) * (lines.length + 2)) - 1
      lines.forEach((l, i) => l.classList.toggle('on', i <= shown))
      if (k < steps) this.t = setTimeout(feed, 110)
      else { lines.forEach((l) => l.classList.add('on')); haptic('light') }
    }
    feed()
  }
  tear() {
    haptic('medium')
    const paper = this.$('.paper')
    paper.style.transition = 'transform .5s cubic-bezier(.5,0,.75,0), opacity .5s'
    paper.style.transform = 'translateY(140%) rotate(8deg)'; paper.style.opacity = '0'
    if (this.config.tear_action) runAction(this, this.hass, this.config.tear_action)
    this.t = setTimeout(() => this.print(), 1400)
  }
  disconnected() { clearTimeout(this.t); this.io && this.io.disconnect() }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(ReceiptPrinter)
