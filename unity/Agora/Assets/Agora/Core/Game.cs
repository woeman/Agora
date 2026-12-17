// Agora.Core: one whole game. It strings the player, the lobby and the fights together, round by round, as
// bestiary/js/main.js does, with no drawing. A view asks for the phase, calls the verbs and reads the results.
//
//   Plan -> StartFight() -> (step Fight until Over) -> EndFight() -> Plan | Carousel -> PickCarousel(i) -> Plan ... -> GameOver
using System;
using System.Collections.Generic;
using System.Linq;

namespace Agora.Core
{
    public enum Phase { Plan, Fight, Carousel, GameOver }

    public sealed class RoundResult
    {
        public string Head, Line;          // "Victory", and what happened in words
        public bool Won, Draw; public int Hurt, Dealt, Income;
        public List<string> Hatched = new List<string>(); public List<Rival> Fell = new List<Rival>();
        public string Drop;                // a component the wild creatures left
    }

    public sealed class Game
    {
        public readonly GameData G; public readonly string Region; public readonly uint Seed;
        public readonly Pool Pool; public readonly PlayerState Me; public readonly Lobby Lobby;
        public int Round = 1;
        public Phase Phase = Phase.Plan;
        public Battle Fight; public Rival Foe; public string FoeName = "";
        public List<string> Offer = new List<string>(); public List<(string cid, string by)> Taken = new List<(string, string)>();
        public int Place;                  // your finishing place once the game is over (1 = you won)
        public RoundResult Last;
        Pairing pair; List<int> order; int myTurn;

        public Game(GameData g, string region, uint seed, bool riggedOnly = false)
        {
            G = g; Region = region; Seed = seed;
            Pool = new Pool(g, g.PoolOf(region, riggedOnly));
            Me = new PlayerState(g, region, Pool, new Rng(seed), riggedOnly);
            Lobby = new Lobby(g, region, Pool, seed, riggedOnly);
        }

        public Economy.Round Now => Economy.RoundOf(Round);

        /// <summary>Start the round's fight. Returns false when your floor is empty.</summary>
        public bool StartFight()
        {
            if (Phase != Phase.Plan || Me.Board.Count == 0) return false;
            Me.TrimBoard();
            var rd = Now; List<UnitSpec> army;
            if (rd.Kind == "pve") { Foe = null; pair = null; FoeName = "Wild creatures"; army = Lobby.WildArmy(Round); }
            else
            {
                pair = Lobby.Pairings(true); Foe = pair.You; FoeName = Foe.Name;
                army = Lobby.ArmRival(Lobby.PlaceArmy(Lobby.BoardOf(Foe)), rd.Stage, Round);
            }
            Fight = new Battle(G, Me.Army(), army, unchecked(Seed + (uint)Round));
            Phase = Phase.Fight;
            return true;
        }

