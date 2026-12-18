// The whole game on screen: owns the match (Session), the floor (BoardView), the court's scenery and the interface.
// Split over three files: this one runs the rounds; AgoraGame.Hud.cs draws the planning screen and the fight's bars;
// AgoraGame.Screens.cs has the title, the choices, results and settings.
using System;
using System.Collections.Generic;
using System.Linq;
using Agora.Core;
using UnityEngine;
using UnityEngine.UIElements;

namespace Agora.View
{
    [RequireComponent(typeof(UIDocument))]
    public sealed partial class AgoraGame : MonoBehaviour
    {
        public CourtCamera Cam;
        public Light Sun;
        [Tooltip("Reference resolution on wide and tall screens")] public Vector2Int Wide = new Vector2Int(1600, 900), Tall = new Vector2Int(480, 1000);

        public Session S { get; private set; }
        public BoardView Board { get; private set; }
        public bool Fighting => Board.Battle != null;
        Match M => S.M; GameData G; ModelCatalog cat; Court court; VisualElement root; bool tall; int seen, lastStage;
        public static bool Lite => Application.isMobilePlatform || PlayerPrefs.GetInt("lite", 0) == 1;
        static float FightSpeed { get => PlayerPrefs.GetFloat("speed", 1); set => PlayerPrefs.SetFloat("speed", value); }

        void Awake()
        {
            Application.targetFrameRate = 60; G = AgoraData.Get(); cat = ModelCatalog.Get();
            gameObject.AddComponent<Sound>();
            Board = new GameObject("Board").AddComponent<BoardView>(); Board.Camera = Cam; Board.Build(cat, G, Lite); Board.Happened += OnFightEvent; Board.FightOver += OnFightOver;
            court = gameObject.AddComponent<Court>(); court.Build(this, cat, Cam, Sun); Cam.Borrowed = () => court.Cinema;
        }
        void OnEnable() { root = GetComponent<UIDocument>().rootVisualElement; }
        void Start() { root.styleSheets.Add(Resources.Load<StyleSheet>("AgoraUI/Agora")); root.AddToClassList("root"); Reflow(true); Sound.Region(null); ShowTitle(); }

        void Update()
        {
            Reflow(false); if (S != null) { TickBars(); TickNumbers(); TickWatch(); Keys(); }
            for (int i = later.Count - 1; i >= 0; i--) if (Time.unscaledTime >= later[i].at) { var a = later[i].act; later.RemoveAt(i); a(); }
        }
        readonly List<(float at, Action act)> later = new List<(float, Action)>();
        void After(float seconds, Action a) => later.Add((Time.unscaledTime + seconds, a));

        // turning a phone, or resizing the window, swaps the layout
        Vector2Int size;
        void Reflow(bool force)
        {
            var now = new Vector2Int(Screen.width, Screen.height); if (!force && now == size) return; size = now; tall = now.y > now.x;
            var ps = GetComponent<UIDocument>().panelSettings; ps.scaleMode = PanelScaleMode.ScaleWithScreenSize; ps.referenceResolution = tall ? Tall : Wide; ps.screenMatchMode = PanelScreenMatchMode.MatchWidthOrHeight; ps.match = tall ? 0 : 1;
            root.EnableInClassList("tall", tall); root.EnableInClassList("wide", !tall);
            var safe = Screen.safeArea; float k = (tall ? Tall.x : Wide.y) / (float)(tall ? now.x : now.y);
            root.style.paddingTop = (now.y - safe.yMax) * k; root.style.paddingBottom = safe.yMin * k; root.style.paddingLeft = safe.xMin * k; root.style.paddingRight = (now.x - safe.xMax) * k;
            if (shop?.parent != null) { if (tall) shop.SendToBack(); else shop.PlaceInFront(shop.parent.ElementAt(shop.parent.IndexOf(shop) == 0 ? 1 : 0)); } // on a phone the shop takes its own row
            Frame();
        }
        void Frame()
        {
            if (Cam == null) return; bool fight = S != null && Fighting; Cam.Fighting = fight; court.Phase(fight);
            Cam.Free = S == null ? new Rect(0, 0, 1, 1) : tall ? (fight ? new Rect(.01f, .13f, .98f, .72f) : new Rect(.01f, .375f, .98f, .49f))
                : fight ? new Rect(.15f, .06f, .70f, .84f) : new Rect(.15f, .29f, .70f, .635f);
        }

