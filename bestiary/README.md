# Agora · The Bestiary

A second Agora game mode: the same shop, bench, floor and synergies, with mythical creatures in place of philosophers.
Open it from Agora's title screen (🐉 The Bestiary) or go straight to `bestiary/`.

## Regions

| Mode | Creatures | Realms (2/4) | Status |
|---|---|---|---|
| Europe and the North | 19 | Olympus, The North | Playable |
| Africa | 20 | The Nile, West Africa, Central and East, The South | Playable |
| The Middle East, Asia, The Americas, Fusion | | | Planned |

Every creature also has one or two of six kinds (2/4/6): Beast, Serpent, Winged, Guardian, Trickster, Deathless.
Three copies of a creature make a ★★, three ★★ make a ★★★. Fifteen rounds against a rival whose armies grow each round.

The folklore here is folk tales, tricksters and old monsters. Beings that are still worshipped today, or that a
community has asked outsiders not to use, are left out on purpose.

## Files

- `js/data.js`: creatures, realms, kinds, odds and the Vellum links.
- `js/sim.js`: the fight rules, pure and seeded, so the same seed always gives the same fight.
- `js/board.js`: the 3D floor (three.js r170, vendored in `js/vendor`, MIT licence).
- `js/main.js`: the shop, bench, rounds and panels.
- `models/<id>.glb`: Meshy models (see `docs/MESHY_PROMPTS.md`). `art/<id>.webp`: card art (ChatGPT pictures with the background cut out by `tools/cutout-refs.py`).

Test: `node tools/test-bestiary.mjs` from the repo root.
