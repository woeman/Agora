// Agora.Core: the fight. A port of bestiary/js/sim.js with formation.js, in formation mode, which is how every fight
// is played since Dec 17: each champion holds its cell, steps out to strike, and walks back.
// Pure rules: no scenes, no time of its own. Call Step(dt) as often as you like (the web game uses 0.05 s);
// read Units for health and positions, and Events for what to draw. A seed gives the same fight as the web game
// (unity/CoreTests replays the web game's own fights and checks every outcome matches).
//
// Not ported: the old free-for-all movement (sim.js without `formation`), which no game mode uses any more.
using System;
using System.Collections.Generic;
using System.Linq;

namespace Agora.Core
{
    public sealed class UnitSpec
    {
        public string Cid; public int Star, C, R; public IList<string> Items;
        public int? Source;  // the owner's id for this creature (Match), so a relic finds its holder
        public UnitSpec(string cid, int star, int c, int r, IList<string> items = null) { Cid = cid; Star = star; C = c; R = r; Items = items ?? new string[0]; }
    }

    public sealed class BattleEvent
    {
        public string T;        // atk, sortie, home, cast, dmg, heal, dodge, miss, crit, block, stun, rise, die, shield, spawn, sky, grab, stomp, end
        public int U, A, B;     // the unit it happened to; for atk/sortie, attacker A and target B
        public double N;        // damage or healing; for sortie, the time out
        public string How;      // damage: atk, ab, poison, splash, light
        public override string ToString() => $"{T} u{U} a{A} b{B} {N} {How}";
    }

    sealed class Buff { public double As, T; }
    sealed class PoisonTick { public double Dps, T; }
    sealed class Sortie { public BattleUnit Tgt; public bool Hit; public double HitAt, BackAt; }
    sealed class HoardFire { public double Start, Power, Damage, Healing; public int Next; public HashSet<int> Staggered = new HashSet<int>(); }

    public sealed class BattleUnit
    {
        public int Uid; public string Cid; public char Side; public int Star, C, R, HomeC, HomeR; public Champion D;
        public double Hp, MaxHp, Atk, As, Arm, Range, MaxMana, Mana, Cd, Stun, Shield, Dodge, Steal, Venom, Revive;
        public double AtkMul = 1, AsMul = 1, DmgMul = 1, TauntT, Miss, MissT, Weak, WeakT, Crit, Leech, Splash, AbMul = 1, AbTaken = 1, ManaMul = 1, StunMul = 1, Trap, Regen;
        public int Heads; public bool Raged, Alive = true, Revived, Clone, Cloned, Hopped;
        public BattleUnit Target, Taunt, Ward;
        internal List<Buff> Buffs = new List<Buff>();
        internal List<PoisonTick> Poison = new List<PoisonTick>();
        internal double PAcc, RAcc;
        internal Sortie Out;
        internal HoardFire Hoard;
        public List<string> Items = new List<string>();
        // set by the match layers (MatchLayers.cs)
        public int? Source; public string Relic; public bool Hidden, Overcame, Mourned; public double HiddenT, FirstStrikeT, SunAcc, CitadelArm;
        // tallies for the after-fight panel
        public double Dealt, Taken, Healed, Blocked, Shielded; public int Casts, Finishes;
        public bool IsOut => Out != null;
        public override string ToString() => $"{Cid}#{Uid}({Side} {C},{R} hp {Hp})";
    }

    public sealed class Battle
    {
        public readonly GameData G;
        public readonly List<BattleUnit> Units = new List<BattleUnit>();
        public readonly List<BattleEvent> Events = new List<BattleEvent>();
        public double T;
        public bool Over;
        public string Winner;  // "A", "B" or "draw"
        public readonly Rng R;
        readonly Dictionary<char, SideState> side = new Dictionary<char, SideState> { ['A'] = new SideState(), ['B'] = new SideState() };
        double stunMul = 1;  // the caster's, while a power resolves (Juggernauts' longer stuns)
        int uid;
        Rules Ru => G.Rules;
        /// <summary>What the match layers do around each step; null in a plain fight.</summary>
        public Action<double> BeforeStep, AfterStep;
        public SideState SideOf(char sd) => side[sd];

        public sealed class SideState { public FightLayers Layers; public double HealMul = 1, GuardAura, Sky, SkyT, Mirage, Story; public int Weigh, Weighed; }

