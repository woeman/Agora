# Agora in Unity: migration plan

**Status (17 Dec 2026):** first step done on branch `unity-port`. The game data is exported as JSON, and the rules
(shop, gold, levels, bench and floor, merging, items, synergies, dragon eggs and formation fights) run as plain C#.
The C# fight replays 3,000 of the web game's own seeded fights with identical results.

The web game at https://woeman.github.io/Agora/ keeps going. Dragons and champions are still being tuned there, so
**the web game stays the source of truth for data and balance until Unity catches up**, and the export script keeps
the two in step. Nothing under `unity/` is part of the web build, and this branch changes no web file.

The port covers **the Bestiary** (`bestiary/`): the creature auto-battler with the shop, formation fights, dragons,
the Sapphire court and the Sundering. *Sixty Minds*, the philosopher debate game in `js/`, is not part of this plan.
Its ten philosophers come over only as the Bestiary's guest "prototype" champions.

---

## 1. What carries over

| What | From (web) | To (Unity) | How |
|---|---|---|---|
| Champions (105 creatures, 13 of them dragons, plus 10 guest philosophers): cost, realm, kind, role, range, power, movement type, myth, look, Meshy brief | `bestiary/js/data.js` | `Resources/AgoraData/champions.json` → `GameData.Champions` | exported |
| Synergies (30: 13 realms, 6 kinds, 10 roles, Dragonkin) with thresholds and tier text | `data.js` | `synergies.json` → `GameData.Synergies`; effects in `Battle.ApplySynergies` | exported + ported |
| Dragons: eggs, quests, hatch lines and lore, dragon shop odds | `dragons.js`, `dragon-words.js` | `dragons.json`, `Champion.Quest`, `PlayerState.QuestsAfter` | exported + ported |
| Items: 8 components, 36 full items, forging | `items.js` | `items.json`, `Items.Give`, `Battle.ApplyItems` | exported + ported |
| Modes: the 6 regions and their pools, Agora-modes presets and layers, which arena each uses | `data.js` MODES, `modes/js/agora/layers.js` | `modes.json` | exported (layer rules not yet ported) |
| Shop, gold, levels, pool, rounds, damage | `main.js`, `lobby.js`, `pool.js` | `rules.json`, `PlayerState`, `Pool`, `Economy` | exported + ported |
| Formation fights (hold the cell, step out, strike, walk back; ground, flier, hopper, orbiter) | `sim.js`, `formation.js` | `Battle` | ported; parity-tested |
| 3D models: 43 champion GLBs and 66 star-rank GLBs (Meshy, rigged, `idle` clip, meshopt-compressed) | `bestiary/models/`, `bestiary/ranks/nocturne/` | `Assets/Agora/Models/` | import with glTFast (step 3) |
| Painted art: shop cards, item icons, region art | `bestiary/art/`, `art/items/` | `Assets/Agora/Art/` | copy (step 4) |
| Music and sound | `bestiary/music/`, `audio/` | `Assets/Agora/Audio/` | copy (step 6) |
| Tips, announcer and rival-keeper lines | `bestiary/js/lines.js`, `bestiary/text/` | later export | step 6 |

## 2. What gets rebuilt in Unity

- **The two arenas.** Both are drawn by code in three.js, not loaded from model files, so each is rebuilt as a Unity scene.
  The 7×8 floor, the 56 cell centres and the camera framing carry over exactly. The scenery is re-made from reference
  captures of the web version.
  - *Sapphire* (Night / Nocturne court): `arena-sapphire.js`, `nocturne-*.js`, `sapphire-*.js`. Moonlit court, layered
    ridgelines, water, guardians, effects. This is used for every Bestiary fight.
  - *The Sundering*: `bestiary/js/sundering/`. The tide court, with the gate, shrine, spray, silt and its two cinematics
    (fall and grasp). This is used for Agora-modes fights.
  - **The old Bestiary regional arenas (Babylon/Mesopotamia, the hall and the other regions) are not ported.**
    Fights belong on Sapphire or the Sundering only. `modes.json` lists just those two arenas.
