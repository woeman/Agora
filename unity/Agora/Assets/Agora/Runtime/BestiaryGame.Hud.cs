// The panels: start screen, top bar, shop, synergies, rival keepers, items, health bars, the carousel and the end screen.
// Drawn with Unity's immediate-mode GUI so the first playable needs no UI assets, fonts or input set-up and behaves the
// same with a mouse or a finger. It is laid out on a virtual canvas 720 units tall (720 wide on a tall phone) and scaled
// to the screen. The plan is to replace this with UI Toolkit once the game is checked in the editor.
using System.Collections.Generic;
using System.Linq;
using Agora.Core;
using UnityEngine;

namespace Agora
{
    public sealed partial class BestiaryGame
    {
        float hudScale = 1, W, H; bool tallScreen;
        readonly List<Rect> hudRects = new List<Rect>();
        readonly Dictionary<string, Texture2D> art = new Dictionary<string, Texture2D>();
        Texture2D white; GUIStyle label, button;
        static readonly Color Panel = new Color(.06f, .08f, .14f, .86f), PanelLite = new Color(.14f, .17f, .26f, .94f), Gold = new Color(1f, .82f, .4f), Ink = new Color(.93f, .94f, .98f);
        static readonly Color[] CostCol = { Color.gray, new Color(.62f, .66f, .72f), new Color(.38f, .75f, .45f), new Color(.35f, .6f, .95f), new Color(.72f, .45f, .95f), new Color(1f, .75f, .3f), new Color(1f, .45f, .3f) };

        void Styles()
        {
            if (white != null) return;
            white = new Texture2D(1, 1) { hideFlags = HideFlags.HideAndDontSave }; white.SetPixel(0, 0, Color.white); white.Apply();
            label = new GUIStyle(GUI.skin.label) { wordWrap = true, richText = true, alignment = TextAnchor.UpperLeft, padding = new RectOffset(0, 0, 0, 0) };
            button = new GUIStyle(GUI.skin.label) { alignment = TextAnchor.MiddleCenter, wordWrap = true, richText = true, fontStyle = FontStyle.Bold };
        }

        // ------------------------------------------------------------ drawing helpers
        void Fill(Rect r, Color c) { var old = GUI.color; GUI.color = c; GUI.DrawTexture(r, white); GUI.color = old; }
        void Box(Rect r, Color c) { Fill(r, c); hudRects.Add(r); }
        void Text(Rect r, string s, int size = 14, Color? c = null, TextAnchor at = TextAnchor.UpperLeft, bool bold = false)
        {
            label.fontSize = size; label.alignment = at; label.fontStyle = bold ? FontStyle.Bold : FontStyle.Normal; label.normal.textColor = c ?? Ink;
            GUI.Label(r, s, label);
        }
        bool Button(Rect r, string s, Color c, int size = 15, bool enabled = true)
        {
            hudRects.Add(r);
            bool over = r.Contains(Event.current.mousePosition);
            Fill(r, enabled ? (over ? Color.Lerp(c, Color.white, .18f) : c) : new Color(c.r * .5f, c.g * .5f, c.b * .5f, c.a));
            button.fontSize = size; button.normal.textColor = enabled ? Ink : new Color(.7f, .7f, .75f);
            GUI.Label(r, s, button);
            if (Event.current.type == EventType.MouseDown && Event.current.button == 0 && over) { Event.current.Use(); return enabled; }
            return false;
        }
        Texture2D Art(string folder, string id)
        {
            string key = folder + "/" + id;
            if (!art.TryGetValue(key, out var t)) art[key] = t = Resources.Load<Texture2D>("AgoraArt/" + key);
            return t;
        }
        Vector2 ToGui(Vector3 world, out bool front)
        {
            var p = cam.WorldToScreenPoint(world); front = p.z > 0;
            return new Vector2(p.x / hudScale, (Screen.height - p.y) / hudScale);
        }
        string Stars(int n) => new string('★', n);
        string Hex(Color c) => "#" + ColorUtility.ToHtmlStringRGB(c);

