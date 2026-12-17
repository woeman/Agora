// What a fight looks like: every BattleEvent as light, sparks, dust and shock rings. One look for each power type, then the
// signature creatures. A fresh, simpler take on the web game's specials.js, sky-fire.js and hoard-fire.js, made of pooled
// meshes and two particle systems, so a crowded fight allocates little and drops decoration first.
//
//   var fx = gameObject.AddComponent<FightEffects>(); fx.Build(boardRoot, lite);
//   fx.Play(e, from, to, champion, star);   // from and to are world positions at the creatures' feet, one tile = 1 unit.
//   atk, sortie, cast and grab run from a creature to its target; for every other event pass the creature's place twice.
//   source: whoever acts (e.A, or e.U for cast and stomp); for the rest, the creature it happened to. It may be null.
//   Speed follows the fight's playback speed; add Shake (0 to about .4) to the camera; Clear() between fights.
using System;
using System.Collections.Generic;
using UnityEngine;
using Agora.Core;

namespace Agora.View
{
    public sealed class FightEffects : MonoBehaviour
    {
        enum Shape { Glow, Ring, Disc, Pillar, Beam, Rock, Arc }

        sealed class Piece { public Shape Shape; public GameObject Go; public Transform T; public Material M; public float Time, Life; public Color Col; public Action<Piece, float> Step; }
        struct Later { public float At; public Action Do; }

        /// <summary>Playback speed of the fight. 0 pauses the effects.</summary>
        public float Speed = 1;
        /// <summary>How hard the view should shake now. It dies away by itself.</summary>
        public float Shake { get; private set; }

        Transform root; bool lite; float clock; int limit; Shader shader; Camera cam;
        readonly List<Piece> live = new List<Piece>(); readonly List<Later> later = new List<Later>();
        readonly Dictionary<Shape, Stack<Piece>> spare = new Dictionary<Shape, Stack<Piece>>(); readonly Dictionary<Shape, Mesh> meshes = new Dictionary<Shape, Mesh>();
        readonly List<UnityEngine.Object> made = new List<UnityEngine.Object>();
        Texture2D soft, ring, fade; ParticleSystem sparks, dust;

        static readonly Color Fire = Hex(0xff7a1e), Ember = Hex(0xffb040), Gold = Hex(0xffd36b), Sea = Hex(0x7fdcff), Venom = Hex(0x6aff2a), Wind = Hex(0xdfeaf4),
            Leaf = Hex(0x7fe08a), Blood = Hex(0xff3048), Night = Hex(0x9a6bff), Storm = Hex(0x9fc4ff), Stone = Hex(0x8a7d6c), Bone = Hex(0xe8e0c8), Ice = Hex(0xbfe9ff), Rose = Hex(0xff5a9c), White = Color.white;
        static Color Hex(int h) => new Color((h >> 16 & 255) / 255f, (h >> 8 & 255) / 255f, (h & 255) / 255f);

        // ------------------------------------------------------------ setting up
        public void Build(Transform root, bool lite)
        {
            this.root = root != null ? root : transform; this.lite = lite; limit = lite ? 60 : 160;
            if (shader != null) return;
            shader = Resources.Load<Shader>("AgoraFx/AgoraGlow"); if (shader == null) { Debug.LogError("FightEffects: Resources/AgoraFx/AgoraGlow.shader is missing"); enabled = false; return; }
            soft = Paint(64, 64, (x, y) => { float d = Mathf.Sqrt(x * x + y * y); return Mathf.Pow(Mathf.Clamp01(1 - d), 2); });
            ring = Paint(128, 128, (x, y) => { float d = Mathf.Sqrt(x * x + y * y); return Mathf.Exp(-Mathf.Pow((d - .82f) * 16, 2)) + .22f * Mathf.Exp(-Mathf.Pow((d - .66f) * 7, 2)) * Mathf.Clamp01((1 - d) * 12); });
            fade = Paint(32, 64, (x, y) => Mathf.Pow(Mathf.Clamp01(1 - Mathf.Abs(x)), 1.5f) * Mathf.Clamp01((1 - y) * .5f));
            meshes[Shape.Glow] = Quad(false); meshes[Shape.Ring] = meshes[Shape.Disc] = Quad(true); meshes[Shape.Pillar] = Tube(20, .5f, .5f); meshes[Shape.Rock] = Tube(5, .5f, 0);
            meshes[Shape.Beam] = Cross(); meshes[Shape.Arc] = Crescent(18);
            sparks = Particles("Sparks", 1, .9f, lite ? 160 : 600); dust = Particles("Dust", 10, -.04f, lite ? 60 : 220);
        }
        void OnDestroy() { foreach (var p in live) Destroy(p.M); foreach (var s in spare.Values) foreach (var p in s) Destroy(p.M); foreach (var o in made) if (o != null) Destroy(o); }

        /// <summary>Stop everything at once.</summary>
        public void Clear()
        {
            for (int i = live.Count - 1; i >= 0; i--) Put(live[i]);
            live.Clear(); later.Clear(); Shake = 0; if (sparks != null) { sparks.Clear(); dust.Clear(); }
        }

