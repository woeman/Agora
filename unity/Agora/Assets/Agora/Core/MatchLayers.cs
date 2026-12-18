// Agora.Core: the Agora-modes layers, each an optional box on the setup screen (modes/js/agora/layers.js and rules.js).
// Scholarly (philosophers as counsel), Divine (a blessing), Mythic (relics), Mercantile (prices move), Caravans (trade
// routes), Political (the senate), Monumental (wonders), Terrestrial (lands and dice), Odyssey (a new region each stage).
// Classic switches none of them on, and then nothing in this file changes a match.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Agora.Core
{
    public sealed class Law { public string Id, Who = ""; public List<int> By = new List<int>(); public int Votes, Of, Stages; }
    public sealed class Bribe { public int From, Law, Gold; }
    public sealed class WonderState { public int? By; public readonly Dictionary<int, int> Laid = new Dictionary<int, int>(); }

    /// <summary>Your vote: the law you back (null to abstain), votes to buy (0 to 3), whether to take the bribe, and your statesman's move.</summary>
    public sealed class SenateChoice { public int? Law; public int Buy; public bool Bribe, Move; public string Name; }

    /// <summary>What a layer remembers about one side while a fight runs.</summary>
    public sealed class FightLayers { public string Blessing; public int BlessingCount; public double ZeusT; public bool Marcus, Nietzsche; }

    public sealed partial class Match
    {
        public Law Law; public int[] Dice; public int? Raid;
        public readonly Dictionary<string, WonderState> Wonders = new Dictionary<string, WonderState>();
        readonly Dictionary<string, int> marketLast = new Dictionary<string, int>(), marketIdle = new Dictionary<string, int>();
        string tileRegion;
        sealed class Senate { public List<Law> Laws; public List<KeyValuePair<MatchPlayer, int>> Prefs; public Bribe Bribe; }
        Senate senate;

        bool LawIs(string id) => Law != null && Law.Id == id;
        bool Has(MatchPlayer p, string wonder) => On("monumental") && Wonders.TryGetValue(wonder, out var w) && w.By == p.Id;
        bool Holds(MatchPlayer p, string relic) => On("mythic") && p.Relics.Any(r => r.Id == relic);
        int LawDamage(int d) { if (LawIs("games")) d += 2; if (LawIs("pax")) d = (d + 1) / 2; return d; }

        // ------------------------------------------------------------ counting a side's creatures, each kind of creature once
        int RealmCount(IEnumerable<string> cids, string realm) => cids.Distinct().Count(c => G[c].Realm == realm);
        int KindCount(IEnumerable<string> cids, string kind) => cids.Distinct().Count(c => G[c].Kind == kind);
        static IEnumerable<string> Cids(IEnumerable<MatchUnit> units) => units.Select(u => u.Cid);

        /// <summary>The trade routes a player holds: two creatures from each end.</summary>
        public List<TradeRoute> RoutesHeld(MatchPlayer p)
        {
            if (!On("caravans") || LawIs("embargo")) return new List<TradeRoute>();
            var cids = Cids(Fielded(p)).ToList(); return D.Routes.Where(r => RealmCount(cids, r.A) >= 2 && RealmCount(cids, r.B) >= 2).ToList();
        }

        /// <summary>Whether a philosopher's big boon is active for a player's present floor.</summary>
        public bool CounselFits(string id, MatchPlayer p) => CounselFits(id, p, Fielded(p).Select(u => (u.Cid, u.Star)).ToList());
        bool CounselFits(string id, MatchPlayer p, List<(string cid, int star)> units)
        {
            var cids = units.Select(u => u.cid).ToList(); int Kind(string k) => KindCount(cids, k); int Realm(string r) => RealmCount(cids, r);
            switch (id)
            {
                case "heraclitus": return cids.Count(c => D.Fire.Contains(c)) >= 3;
                case "suntzu": return Realm("china") >= 2;
                case "diogenes": return Empty(p) > 0;
                case "marcus": return Kind("guardian") >= 2;
                case "epictetus": return Kind("deathless") >= 2;
                case "plato": return cids.Distinct().GroupBy(c => G[c].Realm).Any(g => g.Count() >= 3);
                case "laozi": return Realm("china") + Realm("japan") >= 2;
                case "socrates": return Kind("trickster") >= 2;
                case "aristotle": { var k = cids.Distinct().GroupBy(c => G[c].Kind).Select(g => g.Count()).ToList(); return k.Count >= 4 && k.Max() <= 2; }
                case "hobbes": return cids.Any(c => G[c].Cost >= 5);
                case "nietzsche": return units.Count(u => u.star >= 2) >= 3;
                case "descartes": return cids.Count(c => G[c].Role == "hexer" || G[c].Role == "sorcerer") >= 2;
                case "smith": return RoutesHeld(p).Count > 0;
                case "keynes": return p.Streak <= -2;
                case "confucius": return p.Streak >= 2;
                case "epicurus": return cids.Any(c => G[c].Role == "mystic");
            }
            return false;
        }
        int Empty(MatchPlayer p) => Math.Max(0, p.Level - Places(Fielded(p)));

        // ------------------------------------------------------------ as a round starts
        void LayersAtRoundStart(Economy.Round rd)
        {
            int st = rd.Stage; var me = You;
            if (On("mercantile")) MarketTick();
            if (st != stageSeen)
            {
                stageSeen = st;
                if (On("odyssey"))
                {
                    var order = new[] { Home }.Concat(D.Journey.Where(r => r != Home)).ToList(); var next = order[Math.Max(0, st - 1) % order.Count];
                    if (next != Region)
                    {
                        Region = next; NewEggs(next); Say($"The journey reaches {RegionName(next)}.");
                        if (On("terrestrial")) foreach (var p in Players) p.Tiles.Clear();
                    }
                }
                if (On("terrestrial") && (st == 1 || On("odyssey") && Region != tileRegion || st == 4))
                {
                    tileRegion = Region; if (On("odyssey") && st > 1 && st != 4) me.Tiles.Clear();
                    Pending.Add(new Choice { Kind = "tile", Tiles = TileOffer(), Title = st == 4 && me.Tiles.Count > 0 ? "A second home tile" : "Choose your home tile" });
                    foreach (var p in Rivals()) { if (st != 4 || On("odyssey")) p.Tiles.Clear(); var offer = TileOffer(); p.Tiles.Add(Pick(offer)); }
                }
            }
            if (Round == 1 && On("divine"))
            {
                Pending.Insert(0, new Choice { Kind = "blessing", Options = Shuffle(D.Blessings).Take(3).Select(b => b.Id).ToList(), Title = "A god’s blessing" });
                foreach (var p in Rivals()) { var three = Shuffle(D.Blessings).Take(3).ToList(); p.Blessing = Pick(three).Id; }
            }
            if (On("scholarly") && (Setup.PrototypeGame ? Round == 1 || D.CounselRounds.Skip(1).Contains(rd.Label) : D.CounselRounds.Contains(rd.Label))) OfferCounsel(false);
            if (On("political") && st >= 2 && rd.Step == 2) SenateOpen();
            foreach (var p in Alive()) foreach (var r in p.Relics.ToList()) if (r.Id == "pandora" && !r.Opened && Round >= r.Opens) OpenPandora(p, r);
            if (On("terrestrial") && Round > 1) RollDice();
        }
        public string RegionName(string id) => id == "mideast" ? "the Middle East" : G.Regions.Find(r => r.Id == id)?.Name ?? id;

        void TakeOption(string kind, string id)
        {
            var me = You;
            switch (kind)
            {
                case "blessing": me.Blessing = id; Say($"You took {D.BlessingOf(id).Name}’s blessing."); break;
                case "counsel": me.Counsel.Add(id); Say($"{D.CounselOf(id).Name} joins your counsel."); break;
                case "relic":
                    me.Relics.Add(new RelicHeld { Id = id, Uid = me.Board.OrderByDescending(u => G[u.Cid].Cost * u.Star).FirstOrDefault()?.Uid, Opens = Round + 3 });
                    Say($"You took {D.RelicOf(id).Name}."); break;
                case "statesman": me.Statesman = id; Say($"{D.StatesmanOf(id).Name} takes your seat in the senate."); break;
            }
        }

        // ------------------------------------------------------------ Mercantile: prices move with what is left in the pool
        public int PriceOf(string cid)
        {
            var d = G[cid]; int p = d.Cost;
            if (On("mercantile") && d.Cost < 6)
            {
                int left = Pool.LeftOf(cid), full = Ru.Copies[d.Cost]; double share = full > 0 ? (double)left / full : 1;
                p += share < .3 ? 2 : share < .6 ? 1 : (marketIdle.TryGetValue(cid, out var idle) ? idle : 0) >= 3 && d.Cost >= 2 && share >= .95 ? -1 : 0;
            }
            if (LawIs("levy") && d.Kind == Law.Who) p++;
            if (LawIs("patron") && d.Realm == Law.Who) p--;
            if (LawIs("sumptuary") && d.Cost >= 4) p++;
            return Math.Max(1, p);
        }
        void MarketTick()
        {
            foreach (var c in roster)
            {
                int n = Pool.LeftOf(c.Id); bool same = marketLast.TryGetValue(c.Id, out var last) && last == n;
                marketIdle[c.Id] = same ? (marketIdle.TryGetValue(c.Id, out var i) ? i : 0) + 1 : 0; marketLast[c.Id] = n;
            }
        }

        // ------------------------------------------------------------ Scholarly and Mythic: offers
        // only philosophers with a model sit as counsel, until the rest are rigged
        List<LayerCard> Counsellors(MatchPlayer p) => D.Counsel.Where(c => (c.Rigged || Setup.FullRoster) && !p.Counsel.Contains(c.Id)).ToList();
        void OfferCounsel(bool extra)
        {
            Pending.Add(new Choice { Kind = "counsel", Options = Shuffle(Counsellors(You)).Take(3).Select(c => c.Id).ToList(), Title = extra ? "The Library: one more philosopher" : "Choose your counsel" });
            if (extra) return;
            foreach (var p in Rivals()) { var o = Shuffle(Counsellors(p)).Take(3).ToList(); p.Counsel.Add((o.Find(c => CounselFits(c.Id, p)) ?? o[0]).Id); }
        }
        void OfferRelics()
        {
            var opts = Shuffle(D.Relics.Where(r => !You.Relics.Any(x => x.Id == r.Id))).Take(3).Select(r => r.Id).ToList();
            if (opts.Count > 0) Pending.Add(new Choice { Kind = "relic", Options = opts, Title = "A relic" });
            foreach (var p in Rivals()) if (R.Next() < .8) p.Relics.Add(new RelicHeld { Id = Pick(D.Relics.Where(r => !p.Relics.Any(x => x.Id == r.Id)).ToList()).Id, Opens = Round + 3 });
        }
        /// <summary>Hand a relic you hold to another of your creatures.</summary>
        public bool EquipRelic(string relicId, int uid) { var r = You.Relics.Find(x => x.Id == relicId); if (r == null || !You.Owned.Any(u => u.Uid == uid)) return false; r.Uid = uid; return true; }
        void OpenPandora(MatchPlayer p, RelicHeld r)
        {
            r.Opened = true; double x = R.Next(); bool me = p == You;
            if (x < .22) { p.Hp = Math.Max(1, p.Hp - 8); if (me) Say("Pandora’s box opens: a curse. You lose 8 health, and hope is left inside."); }
            else if (x < .55) { p.Gold += 12; if (me) Say("Pandora’s box opens: 12 gold."); }
            else if (x < .8)
            {
                var u = p.Owned.Where(v => v.Star < 3).OrderByDescending(v => G[v.Cid].Cost).FirstOrDefault();
                if (u != null) { u.Star++; if (me) Say($"Pandora’s box opens: {G[u.Cid].Name} rises a star."); } else p.Gold += 12;
            }
            else if (me) { for (int i = 0; i < 3; i++) p.Tray.Add(Items.RandomComponent(G, R)); Say("Pandora’s box opens: three item components."); }
            else p.Gold += 8;
        }

        // ------------------------------------------------------------ Political: the senate
        Law Draft(LayerCard l) => new Law { Id = l.Id, Who = l.Who == "kind" ? Pick(KeysOf("kind")) : l.Who == "realm" ? Pick(RealmsOf(Region)) : "" };
        /// <summary>A law's name and text with the kind or realm it names filled in.</summary>
        public (string name, string text) Describe(Law x)
        {
            var l = D.LawOf(x.Id); string who = x.Who == "" ? "" : G.Synergies[x.Who].Name + (G.Synergies[x.Who].Group == "kind" ? "s" : "");
            return (l.Name.Replace("{who}", who), l.Text.Replace("{who}", who));
        }
        double LawScore(MatchPlayer p, Law x)
        {
            var units = Fielded(p); int Kind(string k) => units.Count(u => G[u.Cid].Kind == k);
            switch (x.Id)
            {
                case "dole": return 2; case "austerity": return p.Gold >= 30 ? -3 : 1; case "levy": return -Kind(x.Who) + .5;
                case "patron": return units.Count(u => G[u.Cid].Realm == x.Who) * 1.2; case "walls": return Kind("guardian") - 1; case "games": return p.Hp > 50 ? 1.5 : -2;
                case "poorlaw": return p.Hp < 40 ? 3 : -.5; case "embargo": return -.5; case "pax": return p.Hp < 50 ? 2.5 : -1; case "conscription": return 1;
                case "sumptuary": return -units.Count(u => G[u.Cid].Cost >= 4) + 1; case "colonies": return 1.5; case "triumph": return p.Streak > 0 ? 2 : 0;
                case "ostracism": return p.Hp == Alive().Max(y => y.Hp) ? -2 : 1; case "phalanx": return .5;
            }
            return 0;
        }
        void SenateOpen()
        {
            var me = You; int st = Now.Stage; var laws = Shuffle(D.Laws).Take(3).Select(Draft).ToList();
            if (me.Statesman == null && me.Alive) Pending.Add(new Choice { Kind = "statesman", Options = Shuffle(D.Statesmen.Where(s => s.Tier == 1)).Take(2).Select(s => s.Id).ToList(), Title = "Seat a statesman" });
            foreach (var p in Rivals()) if (p.Statesman == null) p.Statesman = Pick(D.Statesmen.Where(s => s.Tier == 1).ToList()).Id;
            var prefs = Rivals().Select(p => new KeyValuePair<MatchPlayer, int>(p, Enumerable.Range(0, laws.Count).OrderByDescending(i => LawScore(p, laws[i])).First())).ToList();
            Bribe bribe = null;
            if (prefs.Count > 0) { var b = Pick(prefs); bribe = new Bribe { From = b.Key.Id, Law = b.Value, Gold = (2 + st / 2) * (me.Statesman == "cleopatra" ? 2 : 1) }; }
            senate = new Senate { Laws = laws, Prefs = prefs, Bribe = bribe };
            if (me.Alive) Pending.Add(new Choice { Kind = "senate", Laws = laws, Bribe = bribe, Title = "The senate meets" }); else SenateClose(null);
        }
        public int VoteCost => You.Statesman == "cyrus" ? 1 : 2;
        public bool MoveReady => You.Statesman != null && Round - You.UsedMoveAt >= 8;
        public bool Answer(SenateChoice choice)
        {
            if (Pending.Count == 0 || Pending[0].Kind != "senate" || choice.Law < 0 || choice.Law >= senate.Laws.Count) return false;
            SenateClose(choice); Pending.RemoveAt(0); return true;
        }
        void SenateClose(SenateChoice choice)
        {
            var S = senate; senate = null; var me = You; var tally = S.Laws.Select(_ => 0).ToList(); var backers = S.Laws.Select(_ => new List<int>()).ToList();
            int? back = null; int mult = 1; bool keepOld = false, cancel = false, twoStages = false, usedMove = false;
            if (choice != null)
            {
                var sm = me.Statesman != null ? D.StatesmanOf(me.Statesman) : null; string move = choice.Move && MoveReady ? sm.Id : null;
                if (move != null) { usedMove = true; me.UsedMoveAt = Round; Say($"{sm.Name}: {sm.Move}."); }
                back = choice.Law;
                if (move == "cleopatra" && choice.Name != null) { S.Laws.Add(Draft(D.LawOf(choice.Name))); tally.Add(0); backers.Add(new List<int>()); back = S.Laws.Count - 1; }
                if (choice.Bribe && S.Bribe != null)
                {
                    back = S.Bribe.Law; me.Gold += S.Bribe.Gold; var b = Players[S.Bribe.From]; b.Gold = Math.Max(0, b.Gold - S.Bribe.Gold);
                    Say($"You took {S.Bribe.Gold} gold from {b.Name} for your vote.");
                }
                int buy = Math.Max(0, Math.Min(3, choice.Buy)), bought = me.Gold >= buy * VoteCost ? buy : 0; me.Gold -= bought * VoteCost; me.Spent += bought * VoteCost;
                switch (move)
                {
                    case "pericles": mult = 3; break;
                    case "cicero": keepOld = true; me.Gold += 3; break;
                    case "solon": cancel = true; break;
                    case "hammurabi": twoStages = true; break;
                    case "themistocles": me.Gold += 6; break;
                    case "hatshepsut": me.Tray.Add(Items.RandomComponent(G, R)); me.Tray.Add(Items.RandomComponent(G, R)); break;
                    case "ashoka": foreach (var p in Alive()) p.Hp = Math.Min(StartHp, p.Hp + (p == me ? 12 : 6)); break;
                }
                if (back != null) { tally[back.Value] += (1 + (sm?.Votes ?? 0) + bought * (me.Statesman == "cicero" ? 2 : 1)) * mult; backers[back.Value].Add(me.Id); }
                if (me.Statesman == "pericles") me.Gold += 3;
                if (me.Statesman == "ashoka") me.Hp = Math.Min(StartHp, me.Hp + 4);
            }
            foreach (var pref in S.Prefs)
            {
                var p = pref.Key; if (!p.Alive) continue;
                tally[pref.Value] += 1 + (p.Statesman != null ? D.StatesmanOf(p.Statesman).Votes : 0) + (p.Gold > 20 && R.Next() < .4 ? 1 : 0); backers[pref.Value].Add(p.Id);
            }
            if (keepOld && Law != null) { Law.Stages = 1; Say($"The senate is talked out. {Describe(Law).name} stands."); return; }
            if (cancel) { Law = null; Say("The senate sits, and lifts every law: none is in force this stage."); return; }
            int top = tally.Max(); var win = Enumerable.Range(0, tally.Count).Where(i => tally[i] == top).ToList();
            int w = back != null && (usedMove && me.Statesman == "augustus" || win.Contains(back.Value) && me.Statesman == "pericles") ? back.Value : Pick(win);
            Law = S.Laws[w]; Law.By = backers[w]; Law.Votes = tally[w]; Law.Of = tally.Sum(); Law.Stages = twoStages && w == back ? 2 : 1;
            Say($"The senate passed {Describe(Law).name}, {Law.Votes} votes of {Law.Of}.");
            if (back == w && me.Statesman == "solon") me.Gold += 2;
            if (back == w && usedMove && me.Statesman == "cyrus") foreach (var id in backers[w]) if (id != me.Id && Players[id].Gold > 0) { Players[id].Gold--; me.Gold++; }
        }
        void AgeLaw() { if (Law != null) { var next = Economy.RoundOf(Round + 1); if (next.Step == 2 && next.Stage >= 3) Law.Stages--; } }
        // win four rival fights and a greater statesman answers
        void OfferGreatStatesman()
        {
            var me = You; if (!On("political") || me.Statesman == null || me.GreatOffered || D.StatesmanOf(me.Statesman).Tier != 1 || me.PvpWins < D.StatesmanQuest) return;
            me.GreatOffered = true; Pending.Add(new Choice { Kind = "statesman", Options = Shuffle(D.Statesmen.Where(s => s.Tier == 2)).Take(2).Select(s => s.Id).ToList(), Title = "A greater statesman answers your call" });
        }

        // ------------------------------------------------------------ Terrestrial: lands and two dice
        static readonly int[] TileNumbers = { 2, 3, 4, 5, 6, 8, 9, 10, 11, 12 };
        List<HomeTile> TileOffer()
        {
            var offer = new List<HomeTile>();
            while (offer.Count < 4) { var land = Pick(D.Lands).Id; int n = Pick(TileNumbers); if (!offer.Any(t => t.Land == land && t.N == n)) offer.Add(new HomeTile { Land = land, N = n }); }
            return offer;
        }
        bool Stoic(MatchPlayer p) => p.Counsel.Any(id => D.CounselOf(id).Stoic);
        void RollDice()
        {
            int a = 1 + R.Below(6), b = 1 + R.Below(6), sum = a + b; Dice = new[] { a, b };
            if (sum == 7) { Raid = Pick(TileNumbers); Say($"A seven: raiders fall on every {Raid}. Those lands pay nothing until the next seven."); }
            foreach (var p in Alive()) PayDice(p, sum);
        }
        void PayDice(MatchPlayer p, int sum)
        {
            if (sum == 7) { if (Stoic(p)) p.Gold++; return; }
            foreach (var t in p.Tiles.ToList()) if (t.N == sum && !(Raid == t.N && !Stoic(p))) Yield(p, t, D.Pays[t.N]);
        }
        void Yield(MatchPlayer p, HomeTile t, int k)
        {
            var land = D.LandOf(t.Land); bool me = p == You;
            switch (land.Yields)
            {
                case "fish": p.Hp = Math.Min(StartHp, p.Hp + 2 * k); p.Fish += k; break;
                case "ore": p.Ore += k; while (p.Ore >= 2) { p.Ore -= 2; if (me) p.Tray.Add(Items.RandomComponent(G, R)); else p.Gold += 2; } break;
                case "grain": p.Gold += 2 * k; break;
                case "stone":
                    if (!On("monumental")) { p.Gold += k; break; }
                    var open = RegionWonders().Where(w => Wonders[w.Id].By == null).Select(w => w.Id).ToList();
                    Lay(p, p.Focus != null && open.Contains(p.Focus) ? p.Focus : open.FirstOrDefault(), 3 * k, true); break;
                case "timber": AddXp(p, k); break;
            }
            if (me) Say($"Your {land.Name.ToLowerInvariant()} {t.N} pays {(k > 1 ? k + " " : "")}{land.Yields}.");
        }
        /// <summary>With the Pythia's Tripod: once a stage, roll the dice again for your own lands. Null if you can't.</summary>
        public int[] TripodReroll()
        {
            var me = You; if (!me.Relics.Any(r => r.Id == "tripod") || me.TripodStage == Now.Stage) return null;
            me.TripodStage = Now.Stage; int a = 1 + R.Below(6), b = 1 + R.Below(6); if (a + b != 7) PayDice(me, a + b);
            Say($"The Pythia rolls again for you: {a + b}."); return new[] { a, b };
        }

        // ------------------------------------------------------------ Monumental: wonders, one finisher each
        public List<LayerCard> RegionWonders() => D.Wonders.Where(w => w.Region == Region).ToList();
        public bool LayStone(string wonder, int n = 2) { You.Focus = wonder; return Lay(You, wonder, n, false); }
        bool Lay(MatchPlayer p, string wonder, int n, bool free)
        {
            if (wonder == null) { p.Gold += (n + 2) / 3; return false; }
            var w = Wonders[wonder]; var card = D.WonderOf(wonder); if (w.By != null) return false;
            if (!free) { if (p.Gold < n) return false; p.Gold -= n; p.Spent += n; }
            w.Laid[p.Id] = (w.Laid.TryGetValue(p.Id, out var had) ? had : 0) + n;
            if (w.Laid[p.Id] < card.Cost) return true;
            w.By = p.Id; Say($"{(p == You ? "You" : p.Name)} finished {card.Name}.");
            foreach (var kv in w.Laid) if (kv.Key != p.Id) Players[kv.Key].Gold += kv.Value / 2; // the others get half their stone back
            if (wonder == "library" && p == You && On("scholarly")) OfferCounsel(true);
            return true;
        }
        void BotWonder(MatchPlayer p, int st, int keep)
        {
            if (!On("monumental") || p.Gold <= keep + 4 || R.Next() >= .55) return;
            var w = p.Focus != null && Wonders[p.Focus].By == null ? p.Focus : RegionWonders().FirstOrDefault(x => Wonders[x.Id].By == null)?.Id;
            if (w != null) { p.Focus = w; Lay(p, w, 2 + st / 2, false); }
        }

        // ------------------------------------------------------------ income, experience and after a fight
        void LayerIncome(MatchPlayer p, bool won, Action<string, int> add)
        {
            if (won && LawIs("triumph")) add("Triumph", 2);
            if (LawIs("ostracism") && p.Hp == Alive().Max(x => x.Hp)) add("Ostracism", -2);
            if (On("political") && p.Statesman == "themistocles") add("Themistocles", 1);
            if (Holds(p, "sampo")) add("The Sampo", 1);
            int routes = On("caravans") ? RoutesHeld(p).Count : 0;
            if (On("scholarly") && p.Counsel.Contains("smith")) add("Adam Smith", routes > 0 ? 3 : 1);
            if (On("scholarly") && p.Counsel.Contains("keynes")) add("Keynes", (int)Math.Floor(p.SpentLast * (p.Streak <= -2 ? .5 : .25)));
            add("Trade routes", routes * D.RouteGold);
            if (Holds(p, "draupnir")) add("Draupnir", 2);
            if (LawIs("dole")) add("Grain dole", 2);
            if (LawIs("poorlaw") && p.Hp == Alive().Min(x => x.Hp)) add("Poor law", 4);
            if (Has(p, "zimbabwe")) add("Great Zimbabwe", 2);
            if (Has(p, "colossus")) add("Colossus", 2);
            if (Has(p, "persepolis")) add("Persepolis", 1);
        }
        int LayerXp(MatchPlayer p) => (Has(p, "nalanda") ? 2 : 0) + (Has(p, "ziggurat") ? 2 : 0) + (Has(p, "library") && !On("scholarly") ? 2 : 0)
            + (LawIs("colonies") ? 1 : 0) + (On("political") && p.Statesman == "augustus" ? 1 : 0) + (Holds(p, "sampo") ? 1 : 0);
        void LayersAfterFight(bool won)
        {
            var me = You;
            if (won && On("scholarly") && me.Counsel.Contains("epicurus")) me.Hp = Math.Min(StartHp, me.Hp + (CounselFits("epicurus", me) ? 5 : 2));
            if (On("divine") && me.Blessing == "dagda" && me.Hp > 0) me.Hp = Math.Min(StartHp, me.Hp + (RealmCount(Cids(me.Board), "wild") >= 2 ? 4 : 2));
            me.Fish = 0;
        }

        // ------------------------------------------------------------ the units, as a fight starts
        static int Cheb(BattleUnit a, BattleUnit b) => Math.Max(Math.Abs(a.C - b.C), Math.Abs(a.R - b.R));
        static void Health(BattleUnit u, double m) { u.MaxHp = Num.Round(u.MaxHp * m); u.Hp = u.MaxHp; }
        void ApplyLayers(Battle B, char sd, MatchPlayer p, List<UnitSpec> specs)
        {
            if (p == null || on.Count == 0) return;
            var mine = B.Units.Where(u => u.Side == sd).ToList(); var foes = B.Units.Where(u => u.Side != sd).ToList(); if (mine.Count == 0 || foes.Count == 0) return;
            var S = B.SideOf(sd); var X = new FightLayers();
            int front = sd == 'A' ? mine.Min(u => u.R) : mine.Max(u => u.R), foeFront = sd == 'A' ? foes.Max(u => u.R) : foes.Min(u => u.R);
            var units = specs.Select(s => (s.Cid, s.Star)).ToList(); var cids = specs.Select(s => s.Cid).ToList();
            bool Beside(BattleUnit u) => mine.Any(v => v != u && Cheb(u, v) == 1);

            if (On("scholarly")) foreach (var id in p.Counsel)
            {
                bool big = CounselFits(id, p, units);
                switch (id)
                {
                    case "heraclitus": mine.ForEach(u => u.Venom = Math.Max(u.Venom, big ? 36 : 12)); break;
                    case "suntzu": foreach (var u in mine.Where(u => u.R == front)) { u.Cd = 0; u.AsMul *= 1.15; u.FirstStrikeT = 5; if (big) u.DmgMul *= 1.25; } break;
                    case "diogenes": { double m = big ? 1 + .15 * Math.Min(4, Empty(p)) : 1.04; mine.ForEach(u => { Health(u, m); u.AtkMul *= m; }); break; }
                    case "marcus": mine.ForEach(u => u.Arm += 12); if (big) X.Marcus = true; break;
                    case "epictetus": mine.ForEach(u => u.AbTaken *= .92); if (big) foreach (var u in mine.Where(u => u.D.Kind == "deathless" && u.Revive != 0)) u.Revive = 1; break;
                    case "plato":
                        mine.ForEach(u => Health(u, 1.06));
                        if (big)
                        {
                            var top = cids.GroupBy(c => G[c].Realm).OrderByDescending(g => g.Count()).First(); int k = top.Count();
                            foreach (var u in mine.Where(u => u.D.Realm == top.Key)) { Health(u, 1 + .08 * (k - 1)); u.DmgMul *= 1 + .08 * (k - 1); }
                        }
                        break;
                    case "laozi": mine.ForEach(u => u.Regen += big ? .03 : .01); break;
                    case "socrates": foes.ForEach(u => u.Mana = 0); if (big) foreach (var u in foes.Where(u => u.R == foeFront)) u.Stun = Math.Max(u.Stun, 1.5); break;
                    case "aristotle": mine.ForEach(u => { u.AsMul *= big ? 1.15 : 1.05; if (big) { Health(u, 1.15); u.AtkMul *= 1.15; } }); break;
                    case "hobbes":
                    {
                        var top = mine.OrderByDescending(u => u.D.Cost).ThenByDescending(u => u.Star).First(); Health(top, big ? 1.6 : 1.2);
                        if (big) { top.DmgMul *= 1.25; mine.ForEach(u => { if (u != top) u.Arm += 10; }); }
                        break;
                    }
                    case "nietzsche": X.Nietzsche = true; if (big) foreach (var u in mine.Where(u => u.Star >= 2)) u.DmgMul *= 1.25; break;
                    case "descartes": S.Weigh += big ? 2 : 1; break;
                    case "confucius": mine.ForEach(u => { if (Beside(u)) { u.Arm += big ? 25 : 8; if (big) u.DmgMul *= 1.1; } }); break;
                    case "epicurus": if (big) S.HealMul *= 1.3; break;
                }
            }
            if (On("divine") && p.Blessing != null)
            {
                X.Blessing = p.Blessing; X.BlessingCount = D.BlessingOf(p.Blessing).Realms.Sum(r => RealmCount(cids, r));
                switch (p.Blessing)
                {
                    case "ishtar": mine.ForEach(u => u.Shield += Num.Round(u.MaxHp * (u.D.Realm == "mesopotamia" ? .3 : .12))); break;
                    case "marduk": foreach (var u in foes.Where(u => u.D.Cost >= 5)) Health(u, 1 / 1.3); foreach (var u in mine.Where(u => u.D.Realm == "mesopotamia")) u.AsMul *= 1.1; break;
                    case "dagda": mine.ForEach(u => u.Regen += u.D.Realm == "wild" ? .02 : .01); break;
                    case "zeus": X.ZeusT = 3; break;
                }
            }
            if (On("mythic")) foreach (var r in p.Relics)
            {
                var h = p.Bot ? mine.OrderByDescending(u => u.D.Cost * u.Star).First() : r.Uid == null ? null : mine.Find(u => u.Source == r.Uid); if (h == null) continue;
                h.Relic = r.Id;
                switch (r.Id)
                {
                    case "mjolnir": h.Splash = Math.Max(h.Splash, .5); break;
                    case "fleece": Health(h, 1.3); foreach (var u in mine.Where(u => u.D.Realm == h.D.Realm)) u.DmgMul *= 1.1; break;
                    case "gyges": h.Hidden = true; h.HiddenT = 4; break;
                    case "aegis": h.Shield += Num.Round(h.MaxHp * .45); break;
                    case "pomegranate": h.Revive = Math.Max(h.Revive, .5); break;
                    case "tablet": h.ManaMul *= 1.4; break;
                    case "gungnir": h.AsMul *= 1.2; h.DmgMul *= 1.15; break;
                    case "cauldron": foreach (var u in mine.Where(u => Cheb(u, h) <= 1)) u.Regen += .02; break;
                    case "eye": h.Mana = h.MaxMana; break;
                    case "medusa": { var v = foes.OrderBy(u => Cheb(u, h)).First(); v.Stun = Math.Max(v.Stun, 3); break; }
                }
            }
            if (Has(p, "gardens")) mine.ForEach(u => u.Regen += .015);
            if (Has(p, "ishtargate")) mine.ForEach(u => u.Arm += 20);
            if (Has(p, "persepolis")) mine.ForEach(u => u.AsMul *= 1.08);
            if (Has(p, "pyramids")) S.Weigh += 1;
            if (Has(p, "parthenon")) mine.ForEach(u => u.DmgMul *= 1.12);
            if (Has(p, "heorot")) mine.ForEach(u => Health(u, 1.15));
            if (Has(p, "greatwall")) mine.ForEach(u => u.Arm += 25);
            if (Has(p, "himeji")) mine.ForEach(u => Health(u, u.D.Kind == "guardian" ? 1.3 : 1.1));
            if (Has(p, "pharos")) { mine.ForEach(u => u.AsMul *= 1.1); foes.ForEach(u => { u.Hidden = false; u.HiddenT = 0; }); }
            if (Has(p, "stonehenge")) mine.ForEach(u => u.ManaMul *= 1.2);
            if (Has(p, "terracotta")) mine.ForEach(u => { Health(u, 1.12); u.Arm += 10; });
            if (LawIs("walls")) foreach (var u in mine.Where(u => u.D.Kind == "guardian")) u.Arm += 25;
            if (LawIs("games")) mine.ForEach(u => u.DmgMul *= 1.15);
            if (LawIs("phalanx")) mine.ForEach(u => { if (Beside(u)) u.Arm += 12; });
            if (Law != null && p.Statesman == "hammurabi" && Law.By.Contains(p.Id)) foreach (var u in mine.Where(u => u.D.Realm == "mesopotamia")) Health(u, 1.15);
            if (On("political") && p.Statesman == "hatshepsut") foreach (var u in mine.Where(u => u.D.Realm == "nile")) Health(u, 1.12);
            if (On("terrestrial") && p.Fish > 0) foreach (var u in mine.Where(u => D.Sea.Contains(u.Cid))) Health(u, 1 + .1 * p.Fish);

            S.Layers = X; B.BeforeStep += dt => LayersTick(B, sd, X, dt); B.AfterStep = _ => OdinTick(B);
        }

        // ------------------------------------------------------------ while a fight runs
        static void LayersTick(Battle B, char sd, FightLayers X, double dt)
        {
            var mine = B.Units.Where(u => u.Alive && u.Side == sd).ToList();
            if (X.Blessing == "zeus")
            {
                X.ZeusT -= dt;
                if (X.ZeusT <= 0) { X.ZeusT += 3; var v = B.Units.Where(u => u.Alive && u.Side != sd).OrderByDescending(u => u.Hp).FirstOrDefault(); if (v != null) B.Smite(v, 110 + 35 * X.BlessingCount); }
            }
            if (X.Blessing == "ra" && B.T < 5 + X.BlessingCount) foreach (var u in mine) { u.SunAcc += u.MaxHp * .04 * dt; if (u.SunAcc >= 20) { B.Mend(u, u.SunAcc); u.SunAcc = 0; } }
            if (X.Marcus) foreach (var u in mine) { double add = Math.Min(60 - u.CitadelArm, 4 * dt); if (add > 0) { u.CitadelArm += add; u.Arm += add; } }
            if (X.Nietzsche) foreach (var u in mine) if (!u.Overcame && u.Hp < u.MaxHp / 2) { u.Overcame = true; u.DmgMul *= 1.15; }
        }
        // Odin: the fallen feed the rest
        static void OdinTick(Battle B)
        {
            foreach (var v in B.Units)
            {
                if (v.Alive || v.Mourned) continue; v.Mourned = true; var X = B.SideOf(v.Side).Layers; if (X?.Blessing != "odin") continue;
                double m = 1.08 + .03 * X.BlessingCount; foreach (var u in B.Units) if (u.Alive && u.Side == v.Side) { u.DmgMul *= m; u.AsMul *= m; }
            }
        }
    }
}