        // ------------------------------------------------------------ the frame
        void OnGUI()
        {
            Styles();
            tallScreen = Screen.height > Screen.width;
            hudScale = tallScreen ? Screen.width / 720f : Mathf.Min(Screen.width / 1280f, Screen.height / 720f);
            W = Screen.width / hudScale; H = Screen.height / hudScale;
            GUI.matrix = Matrix4x4.Scale(new Vector3(hudScale, hudScale, 1));
            hudRects.Clear();
            var e = Event.current; var mouse = e.mousePosition;

            if (screen == Screen_.Menu) { Menu(); return; }
            if (game == null) return;
            TopBar();
            switch (game.Phase)
            {
                case Phase.Plan: PlanLabels(); SynergyPanel(); RivalPanel(); ShopPanel(); SelectionPanel(); break;
                case Phase.Fight: FightOverlay(); SynergyPanel(); break;
                case Phase.Carousel: CarouselPanel(); break;
                case Phase.GameOver: GameOverPanel(); break;
            }
            BannerAndToast();
            if (game.Phase == Phase.Plan && (e.type == EventType.MouseDown || e.type == EventType.MouseDrag || e.type == EventType.MouseUp)
                && (dragging || !hudRects.Any(r => r.Contains(mouse)))) BoardInput(e, mouse);
        }

        // ------------------------------------------------------------ start screen
        void Menu()
        {
            Fill(new Rect(0, 0, W, H), new Color(.03f, .04f, .09f, .72f));
            float w = Mathf.Min(620, W - 40), x = (W - w) / 2, y = H * .12f;
            Text(new Rect(x, y, w, 60), "AGORA", 52, Gold, TextAnchor.MiddleCenter, true); y += 62;
            Text(new Rect(x, y, w, 26), "The Bestiary · Unity port, first playable", 17, Ink, TextAnchor.MiddleCenter); y += 46;
            Text(new Rect(x, y, w, 22), "Region", 14, Gold, TextAnchor.MiddleLeft, true); y += 26;
            foreach (var r in G.Regions.Where(r => r.Champions.Length > 0 && r.Id != "fusion" && r.Id != "americas"))
            {
                int models = G.ShopPoolOf(r.Id, true).Count();
                bool on = region == r.Id;
                if (Button(new Rect(x, y, w, 44), $"{r.Name}   <size=12>{r.Sub} · {models} with models</size>", on ? new Color(.25f, .36f, .62f, .96f) : PanelLite, 16)) region = r.Id;
                y += 50;
            }
            y += 8; Text(new Rect(x, y, w, 22), "Court", 14, Gold, TextAnchor.MiddleLeft, true); y += 26;
            float bw = (w - 16) / 3; int i = 0;
            foreach (ArenaKind k in System.Enum.GetValues(typeof(ArenaKind)))
            {
                if (Button(new Rect(x + i * (bw + 8), y, bw, 44), Arena.NameOf(k), court == k ? new Color(.25f, .36f, .62f, .96f) : PanelLite, 14) && court != k) SetCourt(k);
                i++;
            }
            y += 56;
            if (Button(new Rect(x, y, w, 30), modelledOnly ? "Roster: champions with 3D models (as the live game)" : "Roster: everyone (stand-in figures where there is no model)", PanelLite, 13)) modelledOnly = !modelledOnly;
            y += 44;
            if (Button(new Rect(x, y, w, 60), "Play", new Color(.72f, .5f, .16f, .98f), 24)) StartGame();
            y += 72;
            Text(new Rect(x, y, w, 40), arena != null && arena.HasModel ? "" : "The court model has not been imported yet: run Agora > Build model prefabs in the editor. A plain plinth stands in.", 12, new Color(.8f, .8f, .9f), TextAnchor.UpperCenter);
        }

