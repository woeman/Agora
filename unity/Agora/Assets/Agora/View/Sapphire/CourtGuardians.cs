// The two silver guardians on the gateposts, part of the Nocturne dressing.
// Ported from bestiary/js/nocturne-guardians.js.
using System;
using System.Collections.Generic;
using UnityEngine;
using static System.Math;
using static Agora.View.CourtMath;

namespace Agora.View
{
    public sealed partial class CourtBuilder
    {
        // ---- the silver guardians on the gateposts; local +x is the beak ----
        void BuildGuardians()
        {
            int n = Lite ? 6 : 10; var parts = new Dictionary<string, CourtGeo>();
            CourtGeo Part(string k) { if (!parts.TryGetValue(k, out var g)) parts[k] = g = new CourtGeo(); return g; }
            var ball = CourtGeo.Sphere(1, n, n - 2); var cube = CourtGeo.Box();
            void Oval(string k, double x, double y, double z, double sx, double sy, double sz, double angle = 0) => Part(k).Add(ball, At(x, y, z).V, EulerXYZ(0, 0, angle), At(sx, sy, sz).V);
            void Plinth(double y, double w, double h, double d, string k) => Part(k).Add(cube, At(0, y, 0).V, Quaternion.identity, At(w, h, d).V);
            // Tapered elliptical sections swept along a path: x, y, z, radius, depth for each section.
            void Carve(string k, params double[] p)
            {
                var g = new CourtGeo(); int c = p.Length / 5;
                for (int i = 0; i < c; i++)
                {
                    int a = Math.Max(0, i - 1) * 5, b = Math.Min(c - 1, i + 1) * 5, o = i * 5; double angle = Atan2(p[b + 1] - p[a + 1], p[b] - p[a]);
                    for (int j = 0; j <= n; j++)
                    {
                        double t = j * Tau / n, h = Cos(t) * p[o + 3]; g.Vert(p[o] - h * Sin(angle), p[o + 1] + h * Cos(angle), p[o + 2] + Sin(t) * p[o + 4], Vector3.up);
                        int v = i * (n + 1) + j; if (j < n && i > 0) { g.Tri(v - n - 1, v - n, v); g.Tri(v - n, v + 1, v); }
                    }
                }
                Part(k).Append(g.Smooth());
            }
            Plinth(.046, 1.54, .09, .73, "basalt"); Plinth(.103, 1.43, .035, .68, "silver"); Plinth(.145, 1.35, .06, .62, "lapis"); Plinth(.19, 1.49, .045, .68, "bronze");
            Carve("guardian", -.65, .44, 0, 0, 0, -.51, .52, 0, .23, .21, -.27, .57, 0, .24, .26, .03, .58, 0, .20, .21, .29, .65, 0, .28, .265, .43, .83, 0, .24, .2, .46, 1.01, 0, .19, .16, .51, 1.14, 0, .175, .15, .6, 1.23, 0, 0, 0);
            Oval("guardian", .52, 1.18, 0, .21, .17, .16);
            Carve("bronze", .62, 1.17, 0, .095, .117, .77, 1.16, 0, .064, .07, .825, 1.13, 0, .039, .04, .82, 1.045, 0, 0, 0);
            foreach (int side in Sides)
            {
                double z = side * .16;
                Oval("guardian", -.38, .475, z, .24, .254, .139, -.4); Oval("guardian", -.27, .275, z, .233, .067, .126);
                Carve("guardian", .31, .73, z, .12, .11, .35, .53, z, .077, .085, .42, .32, z, .061, .064, .48, .258, z, .05, .062);
                Oval("guardian", .50, .269, z, .122, .061, .09); for (int j = -1; j <= 1; j++) Oval("guardian", .582, .247, z + .046 * j, .065, .04, .03);
                Oval("basalt", .617, 1.211, z * .80, .047, .031, .022, .22); Oval("opal", .624, 1.21, z * .88, .024, .018, .013); Oval("guardian", .58, 1.26, z * .72, .105, .03, .035, -.25);
                Carve("guardian", .49, 1.26, z * .59, .068, .044, .425, 1.315, z * .65, .05, .03, .337, 1.405, z * .76, 0, 0);
                for (int tier = 0; tier < (Lite ? 2 : 3); tier++)
                {
                    int count = Lite ? 6 : 9;
                    for (int j = 0; j < count; j++)
                    {
                        double t = j / (count - 1.0), len = 1 - tier * .25, x = .16 - (.91 + .16 * t) * len, y = .69 + (.19 + 1.03 * t) * len, d = side * (.19 + .061 * tier + .012 * j / count);
                        Carve(tier == 1 ? "tarnish" : "guardian", .238, .65, d, .045, .014, .09, .74 + t * .16, d, .116, .044, (x + .11) / 2, (y + .76) * .5, d, .095, .046, x + .095, y - .044, d, .051, .029, x, y, d, 0, 0);
                    }
                }
                for (int j = 0; j < 5; j++) { double h = 1.16 - j * .068; Carve("guardian", .48, h, z * .92, .05, .04, .39, h - .027, z, .056, .045, .24, h - .023, z, 0, 0); }
            }
            Carve("guardian", -.51, .49, 0, .05, .04, -.67, .46, 0, .038, .035, -.77, .31, 0, .03, .033, -.89, .26, 0, .03, .03, -.97, .37, 0, .014, .015);
            Oval("bronze", -.954, .377, 0, .049, .094, .039, -.42);
            foreach (var p in parts) foreach (int side in Sides) Night.Material(p.Key).Add(p.Value, At(3.4 * side, 3.45, -7.54).V, Quaternion.identity, new Vector3(-side, 1, 1));
        }
    }
}
