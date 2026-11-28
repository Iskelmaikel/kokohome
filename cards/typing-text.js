/**
 * Kokonut Typing Text → Lovelace.
 * Types phrases with a caret that blinks only while idle. Optionally hits a
 * neighbouring key, pauses and corrects it. Deletes by backspacing, or by
 * selecting the phrase and removing it in one go.
 *
 *   type: custom:kokonut-typing-text
 *   texts:                          # cycle through these (templates allowed)
 *     - Good morning
 *     - 'It is {sensor.outside_temperature} outside'
 *   text: '{state}'                 # or one text / the entity's state
 *   entity: sensor.washing_machine
 *   typos: true
 *   delete_mode: backspace | select
 *   typing_speed: 50                # ms per character
 *   pause: 1600                     # ms to read a phrase before deleting
 */
import { TextCard, register, fillTemplate, templateEntities, reducedMotion, wait, escapeHtml, sel, field, row } from './core.js'

const KEYS = 'qwertyuiop asdfghjkl zxcvbnm'
const neighbour = (ch) => {
  const lower = ch.toLowerCase(), i = KEYS.indexOf(lower)
  if (i < 0 || lower === ' ') return null
  const n = KEYS[i + (Math.random() < 0.5 ? -1 : 1)]
  return n && n !== ' ' ? (ch === lower ? n : n.toUpperCase()) : null
}

class TypingText extends TextCard {
  static tag = 'kokonut-typing-text'
  static cardName = 'Kokonut Typing Text'
  static description = 'A typewriter title with a blinking caret, optional typos and two delete styles.'
  static sample = 'Welcome home'
  static form() {
    return TextCard.textForm([
      field('texts', sel.text(), 'Or several phrases', 'One per line in YAML as a list; they are typed in turn', { selector: { text: { multiple: true } } }),
      row(field('typos', sel.bool(), 'Typos'), field('delete_mode', sel.choose(['backspace', 'select']), 'Delete by')),
      row(field('typing_speed', sel.number(15, 300, 5, 'ms'), 'Per character'), field('pause', sel.number(200, 10000, 100, 'ms'), 'Pause')),
    ])
  }
  static defaults() { return { ...TextCard.defaults(), typos: false, delete_mode: 'backspace', typing_speed: 50, pause: 1600 } }
  static getStubConfig() { return { texts: ['Welcome home', 'Lights are on', 'Have a nice evening'] } }
  watched() { return [...super.watched(), ...(this.config.texts || []).flatMap(templateEntities)] }
  textCss() {
    return `.caret { display: inline-block; width: .08em; height: 1em; margin-left: .04em; vertical-align: -.12em; background: currentColor; border-radius: 1px; }
.caret.idle { animation: blink 1s steps(1) infinite; } @keyframes blink { 50% { opacity: 0 } }
.sel { background: color-mix(in srgb, var(--k-accent) 30%, transparent); border-radius: 2px; }`
  }
  body() { return '<span class="typed"></span><span class="caret idle"></span>' }
  phrases() {
    const list = this.config.texts
    if (Array.isArray(list) && list.length) return list.map((t) => fillTemplate(this.hass, t, this.config.entity))
    return [this.value()]
  }
  value() { return Array.isArray(this.config.texts) && this.config.texts.length ? this.phrases().join('\u0001') : super.value() }
  show() { this.run = (this.run || 0) + 1; this.loop(this.run) }
  disconnected() { this.run = (this.run || 0) + 1 }
  connected() { if (this.shown !== null) this.show() }

  async loop(run) {
    const typed = this.$('.typed'), caret = this.$('.caret'), c = this.config
    const speed = Number(c.typing_speed) || 50, alive = () => run === this.run && this.isConnected
    const idle = (on) => caret.classList.toggle('idle', on)
    if (reducedMotion()) { typed.textContent = this.phrases()[0]; return }
    // Clear whatever is there first.
    while (typed.textContent && alive()) { typed.textContent = typed.textContent.slice(0, -1); await wait(18) }
    let k = 0
    while (alive()) {
      const list = this.phrases(), text = list[k % list.length]
      idle(false)
      for (let i = 0; i < text.length && alive(); i++) {
        const slip = c.typos && i > 2 && Math.random() < 0.06 && neighbour(text[i])
        if (slip) { typed.textContent += slip; await wait(speed * 3); typed.textContent = typed.textContent.slice(0, -1); await wait(speed * 1.5) }
        typed.textContent += text[i]
        await wait(speed * (0.6 + Math.random() * 0.8) * (text[i] === ' ' ? 1.6 : 1))
      }
      idle(true)
      if (list.length < 2) return
      await wait(Number(c.pause) || 1600)
      if (!alive()) return
      idle(false)
      if (c.delete_mode === 'select') {
        typed.innerHTML = `<span class="sel">${escapeHtml(typed.textContent)}</span>`; await wait(420); typed.textContent = ''
      } else {
        while (typed.textContent && alive()) { typed.textContent = typed.textContent.slice(0, -1); await wait(30) }
      }
      await wait(400); k++
    }
  }
}

register(TypingText)