        // ------------------------------------------------------------ top bar
        void TopBar()
        {
            var me = game.Me; var rd = game.Now;
            Box(new Rect(0, 0, W, 44), Panel);
            string kind = game.Phase == Phase.Fight ? "vs " + game.FoeName : rd.Kind == "pve" ? "Wild" : rd.Kind == "carousel" ? "Carousel" : "Rival";
            Text(new Rect(12, 0, 300, 44), $"<b>{rd.Label}</b>  {kind}", 18, Ink, TextAnchor.MiddleLeft);
            int need = me.Level < G.Rules.MaxLevel ? G.Rules.XpNeed[me.Level] : 0;
            string streak = me.Streak >= 2 ? $"   <color=#ffb060>win streak {me.Streak}</color>" : me.Streak <= -2 ? $"   <color=#9ab8ff>loss streak {-me.Streak}</color>" : "";
            Text(new Rect(W / 2 - 300, 0, 600, 44), $"<color=#ff7a7a>♥ {me.Hp}</color>     <color={Hex(Gold)}>● {me.Gold} gold</color>     Level {me.Level}" + (need > 0 ? $" <size=12>({me.Xp}/{need})</size>" : "") + $"     Floor {me.PlacesUsed}/{me.Level}{streak}", 17, Ink, TextAnchor.MiddleCenter);
            if (Button(new Rect(W - 96, 6, 88, 32), "Menu", PanelLite, 13)) { ClearFight(); ShowPlanViews(false); screen = Screen_.Menu; }
            if (game.Phase == Phase.Fight && Button(new Rect(W - 190, 6, 88, 32), $"Speed ×{speed}", PanelLite, 13)) speed = speed % 3 + 1;
        }

