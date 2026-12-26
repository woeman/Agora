// =====================================================================
// AGORA · BESTIARY — the fight. Pure rules: no DOM, no three.js, so tools/test-bestiary.mjs can run it in Node.
// A battle is a 7×8 floor, four rows a side as in TFT; side A (you) holds rows 4 to 7, side B (the rival) rows 0 to 3.
// Call battle.step(dt) as often as you like; read battle.units for positions and battle.events for what happened.
// All chance draws come from the battle's own seeded stream, so the same seed gives the same fight.
// =====================================================================
import {byId, TRAITS, BASE, STAR, KIND_MOD, hasTrait, isSkyborne, traitsOf} from './data.js';
import {applyItems} from './items.js';
import {formationTarget, reachOf, sortieTime, STRIKE_HOLD, moveOf, holdsRange, STEP_CELL, leapTime} from './formation.js';

export const COLS = 7, ROWS = 8, HALF = ROWS / 2, MAX_T = 45;
// A boss (modes/js/agora/boss.js) covers `big` squares every way round its own, so distance is measured to its edge.
const cheb = (a, b) => { const d = Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r)), w = (a.big || 0) + (b.big || 0); return w ? Math.max(0, d - w) : d; };
export function rng(seed) { let s = seed >>> 0; const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; next.state = () => s; return next; }

// how many distinct creatures of each trait a side has on the floor, and the tier reached (0 = none).
// A dragon counts as 3 toward its homeland.
export function traitCounts(list) {
  const seen = new Set(), n = {};
  for (const u of list) { if (seen.has(u.cid)) continue; seen.add(u.cid); const d = byId[u.cid]; for (const k of traitsOf(d)) if (TRAITS[k]) n[k] = (n[k] || 0) + (d.dragon && k === d.realm ? 3 : 1); }
  return n;
}
export function tierOf(key, count) { const th = TRAITS[key].th; let t = 0; th.forEach((v, i) => { if (count >= v) t = i + 1; }); return t; }

// stats of a creature at a star level, before synergies
export function statsOf(cid, star) {
  const d = byId[cid], m = KIND_MOD[d.kinds[0]];
  return {hp: Math.round(BASE.hp[d.cost] * m.hp * STAR.hp[star] * (d.hpMul || 1)), atk: Math.round(BASE.atk[d.cost] * m.atk * STAR.atk[star] * (d.atkMul || 1)),
    as: m.as, arm: m.arm || 0, range: d.range || 1, mana: d.mana || 80};
}

let UID = 1;
// Planning must never consume an ID or a draw from a live battle.
export function previewFormation(specs, field = true) {
  const B = {units: specs.map((s,i) => makeUnit(s,'A',-1-i)), side:{A:{},B:{}}, events:[], R:rng(1), t:0};
  if (field) applySynergies(B,'A');
  return B;
}

function makeUnit(spec, side, uid = UID++) {
  const d = byId[spec.cid], s = statsOf(spec.cid, spec.star);
  const u = {uid, cid: spec.cid, side, star: spec.star, c: spec.c, r: spec.r, d,
    hp: s.hp, maxhp: s.hp, atk: s.atk, as: s.as, arm: s.arm, range: s.range, maxMana: s.mana, mana: 0,
    cd: .3 + (spec.c % 3) * .08, moveCd: 0, stun: 0, shield: 0, dodge: 0, steal: 0, venom: 0, revive: d.revive || 0, revived: false,
    atkMul: 1, asMul: 1, dmgMul: 1, buffs: [], poison: [], taunt: null, tauntT: 0, miss: 0, missT: 0, weak: 0, weakT: 0,
    heads: d.ab.n || 0, raged: false, alive: true, target: null,
    crit: 0, leech: 0, splash: 0, abMul: 1, abTaken: 1, manaMul: 1, stunMul: 1, trap: 0, regen: 0};
  applyItems(u, spec.items); // items (items.js) before synergies, so synergies add to them
  return u;
}

export function createBattle(aSpecs, bSpecs, seed = 1, opts = {}) {
  const R = rng(seed);
  const B = {t: 0, units: [], events: [], over: false, winner: null, R, side: {A: {}, B: {}}, formation: !!opts.formation, solid: opts.solid?.size ? opts.solid : null, cover: opts.cover || null};
  for (const s of aSpecs) B.units.push(makeUnit(s, 'A'));
  for (const s of bSpecs) B.units.push(makeUnit(s, 'B'));
  if (opts.boss) B.units.find(u => u.side === 'B').big = opts.boss; // the first of side B is the boss; it stands on (2 × boss + 1)² squares
  for (const side of opts.boss ? ['A'] : ['A', 'B']) applySynergies(B, side); // a boss and its brood light no traits
  if (B.formation) for (const u of B.units) { u.hc = u.c; u.hr = u.r; }
  B.step = dt => step(B, dt);
  B.strike = (t, n) => damage(B, null, t, n, 'light'); // a blow from the place itself, with no creature behind it
  return B;
}

