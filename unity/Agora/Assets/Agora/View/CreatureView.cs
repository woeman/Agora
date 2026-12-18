// One creature on the floor: its model, its clips (blended with Playables) and its moves (stand, sortie, fall).
using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;

namespace Agora.View
{
    public sealed class CreatureView : MonoBehaviour
    {
        public string Cid { get; private set; }
        public int Star { get; private set; }
        public char Side { get; private set; }
        public float Height { get; private set; }
        public bool Falling { get; private set; }
        public bool Gone { get; private set; }
        /// <summary>The cell it belongs to; it walks there when this changes.</summary>
        public Vector3 Home;
        /// <summary>How fast everything plays: the fight's speed setting.</summary>
        public float Speed = 1;

        ChampionModel entry;
        Transform body;
        PlayableGraph graph; AnimationMixerPlayable mix;
        readonly AnimationClipPlayable[] clip = new AnimationClipPlayable[4]; readonly float[] weight = new float[4], length = new float[4];
        const int Idle = 0, Walk = 1; int act = 2; bool acting, animated; float actLeft, walk, fall, born, flinch;
        Vector3 sortieTo, sortieAt; float sortieT = -1, sortieGo; bool hop;
        float yaw;
        /// <summary>The fighter it is out striking, or -1.</summary>
        public int Target { get; private set; } = -1;
        MeshRenderer ring;

        public static float SizeOf(int cost, int star) => .92f + cost * .052f + (star - 1) * .12f;

        public static CreatureView Make(ModelCatalog cat, string cid, int cost, int star, char side, Transform parent, bool echo = false)
        {
            var e = cat.Find(cid, star, echo); if (e == null || e.Model == null) return null;
            var go = new GameObject(cid); go.transform.SetParent(parent, false);
            var v = go.AddComponent<CreatureView>(); v.entry = e; v.Cid = cid; v.Star = star; v.Side = side;
            v.yaw = side == 'B' ? 180 : 0; go.transform.localRotation = Quaternion.Euler(0, v.yaw, 0);
            v.body = new GameObject("Body").transform; v.body.SetParent(go.transform, false);
            var m = Instantiate(e.Model, v.body, false); m.transform.localRotation = Quaternion.Euler(0, e.Yaw, 0) * m.transform.localRotation; m.transform.localPosition = Quaternion.Euler(0, e.Yaw, 0) * m.transform.localPosition * e.Scale + e.Offset * e.Scale; m.transform.localScale *= e.Scale; v.Neck(m.transform);
            foreach (var r in m.GetComponentsInChildren<SkinnedMeshRenderer>()) { r.updateWhenOffscreen = true; r.receiveShadows = true; }
            v.Resize(cost, star); v.Plinth(cat); v.Wire(m.GetComponentInChildren<Animator>());
            return v;
        }

        public void Resize(int cost, int star) { Star = star; float s = SizeOf(cost, star); body.localScale = Vector3.one * s; Height = entry.Height * s; }

        void Plinth(ModelCatalog cat)
        {
            var q = GameObject.CreatePrimitive(PrimitiveType.Quad); Destroy(q.GetComponent<Collider>()); q.name = "Ring"; q.transform.SetParent(transform, false);
            q.transform.localPosition = new Vector3(0, .055f, 0); q.transform.localRotation = Quaternion.Euler(90, 0, 0); q.transform.localScale = Vector3.one * .98f;
            ring = q.GetComponent<MeshRenderer>(); ring.sharedMaterial = cat.Ring; ring.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            Tint(Side == 'A' ? new Color(.31f, .76f, 1f, .75f) : new Color(1f, .3f, .37f, .75f));
        }
        public void Tint(Color c) { if (ring == null) return; var b = new MaterialPropertyBlock(); b.SetColor("_BaseColor", c); ring.SetPropertyBlock(b); }

        // the web game turns some heads to look straight ahead, sharing a large turn between neck and head
        Transform neck, head; float neckTurn, headTurn;
        void Neck(Transform m)
        {
            if (entry.HeadTurn == 0) return; foreach (var t in m.GetComponentsInChildren<Transform>()) if (t.name == "head") { head = t; break; } if (!head) return; headTurn = entry.HeadTurn;
            if (Mathf.Abs(headTurn) >= 22 && head.parent.name.StartsWith("neck")) { neck = head.parent; neckTurn = headTurn * .4f; headTurn *= .6f; }
        }
        void LateUpdate()
        {
            if (!animated || !head) return; var up = body.up; if (neck) neck.rotation = Quaternion.AngleAxis(neckTurn, up) * neck.rotation; head.rotation = Quaternion.AngleAxis(headTurn, up) * head.rotation;
        }

