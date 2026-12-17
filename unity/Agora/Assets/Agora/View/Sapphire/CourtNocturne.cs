// The Nocturne dressing: gilt, enamel and crystal, lanterns, armillary spheres, gothic chapels,
// the eclipse gate's jewels, the star pool's edge, and every glow. Ported from nocturne-court.js.
using System;
using System.Collections.Generic;
using UnityEngine;
using static System.Math;
using static Agora.View.CourtMath;

namespace Agora.View
{
    /// <summary>One turning ring of an armillary sphere.</summary>
    public struct CourtOrbit { public P3 Centre; public double Radius; public int Side, Band; }

    public sealed partial class CourtBuilder
    {
        public readonly CourtGeo Halos = new CourtGeo(), Motes = new CourtGeo();
        public readonly List<CourtOrbit> Orbits = new List<CourtOrbit>();
        readonly List<double[]> vines = new List<double[]>(), flags = new List<double[]>();
        readonly CourtRandom night = new CourtRandom(1442);
        static readonly int[] Petals = { 0x7365d5, 0x9383ff, 0x795ac1, 0xc19bfa, 0xe1cafc, 0x987ee3 }, Greens = { 0x183c4a, 0x2d536c, 0x315f61, 0x182e4a, 0x1f3943, 0x395264 };
        double Rand() => night.Next();

        /// <summary>A camera-facing glow. Centre in the vertex, corner and size in the first channel.</summary>
        void Halo(double x, double y, double z, double r, int colour, double power, double pulse = .1)
        {
            Color32 c = CourtGeo.Pack(Hex(colour)); int o = Halos.P.Count;
            for (int k = 0; k < 4; k++) { Halos.Vert(At(x, y, z).V, Vector3.up, new Vector4((k & 1) * 2 - 1, (k >> 1) * 2 - 1, (float)r, (float)power), new Vector4((float)pulse, 0)); Halos.C[o + k] = c; }
            Halos.Tri(o, o + 1, o + 2); Halos.Tri(o + 1, o + 3, o + 2);
        }
        /// <summary>A drifting speck. Kind: 0 pollen, 1 spray, 2 ember. The shader moves it.</summary>
        void Mote(double x, double y, double z, int kind)
        {
            var seed = new Vector4((float)Rand(), (float)Rand(), (float)Rand(), kind); int o = Motes.P.Count;
            for (int k = 0; k < 4; k++) Motes.Vert(At(x, y, z).V, Vector3.up, new Vector4((k & 1) * 2 - 1, (k >> 1) * 2 - 1), seed);
            Motes.Tri(o, o + 1, o + 2); Motes.Tri(o + 1, o + 3, o + 2);
        }
        void Ring(string m, double x, double y, double z, double r, double w = double.NaN) => Night.Put("ring", m, x, y, z, r, double.IsNaN(w) ? r : w, r);
        void Drum(string m, double x, double y, double z, double r, double h) => Night.Put("round", m, x, y, z, r, h, r);
        void Turret(double x, double y, double z, double r, double h)
        {
            var n = Night; Drum("ashlar", x, y + .22 * h, z, r, h * .45);
            foreach (var f in new[] { new[] { 0, 1.26 }, new[] { .067, 1.10 }, new[] { .414, 1.12 }, new[] { .456, 1.22 } }) Drum("gilt", x, y + h * f[0], z, r * f[1], .027 * h);
            n.Put("spire", "enamel", x, y + .713 * h, z, r * 1.16, .5 * h, r * 1.16);
            for (int j = 0; j < 8; j++)
            {
                double a = j * PI / 4; n.Put("spire", "gilt", x + Cos(a) * r * .95, y + .257 * h, z + Sin(a) * r * .95, .042, h * .37, .042);
                if (j % 2 == 0) n.Put("gem", "gilt", x + Cos(a) * r, y + .5 * h, z + Sin(a) * r, .043, h * .108, .043);
                else n.Put("gem", "lamp", x + Cos(a) * r, y + .23 * h, z + Sin(a) * r, r * .145, h * .115, r * .145);
            }
            n.Put("bead", "gilt", x, y + h * .96, z, .066); n.Put("spire", "gilt", x, y + h * 1.045, z, .035, h * .16, .035);
        }
        void Bloom(double x, double y, double z, double tall)
        {
            int nodes = Lite ? 4 : 6; double lean = Rand() * .17 - .085, phase = Rand() * Tau;
            for (int i = 0; i < nodes; i++)
            {
                double f = i / (double)nodes, a = phase + 2.4 * i, d = .034 * (1 - .69 * f);
                Night.Put("gem", "garden", x + Cos(a) * d + f * lean, y - f * tall, z + Sin(a) * d, d * 1.16, d * 1.77, d * .96, .43, a, .35, 0, Petals[(int)(Rand() * Petals.Length)]);
            }
        }
        void Cascade(double x, double y, double z, double r)
        {
            vines.Add(new[] { x, y, z, r });
            for (int j = 0; j < (Lite ? 8 : 14); j++)
            {
                double a = Rand() * Tau, b = r * (.3 + .7 * Rand()), u = x + b * Cos(a), w = z + .83 * b * Sin(a), v = y + .05 + Rand() * .18;
                Night.Put("gem", "garden", u, v, w, .068, .025, .154, .15 + Rand() * .59, 1.57 - a, .68, 0, Greens[(int)(Rand() * Greens.Length)]);
                if (j % 2 == 0) Bloom(u, v + .027, w, .28 + .42 * Rand());
            }
        }

