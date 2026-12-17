// The match being played, its saved file, and the rules' tables.
using System;
using System.IO;
using Agora.Core;
using UnityEngine;

namespace Agora.View
{
    public sealed class Session
    {
        public readonly Match M; public readonly MatchSetup Setup;
        static MatchData data;
        public static MatchData Data => data ??= MatchData.Load(name =>
            Resources.Load<TextAsset>("AgoraData/" + Path.GetFileNameWithoutExtension(name)).text);

        public Session(MatchSetup s) : this(new Match(AgoraData.Get(), Data, s)) { }
        Session(Match m) { M = m; Setup = m.Setup; }

        public Refusal Buy(int i) => M.Buy(i);
        public Refusal Sell(int uid) => M.Sell(uid);
        public Refusal Roll() => M.Roll();
        public Refusal BuyXp() => M.BuyXp();
        public void ToggleLock() => M.ToggleLock();
        public Refusal Place(int uid, int c, int r) => M.Place(uid, c, r);
        public Refusal ToBench(int uid) => M.ToBench(uid);
        public Refusal GiveItem(int tray, int uid, out string made) => M.GiveItem(tray, uid, out made);
        public bool Answer(int i) => M.Answer(i);
        public bool Answer(SenateChoice v) => M.Answer(v);
        public bool LayStone(string w, int n) => M.LayStone(w, n);
        public bool Equip(string relic, int uid) => M.EquipRelic(relic, uid);
        public void Tripod() => M.TripodReroll();
        /// <summary>The fight to show, or null when the round had none (the carousel).</summary>
        public MatchFight StartFight() => M.StartFight();
        public FightResult FinishFight() => M.FinishFight();

        // ------------------------------------------------------------ saving
        static string FilePath => Path.Combine(Application.persistentDataPath, "match.json");
        /// <summary>Off while the self-check plays, so it leaves your own match alone.</summary>
        public static bool Keep = true;
        public void Save()
        {
            if (!Keep) return;
            if (M.Over != null) { Forget(); return; }
            var text = M.Save(); if (text == null) return;
            try { File.WriteAllText(FilePath + ".new", text); if (File.Exists(FilePath)) File.Delete(FilePath); File.Move(FilePath + ".new", FilePath); }
            catch (IOException e) { Debug.LogWarning("Could not save the match: " + e.Message); }
        }
        public static void Forget() { if (Keep && File.Exists(FilePath)) File.Delete(FilePath); }
        public static bool HasSave => File.Exists(FilePath);
        /// <summary>The saved match, or null if there is none or it can't be read.</summary>
        public static Session Load()
        {
            try { return HasSave ? new Session(Match.Load(AgoraData.Get(), Data, File.ReadAllText(FilePath))) : null; }
            catch (Exception e) { Debug.LogWarning("Could not load the saved match: " + e.Message); return null; }
        }
    }
}
