# Licensing and provenance

## Code

Phase I adds no third-party code libraries. There are no npm runtime dependencies. The browser parity tool uses Playwright, which is Apache-2.0, only as a development tool. Three.js is not used.

## Fonts

Cinzel and Cormorant Garamond are bundled in `fonts/` (latin and latin-ext subsets, from Google Fonts) so the game works offline. Both are under the SIL Open Font License 1.1; the licence texts with their copyright lines are `fonts/OFL-Cinzel.txt` and `fonts/OFL-CormorantGaramond.txt`, and ship with every build.

## Audio

`audio/*.json` holds base64 instrument samples in General MIDI soundfont format, carried over from the original game. **Their source is not recorded in the original project. The owner should confirm it before any public release.**

### Recorded score and effects (`audio/music`, `audio/sfx`)

**Music (`audio/music/title, shop, battle, final, victory`)** was generated with **Suno** on Will's paid Pro plan, 29 Nov 2026, and cut into loops by `tools/audio/loop.py`. Under Suno's terms, songs made while subscribed to a paid plan are owned by the creator and may be used commercially, including in games and apps, with no attribution required. This continues after the subscription ends for songs made during it. Suno makes no promise that AI output can be registered for copyright. Check Suno's current Terms of Service before a store release. Credit line, if wanted: "Music created with Suno". The Suno song ids are listed in `tools/audio/loop.py`.

**The defeat sting and the effects** were composed for the game and rendered offline by `tools/audio/` (MIDI written in Python, rendered with FluidSynth). The instrument samples come from the **MuseScore General SoundFont** (MIT, with parts CC0 and public domain: VSCO 2.1.1 strings, VCSL cymbals and the MuseScore Drumline, all CC0; Fluid R3 Mono, MIT). The impacts, whooshes, clicks and coins are synthesised in `tools/audio/sfx.py`. No samples are distributed with the game beyond these rendered mp3 files, and the MIT terms ask only that the copyright notice travel with the soundfont itself, which the game does not ship. Credit line, if wanted: "Orchestral samples: MuseScore General SoundFont (S. Christian Collins), VSCO Community Edition (Versilian Studios)".

The file format and instrument names match the widely used `midi-js-soundfonts` builds, for example FluidR3_GM. FluidR3_GM is under the MIT licence, and the MusyngKite builds are under CC BY-SA 3.0. If one of these is the source, record which one here and add its attribution. The procedural score and the effects are synthesised in code.

## Art

`art/p`, `art/s`, `art/h` and `art/f` are from the original game and are unchanged. **Their provenance is not recorded in the project. The owner should confirm it, and any licence terms, before public release.**

Everything that is new in Phase I is drawn procedurally in code:

- the arenas
- the stage sigils and halos
- the banners
- the colossus

New painted art must follow `docs/ART_ASSET_BRIEF.md` and be logged here with its author, source and licence.

## Text

The game's text uses three categories of material, and keeps them apart:

- **Positions on motions** (`MOTIONS[].st`): paraphrases of each thinker's documented views, written for the game. They are not quotations.
- **Epithets** (`js/content/stages.js`): original titles written for the game.
- **Entanglement notes** (`js/content/entanglements.js`): factual and dated. Each relationship is marked historical, retrospective or legendary.
- **Rival exchanges**: invented dialogue. The game labels them on screen as "Invented exchange, written for this game", and they are never presented as things the thinkers said.
