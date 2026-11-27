# Architecture: audit and current state

## 1. What the original was

The original is about 2,900 lines of vanilla JavaScript in 13 files, loaded as global `<script>`s in order, with no build step. Its parts:

- **`data.js`**: 60 champions, 12 factions, 5 roles, 13 motions, and the economy tables (`POOL`, `ODDS`, `STARMUL`, `ABMUL`).
- **`render.js`**: Canvas2D with a fixed perspective camera (`CAM`: pitch 58°, distance 13). It includes the `proj`/`unproj` projection functions, a mode-7 floor, and `buildArena`, which pre-renders the floor, the bench and a splash-art backdrop.
- **`gl3d.js`, `figurine.js` and `figspecs.js`**: a second canvas that draws the WebGL figurines.
  - The figurines are procedural lathe and extrusion meshes with a painted head texture (`art/h` and `heads.json`).
  - The pedestals are coloured by star level.
  - There is a close-up viewer.
- **`combat.js` and `abilities.js`**: a real-time battle on the grid, with:
  - faction and role traits (`TT`)
  - a damage pipeline
  - 60 bespoke abilities (`ABIL`)
  - motion rules
  - "conviction", meaning bonuses for units arguing their real side
- **`fx.js`**: particles, ring and pillar effects, projectiles, weather and bloom.
- **`audio.js`**: soundfont samples on music and effects buses, with a layered procedural score.
- **`game.js` and `ui.js`**: run state `S`, the shop, the rival team generator, input, the frame loop, the HTML panels and the Codex.

The original's strengths were real, and all of them are kept:

- a strong painterly identity
- 60 distinct abilities
- a readable board
- a good 3D figurine fallback chain, from WebGL figurines to painted tokens
- careful text that keeps documented positions separate from game rules

## 2. Audit findings (all fixed in Phase I unless marked)

| # | Finding | Effect | Fix |
|---|---|---|---|
| 1 | The simulation used `Math.random()` and the frame's variable `dt` | The same fight gave different results on different machines and frame rates, so balance could not be measured | Two RNG streams: cosmetic `rnd` and simulation `SIMRNG`/`srnd`, a seeded Park–Miller generator. Fixed step `SIM_DT = 0.02` with an accumulator. |
| 2 | Cut-ins slowed the simulation to 4% instead of pausing it | Fights resolved differently with cut-ins on or off | Simulation time is frozen during a cut-in. Cinematics frequency is now a pure presentation setting. |
| 3 | Projectile hits were resolved when the projectile was *drawn* | Damage depended on rendering, and was lost in hidden tabs | `launch()` schedules the hit in simulation time (`later()`). The projectile is cosmetic only. |
| 4 | Unit positions were owned by the animation code | The simulation read positions that presentation wrote | The simulation owns `u.x`/`u.z` in battle. `animUnits` has a `simOwned` guard. |
| 5 | `B.timeout` was never reset | After one timed-out debate, later debates could end as timeouts | Reset in `startBattle`. |
| 6 | Some render callbacks (`FXDRAW.tide`, `FXDRAW.static`) used the random stream | Became a determinism leak once the streams were split | Kept on the cosmetic stream. |
| 7 | Saves had no version | Any change to the save shape would break returning players | `save.js`: versioned run (v2), settings (v2) and profile (v1) stores, migrations, validation, and export/import. |
| 8 | Only sound, cut-ins and speed were configurable | No quality, motion or volume control, and no accessibility options | `settings.js`: quality tiers, reduced motion (following the system setting by default), cinematics frequency, shake/flash intensity, master/music/effects volume, subtitles, read-aloud. |
| 9 | Grid constants lived in `render.js` and `wpos` in `fx.js` | The combat code depended on rendering files | `grid.js`. Combat now loads with no renderer, which is what makes the headless simulator possible. |
| 10 | The particle cap of 1,500 used `splice` | Frame spikes on low-end hardware | The cap follows the quality tier. *Splice remains; see Known issues.* |
| 11 | Fonts come from Google Fonts | External dependency | *Open.* Documented in LICENSING.md. |
| 12 | The shop and rival rolls are not seeded | A run cannot be replayed exactly | *Open.* Battles are seeded per run, round and attempt. Seeding the shop is a Phase II item. |

