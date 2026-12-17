# Agora in Unity

The Unity port of the Bestiary. The plan and the order of work are in [MIGRATION-PLAN.md](MIGRATION-PLAN.md).

```
unity/
  MIGRATION-PLAN.md
  tools/export-data.mjs        web game data -> Agora/Assets/Agora/Resources/AgoraData/*.json
  tools/parity-fights.mjs      records reference fights from the web sim -> CoreTests/parity-fights.json
  CoreTests/                   plain .NET checks of Agora.Core (no Unity needed)
  Agora/                       the Unity project (open this folder in Unity Hub)
    Assets/Agora/Core/         Agora.Core: data, loader, shop, gold, levels, items, synergies, fights. No UnityEngine.
    Assets/Agora/Runtime/      AgoraData (loads the JSON from Resources), AgoraBoot (a test component)
    Assets/Agora/Editor/       the menu item Agora > Check game data
    Assets/Agora/Resources/AgoraData/   the exported JSON
```

## Open it in Unity Hub (Mac)

1. Pull the `unity-port` branch.
2. In Unity Hub, go to **Projects → Add → Add project from disk** and choose the `unity/Agora` folder.
3. No editor version is pinned, so Hub asks which one to use. Pick your Unity 6 LTS editor and open the project.
   On first open, Unity creates `Library/` (ignored by git), `ProjectSettings/`, `Packages/` and a `.meta` file beside
   every asset. Commit `ProjectSettings/`, `Packages/` and the `.meta` files, so the project opens the same everywhere.
4. Check the console for errors, then use the menu **Agora → Check game data**. It should log about 105 champions, 30 synergies,
   44 items and 6 regions, plus a sample fight.
5. Optional: add the **AgoraBoot** component to any GameObject in an empty scene and press Play. It starts a shop and logs a fight.

`Agora.Core` is in its own assembly with no engine references, so it compiles anywhere. Unity needs no extra packages
for it. Later steps add URP, the Input System and glTFast (see the plan).

## Keep the data in step with the web game

From the repository root:

```sh
node unity/tools/export-data.mjs            # regenerate the JSON after a data or balance change on main
node unity/tools/export-data.mjs --check    # fails if the committed JSON is out of date
node unity/tools/parity-fights.mjs          # re-record the web game's reference fights (400 by default)
dotnet run --project unity/CoreTests        # load the data, check the shop rules, replay the fights in C#
```

The last command needs the .NET 8 SDK (`brew install dotnet` on a Mac). Unity doesn't need it.

## Using the core from a scene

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
