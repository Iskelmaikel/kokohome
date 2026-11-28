/**
 * Kokonut Slide Text Button → Lovelace.
 * A link button whose label slides up on hover to reveal another line. It
 * fades and slides in when it appears. On touch the second line shows while
 * pressed.
 *
 *   type: custom:kokonut-slide-text-button
 *   name: Cameras
 *   hover_text: '{camera.front_door.name} and 2 more'
 *   variant: default | ghost
 *   navigation_path: /lovelace/cameras     # shortcut for a navigate action
 */
import { KokoCard, register, buttonForm, fillTemplate, templateEntities, icon, haptic, sel, field, row } from './core.js'

class SlideTextButton extends KokoCard {
  static tag = 'kokonut-slide-text-button'
  static cardName = 'Kokonut Slide Text Button'
  static description = 'A link button whose label slides to reveal a second line.'
  static form() { return buttonForm([field('hover_text', sel.text(), 'Second line', 'Supports {state} and {sensor.x}'), row(field('variant', sel.choose(['default', 'ghost']), 'Style'), field('animate_in', sel.bool(), 'Animate in')), field('navigation_path', sel.text(), 'Go to', 'e.g. /lovelace/cameras')]) }
  static defaults() { return { name: 'Browse', variant: 'default', animate_in: true } }
  static getStubConfig() { return { name: 'Cameras', hover_text: 'Open the cameras view', navigation_path: '/lovelace/cameras' } }
  watched() { return [this.config.entity, ...templateEntities(this.config.name), ...templateEntities(this.config.hover_text)].filter(Boolean) }
  css() {
    return `.k-card { padding: 12px; display: flex; justify-content: center; }
:host([plain]) .k-card { padding: 0; }
a { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 18px; border-radius: 10px; font: 500 14px/1 inherit; text-decoration: none; cursor: pointer; background: #18181b; color: #fafafa; overflow: hidden; transition: transform .15s; }
:host([dark]) a { background: #fafafa; color: #18181b; }
a.ghost { background: transparent; color: var(--k-fg); border: 1px solid var(--k-line); }
a:active { transform: scale(.97); } a:focus-visible { outline: 2px solid var(--k-accent); outline-offset: 2px; }
.roll { position: relative; display: block; height: 1.2em; overflow: hidden; }
.roll span { display: block; line-height: 1.2em; transition: transform .35s cubic-bezier(.22,1,.36,1); white-space: nowrap; }
a:hover .roll span, a.held .roll span { transform: translateY(-100%); }
.in { animation: in .5s cubic-bezier(.22,1,.36,1) both; } @keyframes in { from { opacity: 0; transform: translateY(8px) } }
@media (prefers-reduced-motion: reduce) { .roll span { transition: none } .in { animation: none } }`
  }
  render() {
    const c = this.config
    return `<div class="k-card"><a class="${c.variant === 'ghost' ? 'ghost' : ''}${c.animate_in !== false ? ' in' : ''}" role="button" tabindex="0">${c.icon ? icon(c.icon, 16) : ''}<span class="roll"><span class="a"></span><span class="b"></span></span></a></div>`
  }
  build() {
    const a = this.$('a')
    const go = () => { haptic(); const c = this.config; if (!c.tap_action && c.navigation_path) { history.pushState(null, '', c.navigation_path); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })) } else this.press() }
    a.addEventListener('click', go); a.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go() } })
    a.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') a.classList.add('held') })
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) a.addEventListener(ev, () => a.classList.remove('held'))
    if (!this.hass) this.update()
  }
  update() {
    const c = this.config, h = this.hass
    const top = fillTemplate(h, c.name, c.entity)
    this.$('.a').textContent = top
    this.$('.b').textContent = fillTemplate(h, c.hover_text, c.entity) || top
    this.$('a').setAttribute('aria-label', top)
  }
  getGridOptions() { return { columns: 6, rows: 1, min_columns: 3 } }
}

register(SlideTextButton)
