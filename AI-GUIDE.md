# Agora: guide for ChatGPT, Gemini and Grok

Agora is a phone game published from `main` at https://woeman.github.io/Agora/. It has two parts:

- **Agora: Sixty Minds**, the main game: a tactical auto-battler of philosophers who argue a motion on a 7×8 floor,
  in painted arenas such as the Citadel of Leviathan or the Garden of Epicurus.
- **The Bestiary** (`bestiary/`): the same shop, bench and floor with 105 creatures from folk tales and old myths,
  in regions (Europe and the North, Africa, the Middle East, Asia, the Americas, Fusion).

**The default contribution is pictures, models, music and words. The game picks them up by itself.**
Asset batches go in the drop-in folders below. Implementation work that Will explicitly requests uses the
scoped exception process in section 1.1. A GitHub check tests each asset and reports which implementation
files use an exception. After an approved merge, GitHub converts pictures to the game's own size and format
and publishes the game a few minutes later.

- This guide: https://raw.githubusercontent.com/woeman/Agora/main/AI-GUIDE.md
- What is missing right now, by exact name: https://raw.githubusercontent.com/woeman/Agora/main/dropins/WANTED.md
- The creatures (id, name, region, myth, and a `look` line describing each one):
  https://raw.githubusercontent.com/woeman/Agora/main/bestiary/js/data.js
- The Bestiary's existing tips and announcer lines, to match their style:
  https://raw.githubusercontent.com/woeman/Agora/main/bestiary/js/lines.js
- The art direction and per-arena briefs for the main game:
  https://raw.githubusercontent.com/woeman/Agora/main/docs/ART_ASSET_BRIEF.md
- Meshy prompts for the 3D creatures: https://raw.githubusercontent.com/woeman/Agora/main/bestiary/docs/MESHY_PROMPTS.md

---

## Push your work, and never merge without Will's word

These apply every time, whether or not the prompt repeats them.

1. **Use your own branch, never `main`**, for example `grok/<short-name>` or `gemini/<short-name>`.
2. **Commit and push that branch to GitHub at every checkpoint**, and always before you stop or ask Will a question. Work that is only on the computer can't be checked.
3. **Confirm the push landed:** run `git ls-remote origin <your-branch>` and check that it shows the same commit as `git rev-parse HEAD`.
4. **Then tell Will** the branch name, what changed and what is left to do.
5. **Never merge into `main`, push to `main` or publish without Will's word.** If his prompt already gives it for a named branch, that counts, for that branch only.
6. **Never force-push**, and leave every other branch alone.
7. **If a push fails**, show Will the exact error. Don't say it is done.

## 1. The rules

1. **For ordinary asset batches, save only into the drop-in folders** in the table below. Do not change code (`js/`, `bestiary/js/`, `css/`,
   `index.html`, `sw.js`), data, other art folders, `assets/manifest.json`, `dropins/slots.json`,
   `dropins/manifest.json`, `dropins/WANTED.md`, `tools/`, `docs/` or `.github/`. The check fails a branch from
   `chatgpt/`, `grok/` or `gemini/` that touches anything else unless its exact branch and files are listed
   in a scoped implementation exception requested by Will (section 1.1).
2. **Names**: lowercase letters, numbers and hyphens, plus the file type.
   - Creature pictures and models use the creature id from WANTED.md, for example `incoming/creature-art/medusa.png`
     or `bestiary/models/medusa.glb`.
   - Arena models use the region id, for example `bestiary/models/arena/africa.glb`.
   - Arena layers use `<arena>-mid` or `<arena>-near`, for example `incoming/arena-layer/garden-mid.png`.
   - Music and text files can have any name that says what they are and isn't already taken, for example
     `bestiary/music/dropins/africa/savanna-dusk.mp3` or `bestiary/text/tips/tips-2026-12-14.json`.
   - If a pull request for the same names is still open, pick other names.
