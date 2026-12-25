// node tools/test-saga-progress.mjs (Node 22+)
// Saga's saved progress: a win opens the next encounter, survives a reload, and bad data never locks anyone out.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STAR_COPIES} from '../bestiary/js/pool.js';
import {COLS, ROWS, HALF, squareKey, walks, inCover} from '../bestiary/js/sim.js';
import {placeArmy, flip} from '../bestiary/js/lobby.js';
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
assert(S.playable(3) && !S.playable(4), 'winning II opens III and nothing further');
assert.equal(S.current().n, 3);
const again = await import('../bestiary/modes/js/saga-progress.js?reload');
assert.deepEqual(again.wins(), [1, 2], 'progress is there on the next visit');
S.reset(); assert.deepEqual(S.wins(), []);
for (const bad of ['', '{', 'null', '[]', '{"won":3}', '{"won":["x",99,null]}']) { store.set(S.KEY, bad); assert.deepEqual(S.wins(), [], bad); assert(S.playable(1)); }
// who travels on: kept per encounter, changeable, and safe against an older or damaged save
S.reset(); S.win(1); assert.equal(S.arriving(2), null, 'a win with nobody chosen brings nobody, without a penalty');
S.win(1, {cid: 'peri', scars: 1}); assert.deepEqual(S.arriving(2), {cid: 'peri', star: 1, scars: 1, by: 'ibnsina'}, 'a save from before stars were kept'); assert.equal(S.arriving(1), null);
S.win(2, {cid: 'peri', star: 3, scars: 2, by: 'alfarabi'}); S.win(1, {alone: true});
assert.deepEqual(S.arriving(2), {alone: true}); assert.deepEqual(S.arriving(3), {cid: 'peri', star: 3, scars: 2, by: 'alfarabi'}, 'replaying I leaves II alone');
store.set(S.KEY, '{"won":[1],"from":{"1":{"cid":7}}}'); assert.equal(S.arriving(2), null);

// the carried champion in a match
const R = await import('../bestiary/modes/js/agora/rules.js'), L = await import('../bestiary/modes/js/agora/layers.js');
const {byId} = await import('../bestiary/js/data.js');
const two = extra => R.newGame({layers: ['divine'], region: 'mideast', quick: true, saga: true, sagaMap: 2, seed: 9, ...extra});
const carried = p => [...p.board, ...p.bench, ...p.roster].filter(R.isCarried);
const play = (G, until) => { for (let i = 0; i < 80 && !G.over && !until?.(G); i++) { R.autoTurn(G); if (R.startFight(G)) R.finishFight(G); assert(G.players.every(p => p.hp <= 0 || p.gold >= 0), 'gold never goes negative'); } return G; };
{
  const G = two({carry: {cid: 'tiamat', star: 2, scars: 2, by: 'alfarabi'}}), me = R.you(G);
  assert.equal(me.bench.length, 1); assert.notEqual(me.bench[0].cid, 'tiamat', 'the usual opener until it comes');
  assert.deepEqual(me.carry, {cid: 'tiamat', star: 2, scars: 2, by: 'alfarabi'}); assert.equal(me.hp, L.SAGA_HP);
  assert(G.players.slice(1).every(p => p.carry.star === 2 && L.ENTRY[p.carry.by]), 'every rival carries one too, at the same stars');
  assert.equal(G.players.filter(p => p.carry.nemesis).length, L.SAGA_FOES[2].nemeses);
}
// each condition can be met, for you and for rivals, never before ENTRY_STAGE; the champion arrives as it left
const units = ids => ids.map((cid, i) => ({uid: 900 + i, cid, star: 1, items: [], c: i, r: 5}));
const homes = {}; for (const c of R.regionPool('mideast')) (homes[c.realm] = homes[c.realm] || []).push(c.id);
for (const by of Object.keys(L.ENTRY)) for (const star of [1, 2, 3, 4]) {
  const G = two({carry: {cid: 'roc', star, scars: 1, by}}), me = R.you(G); G.pending = []; me.lvl = 6;
  const kin = homes.mesopotamia.filter(x => x !== 'roc'), other = homes.arabia.filter(x => x !== 'roc');
  me.bench = []; me.board = units(by === 'ibnsina' ? kin.slice(0, 3) : by === 'alfarabi' ? [...kin.slice(0, 2), ...other.slice(0, 2)] : kin.slice(0, 1));
  while (R.stageOf(G) < L.ENTRY_STAGE && !G.over) { G.pending = []; me.hp = by === 'alghazali' ? 40 : 60; assert.equal(me.entered, undefined, 'too early'); assert.equal(R.upkeepOf(G), 0, 'nothing to pay until it is here'); R.startFight(G); R.finishFight(G); }
  assert.equal(me.entered, G.round, `${by} is met as stage ${L.ENTRY_STAGE} opens`); const u = carried(me)[0];
  assert.equal(u.cid, 'roc'); assert.equal(u.star, Math.min(3, star)); assert.equal(!!u.plat, star === 4); assert(me.board.includes(u), 'it walks straight onto the floor when there is room');
  assert.equal(R.upkeepOf(G), L.UPKEEP[star]); assert.equal(R.sell(G, u.uid), false, 'never for sale'); assert(G.entrances.some(e => e.p === 0));
}
{ // unmet, it stays away
  const G = two({carry: {cid: 'roc', star: 3, scars: 1, by: 'alfarabi'}}), me = R.you(G); G.pending = []; me.bench = []; me.board = units(['peri']);
  for (let i = 0; i < 12 && !G.over; i++) { G.pending = []; R.startFight(G); R.finishFight(G); } assert.equal(me.entered, undefined); assert.equal(carried(me).length, 0);
}
{ // the trial link's champion is inside from the first round
  const G = two({carry: {cid: 'peri', star: 4, scars: 1, by: 'ibnsina', now: true}}), me = R.you(G);
  assert(carried(me)[0].plat); assert.equal(G.entrances.length, 1); assert.equal(R.spendable(G), 2);
}
{ // in the fight: scars cost health and add damage, platinum adds both, and only a nemesis has an edge
  const stats = (star, scars) => { const G = two({carry: {cid: 'peri', star, scars}}), me = R.you(G); G.pending = []; me.bench = []; me.board = [{uid: 900, cid: 'peri', star: Math.min(3, star), items: [], c: 3, r: 7, scars, ...(star > 3 && {plat: true})}]; return R.startFight(G).B.units.find(y => y.side === 'A'); };
  const plain = stats(3, 0), scar = stats(3, 2), plat = stats(4, 2);
  assert(scar.maxhp < plain.maxhp && scar.dmgMul > plain.dmgMul); assert(plat.maxhp > scar.maxhp * 1.4 && plat.dmgMul > scar.dmgMul * 1.4 && plat.plat);
}
{ // upkeep: charged every round once it is here, and never spendable
  const G = two({carry: {cid: 'peri', star: 3, scars: 1}}), me = R.you(G); G.pending = []; me.entered = 4;
  assert.equal(R.upkeepOf(G), 2); assert.equal(me.gold, 5); assert.equal(R.spendable(G), 3); assert.equal(R.buyXP(G), false);
  while (R.roll(G)); assert.equal(me.gold, 3, 'one roll leaves 3, and the next would eat the upkeep');
  me.gold = 2; me.shop = me.shop.map((c, i) => i ? c : 'nasnas'); assert.equal(R.buy(G, 0), false); assert.equal(R.roll(G), false);
  assert(R.incomeOf(G, me, false).some(([, n]) => n === -2));
}
{ // a second and third copy still rank it up, and it stays itself
  const G = two({carry: {cid: 'peri', scars: 1}}), me = R.you(G); me.gold = 99; me.bench = [{uid: 900, cid: 'peri', star: 1, items: [], scars: 1}];
  me.shop[0] = me.shop[1] = 'peri'; R.buy(G, 0); R.buy(G, 1);
  assert.equal(me.bench.length, 1); assert.equal(me.bench[0].star, 2); assert.equal(me.bench[0].scars, 1, 'scars survive a rank up');
}
for (const [cid, kind] of [['simurgh', 'far'], ['lamassu', 'tank'], ['roc', 'near']]) for (const star of [1, 4]) {
  assert.equal(L.threatOf(byId[cid]), kind);
  const G = play(two({carry: {cid, star, scars: 1, by: 'ibnsina'}, seed: 3})), foe = G.players.find(p => p.carry.nemesis).carry;
  assert(G.over); assert(L.NEMESES[kind].includes(foe.cid)); assert(Object.values(G.pool).every(n => n >= 0));
}
{ const G = two({alone: true}); assert.equal(R.you(G).hp, L.SAGA_HP - L.SAGA_ALONE); assert(G.players.every(p => !p.carry), 'go alone and nobody else brings one'); }
assert(!R.you(two({carry: {cid: 'nobody', scars: 1}})).carry, 'an unknown champion is left behind');

