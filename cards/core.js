/**
 * Kokohome core — shared base for Kokonut-UI ports as Home Assistant Lovelace cards.
 * Dependency-free: plain custom elements + a tiny motion engine (tweens, springs,
 * motion values) standing in for the `motion` library the originals use.
 *
 * Kokonut UI is MIT licensed (https://github.com/kokonut-labs/kokonutui).
 */

export const VERSION = '1.1.0'

/* ------------------------------------------------------------------ easing */

function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const sx = (t) => ((ax * t + bx) * t + cx) * t
  const sy = (t) => ((ay * t + by) * t + cy) * t
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x
      if (Math.abs(e) < 1e-5) break
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= e / d
    }
    return sy(t)
  }
}

export const ease = {
  linear: (t) => t,
  out: bezier(0.23, 1, 0.32, 1),       // Kokonut EASE_OUT
  inOut: bezier(0.65, 0, 0.35, 1),     // Kokonut EASE_IN_OUT
  outQuad: bezier(0.25, 0.46, 0.45, 0.94),
  bezier,
}

export const reducedMotion = () =>
  !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/* ------------------------------------------------------------ motion value */

/**
 * A number that can be set directly or animated (tween or spring), notifying
 * subscribers every change and tracking its own velocity (units/second).
 */
export class MotionValue {
  constructor(v = 0) {
    this.v = v
    this.subs = new Set()
    this.anim = null
    this._hist = [] // [t, v] samples for velocity
  }
  get() { return this.v }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn) }
  _emit() { for (const f of this.subs) f(this.v) }
  _sample() {
    const t = performance.now()
    this._hist.push([t, this.v])
    while (this._hist.length > 2 && t - this._hist[0][0] > 100) this._hist.shift()
  }
  set(v) { this.stop(); this._write(v) }
  _write(v) { this.v = v; this._sample(); this._emit() }
  jump(v) { this.stop(); this._hist = []; this.v = v; this._emit() }
  getVelocity() {
    if (this.anim && this.anim.velocity != null) return this.anim.velocity
    const h = this._hist
    if (h.length < 2) return 0
    const [t0, v0] = h[0], [t1, v1] = h[h.length - 1]
    const dt = (t1 - t0) / 1000
    if (dt <= 0 || performance.now() - t1 > 80) return 0
    return (v1 - v0) / dt
  }
  stop() { if (this.anim) { this.anim.cancel(); this.anim = null } }
  /** Tween to target. opts: duration (s), ease, delay (s). Resolves on finish. */
  tween(to, { duration = 0.3, ease: e = ease.out, delay = 0 } = {}) {
    this.stop()
    const from = this.v
    if (reducedMotion() || duration <= 0) { this._write(to); return Promise.resolve() }
    return this._run((elapsed) => {
      const t = clamp((elapsed - delay) / duration, 0, 1)
      this._write(from + (to - from) * e(t))
      return t >= 1
    })
  }
  /** Spring to target. opts: stiffness, damping, mass, velocity (units/s). */
  spring(to, { stiffness = 400, damping = 40, mass = 1, velocity, restDelta = 0.01, restSpeed = 0.05 } = {}) {
    const v0 = velocity != null ? velocity : this.getVelocity()
    this.stop()
    if (reducedMotion()) { this._write(to); return Promise.resolve() }
    let x = this.v, v = v0
    const state = { velocity: v }
    return this._run((elapsed, dt) => {
      // Semi-implicit Euler in small sub-steps for stability.
      let remaining = Math.min(dt, 0.064)
      while (remaining > 0) {
        const h = Math.min(remaining, 1 / 240)
        const f = -stiffness * (x - to) - damping * v
        v += (f / mass) * h
        x += v * h
        remaining -= h
      }
      state.velocity = v
      const done = Math.abs(v) < restSpeed * Math.max(1, Math.abs(to)) && Math.abs(x - to) < restDelta
      this._write(done ? to : x)
      return done
    }, state)
  }
  _run(stepFn, extra = {}) {
    return new Promise((resolve) => {
      let raf = 0, start = 0, last = 0, cancelled = false
      const anim = {
        ...extra,
        get velocity() { return extra.velocity },
        cancel: () => { cancelled = true; cancelAnimationFrame(raf); resolve() },
      }
      const frame = (now) => {
        if (cancelled) return
        if (!start) { start = now; last = now }
        const dt = (now - last) / 1000
        last = now
        let finished = false
        try { finished = stepFn((now - start) / 1000, dt) } catch (e) { finished = true; console.error(e) }
        if (finished) { if (this.anim === anim) this.anim = null; resolve() }
        else raf = requestAnimationFrame(frame)
      }
      this.anim = anim
      raf = requestAnimationFrame(frame)
    })
  }
}

/** Derived value: recompute fn(...values) whenever any source changes. */
export function derive(sources, fn, onChange) {
  const run = () => onChange(fn(...sources.map((s) => s.get())))
  const offs = sources.map((s) => s.on(run))
  run()
  return () => offs.forEach((o) => o())
}

