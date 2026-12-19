# Agora — Creative Vision & Idea Notebook

> Living creative direction, not an implementation mandate. Last updated: 17 December 2026.
> For ChatGPT, Claude, and future collaborators: distinguish **Approved direction**, **Exploration**, and **Open question**. Never treat brainstorming as permission to change game code or merge features.

## North star

**Agora is about watching extraordinary mythological creatures become legendary.**

Every champion should look compelling *to someone*. The goal is not a uniform definition of cool: it is a distinctive fantasy expressed through silhouette, anatomy, material, personality, animation, and evolution. Avoid generic, cartoonish, balloon-like designs; pursue a cohesive gothic dark-fantasy world.

## Artistic reference points — approved direction

- **Ifrit**: a successful visual benchmark: muscular, fiery, dramatic, imposing, yet youthful or boyish and charismatic. His appeal comes from personality and form, not just effects.
- **Three-star Ghoul**: a successful transformation benchmark. The masked creature becomes so powerful that he removes his mask, revealing a deeply unsettling, tooth-filled face. Evolution tells a story; it is not simply more armour or larger dimensions.
- **Three-star Djinn**: promising, but further visual and animation refinement is desired. Not locked as final.
- **Each champion deserves its own fantasy**: e.g. Pazuzu as feral, wing-assisted predator; Kraken as colossal oceanic horror; Lamassu as regal guardian. These are design directions, not final ability specifications.

## Roster production philosophy — approved direction

1. **Interim cohesive art pass**: get the whole roster into a credible gothic dark-fantasy style. Interim prototypes are allowed and should be labelled provisional.
2. **Identity and evolution pass**: sharpen silhouette, anatomy, textures, character and meaningful differences between 1★, 2★ and 3★.
3. **Movement and combat pass**: refine attack contact, hit reactions, casting, locomotion and death animations once designs are stable.

Quality remains the ultimate goal. An interim release is not approval of a final model. Star upgrades should deepen the character's fantasy rather than merely add decorations.

## Gameplay ideas — exploration, NOT approved mechanics

### Three-star evolution as a common climax
Explore making three-star champions more achievable than in conventional auto-battlers, so late rounds feature multiple fully evolved mythological creatures. Strategy shifts from *whether* a three-star appears to *which creature evolves first and why*. Test progression pacing, economy, counterplay and whether transformations remain special.

### Spatial and aerial combat
Explore short, readable airborne phases, dives, elevation and anti-air counterplay. Differentiate true fliers (e.g. Roc) from wing-assisted lungers (e.g. Pazuzu, who should not simply hover or fly continuously). Avoid permanent melee immunity and maintain clarity/performance on phones and browsers.

### Two possible modes
- **Competitive / Pantheon battle**: build and evolve a team within one match, with spectacular late-game armies.
- **Saga / Journey**: choose a champion whose development persists across encounters within a run, creating attachment and narrative continuity.

These modes are **possibilities**, not a committed roadmap. Ordinary between-round team persistence already exists in TFT; any differentiation must go beyond that. Permanent cross-match power advantages would require careful fairness design.

### Mythology as mechanics
Let creature lore shape combat identity: Kraken's water and tentacle control, Lamassu's protective presence, Apep's corruption/poison. These are illustrative possibilities, not locked kits.

### Evolving arenas
Consider escalating environmental drama as matches progress—water, collapsing architecture, changing elevation, fire—without overwhelming tactical readability.

## Product identity and constraints

- Browser-native, mobile-friendly and easy to access without a large installed client.
- Gothic dark fantasy, rich materials, cinematic but readable combat.
- The underlying programming language is **not** itself a player-facing differentiator.
- Shared assets and combat systems across potential modes where feasible.
- Preserve strong strategy and counterplay; spectacle should clarify rather than obscure decisions.

## Open design questions

1. Should three-star saturation occur within a single match, a multi-stage journey, or both in separate modes?
2. What are the exact evolution rules, pacing and costs?
3. How do grounded units counter temporary aerial threats?
4. What carries forward in Saga mode: one champion, cosmetic history, abilities, or something else?
5. How do we measure whether each champion has a distinct, memorable visual fantasy?

## Retrospective: where Agora has gone in the past week (approximately 10–17 December 2026)

*Creative synthesis from our design conversations, not a verified release changelog. Some examples below were approved, others prototyped, and others remain requests or unfinished refinements. Check the build, commits and PRs before claiming implementation.*

### From an auto-battler roster to a mythological world

The addition of mythological creatures changed the project's centre of gravity. Agora began to feel less like an auto-battler with interchangeable units and more like a bestiary of distinct beings drawn from Mesopotamian, Persian, Egyptian, Norse and other traditions. The aspiration is not simply to reproduce TFT with different names: mythological identity should shape silhouettes, powers, movement and eventually combat systems.

