# Agora in Unity

The Unity port of the Bestiary. The plan and the order of work are in [MIGRATION-PLAN.md](MIGRATION-PLAN.md).

```
unity/
  MIGRATION-PLAN.md
  tools/export-data.mjs        web game data -> Agora/Assets/Agora/Resources/AgoraData/*.json
  tools/sync-portraits.mjs     browser paintings and framing -> Resources/AgoraArt
  tools/sync-assets.mjs        web models and item art -> Assets/Agora/Models/Champions, Resources/AgoraArt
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
    Assets/Agora/Runtime/      AgoraData, which loads the JSON
    Assets/Agora/Models/       champion and court .glb files
    Assets/Agora/Resources/    AgoraData (JSON), AgoraArt, AgoraModels, AgoraAudio, AgoraUI, and the courts' and effects' shaders
```

## Open it in Unity Hub (Mac)

1. Install [Git LFS](https://git-lfs.com) first: the `.glb` models are stored with it. Without it they arrive as tiny text files.
2. Get the `unity-port` branch. Keep a few GB of disk free for the first import.
3. In Unity Hub, choose **Projects > Add > Add project from disk** and pick the `unity/Agora` folder. It uses Unity 6000.7.1f1 and URP.
4. Open `Assets/Agora/Scenes/Agora.unity` and press **Play**.

**Agora > Build view assets** re-measures the models and rebuilds the catalogue, materials and scene. Run it after adding a model.

## Adding a champion

The roster is data. Nothing in the game's code names a shop creature.

1. Add it to the web game's data and run `node unity/tools/export-data.mjs`. Its `rigged` flag decides whether the shop sells it (28 do today).
2. Put `<id>.glb` in `Assets/Agora/Models/Champions` and run `node unity/tools/sync-portraits.mjs --web <browser-checkout>` with its painting in the browser catalogue.
3. Run **Agora > Build view assets**.

A region sells only its own creatures once it has 15 rigged ones covering every cost. Until then visitors fill its shop.

**A model for each star.** `Resources/AgoraLooks.json` lists them with their titles. `Tools/export-ranks.sh <web clone>` in the
project's home writes it from the web game's code; it copies no files. Put the models in `Models/Ranks` as `<id>-<star>.glb`, then run **Agora > Build view assets**.

**Card art.** The shop, bench, codex and other portrait views use the same ID and rank mapping. Each champion has
one shared painting or three distinct paintings. The browser catalogue supplies focus coordinates, zoom and maximum
aspect ratio. A missing or pending image displays the compass.
Shop artwork previews the rank a purchase would make, including a double promotion. No network access is needed during play.
The sync command below reads a second checkout containing `cardCatalogue` in `bestiary/modes/js/portraits.js`.
It copies JPEGs byte for byte, converts WebP illustrations to JPEG at their native sizes with `sharp`, and writes
`Resources/AgoraArt/portraits.json`. Run it before opening the Unity project.
Use `--check` to compare every image and crop with the browser checkout without changing files.

## Builds

**Agora > Build for Mac** and **Agora > Build the iPhone project** write to `Builds/`. A Mac build can play and check itself:

```sh
open -n Builds/Mac/Agora.app --args -agoraCheck <folder> -rounds 7 -NSAppSleepDisabled YES   # add -sundering for the other court
```

It saves pictures and a `report.txt` with frame rates and any errors, then quits. The last option stops macOS slowing a hidden window.

## Keep the data in step with the web game

From the repository root:

```sh
node unity/tools/export-data.mjs            # regenerate the JSON after a data or balance change on main
node unity/tools/export-data.mjs --check    # fails if the committed JSON is out of date
node unity/tools/sync-portraits.mjs --web <browser-checkout> --modules <dir> [--check]   # card images and crop settings
node unity/tools/sync-assets.mjs --modules <dir>     # copy new or changed models and item art across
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
