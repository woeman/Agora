import {portrait} from './portraits.js';
// =====================================================================
// AGORA · BESTIARY · THREE LANES — a three-lane arena fought against bots, wholly in the browser.
// Your Sanctum sits bottom left, the rival's top right. Three lanes join them (top, middle, bottom); a river runs
// across the middle with the Ancient in it, and the Wilds between the lanes hold camps of wild creatures. Every
// 25 seconds each side sends a Swarm down every lane. Break the Watchtowers in order (outer, inner, the
// Sanctum's own tower) and then the Sanctum itself.
//
// Shape of the code: MAP (layout and lane maths) → SIM (pure rules, fixed 20 Hz step, no DOM) → VIEW (three.js,
// tags, minimap) → INPUT (keys, mouse, touch → intents) → HUD and the picker → LOOP.
// Every creature, yours included, is driven by an *intent* each tick: {mx, mz, moveTo, target, attack, skills,
// recall}. Bots make theirs in lanes-bots.js, you make yours with thumbs or keys. Online play (later; the aim
// is Wild Rift-style cross-play between phones and computers) would send these intents over the wire and run
// the same SIM on a host; nothing in the SIM reads the DOM. For now it is bots only, so no server is needed.
//
// Test hooks: window.__lanes {G, speed(v), run(seconds), start(opts)}; URL ?auto=1&speed=8&size=5&hero=medusa
// lets a bot drive your creature from the start.
// =====================================================================
import {THREE, byId, KINDS, YOU, THEM, WILD, isTouch, clamp, rand, pickOne, makeRenderer, addLights, brazier, flicker,
  creatureFigure, powerOf, Overlay, FX, Joystick, statsOf} from './common.js';
import {BASE} from '../../js/data.js';
import {botIntent, makeAI, blank} from './lanes-bots.js';

const $ = s => document.querySelector(s);
const Q = new URLSearchParams(location.search);
const STEP = 1 / 20, WAVE = 25;
const HEROES = ['cyclops', 'minotaur', 'medusa', 'centaur', 'firebird', 'banshee', 'cerberus', 'griffin', 'koschei', 'anansi'].filter(id => byId[id]);
const TEAMCOL = [YOU, THEM];

// ============================================================ MAP
// Lanes run from the blue Sanctum (bottom left) to the red one (top right). Screen up is −z, screen right is +x.
const LANES = [
  [[-24, 24], [-26, 16], [-26, -26], [16, -26], [24, -24]],   // top: up the left edge, across the top
  [[-24, 24], [24, -24]],                                       // middle: the diagonal
  [[-24, 24], [-16, 26], [26, 26], [26, -16], [24, -24]],      // bottom: along the bottom, up the right edge
];
const BASES = [{x: -24, z: 24, fx: -27.5, fz: 27.5}, {x: 24, z: -24, fx: 27.5, fz: -27.5}];
// camps on blue's side; red's are the mirror (x, z) → (z, x)
const CAMPS = [{x: -15, z: 2, id: 'fenrir'}, {x: -2, z: 15, id: 'leshy'}, {x: -17, z: -11, id: 'kelpie'}];
const ANCIENT = {x: 11, z: 11, id: 'hydra'};
const XPN = [0, 0, 120, 290, 500, 750, 1050, 1400, 1800, 2250];

function prep(pts) {
  const segs = []; let L = 0;
  for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az); segs.push({ax, az, bx, bz, l, s0: L}); L += l; }
  return {pts, segs, L};
}
const PATH = LANES.map(prep);
function pointAt(P, s) {
  s = clamp(s, 0, P.L);
  for (const g of P.segs) if (s <= g.s0 + g.l) { const k = (s - g.s0) / g.l; return [g.ax + (g.bx - g.ax) * k, g.az + (g.bz - g.az) * k]; }
  const g = P.segs[P.segs.length - 1]; return [g.bx, g.bz];
}
function project(P, x, z) {
  let best = 1e9, bs = 0;
  for (const g of P.segs) {
    const dx = g.bx - g.ax, dz = g.bz - g.az, k = clamp(((x - g.ax) * dx + (z - g.az) * dz) / (g.l * g.l), 0, 1);
    const d = Math.hypot(x - g.ax - dx * k, z - g.az - dz * k); if (d < best) { best = d; bs = g.s0 + k * g.l; }
  }
  return {d: best, s: bs};
}
// a team's progress along a lane: blue counts from its own Sanctum, red from the other end
const prog = (team, lane, x, z) => { const s = project(PATH[lane], x, z).s; return team ? PATH[lane].L - s : s; };
const lanePoint = (team, lane, s) => pointAt(PATH[lane], team ? PATH[lane].L - s : s);

// ============================================================ SIM
let G = null, UID = 1;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const isStruct = e => e.kind === 'tower' || e.kind === 'core';
const seen = (e, by) => !(e.invisT > G.t && by.team !== e.team);
const foeOk = (a, b) => !!b && b.alive && b.team !== a.team && seen(b, a) && !(isStruct(b) && warded(b));
const warded = e => !!e.needs && e.needs();
const power = h => h.pw.p * (1 + .11 * (h.lvl - 1)) * (h.team === 1 && G.opts.diff === 'easy' ? .85 : 1);
const emit = ev => { if (G.ev.length < 400 || ev.t === 'over' || ev.t === 'banner') G.ev.push(ev); };

const ULTS = {
  guardian: {name: 'Bulwark', txt: 'Shields you and allies within 7 paces for 30% of their health.'},
  winged: {name: 'Skyfall', txt: 'Leaps onto a rival up to 9 paces off and strikes all around it for double power.'},
  serpent: {name: 'Venom Mire', txt: 'Spreads a poison cloud that eats at rivals inside it for 5 seconds.'},
  beast: {name: 'Blood Frenzy', txt: 'For 6 seconds hit half again as hard and as fast, healing from the damage.'},
  trickster: {name: 'Vanish', txt: 'Unseen and quicker for 3 seconds; your next blow carries your power.'},
  deathless: {name: 'Undying', txt: 'For 5 seconds nothing can fell you; then you mend a quarter of your health.'},
};
const DASHES = {guardian: 'Shoulder Rush', winged: 'Glide', serpent: 'Slither', beast: 'Pounce', trickster: 'Blink', deathless: 'Fade'};

function ent(o) {
  const e = {id: UID++, alive: true, cd: 0, stun: 0, shield: 0, shieldT: 0, poison: [], r: .5, rng: 1.5, spd: 0, face: 0, arm: 0, hurtT: -99, ...o};
  if (e.hp == null) e.hp = e.maxhp;
  e.rx = e.x; e.rz = e.z; G.ents.push(e); G.byId.set(e.id, e); return e;
}

function makeHero(cid, team, role, bot) {
  const d = byId[cid], s = statsOf(cid, 1), F = BASES[team];
  const h = ent({kind: 'hero', team, cid, d, name: d.name, role, bot, pw: powerOf(cid), x: F.fx + rand(-1.5, 1.5), z: F.fz + rand(-1.5, 1.5),
    baseHp: s.hp / BASE.hp[d.cost] * 1050, baseAtk: s.atk / BASE.atk[d.cost] * 64, iv: .9 / s.as, arm: s.arm,
    rng: [0, 1.7, 3.2, 4.8, 5.8][d.range] || 1.7, r: .55, spd: 4.4, lvl: 1, xp: 0, gold: 0, cds: [0, 0, 0], k: 0, dth: 0, respawn: 0, recallT: 0,
    lock: null, order: null, ai: makeAI(role, G.opts.diff === 'easy' && team === 1)});
  levelStats(h, true); G.heroes.push(h); return h;
}
function levelStats(h, fill) {
  const old = h.maxhp || 0; h.maxhp = Math.round(h.baseHp * (1 + .13 * (h.lvl - 1))); h.atk = h.baseAtk * (1 + .09 * (h.lvl - 1));
  if (h.team === 1 && G.opts.diff === 'easy') h.atk *= .85;
  h.hp = fill ? h.maxhp : h.hp + (h.maxhp - old);
}
function gainXP(h, v) {
  h.xp += v;
  while (h.lvl < 9 && h.xp >= XPN[h.lvl + 1]) { h.lvl++; levelStats(h); emit({t: 'lvl', e: h}); }
}
function shareXP(at, team, amt) {
  const near = G.heroes.filter(h => h.alive && h.team === team && dist(h, at) < 11);
  near.forEach(h => gainXP(h, amt * (near.length > 1 ? 1.3 / near.length : 1)));
}

