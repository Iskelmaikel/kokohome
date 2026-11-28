/**
 * Kokonut Split Nav → Lovelace.
 * A segmented navigation bar with a sliding pill. Tap a segment, or drag
 * across the bar to scrub and let go to jump to that view. The active
 * segment follows the current dashboard view.
 *
 *   type: custom:kokonut-split-nav
 *   items:
 *     - { name: Home, icon: mdi:home, path: /lovelace/0 }
 *     - { name: Cameras, icon: mdi:cctv, path: /lovelace/cameras }
 *     - { name: Energy, icon: mdi:lightning-bolt, path: /energy }
 */
import { KokoCard, register, runAction, icon, escapeHtml, haptic, clamp, sel, field } from './core.js'

class SplitNav extends KokoCard {
  static tag = 'kokonut-split-nav'
  static cardName = 'Kokonut Split Nav'
  static description = 'A segmented navigation bar with a sliding pill; drag across to scrub.'
  static form() {
    return [
      field('items', sel.list({ name: ['Name', sel.text(), true], icon: ['Icon', sel.icon()], path: ['Path', sel.text()], tap_action: ['Action instead', sel.action()] }, 'name'), 'Segments'),
      field('show_labels', sel.bool(), 'Show labels'),
    ]
  }
  static defaults() { return { show_labels: true, items: [] } }
  static getStubConfig() { return { items: [{ name: 'Home', icon: 'mdi:home', path: '/lovelace/0' }, { name: 'Energy', icon: 'mdi:lightning-bolt', path: '/energy' }, { name: 'Map', icon: 'mdi:map', path: '/map' }] } }
  validate(c) { if (c.items && !Array.isArray(c.items)) throw new Error('items must be a list') }
  css() {
    return `.k-card { padding: 8px; }
:host([plain]) .k-card { padding: 0; }
.bar { position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; padding: 4px; border-radius: 14px; background: var(--k-sunken); touch-action: none; user-select: none; -webkit-user-select: none; }
.pill { position: absolute; top: 4px; bottom: 4px; left: 4px; border-radius: 10px; background: var(--k-raised); box-shadow: 0 1px 3px rgb(0 0 0/.12), 0 0 0 1px var(--k-line); transition: transform .4s cubic-bezier(.34,1.3,.64,1), width .3s; }
.bar.drag .pill { transition: none; }
a { position: relative; z-index: 1; display: flex; align-items: center; justify-content: center; gap: 6px; height: 36px; min-width: 0; padding: 0 8px; border-radius: 10px; font: 500 13px/1 inherit; color: var(--k-fg-3); text-decoration: none; cursor: pointer; transition: color .2s; }
a span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
a.on { color: var(--k-fg); } a.hot { color: var(--k-fg-2); }
a:focus-visible { outline: 2px solid var(--k-accent); outline-offset: -2px; }
@media (max-width: 360px) { a span { display: none } }`
  }
  render() {
    const c = this.config
    return `<div class="k-card"><nav class="bar" aria-label="Views"><span class="pill"></span>${(c.items || []).map((it, i) => `<a data-i="${i}" role="link" tabindex="0" ${it.path ? `href="${escapeHtml(it.path)}"` : ''} aria-label="${escapeHtml(it.name)}">${it.icon ? icon(it.icon, 18) : ''}${c.show_labels !== false ? `<span>${escapeHtml(it.name)}</span>` : ''}</a>`).join('')}</nav></div>`
  }
  build() {
    const bar = this.$('.bar'), n = (this.config.items || []).length
    if (!n) return
    this.active = this.fromLocation()
    const at = (x) => { const r = bar.getBoundingClientRect(); return clamp(Math.floor(((x - r.left - 4) / (r.width - 8)) * n), 0, n - 1) }
    let drag = null
    bar.addEventListener('click', (e) => e.preventDefault())
    bar.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, i: at(e.clientX), moved: false }; bar.setPointerCapture(e.pointerId) })
    bar.addEventListener('pointermove', (e) => {
      if (!drag) return
      if (Math.abs(e.clientX - drag.x) > 6) { drag.moved = true; bar.classList.add('drag') }
      if (!drag.moved) return
      const r = bar.getBoundingClientRect(), w = (r.width - 8) / n
      const x = clamp(e.clientX - r.left - 4 - w / 2, 0, w * (n - 1))
      this.$('.pill').style.transform = `translateX(${x}px)`
      const i = at(e.clientX); if (i !== drag.i) { drag.i = i; haptic('selection') }
      this.$$('a').forEach((a, k) => a.classList.toggle('hot', k === i))
    })
    const up = (e) => { if (!drag) return; const i = drag.moved ? drag.i : at(e.clientX); drag = null; bar.classList.remove('drag'); this.$$('a').forEach((a) => a.classList.remove('hot')); this.go(i) }
    bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', () => { drag = null; bar.classList.remove('drag'); this.paint() })
    bar.addEventListener('keydown', (e) => { const a = e.target.closest('a'); if (!a) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.go(Number(a.dataset.i)) } if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const k = clamp(Number(a.dataset.i) + (e.key === 'ArrowRight' ? 1 : -1), 0, n - 1); this.$$('a')[k].focus() } })
    this.onLoc = () => { this.active = this.fromLocation(); this.paint() }
    this.ro = new ResizeObserver(() => this.paint()); this.ro.observe(bar)
    this.paint()
  }
  connected() { if (this.onLoc) { window.addEventListener('location-changed', this.onLoc); window.addEventListener('popstate', this.onLoc) } }
  disconnected() { window.removeEventListener('location-changed', this.onLoc); window.removeEventListener('popstate', this.onLoc); this.ro && this.ro.disconnect() }
  fromLocation() {
    const p = location.pathname, items = this.config.items || []
    let best = this.active ?? 0, len = -1
    items.forEach((it, i) => { if (it.path && (p === it.path || p.startsWith(it.path.replace(/\/$/, '') + '/')) && it.path.length > len) { best = i; len = it.path.length } })
    return best
  }
  go(i) {
    const it = (this.config.items || [])[i]; if (!it) return
    haptic(); this.active = i; this.paint()
    if (it.tap_action) return runAction(this, this.hass, it.tap_action)
    if (it.path) runAction(this, this.hass, { action: 'navigate', navigation_path: it.path })
  }
  paint() {
    const bar = this.$('.bar'), n = (this.config.items || []).length; if (!n) return
    const w = (bar.clientWidth - 8) / n
    const pill = this.$('.pill'); pill.style.width = `${w}px`; pill.style.transform = `translateX(${w * this.active}px)`
    this.$$('a').forEach((a, k) => { a.classList.toggle('on', k === this.active); a.toggleAttribute('aria-current', k === this.active) })
  }
  update() {}
  getGridOptions() { return { columns: 12, rows: 1, min_columns: 6 } }
}

register(SplitNav)
