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

## Stage 3 — fairness

`node tools/playtest-saga.mjs --games 200 --cost 3` for each part. A carried champion is a 3-cost at the listed stars. Part 3 was also played once for each vault choice.

| Part | 1 star | 2 stars | 3 stars |
|---|---|---|---|
| I, no champion | 68% | 68% | 68% |
| II | 26% | 20% | 29% |
| III keep | 48% | 46% | 60% |
| III trade | 47% | 47% | 39% |
| III corrupt | 49% | 48% | 61% |
| IV | 58% | 52% | 62% |
| V | 57% | 49% | 51% |

Part 3 started this campaign at 38% for a 2-star champion. Rivals there no longer open with an item component, and they carry one fewer scar than the champion. They keep the same stars, and the nemesis still hunts. Trade, relics and corruption were not changed. At 2 stars the three vault choices sit between 46% and 48%. A 1-star champion stays above 30%. A 3-star champion that is kept or corrupted stays at or under 61%.

A 3-star champion that is traded wins 39%. The trade still sends on a one-star replacement, and that rule was left as it is. Easing the rivals further would push a kept or corrupted 3-star champion toward the 65% ceiling.

Parts 1 and 2 were not changed. Part 1, with no champion, wins 68%. Part 2 wins 26%, 20% and 29% at 1, 2 and 3 stars, all under the 30% floor. That is the live shrine, and it is written here rather than retuned.

## Stage 4 — the first five minutes

Parts 3, 4 and 5 were opened as a new player at 390×844. The story cards now set the place and leave the rule for the moment it matters.

| Moment | Sentence shown once |
|---|---|
| Relic | Pick one relic. It stays with a creature for the match. |
| Vault | Choose once: keep your champion, trade it, or let the water corrupt it. |
| Senate | Back one law. Bought votes cost gold and count double. |
| Gate | Put gold in while two Mesopotamians stand on your floor. |

The vault cards show the health and attack change before the tap. The senate shows the next vote price, and that the winning law pays 2 gold. The gate buttons show the gold they spend. Saga III–V text stays at least 13px, and the match buttons are at least 44px. The music button sits in the top corner so it does not cover the shop.

Winning part 5 shows the champion, stars, scars and the vault choice, using the existing portrait.

Screenshots: `vault-part3-390.png`, `senate-part4-390.png`, `gate-part5-390.png`, `play-part5-390.png`, `ending-part5-390.png`.

Rejected part 3 eases, measured earlier on this branch:
- No wild-round drops: a 2-star champion won about 70%. Too easy.
- No nemesis: the 2-star vault choices landed near 48–50%, but the hunter left the match.
- Rivals one star and one scar weaker: trade rose to 53%, above the 50% ceiling.
