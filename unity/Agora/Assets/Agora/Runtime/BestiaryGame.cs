// The playable game: it owns the rules (Agora.Core.Game), builds the court, floor, bench and camera in code, and turns
// taps into the rules' verbs. The picture of a fight is in BestiaryGame.Fight.cs and the on-screen panels in BestiaryGame.Hud.cs.
//
// Nothing here needs a prepared scene: press Play in any scene (even an empty one) and the game builds itself.
// To stop that in a scene of your own, set BestiaryGame.AutoStart = false before the scene loads, or add an BestiaryGame yourself.
using System.Collections.Generic;
using System.Linq;
using Agora.Core;
using UnityEngine;

namespace Agora
{
    public sealed partial class BestiaryGame : MonoBehaviour
    {
        public static bool AutoStart = true;

        [Tooltip("europe, africa, mideast or asia")] public string region = "mideast";
        [Tooltip("0 picks a new seed every game")] public uint seed = 0;
        public ArenaKind court = ArenaKind.Sapphire;
        [Tooltip("Only champions that have a rigged 3D model, as the live web game does. Off: the whole roster, with stand-in figures.")]
        public bool modelledOnly = true;

        GameData G; Game game; Camera cam; Arena arena; Transform floorRoot, unitRoot;
        readonly Renderer[,] tiles = new Renderer[Floor.Cols, Floor.Rows]; readonly Renderer[] benchTiles = new Renderer[Floor.BenchSlots];
        readonly Dictionary<int, ChampionView> planViews = new Dictionary<int, ChampionView>();
        enum Screen_ { Menu, Play }
        Screen_ screen = Screen_.Menu;
        OwnedUnit sel; bool dragging; Vector2 downAt; int itemSel = -1;
        string bannerHead = "", bannerLine = ""; float bannerT;
        string toast = ""; float toastT;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Boot()
        {
            if (!AutoStart || Resources.FindObjectsOfTypeAll<BestiaryGame>().Any(g => g.gameObject.scene.IsValid())) return;
            new GameObject("Agora").AddComponent<BestiaryGame>();
        }

        void Awake()
        {
            Application.targetFrameRate = 60;
            G = AgoraData.Get();
            cam = Camera.main;
            if (cam == null)
            {
                var c = new GameObject("Main Camera") { tag = "MainCamera" }; cam = c.AddComponent<Camera>(); c.AddComponent<AudioListener>();
            }
            cam.fieldOfView = 38; cam.nearClipPlane = .1f; cam.farClipPlane = 400;
            // the court brings its own lights; switch off whatever the scene template came with
            foreach (var l in Resources.FindObjectsOfTypeAll<Light>()) if (l.gameObject.scene.IsValid()) l.enabled = false;
            unitRoot = new GameObject("Champions").transform; unitRoot.SetParent(transform, false);
            BuildCourt();
        }

        // ------------------------------------------------------------ the court and the floor
        void BuildCourt()
        {
            if (arena != null) Destroy(arena.gameObject);
            if (floorRoot != null) Destroy(floorRoot.gameObject);
            arena = Arena.Build(court, cam); arena.transform.SetParent(transform, false);
            floorRoot = new GameObject("Floor").transform; floorRoot.SetParent(transform, false);
            for (int c = 0; c < Floor.Cols; c++) for (int r = 0; r < Floor.Rows; r++)
            {
                var col = TileColour(c, r);
                var t = Look.Shape(PrimitiveType.Cube, floorRoot, Floor.Cell(c, r) + Vector3.down * .03f, new Vector3(.94f, .08f, .94f), Look.Lit(col, .55f), $"tile {c},{r}");
                tiles[c, r] = t.GetComponent<Renderer>(); tiles[c, r].shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            }
            Look.Shape(PrimitiveType.Cube, floorRoot, new Vector3(0, .015f, 0), new Vector3(Floor.Cols + .6f, .05f, .06f), Look.Lit(arena.Accent, .7f, arena.Accent * .35f), "midline");
            Look.Shape(PrimitiveType.Cube, floorRoot, new Vector3(0, -.1f, Floor.BenchZ), new Vector3(Floor.BenchSlots + .4f, .2f, 1.1f), Look.Lit(Look.Hex("#3a2c22"), .3f), "bench");
            for (int i = 0; i < Floor.BenchSlots; i++)
            {
                var t = Look.Shape(PrimitiveType.Cube, floorRoot, Floor.Bench(i) + Vector3.up * .005f, new Vector3(.86f, .03f, .86f), Look.Lit(Look.Hex("#57463a"), .3f), "bench " + i);
                benchTiles[i] = t.GetComponent<Renderer>();
            }
            FrameCamera();
        }

