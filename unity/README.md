# Agora in Unity

The Unity port of the Bestiary. The plan and the order of work are in [MIGRATION-PLAN.md](MIGRATION-PLAN.md).

```
unity/
  MIGRATION-PLAN.md
  tools/export-data.mjs        web game data -> Agora/Assets/Agora/Resources/AgoraData/*.json
  tools/sync-assets.mjs        web models and painted art -> Assets/Agora/Models/Champions, Resources/AgoraArt
  tools/export-arenas.mjs      the Sapphire court and both Sundering maps -> Assets/Agora/Models/Arenas/*.glb + arenas.json
  tools/parity-fights.mjs      records reference fights from the web sim -> CoreTests/parity-fights.json
  tools/export-match.mjs       rivals, layers, laws, wonders and lines -> AgoraData/match.json
  tools/parity-matches.mjs     records whole web games -> CoreTests/parity-matches.json
  CoreTests/                   plain .NET checks of Agora.Core (no Unity needed)
  Agora/                       the Unity project (open this folder in Unity Hub)
    Assets/Agora/Core/         Agora.Core: data, shop, gold, levels, items, synergies, fights, rivals, the whole match. No UnityEngine.
    Assets/Agora/View/         the main game: AgoraGame (screens, board, fights), the Sapphire and Sundering courts, FightEffects
    Assets/Agora/ViewEditor/   builds the main game's assets; an automatic match tester
    Assets/Agora/Scenes/       Agora.unity, the main scene
    Assets/Agora/Runtime/      AgoraData, and the second scene's code: BestiaryGame, Arena, ChampionView, ChampionRig
    Assets/Agora/Editor/       the second scene's set-up, and the Agora menu
    Assets/Agora/Models/       champion and court .glb files
    Assets/Agora/Resources/    AgoraData (JSON), AgoraArt, AgoraModels, AgoraAudio, AgoraUI, and the courts' and effects' shaders
```

## Open it in Unity Hub (Mac)

1. Pull the `unity-port` branch. Keep a few GB of disk free: the first import of the models takes space and some minutes.
2. In Unity Hub, go to **Projects → Add → Add project from disk** and choose the `unity/Agora` folder. It uses Unity 6000.7.1f1.
3. Open `Assets/Agora/Scenes/Agora.unity` and press **Play**. This is the main scene, on the current Agora rules (`Match`).

There is a second, simpler scene on the older Bestiary loop (`Game`). To make it, run **Agora → Set up the Bestiary scene**.
It builds its own prefabs and `Assets/Agora/Scenes/AgoraBestiary.unity`; open that and press Play. It has not been run in Unity yet.

### What has been seen working (18 Dec 2026)

- In the editor at desktop size, on the Sapphire court: set-up, shop, bench, rival fights with effects, and round results.
- One whole match with all nine layers, played by the automatic tester, not by clicking.
- Not yet seen running: the Sundering court, dragging with a real pointer, save and continue, the phone layout, any build.
- Six creatures (banshee, draugr, Fenrir, Shahmaran, Sleipnir, sphinx) have no idle animation, so they are not in the shop.

**Agora → Check game data** logs the data counts and a sample fight without entering Play mode.

### Things to look at on the first run

These could not be checked without the editor, and each has a one-line fix:

- **Which way the models face.** Your champions should face away from the camera, towards the rivals. If they face the
  camera, set `ChampionView.ModelYaw = 180` (top of `Runtime/ChampionView.cs`).
- **Which way the court sits.** The export carries hidden markers and `Arena` turns the court if the importer mirrored
  it, so it should be right. The 7×8 tiles should sit on the court's floor.
- **Materials.** Everything picks URP shaders if the project uses URP and the built-in ones if not. A pink object means
  a shader was not found: say which one and it gets fixed in `Runtime/Look.cs`.
- **Animations.** `ChampionRig` plays the clips glTFast imports (`idle`, attack, cast, hit, death where a model has them).
- **Water, sky, clouds and flames.** The web game draws these with its own shaders, which do not export. The Unity
  court has a plain sky dome, fog, the same lights and simple flames for now.

