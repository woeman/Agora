# Phase I report: implemented, verified, known issues

Phase I is complete as one coherent milestone. It made the foundations trustworthy (determinism, saves, settings, tests, balance tooling). It then built a vertical slice of the new identity on those foundations: two bespoke arenas, champion stages and ascension, the Folio, Intellectual Entanglements, and an asset pipeline with its art brief.

Everything listed as verified below was exercised in headless Chromium (Playwright with SwiftShader WebGL) or in Node. The method is given for each.

## 1. Implemented features

### Foundations

- **Deterministic combat.**
  - A seeded simulation RNG and a fixed 20 ms step.
  - Projectile hits are scheduled in simulation time, and cut-ins pause the simulation.
  - Each battle's seed is derived from the run seed, the round and the attempt.
- **Headless simulator** (`tools/simcore.js`). It runs the game's real combat files in a Node vm, at about 50–80 battles per second.
- **Balance harness** (`tools/balance.js`). It covers:
  - cost-matched random teams
  - Wilson 95% confidence intervals
  - each champion against their cost-tier average
  - a star-scaling check
  - paired on/off trials for entanglements
  
  The baseline is in `docs/balance/baseline-phase1-start.md` and the latest run in `latest.md`.
- **Versioned saves** for run v2, settings v2 and profile v1. They have migrations from the original v1 format, validation, and export/import of a single `agora-save` JSON file.
- **Settings panel** (☰ → Settings), with five tabs:
  - **Graphics:** quality Low, Medium or High (resolution, particle budget, bloom), and battle speed.
  - **Sound:** master, music and effects volume, and read-aloud.
  - **Cinematics:** cut-in frequency Off, Rare, Normal or Frequent, and shake and flash intensity.
  - **Accessibility:** motion Follow system, Full or Reduced, and subtitles.
  - **Save data:** export, import, and the count of discovered entanglements.
- **Modular architecture.** The rules files have no dependency on the renderer (see ARCHITECTURE.md).

### Vertical slice

- **Layered arena system** with far, mid and near layers, parallax, per-frame hooks, and ability reactions through `arenaEvent`.
  - **The Citadel of Leviathan** (*Is the state necessary?*):
    - a storm sky
    - a colossus made of tiny figures, revealed by lightning
    - an empty crimson throne
    - a battlement, a gatehouse with portcullis, bastions, a waving banner, and swaying chains
    - ambient lightning and thunder
    - Hobbes' cast makes "The Leviathan stir" with a double strike and the throne glowing
  - **The Cathedral of Eternity** (*Does God exist?*):
    - receding nave arches
    - a stained-glass rose window and light shafts
    - candle racks and an altar rail
    - Nietzsche's cast puts the window's light out for 6 s
    - Covenant casts flash it
  - The other 11 motions have arena names and subtitles, shown on the debate banner and the versus card, and keep the original painted backdrop.
- **Champion stages: Mortal (★), Enlightened (★★), Ascendant (★★★).** Each stage has its own:
  - plinth tiers and faction-lit inlay
  - figure scale
  - turning floor sigil
  - Ascendant halo
  - motes
  
  There are 120 original epithets, two per champion. Combat numbers are unchanged, so there is no power creep.
- **Ascension sequence** on combine. The figure lifts and turns, a light column rises with a stream of motes and a stage-coloured flash, and a card shows the stage name, champion and epithet.
- **The Folio**, a champion inspection screen opened with **I**, the Folio button on the unit card, or "Open the folio" in the Codex. It shows:
  - the splash art
  - the turning WebGL figurine, labelled "Figurine", not a 3D model
  - stage tabs that change the plinth, numbers and epithet
  - Conviction, attack, armour and range at every stage
  - the signature ability at the chosen stage, with the multiplier row
  - the idea and the works
  - entanglements, each with its relationship type and its discovered or not-yet-seen state
  - every recorded position
  
  On phone width it becomes a single column with no horizontal scroll.
- **Intellectual Entanglements.**
  - 13 alliances and 17 rivalries, each marked historical, retrospective or legendary, with a dated factual note.
  - Alliances need 2 members present, and no champion is in more than 3.
  - Alliance effects are mana, armour, damage, attack speed, ability power, teaching, grief, shields and obols.
  - Rivals deal 18% more damage to each other and seek each other out.
  - Active alliances show in the traits panel.
  - Entanglements are discovered when they appear in a debate, persist in the profile, and are announced with a toast.
  - A rivalry plays one two-line exchange at the start of a debate, labelled "Invented exchange, written for this game".
- **Asset pipeline.**
  - `assets/manifest.json` has 376 entries: 190 present, all verified on disk with their real sizes, and 186 planned.
  - It is generated by `tools/gen-manifest.js`.
  - `docs/ART_ASSET_BRIEF.md` gives the visual direction, palette, camera safe zones, a per-layer specification for all 13 arenas, stage art for all 60 champions (six of them P1), faction crests and banners, and interface backdrops.
  - Missing art falls back silently.
