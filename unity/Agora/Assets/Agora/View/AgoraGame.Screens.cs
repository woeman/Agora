// Title and setup, the choices a round can bring (carousel, counsel, senate and the rest), scouting, wonders, results and settings.
using System;
using System.Collections.Generic;
using System.Linq;
using Agora.Core;
using UnityEngine;
using UnityEngine.UIElements;

namespace Agora.View
{
    public sealed partial class AgoraGame
    {
        VisualElement modal; string tally;

        /// <summary>A panel over everything. With <paramref name="close"/> a tap outside puts it away.</summary>
        VisualElement Open(string title, string sub, Action close, params string[] classes)
        {
            CloseModal(); HideTip(); var back = new Pane(Pane.Look.Scrim, "modal"); modal = back; root.Add(back); var box = new Pane(Pane.Look.Panel, "box"); foreach (var c in classes) box.AddToClassList(c); box.Edge(Kit.Hex("#a7c7d7")); back.Add(box);
            if (title != null) box.Add(Kit.Text(title, "title")); if (!string.IsNullOrEmpty(sub)) box.Add(Kit.Text(sub, "sub"));
            if (close != null) back.RegisterCallback<ClickEvent>(e => { if (e.target == back) close(); });
            var body = new ScrollView(ScrollViewMode.Vertical) { horizontalScrollerVisibility = ScrollerVisibility.Hidden }; body.AddToClassList("box-body"); box.Add(body); return body.contentContainer;
        }
        void CloseModal() { modal?.RemoveFromHierarchy(); modal = null; }
        void Shut() { CloseModal(); if (S != null) Refresh(); }
        static VisualElement Row(params VisualElement[] v) => Kit.Box("row", "wrap").Untouched().With(v);

        // ------------------------------------------------------------ title
        string region = "mideast"; readonly HashSet<string> layers = new HashSet<string>(); bool quick, relaxed, sunder;
        void ShowTitle()
        {
            root.Clear(); modal = null; barOf.Clear(); numbers.Clear(); hud = null; toasts = Kit.Box("toasts").Untouched(); region = PlayerPrefs.GetString("region", "mideast"); quick = PlayerPrefs.GetInt("quick", 0) == 1;
            if (layers.Count == 0) foreach (var l in PlayerPrefs.GetString("layers", "").Split(',')) if (l != "") layers.Add(l);
            var page = Kit.Box("title-page"); root.Add(page); root.Add(toasts); var scroll = new ScrollView(ScrollViewMode.Vertical) { horizontalScrollerVisibility = ScrollerVisibility.Hidden, verticalScrollerVisibility = ScrollerVisibility.Hidden }; scroll.AddToClassList("title-scroll"); page.Add(scroll);
            var box = new Pane(Pane.Look.Panel, "setup"); scroll.Add(box); box.With(Kit.Text("AGORA", "game-name"), Kit.Text("Eight keepers. A hundred lives each. Build an army of myths and be the last one standing.", "sub"));
            if (Session.HasSave) box.Add(new Btn("CONTINUE YOUR MATCH", Continue, Pane.Look.Primary, "wide-btn"));
            box.Add(Kit.Text("REGION", "head")); var regions = Kit.Box("row", "wrap"); box.Add(regions);
            foreach (var id in Session.Data.Regions) { var r = G.Regions.Find(x => x.Id == id); var b = new Pane(region == id ? Pane.Look.Button : Pane.Look.Card, "region"); b.Edge(region == id ? Kit.Hex("#f6dca0") : Kit.Hex(r.Colour + "90"), region == id ? 2 : 1); b.With(Kit.Text(r.Name, "region-name"), Kit.Text(r.Sub, "region-sub")); b.RegisterCallback<ClickEvent>(_ => { region = id; PlayerPrefs.SetString("region", id); Sound.Play("click*", .5f); ShowTitle(); }); regions.Add(b); }
            box.Add(Kit.Text("GAME", "head")); var presets = Kit.Box("row", "wrap"); box.Add(presets);
            foreach (var p in G.Presets.Where(p => string.IsNullOrEmpty(p.Page))) { bool on = layers.SetEquals(p.Layers); var b = new Pane(on ? Pane.Look.Button : Pane.Look.Card, "region"); b.Edge(on ? Kit.Hex("#f6dca0") : Kit.Hex("#95aec459"), on ? 2 : 1); b.With(Kit.Text(p.Name, "region-name"), Kit.Text(p.Sub, "region-sub")); var pick = p; b.RegisterCallback<ClickEvent>(_ => { layers.Clear(); foreach (var l in pick.Layers) layers.Add(l); SaveLayers(); Sound.Play("click*", .5f); ShowTitle(); }); presets.Add(b); }
            var own = Kit.Box("row", "wrap"); box.Add(own);
            foreach (var l in Layers) { var b = Toggle(l.name, layers.Contains(l.id), v => { if (v) layers.Add(l.id); else layers.Remove(l.id); SaveLayers(); ShowTitle(); }); Tip(b, $"<b>{l.name}</b>  {l.line}\n{l.text}"); own.Add(b); }
            box.Add(Kit.Text("COURT", "head")); box.Add(Row(Toggle("Sapphire", !sunder, _ => { sunder = false; court.Use(false); ShowTitle(); }), Toggle("The Sundering", sunder, _ => { sunder = true; court.Use(true); ShowTitle(); }), Toggle("Quick game", quick, v => { quick = v; PlayerPrefs.SetInt("quick", v ? 1 : 0); ShowTitle(); }), Toggle("Practice: more gold", relaxed, v => { relaxed = v; ShowTitle(); })));
            box.Add(new Btn("BEGIN", () => NewGame(new MatchSetup { Layers = layers.ToArray(), Region = region, Seed = (uint)UnityEngine.Random.Range(1, int.MaxValue), Quick = quick, Relaxed = relaxed, Sundering = sunder }), Pane.Look.Primary, "wide-btn"));
            box.Add(Kit.Box("row", "pair-btns").With(new Btn("The codex", ShowCodex, Pane.Look.Button, "wide-btn", "quiet-btn"), new Btn("Settings", ShowSettings, Pane.Look.Button, "wide-btn", "quiet-btn")));
        }
        void SaveLayers() => PlayerPrefs.SetString("layers", string.Join(",", layers));
        static Btn Toggle(string text, bool on, Action<bool> set) { var b = new Btn(text, () => set(!on), on ? Pane.Look.Primary : Pane.Look.Button, "toggle"); return b; }
        static List<(string id, string name, string line, string text)> layerList;
        static List<(string id, string name, string line, string text)> Layers => layerList ??= J.A(Json.Parse(Resources.Load<TextAsset>("AgoraData/modes").text), "layers").Select(o => (J.S(o, "id"), J.S(o, "name"), J.S(o, "line"), J.S(o, "text"))).ToList();

