// The codex: every creature, bond and item, to read at leisure. Also the card for a fighter tapped in the middle of a fight.
using System.Collections.Generic;
using System.Linq;
using Agora.Core;
using UnityEngine;
using UnityEngine.UIElements;

namespace Agora.View
{
    public sealed partial class AgoraGame
    {
        string codexPage = "creatures", codexRegion = "mideast";

        void ShowCodex()
        {
            if (S != null && (M.Pending.Count > 0 || Fighting)) return;
            var body = Open("The codex", null, Shut, "codex");
            body.Add(Row(Toggle("Creatures", codexPage == "creatures", _ => { codexPage = "creatures"; ShowCodex(); }), Toggle("Bonds", codexPage == "bonds", _ => { codexPage = "bonds"; ShowCodex(); }), Toggle("Items", codexPage == "items", _ => { codexPage = "items"; ShowCodex(); })));
            if (codexPage == "creatures") Creatures(body); else if (codexPage == "bonds") Bonds(body); else ItemList(body);
            body.Add(new Btn("Close", Shut, Pane.Look.Primary, "wide-btn"));
        }
        void Creatures(VisualElement body)
        {
            var lands = Kit.Box("row", "wrap"); body.Add(lands); foreach (var id in Session.Data.Regions) { var r = G.Regions.Find(x => x.Id == id); lands.Add(Toggle(r.Name, codexRegion == id, _ => { codexRegion = id; ShowCodex(); })); }
            void Group(string title, IEnumerable<Champion> all)
            {
                var list = all.OrderBy(c => c.Cost).ThenBy(c => c.Name).ToList(); if (list.Count == 0) return; body.Add(Kit.Text(title, "head")); var row = Kit.Box("cards").Untouched(); body.Add(row);
                foreach (var c in list) { var v = new Pane(Pane.Look.Card, "pick", "small-pick"); v.Edge(Kit.Cost(c.Cost), 2); v.With(Kit.Portrait(c.Id, c.Name, "ring-art"), Kit.Text(c.Name, "pick-name")); Tip(v, CreatureText(c, 1)); v.RegisterCallback<ClickEvent>(_ => { Sound.Play("click*", .4f); ShowCreature(c); }); row.Add(v); }
            }
            var here = G.Champions.Where(c => c.Region == codexRegion).ToList();
            Group("IN THE SHOP", here.Where(c => c.Rigged && !c.Dragon)); Group("DRAGONS, FROM EGGS", here.Where(c => c.Dragon)); Group("STILL TO ARRIVE", here.Where(c => !c.Rigged && !c.Dragon));
        }
        void ShowCreature(Champion c)
        {
            var body = Open(c.Name, c.Epithet, ShowCodex, "codex"); var row = Kit.Box("cards").Untouched(); body.Add(row); bool forms = CardArt.HasRanks(c.Id);
            for (int star = 1; star <= (forms ? 3 : 1); star++)
            {
                var v = new Pane(Pane.Look.Card, "pick", "form-pick");
                v.Edge(Kit.Cost(c.Cost), 2);
                string title = forms ? CreatureLooks.Title(c.Id, star) : null;
                v.With(Kit.Portrait(c.Id, c.Name, star, "form-art"), forms ? new Stars(star) : null,
                    string.IsNullOrEmpty(title) ? null : Kit.Text(title, "pick-name"));
                row.Add(v);
            }
            body.Add(Kit.Text($"{c.Cost} gold.  {string.Join(", ", c.Traits.Where(G.Synergies.ContainsKey).Select(t => G.Synergies[t].Name))}", "codex-text"));
            if (!string.IsNullOrEmpty(c.Myth)) body.Add(Kit.Text(c.Myth, "codex-text", "myth"));
            if (c.Ability != null) body.Add(Kit.Text($"<color=#f6dca0>{c.Ability.Name}</color>  {Kit.Say(G, c.Ability, 1)}", "codex-text"));
            string Row3(string name, System.Func<int, object> f) => $"<color=#93a7ba>{name}</color>  {f(1)} / {f(2)} / {f(3)}";
            body.Add(Kit.Text("At one, two and three stars:   " + string.Join("    ", Row3("Health", s => Battle.StatsOf(G, c.Id, s).hp), Row3("Attack", s => Battle.StatsOf(G, c.Id, s).atk), Row3("Armour", s => Battle.StatsOf(G, c.Id, s).arm)), "codex-text"));
            if (c.Quest != null) body.Add(Kit.Text($"<color=#f6dca0>To hatch it</color>  {c.Quest.Text}", "codex-text"));
            body.Add(new Btn("Back to the codex", ShowCodex, Pane.Look.Primary, "wide-btn"));
        }
        void Bonds(VisualElement body)
        {
            foreach (var group in G.Synergies.Values.GroupBy(s => s.Group))
            {
                body.Add(Kit.Text(group.Key switch { "realm" => "LANDS", "kind" => "NATURES", "role" => "ROLES", _ => "DRAGONKIN" }, "head"));
                foreach (var s in group) { var dot = Kit.Box("trait-dot").Untouched(); dot.style.backgroundColor = Kit.Hex(s.Colour); body.Add(Kit.Box("bond").Untouched().With(dot, Kit.Text(TraitTip(s, 0), "codex-text"))); }
            }
        }
        void ItemList(VisualElement body)
        {
            foreach (var part in new[] { true, false })
            {
                body.Add(Kit.Text(part ? "PARTS" : "FORGED FROM TWO PARTS", "head"));
                foreach (var i in G.Items.Values.Where(i => i.IsComponent == part)) body.Add(Kit.Box("bond").Untouched().With(Kit.ItemIcon(G, i.Id, "tray-item"), Kit.Text($"<b>{i.Name}</b>  {i.Text}" + (part ? "" : $"\n<color=#93a7ba>{G.Items[i.A].Name} and {G.Items[i.B].Name}</color>"), "codex-text")));
            }
        }

