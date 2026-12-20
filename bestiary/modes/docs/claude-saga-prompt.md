# Claude · Saga Mode work instruction
*Agora · Bestiary · `bestiary/modes/`*
*Drafted 2026-12-20 from Leo’s Saga Mode Design Document, after a codebase inspection of `woeman/agora`.*

Claude owns **game mechanism** changes in this repository. ChatGPT owns 2D concept art and 3D meshes derived from that 2D art. This prompt is the mechanism brief for the first Saga pass.

Read the narrative frame first. Then implement only the scoped tasks in **This pass**. Leave the systems named under **Do not touch** unwired.

---

## 1. Role, repository, and verified paths

Work in `woeman/agora`. Mechanism lives under `bestiary/modes/`. The briefing shorthand `bestiary/modes/layers.js` and `bestiary/modes/rules.js` does **not** match the tree. The live files are:

| Role | Verified path |
|---|---|
| Layer data, counsel, SEA/FIRE sets, wonders, presets | `bestiary/modes/js/agora/layers.js` |
| Match rules, quick-play HP, counsel offers, `applyLayers` | `bestiary/modes/js/agora/rules.js` |
| Page, counsel UI, wonder silhouettes, mode boot | `bestiary/modes/js/agora/view.js` |
| Match page shell | `bestiary/modes/agora.html` |
| Modes index (redirects to the title) | `bestiary/modes/index.html` |
| Modes README | `bestiary/modes/README.md` |
| Title / current entry screen | `index.html` |
| Title dive and ascent | `bestiary/js/sundering/title.js` |
| Sundering depth (`gate` / `shrine`) | `bestiary/modes/js/agora/sundering-state.js` |
| Sundering 3D court | `bestiary/js/sundering/arena.js`, `bestiary/js/sundering/shrine.js`, `bestiary/js/sundering/gate.js`, `bestiary/js/sundering/plunge.js` |
| Arena choice (Sapphire Nocturne or The Sundering) | `bestiary/modes/js/arena-theme.js` |
| Creature, realm, and kind data | `bestiary/js/data.js` |
| Default live roster (rigged ids) | `bestiary/js/roster.js` |
| Lobby constants (`START_HP`, `PLAYERS`, `STAGE_DMG`) | `bestiary/js/lobby.js` |
| Full-roster query flag | `bestiary/js/edition.js` (`?roster=full`) |
| How-to copy for Scholarly | `bestiary/modes/js/agora/howto.js` |
| Node rules tests | `tools/test-agora-modes.mjs` |

Philosopher head art currently lives at `art/h/<id>.webp`. `view.js` only loads those heads for ids in the `HEADS` set.

---

## 2. Saga storyline and narrative context

Use this as the frame behind every mechanism choice. Mechanics should feel like fiction the player is already standing in.

### The Core Question

**What do you carry when the water takes everything else?**

Every region reframes that question. The carried champion is the literal and metaphorical answer: the self that holds a worldview, takes the hits, and walks through the gate.

This first pass does **not** implement the carried champion. Keep the question visible in copy, counsel, and water presentation so later Saga work has a spine to hang on.

### Structure

Six regions, five Saga encounters each, plus a Confluence finale.

Element spine (Avatar sequence, reversed through pre-Socratic history):

| Region | Element | Pre-Socratic anchor | Region question |
|---|---|---|---|
| Middle East | Water | Thales | What do you carry when the water takes everything? |
| Africa | Earth | (land contested) | When the land is contested? |
| Asia | Fire | Heraclitus | Across distance? |
| Europe | Air | Anaximenes | When institutions crack? |
| Americas | Breaks the pattern | — | When old maps don’t apply? |
| Fusion | All four | Empedocles (love and strife) | Same question, no frame. |

This pass is the **Middle East / Water** act only, and only the first mechanism slice of that act.

### Middle East Act (Water) — five encounters + Confluence

