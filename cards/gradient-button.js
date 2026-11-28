/**
 * Kokonut Gradient Button → Lovelace.
 * A layered button with a gradient border and a soft inner glow, in emerald,
 * purple or orange. The glow brightens while the entity is on.
 *
 *   type: custom:kokonut-gradient-button
 *   entity: light.living_room
 *   name: Living room
 *   icon: mdi:sofa
 *   variant: emerald | purple | orange
 */
import { KokoCard, register, buttonForm, icon, escapeHtml, haptic, isActive, sel, field } from './core.js'

const THEMES = {
  emerald: ['#10b981', '#34d399', '#065f46', '#a7f3d0'],
  purple: ['#8b5cf6', '#c084fc', '#4c1d95', '#ddd6fe'],
  orange: ['#f97316', '#fbbf24', '#7c2d12', '#fed7aa'],
}

class GradientButton extends KokoCard {
  static tag = 'kokonut-gradient-button'
  static cardName = 'Kokonut Gradient Button'
  static description = 'A gradient-bordered button with a soft inner glow that lights up when on.'
  static form() { return buttonForm([field('variant', sel.choose(['emerald', 'purple', 'orange']), 'Colour')]) }
  static defaults() { return { name: 'Welcome', variant: 'emerald' } }
  static getStubConfig(hass) { const e = hass && Object.keys(hass.states).find((x) => x.startsWith('light.')); return e ? { entity: e, variant: 'emerald' } : { name: 'Welcome' } }
  css() {
    return `.k-card { padding: 12px; display: flex; justify-content: center; }
:host([plain]) .k-card { padding: 0; }
button { position: relative; isolation: isolate; display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-width: 140px; height: 44px; padding: 0 20px; border: 0; border-radius: 12px; cursor: pointer; font: 600 14px/1 inherit; color: var(--g4); background: transparent; transition: transform .15s cubic-bezier(.34,1.56,.64,1); }
:host(:not([dark])) button { color: var(--g3); }
button::before { content: ''; position: absolute; inset: 0; z-index: -2; border-radius: 12px; padding: 1.5px; background: linear-gradient(135deg, var(--g1), var(--g2), var(--g1)); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; }
button::after { content: ''; position: absolute; inset: 1.5px; z-index: -1; border-radius: 10.5px; background: radial-gradient(120% 140% at 50% 120%, color-mix(in srgb, var(--g1) calc(var(--glow) * 1%), transparent), transparent 70%), var(--k-bg); transition: background .3s; }
button:hover { --glow: calc(var(--base) + 15); } button:active { transform: scale(.96); }
button:focus-visible { outline: 2px solid var(--g1); outline-offset: 3px; }
.k-card { --glow: var(--base); }`
  }
  render() { return '<div class="k-card"><button type="button"><span class="ic"></span><span class="lb"></span></button></div>' }
  build() {
    const t = THEMES[this.config.variant] || THEMES.emerald, box = this.$('.k-card')
    ;['--g1', '--g2', '--g3', '--g4'].forEach((k, i) => box.style.setProperty(k, t[i]))
    this.$('button').addEventListener('click', () => { haptic(); this.press() })
    this.update()
  }
  update() {
    const c = this.config, st = this.stateObj, on = isActive(st)
    this.$('.ic').innerHTML = c.icon ? icon(c.icon, 18) : ''
    this.$('.lb').textContent = c.name || (st && st.attributes.friendly_name) || 'Welcome'
    this.$('.k-card').style.setProperty('--base', on ? '55' : '22')
    this.$('button').setAttribute('aria-pressed', String(on))
  }
  getGridOptions() { return { columns: 6, rows: 1, min_columns: 3 } }
}

register(GradientButton)
void escapeHtml
