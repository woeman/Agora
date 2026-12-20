# ChatGPT · Saga Mode art direction and production
*Agora · Bestiary · 2D concepts first, then 3D from approved 2D*
*Drafted 2026-12-20 from Leo’s Saga Mode Design Document, after a codebase inspection of `woeman/agora`.*

ChatGPT owns **2D concept art** and **3D meshes derived from that 2D art**. Claude owns game mechanism in `bestiary/modes/`. This prompt is the art brief for the first Saga pass.

Do not start a mesh from a blank prompt. Do not invent a second visual language. Existing Agora art is the continuity source.

---

## 1. Role, pipeline, and verified asset locations

### Strict 2D-to-3D pipeline

**All 3D mesh work must derive from approved 2D concepts, never from scratch.**

No 3D mesh should be started until the corresponding 2D concept art is reviewed and approved.

Order of work:

1. Paint the 2D concept.
2. Stop for review and approval.
3. Only then derive the 3D mesh from the approved sheet (silhouette, costume, lamp, waterline, palette).
4. Export to the repo’s existing 3D conventions.

### Visual continuity

**Existing art in Agora is all ChatGPT-generated. All new Saga art must maintain visual continuity with it**: palette, lighting, brushwork/style, proportions, silhouette readability.

Checked continuity sources:

| What | Path |
|---|---|
| Creature card art (ChatGPT pictures, cut out) | `bestiary/art/<id>.webp` — see `bestiary/README.md` |
| Rank / shop paintings | `bestiary/art/paintings/<id>-1.jpg` … `-3.jpg` |
| Portraits | `bestiary/art/portraits/` |
| Sundering title painting | `bestiary/art/sundering-gate.jpg` |
| Sapphire / Nocturne arena materials | `bestiary/art/arena/` (`court-lapis.webp`, `court-ivory.webp`, `nocturne.webp`, …) |
| Sapphire UI frames | `bestiary/art/ui/` |
| Philosopher heads (main game) | `art/h/<id>.webp`, including existing Avicenna at `art/h/avicenna.webp` |
| Main-game style brief | `docs/agora-art-style.md`, `docs/ART_ASSET_BRIEF.md` |
| Bestiary creative vision | `CREATIVE_VISION.md` (gothic dark fantasy, readable silhouettes) |
| Incoming creature drop-ins | `incoming/creature-art/` (square PNG, transparent, 1024×1024 ideal) |
| Meshy 2D-to-3D notes | `docs/BESTIARY_100_SET.md`, `bestiary/docs/MESHY_PROMPTS.md` |

Observed look to match:

- Painterly dark fantasy, not cartoon balloon shapes (`CREATIVE_VISION.md`)
- Warm lamp gold against cool teal water, as in `bestiary/art/sundering-gate.jpg`
- Creature cards: whole figure, readable silhouette, transparent surround (`bestiary/art/marid.webp`, `bestiary/art/kraken.webp`, `bestiary/art/bahamut.webp`)
- Rank paintings: cinematic weather, wet stone, one dominant light (`bestiary/art/paintings/kraken-1.jpg`)
- One warm key plus a cool rim, as the main-game brief already asks

### 3D conventions already in the repo

| What | Convention |
|---|---|
| Creature / philosopher models | `bestiary/models/<id>.glb` (`bestiary/models/README.md`) |
| Philosopher walk-on models | `bestiary/models/ph-<id>.glb` (Socrates, Plato, Aristotle, and others; none yet for Ibn Sina, Al-Farabi, Al-Ghazali) |
| Rank meshes | `bestiary/ranks/nocturne/<id>-1.glb`, `-2.glb`, `-3.glb` plus matching `.webp` |
| Arena scenes | `bestiary/models/arena/<region>.glb` |
| Blender sources / rigs | `blender/<id>.blend` and `blender/<id>-rig.py` (Kraken, Bahamut, and others) |
| Loader | three.js `GLTFLoader` (`bestiary/js/vendor/addons/loaders/GLTFLoader.js`) |
| Size | creature GLB under about 5–6 MB; arena GLB under 10 MB |
| Style line used for Meshy | stylised, chunky readable silhouette, hand-painted textures, muted earthy colours with one bright accent |

SEA trio already modelled: `bestiary/models/kraken.glb`, `bestiary/models/marid.glb`, `bestiary/models/bahamut.glb`. New Saga meshes (lamps, shrine figures, Ishtar Gate dressing) still wait on approved 2D.

This documentation pass itself generates **no images**. The concepts below are the production ask for ChatGPT.

---

## 2. Saga storyline

### The Core Question

**What do you carry when the water takes everything else?**

The carried champion is the later answer: the self that holds a worldview, takes the hits, and walks through the gate. For this art pass, the question should be readable in water, lamps, and what remains standing when the flood moves.

### Six-region spine

Water Middle East (Thales) → Earth Africa → Fire Asia (Heraclitus) → Air Europe (Anaximenes) → Americas breaks the pattern → Fusion is Empedocles (love and strife).

This brief paints the **Middle East / Water** act.