        // ------------------------------------------------------------ rounds
        public void NewGame(MatchSetup setup) { Session.Forget(); Enter(new Session(setup)); Announce("start"); }
        public void Continue() { var s = Session.Load(); if (s == null) { Session.Forget(); ShowTitle(); Toast("That match could not be opened, so it has been cleared."); return; } Enter(s); }
        void Enter(Session s)
        {
            Board.End(); S = s; seen = M.Events.Count; lastStage = M.Now.Stage; selected = null; court.Use(s.Setup.Sundering); court.Depth(Drowned); BuildHud(); Reflow(true); Sound.Region(M.Region); Refresh();
        }
        void Leave() { if (S != null && !Fighting) S.Save(); Board.End(); S = null; cat.Release(); Frame(); Sound.Region(null); ShowTitle(); }
        void OnApplicationPause(bool paused) { if (paused && S != null && !Fighting) S.Save(); }
        void OnApplicationQuit() { if (S != null && !Fighting) S.Save(); }

        /// <summary>For the self-check: redraw, or start the fight.</summary>
        public void Check(bool fight) { if (fight) Fight(); else { CloseModal(); Refresh(); } }
        public bool Busy => Fighting || court.Cinema;
        void Fight()
        {
            if (Fighting || S == null || court.Cinema || M.Pending.Count > 0 || M.Over != null) return;
            var f = S.StartFight();
            if (f == null) { NextRound(); return; } // the carousel round
            Select(null); Board.Sync(M.You); Board.Begin(f.B); Board.Speed = FightSpeed; Sound.Play("horn", .6f); ShowFight(f); Frame();
        }
        void OnFightOver()
        {
            var board = Board.Battle; var opp = M.Fight?.Opponent is int o ? M.Players[o] : null; int hpBefore = M.You.Hp;
            var r = S.FinishFight(); if (r == null) return; tally = Tally(board); Board.End(); court.Result(r.Won, r.Lost); ShowResult(r, opp, hpBefore);
            Sound.Play(r.Won ? "levelup" : r.Lost ? "ko" : "thud*", .7f); if (opp?.Keeper != null && M.Over == null) Speak(opp, r.Won ? "lose" : r.Lost ? "win" : null);
            NextRound();
        }
        // the Sundering falls to its shrine once the first keeper is out (modes/js/agora/sundering-state.js)
        bool Drowned => M.Players.Any(p => p.Out > 1);
        void Cinema(string kind, Action then)
        {
            if (court.Cinema) return; // one at a time: the round goes on when it ends
            Banner(kind == "fall" ? "The court gives way" : "It takes what it is owed"); hud.AddToClassList("cinema"); var skip = new Btn("Skip", () => court.Drowned.Skip(), Pane.Look.Button, "skip"); root.Add(skip);
            court.Play(kind, () => { skip.RemoveFromHierarchy(); hud.RemoveFromClassList("cinema"); then(); });
        }
        void NextRound()
        {
            if (court.Drowned && !court.Drowned.Shrine && Drowned) { HideFight(); Cinema("fall", NextRound); return; }
            HideFight(); Frame();
            if (M.Now.Stage != lastStage && M.Over == null) { lastStage = M.Now.Stage; Announce(M.Alive().Count <= 2 ? "final" : "stage"); if (M.On("odyssey")) Sound.Region(M.Region); }
            if (M.Now.Kind == "carousel" && M.Over == null) { Announce("carousel"); Sound.Cue("carousel", false); } else Sound.Resume();
            S.Save(); Refresh(); if (M.Over != null) { if (court.Drowned) Cinema("grasp", ShowOver); else ShowOver(); }
        }