const foes = (B, u) => B.units.filter(v => v.alive && v.side !== u.side);
const friends = (B, u) => B.units.filter(v => v.alive && v.side === u.side);
const at = (B, c, r) => B.units.find(v => v.alive && (v.big ? Math.max(Math.abs(v.c - c), Math.abs(v.r - r)) <= v.big : v.c === c && v.r === r));
// B.solid: squares nobody can stand on (Saga's Last Pool and House of Stone), as squareKey numbers. Shots and wings cross them.
export const squareKey = (c, r) => r * COLS + c;
const free = (B, c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS && !B.solid?.has(squareKey(c, r)) && !at(B, c, r);
const emit = (B, e) => { B.events.push(e); if (B.events.length > 4000) B.events.splice(0, 1000); };

function applySynergies(B, side) {
  const mine = B.units.filter(u => u.side === side), n = traitCounts(mine), S = B.side[side];
  const other = B.units.filter(u => u.side !== side);
  S.counts = n;
  for (const k of Object.keys(n)) {
    const t = tierOf(k, n[k]); if (!t) continue;
    const members = mine.filter(u => hasTrait(u.d, k));
    switch (k) {
      case 'beast': members.forEach(u => u.steal = [0, .25, .35, .5][t]); break;
      case 'serpent': members.forEach(u => u.venom = [0, 20, 35, 60][t]); break;
      case 'winged': members.forEach(u => { u.dodge += [0, .22, .3, .4][t]; u.flyIn = t >= 2; }); break;
      case 'guardian': members.forEach(u => u.arm += [0, 35, 55, 85][t]); if (t >= 2) S.guardAura = 15; break;
      case 'trickster': members.forEach(u => u.mana = Math.max(u.mana, Math.round(u.maxMana * [0, .5, .6, 1][t]))); break;
      case 'deathless': members.forEach(u => u.revive = Math.max(u.revive, [0, .25, .4, .6][t])); break;
      case 'olympus': mine.forEach(u => u.dmgMul *= [1, 1.1, 1.2, 1.35, 1.55][t]); break;
      case 'norse': other.forEach(u => u.asMul *= [1, .9, .82, .72, .65][t]); break;
      case 'wild': members.forEach(u => { u.arm += [0, 25, 50][t]; u.regen += [0, .02, .04][t]; }); break;
      // roles
      case 'bulwark': members.forEach(u => { u.maxhp = Math.round(u.maxhp * [1, 1.35, 1.5, 1.75][t]); u.hp = u.maxhp; }); break;
      case 'juggernaut': members.forEach(u => { u.arm += [0, 15, 30, 50][t]; u.stunMul = [1, 1.3, 1.6, 2][t]; }); break;
      case 'brawler': members.forEach(u => u.atkMul *= [1, 1.3, 1.4, 1.55][t]); break;
      case 'assassin': members.forEach(u => { u.crit += [0, .3, .4, .5][t]; u.ambush = true; }); break; // formation fights: they leap to the back row
      case 'devourer': members.forEach(u => u.leech += [0, .1, .2, .35][t]); break;
      case 'hunter': members.forEach(u => u.splash += [0, .35, .7][t]); break;
      case 'sorcerer': members.forEach(u => u.abMul *= [1, 1.2, 1.45, 1.8][t]); break;
      case 'hexer': other.forEach(u => u.manaMul *= [1, .85, .7, .55][t]); break;
      case 'trapper': members.forEach(u => u.trap = [0, .6, 1.2][t]); break;
      case 'mystic': S.healMul = [1, 1.5, 1.7, 2][t]; break;
      case 'dragonkin': members.forEach(u => u.abTaken *= [1, .75, .6][t]); break;
      case 'nile': S.weigh = t; break;
      case 'west': S.story = [0, 10, 20, 30, 45][t]; break;
      case 'central': members.forEach(u => { const m = [1, 1.2, 1.45, 1.8][t]; u.maxhp = Math.round(u.maxhp * m); u.hp = u.maxhp; }); break;
      case 'south': S.sky = [0, 80, 180, 320][t]; S.skyT = 4; break;
      case 'mesopotamia': other.forEach(u => u.dmgMul *= [1, .9, .8, .7, .55][t]); break;
      case 'persia': mine.forEach(u => u.asMul *= [1, 1.12, 1.24, 1.32, 1.4][t]); break;
      case 'arabia': S.mirage = [0, .22, .28, .35, .45][t]; break;
      case 'india': mine.forEach(u => { u.shield += [0, 100, 200, 320, 480][t]; u.shielded = (u.shielded || 0) + [0, 100, 200, 320, 480][t]; }); break;
      case 'china': members.forEach(u => u.atkMul *= [1, 1.15, 1.3, 1.5, 1.75][t]); break;
      case 'japan': other.forEach(u => { u.miss = Math.max(u.miss, [0, .1, .15, .22, .3][t]); u.missT = 1e9; }); break;
    }
  }
  if (S.mirage) mine.filter(u => u.d.realm === 'arabia').forEach(u => u.dodge = Math.min(.7, (u.dodge || 0) + S.mirage));
  if (S.guardAura) for (const u of mine) if (mine.some(g => g !== u && g.d.kinds.includes('guardian') && cheb(g, u) === 1)) u.arm += S.guardAura;
}

const forcedTarget = u => u.taunt?.alive && u.tauntT > 0 && (!isSkyborne(u.d) || !u.taunt.hidden);
const targetScore = (u, v) => cheb(u, v) + v.hp / v.maxhp * .1 + .01 * Math.abs(v.c - u.c);

function pickTarget(B, u) {
  if (forcedTarget(u)) return u.taunt;
  const lock = u.target?.alive && !u.target.hidden ? u.target : null;
  const flies = isSkyborne(u.d);
  // Interceptions spend a basic attack, without stealing a spell or
  // changing a ground lock. Keep the old pursuit for ground champions.
  if (lock && (!flies || (!isSkyborne(lock.d) && cheb(u, lock) <= u.range))) return lock;
  let best = null, bestScore = Infinity, ground = null, groundScore = Infinity;
  for (const v of foes(B, u)) {
    if (v.hidden) continue;
    const score = targetScore(u, v);
    if (score < bestScore) { bestScore = score; best = v; }
    if (flies && !isSkyborne(v.d) && cheb(u, v) <= u.range && score < groundScore) {
      groundScore = score; ground = v;
    }
  }
  if (ground) return u.target = ground;
  if (lock && (cheb(u, lock) <= u.range || !best || cheb(u, best) > u.range)) return lock;
  return u.target = best;
}

// The two ground runners follow the same rule as circling fliers. Choose
// from logical cells only, so watching, skipping or changing cameras is neutral.
function rubyTarget(B, u) {
  if (u.cid !== 'bahamut') return null;
  u.rubyCount = (u.rubyCount || 0) + 1;
  if (u.rubyCount % 3 || forcedTarget(u)) return null;
  let best = null, score = Infinity;
  for (const v of B.units) {
    if (v.side === u.side || !v.alive || v.hidden || v.untargetable || v.invulnerable) continue;
    const air = isSkyborne(v.d) && !v.grounded;
    if (!air && !v.orbiting && v.cid !== 'mushussu' && v.cid !== 'manticore') continue;
    const distance = cheb(u, v);
    if (distance > 3) continue;
    const q = distance + (air ? 0 : 4);
    if (q < score || (q === score && v.uid < best.uid)) { best = v; score = q; }
  }
  return best;
}

const GROUND_ATTACKS = 2, INTERCEPT_WINDOW = 1.5;
function basicTarget(B, u, normal) {
  if (!isSkyborne(u.d) || forcedTarget(u) || isSkyborne(normal.d) || u.groundAttacksDue > 0) return normal;
  let rival = null, score = Infinity;
  for (const v of B.units) {
    if (v.side === u.side || !v.alive || v.hidden || !isSkyborne(v.d) || cheb(u, v) > u.range) continue;
    // Only one optional challenger at a time. This is never damage immunity.
    if (v.contestedUntil > B.t) continue;
    if (u.contestedUntil > B.t && u.challenger === v.uid) return v;
    const q = targetScore(u, v);
    if (q < score) { score = q; rival = v; }
  }
  return rival || normal;
}

// move one square toward a target, onto the free square that brings us closest. B.shun (a boss match): of two squares just
// as good, the one its marks don't reach
function stepToward(B, u, t) {
  if (B.solid) return stepAround(B, u, t);
  let best = null, bd = cheb(u, t) + .5;
  for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
    if (!dc && !dr) continue; const c = u.c + dc, r = u.r + dr; if (!free(B, c, r)) continue;
    const d = cheb({c, r}, t) + (Math.abs(c - t.c) + Math.abs(r - t.r)) * .01 + (B.shun?.(u, c, r) ? .005 : 0);
    if (d < bd) { bd = d; best = [c, r]; }
  }
  if (best) { u.c = best[0]; u.r = best[1]; emit(B, {t: 'move', u: u.uid}); }
}
// Every square's walk to (c, r) round the solid ones, in steps; the corners of a solid square can't be cut. Who stands
// where is left out: creatures move, stones don't. Squares with no way there are missing.
const AROUND = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const clear = (solid, c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS && !solid.has(squareKey(c, r));
const canStep = (solid, c, r, dc, dr) => clear(solid, c + dc, r + dr) && (!dc || !dr || clear(solid, c + dc, r) && clear(solid, c, r + dr));
export function walks(solid, c, r) {
  const far = new Map([[squareKey(c, r), 0]]), next = [[c, r]];
  for (const [x, y] of next) for (const [dc, dr] of AROUND) {
    const k = squareKey(x + dc, y + dr); if (!canStep(solid, x, y, dc, dr) || far.has(k)) continue;
    far.set(k, far.get(squareKey(x, y)) + 1); next.push([x + dc, y + dr]);
  }
  return far;
}
// the same step where the ground has solid squares in it: along the shortest way round
function stepAround(B, u, t) {
  const far = walks(B.solid, t.c, t.r), here = far.get(squareKey(u.c, u.r)); if (here == null) return;
  let best = null, bd = here + .5;
  for (const [dc, dr] of AROUND) {
    const c = u.c + dc, r = u.r + dr; if (!canStep(B.solid, u.c, u.r, dc, dr) || !free(B, c, r)) continue;
    const d = far.get(squareKey(c, r)) + (Math.abs(c - t.c) + Math.abs(r - t.r)) * .01;
    if (d < bd) { bd = d; best = [c, r]; }
  }
  if (best) { u.c = best[0]; u.r = best[1]; emit(B, {t: 'move', u: u.uid}); }
}
function landBeside(B, u, t, far) {
  if (B.formation) return true; // formation fights: nobody leaves their cell for good; the step-out shows the move
  const opts = [];
  for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) { const c = t.c + dc, r = t.r + dr; if ((dc || dr) && free(B, c, r)) opts.push([c, r]); }
  if (!opts.length) return false;
  opts.sort((a, b) => far ? (Math.abs(b[1] - u.r) - Math.abs(a[1] - u.r)) : (Math.max(Math.abs(a[0] - u.c), Math.abs(a[1] - u.r)) - Math.max(Math.abs(b[0] - u.c), Math.abs(b[1] - u.r))));
  u.c = opts[0][0]; u.r = opts[0][1]; emit(B, {t: 'jump', u: u.uid}); return true;
}