        /// <summary>Side A (you) holds rows Half..Rows-1, side B rows 0..Half-1. firstUid only matters when matching a web fight exactly.</summary>
        public Battle(GameData g, IEnumerable<UnitSpec> a, IEnumerable<UnitSpec> b, uint seed = 1, int firstUid = 1)
        {
            G = g; R = new Rng(seed); uid = firstUid;
            foreach (var s in a) Units.Add(MakeUnit(s, 'A'));
            foreach (var s in b) Units.Add(MakeUnit(s, 'B'));
            ApplySynergies('A'); ApplySynergies('B');
            foreach (var u in Units) { u.HomeC = u.C; u.HomeR = u.R; }
        }

        /// <summary>Run to the end at the web game's step (tests, balance, rival-against-rival fights).</summary>
        public Battle Run(double dt = .05) { while (!Over) Step(dt); return this; }

        // ------------------------------------------------------------ making units
        public static (double hp, double atk, double asp, double arm, int range, int mana) StatsOf(GameData g, string cid, int star)
        {
            var d = g[cid]; var m = g.Rules.KindMod[d.Kind]; var r = g.Rules;
            return (Num.Round(r.BaseHp[d.Cost] * m.hp * r.StarHp[star] * d.HpMul), Num.Round(r.BaseAtk[d.Cost] * m.atk * r.StarAtk[star] * d.AtkMul), m.asp, m.arm, d.Range, d.Mana);
        }

        BattleUnit MakeUnit(UnitSpec spec, char sd)
        {
            var d = G[spec.Cid]; var s = StatsOf(G, spec.Cid, spec.Star);
            var u = new BattleUnit
            {
                Uid = uid++, Cid = spec.Cid, Side = sd, Star = spec.Star, C = spec.C, R = spec.R, D = d,
                Hp = s.hp, MaxHp = s.hp, Atk = s.atk, As = s.asp, Arm = s.arm, Range = s.range, MaxMana = s.mana,
                Cd = .3 + (spec.C % 3) * .08, Revive = d.Revive, Heads = d.Ability.N, Source = spec.Source,
            };
            ApplyItems(u, spec.Items);
            return u;
        }

        void ApplyItems(BattleUnit u, IList<string> items)
        {
            if (items == null || items.Count == 0) return;
            foreach (var id in items)
            {
                var f = G.Items[id].Fx;
                if (f.Atk != 0) u.Atk = Num.Round(u.Atk * (1 + f.Atk)); if (f.As != 0) u.As *= 1 + f.As; if (f.Ab != 0) u.AbMul *= 1 + f.Ab; if (f.Dmg != 0) u.DmgMul *= 1 + f.Dmg;
                if (f.Hp != 0) { u.MaxHp += f.Hp; u.Hp = u.MaxHp; } if (f.Arm != 0) u.Arm += f.Arm; if (f.Mana != 0) u.Mana += f.Mana;
                if (f.Ward != 0) u.AbTaken *= 1 - f.Ward; if (f.Crit != 0) u.Crit += f.Crit; if (f.Dodge != 0) u.Dodge += f.Dodge; if (f.Leech != 0) u.Leech += f.Leech;
                if (f.Splash != 0) u.Splash += f.Splash; if (f.Regen != 0) u.Regen += f.Regen;
            }
            foreach (var id in items) { var f = G.Items[id].Fx; if (f.Shield != 0) u.Shield += Num.Round(u.MaxHp * f.Shield); }
            u.Mana = Math.Min(u.Mana, u.MaxMana); u.Items = items.ToList();
        }

        // ------------------------------------------------------------ synergies (sim.js applySynergies)
        static readonly Dictionary<string, double[]> Tiers = new Dictionary<string, double[]>
        {
            ["beast"] = new[] { 0, .15, .25, .4 }, ["serpent"] = new double[] { 0, 20, 35, 60 }, ["winged"] = new[] { 0, .15, .25, .4 },
            ["guardian"] = new double[] { 0, 20, 45, 80 }, ["trickster"] = new[] { 0, .35, .65, 1 }, ["deathless"] = new[] { 0, .25, .4, .6 },
            ["olympus"] = new[] { 1, 1.1, 1.2, 1.35, 1.55 }, ["norse"] = new[] { 1, .9, .8, .65 }, ["wildArm"] = new double[] { 0, 25, 50 }, ["wildRegen"] = new[] { 0, .02, .04 },
            ["bulwark"] = new[] { 1, 1.2, 1.4, 1.7 }, ["juggernautArm"] = new double[] { 0, 15, 30, 50 }, ["juggernautStun"] = new[] { 1, 1.3, 1.6, 2 },
            ["brawler"] = new[] { 1, 1.15, 1.3, 1.5 }, ["assassin"] = new[] { 0, .15, .3, .45 }, ["devourer"] = new[] { 0, .1, .2, .35 }, ["hunter"] = new[] { 0, .35, .7 },
            ["sorcerer"] = new[] { 1, 1.2, 1.45, 1.8 }, ["hexer"] = new[] { 1, .85, .7, .55 }, ["trapper"] = new[] { 0, .6, 1.2 }, ["mystic"] = new[] { 1, 1.25, 1.5, 1.9 },
            ["dragonkin"] = new[] { 1, .85, .7 }, ["west"] = new double[] { 0, 10, 20, 30, 45 }, ["central"] = new[] { 1, 1.2, 1.45, 1.8 }, ["south"] = new double[] { 0, 80, 180, 320 },
            ["mesopotamia"] = new[] { 1, .9, .8, .7, .55 }, ["persia"] = new[] { 1, 1.1, 1.2, 1.35, 1.55 }, ["arabia"] = new[] { 0, .15, .25, .35, .45 },
            ["india"] = new double[] { 0, 100, 200, 320, 480 }, ["china"] = new[] { 1, 1.15, 1.3, 1.5, 1.75 }, ["japan"] = new[] { 0, .1, .15, .22, .3 },
        };

