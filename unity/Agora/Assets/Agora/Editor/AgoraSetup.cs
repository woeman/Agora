// Sets up the second, simpler scene (AgoraBestiary, on the older Bestiary loop) from the menu: Agora > Set up the Bestiary scene.
// The main scene, Agora.unity, needs none of this. Set-up on open is off unless you switch it on in the menu.
//   1. adds the glTFast package (Unity's own glTF importer) if it is missing, so the .glb models import;
//   2. turns each champion model into a prefab in Resources/AgoraBestiaryModels (stood on the ground, 1.15 tall, clips listed
//      on a ChampionRig) and each court into a prefab in Resources/AgoraArenas;
//   3. creates Assets/Agora/Scenes/AgoraBestiary.unity with the game object in it and adds it to the end of the build list.
// It only does the steps that are missing or out of date.
// Everything is also on the Agora menu. Nothing here names a glTFast type, so it compiles before the package arrives.
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.PackageManager;
using UnityEditor.PackageManager.Requests;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Agora.EditorTools
{
    [InitializeOnLoad]
    static class AgoraSetup
    {
        const string GltfPackage = "com.unity.cloud.gltfast";
        const string Champions = "Assets/Agora/Models/Champions", Arenas = "Assets/Agora/Models/Arenas";
        const string ChampionPrefabs = "Assets/Agora/Resources/AgoraBestiaryModels", ArenaPrefabs = "Assets/Agora/Resources/AgoraArenas";
        const string ScenePath = "Assets/Agora/Scenes/AgoraBestiary.unity";
        const string DoneKey = "Agora.Setup.RanThisSession", OffKey = "Agora.Setup.Off";

        static ListRequest listing; static AddRequest adding;

        static AgoraSetup()
        {
            if (Application.isBatchMode || EditorPrefs.GetBool(OffKey, true) || SessionState.GetBool(DoneKey, false)) return;
            EditorApplication.delayCall += () => Run(false);
        }

        [MenuItem("Agora/Set up the Bestiary scene", priority = 0)]
        static void RunFromMenu() => Run(true);

        [MenuItem("Agora/Automatic set-up on open", priority = 40)]
        static void Toggle() => EditorPrefs.SetBool(OffKey, !EditorPrefs.GetBool(OffKey, true));
        [MenuItem("Agora/Automatic set-up on open", true)]
        static bool ToggleCheck() { Menu.SetChecked("Agora/Automatic set-up on open", !EditorPrefs.GetBool(OffKey, true)); return true; }

        static void Run(bool asked)
        {
            if (EditorApplication.isPlayingOrWillChangePlaymode || listing != null || adding != null) return;
            SessionState.SetBool(DoneKey, true);
            listing = Client.List(true);
            EditorApplication.update += Poll;
        }

        static void Poll()
        {
            if (listing != null && listing.IsCompleted)
            {
                var l = listing; listing = null;
                if (l.Status == StatusCode.Success && !l.Result.Any(p => p.name == GltfPackage))
                {
                    Debug.Log("Agora: adding the glTFast package so the .glb models can be imported. The set-up carries on by itself once it is in.");
                    SessionState.SetBool(DoneKey, false);          // run again after the package's scripts compile
                    adding = Client.Add(GltfPackage);
                    return;
                }
                EditorApplication.update -= Poll;
                if (l.Status != StatusCode.Success) Debug.LogWarning("Agora: could not read the package list (" + (l.Error != null ? l.Error.message : "unknown") + "). Carrying on.");
                Finish();
            }
            else if (adding != null && adding.IsCompleted)
            {
                var a = adding; adding = null; EditorApplication.update -= Poll;
                if (a.Status != StatusCode.Success)
                    Debug.LogError("Agora: could not add " + GltfPackage + " (" + (a.Error != null ? a.Error.message : "unknown") + "). Add it in Window > Package Manager > + > Add package by name, then run Agora > Set up the Bestiary scene.");
                // on success Unity recompiles and this class starts again
            }
            else if (listing == null && adding == null) EditorApplication.update -= Poll;
        }

        static void Finish()
        {
            int built = BuildPrefabs(false);
            bool scene = EnsureScene();
            if (built > 0 || scene) Debug.Log($"Agora: set-up done. {built} model prefabs built{(scene ? ", scene created at " + ScenePath : "")}. Open {ScenePath} and press Play.");
        }

        // ------------------------------------------------------------ prefabs
        [MenuItem("Agora/Build model prefabs", priority = 1)]
        static void BuildAll() { int n = BuildPrefabs(true); Debug.Log($"Agora: {n} model prefabs built."); }

        static int BuildPrefabs(bool force)
        {
            int n = 0, missing = 0;
            Directory.CreateDirectory(ChampionPrefabs); Directory.CreateDirectory(ArenaPrefabs);
            foreach (var (folder, into, champion) in new[] { (Champions, ChampionPrefabs, true), (Arenas, ArenaPrefabs, false) })
            {
                if (!Directory.Exists(folder)) continue;
                foreach (var file in Directory.GetFiles(folder, "*.glb").OrderBy(f => f))
                {
                    string src = file.Replace('\\', '/'), id = Path.GetFileNameWithoutExtension(src), dst = into + "/" + id + ".prefab";
                    if (!force && File.Exists(dst) && File.GetLastWriteTimeUtc(dst) >= File.GetLastWriteTimeUtc(src)) continue;
                    var asset = AssetDatabase.LoadAssetAtPath<GameObject>(src);
                    if (asset == null) { missing++; continue; }
                    try
                    {
                        EditorUtility.DisplayProgressBar("Agora", "Building prefab for " + id, .5f);
                        if (champion) BuildChampion(asset, src, id, dst); else BuildArena(asset, id, dst);
                        n++;
                    }
                    catch (System.Exception e) { Debug.LogError("Agora: could not build a prefab for " + src + ": " + e.Message); }
                }
            }
            EditorUtility.ClearProgressBar();
            if (missing > 0) Debug.LogWarning($"Agora: {missing} .glb files are not imported as models yet. That means the glTFast package is missing or still importing; run Agora > Set up the Bestiary scene again afterwards.");
            if (n > 0) { AssetDatabase.SaveAssets(); AssetDatabase.Refresh(); }
            return n;
        }

        static void BuildChampion(GameObject asset, string src, string id, string dst)
        {
            var root = new GameObject(id);
            var model = (GameObject)PrefabUtility.InstantiatePrefab(asset); model.name = "glb"; model.transform.SetParent(root.transform, false);
            // stand it on the ground, centred, 1.15 tall: the same fit the web game gives every model
            var rends = model.GetComponentsInChildren<Renderer>();
            if (rends.Length > 0)
            {
                var b = rends[0].bounds; foreach (var r in rends) b.Encapsulate(r.bounds);
                float k = b.size.y > 1e-4f ? 1.15f / b.size.y : 1f;
                model.transform.localScale *= k;
                model.transform.localPosition = new Vector3(-b.center.x * k, -b.min.y * k, -b.center.z * k);
            }
            foreach (var s in model.GetComponentsInChildren<SkinnedMeshRenderer>()) s.updateWhenOffscreen = true;   // animated bounds, so nothing is culled mid-swing
            foreach (var a in model.GetComponentsInChildren<Animation>()) a.playAutomatically = false;
            var rig = root.AddComponent<ChampionRig>();
            rig.model = model.transform;
            rig.clips = AssetDatabase.LoadAllAssetsAtPath(src).OfType<AnimationClip>().Where(c => !c.name.StartsWith("__preview")).OrderBy(c => c.name).ToArray();
            PrefabUtility.SaveAsPrefabAsset(root, dst);
            Object.DestroyImmediate(root);
        }

        static void BuildArena(GameObject asset, string id, string dst)
        {
            var root = new GameObject(id);
            var model = (GameObject)PrefabUtility.InstantiatePrefab(asset); model.name = "glb"; model.transform.SetParent(root.transform, false);
            foreach (var t in root.GetComponentsInChildren<Transform>()) t.gameObject.isStatic = true;
            PrefabUtility.SaveAsPrefabAsset(root, dst);
            Object.DestroyImmediate(root);
        }

        // ------------------------------------------------------------ scene
        [MenuItem("Agora/Create the Bestiary scene", priority = 2)]
        static void SceneFromMenu() { if (!EnsureScene()) Debug.Log("Agora: the scene is already there, at " + ScenePath + ". Delete it first to have it made again."); }

        static bool EnsureScene()
        {
            if (File.Exists(ScenePath)) { AddToBuild(); return false; }
            if (EditorSceneManager.GetActiveScene().isDirty) { Debug.LogWarning("Agora: the open scene has unsaved changes, so the game scene was not created. Save, then run Agora > Create the Bestiary scene."); return false; }
            Directory.CreateDirectory(Path.GetDirectoryName(ScenePath));
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            new GameObject("Agora").AddComponent<BestiaryGame>();     // it builds its own camera, lights, court and panels on Play
            EditorSceneManager.SaveScene(scene, ScenePath);
            AddToBuild();
            return true;
        }

        static void AddToBuild()
        {
            var scenes = EditorBuildSettings.scenes.ToList();
            if (scenes.Any(s => s.path == ScenePath)) return;
            scenes.Add(new EditorBuildSettingsScene(ScenePath, true));
            EditorBuildSettings.scenes = scenes.ToArray();
        }
    }

    // Import settings for the painted card and item art: UI textures, no mipmaps, not squashed to a power of two.
    sealed class AgoraArtImport : AssetPostprocessor
    {
        void OnPreprocessTexture()
        {
            if (!assetPath.StartsWith("Assets/Agora/Resources/AgoraArt/")) return;
            var t = (TextureImporter)assetImporter;
            t.textureType = TextureImporterType.Default; t.mipmapEnabled = false; t.npotScale = TextureImporterNPOTScale.None;
            t.wrapMode = TextureWrapMode.Clamp; t.sRGBTexture = true; t.alphaIsTransparency = true; t.maxTextureSize = 512;
        }
    }
}
