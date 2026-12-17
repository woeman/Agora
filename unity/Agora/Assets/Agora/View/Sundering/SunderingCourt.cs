// The Sundering: the processional gate above, the drowned shrine below, the fall between them and the hand that ends it.
//
// Build() expects the two arena models as descendants of root, named "sundering-gate" and "sundering-shrine", already
// turned so that columns run along +x and the rival's rows sit at +z. This class re-dresses their stone, adds what could
// not be exported (slate, water light, drifting matter, fish, the well, the hand, the curtains) and runs the two cinematics.
//
// In the web game the court falls and the pieces ride on it. Here the court and the pieces stay at the origin and the
// world moves past them, which looks the same and means nothing has to be reparented while a cinematic plays.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Agora.View
{
    [DefaultExecutionOrder(500)]
    public sealed class SunderingCourt : MonoBehaviour
    {
        /// <summary>The camera the cinematics borrow. Camera.main when unset. Leave it alone while Playing is true.</summary>
        public Camera View;
        public bool Playing => kind != null;
        public bool Shrine { get; private set; }
        /// <summary>Set for reduced motion: Play then only changes the level and calls done.</summary>
        public bool Still;
        /// <summary>How far to lower the pieces while they ride into the shrine. Zero at all other times.</summary>
        public float RiderLift { get; private set; }
        /// <summary>Board z of a web row (0 is the rival's back row). The channel leaves a gap of half a tile between the ranks.</summary>
        public static float RowZ(int row) => -(row - 3.5f + (row < 4 ? -.25f : .25f));

        Transform root, gate, shrine, districts, gateHome, court, well; bool lite, built; string kind; Action done; float clock, age, siltAge = 99;
        SunderingPose home; SunderingHand hand; float homeFar, homeNear;
        Material stone, slate, strip, sky, snow, silt, bubbles, shafts, lamps, fish, bell, veil, rock;
        Mesh fishMesh, bellMesh, rockMesh; GameObject skyObject, siltObject, snowObject, gateExtras, shrineExtras, bubbleObject, veilObject;
        readonly List<UnityEngine.Object> owned = new List<UnityEngine.Object>(); readonly List<KeyValuePair<Renderer, Material[]>> dressed = new List<KeyValuePair<Renderer, Material[]>>();
        readonly List<Transform> tiles = new List<Transform>(); Light sun; GameObject channel;
        readonly Matrix4x4[] fishAt = new Matrix4x4[129], bellAt = new Matrix4x4[7]; Matrix4x4[] rockAt; float[][] boulders; Swimmer[] school, bells;
        struct Swimmer { public float A, R, Y, W, Lag, Size, Ph, Escape; }

        // What the scene looked like before, put back by Dispose.
        bool fogOn; Color fogColour, ambientSky, ambientMid, ambientLow; FogMode fogMode; float fogNear, fogFar, fogDensity; AmbientMode ambientMode;

        static readonly int Top = Shader.PropertyToID("_SdTop"), Low = Shader.PropertyToID("_SdLow"), Fog = Shader.PropertyToID("_SdFog"), FogRange = Shader.PropertyToID("_SdFogRange"), Flow = Shader.PropertyToID("_SdFlow"),
            Dir = Shader.PropertyToID("_SdDir"), DirCol = Shader.PropertyToID("_SdDirCol"), Pt = Shader.PropertyToID("_SdPt"), PtCol = Shader.PropertyToID("_SdPtCol"), Age = Shader.PropertyToID("_Age"), Rush = Shader.PropertyToID("_Rush"), Power = Shader.PropertyToID("_Power");

        internal static void Kill(UnityEngine.Object o) { if (!o) return; if (Application.isPlaying) Destroy(o); else DestroyImmediate(o); }

        Material Mat(string name)
        {
            var s = Resources.Load<Shader>("AgoraSundering/" + name); if (!s) { Debug.LogError("Sundering: missing shader " + name); s = Shader.Find("Universal Render Pipeline/Unlit"); }
            var m = new Material(s) { name = name }; owned.Add(m); return m;
        }
        GameObject Put(string name, Mesh mesh, Material mat, Transform at, bool shadows = false)
        {
            var o = new GameObject(name); o.transform.SetParent(at, false); o.AddComponent<MeshFilter>().sharedMesh = mesh; var r = o.AddComponent<MeshRenderer>(); r.sharedMaterial = mat; r.shadowCastingMode = ShadowCastingMode.Off; r.receiveShadows = shadows; owned.Add(mesh); return o;
        }
        static Transform Find(Transform at, string name)
        {
            if (at.name == name) return at; foreach (Transform c in at) { var f = Find(c, name); if (f) return f; } return null;
        }

        public void Build(Transform root, bool lite)
        {
            if (built) Dispose();
            this.root = root; this.lite = lite; built = true; Remember();
            transform.SetParent(root, false); transform.localPosition = Vector3.zero; transform.localRotation = Quaternion.identity; transform.localScale = Vector3.one;
            stone = Mat("SunderingStone"); slate = Mat("SunderingSlate"); strip = Mat("SunderingSlate"); strip.SetFloat("_Strip", 1); sky = Mat("SunderingSky"); fish = Mat("SunderingFauna"); fish.enableInstancing = true; bell = Mat("SunderingFauna"); bell.enableInstancing = true;
            bell.SetFloat("_Bell", 1); bell.SetFloat("_Src", 1); bell.SetFloat("_Dst", 10); bell.SetFloat("_Write", 0); bell.renderQueue = 3005; veil = Mat("SunderingVeil");
            snow = Mat("SunderingDrift"); snow.SetFloat(Power, 0); silt = Mat("SunderingDrift"); bubbles = Mat("SunderingDrift"); bubbles.renderQueue = 3020; shafts = Mat("SunderingDrift"); lamps = Mat("SunderingDrift"); rock = Mat("SunderingStone"); rock.SetFloat("_Detail", .8f); rock.SetFloat("_Painted", 0); rock.SetColor("_Base", SunderingGeo.Hex(0x45514a, .8f)); rock.enableInstancing = true;

            // The upper world moves past the court as it falls, so it gets a parent of its own. The court's own stone stays behind.
            gateHome = Child("Upper world", transform); court = Child("Court", transform); shrineExtras = Child("Lower dressing", transform).gameObject; gateExtras = Child("Upper dressing", gateHome).gameObject;
            gate = Find(root, "sundering-gate"); shrine = Find(root, "sundering-shrine"); if (!gate || !shrine) Debug.LogWarning("Sundering: the arena models are not under the root; only the extra pieces will show.");
            gateParent = gate ? gate.parent : null; shrineParent = shrine ? shrine.parent : null;
            if (gate) { gate.SetParent(gateHome, true); Dress(gate, 1); foreach (var t in gate.GetComponentsInChildren<Transform>(true)) if (t.name.StartsWith("The tide court", StringComparison.Ordinal)) { tide = t; tideParent = t.parent; t.SetParent(court, true); break; } }
            if (shrine)
            {
                shrine.SetParent(transform, true); Dress(shrine, 1); districts = Child("The sunken districts", shrine.parent);
                var sunk = new List<Transform>(); foreach (var t in shrine.GetComponentsInChildren<Transform>(true)) if (t != shrine && (t.name.StartsWith("Drowned city", StringComparison.Ordinal) || t.name.StartsWith("Votive", StringComparison.Ordinal) || t.name.StartsWith("Fallen", StringComparison.Ordinal))) sunk.Add(t);
                foreach (var t in sunk) { sunkHome.Add(new KeyValuePair<Transform, Transform>(t, t.parent)); t.SetParent(districts, true); }
            }
            Floor(); Water(); Well(); Wildlife();
            skyObject = Put("Open water", SkyMesh(), sky, transform); veilObject = Put("Curtain", VeilMesh(), veil, transform); veilObject.SetActive(false);
            var l = new GameObject("Sundering sun"); l.transform.SetParent(transform, false); sun = l.AddComponent<Light>(); sun.type = LightType.Directional; sun.shadows = LightShadows.Soft; sun.shadowStrength = .8f;
            // The live pieces are lit as the web game lights them: 2.06 and 1.28 in three.js units, divided by pi.
            sun.color = new Color32(0xff, 0xe6, 0xc6, 255); sun.intensity = 2.06f / Mathf.PI; l.transform.localRotation = Quaternion.LookRotation(-SunderingDive.Flip(new Vector3(-4, 10, 6)));
            SetLevel(false);
        }
        Transform gateParent, shrineParent, tide, tideParent; readonly List<KeyValuePair<Transform, Transform>> sunkHome = new List<KeyValuePair<Transform, Transform>>();
        static Transform Child(string name, Transform at) { var t = new GameObject(name).transform; t.SetParent(at, false); return t; }

        /// <summary>Put our stone on an imported model, keeping its paint, tint and glow.</summary>
        void Dress(Transform model, float scale)
        {
            foreach (var r in model.GetComponentsInChildren<Renderer>(true))
            {
                var filter = r.GetComponent<MeshFilter>(); bool painted = filter && filter.sharedMesh && filter.sharedMesh.HasVertexAttribute(VertexAttribute.Color);
                var old = r.sharedMaterials; dressed.Add(new KeyValuePair<Renderer, Material[]>(r, old)); var mine = new Material[old.Length];
                for (int i = 0; i < old.Length; i++)
                {
                    var m = new Material(stone); owned.Add(m); mine[i] = m; var o = old[i]; m.SetFloat("_Painted", painted ? 1 : 0); m.SetFloat("_Scale", scale);
                    Color c = Read(o, Color.white, "baseColorFactor", "_BaseColor"), e = Read(o, Color.black, "emissiveFactor", "_EmissionColor"); float rough = Number(o, .75f, "roughnessFactor"), metal = Number(o, 0, "metallicFactor");
                    m.SetColor("_Base", c); m.SetColor("_Glow", e); m.SetFloat("_Gloss", Mathf.Clamp01(1.08f - rough) * (.6f + metal)); m.SetFloat("_Detail", painted ? .55f : .3f);
                    bool flat = o && o.shader && o.shader.name.IndexOf("unlit", StringComparison.OrdinalIgnoreCase) >= 0; m.SetFloat("_Unlit", flat ? 1 : 0);
                }
                r.sharedMaterials = mine; r.shadowCastingMode = ShadowCastingMode.Off;
            }
        }
        static Color Read(Material m, Color other, params string[] names) { if (m) foreach (var n in names) if (m.HasProperty(n)) return m.GetColor(n); return other; }
        static float Number(Material m, float other, string name) => m && m.HasProperty(name) ? m.GetFloat(name) : other;

        void Floor()
        {
            for (int i = 0; i < 56; i++)
            {
                int c = i % 7, r = i / 7; var at = new Vector2(c - 3, -RowZ(r)); var o = Put("Slate " + r + "," + c, SunderingGeo.Slab("Slate", new Vector2(.495f, .495f), at, .19f), slate, court, true);
                tiles.Add(o.transform); Lay(i, 0);
            }
            channel = Put("The channel", SunderingGeo.Slab("Channel", new Vector2(3.495f, .244f), Vector2.zero, .12f), strip, court, true); channel.transform.localPosition = new Vector3(0, -.02f, 0);
        }
        /// <summary>The slabs break from the outer files inward as the fist closes.</summary>
        void Lay(int i, float broken)
        {
            float x = i % 7 - 3, z = -RowZ(i / 7), y = -.003f - .006f * Mathf.Abs(Mathf.Sin(i * 8.76f)); var t = tiles[i];
            if (broken <= 0) { t.localPosition = new Vector3(x, y, -z); t.localRotation = Quaternion.identity; return; }
            float side = Mathf.Sign(x != 0 ? x : Mathf.Sin(i)), f = SunderingDive.S(.47f - .11f * Mathf.Abs(x) - .023f * Mathf.Abs(z) + .054f * Mathf.Cos(13 * i), 1, broken), ridge = Mathf.Sin(i * 4.915f + 1.1f), settled = SunderingDive.S(.42f, 1, f), arc = 4 * f * (1 - f);
            float heap = f * (.28f + .52f * (1 - Mathf.Abs(x) / 3) + .21f * ridge) + .52f * settled * (1 + Mathf.Sin(16.47f * i));
            t.localPosition = new Vector3(x * (1 - .41f * f) + f * ridge * .24f, y + heap + arc * (1.62f + .85f * ridge + .27f * Mathf.Abs(x)), -(z * (1 - .361f * f) + .51f * ridge * f));
            t.localRotation = SunderingDive.Flip(SunderingDive.Rx(f * (.56f * Mathf.Sign(z) + 1.73f * ridge)) * SunderingDive.Ry(f * 1.37f * Mathf.Cos(8.43f * i)) * SunderingDive.Rz(-side * f * (1.33f + .52f * ridge)));
        }

        void Water()
        {
            var rng = new SunderingRandom(7123); var g = new SunderingGeo(); int n = lite ? 460 : 1250; Color hue = SunderingGeo.Hex(0xb5d8d9);
            for (int i = 0; i < n; i++) g.Speck(new Vector3(rng.Next() * 23 - 11.5f, rng.Next() * 15 - 7, rng.Next() * 21 - 13), 0, new Vector4(rng.Next(), rng.Next(), rng.Next(), 0), hue);
            snowObject = Put("Snow in the undertow", Wide(g.Mesh("Snow", false)), snow, transform);
            // Silt from the broken vault, thrown up where the court lands.
            g = new SunderingGeo(); rng = new SunderingRandom(4267);
            for (int i = 0; i < (lite ? 63 : 93); i++)
            {
                bool edge = i % 3 != 1; int s = i % 2 == 1 ? 1 : -1; float x = edge && i % 5 != 0 ? s * (2.91f + 1.61f * rng.Next()) : rng.Next() * 7.4f - 3.7f, z = edge && i % 5 == 0 ? s * (3.8f + .67f * rng.Next()) : rng.Next() * 8.7f - 4.35f;
                g.Speck(new Vector3(x, 0, z), 2, new Vector4(rng.Next(), rng.Next(), rng.Next(), edge ? 1 : 0), Color.white);
            }
            for (int i = 0; i < (lite ? 880 : 1660); i++) g.Speck(new Vector3(rng.Next() * 8.7f - 4.35f, 0, rng.Next() * 9.15f - 4.57f), 3, new Vector4(rng.Next(), 0, 0, 0), SunderingGeo.Hex(0xd4cfb5));
            siltObject = Put("Silt", Wide(g.Mesh("Silt", false)), silt, transform); siltObject.SetActive(false);
            // Light from the surface, and the four votive lamps on the upper court.
            g = new SunderingGeo(); for (int i = 0; i < 9; i++) { float x = -15 + i * 4.1f + 2 * rng.Next(), z = -6 - 13 * rng.Next(); g.Shaft(new Vector3(x - 7, 24, z - 2), new Vector3(x + 3, -9, z + 3), .9f + 1.5f * rng.Next(), .10f, rng.Next(), SunderingGeo.Hex(0xc9eede)); }
            Put("Light from the surface", g.Mesh("Shafts", false), shafts, gateExtras.transform);
            g = new SunderingGeo(); for (int i = 0; i < 5; i++) { float x = -9 + i * 4.3f + 2 * rng.Next(), z = -8 - 7 * rng.Next(); g.Shaft(new Vector3(x - 5, 15, z - 1), new Vector3(x + 2, -5, z + 2), .7f + rng.Next(), .035f, rng.Next(), SunderingGeo.Hex(0x9fd3df)); }
            Put("Faint light", g.Mesh("Shafts", false), shafts, shrineExtras.transform);
            g = new SunderingGeo(); foreach (int x in new[] { -1, 1 }) foreach (int z in new[] { -1, 1 }) g.Speck(new Vector3(x * 3.103f, .671f, z * 3.477f), 5, new Vector4(.965f, 1, rng.Next(), 0), new Color(1, .331f, .041f, 1));
            lampObject = Put("Amber refraction", g.Mesh("Lamps", false), lamps, court);
        }
        GameObject lampObject;
        static Mesh Wide(Mesh m) { m.bounds = new Bounds(Vector3.zero, Vector3.one * 400); return m; }

        void Well()
        {
            // Sculpted in the gate's units. Scaled up to the board's, and centred on the court.
            well = Child("The well of bells", gateHome); well.localScale = Vector3.one / SunderingDive.GateScale; var rng = new SunderingRandom(42); int n = lite ? 111 : 293; boulders = new float[n][]; rockAt = new Matrix4x4[n];
            for (int i = 0; i < n; i++)
            {
                float r = rng.Next(), a = rng.Next() * 2 * Mathf.PI, rad = 2.6f + rng.Next() * 2.6f; boulders[i] = new[] { a, rad, rng.Next() * 1.4f, rng.Next() * 4 - 1, rng.Next() * 2.7f + .2f, rng.Next() * 5, rng.Next(), .028f + r * r * r * .39f }; rng.Next();
            }
            rockMesh = SunderingGeo.Rock(); owned.Add(rockMesh); var glow = new SunderingGeo(); var wall = Put("Shaft", SunderingGeo.Well(lite, rng, glow), new Material(stone), well); owned.Add(wall.GetComponent<Renderer>().sharedMaterial);
            Put("Windows", glow.Mesh("Windows", false), lamps, well);
            var g = new SunderingGeo(); for (int i = 0; i < (lite ? 1100 : 2600); i++) { float a = rng.Next() * 2 * Mathf.PI, r = 2.21f + 4.71f * rng.Next(); g.Speck(new Vector3(r * Mathf.Sin(a), .164f - rng.Next() * 57, r * Mathf.Cos(a)), 1, new Vector4(rng.Next(), rng.Next(), rng.Next(), 0), new Color(.16f, .6f, .73f, 1)); }
            bubbleObject = Put("Torn bubbles", Wide(g.Mesh("Bubbles", false)), bubbles, well); well.gameObject.SetActive(false);
        }

        void Wildlife()
        {
            fishMesh = SunderingGeo.Fish(); bellMesh = SunderingGeo.Bell(lite); owned.Add(fishMesh); owned.Add(bellMesh); var rng = new SunderingRandom(9124);
            float[][] streams = { new[] { -.87f, 8.86f, 1.31f, .155f }, new[] { -2.34f, 7.86f, .79f, -.127f }, new[] { -.41f, 7.42f, -.31f, -.137f }, new[] { 2.46f, 9.84f, 1.94f, .119f }, new[] { 1.37f, 10.81f, .97f, -.105f } };
            school = new Swimmer[lite ? 65 : 129]; bells = new Swimmer[lite ? 4 : 7];
            for (int i = 0; i < school.Length; i++)
            {
                var s = streams[i % streams.Length]; float lag = (rng.Next() + rng.Next() - 1) * .54f;
                school[i] = new Swimmer { A = s[0] + lag, R = s[1] + 1.06f * (rng.Next() + rng.Next() - 1), Y = s[2] + .94f * (rng.Next() + rng.Next() - 1), W = s[3], Lag = lag, Size = .163f + .179f * rng.Next(), Ph = rng.Next() * 2 * Mathf.PI, Escape = rng.Next() };
            }
            for (int i = 0; i < bells.Length; i++) bells[i] = new Swimmer { A = -.68f + 2.4f * i + .19f * rng.Next(), R = 6.83f + rng.Next() * 3.34f, Y = -.35f + rng.Next() * 2.51f, Size = .137f + rng.Next() * .213f, Ph = 2 * Mathf.PI * rng.Next() };
        }

        static Mesh SkyMesh()
        {
            var g = new SunderingGeo(); int n = 24; for (int j = 0; j <= 12; j++) { float a = j * Mathf.PI / 12; for (int i = 0; i < n; i++) { float b = i * 2 * Mathf.PI / n; g.Add(new Vector3(Mathf.Sin(a) * Mathf.Cos(b), Mathf.Cos(a), Mathf.Sin(a) * Mathf.Sin(b)), Color.white); } if (j > 0) g.Bridge(n, (j - 1) * n); }
            return Wide(g.Mesh("Sky", false));
        }
        static Mesh VeilMesh() { var g = new SunderingGeo(); for (int k = 0; k < 4; k++) g.Add(new Vector3((k & 1) * 2 - 1, (k >> 1) * 2 - 1, 0), Color.white); g.Quad(0, 1, 3, 2); return Wide(g.Mesh("Curtain", false)); }

        public void SetLevel(bool shrine)
        {
            Shrine = shrine; gateHome.gameObject.SetActive(!shrine); if (tide) tide.gameObject.SetActive(!shrine); lampObject.SetActive(!shrine); if (this.shrine) this.shrine.gameObject.SetActive(shrine); if (districts) districts.gameObject.SetActive(shrine); shrineExtras.SetActive(shrine); snowObject.SetActive(true);
            RenderSettings.fog = true; RenderSettings.fogMode = FogMode.Linear; RenderSettings.fogColor = new Color32(0x09, 0x23, 0x2a, 255); RenderSettings.fogStartDistance = 21; RenderSettings.fogEndDistance = 60;
            RenderSettings.ambientMode = AmbientMode.Trilight; Color a = new Color32(0xb9, 0xd5, 0xd6, 255), b = new Color32(0x36, 0x51, 0x56, 255); float k = 1.28f / Mathf.PI;
            RenderSettings.ambientSkyColor = a * k; RenderSettings.ambientGroundColor = b * k; RenderSettings.ambientEquatorColor = (a + b) * .5f * k;
            sky.SetColor("_Dawn", SunderingGeo.Hex(shrine ? 0x0c3343 : 0x10353d)); sky.SetColor("_Top", SunderingGeo.Hex(shrine ? 0x06141a : 0x2a6468)); sky.SetColor("_Deep", SunderingGeo.Hex(shrine ? 0x02080e : 0x062330)); sky.SetFloat("_Sun", shrine ? .25f : 1);
            Light(Quaternion.identity, 0);
        }

        readonly Vector4[] dir = new Vector4[3], dirCol = new Vector4[3], pt = new Vector4[2], ptCol = new Vector4[2];
        static Vector4 Lit(int hex, float power) { var c = SunderingGeo.Hex(hex) * power; return new Vector4(c.r, c.g, c.b, 0); }
        static Vector4 Toward(Quaternion q, float x, float y, float z) { Vector3 v = q * SunderingDive.Flip(new Vector3(x, y, z)).normalized; return v; }
        /// <summary>The level's own light. open widens the fog for the grasp, whose hand is far larger than the arena.</summary>
        void Light(Quaternion turn, float open)
        {
            var basis = root ? root.rotation : Quaternion.identity; var q = basis * turn; Vector3 At(float x, float y, float z, Transform t) => t.TransformPoint(SunderingDive.Flip(new Vector3(x, y, z)));
            if (!Shrine)
            {
                // The exported positions were divided by the board matrix; these are the sculptor's own directions. The lamps' power grows with the scale squared.
                const float grow = 1 / (SunderingDive.GateScale * SunderingDive.GateScale);
                dir[0] = Toward(q, -6, 12, 6); dirCol[0] = Lit(0xfff5d8, 2.14f); dir[1] = Toward(q, 5, 10, -11); dirCol[1] = Lit(0x92eedd, 1.18f); dir[2] = Vector4.zero; dirCol[2] = Vector4.zero;
                pt[0] = At(-.77f, 21.09f, -2.17f, gateHome); ptCol[0] = Lit(0xfff5e4, 76.9f * grow); pt[1] = At(16.42f, 20.78f, -16.78f, gateHome); ptCol[1] = Lit(0xa2e7eb, 51.4f * grow);
                Shader.SetGlobalVector(Top, Lit(0xbde8d9, 1.19f)); Shader.SetGlobalVector(Low, Lit(0x224751, 1.19f)); var f = Lit(0x062330, 1); f.w = .0129f * SunderingDive.GateScale; Shader.SetGlobalVector(Fog, f); Shader.SetGlobalVector(FogRange, new Vector4(0, 0, 0, 1));
            }
            else
            {
                dir[0] = Toward(q, -7.36f, 10.1f, 2.45f); dirCol[0] = Lit(0xd8e7ec, 1.75f); dir[1] = Toward(q, 3.61f, 3.64f, -7.68f); dirCol[1] = Lit(0x8ad9ff, 2.28f); dir[2] = Toward(q, 1.7f, 1.52f, 5.8f); dirCol[2] = Lit(0xa1b6b9, .18f);
                pt[0] = At(-1.48f, -.31f, -5.74f, transform); ptCol[0] = Lit(0xffac65, 1.73f); pt[1] = At(-2.30f, 3.37f, -4.11f, transform); ptCol[1] = Lit(0xd2f0eb, 29.8f);
                Shader.SetGlobalVector(Top, Lit(0x799aaa, .32f + .25f * open)); Shader.SetGlobalVector(Low, Lit(0x02080e, .32f)); Shader.SetGlobalVector(Fog, Lit(0x0b303f, 1 - .72f * open)); Shader.SetGlobalVector(FogRange, new Vector4(Mathf.Lerp(18.6f, 48, open), Mathf.Lerp(36.2f, 190, open), 1, 1));
            }
            Shader.SetGlobalVectorArray(Dir, dir); Shader.SetGlobalVectorArray(DirCol, dirCol); Shader.SetGlobalVectorArray(Pt, pt); Shader.SetGlobalVectorArray(PtCol, ptCol);
        }

        /// <summary>"fall" takes the board from the gate to the shrine; "grasp" ends the lobby. done is called once, when it finishes or is skipped.</summary>
        public void Play(string kind, Action done)
        {
            if (Playing) Finish(); if (kind != "fall" && kind != "grasp") { Debug.LogError("Sundering: no cinematic called " + kind); done?.Invoke(); return; }
            if (!View) View = Camera.main;
            if (Still || !View) { if (kind == "fall") SetLevel(true); done?.Invoke(); return; }
            this.done = done; age = 0; homeFar = View.farClipPlane; homeNear = View.nearClipPlane; home = new SunderingPose { P = SunderingDive.Flip(root.InverseTransformPoint(View.transform.position)), R = SunderingDive.Flip(Quaternion.Inverse(root.rotation) * View.transform.rotation), Fov = View.fieldOfView };
            SetLevel(kind == "grasp"); View.nearClipPlane = .08f; View.farClipPlane = kind == "grasp" ? 1100 : 400; veilObject.SetActive(true);
            if (kind == "grasp" && hand == null) { var skin = new Material(stone); owned.Add(skin); skin.SetFloat("_Detail", .95f); skin.SetFloat("_Gloss", .3f); skin.SetFloat("_Rim", 1); hand = new SunderingHand(transform, skin, lamps, lite); }
            this.kind = kind;
        }
        /// <summary>For the skip button.</summary>
        public void Skip() { if (Playing) Finish(); }

        void Finish()
        {
            bool fell = kind == "fall"; kind = null; veilObject.SetActive(false); well.gameObject.SetActive(false); gateHome.localPosition = Vector3.zero; gateHome.localRotation = Quaternion.identity; RiderLift = 0;
            if (hand != null) { hand.Dispose(); hand = null; } if (districts) districts.localPosition = Vector3.zero; for (int i = 0; i < tiles.Count; i++) Lay(i, 0); channel.SetActive(true); snow.SetFloat(Rush, 0); snow.SetFloat(Power, 0);
            if (fell && !Shrine) SetLevel(true); else Light(Quaternion.identity, 0); if (fell && age < SunderingDive.FallSeconds) siltAge = 99;
            if (View) { Aim(home); View.farClipPlane = homeFar; View.nearClipPlane = homeNear; }
            var call = done; done = null; call?.Invoke();
        }
        void Aim(SunderingPose p) { var t = View.transform; t.position = root.TransformPoint(SunderingDive.Flip(p.P)); t.rotation = root.rotation * SunderingDive.Flip(p.R); View.fieldOfView = p.Fov; }

        void LateUpdate() { if (built) Step(Mathf.Min(Time.deltaTime, .25f)); }

        /// <summary>For tests and screenshots: show one instant of a cinematic.</summary>
        public void Scrub(float seconds) { if (Playing) { age = 0; Step(seconds); } }

        void Step(float dt)
        {
            if (!root) return; if (!Still) clock += dt; siltAge += dt; float pull = 0; var eye = View ? View : Camera.main;
            if (Playing && !View) { kind = null; var lost = done; done = null; lost?.Invoke(); return; }   // the camera was destroyed under us
            if (Playing)
            {
                age += dt; float aspect = View.aspect;
                if (kind == "fall") Fall(aspect); else pull = Grasp(aspect);
                if (age >= (kind == "fall" ? SunderingDive.FallSeconds : SunderingDive.GraspSeconds)) Finish();
            }
            Shader.SetGlobalVector(Flow, new Vector4(clock, Shrine ? .28f : .75f, pull, 0));
            siltObject.SetActive(Shrine && siltAge < 7.8f); silt.SetFloat(Age, siltAge); if (eye) Swim(root.InverseTransformPoint(eye.transform.position), pull);
        }

        void Fall(float aspect)
        {
            veil.SetFloat("_Sec", age); veilObject.SetActive(age > 1.13f && age < 5.15f);
            if (age < SunderingDive.Impact)
            {
                var cam = SunderingDive.Fall(age, aspect, out var p, out var r); cam = SunderingPose.Lerp(cam, home, 1 - SunderingDive.S(0, .54f, age));
                // Everything is seen from the court, so undo the court's own motion on the world and on the camera.
                var back = Quaternion.Inverse(r); cam.P = back * (cam.P - p); cam.R = back * cam.R; gateHome.localRotation = SunderingDive.Flip(back); gateHome.localPosition = SunderingDive.Flip(back * -p);
                Aim(cam); Light(gateHome.localRotation, 0); bool on = age > .49f; if (well.gameObject.activeSelf != on) well.gameObject.SetActive(on);
                bubbles.SetFloat(Age, age); bubbles.SetFloat(Rush, SunderingDive.S(.85f, 1.74f, age)); if (on) Rubble(); return;
            }
            if (!Shrine) { gateHome.localPosition = Vector3.zero; gateHome.localRotation = Quaternion.identity; SetLevel(true); }
            float t = age - SunderingDive.Impact; siltAge = t; RiderLift = -1.8f * (1 - SunderingDive.S(5.95f, 6.47f, age));
            Aim(SunderingPose.Lerp(SunderingDive.Land(t, aspect), home, SunderingDive.S(5.95f, 6.85f, age)));
        }

        void Rubble()
        {
            var at = well.localToWorldMatrix;
            for (int i = 0; i < boulders.Length; i++)
            {
                var k = boulders[i]; float b = Mathf.Max(0, age - .56f - k[2] * .81f), rad = k[1] + b * (.31f + k[4] * .26f), size = b > 0 ? k[7] : 0;
                var p = new Vector3(Mathf.Sin(k[0]) * rad, .316f - SunderingDive.GateCentre.y + k[3] * b - (4.935f + k[4]) * b * b - .38f * k[6], Mathf.Cos(k[0]) * rad);
                var r = SunderingDive.Rx(k[5] * b) * SunderingDive.Ry(k[6] + k[3] * b) * SunderingDive.Rz(k[0] + k[5] * .56f * b);
                rockAt[i] = at * Matrix4x4.TRS(SunderingDive.Flip(p), SunderingDive.Flip(r), new Vector3(size, size * (.48f + k[6]), size * .52f) * 1.9f);
            }
            Instances(rockMesh, rock, rockAt, rockAt.Length);
        }

        float Grasp(float aspect)
        {
            var g = SunderingDive.Grip(age); float open = SunderingDive.S(0, 1.95f, age); Light(Quaternion.identity, open); hand.Pose(g); if (districts) districts.localPosition = new Vector3(0, 5 * SunderingDive.S(.27f, .935f, g.Rise), 0);
            float broken = g.Crush * .55f + .45f * g.Squeeze; for (int i = 0; i < tiles.Count; i++) Lay(i, broken); channel.SetActive(broken < .47f);
            veil.SetFloat("_Sec", -1); veil.SetVector("_Pall", new Vector4(g.Cloak, g.Glint, g.U, 0)); veil.SetFloat("_Night", g.Dark); veil.SetFloat("_Shut", g.Squeeze);
            snow.SetFloat(Rush, g.Depth * .8f); snow.SetFloat(Power, g.Velocity);
            Aim(SunderingPose.Lerp(SunderingDive.Grasp(age, aspect, g), home, 1 - SunderingDive.S(0, 1.45f, age))); return g.Velocity;
        }

        static void Instances(Mesh mesh, Material mat, Matrix4x4[] at, int n)
        {
            if (n == 0) return; Graphics.RenderMeshInstanced(new RenderParams(mat) { worldBounds = new Bounds(Vector3.zero, Vector3.one * 1000), shadowCastingMode = ShadowCastingMode.Off, receiveShadows = false }, mesh, 0, at, n);
        }
        static float Smooth(float x) => SunderingDive.S(0, 1, x);

        void Swim(Vector3 eye, float pull)
        {
            eye = SunderingDive.Flip(eye); float t = clock, rush = pull; int n = 0; var world = root.localToWorldMatrix;
            bool Place(Vector3 p, float heading, float bank, float tilt, float size, out Matrix4x4 m)
            {
                // Keep the animals off the line between the player and the board, and out of the lens.
                if (p.y > -.65f && eye.y > p.y) { float f = eye.y / (eye.y - p.y), dx = Mathf.Abs(eye.x + f * (p.x - eye.x)) - 4.12f, dz = Mathf.Abs(eye.z + f * (p.z - eye.z)) - 4.85f; size *= Smooth(Mathf.Max(dx, dz) * 1.34f); }
                size *= Smooth(((p - eye).sqrMagnitude - 3) / 10); m = default; if (size < .006f) return false;
                m = world * Matrix4x4.TRS(SunderingDive.Flip(p), SunderingDive.Flip(SunderingDive.Ry(heading) * SunderingDive.Rx(bank) * SunderingDive.Rz(tilt)), Vector3.one * size); return true;
            }
            for (int i = 0; i < school.Length; i++)
            {
                var s = school[i]; float turn = t * s.W + .056f * Mathf.Sin(t * .62f + s.Lag * 3 + s.R * .38f), a = s.A + turn + .013f * Mathf.Sin(t * .95f + s.Ph), r = s.R + .38f * Mathf.Cos(3 * turn + 2 * s.Lag) + rush * (1.03f + 1.89f * s.Escape), h = s.Y + .44f * Mathf.Sin(2.51f * turn + s.Lag * 5.39f + s.R) + .11f * Mathf.Sin(t * 1.27f + s.Ph) + rush * (.67f + 1.88f * Mathf.Sin(s.Ph));
                float head = -a - Mathf.Sign(s.W) * (Mathf.PI * .5f - .61f * rush) + .1f * Mathf.Sin(3.8f * t + s.Ph);
                if (Place(new Vector3(r * Mathf.Cos(a), h, r * Mathf.Sin(a)), head, .17f * Mathf.Sin(t * 2.11f + s.Ph) + .36f * rush * Mathf.Cos(s.Ph), .093f * Mathf.Cos(t * 1.27f + s.Ph) + .33f * rush * Mathf.Sin(s.Ph), s.Size, out var m)) fishAt[n++] = m;
            }
            Instances(fishMesh, fish, fishAt, n); n = 0; if (!Shrine) return;
            foreach (var s in bells)
            {
                float a = s.A + .029f * t + .036f * Mathf.Sin(t * .49f + s.Ph);
                if (Place(new Vector3(s.R * Mathf.Cos(a), s.Y + .58f * Mathf.Sin(.31f * t + s.Ph) + .087f * Mathf.Cos(t * 1.7f + s.Ph), s.R * Mathf.Sin(a)), a, .17f * Mathf.Cos(t * .43f + s.Ph), .118f * Mathf.Sin(.57f * t + s.Ph), s.Size, out var m)) bellAt[n++] = m;
            }
            Instances(bellMesh, bell, bellAt, n);
        }

        void Remember()
        {
            fogOn = RenderSettings.fog; fogColour = RenderSettings.fogColor; fogMode = RenderSettings.fogMode; fogNear = RenderSettings.fogStartDistance; fogFar = RenderSettings.fogEndDistance; fogDensity = RenderSettings.fogDensity;
            ambientMode = RenderSettings.ambientMode; ambientSky = RenderSettings.ambientSkyColor; ambientMid = RenderSettings.ambientEquatorColor; ambientLow = RenderSettings.ambientGroundColor;
        }

        /// <summary>Takes away everything this class made and puts the models and the scene settings back.</summary>
        public void Dispose()
        {
            if (!built) return; if (Playing) Finish(); built = false;
            foreach (var d in dressed) if (d.Key) d.Key.sharedMaterials = d.Value; dressed.Clear();
            foreach (var s in sunkHome) if (s.Key) s.Key.SetParent(s.Value, true); sunkHome.Clear(); if (tide) { tide.gameObject.SetActive(true); tide.SetParent(tideParent, true); tide = null; }
            if (gate) { gate.gameObject.SetActive(true); gate.SetParent(gateParent, true); } if (shrine) { shrine.gameObject.SetActive(true); shrine.SetParent(shrineParent, true); }
            foreach (var o in new[] { gateHome, court, districts, shrineExtras ? shrineExtras.transform : null, skyObject ? skyObject.transform : null, siltObject ? siltObject.transform : null, snowObject ? snowObject.transform : null, veilObject ? veilObject.transform : null, sun ? sun.transform : null }) if (o) Kill(o.gameObject);
            foreach (var o in owned) Kill(o); owned.Clear(); tiles.Clear();
            RenderSettings.fog = fogOn; RenderSettings.fogColor = fogColour; RenderSettings.fogMode = fogMode; RenderSettings.fogStartDistance = fogNear; RenderSettings.fogEndDistance = fogFar; RenderSettings.fogDensity = fogDensity;
            RenderSettings.ambientMode = ambientMode; RenderSettings.ambientSkyColor = ambientSky; RenderSettings.ambientEquatorColor = ambientMid; RenderSettings.ambientGroundColor = ambientLow;
        }
        void OnDestroy() { done = null; if (!built) return; gate = shrine = tide = null; sunkHome.Clear(); Dispose(); } // the scene is closing: the models go with it
    }
}