## 3. Architecture now

The script order in `index.html` is:

```
util  grid  meta  data  content/entanglements  content/stages  assets
render  arenas  fx  figurine  figspecs  gl3d  combat  abilities  audio
save  settings  folio  game  ui
```

The layers and their files:

- **Rules: no DOM or canvas access.** These files load in Node unchanged.
  - util (cosmetic and simulation RNG), grid, data
  - content/entanglements, content/stages
  - combat, abilities
- **Persistence: no rendering.**
  - save (stores, migrations, export/import; also loaded by the Node tests)
  - settings (CFG; also owns the settings panel)
- **Presentation**
  - render: camera, floor and board
  - arenas: per-motion layered scenery and reactions
  - fx: particles and effects
  - figurine, figspecs, gl3d: WebGL figurines, stage plinths, viewer
  - audio
  - assets: optional-art registry backed by assets/manifest.json
- **Screens and flow**
  - folio: inspection screen
  - ui: panels, Codex, ascension card, rival exchanges
  - game: state S, shop, input, frame loop

### Determinism contract

- Simulation code may only call `srnd`, `srr`, `spick` and `sshuffle`, and only advance in `battleStep(SIM_DT)`. Cosmetic code may only use `rnd`, `rr` and `pick`.
- Presentation reacts to the simulation through hooks the simulation calls but does not depend on. These are `arenaEvent`, `entangleFx`, `speak`, `cutin`, and the `fx*` and `part` effect functions. In Node they are stubbed as no-ops (`tools/simcore.js`).
- `battleDigest(units)` gives an FNV hash of the final state. The tests check that the same seed gives the same hash. `tools/browser-parity.js` checks that the browser and Node give identical results; the last run matched on 12 of 12 seeds across motions.

### Arena system (`js/arenas.js`)

Each motion maps to an arena: `ARENAS[motion] = {id, name, sub, pal, bespoke}`. `arenaBuild(A, m)` paints up to three layers:

- **far**: screen-space, with ×0.06 pointer parallax
- **mid**: world-anchored, drawn under the board
- **near**: a screen-space overlay

It prefers painted files from the manifest (`arena.<id>.<layer>`) and otherwise paints procedurally. There are four per-frame hooks (`arenaBack`, `arenaMid`, `arenaFront`, `arenaStep`), and `arenaEvent(kind, d)` lets abilities move the scenery: lightning, a stirring throne, a dimming window. Bespoke so far: the Citadel of Leviathan and the Cathedral of Eternity. The other eleven are named, coloured and captioned, and use the original backdrop.

### Champion presentation

There are three stages: Mortal, Enlightened and Ascendant (`STAGES`, `EPITHETS`). Combat strength still comes only from `STARMUL` and `ABMUL`; stages are presentation.

In-engine, each stage changes:

- the plinth tiers and faction inlay (`drawPedestal`)
- the figure's scale (`STAGE_SCALE`)
- the floor sigil and Ascendant halo, drawn in 2D under the figure (`drawStage`)
- the motes

A 1.8 s ascension sequence runs on combine (`ascK`): lift, spin, light column, card with epithet.

### Asset pipeline

`assets/manifest.json` is generated by `tools/gen-manifest.js`.

- Present files are verified on disk, and their real size is recorded.
- Planned files are specified for the art brief.
- `assetImg(id)` returns an image or `null`. Planned files are never requested unless `ASSET_PROBE` is set, so missing art costs nothing and logs nothing.
- `tools/test.js` fails if a file is claimed present but missing, or exists but is still listed as planned.