        void BuildNocturne()
        {
            var b = Night; var s = b.Shapes; int n = Lite ? 6 : 10;
            s["block"] = CourtGeo.Box(); s["round"] = CourtGeo.Cylinder(1, 1, 1, n * 2); s["gem"] = CourtGeo.Octahedron(); s["bead"] = CourtGeo.Icosahedron(0);
            s["ring"] = CourtGeo.Torus(1, .055, 4, n * 3).Turn(EulerXYZ(PI / 2, 0, 0)); s["meridian"] = CourtGeo.Torus(1, .016, 5, Lite ? 48 : 88);
            s["spire"] = CourtGeo.Cylinder(.03, 1, 1, n); s["vault"] = CourtGeo.Lancet(Lite ? 3 : 5);
            // A star sapphire between the opposing ranks.
            Drum("onyx", 0, .054, 0, .213, .022); Ring("gilt", 0, .074, 0, .194); Ring("argent", 0, .076, 0, .156); b.Put("gem", "jewel", 0, .077, 0, .152, .078, .152, 0, PI / 4);
            for (int i = 0; i < 8; i++) { double a = Tau * i / 8; b.Put("bead", "gilt", .175 * Cos(a), .089, .175 * Sin(a), .017); }
            foreach (int side in Sides)
            {
                foreach (double x in new[] { 3.54, 3.79 }) b.Box("gilt", side * x, .076, 0, .024, .023, 8.62);
                for (int k = 0; k < 16; k++)
                {
                    double z = k * .52 - 3.9;
                    foreach (int h in Sides) { b.Put("gem", "argent", 3.675 * side, .069, z + .112 * h, .043, .024, .146, 0, .33 * h); b.Put("gem", "gilt", 3.675 * side, .071, z + .112 * h, .039, .021, .146, 0, -.33 * h); }
                    b.Put("gem", k % 2 != 0 ? "jewel" : "crystal", 3.675 * side, .09, z, .062, .044, .103);
                }
                foreach (double z in new[] { -4.21, 0, 4.21 })
                {
                    double x = side * 3.69; Drum("onyx", x, .066, z, .179, .063); Ring("gilt", x, .103, z, .169); Ring("argent", x, .11, z, .132);
                    for (int k = 0; k < 8; k++) { double a = k * Tau / 8; b.Put("gem", "gilt", x + Cos(a) * .14, .107, z + Sin(a) * .14, .067, .033, .026, 0, -a); }
                    b.Put("gem", "crystal", x, .128, z, .118, .085, .12, 0, PI / 4);
                }
                b.Box("gilt", 0, .059, side * 4.33, 7.53, .023, .027);
                for (int i = -15; i <= 15; i++) b.Put("gem", i % 2 != 0 ? "argent" : "gilt", i * .225, .059, side * 4.33, .11, .025, .046);
            }
            var globe = CourtGeo.Sphere(.236, n * 2, n * 2);
            foreach (int side in Sides)
            {
                double fx = side * 2.45; const double fz = -5.3;
                foreach (var p in new[] { new[] { .823, .21 }, new[] { .762, .235 }, new[] { .394, .85 } }) Ring("gilt", fx, p[1], fz, p[0], .44);
                for (int k = 0; k < 24; k++)
                {
                    double a = k * Tau / 24; b.Put("gem", k % 3 != 0 ? "argent" : "crystal", fx + Cos(a) * .794, .247, fz + Sin(a) * .794, .062, .092, .055, 0, -a);
                    b.Put("gem", "gilt", fx + Cos(a) * .33, .842, fz + Sin(a) * .33, .096, .083, .054, 0, -a);
                }
                b.Put(globe, "moonGlobe", fx, 1.19, fz + .24); Halo(fx, 1.23, fz + .24, .91, 0x488fff, .69);
                for (int i = 0; i < 3; i++) Orbits.Add(new CourtOrbit { Centre = At(fx, 1.19, fz + .24), Radius = .325 + i * .104, Side = side, Band = i });
                foreach (double z in new[] { -2.75, 0, 2.75 })
                {
                    bool big = z == 0; double x = 5.055 * side;
                    b.Box("onyx", x, .97, z, .84, .102, .77); b.Box("gilt", x, 1.026, z, .91, .03, .79); b.Box("enamel", x, 1.063, z, .86, .05, .73);
                    for (int k = 0; k < 2; k++)
                    {
                        double o = (k - .5) * .55;
                        foreach (double ix in new[] { -.33, .33 })
                        { Drum("gilt", x + ix, 1.11, z + o, .095, .08); b.Put("spire", "argent", x + ix, 1.3, z + o, .071, .39, .071); b.Put("gem", "gilt", x + ix, 1.504, z + o, .043, .065, .043); }
                        b.Box("gilt", side * 4.605, .9, z + o, .035, .245, .038);
                    }
                    Drum("onyx", x, 1.118, z, .327, .085); Ring("gilt", x, 1.154, z, .307);
                    // Silver ribs round a cut sapphire lantern.
                    double ht = big ? .62 : .49; Drum("enamel", x, 1.205, z, .247, .108); Ring("gilt", x, 1.245, z, .252);
                    b.Put("gem", "jewel", x, 1.25 + ht * .33, z, .202, .45 * ht, .202, 0, .28); b.Put("round", "crystal", x, 1.25 + ht * .34, z, .089, ht * .51, .089);
                    for (int i = 0; i < 8; i++)
                    {
                        double a = i * Tau / 8; b.Put("vault", "gilt", x + .17 * Sin(a), 1.24, z + .17 * Cos(a), .163, ht * .67, .23, 0, a);
                        b.Put("gem", "argent", x + .156 * Sin(a), 1.24 + ht * .65, z + .156 * Cos(a), .022, .142, .027, 0, a);
                    }
                    Drum("gilt", x, 1.25 + ht * .66, z, .198, .044); b.Put("spire", "enamel", x, 1.25 + ht * .82, z, .199, .34 * ht, .199); b.Put("spire", "gilt", x, 1.25 + ht * 1.07, z, .04, .23, .04);
                    Halo(x, 1.25 + .34 * ht, z, .89, 0x4d9aff, .76); Halo(side * 4.21, .014, z, .625, 0x47cfff, .41); Halo(side * 4.58, .88, z, .41, 0x3cc0ff, .48);
                    for (int k = 0; k < (Lite ? 8 : 22); k++) Mote(4.19 * side, .014, z, 1);
                }
                foreach (var p in Braziers)
                {
                    if (Sign(p[0]) != side) continue;
                    foreach (var r in new[] { new[] { .312, 0 }, new[] { .274, -.14 }, new[] { .236, -.235 } }) Ring("gilt", p[0], p[1] + r[1], p[2], r[0]);
                    for (int i = 0; i < 12; i++) { double a = i * Tau / 12; b.Put("gem", i % 2 != 0 ? "argent" : "gilt", p[0] + .292 * Cos(a), p[1] + .02, p[2] + .292 * Sin(a), .06, .117, .049, 0, -a); }
                    Halo(p[0], p[1] + .2, p[2], .99, 0xff872d, .61, .28); Halo(p[0], p[1] + .19, p[2], .45, 0xffc15a, .66, .19);
                    for (int k = 0; k < (Lite ? 4 : 13); k++) Mote(p[0], p[1] + .09, p[2], 2);
                }
                for (int k = 0; k < (Lite ? 19 : 42); k++) { double x = side * (3.8 + Rand() * 1.9), y = Rand() * .9; Mote(x, y, Rand() * 9 - 4.6, 0); }
            }
            foreach (int side in Sides) SideWing(side);
            foreach (int side in Sides) Garden(side);
            EclipseGate(); PoolEdgeJewels();
        }