Each encounter is one full quick-play match. Leo’s intended match shape: **32 Conviction, 4 players, 5 starting gold, level 3, stage damage 0/2/5/8/10/12/17**. Layers swap per encounter. They do not stack. Only the Confluence stacks all five.

**Encounter 1 · Scholarly.** Philosopher counsel. Leo’s rounds: 2-1, 3-2, 4-2. Counsel: Ibn Sina, Al-Farabi, Al-Ghazali. Story: keeper lighting lamps in the Drowned Shrine, water to the knees. Wild creatures: shrine guardians surfacing in the rain.

**Encounter 2 · Divine.** One blessing before round one — Marduk (30% more damage to fives and dragons, Mesopotamian creatures attack 10% faster) or Ishtar (start each fight shielded 12%, 30% for Mesopotamian). Story: waterline drops past the waist, rival keepers hear the voice under the stone.

**Encounter 3 · Mythic.** Relics at stage-2, 4, 6 carousels. Tablet of Destinies — holder’s power fills 40% faster, bonds only to Mesopotamian. Story: the midpoint trade, champion wounded or corrupted.

**Encounter 4 · Political.** Senate every stage, laws from Hammurabi’s code. Hammurabi seats at tier 1, 2 votes, Set in Stone extends a passed law one stage. Carousel replaced by three law cards, buy votes with gold.

**Encounter 5 · Monumental.** Chip gold into the Ishtar Gate; first finisher keeps its power, rises behind your floor. No carousel.

**The Confluence.** All five layers at once. Water fully recedes, Drowned Shrine opens, every traded creature returns as shadow copies on the rival side, final rival is you if you’d made every opposite choice. Win opens the gate to Africa.

Encounter 2–5, the Confluence, the memory layer, and the carried champion are **narrative context for this pass**. Do not implement them now. Encounter 1 Scholarly, the water-layer arena, the SEA tide-high bonus, and the shrine-at-night entry are the mechanism work.

### Water symbolism recurrence

These images should keep returning so the act feels like one flood, told five ways:

- Flooded tile per arena
- Rising tide between stages
- Barge shop
- Rain-beat wild creature surfacing
- The Sundering underwater descent reused as Saga entry (Persia at dawn is the surface you leave; descending back under enters Encounter 1)

Barge shop is listed so the recurrence is complete. This pass asks for the flooded tile, rising tide, and rain-beat wild surfacing. Treat the barge shop as later water dressing unless a tiny, non-blocking presentation hook is already obvious.

### Opening cinematic and shrine-at-night onboarding

Leo’s opening beat sheet:

1. Black screen, drip, shrine floor from below.
2. Lamps resolve into **Serpent**, **Trickster**, and **Winged** walking through knee-deep water.
3. Camera rises. Title as light through water.
4. Three lamps, one lit.
5. Surface into Persia at dawn.
6. Sundering descent returns you under into Encounter 1.

Onboarding rule: **shrine at night, not a setup menu.** Systems introduced in fiction. By the time the player realizes it is auto-chess, they have lost to a Ghoul.

The creature id in data is `ghoul`; the live display name is **Algol** (`bestiary/js/data.js`). Keep that mapping in mind if onboarding copy names the first wild threat.

### What this is not

- Not Odyssey with a story skin.
- Not a second power curve.
- Not five systems at once.

---

## 3. Codebase facts Claude must treat as ground truth

These were checked on 2026-12-20 against `main`.

### Conviction / starting health

Leo’s open question: *Verify 32 Conviction in `rules.js`.*

`bestiary/modes/js/agora/rules.js` does **not** use the word Conviction. Quick play sets starting health to **32**:

```js
const startHp = setup.quick ? 32 : on.odyssey ? L.ODYSSEY_HP : START_HP;
```

Related constants:

- `START_HP = 100` and `PLAYERS = 8` in `bestiary/js/lobby.js`
- `L.ODYSSEY_HP = 150` in `bestiary/modes/js/agora/layers.js`
- Quick play also sets 4 players (`setup.quick ? 4 : PLAYERS`), 5 starting gold, and level 3
- Stage base damage is `STAGE_DMG = [0, 0, 2, 5, 8, 10, 12, 17]` in `bestiary/js/lobby.js`, matching Leo’s 0/2/5/8/10/12/17
- Modes UI currently labels this value **health** (`view.js`), while the main philosopher game (`js/ui.js`, `js/modes.js`) uses **Conviction** for the same kind of hit-point pool

Keep 32 as the quick-play / Saga encounter starting pool. If Saga copy wants the word Conviction, that is a presentation choice; the rules value is already 32 for `setup.quick`.

### Quick Play boot

Title Quick Play is:

`bestiary/modes/agora.html?mode=prototype&arena=sapphire-nocturne`

In `view.js` that boot is:

```js
begin({layers:['scholarly'], region:'mideast', quick:true, prototypeGame:true, ...})
```

The Sundering title card uses the same scholarly quick-play rules with `sundering:true`:

`bestiary/modes/agora.html?mode=sundering`

`?mode=quick` is a different path: `quick:true` and **no** scholarly layer.

### Counsel rounds and fit conditions

Defined in `bestiary/modes/js/agora/layers.js`:

- `COUNSEL` array: each entry has `id`, `name`, `school`, `base`, `big`, and `fit(units, ctx)`
- `COUNSEL_BY`, `COUNSEL_ROUNDS = ['2-1', '3-2', '4-2']`
- Kind helper: `kindCount(units, kind)` reads `d.kinds[0]`
- Existing kind fits already in the roster:
  - Marcus Aurelius (`marcus`): `kindCount(u, 'guardian') >= 2`
  - Socrates (`socrates`): `kindCount(u, 'trickster') >= 2`
  - Epictetus (`epictetus`): `kindCount(u, 'deathless') >= 2`

`rules.js` offers counsel when `G.on.scholarly`. For `prototypeGame`, the offer fires at **round 1** or at `COUNSEL_ROUNDS.slice(1)` (`3-2`, `4-2`). Standard Scholarly uses `2-1`, `3-2`, `4-2`. `offerCounsel` shuffles remaining counsellors and offers three ids. Effects apply in `applyLayers` via a `switch (id)`.

Live default roster (`bestiary/js/edition.js`: `fullRoster` is false unless `?roster=full`) filters counsel to ids with a rig:

```js
const counsellors = fullRoster ? L.COUNSEL : L.COUNSEL.filter(c => RIGGED.has('ph-' + c.id));
```

`RIGGED` in `bestiary/js/roster.js` currently includes these philosopher rigs: `ph-aristotle`, `ph-confucius`, `ph-descartes`, `ph-diogenes`, `ph-hobbes`, `ph-kant`, `ph-nietzsche`, `ph-plato`, `ph-socrates`. `ph-kant` is rigged and is **not** in `COUNSEL`. After the rig filter, default Quick Play counsel is eight names: Aristotle, Confucius, Descartes, Diogenes, Hobbes, Nietzsche, Plato, Socrates.

There is **no dedicated trio of three generic philosophers**. Each counsel pick offers three names drawn from that larger generic pool. `PHILOS` in `bestiary/js/data.js` is a separate prototype list of walk-on philosophers (`ph-socrates` … `ph-confucius`) and is not the counsel roster.

### Kinds

`KINDS` in `bestiary/js/data.js`: `beast`, `serpent`, `winged`, `guardian`, `trickster`, `deathless`. After load, each creature keeps one kind (`c.kinds = [ONE_KIND[c.id] || c.kinds[0]]`). Fit checks must use the live single kind.

Opening-cinematic figures **Serpent / Trickster / Winged** map onto those kind ids.

### SEA and FIRE sets

In `layers.js`:

```js
export const FIRE = new Set(['hydra', 'chimera', 'firebird', 'apep', 'scarab', 'adze', 'aziza', 'djinn', 'ifrit', 'qilin', 'kitsune', 'zmey', 'fafnir', 'mushussu', 'fenghuang', 'bennu', 'simurgh', 'impundulu', 'long', 'tiamat']);
export const SEA = new Set(['kraken', 'jormungandr', 'kelpie', 'bahamut', 'marid', 'makara', 'mamiwata', 'mamlambo', 'inkanyamba', 'kappa', 'naga', 'sobek', 'tiamat', 'ninki']);
```

Leo’s Saga SEA trio is **Kraken, Marid, Bahamut**. Those three ids are already inside the broader `SEA` set. The live set is larger than the trio. `tiamat` sits in both `SEA` and `FIRE`.

Current SEA wiring: Terrestrial fish only, in `rules.js` `applyLayers`:

```js
if (G.on.terrestrial && p.fish) { mine.filter(u => L.SEA.has(u.cid)).forEach(u => hpMul(u, 1 + .1 * p.fish)); }
```

FIRE is currently Heraclitus’s fit (`FIRE.has(x.cid)`), not a scorched-board bonus.

Creature facts for the trio (`bestiary/js/data.js`, after `ONE_KIND`):

| Id | Name | Realm / region | Live kind | Cost | Shop note |
|---|---|---|---|---|---|
| `kraken` | Kraken | `norse` / Europe | `serpent` | 5 | Not in the Middle East shop |
| `marid` | Marid | `arabia` / Middle East | `trickster` | 3 | In the Middle East shop |
| `bahamut` | Bahamut | `arabia` / Middle East | `guardian` | 4 | In the Middle East shop |

All three are in `RIGGED` and `MODELLED`. Models: `bestiary/models/kraken.glb`, `bestiary/models/marid.glb`, `bestiary/models/bahamut.glb`. Rank meshes live under `bestiary/ranks/nocturne/`.

Leo’s FIRE trio for later acts is Hydra, Ifrit, Tiamat. Do not wire a scorched-board FIRE bonus in this pass.

Middle East catalogue today is 24 creatures (8 Mesopotamia, 8 Persia, 8 Arabia), including dragons `tiamat`, `zahhak`, and `falak`. Leo’s open question about “which five of thirty Middle East creatures” does not match the current count. Leave wild-pool selection as an open question.

### Entry screen today

The old Civilization-style layer setup is gone (`view.js`: every mode starts from the title). Current entry is `index.html`:

- **The Sundering** → `bestiary/modes/agora.html?mode=sundering` (dive via `bestiary/js/sundering/title.js`)
- **Quick Play** → `bestiary/modes/agora.html?mode=prototype&arena=sapphire-nocturne` (ascent)
- Learn to play, plus a **More modes** disclosure (Classic, Practice, Grand game, Philosophers, Bestiary)

That title is a two-tablet chooser with extra links. Saga onboarding should become the shrine-at-night with three lamps.

### Sundering already in the repo

The Sundering is a playable underwater court, not a stub:

- Title art: `bestiary/art/sundering-gate.jpg` (teal water, stone court, hanging lamps, colossal carved face)
- Depth: `depth(game)` in `sundering-state.js` returns `'gate'` (Processional Gate) until a player is out, then `'shrine'` (Drowned Shrine)
- Tide: `bestiary/js/sundering/shrine.js` already drives a twelve-second respiration / swell
- Arrival handoff: `sundering-arrival` in `agora.html` and `title.js`
- CSS: `bestiary/modes/css/sundering.css`

Reuse this descent as Saga entry. Do not rebuild a second underwater pipeline.

### Existing Middle East layer pieces Saga will later need

These already exist and should stay compatible:

- Blessings `marduk` and `ishtar` in `layers.js` `BLESSINGS`, applied in `rules.js`
- Relic `tablet` (Tablet of Destinies): holder’s power fills 40% faster; **no** Mesopotamian bond yet
- Statesman `hammurabi`: tier 1, 2 votes, Set in Stone
- Wonder `ishtargate`: region `mideast`, shape `gate`, cost 20, +20 armour; silhouette drawn in `view.js` `SHAPES.gate` / `drawSky()`

