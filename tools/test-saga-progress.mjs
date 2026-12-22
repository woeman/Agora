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
// storage that refuses: the win is reported as not kept
localStorage.setItem = () => { throw new Error('full'); };
assert.equal(S.win(1), false);

// every built encounter is a mode the match page knows, and every encounter has a lamp
const view = readFileSync(new URL('../bestiary/modes/js/agora/view.js', import.meta.url), 'utf8'), map = readFileSync(new URL('../bestiary/modes/saga.html', import.meta.url), 'utf8');
for (const e of S.ENCOUNTERS) { assert(map.includes(`data-n="${e.n}"`)); if (e.mode) assert(view.includes(`qm === '${e.mode}'`)); }
console.log('saga progress ok');