        Texture2D Paint(int w, int h, Func<float, float, float> f)
        {
            var t = new Texture2D(w, h, TextureFormat.RGBA32, true) { wrapMode = TextureWrapMode.Clamp, hideFlags = HideFlags.DontSave }; var px = new Color32[w * h];
            for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) px[y * w + x] = new Color32(255, 255, 255, (byte)(255 * Mathf.Clamp01(f((x + .5f) / w * 2 - 1, (y + .5f) / h * 2 - 1))));
            t.SetPixels32(px); t.Apply(true, true); made.Add(t); return t;
        }
        Mesh Make(List<Vector3> v, List<Vector2> uv, List<int> tri)
        {
            var m = new Mesh { hideFlags = HideFlags.DontSave }; var white = new List<Color>(); foreach (var _ in v) white.Add(Color.white);
            m.SetVertices(v); m.SetUVs(0, uv); m.SetColors(white); m.SetTriangles(tri, 0); m.RecalculateBounds(); made.Add(m); return m;
        }
        Mesh Quad(bool flat)
        {
            var v = new List<Vector3>(); var uv = new List<Vector2>();
            foreach (var p in new[] { new Vector2(-1, -1), new Vector2(1, -1), new Vector2(1, 1), new Vector2(-1, 1) }) { v.Add(flat ? new Vector3(p.x, 0, p.y) : new Vector3(p.x, p.y, 0)); uv.Add(p * .5f + Vector2.one * .5f); }
            return Make(v, uv, new List<int> { 0, 2, 1, 0, 3, 2 });
        }
        Mesh Tube(int n, float bottom, float top)   // open, one unit tall from the floor
        {
            var v = new List<Vector3>(); var uv = new List<Vector2>(); var t = new List<int>();
            for (int i = 0; i <= n; i++)
            {
                float a = i * Mathf.PI * 2 / n; var d = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
                v.Add(d * bottom); v.Add(d * top + Vector3.up); uv.Add(new Vector2(.5f, 0)); uv.Add(new Vector2(.5f, 1));
                if (i < n) t.AddRange(new[] { 2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3 });
            }
            return Make(v, uv, t);
        }
        Mesh Cross()   // two crossed strips along z, one unit long: a beam from any side
        {
            var v = new List<Vector3>(); var uv = new List<Vector2>(); var t = new List<int>();
            foreach (var w in new[] { Vector3.right, Vector3.up })
            {
                int o = v.Count; v.Add(-w); v.Add(w); v.Add(w + Vector3.forward); v.Add(-w + Vector3.forward);
                uv.Add(new Vector2(0, .5f)); uv.Add(new Vector2(1, .5f)); uv.Add(new Vector2(1, .5f)); uv.Add(new Vector2(0, .5f)); t.AddRange(new[] { o, o + 1, o + 2, o, o + 2, o + 3 });
            }
            return Make(v, uv, t);
        }
        Mesh Crescent(int n)   // a claw's sweep, standing up and facing +z
        {
            var v = new List<Vector3>(); var uv = new List<Vector2>(); var t = new List<int>();
            for (int i = 0; i <= n; i++)
            {
                float k = i / (float)n, a = Mathf.Lerp(-70, 70, k) * Mathf.Deg2Rad, w = .3f * Mathf.Sin(k * Mathf.PI); var d = new Vector3(Mathf.Cos(a), Mathf.Sin(a), 0);
                v.Add(d * (1 - w)); v.Add(d); uv.Add(new Vector2(.5f, .5f)); uv.Add(new Vector2(.5f, .1f));
                if (i < n) t.AddRange(new[] { 2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3 });
            }
            return Make(v, uv, t);
        }
        Material Mat(Texture2D tex, int dst) { var m = new Material(shader) { hideFlags = HideFlags.DontSave }; m.SetTexture("_MainTex", tex); m.SetFloat("_Dst", dst); return m; }
        ParticleSystem Particles(string name, int dst, float gravity, int max)
        {
            var go = new GameObject(name); go.transform.SetParent(root, false); var p = go.AddComponent<ParticleSystem>(); p.Stop();
            var main = p.main; main.loop = false; main.playOnAwake = false; main.maxParticles = max; main.gravityModifier = gravity; main.simulationSpace = ParticleSystemSimulationSpace.World;
            var em = p.emission; em.enabled = false; var sh = p.shape; sh.enabled = false;
            var size = p.sizeOverLifetime; size.enabled = true; size.size = new ParticleSystem.MinMaxCurve(1, dst == 1 ? AnimationCurve.Linear(0, 1, 1, .1f) : AnimationCurve.EaseInOut(0, .4f, 1, 1));
            var g = new Gradient(); g.SetKeys(new[] { new GradientColorKey(Color.white, 0), new GradientColorKey(Color.white, 1) }, new[] { new GradientAlphaKey(1, 0), new GradientAlphaKey(.8f, .4f), new GradientAlphaKey(0, 1) });
            var col = p.colorOverLifetime; col.enabled = true; col.color = g;
            var r = go.GetComponent<ParticleSystemRenderer>(); var m = Mat(soft, dst); made.Add(m); r.sharedMaterial = m; r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; return p;
        }

        // ------------------------------------------------------------ each frame
        void Update()
        {
            float dt = Time.deltaTime * Speed; clock += dt; if (cam == null) cam = Camera.main;
            if (sparks != null) { var a = sparks.main; a.simulationSpeed = Speed; var b = dust.main; b.simulationSpeed = Speed; }
            Shake = Mathf.Max(0, Shake - dt * 1.4f * (.15f + Shake));
            for (int i = 0; i < later.Count; i++) if (later[i].At <= clock) { var act = later[i].Do; later.RemoveAt(i--); act(); }
            for (int i = live.Count - 1; i >= 0; i--)
            {
                var p = live[i]; p.Time += dt;
                if (p.Time >= p.Life) { live.RemoveAt(i); Put(p); continue; }
                Draw(p);
            }
        }
        void Draw(Piece p) { p.Step(p, p.Time / p.Life); if (p.Shape == Shape.Glow && cam != null) p.T.rotation = cam.transform.rotation; }
        void After(float s, Action act) { if (s <= 0) act(); else later.Add(new Later { At = clock + s, Do = act }); }
        void Jolt(float s) { Shake = Mathf.Max(Shake, s); }
        void Put(Piece p) { p.Go.SetActive(false); p.Step = null; if (!spare.TryGetValue(p.Shape, out var s)) spare[p.Shape] = s = new Stack<Piece>(); s.Push(p); }

