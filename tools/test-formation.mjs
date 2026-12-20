// Formation fights (bestiary/js/formation.js), advance and hold: melee champions walk out once and stay beside their
// foe, ranged champions and fliers never move, and each movement type follows its one targeting rule. Run: node tools/test-formation.mjs
import assert from 'node:assert/strict';
import {createBattle} from '../bestiary/js/sim.js';
import {moveOf} from '../bestiary/js/formation.js';
import {byId} from '../bestiary/js/data.js';

const p = (cid, c, r, star = 1) => ({cid, star, c, r});
const run = (A, B, seed = 1) => { const b = createBattle(A, B, seed, {formation: true}); while (!b.over) b.step(.05); return b; };
const firstHit = (b, cid) => { const u = b.units.find(x => x.cid === cid); const e = b.events.find(x => (x.t === 'sortie' || x.t === 'atk') && x.a === u.uid); return e && b.units.find(x => x.uid === e.b).cid; };

assert.equal(moveOf(byId.roc), 'flier'); assert.equal(moveOf(byId.anzu), 'hopper');
assert.equal(moveOf(byId.mushussu), 'orbiter'); assert.equal(moveOf(byId.humbaba), 'ground');

// Rival front row (r 3) and back row (r 1); ours: front r 4, back r 6.
const rivals = [p('humbaba', 3, 3), p('kusarikku', 2, 3), p('ifrit', 3, 1), p('djinn', 5, 2)];

// Advance and hold (Will, Dec 18): melee champions walk out to their foe and stay; nobody walks home between blows,
// and only orbiters make guarding sorties.
for (const seed of [1, 2, 3]) {
  // (no Humbaba here: its taunt rightly drags fighters across to it)
  const b = run([p('fenrir', 3, 4), p('roc', 3, 6), p('anzu', 2, 6), p('mushussu', 4, 4), p('huma', 4, 6), p('kusarikku', 2, 7)],
    [p('ghoul', 3, 3), p('kusarikku', 2, 3), p('ifrit', 3, 1), p('djinn', 5, 2)], seed);
  const kus = b.units.find(u => u.cid === 'kusarikku' && u.side === 'A');
  assert.ok(b.events.some(e => e.t === 'move' && e.u === kus.uid), 'a back-row brawler walks out to fight');
  for (const e of b.events.filter(e => e.t === 'sortie')) assert.equal(b.units.find(u => u.uid === e.a).cid, 'mushussu', 'only orbiters sortie');
  // once in reach of its foe, a melee champion does not move again until that foe falls
  for (const u of b.units.filter(u => u.range <= 2 && !['roc', 'huma', 'mushussu'].includes(u.cid))) {
    let pos = null, foe = null;
    for (const e of b.events) {
      if (e.t === 'atk' && e.a === u.uid) { foe = e.b; pos = 'set'; }
      if (e.t === 'die' && e.u === foe) foe = null;
      if (e.t === 'shove' && (e.u === u.uid || e.a === u.uid || e.u === foe)) foe = null; // a blade lock shoved someone back a square: the gap closes again
      if (e.t === 'move' && e.u === u.uid && foe != null) assert.fail(u.cid + ' walked away from a living foe');
    }
  }
  for (const cid of ['roc', 'huma']) { const u = b.units.find(x => x.cid === cid); assert.deepEqual([u.c, u.r], [u.hc, u.hr], cid + ' (flier) left its cell'); }
}

let b = run([p('fenrir', 3, 4), p('roc', 3, 6)], rivals);
assert.equal(firstHit(b, 'fenrir'), 'humbaba', 'ground: closest enemy');
assert.equal(firstHit(b, 'roc'), 'ifrit', 'flier: dives the back row');

b = run([p('anzu', 2, 6), p('fenrir', 3, 4)], rivals);
assert.equal(firstHit(b, 'anzu'), 'djinn', 'hopper: hops the front row to the next one');
const anzu = b.units.find(u => u.cid === 'anzu'), later = b.events.filter(e => e.a === anzu.uid && e.t === 'atk');
assert.ok(later.length > 1, 'hopper keeps fighting');

