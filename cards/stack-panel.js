/**
 * Kokonut Stack Panel → Lovelace.
 * A settings-style list that drills down: tap a row to slide in its own page
 * of rows (or cards), with a back button and a breadcrumb title. Rows with a
 * toggleable entity get a switch; others show their state.
 *
 *   type: custom:kokonut-stack-panel
 *   title: House
 *   rows:
 *     - name: Living room
 *       icon: mdi:sofa
 *       rows:
 *         - { entity: light.living_room }
 *         - { entity: media_player.tv }
 *     - name: Climate
 *       icon: mdi:thermostat
 *       cards: [{ type: thermostat, entity: climate.living_room }]
 *     - { entity: lock.front_door }
 */
import { KokoCard, register, NestedCards, runAction, icon, escapeHtml, haptic, isActive, entityIcon, formatState, friendlyName, toggleEntity, domainOf, sel, field } from './core.js'

const SWITCHES = new Set(['light', 'switch', 'fan', 'input_boolean', 'automation', 'siren'])

class StackPanel extends KokoCard {
  static tag = 'kokonut-stack-panel'
  static cardName = 'Kokonut Stack Panel'
  static description = 'A settings-style list that drills down into pages of rows or cards.'
  static form() {
    return [
      field('title', sel.text(), 'Title'),
      field('rows', sel.list({ name: ['Name', sel.text()], icon: ['Icon', sel.icon()], entity: ['Entity', sel.entity()], rows: ['Sub-rows', sel.yaml()], cards: ['Cards on its page', sel.yaml()], tap_action: ['Tap action', sel.action()] }, 'name'), 'Rows', 'A row with sub-rows or cards opens its own page'),
    ]
  }
  static defaults() { return { title: 'Settings', rows: [] } }
  static getStubConfig(hass) {
    const ids = hass ? Object.keys(hass.states) : []
    const lights = ids.filter((x) => x.startsWith('light.')).slice(0, 3).map((entity) => ({ entity }))
    const other = ids.filter((x) => x.startsWith('switch.') || x.startsWith('lock.')).slice(0, 2).map((entity) => ({ entity }))
    return { title: 'House', rows: [{ name: 'Lights', icon: 'mdi:lightbulb-group', rows: lights }, ...other] }
  }
  validate(c) { if (c.rows && !Array.isArray(c.rows)) throw new Error('rows must be a list') }
  css() {
    return `.k-card { padding: 0; overflow: hidden; }
.nav { display: flex; align-items: center; gap: 6px; height: 48px; padding: 0 8px 0 14px; border-bottom: 1px solid var(--k-line); }
.back { width: 32px; height: 32px; margin-left: -8px; border: 0; border-radius: 8px; background: none; color: var(--k-accent); display: none; place-items: center; cursor: pointer; }
.deep .back { display: grid; }
.ttl { flex: 1; min-width: 0; position: relative; height: 20px; overflow: hidden; font: 600 15px/20px inherit; color: var(--k-fg); }
.ttl span { position: absolute; inset: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: transform .35s cubic-bezier(.32,.72,0,1), opacity .25s; }
.crumb { font: 12px/1 inherit; color: var(--k-fg-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 40%; }
.view { position: relative; overflow: hidden; transition: height .35s cubic-bezier(.32,.72,0,1); }
.pg { position: absolute; left: 0; right: 0; top: 0; padding: 6px; transition: transform .4s cubic-bezier(.32,.72,0,1), opacity .3s; background: var(--k-bg); }
.pg.cards { padding: 10px; display: grid; gap: 8px; }
.row { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; padding: 6px 10px; border: 0; border-radius: 10px; background: none; color: var(--k-fg); font: 14px/1.2 inherit; text-align: left; cursor: pointer; }
.row:hover, .row:focus-visible { background: var(--k-sunken); outline: none; }
.row .ic { width: 30px; height: 30px; flex: none; border-radius: 8px; display: grid; place-items: center; background: var(--k-sunken); color: var(--k-fg-2); }
.row.on .ic { background: color-mix(in srgb, var(--k-accent) 18%, transparent); color: var(--k-accent); }
.row .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row .st { font-size: 13px; color: var(--k-fg-3); white-space: nowrap; }
.row .chev { color: var(--k-fg-3); display: flex; }
.sw { position: relative; width: 40px; height: 24px; flex: none; border-radius: 12px; background: var(--k-line); transition: background .2s; }
.sw::after { content: ''; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgb(0 0 0/.25); transition: transform .25s cubic-bezier(.34,1.56,.64,1); }
.on .sw { background: #10b981; } .on .sw::after { transform: translateX(16px); }
.row + .row { box-shadow: 0 -1px 0 var(--k-line); }
.empty { padding: 16px; color: var(--k-fg-3); font-size: 14px; }
@media (prefers-reduced-motion: reduce) { .pg, .view, .ttl span { transition: none } }`
  }
  render() {
    return `<div class="k-card"><div class="nav"><button class="back" type="button" aria-label="Back">${icon('mdi:chevron-left', 22)}</button><div class="ttl"></div><span class="crumb"></span></div><div class="view"></div></div>`
  }
  build() {
    this.stack = [{ title: this.config.title, node: { rows: this.config.rows || [] } }]
    this.$('.back').addEventListener('click', () => this.pop())
    this.$('.view').addEventListener('keydown', (e) => { if (e.key === 'Escape' || (e.key === 'ArrowLeft' && e.altKey)) this.pop() })
    this.nested = []
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(this.$('.view'))
    this.mount(0, 0)
  }
  disconnected() { this.ro && this.ro.disconnect() }
  page(node) {
    const pg = document.createElement('div')
    if (node.cards && !node.rows) {
      pg.className = 'pg cards'
      const nc = new NestedCards(this); this.nested.push(nc)
      nc.build(node.cards, (els) => { pg.replaceChildren(...els); this.fit() }).then(() => { nc.hass = this.hass })
      return pg
    }
    pg.className = 'pg'; pg.setAttribute('role', 'list')
    const rows = node.rows || []
    pg.innerHTML = rows.length ? rows.map((r, i) => `<button class="row" type="button" role="listitem" data-i="${i}"><span class="ic"></span><span class="nm"></span><span class="st"></span><span class="end"></span></button>`).join('') : '<div class="empty">Nothing here yet</div>'
    pg._rows = rows
    pg.addEventListener('click', (e) => { const b = e.target.closest('.row'); if (b) this.tap(rows[b.dataset.i]) })
    this.paintRows(pg)
    return pg
  }
  paintRows(pg) {
    const h = this.hass
    ;(pg._rows || []).forEach((r, i) => {
      const b = pg.querySelector(`.row[data-i="${i}"]`); if (!b) return
      const st = r.entity && h && h.states[r.entity], deep = !!(r.rows || r.cards), sw = !deep && st && SWITCHES.has(domainOf(r.entity))
      b.classList.toggle('on', isActive(st))
      b.querySelector('.ic').innerHTML = icon(r.icon || entityIcon(st, deep ? 'mdi:folder-outline' : 'mdi:circle-small'), 18)
      b.querySelector('.nm').textContent = r.name || friendlyName(st, r.entity || '')
      b.querySelector('.st').textContent = deep ? (r.rows ? `${r.rows.length}` : '') : sw || !st ? '' : formatState(h, st)
      b.querySelector('.end').innerHTML = deep ? `<span class="chev">${icon('mdi:chevron-right', 18)}</span>` : sw ? '<span class="sw"></span>' : ''
      if (sw) { b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(isActive(st))) }
    })
  }
  tap(r) {
    haptic()
    if (r.rows || r.cards) return this.push(r)
    if (r.tap_action) return runAction(this, this.hass, r.tap_action, r.entity)
    if (r.entity && SWITCHES.has(domainOf(r.entity))) return toggleEntity(this.hass, r.entity)
    if (r.entity) this.moreInfo(r.entity)
  }
  push(r) { const title = r.name || friendlyName(r.entity && this.hass && this.hass.states[r.entity], 'Back'); this.stack.push({ title, node: r }); this.mount(this.stack.length - 1, 1) }
  pop() { if (this.stack.length < 2) return; haptic(); this.stack.pop(); this.mount(this.stack.length - 1, -1) }
  mount(level, dir) {
    const view = this.$('.view'), old = view.querySelector('.pg:last-child'), top = this.stack[level]
    const pg = this.page(top.node)
    view.append(pg)
    if (old && dir) {
      pg.style.transform = `translateX(${dir * 100}%)`
      requestAnimationFrame(() => requestAnimationFrame(() => { pg.style.transform = ''; old.style.transform = `translateX(${-dir * 30}%)`; old.style.opacity = '0' }))
      setTimeout(() => old.remove(), 420)
    } else if (old) old.remove()
    this.$('.k-card').classList.toggle('deep', level > 0)
    const ttl = this.$('.ttl'), span = document.createElement('span'); span.textContent = top.title || ''
    const prev = ttl.firstElementChild
    if (prev && dir) { span.style.transform = `translateX(${dir * 40}px)`; span.style.opacity = '0'; ttl.append(span); requestAnimationFrame(() => requestAnimationFrame(() => { span.style.transform = ''; span.style.opacity = '1'; prev.style.opacity = '0'; prev.style.transform = `translateX(${-dir * 40}px)` })); setTimeout(() => prev.remove(), 400) } else ttl.replaceChildren(span)
    this.$('.crumb').textContent = level > 0 ? this.stack.slice(0, level).map((s) => s.title).join(' / ') : ''
    setTimeout(() => { const f = pg.querySelector('.row'); if (f && dir) f.focus({ preventScroll: true }) }, 420)
    this.fit()
  }
  fit() { const view = this.$('.view'), pg = view && view.querySelector('.pg:last-child'); if (pg) view.style.height = `${pg.offsetHeight}px` }
  hassChanged() { for (const n of this.nested || []) n.hass = this.hass; for (const pg of this.$$('.pg')) this.paintRows(pg) }
  update() {}
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(StackPanel)