        // ------------------------------------------------------------ choices
        void ShowChoice()
        {
            var q = M.Pending[0]; var D = Session.Data;
            if (q.Kind == "senate") { ShowSenate(q); return; }
            var body = Open(q.Title, Blurb(q.Kind), null, "choice"); var row = Kit.Box("cards").Untouched(); body.Add(row);
            void Card(string name, string from, string text, int i, VisualElement art = null, string extra = null)
            {
                var c = new Pane(Pane.Look.Card, "pick"); c.Edge(Kit.Hex("#95aec4")); if (art != null) c.Add(art); c.With(Kit.Text(name, "pick-name"), Kit.Text(from, "pick-from"), Kit.Text(text, "pick-text")); if (!string.IsNullOrEmpty(extra)) c.Add(Kit.Text(extra, "pick-text", "pick-extra"));
                c.RegisterCallback<ClickEvent>(_ => { if (!S.Answer(i)) return; Sound.Play("reveal", .7f); CloseModal(); S.Save(); Refresh(); }); row.Add(c);
            }
            for (int i = 0; i < q.Options.Count; i++)
            {
                var id = q.Options[i];
                if (q.Kind == "counsel") { var c = D.CounselOf(id); Card(c.Name, c.From, c.Text, i, null, (M.CounselFits(id, M.You) ? "Your floor already fits: " : "") + c.Big); }
                else if (q.Kind == "blessing") { var b = D.BlessingOf(id); Card(b.Name, b.From, b.Text, i); }
                else if (q.Kind == "relic") { var r = D.RelicOf(id); Card(r.Name, r.From, r.Text, i); }
                else if (q.Kind == "statesman") { var s = D.StatesmanOf(id); Card(s.Name, s.From, s.Text, i, null, $"{s.Move}: {s.MoveText}"); }
                else Card(id, "", "", i);
            }
            if (q.Tiles != null) for (int i = 0; i < q.Tiles.Count; i++) { var t = q.Tiles[i]; var l = D.LandOf(t.Land); Card($"{l.Name} {t.N}", $"pays ×{D.Pays[t.N]}", l.Text, i); }
            if (q.Carousel != null) for (int i = 0; i < q.Carousel.Count; i++)
            {
                var o = q.Carousel[i]; var c = G[o.Cid]; int k = i; var v = new Pane(Pane.Look.Card, "pick", "ring-pick"); v.Edge(Kit.Cost(c.Cost), 2); var it = G.Items[o.Item]; bool pair = M.You.Owned.Any(u => u.Cid == o.Cid && u.Star == 1);
                v.With(Kit.Portrait(c.Id, c.Name, "ring-art"), Kit.Text(c.Name, "pick-name"), Kit.Text(string.Join(", ", c.Traits.Where(G.Synergies.ContainsKey).Select(t => G.Synergies[t].Name)), "pick-from"), Kit.Box("row").Untouched().With(Kit.ItemIcon(G, o.Item, "tray-item"), Kit.Text(it.Name + (pair ? "\n<color=#f6dca0>you have one</color>" : ""), "pick-from")));
                Tip(v, CreatureText(c, 1)); v.RegisterCallback<ClickEvent>(_ => { if (!S.Answer(k)) return; Sound.Play("reveal", .7f); CloseModal(); S.Save(); Refresh(); }); row.Add(v);
            }
        }
        static string Blurb(string kind) => kind switch
        {
            "carousel" => "Take one creature and the item it carries. Whoever has the least health chooses first.", "counsel" => "One philosopher will advise your whole side for the rest of the game.", "blessing" => "One god’s favour sets the great rule of your game.",
            "relic" => "A relic stays with the creature you give it to.", "statesman" => "Your voice in the senate, with one special move.", "tile" => "Two dice roll each round. Your land pays when its number comes up.", _ => "",
        };

