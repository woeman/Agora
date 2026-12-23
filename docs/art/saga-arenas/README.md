# Saga Arenas III–V — Polish & Preview Notes

Polished GLB models, loaders, build sources, and live mid-fight review screenshots for the three desert Saga arenas (Maps III–V), wired as standalone previews without altering menus, Saga progression, combat, items, champions, or existing arenas.

## Summary

| Arena | Preview URL | Model | Before → After Size | Meshes (Before → After) | Textures |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Saga III · Buried Treasury** | `bestiary/modes/agora.html?mode=buried-treasury` | `bestiary/saga/buried-treasury.glb` | 6.21 MB → **2.62 MiB** (2.75 MB decimal, grey-box + Cycles lighting) | 67 → **13** (12 runtime) | 6 WebP (`EXT_texture_webp`, `<= 2048 px`, Cycles Lightmap + AO + Tablet) |
| **Saga IV · Sun Court** | `bestiary/modes/agora.html?mode=sun-court` | `bestiary/saga/sun-court.glb` | 8.34 MB → **4.75 MiB** (4.98 MB) | 74 → **20** | 40 WebP (`EXT_texture_webp`) |
| **Saga V · Ishtar Gate** | `bestiary/modes/agora.html?mode=ishtar-gate` | `bestiary/saga/ishtar-gate.glb` | 7.30 MB → **7.42 MiB** (7.78 MB decimal) | 54 → **18** (17 runtime) | 42 WebP (`EXT_texture_webp`, `<= 2048 px`, Cycles Lightmap + AO) |

All three models preserve the exact 7×8 battle floor size and position (`X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238]`), use `KHR_mesh_quantization` + `EXT_texture_webp`, stay well under 25 meshes, and contain zero embedded real-time lights. Stage 1 of the realism overhaul upgrades **Ishtar Gate** (below) with 256-sample Cycles baked lighting & contact AO, CC0 photographic PBR scans, broken hand-worn geometry, and scoped AgX tone mapping while staying strictly under 8 MB (`7,782,988` bytes).

## Shared Material & Architectural Polish (All Three Arenas)
- **Pale worn limestone fighting floor (`ritual-stone`)**: Replaced the dark muddy brown floor with calm, sunlit pale worn desert limestone/sandstone featuring faint inlaid 7×8 square paving lines, warm recessed stone mortar seams, matte stone ORM (`roughness >= 0.89`, `metalness = 0`), and a soft uniform overhead light wash so dark red and black champions stand out clearly on a 390 px phone.
- **Grounded worn stone front steps**: Removed the floating plank steps (`front-approach__sandstone`, `reserve-ledge__ritual-stone`) and retracted the protruding black `foundation__basalt` slab; replaced them with broad, solid, hand-worn limestone steps and stepped cheek-walls descending cleanly into windblown desert sand.
- **Sculpted volumetric flames & lush pinnate date palms**: Replaced every flat white triangle flame (`flame`) with 3D sculpted multi-tongue warm golden-amber-to-crimson fire (with dedicated fire-gradient emissive texture), replaced thin flat palm strips (`palms__leaf`/`palms__moss`) with curved ringed trunks and arching 3D pinnate date-palm crowns, and removed all floating dark blocks.
- **Varied non-repeating brown brick (`earthen-brick`)**: Replaced short-tiling wall brick with a 16-course × 8-brick varied sun-baked Mesopotamian mudbrick PBR set combined with world-space macro vertex-colour weathering.

## Arena Changes

### Saga III · Buried Treasury — Stage 2 Grey-Box + Cycles Lighting Pass (`bestiary/js/saga/buried-treasury.js`)

Rebuilt from scratch as a **fully underground drowned royal vault** deep below the Drowned Shrine (zero desert, zero sky, zero dunes, zero outside), currently in its **untextured grey-box + 256-sample Cycles lighting pass** awaiting sign-off before PBR texturing:

