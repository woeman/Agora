# Creature balance, 25 Dec 2026

Each creature is swapped for another of the same cost in otherwise identical teams (2,400 fights; margin about 2 points), so 50% is exactly as good as its peers. Dragons face two five-golds. "Saga" is how often a sensible bot wins encounter III carrying that creature at three stars (200 matches; margin about 3.5 points; the Manticore 400).

Measured again the same day, after the Kraken began to drag, Fafnir to push and the Manticore to feed on its kills (400 Saga matches, 1,800 swap fights for the Manticore; the other Saga numbers are from before that change).

| creature | cost | swap before | swap after | Saga before | Saga after |
|---|---|---|---|---|---|
| Girtablilu | 1 | 56% | 54% | 28% | 32% |
| Peri | 1 | 61% | 53% | 33% | 31% |
| Algol (ghoul) | 1 | 39% | 57% | 18% | 22% |
| Nasnas | 1 | 63% | 55% | 30% | 21% |
| Mushussu | 2 | 52% | 57% | 34% | 29% |
| Lamassu | 2 | 58% | 57% | 42% | 38% |
| Kusarikku | 2 | 45% | 50% | 26% | 30% |
| Huma | 2 | 57% | 54% | 34% | 37% |
| Ifrit | 2 | 57% | 57% | 53% | 45% |
| Humbaba | 3 | 54% | 58% | 25% | 31% |
| Manticore | 3 | 71% | 59% | 26% | 27% |
| Djinn | 3 | 57% | 48% | 59% | 45% |
| Marid | 3 | 45% | 53% | 49% | 46% |
| Pazuzu | 4 | 58% | 51% | 48% | 42% |
| Karkadann | 4 | 47% | 55% | 31% | 43% |
| Dīv-e Sepīd | 4 | 54% | 56% | 24% | 33% |
| Bahamut | 4 | 65% | 61% | 43% | 39% |
| Anzu | 5 | 57% | 56% | 50% | 46% |
| Simurgh | 5 | 61% | 52% | 55% | 41% |
| Roc | 5 | 59% | 59% | 37% | 41% |
| Jormungandr | 5 | 61% | 61% | - | - |
| Kraken | 5 | 52% | 57% | - | - |
| Garuda | 5 | 55% | 59% | - | - |
| Zahhak | 8 | 56% | 72% | - | - |
| Fafnir | 8 | 78% | 70% | - | - |
| Falak | 9 | 66% | 74% | - | - |
| Apep | 9 | 75% | 71% | - | - |
| Tiamat | 10 | 78% | 74% | - | - |

## Africa, and four later Norse and Celtic arrivals (second pass, the same day)

Africa's creatures are measured inside Africa's own shop (`--region africa`), as a match there plays; the other four against every region. 1,500 fights each, margin about 2.6 points. Anansi, the Jackal Warden, the Draugr and the Banshee kept their numbers.

| creature | cost | swap before | swap after |
|---|---|---|---|
| Mummy | 1 | 39% | 46% |
| Anansi | 1 | 61% | 59% |
| Ìjàpá | 1 | 66% | 61% |
| Ammit | 2 | 37% | 47% |
| Jackal Warden | 2 | 53% | 48% |
| Kholumolumo | 2 | 60% | 58% |
| Sphinx | 3 | 35% | 43% |
| Bennu | 3 | 53% | 54% |
| Ninki Nanka | 3 | 64% | 61% |
| Hai-uri | 3 | 66% | 59% |
| Giant Scarab | 4 | 67% | 56% |
| Sasabonsam | 4 | 45% | 55% |
| Great Crocodile of Sobek | 5 | 65% | 53% |
| Buffalo of Do | 5 | 80% | 62% |
| Grootslang | 5 | 20% | 55% |
| Apep | 9 | 33% | 68% |
| Draugr | 1 | 52% | 52% |
| Sleipnir | 2 | 61% | 55% |
| Banshee | 2 | 52% | 51% |
| Fenrir | 4 | 75% | 59% |

The Sphinx stays a little weak at home and a little strong (about 63%) against the world: numbers alone cannot move one without the other.

The Black Land (encounter 7, a champion at two stars, 400 bot matches): won 27% before and 26% after.

Repeat with `node tools/balance-creatures.mjs --jobs 4 --fights 2400`; try numbers with `--tune '{"ghoul":{"p":180}}'` (also in playtest-saga.mjs).

Known gap: poison and Pazuzu's wind give their owner no credit in the fight stats.