        // what the rules said happened: sounds, the log and the bigger moments
        void ReadEvents()
        {
            for (; seen < M.Events.Count; seen++)
            {
                var e = M.Events[seen]; bool you = e.P == 0;
                switch (e.T)
                {
                    case "log": log.Add(e.Text); if (log.Count > 60) log.RemoveAt(0); break;
                    case "merge": if (you) { Sound.Play("combine", .8f); Toast(CreatureLooks.Title(e.Cid, e.N) is string t ? $"{G[e.Cid].Name} rises to {e.N} stars: <b>{t}</b>" : $"{G[e.Cid].Name} rose to {e.N} stars"); } break;
                    case "level": if (you) { Sound.Play("levelup", .6f); Toast($"Level {e.N}. One more place on the floor"); } break;
                    case "hatch": Sound.Cue("dragon-quest", true); Toast($"{G[e.Cid].Name}’s egg hatches. {G[e.Cid].Quest?.Unlock}"); break;
                    case "out": if (!you) { Toast($"{M.Players[e.P].Name} is out"); Speak(M.Players[e.P], "out"); } break;
                }
            }
        }
        void Announce(string when) { if (Session.Data.Announcer.TryGetValue(when, out var l) && l.Length > 0) Banner(Kit.Pick(l)); }
        void Speak(MatchPlayer p, string when) { if (when != null && p.Keeper != null && p.Keeper.Lines.TryGetValue(when, out var l) && l.Length > 0) { var line = Kit.Pick(l); After(1.2f, () => Toast($"<b>{p.Name}</b>  “{line}”")); } }

        // ------------------------------------------------------------ doing things
        static string Why(Refusal r) => r switch
        {
            Refusal.NotEnoughGold => "Not enough gold", Refusal.BenchFull => "The bench is full", Refusal.MaxLevel => "You are at the top level", Refusal.OneDragon => "Only one dragon may take the floor",
            Refusal.FloorFull => "The floor is full. Level up for another place", Refusal.NotYourHalf => "Place creatures on your own half", _ => "That can't be done",
        };
        bool Try(Refusal r, string sound) { if (r == Refusal.None) Sound.Play(sound, .6f); else { Sound.Play("wrong", .5f); Toast(Why(r)); } Refresh(); return r == Refusal.None; }
        void Buy(int slot) { if (slot < M.You.Shop.Count && M.You.Shop[slot] != null) Try(S.Buy(slot), "buy"); }
        void Roll() => Try(S.Roll(), "paper");
        void Xp() => Try(S.BuyXp(), "coin");
        void Sell(int uid) { if (selected == uid) selected = null; if (M.You.Owned.Any(u => u.Uid == uid)) Try(S.Sell(uid), "coin"); }
        void Give(int tray, int uid) { var r = S.GiveItem(tray, uid, out var made); if (r != Refusal.None) { Sound.Play("wrong", .5f); Toast("It can't carry more"); } else { Sound.Play(made != null ? "combine" : "place", .7f); if (made != null) Toast("Forged " + G.Items[made].Name); } pickedItem = null; Refresh(); }

        void Keys()
        {
            var k = UnityEngine.InputSystem.Keyboard.current; if (k == null || modal != null || court.Cinema) return;
            if (k.escapeKey.wasPressedThisFrame) { if (selected != null || pickedItem != null) { Select(null); } else ShowSettings(); }
            if (Fighting) { if (k.spaceKey.wasPressedThisFrame) CycleSpeed(); return; }
            if (k.dKey.wasPressedThisFrame) Roll(); if (k.fKey.wasPressedThisFrame) Xp(); if (k.spaceKey.wasPressedThisFrame) Fight();
            if (k.eKey.wasPressedThisFrame && selected is int u) Sell(u);
            if (k.digit1Key.wasPressedThisFrame) Buy(0); if (k.digit2Key.wasPressedThisFrame) Buy(1); if (k.digit3Key.wasPressedThisFrame) Buy(2); if (k.digit4Key.wasPressedThisFrame) Buy(3); if (k.digit5Key.wasPressedThisFrame) Buy(4);
        }
    }
}