- **Verified Limits & Runtime Stats**:
  - **File size**: `2,750,192` bytes (**2.75 MB** decimal / **2.62 MiB**, limit `< 8 MB`)
  - **Meshes**: `13` in GLB (`12` runtime meshes after removing the 1-triangle `__lightmap_carrier`, limit `<= 25`)
  - **Textures**: `6` embedded WebP textures (`<= 2048 px` max dimension: Cycles 256-sample lightmap, Cycles contact AO, and the 4 preserved incised lapis/gold Tablet of Destinies maps; `0` non-WebP)
  - **Lights**: `0` embedded or new real-time lights (`totalSceneLights = 8`, identical to stock board lights)
  - **7×8 Battle Floor Bounds**: Exact `X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238]`
- **Underground Architecture (Grey-Box Massing)**:
  - Massive stepped piers with submerged flood-line plinths, recessed carved pilaster/relief niches, heavy corbelled side arches, and soaring pointed vault ribs disappearing into subterranean darkness overhead while leaving the front completely open for `390×844` phone readability.
  - One dramatic **collapsed corner** on the right bay exposing rough stratified subterranean bedrock, sheared vault ribs, fallen monoliths, angular rubble, flood silt banks, and thin hanging water drips.
  - Cracked-open sealed treasury alcoves along both sides with fractured leaning stone seal slabs and irregular piles of broken jars, bowls, ingots, cylinder seals, and plaques half sunk in silt and shadow (no neat rows of chests).
  - Six broad worn steps ascending behind the board into a deep 3-tier corbelled dark stone recess housing the **Tablet of Destinies** (deep blue lapis with gold light strictly inside the cut cuneiform writing).
  - Recessed flood channels wrapping the board with **shallow black mirror-like water** reflecting the six oil lamps, the Tablet glow, and subtle cool sheen from the overhead crack.
- **Three-Source Cycles Lighting (Metal GPU, 256 samples, Cold Blue-Grey vs. Warm Amber)**:
  1. **Narrow cold pale ceiling-crack shaft (+ volumetric beam & soft circular dust motes)** slashing diagonally onto the middle of the `7×8` board so the fighting floor is clearly the brightest large surface for dark red and black champions, while hushed cold blue-slate bounce keeps carved wall masonry faintly legible (never plain flat black).
  2. **The Tablet of Destinies' warm amber glow** contained inside the dark rear recess and spilling gently down the upper worn steps.
  3. **Six small oil lamps** casting intimate warm amber halos on adjacent piers/alcoves and shimmering warm reflection trails across the shallow black floodwater below.
  - `buried-treasury.js` updates subterranean cold slate fog/background (`0x060b12`), aligned cold crack `sun`, exposure, black lamp-reflecting water shader, volumetric dust shaft, and `THREE.AgXToneMapping` scoped strictly inside `paint()`.

#### Stage 2 Grey-Box Review Pictures (`docs/art/saga-arenas/realism/`)

- **Wide (`1280×800`)**: `realism/buried-treasury-greybox-wide.png` · Before/After: `realism/buried-treasury-greybox-compare-wide.png`
- **Phone (`390×844`)**: `realism/buried-treasury-greybox-390.png` · Before/After: `realism/buried-treasury-greybox-compare-390.png`
- **Detail Close-ups**: `realism/buried-treasury-greybox-closeup.png` (Tablet recess & steps), `realism/buried-treasury-greybox-closeup-collapse.png` (collapsed bedrock corner & drips), `realism/buried-treasury-greybox-closeup-alcoves.png` (cracked alcoves & half-sunk treasure piles)

### Saga IV · Sun Court (`bestiary/js/saga/sun-court.js`)
- **Three genuinely different carved law stelae**: Replaced the repeated tablet with three distinct museum-style dark diorite carved reliefs packed in a 3-column `1536×1024` atlas with individual 3D heightfields—Left: Sippar Shamash Solar Disc, Law-Priests & Balance Scales; Center: Louvre Code of Hammurabi; Right: Ur-Nammu Libation & Enthroned Goddess Nisaba—each above unique dense vertical Old Babylonian cuneiform columns.
- **Loosened natural Mesopotamian lawmakers**: Expanded the robed, bearded lawmakers to 6 relaxed seated and standing poses with organic spine leans, torso twists, head tilts/nods, conversational grouping, scroll reading, deliberative gestures, and angled civic staves across both side galleries and the elevated rear Senate balcony.
- **Braziers, palms & clean central arch**: Sculpted 7-tongue volumetric fires with glowing ember beds in both bronze braziers, rebuilt all 11 canal-bank date palms with arching pinnate crowns, and removed the 6 floating stepped stones hanging inside the central sanctuary arch (`law-sanctuary__sandstone`).

