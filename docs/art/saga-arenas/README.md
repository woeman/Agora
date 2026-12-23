# Saga Arenas III–V — Polish & Preview Notes

Polished GLB models, loaders, build sources, and live mid-fight review screenshots for the three desert Saga arenas (Maps III–V), wired as standalone previews without altering menus, Saga progression, combat, items, champions, or existing arenas.

## Summary

| Arena | Preview URL | Model | Before → After Size | Meshes (Before → After) | Textures |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Saga III · Buried Treasury** | `bestiary/modes/agora.html?mode=buried-treasury` | `bestiary/saga/buried-treasury.glb` | 6.21 MB → **5.04 MiB** (5.28 MB decimal) | 67 → **16** (15 runtime) | 33 WebP (`EXT_texture_webp`, `<= 2048 px`, Cycles Lightmap + AO + sharp CC0 PBR) |
| **Saga IV · Sun Court** | `bestiary/modes/agora.html?mode=sun-court` | `bestiary/saga/sun-court.glb` | 8.34 MB → **4.75 MiB** (4.98 MB) | 74 → **20** | 40 WebP (`EXT_texture_webp`) |
| **Saga V · Ishtar Gate** | `bestiary/modes/agora.html?mode=ishtar-gate` | `bestiary/saga/ishtar-gate.glb` | 7.30 MB → **7.56 MiB** (7.93 MB decimal) | 54 → **18** (17 runtime) | 42 WebP (`EXT_texture_webp`, `<= 2048 px`, Cycles Lightmap + AO) |

All three models preserve the exact 7×8 battle floor size and position (`X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238]`), use `KHR_mesh_quantization` + `EXT_texture_webp`, stay well under 25 meshes, and contain zero embedded real-time lights. Stage 1 of the realism overhaul upgrades **Ishtar Gate** (below) with 256-sample Cycles baked lighting & contact AO, CC0 photographic PBR scans, broken hand-worn geometry, and scoped AgX tone mapping while staying strictly under 8 MB (`7,782,988` bytes).

## Shared Material & Architectural Polish (All Three Arenas)
- **Pale worn limestone fighting floor (`ritual-stone`)**: Replaced the dark muddy brown floor with calm, sunlit pale worn desert limestone/sandstone featuring faint inlaid 7×8 square paving lines, warm recessed stone mortar seams, matte stone ORM (`roughness >= 0.89`, `metalness = 0`), and a soft uniform overhead light wash so dark red and black champions stand out clearly on a 390 px phone.
- **Grounded worn stone front steps**: Removed the floating plank steps (`front-approach__sandstone`, `reserve-ledge__ritual-stone`) and retracted the protruding black `foundation__basalt` slab; replaced them with broad, solid, hand-worn limestone steps and stepped cheek-walls descending cleanly into windblown desert sand.
- **Sculpted volumetric flames & lush pinnate date palms**: Replaced every flat white triangle flame (`flame`) with 3D sculpted multi-tongue warm golden-amber-to-crimson fire (with dedicated fire-gradient emissive texture), replaced thin flat palm strips (`palms__leaf`/`palms__moss`) with curved ringed trunks and arching 3D pinnate date-palm crowns, and removed all floating dark blocks.
- **Varied non-repeating brown brick (`earthen-brick`)**: Replaced short-tiling wall brick with a 16-course × 8-brick varied sun-baked Mesopotamian mudbrick PBR set combined with world-space macro vertex-colour weathering.

## Arena Changes

### Saga III · Buried Treasury — Textured Underground Drowned Royal Vault (`bestiary/js/saga/buried-treasury.js`)

Rebuilt from scratch as a **fully underground drowned royal vault** deep below the Drowned Shrine (zero desert, zero sky, zero dunes, zero outside) and textured across three render-and-inspect passes with sharp CC0 photographic materials, rich lamplit treasure hoards, mirror-reflective black floodwater, soft uneven ceiling-fissure light, and a luminous Tablet of Destinies:

- **Verified Limits & Runtime Stats**:
  - **File size**: `5,282,900` bytes (**5.28 MB** decimal / **5.04 MiB**, limit `< 8 MB`)
  - **Meshes**: `16` in GLB (`15` runtime meshes after removing the 1-triangle `__lightmap_carrier`, limit `<= 25`)
  - **Textures**: `33` embedded WebP textures (`<= 2048 px` max dimension, `0` non-WebP)
  - **Lights**: `0` embedded or new real-time lights (`totalSceneLights = 8`, identical to stock board lights)
  - **7×8 Battle Floor Bounds**: Exact `X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238]`
