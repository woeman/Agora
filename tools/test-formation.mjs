// Formation fights (bestiary/js/formation.js): champions hold their cells, step out to strike and come back,
// and each movement type follows its one targeting rule. Run: node tools/test-formation.mjs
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

// Nobody ever leaves their own cell.
for (const seed of [1, 2, 3]) {
  const b = run([p('fenrir', 3, 4), p('roc', 3, 6), p('anzu', 2, 6), p('mushussu', 4, 4), p('huma', 4, 6)], rivals, seed);
  for (const u of b.units) assert.deepEqual([u.c, u.r], [u.hc, u.hr], `${u.cid} left its cell`);
  assert.ok(b.events.some(e => e.t === 'sortie'), 'fighters step out');
  assert.ok(b.events.some(e => e.t === 'home'), 'and walk back');
}

let b = run([p('fenrir', 3, 4), p('roc', 3, 6)], rivals);
assert.equal(firstHit(b, 'fenrir'), 'humbaba', 'ground: closest enemy');
assert.equal(firstHit(b, 'roc'), 'ifrit', 'flier: dives the back row');

b = run([p('anzu', 2, 6), p('fenrir', 3, 4)], rivals);
assert.equal(firstHit(b, 'anzu'), 'djinn', 'hopper: hops the front row to the next one');
const anzu = b.units.find(u => u.cid === 'anzu'), later = b.events.filter(e => e.a === anzu.uid && e.t === 'atk');
assert.ok(later.length > 1, 'hopper keeps fighting');

// The orbiter guards an ally and only strikes once something comes near: here, the rival stepping out at its ward.
b = run([p('mushussu', 0, 7), p('huma', 1, 7)], [p('ifrit', 6, 0)]);
const mush = b.units.find(u => u.cid === 'mushussu'), huma = b.units.find(u => u.cid === 'huma');
const firstMush = b.events.findIndex(e => e.a === mush.uid && (e.t === 'atk' || e.t === 'sortie'));
const firstThreat = b.events.findIndex(e => e.t === 'sortie' && e.b === huma.uid);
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

console.log('Formation fights: all checks pass');