- **Design tokens**: fonts, spacing, radii, palette and easing on `:root`, plus a Greek-key-rule `.orn` ornament. They are used by the new screens.

## 2. Tests and verified behaviour

**`node tools/test.js` passes 32 of 32 checks:**

- **Content**
  - 60 champions and 12 factions
  - every ability is implemented
  - every required field is present
  - every motion stance references a real champion
  - every champion has a position
- **Art and manifest**
  - all 180 champion images exist
  - manifest ids are unique
  - every file marked present exists, and no planned file exists unregistered
  - every entry has its required fields
  - the brief covers every planned category
- **Entanglements**
  - all ids are valid
  - every relationship type and note is present
  - every rivalry has exactly two lines
  - no champion is in more than 3 alliances
- **Determinism**
  - the same seed gives the same hash, time and RNG call count
  - different seeds diverge
  - every motion resolves
  - the result is deterministic with entanglements on and with them off
- **Fuzz**
  - all 60 champions at each of 3 stars fight and cast, with no NaN values
  - 200 random full-board battles all finish
- **Saves**
  - v1 runs and settings migrate
  - unknown versions are rejected
  - `validRun` rejects bad champions and stars
- **Stages**
  - there are three stages
  - 120 unique epithets, two for every champion
  - epithets appear only at ★★ and ★★★
- **Page wiring**
  - every script tag resolves to a file
  - every JS file is loaded by the page

**Browser and headless parity.** `tools/browser-parity.js` ran 12 seeded battles across motions in Chromium and in Node. All 12 were identical in hash, winner and duration.

**Balance.** 3,000 battles in 61 s produced 0 ability errors, 0.5% timeouts and a median battle of 16.7 s. All 60 champions cast.

**Browser smoke test** (Playwright, 1440×900 and 390×844). It covered:

- title, then new session, then buying from the shop
- the Folio opened with I from a hovered shop card
- the settings panel: switching quality changed the resolution scale and saved it, the cinematics setting changed, and export downloaded a valid `agora-save` file
- a whole debate at 4× speed through to the result screen, then the next round
- the run saved at v2, and Continue appeared after a reload
- the Folio opened from the Codex
- reduced motion applied
- the phone-width Folio with no horizontal scroll

The final run had **no page errors, console errors or failed requests**.

**Screenshots reviewed:**

- Citadel in the shop and in battle
- Cathedral in battle
- the 3★ ascension mid-sequence
- the Folio at ★★ and ★★★
- a rivalry exchange during battle
- the settings panel
- the Folio on a phone

**Bugs the testing caught and fixed:**

- A `.sl` class collision with the title slideshow made the settings sliders cover the option buttons.
- The Folio stats table overflowed on a phone.
- The collapsed traits panel in battle showed relationship chips.

## 3. Known bugs and limitations

- **Star scaling is weak in the simulation.** One ★★ beats two ★ copies of itself in only about 0–50% of trials for most champions (6 seeds each; see `latest.md`), although it costs three copies. This is a design question about `STARMUL` and `ABMUL`, so it was left unchanged for Phase II, where it can be handled together with the economy.
- **Cost-tier outliers.** Kant (+14), Wittgenstein (+11), Adorno, Plato (about +9 to +10); Heidegger (−12), Mill, Laozi (−10), Smith, Hayek and Berkeley (−9). These have not been retuned yet.
- **Entanglement uplifts are measured at n = 80 per arm**, about ±11 points. The Commentator (+20), Faith and Reason (+14) and the Continental Rationalists (+12.5) look strong but are within noise. Re-measure them with more trials before tuning.
- The shop and the rival team rolls are not seeded, so a run cannot be replayed exactly. Only the battles can.
- The particle pool still uses `splice`. It is capped by the quality setting, but frame spikes remain possible on Low.
- Fonts load from Google Fonts. Offline, Georgia is used.
- Read-aloud uses whatever speech voices the browser has. Its quality varies, and some browsers have none.
- The figurines are procedural meshes with painted heads. The Folio and docs say so, and they are not rigged 3D models. The stage differences are plinth, light and scale, not new sculpts or costumes.
- In the Cathedral, the rose window sits partly behind the score HUD at 16:9. It stays legible because the HUD has a shadow, but a painted far layer should place it a little lower.
- The colossus in the Citadel is deliberately faint and is mostly seen during lightning. Reviewers may want it stronger.
- WebGL was verified with SwiftShader, not on physical GPUs. Safari has not been tested.
- The champions' "idea" lines come from the original data and have not been audited for direct quotations. Hobbes' line uses his own famous phrase. A Phase II pass should tag each one as a quotation with its source, a paraphrase, or game text.
- The `meta.js` art-focus file is unchanged and has no tests.
- The provenance of the audio and the original art is unrecorded (see LICENSING.md).

## 4. Not attempted in Phase I (by design)

Items, doctrines, the campaign, bosses, the nuanced conviction system, new game modes, AI personalities, full post-battle reports and the other nine bespoke arenas are planned for later phases in ROADMAP.md. Phase I keeps the original game fully playable.
