// Agora/Build for Mac, and the iPhone project. Output goes to Builds/ beside Assets, which git ignores.
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace Agora.ViewEditor
{
    public static class Builds
    {
        const string Scene = "Assets/Agora/Scenes/Agora.unity", Id = "com.woeman.agora";

        public static void Names()
        {
            PlayerSettings.companyName = "Agora"; PlayerSettings.productName = "Agora"; foreach (var t in new[] { NamedBuildTarget.Standalone, NamedBuildTarget.iOS, NamedBuildTarget.Android }) PlayerSettings.SetApplicationIdentifier(t, Id);
            PlayerSettings.defaultScreenWidth = 1600; PlayerSettings.defaultScreenHeight = 900; PlayerSettings.resizableWindow = true; PlayerSettings.runInBackground = false;
            PlayerSettings.allowedAutorotateToLandscapeLeft = PlayerSettings.allowedAutorotateToLandscapeRight = PlayerSettings.allowedAutorotateToPortrait = true; PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(Scene, true) }; AssetDatabase.SaveAssets();
        }
        [MenuItem("Agora/Build for Mac")] public static string Mac() { Names(); return Make(BuildTarget.StandaloneOSX, "Builds/Mac/Agora.app"); }
        [MenuItem("Agora/Build the iPhone project")] public static string IPhone() { Names(); return Make(BuildTarget.iOS, "Builds/iOS"); }

        static string Make(BuildTarget target, string path)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            var r = BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes = new[] { Scene }, target = target, targetGroup = BuildPipeline.GetBuildTargetGroup(target), locationPathName = path, options = BuildOptions.CompressWithLz4HC });
            var said = $"{r.summary.result} {path} {r.summary.totalSize / 1048576} MB in {r.summary.totalTime.TotalSeconds:0}s, {r.summary.totalErrors} errors\n" + string.Join("\n", r.steps.SelectMany(s => s.messages).Where(m => m.type == LogType.Error || m.type == LogType.Exception).Select(m => m.content).Take(12));
            File.WriteAllText("Logs/build.txt", said); if (r.summary.result == BuildResult.Succeeded) Debug.Log(said); else Debug.LogError(said); return said;
        }
    }
}
