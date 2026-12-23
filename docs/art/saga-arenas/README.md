# Saga Arenas III–V — Polish & Preview Notes

Polished GLB models, loaders, build sources, and live mid-fight review screenshots for the three desert Saga arenas (Maps III–V), wired as standalone previews without altering menus, Saga progression, combat, items, champions, or existing arenas.

## Summary

| Arena | Preview URL | Model | Before → After Size | Meshes (Before → After) | Textures |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Saga III · Buried Treasury** | `bestiary/modes/agora.html?mode=buried-treasury` | `bestiary/saga/buried-treasury.glb` | 6.21 MB → **5.04 MiB** (5.28 MB decimal) | 67 → **16** (15 runtime) | 33 WebP (`EXT_texture_webp`, `<= 2048 px`, Cycles Lightmap + AO + sharp CC0 PBR) |
| **Saga IV · Sun Court** | `bestiary/modes/agora.html?mode=sun-court` | `bestiary/saga/sun-court.glb` | 8.34 MB → **7.33 MiB** (7.69 MB decimal) | 74 → **23** (22 runtime) | 54 WebP (`EXT_texture_webp`, `<= 2048 px`, Cycles Lightmap + AO + CC0 PBR) |
| **Saga V · Ishtar Gate** | `bestiary/modes/agora.html?mode=ishtar-gate` | `bestiary/saga/ishtar-gate.glb` | 7.30 MB → **7.56 MiB** (7.93 MB decimal) | 54 → **18** (17 runtime) | 42 WebP (`EXT_texture_webp`, `<= 2048 px`, Cycles Lightmap + AO) |

All three models preserve the exact 7×8 battle floor size and position (`X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238]`), use `KHR_mesh_quantization` + `EXT_texture_webp`, stay under 8.00 MB decimal and `<= 25` meshes, and contain zero embedded or added real-time lights. All three arenas now feature 256-sample Blender Cycles baked lighting & contact AO, CC0 photographic PBR scans, hand-worn architectural geometry, and scoped `THREE.AgXToneMapping` without altering champions or any other arena.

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

### Saga IV · Sun Court — High-Noon Realism Overhaul (`bestiary/js/saga/sun-court.js`)

Rebuilt over five iterative render-and-inspect rounds to bring Hammurabi's Senate up to the same photographic film-set / museum reconstruction standard under blazing high-noon light:

- **Verified Limits & Runtime Stats**:
  - **File size**: `7,686,908` bytes (**7.69 MB** decimal / **7.33 MiB**, limit `< 8 MB`)
  - **Meshes**: `23` in GLB (`22` runtime meshes after removing the 1-triangle `__lightmap_carrier`, limit `<= 25`)
  - **Textures**: `54` embedded WebP textures (`<= 2048 px` max dimension, `0` non-WebP images)
  - **Lights**: `0` embedded or new real-time lights (`totalSceneLights = 8`, identical to stock board lights)
  - **7×8 Battle Floor Bounds**: Exact `X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238]`
- **High-Noon Lighting & Deep Gallery Shade (Blender Cycles Metal GPU, 256 samples)**:
  - Baked a non-overlapping `2048×2048` `UVMap_Light` (`TEXCOORD_1`) colored diffuse lightmap (`DIRECT + INDIRECT`, `256` samples, OpenImageDenoise) and `2048×2048` contact ambient occlusion pass (`256` samples) under a steep hard white high-noon sun (`(-5.4, 18.5, 5.6)`) and clear midday azure sky dome.
  - Deep, cool blue-tinted shade beneath both sagging gallery awnings contrasts cleanly against the blazing sunlit pale limestone court floor; backlit cloth translucency (`!gl_FrontFacing`) warms the undersides of the woven linen canopies without washing out the gallery shadows.
  - Applied `THREE.AgXToneMapping` strictly inside `sun-court.js` `paint()` (restored in `finally`), expanding `board.C.far = 165` only while active and restoring it in `dispose()`.
