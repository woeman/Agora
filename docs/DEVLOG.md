# Development log

Read this first when you resume. The newest entry is at the top.

## Where things are

- **Working copy:** `/mnt/project-files/agora/game`, a git repo. The untouched original is in `/mnt/project-files/agora/original`, and commit `506ecc2` is the same original as a checkpoint.
- **Serve it:** `cd game && python3 -m http.server 8123`.
- **Check everything:** run `node tools/test.js`, which should report 35 passed.
- **Balance:** `node tools/balance.js --battles 3000 --seed 7 --out docs/balance`.
- **Parity:** with the server running, `NODE_PATH=$(npm root -g) node tools/browser-parity.js`. Expect 12/12.
- **After adding art:** run `node tools/gen-manifest.js`.
- **Single-file build:** `node tools/build-single.js` writes `../AGORA_Sixty_Minds.html`, about 25 MB, and it runs from file://. Images go through `assetURL()` in util.js, and JSON goes through a `fetch` shim. Rebuild it after every change.
- **Installable web app:** `node tools/build-web.js www` writes the PWA (game files, `sw.js`, `version.json`). Pushing `main` to GitHub publishes it via `.github/workflows/pages.yml`. See `docs/MOBILE_APP.md` for install and update steps.

## Rules that must not break

1. **Simulation and cosmetic randomness stay separate.** Combat code uses `srnd`/`srr`/`spick`/`sshuffle` only. Drawing code uses `rnd`/`rr`/`pick` only. Any `Math.random`, `rnd` or `Date` inside `combat.js` or `abilities.js` breaks the parity test. The exceptions are the `FXDRAW` callbacks, which run at draw time.
2. **Presentation hooks** (`arenaEvent`, `entangleFx`, `speak`, `cutin`, `fx*`) must not change simulation state. In `tools/simcore.js` they are stubbed as no-ops, so a hook that mattered to the result would show up as a parity mismatch.
3. **No invented quotations attributed to real people.** Rival lines are fiction and are labelled so on screen. Epithets are titles. Entanglement notes are factual and dated.
4. **No filename is assumed to exist.** Art goes through `assets/manifest.json` and `assetImg()`, which returns `null` when a file is missing.
5. **Stages are presentation only.** Power comes from `STARMUL` and `ABMUL` in `data.js`.

## 2026-11-28 (late) — Animated 3D champions (Meshy)

Will wanted real movement in duels (gestures, bows, reeling back, cheering) instead of figurines nodding forward. Each champion is now a rigged, animated 3D model made with Meshy from their splash painting. The sculpted figurine stays as the fallback for any champion without a model, and while a model loads.

**Pipeline** (`tools/meshy.js run <ids|all>`; state, concept images and raw GLBs in `/mnt/project-files/agora/meshy/<id>/`; resumable, and a finished stage is never paid for twice):
1. *Concept* (9 credits): image-to-image with `nano-banana-pro` turns the seated, half-length splash into a full-length, A-posed, front-on figure with empty hands, on white. Laozi and Buddha tripped moderation with the generic prompt and have their own descriptions in `CONCEPT`.
2. *Model* (30): image-to-3D (`latest`, Meshy 7.1), 2K texture, remeshed in the same task to about 14k triangles.
3. *Rig* (5): biped, 24 bones (no fingers).
4. *Clips* (30): ten library actions in one call: idle 0, talk 313, argue 308, point 314, deny 409, bow 41, hit 178, cheer 306, fall 185, cast 129.
That comes to 74 credits a champion.

**Packing** (`tools/glb-pack.js anim.glb <id>`): the GLB is baked into `art/m/<id>.agm` (gzipped; int16 positions, int8 normals, 4 bones per vertex, clips resampled at 20 fps as int16 quaternions, root translation) and `art/m/<id>.webp` (1024 px colour). Each is about 450 KB plus 180 KB. `gen-manifest.js` lists a model as `champ.<id>.model` once its file exists.

