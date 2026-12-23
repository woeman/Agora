# Saga Encounters III, IV & V — Balance Table & Verification

Middle East act encounters implemented on branch `grok/saga-3-5`:

- **III · Mythic (`mode=saga3`)** — The Buried Treasury (`buried-treasury`)
- **IV · Political (`mode=saga4`)** — The Sun Court (`sun-court`)
- **V · Monumental (`mode=saga5`)** — The Ishtar Gate (`ishtar-gate`)

## 1. Balance Summary (200 Automatic Matches per Entry)

All runs below were executed with `node tools/playtest-saga.mjs --games 200` using a sensible player carrying a 2-star champion (`--star 2`, cycling across 3-cost Middle East champions and all three entry philosophers).

Target rules:
- Encounters IV and V stay near the earlier win bands. Encounter III measured **38%** after the trade gained an item and a growing share of the old champion.
- No single choice (relic, midpoint option, Hammurabi law, vote-buying tier, or Gate rush) wins **over 65%**.
- Buying 1 or 2 extra votes for a law that suits the team wins **48–55%**. Buying 4 every stage wins **38–48%**. Buying none wins **42–48%**.
- The vault trade stays within **4 points** of keep and corrupt.
- In Encounter V, rushing the Gate loses fights, while ignoring it remains a real choice.

### Encounters & Core Strategies

| Encounter / Strategy | Matches | Win Rate | Avg Place | Avg Rounds | Avg HP Left | Notes |
|---|---:|---:|---:|---:|---:|---|
| **III · Mythic (baseline, 2★)** | 200 | **38%** | 2.13 | 18.5 | 11 | Trade now carries an item and a growing share of the old champion |
| III · Midpoint: Keep wounded (`--mid keep`) | 200 | **38%** | 2.13 | 18.5 | 11 | +1 scar |
| III · Midpoint: Trade (`--mid trade`) | 200 | **36%** | 2.15 | 18.6 | 9 | Within 2 points of keep and corrupt |
| III · Midpoint: Corrupt (`--mid corrupt`) | 200 | **38%** | 2.14 | 18.5 | 11 | −20% HP, +28% damage |
| **IV · Political (baseline, 2★)** | 200 | **52%** | 1.79 | 18.6 | 17 | Winning law pays 2 gold; vote gold is not returned |
| IV · Buy 0 extra votes (`--buy 0`) | 200 | **48%** | 1.85 | 18.9 | 15 | Target 42–48% ✓ |
| IV · Buy 1 extra vote (`--buy 1`) | 200 | **51%** | 1.79 | 18.6 | 17 | Target 48–55% ✓; first extra vote costs 1 gold |
| IV · Buy 2 extra votes (`--buy 2`) | 200 | **55%** | 1.82 | 18.7 | 17 | Target 48–55% ✓; second extra vote costs 1 gold |
| IV · Buy 4 extra votes (`--buy 4`) | 200 | **41%** | 2.03 | 18.3 | 11 | Target 38–48% ✓; prices 1, 1, 2 and 4 gold |
| **V · Monumental (`--gate balanced`, 2★)** | 200 | **49%** | 1.90 | 16.9 | 14 | Gate finished by anyone in 94%; you 62%, a rival first 32% |
| V · Gold rush (`--gate rush`, 2★) | 200 | **43%** | 2.15 | 16.2 | 9 | Rush stays above 35% |
| V · Ignore Gate (`--gate ignore`, 2★) | 200 | **40%** | 2.07 | 16.8 | 12 | Steady building wins 9 points more than ignoring |

### Encounter III · Mythic — Per-Relic Win Rates (200 Matches Each)

| Forced Relic | Win Rate | Avg Place | Avg Rounds | Avg HP Left |
|---|---:|---:|---:|---:|
| The Tablet of Destinies (`tablet`) | 38% | 2.13 | 18.5 | 11 |
| The Eye of Horus (`eye`) | 38% | 2.10 | 18.4 | 11 |
| The Aegis (`aegis`) | 40% | 2.08 | 18.6 | 11 |
| Mjölnir (`mjolnir`) | 37% | 2.17 | 18.4 | 10 |
| Gungnir (`gungnir`) | 39% | 2.12 | 18.5 | 11 |
| Draupnir (`draupnir`) | 42% | 2.04 | 18.6 | 12 |
| The Pomegranate Seed (`pomegranate`) | 39% | 2.06 | 18.6 | 11 |
| Medusa’s Head (`medusa`) | 38% | 2.10 | 18.6 | 11 |
| The Golden Fleece (`fleece`) | 40% | 2.08 | 18.7 | 11 |
| The Sampo (`sampo`) | 38% | 2.11 | 18.6 | 10 |
| The Cauldron of Plenty (`cauldron`) | 39% | 2.11 | 18.6 | 11 |
| The Delphic Tripod (`tripod`) | 36% | 2.10 | 18.6 | 10 |
| The Ring of Gyges (`gyges`) | 37% | 2.15 | 18.5 | 10 |
| Pandora’s Box (`pandora`) | 44% | 2.06 | 18.5 | 12 |

