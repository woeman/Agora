# Agora in Unity: migration plan

**Status (17 Dec 2026):** first step done on branch `unity-port`. The game data is exported as JSON, and the rules
(shop, gold, levels, bench and floor, merging, items, synergies, dragon eggs and formation fights) run as plain C#.
The C# fight replays 3,000 of the web game's own seeded fights with identical results.

**Update (18 Dec 2026):** the current Agora match (`modes/js/agora/rules.js`) and all nine layers are ported as `Match`.
CoreTests replays 98 whole web games (52 of them with a scripted player trying every move by hand), with matching shops, gold, pool, fights, damage and places after every round.
`Match.Save` and `Match.Load` keep a match between decisions. `FightEffects` draws the fight events, but has not been seen running yet. `Game` and `Lobby`, from the older Bestiary loop, stay as well, because both first scenes are kept: `AgoraBestiary.unity` (Runtime/AgoraGame) plays the older loop, and `Agora.unity` (View/AgoraGame, joining this branch next) plays `Match`.
The shop keeps to the 28 creatures with animated models for now and grows as more are rigged.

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
| Modes: the 6 regions and their pools, Agora-modes presets and layers, which arena each uses | `data.js` MODES, `modes/js/agora/layers.js` | `modes.json` | exported; layer rules ported in `MatchLayers.cs` |
| Shop, gold, levels, pool, rounds, damage | `main.js`, `lobby.js`, `pool.js` | `rules.json`, `PlayerState`, `Pool`, `Economy` | exported + ported |
| Formation fights (hold the cell, step out, strike, walk back; ground, flier, hopper, orbiter) | `sim.js`, `formation.js` | `Battle` | ported; parity-tested |
| 3D models: 43 champion GLBs and 66 star-rank GLBs (Meshy, rigged, `idle` clip, meshopt-compressed) | `bestiary/models/`, `bestiary/ranks/nocturne/` | `Assets/Agora/Models/` | champions copied by `sync-assets.mjs`; rank models wait (`--ranks`) |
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
- **Rival keepers and the lobby**: the rules are ported (`Core/Lobby.cs`). Their portraits, lines and the scouting view are still to draw.

## 3. The order

1. **Data and core rules** ✅. Export script, C# data and loader, shop/gold/level/merge/items/eggs,
   formation fights, and a parity test against the web sim.
2. **A Unity project that opens.** *Written, needs the editor.* Opening `unity/Agora` runs `Editor/AgoraSetup.cs`, which adds
   glTFast, builds the prefabs and creates the scene. Unity generates `ProjectSettings/`, `Packages/` and `.meta` files; commit them.
3. **Models in.** *Files in, needs the editor.* 43 champion GLBs are in `Assets/Agora/Models/Champions` with meshopt
   compression removed (`tools/sync-assets.mjs`), plus 48 card paintings and 8 item pictures. The set-up builds a prefab per
   champion keyed by id. To check in the editor: facing, scale, and that each `idle` clip plays.
4. **First playable.** *Written, needs the editor.* `Runtime/AgoraGame` builds the 7×8 floor, bench, shop, gold, levels,
   synergies, items, sell, and plays `Battle.Events` back with health bars and simple effects.
5. **The Sapphire court.** *Stone exported, needs the editor.* `tools/export-arenas.mjs` runs the web scene code headless and
   writes the court as a GLB, with its lights, fog and colours in `arenas.json`. Still to rebuild in Unity: water, sky,
   clouds and flames, which are web shaders.
6. **The full game loop.** *Rules done and tested.* `lobby.js` is ported (`Core/Lobby.cs`, `Core/Game.cs`): seven rival
   keepers, pairings, wild rounds, carousel, ghost fights, knock-outs. The test plays 24 whole matches. Still to do:
   dragon hatching panels, announcer lines on screen, music, saves.
7. **The Sundering.** *Both maps exported (gate and shrine), needs the editor.* Then the Agora-modes layers (scholarly, divine, mythic and the rest), presets first.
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
- **Repository size.** The champion models (85 MB) and the three courts (51 MB) are committed as plain files. If this
  grows, with rank models for example, move `unity/Agora/Assets/Agora/Models` to Git LFS.
- **Render pipeline.** The code works on either the built-in pipeline or URP. The plan is URP; choosing it is a project
  setting made in the editor.
