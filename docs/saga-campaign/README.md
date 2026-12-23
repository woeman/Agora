# Saga campaign

Branch `grok/saga-campaign`, started from `grok/saga-3-5` at `09f4fc6`, with `origin/gemini/arena-realism` merged at `6af3c7b` only. The later arena tip was left alone. Arena scripts, models and lighting were not edited: `buried-treasury.js`, `sun-court.js`, `ishtar-gate.js`.

## Stage 1 — join

Each part opened in its own arena at 1280×800 and 390×844:

| Part | Arena | Floor |
|---|---|---|
| I | The Sundering | Creatures stand on the tiled floor, inside the board, clear of the corner lamps. |
| II | Drowned Shrine | Creatures stand on the stone floor, inside the board, clear of the steps and the lamassu statues. |
| III | Buried Treasury | Creatures stand on the pale tiles, inside the board, clear of the steps behind it. |
| IV | Sun Court | Creatures stand on the stone floor, inside the board, clear of the steps, statues and stelae. |
| V | Ishtar Gate | Creatures stand on the board, inside it, clear of the steps and the gate statues. |

The new Treasury and Gate lighting is darker at the edges and brighter on the floor. Creatures read because of their team rings. Fight health bars were thin against both the pale Treasury tiles and the bright Court and Gate. On the game side only, Saga III–V fight bars are now 6px with a black outline, and shop cards have a stronger edge and lighter names. Phone shop cards sit inside 390px, and names measure 13px.

Sun Court was not in the `6af3c7b` merge. Its older lighting still reads.

Parts I and II were not changed. No arena placement fault turned up.

Screenshots: `full-part*-1280.png`, `full-part*-390.png`, `bars-part*-1280.png`, `shop-part*-390.png`.

## Stage 2 — play it through

Headless Chrome played each vault choice twice: one campaign that won every part, and one rough campaign with a loss in part II, a reload in the middle of part III, and the browser closed between part III and part IV.

| Run | Result |
|---|---|
| Keep, winning | Parts I–V won. Marid left with 2 stars and 1 scar, then 3 stars and 4 scars, then platinum. No trade item or kept strength was invented. |
| Trade, winning | Marid was traded for Simurgh. Simurgh arrived with no scars, `mail+tear`, and the kept strength `{hp: 1028, atk: 151}`. The trade was recorded once. |
| Corrupt, winning | Djinn took the dark water in part III and still bore it in parts IV and V. |
| Keep, rough | The part II loss left wins at `[1]`. Reload at round 4 kept round, gold, health and the champion. After the browser closed, part IV opened with the same Djinn. |
| Trade, rough | Same loss, reload and close. Anzu kept `mail+sword` and the trade strength through parts IV and V. |
| Corrupt, rough | Same loss, reload and close. Marid stayed corrupted, and scars stopped at 4. |

The nemesis answered the champion that actually arrived. A loss did not open the next part. A win was saved once.

Bugs fixed:
- A traded champion with no scars was refused by the next part. Zero scars now arrive, with the finished item and the strength kept from the trade.
- The same vault trade could be recorded twice after a reload. The second record is ignored.
- Saga matches were not saved, so a reload started a new match. Saga now saves in `agora-saga-match` and resumes the same part. A trial still saves nothing.
- A rival's carousel pick rolled inside `Array.sort`, so Node and Chrome played different games after the first carousel. Each offer is scored once, and carousel order uses one tie-break per keeper.
- A champion could leave with more scars than the cap. Scars now stop at 4.
- A kept champion could carry a crafted item out of the match. Only a vault trade sends an item and kept strength on.

`node tools/test-saga-progress.mjs` covers these.