// the second match is harder: its rivals wear items, and nobody else's do
const worn = G => { for (let i = 0; i < 12 && !G.over; i++) { R.autoTurn(G); if (R.startFight(G)) R.finishFight(G); } return G.players.slice(1).flatMap(p => p.roster).flatMap(u => u.items); };
{
  const G = two({seed: 6}), items = worn(G); assert(items.length > 3, 'Saga II rivals wear items');
  for (const p of G.players.slice(1)) for (const u of p.roster) assert(u.items.length <= 3);
  const one = R.newGame({layers: ['scholarly', 'water'], region: 'mideast', quick: true, saga: true, sundering: true, seed: 6}); assert(!one.foes);
  assert(worn(one).length < items.length / 2, 'elsewhere rivals hold only what a carousel hands them');
}

// Encounters III to V
const go = (n, extra) => R.newGame({layers: S.encounter(n).layers, region: 'mideast', quick: true, saga: true, sagaMap: n, seed: 9, ...extra});
const sums = G => { assert(G.over); assert(Object.values(G.pool).every(n => n >= 0)); };
for (const n of [3, 4, 5]) for (let seed = 1; seed < 9; seed++) sums(play(go(n, {seed, carry: seed % 2 ? {cid: 'peri', star: 1 + seed % 4, scars: 1, by: 'ibnsina'} : undefined}), G => {
  if (n === 3 && R.stageOf(G) > 1) assert(G.tablet != null && G.players[G.tablet].hp > 0, 'someone still in the match always holds the Tablet');
  if (n === 5) { const by = L.GATE.map(w => G.wonders[w.id].by); assert(by.every((x, i) => x == null || !i || by[i - 1] != null), 'the courses rise in order'); }
}));
const skipTo = (G, label) => { while (R.label(G) !== label) { G.pending = []; for (const p of G.players) p.hp = 60; if (R.startFight(G)) R.finishFight(G); } for (const p of G.players) p.hp = 60; return G; };
{ // III: the Tablet changes hands with the fight, helps its holder, and is never sold as an ordinary relic
  const G = skipTo(go(3), '2-1'); assert(G.tablet > 0, 'a rival finds it first');
  const me = R.you(G), holder = G.players[G.tablet]; me.board = units(['lamassu', 'peri']); me.bench = [];
  const rate = () => { const B = R.makeBattle(G, me, me.board.map(u => ({...u, uid0: u.uid})), holder, [{cid: 'ghoul', star: 1, c: 3, r: 0, items: []}], 5); return B.units.filter(u => u.side === 'A').map(u => u.manaMul); };
  const before = rate(); G.tablet = 0; const after = rate();
  assert(Math.abs(after[0] / before[0] - L.TABLET.kin) < 1e-9 && Math.abs(after[1] / before[1] - L.TABLET.rest) < 1e-9, 'Mesopotamian creatures gain most');
  G.pending = []; me.board = units(['ghoul']); me.recent = []; const F = R.startFight(G); F.B.over = true; F.B.winner = 'B'; const res = R.finishFight(G);
  assert.equal(res.tablet, 'lost'); assert.notEqual(G.tablet, 0);
  const H = skipTo(go(3), '2-4'), offer = H.pending.find(q => q.kind === 'relic'); assert(offer && !offer.options.some(id => L.SAGA_NO_RELIC.includes(id)));
}
{ // III: the midpoint trade costs health and scars the champion, or nothing at all
  const at = () => { const G = skipTo(go(3, {carry: {cid: 'peri', star: 2, scars: 1, by: 'ibnsina'}}), L.BARGAIN.round); while (G.pending[0].kind !== 'bargain') G.pending.shift(); return G; };
  const scars = G => (carried(R.you(G))[0] || R.you(G).carry).scars;
  let G = at(), s = scars(G), n = R.you(G).relics.length; R.answer(G, G.pending[0].options[0]); assert.equal(R.you(G).hp, 60 - L.BARGAIN.hp); assert.equal(scars(G), s + 1); assert.equal(R.you(G).relics.length, n + 1);
  G = at(); s = scars(G); R.answer(G, 'refuse'); assert.equal(R.you(G).hp, 60); assert.equal(scars(G), s);
}
{ // IV: a statesman before the first fight, two sittings a stage, always one law from the Code, and an item part instead of a carousel
  const G = go(4); assert.deepEqual(G.pending.map(q => [q.kind, q.options]), [['statesman', L.SAGA_STATESMEN]]); R.answer(G, 'hammurabi');
  for (const at of ['2-1', '2-4', '3-1']) {
    const parts = at === '2-4' && R.you(G).tray.length; skipTo(G, at); const q = G.pending.find(q => q.kind === 'senate'); assert(q, 'the senate sits at ' + at);
    assert.equal(q.options.filter(x => L.CODE_LAWS.some(l => l.id === x.id)).length >= 1, true); assert(!q.options.some(x => x.id === 'embargo')); assert(!G.pending.some(q => q.kind === 'carousel'));
  }
  while (G.pending[0].kind !== 'senate') G.pending.shift(); G.senate.prefs = []; R.answer(G, {law: 0, buy: 0, bribe: false, move: true}); const law = G.law; assert.equal(law.stages, 2);
  skipTo(G, '3-4'); assert.equal(G.law, law, 'set in stone: it stands through the next sitting'); assert(!G.pending.some(q => q.kind === 'senate'));
  skipTo(G, '4-1'); assert(G.pending.some(q => q.kind === 'senate'), 'and no longer');
}
{ // IV: what the Code does
  const G = go(4), me = R.you(G); G.pending = []; me.board = units(['ghoul']); me.streak = -1; G.law = {id: 'flood', by: [], stages: 1};
  assert(R.incomeOf(G, me, false).some(([k]) => k === 'Flood clause')); assert(!R.incomeOf(G, me, true).some(([k]) => k === 'Flood clause'));
  G.law = {id: 'scales', by: [], stages: 1}; assert.equal(R.priceOf(G, 'roc'), 4); assert.equal(R.priceOf(G, 'ghoul'), 1);
  G.law = {id: 'eye', by: [], stages: 1}; const B = R.makeBattle(G, me, [{cid: 'roc', star: 3, c: 3, r: 5, items: []}], G.players[1], [{cid: 'ghoul', star: 1, c: 3, r: 3, items: []}], 5);
  while (!B.over) B.step(.05); const roc = B.units.find(u => u.side === 'A'); assert(roc.alive && B.events.some(e => e.t === 'dmg' && e.u === roc.uid && e.n >= Math.round(roc.maxhp * .19)), 'an eye for an eye');
}
{ // V: bricks in order, masons for free, the first to finish keeps it, and the others are paid half back
  const G = go(5), me = R.you(G), [lions, bulls] = L.GATE; G.pending = []; me.gold = 99; me.board = units(['lamassu', 'kusarikku', 'peri']);
  assert.equal(R.masonsOf(me), 2); assert.equal(R.layStone(G, bulls.id, 2), false, 'the bulls wait for the lions');
  const foe = G.players[1], had = foe.gold; G.wonders[lions.id].prog[1] = 6; R.layStone(G, lions.id, lions.cost - (G.wonders[lions.id].prog[0] || 0));
  assert.equal(G.wonders[lions.id].by, 0); assert.equal(foe.gold, had + 3); assert.deepEqual(G.built, [lions.id]); assert.equal(R.openCourse(G), bulls);
  const at = G.wonders[bulls.id].prog[0] || 0; G.pending = []; R.startFight(G); R.finishFight(G); assert.equal(G.wonders[bulls.id].prog[0], at + 2, 'two masons, two bricks');
  skipTo(G, '2-4'); const q = G.pending.find(q => q.kind === 'labour'); assert(q && !G.pending.some(q => q.kind === 'carousel')); G.pending = [q]; const g = me.gold; R.answer(G, 'wages'); assert.equal(me.gold, g + 6);
}
// the finale: five acts, each adding its layers, all kept
{
  const ACT = (st, n) => L.FINALE_LAYERS.slice(0, st).flat().concat(n || []);
  assert.deepEqual([1, 4, 6, 8, 9, 14, 18, 19, 20, 40].map(i => { const r = L.finaleRound(i); return r.label + r.kind[0]; }), ['1-1p', '2-1p', '2-3c', '2-5p', '3-1p', '4-1p', '4-5p', '5-1c', '5-2p', '5-22p']);
  for (let seed = 1; seed < 13; seed++) {
    const G = go(6, {seed, carry: seed % 3 ? {cid: 'peri', star: 1 + seed % 4, scars: 2, by: 'alfarabi'} : undefined, left: [{cid: 'nasnas', scars: 1}]}), me = R.you(G), other = G.players[1];
    assert.equal(me.hp, L.FINALE.hp); assert(other.other);
    if (me.carry) { assert.equal(other.carry.cid, 'peri'); assert(other.carry.shadow); assert.equal(G.players[2].carry.cid, 'nasnas'); assert(G.players[2].carry.left); }
    sums(play(G, G => {
      const st = R.stageOf(G); assert.deepEqual(Object.keys(G.on).filter(k => G.on[k]).sort(), ACT(st).sort());
      assert.equal(G.tablet != null, st >= 3); assert.equal(R.atSea(G, me), st === 5 && G.wonders['gate-last'].by !== 0);
      if (st >= 3 && me.carry) assert(me.entered, 'by Act III it is in, whatever its condition says');
      if (rivalsLeft(G) > 1) assert(other.hp > 0, 'the other you outlasts the rest'); assert(G.pending.length < 4);
    }));
    if (G.over.won) assert(G.lastStand, 'the last duel is always with the other you');
  }
  function rivalsLeft(G) { return G.players.filter(p => p.bot && p.hp > 0).length; }
  const G = go(6); R.answer(G, G.pending[0].options[0]); const o = G.players[1]; assert.notEqual(o.counsel[0], R.you(G).counsel[0]);
  while (R.label(G) !== '2-1') { G.pending = []; if (R.startFight(G)) R.finishFight(G); }
  R.answer(G, 'marduk'); assert.equal(o.blessing, 'ishtar', 'it takes the god you turned down');
  while (R.label(G) !== '4-1') { G.pending = []; for (const p of G.players) p.hp = 90; if (R.startFight(G)) R.finishFight(G); }
  G.tablet = 0; assert.equal(R.votesOf(G), 2); G.tablet = 1; assert.equal(R.votesOf(G), 1); assert(G.pending.some(q => q.kind === 'senate' && q.options.length === 3 && !q.bribe)); assert(!G.pending.some(q => q.kind === 'statesman'));
  { // the sea wears down whoever lacks the gate, spares sea creatures, and never strikes the last blow
    const F = go(6); while (R.label(F) !== '5-2') { F.pending = []; for (const p of F.players) p.hp = 90; if (R.startFight(F)) R.finishFight(F); }
    F.wonders['gate-last'].by = 1; const B = R.makeBattle(F, R.you(F), [{cid: 'peri', star: 3, c: 0, r: 7, items: []}, {cid: 'marid', star: 3, c: 6, r: 7, items: []}], F.players[1], [{cid: 'ghoul', star: 1, c: 3, r: 0, items: []}], 5);
    for (const u of B.units) { u.stun = 99; u.shield = 0; } const at = B.units.map(u => u.hp); for (let i = 0; i < 70; i++) B.step(.05);
    const [peri, marid, foe] = B.units; assert(peri.hp < at[0] * .92, 'the sea bites'); assert.equal(marid.hp, at[1]); assert.equal(foe.hp, at[2], 'the gate holds it off');
  }
  const again = R.restore(R.snapshot(Object.assign(G, {pending: [], senate: null}))); assert.equal(R.label(again), '4-1');
  store.set(S.KEY, JSON.stringify({won: [1, 2, 3, 4, 5], from: {1: {cid: 'peri', scars: 1}, 2: {cid: 'roc', scars: 2}, 3: {cid: 'peri', scars: 2}, 4: {alone: true}, 5: {cid: 'roc', star: 3, scars: 3}}}));
  assert.deepEqual(S.leftBehind(6), [{cid: 'peri', scars: 2}]); assert(S.playable(6)); assert.equal(S.current().n, 6);
}
{ // none of it leaks into other modes
  const G = R.newGame({layers: ['mythic', 'political', 'monumental'], region: 'mideast', quick: true, seed: 3}); assert(!R.regionWonders(G).some(w => L.GATE.includes(w))); assert(!R.lawBook(G).some(l => L.CODE_LAWS.includes(l))); play(G); assert.equal(G.tablet, undefined);
}

