/**
 * Kokonut Command Palette → Lovelace.
 * A search box that opens a ⌘K palette over the dashboard: type to find any
 * light, switch, scene, script or view and act on it straight away. Recent
 * picks float to the top.
 *
 *   type: custom:kokonut-command-palette
 *   placeholder: Search devices, scenes, views…
 *   shortcut: true                # ⌘K / Ctrl+K opens it
 *   domains: [light, switch, scene, script, climate, media_player, cover, lock, fan]
 *   views:
 *     - { name: Cameras, path: /lovelace/cameras, icon: mdi:cctv }
 */
import { KokoCard, register, runAction, icon, escapeHtml, haptic, entityIcon, formatState, friendlyName, toggleEntity, domainOf, sel, field } from './core.js'

const DOMAINS = ['light', 'switch', 'scene', 'script', 'climate', 'media_player', 'cover', 'lock', 'fan', 'input_boolean', 'automation', 'vacuum', 'camera', 'sensor', 'person']
const RUN = new Set(['scene', 'script', 'button', 'input_button'])
const TOGGLE = new Set(['light', 'switch', 'input_boolean', 'fan', 'lock', 'cover', 'automation'])
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

class CommandPalette extends KokoCard {
  static tag = 'kokonut-command-palette'
  static cardName = 'Kokonut Command Palette'
  static description = 'A ⌘K command palette to find and control any entity or view.'
  static form() {
    return [
      field('placeholder', sel.text(), 'Placeholder'),
      field('shortcut', sel.bool(), 'Open with ⌘K / Ctrl+K'),
      field('domains', { select: { multiple: true, mode: 'list', options: DOMAINS } }, 'Search these kinds'),
      field('views', sel.list({ name: ['Name', sel.text(), true], path: ['Path', sel.text(), true], icon: ['Icon', sel.icon()] }, 'name'), 'Views and pages'),
    ]
  }
  static defaults() { return { placeholder: 'Search devices, scenes, views…', shortcut: true, domains: ['light', 'switch', 'scene', 'script', 'climate', 'media_player', 'cover', 'lock', 'fan'], views: [] } }
  static getStubConfig() { return {} }
  css() {
    return `.k-card { padding: 10px; }
.box { display: flex; align-items: center; gap: 10px; width: 100%; height: 42px; padding: 0 10px 0 12px; border-radius: 12px; border: 1px solid var(--k-line); background: var(--k-sunken); color: var(--k-fg-3); font: 14px/1 inherit; cursor: text; text-align: left; }
.box span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } kbd { font: 600 11px/1 ui-sans-serif, system-ui; padding: 4px 6px; border-radius: 6px; background: var(--k-raised); border: 1px solid var(--k-line); color: var(--k-fg-3); }
.scrim { position: fixed; inset: 0; z-index: 999; display: flex; justify-content: center; align-items: flex-start; padding: 12vh 16px 16px; background: rgb(9 9 11/.45); backdrop-filter: blur(3px); opacity: 0; pointer-events: none; transition: opacity .18s; }
.scrim.on { opacity: 1; pointer-events: auto; }
.pal { width: min(560px, 100%); max-height: 70vh; display: flex; flex-direction: column; border-radius: 16px; overflow: hidden; background: var(--k-raised); border: 1px solid var(--k-line); box-shadow: 0 24px 60px -12px rgb(0 0 0/.5); transform: translateY(-8px) scale(.98); transition: transform .22s cubic-bezier(.22,1,.36,1); }
.on .pal { transform: none; }
.in { display: flex; align-items: center; gap: 10px; padding: 0 14px; border-bottom: 1px solid var(--k-line); color: var(--k-fg-3); }
input { flex: 1; height: 50px; border: 0; outline: none; background: none; color: var(--k-fg); font: 16px/1 inherit; }
.list { overflow: auto; padding: 6px; }
.grp { padding: 10px 10px 4px; font: 600 11px/1 inherit; letter-spacing: .06em; text-transform: uppercase; color: var(--k-fg-3); }
.r { display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px 10px; border: 0; border-radius: 10px; background: none; color: var(--k-fg); font: 14px/1.2 inherit; cursor: pointer; text-align: left; }
.r.sel { background: var(--k-sunken); }
.r .ic { width: 30px; height: 30px; flex: none; border-radius: 8px; display: grid; place-items: center; background: var(--k-sunken); color: var(--k-fg-2); }
.r.sel .ic { background: var(--k-raised); } .r.on .ic { color: var(--k-accent); }
.r .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .r .nm mark { background: none; color: var(--k-accent); font-weight: 600; }
.r .st { font-size: 12px; color: var(--k-fg-3); white-space: nowrap; } .r .go { font-size: 11px; color: var(--k-fg-3); opacity: 0; } .r.sel .go { opacity: 1; }
.none { padding: 24px; text-align: center; color: var(--k-fg-3); font-size: 14px; }
.ft { display: flex; gap: 14px; padding: 8px 14px; border-top: 1px solid var(--k-line); font-size: 11px; color: var(--k-fg-3); }`
  }
  render() {
    const c = this.config
    return `<div class="k-card"><button class="box" type="button">${icon('mdi:magnify', 18)}<span>${escapeHtml(c.placeholder)}</span>${c.shortcut ? `<kbd>${MAC ? '⌘' : 'Ctrl'} K</kbd>` : ''}</button>
<div class="scrim" role="dialog" aria-modal="true" aria-label="Command palette"><div class="pal"><div class="in">${icon('mdi:magnify', 20)}<input type="text" autocomplete="off" spellcheck="false" placeholder="${escapeHtml(c.placeholder)}" aria-label="Search"><kbd>Esc</kbd></div><div class="list" role="listbox"></div><div class="ft"><span>↑↓ to move</span><span>↵ to run</span><span>⇧↵ for details</span></div></div></div></div>`
  }
  build() {
    this.alwaysUpdate = true
    const scrim = this.$('.scrim'), input = this.$('input')
    this.$('.box').addEventListener('click', () => this.open())
    scrim.addEventListener('pointerdown', (e) => { if (e.target === scrim) this.close() })
    input.addEventListener('input', () => { this.sel = 0; this.list() })
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); this.close() }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = this.results.length; if (n) { this.sel = (this.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; this.mark() } }
      if (e.key === 'Enter') { e.preventDefault(); const r = this.results[this.sel]; if (r) this.pick(r, e.shiftKey) }
    })
    this.$('.list').addEventListener('click', (e) => { const b = e.target.closest('.r'); if (b) this.pick(this.results[b.dataset.i], e.shiftKey) })
    this.$('.list').addEventListener('pointermove', (e) => { const b = e.target.closest('.r'); if (b && Number(b.dataset.i) !== this.sel) { this.sel = Number(b.dataset.i); this.mark() } })
    this.onKey = (e) => { if (this.config.shortcut && (MAC ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.open() } }
  }
  connected() { window.addEventListener('keydown', this.onKey) }
  disconnected() { window.removeEventListener('keydown', this.onKey); document.documentElement.style.overflow = '' }
  get recents() { try { return JSON.parse(localStorage.getItem('kokohome:palette') || '[]') } catch (_) { return [] } }
  set recents(v) { try { localStorage.setItem('kokohome:palette', JSON.stringify(v.slice(0, 6))) } catch (_) { /* private mode */ } }
  open() {
    haptic(); this.sel = 0
    const s = this.$('.scrim'); s.classList.add('on'); this.$('input').value = ''; this.list()
    setTimeout(() => this.$('input').focus(), 30)
  }
  close() { this.$('.scrim').classList.remove('on'); this.$('.box').focus() }
  all() {
    const h = this.hass, doms = new Set(this.config.domains && this.config.domains.length ? this.config.domains : DOMAINS), out = []
    for (const v of this.config.views || []) out.push({ kind: 'view', id: `view:${v.path}`, name: v.name, icon: v.icon || 'mdi:view-dashboard', path: v.path, grp: 'Views' })
    if (h) for (const [id, st] of Object.entries(h.states)) { if (!doms.has(domainOf(id)) || st.attributes.hidden) continue; out.push({ kind: 'entity', id, name: friendlyName(st, id), st, grp: domainOf(id) }) }
    return out
  }
  score(name, q) {
    const n = name.toLowerCase(); if (!q) return 1
    if (n.startsWith(q)) return 100 - n.length / 100
    const i = n.indexOf(q); if (i >= 0) return 60 - i
    // fuzzy: all letters in order
    let k = 0; for (const ch of n) if (ch === q[k]) k++
    return k === q.length ? 10 : 0
  }
  list() {
    const q = this.$('input').value.trim().toLowerCase(), rec = this.recents, all = this.all()
    let res
    if (!q) { res = rec.map((id) => all.find((r) => r.id === id)).filter(Boolean).map((r) => ({ ...r, grp: 'Recent' })); res.push(...all.filter((r) => r.kind === 'view' || RUN.has(domainOf(r.id))).filter((r) => !rec.includes(r.id)).slice(0, 8).map((r) => ({ ...r, grp: r.kind === 'view' ? 'Views' : 'Quick actions' }))) } else res = all.map((r) => ({ ...r, s: this.score(r.name, q) + (rec.includes(r.id) ? 5 : 0) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, 30)
    this.results = res
    const hl = (name) => { if (!q) return escapeHtml(name); const i = name.toLowerCase().indexOf(q); return i < 0 ? escapeHtml(name) : `${escapeHtml(name.slice(0, i))}<mark>${escapeHtml(name.slice(i, i + q.length))}</mark>${escapeHtml(name.slice(i + q.length))}` }
    let last = null, html = ''
    res.forEach((r, i) => {
      const grp = q ? (r.kind === 'view' ? 'Views' : r.grp.replace(/_/g, ' ')) : r.grp
      if (grp !== last) { html += `<div class="grp">${escapeHtml(grp)}</div>`; last = grp }
      const d = r.kind === 'entity' ? domainOf(r.id) : 'view'
      const verb = r.kind === 'view' ? 'Open' : RUN.has(d) ? 'Run' : TOGGLE.has(d) ? 'Toggle' : 'Details'
      const on = r.st && ['on', 'open', 'unlocked', 'playing', 'heat', 'cool'].includes(r.st.state)
      html += `<button class="r${on ? ' on' : ''}" type="button" role="option" data-i="${i}"><span class="ic">${icon(r.icon || entityIcon(r.st, 'mdi:circle'), 18)}</span><span class="nm">${hl(r.name)}</span><span class="st">${r.st && !RUN.has(d) ? escapeHtml(formatState(this.hass, r.st)) : ''}</span><span class="go">${verb} ↵</span></button>`
    })
    this.$('.list').innerHTML = html || '<div class="none">Nothing found</div>'
    this.mark()
  }
  mark() { this.$$('.r').forEach((b) => { const on = Number(b.dataset.i) === this.sel; b.classList.toggle('sel', on); b.setAttribute('aria-selected', String(on)); if (on) b.scrollIntoView({ block: 'nearest' }) }) }
  pick(r, details) {
    haptic()
    this.recents = [r.id, ...this.recents.filter((x) => x !== r.id)]
    if (r.kind === 'view') { this.close(); return runAction(this, this.hass, { action: 'navigate', navigation_path: r.path }) }
    const d = domainOf(r.id)
    if (details || (!RUN.has(d) && !TOGGLE.has(d))) { this.close(); return this.moreInfo(r.id) }
    toggleEntity(this.hass, r.id)
    if (RUN.has(d)) this.close(); else setTimeout(() => this.list(), 250)
  }
  update() { if (this.$('.scrim.on')) this.list() }
  getGridOptions() { return { columns: 12, rows: 1, min_columns: 6 } }
}

register(CommandPalette)
