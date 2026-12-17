// Planting and cloth: alpine firs, spruce boughs, hanging wisteria, silk standards and the mist in
// the ravines. Ported from nocturne-vale.js. The movement happens in the shaders.
using System;
using System.Collections.Generic;
using UnityEngine;
using static System.Math;
using static Agora.View.CourtMath;

namespace Agora.View
{
    public sealed partial class CourtBuilder
    {
        public readonly CourtGeo Vines = new CourtGeo(), Boughs = new CourtGeo(), Silk = new CourtGeo(), Ravine = new CourtGeo();

        void BuildVale() { BuildFirs(); BuildVines(); BuildSilk(); BuildRavineMist(); }

        void BuildFirs()
        {
            var R = new CourtRandom(352); double Rnd() => R.Next(); var tree = new CourtGeo();
            int V(double x, double y, double z, double shade)
            { int k = tree.Vert(x, y, z, Vector3.up); tree.C[k] = CourtGeo.Pack(new Color((float)(.026 * shade), (float)(.081 * shade), (float)(.101 * shade))); return k; }
            int levels = Lite ? 4 : 6, twigs = Lite ? 4 : 6;
            for (int j = 0; j < levels; j++)
            {
                double f = j / (double)levels, low = f * .8 + .08; int top = V(0, Min(1.03, low + .33), 0, 1.3 - .36 * f), first = top + 1;
                for (int k = 0; k < twigs * 2; k++)
                {
                    double a = (k + .19 * Rnd()) * PI / twigs + j * 2.4, r = (k % 2 != 0 ? .185 : .098) * (1 - f * .79) * (.74 + Rnd() * .45);
                    double y = low + Rnd() * .084 + (k % 2 != 0 ? -.041 : .078); V(Cos(a) * r, y, Sin(a) * r, .21 + .91 * Rnd());
                }
                for (int k = 0; k < twigs * 2; k++) tree.Tri(top, first + (k + 1) % (twigs * 2), first + k);
            }
            int start = V(0, -.17, 0, .25); for (int k = 0; k < 5; k++) V(.026 * Cos(k * Tau / 5), .27, .026 * Sin(k * Tau / 5), .24);
            for (int k = 0; k < 5; k++) tree.Tri(start, start + k + 1, start + (k + 1) % 5 + 1);
            tree.Smooth();
            var sites = new List<double[]>(); var near = new List<double[]>();
            foreach (int side in Sides)
            {
                for (int i = 0; i < (Lite ? 65 : 130); i++)
                { double x = side * (Rnd() * 22), z = -21 + Rnd() * 6, y = Ranges[2].Height(x, z); if (y > -.7) sites.Add(new[] { x, y - .06, z, .27 + Rnd() * 1.25 }); }
                for (int i = 0; i < (Lite ? 18 : 43); i++) { double x = side * (12.8 + Rnd() * 4.5), z = -12.7 + Rnd() * 17; near.Add(new[] { x, Bank(x, z) - .16, z, 1.25 + Rnd() * 3.43 }); }
                int c = 0;
                foreach (double z in new[] { -5.3, -2.2, 1.1, 4 })
                { double x = side * (6.7 + .4 * (c++ % 2)); near.Add(new[] { x, .18, z, 3.55 + Rnd() * .65 }); near.Add(new[] { x + side * .36, .05, z + .27, 2.54 + Rnd() * .24 }); }
            }
            int far = sites.Count; sites.AddRange(near); var forest = Night.Material("fir");
            for (int i = 0; i < sites.Count; i++)
            {
                var p = sites[i]; double h = p[3], w = (i >= far ? .68 : 1.05) * h; int o = forest.P.Count;
                Quaternion q = EulerXYZ(Rnd() * .08, Rnd() * Tau, Rnd() * .09 - .045); forest.Add(tree, At(p[0], p[1], p[2]).V, q, At(w, h, w).V, .02);
                float shade = Mathf.Sqrt((float)(.38 + Rnd() * .7)); // colours are stored as square roots
                for (int k = o; k < forest.C.Count; k++) { Color c = forest.C[k]; forest.C[k] = new Color(c.r * shade, c.g * shade, c.b * shade, 1); }
            }
            // Needle boughs grow round each near crown.
            int whorls = Lite ? 9 : 13, branches = Lite ? 5 : 8;
            foreach (var p in near) for (int j = 0; j < whorls; j++) for (int k = 0; k < branches; k++)
            {
                double f = j / (double)whorls, h = p[3], reach = (.216 + .097 * Rnd()) * h * (1 - .84 * f); Vector3 at = At(p[0], p[1] + h * (.192 + .80 * f + Rnd() * .056), p[2]).V;
                double rx = (Rnd() - .5) * 1.34, ry = k * Tau / branches + j * 2.42 + Rnd() * .53; Quaternion q = EulerYXZ(rx, ry, Rnd() * .37 - .29 + .53 * f);
                Vector3 s = At(reach, reach * (.44 + .34 * Rnd()), reach).V; int o = Boughs.P.Count; double phase = at.x + at.y * 2 + at.z * .34, tone = .21 * Cos(at.y * 24 + at.z);
                for (int c = 0; c < 4; c++)
                { float u = c & 1, v = c >> 1; Boughs.Vert(at + q * Vector3.Scale(new Vector3(u, v - .8f, 0), s), Vector3.up, new Vector4(u, v, (float)phase, (float)(.4 + tone)), new Vector4((float)reach, 0)); }
                Boughs.Tri(o, o + 1, o + 2); Boughs.Tri(o + 1, o + 3, o + 2);
            }
        }

