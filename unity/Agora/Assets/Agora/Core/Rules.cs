// Agora.Core rules that aren't the fight: the seeded random stream, the shared pool, items, synergy counts,
// and the round/gold numbers. Each mirrors a web file, named beside it, so the two can be read side by side.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Agora.Core
{
    /// <summary>Same as sim.js rng(): mulberry32. The same seed gives the same draws as the web game.</summary>
    public sealed class Rng
    {
        uint s;
        public Rng(uint seed) { s = seed; }
        public Rng(long seed) { s = unchecked((uint)seed); }
        public uint State => s;
        public double Next()
        {
            unchecked
            {
                s += 0x6D2B79F5;
                uint t = s;
                t = (t ^ (t >> 15)) * (t | 1);
                t ^= t + (t ^ (t >> 7)) * (t | 61);
                return (t ^ (t >> 14)) / 4294967296.0;
            }
        }
        public int Below(int n) => (int)Math.Floor(Next() * n);
    }

    public static class Num
    {
        /// <summary>JavaScript's Math.round: halves go up (C#'s Math.Round rounds halves to even).</summary>
        public static double Round(double x) => Math.Floor(x + 0.5);
    }

    /// <summary>The shared pool (pool.js): copies of each champion left for everyone's shops.</summary>
    public sealed class Pool
    {
        readonly GameData G;
        public readonly Dictionary<string, int> Left = new Dictionary<string, int>();
        public Pool(GameData g, IEnumerable<Champion> champions) { G = g; foreach (var c in champions) Left[c.Id] = g.Rules.Copies[c.Cost]; }
        public int LeftOf(string cid) => Left.TryGetValue(cid, out var n) ? n : 0;
        public int Take(string cid, int n = 1) { int k = Math.Min(n, LeftOf(cid)); Left[cid] = LeftOf(cid) - k; return k; }
        public void Give(string cid, int n = 1) { var cost = G[cid].Cost; Left[cid] = Math.Min(cost < G.Rules.Copies.Length ? G.Rules.Copies[cost] : int.MaxValue, LeftOf(cid) + n); }

        /// <summary>Draw one card of the rolled cost, weighted by copies left; if that cost is dry, the nearest cost that has any.</summary>
        public string Draw(IList<Champion> from, int cost, Rng R)
        {
            foreach (var d in new[] { 0, -1, 1, -2, 2, -3, 3, -4, 4 })
            {
                var opts = from.Where(c => c.Cost == cost + d && LeftOf(c.Id) > 0).ToList();
                if (opts.Count == 0) continue;
                double x = R.Next() * opts.Sum(c => LeftOf(c.Id));
                foreach (var c in opts) { x -= LeftOf(c.Id); if (x < 0) { Take(c.Id); return c.Id; } }
                Take(opts[opts.Count - 1].Id); return opts[opts.Count - 1].Id;
            }
            return null;
        }

        /// <summary>dragons.js dragonSlot: maybe turn a shop slot into a hatched dragon.</summary>
        public string DragonSlot(IList<string> hatched, int level, Rng R)
        {
            if (level < G.Rules.DragonLevel || hatched.Count == 0 || R.Next() >= G.Rules.DragonOdds[level]) return null;
            var opts = hatched.Where(id => LeftOf(id) > 0).ToList();
            if (opts.Count == 0) return null;
            double x = R.Next() * opts.Sum(LeftOf);
            foreach (var id in opts) { x -= LeftOf(id); if (x < 0) { Take(id); return id; } }
            Take(opts[0]); return opts[0];
        }
    }

    /// <summary>items.js: components forge into full items; a champion holds up to three.</summary>
    public static class Items
    {
        public static string Key(string a, string b) => string.CompareOrdinal(a, b) <= 0 ? a + "+" + b : b + "+" + a;
        public static bool IsComponent(GameData g, string id) => g.Items.TryGetValue(id, out var i) && i.IsComponent;
        public static string RandomComponent(GameData g, Rng R) => g.ComponentIds[(int)Math.Floor(R.Next() * g.ComponentIds.Count)];

        /// <summary>Give an item: a component joins a lone component and forges. Returns the new list, or null when there is no room.</summary>
        public static List<string> Give(GameData g, IList<string> items, string id, out string made)
        {
            made = null;
            var l = new List<string>(items ?? new string[0]);
            if (IsComponent(g, id))
            {
                int i = l.FindIndex(x => IsComponent(g, x));
                if (i >= 0) { l[i] = Key(l[i], id); made = l[i]; return l; }
            }
            if (l.Count >= 3) return null;
            l.Add(id); return l;
        }
    }

    /// <summary>Synergy counts (sim.js traitCounts / tierOf). Keeps first-seen order, as the JS object does.</summary>
    public static class Synergies
    {
        public static List<KeyValuePair<string, int>> Counts(GameData g, IEnumerable<string> cids)
        {
            var seen = new HashSet<string>(); var order = new List<string>(); var n = new Dictionary<string, int>();
            foreach (var cid in cids)
            {
                if (!seen.Add(cid)) continue;
                var d = g[cid];
                foreach (var k in d.Traits)
                {
                    if (!g.Synergies.ContainsKey(k)) continue;
                    if (!n.ContainsKey(k)) { n[k] = 0; order.Add(k); }
                    n[k] += d.Dragon && k == d.Realm ? 3 : 1;
                }
            }
            return order.Select(k => new KeyValuePair<string, int>(k, n[k])).ToList();
        }

        public static int Tier(GameData g, string key, int count)
        {
            int t = 0; var th = g.Synergies[key].Thresholds;
            for (int i = 0; i < th.Length; i++) if (count >= th[i]) t = i + 1;
            return t;
        }
    }

    /// <summary>Rounds, gold and damage (lobby.js).</summary>
    public static class Economy
    {
        public struct Round { public int Stage, Step; public string Kind, Label; }

        /// <summary>Stage 1: three wild rounds. From stage 2, seven rounds: three rivals, the carousel, two rivals, a wild round.</summary>
        public static Round RoundOf(int i)
        {
            if (i <= 3) return new Round { Stage = 1, Step = i, Kind = "pve", Label = "1-" + i };
            int k = i - 4, stage = 2 + k / 7, step = 1 + k % 7;
            return new Round { Stage = stage, Step = step, Label = stage + "-" + step, Kind = step == 4 ? "carousel" : step == 7 ? "pve" : "pvp" };
        }

        public static int Income(Rules r, int gold, int streak, bool won)
        {
            int s = Math.Abs(streak), bonus = 0;
            foreach (var x in r.StreakGold) if (s >= x[0]) bonus = Math.Max(bonus, x[1]);
            return r.GoldBase + Math.Min(r.InterestMax, gold / r.InterestPer) + bonus + (won ? r.WinBonus : 0);
        }

        /// <summary>Damage a loser takes: the stage's base plus one per star on each surviving enemy.</summary>
        public static int DamageFor(Rules r, int stage, IEnumerable<int> survivorStars) => r.StageDamage[Math.Min(stage, 7)] + survivorStars.Sum();

        /// <summary>Gold for beating a wild round (lobby.js wildLoot).</summary>
        public static int WildLoot(int i) { var r = RoundOf(i); return r.Stage == 1 ? 1 : 2 + r.Stage / 2; }

        public static int SellValue(GameData g, string cid, int star) => g[cid].Cost * (star == 1 ? 1 : star == 2 ? 3 : 9) - (star > 1 ? 1 : 0);
    }
}
