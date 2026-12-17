// The picture of a fight. The rules (Agora.Core.Battle) run in fixed 0.05 s steps and say what happened as events;
// this file turns each event into something to watch: a step out and back, a lunge, a number, a ring of light.
using System.Collections.Generic;
using System.Linq;
using Agora.Core;
using UnityEngine;

namespace Agora
{
    public sealed partial class BestiaryGame
    {
        readonly Dictionary<int, ChampionView> fightViews = new Dictionary<int, ChampionView>();
        sealed class FloatText { public Vector3 At; public string Text; public Color Col; public float T, Life = 1.1f, Size = 15; }
        sealed class Fx { public GameObject G; public float T, Life; public System.Action<Fx, float> Upd; }
        readonly List<FloatText> floats = new List<FloatText>();
        readonly List<Fx> fx = new List<Fx>();
        float stepAcc, startIn, endIn = -1; int speed = 1;

        void BeginFight()
        {
            if (game.Me.Board.Count == 0) { Toast("Place at least one champion on your half of the floor first."); return; }
            if (!game.StartFight()) return;
            sel = null; itemSel = -1; SyncPlan(); ShowPlanViews(false);
            foreach (var u in game.Fight.Units) AddFightView(u);
            stepAcc = 0; startIn = 1.1f; endIn = -1;
            Toast("You face " + game.FoeName);
        }

        ChampionView AddFightView(BattleUnit u)
        {
            var v = ChampionView.Make(unitRoot, u.D, u.Star, u.Side == 'A'); v.Unit = u; v.Place(Floor.Cell(u.C, u.R));
            fightViews[u.Uid] = v; return v;
        }

        void ClearFight()
        {
            foreach (var v in fightViews.Values) if (v != null) Destroy(v.gameObject);
            fightViews.Clear(); floats.Clear();
            foreach (var f in fx) if (f.G != null) Destroy(f.G);
            fx.Clear();
        }

        void FightUpdate()
        {
            var B = game.Fight; if (B == null) return;
            float dt = Time.deltaTime; ChampionView.FightSpeed = speed;
            for (int i = floats.Count - 1; i >= 0; i--) { floats[i].T += dt; if (floats[i].T > floats[i].Life) floats.RemoveAt(i); }
            for (int i = fx.Count - 1; i >= 0; i--)
            {
                var f = fx[i]; f.T += dt * speed;
                if (f.T >= f.Life) { Destroy(f.G); fx.RemoveAt(i); } else if (f.T >= 0) { f.G.SetActive(true); f.Upd(f, f.T / f.Life); }
            }
            if (startIn > 0) { startIn -= dt; return; }
            if (!B.Over)
            {
                stepAcc += dt * speed; int guard = 0;
                while (stepAcc >= .05f && !B.Over && guard++ < 40) { B.Step(.05); stepAcc -= .05f; Play(B); }
                if (B.Over) endIn = 1.4f;
                return;
            }
            if (endIn > 0) { endIn -= dt; if (endIn > 0) return; }
            var res = game.EndFight();
            ClearFight(); ShowPlanViews(true); SyncPlan();
            if (res != null) Banner(res.Head, res.Line + (game.Phase == Phase.Plan ? " Next: " + game.Now.Label + (game.Now.Kind == "pve" ? ", wild creatures." : ".") : ""));
        }

        ChampionView View(int uid) => fightViews.TryGetValue(uid, out var v) ? v : null;

