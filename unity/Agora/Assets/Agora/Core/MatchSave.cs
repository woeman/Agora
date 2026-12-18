// Agora.Core: saving a match between decisions, and picking it up again. The random stream is saved too, so a reload can't
// change the next roll. Unlike the web game, a match can also be saved while a choice (the carousel, the senate) is open.
//   var text = m.Save();                     // null during a fight or once the match is over
//   var m = Match.Load(g, d, text);          // throws FormatException if the text isn't a save this version can read
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;

namespace Agora.Core
{
    public sealed partial class Match
    {
        const int SaveVersion = 1;

        public string Save()
        {
            if (Fight != null || Over != null) return null;
            var t = new Tape(null); var s = Setup; int version = SaveVersion; uint cursor = R.State; var layers = (s.Layers ?? new string[0]).ToList();
            Head(t, ref version, ref cursor, s, layers); Walk(t); return t.Text();
        }
        public static Match Load(GameData g, MatchData d, string text)
        {
            try
            {
                var t = new Tape((List<object>)Json.Parse(text)); int version = 0; uint cursor = 0; var s = new MatchSetup(); var layers = new List<string>();
                Head(t, ref version, ref cursor, s, layers); s.Layers = layers.ToArray();
                var m = new Match(g, d, s, cursor); m.Walk(t); t.End(); m.CheckLoaded(); return m;
            }
            catch (Exception e) when (!(e is FormatException)) { throw new FormatException("This is not a saved match: " + e.Message, e); }
        }
        static void Head(Tape t, ref int version, ref uint cursor, MatchSetup s, List<string> layers)
        {
            t.N(ref version); if (version != SaveVersion) throw new FormatException("This save is from another version of the game.");
            t.U(ref cursor); t.S(ref s.Region); t.S(ref s.Name); t.U(ref s.Seed); t.B(ref s.Quick); t.B(ref s.PrototypeGame); t.B(ref s.Relaxed); t.B(ref s.Sundering); t.B(ref s.FullRoster); t.Strings(layers);
        }
        // a match about to be filled in by Walk
        Match(GameData g, MatchData d, MatchSetup setup, uint cursor)
        {
            G = g; D = d; Setup = setup; on = new HashSet<string>(setup.Layers); R = new Rng(cursor);
            Home = Region = d.Regions.Contains(setup.Region) ? setup.Region : "mideast";
            roster = g.Champions.Where(c => setup.FullRoster || c.Rigged).ToList(); Pool = new Pool(g, roster);
            StartHp = setup.Quick ? 32 : On("odyssey") ? d.OdysseyHp : Ru.StartHp;
        }
        void CheckLoaded()
        {
            if (Players.Count != (Setup.Quick ? 4 : Ru.Players) || !D.Regions.Contains(Region)) throw new FormatException("This saved match is damaged.");
            var known = new HashSet<string>(roster.Select(c => c.Id));
            foreach (var cid in Players.SelectMany(p => p.Owned.Select(u => u.Cid).Concat(p.Shop.Where(x => x != null)))) if (!known.Contains(cid)) throw new FormatException("This save holds a creature that is not available: " + cid);
        }

