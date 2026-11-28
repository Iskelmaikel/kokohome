/**
 * Kokonut Smooth Drawer → Lovelace.
 * A button that pulls up a bottom sheet holding any cards. Drag the handle to
 * resize it or flick it away; tap outside or press Esc to close. Good for
 * keeping rarely used controls one tap away without making the view longer.
 *
 *   type: custom:kokonut-smooth-drawer
 *   name: More living room controls
 *   icon: mdi:tune-variant
 *   title: Living room
 *   cards:
 *     - { type: tile, entity: light.living_room, features: [{ type: light-brightness }] }
 *     - { type: thermostat, entity: climate.living_room }
 */
import { KokoCard, register, NestedCards, icon, escapeHtml, haptic, clamp, reducedMotion, sel, field, row } from './core.js'

class SmoothDrawer extends KokoCard {
  static tag = 'kokonut-smooth-drawer'
  static cardName = 'Kokonut Smooth Drawer'
  static description = 'A button that pulls up a draggable bottom sheet holding any cards.'
  static form() {
    return [
      row(field('name', sel.text(), 'Button label'), field('icon', sel.icon())),
      row(field('title', sel.text(), 'Sheet title'), field('description', sel.text(), 'Sheet subtitle')),
      field('cards', sel.yaml(), 'Cards in the sheet', 'A list of card configurations'),
      field('height', sel.number(30, 95, 1, '%'), 'Sheet height'),
    ]
  }
  static defaults() { return { name: 'Open drawer', icon: 'mdi:tune-variant', height: 70, cards: [] } }
  static getStubConfig() { return { name: 'More controls', title: 'More controls', cards: [{ type: 'markdown', content: 'Put any cards here.' }] } }
  validate(c) { if (c.cards && !Array.isArray(c.cards)) throw new Error('cards must be a list') }
  css() {
    return `.k-card { padding: 10px; }
.open { display: flex; align-items: center; gap: 10px; width: 100%; height: 48px; padding: 0 14px; border-radius: 12px; border: 1px solid var(--k-line); background: var(--k-raised); color: var(--k-fg); font: 500 14px/1 inherit; cursor: pointer; text-align: left; }
.open span { flex: 1; } .open .ch { color: var(--k-fg-3); display: flex; }
.scrim { position: fixed; inset: 0; z-index: 998; background: rgb(0 0 0/.4); opacity: 0; pointer-events: none; transition: opacity .3s; }
.sheet { position: fixed; left: 0; right: 0; bottom: 0; z-index: 999; margin: 0 auto; width: min(640px, 100%); height: var(--sh); display: flex; flex-direction: column; border-radius: 20px 20px 0 0; background: var(--k-bg, #fff); box-shadow: 0 -10px 40px rgb(0 0 0/.25); transform: translateY(105%); transition: transform .45s cubic-bezier(.32,.72,0,1); visibility: hidden; }
.on .scrim { opacity: 1; pointer-events: auto; } .on .sheet { transform: translateY(var(--y, 0px)); visibility: visible; }
.sheet.drag { transition: none; }
.grab { flex: none; padding: 10px 0 6px; display: grid; place-items: center; cursor: grab; touch-action: none; }
.grab i { width: 40px; height: 5px; border-radius: 3px; background: var(--k-line); }
.hd { flex: none; padding: 0 18px 10px; } .hd b { display: block; font: 600 17px/1.2 inherit; color: var(--k-fg); } .hd small { font: 13px/1.3 inherit; color: var(--k-fg-3); }
.body { flex: 1; overflow: auto; overscroll-behavior: contain; padding: 0 12px calc(16px + env(safe-area-inset-bottom)); display: grid; gap: 8px; align-content: start; }
.x { position: absolute; top: 10px; right: 12px; width: 30px; height: 30px; border-radius: 50%; border: 0; background: var(--k-sunken); color: var(--k-fg-2); display: grid; place-items: center; cursor: pointer; }`
  }
  render() {
    const c = this.config
    return `<div class="k-card"><button class="open" type="button" aria-haspopup="dialog">${icon(c.icon, 20)}<span>${escapeHtml(c.name)}</span><span class="ch">${icon('mdi:chevron-up', 20)}</span></button>
<div class="wrap"><div class="scrim"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(c.title || c.name)}" style="--sh:${clamp(Number(c.height) || 70, 30, 95)}vh"><div class="grab" aria-hidden="true"><i></i></div><button class="x" type="button" aria-label="Close">${icon('mdi:close', 16)}</button>
${c.title || c.description ? `<div class="hd"><b>${escapeHtml(c.title || '')}</b><small>${escapeHtml(c.description || '')}</small></div>` : ''}<div class="body"></div></div></div></div>`
  }
  build() {
    const wrap = this.$('.wrap'), sheet = this.$('.sheet')
    this.nested = new NestedCards(this)
    this.$('.open').addEventListener('click', () => this.show(true))
    this.$('.x').addEventListener('click', () => this.show(false))
    this.$('.scrim').addEventListener('click', () => this.show(false))
    sheet.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.show(false) })
    let d = null
    const grab = this.$('.grab')
    grab.addEventListener('pointerdown', (e) => { d = { y: e.clientY, t: performance.now(), dy: 0 }; grab.setPointerCapture(e.pointerId); sheet.classList.add('drag') })
    grab.addEventListener('pointermove', (e) => { if (!d) return; d.dy = e.clientY - d.y; const y = d.dy < 0 ? d.dy / 4 : d.dy; sheet.style.setProperty('--y', `${y}px`) })
    const up = () => {
      if (!d) return
      const v = d.dy / Math.max(1, performance.now() - d.t), far = d.dy > sheet.clientHeight * 0.3; d = null
      sheet.classList.remove('drag'); sheet.style.setProperty('--y', '0px')
      if (far || v > 0.5) this.show(false)
    }
    grab.addEventListener('pointerup', up); grab.addEventListener('pointercancel', up)
    void wrap
  }
  async show(on) {
    haptic()
    if (on && !this.built) { this.built = true; await this.nested.build(this.config.cards || [], (els) => this.$('.body').replaceChildren(...els)); this.nested.hass = this.hass }
    this.$('.k-card').classList.toggle('on', on)
    document.documentElement.style.overflow = on ? 'hidden' : ''
    if (on) setTimeout(() => this.$('.x').focus(), reducedMotion() ? 0 : 300)
    else this.$('.open').focus()
  }
  hassChanged() { if (this.nested && this.built) this.nested.hass = this.hass }
  disconnected() { document.documentElement.style.overflow = '' }
  update() {}
  getGridOptions() { return { columns: 12, rows: 1, min_columns: 6 } }
}

register(SmoothDrawer)