        int lastW, lastH;
        void FrameCamera()
        {
            lastW = Screen.width; lastH = Screen.height;
            float aspect = Mathf.Max(.2f, (float)Screen.width / Mathf.Max(1, Screen.height));
            var look = new Vector3(0, 0, .75f); var dir = new Vector3(0, 10.2f, 11.8f).normalized;
            float half = Mathf.Tan(cam.fieldOfView * Mathf.Deg2Rad / 2);
            float dist = Mathf.Max(15.6f, 4.7f / (half * aspect));   // wide enough for the floor and the bench on a tall phone
            cam.transform.position = look + dir * dist; cam.transform.rotation = Quaternion.LookRotation(look - cam.transform.position);
        }

        void SetCourt(ArenaKind k) { court = k; BuildCourt(); }

        // ------------------------------------------------------------ starting a game
        void StartGame()
        {
            uint s = seed != 0 ? seed : (uint)(System.DateTime.Now.Ticks & 0x7fffffff) | 1u;
            bool only = modelledOnly && Enumerable.Range(1, 5).All(k => G.ShopPoolOf(region, true).Any(c => c.Cost == k));
            ClearFight(); foreach (var v in planViews.Values) Destroy(v.gameObject); planViews.Clear();
            game = new Game(G, region, s, only);
            sel = null; itemSel = -1; screen = Screen_.Play;
            Banner("Stage 1 · Wild creatures", "Buy champions, tap one and tap a square to place it. Three alike become stronger.");
            SyncPlan();
        }

        void Banner(string head, string line) { bannerHead = head; bannerLine = line ?? ""; bannerT = 6; }
        void Toast(string t) { toast = t; toastT = 2.6f; }
        void Say(Refusal r)
        {
            switch (r)
            {
                case Refusal.NotEnoughGold: Toast("Not enough gold."); break;
                case Refusal.BenchFull: Toast("Your bench is full. Sell something or place it on the floor."); break;
                case Refusal.MaxLevel: Toast("You are at the top level."); break;
                case Refusal.OneDragon: Toast("Only one dragon can take the floor at a time."); break;
                case Refusal.FloorFull: Toast($"Your floor holds {game.Me.Level} places at level {game.Me.Level}. A dragon takes two."); break;
                case Refusal.NotYourHalf: Toast("Place champions on your half of the floor."); break;
            }
        }

        // ------------------------------------------------------------ planning: champions on the bench and the floor
        void SyncPlan()
        {
            if (game == null) return;
            var me = game.Me; var seen = new HashSet<int>();
            void Put(OwnedUnit u, Vector3 at)
            {
                seen.Add(u.Key);
                if (!planViews.TryGetValue(u.Key, out var v) || v == null)
                {
                    v = ChampionView.Make(unitRoot, G[u.Cid], u.Star, true); v.Owned = u; v.Place(at); planViews[u.Key] = v;
                }
                else v.Place(at, false);
            }
            for (int i = 0; i < me.Bench.Length && i < Floor.BenchSlots; i++) if (me.Bench[i] != null) Put(me.Bench[i], Floor.Bench(i));
            foreach (var b in me.Board) Put(b.U, Floor.Cell(b.C, b.R));
            foreach (var key in planViews.Keys.Where(k => !seen.Contains(k)).ToList()) { if (planViews[key] != null) Destroy(planViews[key].gameObject); planViews.Remove(key); }
            if (sel != null && !seen.Contains(sel.Key)) sel = null;
        }

        void ShowPlanViews(bool on) { foreach (var v in planViews.Values) if (v != null) v.gameObject.SetActive(on); }

        struct Spot { public bool Valid, IsBench; public int C, R, I; public OwnedUnit U; public Vector3 Ground; }

