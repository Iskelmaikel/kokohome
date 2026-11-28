/**
 * Kokonut Account Menu → Lovelace.
 * Your avatar and name (the signed-in Home Assistant user, or a person
 * entity) that opens a menu of actions. Items marked `confirm` need a short
 * press-and-hold, for things like "Leave home" or "Restart".
 *
 *   type: custom:kokonut-account-menu
 *   person: person.maikel              # optional: picture + home/away
 *   items:
 *     - { name: Profile, icon: mdi:account, tap_action: { action: navigate, navigation_path: /profile } }
 *     - { name: Leave home, icon: mdi:exit-run, confirm: true, tap_action: { action: perform-action, perform_action: script.leave_home } }
 */
import { KokoCard, register, runAction, icon, escapeHtml, haptic, sel, field } from './core.js'

class AccountMenu extends KokoCard {
  static tag = 'kokonut-account-menu'
  static cardName = 'Kokonut Account Menu'
  static description = 'Your avatar with a menu of actions; risky ones need a press-and-hold.'
  static form() {
    return [
      field('person', sel.entity('person'), 'Person', 'Defaults to the signed-in user'),
      field('subtitle', sel.text(), 'Subtitle', 'Defaults to home/away'),
      field('items', sel.list({ name: ['Name', sel.text(), true], icon: ['Icon', sel.icon()], confirm: ['Hold to confirm', sel.bool()], tap_action: ['Action', sel.action()] }, 'name'), 'Menu items'),
    ]
  }
  static defaults() { return { items: [{ name: 'Profile', icon: 'mdi:account-circle', tap_action: { action: 'navigate', navigation_path: '/profile' } }, { name: 'Settings', icon: 'mdi:cog', tap_action: { action: 'navigate', navigation_path: '/config' } }] } }
  static getStubConfig(hass) { const p = hass && Object.keys(hass.states).find((x) => x.startsWith('person.')); return p ? { person: p } : {} }
  watched() { return [this.config.person].filter(Boolean) }
  css() {
    return `.k-card { position: relative; padding: 10px; overflow: visible; }
.who { display: flex; align-items: center; gap: 12px; width: 100%; padding: 6px; border: 0; border-radius: 12px; background: none; color: var(--k-fg); cursor: pointer; text-align: left; font: inherit; }
.who:hover { background: var(--k-sunken); }
.av { position: relative; width: 40px; height: 40px; flex: none; border-radius: 50%; background: var(--k-accent) center/cover; color: #fff; display: grid; place-items: center; font: 600 15px/1 inherit; }
.av .dot { position: absolute; right: -1px; bottom: -1px; width: 11px; height: 11px; border-radius: 50%; border: 2px solid var(--k-bg); background: #a1a1aa; } .av .dot.home { background: #10b981; }
.who b { display: block; font: 600 14px/1.2 inherit; } .who small { font: 12px/1.3 inherit; color: var(--k-fg-3); }
.who .t { flex: 1; min-width: 0; }
.chev { color: var(--k-fg-3); transition: transform .25s; display: flex; } .open .chev { transform: rotate(180deg); }
.menu { position: absolute; left: 10px; right: 10px; top: calc(100% - 6px); z-index: 20; padding: 6px; border-radius: 14px; background: var(--k-raised); border: 1px solid var(--k-line); box-shadow: 0 12px 32px -8px rgb(0 0 0/.35); opacity: 0; transform: translateY(-6px) scale(.98); transform-origin: top; pointer-events: none; transition: opacity .18s, transform .22s cubic-bezier(.22,1,.36,1); }
.open .menu { opacity: 1; transform: none; pointer-events: auto; }
.it { position: relative; display: flex; align-items: center; gap: 10px; width: 100%; height: 38px; padding: 0 10px; border: 0; border-radius: 9px; background: none; color: var(--k-fg); font: 500 14px/1 inherit; cursor: pointer; overflow: hidden; text-align: left; }
.it:hover, .it:focus-visible { background: var(--k-sunken); outline: none; }
.it ha-icon { color: var(--k-fg-3); } .it .hint { margin-left: auto; font-size: 11px; color: var(--k-fg-3); }
.it.risky { color: #ef4444; } .it.risky ha-icon { color: #ef4444; }
.it .fill { position: absolute; inset: 0; background: rgb(239 68 68/.14); transform: scaleX(0); transform-origin: left; }
.it.holding .fill { transform: scaleX(1); transition: transform var(--hold) linear; }`
  }
  render() {
    const items = this.config.items || []
    return `<div class="k-card"><button class="who" type="button" aria-haspopup="menu" aria-expanded="false"><span class="av"><span class="ini"></span><span class="dot"></span></span><span class="t"><b></b><small></small></span><span class="chev">${icon('mdi:chevron-down', 18)}</span></button>
<div class="menu" role="menu">${items.map((it, i) => `<button class="it${it.confirm ? ' risky' : ''}" role="menuitem" type="button" data-i="${i}"><span class="fill"></span>${icon(it.icon || 'mdi:circle-small', 18)}<span>${escapeHtml(it.name)}</span>${it.confirm ? '<span class="hint">Hold</span>' : ''}</button>`).join('')}</div></div>`
  }
  build() {
    const card = this.$('.k-card'), who = this.$('.who')
    this.toggle = (on) => { card.classList.toggle('open', on); who.setAttribute('aria-expanded', String(on)); if (on) setTimeout(() => { const f = this.$('.it'); f && f.focus() }, 50) }
    who.addEventListener('click', () => { haptic(); this.toggle(!card.classList.contains('open')) })
    this.outside = (e) => { if (!e.composedPath().includes(this)) this.toggle(false) }
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { this.toggle(false); who.focus() }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const its = this.$$('.it'), k = its.indexOf(this.shadowRoot.activeElement); e.preventDefault(); its[(k + (e.key === 'ArrowDown' ? 1 : its.length - 1)) % its.length].focus() }
    })
    for (const el of this.$$('.it')) {
      const it = this.config.items[el.dataset.i], HOLD = 900
      if (!it.confirm) { el.addEventListener('click', () => this.run(it)); continue }
      el.style.setProperty('--hold', `${HOLD}ms`)
      let t = null
      const start = (e) => { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; if (e.repeat) return; el.classList.add('holding'); haptic(); t = setTimeout(() => { el.classList.remove('holding'); t = null; haptic('heavy'); this.run(it) }, HOLD) }
      const stop = () => { if (t) { clearTimeout(t); t = null } el.classList.remove('holding') }
      el.addEventListener('pointerdown', start); el.addEventListener('keydown', start)
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'keyup']) el.addEventListener(ev, stop)
    }
  }
  connected() { document.addEventListener('pointerdown', this.outside, true) }
  disconnected() { document.removeEventListener('pointerdown', this.outside, true) }
  run(it) { haptic(); this.toggle(false); if (it.tap_action) runAction(this, this.hass, it.tap_action) }
  update() {
    const h = this.hass, c = this.config, ps = c.person && h && h.states[c.person]
    const name = (ps && ps.attributes.friendly_name) || (h && h.user && h.user.name) || 'You'
    const pic = ps && ps.attributes.entity_picture
    const av = this.$('.av'); av.style.backgroundImage = pic ? `url("${pic}")` : ''
    this.$('.ini').textContent = pic ? '' : name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
    const dot = this.$('.dot'); dot.style.display = ps ? '' : 'none'; dot.classList.toggle('home', ps && ps.state === 'home')
    this.$('.who b').textContent = name
    this.$('.who small').textContent = c.subtitle || (ps ? (ps.state === 'home' ? 'Home' : ps.state === 'not_home' ? 'Away' : ps.state) : (h && h.user && h.user.is_admin ? 'Administrator' : 'Signed in'))
  }
  getGridOptions() { return { columns: 6, rows: 'auto', min_columns: 4 } }
}

register(AccountMenu)