/** Swap content with Kokonut's "roll" transition (fade + y + blur). */
export function rollSwap(container, html, { dy = 10, blur = 2, duration = 200 } = {}) {
  const old = container.firstElementChild
  const next = document.createElement('span')
  next.className = 'roll'
  next.innerHTML = html
  if (reducedMotion() || !old) {
    container.replaceChildren(next)
    return
  }
  // Exit: up and out; enter: from below. popLayout-style: old is absolutely positioned.
  for (const el of [...container.children]) {
    if (el === old) continue
    el.remove()
  }
  old.style.position = 'absolute'
  old.animate(
    [{ opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' },
     { opacity: 0, transform: `translateY(${-dy}px)`, filter: `blur(${blur}px)` }],
    { duration, easing: 'cubic-bezier(0.23,1,0.32,1)', fill: 'forwards' },
  ).onfinish = () => old.remove()
  container.appendChild(next)
  next.animate(
    [{ opacity: 0, transform: `translateY(${dy}px)`, filter: `blur(${blur}px)` },
     { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' }],
    { duration, easing: 'cubic-bezier(0.23,1,0.32,1)' },
  )
}

/**
 * Rolling digits: every digit sits on its own 0–9 wheel and rolls to its new
 * value; separators stay still. Keyed from the right so units stay put when
 * the length changes. Container needs `display:inline-flex`.
 */
export function rollDigits(el, text, { duration = 380 } = {}) {
  const chars = String(text).split('')
  const key = (i) => chars.length - i
  const existing = new Map([...el.children].map((c) => [c.dataset.k, c]))
  const next = chars.map((ch, i) => {
    const isDigit = ch >= '0' && ch <= '9'
    const k = `${isDigit ? 'd' : 's'}${key(i)}`
    let node = existing.get(k)
    if (!node) {
      node = document.createElement('span')
      node.dataset.k = k
      if (isDigit) {
        node.className = 'rd'
        node.innerHTML = `<span class="rd-sizer">0</span><span class="rd-wheel" style="transition:transform ${duration}ms cubic-bezier(0.23,1,0.32,1)">${'0123456789'.split('').map((d) => `<span>${d}</span>`).join('')}</span>`
      }
    }
    if (isDigit) {
      const wheel = node.lastElementChild
      const target = `translateY(-${Number(ch) * 10}%)`
      if (!node.isConnected) { wheel.style.transition = 'none'; wheel.style.transform = target; requestAnimationFrame(() => { wheel.style.transition = `transform ${duration}ms cubic-bezier(0.23,1,0.32,1)` }) }
      else wheel.style.transform = target
    } else node.textContent = ch
    return node
  })
  el.replaceChildren(...next)
}
export const ROLL_CSS = `
.rd { position: relative; display: inline-block; height: 1em; overflow: hidden; line-height: 1; }
.rd-sizer { visibility: hidden; }
.rd-wheel { position: absolute; left: 0; right: 0; top: 0; display: flex; flex-direction: column; }
.rd-wheel > span { display: block; height: 1em; line-height: 1; }
@media (prefers-reduced-motion: reduce) { .rd-wheel { transition: none !important; } }
`

/* ------------------------------------------------------------------- icons */

// A few Lucide icons (ISC) as path data, 24x24, stroke-based.
const LUCIDE = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  'skip-forward': '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
  'skip-back': '<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  power: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'trending-up': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  'trending-down': '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>',
  'volume-2': '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
}

export function lucide(name, { size = 16, stroke = 2, cls = '' } = {}) {
  const body = LUCIDE[name] || ''
  return `<svg class="lucide ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`
}

/** An HA icon (mdi:…) via the frontend's own <ha-icon>, or a Lucide fallback. */
export function icon(name, size = 18) {
  if (!name) return ''
  if (name.startsWith('lucide:')) return lucide(name.slice(7), { size })
  return `<ha-icon icon="${escapeAttr(name)}" style="--mdc-icon-size:${size}px;width:${size}px;height:${size}px;display:inline-flex"></ha-icon>`
}

const DOMAIN_ICONS = {
  light: 'mdi:lightbulb', switch: 'mdi:toggle-switch', fan: 'mdi:fan', climate: 'mdi:air-conditioner',
  media_player: 'mdi:play-circle', lock: 'mdi:lock', cover: 'mdi:window-shutter', script: 'mdi:script-text',
  scene: 'mdi:palette', button: 'mdi:gesture-tap-button', input_boolean: 'mdi:toggle-switch',
  sensor: 'mdi:eye', binary_sensor: 'mdi:checkbox-blank-circle-outline', automation: 'mdi:robot',
  alarm_control_panel: 'mdi:shield-home', vacuum: 'mdi:robot-vacuum', camera: 'mdi:cctv',
  input_select: 'mdi:format-list-bulleted', select: 'mdi:format-list-bulleted', number: 'mdi:ray-vertex',
  input_number: 'mdi:ray-vertex', person: 'mdi:account', siren: 'mdi:bullhorn', valve: 'mdi:pipe-valve',
}
export const domainOf = (id) => (id || '').split('.')[0]
export function entityIcon(stateObj, fallback) {
  if (!stateObj) return fallback || 'mdi:help-circle-outline'
  return stateObj.attributes.icon || fallback || DOMAIN_ICONS[domainOf(stateObj.entity_id)] || 'mdi:eye'
}

/* ------------------------------------------------------------------ escaping */

export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const escapeAttr = escapeHtml

/* -------------------------------------------------------------- HA helpers */

export function friendlyName(stateObj, fallback) {
  if (!stateObj) return fallback || ''
  return stateObj.attributes.friendly_name || stateObj.entity_id
}

export function formatState(hass, stateObj) {
  if (!stateObj) return '—'
  if (hass && typeof hass.formatEntityState === 'function') {
    try { return hass.formatEntityState(stateObj) } catch (_) { /* fall through */ }
  }
  const unit = stateObj.attributes.unit_of_measurement
  return unit ? `${stateObj.state} ${unit}` : stateObj.state
}

export function formatNumber(hass, value, opts = {}) {
  const lang = (hass && hass.locale && hass.locale.language) || (hass && hass.language) || undefined
  try { return new Intl.NumberFormat(lang, opts).format(value) } catch (_) { return String(value) }
}

export const isUnavailable = (s) => !s || s.state === 'unavailable' || s.state === 'unknown'

export const ON_STATES = new Set(['on', 'open', 'opening', 'unlocked', 'playing', 'home', 'active', 'heat', 'cool', 'auto', 'dry', 'fan_only', 'heat_cool', 'cleaning', 'armed_away', 'armed_home', 'armed_night', 'triggered'])
export const isActive = (s) => !!s && ON_STATES.has(s.state)

export function haptic(kind = 'light') {
  // The HA frontend (and the companion apps) listen for a window "haptic" event.
  window.dispatchEvent(new CustomEvent('haptic', { detail: kind }))
  if (navigator.vibrate) { try { navigator.vibrate(kind === 'heavy' ? 25 : kind === 'success' ? [10, 40, 15] : 10) } catch (_) { /* noop */ } }
}

export function fire(node, type, detail, opts = {}) {
  node.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, cancelable: false, detail, ...opts }))
}

