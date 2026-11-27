# Development log

Read this first when you resume. The newest entry is at the top.

## Where things are

- **Working copy:** `/mnt/project-files/agora/game`, a git repo. The untouched original is in `/mnt/project-files/agora/original`, and commit `506ecc2` is the same original as a checkpoint.
- **Serve it:** `cd game && python3 -m http.server 8123`.
- **Check everything:** run `node tools/test.js`, which should report 32 passed.
- **Balance:** `node tools/balance.js --battles 3000 --seed 7 --out docs/balance`.
- **Parity:** with the server running, `NODE_PATH=$(npm root -g) node tools/browser-parity.js`. Expect 12/12.
- **After adding art:** run `node tools/gen-manifest.js`.
- **Single-file build:** `node tools/build-single.js` writes `../AGORA_Sixty_Minds.html`, about 25 MB, and it runs from file://. Images go through `assetURL()` in util.js, and JSON goes through a `fetch` shim. Rebuild it after every change.

## Rules that must not break

1. **Simulation and cosmetic randomness stay separate.** Combat code uses `srnd`/`srr`/`spick`/`sshuffle` only. Drawing code uses `rnd`/`rr`/`pick` only. Any `Math.random`, `rnd` or `Date` inside `combat.js` or `abilities.js` breaks the parity test. The exceptions are the `FXDRAW` callbacks, which run at draw time.
2. **Presentation hooks** (`arenaEvent`, `entangleFx`, `speak`, `cutin`, `fx*`) must not change simulation state. In `tools/simcore.js` they are stubbed as no-ops, so a hook that mattered to the result would show up as a parity mismatch.
3. **No invented quotations attributed to real people.** Rival lines are fiction and are labelled so on screen. Epithets are titles. Entanglement notes are factual and dated.
4. **No filename is assumed to exist.** Art goes through `assets/manifest.json` and `assetImg()`, which returns `null` when a file is missing.
5. **Stages are presentation only.** Power comes from `STARMUL` and `ABMUL` in `data.js`.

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
