import {painting} from './portraits.js';
// =====================================================================
// AGORA · BESTIARY · QUESTS — a sketch of a campaign mode in the spirit of tabletop wargames.
// Pick a mission on the campaign map, spend renown on a warband from one region's creatures, set them on the
// field, then march. Your creatures fight whatever comes into reach; tap one of yours, then a square, to send it
// there. Each mission has its own goal: hold a shrine through three waves, see a pilgrim's cart down a road, or
// bring down a great beast. A fourth place on the map is kept for the dragon quests (see DRAGON HOOK below).
//
// Shape of the code: QUESTS (data) → SIM (pure rules, fixed 20 Hz step, no DOM, so Node can test it) → VIEW
// (three.js field, figures, tags) → INPUT (tap or click: place, select, order) → HUD, map and briefing → LOOP.
// Kind synergies work as in the autochess game (KINDS in ../../js/data.js) but are tuned for a real-time field.
//
// Test hooks: window.__quest {G, start(qid, region), auto(), run(seconds), speed(v)};
// URL ?auto=1&q=shrine&region=europe&speed=6 musters a warband by itself and marches.
// =====================================================================
import {THREE, byId, CREATURES, KINDS, REALMS, YOU, THEM, GOLD, clamp, rand, pickOne, makeRenderer, addLights, brazier, flicker,
  creatureFigure, powerOf, Overlay, FX, statsOf, isTouch} from './common.js';
import {RIGGED} from '../../js/roster.js';
import {MODES} from '../../js/data.js';

const $ = s => document.querySelector(s);
const Q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const STEP = 1 / 20;
export const COLS = 9, ROWS = 11;
const cx = c => c - (COLS - 1) / 2, cz = r => r - (ROWS - 1) / 2;          // tile → world
const tc = x => Math.round(x + (COLS - 1) / 2), tr = z => Math.round(z + (ROWS - 1) / 2);
const has = ids => ids.filter(id => byId[id]);

// ============================================================ QUESTS
// zone: the rows you may set your warband on. waves: [{at: seconds into the wave, id, n, star, from}]
// from: 'top' | 'left' | 'right' | 'flanks' (left and right, upper half). hpMul scales the foes of that quest.
export const QUESTS = [
  {id: 'shrine', name: 'Hold the Shrine', place: 'The hill shrine', x: 22, y: 62, type: 'hold', renown: 12, slots: 5, hpMul: 1,
    lede: 'Raiders from the barrows want the shrine’s fire. Keep it burning through three waves.',
    goals: ['The shrine must still stand when the third wave is beaten.', 'Foes come from the north and the flanks.'],
    zone: [3, 8], shrine: {c: 4, r: 2, hp: 2600},
    waves: [
      [{at: 0, id: 'ghoul', n: 3, from: 'top'}, {at: 4, id: 'peri', n: 2, from: 'flanks'}],
      [{at: 0, id: 'ghoul', n: 3, from: 'top'}, {at: 2, id: 'ifrit', n: 2, from: 'top'}, {at: 6, id: 'nasnas', n: 2, from: 'flanks'}],
      [{at: 0, id: 'ghoul', n: 4, from: 'top'}, {at: 3, id: 'ifrit', n: 2, from: 'flanks'}, {at: 7, id: 'whitediv', n: 1, from: 'top', elite: true}],
    ]},
  {id: 'road', name: 'The Pilgrim Road', place: 'The salt road', x: 50, y: 34, type: 'escort', renown: 11, slots: 5, hpMul: 1.05,
    lede: 'A pilgrim’s cart must cross the dunes to the oasis. Things in the sand would rather it did not.',
    goals: ['Bring the cart to the far end of the road.', 'It stops while a foe stands next to it. Clear them away.'],
    zone: [7, 10], cart: {hp: 2200, speed: .42, path: [[4, 10], [4, 7.5], [2, 5.5], [6, 3.5], [4, 1.5], [4, 0]]},
    waves: [
      [{at: 2, id: 'girtablilu', n: 3, from: 'flanks'}, {at: 8, id: 'ghoul', n: 2, from: 'top'}],
      [{at: 0, id: 'kusarikku', n: 2, from: 'flanks'}, {at: 4, id: 'girtablilu', n: 3, from: 'flanks'}, {at: 9, id: 'huma', n: 2, from: 'top'}],
      [{at: 0, id: 'manticore', n: 2, from: 'flanks'}, {at: 4, id: 'kusarikku', n: 2, from: 'top'}, {at: 8, id: 'karkadann', n: 1, from: 'top', elite: true}],
    ]},
  {id: 'beast', name: 'The Beast of the Marsh', place: 'The black marsh', x: 77, y: 60, type: 'boss', renown: 14, slots: 6, hpMul: 1.1,
    lede: 'The many-headed thing in the marsh has woken. Cut it down before it grows too many heads.',
    goals: ['Defeat the beast.', 'Every 12 seconds it calls more of its brood. Every 15 it grows a head and hits harder.'],
    zone: [7, 10], boss: {id: 'tiamat', c: 4, r: 1, hpMul: 5.5, atkMul: 1},
    waves: [
      [{at: 0, id: 'ghoul', n: 2, from: 'top'}],
    ]},
];
// DRAGON HOOK. The Bestiary's dragon layer (a separate piece of work) unlocks each dragon with a quest. When it
// lands, push one entry per dragon here: {id: 'lair-<dragonId>', type: 'boss', boss: {id: <dragonId>, ...},
// reward: {dragon: <dragonId>}}. Winning such a quest calls grantDragon(), which writes to the save the
// autochess shop can read. Until then the map shows one locked lair.
export const DRAGON_QUESTS = [];
const LOCKED = {id: 'lair', name: 'The Dragon’s Lair', place: 'Far mountains', x: 88, y: 22, locked: true,
  lede: 'Dragon quests open here once dragons join the Bestiary.'};
const SAVE_KEY = 'agora-quests-v1';
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {done: {}, dragons: {}}; } catch { return {done: {}, dragons: {}}; } };
const save = s => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch {} };
export function grantDragon(id) { const s = load(); s.dragons[id] = true; save(s); }

