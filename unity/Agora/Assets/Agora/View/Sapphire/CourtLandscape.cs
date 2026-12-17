// The water survey: rivers, pools and falls, and the height of the banks beside them.
// Ported from bestiary/js/sapphire-landscape.js, so the water lies in the beds cut in sapphire.glb.
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using static System.Math;
using static Agora.View.CourtMath;

namespace Agora.View
{
    public struct WaterSample { public double x, y, z, width, tx, tz, along; }
    public sealed class WaterNode { public string Id; public double x, y, z, rx, rz, seed; public bool Formal, Pool; }
    public sealed class WaterRoute
    {
        public string Id, From, To, Kind; public double Width, Speed, Length; public List<WaterSample> S = new List<WaterSample>();
        public bool Existing => Kind == "existing";
        public bool Formal => Kind == "aqueduct" || Kind == "canal";
    }
    public struct WaterContact { public double x, y, z, radius, tx, tz; }

    public sealed partial class CourtBuilder
    {
        public readonly List<WaterNode> Nodes = new List<WaterNode>(); public readonly List<WaterRoute> Routes = new List<WaterRoute>();
        public readonly List<WaterContact> Contacts = new List<WaterContact>();
        public IEnumerable<WaterNode> Pools => Nodes.Where(n => n.Pool);
        (WaterSample a, WaterSample b)[] riverSegments, waterSegments; WaterSample[] cascadePoints; WaterNode[] pools;

