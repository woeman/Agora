# Classic and duel combat, side by side

Generated 2026-11-28T00:43:35.041Z by `node tools/duel-compare.js`. Same teams, placements, motions, sides and seeds under both forms.

## The same 1500 random battles

| | Classic | Duel |
|---|---|---|
| Team-0 win rate (should sit near 50%) | 48.0% | 47.7% |
| Median battle length | 17.2s | 15.16s |
| Timeouts (48s) | 0.6% | 0.7% |
| Champions still standing at the end (median) | 3 | 3 |
| Simulation time per battle | 11.52 ms | 7.20 ms |

The two forms pick the same winner in **80.7%** of battles, so the duel form keeps most of what makes a team strong but reshuffles close fights.

## Does placement matter?

150 match-ups of four ★ champions against a fixed, auto-placed rival team. Each team is tried in auto-fill and 12 random layouts on its own half of the floor, 6 seeds each.

| | Classic | Duel |
|---|---|---|
| How far layout moves the win chance (between-layout SD, seed noise removed) | 10.9 pts | 14.1 pts |
| Best of 12 random layouts vs auto-fill (win-chance gain) | +16.6 pts | +19.3 pts |
| Match-ups where the seed alone can flip the auto-fill result | 40.0% | 28.0% |

The best-of-12 gain is inflated by seed noise in both columns equally; the SD row is the cleaner measure.

## Effects requested per six-a-side battle (classic, counted headless)

| Call | Per battle |
|---|---|
| fxAdd | 169 |
| num | 147 |
| glyphs | 7 |
| dirSparks | 44 |
| part | 600 |
| shake | 30 |
| sparks | 99 |
| burst | 22 |
| smoke | 7 |
| projectiles | 70 |

In the browser the duel form drops burst, sparks, dirSparks, smoke, debris and every dynamic light, keeps one particle in four (glyphs, coins and paper are kept), keeps only soul and pillar 3D effects, replaces projectiles with a single line of argument, and cuts shake to 30% and flashes to 40%. The measured frame cost is in the prototype report.
