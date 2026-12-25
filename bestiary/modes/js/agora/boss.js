// =====================================================================
// AGORA · the Saga's bosses: one giant to a region, met after its finale. Pure rules, no DOM; rules.js runs the match,
// boss-view.js and js/boss-marks.js draw it.
//
// A boss match is you against one creature. It stands on nine squares and never leaves them. Its health is in three bars,
// one to a phase, and what you take off it stays off: a fight ends when the bar breaks (you win the round and it sinks away),
// when your team falls, or at the bell. Its great attacks come round in a fixed order, on squares marked on your floor while
// you are still shopping. Nobody dodges on their own, so where you stand your creatures is the dodge.
// =====================================================================
import {rng, COLS, ROWS, HALF} from '../../../js/sim.js';

export const BIG = 1, SEAT = {c: 3, r: 1}; // it covers rows 0 to 2, columns 2 to 4
export const EDGE = 3;                      // the row in front of it, where your melee creatures end up

// share: how much of its full health an attack costs a creature caught in it, before armour.
// aim(R, army): the squares it strikes, or for a light attack the squares that are safe from it.
const rows = (from, to) => Array.from({length: to - from + 1}, (_, i) => from + i);
const cols = (a, n = 2) => rows(Math.max(0, a), Math.min(COLS - 1, a + n - 1)).flatMap(c => rows(EDGE, ROWS - 1).map(r => ({c, r})));
const row = r => rows(0, COLS - 1).map(c => ({c, r}));
const near = (u, c, r) => Math.max(Math.abs(u.c - c), Math.abs(u.r - r)) <= 1;
// the square with the most of your creatures on and around it; ties go to the front, then the left
export function crowd(army) {
  let best = {c: 3, r: HALF + 1, n: -1};
  for (const r of rows(HALF, ROWS - 1)) for (const c of rows(0, COLS - 1)) { const n = army.filter(u => near(u, c, r)).length; if (n > best.n) best = {c, r, n}; }
  return best;
}
// two pairs of columns that don't touch each other's: four are struck, three stay dry
function lanes(R) { const a = Math.floor(R() * 6); let b; do b = Math.floor(R() * 6); while (Math.abs(a - b) < 2); return [a, b]; }

export const BOSSES = {
  tiamat: {
    id: 'tiamat', n: 101, cid: 'tiamat', region: 'mideast', title: 'the first sea', color: '#58c8ff',
    ask: 'Stand where the water isn’t.',
    phases: [
      {name: 'The Salt Tide', gap: 5, hp: 22000, atk: 90, as: .7, moves: ['wave', 'wave2'], line: 'Two waves, two columns each. Three stay dry.'},
      {name: 'The Brood', gap: 4.2, hp: 38000, atk: 120, as: .75, moves: ['wave', 'undertow', 'wave2'], brood: ['girtablilu', 'mushussu'], line: 'Her children come first, and the undertow takes the back row.'},
      {name: 'The Flood', gap: 3.6, hp: 64000, atk: 160, as: .85, moves: ['wave', 'maelstrom', 'wave2', 'undertow'], brood: ['girtablilu', 'mushussu', 'kusarikku'], line: 'Everything again, and a whirlpool wherever you stand closest together.'},
    ],
    moves: {
      wave: {name: 'Wave', share: .6, txt: 'floods two columns', aim: g => cols(g.lanes[0])},
      wave2: {name: 'Second wave', share: .6, txt: 'floods two more', aim: g => cols(g.lanes[1])},
      undertow: {name: 'Undertow', share: .6, txt: 'takes the whole back row', aim: () => row(ROWS - 1)},
      maelstrom: {name: 'Maelstrom', share: .7, moves: true, txt: 'opens where your creatures stand closest together', aim: (g, army) => { const m = crowd(army); return rows(HALF, ROWS - 1).flatMap(r => rows(0, COLS - 1).filter(c => near(m, c, r)).map(c => ({c, r}))); }},
    },
  },
  apep: {
    id: 'apep', n: 102, cid: 'apep', region: 'africa', title: 'who eats the sun', color: '#ffbe5c', dark: true,
    ask: 'Stand in the light.',
    phases: [
      {name: 'The First Hour', gap: 5, hp: 22000, atk: 90, as: .7, moves: ['night'], line: 'Night falls on everyone outside the sunlight.'},
      {name: 'The Seventh Hour', gap: 4.4, hp: 38000, atk: 120, as: .75, moves: ['night', 'coil', 'night2'], line: 'The sun’s boat moves on, and the light moves with it.'},
      {name: 'The Swallowing', gap: 3.8, hp: 64000, atk: 160, as: .85, moves: ['night', 'swallow', 'night2', 'coil'], line: 'Less light, and it swallows whoever stands alone.'},
    ],
    moves: {
      night: {name: 'Nightfall', share: .6, light: true, txt: 'strikes everyone outside the light', aim: g => cols(g.boat, 3)},
      night2: {name: 'Nightfall', share: .6, light: true, txt: 'falls again, and the light has moved', aim: g => cols(g.boat + g.drift, 3)},
      coil: {name: 'Coil', share: .6, txt: 'crushes the front on one side', aim: g => rows(EDGE, HALF).flatMap(r => (g.side ? rows(4, 6) : rows(0, 2)).map(c => ({c, r})))},
      swallow: {name: 'Swallow', share: .9, moves: true, txt: 'takes any creature that starts with no friend beside it', aim: (g, army) => army.filter(u => !army.some(v => v !== u && near(u, v.c, v.r))).map(u => ({c: u.c, r: u.r}))},
    },
  },
};
export const HP = 60;
// what a meeting costs you when the bar doesn't break: more the longer the hunt takes, less if you were still standing at the bell
export const toll = (met, standing) => Math.min(16, 7 + met) - (standing ? 3 : 0);
export const SPOILS = {gold: 6, parts: 2}; // for breaking a bar