        void Node(string id, double x, double y, double z, double rx = 0, double rz = 0, bool formal = false) =>
            Nodes.Add(new WaterNode { Id = id, x = x, y = y, z = z, rx = rx, rz = rz, Pool = rx > 0, Formal = formal, seed = Nodes.Count * 1.71 });
        void Route(string id, string from, string to, string kind, double width, double speed, params P3[] middle)
        {
            WaterNode a = Nodes.First(n => n.Id == from), b = Nodes.First(n => n.Id == to);
            var p = new List<P3> { new P3(a.x, a.y, a.z) }; p.AddRange(middle); p.Add(new P3(b.x, b.y, b.z));
            var curve = new CourtCurve(p.Select(q => new P3(q.x, 0, q.z)).ToArray());
            int seg = Math.Max(10, (int)Ceiling(curve.Length() * (Lite ? 2.1 : 3.6)));
            var r = new WaterRoute { Id = id, From = from, To = to, Kind = kind, Width = width, Speed = speed };
            for (int i = 0; i <= seg; i++)
            {
                double t = i / (double)seg, scaled = t * (p.Count - 1); P3 c = curve.Point(t), d = curve.Tangent(t);
                int j = Math.Min(p.Count - 2, (int)scaled);
                // Height is straight between survey points: a spline could overshoot and run uphill.
                double y = Lerp(p[j].y, p[j + 1].y, scaled - j), l = Sqrt(d.x * d.x + d.z * d.z); if (l == 0) l = 1;
                if (i > 0) { var q = r.S[i - 1]; r.Length += new P3(c.x - q.x, y - q.y, c.z - q.z).Length; }
                r.S.Add(new WaterSample { x = c.x, y = y, z = c.z, tx = d.x / l, tz = d.z / l, along = r.Length,
                    width = width * (kind == "stream" ? .93 + .12 * Sin(t * PI * 3.1 + Routes.Count) : 1) });
            }
            Routes.Add(r);
        }
        static P3 At(double x, double y, double z) => new P3(x, y, z);
        void Survey()
        {
            Node("spring", 0, 4.25, -18.2, 1.45, 1.05); Node("header", 0, 2.10, -13, 1.22, 1.02, true);
            Route("spring-cascade", "spring", "header", "cascade", .83, 1.2, At(.12, 4.24, -17.25), At(-.22, 3.80, -16.5), At(.16, 2.70, -15.3), At(0, 2.12, -14.05));
            foreach (int s in Sides)
            {
                string n = s < 0 ? "west" : "east";
                Node(n + "-upper", s * 10.8, 1.72, -12, 1.32, 1.03, true); Node(n + "-middle", s * 11.15, .72, -9.25, 1.30, 1.05);
                Node(n + "-lower", s * 10.35, -.38, -6.35, 1.64, 1.18); Node(n + "-inlet", s * 4.2, -.09, -4.22);
                Node(n + "-outlet", s * 4.2, -.09, 4.22); Node(n + "-join", s * (s < 0 ? 9.5 : 9.8), -.96, 6.6);
                Route(n + "-aqueduct", "header", n + "-upper", "aqueduct", .65, .62, At(s * 3.0, 2.07, -13), At(s * 6.0, 1.97, -12.85), At(s * 8.8, 1.82, -12.5));
                Route(n + "-upper-fall", n + "-upper", n + "-middle", "cascade", .91, 1.15, At(s * 10.87, 1.71, -11.02), At(s * 11.0, 1.43, -10.55), At(s * 11.12, .77, -10.03));
                Route(n + "-lower-fall", n + "-middle", n + "-lower", "cascade", 1.08, 1.25, At(s * 10.96, .71, -8.33), At(s * 10.65, .35, -7.84), At(s * 10.43, -.31, -7.19));
                Route(n + "-court-supply", n + "-middle", n + "-inlet", "canal", .59, .65, At(s * 9.28, .62, -8.45), At(s * 7.60, .40, -6.40), At(s * 5.20, .15, -5.15));
                Route(n + "-court-channel", n + "-inlet", n + "-outlet", "existing", .72, .5);
                Route(n + "-outer-stream", n + "-lower", n + "-join", "stream", 1.55, .75, At(s * (s < 0 ? 12.05 : 11.65), -.49, -3.55), At(s * 10.65, -.65, -.30), At(s * (s < 0 ? 11.85 : 12.15), -.80, 3.25));
                Route(n + "-court-outflow", n + "-outlet", n + "-join", "outlet", .51, .9, At(s * 4.24, -.13, 4.67), At(s * 5.8, -.51, 6.08), At(s * 7.7, -.82, 6.38));
            }
            Node("confluence", .4, -1.45, 12.1, 2.42, 1.62); Node("outflow", -5.3, -2.10, 19.3);
            Route("west-front-stream", "west-join", "confluence", "stream", 1.76, .64, At(-8.2, -1.05, 9.2), At(-4.8, -1.28, 11.55));
            Route("east-front-stream", "east-join", "confluence", "stream", 1.61, .68, At(8.4, -1.06, 9.55), At(5.0, -1.29, 12.6));
            Route("lower-ravine", "confluence", "outflow", "stream", 1.83, .82, At(-1.25, -1.63, 15.25), At(-4.3, -1.92, 17.15));
            pools = Pools.ToArray(); cascadePoints = Routes.Where(r => r.Kind == "cascade").SelectMany(r => r.S).ToArray();
            (WaterSample, WaterSample)[] Segments(IEnumerable<WaterRoute> list) => list.SelectMany(r =>
            {
                int step = Lite ? 3 : 4; var p = r.S.Where((_, i) => i % step == 0).ToList(); if ((r.S.Count - 1) % step != 0) p.Add(r.S[r.S.Count - 1]);
                return Enumerable.Range(1, p.Count - 1).Select(i => (p[i - 1], p[i]));
            }).ToArray();
            riverSegments = Segments(Routes.Where(r => r.Kind == "stream" || r.Kind == "outlet")); waterSegments = Segments(Routes.Where(r => !r.Existing)); FindContacts();
        }