        /// <summary>Settle a finished fight: damage, streaks, the rivals' own fights, knock-outs, income, quests; then the next round.</summary>
        public RoundResult EndFight()
        {
            if (Phase != Phase.Fight || Fight == null || !Fight.Over) return null;
            var B = Fight; var rd = Now; var res = new RoundResult { Won = B.Winner == "A", Draw = B.Winner == "draw" };
            int hpBefore = Me.Hp, goldBefore = Me.Gold; bool rival = Foe != null;
            bool flawless = B.Units.Where(u => u.Side == 'A' && !u.Clone).All(u => u.Alive);
            var mineLeft = B.Units.Where(u => u.Alive && u.Side == 'A').Select(u => u.Star).ToList();
            var theirsLeft = B.Units.Where(u => u.Alive && u.Side == 'B').Select(u => u.Star).ToList();
            var won = new Dictionary<int, bool>();
            if (rival)
            {
                if (res.Won) { res.Dealt = Economy.DamageFor(G.Rules, rd.Stage, mineLeft); Foe.Hp -= res.Dealt; Foe.Streak = Math.Min(-1, Foe.Streak - 1); }
                else if (res.Draw) Foe.Hp -= Economy.DamageFor(G.Rules, rd.Stage, new int[0]);
                else Foe.Streak = Math.Max(1, Foe.Streak + 1);
                won[Foe.Id] = !res.Won;
            }
            if (rd.Kind == "pvp" && pair != null)
            {
                int k = 0;
                foreach (var (a, b) in pair.Pairs) { var w = Lobby.RivalFight(a, b, rd.Stage, unchecked(Seed + (uint)(Round * 31 + k++))); won[a.Id] = w == "A"; won[b.Id] = w == "B"; }
                if (pair.Ghost != null) Lobby.GhostFight(pair.Ghost, rd.Stage, unchecked(Seed + (uint)(Round * 37)));
            }
            int itemsBefore = Me.ItemTray.Count;
            // the player's own settling needs the damage first (a knock-out ends the game before income)
            int hurt = res.Won ? 0 : Economy.DamageFor(G.Rules, rd.Stage, res.Draw ? new List<int>() : theirsLeft);
            var wasAlive = Lobby.Alive.Count;
            res.Fell = Lobby.KnockOut(wasAlive + (Me.Hp - hurt > 0 ? 1 : 0));
            if (Me.Hp - hurt <= 0) { Me.Hp = 0; res.Hurt = hurt; return Finish(res, Lobby.Alive.Count + 1, "Defeat"); }
            if (Lobby.Alive.Count == 0) { res.Head = "Victory"; res.Hatched = Me.EndRound(Round, rival, B.Winner, theirsLeft, flawless); return Finish(res, 1, "Victory"); }
            res.Hatched = Me.EndRound(Round, rival, B.Winner, theirsLeft, flawless);
            res.Hurt = hpBefore - Me.Hp; res.Income = Me.Gold - goldBefore;
            if (Me.ItemTray.Count > itemsBefore) res.Drop = Me.ItemTray[Me.ItemTray.Count - 1];
            Lobby.RivalsEndRound(rd.Stage, won);
            res.Head = res.Won ? "Victory" : res.Draw ? "Stalemate" : "Defeat";
            res.Line = (res.Won ? (rival ? $"{FoeName} loses {res.Dealt} health." : "The wild creatures scatter.") : $"You lose {res.Hurt} health.") + $" +{res.Income} gold."
                + (res.Fell.Count > 1 ? $" {res.Fell.Count} keepers fall." : res.Fell.Count == 1 ? $" {res.Fell[0].Name} falls." : "")
                + (res.Drop != null ? $" The wild creatures leave behind a {G.Items[res.Drop].Name}." : "")
                + (res.Hatched.Count > 0 ? " " + string.Join(" and ", res.Hatched.Select(id => G[id].Name)) + (res.Hatched.Count > 1 ? " hatch!" : " hatches!") : "");
            Last = res; Fight = null;
            Next();
            return res;
        }

        RoundResult Finish(RoundResult res, int place, string head)
        {
            Place = place; Phase = Phase.GameOver; res.Head = head; Fight = null;
            res.Line = place == 1 ? "Every rival keeper has fallen. The court is yours." : $"You finish in place {place} of {G.Rules.Players}.";
            return Last = res;
        }

        void Next()
        {
            Round++; Phase = Phase.Plan;
            if (Now.Kind == "carousel") { StartCarousel(); return; }
            if (!Me.Locked) Me.RollShop(); Me.Locked = false;
        }

        void StartCarousel()
        {
            Offer = Lobby.CarouselOffer(Now.Stage); order = Lobby.CarouselOrder(Me.Hp); Taken.Clear();
            myTurn = order.IndexOf(0);
            RivalsPick(order.Take(Math.Max(0, myTurn)));
            Phase = Phase.Carousel;
        }

        void RivalsPick(IEnumerable<int> ids)
        {
            foreach (var id in ids.Where(i => i != 0)) { var r = Lobby.ById(id); var cid = Lobby.RivalPick(r, Offer); if (cid != null) Taken.Add((cid, r.Name)); }
        }

        /// <summary>Take one champion from the wheel, free. A full bench pays its cost in gold instead.</summary>
        public void PickCarousel(int i)
        {
            if (Phase != Phase.Carousel || i < 0 || i >= Offer.Count) return;
            var cid = Offer[i]; Offer.RemoveAt(i);
            int slot = Array.IndexOf(Me.Bench, null), copies = Me.All.Count(u => u.Cid == cid && u.Star == 1);
            if (slot >= 0) { Me.Bench[slot] = new OwnedUnit { Cid = cid }; Me.Merge(cid); }
            else if (copies >= 2) { var b = Me.Bench.ToList(); b.Add(new OwnedUnit { Cid = cid }); Me.Bench = b.ToArray(); Me.Merge(cid); }
            else { Me.Gold += G[cid].Cost; Pool.Give(cid); }
            RivalsPick(order.Skip(myTurn + 1));
            foreach (var left in Offer) Pool.Give(left);
            Offer.Clear();
            Round++; Phase = Phase.Plan;
            if (!Me.Locked) Me.RollShop(); Me.Locked = false;
        }
    }
}