### From placeholder creatures to a coherent dark-fantasy visual language

The biggest artistic shift has been away from cartoonish or balloon-like models toward gothic dark fantasy: credible anatomy, dramatic musculature, engraved or weathered materials, strong silhouettes and memorable faces. Concept art became an important design step before finalising 3D models and rigs. The work also exposed the importance of consistent 2D bestiary and shop portraits that match the 3D characters and are framed properly.

**What has resonated:** Ifrit's muscular, fiery, youthful charisma; the three-star Ghoul's disturbing mask-off reveal; and the idea that each champion should be someone's favourite for a different reason. **Still in refinement:** three-star Djinn and several other creatures. No champion should be considered final merely because an interim version is in the game.

### From three star labels to transformations with meaning

One-, two- and three-star forms are becoming a visual storytelling system. Examples include Ghoul's unmasking and the rank-specific identities explored for Girtablilu. The goal is not just scale or more ornamentation; a star increase should alter what the creature *feels like*. Some units still need stronger differentiation, particularly where two ranks appear nearly identical.

### From idle 3D figures to physically convincing creatures

Animation work has expanded from having a rig and basic clips to thinking about each creature's weight, locomotion, personality and attack contact. The pipeline uses Meshy and Blender, with attention to stable root bones and viable idle, hit, attack and death behaviour. Recurring priorities include full-body swings, impact reactions, expressive arms and heads, better wings, distinct specials and less mechanical or floaty movement.

Specific creative directions discussed: Pazuzu should be a feral wing-assisted lunging creature rather than a hovering flyer; Kraken should have persistent water presence and an enormous splash special; Roc and other true fliers should eventually have meaningful airborne behaviour. These are directions to validate, not blanket claims that the current build already achieves them.

### From a static board to a staged, living spectacle

The game's presentation has grown beyond champion models. Work and ideas have included underwater shrine and buried-city environments, animated water and sea life, shifting light, moving title scenes, environmental depth, cinematic transitions and more expressive star-upgrade podiums. The vision is that the arena and surrounding architecture feel alive, while remaining readable and performant on mobile.

### From developer prototype to player-facing product

The roster and asset work has also driven improvements and requests for the shop, bestiary, unit statistics, item presentation, camera controls, lobby clarity, theme variants and mobile legibility. A prototype restricted to 3D-ready champions and a broader secret/full-roster mode have been discussed or worked on. Iterative publication has been valuable, but has highlighted the need to separate *available in a prototype* from *artistically approved*.

### What this week has taught us

1. **A strong creature fantasy beats technical ornamentation.** The Ghoul's unmasking tells a story that extra polygons alone cannot.
2. **An interim roster-wide pass is useful.** It gives the game a cohesive identity while leaving room for later refinement.
3. **Star evolution should become a signature experience.** The extraordinary forms deserve to be seen, not buried behind extremely rare outcomes.
4. **Combat must eventually express anatomy and mythology.** A wing-assisted lunge, an aerial dive and a colossal tentacle strike should not feel like interchangeable attack animations.
5. **Agora is now exploring its own genre identity.** More accessible three-star armies, aerial combat and a possible champion-carrying Saga mode are promising ideas, not yet final decisions.

### The next creative frontier

The past week was predominantly about making the champions *look like beings worth caring about*. The next stage is deciding how the game lets players *experience their growth*: evolution pacing, attachment, aerial versus grounded tactics, mythological abilities and the choice between a competitive single-match arc and a longer Saga. Preserve the strong visual identity while testing these mechanics in small, reversible prototypes.

## Aerial combat prototype brief — 17 December 2026

**Status: exploratory design, not implemented.** Creator prefers pure-winged units to alternate naturally between airborne and grounded phases. Do not change production combat without a separate implementation decision.

### Test roster
- Pure-winged: **Huma**, **Roc**, and **third pure-winged champion — confirm exact roster identity before coding**.
- Hybrid / semi-winged: **Pazuzu**, **Anzu**, **Garuda**.
- Grounded sparring partners: one heavy grappler, one ordinary melee unit and one ranged unit (confirm actual champions from roster).

### Core rule: the body, not the tile, is the target
Maintain logical formation and pathfinding coordinates, but separately track actual position, height, reach and vulnerability. An airborne target cannot receive ordinary ground-melee damage while physically out of reach. Do not leave a hittable invisible proxy on the board. Ranged and anti-air abilities can target flying units with valid reach. On landing or grounding, restore legitimate melee interaction.

### Suggested prototype state machine
**Grounded → Takeoff → Airborne → Dive/Approach → Landing → Grounded**; with interrupts **Intercepted → Grappled → Ground-slam → Grounded/Staggered → Recovery**. State changes should be authoritative for targeting and damage. Transition animations should sync with contact events; never deal damage before visible contact.