        Piece Add(Shape shape, Color col, float life, Action<Piece, float> step, bool solid = false)
        {
            if (live.Count >= limit) { var old = live[0]; live.RemoveAt(0); Put(old); }
            Piece p;
            if (spare.TryGetValue(shape, out var s) && s.Count > 0) p = s.Pop();
            else
            {
                var go = new GameObject("fx " + shape); go.transform.SetParent(root, false); go.AddComponent<MeshFilter>().sharedMesh = meshes[shape]; var r = go.AddComponent<MeshRenderer>();
                p = new Piece { Shape = shape, Go = go, T = go.transform, M = Mat(shape == Shape.Ring ? ring : shape == Shape.Pillar || shape == Shape.Beam || shape == Shape.Arc ? fade : shape == Shape.Rock ? Texture2D.whiteTexture : soft, 1) };
                r.sharedMaterial = p.M; r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; r.receiveShadows = false;
            }
            p.M.SetFloat("_Dst", solid ? 10 : 1); p.Time = 0; p.Life = life; p.Col = col; p.Step = step; p.T.rotation = Quaternion.identity; p.Go.SetActive(true); live.Add(p); Draw(p); return p;
        }
        static void Tint(Piece p, float a) { var c = p.Col; c.a = Mathf.Clamp01(a); p.M.SetColor("_Color", c); }
        static float Ease(float t) { t = Mathf.Clamp01(t); return t * t * (3 - 2 * t); }
        static float R(float a, float b) => UnityEngine.Random.Range(a, b);
        static Vector3 Up(Vector3 p, float h) => p + Vector3.up * h;
        static Vector3 Flat(Vector3 d) { d.y = 0; return d.sqrMagnitude < 1e-4f ? Vector3.forward : d.normalized; }

