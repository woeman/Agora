// Exercise the battle API so the same rules cover watched games and fast fights.
import assert from 'node:assert/strict';
import {CREATURES, hasTrait} from '../bestiary/js/data.js';
import {createBattle, runBattle} from '../bestiary/js/sim.js';

const wings = CREATURES.filter(d => hasTrait(d, 'winged'));
assert.ok(wings.length >= 17);
const unit = (cid, c, r) => ({cid, c, r, star: 1});
function fight(cid, reach) {
  const b = createBattle([unit(cid, 3, 4)], [
    unit('humbaba', 3, 3), unit('huma', 3 + reach, 4 - reach)
  ], 59);
  const [u, ground, air] = b.units;
  // Freeze only the defenders for precise tests of line-up, range and memory.
  ground.stun = air.stun = 5;
  function attack(expected) {
    b.events.length = 0;
    u.cd = 0;
    b.step(.05);
    const e = b.events.find(e => e.t === 'atk' && e.a === u.uid);
    assert.equal(e?.b, expected?.uid, cid + ' attack target');
    if (e) assert.equal(e.ranged, u.range > 1);
  }
  return {u, ground, air, attack};
}

// All Winged, including the full roster, prefer an enemy diagonally at the
// limit of their own reach over a nearer or equally close ground opponent.
for (const d of wings) {
  const {air, attack} = fight(d.id, d.range);
  attack(air);
}
{
  const {u, ground, air, attack} = fight('roc', 1);
  air.hidden = true;
  attack(ground);
  air.hidden = false;
  attack(ground);                         // A new arrival cannot steal a live lock.
  ground.r = 2;
  attack(air);                            // Former target moved beyond melee reach.
  air.r = 1;
  ground.r = 3;
  attack(ground);                         // Do not chase a retreating flier.
  ground.alive = false;
  air.r = 3;
  attack(air);
  air.hidden = true;
  attack(null);
  assert.equal(u.target, null);
}
{
  const {u, ground, air, attack} = fight('simurgh', 3);
  attack(air);
  u.taunt = ground;
  u.tauntT = .12;
  attack(ground);
  assert.equal(u.target, air);             // Taunt only overrides the lock temporarily.
  attack(ground);
  attack(air);
  air.hidden = true;
  attack(ground);
}
{
  const {u, ground, air, attack} = fight('huma', 3);
  u.taunt = ground;
  u.tauntT = 1;
  ground.hidden = true;
  attack(air);
}
{
  const {ground, attack} = fight('roc', 2);
  attack(ground);                          // A distant flier grants no extra reach.
}
{
  const {ground, air, attack} = fight('karkadann', 1);
  attack(ground);                          // Ground AI keeps its original tie-break.
  ground.hidden = true;
  const hp = air.hp;
  attack(air);
  assert.ok(air.hp < hp);                  // A ground melee unit can hit a flier.
}

// Run unmodified fights through both entry points, covering the opening
// Winged jump, items, spells, deaths and replacement targets.
const a = [unit('roc', 2, 4), unit('huma', 5, 7), unit('peri', 6, 6), unit('simurgh', 1, 6)];
const b = [unit('garuda', 1, 3), unit('anzu', 4, 2), unit('humbaba', 2, 3), unit('ifrit', 3, 2)];
a[0].items = ['glove+sword'];
for (const seed of [1, 7, 59]) {
  const watched = createBattle(a, b, seed);
  while (!watched.over) watched.step(.05);
  const fast = runBattle(a, b, seed);
  assert.ok(watched.events.some(e => e.t === 'jump'));
  assert.ok(watched.events.some(e => e.t === 'cast'));
  assert.equal(watched.winner, fast.winner);
  // Unit IDs increase globally between battles.
  const summary = game => game.units.map(u => [u.hp, u.c, u.r, u.dealt, u.casts, u.finishes]);
  assert.deepEqual(summary(watched), summary(fast));
}
console.log('PASS Winged target acquisition across ' + wings.length + ' champions, tile range, target locks, stealth, taunts and seeded battles');
