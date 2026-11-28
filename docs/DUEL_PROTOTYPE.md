# Duel combat prototype

A prototype of a different combat form for AGORA. Champions no longer strike the nearest foe with blades and projectiles. Each one pairs off with the opponent best suited to them and argues until one side is persuaded. The winner then turns to the floor and takes on someone new.

The prototype is built on the Phase I source (commit 4279b06). It does not include the in-progress phone and tablet work. Classic combat is untouched: with duels off, the same 200 seeded battles give identical results to the original code.

## How to try it

- Double-click `AGORA_Duel_Prototype.html`. Duels are on by default.
- To switch, open ☰ → Settings → Graphics → **Combat form (prototype)** and pick Duels or Classic. The change applies from the next debate.

## How a duel works

**Who faces whom.** When a debate opens, every champion is matched with one opponent. The best matches are taken first, using these rules:

- Nearest first, so where you place a champion decides who they face.
- A historical rival on the other bench is sought out above all else.
- Two thinkers with documented, opposing views on the motion are drawn together.

If one side has more champions, the spare ones join a neighbouring dispute as **interjectors**. They prefer a foe nobody else is already arguing with. When a duellist is persuaded, the winner is matched again, or interjects if every opponent is already engaged.

**The exchange.** A basic attack becomes an argument that travels between the two speakers and lands as a symbol of logic (∴ ? ¬ ⊢ …). Damage still goes through the normal pipeline, so armour, crits, Conviction, crowns, traits, entanglements and motions all apply as before. On top of that:

| Rule | Effect |
|---|---|
| Rhetorical edge | Each role has the measure of one other, and argues 30% harder against it. Questioner beats Visionary, Visionary beats Bulwark, Bulwark beats Agitator, Agitator beats Scholar, Scholar beats Reformer, and Reformer beats Questioner. |
| Chorus | A duellist gets +8% for each ally standing beside them, up to two. |
| Sway | The duellist who is winning argues up to 20% harder, so disputes are decisive. |
| True clash | When both thinkers have documented, opposing views on the motion, both argue 10% harder. |
| Hypocrisy | A convinced champion argues 15% harder against a rival who is arguing against their own documented view. |
| Interjection | An interjector lands 75% of a normal argument. |

**Abilities** keep their mechanics, numbers and names. A cast now shows as a rhetorical move: a ring on the floor, the move's name, and rising voice-marks over the speaker. Projectile abilities become a single line of argument that lands at the same simulated moment.

## What you see

- **Planning.** Dashed arcs show who will open against whom. A coloured arrowhead marks whoever has the rhetorical edge, and "rivals" is written over a historical rivalry. The left panel gains an **Opening disputes** list, which explains each edge and how many champions on each side will interject. Moving a champion updates it, so placement becomes the puzzle.
- **Battle.** Each dispute is an arc over the two speakers' heads, with a bead that drifts toward whoever is losing. Interjections are thin dashed arcs.
- **What's gone.** Sparks, bursts, smoke, debris, dynamic lights, impact shells and shockwaves are dropped. Only one particle in four is kept, though glyphs, coins and paper always stay. The damage numbers for ordinary exchanges are gone too, because the bars and the bead carry that. Crits and ability damage still show. Shake is cut to 30% and flashes to 40%.

## Results

All results come from `node tools/duel-compare.js --battles 1500 --layouts 150` (see `docs/balance/duel-compare.md`) and `node tools/balance.js --battles 3000 [--duel]`.

### Balance

| | Classic | Duel |
|---|---|---|
| Same winner as the other form | | 80.7% of battles |
| Team-0 win rate (fairness check) | 48.0% | 47.7% |
| Median battle length | 17.2 s | 15.2 s |
| Timeouts | 0.6% | 0.7% |
| Role win rates, lowest to highest | 45.3–55.7% | 46.5–53.2% |
| Faction win rates, lowest to highest | 46.2–55.3% | 45.9–53.2% |
| Champions more than 8 points off their cost tier | 10 | 15 |

In the duel form the roles sit closer together, because the edges form a cycle that no role escapes. More single champions stand out, though. Wittgenstein is the largest at +18, and Kant and Marx are each about +10. Smith and Mill are each about −11. Those values were tuned for focus fire, so they need a separate balance pass.

### Does positioning matter more?

Each of 150 match-ups was played in auto-fill and 12 random layouts, with 6 seeds per layout.

| | Classic | Duel |
|---|---|---|
| How far layout moves the win chance (seed noise removed) | 10.9 pts | **14.1 pts** |
| Match-ups where the seed alone flips the result | 40% | **28%** |

Placement matters about 30% more in the duel form, and luck matters less. In the first version, without edges and chorus, duels were less sensitive to layout than classic. The role edges are what make the matchup puzzle matter.

### Drawing cost

The browser measurement comes from `tools/duel-perf.js`, using the same six-a-side battles under both forms.

| | Classic | Duel |
|---|---|---|
| Particles alive, mean / peak | 102 / 340 | 16 / 41 |
| Projectiles in flight | 0.5–1 | 0 |
| 3D effects alive at peak (WebGL run) | 10.5 | 5.5 |
| `render()` per frame | about 14–21 ms | about 16–20 ms |
| Headless simulation per battle | 11.5 ms | 7.2 ms |

The duel form asks for about 85% fewer particles and half the 3D effects. In this test container, though, total frame time barely moved. The container renders in software, and most of each frame goes to the arena, the figures and the glow pass, not to the effects. On a phone the effects are a bigger share of the frame, so the gain should be larger there. That needs checking on a real device. The duels do not replace the trimming work in the phone thread; they add to it.

## Not done

- No ability has been rewritten as a rhetorical move. Each one is restyled only.
- There is no tuning pass on the outlier champions under duels.
- Star scaling is unchanged: a ★★ still loses to two ★ copies, as in classic.
- No real-phone frame timing has been taken.

## Files

- `js/duel.js` holds the whole form: matchmaking, the exchange, hooks into combat, light effects, arcs and the planning preview.
- `js/settings.js` gains the Combat form toggle (`CFG.combat`, default `duel` in this build).
- `js/ui.js` gains the Opening disputes panel.
- `js/game.js` gets two draw hooks.
- `index.html` loads `js/duel.js` after `js/abilities.js`.
- In `tools/`, `simcore.js` loads `duel.js` and exposes `setDuel`, `balance.js --duel` writes `docs/balance/duel.md`, and `duel-compare.js` and `duel-perf.js` are new.
