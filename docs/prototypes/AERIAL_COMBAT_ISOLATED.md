# Agora Nightfall IV

Isolated combat prototype for draft PR #188, 17 December 2026.

## Six against six

Run `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root.
Open [the autonomous battle](http://127.0.0.1:8000/bestiary/prototypes/aerial/battle.html) in a WebGL 2 browser. The downloaded standalone HTML edition also works offline.

The opening battle uses seed 188. Both teams deploy all six champions at once.

| Formation | Front row, left to right | Back row, left to right |
| --- | --- | --- |
| Sapphire | Pazuzu, Fafnir, Mušḫuššu | Ifrit, Simurgh, Anzu |
| Garnet | Manticore, Algol, Garuda | Roc, Peri, Huma |

All ranks match the earlier trials except Fafnir, who starts at two stars. **Formation** lets you restore his three-star model and stats, swap any two champions, shuffle the full roster, or enter a seed. **Fight** applies the new lineup. Closing the editor cancels changes. **Restore** returns the editor to the opening matchup.

| Control | Action |
| --- | --- |
| New battle | Keep the lineup and ranks. Roll a fresh seed. |
| Portrait | Follow a champion. A fallen champion replays their final exchange. |
| Full board or double-click the court | Return to the overview. |
| Drag, scroll | Rotate and tilt the camera, or zoom. |
| Space, R | Play or pause, or restart the same match. |
| S | Cycle through normal, double, quarter and half speed. |
| C, L | Toggle overhead view or cycle health bars, names and clean view. |
| Timeline | Scrub the replay. Blue and red diamonds mark casualties, gold marks slams and sky clashes. |
| [ and ] | Pause at the previous or next major event. |
| Report | See remaining HP, damage dealt, healing, casts and kills **so far**. Select a key moment to replay the approach. |

Sound starts muted. The first match starts paused when the browser requests reduced motion.

### What determines a fight

The battle takes its champions, opening stats, rank multipliers, starting team bonuses, ability definitions, seeded random stream and 45-second limit from Agora. Each call to `createMelee().step()` advances the independent spatial simulation by 40 ms. `melee()` records a complete run in memory for immediate seeking. The renderer interpolates poses between ticks. Targets, damage, deaths and the result come from the simulation. No winner, encounter time or route is supplied by the replay.

- Ground fighters choose opponents by distance, wounds, current focus and nearby allies. A queued attack can miss if its target leaves reach or takes off. Ranged shots take time to arrive.
- Pure flyers look for an opponent in the sky or a low attack pass. Height, heading, speed, health and chance affect who gains the advantage. A hybrid needs to reach a diving bird to grab it. The victim is vulnerable after impact and selects an escape lane among the living fighters.
- Peri glides at ground level. The two hunters stalk and commit to a moving target. Mušḫuššu pulls out after a bite. Manticore looks for room to run through.
- Abilities use custom spatial rules for these twelve champions. Knockouts trigger target changes. An unresolved fight at 45 seconds is a draw.

This is an equipment-free combat experiment. It omits the shop, economy and lobby. The live tile stepper and its complete set of ongoing trait interactions are outside the prototype. Limb and feather overlap is still possible when a crowd forms. The production simulator, champion registries, art and rigs are unchanged.

### Balance check

For the formation above, running seeds 188 through 287 inclusive gives the following results. The comparison changes only Fafnir’s rank. These are small samples of one matchup.

| Fafnir | Sapphire wins | Garnet wins | Draws | Mean duration |
| --- | ---: | ---: | ---: | ---: |
| ★★ | 26 | 50 | 24 | 37.0 s |
| ★★★ | 89 | 0 | 11 | 33.1 s |

To reproduce from the repository root with Node 24, run the following.

```sh
node --test bestiary/prototypes/aerial/*.test.mjs
node --input-type=module <<'JS'
import {createMelee} from './bestiary/prototypes/aerial/battle.mjs'
for (const equal of [true,false]) {
  const wins={A:0,B:0,draw:0}
  let time=0
  for (let seed=188;seed<=287;seed++) {
    const game=createMelee({seed,equal})
    while (!game.over) game.step()
    wins[game.winner]++
    time+=game.now
  }
  console.log(equal ? 'Fafnir II' : 'Fafnir III', wins, time/100000)
}
JS
```

The tests compare a replay to each step of the same live simulation. They also check changed outcomes after moving a target, interruption of grabs, HP accounting, range, escapes, varied lineups, timeouts and the three earlier trials.

---

# Nightfall III · animation trials

These earlier scenes remain available for close inspection of a single interaction.

## Try it

From the repository root run `python3 -m http.server 8000 --bind 127.0.0.1`, then open
[the court](http://127.0.0.1:8000/bestiary/prototypes/aerial/) in a WebGL 2 browser.
Serving from the root lets the page read Agora’s existing modules, fonts, portraits and GLBs.
The court opens with Mušḫuššu and Manticore in **Ground orbit**. The first scene starts paused if the browser requests reduced motion. Sound is opt-in. The fighter labels use Mushussu, the spelling in the game data.

### What to look for in this pass

| Trial | Review moment |
| --- | --- |
| Ground orbit | At normal speed, watch each hunter stop and pick an opening. At quarter speed, watch the hind legs drive the pounce. |
| Sky duel | Watch the bird with the higher approach open both feet. Follow the other bird into its low recovery turn. |
| Intercept | Look for the change from folded wings to a talon reach in the last quarter second before contact. Compare the two landings. |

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

Choose **Intercept**. Watch Roc, Pazuzu and Algol once, then choose **See a miss**. For a manual attempt, choose **Time the catch** and press **F** or tap **Intercept** during gold. The approach slows to 40% for the input.

| Scene time | Successful interception | Missed interception |
| --- | --- | --- |
| 0.24–2.64 s | The bird pushes off, climbs in a banked arc, trails both feet and rolls into a dive. The ground fighter holds position. | Same approach. |
| 3.10–3.38 s | The hybrid leaps as the bird leads with its beak. | A launch outside this interval misses. |
| 3.60 s | The bird opens its feet. Contact checks relative height and horizontal distance. The pair lock onto a shared arc without losing HP. | The bird continues the dive. |
| 4.06–4.28 s | The bird takes impact damage at 4.28 s and crumples onto one shoulder. | The bird hits the exposed defender at 4.06 s and lands under its own control at 5.02 s. |
| 5.22–5.65 s | The ally strikes while the bird flails. Recovery begins at 5.56 s. | The ally waits until the flier has landed and hits at 5.65 s. |
| 6.21–7.93 s | The bird gets its feet under itself, scurries between defenders and takes off at 7.54 s. | The bird counters at 6.60 s, gets clear and takes off at 7.93 s. |
| 9.64–11.40 s | The bird brakes with its wings, reaches down with both feet and absorbs the landing. | Same return. |

A successful grab costs the hybrid a 4.3 s cooldown. The bird gets 2.3 s of protection against another catch after recovery. Ground attacks can still land during that protection.

## II. Ground orbit

**Beast duel** opens on Mušḫuššu and Manticore. **Next pair** includes the two encounters with Peri. **Peri’s orbit** restores her original smooth circuit against Algol. Choose either portrait for other matchups, including Ifrit and Fafnir.

- Mušḫuššu changes direction in short runs. In the beast duel he plants from 2.04 to 2.81 s, compresses his hind legs, springs and snaps at the edge of the mane at 3.17 s. He retreats on the same side.
- Manticore takes a wider route. It plants from 5.80 to 6.64 s and lowers its chest. The leading forepaw rakes across the throat at 7.03 s. Manticore lands, races past the shoulder and turns on the opposite flank.
- Against a moving beast, Peri glides on a continuous floor path, casts at the first crossing and is vulnerable when the beast cuts inside on the second. She never gains flight immunity.
- Against a stationary opponent, each beast initiates the first attack. The opponent intercepts the return pass. Peri’s original encounter retains her previous timing, path and ranged cast.

Distance travelled along the facing axis controls gait phase, including reverse steps. A faster run blends into a gallop. The leg solver uses contact points on the visible paws. During a hold, translation and gait stop while the shoulders, gaze and tail continue moving. The pounce raises the rig only. Both bodies stay vulnerable to ground attacks. Footfalls pause during the hold and the jump.

For a melee attack between these two large predators the range check ends at the near side of the target’s mane or throat. The measured offsets are 0.98 court units for Manticore and 1.02 for Mušḫuššu. Without this allowance, their heads could pass through one another before damage registered. The stinger and tail do not extend reach. Other pairings retain their own checks.

## III. Sky duel

Choose a leader beneath the court or select **Even**. The leader commits both feet. The hesitant bird keeps one foot back and probes with the other. At 3.22 s the leader drives both bodies in the same direction. The defender takes damage, moves farther and drops below the attacker before climbing back. Reverse the lead to mirror the advantage. In an even clash both birds commit, trade damage and wheel apart.

The two flight paths lead into the crossing at different heights. The slower departure starts 110 ms later. The loser rolls onto the inside wing, drops to roughly 0.43 court units above the floor, then powers out of the turn. Both birds flare before landing. The wing stroke follows effort and the species’ flight profile. Each shoulder leads its wrist and primary feathers, with a shorter stroke on the inside of the turn. The talons and outer feathers have ground clearance checks.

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

These encounters follow repeatable, authored trajectories. They use Agora’s `createBattle` for initial stats and `orbit` for flight profiles. The scene clock advances the contact rules, movement and health in 10 ms steps. The renderer interpolates movement between samples and holds health and state until the exact impact tick. It never advances the live tile simulator. The ground shadow is visual only. Melee needs horizontal and vertical reach. Ranged attacks use three-dimensional distance. A grappled target cannot be struck until the slam.

Run `node --test bestiary/prototypes/aerial/aerial-kernel.test.mjs` with Node 24. The 19 tests cover all 27 trios on catches and misses, 15 ground pairings, 18 sky scenarios, approach and recovery, stalking and pouncing, contact and damage timing, immunity, turning, movement interpolation, replay and sound. Run the browser trial as well to inspect the actual animation.

Timing and damage remain provisional. Nightfall IV adds the separate multi-champion rules described above. No live menus, champion configuration, offline cache or gameplay code depend on this experiment.
