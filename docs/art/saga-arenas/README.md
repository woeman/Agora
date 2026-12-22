# Saga Arenas III–V — Polish & Preview Notes

Polished GLB models, loaders, build sources, and live review screenshots for the three desert Saga arenas (Maps III–V), wired as standalone previews without altering menus, Saga progression, combat, items, champions, or existing arenas.

## Summary

| Arena | Preview URL | Model | Before → After Size | Meshes (Before → After) | Textures |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Saga III · Buried Treasury** | `bestiary/modes/agora.html?mode=buried-treasury` | `bestiary/saga/buried-treasury.glb` | 6.21 MB → **4.65 MiB** (4.88 MB) | 67 → **13** | 31 WebP (`EXT_texture_webp`) |
| **Saga IV · Sun Court** | `bestiary/modes/agora.html?mode=sun-court` | `bestiary/saga/sun-court.glb` | 8.34 MB → **4.65 MiB** (4.87 MB) | 74 → **21** | 39 WebP (`EXT_texture_webp`) |
| **Saga V · Ishtar Gate** | `bestiary/modes/agora.html?mode=ishtar-gate` | `bestiary/saga/ishtar-gate.glb` | 7.30 MB → **4.45 MiB** (4.67 MB) | 54 → **15** | 30 WebP (`EXT_texture_webp`) |

All three models preserve the exact 7×8 battle floor size and position (`X [-3.500, 3.500], Y [-0.140, 0.000], Z [-4.238, 4.238]`), stay strictly under 5,000,000 bytes (smaller than `bestiary/saga/drowned-shrine.glb`), use `KHR_mesh_quantization` + `EXT_texture_webp`, merge geometry strictly 1 mesh per material, contain zero embedded lights, and use `sanctuary.js`-style baked vertex `lampTint`, single-pass ripple water, and grounded shadows on `ritual-stone`.

## Shared Material & Surface Polish (All Three Arenas)
- **Varied non-repeating brown brick (`earthen-brick`)**: Replaced the short-tiling wall brick with a 16-course × 8-brick varied sun-baked Mesopotamian mudbrick PBR set (albedo, normal, matte ORM) combined with world-space macro vertex-colour variation across subdivided walls so brown masonry never visibly repeats.
- **Calm battle floors (`ritual-stone`)**: Calmed high-contrast stone blotches and grazing normal chatter while clamping `ritual-stone` ORM roughness `>= 244/255` (`metalness = 0`) so champions and tile highlights stand out clearly without glare.

## Arena Changes

### Saga III · Buried Treasury (`bestiary/js/saga/buried-treasury.js`)
- **Roof cut-back & weathered stone**: Trimmed `buried-roof__sandstone`, `roof-fragments__earthen-brick`, and `buried-ceiling__earthen-brick` behind the sanctuary crown, removed floating boxy roof blocks, and organically weathered/bevelled boxy piers, lintels, terraces, bedrock, and vault hatches.
- **Tablet of Destinies**: Replaced the 30-triangle grid with a bevelled incised-lapis face carved with dense, irregular Sumero-Akkadian cuneiform wedges across ruled registers, using a dedicated normal + emissive map so a soft warm gold glow emanates strictly inside the carved cuts while remaining the brightest focal point in the room.
- **Visible treasure around the room**: Sculpted and grounded Mesopotamian royal treasure hoards—open bronze-and-lapis coffers overflowing with faceted minted gold coins, lapis jewels, and cast bullion bars; lathed golden amphorae, chalices, royal diadems, stacked offering bowls, and embossed circular votive shields—across the central dais, flanking relic plinths, sanctuary stairs, opened western vault alcoves, and eastern sand breach.