        void ApplySynergies(char sd)
        {
            var mine = Units.Where(u => u.Side == sd).ToList(); var other = Units.Where(u => u.Side != sd).ToList(); var S = side[sd];
            foreach (var kv in Synergies.Counts(G, mine.Select(u => u.Cid)))
            {
                string k = kv.Key; int t = Synergies.Tier(G, k, kv.Value); if (t == 0) continue;
                var members = mine.Where(u => u.D.HasTrait(k)).ToList();
                double V(string key) => Tiers[key][t];
                switch (k)
                {
                    case "beast": members.ForEach(u => u.Steal = V(k)); break;
                    case "serpent": members.ForEach(u => u.Venom = V(k)); break;
                    case "winged": members.ForEach(u => u.Dodge += V(k)); break;
                    case "guardian": members.ForEach(u => u.Arm += V(k)); if (t >= 2) S.GuardAura = 15; break;
                    case "trickster": members.ForEach(u => u.Mana = Math.Max(u.Mana, Num.Round(u.MaxMana * V(k)))); break;
                    case "deathless": members.ForEach(u => u.Revive = Math.Max(u.Revive, V(k))); break;
                    case "olympus": mine.ForEach(u => u.DmgMul *= V(k)); break;
                    case "norse": other.ForEach(u => u.AsMul *= V(k)); break;
                    case "wild": members.ForEach(u => { u.Arm += V("wildArm"); u.Regen += V("wildRegen"); }); break;
                    case "bulwark": members.ForEach(u => { u.MaxHp = Num.Round(u.MaxHp * V(k)); u.Hp = u.MaxHp; }); break;
                    case "juggernaut": members.ForEach(u => { u.Arm += V("juggernautArm"); u.StunMul = V("juggernautStun"); }); break;
                    case "brawler": members.ForEach(u => u.AtkMul *= V(k)); break;
                    case "assassin": members.ForEach(u => u.Crit += V(k)); break;
                    case "devourer": members.ForEach(u => u.Leech += V(k)); break;
                    case "hunter": members.ForEach(u => u.Splash += V(k)); break;
                    case "sorcerer": members.ForEach(u => u.AbMul *= V(k)); break;
                    case "hexer": other.ForEach(u => u.ManaMul *= V(k)); break;
                    case "trapper": members.ForEach(u => u.Trap = V(k)); break;
                    case "mystic": S.HealMul = V(k); break;
                    case "dragonkin": members.ForEach(u => u.AbTaken *= V(k)); break;
                    case "nile": S.Weigh = t; break;
                    case "west": S.Story = V(k); break;
                    case "central": members.ForEach(u => { u.MaxHp = Num.Round(u.MaxHp * V(k)); u.Hp = u.MaxHp; }); break;
                    case "south": S.Sky = V(k); S.SkyT = 4; break;
                    case "mesopotamia": other.ForEach(u => u.DmgMul *= V(k)); break;
                    case "persia": mine.ForEach(u => u.AsMul *= V(k)); break;
                    case "arabia": S.Mirage = V(k); break;
                    case "india": mine.ForEach(u => { u.Shield += V(k); u.Shielded += V(k); }); break;
                    case "china": members.ForEach(u => u.AtkMul *= V(k)); break;
                    case "japan": other.ForEach(u => { u.Miss = Math.Max(u.Miss, V(k)); u.MissT = 1e9; }); break;
                }
            }
            if (S.Mirage > 0) foreach (var u in mine.Where(u => u.D.Realm == "arabia")) u.Dodge = Math.Min(.7, u.Dodge + S.Mirage);
            if (S.GuardAura > 0) foreach (var u in mine) if (mine.Any(g => g != u && g.D.Kind == "guardian" && Cheb(g, u) == 1)) u.Arm += S.GuardAura;
        }