### Middle East Act — five encounters + Confluence

Each encounter is one full quick-play match. Layers swap; they do not stack. Only the Confluence stacks all five.

1. **Scholarly.** Keeper lighting lamps in the Drowned Shrine, water to the knees. Wild shrine guardians surface in the rain. Counsel: Ibn Sina, Al-Farabi, Al-Ghazali.
2. **Divine.** Waterline drops past the waist. Rival keepers hear the voice under the stone. Blessing: Marduk or Ishtar.
3. **Mythic.** Midpoint trade. Tablet of Destinies. Champion wounded or corrupted.
4. **Political.** Senate, Hammurabi’s code, law cards in place of the carousel.
5. **Monumental.** Chip gold into the Ishtar Gate; it rises behind the player floor.
6. **The Confluence.** Water fully recedes. Drowned Shrine opens. Traded creatures return as shadows. (Art for the Confluence can be noted; it is not a required first-pass painting unless the shrine sheet needs the fully receded state.)

Claude’s mechanism pass does **not** implement the memory layer, the carried champion, or the Confluence. Paint the shrine so those later beats have a place to happen: knees, waist, then dry stone.

### What this is not

- Not Odyssey with a story skin.
- Not a second power curve.
- Not five systems at once.

The pictures should feel like one shrine under changing water, not five unrelated mode cards.

---

## 3. Water symbolism recurrence

Paint these as one recurring vocabulary:

| Symbol | Picture job |
|---|---|
| Flooded tile per arena | One readable wet tile on the court; tactics stay visible |
| Rising tide between stages | Waterline as the clock of the act |
| Barge shop | Later dressing: a boat as the market, still the same flood |
| Rain-beat wild creatures | Shrine guardians surfacing in the rain |
| Sundering underwater descent | Saga entry. Persia at dawn is the surface you leave. Descending back under is Encounter 1 |

The Sundering already exists in the repo:

- Title painting `bestiary/art/sundering-gate.jpg`: underwater processional court, teal volume, hanging lamps, colossal cracked stone face, gold rails
- Dive from `index.html` through `bestiary/js/sundering/title.js`
- Courts: Processional Gate, then Drowned Shrine (`bestiary/modes/js/agora/sundering-state.js`)
- 3D shrine and tide: `bestiary/js/sundering/shrine.js`, `arena.js`, `plunge.js`

New Saga art should look like it belongs in that water.

### Opening cinematic, beat by beat

Paint or board these beats so the title, the lamps, and the descent share one camera language:

1. **Black screen.** A single drip.
2. **Shrine floor from below.** Wet stone, dark water, no UI.
3. **Lamps resolve into figures.** Serpent, Trickster, and Winged walking through **knee-deep water**.
4. **Camera rises.** The title appears as **light through water**.
5. **Three lamps, one lit.** The shrine-at-night entry. Two lamps dim or unlit.
6. **Surface into Persia at dawn.** The world above the flood: dry light, the surface you leave.
7. **Sundering descent back under.** Return through the existing dive into Encounter 1, water to the knees, keeper lighting lamps.

Onboarding line to protect: shrine at night, not a setup menu. By the time the player realises it is auto-chess, they have lost to a Ghoul. In current data the creature id is `ghoul` and the display name is **Algol**.

---

## 4. Concept art asks

Produce 2D concepts only, in continuity with existing Agora / Bestiary painting. No text baked into the image. Leave UI space where a title or lamp label will sit in HTML.

### 4.1 Three lamps on the title screen

**Subject:** the three lamps as figures walking through knee-deep water.

| Lamp | Kind already in `bestiary/js/data.js` | Read |
|---|---|---|
| **Serpent** | `serpent` | Coiled, low, venom-green accent `#7fd18a` used by the kind colour, still inside the shrine palette |
| **Trickster** | `trickster` | Asymmetric, clever silhouette, kind colour `#c49bff` only as a small accent |
| **Winged** | `winged` | High silhouette, readable wings, kind colour `#9fc8ff` only as a small accent |

Required states for the shrine-at-night entry:

- **One lit, two unlit/dimmed** — the default title
- Optional turnaround or lighting sheet showing each lamp as the lit one, if the entry later lets the player choose

Direction:

- Knee-deep water, reflections, wet hems, lamp flame as the warm key
- Figures readable at phone title size
- Same gothic dark-fantasy painting as the Sundering gate and the creature cards
- Continuity with `bestiary/art/sundering-gate.jpg` (teal water, stone, gold, hanging lamps)
- These three are **kinds**, not a request to redesign Kraken, Marid, or Bahamut

Deliver: a title keyframe, plus lit/unlit lamp studies.

### 4.2 The Drowned Shrine

**Subject:** the Drowned Shrine at the bottom of the descent, creatures in procession.

Paint the shrine as a place the match can inhabit, with the waterline as the story:

| Beat | Water | Use |
|---|---|---|
| Encounter 1 | Water to the **knees** | Keeper lighting lamps; Scholarly; rain on the surface above |
| Encounter 2 | Waterline dropping past the **waist** | Divine; voice under the stone |
| Confluence | Water **fully receded** | Shrine opens; dry processional floor |