        // ------------------------------------------------------------ one walk over the whole state, to write it or to read it back
        void Walk(Tape t)
        {
            t.S(ref Region); t.N(ref Round); t.N(ref nextUid); t.N(ref stageSeen); t.S(ref tileRegion); t.Q(ref Raid);
            var dice = (Dice ?? new int[0]).ToList(); t.Ints(dice); Dice = dice.Count == 0 ? null : dice.ToArray();
            t.Counts(Pool.Left); t.Counts(marketLast); t.Counts(marketIdle);
            t.Table(Eggs, () => new Egg(), e => { t.N(ref e.N); t.B(ref e.Done); });
            t.Table(Wonders, () => new WonderState(), w => { t.Q(ref w.By); t.Counts(w.Laid); });
            t.List(Players, () => new MatchPlayer(), p => Walk(t, p));
            t.List(History, () => new FightRecord(), h => { t.S(ref h.Round); t.B(ref h.Won); t.B(ref h.Lost); t.N(ref h.Damage); t.Q(ref h.Opponent); });
            bool law = Law != null; t.B(ref law); if (law) { Law = Law ?? new Law(); Walk(t, Law); } else Law = null;
            var after = carouselAfter.Select(p => p.Id).ToList(); t.Ints(after); carouselAfter = after.Select(i => Players[i]).ToList();
            bool sits = senate != null; t.B(ref sits);
            if (sits)
            {
                senate = senate ?? new Senate { Laws = new List<Law>(), Prefs = new List<KeyValuePair<MatchPlayer, int>>() }; t.List(senate.Laws, () => new Law(), l => Walk(t, l));
                var who = senate.Prefs.Select(x => x.Key.Id).ToList(); var what = senate.Prefs.Select(x => x.Value).ToList(); t.Ints(who); t.Ints(what); senate.Prefs = who.Select((id, i) => new KeyValuePair<MatchPlayer, int>(Players[id], what[i])).ToList();
                bool bribed = senate.Bribe != null; t.B(ref bribed); if (bribed) { var b = senate.Bribe = senate.Bribe ?? new Bribe(); t.N(ref b.From); t.N(ref b.Law); t.N(ref b.Gold); }
            }
            t.List(Pending, () => new Choice(), q =>
            {
                t.S(ref q.Kind); t.S(ref q.Title); t.Strings(q.Options);
                if (q.Kind == "carousel") { q.Carousel = q.Carousel ?? new List<CarouselOffer>(); t.List(q.Carousel, () => new CarouselOffer(), o => { t.S(ref o.Cid); t.S(ref o.Item); }); }
                if (q.Kind == "tile") { q.Tiles = q.Tiles ?? new List<HomeTile>(); t.List(q.Tiles, () => new HomeTile(), h => { t.S(ref h.Land); t.N(ref h.N); }); }
                if (q.Kind == "senate") { q.Laws = senate.Laws; q.Bribe = senate.Bribe; }
            });
        }
        static void Walk(Tape t, Law l) { t.S(ref l.Id); t.S(ref l.Who); t.Ints(l.By); t.N(ref l.Votes); t.N(ref l.Of); t.N(ref l.Stages); }
        void Walk(Tape t, MatchPlayer p)
        {
            t.N(ref p.Id); t.N(ref p.Hp); t.N(ref p.Gold); t.N(ref p.Level); t.N(ref p.Xp); t.N(ref p.Streak); t.N(ref p.PvpWins); t.N(ref p.FreeRolls); t.N(ref p.Ore); t.N(ref p.Fish);
            t.N(ref p.Spent); t.N(ref p.SpentLast); t.N(ref p.UsedMoveAt); t.N(ref p.TripodStage); t.N(ref p.Out); t.B(ref p.Bot); t.B(ref p.Locked); t.B(ref p.GreatOffered);
            t.S(ref p.Name); t.S(ref p.Title); t.S(ref p.Style); t.S(ref p.Kind); t.S(ref p.Realm); t.S(ref p.Egg); t.S(ref p.Blessing); t.S(ref p.Statesman); t.S(ref p.Focus); t.S(ref p.Last);
            foreach (var l in new[] { p.Board, p.Bench, p.Roster }) t.List(l, () => new MatchUnit(), u => { t.N(ref u.Uid); t.S(ref u.Cid); t.N(ref u.Star); t.N(ref u.C); t.N(ref u.R); t.Strings(u.Items); });
            t.Strings(p.Shop); t.Strings(p.Tray); t.Strings(p.Counsel); t.Ints(p.Recent);
            t.List(p.Relics, () => new RelicHeld(), r => { t.S(ref r.Id); t.Q(ref r.Uid); t.N(ref r.Opens); t.B(ref r.Opened); });
            t.List(p.Tiles, () => new HomeTile(), h => { t.S(ref h.Land); t.N(ref h.N); });
            if (p.Bot) p.Keeper = D.Rivals.Find(k => k.Name == p.Name);
        }

        /// <summary>A flat row of values. Saving appends each field; loading hands them back in the same order.</summary>
        sealed class Tape
        {
            readonly List<object> row; readonly bool saving; int at;
            public Tape(List<object> saved) { saving = saved == null; row = saved ?? new List<object>(); }
            double Num(double x) { if (saving) { row.Add(x); return x; } return (double)row[at++]; }
            public void N(ref int x) { x = (int)Num(x); }
            public void U(ref uint x) { x = (uint)Num(x); }
            public void B(ref bool x) { x = Num(x ? 1 : 0) != 0; }
            public void S(ref string x) { if (saving) row.Add(x); else x = (string)row[at++]; }
            public void Q(ref int? x) { bool has = x != null; B(ref has); int v = x ?? 0; if (has) { N(ref v); x = v; } else x = null; }
            public void List<T>(List<T> l, Func<T> make, Action<T> each)
            {
                int n = l.Count; N(ref n); if (saving) { foreach (var x in l) each(x); return; }
                l.Clear(); for (int i = 0; i < n; i++) { var x = make(); each(x); l.Add(x); }
            }
            public void Strings(List<string> l) { int n = l.Count; N(ref n); if (!saving) l.Clear(); for (int i = 0; i < n; i++) { string x = saving ? l[i] : null; S(ref x); if (!saving) l.Add(x); } }
            public void Ints(List<int> l) { int n = l.Count; N(ref n); if (!saving) l.Clear(); for (int i = 0; i < n; i++) { int x = saving ? l[i] : 0; N(ref x); if (!saving) l.Add(x); } }
            public void Table<T>(Dictionary<string, T> d, Func<T> make, Action<T> each)
            {
                var keys = d.Keys.ToList(); Strings(keys); if (!saving) d.Clear();
                foreach (var k in keys) { if (!saving) d[k] = make(); each(d[k]); }
            }
            public void Counts(Dictionary<string, int> d) { var keys = d.Keys.ToList(); var n = d.Values.ToList(); Strings(keys); Ints(n); if (saving) return; d.Clear(); for (int i = 0; i < keys.Count; i++) d[keys[i]] = n[i]; }
            public void Counts(Dictionary<int, int> d) { var keys = d.Keys.ToList(); var n = d.Values.ToList(); Ints(keys); Ints(n); if (saving) return; d.Clear(); for (int i = 0; i < keys.Count; i++) d[keys[i]] = n[i]; }
            public void End() { if (at != row.Count) throw new FormatException("This saved match is damaged."); }
            public string Text()
            {
                var b = new StringBuilder("[");
                foreach (var x in row)
                {
                    if (b.Length > 1) b.Append(',');
                    if (x == null) b.Append("null"); else if (x is double v) b.Append(v.ToString("R", CultureInfo.InvariantCulture));
                    else { b.Append('"'); foreach (char c in (string)x) if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < ' ') b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c); b.Append('"'); }
                }
                return b.Append(']').ToString();
            }
        }
    }
}
