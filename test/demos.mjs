// Gestures for the README GIFs of the 1.1 components (cases in new-cases.js).
// Used by test/record.mjs; each moves the real mouse so the pointer dot shows.

const host = (s) => `${s} > :not(h4)`
async function box(page, s, inner) {
  const h = await page.evaluateHandle(([s, inner]) => {
    const el = document.querySelector(s)
    return inner ? el.shadowRoot.querySelector(inner) : el
  }, [host(s), inner])
  return h.asElement().boundingBox()
}
const wait = (page, ms) => page.waitForTimeout(ms)
async function glide(page, pts, ms = 900) {
  const steps = Math.max(8, Math.round(ms / 30))
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]]
    for (let k = 1; k <= steps / (pts.length - 1); k++) {
      const t = k / (steps / (pts.length - 1))
      await page.mouse.move(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
      await wait(page, 30)
    }
  }
}
async function drag(page, from, to, ms = 600) { await page.mouse.move(...from); await page.mouse.down(); await glide(page, [from, to], ms); await page.mouse.up() }
const mid = (b) => [b.x + b.width / 2, b.y + b.height / 2]
async function click(page, s, inner, pause = 250) { const b = await box(page, s, inner); await glide(page, [[b.x + b.width / 2 - 40, b.y + b.height + 30], mid(b)], 350); await page.mouse.down(); await wait(page, 90); await page.mouse.up(); await wait(page, pause) }
const eva = (page, s, fn) => page.evaluate(([sel, f]) => new Function('el', `return (${f})(el)`)(document.querySelector(sel)), [host(s), fn.toString()])

// Sweep across a background, then tap it.
async function sweep(page, s, tap = true) {
  const b = await box(page, s)
  const y = b.y + b.height * 0.55
  await glide(page, [[b.x + 20, y + 30], [b.x + b.width * 0.35, y - 40], [b.x + b.width * 0.7, y + 40], [b.x + b.width - 30, y - 20]], 1600)
  if (tap) { await page.mouse.move(b.x + b.width * 0.5, y); await page.mouse.down(); await wait(page, 80); await page.mouse.up() }
  await wait(page, 300)
  await glide(page, [[b.x + b.width * 0.5, y], [b.x + b.width * 0.25, y + 30]], 800)
}

