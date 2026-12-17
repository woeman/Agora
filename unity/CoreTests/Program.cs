// Agora.Core checks, run outside Unity:   dotnet run --project unity/CoreTests
// 1. the exported JSON loads; 2. shop, gold and level rules behave as the web game's; 3. the web game's own
// reference fights (parity-fights.json, from unity/tools/parity-fights.mjs) replay with identical outcomes.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Agora.Core;

static class Program
{
    static int failures;
    static void Check(bool ok, string what) { if (!ok) { failures++; Console.WriteLine("FAIL " + what); } }

    static int Main(string[] args)
    {
        var here = AppContext.BaseDirectory;
        var root = FindUp(here, "unity");
        var dataDir = Path.Combine(root, "unity/Agora/Assets/Agora/Resources/AgoraData");
        var g = GameData.Load(name => File.ReadAllText(Path.Combine(dataDir, name)));

        // ---------------------------------------------------------------- data
        Check(g.Champions.Count >= 100, "champions load");
        Check(g.Synergies.Count == 30, "30 synergies");
        Check(g.Items.Values.Count(i => i.IsComponent) == 8 && g.Items.Count == 44, "8 components + 36 items");
        Check(g.Champions.Count(c => c.Dragon) == 13, "13 dragons");
        Check(g["roc"].Move == "flier" && g["anzu"].Move == "hopper" && g["mushussu"].Move == "orbiter", "movement types");
        Check(g["fafnir"].Quest.Gold == 50, "dragon quest");
        Check(g.Regions.Any(r => r.Id == "mideast" && r.Ready), "regions");
        Console.WriteLine($"data: {g.Champions.Count} champions, {g.Synergies.Count} synergies, {g.Items.Count} items, {g.Regions.Count} regions");

        // ---------------------------------------------------------------- shop, gold, level
        var pool = new Pool(g, g.PoolOf("mideast"));
        var p = new PlayerState(g, "mideast", pool, new Rng(7u));
        Check(p.Gold == 4 && p.Level == 3 && p.Bench[0] != null && p.ItemTray.Count == 1, "start of game");
        Check(p.Shop.All(c => c != null && g[c].Cost <= 2), "level 3 shop is 1s and 2s");
        int before = p.Gold; Check(p.Roll() == Refusal.None && p.Gold == before - 2, "roll costs 2");
        p.Gold = 100;
        Check(p.BuyXp() == Refusal.None && p.Level == 3 && p.Xp == 4 && p.BuyXp() == Refusal.None && p.Level == 4 && p.Xp == 2, "buy XP: 6 to reach level 4");
        // three copies merge to two stars
        var cid = p.Bench[0].Cid; p.Bench[1] = new OwnedUnit { Cid = cid }; p.Shop[0] = cid; pool.Take(cid);
        Check(p.Buy(0) == Refusal.None, "buy");
        Check(p.All.Count(u => u.Cid == cid && u.Star == 2) == 1 && p.All.Count(u => u.Cid == cid) == 1, "three alike merge to two stars");
        var two = p.All.First(u => u.Cid == cid);
        Check(p.Place(two, 3, 5) == Refusal.None && p.Board.Count == 1, "place on your half");
        Check(p.Place(two, 3, 2) == Refusal.NotYourHalf, "never the rival's half");
        int gold = p.Gold; p.Sell(two); Check(p.Gold == gold + g[cid].Cost * 3 - 1, "sell a two-star for 3 copies minus 1");
        Check(Economy.Income(g.Rules, 35, 4, true) == 5 + 3 + 2 + 1, "income: base, interest, streak, win");
        Check(Economy.RoundOf(4).Label == "2-1" && Economy.RoundOf(7).Kind == "carousel" && Economy.RoundOf(10).Kind == "pve", "rounds");
        Check(Items.Give(g, new List<string> { "sword" }, "bow", out var made) != null && made == "bow+sword", "components forge");

        // ---------------------------------------------------------------- the fight
        var a = new List<UnitSpec> { new UnitSpec("humbaba", 2, 3, 4), new UnitSpec("roc", 1, 3, 6) };
        var b = new List<UnitSpec> { new UnitSpec("lamassu", 2, 3, 3), new UnitSpec("ifrit", 1, 2, 1) };
        var fight = new Battle(g, a, b, 1).Run();
        Check(fight.Over && fight.Winner != null, "a fight ends");
        Check(fight.Units.All(u => u.C == u.HomeC && u.R == u.HomeR), "formation: nobody leaves their cell");

        // ---------------------------------------------------------------- parity with the web game
        var parityFile = Path.Combine(root, "unity/CoreTests/parity-fights.json");
        int same = 0, total = 0, firstBad = -1;
        foreach (var f in J.A(Json.Parse(File.ReadAllText(parityFile)), "fights"))
        {
            total++;
            List<UnitSpec> Army(string k) => J.A(f, k).Select(x => new UnitSpec(J.S(x, "cid"), J.I(x, "star"), J.I(x, "c"), J.I(x, "r"), J.Ss(x, "items"))).ToList();
            var B = new Battle(g, Army("a"), Army("b"), (uint)J.D(f, "seed"), J.I(f, "firstUid")).Run();
            var want = J.A(f, "units");
            bool ok = B.Winner == J.S(f, "winner") && Math.Abs(B.T - J.D(f, "t")) < 1e-6 && B.Units.Count == want.Count;
            for (int i = 0; ok && i < want.Count; i++)
                ok = B.Units[i].Cid == J.S(want[i], "cid") && B.Units[i].Alive == J.B(want[i], "alive") && Math.Abs(B.Units[i].Hp - J.D(want[i], "hp")) < 1e-6;
            if (ok) same++;
            else if (firstBad < 0)
            {
                firstBad = total - 1;
                Console.WriteLine($"fight {firstBad} differs: winner {B.Winner} vs {J.S(f, "winner")}, t {B.T:F2} vs {J.D(f, "t"):F2}");
                for (int i = 0; i < Math.Max(want.Count, B.Units.Count); i++)
                    Console.WriteLine($"  {(i < B.Units.Count ? B.Units[i].ToString() : "-")}  vs  {(i < want.Count ? J.S(want[i], "cid") + " hp " + J.D(want[i], "hp") : "-")}");
            }
        }
        Console.WriteLine($"parity: {same}/{total} web fights replay identically");
        Check(total > 0 && same == total, "every reference fight matches the web game");

        Console.WriteLine(failures == 0 ? "all checks passed" : failures + " checks failed");
        return failures == 0 ? 0 : 1;
    }

    static string FindUp(string dir, string child)
    {
        for (var d = new DirectoryInfo(dir); d != null; d = d.Parent) if (Directory.Exists(Path.Combine(d.FullName, child, "Agora"))) return d.FullName;
        throw new DirectoryNotFoundException("run from inside the repository");
    }
}
