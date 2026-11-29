'use strict';
// =====================================================================
// PAN FLUTE — a soft, breathy descant played live over the recorded title waltz (audio/music/title.mp3,
// 150 bpm in 3/4, 32 bars in G). It follows the waltz's chords and is scheduled against the recorded loop's
// own clock, so it stays in time across loops. Synthesised in Web Audio: a sine with a touch of its octave,
// a puff of filtered breath on each note, a little scoop into the pitch, a late vibrato and a soft echo.
// =====================================================================
const PF_BEAT = 60 / 150;
const PF_LIVE = false; // the descant is now baked into audio/music/title.mp3 (rendered from this file); true plays it live as well
const PF_VOL = .3; // loud enough to sit clearly on top of the mastered waltz, even on a phone speaker
const PF_PROG = ['G2M', 'D3M', 'E3m', 'C3M', 'G2M', 'A2m', 'D3M', 'D3d7', 'G2M', 'B2d7', 'E3m', 'C3M', 'A2m', 'D3M', 'G2M', 'G2M',
  'C3M', 'D3M', 'B2m', 'E3m', 'A2m', 'D3M', 'G2M', 'E3d7', 'A2m', 'D3M', 'B2m', 'E3m', 'C3M', 'D3M', 'G2M', 'D3d7'];
