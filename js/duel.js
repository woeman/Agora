'use strict';
// =====================================================================
// DUEL — prototype combat form. Instead of everyone striking the nearest
// foe with blades and projectiles, champions pair off into one-to-one
// disputations with the opponent best suited to them, and argue until one
// is persuaded. The winner then turns to the floor and takes on someone new
// or interjects in a neighbouring dispute.
//
// It rides on the real combat code: the damage pipeline, traits, crowns,
// entanglements, motions and the sixty abilities are all unchanged. What
// changes is who argues with whom, how a basic exchange lands, and how much
// is drawn. The simulation stays seeded (only srnd is drawn from), so the
// headless simulator can compare the two forms battle for battle.
//
// Toggle: Settings → Graphics → Combat form (CFG.combat), or DUEL.on in Node.
// =====================================================================
const DUEL = {on: false,
  // matchmaking weights (lower score = better match)
  W_RIVAL: 2.5,     // a historical rival on the other side is sought out
  W_CLASH: .6,      // two champions with documented, opposing views on the motion
  W_LOAD: 1.4,      // a free champion prefers a foe nobody else is already arguing with
  // the exchange
  SECOND: .75,      // an interjection into someone else's dispute lands at 75%
  SWAY: .2,         // the champion winning a dispute argues up to 20% harder
  CLASH: .1,        // a true clash of documented views: both argue 10% harder
  HYPOCRISY: .15,   // against a rival arguing the opposite of their own documented view
  DELAY: .2,        // seconds from the start of an argument to its landing
  EDGE: .3,         // a role arguing against the role it has the measure of argues 30% harder
  CHORUS: .08,      // each ally standing beside a duelist lends 8% (two at most): formation matters
};
// the rhetorical cycle: each role has the measure of the next. Who faces whom is the positioning puzzle.
const ROLE_EDGE = {questioner: 'visionary', visionary: 'bulwark', bulwark: 'agitator', agitator: 'scholar', scholar: 'reformer', reformer: 'questioner'};
const ROLE_EDGE_WHY = {
  questioner: 'Questioners unpick a Visionary’s grand system one premise at a time',
  visionary: 'Visionaries reframe the question and outflank a Bulwark’s fixed position',
  bulwark: 'Bulwarks stand firm while an Agitator’s fury spends itself',
  agitator: 'Agitators drown a Scholar’s footnotes in the roar of the crowd',
  scholar: 'Scholars out-cite a Reformer’s programme, chapter and verse',
  reformer: 'Reformers answer a Questioner’s doubt with what works in practice',
};
const edgeOver = (u, v) => ROLE_EDGE[u.d.r] === v.d.r;
// Duel balance pass. These values were tuned for focus fire; under one-to-one disputes a few champions
// drift far from their cost tier (tools/balance.js --duel). Each entry scales argument strength and
// resolve for the duel form only; classic combat never reads this table.
const DUEL_TUNE = {
  // The Spectacle (expansion, 29 Nov 2026), from 3000-battle duel runs
  baudrillard: {atk: 1.18, hp: 1.2}, rand: {atk: 1.06, hp: 1.06}, barthes: {atk: .9, hp: .92}, watts: {atk: .92, hp: .93}, postman: {atk: 1.04, hp: 1.04},
  wittgenstein: {atk: .92, hp: .94}, marx: {atk: .88, hp: .9}, aquinas: {atk: .89, hp: .9}, locke: {atk: .95, hp: .95}, rousseau: {atk: .88, hp: .9},
  russell: {atk: 1.07, hp: 1.06}, heidegger: {atk: 1.32, hp: 1.22}, luxemburg: {atk: 1.12, hp: 1.1}, smith: {atk: 1.22, hp: 1.16}, mill: {atk: 1.22, hp: 1.16},
  adorno: {atk: .85, hp: .88}, plato: {atk: .87, hp: .9}, kant: {atk: .88, hp: .9}, epicurus: {atk: .95, hp: .95}, spinoza: {atk: 1.07, hp: 1.06},
  gramsci: {atk: .93, hp: .94}, socrates: {atk: .95, hp: .96}, keynes: {atk: .95, hp: .96}, hayek: {atk: 1.15, hp: 1.12}, berkeley: {atk: 1.07, hp: 1.06}, machiavelli: {atk: 1.08, hp: 1.06},
  epictetus: {atk: .95, hp: .95},
  laozi: {atk: 1.2, hp: 1.15},



};
// Classic balance pass (2026-11-29), after champions moved to 1 to 3 traits. Same idea as DUEL_TUNE, for the
// classic form only; duels never read this table.
const CLASSIC_TUNE = {
  marx: {atk: .95, hp: .95}, locke: {atk: .9, hp: .9}, kant: {atk: .72, hp: .76}, wittgenstein: {atk: .87, hp: .87}, plato: {atk: .84, hp: .85}, adorno: {atk: .8, hp: .82}, epictetus: {atk: .93, hp: .93},
  aquinas: {atk: .94, hp: .94}, laozi: {atk: 1.06, hp: 1.06}, spinoza: {atk: 1.06, hp: 1.06}, buddha: {atk: 1.2, hp: 1.2}, smith: {atk: 1.14, hp: 1.14}, hayek: {atk: 1.16, hp: 1.14},
  mill: {atk: 1.2, hp: 1.2}, berkeley: {atk: 1.22, hp: 1.2}, heidegger: {atk: 1.36, hp: 1.28}, russell: {atk: 1.14, hp: 1.12},
  augustine: {atk: 1.06, hp: 1.06},
  machiavelli: {atk: 1.06, hp: 1.06},

};

