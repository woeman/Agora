# Saga Arenas III–V — Polish & Preview Notes

Polished GLB models, loaders, build sources, and live review screenshots for the three desert Saga arenas (Maps III–V), wired as standalone previews without altering menus, Saga progression, combat, items, champions, or existing arenas.

## Summary

| Arena | Preview URL | Model | Before → After Size | Meshes (Before → After) | Textures |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Saga III · Buried Treasury** | `bestiary/modes/agora.html?mode=buried-treasury` | `bestiary/saga/buried-treasury.glb` | 6.21 MB → **3.82 MB** | 67 → **13** | 27 WebP (`EXT_texture_webp`) |
| **Saga IV · Sun Court** | `bestiary/modes/agora.html?mode=sun-court` | `bestiary/saga/sun-court.glb` | 8.34 MB → **4.75 MB** | 74 → **20** | 36 WebP (`EXT_texture_webp`) |
| **Saga V · Ishtar Gate** | `bestiary/modes/agora.html?mode=ishtar-gate` | `bestiary/saga/ishtar-gate.glb` | 7.30 MB → **4.01 MB** | 54 → **14** | 27 WebP (`EXT_texture_webp`) |

All three models preserve the exact 7×8 battle floor size and position (`X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238]`), use `KHR_mesh_quantization` + `EXT_texture_webp` matching `bestiary/saga/drowned-shrine.glb`, merge geometry strictly 1 mesh per material, contain zero embedded lights, and use `sanctuary.js`-style baked vertex `lampTint` plus single-pass ripple water and grounded shadows on `ritual-stone`.

## Arena Changes

### Saga III · Buried Treasury (`bestiary/js/saga/buried-treasury.js`)
- **Roof cut-back**: Trimmed `buried-roof__sandstone`, `roof-fragments__earthen-brick`, and `buried-ceiling__earthen-brick` rearward behind the sanctuary crown and removed the floating blocky right-side roof edge and basalt shoebox blocks (`fractured-roof-edge`, `roof-fracture-stones`) so the top of the phone viewport stays open and breathable.
- **Weathered, worn stone**: Subdivided, bevelled, and organically eroded the boxy stone masonry across the buried bedrock, terraces, broken eastern piers, collapsed lintels, roof slabs, western vault piers/lintels, hatches, and rear buttresses.
- **Tablet of Destinies**: Pulled the 30 cuneiform glyph faces `+0.032 m` proud of the lapis tablet face, flipped their backward (`-Z`) source normals to `+Z`, boosted `tablet-glow` emissive radiance with `DoubleSide`, added a warm subtle golden halo sprite behind the tablet, and weighted `LAMPS` strongest at the tablet so it is unmistakably the brightest focal point in the room.
- **No floor glare spots**: Clamped `ritual-stone` ORM roughness `>= 238/255` (`metalness = 0`), warm-enriched the stone albedo, and used matte calm vault water (`roughness 0.36`).

### Saga IV · Sun Court (`bestiary/js/saga/sun-court.js`)
- **All three law tablets & lawmakers in phone view**: Relocated the two flanking law tablets and lapis/gold niches into a symmetric rear three-law triptych (`X = ±3.46, Z = -9.45`, grounded on earthen-brick pedestals); pulled both side Senate galleries inward `0.88 m` and forward `0.75 m` (leaving the seal lectern untouched); elevated the rear civic enclosure into an upper Senate gallery with 8 robed lawmakers facing `+Z` behind sandstone scroll desks; moved ceremonial banners to outer civic-wall corners.
- **Darker, richer floor**: Deepened and warmed `ritual-stone` (`gamma 1.32`, warm bronze-umber shift, subtle micro-contrast) so champions read crisply against the floor.

### Saga V · Ishtar Gate (`bestiary/js/saga/ishtar-gate.js`)
- **Dragon reliefs fully visible**: Shifted both winged lamassu statues, their plinths, rosettes, and gate lanterns outward and forward (`ΔX = ±1.45 m, ΔZ = +1.45 m` for statues; `ΔX = ±0.95 m, ΔZ = +0.40 m` for lanterns) so both mushhushshu dragons and aurochs bulls are 100% unobstructed on phone and desktop.
- **Even battlements & real gate depth**: Rebuilt symmetric 2-step Babylonian crenelated battlements across both towers, outer side parapets, and the center curtain with split hard-surface normals; deepened the gateway mass rearward from `Z = -11.43` to `Z = -14.40` (`~5.83 m` deep), recessed the central arch curtain `-0.32 m` behind the twin towers, and added two recessed interior cobalt-brick barrel-vault ribs plus a rear gilded arch ring.
- **Clear haze & rich cobalt brick**: Pushed distance fog well past the gate (`48 m–118 m`) and enriched `cobalt-brick` and `lapis` base textures so glazed blue brickwork reads cleanly in daylight.
- **No harsh floor sunlight patch**: Clamped `ritual-stone` ORM roughness `>= 238/255` (`roughness = 1, metalness = 0`) and balanced hemisphere + sun lighting so no bright patch can be mistaken for highlighted tiles.
- **Warm-matched guardian statues**: Shifted `guardian-stone` toward the surrounding warm golden sandstone.

## Review Pictures (`docs/art/saga-arenas/`)

- **Buried Treasury**: `buried-treasury-wide.png` (1280×800), `buried-treasury-closeup.png` (1280×800), `buried-treasury-390.png` (390×844)
- **Sun Court**: `sun-court-wide.png` (1280×800), `sun-court-closeup.png` (1280×800), `sun-court-390.png` (390×844)
- **Ishtar Gate**: `ishtar-gate-wide.png` (1280×800), `ishtar-gate-closeup.png` (1280×800), `ishtar-gate-390.png` (390×844)

## Sources & Rebuilding (`blender/saga-arenas/`)

- Editable Blender scene files (with packed textures): `buried-treasury.blend`, `sun-court.blend`, `ishtar-gate.blend`
- Reproducible build & WebP-packing scripts:

```bash
blender --background --python blender/saga-arenas/build-buried-treasury.py -- <03-buried-treasury-v01.glb> /tmp/buried-treasury-mid.glb
python3 blender/saga-arenas/pack-arenas.py buried-treasury /tmp/buried-treasury-mid.glb bestiary/saga/buried-treasury.glb

blender --background --python blender/saga-arenas/build-sun-court.py -- <04-sun-court-v01.glb> /tmp/sun-court-mid.glb
python3 blender/saga-arenas/pack-arenas.py sun-court /tmp/sun-court-mid.glb bestiary/saga/sun-court.glb

blender --background --python blender/saga-arenas/build-ishtar-gate.py -- <05-ishtar-gate-v01.glb> /tmp/ishtar-gate-mid.glb
python3 blender/saga-arenas/pack-arenas.py ishtar-gate /tmp/ishtar-gate-mid.glb bestiary/saga/ishtar-gate.glb
```
