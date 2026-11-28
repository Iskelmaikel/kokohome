/**
 * Kokonut Scroll Index → Lovelace.
 * A scrolling panel of sections with a tick rail at the side, like the index
 * of a contacts list. The rail shows where you are; ticks swell under your
 * pointer and the section name pops out. Tap or drag on the rail to jump.
 *
 *   type: custom:kokonut-scroll-index
 *   height: 420
 *   sections:
 *     - title: Living room
 *       cards: [{ type: tile, entity: light.living_room }]
 *     - title: Kitchen
 *       cards: [{ type: tile, entity: light.kitchen }]
 */
import { KokoCard, register, NestedCards, escapeHtml, haptic, clamp, sel, field } from './core.js'

class ScrollIndex extends KokoCard {
  static tag = 'kokonut-scroll-index'
  static cardName = 'Kokonut Scroll Index'
  static description = 'Scrolling sections of cards with a tick-rail index to jump between them.'
  static form() {
    return [
      field('sections', sel.list({ title: ['Title', sel.text(), true], cards: ['Cards', sel.yaml()] }, 'title'), 'Sections'),
      field('height', sel.number(200, 900, 10, 'px'), 'Height'),
    ]
  }
  static defaults() { return { height: 420, sections: [] } }
  static getStubConfig() { return { sections: ['Living room', 'Kitchen', 'Bedroom'].map((t) => ({ title: t, cards: [{ type: 'markdown', content: `Cards for the ${t.toLowerCase()}` }] })) } }
  validate(c) { if (c.sections && !Array.isArray(c.sections)) throw new Error('sections must be a list') }
  css() {
    return `.k-card { position: relative; padding: 0; }
.sc { height: var(--h); overflow: auto; overscroll-behavior: contain; padding: 4px 44px 16px 14px; scroll-behavior: smooth; scrollbar-width: none; }
.sc::-webkit-scrollbar { display: none; }
@media (prefers-reduced-motion: reduce) { .sc { scroll-behavior: auto } }
section { padding-top: 10px; }
section h4 { position: sticky; top: -4px; z-index: 2; margin: 0 -4px 8px; padding: 8px 4px; font: 600 13px/1 inherit; letter-spacing: .04em; text-transform: uppercase; color: var(--k-fg-3); background: linear-gradient(var(--k-bg) 70%, transparent); }
section .body { display: grid; gap: 8px; }
.rail { position: absolute; top: 12px; bottom: 12px; right: 6px; width: 30px; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-end; touch-action: none; cursor: pointer; }
.tk { position: relative; height: 2px; width: 8px; border-radius: 1px; background: var(--k-line); transition: width .15s, background .15s; }
.tk.sec { width: 14px; background: var(--k-fg-3); }
.tk.cur { background: var(--k-accent); width: 18px; }
.tip { position: absolute; right: 36px; transform: translateY(-50%); padding: 5px 9px; border-radius: 8px; background: #18181b; color: #fafafa; font: 600 12px/1 inherit; white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity .15s; }
:host([dark]) .tip { background: #fafafa; color: #18181b; }
.rail.hover + .tip, .tip.on { opacity: 1; }`
  }
  render() {
    const secs = this.config.sections || []
    return `<div class="k-card"><div class="sc" style="--h:${Number(this.config.height) || 420}px">${secs.map((s, i) => `<section data-i="${i}"><h4>${escapeHtml(s.title)}</h4><div class="body"></div></section>`).join('') || '<p style="color:var(--k-fg-3)">Add sections in the editor</p>'}</div>
<div class="rail" role="navigation" aria-label="Sections"></div><span class="tip"></span></div>`
  }
  build() {
    const secs = this.config.sections || [], sc = this.$('.sc'), rail = this.$('.rail'), tip = this.$('.tip')
    this.nested = secs.map(() => new NestedCards(this))
    secs.forEach((s, i) => this.nested[i].build(s.cards || [], (els) => this.$(`section[data-i="${i}"] .body`).replaceChildren(...els)))
    // ~4 ticks per section; section ticks are longer
    const per = 4, n = Math.max(1, secs.length) * per
    rail.innerHTML = Array.from({ length: n }, (_, k) => `<i class="tk${k % per === 0 ? ' sec' : ''}" data-k="${k}"></i>`).join('')
    const ticks = this.$$('.tk')
    const secAt = (y) => { const r = rail.getBoundingClientRect(); return clamp(Math.floor(((y - r.top) / r.height) * secs.length), 0, secs.length - 1) }
    const swell = (y) => { const r = rail.getBoundingClientRect(); ticks.forEach((t, k) => { const ty = r.top + (k / (n - 1)) * r.height, d = Math.abs(ty - y); t.style.width = d < 40 ? `${8 + (1 - d / 40) * 16}px` : '' }) }
    const showTip = (y, i) => { const r = this.$('.k-card').getBoundingClientRect(); tip.style.top = `${y - r.top}px`; tip.textContent = secs[i] ? secs[i].title : ''; tip.classList.add('on') }
    const jump = (i) => { const el = this.$(`section[data-i="${i}"]`); if (el) sc.scrollTop = el.offsetTop - 4 }
    let down = false, last = -1
    rail.addEventListener('pointermove', (e) => { swell(e.clientY); const i = secAt(e.clientY); showTip(e.clientY, i); if (down && i !== last) { last = i; haptic('selection'); jump(i) } })
    rail.addEventListener('pointerdown', (e) => { down = true; rail.setPointerCapture(e.pointerId); last = secAt(e.clientY); jump(last); showTip(e.clientY, last); haptic() })
    const leave = () => { down = false; tip.classList.remove('on'); ticks.forEach((t) => (t.style.width = '')) }
    rail.addEventListener('pointerup', leave); rail.addEventListener('pointerleave', () => { if (!down) leave() }); rail.addEventListener('pointercancel', leave)
    sc.addEventListener('scroll', () => this.mark(), { passive: true })
    this.mark()
  }
  mark() {
    const sc = this.$('.sc'), ticks = this.$$('.tk'), n = ticks.length
    const max = Math.max(1, sc.scrollHeight - sc.clientHeight), k = Math.round((sc.scrollTop / max) * (n - 1))
    ticks.forEach((t, j) => t.classList.toggle('cur', j === k))
  }
  hassChanged() { for (const n of this.nested || []) n.hass = this.hass }
  update() {}
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(ScrollIndex)
