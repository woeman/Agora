// Two small things that give the court its size: leaves riding the outer streams, and a far flock that crosses the ruins now and then.
// Ported from bestiary/js/arena-sapphire-fx.js. The web fades them in and out; here they shrink, as the ravens do.
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace Agora.View
{
    public sealed class CourtDrift
    {
        static readonly Vector3[] Leaf = { new Vector3(0, 0, -.13f), new Vector3(-.045f, .007f, .015f), new Vector3(0, .013f, .105f), new Vector3(0, 0, -.13f), new Vector3(0, .013f, .105f), new Vector3(.045f, .007f, .015f) };
        static readonly Color[] LeafTone = { new Color(.16f, .12f, .035f), new Color(.11f, .15f, .08f), new Color(.28f, .23f, .10f), new Color(.16f, .12f, .035f), new Color(.28f, .23f, .10f), new Color(.20f, .17f, .07f) };
        static readonly Vector3[] Bird = { new Vector3(-.025f, 0, .13f), new Vector3(.025f, 0, .13f), new Vector3(0, 0, -.17f), new Vector3(0, 0, .04f), new Vector3(-.27f, 0, -.025f), new Vector3(-.12f, 0, .15f), new Vector3(0, 0, .04f), new Vector3(.12f, 0, .15f), new Vector3(.27f, 0, -.025f) };
        readonly List<WaterRoute> streams; readonly int birds; readonly Vector3[] verts; public readonly Mesh Mesh;
        public CourtDrift(IEnumerable<WaterRoute> routes, bool lite)
        {
            streams = routes.Where(r => r.Kind == "stream" && r.Id != "lower-ravine").Take(lite ? 2 : 4).ToList(); birds = lite ? 3 : 5; int leafEnd = streams.Count * Leaf.Length;
            verts = new Vector3[leafEnd + birds * Bird.Length]; var tone = new Color32[verts.Length]; var tri = new int[verts.Length]; var up = new Vector3[verts.Length];
            for (int i = 0; i < verts.Length; i++) { tri[i] = i % 3 == 0 ? i : i % 3 == 1 ? i + 1 : i - 1; up[i] = Vector3.up; tone[i] = CourtGeo.Pack(i < leafEnd ? LeafTone[i % Leaf.Length] : new Color(.018f, .025f, .040f)); }
            Mesh = new Mesh { name = "Court drift", hideFlags = HideFlags.DontSave }; Mesh.MarkDynamic(); Mesh.vertices = verts; Mesh.normals = up; Mesh.colors32 = tone; Mesh.triangles = tri; Mesh.bounds = new Bounds(new Vector3(0, 5, 5), new Vector3(90, 40, 90));
        }
        static float Ease(float a, float b, float x) { x = Mathf.Clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); }
        void Put(int at, Vector3 p) => verts[at] = new Vector3(p.x, p.y, -p.z);
        public void Move(float at)
        {
            const float Tau = Mathf.PI * 2; int n = 0;
            for (int i = 0; i < streams.Count; i++)
            {
                var r = streams[i]; float phase = .17f + i * .219f, age = Mathf.Repeat(at * .014f * (float)r.Speed + phase, 1), along = age * (r.S.Count - 1); int j = Mathf.Min(r.S.Count - 2, (int)along); var a = r.S[j]; var b = r.S[j + 1];
                float f = along - j, drift = .06f * Mathf.Sin(at * .23f + phase * Tau), size = Ease(0, .035f, age) * (1 - Ease(.94f, 1, age));
                var p = new Vector3(Mathf.Lerp((float)a.x, (float)b.x, f) - (float)a.tz * drift, Mathf.Lerp((float)a.y, (float)b.y, f) + .029f + .004f * Mathf.Sin(at * .8f + phase * Tau), Mathf.Lerp((float)a.z, (float)b.z, f) + (float)a.tx * drift);
                var turn = CourtMath.EulerXYZ(.025f * Mathf.Sin(at * .8f + phase), Mathf.Atan2((float)a.tx, (float)a.tz) + Mathf.Sin(at * .39f + phase * Tau) * .5f, 0);
                foreach (var v in Leaf) Put(n++, p + turn * (v * size));
            }
            for (int i = 0; i < birds; i++)
            {
                float seed = i * .73f, p = Mathf.Clamp01(Mathf.Repeat(at + seed * .9f, 97) / 22), size = Ease(0, .08f, p) * (1 - Ease(.92f, 1, p)); var at0 = new Vector3(-22 + 40 * p - seed * .45f, 10.2f + seed * .17f + Mathf.Sin(p * Mathf.PI) * 2.8f, -23.7f - seed * .6f);
                foreach (var v in Bird) Put(n++, at0 + new Vector3(v.x, v.y + Mathf.Abs(v.x) * Mathf.Sin(at * 6.1f + seed * 2.7f) * .85f, v.z) * size);
            }
            Mesh.vertices = verts;
        }
    }
}
