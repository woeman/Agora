// Meshes for the moving parts: water, wakes, flames, clouds and mist. Ported from arena-sapphire-fx.js.
// Motion is all in the shaders, driven by one clock, so pausing the clock pauses the court.
using System;
using System.Collections.Generic;
using UnityEngine;
using static System.Math;
using static Agora.View.CourtMath;

namespace Agora.View
{
    /// <summary>One brazier's fire at a moment. The flame, its light and its reflection all use this.</summary>
    public struct CourtBurn
    {
        public float Heat, Stretch, Lean;
        public static CourtBurn At(double seconds, int source)
        {
            double p = source * 2.39996, t = seconds * (.94 + .09 * Cos(p)), wind = Sin(2.4 * t + p) + .4 * Sin(6.8 * t - p * .5);
            double flicker = .42 * Sin(8.1 * t + p + .8 * wind) + .28 * Sin(13.6 * t + 2 * p) + .17 * Cos(17.5 * t + p) + .13 * Sin(4.3 * t - p);
            return new CourtBurn { Heat = (float)(1 + .33 * flicker), Stretch = (float)(1 + .29 * flicker + .08 * Cos(19 * t + 2 * p)), Lean = (float)(.19 * wind + .12 * Sin(10.3 * t + 2 * p)) };
        }
    }

    public sealed partial class CourtBuilder
    {
        public readonly CourtGeo Water = new CourtGeo(), Wakes = new CourtGeo(), Flames = new CourtGeo(), Clouds = new CourtGeo(), Mist = new CourtGeo();

        public void BuildEffects(bool nocturne) { BuildWater(); BuildWakes(); BuildFlames(); BuildClouds(); BuildMist(); if (!nocturne) BuildPlainMotes(); }

