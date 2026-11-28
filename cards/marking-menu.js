/**
 * Kokonut Marking Menu → Lovelace.
 * Press and hold (or right-click) to open a radial menu of up to eight
 * actions around your finger; slide towards one and let go. Once you know
 * the directions you can just flick without waiting for the menu. A short
 * tap runs the main action (toggle the entity by default).
 *
 *   type: custom:kokonut-marking-menu
 *   entity: light.living_room
 *   items:
 *     - { name: Bright, icon: mdi:brightness-7, tap_action: { action: perform-action, perform_action: light.turn_on, data: { brightness_pct: 100 } } }
 *     - { name: Dim, icon: mdi:brightness-4, tap_action: { action: perform-action, perform_action: light.turn_on, data: { brightness_pct: 20 } } }
 *     - { name: Off, icon: mdi:power, tap_action: { action: perform-action, perform_action: light.turn_off } }
 *     - { name: Details, icon: mdi:dots-horizontal, tap_action: { action: more-info } }
 */
import { KokoCard, register, runAction, icon, escapeHtml, haptic, isActive, entityIcon, formatState, friendlyName, sel, field, row } from './core.js'

class MarkingMenu extends KokoCard {
  static tag = 'kokonut-marking-menu'
  static cardName = 'Kokonut Marking Menu'
  static description = 'Press and hold for a radial menu of up to eight actions; flick to pick.'
  static form() {
    return [
      field('entity', sel.entity(), 'Entity'),
      row(field('name', sel.text(), 'Name'), field('icon', sel.icon())),
      field('items', sel.list({ name: ['Name', sel.text(), true], icon: ['Icon', sel.icon()], tap_action: ['Action', sel.action()] }, 'name'), 'Menu items (up to 8, clockwise from the top)'),
      field('tap_action', sel.action(), 'Short tap'),
    ]
  }
  static defaults() { return { items: [] } }
  static getStubConfig(hass) {
    const e = hass && Object.keys(hass.states).find((x) => x.startsWith('light.'))
    return { ...(e ? { entity: e } : {}), items: [{ name: 'Bright', icon: 'mdi:brightness-7', tap_action: { action: 'perform-action', perform_action: 'light.turn_on', data: { brightness_pct: 100 } } }, { name: 'Off', icon: 'mdi:power', tap_action: { action: 'perform-action', perform_action: 'light.turn_off' } }, { name: 'Dim', icon: 'mdi:brightness-4', tap_action: { action: 'perform-action', perform_action: 'light.turn_on', data: { brightness_pct: 20 } } }, { name: 'Details', icon: 'mdi:dots-horizontal', tap_action: { action: 'more-info' } }] }
  }
  validate(c) { if (c.items && !Array.isArray(c.items)) throw new Error('items must be a list') }
  css() {
    return `.k-card { position: relative; padding: 12px; overflow: visible; }
.pad { position: relative; display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 14px; background: var(--k-sunken); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; -webkit-touch-callout: none; }
.pad .ic { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: var(--k-raised); color: var(--k-fg-2); transition: color .2s; }
.pad.on .ic { color: var(--k-accent); }
.pad b { display: block; font: 600 14px/1.2 inherit; color: var(--k-fg); } .pad small { font: 12px/1.3 inherit; color: var(--k-fg-3); }
.pad .t { flex: 1; min-width: 0; } .pad .h { font: 11px/1.2 inherit; color: var(--k-fg-3); text-align: right; }
.ring { position: fixed; z-index: 999; width: 0; height: 0; pointer-events: none; }
.ring .hub { position: absolute; left: -22px; top: -22px; width: 44px; height: 44px; border-radius: 50%; background: rgb(24 24 27/.85); box-shadow: 0 0 0 1px rgb(255 255 255/.1); transform: scale(0); transition: transform .2s cubic-bezier(.34,1.56,.64,1); }
.ring .ln { position: absolute; left: 0; top: 0; height: 2px; width: 0; background: var(--k-accent); transform-origin: 0 50%; border-radius: 1px; }
.ring .opt { position: absolute; left: 0; top: 0; display: flex; flex-direction: column; align-items: center; gap: 4px; transform: translate(-50%, -50%) scale(.4); opacity: 0; transition: transform .22s cubic-bezier(.34,1.56,.64,1), opacity .15s; transition-delay: var(--d); }
.ring .opt span:first-child { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: var(--k-raised, #fff); color: var(--k-fg, #18181b); box-shadow: 0 8px 20px -6px rgb(0 0 0/.4), 0 0 0 1px var(--k-line); transition: background .15s, color .15s, transform .15s; }
.ring .opt span:last-child { font: 600 11px/1 inherit; padding: 3px 6px; border-radius: 6px; background: rgb(24 24 27/.8); color: #fff; white-space: nowrap; }
.ring.on .hub { transform: scale(1); }
.ring.on .opt { transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y))) scale(1); opacity: 1; }
.ring .opt.hot span:first-child { background: var(--k-accent); color: #fff; transform: scale(1.12); }`
  }
  render() {
    const items = (this.config.items || []).slice(0, 8)
    return `<div class="k-card"><div class="pad" role="button" tabindex="0" aria-haspopup="menu"><span class="ic"></span><span class="t"><b></b><small></small></span><span class="h">Hold for<br>more</span></div>
<div class="ring" aria-hidden="true"><span class="hub"></span><span class="ln"></span>${items.map((it, i) => { const a = (i / items.length) * Math.PI * 2 - Math.PI / 2, R = 84; return `<span class="opt" data-i="${i}" style="--x:${(Math.cos(a) * R).toFixed(1)}px;--y:${(Math.sin(a) * R).toFixed(1)}px;--d:${i * 18}ms"><span>${icon(it.icon || 'mdi:circle-small', 20)}</span><span>${escapeHtml(it.name)}</span></span>` }).join('')}</div></div>`
  }
  build() {
    const pad = this.$('.pad'), ring = this.$('.ring'), items = (this.config.items || []).slice(0, 8), HOLD = 320
    let s = null
    const pick = (dx, dy) => { if (!items.length || Math.hypot(dx, dy) < 30) return -1; let a = Math.atan2(dy, dx) + Math.PI / 2; if (a < 0) a += Math.PI * 2; return Math.round(a / ((Math.PI * 2) / items.length)) % items.length }
    const openRing = () => { s.open = true; ring.style.left = `${s.x}px`; ring.style.top = `${s.y}px`; ring.classList.add('on'); haptic('medium') }
    const hot = (i) => { if (i === s.hot) return; s.hot = i; this.$$('.opt').forEach((o, k) => o.classList.toggle('hot', k === i)); if (i >= 0) haptic('selection') }
    pad.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return
      s = { x: e.clientX, y: e.clientY, open: false, hot: -1 }; pad.setPointerCapture(e.pointerId)
      s.t = setTimeout(() => s && openRing(), HOLD)
    })
    pad.addEventListener('pointermove', (e) => {
      if (!s) return
      const dx = e.clientX - s.x, dy = e.clientY - s.y
      // flicking out before the menu shows still works (expert mode)
      if (!s.open && Math.hypot(dx, dy) > 12) { clearTimeout(s.t); openRing() }
      if (s.open) { hot(pick(dx, dy)); const ln = this.$('.ln'); ln.style.width = `${Math.min(84, Math.hypot(dx, dy))}px`; ln.style.transform = `rotate(${Math.atan2(dy, dx)}rad)` }
    })
    const end = () => {
      if (!s) return
      clearTimeout(s.t)
      const { open, hot: h } = s; s = null
      ring.classList.remove('on'); this.$('.ln').style.width = '0'; this.$$('.opt').forEach((o) => o.classList.remove('hot'))
      if (!open) { haptic(); return this.press() }
      if (h >= 0) { haptic('success'); runAction(this, this.hass, items[h].tap_action, this.config.entity) }
    }
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', () => { if (s) { clearTimeout(s.t); s = null } ring.classList.remove('on') })
    pad.addEventListener('contextmenu', (e) => { e.preventDefault() })
    pad.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.press() } })
  }
  update() {
    const c = this.config, h = this.hass, st = this.stateObj
    this.$('.pad').classList.toggle('on', isActive(st))
    this.$('.ic').innerHTML = icon(c.icon || entityIcon(st, 'mdi:gesture-tap-hold'), 22)
    this.$('.pad b').textContent = c.name || friendlyName(st, 'Marking menu')
    this.$('.pad small').textContent = st ? formatState(h, st) : `${(c.items || []).length} actions`
  }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(MarkingMenu)