### Saga V · Ishtar Gate — Stage 1 Realism Overhaul (`bestiary/js/saga/ishtar-gate.js`)

Rebuilt over six iterative render-and-inspect rounds to replace flat cartoon materials, oversized orange bricks, unshadowed surfaces, and repeating sand ripples with an ancient, heavy, sun-worn film-set / museum reconstruction:

- **Verified Limits & Runtime Stats**:
  - **File size**: `7,782,988` bytes (**7.78 MB** decimal / **7.42 MiB**, limit `< 8 MB`)
  - **Meshes**: `18` in GLB (`17` runtime meshes after removing the 1-triangle `__lightmap_carrier`, limit `<= 25`)
  - **Textures**: `42` embedded WebP textures (`<= 2048 px` max dimension, `0` non-WebP images)
  - **Lights**: `0` embedded or new real-time lights (`totalSceneLights = 8`, identical to stock board lights)
  - **7×8 Battle Floor Bounds**: Exact `X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238]`
- **Lighting & Shadows (Blender Cycles Metal GPU, 256 samples)**:
  - Baked a non-overlapping `2048×2048` `UVMap_Light` (`TEXCOORD_1`) colored diffuse lightmap (`DIRECT + INDIRECT`, `256` samples, OpenImageDenoise) and `2048×2048` contact ambient occlusion pass (`256` samples) under one low warm afternoon sun (`(-15, 9.2, 8.2)`) and cool blue desert sky dome.
  - Embedded both maps as WebP inside `bestiary/saga/ishtar-gate.glb` and loaded them in `ishtar-gate.js` as `lightMap` + `aoMap` on `uv1`, with shader masking so real-time champion lights never wash out baked arch, wall-base, ledge, or behind-statue shadows while live champion shadows still ground cleanly on `ritual-stone`.
  - Applied `THREE.AgXToneMapping` strictly inside `ishtar-gate.js` `paint()` (restored in `finally`), desaturating highlights naturally without altering champions or any other arena.
- **Materials & Geometry**:
  - **Sun-dried mudbrick (`earthen-brick`)**: Rescaled to ~1/3 previous brick size (`24×10` courses) with non-stretched triplanar UVs, dull sun-dried tan/grey-brown/rose variation, chipped edges, crumbled corners, peeling patches of old lime plaster, ground damp/sand stains, chipped wall tops, uneven courses, missing bricks, and grounded 3D wall-base rubble (`ishtar__rubble`).
  - **Glazed lapis blue & raised reliefs (`cobalt-brick`, `gate-relief`, `lapis`)**: Deep uneven lapis brick-by-brick, hairline ceramic crazing, chipped brick corners revealing matte buff terracotta clay underneath, soft ceramic satin sheen (zero metalness), and raised glazed-brick Aurochs bulls and Mušḫuššu dragons in warm cream and ochre.
  - **Unique 7×8 limestone floor (`ritual-stone`)**: Dedicated unique `2048×2048` slab texture giving every tile its own pale warm-limestone tone, worn bevels, hairline cracks, sand-filled joints, and faint age stains while preserving clear silhouette contrast for dark champions on 390 px phones.
  - **Worn front steps & borders (`sandstone`)**: Replaced blocky front steps and flat upper landing with individual beveled, hand-worn stone blocks, rounded edges, intact court curb stones, and windblown sand drifted into inner corners.
  - **Date palms (`palm-bark`, `leaf`)**: Rebuilt all 3 palms with curved ringed trunks (`palm_bark`), slender hanging dusty-olive fronds lit from both sides (translucency shader eliminating pitch-black undersides), and a lower skirt of dry brown dead fronds.
  - **Guardian Lamassu statues (`guardian-stone`)**: Single carved weathered limestone material with curvature-driven crevice shadowing in beards/wings and subtle sun-wear along high points.
  - **Seamless desert sand & atmospheric sky (`sand`, `sky`)**: Replaced the six overlapping sand sheets and periodic ripple ridges with a single continuous organic non-repeating dune heightfield banked against outer walls, gate flanks, palms, and ruins, paired with dual-scale world-space anti-tiling and a warm hazy horizon fading into pale desert sky blue-grey so distant Babylon and the Etemenanki ziggurat recede naturally.