All 14 relics sit within **36–44%** (well below the 65% cap).

### Encounter IV · Political — Per-Law Win Rates (200 Matches Each)

| Backed Law | Plain-Sentence Rule | Win Rate | Avg Place | Avg Rounds | Avg HP Left |
|---|---|---:|---:|---:|---:|
| **Eye for an Eye** (`lex_talionis`) | All creatures deal 15% more damage, but every lost fight costs 2 more health. | 49% | 1.92 | 18.2 | 17 |
| **The Builder’s Debt** (`builder_code`) | Guardians gain 25 armour, but every creature attacks 10% slower. | 46% | 1.91 | 18.6 | 15 |
| **The Debt Jubilee** (`debt_relief`) | Every keeper gets 2 extra gold each round, but no one earns interest. | 52% | 1.76 | 18.6 | 18 |
| **The Royal Tariff** (`sumptuary_seal`) | Cost-4 and cost-5 creatures cost 1 more gold, while cost-2 creatures cost 1 less. | 49% | 1.86 | 18.4 | 16 |
| **The Silver Tithe** (`silver_levy`) | The keeper with the least health gains 3 gold a round, and the leader pays 2 gold. | 46% | 1.89 | 18.7 | 14 |
| **The Blood Price** (`blood_price`) | Winning a fight pays 2 extra gold, but losing one costs 2 extra health. | 48% | 1.88 | 18.5 | 15 |
| **Ordeal by Water** (`river_ordeal`) | Powers fill 25% faster, but every creature starts with 10% less health. | 53% | 1.76 | 18.9 | 17 |
| **The King’s Truce** (`marsh_peace`) | Lost fights cost half the health, but shop rolls cost 1 more gold. | 46% | 1.87 | 19.6 | 15 |
| **The Open Gate** (`open_market`) | Shop rolls cost 1 gold, but buying experience costs 5 gold instead of 4. | 47% | 1.90 | 18.7 | 15 |

All 9 laws sit within **46–53%** (well below the 65% cap).

## 2. Midpoint Trade Numbers (Encounter III, before Stage 4)

The exact before/after numbers are computed from the champion's current stars, scars, and platinum status and shown on screen before choosing:

- **(a) Keep wounded (+1 scar, cap 4 scars)**: each scar changes base multipliers by **−8% health** (`1 - 0.08 * scars`) and **+10% damage** (`1 + 0.10 * scars`). For a champion moving from 1 scar to 2 scars, effective health drops **−8.7%** (`0.92 → 0.84`) and attack rises **+9.1%** (`1.10 → 1.20`). Stars and upkeep stay unchanged.
- **(b) Trade it for a rarer champion with one star, no scars and no upkeep**: replaces the carried champion with a non-dragon creature at cost `min(5, max(4, currentCost + 2))` (e.g., cost 4 or 5). The new champion starts at **1 star**, **0 scars**, and **0 gold/round upkeep**, and carries **one finished item**. It also keeps a share of the old champion’s health and attack: **8%** when the vault opens, growing by **8 points** each later stage, up to **40%**. The card shows the item, and the health and attack at two stars. The traded champion is quietly recorded in `localStorage` (`agora-saga.traded`) for the later Confluence finale, with nothing shown on screen.
- **(c) Let the water corrupt it**: keeps stars and scars, applies **−20% health** (`× 0.80`) and **+28% damage** (`× 1.28`), and marks the champion with a persistent dark-water tint and turquoise aura (`bestiary/js/saga/corrupt.js`) that travels into later encounters.

## 3. Sun Court Votes (Encounter IV)

- Extra votes cost **1, 1, 2 and 4** gold.
- Each bought vote counts double.
- Backing the winning law pays **2 gold**. Gold spent on votes is not handed back.

## 4. Ishtar Gate Tuning (Encounter V)

- **Cost**: `10` gold total (`Put in 2 gold` / `Put in 5 gold`, capped at remaining cost; respects champion upkeep).
- **Requirement**: At least **2 Mesopotamian creatures** on the active board (enforced equally for player and rivals).
- **Halfway**: The first keeper to 5 gold takes **2 gold**.
- **Power**: First finisher claims **+12 armour and +4% health** for all creatures for the rest of the match; non-finishers receive half their invested gold back.
- **Race strip**: Four short bars, one for each keeper, each showing gold left to go.

## 5. Browser Verification Screenshots

Verified end-to-end in headless Google Chrome at both **390 × 844** and **1280 × 800** with 0 console errors, 0 text below 13 px, and 0 off-screen buttons:

- Saga III: `saga3-story-390.png`, `saga3-floor-390.png`, `saga3-floor-1280.png`, `saga3-relic-390.png`, `saga3-trade-390.png`, `saga3-trade-1280.png`
- Saga IV: `saga4-floor-390.png`, `saga4-floor-1280.png`, `saga4-senate-390.png`, `saga4-senate-1280.png`, `saga4-tally-1280.png`
- Saga V: `saga5-floor-390.png`, `saga5-floor-1280.png`, `saga5-gate-390.png`, `saga5-gate-1280.png`, `saga5-ending-1280.png`
