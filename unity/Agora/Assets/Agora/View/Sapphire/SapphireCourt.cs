// The living half of the Sapphire court: water, fire, sky, mist, light, and the Nocturne dressing that
// every match wears by default on the web. The stonework itself is Models/Arenas/sapphire.glb.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Agora.View
{
    public enum CourtEvent { None, Combat, Win, Loss, Draw }

    [DisallowMultipleComponent]
    public sealed class SapphireCourt : MonoBehaviour
    {
        [Tooltip("The gilt, vines, eclipse gate and moonlit stone. Off gives the plain Sapphire Night.")] public bool Nocturne = true;
        [Tooltip("Swap the GLB's stone materials for the court's own. Turn off to keep glTFast's.")] public bool DressStone = true;
        [Tooltip("Tonemapping, exposure and a light bloom. Turn off if the scene has its own grade.")] public bool AddGrade = true;
        [Tooltip("Set the scene's fog and ambient light, so champions sit in the same air.")] public bool SetSceneLight = true;
        [Tooltip("Height of the inlaid dial. It should sit just above the tile tops.")] public float DialHeight = .043f;
        public bool Paused;
        public Light Moon { get; private set; }
        public Renderer Dial { get; private set; }
        public float Clock { get; private set; }
        public bool Built => root;

        struct Finish { public int Colour, Glow, Family; public float GlowPower, Rough, Metal, Bump, Map; public Finish(int c, float rough, float metal, int family = 0, float bump = 0, int glow = 0, float power = 0, float map = 0) { Colour = c; Rough = rough; Metal = metal; Family = family; Bump = bump; Glow = glow; GlowPower = power; Map = map; } }
        // Colours and surfaces from sapphire-materials.js, then the Nocturne alloys from nocturne-court.js.
        static readonly Dictionary<string, Finish> Finishes = new Dictionary<string, Finish>
        {
            ["stone"] = new Finish(0xa9aebb, .84f, .03f, 1, .03f), ["stoneShade"] = new Finish(0x55647c, .84f, .03f, 1, .035f), ["stonePale"] = new Finish(0xc3bdb4, .75f, .03f, 1, .025f),
            ["stoneDark"] = new Finish(0x2c3a50, .73f, .03f, 1, .02f), ["carvedStone"] = new Finish(0xaea390, .85f, .03f, 1, .045f), ["weatheredStone"] = new Finish(0x7c8795, .94f, .015f, 1, .04f),
            ["wetRock"] = new Finish(0x3d515b, .31f, .10f, 1, .04f), ["basalt"] = new Finish(0x1d2636, .58f, .08f, 1, .023f), ["citadel"] = new Finish(0x8990a9, .87f, .03f, 1, .02f), ["citadelShade"] = new Finish(0x50597c, .92f, .03f, 1, .02f),
            ["riverbank"] = new Finish(0xcfcac2, 1, 0, 1, .065f), ["mountain"] = new Finish(0x9facd0, 1, 0, 3, .09f), ["daisStone"] = new Finish(0x39486b, .8f, .03f, 1, .02f),
            ["lapis"] = new Finish(0x2f4385, .36f, .14f, 2, .012f), ["silver"] = new Finish(0xb9b8b4, .39f, .44f, 2, .006f), ["tarnish"] = new Finish(0x6d6878, .67f, .29f, 2, .012f), ["bronze"] = new Finish(0xac845f, .49f, .39f, 2, .009f),
            ["recess"] = new Finish(0x181d31, .95f, .03f), ["moss"] = new Finish(0x4f5f50, 1, 0), ["reed"] = new Finish(0x768b79, 1, 0), ["cypress"] = new Finish(0x263f53, 1, 0), ["leaf"] = new Finish(0x4a6277, 1, 0),
            ["lavender"] = new Finish(0xc0b2e2, 1, 0), ["violet"] = new Finish(0x8f83bf, 1, 0), ["gem"] = new Finish(0x658ed1, .35f, .34f, 0, 0, 0x243456, .18f), ["opal"] = new Finish(0xc7ddd4, .24f, .23f, 0, 0, 0x77cfff, .35f),
            ["windowGlow"] = new Finish(0xc6a37c, 1, 0, 0, 0, 0xdd8d4b, 1.6f), ["moon"] = new Finish(0xf3ead8, 1, 0, 4), ["guardian"] = new Finish(0xb9b8b4, .39f, .34f, 2, .006f, 0x272d46, 1),
            ["gilt"] = new Finish(0xeac089, .38f, .57f, 0, .006f, 0x361d08, 1), ["argent"] = new Finish(0xb3cbea, .36f, .55f, 0, .006f, 0x101a31, 1), ["enamel"] = new Finish(0x173066, .24f, .42f, 0, .006f, 0x030920, 1),
            ["onyx"] = new Finish(0x17142a, .47f, .29f, 0, .006f, 0x030516, 1), ["jewel"] = new Finish(0x419aff, .18f, .42f, 0, 0, 0x1460e8, 1.4f), ["crystal"] = new Finish(0x87daff, .22f, .32f, 0, 0, 0x226dcf, 1.4f),
            ["garden"] = new Finish(0xffffff, .88f, .025f, 5, 0, 0x010212, 1), ["ashlar"] = new Finish(0x7a808e, .68f, .16f, 0, .021f, 0x040818, 1, 1), ["lamp"] = new Finish(0xffc06c, .5f, .06f, 0, 0, 0xe7701b, 2.2f),
            ["moonGlobe"] = new Finish(0xbeeaff, .22f, .12f, 0, 0, 0x589bff, 1.3f), ["fir"] = new Finish(0xffffff, 1, 0),
        };

        readonly List<UnityEngine.Object> owned = new List<UnityEngine.Object>(); readonly Dictionary<string, Material> materials = new Dictionary<string, Material>();
        readonly List<(Renderer renderer, Material[] original)> dressed = new List<(Renderer, Material[])>(); readonly List<(Transform ring, CourtOrbit orbit)> rings = new List<(Transform, CourtOrbit)>();
        readonly List<(Light light, int brazier)> fires = new List<(Light, int)>(); readonly Vector4[] fire = new Vector4[6], flame = new Vector4[6];
        Transform root; Light key, back; CourtRavens ravens; CourtDrift drift; MeshRenderer ravenRenderer; CourtEvent echo; float echoAt = -100, phase = .18f, phaseGoal = .18f; bool lite;
        AmbientMode oldMode; Color oldSky, oldEquator, oldGround, oldFogColour; bool oldFog, sceneLit; FogMode oldFogMode; float oldFogNear, oldFogFar; Light oldSun;

        static readonly int IdTime = Shader.PropertyToID("_CourtTime"), IdCover = Shader.PropertyToID("_CourtCover"), IdPhase = Shader.PropertyToID("_CourtPhase"), IdEcho = Shader.PropertyToID("_CourtEcho"),
            IdFires = Shader.PropertyToID("_CourtFires"), IdFlame = Shader.PropertyToID("_CourtFlame"), IdToWeb = Shader.PropertyToID("_CourtToWeb"), IdNight = Shader.PropertyToID("_CourtNight");

        /// <summary>Add the living court under a parent. If sapphire.glb is already under it, its stone is dressed to match.</summary>
        public void Build(Transform parent, bool lite)
        {
            Dispose(); this.lite = lite; if (!parent) parent = transform;
            root = new GameObject("Sapphire court (living)") { hideFlags = HideFlags.DontSave }.transform; root.SetParent(parent, false);
            var b = new CourtBuilder(lite, Nocturne); b.BuildEffects(Nocturne);
            Textures(); SetGlobals();

            Piece("Water", b.Water, Make("CourtWater"), true);
            Piece("Wakes", b.Wakes, Air(0, 1, false, 1)); Piece("Flames", b.Flames, Air(1, 2.2f, false, 5), true); Piece("Clouds", b.Clouds, Air(2, 1, false, -60)); Piece("Climbing mist", b.Mist, Air(3, 1, false, 3));
            Piece("Motes", b.Motes, Air(6, 1.6f, true, 8), true);
            var halo = new CourtGeo(); for (int k = 0; k < 4; k++) halo.Vert(new Vector3(-3.05f, 14.2f, -32.5f), Vector3.up, new Vector4((k & 1) * 2 - 1, (k >> 1) * 2 - 1)); halo.Tri(0, 1, 2); halo.Tri(1, 3, 2);
            Piece("Moon halo", halo, Air(7, 1, true, -70));
            var sky = Make("CourtSky"); if (Nocturne) sky.SetTexture("_Peaks", Resources.Load<Texture2D>("AgoraSapphire/nocturne-peaks")); Piece("Sky", CourtGeo.Sphere(59, 48, 28), sky);
            if (Nocturne) Dress(b);
            if (DressStone) DressModel(parent);
            Lights(); if (AddGrade) Grade(); if (SetSceneLight) SceneLight();
            Tick(0);
        }

        void Dress(CourtBuilder b)
        {
            foreach (var p in b.Night.Baked) Piece("Nocturne " + p.Key, p.Value, Stone(p.Key, true), false, p.Key != "garden" || !lite);
            Piece("Halos", b.Halos, Air(5, .6f, true, 7), true); Piece("Ravine mist", b.Ravine, Air(4, 1, false, 2));
            Plant("Wisteria", b.Vines, 0, "nocturne-wisteria"); Plant("Spruce boughs", b.Boughs, 1, "nocturne-fir"); Plant("Standards", b.Silk, 2, null);
            Panel("Eclipse", CourtGeo.Plane(4.34, 4.51, 1, 1).Move(0, 2.985, -7.66), 0, 4.34f, 4.51f);
            Panel("Star pool", CourtGeo.Ground(9.35, 5.24, 1, 1).Move(0, -.215, 8.21), 1, 9.35f, 5.24f);
            var fall = CourtGeo.Plane(1.68, 1, 1, 16);
            for (int i = 0; i < fall.P.Count; i++) { Vector3 p = fall.P[i]; float t = .5f - p.y; fall.P[i] = new Vector3(p.x, -.214f - 1.38f * t * t, 10.595f + 1.29f * t); }
            Panel("Lower falls", fall, 2, 1.68f, 1);
            Dial = Piece("Floor dial", CourtGeo.Ground(7, 8.5, 1, 1).Move(0, DialHeight, 0), Make("CourtDial"));
            // Three turning rings round each moon globe share two small meshes.
            Mesh hoop = Own(CourtGeo.Torus(1, .041, 5, lite ? 32 : 56).ToMesh("Court hoop")), star = Own(CourtGeo.Icosahedron(0).ToMesh("Court star"));
            foreach (var o in b.Orbits)
            {
                Transform ring = Child("Armillary ring", hoop, Stone(o.Band == 1 ? "argent" : "gilt", true)).transform; ring.localPosition = new Vector3((float)o.Centre.x, (float)o.Centre.y, (float)-o.Centre.z); ring.localScale = Vector3.one * (float)o.Radius;
                Transform s = Child("Star", star, Stone(o.Band == 2 ? "crystal" : "gilt", true)).transform; s.SetParent(ring, false); s.localPosition = Vector3.right; s.localScale = Vector3.one * (float)(.048 / o.Radius); rings.Add((ring, o));
            }
            ravens = new CourtRavens(lite); Own(ravens.Mesh); var m = Stone("raven", true, new Finish(0xffffff, 1, 0)); m.SetFloat("_Cull", 0); ravenRenderer = Child("Ravens", ravens.Mesh, m); ravenRenderer.shadowCastingMode = ShadowCastingMode.Off;
            drift = new CourtDrift(b.Routes, lite); Own(drift.Mesh); Child("Leaves and far birds", drift.Mesh, m).shadowCastingMode = ShadowCastingMode.Off;
        }

        // ---- making things -------------------------------------------------------------------------
        T Own<T>(T o) where T : UnityEngine.Object { owned.Add(o); return o; }
        Material Make(string shader)
        {
            Shader s = Resources.Load<Shader>("AgoraSapphire/" + shader); if (!s) { Debug.LogError("Sapphire court: shader " + shader + " is missing from Resources/AgoraSapphire."); s = Shader.Find("Hidden/InternalErrorShader"); }
            return Own(new Material(s) { name = shader, hideFlags = HideFlags.DontSave });
        }
        Material Air(int kind, float gain, bool additive, int order)
        { var m = Make("CourtAir"); m.SetFloat("_Kind", kind); m.SetFloat("_Gain", gain); m.SetFloat("_Dst", additive ? (float)BlendMode.One : (float)BlendMode.OneMinusSrcAlpha); m.renderQueue = 3000 + order; return m; }
        Material Stone(string name, bool ours, Finish? custom = null)
        {
            string id = name + (ours ? "+" : ""); if (materials.TryGetValue(id, out var m)) return m;
            if (custom == null && !Finishes.TryGetValue(name, out _)) Debug.LogWarning("Sapphire court: no finish for " + name); Finish f = custom ?? (Finishes.TryGetValue(name, out var g) ? g : Finishes["stone"]);
            m = Make("CourtLit"); m.name = "Court " + name; m.SetVector("_Base", CourtMath.Hex(f.Colour)); m.SetVector("_Glow", CourtMath.Hex(f.Glow) * f.GlowPower); m.SetFloat("_Rough", f.Rough); m.SetFloat("_Metal", f.Metal); m.SetFloat("_Family", f.Family);
            m.SetFloat("_Bump", f.Bump); m.SetFloat("_Map", f.Map); m.SetFloat("_Packed", ours ? 1 : 0); m.SetFloat("_Wind", ours ? 1 : 0); if (name == "fir") m.SetFloat("_Cull", 0); return materials[id] = m;
        }
        MeshRenderer Child(string name, Mesh mesh, Material material)
        {
            var go = new GameObject(name) { hideFlags = HideFlags.DontSave }; go.transform.SetParent(root, false); go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var r = go.AddComponent<MeshRenderer>(); r.sharedMaterial = material; r.lightProbeUsage = LightProbeUsage.Off; r.reflectionProbeUsage = ReflectionProbeUsage.Off; return r;
        }
        MeshRenderer Piece(string name, CourtGeo g, Material m, bool moves = false, bool shadows = false)
        {
            if (g.P.Count == 0) return null; Mesh mesh = Own(g.ToMesh("Court " + name, m.shader.name != "Agora/CourtLit", moves));
            if (moves) { var box = mesh.bounds; box.Expand(2); mesh.bounds = box; } // the shader moves these past their own bounds
            var r = Child(name, mesh, m); r.shadowCastingMode = shadows ? ShadowCastingMode.On : ShadowCastingMode.Off; return r;
        }
        void Plant(string name, CourtGeo g, int kind, string painting)
        { var m = Make("CourtPlant"); m.SetFloat("_Kind", kind); if (painting != null) m.SetTexture("_Leaf", Resources.Load<Texture2D>("AgoraSapphire/" + painting)); Piece(name, g, m, true); }
        void Panel(string name, CourtGeo g, int kind, float w, float h) { var m = Make("CourtGate"); m.SetFloat("_Kind", kind); m.SetVector("_Size", new Vector4(w, h)); Piece(name, g, m); }

        /// <summary>The exported meshes are named sapphire-shape-material; the last word picks the finish.</summary>
        void DressModel(Transform parent)
        {
            foreach (var r in parent.GetComponentsInChildren<MeshRenderer>(true))
            {
                if (r.transform.IsChildOf(root) || !r.name.StartsWith("sapphire-", StringComparison.Ordinal)) continue;
                string n = r.name.EndsWith("-ridge", StringComparison.Ordinal) ? "mountain" : r.name == "sapphire-sculpted-riverbanks" ? "riverbank" : r.name == "sapphire-basin-floors" ? "wetRock" : r.name.Substring(r.name.LastIndexOf('-') + 1);
                if (!Finishes.ContainsKey(n) || (!Nocturne && n != "moon")) continue;
                dressed.Add((r, r.sharedMaterials)); r.sharedMaterial = Stone(n, false);
            }
        }

        // ---- light ---------------------------------------------------------------------------------
        // three.js lights are physical: a Lambert surface returns intensity / pi. URP leaves the pi out.
        Light Lamp(string name, LightType type, int colour, float intensity, double x, double y, double z, float range = 10)
        {
            var go = new GameObject(name) { hideFlags = HideFlags.DontSave }; go.transform.SetParent(root, false); go.transform.localPosition = new Vector3((float)x, (float)y, (float)-z);
            if (type == LightType.Directional) go.transform.localRotation = Quaternion.LookRotation(-go.transform.localPosition);
            var l = go.AddComponent<Light>(); l.type = type; l.useColorTemperature = false; l.color = CourtMath.Hex(colour).gamma; l.intensity = intensity / Mathf.PI; l.range = range; l.shadows = LightShadows.None; return l;
        }
        void Lights()
        {
            Moon = Lamp("Moonlight", LightType.Directional, 0xd2ddff, 2.35f, -3, 14, -32); Moon.shadows = LightShadows.Soft; Moon.shadowStrength = Nocturne ? .52f : 1;
            Lamp("Rim", LightType.Directional, 0x9ad7ff, 1.18f, 5, 4, -8); Lamp("Fill", LightType.Directional, 0xfff2d8, .56f, 2, 3, 6);
            if (Nocturne) { key = Lamp("Court key", LightType.Directional, 0xffdfc0, .91f, 3.3, 7.4, 3.5); back = Lamp("Court back", LightType.Directional, 0x8faaff, .53f, -6.1, 3.1, -6); if (!lite) Lamp("Gate light", LightType.Point, 0x84afff, 22, 0, 4.3, -4.9, 7.5f); }
            foreach (int i in lite ? new[] { 0, 4 } : new[] { 0, 1, 3, 4 }) { var p = CourtBuilder.Braziers[i]; fires.Add((Lamp("Brazier light", LightType.Point, 0xff9542, 3.2f, p[0], p[1] + .23, p[2], 5.2f), i)); }
        }
        void SceneLight()
        {
            oldMode = RenderSettings.ambientMode; oldSky = RenderSettings.ambientSkyColor; oldEquator = RenderSettings.ambientEquatorColor; oldGround = RenderSettings.ambientGroundColor; oldFog = RenderSettings.fog; oldFogMode = RenderSettings.fogMode; oldFogColour = RenderSettings.fogColor; oldFogNear = RenderSettings.fogStartDistance; oldFogFar = RenderSettings.fogEndDistance; oldSun = RenderSettings.sun; sceneLit = true;
            Color sky = CourtMath.Hex(0xbdc9ef) * (1.48f / Mathf.PI), ground = CourtMath.Hex(0x373152) * (1.48f / Mathf.PI);
            RenderSettings.ambientMode = AmbientMode.Trilight; RenderSettings.ambientSkyColor = sky.gamma; RenderSettings.ambientEquatorColor = Color.Lerp(sky, ground, .5f).gamma; RenderSettings.ambientGroundColor = ground.gamma;
            RenderSettings.fog = true; RenderSettings.fogMode = FogMode.Linear; RenderSettings.fogColor = CourtMath.Hex(Nocturne ? 0x344977 : 0x354565).gamma; RenderSettings.fogStartDistance = Nocturne ? 17 : 22; RenderSettings.fogEndDistance = Nocturne ? 66 : 78; RenderSettings.sun = Moon;
        }
        void Grade()
        {
            var profile = Own(ScriptableObject.CreateInstance<VolumeProfile>()); profile.hideFlags = HideFlags.DontSave;
            profile.Add<Tonemapping>(true).mode.Override(TonemappingMode.ACES);
            // three.js divides by 0.6 before its ACES curve.
            profile.Add<ColorAdjustments>(true).postExposure.Override(Mathf.Log((Nocturne ? .96f : 1.12f) / .6f, 2));
            var bloom = profile.Add<Bloom>(true); bloom.threshold.Override(1.1f); bloom.intensity.Override(.35f); bloom.scatter.Override(.6f); profile.Add<Vignette>(true).intensity.Override(.16f);
            foreach (var c in profile.components) owned.Add(c);
            var v = new GameObject("Grade") { hideFlags = HideFlags.DontSave }.AddComponent<Volume>(); v.transform.SetParent(root, false); v.isGlobal = true; v.priority = 1; v.sharedProfile = profile;
        }

        Texture2D field; byte[] cloud;
        void Textures()
        {
            // One repeating field drives clouds, ripples and mist, and is sampled here to dim the moonlight.
            const int n = 128; cloud = new byte[n * n]; double H(int a, int b, int p) { double s = Math.Sin(((a % p + p) % p) * 127.1 + ((b % p + p) % p) * 311.7) * 43758.5453123; return s - Math.Floor(s); }
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++)
            {
                double sum = 0, w = .54;
                for (int i = 0; i < 4; i++, w *= .5)
                { int p = 4 << i; double fx = x / (double)n * p, fy = y / (double)n * p; int ix = (int)fx, iy = (int)fy; double u = CourtMath.Smooth(0, 1, fx - ix), v = CourtMath.Smooth(0, 1, fy - iy); sum += w * CourtMath.Lerp(CourtMath.Lerp(H(ix, iy, p), H(ix + 1, iy, p), u), CourtMath.Lerp(H(ix, iy + 1, p), H(ix + 1, iy + 1, p), u), v); }
                cloud[y * n + x] = (byte)Math.Round(CourtMath.Clamp(sum) * 255);
            }
            field = Own(new Texture2D(n, n, TextureFormat.R8, false, true) { name = "Court cloud field", wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Bilinear, hideFlags = HideFlags.DontSave }); field.LoadRawTextureData(cloud); field.Apply(false, true);
        }
        double Sample(double x, double y)
        {
            double px = CourtMath.Fract(x) * 128 - .5, py = CourtMath.Fract(y) * 128 - .5; int ix = (int)Math.Floor(px), iy = (int)Math.Floor(py); double At(int a, int b) => cloud[((b % 128 + 128) % 128) * 128 + (a % 128 + 128) % 128] / 255.0;
            return CourtMath.Lerp(CourtMath.Lerp(At(ix, iy), At(ix + 1, iy), px - ix), CourtMath.Lerp(At(ix, iy + 1), At(ix + 1, iy + 1), px - ix), py - iy);
        }
        /// <summary>How much passing cloud hides the moon from a fixed seat over the floor, 0 to 1.</summary>
        float Cover(double at)
        {
            double clear = 1;
            for (int i = 0; i < (lite ? 2 : 3); i++)
            {
                double z = -25 - i * 1.5, k = (z - 10) / (-32 - 10), x = -3 * k, y = 13 + (14 - 13) * k, cx = i == 1 ? 7 : 0, cy = 15 + (i == 1 ? -3.2 : i == 2 ? 3.5 : 0), seed = i * 3.7, u = (x - cx) / 70 + .5, v = (y - cy) / 14 + .5; if (u < 0 || u > 1 || v < 0 || v > 1) continue;
                clear *= 1 - CourtMath.Smooth(.36, .68, Sample((u * 5.2 + at * .014 + seed) * .17, (v * 3.4 + seed * .31) * .17)) * CourtMath.Smooth(0, .17, v) * (1 - CourtMath.Smooth(.72, 1, v)) * (i == 0 ? .65 : .31);
            }
            return (float)CourtMath.Clamp(1 - clear);
        }
        void SetGlobals()
        {
            Shader.SetGlobalTexture("_CourtField", field); Shader.SetGlobalTexture("_CourtCrag", Resources.Load<Texture2D>("AgoraSapphire/nocturne-slate")); Shader.SetGlobalFloat(IdNight, Nocturne ? 1 : 0);
            Shader.SetGlobalVector("_CourtSkyLight", CourtMath.Hex(0xbdc9ef) * (1.48f / Mathf.PI)); Shader.SetGlobalVector("_CourtGroundLight", CourtMath.Hex(0x373152) * (1.48f / Mathf.PI));
            Shader.SetGlobalVector("_CourtFogColour", CourtMath.Hex(Nocturne ? 0x344977 : 0x354565)); Shader.SetGlobalVector("_CourtFogRange", Nocturne ? new Vector4(17, 66) : new Vector4(22, 78));
        }

        // ---- time ----------------------------------------------------------------------------------
        /// <summary>Planning keeps the mist thin; a fight draws it in, and the horn scatters the ravens.</summary>
        public void SetPhase(bool fighting) { float goal = fighting ? .72f : .18f; if (fighting && phaseGoal != goal) Respond(CourtEvent.Combat); phaseGoal = goal; }
        /// <summary>The gate and floor answer an event: blue for the horn, gold for your win, rose for a loss, silver for a draw.</summary>
        public void Respond(CourtEvent e) { echo = e; echoAt = e == CourtEvent.None ? -100 : Clock; if (e == CourtEvent.Combat) ravens?.Scatter(Clock); else if (e == CourtEvent.None) ravens?.Reset(); }

        void Update() { if (root && !Paused) Tick(Mathf.Min(Time.deltaTime, .05f)); }
        void Tick(float dt)
        {
            Clock += dt; float at = 17 + Clock % 65536; phase = Mathf.MoveTowards(phase, phaseGoal, dt * .6f);
            for (int i = 0; i < 6; i++)
            { var b = CourtBurn.At(at, i); var p = CourtBuilder.Braziers[i]; fire[i] = new Vector4((float)p[0], (float)p[1] + .2f, (float)p[2], b.Heat); flame[i] = new Vector4(b.Heat, b.Stretch, b.Lean); }
            foreach (var (light, i) in fires)
            { var b = flame[i]; var p = CourtBuilder.Braziers[i]; light.intensity = 3.2f / Mathf.PI * b.x; light.transform.localPosition = new Vector3((float)p[0] - .055f * b.z, (float)p[1] + .19f + .05f * b.y, (float)-p[2]); light.color = new Color(1, .24f + .06f * b.x, .035f + .02f * b.x).gamma; }
            float cover = Cover(at); Moon.intensity = 2.35f / Mathf.PI * (1 - .34f * cover);
            float u = Mathf.Clamp01((Clock - echoAt) / (echo == CourtEvent.Combat ? 1.58f : 3.55f)), pulse = echo == CourtEvent.None ? 0 : (1 - Mathf.Exp(-24 * u)) * Mathf.Pow(1 - u, 1.65f);
            Color tint = CourtMath.Hex(echo == CourtEvent.Win ? 0xffb549 : echo == CourtEvent.Loss ? 0xa53459 : echo == CourtEvent.Draw ? 0xa6bbd4 : 0x70cfff);
            if (key)
            {
                key.color = Color.Lerp(CourtMath.Hex(0xffdfc0), tint, pulse * .28f).gamma; back.color = Color.Lerp(CourtMath.Hex(0x8faaff), tint, pulse * .46f).gamma; key.intensity = (.92f - .27f * cover) / Mathf.PI; back.intensity = (.58f - .12f * cover) / Mathf.PI;
            }
            foreach (var (ring, o) in rings)
            { Quaternion q = CourtMath.EulerXYZ(.55 + o.Band * .68, .41 * o.Side + Clock * .22 * o.Side * (o.Band == 1 ? -1 : 1), Clock * (.19 + .05 * o.Band) + o.Band * .67); ring.localRotation = new Quaternion(-q.x, -q.y, q.z, q.w); }
            if (ravens != null) { ravens.Fly(Clock); ravenRenderer.enabled = ravens.Visible; } drift?.Move(at);
            Shader.SetGlobalFloat(IdTime, at); Shader.SetGlobalFloat(IdCover, cover); Shader.SetGlobalFloat(IdPhase, phase); Shader.SetGlobalVector(IdEcho, tint * pulse); Shader.SetGlobalVectorArray(IdFires, fire); Shader.SetGlobalVectorArray(IdFlame, flame);
            Shader.SetGlobalMatrix(IdToWeb, Matrix4x4.Scale(new Vector3(1, 1, -1)) * root.worldToLocalMatrix);
        }

        /// <summary>Remove everything this court made and put the model and scene light back.</summary>
        public void Dispose()
        {
            foreach (var (r, original) in dressed) if (r) r.sharedMaterials = original;
            if (sceneLit)
            {
                RenderSettings.ambientMode = oldMode; RenderSettings.ambientSkyColor = oldSky; RenderSettings.ambientEquatorColor = oldEquator; RenderSettings.ambientGroundColor = oldGround; RenderSettings.fog = oldFog; RenderSettings.fogMode = oldFogMode;
                RenderSettings.fogColor = oldFogColour; RenderSettings.fogStartDistance = oldFogNear; RenderSettings.fogEndDistance = oldFogFar; RenderSettings.sun = oldSun; sceneLit = false;
            }
            if (root) Remove(root.gameObject); foreach (var o in owned) if (o) Remove(o);
            dressed.Clear(); owned.Clear(); materials.Clear(); rings.Clear(); fires.Clear(); ravens = null; drift = null; ravenRenderer = null; key = back = null; Moon = null; Dial = null; root = null;
        }
        static void Remove(UnityEngine.Object o) { if (Application.isPlaying) Destroy(o); else DestroyImmediate(o); }
        void OnDestroy() => Dispose();
    }
}