        void SideWing(int s)
        {
            var b = Night;
            foreach (double z in new[] { -4.25, -1.49, 1.36, 4.26 })
            { double x = s * 5.09; Drum("onyx", x, .24, z, .38, .38); Ring("gilt", x, .44, z, .387); Cascade(x, .54, z, .39); Cascade(x + s * .51, .50, z - .04, .45); }
            foreach (double z in new[] { -2.75, 0, 2.75 }) { Cascade(s * 5.54, 1.19, z, .33); foreach (int q in Sides) Cascade(s * 5.18, .93, z + q * .457, .23); }
            foreach (double z in new[] { -4.35, -1.15, 2.3 })
            { double x = 6.14 * s, h = z > 1 ? 1.78 : z < -2 ? 3.25 : 2.8; Ring("gilt", x, h, z, .323); Cascade(x, h + .14, z, .47); Cascade(x - .21 * s, h - .22, z, .35); }
            Turret(s * 4.62, 3.88, -7.55, .369, 1.91); Turret(s * 2.37, 3.51, -7.61, .18, 1.13);
            for (int j = 0; j < 5; j++)
            {
                double x = (5.7 + j * 1.17) * s, z = -8.47 - j * .23, y = .13 - j * .12, h = 3.23 - .12 * j;
                b.Put("vault", "ashlar", x, y, z, 1.23, h, 3.21); b.Put("vault", "gilt", x, y, z + .376, 1.09, h * .962, .25);
                foreach (int f in Sides) { b.Put("vault", "ashlar", x + f * .247, y, z + .11, .486, h * .76, .89); b.Box("gilt", x + f * .55, y + .19 * h, z + .4, .026, .38 * h, .05); }
                b.Put("meridian", "gilt", x, y + h * .782, z + .41, .13, .13, .61); double px = x - s * .585;
                b.Box("ashlar", px, y + 1.28, z, .28, 3.78, .53); b.Box("gilt", px, y + 2.9, z, .36, .067, .61); Turret(px, y + 3.16, z, .158, j == 0 ? 1.75 : .86);
                if (j % 2 == 0) Cascade(px, y + 2.95, z + .25, .33);
            }
            for (int i = 0; i < 4; i++)
            {
                double x = s * (1.97 + i * .94); b.Box("ashlar", x, -.103, -6.78, .947, .73, .84); b.Box("onyx", x, -.051, -6.351, .77, .59, .06);
                b.Put("vault", "ashlar", x, -.477, -6.317, .8, .831, .79); b.Put("vault", "gilt", x, -.477, -6.222, .697, .769, .062);
            }
            b.Box("gilt", s * 3.36, .56, -6.299, 3.87, .038, .035);
            foreach (var p in new[] { new[] { 5.23, 3.29, -7.31, .62, 1.78, .22 }, new[] { 7.56, 3.32, -6.64, .54, 1.52, .09 } })
            {
                double x = s * p[0], y = p[1], z = p[2], w = p[3], yaw = -s * p[5]; flags.Add(new[] { x, y, z, w, p[4], yaw });
                b.Box("gilt", x, y, z, w + .22, .045, .045, yaw);
                foreach (int e in Sides) b.Put("bead", "gilt", x + e * Cos(yaw) * (w + .21) / 2, y, z - e * Sin(yaw) * (w + .21) / 2, .055);
                b.Box("ashlar", x, y - .035, z - .28, .12, .108, .58);
            }
            for (int j = 0; j < 7; j++)
            {
                double y = -.015 + j * .1, z = -4.535 - j * .34; b.Box("gilt", .725 * s, y, z, .029, .024, .313);
                for (int i = 0; i < 4; i++) b.Put("gem", "gilt", (.085 + i * .174) * s, y + .012, z, .082, .012, .046);
                if (j % 2 != 0 || j >= 6) continue;
                Drum("enamel", 1.264 * s, y + .064, z, .128, .131); Ring("gilt", 1.264 * s, y + .129, z, .119);
                b.Put("gem", "crystal", 1.264 * s, y + .192, z, .082, .146, .082); Halo(1.264 * s, y + .214, z, .29, 0x538aff, .63);
            }
        }