        // ------------------------------------------------------------ a fighter, live
        BoardView.Figure watched; VisualElement watch; Label watchText; float watchNext;
        void Watch(BoardView.Figure f)
        {
            watch?.RemoveFromHierarchy(); watch = null; watched = f == watched ? null : f; if (watched?.Unit == null) { watched = null; return; } var c = watched.Unit.D;
            watch = new Pane(Pane.Look.Panel, "info", "watch"); watch.With(Kit.Portrait(c.Id, c.Name, watched.Unit.Star, "info-art"), watchText = Kit.Text("", "info-body")); watch.pickingMode = PickingMode.Ignore; hud.Add(watch); watchNext = 0; TickWatch();
        }
        void Unwatch() { watched = null; watch?.RemoveFromHierarchy(); watch = null; }
        void TickWatch()
        {
            if (watched == null) return; if (!Fighting) { Unwatch(); return; } if (Time.unscaledTime < watchNext) return; watchNext = Time.unscaledTime + .15f; var u = watched.Unit;
            string N(string name, double v, string end = "") => $"<color=#93a7ba>{name}</color> {System.Math.Round(v)}{end}   ";
            watchText.text = $"<b>{u.D.Name}</b>  <color=#93a7ba>{(u.Side == 'A' ? "yours" : "theirs")}{(CreatureLooks.Title(u.Cid, u.Star) is string t ? ", " + t : "")}</color>\n" + (!u.Alive ? "Fallen" :
                N("Health", u.Hp) + $"<color=#93a7ba>of</color> {System.Math.Round(u.MaxHp)}   " + (u.Shield > 0 ? N("Shield", u.Shield) : "") + "\n" + N("Attack", u.Atk * u.AtkMul) + N("Armour", u.Arm) + N("Crit", u.Crit * 100, "%") + "\n" + N("Power", u.Mana) + $"<color=#93a7ba>of</color> {System.Math.Round(u.MaxMana)}   " + (u.Stun > 0 ? "<color=#f6dca0>Stunned</color>" : ""));
        }
    }
}
