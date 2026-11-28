/**
 * Kokonut Currency Transfer → Lovelace.
 * Two amounts with an exchange arrow and a progress rail that ticks through
 * steps. Use it for anything that moves from A to B in stages: solar energy
 * into the battery, a download, a washing cycle, a real money transfer.
 * The rail follows a status entity (each step names the state it stands
 * for); without one, pressing the button walks through the steps itself.
 *
 *   type: custom:kokonut-currency-transfer
 *   title: Solar → battery
 *   from_entity: sensor.solar_power          # or from_amount + from_unit
 *   to_entity: sensor.battery_level
 *   rate_entity: sensor.charge_efficiency    # optional middle label
 *   status_entity: sensor.battery_state
 *   steps:
 *     - { name: Waiting, state: idle }
 *     - { name: Charging, state: charging }
 *     - { name: Full, state: full }
 *   button_label: Start
 *   tap_action: { action: perform-action, perform_action: script.start_charge }
 */
import { KokoCard, register, runAction, icon, escapeHtml, haptic, formatNumber, rollDigits, ROLL_CSS, reducedMotion, sel, field, row } from './core.js'

class CurrencyTransfer extends KokoCard {
  static tag = 'kokonut-currency-transfer'
  static cardName = 'Kokonut Currency Transfer'
  static description = 'Two amounts with an exchange arrow and a step-by-step progress rail.'
  static form() {
    return [
      field('title', sel.text(), 'Title'),
      row(field('from_entity', sel.entity(), 'From entity'), field('to_entity', sel.entity(), 'To entity')),
      row(field('from_amount', sel.number(), 'From amount'), field('from_unit', sel.text(), 'From unit')),
      row(field('to_amount', sel.number(), 'To amount'), field('to_unit', sel.text(), 'To unit')),
      field('rate_entity', sel.entity(), 'Rate / middle label', 'Optional'),
      field('status_entity', sel.entity(), 'Status entity', 'Its state selects the current step'),
      field('steps', sel.list({ name: ['Step', sel.text(), true], state: ['When state is', sel.text()] }, 'name'), 'Steps'),
      row(field('button_label', sel.text(), 'Button label'), field('done_label', sel.text(), 'Done label')),
      field('tap_action', sel.action(), 'Button action'),
    ]
  }
  static defaults() { return { title: 'Transfer', from_amount: 100, from_unit: 'EUR', to_amount: 108.4, to_unit: 'USD', button_label: 'Transfer', done_label: 'Complete', steps: [{ name: 'Initiated' }, { name: 'Converting' }, { name: 'Sent' }] } }
  static getStubConfig() { return { title: 'Transfer', from_amount: 100, from_unit: 'EUR', to_amount: 108.4, to_unit: 'USD' } }
  watched() { const c = this.config; return [c.from_entity, c.to_entity, c.rate_entity, c.status_entity].filter(Boolean) }
  css() {
    return `${ROLL_CSS}
.k-card { padding: 16px; }
.hd { display: flex; align-items: center; gap: 8px; font: 600 14px/1.2 inherit; color: var(--k-fg); margin-bottom: 14px; }
.hd .st { margin-left: auto; font: 500 12px/1 inherit; color: var(--k-fg-3); display: inline-flex; align-items: center; gap: 6px; }
.hd .st i { width: 7px; height: 7px; border-radius: 50%; background: var(--k-fg-3); }
.hd .st.run i { background: #f59e0b; animation: pulse 1s infinite alternate; } .hd .st.ok i { background: #10b981; }
@keyframes pulse { to { opacity: .3 } }
.amts { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px; }
.amt { padding: 12px; border-radius: 14px; background: var(--k-sunken); min-width: 0; }
.amt small { display: block; font: 500 11px/1 inherit; text-transform: uppercase; letter-spacing: .06em; color: var(--k-fg-3); margin-bottom: 8px; }
.amt .v { display: inline-flex; font: 600 22px/1 inherit; letter-spacing: -.02em; color: var(--k-fg); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; max-width: 100%; }
.amt .u { font: 500 12px/1 inherit; color: var(--k-fg-3); margin-left: 4px; }
.mid { display: grid; justify-items: center; gap: 6px; color: var(--k-fg-3); font: 11px/1.2 inherit; text-align: center; max-width: 72px; }
.arrow { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--k-raised); border: 1px solid var(--k-line); color: var(--k-fg-2); transition: transform .6s cubic-bezier(.34,1.56,.64,1); }
.run .arrow { animation: spin 1.4s linear infinite; } @keyframes spin { to { transform: rotate(360deg) } }
.ok .arrow { background: #10b981; color: #fff; border-color: transparent; }
.rail { position: relative; display: flex; justify-content: space-between; margin: 18px 6px 4px; }
.rail .ln { position: absolute; left: 6px; right: 6px; top: 6px; height: 2px; background: var(--k-line); }
.rail .fill { position: absolute; left: 6px; top: 6px; height: 2px; background: var(--k-accent); width: 0; transition: width .6s cubic-bezier(.22,1,.36,1); }
.ok .rail .fill { background: #10b981; }
.sp { position: relative; display: grid; justify-items: center; gap: 6px; font: 500 11px/1.2 inherit; color: var(--k-fg-3); width: 0; }
.sp i { width: 14px; height: 14px; border-radius: 50%; background: var(--k-bg); border: 2px solid var(--k-line); box-sizing: border-box; transition: background .3s, border-color .3s, transform .3s; }
.sp span { white-space: nowrap; }
.sp.done i { background: var(--k-accent); border-color: var(--k-accent); } .ok .sp.done i { background: #10b981; border-color: #10b981; }
.sp.cur i { transform: scale(1.25); border-color: var(--k-accent); } .sp.cur span, .sp.done span { color: var(--k-fg); }
.sp.first { justify-items: start; } .sp.last { justify-items: end; }
.sp.first span { margin-left: -2px; } .sp.last span { margin-right: -2px; }
.sp span { position: absolute; top: 20px; } .sp.first span { left: 0; } .sp.last span { right: 0; } .sp:not(.first):not(.last) span { left: 50%; translate: -50% 0; }
.rail { padding-bottom: 22px; }
.go { margin-top: 16px; width: 100%; height: 40px; border-radius: 10px; border: 0; background: #18181b; color: #fafafa; font: 600 14px/1 inherit; cursor: pointer; }
:host([dark]) .go { background: #fafafa; color: #18181b; } .go:disabled { opacity: .5; cursor: default; }`
  }
  render() {
    const c = this.config, steps = c.steps || []
    return `<div class="k-card"><div class="hd">${escapeHtml(c.title)}<span class="st"><i></i><em class="stt"></em></span></div>
<div class="amts"><div class="amt"><small>From</small><span class="v fv"></span><span class="u fu"></span></div><div class="mid"><span class="arrow">${icon('mdi:swap-horizontal', 18)}</span><span class="rate"></span></div><div class="amt"><small>To</small><span class="v tv"></span><span class="u tu"></span></div></div>
<div class="rail"><span class="ln"></span><span class="fill"></span>${steps.map((s, k) => `<span class="sp${k === 0 ? ' first' : ''}${k === steps.length - 1 ? ' last' : ''}"><i></i><span>${escapeHtml(s.name)}</span></span>`).join('')}</div>
${c.button_label ? `<button class="go" type="button">${escapeHtml(c.button_label)}</button>` : ''}</div>`
  }
  build() {
    this.cur = -1
    const go = this.$('.go')
    if (go) go.addEventListener('click', () => this.start())
    this.update()
  }
  amount(side) {
    const c = this.config, h = this.hass, id = c[`${side}_entity`], st = id && h && h.states[id]
    if (st) { const n = Number(st.state); return { v: Number.isFinite(n) ? formatNumber(h, n, { maximumFractionDigits: 2 }) : st.state, u: st.attributes.unit_of_measurement || '' } }
    const n = Number(c[`${side}_amount`])
    return { v: Number.isFinite(n) ? n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—', u: c[`${side}_unit`] || '' }
  }
  update() {
    const c = this.config, h = this.hass
    for (const side of ['from', 'to']) { const a = this.amount(side), k = side[0]; rollDigits(this.$(`.${k}v`), a.v); this.$(`.${k}u`).textContent = a.u }
    const rs = c.rate_entity && h && h.states[c.rate_entity]
    this.$('.rate').textContent = rs ? `${rs.state}${rs.attributes.unit_of_measurement ? ' ' + rs.attributes.unit_of_measurement : ''}` : ''
    const ss = c.status_entity && h && h.states[c.status_entity]
    if (ss) {
      const steps = c.steps || [], s = String(ss.state).toLowerCase()
      const i = steps.findIndex((x) => String(x.state ?? x.name).toLowerCase() === s)
      this.setStep(i, ss.state)
    } else if (this.cur < 0) this.setStep(-1)
  }
  setStep(i, label) {
    const c = this.config, steps = c.steps || [], n = steps.length, card = this.$('.k-card')
    this.cur = i
    const done = n > 0 && i === n - 1
    this.$$('.sp').forEach((el, k) => { el.classList.toggle('done', k <= i); el.classList.toggle('cur', k === i && !done) })
    this.$('.fill').style.width = n > 1 && i >= 0 ? `calc(${(i / (n - 1)) * 100}% - ${(i / (n - 1)) * 12}px)` : '0'
    card.classList.toggle('run', i >= 0 && !done); card.classList.toggle('ok', done)
    const st = this.$('.st'); st.classList.toggle('run', i >= 0 && !done); st.classList.toggle('ok', done)
    this.$('.stt').textContent = done ? c.done_label : i >= 0 ? (label || steps[i].name) : 'Ready'
    const go = this.$('.go'); if (go) go.disabled = i >= 0 && !done
    if (done) this.$('.arrow').innerHTML = icon('mdi:check', 18)
    else this.$('.arrow').innerHTML = icon('mdi:swap-horizontal', 18)
  }
  async start() {
    const c = this.config
    haptic()
    if (c.tap_action) runAction(this, this.hass, c.tap_action, c.from_entity)
    if (c.status_entity) return
    const n = (c.steps || []).length
    clearTimeout(this.t)
    const walk = (i) => { this.setStep(i); if (i < n - 1) this.t = setTimeout(() => walk(i + 1), reducedMotion() ? 300 : 1100); else haptic('success') }
    walk(0)
  }
  disconnected() { clearTimeout(this.t) }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(CurrencyTransfer)
