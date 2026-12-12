# Bestiary modes (sketches)

Two new modes built on the Bestiary's creatures, kinds and stand-in figures. Both run wholly in the browser, against bots, with no server.
Open `bestiary/modes/` for a small page that links to both.

| Mode | Page | Plays like |
|---|---|---|
| Quests | `quest.html` | A campaign map of missions. Spend renown on a warband from one region, set it on a 9×11 field, march. Creatures fight what comes in reach; tap one of yours, then a square, to send it there. Missions: Hold the Shrine (three waves), The Pilgrim Road (escort a cart), The Beast of the Marsh (boss). A locked Dragon's Lair waits for the dragon layer. |
| Three Lanes | `lanes.html` | One creature against bots in a three-lane arena: Watchtowers, Swarms every 25 s, the Wilds with camps, the Ancient in the river, a Sanctum to break. 3v3 or 5v5, easy or normal bots. |

## Files

- `js/common.js`: shared renderer, light, figures (Meshy `../models/<id>.glb` when present, else the stand-in from `../js/figures.js`), powers simplified for real time, health tags, effects, touch joystick.
- `js/quest.js`: quest data, rules (no DOM, so Node can test them) and view. Dragon quests plug in through `DRAGON_QUESTS` and `grantDragon()`.
- `js/lanes.js`, `js/lanes-bots.js`: arena map, rules at 20 Hz, view, input and bots. Every hero, yours included, is driven by an *intent* each tick, so online cross-play could later send intents over the wire.
- `css/modes.css` shared look, `css/quest.css`, `css/lanes.css`.

## Controls

- Quests: tap a card, then a blue square, to set a creature; tap it again to send it back. Enter or March to start. In the fight, tap one of yours, then a square. Space changes speed.
- Three Lanes on a phone: left thumb stick, Strike button with three skills around it, Recall. On a computer: WASD or arrows (or right-click to walk), Space or click a rival to strike, Q E R or 1 2 3 for skills, B to recall, wheel to zoom.

## Test hooks

- `quest.html?auto=1&q=shrine&region=europe&speed=3` musters a warband by itself and marches. `window.__quest` in the console.
- `lanes.html?auto=1&speed=8&size=5&hero=medusa` lets a bot drive your creature. `window.__lanes` in the console.

Free Meshy finds for arena structures, swarm units, the Wilds and quest props: see the project notes (`agora-modes/meshy-arena-finds.md`).