// Africa: the finale's champion walks in, and won ground is kept, fought over and harvested
{
  store.set(S.KEY, JSON.stringify({won: [1, 2, 3, 4, 5, 6], from: {6: {cid: 'roc', star: 2, scars: 2, by: 'ibnsina'}}}));
  assert.equal(S.current().n, 7); assert(S.playable(7) && !S.playable(8, [1, 2, 3, 4, 5, 6])); assert.equal(S.arriving(7).cid, 'roc');
  const land = extra => R.newGame({layers: S.encounter(7).layers, region: 'africa', quick: true, saga: true, sagaMap: 7, seed: 4, ...extra});
  const G = land({carry: S.arriving(7)}), me = R.you(G), foe = G.players[1];
  assert(G.pending[0].options.every(id => L.AFRICA_COUNSEL.some(c => c.id === id)), 'Africa has its own counsel');
  assert(Object.values(L.HUNTERS.africa).flat().includes(G.players.find(p => p.carry.nemesis).carry.cid), 'and its own hunters');
  assert(R.shopList(G).every(c => ['nile', 'west', 'central', 'south'].includes(c.realm)));
  const spec = (cid, c, r, star = 3) => ({cid, star, c, r, items: []});
  const fight = (A, B) => { G.pending = []; G.fight = {B: R.makeBattle(G, me, A, foe, B, 7), opp: 1, kind: 'pvp'}; for (const p of G.players) p.hp = 60; };
  const strong = [spec('grootslang', 2, 4)], weak = [spec('jackal', 3, 3, 1)];
  me.board = [{uid: 5000, ...strong[0]}]; me.fields = []; foe.fields = [];
  while (R.roundAt(G).kind !== 'pvp') { G.pending = []; for (const p of G.players) p.hp = 60; if (R.startFight(G)) R.finishFight(G); }
  me.fields = []; foe.fields = []; me.board = [{uid: 5000, ...strong[0]}];
  fight(strong, weak); let res = R.finishFight(G); assert(res.won); assert.deepEqual(res.field, {c: 2, r: 4, from: null}, 'the best survivor’s own square');
  assert(L.hasField(me, 2, 4));
  me.fields = [{c: 2, r: 4}]; foe.fields = [{c: 0, r: 5}, {c: 6, r: 7}, {c: 2, r: 4}]; fight(strong, weak); res = R.finishFight(G);
  assert.equal(res.field.from, 1); assert.deepEqual(me.fields, [{c: 2, r: 4}, {c: 6, r: 7}], 'the newest they have that you don’t');
  me.fields = [{c: 1, r: 4}, {c: 5, r: 6}]; foe.fields = []; fight([spec('jackal', 3, 4, 1)], [spec('grootslang', 3, 3)]); res = R.finishFight(G);
  assert(res.lost); assert.deepEqual(res.fieldLost, {c: 5, r: 6, from: 0}); assert(!L.hasField(me, 5, 6));
  me.fields = Array.from({length: L.FIELD.max}, (_, i) => ({c: i, r: 7})); foe.fields = []; fight(strong, weak); R.finishFight(G);
  assert.equal(me.fields.length, L.FIELD.max); assert(!L.hasField(me, 0, 7), 'the oldest goes back to grass');
  // standing on one: the same square on either side of the floor
  const hp = (fields, side) => { const p = {...foe, counsel: [], relics: [], fields, carry: null}, s = [spec('ammit', 1, side === 'A' ? 5 : 2)], o = [spec('jackal', 3, side === 'A' ? 0 : 7)]; const B = side === 'A' ? R.makeBattle(G, p, s, null, o, 3) : R.makeBattle(G, null, o, p, s, 3); return B.units.find(u => u.side === side).maxhp; };
  for (const side of ['A', 'B']) assert.equal(hp([{c: 1, r: 5}], side), Math.round(hp([], side) * L.FIELD.hp));
  // a rival moves along its rows onto what it owns
  const moved = R.onGround(G, {fields: [{c: 6, r: 4}]}, [spec('ammit', 3, 3), spec('sasabonsam', 3, 0)]); assert.deepEqual(moved.map(u => [u.c, u.r]), [[6, 3], [3, 0]]);
  // whole matches: nobody holds more than the most, no square twice, and the harvest is said
  for (const seed of [1, 2, 3, 6, 12, 20]) {
    const H = land({seed}); play(H, g => { for (const p of g.players) { const f = p.fields || []; assert(f.length <= L.FIELD.max && new Set(f.map(x => x.c + ',' + x.r)).size === f.length && f.every(x => x.r >= 4 && x.r < 8 && x.c >= 0 && x.c < 7)); } return false; });
    assert(H.log.some(x => /Harvest/.test(x.s))); assert(H.over);
  }
  const Q = land({}); play(Q, g => g.round > 5); Q.pending = []; const back = R.restore(R.snapshot(Q)); assert.deepEqual(back.players.map(p => p.fields), JSON.parse(JSON.stringify(Q.players.map(p => p.fields ?? null))).map(f => f ?? undefined));
  // the three philosophers
  const line = L.inLine([{c: 1, r: 4}, {c: 2, r: 5}, {c: 3, r: 6}, {c: 6, r: 4}, {c: 5, r: 4}]); assert.equal(line.size, 3, 'a diagonal of three, and not the pair');
  const with_ = (id, A) => R.makeBattle(G, {...foe, counsel: [id], relics: [], fields: [], carry: null, hp: 1}, A, null, weak, 3).units.filter(u => u.side === 'A');
  assert.equal(with_('hypatia', [spec('sphinx', 1, 4), spec('ammit', 2, 4), spec('sobek', 3, 4)])[0].lined, 1);
  const beasts = with_('ibnkhaldun', [spec('ammit', 1, 4), spec('buffalo', 2, 4)]), one = with_('hypatia', [spec('ammit', 1, 4), spec('buffalo', 2, 4)]); assert(beasts[0].maxhp > one[0].maxhp);
  const calm = R.makeBattle(G, {...foe, counsel: ['amo'], relics: [], fields: [], carry: null}, [spec('ammit', 1, 4)], null, weak, 3), u = calm.units[0]; calm.step(.05); u.stun = 0; u.stunWas = 0;
  const step = calm.step; u.stun = 2; step(.05); assert(u.stun < 1.8, 'a stun is shorter');
}