// kind synergies for a real-time field: [2, 4, 6] copies of a kind on your side
const SYN = {
  beast: [.15, .25, .4],          // heal for this share of damage dealt
  serpent: [20, 35, 60],          // poison a second for 3 seconds on every hit
  winged: [.15, .25, .4],         // dodge chance
  guardian: [20, 45, 80],         // armour
  trickster: [.35, .65, 1],       // power filled at the start
  deathless: [.25, .4, .6],       // rise once at this share of health
};
export function synergies(units) {
  const n = {}; for (const u of units) for (const k of byId[u.cid].kinds) n[k] = (n[k] || 0) + 1;
  const out = {}; for (const k in n) { let t = 0; KINDS[k].th.forEach((v, i) => { if (n[k] >= v) t = i + 1; }); out[k] = {n: n[k], tier: t}; }
  return out;
}

// ============================================================ SIM (no DOM)
let G = null, UID = 1;
const HERO = {hp: 1.35, atk: 1.25}, GUARD = 2.6;   // GUARD: how far (in squares) your creatures leave their post to fight
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const emit = ev => { if (G.ev.length < 300 || ev.t === 'over') G.ev.push(ev); };

function unitOf(cid, team, x, z, star = 1, mul = 1) {
  const d = byId[cid], s = statsOf(cid, star);
  // your warband are the heroes of the tale: a little tougher than the same creature on the other side
  const hp = Math.round(s.hp * (team ? mul : HERO.hp));
  return {uid: UID++, kind: 'unit', cid, team, star, x, z, post: {x, z}, order: null, face: team ? 0 : Math.PI,
    hp, maxhp: hp, atk: Math.round(s.atk * (team ? .9 + .1 * mul : HERO.atk)), as: s.as, arm: s.arm, range: Math.max(1, s.range) + .15,
    mana: 0, maxMana: s.mana, cd: rand(.1, .5), stun: 0, poison: [], alive: true, target: null, pw: powerOf(cid),
    spd: d.kinds.includes('winged') ? 1.6 : d.kinds.includes('guardian') ? 1 : 1.25, r: .32, dodge: 0, steal: 0, venom: 0, revive: d.revive || 0, revived: false,
    hasteT: 0, shield: 0, lunge: 0};
}

export function newMission(qid, region, opts = {}) {
  if (!REGIONS.some(m=>m.id === region)) region = 'mideast';
  const q = QUESTS.concat(DRAGON_QUESTS).find(x => x.id === qid);
  UID = 1;
  G = {q, region, t: 0, phase: 'muster', units: [], ev: [], wave: -1, waveT: 0, spawned: 0, queue: [], renown: q.renown, over: null,
    obj: null, boss: null, sel: null, bossT: 0, headT: 0, lost: 0, speed: 1};
  if (q.shrine) G.obj = {uid: UID++, kind: 'shrine', team: 0, x: cx(q.shrine.c), z: cz(q.shrine.r), hp: q.shrine.hp, maxhp: q.shrine.hp, r: .7, alive: true, arm: 20};
  if (q.cart) { const p = q.cart.path[0]; G.obj = {uid: UID++, kind: 'cart', team: 0, x: cx(p[0]), z: cz(p[1]), hp: q.cart.hp, maxhp: q.cart.hp, r: .55, alive: true, arm: 30, leg: 1, face: Math.PI}; }
  if (q.boss) {
    const b = unitOf(q.boss.id, 1, cx(q.boss.c), cz(q.boss.r), 1, q.boss.hpMul * q.hpMul);
    b.big = true; b.atk = Math.round(b.atk * q.boss.atkMul); b.range = 1.8; b.r = .8; b.spd = .7; b.heads = 2; G.boss = b; G.units.push(b);
  }
  return G;
}
export const pool = region => CREATURES.filter(c => RIGGED.has(c.id) && REALMS[c.realm] && REALMS[c.realm].region === region).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
export const inZone = (c, r) => c >= 0 && c < COLS && r >= G.q.zone[0] && r <= G.q.zone[1] && !blocked(c, r);
const blocked = (c, r) => (G.obj && tc(G.obj.x) === c && tr(G.obj.z) === r) || (G.q.cart && G.q.cart.path.some(p => p[0] === c && Math.round(p[1]) === r));
export const allies = () => G.units.filter(u => u.team === 0 && u.alive);
export const foes = () => G.units.filter(u => u.team === 1 && u.alive);
export function place(cid, c, r) {
  const d = byId[cid]; if (G.phase !== 'muster' || !inZone(c, r) || d.cost > G.renown || allies().length >= G.q.slots) return false;
  if (G.units.some(u => u.team === 0 && tc(u.x) === c && tr(u.z) === r)) return false;
  G.units.push(unitOf(cid, 0, cx(c), cz(r))); G.renown -= d.cost; return true;
}
export function unplace(u) { if (G.phase !== 'muster' || u.team !== 0) return; G.units = G.units.filter(x => x !== u); G.renown += byId[u.cid].cost; }
// a sensible warband for tests and ?auto=1: spend the renown, front-liners on the squares nearest what you guard
export function autoMuster() {
  const P = pool(G.region).slice().sort((a, b) => b.cost - a.cost);
  const goal = G.obj || {x: 0, z: cz(G.q.zone[0] - 2)}, free = [];
  for (let r = G.q.zone[0]; r <= G.q.zone[1]; r++) for (let c = 0; c < COLS; c++) if (inZone(c, r)) free.push({c, r, d: Math.hypot(cx(c) - goal.x, cz(r) - goal.z)});
  free.sort((a, b) => a.d - b.d);
  for (let tries = 0; allies().length < G.q.slots && tries < 200; tries++) {
    const left = G.q.slots - allies().length - 1, fit = P.filter(d => d.cost <= G.renown - left); if (!fit.length) break;
    const d = pickOne(fit.slice(0, 6)), front = d.kinds.includes('guardian') || d.range <= 1;
    const spots = free.filter(t => !G.units.some(u => u.team === 0 && tc(u.x) === t.c && tr(u.z) === t.r));
    const t = front ? spots[0] : spots[Math.min(spots.length - 1, 2 + Math.floor(rand(0, 4)))]; if (!t) break;
    place(d.id, t.c, t.r);
  }
}
function applySynergy() {
  const S = synergies(allies()); G.syn = S;
  for (const u of allies()) {
    const k = byId[u.cid].kinds, T = key => S[key] ? S[key].tier : 0;
    if (T('guardian') && k.includes('guardian')) u.arm += SYN.guardian[T('guardian') - 1];
    if (T('winged') && k.includes('winged')) u.dodge = SYN.winged[T('winged') - 1];
    if (T('beast') && k.includes('beast')) u.steal = SYN.beast[T('beast') - 1];
    if (T('serpent') && k.includes('serpent')) u.venom = SYN.serpent[T('serpent') - 1];
    if (T('trickster') && k.includes('trickster')) u.mana = u.maxMana * SYN.trickster[T('trickster') - 1];
    if (T('deathless') && k.includes('deathless')) u.revive = Math.max(u.revive, SYN.deathless[T('deathless') - 1]);
  }
}
export function march() {
  if (G.phase !== 'muster' || !allies().length) return false;
  if (G.q.type === 'escort') for (const u of allies()) u.off = {x: u.post.x - G.obj.x, z: u.post.z - G.obj.z};
  applySynergy(); G.phase = 'fight'; nextWave(); return true;
}
function nextWave() {
  // a breath between waves: the warband binds its wounds
  if (G.wave >= 0) for (const u of allies()) heal(u, u.maxhp * .35);
  G.wave++; G.waveT = 0;
  if (G.wave >= G.q.waves.length) { if (G.q.type !== 'boss') return; G.wave = G.q.waves.length - 1; }
  G.queue = G.q.waves[G.wave].flatMap(s => Array.from({length: s.n}, (_, i) => ({...s, at: s.at + i * .7, i})));
  emit({t: 'wave', n: G.wave + 1});
}
function edgePoint(from, i) {
  const side = from === 'flanks' ? (i % 2 ? 'right' : 'left') : from;
  if (side === 'top') return {x: cx(rand(0, COLS - 1)), z: cz(-1.2)};
  const z = cz(rand(0, G.q.type === 'escort' ? ROWS - 3 : ROWS / 2));
  return {x: side === 'left' ? cx(-1.2) : cx(COLS + .2), z};
}
function spawn(s) {
  if (!byId[s.id]) return;
  const p = edgePoint(s.from, s.i), u = unitOf(s.id, 1, p.x, p.z, s.star || 1, G.q.hpMul * (1 + .08 * G.wave));
  if (s.elite) { u.maxhp = u.hp = Math.round(u.hp * 1.6); u.elite = true; }
  G.units.push(u); G.spawned++; emit({t: 'spawn', u});
}

