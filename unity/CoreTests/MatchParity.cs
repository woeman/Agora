// Replays whole web matches (parity-matches.json, from unity/tools/parity-matches.mjs) in Agora.Core's Match and compares
// the lobby after every round: the random stream, the pool, and every player's health, gold, level, shop and creatures.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Agora.Core;

static class MatchParity
{
    public static (int same, int total) Run(GameData g, MatchData d, string file)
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
                    m.AutoTurn(); var F = m.StartFight();
                    if (F != null) { var r = m.FinishFight(); fight = $"{r.Kind};{r.Opponent};{(r.Won ? "won" : r.Lost ? "lost" : "draw")};{r.Damage};{string.Join(",", r.Loot)};{string.Join(",", r.Hatched)};{F.B.T.ToString("F4", System.Globalization.CultureInfo.InvariantCulture)}"; }
                }
                var bad = Differences(m, want, fight);
                if (bad.Count > 0) { ok = false; Console.WriteLine($"{name}: differs after step {n} (round {m.Now.Label})"); foreach (var b in bad.Take(3)) Console.WriteLine("   " + b); break; }
                n++;
            }
            if (ok && (m.Over?.Place ?? 0) != J.I(game, "place")) { ok = false; Console.WriteLine(name + ": place differs"); }
            if (ok) same++;
        }
        return (same, total);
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
