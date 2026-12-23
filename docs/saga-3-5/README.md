# Saga Encounters III, IV & V — Balance Table & Verification

Middle East act encounters implemented on branch `grok/saga-3-5`:

- **III · Mythic (`mode=saga3`)** — The Buried Treasury (`buried-treasury`)
- **IV · Political (`mode=saga4`)** — The Sun Court (`sun-court`)
- **V · Monumental (`mode=saga5`)** — The Ishtar Gate (`ishtar-gate`)

## 1. Balance Summary (200 Automatic Matches per Entry)

All runs below were executed with `node tools/playtest-saga.mjs --games 200` using a sensible player carrying a 2-star champion (`--star 2`, cycling across 3-cost Middle East champions and all three entry philosophers).

Target rules:
- Sensible player with a 2-star champion wins **40–50%** per encounter.
- No single choice (relic, midpoint option, Hammurabi law, vote-buying tier, or Gate rush) wins **over 65%**.
- In Encounter V, rushing the Gate loses fights, while ignoring it remains a real choice.

### Encounters & Core Strategies

| Encounter / Strategy | Matches | Win Rate | Avg Place | Avg Rounds | Avg HP Left | Notes |
|---|---:|---:|---:|---:|---:|---|
| **III · Mythic (baseline, 2★)** | 200 | **43%** | 2.05 | 18.5 | 12 | Target 40–50% ✓ |
| III · Midpoint: Keep wounded (`--mid keep`) | 200 | **43%** | 2.05 | 18.5 | 12 | +1 scar |
| III · Midpoint: Trade (`--mid trade`) | 200 | **36%** | 2.17 | 18.6 | 9 | Stronger 1★, 0 scars, 0 upkeep |
| III · Midpoint: Corrupt (`--mid corrupt`) | 200 | **43%** | 2.06 | 18.4 | 12 | −20% HP, +28% damage |
| **IV · Political (baseline, 2★)** | 200 | **46%** | 1.93 | 18.7 | 13 | Target 40–50% ✓ |
| IV · Buy 0 extra votes (`--buy 0`) | 200 | **48%** | 1.89 | 18.8 | 13 | Base 3 votes (1 + 2 Hammurabi) |
| IV · Buy 2 extra votes (`--buy 2`) | 200 | **19%** | 3.00 | 15.2 | 3 | Costs 6g/stage (2 + 4) |
| IV · Buy 4 extra votes (`--buy 4`) | 200 | **18%** | 3.04 | 15.2 | 3 | Costs 20g/stage (2 + 4 + 6 + 8) |
| **V · Monumental (`--gate balanced`, 2★)** | 200 | **48%** | 1.99 | 16.7 | 14 | Target 40–50% ✓ (Gate won 10% you / 45% rival) |
| V · Gold rush (`--gate rush`, 2★) | 200 | **24%** | 2.85 | 14.1 | 3 | Saving every coin loses fights ✓ |
| V · Ignore Gate (`--gate ignore`, 2★) | 200 | **48%** | 1.96 | 16.9 | 14 | Ignoring Gate is a real choice ✓ |

### Encounter III · Mythic — Per-Relic Win Rates (200 Matches Each)

| Forced Relic | Win Rate | Avg Place | Avg Rounds | Avg HP Left |
|---|---:|---:|---:|---:|
| The Tablet of Destinies (`tablet`) | 43% | 2.06 | 18.4 | 11 |
| The Eye of Horus (`eye`) | 45% | 2.01 | 18.5 | 13 |
| The Aegis (`aegis`) | 43% | 2.02 | 18.6 | 12 |
| Mjölnir (`mjolnir`) | 42% | 2.10 | 18.4 | 11 |
| Gungnir (`gungnir`) | 43% | 2.04 | 18.5 | 12 |
| Draupnir (`draupnir`) | 47% | 1.98 | 18.6 | 12 |
| The Pomegranate Seed (`pomegranate`) | 47% | 1.96 | 18.7 | 12 |
| Medusa’s Head (`medusa`) | 44% | 2.02 | 18.5 | 12 |
| The Golden Fleece (`fleece`) | 45% | 2.01 | 18.8 | 12 |
| The Sampo (`sampo`) | 43% | 2.02 | 18.6 | 11 |
| The Cauldron of Plenty (`cauldron`) | 45% | 2.00 | 18.6 | 12 |
| The Delphic Tripod (`tripod`) | 42% | 2.02 | 18.6 | 11 |
| The Ring of Gyges (`gyges`) | 42% | 2.06 | 18.5 | 11 |
| Pandora’s Box (`pandora`) | 47% | 2.01 | 18.5 | 13 |

