# Saga Mode, Region Two: Africa (Earth)

*Proposal, 25 Dec 2026. The owner hasn't confirmed this region. All numbers are starting guesses.*

## 1. The story

The water is gone. Your champion walks out of the Ishtar Gate onto wet black mud, and the mud already has owners.

Region one asked what you carry when the water takes everything. This one asks what you keep when everyone can reach it. You stake a field, trade across the salt desert, share one pool, wall a hill and bury something you can't afford to lose. Rivals can take most of it.

At Giza it all comes back. The last rival holds what you gave up. Push them off it and the sun rises between the pyramids: fire, and Asia.

## 2. Five encounters and a finale

As before: four keepers, one new rule per match, all of them in the finale.

### I. The Black Land (Elephantine, Aswan)
- **Rule:** Survive a win, and the square you started on becomes your field.
- **What changes:** Anyone who starts on a field gains 20% health. You weigh a better formation against ground already won.
- **Contest:** Lose, and your newest field becomes the winner's, on the same square of their floor.
- **Code:** Reuses the one-square effect of `floodTile`, and the starting squares fights already record (`hc`, `hr`). New: saving and drawing fields, and rivals who place for them.
- **Hook:** "The river moved the fences. Everyone remembers them differently."
- **Basis:** [Herodotus 2.109](https://lexundria.com/hdt/2.109/mcly) says plots cut by the river were remeasured for tax. The [stairway nilometer](https://en.wikipedia.org/wiki/Nilometer) is real.

### II. The Salt Road (Taghaza, northern Mali)
- **Rule:** Leave a creature on the mat; rivals leave gold beside it; take one or the other.
- **What changes:** Spare creatures have a price set by what rivals need.
- **Contest:** Rivals make one offer each, and put out mats you can bid on. The carried champion can't be sold.
- **Code:** Reuses the carousel's day, the shared pool and rivals' carousel scoring. New: bids and the mat screen. `ROUTES` stays off.
- **Hook:** "No one speaks. The prices do."
- **Basis:** [Taghaza](https://en.wikipedia.org/wiki/Taghaza) had buildings of salt slabs roofed with camel skins, and Morocco and Songhai contested it. Enslaved people mined the salt; the intro should say so. "Silent trade" is an old outsiders' report, [treated sceptically by at least one historian](https://www.cambridge.org/core/journals/history-in-africa/article/abs/silent-trade-myth-and-historical-evidence/1C4DAF0E56226C6DDE644158C7A89487). Placing it at Taghaza is our invention.

### III. The Last Pool (Guelta d'Archei, Ennedi, Chad)
- **Rule:** One pool sits mid-floor; whoever has more creatures beside it heals.
- **What changes:** The pool fills the two centre squares, so the middle of your front row is gone.
- **Contest:** It is counted live. Knock one drinker down and the healing changes sides.
- **Code:** Reuses `tickLayers` and `regen`. New: blocked squares in `free()` in `sim.js`, and rivals who value the bank.
- **Hook:** "There is enough for everyone. That has never helped."
- **Basis:** A year-round pool between red sandstone walls, with a [relict group of crocodiles](https://africa-knowledge-platform.ec.europa.eu/sites/default/files/2020-12/Ennedi%20Massif%20Natural%20and%20Cultural%20Landscape%20-%202020%20COA%20-%20en.pdf).

### IV. The House of Stone (Great Zimbabwe)
- **Rule:** Lay one wall each stage; walkers go round, shots and wings go over.
- **What changes:** You shape the enemy's path and buy time for your back row. Each wall costs you a square.
- **Contest:** Rivals build too. Beat one and you pull down a wall of theirs.
- **Code:** Reuses III's blocked squares and the `holdsRange` and flier rules. New: real pathfinding, because `stepToward` would stick, and a check that no wall seals the floor. The riskiest rule.
- **Hook:** "No mortar. No gate. No comment."
- **Basis:** [UNESCO](https://whc.unesco.org/en/list/00364) dates it to 1100–1450 and credits Shona builders. It is still used for spiritual purposes, so show no rites and don't use the carved birds.

### V. The Sealed Door (Theban necropolis, Luxor)
- **Rule:** Bury a creature for two rounds; it returns one star higher, unless you're robbed.
- **What changes:** You fight short-handed on purpose, and choose when you can afford it.
- **Contest:** Lose while it is buried and the winner breaks in: it returns unchanged and they take its price in gold.
- **Code:** Reuses stars, the bench and Pandora's timed opening. New: the tomb slot, one at a time, three stars at most. The champion can't be buried.
- **Hook:** "Sealed for eternity. Eternity is two rounds."
- **Basis:** The [Abbott Papyrus](https://en.wikipedia.org/wiki/Abbott_Papyrus) records tomb inspections under Ramesses IX, and [Papyrus Leopold II](https://en.wikipedia.org/wiki/Papyrus_Leopold_II) the robbers' confessions.

### Finale. The Horizon (Giza)
- **Rule:** Beat the last rival and the centre line moves one row into their ground.
- **What changes:** Five acts bring back fields, mat, pool, walls and tomb, simplified, and each stays. Win ground in the last duel and you place on five rows, they on three.
- **Contest:** The last rival starts with the fields you lost, the creature you sold and your buried creature's double. They can push the line back.
- **Code:** Reuses `FINALE`, `finaleRound`, `leftBehind` and the reversed rival. New: a movable line. `HALF` is fixed at four rows across the rules, scout and floor code, so cap it at one row either way.
- **Hook:** "It was never the horizon's to give."
- **Basis:** The Great Pyramid's name was [Akhet-Khufu, "Horizon of Khufu"](https://en.wikipedia.org/wiki/Diary_of_Merer). From the east-southeast the Sphinx's head [stands between two pyramids](https://aeraweb.org/national-park/).

## 3. The arenas

As in `blender/saga-film`: one fixed camera, a clear 7×8 floor, a picture laid over its own depth.

| Arena | Composition | Light | Materials | Hard to do |
| :--- | :--- | :--- | :--- | :--- |
| Black Land | Mud terrace; nilometer stairs left, river and granite boulders behind | Low gold morning | Cracked silt, granite, reeds | Wet-to-dry mud; convincing reeds |
| Salt Road | Salt-block court open to white flats | Hard noon, pale blue shadow | Banded salt, hide, rope | Translucent salt is slow and noisy; a white floor hides pale creatures, so tint it |
| Last Pool | Canyon walls each side, pool at centre, strip of sky | One shaft of sun, red bounce | Layered sandstone, dark water | Natural cliffs look procedural fast; the pool must match the blocked squares |
| House of Stone | Curved wall sweeping behind, conical tower right | Late sun, long shadows | Coursed granite, lichen, dry grass | Thousands of uneven blocks on a curve; trees. Player-laid walls must be live models that match |
| Sealed Door | Desert court, cut doorway, cliff above | Dusk outside, lamplight within | Limestone, plaster, worn paint | Painted walls need real drawing; no invented hieroglyphs |
| Horizon | Sphinx mid-back between two pyramids | Night to sunrise, act by act | Eroded limestone, sand | The Sphinx's face and erosion need sculpting; each light state is another render |

## 4. The cast

`data.js` lists 30 creatures in these four homelands, not 28. This picks 16 from three.

| Creature | Cost | Kind | Body | Why |
| :--- | :-: | :--- | :--- | :--- |
| Mummy | 1 | Deathless | Two-legged | Cheap wall; suits V |
| Ammit | 2 | Deathless | Four-legged | Executes; has art |
| Jackal Warden | 2 | Beast | Two-legged | Tomb guard |
| Sphinx | 3 | Guardian | Four-legged | Still model exists |
| Bennu | 3 | Deathless | Winged | Healer; sunrise |
| Giant Scarab | 4 | Guardian | Six legs; hard | Protects the line |
| Crocodile of Sobek | 5 | Beast | Four-legged | Rules the pool |
| Apep | 9, dragon | Serpent | Serpent | Already animated |
| Anansi | 1 | Trickster | Eight legs; hardest | The bargainer |
| Ìjàpá | 1 | Guardian | Two-legged | Cheap shell |
| Ninki Nanka | 3 | Serpent | Serpent | Poison for the pool |
| Sasabonsam | 4 | Deathless | Winged, two-legged | Leaps walls |
| Buffalo of Do | 5 | Beast | Four-legged | Breaks a column |
| Kholumolumo | 2 | Guardian | Four-legged, stubby | Holds a gap |
| Hai-uri | 3 | Trickster | One-legged; odd | Hops walls |
| Grootslang | 5 | Serpent | Serpent | Reuses Apep's motion |

That is eight from the Nile, five from the West and three from the South, with every cost from 1 to 5 filled. There is no Winged bond: Africa's only two Winged creatures are Popobawa and Impundulu. Central and East Africa has none, though III is set there. Arwe, Kishi and Abada could replace the South, but IV would lose its local cast.

**Rule 7 flags**
- **Leave out, clear conflict:** Mami Wata, [worshipped each year at Ouidah](https://www.africanews.com/2022/01/11/beninese-pray-to-voodoo-s-sea-goddess-of-fertility-and-beauty/); Aido-Hwedo, [still revered](https://en.wikipedia.org/wiki/Aido_Wedo); Inkanyamba, whose pool is by local lore [for healers' prayers](https://en.wikipedia.org/wiki/Howick_Falls).
- **Leave out, my judgement:** Popobawa, whose [panics centred on sexual assault](https://en.wikipedia.org/wiki/Popobawa). Mamlambo, Impundulu, Tokoloshe and Adze need someone from those traditions to advise; I didn't settle them.
- **Kept, with care:** Sobek and the Scarab (Khepri) are ancient gods, and [modern Kemetic groups](https://en.wikipedia.org/wiki/Kemetism) worship Egyptian deities. Keep them as animals. Sasabonsam is [feared, not worshipped](https://atlasobscura.com/articles/monster-mythology-sasabonsam), but its stories are still told.
- **Thin sources:** I found no scholarly source for Hai-uri. Grootslang's elephant half is [probably modern](https://en.wikipedia.org/wiki/Grootslang).

## 5. The counsel

Same shape as `SAGA_COUNSEL`. Boon lines are the game's voice, not theirs.

**Ibn Khaldun** (Tunis, 1332–1406), *Group feeling*. [His *Muqaddimah*](https://encyclopedia.com/humanities/encyclopedias-almanacs-transcripts-and-maps/ibn-khaldun-1332-1406) explains how solidarity raises states and how they decay.
- Base: creatures beside an ally gain 4% health and damage.
- Big, two or more Beasts: 12%, but 6% while you lead on health. Dynasties go soft.
- Dispute: he is claimed as historian and sociologist as much as philosopher.

**Anton Wilhelm Amo** (born Axim, now Ghana, c. 1703), *The unfeeling mind*. His [1734 Wittenberg dissertation](https://en.wikipedia.org/wiki/Anton_Wilhelm_Amo) argues that sensation belongs to the body, not the mind.
- Base: stuns on your creatures last 15% less.
- Big, two or more Deathless: stuns last half as long, and your side takes 12% less from powers.
- Dispute: whether he came to Europe enslaved, and how and when he died.

**Hypatia** (Alexandria, died 415), *The straight line*. She [taught mathematics and Neoplatonist philosophy](https://mathshistory.st-andrews.ac.uk/Biographies/Hypatia/).
- Base: three creatures in a straight line gain 5% damage.
- Big, three or more from the Nile: 15% damage and 15 armour.
- Dispute: her birth date, and how much of her mathematics survives. No philosophical work of hers does, so this is the thinnest match of idea to boon.

**Not used:** Zera Yacob. Critics have long suspected that the missionary Giusto da Urbino [edited or forged the *Hatata*](https://www.repository.cam.ac.uk/items/d5c5469f-1334-4aaa-95cd-c786a5b8cf03). Ptahhotep's *Maxims* are [probably later than Ptahhotep](https://en.wikipedia.org/wiki/The_Maxims_of_Ptahhotep).

None of the three has a head in `art/h` or a figure. I didn't check whether life portraits exist.

## 6. Build order

Each step can be played: `regionPool` already fills a short region with visitors.

1. **Fields** in the present Sundering arena, with visiting creatures.
2. **The road in.** Add encounters 7 to 12 to `saga-progress.js`; `arriving(7)` then looks up the first finale's champion. Replace the fixed `'mideast'` in the Saga start, and add African nemeses and entry conditions.
3. **Counsel**, with placeholder heads.
4. **The pool**, which brings blocked squares.
5. **The mat**, then **the tomb**.
6. **Walls**, after pathfinding passes simulated fights.
7. **Art alongside:** Sphinx rig, then Mummy and Jackal on one two-legged skeleton, then four-legged, serpents, wings; Scarab, Hai-uri and Anansi last. One arena per finished rule.
8. **The finale**, one act at a time, the moving line last.

Extend `tools/playtest-saga.mjs` to cover each rule as it lands.

## 7. Questions for the owner

1. Is Africa the second region?
2. Are ancient Egyptian gods acceptable under rule 7, given modern worshippers?
3. Should creatures from living traditions be removed from the whole game, or only from Saga?
4. Three homelands at 16 creatures, or all four and a longer art job?