3. **Branch**: create a new branch from `main` named for you and the batch:
   `chatgpt/<what>-<yyyy-mm-dd>`, `grok/<what>-<yyyy-mm-dd>` or `gemini/<what>-<yyyy-mm-dd>`,
   for example `chatgpt/creature-art-2026-12-14`. One batch per branch.
4. **Pull request**: open one pull request from your branch into `main`, titled for the batch
   ("Bestiary: 12 creature pictures"). List the files in its description. Will merges, or explicitly approves
   an assistant merging and publishing that pull request.
5. **Check it**: after saving, open each file on the branch and make sure it isn't empty. If the "Drop-ins"
   check fails, it leaves a comment on the pull request saying what to fix. Fix it on the same branch.
6. **Can't save to GitHub?** Give Will the files as downloads with the exact names, or a zip, or (for text) each
   file in its own code block with its path above it. He can upload them on github.com (Add file, Upload files)
   into the same folder on a new branch.
7. **The world**, for every picture and every word:
   - The Bestiary is folk tales, tricksters and old monsters. Beings that are still worshipped today, or that a
     community has asked outsiders not to use, are left out on purpose. Don't add new creatures; draw and write
     about the ones in `data.js`.
   - Draw each creature from its own tradition, using its `look` line in `data.js`. No modern clothes or objects.
   - The main game looks like an old-master oil painting with gold manuscript ornament: one warm light, a cool
     rim light, deep shadow.
   - No words, letters, signatures or watermarks inside pictures. No real logos. No real people's likenesses.
   - Never write new quotations for real philosophers or put invented words in their mouths.
   - Original work only. Don't copy another game's characters or art.

### 1.1 Implementation work requested by Will

When Will explicitly requests code or UI work, record its scope in `implementationExceptions` in
`dropins/slots.json`: one exact branch name, its pull request, who requested it, the reason, and an exact
list of files. Do not use global folder permissions, wildcard paths or a different branch prefix to avoid
the check. Changes to that scope are part of the pull request for Will to review.

The exception applies only to the check for files outside the drop-in folders. It does not skip asset
format, size, schema, naming, protected-file or application verification rules. The Drop-ins report lists
each file that used the exception. Passing this check does not itself approve a merge or publication.
Use a new branch for the next batch; do not reuse an exception branch after its pull request is merged.

**PR #156 — mobile Sapphire UI.** Will requested the mobile layout, planning camera, buttons and shop art,
then asked on 2026-12-15 to resolve the Drop-ins rejection and prepare the change for his approval. The
entry for `chatgpt/mobile-sapphire-2026-12-14` covers that implementation and the policy, guide and regression
tests needed to resolve this check. Final approval to merge and publish remains a separate step.

**PR #160 — Sapphire Night arena, 2026-12-15.** Will requested construction of one living, three-dimensional
fantasy arena. The entry for `chatgpt/sapphire-arena-2026-12-15` covers that environment, its material,
game integration, explorable preview, documentation and verification. It does not authorize unrelated
changes or additional arenas. The completed pull request is prepared for review before publication.

**PR #162 — Sapphire depth, cameras and regalia, 2026-12-15.** Will requested a more complex
water landscape and backdrop for alternate camera angles, refined two-star podiums, animated three-star
podium effects, and more pronounced dark fantasy buttons. The exact scope for
`chatgpt/sapphire-depth-camera-2026-12-15` covers those changes and their documentation and checks.
This is a new review batch; publication follows approval of its completed pull request.
Will expanded the same open review on 2026-12-15 with a detailed art pass: original jewelled button
and shop frames, dedicated palace materials, matching interface panels, carved celestial architecture,
and refined water and podium effects. Its exact file list includes those assets and implementation.
The revision also incorporates the already approved Girtablilu solar work from main.

## 2. Where everything goes

| What | Save to | Format and size | Who |
|---|---|---|---|
| Bestiary creature pictures | `incoming/creature-art/<creature-id>.png` | PNG with a transparent background, square, 1024×1024 is ideal (384×384 at least) | ChatGPT, Gemini |
| Bestiary 3D creatures | `bestiary/models/<creature-id>.glb` | GLB from Meshy, under 6 MB | Will (Meshy) |
| Bestiary arena scenes | `bestiary/models/arena/<region>.glb` | GLB from Meshy, under 10 MB. Regions: `europe`, `africa`, `mideast`, `asia`, `americas`, `fusion` | Will (Meshy) |
| Bestiary music | `bestiary/music/dropins/<region>/<name>.mp3` | MP3, 2 to 4 minutes, under 6 MB | Gemini (Will uploads it) |
| Bestiary tips | `bestiary/text/tips/<name>.json` | JSON, rules below | Grok |
| Bestiary announcer lines | `bestiary/text/announcer/<name>.json` | JSON, rules below | Grok |
| Main-game arena layers | `incoming/arena-layer/<arena>-mid.png` or `-near.png` | PNG with a transparent background, 2560×1440 landscape | ChatGPT, Gemini |

Pictures in `incoming/` are converted after the merge (creature pictures to 384×384 WebP in `bestiary/art/`,
arena layers to WebP in `assets/arenas/<arena>/`) and the original is removed. PNG, JPEG and WebP are all accepted.

### Creature pictures: `incoming/creature-art/<creature-id>.png`

- Only ids listed under "Bestiary creature pictures" in WANTED.md. The cards already have pictures for the rest.
- The creature alone, whole, centred, filling most of the square, standing or rearing, facing the viewer at a
  slight angle. Transparent background: no ground, shadow, frame or scenery.
- Match the creatures already in the game: painted, rich colour, strong silhouette, the head in the top half
  (the card crops to the top).

### Arena scenes and creature models (Meshy)

Meshy is Will's to run (it costs credits). Use the prompts in `bestiary/docs/MESHY_PROMPTS.md`, export **GLB**,
and save it under the exact name. A model with one idle or walk animation will play it; a still model is fine.
An arena model is placed round the floor of that region's games and must leave the 7×8 floor clear.

### Music: `bestiary/music/dropins/<region>/<name>.mp3`

The sub-folder picks the region whose games play it: `europe`, `africa`, `mideast`, `asia`, `americas` or
`fusion`. Instrumental, about 2 to 4 minutes, calm enough to think over, loops cleanly. A track in the wrong
folder, or in no sub-folder, fails the check.

### Tips: `bestiary/text/tips/<name>.json`

One JSON array of 1 to 60 tips. Each tip is `{"kind": ..., "text": ...}` and nothing else:

- `kind`: `strategy` (how to play), `myth` (a true fact from the old stories) or `joke` (dry, in the voice of an
  old scholar).
- `text`: 20 to 140 characters, one sentence.

```json
[
  {"kind": "strategy", "text": "Two Serpents on the floor are worth more than one strong creature on the bench."},
  {"kind": "myth", "text": "The Bennu of Heliopolis was said to rise with the sun over the first mound of earth."},
  {"kind": "joke", "text": "My notes say the hydra never once agreed with itself."}
]
```

Strategy tips may only talk about what the Bestiary has: gold, interest, the shop, the bench, the 7×8 floor,
stars (three copies make ★★), realms, kinds (Beast, Serpent, Winged, Guardian, Trickster, Deathless), items,
dragons, the carousel and rounds. Myth tips must be true to the tradition and name it.

### Announcer lines: `bestiary/text/announcer/<name>.json`

One JSON object. Each key is a moment, and its value is a list of 1 to 20 lines, each 15 to 90 characters:

| Key | When it is shown |
|---|---|
| `start` | A game begins |
| `carousel` | The carousel round, where each player picks one creature to keep |
| `stage` | A new stage of rounds begins |
| `close` | A round ends and everyone is still in |
| `out` | A player has just been knocked out |
| `final` | Only two players remain |

```json
{
  "start": ["The lamps are lit. The old stories wake and walk again."],
  "out": ["One keeper falls. The tale goes on without them."]
}
```

Short, grave, a little grand, about the old stories. No names of players or creatures.

### Arena layers for the main game: `incoming/arena-layer/<arena>-<mid|near>.png`

The main game paints each arena in three depths around the floor. The far layers exist; the **mid** and **near**
layers are wanted. Arena ids and their briefs are in `docs/ART_ASSET_BRIEF.md`, section 3:
`citadel`, `cathedral`, `exchange`, `labyrinth`, `academy`, `garden`, `oblivion`, `orrery`, `wilds`, `forge`,
`tribunal`, `mirrors`, `wheel`.

- **2560×1440 landscape, transparent background.** The game lays it over the far layer.
- **Leave the middle empty and transparent**: from 21% to 78% across and from 17% to 92% down is the floor and
  the bench. Nothing may be painted there.
- **mid**: architecture in the two side wedges (the outer fifth on each side, widening towards the bottom) and a
  low band across the top. Walls, pillars, gates, banners.
- **near**: foreground framing in the corners only, for example hanging chains or drapery. Small; leave the rest
  transparent.
- No lightning, light shafts or glows painted in: the game adds those. Never use bright blue (`#4fc3ff`) or bright
  red (`#ff4d5e`) as the main colour; those are the two teams.

## 3. What happens next

1. The "Drop-ins" check runs on your pull request. Green means the files are right.
2. Will merges or approves publication. GitHub converts the pictures, updates `dropins/WANTED.md` and `dropins/manifest.json`, and
   publishes. New music, tips and announcer lines are used from the next game; pictures and models show at once.
3. Read WANTED.md again for the next batch.

## 4. Ready-made prompts (for Will to paste)

Each prompt says exactly where to save. Change the date in branch names.

### ChatGPT: the missing creature pictures

> Read https://raw.githubusercontent.com/woeman/Agora/main/AI-GUIDE.md and follow it exactly. Then read
> https://raw.githubusercontent.com/woeman/Agora/main/dropins/WANTED.md and
> https://raw.githubusercontent.com/woeman/Agora/main/bestiary/js/data.js. Paint the first 10 creatures listed under
> "Bestiary creature pictures", one picture each, from that creature's `look` and `myth` lines in data.js: the
> creature alone, whole, painted, square, transparent background, no text. Save each as
> `incoming/creature-art/<creature-id>.png` in the woeman/Agora repo on a new branch
> `chatgpt/creature-art-2026-12-14`, then open one pull request into `main` titled "Bestiary: 10 creature
> pictures" listing the files. If you can't save to GitHub, give me a zip with those exact file names.

Run it again for the next 10 until WANTED.md has none left.

### ChatGPT: arena layers

> Read https://raw.githubusercontent.com/woeman/Agora/main/AI-GUIDE.md and follow it exactly, above all the arena
> layer rules in section 2. Read the brief for the Garden of Epicurus (`garden`) in
> https://raw.githubusercontent.com/woeman/Agora/main/docs/ART_ASSET_BRIEF.md. Paint `garden-mid` and `garden-near`:
> 2560×1440, transparent background, old-master oil style, nothing in the middle of the picture. Save them as
> `incoming/arena-layer/garden-mid.png` and `incoming/arena-layer/garden-near.png` in the woeman/Agora repo on a new
> branch `chatgpt/arena-garden-2026-12-14`, and open one pull request into `main` titled "Arena layers: Garden".

Change `garden` for the next arena.

### Gemini: pictures into Drive

Gemini can't save pictures to GitHub or straight to Drive, so it puts them in a Google Doc:

> Paint these Bestiary creatures for a mobile game, one picture each: [paste 6 names and their `look` lines from
> WANTED.md and data.js]. Each is the creature alone, whole, painted, square, on a plain white background, with
> no text. Put all the pictures in one new Google Doc called "Agora creature art 1", one picture per page, each
> with a small label line giving the creature id exactly as I wrote it. Save the Doc in my Google Drive folder
> "Agora drop-ins".

Will (or Claude) then downloads each picture, names it `<creature-id>.png` and uploads it to
`incoming/creature-art/` on a `gemini/creature-art-<date>` branch. Pictures with a white background need the
background cut out first.

### Gemini: one song (one per prompt)

Gemini makes one song per prompt, and turns down prompts that mention war, battle or mourning. Describe the
place and the instruments instead.

> Make one calm instrumental track, about 3 minutes, that loops cleanly, for the West African region of a board
> game of old folk tales: kora, balafon, soft talking drum and shaker, the savanna at dusk, warm and unhurried.
> No vocals. Save the MP3 to my Google Drive folder "Agora drop-ins".

Will uploads it to `bestiary/music/dropins/africa/<name>.mp3` on a `gemini/music-<date>` branch. Other regions,
one prompt each: `europe` (lyre, frame drum, northern fjords), `mideast` (oud, ney, ancient Mesopotamia by the
river), `asia` (guzheng, shakuhachi, temple garden in autumn rain), `americas` (wooden flutes, rattles, high
mountain valleys).

### Grok: tips and announcer lines (a set of four)

Paste these four into Grok one after another. Each saves to its own file on the same branch.

> **1.** Read https://raw.githubusercontent.com/woeman/Agora/main/AI-GUIDE.md and the existing TIPS in
> https://raw.githubusercontent.com/woeman/Agora/main/bestiary/js/lines.js. Write 20 new `strategy` tips that
> follow the guide's tip rules and don't repeat existing ones. Save them as
> `bestiary/text/tips/strategy-2026-12-14.json` in the woeman/Agora repo on a new branch `grok/bestiary-words-2026-12-14`.

> **2.** Same guide and file. Write 20 new `myth` tips, each a true fact from the tradition of a creature in
> https://raw.githubusercontent.com/woeman/Agora/main/bestiary/js/data.js, naming the tradition. Save them as
> `bestiary/text/tips/myth-2026-12-14.json` on the branch `grok/bestiary-words-2026-12-14`.

> **3.** Same guide. Write 20 new `joke` tips in the voice of a dry old scholar of monsters. Save them as
> `bestiary/text/tips/joke-2026-12-14.json` on the branch `grok/bestiary-words-2026-12-14`.

> **4.** Same guide, announcer rules. Write 8 new lines for each of `start`, `carousel`, `stage`, `close`, `out`
> and `final`, different from the ANNOUNCER lines in lines.js. Save them as
> `bestiary/text/announcer/lines-2026-12-14.json` on the branch `grok/bestiary-words-2026-12-14`, then open one
> pull request into `main` titled "Bestiary: tips and announcer lines" listing all four files.

### Auditing (any AI)

> Read https://raw.githubusercontent.com/woeman/Agora/main/AI-GUIDE.md. Then look at the open pull requests on
> woeman/Agora from `chatgpt/`, `grok/` and `gemini/` branches. For each, say whether the "Drop-ins" check passed,
> and list any file that breaks the guide's rules (wrong folder or name, text in a picture, something painted in
> the middle of an arena layer, a myth tip that isn't true to its tradition). Don't change or merge anything.
> Give me the list.

## 5. For code contributors

- The folders, sizes and rules live in `dropins/slots.json`; `tools/dropins.mjs` checks (`check`), converts and
  rebuilds (`build`), and lists what is missing (`wanted`). The workflow `.github/workflows/dropins.yml` runs it on
  pull requests, on pushes to AI branches and after merges to main, then starts `pages.yml` to publish.
- The game reads drop-ins through `dropins/dropins.js` (`window.DROPINS`): `bestiary/js/music.js` adds songs per
  region, `bestiary/js/lines.js` adds tips and announcer lines. Creature art, creature models and arena models
  need no code: the game already loads `bestiary/art/<id>.webp`, `bestiary/models/<id>.glb` and
  `bestiary/models/arena/<region>.glb` by name. Arena layers land in `assets/arenas/<arena>/` and
  `tools/gen-manifest.js` (run after a conversion) marks them present in `assets/manifest.json`.
- Creature ids come from `CREATURES` in `bestiary/js/data.js`; a new creature shows up in WANTED.md by itself.
- To add a kind of drop-in, add a slot to `slots.json`, give its folder a README, run
  `node tools/dropins.mjs build`, and add the slot to this guide.