- **Materials, Architecture & Sculpted Figures**:
  - **Fine 1/3-size sun-dried mudbrick (`earthen-brick`) & weathered sandstone (`sandstone`)**: Rescaled mudbrick to dull tan/grey-brown/muted-rose courses with chipped mortar, peeling lime plaster patches, ground dampness, and chipped upper battlements (zero cartoon orange); stripped distant floating village blocks; added chamfered sandstone cornerstones on all four court curb corners.
  - **Unique `2048×2048` 7×8 pale limestone floor (`ritual-stone`)**: Individual slab tones, hairline cracks, sand-filled seams, and crisp Cycles contact AO beneath the dais steps and curb while staying bright enough for dark champions to pop cleanly on 390 px phones.
  - **Three unique carved diorite law stelae (`law-relief`), monolithic diorite throne (`basalt`) & hammered bronze braziers (`aged-gold`)**: Preserved all three unique 3D-relief black-diorite law stelae (Sippar Shamash Solar Disc, Louvre Code of Hammurabi, Ur-Nammu Libation), re-textured the royal throne in smooth hand-chiseled dark Babylonian diorite matching the stelae, rebuilt both ceremonial fluted bronze brazier bowls with guaranteed outward normals, and paired them with warm baked terracotta & golden beeswax seals on cream parchment scrolls.
  - **Naturally proportioned sculpted Mesopotamian lawmakers & sagging woven awnings (`cloth-crimson`, `cloth-indigo`, `cloth-cream`, `skin`, `hair`)**: Replaced all 36 toy-like figures with 7.5-head natural-proportion senators wearing continuous water-tight pleated tunics with sculpted diagonal Babylonian wool shawl ridges, seamless draped bell sleeves, sculpted anatomical brows/eye sockets/noses, organic curled beards, and varied Babylonian headwear in muted mineral dyes (sun-faded madder rust, dusty slate-indigo, unbleached raw flax) derived from CC0 `rough_linen`. Replaced the rigid awning blocks with multi-bay sagging catenary woven linen canopies and scalloped border valances supported on grounded bronze columns.
  - **Oasis canal palms, sunlit desert sand & high-noon sky (`palm-bark`, `leaf`, `sand`, `water`, `sky`)**: Framed both banks of the tapering Euphrates irrigation canal with 11 two-sided dusty-olive date palms (`palm_bark` + dry brown lower fronds) and dark damp river-silt banks so the canal blends naturally into wind-rippled sunlit dunes scattered with weathered sandstone rocks beneath a clear azure high-noon sky.

#### Sun Court Review Pictures (`docs/art/saga-arenas/realism/`)

Captured live in-game during combat after five polish rounds:
- **Wide (`1280×800`)**: `realism/sun-court-wide.png` · Before/After: `realism/sun-court-compare-wide.png`
- **Phone (`390×844`)**: `realism/sun-court-390.png` · Before/After: `realism/sun-court-compare-390.png`
- **Stelae, Throne & Braziers Close-up (`1280×800`)**: `realism/sun-court-closeup.png` · Before/After: `realism/sun-court-compare-closeup.png`
- **Gallery Detail Close-ups**: `realism/sun-court-closeup-lawmakers.png` (left crimson sagging awning, draped lawmakers & lanterns), `realism/sun-court-closeup-palms-awning.png` (right flax awning, Lamassu guardian & canal date palms)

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

#### Texture Sources (All Three Arenas — 100% CC0 Public Domain & Self-Authored)

