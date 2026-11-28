/**
 * Kokonut Cart Button → Lovelace.
 * An add-to-cart button: tapping it flies a dot into the bag and bumps the
 * badge. Expand the bag to change quantities and check out. Quantities live
 * in counter or input_number helpers, so they're shared across devices; the
 * checkout runs any action (a script that orders, a notification…).
 *
 *   type: custom:kokonut-cart-button
 *   title: Coffee corner
 *   currency: €
 *   items:
 *     - { name: Espresso beans, entity: input_number.beans, price: 12.5 }
 *     - { name: Oat milk, entity: counter.oat_milk, price: 2.2 }
 *   checkout_action: { action: perform-action, perform_action: script.order_coffee }
 */
import { KokoCard, register, icon, escapeHtml, haptic, clamp, sel, field, row } from './core.js'

class CartButton extends KokoCard {
  static tag = 'kokonut-cart-button'
  static cardName = 'Kokonut Cart Button'
  static description = 'Add-to-cart button with a bag, quantity steppers and checkout.'
  static form() {
    return [
      row(field('title', sel.text(), 'Title'), field('currency', sel.text(), 'Currency')),
      field('items', sel.list({ name: ['Name', sel.text(), true], entity: ['Quantity helper', sel.entity(['counter', 'input_number'])], price: ['Price', sel.number(0, 100000, 0.01)], icon: ['Icon', sel.icon()] }, 'name'), 'Items', 'Quantities are stored in counter or input_number helpers'),
      field('checkout_label', sel.text(), 'Checkout label'),
      field('checkout_action', sel.action(), 'Checkout action'),
      field('clear_on_checkout', sel.bool(), 'Empty the bag after checkout'),
    ]
  }
  static defaults() { return { title: 'Cart', currency: '€', checkout_label: 'Checkout', clear_on_checkout: true, items: [{ name: 'Coffee beans', price: 12.5, icon: 'mdi:coffee' }, { name: 'Oat milk', price: 2.2, icon: 'mdi:cup' }] } }
  static getStubConfig() { return { title: 'Coffee corner', items: [{ name: 'Coffee beans', price: 12.5, icon: 'mdi:coffee' }, { name: 'Oat milk', price: 2.2, icon: 'mdi:cup' }] } }
  validate(c) { if (c.items && !Array.isArray(c.items)) throw new Error('items must be a list') }
  watched() { return (this.config.items || []).map((i) => i && i.entity).filter(Boolean) }
  css() {
    return `.k-card { padding: 14px; }
.top { display: flex; align-items: center; gap: 10px; }
.top h3 { margin: 0; flex: 1; font: 600 15px/1.2 inherit; color: var(--k-fg); }
.bag { position: relative; width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--k-line); background: var(--k-raised); color: var(--k-fg); display: grid; place-items: center; cursor: pointer; }
.bag.bump { animation: bump .4s cubic-bezier(.34,1.56,.64,1); } @keyframes bump { 40% { transform: scale(1.15) rotate(-6deg) } }
.badge { position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; padding: 0 5px; box-sizing: border-box; border-radius: 9px; background: var(--k-accent); color: #fff; font: 600 11px/18px ui-sans-serif, system-ui; text-align: center; font-variant-numeric: tabular-nums; transform: scale(0); transition: transform .25s cubic-bezier(.34,1.56,.64,1); }
.badge.has { transform: scale(1); }
.list { display: grid; gap: 8px; margin-top: 12px; }
.it { display: grid; grid-template-columns: 32px 1fr auto auto; align-items: center; gap: 10px; }
.it .ico { width: 32px; height: 32px; border-radius: 8px; background: var(--k-sunken); display: grid; place-items: center; color: var(--k-fg-2); }
.it .nm { font: 500 14px/1.2 inherit; color: var(--k-fg); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.it .pr { display: block; font: 12px/1.3 inherit; color: var(--k-fg-3); }
.add { height: 32px; padding: 0 12px; border-radius: 8px; border: 0; background: #18181b; color: #fafafa; font: 500 13px/1 inherit; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; transition: transform .12s; }
:host([dark]) .add { background: #fafafa; color: #18181b; }
.add:active { transform: scale(.95); }
.step { display: inline-flex; align-items: center; height: 32px; border: 1px solid var(--k-line); border-radius: 8px; overflow: hidden; }
.step button { width: 28px; height: 100%; border: 0; background: none; color: var(--k-fg); cursor: pointer; display: grid; place-items: center; }
.step button:hover { background: var(--k-sunken); }
.step b { min-width: 22px; text-align: center; font: 600 13px/1 inherit; font-variant-numeric: tabular-nums; }
.it:not(.in) .step, .it.in .add { display: none; }
.foot { display: flex; align-items: center; gap: 12px; margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--k-line); }
.foot .tot { flex: 1; font: 12px/1.3 inherit; color: var(--k-fg-3); } .foot .tot b { display: block; font: 600 17px/1.2 inherit; color: var(--k-fg); font-variant-numeric: tabular-nums; }
.co { height: 36px; padding: 0 16px; border-radius: 10px; border: 0; background: var(--k-accent); color: #fff; font: 600 14px/1 inherit; cursor: pointer; }
.co:disabled { opacity: .4; cursor: default; }
.dot { position: fixed; z-index: 9; width: 10px; height: 10px; margin: -5px 0 0 -5px; border-radius: 50%; background: var(--k-accent); pointer-events: none; }
.thanks { color: #10b981; font: 500 13px/1 inherit; }`
  }
  render() {
    const c = this.config
    const items = (c.items || []).map((it, i) => `<div class="it" data-i="${i}"><span class="ico">${icon(it.icon || 'mdi:package-variant-closed', 16)}</span>
<span class="nm">${escapeHtml(it.name)}<span class="pr">${this.money(Number(it.price) || 0)}</span></span>
<button class="add" type="button" aria-label="Add ${escapeHtml(it.name)}">${icon('mdi:plus', 14)}Add</button>
<span class="step"><button type="button" data-d="-1" aria-label="One less">${icon('mdi:minus', 14)}</button><b>0</b><button type="button" data-d="1" aria-label="One more">${icon('mdi:plus', 14)}</button></span></div>`).join('')
    return `<div class="k-card"><div class="top"><h3>${escapeHtml(c.title)}</h3><button class="bag" type="button" aria-label="Bag">${icon('mdi:shopping-outline', 20)}<span class="badge">0</span></button></div>
<div class="list">${items}</div>
<div class="foot"><span class="tot">Subtotal<b>${this.money(0)}</b></span><button class="co" type="button" disabled>${escapeHtml(c.checkout_label)}</button></div></div>`
  }
  money(v) { const c = this.config.currency || ''; return `${c}${v.toFixed(2)}` }
  build() {
    this.local = (this.config.items || []).map(() => 0)
    this.$('.list').addEventListener('click', (e) => {
      const row = e.target.closest('.it'); if (!row) return
      const i = Number(row.dataset.i)
      if (e.target.closest('.add')) { this.fly(e.target.closest('.add')); this.change(i, 1) }
      const s = e.target.closest('.step button'); if (s) this.change(i, Number(s.dataset.d))
    })
    this.$('.co').addEventListener('click', () => this.checkout())
    this.$('.bag').addEventListener('click', () => this.$('.list').scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
    this.paint()
  }
  qty(i) {
    const it = this.config.items[i], st = it && it.entity && this.hass && this.hass.states[it.entity]
    if (st) { const n = Number(st.state); return Number.isFinite(n) ? n : 0 }
    return this.local[i] || 0
  }
  change(i, d) {
    haptic()
    const it = this.config.items[i], h = this.hass, n = clamp(this.qty(i) + d, 0, 999)
    const st = it.entity && h && h.states[it.entity]
    if (st) {
      const dom = it.entity.split('.')[0]
      if (dom === 'counter') h.callService('counter', d > 0 ? 'increment' : 'decrement', { entity_id: it.entity })
      else h.callService(dom, 'set_value', { entity_id: it.entity, value: n })
    } else this.local[i] = n
    // optimistic paint
    this.local[i] = n; this.optimistic = { i, n, t: Date.now() }
    this.paint()
  }
  paint() {
    let count = 0, sum = 0
    this.$$('.it').forEach((row, i) => {
      let q = this.qty(i)
      if (this.optimistic && this.optimistic.i === i && Date.now() - this.optimistic.t < 1500) q = this.optimistic.n
      row.classList.toggle('in', q > 0); row.querySelector('.step b').textContent = String(q)
      count += q; sum += q * (Number(this.config.items[i].price) || 0)
    })
    const badge = this.$('.badge')
    if (String(count) !== badge.textContent) { const bag = this.$('.bag'); bag.classList.remove('bump'); void bag.offsetWidth; bag.classList.add('bump') }
    badge.textContent = String(count); badge.classList.toggle('has', count > 0)
    const tb = this.$('.tot b'); if (tb) tb.textContent = this.money(sum)
    this.$('.co').disabled = count === 0
  }
  fly(from) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const a = from.getBoundingClientRect(), b = this.$('.bag').getBoundingClientRect()
    const d = document.createElement('span'); d.className = 'dot'
    d.style.left = `${a.left + a.width / 2}px`; d.style.top = `${a.top + a.height / 2}px`
    this.$('.k-card').append(d)
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2)
    d.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx / 2}px, ${dy / 2 - 40}px) scale(1.2)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(.4)`, opacity: 0.6 }], { duration: 520, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => d.remove()
  }
  async checkout() {
    const c = this.config
    haptic('success')
    if (c.checkout_action) await this.action('checkout_action')
    if (c.clear_on_checkout !== false) {
      c.items.forEach((it, i) => {
        const h = this.hass, st = it.entity && h && h.states[it.entity]
        if (st) { const dom = it.entity.split('.')[0]; dom === 'counter' ? h.callService('counter', 'reset', { entity_id: it.entity }) : h.callService(dom, 'set_value', { entity_id: it.entity, value: 0 }) }
        this.local[i] = 0
      })
      this.optimistic = null
    }
    const tot = this.$('.tot'), old = tot.innerHTML
    tot.innerHTML = '<span class="thanks">Order placed</span>'
    setTimeout(() => { tot.innerHTML = old; this.paint() }, 1600)
    this.paint()
  }
  update() { this.optimistic = null; this.paint() }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 6 } }
}

register(CartButton)
