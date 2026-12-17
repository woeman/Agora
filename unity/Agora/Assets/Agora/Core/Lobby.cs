// Agora.Core: the lobby (bestiary/js/lobby.js). You and seven AI rival keepers share one pool, as in TFT.
// Pure rules: stages and rounds, the rivals' shopping, pairings, their own fights, damage, the carousel and wild rounds.
// Behaviour follows the web game; exact draws differ where the web code shuffles with sort(() => R() - .5).
using System;
using System.Collections.Generic;
using System.Linq;

namespace Agora.Core
{
    public sealed class RosterUnit { public string Cid; public int Star = 1; }

    public sealed class Rival
    {
        public int Id; public RivalDef Def;
        public string Name => Def.Name;
        public int Hp, Gold = 2, Level = 3, Xp, Streak, Out;   // Out: the place it finished in (0 while alive)
        public string Realm, Kind, Egg;
        public List<RosterUnit> Roster = new List<RosterUnit>();
        public bool Alive => Hp > 0;
    }

    public sealed class Pairing { public Rival You; public List<(Rival a, Rival b)> Pairs = new List<(Rival, Rival)>(); public Rival Ghost; }

    public sealed class Lobby
    {
        public readonly GameData G; public readonly string Region; public readonly uint Seed; public readonly Rng R; public readonly Pool Pool;
        public readonly List<Rival> Rivals = new List<Rival>();
        readonly List<Champion> shopPool; readonly List<Champion> dragons;
        List<int> youLast = new List<int>();
        Rules Ru => G.Rules;

        public Lobby(GameData g, string region, Pool pool, uint seed, bool riggedOnly = false)
        {
            G = g; Region = region; Pool = pool; Seed = seed; R = new Rng(seed ^ 0x5bd1e995);
            shopPool = g.ShopPoolOf(region, riggedOnly).ToList(); dragons = g.DragonsOf(region, riggedOnly).ToList();
            var realms = g.Synergies.Values.Where(s => s.Group == "realm" && s.Region == region).Select(s => s.Id).ToList();
            var kinds = g.Synergies.Values.Where(s => s.Group == "kind").Select(s => s.Id).ToList();
            var order = Shuffled(Enumerable.Range(0, g.Rivals.Count).ToList());
            var ones = shopPool.Where(c => c.Cost == 1).ToList();
            for (int i = 0; i < Ru.Players - 1; i++)
            {
                var who = g.Rivals[order[i % order.Count]];
                var r = new Rival { Id = i + 1, Def = who, Hp = Ru.StartHp,
                    Realm = realms.Contains(who.Home) ? who.Home : realms[R.Below(realms.Count)],
                    Kind = !string.IsNullOrEmpty(who.Kind) ? who.Kind : kinds[R.Below(kinds.Count)] };
                var first = ones[R.Below(ones.Count)].Id; if (pool.Take(first) > 0) r.Roster.Add(new RosterUnit { Cid = first });
                Rivals.Add(r);
            }
        }

        List<T> Shuffled<T>(List<T> l) { for (int i = l.Count - 1; i > 0; i--) { int j = R.Below(i + 1); (l[i], l[j]) = (l[j], l[i]); } return l; }
        public List<Rival> Alive => Rivals.Where(r => r.Alive).ToList();
        public Rival ById(int id) => Rivals.FirstOrDefault(r => r.Id == id);

        double Value(Rival r, RosterUnit u)
        {
            var d = G[u.Cid];
            return d.Cost * (u.Star == 1 ? 1 : u.Star == 2 ? 3 : 9) + (d.Realm == r.Realm || d.Kind == r.Kind ? 1.5 : 0) + (r.Roster.Count(x => x.Cid == u.Cid) > 1 ? 1 : 0);
        }

        /// <summary>What a rival fields: its best, up to its level; a dragon takes two places and only one fields.</summary>
        public List<RosterUnit> BoardOf(Rival r)
        {
            int cap = Math.Min(r.Level, Ru.BoardCap), used = 0; bool dragon = false; var o = new List<RosterUnit>();
            foreach (var u in r.Roster.OrderByDescending(u => Value(r, u)))
            {
                var d = G[u.Cid]; int w = d.Dragon ? 2 : 1;
                if (d.Dragon && dragon) continue; if (used + w > cap) continue;
                o.Add(u); used += w; if (d.Dragon) dragon = true;
            }
            return o;
        }

