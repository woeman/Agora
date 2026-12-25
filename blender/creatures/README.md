# Animating a still creature

One tool, one small settings file per creature. It is free, needs no online service, and takes about half a minute to run.

    npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer    (outside the repo)
    pip install bpy numpy scipy pillow                                                             (outside the repo)
    export NODE_MODULES_DIR=<that node_modules>  PYTHON=<the python that has bpy>

1. `node tools/rig-creature.mjs probe still.glb 0 probe.png` draws the model from its left, right, front and top on a ruled grid, and
   prints where each leg is at several heights. Run it again with another angle until the body points straight along x (the head may look
   aside; `gaze` turns it back). That angle is `yaw`.
2. Copy the nearest settings file here, and type in the joints read from the picture as `[forward, left, up]`.
3. `node tools/rig-creature.mjs rig still.glb blender/creatures/id.json out.glb bones.png` builds it. Check `bones.png` first: every line
   should run down the middle of its limb.
4. `node tools/rig-check.mjs out.glb bestiary/models/ghoul.glb` measures it beside one already in the game.
5. Look at every clip in the gallery (`bestiary/gallery.html?roster=full#id`), then copy the file into `bestiary/models/`.

Always start from the still model, not from a file this tool has already animated.

To put it in matches, add its id to `bestiary/js/roster.js`, a line to `spells` in `bestiary/js/nocturne-combat.js` (colour, path, residue,
seconds until the cast lands) and an icon to `paintings` in `bestiary/modes/js/agora/equipment.js`. The web build finds any
animated model in `bestiary/models/` by itself, so copying the file there makes it live even without the roster line.

## Settings

- `plan`: `quad` (four legs or more: sphinx, fenrir, sleipnir), `biped` (draugr) or `float` (robed, no steps: banshee).
- `yaw`: the turn found in step 1. `face`: the creature's angle in `bestiary/js/pose.js`, so the game's own turn comes out straight.
- `spine`, `neck`, `head`, `jaw`, `legs`, `arms`: the joints. A beast's leg is hip, knee, hock, paw, toe tip (a foreleg: shoulder, elbow,
  wrist, paw, toe tip); a giant's is hip, knee, ankle, toe tip.
- `stance`: where each foot should stand, which squares up a model sculpted mid-stride. `toe`: degrees to turn a foot straight.
- `chains`: tails, hair, braids, capes. `props`: rigid things held, such as a sword.
- `regions`: a box of the body, and which `bones` may move it (`"not": true` for which may not, `"rigid": true` for one bone only). Use
  them for helmets, collars and jaws, and where two parts touch.
- `clips`: swaps a clip or its length, e.g. `"cast": ["howl", 1.4]`. `style`: sizes of movement (`stride`, `rear`, `fall`, `bow`, `gape`...).
- `style.cut`: takes out triangles that web between two parts when stretched more than this. Good for cloth, bad for bare skin (it leaves holes).

- Four-legged characters with their own gaits, strikes and deaths use `beast`, in `blender/rig-beast.py` (sphinx, ammit, sobek, buffalo, ninki, kholumolumo).
  Its extra settings: `mouth` parts jaws that were sculpted shut (`throat` hangs a dark gullet behind the lips), `soften` blends a groin or an armpit, `tuck` folds the near legs in a fall.
- Two-legged characters can have a plan of their own, keyed by hand in `blender/rig-people.py`: `mummy`, `warden` (jackal), `elder` (ijapa).
  The head of that file explains the keys. They place each hand by where its wrist should be, so an arm may have a fifth joint (fingers) and:
  `collars` (a collar bone for each arm, which keeps a raised shoulder whole), `staff_tip` (the foot of a held staff).
- `hop` (hai-uri, in `blender/rig-hop.py`): one leg and one arm. Its extra settings: `parts` names patches of skin by a seed box each, and every point
  joins the seed it reaches soonest over the surface (a region can then say `"part": "leg"`); `drapes` hands cloth, pelt, stump or hair from bone to bone
  down its length; `hair` finds hair lying on the back by its colour; `cloth` says where the front and back cloth hang, so that it gives way to the knee and hock.
- `skirts`: a kilt, handed over to the thighs from `top` down to `full`; `half` is the width of the seam between the legs.
- In a chain, `hang` (0 to 1) keeps a loose strip pointing down whatever the limb does, and `solid` lets it bear on the floor in a fall. In a
  region, `"outside": true` turns the box or `near` inside out.

- `blender/rig_plans_special.py` holds three more plans: `insect` (scarab, anansi), `serpent` (grootslang) and `winged` (bennu, sasabonsam;
  `style.kind` is `heron` or `vampire`). Their skin is shared out by distance through the body, and a second picture, `<bones.png>.weights.png`,
  shows which bone owns what. Their own settings:
  - `limbs` (insect): each leg as hip, knee, ankle, tip. `held`: a rigid thing between the front claws; a limb with `hold` follows it.
    `cases`: cuts out the wing cases and builds the back and the hind wings under them.
  - `wings`: shoulder, elbow, wrist and on to the tip. `fans`: the fingers or feather groups hanging from a wing bone. `spread`: the degrees each
    of those bones turns outward to open the wing. Keep the names `wing_L` and `wing_R`: the game adds its flight strokes to them.
  - `smooth`: long tubes (a serpent's body, a trunk, a neck) that must bend without a crease; `"-tail"` runs a chain backwards.
  - `radius` and `blend`: how thick a bone is, and how softly it shares skin with its neighbours. In a region, `"only": true` keeps the bones to that box.
  - `style`: `fall_...` shapes the death, `coil...` and `wave...` the serpent on the ground, `curl...`, `clutch` and `fold_shins` an insect on its back.

## What a model needs

- Legs apart from each other and from the belly, arms clear of the body, and nothing held across the chest.
- All feet on the ground, or nearly. A raised or tucked leg can be straightened, but the skin at its top will stretch.
- A straight body. A head turned up to about 50 degrees can be brought round; a coiled body can't.
- About 30,000 triangles, one mesh, one material. Under 6 MB.
- Not covered: many arms. Those need a new plan. Wings should be sculpted half open: a membrane folded tight stretches when it opens.
