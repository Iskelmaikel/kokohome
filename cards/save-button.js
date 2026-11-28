/**
 * Kokonut Save Button → Lovelace.
 * A bookmark button that saves an item to a to-do list (shopping list,
 * groceries…). The icon fills with a little burst once saved; press again to
 * take it off the list. It knows when the item is already on the list.
 *
 *   type: custom:kokonut-save-button
 *   entity: todo.shopping_list
 *   item: Oat milk
 *   name: Add oat milk           # label while not saved
 *   saved_name: On the list      # label once saved
 */
import { KokoCard, register, icon, escapeHtml, haptic, sel, field, row } from './core.js'

class SaveButton extends KokoCard {
  static tag = 'kokonut-save-button'
  static cardName = 'Kokonut Save Button'
  static description = 'A bookmark button that adds an item to a to-do list and shows when it is on it.'
  static form() {
    return [
      field('entity', sel.entity('todo'), 'To-do list'),
      field('item', sel.text(), 'Item', 'What to put on the list'),
      row(field('name', sel.text(), 'Label'), field('saved_name', sel.text(), 'Saved label')),
      row(field('icon', sel.icon(), 'Icon'), field('saved_icon', sel.icon(), 'Saved icon')),
    ]
  }
  static defaults() { return { item: 'Milk', name: 'Save', saved_name: 'Saved', icon: 'mdi:bookmark-outline', saved_icon: 'mdi:bookmark' } }
  static getStubConfig(hass) { const e = hass && Object.keys(hass.states).find((x) => x.startsWith('todo.')); return e ? { entity: e, item: 'Milk' } : { item: 'Milk' } }
  css() {
    return `.k-card { padding: 12px; display: flex; justify-content: center; }
:host([plain]) .k-card { padding: 0; }
button { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 16px 0 12px; border-radius: 10px; border: 1px solid var(--k-line); background: var(--k-raised); color: var(--k-fg); font: 500 14px/1 inherit; cursor: pointer; box-shadow: var(--k-shadow); transition: background .25s, color .25s, border-color .25s, transform .12s; }
button.on { background: #18181b; border-color: #18181b; color: #fafafa; }
:host([dark]) button.on { background: #fafafa; border-color: #fafafa; color: #18181b; }
button:active { transform: scale(.96); } button:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }
.ic { position: relative; display: inline-flex; }
.ic.pop { animation: pop .45s cubic-bezier(.34,1.56,.64,1); } @keyframes pop { 40% { transform: scale(1.35) } }
.burst { position: absolute; left: 50%; top: 50%; width: 2px; height: 2px; pointer-events: none; }
.burst i { position: absolute; width: 4px; height: 4px; border-radius: 50%; background: var(--k-accent); animation: fly .5s ease-out forwards; }
@keyframes fly { from { transform: translate(-50%,-50%) } to { transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y))); opacity: 0 } }
.lb { min-width: 0; }
@media (prefers-reduced-motion: reduce) { .ic.pop, .burst i { animation: none } }`
  }
  render() { return '<div class="k-card"><button type="button" aria-pressed="false"><span class="ic"></span><span class="lb"></span></button></div>' }
  build() {
    this.saved = false
    this.$('button').addEventListener('click', () => this.toggle())
    this.paint()
  }
  paint(burst) {
    const c = this.config, b = this.$('button'), ic = this.$('.ic')
    b.classList.toggle('on', this.saved); b.setAttribute('aria-pressed', String(this.saved))
    ic.innerHTML = icon(this.saved ? c.saved_icon : c.icon, 18)
    this.$('.lb').textContent = this.saved ? c.saved_name : c.name
    if (burst) {
      ic.classList.remove('pop'); void ic.offsetWidth; ic.classList.add('pop')
      const s = document.createElement('span'); s.className = 'burst'
      s.innerHTML = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `<i style="--x:${Math.cos(a) * 14}px;--y:${Math.sin(a) * 14}px"></i>` }).join('')
      ic.append(s); setTimeout(() => s.remove(), 600)
    }
  }
  async toggle() {
    const c = this.config, h = this.hass
    haptic()
    const next = !this.saved
    this.saved = next; this.paint(next)
    if (!h || !c.entity) return
    try {
      if (next) await h.callService('todo', 'add_item', { item: c.item }, { entity_id: c.entity })
      else await h.callService('todo', 'remove_item', { item: c.item }, { entity_id: c.entity })
    } catch (e) { console.error('[kokohome] save-button:', e); this.saved = !next; this.paint() }
  }
  async update() {
    const c = this.config, h = this.hass
    if (!h || !c.entity || !h.callWS) return
    try {
      const r = await h.callWS({ type: 'todo/item/list', entity_id: c.entity })
      const want = String(c.item).trim().toLowerCase()
      const has = (r.items || []).some((i) => i.status !== 'completed' && String(i.summary).trim().toLowerCase() === want)
      if (has !== this.saved) { this.saved = has; this.paint() }
    } catch (_) { /* list not readable: keep local state */ }
  }
  getGridOptions() { return { columns: 6, rows: 1, min_columns: 3 } }
}

register(SaveButton)
void escapeHtml