The panels are Unity's immediate-mode GUI, so they need no fonts, UI assets or input set-up. They are a working
first pass, to be replaced with UI Toolkit once the game has been seen in the editor.

`Agora.Core` is in its own assembly with no engine references, so it compiles anywhere. Unity needs no extra packages
for it. The models need glTFast, which the set-up adds. URP and the Input System come later (see the plan).

## Keep the data in step with the web game

From the repository root:

```sh
node unity/tools/export-data.mjs            # regenerate the JSON after a data or balance change on main
node unity/tools/export-data.mjs --check    # fails if the committed JSON is out of date
node unity/tools/sync-assets.mjs --modules <dir>     # copy new or changed models and card art across
node unity/tools/export-arenas.mjs --modules <dir>   # rebuild the three courts from the web scene code
node unity/tools/parity-fights.mjs          # re-record the web game's reference fights (400 by default)
node unity/tools/export-match.mjs           # the same for the match and its layers (also takes --check)
node unity/tools/parity-matches.mjs         # re-record the web game's reference matches (98 games)
dotnet run --project unity/CoreTests        # load the data, check the shop rules, replay the fights and matches in C#
```

`<dir>` is a `node_modules` folder outside the repository holding `@gltf-transform/core`, `@gltf-transform/extensions`,
`@gltf-transform/functions`, `meshoptimizer`, `sharp` and `three@0.170.0`; `export-arenas` also needs Playwright's Chromium.
`sync-assets` undoes the web models' meshopt compression, so Unity needs no experimental package to read them.

The last command needs the .NET 8 SDK (`brew install dotnet` on a Mac). Unity doesn't need it.
With only a .NET 10 SDK, such as the one inside Unity 6000.7, add `-p:AgoraTfm=net10.0`.

## Using the core from a scene

`Agora.Core.Game` runs a whole match (shop, rounds, rivals, carousel); `AgoraGame` is the scene side of it. The pieces underneath:


```csharp
var g = Agora.AgoraData.Get();                                   // all the data, loaded once
var pool = new Agora.Core.Pool(g, g.PoolOf("mideast"));
var me = new Agora.Core.PlayerState(g, "mideast", pool, new Agora.Core.Rng(seed));
me.Buy(0); me.Place(me.Bench[0], 3, 5);                          // each verb returns a Refusal (None when it worked)
var fight = new Agora.Core.Battle(g, me.Army(), rivalArmy, seed);
while (!fight.Over) fight.Step(Time.deltaTime);                  // read fight.Units and fight.Events to draw it
me.EndRound(roundIndex, rival: true, fight.Winner, survivorStars, flawless);
```

Side A, your side, holds rows 4–7 and side B holds rows 0–3, on a 7×8 floor, as in the web game.

## A whole match

`Match` is the current Agora game (`bestiary/modes/js/agora/rules.js` and `layers.js`): seven rivals, the shop, the carousel,
wild rounds and all nine optional layers. `Game` and `Lobby` are a second, simpler loop that follows the older Bestiary page
(`bestiary/js/main.js` and `lobby.js`), with no layers.

```csharp
var d = Agora.Core.MatchData.Load(read);                         // read(name) returns the text of AgoraData/<name>
var m = new Agora.Core.Match(g, d, new Agora.Core.MatchSetup { Region = "mideast", Seed = seed, Layers = new string[0] });
m.Buy(0); m.Place(m.You.Bench[0].Uid, 3, 5);                     // verbs return a Refusal (None when it worked)
while (m.Pending.Count > 0) m.Answer(0);                         // carousel, blessing, counsel, relic...; the senate takes a SenateChoice
var fight = m.StartFight();                                      // null on the carousel round, which it plays out, or while a choice is pending
while (!fight.B.Over) fight.B.Step(.05);                         // fixed steps, as the web game; draw fight.B.Units and fight.B.Events
var result = m.FinishFight();                                    // damage, loot, income, and the next round; m.Over once you are out
var text = m.Save();                                             // null during a fight; Match.Load(g, d, text) picks it up again
```
