// Agora.Core: the tables a whole match needs (match.json, from unity/tools/export-match.mjs), and the array sort
// the web game's browser uses, which matters because some of its sorts draw from the seeded random stream.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Agora.Core
{
    public sealed class RivalKeeper
    {
        public string Name, Title, Home, Kind, Style;
        /// <summary>What the keeper says, by occasion: greeting, win, lose, out, first.</summary>
        public Dictionary<string, string[]> Lines = new Dictionary<string, string[]>();
    }

    /// <summary>A philosopher, god, relic, law, statesman or wonder: what the choice cards show.</summary>
    public sealed class LayerCard
    {
        public string Id, Name, From = "", Text = "", Big = "", Colour = "", Region = "", Shape = "", Who = "", Move = "", MoveText = "";
        public bool Stoic, Rigged;
        public int Tier, Votes, Cost;
        public string[] Realms = new string[0];
    }

    public sealed class TradeRoute { public string Id, Name, A, B; }
    public sealed class Terrain { public string Id, Name, Yields, Colour, Text; }

    public sealed class MatchData
    {
        public int Bench = 9, Shop = 5, Roll = 2, XpBuy = 4, OdysseyHp = 150, RouteGold = 2, StatesmanQuest = 4;
        public string[] Regions, CounselRounds, Journey, Tips, Fire, Sea;
        public List<RivalKeeper> Rivals = new List<RivalKeeper>();
        public Dictionary<string, string[]> Announcer = new Dictionary<string, string[]>();
        public List<LayerCard> Counsel, Blessings, Relics, Laws, Statesmen, Wonders;
        public List<TradeRoute> Routes;
        public List<Terrain> Lands;
        public Dictionary<int, int> Pays = new Dictionary<int, int>();

        /// <summary>Load from match.json. <paramref name="read"/> returns a file's text by name, as for GameData.Load.</summary>
        public static MatchData Load(Func<string, string> read)
        {
            var o = Json.Parse(read("match.json")); var m = J.O(o, "match"); var d = new MatchData();
            d.Bench = J.I(m, "bench"); d.Shop = J.I(m, "shop"); d.Roll = J.I(m, "roll"); d.XpBuy = J.I(m, "xpBuy"); d.OdysseyHp = J.I(m, "odysseyHp");
            d.RouteGold = J.I(m, "routeGold"); d.StatesmanQuest = J.I(m, "statesmanQuest");
            d.Regions = J.Ss(m, "regions"); d.CounselRounds = J.Ss(m, "counselRounds"); d.Journey = J.Ss(m, "journey");
            d.Tips = J.Ss(o, "tips"); d.Fire = J.Ss(o, "fire"); d.Sea = J.Ss(o, "sea");
            d.Announcer = Lines(o, "announcer");
            foreach (var r in J.A(o, "rivals"))
                d.Rivals.Add(new RivalKeeper { Name = J.S(r, "name"), Title = J.S(r, "title"), Home = J.S(r, "home"), Kind = J.S(r, "kind"), Style = J.S(r, "style"), Lines = Lines(r, "lines") });
            d.Counsel = J.A(o, "counsel").Select(x => new LayerCard { Id = J.S(x, "id"), Name = J.S(x, "name"), From = J.S(x, "school"), Text = J.S(x, "base"), Big = J.S(x, "big"), Stoic = J.B(x, "stoic"), Rigged = J.B(x, "rigged") }).ToList();
            d.Blessings = J.A(o, "blessings").Select(x => new LayerCard { Id = J.S(x, "id"), Name = J.S(x, "name"), From = J.S(x, "pantheon"), Text = J.S(x, "text"), Colour = J.S(x, "colour"), Realms = J.Ss(x, "realms") }).ToList();
            d.Relics = J.A(o, "relics").Select(x => new LayerCard { Id = J.S(x, "id"), Name = J.S(x, "name"), From = J.S(x, "from"), Text = J.S(x, "text") }).ToList();
            d.Laws = J.A(o, "laws").Select(x => new LayerCard { Id = J.S(x, "id"), Name = J.S(x, "name"), Who = J.S(x, "who"), Text = J.S(x, "text") }).ToList();
            d.Statesmen = J.A(o, "statesmen").Select(x => new LayerCard { Id = J.S(x, "id"), Name = J.S(x, "name"), From = J.S(x, "from"), Tier = J.I(x, "tier"), Votes = J.I(x, "votes"), Text = J.S(x, "text"), Move = J.S(x, "move"), MoveText = J.S(x, "moveText") }).ToList();
            d.Wonders = J.A(o, "wonders").Select(x => new LayerCard { Id = J.S(x, "id"), Name = J.S(x, "name"), Region = J.S(x, "region"), Shape = J.S(x, "shape"), Cost = J.I(x, "cost"), Text = J.S(x, "text") }).ToList();
            d.Routes = J.A(o, "routes").Select(x => new TradeRoute { Id = J.S(x, "id"), Name = J.S(x, "name"), A = J.S(x, "a"), B = J.S(x, "b") }).ToList();
            d.Lands = J.A(o, "terrain").Select(x => new Terrain { Id = J.S(x, "id"), Name = J.S(x, "name"), Yields = J.S(x, "yields"), Colour = J.S(x, "colour"), Text = J.S(x, "text") }).ToList();
            foreach (var x in J.A(o, "pays")) d.Pays[J.I(x, "n")] = J.I(x, "pays");
            return d;
        }

        static Dictionary<string, string[]> Lines(object o, string k) => J.A(o, k).ToDictionary(x => J.S(x, "when"), x => J.Ss(x, "say"));

        public LayerCard CounselOf(string id) => Counsel.Find(x => x.Id == id);
        public LayerCard BlessingOf(string id) => Blessings.Find(x => x.Id == id);
        public LayerCard RelicOf(string id) => Relics.Find(x => x.Id == id);
        public LayerCard LawOf(string id) => Laws.Find(x => x.Id == id);
        public LayerCard StatesmanOf(string id) => Statesmen.Find(x => x.Id == id);
        public LayerCard WonderOf(string id) => Wonders.Find(x => x.Id == id);
        public Terrain LandOf(string id) => Lands.Find(x => x.Id == id);
    }

    /// <summary>
    /// JavaScript's Array.sort as V8 runs it on short lists (find the opening run, then binary insertion). With an ordinary
    /// comparison it is just a stable sort. When the comparison itself draws random numbers (ties broken by luck), only the
    /// same comparisons in the same order give the same draws as the web game.
    /// </summary>
    public static class JsSort
    {
        public static List<T> By<T>(IEnumerable<T> list, Func<T, T, double> cmp)
        {
            var a = list.ToList(); int n = a.Count;
            if (n < 2) return a;
            if (n >= 64) throw new ArgumentException("JsSort covers lists under 64 long");
            int run = 2; bool down = cmp(a[1], a[0]) < 0;
            for (; run < n; run++) { bool less = cmp(a[run], a[run - 1]) < 0; if (less != down) break; }
            if (down) a.Reverse(0, run);
            for (int start = run; start < n; start++)
            {
                var pivot = a[start]; int left = 0, right = start;
                while (left < right) { int mid = left + ((right - left) >> 1); if (cmp(pivot, a[mid]) < 0) right = mid; else left = mid + 1; }
                a.RemoveAt(start); a.Insert(left, pivot);
            }
            return a;
        }
    }
}