        void Play(Battle B)
        {
            foreach (var e in B.Events)
            {
                ChampionView v = View(e.U), a = View(e.A), b = View(e.B);
                switch (e.T)
                {
                    case "sortie": if (a != null && b != null) a.Sortie(b.Home, (float)e.N, (float)G.Rules.StrikeHold, e.How == "flier" || e.How == "hopper"); break;
                    case "atk":
                        if (a == null || b == null) break;
                        a.Strike(b.transform.position);
                        if (e.How == "ranged") Shot(a.transform.position + Vector3.up * a.Height * .6f, b, a.Tint);
                        break;
                    case "dmg":
                        if (v == null) break;
                        v.Hit();
                        Float(v, Mathf.RoundToInt((float)e.N).ToString(), e.How == "ab" ? new Color(1f, .82f, .35f) : e.How == "poison" ? new Color(.55f, .9f, .45f) : e.How == "light" ? new Color(.6f, .9f, 1f) : Color.white, e.How == "ab" ? 18 : 14);
                        break;
                    case "heal": if (v != null) Float(v, "+" + Mathf.RoundToInt((float)e.N), new Color(.5f, 1f, .6f), 14); break;
                    case "cast":
                        if (v == null) break;
                        v.Cast(); Ring(v.transform.position, v.Tint, 2.6f, .55f);
                        floats.Add(new FloatText { At = v.Top + Vector3.up * .35f, Text = e.How, Col = new Color(1f, .93f, .7f), Life = 1.5f, Size = 15 });
                        break;
                    case "die": if (v != null) v.Fall(); break;
                    case "rise": if (v != null) { v.Rise(); Ring(v.transform.position, new Color(.8f, 1f, .85f), 1.8f, .6f); Float(v, "rises", new Color(.8f, 1f, .85f), 13); } break;
                    case "spawn": { var u = B.Units.FirstOrDefault(x => x.Uid == e.U); if (u != null) { var nv = AddFightView(u); Ring(nv.transform.position, nv.Tint, 1.6f, .5f); } break; }
                    case "dodge": if (v != null) Float(v, "dodge", new Color(.8f, .85f, .9f), 12); break;
                    case "miss": if (v != null) Float(v, "miss", new Color(.8f, .85f, .9f), 12); break;
                    case "block": if (v != null) Float(v, "block", new Color(.75f, .85f, 1f), 12); break;
                    case "crit": if (v != null) Float(v, "crit!", new Color(1f, .6f, .3f), 13); break;
                    case "stun": if (v != null) Ring(v.transform.position, new Color(1f, .95f, .5f), 1.1f, .35f); break;
                    case "shield": if (v != null) Ring(v.transform.position, new Color(.6f, .8f, 1f), 1.4f, .45f); break;
                    case "sky": if (v != null) Bolt(v.transform.position); break;
                    case "stomp": if (v != null) Ring(v.transform.position, new Color(1f, .6f, .25f), 5f, .5f); break;
                    case "grab": if (a != null && b != null) Shot(a.transform.position + Vector3.up * .5f, b, a.Tint); break;
                }
            }
            B.Events.Clear();
        }

        void Float(ChampionView v, string text, Color c, float size)
        {
            if (floats.Count > 60) floats.RemoveAt(0);
            floats.Add(new FloatText { At = v.Top + new Vector3(Random.Range(-.25f, .25f), 0, 0), Text = text, Col = c, Size = size });
        }

        // ------------------------------------------------------------ small effects, all made in code
        Fx AddFx(GameObject g, float life, System.Action<Fx, float> upd) { var f = new Fx { G = g, Life = life, Upd = upd }; fx.Add(f); upd(f, 0); return f; }

        /// <summary>A ring of light that spreads on the ground and fades.</summary>
        void Ring(Vector3 at, Color c, float size, float life)
        {
            var mat = Look.Glow(c, Look.Dot(64, true));
            var g = Look.Decal(transform, new Vector3(at.x, .07f, at.z), .3f, mat, "ring");
            AddFx(g, life, (f, k) => { f.G.transform.localScale = Vector3.one * Mathf.Lerp(.3f, size, 1 - (1 - k) * (1 - k)); mat.color = new Color(c.r, c.g, c.b, 1 - k); });
        }

        /// <summary>A bolt from a ranged attacker to its target.</summary>
        void Shot(Vector3 from, ChampionView to, Color c)
        {
            var mat = Look.Glow(new Color(Mathf.Min(1, c.r + .35f), Mathf.Min(1, c.g + .35f), Mathf.Min(1, c.b + .35f), 1), Look.Dot());
            var g = Look.Shape(PrimitiveType.Quad, transform, from, Vector3.one * .34f, mat, "shot");
            g.GetComponent<Renderer>().shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            AddFx(g, .2f, (f, k) =>
            {
                if (to == null) return;
                f.G.transform.position = Vector3.Lerp(from, to.transform.position + Vector3.up * to.Height * .55f, k) + Vector3.up * Mathf.Sin(k * Mathf.PI) * .3f;
                f.G.transform.rotation = cam.transform.rotation;
            });
        }

        /// <summary>Sky Fire: a stroke of lightning.</summary>
        void Bolt(Vector3 at)
        {
            var mat = Look.Glow(new Color(.75f, .92f, 1f, 1));
            var g = Look.Shape(PrimitiveType.Quad, transform, at + Vector3.up * 3, new Vector3(.12f, 6, 1), mat, "bolt");
            g.GetComponent<Renderer>().shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            AddFx(g, .28f, (f, k) => { f.G.transform.rotation = Quaternion.LookRotation(new Vector3(cam.transform.forward.x, 0, cam.transform.forward.z)); mat.color = new Color(.75f, .92f, 1f, 1 - k); });
            Ring(at, new Color(.75f, .92f, 1f), 2.2f, .4f);
        }
    }
}