**Runtime** (`js/skin3d.js`): GPU skinning in the figure shader (`uB[40]`, `aJ`, `aWt`, `uSk`; the dequantisation is folded into the bone matrices), lit and tinted by the same shader as the figurines (flash, dissolve, glow, ghost and charm tint). `drawSkinned(u)` replaces `drawFigure(u)` on the board, and the close-up viewer uses `skViewer`. Clips cross-fade over 0.22 s. Root motion is mostly removed so champions stay on their plinths (`SK_ROOT`), and long clips play only their useful part (`SK_CUT`).

**What drives the clips** (presentation only; the simulation is untouched): a bow when the debate opens; one of the four talking clips each time `argue()` counts a point (`u.exp`), cycling while the exchange goes on; a hit reaction on a solid blow (`u.rec`, at most every 1.4 s); the cast clip on a move (`u.castT`); a cheer for the winners (`u.lev` from `celebrate`); a fall on defeat. Animated champions take 2.2 s to fall and then fade (`dieT` runs slower for them).

**Measured** (SwiftShader, 12 on the board, Pixel profile, `BENCH=1 node tools/skin-shots.js duel`): the figure pass takes 463 ms with 12 models against 564 ms with 12 figurines. Models are fewer triangles than close-up figurines and need no per-figure build (figurines take about 33 ms each to build).

**Look-dev**: `node tools/skin-shots.js clips <ids>` for every clip at four moments, and `duel` for Socrates against Marcus on the board.

## 2026-11-28 (night) — Refined figurines: materials, sculpting, idle life, signature details

Will asked for the champions to look as refined as possible (options 1 to 5 of the menu in the project thread). All of it is in `js/figurine.js`, `js/gl3d.js` and the `FIGSIG` table at the end of `js/figspecs.js`.