// The Salt Road: a creature on your mat, gold beside it, gold beside theirs
{
  const road = extra => R.newGame({layers: S.encounter(8).layers, region: 'africa', quick: true, saga: true, sagaMap: 8, seed: 4, ...extra}), M = L.MATS;
  const at = (label, extra) => { const G = skipTo(road(extra), label), q = G.pending.find(q => q.kind === 'mat'); G.pending = [q]; for (const p of G.players) p.gold = 60; return {G, q, me: R.you(G)}; };
  const count = G => { const n = {...G.pool}, add = (cid, k) => { n[cid] += k; }; for (const p of G.players) { for (const u of [...p.board, ...p.bench, ...p.roster]) add(u.cid, STAR_COPIES[u.star]); for (const c of p.shop) if (c) add(c, 1); } for (const q of G.pending) for (const o of q.mats || []) add(o.cid, 1); return n; };
  for (const label of ['2-1', '2-4', '3-1', '3-4']) { const {G, q} = at(label); assert(q, label); assert.equal(q.mats.every(o => !!o.item), label.endsWith('4')); assert(q.mats.every(o => o.ask >= o.usual - M.under && o.ask < o.usual - M.under + M.play || o.ask === 1)); assert(!G.pending.some(q => q.kind === 'carousel')); }
  { // sold: the best pile is theirs who want it most, the creature goes to them without its items, and no copy is lost
    const {G, q, me} = at('2-4'), foe = G.players[1]; me.board = []; me.bench = [{uid: 7001, cid: 'jackal', star: 1, items: ['fang']}, {uid: 7002, cid: 'ammit', star: 1, items: [], scars: 1}]; me.tray = [];
    foe.roster = [{uid: 7003, cid: 'jackal', star: 1, items: []}, {uid: 7004, cid: 'jackal', star: 1, items: []}];
    R.answer(G, 7002); assert.equal(q.step, 'leave', 'the carried champion is not for sale'); const before = count(G);
    R.answer(G, 7001); assert.equal(q.step, 'offers'); const mine = q.options.find(o => o.from === 1); assert(mine.third && mine.gold >= Math.max(...q.options.map(o => o.gold)));
    const mg = me.gold, fg = foe.gold; R.answer(G, q.options.indexOf(mine)); assert.equal(me.gold, mg + mine.gold); assert.equal(foe.gold, fg - mine.gold);
    assert(foe.roster.some(u => u.cid === 'jackal' && u.star === 2)); assert.deepEqual(me.tray, ['fang']); assert.deepEqual(count(G), before);
    R.answer(G, 'none'); assert(!G.pending.length); assert.deepEqual(count(G), before); assert(Object.values(G.pool).every(n => n >= 0));
  }
  { // taken back: nothing changes hands
    const {G, q, me} = at('2-1'); me.board = []; me.bench = [{uid: 7001, cid: 'jackal', star: 2, items: []}]; const g = me.gold; R.answer(G, 7001); R.answer(G, 'keep'); assert.equal(me.gold, g); assert.equal(me.bench.length, 1); assert.equal(q.step, 'mats');
  }
  { // enough gold is all taken; too little lies there for one more try, and then comes home
    let {G, q, me} = at('2-4'); me.bench = []; me.board = []; const o = q.mats[0], parts = me.tray.length; R.answer(G, 'none');
    assert.equal(R.answer(G, {i: 0, gold: 61}) && G.pending[0], q, 'more than you have'); R.answer(G, {i: 0, gold: o.ask + 5}); assert.equal(me.gold, 60 - o.ask - 5); assert.equal(me.bench[0].cid, o.cid); assert.equal(me.tray.length, parts + 1); assert(G.lastTrade.ok && !G.pending.length);
    ({G, q, me} = at('2-4')); me.bench = []; me.board = []; R.answer(G, 'none'); q.mats[0].ask = 9; q.mats[0].eyes = 0; R.answer(G, {i: 0, gold: 2}); assert.deepEqual(q.put, {i: 0, gold: 2}); R.answer(G, {i: 1, gold: 50}); assert.equal(G.pending[0], q, 'one mat a day');
    R.answer(G, {i: 0, gold: 3}); assert.equal(me.gold, 60); assert(!me.bench.length && !G.pending.length);
    ({G, q, me} = at('2-4')); me.bench = Array.from({length: R.BENCH}, (_, i) => ({uid: 7100 + i, cid: i % 2 ? 'ammit' : 'sobek', star: 2, items: []})); R.answer(G, 'none'); const c = q.mats.findIndex(o => !['ammit', 'sobek'].includes(o.cid)); R.answer(G, {i: c, gold: 40}); assert.equal(G.pending[0], q, 'no room, no trade');
  }
  assert.equal(R.nextMarket(skipTo(road(), '2-1')), 3); assert.equal(R.nextMarket(skipTo(road(), '2-4')), 4);
  for (let seed = 1; seed < 9; seed++) sums(play(road({seed, carry: seed % 2 ? {cid: 'roc', star: 2, scars: 1, by: 'ibnsina'} : undefined})));
}

// The Last Pool: nobody stands in it, everyone walks round it, and the side with more at the water heals
{
  const land = extra => R.newGame({layers: S.encounter(9).layers, region: 'africa', quick: true, saga: true, sagaMap: 9, seed: 4, ...extra}), G = land(), me = R.you(G), foe = G.players[1];
  const spec = (cid, star, c, r) => ({cid, star, c, r, uid0: c * 10 + r, items: []}), bare = p => ({...p, counsel: [], relics: [], carry: null}), wet = (c, r) => R.solidAt(G, me, c, r);
  assert.equal(L.POOL.at.every(w => L.POOL.at.some(x => x.c === w.c && x.r === ROWS - 1 - w.r)), true, 'the pool looks the same from both sides');
  assert(wet(3, 4) && !wet(2, 4)); let bank = 0; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) bank += L.isBank(c, r); assert.equal(bank, 10);
  me.lvl = 9; me.board = []; me.bench = ['ammit', 'jackal', 'sobek', 'bennu', 'mummy', 'sphinx'].map((cid, i) => ({uid: 8000 + i, cid, star: 1, items: []}));
  assert(R.placementAt(G, 8000, 3, 4).reason && !R.place(G, 8000, 3, 4) && R.place(G, 8000, 2, 4)); R.autoPlace(G); assert.equal(me.board.length, 6); assert(me.board.every(u => !wet(u.c, u.r)));
  for (let n = 1; n < 10; n++) { // a rival's army of any size keeps out of the water and off each other's toes
    foe.lvl = n; foe.roster = Array.from({length: n}, (_, i) => ({uid: 8100 + i, cid: ['ammit', 'jackal', 'bennu', 'sobek', 'anansi'][i % 5], star: 1, items: []}));
    for (const round of [1, 30]) { G.round = round; const a = R.armyOf(G, foe); assert.equal(new Set(a.map(u => u.c + ',' + u.r)).size, a.length); assert(a.every(u => u.r >= 0 && u.r < HALF && !wet(u.c, ROWS - 1 - u.r))); }
  }
  G.round = 1;
  // a walker with the pool in its way gets there, dry
  const B = R.makeBattle(G, bare(me), [spec('ammit', 3, 3, 7)], bare(foe), [spec('mummy', 1, 3, 0)], 5); let met = false;
  for (let i = 0; i < 900 && !B.over; i++) { B.step(.05); assert(B.units.every(u => !u.alive || !wet(u.c, u.r)), 'dry feet'); met ||= B.units[0].dealt > 0; } assert(met);
  // two drinkers against one heal, level numbers heal nobody, and it changes sides with the count
  const W = R.makeBattle(G, bare(me), [spec('bennu', 3, 2, 5), spec('bennu', 3, 4, 5)], bare(foe), [spec('bennu', 3, 2, 2)], 5); for (const u of W.units) { u.stun = 99; u.hp = u.maxhp / 2; }
  while (W.t < 1.1) W.step(.05); const [a, b, c] = W.units; assert.equal(W.water.side, 'A'); assert(Math.abs(a.hp - a.maxhp * (.5 + L.POOL.heal)) < 2 && b.hp > b.maxhp / 2 && c.hp === c.maxhp / 2);
  b.alive = false; const was = a.hp; while (W.t < 2.1) W.step(.05); assert.equal(W.water.side, null); assert.equal(a.hp, was); a.alive = false; a.c = 0; b.alive = true; b.c = 0; b.r = 7; W.step(.05); assert.equal(W.water.side, 'B');
  for (let seed = 1; seed < 6; seed++) play(land({seed, carry: seed % 2 ? {cid: 'roc', star: 2, scars: 1, by: 'ibnsina'} : undefined}));
}