        // ------------------------------------------------------------ planning panels
        void PlanLabels()
        {
            foreach (var v in planViews.Values)
            {
                if (v == null || v.Owned == null || !v.gameObject.activeSelf) continue;
                var p = ToGui(v.Top, out bool front); if (!front) continue;
                var u = v.Owned; bool on = u == sel;
                string items = u.Items.Count > 0 ? " <color=#9fd0ff>" + new string('◆', u.Items.Count) + "</color>" : "";
                Text(new Rect(p.x - 70, p.y - 16, 140, 18), $"<color={(on ? "#ffffff" : Hex(Gold))}>{Stars(u.Star)}</color>{items}", 13, null, TextAnchor.MiddleCenter, true);
                if (!v.HasModel || on) Text(new Rect(p.x - 80, p.y - 32, 160, 16), v.Def.Name, 11, on ? Color.white : new Color(.85f, .88f, .95f), TextAnchor.MiddleCenter);
            }
        }

        void SynergyPanel()
        {
            var cids = game.Phase == Phase.Fight && game.Fight != null ? game.Fight.Units.Where(u => u.Side == 'A' && !u.Clone).Select(u => u.Cid) : game.Me.Board.Select(b => b.U.Cid);
            var counts = Synergies.Counts(G, cids).OrderByDescending(k => Synergies.Tier(G, k.Key, k.Value)).ThenByDescending(k => k.Value).ToList();
            if (counts.Count == 0 || tallScreen && game.Phase == Phase.Plan && sel != null) return;
            float x = 8, y = 54, w = tallScreen ? 150 : 190, row = 24;
            Box(new Rect(x, y, w, 8 + row * Mathf.Min(counts.Count, 12)), Panel);
            foreach (var kv in counts.Take(12))
            {
                var s = G.Synergies[kv.Key]; int tier = Synergies.Tier(G, kv.Key, kv.Value);
                int next = s.Thresholds.FirstOrDefault(t => t > kv.Value);
                var col = Look.Hex(s.Colour);
                Fill(new Rect(x + 6, y + 9, 6, 14), tier > 0 ? col : new Color(col.r, col.g, col.b, .35f));
                Text(new Rect(x + 18, y + 4, w - 24, row), $"<color={(tier > 0 ? "#ffffff" : "#9aa3b8")}>{s.Name}</color>  <b>{kv.Value}</b>{(next > 0 ? "/" + next : "")}", 13, null, TextAnchor.MiddleLeft);
                y += row;
            }
        }

        void RivalPanel()
        {
            if (tallScreen) return;
            var rows = game.Lobby.Rivals.Select(r => (name: r.Name, hp: r.Hp, me: false)).ToList(); rows.Add(("You", game.Me.Hp, true));
            rows = rows.OrderByDescending(r => r.hp).ToList();
            float w = 180, x = W - w - 8, y = 54, row = 22;
            Box(new Rect(x, y, w, 8 + row * rows.Count), Panel);
            foreach (var r in rows)
            {
                var c = r.hp <= 0 ? new Color(.5f, .52f, .58f) : r.me ? Gold : Ink;
                Text(new Rect(x + 8, y + 4, w - 60, row), r.name, 13, c, TextAnchor.MiddleLeft, r.me);
                Text(new Rect(x + w - 52, y + 4, 44, row), r.hp <= 0 ? "out" : r.hp.ToString(), 13, c, TextAnchor.MiddleRight);
                y += row;
            }
        }

        void ShopPanel()
        {
            var me = game.Me;
            float side = tallScreen ? 0 : 150, cardH = tallScreen ? 150 : 138, pad = 6;
            float stripY = H - cardH - 8, cw = Mathf.Min(176, (W - side * 2 - 16 - pad * 4) / 5), x0 = (W - (cw * 5 + pad * 4)) / 2;
            float by = tallScreen ? stripY - 54 : stripY, bh = tallScreen ? 46 : (cardH - 6) / 2;
            Rect roll = tallScreen ? new Rect(8, by, (W - 32) / 4, bh) : new Rect(x0 - side, by, side - 8, bh);
            Rect xp = tallScreen ? new Rect(8 + (W - 32) / 4 + 5, by, (W - 32) / 4, bh) : new Rect(x0 - side, by + bh + 6, side - 8, bh);
            Rect lockR = tallScreen ? new Rect(8 + ((W - 32) / 4 + 5) * 2, by, (W - 32) / 4, bh) : new Rect(x0 + cw * 5 + pad * 4 + 8, by + bh + 6, side - 8, bh);
            Rect fight = tallScreen ? new Rect(8 + ((W - 32) / 4 + 5) * 3, by, (W - 32) / 4, bh) : new Rect(x0 + cw * 5 + pad * 4 + 8, by, side - 8, bh);
            Box(new Rect(0, (tallScreen ? by : stripY) - 6, W, H - (tallScreen ? by : stripY) + 6), Panel);
            if (Button(roll, $"Roll\n<size=12>{G.Rules.RollCost} gold</size>", new Color(.2f, .32f, .5f, .98f), 16, me.Gold >= G.Rules.RollCost)) { Say(me.Roll()); }
            if (Button(xp, me.Level >= G.Rules.MaxLevel ? "Top level" : $"Buy XP\n<size=12>{G.Rules.XpCost} gold</size>", new Color(.2f, .42f, .36f, .98f), 16, me.Gold >= G.Rules.XpCost && me.Level < G.Rules.MaxLevel)) Say(me.BuyXp());
            if (Button(lockR, me.Locked ? "Shop locked" : "Lock shop", me.Locked ? new Color(.5f, .4f, .16f, .98f) : PanelLite, 14)) me.Locked = !me.Locked;
            if (Button(fight, "Fight", new Color(.72f, .3f, .16f, .98f), 20, me.Board.Count > 0)) BeginFight();
            for (int i = 0; i < me.Shop.Length; i++)
            {
                var r = new Rect(x0 + i * (cw + pad), stripY, cw, cardH);
                var cid = me.Shop[i];
                if (cid == null) { Box(r, new Color(.1f, .12f, .18f, .6f)); continue; }
                var d = G[cid]; bool can = me.Gold >= d.Cost; var cc = CostCol[Mathf.Min(d.Cost, 5) + (d.Dragon ? 1 : 0)];
                hudRects.Add(r);
                bool over = r.Contains(Event.current.mousePosition);
                Fill(r, over ? Color.Lerp(PanelLite, cc, .25f) : PanelLite); Fill(new Rect(r.x, r.y, r.width, 4), cc);
                float a = Mathf.Min(cw - 12, cardH - 62);
                var tex = Art("cards", cid);
                var ar = new Rect(r.x + (cw - a) / 2, r.y + 8, a, a);
                if (tex != null) GUI.DrawTexture(ar, tex, ScaleMode.ScaleAndCrop);
                else { Fill(ar, Look.Hex(d.Look.Length > 0 ? d.Look[0] : "#556")); Text(ar, d.Name.Substring(0, 1), 34, Look.Hex(d.Look.Length > 1 ? d.Look[1] : "#fff"), TextAnchor.MiddleCenter, true); }
                if (!can) Fill(r, new Color(0, 0, 0, .45f));
                Text(new Rect(r.x + 6, r.y + a + 10, cw - 46, 18), d.Name, 13, Ink, TextAnchor.MiddleLeft, true);
                Text(new Rect(r.xMax - 44, r.y + a + 10, 38, 18), $"<color={Hex(Gold)}>● {d.Cost}</color>", 13, null, TextAnchor.MiddleRight, true);
                Text(new Rect(r.x + 6, r.y + a + 28, cw - 12, 30), string.Join(" · ", d.Traits.Where(t => G.Synergies.ContainsKey(t)).Select(t => $"<color={G.Synergies[t].Colour}>{G.Synergies[t].Name}</color>")), 10, null, TextAnchor.UpperLeft);
                int owned = me.All.Count(u => u.Cid == cid);
                if (owned > 0) Text(new Rect(r.x + 6, r.y + 8, 60, 16), $"<color=#ffffff>have {owned}</color>", 10, null, TextAnchor.UpperLeft, true);
                if (Event.current.type == EventType.MouseDown && Event.current.button == 0 && over)
                {
                    Event.current.Use(); var why = me.Buy(i); Say(why); if (why == Refusal.None) SyncPlan();
                }
            }
            // the item tray, above the shop
            float ty = (tallScreen ? by : stripY) - 52, tx = tallScreen ? 8 : x0;
            for (int i = 0; i < me.ItemTray.Count && i < 10; i++)
            {
                var it = G.Items[me.ItemTray[i]]; var r = new Rect(tx + i * 46, ty, 42, 42); hudRects.Add(r);
                Fill(r, itemSel == i ? Gold : PanelLite);
                var parts = it.IsComponent ? new[] { it.Art } : new[] { G.Items[it.A].Art, G.Items[it.B].Art };
                for (int k = 0; k < parts.Length; k++)
                {
                    var tex = Art("items", parts[k]); var pr = parts.Length == 1 ? new Rect(r.x + 3, r.y + 3, 36, 36) : new Rect(r.x + 2 + k * 19, r.y + 11, 19, 19);
                    if (tex != null) GUI.DrawTexture(pr, tex, ScaleMode.ScaleAndCrop); else Text(pr, it.Name.Substring(0, 1), 16, Ink, TextAnchor.MiddleCenter, true);
                }
                if (Event.current.type == EventType.MouseDown && r.Contains(Event.current.mousePosition))
                {
                    Event.current.Use(); itemSel = itemSel == i ? -1 : i; sel = null;
                    if (itemSel >= 0) Toast($"{it.Name}: {it.Text} Tap a champion to give it." + (it.IsComponent ? " Two components on one champion forge a full item." : ""));
                }
            }
        }

        void SelectionPanel()
        {
            if (sel == null) return;
            var d = G[sel.Cid]; var s = Battle.StatsOf(G, sel.Cid, sel.Star);
            float w = Mathf.Min(360, W - 16), h = 150, x = tallScreen ? 8 : 206, y = tallScreen ? 54 : 54;
            Box(new Rect(x, y, w, h), Panel);
            Text(new Rect(x + 10, y + 6, w - 120, 22), $"{d.Name} <color={Hex(Gold)}>{Stars(sel.Star)}</color>", 17, Ink, TextAnchor.MiddleLeft, true);
            Text(new Rect(x + 10, y + 30, w - 20, 18), string.Join(" · ", d.Traits.Where(t => G.Synergies.ContainsKey(t)).Select(t => $"<color={G.Synergies[t].Colour}>{G.Synergies[t].Name}</color>")) + $"   <color=#9aa3b8>{d.Move}</color>", 12);
            Text(new Rect(x + 10, y + 50, w - 20, 18), $"Health {s.hp}   Attack {s.atk}   Speed {s.asp:0.00}/s   Armour {s.arm}   Range {s.range}", 12, new Color(.82f, .86f, .95f));
            string power = d.Ability.Text.Replace("{p}", Mathf.RoundToInt((float)(d.Ability.Power * G.Rules.StarAbility[sel.Star])).ToString()).Replace("{n}", d.Ability.N.ToString());
            Text(new Rect(x + 10, y + 70, w - 20, 52), $"<b>{d.Ability.Name}:</b> {power}", 12);
            if (sel.Items.Count > 0) Text(new Rect(x + 10, y + h - 24, w - 20, 18), "Items: " + string.Join(", ", sel.Items.Select(i => G.Items[i].Name)), 11, new Color(.62f, .82f, 1f));
            if (Button(new Rect(x + w - 108, y + 6, 100, 30), $"Sell +{Economy.SellValue(G, sel.Cid, sel.Star)}", new Color(.5f, .22f, .22f, .98f), 14)) { game.Me.Sell(sel); sel = null; SyncPlan(); }
        }

        // ------------------------------------------------------------ the fight
        void FightOverlay()
        {
            foreach (var v in fightViews.Values)
            {
                if (v == null || v.Unit == null) continue; var u = v.Unit;
                if (!u.Alive) continue;
                var p = ToGui(v.Top, out bool front); if (!front) continue;
                float w = u.D.Dragon ? 78 : 54; var r = new Rect(p.x - w / 2, p.y - 6, w, 7);
                Fill(new Rect(r.x - 1, r.y - 1, r.width + 2, r.height + 6), new Color(0, 0, 0, .7f));
                Fill(new Rect(r.x, r.y, r.width * Mathf.Clamp01((float)(u.Hp / u.MaxHp)), r.height), u.Side == 'A' ? new Color(.35f, .85f, .45f) : new Color(.9f, .35f, .3f));
                if (u.Shield > 0) Fill(new Rect(r.x, r.y, r.width * Mathf.Clamp01((float)(u.Shield / u.MaxHp)), 3), new Color(.85f, .92f, 1f));
                Fill(new Rect(r.x, r.yMax + 1, r.width * Mathf.Clamp01((float)(u.Mana / u.MaxMana)), 3), new Color(.4f, .65f, 1f));
                if (u.Star > 1) Text(new Rect(p.x - 40, p.y - 22, 80, 14), Stars(u.Star), 10, Gold, TextAnchor.MiddleCenter);
            }
            foreach (var f in floats)
            {
                var p = ToGui(f.At + Vector3.up * f.T * .9f, out bool front); if (!front) continue;
                var c = f.Col; c.a = Mathf.Clamp01((f.Life - f.T) * 2.5f);
                Text(new Rect(p.x - 100 + 1, p.y - 10 + 1, 200, 20), f.Text, (int)f.Size, new Color(0, 0, 0, c.a * .8f), TextAnchor.MiddleCenter, true);
                Text(new Rect(p.x - 100, p.y - 10, 200, 20), f.Text, (int)f.Size, c, TextAnchor.MiddleCenter, true);
            }
            if (startIn > 0) Text(new Rect(0, H * .3f, W, 60), "You face " + game.FoeName, 34, Gold, TextAnchor.MiddleCenter, true);
        }

        // ------------------------------------------------------------ carousel and the end
        void CarouselPanel()
        {
            float w = Mathf.Min(900, W - 24), x = (W - w) / 2, y = 70, cw = (w - 16 - 8 * 8) / 9;
            if (tallScreen) cw = (w - 16 - 8 * 2) / 3;
            Box(new Rect(x, y, w, tallScreen ? 560 : 250), Panel);
            Text(new Rect(x, y + 8, w, 28), "Carousel · " + game.Now.Label, 22, Gold, TextAnchor.MiddleCenter, true);
            Text(new Rect(x + 16, y + 40, w - 32, 36), "The lowest health picks first. Choose one champion to keep, free." + (game.Taken.Count > 0 ? "  Already taken: " + string.Join(", ", game.Taken.Select(t => G[t.cid].Name + " (" + t.by + ")")) : ""), 13, Ink, TextAnchor.UpperCenter);
            for (int i = 0; i < game.Offer.Count; i++)
            {
                var d = G[game.Offer[i]]; int col = tallScreen ? i % 3 : i, row = tallScreen ? i / 3 : 0;
                var r = new Rect(x + 8 + col * (cw + 8), y + 86 + row * 156, cw, 148);
                var tex = Art("cards", d.Id); var cc = CostCol[Mathf.Min(d.Cost, 5)];
                bool over = r.Contains(Event.current.mousePosition);
                Fill(r, over ? Color.Lerp(PanelLite, cc, .3f) : PanelLite); Fill(new Rect(r.x, r.y, r.width, 4), cc);
                float a = Mathf.Min(cw - 10, 92); var ar = new Rect(r.x + (cw - a) / 2, r.y + 8, a, a);
                if (tex != null) GUI.DrawTexture(ar, tex, ScaleMode.ScaleAndCrop); else Fill(ar, Look.Hex(d.Look.Length > 0 ? d.Look[0] : "#556"));
                Text(new Rect(r.x + 4, r.y + a + 12, cw - 8, 34), $"{d.Name}\n<color={Hex(Gold)}>● {d.Cost}</color>", 12, Ink, TextAnchor.UpperCenter, true);
                if (Event.current.type == EventType.MouseDown && over) { Event.current.Use(); var name = d.Name; game.PickCarousel(i); SyncPlan(); Banner("You keep " + name, "Next: " + game.Now.Label + "."); return; }
            }
        }

        void GameOverPanel()
        {
            Fill(new Rect(0, 0, W, H), new Color(.02f, .03f, .08f, .7f)); hudRects.Add(new Rect(0, 0, W, H));
            float w = Mathf.Min(560, W - 40), x = (W - w) / 2, y = H * .28f;
            Text(new Rect(x, y, w, 60), game.Place == 1 ? "Victory" : "Defeat", 48, Gold, TextAnchor.MiddleCenter, true);
            Text(new Rect(x, y + 70, w, 50), game.Last != null ? game.Last.Line : "", 17, Ink, TextAnchor.UpperCenter);
            if (Button(new Rect(x, y + 140, w / 2 - 6, 54), "Play again", new Color(.72f, .5f, .16f, .98f), 20)) StartGame();
            if (Button(new Rect(x + w / 2 + 6, y + 140, w / 2 - 6, 54), "Menu", PanelLite, 20)) { ShowPlanViews(false); screen = Screen_.Menu; }
        }

        void BannerAndToast()
        {
            if (bannerT > 0 && game.Phase != Phase.GameOver)
            {
                float a = Mathf.Clamp01(bannerT), w = Mathf.Min(720, W - 24), x = (W - w) / 2, y = tallScreen ? 210 : 54;
                Fill(new Rect(x, y, w, 74), new Color(Panel.r, Panel.g, Panel.b, Panel.a * a));
                Text(new Rect(x, y + 6, w, 28), bannerHead, 22, new Color(Gold.r, Gold.g, Gold.b, a), TextAnchor.MiddleCenter, true);
                Text(new Rect(x + 12, y + 34, w - 24, 38), bannerLine, 13, new Color(Ink.r, Ink.g, Ink.b, a), TextAnchor.UpperCenter);
            }
            if (toastT > 0)
            {
                float w = Mathf.Min(620, W - 24), x = (W - w) / 2, y = H * .58f;
                Fill(new Rect(x, y, w, 40), new Color(0, 0, 0, .72f * Mathf.Clamp01(toastT)));
                Text(new Rect(x + 10, y, w - 20, 40), toast, 14, new Color(1, 1, 1, Mathf.Clamp01(toastT)), TextAnchor.MiddleCenter);
            }
        }
    }
}
