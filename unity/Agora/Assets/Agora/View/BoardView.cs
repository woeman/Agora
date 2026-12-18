// The floor and everyone on it. In planning it mirrors your half; in a fight it steps the rules' Battle and plays its events.
using System;
using System.Collections.Generic;
using System.Linq;
using Agora.Core;
using UnityEngine;

namespace Agora.View
{
    public sealed class BoardView : MonoBehaviour
    {
        public sealed class Figure { public CreatureView V; public MatchUnit Owned; public BattleUnit Unit; public Champion D; public float ShownHp = 1; }

        public readonly Dictionary<int, Figure> Yours = new Dictionary<int, Figure>();   // by the match's unit id
        public readonly Dictionary<int, Figure> Fighters = new Dictionary<int, Figure>(); // by the battle's unit id
        public Battle Battle { get; private set; }
        public float Speed = 1;
        public event Action<Figure, BattleEvent> Happened;
        public event Action FightOver;
        public CourtCamera Camera;

        ModelCatalog cat; GameData g; MeshRenderer[,] tiles; readonly Color[,] baseColour = new Color[Cells.Cols, Cells.Rows]; Transform floor, figures;
        FightEffects effects; double owed; int read; float overFor; bool told; MaterialPropertyBlock block;

        public void Build(ModelCatalog c, GameData data, bool lite)
        {
            cat = c; g = data; block = new MaterialPropertyBlock();
            floor = new GameObject("Floor").transform; floor.SetParent(transform, false); figures = new GameObject("Creatures").transform; figures.SetParent(transform, false);
            tiles = new MeshRenderer[Cells.Cols, Cells.Rows];
            for (int r = 0; r < Cells.Rows; r++) for (int col = 0; col < Cells.Cols; col++)
            {
                var t = GameObject.CreatePrimitive(PrimitiveType.Cube); Destroy(t.GetComponent<Collider>()); t.name = $"Tile {col},{r}"; t.transform.SetParent(floor, false);
                t.transform.localPosition = Cells.At(col, r); t.transform.localScale = new Vector3(.966f, .08f, .966f);
                tiles[col, r] = t.GetComponent<MeshRenderer>(); tiles[col, r].sharedMaterial = cat.Tile;
            }
            Colours(new[] { "#c1cddd", "#9baec7", "#c8c4cf", "#a6a5bb" });
            effects = gameObject.AddComponent<FightEffects>(); effects.Build(figures, lite);
        }
        /// <summary>Tile colours: yours light and dark, then theirs.</summary>
        public void Colours(string[] four)
        {
            for (int r = 0; r < Cells.Rows; r++) for (int c = 0; c < Cells.Cols; c++)
            { ColorUtility.TryParseHtmlString(four[(r >= Cells.Half ? 0 : 2) + (r + c) % 2], out baseColour[c, r]); Paint(c, r, baseColour[c, r]); }
        }
        /// <summary>False on a court that draws its own floor: then a tile only shows while it is lit.</summary>
        public void OwnFloor(bool on) { own = on; foreach (var t in tiles) { t.enabled = on; var p = t.transform.localPosition; p.y = on ? 0 : -.032f; t.transform.localPosition = p; } }
        /// <summary>Sink or raise every creature with the floor while the court falls.</summary>
        public void Ride(float lift) { figures.localPosition = new Vector3(0, lift, 0); }
        bool own = true;
        void Paint(int c, int r, Color col) { block.SetColor("_BaseColor", col); tiles[c, r].SetPropertyBlock(block); }
        public void Light(Func<int, int, int> how) // 0 plain, 1 allowed, 2 under the pointer
        {
            for (int r = 0; r < Cells.Rows; r++) for (int c = 0; c < Cells.Cols; c++)
            { int k = how?.Invoke(c, r) ?? 0; if (!own) tiles[c, r].enabled = k > 0; Paint(c, r, k == 0 ? baseColour[c, r] : Color.Lerp(baseColour[c, r], k == 1 ? new Color(.35f, .8f, 1f) : new Color(1f, .86f, .45f), k == 1 ? .35f : .8f)); }
        }