// Hauls v to the free square beside u nearest to where it stood. Unlike the caster's own jumps (landBeside), this moves
// the target for good in formation fights too: what it was doing stops, and it fights on from where it lands.
function dragBeside(B, u, v) {
  if (v.big || cheb(u, v) <= 1) return false; // nobody hauls a boss
  let best = null, bd = Infinity;
  for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
    const c = u.c + dc, r = u.r + dr; if (!free(B, c, r)) continue;
    const d = cheb({c, r}, v) + .01 * (Math.abs(c - v.c) + Math.abs(r - v.r)); if (d < bd) { bd = d; best = [c, r]; }
  }
  if (!best) return false;
  v.c = best[0]; v.r = best[1]; displaced(v); return true;
}
// A champion moved against its will: a sortie or a bound under way ends, and it looks for a foe again.
function displaced(v) { v.out = null; v.leapT = 0; v.target = null; }

// What a philosopher's gift did (modes/js/agora/counsel-ledger.js puts `gift` on a unit). These only count: no roll, stat
// or blow changes. `credit` is keyed by philosopher; `drag` is the share of a blow that armour lets through.
const credit = (u, id, n) => { if (n > 0) { const c = u.credit ??= {}; c[id] = (c[id] || 0) + n; } };
const drag = arm => 100 / (100 + Math.max(0, arm));
function fill(u, x) {
  const was = u.mana; u.mana = Math.min(u.maxMana, u.mana + x);
  const g = u.gift?.mana; if (g) credit(u, g.id, (u.mana - was) * (1 - 1 / g.m));
}