        // ------------------------------------------------------------ helpers
        static int Cheb(BattleUnit a, BattleUnit b) => Math.Max(Math.Abs(a.C - b.C), Math.Abs(a.R - b.R));
        static int ChebHome(BattleUnit a, BattleUnit b) => Math.Max(Math.Abs(a.HomeC - b.C), Math.Abs(a.HomeR - b.R));
        List<BattleUnit> Foes(BattleUnit u) => Units.Where(v => v.Alive && v.Side != u.Side).ToList();
        List<BattleUnit> Friends(BattleUnit u) => Units.Where(v => v.Alive && v.Side == u.Side).ToList();
        bool Free(int c, int r) => c >= 0 && c < Ru.Cols && r >= 0 && r < Ru.Rows && !Units.Any(v => v.Alive && v.C == c && v.R == r);
        void Emit(BattleEvent e) { Events.Add(e); if (Events.Count > 4000) Events.RemoveRange(0, 1000); }
        static bool ForcedTarget(BattleUnit u) => u.Taunt != null && u.Taunt.Alive && u.TauntT > 0 && (!u.D.Skyborne || !u.Taunt.Hidden);
        double AbilityStar(BattleUnit u) => Ru.StarAbility[u.Star];

        // ------------------------------------------------------------ damage, healing, death
        double Damage(BattleUnit src, BattleUnit tgt, double amt, string how, double manaShare = 1)
        {
            if (!tgt.Alive) return 0;
            if (how == "atk")
            {
                if (tgt.Dodge != 0 && R.Next() < tgt.Dodge) { Emit(new BattleEvent { T = "dodge", U = tgt.Uid }); return 0; }
                if (src.MissT > 0 && R.Next() < src.Miss) { Emit(new BattleEvent { T = "miss", U = src.Uid }); return 0; }
            }
            double n = amt * (src != null ? src.DmgMul * (src.WeakT > 0 ? 1 - src.Weak : 1) : 1);
            if (src != null && src.Crit != 0 && (how == "atk" || how == "ab") && R.Next() < src.Crit) { n *= 2; Emit(new BattleEvent { T = "crit", U = tgt.Uid }); }
            if (how == "ab") n *= (src != null ? src.AbMul : 1) * tgt.AbTaken;
            double raw = n;
            if (how != "poison") n *= 100 / (100 + Math.Max(0, tgt.Arm));
            n = Math.Max(1, Num.Round(n)); tgt.Blocked += Math.Max(0, Num.Round(raw) - n);
            if (tgt.Shield > 0) { double s = Math.Min(tgt.Shield, n); tgt.Shield -= s; n -= s; tgt.Blocked += s; if (n == 0) { Emit(new BattleEvent { T = "block", U = tgt.Uid }); return 0; } }
            tgt.Hp -= n; if (src != null) src.Dealt += n; tgt.Taken += n;
            Emit(new BattleEvent { T = "dmg", U = tgt.Uid, N = n, How = how });
            if (how == "atk" || how == "ab") tgt.Mana = Math.Min(tgt.MaxMana, tgt.Mana + 4 * manaShare * tgt.ManaMul);
            if (tgt.Hp <= 0) Kill(tgt, src);
            if (src != null && src.Leech != 0 && src.Alive && src != tgt) Heal(src, n * src.Leech);
            if (src != null && src.Trap != 0 && how == "ab" && tgt.Alive) StunUnit(tgt, src.Trap);
            return n;
        }

        void Heal(BattleUnit u, double n, BattleUnit src = null)
        {
            if (!u.Alive) return;
            double h = Math.Min(u.MaxHp - u.Hp, Num.Round(n * side[u.Side].HealMul));
            if (h > 0) { u.Hp += h; (src ?? u).Healed += h; Emit(new BattleEvent { T = "heal", U = u.Uid, N = h }); }
        }

        void Kill(BattleUnit u, BattleUnit src)
        {
            u.Hoard = null;
            var S = side[u.Side];
            if (u.Revive != 0 && !u.Revived) { u.Revived = true; u.Hp = Num.Round(u.MaxHp * u.Revive); u.Poison.Clear(); Emit(new BattleEvent { T = "rise", U = u.Uid }); return; }
            if (S.Weigh > 0 && S.Weighed < S.Weigh) { S.Weighed++; u.Hp = Num.Round(u.MaxHp * .4); u.Poison.Clear(); Emit(new BattleEvent { T = "rise", U = u.Uid, How = "weigh" }); return; }
            if (src != null && src.Side != u.Side) src.Finishes++;
            u.Alive = false; u.Hp = 0; Emit(new BattleEvent { T = "die", U = u.Uid });
        }