        void Wire(Animator an)
        {
            if (an == null || entry.Clips.Length == 0) return;
            an.applyRootMotion = false; an.cullingMode = AnimatorCullingMode.AlwaysAnimate;
            graph = PlayableGraph.Create(Cid); graph.SetTimeUpdateMode(DirectorUpdateMode.GameTime);
            mix = AnimationMixerPlayable.Create(graph, 4);
            AnimationPlayableOutput.Create(graph, "pose", an).SetSourcePlayable(mix);
            Put(Idle, entry.Clip("idle") ?? entry.Clips[0]); Put(Walk, entry.Clip("walk"));
            if (clip[Idle].IsValid()) clip[Idle].SetTime(Random.value * length[Idle]); // so a row doesn't breathe in step
            weight[Idle] = 1; animated = true; Weigh(); graph.Play();
        }
        void Put(int slot, AnimationClip c)
        {
            if (clip[slot].IsValid()) { graph.Disconnect(mix, slot); clip[slot].Destroy(); }
            clip[slot] = default; length[slot] = 0; if (c == null) return;
            clip[slot] = AnimationClipPlayable.Create(graph, c); clip[slot].SetApplyFootIK(false); length[slot] = Mathf.Max(.05f, c.length);
            graph.Connect(clip[slot], 0, mix, slot);
        }
        void Weigh() { float sum = 0; foreach (var w in weight) sum += w; for (int i = 0; i < 4; i++) if (clip[i].IsValid()) mix.SetInputWeight(i, sum > 0 ? weight[i] / sum : 0); }

        public bool Has(string name) => entry.Clip(name) != null;

        /// <summary>Play a clip once over whatever it is doing. Returns the seconds it takes, or 0 if it has no such clip.</summary>
        public float Act(string name, float within = 0)
        {
            var c = entry.Clip(name); if (c == null || !animated || Falling && name != "death") return 0;
            act = act == 2 ? 3 : 2; Put(act, c); clip[act].SetTime(0);
            float rate = within > 0 ? Mathf.Max(1, c.length / within) : 1; rates[act] = rate;
            acting = true; actLeft = c.length / rate; return actLeft;
        }
        readonly float[] rates = { 1, 1, 1, 1 };

        // the frame each strike lands on, at 30 frames a second, as the web game's nocturne-combat.js times it
        static readonly int[] Release = { 9, 12, 11, 14 };
        static readonly System.Collections.Generic.Dictionary<string, int[]> Strikes = new System.Collections.Generic.Dictionary<string, int[]>
        { { "humbaba", new[] { 13, 15 } }, { "kusarikku", new[] { 13, 15 } }, { "mushussu", new[] { 6, 8 } }, { "manticore", new[] { 6, 8 } }, { "lamassu", new[] { 6, 8 } },
          { "ghoul", new[] { 6, 8 } }, { "peri", new[] { 7, 9 } }, { "marid", new[] { 7, 9 } }, { "djinn", new[] { 7, 9 } } };

        /// <summary>Swing one of its attack clips. Returns the seconds until the blow lands.</summary>
        public float Attack(float within) { int k = PickSwing(); return Swing(k, within); }
        int PickSwing() { int n = 1; while (n < 4 && Has("attack" + (n + 1))) n++; return Random.Range(0, n) + 1; }
        float Swing(int k, float within)
        {
            if (Act(k == 1 ? "attack" : "attack" + k, within) == 0) return 0;
            return Landing(k) / rates[act];
        }
        float Landing(int k) => (Strikes.TryGetValue(Cid, out var two) ? two[(k - 1) % 2] : Release[k - 1]) / 30f;
        int swingClip; float swingIn = -1;
        /// <summary>Start a swing so that its blow lands <paramref name="after"/> seconds from now.</summary>
        public void SwingToLand(float after) { swingClip = PickSwing(); swingIn = Mathf.Max(0, after - Landing(swingClip)); }
        public void Hit() { if (!acting && !Falling && Act(Has("hit2") && Random.value < .5f ? "hit2" : "hit") == 0) flinch = .2f; else flinch = .12f; }