#### Stage 1 Realism Review Pictures (`docs/art/saga-arenas/realism/`)

Captured live in-game during combat after six polish rounds:
- **Wide (`1280×800`)**: `realism/ishtar-gate-wide.png` · Before/After: `realism/ishtar-gate-compare-wide.png`
- **Phone (`390×844`)**: `realism/ishtar-gate-390.png` · Before/After: `realism/ishtar-gate-compare-390.png`
- **Arch & Relief Close-up (`1280×800`)**: `realism/ishtar-gate-closeup.png` · Before/After: `realism/ishtar-gate-compare-closeup.png`
- **Additional Detail Close-ups**: `realism/ishtar-gate-closeup-statue-brick.png`, `realism/ishtar-gate-closeup-steps-floor.png`, `realism/ishtar-gate-closeup-palms.png`

#### Stage 1 Texture Sources (100% CC0 Public Domain & Self-Authored)

All photographic surface detail is derived strictly from **CC0 1.0 Universal (Public Domain)** PBR scans from [Poly Haven](https://polyhaven.com/textures) combined with self-authored procedural/composited Babylonian masonry, glaze, relief, foliage, and floor maps generated by `blender/saga-arenas/realism_textures.py`:

| Source / Asset | License | Role in Ishtar Gate | Reference URL |
| :--- | :--- | :--- | :--- |
| Poly Haven `brick_wall_006` (2k diff/nor/arm/disp) | CC0 1.0 | Mudbrick surface micro-grain & weathering | https://polyhaven.com/a/brick_wall_006 |
| Poly Haven `clay_plaster` (2k diff/nor/arm/disp) | CC0 1.0 | Sun-dried adobe clay grain, exposed clay under glaze chips, rubble | https://polyhaven.com/a/clay_plaster |
| Poly Haven `damaged_plaster` (2k diff/nor/arm/disp) | CC0 1.0 | Peeling ancient lime/mud plaster patches on mudbrick walls | https://polyhaven.com/a/damaged_plaster |
| Poly Haven `blue_plaster_weathered` (2k diff/nor/arm/disp) | CC0 1.0 | Mineral patina & weathering on glazed lapis brick & trim | https://polyhaven.com/a/blue_plaster_weathered |
| Poly Haven `sandstone_cracks` (2k diff/nor/arm/disp) | CC0 1.0 | Hairline stone cracks & grain on 7×8 floor slabs and worn steps | https://polyhaven.com/a/sandstone_cracks |
| Poly Haven `sandstone_blocks_04` (2k diff/nor/arm/disp) | CC0 1.0 | Dressed weathered sandstone blocks, borders, steps & cheek-walls | https://polyhaven.com/a/sandstone_blocks_04 |
| Poly Haven `old_sandstone_02` (2k diff/nor/arm/disp) | CC0 1.0 | Single-stone carved limestone surface on Lamassu guardian statues | https://polyhaven.com/a/old_sandstone_02 |
| Poly Haven `dense_sand` (2k diff/nor/arm/disp) | CC0 1.0 | Fine windblown desert sand & floor joint sand | https://polyhaven.com/a/dense_sand |
| Poly Haven `sandy_gravel_02` (2k diff/nor/arm/disp) | CC0 1.0 | Wind-sorted desert grit & non-repeating sand grain breakup | https://polyhaven.com/a/sandy_gravel_02 |
| Poly Haven `palm_bark` (2k diff/nor/arm/disp) | CC0 1.0 | Ringed fibrous date-palm trunk bark | https://polyhaven.com/a/palm_bark |
| Poly Haven `brown_mud_dry` (2k diff/nor/arm/disp) | CC0 1.0 | Grounded mudbrick & earth rubble chunks | https://polyhaven.com/a/brown_mud_dry |
| Poly Haven `rock_wall_04` (2k diff/nor/arm/disp) | CC0 1.0 | Weathered basalt plinths & tarnished ochre/bronze trim micro-grain | https://polyhaven.com/a/rock_wall_04 |
| Self-authored (`realism_textures.py`) | Project original | Procedural Babylonian mudbrick courses, crazed glazed lapis bricks & clay chips, 2048 px unique 7×8 floor slab layout, dual-band olive/dry-brown date-palm fronds, and raised glazed-brick relief re-grading (over existing in-repo `gate-relief` sculpt atlas) | `blender/saga-arenas/realism_textures.py` |
| Self-authored Cycles bakes (`rebuild-ishtar-gate.py`) | Project original | 2048×2048 256-sample Cycles colored diffuse lightmap (`ishtar_lightmap`) & contact AO (`ishtar_ao`) | `blender/saga-arenas/rebuild-ishtar-gate.py` |

## Review Pictures (`docs/art/saga-arenas/`)

All 390 px phone shots and wide shots were captured live in-game at `390×844` and `1280×800` during real combat:
- **Ishtar Gate**: `ishtar-gate-390.png` (390×844), `ishtar-gate-wide.png` (1280×800), `ishtar-gate-closeup.png` (1280×800)
- **Sun Court**: `sun-court-390.png` (390×844), `sun-court-wide.png` (1280×800), `sun-court-closeup.png` (1280×800)
- **Buried Treasury**: `buried-treasury-390.png` (390×844), `buried-treasury-wide.png` (1280×800), `buried-treasury-closeup.png` (1280×800)

## Sources & Rebuilding (`blender/saga-arenas/`)

- Editable Blender scene files (with packed textures): `buried-treasury.blend`, `sun-court.blend`, `ishtar-gate.blend`
- Reproducible build & WebP-packing scripts:

```bash
# Stage 1 Ishtar Gate Realism pipeline (synthesizes CC0+procedural PBR maps, rebuilds geometry,
# bakes 256-sample Cycles Metal lightmap + AO, and packs WebP GLB verifying < 8 MB / <= 25 meshes / <= 2048 px):
python3 blender/saga-arenas/realism_textures.py <cc0_polyhaven_dir> <existing_relief_tex_dir> /tmp/ishtar-tex
blender --background --python blender/saga-arenas/rebuild-ishtar-gate.py -- \
  <base-ishtar-gate.blend> /tmp/ishtar-tex /tmp/ishtar-build --samples 256
python3 blender/saga-arenas/pack-ishtar-realism.py \
  /tmp/ishtar-build/ishtar-gate-raw.glb \
  /tmp/ishtar-build/ishtar_lightmap.png \
  /tmp/ishtar-build/ishtar_ao.png \
  bestiary/saga/ishtar-gate.glb

# Stage 2 Buried Treasury Grey-Box + Cycles Lighting pipeline (underground drowned royal vault):
blender --background --python blender/saga-arenas/rebuild-buried-treasury.py -- \
  <base-buried-treasury.blend> /tmp/treasury-gb --samples 256 --mode greybox
python3 blender/saga-arenas/pack-treasury-realism.py \
  /tmp/treasury-gb/buried-treasury-raw.glb \
  /tmp/treasury-gb/treasury_lightmap.png \
  /tmp/treasury-gb/treasury_ao.png \
  bestiary/saga/buried-treasury.glb

# Previous pack-arenas pipeline for Sun Court (Stage 2 pending approval):
python3 blender/saga-arenas/pack-arenas.py gen-art /tmp/saga-art
blender --background --python blender/saga-arenas/build-sun-court.py -- <04-sun-court-v01.glb> /tmp/sun-court-mid.glb /tmp/saga-art
python3 blender/saga-arenas/pack-arenas.py sun-court /tmp/sun-court-mid.glb bestiary/saga/sun-court.glb /tmp/saga-art
```
