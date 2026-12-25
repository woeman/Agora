// node tools/test-saga-story.mjs (Node 22+)
// The Saga's scenes and the creatures' joke entries: none missing, short where they must be, and told once.
import assert from 'node:assert/strict';
const store = new Map();
globalThis.localStorage = {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)};
const S = await import('../bestiary/modes/js/saga-progress.js'), {STORY, sceneHtml} = await import('../bestiary/modes/js/agora/saga-story.js');
const {CREATURES} = await import('../bestiary/js/data.js'), {LORE} = await import('../bestiary/js/lore.js');
const words = s => s.trim().split(/\s+/).length;

assert.deepEqual(Object.keys(STORY).map(Number), [...S.ENCOUNTERS, ...S.BOSSES].map(e => e.n), 'every encounter and boss has its scenes');
for (const [n, both] of Object.entries(STORY)) for (const when of ['before', 'after']) {
  const s = both[when];
  assert(words(s.say) <= 50, `${n} ${when}: the scene on the main path is ${words(s.say)} words, keep it to 50`);
  assert(s.long.title && s.long.text.length > 1, `${n} ${when} has its unabridged version`);
  assert(sceneHtml(+n, when).includes('<details'), 'which waits behind a tap');
}
assert.equal(sceneHtml(99, 'before'), '');
assert.deepEqual(Object.keys(LORE).sort(), CREATURES.map(c => c.id).sort(), 'one entry for every creature, and no strays');
for (const [id, [kind, text]] of Object.entries(LORE)) assert(kind && words(text) >= 20 && words(text) <= 60, id + ' is ' + words(text) + ' words');
// told once, kept through a win, gone when the Saga starts over
assert.deepEqual(S.told(), []); S.tell(1); S.tell(1); S.win(1, {cid: 'peri', star: 2, scars: 1}); S.tell(2);
assert.deepEqual(S.told(), [1, 2]); assert.deepEqual(S.wins(), [1]); assert.equal(S.arriving(2).cid, 'peri');
S.reset(); assert.deepEqual(S.told(), []);
store.set(S.KEY, '{"told":7}'); assert.deepEqual(S.told(), []);
console.log('saga story ok');