        // a: uv, travel, flow. b: direction, speed, depth. colour: r round, g formal.
        void Wet(CourtGeo g, double flow, double speed, double depth, bool round = false, bool formal = false)
        {
            var c = new Color32((byte)(round ? 255 : 0), (byte)(formal ? 255 : 0), 0, 255);
            for (int i = 0; i < g.P.Count; i++) { Vector4 a = g.A[i]; g.A[i] = new Vector4(a.x, a.y, a.y, (float)flow); g.B[i] = new Vector4(0, 1, (float)speed, (float)depth); g.C[i] = c; }
            Water.Append(g);
        }
        void Ribbon(IList<WaterSample> s, double flow, double speed, double depth, bool formal = false)
        {
            int across = flow == 3 ? (Lite ? 2 : 4) : 1, n = s.Count, o = Water.P.Count; var c = new Color32(0, (byte)(formal ? 255 : 0), 0, 255);
            for (int i = 0; i < n; i++)
            {
                var p = s[i]; double w = p.width * (flow == 3 ? 1 : .86 + .14 * Sin(i / Max(1.0, n - 1) * PI)) * .5;
                for (int k = 0; k <= across; k++)
                {
                    double u = k / (double)across, off = (u * 2 - 1) * w; int v = Water.Vert(At(p.x - p.tz * off, p.y, p.z + p.tx * off).V, Vector3.up,
                        new Vector4((float)u, i / (n - 1f), (float)p.along, (float)flow), new Vector4((float)p.tx, (float)p.tz, (float)speed, (float)depth));
                    Water.C[v] = c; if (i > 0 && k > 0) { int q = v - across - 1; Water.Tri(q - 1, q, v - 1); Water.Tri(v - 1, q, v); }
                }
            }
        }
        void BuildWater()
        {
            foreach (int side in Sides)
            {
                Wet(CourtGeo.Ground(.72, 8.44, 2, Lite ? 24 : 48).Move(side * 4.2, -.09, 0), 0, .48, .42, false, true);
                foreach (double z in new[] { -2.75, 0, 2.75 })
                {
                    var s = new List<WaterSample>(); int n = Lite ? 10 : 16; double along = 0;
                    for (int i = 0; i <= n; i++)
                    {
                        double p = i / (double)n, x = side * (4.65 - .45 * Sin(p * PI / 2)), y = .92 - 1.01 * p * p; if (i > 0) along += Sqrt(Pow(x - s[i - 1].x, 2) + Pow(y - s[i - 1].y, 2));
                        s.Add(new WaterSample { x = x, y = y, z = z, width = .38, tx = -side, tz = 0, along = along });
                    }
                    Ribbon(s, 1, 1, .45);
                }
                double fx = side * 2.45; const double fz = -5.3;
                foreach (var b in new[] { new[] { .70, .12 }, new[] { .33, .82 } }) Wet(CourtGeo.Disc(b[0], Lite ? 24 : 40).Move(fx, b[1], fz), 0, .46, .24, true, true);
                int jets = Lite ? 6 : 10;
                for (int i = 0; i < jets; i++)
                {
                    double a = i / (double)jets * Tau; var p = new P3[11];
                    for (int j = 0; j <= 10; j++) { double q = j / 10.0, r = .30 + .36 * q; p[j] = At(fx + Cos(a) * r, .83 + .22 * q - .91 * q * q, fz + Sin(a) * r); }
                    Wet(CourtGeo.Tube(new CourtCurve(p), Lite ? 8 : 14, .016, 4), 2, 1, .46);
                }
                for (int i = 0; i < 3; i++)
                {
                    double a = i * Tau / 3; var p = new P3[13];
                    for (int j = 0; j <= 12; j++) { double q = j / 12.0; p[j] = At(fx + Cos(a) * q * .15, .83 + 2.76 * q * (1 - q), fz + Sin(a) * q * .15); }
                    Wet(CourtGeo.Tube(new CourtCurve(p), Lite ? 10 : 16, .014, 4), 2, 1, .46);
                }
            }
            Wet(CourtGeo.Ground(7.2, .18, Lite ? 24 : 42, 1).Move(0, -.09, 4.25), 0, .45, .28, false, true);
            foreach (var p in pools) Wet(PoolGeo(p, Lite), 0, p.Formal ? .28 : .22, p.Formal ? .66 : .9, true, p.Formal);
            foreach (var r in Routes)
            {
                if (r.Existing) continue;
                Ribbon(r.S, r.Kind == "cascade" ? 1 : 3, r.Speed, r.Kind == "stream" ? .72 : r.Kind == "outlet" ? .42 : .34, r.Formal);
            }
        }
        void BuildWakes()
        {
            void Quad(double x, double y, double z, double yaw, double w, double d, double seed, int kind)
            {
                int o = Wakes.P.Count; Quaternion q = EulerXYZ(0, yaw, 0);
                for (int k = 0; k < 4; k++)
                { float u = k & 1, v = k >> 1; Wakes.Vert(At(x, y, z).V + q * new Vector3((u * 2 - 1) * (float)w, 0, (1 - v * 2) * (float)d), Vector3.up, new Vector4(u, v, (float)seed, kind)); }
                Wakes.Tri(o, o + 1, o + 2); Wakes.Tri(o + 1, o + 3, o + 2);
            }
            int n = 0;
            foreach (var r in Routes) if (r.Kind == "cascade") { var p = r.S[r.S.Count - 1]; double w = r.Width * .82; Quad(p.x, p.y + .032, p.z, 0, w, w * .8, n++ * 1.3, 0); }
            foreach (var c in Contacts) Quad(c.x, c.y + .032, c.z, Atan2(-c.tx, -c.tz), c.radius * .68, c.radius * 1.25, n++ * 1.73, 1);
        }
        void BuildFlames()
        {
            for (int i = 0; i < Braziers.Length; i++) for (int j = 0; j < 3; j++)
            {
                var g = CourtGeo.Plane(1, 1, 4, 10); var b = Braziers[i];
                for (int k = 0; k < g.P.Count; k++) { g.P[k] = At(b[0], b[1], b[2]).V; g.B[k] = new Vector4(i, (float)(i * 2.39996 + j * .87), (float)(j * PI / 3), 0); }
                Flames.Append(g);
            }
        }
        void BuildClouds()
        {
            for (int i = 0; i < (Lite ? 2 : 3); i++)
            {
                var g = CourtGeo.Plane(70, 14, 1, 1).Move(i == 1 ? 7 : 0, 15 + (i == 1 ? -3.2 : i == 2 ? 3.5 : 0), -25 - i * 1.5);
                for (int k = 0; k < g.A.Count; k++) g.A[k] = new Vector4(g.A[k].x, g.A[k].y, i * 3.7f, i == 0 ? .65f : .31f); Clouds.Append(g);
            }
        }
        void BuildMist()
        {
            var at = new List<double[]> { new[] { -5.1, 0, 0, 0, 8.8, 1.45 }, new[] { 5.1, 0, 0, 0, 8.8, 1.45 }, new[] { 0, 0, -8, PI / 2, 14, 2.5 }, new[] { -7.5, 0, -4, 0, 9, 2.5 } };
            if (!Lite) at.AddRange(new[] { new[] { 7.5, 0, -4, 0, 9, 2.5 }, new[] { -4.8, 0, 3.7, PI / 2, 2.2, .8 }, new[] { 4.8, 0, 3.7, PI / 2, 2.2, .8 } });
            at.AddRange(new[] { new[] { -11.1, -.4, -8, 0, 6.2, 1.45 }, new[] { 11.1, -.4, -8, 0, 6.2, 1.45 } });
            if (!Lite) at.AddRange(new[] { new[] { 0, 2.1, -15.1, PI / 2, 4.4, 1.5 }, new[] { .4, -1.3, 12.1, PI / 2, 6, .65 } });
            for (int i = 0; i < at.Count; i++)
            {
                var p = at[i]; var g = CourtGeo.Plane(p[4], p[5], Lite ? 5 : 10, 3).Move(0, p[5] * .5, 0);
                for (int k = 0; k < g.P.Count; k++) { Vector3 v = g.P[k]; v.z = (float)(Sin(v.x / p[4] * Tau + i) * .24); g.P[k] = v; g.A[k] = new Vector4(g.A[k].x, g.A[k].y, i * 1.7f, 0); }
                Mist.Append(g.Turn(EulerXYZ(0, PI / 2 + p[3], 0)).Move(p[0], p[1] - .16, p[2]));
            }
        }
        /// <summary>Spray and embers for the plain court. The Nocturne layer brings its own, denser set.</summary>
        void BuildPlainMotes()
        {
            int n = Lite ? 5 : 10;
            for (int k = 0; k < n; k++)
            {
                foreach (int s in Sides) foreach (double z in new[] { -2.75, 0, 2.75 }) Mote(s * 4.2, -.055, z, 1);
                foreach (var r in Routes) if (r.Kind == "cascade") { var p = r.S[r.S.Count - 1]; Mote(p.x, p.y, p.z, 1); }
                foreach (var b in Braziers) Mote(b[0], b[1] + .2, b[2], 2);
            }
        }
    }