        void StunUnit(BattleUnit u, double s)
        {
            s *= stunMul;
            if (u.Alive && s > 0) { u.Stun = Math.Max(u.Stun, s); Emit(new BattleEvent { T = "stun", U = u.Uid, N = s }); }
        }

        /// <summary>A bolt from outside the fight (Zeus): armour and shields count, dodging and synergies don't.</summary>
        public void Smite(BattleUnit v, double n)
        {
            if (!v.Alive) return;
            n = Num.Round(n * 100 / (100 + Math.Max(0, v.Arm)));
            if (v.Shield > 0) { double s = Math.Min(v.Shield, n); v.Shield -= s; n -= s; }
            Emit(new BattleEvent { T = "zap", U = v.Uid }); if (n <= 0) return;
            v.Hp -= n; Emit(new BattleEvent { T = "dmg", U = v.Uid, N = n, How = "light" });
            if (v.Hp > 0) return;
            if (v.Revive != 0 && !v.Revived) { v.Revived = true; v.Hp = Num.Round(v.MaxHp * v.Revive); Emit(new BattleEvent { T = "rise", U = v.Uid }); }
            else { v.Alive = false; v.Hp = 0; Emit(new BattleEvent { T = "die", U = v.Uid }); }
        }

        /// <summary>Healing from outside the fight (Ra).</summary>
        public void Mend(BattleUnit u, double n)
        {
            if (!u.Alive || u.Hp >= u.MaxHp) return;
            double h = Math.Min(u.MaxHp - u.Hp, Num.Round(n)); u.Hp += h; if (h >= 8) Emit(new BattleEvent { T = "heal", U = u.Uid, N = h });
        }

        static void PoisonUnit(BattleUnit u, double dps, double t) { if (u.Alive) u.Poison.Add(new PoisonTick { Dps = dps, T = t }); }

        void Shield(BattleUnit by, BattleUnit v, double amount) { v.Shield += amount; by.Shielded += amount; Emit(new BattleEvent { T = "shield", U = v.Uid }); }