// The House of Stone: a wall a stage, round which everyone walks, that shelters whoever stands right behind it
{
  const land = extra => R.newGame({layers: S.encounter(10).layers, region: 'africa', quick: true, saga: true, sagaMap: 10, seed: 4, ...extra}), G = land(), me = R.you(G), foe = G.players[1];
  const spec = (cid, star, c, r) => ({cid, star, c, r, uid0: c * 10 + r, items: []}), bare = (p, walls = []) => ({...p, counsel: [], relics: [], carry: null, walls});
  const W = list => list.map(([c, r]) => ({c, r}));
  assert(!me.stones); play(G, g => g.round > 1); assert.equal(me.stones, 1); assert(G.players.slice(1).every(p => p.walls.length === 1 && !p.stones), 'rivals lay theirs at once');
  G.pending = []; me.board = [{uid: 8000, cid: 'ammit', star: 1, items: [], c: 2, r: 5}]; me.walls = []; me.stones = 9;
  assert(R.wallReason(G, me, 2, 5) && R.wallReason(G, me, 3, 3) && !R.layWall(G, 2, 5)); assert(R.layWall(G, 3, 6) && R.wallReason(G, me, 3, 6) && R.placementAt(G, 8000, 3, 6).reason && !R.place(G, 8000, 3, 6));
  me.board = []; me.walls = W([[1, 7], [1, 6]]); assert(!R.wallReason(G, me, 1, 5)); me.walls = W([[1, 7], [1, 6], [1, 5]]); assert.match(R.wallReason(G, me, 0, 4), /gate/); assert(!R.wallReason(G, me, 3, 4) && R.wallReason(G, me, 1, 4), 'no room is ever walled in');
  me.walls = W([[0, 4], [2, 4], [4, 4]]); assert(R.wallReason(G, me, 6, 4), 'the front row keeps four gaps'); me.walls = W([[0, 5], [2, 5], [4, 5], [6, 5], [1, 7], [3, 7]]); assert(R.wallReason(G, me, 5, 7), 'six at the most');
  // any two floors that keep the rules can be crossed, and nobody starts on a wall or steps on one
  const r = (n => () => (n = n * 16807 % 2147483647) / 2147483647)(77);
  for (let k = 0; k < 60; k++) {
    for (const p of [me, foe]) { p.walls = []; p.stones = 6; for (let i = 0; i < 60; i++) R.layWall(G, Math.floor(r() * COLS), HALF + Math.floor(r() * HALF), p); }
    const B = R.makeBattle(G, bare(me, me.walls), flip(R.onGround(G, me, placeArmy(['ammit', 'jackal', 'sphinx', 'bennu'].map(cid => ({cid, star: 2, items: []}))))), bare(foe, foe.walls), R.onGround(G, {...foe, bot: true}, placeArmy(['sobek', 'mummy', 'anansi', 'jackal'].map(cid => ({cid, star: 2, items: []})))), k + 1);
    assert.equal(B.solid.size, me.walls.length + foe.walls.length); const start = [...Array(ROWS * COLS).keys()].filter(q => !B.solid.has(q)), far = walks(B.solid, start[0] % COLS, Math.floor(start[0] / COLS)); assert.equal(far.size, start.length, 'every square can be reached');
    for (let i = 0; i < 900 && !B.over; i++) { B.step(.05); assert(B.units.every(u => !u.alive || !B.solid.has(squareKey(u.c, u.r))), 'nobody stands on a wall'); } assert(B.over);
  }
  // behind your own wall: a third off, a quarter on. Theirs shelters nobody of yours
  const hit = (walls, theirs = []) => { const B = R.makeBattle(G, bare(me, W(walls)), [spec('bennu', 2, 3, 7)], bare(foe, W(theirs)), [spec('bennu', 2, 3, 0)], 5); B.units[1].stun = 1e9; let i = 0; while (!B.units[0].dealt && i++ < 200) B.step(.05); return B; };
  assert(!inCover(hit([]), hit([]).units[0])); const open = hit([]).units[0].dealt, shut = hit([[3, 6]]); assert(inCover(shut, shut.units[0]) && !inCover(shut, shut.units[1])); assert(Math.abs(shut.units[0].dealt / open - 1 - L.WALLS.cover.more) < .06); assert(Math.abs(hit([], [[3, 6]]).units[0].dealt / open - 1 + L.WALLS.cover.less) < .06);
  // beaten: the newest comes down, and its stones change hands
  const fight = (A, B) => { G.pending = []; G.fight = {B: R.makeBattle(G, bare(me), A, bare(foe), B, 7), opp: 1, kind: 'pvp'}; for (const p of G.players) p.hp = 60; }, strong = [spec('grootslang', 3, 3, 5), spec('sphinx', 3, 2, 5)], weak = [spec('jackal', 1, 3, 2)];
  me.walls = W([[1, 6], [2, 6]]); foe.walls = W([[4, 6], [5, 6]]); me.stones = foe.stones = 0; G.round = 8; G.quarried = R.stageOf(G); fight(strong, weak); R.finishFight(G); assert.deepEqual(foe.walls.slice(0, 1), W([[4, 6]])); assert(me.stones >= 1 && me.walls.length === 2);
  me.stones = 0; const theirs = foe.walls.length; fight([spec('jackal', 1, 3, 5)], strong.map(u => ({...u, r: 2}))); R.finishFight(G); assert.deepEqual(me.walls, W([[1, 6]])); assert(foe.walls.length > 0 && theirs >= 0);
  for (let seed = 1; seed < 6; seed++) play(land({seed, carry: seed % 2 ? {cid: 'roc', star: 2, scars: 1, by: 'ibnsina'} : undefined}));
}

