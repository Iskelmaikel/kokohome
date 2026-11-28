/**
 * Kokonut Throw Deck → Lovelace.
 * A stack of cards you flick away; the thrown card slides to the back of the
 * deck. Each card shows a photo, a camera snapshot or an entity's state; tap
 * it to open a detail view with its action.
 *
 *   type: custom:kokonut-throw-deck
 *   height: 300
 *   items:
 *     - { camera: camera.front_door, title: Front door }
 *     - { image: /local/garden.jpg, title: Garden, subtitle: Last mowed Sunday }
 *     - { entity: sensor.living_room_temperature, title: Living room, icon: mdi:thermometer }
 */
import { KokoCard, register, runAction, icon, escapeHtml, haptic, clamp, formatState, friendlyName, reducedMotion, sel, field } from './core.js'

class ThrowDeck extends KokoCard {
  static tag = 'kokonut-throw-deck'
  static cardName = 'Kokonut Throw Deck'
  static description = 'A stack of photo, camera or entity cards you flick away; tap for details.'
  static form() {
    return [
      field('items', sel.list({ title: ['Title', sel.text(), true], subtitle: ['Subtitle', sel.text()], camera: ['Camera', sel.entity('camera')], image: ['Image URL', sel.text()], entity: ['Entity', sel.entity()], icon: ['Icon', sel.icon()], tap_action: ['Detail action', sel.action()] }, 'title'), 'Cards'),
      field('height', sel.number(180, 520, 10, 'px'), 'Height'),
      field('action_label', sel.text(), 'Detail button label'),
    ]
  }
  static defaults() { return { height: 300, action_label: 'Open', items: [] } }
  static getStubConfig(hass) {
    const ids = hass ? Object.keys(hass.states) : []
    const cams = ids.filter((x) => x.startsWith('camera.')).slice(0, 2).map((c) => ({ camera: c, title: friendlyName(hass.states[c], c) }))
    const sens = ids.filter((x) => x.startsWith('sensor.')).slice(0, 3 - cams.length).map((e) => ({ entity: e, title: friendlyName(hass.states[e], e) }))
    return { items: [...cams, ...sens] }
  }
  watched() { return (this.config.items || []).flatMap((i) => [i.entity, i.camera]).filter(Boolean) }
  css() {
    return `.k-card { padding: 16px; overflow: hidden; }
.deck { position: relative; height: var(--h); perspective: 900px; touch-action: pan-y; }
.c { position: absolute; inset: 0 10%; border-radius: 18px; overflow: hidden; background: var(--k-raised); border: 1px solid var(--k-line); box-shadow: 0 10px 30px -10px rgb(0 0 0/.35); cursor: grab; user-select: none; -webkit-user-select: none; will-change: transform; transition: transform .45s cubic-bezier(.22,1,.36,1), opacity .3s; }
.c:active { cursor: grabbing; }
.c img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
.c .ph { position: absolute; inset: 0; display: grid; place-items: center; background: radial-gradient(120% 90% at 30% 10%, color-mix(in srgb, var(--k-accent) 22%, transparent), transparent 60%), var(--k-sunken); }
.c .big { display: grid; justify-items: center; gap: 8px; color: var(--k-fg); font: 600 34px/1 inherit; letter-spacing: -.02em; }
.c .big ha-icon { color: var(--k-accent); }
.c .cap { position: absolute; left: 0; right: 0; bottom: 0; padding: 40px 16px 14px; color: #fff; background: linear-gradient(transparent, rgb(0 0 0/.65)); }
.c .ph ~ .cap, .detail .ph ~ .cap { color: var(--k-fg); background: none; }
.c .cap b { display: block; font: 600 16px/1.2 inherit; } .c .cap span { font: 13px/1.3 inherit; opacity: .8; }
.dots { display: flex; justify-content: center; gap: 6px; margin-top: 12px; }
.dots i { width: 6px; height: 6px; border-radius: 3px; background: var(--k-line); transition: width .3s, background .3s; } .dots i.on { width: 18px; background: var(--k-fg-2); }
.detail { position: absolute; inset: 0; z-index: 50; display: flex; flex-direction: column; background: var(--k-bg); border-radius: inherit; transform: translateY(100%); transition: transform .45s cubic-bezier(.22,1,.36,1); }
.detail.on { transform: none; }
.detail .media { position: relative; flex: 1; min-height: 0; background: var(--k-sunken); }
.detail .media img { width: 100%; height: 100%; object-fit: cover; }
.detail .row { display: flex; align-items: center; gap: 12px; padding: 14px 16px; }
.detail .row div { flex: 1; min-width: 0; } .detail b { display: block; font: 600 16px/1.2 inherit; color: var(--k-fg); } .detail span { font: 13px/1.3 inherit; color: var(--k-fg-3); }
.detail button { height: 36px; padding: 0 14px; border-radius: 10px; border: 0; font: 500 14px/1 inherit; cursor: pointer; }
.go { background: #18181b; color: #fafafa; } :host([dark]) .go { background: #fafafa; color: #18181b; }
.back { position: absolute; top: 12px; left: 12px; width: 34px; padding: 0 !important; display: grid; place-items: center; background: rgb(0 0 0/.45); color: #fff; backdrop-filter: blur(6px); }
.empty { display: grid; place-items: center; height: 100%; color: var(--k-fg-3); font-size: 14px; }`
  }
  render() {
    return `<div class="k-card" style="position:relative"><div class="deck" style="--h:${Number(this.config.height) || 300}px"></div><div class="dots"></div>
<div class="detail" aria-hidden="true"><div class="media"></div><button class="back" type="button" aria-label="Back">${icon('mdi:arrow-left', 18)}</button><div class="row"><div><b></b><span></span></div><button class="go" type="button">${escapeHtml(this.config.action_label)}</button></div></div></div>`
  }
  build() {
    const items = this.config.items || []
    this.order = items.map((_, i) => i)
    const deck = this.$('.deck')
    if (!items.length) { deck.innerHTML = '<div class="empty">Add cards in the editor</div>'; return }
    deck.innerHTML = items.map((_, i) => `<div class="c" data-i="${i}" tabindex="0" role="button"></div>`).join('')
    this.$('.dots').innerHTML = items.map(() => '<i></i>').join('')
    this.$$('.c').forEach((el) => this.bindDrag(el))
    this.$('.back').addEventListener('click', () => this.detail(false))
    this.$('.go').addEventListener('click', () => { const it = items[this.open]; if (it) this.runItem(it) })
    deck.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') this.throw(e.key === 'ArrowRight' ? 1 : -1) })
    this.layout(); this.fill()
  }
  src(it) {
    const h = this.hass
    if (it.image) return it.image
    if (it.camera && h && h.states[it.camera]) { const st = h.states[it.camera]; return st.attributes.entity_picture || `/api/camera_proxy/${it.camera}?token=${st.attributes.access_token}` }
    if (it.entity && h && h.states[it.entity] && h.states[it.entity].attributes.entity_picture) return h.states[it.entity].attributes.entity_picture
    return ''
  }
  face(it) {
    const s = this.src(it), st = it.entity && this.hass && this.hass.states[it.entity]
    const media = s ? `<img alt="" src="${escapeHtml(s)}">` : `<div class="ph"><div class="big">${icon(it.icon || 'mdi:cards-outline', 34)}${st ? escapeHtml(formatState(this.hass, st)) : ''}</div></div>`
    return { media, title: it.title || (st ? friendlyName(st) : ''), sub: it.subtitle || (st && s ? formatState(this.hass, st) : '') }
  }
  fill() {
    const items = this.config.items || []
    this.$$('.c').forEach((el) => { const f = this.face(items[el.dataset.i]); el.innerHTML = `${f.media}<div class="cap"><b>${escapeHtml(f.title)}</b><span>${escapeHtml(f.sub)}</span></div>`; el.setAttribute('aria-label', f.title) })
    if (this.open != null) this.paintDetail()
  }
  layout() {
    const n = this.order.length
    this.order.forEach((idx, depth) => {
      const el = this.$(`.c[data-i="${idx}"]`)
      el.style.zIndex = String(n - depth)
      el.style.transform = depth < 3 ? `translateY(${depth * 12}px) scale(${1 - depth * 0.05}) rotate(${depth === 0 ? 0 : (depth % 2 ? 2 : -2)}deg)` : 'translateY(24px) scale(.9)'
      el.style.opacity = depth < 3 ? '1' : '0'
      el.tabIndex = depth === 0 ? 0 : -1
    })
    this.$$('.dots i').forEach((d, i) => d.classList.toggle('on', i === this.order[0]))
  }
  bindDrag(el) {
    let s = null
    el.addEventListener('pointerdown', (e) => { if (Number(el.dataset.i) !== this.order[0]) return; s = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0 }; el.setPointerCapture(e.pointerId); el.style.transition = 'none' })
    el.addEventListener('pointermove', (e) => { if (!s) return; s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; el.style.transform = `translate(${s.dx}px, ${s.dy * 0.4}px) rotate(${s.dx / 14}deg)` })
    const up = () => {
      if (!s) return
      const { dx, t } = s, v = dx / Math.max(1, performance.now() - t); s = null
      el.style.transition = ''
      if (Math.abs(dx) < 6) { this.layout(); this.detail(true); return }
      if (Math.abs(dx) > 90 || Math.abs(v) > 0.6) this.throw(Math.sign(dx))
      else this.layout()
    }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.detail(true) })
  }
  throw(dir) {
    if (this.order.length < 2) return
    haptic()
    const top = this.order[0], el = this.$(`.c[data-i="${top}"]`), w = this.$('.deck').clientWidth
    el.style.transform = `translate(${dir * w}px, -20px) rotate(${dir * 24}deg)`
    el.style.opacity = '0'
    const after = () => { this.order.push(this.order.shift()); el.style.transition = 'none'; this.layout(); requestAnimationFrame(() => { el.style.transition = '' }) }
    reducedMotion() ? after() : setTimeout(after, 260)
  }
  detail(on) {
    const d = this.$('.detail')
    this.open = on ? this.order[0] : null
    if (on) this.paintDetail()
    d.classList.toggle('on', on); d.setAttribute('aria-hidden', String(!on))
  }
  paintDetail() {
    const it = (this.config.items || [])[this.open]; if (!it) return
    const f = this.face(it)
    this.$('.detail .media').innerHTML = f.media
    this.$('.detail b').textContent = f.title; this.$('.detail span').textContent = f.sub
    this.$('.go').hidden = !(it.tap_action || it.entity || it.camera)
  }
  runItem(it) {
    haptic()
    if (it.tap_action) return runAction(this, this.hass, it.tap_action, it.entity || it.camera)
    this.moreInfo(it.entity || it.camera)
  }
  update() { this.fill() }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(ThrowDeck)
void clamp