### Saga IV · Sun Court (`bestiary/js/saga/sun-court.js`)
- **Natural robed, bearded Mesopotamian lawmakers**: Replaced all peg-shaped figures across both side Senate galleries and the elevated rear Senate balcony with anatomically proportioned robed & bearded Mesopotamian figures in four distinct seated and standing poses (draped pleated Babylonian wool robes, diagonal fringed mantles, rounded brimmed Babylonian caps and royal fillets, dark tiered square-cut beards, articulated arms/hands holding scrolls or grounded civic staves).
- **Hammurabi-stele carved reliefs on all three law tablets**: Replaced the stick-figure reliefs on the relocated three-law rear triptych with true 3D carved black-diorite bas-relief slabs in the style of the Louvre Code of Hammurabi stele (King Hammurabi in reverent profile before enthroned Shamash holding the rod and ring of justice, above seven dense vertical columns of incised Old Babylonian cuneiform).
- **Darker, calm floor**: Deepened and calmed `ritual-stone` so champions stand out cleanly.

### Saga V · Ishtar Gate (`bestiary/js/saga/ishtar-gate.js`)
- **Raised glazed-brick animal reliefs & filled top panels**: Replaced the cylindrical dragon and bull figures—and filled both previously empty upper tower panels (`Y = [7.43, 9.09]`)—with six true 3D raised glazed-brick relief panels (`+0.09 m` projection): lower & upper Mušḫuššu dragons (imbricated scaly body, horned snake head with forked tongue & crest, muscular lion forelegs with paws, scaled eagle hind legs with splayed talons, scorpion-tipped tail) and middle Aurochs bulls (curled turquoise mane/dewlap/belly ringlets, curved horn, cloven hooves), with brick mortar courses running seamlessly across every relief.
- **Glazed blue brick joints, depth & battlements**: Re-projected uniform brick-scale UVs with a 16-course glazed cobalt-brick PBR set (crisp recessed mortar joints in albedo, normal, and ceramic-vs-matte ORM) across towers, spandrel, arch vault, jambs, and symmetric stepped Babylonian battlements; deepened the gate to `~5.83 m` with recessed central arch curtain and interior barrel-vault ribs; shifted both warm-matched winged lamassu statues and lanterns outward/forward so every relief is unobstructed; cleared distance haze (`fog 48 m–118 m`).

## Review Pictures (`docs/art/saga-arenas/`)

- **Buried Treasury**: `buried-treasury-wide.png` (1280×800), `buried-treasury-closeup.png` (1280×800), `buried-treasury-390.png` (390×844)
- **Sun Court**: `sun-court-wide.png` (1280×800), `sun-court-closeup.png` (1280×800), `sun-court-390.png` (390×844)
- **Ishtar Gate**: `ishtar-gate-wide.png` (1280×800), `ishtar-gate-closeup.png` (1280×800), `ishtar-gate-390.png` (390×844)

## Sources & Rebuilding (`blender/saga-arenas/`)

- Editable Blender scene files (with packed textures): `buried-treasury.blend`, `sun-court.blend`, `ishtar-gate.blend`
- Reproducible build & WebP-packing scripts:

```bash
python3 blender/saga-arenas/pack-arenas.py gen-art /tmp/saga-art

blender --background --python blender/saga-arenas/build-buried-treasury.py -- <03-buried-treasury-v01.glb> /tmp/buried-treasury-mid.glb /tmp/saga-art
python3 blender/saga-arenas/pack-arenas.py buried-treasury /tmp/buried-treasury-mid.glb bestiary/saga/buried-treasury.glb /tmp/saga-art

blender --background --python blender/saga-arenas/build-sun-court.py -- <04-sun-court-v01.glb> /tmp/sun-court-mid.glb /tmp/saga-art
python3 blender/saga-arenas/pack-arenas.py sun-court /tmp/sun-court-mid.glb bestiary/saga/sun-court.glb /tmp/saga-art

blender --background --python blender/saga-arenas/build-ishtar-gate.py -- <05-ishtar-gate-v01.glb> /tmp/ishtar-gate-mid.glb /tmp/saga-art
python3 blender/saga-arenas/pack-arenas.py ishtar-gate /tmp/ishtar-gate-mid.glb bestiary/saga/ishtar-gate.glb /tmp/saga-art
```