export function newMatch(opts) {
  UID = 1;
  G = {t: 0, ents: [], byId: new Map(), heroes: [], structs: [], wilds: [], ev: [], kills: [0, 0], buff: [0, 0], call: [0, 0], nextWave: 12,
    nextCall: 210, first: false, over: false, winner: null, opts};
  // Watchtowers: outer and inner on each lane, then the Sanctum's own tower, then the Sanctum
  for (let team = 0; team < 2; team++) {
    const inner = [];
    for (let lane = 0; lane < 3; lane++) {
      const P = PATH[lane], at = f => { const [x, z] = lanePoint(team, lane, P.L * f); return {x, z}; };
      const o = ent({kind: 'tower', team, lane, tier: 0, ...at(.36), maxhp: 2000, atk: 150, iv: 1.1, rng: 6.5, r: 1, ramp: 1});
      const i = ent({kind: 'tower', team, lane, tier: 1, ...at(.2), maxhp: 2300, atk: 170, iv: 1.1, rng: 6.5, r: 1, ramp: 1, needs: () => o.alive});
      G.structs.push(o, i); inner.push(i);
    }
    const B = BASES[team], k = team ? -1 : 1;
    const st = ent({kind: 'tower', team, lane: -1, tier: 2, x: B.x + 3.6 * k, z: B.z - 3.6 * k, maxhp: 2600, atk: 190, iv: 1, rng: 7, r: 1, ramp: 1, needs: () => inner.every(t => t.alive)});
    const core = ent({kind: 'core', team, lane: -1, x: B.x, z: B.z, maxhp: 3200, r: 1.8, needs: () => st.alive});
    G.structs.push(st, core); G.cores = G.cores || []; G.cores[team] = core;
  }
  for (const [i, c] of [...CAMPS, ...CAMPS.map(c => ({...c, x: c.z, z: c.x}))].entries())
    G.wilds.push(ent({kind: 'wild', team: 2, cid: c.id, name: byId[c.id].name, x: c.x, z: c.z, hx: c.x, hz: c.z, maxhp: 1400, atk: 55, iv: 1.3, rng: 1.8, r: .8, spd: 3.6, camp: i}));
  G.ancient = ent({kind: 'wild', team: 2, cid: ANCIENT.id, name: 'The Ancient', big: true, x: ANCIENT.x, z: ANCIENT.z, hx: ANCIENT.x, hz: ANCIENT.z,
    maxhp: 5200, atk: 115, iv: 1.5, rng: 3, r: 1.6, spd: 3, splash: 6});
  G.wilds.push(G.ancient);
  // the creatures: you take the middle; bots fill the rest
  const roles = opts.size === 5 ? ['top', 'mid', 'jungle', 'bot', 'bot2'] : ['top', 'mid', 'bot'];
  const pool = HEROES.filter(id => id !== opts.hero).sort(() => Math.random() - .5);
  G.me = makeHero(opts.hero, 0, 'mid', !!opts.auto);
  roles.filter(r => r !== 'mid').forEach(r => makeHero(pool.pop(), 0, r, true));
  roles.forEach(r => makeHero(pool.pop() || pickOne(HEROES), 1, r, true));
  return G;
}

// ------------------------------------------------------------ damage, healing, death
function hit(src, dst, amt, cls = '') {
  if (!dst.alive || G.over) return 0;
  if (isStruct(dst)) { if (warded(dst)) return 0; amt *= src.kind === 'swarm' ? .9 : src.kind === 'hero' ? 1.6 : 1; }
  if (src.kind === 'hero' && G.buff[src.team] > G.t) amt *= 1.2;
  amt *= 100 / (100 + (dst.arm || 0));
  if (dst.shield > 0) { const a = Math.min(dst.shield, amt); dst.shield -= a; amt -= a; }
  dst.hp -= amt; dst.hurtT = G.t; dst.lastBy = src;
  if (dst.kind === 'hero') {
    dst.recallT = 0;
    if (src.kind === 'hero') { src.aggroT = G.t; src.aggroX = dst.x; src.aggroZ = dst.z; dst.lastHeroBy = src; dst.lastHeroT = G.t; }
  }
  if (dst.kind === 'wild' && !dst.tgt && src.kind === 'hero') dst.tgt = src;
  if (amt >= 1 && cls !== 'po') emit({t: 'num', e: dst, v: Math.round(amt), cls, by: src});
  if (dst.hp <= 0) { if (dst.undyT > G.t) dst.hp = 1; else die(dst, src); }
  return amt;
}
function heal(e, amt, show = true) { if (!e.alive) return; const a = Math.min(amt, e.maxhp - e.hp); e.hp += a; if (show && a > 20) emit({t: 'num', e, v: '+' + Math.round(a), cls: 'he'}); }
function stunE(e, s) { if (s && !isStruct(e) && !e.big) e.stun = Math.max(e.stun, s); }

function die(e, by) {
  e.alive = false; e.hp = 0;
  if (e.kind === 'swarm') { if (by.kind === 'hero') { by.gold += 20; emit({t: 'num', e, v: '+20', cls: 'gold', by}); } shareXP(e, 1 - e.team, 34); }
  else if (e.kind === 'hero') {
    e.dth++; e.respawn = 5 + e.lvl * 2.4; e.lock = e.order = null; e.recallT = 0; e.poison.length = 0; e.stun = 0;
    const k = by.kind === 'hero' ? by : (G.t - (e.lastHeroT ?? -99) < 6 ? e.lastHeroBy : null);
    G.kills[1 - e.team]++;
    if (k) { k.k++; k.gold += 250 + 30 * e.lvl; }
    shareXP(e, 1 - e.team, 110 + 30 * e.lvl);
    emit({t: 'kill', e, k});
    if (!G.first) { G.first = true; emit({t: 'banner', T: 'First blood', P: `${k ? k.name : 'The arena'} fells ${e.name}`, team: 1 - e.team}); }
  } else if (e.kind === 'tower') {
    G.heroes.forEach(h => { if (h.team !== e.team) h.gold += 100; });
    emit({t: 'banner', T: 'A Watchtower has fallen', P: e.team ? 'One of the rival’s towers lies in ruins' : 'Your side has lost a tower', team: 1 - e.team});
  } else if (e.kind === 'core') { G.over = true; G.winner = 1 - e.team; emit({t: 'over'}); }
  else if (e.kind === 'wild') {
    e.back = G.t + (e.big ? 150 : 60); e.tgt = null;
    const team = by.team;
    if (team < 2) {
      shareXP(e, team, e.big ? 300 : 90);
      G.heroes.forEach(h => { if (h.team === team && (e.big || h === by)) h.gold += e.big ? 120 : 60; });
      if (e.big) { G.buff[team] = G.t + 90; G.call[team] = 0; emit({t: 'banner', T: 'The Ancient is slain', P: team ? 'The rival gains its blessing for 90 seconds' : 'Your side gains its blessing: harder blows and stronger Swarms', team}); }
    }
  }
}

// ------------------------------------------------------------ targeting and moving
// nearest rival in reach, preferring creatures, then the Swarm, then buildings
function pickTarget(h, R) {
  let best = null, bs = 1e9;
  for (const e of G.ents) {
    if (!foeOk(h, e)) continue;
    const d = dist(h, e) - e.r; if (d > R) continue;
    const s = d - (e.kind === 'hero' ? 2.5 : 0) + (isStruct(e) ? 3 : 0) + (e.kind === 'wild' ? 1 : 0);
    if (s < bs) { bs = s; best = e; }
  }
  return best;
}
const foesAround = (c, R, team) => G.ents.filter(e => e.alive && e.team !== team && !isStruct(e) && (e.invisT || 0) <= G.t && dist(e, c) <= R + e.r);
const speedOf = e => e.spd * (e.hasteT > G.t ? 1.15 : 1) * (e.invisT > G.t ? 1.4 : 1) * (e.recallT > 0 ? 0 : 1);
function walk(e, x, z, dt, stop = .1) {
  const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz); if (d <= stop + .02) return true;
  const v = Math.min(d - stop, speedOf(e) * dt); e.x += dx / d * v; e.z += dz / d * v; e.face = Math.atan2(dx, dz); e.moving = G.t;
  return false;
}
// strike if in reach; returns false when the target is still too far away
function attack(e, t) {
  const d = dist(e, t) - t.r - e.r * .5; e.face = Math.atan2(t.x - e.x, t.z - e.z);
  if (d > e.rng) return false;
  if (e.cd <= 0) {
    const rage = e.rageT > G.t;
    e.cd = e.iv / ((e.hasteT > G.t ? 1.45 : 1) * (rage ? 1.5 : 1));
    let dmg = e.atk * (rage ? 1.5 : 1);
    if (e.nextBonus) { dmg += power(e); e.nextBonus = 0; }
    if (e.invisT > G.t) e.invisT = 0;
    if (e.rng > 2.5) emit({t: 'bolt', a: e, b: t, c: e.team === 2 ? 0xe2b766 : e.team ? 0xff8a7a : 0x9fe0ff}); else e.lunge = 1;
    const dealt = hit(e, t, dmg);
    if (rage) heal(e, dealt * .25, false);
  }
  return true;
}

