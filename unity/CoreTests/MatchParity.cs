// Replays whole web matches (parity-matches.json, from unity/tools/parity-matches.mjs) in Agora.Core's Match and compares
// the lobby after every round: the random stream, the pool, and every player's health, gold, level, shop and creatures.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Agora.Core;

static class MatchParity
{
    static int moves;
    public static (int same, int total, int moves) Run(GameData g, MatchData d, string file, bool reload = false)
    {
        int same = 0, total = 0;
        foreach (var game in J.A(Json.Parse(File.ReadAllText(file)), "games"))
        {
            total++;
            var m = new Match(g, d, new MatchSetup
            {
                Layers = J.Ss(game, "layers"), Region = J.S(game, "region"), Seed = (uint)J.D(game, "seed"),
                Quick = J.B(game, "quick"), PrototypeGame = J.B(game, "prototypeGame"), Relaxed = J.B(game, "relaxed"), Sundering = J.B(game, "sundering"),
            });
            string name = J.S(game, "name") + " " + J.S(game, "region") + " " + J.D(game, "seed"); bool ok = true; int n = 0;
            foreach (var want in J.A(game, "rounds"))
            {
                string fight = "";
                if (n > 0)
                {
                    var ops = J.Ss(want, "ops"); if (ops.Length == 0) m.AutoTurn();
                    string wrong = null; foreach (var op in ops) { if (reload) m = Reload(g, d, m); if (!Do(m, op)) { wrong = op; break; } }
                    if (reload) m = Reload(g, d, m);
                    if (wrong != null) { ok = false; Console.WriteLine($"{name}: move differs in round {m.Now.Label}: {wrong}\n   {Line(m.You)}\n   prices {string.Join(" ", m.You.Shop.Select(x => x == null ? "-" : m.PriceOf(x).ToString()))}, law {(m.Law == null ? "none" : m.Law.Id + m.Law.Who)}"); break; }
                    moves += ops.Length; var F = m.StartFight();
                    if (F != null) { var r = m.FinishFight(); fight = $"{r.Kind};{r.Opponent};{(r.Won ? "won" : r.Lost ? "lost" : "draw")};{r.Damage};{string.Join(",", r.Loot)};{string.Join(",", r.Hatched)};{F.B.T.ToString("F4", System.Globalization.CultureInfo.InvariantCulture)}"; }
                }
                var bad = Differences(m, want, fight);
                if (bad.Count > 0) { ok = false; Console.WriteLine($"{name}: differs after step {n} (round {m.Now.Label})"); foreach (var b in bad.Take(3)) Console.WriteLine("   " + b); break; }
                n++;
            }
            if (ok && (m.Over?.Place ?? 0) != J.I(game, "place")) { ok = false; Console.WriteLine(name + ": place differs"); }
            if (ok) same++;
        }
        return (same, total, moves);
    }

    // save, load, and save again: the second save must be the first, and play goes on from the loaded match
    static Match Reload(GameData g, MatchData d, Match m)
    {
        var text = m.Save(); if (text == null) return m; var n = Match.Load(g, d, text);
        if (n.Save() != text) throw new Exception("a loaded match saves differently"); saves++; return n;
    }
    public static int saves;

    // one move by the scripted player, such as "place 12 3 5 +"; the last mark says whether the web game allowed it
    static bool Do(Match m, string op)
    {
        var a = op.Split(' '); int N(int i) => int.Parse(a[i]); bool ok = true; bool Went(Refusal r) => r == Refusal.None;
        switch (a[0])
        {
            case "answer": ok = m.Answer(N(1)); break;
            case "senate": ok = m.Answer(new SenateChoice { Law = N(1) < 0 ? (int?)null : N(1), Buy = N(2), Bribe = N(3) == 1, Move = N(4) == 1, Name = a[5] == "-" ? null : a[5] }); break;
            case "buy": ok = Went(m.Buy(N(1))); break;
            case "sell": ok = Went(m.Sell(N(1))); break;
            case "place": ok = Went(m.Place(N(1), N(2), N(3))); break;
            case "bench": ok = Went(m.ToBench(N(1))); break;
            case "roll": ok = Went(m.Roll()); break;
            case "xp": ok = Went(m.BuyXp()); break;
            case "lock": m.ToggleLock(); break;
            case "item": ok = Went(m.GiveItem(N(1), N(2), out _)); break;
            case "auto": m.AutoPlace(); break;
            case "stone": ok = m.LayStone(a[1], N(2)); break;
            case "tripod": ok = m.TripodReroll() != null; break;
            case "relic": ok = m.EquipRelic(a[1], N(2)); break;
            case "turn": m.AutoTurn(); break;
            default: return false;
        }
        return ok == (a[a.Length - 1] == "+");
    }

    static List<string> Differences(Match m, object want, string fight)
    {
        var bad = new List<string>();
        void Same(string what, string mine, string web) { if (mine != web) bad.Add($"{what}\n      C#  {mine}\n      web {web}"); }
        Same("fight", fight, J.S(want, "fight"));
        Same("round", m.Round.ToString(), J.D(want, "round").ToString());
        Same("region", m.Region, J.S(want, "region"));
        Same("law", m.Law == null ? "" : m.Law.Id + m.Law.Who, J.S(want, "law"));
        var players = J.Ss(want, "players");
        for (int i = 0; i < players.Length; i++) Same(m.Players[i].Name, Line(m.Players[i]), players[i]);
        Same("random stream", m.R.State.ToString(), ((uint)J.D(want, "rng")).ToString());
        Same("pending", string.Join(",", m.Pending.Select(q => q.Kind)), J.S(want, "pending"));
        Same("wonders", string.Join(",", m.Wonders.Where(w => w.Value.By != null).Select(w => w.Key + ":" + w.Value.By)), J.S(want, "wonders"));
        Same("eggs", string.Join(",", m.Eggs.Select(e => e.Key + ":" + e.Value.N + (e.Value.Done ? "!" : ""))), J.S(want, "eggs"));
        Same("pool", string.Join(",", m.Pool.Left.Values), J.S(want, "pool"));
        return bad;
    }

    static string Unit(MatchUnit u) => u.Cid + "*" + u.Star + (u.Items.Count > 0 ? "[" + string.Join(",", u.Items) + "]" : "") + (u.C < 0 ? "" : "@" + u.C + "," + u.R);
    static string Line(MatchPlayer p) => string.Join(";", new object[] { p.Hp, p.Gold, p.Level, p.Xp, p.Streak, p.Out, string.Join(",", p.Shop.Select(x => x ?? "-")),
        string.Join(" ", p.Board.Select(Unit).Append("|").Concat(p.Bench.Select(Unit)).Append("|").Concat(p.Roster.Select(Unit))),
        string.Join(",", p.Tray), string.Join(",", p.Counsel), p.Blessing ?? "", string.Join(",", p.Relics.Select(r => r.Id)), p.Statesman ?? "" });
}