/** Toggle with HA's own semantics for the common domains. */
export function toggleEntity(hass, entityId) {
  const d = domainOf(entityId)
  const s = hass.states[entityId]
  if (d === 'lock') return hass.callService('lock', s && s.state === 'locked' ? 'unlock' : 'lock', { entity_id: entityId })
  if (d === 'cover') return hass.callService('cover', 'toggle', { entity_id: entityId })
  if (d === 'scene') return hass.callService('scene', 'turn_on', { entity_id: entityId })
  if (d === 'script') return hass.callService('script', 'turn_on', { entity_id: entityId })
  if (d === 'button' || d === 'input_button') return hass.callService(d, 'press', { entity_id: entityId })
  if (d === 'automation') return hass.callService('automation', 'toggle', { entity_id: entityId })
  if (d === 'media_player') return hass.callService('media_player', 'media_play_pause', { entity_id: entityId })
  if (d === 'valve') return hass.callService('valve', 'toggle', { entity_id: entityId })
  return hass.callService('homeassistant', 'toggle', { entity_id: entityId })
}

/**
 * Run a Lovelace-style action config: more-info, toggle, navigate, url,
 * perform-action / call-service (with data + target), fire-dom-event, none.
 */
export async function runAction(node, hass, action, fallbackEntity) {
  if (!action || action.action === 'none') return
  const entity = action.entity || fallbackEntity
  switch (action.action) {
    case 'more-info':
      if (entity) fire(node, 'hass-more-info', { entityId: entity })
      return
    case 'toggle':
      if (entity) return toggleEntity(hass, entity)
      return
    case 'navigate':
      if (action.navigation_path) {
        history.pushState(null, '', action.navigation_path)
        fire(window, 'location-changed', { replace: false })
      }
      return
    case 'url':
      if (action.url_path) window.open(action.url_path, action.new_tab === false ? '_self' : '_blank', 'noopener')
      return
    case 'fire-dom-event':
      fire(node, 'll-custom', action)
      return
    case 'perform-action':
    case 'call-service': {
      const svc = action.perform_action || action.service
      if (!svc) return
      const [domain, service] = svc.split('.')
      const data = { ...(action.data || action.service_data || {}) }
      const target = action.target || (entity && !data.entity_id ? { entity_id: entity } : undefined)
      return hass.callService(domain, service, data, target)
    }
    default:
      return
  }
}

/**
 * Map an entity onto a number line, for dials and sliders.
 * Returns { min, max, step, value, unit, format(v), set(v), readOnly } or null.
 * Config can override min / max / step / unit.
 */