All photographic surface detail across Ishtar Gate, Buried Treasury, and Sun Court is derived strictly from **CC0 1.0 Universal (Public Domain)** PBR scans from [Poly Haven](https://polyhaven.com/textures) combined with self-authored procedural/composited Babylonian masonry, glaze, woven linen, relief, foliage, and floor maps:

| Source / Asset | License | Role Across Arenas | Reference URL |
| :--- | :--- | :--- | :--- |
| Poly Haven `brick_wall_006` (2k diff/nor/arm/disp) | CC0 1.0 | Mudbrick surface micro-grain & weathering (Ishtar Gate, Sun Court) | https://polyhaven.com/a/brick_wall_006 |
| Poly Haven `clay_plaster` (2k diff/nor/arm/disp) | CC0 1.0 | Sun-dried adobe clay grain, glaze-chip clay, broken pottery, terracotta & skin micro-grain | https://polyhaven.com/a/clay_plaster |
| Poly Haven `damaged_plaster` (2k diff/nor/arm/disp) | CC0 1.0 | Peeling ancient lime/mud plaster patches on mudbrick walls (Ishtar Gate, Sun Court) | https://polyhaven.com/a/damaged_plaster |
| Poly Haven `blue_plaster_weathered` (2k diff/nor/arm/disp) | CC0 1.0 | Mineral patina & weathering on glazed lapis brick, verdigris & trim | https://polyhaven.com/a/blue_plaster_weathered |
| Poly Haven `sandstone_cracks` (2k diff/nor/arm/disp) | CC0 1.0 | Hairline stone cracks, 7×8 floor slabs, carved diorite throne & wet limestone detail | https://polyhaven.com/a/sandstone_cracks |
| Poly Haven `sandstone_blocks_04` (2k diff/nor/arm/disp) | CC0 1.0 | Dressed weathered sandstone blocks, borders, steps & cheek-walls | https://polyhaven.com/a/sandstone_blocks_04 |
| Poly Haven `old_sandstone_02` (2k diff/nor/arm/disp) | CC0 1.0 | Single-stone carved limestone surface on Lamassu guardian statues & desk seals | https://polyhaven.com/a/old_sandstone_02 |
| Poly Haven `dense_sand` (2k diff/nor/arm/disp) | CC0 1.0 | Fine windblown desert sand & floor joint sand (Ishtar Gate, Sun Court) | https://polyhaven.com/a/dense_sand |
| Poly Haven `sandy_gravel_02` (2k diff/nor/arm/disp) | CC0 1.0 | Wind-sorted desert grit, sand breakup & vault silt | https://polyhaven.com/a/sandy_gravel_02 |
| Poly Haven `palm_bark` (2k diff/nor/arm/disp) | CC0 1.0 | Ringed fibrous date-palm trunk bark & coarse beard/hair fiber normal | https://polyhaven.com/a/palm_bark |
| Poly Haven `brown_mud_dry` (2k diff/nor/arm/disp) | CC0 1.0 | Grounded mudbrick rubble & flood silt banks | https://polyhaven.com/a/brown_mud_dry |
| Poly Haven `rock_wall_04` (2k diff/nor/arm/disp) | CC0 1.0 | Weathered basalt plinths, tarnished bronze trim & wet vault bedrock | https://polyhaven.com/a/rock_wall_04 |
| Poly Haven `castle_brick_07` (2k diff/nor/arm/disp) | CC0 1.0 | Sharp wet dark dressed subterranean limestone masonry (Buried Treasury) | https://polyhaven.com/a/castle_brick_07 |
| Poly Haven `rock_face` (2k diff/nor/arm/disp) | CC0 1.0 | Stratified wet collapsed cave bedrock (Buried Treasury) | https://polyhaven.com/a/rock_face |
| Poly Haven `rusty_metal_02` (2k diff/nor/arm/disp) | CC0 1.0 | Tarnished bronze, verdigris, dull hammered gold & oil lamp bowls (Buried Treasury) | https://polyhaven.com/a/rusty_metal_02 |
| Poly Haven `rough_linen` (2k diff/nor/arm/disp) | CC0 1.0 | Hand-loomed woven linen awnings, valances, parchment & muted mineral-dyed lawmaker robes (Sun Court) | https://polyhaven.com/a/rough_linen |
| Self-authored (`treasury_textures.py` / `rebuild-buried-treasury.py`) | Project original | Procedural Mesopotamian carved relief rosettes & stepped registers, unique 2048 px cold limestone 7×8 floor, wheel-thrown pottery, and 256-sample Cycles vault lightmap & AO | `blender/saga-arenas/treasury_textures.py` |
| Self-authored (`suncourt_textures.py` / `rebuild-sun-court.py`) | Project original | Procedural woven linen border valances, muted mineral dye grading, monolithic dark diorite throne, warm terracotta/beeswax seals, sculpted Babylonian lawmakers, and 256-sample high-noon Cycles lightmap & AO | `blender/saga-arenas/suncourt_textures.py` |
| Self-authored (`realism_textures.py` / `rebuild-ishtar-gate.py`) | Project original | Procedural Babylonian mudbrick courses, crazed glazed lapis bricks & clay chips, 2048 px unique 7×8 floor slab layout, dual-band olive/dry-brown date-palm fronds, raised glazed-brick relief re-grading, and 256-sample Cycles lightmap & AO | `blender/saga-arenas/realism_textures.py` |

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

# Stage 2 Sun Court High-Noon Realism pipeline:
python3 blender/saga-arenas/suncourt_textures.py <cc0_polyhaven_dir> /tmp/suncourt-tex
blender --background --python blender/saga-arenas/rebuild-sun-court.py -- \
  <base-sun-court.blend> /tmp/suncourt-tex /tmp/suncourt-build --samples 256
python3 blender/saga-arenas/pack-suncourt-realism.py \
  /tmp/suncourt-build/sun-court-raw.glb \
  /tmp/suncourt-build/suncourt_lightmap.png \
  /tmp/suncourt-build/suncourt_ao.png \
  bestiary/saga/sun-court.glb
```
