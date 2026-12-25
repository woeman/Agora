// The powers that move a rival really move it, in the formation fights the game plays: the Kraken's drag, Fafnir's push. And the
// Manticore eats what it kills.
import assert from 'node:assert/strict';
import {createBattle} from '../bestiary/js/sim.js';
import {byId} from '../bestiary/js/data.js';
const unit = (cid, c, r, star = 1) => ({cid, c, r, star}), gap = (a, b) => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r));
const start = (a, b, seed = 7) => createBattle(a, b, seed, {formation: true});
const apart = B => { const on = B.units.filter(u => u.alive); assert.equal(new Set(on.map(u => u.r * 7 + u.c)).size, on.length, 'one creature to a square'); };

{ // at the bell the farthest rival lands beside the Kraken and is held; the near one stays
  const B = start([unit('kraken', 3, 5)], [unit('humbaba', 3, 3), unit('djinn', 0, 0)]), [k, near, far] = B.units;
  B.step(.05);
  assert(B.events.some(e => e.t === 'grab' && e.b === far.uid)); assert.equal(gap(k, far), 1); assert(far.stun > 0);
  apart(B);
  // and its power does the same later in the fight
  far.alive = false; B.units.push(...start([], [unit('marid', 6, 0)]).units); const late = B.units.at(-1);
  k.stun = 0; k.mana = k.maxMana; k.target = near; B.events.length = 0; B.step(.05);
  assert(B.events.some(e => e.t === 'pulled' && e.u === late.uid)); assert.equal(gap(k, late), 1); apart(B);
}
{ // walled in on every side, it can only strike and hold
  const ring = [[2, 4], [3, 4], [4, 4], [2, 5], [4, 5], [2, 6], [3, 6], [4, 6]].map(([c, r]) => unit('girtablilu', c, r));
  const B = start([unit('kraken', 3, 5), ...ring], [unit('djinn', 3, 0)]); B.step(.05);
  assert(!B.events.some(e => e.t === 'grab')); assert.deepEqual([B.units.at(-1).c, B.units.at(-1).r], [3, 0]);
}
{ // Hoard Fire shoves a neighbour back a square, once a cast
  const B = start([unit('fafnir', 3, 4)], [unit('humbaba', 3, 3)]), [f, v] = B.units;
  f.mana = f.maxMana; f.cd = v.cd = 10; for (let i = 0; i < 12; i++) B.step(.05);
  const pushes = B.events.filter(e => e.t === 'push'); assert.equal(pushes.length, 1); assert.equal(gap(f, v), 2); assert(v.stun > 0);
}
{ // each kill feeds the Manticore; a rival that rises again was not eaten
  const {heal, dmg} = byId.manticore.feast;
  const B = start([unit('manticore', 3, 4, 3)], [unit('peri', 3, 3), unit('djinn', 0, 0)]), [m, prey] = B.units;
  m.hp = Math.round(m.maxhp * .3); prey.hp = 1; prey.dodge = 0; prey.revive = .5; prey.cd = B.units[2].cd = 99; m.cd = 0;
  const until = f => { for (let i = 0; i < 200 && !f(); i++) B.step(.05); assert(f()); };
  until(() => prey.revived); assert(!m.feasts); prey.hp = 1; const hp = m.hp;
  until(() => !prey.alive); assert.equal(m.feasts, 1); assert(Math.abs(m.dmgMul - (1 + dmg)) < 1e-9); assert(m.hp >= hp + Math.round(m.maxhp * heal) - 1);
}
{ // whole fights with all three never stack two creatures on a square, and repeat exactly
  for (let s = 1; s <= 60; s++) {
    const run = () => { const B = start([unit('kraken', 1, 5), unit('fafnir', 3, 4), unit('ghoul', 5, 4), unit('huma', 2, 7), unit('anzu', 4, 6)], [unit('kraken', 5, 1), unit('manticore', 3, 3), unit('mushussu', 2, 2), unit('peri', 0, 0), unit('garuda', 6, 3)], s);
      while (!B.over) { B.step(.05); apart(B); } return B.winner + B.t.toFixed(2) + B.units.map(u => u.hp).join(); };
    assert.equal(run(), run());
  }
}
console.log('PASS drags, pushes and the Manticore\'s meals');
