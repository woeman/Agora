// One champion on the floor or the bench: its model (or a stand-in figure in its colours until a model exists),
// star size, facing, and the small moves a fight needs (step out and back, lunge, flinch, fall).
using Agora.Core;
using UnityEngine;

namespace Agora
{
    public sealed class ChampionView : MonoBehaviour
    {
        /// <summary>Turn every model by this many degrees if they come in facing backwards (depends on how the GLBs import).</summary>
        public static float ModelYaw = 0;

        public Champion Def; public int Star = 1; public bool Mine = true;
        public BattleUnit Unit;            // set during a fight
        public OwnedUnit Owned;            // set while planning
        public Vector3 Home;               // where it stands
        public bool HasModel { get; private set; }
        public float Height { get; private set; } = 1.2f;
        public Color Tint { get; private set; }

        ChampionRig rig; Transform body; Renderer[] renderers;
        // a step out to a foe and back
        Vector3 sortieTo; float sortieGo, sortieHold, sortieT = -1; bool sortieFly;
        float lunge, flinch, fall = -1, pop; Vector3 lungeDir;
        public bool Dragging; public Vector3 DragPos;
        public bool Fallen => fall >= 0;

        public static ChampionView Make(Transform parent, Champion def, int star, bool mine)
        {
            var go = new GameObject(def.Id); go.transform.SetParent(parent, false);
            var v = go.AddComponent<ChampionView>(); v.Def = def; v.Star = star; v.Mine = mine; v.Build();
            return v;
        }

        void Build()
        {
            Tint = Look.Hex(Def.Look.Length > 0 ? Def.Look[0] : "#8899aa");
            var accent = Look.Hex(Def.Look.Length > 1 ? Def.Look[1] : "#e0c060");
            var prefab = Resources.Load<GameObject>("AgoraBestiaryModels/" + Def.Id);
            float size = (Star == 1 ? 1f : Star == 2 ? 1.18f : 1.36f) * (Def.Dragon ? 1.55f : 1f) * (Def.Philosopher ? .8f : 1f);
            if (prefab != null)
            {
                var inst = Instantiate(prefab, transform); inst.name = "model"; body = inst.transform; HasModel = true;
                rig = inst.GetComponent<ChampionRig>();
                Height = 1.15f * size;
            }
            else
            {
                // stand-in: a plinth, a body in the champion's first colour and a head in its second
                body = new GameObject("stand-in").transform; body.SetParent(transform, false);
                Look.Shape(PrimitiveType.Cylinder, body, new Vector3(0, .04f, 0), new Vector3(.62f, .04f, .62f), Look.Lit(new Color(.82f, .8f, .76f), .5f), "plinth");
                bool tall = Def.Kind == "guardian" || Def.Kind == "beast";
                Look.Shape(PrimitiveType.Capsule, body, new Vector3(0, .55f, 0), new Vector3(tall ? .5f : .4f, .45f, tall ? .5f : .4f), Look.Lit(Tint, .35f), "body");
                Look.Shape(PrimitiveType.Sphere, body, new Vector3(0, 1.08f, .04f), Vector3.one * .3f, Look.Lit(accent, .5f), "head");
                if (Def.Skyborne) for (int s = -1; s <= 1; s += 2)
                    Look.Shape(PrimitiveType.Cube, body, new Vector3(s * .38f, .78f, -.08f), new Vector3(.5f, .05f, .3f), Look.Lit(accent, .3f), "wing").transform.localRotation = Quaternion.Euler(0, 0, s * 24);
                Height = 1.3f * size;
            }
            body.localScale = Vector3.one * size;
            renderers = GetComponentsInChildren<Renderer>();
            Face();
            if (rig != null) rig.Idle();
        }

        void Face() { body.localRotation = Quaternion.Euler(0, (Mine ? 180 : 0) + ModelYaw, 0); }

        public void Place(Vector3 home, bool snap = true) { Home = home; if (snap) transform.position = home; }