        /// <summary>What is under a point of the screen (GUI coordinates, y down, already divided by the HUD scale).</summary>
        Spot Pick(Vector2 gui)
        {
            var s = new Spot();
            var ray = cam.ScreenPointToRay(new Vector3(gui.x * hudScale, Screen.height - gui.y * hudScale, 0));
            if (Mathf.Abs(ray.direction.y) < 1e-4f) return s;
            float t = -ray.origin.y / ray.direction.y; if (t <= 0) return s;
            s.Ground = ray.origin + ray.direction * t;
            var me = game.Me;
            if (Floor.BenchAt(s.Ground, out int i)) { s.Valid = true; s.IsBench = true; s.I = i; s.U = i < me.Bench.Length ? me.Bench[i] : null; }
            else if (Floor.CellAt(s.Ground, out int c, out int r)) { s.Valid = true; s.C = c; s.R = r; s.U = me.Board.FirstOrDefault(b => b.C == c && b.R == r)?.U; }
            return s;
        }

        void Drop(OwnedUnit u, Spot to)
        {
            var me = game.Me;
            if (to.IsBench)
            {
                int from = System.Array.IndexOf(me.Bench, u);
                if (from >= 0) { me.Bench[from] = me.Bench[to.I]; me.Bench[to.I] = u; }
                else Say(me.ToBench(u, to.I));
            }
            else
            {
                var why = me.Place(u, to.C, to.R); Say(why);
            }
            sel = null; SyncPlan();
        }

        /// <summary>
        /// Taps and drags on the floor while planning. Called from OnGUI after the panels have had the event.
        /// Tap a champion, then tap a square or a bench slot (or another champion, to swap). Or drag it there.
        /// </summary>
        void BoardInput(Event e, Vector2 mouse)
        {
            if (game == null || game.Phase != Phase.Plan) return;
            if (e.type == EventType.MouseDown && e.button == 0)
            {
                var hit = Pick(mouse); downAt = mouse; dragging = false; pressUnit = null;
                if (itemSel >= 0)
                {
                    if (hit.U != null && game.Me.GiveItem(itemSel, hit.U) != Refusal.None) Toast("No room for that item.");
                    itemSel = -1; itemTap = true; e.Use(); return;
                }
                itemTap = false; pressUnit = hit.U; e.Use();
            }
            else if (e.type == EventType.MouseDrag && pressUnit != null)
            {
                if ((mouse - downAt).sqrMagnitude > 144) { dragging = true; sel = pressUnit; }
                if (dragging && planViews.TryGetValue(sel.Key, out var v) && v != null) { v.Dragging = true; v.DragPos = Pick(mouse).Ground; }
                e.Use();
            }
            else if (e.type == EventType.MouseUp && e.button == 0)
            {
                if (itemTap) { itemTap = false; e.Use(); return; }
                var hit = Pick(mouse);
                if (sel != null && planViews.TryGetValue(sel.Key, out var v) && v != null) v.Dragging = false;
                if (dragging) { if (hit.Valid && hit.U != sel) Drop(sel, hit); else { sel = null; SyncPlan(); } }
                else if (sel == null) sel = hit.U;
                else if (hit.U == sel) sel = null;
                else if (hit.Valid) Drop(sel, hit);
                else sel = null;
                pressUnit = null; dragging = false; e.Use();
            }
        }
        OwnedUnit pressUnit; bool itemTap;

        void Update()
        {
            if (Screen.width != lastW || Screen.height != lastH) FrameCamera();
            if (bannerT > 0) bannerT -= Time.deltaTime; if (toastT > 0) toastT -= Time.deltaTime;
            if (game != null && game.Phase == Phase.Fight) FightUpdate();
            TintTiles();
        }

        Color TileColour(int c, int r)
        {
            var col = arena.TileColours[((c + r) % 2 + (r >= Floor.Half ? 0 : 2)) % arena.TileColours.Length];
            return r < Floor.Half ? col * .86f : col;
        }

        void TintTiles()
        {
            bool placing = game != null && game.Phase == Phase.Plan && sel != null && screen == Screen_.Play;
            float pulse = .5f + .5f * Mathf.Sin(Time.time * 4);
            for (int c = 0; c < Floor.Cols; c++) for (int r = 0; r < Floor.Rows; r++)
            {
                var basec = TileColour(c, r);
                if (placing && r >= Floor.Half) basec = Color.Lerp(basec, arena.Accent, .18f + .12f * pulse);
                Look.SetColour(tiles[c, r].material, basec);
            }
        }
    }
}