This pass does not implement Encounters 2–5. Do not regress these existing pieces.

### Existing philosopher asset that overlaps Ibn Sina

The main Agora philosopher game already has **Avicenna** (`avicenna`) with head art at `art/h/avicenna.webp`. There is no `art/h/` portrait for Al-Farabi or Al-Ghazali. Counsel ids for the new trio should be stable (`ibnsina` or a documented alias, `alfarabi`, `alghazali`). If a head is missing, `view.js` already falls back to initials.

---

## 4. This pass — mechanism work

Implement the following in `bestiary/modes/` (and the title entry files named below). Keep changes scoped. Prefer extending existing counsel, layer, and arena hooks.

### 4.1 First concrete task — philosopher swap in Quick Play

Replace the generic Quick Play counsel pool with three Middle East philosophers:

| Philosopher | Teaching to carry in `school` / copy | Fit condition |
|---|---|---|
| **Ibn Sina** | Existence precedes essence; the floating man | **guardians** (`kindCount(..., 'guardian')`) |
| **Al-Farabi** | Ideal city; rules through symbols | **tricksters** (`kindCount(..., 'trickster')`) |
| **Al-Ghazali** | Causal necessity is illusion | **deathless** (`kindCount(..., 'deathless')`) |

Requirements:

1. Add the three entries to `COUNSEL` in `bestiary/modes/js/agora/layers.js`, using the existing shape (`id`, `name`, `school`, `base`, `big`, `fit`).
2. Apply their fight effects in `applyLayers` in `bestiary/modes/js/agora/rules.js`, beside the existing counsel `switch`.
3. Quick Play (`prototypeGame` / `mode=prototype` and the Sundering boot that shares those flags) should offer **these three**, not the generic Greek/world pool.
4. Keep counsel UI in `view.js` working: terrace chips, pick cards, fit highlight (`✦ Your board fits now`).
5. Keep rival counsel selection in `offerCounsel` working against the new pool.
6. Update Scholarly how-to copy in `bestiary/modes/js/agora/howto.js` if Quick Play counsel names change.
7. Default live play filters counsel through `RIGGED.has('ph-' + id)`. Either add matching rigs later (ChatGPT / Meshy track) **or** give this Saga/Quick Play trio a documented exception so the three philosophers actually appear without `?roster=full`. Do not silently leave Quick Play with an empty counsel list.
8. Leave the wider `COUNSEL` roster available to non-Quick-Play Scholarly / Grand Game modes unless a later brief says otherwise. This swap is for Quick Play’s generic philosophers.

Fit thresholds: Leo’s design names the kind and does not name a count. Existing kind philosophers use **two or more**. Use that same threshold unless you record a different choice in the critique.

Leo’s Encounter 1 rounds are 2-1, 3-2, 4-2. Current `prototypeGame` offers counsel at round 1, 3-2, and 4-2. Align Quick Play / Encounter 1 with Leo’s rounds if that can be done without breaking the opening-counsel save path (`openingCounsel` in `rules.js`). If you keep the round-1 offer, say why in the critique.

Ibn Sina already exists as Avicenna in the main game. Reuse that identity in copy if it helps recognition; keep the Saga name **Ibn Sina** as Leo wrote it.

### 4.2 Water-layer arena additions

Add a Water presentation/rules layer for the Middle East act:

1. **A flooded tile per arena.** One readable flooded tile on the player floor. It must stay tactically readable on a phone. The Sundering court already has water, tide, and shrine stone; hook the flooded tile into that court and into Sapphire Nocturne if Quick Play still uses that arena during this pass.
2. **Rising tide between stages.** Between stages, the waterline rises. Players should see the stage change as tide, not as a menu tick. `shrine.js` already has a swell cycle; stage tide can be a slower, match-scale rise on top of that local motion.
3. **Rain-beat wild creature surfacing.** On wild (`pve`) rounds, shrine guardians surface in the rain. `wildArmy` in `rules.js` currently draws from `regionPool`. Encounter 1 fiction wants shrine guardians in the rain. Keep wild fights legal and seeded. If the five wild-pool anchors are still an open question, implement the rain-surface presentation and a conservative wild composition, and flag the pool choice in the critique.