const PF_NOTE = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
function pfChord(c) { const m = /^([A-G])(\d)(M|m|d7)$/.exec(c), r = PF_NOTE[m[1]] + 12 * (+m[2] + 1); return ({M: [0, 4, 7], m: [0, 3, 7], d7: [0, 4, 7, 10]})[m[3]].map(i => r + i); }
// the descant, written by hand against the waltz's chords: a long note on each odd bar's downbeat, a shorter answer
// on the next bar, sighs at the ends of phrases, and silence while the recorded flute climbs (bars 24 to 29)
const PF_SCORE = (() => {
  const P = [[0, 83, 81], [2, 79, 76], [4, 83, 84], [6, 86, 84], [8, 83, 81], [10, 79, 76], [12, 81, 78], [14, 79, null],
    [16, 84, 81], [18, 83, 79], [20, 81, 78], [22, 79, 80], [30, 79, 78]], out = [];
  for (const [bar, a, b] of P) { const b0 = bar * 3; out.push({b: b0, d: 3.3, p: a, v: 1}); if (b != null) out.push({b: b0 + 3.5, d: 2.2, p: b, v: .75}); }
  for (const [b0, ps] of [[46.6, [83, 81, 79]]]) ps.forEach((p, i) => out.push({b: b0 - 1.1 + i * .36, d: i === 2 ? .9 : .32, p, v: .55}));
  out.push({b: 95.5, d: .45, p: 81, v: .55}); // a pickup back into the top of the loop
  return out;
})();
const PFL = {timer: 0, done: new Set(), bus: null, noise: null, on: false};
function pfBus(a) {
  if (PFL.bus) return PFL.bus;
  const out = a.createGain(); out.gain.value = PF_VOL;
  const dly = a.createDelay(1), fb = a.createGain(), lp = a.createBiquadFilter(); dly.delayTime.value = PF_BEAT * .75; fb.gain.value = .28; lp.type = 'lowpass'; lp.frequency.value = 2600;
  out.connect(AU.music); out.connect(dly); dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(AU.music);
  const len = a.sampleRate * 1.5, nb = a.createBuffer(1, len, a.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  PFL.noise = nb; return (PFL.bus = out);
}
function pfNote(a, t, dur, midi, vel) {
  const bus = pfBus(a), f = 440 * 2 ** ((midi - 69) / 12), end = t + dur, g = a.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + .07); g.gain.setTargetAtTime(vel * .8, t + .07, .3); g.gain.setTargetAtTime(0, end - .05, .09);
  const o = a.createOscillator(), o2 = a.createOscillator(), g2 = a.createGain(); o.type = 'sine'; o2.type = 'sine'; g2.gain.value = .22;
  o.frequency.setValueAtTime(f * .985, t); o.frequency.exponentialRampToValueAtTime(f, t + .09); o2.frequency.setValueAtTime(f * 2 * .985, t); o2.frequency.exponentialRampToValueAtTime(f * 2, t + .09);
  if (dur > .8) { const lfo = a.createOscillator(), ld = a.createGain(); lfo.frequency.value = 5.2; ld.gain.setValueAtTime(0, t); ld.gain.linearRampToValueAtTime(f * .006, t + .6); lfo.connect(ld); ld.connect(o.frequency); lfo.start(t); lfo.stop(end + .4); }
  const o3 = a.createOscillator(), g3 = a.createGain(); o3.type = 'sine'; o3.frequency.value = f * 3; g3.gain.value = .06; o3.connect(g3); g3.connect(g); o3.start(t); o3.stop(end + .5);
  o.connect(g); o2.connect(g2); g2.connect(g); g.connect(bus);
  // the breath: a chiff at the start and a little air under the note
  const n = a.createBufferSource(), bp = a.createBiquadFilter(), ng = a.createGain(); n.buffer = PFL.noise; bp.type = 'bandpass'; bp.frequency.value = f * 1.5; bp.Q.value = 1.6;
  ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(vel * .5, t + .02); ng.gain.setTargetAtTime(vel * .07, t + .03, .06); ng.gain.setTargetAtTime(0, end - .05, .08);
  n.connect(bp); bp.connect(ng); ng.connect(bus);
  for (const s of [o, o2]) { s.start(t); s.stop(end + .5); } n.start(t, Math.random() * .5); n.stop(end + .5);
}
function pfTick() {
  if (!PF_LIVE) return;
  let c = typeof REC !== 'undefined' && REC.cur; const a = typeof AU !== 'undefined' && AU.ctx;
  const title = a && a.state === 'running' && typeof S !== 'undefined' && S.mode === 'title' && S.sound !== false;
  // in time with the recorded waltz when it is playing; otherwise (still loading, or the live fallback score) on a clock of its own
  let clk = c && c.key === 'title' && c.L ? c : null;
  if (title && !clk && (typeof REC === 'undefined' || REC.fail || !REC.want || REC.want !== 'title' || Date.now() - (PFL.wantAt || (PFL.wantAt = Date.now())) > 4000)) clk = PFL.own || (PFL.own = {t0: a.currentTime + .2, ls: 0, L: 96 * PF_BEAT});
  if (!title) { PFL.own = null; PFL.wantAt = 0; }
  const live = title && clk;
  if (!live) { if (PFL.bus && PFL.on && a) { PFL.bus.gain.setTargetAtTime(0, a.currentTime, .25); PFL.on = false; } return; }
  if (!PFL.on) { pfBus(a).gain.setTargetAtTime(PF_VOL, a.currentTime, .4); PFL.on = true; }
  if (clk === c && PFL.own) PFL.own = null;
  if (PFL.cur !== clk) { PFL.cur = clk; PFL.done = new Set(); }
  const now = a.currentTime, ahead = now + .6, base = clk.t0 + clk.ls; c = clk;
  for (let i = 0; i < PF_SCORE.length; i++) { const x = PF_SCORE[i], s = x.b * PF_BEAT;
    const k0 = Math.max(0, Math.floor((now - base - s) / c.L)); for (let k = k0; k <= k0 + 1; k++) { const t = base + s + k * c.L, key = i + ':' + k;
      if (t >= now - .02 && t < ahead && !PFL.done.has(key)) { PFL.done.add(key); pfNote(a, Math.max(now, t), x.d * PF_BEAT, x.p, x.v); } } }
  if (PFL.done.size > 400) PFL.done = new Set([...PFL.done].slice(-100));
}
if (typeof window !== 'undefined') PFL.timer = setInterval(pfTick, 120);