export function numericAdapter(hass, stateObj, config = {}) {
  if (!stateObj) return null
  const a = stateObj.attributes, id = stateObj.entity_id, d = domainOf(id)
  const svc = (domain, service, data) => hass.callService(domain, service, { entity_id: id, ...data })
  const decimals = (step) => (step >= 1 ? 0 : step >= 0.1 ? 1 : 2)
  let r
  switch (d) {
    case 'climate': {
      const unit = (hass.config && hass.config.unit_system && hass.config.unit_system.temperature) || '°C'
      const step = a.target_temp_step || (unit === '°F' ? 1 : 0.5)
      r = { min: a.min_temp ?? 16, max: a.max_temp ?? 30, step, value: Number(a.temperature ?? a.target_temp_low ?? a.current_temperature ?? 21), unit: '°',
        set: (v) => svc('climate', 'set_temperature', { temperature: v }) }
      break
    }
    case 'light':
      r = { min: 0, max: 100, step: 1, unit: '%', value: stateObj.state === 'on' ? Math.round(((a.brightness ?? 255) / 255) * 100) : 0,
        set: (v) => (v <= 0 ? svc('light', 'turn_off', {}) : svc('light', 'turn_on', { brightness_pct: Math.round(v) })) }
      break
    case 'media_player':
      r = { min: 0, max: 100, step: 1, unit: '%', value: Math.round((a.volume_level ?? 0) * 100),
        set: (v) => svc('media_player', 'volume_set', { volume_level: Math.round(v) / 100 }) }
      break
    case 'cover':
      r = { min: 0, max: 100, step: 1, unit: '%', value: Number(a.current_position ?? (stateObj.state === 'open' ? 100 : 0)),
        set: (v) => svc('cover', 'set_cover_position', { position: Math.round(v) }) }
      break
    case 'valve':
      r = { min: 0, max: 100, step: 1, unit: '%', value: Number(a.current_position ?? 0),
        set: (v) => svc('valve', 'set_valve_position', { position: Math.round(v) }) }
      break
    case 'fan':
      r = { min: 0, max: 100, step: a.percentage_step || 1, unit: '%', value: Number(a.percentage ?? (stateObj.state === 'on' ? 100 : 0)),
        set: (v) => svc('fan', 'set_percentage', { percentage: Math.round(v) }) }
      break
    case 'input_number':
    case 'number':
      r = { min: Number(a.min ?? 0), max: Number(a.max ?? 100), step: Number(a.step ?? 1), unit: a.unit_of_measurement || '', value: Number(stateObj.state),
        set: (v) => svc(d, 'set_value', { value: v }) }
      break
    default: {
      const v = Number(stateObj.state)
      if (Number.isNaN(v)) return null
      r = { min: 0, max: 100, step: 1, unit: a.unit_of_measurement || '', value: v, readOnly: true, set: () => {} }
    }
  }
  if (config.min != null) r.min = Number(config.min)
  if (config.max != null) r.max = Number(config.max)
  if (config.step != null) r.step = Number(config.step)
  if (config.unit != null) r.unit = config.unit
  if (Number.isNaN(r.value)) r.value = r.min
  r.readOnly = !!r.readOnly
  const dec = config.decimals ?? decimals(r.step)
  r.format = (v) => `${Number(v).toFixed(dec)}${r.unit === '°' || r.unit === '%' ? r.unit : r.unit ? ` ${r.unit}` : ''}`
  return r
}

/** Local midnight `offset` calendar days from today (DST-safe, unlike n*24h). */
export function localDay(offset = 0, from = new Date()) {
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset)
}
/** YYYY-MM-DD for a timestamp in local time. */
export function dayKey(t) {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Debounce: call fn once, `ms` after the last call. */
export function debounce(fn, ms) {
  let t
  const d = (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms) }
  d.cancel = () => clearTimeout(t)
  d.flush = (...args) => { clearTimeout(t); fn(...args) }
  return d
}

/** Fetch state history (minimal) for entities between start and end. */
export async function fetchHistory(hass, entityIds, start, end = new Date()) {
  if (!hass || !hass.callWS) return {}
  try {
    const res = await hass.callWS({
      type: 'history/history_during_period',
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      entity_ids: [].concat(entityIds),
      minimal_response: true,
      no_attributes: true,
      significant_changes_only: false,
    })
    // Normalise to [{ s, t }] with t in ms.
    const out = {}
    for (const [id, rows] of Object.entries(res || {})) {
      out[id] = rows.map((r) => ({ s: r.s, t: (r.lu || r.lc || 0) * 1000 }))
    }
    return out
  } catch (e) {
    console.warn('[kokohome] history fetch failed', e)
    return {}
  }
}

/** Long-term statistics (hour/day/week/month) for one or more statistic ids. */
export async function fetchStatistics(hass, ids, start, end = new Date(), period = 'day', types = ['mean', 'sum', 'state', 'change']) {
  if (!hass || !hass.callWS) return {}
  try {
    const res = await hass.callWS({
      type: 'recorder/statistics_during_period',
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      statistic_ids: [].concat(ids),
      period,
      types,
    })
    const out = {}
    for (const [id, rows] of Object.entries(res || {})) {
      out[id] = rows.map((r) => ({ ...r, t: typeof r.start === 'number' ? r.start : Date.parse(r.start) }))
    }
    return out
  } catch (e) {
    console.warn('[kokohome] statistics fetch failed', e)
    return {}
  }
}

/** Create a nested Lovelace card (for container cards like tabs, flip, rail). */
let helpersPromise
export async function createCard(config, hass) {
  if (!helpersPromise && window.loadCardHelpers) helpersPromise = window.loadCardHelpers()
  let el
  if (helpersPromise) {
    const helpers = await helpersPromise
    el = helpers.createCardElement(config)
  } else {
    const tag = config.type && config.type.startsWith('custom:') ? config.type.slice(7) : `hui-${config.type}-card`
    el = document.createElement(tag)
    if (el.setConfig) el.setConfig(config)
  }
  if (hass) el.hass = hass
  return el
}

/**
 * A set of nested Lovelace cards inside a container card. Creates them via
 * HA's card helpers, keeps their hass fresh, and swaps a child out when it
 * fires `ll-rebuild` (e.g. a custom card whose element loaded late).
 */