// ------------------------------------------------------------ skills
function cast(h, n, I) {
  if (h.cds[n] > 0 || h.stun > 0 || !h.alive || (n === 2 && h.lvl < 4)) return false;
  const P = power(h), pw = h.pw, kind = h.d.kinds[0];
  let t = I.target != null ? G.byId.get(I.target) : h.lock;
  if (!foeOk(h, t) || isStruct(t)) t = null;
  const tgt = R => (t && dist(h, t) <= R + t.r ? t : null) || pickTarget(h, R);
  if (n === 0) {
    if (pw.fam === 'hurt' || pw.fam === 'burst') {
      const v = tgt(6); if (!v || isStruct(v)) return false;
      if (['charge', 'blink', 'leap', 'pull'].includes(pw.type)) besides(h, v);
      if (pw.fam === 'hurt') {
        const extra = pw.type === 'multi' || pw.type === 'hydra' || pw.type === 'chain' ? (byId[h.cid].ab.n || 2) - 1 : 0;
        [v, ...foesAround(v, 4, h.team).filter(e => e !== v).slice(0, extra)].forEach(e => {
          emit({t: 'bolt', a: h, b: e, c: 0xffb06a, big: true});
          const dealt = hit(h, e, P * 1.1, 'ab'); stunE(e, pw.stun);
          if (pw.poison) e.poison.push({dps: pw.poison * .8, t: 3, src: h});
          if (pw.drain) heal(h, dealt);
        });
      } else {
        foesAround(v, 3.2, h.team).forEach(e => { hit(h, e, P * .8, 'ab'); stunE(e, pw.stun); });
        emit({t: 'ring', x: v.x, z: v.z, c: 0xff9a6a, r: .8});
      }
    } else if (pw.fam === 'mend') {
      G.heroes.filter(a => a.alive && a.team === h.team && dist(a, h) < 7).forEach(a => { if (pw.type === 'shield') { a.shield += P; a.shieldT = G.t + 5; } else heal(a, P * .9); });
      emit({t: 'ring', x: h.x, z: h.z, c: 0x8fffb0, r: 1.1});
    } else {
      G.heroes.filter(a => a.alive && a.team === h.team && dist(a, h) < 7).forEach(a => { a.hasteT = G.t + 5; });
      heal(h, h.maxhp * .1); emit({t: 'ring', x: h.x, z: h.z, c: 0x9fc8ff, r: 1.1});
    }
    h.cds[0] = pw.fam === 'mend' ? 11 : 8;
  } else if (n === 1) {
    const lk = h.lock && h.lock.alive ? h.lock : null;
    let dx = I.dir ? I.dir.x : I.mx, dz = I.dir ? I.dir.z : I.mz;
    if (Math.hypot(dx, dz) < .1 && lk) { dx = lk.x - h.x; dz = lk.z - h.z; }
    if (Math.hypot(dx, dz) < .1) { dx = Math.sin(h.face); dz = Math.cos(h.face); }
    const l = Math.hypot(dx, dz), D = lk && !I.dir && !I.mx && !I.mz ? Math.min(5, Math.max(0, dist(h, lk) - h.rng * .6)) : 5;
    emit({t: 'ring', x: h.x, z: h.z, c: 0xf6dca0, r: .5});
    h.x = clamp(h.x + dx / l * D, -29, 29); h.z = clamp(h.z + dz / l * D, -29, 29); h.face = Math.atan2(dx, dz); h.recallT = 0;
    h.cds[1] = 10;
  } else {
    if (kind === 'guardian') { G.heroes.filter(a => a.alive && a.team === h.team && dist(a, h) < 7).forEach(a => { a.shield += a.maxhp * .3; a.shieldT = G.t + 5; }); emit({t: 'ring', x: h.x, z: h.z, c: 0xd7c27a, r: 1.4}); }
    else if (kind === 'winged') { const v = tgt(9); if (!v || isStruct(v)) return false; besides(h, v); foesAround(v, 3, h.team).forEach(e => hit(h, e, P * 2, 'ab')); emit({t: 'ring', x: v.x, z: v.z, c: 0x9fc8ff, r: 1}); }
    else if (kind === 'serpent') { const v = tgt(7); if (!v) return false; G.clouds = G.clouds || []; G.clouds.push({x: v.x, z: v.z, team: h.team, src: h, until: G.t + 5, dps: P * .35}); emit({t: 'cloud', x: v.x, z: v.z, dur: 5}); }
    else if (kind === 'beast') { h.rageT = G.t + 6; emit({t: 'ring', x: h.x, z: h.z, c: 0xe0895a, r: 1}); }
    else if (kind === 'trickster') { h.invisT = G.t + 3; h.nextBonus = 1; h.lock = null; G.ents.forEach(e => { if (e.tgt === h) e.tgt = null; if (e.lock === h) e.lock = null; }); }
    else { h.undyT = G.t + 5; h.undyHeal = true; emit({t: 'ring', x: h.x, z: h.z, c: 0xb9c3c9, r: 1}); }
    h.cds[2] = 45;
  }
  emit({t: 'cast', e: h, name: n === 0 ? pw.name : n === 1 ? DASHES[kind] : ULTS[kind].name});
  return true;
}
function besides(h, v) { const d = dist(h, v) || 1, k = (v.r + h.r + .2) / d; h.x = v.x + (h.x - v.x) * k; h.z = v.z + (h.z - v.z) * k; h.face = Math.atan2(v.x - h.x, v.z - h.z); }

// one creature acts on one intent (from a bot, from your hands, or one day from the network)
function applyIntent(h, I, dt) {
  if (h.stun > 0) return;
  const F = BASES[h.team];
  if (I.recall && h.recallT <= 0 && Math.hypot(h.x - F.fx, h.z - F.fz) > 5) { h.recallT = 4; h.lock = h.order = null; emit({t: 'recall', e: h}); }
  for (let n = 0; n < 3; n++) if (I.skills[n]) cast(h, n, I);
  const m = Math.hypot(I.mx, I.mz);
  if (m > .15) { h.recallT = 0; h.lock = h.order = null; walk(h, h.x + I.mx / Math.max(1, m) * 9, h.z + I.mz / Math.max(1, m) * 9, dt * Math.min(1, m)); return; }
  if (I.moveTo) { h.order = {x: clamp(I.moveTo.x, -29, 29), z: clamp(I.moveTo.z, -29, 29)}; h.lock = null; }
  if (I.target != null) { const t = G.byId.get(I.target); if (foeOk(h, t)) { h.lock = t; h.order = null; } }
  if (I.attack && !foeOk(h, h.lock)) h.lock = pickTarget(h, h.rng + 4);
  if (h.lock && (!foeOk(h, h.lock) || dist(h, h.lock) > 14)) h.lock = null;
  if (h.recallT > 0 && (h.lock || h.order)) h.recallT = 0;
  if (h.lock) { if (!attack(h, h.lock)) walk(h, h.lock.x, h.lock.z, dt, h.rng * .8); }
  else if (h.order && walk(h, h.order.x, h.order.z, dt, .2)) h.order = null;
}

// ------------------------------------------------------------ the step
function timers(e, dt) {
  e.cd -= dt; if (e.stun > 0) e.stun -= dt;
  if (e.shield > 0 && e.shieldT < G.t) e.shield = Math.max(0, e.shield - e.maxhp * .1 * dt);
  if (e.poison.length) {
    e.pTick = (e.pTick || 0) + dt;
    if (e.pTick >= .5) { const s = e.poison.reduce((a, p) => a + p.dps * .5, 0); e.pTick = 0; e.poison.forEach(p => p.t -= .5); const src = e.poison[0].src; e.poison = e.poison.filter(p => p.t > 0); emit({t: 'num', e, v: Math.round(s), cls: 'po'}); hit(src, e, s, 'po'); }
  }
}

function spawnWaves() {
  const k = 1 + G.t / 60 * .2;    // Swarms grow as the game wears on, so games end
  for (let team = 0; team < 2; team++) {
    const b = G.buff[team] > G.t ? 1.4 : 1;
    for (let lane = 0; lane < 3; lane++) for (let i = 0; i < 5; i++) {
      const ranged = i >= 3, [x, z] = lanePoint(team, lane, Math.max(.5, 4 - i * .8));
      ent({kind: 'swarm', team, lane, ranged, x: x + rand(-.4, .4), z: z + rand(-.4, .4), maxhp: (ranged ? 230 : 340) * k * b, atk: (ranged ? 30 : 22) * k * b,
        iv: ranged ? 1.5 : 1.2, rng: ranged ? 4.2 : 1.1, r: .38, spd: 3.1, think: Math.random() * .3});
    }
  }
}
function swarmThink(e, dt) {
  e.think -= dt;
  if (e.think <= 0) {
    e.think = .3;
    if (!foeOk(e, e.tgt) || dist(e, e.tgt) > 7) {
      let best = null, bs = 1e9;
      for (const o of G.ents) {
        if (o.kind === 'wild' || !foeOk(e, o)) continue;
        const d = dist(e, o) - o.r; if (d > (isStruct(o) ? 6 : 5)) continue;
        const s = d + (o.kind === 'hero' ? 1.5 : 0) + (isStruct(o) ? .5 : 0); if (s < bs) { bs = s; best = o; }
      }
      e.tgt = best;
    }
  }
  if (e.stun > 0) return;
  if (foeOk(e, e.tgt)) { if (!attack(e, e.tgt)) walk(e, e.tgt.x, e.tgt.z, dt, 0); }
  else { const [x, z] = lanePoint(e.team, e.lane, prog(e.team, e.lane, e.x, e.z) + 2.5); walk(e, x, z, dt); }
}
function towerThink(e) {
  let t = foeOk(e, e.tgt) && dist(e, e.tgt) - e.tgt.r <= e.rng ? e.tgt : null;
  // a rival creature who strikes one of ours under this tower draws its fire
  for (const h of G.heroes) if (foeOk(e, h) && G.t - (h.aggroT ?? -9) < 1.5 && Math.hypot(h.aggroX - e.x, h.aggroZ - e.z) < e.rng + 1 && dist(e, h) <= e.rng + h.r) { t = h; break; }
  if (!t) {
    let best = null, bs = 1e9;
    for (const o of G.ents) { if (o.kind !== 'swarm' && o.kind !== 'hero' || !foeOk(e, o)) continue; const d = dist(e, o); if (d > e.rng + o.r) continue; const s = d + (o.kind === 'hero' ? 20 : 0); if (s < bs) { bs = s; best = o; } }
    t = best;
  }
  if (t !== e.tgt) e.ramp = 1;
  e.tgt = t;
  if (t && e.cd <= 0) {
    e.cd = e.iv; let dmg = e.atk;
    if (t.kind === 'hero') { dmg *= e.ramp; e.ramp = Math.min(2.2, e.ramp + .3); }
    emit({t: 'bolt', a: e, b: t, c: e.team ? 0xff6a5a : 0x7fd4ff, tower: true});
    hit(e, t, dmg);
  }
}
function wildThink(e, dt) {
  if (!e.alive) { if (G.t >= e.back) { e.alive = true; e.hp = e.maxhp = e.maxhp * 1.1; e.x = e.hx; e.z = e.hz; e.leash = false; } return; }
  const away = Math.hypot(e.x - e.hx, e.z - e.hz);
  if (e.tgt && !(foeOk(e, e.tgt) && Math.hypot(e.tgt.x - e.hx, e.tgt.z - e.hz) < 10)) e.tgt = null;
  // once roused, turn on whoever is still near the den (the Ancient wakes for anyone close)
  if (!e.tgt && !e.leash && (e.big || e.hp < e.maxhp)) {
    e.tgt = G.heroes.filter(h => foeOk(e, h) && Math.hypot(h.x - e.hx, h.z - e.hz) < (e.big ? 6 : 7)).sort((a, b) => dist(a, e) - dist(b, e))[0] || null;
    if (!e.tgt && away > .5) e.leash = true;
  }
  if (away > 8) { e.tgt = null; e.leash = true; }
  if (e.leash) { heal(e, e.maxhp * .25 * dt, false); if (walk(e, e.hx, e.hz, dt, .3)) e.leash = false; return; }
  if (e.tgt && e.stun <= 0) {
    if (!attack(e, e.tgt)) walk(e, e.tgt.x, e.tgt.z, dt, e.rng * .8);
    if (e.big && (e.splash -= dt) <= 0) { e.splash = 6; foesAround(e, 4.5, 2).forEach(o => hit(e, o, e.atk * .7)); emit({t: 'ring', x: e.x, z: e.z, c: 0x7fd18a, r: 1.2}); }
  } else if (G.t - e.hurtT > 3) heal(e, e.maxhp * .1 * dt, false);
}

export function step(dt) {
  if (G.over) return;
  G.t += dt;
  if (G.t >= G.nextWave) { spawnWaves(); G.nextWave += WAVE; if (G.t < 13) emit({t: 'banner', T: 'The Swarms march', P: 'Every 25 seconds each side sends a Swarm down every lane'}); }
  if (G.t >= G.nextCall) {
    G.nextCall += 60;
    for (let team = 0; team < 2; team++) if (G.ancient.alive && Math.random() < .5) { G.call[team] = G.t + 30; if (team === 0) emit({t: 'toast', s: 'Your allies gather at the Ancient in the river'}); }
  }
  for (const e of G.ents) if (e.alive) timers(e, dt);
  for (const h of G.heroes) {
    if (!h.alive) {
      if ((h.respawn -= dt) <= 0) { const F = BASES[h.team]; Object.assign(h, {alive: true, x: F.fx, z: F.fz, rx: F.fx, rz: F.fz, hp: h.maxhp, stun: 0, shield: 0, invisT: 0, undyT: 0}); emit({t: 'spawn', e: h}); }
      continue;
    }
    for (let n = 0; n < 3; n++) h.cds[n] = Math.max(0, h.cds[n] - dt);
    if (h.recallT > 0 && (h.recallT -= dt) <= 0) { const F = BASES[h.team]; h.recallT = 0; h.x = h.rx = F.fx; h.z = h.rz = F.fz; emit({t: 'spawn', e: h}); }
    if (h.undyHeal && h.undyT <= G.t) { h.undyHeal = false; heal(h, h.maxhp * .25); }
    if (G.t - h.hurtT > 6) heal(h, h.maxhp * .006 * dt, false);
    if (G.buff[h.team] > G.t) heal(h, h.maxhp * .01 * dt, false);
    h.gold += 2 * dt;
    applyIntent(h, h.bot ? botIntent(G, h, API) : playerIntent(), dt);
  }
  for (const e of G.ents) {
    if (!e.alive && e.kind !== 'wild') continue;
    if (e.kind === 'swarm') swarmThink(e, dt);
    else if (e.kind === 'tower') towerThink(e);
    else if (e.kind === 'wild') wildThink(e, dt);
  }
  // fountains heal their side and burn the other
  for (const h of G.heroes) if (h.alive) BASES.forEach((B, i) => {
    if (Math.hypot(h.x - B.fx, h.z - B.fz) > 4.5) return;
    if (i === h.team) heal(h, h.maxhp * .15 * dt, false); else hit({kind: 'fount', team: i}, h, h.maxhp * .3 * dt, 'po');
  });
  if (G.clouds) G.clouds = G.clouds.filter(c => { foesAround(c, 3.5, c.team).forEach(e => hit(c.src, e, c.dps * dt, 'po')); return c.until > G.t; });
  separate();
  if (G.ents.some(e => !e.alive && e.kind === 'swarm')) G.ents = G.ents.filter(e => e.alive || e.kind !== 'swarm' || (G.byId.delete(e.id), false));
}
// keep bodies from piling up, and out of the buildings
function separate() {
  const mv = G.ents.filter(e => e.alive && (e.kind === 'hero' || e.kind === 'swarm' || e.kind === 'wild'));
  for (let i = 0; i < mv.length; i++) {
    const a = mv[i];
    for (let j = i + 1; j < mv.length; j++) {
      const b = mv[j], dx = b.x - a.x, dz = b.z - a.z, m = (a.r + b.r) * .85;
      if (Math.abs(dx) > m || Math.abs(dz) > m) continue;
      const d = Math.hypot(dx, dz); if (d >= m || d < 1e-4) continue;
      const p = (m - d) / d * .5, wa = a.big ? 0 : b.big ? 1 : .5, wb = 1 - wa;
      a.x -= dx * p * wa * 2; a.z -= dz * p * wa * 2; b.x += dx * p * wb * 2; b.z += dz * p * wb * 2;
    }
    for (const s of G.structs) if (s.alive) { const dx = a.x - s.x, dz = a.z - s.z, d = Math.hypot(dx, dz), m = s.r + a.r * .8; if (d < m && d > 1e-4) { a.x = s.x + dx / d * m; a.z = s.z + dz / d * m; } }
    a.x = clamp(a.x, -29, 29); a.z = clamp(a.z, -29, 29);
  }
}

// the kit the bots read the arena through
const API = {dist, foeOk, seen, prog, lanePoint, warded, foesAround,
  fountain: t => ({x: BASES[t].fx, z: BASES[t].fz}),
  atFountain: h => Math.hypot(h.x - BASES[h.team].fx, h.z - BASES[h.team].fz) < 4,
  foes: (h, R) => G.ents.filter(e => e.kind !== 'wild' && foeOk(h, e) && dist(h, e) < R),
  allies: (h, R) => G.heroes.filter(a => a.alive && a.team === h.team && dist(a, h) < R),
  sideOf: w => (w.hz - w.hx > 0 ? 0 : 1),
  front(team, lane) { let m = null; for (const e of G.ents) if (e.alive && e.kind === 'swarm' && e.team === team && e.lane === lane) { const s = prog(team, lane, e.x, e.z); if (m === null || s > m) m = s; } return m; },
  nextFoeStruct(team, lane) {
    let best = null;
    for (const e of G.structs) if (e.alive && e.team !== team && (e.lane === lane || e.lane === -1)) { const s = prog(team, lane, e.x, e.z); if (!best || s < best.s) best = {e, s}; }
    return best;
  },
  covered: (st, team) => !(st.tgt && st.tgt.kind === 'hero') && G.ents.some(e => e.alive && e.kind === 'swarm' && e.team === team && dist(e, st) < (st.rng || 3) + .5),
  ownTowerS(team, lane) { let m = 4; for (const e of G.structs) if (e.alive && e.team === team && e.lane === lane) m = Math.max(m, prog(team, lane, e.x, e.z)); return m; },
  underFoeTower: (e, team) => G.structs.some(s => s.alive && s.kind === 'tower' && s.team !== team && dist(s, e) < s.rng + .5),
};

// ============================================================ VIEW
const canvas = $('#gl'), R = makeRenderer(canvas), S = new THREE.Scene();
S.background = new THREE.Color(0x0b090d); S.fog = new THREE.Fog(0x0b090d, 34, 80);
const cam = new THREE.PerspectiveCamera(42, 1, .5, 200);
const key = addLights(S, 18, !R.lite);
const fx = new FX(S), ov = new Overlay($('#ov'), cam, canvas);
const shared = g => (g.userData.shared = true, g);
const M = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: .8, flatShading: true, ...o});