All 14 relics sit within **42–47%** (well below the 65% cap).

### Encounter IV · Political — Per-Law Win Rates (200 Matches Each)

| Backed Law | Plain-Sentence Rule | Win Rate | Avg Place | Avg Rounds | Avg HP Left |
|---|---|---:|---:|---:|---:|
| **Eye for an Eye** (`lex_talionis`) | All creatures deal 15% more damage, but every lost fight costs 2 more health. | 48% | 1.95 | 18.3 | 13 |
| **The Builder’s Debt** (`builder_code`) | Guardians gain 25 armour, but every creature attacks 10% slower. | 45% | 1.97 | 18.7 | 13 |
| **The Debt Jubilee** (`debt_relief`) | Every keeper gets 2 extra gold each round, but no one earns interest. | 47% | 1.94 | 18.6 | 13 |
| **The Royal Tariff** (`sumptuary_seal`) | Cost-4 and cost-5 creatures cost 1 more gold, while cost-2 creatures cost 1 less. | 47% | 1.96 | 18.6 | 14 |
| **The Silver Tithe** (`silver_levy`) | The keeper with the least health gains 3 gold a round, and the leader pays 2 gold. | 45% | 1.99 | 19.0 | 11 |
| **The Blood Price** (`blood_price`) | Winning a fight pays 2 extra gold, but losing one costs 2 extra health. | 44% | 1.99 | 18.4 | 12 |
| **Ordeal by Water** (`river_ordeal`) | Powers fill 25% faster, but every creature starts with 10% less health. | 50% | 1.88 | 18.8 | 14 |
| **The King’s Truce** (`marsh_peace`) | Lost fights cost half the health, but shop rolls cost 1 more gold. | 42% | 2.02 | 19.1 | 11 |
| **The Open Gate** (`open_market`) | Shop rolls cost 1 gold, but buying experience costs 5 gold instead of 4. | 44% | 1.99 | 18.7 | 13 |

All 9 laws sit within **42–50%** (well below the 65% cap).

## 2. Midpoint Trade Numbers (Encounter III, before Stage 4)

The exact before/after numbers are computed from the champion's current stars, scars, and platinum status and shown on screen before choosing:

- **(a) Keep wounded (+1 scar, cap 4 scars)**: each scar changes base multipliers by **−8% health** (`1 - 0.08 * scars`) and **+10% damage** (`1 + 0.10 * scars`). For a champion moving from 1 scar to 2 scars, effective health drops **−8.7%** (`0.92 → 0.84`) and attack rises **+9.1%** (`1.10 → 1.20`). Stars and upkeep stay unchanged.
- **(b) Trade for a stronger 1-star champion**: replaces the carried champion with a non-dragon creature at cost `min(5, max(4, currentCost + 2))` (e.g., cost 4 or 5) starting at **1 star**, **0 scars**, and **0 gold/round upkeep**. The traded champion is quietly recorded in `localStorage` (`agora-saga.traded`) for the later Confluence finale, with nothing shown on screen.
- **(c) Let the water corrupt it**: keeps stars and scars, applies **−20% health** (`× 0.80`) and **+28% damage** (`× 1.28`), and marks the champion with a persistent dark-water tint and turquoise aura (`bestiary/js/saga/corrupt.js`) that travels into later encounters.

## 3. Ishtar Gate Tuning (Encounter V)

- **Cost**: `20` gold total (`Put in 2 gold` / `Put in 5 gold`, capped at remaining cost; respects champion upkeep).
- **Requirement**: At least **2 Mesopotamian creatures** on the active board (enforced equally for player and rivals).
- **Power**: First finisher claims **+22 armour and +8% health** for all creatures for the rest of the match; non-finishers receive half their invested gold back.

## 4. Browser Verification Screenshots

Verified end-to-end in headless Google Chrome at both **390 × 844** and **1280 × 800** with 0 console errors, 0 text below 13 px, and 0 off-screen buttons:

- Saga III: `saga3-story-390.png`, `saga3-floor-390.png`, `saga3-floor-1280.png`, `saga3-relic-390.png`, `saga3-trade-390.png`, `saga3-trade-1280.png`
- Saga IV: `saga4-floor-390.png`, `saga4-floor-1280.png`, `saga4-senate-390.png`, `saga4-senate-1280.png`, `saga4-tally-1280.png`
- Saga V: `saga5-floor-390.png`, `saga5-floor-1280.png`, `saga5-gate-390.png`, `saga5-gate-1280.png`, `saga5-ending-1280.png`