        public static List<P3> PoolEdge(WaterNode p, int seg, double scale = 1)
        {
            var l = new List<P3>();
            for (int i = 0; i < seg; i++)
            {
                double a = i / (double)seg * Tau, w = (p.Formal ? 1 : 1 + .055 * Sin(a * 3 + p.seed) + .035 * Sin(a * 5 - p.seed)) * scale;
                l.Add(new P3(p.x + Cos(a) * p.rx * w, p.y, p.z + Sin(a) * p.rz * w));
            }
            return l;
        }
        public static CourtGeo PoolGeo(WaterNode p, bool lite, double height = 0, double scale = 1)
        {
            var g = new CourtGeo(); var e = PoolEdge(p, lite ? 24 : 40, scale); g.Vert(p.x, p.y + height, p.z, Vector3.up, .5, .5);
            foreach (var q in e) g.Vert(q.x, q.y + height, q.z, Vector3.up, .5 + (q.x - p.x) / p.rx / 2 / scale, .5 + (q.z - p.z) / p.rz / 2 / scale);
            for (int i = 0; i < e.Count; i++) g.Tri(0, 1 + (i + 1) % e.Count, i + 1);
            return g;
        }
        static (double distance, double y) Nearest(double x, double z, (WaterSample a, WaterSample b)[] segments)
        {
            double best = double.PositiveInfinity, y = 0;
            foreach (var s in segments)
            {
                double dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, t = Clamp(((x - s.a.x) * dx + (z - s.a.z) * dz) / Max(.0001, dx * dx + dz * dz));
                double ex = x - Lerp(s.a.x, s.b.x, t), ez = z - Lerp(s.a.z, s.b.z, t), d = Sqrt(ex * ex + ez * ez) - Lerp(s.a.width, s.b.width, t) / 2;
                if (d < best) { best = d; y = Lerp(s.a.y, s.b.y, t); }
            }
            return (best, y);
        }
        /// <summary>Ground height beyond the court, with beds, basins and shelves cut for the water.</summary>
        public double Bank(double x, double z)
        {
            if (Abs(x) < 6.3 && z > -8.2 && z < 5.6) return -.96;
            double distant = 1 - Exp(-(x * x + z * z) / 144), h = -1.34 + distant * ((Noise(x * .15, z * .15) - .5) * 1.04 + (Noise(x * .56, z * .56) - .5) * .19);
            h += 2.9 * Exp(-(Pow(x / 7, 2) + Pow((z + 18.2) / 4.3, 2)));
            var c = Nearest(x, z, riverSegments);
            if (c.distance < 2) h = Lerp(Lerp(c.y - .29, c.y + .17, Smooth(-.15, .32, c.distance)), h, Smooth(.52, 2.0, c.distance));
            double shelf = double.PositiveInfinity, sy = 0;
            foreach (var p in cascadePoints) { double d = Sqrt((x - p.x) * (x - p.x) + (z - p.z) * (z - p.z)) - p.width / 2; if (d < shelf) { shelf = d; sy = p.y; } }
            if (shelf < 1.6) h = Lerp(sy - .28 + Smooth(-.1, .45, shelf) * .36, h, Smooth(.56, 1.6, shelf));
            foreach (var p in pools)
            {
                double d = Sqrt(Pow((x - p.x) / p.rx, 2) + Pow((z - p.z) / p.rz, 2));
                if (d < 2.12) h = Lerp(Lerp(p.y - .26, p.y + .18, Smooth(.86, 1.15, d)), h, Smooth(1.35, 2.12, d));
            }
            var w = Nearest(x, z, waterSegments);
            if (w.distance < .82) h = Min(h, w.y - .32 + Smooth(-.05, .66, w.distance) * .46);
            return z > 4.5 && Abs(x) < 8.5 ? Min(h, -.36) : h;
        }

        /// <summary>Where the rivers touch their banks: the places a small eddy forms.</summary>
        void FindContacts()
        {
            var R = new CourtRandom(73914); int limit = Lite ? 8 : 16;
            foreach (var r in Routes.Where(r => r.Kind == "stream")) for (int i = 3; i < r.S.Count && Contacts.Count < limit; i += Lite ? 9 : 7)
            {
                var p = r.S[i]; int side = i % 2 == 0 ? -1 : 1; double off = p.width * .46, size = .19 + R.Next() * .28;
                Contacts.Add(new WaterContact { x = p.x - p.tz * side * off, y = p.y, z = p.z + p.tx * side * off, radius = size * .90, tx = p.tx, tz = p.tz });
            }
        }
    }
}
