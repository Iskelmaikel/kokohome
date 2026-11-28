# Kokohome

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Iskelmaikel&repository=kokohome&category=plugin)

[Kokonut UI](https://kokonutui.com) components, ported to **Home Assistant Lovelace cards**: the same physics, springs and details as the originals, wired to your entities.

- **Dependency-free**: plain web components plus a small built-in motion engine. Nothing is fetched at runtime, so cards keep working offline and load fast.
- **One resource** loads all 65 cards, and every card has a visual editor.
- **Light and dark**: they follow your Home Assistant theme.
- **Responsive**: each card adapts to its own width, including two-up on a phone.
- **Accessible**: keyboard support, screen-reader labels and reduced-motion fallbacks, as in the originals.

## Gallery

Recorded in the test page (`test/record.mjs`) against mock entities. The grey dot is the pointer. Icons are look-alikes here; in Home Assistant the cards use your Material Design Icons.

### Controls

<table>
<tr>
<td width="50%"><b>Hold button</b><br>An early release drains back; a full hold runs the action.<br><img src="docs/media/hold-button.gif" alt="Hold button: the fill grows while held, then turns red with a check" width="100%"></td>
<td width="50%"><b>Slide to confirm</b><br>A half slide springs back; a full slide unlocks.<br><img src="docs/media/slide-to-confirm.gif" alt="Slide to confirm: the thumb is dragged across, a spinner runs, then it turns green" width="100%"></td>
</tr>
<tr>
<td><b>Particle button</b><br>Spinner while the scene runs, then a check and a burst.<br><img src="docs/media/particle-button.gif" alt="Particle button: label rolls to a spinner, then a check with flying particles" width="100%"></td>
<td><b>Switch button</b><br>The sun morphs into a moon.<br><img src="docs/media/switch-button.gif" alt="Switch button: a sun icon morphs into a moon and the state changes to on" width="100%"></td>
</tr>
<tr>
<td><b>Detent dial</b><br>Notches, overshoot and flick-coast; sends one value after release.<br><img src="docs/media/detent-dial.gif" alt="Detent dial: the knob is turned and the target temperature changes" width="100%"></td>
<td><b>Wheel picker</b><br>Climate entities get Mode and Fan drums automatically.<br><img src="docs/media/wheel-picker.gif" alt="Wheel picker: the fan drum is dragged from Auto to High" width="100%"></td>
</tr>
<tr>
<td><b>Liquid slider</b><br>Fill the glass with your finger: waves, bubbles, a spring level.<br><img src="docs/media/liquid-slider.gif" alt="Liquid slider: the liquid rises from 18% to 78% with bubbles" width="100%"></td>
<td><b>Bell button</b><br>Notification toggle; the bell swings when it changes or rings.<br><img src="docs/media/bell-button.gif" alt="Bell button: tapping it swings the bell and switches notifications" width="100%"></td>
</tr>
</table>

### Display

<table>
<tr>
<td width="50%"><b>Now playing</b><br>Grab the record to scrub (it seeks), or drag the rail.<br><img src="docs/media/now-playing.gif" alt="Now playing: a spinning record with a tonearm; the progress rail is dragged forward" width="100%"></td>
<td width="50%"><b>Split flap</b><br>Departure-board lettering for a clock or sensor values.<br><img src="docs/media/split-flap.gif" alt="Split flap: tiles flip from IN 21.6°C to OUT 8.5°C" width="100%"></td>
</tr>
<tr>
<td><b>Metric card</b><br>Long-term statistics vs the previous period; switch periods and the line morphs.<br><img src="docs/media/metric-card.gif" alt="Metric card: switching from 30 days to 7 days, the total and the chart morph" width="100%"></td>
<td><b>Spending ring</b><br>Spin the donut, or tap a row to bring a device to the top.<br><img src="docs/media/spending-ring.gif" alt="Spending ring: tapping TV spins its segment to the top" width="100%"></td>
</tr>
<tr>
<td><b>Uptime</b><br>Status-page bars from history; pin a day to see its outage log.<br><img src="docs/media/uptime-card.gif" alt="Uptime card: tapping a day opens its outage log" width="100%"></td>
<td><b>Notification stack</b><br>Home Assistant's notifications; expand, and swipe to dismiss.<br><img src="docs/media/notification-stack.gif" alt="Notification stack: the stack expands and a notification is swiped away" width="100%"></td>
</tr>
</table>

### Layout

<table>
<tr>
<td width="50%"><b>Swipe tabs</b><br>Any cards in swipeable tabs; the height follows the tab.<br><img src="docs/media/swipe-tabs.gif" alt="Swipe tabs: switching to the Climate tab shows a dial, then back" width="100%"></td>
<td width="50%"><b>Flick card</b><br>Two sides you flick over like a coin.<br><img src="docs/media/flick-card.gif" alt="Flick card: the card flips from a clock to its back side" width="100%"></td>
</tr>
<tr>
<td><b>Status island</b><br>A Dynamic-Island pill of what's running.<br><img src="docs/media/status-island.gif" alt="Status island: Starting Dog TV morphs into Dog TV is on" width="100%"></td>
<td><b>Tool dock</b><br>Modes or scripts with a sliding plate.<br><img src="docs/media/tool-dock.gif" alt="Tool dock: the plate slides to the selected mode" width="100%"></td>
</tr>
</table>

## Install

### HACS (recommended)

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Iskelmaikel&repository=kokohome&category=plugin)