        void ShowSenate(Choice q)
        {
            int law = 0, votes = 0; bool bribe = false, move = false; string name = null; var sm = M.You.Statesman != null ? Session.Data.StatesmanOf(M.You.Statesman) : null;
            void Draw()
            {
                var body = Open(q.Title, "Every keeper backs one law. The one with the most votes rules this stage.", null, "choice"); var row = Kit.Box("cards").Untouched(); body.Add(row);
                for (int i = 0; i < q.Laws.Count; i++) { int k = i; var d = M.Describe(q.Laws[i]); bool on = (bribe ? q.Bribe.Law : law) == i; var c = new Pane(on ? Pane.Look.Button : Pane.Look.Card, "pick"); c.Edge(on ? Kit.Hex("#f6dca0") : Kit.Hex("#95aec4"), on ? 2.5f : 1); c.With(Kit.Text(d.name, "pick-name"), Kit.Text(d.text, "pick-text")); c.RegisterCallback<ClickEvent>(_ => { law = k; bribe = false; Draw(); }); row.Add(c); }
                int most = Mathf.Min(3, M.You.Gold / M.VoteCost); var opts = Row(Kit.Text($"Extra votes, {M.VoteCost} gold each:", "advice")); for (int n = 0; n <= 3; n++) { int k = n; var b = Toggle(n.ToString(), votes == n, _ => { votes = k; Draw(); }); b.SetEnabled(n <= most); opts.Add(b); } body.Add(opts);
                if (q.Bribe != null) body.Add(Row(Toggle($"Take {q.Bribe.Gold} gold from {M.Players[q.Bribe.From].Name} to back {M.Describe(q.Laws[q.Bribe.Law]).name}", bribe, v => { bribe = v; Draw(); })));
                if (sm != null && M.MoveReady) body.Add(Row(Toggle($"{sm.Name}: {sm.Move}", move, v => { move = v; Draw(); }), Kit.Text(sm.MoveText, "advice")));
                if (move && sm?.Id == "cleopatra") { var laws = Row(Kit.Text("Put forward:", "advice")); foreach (var l in Session.Data.Laws) { var x = l; laws.Add(Toggle(l.Name, name == l.Id, _ => { name = x.Id; Draw(); })); } body.Add(laws); }
                body.Add(new Btn("CAST YOUR VOTE", () => { if (!S.Answer(new SenateChoice { Law = law, Buy = votes, Bribe = bribe, Move = move, Name = name })) return; Sound.Play("horn", .5f); CloseModal(); S.Save(); Refresh(); if (M.Law != null) { var d = M.Describe(M.Law); Toast($"The senate passed <b>{d.name}</b>. {d.text}"); } }, Pane.Look.Primary, "wide-btn"));
            }
            Draw();
        }

