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
assert(S.unlocked(3) && S.playable(3), 'winning II opens III');
assert.equal(S.current().n, 3);
assert(S.win(3));
assert(S.unlocked(4) && S.playable(4), 'winning III opens IV');
assert.equal(S.current().n, 4);
assert(S.win(4));
assert(S.unlocked(5) && S.playable(5), 'winning IV opens V');
assert.equal(S.current().n, 5);
assert(S.win(5));
assert.equal(S.current(), null, 'winning V finishes the Middle East act');
const again = await import('../bestiary/modes/js/saga-progress.js?reload');
assert.deepEqual(again.wins(), [1, 2, 3, 4, 5], 'progress is there on the next visit');
S.reset(); assert.deepEqual(S.wins(), []);
// traded champions are saved quietly and survive wins; corruption travels on
S.win(3, {cid: 'peri', star: 2, scars: 2, by: 'ibnsina', corrupt: true});
S.recordTrade({cid: 'girtablilu', star: 2, scars: 1, at: 3});
assert.equal(S.arriving(4).corrupt, true, 'corruption travels to the next encounter');
assert.equal(S.traded().length, 1); assert.equal(S.traded()[0].cid, 'girtablilu');
S.win(3, {cid: 'peri', star: 2, scars: 2, by: 'ibnsina', corrupt: true});
assert.equal(S.traded().length, 1, 'winning preserves the hidden traded list');
S.reset(); assert.deepEqual(S.traded(), []);
for (const bad of ['', '{', 'null', '[]', '{"won":3}', '{"won":["x",9,null]}']) { store.set(S.KEY, bad); assert.deepEqual(S.wins(), [], bad); assert(S.playable(1)); }
// who travels on: kept per encounter, changeable, and safe against an older or damaged save
S.reset(); S.win(1); assert.equal(S.arriving(2), null, 'a win with nobody chosen brings nobody, without a penalty');
S.win(1, {cid: 'peri', scars: 1}); assert.deepEqual(S.arriving(2), {cid: 'peri', star: 1, scars: 1, by: 'ibnsina'}, 'a save from before stars were kept'); assert.equal(S.arriving(1), null);
S.win(2, {cid: 'peri', star: 3, scars: 2, by: 'alfarabi'}); S.win(1, {alone: true});
assert.deepEqual(S.arriving(2), {alone: true}); assert.deepEqual(S.arriving(3), {cid: 'peri', star: 3, scars: 2, by: 'alfarabi'}, 'replaying I leaves II alone');
store.set(S.KEY, '{"won":[1],"from":{"1":{"cid":7}}}'); assert.equal(S.arriving(2), null);
// a traded champion keeps no scars, its finished item and the strength taken from the old champion
S.reset();
S.win(3, {cid: 'lamassu', star: 1, scars: 0, by: 'ibnsina', item: 'sword+bow', legacy: {hp: 640, atk: 72}});
assert.deepEqual(S.arriving(4), {cid: 'lamassu', star: 1, scars: 0, by: 'ibnsina', item: 'sword+bow', legacy: {hp: 640, atk: 72}}, 'a trade with no scars still arrives, with its item and kept strength');
S.win(4, {cid: 'humbaba', star: 4, scars: 5, by: 'alghazali'});
assert.equal(S.arriving(5).scars, 4, 'scars stop at the scar cap');
S.recordChoice(3, 'keep');
S.recordChoice(3, 'keep');
assert.equal(S.choices()[3], 'keep', 'the vault choice is saved once');
S.win(4, {cid: 'humbaba', star: 4, scars: 4, by: 'alghazali'});
assert.equal(S.choices()[3], 'keep', 'a later win keeps the vault choice');
S.recordTrade({cid: 'peri', star: 2, scars: 1, at: 3});
S.recordTrade({cid: 'peri', star: 2, scars: 1, at: 3});
assert.equal(S.traded().length, 1, 'the same vault trade is recorded once');
S.win(3, {cid: 'peri', star: 2, scars: 2, by: 'ibnsina', corrupt: true});
assert.equal(S.arriving(4).corrupt, true, 'corruption still travels');
assert.equal(S.arriving(4).item, undefined, 'a kept champion does not invent an item');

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
{ // a traded champion keeps zero scars, the finished item and the legacy share
  const G = two({carry: {cid: 'lamassu', star: 1, scars: 0, by: 'ibnsina', now: true, item: 'sword+bow', legacy: {hp: 640, atk: 72}}}), me = R.you(G);
  assert.equal(me.carry.scars, 0, 'zero scars stay zero');
  const capped = two({carry: {cid: 'humbaba', star: 3, scars: 5, by: 'alghazali', now: true}});
  assert.equal(R.you(capped).carry.scars, 4, 'a carried champion cannot arrive above the scar cap');
  const u = carried(me)[0];
  assert.equal(u.cid, 'lamassu'); assert.equal(u.scars, 0); assert.deepEqual(u.items, ['sword+bow']); assert.deepEqual(u.legacy, {hp: 640, atk: 72});
  const hunter = G.players.find(p => p.carry?.nemesis);
  assert(hunter && L.NEMESES[L.threatOf(byId.lamassu)].includes(hunter.carry.cid), 'the nemesis answers the champion that arrived');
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

// Saga III (Mythic): relics only at stage 2/4/6 carousels, Tablet guaranteed at stage 2, Mesopotamian-only bond, midpoint trade
{
  const three = extra => R.newGame({layers: ['mythic'], region: 'mideast', quick: true, saga: true, sagaMap: 3, seed: 11, carry: {cid: 'peri', star: 2, scars: 1, by: 'ibnsina', now: true}, ...extra});
  {
    const eased = R.newGame({layers: ['mythic'], region: 'mideast', quick: true, saga: true, sagaMap: 3, seed: 11, carry: {cid: 'peri', star: 2, scars: 2, by: 'ibnsina'}});
    assert.equal(L.SAGA_FOES[3].kit, 0, 'part 3 rivals do not open with an item component');
    assert.equal(L.SAGA_FOES[3].rivalEase, 1, 'part 3 rivals carry one fewer scar');
    assert.equal(L.SAGA_FOES[3].nemeses, 1, 'part 3 still sends a nemesis');
    assert(eased.players.slice(1).every(p => p.carry.star === 2 && p.carry.scars === 1), 'part 3 rivals keep the champion stars and lose one scar');
    assert.equal(eased.players.filter(p => p.carry?.nemesis).length, 1);
    assert(eased.players.slice(1).every(p => p.tray.length === 0), 'part 3 rivals start with an empty tray');
    assert.equal(R.you(eased).tray.length, 1, 'the player still opens with an item component');
    const shrine = R.newGame({layers: ['divine'], region: 'mideast', quick: true, saga: true, sagaMap: 2, seed: 11, carry: {cid: 'peri', star: 2, scars: 2, by: 'ibnsina'}});
    assert(shrine.players.slice(1).every(p => p.carry.star === 2 && p.carry.scars === 2), 'part 2 rivals still match the champion scars');
  }
  const G = three(), me = R.you(G);
  // Advance to stage 2 carousel (2-4)
  while (R.label(G) !== '2-4' && !G.over) { G.pending = []; R.startFight(G); R.finishFight(G); }
  assert.equal(G.pending.length, 1, '2-4 in Saga III offers relics only, no creature carousel');
  assert.equal(G.pending[0].kind, 'relic');
  assert(G.pending[0].options.includes('tablet'), 'Tablet of Destinies is always offered at stage 2');
  assert(G.players.slice(1).filter(p => p.hp > 0).every(p => p.relics.length >= 1), 'every alive rival takes a relic by the same rule');
  // Put only a Persian unit (peri) on board and pick Tablet: it must stay in hand, not bond
  me.board = [{uid: 901, cid: 'peri', star: 2, items: [], c: 3, r: 7, scars: 1, carried: true}];
  me.bench = [{uid: 902, cid: 'girtablilu', star: 1, items: [], c: undefined, r: undefined}];
  R.answer(G, 'tablet');
  const tab = me.relics.find(r => r.id === 'tablet');
  assert.equal(tab.uid, null, 'Tablet stays in hand when no Mesopotamian creature is on the floor');
  assert(R.relicReason(G, 'tablet', me.board[0]), 'trying a non-Mesopotamian explains why');
  assert.equal(R.equipRelic(G, 'tablet', 901), false, 'Tablet refuses a Persian creature');
  assert.equal(tab.uid, null, 'Tablet remains in hand after refusal');
  assert.equal(R.equipRelic(G, 'tablet', 902), true, 'Tablet bonds to a Mesopotamian creature');
  assert.equal(tab.uid, 902);
  // Advance to stage 4 opening (4-1): midpoint trade appears once
  for (const choice of ['keep', 'trade', 'corrupt']) {
    const M = three({seed: 19}), p0 = R.you(M);
    while (R.stageOf(M) < 4 && !M.over) {
      while (M.pending.length) { const q = M.pending[0]; R.answer(M, q.kind === 'carousel' ? 0 : q.options[0]); }
      p0.hp = Math.max(p0.hp, 40);
      if (R.startFight(M)) R.finishFight(M);
    }
    const mid = M.pending.find(q => q.kind === 'midpoint');
    assert(mid, `midpoint trade appears at stage 4 (${choice})`);
    const pv = R.midpointPreview(mid.subject, mid.replacement, {item: mid.item, stage: R.stageOf(M)});
    assert(pv.keep.hp < pv.now.hp && pv.keep.atk > pv.now.atk, 'keep wounded preview shows exact scar delta');
    assert(pv.corrupt.hp < pv.now.hp && pv.corrupt.atk > pv.now.atk, 'corrupt preview shows exact corruption delta');
    assert.equal(pv.trade.star, 1, 'trade replacement starts at 1 star');
    assert(mid.item && mid.item.includes('+'), 'the trade offers one finished item');
    assert.equal(pv.trade.item, mid.item, 'the preview shows the finished item');
    assert(pv.trade.at2.hp > pv.trade.hp && pv.trade.at2.atk > pv.trade.atk, 'the preview shows health and attack at two stars');
    assert(byId[mid.replacement].cost > byId[mid.subject.cid].cost, 'trade replacement is the rarer champion');
    while (M.pending[0].kind !== 'midpoint') R.answer(M, M.pending[0].options[0]);
    R.answer(M, choice);
    const cu = carried(p0)[0];
    if (choice === 'keep') assert.equal(cu.scars, 2);
    if (choice === 'trade') {
      assert.equal(cu.cid, mid.replacement); assert.equal(cu.star, 1); assert.equal(R.upkeepOf(M), 0);
      assert.deepEqual(cu.items, [mid.item], 'the new champion keeps the finished item');
      assert(cu.legacy && cu.legacy.hp === pv.now.hp && cu.legacy.atk === pv.now.atk, 'the new champion keeps a share of the old strength');
      assert(L.legacyShare(5) > L.legacyShare(4), 'that share grows each stage');
      assert.equal(M.traded.length, 1); assert.equal(M.traded[0].cid, 'peri');
      p0.board = [Object.assign(cu, {c: 3, r: 7})];
      const F = R.startFight(M), bu = F.B.units.find(u => u.side === 'A' && u.src === cu.uid);
      assert(bu.maxhp > pv.trade.hp && bu.atk > pv.trade.atk, 'the kept share and the item raise the traded champion in combat');
    }
    if (choice === 'corrupt') {
      assert.equal(cu.corrupt, true);
      p0.board = [Object.assign(cu, {c: 3, r: 7})];
      const F = R.startFight(M), bu = F.B.units.find(u => u.side === 'A' && u.src === cu.uid);
      assert(bu.corrupt && bu.maxhp < pv.now.hp && bu.dmgMul > 1.2, 'corruption applies in combat');
    }
  }
}

// Saga IV (Political): Hammurabi seated with 2 votes, 9 laws, no carousel, senate every stage, vote prices, Set in Stone
{
  assert.equal(L.SAGA_LAWS.length, 9, 'nine Hammurabi laws');
  assert.equal(new Set(L.SAGA_LAWS.map(l => l.id)).size, 9);
  assert.deepEqual(L.SAGA_VOTE_PRICES, [1, 1, 2, 4]);
  const four = extra => R.newGame({layers: ['political'], region: 'mideast', quick: true, saga: true, sagaMap: 4, seed: 13, carry: {cid: 'lamassu', star: 2, scars: 1, by: 'ibnsina', now: true}, ...extra});
  const G = four(), me = R.you(G);
  assert(G.players.every(p => p.statesman === 'hammurabi'), 'Hammurabi seated at tier 1 for all players');
  assert.equal(L.STATESMAN_BY.hammurabi.tier, 1);
  assert.equal(L.STATESMAN_BY.hammurabi.votes, 2);
  assert.equal(me.gold, 7, 'Saga IV starts with 2 extra gold');
  assert.equal(R.extraVoteCost(G, 0), 1);
  assert.equal(R.extraVoteCost(G, 1), 1);
  assert.equal(R.extraVoteCost(G, 2), 2);
  assert.equal(R.extraVoteCost(G, 3), 4);
  assert.equal(R.extraVotesTotal(G, 4), 8);
  assert.match(R.lawTeamLine(G, {id: 'builder_code'}), /Guardian|Guardians|slow/);
  // Advance through stages 1, 2, 3: senate must sit every stage and never a carousel
  const senateStages = [];
  let stoneUsedStage = null, stoneLawId = null, stoneSeenNextStage = false;
  for (let n = 0; n < 24 && !G.over; n++) {
    for (const q of G.pending) assert.notEqual(q.kind, 'carousel', 'no carousel in Saga IV');
    if (G.pending[0]?.kind === 'senate') {
      const st = R.stageOf(G);
      senateStages.push(st);
      const opts = G.pending[0].options;
      assert.equal(opts.length, 3, 'three law cards offered');
      assert(opts.every(o => L.SAGA_LAWS.some(l => l.id === o.id)), 'all offered laws are from SAGA_LAWS');
      if (stoneUsedStage != null && st === stoneUsedStage + 1) {
        assert.equal(G.stoneLaw?.id, stoneLawId, 'Set in Stone law carries into the next stage');
        stoneSeenNextStage = true;
      }
      me.gold = Math.max(me.gold, 25);
      const useStone = stoneUsedStage == null && R.moveReady(G);
      const before = me.gold;
      R.answer(G, {law: 0, buy: 2, move: useStone}); // 1 + 1 gold, each bought vote counts double
      const passed = G.lastSenate && G.lastSenate.winner === 0;
      assert.equal(before - me.gold, passed ? 0 : 2, passed ? 'backing the winning law pays 2 gold, and the 2 gold spent on votes is not returned' : 'buying 2 extra votes costs 1 + 1 gold');
      assert(G.lastSenate && G.lastSenate.tally.length === 3 && G.lastSenate.breakdown.length === 3, 'senate records tally and voter breakdown');
      assert(G.lastSenate.breakdown[0].some(b => b.id === 0 && b.votes === 7 && b.bought === 2), 'two bought votes count as four');
      assert(G.lastSenate.total >= 7 + 3, 'rivals also cast votes');
      if (useStone && G.lastSenate.winner === 0) { stoneUsedStage = st; stoneLawId = opts[0].id; assert.equal(G.law.stages, 2); }
    }
    me.hp = Math.max(me.hp, 40);
    if (R.startFight(G)) R.finishFight(G);
  }
  assert(senateStages.includes(1) && senateStages.includes(2) && senateStages.includes(3), `senate sits every stage (saw ${senateStages.join(',')})`);
  assert(stoneSeenNextStage, 'Set in Stone keeps the passed law active for one more stage');
  // Law effect checks
  const Ltest = four({seed: 17}), p0 = R.you(Ltest);
  Ltest.law = {id: 'sumptuary_seal', stages: 1};
  assert.equal(R.priceOf(Ltest, 'pazuzu'), 5, 'Royal Tariff raises cost-4 to 5');
  assert.equal(R.priceOf(Ltest, 'lamassu'), 1, 'Royal Tariff lowers cost-2 to 1');
  Ltest.law = {id: 'open_market', stages: 1};
  assert.equal(R.rollCost(Ltest, p0), 1, 'Open Gate lowers roll cost to 1');
  assert.equal(R.xpCost(Ltest), 5, 'Open Gate raises XP cost to 5');
  Ltest.law = {id: 'marsh_peace', stages: 1};
  assert.equal(R.rollCost(Ltest, p0), 3, 'King’s Truce raises roll cost by 1');
  Ltest.law = {id: 'debt_relief', stages: 1}; p0.gold = 35;
  const incDebt = R.incomeOf(Ltest, p0, false);
  assert(!incDebt.some(([k]) => k === 'Interest') && incDebt.some(([k, v]) => k === 'Debt Jubilee' && v === 2), 'Debt Jubilee grants +2g and removes interest');
  Ltest.law = {id: 'silver_levy', stages: 1}; p0.hp = 20; Ltest.players[1].hp = 60; Ltest.players[2].hp = 45; Ltest.players[3].hp = 45;
  assert(R.incomeOf(Ltest, p0, false).some(([k, v]) => k === 'Silver Tithe' && v === 3), 'Silver Tithe pays +3g to lowest health');
  assert(R.incomeOf(Ltest, Ltest.players[1], false).some(([k, v]) => k === 'Silver Tithe' && v === -2), 'Silver Tithe taxes leader 2g');
  // Combat laws: lex_talionis, builder_code, river_ordeal
  const army = [{cid: 'lamassu', star: 1, c: 3, r: 7, items: []}];
  const probe = lawId => { Ltest.law = lawId ? {id: lawId, stages: 1} : null; const B = R.makeBattle(Ltest, p0, army, null, [{cid: 'girtablilu', star: 1, c: 3, r: 0, items: []}], 5); return B.units.find(u => u.side === 'A'); };
  const base = probe(null), eye = probe('lex_talionis'), bld = probe('builder_code'), ord = probe('river_ordeal');
  assert(eye.dmgMul > base.dmgMul * 1.1, 'Eye for an Eye boosts damage');
  assert(bld.arm >= base.arm + 25 && bld.asMul < base.asMul, 'Builder’s Debt adds guardian armour and slows attacks');
  assert(ord.manaMul > base.manaMul * 1.2 && ord.maxhp < base.maxhp, 'Ordeal by Water fills mana faster and lowers health');
}

// Saga V (Monumental): no carousel, Ishtar Gate only, 2+ Mesopotamian creatures required, first finisher keeps power
{
  const five = extra => R.newGame({layers: ['monumental'], region: 'mideast', quick: true, saga: true, sagaMap: 5, seed: 23, carry: {cid: 'girtablilu', star: 2, scars: 1, by: 'ibnsina', now: true}, ...extra});
  const G = five(), me = R.you(G);
  assert.deepEqual(R.regionWonders(G).map(w => w.id), ['ishtargate'], 'Saga V builds the Ishtar Gate only');
  assert.equal(R.wonderCost(G, 'ishtargate'), 10, 'the Ishtar Gate costs 10 gold');
  assert.equal(L.SAGA_GATE.halfGold, 2, 'the first keeper to halfway takes 2 gold');
  assert.equal(L.SAGA_GATE.arm, 12);
  assert.equal(L.SAGA_GATE.hp, 1.04);
  me.gold = 40;
  me.board = [{uid: 910, cid: 'girtablilu', star: 2, items: [], c: 3, r: 7, carried: true}, {uid: 911, cid: 'peri', star: 1, items: [], c: 2, r: 7}];
  assert.equal(R.mesoCount(G, me), 1);
  assert(R.gateReason(G, me), 'cannot put gold in with only 1 Mesopotamian creature');
  assert.equal(R.layStone(G, 'ishtargate', 5), false, 'layStone refuses with < 2 Mesopotamians');
  me.board.push({uid: 912, cid: 'lamassu', star: 1, items: [], c: 4, r: 7});
  assert.equal(R.mesoCount(G, me), 2);
  assert.equal(R.gateReason(G, me), null, '2 Mesopotamians unlocks building');
  // Rival also puts in gold to test refund when player finishes
  G.wonders.ishtargate.prog[1] = 8;
  const rivalGoldBefore = G.players[1].gold;
  const before = me.gold;
  assert.equal(R.layStone(G, 'ishtargate', 5), true);
  assert.equal(G.wonders.ishtargate.prog[0], 5);
  assert.equal(G.wonders.ishtargate.halfBy, 0, 'the first keeper to halfway claims the mark');
  assert.equal(before - me.gold, 3, 'halfway pays 2 gold after laying 5');
  // Finish the Gate
  const rem = R.wonderCost(G, 'ishtargate') - 5;
  assert.equal(R.layStone(G, 'ishtargate', rem + 10), true, 'excess gold is capped to exact remaining cost');
  assert.equal(G.wonders.ishtargate.by, 0, 'first finisher claims the Gate');
  assert.equal(G.wonders.ishtargate.prog[0], R.wonderCost(G, 'ishtargate'));
  assert.equal(before - me.gold, R.wonderCost(G, 'ishtargate') - L.SAGA_GATE.halfGold, 'halfway gold is kept, and finishing does not overcharge');
  assert.equal(G.players[1].gold, rivalGoldBefore + 4, 'other builders receive half their gold back');
  assert.equal(R.layStone(G, 'ishtargate', 2), false, 'cannot keep putting gold in once finished');
  // Gate power applies in combat
  const specs = [{cid: 'peri', star: 1, c: 3, r: 7, items: []}];
  const Bwith = R.makeBattle(G, me, specs, null, [{cid: 'girtablilu', star: 1, c: 3, r: 0, items: []}], 5);
  const Gno = five({seed: 23});
  const Bwithout = R.makeBattle(Gno, R.you(Gno), specs, null, [{cid: 'girtablilu', star: 1, c: 3, r: 0, items: []}], 5);
  const u1 = Bwith.units.find(u => u.side === 'A'), u0 = Bwithout.units.find(u => u.side === 'A');
  assert(u1.arm >= u0.arm + L.SAGA_GATE.arm && u1.maxhp > u0.maxhp, 'Ishtar Gate grants armour and health to the finisher');
  // No carousel in Saga V (2-4 is a PvP round, not carousel)
  const C = five({seed: 29});
  for (let n = 0; n < 20 && !C.over; n++) {
    assert.notEqual(R.roundKind(C), 'carousel', 'no carousel in Saga V');
    for (const q of C.pending) assert.notEqual(q.kind, 'carousel');
    R.autoTurn(C); R.you(C).hp = Math.max(R.you(C).hp, 40);
    if (R.startFight(C)) R.finishFight(C);
  }
  const RIV = five({seed: 31});
  for (const p of RIV.players.slice(1)) {
    p.gold = 40; p.roster = [{uid: 800 + p.id * 2, cid: 'girtablilu', star: 1, items: []}, {uid: 801 + p.id * 2, cid: 'lamassu', star: 1, items: []}];
    p.lvl = 4;
  }
  R.autoTurn(RIV);
  if (R.startFight(RIV)) R.finishFight(RIV);
  assert(RIV.players.slice(1).some(p => (RIV.wonders.ishtargate.prog[p.id] || 0) >= 2), 'rivals put gold into the gate steadily');
  if (RIV.wonders.ishtargate.by == null) assert(RIV.players.every(p => p.seekGate), 'keepers still seek the gate while it is unfinished');
  const SEEK = five({seed: 37});
  for (const p of SEEK.players.slice(1)) {
    p.roster = [{uid: 820 + p.id * 2, cid: 'girtablilu', star: 1, items: []}, {uid: 821 + p.id * 2, cid: 'lamassu', star: 1, items: []}, {uid: 860 + p.id, cid: 'peri', star: 2, items: []}];
    p.lvl = 2;
  }
  assert(SEEK.players.slice(1).every(p => R.mesoCount(SEEK, p) >= 2), 'rivals field two Mesopotamians while the gate is open');
  SEEK.wonders.ishtargate.by = 0;
  for (const p of SEEK.players) p.seekGate = false;
  assert(SEEK.players.slice(1).some(p => R.mesoCount(SEEK, p) < 2), 'after the gate is finished, rivals return to their strongest army');
}

// A rival's carousel pick must not depend on how often a sort compares two creatures.
// Node and the browser ask a different number of times, and a roll inside the sort used to change the next shop.
{
  const playToShop = () => {
    const G = R.newGame({layers: ['divine'], region: 'mideast', quick: true, saga: true, sagaMap: 2, seed: 140, carry: {cid: 'djinn', star: 2, scars: 1, by: 'alghazali'}});
    for (let i = 0; i < 12 && R.roundKind(G) !== 'carousel'; i++) { R.autoTurn(G); if (R.startFight(G)) R.finishFight(G); }
    assert.equal(R.roundKind(G), 'carousel', 'the second stage opens on a carousel');
    R.answer(G, 0);
    return {shop: R.you(G).shop.join(','), state: G.R.state(), bench: R.you(G).bench.map(u => u.cid).join(',')};
  };
  const plain = playToShop();
  const real = Array.prototype.sort;
  Array.prototype.sort = function (cmp) {
    if (typeof cmp !== 'function') return real.call(this);
    return real.call(this, (a, b) => { cmp(a, b); return cmp(a, b); });
  };
  let twice;
  try { twice = playToShop(); } finally { Array.prototype.sort = real; }
  assert.deepEqual(twice, plain, 'asking a sort twice leaves the carousel and the next shop unchanged');
}

// storage that refuses: the win is reported as not kept
localStorage.setItem = () => { throw new Error('full'); };
assert.equal(S.win(1), false);

// every built encounter is a mode the match page knows, and every encounter has a lamp
const view = readFileSync(new URL('../bestiary/modes/js/agora/view.js', import.meta.url), 'utf8'), map = readFileSync(new URL('../bestiary/modes/saga.html', import.meta.url), 'utf8');
for (const e of S.ENCOUNTERS) { assert(map.includes(`data-n="${e.n}"`)); if (e.mode) assert(view.includes(`qm === '${e.mode}'`)); }
assert(view.includes('agora-saga-match'), 'a Saga match saves in its own slot');
assert(view.includes('L.SCAR_MAX'), 'a champion leaving a match cannot gain more scars than the cap');
assert(view.includes('u.legacy || k?.legacy'), 'only a vault trade sends kept strength on');
assert(view.includes('recordChoice'), 'the vault choice is saved for the ending');
assert(view.includes('G.setup.trial'), 'a trial match is not saved');
assert(view.includes('left'), 'the gate bars show gold left to go');
assert(view.includes('lawTeamLine'), 'the senate shows what a law would do for your team');
assert(view.includes('buy * 2'), 'Saga IV bought votes count double on the senate button');
assert(view.includes('each counting double'), 'the senate says each bought vote counts double');
assert(view.includes('At two stars'), 'the trade shows health and attack at two stars');
assert.equal(L.SAGA_STORY[4].hints.senate, 'Back one law. Bought votes cost gold and count double.');
assert.equal(L.SAGA_STORY[5].hints.gate, 'Put gold in while two Mesopotamians stand on your floor.');
assert.equal(L.SAGA_STORY[3].hints.relic, 'Pick one relic. It stays with a creature for the match.');
assert.equal(L.SAGA_STORY[3].hints.midpoint, 'Choose once: keep your champion, trade it, or let the water corrupt it.');
assert(!/stronger/.test(L.SAGA_STORY[3].hints.midpoint), 'the vault hint does not call the trade stronger');
assert(view.includes('campaignFinale'), 'winning part 5 shows the champion, stars, scars and vault choice');
assert(view.includes('Backing the winning law pays 2 gold.'), 'the senate shows the gold paid for the winning law');
assert(!view.includes('toast(L.SAGA_STORY[5].hints.gate'), 'the gate rule is not toasted again after the story');
assert(view.includes('Draw the shrine behind that choice'), 'part 2 draws the shrine while the blessing is still open');
const sagaPlay = readFileSync(new URL('../tools/playtest-saga.mjs', import.meta.url), 'utf8');
assert(sagaPlay.includes('buildBalanced();\n    shop();'), 'balanced play sets gate gold aside before shopping');
console.log('saga progress ok');
