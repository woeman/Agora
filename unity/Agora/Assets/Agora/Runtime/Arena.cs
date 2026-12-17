// The court a fight stands on. Only two exist: the Sapphire court and the Sundering (its gate above water and its
// drowned shrine). The old regional Bestiary arenas are not in the Unity game.
//
// The stone itself is a model exported from the web game's own code (unity/tools/export-arenas.mjs) and turned into a
// prefab by the editor (Agora > Build model prefabs). This class adds what a model can't carry: the lights, sky, fog,
// moon and brazier flames, read from Resources/AgoraData/arenas.json. With no prefab yet it still lights a plain plinth,
// so the game is playable before the models are imported.
using System.Collections.Generic;
using Agora.Core;
using UnityEngine;
using UnityEngine.Rendering;

namespace Agora
{
    public enum ArenaKind { Sapphire, SunderingGate, SunderingShrine }

    public sealed class Arena : MonoBehaviour
    {
        public ArenaKind Kind { get; private set; }
        public bool HasModel { get; private set; }
        public Color[] TileColours = { Look.Hex("#c1cddd"), Look.Hex("#9baec7"), Look.Hex("#c8c4cf"), Look.Hex("#a6a5bb") };
        public Color Accent = Look.Hex("#e8c87a");
        readonly List<Transform> flames = new List<Transform>();

        public static string FileOf(ArenaKind k) => k == ArenaKind.Sapphire ? "sapphire" : k == ArenaKind.SunderingGate ? "sundering-gate" : "sundering-shrine";
        public static string NameOf(ArenaKind k) => k == ArenaKind.Sapphire ? "Sapphire" : k == ArenaKind.SunderingGate ? "The Sundering: the Gate" : "The Sundering: the Shrine";

        /// <summary>Web positions have x mirrored against Unity's (that is how glTFast imports the arena models).</summary>
        static Vector3 FromWeb(List<object> p) => p == null || p.Count < 3 ? Vector3.up * 10 : new Vector3(-(float)(double)p[0], (float)(double)p[1], (float)(double)p[2]);

        public static Arena Build(ArenaKind kind, Camera cam)
        {
            var go = new GameObject("Arena " + NameOf(kind)); var a = go.AddComponent<Arena>(); a.Kind = kind;
            a.Make(cam);
            return a;
        }

        void Make(Camera cam)
        {
            string file = FileOf(Kind);
            object info = null;
            var text = Resources.Load<TextAsset>("AgoraData/arenas");
            if (text != null) info = J.O(J.O(Json.Parse(text.text), "arenas"), file);

            // ---- the stone
            var prefab = Resources.Load<GameObject>("AgoraArenas/" + file);
            if (prefab != null)
            {
                var model = Instantiate(prefab, transform); model.name = "model"; HasModel = true;
                // The exporter hides a marker on the rivals' side (web z < 0). If an importer mirrored z instead of x, turn the model round.
                var north = FindDeep(model.transform, "__north");
                if (north != null) { if (north.position.z > 0) model.transform.Rotate(0, 180, 0); north.gameObject.SetActive(false); }
                var east = FindDeep(model.transform, "__east"); if (east != null) east.gameObject.SetActive(false);
                foreach (var r in model.GetComponentsInChildren<Renderer>()) r.receiveShadows = true;
            }
            else
            {
                var stone = Look.Lit(Kind == ArenaKind.Sapphire ? Look.Hex("#6f7c95") : Look.Hex("#3d4a4c"), .3f);
                Look.Shape(PrimitiveType.Cube, transform, new Vector3(0, -.36f, .5f), new Vector3(12.6f, .6f, 13.5f), stone, "plinth");
                Look.Shape(PrimitiveType.Cube, transform, new Vector3(0, -1.2f, 0), new Vector3(90, 1, 90), Look.Lit(Kind == ArenaKind.Sapphire ? Look.Hex("#1d2a44") : Look.Hex("#0b1d22"), .6f), "ground");
            }

            // ---- sky, fog and ambient light
            Color zenith, horizon, fogCol; float fogNear = 22, fogFar = 78, fogDensity = 0;
            if (Kind == ArenaKind.Sapphire)
            {
                var sky = J.Ss(info, "sky"); zenith = Look.Hex(sky.Length > 0 ? sky[0] : "#101735"); horizon = Look.Hex(sky.Length > 1 ? sky[1] : "#6a7099");
                TileColours = ColoursOr(J.Ss(info, "tileColours"), TileColours);
            }
            else
            {
                zenith = Look.Hex(J.S(info, "background", Kind == ArenaKind.SunderingGate ? "#153a40" : "#06141a")); horizon = Color.Lerp(zenith, Look.Hex("#3c6a70"), .35f);
                TileColours = new[] { Look.Hex("#56605f"), Look.Hex("#454f50"), Look.Hex("#4d5a58"), Look.Hex("#3d4848") };
                Accent = Look.Hex("#c3a571");
            }
            var fog = J.O(info, "fog");
            fogCol = Look.Hex(J.S(fog, "colour", "#354565")); fogNear = (float)J.D(fog, "near", fogNear); fogFar = (float)J.D(fog, "far", fogFar); fogDensity = (float)J.D(fog, "density");
            RenderSettings.fog = true; RenderSettings.fogColor = fogCol;
            if (fogDensity > 0) { RenderSettings.fogMode = FogMode.ExponentialSquared; RenderSettings.fogDensity = fogDensity; }
            else { RenderSettings.fogMode = FogMode.Linear; RenderSettings.fogStartDistance = fogNear; RenderSettings.fogEndDistance = Mathf.Max(fogNear + 1, fogFar); }
            if (cam != null) { cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = Color.Lerp(horizon, zenith, .5f); }
            SkyDome(zenith, horizon);

            Color ambSky = Look.Hex("#bdc9ef"), ambGround = Look.Hex("#373152"); float amb = 1;
            var hemi = J.O(info, "hemi");
            if (hemi != null) { ambSky = Look.Hex(J.S(hemi, "sky")); ambGround = Look.Hex(J.S(hemi, "ground")); amb = (float)J.D(hemi, "intensity", 1); }

            // ---- lights. The web game's key light on the champions is kept in every court, so figures read the same everywhere.
            bool sunMade = false;
            if (Kind == ArenaKind.Sapphire)
            {
                var sun = J.O(info, "sun");
                Sun("Moon", Look.Hex(J.S(sun, "colour", "#d2ddff")), .55f, FromWeb(sun != null ? J.A(sun, "position") : null), false);
                Moon(FromWeb(sun != null ? J.A(sun, "position") : null));
            }
            foreach (var l in J.A(info, "lights"))
            {
                string type = J.S(l, "type"); var col = Look.Hex(J.S(l, "colour")); var pos = FromWeb(J.A(l, "position")); float i = (float)J.D(l, "intensity");
                if (type == "HemisphereLight") { ambSky = col; ambGround = Look.Hex(J.S(l, "ground", "#223344")); amb = Mathf.Max(amb, i); }
                else if (type == "DirectionalLight") { Sun("Light", col, Mathf.Clamp(i * .45f, .1f, 1.1f), pos, !sunMade && pos.y > 5); sunMade |= pos.y > 5; }
                else if (type == "PointLight") { Point(col, Mathf.Clamp(i * .5f, .4f, 2.5f), pos, i > 20 ? 26 : 7); if (Kind == ArenaKind.Sapphire) Flame(pos + Vector3.up * .05f, col); }
            }
            if (!sunMade) Sun("Key", Look.Hex("#ffe2b0"), Kind == ArenaKind.Sapphire ? .95f : .8f, new Vector3(4, 10, 6), true);
            Sun("Rim", Look.Hex("#9ad7ff"), .4f, new Vector3(-5, 4, -8), false);
            RenderSettings.ambientMode = AmbientMode.Trilight;
            float k = Mathf.Clamp(amb, .3f, 1.5f) * .62f;
            RenderSettings.ambientSkyColor = ambSky * k; RenderSettings.ambientEquatorColor = Color.Lerp(ambSky, ambGround, .5f) * k; RenderSettings.ambientGroundColor = ambGround * k;
        }