// B.cover (Saga's House of Stone): behind a wall of your own, right in front of you, a creature takes `less` of every blow and
// deals `more` with its own
export const inCover = (B, u) => { const r = u.r + (u.side === 'A' ? -1 : 1); return (u.side === 'A') === (r >= HALF) && !!B.solid?.has(squareKey(u.c, r)); };
function damage(B, src, tgt, amt, how, manaShare = 1) {
  if (!tgt.alive) return 0;
  if (how === 'atk') {
    const roll = tgt.dodge ? B.R() : 1;
    if (roll < tgt.dodge) {
      if (tgt.gift?.dodge && roll >= tgt.dodge - tgt.gift.dodge.v) { credit(tgt, tgt.gift.dodge.id, 1); }
      emit(B, {t: 'dodge', u: tgt.uid});
      // Cynics (Diogenes' counsel) dodge, then jeer: the attacker can't look away for a moment.
      if (tgt.jeer && src && src.alive && src.side !== tgt.side && !(src.tauntT > 0)) { src.taunt = tgt; src.tauntT = 1.5; emit(B, {t: 'taunt', u: tgt.uid, a: src.uid}); }
      return 0;
    }
    if (src.missT > 0 && B.R() < src.miss) { emit(B, {t: 'miss', u: src.uid}); return 0; }
  }
  let n = amt * (src ? src.dmgMul * (src.weakT > 0 ? 1 - src.weak : 1) : 1);
  // Stoics (Marcus Aurelius' or Epictetus' counsel) raise a guard: a share of blows glance off for 40%.
  if (how === 'atk' && tgt.guard && B.R() < tgt.guard) { if (tgt.gift?.guard) credit(tgt, tgt.gift.guard, n * .6 * drag(tgt.arm)); n *= .4; emit(B, {t: 'guard', u: tgt.uid}); }
  // an Assassin's first blow after its leap always crits (the ambush); other crits are a roll
  if (src && (how === 'atk' || how === 'ab') && (src.sure || (src.crit && B.R() < src.crit))) { src.sure = false; n *= 2; emit(B, {t: 'crit', u: tgt.uid}); }
  if (how === 'ab') n *= (src ? src.abMul : 1) * tgt.abTaken;
  if (B.cover && src && inCover(B, src)) n *= 1 + B.cover.more;
  const raw = n, gift = tgt.gift;
  if (gift?.power && how === 'ab') credit(tgt, gift.power.id, raw * (1 / gift.power.m - 1) * drag(tgt.arm));
  if (gift?.arm && how !== 'poison') credit(tgt, gift.arm.id, raw * (drag(tgt.arm - gift.arm.v) - drag(tgt.arm)));
  if (how !== 'poison') n *= 100 / (100 + Math.max(0, tgt.arm));
  if (B.cover && src && inCover(B, tgt)) { const s = n * B.cover.less; n -= s; tgt.covered = (tgt.covered || 0) + s; }
  n = Math.max(1, Math.round(n)); tgt.blocked = (tgt.blocked || 0) + Math.max(0, Math.round(raw) - n);
  if (tgt.shield > 0) { const s = Math.min(tgt.shield, n); if (gift?.shield) { const g = Math.min(gift.shield.left, tgt.shield, s); gift.shield.left -= g; credit(tgt, gift.shield.id, g); } tgt.shield -= s; n -= s; tgt.blocked += s; if (!n) { emit(B, {t: 'block', u: tgt.uid}); return 0; } }
  // Diogenes shrugs: once a fight, a heavy blow (an eighth of its health or more) simply doesn't matter to it.
  if (tgt.shrug && n >= tgt.maxhp * .125 && src) { tgt.shrug = 0; credit(tgt, 'diogenes', 1); emit(B, {t: 'shrug', u: tgt.uid}); return 0; }
  if (how === 'poison') tgt.burned = (tgt.burned || 0) + n;
  tgt.hp -= n; if (src) src.dealt = (src.dealt || 0) + n; tgt.taken = (tgt.taken || 0) + n; emit(B, {t: 'dmg', u: tgt.uid, n, how});
  if (how === 'atk' || how === 'ab') fill(tgt, 4 * manaShare * tgt.manaMul);
  if (src) {
    const stat=how==='atk'?'basicDamage':how==='ab'?'powerDamage':'otherDamage';
    src[stat]=(src[stat]||0)+n;
  }
  if (tgt.hp <= 0) kill(B, tgt, src);
  if (src && src.leech && src.alive && src !== tgt) heal(B, src, n * src.leech);
  if (src && src.trap && how === 'ab' && tgt.alive) stun(B, tgt, src.trap);
  return n;
}
function heal(B, u, n, src = u) { if (!u.alive) return; const h = Math.min(u.maxhp - u.hp, Math.round(n * (B.side[u.side].healMul || 1))); if (h > 0) { u.hp += h; src.healed = (src.healed || 0) + h; emit(B, {t: 'heal', u: u.uid, n: h}); } } // healed: health this unit restored, to itself or others
function kill(B, u, src) {
  if (u.hoardFire) u.hoardFire = null; // Even a revival ends the old channel.
  const S = B.side[u.side];
  if (u.revive && !u.revived) { u.revived = true; u.hp = Math.round(u.maxhp * u.revive); u.poison = []; emit(B, {t: 'rise', u: u.uid}); return; }
  if (S.weigh && (S.weighed || 0) < S.weigh) { S.weighed = (S.weighed || 0) + 1; u.hp = Math.round(u.maxhp * .4); u.poison = []; emit(B, {t: 'rise', u: u.uid, weigh: true}); return; }
  u.fellAt=B.t; u.slainBy=src && src.side!==u.side ? src.uid : null;
  if (src && src.side!==u.side) src.finishes=(src.finishes||0)+1;
  u.alive = false; u.hp = 0; emit(B, {t: 'die', u: u.uid});
  // the Manticore eats what it kills: health back, and it hits harder for the rest of the fight
  const eat = src && src.alive && src.side !== u.side && src.d.feast;
  if (eat) { src.feasts = (src.feasts || 0) + 1; src.dmgMul *= 1 + eat.dmg; emit(B, {t: 'feast', u: src.uid, b: u.uid, n: src.feasts}); heal(B, src, src.maxhp * eat.heal); }
}
const stun = (B, u, s) => { s *= B.stunMul || 1; if (u.big) s = Math.min(.4, s * .25); // a boss barely notices
  if (u.alive && s > 0) { u.stun = Math.max(u.stun, s); emit(B, {t: 'stun', u: u.uid, s}); } };