// the ground is one painted texture: turf, the river, lanes of worn stone, base courts, paths into the Wilds
function paintGround(N) {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const P = v => (v + 32) / 64 * N, W = v => v / 64 * N;
  const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = W(w); g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(P(x), P(z)) : g.moveTo(P(x), P(z))); g.stroke(); };
  g.fillStyle = '#23261a'; g.fillRect(0, 0, N, N); g.lineCap = g.lineJoin = 'round';
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${rand(15, 55) | 0},${rand(35, 70) | 0},${rand(15, 38) | 0},.22)`; g.beginPath(); g.arc(rand(0, N), rand(0, N), rand(2, N / 36), 0, 7); g.fill(); }
  BASES.forEach((b, i) => { const r = g.createRadialGradient(P(b.x), P(b.z), 0, P(b.x), P(b.z), W(13)); r.addColorStop(0, i ? 'rgba(130,45,55,.6)' : 'rgba(45,95,140,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, N, N); });
  const riv = [[-36, -36], [36, 36]];
  line(riv, 8, '#1b2a2c'); line(riv, 6, '#1d4152'); line(riv, 2.5, 'rgba(150,205,235,.22)');
  g.fillStyle = '#183846'; g.beginPath(); g.arc(P(ANCIENT.x), P(ANCIENT.z), W(5), 0, 7); g.fill();
  for (const c of [...CAMPS, ...CAMPS.map(c => ({x: c.z, z: c.x}))]) {
    PATH.forEach(Pt => { const p = project(Pt, c.x, c.z); if (p.d < 15) line([[c.x, c.z], pointAt(Pt, p.s)], 1.5, '#4a4232'); });
    g.fillStyle = '#3e3828'; g.beginPath(); g.arc(P(c.x), P(c.z), W(2.6), 0, 7); g.fill();
  }
  LANES.forEach(pts => { line(pts, 4.6, '#2e271e'); line(pts, 3.6, '#6a5a42'); g.setLineDash([W(.6), W(.9)]); line(pts, 2.4, 'rgba(150,130,96,.35)'); g.setLineDash([]); });
  BASES.forEach((b, i) => { g.fillStyle = '#5a4c38'; g.beginPath(); g.arc(P(b.x), P(b.z), W(5), 0, 7); g.fill(); g.strokeStyle = i ? '#ff7a7a' : '#7fd4ff'; g.lineWidth = W(.3); g.beginPath(); g.arc(P(b.fx), P(b.fz), W(4.3), 0, 7); g.stroke(); });
  return c;
}
const groundCv = paintGround(R.lite ? 1024 : 2048);
{
  const tex = new THREE.CanvasTexture(groundCv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), new THREE.MeshStandardMaterial({map: tex, roughness: .95}));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshBasicMaterial({color: 0x0d0f0a})); under.rotation.x = -Math.PI / 2; under.position.y = -.05; S.add(under);
}
// trees, rocks and broken columns, each kind one instanced draw
function decor() {
  const ok = (x, z) => {
    if (Math.abs(x - z) / Math.SQRT2 < 4.8) return false;
    if (PATH.some(P => project(P, x, z).d < 3.2)) return false;
    if (BASES.some(b => Math.hypot(x - b.x, z - b.z) < 10)) return false;
    if ([...CAMPS, ...CAMPS.map(c => ({x: c.z, z: c.x})), ANCIENT].some(c => Math.hypot(x - c.x, z - c.z) < 4.2)) return false;
    return true;
  };
  const trees = [], rocks = [], cols = [];
  for (let i = 0; i < 3000 && trees.length < 240; i++) { const x = rand(-29, 29), z = rand(-29, 29); if (ok(x, z)) trees.push([x, z, rand(.8, 1.5)]); }
  for (let a = -33; a <= 33; a += 1.7) for (const o of [30.8, 32.6]) { trees.push([a + rand(-.5, .5), -o, rand(1, 1.7)], [a, o, rand(1, 1.7)], [-o, a, rand(1, 1.7)], [o, a + rand(-.5, .5), rand(1, 1.7)]); }
  for (let i = 0; i < 2000 && rocks.length < 60; i++) { const x = rand(-29, 29), z = rand(-29, 29); if (ok(x, z)) rocks.push([x, z, rand(.3, .8)]); }
  for (let i = 0; i < 14; i++) { const k = rand(-20, 20), s = Math.random() < .5 ? 1 : -1; cols.push([k + s * 3.4, k - s * 3.4, rand(.6, 1.6)]); }
  const dummy = new THREE.Object3D();
  const inst = (geo, mat, list, f) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => { f(dummy, p); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); m.castShadow = !R.lite; m.receiveShadow = true; S.add(m); };
  const cone = new THREE.ConeGeometry(.9, 2.4, 6); cone.translate(0, 1.9, 0);
  inst(cone, M(0x2a4a2a), trees, (d, [x, z, s]) => { d.position.set(x, 0, z); d.scale.set(s, s * rand(.8, 1.2), s); d.rotation.y = rand(0, 6); });
  const trunk = new THREE.CylinderGeometry(.14, .2, .8, 5); trunk.translate(0, .4, 0);
  inst(trunk, M(0x4a3424), trees, (d, [x, z, s]) => { d.position.set(x, 0, z); d.scale.setScalar(s); d.rotation.set(0, 0, 0); });
  inst(new THREE.DodecahedronGeometry(.8, 0), M(0x6a665e), rocks, (d, [x, z, s]) => { d.position.set(x, s * .3, z); d.scale.set(s, s * .7, s); d.rotation.set(rand(0, 3), rand(0, 3), 0); });
  const col = new THREE.CylinderGeometry(.32, .36, 2, 10); col.translate(0, 1, 0);
  inst(col, M(0xcfc2a4, {roughness: .6}), cols, (d, [x, z, s]) => { d.position.set(x, 0, z); d.scale.set(1, s, 1); d.rotation.set(rand(-.1, .1), 0, rand(-.15, .15)); });
}
decor();
brazier(S, -19.5, 25.5); brazier(S, 19.5, -25.5);
if (!R.lite) { brazier(S, -25.5, 19.5); brazier(S, 25.5, -19.5); }

// building pieces, shared by every tower
const GEO = {base: shared(new THREE.CylinderGeometry(1, 1.25, .6, 8)), shaft: shared(new THREE.CylinderGeometry(.55, .75, 2.6, 8)), gem: shared(new THREE.OctahedronGeometry(.42)),
  ring: shared(new THREE.TorusGeometry(.6, .06, 6, 20)), plinth: shared(new THREE.CylinderGeometry(2.1, 2.5, .8, 8)), big: shared(new THREE.OctahedronGeometry(1.1)),
  body: shared(new THREE.ConeGeometry(.3, .75, 6).translate(0, .375, 0)), head: shared(new THREE.IcosahedronGeometry(.17, 0).translate(0, .82, 0))};
const STONE = M(0x6a6256), DARKST = M(0x3a342e);
const GLOW = TEAMCOL.map(c => new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: 1.4, roughness: .3}));
let root = null;

function buildView() {
  if (root) { root.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); S.remove(root); }
  $('#ov').innerHTML = '';
  root = new THREE.Group(); S.add(root);
  for (const s of G.structs) {
    const g = new THREE.Group(); g.position.set(s.x, 0, s.z); root.add(g);
    if (s.kind === 'tower') {
      const b = new THREE.Mesh(GEO.base, DARKST); b.position.y = .3; g.add(b);
      const sh = new THREE.Mesh(GEO.shaft, STONE); sh.position.y = 1.9; g.add(sh);
      const r = new THREE.Mesh(GEO.ring, GLOW[s.team]); r.rotation.x = Math.PI / 2; r.position.y = 3.25; g.add(r);
      const gem = new THREE.Mesh(GEO.gem, GLOW[s.team]); gem.position.y = 3.75; g.add(gem); s.spin = gem; s.top = [sh, r, gem];
      [b, sh].forEach(m => { m.castShadow = !R.lite; m.receiveShadow = true; });
      s.tag = ov.tag((s.team ? 'them' : 'you') + ' nomp tw'); s.tagY = 4.6;
    } else {
      const p = new THREE.Mesh(GEO.plinth, STONE); p.position.y = .4; g.add(p);
      const gem = new THREE.Mesh(GEO.big, GLOW[s.team]); gem.position.y = 2.5; g.add(gem); s.spin = gem; s.top = [gem];
      for (const y of [1.6, 3.4]) { const r = new THREE.Mesh(GEO.ring, GLOW[s.team]); r.scale.setScalar(1.8); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); s.top.push(r); }
      s.tag = ov.tag((s.team ? 'them' : 'you') + ' nomp big', 'Sanctum'); s.tagY = 4.2;
    }
    s.g = g;
  }
  BASES.forEach((b, i) => { const m = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.3, 32), new THREE.MeshBasicMaterial({color: TEAMCOL[i], transparent: true, opacity: .35, side: THREE.DoubleSide})); m.rotation.x = -Math.PI / 2; m.position.set(b.fx, .04, b.fz); root.add(m); });
  for (const w of G.wilds) {
    w.fig = creatureFigure(w.cid, {size: w.big ? 2.6 : 1.4, color: WILD, shadows: !R.lite}); w.fig.g.position.set(w.x, 0, w.z); root.add(w.fig.g);
    w.tag = ov.tag('wild nomp' + (w.big ? ' big' : ''), w.big ? 'The Ancient' : ''); w.tagY = w.big ? 3.4 : 2;
  }
  for (const h of G.heroes) {
    h.fig = creatureFigure(h.cid, {size: 1.5, color: TEAMCOL[h.team], shadows: !R.lite}); h.fig.g.position.set(h.x, 0, h.z); root.add(h.fig.g);
    if (h === G.me) { const m = new THREE.Mesh(new THREE.TorusGeometry(.62, .05, 6, 32), new THREE.MeshBasicMaterial({color: 0xf6dca0})); m.rotation.x = Math.PI / 2; m.position.y = .08; h.fig.g.add(m); }
    h.tag = ov.tag((h.team ? 'them' : 'you') + ' nomp' + (h === G.me ? ' me' : ''), h.name); h.tagY = 2.3; h.tagLv = 0;
  }
  // the Swarms: one instanced body and head per side
  swarmMesh = TEAMCOL.map(c => { const mat = M(c, {emissive: c, emissiveIntensity: .25}); const b = new THREE.InstancedMesh(GEO.body, mat, 200), h = new THREE.InstancedMesh(GEO.head, M(0xe8dcc0), 200); b.count = h.count = 0; b.frustumCulled = h.frustumCulled = false; root.add(b, h); return [b, h]; });
  swarmTags = [];
  cloudMeshes.length = 0;
}
let swarmMesh = [], swarmTags = [];
const cloudMeshes = [], dummy = new THREE.Object3D();

function swarmTag(i) { if (!swarmTags[i]) swarmTags[i] = ov.tag('nomp small sw'); return swarmTags[i]; }

const camT = new THREE.Vector3(-20, 0, 20);
let zoom = 1, lastNum = 0, speed = 1;
function render(dt, now) {
  const t = now / 1000, k = Math.min(1, dt * 14);
  if (G) {
    for (const e of G.ents) { e.rx += (e.x - e.rx) * k; e.rz += (e.z - e.rz) * k; if (Math.abs(e.x - e.rx) > 4 || Math.abs(e.z - e.rz) > 4) { e.rx = e.x; e.rz = e.z; } }
    for (const u of [...G.heroes, ...G.wilds]) {
      const F = u.fig; F.g.visible = u.alive; if (!u.alive) { u.tag.style.display = 'none'; continue; }
      F.g.position.set(u.rx, 0, u.rz);
      const da = u.face - F.g.rotation.y; F.g.rotation.y += Math.atan2(Math.sin(da), Math.cos(da)) * k;
      const mv = G.t - (u.moving ?? -9) < .15;
      F.body.position.y = .07 + (mv ? Math.abs(Math.sin(t * 10)) * .08 : 0);
      if (u.lunge > 0) { u.lunge = Math.max(0, u.lunge - dt * 5); F.body.position.z = Math.sin(u.lunge * Math.PI) * .35; } else F.body.position.z = 0;
      if (F.mixer) F.mixer.update(dt);
      const hidden = u.invisT > G.t; F.body.visible = !(hidden && u.team !== 0);
      if (u.kind === 'hero' && u.tagLv !== u.lvl) { u.tagLv = u.lvl; u.tag.querySelector('.nm').textContent = `${u.name} · ${u.lvl}`; }
      ov.place(u.tag, F.g.position, u.tagY, u.hp / u.maxhp);
      if (hidden && u.team !== 0) u.tag.style.display = 'none';
    }
    for (const s of G.structs) {
      if (!s.alive) { if (!s.fell) { s.fell = true; s.top.forEach(m => m.visible = false); s.g.children[0].scale.y = .5; } s.tag.style.display = 'none'; continue; }
      s.spin.rotation.y = t * 1.2; s.spin.position.y = (s.kind === 'core' ? 2.5 : 3.75) + Math.sin(t * 2 + s.id) * .12;
      const near = Math.hypot(s.x - camT.x, s.z - camT.z) < 22;
      if (near || s.hp < s.maxhp) ov.place(s.tag, s.g.position, s.tagY, s.hp / s.maxhp); else s.tag.style.display = 'none';
      s.tag.classList.toggle('warded', warded(s));
    }
    // Swarm bodies and, for the damaged ones near you, thin health bars
    const cnt = [0, 0]; let ti = 0;
    for (const e of G.ents) {
      if (e.kind !== 'swarm' || !e.alive) continue;
      const [b, h] = swarmMesh[e.team], i = cnt[e.team]++; if (i >= 200) continue;
      dummy.position.set(e.rx, 0, e.rz); dummy.rotation.set(0, e.face, 0);
      dummy.scale.set(e.ranged ? .8 : 1.05, e.ranged ? 1.15 : .95, e.ranged ? .8 : 1.05); dummy.updateMatrix();
      b.setMatrixAt(i, dummy.matrix); h.setMatrixAt(i, dummy.matrix);
      if (e.hp < e.maxhp && ti < 36 && Math.hypot(e.rx - camT.x, e.rz - camT.z) < 16) { const tg = swarmTag(ti++); tg.className = 'tag nomp small sw ' + (e.team ? 'them' : 'you'); dummy.position.y = 0; ov.place(tg, dummy.position, 1.3, e.hp / e.maxhp); }
    }
    for (let i = ti; i < swarmTags.length; i++) swarmTags[i].style.display = 'none';
    swarmMesh.forEach(([b, h], i) => { b.count = h.count = Math.min(200, cnt[i]); b.instanceMatrix.needsUpdate = h.instanceMatrix.needsUpdate = true; });
    events(now);
    // poison clouds fade out
    for (let i = cloudMeshes.length - 1; i >= 0; i--) { const c = cloudMeshes[i]; c.material.opacity = Math.max(0, (c.userData.until - G.t) / 5) * .45; if (c.userData.until <= G.t) { root.remove(c); c.geometry.dispose(); c.material.dispose(); cloudMeshes.splice(i, 1); } }
    const me = G.me, tx = me.alive ? me.rx : BASES[0].fx, tz = me.alive ? me.rz : BASES[0].fz;
    camT.x += (tx - camT.x) * Math.min(1, dt * 6); camT.z += (tz - camT.z) * Math.min(1, dt * 6);
  } else { camT.set(Math.sin(t * .1) * 8 - 8, 0, Math.cos(t * .1) * 8 + 8); }
  const portrait = innerHeight > innerWidth, z = zoom * (portrait ? 1.7 : 1) * (G ? 1 : 1.8);
  cam.position.set(camT.x, 17 * z, camT.z + 11.5 * z); cam.lookAt(camT.x, 0, camT.z - .8);
  S.fog.near = 32 * z; S.fog.far = 78 * z;
  key.position.set(camT.x - 9, 25, camT.z + 14); key.target.position.copy(camT);
  flicker(S, t); fx.step(dt);
  R.render(S, cam);
}
// what the arena said this frame, turned into bolts, rings, numbers and banners
function events(now) {
  const quiet = speed > 2, me = G.me;
  for (const ev of G.ev) {
    const close = e => Math.hypot(e.x - camT.x, e.z - camT.z) < 15;
    if (ev.t === 'bolt' && !quiet && (close(ev.a) || close(ev.b))) {
      const a = new THREE.Vector3(ev.a.rx, ev.tower ? 3.7 : 1, ev.a.rz), b = new THREE.Vector3(ev.b.rx, .8, ev.b.rz);
      fx.bolt(a, b, ev.c, ev.tower ? 22 : 16, ev.big ? .16 : ev.tower ? .14 : .08);
    } else if (ev.t === 'ring' && !quiet) fx.ring(new THREE.Vector3(ev.x, 0, ev.z), ev.c, ev.r);
    else if (ev.t === 'num' && !quiet && close(ev.e) && (ev.e === me || ev.by === me || ev.e.kind === 'hero' || ev.cls === 'he') && now - lastNum > 30) { lastNum = now; ov.num(new THREE.Vector3(ev.e.rx, .6, ev.e.rz), ev.v, ev.cls); }
    else if (ev.t === 'cast' && !quiet && close(ev.e)) ov.num(new THREE.Vector3(ev.e.rx, 1.4, ev.e.rz), ev.name, 'cast');
    else if (ev.t === 'cloud') { const m = new THREE.Mesh(new THREE.CircleGeometry(3.5, 24), new THREE.MeshBasicMaterial({color: 0x7fd18a, transparent: true, opacity: .45, depthWrite: false})); m.rotation.x = -Math.PI / 2; m.position.set(ev.x, .1, ev.z); m.userData.until = G.t + ev.dur; root.add(m); cloudMeshes.push(m); }
    else if (ev.t === 'banner') banner(ev.T, ev.P, ev.team);
    else if (ev.t === 'toast') toast(ev.s);
    else if (ev.t === 'kill') toast(`${ev.k ? ev.k.name : 'The arena'} fells ${ev.e.name}`, ev.e.team ? 'you' : 'them');
    else if (ev.t === 'lvl' && ev.e === me) { toast(ev.e.lvl === 4 ? `Level 4 — ${ULTS[me.d.kinds[0]].name} is ready` : `Level ${ev.e.lvl}`); }
    else if (ev.t === 'recall' && ev.e === me) toast('Recalling… hold still for 4 seconds');
    else if (ev.t === 'over') gameOver();
  }
  G.ev.length = 0;
}

// ============================================================ INPUT → intents
const IN = {keys: new Set(), atkHeld: false, atkTap: false, sk: [false, false, false], rec: false, moveTo: null, target: null};
let joy = null;
function playerIntent() {
  const K = IN.keys, I = blank();
  I.mx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0);
  I.mz = (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0);
  if (joy && (joy.vec.x || joy.vec.y)) { I.mx = joy.vec.x; I.mz = joy.vec.y; }
  Object.assign(I, {moveTo: IN.moveTo, target: IN.target, attack: IN.atkHeld || IN.atkTap, skills: IN.sk, recall: IN.rec});
  IN.moveTo = IN.target = null; IN.atkTap = IN.rec = false; IN.sk = [false, false, false];
  return I;
}
const KEYSK = {KeyQ: 0, Digit1: 0, KeyE: 1, Digit2: 1, KeyR: 2, Digit3: 2};
addEventListener('keydown', e => {
  if (!G || $('#pick').classList.contains('show') || $('#over').classList.contains('show')) return;
  IN.keys.add(e.code);
  if (e.code === 'Space') { IN.atkHeld = IN.atkTap = true; e.preventDefault(); }
  if (e.code in KEYSK) IN.sk[KEYSK[e.code]] = true;
  if (e.code === 'KeyB') IN.rec = true;
});
addEventListener('keyup', e => { IN.keys.delete(e.code); if (e.code === 'Space') IN.atkHeld = false; });
addEventListener('blur', () => { IN.keys.clear(); IN.atkHeld = false; });
// mouse and taps on the arena: an enemy under the pointer is a target; right-click on open ground walks there
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
function groundAt(e) { const r = canvas.getBoundingClientRect(); ray.setFromCamera({x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1}, cam); return ray.ray.intersectPlane(plane, hitP) ? hitP : null; }
function enemyAt(p) { let best = null, bd = 1.6; for (const o of G.ents) { if (!foeOk(G.me, o)) continue; const d = Math.hypot(o.rx - p.x, o.rz - p.z) - o.r; if (d < bd) { bd = d; best = o; } } return best; }
canvas.addEventListener('pointerdown', e => {
  if (!G || G.over) return;
  const p = groundAt(e); if (!p) return;
  const foe = enemyAt(p);
  if (foe && e.button !== 1) { IN.target = foe.id; IN.atkTap = true; }
  else if (e.button === 2 || (e.pointerType === 'mouse' && e.button === 0 && e.shiftKey)) IN.moveTo = {x: p.x, z: p.z};
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { zoom = clamp(zoom * (e.deltaY > 0 ? 1.08 : .92), .7, 1.6); e.preventDefault(); }, {passive: false});
// the pad: strike, three skills, recall. pointerdown, so a thumb never waits for a click
const pressed = (el, down, up) => { el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('down'); down(); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, () => { el.classList.remove('down'); up && up(); }); };
pressed($('#bAtk'), () => { IN.atkHeld = IN.atkTap = true; }, () => { IN.atkHeld = false; });
[0, 1, 2].forEach(n => pressed($('#bS' + n), () => { IN.sk[n] = true; }));
pressed($('#bRec'), () => { IN.rec = true; });

// ============================================================ HUD
let banT = 0, toastT = 0;
function banner(T, P, team) { const b = $('#banner'); $('#banT').textContent = T; $('#banP').textContent = P || ''; $('#banT').style.color = team === 0 ? 'var(--you)' : team === 1 ? 'var(--them)' : ''; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); clearTimeout(banT); banT = setTimeout(() => b.classList.remove('show'), 2900); }
function toast(s, side) { const t = $('#toast'); t.textContent = s; t.style.borderColor = side === 'you' ? 'var(--you)' : side === 'them' ? 'var(--them)' : ''; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const mini = $('#mini'), mg = mini.getContext('2d');
let hudT = 0;
function hud(now) {
  const me = G.me;
  for (let n = 0; n < 3; n++) {
    const b = $('#bS' + n), cd = me.cds[n], full = [me.pw.fam === 'mend' ? 11 : 8, 10, 45][n], lock = n === 2 && me.lvl < 4;
    b.style.setProperty('--cd', lock ? 1 : cd / full); b.classList.toggle('lock', lock);
    b.querySelector('.t').textContent = lock ? 'Lv 4' : cd > 0 ? Math.ceil(cd) : '';
  }
  $('#bRec').style.setProperty('--cd', me.recallT > 0 ? me.recallT / 4 : 0);
  if (now - hudT < 200) return; hudT = now;
  $('#kYou').textContent = G.kills[0]; $('#kThem').textContent = G.kills[1]; $('#clock').textContent = fmt(G.t);
  $('#lv').textContent = me.lvl; $('#gold').textContent = Math.floor(me.gold);
  $('#xp').style.width = me.lvl >= 9 ? '100%' : clamp((me.xp - XPN[me.lvl]) / (XPN[me.lvl + 1] - XPN[me.lvl]), 0, 1) * 100 + '%';
  $('#meHp').style.width = (me.hp / me.maxhp * 100) + '%';
  $('#meS').textContent = !me.alive ? `Returning in ${Math.ceil(me.respawn)}s` : me.recallT > 0 ? `Recalling… ${me.recallT.toFixed(1)}s` : G.buff[0] > G.t ? 'Blessed by the Ancient' : `${Math.round(me.hp)} / ${me.maxhp}`;
  drawMini();
}
function drawMini() {
  const W = Math.round(mini.clientWidth * Math.min(2, devicePixelRatio || 1)), H = W, P = v => (v + 32) / 64 * W;
  if (mini.width !== W) mini.width = mini.height = W;
  mg.drawImage(groundCv, 0, 0, W, H);
  const dot = (x, z, r, c, sq) => { mg.fillStyle = c; mg.beginPath(); if (sq) mg.rect(P(x) - r, P(z) - r, r * 2, r * 2); else mg.arc(P(x), P(z), r, 0, 7); mg.fill(); };
  const u = W / 132;
  for (const e of G.ents) {
    if (!e.alive) continue;
    if (e.kind === 'swarm') dot(e.x, e.z, 1.3 * u, e.team ? '#ff7a86' : '#7fd4ff');
    else if (isStruct(e)) { dot(e.x, e.z, (e.kind === 'core' ? 4.5 : 3) * u, '#111', true); dot(e.x, e.z, (e.kind === 'core' ? 3.5 : 2.2) * u, e.team ? '#ff4d5e' : '#4fc3ff', true); }
    else if (e.kind === 'wild') dot(e.x, e.z, (e.big ? 4 : 2.4) * u, '#e2b766');
  }
  for (const h of G.heroes) if (h.alive && (h.team === 0 || h.invisT <= G.t)) { dot(h.x, h.z, 4 * u, h === G.me ? '#f6dca0' : '#000'); dot(h.x, h.z, 3 * u, h.team ? '#ff4d5e' : '#4fc3ff'); }
}

// the picker
const RANGE = ['', 'Melee', 'Reach', 'Ranged', 'Long range'];
function roleOf(id) {
  const d = byId[id], pw = powerOf(id), k = d.kinds[0];
  if (pw.fam === 'mend') return 'Warden — keeps allies standing';
  if (k === 'guardian') return 'Vanguard — takes the tower’s blows';
  if (d.range >= 3) return pw.fam === 'burst' ? 'Caster — breaks whole Swarms' : 'Marksman — strikes from afar';
  if (k === 'beast') return 'Bruiser — wins close fights';
  return 'Skirmisher — slips in and out';
}
const fill = (txt, ab) => (txt || '').replace('{p}', Math.round(ab.p || 0)).replace('{n}', ab.n || 2);
const chips = d => d.kinds.map(k => `<span class="chip" style="--c:${KINDS[k].col}">${KINDS[k].name}</span>`).join('');
const PICK = {hero: Q.get('hero') && byId[Q.get('hero')] ? Q.get('hero') : 'medusa', size: +Q.get('size') === 5 ? 5 : 3, diff: Q.get('diff') === 'easy' ? 'easy' : 'normal'};
function showDetail() {
  const d = byId[PICK.hero], k = d.kinds[0];
  $('#detail').innerHTML = `<h2>${d.name} <small>${roleOf(d.id)} · ${RANGE[d.range]}</small></h2><div>${chips(d)}</div>
    <div class="sk3"><div><b>${d.ab.name}</b><em>Q · its Bestiary power</em><br>${fill(d.ab.txt, d.ab)}</div>
    <div><b>${DASHES[k]}</b><em>E · dash</em><br>Bounds five paces the way you are moving, or toward your target.</div>
    <div><b>${ULTS[k].name}</b><em>R · from level 4</em><br>${ULTS[k].txt}</div></div>`;
}
function buildPicker() {
  $('#heroes').innerHTML = HEROES.map(id => { const d = byId[id]; return `<button type="button" class="hc" data-id="${id}"><span class="art" style="--a:${d.look[0]};--b:${d.look[1]}">${portrait(d)}</span><span class="hn">${d.name.replace(' the Deathless', '')}</span><span class="hk">${chips(d)}</span></button>`; }).join('');
  const sel = () => { document.querySelectorAll('.hc').forEach(b => b.classList.toggle('on', b.dataset.id === PICK.hero)); showDetail(); };
  document.querySelectorAll('.hc').forEach(b => b.onclick = () => { PICK.hero = b.dataset.id; sel(); });
  for (const [id, keyName] of [['#optSize', 'size'], ['#optDiff', 'diff']]) {
    const btns = document.querySelectorAll(id + ' button');
    btns.forEach(b => { b.classList.toggle('on', String(PICK[keyName]) === b.dataset.v); b.onclick = () => { PICK[keyName] = keyName === 'size' ? +b.dataset.v : b.dataset.v; btns.forEach(x => x.classList.toggle('on', x === b)); }; });
  }
  $('#howto').textContent = isTouch() ? 'Left thumb moves · tap Strike to attack the nearest rival · tap a skill to cast it at the best target · Recall walks you home'
    : 'WASD or arrows move · right-click to walk · Space or click a rival to strike · Q E R cast · B recalls · wheel zooms';
  sel();
}
function start(opts) {
  $('#pick').classList.remove('show'); $('#over').classList.remove('show');
  newMatch(opts); buildView();
  const me = G.me, k = me.d.kinds[0];
  $('#bS0 .nm').textContent = me.pw.name; $('#bS1 .nm').textContent = DASHES[k]; $('#bS2 .nm').textContent = ULTS[k].name;
  $('#bS0').className = 'pb sk fam-' + me.pw.fam; $('#meN').textContent = me.name;
  camT.set(me.x, 0, me.z);
  document.body.classList.add('playing');
  setTimeout(() => document.body.classList.add('hinted'), 6500);
}
function gameOver() {
  const won = G.winner === 0, me = G.me;
  $('#ovT').textContent = won ? 'Victory' : 'Defeat'; $('#ovT').style.color = won ? 'var(--gold2)' : 'var(--them)';
  $('#ovP').textContent = `${won ? 'The rival Sanctum is broken.' : 'Your Sanctum has fallen.'} ${fmt(G.t)} · kills ${G.kills[0]} to ${G.kills[1]} · ${me.name} reached level ${me.lvl} with ${me.k} felled and ${me.dth} falls.`;
  setTimeout(() => $('#over').classList.add('show'), 1200);
  // TODO: a small shop between lives (gold already accrues), and online play from the same intents
}
$('#go').onclick = () => start({...PICK});
$('#again').onclick = () => start({...G.opts});
$('#change').onclick = () => { $('#over').classList.remove('show'); document.body.classList.remove('playing'); G = null; if (root) S.remove(root); $('#ov').innerHTML = ''; $('#pick').classList.add('show'); };

// ============================================================ LOOP
function resize() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
if (isTouch()) { document.body.classList.add('touch'); joy = new Joystick($('#joy')); }
buildPicker();
speed = clamp(+Q.get('speed') || 1, .25, 64);
let acc = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, .1); last = now;
  if (G && !G.over) { acc += dt * speed; let n = 0; while (acc >= STEP && n < 600) { step(STEP); acc -= STEP; n++; } if (n >= 600) acc = 0; }
  render(dt, now);
  if (G) hud(now);
}
requestAnimationFrame(frame);
if (Q.get('auto')) start({...PICK, hero: Q.get('hero') && byId[Q.get('hero')] ? Q.get('hero') : pickOne(HEROES), auto: true});

// debug and test hooks
window.__lanes = {
  get G() { return G; }, speed: v => { speed = v; }, start: o => start({...PICK, ...o}),
  run(sec) { const n = Math.round(sec / STEP); for (let i = 0; i < n && !G.over; i++) { step(STEP); G.ev = G.ev.filter(e => e.t === 'over'); } return {t: G.t, over: G.over, winner: G.winner}; },
};
