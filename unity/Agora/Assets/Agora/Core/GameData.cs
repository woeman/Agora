// Agora.Core data: the classes the exported JSON (unity/tools/export-data.mjs) loads into, and the loader.
// Plain C#, no UnityEngine: Unity hands the text in from Resources (see Runtime/AgoraBoot.cs); tests read files.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Agora.Core
{
    public sealed class Ability
    {
        public string Name, Type, Text;   // Type: strike, charge, leap, multi, hydra, gaze, cleave, shield, drain, breath, pull, haste, frenzy,
        public double Power, Radius, Stun, Duration, Poison, Heal, Weak, Taunt, Exec, Miss, ShieldAllies; // scream, stomp, taunt, heal, silence, rage,
        public int N;                     // row, stampede, roots, storm, devour, blind, web, cloud, blink, chain, clone (null: no effect)
        public bool Cleanse;
    }

    public sealed class Requirement { public string Trait; public int Count; }

    public sealed class DragonQuest
    {
        public string Text, Name, Flavour, Unlock, StarsRealm;
        public int Wins, Streak, Losses, Low, Gold, StarsCount, Goal;
        public bool Flawless, Three;
        public List<Requirement> Need = new List<Requirement>();
    }

    public sealed class Champion
    {
        public string Id, Name, Realm, Region, Kind, Role, Move, Model, Myth, Meshy, Line, Epithet;
        public int Cost, Range, Mana;
        public double Revive, Grab, HpMul = 1, AtkMul = 1;
        public bool Dragonkin, Dragon, Philosopher, Skyborne, Rigged;
        public string[] Traits = new string[0], Look = new string[0];
        public Ability Ability;
        public DragonQuest Quest;
        public bool HasTrait(string k) => Array.IndexOf(Traits, k) >= 0;
        public override string ToString() => Id;
    }

    public sealed class Synergy
    {
        public string Id, Group, Name, Colour, About, Region;  // Group: realm, kind, role or dragonkin
        public int[] Thresholds;
        public string[] Tiers;
    }

    /// <summary>Item effects. atk/as/ab/dmg are fractions (+15% = .15); hp, arm and mana are flat; the rest are fractions.</summary>
    public sealed class ItemFx { public double Atk, As, Ab, Dmg, Hp, Arm, Mana, Ward, Crit, Dodge, Leech, Splash, Shield, Regen; }

    public sealed class Item
    {
        public string Id, Name, Text, Art, A, B;  // A and B: the two components of a full item (empty for a component)
        public bool IsComponent;
        public ItemFx Fx;
    }

    public sealed class Region
    {
        public string Id, Name, Sub, Colour;
        public bool Ready;
        public string[] Realms, Champions, Dragons;
    }

    public sealed class RivalDef
    {
        public string Name, Title, Home, Kind, Style;
        public Dictionary<string, string[]> Lines = new Dictionary<string, string[]>();
    }

    public sealed class Preset { public string Id, Name, Sub, Page; public string[] Layers; }

    public sealed class Rules
    {
        public int Cols = 7, Rows = 8, Half = 4, Bench = 8, BoardCap = 9;
        public double MaxFightSeconds = 45;
        public int StartHp = 100, StartGold = 4, StartLevel = 3, MaxLevel = 9, Players = 8;
        public int ShopSlots = 5, RollCost = 2, XpCost = 4, XpPerBuy = 4, XpPerRound = 2;
        public int[] XpNeed, Copies, StarCopies, StageDamage;
        public double[][] LevelOdds;
        public int GoldBase = 5, InterestPer = 10, InterestMax = 5, WinBonus = 1;
        public int[][] StreakGold;  // [at, gold]
        public double[] BaseHp, BaseAtk, StarHp, StarAtk, StarAbility;
        public Dictionary<string, (double hp, double atk, double asp, double arm)> KindMod = new Dictionary<string, (double, double, double, double)>();
        public double StrikeHold = .3;
        public Dictionary<string, (double windUp, double perCell)> Steps = new Dictionary<string, (double, double)>();
        public int DragonLevel = 7;
        public double[] DragonOdds;
    }

    public sealed class GameData
    {
        public Rules Rules = new Rules();
        public List<Champion> Champions = new List<Champion>();      // the shop roster and the dragons
        public List<Champion> Philosophers = new List<Champion>();   // prototype guests: fight, never shop
        public Dictionary<string, Champion> ById = new Dictionary<string, Champion>();
        public Dictionary<string, Synergy> Synergies = new Dictionary<string, Synergy>();
        public Dictionary<string, Item> Items = new Dictionary<string, Item>();  // components and full items
        public List<string> ComponentIds = new List<string>();
        public List<Region> Regions = new List<Region>();
        public List<Preset> Presets = new List<Preset>();
        public List<RivalDef> Rivals = new List<RivalDef>();
        public Dictionary<string, string[]> Announcer = new Dictionary<string, string[]>();
        public string[] Tips = new string[0];

        public Champion this[string id] => ById[id];

        /// <summary>
        /// Load from the seven exported files. <paramref name="read"/> returns a file's text by name
        /// ("champions.json", "synergies.json", "items.json", "dragons.json", "modes.json", "rivals.json", "rules.json").
        /// </summary>
        public static GameData Load(Func<string, string> read)
        {
            var g = new GameData();
            g.LoadRules(Json.Parse(read("rules.json")), Json.Parse(read("dragons.json")));
            var ch = Json.Parse(read("champions.json"));
            foreach (var o in J.A(ch, "champions")) g.Champions.Add(ReadChampion(o));
            foreach (var o in J.A(ch, "philosophers")) g.Philosophers.Add(ReadChampion(o));
            foreach (var c in g.Champions.Concat(g.Philosophers)) g.ById[c.Id] = c;
            foreach (var o in J.A(Json.Parse(read("synergies.json")), "synergies"))
            {
                var s = new Synergy { Id = J.S(o, "id"), Group = J.S(o, "group"), Name = J.S(o, "name"), Colour = J.S(o, "colour"), About = J.S(o, "about"),
                    Region = J.S(o, "region"), Thresholds = J.Is(o, "thresholds"), Tiers = J.Ss(o, "tiers") };
                g.Synergies[s.Id] = s;
            }
            var it = Json.Parse(read("items.json"));
            foreach (var o in J.A(it, "components"))
            {
                var c = new Item { Id = J.S(o, "id"), Name = J.S(o, "name"), Text = J.S(o, "text"), Art = J.S(o, "art"), IsComponent = true, Fx = ReadFx(J.O(o, "fx")) };
                g.Items[c.Id] = c; g.ComponentIds.Add(c.Id);
            }
            foreach (var o in J.A(it, "items"))
            {
                var c = new Item { Id = J.S(o, "id"), Name = J.S(o, "name"), Text = J.S(o, "text"), A = J.S(o, "a"), B = J.S(o, "b"), Fx = ReadFx(J.O(o, "fx")) };
                g.Items[c.Id] = c;
            }
            var modes = Json.Parse(read("modes.json"));
            foreach (var o in J.A(modes, "regions"))
                g.Regions.Add(new Region { Id = J.S(o, "id"), Name = J.S(o, "name"), Sub = J.S(o, "sub"), Colour = J.S(o, "colour"), Ready = J.B(o, "ready"),
                    Realms = J.Ss(o, "realms"), Champions = J.Ss(o, "champions"), Dragons = J.Ss(o, "dragons") });
            foreach (var o in J.A(modes, "presets"))
                g.Presets.Add(new Preset { Id = J.S(o, "id"), Name = J.S(o, "name"), Sub = J.S(o, "sub"), Page = J.S(o, "page"), Layers = J.Ss(o, "layers") });
            var rv = Json.Parse(read("rivals.json"));
            foreach (var o in J.A(rv, "rivals"))
            {
                var r = new RivalDef { Name = J.S(o, "name"), Title = J.S(o, "title"), Home = J.S(o, "home"), Kind = J.S(o, "kind"), Style = J.S(o, "style") };
                foreach (var l in J.A(o, "lines")) r.Lines[J.S(l, "when")] = J.Ss(l, "list");
                g.Rivals.Add(r);
            }
            foreach (var l in J.A(rv, "announcer")) g.Announcer[J.S(l, "when")] = J.Ss(l, "list");
            g.Tips = J.Ss(rv, "tips");
            return g;
        }

        void LoadRules(object r, object dragons)
        {
            var R = Rules;
            var b = J.O(r, "board"); R.Cols = J.I(b, "cols"); R.Rows = J.I(b, "rows"); R.Half = J.I(b, "half"); R.Bench = J.I(b, "bench"); R.BoardCap = J.I(b, "boardCap"); R.MaxFightSeconds = J.D(b, "maxFightSeconds");
            var p = J.O(r, "player"); R.StartHp = J.I(p, "startHp"); R.StartGold = J.I(p, "startGold"); R.StartLevel = J.I(p, "startLevel"); R.MaxLevel = J.I(p, "maxLevel"); R.Players = J.I(p, "players");
            var s = J.O(r, "shop"); R.ShopSlots = J.I(s, "slots"); R.RollCost = J.I(s, "rollCost"); R.XpCost = J.I(s, "xpCost"); R.XpPerBuy = J.I(s, "xpPerBuy"); R.XpPerRound = J.I(s, "xpPerRound");
            R.XpNeed = J.Is(s, "xpNeed"); R.Copies = J.Is(s, "copies"); R.StarCopies = J.Is(s, "starCopies");
            R.LevelOdds = J.A(s, "levelOdds").Select(row => ((List<object>)row).Select(x => (double)x).ToArray()).ToArray();
            var gd = J.O(r, "gold"); R.GoldBase = J.I(gd, "base"); R.InterestPer = J.I(gd, "interestPer"); R.InterestMax = J.I(gd, "interestMax"); R.WinBonus = J.I(gd, "winBonus");
            R.StreakGold = J.A(gd, "streak").Select(x => new[] { J.I(x, "at"), J.I(x, "gold") }).ToArray(); R.StageDamage = J.Is(gd, "stageDamage");
            var st = J.O(r, "stats"); R.BaseHp = J.Ds(st, "baseHp"); R.BaseAtk = J.Ds(st, "baseAtk"); R.StarHp = J.Ds(st, "starHp"); R.StarAtk = J.Ds(st, "starAtk"); R.StarAbility = J.Ds(st, "starAbility");
            foreach (var k in J.A(st, "kinds")) R.KindMod[J.S(k, "kind")] = (J.D(k, "hp"), J.D(k, "atk"), J.D(k, "as"), J.D(k, "arm"));
            var f = J.O(r, "formation"); R.StrikeHold = J.D(f, "strikeHold");
            foreach (var k in J.A(f, "steps")) R.Steps[J.S(k, "move")] = (J.D(k, "windUp"), J.D(k, "perCell"));
            R.DragonLevel = J.I(dragons, "dragonLevel"); R.DragonOdds = J.Ds(dragons, "shopOdds");
        }

        static Champion ReadChampion(object o)
        {
            var a = J.O(o, "ability");
            var c = new Champion
            {
                Id = J.S(o, "id"), Name = J.S(o, "name"), Cost = J.I(o, "cost"), Realm = J.S(o, "realm"), Region = J.S(o, "region"), Kind = J.S(o, "kind"),
                Role = J.S(o, "role"), Dragonkin = J.B(o, "dragonkin"), Dragon = J.B(o, "dragon"), Philosopher = J.B(o, "philosopher"),
                Traits = J.Ss(o, "traits"), Range = J.I(o, "range", 1), Mana = J.I(o, "mana", 80), Revive = J.D(o, "revive"), Grab = J.D(o, "grab"),
                HpMul = J.D(o, "hpMul", 1), AtkMul = J.D(o, "atkMul", 1), Move = J.S(o, "move", "ground"), Skyborne = J.B(o, "skyborne"),
                Model = J.S(o, "model"), Rigged = J.B(o, "rigged"), Myth = J.S(o, "myth"), Meshy = J.S(o, "meshy"), Line = J.S(o, "line"),
                Epithet = J.S(o, "epithet"), Look = J.Ss(o, "look"),
                Ability = new Ability
                {
                    Name = J.S(a, "name"), Type = J.S(a, "type", null), Text = J.S(a, "text"), Power = J.D(a, "power"), N = J.I(a, "n"), Radius = J.D(a, "radius"),
                    Stun = J.D(a, "stun"), Duration = J.D(a, "duration"), Poison = J.D(a, "poison"), Heal = J.D(a, "heal"), Weak = J.D(a, "weak"),
                    Taunt = J.D(a, "taunt"), Exec = J.D(a, "exec"), Miss = J.D(a, "miss"), ShieldAllies = J.D(a, "shieldAllies"), Cleanse = J.B(a, "cleanse"),
                },
            };
            var q = J.O(o, "quest");
            if (q != null)
                c.Quest = new DragonQuest
                {
                    Text = J.S(q, "text"), Name = J.S(q, "name"), Flavour = J.S(q, "flavour"), Unlock = J.S(q, "unlock"), Wins = J.I(q, "wins"), Streak = J.I(q, "streak"),
                    Losses = J.I(q, "losses"), Low = J.I(q, "low"), Flawless = J.B(q, "flawless"), Gold = J.I(q, "gold"), Three = J.B(q, "three"),
                    StarsRealm = J.S(q, "starsRealm"), StarsCount = J.I(q, "starsCount"), Goal = J.I(q, "goal", 1),
                    Need = J.A(q, "need").Select(x => new Requirement { Trait = J.S(x, "trait"), Count = J.I(x, "count") }).ToList(),
                };
            return c;
        }

        static ItemFx ReadFx(object o) => new ItemFx
        {
            Atk = J.D(o, "atk"), As = J.D(o, "as"), Ab = J.D(o, "ab"), Dmg = J.D(o, "dmg"), Hp = J.D(o, "hp"), Arm = J.D(o, "arm"), Mana = J.D(o, "mana"),
            Ward = J.D(o, "ward"), Crit = J.D(o, "crit"), Dodge = J.D(o, "dodge"), Leech = J.D(o, "leech"), Splash = J.D(o, "splash"), Shield = J.D(o, "shield"), Regen = J.D(o, "regen"),
        };

        // ------------------------------------------------------------ pools, as data.js
        public IEnumerable<Champion> PoolOf(string region, bool riggedOnly = false) =>
            Champions.Where(c => c.Region == region && (!riggedOnly || c.Rigged));
        public IEnumerable<Champion> ShopPoolOf(string region, bool riggedOnly = false) => PoolOf(region, riggedOnly).Where(c => !c.Dragon);
        public IEnumerable<Champion> DragonsOf(string region, bool riggedOnly = false) => PoolOf(region, riggedOnly).Where(c => c.Dragon);
    }
}