Also show:

- Creatures in procession through the shrine, silhouettes readable as Bestiary creatures
- The keeper lighting lamps
- Continuity with the existing Drowned Shrine depth already named in the match UI (`view.js` subtitle: `Drowned Shrine`)
- Rain-surfaced wild guardians as a secondary study if it helps Encounter 1

The Confluence painting is reference for the receded state. Do not treat Confluence systems as approved implementation.

### 4.3 Ishtar Gate wonder

**Subject:** the Ishtar Gate rising behind a player floor (Monumental encounter).

Direction:

- Mesopotamian cultural anchor already in the roster: Mušḫuššu’s myth names the blue glazed brick of Babylon’s Ishtar Gate (`bestiary/js/data.js`, `mushussu`)
- Existing wonder data: `ishtargate` in `bestiary/modes/js/agora/layers.js`, shape `gate`, rises behind the floor; current in-game silhouette is a simple SVG path in `view.js` `SHAPES.gate`
- Older regional screenshot `docs/img/arena/mesopotamia-desktop.jpg` is a dry sunset court; the live arenas are Sapphire Nocturne and The Sundering. Use the screenshot only as a Mesopotamian colour memory, not as the current board
- Show **progressive construction** and the **finished wonder silhouette**
- Gate must sit behind the floor without covering the 7×8 tactics grid
- Palette: glazed blue brick, gold, wet stone if the Water act is still in force; the Monumental encounter can begin to dry as the act nears its end

Deliver: construction stages (foundation / half-risen / finished) and a finished silhouette readable behind the board.

---

## 5. Production constraints

- 2D first. Approval before any mesh.
- Continuity with ChatGPT-generated Agora art already in the folders listed above.
- No baked lettering, logos, or UI chrome.
- Phone readability: lamps, waterline, and gate silhouette must survive a small crop.
- If a 3D export is later approved, follow `bestiary/models/<id>.glb` naming, GLB, and the size limits above.
- Philosopher heads, if later requested, follow `art/h/<id>.webp`. Avicenna already exists; Al-Farabi and Al-Ghazali do not.
- Mechanism, counsel numbers, and title wiring belong to Claude. This brief does not ask ChatGPT to edit `rules.js` or `layers.js`.

---

## 6. Structured critique (ChatGPT fills this in)

Copy this section into the reply. Answer every question. Use the placeholders. Do not skip a heading.

### Critique metadata

- Reviewer: ChatGPT
- Date:
- Concepts delivered (file names / descriptions):
- 2D approval status (pending / approved / revise):
- 3D started? (must be **no** until 2D approval):

### 1. Does the narrative direction make sense?

**Answer (yes / partly / no):**

**How the Core Question reads in the pictures:**

-

**Does the Water act feel like one flood across lamps, shrine, tide, and gate?**

-

**Opening cinematic: which beats are clear, which are muddy?**

-

**Where the art direction drifts from “shrine at night, not a setup menu”:**

-

### 2. Are the visual/mechanism asks feasible with current assets and tech?

**Answer (yes / partly / no):**

**Continuity with existing ChatGPT art** (`bestiary/art/`, `sundering-gate.jpg`, rank paintings, philosopher heads):

-

**Three lamps / knee-deep water / one lit: paintable and readable on a phone title?**

-

**Drowned Shrine waterline states (knees, waist, receded) feasible as a small set of concepts?**

-

**Ishtar Gate behind the floor without hiding tactics?**

-

**2D-to-3D path** (approved sheet → GLB at `bestiary/models/` or shrine dressing) feasible with current Meshy / Blender conventions?

-

**Blockers (missing refs, resolution, style clash with Sundering vs Sapphire):**

-

### 3. What would you change about the cinematography or expression of the ideas?

**Camera for the opening (below the floor, rise, title as light through water):**

-

**How Serpent, Trickster, and Winged should walk, hold lamps, and read as kinds:**

-

**Keeper lighting lamps; procession scale:**

-

**Persia at dawn as the surface you leave:**

-

**Ishtar Gate silhouette and construction storytelling:**

-

**Cuts that keep this from becoming five unrelated posters:**

-

### 4. What risks do you see in the player experience?

**Title risk (lamps look like a menu of modes):**

-

**Water risk (atmosphere drowning the board):**

-

**Continuity risk (new Saga paint vs existing Sundering / creature cards):**

-

**Onboarding risk (beauty without a readable first action):**

-

**Pipeline risk (mesh started before 2D approval):**

-

**Other player-facing risks:**

-

### Open questions for Leo (optional)

- Which lamp is lit on first launch?
- Should Persia at dawn use existing Persia creature art (`simurgh`, `huma`, `manticore`) as background anchors?
- Confluence receded-shrine painting now, or after Encounter 1–2 concepts lock?
- Other:

### Pipeline confirmation

- [ ] 2D concepts produced or specified
- [ ] No 3D mesh started from scratch
- [ ] Continuity checked against existing Agora art
- [ ] Critique questions 1–4 answered

Signed:
