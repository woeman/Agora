// Agora/Build view assets: measures every champion model, fills the catalogue the game loads, makes the few materials and the scene.
// Safe to run again at any time; run it after new models land.
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Agora.View;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.UIElements;

namespace Agora.ViewEditor
{
    public static class ViewBuilder
    {
        const string Root = "Assets/Agora/", Art = Root + "View/Art/", ScenePath = Root + "Scenes/Agora.unity";
        // the web game's own nudges to size (bestiary/js/board.js, MODEL_SCALE)
        static readonly Dictionary<string, float> Nudge = new Dictionary<string, float> { ["girtablilu"] = .86f, ["lamassu"] = 1.14f, ["apep"] = .8f, ["whitediv"] = 1.18f, ["fafnir"] = 1.18f, ["karkadann"] = 1.12f };

        [MenuItem("Agora/Build view assets")]
        public static void Build() { Directory.CreateDirectory(Art); Directory.CreateDirectory(Root + "Scenes"); AssetDatabase.Refresh(); var cat = Catalogue(); Scene(cat); AssetDatabase.SaveAssets(); }

        static T Asset<T>(string path, System.Func<T> make) where T : Object { var a = AssetDatabase.LoadAssetAtPath<T>(path); if (a == null) { a = make(); AssetDatabase.CreateAsset(a, path); } return a; }

        public static ModelCatalog Catalogue()
        {
            var cat = Asset(Root + "Resources/AgoraCatalog.asset", ScriptableObject.CreateInstance<ModelCatalog>); Directory.CreateDirectory(Root + "Resources/AgoraModels"); AssetDatabase.Refresh(); var still = new List<string>(); var ids = new HashSet<string>(); int made = 0;
            var data = AgoraData.Load(); CreatureLooks.Reload(); var used = new HashSet<string>();
            foreach (var id in Directory.GetFiles(Root + "Models/Champions", "*.glb").Select(Path.GetFileNameWithoutExtension).OrderBy(p => p))
            {
                // a creature with its own models for each star ships those; the rest have one that only grows
                CreatureLooks.All.TryGetValue(id, out var look); int cost = data.Champions.Find(c => c.Id == id)?.Cost ?? 3; bool any = false;
                for (int star = 1; star <= 3; star++) if (CreatureLooks.Of(id, star) is RankLook r) { any |= One(id, r.model, r, look, cost, star); if (!string.IsNullOrEmpty(r.echo)) One(id, r.echo, r, look, cost, star); }
                if (!any || CreatureLooks.Of(id, 1) == null) One(id, id, null, look, cost, 1); ids.Add(id);
            }
            bool One(string id, string file, RankLook r, CreatureLook look, int cost, int star)
            {
                var path = Root + (file.StartsWith("ranks/") ? "Models/Ranks/" + file.Substring(6) : "Models/Champions/" + file) + ".glb"; var model = AssetDatabase.LoadAssetAtPath<GameObject>(path); if (model == null) { Debug.LogWarning("No model at " + path); return false; }
                float yaw = look != null && (r == null || r.turn) ? -look.yaw : 0, head = look != null && (r == null || r.turn) ? -look.head : 0; // our x axis runs the other way, so turns do too
                var b = Measure(model, yaw); float nudge = Nudge.TryGetValue(id, out var n) ? n : id.StartsWith("ph-") ? .82f : 1, box = 1.15f * nudge * (r?.scale ?? 1) / Mathf.Max(b.size.y, b.size.x * .75f, b.size.z * .75f), size = CreatureView.SizeOf(cost, star);
                var mid = new Vector3(-b.center.x, -b.min.y, -b.center.z); var at = r != null && r.at.Length == 3 ? new Vector3(-r.at[0], r.at[1], r.at[2]) : mid; string fit = r?.fit ?? "box";
                var name = CreatureLooks.Asset(file); var e = Asset(Root + "Resources/AgoraModels/" + name + ".asset", ScriptableObject.CreateInstance<ChampionModel>); used.Add(name); e.Id = name; e.Model = model; e.Yaw = yaw; e.HeadTurn = head;
                switch (fit)
                {
                    case "height": e.Scale = r.scale; e.Offset = at; break;
                    case "true": e.Scale = r.scale / size; e.Offset = at; break;
                    case "feet": e.Scale = r.scale / size; e.Offset = new Vector3(0, mid.y, 0); break;
                    case "boxfeet": e.Scale = box; e.Offset = new Vector3(0, mid.y + r.lift / box, 0); break;
                    case "boxz": e.Scale = box; e.Offset = new Vector3(mid.x, mid.y, 0); break;
                    default: e.Scale = box; e.Offset = mid; break;
                }
                e.Height = Mathf.Min(1.75f, (b.max.y + e.Offset.y) * e.Scale); e.Clips = AssetDatabase.LoadAllAssetsAtPath(path).OfType<AnimationClip>().Where(c => !c.name.StartsWith("__")).ToArray(); EditorUtility.SetDirty(e); made++; if (e.Clip("idle") == null) still.Add(name);
                if (made % 8 == 0) { AssetDatabase.SaveAssets(); EditorUtility.UnloadUnusedAssetsImmediate(); cat = AssetDatabase.LoadAssetAtPath<ModelCatalog>(Root + "Resources/AgoraCatalog.asset"); }
                return true;
            }
            used.UnionWith(new[] { "sapphire", "sundering-gate", "sundering-shrine" }); foreach (var old in Directory.GetFiles(Root + "Resources/AgoraModels", "*.asset")) if (!used.Contains(Path.GetFileNameWithoutExtension(old))) AssetDatabase.DeleteAsset(old);
            foreach (var n in new[] { "sapphire", "sundering-gate", "sundering-shrine" }) { var e = Asset(Root + "Resources/AgoraModels/" + n + ".asset", ScriptableObject.CreateInstance<ChampionModel>); e.Id = n; e.Model = AssetDatabase.LoadAssetAtPath<GameObject>(Root + "Models/Arenas/" + n + ".glb"); EditorUtility.SetDirty(e); }
            cat.Tile = Asset(Art + "Tile.mat", () => new Material(Shader.Find("Universal Render Pipeline/Lit"))); cat.Tile.SetFloat("_Smoothness", .34f); cat.Tile.SetFloat("_Metallic", .04f); cat.Tile.SetTexture("_BaseMap", Texture(Art + "Slate.png", 256, Slate)); cat.Tile.enableInstancing = true;
            cat.Ring = Asset(Art + "Ring.mat", () => new Material(Shader.Find("Universal Render Pipeline/Unlit"))); var m = cat.Ring; m.SetTexture("_BaseMap", Texture(Art + "Ring.png", 128, RingPixel)); m.SetFloat("_Surface", 1); m.SetFloat("_Blend", 0); m.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha); m.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha); m.SetFloat("_ZWrite", 0); m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT"); m.renderQueue = 3000;
            foreach (var o in new Object[] { cat, cat.Tile, cat.Ring }) EditorUtility.SetDirty(o); AssetDatabase.SaveAssets();
            var missing = data.Champions.Where(c => c.Rigged && !ids.Contains(c.Id)).Select(c => c.Id).ToList();
            Debug.Log($"Agora catalogue: {made} models. Without an idle clip: {string.Join(", ", still)}. Shop creatures without a model: {string.Join(", ", missing)}."); return cat;
        }

        // the model's true size in its rest pose, skin and all
        static Bounds Measure(GameObject model, float yaw)
        {
            var go = Object.Instantiate(model); go.transform.rotation = Quaternion.Euler(0, yaw, 0) * go.transform.rotation; Bounds? all = null; void Grow(Vector3 p) { if (all == null) all = new Bounds(p, Vector3.zero); else { var b = all.Value; b.Encapsulate(p); all = b; } }
            try
            {
                foreach (var s in go.GetComponentsInChildren<SkinnedMeshRenderer>()) { var mesh = new Mesh(); s.BakeMesh(mesh, true); foreach (var v in mesh.vertices) Grow(s.transform.TransformPoint(v)); Object.DestroyImmediate(mesh); }
                foreach (var f in go.GetComponentsInChildren<MeshFilter>()) if (f.sharedMesh) foreach (var v in f.sharedMesh.vertices) Grow(f.transform.TransformPoint(v));
            }
            finally { Object.DestroyImmediate(go); }
            return all ?? new Bounds(Vector3.up * .5f, Vector3.one);
        }

        static Texture2D Texture(string path, int size, System.Func<float, float, Color> f)
        {
            if (!File.Exists(path)) { var t = new Texture2D(size, size, TextureFormat.RGBA32, false); for (int y = 0; y < size; y++) for (int x = 0; x < size; x++) t.SetPixel(x, y, f((x + .5f) / size, (y + .5f) / size)); File.WriteAllBytes(path, t.EncodeToPNG()); Object.DestroyImmediate(t); AssetDatabase.ImportAsset(path); }
            var i = (TextureImporter)AssetImporter.GetAtPath(path); if (!i.alphaIsTransparency) { i.alphaIsTransparency = true; i.wrapMode = TextureWrapMode.Clamp; i.SaveAndReimport(); } return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }
        // a quiet slate: worn edges, a thin inset line and a little grain
        static Color Slate(float u, float v)
        {
            float edge = Mathf.Min(Mathf.Min(u, 1 - u), Mathf.Min(v, 1 - v)), n = Mathf.PerlinNoise(u * 5 + 3, v * 5) * .5f + Mathf.PerlinNoise(u * 21, v * 21 + 8) * .3f + Mathf.PerlinNoise(u * 70, v * 70) * .2f;
            float c = .74f + n * .26f; c *= Mathf.Lerp(.62f, 1, Mathf.Clamp01(edge / .035f)); if (edge > .072f && edge < .084f) c *= .84f; else if (edge > .084f && edge < .092f) c *= 1.07f; return new Color(c, c, c, 1);
        }
        static Color RingPixel(float u, float v)
        { float d = new Vector2(u - .5f, v - .5f).magnitude * 2, line = Mathf.Clamp01(1 - Mathf.Abs(d - .84f) / .07f), glow = d < .84f ? .2f * Mathf.Pow(d / .84f, 3) : 0; return new Color(1, 1, 1, Mathf.Clamp01(line + glow) * Mathf.Clamp01((1 - d) / .06f)); }

        static void Scene(ModelCatalog cat)
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var cam = new GameObject("Main Camera") { tag = "MainCamera" }; var c = cam.AddComponent<Camera>(); c.clearFlags = CameraClearFlags.SolidColor; c.allowHDR = true; cam.AddComponent<AudioListener>(); var view = cam.AddComponent<CourtCamera>(); cam.transform.position = new Vector3(0, 11, -11); cam.transform.rotation = Quaternion.Euler(48, 0, 0);
            var extra = cam.AddComponent<UniversalAdditionalCameraData>(); extra.renderPostProcessing = true; extra.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            var sun = new GameObject("Sun").AddComponent<Light>(); sun.type = LightType.Directional; sun.shadows = LightShadows.Soft;
            var game = new GameObject("Agora"); var doc = game.AddComponent<UIDocument>(); var ps = Asset(Root + "Resources/AgoraUI/AgoraPanel.asset", ScriptableObject.CreateInstance<PanelSettings>); ps.themeStyleSheet = AssetDatabase.LoadAssetAtPath<ThemeStyleSheet>(Root + "Resources/AgoraUI/AgoraTheme.tss"); EditorUtility.SetDirty(ps); doc.panelSettings = ps;
            var g = game.AddComponent<AgoraGame>(); g.Cam = view; g.Sun = sun;
            EditorSceneManager.SaveScene(scene, ScenePath); EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
        }
    }
}