1. Click the button above. It opens HACS in your Home Assistant and adds this repository (type **Dashboard**).
2. Click **Download**. HACS adds the dashboard resource for you.
3. Reload the browser, or use *Reset frontend cache* in the companion app.

Without the button: in HACS open **⋮ → Custom repositories**, add `https://github.com/Iskelmaikel/kokohome` with type **Dashboard**, then download **Kokohome**.

HACS loads `kokohome.js`, one file with every card and the pull-cord lamp. If you added Kokohome by hand before, remove that resource so the cards aren't loaded twice.

### Manual

Add **one** dashboard resource (*Settings → Dashboards → ⋮ → Resources*), type **JavaScript module**:

```
https://cdn.jsdelivr.net/gh/Iskelmaikel/kokohome@<commit-or-tag>/kokohome.js
```

Pin a commit or tag (not `@main`). jsDelivr and your browser both cache aggressively, so bump the pin when you update. Then hard-refresh, or use *Reset frontend cache* in the companion app. This one file includes every card and the pull-cord lamp.

Use one way or the other, not both.

Every card accepts `card: false` to drop its frame, and `theme: light | dark` to force a theme.

## Cards

### Controls

| Card | What it does | Minimal config |
|---|---|---|
| `kokonut-hold-button` | Press and hold to run an action. The fill drains back on an early release; when complete it shows a drawn check. | `entity: script.x` · `variant: red/green/blue/orange/grey` · `hold_action:` |
| `kokonut-slide-to-confirm` | Slide to lock, unlock, open or run something. Rubber-bands at the ends, a flick commits, and labels adapt to locks, covers, alarms and scripts. | `entity: lock.front_door` |
| `kokonut-switch-button` | A sun that morphs into a moon, for any on/off entity. | `entity: input_boolean.night_mode` · `on_label` / `off_label` |
| `kokonut-bell-button` | A notification toggle with a physically swinging bell that rings when `ring_entity` turns on. | `entity: switch.push` · `ring_entity: binary_sensor.doorbell` · `count_entity:` |
| `kokonut-particle-button` | Runs a scene or script: spinner, then a check and a burst of particles, or a shake on error. | `entity: scene.x` · `tap_action:` |
| `kokonut-detent-dial` | A 270° knob with notches, overshoot and flick-coast. Sends one value after release. | `entity: climate.x` (or number / light / media volume / cover / fan) |
| `kokonut-wheel-picker` | An iOS-style drum picker. Climate entities get Mode and Fan drums automatically; also handles selects, sources and alarm times. | `entity: climate.x` or `columns: [...]` |
| `kokonut-liquid-slider` | A glass you fill with your finger, with waves, bubbles and a spring level. | `entity: media_player.x` · `color: sky/amber/emerald/violet/rose/orange` |
| `kokonut-lamp` | Pull cord plus liquid brightness gauge for one light (included in `kokohome.js`). | `entity: light.x` |

### Display

| Card | What it does | Minimal config |
|---|---|---|
| `kokonut-now-playing` | A spinning record for any media player. Grab it to scrub (it seeks), flick it, and drag the rubber-band progress rail. The artwork is printed on the label. | `entity: media_player.x` |
| `kokonut-metric-card` | A headline total versus the previous period, from long-term statistics. Scrub to read a day, drag to read a range, switch periods and the line morphs, tap a segment to chart it alone. | `segments: [sensor.a, sensor.b]` · `price:` · `events:` |
| `kokonut-spending-ring` | A spinnable donut breakdown, e.g. energy by device today versus yesterday. | `entities: [...]` · `period: day/week/month` · `price:` |
| `kokonut-activity-rings` | Apple-Watch-style goal rings with overflow laps. | `rings: [{ entity, target }]` |
| `kokonut-uptime-card` | Status-page uptime bars from history. They swell under the pointer; pin a day to see its outage log. | `entities: [...]` · `days: 10` |
| `kokonut-activity-terrain` | Daily history as a heatmap that tilts up into a 3D terrain you can orbit. | `entity: sensor.energy` · `weeks: 26` |
| `kokonut-notification-stack` | HA's persistent notifications as a stack. Swipe to dismiss them in HA. | *(none)* |
| `kokonut-split-flap` | A departure-board display: a clock, a sensor value, or cycling values. | `clock: true` or `entities: [{ entity, label }]` |
| `kokonut-lightbox-grid` | A camera wall whose tiles grow into a swipeable full-screen viewer, with live refresh. | `entities: [camera.a, camera.b]` |

### Layout

| Card | What it does | Minimal config |
|---|---|---|
| `kokonut-swipe-tabs` | Swipeable tabs holding any cards. The panel height follows the tab. | `tabs: [{ title, icon, cards: [...] }]` |
| `kokonut-flick-card` | A two-sided card you flick over like a coin. | `front: {card}` · `back: {card}` |
| `kokonut-momentum-rail` | A cover-flow carousel of any cards, with mouse flick physics. | `cards: [...]` · `card_width: 240` |
| `kokonut-status-island` | A Dynamic-Island pill of what's happening: running scripts, media progress, open doors. | `items: [entity, { entity, label, done_label, above }]` |
| `kokonut-tool-dock` | A Figma-style dock for modes or scripts with a sliding plate. It can be thrown to any edge of a `canvas` card. | `entity: input_select.mode` or `tools: [...]` · `canvas: {card}` |

### Backgrounds

Hero cards with an animated, interactive canvas behind a title. All take `title`, `subtitle` (with `{sensor.x}` placeholders), `entity`, `height`, `speed`, `interactive` and an optional nested `card` on top.

| Card | What it does | Extra options |
|---|---|---|
| `kokonut-dot-field` | A dot grid that parts around the pointer and sends out shockwave rings on a tap. | `spacing` · `color` |
| `kokonut-background-paths` | Flowing ribbons that bend away from the pointer. | `count` · `spread` · `angle` |
| `kokonut-shape-hero` | A pile of shapes with physics; grab and throw them. | `shapes` · `colors` |
| `kokonut-wind` | Wind streaks with trails; the pointer leaves a swirl, a tap a gust. | `density` · `color` |
| `kokonut-topo-background` | Topographic contour lines; the pointer raises a hill. | `interval` · `labels` |
| `kokonut-drape-background` | A curtain of springy pleats that ripple in the wind and under the pointer. | `wind` · `pleat` |
| `kokonut-halftone-background` | A halftone screen of a camera, image or lit sphere, with a loupe. | `camera` · `image` · `cell` · `angle` |
| `kokonut-ink-background` | Text made of ink particles that bleed when stirred. | `text` · `accent` |
| `kokonut-caustics-background` | Pool-floor light caustics; taps make rings. | `water` |
| `kokonut-rain-glass-background` | Rain on a window over a camera or image, with lens drops. | `camera` · `image` · `rain` |

### Text

Text effects for a value, a template (`{state}`, `{sensor.x}`) or a fixed line. All take `text`, `entity`, `size`, `align` and `color`.

| Card | What it does | Extra options |
|---|---|---|
| `kokonut-typing-text` | Types and deletes lines, with optional typos. | `texts` · `typos` · `typing_speed` |
| `kokonut-dynamic-text` | Morphs, decodes or cycles between words or states. | `mode: morph/decode/cycle` · `words` |
| `kokonut-glitch-text` | RGB-split glitch on idle, hover or change. | `trigger` · `intensity` |
| `kokonut-extruded-text` | 3D letters lit by the pointer that press in like keycaps. | `depth` · `accent` · `tap_action` |
| `kokonut-plucked-text` | Letters on a string you can pluck. | `tension` |
| `kokonut-cradle-text` | Letters on a Newton's cradle. | |
| `kokonut-spoiler-text` | Hidden under moving specks until tapped. | `hide_after` |
| `kokonut-marker-text` | Hand-drawn highlights, underlines, circles, boxes and strikes: `==hl== __ul__ ((ci)) [[bx]] ~~st~~`. | `marker` · `pen` |
| `kokonut-shadow-text` | A sundial: the shadow follows the sun (or the clock). | `sun` |

