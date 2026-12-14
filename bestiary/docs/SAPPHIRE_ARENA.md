# Sapphire Night: first living fantasy arena

Requested by Will on 15 December 2026. This is an actual Three.js environment
around the existing playable board, with a separate explorable view.

## Open it

- `bestiary/sapphire-arena.html`: explore the court without creating a match.
  Drag or use the arrow keys to orbit; pinch, scroll, or use `+` / `-` to zoom.
  View cycles Court, Left, Right, Wide and Board. Board view uses the game's
  phone planning camera. Rotate is independent of Pause atmosphere; a player
  can inspect a frozen court, or leave the water moving with a still camera.
- `bestiary/modes/agora.html?arena=sapphire-night`: use it in Agora.
- In a match, Menu → Environment switches between Sapphire Night and the
  existing regional arena. The choice persists on that device.

Agora defaults to Sapphire Night for Middle East games. Other regions retain
their regional environments unless the player chooses Sapphire. The Oracle
ignores Agora's saved environment preference; an explicit URL override still
works for review. The selected environment never changes the match's region,
creature pool, rules, saved formation, or music selection.

## What is three-dimensional

The raised court, stairs, carved columns, arches, inset channels, fountain bowls,
braziers, planting, terrain, distant citadel, and moon use real scene geometry.
The expanded landscape adds a high spring, a header reservoir, twin aqueducts,
stepped side basins, winding rivers, two low bridges and ruined outer cloisters.
Eighteen connected routes include the existing court channels; nine basins
and five cascade landings share the same surveyed water and stone positions.
The rivers meet in a foreground pool and leave through a lower ravine.
The camera can move around them. Architecture uses instancing so repeated
stones, capitals, inlays, and plant parts share geometry and material draws.
Three irregular terrain ranges give the citadel an actual foundation.

The water uses animated geometry and shaders, with ripples, changing highlights,
translucent spillways, fountain jets, and spray. Flames use intersecting animated
surfaces, embers, and matching nearby lights. These are economical visual
effects, not fluid simulation or fully volumetric fire. Clouds and mist use
transparent surfaces positioned in the scene. A shared noise texture drives
both the visible cloud opacity and moonlight occlusion.

## Behavior and readability

- Two fountains and six spillways run continuously while motion is enabled.
- Six brazier flames vary in shape and brightness. Their nearby illumination
  follows the same flicker signal.
- Clouds drift in front of the moon, softening the court's moonlight.
- Mist climbs along the outer walls and curls around the approach. Its shader
  excludes the playable grid, and its density is reduced during planning.
- Cypress foliage and lavender heads move subtly while stone remains fixed.
- The default planning camera and board tile geometry retain their established
  behavior. Scenery is placed outside the grid. During planning, View enters
  an explicit Looking around mode with placement disabled. Return to board,
  Escape, or choosing a reserve restores the stable placement view.
- Combat offers Board, Left, Right and Arena views. Each angle is fitted to
  the whole board rather than rotating an already fitted front camera.
  Manual controls repaint paused battles and cancel the victory close-in.
- Rotation starts off and is bounded to readable arcs. Reduced motion disables
  automatic rotation. In Explore, drag, pinch, wheel or keyboard navigation
  stops rotation and remains available for manual inspection.
- Explore mode has a wider camera; tactical mode reserves space for controls
  so the showcase footer cannot cover a legal tile.

Reduced motion is respected. The showcase can explicitly resume animation,
even when it initially opened in reduced motion. Hidden showcase tabs suspend
motion; returning resumes from the displayed time. Its delayed material load
repaints a paused view once, without restarting the animation.

## Implementation

| File | Responsibility |
| --- | --- |
| `js/arena-sapphire.js` | Architecture, terrain, scene settings, resource ownership |
| `js/sapphire-materials.js` | Worn stone, lapis, ivory, silver, foliage, moon textures |
| `js/arena-sapphire-fx.js` | Water, fire, particles, clouds, mist, matching light |
| `js/sapphire-landscape.js` | Connected water survey, riverbeds, aqueducts, banks, bridges and outer ruins |
| `js/camera-views.js` | Curated presets, independent camera state and yaw-aware fitting |
| `js/rank-podium.js` | Two-star silver settings and three-star elemental crowns |
| `js/board.js` | Region/theme selection, phase, tile materials, lighting lifecycle |
| `modes/js/arena-theme.js` | Preference and URL resolution, independent of gameplay |
| `js/sapphire-preview.js` | Explore camera, tactical view, motion and touch controls |
| `modes/css/sapphire-regalia.css` | Dark gemstone buttons with engraved metal settings |

