# v3 - the desktop

Opening the page drops you into a macOS-style desktop: wallpaper, menu bar, widgets,
desktop icons, a Dock and real draggable windows. Every portfolio section is an app.

`v2/` (the node-graph site) and the repo root (the original) are untouched - all three
live side by side.

Local: <http://localhost:4173/v3/>

```
v3/
  index.html
  css/style.css    the whole shell + every app's content styling
  js/data.js       EN/TR strings + all content (skills, stack, experience, projects, socials)
  js/game.js       Gem Rig - the match-3 engine (standalone: window.startMatch3)
  js/physics.js    Rig Smash - the Verlet physics engine (standalone: window.startSmash)
  js/apps.js       one entry per app: icon, window size, renderer
  js/main.js       window manager, Dock, menu bar, popovers, Spotlight, widgets, pipeline graph
  assets/          own copy of images + CV
```

## The shell

- **Menu bar** - Apple menu (About This Mac, CV, contact, language, close all), per-app
  menus, EN/TR, and three *working* status items: Wi-Fi (toggle + network list),
  Battery (level, power source, Low Power Mode) and Spotlight.
- **Spotlight** - click the magnifier or press ⌘K / Ctrl+K. Searches apps, skills and
  projects; ↑/↓ and Enter work.
- **Windows** - drag by the title bar, resize from the bottom-right grip, traffic lights
  close / minimize (genie to the Dock) / zoom, double-click the bar to zoom, click to focus.
- **Dock** - magnifies under the pointer, bounces on launch, shows a dot under running
  apps, click a focused app to minimize it.
- **Desktop** - three widgets (live analog clock, sticky note, uptime), six icons you can
  drag anywhere (positions snap to an 8px grid and are saved), and a right-click menu with
  "Change Wallpaper" and "Tidy Up Icons".
- **Wallpaper** - eight presets in the Wallpaper app (also in the Apple menu and the
  right-click menu). The choice is remembered across visits.
- **Phone** - the desktop metaphor collapses: windows become full-screen sheets, the Dock
  scrolls horizontally, widgets step aside.

## The apps

| App | What it is |
| --- | --- |
| About Me | the LinkedIn bio, photo, current role, stats |
| Core Skills | the ten core-skill bullets, filterable by ART / TECH / PIPELINE |
| Stack | daily drivers grouped DCC / ENGINE / CODE / OPS |
| Experience | the full timeline, freelance toggle, show-more |
| Projects | shipped games with year, role and links |
| Safari | a working browser: bookmarks, and a URL bar that frames the v1/v2 sites in-window and opens anything else (including Google searches) in a real new tab |
| Gem Rig | a full match-3 game - see below |
| Rig Smash | a physics puzzle: knock the tower off the pedestal - see below |
| Wallpaper | desktop background presets + tidy-up for the icons |
| Pipeline Graph | the live node graph from v2, now an app window |
| Terminal | types out a short `whoami` session |
| Free Rigs / Contact / Preview | Gumroad CTA, contact details, the CV in a PDF viewer |

## Gem Rig (match-3)

8×8 board, 6 gem types (distinct shape *and* colour, so it reads without colour vision),
25 moves per run.

- swap by click-click or by dragging a gem
- match 4 → **blaster** (clears its row and column when cleared)
- match 5 → **prism** (clears every gem of its colour)
- cascades multiply the score up to ×8
- effects: particle bursts, screen shake, floating score, combo banner, gloss and glow on
  specials, an idle hint after 6s
- sound is a tiny WebAudio synth (no audio files); the speaker button mutes it and the
  choice sticks
- best score persists in `localStorage`; the board auto-shuffles if no move is left

Set `window.__M3_DEBUG = true` before opening the app to get `window.__m3` - a hook that
lets you step the game loop by hand (used to test the matching, gravity and scoring).

## Rig Smash (physics puzzle)

A knock-it-down puzzle in the Smash Fest / Knock Fever vein. Every block is a Verlet quad
(4 points + 6 sticks), so toppling, tipping and rotation come out of the integrator rather
than being scripted. Collisions use SAT between the quads with a mass-weighted positional
solve and tangential friction.

- drag back from the slingshot, release, and knock every green target off the pedestal,
  past the dashed line
- three levels, wood / stone / glass blocks with different densities, limited balls,
  leftover balls are worth 150 each
- effects: dust bursts, screen shake, impact flash on hit blocks, a dotted trajectory
  preview and a power bar while aiming
- fixed 1/120s timestep in a fixed 480x320 world, so the physics is identical at any
  window size, and bodies that are only jittering get parked so towers stay put while you aim

Two things the level design has to respect, both learned by testing: a beam must fully
cover the columns it sits on (edge contacts tip themselves over), and the launch speed has
to exceed `sqrt(gravity * distance)` or the tower is literally out of range.

Set `window.__SMASH_DEBUG = true` before opening it for `window.__smash`, which can step
the simulation by hand and report body positions.

## Editing

All copy lives in `js/data.js`, in both `en` and `tr`. Adding an app = one entry in
`window.APPS` (icon + size + a render function) plus its id in `window.DOCK_ORDER`.

## Publishing it as the main site

Move `v3/*` to the repo root. Paths are relative and `assets/` is bundled - the only
thing to fix is Safari's two "My sites" bookmarks in `js/apps.js`, which point at `../v2/`
and `../`.

## House rule

`Rule.md` says no em dashes. The site copy, both languages, uses hyphens and middots
instead; the only file that still contains one is `Rule.md` itself.