// Two wild rounds, then two meetings and the carousel, round and round until somebody falls.
export function bossRound(i) {
  if (i <= 2) return {stage: 1, step: i, kind: 'pve', label: '1-' + i};
  const k = i - 3, stage = 2 + Math.floor(k / 3), step = 1 + k % 3;
  return {stage, step, kind: step === 3 ? 'carousel' : 'boss', label: stage + '-' + step};
}
export const bossOf = G => G.boss ? BOSSES[G.boss.id] : null;
export const phaseOf = G => BOSSES[G.boss.id].phases[G.boss.phase];
// all three bars together, 0 to 100, never 0 while it lives
export function health(G) {
  const {bars, phase} = G.boss, sum = a => a.reduce((s, n) => s + n, 0), all = sum(bars), left = G.boss.left + sum(bars.slice(phase + 1));
  return phase >= bars.length ? 0 : Math.max(1, Math.ceil(100 * left / all));
}
// It has heard who you are bringing: its bars are longer the more stars your champion carries (none, 1 to 3, platinum).
export const TOUGH = [.95, 1, 1.08, 1.3, 1.5];
export const begin = (id, star = 0) => { const bars = BOSSES[id].phases.map(p => Math.round(p.hp * TOUGH[star])); return {id, bars, phase: 0, left: bars[0], met: 0}; };

// The coming meeting's attacks, in the order they land: [{id, name, at, cells, light, ...}]. A new meeting deals new columns.
// army: where your creatures start, for the attacks that look at them.
export function attacks(G, army) {
  const b = bossOf(G), P = phaseOf(G), R = rng(G.seed + 7717 * (G.boss.met + 1) + G.boss.phase); R(); R();
  const boat = [0, 1, 3, 4][Math.floor(R() * 4)], last = G.boss.phase === 2, way = boat < 2 ? 1 : -1; // the light starts to one side and sails for the other
  const g = {lanes: lanes(R), boat, drift: way * (last ? 2 : 1), side: 0};
  g.side = boat + g.drift / 2 < 2 ? 1 : 0; // the coil comes down on the darker side
  return P.moves.map((id, i) => ({id, ...b.moves[id], n: i + 1, at: P.gap * (i + 1), cells: b.moves[id].aim(g, army)}));
}
export const struck = (move, u) => !!move.light !== move.cells.some(x => x.c === u.c && x.r === u.r);