        // ------------------------------------------------------------ powers (sim.js cast)
        void Cast(BattleUnit u, BattleUnit t)
        {
            var a = u.D.Ability; double P = a.Power * AbilityStar(u); var E = Foes(u); var A = Friends(u);
            u.Casts++;
            Emit(new BattleEvent { T = "cast", U = u.Uid, B = t.Uid, How = a.Name });
            stunMul = u.StunMul; double SH = side[u.Side].HealMul;
            List<BattleUnit> Near(BattleUnit x, double r) => E.Where(v => Cheb(v, x) <= r).ToList();
            BattleUnit Farthest() => E.Where(v => !v.Hidden).OrderByDescending(v => Cheb(v, u)).FirstOrDefault() ?? t;
            void HitAll(IEnumerable<BattleUnit> list) { foreach (var v in list) { Damage(u, v, P, "ab"); StunUnit(v, a.Stun); } }

            switch (u.Clone ? "strike" : a.Type)
            {
                case "strike": Damage(u, t, P != 0 ? P : 160 * AbilityStar(u), "ab"); StunUnit(t, a.Stun); break;
                case "charge": Damage(u, t, P, "ab"); StunUnit(t, a.Stun); if (a.Cleanse) u.Poison.Clear(); break;
                case "leap": case "pull": { var f = Farthest(); u.Target = f; Damage(u, f, P, "ab"); StunUnit(f, a.Stun); break; }
                case "multi": case "hydra":
                    HitAll(E.OrderBy(v => Cheb(v, u)).Take(a.Type == "hydra" ? u.Heads : a.N).ToList());
                    if (a.Type == "hydra") u.Heads++;
                    break;
                case "gaze": HitAll(Near(u, a.Radius)); break;
                case "cleave": foreach (var v in Near(t, 1)) { Damage(u, v, P, "ab"); if (a.Poison != 0) PoisonUnit(v, a.Poison * AbilityStar(u), 3); } break;
                case "shield": foreach (var v in A.Where(v => Cheb(v, u) <= a.Radius)) Shield(u, v, P * SH); break;
                case "drain": Heal(u, Damage(u, t, P, "ab")); break;
                case "breath":
                {
                    var hit = a.Radius != 0 ? Near(u, a.Radius) : Near(t, 1);
                    if (u.Cid == "fafnir") { u.Hoard = new HoardFire { Start = T, Power = P }; break; }
                    double got = 0; foreach (var v in hit) got += Damage(u, v, P, "ab");
                    if (a.Heal != 0) Heal(u, got * a.Heal);
                    break;
                }
                case "haste": foreach (var v in A) v.Buffs.Add(new Buff { As = a.Power, T = a.Duration }); break;
                case "frenzy": u.Buffs.Add(new Buff { As = a.Power, T = a.Duration }); break;
                case "scream": foreach (var v in Near(u, a.Radius)) { Damage(u, v, P, "ab"); v.Weak = a.Weak; v.WeakT = 3; } break;
                case "stomp":
                    foreach (var v in Near(u, a.Radius)) { Damage(u, v, P, "ab"); if (a.Taunt != 0) { v.Taunt = u; v.TauntT = a.Taunt; } }
                    if (a.ShieldAllies != 0) foreach (var v in A.Where(v => Cheb(v, u) <= 2)) Shield(u, v, a.ShieldAllies * AbilityStar(u));
                    break;
                case "taunt": Shield(u, u, P * SH); foreach (var v in Near(u, a.Radius)) { v.Taunt = u; v.TauntT = a.Duration; } break;
                case "heal": foreach (var v in A.OrderBy(v => v.Hp / v.MaxHp).Take(a.N).ToList()) Heal(v, P, u); break;
                case "silence": Damage(u, t, P, "ab"); StunUnit(t, a.Stun); t.Mana = 0; break;
                case "rage": if (!u.Raged) { u.Raged = true; u.AtkMul *= 1 + a.Power; u.AsMul *= 1 + a.Power / 2; } Heal(u, u.MaxHp * a.Heal); break;
                case "row": HitAll(E.Where(v => v.R == t.R).ToList()); break;
                case "stampede": HitAll(E.Where(v => v.C == t.C).ToList()); break;
                case "roots": HitAll(Near(t, 1)); break;
                case "storm": HitAll(Near(t, a.Radius)); break;
                case "devour":
                    Damage(u, t, P, "ab");
                    if (t.Alive && t.Hp / t.MaxHp < a.Exec) { Emit(new BattleEvent { T = "devour", U = t.Uid }); t.Hp = 0; Kill(t, u); Heal(u, u.MaxHp * .15); }
                    break;
                case "blind": foreach (var v in E) { Damage(u, v, P, "ab"); v.Miss = a.Miss; v.MissT = a.Duration; } break;
                case "web":
                {
                    var two = new List<BattleUnit> { t }; two.AddRange(E.Where(v => v != t).OrderBy(v => Cheb(v, t)).Take(1));
                    HitAll(two); break;
                }
                case "cloud": foreach (var v in Near(t, a.Radius)) PoisonUnit(v, P, a.Duration); break;
                case "blink": Damage(u, t, P, "ab"); break;
                case "chain":
                {
                    var cur = t; var hit = new HashSet<BattleUnit>();
                    for (int i = 0; i < a.N && cur != null; i++)
                    {
                        hit.Add(cur); Damage(u, cur, P, "ab");
                        var from = cur; cur = E.Where(v => v.Alive && !hit.Contains(v)).OrderBy(v => Cheb(v, from)).FirstOrDefault();
                    }
                    break;
                }
                case "clone":
                {
                    int[] spot = null;
                    for (int dc = -1; dc <= 1 && spot == null; dc++) for (int dr = -1; dr <= 1 && spot == null; dr++) if (Free(u.C + dc, u.R + dr)) spot = new[] { u.C + dc, u.R + dr };
                    if (spot != null && !u.Cloned)
                    {
                        u.Cloned = true;
                        var k = MakeUnit(new UnitSpec(u.Cid, u.Star, spot[0], spot[1]), u.Side);
                        k.Clone = true; k.MaxHp = u.MaxHp; k.Hp = Num.Round(u.MaxHp * a.Power); k.Arm = u.Arm; k.Steal = u.Steal; k.Dodge = u.Dodge;
                        k.Venom = u.Venom; k.DmgMul = u.DmgMul; k.AsMul = u.AsMul; k.HomeC = k.C; k.HomeR = k.R;
                        Units.Add(k); Emit(new BattleEvent { T = "spawn", U = k.Uid });
                    }
                    else Damage(u, t, 160 * AbilityStar(u), "ab");
                    break;
                }
            }
            stunMul = 1;
            var S = side[u.Side];
            if (S.Story != 0) foreach (var v in A) if (v != u && v.D.Realm == "west") v.Mana = Math.Min(v.MaxMana, v.Mana + S.Story * v.ManaMul);
        }

