/**
 * Kokonut Morph Popover → Lovelace.
 * A button that morphs into a small panel with a text box. Send the message to
 * an input_text helper (say, a note on the kitchen display) or to a notify
 * service (your phone, the TV).
 *
 *   type: custom:kokonut-morph-popover
 *   name: Leave a note
 *   icon: mdi:note-edit-outline
 *   entity: input_text.kitchen_note        # value is set to the message
 *   notify: notify.mobile_app_pixel        # …or send it as a notification
 *   placeholder: Write something…
 *   submit_label: Send
 */
import { KokoCard, register, icon, escapeHtml, haptic, sel, field, row } from './core.js'

class MorphPopover extends KokoCard {
  static tag = 'kokonut-morph-popover'
  static cardName = 'Kokonut Morph Popover'
  static description = 'A button that morphs into a panel to send a note or notification.'
  static form() {
    return [
      row(field('name', sel.text(), 'Button label'), field('icon', sel.icon())),
      field('entity', sel.entity(['input_text', 'text']), 'Text helper', 'The message is written here'),
      field('notify', sel.text(), 'Notify service', 'e.g. notify.mobile_app_phone; optional'),
      row(field('title', sel.text(), 'Panel title'), field('placeholder', sel.text(), 'Placeholder')),
      field('submit_label', sel.text(), 'Send label'),
    ]
  }
  static defaults() { return { name: 'Leave a note', icon: 'mdi:note-edit-outline', title: 'New note', placeholder: 'Write something…', submit_label: 'Send' } }
  static getStubConfig(hass) { const e = hass && Object.keys(hass.states).find((x) => x.startsWith('input_text.')); return e ? { entity: e } : {} }
  css() {
    return `.k-card { padding: 12px; display: flex; justify-content: center; min-height: 64px; box-sizing: border-box; }
.m { position: relative; overflow: hidden; background: var(--k-raised); border: 1px solid var(--k-line); box-shadow: var(--k-shadow); color: var(--k-fg);
  width: var(--w, 160px); height: var(--h, 40px); border-radius: var(--r, 10px);
  transition: width .45s cubic-bezier(.22,1,.36,1), height .45s cubic-bezier(.22,1,.36,1), border-radius .45s; }
.trigger, .panel { position: absolute; inset: 0; transition: opacity .2s, filter .2s, transform .35s cubic-bezier(.22,1,.36,1); }
.trigger { display: flex; align-items: center; justify-content: center; gap: 8px; border: 0; background: none; color: inherit; font: 500 14px/1 inherit; cursor: pointer; }
.panel { display: flex; flex-direction: column; gap: 8px; padding: 12px; opacity: 0; pointer-events: none; transform: scale(.96); filter: blur(4px); }
.open .trigger { opacity: 0; pointer-events: none; filter: blur(4px); }
.open .panel { opacity: 1; pointer-events: auto; transform: none; filter: none; transition-delay: .12s; }
.hd { display: flex; align-items: center; justify-content: space-between; font: 600 13px/1 inherit; color: var(--k-fg-2); }
.x { border: 0; background: none; color: var(--k-fg-3); cursor: pointer; padding: 2px; display: inline-flex; }
textarea { flex: 1; resize: none; border: 1px solid var(--k-line); border-radius: 8px; padding: 8px 10px; font: 14px/1.4 inherit; color: var(--k-fg); background: var(--k-sunken); outline: none; }
textarea:focus { border-color: var(--k-accent); }
.ft { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--k-fg-3); }
.send { height: 30px; padding: 0 12px; border-radius: 8px; border: 0; background: #18181b; color: #fafafa; font: 500 13px/1 inherit; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
:host([dark]) .send { background: #fafafa; color: #18181b; }
.send:disabled { opacity: .45; cursor: default; }
.sent .panel > :not(.done) { opacity: 0; } .done { position: absolute; inset: 0; display: grid; place-items: center; opacity: 0; pointer-events: none; color: #10b981; font: 500 14px/1 inherit; transition: opacity .25s; }
.sent .done { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .m, .trigger, .panel { transition: none } }`
  }
  render() {
    const c = this.config
    return `<div class="k-card"><div class="m"><button class="trigger" type="button" aria-expanded="false">${c.icon ? icon(c.icon, 16) : ''}<span class="lb">${escapeHtml(c.name)}</span></button>
<form class="panel"><div class="hd"><span>${escapeHtml(c.title)}</span><button class="x" type="button" aria-label="Close">${icon('mdi:close', 16)}</button></div>
<textarea rows="3" maxlength="255" placeholder="${escapeHtml(c.placeholder)}" aria-label="${escapeHtml(c.title)}"></textarea>
<div class="ft"><span class="count">0/255</span><button class="send" type="submit" disabled>${escapeHtml(c.submit_label)} ${icon('mdi:send', 14)}</button></div>
<div class="done">${icon('mdi:check-circle', 18)}&nbsp;Sent</div></form></div></div>`
  }
  build() {
    const m = this.$('.m'), ta = this.$('textarea'), send = this.$('.send')
    const size = () => {
      const open = m.classList.contains('open'), cw = this.$('.k-card').clientWidth - 24
      m.style.setProperty('--w', open ? `${Math.min(cw, 340)}px` : `${Math.max(120, this.$('.trigger').scrollWidth + 36)}px`)
      m.style.setProperty('--h', open ? '168px' : '40px')
      m.style.setProperty('--r', open ? '14px' : '10px')
    }
    this.toggle = (open) => { m.classList.toggle('open', open); this.$('.trigger').setAttribute('aria-expanded', String(open)); size(); if (open) setTimeout(() => ta.focus(), 200) }
    this.$('.trigger').addEventListener('click', () => { haptic(); this.toggle(true) })
    this.$('.x').addEventListener('click', () => this.toggle(false))
    m.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.toggle(false) })
    ta.addEventListener('input', () => { this.$('.count').textContent = `${ta.value.length}/255`; send.disabled = !ta.value.trim() })
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) this.$('form').requestSubmit() })
    this.$('form').addEventListener('submit', (e) => { e.preventDefault(); this.submit(ta.value.trim()) })
    requestAnimationFrame(size)
  }
  async submit(text) {
    if (!text) return
    const c = this.config, h = this.hass
    try {
      if (h && c.entity) await h.callService(c.entity.split('.')[0], 'set_value', { entity_id: c.entity, value: text })
      if (h && c.notify) { const [d, s] = c.notify.includes('.') ? c.notify.split('.') : ['notify', c.notify]; await h.callService(d, s, { message: text, title: c.title }) }
    } catch (err) { console.error('[kokohome] morph-popover:', err); return }
    haptic('success')
    const m = this.$('.m'); m.classList.add('sent')
    setTimeout(() => { m.classList.remove('sent'); this.$('textarea').value = ''; this.$('.count').textContent = '0/255'; this.$('.send').disabled = true; this.toggle(false) }, 1200)
  }
  update() {}
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(MorphPopover)