### Grounding choreography (first vertical slice)
1. Roc visibly commits to a dive: banks, folds wings and descends toward Pazuzu.
2. Pazuzu braces on the ground, then leaps with a forceful wingbeat into Roc's reachable flight path.
3. Contact window: claws catch Roc's leg or wing-root; both models lock to a controlled two-character grapple anchor.
4. Pazuzu twists and drags Roc down; Roc's body rotates and wings flare rather than clipping through the ground.
5. Ground impact: dust, feathers, camera shake and a brief hit-stop; Roc enters a clearly signalled **grounded/staggered** state.
6. Nearby melee units may now legitimately target Roc; Roc then pushes upright, unfurls wings and either fights on foot or takes off after recovery.

If interception misses, Pazuzu lands and recovers; Roc continues its dive. Add cooldown, stamina or a similar constraint so repeated pinning cannot permanently disable fliers.

### Distinct hybrid identities
- **Pazuzu:** heavy quadrupedal/feral lunge and violent grab; no sustained hover.
- **Anzu:** strong wingbeat, knockback or aerial disruption; brief leap to intercept.
- **Garuda:** precise agile burst flight, aerial catch and controlled return to ground.

These are character briefs, not approved finished animations or kits.

### Pure-winged behaviour
Each true flier cycles between aerial patrol, swoop, landing and grounded engagement. Landings are deliberate opportunities for counterplay, not only punishments. Tune flight windows and height so the board remains readable on mobile. No permanent immunity or endless stalling.

### Implementation sketch
Prototype behind a development toggle or isolated arena. Reuse existing rigs and authored clips where suitable; create placeholder animation events for **takeoff, dive, intercept, grapple, slam, stagger, recover** before commissioning final bespoke clips. Use deterministic state transitions, timed hitboxes and temporary joint/anchor constraints instead of expensive full-body physics. Validate animation root motion, collision, attack reach, targeting, clipping and frame rate on desktop and mobile.

### Acceptance tests
- No ordinary ground melee damage against out-of-reach airborne bodies.
- Roc can take off, dive, land and be attacked while grounded.
- Pazuzu can visibly intercept and ground Roc with synchronized contact; missed grabs do not magically damage or teleport Roc.
- All three hybrids have different movement silhouettes.
- Grounded units re-target sensibly rather than swing at empty board positions.
- Camera, telegraphs, status indicators and effects remain legible on phone.
- No permanent air invulnerability, stun-lock or obvious performance regression.

### Questions before production
Confirm third pure-winged champion; identify the existing flight/attack animation clips and combat state code; choose prototype test arena; decide initial grounding duration and cooldown from playtesting rather than hard-coding design guesses.

### Prototype roster refinement — 17 December 2026

**Creator preference:** keep implementation isolated from normal matches. Add **Peri** as a ground-based orbiting magical champion, not a pure flyer. Her circling should resemble the elegant orbit of winged units while remaining physically near the ground and fully targetable by ordinary melee units. Do not treat orbit as an airborne state.

**Grounded test opponents:** **Algol** and **Ifrit** (favoured appearances, different attack ranges) plus **Minotaur** (proposed third choice for heavy close-range grapple and grounding tests). The Minotaur could counter a descending Roc through a horn catch, throw or pin; this is a speculative animation concept, not a locked ability.

**Current proposed test roster:** Huma, Roc, third pure-winged champion (identity unconfirmed); Pazuzu, Anzu, Garuda; Peri; Algol, Ifrit, Minotaur. Validate exact roster and combat capabilities before implementation.

**Extra acceptance criterion:** Peri orbits at ground level without inheriting flight immunity, aerial height or invisible-tile targeting bugs. Verify ranged-versus-melee targeting using Algol and Ifrit; verify heavy contact and knockdown using Minotaur.

## The Sundering — 17 December 2026

**Exploration.** Let each lobby elimination extinguish one lantern. After the first knockout drops the court into the Drowned Shrine, let the darkness creep in from the edges. A vast shadow passes beneath the stone. Kelp bends against the current. Keep the tiles readable and the Saint asleep. Only the final grasp reveals what was there all along.

## Collaboration protocol

- **Approved direction** = the creator explicitly likes or has locked the principle.
- **Exploration** = discussed enthusiastically, but no implementation decision.
- **Open question** = unresolved and should not be silently decided.
- Add dated entries as new ideas arise. Keep contradictory ideas visible until resolved.
- Before changing gameplay, models or deployment, seek a specific implementation decision.
- This document is a creative handoff across assistants, not a substitute for checking the actual repository and current build.

### Champion animation backlog · 20 December 2026

- **Midas — living water dragon heads** (Will). Give each head its own breathing rhythm, let them track nearby opponents in turn, then have them coil back and strike together on the cast. Keep the water flowing through the necks as they move. Confirm the intended model before animating. The current roster includes Marid and has no exact Midas entry.