        void ShowWonders()
        {
            var body = Open("Wonders", "Lay stone with gold. The first keeper to finish a wonder keeps its power; the rest get half their stone back.", Shut, "choice"); var row = Kit.Box("cards").Untouched(); body.Add(row); var me = M.You;
            foreach (var w in M.RegionWonders())
            {
                var st = M.Wonders[w.Id]; int mine = st.Laid.TryGetValue(0, out var n) ? n : 0; var lead = st.Laid.Where(k => k.Key != 0).OrderByDescending(k => k.Value).FirstOrDefault(); var c = new Pane(Pane.Look.Card, "pick"); var bar = new Bar("keeper-bar"); bar.Set(mine / (float)w.Cost); bar.Colour = Kit.Hex("#f6dca0");
                c.With(Kit.Text(w.Name, "pick-name"), Kit.Text(w.Text, "pick-text"), bar, Kit.Text(st.By is int by ? (by == 0 ? "Yours" : M.Players[by].Name + " finished it") : $"{mine} of {w.Cost}" + (lead.Value > 0 ? $"   {M.Players[lead.Key].Name}: {lead.Value}" : ""), "pick-from"));
                if (st.By == null) { var r = Row(); foreach (int k in new[] { 2, 4 }) { int x = k; var b = new Btn($"Lay {k}", () => { if (S.LayStone(w.Id, x)) Sound.Play("thud*", .6f); else Sound.Play("wrong", .5f); if (M.Pending.Count > 0) Shut(); else { Refresh(); ShowWonders(); } }); b.SetEnabled(me.Gold >= k); r.Add(b); } c.Add(r); }
                row.Add(c);
            }
            body.Add(new Btn("Done", Shut, Pane.Look.Primary, "wide-btn"));
        }

        void ShowScout(MatchPlayer p)
        {
            if (modal != null) return; var body = Open(p.Bot ? p.Name : "Your court", p.Bot ? p.Title + (string.IsNullOrEmpty(p.Style) ? "" : "\n" + p.Style) : null, Shut, "choice"); var units = M.Fielded(p);
            body.Add(Kit.Text($"Level {p.Level}, {Mathf.Max(0, p.Hp)} health, {p.PvpWins} rival fights won", "advice"));
            body.Add(Row(Synergies.Counts(G, units.Select(u => u.Cid)).Where(k => Synergies.Tier(G, k.Key, k.Value) > 0).Select(k => { var c = new Pane(Pane.Look.Card, "chip"); c.Add(Kit.Text($"{G.Synergies[k.Key].Name} {k.Value}", "chip-text")); Tip(c, TraitTip(G.Synergies[k.Key], Synergies.Tier(G, k.Key, k.Value))); return (VisualElement)c; }).ToArray()));
            var row = Kit.Box("cards").Untouched(); body.Add(row); foreach (var u in units) { var c = G[u.Cid]; var v = new Pane(Pane.Look.Card, "pick", "small-pick"); v.Edge(Kit.Cost(c.Cost), 2); v.With(Kit.Portrait(c.Id, c.Name, u.Star, "ring-art"), new Stars(u.Star), Kit.Text(c.Name, "pick-name"), Carried(u)); Tip(v, CreatureText(c, u.Star)); row.Add(v); }
            if (units.Count == 0) row.Add(Kit.Text("No one on the floor.", "advice")); body.Add(new Btn("Done", Shut, Pane.Look.Primary, "wide-btn"));
        }