### Buttons

All take `entity` (pressing toggles or runs it), `name`, `icon` and `tap_action`.

| Card | What it does | Extra options |
|---|---|---|
| `kokonut-v0-button` | A crisp black pill with an outbound arrow. | `url` |
| `kokonut-gradient-button` | A gradient border with a glow that brightens when on. | `variant: emerald/purple/orange` |
| `kokonut-magnet-button` | Iron filings line up around the button and tilt towards the pointer. | `density` · `radius` |
| `kokonut-command-button` | Shows its keyboard shortcut as keycaps; the real keys press it. | `shortcut: mod+k` · `global` |
| `kokonut-slide-text-button` | The label slides to reveal a second line. | `hover_text` · `navigation_path` |
| `kokonut-tear-button` | Tear the ticket stub off along the perforation to confirm. | `stub` · `holes` |
| `kokonut-morph-popover` | Morphs into a panel to write a note to an `input_text` or send a notification. | `entity` · `notify` |
| `kokonut-undo-button` | A countdown ring gives you time to undo before the action runs. | `duration` |
| `kokonut-save-button` | Adds an item to a to-do list and shows when it is on it. | `entity: todo.x` · `item` |
| `kokonut-cart-button` | Add to cart, quantity steppers on `counter`/`input_number` helpers, subtotal and checkout. | `items` · `checkout_action` |

### Cards

| Card | What it does | Minimal config |
|---|---|---|
| `kokonut-throw-deck` | Photo, camera or entity cards you flick away; tap for details. | `items: [{ camera / image / entity, title }]` |
| `kokonut-widget-grid` | A bento grid of entity widgets you can rearrange and resize (kept per device). | `widgets: [{ entity, size: 2x1 }]` |
| `kokonut-currency-transfer` | Two amounts and a step rail driven by a status entity. | `from_entity` · `to_entity` · `status_entity` · `steps` |
| `kokonut-page-flip` | Pages of cards that curl over in 3D. | `pages: [{ title, cards }]` |
| `kokonut-receipt-printer` | A receipt that prints line by line (entity × price); pull to tear. | `lines: [{ name, entity, price }]` |
| `kokonut-boarding-pass` | The next calendar event, or a trip, as a boarding pass; changes roll in. | `calendar: calendar.x` or `from` / `to` / `time` / `gate` |

### Navigation

| Card | What it does | Minimal config |
|---|---|---|
| `kokonut-split-nav` | A segmented view switcher with a sliding pill; drag to scrub. | `items: [{ name, icon, path }]` |
| `kokonut-account-menu` | Your avatar with a menu; risky items need a press-and-hold. | `person:` · `items: [{ name, confirm, tap_action }]` |
| `kokonut-command-palette` | A ⌘K palette to find and control any entity or view. | `domains` · `views` |
| `kokonut-smooth-drawer` | A button that pulls up a draggable bottom sheet of cards. | `cards: [...]` |
| `kokonut-marking-menu` | Press and hold for a radial menu of up to eight actions; flick to pick. | `items: [{ name, icon, tap_action }]` |
| `kokonut-scroll-index` | Sections of cards with a tick-rail index. | `sections: [{ title, cards }]` |
| `kokonut-stack-panel` | A settings-style list that drills down into pages of rows or cards. | `rows: [{ name, rows / cards / entity }]` |

Each card's file under [`cards/`](cards/) starts with its full set of options.

### Older single-file cards

`kokonut-lamp.js`, `kokonut-pull-cord.js`, `kokonut-liquid-gauge.js` and `kokonut-light-card.js` are the first, React-based experiments that load React from a CDN. `kokohome.js` includes `kokonut-lamp.js`; the others are each loaded as their own resource.

## Development

`node test/run.mjs --interact` renders every card in Chromium against a mock `hass` (see `test/mock-hass.js`), in light and dark, and runs gesture tests (`test/interactions.mjs`). It fails on any console error. Screenshots go to `test/shots/`. `node test/record.mjs [name …]` re-records the gallery GIFs into `docs/media/`.

The source entry is `index.js`. `kokohome.js` (and its copy in `dist/`) is built from `index.js`, `cards/` and `kokonut-lamp.js` by `node scripts/build-dist.mjs`; rebuild and commit it after every change, because that built file is what HACS and jsDelivr serve. `node test/run.mjs --interact --dist` runs the tests against the built file.

## License

MIT. Kokonut UI is © Kokonut Labs, MIT licensed. Icons in `cards/core.js` are from Lucide (ISC).