**Look**
- *Materials.* Every vertex carries a material (`MT`: cloth, skin, hair, gilt, leather and wood, paper, glass, steel, silk) in a new `aM` attribute. Colours carry their material through `cmix`/`cmul`, and `hx()` tags known hexes (gilt, leather, steel). The shader gives each its own grain, specular lobe and wrap: gilt and steel mirror a dim hall, skin has a warm terminator, hair has a sheen across the strands, wool and silk a soft sheen at the silhouette.
- *Baked occlusion.* `bakeAO()` splats all parts into one voxel grid and casts 9 (board) or 14 (close-up) short rays per vertex, plus the ground. It is baked once per figure into `aM.x`, so creases, armpits, the throat and folds darken with no per-frame cost. The plinth shows a soft contact shadow.
- *Tone.* Figures and plinths use an ACES curve; effects keep the old curve.
- *Sculpting.* Sloped shoulders and a lower shoulder joint, arms with deltoid, elbow and forearm (`ARM_R`), sleeves that bunch at the elbow and hang like bells when wide, hands with a palm, three-jointed fingers and a thumb (`hand()`, `HANDS`), legs with knee and calf (`LEG_R`), shaped feet with soles, sandals on bare feet (`foot()`). Cloth folds use `crease()` (rounded ridges, sharp valleys, seamless around the body): robes fold deeply towards the hem, the hem lifts in the hollows, himations get a rolled edge and diagonal swags (`drapeFold`), cloaks hang in heavy folds, coats have lapels and buttons, armour has pauldrons and brighter bronze greaves. Books are bound (boards, page block, spine bands). Beards fall in locks.
- *Faces.* The painted head texture is feathered at its cut-out edge; hair thins into the skull at the hairline, temples and nape, and the beard shell thins at its top edge, so the face seams are much softer. Where the painting shows background on the head (Marx's temples), the sculpted colour is kept. The inside of thick hair renders as shadowed hair, not a dark hole.
- *Signature details* (`FIGSIG`): Marcus's laurel, Hegel's owl of Minerva, Kierkegaard's raven, Spinoza's lens, Luxemburg's rose, scales for Rawls and Montesquieu, wheat for Malthus, coins for Smith, canes for Bentham and Heidegger, an hourglass for Hume, grapes for Epicurus, a flask for Avicenna, an armillary for Averroes, a yin-yang for Laozi, a cigarette for Camus, red Capital for Marx, On Liberty for Mill. New props live in `prop()`; the birds in `perch()`.
- *Brushwork* (close-up only): `fvDetail()` high-passes a patch of the champion's splash painting into a 256 px grey texture and runs it through the cloth (`uDet`, `uDetK`).

**Idle life**: breathing (chest and shoulders rise), weight shifting from foot to foot, slow glances that settle and hold, a hand that turns over a point, and hems and cloaks that stir (vertex shader, `uSw`). Off with reduced motion and on Low quality.

**Detail levels**: `FIG_DET` builds board figures at 0.78 density and close-ups at 1.5. Board figures average 20.7k triangles (the old ones were 22.2k), close-ups 51k. Board builds take about 33 ms on this machine (27 before), close-ups 84 ms.

**Measured** (headless Chromium, SwiftShader, 12 figures mid-duel, `BENCH=1 node tools/fig-shots.js board`): the figure pass takes 355 ms against 332 ms before on the Pixel profile, and 432 against 360 on desktop. SwiftShader renders on the CPU, so this overstates the cost on a phone GPU, where the extra shader work over ~12 small figures is small; the triangle count went down. Not measured on a real Pixel.

**Look-dev tool**: `tools/fig-shots.js` (no server needed): `view ids dir yaws` for close-ups (`BIG=2`, `HEAD=1`), `sheet dir` for all 60, `board dir` for a duel on desktop and Pixel (`BENCH=1` times the figure pass), `stats all board|view` for triangles and build time.

**Known**: pauldrons still read as thin plates; some heads keep a faint seam where the painting's hair meets sculpted hair; pteruges are flat strips.

## 2026-11-28 — Star scaling and the post-battle report

- **Star scaling.** `STARMUL` went from `[1, 1.8, 3.24]` to `[1, 2, 3.9]`. A ★★ against two ★ copies of itself now wins 75% in duels (it was 60%, with 24 of 60 champions at or below 50%) and 69% in classic. A ★★★ against two ★★ wins 86%. Measure with `node tools/balance.js --duel` (the star section) or the quick check described below. The duel outliers were retuned in `DUEL_TUNE`; what remains flagged (about ±8–9) sits within the confidence intervals.
- **Post-battle report.** On the result screen, `reportHTML()` in `ui.js` lists for both sides:
  - Persuasion (damage dealt) and Won over (persuasions)
  - Withstood (damage received) and Restored (healing)
  - Moves (casts) and the Convinced mark
  - the share of your persuasion carried by Convinced champions

  The counters live in `B.rep`, filled by `damage`, `heal` and `ko`. They are presentation only: nothing in the simulation reads them. On phones the headers shorten (Argued, Won, Held, Healed) and Convinced becomes ✦.
- **Sideways-phone placement (handoff issue 1), fixed.** There were two causes. The motion card overflowed a sideways phone, so the Aye and Nay buttons sat below the fold and the card kept covering the floor; it is now compacted and scrolls. The unit bar also sat bottom-right over your own tiles, so taps meant for a tile landed on the bar; sideways it now sits in the empty left margin. Checked on the Pixel 7 landscape profile by tapping tiles (0,3), (0,4), (0,5), (6,3), (3,4) and so on, and each move landed.
- Quick star check: a scratch script that runs `runBattle` with a ★★ against two ★ for every champion over 8 seeds. It is not in the repo, but it takes 20 lines using `tools/simcore.js`.

## 2026-11-28 — Duel combat adopted, refined figurines

Will played the duel prototype and preferred it, so it is now the default combat form. Classic stays under Settings > Graphics > Combat form.

**Done**
- `js/duel.js` merged from the prototype onto the mobile/PWA build; the Opening disputes panel, settings toggle and simulator flags came with it. `CFG.combat` defaults to `'duel'`.
- Duel balance pass: `DUEL_TUNE` in `duel.js` scales argument strength and resolve per champion in duels only. Wittgenstein's Silence reaches 1 tile and lasts 2 s in duels (2 tiles, 3 s in classic). Wittgenstein went from +17.5 to within noise; see `docs/balance/duel.md`.
- Figurines (`figurine.js`, `gl3d.js` shader):
  - heads 16% smaller at the same chin line and bodies 6% slimmer, so figures read nearer five heads tall
  - a fine weave in place of the coarse felt noise, skin wrap lighting, hemispheric ambient, grounded hems and a jaw shadow, and a soft cloth sheen
  - beards with rounded ends and lit and shadowed locks
  - emissive props desaturated and dimmed, so they read as glass and gilt rather than neon
  - turned marble plinths (`pedMesh`), with a gilt lip by stage and a thin team-coloured inlay, on the board and in the close-up viewer
- Dignified duels (`DIG()` in `gl3d.js`, wrappers in `duel.js`): small leans in place of lunges, no squash, no wobble, small hops and flinches, a soft hit flash, shake at 8% and flashes at 20%. Fine gilt cords with a small lozenge for the balance, a small mote of light with a thread for each argument (no logic symbols), single fine oratory arcs, quiet yield rings, an italic "A and B" label when a dispute opens, and no exclamation marks on numbers. Brawl effects (slash, scorch, crack, hammer, boulder, bolt, axes, static) are dropped in duels.

**Verified**: 35/35 tests pass, close-up turntables and board shots on desktop and a Pixel 7 profile, and no console errors. Browser parity was not run, because it needs a local server, which this environment refuses.

**Known**: Marx's head texture shows a dark patch at the side of the hair (it comes from the painting's projection and was there before). Arms are still simple tubes and hands have no fingers.

