# Creature balance, 25 Dec 2026

Each creature is swapped for another of the same cost in otherwise identical teams (2,400 fights; margin about 2 points), so 50% is exactly as good as its peers. Dragons face two five-golds. "Saga" is how often a sensible bot wins encounter III carrying that creature at three stars (200 matches; margin about 3.5 points; the Manticore 400).

Saga numbers after were taken just before a last small trim to Falak and Tiamat, neither of which a Saga champion can be.

| creature | cost | swap before | swap after | Saga before | Saga after |
|---|---|---|---|---|---|
| Girtablilu | 1 | 56% | 54% | 28% | 32% |
| Peri | 1 | 61% | 56% | 33% | 31% |
| Algol (ghoul) | 1 | 39% | 55% | 18% | 22% |
| Nasnas | 1 | 63% | 58% | 30% | 21% |
| Mushussu | 2 | 52% | 55% | 34% | 29% |
| Lamassu | 2 | 58% | 55% | 42% | 38% |
| Kusarikku | 2 | 45% | 49% | 26% | 30% |
| Huma | 2 | 57% | 56% | 34% | 37% |
| Ifrit | 2 | 57% | 56% | 53% | 45% |
| Humbaba | 3 | 54% | 57% | 25% | 31% |
| Manticore | 3 | 71% | 62% | 26% | 22% |
| Djinn | 3 | 57% | 48% | 59% | 45% |
| Marid | 3 | 45% | 51% | 49% | 46% |
| Pazuzu | 4 | 58% | 52% | 48% | 42% |
| Karkadann | 4 | 47% | 55% | 31% | 43% |
| Dīv-e Sepīd | 4 | 54% | 56% | 24% | 33% |
| Bahamut | 4 | 65% | 57% | 43% | 39% |
| Anzu | 5 | 57% | 55% | 50% | 46% |
| Simurgh | 5 | 61% | 56% | 55% | 41% |
| Roc | 5 | 59% | 59% | 37% | 41% |
| Jormungandr | 5 | 61% | 61% | - | - |
| Kraken | 5 | 52% | 59% | - | - |
| Garuda | 5 | 55% | 60% | - | - |
| Zahhak | 8 | 56% | 72% | - | - |
| Fafnir | 8 | 78% | 70% | - | - |
| Falak | 9 | 66% | 69% | - | - |
| Apep | 9 | 75% | 72% | - | - |
| Tiamat | 10 | 78% | 74% | - | - |

Repeat with `node tools/balance-creatures.mjs --jobs 4 --fights 2400`; try numbers with `--tune '{"ghoul":{"p":180}}'` (also in playtest-saga.mjs).

Known gaps: in formation fights the Kraken stuns the far rival but never drags it, and Fafnir's push does nothing, though their texts promise both. Poison and Pazuzu's wind give their owner no credit in the fight stats.
