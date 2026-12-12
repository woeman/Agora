# AGORA: Sixty Minds — The War of Ideas

A tactical auto-battler of philosophers. You recruit thinkers, place them on a 7×8 floor (four rows a side) and argue a motion, Aye or Nay, against a rival school. This repository holds the Phase I vertical slice of "a playable mythology of human thought".

## Launch

**On a phone:** open **https://woeman.github.io/Agora/** in Safari, then tap Share and Add to Home Screen. It plays offline and updates itself when a new build is published. See [docs/MOBILE_APP.md](docs/MOBILE_APP.md).

**Easiest:** double-click `AGORA_Sixty_Minds.html`. It is one self-contained file (about 25 MB) with every script, image and sound embedded, and it needs no server. Build it from this source with `node tools/build-single.js`.

**From source (for development):**

The game is static files with no build step. Browsers block `fetch()` from `file://`, so serve the folder locally:

```bash
cd game
python3 -m http.server 8123
# open http://localhost:8123/
```

Any static server works, for example `npx serve .` or `php -S localhost:8123`. Opening `index.html` directly mostly works, but the asset manifest and the audio samples will not load.

**Requirements**

- A current browser: Chrome, Edge, Firefox or Safari 16+, on desktop, phone or tablet.
- WebGL is optional. Without it, the figurines fall back to painted tokens.
- Fonts are bundled in `fonts/` (SIL Open Font License), so it looks the same offline.

## Controls

| Key | Action |
|---|---|
| 1–5 | Buy from the crowd |
| D / R | New crowd (2 obols) |
| F / Enter | Begin the debate |
| A / N | Argue Aye / No |
| E | Sell selected |
| **I** | Open the **Folio** for the hovered or selected champion |
| Esc | Close the Folio, Codex or banner |
| ☰ → Settings | Quality, motion, cinematics, volumes, save export and import |

## Tools (Node 18+, no dependencies)

```bash
node tools/test.js                    # 32 checks: content, art, manifest, entanglements, determinism, fuzz, saves, stages, page wiring
node tools/balance.js --battles 3000  # seeded balance report → docs/balance/latest.md
node tools/gen-manifest.js            # rebuild assets/manifest.json after adding art
node tools/build-single.js            # bundle everything into ../AGORA_Sixty_Minds.html (works from file://)
# browser/headless parity (needs the server running and Playwright installed):
NODE_PATH=$(npm root -g) node tools/browser-parity.js
```

## Documents

| File | What it is |
|---|---|
| [docs/PHASE1_REPORT.md](docs/PHASE1_REPORT.md) | What was built, what was verified and how, known bugs and limitations |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Audit of the original and the architecture now |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phases I–VI and the recommended next milestone |
| [docs/ART_ASSET_BRIEF.md](docs/ART_ASSET_BRIEF.md) | Specification for every planned piece of art |
| [AI-GUIDE.md](AI-GUIDE.md) | How ChatGPT, Gemini and Grok add pictures, models, music and words without code changes (drop-in folders, checked by the Drop-ins workflow) |
| [dropins/WANTED.md](dropins/WANTED.md) | What is still missing, by exact file name, rebuilt after every merge |
| [assets/manifest.json](assets/manifest.json) | Machine-readable asset list (present and planned) |
| [docs/DEVLOG.md](docs/DEVLOG.md) | Development log, for resuming work |
| [docs/balance/](docs/balance/) | Balance baseline and latest reports |
| [LICENSING.md](LICENSING.md) | Third-party code, fonts, audio and art provenance |

The untouched original is kept beside this folder in `../original/`. Git commit `506ecc2` is the same original as a checkpoint.
