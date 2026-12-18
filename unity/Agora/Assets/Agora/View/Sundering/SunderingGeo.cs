// Meshes the arena models could not carry: the slate, the shaft of the well, fish, bells, drifting matter and
// the Hand Beneath the City. Written in web coordinates; Mesh() mirrors z and turns the winding to match.
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Agora.View
{
    /// <summary>The web game's generator, so the same seed gives the same ruin.</summary>
    public sealed class SunderingRandom
    {
        uint s; public SunderingRandom(uint seed) { s = seed; }
        public float Next() { unchecked { s = s * 1664525u + 1013904223u; } return (float)(s / 4294967296.0); }
    }

    public sealed class SunderingGeo
    {
        public readonly List<Vector3> P = new List<Vector3>(); public readonly List<Color> C = new List<Color>();
        public readonly List<Vector4> U = new List<Vector4>(), U1 = new List<Vector4>(); readonly List<int> ix = new List<int>();
        public int Add(Vector3 p, Color c) { P.Add(p); C.Add(c); return P.Count - 1; }
        public void Tri(int a, int b, int c) { ix.Add(a); ix.Add(b); ix.Add(c); }
        public void Quad(int a, int b, int c, int d) { Tri(a, b, c); Tri(a, c, d); }
        public static Color Hex(int h, float f = 1) { var c = new Color((h >> 16 & 255) / 255f, (h >> 8 & 255) / 255f, (h & 255) / 255f).linear * f; c.a = 1; return c; }

        public Mesh Mesh(string name, bool normals = true, bool dynamic = false)
        {
            var m = new Mesh { name = name }; if (P.Count > 65000) m.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32;
            if (dynamic) m.MarkDynamic();
            var v = new List<Vector3>(P.Count); foreach (var p in P) v.Add(SunderingDive.Flip(p));
            m.SetVertices(v); if (C.Count == P.Count) m.SetColors(C); if (U.Count == P.Count) m.SetUVs(0, U); if (U1.Count == P.Count) m.SetUVs(1, U1);
            var t = new int[ix.Count]; for (int i = 0; i < t.Length; i += 3) { t[i] = ix[i]; t[i + 1] = ix[i + 2]; t[i + 2] = ix[i + 1]; }
            m.SetTriangles(t, 0); if (normals) m.RecalculateNormals(); m.RecalculateBounds(); return m;
        }

        /// <summary>A camera-facing speck for the Drift shader.</summary>
        public void Speck(Vector3 p, int kind, Vector4 seed, Color c)
        {
            int o = P.Count; for (int k = 0; k < 4; k++) { Add(p, c); U.Add(new Vector4((k & 1) * 2 - 1, (k >> 1) * 2 - 1, kind, 0)); U1.Add(seed); }
            Quad(o, o + 1, o + 3, o + 2);
        }
        /// <summary>A leaning sheet of light from a surface point down to a floor point.</summary>
        public void Shaft(Vector3 top, Vector3 foot, float wide, float power, float seed, Color c)
        {
            int o = P.Count; var across = new Vector3(1, 0, .25f).normalized * wide;
            for (int k = 0; k < 4; k++)
            {
                int s = (k & 1) * 2 - 1, h = k >> 1; Add((h == 1 ? top : foot) + across * s * (h == 1 ? .55f : 1), c);
                U.Add(new Vector4(s, h * 2 - 1, 4, 0)); U1.Add(new Vector4(seed, power, seed * .37f, 0));
            }
            Quad(o, o + 1, o + 3, o + 2);
        }
        public void Box(Vector3 c, Vector3 size, Quaternion r, Color col)
        {
            for (int f = 0; f < 6; f++)
            {
                Vector3 n = f / 2 == 0 ? Vector3.right : f / 2 == 1 ? Vector3.up : Vector3.forward; if (f % 2 == 1) n = -n;
                Vector3 a = f / 2 == 1 ? Vector3.forward : Vector3.up, b = Vector3.Cross(n, a); int o = P.Count;   // right-handed: a x b = n
                foreach (var q in new[] { -a - b, a - b, a + b, -a + b }) Add(c + r * Vector3.Scale(n + q, size * .5f), col);
                Quad(o, o + 1, o + 2, o + 3);
            }
        }
        /// <summary>A turned post: each profile row is height, radius, shade.</summary>
        public void Lathe(float x, float z, float y, float r, float h, Color c, float[][] profile, int sides, float lean, SunderingRandom rng)
        {
            float shift = rng.Next() * 1.7f;
            for (int j = 0; j < profile.Length; j++)
            {
                float u = profile[j][0], a = profile[j][1], f = profile[j].Length > 2 ? profile[j][2] : 1; int first = P.Count;
                for (int k = 0; k < sides; k++) { float n = k * 2 * PI / sides + shift; Add(new Vector3(x + Sin(n) * a * r + lean * u, y + u * h, z + Cos(n) * a * r), Shade(c, f * (.88f + .21f * rng.Next()))); }
                if (j > 0) Bridge(sides, first - sides);
            }
        }
        public static Color Shade(Color c, float f) { c.r *= f; c.g *= f; c.b *= f; return c; }
        public void Bridge(int n, int first) { for (int i = 0; i < n; i++) { int a = first + i, b = first + (i + 1) % n; Quad(a, b, b + n, a + n); } }

        /// <summary>One bevelled slab. uv is the place on the slab, uv1 its centre on the board.</summary>
        public static Mesh Slab(string name, Vector2 half, Vector2 centre, float deep)
        {
            var g = new SunderingGeo(); var rows = new[] { new Vector3(.022f, 0, 1), new Vector3(.004f, -.018f, 1), new Vector3(.0f, -.05f, 1), new Vector3(.012f, -deep, 1) }; int last = -1;
            void Ring(Vector3 r, out int o)
            {
                o = g.P.Count; float w = half.x - r.x, d = half.y - r.x;
                foreach (var q in new[] { new Vector2(-w, -d), new Vector2(-w, d), new Vector2(w, d), new Vector2(w, -d) })
                { g.Add(new Vector3(q.x, r.y, q.y), Color.white); g.U.Add(new Vector4(q.x, q.y)); g.U1.Add(new Vector4(centre.x, centre.y)); }
            }
            Ring(rows[0], out int top); g.Quad(top, top + 1, top + 2, top + 3);
            foreach (var r in rows) { Ring(r, out int o); if (last >= 0) for (int k = 0; k < 4; k++) { int n = (k + 1) % 4; g.Quad(last + k, o + k, o + n, last + n); } Ring(r, out last); }
            return g.Mesh(name);
        }

        /// <summary>A lozenge of silver with a forked tail. It faces along +x.</summary>
        public static Mesh Fish()
        {
            var g = new SunderingGeo(); int[] skin = { 0x2c3937, 0x43656a, 0xbfccc0, 0x748c86, 0x526568, 0x748c86, 0xbfccc0, 0x43656a }; Color fin = Hex(0x627271);
            float[][] rings = { new[] { -.31f, .015f }, new[] { -.20f, .045f }, new[] { -.08f, .072f }, new[] { .132f, .093f }, new[] { .259f, .084f }, new[] { .38f, .052f }, new[] { .461f, .004f } };
            foreach (var r in rings) { int o = g.P.Count; for (int j = 0; j < 8; j++) { float a = j * PI / 4; g.Add(new Vector3(r[0], r[1] * Cos(a), r[1] * .608f * Sin(a)), Hex(skin[j])); } if (o > 0) g.Bridge(8, o - 8); }
            for (int i = 0; i < 6; i++) { int o = g.P.Count; for (int k = 0; k < 4; k++) { float u = (i + (k & 1)) / 3f - 1, v = k >> 1; g.Add(new Vector3(-.30f - v * (.102f + .136f * u * u), u * (.023f + .121f * v), 0), fin); } g.Quad(o, o + 1, o + 3, o + 2); }
            foreach (int d in new[] { -1, 1 })
            {
                int o = g.P.Count; g.Add(new Vector3(.199f, .006f, .046f * d), fin); g.Add(new Vector3(.128f, -.044f, .046f * d), fin); g.Add(new Vector3(.034f, -.043f, .135f * d), fin); g.Tri(o, o + 1, o + 2);
                o = g.P.Count; g.Add(new Vector3(-.186f, d * .04f, 0), fin); g.Add(new Vector3(.066f, d * .06f, 0), fin); g.Add(new Vector3(-.02f, d * .147f, 0), fin); g.Tri(o, o + 1, o + 2);
            }
            return g.Mesh("Silverside");
        }

        public static Mesh Bell(bool lite)
        {
            var g = new SunderingGeo(); var rng = new SunderingRandom(9124); Color blue = Hex(0x6eabb6), lip = Hex(0x92d2c8); int n = lite ? 24 : 36;
            Vector3 Cap(float u, float v) { float a = v * 2 * PI, b = u * 1.88f, r = .72f * Sin(b) * (1 + .052f * u * u * Cos(12 * a)); return new Vector3(r * Cos(a), .69f * Cos(b) + .033f * Pow(u, 5) * Sin(12 * a), r * Sin(a)); }
            blue.a = .1f; for (int i = 0; i <= 10; i++) { int o = g.P.Count; for (int j = 0; j < n; j++) { var c = Color.Lerp(blue, lip, Pow(i / 10f, 8)); c.a = .12f + .8f * Pow(i / 10f, 10); g.Add(Cap(i / 10f, j / (float)n), c); } if (i > 0) g.Bridge(n, o - n); }
            lip.a = .7f;
            for (int j = 0; j < 12; j++)
            {
                float a = j * PI / 6, l = 1.32f + 1.85f * rng.Next(); var at = Cap(1, j / 12f); var side = new Vector3(-Sin(a), 0, Cos(a));
                for (int i = 0; i <= 8; i++)
                {
                    float u = i / 8f, w = .021f * (1 - .91f * u); var p = new Vector3(at.x * (1 - .58f * u) + .038f * Sin(7 * u + j) * u, at.y - l * u, at.z * (1 - .52f * u) + .074f * Sin(9 * u + a) * u);
                    g.Add(p - side * w, lip); g.Add(p + side * w, lip); int o = g.P.Count; if (i > 0) g.Quad(o - 4, o - 3, o - 1, o - 2);
                }
                if (j % 3 != 0) continue;
                for (int i = 0; i <= 16; i++)
                {
                    float u = i / 16f; for (int s = 0; s < 2; s++) { float b = a + 3.1f * u + s * .81f, k = .203f - .13f * u + (s == 0 ? .08f : -.08f) * (1 - u) + .047f * Sin(u * 26 + s * 3); g.Add(new Vector3(k * Cos(b), .23f - u * 1.97f + .049f * s * Sin(u * 33), k * Sin(b)), blue); }
                    int o = g.P.Count; if (i > 0) g.Quad(o - 4, o - 3, o - 1, o - 2);
                }
            }
            return g.Mesh("Glass bell");
        }

        /// <summary>The ribs, courses and burning windows of the well the court falls down. Gate units, round the court.</summary>
        public static Mesh Well(bool lite, SunderingRandom rng, SunderingGeo lamps)
        {
            var g = new SunderingGeo(); int ribs = lite ? 19 : 26;
            void Loc(float x, float y, float z, float w, float h, float d, float a, int col, bool lit)
            {
                var c = Hex(col, .58f + .41f * rng.Next());
                if (lit) lamps.Speck(new Vector3(x, y - SunderingDive.GateCentre.y, z), 5, new Vector4(.55f, 1, rng.Next()), new Color(1, .55f, .2f, 1));
                g.Box(new Vector3(x, y - SunderingDive.GateCentre.y, z), new Vector3(w, h, d), SunderingDive.Ry(a), lit ? Hex(0xffd9a0) : c);
            }
            for (int i = 0; i < ribs; i++)
            {
                float a = 2 * PI * i / ribs, x = Sin(a), z = Cos(a), r = 8.8f + rng.Next() * 2.3f + (z > 0 ? 2 : 0), b = -8 - rng.Next() * 6;
                void Add(float off, float y, float h, float o, float w, float d, int col, bool lit = false) => Loc((r + off) * x + o * z, y, (r + off) * z - o * x, w, h, d, a, col, lit);
                Add(.8f, b - 23, 46, 0, 4.83f, 1.54f, 0x0d1b21); Add(-.26f, b - 20, 40, 0, 1.32f, 1.1f, 0x364642);
                for (int j = -1; j <= 1; j++) Add(-.9f, b - 20, 40, .4f * j, .18f, .22f, 0x364541);
                for (int k = 0; k < 5; k++)
                {
                    float y = -14.1f - k * 7.54f; Add(-.12f, y, 1.12f, 0, 4.21f, 1.28f, 0x2e4542); Add(-.9f, y + .33f, .185f, 0, 4.29f, .5f, 0x786245); Add(-.22f, y - .59f, .56f, 0, 1.97f, 1.53f, 0x2c4040); Add(-.31f, y + .76f, .291f, 0, 1.78f, 1.65f, 0x42423b);
                    if (rng.Next() < .7f) foreach (float j in new[] { 1.014f, 1.284f }) Add(-.29f - .8f, y - 2.09f, .26f + rng.Next() * .74f, j, .073f, .087f, 0xbf6d33, true);
                }
            }
            for (int k = 0; k < 6; k++) for (int j = 0; j < ribs; j++)
            {
                float a = (j + .5f) * 2 * PI / ribs, r = 7.12f + (Cos(a) > .45f ? 2.41f : 0), y = -11.7f - k * 6.9f; if ((k == 0 || k == 2) && rng.Next() < .24f) continue;
                for (int n = 0; n < 2; n++) Loc(Sin(a) * r, y + n * .355f, Cos(a) * r, 2.1f * r * PI / ribs, n == 1 ? .143f : .58f, n == 1 ? .54f : .39f, a, n == 1 ? 0x655437 : 0x29393b, false);
            }
            return g.Mesh("The well of bells");
        }
        public static Mesh Rock()
        {
            var g = new SunderingGeo(); float f = (1 + Sqrt(5)) / 2; var v = new List<Vector3>();
            foreach (int a in new[] { -1, 1 }) foreach (int b in new[] { -1, 1 }) { v.Add(new Vector3(0, a, b * f)); v.Add(new Vector3(a, b * f, 0)); v.Add(new Vector3(b * f, 0, a)); }
            for (int i = 0; i < 12; i++) for (int j = i + 1; j < 12; j++) for (int k = j + 1; k < 12; k++)
            {
                if (Abs((v[i] - v[j]).magnitude - 2) > .01f || Abs((v[i] - v[k]).magnitude - 2) > .01f || Abs((v[k] - v[j]).magnitude - 2) > .01f) continue;
                int o = g.P.Count; bool ok = Vector3.Dot(Vector3.Cross(v[j] - v[i], v[k] - v[i]), v[i]) > 0; foreach (var p in new[] { v[i], ok ? v[j] : v[k], ok ? v[k] : v[j] }) g.Add(p * .44f, Color.white); g.Tri(o, o + 1, o + 2);
            }
            return g.Mesh("Rubble");
        }
    }

    /// <summary>The Hand Beneath the City: a palm under the court and five jointed fingers that close over it.</summary>
    public sealed class SunderingHand
    {
        sealed class Finger
        {
            public int Digit; public float Length, Radius, Splay, A0, A1, A2, L1, L2; public Vector3 Tail; public int N;
            public Vector3[] Local; public float[] Along; public Vector3[] Out; public Mesh Mesh; public Transform Knuckle;
        }
        readonly List<Finger> fingers = new List<Finger>(); public readonly Transform Root; float solvedAge = -1, solvedGrip = -1;
        static float Bump(float d, float w) => Mathf.Exp(-d * d / (w * w));
        static float Ramp(float a, float b, float t) => SunderingDive.S(a, b, t);
        static float Along(float[][] p, float x) { int i = 1; while (i < p.Length - 1 && x > p[i][0]) i++; return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * Ramp(p[i - 1][0], p[i][0], x); }
        static float Basin(float x, float h) => .028f * x * x + .157f * Pow(Max(0, h - 1.53f), 1.58f) - 1.16f * Ramp(-3, -9, h) - .054f * Pow(Min(9, Max(0, -h - 6)), 2) - .98f * Max(0, -h - 15);

        static readonly float[][] Roots = {
            new[] { -6.38f, 6.28f, -1.16f, 10.91f, 1.58f, .428f, .53f, .92f, .78f }, new[] { -2.61f, 7.01f, -.34f, 13.93f, 1.916f, .184f, .32f, .83f, .70f },
            new[] { 1.62f, 7.26f, -.02f, 15.42f, 2.073f, -.074f, .26f, .74f, .63f }, new[] { 5.74f, 6.35f, -.48f, 13.48f, 1.86f, -.343f, .43f, 1.02f, .72f },
            new[] { 5.93f, -1.225f, 1.08f, 10.26f, 2.30f, -1.035f, .274f, .73f, .87f } };
        static readonly float[][] Temple = { new[] { 0, 1, .56f }, new[] { .55f, .91f, .84f }, new[] { .58f, 1.08f, 1.06f }, new[] { .63f, 1.06f, .86f }, new[] { .66f, .78f, .92f }, new[] { .83f, .78f, .78f }, new[] { .84f, .87f, 1.1f }, new[] { 1, .025f, 1.1f } };
        static readonly float[][] Cuff = { new[] { 0, .98f, .33f }, new[] { .056f, 1.04f, .87f }, new[] { .109f, 1.055f, 1.13f }, new[] { .156f, 1.018f, .51f }, new[] { .263f, 1, .93f }, new[] { .732f, 1, .75f }, new[] { .824f, 1.027f, .57f }, new[] { .87f, 1.052f, 1.08f }, new[] { .96f, 1.044f, .75f }, new[] { 1, .994f, .38f } };

        public SunderingHand(Transform parent, Material stone, Material lamp, bool lite)
        {
            Root = new GameObject("The Hand Beneath the City").transform; Root.SetParent(parent, false); var rng = new SunderingRandom(38423);
            Color rock = SunderingGeo.Hex(0x414b4a), limb = SunderingGeo.Hex(0x45514f), bronze = SunderingGeo.Hex(0x886842), black = SunderingGeo.Hex(0x242b30), flame = SunderingGeo.Hex(0xffcc81);
            GameObject Show(string name, Mesh m, Material mat, Transform at) { var o = new GameObject(name); o.transform.SetParent(at, false); o.AddComponent<MeshFilter>().sharedMesh = m; var r = o.AddComponent<MeshRenderer>(); r.sharedMaterial = mat; r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; return o; }
            // The palm, from the forearm in the abyss to the roots of the fingers.
            var heel = new SunderingGeo(); int count = lite ? 60 : 100, rows = lite ? 48 : 83, extension = lite ? 13 : 26; float[] offsets = { -6.54f, -2.49f, 1.88f, 6.03f };
            float[][] widths = { new[] { -15, 5.83f }, new[] { -5.5f, 6.11f }, new[] { -1.4f, 7.46f }, new[] { 2.75f, 8.61f }, new[] { 5.64f, 8.19f }, new[] { 7.21f, 7.79f }, new[] { 8, .09f } };
            for (int j = -extension; j <= rows; j++)
            {
                float u = Max(0, j) / (float)rows, h = j < 0 ? -15 + 25f * j / extension : u * 23 - 15, forearm = Ramp(-15, -35, h), w = Along(widths, h) + 1.38f * forearm;
                for (int i = 0; i < count; i++)
                {
                    float th = i * 2 * PI / count, s = Sin(th), c = Cos(th), x = w * s;
                    float mound = 1.47f * Bump(x - 5.87f, 2.65f) * Bump(h - .41f, 3.38f) + .96f * Bump(x + 5.68f, 2.064f) * Bump(h + .59f, 4.18f);
                    float q = h - 3.32f + .13f * x - .038f * x * x;
                    float furrow = Mathf.Exp(-q * q / .089f) + .86f * Bump(h - 1.63f - .289f * x, .182f) + .84f * Bump(x - 2.69f - .126f * (h - .12f) * (h - .12f), .159f) * Bump(h, 4.72f) + .75f * Bump(x + 2.94f + .091f * (h + .52f) * (h + .52f), .17f) * Bump(h + 1.17f, 4.71f);
                    float life = Bump(Abs(x - 1.93f - .21f * h - .104f * (h + 2.25f) * (h + 2.25f) + .081f * Sin(5 * h)), .295f) * Bump(h + 2.15f, 4.96f) + .62f * Bump(x + 2.1f - .46f * (h + 3.6f), .23f) * Bump(h + 4, 2.21f) + .66f * Bump(h + 5.81f + .27f * Cos(.84f * x) - .111f * x, .232f) * Bump(x + 1.33f, 3.02f);
                    float crag = Sin(14 * th + h * .247f) * Sin(4.26f * h + th * 3) + .64f * Sin(th * 33 - h * 2.9f), pad = 0;
                    foreach (float r in offsets) pad += (.46f + .42f * Ramp(-2, 5, h)) * Bump(x - r * (.69f + .31f * u), 1.267f);
                    float lev = 1.1f * Sin(.22f * x + .9f) + .24f * Cos(1.63f * x), mass = 2.36f + .937f * forearm - .427f * Ramp(2.7f, 7, h) + mound + pad + .136f * crag - .355f * furrow - .45f * life;
                    float shade = (.62f + .32f * (j < 0 ? .53f + .412f * Sin(th * 7 + 2.2f * h) : rng.Next())) * Max(.06f, 1 - .54f * furrow) * (.51f + .49f * pad) * (.38f + .61f * u) * Max(.09f, 1 - .77f * life);
                    heel.Add(new Vector3(x + .089f * crag, h + lev * Ramp(5, 8, h), mass * c + Basin(x, h)), SunderingGeo.Shade(rock, shade));
                }
                if (j > -extension) heel.Bridge(count, (j + extension - 1) * count);
            }
            Show("The continental shelf", heel.Mesh("The continental shelf"), stone, Root);
            string[] names = { "little", "ring", "middle", "index", "thumb" };
            for (int digit = 0; digit < 5; digit++)
            {
                bool thumb = digit == 4; var r = Roots[digit]; int N = lite ? 18 : 28, H = lite ? 44 : 76;
                var f = new Finger { Digit = digit, Length = r[3], Radius = r[4], Splay = r[5], A0 = r[6], A1 = r[7], A2 = r[8], N = N, Tail = new Vector3(r[0], r[1], r[2] + Basin(r[0], r[1])) };
                float f1 = thumb ? .404f : .435f, f2 = f1 + (thumb ? .344f : .333f); f.L1 = f1 * f.Length; f.L2 = f2 * f.Length;
                float[][] profile = { new[] { -.146f, .89f }, new[] { -.077f, 1.05f }, new[] { .031f, 1.09f }, new[] { .159f, .937f }, new[] { .316f, .79f }, new[] { f1 - .047f, .878f }, new[] { f1, .972f }, new[] { f1 + .049f, .861f }, new[] { f1 + .17f, .706f }, new[] { f2 - .038f, .714f }, new[] { f2, .786f }, new[] { f2 + .053f, .714f }, new[] { .902f, .638f }, new[] { .96f, .466f }, new[] { .993f, .245f }, new[] { 1, .003f } };
                var body = new SunderingGeo(); f.Local = new Vector3[N * (H + 1)]; f.Out = new Vector3[f.Local.Length]; f.Along = new float[H + 1];
                for (int j = 0; j <= H; j++)
                {
                    float u = -.138f + 1.138f * j / H, b = Along(profile, u) * f.Radius, bend = Bump(u - f1, .059f) + Bump(u - f2, .04f); f.Along[j] = f.Length * u;
                    for (int i = 0; i < N; i++)
                    {
                        float a = i * 2 * PI / N, c = Cos(a), s = Sin(a), fold = Pow(1 + Sin(213 * u + .666f * Sin(3.6f * a) + .98f * Cos(4 * a)), 3) * .125f * bend;
                        float core = Sin(a * 8 + 3.5f * u + digit) * .063f + .031f * Cos(14 * a + 6 * u + Sin(29 * u)), face = .049f * Sin(16 * a + u * 81 + digit) + .043f * Sin(28 * a + u * 19) + .069f * (rng.Next() - .5f);
                        float recess = Bump(Abs(s) - .522f, .161f) * (.041f + .094f * Bump(u - .4f, .35f)), rad = b * (1 + core + face - .098f * fold - recess), h = (.072f * Sin(4 * a + u * 15) + .045f * Sin(11 * a - 9 * u)) * Min(1, b);
                        f.Local[j * N + i] = new Vector3(s * rad, h, c * rad * (1.036f - .075f * u) + .071f * b * Sin(u * 6.21f));
                        float nail = thumb ? 0 : Ramp(.80f, .85f, u) * Ramp(-.45f, -.75f, c);
                        body.Add(Vector3.zero, SunderingGeo.Shade(Color.Lerp(limb, SunderingGeo.Hex(0x69655e), nail), (.794f + .27f * rng.Next()) * (1 - fold * .54f) * (1 - recess * 3.31f) * (1 + core * 3.4f + face * 2.2f) * (.67f + .31f * u)));
                    }
                    if (j > 0) body.Bridge(N, (j - 1) * N);
                }
                f.Mesh = body.Mesh("Phalanges " + names[digit], false, true); f.Mesh.bounds = new Bounds(Vector3.zero, Vector3.one * 90); Show("Phalanges " + names[digit], f.Mesh, stone, Root);
                f.Knuckle = new GameObject("Joint " + names[digit]).transform; f.Knuckle.SetParent(Root, false);
                // Belfries on the first knuckle, with lit windows, so the hand has a scale.
                var town = new SunderingGeo(); var lit = new SunderingGeo();
                if (digit == 1 || digit == 4)
                {
                    float k = thumb ? 1.14f : .94f, ring = f.Radius * .967f * 1.076f; int n = lite ? 11 : 22; town.Lathe(0, 0, -.41f * k, ring, .97f * k, bronze, Cuff, lite ? 28 : 44, 0, rng);
                    for (int i = 0; i < n; i++)
                    {
                        float a = i * 2 * PI / n, x = Sin(a) * ring, z = Cos(a) * ring; town.Lathe(x, z, -.23f * k, .086f, .63f * k, bronze, new[] { new[] { 0, 1, .58f }, new[] { .23f, 1.3f, 1.04f }, new[] { .79f, 1, .7f }, new[] { 1, 1.5f, 1.25f } }, 5, 0, rng);
                        if (i % 3 != 1) town.Lathe(x * .99f, z * .99f, .407f, .187f, .34f + rng.Next() * .83f, black, Temple, 6, .11f * rng.Next(), rng);
                        if (Cos(a) > .05f) lit.Speck(new Vector3(x * 1.1f, .1f, z * 1.1f), 5, new Vector4(.9f, 1, rng.Next()), flame);
                    }
                }
                for (int i = 0; i < (lite ? 13 : 29); i++)
                {
                    float th = rng.Next() * 2 * PI, w = .122f + rng.Next() * .22f, rad = f.Radius * (.88f + .132f * rng.Next()), x = Sin(th) * rad, z = Cos(th) * rad, h = .33f + 1.36f * Pow(rng.Next(), 2) * (i % 9 == 2 ? 1.57f : 1), y = -.51f + rng.Next() * .82f;
                    town.Lathe(x, z, y, w, h, rng.Next() > .39f ? black : rock, Temple, 6, .146f * Sin(th), rng); if (z > 0) lit.Speck(new Vector3(x, y + h * .36f, z + w * 1.1f), 5, new Vector4(.6f, 1, rng.Next()), flame);
                }
                Show("The last parish " + names[digit], town.Mesh("The last parish"), stone, f.Knuckle); if (lit.P.Count > 0) Show("Windows " + names[digit], lit.Mesh("Windows", false), lamp, f.Knuckle);
                fingers.Add(f);
            }
        }

        static readonly float[] Force = { 0, .083f, .134f, .174f, .261f }, RootBend = { .52f, .69f, .726f, .565f, .521f }, Off = { .036f, .021f, 0, .094f, .051f }, Press = { -.11f, -.043f, .035f, .108f, .16f };
        static readonly float[] Oppose = { .42f, .196f, -.053f, -.34f };

        void Solve(Finger f, float age, float grip)
        {
            int d = f.Digit; bool thumb = d == 4; float force = Ramp(Force[d], 1, grip), off = Off[d];
            float opening = Ramp(.105f + off, .475f + off, age), clench = Ramp(.315f + off, .68f + off, age), follow = Ramp(.392f + off, .733f + off, age), close = Ramp(.509f + off, .795f + off, age), settle = Ramp(.784f, .982f, age);
            float late = (d == 2 ? 1 : .34f) * Ramp(.79f, .932f, age), spring = .054f * Sin(Max(0, age - .655f) * 39) * Mathf.Exp(-Max(0, age - .655f) * 12);
            float spread = thumb ? -.74f - .221f * clench + .22f * force : f.Splay * (.79f + .18f * opening - .38f * clench) + .04f * settle + Press[d] * force;
            float opposing = thumb ? -.803f - .182f * follow - .045f * force : Oppose[d], lift = thumb ? Ramp(.226f, .61f, age) : Ramp(.094f + off, .47f + off, age);
            float hinge = thumb ? -.253f + .266f * lift + .458f * clench - .012f * settle : -.82f + .704f * lift + f.A0 * clench - .041f * settle;
            var q0 = SunderingDive.Rx(PI * .5f) * SunderingDive.Rz(spread) * SunderingDive.Ry(opposing) * SunderingDive.Rx(hinge + RootBend[d] * force);
            var q1 = q0 * SunderingDive.Rx(.062f + (f.A1 + (thumb ? .15f : .025f)) * follow - (thumb ? .015f : .087f) * settle + spring + (thumb ? .195f : .24f) * force);
            var q2 = q1 * SunderingDive.Rx(.078f + (f.A2 + (thumb ? .07f : .19f)) * close - .011f * settle + .203f * late + .11f * force);
            Vector3 j1 = f.Tail + q0 * new Vector3(0, f.L1, 0), j2 = j1 + q1 * new Vector3(0, f.L2 - f.L1, 0);
            f.Knuckle.localPosition = SunderingDive.Flip(j1); f.Knuckle.localRotation = SunderingDive.Flip(q0); float R = f.Radius;
            for (int j = 0; j < f.Along.Length; j++)
            {
                float v = f.Along[j]; Vector3 o = v < f.L1 ? f.Tail + q0 * new Vector3(0, v, 0) : v < f.L2 ? j1 + q1 * new Vector3(0, v - f.L1, 0) : j2 + q2 * new Vector3(0, v - f.L2, 0);
                var q = v < (f.L1 + f.L2) * .5f ? Quaternion.Slerp(q0, q1, Ramp(f.L1 - R * .79f, f.L1 + R * .79f, v)) : Quaternion.Slerp(q1, q2, Ramp(f.L2 - R * .593f, f.L2 + R * .593f, v));
                for (int i = 0; i < f.N; i++) f.Out[j * f.N + i] = SunderingDive.Flip(o + q * f.Local[j * f.N + i]);
            }
            f.Mesh.vertices = f.Out; f.Mesh.RecalculateNormals();
        }

        public void Pose(SunderingGrip g)
        {
            float rise = Ramp(.112f, .584f, g.Rise), curl = Ramp(.34f, .786f, g.Rise), recoil = .31f * Sin(48 * Max(0, g.Rise - .655f)) * Mathf.Exp(-12 * Max(0, g.Rise - .655f)); const float scale = 4.52f;
            var p = new Vector3(-.47f + .3f * rise, (-29.10f + 17.25f * rise + .958f * curl + recoil + .56f * g.Squeeze) * scale / 3.16f - 48 * (1 - Ramp(.24f, .405f, g.U)), -2.18f + 1.09f * rise + .69f * curl);
            Root.localScale = Vector3.one * scale; Root.localPosition = SunderingDive.Flip(p);
            Root.localRotation = SunderingDive.Flip(SunderingDive.Ry(-.093f + .116f * rise - .048f * curl) * SunderingDive.Rx(-PI * .5f - .095f * (1 - rise)) * SunderingDive.Rz(.014f * (1 - rise)));
            if (solvedAge == g.Rise && solvedGrip == g.Squeeze) return;
            foreach (var f in fingers) Solve(f, g.Rise, g.Squeeze); solvedAge = g.Rise; solvedGrip = g.Squeeze;
        }
        public void Dispose() { if (Root) { foreach (var m in Root.GetComponentsInChildren<MeshFilter>(true)) SunderingCourt.Kill(m.sharedMesh); SunderingCourt.Kill(Root.gameObject); } }
    }
}