// ---------------------------------------------------------------- matchmaking
const duelValid = (u, v) => v && !v.dead && !v.bench && !(v.banish > 0) && teamOf(v) !== teamOf(u);
const mutual = (u, v) => v && u.duelT === v && v.duelT === u && duelValid(u, v) && duelValid(v, u);
function duelScore(u, v) {
  let s = cheb(u, v) + Math.hypot(u.x - v.x, u.z - v.z) * .01;
  if (u.rivals && u.rivals.includes(v)) s -= DUEL.W_RIVAL;
  if (u.side && v.side && u.side !== v.side) s -= DUEL.W_CLASH;
  return s;
}
// pair the free champions of both sides, best matches first; anyone left over interjects
function duelMatch() {
  const D = B.duel; D.dirty = false; D.next = B.t + 1;
  const all = alive().filter(u => !(u.banish > 0));
  for (const u of all) if (u.duelT && !mutual(u, u.duelT)) u.duelT = null;
  const free = all.filter(u => !u.duelT);
  const f0 = free.filter(u => teamOf(u) === 0), f1 = free.filter(u => teamOf(u) === 1);
  const cand = []; for (const a of f0) for (const b of f1) cand.push([Math.min(duelScore(a, b), duelScore(b, a)), a.uid * 1000 + b.uid, a, b]);
  cand.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const used = new Set();
  for (const [, , a, b] of cand) { if (used.has(a) || used.has(b)) continue; used.add(a); used.add(b); a.duelT = b; b.duelT = a; a.duelSince = b.duelSince = B.t; D.pairs.push({a, b, sway: 0, pa: 0, pb: 0, t0: B.t}); duelOpen(a, b); }
  // the outnumbered side's spare voices join the dispute where they are most needed and nearest
  const load = new Map(); for (const u of all) if (u.duelT) load.set(u.duelT, (load.get(u.duelT) || 0) + 1);
  for (const u of free) { if (used.has(u)) continue; const foes = all.filter(v => duelValid(u, v)); if (!foes.length) continue;
    let best = null, bs = 1e9; for (const v of foes) { const s = duelScore(u, v) + DUEL.W_LOAD * (load.get(v) || 0) + v.uid * 1e-6; if (s < bs) { bs = s; best = v; } }
    u.duelT = best; u.duelSince = B.t; load.set(best, (load.get(best) || 0) + 1); }
  D.pairs = D.pairs.filter(p => mutual(p.a, p.b));
}
// the pairings a battle would open with, for the planning floor (no simulation state is touched)
function duelPreview(units, motion, side) {
  const list = units.filter(u => !u.bench && !u.dead); const t0 = list.filter(u => u.team === 0), t1 = list.filter(u => u.team === 1);
  const riv = new Set(); if (typeof activeRivalries === 'function') for (const r of activeRivalries(t0.map(u => u.id), t1.map(u => u.id))) { riv.add(r.a + '|' + r.b); riv.add(r.b + '|' + r.a); }
  const sideOf = u => motion && motion.st[u.id] ? motion.st[u.id][0] : null;
  const sc = (u, v) => { let s = Math.max(Math.abs(u.c - v.c), Math.abs(u.r - v.r)) + Math.hypot(u.c - v.c, u.r - v.r) * .01; if (riv.has(u.id + '|' + v.id)) s -= DUEL.W_RIVAL; const a = sideOf(u), b = sideOf(v); if (a && b && a !== b) s -= DUEL.W_CLASH; return s; };
  const cand = []; for (const a of t0) for (const b of t1) cand.push([sc(a, b), a.uid * 1000 + b.uid, a, b]); cand.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const used = new Set(), pairs = [], seconds = [];
  for (const [, , a, b] of cand) { if (used.has(a) || used.has(b)) continue; used.add(a); used.add(b); pairs.push({a, b, edge: edgeOver(a, b) ? a : edgeOver(b, a) ? b : null, rival: riv.has(a.id + '|' + b.id)}); }
  const load = new Map(); for (const p of pairs) { load.set(p.a, 1); load.set(p.b, 1); }
  for (const u of list) { if (used.has(u)) continue; const foes = list.filter(v => v.team !== u.team); let best = null, bs = 1e9; for (const v of foes) { const s2 = sc(u, v) + DUEL.W_LOAD * (load.get(v) || 0) + v.uid * 1e-6; if (s2 < bs) { bs = s2; best = v; } } if (best) { seconds.push({u, v: best}); load.set(best, (load.get(best) || 0) + 1); } }
  return {pairs, seconds};
}
function pairOf(u, v) { for (const p of B.duel.pairs) if ((p.a === u && p.b === v) || (p.a === v && p.b === u)) return p; return null; }
function duelOpen(a, b) { if (typeof duelOpenFx === 'function') duelOpenFx(a, b); }