// ---- combat
function hurt(src, dst, amt, cls = '') {
  if (!dst.alive) return 0;
  if (dst.dodge && Math.random() < dst.dodge && cls !== 'po') { emit({t: 'num', e: dst, v: 'dodge', cls: 'mi'}); return 0; }
  let dmg = amt * 100 / (100 + (dst.arm || 0));
  if (dst.shield) { const s = Math.min(dst.shield, dmg); dst.shield -= s; dmg -= s; }
  dmg = Math.round(dmg); dst.hp -= dmg;
  if (src && src.steal && src.alive) src.hp = Math.min(src.maxhp, src.hp + dmg * src.steal);
  if (dst.kind === 'unit') dst.mana = Math.min(dst.maxMana, dst.mana + 5);
  if (dmg > 0) emit({t: 'num', e: dst, v: '-' + dmg, cls});
  if (dst.hp <= 0) die(dst, src);
  return dmg;
}
function die(e, by) {
  if (e.revive && !e.revived) { e.revived = true; e.hp = Math.round(e.maxhp * e.revive); e.poison = []; emit({t: 'rise', e}); return; }
  e.alive = false; e.hp = 0; emit({t: 'die', e});
  if (e.kind === 'unit' && e.team === 0) G.lost++;
  if (e.kind === 'unit' && e.team === 1 && !e.big) G.renown += 0;   // renown is for the muster only in this sketch
  if (e === G.obj) end(false, G.q.type === 'hold' ? 'The shrine’s fire is out.' : 'The cart is lost.');
  if (e === G.boss) end(true, 'The beast is down.');
  if (e.team === 0 && e.kind === 'unit' && !allies().length) end(false, 'Your warband has fallen.');
}
function heal(e, amt) { if (!e.alive) return; const a = Math.min(amt, e.maxhp - e.hp); e.hp += a; if (a > 15) emit({t: 'num', e, v: '+' + Math.round(a), cls: 'he'}); }
function attack(u, t) {
  u.cd = 1 / (u.as * (u.hasteT > G.t ? 1.3 : 1)); u.face = Math.atan2(t.x - u.x, t.z - u.z); u.lunge = .2;
  emit({t: 'atk', a: u, b: t, ranged: u.range > 1.5});
  hurt(u, t, u.atk);
  if (u.venom && t.alive && t.kind === 'unit') t.poison.push({dps: u.venom, left: 3, src: u});
  u.mana = Math.min(u.maxMana, u.mana + 10);
  if (u.mana >= u.maxMana) cast(u, t);
}
function cast(u, t) {
  const P = u.pw, p = P.p * (u.star === 2 ? 1.6 : u.star === 3 ? 2.6 : 1); u.mana = 0;
  const mine = G.units.filter(x => x.alive && x.team === u.team), theirs = G.units.filter(x => x.alive && x.team !== u.team);
  emit({t: 'cast', e: u, name: P.name, fam: P.fam});
  if (P.fam === 'mend') {
    const hurtList = mine.slice().sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp).slice(0, 3);
    if (G.obj && G.obj.alive && u.team === 0 && G.obj.hp < G.obj.maxhp * .7) hurtList.push(G.obj);
    for (const a of hurtList) { if (P.type === 'shield') { a.shield = (a.shield || 0) + p * .8; emit({t: 'shield', e: a}); } else heal(a, p * .8); }
  } else if (P.fam === 'rally') { for (const a of mine) if (dist(a, u) < 3) a.hasteT = G.t + 4; emit({t: 'rally', e: u}); }
  else if (P.fam === 'burst') {
    const R = Math.max(1.4, P.r || 1.6), c = t && t.alive ? t : u;
    for (const f of theirs) if (dist(f, c) <= R) { hurt(u, f, p * .75, 'ab'); if (P.stun) f.stun = Math.max(f.stun || 0, P.stun * .7); if (P.poison) f.poison && f.poison.push({dps: P.poison / 3, left: 3, src: u}); }
    emit({t: 'burst', at: {x: c.x, z: c.z}, r: R, team: u.team});
  } else if (t && t.alive) {
    const d = hurt(u, t, p, 'ab'); if (P.stun && t.kind === 'unit') t.stun = Math.max(t.stun || 0, P.stun); if (P.drain) heal(u, d);
  }
}
function nearest(u, list, R = Infinity) { let b = null, bd = R; for (const x of list) { const d = dist(u, x) - (x.r || .3); if (d <= bd) { bd = d; b = x; } } return b; }
function walk(e, x, z, dt, stop = .08) {
  const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz); if (d <= stop) return true;
  const s = Math.min(d, e.spd * (e.hasteT > G.t ? 1.2 : 1) * dt); e.x += dx / d * s; e.z += dz / d * s; e.face = Math.atan2(dx, dz); return false;
}
// Your creatures hold a post. They fight anything in reach, and step out to meet a foe that comes within GUARD
// squares of the post, then walk back. On the escort the posts travel with the cart, so the warband keeps its
// formation around it. An order moves the post.
function postOf(u) { return G.q.type === 'escort' && G.obj && u.off ? {x: clamp(G.obj.x + u.off.x, cx(0), cx(COLS - 1)), z: clamp(G.obj.z + u.off.z, cz(0), cz(ROWS - 1))} : u.post; }
function allyThink(u, dt) {
  if (u.order) {
    if (walk(u, u.order.x, u.order.z, dt)) { u.post = u.order; if (u.off) u.off = {x: u.post.x - G.obj.x, z: u.post.z - G.obj.z}; u.order = null; }
    const t = nearest(u, foes(), u.range); if (t && u.cd <= 0) attack(u, t);   // shoot on the move, but keep walking
    return;
  }
  const P = postOf(u), inReach = nearest(u, foes(), u.range);
  if (inReach) { if (u.cd <= 0) attack(u, inReach); return; }
  const t = nearest(P, foes(), GUARD + u.range);
  if (t) walk(u, t.x, t.z, dt, u.range * .85); else walk(u, P.x, P.z, dt);
}
function foeThink(u, dt) {
  const near = nearest(u, allies(), u.range + (u.big ? 2.5 : 1.4));
  const goal = G.obj && G.obj.alive ? G.obj : nearest(u, allies());
  const t = near || goal; if (!t) return;
  if (dist(u, t) - (t.r || .3) <= u.range) { if (u.cd <= 0) attack(u, t); } else walk(u, t.x, t.z, dt, u.range * .8);
}
function bossThink(b, dt) {
  G.bossT += dt; G.headT += dt;
  if (G.bossT >= 12) { G.bossT = 0; G.queue.push({id: pickOne(has(['ghoul', 'peri', 'nasnas'])), n: 1, from: 'flanks', at: G.waveT, i: Math.floor(rand(0, 2))}); emit({t: 'say', v: 'The beast calls its brood.'}); }
  if (G.headT >= 15) { G.headT = 0; b.heads++; b.atk = Math.round(b.atk * 1.08); emit({t: 'say', v: 'It grows another head.'}); }
  foeThink(b, dt);
}
function cartThink(o, dt) {
  const P = G.q.cart.path; if (o.leg >= P.length) return;
  if (foes().some(f => dist(f, o) < 1.3)) { o.blocked = true; return; }
  o.blocked = false; o.speed = G.q.cart.speed;
  const [c, r] = P[o.leg], x = cx(c), z = cz(r), dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), s = Math.min(d, o.speed * dt);
  if (d > .01) { o.x += dx / d * s; o.z += dz / d * s; o.face = Math.atan2(dx, dz); }
  if (d <= .02) { o.leg++; if (o.leg >= P.length) end(true, 'The pilgrim reaches the oasis.'); }
}
function end(won, why) {
  if (G.over) return; G.over = {won, why}; G.phase = 'over';
  if (won) { const s = load(); s.done[G.q.id] = Math.max(s.done[G.q.id] || 0, G.lost === 0 ? 3 : G.lost <= 2 ? 2 : 1); save(s); if (G.q.reward && G.q.reward.dragon) grantDragon(G.q.reward.dragon); }
  emit({t: 'over', won, why});
}
export function step(dt) {
  if (G.phase !== 'fight') return;
  G.t += dt; G.waveT += dt;
  while (G.queue.length && G.queue[0].at <= G.waveT) spawn(G.queue.shift());
  G.queue.sort((a, b) => a.at - b.at);
  for (const u of G.units) {
    if (!u.alive) continue;
    u.cd -= dt; u.lunge = Math.max(0, u.lunge - dt);
    if (u.poison && u.poison.length) { for (const p of u.poison) { p.left -= dt; hurtTick(p.src, u, p.dps * dt); } u.poison = u.poison.filter(p => p.left > 0); if (!u.alive) continue; }
    if (u.stun > 0) { u.stun -= dt; continue; }
    if (u === G.boss) bossThink(u, dt); else if (u.team === 0) allyThink(u, dt); else foeThink(u, dt);
  }
  if (G.obj && G.obj.kind === 'cart' && G.obj.alive) cartThink(G.obj, dt);
  separate();
  // a wave is beaten when nothing is left to come and no foe stands
  if (!G.over && !G.queue.length && !foes().length && G.q.type !== 'boss') {
    if (G.wave >= G.q.waves.length - 1) { if (G.q.type === 'hold') end(true, 'The shrine still burns.'); }
    else if (G.waveT > 2) { G.pause = (G.pause || 0) + dt; if (G.pause > 2.5) { G.pause = 0; nextWave(); } }
  }
  if (G.q.type === 'escort' && !G.queue.length && G.wave < G.q.waves.length - 1 && G.waveT > 22) nextWave();
  G.units = G.units.filter(u => u.alive || u.team === 0 || G.t - (u.diedAt ??= G.t) < 1.2);
}
let tickAcc = {};
function hurtTick(src, u, amt) { tickAcc[u.uid] = (tickAcc[u.uid] || 0) + amt; if (tickAcc[u.uid] >= 10) { const a = Math.floor(tickAcc[u.uid]); tickAcc[u.uid] -= a; hurt(src, u, a, 'po'); } }
function separate() {
  const L = G.units.filter(u => u.alive);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .001, min = (a.r + b.r) * .9;
    if (d < min) { const k = (min - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
  }
  for (const u of L) if (u.team === 0) { u.x = clamp(u.x, cx(-.4), cx(COLS - .6)); u.z = clamp(u.z, cz(-.4), cz(ROWS - .6)); }
}
export function order(u, c, r) { if (!u || !u.alive || u.team !== 0 || c < 0 || c >= COLS || r < 0 || r >= ROWS) return false; u.order = {x: cx(c), z: cz(r)}; emit({t: 'order', u, c, r}); return true; }
export const state = () => G;

// Everything below needs a browser. Node imports this file for tests and stops here.
if (typeof document !== 'undefined') boot();

function boot() {
// ============================================================ VIEW
const canvas = $('#gl'), R = makeRenderer(canvas), S = new THREE.Scene();
S.background = new THREE.Color(0x07060a); S.fog = new THREE.Fog(0x07060a, 18, 38);
const cam = new THREE.PerspectiveCamera(40, 1, .3, 120);
addLights(S, 9, !R.lite);
const fx = new FX(S), ov = new Overlay($('#ov'), cam, canvas);
const M = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: .82, flatShading: true, ...o});
let world = new THREE.Group(); S.add(world);
const figs = new Map(); let tiles = null, tileBase = [], objFig = null, objTag = null, selRing = null, orderMark = null;
const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), M(0x120e12)); ground.rotation.x = -Math.PI / 2; ground.position.y = -.06; ground.receiveShadow = true; S.add(ground);

