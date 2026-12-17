// Plays whole matches through the real screens, for testing: buys, places, answers every choice, fights at high speed, to the end.
using System.IO;
using System.Linq;
using System.Reflection;
using Agora.Core;
using Agora.View;
using UnityEditor;
using UnityEngine;

namespace Agora.ViewEditor
{
    public static class AutoPlay
    {
        static float next; static int cinemas; static int rounds, fights; static string last = ""; static bool on; static float speed = 12;
        const BindingFlags Any = BindingFlags.NonPublic | BindingFlags.Public | BindingFlags.Instance;
        static string LogFile => Path.Combine(Directory.GetParent(Application.dataPath).FullName, "Logs/autoplay.txt");
        static AgoraGame Game => Object.FindAnyObjectByType<AgoraGame>();
        public static void Do(string method, params object[] args) { var g = Game; typeof(AgoraGame).GetMethod(method, Any).Invoke(g, args); }

        public static string Begin(string region, string layers, uint seed, bool sundering, bool quick, float fightSpeed)
        {
            var list = layers == "all" ? "scholarly,divine,mythic,mercantile,caravans,political,monumental,terrestrial,odyssey" : layers; File.WriteAllText(LogFile, ""); speed = fightSpeed; rounds = fights = 0; last = "";
            Game.NewGame(new MatchSetup { Region = region, Seed = seed, Quick = quick, Sundering = sundering, Layers = list.Split(',').Where(x => x != "").ToArray() });
            if (!on) { on = true; EditorApplication.update += Tick; Application.logMessageReceived += Heard; } return "begun";
        }
        public static void End() { on = false; EditorApplication.update -= Tick; Application.logMessageReceived -= Heard; }
        static void Note(string s) => File.AppendAllText(LogFile, s + "\n");
        static void Heard(string m, string stack, LogType t) { if (t == LogType.Error || t == LogType.Exception || t == LogType.Assert) Note($"{t}: {m}\n{stack}"); }

        static void Tick()
        {
            if (!EditorApplication.isPlaying) { End(); return; } if (EditorApplication.isPaused) EditorApplication.isPaused = false; if (Time.unscaledTime < next) return; next = Time.unscaledTime + .25f;
            var g = Game; if (g == null || g.S == null) return; var m = g.S.M; if (g.Fighting) { g.Board.Speed = speed; return; }
            var court = g.GetComponent<Court>(); if (court.Cinema) { cinemas++; if (cinemas > 30) court.Drowned.Skip(); return; } cinemas = 0; if (m.Over != null) { Note($"OVER place {m.Over.Place} after {rounds} rounds, {fights} fights"); End(); return; }
            if (m.Pending.Count > 0) { var q = m.Pending[0]; Note($"  choice {q.Kind}"); bool ok = q.Kind == "senate" ? g.S.Answer(new SenateChoice { Law = 0, Buy = m.You.Gold > 30 ? 1 : 0 }) : g.S.Answer(0); if (!ok) { Note("STUCK on " + q.Kind); End(); return; } Do("CloseModal"); Do("Refresh"); return; }
            if (last == m.Now.Label) { Note("STUCK in round " + last); End(); return; }
            last = m.Now.Label; rounds++; m.AutoTurn(); while (m.Pending.Count > 0 && m.Pending[0].Kind != "senate") g.S.Answer(0); if (m.Pending.Count > 0) { last = ""; rounds--; return; }
            Do("Refresh"); Do("Fight"); if (g.Fighting) fights++; Note($"{m.Now.Label} {m.Now.Kind} hp {m.You.Hp} gold {m.You.Gold} board {m.You.Board.Count} figures {g.Board.Fighters.Count}");
        }
    }
}