        // Fafnir's Hoard Fire: three stomps over 2.6 s share one cast's power. (Push-back is off in formation fights.)
        static readonly double[][] Footfalls = { new[] { .4, .25 }, new[] { 1.2, .25 }, new[] { 2, .5 } };
        void AdvanceHoardFire(BattleUnit u)
        {
            var h = u.Hoard; var a = u.D.Ability; double elapsed = T - h.Start + 1e-9;
            while (h.Next < Footfalls.Length && elapsed >= Footfalls[h.Next][0])
            {
                double share = Footfalls[h.Next][1];
                Emit(new BattleEvent { T = "stomp", U = u.Uid, N = h.Next++ });
                double dealt = 0;
                foreach (var v in Foes(u))
                {
                    int distance = Cheb(u, v); if (distance > a.Radius) continue;
                    dealt += Damage(u, v, h.Power * share, "ab", share);
                    if (!v.Alive || distance != 1 || h.Staggered.Contains(v.Uid)) continue;
                    h.Staggered.Add(v.Uid); StunUnit(v, a.Stun);
                }
                h.Damage += dealt;
                double total = Num.Round(h.Damage * a.Heal);
                Heal(u, total - h.Healing); h.Healing = total;
            }
            if (elapsed >= a.Duration) u.Hoard = null;
        }

        // ------------------------------------------------------------ the clock (sim.js step)
        public void Step(double dt)
        {
            if (Over) return;
            BeforeStep?.Invoke(dt);
            foreach (var u in Units)
            {
                if (u.FirstStrikeT > 0) { u.FirstStrikeT -= dt; if (u.FirstStrikeT <= 0) u.AsMul /= 1.15; } // Sun Tzu's opening
                if (u.HiddenT > 0) { u.HiddenT -= dt; if (u.HiddenT <= 0) u.Hidden = false; }            // the Ring of Gyges
            }
            if (T == 0)
                foreach (var u in Units.ToList())
                {
                    if (u.D.Grab == 0 || !u.Alive) continue; // the Kraken's arms: it holds the farthest rival a moment at the bell
                    var E = Foes(u).Where(v => !v.Hidden); BattleUnit f = null;
                    foreach (var v in E) if (f == null || Cheb(v, u) > Cheb(f, u)) f = v;
                    if (f != null && Cheb(f, u) > u.Range) { Emit(new BattleEvent { T = "grab", A = u.Uid, B = f.Uid }); stunMul = 1; StunUnit(f, u.D.Grab); u.Target = f; }
                }
            T += dt;
            foreach (var sd in new[] { 'A', 'B' })
            {
                var S = side[sd]; if (S.Sky == 0) continue;
                S.SkyT -= dt;
                if (S.SkyT <= 0)
                {
                    S.SkyT += 4;
                    var E = Units.Where(v => v.Alive && v.Side != sd).ToList();
                    if (E.Count > 0) { var v = E[(int)Math.Floor(R.Next() * E.Count)]; Emit(new BattleEvent { T = "sky", U = v.Uid }); Damage(null, v, S.Sky, "light"); }
                }
            }
            for (int i = 0; i < Units.Count; i++) // Units can grow mid-loop (clones), and they act this same step, as in the web game
            {
                var u = Units[i]; if (!u.Alive) continue;
                u.Buffs.RemoveAll(b => (b.T -= dt) <= 0);
                if (u.TauntT > 0) u.TauntT -= dt; if (u.MissT > 0) u.MissT -= dt; if (u.WeakT > 0) u.WeakT -= dt;
                if (u.Poison.Count > 0)
                {
                    double n = 0; u.Poison.RemoveAll(p => { n += p.Dps * dt; return (p.T -= dt) <= 0; });
                    u.PAcc += n;
                    if (u.PAcc >= 20 || u.Poison.Count == 0) { double k = Num.Round(u.PAcc); u.PAcc = 0; if (k != 0) Damage(null, u, k, "poison"); if (!u.Alive) continue; }
                }
                if (u.Regen != 0 && u.Hp < u.MaxHp) { u.RAcc += u.MaxHp * u.Regen * dt; if (u.RAcc >= 25) { Heal(u, u.RAcc); u.RAcc = 0; } }
                if (u.Stun > 0) { u.Stun -= dt; continue; }
                if (u.Hoard != null) continue;
                FormationAct(u, dt);
            }
            foreach (var u in Units.ToList()) if (u.Alive && u.Hoard != null) AdvanceHoardFire(u);
            bool aLive = Units.Any(u => u.Alive && u.Side == 'A'), bLive = Units.Any(u => u.Alive && u.Side == 'B');
            if (!aLive || !bLive || T >= Ru.MaxFightSeconds)
            {
                Over = true; Winner = aLive && !bLive ? "A" : bLive && !aLive ? "B" : "draw";
                Emit(new BattleEvent { T = "end", How = Winner });
            }
            AfterStep?.Invoke(dt);
        }