        void Garden(int s)
        {
            var b = Night; int i = 0;
            foreach (double z in new[] { -5.3, -2.2, 1.1, 4 })
            {
                double x = s * (6.7 + .4 * (i++ % 2)); int shoots = Lite ? 22 : 56;
                for (int j = 0; j < shoots; j++)
                {
                    double f = j / (double)shoots, a = j * 2.4 + .5 * Rand(), r = (.13 + .22 * Rand()) * (1 - .78 * f);
                    b.Put("gem", "garden", x + r * Cos(a), .57 + 2.07 * f, z + r * Sin(a), .23 * (1 - .63 * f), .29 + Rand() * .23, .16 * (1 - .47 * f), .08, -a, -.31, 0, Greens[(int)(Rand() * Greens.Length)]);
                }
                double lx = x - s * .48; Drum("onyx", lx, .23, z, .104, .57); Ring("gilt", lx, .48, z, .13);
                b.Put("gem", "gilt", lx, .73, z, .155, .112, .155); b.Put("gem", "gilt", lx, .88, z, .033, .086, .033);
                b.Put("gem", "lamp", lx, .60, z, .07, .10, .07);
                Halo(lx, .59, z, .91, 0xffaa57, .66, .09); Halo(lx, .59, z, .28, 0xffebad, .95, .14);
                for (int k = 0; k < (Lite ? 11 : 25); k++)
                {
                    double a = k * 2.4, r = .18 + .58 * Rand(), u = x + r * Cos(a), v = z + 1.32 * r * Sin(a), h = .12 + .29 * Rand();
                    b.Put("gem", "garden", u, .02, v, .27, h, .26, .19, a, .54, 0, Greens[(int)(Rand() * Greens.Length)]); if (k % 4 == 0) Bloom(u, h + .13, v, .19);
                }
                for (int k = 0; k < (Lite ? 3 : 8); k++) { double u = x + Rand() - .5, y = Rand() * .78; Mote(u, y, z + Rand() - .5, 0); }
            }
        }

