// The Endless Descent: every run ends, the picks add up, and each strange relic, landing and house rule works.
import assert from 'node:assert/strict';
const kept = new Map();
globalThis.localStorage = {getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k)};
const R = await import('../bestiary/modes/js/agora/rules.js');
const D = await import('../bestiary/modes/js/agora/descent.js');
const {matchOptions} = await import('../bestiary/modes/js/shallows-setup.js');
const {emblemArt: art} = await import('../bestiary/modes/js/agora/emblems.js');
const start = (seed, more = {}) => R.newGame({...matchOptions('layers=scholarly'), quick: false, descent: true, seed, ...more});
const clean = G => { const s = R.snapshot(G); assert.ok(R.restore(s)?.descent, 'cannot be undone'); assert.deepEqual(R.snapshot(R.restore(s)), s); };
const depth = (G, undo) => { R.autoTurn(G); if (undo) clean(G); R.startFight(G); return R.finishFight(G); };

// the same seed meets the same groups, and the way down goes through all five arenas
for (let d = 1; d <= 40; d++) {
  const a = D.groupAt(77, d), b = D.groupAt(77, d);
  assert.deepEqual(a, b); assert.ok(a.army.length && a.name);
  const at = a.army.map(u => u.c + ',' + u.r); assert.equal(new Set(at).size, at.length, 'two on one square at ' + d);
  assert.ok(D.mightAt(d + 1) >= D.mightAt(d));
}
assert.equal(new Set([1, 6, 11, 16, 21, 90].map(depth => D.arenaFor({descent: {depth}}))).size, 5);
assert.equal(D.arenaFor({}), null);

// every relic and landing has a line picture and words
for (const r of D.RELICS) { assert.ok(r.name && r.txt); assert.ok(art(r.id).includes('<path'), r.id + ' has no icon'); }
for (const l of D.LANDING) { assert.ok(l.name && l.txt()); assert.ok(art(l.icon).includes('<path'), l.icon); }

// whole runs end, stay in bounds, and can be undone at any point
for (let seed = 1; seed <= 8; seed++) {
  const G = start(seed); let n = 0;
  assert.equal(G.players.length, 1); assert.equal(R.you(G).hp, D.RULES.lamps);
  while (!G.over) {
    assert.ok(++n < 200, 'a run that never ends');
    const me = R.you(G), before = G.descent.depth;
    assert.ok(Number.isInteger(me.gold) && me.gold >= 0 && me.gold < 99, 'picks ' + me.gold);
    assert.ok(me.hp > 0 && me.hp <= D.RULES.maxLamps);
    const res = depth(G, n % 4 === 1); assert.equal(res.depth, before);
    if (!G.over) assert.ok(G.descent.depth === before || G.descent.depth === before + 1);
  }
  assert.equal(R.you(G).hp, 0); assert.equal(G.over.won, false); assert.equal(G.over.depth, G.descent.depth);
}

// each strange relic can be carried through a run without breaking it
for (const r of D.RELICS) {
  const G = start(500); G.descent.relics.push(r.id); let n = 0;
  while (!G.over && n++ < 6) depth(G);
  assert.ok(Number.isFinite(R.you(G).gold), r.id);
}

// the record keeps the deepest, not the last
assert.equal(D.keepRecord(9).first, true);
assert.equal(D.keepRecord(4).deeper, false);
assert.equal(D.keepRecord(12).deeper, true);
assert.deepEqual(D.record(), {best: 12, runs: 3});
for (const d of [1, 5, 10, 20, 40]) assert.ok(D.verdict(d));
console.log('descent ok');