        // ------------------------------------------------------------ the pieces everything is made of
        void Glow(Vector3 at, Color c, float size, float life, float a = 1, float rise = 0) =>
            Add(Shape.Glow, c, life, (p, k) => { p.T.position = at + Vector3.up * rise * k; p.T.localScale = Vector3.one * size * (.5f + .8f * Ease(k * 1.6f)); Tint(p, a * (1 - k)); });
        void Ring(Vector3 at, Color c, float from, float to, float life, float a = 1) =>
            Add(Shape.Ring, c, life, (p, k) => { p.T.position = Up(at, .05f); p.T.localScale = Vector3.one * Mathf.Lerp(from, to, 1 - (1 - k) * (1 - k)); Tint(p, a * (1 - k)); });
        void Pool(Vector3 at, Color c, float r, float life, float a = .6f, bool solid = false) =>
            Add(Shape.Disc, c, life, (p, k) => { p.T.position = Up(at, .03f); p.T.localScale = Vector3.one * r * (.3f + .7f * Ease(k * 5)); Tint(p, a * Mathf.Min(1, (1 - k) * 2.5f)); }, solid);
        void Pillar(Vector3 at, Color c, float r, float h, float life, float a = .7f) =>
            Add(Shape.Pillar, c, life, (p, k) => { p.T.position = at; p.T.localScale = new Vector3(r * 2 * (1 - .3f * k), h * Ease(k * 3), r * 2 * (1 - .3f * k)); Tint(p, a * (1 - k)); });
        void Beam(Vector3 a, Vector3 b, Color c, float w, float life)
        {
            var d = b - a; float L = d.magnitude; if (L < .01f) return; var q = Quaternion.LookRotation(d);
            for (int i = 0; i < 2; i++) { bool core = i == 1; Add(Shape.Beam, core ? White : c, life, (p, k) => { p.T.SetPositionAndRotation(a, q); float s = w * (core ? .35f : 1) * (k < .12f ? k / .12f : 1 - .6f * k); p.T.localScale = new Vector3(s, s, L); Tint(p, 1 - k * k); }); }
        }
        void Lightning(Vector3 a, Vector3 b, Color c, float w = .09f)
        {
            int n = Mathf.Clamp(Mathf.RoundToInt((b - a).magnitude * 2), 3, lite ? 4 : 7); var last = a;
            for (int i = 1; i <= n; i++) { var next = Vector3.Lerp(a, b, i / (float)n) + (i < n ? UnityEngine.Random.insideUnitSphere * .22f : Vector3.zero); Beam(last, next, c, w, .22f); last = next; }
            Glow(b, c, .6f, .25f);
        }
        void Slash(Vector3 at, Vector3 dir, Color c, float size, float roll, float life = .24f)
        {
            var q = Quaternion.LookRotation(Flat(dir)) * Quaternion.Euler(0, 0, roll);
            Add(Shape.Arc, c, life, (p, k) => { p.T.SetPositionAndRotation(at - p.T.right * size * .6f, q * Quaternion.Euler(0, 0, Mathf.Lerp(35, -35, Ease(k)))); p.T.localScale = Vector3.one * size * (.8f + .3f * k); Tint(p, 1 - k * k); });
        }
        void Spark(Vector3 at, Color c, int n, float speed, float life = .55f, float size = .1f, float up = .5f)
        {
            for (int i = lite ? n * 2 / 3 : 0; i < n; i++)
            {
                var d = UnityEngine.Random.onUnitSphere; d.y = Mathf.Abs(d.y) * .7f + up;
                sparks.Emit(new ParticleSystem.EmitParams { position = at, velocity = d * speed * R(.4f, 1), startColor = c, startSize = size * R(.6f, 1.3f), startLifetime = life * R(.6f, 1.1f) }, 1);
            }
        }
        // sparks drawn in to a point: drains, pulls and charges
        void Gather(Vector3 from, float spread, Vector3 to, Color c, int n, float life)
        {
            for (int i = lite ? n * 2 / 3 : 0; i < n; i++)
            {
                var p = from + UnityEngine.Random.insideUnitSphere * spread; float t = life * R(.7f, 1);
                sparks.Emit(new ParticleSystem.EmitParams { position = p, velocity = (to - p) / t + Vector3.up * 4.4f * t, startColor = c, startSize = .11f, startLifetime = t }, 1);
            }
        }
        void Dust(Vector3 at, Color c, int n, float spread, float size = .5f, float life = .8f)
        {
            c.a = .45f;
            for (int i = lite ? n * 2 / 3 : 0; i < n; i++)
            {
                float a = R(0, 6.283f); var d = new Vector3(Mathf.Cos(a), R(.05f, .35f), Mathf.Sin(a));
                dust.Emit(new ParticleSystem.EmitParams { position = Up(at, .12f) + d * .1f, velocity = d * spread * R(.5f, 1), startColor = c, startSize = size * R(.7f, 1.3f), startLifetime = life * R(.7f, 1.2f) }, 1);
            }
        }
        void Burst(Vector3 at, Color c, float s = 1) { Glow(at, White, .35f * s, .18f); Glow(at, c, .8f * s, .34f, .9f); Ring(new Vector3(at.x, 0, at.z) + Vector3.up * Mathf.Max(0, at.y - .7f), c, .3f, 1.1f * s, .5f); Spark(at, c, (int)(12 * s), 2.2f * s); }
        // a ball that flies to its target with a glowing tail, then calls land
        void Bolt(Vector3 a, Vector3 b, Color c, float size, float lob, Action land, float delay = 0)
        {
            float life = Mathf.Min(.42f, .16f + (b - a).magnitude * .06f);
            After(delay, () =>
            {
                Vector3 At(float k) => Vector3.Lerp(a, b, k) + Vector3.up * Mathf.Sin(k * Mathf.PI) * lob;
                Add(Shape.Glow, c, life, (p, k) => { p.T.position = At(k); p.T.localScale = Vector3.one * size * 2.2f; Tint(p, .9f); if (!lite || UnityEngine.Random.value < .4f) sparks.Emit(new ParticleSystem.EmitParams { position = At(k), velocity = UnityEngine.Random.insideUnitSphere * .4f, startColor = c, startSize = size * .9f, startLifetime = .3f }, 1); });
                Add(Shape.Glow, White, life, (p, k) => { p.T.position = At(k); p.T.localScale = Vector3.one * size; Tint(p, 1); });
                Add(Shape.Beam, c, life, (p, k) => { var d = At(k) - At(Mathf.Max(0, k - .25f)); if (d.sqrMagnitude < 1e-5f) { Tint(p, 0); return; } p.T.SetPositionAndRotation(At(k) - d, Quaternion.LookRotation(d)); p.T.localScale = new Vector3(size * .7f, size * .7f, d.magnitude); Tint(p, .7f); });
                if (land != null) After(life, land);
            });
        }
        void Rock(Vector3 at, float h, float r, Color c, float delay, float life = 1.1f)
        {
            var q = Quaternion.Euler(R(-14, 14), R(0, 360), R(-14, 14));
            After(delay, () => { Add(Shape.Rock, c, life, (p, k) => { float up = k < .1f ? Ease(k / .1f) * 1.1f : k < .75f ? 1.05f : 1.05f * (1 - Ease((k - .75f) * 4)); p.T.SetPositionAndRotation(at, q); p.T.localScale = new Vector3(r, Mathf.Max(.001f, h * up), r); Tint(p, 1); }, true); Dust(at, Stone, 2, .5f, .35f); });
        }
        void FireRing(Vector3 at, float r, int n)
        {
            Pool(at, Fire, r, .9f, .7f); Ring(at, Fire, .2f, r * 1.15f, .5f);
            for (int i = 0; i < n; i++) { float a = i * 6.283f / n + R(0, .3f); var d = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)); sparks.Emit(new ParticleSystem.EmitParams { position = Up(at, .15f), velocity = d * r * 2.4f + Vector3.up * R(1, 2.4f), startColor = Color.Lerp(Fire, Ember, R(0, 1)), startSize = R(.2f, .42f), startLifetime = R(.35f, .6f) }, 1); }
        }
        void Flames(Vector3 at, float life) { for (int i = 0; i < (lite ? 3 : 8); i++) After(i * life / 8, () => { for (int j = 0; j < 2; j++) sparks.Emit(new ParticleSystem.EmitParams { position = at + new Vector3(R(-.25f, .25f), .15f, R(-.25f, .25f)), velocity = Vector3.up * R(1.8f, 3), startColor = Color.Lerp(Fire, Ember, R(0, 1)), startSize = R(.18f, .34f), startLifetime = .4f }, 1); }); }
        void Gust(Vector3 a, Vector3 b, Color c, float size, int rings)
        {
            var q = Quaternion.LookRotation(b - a == Vector3.zero ? Vector3.forward : b - a) * Quaternion.Euler(90, 0, 0);
            for (int i = 0; i < rings; i++) After(i * .07f, () => Add(Shape.Ring, c, .42f, (p, k) => { p.T.SetPositionAndRotation(Vector3.Lerp(a, b, k), q); p.T.localScale = Vector3.one * size * (.5f + k); Tint(p, .9f * (1 - k * k)); }));
        }
        void Spiral(Vector3 at, Color c, float r, float h, int n, float life)
        {
            for (int i = 0; i < n; i++) { int j = i; After(j * life / n * .6f, () => { float a = j * .7f; var d = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)); sparks.Emit(new ParticleSystem.EmitParams { position = at + d * r + Vector3.up * h * j / n, velocity = new Vector3(-d.z, 0, d.x) * 2.2f + Vector3.up * 1.6f, startColor = c, startSize = .14f, startLifetime = life * .6f }, 1); }); }
        }

        // ------------------------------------------------------------ every event
        public void Play(BattleEvent e, Vector3 from, Vector3 to, Champion source, int star)
        {
            if (e == null || shader == null) return;
            float s = .85f + .15f * Mathf.Max(1, star); var chest = Up(to, .6f); var dir = to - from;
            switch (e.T)
            {
                case "sortie": if (e.How == "ground" || e.How == "hopper") Dust(from, Stone, 4, .7f, .4f); else Spark(Up(from, .3f), Wind, 4, 1, .4f, .07f); break;
                case "home": if (source == null || source.Move == "ground" || source.Move == "hopper") Dust(to, Stone, 3, .5f, .35f); break;
                case "atk": Attack(e.How == "ranged", from, to, source, s); break;
                case "cast": Cast(from, to, source, s); break;
                case "dmg":
                    if (e.How == "poison") { Spark(chest, Venom, 3, .5f, .6f, .1f, 1); break; }
                    if (e.How == "light") { Glow(chest, Storm, .5f, .25f); break; }
                    if (e.How == "splash") { Glow(chest, Ember, .4f, .2f, .7f); break; }
                    if (e.N >= 120) { Glow(chest, White, .45f, .14f); Jolt(Mathf.Min(.25f, (float)e.N / 2000)); }
                    break;
                case "crit": Glow(chest, Gold, .7f, .25f); Slash(chest, Vector3.forward, Gold, .55f, 45); Slash(chest, Vector3.forward, Gold, .55f, -45); Spark(chest, Gold, 8, 2.6f, .4f); break;
                case "heal": if (e.N >= 12) { Ring(to, Leaf, .6f, .3f, .5f, .6f); Spark(Up(to, .2f), Leaf, 5, .9f, .8f, .1f, 1.8f); } break;
                case "shield": Dome(to, Gold, .75f, .8f); break;
                case "block": Dome(to, Ice, .6f, .3f); Spark(chest, Ice, 5, 1.6f, .3f); break;
                case "dodge": case "miss": Gust(Up(to, .4f), Up(to, .9f), Wind, .35f, 1); break;
                case "stun": Stars(Up(to, 1.25f), Mathf.Clamp((float)e.N, .4f, 3)); break;
                case "rise": Pillar(to, Gold, .55f, 2.6f, 1.1f); Ring(to, Gold, .2f, 1.3f, .8f); Spark(to, Gold, 20, 1.6f, 1, .12f, 2); break;
                case "die": Dust(to, Night, 8, .6f, .6f, 1.1f); Glow(chest, Bone, .7f, .9f, .6f, 1.2f); Spark(chest, Bone, 8, .7f, 1, .08f, 1.6f); break;
                case "spawn": Pool(to, Night, .8f, .9f); Pillar(to, Night, .45f, 1.6f, .6f); Dust(to, Night, 5, .6f); break;
                case "sky": case "zap": Lightning(Up(to, 5) + Vector3.right * .4f, chest, Storm, .16f); Ring(to, Storm, .2f, 1, .4f); Spark(chest, Storm, 10, 2.4f, .4f); Jolt(.1f); break;
                case "grab": Tether(from, to, Sea); break;
                case "stomp": Ring(to, Ember, .4f, 2.6f + .3f * (float)e.N, .6f); FireRing(to, 1.2f + .25f * (float)e.N, lite ? 8 : 18); Dust(to, Stone, 8, 1.6f, .7f); Jolt(.28f); break; // Fafnir's hoard fire, step by step
                case "devour": Gather(chest, .8f, chest, Blood, 20, .35f); Glow(chest, Blood, 1, .4f); Pool(to, Hex(0x1a0510), .8f, .9f, .8f, true); Jolt(.2f); break;
            }
        }
        void Dome(Vector3 at, Color c, float r, float life)
        {
            Add(Shape.Glow, c, life, (p, k) => { p.T.position = Up(at, .6f); p.T.localScale = Vector3.one * r * 1.5f * (k < .15f ? .7f + 2 * k : 1); Tint(p, .4f * (1 - k)); });
            Add(Shape.Pillar, c, life, (p, k) => { p.T.position = at; p.T.localScale = new Vector3(r * 2, 1.4f, r * 2); Tint(p, .45f * (1 - k)); }); Ring(at, c, r * .9f, r * 1.15f, life);
        }
        void Stars(Vector3 at, float life) { for (int i = 0; i < 3; i++) { float o = i * 2.094f; Add(Shape.Glow, Gold, life, (p, k) => { float a = o + k * life * 6; p.T.position = at + new Vector3(Mathf.Cos(a) * .3f, .04f * Mathf.Sin(a * 2), Mathf.Sin(a) * .3f); p.T.localScale = Vector3.one * .13f; Tint(p, Mathf.Min(1, (1 - k) * 6)); }); } }
        void Tether(Vector3 a, Vector3 b, Color c) { Beam(Up(a, .6f), Up(b, .4f), c, .13f, .45f); Gather(Up(b, .5f), .5f, Up(a, .6f), c, 12, .4f); Ring(b, c, .9f, .2f, .45f); }

        void Attack(bool ranged, Vector3 from, Vector3 to, Champion c, float s)
        {
            var a = Up(from, .85f * s); var b = Up(to, .55f); var id = c?.Id ?? "";
            if (!ranged) { Slash(b, to - from, c != null ? Own(c) : White, .55f * s, R(-40, 40)); Spark(b, White, 4, 1.6f, .25f, .07f); return; }
            switch (id)
            {
                case "ifrit": Bolt(a, b, Fire, .2f * s, .35f, () => { Burst(b, Fire, .6f); FireRing(to, .5f, 6); Jolt(.08f); }); return;
                case "pazuzu": Gust(a, b, Wind, .35f * s, 2); After(.35f, () => Burst(b, Wind, .4f)); return;
                case "apep": Bolt(a, b, Venom, .13f * s, 0, () => { Burst(b, Venom, .4f); Pool(to, Venom, .4f, 1.2f, .4f); }, .3f); return;
                case "tiamat": Bolt(a, b, Sea, .2f * s, 0, () => { Burst(b, Sea, .7f); Spark(b, Ice, 10, 2, .6f, .08f, 1.2f); }, .4f); return;
            }
            var col = c != null ? Own(c) : White; Bolt(a, b, col, .11f * s, .12f, () => { Glow(b, col, .4f, .2f); Spark(b, col, 5, 1.6f, .3f, .08f); });
        }

        /// <summary>The colour of a creature's power: its own for the signature ones, else its power type's.</summary>
        public static Color Own(Champion c)
        {
            switch (c.Id)
            {
                case "ifrit": case "chimera": case "zahhak": case "fafnir": case "firebird": case "fenghuang": return Fire;
                case "huma": return Hex(0xb060ff); case "simurgh": return Hex(0x30ffd0); case "roc": return Ember; case "garuda": return Ember;
                case "pazuzu": return Hex(0x9fdc5a); case "apep": return Venom; case "tiamat": case "kraken": case "marid": return Sea; case "bahamut": return Hex(0xff3d8a); case "karkadann": return Bone;
            }
            switch (c.Ability?.Type)
            {
                case "breath": case "cleave": case "rage": return Fire; case "heal": case "roots": return Leaf; case "shield": case "taunt": case "haste": return Gold; case "pull": case "row": return Sea;
                case "drain": case "devour": case "frenzy": return Blood; case "chain": case "storm": return Storm; case "silence": case "scream": case "clone": case "blink": return Night;
                case "cloud": case "hydra": return Venom; case "gaze": case "stomp": case "stampede": case "charge": return Stone; case "web": case "blind": return Bone; default: return Ember;
            }
        }

        // ------------------------------------------------------------ powers
        void Cast(Vector3 from, Vector3 to, Champion c, float s)
        {
            if (c?.Ability == null) { Burst(Up(from, .6f), White); return; }
            var col = Own(c); var chest = Up(from, .7f * s); var hit = Up(to, .55f); var dir = Flat(to - from); float r = Mathf.Max(1, (float)c.Ability.Radius);
            if (Signature(c.Id, from, to, chest, hit, dir, col, s)) return;

            // every power begins alike: light gathers at the chest, then breaks
            Gather(chest, .9f, chest, col, 10, .28f); Glow(chest, col, .45f * s, .34f); Pillar(from, col, .42f * s, 1.5f * s, .65f, .5f); After(.28f, () => Jolt(.1f));
            const float lag = .3f;
            switch (c.Ability.Type)
            {
                case "strike": Bolt(chest, hit, col, .18f * s, .5f, () => { Burst(hit, col); Dust(to, Stone, 5, .9f); Jolt(.16f); }, lag); break;
                case "charge": case "stampede":
                    for (int i = 0; i < 6; i++) { float k = i / 5f; After(lag * .5f + k * .22f, () => Dust(Vector3.Lerp(from, to, k), Stone, 3, .7f, .6f)); }
                    After(lag + .1f, () => { Burst(hit, col, 1.2f); Ring(to, Bone, .3f, r * 1.3f, .5f); Jolt(.22f); }); break;
                case "leap": Dust(from, Stone, 5, .8f); Gust(chest, Up(to, 1.6f), Wind, .4f, 2); After(lag, () => { Ring(to, col, .3f, 1.5f, .5f); Dust(to, Stone, 8, 1.3f, .6f); Burst(hit, col); Jolt(.2f); }); break;
                case "multi": case "frenzy": { int n = c.Ability.Type == "multi" ? Mathf.Clamp(c.Ability.N, 3, 6) : 4; for (int i = 0; i < n; i++) { float roll = i * 137; After(lag * .6f + i * .08f, () => { Slash(hit + UnityEngine.Random.insideUnitSphere * .15f, dir, col, .75f * s, roll); Spark(hit, col, 4, 2, .3f); }); } break; }
                case "hydra": for (int i = -1; i <= 1; i++) { var side = Vector3.Cross(Vector3.up, dir) * i * .55f; Bolt(chest + side * .4f, hit + side, col, .14f * s, .25f + .2f * Mathf.Abs(i), () => { Burst(hit + side, col, .6f); Pool(to + side, col, .5f, 1.3f, .4f); }, lag + (i + 1) * .07f); } break;
                case "cleave": After(lag, () => { for (int i = -1; i <= 1; i++) Slash(Up(from, .5f) + dir * .8f, Quaternion.Euler(0, i * 40, 0) * dir, col, 1.1f * s, 90, .32f); if (col == Fire) FireRing(to, r * .8f, 10); Spark(hit, col, 14, 2.6f); Jolt(.15f); }); break;
                case "shield": Dome(from, col, .9f, 1.1f); Ring(from, col, .3f, r * 1.2f, .7f); break;
                case "drain": After(lag, () => { Beam(hit, chest, col, .1f, .6f); Gather(hit, .4f, chest, col, 22, .55f); After(.5f, () => Glow(chest, Leaf, .6f, .4f)); }); break;
                case "breath": for (int i = 0; i < (lite ? 4 : 9); i++) After(lag + i * .05f, () => { for (int j = 0; j < 3; j++) sparks.Emit(new ParticleSystem.EmitParams { position = chest + dir * .4f, velocity = Quaternion.Euler(0, R(-22, 22), 0) * dir * R(4, 6.5f) + Vector3.up * R(0, 1.4f), startColor = Color.Lerp(col, Ember, R(0, 1)), startSize = R(.3f, .6f), startLifetime = .5f }, 1); }); After(lag + .25f, () => { FireRing(to, r, 12); Flames(to, 1.2f); Jolt(.22f); }); break;
                case "pull": After(lag * .6f, () => Tether(from, to, col)); Pool(to, col, .9f, .8f); break;
                case "haste": Ring(from, col, .2f, r * 1.6f, .6f); Spiral(from, col, .45f, 1.3f, lite ? 10 : 24, .8f); break;
                case "rage": Pillar(from, col, .6f, 2, .7f); Flames(from, 1.4f); Ring(from, Blood, .2f, 1.4f, .5f); Jolt(.14f); break;
                case "scream": for (int i = 0; i < 3; i++) After(lag * .5f + i * .12f, () => Ring(from, col, .3f, r * 1.8f + .6f, .6f, .9f)); Gust(chest, hit, col, .5f, 3); Jolt(.16f); break;
                case "stomp": After(lag, () => { Ring(from, col, .3f, r * 1.5f, .55f); Dust(from, Stone, 14, 1.8f, .7f); for (int i = 0; i < (lite ? 4 : 8); i++) { float a = i * .785f + R(0, .4f); Rock(from + new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)) * r * .8f, R(.25f, .5f), .22f, Stone, i * .015f, .8f); } Jolt(.3f); }); break;
                case "taunt": Ring(from, Blood, r * 1.6f, .4f, .6f); Dome(from, col, .8f, .8f); Glow(Up(from, 1.5f), Blood, .5f, .6f); break;
                case "heal": Ring(from, col, .3f, 2.2f, .8f); After(lag * .5f, () => { Pillar(to, col, .5f, 1.8f, .9f, .5f); Spiral(to, col, .4f, 1.3f, lite ? 8 : 18, .9f); Glow(hit, col, .7f, .6f); }); break;
                case "silence": Bolt(chest, hit, col, .15f * s, .3f, () => { Ring(to, col, 1.2f, .3f, .6f); Dome(to, col, .6f, .9f); Spark(hit, col, 10, 1, .7f); }, lag); break;
                case "row": for (int i = 0; i < 7; i++) { var p = from + dir * (i + .6f); After(lag + i * .06f, () => { Ring(p, col, .2f, .9f, .5f); Pillar(p, col, .4f, 1.3f, .5f, .6f); Spark(Up(p, .2f), Ice, 6, 2, .5f, .1f, 1.2f); }); } Jolt(.18f); break;
                case "roots": After(lag, () => { for (int i = 0; i < 7; i++) { float a = i * .9f; Rock(to + new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)) * .4f, R(.6f, 1), .12f, Hex(0x4a3a22), i * .03f, 1.5f); } Pool(to, col, .9f, 1.4f, .45f); }); break;
                case "storm": Pool(to, Night, r * 1.2f, 1.2f, .5f); for (int i = 0; i < (lite ? 3 : 6); i++) After(lag + i * .09f, () => { var p = to + new Vector3(R(-r, r), 0, R(-r, r)) * .7f; Lightning(Up(p, 4.5f), Up(p, .1f), col, .12f); Ring(p, col, .1f, .7f, .35f); }); After(lag, () => Jolt(.22f)); break;
                case "devour": After(lag, () => { Slash(Up(to, .9f), dir, Blood, .8f * s, 0, .3f); Slash(Up(to, .3f), dir, Blood, .8f * s, 180, .3f); Gather(hit, .5f, chest, Blood, 12, .35f); Jolt(.18f); }); break;
                case "blind": Bolt(chest, hit, col, .16f * s, .35f, () => { Dust(Up(to, .5f), Hex(0xb9a27c), 12, .6f, .7f, 1.4f); Glow(hit, White, .9f, .3f); }, lag); break;
                case "web": Bolt(chest, hit, White, .12f * s, .4f, () => { Ring(to, White, .3f, .8f, 1.6f, .7f); Ring(to, White, .2f, .5f, 1.6f, .7f); for (int i = 0; i < 6; i++) { float a = i * 1.047f; Beam(Up(to, .9f), to + new Vector3(Mathf.Cos(a), .02f, Mathf.Sin(a)) * .75f, White, .025f, 1.5f); } }, lag); break;
                case "cloud": After(lag, () => { Dust(Up(to, .2f), col, 16, r * .9f, .9f, 1.8f); Pool(to, col, r * 1.1f, 2, .4f); }); break;
                case "blink": Gather(chest, .7f, chest, Night, 16, .25f); Dust(from, Night, 5, .5f); After(lag, () => { Burst(hit, Night, .9f); Slash(hit, dir, col, .8f * s, 30); }); break;
                case "chain": After(lag, () => { Lightning(chest, hit, col, .14f); Burst(hit, col, .8f); Jolt(.14f); }); break;
                case "clone": Pool(from, col, 1, 1); Spiral(from, col, .5f, 1.4f, lite ? 8 : 18, .7f); break;
                case "gaze": After(lag, () => { Beam(Up(from, 1.1f * s), hit, Venom, .12f, .5f); Dust(to, Stone, 10, .5f, .6f, 1.2f); Ring(to, Stone, .9f, .3f, .7f); }); break;
                default: After(lag, () => Burst(hit, col)); break;
            }
        }

        // the creatures whose power has a look of its own
        bool Signature(string id, Vector3 from, Vector3 to, Vector3 chest, Vector3 hit, Vector3 dir, Color col, float s)
        {
            switch (id)
            {
                case "ifrit": // a great fireball swells over his head, then falls on the foe
                {
                    var top = Up(from, 1.75f * s); Gather(top, 1, top, Ember, 22, .55f); Add(Shape.Glow, Fire, .6f, (p, k) => { p.T.position = top; p.T.localScale = Vector3.one * (.2f + .9f * Ease(k)); Tint(p, 1); });
                    Bolt(top, hit, Fire, .42f * s, .25f, () => { Burst(hit, Ember, 1.6f); FireRing(to, 1.3f, lite ? 10 : 26); Flames(to, 3); Jolt(.4f); }, .58f); return true;
                }
                case "whitediv": // rock spikes run along the ground to the foe
                {
                    float L = Vector3.Distance(from, to); int n = Mathf.Clamp(Mathf.RoundToInt(L / .42f), 3, 8); var side = Vector3.Cross(Vector3.up, dir); Gather(chest, .6f, chest, Bone, 8, .25f);
                    for (int i = 0; i < n; i++) { float k = (i + 1f) / n; Rock(from + dir * (.35f + (L - .35f) * k) + side * (i % 2 == 0 ? .1f : -.1f), .35f + .5f * k, .22f + .14f * k, i % 2 == 0 ? Hex(0x6b6258) : Hex(0x7a6e62), .3f + i * .055f, 1.2f); }
                    After(.35f + n * .055f, () => { Burst(Up(to, .3f), Stone, .9f); Dust(to, Stone, 10, 1.2f, .7f); Jolt(.3f); }); return true;
                }
                case "pazuzu": // West Wind: a great sickly gust, and a swirl about the foe
                    Gust(chest, hit, col, .65f * s, lite ? 2 : 5); Gather(chest, 1.2f, chest, col, 12, .25f);
                    After(.4f, () => { Spiral(to, col, .5f, 1.6f, lite ? 12 : 30, 1); Dust(to, Hex(0xb9a27c), 12, 1.1f, .8f, 1.5f); Burst(hit, col, .9f); Jolt(.16f); }); return true;
                case "apep": // venom, and a pool that stays
                    for (int i = 0; i < 3; i++) Bolt(chest, hit + UnityEngine.Random.insideUnitSphere * .2f, Venom, .16f * s, .1f, null, .3f + i * .09f);
                    After(.7f, () => { Burst(hit, Venom); Pool(to, Venom, 1.5f, 2.4f, .55f); Dust(to, Venom, 8, .9f, .7f, 1.4f); Jolt(.2f); }); return true;
                case "bahamut": // the ruby's lance, then the bull lands
                {
                    var ruby = Up(from, 1.7f * s); Gather(ruby, .8f, ruby, col, 16, .5f); Glow(ruby, col, .6f, .6f);
                    After(.62f, () => { Beam(ruby, Up(to, .45f), col, .2f * s, .42f); Burst(Up(to, .45f), col, 1.1f); Jolt(.18f); });
                    After(1.25f, () => { Ring(from, Gold, .4f, 2.6f, .7f); Spark(Up(from, .2f), Gold, 22, 3); Dust(from, Stone, 10, 1.6f, .7f); Jolt(.42f); }); return true;
                }
                case "tiamat": // a torrent, and the sea bursts up around the foe
                {
                    var mouth = Up(from, 1.2f * s) + dir * .3f; Gather(mouth, .7f, mouth, Sea, 18, .6f); for (int i = 0; i < 3; i++) Bolt(mouth, hit, Sea, .3f * s - i * .05f, 0, null, .7f + i * .08f);
                    After(1.1f, () => { Pillar(to, Sea, .8f, 2.8f, 1); Ring(to, Ice, .4f, 2.4f, .8f); Pool(to, Sea, 2, 1.6f, .5f); Spark(Up(to, .3f), Ice, 34, 3.6f, 1, .12f, 1.4f); Jolt(.35f); }); return true;
                }
                case "kraken": // the sea opens under its prey
                    Pool(to, Hex(0x0c2c48), 1.4f, 1.6f, .8f, true); After(.25f, () => { for (int i = 0; i < 5; i++) { float a = i * 1.257f; Rock(to + new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)) * .65f, R(1, 1.5f), .24f, Hex(0x5b3a66), i * .05f, 1.4f); } Ring(to, Sea, .3f, 1.9f, .7f); Spark(Up(to, .2f), Ice, 24, 3, .9f, .1f, 1.3f); Jolt(.25f); }); After(.5f, () => Tether(from, to, Sea)); return true;
                case "roc": case "huma": case "simurgh": // sky fire: light from the eyes, and a plume where it falls
                    Gather(Up(from, 1.2f * s), .6f, Up(from, 1.2f * s), col, 12, .28f);
                    After(.3f, () => { var side = Vector3.Cross(Vector3.up, dir) * .07f; Beam(Up(from, 1.2f * s) + side, hit, col, .07f, .5f); Beam(Up(from, 1.2f * s) - side, hit, col, .07f, .5f); Pillar(to, col, .5f, 2.2f, .8f); Spiral(to, col, .45f, 1.6f, lite ? 8 : 20, .8f); Burst(hit, col, 1.1f); Jolt(.18f); }); return true;
                case "fafnir": // the rest of the hoard fire arrives with his stomp events
                    Pool(from, Gold, 1.6f, 2.4f, .5f); Spiral(from, Ember, .8f, 1.8f, lite ? 12 : 30, 1.4f); Flames(from, 2); return true;
            }
            return false;
        }
    }
}
