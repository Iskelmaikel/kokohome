/**
 * Kokonut Tear Button → Lovelace.
 * A ticket with a perforated stub. Drag the stub away (or keep pressing the
 * button) and it tears hole by hole; once it is off, the action runs. Good
 * for things you should not trigger by accident: "Open gate", "Arm alarm".
 *
 *   type: custom:kokonut-tear-button
 *   entity: lock.front_gate
 *   name: Open the gate
 *   stub: Tear to confirm
 *   holes: 7
 */
import { KokoCard, register, buttonForm, icon, escapeHtml, haptic, clamp, reducedMotion, sel, field, row } from './core.js'

class TearButton extends KokoCard {
  static tag = 'kokonut-tear-button'
  static cardName = 'Kokonut Tear Button'
  static description = 'Tear the ticket stub off along the perforation to confirm an action.'
  static form() { return buttonForm([row(field('stub', sel.text(), 'Stub text'), field('holes', sel.number(4, 14, 1), 'Holes'))]) }
  static defaults() { return { name: 'Confirm', stub: 'Tear to confirm', holes: 7 } }
  static getStubConfig(hass) { const e = hass && Object.keys(hass.states).find((x) => x.startsWith('lock.') || x.startsWith('script.')); return e ? { entity: e, name: 'Confirm' } : { name: 'Confirm' } }
  css() {
    return `.k-card { padding: 16px; display: grid; place-items: center; overflow: hidden; }
.ticket { position: relative; display: flex; width: min(100%, 340px); height: 64px; user-select: none; -webkit-user-select: none; touch-action: none; }
.main, .stub { position: relative; display: flex; align-items: center; gap: 8px; background: #18181b; color: #fafafa; font: 600 14px/1.2 inherit; }
:host([dark]) .main, :host([dark]) .stub { background: #fafafa; color: #18181b; }
.main { flex: 1; padding: 0 16px; border-radius: 12px 0 0 12px; }
.stub { width: 112px; justify-content: center; text-align: center; padding: 0 10px; font-size: 12px; font-weight: 500; border-radius: 0 12px 12px 0; cursor: grab; transform-origin: 0 0; will-change: transform; }
.stub:active { cursor: grabbing; }
.perf { position: absolute; left: -1px; top: 0; bottom: 0; width: 2px; display: flex; flex-direction: column; justify-content: space-around; z-index: 2; }
.perf i { display: block; width: 8px; height: 8px; margin-left: -3px; border-radius: 50%; background: var(--k-bg); transition: transform .15s; }
.perf i.torn { transform: scaleY(2.2); }
.notch { position: absolute; left: -9px; width: 18px; height: 18px; border-radius: 50%; background: var(--k-bg); z-index: 3; }
.notch.t { top: -9px; } .notch.b { bottom: -9px; }
.done .stub { transition: transform .6s cubic-bezier(.5,0,.75,0), opacity .6s; opacity: 0; }
.ok { position: absolute; right: 16px; top: 50%; translate: 0 -50%; opacity: 0; transition: opacity .3s .3s; color: #10b981; display: flex; gap: 6px; align-items: center; font: 500 13px/1 inherit; }
.done .ok { opacity: 1; }
.k-card { position: relative; }
.reset { position: absolute; right: 12px; bottom: 2px; font: 500 12px/1 inherit; color: var(--k-fg-3); background: none; border: 0; cursor: pointer; display: none; }
.done ~ .reset { display: block; }
.ticket:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 4px; border-radius: 12px; }`
  }
  render() {
    const c = this.config, n = clamp(Number(c.holes) || 7, 4, 14)
    return `<div class="k-card"><div class="ticket" tabindex="0" role="button" aria-label="${escapeHtml(c.name)}: ${escapeHtml(c.stub)}">
<div class="main">${c.icon ? icon(c.icon, 18) : ''}<span class="lb">${escapeHtml(c.name)}</span><span class="ok">${icon('mdi:check', 16)}Done</span></div>
<div class="stub"><span class="notch t"></span><span class="notch b"></span><span class="perf">${'<i></i>'.repeat(n)}</span><span>${escapeHtml(c.stub)}</span></div>
</div><button class="reset" type="button">Reset</button></div>`
  }
  build() {
    const t = this.$('.ticket'), stub = this.$('.stub'), holes = this.$$('.perf i')
    this.torn = 0
    const set = (p) => {
      p = clamp(p, 0, 1)
      const k = Math.round(p * holes.length)
      if (k > this.torn) haptic('light')
      this.torn = k
      holes.forEach((h, i) => h.classList.toggle('torn', i < k))
      // the stub peels from the top: rotate around its top-left corner
      stub.style.transform = `rotate(${p * 14}deg) translate(${p * 18}px, ${p * 4}px)`
      if (k >= holes.length) this.finish()
    }
    let start = null
    stub.addEventListener('pointerdown', (e) => { if (this.done) return; start = { x: e.clientX, y: e.clientY }; stub.setPointerCapture(e.pointerId) })
    stub.addEventListener('pointermove', (e) => { if (!start) return; set(Math.hypot(e.clientX - start.x, e.clientY - start.y) / 110) })
    const up = () => { if (!start) return; start = null; if (!this.done) { stub.style.transition = 'transform .35s cubic-bezier(.34,1.56,.64,1)'; set(0); setTimeout(() => (stub.style.transition = ''), 360) } }
    stub.addEventListener('pointerup', up); stub.addEventListener('pointercancel', up)
    // Tapping the main part tears one hole at a time (accessible, no drag needed)
    const step = () => { if (!this.done) set((this.torn + 1) / holes.length) }
    this.$('.main').addEventListener('click', step)
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); step() } })
    this.$('.reset').addEventListener('click', () => this.reset())
    this.set = set
  }
  finish() {
    if (this.done) return
    this.done = true
    haptic('success')
    const t = this.$('.ticket'), stub = this.$('.stub')
    stub.style.transform = reducedMotion() ? 'translateY(40px)' : 'rotate(38deg) translate(60px, 90px)'
    t.classList.add('done')
    this.press()
    this.timer = setTimeout(() => this.reset(), 4000)
  }
  reset() {
    clearTimeout(this.timer)
    this.done = false
    const t = this.$('.ticket'), stub = this.$('.stub')
    t.classList.remove('done')
    stub.style.transition = 'transform .4s cubic-bezier(.34,1.56,.64,1), opacity .3s'
    this.torn = 0; this.$$('.perf i').forEach((h) => h.classList.remove('torn'))
    stub.style.transform = ''
    setTimeout(() => (stub.style.transition = ''), 420)
  }
  update() { const st = this.stateObj; if (!this.config.name && st) this.$('.lb').textContent = st.attributes.friendly_name }
  disconnected() { clearTimeout(this.timer) }
  getGridOptions() { return { columns: 12, rows: 2, min_columns: 6 } }
}

register(TearButton)
