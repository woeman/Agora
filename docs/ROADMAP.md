# Roadmap

Each phase ends playable, tested (`tools/test.js` plus a browser smoke test) and documented in DEVLOG.md. Balance changes are made against the simulator, never by feel alone.

## Phase I: Foundations and vertical slice ✅ (this milestone)

- Audit and stabilisation
- Determinism and the headless simulator
- Saves, settings and tests
- The asset manifest and art brief
- Two bespoke arenas (Citadel, Cathedral)
- Champion stages, ascension and the Folio
- Intellectual Entanglements
- Design tokens

See PHASE1_REPORT.md.

## Phase II: Cross-platform mobile 🚧 (in progress, see DEVLOG 2026-11-28 and MOBILE_APP.md)

Installable offline web app, phone and tablet interface, touch controls, performance work. Native Capacitor builds for the App Store and Play Store are the remaining part.

## Phase IIb: Depth of play (after mobile)

1. **Economy and star scaling.**
   - Fix the weak ★★ found by the simulator: retune `STARMUL`/`ABMUL` so that one ★★ reliably beats two ★ copies, aiming for about 65–75%.
   - Seed the shop and rival rolls from the run seed so runs replay exactly.
   - Add levels and XP. The fields `lvl`, `xp` and `locked` are already in save v2.
2. **Items, 30–40 of them.** Books, instruments and relics, each with an authored mechanical identity and a real-world reference, for example *the hemlock cup* or *Occam's razor*. Two components combine into one item. Every item gets a simulator pass.
3. **Doctrines, 20–30 of them.** Run-wide choices offered every few rounds, for example *Social Contract* or *Eternal Recurrence*. Measure each with paired on/off trials, as entanglements were.
4. **Nuanced conviction.** Replace the binary Aye/No conviction with a stance strength from 0 to 3, using the existing `st` text, and add "wavering" for units that lose their crowned ally.
5. **Post-battle report.** Damage, healing and ability casts per champion, the entanglements that fired, and turning points. `B.stats` and the event hooks already carry most of this.
6. **Retune the cost-tier outliers** (Kant, Wittgenstein, Heidegger, Mill and others) and re-measure the entanglements at n ≥ 300.

## Phase III: World and campaign

- A branching campaign map of the history of thought: Athens, then Alexandria, Baghdad, Paris, Königsberg, Vienna. It has narrative encounters written in the Disco Elysium spirit, with skill checks against your school, and bosses that are mythologised schools of thought with phase mechanics.
- Five more bespoke arenas: the Gilded Exchange, the Labyrinth of Reason, the Garden of Epicurus, the Shores of Oblivion and the Clockwork Orrery.
- AI personalities for rival schools, such as the Dogmatist, the Sophist and the Synthesiser, each with a different shop and positioning logic.

## Phase IV: Modes

- **Grand Symposium**: the full campaign.
- **Classic**: the current ten debates.
- **Clash**: a short single fight.
- **Infinite Ascent**: endless, with escalating motions.
- **Academy**: a tutorial taught by Socrates in questions.
- **Laboratory**: a sandbox using the simulator in the browser, with any team, any seed and a replay.

## Phase V: Presentation at full scale

- Painted art from ART_ASSET_BRIEF.md (P1, then P2, then P3) and the remaining six arenas.
- Cinematic abilities, using the existing cut-in system with frequency control.
- Faction screens.
- Audio: a leitmotif for each faction and an ambience layer for each arena. Voiced lines only for authentic quotations with sources, or for clearly marked fiction.

## Phase VI: Release

- Progression: knowledge, not power. Codex entries, Folio lore and cosmetic plinths.
- Localisation scaffolding.
- Offline fonts.
- Performance on low-end machines, replacing the particle `splice` with a pool.
- Testing on Safari and real GPUs.
- Recording licence provenance.
- Packaging.

## Recommended next milestone, concretely

Start Phase II with **economy and star scaling, plus the post-battle report**:

- They fix the largest measured balance problem.
- They make every later system measurable in play as well as in the simulator.
- They need no new art.

Then build items and doctrines, each landing with its simulator table.
