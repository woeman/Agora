// The planning screen: shop, bench, synergies, items, rivals; dragging; and the fight's health bars and numbers.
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
        VisualElement hud, world, info, traits, tray, lobby, bench, shop, status, side, bars, chips, dragonRow, plan, fightBar, ghost, toasts; Label round, hpText, goldText, levelText, placesText, speedText, versus;
        Bar xpBar, hpBar; Btn fightBtn, rollBtn, xpBtn, lockBtn; readonly List<string> log = new List<string>();
        int? selected; int? pickedItem; string pickedRelic;

        void BuildHud()
        {
            root.Clear(); modal = null; barOf.Clear(); numbers.Clear(); log.Clear();
            hud = Kit.Box("hud").Untouched(); root.Add(hud);
            world = Kit.Box("world"); hud.Add(world); bars = Kit.Box("world").Untouched(); hud.Add(bars);
            world.RegisterCallback<PointerDownEvent>(FloorDown);
            world.RegisterCallback<PointerMoveEvent>(e => { if (!Fighting && drag == null) Hover(e.position); });

            round = Kit.Text("", "round"); chips = Kit.Box("chips").Untouched(); hpText = Kit.Text("", "hp"); hpBar = new Bar("hp-bar");
            hud.Add(new Pane(Pane.Look.Panel, "top").With(Kit.Text("AGORA", "brand"), round, chips, Kit.Box("hp-wrap").Untouched().With(hpText, hpBar), new Btn("Menu", ShowSettings, Pane.Look.Button, "small")));

            traits = Kit.Box("list").Untouched(); tray = Kit.Box("tray").Untouched(); dragonRow = Kit.Box("eggs").Untouched();
            side = new Pane(Pane.Look.Panel, "left").With(Kit.Text("SYNERGIES", "head"), Scroll(traits), Kit.Text("DRAGON EGGS", "head", "egg-head"), dragonRow, Kit.Text("ITEMS", "head"), tray);
            hud.Add(side); lobby = Kit.Box("list").Untouched(); hud.Add(new Pane(Pane.Look.Panel, "right").With(Kit.Text("KEEPERS", "head"), Scroll(lobby)));

            plan = Kit.Box("plan").Untouched(); hud.Add(plan); info = Kit.Box("info-place").Untouched(); hud.Add(info);
            status = Kit.Box("status").Untouched(); bench = new Pane(Pane.Look.Panel, "bench"); shop = Kit.Box("shop").Untouched();
            levelText = Kit.Text("", "level"); placesText = Kit.Text("", "places"); xpBar = new Bar("xp-bar"); goldText = Kit.Text("", "gold");
            xpBtn = new Btn("", Xp, Pane.Look.Button, "shop-btn"); rollBtn = new Btn("", Roll, Pane.Look.Button, "shop-btn"); lockBtn = new Btn("Lock", () => { S.ToggleLock(); Refresh(); }, Pane.Look.Button, "shop-btn"); fightBtn = new Btn("FIGHT", Fight, Pane.Look.Primary, "fight");
            plan.With(status, bench, Kit.Box("deal").Untouched().With(
                new Pane(Pane.Look.Panel, "purse").With(Kit.Box("row").Untouched().With(levelText, placesText), xpBar, Kit.Box("row").Untouched().With(xpBtn, rollBtn)), shop,
                new Pane(Pane.Look.Panel, "purse", "purse-right").With(Kit.Box("row").Untouched().With(goldText, lockBtn), fightBtn)));

            speedText = Kit.Text("", "btn-text"); versus = Kit.Text("", "versus");
            fightBar = Kit.Box("fight-bar").Untouched().With(versus, new Btn("Speed", CycleSpeed, Pane.Look.Button, "speed"), new Btn("Skip", Board.Skip, Pane.Look.Button, "speed")); hud.Add(fightBar); fightBar.style.display = DisplayStyle.None;
            ghost = Kit.Box("ghost").Untouched(); hud.Add(ghost); ghost.style.display = DisplayStyle.None; toasts = Kit.Box("toasts").Untouched(); hud.Add(toasts);
            hud.RegisterCallback<PointerMoveEvent>(DragMove); hud.RegisterCallback<PointerUpEvent>(DragEnd); hud.RegisterCallback<PointerCaptureOutEvent>(_ => DragCancel());
        }
        static VisualElement Scroll(VisualElement v) { var s = new ScrollView(ScrollViewMode.Vertical) { horizontalScrollerVisibility = ScrollerVisibility.Hidden, verticalScrollerVisibility = ScrollerVisibility.Hidden }; s.AddToClassList("scroll"); s.Add(v); return s; }

        // ------------------------------------------------------------ redraw the panels from the match
        void Refresh()
        {
            if (S == null) return; ReadEvents(); var me = M.You; Board.Sync(me, drag?.Uid);
            round.text = $"Round {M.Now.Label}   <color=#b8c8d9>{KindName(M.Now.Kind)}</color>"; hpText.text = Mathf.Max(0, me.Hp) + " health"; hpBar.Set(me.Hp / (float)M.StartHp);
            Chips(); Traits(); Eggs(); Tray(); Lobby(); Bench(); ShopRow(); Status();
            goldText.text = $"{me.Gold} <size=60%>gold</size>"; levelText.text = "Level " + me.Level; placesText.text = $"{M.Places(me.Board)}/{me.Level} on the floor";
            int need = me.Level < G.Rules.MaxLevel ? G.Rules.XpNeed[me.Level] : 0; xpBar.Set(need > 0 ? me.Xp / (float)need : 1);
            xpBtn.Text = need > 0 ? $"XP {me.Xp}/{need}  <color=#f6dca0>{Session.Data.XpBuy}g</color>" : "Top level"; xpBtn.SetEnabled(need > 0 && me.Gold >= Session.Data.XpBuy);
            int rc = M.RollCost(me); rollBtn.Text = rc == 0 ? "Roll  <color=#f6dca0>free</color>" : $"Roll  <color=#f6dca0>{rc}g</color>"; rollBtn.SetEnabled(me.Gold >= rc); lockBtn.Text = me.Locked ? "Locked" : "Lock"; lockBtn.EnableInClassList("on", me.Locked);
            fightBtn.Text = M.Now.Kind == "carousel" ? "ON WITH IT" : "FIGHT";
            if (!Fighting && modal == null && M.Over == null && M.Pending.Count > 0) ShowChoice();
        }
        static string KindName(string k) => k == "pve" ? "Wild creatures" : k == "carousel" ? "The carousel" : "A rival";

        void Chips()
        {
            chips.Clear(); void Chip(string t, string tip) { var p = new Pane(Pane.Look.Card, "chip"); p.Add(Kit.Text(t, "chip-text")); Tip(p, tip); chips.Add(p); }
            var me = M.You; if (M.On("odyssey")) Chip(M.RegionName(M.Region), "The journey moves to a new region every stage.");
            if (M.Law != null) { var d = M.Describe(M.Law); Chip(d.name, "<b>The law in force</b>\n" + d.text); }
            if (M.Dice != null) Chip($"Dice {M.Dice[0]} + {M.Dice[1]}", string.Join("\n", me.Tiles.Select(t => $"{Session.Data.LandOf(t.Land).Name} {t.N}: {Session.Data.LandOf(t.Land).Text}")) + (M.Raid is int raid ? $"\nRaiders hold every {raid}." : ""));
            if (me.Blessing != null) { var b = Session.Data.BlessingOf(me.Blessing); Chip(b.Name, $"<b>{b.Name}’s blessing</b>\n{b.Text}"); }
            if (me.Statesman != null) { var s = Session.Data.StatesmanOf(me.Statesman); Chip(s.Name, $"<b>{s.Name}</b>\n{s.Text}\n<b>{s.Move}</b>  {s.MoveText}"); }
            foreach (var id in me.Counsel) { var c = Session.Data.CounselOf(id); Chip(c.Name, $"<b>{c.Name}</b>  {c.From}\n{c.Text}\n{(M.CounselFits(id, me) ? "<color=#f6dca0>In force:</color> " : "")}{c.Big}"); }
            if (M.On("caravans")) foreach (var r in M.RoutesHeld(me)) Chip(r.Name, $"This trade route pays {Session.Data.RouteGold} gold a round.");
            if (M.On("monumental")) { var b = new Btn("Wonders", ShowWonders, Pane.Look.Button, "small"); chips.Add(b); }
            if (me.Relics.Any(r => r.Id == "tripod") && me.TripodStage != M.Now.Stage && M.Dice != null) chips.Add(new Btn("Ask the Pythia", () => { S.Tripod(); Refresh(); }, Pane.Look.Button, "small"));
        }

        void Traits()
        {
            traits.Clear();
            foreach (var kv in Synergies.Counts(G, M.You.Board.Select(u => u.Cid)).Select(k => (s: G.Synergies[k.Key], n: k.Value, t: Synergies.Tier(G, k.Key, k.Value))).OrderByDescending(x => x.t).ThenByDescending(x => x.n))
            {
                int next = kv.s.Thresholds.FirstOrDefault(x => x > kv.n); var row = Kit.Box("trait"); row.EnableInClassList("active", kv.t > 0);
                var dot = Kit.Box("trait-dot").Untouched(); dot.style.backgroundColor = kv.t > 0 ? Kit.Hex(kv.s.Colour) : Kit.Hex("#33465a"); dot.Add(Kit.Text(kv.n.ToString(), "trait-n"));
                row.With(dot, Kit.Text(kv.s.Name, "trait-name"), Kit.Text(next > 0 ? $"{kv.n}/{next}" : "full", "trait-next")); Tip(row, TraitTip(kv.s, kv.t)); traits.Add(row);
            }
            if (traits.childCount == 0) traits.Add(Kit.Text("Creatures that share a land, nature or role make each other stronger. Put some on the floor.", "hint"));
        }
        string TraitTip(Synergy s, int tier) => $"<b>{s.Name}</b>  {s.About}\n" + string.Join("\n", s.Tiers.Select((t, i) => i + 1 == tier ? $"<color=#f6dca0>{s.Thresholds[i]}  {t}</color>" : $"<color=#93a7ba>{s.Thresholds[i]}  {t}</color>"));

        void Eggs()
        {
            dragonRow.Clear();
            foreach (var e in M.Eggs)
            {
                var d = G[e.Key]; var q = d.Quest; var row = Kit.Box("egg"); row.EnableInClassList("active", e.Value.Done);
                row.With(Kit.Portrait(d.Id, d.Name, "egg-art"), Kit.Text(e.Value.Done ? d.Name + "  hatched" : $"{d.Name}  {e.Value.N}/{q?.Goal ?? 1}", "trait-name"));
                Tip(row, $"<b>{d.Name}</b>  {q?.Name}\n{q?.Text}\n<i>{q?.Flavour}</i>\n" + (e.Value.Done ? $"Hatched: from level {G.Rules.DragonLevel} it can turn up in your shop." : "Do this to hatch the egg.")); dragonRow.Add(row);
            }
        }
        void Tray()
        {
            tray.Clear(); var me = M.You;
            for (int i = 0; i < me.Tray.Count; i++)
            {
                int k = i; var it = G.Items[me.Tray[i]]; var v = Kit.ItemIcon(G, it.Id, "tray-item"); v.pickingMode = PickingMode.Position; v.EnableInClassList("picked", pickedItem == i); Tip(v, $"<b>{it.Name}</b>\n{it.Text}\n{Forges(it)}");
                v.RegisterCallback<PointerDownEvent>(e => { StartDrag(new Drag { Item = k, Art = Kit.ItemIcon(G, it.Id, "ghost-item") }, e); }); tray.Add(v);
            }
            foreach (var r in me.Relics)
            {
                var c = Session.Data.RelicOf(r.Id); var who = r.Uid is int u ? me.Owned.FirstOrDefault(x => x.Uid == u) : null; var b = new Pane(Pane.Look.Card, "chip", "relic"); b.Add(Kit.Text(c.Name, "chip-text")); if (pickedRelic == r.Id) b.Edge(Kit.Hex("#f6dca0"), 2);
                Tip(b, $"<b>{c.Name}</b>  {c.From}\n{c.Text}\n" + (who != null ? "Carried by " + G[who.Cid].Name : "Tap it, then tap a creature to carry it.")); b.RegisterCallback<PointerDownEvent>(_ => { pickedRelic = pickedRelic == r.Id ? null : r.Id; Refresh(); }); tray.Add(b);
            }
            if (tray.childCount == 0) tray.Add(Kit.Text("Wild creatures drop items. Drag one onto a creature; two parts forge a full item.", "hint"));
        }
        string Forges(Item it) => !it.IsComponent ? "" : "<color=#93a7ba>With " + string.Join(", ", M.You.Tray.Distinct().Where(x => G.Items[x].IsComponent).Select(x => { var f = G.Items[Items.Key(it.Id, x)]; return $"{G.Items[x].Name}: {f.Name}"; }).Take(5)) + "</color>";

        void Lobby()
        {
            lobby.Clear();
            foreach (var p in M.Players.OrderByDescending(p => p.Alive).ThenByDescending(p => p.Hp).ThenBy(p => p.Out))
            {
                var row = Kit.Box("keeper"); row.EnableInClassList("me", !p.Bot); row.EnableInClassList("gone", !p.Alive); row.EnableInClassList("foe", Fighting && M.Fight?.Opponent == p.Id);
                var b = new Bar("keeper-bar"); b.Set(p.Hp / (float)M.StartHp); b.Colour = p.Bot ? Kit.Hex("#e0606c") : Kit.Hex("#4fc3ff");
                row.With(Kit.Box("row").Untouched().With(Kit.Text(p.Bot ? p.Name : "You", "keeper-name"), Kit.Text(p.Alive ? p.Hp.ToString() : "out", "keeper-hp")), b, Kit.Text($"Level {p.Level}" + (p.Streak > 1 ? $"   won {p.Streak}" : p.Streak < -1 ? $"   lost {-p.Streak}" : ""), "keeper-sub"));
                var who = p; row.RegisterCallback<ClickEvent>(_ => ShowScout(who)); lobby.Add(row);
            }
        }

        void Bench()
        {
            bench.Clear(); var me = M.You;
            for (int i = 0; i < Session.Data.Bench; i++)
            {
                var slot = Kit.Box("slot"); bench.Add(slot); if (i >= me.Bench.Count) continue;
                var u = me.Bench[i]; var c = G[u.Cid]; slot.AddToClassList("filled"); slot.EnableInClassList("picked", selected == u.Uid); slot.style.borderBottomColor = Kit.Cost(c.Cost); slot.With(Kit.Portrait(u.Cid, c.Name, u.Star, "fill"), new Stars(u.Star), Carried(u));
                slot.style.opacity = drag?.Uid == u.Uid ? .35f : 1; slot.RegisterCallback<PointerDownEvent>(e => { e.StopPropagation(); if (Fighting) return; if (pickedItem is int it) { Give(it, u.Uid); return; } if (Relic(u.Uid)) return; StartDrag(new Drag { Uid = u.Uid, Art = Kit.Portrait(u.Cid, c.Name, u.Star, "ghost-art") }, e); });
                slot.userData = u.Uid;
            }
        }
        VisualElement Carried(MatchUnit u) { var v = Kit.Box("carried").Untouched(); foreach (var i in u.Items) v.Add(Kit.ItemIcon(G, i, "tiny-item")); return v; }

        void ShopRow()
        {
            shop.Clear(); var me = M.You;
            for (int i = 0; i < Session.Data.Shop; i++)
            {
                int k = i; var cid = i < me.Shop.Count ? me.Shop[i] : null; if (cid == null) { shop.Add(new Pane(Pane.Look.Panel, "card", "sold")); continue; }
                var c = G[cid]; int price = M.PriceOf(cid); var card = new Pane(Pane.Look.Card, "card"); int have = me.Owned.Count(u => u.Cid == cid && u.Star == 1); card.Edge(have > 0 ? Kit.Hex("#f6dca0") : Kit.Cost(c.Cost), have > 0 ? 2.5f : 1.5f);
                // Preview the merge result, including a double promotion. The offer itself is one copy.
                int rank = have < 2 ? 1 : me.Owned.Count(u => u.Cid == cid && u.Star == 2) >= 2 ? 3 : 2;
                card.With(Kit.Portrait(cid, c.Name, rank, "card-art"), Kit.Text(c.Name, "card-name"), Kit.Text(string.Join("  ", c.Traits.Where(G.Synergies.ContainsKey).Select(t => G.Synergies[t].Name)), "card-traits"), new Pane(Pane.Look.Price, "price").With(Kit.Text(price.ToString(), "price-text")));
                if (rank > 1) card.Add(Kit.Text($"makes {rank} stars", "card-pair")); else if (have == 1) card.Add(Kit.Text("pair", "card-pair")); card.EnableInClassList("dear", me.Gold < price); Tip(card, CreatureText(c, 1)); card.RegisterCallback<ClickEvent>(_ => Buy(k)); shop.Add(card);
            }
        }

        string CreatureText(Champion c, int star)
        {
            var s = Battle.StatsOf(G, c.Id, star); string traits = string.Join(", ", c.Traits.Where(G.Synergies.ContainsKey).Select(t => G.Synergies[t].Name));
            return $"<b>{c.Name}</b>  <color=#93a7ba>{CreatureLooks.Title(c.Id, star) ?? c.Epithet}</color>\n{traits}\n<color=#93a7ba>Health</color> {s.hp}   <color=#93a7ba>Attack</color> {s.atk}   <color=#93a7ba>Armour</color> {s.arm}   <color=#93a7ba>Reach</color> {s.range}\n<color=#f6dca0>{c.Ability.Name}</color>  {Kit.Say(G, c.Ability, star)}";
        }
        // one steady row over the bench: what is selected, or a word of advice
        void Status()
        {
            status.Clear(); info.style.display = DisplayStyle.None; var u = selected is int id ? M.You.Owned.FirstOrDefault(x => x.Uid == id) : null; status.EnableInClassList("chosen", u != null);
            if (u == null) { status.Add(Kit.Text(pickedItem != null || pickedRelic != null ? "Now tap the creature that should carry it." : M.You.Board.Count == 0 ? "Drag creatures from the bench onto your half of the floor." : M.Places(M.You.Board) < M.You.Level && M.You.Bench.Count > 0 ? "There is room on the floor for another creature." : "Tap a creature to see its power. Three alike make it rise a star.", "advice")); return; }
            var c = G[u.Cid]; bool on = M.You.Board.Contains(u);
            info.style.display = DisplayStyle.Flex; info.Clear(); info.Add(new Pane(Pane.Look.Panel, "info").With(Kit.Portrait(c.Id, c.Name, u.Star, "info-art"), Kit.Box("info-text").Untouched().With(Kit.Text(CreatureText(c, u.Star), "info-body"), Carried(u)),
                Kit.Box("info-acts").Untouched().With(new Btn($"Sell  <color=#f6dca0>{M.SellValue(u)}g</color>", () => Sell(u.Uid)), on ? new Btn("To bench", () => { Try(S.ToBench(u.Uid), "place"); }) : new Btn("Place", () => { PlaceAnywhere(u); }))));
        }
        void PlaceAnywhere(MatchUnit u)
        {
            int want = G[u.Cid].Range >= 3 ? 7 : G[u.Cid].Range == 2 ? 6 : 4; foreach (int r in new[] { want, 4, 5, 6, 7 }) foreach (int c in new[] { 3, 2, 4, 1, 5, 0, 6 }) if (!M.You.Board.Any(b => b.C == c && b.R == r)) { Try(S.Place(u.Uid, c, r), "place"); return; }
        }
        void Select(int? uid) { selected = uid; pickedItem = null; pickedRelic = null; if (S != null && !Fighting) Refresh(); }
        bool Relic(int uid) { if (pickedRelic == null) return false; S.Equip(pickedRelic, uid); pickedRelic = null; Sound.Play("combine", .7f); Refresh(); return true; }

        // ------------------------------------------------------------ tips: hover with a mouse, press and hold with a finger
        Pane tip;
        void Tip(VisualElement v, string text)
        {
            if (string.IsNullOrEmpty(text)) return; v.pickingMode = PickingMode.Position;
            v.RegisterCallback<PointerEnterEvent>(e => { if (e.pointerType == UnityEngine.UIElements.PointerType.mouse) ShowTip(v, text); }); v.RegisterCallback<PointerLeaveEvent>(_ => HideTip()); v.RegisterCallback<DetachFromPanelEvent>(_ => { if (tipFor == v) HideTip(); });
            IVisualElementScheduledItem hold = null; v.RegisterCallback<PointerDownEvent>(e => { if (e.pointerType != UnityEngine.UIElements.PointerType.mouse) hold = v.schedule.Execute(() => ShowTip(v, text)).StartingIn(350); else HideTip(); }); v.RegisterCallback<PointerUpEvent>(_ => { hold?.Pause(); HideTip(); });
        }
        VisualElement tipFor;
        void ShowTip(VisualElement v, string text)
        {
            if (drag != null && drag.Moved) return; HideTip(); tipFor = v; tip = new Pane(Pane.Look.Panel, "tip"); tip.Edge(Kit.Hex("#c2d6df")); tip.pickingMode = PickingMode.Ignore; tip.Add(Kit.Text(text, "tip-text")); root.Add(tip); tip.style.opacity = 0;
            tip.RegisterCallback<GeometryChangedEvent>(_ =>
            {
                if (tip == null) return; var a = root.WorldToLocal(v.worldBound); float w = tip.layout.width, h = tip.layout.height, W = root.layout.width, H = root.layout.height;
                float x = a.center.x < W * .3f ? a.xMax + 8 : a.center.x > W * .7f ? a.xMin - w - 8 : a.center.x - w / 2, y = a.center.x < W * .3f || a.center.x > W * .7f ? a.yMin : a.yMin - h - 8; if (tall) { x = (W - w) / 2; y = a.yMin - h - 8; } if (y < 4) y = a.yMax + 8;
                tip.style.left = Mathf.Clamp(x, 4, Mathf.Max(4, W - w - 4)); tip.style.top = Mathf.Clamp(y, 4, Mathf.Max(4, H - h - 4)); tip.style.opacity = 1;
            });
        }
        void HideTip() { tip?.RemoveFromHierarchy(); tip = null; tipFor = null; }

        // ------------------------------------------------------------ dragging creatures and items
        sealed class Drag { public int? Uid, Item; public VisualElement Art; public Vector2 From; public bool Moved; public int Pointer; }
        Drag drag;
        void StartDrag(Drag d, PointerDownEvent e)
        {
            if (Fighting || drag != null || modal != null || court.Cinema) return; e.StopPropagation(); HideTip(); d.From = e.position; d.Pointer = e.pointerId; drag = d; ghost.Clear(); ghost.Add(d.Art); hud.CapturePointer(e.pointerId);
        }
        void DragMove(PointerMoveEvent e)
        {
            if (drag == null || e.pointerId != drag.Pointer) return; Vector2 p = e.position;
            if (!drag.Moved && (p - drag.From).magnitude > 9) { drag.Moved = true; ghost.style.display = DisplayStyle.Flex; if (drag.Uid is int uid) Board.Sync(M.You, uid); Sound.Play("whoosh*", .2f); }
            if (!drag.Moved) return; var l = hud.WorldToLocal(p); ghost.style.left = l.x; ghost.style.top = l.y;
            bool cell = Cell(p, out int c, out int r);
            if (drag.Uid is int id) Board.Light((x, y) => M.CanPlace(id, x, y) != Refusal.None ? 0 : cell && x == c && y == r ? 2 : 1); else Board.Light((x, y) => Board.At(x, y) == null ? 0 : cell && x == c && y == r ? 2 : 1);
            shop.EnableInClassList("selling", drag.Uid != null && shop.worldBound.Contains(p));
        }
        void DragEnd(PointerUpEvent e)
        {
            if (drag == null || e.pointerId != drag.Pointer) return; var d = drag; Vector2 p = e.position; DropGhost(); hud.ReleasePointer(e.pointerId);
            if (!d.Moved) { if (d.Uid is int u) { if (pickedItem is int it) Give(it, u); else if (!Relic(u)) { Sound.Play("click*", .4f); Select(selected == u ? null : u); } } else { int? was = pickedItem; selected = null; pickedItem = was == d.Item ? null : d.Item; Refresh(); } return; }
            bool cell = Cell(p, out int c, out int r); var slot = bench.Children().FirstOrDefault(x => x.worldBound.Contains(p));
            if (d.Uid is int uid)
            {
                if (shop.worldBound.Contains(p)) Sell(uid); else if (cell && !bench.worldBound.Contains(p)) Try(S.Place(uid, c, r), "place");
                else if (bench.worldBound.Contains(p) && M.You.Board.Any(x => x.Uid == uid)) Try(S.ToBench(uid), "place"); else Refresh();
            }
            else if (d.Item is int item)
            {
                int? to = slot?.userData is int b ? b : cell && Board.At(c, r) is BoardView.Figure f ? f.Owned.Uid : (int?)null; if (to is int target) Give(item, target); else Refresh();
            }
        }
        void DragCancel() { if (drag == null) return; DropGhost(); Refresh(); }
        void DropGhost() { drag = null; ghost.style.display = DisplayStyle.None; ghost.Clear(); Board.Light(null); shop.RemoveFromClassList("selling"); }

        bool Cell(Vector2 panel, out int c, out int r)
        {
            c = r = -1; var s = root.panel.visualTree.worldBound; var screen = new Vector3(panel.x / s.width * Screen.width, (1 - panel.y / s.height) * Screen.height, 0); var cam = Cam.GetComponent<Camera>();
            var ray = cam.ScreenPointToRay(screen); if (!new Plane(Vector3.up, Vector3.zero).Raycast(ray, out float d)) return false; return Cells.From(ray.GetPoint(d), out c, out r);
        }
        /// <summary>The creature under a point, judged by its body as well as its tile.</summary>
        BoardView.Figure Under(Vector2 p)
        {
            if (!Fighting && Cell(p, out int c, out int r) && Board.At(c, r) is BoardView.Figure f) return f; BoardView.Figure best = null; float near = 1e9f;
            foreach (var x in Fighting ? Board.Fighters.Values : (IEnumerable<BoardView.Figure>)Board.Yours.Values) { if (!x.V || x.V.Gone) continue; var a = ToPanel(x.V.transform.position); var b = ToPanel(x.V.Head); float h = Mathf.Abs(a.y - b.y); var q = root.WorldToLocal(p); if (q.y < b.y || q.y > a.y || Mathf.Abs(q.x - a.x) > h * .42f) continue; float d = Mathf.Abs(q.x - a.x); if (d < near) { near = d; best = x; } }
            return best;
        }
        void FloorDown(PointerDownEvent e)
        {
            if (modal != null) return; if (Fighting) { Watch(Under(e.position)); return; } var f = Under(e.position);
            if (f != null) { if (pickedItem is int it) { Give(it, f.Owned.Uid); return; } if (Relic(f.Owned.Uid)) return; StartDrag(new Drag { Uid = f.Owned.Uid, Art = Kit.Portrait(f.D.Id, f.D.Name, f.Owned.Star, "ghost-art") }, e); return; }
            if (selected is int uid && Cell(e.position, out int c, out int r) && r >= Cells.Half) { Try(S.Place(uid, c, r), "place"); return; }
            Select(null);
        }
        void Hover(Vector2 p) { if (selected is int uid) { bool on = Cell(p, out int c, out int r); Board.Light((x, y) => M.CanPlace(uid, x, y) != Refusal.None ? 0 : on && x == c && y == r ? 2 : 1); } else Board.Light(null); }

        // ------------------------------------------------------------ the bars over heads, and the numbers that float off
        sealed class Plate { public VisualElement Root; public Bar Hp, Mana; public Stars Stars; public VisualElement Items; public int ItemCount = -1; }
        readonly Dictionary<CreatureView, Plate> barOf = new Dictionary<CreatureView, Plate>(); readonly List<CreatureView> stale = new List<CreatureView>();
        Vector2 ToPanel(Vector3 w) => root.WorldToLocal(RuntimePanelUtils.CameraTransformWorldToPanel(root.panel, w, Cam.GetComponent<Camera>()));
        void TickBars()
        {
            foreach (var f in Fighting ? Board.Fighters.Values : (IEnumerable<BoardView.Figure>)Board.Yours.Values)
            {
                if (!f.V) continue;
                if (!barOf.TryGetValue(f.V, out var p))
                {
                    p = new Plate { Root = Kit.Box("plate").Untouched(), Hp = new Bar("plate-hp"), Mana = new Bar("plate-mana"), Stars = new Stars(f.V.Star), Items = Kit.Box("plate-items").Untouched() };
                    p.Hp.Colour = f.V.Side == 'A' ? Kit.Hex("#46cf86") : Kit.Hex("#ff5563"); p.Mana.Colour = Kit.Hex("#63b7ff"); p.Root.With(p.Stars, p.Hp, p.Mana, p.Items); bars.Add(p.Root); barOf[f.V] = p;
                }
                bool show = f.V.gameObject.activeInHierarchy && !f.V.Falling && !(f.Unit?.Hidden ?? false); p.Root.style.display = show ? DisplayStyle.Flex : DisplayStyle.None; if (!show) continue;
                var at = ToPanel(f.V.Head); p.Root.style.translate = new Translate(at.x, at.y); p.Stars.N = f.V.Star; bool fight = f.Unit != null && Fighting; p.Hp.style.display = p.Mana.style.display = fight ? DisplayStyle.Flex : DisplayStyle.None;
                if (fight) { p.Hp.Set(f.ShownHp, (float)(f.Unit.Shield / f.Unit.MaxHp)); p.Mana.Set((float)(f.Unit.Mana / Math.Max(1, f.Unit.MaxMana))); }
                var items = f.Owned != null ? (IList<string>)f.Owned.Items : f.Unit?.Items; if (items != null && items.Count != p.ItemCount) { p.ItemCount = items.Count; p.Items.Clear(); foreach (var i in items) p.Items.Add(Kit.ItemIcon(G, i, "tiny-item")); }
            }
            stale.Clear(); foreach (var k in barOf.Keys) if (!k) stale.Add(k); foreach (var k in stale) { barOf[k].Root.RemoveFromHierarchy(); barOf.Remove(k); }
        }
        sealed class Number { public Label L; public Vector3 At; public float T, Life, Drift; }
        readonly List<Number> numbers = new List<Number>();
        void Float(Vector3 at, string text, string kind, float life = .85f)
        {
            if (numbers.Count > 40) return; var l = Kit.Text(text, "number", kind); bars.Add(l); numbers.Add(new Number { L = l, At = at + new Vector3(UnityEngine.Random.Range(-.22f, .22f), 0, 0), Life = life, Drift = UnityEngine.Random.Range(-14f, 14f) });
        }
        void TickNumbers()
        {
            for (int i = numbers.Count - 1; i >= 0; i--)
            {
                var n = numbers[i]; n.T += Time.deltaTime / n.Life * Mathf.Sqrt(Mathf.Max(1, Board.Speed)); if (n.T >= 1) { n.L.RemoveFromHierarchy(); numbers.RemoveAt(i); continue; }
                var p = ToPanel(n.At); float rise = 1 - (1 - n.T) * (1 - n.T), s = n.T < .12f ? Mathf.Lerp(.5f, 1.25f, n.T / .12f) : Mathf.Lerp(1.25f, 1, (n.T - .12f) / .15f);
                n.L.style.translate = new Translate(p.x + n.Drift * n.T, p.y - rise * 46); n.L.style.scale = new Scale(new Vector3(s, s, 1)); n.L.style.opacity = Mathf.Clamp01((1 - n.T) * 2.6f);
            }
        }
        void OnFightEvent(BoardView.Figure f, BattleEvent e)
        {
            if (f == null || !f.V) return;
            switch (e.T)
            {
                case "dmg": if (e.N >= 1) Float(f.V.Chest, Mathf.Round((float)e.N).ToString(), e.How == "ab" ? "power" : e.How == "poison" ? "venom" : e.How == "light" ? "power" : f.V.Side == 'A' ? "hurt" : "harm"); break;
                case "heal": if (e.N >= 15) Float(f.V.Chest, "+" + Mathf.Round((float)e.N), "mend"); break;
                case "cast": Float(f.V.Head, e.How, "spell", 1.3f); break;
                case "crit": Float(f.V.Head, "Critical", "crit"); break; case "dodge": Float(f.V.Head, "Dodge", "quiet"); break; case "miss": Float(f.V.Head, "Miss", "quiet"); break; case "block": Float(f.V.Head, "Shield", "quiet"); break;
                case "rise": Float(f.V.Head, e.How == "weigh" ? "Weighed and returned" : "Rises again", "spell", 1.3f); break; case "devour": Float(f.V.Head, "Devoured", "crit", 1.2f); break;
            }
        }

        // ------------------------------------------------------------ the fight's own bar
        void ShowFight(MatchFight f)
        {
            info.style.display = DisplayStyle.None;
            plan.style.display = DisplayStyle.None; fightBar.style.display = DisplayStyle.Flex; hud.AddToClassList("fighting"); var opp = f.Opponent is int o ? M.Players[o] : null;
            versus.text = opp != null ? $"{opp.Name} <color=#93a7ba>{opp.Title}</color>" : "Wild creatures"; if (opp?.Keeper != null) { if (opp.Keeper.Lines.TryGetValue("greeting", out var l)) Toast($"<b>{opp.Name}</b>  “{Kit.Pick(l)}”"); } Lobby(); SpeedLabel();
        }
        void HideFight() { Unwatch(); plan.style.display = DisplayStyle.Flex; fightBar.style.display = DisplayStyle.None; hud.RemoveFromClassList("fighting"); }
        void CycleSpeed() { FightSpeed = FightSpeed >= 3 ? 1 : FightSpeed + 1; Board.Speed = FightSpeed; SpeedLabel(); }
        void SpeedLabel() => ((Btn)fightBar[1]).Text = "Speed ×" + FightSpeed;

        void Toast(string text)
        {
            if (toasts == null) return; var t = new Pane(Pane.Look.Panel, "toast"); t.pickingMode = PickingMode.Ignore; t.Add(Kit.Text(text, "toast-text")); toasts.Add(t); while (toasts.childCount > 3) toasts.RemoveAt(0);
            t.schedule.Execute(() => t.AddToClassList("shown")).StartingIn(20); t.schedule.Execute(() => t.RemoveFromClassList("shown")).StartingIn(3200 + text.Length * 18); t.schedule.Execute(t.RemoveFromHierarchy).StartingIn(3600 + text.Length * 18);
        }
        void Banner(string text) { if (hud == null) return; hud.Q("banner")?.RemoveFromHierarchy(); var b = Kit.Text(text, "banner").Named("banner"); hud.Add(b); b.schedule.Execute(() => b.AddToClassList("shown")).StartingIn(30); b.schedule.Execute(() => b.RemoveFromClassList("shown")).StartingIn(3600); b.schedule.Execute(b.RemoveFromHierarchy).StartingIn(4300); }
    }
}