const LOOK = {
  hold: {a: 0xa9a08a, b: 0x958b76, edge: 0x2a3022, tree: 0x3f5a3a},
  escort: {a: 0xd8bf8a, b: 0xc8ac78, edge: 0x5a4630, tree: 0x6a8a4a},
  boss: {a: 0x5a6a52, b: 0x4c5c46, edge: 0x1c2a20, tree: 0x2f4a36},
};
function buildField() {
  S.remove(world); world = new THREE.Group(); S.add(world); figs.forEach(f => f.tag.remove()); figs.clear();
  if (objTag) { objTag.remove(); objTag = null; }
  const L = LOOK[G.q.type], n = COLS * ROWS;
  tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(.95, .1, .95), M(0xffffff, {roughness: .7}), n); tiles.receiveShadow = true; tileBase = [];
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  const road = new Set(); if (G.q.cart) { const P = G.q.cart.path; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k <= 10; k++) road.add(Math.round(P[i][0] + (P[i + 1][0] - P[i][0]) * k / 10) + ',' + Math.round(P[i][1] + (P[i + 1][1] - P[i][1]) * k / 10)); }
  for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i++) {
    m4.makeTranslation(cx(c), 0, cz(r)); tiles.setMatrixAt(i, m4);
    col.setHex((r + c) % 2 ? L.a : L.b); if (road.has(c + ',' + r)) col.setHex(0x8a6a44).offsetHSL(0, 0, (r + c) % 2 ? .03 : 0);
    tileBase.push(col.clone()); tiles.setColorAt(i, col);
  }
  world.add(tiles);
  const dais = new THREE.Mesh(new THREE.BoxGeometry(COLS + .8, .3, ROWS + .8), M(0x2a2228)); dais.position.y = -.17; dais.receiveShadow = true; world.add(dais);
  // trees and rocks around the edge, instanced so a phone draws them in two calls
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(.45, 1.5, 6), M(L.tree), 40), rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.35, 0), M(0x5a5450), 30);
  let ti = 0, ri = 0;
  for (let k = 0; k < 70; k++) {
    const a = rand(0, Math.PI * 2), rx = (COLS / 2 + rand(1, 4)) * Math.sign(Math.cos(a)), rz = rand(-ROWS / 2 - 3, ROWS / 2 + 3);
    const x = Math.abs(Math.cos(a)) > .3 ? rx : rand(-COLS / 2 - 3, COLS / 2 + 3), z = Math.abs(Math.cos(a)) > .3 ? rz : (ROWS / 2 + rand(1, 3)) * Math.sign(Math.sin(a));
    const s = rand(.7, 1.4); m4.compose(new THREE.Vector3(x, s * .7, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand(0, 6), 0)), new THREE.Vector3(s, s, s));
    if (k % 2 && ti < 40) trees.setMatrixAt(ti++, m4); else if (ri < 30) { m4.compose(new THREE.Vector3(x, .15, z), new THREE.Quaternion(), new THREE.Vector3(s, s * .7, s)); rocks.setMatrixAt(ri++, m4); }
  }
  trees.count = ti; rocks.count = ri; trees.castShadow = rocks.castShadow = true; world.add(trees, rocks);
  for (const [x, z] of [[-COLS / 2 - .6, -ROWS / 2 - .6], [COLS / 2 + .6, -ROWS / 2 - .6], [-COLS / 2 - .6, ROWS / 2 + .6], [COLS / 2 + .6, ROWS / 2 + .6]]) brazier(world, x, z);
  // the thing you defend
  objFig = null;
  if (G.obj) {
    objFig = G.obj.kind === 'shrine' ? shrine() : cart(); objFig.position.set(G.obj.x, 0, G.obj.z); world.add(objFig);
    objTag = ov.tag('ward big nomp', G.obj.kind === 'shrine' ? 'The Shrine' : 'The Cart');
  }
  selRing = new THREE.Mesh(new THREE.TorusGeometry(.46, .05, 6, 28), new THREE.MeshBasicMaterial({color: GOLD})); selRing.rotation.x = Math.PI / 2; selRing.visible = false; world.add(selRing);
  orderMark = new THREE.Mesh(new THREE.RingGeometry(.25, .36, 24), new THREE.MeshBasicMaterial({color: GOLD, transparent: true, side: THREE.DoubleSide})); orderMark.rotation.x = -Math.PI / 2; orderMark.position.y = .07; orderMark.visible = false; world.add(orderMark);
  if (!R.lite) world.traverse(o => { if (o.isMesh && o !== tiles) o.castShadow = true; });
  paintZone(); fit();
}
function shrine() {
  const g = new THREE.Group(), stone = M(0xe8dcc4), base = new THREE.Mesh(new THREE.BoxGeometry(1.5, .18, 1.5), stone); base.position.y = .1; g.add(base);
  for (const [x, z] of [[-.55, -.55], [.55, -.55], [-.55, .55], [.55, .55]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, 1.1, 8), stone); c.position.set(x, .74, z); g.add(c); }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.15, .5, 4), M(0xb08a5a)); roof.position.y = 1.55; roof.rotation.y = Math.PI / 4; g.add(roof);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(.18, .45, 7), new THREE.MeshBasicMaterial({color: 0xffb35a})); fire.position.y = .5; fire.userData.flame = true; g.add(fire);
  const p = new THREE.PointLight(0xff9a4a, 5, 5, 1.6); p.position.y = .9; g.add(p); return g;
}
function cart() {
  const g = new THREE.Group(), wood = M(0x7a5232), body = new THREE.Mesh(new THREE.BoxGeometry(.6, .32, .9), wood); body.position.y = .42; g.add(body);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .9, 10, 1, false, 0, Math.PI), M(0xe8dcc4)); cover.rotation.z = Math.PI / 2; cover.rotation.y = Math.PI / 2; cover.position.y = .58; g.add(cover);
  for (const [x, z] of [[-.34, -.28], [.34, -.28], [-.34, .3], [.34, .3]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .06, 12), M(0x3a2a1a)); w.rotation.z = Math.PI / 2; w.position.set(x, .18, z); g.add(w); }
  const lamp = new THREE.Mesh(new THREE.IcosahedronGeometry(.07, 0), new THREE.MeshBasicMaterial({color: 0xffd27a})); lamp.position.set(0, .8, .45); lamp.userData.flame = true; g.add(lamp); return g;
}
function paintZone() {
  if (!tiles) return; const c = new THREE.Color();
  for (let r = 0, i = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++, i++) {
    c.copy(tileBase[i]); if (G.phase === 'muster' && inZone(k, r)) c.lerp(new THREE.Color(YOU), .28);
    tiles.setColorAt(i, c);
  }
  tiles.instanceColor.needsUpdate = true;
}
// fit the field between the top bar and the dock, whatever the screen's shape
function fit() {
  const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h;
  const top = ($('.top').offsetHeight || 50) + 6, bot = ($('#dock').offsetHeight || 180) + 6, tall = h > w;
  const ang = tall ? 1.02 : .9, corners = [];
  for (const x of [-COLS / 2, COLS / 2]) for (const z of [-ROWS / 2 - .3, ROWS / 2]) for (const y of [0, 1]) corners.push(new THREE.Vector3(x, y, z));
  const usable = (h - top - bot) / h, shift = (top - bot) / h;   // as a share of the screen
  let lo = 4, hi = 60;
  for (let it = 0; it < 22; it++) {
    const d = (lo + hi) / 2; cam.position.set(0, Math.sin(ang) * d, Math.cos(ang) * d); cam.lookAt(0, 0, .3);
    cam.setViewOffset(w, h, 0, -shift * h / 2, w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const okFit = corners.every(v => { const p = v.clone().project(cam); return Math.abs(p.x) <= .97 && p.y <= 1 - 2 * top / h + .02 && p.y >= -1 + 2 * bot / h - .02; });
    if (okFit) hi = d; else lo = d;
  }
  const d = hi; cam.position.set(0, Math.sin(ang) * d, Math.cos(ang) * d); cam.lookAt(0, 0, .3); cam.setViewOffset(w, h, 0, -shift * h / 2, w, h); cam.updateProjectionMatrix();
  void usable;
}
addEventListener('resize', () => { if (G) fit(); });

function figOf(u) {
  let f = figs.get(u.uid); if (f) return f;
  const size = u.big ? 2.1 : .8 + byId[u.cid].cost * .05 + (u.star - 1) * .12 + (u.elite ? .15 : 0);
  f = creatureFigure(u.cid, {size, color: u.team ? THEM : YOU, shadows: !R.lite}); f.g.position.set(u.x, 0, u.z); world.add(f.g);
  f.tag = ov.tag((u.team ? 'them' : 'you') + (u.big ? ' big' : ''), u.big ? byId[u.cid].name : ''); f.bob = rand(0, 6); figs.set(u.uid, f); return f;
}
function syncFigs(dt) {
  const live = new Set();
  for (const u of G.units) {
    const f = figOf(u); live.add(u.uid);
    if (!u.alive) { f.fade = (f.fade ?? 1) - dt * 1.6; f.g.scale.setScalar(Math.max(.01, f.fade)); f.tag.style.display = 'none'; continue; }
    const k = Math.min(1, dt * 12); f.g.position.x += (u.x - f.g.position.x) * k; f.g.position.z += (u.z - f.g.position.z) * k;
    const lungeV = u.lunge > 0 ? Math.sin((.2 - u.lunge) / .2 * Math.PI) * .18 : 0;
    f.body.position.set(Math.sin(u.face) * lungeV, .07 + (u.stun > 0 ? 0 : Math.abs(Math.sin(G.t * 6 + f.bob)) * (moving(u) ? .05 : 0)), Math.cos(u.face) * lungeV);
    f.g.rotation.y += ((u.face - f.g.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 10);
    if (f.mixer) f.mixer.update(dt);
    ov.place(f.tag, f.g.position, u.big ? 2.6 : 1.35, u.hp / u.maxhp, u.big ? null : u.mana / u.maxMana);
  }
  for (const [id, f] of figs) if (!live.has(id)) { world.remove(f.g); f.tag.remove(); figs.delete(id); }
  if (G.obj && objFig) {
    objFig.position.x += (G.obj.x - objFig.position.x) * Math.min(1, dt * 10); objFig.position.z += (G.obj.z - objFig.position.z) * Math.min(1, dt * 10);
    if (G.obj.face != null) objFig.rotation.y = G.obj.face;
    ov.place(objTag, objFig.position, 2, G.obj.hp / G.obj.maxhp, null); objFig.visible = G.obj.alive;
  }
  const s = G.sel && G.sel.alive ? G.sel : null; selRing.visible = !!s; if (s) selRing.position.set(figs.get(s.uid).g.position.x, .1, figs.get(s.uid).g.position.z);
}
const moving = u => !!u.order || u._mv;
function drain() {
  for (const e of G.ev) {
    const f = e.e && figs.get(e.e.uid);
    if (e.t === 'num') { const p = e.e.kind === 'unit' ? (f ? f.g.position : null) : objFig && objFig.position; if (p) ov.num(p, e.v, e.cls); }
    else if (e.t === 'atk' && e.ranged) { const a = figs.get(e.a.uid), bp = e.b.kind === 'unit' ? figs.get(e.b.uid)?.g.position : objFig?.position; if (a && bp) fx.bolt(a.g.position.clone().setY(.7), bp.clone().setY(.6), e.a.team ? 0xff8a8a : 0xffd27a); }
    else if (e.t === 'cast' && f) { ov.num(f.g.position, e.name, 'cast'); fx.ring(f.g.position, e.fam === 'mend' ? 0x8fffb0 : e.fam === 'rally' ? 0xc9a6ff : 0xffb06a, 1); }
    else if (e.t === 'burst') fx.ring(new THREE.Vector3(e.at.x, 0, e.at.z), e.team ? 0xff6a6a : 0xffb06a, e.r, .5);
    else if (e.t === 'shield' && f) fx.ring(f.g.position, 0xd7c27a, .7);
    else if (e.t === 'rise' && f) ov.num(f.g.position, 'Rises', 'cast');
    else if (e.t === 'wave') { const n = G.q.type === 'boss' ? null : e.n; if (n) banner(`Wave ${n} of ${G.q.waves.length}`, n === G.q.waves.length ? 'The last of them' : ''); }
    else if (e.t === 'say') say(e.v);
    else if (e.t === 'order') { orderMark.position.set(cx(e.c), .07, cz(e.r)); orderMark.visible = true; orderMark.userData.t = 1; }
    else if (e.t === 'over') setTimeout(() => showOver(e.won, e.why), 900);
  }
  G.ev.length = 0;
}

// ============================================================ HUD
let pickCid = null, speed = +(Q.get('speed') || 1);
function hud() {
  $('#qName').textContent = G ? G.q.name : 'The campaign';
  $('#renown').textContent = G ? G.renown : 0;
  $('#wave').textContent = !G ? '–' : G.q.type === 'boss' ? (G.boss ? Math.ceil(G.boss.hp / G.boss.maxhp * 100) + '%' : '') : G.phase === 'muster' ? `${G.q.waves.length} waves` : `Wave ${Math.min(G.wave + 1, G.q.waves.length)}/${G.q.waves.length}`;
  $('#goal').textContent = !G ? '' : G.q.type === 'hold' ? 'Hold the shrine' : G.q.type === 'escort' ? (G.obj && G.obj.blocked ? 'The cart is blocked' : 'Guard the cart') : 'Slay the beast';
  if (!G) return;
  $('#cnt').textContent = `${allies().length}/${G.q.slots}`;
  $('#bGo').disabled = G.phase !== 'muster' || !allies().length; $('#bClear').disabled = G.phase !== 'muster';
  document.body.classList.toggle('fighting', G.phase !== 'muster');
  const S = synergies(allies());
  $('#syn').innerHTML = Object.keys(S).sort((a, b) => S[b].tier - S[a].tier || S[b].n - S[a].n).map(k => {
    const K = KINDS[k], t = S[k].tier, next = K.th.find(v => v > S[k].n);
    return `<span class="sy ${t ? 'on' : ''}" style="--c:${K.col}" title="${t ? K.txt[t - 1] : K.about}"><b>${S[k].n}</b>${K.name}${next ? `<small>/${next}</small>` : ''}</span>`;
  }).join('') || `<span class="empty">${G.phase === 'muster' ? 'Two of a kind wake a synergy.' : ''}</span>`;
}
function cards() {
  if (!G) return;
  const P = pool(G.region);
  $('#cards').innerHTML = P.map(d => `<button type="button" class="card c${d.cost} ${pickCid === d.id ? 'sel' : ''} ${d.cost > G.renown ? 'poor' : ''}" data-tier="${d.cost}" data-c="${d.id}" title="${d.ab.name}: ${d.ab.txt.replace('{p}', d.ab.p)}">
    <span class="art" style="--a:${d.look[0]};--b:${d.look[1]}">${painting(d)}</span>
    <span class="cost">${d.cost}</span><span class="cn">${d.name}</span>
    <span class="ct">${d.kinds.map(k => `<i class="chip" style="--c:${KINDS[k].col}">${KINDS[k].name}</i>`).join('')}<i class="chip" style="--c:#cfc4b2">${d.range > 1 ? 'Range ' + d.range : 'Melee'}</i></span></button>`).join('');
}
$('#cards').addEventListener('click', e => {
  const b = e.target.closest('.card'); if (!b || !G || G.phase !== 'muster') return;
  const d = byId[b.dataset.c]; if (d.cost > G.renown) { toast('Not enough renown for the ' + d.name + '.'); return; }
  pickCid = pickCid === d.id ? null : d.id; cards(); if (pickCid) say(`Tap a blue square to set the ${d.name} there.`);
});
$('#bClear').onclick = () => { if (!G || G.phase !== 'muster') return; for (const u of allies().slice()) unplace(u); sync(); };
$('#bGo').onclick = () => go();
$('#bSpeed').onclick = () => { speed = speed >= 3 ? 1 : speed + 1; $('#bSpeed').textContent = speed + '×'; };
function go() { if (!G || !march()) return; pickCid = null; cards(); paintZone(); hud(); fit(); say('Tap one of yours, then a square, to send it there.'); sync(); }
function sync() { hud(); cards(); syncFigs(1); }
let sayT = 0; function say(t) { $('#say').textContent = t; sayT = 6; }
let toastT; function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200); }
function banner(t, p) { $('#banT').textContent = t; $('#banP').textContent = p || ''; const b = $('#banner'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

// ============================================================ CAMPAIGN MAP AND BRIEFING
let region = Q.get('region') || 'mideast', chosen = null;
const REGIONS = MODES.filter(m => m.ready && pool(m.id).length >= 6);
if (!REGIONS.some(m=>m.id === region)) region = 'mideast';
function campaign() {
  const sv = load();
  $('#regions').innerHTML = '<span>Your warband from</span>' + REGIONS.map(m => `<button type="button" class="btn ${m.id === region ? 'on' : ''}" data-r="${m.id}" style="--mc:${m.col}">${m.name}</button>`).join('');
  const L = QUESTS.concat(DRAGON_QUESTS.length ? DRAGON_QUESTS : [LOCKED]);
  const pts = L.map(q => `${q.x},${q.y}`).join(' ');
  $('#map').innerHTML = `<svg viewBox="0 0 100 80" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="rgba(226,183,102,.45)" stroke-width=".6" stroke-dasharray="1.5 1.2"/></svg>` +
    L.map(q => `<button type="button" class="node ${q.locked ? 'locked' : ''} ${sv.done[q.id] ? 'done' : ''}" data-q="${q.id}" style="left:${q.x}%;top:${q.y / .8}%" ${q.locked ? 'aria-disabled="true"' : ''}>
      <i>${q.locked ? '🔒' : sv.done[q.id] ? '✦'.repeat(sv.done[q.id]) : '◆'}</i><b>${q.name}</b><small>${q.place}</small></button>`).join('');
  show('#camp');
}
$('#regions').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { region = b.dataset.r; campaign(); } });
$('#map').addEventListener('click', e => {
  const b = e.target.closest('.node'); if (!b) return;
  if (b.classList.contains('locked')) { toast(LOCKED.lede); return; }
  chosen = QUESTS.concat(DRAGON_QUESTS).find(q => q.id === b.dataset.q);
  $('#bT').textContent = chosen.name; $('#bP').textContent = chosen.lede;
  $('#bL').innerHTML = chosen.goals.map(g => `<li>${g}</li>`).join('') + `<li>Renown to spend: ${chosen.renown}. Up to ${chosen.slots} creatures.</li>`;
  show('#brief');
});
$('#bStart').onclick = () => start(chosen.id, region);
$('#bMap').onclick = () => { if (!G || G.phase !== 'fight' || confirm('Leave this mission?')) campaign(); };
$('#ovMap').onclick = () => campaign();
$('#ovAgain').onclick = () => start(G.q.id, G.region);
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.modal').classList.remove('show'));
function show(sel) { document.querySelectorAll('.modal').forEach(m => m.classList.toggle('show', '#' + m.id === sel)); }
function showOver(won, why) {
  $('#ovT').textContent = won ? 'Quest complete' : 'The quest fails';
  $('#ovP').textContent = why + (won ? ` ${G.lost ? G.lost + ' of your warband fell.' : 'Not one of yours fell.'}` : '');
  show('#over');
}
function start(qid, reg) {
  newMission(qid, reg); pickCid = null; show(null); buildField(); fit(); sync();
  say(isTouch() ? 'Pick a creature below, then tap a blue square.' : 'Pick a creature below, then click a blue square. Enter to march.');
}