const poison = (u, dps, t, src) => { if (u.alive) u.poison.push({dps, t, src}); };

// Footfalls in the 2.6 s Hoard Fire clip, in simulation seconds. The two steps
// and the double slam share one cast's power and mana gain for those struck.
const footfalls = [[.4, .25], [1.2, .25], [2, .5]];
function pushBack(B, u, v) {
  if (v.big) return;
  const dc = v.c - u.c, dr = v.r - u.r;
  // Try straight out, then the two nearest outward directions. Reserve each
  // landing immediately so simultaneous stomps cannot stack units on a cell.
  for (const [x, y] of [[dc, dr], [Math.sign(dc - dr), Math.sign(dr + dc)], [Math.sign(dc + dr), Math.sign(dr - dc)]]) {
    if (!free(B, v.c + x, v.r + y)) continue;
    v.c += x; v.r += y; if (B.formation) displaced(v);
    emit(B, {t: 'push', a: u.uid, u: v.uid});
    break;
  }
}

function advanceHoardFire(B, u) {
  const h = u.hoardFire, a = u.d.ab;
  const elapsed = B.t - h.start + 1e-9;
  while (h.next < footfalls.length && elapsed >= footfalls[h.next][0]) {
    const share = footfalls[h.next][1];
    emit(B, {t: 'stomp', u: u.uid, index: h.next++});
    let dealt = 0;
    for (const v of foes(B, u)) {
      const distance = cheb(u, v);
      if (distance > a.r) continue;
      dealt += damage(B, u, v, h.power * share, 'ab', share);
      if (!v.alive || distance !== 1 || h.staggered.has(v.uid)) continue;
      h.staggered.add(v.uid);
      pushBack(B, u, v);
      stun(B, v, a.stun);
    }
    // Round once across the channel so fractional healing is conserved.
    h.damage += dealt;
    const total = Math.round(h.damage * a.heal);
    heal(B, u, total - h.healing);
    h.healing = total;
  }
  if (elapsed >= a.dur) u.hoardFire = null;
}

