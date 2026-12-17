# Agora Nightfall

An isolated combat study for draft PR #188, 17 December 2026.

## Try it

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1` and open
[the court](http://127.0.0.1:8000/bestiary/prototypes/aerial/) in a WebGL 2 browser.
Serve the repository root so the page can read Agora's existing modules, fonts and models.
No build step or account is required. With reduced motion enabled the first scene starts paused.

1. **Intercept** opens on Roc, Pazuzu and Algol. Watch once, then choose **See a miss** to compare the same dive. Use **Time the catch** to play. Press **F** or tap **Intercept** as the line crosses gold. The approach slows to 40% for this input.
2. **Ground orbit** follows Peri around one opponent. Compare the inside turn against Algol or Fafnir with the earlier point where Ifrit can use fire.
3. **Sky duel** lets two different birds take flight, cross at a matching altitude, trade hits, separate and land.

Select a portrait to swap a champion. The eye cycles through three camera positions. Drag across the court to look around. Sound is opt-in.

| Control | Action |
| --- | --- |
| Space / R | Pause or resume / replay |
| S | Cycle through normal, half and quarter speed |
| C | Switch between ringside, tactical and close views |
| F | Start a timing attempt, intercept or retry |
| [ / ] | Pause at the previous or next event |
| Timeline | Tap a diamond to pause on contact. Drag to seek or focus the slider and use the arrow keys for 10 ms steps. |

## What to watch

| Scene time | Successful interception | Failed interception |
| --- | --- | --- |
| 0.24–2.64 s | The bird takes off and banks. The ground fighter holds position. | Same approach. |
| 3.10–3.38 s | Launch window. The hybrid makes a brief wing-assisted leap. | An early, late or absent input misses the window. |
| 3.60 s | Contact checks height and horizontal distance. The pair lock onto a shared arc. No health comes off yet. | The bird continues its dive. |
| 4.06–4.28 s | Both reach the floor at 4.28 s. The bird takes damage and staggers. | The bird strikes the exposed defender at 4.06 s and lands under its own control at 5.02 s. |
| 5.22–5.65 s | The ally hits while the bird is staggered. Recovery starts at 5.56 s. | The ally waits for the landing and hits at 5.65 s. |
| 6.21–6.60 s | The bird regains control, then counters. | The bird can also counter after a natural landing. |

The hybrid has a 4.3 s cooldown from a successful catch. The bird gets 2.3 s of protection against another catch after recovery. Ground attacks still work during that protection.

## Roster

| Role | Preview ranks | Behaviour |
| --- | --- | --- |
| Pure flight | Roc ★★, Huma ★★★, Simurgh ★★ | Leave the floor, dive or duel and return to ground range. |
| Hybrid | Pazuzu ★, Anzu ★, Garuda ★ | Stand on the court and intercept briefly, with distinct lift and turn profiles. |
| Ground orbit | Peri ★★ | Circle with zero altitude, close to strike range and widen the orbit again. |
| Ground | Algol ★★★, Ifrit ★★, Fafnir ★★★ | Compare close claws, a longer fire attack and a larger melee body. Algol uses Agora's `ghoul` ID. |

## Boundaries and next decisions

These are repeatable staged encounters. They use `createBattle` for the game's roster and starting statistics and `orbit` for flight profiles. Within this scene the trial clock owns movement, contact, health and playback. It never steps the tile simulator. Changing the camera, display speed or scrub position cannot give a fighter a different result.

The kernel checks the distance between the two bodies when a blow lands. Melee also needs vertical reach. A ranged attack uses three-dimensional distance. A grappled bird cannot be hit until the slam. The floor shadow is visual only. Reach conversion, timing and damage use provisional values. The preview has no obstacles, line-of-sight test, equipment, team AI or full match economy.

The catch uses the current character files and runtime poses. Pazuzu's hands follow the talons during the drop. The two shorter arm rigs use a simpler reach. Wing and tail overlap can still occur at close camera angles. There are no new clips or changes to meshes, rigs, textures or portraits. No game menu, live targeting, service worker or champion configuration imports this prototype.

Before a game integration, review the timing band, how long a bird should stay vulnerable, and whether the hybrid should choose its own interception. A full battle needs one authoritative position per unit, an open landing spot, and a fresh reach check for every existing damage path, including queued attacks. Retest with multiple defenders and occupied landing spaces before considering a merge.

## Checks

Run `node --test bestiary/prototypes/aerial/aerial-kernel.test.mjs` with Node 24 from the repository root.
The suite checks all 27 trios on catches and misses, all three Peri opponents, all six ordered aerial pairings, timing edges, position continuity, cooldowns, hit eligibility, damage timing, replay, loop boundaries and sound levels.
