'use strict';
// =====================================================================
// PARLIAMENT — a prototype form (S.form === 'parliament')
//
// The philosophers sit on facing benches across a chamber floor, the motion's Ayes on one side and its Noes
// on the other. Nobody crosses the floor: every argument is a spell cast from the hands, coloured by the
// thinker's cost tier, and a persuaded member sinks back onto the bench instead of vanishing.
//
// Everything here is gated on the form. The other forms never call these functions, or call them only behind
// a check of B.parl / parlOn(), so their simulation and presentation are untouched.
// =====================================================================
function parlOn() { return typeof S !== 'undefined' && S.form === 'parliament'; }
// the first time the House sits, its how-to sheet (bestiary/modes/js/agora/tutorial.js and parl-howto.js); ?tut=0 turns it off
function parlTeach() {
  const T = window.AgoraTut; if (!parlOn() || !T || !window.AgoraParlHowto || /[?&]tut=0/.test(location.search) || T.seen('howto-parliament')) return;
  setTimeout(() => !T.busy() && !T.seen('howto-parliament') && T.deck(window.AgoraParlHowto, {title: 'Parliament · how to play', key: 'howto-parliament', done: 'To the House'}), 500);
}

// spell colours by cost tier, the shop's cost colours (COSTC in ui.js) lifted a little so they read as light
const PARL_TIERC = ['#ffffff', '#dfe6ee', '#3dff86', '#4a9bff', '#b85cff', '#ffc21a'];
const parlCol = u => PARL_TIERC[(u && u.d && u.d.c) || 1] || '#ffffff';

// ---------------------------------------------------------------- the chamber
// seats: four tiers a side, the front bench nearest the floor, each tier a step higher than the one before
const PARL_FRONT = 1.15, PARL_STEP = .72, PARL_RISE = .16;
function parlTier(u) { const r = u.r; return u.team === 0 ? r - HALF : HALF - 1 - r; } // 0 front bench … 3 back bench (rival rows mirror)
function parlSeat(u) { const k = clamp(parlTier(u), 0, HALF - 1), s = u.team === 0 ? 1 : -1; return {x: cellX(u.c), z: s * (PARL_FRONT + k * PARL_STEP), fy: k * PARL_RISE + .02 - PED_H}; } // fy: feet on the bench top (figPose adds the plinth's height, and there is no plinth)

// draw the chamber onto the arena's cached floor layer (buildArena calls this in parliament only)
function parlDrawChamber(g) {
  const W = 4.1, poly = (pts, fill, stroke) => { g.beginPath(); pts.forEach((p, i) => { const q = proj(...p); g[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } };
  // the floor of the House: dark oak boards, a worn green carpet down the middle
  poly([[-W, 0, -FLOORZ], [W, 0, -FLOORZ], [W, 0, FLOORZ], [-W, 0, FLOORZ]], 'rgba(34,24,16,.82)');
  for (let i = -8; i <= 8; i++) { const x = i * .5; g.lineWidth = 1; poly([[x, 0, -FLOORZ], [x, 0, FLOORZ]], null, 'rgba(0,0,0,.25)'); }
  poly([[-W + .2, 0, -.95], [W - .2, 0, -.95], [W - .2, 0, .95], [-W + .2, 0, .95]], 'rgba(28,78,48,.92)');
  // the two red lines, a little more than two swords' lengths apart: nobody steps over them
  g.lineWidth = 3; for (const z of [-.8, .8]) poly([[-W + .3, 0, z], [W - .3, 0, z]], null, 'rgba(210,40,40,.95)');
  // the Table of the House with its two despatch boxes, and the Speaker's chair at the head of the floor
  poly([[-1.1, .02, -.32], [1.1, .02, -.32], [1.1, .02, .32], [-1.1, .02, .32]], '#3a2616', 'rgba(255,220,160,.25)');
  for (const z of [-.2, .2]) poly([[-.22, .03, z - .08], [.22, .03, z - .08], [.22, .03, z + .08], [-.22, .03, z + .08]], '#7a5a2a');
  const sx = -W + .25; // the Speaker's chair: a canopied seat at the head of the floor
  poly([[sx - .25, 0, -.3], [sx + .25, 0, -.3], [sx + .25, 0, .3], [sx - .25, 0, .3]], '#2a1a10');
  poly([[sx - .2, 0, -.26], [sx - .2, 1.4, -.26], [sx - .2, 1.4, .26], [sx - .2, 0, .26]], '#4a2e18', 'rgba(255,215,140,.35)');
  poly([[sx - .26, 1.4, -.32], [sx + .2, 1.55, -.32], [sx + .2, 1.55, .32], [sx - .26, 1.4, .32]], '#5c3a1c', 'rgba(255,215,140,.45)');
  poly([[sx - .18, .45, -.22], [sx + .18, .45, -.22], [sx + .18, .45, .22], [sx - .18, .45, .22]], '#1f5a36');
  // the benches: green leather on oak, a tier for each row, the backs facing the walls
  for (const s of [1, -1]) for (let k = 0; k < HALF; k++) {
    const z = s * (PARL_FRONT + k * PARL_STEP), y = k * PARL_RISE, zf = z - s * .3, zb = z + s * .3, top = y + .02;
    // the riser of this tier, from the one in front
    poly([[-W, top, zf], [W, top, zf], [W, y - PARL_RISE + .02, zf], [-W, y - PARL_RISE + .02, zf]], k ? '#2a1d12' : '#21160d');
    poly([[-W, top, zf], [W, top, zf], [W, top, zb], [-W, top, zb]], k % 2 ? '#2d6a45' : '#2a6341', 'rgba(150,230,170,.18)');
    // studded leather: a seam every seat
    g.lineWidth = 1; for (let c = 0; c <= COLS; c++) { const x = cellX(c) - .5; poly([[x, top, zf], [x, top, zb]], null, 'rgba(8,30,18,.6)'); }
    poly([[-W, top, zf], [W, top, zf]], null, 'rgba(190,255,210,.3)');
  }
  // the far benches' tall green backs and the oak panelling behind the back row; the near side's backs face the camera and are left off
  for (let k = 0; k < HALF; k++) {
    const z = -(PARL_FRONT + k * PARL_STEP) - .3, top = k * PARL_RISE + .02, h = .3;
    poly([[-W, top, z], [W, top, z], [W, top + h, z], [-W, top + h, z]], k % 2 ? '#24573a' : '#215236', 'rgba(170,240,190,.25)');
    g.lineWidth = 1; for (let c = 0; c <= COLS; c++) { const x = cellX(c) - .5; poly([[x, top, z], [x, top + h, z]], null, 'rgba(8,30,18,.55)'); }
    poly([[-W, top + h, z], [W, top + h, z]], null, 'rgba(232,192,96,.55)');
  }
  { const z = -(PARL_FRONT + (HALF - 1) * PARL_STEP) - .34, y0 = (HALF - 1) * PARL_RISE + .32, H = 1.05;
    poly([[-W - .2, y0, z], [W + .2, y0, z], [W + .2, y0 + H, z], [-W - .2, y0 + H, z]], '#3a2616', 'rgba(255,215,140,.3)');
    for (let i = -4; i <= 4; i++) { const x = i * .9; poly([[x - .38, y0 + .12, z], [x + .38, y0 + .12, z], [x + .38, y0 + H - .14, z], [x - .38, y0 + H - .14, z]], 'rgba(70,44,24,.9)', 'rgba(255,215,140,.22)'); }
    poly([[-W - .2, y0 + H, z], [W + .2, y0 + H, z]], null, 'rgba(232,192,96,.7)'); }
  // the dispatch-box brass and a mace on the table
  const m0 = proj(-.7, .05, 0), m1 = proj(.7, .05, 0); g.strokeStyle = '#e8c060'; g.lineWidth = 3; g.beginPath(); g.moveTo(m0[0], m0[1]); g.lineTo(m1[0], m1[1]); g.stroke();
}

// ---------------------------------------------------------------- the shop: your side's thinkers and the crossbenches
// a crowd for your side: thinkers recorded on the other side of the motion are replaced by one of the same cost
// who is on your side or on neither (a crossbencher)
function parlOk(id, m, side) { const st = m && m.st[id]; return !st || st[0] === side; }
function parlFilterShop(shop, m, side, r = rnd) {
  return shop.map(id => { if (!id || parlOk(id, m, side)) return id; const c = CHM[id].c;
    let ids = CH.filter(x => x.c === c && parlOk(x.id, m, side) && poolLeft(x.id) > 0).map(x => x.id); if (!ids.length) ids = CH.filter(x => x.c <= c && parlOk(x.id, m, side)).map(x => x.id);
    if (!ids.length) return id; const mine = ids.filter(x => m.st[x]); const pool = mine.length && r() < .6 ? mine : ids; return pool[Math.floor(r() * pool.length)]; });
}

// a crossbencher (no recorded view on this motion) is harder to whip: they cost one obol more to bring in
function parlCross(id) { const m = typeof motion === 'function' ? motion() : null; return parlOn() && !!m && !m.st[id]; }
function shopPrice(id) { const c = CHM[id].c; return parlCross(id) ? c + 1 : c; }

// ---------------------------------------------------------------- casting: the pose, and the hand the spell leaves
// four ways of casting, one per thinker (by a hash of the id): a one-hand thrust, a two-hand push, a raised palm, a point
const PARL_POSES = ['thrust', 'push', 'palm', 'point'];
const parlPose = u => PARL_POSES[hashStr(u.id) % 4];
// which arm makes the case: the one the figure already gestures with, else the right
function parlArm(u, f) { const sp = (f && f.pose) || FIGSPEC[u.id] || {}; const act = ['gesture', 'point', 'raise', 'fist', 'orb', 'staff', 'sword', 'lantern']; return act.includes(sp.R) ? 0 : act.includes(sp.L) ? 1 : 0; }
// bend the figurine's arms for a cast (castT) or an argument (lunge); out is figAnim's result
function parlAnim(u, f, out) {
  const kc = u.castT > 0 ? Math.sin(Math.PI * clamp(u.castT / .5, 0, 1)) : 0, kl = u.lunge > 0 ? Math.sin(Math.PI * (1 - u.lunge)) * .8 : 0, k = Math.max(kc, kl); if (k <= 0) return out;
  const a = parlArm(u, f), o = 1 - a, sgn = a ? 1 : -1, P = parlPose(u);
  // undo the generic cast flourish (both arms up and out) and the generic lunge swing; the pose below replaces them
  if (kc > 0) { out.a[0][0] += kc * .95; out.a[0][1] += kc * .7; out.a[1][0] += kc * .95; out.a[1][1] -= kc * .7; out.h[1] += kc * .3; }
  if (P === 'thrust') { out.a[a][0] -= k * 1.5; out.a[a][1] -= sgn * k * .18; out.a[o][0] -= k * .25; }
  else if (P === 'push') { for (const i of [0, 1]) { out.a[i][0] -= k * 1.35; out.a[i][1] -= (i ? 1 : -1) * k * .28; } }
  else if (P === 'palm') { out.a[a][0] -= k * 2.35; out.a[a][1] += sgn * k * .25; out.a[o][0] -= k * .35; out.h[1] -= k * .15; }
  else { out.a[a][0] -= k * 1.6; out.a[a][1] -= sgn * k * .3; out.h[1] += k * .05; }
  return out;
}
// the world position of the casting hand (both hands' midpoint for a push), or null without a 3D figure
function parlHand(u) {
  try {
    if (!G.ok || !u) return null;
    const m = typeof skModel === 'function' && skModel(u.id, G.main);
    if (m && m.W) { const p = figPose(u), sc = STAGE_SCALE[(u.star || 1) - 1], M = skMatrix(m, p.x, p.y, p.z, p.yaw, 0, p.roll, sc);
      const js = m.F.H.joints, hands = ['RightHand', 'LeftHand'].map(n => js.findIndex(j => j.name === n)).filter(j => j >= 0); if (!hands.length) return null;
      const pts = hands.map(j => xf(M4.mul(M, m.W[j]), [0, 0, 0])); if (parlPose(u) === 'push' && pts.length === 2) return mid(pts[0], pts[1]);
      // the hand thrown furthest toward the target (or simply the higher one)
      const t = u.target, dir = t ? [t.x - u.x, 0, t.z - u.z] : [0, 0, u.team ? 1 : -1];
      return pts.map(q => ({q, s: (q[0] - p.x) * dir[0] + (q[2] - p.z) * dir[2] + q[1] * .6})).sort((a, b) => b.s - a.s)[0].q; }
    const f = typeof fig === 'function' && fig(u.id); if (!f || !f.ready || !f.arms[0].hp) return null;
    const p = figPose(u), sc = (u.bench ? .86 : 1) * FIG_SCALE * f.scale * STAGE_SCALE[(u.star || 1) - 1];
    const M = M4.mul(M4.trs(p.x, p.y, p.z, p.yaw, p.pitch, p.roll, sc, sc, sc), M4T(0, -f.base, 0)), A = figAnim(u, f);
    const at = i => xf(pivotM(M, f.arms[i].pivot, 0, A.a[i][0], A.a[i][1]), f.arms[i].hp);
    if (parlPose(u) === 'push') return mid(at(0), at(1)); return at(parlArm(u, f));
  } catch (e) { return null; }
}
const xf = (M, v) => [M[0] * v[0] + M[4] * v[1] + M[8] * v[2] + M[12], M[1] * v[0] + M[5] * v[1] + M[9] * v[2] + M[13], M[2] * v[0] + M[6] * v[1] + M[10] * v[2] + M[14]];
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
// where a spell leaves u: the hand if it can be found, else the chest
function parlFrom(u) { return parlHand(u) || wpos(u, .95); }

// a spell in flight: a tier-coloured bolt with a white core, charged in the hand first
function parlCharge(u) { const p = parlFrom(u), col = parlCol(u); part({x: p[0], y: p[1], z: p[2], life: .3, col, k: 'flare', s: .55}); for (let i = 0; i < 6; i++) part({x: p[0], y: p[1], z: p[2], vx: rr(-.6, .6), vy: rr(-.2, .9), vz: rr(-.6, .6), life: rr(.25, .45), col, k: 'spark', s: .02}); if (G.ok) light(p[0], p[1], p[2], col, 1.2, 1.8, .3); return p; }

// the slump of a persuaded member: 0 standing … 1 sat down, head bowed
const parlSlump = u => u.slump ? ease(clamp(u.dieT || 0, 0, 1)) : 0;

// ---------------------------------------------------------------- casting in the simulation (called from combat.js when B.parl)
// An ability is a spell thrown across the floor. Abilities that throw their own projectile throw it from the hand
// at the top of the gesture; every other ability rides a bolt of the caster's tier colour and takes effect where it lands.
// Hit times are worked out from the simulation's own positions, so a debate still replays from its seed.
const PARL_SHOTS = {};
const parlOwnShot = id => PARL_SHOTS[id] ?? (PARL_SHOTS[id] = /\blaunch\(/.test(String(ABIL[id])));
function parlCast(u, tg, run) {
  parlCastFx(u);
  const go = () => { B.castBy = u; try { run(); } finally { B.castBy = null; } };
  later(.24, () => { if (!u.lastWords && u.dead) return; const from = parlCharge(u);
    if (tg === u || parlOwnShot(u.id)) { go(); return; }
    const a0 = wpos(u, .95), b0 = wpos(tg, .7); sfx('shoot');
    launch({from, to: b0, dur: (Math.hypot(b0[0] - a0[0], b0[2] - a0[2]) || .1) / 9, target: tg, kind: 'spell', col: parlCol(u), big: true, arc: .25, hit: go}); });
}
// an ability's own projectile, re-aimed from the caster's hand and recoloured; its flight time is left as it was
function parlLaunch(o) { const u = B.castBy, a = o.from, b = o.to; if (!a || Math.hypot(a[0] - u.x, a[2] - u.z) > .7) return o;
  const dur = o.dur || (Math.hypot(b[0] - a[0], b[2] - a[2]) || .1) / (o.sp || 9);
  return Object.assign({}, o, {from: parlFrom(u), dur, col: parlCol(u)}); }
// the gesture begins: a ring of the tier colour at the feet and light gathering about the hands
function parlCastFx(u) { const col = parlCol(u), b = u.fy || 0;
  fxAdd({k: 'circle', x: u.x, z: u.z, h: b, r: .55, col, life: .7, n: 5, step: 2, spin: 2}); sfx('cast', u.d.f); if (typeof arenaEvent === 'function') arenaEvent('cast', {u});
  if (G.ok) { gfx({k: 'helix', x: u.x, y: b, z: u.z, col, r: .34, h: 1.6, life: .6, follow: u, a: .6}); light(u.x, b + 1, u.z, col, 1.2, 2.4, .5); } }
