// The interface's building blocks: gradient panels, carved buttons, stars, bars and portraits. Colours come from the web game's Sapphire Night theme.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UIElements;

namespace Agora.View
{
    /// <summary>A panel with a top-to-bottom gradient and a thin silver edge, which USS can't draw by itself.</summary>
    public class Pane : VisualElement
    {
        public enum Look { Panel, Card, Button, Primary, Price, Scrim }
        static readonly Color[,] Tints =
        {
            { Kit.Hex("#18293cf2"), Kit.Hex("#080f1df5") }, { Kit.Hex("#1f3852"), Kit.Hex("#0a1424") }, { Kit.Hex("#2b4663"), Kit.Hex("#0f1f34") },
            { Kit.Hex("#4b86b0"), Kit.Hex("#193953") }, { Kit.Hex("#f0e8c4"), Kit.Hex("#c9b988") }, { Kit.Hex("#050b1680"), Kit.Hex("#02050da8") },
        };
        readonly Look look; Color edge = Kit.Hex("#95aec459"); float width = 1;
        public Pane(Look l = Look.Panel, params string[] classes) { look = l; foreach (var c in classes) AddToClassList(c); if (l == Look.Scrim) { width = 0; style.backgroundColor = Kit.Hex("#040914a0"); return; } generateVisualContent += Draw; }
        public void Edge(Color c, float w = 1) { if (edge == c && width == w) return; edge = c; width = w; MarkDirtyRepaint(); }

        void Draw(MeshGenerationContext ctx)
        {
            float w = layout.width, h = layout.height; if (w < 2 || h < 2) return;
            var p = ctx.painter2D; float i = width / 2, cut = look == Look.Button || look == Look.Primary ? Mathf.Min(6, h / 4) : look == Look.Scrim ? 0 : 3;
            p.BeginPath(); // corners chiselled off, like the web game's buttons
            p.MoveTo(new Vector2(i + cut, i)); p.LineTo(new Vector2(w - i - cut, i)); p.LineTo(new Vector2(w - i, i + cut)); p.LineTo(new Vector2(w - i, h - i - cut));
            p.LineTo(new Vector2(w - i - cut, h - i)); p.LineTo(new Vector2(i + cut, h - i)); p.LineTo(new Vector2(i, h - i - cut)); p.LineTo(new Vector2(i, i + cut)); p.ClosePath();
            p.fillGradient = FillGradient.MakeLinearGradient(Tints[(int)look, 0], Tints[(int)look, 1], Vector2.zero, new Vector2(0, h), AddressMode.Clamp); p.Fill();
            if (width <= 0) return;
            p.strokeColor = edge; p.lineWidth = width; p.Stroke();
            if (look == Look.Panel || look == Look.Price) return;
            p.BeginPath(); p.MoveTo(new Vector2(cut + 3, 2.5f)); p.LineTo(new Vector2(w - cut - 3, 2.5f)); p.strokeColor = new Color(.85f, .95f, 1, .2f); p.lineWidth = 1; p.Stroke();
        }
    }

    public sealed class Btn : Pane
    {
        readonly Label text; public string Text { get => text.text; set => text.text = value; }
        readonly Action act;
        public Btn(string label, Action onClick, Look l = Look.Button, params string[] classes) : base(l, classes)
        {
            AddToClassList("btn"); act = onClick; focusable = true; text = Kit.Text(label, "btn-text"); Add(text);
            this.AddManipulator(new Clickable(Press)); RegisterCallback<NavigationSubmitEvent>(_ => Press());
        }
        void Press() { if (!enabledInHierarchy) return; Sound.Play("click*", .5f); act(); }
    }

    /// <summary>One, two or three gold stars, drawn rather than typed so no font can lack them.</summary>
    public sealed class Stars : VisualElement
    {
        int n; public int N { get => n; set { if (n == value) return; n = value; EnableInClassList("gold", n >= 3); MarkDirtyRepaint(); } }
        public Stars(int count = 1) { n = count; AddToClassList("stars"); pickingMode = PickingMode.Ignore; generateVisualContent += Draw; }
        void Draw(MeshGenerationContext ctx)
        {
            float h = layout.height, w = layout.width; if (h < 2) return; var p = ctx.painter2D; float step = h * 1.02f, x0 = w / 2 - step * (n - 1) / 2;
            for (int s = 0; s < n; s++)
            {
                p.BeginPath();
                for (int k = 0; k < 10; k++)
                {
                    float a = -Mathf.PI / 2 + k * Mathf.PI / 5, r = h * (k % 2 == 0 ? .5f : .22f); var v = new Vector2(x0 + s * step + Mathf.Cos(a) * r, h / 2 + Mathf.Sin(a) * r);
                    if (k == 0) p.MoveTo(v); else p.LineTo(v);
                }
                p.ClosePath(); p.fillColor = n >= 3 ? Kit.Hex("#ffd45e") : n == 2 ? Kit.Hex("#e8f1f6") : Kit.Hex("#d09a66"); p.Fill(); p.strokeColor = new Color(0, 0, 0, .7f); p.lineWidth = 1; p.Stroke();
            }
        }
    }