        void BuildVines()
        {
            int per = Lite ? 3 : 5, cols = Lite ? 4 : 8, rows = Lite ? 4 : 7, i = 0; var sheet = CourtGeo.Plane(1, 1, cols, rows);
            for (int k = 0; k < sheet.P.Count; k++)
            { double x = sheet.P[k].x, t = .5 - sheet.P[k].y; sheet.P[k] = At(x, .10 - t, .25 * Min(1, t * 4) - x * x * .65 + .03 * Sin(x * 7 + t * 8)).V; }
            foreach (var v in vines) for (int k = 0; k < per; k++, i++)
            {
                double x = v[0], y = v[1], z = v[2], r = v[3], a = k * Tau / per + 2.418 * (i / per) + .73 * x, radius = r * (.65 + .19 * Sin(i * 2.4)), length = r * (1.73 + .64 * Sin(i * 1.8));
                Vector3 at = At(x + Sin(a) * radius, y + .22 + .045 * Cos(i), z + Cos(a) * radius).V, s = At(r * (Lite ? 2.24 : 1.83), length, r).V; Quaternion q = EulerYXZ(.11, a, .14 * Cos(i * 1.82));
                double seed = at.x * 3.29 + at.y * 11.57 + at.z * 7.91; bool flip = Cos(seed) < 0; int o = Vines.P.Count;
                for (int c = 0; c < sheet.P.Count; c++)
                { Vector4 uv = sheet.A[c]; Vines.Vert(at + q * Vector3.Scale(sheet.P[c], s), Vector3.up, new Vector4(flip ? 1 - uv.x : uv.x, uv.y, (float)(seed % Tau), (float)(.78 + .27 * Sin(seed))), new Vector4((float)r, 0)); }
                foreach (int t in sheet.T) Vines.T.Add(o + t);
            }
        }

        void BuildSilk()
        {
            int cols = Lite ? 8 : 14, rows = Lite ? 12 : 22;
            foreach (var f in flags)
            {
                var sheet = CourtGeo.Plane(1, 1, cols, rows); int o = Silk.P.Count;
                // The shader hangs the cloth: anchor in the vertex, uv and size in the channels.
                for (int c = 0; c < sheet.P.Count; c++) Silk.Vert(At(f[0], f[1], f[2]).V, Vector3.forward, new Vector4(sheet.A[c].x, sheet.A[c].y, (float)f[3], (float)f[4]), new Vector4((float)f[5], 0));
                foreach (int t in sheet.T) Silk.T.Add(o + t);
            }
        }

        void BuildRavineMist()
        {
            double[][] patches =
            {
                new[] { 0, 1, -12.9, 39, 4.75, 0 }, new[] { 0, 3.05, -22, 61, 5.2, -.044 }, new[] { -16, .55, 0, 40, 4.8, 1.7 }, new[] { 16, .85, 0, 40, 5.2, -1.7 },
                new[] { 0, 1.9, 22, 58, 6.8, 0 }, new[] { 4, 5.1, -28, 65, 3.2, .08 }, new[] { -16, 2.8, -15, 24, 4.8, .15 }, new[] { 17, 2.5, -11, 21, 4.8, -.36 },
            };
            for (int i = 0; i < (Lite ? 5 : patches.Length); i++)
            {
                var p = patches[i]; var g = CourtGeo.Plane(1, 1, 22, 3); Quaternion q = EulerXYZ(0, p[5], 0);
                for (int k = 0; k < g.P.Count; k++) { Vector3 v = g.P[k]; g.P[k] = At(p[0], p[1], p[2]).V + q * Vector3.Scale(new Vector3(v.x, v.y, Mathf.Sin(v.x * 15) * .027f), At(p[3], p[4], p[3]).V); }
                Ravine.Append(g);
            }
        }
    }
}
