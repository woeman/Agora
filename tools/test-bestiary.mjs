// node tools/test-bestiary.mjs — checks the Bestiary's data and that fights run, finish and repeat exactly.
import {CREATURES, KINDS, REALMS, MODES, poolOf, byId} from '../bestiary/js/data.js';
import {runBattle, statsOf} from '../bestiary/js/sim.js';
import {makePool, left, take, give, draw as drawCard} from '../bestiary/js/pool.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const ids = new Set();
for (const c of CREATURES) {
  ok(!ids.has(c.id), 'duplicate id ' + c.id); ids.add(c.id);
  ok(REALMS[c.realm], c.id + ' realm'); ok(c.kinds.every(k => KINDS[k]), c.id + ' kinds');
  ok(c.cost >= 1 && c.cost <= 5, c.id + ' cost'); ok(c.ab && c.ab.type && c.ab.txt, c.id + ' power');
  ok(c.myth && c.meshy && c.vellum && c.look, c.id + ' text');
}
for (const m of MODES.filter(m => m.ready)) ok(poolOf(m.id).length >= 15, m.id + ' pool size');
// every creature, at every star, fights a mirror: the fight must end and repeat exactly with the same seed
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
let n = 0;
for (const m of MODES.filter(m => m.ready)) {
  const pool = poolOf(m.id), R = rnd(7);
  for (let i = 0; i < 60; i++) {
    const army = side => Array.from({length: 5 + (i % 4)}, (_, k) => ({cid: pool[Math.floor(R() * pool.length)].id, star: 1 + (k % 3 === 0 && i % 2 ? 1 : 0), c: k % 7, r: side === 'A' ? 3 + Math.floor(k / 7) + (k % 2) : 2 - (k % 2)}));
    const a = army('A'), b = army('B');
    const x = runBattle(a, b, i + 1), y = runBattle(a, b, i + 1);
    ok(x.over && ['A', 'B', 'draw'].includes(x.winner), 'fight ends');
    ok(x.winner === y.winner && x.t === y.t, 'same seed, same fight ' + i);
    ok(x.units.every(u => Number.isFinite(u.hp)), 'finite health');
    n++;
  }
}
for (const c of CREATURES) for (const s of [1, 2, 3]) { const st = statsOf(c.id, s); ok(st.hp > 0 && st.atk > 0, c.id + ' stats'); const B = runBattle([{cid: c.id, star: s, c: 3, r: 4}, {cid: c.id, star: s, c: 2, r: 5}], [{cid: 'cyclops', star: 1, c: 3, r: 1}, {cid: 'anansi', star: 1, c: 1, r: 0}], 3); ok(B.over, c.id + ' solo fight'); n++; }
// the 100 set: costs spread like TFT's, and the shared pool hands out copies, runs dry and refills on a sale
ok(CREATURES.length === 100, 'the set has 100 creatures (' + CREATURES.length + ')');
const byCost = [1, 2, 3, 4, 5].map(k => CREATURES.filter(c => c.cost === k).length);
ok(byCost.join() === '22,22,22,20,14', 'cost spread ' + byCost.join('/'));
{
  const all = CREATURES, P = makePool(all), R = rnd(11);
  ok(left(P, 'cyclops') === 30 && left(P, 'hydra') === 9, 'pool sizes');
  let got = 0; for (let i = 0; i < 9; i++) if (take(P, 'hydra')) got++;
  ok(got === 9 && !take(P, 'hydra') && left(P, 'hydra') === 0, 'a creature runs out');
  give(P, 'hydra', 3, 5); ok(left(P, 'hydra') === 3, 'a sale puts copies back');
  for (let i = 0; i < 300; i++) { const id = drawCard(P, all, 5, R); ok(id && byId[id].cost >= 4, 'draws the rolled cost or the nearest'); }
  ok(Object.values(P).every(v => v >= 0), 'no negative copies');
}
// region bonuses grow with region size, and a full region can reach its top level and still fight to an end
for (const [k, R] of Object.entries(REALMS)) {
  const members = CREATURES.filter(c => c.realm === k);
  ok(R.th.length === R.txt.length, k + ' levels match their text');
  ok(members.length >= R.th[R.th.length - 1], k + ' can reach its top level (' + members.length + ')');
  const team = side => members.slice(0, 9).map((c, i) => ({cid: c.id, star: 2, c: i % 7, r: side === 'A' ? 4 + Math.floor(i / 7) : 1 - Math.floor(i / 7)}));
  const B = runBattle(team('A'), team('B'), 5); ok(B.over, k + ' full-region fight ends'); n++;
}
console.log(fail ? fail + ' failures' : 'Bestiary: all checks pass (' + CREATURES.length + ' creatures, ' + n + ' fights)');
process.exit(fail ? 1 : 0);