- **Board view and input**: picking up and dropping champions, the bench, the shop row, item drag, the synergy panel,
  and the phone layout. These are rebuilt with Unity UI Toolkit.
- **The fight view**: it plays `Battle.Events` (sortie, atk, cast, home, die…). Animation, step-outs, hit flashes and
  power effects (`specials.js`, `hoard-fire.js`, `ruby-lance.js`…) are rebuilt as VFX Graph or particle effects.
- **Cameras**: planning and fight cameras, as in `camera-views.js` and `framing.js`.
- **Saves and settings**: rebuilt on `PlayerPrefs` or a JSON file. Web saves don't carry over.
- **Rival keepers and the lobby**: the AI rivals' shopping, pairings, carousel and ghost fights (`lobby.js`). The rules
  for these are next in line to port to C#, after the first playable scene.

## 3. The order

1. **Data and core rules** ✅ *(this step)*. Export script, C# data and loader, shop/gold/level/merge/items/eggs,
   formation fights, and a parity test against the web sim.
2. **A Unity project that opens.** Open `unity/Agora` in Unity Hub, let Unity generate `ProjectSettings/`, `Packages/`
   and `.meta` files, and commit them. Add URP, the Input System and glTFast. *Agora → Check game data* should log the counts.
3. **Models in.** Import the champion GLBs with glTFast, plus `com.unity.meshopt.decompress`, because the web models are
   meshopt-compressed. Check that each `idle` clip plays, and build a prefab per champion keyed by id.
4. **First playable on a plain floor.** A 7×8 grid, the bench, a shop row and a Fight button, driving `PlayerState` and
   replaying `Battle.Events` with the real models. The goal is one full round of buy, place, fight and get paid.
5. **The Sapphire court** around that floor, with the planning and fight cameras.
6. **The full game loop**: port `lobby.js` (seven rival keepers, carousel, wild rounds, pairings), dragons hatching in the
   shop, synergy and item panels, then announcer lines, music and saves.
7. **The Sundering** and the Agora-modes layers (scholarly, divine, mythic and the rest), presets first.
8. **Desktop release build** (Mac and Windows), tuned for 60 fps.
9. **Phones**: Android first (Will plays on a Pixel), then iPhone. This means touch controls, the portrait layout,
   lighter scenery levels (as the web's `lite` mode) and texture compression.
10. **Retire the web game, or keep it** as a lighter version once Unity is at feature parity. That is Will's call.

## 4. Target platforms

- **Desktop first**: macOS (Will develops on a Mac) and Windows, through Unity 6 with URP.
- **Then phone**: Android (Pixel), then iOS. `Agora.Core` already has no engine or platform dependency, and its data
  ships inside the build as Resources, so the rules need no changes for phones.

## 5. Keeping the two games in step

- `node unity/tools/export-data.mjs` regenerates the JSON from the web source. Run it after any data or balance change on `main`.
  The `--check` flag fails if the committed JSON is stale.
- `node unity/tools/parity-fights.mjs` re-records reference fights from the web sim. `dotnet run --project unity/CoreTests`
  replays them in C# and checks every outcome. If a rule changes in `sim.js` or `formation.js`, the parity test shows
  the C# fight needs the same change.
- Rule constants that only live in DOM code (start gold, roll and XP cost, bench size) are read from `main.js` and `board.js`
  by the export script, which fails loudly if it can't find them.

## 6. Risks and open questions

- **Two sources of truth.** Data is tuned in the web game and exported. If Unity ever needs to lead, flip that around and
  generate the web data from the JSON instead.
- **Unity version.** No `ProjectVersion.txt` is committed, so Unity Hub asks which installed editor to use. Use a Unity 6 LTS.
- **Model size on phones.** The web models are about 1–2 MB each after shrinking, which is fine. Rank models add 168 MB in total,
  so load them through Addressables, not all at start.
- **Philosopher guests.** Their powers fizzle on purpose (a joke in the web prototype). They are kept in the data, but not in any shop.