// ---------------------------------------------------------------- the exchange
function argue(u, t) {
  u.mana = Math.min(u.maxMana, u.mana + (u.mananull > 0 ? 0 : 10 * (B.rule === 'desire' ? 2 : 1) * (u.mslow > 0 ? .6 : 1))); u.exp = (u.exp || 0) + 1;
  const first = !u.firstHit; u.firstHit = true;
  const p = mutual(u, t) ? pairOf(u, t) : null;
  let mul = 1;
  if (!p) { if (u.duelT === t) mul *= DUEL.SECOND; } // an interjection; a scuffle with whoever is in the way lands in full
  else { const mine = p.a === u ? p.sway : -p.sway; if (mine > 0) mul *= 1 + DUEL.SWAY * mine; }
  if (u.side && t.side && u.side !== t.side) mul *= 1 + DUEL.CLASH;
  if (u.conv && t.side && !t.conv) mul *= 1 + DUEL.HYPOCRISY;
  if (p && edgeOver(u, t)) mul *= 1 + DUEL.EDGE;
  if (p) { let ch = 0; for (const v of alliesOf(u)) if (v !== u && cheb(u, v) <= 1 && ++ch >= 2) break; mul *= 1 + DUEL.CHORUS * ch; }
  const dmg = u.atk * mul;
  if (typeof arguePulse === 'function') arguePulse(u, t, !p);
  if (u.rng > 1) sfx('shoot');
  later(DUEL.DELAY, () => { if (u.dead || t.dead) return; const dealt = damage(u, t, dmg, 'atk');
    const qs = rol(u, 'questioner'); if (first && qs && dealt > 0) { stun(t, [0, 1, 1.6, 2.2][qs]); const [x, y, z] = wpos(t, 1.5); glyphs(x, y, z, ['?'], '#d8c0ff', 1, {s: .4, vy: .6, life: 1}); sfx('question'); }
    const sc = rol(u, 'scholar'); if (sc >= 2 && dealt > 0) for (const v of nbrs(t, enemiesOf(u))) damage(u, v, dmg * (sc >= 3 ? .5 : .3), 'atk', {quiet: false});
    if (p && dealt > 0) { if (p.a === u) p.pa += dealt / t.maxHp; else p.pb += dealt / t.maxHp; p.sway = clamp((p.pa - p.pb) * 2, -1, 1); }
    sfx(u.rng <= 1 ? 'hit' : 'hitR'); });
}

