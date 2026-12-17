// A check for finished builds: Agora -agoraCheck <folder> [-sundering] [-rounds 6] plays by itself, saves pictures and a report there, and quits.
// It does nothing unless asked for on the command line, and it never touches a saved match.
using System;
using System.Collections;
using System.IO;
using System.Linq;
using Agora.Core;
using UnityEngine;

namespace Agora.View
{
    public sealed class SelfCheck : MonoBehaviour
    {
        string folder, report = ""; int rounds = 6, shot; bool sunder; AgoraGame game;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Look()
        {
            var a = Environment.GetCommandLineArgs(); int i = Array.IndexOf(a, "-agoraCheck"); if (i < 0 || i + 1 >= a.Length) return;
            var c = new GameObject("Self check").AddComponent<SelfCheck>(); c.folder = a[i + 1]; c.sunder = a.Contains("-sundering"); int r = Array.IndexOf(a, "-rounds"); if (r > 0) int.TryParse(a[r + 1], out c.rounds);
        }
        void Say(string s) { report += s + "\n"; File.WriteAllText(Path.Combine(folder, "report.txt"), report); }
        void Heard(string m, string stack, LogType t) { if (t == LogType.Error || t == LogType.Exception || t == LogType.Assert) Say($"{t}: {m} {stack}"); }
        IEnumerator Shot(string name) { yield return new WaitForEndOfFrame(); ScreenCapture.CaptureScreenshot(Path.Combine(folder, $"{++shot:00}-{name}.png")); yield return null; yield return null; }
        IEnumerator Start()
        {
            Application.runInBackground = true; Directory.CreateDirectory(folder); Application.logMessageReceived += Heard; Session.Keep = false; yield return new WaitForSeconds(3); game = FindAnyObjectByType<AgoraGame>();
            Say($"{SystemInfo.graphicsDeviceName}, {Screen.width}x{Screen.height}, {SystemInfo.graphicsDeviceType}"); yield return Shot("title");
            game.NewGame(new MatchSetup { Region = "mideast", Seed = 33, Sundering = sunder, Layers = "scholarly,divine,mythic,mercantile,caravans,political,monumental,terrestrial".Split(',') }); yield return new WaitForSeconds(3);
            for (int n = 0; n < rounds && game.S.M.Over == null; n++)
            {
                var m = game.S.M; while (m.Pending.Count > 0) if (!(m.Pending[0].Kind == "senate" ? game.S.Answer(new SenateChoice { Law = 0 }) : game.S.Answer(0))) { Say("stuck on " + m.Pending[0].Kind); Application.Quit(1); yield break; }
                m.AutoTurn(); while (m.Pending.Count > 0) if (!(m.Pending[0].Kind == "senate" ? game.S.Answer(new SenateChoice { Law = 0 }) : game.S.Answer(0))) break;
                game.Check(false); yield return new WaitForSeconds(1.5f); if (n % 3 == 0) yield return Shot("plan"); string label = m.Now.Label; game.Check(true); float t = 0; int frames = 0; float worst = 0; if (n % 3 != 0) game.Board.Speed = 6;
                while (game.Fighting && t < 90) { t += Time.unscaledDeltaTime; frames++; worst = Mathf.Max(worst, Time.unscaledDeltaTime); if (n % 3 == 0 && frames == 150) yield return Shot("fight"); yield return null; }
                if (frames > 30) Say($"{label} {frames / t:0} fps, slowest frame {worst * 1000:0} ms, {m.You.Board.Count} creatures, health {m.You.Hp}"); while (game.Busy) yield return null; yield return new WaitForSeconds(1);
            }
            Say($"memory {UnityEngine.Profiling.Profiler.GetTotalAllocatedMemoryLong() / 1048576} MB"); Say("done"); Application.Quit();
        }
    }
}