        void EclipseGate()
        {
            var b = Night; const double gy = 2.82;
            void Meridian(double r, string m, double t) => b.Put("meridian", m, 0, gy, -7.528, r, r, t / .016);
            Meridian(1.78, "argent", .022); Meridian(1.7, "gilt", .043); Meridian(1.53, "gilt", .014); Meridian(1.05, "argent", .018);
            for (int i = 0; i < 72; i++)
            {
                double a = i * Tau / 72; bool hour = i % 6 == 0;
                b.Put("gem", hour ? "crystal" : "gilt", Cos(a) * 1.615, gy + Sin(a) * 1.615, -7.44, hour ? .116 : .04, hour ? .052 : .015, .045, 0, 0, a);
                if (hour) b.Put("gem", "gilt", Cos(a) * 1.29, gy + Sin(a) * 1.29, -7.49, .19, .034, .032, 0, 0, a);
            }
            foreach (int s in Sides)
            {
                b.Box("onyx", s * .74, .746, -7.13, 1.48, .032, 1.57); for (int i = 0; i < 4; i++) b.Box("gilt", s * (.73 + i * .11), .766, -7.13, .027, .012, 1.57);
                for (int i = 0; i < 11; i++) b.Put("gem", "gilt", s * .27, .77, -6.42 - .14 * i, .297, .016, .064, 0, s * .26);
                foreach (double z in new[] { -6.66, -7.64 })
                { Drum("onyx", s * 1.69, .91, z, .194, .37); Ring("gilt", s * 1.69, 1.082, z, .20); b.Put("gem", "crystal", s * 1.69, 1.23, z, .142, .27, .142); Halo(s * 1.69, 1.27, z, .74, 0x49b6ff, .67); }
                for (int k = 0; k < 3; k++) Cascade(s * (3.67 + .42 * k), 3.55, -7.21, .34);
                for (int k = 0; k < 3; k++) Cascade(s * (2.55 + k * .61), .76, -6.52, .39);
                for (int k = 0; k < 8; k++)
                { double a = .28 + k * .138, x = s * 2.37 * Cos(a), y = 3.42 + 1.98 * Sin(a); b.Put("bead", "crystal", x, y, -6.95, .046); if (k % 2 == 0) Halo(x, y, -6.91, .22, 0x87aaff, .49); }
                for (int k = 0; k < 18; k++) { double x = Rand() * 1.85 * s; Mote(x, .89 + Rand() * 2.67, -7.22, 0); }
            }
            Halo(0, gy, -7.25, 2.7, 0x4979ff, .25); Halo(0, 5.20, -6.85, .77, 0x9157ff, .46);
            foreach (var w in Windows) Halo(w[0], w[1], w[2], w[3] * .92 + .17, 0xffb574, .7, .04);
        }