**Queue**: Suno music into `audio/` once the mp3s are in `/mnt/project-files/agora/music/` (see its README for slots, gains and loop notes). Star scaling, the report and the sideways-phone bug are done; see above.

## 2026-11-28 — Mobile milestone (Phase II, cross-platform): handoff

Will is pausing until next week. The milestone is at a stable stopping point. The game is installable as a home-screen app, works offline, and updates itself when a new build is published.

**Done**
- `js/platform.js` handles everything platform-specific:
  - form factor (phone, tablet, desktop) and orientation
  - automatic quality with manual presets, plus dynamic resolution and a 30/60 fps cap
  - WebGL context-loss recovery
  - lifecycle: background, lock and calls pause the simulation, audio and drawing, and the game saves
  - haptics, via Capacitor or `navigator.vibrate`
  - a durable storage mirror, via Capacitor Preferences or `storage.persist`
  - service-worker updates
- `js/mobile.js` is the phone and tablet interface:
  - a phase strip, plus a dock with Schools, Motion, Recruit and Debate
  - bottom sheets with grab handles
  - a unit bar with Inspect, bench/floor and hold-to-sell
  - tap to select, tap to place, and long-press to inspect
  - a camera fit per orientation
- Requests from Will during the milestone:
  - Aye/Nay markers on figures and shop cards, and "Yours" ribbons in the shop
  - "Nay" replaces "No" in the interface; saves still use `'N'`
  - a shop lock (L key or button, kept in saves)
  - school rosters on hover or tap
  - champion names by side in the left panel
  - relevant-thinker shop odds ×1.5 (see `tools/shop-odds.js`)
  - smaller figures and arena ambience
  - ability splashes framed on each face (`ART_FACE` in `meta.js`, `cutinArt()` in `ui.js`)
- Performance:
  - bloom about 2.5× cheaper, and skipped when nothing glows
  - decoded audio halved by converting samples to mono, with 32 kHz contexts on phones
  - figures pre-built only when idle
- Offline and installable:
  - local OFL fonts in `fonts/`
  - `manifest.webmanifest` and icons in `icons/` (regenerate with `tools/icon.html`)
  - `tools/build-web.js` and `tools/sw-template.js`: a versioned cache, delta updates, and a "Restart to update" prompt that never appears mid-debate
  - `.github/workflows/pages.yml`
