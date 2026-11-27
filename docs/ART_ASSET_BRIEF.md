# AGORA — Art Asset Brief (Phase I)

This brief specifies the artwork the game is ready to use but does not yet have. Every entry here also appears in `assets/manifest.json` with `"status": "planned"`. Nothing listed as planned exists yet, and the game never assumes it does. When a file is missing, the game draws a procedural fallback and logs nothing.

**To add a piece of art:**

1. Make the file to the spec below.
2. Save it at the exact `path` given in the manifest.
3. Run `node tools/gen-manifest.js`. It promotes the entry to `present` and records the real pixel size.
4. Reload the game. Arena layers are picked up immediately, and a running arena rebuilds when a layer arrives.

## 1. Visual direction: "a playable mythology of human thought"

The game treats ideas as myth. A thinker begins as a mortal person in a room, arguing. Their school remembers them as something larger. At the summit, they become the idea itself.

The look sits between three things:

- **Old-master oil painting.** Chiaroscuro, warm candle and gold light, deep umber shadow. This continues the existing splash art.
- **Illuminated manuscript and Greek key ornament.** Thin gold rules, meanders and crests. This continues the board and the interface.
- **Engraved allegory.** Frontispieces, emblem books and cosmological diagrams. This is the source for arenas and ascended forms.

| Rule | Why |
|---|---|
| One dominant warm light per image, plus a cool rim | Matches the in-game lighting model (warm key, cool rim), so 2D and 3D sit together |
| Dark, low-detail centre in arena layers | The 7×6 floor must stay readable; arenas frame the fight and never compete with it |
| Faction colour appears as light, not as flat fill | Faction colours (`FACTIONS[f].col`) drive glows, sigils and plinth inlays in-engine |
| No text in images | All text is localisable HTML |
| No real logos, insignia or copyrighted iconography | Licensing; see LICENSING.md |
| Original work only, or CC0 / CC-BY with attribution recorded in LICENSING.md | |

### Palette tokens (from `index.html :root`)

| Token | Hex | Use |
|---|---|---|
| `--ink` | `#efe6d6` | Text, highlights on parchment |
| `--gold` / `--gold2` | `#e2b766` / `#f6dca0` | Ornament, Ascendant light |
| `--bronze` | `#b98a4a` | Mortal stage band |
| `--parch` | `#efe0c0` | Epithets, illuminated text |
| `--blood` | `#b3263a` | The Citadel, rivalry |
| `--you` / `--them` | `#4fc3ff` / `#ff4d5e` | Team colours: never use either as an arena's dominant hue |

## 2. The camera and safe zones

The board camera is fixed. It is pitched 58° down at a distance of 13 world units (`CAM` in `render.js`). Because the view is so steep, only a few parts of an arena are ever visible.

At 16:9:

- A **top band** above the far rail, roughly the top 12–19% of the screen.
- **Two side wedges** that widen toward the bottom, the outer ~22% on each side.
- A **strip** below the bench, the bottom ~6%.

The floor occupies about x 21–78% and y 17–77%. The bench row continues to y ≈ 92%.

Tall objects at the sides lean outward in projection. Anything far behind the dais projects off the top of the screen, which is why the Citadel's throne and colossus live in the *far* layer and not the mid one.

```
 ┌──────────────────────────────────────────────┐
 │  TOP BAND  (sky, set-pieces, rose windows)   │ ← far layer shows here
 │ ┌─────┐ ┌──────────────────────────┐ ┌─────┐ │
 │ │WEDGE│ │                          │ │WEDGE│ │ ← mid layer (architecture)
 │ │     │ │   7×6 FLOOR — keep dark, │ │     │ │
 │ │     │ │   low-contrast, no       │ │     │ │
 │ │     │ │   figures or text        │ │     │ │
 │ │     │ └──────────────────────────┘ │     │ │
 │ │     │   [ bench row of 8 slots ]   │     │ │
 │ └─────┘──────────────────────────────└─────┘ │ ← near layer: corners only
 └──────────────────────────────────────────────┘
```

## 3. Arenas (P1: Citadel and Cathedral; P2: the other eleven)

Each motion has an arena. Each arena has three optional layers.

| Layer | File | Size | Alpha | Parallax | Draw order |
|---|---|---|---|---|---|
| far | `assets/arenas/<id>/far.webp` | 2560×1440 | no | ×0.06 with the pointer | First, in screen space |
| mid | `assets/arenas/<id>/mid.webp` | 2560×1440 | yes | none (world-anchored) | Under the board |
| near | `assets/arenas/<id>/near.webp` | 2560×1440 | yes | small, opposite | After the board, before the vignette |

**Animation needs.** Layers are stills. Motion comes from the engine:

- cloud drift
- lightning reveal
- banners
- candle flicker
- light shafts
- ability reactions (`arenaEvent` in `js/arenas.js`)

Leave clean sky behind the areas where the engine draws effects, and do not paint lightning or light shafts in.

### P1 — The Citadel of Leviathan (`citadel`, motion "Is the state necessary?")

- **Mood:** sovereign power as a stormy fortress of order. Iron, slate, crimson banners, a cold blue storm.
- **Far:**
  - A storm sky.
  - A colossal crowned figure on the left third, made of countless tiny people. This is an original composition inspired by the *idea* of the 1651 frontispiece; do not trace it. It should sit at about 40% opacity and be readable mostly in silhouette, because the engine reveals it during lightning.
  - An empty throne on a dais, also on the left third, at 18% x and 43% y.
  - A distant city at both edges.
- **Mid:**
  - A low battlement behind the far rail.
  - A gatehouse with a portcullis in the right wedge.
  - Two near bastions.
  - Space for one banner at right.
