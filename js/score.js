'use strict';
// RECORDED SCORE AND EFFECTS. Shop, debate, final round and victory are Suno tracks (made on Will's Pro plan, 29 Nov 2026; see
// LICENSING.md), cut by tools/audio/loop.py. The title ambience (tools/audio/ambience.py), the effects and the defeat sting are made in code.
// Each music file is [intro][loop][0.5 s copy of the loop's start]. The player loops the last L seconds before that
// 0.5 s overlap, so the intro plays once and any encoder padding at either end is skipped.
// Only the playing cue (and the one being switched to) is kept decoded, to keep phone memory low.
// If a file can't be fetched or decoded, music() and sfx() fall back to the live synthesised versions in audio.js.
// Will asked for the music quieter (29 Nov 2026): REC_MUSIC_VOL scales every cue under the settings slider.
const REC_MUSIC_VOL = .55;
const REC_TRACKS = {
  title: {f: 'title', L: 64, gain: 2},             // birdsong, breeze, crowd and a soft lyre, made by tools/audio/ambience.py
  shop: {f: 'shop', L: 95.045333, gain: 1},         // intro 23.5 s
  battle: {f: 'battle', L: 104.191937, gain: 1.1},  // fanfare intro 18.5 s
  final: {f: 'final', L: 102.915167, gain: 1.15},   // intro 27.7 s
  win: {f: 'victory', L: 85.208, gain: 1.3, fade: .03}, // fanfare, then the recap theme loops
  lose: {f: 'defeat', gain: 1},                     // one-shot sting
};
// sound name -> [variants, gain, pitch spread]
const REC_FX = {
  hit: [['punch0', 'punch1', 'punch2'], .62, .07], hitR: [['thud0', 'thud1', 'thud2'], .5, .07], abhit: [['punch1', 'punch2'], .6, .05],
  crit: [['punch0'], .85, .03], shoot: [['whoosh0', 'whoosh1', 'whoosh2'], .3, .08], ko: [['ko'], .75, .03],
  combine: [['combine'], .62, 0], levelup: [['levelup'], .6, 0], buy: [['buy'], .5, .02], coin: [['coin'], .38, .05],
  place: [['place'], .45, .08], wrong: [['wrong'], .55, 0], tick: [['click0', 'click1'], .32, .06], paper: [['paper'], .45, .1],
  horn: [['horn'], .62, 0], reveal: [['reveal'], .6, 0], rally: [['rally'], .5, 0], shuffle: [['paper'], .4, .12],
};
const REC = {raw: {}, buf: {}, fx: {}, cur: null, want: null, fail: false, fxReady: false};

function recFetch(f) {
  if (!REC.raw[f]) REC.raw[f] = fetch('audio/music/' + f + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
  return REC.raw[f];
}
function recDecode(f) {
  if (REC.buf[f]) return Promise.resolve(REC.buf[f]);
  return recFetch(f).then(ab => new Promise((ok, no) => AU.ctx.decodeAudioData(ab.slice(0), ok, no))).then(b => {
    REC.buf[f] = b;
    const keep = new Set([f, REC.cur && REC.cur.f, REC.want && REC_TRACKS[REC.want].f]);
    for (const k of Object.keys(REC.buf)) if (!keep.has(k)) delete REC.buf[k];
    return b; });
}
function recInit() {
  // effects are small: decode them all once
  const names = [...new Set(Object.values(REC_FX).flatMap(v => v[0]))];
  Promise.all(names.map(n => fetch('audio/sfx/' + n + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(ab => new Promise((ok, no) => AU.ctx.decodeAudioData(ab, ok, no))).then(b => { REC.fx[n] = b; }).catch(() => {})))
    .then(() => { REC.fxReady = true; });
  // fetch (not decode) the main cues in the background so switching is quick and works offline
  setTimeout(() => { for (const k of ['shop', 'battle', 'win', 'lose', 'final']) recFetch(REC_TRACKS[k].f).catch(() => {}); }, 4000);
}
// play a recorded effect; false means "use the synthesised one"
function recSfx(n) {
  const e = REC_FX[n]; if (!e || REC.fail) return false;
  const vs = e[0].filter(v => REC.fx[v]); if (!vs.length) return false;
  const a = AU.ctx, t = a.currentTime, src = a.createBufferSource(), g = a.createGain();
  src.buffer = REC.fx[vs[Math.floor(Math.random() * vs.length)]];
  if (e[2]) src.playbackRate.value = 1 + (Math.random() * 2 - 1) * e[2];
  g.gain.value = e[1] * (.9 + Math.random() * .2);
  src.connect(g); g.connect(AU.fx); src.start(t);
  return true;
}
function recCue(state, win) {
  if (state === 'title') return 'title';
  if (state === 'shop' || state === 'intro') return 'shop';
  if (state === 'battle') return typeof lastRound === 'function' && lastRound() ? 'final' : 'battle';
  if (state === 'result') return win ? 'win' : 'lose';
  return null;
}
// switch to the recorded cue for a game state; returns false when the live score should play instead
function recMusic(state, win) {
  if (REC.fail || !AU.ctx) return false;
  const key = recCue(state, win); if (!key) return false;
  const tr = REC_TRACKS[key];
  if (REC.cur && REC.cur.key === key && tr.L) return true;
  REC.want = key;
  recDecode(tr.f).then(b => {
    if (REC.want !== key) return;
    const a = AU.ctx, t = a.currentTime, old = REC.cur;
    if (AU.musicRev) AU.musicRev.gain.setTargetAtTime(0, t, .1); // the files carry their own hall
    const src = a.createBufferSource(), g = a.createGain(); src.buffer = b;
    if (tr.L) { src.loop = true; const end = Math.max(.1, b.duration - .5); src.loopEnd = end; src.loopStart = Math.max(0, end - tr.L); }
    g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(tr.gain * REC_MUSIC_VOL, t, tr.fade || (tr.L ? .4 : .015));
    src.connect(g); g.connect(AU.music); src.start(t);
    if (old) { old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, tr.L ? .45 : .12); try { old.src.stop(t + 2.5); } catch (e) {} }
    REC.cur = {key, f: tr.f, src, g, t0: t, ls: src.loopStart || 0, L: tr.L || 0};
    src.onended = () => { if (REC.cur && REC.cur.src === src) REC.cur = null; };
  }).catch(() => { REC.fail = true; if (AU.musicRev) AU.musicRev.gain.value = .6; AU.state = ''; music(state, win); });
  return true;
}
