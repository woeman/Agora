# Isolated aerial combat prototype — implementation contract
Date: 2026-12-17
Status: scaffold/design contract only; not a playable implementation.

## Scope and isolation
This branch is exclusively for combat system experimentation. Do not alter champion art, meshes, rigs, textures, reference images, or existing animation assets. No changes to the live build or main. Other agents are working on champion redesigns; keep Garuda, Anzu and Pazuzu assets untouched. Another agent may separately work on Mushussu, Bahamut and Karkadann.

## Roster
Pure flight: Huma, Roc, Simurgh.
Hybrid movement: Garuda, Anzu, Pazuzu (existing models/clips only; no modifications to their assets).
Grounded test cases: Algol, Ifrit, Fafnir (user suggested Fafnir as an alternative to Minotaur; verify final preference before hard-wiring the roster).
Ground-orbit special case: Peri (never classify as flying; keep within melee reach).

## Prototype goals
1. Flight alternates with natural landings, not permanent untargetability.
2. Ground melee must not hit invisible board tiles when a target is airborne and out of reach.
3. Grounding is a visible, timed interaction: dive -> interception -> grapple -> slam -> stagger -> recovery.
4. Hybrid champions may intercept or lunge using existing assets, with temporary placeholder motion if necessary; no asset edits.
5. Peri orbits at ground height and remains targetable by ground melee.
6. Test range differentiation with Algol, Ifrit and a third grounded unit.
7. Mobile and desktop clarity, deterministic timing and bounded CPU cost.

## Technical interface proposal (not integrated)
States: GROUNDED, TAKEOFF, AIRBORNE, DIVING, LANDING, INTERCEPTED, GRAPPLED, SLAMMED, RECOVERING.
Target validation: ground melee requires physical distance and vertical reach; ranged/anti-air uses its own range and line-of-sight rules.
Damage timing: impact only after contact animation marker.
Grounding: interrupt airborne motion, attach a temporary grapple anchor, resolve landing and temporary stagger, then release to recovery.
Orbit: horizontal steering around a target without modifying altitude or aerial eligibility.
Fallback: if a rig lacks the needed clip, use a visible placeholder animation and record the gap; do not modify that champion's model.

## Initial acceptance scene
Roc dives; Pazuzu intercepts using an existing rig; Roc is pulled to ground and becomes valid for melee damage. A missed intercept leaves Roc flying and undamaged. Peri circles on the ground and remains hittable. Algol and Ifrit attack only targets within their actual reach.

## Next engineering step
Locate actual combat targeting, movement, animation and champion configuration modules. Build an opt-in test harness and implement a small state machine there. Verify the current code paths before editing. Do not claim this document alone constitutes a working prototype.
