/**
 * Kokonut Widget Grid → Lovelace.
 * A bento grid of small entity widgets, like a phone home screen. Tap a
 * widget to toggle it (or open details); press "Edit" to drag widgets around
 * and tap the corner to cycle their size. The layout is kept per device.
 *
 *   type: custom:kokonut-widget-grid
 *   title: Living room
 *   widgets:
 *     - { entity: light.living_room, size: 2x1 }
 *     - { entity: sensor.living_room_temperature, size: 2x2 }
 *     - { entity: media_player.tv }
 */
import { KokoCard, register, runAction, icon, escapeHtml, haptic, isActive, entityIcon, formatState, friendlyName, toggleEntity, domainOf, sel, field } from './core.js'

const SIZES = ['1x1', '2x1', '2x2', '3x1', '3x2']
const TOGGLES = new Set(['light', 'switch', 'fan', 'input_boolean', 'lock', 'cover', 'script', 'scene', 'automation', 'button', 'input_button', 'valve', 'media_player'])

class WidgetGrid extends KokoCard {
  static tag = 'kokonut-widget-grid'
  static cardName = 'Kokonut Widget Grid'
  static description = 'A bento grid of entity widgets you can rearrange and resize.'
  static form() {
    return [
      field('title', sel.text(), 'Title'),
      field('widgets', sel.list({ entity: ['Entity', sel.entity(), true], name: ['Name', sel.text()], icon: ['Icon', sel.icon()], size: ['Size', sel.choose(SIZES)], tap_action: ['Tap action', sel.action()] }, 'entity'), 'Widgets'),
      field('editable', sel.bool(), 'Allow rearranging'),
    ]
  }
  static defaults() { return { editable: true, widgets: [] } }
  static getStubConfig(hass) {
    const ids = hass ? Object.keys(hass.states) : []
    const pick = (d, n) => ids.filter((x) => x.startsWith(d + '.')).slice(0, n)
    const w = [...pick('light', 2), ...pick('sensor', 2), ...pick('switch', 1)].map((entity, i) => ({ entity, size: i === 2 ? '2x2' : i === 0 ? '2x1' : '1x1' }))
    return { title: 'Home', widgets: w }
  }
  validate(c) { if (c.widgets && !Array.isArray(c.widgets)) throw new Error('widgets must be a list') }
  watched() { return (this.config.widgets || []).map((w) => w && w.entity).filter(Boolean) }
  get key() { return `kokohome:grid:${(this.config.widgets || []).map((w) => w.entity).join('|')}` }
  css() {
    return `.k-card { padding: 14px; }
.hd { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; min-height: 28px; }
.hd h3 { margin: 0; font: 600 15px/1.2 inherit; color: var(--k-fg); }
.edit { height: 28px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--k-line); background: none; color: var(--k-fg-2); font: 500 12px/1 inherit; cursor: pointer; }
.edit.on { background: var(--k-accent); color: #fff; border-color: transparent; }
.grid { display: grid; grid-template-columns: repeat(6, 1fr); grid-auto-rows: 64px; grid-auto-flow: dense; gap: 8px; }
.w { position: relative; grid-column: span var(--c); grid-row: span var(--r); border-radius: 16px; padding: 10px 12px; box-sizing: border-box; background: var(--k-sunken); color: var(--k-fg); display: flex; flex-direction: column; justify-content: space-between; cursor: pointer; overflow: hidden; border: 0; text-align: left; font: inherit; transition: background .25s, transform .2s, box-shadow .2s; }
.w.on { background: color-mix(in srgb, var(--k-accent) 16%, var(--k-sunken)); }
.w.on .i { color: var(--k-accent); }
.w:active { transform: scale(.97); }
.w .i { color: var(--k-fg-3); display: flex; }
.w .tx { display: grid; gap: 2px; min-width: 0; }
.w[data-r="1"] { flex-direction: row; align-items: center; justify-content: flex-start; gap: 10px; }
.w .n { font: 500 12px/1.25 inherit; color: var(--k-fg-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.w .s { font: 600 15px/1.1 inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.w[data-r="2"] .s { font-size: 26px; letter-spacing: -.02em; }
.w .bar { position: absolute; left: 0; bottom: 0; height: 3px; background: var(--k-accent); opacity: .6; transition: width .4s; }
.editing .w { animation: jiggle .3s ease-in-out infinite alternate; cursor: grab; }
.editing .w:nth-child(2n) { animation-delay: -.15s; }
@keyframes jiggle { from { transform: rotate(-.8deg) } to { transform: rotate(.8deg) } }
.w.drag { opacity: .4; }
.w.over { box-shadow: inset 0 0 0 2px var(--k-accent); }
.rs { position: absolute; right: 6px; bottom: 6px; width: 22px; height: 22px; border-radius: 6px; border: 0; background: var(--k-raised); color: var(--k-fg-2); display: none; place-items: center; cursor: pointer; }
.editing .rs { display: grid; }
@media (max-width: 420px) { .grid { grid-auto-rows: 56px; } }
@media (prefers-reduced-motion: reduce) { .editing .w { animation: none } }`
  }
  render() {
    const c = this.config
    return `<div class="k-card"><div class="hd"><h3>${escapeHtml(c.title || '')}</h3>${c.editable !== false ? '<button class="edit" type="button">Edit</button>' : ''}</div><div class="grid"></div></div>`
  }
  build() {
    const ws = this.config.widgets || []
    let saved = null
    try { saved = JSON.parse(localStorage.getItem(this.key) || 'null') } catch (_) { saved = null }
    this.layout = ws.map((w, i) => ({ i, size: (saved && saved.sizes && saved.sizes[i]) || w.size || '1x1' }))
    if (saved && Array.isArray(saved.order) && saved.order.length === ws.length) this.layout.sort((a, b) => saved.order.indexOf(a.i) - saved.order.indexOf(b.i))
    const edit = this.$('.edit')
    if (edit) edit.addEventListener('click', () => { this.editing = !this.editing; edit.classList.toggle('on', this.editing); edit.textContent = this.editing ? 'Done' : 'Edit'; this.$('.grid').classList.toggle('editing', this.editing); this.paintAll() })
    this.paintAll()
  }
  save() { try { localStorage.setItem(this.key, JSON.stringify({ order: this.layout.map((l) => l.i), sizes: Object.fromEntries(this.layout.map((l) => [l.i, l.size])) })) } catch (_) { /* private mode */ } }
  paintAll() {
    const grid = this.$('.grid'), ws = this.config.widgets || []
    grid.innerHTML = this.layout.map((l) => {
      const [c, r] = (SIZES.includes(l.size) ? l.size : '1x1').split('x').map(Number)
      return `<button class="w" type="button" data-i="${l.i}" data-r="${r}" style="--c:${c * 2 > 6 ? 6 : c * 2};--r:${r}" draggable="${this.editing ? 'true' : 'false'}"><span class="i"></span><span class="tx"><span class="n"></span><span class="s"></span></span><span class="bar"></span><span class="rs" role="button" aria-label="Resize">${icon('mdi:resize', 14)}</span></button>`
    }).join('')
    if (!ws.length) grid.innerHTML = '<div style="grid-column:1/-1;color:var(--k-fg-3);font-size:14px">Add widgets in the editor</div>'
    this.$$('.w').forEach((el) => this.bind(el))
    this.update()
  }
  bind(el) {
    const i = Number(el.dataset.i)
    el.addEventListener('click', (e) => {
      if (this.editing) {
        if (e.target.closest('.rs')) { const l = this.layout.find((x) => x.i === i); l.size = SIZES[(SIZES.indexOf(l.size) + 1) % SIZES.length]; this.save(); this.paintAll() }
        return
      }
      haptic()
      const w = this.config.widgets[i]
      if (w.tap_action) return runAction(this, this.hass, w.tap_action, w.entity)
      if (TOGGLES.has(domainOf(w.entity)) && this.hass) toggleEntity(this.hass, w.entity)
      else this.moreInfo(w.entity)
    })
    el.addEventListener('contextmenu', (e) => { if (!this.editing) { e.preventDefault(); this.moreInfo(this.config.widgets[i].entity) } })
    // drag to reorder (mouse: HTML5 DnD; touch: pointer)
    el.addEventListener('dragstart', (e) => { this.dragI = i; el.classList.add('drag'); e.dataTransfer.effectAllowed = 'move' })
    el.addEventListener('dragend', () => el.classList.remove('drag'))
    el.addEventListener('dragover', (e) => { if (this.dragI == null) return; e.preventDefault(); el.classList.add('over') })
    el.addEventListener('dragleave', () => el.classList.remove('over'))
    el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('over'); this.move(this.dragI, i); this.dragI = null })
    el.addEventListener('pointerdown', (e) => {
      if (!this.editing || e.pointerType === 'mouse' || e.target.closest('.rs')) return
      el.setPointerCapture(e.pointerId); el.classList.add('drag')
      const up = (ev) => {
        el.removeEventListener('pointerup', up); el.classList.remove('drag')
        const t = this.shadowRoot.elementFromPoint(ev.clientX, ev.clientY), tw = t && t.closest('.w')
        if (tw && tw !== el) this.move(i, Number(tw.dataset.i))
      }
      el.addEventListener('pointerup', up)
    })
  }
  move(from, to) {
    const a = this.layout.findIndex((l) => l.i === from), b = this.layout.findIndex((l) => l.i === to)
    if (a < 0 || b < 0 || a === b) return
    const [it] = this.layout.splice(a, 1); this.layout.splice(b, 0, it)
    haptic(); this.save(); this.paintAll()
  }
  update() {
    const h = this.hass, ws = this.config.widgets || []
    for (const el of this.$$('.w')) {
      const w = ws[el.dataset.i], st = h && h.states[w.entity]
      el.classList.toggle('on', isActive(st))
      el.querySelector('.i').innerHTML = icon(w.icon || entityIcon(st, 'mdi:widgets'), el.dataset.r === '2' ? 26 : 20)
      el.querySelector('.n').textContent = w.name || friendlyName(st, w.entity)
      el.querySelector('.s').textContent = st ? formatState(h, st) : '—'
      const b = st && st.attributes.brightness, bar = el.querySelector('.bar')
      bar.style.width = b && isActive(st) ? `${Math.round((b / 255) * 100)}%` : '0'
      el.setAttribute('aria-label', `${el.querySelector('.n').textContent}: ${el.querySelector('.s').textContent}`)
    }
  }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(WidgetGrid)