export class NestedCards {
  constructor(host) { this.host = host; this.els = []; this.configs = [] }
  async build(configs, mount) {
    this.configs = configs
    this.els = await Promise.all(configs.map((c) => this.make(c)))
    mount(this.els)
    return this.els
  }
  async make(config) {
    let el
    try { el = await createCard(config, this.host.hass) } catch (e) {
      el = document.createElement('div')
      el.style.cssText = 'padding:16px;color:var(--error-color,#dc2626);font-size:13px'
      el.textContent = `Card error: ${e && e.message ? e.message : e}`
    }
    el.addEventListener('ll-rebuild', async (ev) => {
      ev.stopPropagation()
      const fresh = await this.make(config)
      const i = this.els.indexOf(el)
      if (i >= 0) { this.els[i] = fresh; el.replaceWith(fresh) }
    }, { once: true })
    return el
  }
  set hass(h) { for (const el of this.els) { try { el.hass = h } catch (_) { /* noop */ } } }
}

/* --------------------------------------------------------------- base card */

// Theme tokens shared by all cards. Kokonut's zinc palette, switched by the
// HA theme's dark mode (host[dark]), sitting on the user's card background.
export const BASE_CSS = `
:host {
  display: block;
  container: koko / inline-size;
  --k-bg: var(--ha-card-background, var(--card-background-color, #fff));
  --k-fg: #18181b; --k-fg-2: #52525b; --k-fg-3: #a1a1aa;
  --k-line: #e4e4e7; --k-line-2: #f4f4f5; --k-sunken: #f4f4f5; --k-raised: #ffffff;
  --k-ink: #18181b; --k-on-ink: #ffffff;
  --k-accent: var(--primary-color, #3b82f6);
  --k-green: #059669; --k-red: #dc2626; --k-amber: #d97706; --k-blue: #2563eb; --k-orange: #ea580c;
  --k-shadow: 0 1px 2px rgb(0 0 0 / .06), 0 0 0 1px rgb(0 0 0 / .04);
  --k-radius: var(--ha-card-border-radius, 12px);
  font-family: var(--ha-font-family-body, var(--primary-font-family, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif));
  color: var(--k-fg);
  -webkit-tap-highlight-color: transparent;
}
:host([dark]) {
  --k-fg: #f4f4f5; --k-fg-2: #a1a1aa; --k-fg-3: #71717a;
  --k-line: #27272a; --k-line-2: #1f1f23; --k-sunken: #18181b; --k-raised: #27272a;
  --k-ink: #f4f4f5; --k-on-ink: #18181b;
  --k-green: #10b981; --k-red: #ef4444; --k-amber: #f59e0b; --k-blue: #3b82f6; --k-orange: #f97316;
  --k-shadow: 0 1px 2px rgb(0 0 0 / .5), 0 0 0 1px rgb(255 255 255 / .08);
}
* { box-sizing: border-box; }
.k-card {
  position: relative; background: var(--k-bg); border-radius: var(--k-radius);
  border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, var(--k-line)));
  box-shadow: var(--ha-card-box-shadow, none); padding: 16px; overflow: hidden;
}
:host([plain]) .k-card { background: none; border: 0; box-shadow: none; padding: 0; }
.k-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; min-width: 0; }
.k-title { font-size: 14px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 3em; flex-shrink: 1; }
.k-sub { font-size: 12px; color: var(--k-fg-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex-shrink: 4; }
/* Narrow cards (two-up on a phone): stack the header. */
@container koko (max-width: 240px) {
  .k-head { flex-direction: column; align-items: flex-start; gap: 0; }
  .k-head > * { max-width: 100%; }
}
.k-muted { color: var(--k-fg-2); }
.k-unavail { opacity: .5; pointer-events: none; }
.roll { display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; }
.sr { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); border: 0; }
button { font: inherit; color: inherit; }
.lucide { display: block; flex: none; }
`

/**
 * Base class. Subclasses implement:
 *   static tag, static cardName, static description
 *   static defaults() -> config defaults
 *   validate(config)  -> throw on bad config
 *   css()             -> component CSS string
 *   render()          -> initial HTML (built once; keep animated nodes alive)
 *   build()           -> wire up nodes/listeners after first render
 *   update(oldHass)   -> refresh from this.hass (called when watched entities change)
 *   watched()         -> entity ids whose changes trigger update()
 *   connected() / disconnected() for timers/rafs
 */
export class KokoCard extends HTMLElement {
  static defaults() { return {} }
  static getStubConfig() { return {} }