        static void Merge(Rival r)
        {
            for (bool again = true; again;)
            {
                again = false;
                foreach (int star in new[] { 1, 2 })
                    foreach (var grp in r.Roster.Where(u => u.Star == star).GroupBy(u => u.Cid).Where(x => x.Count() >= 3).ToList())
                    {
                        foreach (var u in grp.Take(3).ToList()) r.Roster.Remove(u);
                        r.Roster.Add(new RosterUnit { Cid = grp.Key, Star = star + 1 }); again = true;
                    }
            }
        }

        void GainXp(Rival r, int n) { r.Xp += n; while (r.Level < Ru.MaxLevel && r.Xp >= Ru.XpNeed[r.Level]) { r.Xp -= Ru.XpNeed[r.Level]; r.Level++; } if (r.Level >= Ru.MaxLevel) r.Xp = 0; }

        /// <summary>A rival's turn at the shop: level with the stage, keep gold for interest, buy what fits or pairs, sell the spare.</summary>
        public void RivalShop(Rival r, int stage)
        {
            int target = new[] { 0, 3, 5, 6, 7, 8, 9, 9 }[Math.Min(stage, 7)];
            while (r.Level < target && r.Gold >= Ru.XpCost + (stage >= 3 ? 10 : 0)) { r.Gold -= Ru.XpCost; GainXp(r, Ru.XpPerBuy); }
            int keep = stage <= 2 ? 10 : stage <= 4 ? 30 : r.Hp < 40 ? 0 : 20, rolls = 0;
            for (;;)
            {
                var odds = Ru.LevelOdds[r.Level]; var shop = new string[Ru.ShopSlots];
                for (int i = 0; i < shop.Length; i++)
                {
                    var dr = r.Egg != null ? Pool.DragonSlot(new[] { r.Egg }, r.Level, R) : null;
                    if (dr != null) { shop[i] = dr; continue; }
                    double x = R.Next() * 100; int cost = 1;
                    for (int k = 0; k < 5; k++) { if (x < odds[k]) { cost = k + 1; break; } x -= odds[k]; }
                    shop[i] = Pool.Draw(shopPool, cost, R);
                }
                for (int i = 0; i < shop.Length; i++)
                {
                    var cid = shop[i]; if (cid == null) continue; var d = G[cid];
                    bool fits = d.Dragon || d.Realm == r.Realm || d.Kind == r.Kind, pairs = r.Roster.Any(u => u.Cid == cid && u.Star < 3), room = r.Roster.Count < r.Level + 4;
                    if (r.Gold >= d.Cost && (fits || pairs || r.Roster.Count < r.Level) && (room || pairs)) { r.Gold -= d.Cost; r.Roster.Add(new RosterUnit { Cid = cid }); shop[i] = null; Merge(r); }
                }
                foreach (var cid in shop) if (cid != null) Pool.Give(cid);
                if (r.Gold - Ru.RollCost < keep || rolls >= 6 || r.Gold < 4) break;
                r.Gold -= Ru.RollCost; rolls++;
            }
            while (r.Roster.Count > r.Level + 4)
            {
                var w = r.Roster.OrderBy(u => Value(r, u)).First();
                r.Roster.Remove(w); r.Gold += G[w.Cid].Cost; Pool.Give(w.Cid, Ru.StarCopies[w.Star]);
            }
        }

        // ------------------------------------------------------------ placing an army
        /// <summary>Melee in front, reach behind, ranged on the back row, on the far side (rows 0..Half-1, row 0 the back).</summary>
        public List<UnitSpec> PlaceArmy(IEnumerable<RosterUnit> list)
        {
            int FRONT = Ru.Half - 1, REACH = Ru.Half - 2, BACK = 0, cols = Ru.Cols;
            int Want(RosterUnit a) { int rg = G[a.Cid].Range; return rg >= 3 ? BACK : rg == 2 ? REACH : FRONT; }
            int[] Order(int r) => r == FRONT ? new[] { FRONT, REACH, 1, BACK } : r == REACH ? new[] { REACH, 1, FRONT, BACK } : new[] { BACK, 1, REACH, FRONT };
            var seen = new HashSet<int>(); var o = new List<UnitSpec>();
            foreach (int r in new[] { FRONT, REACH, BACK })
            {
                var l = list.Where(a => Want(a) == r).ToList(); int st = (cols - Math.Min(cols, l.Count)) / 2;
                for (int i = 0; i < l.Count; i++)
                {
                    bool placed = false;
                    foreach (int rr in Order(r).Distinct())
                    {
                        for (int k = 0; k < cols && !placed; k++)
                        {
                            int c = (st + i + k) % cols;
                            if (seen.Add(c + rr * 100)) { o.Add(new UnitSpec(l[i].Cid, l[i].Star, c, rr, new List<string>())); placed = true; }
                        }
                        if (placed) break;
                    }
                }
            }
            return o;
        }

