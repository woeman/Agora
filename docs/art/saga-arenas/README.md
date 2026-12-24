# Saga Arenas III–V — Polish & Preview Notes

> **Superseded (25 Dec 2026).** Will asked for a full realistic refinement, so these models are being replaced by film sets: see [blender/saga-film](../../../blender/saga-film/README.md). This page describes the earlier models, kept in Git history.

Polished GLB models, loaders, build sources, and live mid-fight review screenshots for the three desert Saga arenas (Maps III–V), wired as standalone previews without altering menus, Saga progression, combat, items, champions, or existing arenas.

## Summary

| Arena | Preview URL | Model | Before → After Size | Meshes (Before → After) | Textures |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Saga III · Buried Treasury** | `bestiary/modes/agora.html?mode=buried-treasury` | `bestiary/saga/buried-treasury.glb` | 6.21 MB → **4.11 MiB** (4.31 MB) | 67 → **13** | 32 WebP (`EXT_texture_webp`) |
| **Saga IV · Sun Court** | `bestiary/modes/agora.html?mode=sun-court` | `bestiary/saga/sun-court.glb` | 8.34 MB → **4.75 MiB** (4.98 MB) | 74 → **20** | 40 WebP (`EXT_texture_webp`) |
| **Saga V · Ishtar Gate** | `bestiary/modes/agora.html?mode=ishtar-gate` | `bestiary/saga/ishtar-gate.glb` | 7.30 MB → **4.44 MiB** (4.65 MB) | 54 → **14** | 31 WebP (`EXT_texture_webp`) |

All three models preserve the exact 7×8 battle floor size and position (`X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238]`), stay strictly under 5,000,000 bytes, use `KHR_mesh_quantization` + `EXT_texture_webp`, merge geometry strictly 1 mesh per material, contain zero embedded lights, and use `sanctuary.js`-style baked vertex `lampTint`, single-pass ripple water, and grounded shadows on `ritual-stone`.

## Shared Material & Architectural Polish (All Three Arenas)
- **Pale worn limestone fighting floor (`ritual-stone`)**: Replaced the dark muddy brown floor with calm, sunlit pale worn desert limestone/sandstone featuring faint inlaid 7×8 square paving lines, warm recessed stone mortar seams, matte stone ORM (`roughness >= 0.89`, `metalness = 0`), and a soft uniform overhead light wash so dark red and black champions stand out clearly on a 390 px phone.
- **Grounded worn stone front steps**: Removed the floating plank steps (`front-approach__sandstone`, `reserve-ledge__ritual-stone`) and retracted the protruding black `foundation__basalt` slab; replaced them with broad, solid, hand-worn limestone steps and stepped cheek-walls descending cleanly into windblown desert sand.
- **Sculpted volumetric flames & lush pinnate date palms**: Replaced every flat white triangle flame (`flame`) with 3D sculpted multi-tongue warm golden-amber-to-crimson fire (with dedicated fire-gradient emissive texture), replaced thin flat palm strips (`palms__leaf`/`palms__moss`) with curved ringed trunks and arching 3D pinnate date-palm crowns, and removed all floating dark blocks.
- **Varied non-repeating brown brick (`earthen-brick`)**: Replaced short-tiling wall brick with a 16-course × 8-brick varied sun-baked Mesopotamian mudbrick PBR set combined with world-space macro vertex-colour weathering.

## Arena Changes

### Saga III · Buried Treasury (`bestiary/js/saga/buried-treasury.js`)
- **Half-buried vaulted chamber with pouring sand & darkness behind**: Removed all floating roof slabs, hovering lintels, and the 6 floating diagonal stones inside the rear doorway arch (`rear-sanctuary__sandstone`); built a grounded, curved Mesopotamian mudbrick barrel-vault roof shell with arched stone ribs, overlying desert dunes pressing down across the roof, dramatic cascading sand cones pouring through the broken eastern vault breach, and a light-sealed pitch-dark inner vault behind the Tablet of Destinies.
- **Tablet of Destinies & royal treasure**: Kept the incised-lapis cuneiform Tablet of Destinies (with soft warm gold glow strictly inside the carved wedges) and grounded Mesopotamian royal treasure hoards across the dais, plinths, western vault alcoves, and eastern sand breach.