// ============================================================ INPUT
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
function tileAt(x, y) {
  const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1), cam);
  if (!ray.ray.intersectPlane(plane, hitP)) return null; return {c: tc(hitP.x), r: tr(hitP.z)};
}
function unitAt(x, y) {
  let best = null, bd = 34; const rect = canvas.getBoundingClientRect();
  for (const u of allies()) { const f = figs.get(u.uid); if (!f) continue; const s = ov.screen(f.g.position, .5); const d = Math.hypot(s.x + rect.left - x, s.y + rect.top - y); if (d < bd) { bd = d; best = u; } }
  return best;
}
canvas.addEventListener('pointerdown', e => {
  if (!G) return; const u = unitAt(e.clientX, e.clientY), t = tileAt(e.clientX, e.clientY);
  if (G.phase === 'muster') {
    if (u && !pickCid) { unplace(u); sync(); toast(byId[u.cid].name + ' sent back to the muster.'); return; }
    if (!pickCid) { say('Pick a creature from the cards first.'); return; }
    if (t && place(pickCid, t.c, t.r)) { if (byId[pickCid].cost > G.renown || allies().length >= G.q.slots) pickCid = null; sync(); }
    else if (t) toast(allies().length >= G.q.slots ? 'The warband is full.' : 'Set your creatures on the blue squares.');
  } else if (G.phase === 'fight') {
    if (u) { G.sel = G.sel === u ? null : u; if (G.sel) say(`${byId[u.cid].name}: tap a square to send it there.`); return; }
    if (G.sel && t) { if (order(G.sel, t.c, t.r)) G.sel = null; }
  }
});
addEventListener('keydown', e => {
  if (e.key === 'Enter' && G && G.phase === 'muster') go();
  else if (e.key === 'Escape' && G) { G.sel = null; pickCid = null; cards(); }
  else if (e.key === ' ' && G && G.phase === 'fight') { speed = speed >= 3 ? 1 : speed + 1; $('#bSpeed').textContent = speed + '×'; e.preventDefault(); }
});