- **Materials & Architecture**:
  - **Sharp wet subterranean limestone (`vault-stone`) & carved reliefs (`carved-relief`)**: Crisp photographic dressed ashlar (`CC0 castle_brick_07 + sandstone_blocks_04 + sandstone_cracks`) with dark flood tide-lines, calcareous salt crust, wet roughness drop near water, and deeply incised Babylonian rosettes & stepped cuneiform registers across the shrine portal, pedestal, and pier pilasters. Frontmost ribs thinned/removed so nothing obscures the view.
  - **Unique `2048×2048` pale cold limestone 7×8 floor (`ritual-stone`)**: Distinct worn slab tones, hairline cracks, damp silt joints, and perimeter flood patina while staying clearly the brightest large surface so dark champions read effortlessly on 390 px phones.
  - **Collapsed wet bedrock corner (`bedrock`, `silt`)**: High-resolution stratified wet limestone bedrock (`CC0 rock_face + rock_wall_04`), fallen wet boulders, flood silt banks (`CC0 brown_mud_dry + sandy_gravel_02`), and thin hanging water drips.
  - **Lamplit royal treasury hoards (`dull-gold`, `tarnished-bronze`, `broken-pottery`)**: Irregular heaps of hammered dull old gold chalices, ingots, and sun-disks, verdigris-patinated bronze bowls/ewers/shields (`CC0 rusty_metal_02 + blue_plaster_weathered`), and broken wheel-thrown pottery jars (`CC0 clay_plaster`) half sunk in silt across both cracked side alcoves and flanking the shrine steps (never neat rows).
  - **Still, shallow black mirror water (`water`)**: Dark glassy channels around the board reflecting all eight flickering oil lamps, the golden Tablet of Destinies, and the upside-down fluted stone piers & sanctuary jambs, with subtle drip micro-ripples.
- **Three-Source Cycles Lighting (Metal GPU, 256 samples, Cold Blue-Grey vs. Warm Amber)**:
  1. **Soft, uneven cold ceiling-fissure shaft (+ volumetric dust & circular motes)** shining through protruding broken ceiling teeth onto the `7×8` floor with no hard theatre-spotlight circle, while upper vault ribs fade smoothly into hushed subterranean shadow.
  2. **Stronger Tablet of Destinies amber glow** (`emissiveIntensity = 8.4`, deep blue lapis with luminous gold writing + warm recessed shrine spill bathing the carved portal jambs and pedestal so the eye goes straight to it).
  3. **Eight small oil lamps** warming adjacent piers, carved reliefs, and spilled gold/bronze/pottery hoards with warm flame halos and shimmering vertical gold reflections in the black water.
  - `buried-treasury.js` sets subterranean cold fog (`0x060b12`), aligned ceiling-crack directional shadow, black reflective water shader, wet stone sheen, live metallic oil-lamp hoard glints, and `THREE.AgXToneMapping` scoped strictly inside `paint()`.

#### Buried Treasury Review Pictures (`docs/art/saga-arenas/realism/`)

- **Wide (`1280×800`)**: `realism/buried-treasury-wide.png` · Before/After: `realism/buried-treasury-compare-wide.png`
- **Phone (`390×844`)**: `realism/buried-treasury-390.png` · Before/After: `realism/buried-treasury-compare-390.png`
- **Detail Close-ups**: `realism/buried-treasury-closeup.png` (Tablet recess, carved reliefs & steps), `realism/buried-treasury-closeup-collapse.png` (wet bedrock collapse, boulders & drips), `realism/buried-treasury-closeup-alcoves.png` (cracked alcoves, gold/bronze/pottery hoard & black reflective water)
- **Previous Approved Grey-Box**: `realism/buried-treasury-greybox-*.png`

