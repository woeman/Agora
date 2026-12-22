# Saga Mode docs status

**Date:** 2026-12-20  
**Source:** Leo’s Saga Mode Design Document (creative session, 2026-12-20)  
**Repo:** `woeman/agora`  
**This folder:** `bestiary/modes/docs/`

Documentation only. No game code and no images were added in this pass.

`bestiary/modes/docs/` now holds the full Saga Mode design document (`saga-design.md`), the Claude and ChatGPT work prompts, the spoken ChatGPT handoff script (`chatgpt-handoff-spoken.md`), and this status note.

---

## Drafted

| File | Audience | Scope |
|---|---|---|
| [`saga-design.md`](saga-design.md) | All collaborators | Full Saga Mode design document from Leo: Core Question, six-region spine, Middle East / Water encounters, carried champion, element system, memory layer, symbolism, opening cinematic, onboarding, and open questions. |
| [`claude-saga-prompt.md`](claude-saga-prompt.md) | Claude (mechanism) | Narrative frame; Quick Play counsel swap to Ibn Sina / Al-Farabi / Al-Ghazali; flooded tile, rising tide, rain-surfaced wilds; SEA tide-high bonus for Marid and Bahamut (Kraken excluded); shrine-at-night entry with three lamps; explicit hold on memory layer, carried champion, and the Confluence; fillable critique. |
| [`chatgpt-saga-prompt.md`](chatgpt-saga-prompt.md) | ChatGPT (2D then 3D) | Same narrative frame and water recurrence; opening cinematic beat sheet; 2D asks for the three lamps, the Drowned Shrine waterlines, and the Ishtar Gate; 2D-before-3D rule; continuity with existing ChatGPT Agora art; fillable critique. |
| [`chatgpt-handoff-spoken.md`](chatgpt-handoff-spoken.md) | ChatGPT (spoken handoff) | Plain spoken brief pointing ChatGPT at the docs folder, the ChatGPT saga prompt, portrait heads for Al-Farabi and Al-Ghazali, four codebase corrections, and the four-part critique. |

---

## Codebase verification (2026-12-20)

Briefing shorthand `bestiary/modes/layers.js` and `bestiary/modes/rules.js` does not match the tree. Live paths:

| Checked | Finding |
|---|---|
| `bestiary/modes/js/agora/rules.js` | Quick play starting pool is **32**: `setup.quick ? 32`. The file never says “Conviction”. Modes UI labels the value **health**. Main philosopher game uses **Conviction** for hit points. |
| `bestiary/js/lobby.js` | `START_HP = 100`, `PLAYERS = 8`, `STAGE_DMG = [0, 0, 2, 5, 8, 10, 12, 17]`. |
| `bestiary/modes/js/agora/layers.js` | `COUNSEL` (17 philosophers), `COUNSEL_ROUNDS = ['2-1','3-2','4-2']`, `kindCount`, `SEA`, `FIRE`, wonder `ishtargate`, blessings `marduk` / `ishtar`, relic `tablet`, statesman `hammurabi`. |
| Quick Play boot | `view.js`: `mode=prototype` → scholarly, mideast, `quick`, `prototypeGame`. Title link: `agora.html?mode=prototype&arena=sapphire-nocturne`. |
| Generic philosophers | No dedicated trio. Each counsel pick offers **three** names from the generic `COUNSEL` pool. Default live play (`fullRoster` false) keeps only rigged ids: Aristotle, Confucius, Descartes, Diogenes, Hobbes, Nietzsche, Plato, Socrates. `prototypeGame` offers counsel at round 1, 3-2, 4-2. |
| Fit helpers | Marcus: guardians ≥ 2. Socrates: tricksters ≥ 2. Epictetus: deathless ≥ 2. |
| SEA | Live set is 14 ids, including `kraken`, `marid`, `bahamut`, and also `tiamat`. Current SEA effect is Terrestrial fish HP only. Kraken is Norse (Europe shop). Marid and Bahamut are Arabia. Live kinds: Kraken `serpent`, Marid `trickster`, Bahamut `guardian`. |
| FIRE | Live set includes Hydra, Ifrit, Tiamat. Used today as Heraclitus’s fit. |
| Kinds | `guardian`, `trickster`, `deathless`, `serpent`, `winged`, `beast` in `bestiary/js/data.js`. Each creature keeps one kind after load. |
| Entry screen | `index.html`: Saga (password), The Shallows (Quick Play), 3D Bestiary. The Sundering, Learn to play and the old More modes have no title link but still open by address. Old layer-setup screen is gone. |
| Sundering | `bestiary/js/sundering/*`, `sundering-state.js` (`gate` / `shrine`), `bestiary/art/sundering-gate.jpg`, tide swell in `shrine.js`. |
| Middle East roster | 24 creatures in data (8+8+8), including dragons Tiamat, Zahhak, Falak. Design doc’s “thirty” does not match. |
| Art / 3D | Card art `bestiary/art/<id>.webp` (ChatGPT, per `bestiary/README.md`); paintings `bestiary/art/paintings/`; models `bestiary/models/<id>.glb`; ranks `bestiary/ranks/nocturne/`; philosopher heads `art/h/`; Avicenna head exists; Al-Farabi and Al-Ghazali heads do not. |
| Ibn Sina overlap | Main game champion id `avicenna`, head `art/h/avicenna.webp`. |

---

## Feedback pending

### From Claude (`claude-saga-prompt.md` critique)

1. Does the narrative direction make sense?
2. Are the visual/mechanism asks feasible with current assets and tech?
3. What would you change about the cinematography or expression of the ideas?
4. What risks do you see in the player experience?

### From ChatGPT (`chatgpt-saga-prompt.md` critique)

Same four questions, answered against the art asks and the 2D-to-3D rule.

### Open questions from Leo’s design document

- Verify 32 Conviction in `rules.js`. **Checked:** quick-play start is 32 health; the identifier is not named Conviction in modes rules.
- Which five of thirty Middle East creatures anchor each wild pool. **Checked:** catalogue count is 24, not 30.
- Americas mechanic: invert a known system or add new?
- Fusion love-and-strife: literal or metaphorical?

### Extra verification flags for the reviewers

- Quick Play `prototypeGame` counsel rounds vs Leo’s 2-1 / 3-2 / 4-2.
- `RIGGED` filter would hide new philosophers until rigs or an exception exist.
- Kraken removed from the Saga SEA set (2026-12-20); the pair is Marid and Bahamut. No SEA creature fits Al-Ghazali’s deathless condition.
- SEA live set is wider than Leo’s pair.