        /// <summary>The same army on the near side (rows Half..Rows-1), for rival-against-rival fights.</summary>
        public List<UnitSpec> Flip(List<UnitSpec> army) => army.Select(a => new UnitSpec(a.Cid, a.Star, a.C, Ru.Rows - 1 - a.R, a.Items)).ToList();

        public List<UnitSpec> WildArmy(int round)
        {
            var rd = Economy.RoundOf(round); var W = new Rng(unchecked(Seed + (uint)round * 104729u));
            int n = rd.Stage == 1 ? 1 + rd.Step : Math.Min(9, 3 + rd.Stage), maxCost = Math.Min(5, rd.Stage), star = rd.Stage >= 5 ? 2 : 1;
            var opts = shopPool.Where(c => c.Cost <= maxCost && c.Cost >= Math.Max(1, maxCost - 2)).ToList();
            var list = new List<RosterUnit>();
            for (int i = 0; i < n; i++) list.Add(new RosterUnit { Cid = opts[W.Below(opts.Count)].Id, Star = rd.Stage >= 6 && W.Next() < .3 ? 3 : star });
            return PlaceArmy(list);
        }

        /// <summary>Rival keepers forge items too: one full item per stage past the first, up to four, on their strongest.</summary>
        public List<UnitSpec> ArmRival(List<UnitSpec> army, int stage, int round)
        {
            var W = new Rng(unchecked(Seed + (uint)round * 101u)); int n = Math.Min(4, stage - 1);
            var order = army.OrderByDescending(a => G[a.Cid].Cost * a.Star).ToList();
            for (int i = 0; i < n && order.Count > 0; i++)
            {
                var u = order[i % Math.Min(order.Count, 2)];
                if (u.Items.Count < 3) u.Items.Add(Items.Key(Items.RandomComponent(G, W), Items.RandomComponent(G, W)));
            }
            return army;
        }

        // ------------------------------------------------------------ pairings and the rivals' own fights
        /// <summary>You meet a rival you haven't met in your last two fights where you can; the rest pair off; an odd one fights a ghost.</summary>
        public Pairing Pairings(bool youAlive)
        {
            var live = Alive.Select(r => r.Id).ToList();
            var mine = live.Where(id => !youLast.Contains(id)).ToList(); if (mine.Count == 0) mine = live;
            var p = new Pairing();
            int you = youAlive && live.Count > 0 ? mine[R.Below(mine.Count)] : 0;
            var rest = Shuffled(live.Where(id => id != you).ToList());
            while (rest.Count >= 2) { var a = rest[rest.Count - 1]; var b = rest[rest.Count - 2]; rest.RemoveRange(rest.Count - 2, 2); p.Pairs.Add((ById(a), ById(b))); }
            if (rest.Count > 0) p.Ghost = ById(rest[0]);
            if (you != 0) { p.You = ById(you); youLast.Insert(0, you); youLast = youLast.Take(Math.Min(2, live.Count - 1)).ToList(); }
            return p;
        }

        public string RivalFight(Rival a, Rival b, int stage, uint seed)
        {
            var A = Flip(PlaceArmy(BoardOf(a))); var B = PlaceArmy(BoardOf(b));
            if (A.Count == 0 || B.Count == 0) return Settle(a, b, A.Count > 0 ? "A" : B.Count > 0 ? "B" : "draw", new int[0], new int[0], stage);
            var F = new Battle(G, A, B, seed).Run();
            return Settle(a, b, F.Winner, F.Units.Where(u => u.Alive && u.Side == 'A').Select(u => u.Star), F.Units.Where(u => u.Alive && u.Side == 'B').Select(u => u.Star), stage);
        }

