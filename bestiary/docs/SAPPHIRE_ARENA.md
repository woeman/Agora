# Sapphire Night: first living fantasy arena

Requested by Will on 15 December 2026. This is an actual Three.js environment
around the existing playable board, with a separate explorable view.

## Open it

- `bestiary/sapphire-arena.html`: explore the court without creating a match.
  Drag or use the arrow keys to orbit; pinch, scroll, or use `+` / `-` to zoom.
  Board view uses the game's phone planning camera. Pause motion freezes the
  scene and camera; it remains possible to inspect a different angle.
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
- The planning camera, board tile geometry, and picking code retain their
  established behavior. Scenery is placed outside the grid.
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
| `js/board.js` | Region/theme selection, phase, tile materials, lighting lifecycle |
| `modes/js/arena-theme.js` | Preference and URL resolution, independent of gameplay |
| `js/sapphire-preview.js` | Explore camera, tactical view, motion and touch controls |

`buildSapphireArena()` returns the same basic arena contract as the existing
regional builder, plus `setPhase()`, `lighting()` and `dispose()`. Board tracks
the last displayed arena time so changing phase while paused preserves the pose.
An old arena is disposed once; late texture/model callbacks cannot repaint the
new environment. Shared Board-owned paving remains available for the regional
fallback.

The lite graphics setting reduces terrain subdivisions, water geometry, cloud
and mist layers, and particles. No new animated models or remote services are
required. The generated 1024-pixel stone material adds approximately 225 KiB.

## Verification

`node tools/test-sapphire-arena.mjs` exercises production Three.js geometry,
motion, phase changes, theme isolation, tile picking and resource disposal
without a GPU. It does not validate shader compilation or rasterized appearance.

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
