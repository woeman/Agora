# Bestiary modes (sketches)

New modes built on the Bestiary's creatures, kinds and stand-in figures. Both run wholly in the browser, against bots, with no server.
Open `bestiary/modes/` for a small page that links to them all.

| Mode | Page | Plays like |
|---|---|---|
| Quests | `quest.html` | A campaign map of missions. Spend renown on a warband from one region, set it on a 9×11 field, march. Creatures fight what comes in reach; tap one of yours, then a square, to send it there. Missions: Hold the Shrine (three waves), The Pilgrim Road (escort a cart), The Beast of the Marsh (boss). A locked Dragon's Lair waits for the dragon layer. |
| Agora modes | `agora.html` | A setup screen with Civilization-style layer boxes and presets (Classic, Scholar, Pantheons, The Agora, plus The Oracle and Parliament, which open their own pages), then an 8-player auto-battler lobby with seven bots on a card floor. Layers: Scholarly (philosopher counsel at 2-1, 3-2, 4-2), Divine (an ancient pantheon's blessing), Mythic (relics at the stage 2, 4 and 6 carousels), Mercantile (prices move with what's left in the pool), Caravans (trade routes between realms), Political (senate laws, votes, bribes, statesmen), Monumental (wonders built in instalments, one finisher each), Terrestrial (home land, two-dice yields, a 7 is a raid), Odyssey (more health, a new region each stage). Rules in `js/agora/rules.js` and `js/agora/layers.js`, page in `js/agora/view.js`. |
| Saga (trial) | `saga.html` → `agora.html?mode=saga` | Encounter 1 of the Middle East / Water act, first pass. The shrine at night (three lamps, one lit; placeholder lamps until the concept art exists) dives into a 4-player, 60-health match (Quick Play stays at 32; at 32 most weak players were out before high tide) on The Sundering with two layers: Scholarly with its own counsel (Ibn Sina: Guardians, Al-Farabi: Tricksters, Al-Ghazali: Deathless; at 2-1, 3-2, 4-2) and Water (tide rises each stage and is high from stage 3, when Marid and Bahamut gain 20% health and 15% damage; one flooded square a side, where sea creatures hit 15% harder and others attack 12% slower; wild rounds rain and bring up mostly Guardians). Reached from the title behind a password; `js/saga-lock.js` guards `saga.html` and every `mode=saga…` address (a curtain, not security). No memory layer, carried champion or Confluence yet. Brief: `docs/claude-saga-prompt.md`. |
| The Oracle | `oracle.html` | A daily puzzle. One fixed themed board a day (8 boards, 7 twists), a purse of 16, 5 places, a shelf of 6 open creatures (a 7th at 3 solves, an 8th at 7), six tries, a riddle after two misses, and a share line. Same seed for everyone. Puzzle in `js/agora/oracle.js`, page in `js/agora/oracle-view.js`. `?theme=troy&twist=calm` practises any board. |
| Parliament | `../../parliament.html` | The main game in Parliament form: benches, a motion, Aye or Nay, arguments cast as spells. See `js/parliament.js`. |
| Three Lanes | `lanes.html` | One creature against bots in a three-lane arena: Watchtowers, Swarms every 25 s, the Wilds with camps, the Ancient in the river, a Sanctum to break. 3v3 or 5v5, easy or normal bots. |

## Files

- `js/common.js`: shared renderer, light, figures (Meshy `../models/<id>.glb` when present, else the stand-in from `../js/figures.js`), powers simplified for real time, health tags, effects, touch joystick.
- `js/quest.js`: quest data, rules (no DOM, so Node can test them) and view. Dragon quests plug in through `DRAGON_QUESTS` and `grantDragon()`.
- `js/lanes.js`, `js/lanes-bots.js`: arena map, rules at 20 Hz, view, input and bots. Every hero, yours included, is driven by an *intent* each tick, so online cross-play could later send intents over the wire.
- `css/modes.css` shared look, `css/quest.css`, `css/lanes.css`.

## Controls

- Quests: tap a card, then a blue square, to set a creature; tap it again to send it back. Enter or March to start. In the fight, tap one of yours, then a square. Space changes speed.
- Three Lanes on a phone: left thumb stick, Strike button with three skills around it, Recall. On a computer: WASD or arrows (or right-click to walk), Space or click a rival to strike, Q E R or 1 2 3 for skills, B to recall, wheel to zoom.

## Watch me play

`watch.html` (or `index.html?watch=1`) plays the Shallows by itself for the TV channel. `&style=` is `persia`, `mesopotamia`, `arabia`, `marathon`, `finals` or `places`; `&chapter=3` plays one match; `&tv=1` is for inside the channel's frame; `&quick=6` hurries it for checks.

- `js/agora/watch-show.js` is the show, `js/agora/watch-inside.js` keeps it off the player's saves, settings and records, `js/agora/watch-runs.json` holds the recorded matches.
- After changing the rules or creature numbers, run `node tools/watch-record.mjs --check`. If a match no longer ends as it did, record that run again: `--run persia`, then `--pack persia mesopotamia arabia`.

## Test hooks

- `agora.html?mode=saga&seed=7&auto=1` plays a Saga encounter by itself.
- `agora.html?mode=agora&seed=7&auto=1` plays a whole Agora game by itself. `node tools/test-agora-modes.mjs` plays every preset and layer in Node and checks every Oracle board can be won.

- `quest.html?auto=1&q=shrine&region=europe&speed=3` musters a warband by itself and marches. `window.__quest` in the console.
- `lanes.html?auto=1&speed=8&size=5&hero=medusa` lets a bot drive your creature. `window.__lanes` in the console.

Free Meshy finds for arena structures, swarm units, the Wilds and quest props: see the project notes (`agora-modes/meshy-arena-finds.md`).