// The orbiter guards an ally and only strikes once something comes near: here, the rival walking up to its ward.
b = run([p('mushussu', 0, 7), p('huma', 1, 7)], [p('ifrit', 6, 0)]);
const mush = b.units.find(u => u.cid === 'mushussu'), huma = b.units.find(u => u.cid === 'huma');
const firstMush = b.events.findIndex(e => e.a === mush.uid && (e.t === 'atk' || e.t === 'sortie'));
const ifrit = b.units.find(u => u.cid === 'ifrit');
const firstThreat = b.events.findIndex(e => e.t === 'move' && e.u === ifrit.uid);
assert.ok(firstThreat >= 0 && firstMush > firstThreat, 'orbiter waits for a threat to its ward');

// Ranged champions shoot from their own cell and fliers strike from their circuit in the air: neither steps out (Will, Dec 18).
for (const seed of [1, 2, 3]) {
  b = run([p('centaur', 3, 7), p('peri', 1, 7), p('roc', 5, 6), p('fenrir', 3, 4)], rivals, seed);
  for (const cid of ['centaur', 'peri', 'roc']) {
    const u = b.units.find(x => x.cid === cid);
    assert.ok(!b.events.some(e => e.t === 'sortie' && e.a === u.uid), cid + ' ran out to strike');
    assert.ok(b.events.some(e => e.t === 'atk' && e.a === u.uid), cid + ' never attacked');
  }
  const centaurShots = b.events.filter(e => e.t === 'atk' && e.a === b.units.find(x => x.cid === 'centaur').uid);
  assert.ok(centaurShots.every(e => e.ranged), 'centaur shots are ranged');
}

// Classic fights are untouched: without the flag, units still walk.
const c = createBattle([p('fenrir', 3, 7)], [p('humbaba', 3, 0)], 1); while (!c.over) c.step(.05);
assert.ok(c.events.some(e => e.t === 'move'), 'classic still walks');

// Fighting styles (Dec 18): blade locks shove the loser back a square; Socrates' counsel freezes on the first blow;
// Stoic guards and Cynic jeers fire from their flags.
{
  let locks = 0, shoves = 0;
  for (let seed = 1; seed <= 30; seed++) { const b = run([p('fenrir', 3, 4), p('humbaba', 2, 4), p('kusarikku', 4, 4)], [p('humbaba', 3, 3), p('kusarikku', 2, 3), p('fenrir', 4, 3)], seed);
    locks += b.events.filter(e => e.t === 'lock').length; shoves += b.events.filter(e => e.t === 'shove').length; }
  assert.ok(locks > 0 && shoves > 0, 'blade locks happen between brawlers, and shove');
  const b = createBattle([p('fenrir', 3, 4)], [p('humbaba', 3, 3)], 1, {formation: true});
  const f = b.units[0]; f.question = 1; b.units[1].guard = 1; b.units[1].jeer = 1; b.units[1].dodge = .5;
  while (!b.over) b.step(.05);
  assert.ok(b.events.some(e => e.t === 'freeze' && e.a === f.uid), 'Socratic first blow freezes');
  assert.ok(b.events.some(e => e.t === 'guard'), 'Stoic guard');
  assert.ok(b.events.some(e => e.t === 'taunt'), 'Cynic jeer after a dodge');
}
// Assassins (Dec 20): with the bonus active, a ground Assassin leaps the whole line to the back row and its first hit crits.
for (const seed of [1, 2, 3]) {
  const b = run([p('ghoul', 3, 4), p('nasnas', 4, 4), p('lamassu', 2, 4)], rivals, seed);
  const g = b.units.find(u => u.cid === 'ghoul' && u.side === 'A'), hop = b.events.find(e => e.t === 'hop' && e.u === g.uid);
  assert.ok(hop && hop.ambush, 'an Assassin leaps at the start');
  assert.equal(b.units.find(u => u.uid === hop.b).r, 1, 'it leaps to the back row');
  assert.ok(hop.go * 10 >= hop.cells - 1e-9, 'a long leap stays under 10 cells a second');
  const hits = b.events.map((e, i) => e.t === 'atk' && e.a === g.uid ? i : -1).filter(i => i >= 0);
  if (hits.length > 1) assert.ok(b.events.slice(hits[0], hits[1]).some(e => e.t === 'crit' && e.u === hop.b), 'the ambush crits');
  const lone = run([p('ghoul', 3, 4), p('lamassu', 2, 4)], rivals, seed);
  assert.ok(!lone.events.some(e => e.t === 'hop' && e.u === lone.units.find(u => u.cid === 'ghoul' && u.side === 'A').uid), 'no bonus, no leap');
}
console.log('Formation fights: all checks pass');