        static Color[] ColoursOr(string[] hex, Color[] fallback)
        {
            if (hex == null || hex.Length == 0) return fallback;
            var c = new Color[hex.Length]; for (int i = 0; i < hex.Length; i++) c[i] = Look.Hex(hex[i]); return c;
        }

        static Transform FindDeep(Transform t, string name)
        {
            if (t.name == name) return t;
            for (int i = 0; i < t.childCount; i++) { var f = FindDeep(t.GetChild(i), name); if (f != null) return f; }
            return null;
        }

        void Sun(string name, Color c, float intensity, Vector3 from, bool shadows)
        {
            var g = new GameObject(name); g.transform.SetParent(transform, false);
            g.transform.position = from; g.transform.rotation = Quaternion.LookRotation((Vector3.zero - from).normalized);
            var l = g.AddComponent<Light>(); l.type = LightType.Directional; l.color = c; l.intensity = intensity;
            l.shadows = shadows ? LightShadows.Soft : LightShadows.None; l.shadowStrength = .7f;
        }

        void Point(Color c, float intensity, Vector3 at, float range)
        {
            var g = new GameObject("Point light"); g.transform.SetParent(transform, false); g.transform.position = at;
            var l = g.AddComponent<Light>(); l.type = LightType.Point; l.color = c; l.intensity = intensity; l.range = range; l.shadows = LightShadows.None;
        }

        /// <summary>A sphere seen from inside, shaded from the horizon colour up to the zenith. No skybox asset needed.</summary>
        void SkyDome(Color zenith, Color horizon)
        {
            var g = Look.Shape(PrimitiveType.Sphere, transform, Vector3.zero, Vector3.one * 150, Look.Glow(Color.white), "Sky");
            var mf = g.GetComponent<MeshFilter>(); var mesh = Instantiate(mf.sharedMesh); var v = mesh.vertices; var cols = new Color[v.Length];
            for (int i = 0; i < v.Length; i++) cols[i] = Color.Lerp(horizon, zenith, Mathf.Pow(Mathf.Clamp01(v[i].y * 2), .45f));
            mesh.colors = cols; mf.sharedMesh = mesh;
            var r = g.GetComponent<Renderer>(); r.shadowCastingMode = ShadowCastingMode.Off; r.receiveShadows = false; r.sharedMaterial.renderQueue = 1000;
        }

        void Moon(Vector3 at)
        {
            var disc = Look.Shape(PrimitiveType.Quad, transform, at * 1.6f, Vector3.one * 7.5f, Look.Glow(new Color(.93f, .95f, 1f, 1f), Look.Dot(128)), "Moon");
            var halo = Look.Shape(PrimitiveType.Quad, transform, at * 1.61f, Vector3.one * 26f, Look.Glow(new Color(.7f, .78f, 1f, .22f), Look.Dot(128)), "Moon halo");
            foreach (var g in new[] { disc, halo })
            {
                g.transform.rotation = Quaternion.LookRotation(g.transform.position - new Vector3(0, 6, 12));
                var r = g.GetComponent<Renderer>(); r.shadowCastingMode = ShadowCastingMode.Off; r.sharedMaterial.renderQueue = 1001;
            }
        }

        void Flame(Vector3 at, Color c)
        {
            var g = Look.Shape(PrimitiveType.Quad, transform, at + Vector3.up * .22f, new Vector3(.42f, .62f, 1), Look.Glow(new Color(c.r, c.g * .9f, c.b * .6f, .85f), Look.Dot()), "Flame");
            g.GetComponent<Renderer>().shadowCastingMode = ShadowCastingMode.Off;
            flames.Add(g.transform);
        }

        void LateUpdate()
        {
            var cam = Camera.main; if (cam == null) return;
            for (int i = 0; i < flames.Count; i++)
            {
                var f = flames[i]; float t = Time.time * 7 + i * 1.7f;
                f.rotation = Quaternion.LookRotation(f.position - cam.transform.position);
                f.localScale = new Vector3(.4f + .05f * Mathf.Sin(t * 1.3f), .6f + .1f * Mathf.Sin(t), 1);
            }
        }
    }
}