### Saga IV · Sun Court (`bestiary/js/saga/sun-court.js`)
- **Three genuinely different carved law stelae**: Replaced the repeated tablet with three distinct museum-style dark diorite carved reliefs packed in a 3-column `1536×1024` atlas with individual 3D heightfields—Left: Sippar Shamash Solar Disc, Law-Priests & Balance Scales; Center: Louvre Code of Hammurabi; Right: Ur-Nammu Libation & Enthroned Goddess Nisaba—each above unique dense vertical Old Babylonian cuneiform columns.
- **Loosened natural Mesopotamian lawmakers**: Expanded the robed, bearded lawmakers to 6 relaxed seated and standing poses with organic spine leans, torso twists, head tilts/nods, conversational grouping, scroll reading, deliberative gestures, and angled civic staves across both side galleries and the elevated rear Senate balcony.
- **Braziers, palms & clean central arch**: Sculpted 7-tongue volumetric fires with glowing ember beds in both bronze braziers, rebuilt all 11 canal-bank date palms with arching pinnate crowns, and removed the 6 floating stepped stones hanging inside the central sanctuary arch (`law-sanctuary__sandstone`).

### Saga V · Ishtar Gate (`bestiary/js/saga/ishtar-gate.js`)
- **Processional Way & hazy Babylonian city beyond the arch**: Built the limestone-paved Processional Way extending straight through the gate arch, flanked by crenellated glazed cobalt-blue brick walls with gilded lapis friezes leading to a distant inner blue gatehouse and the hazy Etemenanki ziggurat and terraced Babylonian city skyline fading softly into warm desert atmospheric haze.
- **Raised glazed-brick animal reliefs & cobalt brickwork**: Kept all 6 raised 3D glazed-brick animal reliefs (lower & upper Mušḫuššu dragons and middle Aurochs bulls), glazed blue brick mortar courses across the deepened gate and stepped battlements, warm-matched shifted winged lamassu statues, lush date palms, sculpted lantern flames, and removed the floating diagonal ruins on the left sand (`distant-ruins__earthen-brick`).

## Review Pictures (`docs/art/saga-arenas/`)

All 390 px phone shots and wide shots were captured live in-game at `390×844` and `1280×800` during real combat:
- **Ishtar Gate**: `ishtar-gate-390.png` (390×844), `ishtar-gate-wide.png` (1280×800), `ishtar-gate-closeup.png` (1280×800)
- **Sun Court**: `sun-court-390.png` (390×844), `sun-court-wide.png` (1280×800), `sun-court-closeup.png` (1280×800)
- **Buried Treasury**: `buried-treasury-390.png` (390×844), `buried-treasury-wide.png` (1280×800), `buried-treasury-closeup.png` (1280×800)

## Sources & Rebuilding (`blender/saga-arenas/`)

- Editable Blender scene files (with packed textures): `buried-treasury.blend`, `sun-court.blend`, `ishtar-gate.blend`
- Reproducible build & WebP-packing scripts:

```bash
python3 blender/saga-arenas/pack-arenas.py gen-art /tmp/saga-art

blender --background --python blender/saga-arenas/build-ishtar-gate.py -- <05-ishtar-gate-v01.glb> /tmp/ishtar-gate-mid.glb /tmp/saga-art
python3 blender/saga-arenas/pack-arenas.py ishtar-gate /tmp/ishtar-gate-mid.glb bestiary/saga/ishtar-gate.glb /tmp/saga-art

blender --background --python blender/saga-arenas/build-sun-court.py -- <04-sun-court-v01.glb> /tmp/sun-court-mid.glb /tmp/saga-art
python3 blender/saga-arenas/pack-arenas.py sun-court /tmp/sun-court-mid.glb bestiary/saga/sun-court.glb /tmp/saga-art

blender --background --python blender/saga-arenas/build-buried-treasury.py -- <03-buried-treasury-v01.glb> /tmp/buried-treasury-mid.glb /tmp/saga-art
python3 blender/saga-arenas/pack-arenas.py buried-treasury /tmp/buried-treasury-mid.glb bestiary/saga/buried-treasury.glb /tmp/saga-art
```