// ---------------------------------------------------------------- hooks into the real combat code
const CLASSIC = {startBattle, battleStep, findTarget, attack, ko, launch};
startBattle = function (units, motion, side, seed) {
  if (typeof CFG !== 'undefined' && CFG.combat) DUEL.on = CFG.combat === 'duel' && !(typeof parlOn === 'function' && parlOn()); // Parliament keeps its benches: no duels
  CLASSIC.startBattle(units, motion, side, seed);
  B.duelMode = DUEL.on; B.duel = {pairs: [], dirty: true, next: 0, opened: 0};
  for (const u of units) { u.duelT = null; u.duelSince = 0; }
  for (const u of units) { const k = (DUEL.on ? DUEL_TUNE : CLASSIC_TUNE)[u.id]; if (!k || u.bench) continue; u.atk *= k.atk; u.maxHp *= k.hp; u.hp *= k.hp; u.hpLag = u.hp; }
  if (DUEL.on) { duelMatch(); if (typeof duelTiesFx === 'function') duelTiesFx(); }
};
battleStep = function (dt) {
  if (B.duelMode && !B.over) { const D = B.duel;
    if (!D.dirty) for (const u of B.units) { if (u.dead || u.bench) continue; if (u.duelT && !duelValid(u, u.duelT)) { D.dirty = true; break; } if (!u.duelT && !(u.banish > 0)) { D.dirty = true; break; } }
    if (D.dirty || B.t >= D.next) duelMatch(); }
  CLASSIC.battleStep(dt);
};
// the pairing says who a champion means to argue with; whoever stands in the way gets dealt with first (TFT's
// nearest-target rule), so a frontline really does screen its backline. Divers reach the back through their moves.
findTarget = function (u) {
  if (!B.duelMode) return CLASSIC.findTarget(u);
  if (u.taunt && u.taunt.t > 0 && !u.taunt.by.dead) return u.taunt.by;
  const d = duelValid(u, u.duelT) ? u.duelT : null;
  if (d && cheb(u, d) <= u.rng) return d;
  const pool = enemiesOf(u); if (!pool.length) return d;
  const n = nearestTo(u, pool); if (!d) return n;
  return cheb(u, n) < cheb(u, d) ? n : d;
};
attack = function (u, t) { if (!B.duelMode) return CLASSIC.attack(u, t); argue(u, t); };
ko = function (u, src) { const was = u.dead; CLASSIC.ko(u, src); if (B.duelMode && !was && u.dead) { B.duel.dirty = true; if (typeof duelFallFx === 'function') duelFallFx(u); } };
// an ability's projectile becomes a line of argument: the hit lands at the same simulated instant either way
launch = function (o) {
  if (!B.duelMode) return CLASSIC.launch(o);
  const a = o.from, b = o.to; const dist = Math.hypot(b[0] - a[0], b[2] - a[2]) || .1; const dur = o.dur || dist / (o.sp || 9);
  if (o.hit) later(dur, o.hit); if (typeof argueLine === 'function') argueLine(a, b, o.col || (o.src && FACTIONS[o.src.d.f].col) || '#f0e6d0', dur);
};