    /// <summary>A bar that fills from the left, with an optional second amount after it (shield).</summary>
    public sealed class Bar : VisualElement
    {
        readonly VisualElement fill = new VisualElement(), extra = new VisualElement(); float a = -1, b = -1;
        public Bar(params string[] classes) { AddToClassList("bar"); foreach (var c in classes) AddToClassList(c); fill.AddToClassList("bar-fill"); extra.AddToClassList("bar-extra"); Add(fill); Add(extra); pickingMode = fill.pickingMode = extra.pickingMode = PickingMode.Ignore; }
        public void Set(float amount, float more = 0)
        {
            amount = Mathf.Clamp01(amount); more = Mathf.Clamp(more, 0, 1); if (Mathf.Abs(a - amount) < .002f && Mathf.Abs(b - more) < .002f) return; a = amount; b = more;
            float sum = Mathf.Max(1, amount + more); fill.style.width = Length.Percent(amount / sum * 100); extra.style.width = Length.Percent(more / sum * 100);
        }
        public Color Colour { set => fill.style.backgroundColor = value; }
    }

    public static class Kit
    {
        public static Color Hex(string s) => ColorUtility.TryParseHtmlString(s, out var c) ? c : Color.magenta;
        static readonly Color[] costs = { Hex("#9a9a9a"), Hex("#b4bcc4"), Hex("#5fbf7a"), Hex("#4f9fff"), Hex("#c06bff"), Hex("#f0b43c") };
        public static Color Cost(int c) => costs[Mathf.Clamp(c, 0, 5)];

        public static Label Text(string s, params string[] classes) { var l = new Label(s) { pickingMode = PickingMode.Ignore, enableRichText = true }; foreach (var c in classes) l.AddToClassList(c); return l; }
        public static VisualElement Box(params string[] classes) { var v = new VisualElement(); foreach (var c in classes) v.AddToClassList(c); return v; }
        public static T With<T>(this T v, params VisualElement[] kids) where T : VisualElement { foreach (var k in kids) if (k != null) v.Add(k); return v; }
        public static T Named<T>(this T v, string name) where T : VisualElement { v.name = name; return v; }
        public static T Untouched<T>(this T v) where T : VisualElement { v.pickingMode = PickingMode.Ignore; return v; }

        static readonly Dictionary<string, Texture2D> art = new Dictionary<string, Texture2D>();
        static Texture2D Art(string path) { if (!art.TryGetValue(path, out var t)) art[path] = t = Resources.Load<Texture2D>("AgoraArt/" + path); return t; }
        public static VisualElement Portrait(string cid, string name, params string[] classes) => Portrait(cid, name, 1, classes);
        public static VisualElement Portrait(string cid, string name, int star, params string[] classes)
        {
            var v = Box(classes); v.AddToClassList("portrait-art"); v.pickingMode = PickingMode.Ignore; Texture2D t = null; for (int s = star; s > 1 && !t; s--) t = Art("ranks/" + cid + "-" + s); if (!t) t = Art("cards/" + cid);
            if (t) v.style.backgroundImage = t; else v.Add(Text(name.Substring(0, Math.Min(2, name.Length)), "initials")); return v;
        }
        /// <summary>An item's picture: a component's own, or a full item's two halves side by side.</summary>
        public static VisualElement ItemIcon(Agora.Core.GameData g, string id, params string[] classes)
        {
            var v = Box(classes); v.AddToClassList("item-icon"); v.pickingMode = PickingMode.Ignore; var it = g.Items[id];
            if (it.IsComponent) v.style.backgroundImage = Art("items/" + it.Art);
            else foreach (var half in new[] { it.A, it.B }) { var x = Box("item-half").Untouched(); x.style.backgroundImage = Art("items/" + g.Items[half].Art); v.Add(x); v.AddToClassList("forged"); }
            return v;
        }
        public static string Say(Agora.Core.GameData g, Agora.Core.Ability a, int star) => (a.Text ?? "").Replace("{p}", Mathf.Round((float)(a.Power * g.Rules.StarAbility[star])).ToString()).Replace("{n}", a.N.ToString());
        public static T Pick<T>(IList<T> l) => l[UnityEngine.Random.Range(0, l.Count)];
    }
}