- The single file now embeds the fonts too.

**Verified here** (headless Chromium with SwiftShader, on emulated device profiles)
- 35/35 tests pass, and the parity check gives 12/12 identical battles.
- Touch flow works on iPhone 13, iPhone SE, iPhone 13 landscape and iPad Mini profiles: choose a side, buy, tap-select, tap-place, debate. There is no horizontal scroll and there are no console errors.
- All 60 ability splashes were screenshotted on desktop, upright phone, sideways phone and upright iPad, and the face is whole in each.
- PWA:
  - installs and caches 243 files
  - launches offline with fonts and art
  - a published update triggers the prompt, the restart loads the new build, the old cache is deleted, and the save is kept

**Not verified**
- No real iPhone, Android phone or tablet has been tested. Nor has Safari/WebKit: Playwright here only has Chromium.
- Frame rates on real GPUs are unmeasured. SwiftShader numbers only show where the JS time goes.
- Haptics and the Capacitor plugins have not been run.

**Known issues and next steps**
1. On a sideways phone, tap-to-place didn't move the champion in the test run. The target tile may be under the side rail. Investigate with `scratchpad/mob2.js land`-style checks.
2. Capacitor native wrapper, not started (details in `docs/MOBILE_APP.md`):
   - `package.json`, `capacitor.config` with `webDir 'www'`, and `cap add ios android`
   - icons and splash screens
   - Xcode and Android build guides
   - store privacy answers: no data collected
3. Still owed from the brief:
   - a mobile performance and compatibility report with real-device numbers
   - long-session memory checks on hardware
4. The strategy-depth work (star scaling, economy, post-battle report) moves after mobile; see ROADMAP.

## 2026-11-27 — Phase I complete

Commits after the checkpoint:

| Commit | Content |
|---|---|
| `8d816f0` | Deterministic combat (seeded simulation RNG, fixed step, simulation-timed projectiles), the headless simulator and the balance harness, with the baseline report |
| `0f050b6` | Browser and headless parity (`battleDigest`, `simUnits`, `simBattleSync`) |
| `e4d7ee4` | Intellectual Entanglements, tuned with paired on/off trials |
| `4452919` | The arena system (Citadel, Cathedral), settings, versioned saves, the asset registry and design tokens |
| `3e5366b` | Champion stages, the ascension sequence, the Folio, entanglement discovery and rival exchanges |
| `0d3e0f3` | The manifest generator, art brief and test suite, plus fixes from the smoke test |
| final | Documents |

**Arena composition notes.** These are hard-won, because the camera is steep.

- Only the top band, two side wedges and the strip below the bench are visible. `scratchpad/projtest.js`-style checks of `proj()` at battle-view scale (s=.92, ox=55, oy=73) are the quickest way to place things.
- Objects far behind the dais (z < -6) project off the top of the screen. That is why the throne and colossus are painted into the *far* screen layer at x ≈ W×.18, and not placed in the world.
- The pit fog in `buildArena` hid all mid-layer art. It is reduced for bespoke arenas (radius 5.2).
- Tall side objects lean outward. Keep towers to `|x| ≥ 6.8` and low.

**Open items, in priority order.** These are taken from PHASE1_REPORT.md §3 and ROADMAP.md Phase II.

1. Star scaling is weak: one ★★ loses to two ★ copies for most champions.
2. Seed the shop and the rival rolls.
3. Retune the cost-tier outliers.
4. Re-measure the entanglements at n ≥ 300.
5. Audit the `idea` lines for quotations.
6. Add the post-battle report.

**Useful scratch scripts** are not in the repo. They are Playwright scripts that live in the session scratchpad, so recreate them as needed:

- `arena.js <prefix> <motion>` takes shop and battle screenshots of one arena.
- `smoke.js` runs the full loop.
- `folio.js` forces a 3★ combine and screenshots the Folio.