These three are the Water layer’s recurring symbols. They should be visible in Encounter 1 / Quick Play water dressing. Do not stack Divine, Mythic, Political, and Monumental on top of Scholarly in this pass.

### 4.3 SEA creature set tide-high bonus

Wire a **visible tide-high bonus** for Leo’s SEA trio:

- Kraken (`kraken`)
- Marid (`marid`)
- Bahamut (`bahamut`)

Leo’s design principle: **the element bonus is the philosopher’s fit condition in disguise — same symbol, two jobs.**

Practical reading for this act:

- Water / tide-high is the shared symbol.
- Ibn Sina’s fit is guardians; Bahamut’s live kind is `guardian`.
- Al-Farabi’s fit is tricksters; Marid’s live kind is `trickster`.
- Al-Ghazali’s fit is deathless; Kraken’s live kind is `serpent`, so Kraken does **not** currently complete a deathless fit. Call that mismatch out in the critique rather than silently rewriting Kraken’s kind.

Make the bonus visible on the board or strip when tide is high (stage tide or flooded-tile state — pick one readable rule and document it). Do not hide it inside an unexplained multiplier.

Scope notes:

- The live `SEA` set is broader than the trio. This pass’s visible Saga bonus is for **Kraken, Marid, Bahamut**. Leave the older Terrestrial fish bonus intact unless the two bonuses would double-dip in a confusing way; if they interact, document the interaction.
- Kraken is Norse. A Middle East shop will not offer Kraken unless visitors or another region pool is in play. The bonus can still be wired on the id so it works whenever Kraken is fielded.
- Show the bonus with existing SEA art: `bestiary/art/kraken.webp`, `bestiary/art/marid.webp`, `bestiary/art/bahamut.webp`, paintings under `bestiary/art/paintings/`.

### 4.4 Entry screen reframing

Reframe the entry screen as the **shrine-at-night with three lamps**:

- Figures / lamps: **Serpent**, **Trickster**, **Winged**
- Three lamps, one lit
- Onboarding systems in fiction, not a setup menu

Current entry is `index.html`, with dive/ascent in `bestiary/js/sundering/title.js`. The Sundering painting `bestiary/art/sundering-gate.jpg` already shows an underwater shrine with lamps; use that as continuity, not as a finished Saga title.

This pass may:

- Change title structure, copy, and lighting so the first screen is the shrine
- Light one lamp as the available path into the Water act / Encounter 1
- Keep a quiet path to existing modes if removing them would strand current players, but the first read should be shrine, lamps, and water

ChatGPT’s companion brief asks for the 2D concepts of the three lamps and the Drowned Shrine. Mechanism can land with labelled placeholders **only** if the shrine layout, three lamps, and one-lit state are already playable. Do not invent a second art style in CSS that fights the existing Sundering painting.

Persia at dawn as the surface you leave, then the Sundering descent back under into Encounter 1, is the intended entry loop. Reuse `title.js` dive timing and the `sundering-arrival` handoff rather than cutting straight to the flat board.

### 4.5 Tests and play hooks

- Extend `tools/test-agora-modes.mjs` for the new counsel ids, fit conditions, and any tide-high SEA bonus.
- Keep `bestiary/modes/agora.html?mode=prototype&seed=7&auto=1` able to finish a match.
- Keep `node tools/test-agora-modes.mjs` passing.

---

## 5. Do not touch

These stay **Saga-only** and must **not** be implemented or wired in this pass:

1. **The memory layer** — tracking every traded creature so they can return as shadow copies.
2. **The carried champion** — persistence across encounters, scars, conditional entry, trade-ups.
3. **The Confluence** — stacked five layers, receded water, shadow copies, the opposite-choice rival, the gate to Africa.

Also leave unimplemented in this pass, unless a later brief opens them:

- Encounters 2–5 as a campaign sequence
- Barge shop as a full system
- FIRE scorched-board bonus
- Americas / Fusion mechanics
- Any change that turns Saga into Odyssey with a story skin, a second power curve, or five systems at once

Do not generate images. Art belongs to ChatGPT’s brief in `bestiary/modes/docs/chatgpt-saga-prompt.md`.

---

## 6. Suggested implementation order

1. Confirm the 32 starting-health fact in `rules.js` and keep it.
2. Add Ibn Sina, Al-Farabi, and Al-Ghazali to counsel data and `applyLayers`.
3. Point Quick Play counsel at that trio; fix the `RIGGED` filter so they appear.
4. Add flooded tile, stage tide, and rain-surfaced wilds.
5. Add the visible SEA tide-high bonus for Kraken, Marid, and Bahamut.
6. Reframe `index.html` / title flow as shrine-at-night, three lamps, one lit.
7. Run `tools/test-agora-modes.mjs` and a seeded Quick Play auto match.
8. Fill in the critique below.

---

## 7. Structured critique (Claude fills this in)

Copy this section into the reply or PR. Answer every question. Use the placeholders. Do not skip a heading.

### Critique metadata

- Reviewer: Claude
- Date:
- Branch / commit reviewed:
- Build or test command run:
- Pass / fail summary:

### 1. Does the narrative direction make sense?

**Answer (yes / partly / no):**

**What already fits the Core Question and the Water act:**

-

**Where the mechanism brief drifts from the fiction:**

-

**Encounter 1 Scholarly vs current Quick Play counsel rounds (`prototypeGame` offers round 1, 3-2, 4-2; Leo asks 2-1, 3-2, 4-2):**

-

**Anything in “What this is not” that this pass risks violating:**

-

### 2. Are the visual/mechanism asks feasible with current assets and tech?

**Answer (yes / partly / no):**

**Counsel swap feasibility** (`layers.js`, `rules.js`, `view.js`, `RIGGED` filter, missing `ph-ibnsina` / `ph-alfarabi` / `ph-alghazali` rigs):

-

**Water-layer feasibility** (flooded tile, stage tide, rain wilds) on Sundering and Sapphire Nocturne:

-

**SEA tide-high bonus feasibility** (trio vs broader `SEA` set; Kraken absent from the Middle East shop; Kraken kind `serpent` vs Al-Ghazali deathless fit):

-

**Entry-screen feasibility** (`index.html`, `title.js`, `sundering-gate.jpg`, three lamps / one lit):

-

**32 Conviction check:** `rules.js` uses `setup.quick ? 32` as starting health. Confirm you read the same value, and say whether Saga UI should keep the word “health” or switch to “Conviction”:

-

**Asset or tech blockers:**

-

### 3. What would you change about the cinematography or expression of the ideas?

**Opening / shrine-at-night:**

-

**Counsel as fiction (lamps, keeper, floating man, ideal city, causal illusion):**

-

**Tide, rain, flooded tile — how they should read on a phone board:**

-

**SEA bonus as the same symbol as the philosopher fit:**

-

**Cuts you would make so this stays one system, not five:**

-

### 4. What risks do you see in the player experience?

**Onboarding risk (player never realises the shrine is a match):**

-

**Readability risk (water vs floor tactics):**

-

**Fairness / shop risk (Kraken not in Middle East pool; trio kinds vs philosopher fits):**

-

**Scope risk (memory layer, carried champion, Confluence leaking into this pass):**

-

**Other player-facing risks:**

-

### Open questions for Leo (optional)

- Wild-pool anchors (design doc says thirty Middle East creatures; repo currently lists 24 including three dragons):
- Fit threshold if not “two or more”:
- Whether Quick Play keeps Sapphire Nocturne or moves onto the Sundering for the Water act:
- Other:

### Out of scope confirmation

I did not implement or wire:

- [ ] Memory layer
- [ ] Carried champion
- [ ] The Confluence

Signed:
