# Development log

Read this first when you resume. The newest entry is at the top.

## Where things are

- **Working copy:** `/mnt/project-files/agora/game`, a git repo. The untouched original is in `/mnt/project-files/agora/original`, and commit `506ecc2` is the same original as a checkpoint.
- **Serve it:** `cd game && python3 -m http.server 8123`.
- **Check everything:** run `node tools/test.js`, which should report 35 passed.
- **Balance:** `node tools/balance.js --battles 3000 --seed 7 --out docs/balance`.
- **Parity:** with the server running, `NODE_PATH=$(npm root -g) node tools/browser-parity.js`. Expect 12/12.
- **After adding art:** run `node tools/gen-manifest.js`.
- **Single-file build:** `node tools/build-single.js` writes `../AGORA_Sixty_Minds.html`, about 25 MB, and it runs from file://. Images go through `assetURL()` in util.js, and JSON goes through a `fetch` shim. Rebuild it after every change.
- **Installable web app:** `node tools/build-web.js www` writes the PWA (game files, `sw.js`, `version.json`). Pushing `main` to GitHub publishes it via `.github/workflows/pages.yml`. See `docs/MOBILE_APP.md` for install and update steps.

## Rules that must not break

1. **Simulation and cosmetic randomness stay separate.** Combat code uses `srnd`/`srr`/`spick`/`sshuffle` only. Drawing code uses `rnd`/`rr`/`pick` only. Any `Math.random`, `rnd` or `Date` inside `combat.js` or `abilities.js` breaks the parity test. The exceptions are the `FXDRAW` callbacks, which run at draw time.
2. **Presentation hooks** (`arenaEvent`, `entangleFx`, `speak`, `cutin`, `fx*`) must not change simulation state. In `tools/simcore.js` they are stubbed as no-ops, so a hook that mattered to the result would show up as a parity mismatch.
3. **No invented quotations attributed to real people.** Rival lines are fiction and are labelled so on screen. Epithets are titles. Entanglement notes are factual and dated.
4. **No filename is assumed to exist.** Art goes through `assets/manifest.json` and `assetImg()`, which returns `null` when a file is missing.
5. **Stages are presentation only.** Power comes from `STARMUL` and `ABMUL` in `data.js`.

## 2026-11-29 (night) — Daily Dialectic, Honorary Degrees, barks

- **Daily Dialectic** (`js/daily.js`, form `daily` in `FORMS`): five motions, 12 reputation, the same for everyone on a given local date. The seed is `hashStr('agora-daily:' + YYYY-MM-DD)`, which fixes the motion order and the rivals. The crowd draws from `dailyRng()` (seeded by round and roll count) rather than `rnd`. One twist a day from `DAILY_TWISTS`, applied in `startBattle` via `dailyApply` (`B.twist`), except Grant Season, which adds +2 obols in `startRound`. The final screen shows a Wordle-style share block (🟩🟥 grid, verdict, twist, MVP), and the best result per day is kept in `store('daily')`. The title button reads "☀ Daily Dialectic #n". #1 is 30 Nov 2026. `daily.js` is now in the headless `FILES`.
- **Honorary Degrees** (`js/degrees.js`): 21 achievements checked after each debate (`degDebateHTML` on the result screen) and at the close (`degFinalHTML` on the recap), kept in `store('degrees')`. The title has a 🎓 button with the full transcript (`degShow`).
- **Satire layer** (`js/barks.js`): while you shop, a stage-direction line about one of your thinkers appears every 14–26 s. These are narrator jokes, not quotes. There are also tips on the motion banner and a quip on every third new crowd.

## 2026-11-29 — Expansion school XIII: The Spectacle

Seven deceased critics, prophets and products of mass media, per the design doc "The Spectacle" (Will ticked the first option for all four questions, and approved 63 Meshy credits for paintings).

- **Roster** (`js/data.js`): Postman (1, Scholar), Watts (1, Reformer), Barthes (2, Questioner), McLuhan (3, Visionary), Debord (3, Agitator), Rand (4, Bulwark), Baudrillard (5, Visionary). Faction `spectacle`, colour `#b4ff4a`, emblem `screen` (drawn in `render.js`). The only school with seven members and a 2/4/6 ladder.
- **Hype** (`combat.js`, `hypeAdd`/`goViral`): every cast by anyone adds 1 to each Spectacle side's shared counter (cap 10, 15 at tier 2). Spectacle thinkers deal +3% per Hype; at tier 2 the top Spectacle thinker goes viral once at 10 Hype (6 at tier 3) and recasts the last rival move (`B.lastCast`); at tier 3 each Hype is also 2% less damage taken. Seeded and headless-safe. The chip on the trait panel shows 🔥n (`hypePump` in `ui.js`).
- **New mechanics:** `u.mslow` (mana gain ×0.6, Postman), `u.muted` (next cast fizzles, Barthes), `damage(..., {pierce})` (McLuhan ignores armour), `u.scene` (Debord's hits taken add Hype), `u.noAid` (Rand: `heal` and `shieldU` do nothing), doctrine key `hot` (Hot Take, +20% for the first 5s). Baudrillard casts the strongest rival's ability at 85% (guarded against recursion).
- **Content:** doctrines Clickbait, Thought Leadership, Hot Take; alliances Debord–Marx, Watts–Laozi, Barthes–Derrida; rivalries Baudrillard–Plato, Rand–Marx, McLuhan–Wittgenstein. Motion 14 `image` "Is the image more real than the thing?" (rule Hyperreality: everyone starts shielded for 15%), arena reuses the Hall of Mirrors. Stances added to eight older motions, sayings, epithets, takeaways and recap jokes.
- **Art:** splashes from Meshy text-to-image (nano-banana-pro, 9 credits each; script and prompts in `/mnt/project-files/agora/spectacle/paint.py`, raws in `gen/`). Postman's came back as a framed canvas and was cropped; McLuhan's had a painted signature and was cropped. Portraits are crops of the splash, cards from `tools/gen-cards.py`. **No figurine or Meshy 3D model yet**: there is no `art/h` head fit or `.agm`, so they stand on the board as painted tokens (the test exempts them from the head check). A 3D model costs about 65 credits per thinker through `tools/meshy.js`.
- **Balance** (3000 duel battles, seed 7): the school sits at 50.1%; Watts 56%, Barthes 55%, Baudrillard 46%, none flagged. `DUEL_TUNE` holds their tuning. Lobby sim: Spectacle won 5 of 40 lobbies.

## 2026-11-29 (later still) — Quieter music, and birdsong on the title
- Will found the Suno set too cheerful and wants it **epic and glorious**. Epic takes are generated and picked (see /mnt/project-files/agora/music/README.md, "Epic redo"), but downloads are at 0 until the reset (~28 Dec), and Will can't buy more. When they're back: download the 5 picks, cut with `tools/audio/loop.py` (use Suno's audio-analysis downbeats), and test the seams with Suno's listener.
- Meanwhile: `REC_MUSIC_VOL = .55` in js/score.js turns every cue down about 5 dB, and the title is now **ambience made in code** (`tools/audio/ambience.py`): birdsong, breeze, a distant crowd, a fountain, far cicadas and a soft lyre in D Dorian, a seamless 64 s loop. Each layer is set to a target RMS, so the balance is explicit (`TARGET`). Suno's listener rated draft 4: mood 9, pleasant 8.5, seam 9.

## 2026-11-29 (late) — The Suno score, and the title music on Android
- **Title music, the real cause:** on Android Chrome a touch's `pointerdown` is *not* a user activation (activation comes on `pointerup`/`touchend`/`click`). The audio context was created and resumed on `pointerdown`, so it stayed suspended and the title never played. `js/platform.js` now tries to unlock on pointerdown, pointerup, touchend, click and keydown until the context is running, and `unlock()` resumes any non-running state. Playwright's emulated touch grants activation on pointerdown, so it can't reproduce the bug; check on a real phone.
- **Music** is now five Suno tracks (Will's Pro plan, 5 download credits): title (flute waltz with a harp intro), shop, debate, final round and victory (fanfare, then the recap theme loops). Defeat stays the code-rendered sting. Takes were critiqued by Suno's listener before downloading. Cut with `tools/audio/loop.py` (see its header for the exact points): intro, loop, then 0.5 s of the loop's start, all at -14 LUFS. Each seam was rated 9-10/10 by Suno's listener on 22 s excerpts. The source mp3s are in `/mnt/project-files/agora/music/suno/`.
- `js/panflute.js` is gone: the new title has a real flute.
- Licensing: see LICENSING.md (paid-plan Suno songs are owned and commercially usable).

## 2026-11-29 — A new score and new sound effects

Will found the music and effects "a bit lame". Suno's downloads are capped on his plan this month, so the score is composed in code and rendered offline instead (`tools/audio/`, see its header). The live synthesised score in `js/audio.js` stays as the fallback.

- **Cues** (`audio/music`): *Thoughts Taking Wing* (title, replacing the march at Will's request for something light and flighty: a lilting G-major 3/4 with flute, harp ripples and celesta, a piccolo that can't resist a trill, and a bassoon hiccup before the loop; the old march is still in `score.py` as `march`), *The Footnote Bazaar* (shop, sneaky baroque: harpsichord, pizzicato, bassoon and clarinet), *Clash of Minds* (debate, D minor, 3+3+2 ostinato, a quiet tremolo break, and a bassoon and piccolo arguing at each phrase end), *The Final Motion* (the last round: faster, in E minor, with organ and full choir), and victory and defeat stings (the triangle, and the bassoon, get the last word).
- **Effects** (`audio/sfx`): three punch variants (thump, skin slap, crack), three projectile whooshes, which now play when a ranged thinker argues, and three landing thuds, a KO body-drop, a Footnote and three-star combine fanfare, a level-up flourish for Study, a wooden click, coins, a bassoon "no", and brass for the debate start and the side rally. Each plays with a little pitch and level variation.
- **Player** (`js/score.js`): loops are seamless (each file is the loop plus 0.5 s of its own start, looped from the end), the cues crossfade, and only the playing cue and the next one stay decoded (about 30 MB at most on a phone). The other cues are fetched in the background. If any file fails, everything falls back to the live score.
- **QA**: drafts were uploaded to Will's Suno library, and Suno's listening agent critiqued them. That caught the "Expr." presets being silent without CC2, and drove the mix fixes (percussion back, low mids cut, a shared hall).
- **Re-render**: `apt install fluidsynth musescore-general-soundfont-lossless; pip install mido numpy`, then `python3 tools/audio/score.py <out>` and `python3 tools/audio/sfx.py <out>`. Copy `<out>/*.mp3` to `audio/music/` and `<out>/sfx/*.mp3` to `audio/sfx/`.

## 2026-11-29 (night) — The flute is baked into the title waltz
- Will heard no live flute on his Pixel, so the descant is now **mixed into audio/music/title.mp3**. It was rendered from js/panflute.js with an OfflineAudioContext in headless Chromium, then mixed at -5 dB with ffmpeg (amix plus a limiter) and re-encoded at 112 kbps. The 900 Hz band is +3.6 dB louder. `PF_LIVE = false` stops the live copy so it is not doubled.
- To re-bake: render `PF_SCORE` through `pfNote` offline (LS = 0 in the decoded wav), then mix with the decoded original title.
- Any first tap now starts sound, so the title music plays on the title screen. The title shows the build id from version.json (bottom left), so it is easy to see whether an update has arrived.

## 2026-11-29 (evening) — Pan flute, the Most Unbearable Take, breakdancing winners
- **Pan flute (js/panflute.js):** a breathy descant synthesised live over the recorded title waltz. It is scheduled against the recorded loop's clock (`REC.cur.t0/ls/L`, set in score.js), follows the waltz's chords (`PF_PROG`), and rests in bars 24 to 29 while the recorded flute climbs.
- **Most Unbearable Take (js/take.js):** a box under the Waffle log. Each spoken line is credited with the damage its speaker deals in the next 4.5 s, up to their next line. The box changes at most 3 times a fight (4 s apart, 15% better each time) with a flash. The winner is shown as "Line of the debate" on the result screen, and the session's best line is `S.bestLine`, shown as "Line of the session" in the final recap.
- **Breakdance:** Meshy library clip 395 (Breakdance 1990, a 0.53 s loop, 3 credits) was added to the shared `_emotes.agm` pack. Winners pick from `SK_WIN` in skin3d.js, which is mostly breakdance.

## 2026-11-29 (later) — Why you lost, takeaways, dances, a greener title
- **Debrief (js/verdict.js):** the result screen now leads with "Why you lost" (or won): up to three reasons read from the battle (thinker power, headcount, Conviction, schools awake, footnotes, an early-dying carry, healing, time-out), each with a tip. Next to it is a You vs Rivals head-to-head. Below that is **The takeaway**: a poetic line fusing two thinkers (`TAKEAWAY`, 3 per motion, labelled as the game's words). The old tables are now folded into "The full report (for pedants)".
- **Live tally** shows the rivals under your thinkers (top 3 on an upright phone).
- **Emotes:** `art/m/_emotes.agm` is a shared clip pack (Meshy library: Funny Dancing 1 and 3, Arm Circle Shuffle, OMG Groove, Electrocuted Fall), made on Hume's rig. Built with `tools/glb-pack.js <anim.glb> _emotes --rig rigged.glb --extra emotes.glb:dance1,dance2,dance3,dance4,flop --clips-only`. All 60 rigs share the same 24 joints, so skin3d.js copies the clips onto every model and rescales the hip height. The winners dance on the result screen, thinkers vibe now and then in the shop, and one KO in three is the flop. It cost 15 credits.
- **KO quips** rotate (`KO_QUIPS`: ratioed, touched grass, back to the cave...), and the result headline carries a quip. More satirical toasts.
- **Title:** both paintings were repainted with Meshy image-to-image (cypresses, olive trees, bougainvillea, statues, fountains, friezes) for 18 credits. The desktop result came back inside a painted gold frame, so it was cropped out. `TITLE_STAGE` was re-measured.
- **Guide:** Socrates now stands inside the card instead of poking out above it.

## 2026-11-29 — Socrates teaches Footnotes, the closing recap, quicker bows
- **Guide:** two new steps before the roles step. One shows a doctrine (school + role) on the traits sheet; the other hands over two Ink and waits until a full Footnote is on a thinker (`guide.js`).
- **Recap:** `endBattle` adds each debate to `S.tally` (dealt, taken, blocked, KOs, debates), saved with the run. `recapHTML()` in `tally.js` puts an MVP card ("4,210 damage, mostly sarcasm."; jokes from `RECAP_JOKE`, by thinker, then school, then role) and three awards on the final screen.
- **Bows:** `SK_RATE.bow = 2` plays the opening bow at double speed (about 1.1 s, inside `B.hold`), and a bow is cut to idle the moment the unit steps (`u.mv`). Title duelists start already bowed, so the close framing no longer clips a bow.

## 2026-11-30 (later) — Footnotes (items), doctrines, range that matters, Rigorous

Will reported that in duels a melee thinker walked past the frontline straight to its paired target, so his range-3 backliner got dived. He also asked for items, deeper synergies, suggested builds, and rivals strong enough late on that items and synergies have to be right.
- *Targeting* (`findTarget` in duel.js). A thinker argues with its pair only when the pair is in range. Otherwise it goes for the nearest rival, as in TFT, so a frontline screens its backline. Hitting someone in the way lands in full; only true interjections take the 75% `SECOND` penalty. Divers still reach the back through their moves, for example Kierkegaard's leap and the agitators' opening leap. The planning floor still shows the opening pairings.
- *Footnotes* (`js/footnotes.js`, sim-safe; page glue in `js/footnotes-ui.js`). There are 5 components (Ink, Hemlock, Lantern, Toga, Symposium Wine) and 15 full footnotes. Two components on one thinker combine (`giveItem`), and each thinker has three slots. `applyItems` runs in `startBattle`. The new combat hooks are `itDmg`, `itCrit`, `itDR`, `itAb`, `itRegen` and `itThorns`. In Ten Motions you pick 1 of 3 components after debates 1, 2, 4, 5, 7 and 8. In lobbies a component comes every third round from round 2. The satchel sits above the shop or dock: tap a footnote, then tap a thinker. Selling a thinker, or merging three copies, returns its footnotes to the satchel. Pips show on the floor bars, rivals' included.
- *Suggested builds.* The info panel lists three footnotes for the thinker's role (`ROLE_ITEMS`), each with its recipe, and three partners (`partnersOf`: shared traits plus alliances).
- *Doctrines.* There are 12 school-and-role pairs. Each needs both traits at tier 1, for example The Abyss and the Questioners give Existential Crisis. Every thinker holding either trait gets the bonus. The schools panel lists the active doctrines and those one trait short.
- *Rivals.* Ten Motions rivals now get as many components as you have had, built into full footnotes on their carries (`aiDress`, 75% right recipe). Lobby AIs dress their floors the same way (`aiTurn`). *Rigorous* (a checkbox on the form pick) makes rivals stronger: in Ten Motions, rival power +5% per debate, three-star rivals from debate 7, extra components and always the right recipe; in lobbies, AI skill 1, half again the components plus one, and +1 gold a round.
- *Balance.* `tools/item-balance.js` puts each full footnote on side A's carry in the same games. Every footnote is worth +4 to +10 points in both modes. Tenure and Gadfly were trimmed, and Peer Review and the Socratic Cup were raised. The targeting change made tanks stronger, so DUEL_TUNE and CLASSIC_TUNE were retuned. Runs now flag 1 to 3 thinkers.

## 2026-11-30 — Punches, long shots, the tally, wider shop art

Will asked for these changes: the guide's highlight of the schools panel should not be hidden under the champion panel, the shop art should be zoomed further out, some backliners should argue from range without moving, close-range thinkers should strike while ranged ones keep their projectiles, and there should be a compact damage and defence tracker.
- *Strikes.* The 30 close-range thinkers (Questioners, Bulwarks, Agitators) have a Meshy `strike` clip, added on the existing rig as a separate task: `node tools/meshy.js strike melee` (3 credits each, 90 in all). The clips are a right jab for Questioners, a punch combo for Agitators and a two-fisted shove for Bulwarks. `glb-pack.js --extra strike.glb:strike` appends it to the model. `skDrive` plays it when a melee thinker makes a point, with a gesture in between. In duels, `arguePulse` also lands a slash and sparks on the rival. That is presentation only, drawn with `rnd`.
- *Long shots.* `RANGE` (data.js) gives Russell, Descartes and Machiavelli range 6, which covers the board, and Hume, Popper, Laozi, Keynes and Smith range 5. Their shop card shows a "🎯 Long shot" tag. `makeUnit` uses `d.rng || role range`.
- *Tally* (`js/tally.js`). It shows your thinkers' damage dealt, taken and blocked (armour plus shields) as bars, with three icon tabs. It sits above the Waffle log, which moves down to make room, and on an upright phone it sits just above the log. `combat.damage` now records `B.rep.blk`, which only this panel reads. It can be turned off under Settings → Cinematics.
- *Shop art.* The cards are square 320 px crops covering 90% of the painting's height (`gen-cards.py`), shown whole (`contain`) over a blurred copy of the same art.
- *Guide.* The schools step hides the champion panel (`body.gd-noinfo`), so a hovered card can no longer cover the highlight.
- *Balance.* After the range changes there were small DUEL_TUNE and CLASSIC_TUNE nudges, for Plato, Marx, Rousseau, Gramsci, Hayek, Heidegger, Russell and a few others. Each mode now has 1 to 5 outliers per run, depending on the sample. Main had up to 8 on duel seed 11.

## 2026-11-29 (late night) — Classic balance after the trait change

Moving champions to 1 to 3 traits left 12 Classic outliers. `CLASSIC_TUNE` (duel.js) scales argument strength and resolve in the classic form only, as `DUEL_TUNE` does for duels, so Duel results are unchanged. Nerfs: Kant (strongest), Plato, Wittgenstein, Adorno, Epictetus, Marx, Locke, Aquinas. Buffs: Heidegger, Mill, the Buddha, Berkeley, Smith, Hayek, Laozi, Spinoza. Kant needed a big cut (atk ×.72) because his ability carries him. Outliers (|Δ| > 8) are now 0 to 3, depending on the sample (seeds 7 and 11, 3000 and 8000 battles).

## 2026-11-29 (night) — Fewer words, the Waffle log, 1 to 3 traits, a sillier Socrates, wipe progress

Will wanted the game simple, gamified and gently satirical about philosophy's pretension: short, punchy text everywhere, with the long words moved into a side log.
- *Guide.* Every step is now a line or two ("Hello. I'm Socrates. Philosophers argue here. It's mostly waffle."). The tour banter is one-liners too. The tutorial's first crowd uses only 1- and 2-costs (`GD_SHOP`: Kierkegaard and Schopenhauer as the Abyss pair, Epictetus, Diogenes, Pyrrho), as a level-3 shop would. The fixed first motion now holds even when *pleasure* was not among the session's ten motions; before this, the tutorial sometimes opened on another motion.
- *Slapstick.* `gdGag` combines clips with whole-body tricks in `gdFx`: hops, a spin, a jittery tirade, leaning in, a faint that ends in a recovery bow, a victory spin, and a tantrum that ends with him falling over. Tapping him plays a random gag with a one-liner (`GD_POKE`). Reduced motion turns pokes off.
- *Waffle log.* "The record" is renamed. Settings, the motion panel, the floor count and How it works are trimmed.
- *Traits.* `ROLE2` gives 13 big names a second role, so they have three traits. `LONERS` (8 one- and two-costs) count only for their school. A loner still argues with their role's stats and keeps their place in the duel cycle. `traitsOf` / `hasTrait` (data.js) drive `teamCounts` and `rol` (combat.js), the AI's build weighting and the roster. `traitTags` (ui.js) renders the chips, which no longer wrap (`.trt`). Duel balance (`tools/balance.js --battles 3000 --duel`) has 4 outliers, with Plato at +11 before `DUEL_TUNE.plato`. Classic has 12, against 10 on main.
- *Absurd complexity, kept to two places.* The verdict in the Waffle log has an expandable "Clerk’s full reasoning (unabridged)" (`dlClerk`, made-up procedural jargon from a fictional clerk). How it works on the title has "The full explanation (unabridged)". Both are the game's words, not anyone's quotes.
- *Wipe progress* (title, with a confirm dialog `#wipe`): removes the saved session and the profile, and keeps the settings.

## 2026-11-29 (later) — Socrates in 3D, his opening, and a tour of your floor

Will asked for a 3D Socrates in the guided debate, a short introduction from him, a card that moves to whatever is being highlighted, and a tour of the board with some banter with the player's champions.
- *Socrates in 3D.* His Meshy model stands on the top-left corner of the card, drawn in a GL context of his own (`GDV.C`, separate from the close-up viewer `FV` that the unit card uses). Clips are sampled directly: a bow for the introduction, a run of talking gestures (`SK_TALK`) sized to the length of the text, then idle. He cheers at the verdict if you won and protests (`deny`) if you lost. He turns toward whatever is lit up (`GD.face`). If he has no model or WebGL is unavailable, the card falls back to his portrait.
- *The card glides.* `gdPlace` puts it just below or above the target and centres it on the target, or beside a tall target on wide screens. It leaves room for his figure above the card and stays inside the screen, and the CSS transition moves it there.
- *Introduction.* A new first step, with a bow: hemlock, and having no answers, only questions.
- *Tour of the floor.* A `{tour: true}` step just before "begin the debate" expands at run time into one step per champion on your floor (up to three, after `autoFill`). Each step lights up that champion (`unitRect`, from `unitScreen` and `toScreen`) and shows Socrates's question (the game's words). The champion's reply fades in, taken from `SAYINGS` or their position on the motion, so it is real or marked ≈, and then his aside follows. `GD_BANTER` has bespoke questions for the first crowd (Epictetus, Seneca, Diogenes, Bentham, Epicurus) and for Marcus, Plato, Aristotle and Mill. Anyone else gets a question based on whether they argue their own side, the other side or neither.

## 2026-11-29 — Guided debate, the record, and the judges

Will asked for a guided mode that explains what is happening, a side log that tells the battle as an argument in the thinkers' own words (with the battle's winner also winning the argument), and possibly judges on the sidelines.

**The record** (`js/debate.js`, lines in `js/content/sayings.js`). A panel on the right on desktop, under the bench on an upright phone (last few lines, tap to open), and a short column on a sideways phone. Each side opens with its most senior thinker who really held that side. After that, a line is added for each move (`castFx`), for any dispute that swings decisively (duel `sway` of at least 0.45), and as a reply from the thinker being pressed (65% of the time). Each fall gets a concession, and the end brings a closing statement from the winning side and the judges' verdict. Because the record is written from the battle as it happens, its winner is the battle's winner. Lines are paced on real time, at most one every 1.15 s, and minor ones are dropped when they back up. The floating subtitles stand down while the record shows.
- *Words.* A thinker speaks their position on the motion first (a paraphrase, marked ≈), then their `SAYINGS` (`'q'`: their own words in translation, shown in quotation marks with the source; `'p'`: a paraphrase), then their `idea`. No line is used twice in a debate. The narrator writes the framing ("answers", "presses", "yields"). Misattributed lines were left out, so keep rule 3 when adding to `SAYINGS`.
- *Hooks* wrap `ko`, `castFx`, `celebrate` and `speak`. Each runs the real function first and only reads afterwards. The log draws only from `rnd`, and `tools/simcore.js` never loads the file. It ignores the in-page parity check (`B.onEnd` set).

**Judges.** Three thinkers with no recorded view on the motion, from different schools, are shown as small portraits next to the HUD (centred under it on phones). Each one's ring follows the momentum (the share of each side's resolve still standing, plus a small personal bias). At the end they vote for the winner, with one dissent when the debate was close ("two to one"). Both the record and the judges can be turned off in Settings → Cinematics (`CFG.debateLog`, `CFG.judges`).

**Guided debate** (`js/guide.js`, button on the title). This is a Ten Motions session with the first motion fixed to *Is pleasure the highest good?*, a fixed first crowd (`GD_SHOP`: Epictetus and Seneca of the Citadel, both Nay; Diogenes with no view; Bentham and Epicurus, both Aye) and no tenets. Socrates walks through 17 steps: the point of the game, the motion and its rule, obols and reputation, choosing a side, the crowd, Conviction, synergies, roles and the duel pairings, stars, rerolls and locking, the floor limit, levels and tenets, then the debate itself. During the debate the floor is paused (`B.hold`) to explain the cords and the judges, the record, the first move and the first fall, and finally the verdict. Some steps wait for the player (choosing a side, hiring Epictetus and then Seneca, beginning the debate). If the player begins the debate early, the remaining planning steps are skipped. The card names his lines as the game's words, not his own. The one real quotation comes from `SAYINGS`.

**Also fixed:** on a sideways phone, the Schools sheet stayed open as a large panel over the board during a debate (an existing bug on main). It is now the compact strip, as on an upright phone.

**Known:** `tools/browser-parity.js` reports 0/12 on main before this change too (the in-page digests are the same with and without it), so the parity drift predates this work and is worth a separate look.

## 2026-11-28 (late) — Animated 3D champions (Meshy)

Will wanted real movement in duels (gestures, bows, reeling back, cheering) instead of figurines nodding forward. Each champion is now a rigged, animated 3D model made with Meshy from their splash painting. The sculpted figurine stays as the fallback for any champion without a model, and while a model loads.

**Pipeline** (`tools/meshy.js run <ids|all>`; state, concept images and raw GLBs in `/mnt/project-files/agora/meshy/<id>/`; resumable, and a finished stage is never paid for twice):
1. *Concept* (9 credits): image-to-image with `nano-banana-pro` turns the seated, half-length splash into a full-length, A-posed, front-on figure with empty hands, on white. Laozi and Buddha tripped moderation with the generic prompt and have their own descriptions in `CONCEPT`.
2. *Model* (30): image-to-3D (`latest`, Meshy 7.1), 2K texture, remeshed in the same task to about 14k triangles.
3. *Rig* (5): biped, 24 bones (no fingers).
4. *Clips* (30): ten library actions in one call: idle 0, talk 313, argue 308, point 314, deny 409, bow 41, hit 178, cheer 306, fall 185, cast 129.
That comes to 74 credits a champion.

**Packing** (`tools/glb-pack.js anim.glb <id>`): the GLB is baked into `art/m/<id>.agm` (gzipped; int16 positions, int8 normals, 4 bones per vertex, clips resampled at 20 fps as int16 quaternions, root translation) and `art/m/<id>.webp` (1024 px colour). Each is about 450 KB plus 180 KB. `gen-manifest.js` lists a model as `champ.<id>.model` once its file exists.

**Runtime** (`js/skin3d.js`): GPU skinning in the figure shader (`uB[40]`, `aJ`, `aWt`, `uSk`; the dequantisation is folded into the bone matrices), lit and tinted by the same shader as the figurines (flash, dissolve, glow, ghost and charm tint). `drawSkinned(u)` replaces `drawFigure(u)` on the board, and the close-up viewer uses `skViewer`. Clips cross-fade over 0.22 s. Root motion is mostly removed so champions stay on their plinths (`SK_ROOT`), and long clips play only their useful part (`SK_CUT`).

**What drives the clips** (presentation only; the simulation is untouched): a bow when the debate opens; one of the four talking clips each time `argue()` counts a point (`u.exp`), cycling while the exchange goes on; a hit reaction on a solid blow (`u.rec`, at most every 1.4 s); the cast clip on a move (`u.castT`); a cheer for the winners (`u.lev` from `celebrate`); a fall on defeat. Animated champions take 2.2 s to fall and then fade (`dieT` runs slower for them).

**Measured** (SwiftShader, 12 on the board, Pixel profile, `BENCH=1 node tools/skin-shots.js duel`): the figure pass takes 463 ms with 12 models against 564 ms with 12 figurines. Models are fewer triangles than close-up figurines and need no per-figure build (figurines take about 33 ms each to build).

**Look-dev**: `node tools/skin-shots.js clips <ids>` for every clip at four moments, and `duel` for Socrates against Marcus on the board.
## 2026-11-28 (night) — A new title screen and painted arenas

Will asked for a more impressive title screen and an overhaul of the backgrounds and arguing floors, using Meshy if useful.

**Painted arenas (all 13).** Meshy text-to-image (nano-banana-pro, 9 credits each, about 370 credits in all) made, for each arena, a wide backdrop (`assets/arenas/<id>/far.webp`), an upright one for phones held vertically (`farp.webp`), and a floor material (`floor.webp`). Import with `python3 tools/arena-import.py <dir of <arena>_far.png, _tall.png, _floor.png>` then `node tools/gen-manifest.js`. The prompts are in the PR description.
- `arenaBuild` picks `farp` when the screen is taller than wide. A painted backdrop replaces the splash backdrop and, for the Citadel and Cathedral, their procedural walls; the lightning, the Leviathan stir and Nietzsche's dimming still play over it (`paintedAmb`).
- *Floors.* `arenaFloorTex(id)` cuts the material into the 7×6 slabs at the exact grid (160 px per world unit, the layout of `art/f/floor_*.webp`), each slab from its own patch of stone, rotated and bevelled, with metal joints, a border in the arena's motif (meander, chain, quatrefoil, coin, vine, wave, gear, rivet, bead, lotus), corner rosettes, a gilt midline and a medallion. The bench and the dais faces take the same stone. Per-arena trim, inlay, motif and emblem: `ARENA_LOOK` in `js/arenas.js`.
- *Living light.* `tools/arena-import.py` finds each painting's light sources (torches, candles, windows, furnaces) into `js/content/arenaglow.js`; the game makes them flicker (fire), waver (candle), shimmer (sun) or pulse (cold), throws sparks from fires, drifts haze through the corners, and glints the mirrors. Low quality keeps only the glows.
- *Measured* (SwiftShader, three arenas, planning phase): Pixel profile 81 to 93 ms per frame against 81 to 94 before, desktop 130 to 134 against 130 to 153. The board's duel render: 3.5 ms mean on the Pixel profile.

**Title screen** (`js/title.js`, markup and CSS in `index.html`). A painted agora at dusk (`assets/title/far.webp`, `farp.webp`) with an empty speaking platform; on it two champions who really argued opposite sides of a motion dispute in 3D: one makes a point, a mote runs along a gilt cord, the other gives ground and answers. Every ten seconds they dissolve and the next motion's rivals appear (`TITLE_PAIRS`, checked against each motion's stances). The logo assembles letter by letter with a passing sheen; the long explanation moved behind "How it works". Sideways phones put the menu in a column on the right.
- The title has its own GL context (`TS.C`, figures at board detail on phones, `C.det` in `buildFig`). While it is up, `render()` skips the board entirely. On phones it runs at 30 fps and 1.35× resolution, and the slow camera drift is desktop only.
- Note for the Meshy-model work: the title draws figures with `drawFigParts`; once `skin3d.js` lands, `titleGL` should call its single-model draw (`skViewer`) when a champion has a model.

**Known**: SwiftShader shows a large compositing cost on the title on the phone profile that disappears after any style change; it did not reproduce as JS or GL cost, and a real GPU should not show it, but it is worth a look on the Pixel itself.
## 2026-11-28 (overnight) — Forms of play: the Assembly of Eight, shop levels, tenets

Will plays the same build every session and asked for a TFT-style eight-player lobby and shop levels whose odds climb. Everything lives in the new `js/modes.js`; game.js, ui.js and mobile.js only call into it. No combat, figurine or animation code was touched.

**Forms** (chosen in a picker that opens from "Begin a session"; the last choice is remembered)
- *The Assembly of Eight*: you and seven AI schools (named after historical schools: the Academy, the Stoa, Nalanda…) draw from **one shared pool**. Each round the living schools are paired (no repeat of last round where possible; an odd school meets a "ghost" copy of another floor, whose owner loses nothing). You see your next opponent's actual floor while you shop. Reputation starts at 100; a defeat costs `stageDmg(round)` plus 1 per surviving rival star (+1 for 4–5 costs). Eliminated schools take places 8, 7… The last standing wins. Win and loss streaks pay 1–3 obols.
- *The Small Council*: the same with four schools and 60 reputation, for a short sitting.
- *The Ten Motions*: the classic session, now with levels too (see below).

**Shop levels** (every form)
- Level 3 to 10. Level = how many may take the floor. `LVL_ODDS` sets the cost odds per level: level 3 is 75/25 1s and 2s, 4-costs appear at 5, 5-costs at 7, level 10 is 5/10/20/40/25.
- Study: 4 obols for 4 study (button in the shop and the X key). Free study each round (2 in the Assembly and Ten Motions, 3 in the Council). `XPNEED` = 2, 2, 6, 10, 16, 24, 36, 48, 60.
- In the Ten Motions each debate still guarantees its old floor size (`LIMIT[round]` is now a minimum level), so the campaign is no harder; studying past it buys better odds and a wider floor. Note the old per-round `ODDS` table is no longer used by the shop (tools/shop-odds.js still reads it).

**Tenets** (toggle in the picker, on by default): three times a session choose 1 of 3. One offer is always a *Devotion* to one of the twelve schools (+20% for its champions, twice as common in your crowd, one joins you), which pushes you into a school you would not usually build. Others: Small Schools, Great Minds, Zeal, The Contrarian, Fellowship, The Scholarch (combat); The Treasury, Patronage, Private Tutors, Disputation, The Dialectic (economy); The Open Floor (+1 floor). Combat tenets scale health/attack of the floor *before* `startBattle`, so they never touch `srnd` and debates still replay from their seed. AI schools take tenets too.

**AI schools**: five temperaments (Pragmatists, Ambitious fast-levellers, Disciples who reroll for ★★/★★★ cheap units, Partisans of one school, Specialists of one role). They study, buy, roll down, sell when the bench is full, combine and place melee in front. All AI choices draw from seeded `srng` streams.

**Other schools' debates** run in a Web Worker built from the same combat files (`AIW_FILES`), stubbed as in simcore, while you watch your own debate; the result screen fills in the standings when they finish. In the single-file build the worker is assembled from the inline scripts. If a worker cannot start, a power estimate (`quickVerdict`) stands in.

**Tools**: `node tools/lobby-sim.js --lobbies 20 [--form council] [--no-tenets]` plays whole lobbies headless with real debates (about 7 ms a debate): rounds to a winner (median 20 for the Assembly), places by temperament, levels and damage by round, winning schools and tenet results. 10 new tests (45 in all) cover odds, study, the shared pool, tenet offers, tenet scaling, a full lobby with places 1–8, seed replay and pairing.

**Tuning seen in the simulator (16 lobbies)**: winners came from 9 different main schools; Disciples place best (3.4 average), Ambitious worst (5.4) but still win sometimes. Small Schools and The Contrarian are the strongest tenets, Patronage the weakest (buffed with 6 obols on taking it).

**Saves**: `form`, `lvl`, `xp`, `tenets`, `offer` and the whole `lobby` are saved; old saves load as the Ten Motions. A lobby saved after its debate resumes at the next round.

## 2026-11-28 (night) — Refined figurines: materials, sculpting, idle life, signature details

Will asked for the champions to look as refined as possible (options 1 to 5 of the menu in the project thread). All of it is in `js/figurine.js`, `js/gl3d.js` and the `FIGSIG` table at the end of `js/figspecs.js`.

**Look**
- *Materials.* Every vertex carries a material (`MT`: cloth, skin, hair, gilt, leather and wood, paper, glass, steel, silk) in a new `aM` attribute. Colours carry their material through `cmix`/`cmul`, and `hx()` tags known hexes (gilt, leather, steel). The shader gives each its own grain, specular lobe and wrap: gilt and steel mirror a dim hall, skin has a warm terminator, hair has a sheen across the strands, wool and silk a soft sheen at the silhouette.
- *Baked occlusion.* `bakeAO()` splats all parts into one voxel grid and casts 9 (board) or 14 (close-up) short rays per vertex, plus the ground. It is baked once per figure into `aM.x`, so creases, armpits, the throat and folds darken with no per-frame cost. The plinth shows a soft contact shadow.
- *Tone.* Figures and plinths use an ACES curve; effects keep the old curve.
- *Sculpting.* Sloped shoulders and a lower shoulder joint, arms with deltoid, elbow and forearm (`ARM_R`), sleeves that bunch at the elbow and hang like bells when wide, hands with a palm, three-jointed fingers and a thumb (`hand()`, `HANDS`), legs with knee and calf (`LEG_R`), shaped feet with soles, sandals on bare feet (`foot()`). Cloth folds use `crease()` (rounded ridges, sharp valleys, seamless around the body): robes fold deeply towards the hem, the hem lifts in the hollows, himations get a rolled edge and diagonal swags (`drapeFold`), cloaks hang in heavy folds, coats have lapels and buttons, armour has pauldrons and brighter bronze greaves. Books are bound (boards, page block, spine bands). Beards fall in locks.
- *Faces.* The painted head texture is feathered at its cut-out edge; hair thins into the skull at the hairline, temples and nape, and the beard shell thins at its top edge, so the face seams are much softer. Where the painting shows background on the head (Marx's temples), the sculpted colour is kept. The inside of thick hair renders as shadowed hair, not a dark hole.
- *Signature details* (`FIGSIG`): Marcus's laurel, Hegel's owl of Minerva, Kierkegaard's raven, Spinoza's lens, Luxemburg's rose, scales for Rawls and Montesquieu, wheat for Malthus, coins for Smith, canes for Bentham and Heidegger, an hourglass for Hume, grapes for Epicurus, a flask for Avicenna, an armillary for Averroes, a yin-yang for Laozi, a cigarette for Camus, red Capital for Marx, On Liberty for Mill. New props live in `prop()`; the birds in `perch()`.
- *Brushwork* (close-up only): `fvDetail()` high-passes a patch of the champion's splash painting into a 256 px grey texture and runs it through the cloth (`uDet`, `uDetK`).

**Idle life**: breathing (chest and shoulders rise), weight shifting from foot to foot, slow glances that settle and hold, a hand that turns over a point, and hems and cloaks that stir (vertex shader, `uSw`). Off with reduced motion and on Low quality.

**Detail levels**: `FIG_DET` builds board figures at 0.78 density and close-ups at 1.5. Board figures average 20.7k triangles (the old ones were 22.2k), close-ups 51k. Board builds take about 33 ms on this machine (27 before), close-ups 84 ms.

**Measured** (headless Chromium, SwiftShader, 12 figures mid-duel, `BENCH=1 node tools/fig-shots.js board`): the figure pass takes 355 ms against 332 ms before on the Pixel profile, and 432 against 360 on desktop. SwiftShader renders on the CPU, so this overstates the cost on a phone GPU, where the extra shader work over ~12 small figures is small; the triangle count went down. Not measured on a real Pixel.

**Look-dev tool**: `tools/fig-shots.js` (no server needed): `view ids dir yaws` for close-ups (`BIG=2`, `HEAD=1`), `sheet dir` for all 60, `board dir` for a duel on desktop and Pixel (`BENCH=1` times the figure pass), `stats all board|view` for triangles and build time.

**Known**: pauldrons still read as thin plates; some heads keep a faint seam where the painting's hair meets sculpted hair; pteruges are flat strips.

## 2026-11-28 — Star scaling and the post-battle report

- **Star scaling.** `STARMUL` went from `[1, 1.8, 3.24]` to `[1, 2, 3.9]`. A ★★ against two ★ copies of itself now wins 75% in duels (it was 60%, with 24 of 60 champions at or below 50%) and 69% in classic. A ★★★ against two ★★ wins 86%. Measure with `node tools/balance.js --duel` (the star section) or the quick check described below. The duel outliers were retuned in `DUEL_TUNE`; what remains flagged (about ±8–9) sits within the confidence intervals.
- **Post-battle report.** On the result screen, `reportHTML()` in `ui.js` lists for both sides:
  - Persuasion (damage dealt) and Won over (persuasions)
  - Withstood (damage received) and Restored (healing)
  - Moves (casts) and the Convinced mark
  - the share of your persuasion carried by Convinced champions

  The counters live in `B.rep`, filled by `damage`, `heal` and `ko`. They are presentation only: nothing in the simulation reads them. On phones the headers shorten (Argued, Won, Held, Healed) and Convinced becomes ✦.
- **Sideways-phone placement (handoff issue 1), fixed.** There were two causes. The motion card overflowed a sideways phone, so the Aye and Nay buttons sat below the fold and the card kept covering the floor; it is now compacted and scrolls. The unit bar also sat bottom-right over your own tiles, so taps meant for a tile landed on the bar; sideways it now sits in the empty left margin. Checked on the Pixel 7 landscape profile by tapping tiles (0,3), (0,4), (0,5), (6,3), (3,4) and so on, and each move landed.
- Quick star check: a scratch script that runs `runBattle` with a ★★ against two ★ for every champion over 8 seeds. It is not in the repo, but it takes 20 lines using `tools/simcore.js`.

## 2026-11-28 — Duel combat adopted, refined figurines

Will played the duel prototype and preferred it, so it is now the default combat form. Classic stays under Settings > Graphics > Combat form.

**Done**
- `js/duel.js` merged from the prototype onto the mobile/PWA build; the Opening disputes panel, settings toggle and simulator flags came with it. `CFG.combat` defaults to `'duel'`.
- Duel balance pass: `DUEL_TUNE` in `duel.js` scales argument strength and resolve per champion in duels only. Wittgenstein's Silence reaches 1 tile and lasts 2 s in duels (2 tiles, 3 s in classic). Wittgenstein went from +17.5 to within noise; see `docs/balance/duel.md`.
- Figurines (`figurine.js`, `gl3d.js` shader):
  - heads 16% smaller at the same chin line and bodies 6% slimmer, so figures read nearer five heads tall
  - a fine weave in place of the coarse felt noise, skin wrap lighting, hemispheric ambient, grounded hems and a jaw shadow, and a soft cloth sheen
  - beards with rounded ends and lit and shadowed locks
  - emissive props desaturated and dimmed, so they read as glass and gilt rather than neon
  - turned marble plinths (`pedMesh`), with a gilt lip by stage and a thin team-coloured inlay, on the board and in the close-up viewer
- Dignified duels (`DIG()` in `gl3d.js`, wrappers in `duel.js`): small leans in place of lunges, no squash, no wobble, small hops and flinches, a soft hit flash, shake at 8% and flashes at 20%. Fine gilt cords with a small lozenge for the balance, a small mote of light with a thread for each argument (no logic symbols), single fine oratory arcs, quiet yield rings, an italic "A and B" label when a dispute opens, and no exclamation marks on numbers. Brawl effects (slash, scorch, crack, hammer, boulder, bolt, axes, static) are dropped in duels.

**Verified**: 35/35 tests pass, close-up turntables and board shots on desktop and a Pixel 7 profile, and no console errors. Browser parity was not run, because it needs a local server, which this environment refuses.

**Known**: Marx's head texture shows a dark patch at the side of the hair (it comes from the painting's projection and was there before). Arms are still simple tubes and hands have no fingers.

**Queue**: Suno music into `audio/` once the mp3s are in `/mnt/project-files/agora/music/` (see its README for slots, gains and loop notes). Star scaling, the report and the sideways-phone bug are done; see above.

## 2026-11-28 — Mobile milestone (Phase II, cross-platform): handoff

Will is pausing until next week. The milestone is at a stable stopping point. The game is installable as a home-screen app, works offline, and updates itself when a new build is published.

**Done**
- `js/platform.js` handles everything platform-specific:
  - form factor (phone, tablet, desktop) and orientation
  - automatic quality with manual presets, plus dynamic resolution and a 30/60 fps cap
  - WebGL context-loss recovery
  - lifecycle: background, lock and calls pause the simulation, audio and drawing, and the game saves
  - haptics, via Capacitor or `navigator.vibrate`
  - a durable storage mirror, via Capacitor Preferences or `storage.persist`
  - service-worker updates
- `js/mobile.js` is the phone and tablet interface:
  - a phase strip, plus a dock with Schools, Motion, Recruit and Debate
  - bottom sheets with grab handles
  - a unit bar with Inspect, bench/floor and hold-to-sell
  - tap to select, tap to place, and long-press to inspect
  - a camera fit per orientation
- Requests from Will during the milestone:
  - Aye/Nay markers on figures and shop cards, and "Yours" ribbons in the shop
  - "Nay" replaces "No" in the interface; saves still use `'N'`
  - a shop lock (L key or button, kept in saves)
  - school rosters on hover or tap
  - champion names by side in the left panel
  - relevant-thinker shop odds ×1.5 (see `tools/shop-odds.js`)
  - smaller figures and arena ambience
  - ability splashes framed on each face (`ART_FACE` in `meta.js`, `cutinArt()` in `ui.js`)
- Performance:
  - bloom about 2.5× cheaper, and skipped when nothing glows
  - decoded audio halved by converting samples to mono, with 32 kHz contexts on phones
  - figures pre-built only when idle
- Offline and installable:
  - local OFL fonts in `fonts/`
  - `manifest.webmanifest` and icons in `icons/` (regenerate with `tools/icon.html`)
  - `tools/build-web.js` and `tools/sw-template.js`: a versioned cache, delta updates, and a "Restart to update" prompt that never appears mid-debate
  - `.github/workflows/pages.yml`
- The single file now embeds the fonts too.

**Verified here** (headless Chromium with SwiftShader, on emulated device profiles)
- 35/35 tests pass, and the parity check gives 12/12 identical battles.
- Touch flow works on iPhone 13, iPhone SE, iPhone 13 landscape and iPad Mini profiles: choose a side, buy, tap-select, tap-place, debate. There is no horizontal scroll and there are no console errors.
- All 60 ability splashes were screenshotted on desktop, upright phone, sideways phone and upright iPad, and the face is whole in each.
- PWA:
  - installs and caches 243 files
  - launches offline with fonts and art
  - a published update triggers the prompt, the restart loads the new build, the old cache is deleted, and the save is kept

**Not verified**
- No real iPhone, Android phone or tablet has been tested. Nor has Safari/WebKit: Playwright here only has Chromium.
- Frame rates on real GPUs are unmeasured. SwiftShader numbers only show where the JS time goes.
- Haptics and the Capacitor plugins have not been run.

**Known issues and next steps**
1. On a sideways phone, tap-to-place didn't move the champion in the test run. The target tile may be under the side rail. Investigate with `scratchpad/mob2.js land`-style checks.
2. Capacitor native wrapper, not started (details in `docs/MOBILE_APP.md`):
   - `package.json`, `capacitor.config` with `webDir 'www'`, and `cap add ios android`
   - icons and splash screens
   - Xcode and Android build guides
   - store privacy answers: no data collected
3. Still owed from the brief:
   - a mobile performance and compatibility report with real-device numbers
   - long-session memory checks on hardware
4. The strategy-depth work (star scaling, economy, post-battle report) moves after mobile; see ROADMAP.

## 2026-11-27 — Phase I complete

Commits after the checkpoint:

| Commit | Content |
|---|---|
| `8d816f0` | Deterministic combat (seeded simulation RNG, fixed step, simulation-timed projectiles), the headless simulator and the balance harness, with the baseline report |
| `0f050b6` | Browser and headless parity (`battleDigest`, `simUnits`, `simBattleSync`) |
| `e4d7ee4` | Intellectual Entanglements, tuned with paired on/off trials |
| `4452919` | The arena system (Citadel, Cathedral), settings, versioned saves, the asset registry and design tokens |
| `3e5366b` | Champion stages, the ascension sequence, the Folio, entanglement discovery and rival exchanges |
| `0d3e0f3` | The manifest generator, art brief and test suite, plus fixes from the smoke test |
| final | Documents |

**Arena composition notes.** These are hard-won, because the camera is steep.

- Only the top band, two side wedges and the strip below the bench are visible. `scratchpad/projtest.js`-style checks of `proj()` at battle-view scale (s=.92, ox=55, oy=73) are the quickest way to place things.
- Objects far behind the dais (z < -6) project off the top of the screen. That is why the throne and colossus are painted into the *far* screen layer at x ≈ W×.18, and not placed in the world.
- The pit fog in `buildArena` hid all mid-layer art. It is reduced for bespoke arenas (radius 5.2).
- Tall side objects lean outward. Keep towers to `|x| ≥ 6.8` and low.

**Open items, in priority order.** These are taken from PHASE1_REPORT.md §3 and ROADMAP.md Phase II.

1. Star scaling is weak: one ★★ loses to two ★ copies for most champions.
2. Seed the shop and the rival rolls.
3. Retune the cost-tier outliers.
4. Re-measure the entanglements at n ≥ 300.
5. Audit the `idea` lines for quotations.
6. Add the post-battle report.

**Useful scratch scripts** are not in the repo. They are Playwright scripts that live in the session scratchpad, so recreate them as needed:

- `arena.js <prefix> <motion>` takes shop and battle screenshots of one arena.
- `smoke.js` runs the full loop.
- `folio.js` forces a 3★ combine and screenshots the Folio.
