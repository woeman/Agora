// node tools/test-saga-progress.mjs (Node 22+)
// Saga's saved progress: a win opens the next encounter, survives a reload, and bad data never locks anyone out.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const store = new Map();
globalThis.localStorage = {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)};
const S = await import('../bestiary/modes/js/saga-progress.js');

assert.deepEqual(S.wins(), []);
assert(S.playable(1) && !S.playable(2), 'only the first encounter is open to begin with');
assert.equal(S.current().n, 1);
assert(S.win(1));
assert(S.playable(1) && S.playable(2), 'winning I opens II, and I can be replayed');
assert.equal(S.current().n, 2);
assert(S.win(1)); assert.deepEqual(S.wins(), [1], 'a second win changes nothing');
assert(S.win(2));
assert(S.unlocked(3) && !S.playable(3), 'III is earned but not built, so it cannot be entered');
assert.equal(S.current().n, 3);
const again = await import('../bestiary/modes/js/saga-progress.js?reload');
assert.deepEqual(again.wins(), [1, 2], 'progress is there on the next visit');
S.reset(); assert.deepEqual(S.wins(), []);
for (const bad of ['', '{', 'null', '[]', '{"won":3}', '{"won":["x",9,null]}']) { store.set(S.KEY, bad); assert.deepEqual(S.wins(), [], bad); assert(S.playable(1)); }
// who travels on: kept per encounter, changeable, and safe against an older or damaged save
S.reset(); S.win(1); assert.equal(S.arriving(2), null, 'a win with nobody chosen brings nobody, without a penalty');
S.win(1, {cid: 'peri', scars: 1}); assert.deepEqual(S.arriving(2), {cid: 'peri', scars: 1}); assert.equal(S.arriving(1), null);
S.win(2, {cid: 'peri', scars: 2}); S.win(1, {alone: true});
assert.deepEqual(S.arriving(2), {alone: true}); assert.deepEqual(S.arriving(3), {cid: 'peri', scars: 2}, 'replaying I leaves II alone');
store.set(S.KEY, '{"won":[1],"from":{"1":{"cid":7}}}'); assert.equal(S.arriving(2), null);

// the carried champion in a match
const R = await import('../bestiary/modes/js/agora/rules.js'), L = await import('../bestiary/modes/js/agora/layers.js');
const two = extra => R.newGame({layers: ['divine'], region: 'mideast', quick: true, saga: true, sagaMap: 2, seed: 9, ...extra});
{
  const G = two({carry: {cid: 'tiamat', scars: 2}}), me = R.you(G), u = me.bench[0];
  assert.equal(me.bench.length, 1, 'it stands in for the random opener'); assert.equal(u.cid, 'tiamat'); assert.equal(u.star, 1); assert.equal(u.scars, 2);
  assert.equal(R.sell(G, u.uid), false, 'never for sale'); assert.equal(me.hp, L.SAGA_HP);
}
{
  const G = two({carry: {cid: 'peri', scars: 2}}), me = R.you(G), u = me.bench[0];
  const plain = two({carry: {cid: 'peri', scars: 0}}), v = R.you(plain).bench[0];
  const stats = (H, x) => { R.place(H, x.uid, 3, 6); H.pending = []; return R.startFight(H).B.units.find(y => y.side === 'A'); };
  const a = stats(G, u), b = stats(plain, v);
  assert(a.maxhp < b.maxhp && a.dmgMul > b.dmgMul, 'scars cost health and add damage');
}
{
  const G = two({carry: {cid: 'peri', scars: 1}}), me = R.you(G); me.gold = 99;
  me.shop[0] = me.shop[1] = 'peri'; R.buy(G, 0); R.buy(G, 1);
  const p = me.bench.filter(x => x.cid === 'peri'); assert.equal(p.length, 1); assert.equal(p[0].star, 2); assert.equal(p[0].scars, 1, 'scars survive a rank up');
}
assert.equal(R.you(two({alone: true})).hp, L.SAGA_HP - L.SAGA_ALONE);
assert.equal(R.you(two({carry: {cid: 'nobody', scars: 1}})).bench.length, 1, 'an unknown champion falls back to the usual opener');
for (const seed of [3, 4]) { const G = two({carry: {cid: 'roc', scars: 3}, seed}); for (let i = 0; i < 80 && !G.over; i++) { R.autoTurn(G); if (R.startFight(G)) R.finishFight(G); } assert(G.over); }

// storage that refuses: the win is reported as not kept
localStorage.setItem = () => { throw new Error('full'); };
assert.equal(S.win(1), false);

// every built encounter is a mode the match page knows, and every encounter has a lamp
const view = readFileSync(new URL('../bestiary/modes/js/agora/view.js', import.meta.url), 'utf8'), map = readFileSync(new URL('../bestiary/modes/saga.html', import.meta.url), 'utf8');
for (const e of S.ENCOUNTERS) { assert(map.includes(`data-n="${e.n}"`)); if (e.mode) assert(view.includes(`qm === '${e.mode}'`)); }
console.log('saga progress ok');
