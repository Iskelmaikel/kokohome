/**
 * Kokonut Boarding Pass → Lovelace.
 * A boarding pass with a perforated stub. Point it at a calendar entity and it
 * shows the next event (title, time, place); or fill the fields by hand,
 * optionally from entities. When a value changes the old one is struck
 * through and the new one rolls in, like a gate change.
 *
 *   type: custom:kokonut-boarding-pass
 *   calendar: calendar.trips              # next event fills the pass
 *   # …or by hand:
 *   from: AMS
 *   from_name: Amsterdam
 *   to: LIS
 *   to_name: Lisbon
 *   time: '14:35'
 *   gate_entity: sensor.flight_gate       # any field can come from an entity
 *   seat: 12A
 *   passenger: Maikel
 */
import { KokoCard, register, icon, escapeHtml, rollSwap, sel, field, row } from './core.js'

const FIELDS = ['from', 'from_name', 'to', 'to_name', 'date', 'time', 'gate', 'seat', 'passenger', 'flight']

class BoardingPass extends KokoCard {
  static tag = 'kokonut-boarding-pass'
  static cardName = 'Kokonut Boarding Pass'
  static description = 'A boarding pass for the next calendar event or a trip; changes roll in with a strikethrough.'
  static form() {
    return [
      field('calendar', sel.entity('calendar'), 'Calendar', 'The next event fills the pass'),
      row(field('from', sel.text(), 'From (code)'), field('from_name', sel.text(), 'From (name)')),
      row(field('to', sel.text(), 'To (code)'), field('to_name', sel.text(), 'To (name)')),
      row(field('date', sel.text(), 'Date'), field('time', sel.text(), 'Time')),
      row(field('gate', sel.text(), 'Gate'), field('seat', sel.text(), 'Seat')),
      row(field('flight', sel.text(), 'Flight / ref'), field('passenger', sel.text(), 'Passenger')),
      row(field('time_entity', sel.entity(), 'Time from entity'), field('gate_entity', sel.entity(), 'Gate from entity')),
      field('accent', sel.text(), 'Accent colour', 'CSS colour, e.g. #f97316'),
      field('tap_action', sel.action(), 'Tap action'),
    ]
  }
  static defaults() { return { from: 'AMS', from_name: 'Amsterdam', to: 'LIS', to_name: 'Lisbon', time: '14:35', gate: 'D7', seat: '12A', flight: 'KL 1691', accent: '#f97316' } }
  static getStubConfig(hass) { const e = hass && Object.keys(hass.states).find((x) => x.startsWith('calendar.')); return e ? { calendar: e } : {} }
  watched() { const c = this.config; return [c.calendar, ...FIELDS.map((f) => c[`${f}_entity`])].filter(Boolean) }
  css() {
    return `.k-card { padding: 14px; container-type: inline-size; }
.pass { display: flex; border-radius: 18px; overflow: hidden; background: var(--k-raised); box-shadow: 0 0 0 1px var(--k-line), var(--k-shadow); cursor: pointer; }
.main { flex: 1; min-width: 0; padding: 16px; }
.top { display: flex; align-items: center; gap: 8px; font: 600 11px/1 inherit; letter-spacing: .12em; text-transform: uppercase; color: var(--acc); }
.top .ref { margin-left: auto; color: var(--k-fg-3); letter-spacing: .06em; }
.route { display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; gap: 8px; margin: 14px 0; }
.code { font: 700 34px/1 inherit; letter-spacing: -.02em; color: var(--k-fg); }
.nm { font: 12px/1.3 inherit; color: var(--k-fg-3); margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.r { text-align: right; }
.plane { display: grid; justify-items: center; gap: 4px; color: var(--acc); padding-bottom: 14px; }
.plane .dash { width: 60px; border-top: 2px dotted var(--k-line); }
.meta { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.meta small { display: block; font: 500 10px/1 inherit; letter-spacing: .1em; text-transform: uppercase; color: var(--k-fg-3); margin-bottom: 4px; }
.val { position: relative; display: block; height: 1.25em; font: 600 15px/1.25 inherit; color: var(--k-fg); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.val .roll { display: block; }
.old { position: absolute; right: 0; top: -12px; font: 500 10px/1 inherit; color: #ef4444; text-decoration: line-through; opacity: 0; transition: opacity .3s; }
.chg .old { opacity: 1; }
.cell { position: relative; min-width: 0; }
.chg .val { color: var(--acc); }
.stub { position: relative; width: 88px; flex: none; padding: 16px 12px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 10px; background: var(--acc); color: #fff; }
.stub::before { content: ''; position: absolute; left: -1px; top: 8px; bottom: 8px; border-left: 2px dashed rgb(255 255 255/.5); }
.stub::after, .stub .n2 { content: ''; position: absolute; left: -9px; width: 18px; height: 18px; border-radius: 50%; background: var(--k-bg); }
.stub::after { top: -9px; } .stub .n2 { bottom: -9px; }
.stub .seat { font: 700 22px/1 inherit; } .stub small { font: 500 10px/1 inherit; letter-spacing: .1em; opacity: .85; }
.qr { width: 52px; height: 52px; background: #fff; border-radius: 6px; padding: 4px; box-sizing: border-box; }
.qr i { display: block; width: 100%; height: 100%; background: conic-gradient(#000 25%, transparent 0 50%, #000 0 75%, transparent 0) 0 0/8px 8px; opacity: .9; }
.pas { margin-top: 12px; font: 12px/1.3 inherit; color: var(--k-fg-3); } .pas b { color: var(--k-fg-2); font-weight: 600; }
@container (max-width: 440px) { .meta { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 12px; } .stub { width: 70px; padding: 14px 8px; } .code { font-size: 26px; } .top .ref { display: none; } .plane .dash { width: 28px; } .qr { width: 44px; height: 44px; } }`
  }
  render() {
    const c = this.config, cell = (k, label) => `<div class="cell" data-f="${k}"><small>${label}</small><span class="old"></span><span class="val"></span></div>`
    return `<div class="k-card" style="--acc:${escapeHtml(c.accent || '#f97316')}"><div class="pass" role="button" tabindex="0">
<div class="main"><div class="top">${icon('mdi:airplane', 14)}Boarding pass<span class="ref" data-k="flight"></span></div>
<div class="route"><div><div class="code" data-k="from"></div><div class="nm" data-k="from_name"></div></div><div class="plane">${icon('mdi:airplane', 18)}<span class="dash"></span></div><div class="r"><div class="code" data-k="to"></div><div class="nm" data-k="to_name"></div></div></div>
<div class="meta">${cell('date', 'Date')}${cell('time', 'Boards')}${cell('gate', 'Gate')}${cell('seat', 'Seat')}</div>
<div class="pas" data-pas></div></div>
<div class="stub"><span class="n2"></span><small>SEAT</small><span class="seat"></span><span class="qr"><i></i></span></div></div></div>`
  }
  build() {
    this.prev = {}
    const p = this.$('.pass')
    p.addEventListener('click', () => this.config.tap_action ? this.action('tap_action') : this.config.calendar && this.moreInfo(this.config.calendar))
    this.update()
  }
  values() {
    const c = this.config, h = this.hass, v = {}
    for (const f of FIELDS) {
      const e = c[`${f}_entity`], st = e && h && h.states[e]
      v[f] = st ? st.state : c[f] != null ? String(c[f]) : ''
    }
    const cal = c.calendar && h && h.states[c.calendar]
    if (cal && cal.attributes.message) {
      const a = cal.attributes, start = a.start_time ? new Date(a.start_time.replace(' ', 'T')) : null
      const words = String(a.message).split(/\s*(?:→|->|–| to )\s*/i)
      if (words.length === 2) { v.from_name = words[0]; v.to_name = words[1]; v.from = words[0].slice(0, 3).toUpperCase(); v.to = words[1].slice(0, 3).toUpperCase() } else { v.to_name = a.message; v.to = String(a.message).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || v.to; v.from_name = v.from_name || 'Home'; v.from = c.from || 'HOM' }
      if (start && !isNaN(start)) { v.date = start.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); v.time = start.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) }
      if (a.location) v.gate = String(a.location).split(',')[0]
    }
    if (!v.date) v.date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
    return v
  }
  update() {
    const v = this.values()
    for (const el of this.$$('[data-k]')) el.textContent = v[el.dataset.k] || ''
    this.$('.stub .seat').textContent = v.seat || '—'
    this.$('[data-pas]').innerHTML = v.passenger ? `Passenger <b>${escapeHtml(v.passenger)}</b>` : ''
    for (const cell of this.$$('.cell')) {
      const f = cell.dataset.f, val = v[f] || '—', box = cell.querySelector('.val'), old = this.prev[f]
      if (old === undefined) { box.innerHTML = `<span class="roll">${escapeHtml(val)}</span>` } else if (old !== val) {
        rollSwap(box, escapeHtml(val), { dy: 14 })
        cell.querySelector('.old').textContent = old; cell.classList.add('chg')
        clearTimeout(cell._t); cell._t = setTimeout(() => cell.classList.remove('chg'), 30000)
      }
      this.prev[f] = val
    }
    this.$('.pass').setAttribute('aria-label', `Boarding pass ${v.from} to ${v.to}, ${v.date} ${v.time}, gate ${v.gate}, seat ${v.seat}`)
  }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(BoardingPass)