    /// <summary>Ravens over the outer parapets: a passing flock now and then, and a burst from the gateposts at the horn.</summary>
    public sealed class CourtRavens
    {
        readonly int count; readonly List<int> faces = new List<int>(); readonly Vector3[] pts = new Vector3[29], verts; double alarm = double.NegativeInfinity;
        public readonly Mesh Mesh; public bool Visible { get; private set; }
        public CourtRavens(bool lite)
        {
            count = lite ? 4 : 9; var tone = new List<Color>(); Color ink = Hex(0x0c1022), mantle = Hex(0x222e49), edge = Hex(0x647aa0);
            void Tri(int a, int b, int c, Color k) { faces.Add(a); faces.Add(b); faces.Add(c); for (int i = 0; i < 3; i++) tone.Add(k); }
            Tri(0, 1, 2, mantle); Tri(0, 3, 1, ink); Tri(0, 2, 3, ink); Tri(1, 3, 2, ink); Tri(4, 5, 6, ink); Tri(0, 1, 7, edge); Tri(0, 7, 2, mantle); Tri(7, 1, 8, ink); Tri(2, 7, 8, ink);
            for (int j = 0; j < 2; j++)
            {
                int b = 9 + j * 10; Tri(0, b, b + 1, edge); Tri(0, b + 1, 4, mantle); Tri(b, b + 2, b + 1, mantle); Tri(b, b + 3, b + 2, edge); Tri(b + 2, b + 4, b + 1, ink);
                for (int k = 3; k < 9; k++) Tri(b + 2, b + k, b + k + 1, k % 2 != 0 ? ink : mantle);
            }
            verts = new Vector3[faces.Count * count]; var c32 = new Color32[verts.Length]; var tri = new int[verts.Length]; var up = new Vector3[verts.Length];
            for (int i = 0; i < verts.Length; i++) { c32[i] = CourtGeo.Pack(tone[i % faces.Count]); tri[i] = i; up[i] = Vector3.up; }
            Mesh = new Mesh { name = "Court ravens", hideFlags = HideFlags.DontSave }; Mesh.MarkDynamic(); Mesh.vertices = verts; Mesh.normals = up; Mesh.colors32 = c32; Mesh.triangles = tri; Mesh.bounds = new Bounds(new Vector3(0, 5, 6), new Vector3(60, 24, 40));
        }
        public void Scatter(double t) => alarm = t;
        public void Reset() { alarm = double.NegativeInfinity; Visible = false; }
        static Vector3 V(double x, double y, double z) => new Vector3((float)x, (float)y, (float)z);
        public void Fly(double t)
        {
            double elapsed = t - alarm; bool flush = elapsed >= 0 && elapsed < 4.2; double cycle = (double.IsInfinity(alarm) ? t + 2 : elapsed + 12) % 32; int dir = (long)Floor((t + 2) / 32) % 2 != 0 ? 1 : -1;
            double u = flush ? elapsed / 4.2 : cycle / 11; Visible = u >= 0 && u < 1; if (!Visible) return;
            double fade = Min(1, Min(u * 12, (1 - u) * 8)); // the web fades them; here they shrink in and out
            for (int i = 0; i < count; i++)
            {
                double sign = flush ? (i % 2 != 0 ? 1 : -1) : dir, f = i / (double)count, q = Max(0, u - f * .13), h = PI * q;
                double x = sign * (flush ? 1.92 + 14 * q * (.44 + q) : 22 * q - 10), y = (flush ? 1.95 + 5.8 * q : 4.38) + .37 * Sin(i * 81) + .76 * Sin(h) + .11 * Sin(5 * t + i);
                double z = flush ? -6.52 + q * (4.1 + 2.65 * Sin(i * 14)) : -9.58 + .85 * Cos(i * 15) + 1.81 * Sin(h), beat = t * (flush ? 21 : 13.8) + i * 2.4 + Sin(t + i);
                double stroke = (flush ? 1 : .5 + .47 * Sin(2 * t + i)) * (q > 0 ? 1 : .05), arm = .15 + .76 * stroke * Sin(beat), hand = arm - .24 + .67 * stroke * Sin(beat - 1.23);
                Quaternion turn = EulerYXZ(flush ? -.34 : -.11, sign * (PI / 2 - (flush ? .53 : .21) * Cos(h)), sign * (.31 * Cos(h) + .12 * Sin(t + i)));
                pts[0] = V(0, .07, .1); pts[1] = V(-.076, 0, .08); pts[2] = V(.076, 0, .08); pts[3] = V(0, -.052, -.2); pts[4] = V(0, 0, -.13); pts[5] = V(-.115, .025, -.395); pts[6] = V(.115, .025, -.395); pts[7] = V(0, .081, .24); pts[8] = V(0, .018, .36);
                for (int j = 0; j < 2; j++)
                {
                    int b = 9 + j * 10, s = j != 0 ? 1 : -1; double w = .31 * Cos(arm), lift = .31 * Sin(arm); pts[b] = V(s * w, lift, .15); pts[b + 1] = V(s * w * .84, lift, -.17); pts[b + 2] = V(s * w, lift, -.023);
                    for (int k = 0; k <= 6; k++) { double l = .26 + .099 * Sin(k * .79) + (k % 2 != 0 ? -.058 : 0); pts[b + k + 3] = V(s * (w + l * Cos(hand)), lift + l * Sin(hand), .12 - .052 * k - .07 * stroke); }
                }
                float scale = (float)((flush ? .63 : .77) * (1 - .24 * f) * fade); Vector3 at = V(x, y, z);
                for (int k = 0; k < faces.Count; k++) { Vector3 p = at + turn * (pts[faces[k]] * scale); verts[i * faces.Count + k] = new Vector3(p.x, p.y, -p.z); }
            }
            Mesh.vertices = verts;
        }
    }
}