### Saga IV · Sun Court (`bestiary/js/saga/sun-court.js`)
- **Three genuinely different carved law stelae**: Replaced the repeated tablet with three distinct museum-style dark diorite carved reliefs packed in a 3-column `1536×1024` atlas with individual 3D heightfields—Left: Sippar Shamash Solar Disc, Law-Priests & Balance Scales; Center: Louvre Code of Hammurabi; Right: Ur-Nammu Libation & Enthroned Goddess Nisaba—each above unique dense vertical Old Babylonian cuneiform columns.
- **Loosened natural Mesopotamian lawmakers**: Expanded the robed, bearded lawmakers to 6 relaxed seated and standing poses with organic spine leans, torso twists, head tilts/nods, conversational grouping, scroll reading, deliberative gestures, and angled civic staves across both side galleries and the elevated rear Senate balcony.
- **Braziers, palms & clean central arch**: Sculpted 7-tongue volumetric fires with glowing ember beds in both bronze braziers, rebuilt all 11 canal-bank date palms with arching pinnate crowns, and removed the 6 floating stepped stones hanging inside the central sanctuary arch (`law-sanctuary__sandstone`).

### Saga V · Ishtar Gate — Stage 1 Realism Overhaul (`bestiary/js/saga/ishtar-gate.js`)

Rebuilt over six iterative render-and-inspect rounds to replace flat cartoon materials, oversized orange bricks, unshadowed surfaces, and repeating sand ripples with an ancient, heavy, sun-worn film-set / museum reconstruction:

- **Verified Limits & Runtime Stats**:
  - **File size**: `7,927,992` bytes (**7.93 MB** decimal / **7.56 MiB**, limit `< 8 MB`)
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
  - **Seamless late-afternoon desert sand & sky (`sand`, `sky`)**: Replaced the six overlapping sand sheets and periodic ripple ridges with a single continuous organic dune heightfield in honey-coloured sand with sinuous wind ripples and half-buried weathered desert stone clusters, banked flush against outer walls, gate flanks, front terrace wings/cheek-walls (eliminating side pits), palms, and ruins, paired with a warm golden horizon fading cleanly into clear late-afternoon blue sky and warmer golden sunlight on the gate.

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
| Poly Haven `rock_wall_04` (2k diff/nor/arm/disp) | CC0 1.0 | Weathered basalt plinths, tarnished ochre/bronze trim & wet vault bedrock | https://polyhaven.com/a/rock_wall_04 |
| Poly Haven `castle_brick_07` (2k diff/nor/arm/disp) | CC0 1.0 | Sharp wet dark dressed subterranean limestone masonry (Buried Treasury) | https://polyhaven.com/a/castle_brick_07 |
| Poly Haven `rock_face` (2k diff/nor/arm/disp) | CC0 1.0 | Stratified wet collapsed cave bedrock (Buried Treasury) | https://polyhaven.com/a/rock_face |
| Poly Haven `rusty_metal_02` (2k diff/nor/arm/disp) | CC0 1.0 | Tarnished bronze, verdigris, dull hammered gold & oil lamp bowls (Buried Treasury) | https://polyhaven.com/a/rusty_metal_02 |
| Self-authored (`treasury_textures.py` / `rebuild-buried-treasury.py`) | Project original | Procedural Mesopotamian carved relief rosettes & stepped registers, unique 2048 px cold limestone 7×8 floor, wheel-thrown pottery, and 256-sample Cycles vault lightmap & AO | `blender/saga-arenas/treasury_textures.py` |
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

# Stage 2 Buried Treasury Textured Drowned Royal Vault pipeline:
python3 blender/saga-arenas/treasury_textures.py <cc0_polyhaven_dir> /tmp/treasury-tex
blender --background --python blender/saga-arenas/rebuild-buried-treasury.py -- \
  <base-buried-treasury.blend> /tmp/treasury-build --tex-dir /tmp/treasury-tex --samples 256 --mode textured
python3 blender/saga-arenas/pack-treasury-realism.py \
  /tmp/treasury-build/buried-treasury-raw.glb \
  /tmp/treasury-build/treasury_lightmap.png \
  /tmp/treasury-build/treasury_ao.png \
  bestiary/saga/buried-treasury.glb

# Previous pack-arenas pipeline for Sun Court (Stage 2 pending approval):
python3 blender/saga-arenas/pack-arenas.py gen-art /tmp/saga-art
blender --background --python blender/saga-arenas/build-sun-court.py -- <04-sun-court-v01.glb> /tmp/sun-court-mid.glb /tmp/saga-art
python3 blender/saga-arenas/pack-arenas.py sun-court /tmp/sun-court-mid.glb bestiary/saga/sun-court.glb /tmp/saga-art
```