export const DEMOS = {
  'bg-dots': (p, s) => sweep(p, s),
  'bg-paths': (p, s) => sweep(p, s, false),
  'bg-shapes': async (p, s) => { const b = await box(p, s); await wait(p, 1200); const from = [b.x + b.width / 2, b.y + b.height - 40]; await drag(p, from, [b.x + b.width * 0.2, b.y + 60], 350); await wait(p, 600); await drag(p, [b.x + b.width * 0.6, b.y + b.height - 30], [b.x + b.width * 0.9, b.y + 40], 300) },
  'bg-wind': (p, s) => sweep(p, s),
  'bg-topo': (p, s) => sweep(p, s),
  'bg-drape': (p, s) => sweep(p, s, false),
  'bg-halftone': (p, s) => sweep(p, s, false),
  'bg-ink': async (p, s) => { await wait(p, 600); const b = await box(p, s); const y = b.y + b.height / 2; await p.mouse.move(b.x + 30, y); await p.mouse.down(); await glide(p, [[b.x + 30, y], [b.x + b.width * 0.5, y - 20], [b.x + b.width - 30, y + 20]], 1200); await p.mouse.up() },
  'bg-caustics': async (p, s) => { const b = await box(p, s); for (const f of [0.3, 0.6, 0.8]) { await glide(p, [[b.x + b.width * (f - 0.1), b.y + b.height * 0.6], [b.x + b.width * f, b.y + b.height * 0.5]], 300); await p.mouse.down(); await wait(p, 60); await p.mouse.up(); await wait(p, 350) } },
  'bg-rain': (p, s) => sweep(p, s, false),

  'tx-typing': (p) => wait(p, 400),
  'tx-dynamic': (p) => wait(p, 400),
  'tx-decode': async (p, s) => { await wait(p, 900); await eva(p, s, (el) => { const h = el.hass; const st = h.states['sensor.living_room_temperature']; el.hass = { ...h, states: { ...h.states, 'sensor.living_room_temperature': { ...st, state: '23.4' } } } }) },
  'tx-glitch': async (p, s) => { const b = await box(p, s); await glide(p, [[b.x + 10, b.y + b.height + 20], mid(b)], 500); await wait(p, 1400); await glide(p, [mid(b), [b.x + b.width + 10, b.y + b.height + 30]], 400) },
  'tx-extruded': async (p, s) => { const b = await box(p, s); await glide(p, [[b.x + 20, b.y + 20], [b.x + b.width - 20, b.y + 30], [b.x + b.width / 2, b.y + b.height - 10]], 1400); await p.mouse.move(...mid(b)); await p.mouse.down(); await wait(p, 250); await p.mouse.up() },
  'tx-plucked': async (p, s) => { const b = await box(p, s); const x = b.x + b.width * 0.45; await drag(p, [x, b.y + 25], [x, b.y + b.height - 15], 250); await wait(p, 900); await drag(p, [b.x + b.width * 0.7, b.y + 20], [b.x + b.width * 0.7, b.y + b.height - 10], 200) },
  'tx-cradle': async (p, s) => { const b = await eva(p, s, (el) => { const l = el.shadowRoot.querySelector('.tx [data-i], .tx span'); const r = l.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }); await drag(p, [b.x + b.w / 2, b.y + b.h / 2], [b.x - 60, b.y + b.h / 2 - 10], 400); await wait(p, 300) },
  'tx-spoiler': (p, s) => click(p, s, null, 300),
  'tx-marker': async (p, s) => { await eva(p, s, (el) => { el.setConfig(el.config) }) },
  'tx-shadow': async (p, s) => { const b = await box(p, s); await glide(p, [[b.x + 20, b.y + b.height / 2], [b.x + b.width / 2, b.y + 10], [b.x + b.width - 20, b.y + b.height / 2]], 1800) },

  'bt-v0': async (p, s) => { const b = await box(p, s, 'button'); await glide(p, [[b.x - 30, b.y + 50], mid(b)], 500); await wait(p, 600); await p.mouse.down(); await wait(p, 120); await p.mouse.up() },
  'bt-gradient': async (p, s) => { await click(p, s, 'button', 700); await click(p, s, 'button', 300) },
  'bt-magnet': async (p, s) => { const b = await box(p, s); await glide(p, [[b.x + 20, b.y + 20], [b.x + b.width - 20, b.y + 30], [b.x + b.width - 30, b.y + b.height - 20], [b.x + 30, b.y + b.height - 25]], 2200) },
  'bt-command': async (p) => { await wait(p, 300); await p.keyboard.down('Control'); await wait(p, 200); await p.keyboard.down('Shift'); await wait(p, 200); await p.keyboard.down('L'); await wait(p, 250); await p.keyboard.up('L'); await p.keyboard.up('Shift'); await p.keyboard.up('Control') },
  'bt-slide': async (p, s) => { const b = await box(p, s, 'a'); await glide(p, [[b.x - 20, b.y + 40], mid(b)], 400); await wait(p, 900); await glide(p, [mid(b), [b.x + b.width + 30, b.y + 40]], 400) },
  'bt-tear': async (p, s) => { const b = await box(p, s, '.stub'); await wait(p, 200); await drag(p, mid(b), [b.x + b.width / 2 + 40, b.y + b.height + 80], 900) },
  'bt-morph': async (p, s) => { await click(p, s, '.trigger', 500); await p.keyboard.type('Dinner at seven', { delay: 60 }); await wait(p, 200); await click(p, s, '.send', 200) },
  'bt-undo': async (p, s) => { await click(p, s, 'button', 2000) },
  'bt-save': async (p, s) => { await click(p, s, 'button', 600) },
  'bt-cart': async (p, s) => { await click(p, s, '.it[data-i="0"] .add', 500); await click(p, s, '.it[data-i="1"] .add', 500); await click(p, s, '.it[data-i="0"] .step button[data-d="1"]', 400) },

  'cd-throw': async (p, s) => { for (const dir of [1, -1]) { const b = await box(p, s, '.deck'); const c = mid(b); await drag(p, c, [c[0] + dir * 200, c[1] - 30], 300); await wait(p, 600) } },
  'cd-grid': async (p, s) => { await click(p, s, '.edit', 600); await click(p, s, '.w[data-i="2"] .rs', 500); await click(p, s, '.edit', 300); await click(p, s, '.w[data-i="0"]', 300) },
  'cd-transfer': (p, s) => click(p, s, '.go', 200),
  'cd-flip': async (p, s) => { const b = await box(p, s, '.corner'); await drag(p, mid(b), [b.x - 180, b.y + 10], 700); await wait(p, 900); await click(p, s, '.prev', 200) },
  'cd-receipt': async (p, s) => { await wait(p, 2600); const b = await box(p, s, '.paper'); await drag(p, [b.x + b.width / 2, b.y + b.height - 40], [b.x + b.width / 2 + 10, b.y + b.height + 70], 500) },
  'cd-pass': async (p, s) => { await wait(p, 700); await eva(p, s, (el) => { el.config = { ...el.config, gate: 'D12', time: '15:05' }; el.update() }) },

  'nv-split': async (p, s) => { const b = await box(p, s, '.bar'); await drag(p, [b.x + 40, b.y + b.height / 2], [b.x + b.width - 30, b.y + b.height / 2], 900); await wait(p, 500); await click(p, s, 'a[data-i="1"]', 200) },
  'nv-account': async (p, s) => { await click(p, s, '.who', 500); const b = await box(p, s, '.it.risky'); await glide(p, [[b.x + 40, b.y - 30], mid(b)], 300); await p.mouse.down(); await wait(p, 1100); await p.mouse.up() },
  'nv-palette': async (p, s) => { await click(p, s, '.box', 400); await p.keyboard.type('lamp', { delay: 120 }); await wait(p, 500); await p.keyboard.press('ArrowDown'); await wait(p, 400); await p.keyboard.press('ArrowUp'); await wait(p, 300); await p.keyboard.press('Enter') },
  'nv-drawer': async (p, s) => { await click(p, s, '.open', 900); const g = await box(p, s, '.grab'); await drag(p, mid(g), [g.x + g.width / 2, g.y + 260], 500) },
  'nv-marking': async (p, s) => { const b = await box(p, s, '.pad'); const c = [b.x + b.width / 2, b.y + b.height / 2]; await glide(p, [[c[0] - 40, c[1] + 40], c], 300); await p.mouse.down(); await wait(p, 600); await glide(p, [c, [c[0] + 70, c[1] + 5]], 400); await wait(p, 300); await glide(p, [[c[0] + 70, c[1] + 5], [c[0], c[1] - 75]], 300); await wait(p, 200); await p.mouse.up() },
  'nv-index': async (p, s) => { const b = await box(p, s, '.rail'); await glide(p, [[b.x - 40, b.y + 20], [b.x + 15, b.y + 10]], 300); await p.mouse.down(); await glide(p, [[b.x + 15, b.y + 10], [b.x + 15, b.y + b.height - 10]], 1100); await p.mouse.up(); await wait(p, 300); await glide(p, [[b.x + 15, b.y + b.height - 10], [b.x - 60, b.y + b.height / 2]], 300) },
  'nv-stack': async (p, s) => { await click(p, s, '.row[data-i="0"]', 700); await click(p, s, '.pg:last-child .row[data-i="0"]', 500); await click(p, s, '.back', 300) },
}