        // ------------------------------------------------------------ planning
        public void Sync(MatchPlayer you, int? lifted = null)
        {
            if (Battle != null) return;
            foreach (var uid in Yours.Keys.Where(k => !you.Board.Any(u => u.Uid == k)).ToList()) { Destroy(Yours[uid].V.gameObject); Yours.Remove(uid); }
            foreach (var u in you.Board)
            {
                if (!Yours.TryGetValue(u.Uid, out var f))
                {
                    var v = CreatureView.Make(cat, u.Cid, g[u.Cid].Cost, u.Star, 'A', figures); if (v == null) continue;
                    f = Yours[u.Uid] = new Figure { V = v, Owned = u, D = g[u.Cid] }; v.StandAt(Cells.At(u.C, u.R)); v.Act("display");
                }
                if (f.V.Star != u.Star) { var v = CreatureView.Make(cat, u.Cid, g[u.Cid].Cost, u.Star, 'A', figures); v.StandAt(f.V.Home); Destroy(f.V.gameObject); f.V = v; v.Act("taunt"); }
                f.Owned = u; f.V.Home = Cells.At(u.C, u.R); f.V.gameObject.SetActive(u.Uid != lifted);
            }
        }
        public Figure At(int c, int r) => Yours.Values.FirstOrDefault(f => f.Owned.C == c && f.Owned.R == r);

        // ------------------------------------------------------------ the fight
        public void Begin(Battle b)
        {
            Battle = b; later.Clear(); blowLands = 0; read = b.Events.Count; owed = 0; overFor = 0; told = false; Fighters.Clear(); Light(null);
            foreach (var u in b.Units) Add(u);
            foreach (var f in Yours.Values.Where(f => f.Unit == null)) f.V.gameObject.SetActive(false);
        }
        Figure Add(BattleUnit u)
        {
            Figure f = null;
            if (u.Side == 'A' && u.Source != null && Yours.TryGetValue(u.Source.Value, out f) && f.Unit == null) { f.V.gameObject.SetActive(true); }
            else
            {
                var v = CreatureView.Make(cat, u.Cid, u.D.Cost, u.Star, u.Side, figures, u.Clone); if (v == null) return null;
                f = new Figure { V = v, D = u.D }; v.StandAt(Cells.At(u.C, u.R));
            }
            f.Unit = u; f.ShownHp = 1; return Fighters[u.Uid] = f;
        }
        /// <summary>Clear the fight away; your creatures go back to their cells.</summary>
        public void End()
        {
            effects.Clear(); if (Camera) Camera.Shake = Vector3.zero;
            foreach (var f in Fighters.Values) if (f.V) Destroy(f.V.gameObject);
            foreach (var f in Yours.Values) if (f.V) Destroy(f.V.gameObject);
            Fighters.Clear(); Yours.Clear(); later.Clear(); Battle = null;
        }
        public void Skip() { if (Battle == null || Battle.Over) return; later.Clear(); blowLands = 0; Battle.Run(); read = Battle.Events.Count; foreach (var f in Fighters.Values) if (!f.Unit.Alive) f.V.Fall(); overFor = .6f; }

        void Update()
        {
            float dt = Time.deltaTime; effects.Speed = Speed; if (Battle == null) return;
            Settle(dt * Speed);
            if (!Battle.Over)
            {
                owed = Math.Min(owed + dt * Speed, .5);
                while (owed >= .05 && !Battle.Over)
                {
                    owed -= .05; int had = Battle.Events.Count; Battle.Step(.05);
                    if (Battle.Events.Count < read) read = Math.Max(0, read - 1000); // the rules drop their oldest events in a long fight
                    for (; read < Battle.Events.Count; read++) Show(Battle.Events[read]);
                }
            }
            else if ((overFor += dt) > 1.9f && !told) { told = true; FightOver?.Invoke(); }
            else if (overFor == dt) foreach (var f in Fighters.Values) if (f.Unit.Alive) { f.V.FaceFront(); if (f.V.Act("salute") == 0) f.V.Act("taunt"); }
            foreach (var f in Fighters.Values)
            {
                f.V.Speed = Speed; f.V.Home = Cells.At(f.Unit.C, f.Unit.R);
                f.ShownHp = Mathf.MoveTowards(f.ShownHp, (float)(f.Unit.Hp / f.Unit.MaxHp), dt * Mathf.Max(1, Speed) * 1.6f);
            }
            if (Camera) Camera.Shake = effects.Shake <= 0 ? Vector3.zero : new Vector3(Mathf.Sin(Time.time * 61), Mathf.Sin(Time.time * 47 + 1), 0) * effects.Shake * .12f;
        }
        Figure Of(int uid) => Fighters.TryGetValue(uid, out var f) ? f : null;
        static Vector3 Feet(Figure f) { var p = f.V.transform.position; p.y = 0; return p; }

