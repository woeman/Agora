// Agora.Core: a player's side of a game. The shop, gold, levels, bench, floor, merging, selling, items and dragon eggs,
// as bestiary/js/main.js and dragons.js do them. No drawing and no input: a Unity view calls these verbs and redraws.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Agora.Core
{
    public sealed class OwnedUnit
    {
        static int nextKey = 1;
        public readonly int Key = nextKey++;
        public string Cid; public int Star = 1;
        public List<string> Items = new List<string>();
        public override string ToString() => Cid + new string('*', Star);
    }

    public sealed class Placed { public OwnedUnit U; public int C, R; }

    public sealed class Egg { public int N; public bool Done; }

    /// <summary>Why a verb did nothing, so the view can say so (the web game shows these as toasts).</summary>
    public enum Refusal { None, NotEnoughGold, BenchFull, MaxLevel, OneDragon, FloorFull, NotYourHalf, Empty }

    public sealed class PlayerState
    {
        public readonly GameData G;
        public readonly string Region;
        public int Hp, Gold, Level, Xp, Streak;
        public bool Locked;
        public string[] Shop;
        public OwnedUnit[] Bench;
        public List<Placed> Board = new List<Placed>();
        public List<string> ItemTray = new List<string>();
        public Dictionary<string, Egg> Eggs = new Dictionary<string, Egg>();
        public readonly Pool Pool;
        public readonly Rng R;
        readonly List<Champion> shopPool;
        public event Action<OwnedUnit> Merged;      // a champion rose a star
        public event Action<int> LevelledUp;

        Rules Ru => G.Rules;

        /// <summary>Start a game, as main.js start(): starting gold and level, one 1-cost champion on the bench, one item.</summary>
        public PlayerState(GameData g, string region, Pool pool, Rng rng, bool riggedOnly = false)
        {
            G = g; Region = region; Pool = pool; R = rng;
            Hp = Ru.StartHp; Gold = Ru.StartGold; Level = Ru.StartLevel;
            Bench = new OwnedUnit[Ru.Bench]; Shop = new string[Ru.ShopSlots];
            shopPool = g.ShopPoolOf(region, riggedOnly).ToList();
            foreach (var d in g.DragonsOf(region, riggedOnly)) Eggs[d.Id] = new Egg();
            var ones = shopPool.Where(c => c.Cost == 1).ToList();
            var first = ones[(int)Math.Floor(R.Next() * ones.Count)].Id; Pool.Take(first);
            Bench[0] = new OwnedUnit { Cid = first };
            ItemTray.Add(Items.RandomComponent(g, R));
            RollShop();
        }

        public IEnumerable<OwnedUnit> All => Bench.Where(u => u != null).Concat(Board.Select(b => b.U));
        public List<string> Hatched => Eggs.Where(e => e.Value.Done).Select(e => e.Key).ToList();
        public int Places(IEnumerable<OwnedUnit> list) => list.Sum(u => G[u.Cid].Dragon ? 2 : 1);
        public int PlacesUsed => Places(Board.Select(b => b.U));

        // ------------------------------------------------------------ the shop
        /// <summary>New cards: unbought ones go back to the pool; a hatched dragon may take a slot from the dragon level.</summary>
        public void RollShop()
        {
            for (int i = 0; i < Shop.Length; i++) if (Shop[i] != null) Pool.Give(Shop[i]);
            var odds = Ru.LevelOdds[Level]; var hatched = Hatched;
            for (int i = 0; i < Shop.Length; i++)
            {
                var dr = Pool.DragonSlot(hatched, Level, R);
                if (dr != null) { Shop[i] = dr; continue; }
                double x = R.Next() * 100; int cost = 1;
                for (int k = 0; k < 5; k++) { if (x < odds[k]) { cost = k + 1; break; } x -= odds[k]; }
                Shop[i] = Pool.Draw(shopPool, cost, R);
            }
        }

        public Refusal Roll() { if (Gold < Ru.RollCost) return Refusal.NotEnoughGold; Gold -= Ru.RollCost; RollShop(); return Refusal.None; }

        public Refusal BuyXp()
        {
            if (Level >= Ru.MaxLevel) return Refusal.MaxLevel;
            if (Gold < Ru.XpCost) return Refusal.NotEnoughGold;
            Gold -= Ru.XpCost; GainXp(Ru.XpPerBuy); return Refusal.None;
        }

        public void GainXp(int n)
        {
            Xp += n;
            while (Level < Ru.MaxLevel && Xp >= Ru.XpNeed[Level]) { Xp -= Ru.XpNeed[Level]; Level++; LevelledUp?.Invoke(Level); }
            if (Level >= Ru.MaxLevel) Xp = 0;
        }

        /// <summary>Buy the card in slot i. A full bench still takes a third copy, since it merges at once.</summary>
        public Refusal Buy(int i)
        {
            var cid = Shop[i]; if (cid == null) return Refusal.Empty;
            var d = G[cid]; if (Gold < d.Cost) return Refusal.NotEnoughGold;
            int slot = Array.IndexOf(Bench, null), copies = All.Count(u => u.Cid == cid && u.Star == 1);
            if (slot < 0 && copies < 2) return Refusal.BenchFull;
            Gold -= d.Cost; Shop[i] = null;
            var u = new OwnedUnit { Cid = cid };
            if (slot >= 0) Bench[slot] = u;
            else { var grown = Bench.ToList(); grown.Add(u); Bench = grown.ToArray(); } // briefly over-full, merge trims it
            Merge(cid);
            return Refusal.None;
        }

        /// <summary>Three alike rise a star (twice if that makes three of the next). Items pass to the risen champion.</summary>
        public void Merge(string cid)
        {
            for (int star = 1; star <= 2; star++)
            {
                var same = All.Where(u => u.Cid == cid && u.Star == star).ToList();
                if (same.Count < 3) continue;
                var three = same.Take(3).ToList();
                var onBoard = Board.FirstOrDefault(b => three.Contains(b.U));
                var bench = Bench.Select(u => three.Contains(u) ? null : u).Take(Ru.Bench).ToList();
                while (bench.Count < Ru.Bench) bench.Add(null);
                Bench = bench.ToArray();
                var up = new OwnedUnit { Cid = cid, Star = star + 1 };
                foreach (var it in three.SelectMany(u => u.Items))
                {
                    var given = Items.Give(G, up.Items, it, out _);
                    if (given != null) up.Items = given; else ItemTray.Add(it);
                }
                Board.RemoveAll(b => three.Contains(b.U));
                if (onBoard != null) Board.Add(new Placed { U = up, C = onBoard.C, R = onBoard.R });
                else Bench[Array.IndexOf(Bench, null)] = up;
                Merged?.Invoke(up);
            }
        }

        public Refusal Sell(OwnedUnit u)
        {
            if (u == null) return Refusal.Empty;
            Gold += Economy.SellValue(G, u.Cid, u.Star);
            Pool.Give(u.Cid, Ru.StarCopies[u.Star]);
            ItemTray.AddRange(u.Items);
            for (int i = 0; i < Bench.Length; i++) if (Bench[i] == u) Bench[i] = null;
            Board.RemoveAll(b => b.U == u);
            return Refusal.None;
        }

        // ------------------------------------------------------------ the floor
        /// <summary>Put a champion on a cell of your half (rows Half..Rows-1), swapping with whoever is there.</summary>
        public Refusal Place(OwnedUnit u, int c, int r)
        {
            if (r < Ru.Half || r >= Ru.Rows || c < 0 || c >= Ru.Cols) return Refusal.NotYourHalf;
            var occ = Board.FirstOrDefault(b => b.C == c && b.R == r);
            var from = Board.FirstOrDefault(b => b.U == u);
            if (from != null) { if (occ != null) { occ.C = from.C; occ.R = from.R; } from.C = c; from.R = r; return Refusal.None; }
            var d = G[u.Cid]; var rest = Board.Where(b => b != occ).ToList();
            if (d.Dragon && rest.Any(b => G[b.U.Cid].Dragon)) return Refusal.OneDragon;
            if (Places(rest.Select(b => b.U).Append(u)) > Level) return Refusal.FloorFull;
            int bi = Array.IndexOf(Bench, u);
            if (bi >= 0) Bench[bi] = occ?.U;
            if (occ != null) Board.Remove(occ);
            Board.Add(new Placed { U = u, C = c, R = r });
            return Refusal.None;
        }

        public Refusal ToBench(OwnedUnit u, int slot)
        {
            var from = Board.FirstOrDefault(b => b.U == u); if (from == null) return Refusal.Empty;
            var here = Bench[slot];
            Board.Remove(from);
            if (here != null) Board.Add(new Placed { U = here, C = from.C, R = from.R });
            Bench[slot] = u;
            return Refusal.None;
        }

        /// <summary>Before a fight: send back what the level no longer allows (to the bench, or sold if it is full).</summary>
        public void TrimBoard()
        {
            while (PlacesUsed > Level)
            {
                var b = Board[Board.Count - 1]; Board.RemoveAt(Board.Count - 1);
                int i = Array.IndexOf(Bench, null);
                if (i >= 0) Bench[i] = b.U; else { Gold += Economy.SellValue(G, b.U.Cid, b.U.Star); Pool.Give(b.U.Cid, Ru.StarCopies[b.U.Star]); }
            }
        }

        public Refusal GiveItem(int trayIndex, OwnedUnit u)
        {
            var given = Items.Give(G, u.Items, ItemTray[trayIndex], out _);
            if (given == null) return Refusal.Empty;
            u.Items = given; ItemTray.RemoveAt(trayIndex);
            return Refusal.None;
        }

        /// <summary>The army for a fight: your floor as battle specs.</summary>
        public List<UnitSpec> Army() => Board.Select(b => new UnitSpec(b.U.Cid, b.U.Star, b.C, b.R, b.U.Items)).ToList();

        // ------------------------------------------------------------ after a fight
        /// <summary>
        /// Settle a round as main.js does after a fight: damage taken (a draw costs the stage's base), the streak (rival rounds only),
        /// income plus wild loot, round XP, a component from wild rounds, then dragon quests. Returns the dragons that hatched.
        /// </summary>
        public List<string> EndRound(int roundIndex, bool rival, string winner, IEnumerable<int> enemySurvivorStars, bool flawless)
        {
            var round = Economy.RoundOf(roundIndex);
            bool won = winner == "A", lost = winner == "B";
            int hurt = won ? 0 : Economy.DamageFor(Ru, round.Stage, lost ? enemySurvivorStars : new int[0]);
            int loot = won && !rival ? Economy.WildLoot(roundIndex) : 0;
            Hp -= hurt;
            if (rival) Streak = won ? Math.Max(1, Streak + 1) : Math.Min(-1, Streak - 1);
            Gold += Economy.Income(Ru, Gold, Streak, won && rival) + loot;
            GainXp(Ru.XpPerRound);
            if (round.Kind == "pve") ItemTray.Add(Items.RandomComponent(G, R));
            var counts = Synergies.Counts(G, Board.Select(b => b.U.Cid)).ToDictionary(k => k.Key, k => k.Value);
            return QuestsAfter(rival, won, lost, counts, flawless);
        }

        /// <summary>dragons.js questsAfter.</summary>
        public List<string> QuestsAfter(bool rival, bool won, bool lost, Dictionary<string, int> counts, bool flawless)
        {
            var hatched = new List<string>();
            bool Meets(DragonQuest q) => q.Need.All(n => (counts.TryGetValue(n.Trait, out var v) ? v : 0) >= n.Count);
            foreach (var kv in Eggs)
            {
                var e = kv.Value; if (e.Done) continue;
                var q = G[kv.Key].Quest; if (q == null) continue;
                if (q.Wins > 0 && rival && won && Meets(q)) e.N++;
                if (q.Streak > 0 && rival) e.N = won && Meets(q) ? e.N + 1 : 0;
                if (q.Losses > 0 && rival) e.N = lost && Meets(q) ? e.N + 1 : 0;
                if (q.Low > 0 && rival && won && Hp <= q.Low) e.N = 1;
                if (q.Flawless && rival && won && flawless) e.N = 1;
                if (q.Gold > 0 && Gold >= q.Gold) e.N = 1;
                if (q.StarsCount > 0) e.N = Math.Max(e.N, Board.Count(b => G[b.U.Cid].Realm == q.StarsRealm && b.U.Star >= 2));
                if (q.Three && All.Any(u => u.Star >= 3)) e.N = 1;
                if (e.N >= q.Goal) { e.N = q.Goal; e.Done = true; hatched.Add(kv.Key); }
            }
            return hatched;
        }
    }
}