        string Settle(Rival a, Rival b, string winner, IEnumerable<int> sa, IEnumerable<int> sb, int stage)
        {
            if (winner == "A") { b.Hp -= Economy.DamageFor(Ru, stage, sa); a.Streak = Math.Max(1, a.Streak + 1); b.Streak = Math.Min(-1, b.Streak - 1); }
            else if (winner == "B") { a.Hp -= Economy.DamageFor(Ru, stage, sb); b.Streak = Math.Max(1, b.Streak + 1); a.Streak = Math.Min(-1, a.Streak - 1); }
            else { int d = Ru.StageDamage[Math.Min(stage, 7)]; a.Hp -= d; b.Hp -= d; }
            return winner;
        }

        /// <summary>The odd rival fights a copy of another's board; only the real rival can lose health.</summary>
        public void GhostFight(Rival g, int stage, uint seed)
        {
            var others = Alive.Where(r => r != g).ToList(); if (others.Count == 0) return;
            var src = others[R.Below(others.Count)];
            var copy = new Rival { Id = src.Id, Def = src.Def, Hp = 999, Level = src.Level, Realm = src.Realm, Kind = src.Kind, Roster = src.Roster };
            RivalFight(g, copy, stage, seed);
        }

        /// <summary>Rivals who fall give their champions back to the pool. placeFrom: the place the first to fall takes.</summary>
        public List<Rival> KnockOut(int placeFrom)
        {
            var gone = new List<Rival>();
            foreach (var r in Rivals)
                if (r.Hp <= 0 && r.Out == 0)
                {
                    r.Out = placeFrom; r.Hp = 0; gone.Add(r);
                    foreach (var u in r.Roster) Pool.Give(u.Cid, Ru.StarCopies[u.Star]);
                    r.Roster = new List<RosterUnit>();
                }
            return gone;
        }

        /// <summary>End of a round for every rival: income, round XP and a turn at the shop. From stage 4 one may hatch a dragon out of sight.</summary>
        public void RivalsEndRound(int stage, Dictionary<int, bool> won)
        {
            foreach (var r in Alive)
            {
                if (r.Egg == null && stage >= 4 && dragons.Count > 0 && R.Next() < .12) r.Egg = dragons[R.Below(dragons.Count)].Id;
                r.Gold += Economy.Income(Ru, r.Gold, r.Streak, won.TryGetValue(r.Id, out var w) && w);
                GainXp(r, Ru.XpPerRound); RivalShop(r, stage);
            }
        }

        // ------------------------------------------------------------ the carousel
        /// <summary>Nine champions on the wheel; the lowest health picks first.</summary>
        public List<string> CarouselOffer(int stage)
        {
            var costs = stage <= 2 ? new[] { 1, 1, 1, 2, 2, 2, 3, 3, 3 } : stage <= 3 ? new[] { 2, 2, 2, 3, 3, 3, 4, 4, 4 } : new[] { 3, 3, 3, 4, 4, 4, 4, 5, 5 };
            var offer = new List<string>();
            foreach (int cost in costs) { var cid = Pool.Draw(shopPool, cost, R); if (cid != null) offer.Add(cid); }
            return offer;
        }

        /// <summary>Who picks in what order: rival ids, with 0 for you.</summary>
        public List<int> CarouselOrder(int youHp)
        {
            var list = Alive.Select(r => (id: r.Id, hp: (double)r.Hp + R.Next() * .5)).ToList();
            if (youHp > 0) list.Add((0, youHp + R.Next() * .5));
            return list.OrderBy(x => x.hp).Select(x => x.id).ToList();
        }

        public string RivalPick(Rival r, List<string> offer)
        {
            if (offer.Count == 0) return null;
            double Score(string cid) { var d = G[cid]; return d.Cost + (d.Realm == r.Realm || d.Kind == r.Kind ? 3 : 0) + (r.Roster.Any(u => u.Cid == cid) ? 2 : 0) + R.Next(); }
            var pick = offer.Select(c => (c, s: Score(c))).OrderByDescending(x => x.s).First().c;
            offer.Remove(pick); r.Roster.Add(new RosterUnit { Cid = pick }); Merge(r);
            return pick;
        }
    }
}