  // Visual editor: Home Assistant draws it from this, using the card's form().
  static getConfigForm() { return configForm(this.form ? this.form() : []) }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration')
    this.validate(config)
    this.config = { ...this.constructor.defaults(), ...config }
    this.toggleAttribute('plain', this.config.card === false || this.config.frameless === true)
    if (this._built) { this._teardown(); this._built = false }
    if (this.isConnected) this._build()
  }

  validate() {}
  watched() { return this.config && this.config.entity ? [this.config.entity] : [] }

  set hass(hass) {
    const old = this._hass
    this._hass = hass
    const dark = hass && hass.themes ? !!hass.themes.darkMode : false
    if (this.config && this.config.theme) this.toggleAttribute('dark', this.config.theme === 'dark')
    else this.toggleAttribute('dark', dark)
    if (!this._built) { if (this.config && this.isConnected) this._build(); return }
    if (!old || this.watched().some((id) => old.states[id] !== hass.states[id]) || this.alwaysUpdate) {
      this._safe(() => this.update(old))
    }
    this.hassChanged && this._safe(() => this.hassChanged(old))
  }
  get hass() { return this._hass }

  connectedCallback() {
    if (this.config && !this._built) this._build()
    else if (this._built) this._safe(() => this.connected && this.connected())
  }
  disconnectedCallback() { this._safe(() => this.disconnected && this.disconnected()) }

  _safe(fn) { try { return fn() } catch (e) { console.error(`[kokohome] ${this.localName}:`, e) } }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' })
    const css = BASE_CSS + (this.css ? this.css() : '')
    try {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(css)
      root.adoptedStyleSheets = [sheet]
      root.innerHTML = ''
    } catch (_) {
      root.innerHTML = `<style>${css}</style>`
    }
    const wrap = document.createElement('div')
    wrap.innerHTML = this.render()
    root.append(...wrap.childNodes)
    this._built = true
    this._safe(() => this.build && this.build())
    if (this._hass) this._safe(() => this.update(undefined))
    this._safe(() => this.connected && this.connected())
  }
  _teardown() { this._safe(() => this.disconnected && this.disconnected()) }

  $(sel) { return this.shadowRoot.querySelector(sel) }
  $$(sel) { return [...this.shadowRoot.querySelectorAll(sel)] }

  get stateObj() { return this._hass && this.config.entity ? this._hass.states[this.config.entity] : undefined }
  call(domain, service, data, target) { return this._hass && this._hass.callService(domain, service, data, target) }
  action(which = 'tap_action', fallback) {
    const a = this.config[which] || fallback
    return runAction(this, this._hass, a, this.config.entity)
  }
  moreInfo(entityId = this.config.entity) { if (entityId) fire(this, 'hass-more-info', { entityId }) }
  /** A button's main action: its tap_action, or else toggle/run its entity. */
  press() {
    if (this.config.tap_action) return this.action('tap_action')
    if (this.config.entity && this._hass) return toggleEntity(this._hass, this.config.entity)
  }

  getCardSize() { return 2 }
}

/* ---------------------------------------------------------------- visual editor
 * Cards describe their options as ha-form schema items in a static form();
 * Home Assistant renders the editor (entity pickers, dropdowns, switches…).
 * Items may carry `label` and `helper`. Options not in the form are kept.
 */
const humanize = (n) => (n ? n.charAt(0).toUpperCase() + n.slice(1).replace(/_/g, ' ') : '')
export const sel = {
  entity: (domain) => ({ entity: domain ? { domain } : {} }),
  entities: (domain) => ({ entity: { multiple: true, ...(domain ? { domain } : {}) } }),
  text: () => ({ text: {} }),
  number: (min, max, step = 1, unit) => ({ number: { mode: 'box', ...(min != null ? { min } : {}), ...(max != null ? { max } : {}), step, ...(unit ? { unit_of_measurement: unit } : {}) } }),
  bool: () => ({ boolean: {} }),
  icon: () => ({ icon: {} }),
  action: () => ({ ui_action: {} }),
  yaml: () => ({ object: {} }),
  choose: (options, custom = false) => ({ select: { mode: 'dropdown', custom_value: custom, options: options.map((o) => (typeof o === 'string' ? { value: o, label: humanize(o) } : o)) } }),
  // A list of entries, each with its own fields: { field: [label, selector, required] }.
  list: (fields, labelField = 'entity') => ({ object: { multiple: true, label_field: labelField, fields: Object.fromEntries(Object.entries(fields).map(([k, [label, selector, required]]) => [k, { label, selector, ...(required ? { required: true } : {}) }])) } }),
}
export const field = (name, selector, label, helper, extra) => ({ name, selector, ...(label ? { label } : {}), ...(helper ? { helper } : {}), ...extra })
export const row = (...schema) => ({ type: 'grid', name: '', schema })

const APPEARANCE = {
  type: 'expandable', name: 'appearance', flatten: true, title: 'Appearance', icon: 'mdi:palette-outline',
  schema: [
    field('frameless', sel.bool(), 'No card frame', 'Drops the background and border, e.g. inside another card'),
    field('theme', sel.choose([{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]), 'Theme', 'Empty follows Home Assistant'),
  ],
}

export function configForm(own) {
  return {
    schema: [...own, APPEARANCE],
    computeLabel: (s) => s.label ?? humanize(s.name),
    computeHelper: (s) => s.helper,
    // Lists the form edits must hold { entity: … } entries; plain ids stay in YAML.
    assertConfig: (config) => {
      const walk = (items) => {
        for (const s of items) {
          if (s.schema) walk(s.schema)
          const list = config[s.name]
          if (s.selector && s.selector.object && s.selector.object.multiple && Array.isArray(list) && list.some((x) => x === null || typeof x !== 'object')) {
            throw new Error(`"${s.name}" has entries written as plain text. Write each as "- entity: …" to edit them here, or keep using the code editor.`)
          }
        }
      }
      walk(own)
    },
  }
}

export function register(cls) {
  if (!customElements.get(cls.tag)) customElements.define(cls.tag, cls)
  window.customCards = window.customCards || []
  if (!window.customCards.some((c) => c.type === cls.tag)) {
    window.customCards.push({
      type: cls.tag,
      name: cls.cardName,
      description: cls.description,
      preview: true,
      documentationURL: 'https://github.com/Iskelmaikel/kokohome',
    })
  }
}

/* ----------------------------------------------------------------- templates
 * Text options can show live values: {state} and {name} are the card's own
 * entity; {sensor.outside_temperature} is any entity's formatted state, and
 * {sensor.x.name} its name.
 */
export function fillTemplate(hass, text, entityId) {
  if (text == null) return ''
  return String(text).replace(/\{([a-z_]+\.[a-z0-9_]+|state|name)(\.name)?\}/gi, (m, key, nameSuffix) => {
    if (!hass) return ''
    const id = key === 'state' || key === 'name' ? entityId : key
    const st = id && hass.states[id]
    if (!st) return key === 'state' || key === 'name' ? '' : m
    return key === 'name' || nameSuffix ? friendlyName(st) : formatState(hass, st)
  })
}
/** Entity ids a template refers to, so the card can watch them. */
export function templateEntities(text) {
  return [...String(text || '').matchAll(/\{([a-z_]+\.[a-z0-9_]+)(?:\.name)?\}/gi)].map((m) => m[1])
}

/* ------------------------------------------------------------- randomness */

/** Seeded PRNG (mulberry32): the same seed draws the same pattern every load. */
export function seeded(seed = 1) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
/** Smooth 3D value noise in [-1, 1] (x, y in cells, z for time). */
export function makeNoise(seed = 1) {
  const r = seeded(seed), p = new Uint8Array(512), perm = [...Array(256).keys()]
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]] }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255]
  const g = new Float32Array(256).map(() => r() * 2 - 1)
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
  const h = (x, y, z) => g[p[p[p[x & 255] + (y & 255)] + (z & 255)]]
  return (x, y, z = 0) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi
    const u = fade(xf), v = fade(yf), w = fade(zf)
    const l = (a, b, t) => a + (b - a) * t
    return l(
      l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
      l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w)
  }
}