        // ------------------------------------------------------------ after a fight
        static string Tally(Battle b) => string.Join("\n", b.Units.Where(u => u.Side == 'A' && !u.Clone).OrderByDescending(u => u.Dealt).Take(6).Select(u => $"{u.D.Name}  <color=#f6dca0>{u.Dealt:0}</color> dealt, {u.Taken:0} taken" + (u.Healed > 0 ? $", {u.Healed:0} healed" : "")));
        void ShowResult(FightResult r, MatchPlayer opp, int hpBefore)
        {
            string what = r.Won ? "VICTORY" : r.Lost ? "DEFEAT" : "A DRAW", gold = string.Join("   ", M.LastIncome.Select(x => $"{x.Key} {x.Value}"));
            var b = new Pane(Pane.Look.Panel, "result").Untouched(); b.Edge(r.Won ? Kit.Hex("#f6dca0") : r.Lost ? Kit.Hex("#ff4d5e") : Kit.Hex("#95aec4"), 2);
            b.With(Kit.Text(what, "result-name", r.Won ? "won" : r.Lost ? "lost" : "drawn"), Kit.Text(opp != null ? (r.Won ? $"You beat {opp.Name}" : r.Damage > 0 ? $"{opp.Name} took {r.Damage} of your health" : opp.Name) : r.Won ? "The wild creatures scatter" : "The wild creatures hold the floor", "advice"));
            if (r.Loot.Count > 0) { var l = Kit.Box("row").Untouched(); foreach (var i in r.Loot) l.Add(Kit.ItemIcon(G, i, "tray-item")); b.Add(l); } if (gold != "") b.Add(Kit.Text("Gold   " + gold, "result-gold")); if (!string.IsNullOrEmpty(tally)) b.Add(Kit.Text(tally, "result-tally"));
            hud.Add(b); b.schedule.Execute(() => b.AddToClassList("shown")).StartingIn(20); b.schedule.Execute(() => b.RemoveFromClassList("shown")).StartingIn(4200); b.schedule.Execute(b.RemoveFromHierarchy).StartingIn(4700);
        }
        void ShowOver()
        {
            var o = M.Over; Session.Forget(); Sound.Cue(o.Won ? "victory" : "title", true); var body = Open(o.Won ? "The last keeper standing" : $"You finished {Place(o.Place)}", o.Won ? "The myths are yours. The others have gone quiet." : "Your creatures walk back into their stories.", null, "choice");
            var first = M.Players.FirstOrDefault(p => p.Alive && p.Bot); if (!o.Won && first?.Keeper != null && first.Keeper.Lines.TryGetValue("first", out var l)) body.Add(Kit.Text($"<b>{first.Name}</b>  “{Kit.Pick(l)}”", "advice"));
            int won = M.History.Count(h => h.Won), lost = M.History.Count(h => h.Lost); body.Add(Kit.Text($"Round {M.Now.Label}. {won} fights won, {lost} lost. Level {M.You.Level}", "advice"));
            var row = Kit.Box("cards").Untouched(); body.Add(row); foreach (var u in M.You.Board) { var c = G[u.Cid]; var v = new Pane(Pane.Look.Card, "pick", "small-pick"); v.Edge(Kit.Cost(c.Cost), 2); v.With(Kit.Portrait(c.Id, c.Name, u.Star, "ring-art"), new Stars(u.Star), Kit.Text(c.Name, "pick-name")); row.Add(v); }
            body.Add(new Btn("PLAY AGAIN", () => { CloseModal(); Leave(); }, Pane.Look.Primary, "wide-btn"));
        }
        static string Place(int n) => n == 1 ? "first" : n == 2 ? "second" : n == 3 ? "third" : n + "th";

        // ------------------------------------------------------------ settings
        void ShowSettings()
        {
            if (modal != null && S != null && M.Pending.Count > 0) return; float was = Time.timeScale; if (Fighting) Time.timeScale = 0; void Done() { Time.timeScale = 1; Shut(); }
            var body = Open(S != null ? "Paused" : "Settings", null, Done, "menu");
            body.Add(Slide("Music", Sound.MusicVolume, v => Sound.MusicVolume = v)); body.Add(Slide("Sounds", Sound.EffectVolume, v => Sound.EffectVolume = v));
            body.Add(Row(Toggle("Full scenery", PlayerPrefs.GetInt("lite", 0) == 0, v => { PlayerPrefs.SetInt("lite", v ? 0 : 1); Toast("Takes effect the next time you open the game"); ShowSettings(); })));
            if (S != null && log.Count > 0) body.Add(Kit.Text(string.Join("\n", log.Skip(Math.Max(0, log.Count - 10))), "log"));
            if (!tall) body.Add(Kit.Text("Keys: 1 to 5 buy, D roll, F experience, E sell the chosen creature, Space fight or change speed, Esc this menu", "hint"));
            body.Add(new Btn(S != null ? "Back to the match" : "Done", Done, Pane.Look.Primary, "wide-btn")); if (S != null && !Fighting) body.Add(new Btn("The codex", () => { Time.timeScale = 1; ShowCodex(); }, Pane.Look.Button, "wide-btn")); if (S != null && !Fighting) body.Add(new Btn("Save and leave", () => { Time.timeScale = 1; CloseModal(); Leave(); }, Pane.Look.Button, "wide-btn")); else if (S == null && !Application.isMobilePlatform) body.Add(new Btn("Quit", Application.Quit, Pane.Look.Button, "wide-btn"));
        }
        static VisualElement Slide(string name, float v, Action<float> set) { var s = new Slider(0, 1) { value = v }; s.AddToClassList("slide"); s.RegisterValueChangedCallback(e => set(e.newValue)); return Kit.Box("row").With(Kit.Text(name, "slide-name"), s); }
    }
}
