// Agora.Core: a whole match. You and seven rival keepers share one pool, through stages and rounds, to the last one standing.
// A port of bestiary/modes/js/agora/rules.js, the web game's current rules. The Agora-modes layers are in MatchLayers.cs.
// Pure rules: no scenes and no time. A view calls the verbs (Buy, Place, StartFight...), reads the public state and
// drains Events for what to show. The same seed and the same choices give the same match as the web game
// (unity/CoreTests replays whole web matches and checks every round).
//
// The flow of one round:  answer every Pending choice, shop and place;  var f = m.StartFight();  if f is null it was
// the carousel round and the match has moved on;  otherwise run f.B with Step(dt) until f.B.Over, then m.FinishFight().
//
// PlayerState is the older standalone Bestiary shop (bench of 8, 4 starting gold). Match has its own players because
// the current game differs: a bench of 9, 2 starting gold, and sold creatures' items split back into components.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Agora.Core
{
    public sealed class MatchSetup
    {
        public string[] Layers = new string[0];   // see MatchData / modes.json presets; empty is Classic
        public string Region = "mideast", Name = "You";
        public uint Seed = 1;
        public bool Quick;          // four keepers, 32 health, faster levels
        public bool PrototypeGame;  // the first counsel is offered at once instead of at 2-1
        public bool Relaxed;        // practice: more gold
        public bool Sundering;      // fought at the Sundering; changes the arena, never the rules
        public bool FullRoster;     // every creature, not only those with an animated model
    }

    public sealed class MatchUnit
    {
        public int Uid, Star = 1, C = -1, R = -1; public string Cid; public List<string> Items = new List<string>();
        public override string ToString() => Cid + "*" + Star;
    }

    public sealed class RelicHeld { public string Id; public int? Uid; public int Opens; public bool Opened; }
    public sealed class HomeTile { public string Land; public int N; }

    public sealed class MatchPlayer
    {
        public int Id, Hp, Gold, Level = 3, Xp, Streak, PvpWins, FreeRolls, Ore, Fish, Spent, SpentLast, UsedMoveAt = -9, TripodStage, Out;
        public string Name, Title, Style = "", Kind, Realm, Egg, Blessing, Statesman, Focus, Last; public bool Bot, Locked, GreatOffered;
        public RivalKeeper Keeper;
        public List<MatchUnit> Board = new List<MatchUnit>(), Bench = new List<MatchUnit>();
        /// <summary>A rival's creatures, floor and bench together; what it fields is Match.Fielded(p).</summary>
        public List<MatchUnit> Roster = new List<MatchUnit>();
        public List<string> Shop = new List<string>(), Tray = new List<string>(), Counsel = new List<string>();
        public List<RelicHeld> Relics = new List<RelicHeld>();
        public List<HomeTile> Tiles = new List<HomeTile>();
        public List<int> Recent = new List<int>();
        public bool Alive => Hp > 0;
        public IEnumerable<MatchUnit> Owned => Board.Concat(Bench).Concat(Roster);
    }

    /// <summary>Something to show, in order. T: round, buy, sell, merge, level, gold, hurt, out, hatch, loot, carousel, log, over.</summary>
    public sealed class MatchEvent
    {
        public string T, Cid = "", Text = ""; public int P, N;
        public override string ToString() => $"{T} p{P} {Cid} {N} {Text}";
    }

    public sealed class CarouselOffer { public string Cid, Item; }

    /// <summary>A choice the player must make before the round goes on. Answer it with Match.Answer.</summary>
    public sealed class Choice
    {
        public string Kind, Title;                                    // blessing, counsel, relic, statesman, tile, carousel, senate
        public List<string> Options = new List<string>();             // ids, for the first four kinds
        public List<CarouselOffer> Carousel; public List<HomeTile> Tiles; public List<Law> Laws; public Bribe Bribe;
    }

    public sealed class MatchFight { public Battle B; public int? Opponent; public string Kind; }
    public sealed class FightResult { public bool Won, Lost; public int Damage, Gold; public int? Opponent; public string Kind; public List<string> Loot = new List<string>(), Hatched = new List<string>(); }
    public sealed class FightRecord { public string Round; public bool Won, Lost; public int Damage; public int? Opponent; }
    public sealed class MatchOver { public int Place; public bool Won; }

    public sealed partial class Match
    {
        public readonly GameData G; public readonly MatchData D; public readonly MatchSetup Setup; public readonly Rng R; public readonly Pool Pool;
        public readonly List<MatchPlayer> Players = new List<MatchPlayer>();
        public readonly Dictionary<string, Egg> Eggs = new Dictionary<string, Egg>();
        public readonly List<Choice> Pending = new List<Choice>();
        public readonly List<MatchEvent> Events = new List<MatchEvent>();
        public readonly List<FightRecord> History = new List<FightRecord>();
        public readonly string Home; public readonly int StartHp;
        public string Region; public int Round = 1; public MatchFight Fight; public MatchOver Over;
        public List<KeyValuePair<string, int>> LastIncome = new List<KeyValuePair<string, int>>();
        readonly HashSet<string> on; readonly List<Champion> roster; int nextUid = 1, stageSeen;
        List<MatchPlayer> carouselAfter = new List<MatchPlayer>();

        public MatchPlayer You => Players[0];
        public bool On(string layer) => on.Contains(layer);
        public Economy.Round Now => Economy.RoundOf(Round);
        public List<MatchPlayer> Alive() => Players.Where(p => p.Alive).ToList();
        public List<MatchPlayer> Rivals() => Players.Where(p => p.Bot && p.Alive).ToList();
        Rules Ru => G.Rules;

        // ------------------------------------------------------------ a new match
        public Match(GameData g, MatchData d, MatchSetup setup)
        {
            G = g; D = d; Setup = setup; on = new HashSet<string>(setup.Layers ?? new string[0]); R = new Rng(setup.Seed);
            Home = Region = d.Regions.Contains(setup.Region) ? setup.Region : "mideast";
            roster = g.Champions.Where(c => setup.FullRoster || c.Rigged).ToList();
            Pool = new Pool(g, roster);
            StartHp = setup.Quick ? 32 : On("odyssey") ? d.OdysseyHp : Ru.StartHp;
            NewEggs(Home);
            var order = Shuffle(Enumerable.Range(0, d.Rivals.Count)); var kinds = KeysOf("kind");
            Players.Add(NewPlayer(0, setup.Name, "", false));
            int seats = setup.Quick ? 4 : Ru.Players;
            for (int i = 1; i < seats; i++)
            {
                var w = d.Rivals[order[(i - 1) % d.Rivals.Count]]; var p = NewPlayer(i, w.Name, w.Title, true);
                p.Keeper = w; p.Style = w.Style; p.Kind = w.Kind != "" ? w.Kind : Pick(kinds);
                var realms = RealmsOf(Region); p.Realm = realms.Contains(w.Home) ? w.Home : Pick(realms);
                Players.Add(p);
            }
            foreach (var w in d.Wonders) Wonders[w.Id] = new WonderState();
            // everyone starts with one one-cost creature; you also get an item component
            foreach (var p in Players)
            {
                var cid = Pick(ShopPool(Home).Where(c => c.Cost == 1).ToList()).Id;
                if (Pool.Take(cid) > 0) (p.Bot ? p.Roster : p.Bench).Add(NewUnit(cid));
                if (!p.Bot) p.Tray.Add(Items.RandomComponent(g, R));
            }
            StartRound();
        }

        MatchPlayer NewPlayer(int id, string name, string title, bool bot) => new MatchPlayer
        { Id = id, Name = name, Title = title, Bot = bot, Hp = StartHp, Gold = (Setup.Quick ? 5 : 2) + (!bot && Setup.Relaxed ? 4 : 0) };
        MatchUnit NewUnit(string cid) => new MatchUnit { Uid = nextUid++, Cid = cid };
        void NewEggs(string region) { foreach (var c in roster) if (c.Dragon && c.Region == region) Eggs[c.Id] = new Egg(); }

        T Pick<T>(IList<T> list) => list[R.Below(list.Count)];
        static T Pick<T>(Rng r, IList<T> list) => list[r.Below(list.Count)];
        List<T> Shuffle<T>(IEnumerable<T> list)
        {
            var a = list.ToList();
            for (int i = a.Count - 1; i > 0; i--) { int j = R.Below(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
            return a;
        }
        List<string> KeysOf(string group) => G.Synergies.Values.Where(s => s.Group == group).Select(s => s.Id).ToList();
        List<string> RealmsOf(string region) => G.Synergies.Values.Where(s => s.Group == "realm" && s.Region == region).Select(s => s.Id).ToList();
        void Emit(string t, MatchPlayer p = null, int n = 0, string cid = "", string text = "") => Events.Add(new MatchEvent { T = t, P = p?.Id ?? 0, N = n, Cid = cid, Text = text });
        void Say(string text) => Emit("log", null, 0, "", text);

        /// <summary>
        /// What the shop draws from. A region needs 15 creatures and every cost to stock its own shop; until enough of its models
        /// are rigged, visitors from the other regions fill in.
        /// </summary>
        public List<Champion> ShopPool(string region)
        {
            var native = roster.Where(c => c.Region == region && !c.Dragon).ToList();
            bool full = native.Count >= 15 && Enumerable.Range(1, 5).All(k => native.Any(c => c.Cost == k));
            return full || Setup.FullRoster ? native : roster.Where(c => !c.Dragon).ToList();
        }

        // ------------------------------------------------------------ the shop
        string DrawCard(int cost)
        {
            var list = ShopPool(Region);
            foreach (var d in new[] { 0, -1, 1, -2, 2, -3, 3, -4, 4 })
            {
                var opts = list.Where(c => c.Cost == cost + d && Pool.LeftOf(c.Id) > 0).ToList(); if (opts.Count == 0) continue;
                double x = R.Next() * opts.Sum(c => Pool.LeftOf(c.Id));
                foreach (var c in opts) { x -= Pool.LeftOf(c.Id); if (x < 0) { Pool.Take(c.Id); return c.Id; } }
                Pool.Take(opts[0].Id); return opts[0].Id;
            }
            return null;
        }
        int DrawCost(int level)
        {
            var odds = Ru.LevelOdds[Math.Max(1, Math.Min(Ru.MaxLevel, level))]; double x = R.Next() * 100;
            for (int i = 0; i < 5; i++) { if (x < odds[i]) return i + 1; x -= odds[i]; }
            return 1;
        }
        void ReturnShop(MatchPlayer p) { foreach (var cid in p.Shop) if (cid != null) Pool.Give(cid); p.Shop.Clear(); }
        void FillShop(MatchPlayer p)
        {
            ReturnShop(p);
            var eggs = p.Bot ? (p.Egg != null ? new List<string> { p.Egg } : new List<string>()) : Eggs.Where(e => e.Value.Done).Select(e => e.Key).ToList();
            for (int i = 0; i < D.Shop; i++) p.Shop.Add(Pool.DragonSlot(eggs, p.Level, R) ?? DrawCard(DrawCost(p.Level)));
        }

        public int RollCost(MatchPlayer p) => p.FreeRolls > 0 ? 0 : LawIs("conscription") ? 1 : D.Roll;
        public int SellValue(MatchUnit u) => (On("mercantile") ? PriceOf(u.Cid) : G[u.Cid].Cost) * Ru.StarCopies[u.Star] - (u.Star > 1 ? 1 : 0);
        public bool BenchFull(MatchPlayer p) => p.Bench.Count >= D.Bench;

        /// <summary>Why buying this slot would fail, or None.</summary>
        public Refusal CanBuy(int slot, MatchPlayer p = null)
        {
            p = p ?? You; var cid = slot >= 0 && slot < p.Shop.Count ? p.Shop[slot] : null; if (cid == null) return Refusal.Empty;
            if (p.Gold < PriceOf(cid)) return Refusal.NotEnoughGold;
            return p.Bot || !BenchFull(p) || p.Owned.Count(u => u.Cid == cid && u.Star == 1) >= 2 ? Refusal.None : Refusal.BenchFull;
        }
        public Refusal Buy(int slot) => Buy(slot, You);
        Refusal Buy(int slot, MatchPlayer p)
        {
            var no = CanBuy(slot, p); if (no != Refusal.None) return no;
            var cid = p.Shop[slot]; int cost = PriceOf(cid); p.Gold -= cost; p.Spent += cost; p.Shop[slot] = null;
            (p.Bot ? p.Roster : p.Bench).Add(NewUnit(cid));
            if (!p.Bot) Emit("buy", p, cost, cid);
            Merge(p, cid); return Refusal.None;
        }
        public Refusal Sell(int uid) => Sell(uid, You);
        Refusal Sell(int uid, MatchPlayer p)
        {
            var u = p.Owned.FirstOrDefault(x => x.Uid == uid); if (u == null) return Refusal.Empty;
            int value = SellValue(u); p.Gold += value; Pool.Give(u.Cid, Ru.StarCopies[u.Star]);
            if (!p.Bot) { foreach (var it in u.Items) p.Tray.AddRange(it.Split('+')); Emit("sell", p, value, u.Cid); }
            foreach (var r in p.Relics) if (r.Uid == uid) r.Uid = null;
            Remove(p, u); return Refusal.None;
        }
        public Refusal Roll()
        {
            var p = You; int c = RollCost(p); if (p.Gold < c) return Refusal.NotEnoughGold;
            if (p.FreeRolls > 0) p.FreeRolls--; else { p.Gold -= c; p.Spent += c; }
            FillShop(p); return Refusal.None;
        }
        public Refusal BuyXp()
        {
            var p = You; if (p.Level >= Ru.MaxLevel) return Refusal.MaxLevel; if (p.Gold < D.XpBuy) return Refusal.NotEnoughGold;
            p.Gold -= D.XpBuy; p.Spent += D.XpBuy; AddXp(p, Ru.XpPerBuy); return Refusal.None;
        }
        public void ToggleLock() { You.Locked = !You.Locked; }
        void AddXp(MatchPlayer p, int n)
        {
            p.Xp += n;
            while (p.Level < Ru.MaxLevel && p.Xp >= Ru.XpNeed[p.Level]) { p.Xp -= Ru.XpNeed[p.Level]; p.Level++; if (!p.Bot) Emit("level", p, p.Level); }
            if (p.Level >= Ru.MaxLevel) p.Xp = 0;
        }
        static void Remove(MatchPlayer p, MatchUnit u) { p.Board.Remove(u); p.Bench.Remove(u); p.Roster.Remove(u); }

        // three alike make one a star higher; items move to it, and what it cannot hold goes to the tray
        void Merge(MatchPlayer p, string cid)
        {
            for (bool again = true; again;)
            {
                again = false;
                for (int star = 1; star <= 2; star++)
                {
                    var three = p.Owned.Where(u => u.Cid == cid && u.Star == star).Take(3).ToList(); if (three.Count < 3) continue;
                    var keep = three.FirstOrDefault(p.Board.Contains) ?? three[0]; var items = three.SelectMany(u => u.Items).ToList();
                    foreach (var u in three) if (u != keep) Remove(p, u);
                    keep.Star = star + 1; keep.Items = new List<string>();
                    foreach (var it in items) { var l = Items.Give(G, keep.Items, it, out _); if (l != null) keep.Items = l; else if (!p.Bot) p.Tray.Add(it); }
                    if (!p.Bot) { Emit("merge", p, keep.Star, cid); Say($"{G[cid].Name} rose to {new string('★', keep.Star)}."); }
                    again = true;
                }
            }
        }

        // ------------------------------------------------------------ your floor: rows Half..Rows-1
        public int Weight(string cid) => G[cid].Dragon ? 2 : 1;
        public int Places(IEnumerable<MatchUnit> units) => units.Sum(u => Weight(u.Cid));

        /// <summary>Whether a creature may go to a cell, without moving it. Use it to light up cells while dragging.</summary>
        public Refusal CanPlace(int uid, int c, int r)
        {
            var p = You; var u = p.Owned.FirstOrDefault(x => x.Uid == uid);
            if (u == null) return Refusal.Empty;
            if (r < Ru.Half || r >= Ru.Rows || c < 0 || c >= Ru.Cols) return Refusal.NotYourHalf;
            if (!p.Bench.Contains(u)) return Refusal.None;
            var there = p.Board.FirstOrDefault(x => x.C == c && x.R == r);
            if (G[u.Cid].Dragon && p.Board.Any(x => G[x.Cid].Dragon && x != there)) return Refusal.OneDragon;
            return Places(p.Board) + Weight(u.Cid) - (there != null ? Weight(there.Cid) : 0) > p.Level ? Refusal.FloorFull : Refusal.None;
        }
        /// <summary>Put a creature on a cell of your half, swapping with whoever stands there.</summary>
        public Refusal Place(int uid, int c, int r)
        {
            var no = CanPlace(uid, c, r); if (no != Refusal.None) return no;
            var p = You; var u = p.Owned.First(x => x.Uid == uid); var there = p.Board.FirstOrDefault(x => x.C == c && x.R == r && x != u);
            if (p.Bench.Remove(u))
            {
                if (there != null) { p.Board.Remove(there); there.C = there.R = -1; p.Bench.Add(there); }
                p.Board.Add(u);
            }
            else if (there != null) { there.C = u.C; there.R = u.R; }
            u.C = c; u.R = r; return Refusal.None;
        }
        public Refusal ToBench(int uid)
        {
            var p = You; var u = p.Board.FirstOrDefault(x => x.Uid == uid); if (u == null) return Refusal.Empty; if (BenchFull(p)) return Refusal.BenchFull;
            p.Board.Remove(u); u.C = u.R = -1; p.Bench.Add(u); return Refusal.None;
        }
        /// <summary>Fill empty places from the bench, best first, into the rows their range wants.</summary>
        public void AutoPlace()
        {
            var p = You;
            foreach (var u in p.Bench.OrderByDescending(u => G[u.Cid].Cost * Ru.StarCopies[u.Star]).ToList())
            {
                var d = G[u.Cid]; if (Places(p.Board) + Weight(u.Cid) > p.Level) continue;
                if (d.Dragon && p.Board.Any(x => G[x.Cid].Dragon)) continue;
                int want = d.Range >= 3 ? Ru.Rows - 1 : d.Range == 2 ? Ru.Rows - 2 : Ru.Half;
                var rows = new[] { want }.Concat(Enumerable.Range(Ru.Half, Ru.Rows - Ru.Half).Where(r => r != want));
                var cell = rows.SelectMany(r => new[] { 3, 2, 4, 1, 5, 0, 6 }.Select(c => (c, r))).Where(x => !p.Board.Any(b => b.C == x.c && b.R == x.r)).Take(1).ToList();
                if (cell.Count > 0) Place(u.Uid, cell[0].c, cell[0].r);
            }
        }
        /// <summary>Give a tray item to a creature. <paramref name="made"/> is the full item it forged, if any.</summary>
        public Refusal GiveItem(int trayIndex, int uid, out string made)
        {
            made = null; var p = You; var u = p.Owned.FirstOrDefault(x => x.Uid == uid); if (u == null || trayIndex < 0 || trayIndex >= p.Tray.Count) return Refusal.Empty;
            var l = Items.Give(G, u.Items, p.Tray[trayIndex], out made); if (l == null) return Refusal.Empty;
            u.Items = l; p.Tray.RemoveAt(trayIndex); return Refusal.None;
        }

        // ------------------------------------------------------------ rounds
        void StartRound()
        {
            var rd = Now; int st = rd.Stage; var me = You; Emit("round", null, Round, "", rd.Label);
            LayersAtRoundStart(rd);
            if (rd.Kind == "carousel")
            {
                var costs = st <= 2 ? new[] { 1, 1, 1, 2, 2, 2, 3, 3, 3 } : st <= 3 ? new[] { 2, 2, 2, 3, 3, 3, 4, 4, 4 } : new[] { 3, 3, 3, 4, 4, 4, 4, 5, 5 };
                var offer = costs.Select(DrawCard).Where(c => c != null).ToList().Select(cid => new CarouselOffer { Cid = cid, Item = Items.RandomComponent(G, R) }).ToList();
                // lowest health picks first; ties go to the luck of the draw
                var order = JsSort.By(Alive(), (a, b) => a.Hp != b.Hp ? a.Hp - b.Hp : R.Next() - .5); int mine = order.IndexOf(me);
                foreach (var p in mine < 0 ? order : order.Take(mine).ToList()) if (p.Bot) BotCarousel(p, offer);
                carouselAfter = me.Alive ? order.Skip(mine + 1).Where(p => p.Bot).ToList() : new List<MatchPlayer>();
                if (me.Alive && offer.Count > 0) Pending.Add(new Choice { Kind = "carousel", Title = "The carousel", Carousel = offer });
                else FinishCarousel(offer);
                if (On("mythic") && (st == 2 || st == 4 || st == 6)) OfferRelics();
            }
            foreach (var p in Alive()) if (!(p == me && me.Locked && me.Shop.Count > 0)) FillShop(p);
            me.Locked = false; me.FreeRolls = me.Relics.Any(r => r.Id == "tripod") ? 1 : 0;
            me.SpentLast = me.Spent; me.Spent = 0;
        }

        /// <summary>Answer the first Pending choice by its place in the list (carousel, tile, or an id in Options).</summary>
        public bool Answer(int index)
        {
            if (Pending.Count == 0 || index < 0) return false;
            var q = Pending[0]; var me = You;
            if (q.Kind == "carousel")
            {
                if (index >= q.Carousel.Count) return false;
                var o = q.Carousel[index];
                if (BenchFull(me)) { me.Gold += G[o.Cid].Cost; Pool.Give(o.Cid); } else { me.Bench.Add(NewUnit(o.Cid)); Merge(me, o.Cid); }
                me.Tray.Add(o.Item); Emit("carousel", me, 0, o.Cid); q.Carousel.RemoveAt(index); FinishCarousel(q.Carousel);
            }
            else if (q.Kind == "tile") { if (index >= q.Tiles.Count) return false; me.Tiles.Add(q.Tiles[index]); Say($"Your home tile: {D.LandOf(q.Tiles[index].Land).Name} {q.Tiles[index].N}."); }
            else if (q.Kind == "senate") return Answer(new SenateChoice { Law = index });
            else { if (index >= q.Options.Count) return false; TakeOption(q.Kind, q.Options[index]); }
            Pending.RemoveAt(0); return true;
        }
        void FinishCarousel(List<CarouselOffer> offer)
        {
            foreach (var p in carouselAfter) BotCarousel(p, offer);
            carouselAfter = new List<MatchPlayer>(); foreach (var o in offer) Pool.Give(o.Cid); offer.Clear();
        }
        void BotCarousel(MatchPlayer p, List<CarouselOffer> offer)
        {
            if (offer.Count == 0) return;
            double Score(CarouselOffer o) => G[o.Cid].Cost + (Fits(p, o.Cid) ? 3 : 0) + (p.Roster.Any(u => u.Cid == o.Cid) ? 2 : 0) + R.Next();
            var best = JsSort.By(offer, (a, b) => { double sb = Score(b); return sb - Score(a); })[0]; offer.Remove(best);
            var mine = NewUnit(best.Cid); string extra = Items.Key(Items.RandomComponent(G, R), Items.RandomComponent(G, R)); if (R.Next() < .5) mine.Items.Add(extra);
            p.Roster.Add(mine); Emit("carousel", p, 0, best.Cid); Merge(p, best.Cid);
        }

        // ------------------------------------------------------------ armies
        bool Fits(MatchPlayer p, string cid) => G[cid].Realm == p.Realm || G[cid].Kind == p.Kind;
        double Worth(MatchPlayer p, MatchUnit u) => G[u.Cid].Cost * Ru.StarCopies[u.Star] + (Fits(p, u.Cid) ? 1.5 : 0);
        /// <summary>What a player has on the floor: your board, or a rival's best creatures up to its level, for scouting.</summary>
        public List<MatchUnit> Fielded(MatchPlayer p)
        {
            if (!p.Bot) return p.Board;
            var best = new List<MatchUnit>(); int used = 0; bool dragon = false;
            foreach (var u in p.Roster.OrderByDescending(u => Worth(p, u)))
            {
                bool d = G[u.Cid].Dragon; int w = Weight(u.Cid); if (d && dragon || used + w > p.Level) continue;
                best.Add(u); used += w; dragon |= d;
            }
            return best;
        }
        static List<UnitSpec> Specs(IEnumerable<MatchUnit> units) => units.Select(u => new UnitSpec(u.Cid, u.Star, u.C, u.R, u.Items) { Source = u.Uid }).ToList();
        public List<UnitSpec> ArmyOf(MatchPlayer p) => p.Bot ? Arrange(Specs(Fielded(p))) : Specs(p.Board);

        /// <summary>Stand an army on the far half (lobby.js placeArmy): melee in front, reach behind, ranged at the back.</summary>
        public List<UnitSpec> Arrange(List<UnitSpec> list)
        {
            int front = Ru.Half - 1, reach = Ru.Half - 2, back = 0; var seen = new HashSet<(int, int)>(); var placed = new List<UnitSpec>();
            int Want(UnitSpec a) { int rg = G[a.Cid].Range; return rg >= 3 ? back : rg == 2 ? reach : front; }
            foreach (var row in new[] { front, reach, back })
            {
                var l = list.Where(a => Want(a) == row).ToList(); int st = (Ru.Cols - Math.Min(Ru.Cols, l.Count)) / 2;
                var order = (row == front ? new[] { front, reach, 1, back } : row == reach ? new[] { reach, 1, front, back } : new[] { back, 1, reach, front }).Distinct().ToList();
                for (int i = 0; i < l.Count; i++)
                    foreach (var cell in order.SelectMany(r => Enumerable.Range(0, Ru.Cols).Select(k => ((st + i + k) % Ru.Cols, r))))
                        if (seen.Add(cell)) { placed.Add(new UnitSpec(l[i].Cid, l[i].Star, cell.Item1, cell.Item2, l[i].Items) { Source = l[i].Source }); break; }
            }
            return placed;
        }
        List<UnitSpec> Flip(List<UnitSpec> army) { foreach (var a in army) a.R = Ru.Rows - 1 - a.R; return army; }
        List<UnitSpec> WildArmy()
        {
            var rd = Now; var r = new Rng((long)Setup.Seed + Round * 104729L); int st = rd.Stage;
            int n = st == 1 ? 1 + rd.Step : Math.Min(9, 3 + st), max = Math.Min(5, st), star = st >= 5 ? 2 : 1;
            var opts = ShopPool(Region).Where(c => c.Cost <= max && c.Cost >= Math.Max(1, max - 2)).ToList(); var army = new List<UnitSpec>();
            for (int i = 0; i < n; i++) { var cid = Pick(r, opts).Id; army.Add(new UnitSpec(cid, st >= 6 && r.Next() < .3 ? 3 : star, 0, 0)); }
            return Arrange(army);
        }

        Battle MakeBattle(MatchPlayer a, List<UnitSpec> aSpecs, MatchPlayer b, List<UnitSpec> bSpecs, long seed)
        {
            var B = new Battle(G, aSpecs, bSpecs, unchecked((uint)seed));
            ApplyLayers(B, 'A', a, aSpecs); ApplyLayers(B, 'B', b, bSpecs);
            foreach (var u in B.Units) u.Mana = Math.Min(u.Mana, u.MaxMana);
            return B;
        }

        // ------------------------------------------------------------ fights
        /// <summary>Begin this round's fight, or play out the carousel round and return null. Also null while a choice is Pending.</summary>
        public MatchFight StartFight()
        {
            if (Pending.Count > 0 || Over != null || Fight != null) return null;
            var rd = Now; var me = You;
            if (rd.Kind == "carousel") { EndRound(false); return null; }
            if (me.Board.Count == 0) AutoPlace();
            var mine = Specs(me.Board); MatchPlayer opp = null; List<UnitSpec> theirs;
            if (rd.Kind == "pve") theirs = WildArmy();
            else
            {
                // someone you haven't met in your last two fights, where there is one
                var live = Rivals(); var opts = live.Where(p => !me.Recent.Contains(p.Id)).ToList(); if (opts.Count == 0) opts = live;
                opp = Pick(opts); me.Recent = new[] { opp.Id }.Concat(me.Recent).Take(Math.Min(2, live.Count - 1)).ToList();
                theirs = ArmyOf(opp);
            }
            return Fight = new MatchFight { B = MakeBattle(me, mine, opp, theirs, Setup.Seed + Round * 7919L), Opponent = opp?.Id, Kind = rd.Kind };
        }

        /// <summary>Settle your fight (running out whatever is left of it), play the rivals' fights, pay everyone and start the next round.</summary>
        public FightResult FinishFight()
        {
            var F = Fight; if (F == null) return null; if (!F.B.Over) F.B.Run();
            int st = Now.Stage; var me = You; bool won = F.B.Winner == "A", lost = F.B.Winner == "B"; string label = Now.Label;
            List<int> Stars(char sd) => F.B.Units.Where(u => u.Alive && u.Side == sd).Select(u => u.Star).ToList();
            var res = new FightResult { Won = won, Lost = lost, Kind = F.Kind, Opponent = F.Opponent };
            int Hurt(int d) { d = LawDamage(d); me.Hp -= d; Emit("hurt", me, d); return d; }
            int stageBase = Ru.StageDamage[Math.Min(st, 7)];
            if (F.Kind == "pve")
            {
                if (lost) res.Damage = Hurt(Math.Max(1, Economy.DamageFor(Ru, Math.Max(st, 2), Stars('B')) - 2));
                int n = won && st > 1 ? 2 + st / 2 : 1;
                for (int i = 0; i < n; i++) { var it = Items.RandomComponent(G, R); me.Tray.Add(it); res.Loot.Add(it); Emit("loot", me, 0, it); }
                if (won && st >= 2) { me.Gold += 2; res.Gold = 2; }
            }
            else
            {
                var opp = Players[F.Opponent.Value];
                if (won) { opp.Hp -= Economy.DamageFor(Ru, st, Stars('A')); Streaks(me, opp); me.PvpWins++; opp.Last = "lost"; }
                else if (lost) { res.Damage = Hurt(Economy.DamageFor(Ru, st, Stars('B'))); Streaks(opp, me); opp.Last = "won"; }
                else { res.Damage = Hurt(stageBase); opp.Hp -= stageBase; }
            }
            me.Last = won ? "won" : lost ? "lost" : "draw";
            LayersAfterFight(won);
            bool flawless = won && Stars('A').Count == F.B.Units.Count(u => u.Side == 'A');
            res.Hatched = QuestsAfter(F.Kind == "pvp", won, lost, flawless);
            foreach (var id in res.Hatched) { Emit("hatch", me, 0, id); Say($"{G[id].Name}’s egg hatches. From level {Ru.DragonLevel} it can turn up in your shop."); }
            OfferGreatStatesman();
            History.Add(new FightRecord { Round = label, Won = won, Lost = lost, Damage = res.Damage, Opponent = F.Opponent });
            Fight = null; EndRound(won); return res;
        }
        static void Streaks(MatchPlayer winner, MatchPlayer loser) { winner.Streak = Math.Max(1, winner.Streak + 1); loser.Streak = Math.Min(-1, loser.Streak - 1); }

        // dragons.js questsAfter, for your eggs
        List<string> QuestsAfter(bool rival, bool won, bool lost, bool flawless)
        {
            var me = You; var counts = Synergies.Counts(G, me.Board.Select(u => u.Cid)).ToDictionary(k => k.Key, k => k.Value); var hatched = new List<string>();
            foreach (var kv in Eggs)
            {
                var e = kv.Value; var q = G[kv.Key].Quest; if (e.Done || q == null) continue;
                bool meets = q.Need.All(n => (counts.TryGetValue(n.Trait, out var v) ? v : 0) >= n.Count);
                if (q.Wins > 0 && rival && won && meets) e.N++;
                if (q.Streak > 0 && rival) e.N = won && meets ? e.N + 1 : 0;
                if (q.Losses > 0 && rival) e.N = lost && meets ? e.N + 1 : 0;
                if (q.Low > 0 && rival && won && me.Hp <= q.Low) e.N = 1;
                if (q.Flawless && rival && won && flawless) e.N = 1;
                if (q.Gold > 0 && me.Gold >= q.Gold) e.N = 1;
                if (q.StarsCount > 0) e.N = Math.Max(e.N, me.Board.Count(u => G[u.Cid].Realm == q.StarsRealm && u.Star >= 2));
                if (q.Three && me.Owned.Any(u => u.Star >= 3)) e.N = 1;
                if (e.N >= q.Goal) { e.N = q.Goal; e.Done = true; hatched.Add(kv.Key); }
            }
            return hatched;
        }

        // the rivals fight each other, out of sight
        void RivalFights()
        {
            var rd = Now; int st = rd.Stage; if (rd.Kind == "carousel") return;
            int? mine = History.Count > 0 ? History[History.Count - 1].Opponent : null;
            if (rd.Kind == "pve")
            {
                foreach (var p in Rivals())
                {
                    var r = new Rng((long)Setup.Seed + p.Id * 31 + Round);
                    if (r.Next() < Math.Max(.05, .45 - st * .08)) p.Hp -= 2;
                    p.Gold += r.Next() < .6 ? 2 : 0;
                }
                return;
            }
            var rest = Shuffle(Rivals().Where(p => p.Id != mine));
            while (rest.Count >= 2)
            {
                var a = rest[rest.Count - 1]; var b = rest[rest.Count - 2]; rest.RemoveRange(rest.Count - 2, 2);
                var A = Flip(ArmyOf(a)); var Bs = ArmyOf(b); if (A.Count == 0 || Bs.Count == 0) continue;
                var F = MakeBattle(a, A, b, Bs, (long)Setup.Seed + Round * 131 + a.Id * 7 + b.Id).Run();
                if (F.Winner == "draw") { int d = Ru.StageDamage[Math.Min(st, 7)]; a.Hp -= d; b.Hp -= d; continue; }
                var winner = F.Winner == "A" ? a : b; var loser = winner == a ? b : a; char sd = F.Winner[0];
                loser.Hp -= LawDamage(Economy.DamageFor(Ru, st, F.Units.Where(u => u.Alive && u.Side == sd).Select(u => u.Star)));
                Streaks(winner, loser); winner.PvpWins++;
            }
        }

        void EndRound(bool youWon)
        {
            int st = Now.Stage; var me = You;
            RivalFights();
            // knock-outs: the lowest health goes first, ties in seat order, and their creatures return to the pool
            int place = Players.Count(p => p.Out == 0);
            foreach (var p in Players.Where(p => p.Hp <= 0 && p.Out == 0).OrderBy(p => p.Hp).ThenByDescending(p => p.Id).ToList())
            {
                p.Out = place--; p.Hp = 0;
                foreach (var u in p.Owned) Pool.Give(u.Cid, Ru.StarCopies[u.Star]);
                p.Roster.Clear(); if (p.Bot) ReturnShop(p); Emit("out", p, p.Out); Say(p == me ? "You are out." : p.Name + " is out.");
            }
            if (me.Hp <= 0) { End(me.Out); return; }
            if (Rivals().Count == 0) { me.Out = 1; Say("You are the last keeper standing."); End(1); return; }
            foreach (var p in Alive())
            {
                var parts = IncomeOf(p, p == me && youWon || p.Last == "won"); int gold = parts.Sum(x => x.Value); p.Gold += gold;
                if (p == me) { LastIncome = parts; Emit("gold", me, gold); }
                AddXp(p, (Setup.Quick ? 4 : 2) + LayerXp(p));
            }
            AgeLaw();
            foreach (var p in Rivals()) BotTurn(p, st);
            Round++; StartRound();
        }
        void End(int place) { Over = new MatchOver { Place = place, Won = place == 1 }; Emit("over", You, place); }

        /// <summary>A player's income, part by part, for the panel.</summary>
        public List<KeyValuePair<string, int>> IncomeOf(MatchPlayer p, bool won)
        {
            var parts = new List<KeyValuePair<string, int>>(); void Add(string what, int n) { if (n != 0) parts.Add(new KeyValuePair<string, int>(what, n)); }
            Add("Base", Ru.GoldBase);
            Add("Interest", LawIs("austerity") ? 0 : Math.Min(Ru.InterestMax, p.Gold / Ru.InterestPer));
            int s = Math.Abs(p.Streak), bonus = 0; foreach (var x in Ru.StreakGold) if (s >= x[0]) bonus = Math.Max(bonus, x[1]);
            Add(p.Streak > 0 ? "Win streak" : "Loss streak", bonus);
            if (won) Add("Win", Ru.WinBonus);
            LayerIncome(p, won, Add);
            if (Setup.Relaxed && p == You) Add("Practice", 2);
            return parts;
        }

        // ------------------------------------------------------------ the rivals' turn at the shop
        void BotTurn(MatchPlayer p, int st)
        {
            int target = TargetLevel(st);
            if (p.Egg == null && st >= 4 && R.Next() < .12) { var ds = roster.Where(c => c.Dragon && c.Region == Region).ToList(); if (ds.Count > 0) p.Egg = Pick(ds).Id; }
            while (p.Level < target && p.Gold >= 4 + (st >= 3 ? 10 : 0)) { p.Gold -= 4; AddXp(p, 4); }
            int keep = st <= 2 ? 10 : st <= 4 ? 30 : p.Hp < 40 ? 0 : 20;
            BotWonder(p, st, keep);
            for (int rolls = 0; ; rolls++)
            {
                for (int i = 0; i < D.Shop; i++)
                {
                    var cid = i < p.Shop.Count ? p.Shop[i] : null; if (cid == null) continue;
                    bool fits = G[cid].Dragon || Fits(p, cid), pairs = p.Roster.Any(u => u.Cid == cid && u.Star < 3), room = p.Roster.Count < p.Level + 4;
                    if (p.Gold >= PriceOf(cid) && (fits || pairs || p.Roster.Count < p.Level) && (room || pairs)) Buy(i, p);
                }
                if (p.Gold - 2 < keep || rolls >= 5 || p.Gold < 4) break;
                p.Gold -= 2; FillShop(p);
            }
            while (p.Roster.Count > p.Level + 4) Sell(p.Roster.OrderBy(u => Worth(p, u)).First().Uid, p);
        }
        static int TargetLevel(int st) => new[] { 0, 3, 5, 6, 7, 8, 9, 9 }[Math.Min(st + 1, 7)];

        /// <summary>Play your own turn, as the web game's ?auto=1 does: for tests, demos and an idle player.</summary>
        public void AutoTurn()
        {
            var me = You;
            for (int guard = 0; Pending.Count > 0 && guard < 10; guard++)
            {
                var q = Pending[0];
                if (q.Kind != "senate") { Answer(0); continue; }
                bool bribe = q.Bribe != null && R.Next() < .5, move = MoveReady && R.Next() < .5;
                Answer(new SenateChoice { Law = 0, Buy = me.Gold > 30 ? 1 : 0, Bribe = bribe, Move = move });
            }
            int st = Now.Stage;
            while (me.Level < TargetLevel(st) && me.Gold >= 4 + (st >= 3 ? 10 : 0)) BuyXp();
            for (int k = 0; k < 3; k++)
            {
                for (int i = 0; i < D.Shop; i++) if (i < me.Shop.Count && me.Shop[i] != null && me.Gold >= PriceOf(me.Shop[i]) + 2) Buy(i);
                if (me.Gold > 30) Roll();
            }
            while (me.Bench.Count > 6) Sell(me.Bench.OrderBy(u => G[u.Cid].Cost).First().Uid);
            AutoPlace();
            for (int i = me.Tray.Count - 1; i >= 0; i--) { var u = me.Board.FirstOrDefault(x => x.Items.Count < 3); if (u != null) GiveItem(i, u.Uid, out _); }
            if (On("monumental") && me.Gold > 40) { var w = RegionWonders().FirstOrDefault(x => Wonders[x.Id].By == null); if (w != null) LayStone(w.Id, 4); }
        }
    }
}