        void Strike(BattleUnit u, BattleUnit t, bool outward = false)
        {
            Emit(new BattleEvent { T = "atk", A = u.Uid, B = t.Uid, How = outward ? "out" : u.Range > 1 ? "ranged" : "melee" });
            double n = Damage(u, t, u.Atk * u.AtkMul, "atk");
            u.Mana = Math.Min(u.MaxMana, u.Mana + 10 * u.ManaMul);
            if (n != 0 && u.Steal != 0) Heal(u, n * u.Steal);
            if (n != 0 && u.Splash != 0) { var s = Foes(u).FirstOrDefault(v => v != t && Cheb(v, t) == 1); if (s != null) Damage(u, s, u.Atk * u.AtkMul * u.Splash, "splash"); }
            if (n != 0 && u.Venom != 0) PoisonUnit(t, u.Venom, 3);
        }

        // ------------------------------------------------------------ formation (formation.js)
        void FormationAct(BattleUnit u, double dt)
        {
            double asNow = u.As * u.AsMul * (1 + u.Buffs.Sum(b => b.As));
            if (u.Cd > 0) u.Cd -= dt * asNow; // the next swing winds up while walking
            var o = u.Out;
            if (o != null)
            {
                if (!o.Hit && T >= o.HitAt) { o.Hit = true; if (o.Tgt.Alive && !o.Tgt.Hidden) { Strike(u, o.Tgt, true); if (u.D.Move == "hopper") u.Hopped = true; } }
                if (T >= o.BackAt) { u.Out = null; Emit(new BattleEvent { T = "home", U = u.Uid }); }
                else return;
            }
            var t = ForcedTarget(u) ? u.Taunt : FormationTarget(u);
            if (t == null) return;
            if (u.Mana >= u.MaxMana) { u.Mana = 0; Cast(u, t); if (!t.Alive) u.Target = null; return; }
            if (u.Cd > 0) return;
            u.Cd += 1;
            int cells = Math.Max(0, ChebHome(u, t) - (int)Math.Max(1, u.Range));
            if (cells == 0) { Strike(u, t); if (u.D.Move == "hopper") u.Hopped = true; return; }
            var step = Ru.Steps.TryGetValue(u.D.Move, out var st) ? st : Ru.Steps["ground"];
            double go = step.windUp + step.perCell * cells;
            u.Out = new Sortie { Tgt = t, HitAt = T + go, BackAt = T + go + Ru.StrikeHold + go };
            Emit(new BattleEvent { T = "sortie", A = u.Uid, B = t.Uid, N = go, How = u.D.Move });
        }

        int Depth(BattleUnit v) => v.Side == 'A' ? Ru.Rows - 1 - v.R : v.R;

        static BattleUnit Closest(BattleUnit u, IEnumerable<BattleUnit> list)
        {
            BattleUnit best = null; double s = double.PositiveInfinity;
            foreach (var v in list)
            {
                double q = ChebHome(u, v) + .01 * Math.Abs(v.C - u.HomeC) + .0001 * v.Uid;
                if (q < s) { s = q; best = v; }
            }
            return best;
        }

        BattleUnit FormationTarget(BattleUnit u)
        {
            var E = Foes(u).Where(v => !v.Hidden).ToList(); if (E.Count == 0) return null;
            var move = u.D.Move;
            if (move == "orbiter")
            {
                // circles the nearest ally that isn't an orbiter, and only hits what comes near either of them
                if (u.Ward == null || !u.Ward.Alive) u.Ward = Closest(u, Units.Where(v => v.Alive && v.Side == u.Side && v != u && v.D.Move != "orbiter"));
                var ward = u.Ward;
                if (ward != null)
                {
                    var near = E.Where(v => Cheb(v, ward) <= 1 || Cheb(v, u) <= 1 || (v.Out != null && (v.Out.Tgt == ward || v.Out.Tgt == u))).ToList();
                    return u.Target = near.Contains(u.Target) ? u.Target : Closest(ward, near);
                }
                move = "ground";
            }
            if (u.Target != null && u.Target.Alive && !u.Target.Hidden) return u.Target;
            if (move == "flier") { int back = E.Min(Depth); return u.Target = Closest(u, E.Where(v => Depth(v) == back)); }
            if (move == "hopper" && !u.Hopped)
            {
                int front = E.Max(Depth); var behind = E.Where(v => Depth(v) < front).ToList();
                if (behind.Count > 0) { int next = behind.Max(Depth); return u.Target = Closest(u, behind.Where(v => Depth(v) == next)); }
            }
            return u.Target = Closest(u, E);
        }
    }
}
