# Agora Nightfall II

Isolated combat study for draft PR #188, 17 December 2026.

## Try it

From the repository root run `python3 -m http.server 8000 --bind 127.0.0.1`, then open
[the court](http://127.0.0.1:8000/bestiary/prototypes/aerial/) in a WebGL 2 browser.
Serving from the root lets the page read Agora’s existing modules, fonts, portraits and GLBs.
The first scene starts paused if the browser requests reduced motion. Sound is opt-in.

| Control | Action |
| --- | --- |
| Champion portrait | Change the selected fighter |
| Space or R | Pause and resume, or restart the current trial |
| S | Cycle between full, half and quarter speed |
| C | Switch between ringside, tactical and close views |
| Drag across court | Rotate the camera |
| F | Start a timing attempt, intercept or retry |
| [ and ] | Pause at the previous and next events |
| Timeline | Tap a diamond to pause on contact. Drag to seek or use arrow keys for 10 ms steps. |

## I. Intercept

Watch Roc, Pazuzu and Algol once, then choose **See a miss**. For a manual attempt, choose **Time the catch** and press **F** or tap **Intercept** during gold. The approach slows to 40% for the input.

| Scene time | Successful interception | Missed interception |
| --- | --- | --- |
| 0.24–2.64 s | The bird lifts off, trails both feet and banks. The ground fighter holds position. | Same approach. |
| 3.10–3.38 s | The hybrid leaps as the bird leads with its beak. | A launch outside this interval misses. |
| 3.60 s | The bird opens its feet. Contact checks relative height and horizontal distance. The pair lock onto a shared arc without losing HP. | The bird continues the dive. |
| 4.06–4.28 s | The bird takes impact damage at 4.28 s and crumples onto one shoulder. | The bird hits the exposed defender at 4.06 s and lands under its own control at 5.02 s. |
| 5.22–5.65 s | The ally strikes while the bird flails. Recovery begins at 5.56 s. | The ally waits until the flier has landed and hits at 5.65 s. |
| 6.21–7.93 s | The bird gets its feet under itself, scurries between defenders and takes off at 7.54 s. | The bird counters at 6.60 s, gets clear and takes off at 7.93 s. |
| 9.64–11.40 s | The bird glides down and the group resets. | Same return. |

A successful grab costs the hybrid a 4.3 s cooldown. The bird gets 2.3 s of protection against another catch after recovery. Ground attacks can still land during that protection.

## II. Ground orbit

**Beast duel** opens on Mušḫuššu and Manticore. **Next pair** includes the two encounters with Peri. **Peri’s orbit** restores her original smooth circuit against Algol. Choose either portrait for other matchups, including Ifrit and Fafnir.

- Mušḫuššu changes direction in short runs. At 3.17 s in the beast duel, he lunges in, snaps and steps back out on the same side.
- Manticore circles more widely, lowers its body and swipes on the move at 7.03 s. It keeps running past the opponent’s shoulder, then turns on the opposite flank.
- Against a moving beast, Peri glides on a continuous floor path, casts at the first crossing and is vulnerable when the beast cuts inside on the second. She never gains flight immunity.
- Against a stationary opponent, each beast initiates the first attack. The opponent intercepts the return pass. Peri’s original encounter retains her previous timing, path and ranged cast.

The movement paths control facing and body lean. Distance travelled along the facing axis controls gait phase, including reverse steps. The history of planted feet drives the dust. Damage still requires range at impact.

## III. Sky duel

Choose a leader beneath the court or select **Even**. The leader commits both feet. The hesitant bird keeps one foot back and probes with the other. At 3.22 s the leader drives both bodies in the same direction. The defender takes damage, moves farther and drops below the attacker before climbing back. Reverse the lead to mirror the advantage. In an even clash both birds commit, trade damage and wheel apart.

Leadership is a review control. It deliberately isolates the approach and its consequences. It says nothing about which species should win in a match. A future test could let speed and approach angle determine who has the advantage.

## Current assets

| Role | Existing ranks |
| --- | --- |
| Pure flight | Roc ★★, Huma ★★★, Simurgh ★★ |
| Hybrid | Pazuzu ★, Anzu ★, Garuda ★ |
| Ground orbit | Peri ★★, Mušḫuššu ★★, Manticore ★★★ |
| Ground | Algol ★★★, Ifrit ★★, Fafnir ★★★ |

Algol uses Agora’s `ghoul` ID. The prototype reads Mušḫuššu’s existing second Nocturne form directly. It leaves the shared rank registry, ongoing redesigns, meshes, textures, rigs, portraits and animation files unchanged. The poses are applied to preview instances only. The short-armed interceptors use a simpler reach than Pazuzu. Close views can reveal feather, tail or limb overlap.

## Boundaries and checks

These encounters follow repeatable, authored trajectories. They use Agora’s `createBattle` for initial stats and `orbit` for flight profiles. The scene clock advances the contact rules, movement and health in 10 ms steps. It never advances the live tile simulator. The ground shadow is visual only. Melee needs horizontal and vertical reach. Ranged attacks use three-dimensional distance. A grappled target cannot be struck until the slam.

Run `node --test bestiary/prototypes/aerial/aerial-kernel.test.mjs` with Node 24. The suite covers all 27 trios on catches and misses, 15 ground pairings, 18 sky scenarios, contact and damage timing, immunity, turning, continuity, replay and sound. Run the browser trial as well to inspect the actual animation.

Timing and damage remain provisional. A full battle still needs landing-space selection, collision handling for additional champions, opponent selection and revalidation of queued attacks. No live menus, champion configuration, offline cache or gameplay code depend on this experiment.