// the boss and its brood, as an army for makeBattle: the boss always first
export function armyFor(G) {
  const b = bossOf(G), spots = [[0, 2], [6, 2], [0, 0]];
  return [{cid: b.cid, star: 3, ...SEAT}, ...(phaseOf(G).brood || []).map((cid, i) => ({cid, star: G.boss.met >= 6 ? 2 : 1, c: spots[i][0], r: spots[i][1]}))];
}
export const WARN = 1.6; // seconds between the squares lighting up and the blow
// Hands a battle over to the boss: its own health and weapon in place of the creature's, and its attacks on the clock.
export function haunt(G, B, army) {
  const P = phaseOf(G), u = B.units.find(u => u.big), plan = attacks(G, army), cycle = P.gap * plan.length;
  Object.assign(u, {boss: true, hp: G.boss.left, maxhp: G.boss.bars[G.boss.phase], atk: P.atk, as: P.as, arm: 25, range: 9, mana: 0, maxMana: 1e9, manaMul: 0, revive: 0, splash: .5, dodge: 0, crit: 0, items: [], cd: 1.5});
  B.boss = {uid: u.uid, plan, next: 0};
  B.shun = (v, c, r) => v.side === 'A' && struck(plan[B.boss.next % plan.length], {c, r});
  const step = B.step;
  B.step = dt => {
    if (B.over) return;
    step(dt);
    const lap = n => Math.floor(n / plan.length) * cycle + plan[n % plan.length].at;
    if (u.alive && !B.over) {
      if ((B.boss.told ?? -1) < B.boss.next && B.t >= lap(B.boss.next) - WARN) { B.boss.told = B.boss.next; B.events.push({t: 'omen', i: B.boss.next % plan.length, lag: WARN}); }
      if ((B.boss.cast ?? -1) < B.boss.next && B.t >= lap(B.boss.next) - .6) { // its own great gesture, timed to land with the blow
        const m = plan[(B.boss.cast = B.boss.next) % plan.length], v = B.units.find(v => v.alive && v.side === 'A' && struck(m, v)) || u.target;
        if (v?.alive) B.events.push({t: 'cast', u: u.uid, name: m.name, target: v.uid});
      }
      if (B.t >= lap(B.boss.next)) {
        const i = B.boss.next++ % plan.length, m = plan[i], hit = B.units.filter(v => v.alive && v.side === 'A' && struck(m, v));
        B.events.push({t: 'smite', i, hits: hit.map(v => v.uid)});
        for (const v of hit) { v.caught = (v.caught || 0) + 1; B.strike(v, v.maxhp * m.share); }
      }
    }
    if (!u.alive && !B.over) { // the bar is broken: its brood goes with it
      for (const v of B.units) if (v.alive && v.side === 'B') { v.alive = false; v.hp = 0; B.events.push({t: 'die', u: v.uid}); }
      B.over = true; B.winner = 'A'; B.events.push({t: 'end', w: 'A'});
    } else if (!B.over && !B.units.some(v => v.alive && v.side === 'A')) { B.over = true; B.winner = 'B'; B.events.push({t: 'end', w: 'B'}); } // its last attack took the last of yours
  };
  return B;
}
// What a meeting settles. Returns {broke, slain, took: the share of the whole boss taken off, dmg}
export function settle(G, B) {
  const u = B.units.find(u => u.boss), was = health(G);
  G.boss.met++;
  let caught = 0; const broke = !u.alive, standing = B.units.some(v => v.alive && v.side === 'A');
  if (broke) { G.boss.phase++; G.boss.left = G.boss.bars[G.boss.phase] ?? 0; }
  else G.boss.left = Math.max(1, Math.round(u.hp));
  for (const v of B.units) if (v.side === 'A' && v.caught) caught += v.caught;
  return {broke, slain: broke && G.boss.phase >= G.boss.bars.length, took: was - health(G), caught, dmg: broke ? 0 : toll(G.boss.met, standing)};
}
