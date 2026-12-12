# Bestiary: a 100-creature set run like TFT

Plan only, for Will to read before any code changes. Modelled on Teamfight Tactics Set 16 (Lore & Legends), which has 100 champions. Figures for TFT come from the League of Legends wiki's Lore & Legends page and Tacter's pool-size guide; a few TFT numbers (XP curve, items) are from general knowledge and marked "about".

## 1. Where we are now (73 creatures)

| | Bestiary today | TFT Set 16 |
|---|---|---|
| Units | 73 | 100 (60 in the base pool, 40 unlocked in-game) |
| Cost spread (1/2/3/4/5) | 17 / 14 / 19 / 12 / 11 | roughly 22% / 22% / 22% / 20% / 14% |
| Origins (regions) | 12, sized 4 to 11 (average 6) | about 13 regions sized 4 to 10 (average about 7.5), plus about 14 one-unit unique traits |
| Origin breakpoints | 2 / 4 for every region | 3/5/7 (some to 10 or 11) for big regions, 2/4/6 for mid, 2/3/4 for small |
| Classes | 6 "kinds", 14 to 22 units each, all 2/4/6 | about 12 to 14 classes of 6 to 9 units, mostly 2/4/6 or 2/4 |
| Traits per unit | 1 origin + 1 or 2 kinds | 1 origin + 1 or 2 classes, some uniques |
| Players | 1 player vs an AI rival each round | 8 players, last one standing |
| Health | 30 | 100 |
| Length | 15 rounds | about 30 to 40 rounds in stages |
| Shared pool | none (endless copies) | 30 / 25 / 18 / 10 / 9 copies of each 1- to 5-cost |
| Gold | 5 a round, interest 1 per 10 up to 5, streak +1 at 3, +2 at 5, +1 for a win | the same shape |
| Shop | 5 slots, reroll 2, buy XP 4 for 4, lock | the same |
| Levels | start 3, max 9, XP 2/2/6/10/16/24/36/48 | max 10, XP about 2/2/6/10/20/36/48/76/84 |
| Items | 8 component icons drawn, no item system yet | 9 components combine into about 45 finished items, plus emblems |
| Carousel, augments | none | carousel each stage, 3 augment picks |
| Combat | closest target, +10 mana per attack, +4 when hit, cast at full mana | the same shape |

**Regions today:** North 11, Olympus 8, China and Korea 7, West Africa 6, Southern Africa 6, Mesopotamia 6, India 6, Persia 5, Arabia 5, Japan 5, The Nile 4, Central and East Africa 4.

So we already have about as many origins as TFT (12 against about 13). The gap is size: five regions have only 4 or 5 creatures, so their bonus is easy to hit and never grows past 4. TFT's big regions run to 7 to 10 units with 3/5/7 breakpoints.

## 2. The 100 set

Keep the 12 regions and add 27 folklore creatures, aimed at the thin regions and at the costs we are short of (we need about 22/22/22/20/14).

| Region | Now | Add | New total | New creatures (cost) |
|---|---|---|---|---|
| The North | 11 | 0 | 11 | (already full) |
| Olympus | 8 | 2 | 10 | Harpy (1), Centaur (2) |
| China and Korea | 7 | 2 | 9 | Pixiu (2), Bai Ze (4) |
| Japan | 5 | 4 | 9 | Bakeneko (1), Jorogumo (2), Nue (3), Yamata no Orochi (5) |
| The Nile | 4 | 4 | 8 | Mummy (1), Jackal Warden (2), Giant Scarab (4), Great Crocodile of Sobek (5) |
| West Africa | 6 | 2 | 8 | Aziza (1), Mami Wata (3) |
| Mesopotamia | 6 | 2 | 8 | Kusarikku (2), Pazuzu (4) |
| Persia | 5 | 3 | 8 | Huma (2), Karkadann (4), White Div (4) |
| Arabia | 5 | 3 | 8 | Ifrit (2), Marid (3), Falak (5) |
| India | 6 | 2 | 8 | Kinnara (1), Yali (4) |
| Southern Africa | 6 | 1 | 7 | Mamlambo (4) |
| Central and East Africa | 4 | 2 | 6 | Popobawa (2), Nandi Bear (4) |
| **Total** | **73** | **27** | **100** | |

Cost spread after: **22 / 22 / 22 / 20 / 14**, matching TFT's proportions.

Every new creature has a free CC0 model on Meshy (17 close matches, 10 stand-ins; see the Meshy finds file). Across all 100, 98 have a free model; Hai-uri and Nasnas still have none and could be swapped if no art turns up.

Option for later: the Americas mode (already listed as "coming") could become a 13th region of 8 instead of growing the others.

## 3. Traits

**Origins (12).** Breakpoints follow region size, like TFT:
- 10 to 11 creatures (North, Olympus): 3 / 5 / 7 / 10
- 8 to 9 creatures (most regions): 2 / 4 / 6 / 8
- 6 to 7 creatures (Southern, Central and East Africa): 2 / 4 / 6

**Classes.** Split the 6 big kinds into about 10 roles of 8 to 12 creatures, each 2 / 4 / 6:
Guardian, Skyborne (was Winged), Serpent, Beast, Trickster, Deathless, plus four new roles that read the creature's fighting style: Hunter (ranged attackers), Seer (spell casters), Brute (melee damage) and Warden (protects allies).

**Unique traits.** Give each 5-cost (14 of them) a one-unit trait of its own, as TFT does for its legends. For example, Tiamat's "Primal Sea" or Fenrir's "Ragnarök".

## 4. Game format, moving towards TFT

Steps in order, each small enough to ship and play on its own:

1. **Shared pool:** 30 / 25 / 18 / 10 / 9 copies a creature, so rolling for a 3-star gets harder when rivals hold copies.
2. **8-player lobby with 7 AI rivals,** 100 health, and damage of stage damage plus surviving units (as TFT). Rounds run in stages: 3 rival fights, a carousel, 2 more fights, then a creep round that drops items.
3. **Levels to 10** with a slower XP curve after level 7.
4. **Items:** our 8 drawn components plus a ninth "Golden Bough" (TFT's spatula). Any two combine into a finished item (36 finished items from the 8, plus 8 region emblems from the Bough). Creatures hold up to 3.
5. **Augments:** three picks a game, at the start of stages 2, 3 and 4.
6. **Set modes:** "Full Set" plays all 100 from one pool, like TFT. The four region modes stay as shorter games.
7. **Later, Lore & Legends style unlocks:** 60 creatures in the base pool, with 40 unlocked mid-game by meeting a condition from their own myth.

## 5. Art

One painted look per region, set by a ChatGPT reference sheet, then Meshy image-to-3D or a 10-credit retexture per model. Mesopotamia is the test region (prompt sent Dec 12). No credits are spent without Will's say-so.
