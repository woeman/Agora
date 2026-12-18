// Geometry for the Sapphire court, ported from the web game's three.js scenery.
// Everything here is built in the WEB's axes (right-handed, +z toward the player) so the
// measurements match the web source line for line. CourtGeo.ToMesh mirrors z once, at the end;
// mirroring also turns three.js front faces into Unity front faces, so index order is kept.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Agora.View
{
    /// <summary>A double-precision point in web axes.</summary>
    public struct P3
    {
        public double x, y, z;
        public P3(double x, double y, double z) { this.x = x; this.y = y; this.z = z; }
        public static P3 operator +(P3 a, P3 b) => new P3(a.x + b.x, a.y + b.y, a.z + b.z);
        public static P3 operator -(P3 a, P3 b) => new P3(a.x - b.x, a.y - b.y, a.z - b.z);
        public static P3 operator *(P3 a, double s) => new P3(a.x * s, a.y * s, a.z * s);
        public double Length => Math.Sqrt(x * x + y * y + z * z);
        public P3 Unit { get { double l = Length; return l < 1e-12 ? new P3(0, 1, 0) : this * (1 / l); } }
        public static P3 Cross(P3 a, P3 b) => new P3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
        public Vector3 V => new Vector3((float)x, (float)y, (float)z);
    }

    /// <summary>The web scenery's seeded generator, so stones and leaves land in the same places.</summary>
    public sealed class CourtRandom
    {
        uint n;
        public CourtRandom(uint seed) { n = seed; }
        public double Next() { unchecked { n = n * 1664525u + 1013904223u; } return n / 4294967296.0; }
    }

    public static class CourtMath
    {
        public const double Tau = Math.PI * 2;
        public static double Lerp(double a, double b, double t) => a + (b - a) * t;
        public static double Clamp(double x, double a = 0, double b = 1) => Math.Max(a, Math.Min(b, x));
        public static double Smooth(double a, double b, double x) { double t = Clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }
        public static double Fract(double n) => n - Math.Floor(n);
        static double Hash(double a, double b, double seed) => Fract(Math.Sin(a * 127.1 + b * 311.7 + seed * 73.3) * 43758.5453123);
        public static double Noise(double x, double z, double seed = 0)
        {
            double ix = Math.Floor(x), iz = Math.Floor(z), fx = x - ix, fz = z - iz;
            double u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
            return Lerp(Lerp(Hash(ix, iz, seed), Hash(ix + 1, iz, seed), u), Lerp(Hash(ix, iz + 1, seed), Hash(ix + 1, iz + 1, seed), u), v);
        }
        /// <summary>three.js Euler order XYZ. Quaternion products are plain algebra, so they hold in web axes.</summary>
        public static Quaternion EulerXYZ(double rx, double ry, double rz) => Ax(0, rx) * Ax(1, ry) * Ax(2, rz);
        public static Quaternion EulerYXZ(double rx, double ry, double rz) => Ax(1, ry) * Ax(0, rx) * Ax(2, rz);
        static Quaternion Ax(int axis, double a)
        {
            float s = (float)Math.Sin(a / 2), c = (float)Math.Cos(a / 2);
            return axis == 0 ? new Quaternion(s, 0, 0, c) : axis == 1 ? new Quaternion(0, s, 0, c) : new Quaternion(0, 0, s, c);
        }
        /// <summary>An sRGB hex colour as linear light.</summary>
        public static Color Hex(int hex) => new Color(Linear(hex >> 16 & 255), Linear(hex >> 8 & 255), Linear(hex & 255), 1);
        static float Linear(int c) { double v = c / 255.0; return (float)(v <= .04045 ? v / 12.92 : Math.Pow((v + .055) / 1.055, 2.4)); }
    }

    /// <summary>three.js CatmullRomCurve3 (centripetal, open).</summary>
    public sealed class CourtCurve
    {
        readonly P3[] p;
        public CourtCurve(params P3[] points) { p = points; }
        static double Axis(double x0, double x1, double x2, double x3, double d0, double d1, double d2, double w)
        {
            double t1 = ((x1 - x0) / d0 - (x2 - x0) / (d0 + d1) + (x2 - x1) / d1) * d1;
            double t2 = ((x2 - x1) / d1 - (x3 - x1) / (d1 + d2) + (x3 - x2) / d2) * d1;
            return x1 + w * (t1 + w * (-3 * x1 + 3 * x2 - 2 * t1 - t2 + w * (2 * x1 - 2 * x2 + t1 + t2)));
        }
        public P3 Point(double t)
        {
            int l = p.Length; double s = (l - 1) * CourtMath.Clamp(t); int i = Math.Min(l - 2, (int)Math.Floor(s)); double w = s - i;
            P3 b = p[i], c = p[i + 1], a = i > 0 ? p[i - 1] : b * 2 - c, d = i + 2 < l ? p[i + 2] : c * 2 - b;
            double d0 = Math.Sqrt((b - a).Length), d1 = Math.Sqrt((c - b).Length), d2 = Math.Sqrt((d - c).Length);
            if (d1 < 1e-4) d1 = 1; if (d0 < 1e-4) d0 = d1; if (d2 < 1e-4) d2 = d1;
            return new P3(Axis(a.x, b.x, c.x, d.x, d0, d1, d2, w), Axis(a.y, b.y, c.y, d.y, d0, d1, d2, w), Axis(a.z, b.z, c.z, d.z, d0, d1, d2, w));
        }
        public P3 Tangent(double t) => (Point(Math.Min(1, t + 1e-4)) - Point(Math.Max(0, t - 1e-4))).Unit;
        public double Length()
        {
            double sum = 0; P3 last = Point(0);
            for (int i = 1; i <= 200; i++) { P3 q = Point(i / 200.0); sum += (q - last).Length; last = q; }
            return sum;
        }
    }

    /// <summary>Triangle soup in web axes, with the primitives the court is made of.</summary>
    public sealed class CourtGeo
    {
        public readonly List<Vector3> P = new List<Vector3>(), N = new List<Vector3>();
        public readonly List<Vector4> A = new List<Vector4>(), B = new List<Vector4>(); // two free per-vertex channels
        public readonly List<Color32> C = new List<Color32>();
        public readonly List<int> T = new List<int>();
        public static readonly Color32 White = new Color32(255, 255, 255, 255);

        public int Vert(Vector3 p, Vector3 n, Vector4 a = default, Vector4 b = default)
        { P.Add(p); N.Add(n); A.Add(a); B.Add(b); C.Add(White); return P.Count - 1; }
        public int Vert(double x, double y, double z, Vector3 n, double u = 0, double v = 0)
            => Vert(new Vector3((float)x, (float)y, (float)z), n, new Vector4((float)u, (float)v));
        public void Tri(int a, int b, int c) { T.Add(a); T.Add(b); T.Add(c); }

        /// <summary>Colours are stored as square roots, which keeps dark greens and blues smooth in 8 bits. Shaders square them.</summary>
        public static Color32 Pack(Color linear) => new Color(
            Mathf.Sqrt(Mathf.Clamp01(linear.r)), Mathf.Sqrt(Mathf.Clamp01(linear.g)), Mathf.Sqrt(Mathf.Clamp01(linear.b)), 1);

        /// <summary>Turn every triangle to face the same way as its own vertex normals.</summary>
        CourtGeo Face()
        {
            for (int i = 0; i < T.Count; i += 3)
            {
                int a = T[i], b = T[i + 1], c = T[i + 2];
                if (Vector3.Dot(Vector3.Cross(P[b] - P[a], P[c] - P[a]), N[a] + N[b] + N[c]) < 0) { T[i + 1] = c; T[i + 2] = b; }
            }
            return this;
        }
        /// <summary>Area-weighted smooth normals from the index order.</summary>
        public CourtGeo Smooth()
        {
            for (int i = 0; i < N.Count; i++) N[i] = Vector3.zero;
            for (int i = 0; i < T.Count; i += 3)
            {
                int a = T[i], b = T[i + 1], c = T[i + 2]; Vector3 n = Vector3.Cross(P[b] - P[a], P[c] - P[a]);
                N[a] += n; N[b] += n; N[c] += n;
            }
            for (int i = 0; i < N.Count; i++) N[i] = N[i].sqrMagnitude > 1e-20f ? N[i].normalized : Vector3.up;
            return this;
        }
        void Flat(P3 a, P3 b, P3 c, P3 outward)
        {
            P3 n = P3.Cross(b - a, c - a); if (n.Length < 1e-14) return;
            if (n.x * outward.x + n.y * outward.y + n.z * outward.z < 0) { var t = b; b = c; c = t; n = n * -1; }
            Vector3 u = n.Unit.V; int i = Vert(a.V, u); Vert(b.V, u); Vert(c.V, u); Tri(i, i + 1, i + 2);
        }

        public static CourtGeo Box(double w = 1, double h = 1, double d = 1)
        {
            var g = new CourtGeo(); Vector3 s = new Vector3((float)w, (float)h, (float)d) / 2;
            for (int axis = 0; axis < 3; axis++) for (int sign = -1; sign <= 1; sign += 2)
            {
                Vector3 n = Vector3.zero, u = Vector3.zero, v = Vector3.zero;
                n[axis] = sign; u[(axis + 1) % 3] = 1; v[(axis + 2) % 3] = 1;
                int i = g.P.Count;
                for (int k = 0; k < 4; k++) g.Vert(Vector3.Scale(n + u * ((k & 1) * 2 - 1) + v * ((k >> 1) * 2 - 1), s), n);
                g.Tri(i, i + 1, i + 2); g.Tri(i + 1, i + 3, i + 2);
            }
            return g.Face();
        }
        public static CourtGeo Cylinder(double top, double bottom, double h, int seg, bool open = false)
        {
            var g = new CourtGeo(); double slope = (bottom - top) / h;
            for (int i = 0; i <= seg; i++)
            {
                double a = i * CourtMath.Tau / seg, s = Math.Sin(a), c = Math.Cos(a); Vector3 n = new P3(s, slope, c).Unit.V;
                g.Vert(s * top, h / 2, c * top, n); g.Vert(s * bottom, -h / 2, c * bottom, n);
                if (i > 0) { int k = i * 2; g.Tri(k - 2, k - 1, k); g.Tri(k - 1, k + 1, k); }
            }
            if (!open) foreach (int sign in new[] { -1, 1 })
            {
                double r = sign > 0 ? top : bottom; if (r < 1e-6) continue;
                Vector3 n = Vector3.up * sign; int o = g.Vert(0, sign * h / 2, 0, n);
                for (int i = 0; i <= seg; i++)
                {
                    double a = i * CourtMath.Tau / seg; g.Vert(Math.Sin(a) * r, sign * h / 2, Math.Cos(a) * r, n);
                    if (i > 0) g.Tri(o, o + i, o + i + 1);
                }
            }
            return g.Face();
        }
        public static CourtGeo Sphere(double r, int w, int h)
        {
            var g = new CourtGeo();
            for (int j = 0; j <= h; j++) for (int i = 0; i <= w; i++)
            {
                double a = i * CourtMath.Tau / w, b = j * Math.PI / h; var n = new P3(-Math.Cos(a) * Math.Sin(b), Math.Cos(b), Math.Sin(a) * Math.Sin(b));
                g.Vert((n * r).V, n.V, new Vector4(i / (float)w, 1 - j / (float)h));
                if (i > 0 && j > 0) { int k = j * (w + 1) + i, u = k - w - 1; g.Tri(u - 1, u, k - 1); g.Tri(u, k, k - 1); }
            }
            return g.Face();
        }
        public static CourtGeo Octahedron()
        {
            var g = new CourtGeo();
            for (int k = 0; k < 8; k++)
            {
                var x = new P3((k & 1) * 2 - 1, 0, 0); var y = new P3(0, (k & 2) - 1, 0); var z = new P3(0, 0, (k & 4) / 2 - 1);
                g.Flat(x, y, z, x + y + z);
            }
            return g;
        }
        public static CourtGeo Icosahedron(int detail)
        {
            double t = (1 + Math.Sqrt(5)) / 2;
            var v = new[] { new P3(-1, t, 0), new P3(1, t, 0), new P3(-1, -t, 0), new P3(1, -t, 0), new P3(0, -1, t), new P3(0, 1, t),
                new P3(0, -1, -t), new P3(0, 1, -t), new P3(t, 0, -1), new P3(t, 0, 1), new P3(-t, 0, -1), new P3(-t, 0, 1) };
            int[] f = { 0,11,5, 0,5,1, 0,1,7, 0,7,10, 0,10,11, 1,5,9, 5,11,4, 11,10,2, 10,7,6, 7,1,8, 3,9,4, 3,4,2, 3,2,6, 3,6,8, 3,8,9, 4,9,5, 2,4,11, 6,2,10, 8,6,7, 9,8,1 };
            var g = new CourtGeo();
            for (int i = 0; i < 60; i += 3)
            {
                P3 a = v[f[i]].Unit, b = v[f[i + 1]].Unit, c = v[f[i + 2]].Unit;
                if (detail == 0) { g.Flat(a, b, c, a + b + c); continue; }
                P3 ab = (a + b).Unit, bc = (b + c).Unit, ca = (c + a).Unit;
                foreach (var q in new[] { (a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca) })
                { int k = g.Vert(q.Item1.V, q.Item1.V); g.Vert(q.Item2.V, q.Item2.V); g.Vert(q.Item3.V, q.Item3.V); g.Tri(k, k + 1, k + 2); }
            }
            return g.Face();
        }
        /// <summary>A ring in the xy plane, as TorusGeometry.</summary>
        public static CourtGeo Torus(double radius, double tube, int radial, int tubular)
        {
            var g = new CourtGeo();
            for (int j = 0; j <= radial; j++) for (int i = 0; i <= tubular; i++)
            {
                double u = i * CourtMath.Tau / tubular, v = j * CourtMath.Tau / radial;
                var n = new P3(Math.Cos(v) * Math.Cos(u), Math.Cos(v) * Math.Sin(u), Math.Sin(v));
                g.Vert((new P3(Math.Cos(u), Math.Sin(u), 0) * radius + n * tube).V, n.V);
                if (i > 0 && j > 0) { int k = j * (tubular + 1) + i, o = k - tubular - 1; g.Tri(o - 1, o, k - 1); g.Tri(o, k, k - 1); }
            }
            return g.Face();
        }
        public static CourtGeo Annulus(double inner, double outer, int seg)
        {
            var g = new CourtGeo();
            for (int i = 0; i <= seg; i++)
            {
                double a = i * CourtMath.Tau / seg, c = Math.Cos(a), s = Math.Sin(a);
                g.Vert(c * inner, s * inner, 0, Vector3.forward); g.Vert(c * outer, s * outer, 0, Vector3.forward);
                if (i > 0) { int k = i * 2; g.Tri(k - 2, k - 1, k); g.Tri(k - 1, k + 1, k); }
            }
            return g.Face();
        }
        /// <summary>A grid in the xy plane facing +z. A.xy carries the uv.</summary>
        public static CourtGeo Plane(double w, double h, int cols, int rows)
        {
            var g = new CourtGeo();
            for (int j = 0; j <= rows; j++) for (int i = 0; i <= cols; i++)
            {
                double u = i / (double)cols, v = 1 - j / (double)rows;
                g.Vert((u - .5) * w, (v - .5) * h, 0, Vector3.forward, u, v);
                if (i > 0 && j > 0) { int k = j * (cols + 1) + i, o = k - cols - 1; g.Tri(o - 1, k - 1, o); g.Tri(k - 1, k, o); }
            }
            return g;
        }
        /// <summary>A grid lying flat, facing up, as PlaneGeometry turned by -90 degrees about x.</summary>
        public static CourtGeo Ground(double w, double d, int cols, int rows)
        {
            var g = Plane(w, d, cols, rows);
            for (int i = 0; i < g.P.Count; i++) { var p = g.P[i]; g.P[i] = new Vector3(p.x, 0, -p.y); g.N[i] = Vector3.up; }
            return g;
        }
        public static CourtGeo Disc(double r, int seg)
        {
            var g = new CourtGeo(); g.Vert(0, 0, 0, Vector3.up, .5, .5);
            for (int i = 0; i <= seg; i++)
            {
                double a = i * CourtMath.Tau / seg, c = Math.Cos(a), s = Math.Sin(a);
                g.Vert(c * r, 0, s * r, Vector3.up, .5 + c / 2, .5 + s / 2); if (i > 0) g.Tri(0, i, i + 1);
            }
            return g.Face();
        }
        public static CourtGeo Tube(CourtCurve curve, int seg, double radius, int radial)
        {
            var g = new CourtGeo(); P3 side = new P3(0, 0, 1);
            for (int i = 0; i <= seg; i++)
            {
                double t = i / (double)seg; P3 c = curve.Point(t), d = curve.Tangent(t);
                // Carry the previous side vector along, so the tube never twists.
                P3 s = side - d * (side.x * d.x + side.y * d.y + side.z * d.z);
                if (s.Length < 1e-3) s = P3.Cross(d, Math.Abs(d.y) < .9 ? new P3(0, 1, 0) : new P3(1, 0, 0));
                side = s.Unit; P3 up = P3.Cross(d, side);
                for (int j = 0; j <= radial; j++)
                {
                    double a = j * CourtMath.Tau / radial; P3 n = side * Math.Cos(a) + up * Math.Sin(a);
                    g.Vert((c + n * radius).V, n.V, new Vector4((float)t, j / (float)radial));
                    if (i > 0 && j > 0) { int k = i * (radial + 1) + j, o = k - radial - 1; g.Tri(o - 1, o, k - 1); g.Tri(o, k, k - 1); }
                }
            }
            return g.Face();
        }

        /// <summary>A bevelled band between two matching outlines, extruded along z: arches, vaults and archivolts.</summary>
        public static CourtGeo Band(IList<Vector2> outer, IList<Vector2> inner, double depth, double bevel, bool centred)
        {
            var g = new CourtGeo(); int n = outer.Count; double z0 = centred ? -depth / 2 : 0, z1 = z0 + depth;
            P3 At(Vector2 p, double z) => new P3(p.x, p.y, z);
            var oo = new Vector2[n]; var ii = new Vector2[n];
            for (int i = 0; i < n; i++) { Vector2 d = (outer[i] - inner[i]).normalized * (float)bevel; oo[i] = outer[i] + d; ii[i] = inner[i] - d; }
            void Quad(P3 a, P3 b, P3 c, P3 d, P3 o) { g.Flat(a, b, c, o); g.Flat(a, c, d, o); }
            for (int i = 1; i < n; i++)
            {
                int j = i - 1; Vector2 m = ((outer[i] + outer[j]) - (inner[i] + inner[j])).normalized; P3 o = new P3(m.x, m.y, 0), f = new P3(0, 0, 1);
                Quad(At(outer[j], z1 + bevel), At(outer[i], z1 + bevel), At(inner[i], z1 + bevel), At(inner[j], z1 + bevel), f);
                Quad(At(outer[j], z0 - bevel), At(outer[i], z0 - bevel), At(inner[i], z0 - bevel), At(inner[j], z0 - bevel), f * -1);
                Quad(At(oo[j], z0), At(oo[i], z0), At(oo[i], z1), At(oo[j], z1), o);
                Quad(At(ii[j], z0), At(ii[i], z0), At(ii[i], z1), At(ii[j], z1), o * -1);
                if (bevel <= 0) continue;
                Quad(At(oo[j], z1), At(oo[i], z1), At(outer[i], z1 + bevel), At(outer[j], z1 + bevel), o + f);
                Quad(At(oo[j], z0), At(oo[i], z0), At(outer[i], z0 - bevel), At(outer[j], z0 - bevel), o - f);
                Quad(At(ii[j], z1), At(ii[i], z1), At(inner[i], z1 + bevel), At(inner[j], z1 + bevel), f - o);
                Quad(At(ii[j], z0), At(ii[i], z0), At(inner[i], z0 - bevel), At(inner[j], z0 - bevel), (f + o) * -1);
            }
            foreach (int e in new[] { 0, n - 1 })
                Quad(At(oo[e], z0), At(ii[e], z0), At(ii[e], z1), At(oo[e], z1), new P3(0, -1, 0));
            return g;
        }
        static Vector2 V(double x, double y) => new Vector2((float)x, (float)y);
        static List<Vector2> LancetLine(double w, double peak, int seg)
        {
            var l = new List<Vector2> { V(-w, 0), V(-w, .42) }; double k = peak > .97 ? .76 : .72;
            void Quadratic(Vector2 a, Vector2 b, Vector2 c) { for (int i = 1; i <= seg; i++) { float t = i / (float)seg, u = 1 - t; l.Add(u * u * a + 2 * u * t * b + t * t * c); } }
            Quadratic(V(-w, .42), V(-w, k), V(0, peak)); Quadratic(V(0, peak), V(w, k), V(w, .42));
            l.Add(V(w, 0)); return l;
        }
        /// <summary>The pointed gothic opening used for vaults, lanterns and niches.</summary>
        public static CourtGeo Lancet(int seg) => Band(LancetLine(.5, 1, seg), LancetLine(.427, .94, seg), .115, .006, false);

        /// <summary>Append a copy of a shape, placed by position, rotation and scale in web axes.</summary>
        public void Add(CourtGeo g, Vector3 at, Quaternion q, Vector3 s, double wind = 0, Color32? tint = null)
        {
            int o = P.Count; Color32 c = tint ?? White; bool flip = s.x * s.y * s.z < 0;
            Vector3 inv = new Vector3(Safe(s.x), Safe(s.y), Safe(s.z));
            for (int i = 0; i < g.P.Count; i++)
            {
                Vector3 p = q * Vector3.Scale(g.P[i], s);
                P.Add(at + p); N.Add((q * Vector3.Scale(g.N[i], inv)).normalized);
                // A.x is how far this vertex swings in the wind: zero for stone.
                A.Add(new Vector4((float)wind * p.y, 0, 0, 0)); B.Add(Vector4.zero); C.Add(tint.HasValue ? c : g.C[i]);
            }
            for (int i = 0; i < g.T.Count; i += 3)
            { T.Add(o + g.T[i]); T.Add(o + g.T[i + (flip ? 2 : 1)]); T.Add(o + g.T[i + (flip ? 1 : 2)]); }
        }
        static float Safe(float v) => Mathf.Abs(v) < 1e-5f ? 1e5f : 1 / v;
        /// <summary>Append another mesh as it stands, keeping its channels.</summary>
        public void Append(CourtGeo g)
        {
            int o = P.Count; P.AddRange(g.P); N.AddRange(g.N); A.AddRange(g.A); B.AddRange(g.B); C.AddRange(g.C);
            foreach (int i in g.T) T.Add(o + i);
        }
        public CourtGeo Move(double x, double y, double z) { var d = new Vector3((float)x, (float)y, (float)z); for (int i = 0; i < P.Count; i++) P[i] += d; return this; }
        public CourtGeo Turn(Quaternion q) { for (int i = 0; i < P.Count; i++) { P[i] = q * P[i]; N[i] = q * N[i]; } return this; }

        /// <summary>Mirror z into Unity's axes and upload. Frees the managed copy unless the mesh is animated.</summary>
        public Mesh ToMesh(string name, bool channels = false, bool dynamic = false)
        {
            var p = new Vector3[P.Count]; var n = new Vector3[P.Count];
            for (int i = 0; i < p.Length; i++) { p[i] = new Vector3(P[i].x, P[i].y, -P[i].z); n[i] = new Vector3(N[i].x, N[i].y, -N[i].z); }
            var m = new Mesh { name = name, indexFormat = p.Length > 65000 ? IndexFormat.UInt32 : IndexFormat.UInt16, hideFlags = HideFlags.DontSave };
            m.SetVertices(p); m.SetNormals(n); m.SetColors(C); m.SetUVs(0, A); if (channels) m.SetUVs(1, B);
            m.SetTriangles(T, 0); m.RecalculateBounds(); if (!dynamic) m.UploadMeshData(true); return m;
        }
    }

    /// <summary>Collects every stone, jewel and leaf into one mesh per material.</summary>
    public sealed class CourtBatcher
    {
        public readonly Dictionary<string, CourtGeo> Shapes = new Dictionary<string, CourtGeo>(), Baked = new Dictionary<string, CourtGeo>();
        public int Count;
        public CourtGeo Material(string key) { if (!Baked.TryGetValue(key, out var g)) Baked[key] = g = new CourtGeo(); return g; }
        public void Put(CourtGeo shape, string mat, double x, double y, double z, double sx = 1, double sy = double.NaN, double sz = double.NaN,
            double rx = 0, double ry = 0, double rz = 0, double wind = 0, int tint = -1)
            => PutQ(shape, mat, new P3(x, y, z), CourtMath.EulerXYZ(rx, ry, rz), sx, sy, sz, wind, tint);
        public void Put(string shape, string mat, double x, double y, double z, double sx = 1, double sy = double.NaN, double sz = double.NaN,
            double rx = 0, double ry = 0, double rz = 0, double wind = 0, int tint = -1)
            => Put(Shapes[shape], mat, x, y, z, sx, sy, sz, rx, ry, rz, wind, tint);
        public void PutQ(CourtGeo shape, string mat, P3 at, Quaternion q, double sx, double sy = double.NaN, double sz = double.NaN, double wind = 0, int tint = -1)
        {
            if (double.IsNaN(sy)) sy = sx; if (double.IsNaN(sz)) sz = sx;
            Material(mat).Add(shape, at.V, q, new Vector3((float)sx, (float)sy, (float)sz), wind,
                tint < 0 ? (Color32?)null : CourtGeo.Pack(CourtMath.Hex(tint)));
            Count++;
        }
        public void Box(string mat, double x, double y, double z, double w, double h, double d, double yaw = 0) => Put("block", mat, x, y, z, w, h, d, 0, yaw);
        public void Disk(string mat, double x, double y, double z, double r, double h) => Put("disc", mat, x, y, z, r, h, r);
    }
}
