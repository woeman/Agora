'use strict';
// =====================================================================
// ABILITIES — sixty-seven signature casts. D(x) scales by star and bonuses.
// =====================================================================
const D = (s, v) => v * s;
const FC = u => FACTIONS[u.d.f].col;
function impact(v, col, big = 1) { const [x, y, z] = wpos(v, .65); burst(x, y, z, col, Math.round(14 * big), 2.6 * big); sparks(x, y, z, '#ffffff', Math.round(6 * big), 4 * big); part({x, y, z, life: .25, col, k: 'flare', s: .7 * big}); fxAdd({k: 'ring', x: v.x, z: v.z, r0: .15, r1: .9 * big, col, life: .45}); if (big >= 1.4) shake(3 * big);
  if (big >= 1.3) fxAdd({k: 'crack', x: v.x, z: v.z, r: .7 * big, life: 3.5, col});
  if (G.ok) { gfx({k: 'shell', x, y, z, col, r: Math.min(.7, .32 + .22 * big), life: .3 + .06 * big, a: .85}); if (big >= 1.15) gfx({k: 'wave', x: v.x, y: v.fy || 0, z: v.z, col, r: 1.1 * big, life: .55}); light(x, y + .2, z + .35, col, 1.2 * big, 1.8 + big, .35); if (big >= 1.2) debris(v.x, .2, v.z, A_MARBLE[R.arena.m.floor].map(c => Math.round(c * 255)).reduce((s, c) => s + c.toString(16).padStart(2, '0'), '#'), Math.round(4 * big), 2.4); } }
function lev(v, t) { if (v && !v.dead && ccOk(v)) v.lev = Math.max(v.lev || 0, t); }
function beam(a, b, col, w = .22, life = .35) { if (B.parl && B.castBy && Math.hypot(a[0] - B.castBy.x, a[2] - B.castBy.z) < .7) { a = parlFrom(B.castBy); col = parlCol(B.castBy); } fxAdd({k: 'beam', a, b, col, w, life}); }
function bolt(a, b, col, life = .3) { fxAdd({k: 'bolt', a, b, col, life}); if (G.ok) { const t = B.units.find(u => !u.dead && Math.hypot(u.x - b[0], u.z - b[2]) < .4); if (t) t.flash = 1; } }
function ringAt(v, col, r1 = 1, life = .5) { fxAdd({k: 'ring', x: v.x, z: v.z, r0: .1, r1, col, life}); }
function aura(v, col, n = 8) { const [x, y, z] = wpos(v, .3); for (let i = 0; i < n; i++) part({x: x + srr(-.3, .3), y: y + srr(0, .4), z: z + srr(-.1, .1), vy: srr(.8, 1.8), life: srr(.5, .9), col, k: 'glow', s: srr(.05, .1)}); }
function dot(src, v, total, dur, col, every = .5, o = {}) { if (G.ok && (o.k || 'ember') === 'ember') light(v.x, .9, v.z + .3, col, .9, 1.5, dur, {follow: v, flicker: true}); const n = Math.round(dur / every); addBuff(v, o.key || 'burn', 0, dur, {every, tick: (u) => { damage(src, u, total / n, 'dot', {}); const [x, y, z] = wpos(u, .5); part({x: x + srr(-.2, .2), y, z, vy: srr(.6, 1.2), life: .5, col, k: o.k || 'ember', s: .05, ph: srnd() * 6}); }}); }
const rowOf = v => tileOf(v)[1], colOf = v => tileOf(v)[0];
function inLine(u, t, list) { // tiles from u through t to the edge (Bresenham-ish in tile space)
  const [uc, ur] = tileOf(u), [tc, tr] = tileOf(t); const dc = tc - uc, dr = tr - ur, n = Math.max(Math.abs(dc), Math.abs(dr)) || 1; const cells = new Set();
  const L = Math.max(COLS, ROWS); for (let i = 1; i <= L; i++) { const c = Math.round(uc + dc / n * i), r = Math.round(ur + dr / n * i); if (c < 0 || r < 0 || c >= COLS || r >= ROWS) break; cells.add(c + ',' + r); }
  return {cells, list: list.filter(v => { const [c, r] = tileOf(v); return cells.has(c + ',' + r); }), end: [cellX(clamp(Math.round(uc + dc / n * L), -1, COLS)), .6, cellZ(clamp(Math.round(ur + dr / n * L), -1, ROWS))]};
}
const GREEK = ['Γ', 'Ν', 'Ω', 'Θ', 'Ι', 'Σ', 'Α', 'Υ', 'Τ', 'Ο', 'Λ'];
const LOGIC = ['∀', '∃', '¬', '→', '∴', '⊃', '∧', '∨', '⊢', '='];