`buildSapphireArena()` returns the same basic arena contract as the existing
regional builder, plus `setPhase()`, `lighting()` and `dispose()`. Board tracks
the last displayed arena time so changing phase while paused preserves the pose.
An old arena is disposed once; late texture/model callbacks cannot repaint the
new environment. Shared Board-owned paving remains available for the regional
fallback.

The lite graphics setting reduces terrain subdivisions, water geometry, cloud
and mist layers, and particles. No new animated models or remote services are
required. The generated 1024-pixel stone material adds approximately 225 KiB.
The button faces reuse that local material; this expansion adds no texture
download, dynamic shadow light, model download or remote dependency.

## Ranked podiums and regalia

One star retains the carved physical base. Two stars gain a stepped aged-silver
setting, two opal accents and a restrained illuminated inlay. Three stars gain
three cut jewels and a permanent low crown, with elemental motion around its
outer edge: amber flame and embers for Girtablilu, jade wisps and spores for
Humbaba, and violet wind ribbons for Pazuzu. Other champions use a warm relic
treatment. Rank decoration remains within radius .49 and height .46 around
the unit, below the face and inside its tile. The team stripe and cost inlay
remain exposed.

The decoration has its own `f.rankAura` lifecycle and is attached to the figure
root, independently of its lunging body and existing creature effects. It is
disposed on rank/model replacement, death and removal; returning to formation
restores it. Combat reduces decorative intensity, especially during attacks
and casts. Reduced motion keeps the physical metal and gems while hiding moving
wisps and particles. Normal three-star decoration costs three draws; lite costs
two and omits the particles. It adds no lights or shadow passes.

Sapphire game buttons now use cut stone faces, thick tarnished metal bevels,
engraved inset rules and Cinzel labels. The main action uses bloodstone and
rose-bronze, XP uses violet, and Lock uses dark jade. Enabled toggles use lapis
so the primary action stays distinct. These decorations stay inside the current
layout and retain 44-pixel phone controls, disabled states and visible focus.

## Verification

`node tools/test-sapphire-arena.mjs` exercises production Three.js geometry,
motion, phase changes, theme isolation, tile picking and resource disposal
without a GPU. It does not validate shader compilation or rasterized appearance.
The suite also exercises real preview controls and independence between camera
rotation and atmospheric motion. Focused companion checks are:

- `tools/test-sapphire-landscape.mjs`: connected endpoints, downhill flow,
  matching rendered water vertices, clear riverbeds and normal/lite budgets.
- `tools/test-camera-views.mjs`: actual Three projections for every preset,
  orbit extremes, orientation changes and stable Home placement.
- `tools/test-rank-podium.mjs`: rank distinction, bounds, separate effect
  ownership, pause/resume, real Board picking and resource lifecycle.

Browser review also exercises the actual WebGL scene and game: shader errors,
texture loads, phone tile selection, environment menu switches, reserve
placement, and combat-to-planning transitions. The software-rendered browser
is suitable for correctness and visual review; it is not a phone performance
benchmark. Test on the target Android/iPhone hardware before claiming a frame
rate or selecting a more expensive effects tier.

## Extending the environments

Only Sapphire Night is constructed in this batch. Future stage environments
should use their own scene builders and visual palettes. A future stage
resolver can select a theme at round boundaries while preserving the existing
region/rules state and player override. Transition during the break between
rounds, after placement finishes, so scenery changes never move a tile under
the player's finger.

The next useful contrast is an obsidian/ruby forge: a darker stone vocabulary,
molten channels, ember updrafts, and warm light. Keep the same board dimensions,
camera contract, phase behavior, and disposal API.