        /// <summary>Step out to strike at <paramref name="at"/>, reaching it after <paramref name="go"/> seconds, then walk home.</summary>
        /// <remarks>A ranged fighter only steps up to its range; a melee one goes to the foe, several on one target standing round it.</remarks>
        public void Sortie(Vector3 at, float go, bool leap, int target, int place, float range)
        {
            var away = Home - at; away.y = 0; Target = target; float far = away.magnitude;
            if (range > 1) sortieTo = at + (far < .01f ? Vector3.back : away / far) * Mathf.Min(far, range * .95f);
            else { float turn = (place % 2 == 0 ? 1 : -1) * ((place + 1) / 2) * 46f; sortieTo = at + Quaternion.Euler(0, turn, 0) * (far < .01f ? Vector3.back : away / far) * .86f; }
            sortieAt = at; sortieGo = Mathf.Max(.05f, go); sortieT = 0; hop = leap; leapHeight = Mathf.Min(1.2f, .5f + .25f * sortieGo / .14f);
        }
        float leapHeight = .7f;
        public void Fall() { if (Falling) return; Falling = true; sortieT = -1; swingIn = -1; Target = -1; if (Act("death") == 0) { Act("hit"); } if (ring) ring.enabled = false; }
        public void StandAt(Vector3 p) { Home = p; transform.localPosition = p; }
        public void Face(Vector3 p) { var d = p - transform.localPosition; d.y = 0; if (d.sqrMagnitude > .01f) yaw = Mathf.Atan2(d.x, d.z) * Mathf.Rad2Deg; }
        public void FaceFront() { yaw = Side == 'B' ? 180 : 0; }
        public Vector3 Chest => transform.position + Vector3.up * (Height * .55f);
        public Vector3 Head => transform.position + Vector3.up * (Height + .12f);

        void Update()
        {
            float dt = Time.deltaTime * Speed; born = Mathf.Min(1, born + dt * 4);
            if (swingIn >= 0 && (swingIn -= dt) < 0 && !Falling) Swing(swingClip, 0);
            var was = transform.localPosition; var goal = Home; float lift = 0; bool moving;
            if (sortieT >= 0)
            {
                sortieT += dt; float hold = .3f, back = sortieT - sortieGo - hold;
                float k = sortieT < sortieGo ? Smooth(sortieT / sortieGo) : back < 0 ? 1 : 1 - Smooth(back / sortieGo);
                goal = Vector3.Lerp(Home, sortieTo, k); if (hop && sortieT < sortieGo) lift = Mathf.Sin(Mathf.PI * sortieT / sortieGo) * leapHeight; // it bounds over on the way out and walks back
                if (back >= sortieGo) { sortieT = -1; Target = -1; FaceFront(); } else Face(back > 0 ? Home : sortieAt);
                transform.localPosition = goal + Vector3.up * lift; moving = back > 0 || sortieT < sortieGo;
            }
            else
            {
                was.y = 0; transform.localPosition = Vector3.MoveTowards(was, goal, dt * 4.5f); moving = (was - goal).sqrMagnitude > .0004f;
            }
            float turn = Mathf.DeltaAngle(transform.localEulerAngles.y, yaw); transform.localRotation = Quaternion.Euler(0, transform.localEulerAngles.y + turn * Mathf.Min(1, dt * 10), 0);

            flinch = Mathf.Max(0, flinch - dt); float pop = 1 - .06f * Mathf.Sin(flinch / .2f * Mathf.PI), grow = Mathf.Lerp(.55f, 1, Smooth(born));
            if (Falling)
            {
                fall += dt; float t = Mathf.Clamp01((fall - .9f) / .6f); transform.localPosition = new Vector3(transform.localPosition.x, -t * .9f, transform.localPosition.z); grow *= 1 - t * .6f;
                if (t >= 1) { Gone = true; gameObject.SetActive(false); }
            }
            transform.localScale = new Vector3(grow / Mathf.Sqrt(pop), grow * pop, grow / Mathf.Sqrt(pop));
            if (animated) Animate(dt, moving && !Falling);
        }

        void Animate(float dt, bool moving)
        {
            walk = Mathf.MoveTowards(walk, moving && clip[Walk].IsValid() ? 1 : 0, dt * 7);
            if (acting) { actLeft -= dt; if (actLeft <= .14f && !Falling) acting = false; }
            for (int i = 2; i < 4; i++) weight[i] = Mathf.MoveTowards(weight[i], acting && i == act ? 1 : 0, dt * 9);
            float over = Mathf.Clamp01(weight[2] + weight[3]); weight[Walk] = walk * (1 - over); weight[Idle] = Mathf.Max(.0001f, (1 - walk) * (1 - over));
            for (int i = 0; i < 4; i++)
            {
                if (!clip[i].IsValid()) continue;
                clip[i].SetSpeed(Speed * (i == Walk ? 1.35f : rates[i]));
                double t = clip[i].GetTime(); if (t > length[i]) clip[i].SetTime(i < 2 ? t % length[i] : length[i] - .001);
            }
            Weigh();
        }
        static float Smooth(float t) { t = Mathf.Clamp01(t); return t * t * (3 - 2 * t); }
        void OnDestroy() { if (graph.IsValid()) graph.Destroy(); }
    }
}