// The Sealed Door: one creature under the floor for two fights, back a star higher, unless its keeper is beaten first
{
  const dig = extra => R.newGame({layers: S.encounter(11).layers, region: 'africa', quick: true, saga: true, sagaMap: 11, seed: 6, ...extra}), G = dig(), me = R.you(G), foe = G.players[1];
  const unit = (uid, cid, star = 1, more = {}) => ({uid, cid, star, items: [], ...more}), spec = (cid, star, c, r) => ({cid, star, c, r, uid0: c * 10 + r, items: []}), bare = p => ({...p, counsel: [], relics: [], carry: null});
  G.pending = []; me.board = [{...unit(8000, 'sphinx'), c: 2, r: 5}]; me.bench = [unit(8001, 'jackal', 3), unit(8002, 'ammit', 2, {scars: 1}), unit(8003, 'mummy', 1, {items: ['mail']})];
  assert(R.tombReason(G, me, 8001) && R.tombReason(G, me, 8002) && R.tombReason(G, me, 1) && !R.bury(G, 8001) && !me.tomb, 'not three stars, not the champion');
  assert(R.bury(G, 8000)); assert(!me.board.length && me.tomb.left === 2 && me.tomb.u.c === undefined && R.seated(me) === 4 && R.tombReason(G, me, 8003), 'one at a time, and its seat is kept');
  const saved = R.restore(R.snapshot(G)); assert.equal(R.you(saved).tomb.u.cid, 'sphinx'); assert(R.digUp(G) && !me.tomb && me.bench.some(u => u.uid === 8000 && u.star === 1), 'wet plaster comes off');
  // the bench never overflows
  me.bench = Array.from({length: 9}, (_, i) => unit(8100 + i, 'anansi', 2)); me.board = [{...unit(8000, 'sphinx'), c: 2, r: 5}]; assert.match(R.tombReason(G, me, 8000), /bench/); assert(R.bury(G, 8100)); me.gold = 50; me.shop = ['bennu']; assert(!R.buy(G, 0), 'the ninth seat is taken');
  // two fights, not two rounds: a day without a fight doesn't count. Then a star, and its items with it
  const settle = (A, B, round) => { G.round = round; G.pending = []; for (const p of G.players) p.hp = 60; G.fight = {B: R.makeBattle(G, bare(me), A, bare(foe), B, 7), opp: 1, kind: 'pvp'}; const res = R.finishFight(G); G.pending = []; return res; };
  const strong = [spec('grootslang', 3, 3, 5), spec('sphinx', 3, 2, 5)], weak = [spec('jackal', 1, 3, 2)], lie = (p, u) => { p.tomb = {u, left: 2, round: 0}; };
  for (const p of G.players) p.tomb = null; me.board = []; me.bench = []; lie(me, unit(8200, 'mummy', 2, {items: ['mail']}));
  settle(strong, weak, 5); assert.equal(me.tomb.left, 1); const day = R.roundAt(G).kind; if (day === 'carousel') { G.pending = []; R.startFight(G); assert.equal(me.tomb.left, 1, 'the carousel is not a fight'); }
  G.risen = []; settle(strong, weak, 9); assert(!me.tomb); const back = me.bench.find(u => u.uid === 8200); assert.deepEqual([back.star, back.items], [3, ['mail']]); assert.deepEqual(G.risen, [{cid: 'mummy', star: 3}]);
  // beaten: they break in. It comes back as it was, and they have its price; wild creatures take nothing
  me.bench = []; lie(me, unit(8300, 'mummy', 2)); const price = R.lootOf(G, me); assert(price > 0);
  const lost = settle([spec('jackal', 1, 3, 5)], strong.map(u => ({...u, r: 2})), 9); assert.deepEqual(lost.robbery, {cid: 'mummy', gold: price}); assert(!me.tomb && me.bench.find(u => u.uid === 8300).star === 2);
  foe.roster = foe.roster.slice(0, 3); lie(foe, unit(8400, 'sobek', 1)); const theirs = R.lootOf(G, foe), won = settle(strong, weak, 9); assert.deepEqual(won.robbed, {cid: 'sobek', gold: theirs}); assert(foe.roster.some(u => u.uid === 8400 && u.star === 1) || foe.tomb);
  me.bench = []; lie(me, unit(8500, 'mummy')); G.round = 9; G.pending = []; G.fight = {B: R.makeBattle(G, bare(me), [spec('jackal', 1, 3, 5)], null, strong.map(u => ({...u, r: 2})), 7), opp: null, kind: 'pve'}; assert(R.finishFight(G).lost && me.tomb.left === 1, 'the wild don’t rob');
  for (let seed = 1; seed < 6; seed++) { const M = play(dig({seed, carry: seed % 2 ? {cid: 'roc', star: 2, scars: 1, by: 'ibnsina'} : undefined}), g => { assert(g.players.every(p => !p.tomb || p.tomb.u.star < 3 && !p.tomb.u.scars && p.tomb.left > 0 && p.tomb.left <= 2)); }); }
}