/* ---------------------------------------------------------------- backgrounds
 * Base for the animated background cards: a canvas filling the card, with an
 * optional heading, subtitle, entity state or nested card on top. Subclasses
 * implement setup(w, h), frame(ctx, t, dt, pointer) and optionally press(x, y)
 * and release(). The loop pauses off-screen and draws one still frame when
 * reduced motion is on or speed is 0.
 */
export class BackgroundCard extends KokoCard {
  static bgForm() {
    return [
      row(field('title', sel.text(), 'Heading', 'Supports {state} and {sensor.x}'), field('subtitle', sel.text())),
      field('entity', sel.entity(), 'Entity', 'Its state is shown large; {state} in the heading uses it too'),
      row(field('height', sel.number(120, 800, 10, 'px')), field('speed', sel.number(0, 3, 0.1), 'Speed', '0 holds it still')),
      field('interactive', sel.choose([{ value: 'true', label: 'Reacts to touch' }, { value: 'false', label: 'Still backdrop' }]), 'Touch'),
      field('card', sel.yaml(), 'Card on top', 'Optional card shown over the background, as in YAML'),
    ]
  }
  static defaults() { return { height: 260, speed: 1, interactive: true } }
  watched() { return [this.config.entity, ...templateEntities(this.config.title), ...templateEntities(this.config.subtitle)].filter(Boolean) }
  get live() { return String(this.config.interactive) !== 'false' }
  get speed() { return Math.max(0, Number(this.config.speed ?? 1)) }

  css() {
    return `
.k-card { position: relative; overflow: hidden; padding: 0; isolation: isolate; }
.bg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: pan-y; }
.over { position: relative; z-index: 1; min-height: var(--bg-h, 260px); display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 6px; padding: 24px; box-sizing: border-box; text-align: center; pointer-events: none; }
.over h2 { margin: 0; font-size: clamp(20px, 7cqw, 40px); line-height: 1.1; font-weight: 650; letter-spacing: -.02em; color: var(--k-fg); text-wrap: balance; }
.over p { margin: 0; font-size: 14px; color: var(--k-fg-2); }
.over .state { font-size: clamp(28px, 11cqw, 64px); font-weight: 650; letter-spacing: -.03em; font-variant-numeric: tabular-nums; color: var(--k-fg); }
.over .nested { pointer-events: auto; width: 100%; max-width: 520px; }
.over:empty { pointer-events: none; }
` + (this.bgCss ? this.bgCss() : '')
  }
  render() { return `<div class="k-card"><canvas class="bg" aria-hidden="true"></canvas><div class="over"></div></div>` }