function cast(B, u, t) {
  const a = u.d.ab, P = (a.p || 0) * STAR.ab[u.star], E = foes(B, u), A = friends(B, u);
  u.casts=(u.casts||0)+1;
  emit(B, {t: 'cast', u: u.uid, name: a.name, ...((u.cid === 'fafnir' || u.cid === 'falak' || u.cid === 'tiamat') ? {target: t.uid} : {})});
  B.stunMul = u.stunMul; const SH = B.side[u.side].healMul || 1; // Juggernauts' stuns and Mystics' shields
  const near = (x, r) => E.filter(v => cheb(v, x) <= r);
  switch (u.clone ? 'strike' : a.type) {
    case 'strike': damage(B, u, t, (!u.clone && P) || 160 * STAR.ab[u.star], 'ab'); // a clone's own p is its share of health, not a blow
      stun(B, t, a.stun); break;
    case 'charge': landBeside(B, u, t); damage(B, u, t, P, 'ab'); stun(B, t, a.stun); if (a.cleanse) u.poison = []; break;
    case 'leap': { const f = E.filter(v => !v.hidden).sort((x, y) => cheb(y, u) - cheb(x, u))[0] || t; landBeside(B, u, f, true); u.target = f; damage(B, u, f, P, 'ab'); stun(B, f, a.stun); break; }
    case 'multi': case 'hydra': {
      const n = a.type === 'hydra' ? u.heads : a.n; E.slice().sort((x, y) => cheb(x, u) - cheb(y, u)).slice(0, n).forEach(v => { damage(B, u, v, P, 'ab'); stun(B, v, a.stun); });
      if (a.type === 'hydra') u.heads++; break;
    }
    case 'gaze': near(u, a.r).forEach(v => { damage(B, u, v, P, 'ab'); stun(B, v, a.stun); }); break;
    case 'cleave': near(t, 1).forEach(v => { damage(B, u, v, P, 'ab'); if (a.poison) poison(v, a.poison * STAR.ab[u.star], 3, u); }); break;
    case 'shield': A.filter(v => cheb(v, u) <= a.r).forEach(v => { v.shield += P * SH; u.shielded = (u.shielded || 0) + P * SH; emit(B, {t: 'shield', u: v.uid}); }); break;
    case 'drain': heal(B, u, damage(B, u, t, P, 'ab')); break;
    case 'breath': {
      const hit = a.r ? near(u, a.r) : near(t, 1);
      emit(B, {t: 'breath', a: u.uid, b: t.uid, all: hit.map(v => v.uid), r: a.r});
      if (u.cid === 'fafnir') {
        u.hoardFire = {start: B.t, next: 0, power: P, damage: 0, healing: 0, staggered: new Set()};
        break;
      }
      let got = 0;
      hit.forEach(v => { got += damage(B, u, v, P, 'ab'); });
      if (a.heal) heal(B, u, got * a.heal);
      break;
    }
    case 'pull': { const f = E.filter(v => !v.hidden).sort((x, y) => cheb(y, u) - cheb(x, u))[0] || t; if (dragBeside(B, u, f)) emit(B, {t: 'pulled', u: f.uid, a: u.uid}); u.target = f; damage(B, u, f, P, 'ab'); stun(B, f, a.stun); break; }
    case 'haste': A.forEach(v => v.buffs.push({as: a.p, t: a.dur})); break;
    case 'frenzy': u.buffs.push({as: a.p, t: a.dur}); break;
    case 'scream': emit(B, {t: 'scream', u: u.uid, r: a.r, all: near(u, a.r).map(v => v.uid)}); near(u, a.r).forEach(v => { damage(B, u, v, P, 'ab'); v.weak = a.weak; v.weakT = 3; }); break;
    case 'stomp': near(u, a.r).forEach(v => { damage(B, u, v, P, 'ab'); if (a.taunt) { v.taunt = u; v.tauntT = a.taunt; } });
      if (a.shieldAllies) A.filter(v => cheb(v, u) <= 2).forEach(v => { v.shield += a.shieldAllies * STAR.ab[u.star] * SH; u.shielded = (u.shielded || 0) + a.shieldAllies * STAR.ab[u.star] * SH; emit(B, {t: 'shield', u: v.uid}); }); break;
    case 'taunt': u.shield += P * SH; u.shielded = (u.shielded || 0) + P * SH; emit(B, {t: 'shield', u: u.uid}); near(u, a.r).forEach(v => { v.taunt = u; v.tauntT = a.dur; }); break;
    case 'heal': A.slice().sort((x, y) => x.hp / x.maxhp - y.hp / y.maxhp).slice(0, a.n).forEach(v => heal(B, v, P, u)); break;
    case 'silence': damage(B, u, t, P, 'ab'); stun(B, t, a.stun); t.mana = 0; break;
    case 'rage': if (!u.raged) { u.raged = true; u.atkMul *= 1 + a.p; u.asMul *= 1 + a.p / 2; } heal(B, u, u.maxhp * a.heal); break;
    case 'row': E.filter(v => v.r === t.r).forEach(v => { damage(B, u, v, P, 'ab'); stun(B, v, a.stun); }); break;
    case 'stampede': E.filter(v => v.c === t.c).forEach(v => { damage(B, u, v, P, 'ab'); stun(B, v, a.stun); }); break;
    case 'roots': near(t, 1).forEach(v => { damage(B, u, v, P, 'ab'); stun(B, v, a.stun); }); break;
    case 'storm': near(t, a.r).forEach(v => { damage(B, u, v, P, 'ab'); stun(B, v, a.stun); }); break;
    case 'devour': damage(B, u, t, P, 'ab'); if (t.alive && !t.big && t.hp / t.maxhp < a.exec) { emit(B, {t: 'devour', u: t.uid}); t.hp = 0; kill(B, t, u); heal(B, u, u.maxhp * .15); } break;
    case 'blind': E.forEach(v => { damage(B, u, v, P, 'ab'); v.miss = a.miss; v.missT = a.dur; }); break;
    case 'web': { const two = [t, ...E.filter(v => v !== t).sort((x, y) => cheb(x, t) - cheb(y, t)).slice(0, 1)]; two.forEach(v => { damage(B, u, v, P, 'ab'); stun(B, v, a.stun); }); break; }
    case 'cloud': near(t, a.r).forEach(v => poison(v, P, a.dur, u)); emit(B, {t: 'cloud', u: t.uid}); break;
    case 'blink': landBeside(B, u, t, true); damage(B, u, t, P, 'ab'); break;
    case 'chain': { let cur = t; const hit = new Set(); for (let i = 0; i < a.n && cur; i++) { hit.add(cur); emit(B, {t: 'bolt', a: (i ? [...hit][i - 1] : u).uid, b: cur.uid}); damage(B, u, cur, P, 'ab'); cur = E.filter(v => v.alive && !hit.has(v)).sort((x, y) => cheb(x, cur) - cheb(y, cur))[0]; } break; }
    case 'clone': {
      let spot = null; for (let dc = -1; dc <= 1 && !spot; dc++) for (let dr = -1; dr <= 1 && !spot; dr++) if (free(B, u.c + dc, u.r + dr)) spot = [u.c + dc, u.r + dr];
      if (spot && !u.cloned) { u.cloned = true; const k = makeUnit({cid: u.cid, star: u.star, c: spot[0], r: spot[1]}, u.side); Object.assign(k, {clone: true, originUid: u.originUid ?? u.uid, maxhp: u.maxhp, hp: Math.round(u.maxhp * a.p), arm: u.arm, steal: u.steal, dodge: u.dodge, venom: u.venom, dmgMul: u.dmgMul, asMul: u.asMul}); B.units.push(k); emit(B, {t: 'spawn', u: k.uid}); }
      else damage(B, u, t, 160 * STAR.ab[u.star], 'ab');
      break;
    }
  }
  B.stunMul = 1;
  const S = B.side[u.side];
  if (S.story) A.filter(v => v !== u && v.d.realm === 'west').forEach(v => fill(v, S.story * v.manaMul));
}

