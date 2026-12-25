// =====================================================================
// AGORA · BESTIARY — formation fights (prototype, Will, Dec 17).
// Pure rules, no DOM. Read with sim.js, which calls these only when a battle has `formation` set.
//
// Advance and hold (Will, Dec 18): a melee champion walks out once to its foe, stands beside it and trades blows until it
// falls, then turns to the closest foe from where it now stands. It never walks home mid-fight (the old step-out-and-back
// on every swing read as running away and jumping back in). Ranged champions shoot from their cell and fliers strike from
// their circuit in the air (holdsRange); neither moves. Orbiters still make a short guarding sortie and come back.
// Who a champion goes for depends only on how it moves:
//   ground  – the closest enemy (as in TFT), and it keeps that foe until it falls.
//   flier   – ignores the front line and dives the enemy's back row.
//   hopper  – half-winged: hops over the enemy's front row for its first blow, then fights like ground.
//   orbiter – circles the ally it guards and only hits whatever comes near it.
// Assassins (the role's bonus, Dec 20): any ground champion or hopper with the Assassin bonus active leaps over the whole
// line to the enemy's back row for its first blow (as in TFT), then fights like ground. Fliers already dive the back row.
// =====================================================================
import {byId, isSkyborne} from './data.js';

const cheb = (a, b) => { const d = Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r)), w = (a.big || 0) + (b.big || 0); return w ? Math.max(0, d - w) : d; }; // to a boss's edge (sim.js)

// One line per champion whose movement isn't obvious from its kinds. Everyone else: winged → flier, otherwise ground.
export const MOVES = {
  roc: 'flier', huma: 'flier', simurgh: 'flier', peri: 'flier',
  anzu: 'hopper', garuda: 'hopper', pazuzu: 'hopper', lamassu: 'hopper', griffin: 'hopper', pegasus: 'hopper',
  mushussu: 'orbiter', manticore: 'orbiter'
};
export const MOVE_NAMES = {ground: 'Ground: walks to the closest enemy and holds', flier: 'Flier: dives the back row',
  hopper: 'Half-winged: hops the front row, then brawls', orbiter: 'Orbiter: guards an ally, hits what comes near'};
export function moveOf(d) { return MOVES[d.id] || (isSkyborne(d) ? 'flier' : 'ground'); }

// Every fight in the game uses formations (Will, Dec 17). The old free-for-all stays in sim.js only for its tests.
export const formationWanted = () => true;

// how long a step out takes: a fixed wind-up plus time per cell, and the pause at the foe before walking back.
// Kept slow enough that no champion moves faster than about 10 cells a second on screen (faster read as teleporting).
export const STEP = {ground: [.2, .12], hopper: [.2, .1], flier: [.25, .09], orbiter: [.2, .1]}, STRIKE_HOLD = .3;
// Advancing: seconds per cell walked (a steady, readable walk), and how long a hopper's bound over the front row lasts.
export const STEP_CELL = .3, HOP_TIME = .6;
// A long leap (an Assassin's, clean across the board) takes longer, so it stays under ~10 cells a second on screen.
export const leapTime = cells => Math.max(HOP_TIME, .3 + .1 * cells);

const foes = (B, u) => B.units.filter(v => v.alive && v.side !== u.side && !v.hidden);
const here = u => ({c: u.c, r: u.r, big: u.big}); // champions advance, so "closest" is measured from where they stand now
// rows counted from the enemy's own edge: 0 is the row nearest their back wall
const depth = v => v.side === 'A' ? 7 - v.r : v.r;
function closest(u, list) {
  const h = here(u);
  let best = null, s = Infinity;
  for (const v of list) {
    const q = cheb(h, v) + .01 * Math.abs(v.c - h.c) + .0001 * v.uid;
    if (q < s) { s = q; best = v; }
  }
  return best;
}

// The ally an orbiter circles: the nearest one that isn't itself an orbiter, kept until it falls.
function wardOf(B, u) {
  if (u.ward?.alive) return u.ward;
  const mates = B.units.filter(v => v.alive && v.side === u.side && v !== u && moveOf(v.d) !== 'orbiter');
  return u.ward = closest(u, mates);
}
// Whatever "comes near" a ward: an enemy standing next to it or to the orbiter, or one in reach and going for either.
function nearThreats(B, u, ward) {
  const on = v => v.target === ward || v.target === u;
  return foes(B, u).filter(v => cheb(v, ward) <= 1 || cheb(v, u) <= 1 || (v.out && (v.out.tgt === ward || v.out.tgt === u)) ||
    (on(v) && cheb(v, v.target) <= Math.max(1, v.range)));
}

export function formationTarget(B, u) {
  const E = foes(B, u); if (!E.length) return null;
  let move = moveOf(u.d);
  if (move === 'orbiter') {
    const ward = wardOf(B, u);
    if (ward) { const near = nearThreats(B, u, ward); return u.target = near.includes(u.target) ? u.target : closest(ward, near); }
    move = 'ground'; // nothing left to guard: it fights like anyone else
  }
  if (u.target?.alive && !u.target.hidden) return u.target;
  if (move === 'flier') {
    const back = Math.min(...E.map(depth));
    return u.target = closest(u, E.filter(v => depth(v) === back));
  }
  if (u.ambush && !u.hopped && move !== 'flier') {
    const back = Math.min(...E.map(depth));
    return u.target = closest(u, E.filter(v => depth(v) === back));
  }
  if (move === 'hopper' && !u.hopped) {
    const front = Math.max(...E.map(depth)), behind = E.filter(v => depth(v) < front);
    if (behind.length) return u.target = closest(u, behind.filter(v => depth(v) === Math.max(...behind.map(depth))));
  }
  return u.target = closest(u, E);
}

// How many cells a champion must walk out before its blow lands: none if the foe is already in range.
export function reachOf(u, t) {
  const d = cheb(here(u), t);
  return Math.max(0, d - Math.max(1, u.range));
}
// Who never steps out: true fliers (they circle the court and strike from the air) and ranged champions
// (range 3 or more), who shoot from their own cell at any distance. Melee and reach (range 1-2) still step out.
export const RANGED_FROM_CELL = 3;
export const holdsRange = u => moveOf(u.d) === 'flier' || u.range >= RANGED_FROM_CELL;
export const sortieTime = (u, cells) => { const [a, b] = STEP[moveOf(u.d)] || STEP.ground; return a + b * cells; };