  build() {
    this.cv = this.$('.bg'); this.ctx = this.cv.getContext('2d'); this.over = this.$('.over')
    this.$('.k-card').style.setProperty('--bg-h', `${Number(this.config.height) || 260}px`)
    this.ptr = { x: -1e4, y: -1e4, px: -1e4, py: -1e4, vx: 0, vy: 0, inside: false, down: false }
    this.t = 0; this.w = 0; this.h = 0
    const c = this.config
    this.over.innerHTML = `${c.title ? '<h2 class="title"></h2>' : ''}${c.entity ? '<div class="state"></div>' : ''}${c.subtitle ? '<p class="sub"></p>' : ''}${c.card ? '<div class="nested"></div>' : ''}`
    if (c.card) { this.nested = new NestedCards(this); this.nested.build([c.card], (els) => this.$('.nested').replaceChildren(...els)) }
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.$('.k-card'))
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.kick() }); this.io.observe(this)
    const cv = this.cv, pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    cv.addEventListener('pointermove', (e) => { const [x, y] = pos(e); const p = this.ptr; p.vx = x - p.x; p.vy = y - p.y; p.x = x; p.y = y; p.inside = true; this.kick() })
    cv.addEventListener('pointerleave', () => { this.ptr.inside = false; this.ptr.down = false; this.release && this.release() })
    cv.addEventListener('pointerdown', (e) => { if (!this.live) return; const [x, y] = pos(e); Object.assign(this.ptr, { x, y, down: true, inside: true, vx: 0, vy: 0 }); this.press && this.press(x, y); this.kick() })
    cv.addEventListener('pointerup', () => { this.ptr.down = false; this.release && this.release() })
    this.resize()
  }
  hassChanged() { if (this.nested) this.nested.hass = this.hass }
  update() {
    const c = this.config, h = this.hass
    const t = this.$('.title'); if (t) t.textContent = fillTemplate(h, c.title, c.entity)
    const s = this.$('.sub'); if (s) s.textContent = fillTemplate(h, c.subtitle, c.entity)
    const st = this.$('.state'); if (st) st.textContent = formatState(h, this.stateObj)
    this.onState && this.onState()
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1)
    if (!r.width || !r.height) return
    this.w = r.width; this.h = r.height; this.dpr = dpr
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.setup && this.setup(this.w, this.h)
    this.drawOnce()
  }
  get dark() { return this.hasAttribute('dark') }
  /** Ink colour that reads on the card background, with alpha. */
  ink(a = 1) { return this.dark ? `rgba(244,244,245,${a})` : `rgba(24,24,27,${a})` }
  drawOnce() { if (this.w) { this.ctx.clearRect(0, 0, this.w, this.h); this.frame(this.ctx, this.t, 0, this.ptr) } }
  kick() {
    if (this.raf || !this.visible || !this.isConnected) return
    if (reducedMotion() || this.speed === 0) { this.drawOnce(); return }
    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000) * this.speed; last = now; this.t += dt
      if (this.w) { if (!this.keep) this.ctx.clearRect(0, 0, this.w, this.h); this.frame(this.ctx, this.t, dt, this.ptr) }
      this.ptr.vx *= 0.8; this.ptr.vy *= 0.8
      this.raf = this.visible && this.isConnected ? requestAnimationFrame(loop) : 0
    }
    this.raf = requestAnimationFrame(loop)
  }
  connected() { this.kick() }
  disconnected() { cancelAnimationFrame(this.raf); this.raf = 0; this.ro && this.ro.disconnect(); this.io && this.io.disconnect() }
  getCardSize() { return Math.ceil((Number(this.config.height) || 260) / 50) }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 4 } }
}


/* ---------------------------------------------------------------------- texts
 * Base for the text cards. `text` supports templates ({state}, {sensor.x});
 * without it the entity's state is shown. Subclasses implement body() for the
 * initial markup and show(text, first) to animate to a new value.
 */
export class TextCard extends KokoCard {
  static textForm(extra = []) {
    return [
      field('text', sel.text(), 'Text', 'Supports {state} and {sensor.x}; empty shows the entity state'),
      field('entity', sel.entity(), 'Entity'),
      ...extra,
      row(field('size', sel.number(12, 160, 1, 'px'), 'Size'), field('align', sel.choose(['center', 'left', 'right']), 'Align')),
      field('color', sel.text(), 'Colour', 'Any CSS colour; empty follows the theme'),
    ]
  }
  static defaults() { return { size: 40, align: 'center' } }
  watched() { return [this.config.entity, ...templateEntities(this.config.text)].filter(Boolean) }
  value() {
    const c = this.config
    if (c.text != null && c.text !== '') return fillTemplate(this.hass, c.text, c.entity)
    return c.entity ? formatState(this.hass, this.stateObj) : (this.constructor.sample || 'Kokohome')
  }
  css() {
    return `
.k-card { padding: 20px; container-type: inline-size; }
.tx { font-size: min(var(--tx-size, 40px), 14cqw); line-height: 1.1; font-weight: 650; letter-spacing: -.02em; color: var(--tx-color, var(--k-fg)); text-align: var(--tx-align, center); overflow-wrap: anywhere; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
` + (this.textCss ? this.textCss() : '')
  }
  render() { return `<div class="k-card"><div class="tx" aria-hidden="true">${this.body ? this.body() : ''}</div><span class="sr" aria-live="polite"></span></div>` }
  build() {
    const c = this.config, box = this.$('.k-card')
    box.style.setProperty('--tx-size', `${Number(c.size) || 40}px`)
    box.style.setProperty('--tx-align', c.align || 'center')
    if (c.color) box.style.setProperty('--tx-color', c.color)
    this.tx = this.$('.tx'); this.shown = null
    this.setup && this.setup()
    if (!this.hass) this.update()
  }
  update() {
    const v = this.value()
    if (v === this.shown) return
    const first = this.shown === null
    this.shown = v
    this.$('.sr').textContent = v
    this.show(v, first)
  }
  getGridOptions() { return { columns: 12, rows: 'auto', min_columns: 3 } }
}

/** Form fields every action button shares. */
export function buttonForm(extra = []) {
  return [
    field('entity', sel.entity(), 'Entity', 'Pressing toggles or runs it, unless a tap action is set'),
    row(field('name', sel.text(), 'Label'), field('icon', sel.icon())),
    ...extra,
    field('tap_action', sel.action(), 'Tap action'),
  ]
}
