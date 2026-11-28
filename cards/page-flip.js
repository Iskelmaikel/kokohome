/**
 * Kokonut Page Flip → Lovelace.
 * A little book: each page holds its own cards. Drag the page edge (or tap
 * the arrows, or swipe) and the page curls over in 3D to reveal the next.
 *
 *   type: custom:kokonut-page-flip
 *   pages:
 *     - title: Lights
 *       cards: [{ type: tile, entity: light.living_room }]
 *     - title: Climate
 *       cards: [{ type: thermostat, entity: climate.living_room }]
 */
import { KokoCard, register, NestedCards, icon, escapeHtml, haptic, clamp, reducedMotion, sel, field } from './core.js'

class PageFlip extends KokoCard {
  static tag = 'kokonut-page-flip'
  static cardName = 'Kokonut Page Flip'
  static description = 'A book of pages, each holding cards, that curl over in 3D.'
  static form() {
    return [
      field('pages', sel.list({ title: ['Title', sel.text(), true], cards: ['Cards', sel.yaml()] }, 'title'), 'Pages', 'Each page holds a list of card configurations'),
      field('show_title', sel.bool(), 'Show page titles'),
    ]
  }
  static defaults() { return { show_title: true, pages: [] } }
  static getStubConfig() { return { pages: [{ title: 'Page one', cards: [{ type: 'markdown', content: 'Drag the corner to turn the page.' }] }, { title: 'Page two', cards: [{ type: 'markdown', content: 'Each page holds any cards.' }] }] } }
  validate(c) { if (c.pages && !Array.isArray(c.pages)) throw new Error('pages must be a list') }
  css() {
    return `.k-card { padding: 14px; }
.book { position: relative; perspective: 1600px; }
.pg { position: relative; min-height: 120px; }
.sheet .pg { background: var(--k-bg); min-height: 100%; }
.pg[hidden] { display: none; }
.pg h4 { margin: 0 0 10px; font: 600 13px/1.2 inherit; letter-spacing: .04em; text-transform: uppercase; color: var(--k-fg-3); }
.sheet { position: absolute; inset: 0; z-index: 5; transform-origin: 0 50%; transform-style: preserve-3d; pointer-events: none; border-radius: 12px; background: var(--k-bg); box-shadow: 0 0 0 1px var(--k-line); overflow: hidden; }
.sheet .face { position: relative; padding: 0; backface-visibility: hidden; overflow: hidden; }
.sheet .shade { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, rgb(0 0 0/0), rgb(0 0 0/.25)); opacity: var(--s, 0); }
.ctl { display: flex; align-items: center; gap: 8px; margin-top: 12px; }
.ctl button { width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--k-line); background: var(--k-raised); color: var(--k-fg); display: grid; place-items: center; cursor: pointer; }
.ctl button:disabled { opacity: .35; cursor: default; }
.ctl .n { flex: 1; text-align: center; font: 500 12px/1 inherit; color: var(--k-fg-3); font-variant-numeric: tabular-nums; }
.corner { position: absolute; right: 0; bottom: 0; width: 44px; height: 44px; z-index: 6; cursor: grab; touch-action: none; background: linear-gradient(225deg, transparent 50%, var(--k-sunken) 50%); border-bottom-right-radius: 12px; }
.corner::after { content: ''; position: absolute; right: 0; bottom: 0; width: 44px; height: 44px; background: linear-gradient(225deg, transparent 48%, rgb(0 0 0/.08) 50%, transparent 60%); }
.empty { color: var(--k-fg-3); font-size: 14px; padding: 16px 0; }`
  }
  render() {
    const pages = this.config.pages || []
    return `<div class="k-card"><div class="book">${pages.length ? pages.map((p, i) => `<section class="pg" data-i="${i}" ${i ? 'hidden' : ''}>${this.config.show_title && p.title ? `<h4>${escapeHtml(p.title)}</h4>` : ''}<div class="body"></div></section>`).join('') : '<div class="empty">Add pages in the editor</div>'}<span class="corner" aria-hidden="true"></span></div>
<div class="ctl"><button class="prev" type="button" aria-label="Previous page">${icon('mdi:chevron-left', 18)}</button><span class="n"></span><button class="next" type="button" aria-label="Next page">${icon('mdi:chevron-right', 18)}</button></div></div>`
  }
  build() {
    const pages = this.config.pages || []
    this.i = 0
    this.nested = pages.map(() => new NestedCards(this))
    pages.forEach((p, i) => this.nested[i].build(p.cards || (p.card ? [p.card] : []), (els) => this.$(`.pg[data-i="${i}"] .body`).replaceChildren(...els)))
    this.$('.prev').addEventListener('click', () => this.flip(-1))
    this.$('.next').addEventListener('click', () => this.flip(1))
    const book = this.$('.book'); let sx = null
    book.addEventListener('pointerdown', (e) => { if (e.target.closest('.corner')) { sx = e.clientX; e.target.setPointerCapture(e.pointerId) } })
    book.addEventListener('pointermove', (e) => { if (sx == null) return; const w = book.clientWidth; this.peel(clamp((sx - e.clientX) / w, 0, 1)) })
    const up = (e) => { if (sx == null) return; const p = (sx - e.clientX) / book.clientWidth; sx = null; if (p > 0.25 || Math.abs(p) < 0.02) this.flip(1, true); else this.unpeel() }
    book.addEventListener('pointerup', up); book.addEventListener('pointercancel', up)
    // swipe anywhere (touch)
    let ts = null
    book.addEventListener('touchstart', (e) => { ts = e.touches[0].clientX }, { passive: true })
    book.addEventListener('touchend', (e) => { if (ts == null) return; const dx = e.changedTouches[0].clientX - ts; ts = null; if (Math.abs(dx) > 60) this.flip(dx < 0 ? 1 : -1) }, { passive: true })
    this.paint()
  }
  hassChanged() { for (const n of this.nested || []) n.hass = this.hass }
  update() {}
  paint() {
    const n = (this.config.pages || []).length
    this.$('.n').textContent = n ? `${this.i + 1} / ${n}` : ''
    this.$('.prev').disabled = this.i <= 0; this.$('.next').disabled = this.i >= n - 1
    const corner = this.$('.corner'); if (corner) corner.style.display = this.i >= n - 1 ? 'none' : ''
  }
  // The page itself moves onto the turning sheet, so its live cards turn with it.
  makeSheet(from) {
    const src = this.$(`.pg[data-i="${from}"]`), book = this.$('.book')
    const sheet = document.createElement('div'); sheet.className = 'sheet'
    const face = document.createElement('div'); face.className = 'face'
    sheet.style.inset = '0 0 auto 0'
    sheet._page = src; sheet._home = src.nextSibling
    src.hidden = false; face.append(src)
    sheet.append(face, Object.assign(document.createElement('div'), { className: 'shade' }))
    book.append(sheet)
    return sheet
  }
  dropSheet(s) {
    if (!s || !s.isConnected) return
    const pg = s._page, book = this.$('.book'), pages = this.$$('.book > .pg')
    const after = pages.find((p) => Number(p.dataset.i) > Number(pg.dataset.i))
    book.insertBefore(pg, after || this.$('.corner'))
    s.remove()
  }
  peel(p) {
    if (this.i >= (this.config.pages || []).length - 1) return
    if (!this.sheet) { this.sheet = this.makeSheet(this.i); this.show(this.i + 1) }
    this.sheet.style.transition = 'none'
    this.sheet.style.transform = `rotateY(${-p * 180}deg)`; this.sheet.style.setProperty('--s', String(p))
  }
  unpeel() {
    if (!this.sheet) return
    const s = this.sheet; this.sheet = null
    s.style.transition = 'transform .4s cubic-bezier(.22,1,.36,1)'; s.style.transform = 'rotateY(0deg)'
    setTimeout(() => { this.dropSheet(s); this.show(this.i) }, 400)
  }
  show(i) { this.$$('.book > .pg').forEach((p) => { p.hidden = Number(p.dataset.i) !== i }) }
  flip(dir, fromPeel) {
    const n = (this.config.pages || []).length, to = this.i + dir
    if (to < 0 || to >= n) { if (fromPeel) this.unpeel(); return }
    haptic()
    if (reducedMotion()) { if (this.sheet) { this.dropSheet(this.sheet); this.sheet = null } this.i = to; this.show(to); return this.paint() }
    if (dir > 0) {
      const s = this.sheet || this.makeSheet(this.i); this.sheet = null
      this.show(to)
      requestAnimationFrame(() => { s.style.transition = 'transform .7s cubic-bezier(.45,.05,.25,1)'; s.style.transform = 'rotateY(-180deg)'; s.style.setProperty('--s', '1') })
      setTimeout(() => { this.dropSheet(s); this.show(this.i) }, 720)
    } else {
      // previous: the earlier page swings back in from the left
      const s = this.makeSheet(to); s.style.transform = 'rotateY(-180deg)'
      requestAnimationFrame(() => requestAnimationFrame(() => { s.style.transition = 'transform .7s cubic-bezier(.45,.05,.25,1)'; s.style.transform = 'rotateY(0deg)' }))
      setTimeout(() => { this.dropSheet(s); this.show(this.i) }, 720)
    }
    this.i = to; this.paint()
  }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(PageFlip)
