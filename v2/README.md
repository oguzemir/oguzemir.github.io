# v2 - Technical Artist site

Brand-new, self-contained site. The old site in the repo root is untouched and stays as
the reference; nothing here imports from it.

Local: <http://localhost:4173/v2/>

```
v2/
  index.html
  css/style.css      theme: "node graph / viewport" - orange #ff6a2b + teal #35e0d0, Archivo + JetBrains Mono
  js/data.js         i18n dictionary (EN/TR) + all content: skills, stack, experience, projects, socials
  js/main.js         node-graph hero, section scrubber, renderers, i18n, CV modal
  assets/            own copy of images + CV (so the folder can be moved anywhere as-is)
```

## What changed vs. the root site

- Positioned as **Technical Artist** (was "Game Animator & Animation TA") - title, meta,
  hero, about and the experience roles all follow.
- About + Core Skills come from the LinkedIn "About" text: the ten core-skill bullets are
  the ten cards in `window.SKILLS`, tagged `art` / `tech` / `pipe` and filterable.
- The cursor-chasing IK rig canvas is **gone**. The hero is now a live **pipeline node
  graph** - Maya / Blender / Spine2D feed rigging, tooling and animation nodes, which feed
  Unreal and Unity. Data packets travel the wires and make each node flash as it evaluates.
  It animates on its own and never reacts to the mouse.
- New: left-hand **timeline scrubber** rail (keyframe diamonds per section + playhead),
  Stack section, skill filters, per-project year/role, blueprint-grid backdrop.

## Editing

All copy and data live in `js/data.js` - no need to touch the HTML for content changes.
Every text key exists in both `en` and `tr`.

## Publishing it as the main site

Move `v2/*` up to the repo root (replacing `index.html`, `css/`, `js/`). Paths are all
relative and `assets/` is already bundled here, so nothing else needs editing.