const ABIL = {
  // ---- I · Hellenic
  socrates(u, t, s) { const col = '#e8f0a0'; fxAdd({k: 'circle', x: t.x, z: t.z, r: .9, col, life: 2, chars: GREEK, n: 6, step: 2}); fxAdd({k: 'orbit', u: t, chars: ['?', '?', '?'], col: '#f6f0c8', life: 2});
    beam(wpos(u, .9), wpos(t, .8), col, .12, .4); stun(t, 2); t.mana = 0; damage(u, t, D(s, 260)); impact(t, col, 1.3); sfx('question'); glyphs(...wpos(t, 1.2), GREEK, col, 8);
    later(.35, () => { const others = enemiesOf(u).filter(v => v !== t).sort((a, b) => cheb(a, t) - cheb(b, t)).slice(0, 2); for (const v of others) { beam(wpos(t, .9), wpos(v, .8), col, .1, .35); damage(u, v, D(s, 150)); impact(v, col, .8); glyphs(...wpos(v, 1.1), ['?'], col, 2, {s: .35}); } }); },
  plato(u, t, s) { const vs = strongest(enemiesOf(u), 3); fxAdd({k: 'cave', us: vs, life: 2.4}); for (const v of vs) stun(v, 2); sfx('cave'); shake(1.5);
    for (const v of vs) lev(v, 1.9);
    later(1.9, () => { const c = vs.reduce((a, v) => [a[0] + v.x / vs.length, a[1] + v.z / vs.length], [0, 0]); fxAdd({k: 'sun', x: c[0], z: c[1] - 1, col: '#fff0b0', life: .9}); flash('#fff4d0', .35, .4); sfx('light'); impactFrame(.08);
      for (const v of vs) { fxAdd({k: 'pillar', x: v.x, z: v.z, col: '#ffeaa0', life: .8, w: .55}); damage(u, v, D(s, 280)); impact(v, '#fff0b0', 1.2); } shake(4); }); },
  aristotle(u, t, s) { shieldU(u, D(s, 300), 5); fxAdd({k: 'circle', x: u.x, z: u.z, r: 1.3, col: '#e8d88a', life: 1.4, chars: ['μ', 'ε', 'σ', 'ό', 'τ', 'η', 'ς'], n: 2, step: 1}); sfx('measure');
    for (const v of nbrs(u, alliesOf(u))) { heal(v, D(s, 160)); beam(wpos(u, .8), wpos(v, .7), '#f0e0a0', .1, .4); } heal(u, 0); aura(u, '#f8e8a8', 12); },
  heraclitus(u, t, s) { sfx('fire'); if (G.ok) light(u.x, 1, u.z, '#ff8a2a', 1.6, 2.4, .6); launch({from: wpos(u, 1), to: wpos(t, .6), target: t, kind: 'flame', big: true, sp: 9, arc: .5, hit: () => { damage(u, t, D(s, 140)); impact(t, '#ff8a2a', 1.5); fxAdd({k: 'scorch', x: t.x, z: t.z, r: 1, life: 4});
    for (const v of [t, ...nbrs(t, enemiesOf(u))]) dot(u, v, D(s, 120), 3, '#ff9a3a'); smoke(t.x, .4, t.z, '#3a2018', 6); }}); },
  diogenes(u, t, s) { const vs = nbrs(u, enemiesOf(u)); const a = wpos(u, 1.1); part({x: a[0], y: a[1], z: a[2], life: .7, col: '#fff2c0', k: 'flare', s: 1.6}); flash('#fff4d8', .18, .3); sfx('sun');
    fxAdd({k: 'cone', a, bs: (vs.length ? vs : [t]).map(v => wpos(v, .6)), col: '#ffeab0', life: .8}); for (const v of vs) blind(v, 2.5); damage(u, t, D(s, 130)); impact(t, '#ffe0a0'); },
  // ---- II · Inner Citadel
  marcus(u, t, s) { for (const v of alliesOf(u)) { addBuff(v, 'arm', 40, 5); cleanse(v); aura(v, '#c8d8ea', 6); fxAdd({k: 'ring', x: v.x, z: v.z, r0: .1, r1: .7, col: '#d8e4f0', life: .5}); }
    fxAdd({k: 'circle', x: u.x, z: u.z, r: 1.5, col: '#cfdcea', life: 1.2, chars: ['Τ', 'Α', 'Ε', 'Ι', 'Σ'], n: 4, step: 1}); sfx('stone'); lev(u, .25); later(.25, () => { shake(6); stopT(.08); u.sq = 1.2; if (G.ok) debris(u.x, .2, u.z, '#b8b0a4', 14, 3.2); fxAdd({k: 'ring', x: u.x, z: u.z, r0: .2, r1: 2.2, col: '#ffffff', life: .5, w: .12}); smoke(u.x, .1, u.z, '#6a6a78', 8);
      for (const v of nbrs(u, enemiesOf(u))) { damage(u, v, D(s, 220)); stun(v, 1); impact(v, '#c8d8ea', 1.1); } }); },
  seneca(u, t, s) { sfx('paper'); for (const v of alliesOf(u)) { shieldU(v, D(s, 200) * (v === u ? 2 : 1), 6); beam(wpos(u, 1), wpos(v, .8), '#bcd4f0', .08, .5); const [x, y, z] = wpos(v, 1.1); part({x, y, z, vy: .6, life: 1, k: 'paper', add: false, col: '#efe6d2', s: .14, rot: srnd(), vr: 2, ph: srnd() * 6}); } aura(u, '#d0e0f8', 12); },
  epictetus(u, t, s) { cleanse(u); addBuff(u, 'arm', 50, 4); sfx('chain'); shake(3); const [x, y, z] = wpos(u, .6);
    for (let i = 0; i < 14; i++) { const a = srnd() * TAU; part({x, y, z, vx: Math.cos(a) * 4, vy: srr(1, 3), vz: Math.sin(a) * 4, g: -9, life: .8, col: '#c8ccd4', k: 'ring', add: false, s: .06, floor: .05}); }
    for (const v of nbrs(u, enemiesOf(u))) { fxAdd({k: 'chain', pts: [wpos(u, .6), wpos(v, .6)], life: .4}); damage(u, v, D(s, 150)); impact(v, '#dfe4ec'); } },
  epicurus(u, t, s) { sfx('garden'); const c = tileOf(u); fxAdd({k: 'circle', x: u.x, z: u.z, r: 2.2, col: '#ffb8d8', life: 4, n: 8, step: 3, spin: .4}); fxAdd({k: 'disc', x: u.x, z: u.z, r: 2.4, col: '#ffd8a0', life: 4});
    let n = 0; const tick = () => { if (n++ >= 8) return; for (const v of near(c[0], c[1], 2, alliesOf(u))) { heal(v, D(s, 45) * .5, true); addBuff(v, 'as', .25, .6, {src: 'garden'}); }
      for (let i = 0; i < 3; i++) part({x: u.x + srr(-2, 2), y: srr(1, 2), z: u.z + srr(-1.6, 1.6), vy: -.5, vx: srr(-.3, .3), life: 1.6, k: 'petal', add: false, col: spick(['#ffb8d0', '#ffd8e8', '#e8a0ff']), s: .07, ph: srnd() * 6}); later(.5, tick); }; tick(); },
  pyrrho(u, t, s) { addBuff(u, 'epoche', 1, 2); sfx('stasis'); fxAdd({k: 'circle', x: u.x, z: u.z, r: .8, col: '#c8b6ff', life: 2, chars: ['ἐ', 'π', 'ο', 'χ', 'ή'], n: 2, step: 1}); let n = 0; const mist = () => { if (n++ > 10 || u.dead) return; smoke(u.x, .6, u.z, '#8878b0', 1, {add: true, a: .4}); later(.18, mist); }; mist();
    later(2, () => { if (u.dead) return; const v = nearestTo(u, enemiesOf(u)); if (!v) return; fxAdd({k: 'slash', p: wpos(v, .8), col: '#d0c0ff', life: .3, r: .8}); damage(u, v, D(s, 150)); impact(v, '#c8b6ff', 1.1); }); },
  // ---- III · Celestial Covenant
  augustine(u, t, s) { const c = densest(enemiesOf(u)) || t; fxAdd({k: 'city', x: c.x, z: c.z - 1.5, life: 1.6}); sfx('light'); fxAdd({k: 'circle', x: c.x, z: c.z, r: 1.6, col: '#ffd890', life: 1.4, n: 7, step: 3});
    later(.6, () => { fxAdd({k: 'pillar', x: c.x, z: c.z, col: '#ffe0a0', life: 1, w: 1.4}); flash('#ffe8c0', .35, .45); shake(6); stopT(.1); impactFrame(.07); let tot = 0;
      for (const v of near(...tileOf(c), 1, enemiesOf(u))) { tot += damage(u, v, D(s, 320)); impact(v, '#ffcc70', 1.3); } fxAdd({k: 'scorch', x: c.x, z: c.z, r: 1.7, life: 4});
      const al = alliesOf(u); for (const v of al) heal(v, tot / 3 / Math.max(1, al.length)); }); },
  aquinas(u, t, s) { shieldU(u, D(s, 280), 6); sfx('light'); fxAdd({k: 'circle', x: u.x, z: u.z, r: 1, col: '#fff0c0', life: 1.6, chars: ['I', 'II', 'III', 'IV', 'V'], n: 5, step: 2});
    for (let i = 0; i < 5; i++) later(.15 + i * .14, () => { const v = spick(enemiesOf(u)); if (!v) return; fxAdd({k: 'pillar', x: v.x, z: v.z, col: '#fff2c8', life: .5, w: .32}); damage(u, v, D(s, 110)); impact(v, '#fff2c8', .8); sfx('ping'); }); },
  avicenna(u, t, s) { sfx('garden'); for (const v of lowestPct(alliesOf(u), 2)) { heal(v, D(s, 240)); cleanse(v); fxAdd({k: 'circle', x: v.x, z: v.z, r: .75, col: '#a8f0c8', life: 1.2, chars: ['ش', 'ف', 'ا', 'ء'], n: 3, step: 1, font: 'serif'}); beam(wpos(u, 1), wpos(v, .8), '#b8ffd0', .12, .5); aura(v, '#c0ffd8', 14); } },
  averroes(u, t, s) { const v = strongest(alliesOf(u))[0] || u; heal(v, D(s, 120)); addBuff(v, 'dmg', .4, 4); sfx('rites'); beam(wpos(u, 1), wpos(v, .9), '#ffe6a0', .15, .5);
    fxAdd({k: 'circle', x: v.x, z: v.z, r: .9, col: '#ffd890', life: 1.5, n: 8, step: 3}); aura(v, '#ffe4a0', 14); },
  ockham(u, t, s) { const had = t.shield > 0 || t.buffs.some(b => POS_BUFFS.includes(b.k) && b.v > 0); t.shield = 0; stripBuffs(t); sfx('slash'); const a = wpos(t, 1.3), b = wpos(t, .2);
    fxAdd({k: 'beam', a: [a[0] - .7, a[1], a[2]], b: [b[0] + .7, b[1], b[2]], col: '#ffffff', w: .08, life: .3}); damage(u, t, D(s, 150) * (had ? 2 : 1)); impact(t, '#ffffff', had ? 1.3 : .9); if (had) fxAdd({k: 'text', x: t.x, y: 1.6, z: t.z, txt: 'cut away', col: '#ffffff', life: 1}); },
  // ---- IV · Architects of Reason
  leibniz(u, t, s) { sfx('atoms'); for (let i = 0; i < 5; i++) later(i * .08, () => { const v = spick(enemiesOf(u)); if (!v) return; launch({from: wpos(u, 1.1), to: wpos(v, .6), target: v, kind: 'monad', sp: 10, arc: .8, hit: () => { damage(u, v, D(s, 55)); ringAt(v, '#c8d0ff', .5, .3); sparks(...wpos(v, .6), '#c8d0ff', 4, 2); }}); }); },
  spinoza(u, t, s) { const L = inLine(u, t, alive()); sfx('light'); fxAdd({k: 'beam', a: wpos(u, .9), b: L.end, col: '#b8ff9a', w: .45, life: .6});
    for (const v of L.list) { if (teamOf(v) !== teamOf(u)) { damage(u, v, D(s, 150)); impact(v, '#c8ffa0'); } else { heal(v, D(s, 80)); } } for (let i = 0; i < 10; i++) { const k = srnd(); part({x: lerp(u.x, L.end[0], k), y: .9, z: lerp(u.z, L.end[2], k), vy: srr(.3, 1), life: 1, k: 'leaf', add: false, col: '#7ad060', s: .07, rot: srnd() * 6, vr: 3}); } },
  descartes(u, t, s) { const [tc, tr] = tileOf(t); fxAdd({k: 'axes', x: t.x, z: t.z, col: '#8ab8ff', life: 1}); sfx('measure'); part({x: t.x, y: 1.6, z: t.z, life: .8, col: '#bfe0ff', k: 'flare', s: 1});
    later(.2, () => { for (const v of enemiesOf(u)) { const [c, r] = tileOf(v); if (c === tc || r === tr) { damage(u, v, D(s, 170)); impact(v, '#a8d0ff'); } } shake(2.5); }); },
  hegel(u, t, s) { const hit = (a0, col) => { if (t.dead) return; fxAdd({k: 'slash', p: wpos(t, .8), col, life: .3, r: .7, a0}); damage(u, t, D(s, 110)); sparks(...wpos(t, .7), col, 8, 4); sfx('slash'); };
    hit(-2.6, '#ff8a6a'); later(.22, () => hit(-.6, '#8ab0ff')); later(.5, () => { const c = t; impactFrame(.05); fxAdd({k: 'circle', x: c.x, z: c.z, r: 1.3, col: '#ffd08a', life: .9, n: 3, step: 1, spin: 4}); flash('#ffe0b0', .2); shake(4);
      for (const v of near(...tileOf(c), 1, enemiesOf(u))) { damage(u, v, D(s, 200)); impact(v, '#ffd08a', 1.3); } }); },
  kant(u, t, s) { const vs = enemiesOf(u); fxAdd({k: 'stars', us: vs, life: 1.8}); sfx('stasis'); flash('#a8b8ff', .2, .5); shieldU(u, D(s, 300), 6);
    later(.35, () => { impactFrame(.06); for (const v of vs) { if (v.dead) continue; stun(v, 1.5); lev(v, 1.5); damage(u, v, D(s, 150)); impact(v, '#c0ccff', .9); } shake(3); }); },
  // ---- V · Sovereign Council
  montesquieu(u, t, s) { const al = strongest(alliesOf(u), 3); const P = [['dmg', .4, '#ff9a8a', 'legislative'], ['arm', 40, '#a8c8ff', 'judicial'], ['as', .4, '#ffe08a', 'executive']]; sfx('gavel');
    al.forEach((v, i) => { const [k, val, col, nm] = P[i]; addBuff(v, k, val, 4); fxAdd({k: 'pillar', x: v.x, z: v.z, col, life: .8, w: .35}); fxAdd({k: 'text', x: v.x, y: 1.9, z: v.z, txt: nm, col, life: 1.2}); }); },
  rousseau(u, t, s) { const al = alliesOf(u); sfx('horn'); for (const v of al) { heal(v, D(s, 35) * al.length); addBuff(v, 'as', .2, 3); aura(v, '#a8c8ff', 6); } fxAdd({k: 'banner', x: u.x - .4, z: u.z, col: '#2a4aa8', life: 2}); fxAdd({k: 'banner', x: u.x + .1, z: u.z - .1, col: '#e8e4dc', life: 2}); fxAdd({k: 'banner', x: u.x + .6, z: u.z, col: '#b82a2a', life: 2}); },
  locke(u, t, s) { const al = [u, ...alliesOf(u).filter(v => v !== u).sort((a, b) => cheb(a, u) - cheb(b, u)).slice(0, 2)]; sfx('rites');
    for (const v of al) { shieldU(v, D(s, 200), 6); cleanse(v); fxAdd({k: 'circle', x: v.x, z: v.z, r: .7, col: '#9fc4ff', life: 1, n: 4, step: 1}); if (v !== u) beam(wpos(u, .9), wpos(v, .8), '#bcd8ff', .1, .4); } part({x: u.x, y: 1.2, z: u.z, life: .6, col: '#ffe8a0', k: 'flare', s: 1.1}); },
  machiavelli(u, t, s) { const v = weakest(enemiesOf(u)) || t; sfx('slash'); launch({from: wpos(u, 1), to: wpos(v, .7), target: v, kind: 'dagger', sp: 20, arc: .1, hit: () => { damage(u, v, D(s, 260)); impact(v, '#ff3a4a', 1.1);
    if (!v.dead && v.hp < v.maxHp * .15) { fxAdd({k: 'text', x: v.x, y: 1.7, z: v.z, txt: 'finished', col: '#ff6a6a', life: 1.2}); damage(u, v, v.hp + 1, 'true'); } }}); },
  hobbes(u, t, s) { const es = enemiesOf(u); if (!es.length) return; const rows = [...new Set(es.map(rowOf))].sort((a, b) => Math.abs(a - u.r) - Math.abs(b - u.r)).slice(0, 2); const hitRows = new Set(rows);
    const dir = u.team === 0 ? -1 : 1, z1 = cellZ(rows[rows.length - 1]) + dir * .6; fxAdd({k: 'wave', z0: u.z + dir * .5, z1, dir: -dir, hgt: 2.1, col: '#1a3a5a', col2: '#7aa8d0', crown: true, life: 1.3}); sfx('thunder'); flash('#8ab0e0', .25, .6); shake(4);
    for (let i = 0; i < 3; i++) later(i * .25, () => bolt([srr(-4, 4), 7, srr(-4, 0)], [srr(-3, 3), 0, z1], '#c8e0ff', .2));
    later(.6, () => { shake(7); stopT(.1); impactFrame(.07); for (const v of es) if (!v.dead && hitRows.has(rowOf(v))) { damage(u, v, D(s, 220)); stun(v, 1.25); lev(v, .7); impact(v, '#a8d0ff', 1.2); } }); },
  // ---- VI · Enlightened
  berkeley(u, t, s) { fxAdd({k: 'eye', x: t.x, z: t.z, us: [], life: 1.6}); sfx('void'); t.banish = 1.5; t.mv = null; t.onReturn = () => { damage(u, t, D(s, 160)); impact(t, '#ffd0e8', 1.2); sfx('light'); }; aura(t, '#ffd0e8', 10); },
  bacon(u, t, s) { launch({from: wpos(u, 1), to: wpos(t, .5), target: t, kind: 'flask', sp: 8, arc: 1.4, hit: () => { sfx('jewel'); shake(2); smoke(t.x, .3, t.z, '#3a7a4a', 7, {add: true, a: .5}); fxAdd({k: 'ring', x: t.x, z: t.z, r0: .2, r1: 1.4, col: '#7aff9a', life: .5});
    sparks(...wpos(t, .5), '#d8ffe0', 12, 4); for (const v of near(...tileOf(t), 1, enemiesOf(u))) { damage(u, v, D(s, 150)); slowU(v, 2); impact(v, '#7aff9a', .8); } }}); },
  bentham(u, t, s) { sfx('garden'); for (const v of alliesOf(u)) { heal(v, D(s, 110)); aura(v, '#d8ff9a', 6); } const es = enemiesOf(u); const c = es.reduce((a, v) => [a[0] + v.x / es.length, a[1] + v.z / es.length], [0, 0]);
    fxAdd({k: 'eye', x: c[0], z: c[1], us: es, life: 2.2}); for (const v of es) addBuff(v, 'vuln', .15, 4); },
  mill(u, t, s) { sfx('right'); for (const v of alliesOf(u)) { cleanse(v); addBuff(v, 'as', .35, 4); const [x, y, z] = wpos(v, 1); for (let i = 0; i < 2; i++) part({x, y, z, vx: srr(-.5, .5), vy: srr(1, 1.8), vz: srr(-.3, .3), life: 1.4, k: 'butterfly', add: false, col: '#f4f8ff', s: .09, ph: srnd() * 6}); fxAdd({k: 'ring', x: v.x, z: v.z, r0: .1, r1: .7, col: '#e8f0ff', life: .5}); } },
  hume(u, t, s) { let cur = u, v = t, n = 0; const go = () => { if (!v || v.dead || n >= 6) return; const from = n === 0 ? wpos(u, .9) : wpos(cur, .6); const tgt = v; sfx('wood');
      launch({from, to: wpos(tgt, .6), target: tgt, kind: 'ball', sp: 14, arc: .2, hit: () => { damage(u, tgt, D(s, 140)); impact(tgt, '#fff4dc', .8); n++; cur = tgt; const es = enemiesOf(u).filter(x => x !== tgt); v = es.length ? spick(es) : (tgt.dead ? null : tgt); go(); }}); }; go(); },
  // ---- VII · Invisible Hand
  malthus(u, t, s) { const vs = near(...tileOf(t), 1, enemiesOf(u)); const m = 1 + .2 * vs.length; sfx('wind'); fxAdd({k: 'scorch', x: t.x, z: t.z, r: 1.4, life: 3.5}); fxAdd({k: 'circle', x: t.x, z: t.z, r: 1.3, col: '#c8a860', life: 3, n: 6, step: 1, spin: .3});
    for (const v of vs) dot(u, v, D(s, 120) * m, 3, '#a89060', .5, {k: 'leaf'}); for (let i = 0; i < 6; i++) smoke(t.x + srr(-1, 1), .3, t.z + srr(-1, 1), '#6a5a38', 1, {life: 2.5}); },
  ricardo(u, t, s) { addBuff(t, 'weak', .25, 5); addBuff(u, 'dmg', .25, 5); damage(u, t, D(s, 130)); sfx('coin'); for (let i = 0; i < 6; i++) later(i * .05, () => launch({from: wpos(t, .8), to: wpos(u, .9), target: u, kind: 'coin', sp: 9, arc: .8, trail: false})); impact(t, '#ffd860', .9); },
  hayek(u, t, s) { const al = alliesOf(u), g = UID++; for (const v of al) { addBuff(v, 'net', 1, 4, {g}); addBuff(v, 'as', .2, 4); } fxAdd({k: 'network', us: al, col: '#7ae0ff', life: 4}); sfx('atoms'); for (const v of al) sparks(...wpos(v, .9), '#9fe8ff', 4, 2); },
  keynes(u, t, s) { sfx('coin'); for (const v of alliesOf(u)) { v.mana = Math.min(v.maxMana, v.mana + 40); addBuff(v, 'as', .25, 4); const [x, y, z] = wpos(v, 1.6); for (let i = 0; i < 3; i++) part({x: x + srr(-.3, .3), y, z, vy: -srr(.2, .6), vx: srr(-.3, .3), life: 1.4, k: 'paper', add: false, col: '#e8c8b0', s: .12, rot: srnd() * 6, vr: srr(-3, 3), ph: srnd() * 6}); aura(v, '#ff9a8a', 5); } coinFountain(...wpos(u, .9)); },
  smith(u, t, s) { const v = strongest(enemiesOf(u))[0] || t; fxAdd({k: 'hand', x: v.x, z: v.z + .2, life: 1.3}); sfx('horn');
    later(.55, () => { flash('#ffe0a0', .3, .4); shake(8); stopT(.12); sfx('boom'); impactFrame(.08); v.sq = 1.4; fxAdd({k: 'crack', x: v.x, z: v.z, r: 2, n: 10, life: 4.5, col: '#ffd870'}); if (G.ok) debris(v.x, .3, v.z, '#f2c14e', 10, 3.5, {glow: .5}); fxAdd({k: 'ring', x: v.x, z: v.z, r0: .3, r1: 2.4, col: '#ffd870', life: .6, w: .14}); smoke(v.x, .1, v.z, '#8a7040', 6); coinFountain(...wpos(v, .5));
      damage(u, v, D(s, 360)); impact(v, '#ffd870', 1.6); for (const w of nbrs(v, enemiesOf(u))) { damage(u, w, D(s, 140)); impact(w, '#ffd870', .8); } for (const a of alliesOf(u)) addBuff(a, 'dmg', .2, 4); }); },
  // ---- VIII · Revolutionary Vanguard
  proudhon(u, t, s) { const sh = t.shield; t.shield = 0; if (sh > 0) shieldU(u, sh, 6); const taken = stripBuffs(t); for (const b of taken) u.buffs.push(b); damage(u, t, D(s, 140)); sfx('paper');
    beam(wpos(t, .8), wpos(u, .8), '#ff6a4a', .12, .4); for (let i = 0; i < 5; i++) part({x: t.x, y: 1, z: t.z, vx: (u.x - t.x) * 1.6 + srr(-.4, .4), vy: srr(1, 2), vz: (u.z - t.z) * 1.6, g: -3, life: .7, k: 'paper', add: false, col: '#efe0c8', s: .12, rot: srnd() * 6, vr: 4, ph: srnd() * 6}); impact(t, '#ff6a4a'); },
  engels(u, t, s) { fxAdd({k: 'hammer', x: t.x, z: t.z, life: .5}); sfx('stone'); shake(4); stopT(.06); t.sq = 1; if (G.ok) { light(t.x, .6, t.z + .3, '#ff9a3a', 2.2, 2.6, .5); debris(t.x, .3, t.z, '#ff9a3a', 8, 3, {glow: 1}); } damage(u, t, D(s, 170)); impact(t, '#ff9a3a', 1.2); sparks(...wpos(t, .4), '#ffc060', 18, 6);
    for (const v of nbrs(t, enemiesOf(u))) dot(u, v, D(s, 80), 2, '#ff8a2a'); },
  gramsci(u, t, s) { if (!ccOk(t)) { damage(u, t, D(s, 120)); return; } t.charm = 2.5; t.target = null; sfx('love'); fxAdd({k: 'tendril', u, vs: [t], col: '#ff5a7a', life: .8}); fxAdd({k: 'orbit', u: t, chars: ['★', '★'], col: '#ff6a5a', life: 2.5}); aura(t, '#ff7a8a', 12); fxAdd({k: 'text', x: t.x, y: 1.9, z: t.z, txt: 'won over', col: '#ff9a9a', life: 1.4}); },
  luxemburg(u, t, s) { const r = rowOf(t); const vs = enemiesOf(u).filter(v => rowOf(v) === r); sfx('horn'); fxAdd({k: 'tide', z: cellZ(r), col: '#ff3a2a', life: 1});
    for (let i = 0; i < 4; i++) fxAdd({k: 'banner', x: -3.2 + i * 2, z: cellZ(r) + .3, col: '#c8241a', star: i % 2 === 0, life: 1.4});
    later(.35, () => { shake(4); for (const v of vs) { damage(u, v, D(s, 200)); knock(v, u, 1); impact(v, '#ff5a3a', 1.1); } }); },
  marx(u, t, s) { flash('#ff3a2a', .28, .5); sfx('horn'); shake(5); impactFrame(.06); const [x, y, z] = wpos(u, 1.6); part({x, y, z, life: 1.2, col: '#ff4a2a', k: 'flare', s: 2.2}); fxAdd({k: 'ring', x: u.x, z: u.z, r0: .3, r1: 7, col: '#ff3a2a', life: 1.1, w: .14});
    fxAdd({k: 'banner', x: u.x + .2, z: u.z - .2, col: '#d8201a', star: true, life: 2.5}); for (const v of alliesOf(u)) { heal(v, v.maxHp * .2); addBuff(v, 'as', .3, 5); aura(v, '#ff6a4a', 6); }
    later(.3, () => { for (const v of enemiesOf(u)) if (v.hp < v.maxHp * .2) { fxAdd({k: 'text', x: v.x, y: 1.8, z: v.z, txt: 'expropriated', col: '#ff8a6a', life: 1.3}); damage(u, v, v.hp + 1, 'true'); } }); },
  // ---- IX · The Abyss
  kierkegaard(u, t, s) { const v = farthestFrom(u, enemiesOf(u)) || t; sfx('dash'); if (leapTo(u, v, .55)) { let n = 0; const tr = () => { if (n++ > 10) return; const [x, y, z] = wpos(u, .7); part({x, y, z, life: .5, col: '#a878ff', k: 'glow', s: .2}); later(.05, tr); }; tr(); }
    later(.55, () => { if (v.dead) return; damage(u, v, D(s, 150)); stun(v, 1); impact(v, '#b088ff', 1.3); bolt([v.x, 6, v.z - 1], wpos(v, .6), '#d0b8ff'); sfx('thunder'); }); },
  schopenhauer(u, t, s) { const vs = enemiesOf(u).sort((a, b) => cheb(a, u) - cheb(b, u)).slice(0, 3); fxAdd({k: 'tendril', u, vs, col: '#b070ff', life: 3}); sfx('void');
    for (const v of vs) addBuff(v, 'dot', 0, 3, {every: .5, tick: (x) => { const d = damage(u, x, D(s, 160) / 6, 'dot'); if (!u.dead) heal(u, d, true); }}); },
  camus(u, t, s) { const L = inLine(u, t, enemiesOf(u)); sfx('stone'); fxAdd({k: 'boulder', a: wpos(u, .4), b: L.end, life: .9}); heal(u, D(s, 100));
    for (const v of L.list) { const d = Math.hypot(v.x - u.x, v.z - u.z) / Math.max(.1, Math.hypot(L.end[0] - u.x, L.end[2] - u.z)) * .9; later(d, () => { damage(u, v, D(s, 180)); knock(v, u, 1); lev(v, .35); v.sq = 1; impact(v, '#d8c8a8', 1.3); shake(3); }); } },
  sartre(u, t, s) { const vs = [t, ...nbrs(t, enemiesOf(u))]; const cs = vs.map(tileOf); const box = [Math.min(...cs.map(c => c[0])), Math.min(...cs.map(c => c[1])), Math.max(...cs.map(c => c[0])), Math.max(...cs.map(c => c[1]))];
    fxAdd({k: 'room', box, life: 3}); sfx('gavel'); for (const v of vs) { rootU(v, 3); addBuff(v, 'dot', 0, 3, {every: .5, tick: (x) => { damage(u, x, D(s, 240) / 6, 'dot'); const o = spick(vs.filter(y => y !== x && !y.dead)); if (o) beam(wpos(o, .7), wpos(x, .7), '#ff5a4a', .06, .2); }}); } },
  nietzsche(u, t, s) { addBuff(u, 'dmg', .5, 6); addBuff(u, 'as', .5, 6); sfx('thunder'); flash('#c8a0ff', .25, .4); shake(4); impactFrame(.05); bolt([u.x, 8, u.z - 1], wpos(u, .8), '#e0c8ff', .4); if (G.ok) light(u.x, 1, u.z, '#b070ff', 1.4, 2.4, 6, {follow: u, flicker: true});
    addBuff(u, 'zara', 0, 6, {every: 1, tick: (x) => { const vs = near(...tileOf(x), 2, enemiesOf(x)); const v = spick(vs); if (!v) return; bolt([v.x + srr(-.5, .5), 7, v.z - 1], wpos(v, .6), '#d8b8ff', .3); damage(x, v, D(s, 90)); impact(v, '#c8a0ff', .9); sfx('thunderFar'); }}); },
  // ---- X · The Deconstructors
  adorno(u, t, s) { damage(u, t, D(s, 120)); t.mana = 0; t.mananull = 3; sfx('tick'); fxAdd({k: 'static', u: t, life: 1.5}); glyphs(...wpos(t, 1), ['♪', '♫', '♩'], '#ff9ad0', 5, {font: 'serif'}); impact(t, '#ff8ad0', .8); },
  derrida(u, t, s) { fxAdd({k: 'orbit', u: t, chars: ['d', 'i', 'f', 'f', 'é', 'r', 'a', 'n', 'c', 'e'], col: '#ff9ad8', life: 1.5}); sfx('paper');
    later(1.5, () => { if (t.dead) return; damage(u, t, D(s, 230)); impact(t, '#ff6ac0', 1.4); glyphs(...wpos(t, 1), 'différance'.split(''), '#ffc0e8', 10); shake(3); }); },
  beauvoir(u, t, s) { sfx('love'); for (const v of alliesOf(u)) if (v.hp < v.maxHp) { addBuff(v, 'dmg', .35, 4); aura(v, '#ff7ac8', 8); } const w = lowestPct(alliesOf(u))[0]; if (w) { shieldU(w, D(s, 200), 5); beam(wpos(u, 1), wpos(w, .8), '#ff9ad8', .12, .5); } },
  foucault(u, t, s) { const v = strongest(enemiesOf(u))[0] || t; fxAdd({k: 'search', u: v, life: 1.6}); sfx('tick'); leapTo(u, v, .45);
    later(.45, () => { if (v.dead) return; damage(u, v, D(s, 180)); stun(v, 1.5); addBuff(v, 'vuln', .3, 4); impact(v, '#ffffff', 1.2); }); },
  heidegger(u, t, s) { const c = densest(enemiesOf(u)) || t; const [cc, cr] = tileOf(c); fxAdd({k: 'clearing', x: c.x, z: c.z, life: 3.2}); sfx('calm');
    let n = 0; const tick = () => { if (n++ >= 6) return; for (const v of near(cc, cr, 1, enemiesOf(u))) { damage(u, v, D(s, 110) * .5, 'dot'); } for (const v of near(cc, cr, 1, alliesOf(u))) heal(v, D(s, 60) * .5, true);
      for (let i = 0; i < 3; i++) part({x: c.x + srr(-1, 1), y: srr(.2, 1.5), z: c.z + srr(-1, 1), vy: .3, life: 1.2, col: '#f4f0dc', k: 'glow', s: .05}); later(.5, tick); }; tick(); },
  // ---- XI · The Logical Vanguard
  kuhn(u, t, s) { const v = farthestFrom(t, enemiesOf(u).filter(x => x !== t)); sfx('void'); if (v) { const a = tileOf(t), b = tileOf(v); teleport(t, b[0], b[1]); teleport(v, a[0], a[1]); for (const x of [t, v]) { fxAdd({k: 'circle', x: x.x, z: x.z, r: .8, col: '#c8a0ff', life: .9, n: 7, step: 3, spin: 3}); damage(u, x, D(s, 110)); impact(x, '#a8e0ff'); } }
    else { damage(u, t, D(s, 110)); impact(t, '#a8e0ff'); } },
  popper(u, t, s) { launch({from: wpos(u, 1), to: wpos(t, .7), target: t, kind: 'swan', sp: 8, arc: .5, hit: () => { const strong = t.hp > t.maxHp * .5; damage(u, t, D(s, 140) * (strong ? 2 : 1)); impact(t, '#3a2a4a', strong ? 1.3 : .9); sfx('wind');
    for (let i = 0; i < 8; i++) part({x: t.x, y: 1, z: t.z, vx: srr(-1, 1), vy: srr(.5, 1.5), vz: srr(-1, 1), life: 1.4, k: 'feather', add: false, col: '#1a1420', s: .1, rot: srnd() * 6, vr: srr(-3, 3), ph: srnd() * 6, g: -1}); if (strong) fxAdd({k: 'text', x: t.x, y: 1.7, z: t.z, txt: 'falsified', col: '#ffffff', life: 1.2}); }}); },
  rawls(u, t, s) { const al = alliesOf(u); const avg = al.reduce((a, v) => a + v.hp / v.maxHp, 0) / al.length; fxAdd({k: 'veil', life: 1.1}); sfx('calm'); for (const v of al) { v.hp = Math.max(1, avg * v.maxHp); aura(v, '#e8f0ff', 5); } shieldU(u, D(s, 250), 6);
    fxAdd({k: 'circle', x: u.x, z: u.z, r: 1, col: '#e8eeff', life: 1.2, chars: ['⚖'], n: 4, step: 1, font: 'serif'}); },
  wittgenstein(u, t, s) { const vs = nbrs(u, enemiesOf(u), B.duelMode ? 1 : 2); // in duels the silence falls on the dispute at hand, not the whole floor sfx('stasis'); fxAdd({k: 'ring', x: u.x, z: u.z, r0: .2, r1: 2.6, col: '#ffffff', life: .7, w: .2}); flash('#ffffff', .15, .3);
    for (const v of vs) { silence(v, B.duelMode ? 2 : 3); damage(u, v, D(s, 160)); impact(v, '#e0f0ff', .9); fxAdd({k: 'text', x: v.x, y: 1.8, z: v.z, txt: '…', col: '#ffffff', life: 2}); } },
  russell(u, t, s) { const es = enemiesOf(u); const w = weakest(es); sfx('atoms'); es.forEach((v, i) => later(i * .05, () => { for (let k = 0; k < (v === w ? 2 : 1); k++) later(k * .2, () => launch({from: wpos(u, 1.2), to: wpos(v, .7), target: v, kind: 'glyph', ch: spick(LOGIC), sp: 12, arc: .6, hit: () => { damage(u, v, D(s, 170)); impact(v, '#8fe0ff', .8); }})); })); },
  // ---- XII · The Eastern Sages
  nagarjuna(u, t, s) { t.shield = 0; stripBuffs(t); t.empty = 3; damage(u, t, D(s, 130)); sfx('void'); const [x, y, z] = wpos(t, .8); part({x, y, z, life: .9, col: '#1a1018', k: 'glow', add: false, s: 1.1}); fxAdd({k: 'circle', x: t.x, z: t.z, r: .9, col: '#ffd890', life: 1.2, n: 4, step: 1}); impact(t, '#ffd890'); },
  zhuangzi(u, t, s) { const v = farthestFrom(u, enemiesOf(u)) || t; const [x, y, z] = wpos(u, .7); for (let i = 0; i < 14; i++) part({x, y, z, vx: srr(-1.5, 1.5), vy: srr(.5, 2), vz: srr(-1, 1), life: srr(1, 1.6), k: 'butterfly', add: false, col: spick(['#bfe8ff', '#ffe0f0', '#fff4c8']), s: .1, ph: srnd() * 6}); sfx('dream');
    const [vc, vr] = tileOf(v); const f = freeNear(vc, vr + (u.team === 0 ? -1 : 1), u, 2); if (f) teleport(u, f[0], f[1]); u.alpha = 0; later(.4, () => { u.alpha = 1; const [x2, y2, z2] = wpos(u, .7); for (let i = 0; i < 10; i++) part({x: x2, y: y2, z: z2, vx: srr(-1, 1), vy: srr(.3, 1.5), vz: srr(-1, 1), life: 1.2, k: 'butterfly', add: false, col: '#d8f0ff', s: .09, ph: srnd() * 6});
      if (v.dead) return; damage(u, v, D(s, 150)); impact(v, '#c8e8ff'); for (const w of nbrs(v, enemiesOf(u))) { if (ccOk(w)) w.dream = 2; aura(w, '#d8f0ff', 4); } }); },
  confucius(u, t, s) { sfx('rites'); fxAdd({k: 'circle', x: u.x, z: u.z, r: 1.5, col: '#e8a060', life: 1.5, chars: ['禮', '仁', '義', '智', '信'], n: 4, step: 1, font: 'serif'}); const [x, y, z] = wpos(u, 1.7); part({x, y, z, life: .9, col: '#ff6a4a', k: 'flare', s: 1});
    for (const v of nbrs(u, alliesOf(u))) { addBuff(v, 'arm', 35, 5); aura(v, '#ffc890', 6); } for (const v of nbrs(u, enemiesOf(u))) { if (ccOk(v)) v.taunt = {by: u, t: 3}; beam(wpos(v, .8), wpos(u, .8), '#ffb070', .06, .4); } },
  laozi(u, t, s) { const r = rowOf(t); const rows = new Set([r - 1, r, r + 1]); const dir = t.z > u.z ? 1 : -1; fxAdd({k: 'wave', z0: u.z, z1: cellZ(r) + dir * 1.2, dir: -dir, hgt: 1.4, col: '#1a4a50', col2: '#a8f0e8', life: 1.1}); sfx('water');
    fxAdd({k: 'circle', x: u.x, z: u.z, r: .9, col: '#9fe8d8', life: 1.3, chars: ['道', '德', '水'], n: 2, step: 1, font: 'serif'});
    later(.45, () => { for (const v of alive()) { if (!rows.has(rowOf(v))) continue; if (teamOf(v) === teamOf(u)) heal(v, D(s, 120)); else { damage(u, v, D(s, 190)); impact(v, '#a8f0e8', 1); } } shake(3); }); },
  buddha(u, t, s) { fxAdd({k: 'lotus', x: u.x, z: u.z, life: 3}); fxAdd({k: 'pillar', x: u.x, z: u.z, col: '#ffd870', life: 1.4, w: .8}); flash('#ffe8a0', .25, .6); sfx('dao'); impactFrame(.06); lev(u, 2.6);
    for (const v of alliesOf(u)) { heal(v, D(s, 250)); addBuff(v, 'immune', 1, 3); cleanse(v); aura(v, '#ffe0a0', 8); }
    for (const v of nbrs(u, enemiesOf(u), 2)) { stun(v, 1.5); fxAdd({k: 'ring', x: v.x, z: v.z, r0: .1, r1: .6, col: '#ffe8b0', life: .6}); }
    for (let i = 0; i < 16; i++) part({x: u.x + srr(-.6, .6), y: srr(1.2, 2.4), z: u.z + srr(-.4, .4), vx: srr(-1, 1), vy: srr(-.2, .4), vz: srr(-1, 1), life: 2, k: 'petal', add: false, col: spick(['#ffc0d8', '#fff0f4', '#ffd8a0']), s: .08, ph: srnd() * 6, g: -.4}); },
  // ---- XIII · The Spectacle
  postman(u, t, s) { const col = '#9fe0ff'; beam(wpos(u, .9), wpos(t, .8), col, .1, .35); fxAdd({k: 'static', u: t, life: 1.2}); sfx('void');
    damage(u, t, D(s, 200)); impact(t, col); for (const v of [t, ...nbrs(t, enemiesOf(u))]) { v.mslow = Math.max(v.mslow || 0, 4); glyphs(...wpos(v, 1.2), ['▶', '♪', '★'], '#c8f0ff', 3); } },
  watts(u, t, s) { const col = '#ffe8b0'; sfx('dao'); fxAdd({k: 'circle', x: u.x, z: u.z, r: .9, col, life: 1.3, chars: ['∞', '○', '~'], n: 3, step: 1});
    for (const v of lowestPct(alliesOf(u), 2)) { shieldU(v, D(s, 130) + v.maxHp * .07, 4); beam(wpos(u, .8), wpos(v, .7), col, .08, .45); aura(v, col, 8); } },
  barthes(u, t, s) { const col = '#e0c8ff'; sfx('question'); fxAdd({k: 'orbit', u: t, chars: ['†', '¶', '“', '”'], col, life: 1.6});
    damage(u, t, D(s, 180)); impact(t, col, 1.1); t.muted = true; const [x, y, z] = wpos(t, 1.6); fxAdd({k: 'text', x, y, z, txt: 'author: deceased', col, life: 1.2, small: true}); },
  mcluhan(u, t, s) { const col = '#b4ff4a'; const L = inLine(u, t, enemiesOf(u)); fxAdd({k: 'beam', a: wpos(u, .9), b: L.end, col, w: .3, life: .45}); sfx('light'); flash('#d8ffa0', .12, .3);
    for (const v of (L.list.length ? L.list : [t])) { damage(u, v, D(s, 240), 'ab', {pierce: true}); impact(v, col, 1.1); fxAdd({k: 'static', u: v, life: .8}); } },
  debord(u, t, s) { const col = '#ff7ad8'; sfx('rites'); shake(2); fxAdd({k: 'ring', x: u.x, z: u.z, r0: .2, r1: 2.2, col, life: .7}); u.scene = 2.5; addBuff(u, 'dr', .4, 2.5);
    for (const v of nbrs(u, enemiesOf(u), 2)) { if (ccOk(v)) v.taunt = {by: u, t: 2.5}; damage(u, v, D(s, 120)); beam(wpos(v, .8), wpos(u, .8), col, .06, .45); }
    const [x, y, z] = wpos(u, 1.8); fxAdd({k: 'text', x, y, z, txt: 'look at me', col, life: 1.2, small: true}); },
  rand(u, t, s) { const col = '#f0c040'; sfx('sun'); addBuff(u, 'arm', u.arm, 4); fxAdd({k: 'pillar', x: u.x, z: u.z, col, life: .8, w: .45}); aura(u, col, 10);
    damage(u, t, D(s, 310)); impact(t, col, 1.2); glyphs(...wpos(u, 1.3), ['$', 'A', '='], col, 4); },
  baudrillard(u, t, s) { const col = '#ffb8f0'; sfx('dream'); flash('#ffd8f8', .15, .4);
    for (const v of enemiesOf(u)) { addBuff(v, 'vuln', .15, 4); fxAdd({k: 'static', u: v, life: 1}); }
    damage(u, t, D(s, 260)); impact(t, col);
    const m = strongest(enemiesOf(u))[0]; if (m && ABIL[m.id] && m.id !== 'baudrillard' && !u.simulating) { const [x, y, z] = wpos(u, 2); fxAdd({k: 'text', x, y, z, txt: 'simulacrum: ' + m.d.short, col, life: 1.4, small: true});
      later(.35, () => { if (u.dead) return; const v = t.dead ? nearestTo(u, enemiesOf(u)) : t; if (!v) return; u.simulating = true; try { ABIL[m.id](u, v, s * .85); } catch (e) { console.error('simulacrum', m.id, e); } u.simulating = false; }); } },
};
// extra bespoke effects used above
FXDRAW.tide = (g, f, k, fade) => { const x = lerp(-4.5, 4.5, easeOut(k)); const c = proj(x, .4, f.z); const w = c[2] * 1.6; g.drawImage(glowSpr(f.col), c[0] - w, c[1] - w * .6, w * 2, w * 1.2); for (let i = 0; i < 3; i++) part({x: x + rr(-.3, .3), y: rr(.1, .9), z: f.z + rr(-.4, .4), vx: rr(1, 3), vy: rr(.2, 1), life: .5, col: '#ff6a4a', k: 'spark', s: .03}); };
FXDRAW.static = (g, f, k, fade) => { const u = f.u; if (u.dead) return; const c = proj(u.x, .7, u.z); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(${pick(['255,80,180', '80,220,255', '255,255,255'])},${.5 * fade})`; g.fillRect(c[0] + rr(-1, 1) * c[2] * .5, c[1] + rr(-1, 1) * c[2] * .6, rr(4, 22), rr(1, 4)); } };