// The Horizon: the five encounters again, an act each, an heir who is left everything, and a line that moves
{
  const night = extra => R.newGame({layers: S.encounter(12).layers, region: 'africa', quick: true, saga: true, sagaMap: 12, seed: 6, ...extra}), G = night(), me = R.you(G), heir = G.players.find(p => p.other);
  const unit = (uid, cid, star = 1, more = {}) => ({uid, cid, star, items: [], ...more}), spec = (cid, star, c, r) => ({cid, star, c, r, uid0: c * 10 + r, items: []}), bare = p => ({...p, counsel: [], relics: [], carry: null});
  assert.equal(heir.name, 'The Heir'); assert(G.on.fields && !G.on.mats && !G.on.oasis && !G.on.walls && !G.on.tomb && !G.on.line);
  // an act a stage; nothing that arrives ever leaves
  const act = n => { G.round = n === 1 ? 1 : 4 + (n - 2) * 5; G.pending = []; R.startRound(G); G.pending = []; }, keys = ['fields', 'mats', 'oasis', 'walls', 'tomb'];
  me.fields = [{c: 3, r: 4}, {c: 1, r: 5}]; me.board = [{...unit(9000, 'sphinx'), c: 3, r: 4}, {...unit(9001, 'jackal'), c: 0, r: 7}];
  for (let n = 2; n <= 5; n++) { act(n); assert.equal(G.act, n); assert(keys.every((k, i) => !!G.on[k] === i < n), 'act ' + n); }
  assert(me.board.every(u => !R.solidAt(G, me, u.c, u.r)) && !me.fields.some(f => f.c === 3 && f.r === 4), 'the pool took a field and its creature stepped aside'); assert(G.on.line && R.lineOf(G) === 0);
  // the heir: what you sell, and the double of whoever you bury once the door is shut
  for (const p of G.players) p.tomb = null; heir.roster = []; me.bench = [unit(9010, 'ammit', 2), unit(9011, 'mummy', 2)]; assert(R.sell(G, 9010)); assert.deepEqual(heir.roster.map(u => [u.cid, u.star]), [['ammit', 2]]);
  assert(R.bury(G, 9011)); assert.equal(me.tomb.left, L.HORIZON.fights); G.round = 20; G.pending = []; R.startFight(G); assert(heir.roster.some(u => u.cid === 'mummy' && u.star === 2) && me.tomb.double); G.fight = null; me.tomb = null;
  // the line: a win puts your front row on their ground, a loss puts theirs on yours, and never by more than a row
  const settle = (A, B) => { G.pending = []; G.round = 20; for (const p of G.players) { p.hp = 60; p.tomb = null; } G.fight = {B: R.makeBattle(G, bare(me), A, bare(heir), B, 7), opp: heir.id, kind: 'pvp'}; const res = R.finishFight(G); G.pending = []; return res; };
  const strong = [spec('grootslang', 3, 2, 5), spec('sphinx', 3, 1, 5)], weak = [spec('jackal', 1, 2, 2)], beaten = [spec('jackal', 1, 2, 5)], victor = strong.map(u => ({...u, r: 2}));
  me.board = [{...unit(9020, 'sphinx'), c: 2, r: 4}]; me.walls = []; assert(R.placementAt(G, 9020, 2, 3).reason);
  assert.equal(settle(strong, weak).line, 1); assert.equal(R.frontRow(G), 3); assert(!R.placementAt(G, 9020, 2, 3).reason && R.placementAt(G, 9020, 3, 3).reason, 'their ground, but not their water'); assert.equal(settle(strong, weak).line, 0, 'a row is all');
  const ahead = R.makeBattle(G, bare(me), [spec('sphinx', 1, 2, 3)], bare(heir), weak, 7).units.find(u => u.side === 'A'), level = R.makeBattle(G, bare(me), [spec('sphinx', 1, 2, 4)], bare(heir), weak, 7).units.find(u => u.side === 'A'); assert(Math.abs(ahead.dmgMul / level.dmgMul - 1 - L.HORIZON.held) < 1e-9, 'won ground hits harder');
  assert(R.place(G, 9020, 2, 3)); assert.equal(settle(beaten, victor).line, -1); assert(me.board[0].r >= 4); me.walls = [{c: 0, r: 4}, {c: 6, r: 6}]; me.stones = 0; assert.equal(settle(beaten, victor).line, -1); assert.equal(R.frontRow(G), 5);
  assert(me.board[0].r >= 5 && !me.walls.length && me.stones === 1, 'nobody is left behind, the newest wall is pulled down and the one on lost ground comes back as a stone'); assert.match(R.placementAt(G, 9020, 2, 4).reason, /They hold/); me.stones = 1; assert.match(R.wallReason(G, me, 5, 4), /They hold/);
  assert.equal(R.lineOf(R.restore(R.snapshot(G))), -1, 'kept in a snapshot');
  // whole matches: everyone stands where they may, the heir is the last to fall, and the same seed is the same night
  for (let seed = 1; seed < 6; seed++) {
    const setup = {seed, carry: seed % 2 ? {cid: 'roc', star: 2, scars: 1, by: 'ibnsina'} : undefined};
    const M = play(night(setup), g => { assert(g.players.find(p => p.other).out ? g.over || R.rivals(g).length === 0 : true, 'the heir outlasts the rest'); assert(R.you(g).board.every(u => u.r >= R.frontRow(g))); assert(Math.abs(R.lineOf(g)) <= 1); });
    assert(M.over && M.players.some(p => p.name === 'The Heir'));
  }
}

// storage that refuses: the win is reported as not kept
localStorage.setItem = () => { throw new Error('full'); };
assert.equal(S.win(1), false);

// every built encounter is a mode the match page knows, and every encounter has a lamp
const view = readFileSync(new URL('../bestiary/modes/js/agora/view.js', import.meta.url), 'utf8'), map = readFileSync(new URL('../bestiary/modes/saga.html', import.meta.url), 'utf8');
for (const e of S.ENCOUNTERS) {
  assert(e.name && e.num && S.SAGA_REGIONS.some(r => r.id === S.regionOf(e)));
  if (S.regionOf(e) === 'mideast') assert(map.includes(`data-n="${e.n}"`)); // the other regions' lamps are drawn by the page from this list
  if (!e.mode) { assert(!S.playable(e.n, [e.n - 1]), 'an encounter that is not built never opens'); continue; }
  assert(e.n === 1 ? view.includes("qm === 'saga'") : /^saga([2-9]|1[0-2])$/.test(e.mode)); assert(e.layers.every(k => L.LAYER[k]) && e.line);
}
assert(view.includes('/^(saga([2-9]|1[0-2])|boss-\\w+)$/'));
assert.deepEqual(S.SAGA_REGIONS.map(r => S.inRegion(r.id).length), [6, 6]);
console.log('saga progress ok');
