# Blender rigs for the Bestiary

- `kraken.blend`: the Meshy Kraken with a skeleton and its clips. Open it in Blender to tweak.
- `kraken-rig.py`: the script that built it from the plain Meshy model.

Bones: `root`, `body`, `head`, then `tentacle_N_01` to `_04` (or `_03`), counting out from the body.
Tentacles 1 and 2 are the upper arms, 3 and 4 the middle arms, 5 to 8 the hanging ones.
Clips (actions): `idle` (loops), `walk` (loops, an octopus crawl), `attack`, `hit`, `death`.

The game reads `bestiary/models/kraken.glb`. After changes, export from Blender as glTF Binary (.glb)
with Animation on and "Actions" as the animation mode, and save it over that file. Keep the clip names
and the tentacle bone names: the game plays clips by name and stretches `tentacle_3` / `tentacle_4`
(or the arm on the target's side) to reach targets two hexes away and to grab with Deep Grasp.

Rebuild from scratch (needs `pip install bpy`):
`python -I blender/kraken-rig.py -- <meshy kraken.glb> bestiary/models/kraken.glb blender/kraken.blend`

## Fafnir (`fafnir.blend`, `fafnir-rig.py`)

The in-game Fafnir is the wingless Meshy dragon, so the rig has no wings.

- Bones: `root`, `spine_01`–`spine_02`, `neck_01`–`neck_03`, `head`, `tail_01`–`tail_06`,
  and `front_leg_L/R_01`–`_03`, `hind_leg_L/R_01`–`_03` (upper leg, lower leg, foot).
- Clips: `idle`, `walk`, `attack` (bite and claw), `breath` (rears, then drives the neck forward
  while the fire pours out), `hit`, `death`.
- Rebuild from the original Meshy file:
  `python -I blender/fafnir-rig.py -- <meshy fafnir.glb> bestiary/models/fafnir.glb blender/fafnir.blend`
