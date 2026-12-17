// Exercise the battle API so the same rules cover watched games and fast fights.
import assert from 'node:assert/strict';
import {CREATURES, hasTrait, isSkyborne} from '../bestiary/js/data.js';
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
    if (e) {
      const clash = isSkyborne(u.d) && isSkyborne(expected.d);
      assert.equal(!!e.clash, clash);
      assert.equal(e.ranged, !clash && u.range > 1);
    }
  }
  return {u, ground, air, attack};
}

// Every flyer can spend a normal attack on a melee pass. Reach is still
// measured on the floor. This never changes the unit's normal attack range.
const flyers = CREATURES.filter(isSkyborne);
assert.ok(flyers.length === wings.length + 1 && flyers.some(x => x.id === 'lamassu'));
for (const d of flyers) {
  const {u, ground, air, attack} = fight(d.id, d.range);
  u.mana = 0;
  const mana = u.manaMul, reach = u.range;
  attack(air);
  assert.equal(u.mana, 10*mana);
  assert.equal(u.target, ground);
  assert.equal(u.range, reach);
  air.contestedUntil = 0; // Isolate pacing from the per-victim window.
  attack(ground);
  attack(ground);
  attack(air);
  assert(Math.abs(air.stun-4.8)<1e-8);
}
{
  const {u, ground, air, attack} = fight('roc', 1);
  air.hidden = true;
  attack(ground);
  air.hidden = false;
  attack(air);
  assert.equal(u.target,ground);
  attack(ground);
  ground.r = 2;
  attack(air);                            // Never stall if only a flier is in range.
  air.r = 1;
  ground.r = 3;
  attack(ground);                         // Never chase a retreating flier past a foe.
  ground.alive = false;
  air.r = 3;
  attack(air);
  air.hidden = true;
  attack(null);
  assert.equal(u.target, null);
}
{
  const {u, ground, air, attack} = fight('simurgh', 3);
  u.taunt = ground;
  u.tauntT = .12;
  attack(ground);
  attack(ground);
  attack(air);
  assert.equal(u.target, ground);
  u.taunt = air; u.tauntT = 1;
  attack(air);                            // Taunts still work during the breakaway.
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
  assert.ok(air.hp < hp);
}
for(const defence of ['dodge','shield','miss']){
  const {u, ground, air, attack} = fight('huma', 3);
  if(defence==='dodge')air.dodge=1;
  if(defence==='shield')air.shield=1000;
  if(defence==='miss'){u.miss=1;u.missT=.1}
  const hp=air.hp;
  attack(air);
  assert.equal(air.hp,hp);
  air.contestedUntil=0;
  attack(ground);
  attack(ground);
  attack(air);
}
{
  const b=createBattle([unit('huma',2,4),unit('simurgh',4,4)],[unit('roc',3,3),unit('humbaba',3,2)],77);
  const [a,c,v,d]=b.units;
  v.stun=d.stun=5;
  a.cd=c.cd=0;
  b.step(.05);
  const hits=b.events.filter(e=>e.t==='atk');
  assert.deepEqual(hits.map(e=>e.b),[v.uid,d.uid]);
  assert.equal(v.contestedUntil,b.t+1.5);
  assert.equal(v.taunt,null);
  assert.equal(v.stun,4.95);
  a.stun=4; c.cd=0;
  b.step(.05);
  assert.equal(b.events.filter(e=>e.t==='atk').at(-1).b,d.uid);
  b.t=v.contestedUntil;
  c.cd=0; b.step(.05);
  assert.equal(b.events.filter(e=>e.t==='atk').at(-1).b,v.uid);
}
{
  // Support spells still fire on schedule and do not spend an attack.
  const b=createBattle([unit('simurgh',3,4)],[unit('roc',3,3),unit('humbaba',2,3)]);
  const [a,v,d]=b.units;
  v.stun=d.stun=3;a.hp-=130;a.mana=a.maxMana;a.cd=0;
  b.step(.05);
  assert.equal(a.hp,a.maxhp);
  assert.equal(a.casts,1);
  assert(!b.events.some(e=>e.t==='atk'));
  b.step(.05);
  assert.equal(b.events.find(e=>e.t==='atk').b,v.uid);
}
{
  const b=createBattle([unit('huma',3,4)],[unit('lamassu',3,3)]);
  const [a,v]=b.units;
  a.stun=.12;
  v.cd=0;a.cd=0;
  b.step(.05);
  assert.equal(b.events.filter(e=>e.t==='atk').length,1,'No free return hit while stunned');
  for(let i=0;i<120;i++)b.step(.05);
  const hits=b.events.filter(e=>e.t==='atk');
  assert(hits.length>=7&&hits.every(e=>e.clash&&!e.ranged));
  assert.equal(a.range,3);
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
console.log('PASS melee passes for ' + flyers.length + ' flyers, mixed targets, crowding, control, range, spells and seeded battles');
