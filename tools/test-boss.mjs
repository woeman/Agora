// node tools/test-boss.mjs   The Saga bosses (modes/js/agora/boss.js): their marked floor, their bars and their matches.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {byId} from '../bestiary/js/data.js';
import * as Boss from '../bestiary/modes/js/agora/boss.js';
import * as R from '../bestiary/modes/js/agora/rules.js';
import * as S from '../bestiary/modes/js/saga-progress.js';

const begin = (e, seed = 3) => R.newGame({boss: e.boss, layers: e.layers, sagaMap: e.n, seed});
assert.deepEqual(S.BOSSES.map(e => S.regionOf(e)).sort(), ['africa', 'mideast'], 'one boss for each region');
const lock = readFileSync(new URL('../js/saga-lock.js', import.meta.url), 'utf8'), knocks = (mode, open) => {
  let sent = null; new Function('window', 'location', 'localStorage', 'sessionStorage', lock)({localStorage: {getItem: () => open ? '1' : null}, sessionStorage: {getItem: () => null}}, {pathname: '/bestiary/modes/agora.html', search: '?mode=' + mode, replace: to => sent = to}, {}, {}); return sent; };

for (const e of S.BOSSES) {
  const who = Boss.BOSSES[e.boss];
  assert(byId[who.cid], 'a boss is a creature the game already has');
  assert.equal(who.phases.length, 3);
  assert(knocks(e.mode, false) && !knocks(e.mode, true), 'a boss match is behind the Saga password');
  const G = begin(e);
  assert.equal(G.players.length, 2);
  assert.equal(Boss.health(G), 100);
  for (let k = 0; k < who.phases.length; k++) {
    G.boss.phase = k; G.boss.left = G.boss.bars[k];
    const army = [2, 3, 4].map(c => ({c, r: 5})).concat([{c: 3, r: 4}, {c: 3, r: 6}]), plan = Boss.attacks(G, army);
    assert(plan.length && plan.every((m, i) => m.n === i + 1 && m.name && m.txt), 'every attack has a number, a name and a line');
    assert(plan.every(m => m.cells?.length || m.light || !army.some(u => Boss.struck(m, u))), 'an attack that can hit is drawn on the floor');
    assert.deepEqual(Boss.attacks(G, army), plan, 'the floor shows the same attacks each time it is asked');
  }
}

// a real fight: each blow is announced before it lands, and lands on exactly the creatures standing on its squares
for (const e of S.BOSSES) {
  const G = begin(e, 5), me = R.you(G);
  G.round = 3; let n = 1000;
  me.board = [['lamassu', 3, 4], ['humbaba', 4, 4], ['djinn', 0, 7], ['peri', 6, 7]].map(([cid, c, r]) => ({cid, star: 2, c, r, items: [], uid: n++}));
  assert.equal(R.roundAt(G).kind, 'boss');
  R.startFight(G);
  const B = G.fight.B, u = B.units.find(v => v.big), told = [];
  let blows = 0;
  while (!B.over && B.t < 90) {
    const was = B.units.filter(v => v.alive && v.side === 'A').map(v => ({uid: v.uid, c: v.c, r: v.r}));
    B.step(.05);
    for (const x of B.events.splice(0)) {
      if (x.t === 'omen') told.push([x.i, B.t]);
      if (x.t === 'smite') {
        const o = told.pop(); blows++;
        assert(o && o[0] === x.i && Math.abs(B.t - o[1] - Boss.WARN) < .11, 'a blow is announced before it lands');
        for (const id of x.hits) assert(was.some(v => v.uid === id));
      }
    }
    assert(u.c === Boss.SEAT.c && u.r === Boss.SEAT.r, 'a boss is never moved from its seat');
    assert(!B.units.some(v => v !== u && v.alive && Math.max(Math.abs(v.c - u.c), Math.abs(v.r - u.r)) <= Boss.BIG), 'nobody stands inside a boss');
  }
  assert(blows > 0);
}
// breaking the last bar wins the match
{
  const G = begin(S.BOSSES[0]);
  G.boss.phase = 2; G.boss.left = 1;
  const res = Boss.settle(G, {units: [{boss: true, alive: false, hp: 0}, {side: 'A', alive: true}]});
  assert(res.slain && res.broke && res.dmg === 0 && Boss.health(G) === 0);
}
console.log('bosses ok');
