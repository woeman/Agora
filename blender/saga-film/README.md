# Saga film sets

The arenas of Saga II to V, and the Black Land (Elephantine on the Nile), are filmed, not built live. Each has one fixed camera in the game, so its scene can be path-traced
here in Blender Cycles, with real sun, shadow, bounce light and weathered materials, and shown in the game as a picture laid
over a low relief of its own depth. The game draws three or four meshes per arena (it was 70 to 108), champions still pass
behind what stands in front of them and cast live shadows on the floor, and the shader moves the fire, water, leaves and crowd.

| File | What it does |
| :--- | :--- |
| `stage.py` | Shared builders (worn blocks, brick walls, dunes, palms, statues, robed people, cloth, water) and materials |
| `ishtar.py`, `sun.py`, `treasury.py`, `shrine.py`, `blackland.py`, `saltroad.py`, `lastpool.py`, `housestone.py`, `sealeddoor.py` | One scene each |
| `horizon.py` | Giza, five times in one night: `horizon.py desk3 …` is act 3. `sphinx-head.npz` is the Sphinx's head, taken from Will's Meshy sculpt |
| `stage_cams.py` | The game's cameras. Change one here and the picture must be rendered again |
| `grade.py` | Haze, painted sky, glow and film colour |
| `bake.py` | The finished pictures, the "what may move" masks and the relief, into `bestiary/saga/film/` |
| `patch.py` | Lays a re-rendered part over a finished frame, so a small change does not cost a whole render |
| `barley.py` | The barley that grows on won ground in the Black Land, as one picture with see-through edges |
| `lanterns.py` | The five lanterns on the African Saga map, `bestiary/art/saga/lamp-7.webp` to `lamp-11.webp` |
| `grades.json` | The grade each arena shipped with |

The game side is `bestiary/js/saga/film.js`; each arena's module there holds only its light for the champions, its fires and
its shadow colour. Test: `node tools/test-saga-film.mjs`.

## Rebuilding one

Needs `pip install bpy opencv-python-headless OpenEXR` (Blender 5.3). Will's own models come from `bestiary/models` and the
project folder; point `SAGA_SRC` at a folder holding `gate.glb`, `lamassu2.glb`, `aurelius.glb` and `gt/ph-*.glb`, unpacked
with `npx @gltf-transform/cli copy` (Blender cannot read meshopt compression).

```bash
python3 ishtar.py desk 1545 48 d.exr
python3 ishtar.py phone 2240 48 p.exr
python3 bake.py ishtar-gate d.exr p.exr ../../bestiary/saga/film "$(python3 -c 'import json;print(json.dumps(json.load(open("grades.json"))["ishtar-gate"]))')"
```

A full frame takes about ten minutes on four CPU cores. For a quick look, use a height of 480 and 16 samples.
Keep each picture under 4096 px, the most some phones can hold.

The Black Land needs no models from outside: `blackland.py` builds everything, and wants `scipy` as well. Its sun (`SUN` in the
script) must match `sun` in `bestiary/js/saga/black-land.js`. Its floor is rough earth, so `bake.py` lays the relief under the
board flat (`LEVEL`). See it at `bestiary/modes/agora.html?mode=black-land`, or pick it in the Shallows.

The Horizon is five sets, one an act (`horizon` to `horizon-5`), rendered one at a time: each needs about 5 GB of memory. Its light
directions (`SUNS`) must match `HOURS` in `bestiary/js/saga/horizon-hours.js`. The Sphinx is built larger for a tall screen, and the
pyramids stand closer in, so that its face clears the bars at the top of the planning screen on both.