// ---------------------------------------------------------------- presentation (browser only)
if (typeof document !== 'undefined') {
  const dampOn = () => DUEL.on && B.duelMode && typeof S !== 'undefined' && S.mode === 'battle';
  const KEEP_PART = new Set(['glyph', 'coin', 'paper', 'feather', 'petal']);
  const KEEP_GFX = new Set(['soul', 'column']);
  let pn = 0;
  const wrap = (name, fn) => { const orig = globalThis[name]; if (typeof orig !== 'function') return; globalThis[name] = fn(orig); };
  // the duel form draws a fraction of the particles, no impact shells, waves, debris or dynamic lights, and gentler shake
  for (const n of ['burst', 'sparks', 'dirSparks', 'smoke', 'debris', 'light', 'impactFrame']) wrap(n, o => function () { if (dampOn()) return; return o.apply(this, arguments); });
  wrap('part', o => function (p) { if (dampOn() && !KEEP_PART.has(p.k) && (pn++ % 4)) return p; return o.apply(this, arguments); });
  // the marks of a brawl (slashes, scorch, cracks, hammers, boulders, bolts) have no place in a disputation; symbolic scenes stay
  const BRAWL = new Set(['slash', 'scorch', 'crack', 'hammer', 'boulder', 'bolt', 'axes', 'static']);
  wrap('fxAdd', o => function (e) { if (dampOn() && e && BRAWL.has(e.k) && !e.strike) return; return o.apply(this, arguments); });
  wrap('gfx', o => function (g) { if (dampOn() && !KEEP_GFX.has(g.k)) return; return o.apply(this, arguments); });
  wrap('num', o => function (x, y, z, txt, col, opt) { if (dampOn() && opt && opt.size === .8 && !opt.crit) return; if (dampOn() && typeof txt === 'string') { txt = txt.replace(/!+$/, ''); return o.call(this, x, y, z, txt, col, opt); } return o.apply(this, arguments); }); // no exclamation marks in a disputation // ordinary exchanges show on the bars and the bead, not as numbers
  wrap('shake', o => function (a) { return o.call(this, dampOn() ? a * .08 : a); });
  wrap('flash', o => function (col, a, life) { return o.call(this, col, dampOn() ? (a || .2) * .2 : a, life); });
  // a cast is a rhetorical move: a ring on the floor, the move's name, and the voice rising
  wrap('castFx', o => function (u) { if (!dampOn()) return o.apply(this, arguments); const col = FACTIONS[u.d.f].col;
    fxAdd({k: 'ring', x: u.x, z: u.z, r0: .3, r1: .9, col, life: .9, w: .025}); dfx({k: 'oratory', u, col, life: .9}); sfx('cast', u.d.f); arenaEvent('cast', {u}); });

  // the duel's own marks are drawn straight onto the canvas, outside the bloom pass, on simulated time
  // (an argument's glow lands exactly when its blow does, at any speed or slow-motion)
  const DFX = []; const dfx = o => { o.born = B.t; o.t = 0; DFX.push(o); };
  const RHET = ['∴', '?', '¬', '⊢', '≠', '!', '∵', '⇒'];
  // a restrained palette: pale silver-blue for your side, muted vermilion for theirs, gilt for the cord between them
  const sideCol = u => teamOf(u) === 0 ? '#b9d2e6' : '#e0a894'; const GILT = '#e6cf9a';
  const HEAD = 1.3;
  // a line of argument is an arc from one speaker over to the other, so it reads even when they stand side by side
  function arc(u, v, h = HEAD) { const a = proj(u.x, (u.fy || 0) + h, u.z), b = proj(v.x, (v.fy || 0) + h, v.z); const d = Math.hypot(u.x - v.x, u.z - v.z);
    const sd = (Math.min(u.uid, v.uid) % 2 ? 1 : -1) * (u.uid < v.uid ? 1 : -1), off = clamp(d * .35, .3, .9) * sd; const nx = d ? -(v.z - u.z) / d : 1, nz = d ? (v.x - u.x) / d : 0; // bow sideways so a head-on pair still reads as a curve
    const c = proj((u.x + v.x) / 2 + nx * off, Math.max(u.fy || 0, v.fy || 0) + h + .35, (u.z + v.z) / 2 + nz * off); return [a, c, b]; }
  const at = ([a, c, b], t) => { const m = 1 - t; return [m * m * a[0] + 2 * m * t * c[0] + t * t * b[0], m * m * a[1] + 2 * m * t * c[1] + t * t * b[1], lerp(a[2], b[2], t)]; };
  const stroke = (g, [a, c, b]) => { g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(c[0], c[1], b[0], b[1]); g.stroke(); };
  globalThis.duelTiesFx = () => { DFX.length = 0; };
  globalThis.duelDrawGround = g => {};
  globalThis.duelDrawTop = g => {
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.setLineDash([]); g.shadowBlur = 0;
    if ((S.mode === 'shop' || S.mode === 'intro') && CFG.combat === 'duel' && S.form !== 'parliament') { duelPreviewDraw(g); return; }
    if (!B.duelMode || !B.duel) return;
    if (B.on) drawTies(g);
    for (let i = DFX.length - 1; i >= 0; i--) { const f = DFX[i]; f.t = B.t - f.born; const k = f.t / f.life;
      if (k >= 1 || !B.on) { DFX.splice(i, 1); continue; } const fade = k < .12 ? k / .12 : 1 - Math.max(0, (k - .6) / .4); g.globalAlpha = 1; FXDRAW[f.k](g, f, k, fade); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.setLineDash([]); };
  globalThis.duelOpenFx = (a, b) => { if (B.t < .05) return; dfx({k: 'duelOpen', a, b, life: 1.1}); };
  globalThis.duelFallFx = u => { fxAdd({k: 'ring', x: u.x, z: u.z, r0: .2, r1: .8, col: '#d8ccb4', life: 1.2, w: .025}); }; // a persuaded thinker yields quietly
  globalThis.arguePulse = (u, t, second) => { dfx({k: 'argue', a: u, b: t, col: sideCol(u), second, life: DUEL.DELAY + .08, glyph: RHET[Math.floor(rnd() * RHET.length)]});
    // close-range thinkers make their point physically: a strike lands on the rival as the argument does (presentation only)
    if (u.rng <= 1) fxAdd({k: 'wait', life: DUEL.DELAY + .02, tick: f => { if (f.done || f.t < DUEL.DELAY) return; f.done = 1; if (t.dead) return;
      const p = wpos(t, .75), dx = t.x - u.x, dz = t.z - u.z, l = Math.hypot(dx, dz) || 1, col = sideCol(u);
      fxAdd({k: 'slash', strike: true, p, col, life: .3, r: .6, rot: rr(-.5, .5), a0: rr(-3, -1.8)}); if (typeof dirSparks === 'function') dirSparks(p[0], p[1], p[2], dx / l, dz / l, col, 7, 4); }}); };
  globalThis.argueLine = (a, b, col, dur) => { dfx({k: 'argueLine', a, b, col, life: dur + .15, dur}); };

  function drawTies(g) {
    g.globalCompositeOperation = 'source-over'; g.lineCap = 'round';
    for (const u of B.units) { if (u.dead || u.bench || !u.duelT || u.duelT.dead) continue; const v = u.duelT; const mu = mutual(u, v); if (mu && u.uid > v.uid) continue;
      const A = arc(u, v); const k = (A[0][2] + A[2][2]) / 2;
      if (mu) { // a dispute: a cord in both sides' colours, with a bead pushed toward whoever is losing
        const gr = g.createLinearGradient(A[0][0], A[0][1], A[2][0], A[2][1]); gr.addColorStop(0, rgba(sideCol(u), .55)); gr.addColorStop(.5, rgba(GILT, .6)); gr.addColorStop(1, rgba(sideCol(v), .55));
        g.setLineDash([]); g.strokeStyle = 'rgba(8,6,10,.28)'; g.lineWidth = Math.max(2, k * .022); stroke(g, A); g.strokeStyle = gr; g.lineWidth = Math.max(1, k * .01); stroke(g, A);
        const pr = pairOf(u, v); const sw = pr ? (pr.a === u ? pr.sway : -pr.sway) : 0; const [bx, by] = at(A, .5 + sw * .4); // u winning moves the balance toward v
        const r = Math.max(2.6, k * .03); g.fillStyle = Math.abs(sw) < .05 ? GILT : sw > 0 ? sideCol(u) : sideCol(v); g.strokeStyle = 'rgba(8,6,10,.55)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(bx, by - r * 1.3); g.lineTo(bx + r * .8, by); g.lineTo(bx, by + r * 1.3); g.lineTo(bx - r * .8, by); g.closePath(); g.fill(); g.stroke();
      } else { // an interjection: a thin dashed arc from the second
        g.setLineDash([2, 7]); g.strokeStyle = rgba(sideCol(u), .4); g.lineWidth = Math.max(1, k * .008); stroke(g, A); g.setLineDash([]); }
    }
  }
  FXDRAW.argue = (g, f, k) => { // a point carried across: a small mote of light travels the arc, trailing a fine thread
    if (f.a.dead || f.b.dead) return; const A = arc(f.a, f.b); const t = Math.min(1, k * 1.1), t0 = Math.max(0, t - .28); const [sx, sy, s] = at(A, t);
    g.globalCompositeOperation = 'source-over'; g.lineCap = 'round'; g.strokeStyle = rgba(f.col, (f.second ? .25 : .45) * (1 - Math.max(0, (t - .8) / .2))); g.lineWidth = Math.max(1, s * .008);
    g.beginPath(); for (let i = 0; i <= 8; i++) { const q = at(A, t0 + (t - t0) * i / 8); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = f.second ? .4 : .7; const r = s * (f.second ? .022 : .032); g.drawImage(glowSpr(f.col), sx - r * 2, sy - r * 2, r * 4, r * 4);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  FXDRAW.argueLine = (g, f, k) => { const t = Math.min(1, f.t / Math.max(.05, f.dur)); const a = f.a, b = f.b; const hx = lerp(a[0], b[0], t), hy = lerp(a[1], b[1], t), hz = lerp(a[2], b[2], t);
    const p = proj(...a), q = proj(hx, hy, hz); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .45 * (1 - Math.max(0, (k - .8) / .2)); g.strokeStyle = f.col; g.lineCap = 'round'; g.lineWidth = Math.max(1, q[2] * .01); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    g.drawImage(glowSpr(f.col), q[0] - q[2] * .05, q[1] - q[2] * .05, q[2] * .1, q[2] * .1); g.globalAlpha = 1; };
  FXDRAW.oratory = (g, f, k, fade) => { const u = f.u; if (u.dead) return; const [sx, sy, s] = proj(u.x, (u.fy || 0) + 1.5, u.z); g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 2; i++) { const r = s * (.17 + i * .07 + k * .08); g.strokeStyle = rgba(f.col, (.5 - i * .22) * fade); g.lineWidth = 1; g.beginPath(); g.arc(sx, sy, r, -Math.PI * .72, -Math.PI * .28); g.stroke(); } };
  FXDRAW.duelOpen = (g, f, k, fade) => { const a = f.a, b = f.b; if (a.dead || b.dead) return; const [sx, sy, s] = at(arc(a, b), .5);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = fade; g.font = `italic 500 ${Math.max(10, Math.round(s * .085))}px 'Cormorant Garamond', Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'bottom';
    const txt = a.d.short + ' and ' + b.d.short; g.lineWidth = 3; g.strokeStyle = 'rgba(8,6,10,.6)'; g.strokeText(txt, sx, sy - 6 - k * 4); g.fillStyle = '#e6dcc6'; g.fillText(txt, sx, sy - 6 - k * 4); g.globalAlpha = 1; };

  // planning: show who will open against whom, so placement becomes the puzzle
  globalThis.duelPreviewDraw = g => {
    if (!B.units || !B.units.length || typeof motion !== 'function') return; const pv = duelPreview(B.units, motion(), S.side);
    g.save(); g.globalCompositeOperation = 'source-over'; g.lineCap = 'round';
    for (const {a, b, edge, rival} of pv.pairs) { if (IN.drag && IN.drag.moved && (IN.drag.u === a || IN.drag.u === b)) continue; const A = arc(a, b); const k = (A[0][2] + A[2][2]) / 2;
      g.setLineDash([7, 6]); g.lineDashOffset = -R.t * 14; g.strokeStyle = 'rgba(8,6,10,.4)'; g.lineWidth = Math.max(3, k * .045); stroke(g, A);
      g.strokeStyle = rival ? 'rgba(255,214,120,.95)' : 'rgba(239,228,207,.75)'; g.lineWidth = Math.max(1.6, k * .024); stroke(g, A); g.setLineDash([]);
      if (edge) { const e = edge === a ? 0 : 1; const p = at(A, e ? .7 : .3), q = at(A, e ? .62 : .38); const ang = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI * 0; const r = Math.max(5, k * .07);
        g.fillStyle = edge.team === 0 ? '#9fd0ff' : '#ff9f86'; g.strokeStyle = 'rgba(8,6,10,.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p[0] + Math.cos(ang) * r, p[1] + Math.sin(ang) * r); g.lineTo(p[0] + Math.cos(ang + 2.5) * r, p[1] + Math.sin(ang + 2.5) * r); g.lineTo(p[0] + Math.cos(ang - 2.5) * r, p[1] + Math.sin(ang - 2.5) * r); g.closePath(); g.stroke(); g.fill(); }
      if (rival) { const [mx, my] = at(A, .5); g.font = `700 ${Math.max(10, Math.round(k * .1))}px Cinzel, serif`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = 3; g.strokeStyle = 'rgba(8,6,10,.7)'; g.strokeText('rivals', mx, my - 4); g.fillStyle = '#ffd678'; g.fillText('rivals', mx, my - 4); } }
    for (const {u, v} of pv.seconds) { const A = arc(u, v); g.setLineDash([2, 6]); g.strokeStyle = 'rgba(239,228,207,.4)'; g.lineWidth = 1.2; stroke(g, A); g.setLineDash([]); }
    g.restore(); };
}