        // A strike's outcome (the hit, the flash, the number) waits until its blow lands, as nocturne-combat.js times it.
        readonly List<(float at, BattleEvent e)> later = new List<(float, BattleEvent)>(); float blowLands;
        static readonly HashSet<string> Starts = new HashSet<string> { "atk", "cast", "stomp", "grab", "sky", "zap", "end" };
        static readonly HashSet<string> Outcomes = new HashSet<string> { "dmg", "crit", "block", "miss", "dodge", "heal", "die", "rise" };
        void Later(float wait, BattleEvent e) => later.Add((wait, e));
        void Settle(float dt)
        {
            for (int i = 0; i < later.Count; i++) later[i] = (later[i].at - dt, later[i].e);
            var due = later.Where(x => x.at <= 0).Select(x => x.e).ToList(); later.RemoveAll(x => x.at <= 0);
            foreach (var e in due) Show(e, true);
        }

        void Show(BattleEvent e) => Show(e, false);
        void Show(BattleEvent e, bool due)
        {
            if (!due)
            {
                if (Starts.Contains(e.T)) blowLands = 0;
                else if (blowLands > 0 && Outcomes.Contains(e.T) && e.How != "poison" && e.How != "light") { Later(blowLands, e); return; }
            }
            var f = Of(e.U); var a = Of(e.A); var b = Of(e.B);
            switch (e.T)
            {
                // it walks (or bounds) out and swings so the blow lands as it arrives, when the rules strike
                case "sortie": if (a != null && b != null) { a.V.Sortie(Feet(b), (float)e.N, e.How == "hopper" && !a.Unit.Hopped, e.B, Fighters.Values.Count(x => x != a && x.V.Target == e.B), (float)a.Unit.Range); a.V.SwingToLand((float)e.N); Sound.Play("whoosh*", .35f); } break;
                case "atk":
                    if (!due && a != null && b != null && e.How != "out")
                    {   // a strike from its own cell: what it does to the foe waits for the blow, as in the web game
                        a.V.Face(Feet(b)); float land = a.V.Attack((float)Math.Max(.35, 1 / Math.Max(.3, a.Unit.As * a.Unit.AsMul)));
                        if (land > 0) { blowLands = land + (e.How == "ranged" ? .21f : 0); Later(land, e); return; }
                    }
                    if (!due && e.How == "out" && a != null && a.Unit.Range > 1)
                    {   // a ranged fighter that stepped up to its range still shoots: the rules call that strike "out", so the bolt is drawn here
                        e = new BattleEvent { T = e.T, U = e.U, A = e.A, B = e.B, N = e.N, How = "ranged" }; blowLands = .21f;
                    }
                    Sound.Play("punch*", .45f); break;
                case "cast": if (f != null) { if (b != null) f.V.Face(Feet(b)); if (f.V.Act("cast") == 0) f.V.Attack(1); Sound.Play("rally", .35f); } break;
                case "dmg": if (f != null && e.N > f.Unit.MaxHp * .04) f.V.Hit(); break;
                case "spawn": { var u = Battle.Units.FirstOrDefault(x => x.Uid == e.U); if (u != null) f = Add(u); break; }
                case "die": if (f != null) { f.V.Fall(); Sound.Play("thud*", .8f); } break;
                case "devour": Sound.Play("ko", .6f); break;
            }
            var src = a ?? f; var from = src != null ? Feet(src) : Vector3.zero; var to = (e.T == "atk" || e.T == "sortie" || e.T == "cast" || e.T == "grab") && b != null ? Feet(b) : f != null ? Feet(f) : from;
            if (src != null && e.T != "end") effects.Play(e, from, to, src.D, src.Unit.Star);
            Happened?.Invoke(f ?? a, e);
        }
    }
}
