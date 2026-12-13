// node tools/test-court.mjs
import assert from 'node:assert/strict';
import * as R from '../bestiary/modes/js/agora/rules.js';
import {LAYERS} from '../bestiary/modes/js/agora/layers.js';
import {byId} from '../bestiary/js/data.js';
import {portrait} from '../bestiary/modes/js/portraits.js';

assert.equal(byId.girtablilu.name, 'Girtablilu');
assert.match(portrait(byId.ifrit), /ifrit.webp/);
assert.match(portrait(byId.medusa), /keeper/);
function trial(reverse) {
  const g = R.newGame({region:'mideast',layers:[],seed:134}), p = R.you(g);
  assert.equal(p.bench[0].cid,'girtablilu');
  const checkpoint = R.snapshot(g);
  assert.ok(R.buy(g,p.shop.indexOf('ifrit')));
  assert.equal(R.you(R.restore(checkpoint)).gold,2);
  assert.equal(R.you(R.restore(checkpoint)).bench.length,1);
  const [guard, mage] = p.bench;
  assert.ok(R.place(g,guard.uid,3,4));
  assert.ok(R.place(g,mage.uid,3,7));
  if (reverse) assert.ok(R.place(g,mage.uid,3,4));
  const fight = R.startFight(g);
  assert.equal(R.snapshot(g),null);
  const result = R.finishFight(g);
  assert.equal(result.won,!reverse);
  assert.equal(result.lost,reverse);
  return fight.B.units.find(u => u.side === 'A' && u.cid === 'ifrit').dealt;
}
assert.ok(trial(false) > trial(true));

function step(g) {
  const f = R.startFight(g);
  if (f) R.finishFight(g);
  if (!g.over) R.autoTurn(g);
  return g.over || R.snapshot(g);
}
for (const opts of [{},{quick:true},{relaxed:true},{layers:LAYERS.map(l=>l.id)}]) {
  const game = R.newGame({region:'mideast',layers:[],seed:94,...opts});
  assert.equal(game.players.length, opts.quick ? 4 : 8);
  if (opts.quick) assert.equal(game.startHp,32);
  if (opts.relaxed) assert.equal(R.you(game).gold,6);
  R.autoTurn(game);
  while (!game.over && game.round < 81) {
    const data = R.snapshot(game);
    assert.ok(data);
    const next = R.restore(data);
    const rolled = R.restore(data), again = R.restore(data);
    R.roll(rolled); R.roll(again);
    assert.deepEqual(R.you(rolled).shop,R.you(again).shop);
    assert.deepEqual(step(next),step(game), 'divergent next round ' + game.round);
    const out = game.players.filter(p => p.out).map(p => p.out);
    assert.equal(new Set(out).size,out.length);
  }
  assert.ok(game.over && game.over.place >= 1 && game.over.place <= game.players.length);
  console.log('Passed',JSON.stringify(opts),'round',game.round);
}
assert.throws(()=>R.restore('{"v":0}'));