        // ------------------------------------------------------------ fight moves
        /// <summary>Step out toward a foe: `go` seconds there, a pause, `go` seconds back. Fliers and hoppers arc.</summary>
        public void Sortie(Vector3 target, float go, float hold, bool fly)
        {
            var dir = target - Home; float d = dir.magnitude;
            sortieTo = d > .9f ? target - dir.normalized * .85f : Vector3.Lerp(Home, target, .4f);
            sortieGo = Mathf.Max(.05f, go); sortieHold = hold; sortieT = 0; sortieFly = fly;
            LookAt(target);
            if (rig != null) rig.Play(true, 1.4f, "walk", "idle");
        }

        public void Strike(Vector3 target)
        {
            LookAt(target); lunge = .22f; lungeDir = (target - transform.position); lungeDir.y = 0; lungeDir = lungeDir.sqrMagnitude > .001f ? lungeDir.normalized : Vector3.zero;
            if (rig != null) rig.Play(false, 1.5f, Random.value < .5f ? "attack" : "attack2", "attack", "attack3");
        }

        public void Cast() { pop = .35f; if (rig != null) rig.Play(false, 1.2f, "cast", "taunt", "attack"); }
        public void Hit() { flinch = .16f; if (rig != null && sortieT < 0 && rig.Playing != "attack" && rig.Playing != "cast") rig.Play(false, 1.6f, "hit", "hit2"); }
        public void Fall() { if (fall >= 0) return; fall = 0; if (rig != null) rig.Play(false, 1, "death", "hit"); }
        public void Rise() { fall = -1; pop = .4f; body.gameObject.SetActive(true); if (rig != null) rig.Idle(); }

        void LookAt(Vector3 p)
        {
            var d = p - transform.position; d.y = 0; if (d.sqrMagnitude < .0004f) return;
            body.rotation = Quaternion.LookRotation(d) * Quaternion.Euler(0, ModelYaw, 0);
        }

        void Update()
        {
            float dt = Time.deltaTime; Vector3 p = Home; float lift = 0;
            if (Dragging) { transform.position = Vector3.Lerp(transform.position, DragPos + Vector3.up * .35f, 1 - Mathf.Exp(-22 * dt)); return; }
            if (sortieT >= 0)
            {
                sortieT += dt * FightSpeed;
                float total = sortieGo * 2 + sortieHold, k;
                if (sortieT < sortieGo) k = Smooth(sortieT / sortieGo);
                else if (sortieT < sortieGo + sortieHold) k = 1;
                else if (sortieT < total) { k = 1 - Smooth((sortieT - sortieGo - sortieHold) / sortieGo); }
                else { k = 0; sortieT = -1; Face(); if (rig != null && fall < 0) rig.Idle(); }
                p = Vector3.Lerp(Home, sortieTo, k);
                if (sortieFly) lift = Mathf.Sin(k * Mathf.PI) * .9f;
            }
            if (lunge > 0) { lunge -= dt; p += lungeDir * Mathf.Sin(Mathf.Clamp01(lunge / .22f) * Mathf.PI) * .28f; }
            float squash = 1;
            if (flinch > 0) { flinch -= dt; squash = 1 - .12f * Mathf.Sin(Mathf.Clamp01(flinch / .16f) * Mathf.PI); }
            if (pop > 0) { pop -= dt; squash = 1 + .18f * Mathf.Sin(Mathf.Clamp01(pop / .35f) * Mathf.PI); }
            if (fall >= 0)
            {
                fall += dt;
                if (!HasModel || rig == null || rig.Find("death") == null) { squash = Mathf.Max(.02f, 1 - fall * 2.2f); }
                if (fall > 1.6f) body.gameObject.SetActive(false);
            }
            transform.position = sortieT >= 0 || lunge > 0 ? p + Vector3.up * lift : Vector3.Lerp(transform.position, p + Vector3.up * lift, 1 - Mathf.Exp(-14 * dt));
            transform.localScale = new Vector3(1, squash, 1);
        }

        public static float FightSpeed = 1;
        static float Smooth(float t) { t = Mathf.Clamp01(t); return t * t * (3 - 2 * t); }

        /// <summary>A point above the head, for health bars and numbers.</summary>
        public Vector3 Top => transform.position + Vector3.up * (Height + .25f);
    }
}