function step(B, dt) {
  if (B.over) return;
  // the Kraken's arms: at the bell it drags the farthest rival into reach and holds it a moment (Will, Dec 13)
  if (B.t === 0) for (const u of B.units) if (u.d.grab && u.alive) { const E = foes(B, u).filter(v => !v.hidden); const f = E.length ? E.reduce((m, v) => cheb(v, u) > cheb(m, u) ? v : m) : null;
    if (f && cheb(f, u) > u.range) { if (dragBeside(B, u, f)) emit(B, {t: 'grab', a: u.uid, b: f.uid}); B.stunMul = 1; stun(B, f, u.d.grab); u.target = f; } }
  if (B.t === 0 && !B.formation) for (const u of B.units) if (u.flyIn) { const E = foes(B, u); const back = E.length ? E.reduce((m, v) => (u.side === 'A' ? v.r < m.r : v.r > m.r) ? v : m) : null; if (back) landBeside(B, u, back, true); }
  B.t += dt;
  for (const side of ['A', 'B']) {
    const S = B.side[side];
    if (S.sky) { S.skyT -= dt; if (S.skyT <= 0) { S.skyT += 4; const E = B.units.filter(v => v.alive && v.side !== side); if (E.length) { const v = E[Math.floor(B.R() * E.length)]; emit(B, {t: 'sky', u: v.uid}); damage(B, null, v, S.sky, 'light'); } } }
  }
  for (const u of B.units) {
    if (!u.alive) continue;
    // timers
    u.buffs = u.buffs.filter(b => (b.t -= dt) > 0);
    if (u.tauntT > 0) u.tauntT -= dt; if (u.missT > 0) u.missT -= dt; if (u.weakT > 0) u.weakT -= dt;
    if (u.poison.length) { let n = 0; u.poison = u.poison.filter(p => { n += p.dps * dt; return (p.t -= dt) > 0; }); u.pAcc = (u.pAcc || 0) + n; if (u.pAcc >= 20 || !u.poison.length) { const k = Math.round(u.pAcc); u.pAcc = 0; if (k) damage(B, null, u, k, 'poison'); if (!u.alive) continue; } }
    if (u.regen && u.hp < u.maxhp) { u.rAcc = (u.rAcc || 0) + u.maxhp * u.regen * dt; if (u.rAcc >= 25) { const was = u.hp; heal(B, u, u.rAcc); if (u.gift?.regen) credit(u, u.gift.regen.id, (u.hp - was) * u.gift.regen.share); u.rAcc = 0; } }
    if (u.stun > 0) { u.stun -= dt; continue; }
    if (u.hoardFire) continue;
    if (B.formation) { formationAct(B, u, dt); continue; }
    const t = pickTarget(B, u); if (!t) continue;
    if (u.mana >= u.maxMana && (u.cid !== 'fafnir' || cheb(u, t) <= u.d.ab.r)) { u.mana = 0; cast(B, u, t); if (!t.alive) u.target = null; continue; }
    if (cheb(u, t) > u.range) { u.moveCd -= dt; if (u.moveCd <= 0) { u.moveCd = .42; stepToward(B, u, t); } continue; }
    const asNow = u.as * u.asMul * (1 + u.buffs.reduce((s, b) => s + (b.as || 0), 0));
    u.cd -= dt * asNow;
    if (u.cd <= 0) {
      u.cd += 1;
      strike(B, u, t);
    }
  }
  // Resolve after ordinary actions on both sides. A new stun gets its full
  // second regardless of side, and a lethal hit cancels any pending footfall.
  for (const u of B.units) if (u.alive && u.hoardFire) advanceHoardFire(B, u);
  const aLive = B.units.some(u => u.alive && u.side === 'A'), bLive = B.units.some(u => u.alive && u.side === 'B');
  if (!aLive || !bLive || B.t >= MAX_T) { B.over = true; B.winner = aLive && !bLive ? 'A' : bLive && !aLive ? 'B' : 'draw'; emit(B, {t: 'end', w: B.winner}); }
}

function strike(B, u, t, extra = {}) {
  const ruby = B.formation ? null : rubyTarget(B, u);
  const victim = ruby || (B.formation ? t : basicTarget(B, u, t));
  const clash = isSkyborne(u.d) && isSkyborne(victim.d);
  if (clash) {
    // Misses, dodges and blocks spend the same attack. No extra hit,
    // crowd control or free counterattack. Spells retain their own rules.
    u.groundAttacksDue = GROUND_ATTACKS;
    victim.contestedUntil = B.t + INTERCEPT_WINDOW;
    victim.challenger = u.uid;
  } else if (u.groundAttacksDue > 0) u.groundAttacksDue--;
  emit(B, {t: 'atk', a: u.uid, b: victim.uid, ranged: !!ruby || (!clash && u.range > 1), ...(ruby ? {ruby:true} : {}), ...(clash ? {clash: true} : {}), ...extra});
  const n = damage(B, u, victim, u.atk * u.atkMul, 'atk');
  fill(u, 10 * u.manaMul);
  if (n && u.steal) heal(B, u, n * u.steal);
  if (n && u.splash) { const s = foes(B, u).find(v => v !== victim && cheb(v, victim) === 1); if (s) damage(B, u, s, u.atk * u.atkMul * u.splash, 'splash'); }
  if (n && u.venom) poison(victim, u.venom, 3, u);
}