// ============================================================ LOOP
let acc = 0, last = 0, elapsed = 0;
function frame(now = 0) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min((now - last) / 1000, .1) : 0; last = now; elapsed += dt;
  if (G) {
    acc += dt * speed; let n = 0; const before = new Map(G.units.map(u => [u.uid, [u.x, u.z]]));
    while (acc >= STEP && n++ < 40) { step(STEP); acc -= STEP; }
    for (const u of G.units) { const b = before.get(u.uid); u._mv = b && Math.hypot(u.x - b[0], u.z - b[1]) > 1e-4; }
    drain(); syncFigs(dt); hud();
    if (orderMark.visible) { orderMark.userData.t -= dt; orderMark.material.opacity = Math.max(0, orderMark.userData.t); if (orderMark.userData.t <= 0) orderMark.visible = false; }
    if (sayT > 0 && (sayT -= dt) <= 0) $('#say').textContent = '';
  }
  fx.step(dt * Math.max(1, speed * .7)); flicker(S, elapsed); R.render(S, cam);
}
fit(); requestAnimationFrame(frame);
$('#bSpeed').textContent = speed + '×';
window.__quest = {get G() { return G; }, start, auto: () => { autoMuster(); sync(); }, run: s => { for (let t = 0; t < s && G.phase === 'fight'; t += STEP) step(STEP); }, speed: v => { speed = v; }};
if (Q.get('auto')) { start(Q.get('q') || 'shrine', region); autoMuster(); sync(); setTimeout(go, 400); }
else campaign();
}