- **Near:** hanging chains in the top corners.
- **Reactions already coded:**
  - Hobbes' cast causes a double lightning strike and makes the throne glow ("The Leviathan stirs").
  - Sovereign Council casts stir the throne.
  - Big casts strike lightning.

### P1 — The Cathedral of Eternity (`cathedral`, motion "Does God exist?")

- **Mood:** faith as architecture. Pale stone, receding gothic nave arches, candles, blue and gold glass.
- **Far:**
  - Receding nave arches converging on a rose window in the top band, centred.
  - Haze.
  - The rose window's centre must be at 50% x and 10–14% y. The engine adds its glow and dims it.
- **Mid:** clustered pillars down both wedges, with candle racks and an altar rail behind the far rail.
- **Near:** none needed.
- **Reactions:**
  - Nietzsche's cast puts out the window for 6 s ("The light goes out of the window").
  - Covenant casts flash the window.

### P2 — the remaining arenas

Each is currently drawn as a splash-art backdrop with columns.

| id | Name | Motion | Direction |
|---|---|---|---|
| exchange | The Gilded Exchange | markets | Trading floor under a glass dome; ticker friezes; gold-leaf ledgers |
| labyrinth | The Labyrinth of Reason | certainty | Hedge-maze of white marble walls with inscribed proofs; night |
| academy | The Academy of the Senses | reason | Painted stoa, sunlit; a cave mouth at one edge |
| garden | The Garden of Epicurus | pleasure | Walled garden, fig trees, lamplit evening |
| oblivion | The Shores of Oblivion | death | Black shingle beach, still water, a ferry light far out |
| orrery | The Clockwork Orrery | freewill | Brass armillary rings turning overhead, star map |
| wilds | The State of Nature | nature | Primeval forest clearing, ruins being overgrown |
| forge | The Forge of Ages | history | Foundry, chains and wheels, molten light from below |
| tribunal | The Tribunal of Conscience | morality | Courtroom of white stone; empty judge's seat; scales |
| mirrors | The Hall of Mirrors | self | Endless mirrored galleries; candles multiplied |
| wheel | The Burning Wheel | desire | A vast wheel of fire and incense smoke; saffron and violet |

## 4. Champions

### Existing (kept unchanged)

| Asset | Path | Size | Notes |
|---|---|---|---|
| Portrait | `art/p/<id>.webp` | 264×352 | Shop cards and the unit card |
| Splash | `art/s/<id>.webp` | ~880–1440 wide | Cut-ins, Codex, Folio; focal point in `ART_META` |
| Head texture | `art/h/<id>.webp` | 384×384 RGBA | Mapped onto the procedural WebGL figurine head |

**Honesty note.** The figurines are procedural meshes, with a painted head texture, built in `figurine.js` and `figspecs.js`. They are not rigged 3D models, and the Folio labels them "Figurine". The paintings are 2D. Nothing in the game or this brief should describe them otherwise.

### Planned stage art (P1 for the six showcase champions; P3 for the rest)

The six showcase champions are Kant, Nietzsche, Hobbes, Marx, Plato and Smith.

| Asset | Path | Size | Alpha | Composition |
|---|---|---|---|---|
| Full figure | `assets/champions/<id>/full.webp` | 1024×1536 | yes | Standing, three-quarter view. Feet at 94% height, head top at 6%. Eye-level camera. Warm key from upper left. |
| Ascended | `assets/champions/<id>/ascended.webp` | 1024×1536 | yes | Same silhouette and pose as `full`, transfigured into the idea. Halo centre at 18% height. Gold light from within. |

**Stage direction.** Stage names and epithets are in `js/content/stages.js`. They are original titles, not quotations.

- **Mortal (★):** the person as they lived. Period dress, ordinary light.
- **Enlightened (★★):** the school's memory of them. The faction colour gathers as rim light, and emblems of their work appear, such as books, instruments and tools.
- **Ascendant (★★★):** the idea itself. Examples:
  - Kant, "The Moral Law Within": a figure whose robe becomes a starry sky.
  - Hobbes, "The Mortal God": a crowned figure whose body is made of people.
  - Nietzsche, "The Eternal Return": a figure inside a ring of recurring selves.
  - Marx, "The Spectre Made Flesh": a figure walking out of smoke and factory light.
  - Plato, "Sun Beyond the Cave": a figure backlit by the sun at a cave mouth.
  - Smith, "The Invisible Hand": a figure with a vast translucent hand above the market.

## 5. Factions (P2 crests, P3 banners)

| Asset | Path | Size | Notes |
|---|---|---|---|
| Crest | `assets/factions/<f>/crest.svg` | 256×256 viewBox | Single-colour line art on transparent (the engine tints it); must read at 16 px |
| Banner | `assets/factions/<f>/banner.webp` | 512×1280 | Hanging cloth, crest at 30% height, swallow-tail hem; the engine adds the wave |

Factions:

- hellenic
- citadel
- covenant
- architects
- sovereign
- enlightened
- invisible
- vanguard
- abyss
- deconstructors
- logical
- eastern

## 6. Interface backdrops (P3)

These are planned at `assets/ui/title.webp`, `campaign.webp` and `result.webp`, each 2560×1440 and opaque. Keep the left 40% calm for text.

## 7. Delivery checklist

- [ ] WebP (quality 82–88) or SVG for crests. No PNG over 1 MB.
- [ ] Exact pixel size as specified, so the engine's placements stay correct.
- [ ] Transparency only where the table says so.
- [ ] Nothing in the floor safe zone of arena layers.
- [ ] Source, author and licence recorded in `LICENSING.md`.
- [ ] Run `node tools/gen-manifest.js`, then `node tools/test.js`. The test checks that every `present` file exists.