// Formation fights (formation.js), "advance and hold" (Will, Dec 18): a melee champion walks out once, stands beside its
// foe and trades blows until it falls, then picks the closest foe from where it stands. Ranged champions (range 3+) and
// true fliers never leave their cell. Half-winged hoppers bound over the front row once, then brawl. Orbiters guard.
function formationAct(B, u, dt) {
  const asNow = u.as * u.asMul * (1 + u.buffs.reduce((s, b) => s + (b.as || 0), 0));
  if (u.cd > 0) u.cd -= dt * asNow;
  const o = u.out;
  if (o) { // an orbiter out on a guarding strike: land the blow on arrival, then return to its ward
    if (!o.hit && B.t >= o.hitAt) { o.hit = true; if (o.tgt.alive && !o.tgt.hidden) strike(B, u, o.tgt, {out: true}); }
    if (B.t >= o.backAt) { u.out = null; emit(B, {t: 'home', u: u.uid}); }
    else return;
  }
  if (u.leapT > 0) { u.leapT -= dt; return; } // in the air on a hop
  const t = forcedTarget(u) ? u.taunt : formationTarget(B, u);
  if (!t) return;
  const move = moveOf(u.d), reach = Math.max(1, u.range);
  if (!holdsRange(u) && cheb(u, t) > reach) {
    if (u.mana >= u.maxMana) { u.mana = 0; cast(B, u, t); if (!t.alive) u.target = null; return; }
    if (move === 'orbiter') { // guards from beside its ward: a short sortie and back, as before
      if (u.cd > 0) return; u.cd += 1;
      const cells = reachOf(u, t), go = sortieTime(u, cells);
      u.out = {tgt: t, hit: false, hitAt: B.t + go, backAt: B.t + go + STRIKE_HOLD + go};
      emit(B, {t: 'sortie', a: u.uid, b: t.uid, go, hold: STRIKE_HOLD, cells, move});
      return;
    }
    if ((move === 'hopper' || u.ambush) && !u.hopped && hopBeside(B, u, t)) return;
    u.moveCd -= dt;
    if (u.moveCd <= 0) {
      u.moveCd = STEP_CELL;
      const c = u.c, r = u.r; stepToward(B, u, t);
      if (u.c === c && u.r === r && (u.stuck = (u.stuck || 0) + 1) >= 3) { u.stuck = 0; u.target = null; } // boxed in: rethink
    }
    return;
  }
  u.stuck = 0;
  if (u.mana >= u.maxMana) { u.mana = 0; cast(B, u, t); if (!t.alive) u.target = null; return; }
  if (u.cd > 0) return;
  u.cd += 1;
  blow(B, u, t); if (move === 'hopper' || u.ambush) u.hopped = true;
}
// One blow in a formation fight, with the schools' fighting styles (Will, Dec 18: "build all those").
function blow(B, u, t) {
  // Sophists feint: a Trickster's every fourth swing is a feint, and it turns on the weakest foe in reach instead.
  if (u.d.kinds?.[0] === 'trickster' && !forcedTarget(u) && (u.swings = (u.swings || 0) + 1) % 4 === 0) {
    const reach = Math.max(1, u.range), weak = foes(B, u).filter(v => !v.hidden && cheb(u, v) <= reach).sort((a, b) => a.hp - b.hp)[0];
    if (weak && weak !== t) { emit(B, {t: 'feint', u: u.uid, a: u.uid, b: weak.uid}); u.target = t = weak; }
  }
  // Blade lock: two melee champions swinging at each other sometimes catch blades. They strain; the stronger
  // shoves the weaker back a square, staggering it, and lands the blow.
  if (!u.big && !t.big && u.range <= 1 && t.range <= 1 && t.target === u && cheb(u, t) === 1 && !isSkyborne(u.d) && !isSkyborne(t.d) &&
      !(u.lockT > B.t) && !(t.lockT > B.t) && !(t.stun > 0) && B.R() < .14) {
    u.lockT = t.lockT = B.t + 4;
    const pu = u.atk * u.atkMul * (u.hp / u.maxhp + .5), pt = t.atk * t.atkMul * (t.hp / t.maxhp + .5);
    const [win, lose] = pu >= pt ? [u, t] : [t, u];
    emit(B, {t: 'lock', a: u.uid, b: t.uid, w: win.uid});
    if (win === u) strike(B, u, t, {lock: true}); // the attacker wins the bind and lands its blow; losing it, it lands nothing
    const dc = Math.sign(lose.c - win.c), dr = Math.sign(lose.r - win.r);
    if (lose.alive && free(B, lose.c + dc, lose.r + dr)) { lose.c += dc; lose.r += dr; emit(B, {t: 'shove', a: win.uid, u: lose.uid}); }
    stun(B, lose, .45);
    return;
  }
  // Socrates' counsel: each champion's first blow of the fight asks a question its target can't answer. It freezes mid-swing.
  if (u.question && !u.asked) { u.asked = true; emit(B, {t: 'freeze', u: t.uid, a: u.uid}); stun(B, t, .6); }
  strike(B, u, t);
}
// A half-winged champion's one bound over the front row (an Assassin's: over everyone, to the back row), to the free cell
// beside its target nearest to it.
function hopBeside(B, u, t) {
  let best = null, bd = Infinity; const w = 1 + (t.big || 0);
  for (let dc = -w; dc <= w; dc++) for (let dr = -w; dr <= w; dr++) {
    const c = t.c + dc, r = t.r + dr; if ((!dc && !dr) || !free(B, c, r)) continue;
    const d = cheb({c, r}, u) + .01 * Math.abs(c - u.c) + (B.shun?.(u, c, r) ? .005 : 0); if (d < bd) { bd = d; best = [c, r]; }
  }
  u.hopped = true;
  if (!best) return false;
  const cells = cheb({c: best[0], r: best[1]}, u), go = leapTime(cells);
  u.c = best[0]; u.r = best[1]; u.leapT = go; u.cd = Math.min(u.cd, 0);
  if (u.ambush) u.sure = true;
  emit(B, {t: 'hop', u: u.uid, b: t.uid, go, cells, ambush: !!u.ambush});
  return true;
}

// run a whole fight at once (tests, balance)
export function runBattle(a, b, seed) { const B = createBattle(a, b, seed); while (!B.over) B.step(.05); return B; }