        void PoolEdgeJewels()
        {
            var b = Night; b.Box("onyx", 0, -1.20, 8.20, 9.68, 1.90, 5.52);
            for (int k = -3; k <= 3; k++) Halo(k * .22, -1.34, 11.87, .48, 0x9bf3ff, .53);
            for (int i = -18; i <= 18; i++) if (Math.Abs(i) >= 4) b.Put("gem", i % 3 != 0 ? "argent" : "jewel", i * .247, -.085, 10.807, .111, .028, .048);
            foreach (int s in Sides)
            {
                b.Box("enamel", s * 2.82, -.183, 10.81, 4.03, .175, .23); b.Box("gilt", s * 2.82, -.094, 10.73, 4.03, .022, .025); b.Box("argent", s * 2.82, -.099, 10.89, 4.03, .025, .041);
                b.Box("enamel", s * 2.82, -.77, 10.98, 4.03, .13, .16); b.Box("gilt", s * 2.82, -.73, 11.068, 4.03, .025, .026);
                for (int k = 0; k < 5; k++)
                { double x = s * (.89 + k * .94); b.Box("enamel", x, -.94, 11.025, .26, 1.6, .28); b.Box("gilt", x, -.48, 11.03, .32, .063, .32); b.Put("gem", "jewel", x, -.8, 11.183, .13, .22, .12); Halo(x, -.8, 11.28, .65, 0x459aff, .49); }
                b.Box("enamel", s * 4.706, -.18, 8.165, .25, .17, 5.30); b.Box("gilt", s * 4.60, -.094, 8.165, .025, .02, 5.30);
                for (int i = 0; i < 4; i++)
                { double x = s * 4.7, z = 5.65 + i * 1.71; b.Box("onyx", x, -.11, z, .36, .38, .36); b.Box("gilt", x, .089, z, .34, .025, .34); b.Put("gem", "jewel", x, .24, z, .124, .207, .124); Halo(x, .26, z, .67, 0x509bff, .64); }
                for (int k = 0; k < 8; k++) Cascade(s * (1.19 + .47 * k), -.13, 10.98, .27);
                foreach (double z in new[] { 4.69, 4.99, 5.31 })
                {
                    double y = -.093 - (z - 4.69) * .31; b.Box("enamel", s * 1.87, y, z, 3.74, .031, .274); b.Box("gilt", s * 1.87, y + .015, z + .118, 3.74, .018, .021);
                    for (int i = 0; i < 10; i++) b.Put("gem", "argent", s * (.19 + i * .37), y + .024, z, .176, .022, .061);
                }
                foreach (double x in new[] { .83, 2.93 })
                { b.Box("onyx", s * x, -.24, 5.65, .44, .52, .41); b.Box("gilt", s * x, .022, 5.65, .45, .038, .42); Drum("enamel", s * x, .104, 5.65, .155, .175); Ring("gilt", s * x, .198, 5.65, .151); b.Put("gem", "crystal", s * x, .28, 5.65, .136, .194, .136); Halo(s * x, .32, 5.65, .78, 0x658eff, .59); }
                for (int k = 0; k < 5; k++) Cascade(s * (1.38 + .29 * k), -.03, 5.62, .24);
                for (int i = 0; i < (Lite ? 13 : 25); i++)
                {
                    double z = 6.12 + Rand() * 3.4, x = s * (1.02 + Rand() * 2.84), r = .098 + Rand() * .148;
                    b.Put("gem", "garden", x, -.201 + Rand() * .02, z, r, .028, r * .83, .02, Rand() * 6, 0, 0, 0x215467); if (i % 3 != 0) continue;
                    for (int j = 0; j < 9; j++) { double a = j * Tau / 9; b.Put("gem", "garden", x + Cos(a) * .082, -.132, z + Sin(a) * .082, .113, .054, .048, 0, -a, .44, 0, j % 2 != 0 ? 0xbc9dff : 0x9173c9); }
                    b.Put("bead", "gilt", x, -.09, z, .065); Halo(x, -.06, z, .39, 0xff9e61, .62);
                }
            }
        }
    }
}
