// node tools/test-bestiary.mjs — checks the Bestiary's data and that fights run, finish and repeat exactly.
import {CREATURES, KINDS, REALMS, ROLES, TRAITS, MODES, poolOf, shopPoolOf, MODELLED, dragonsOf, byId, realmsOf, placesOf} from '../bestiary/js/data.js';
import {makeEggs, questsAfter, dragonSlot} from '../bestiary/js/dragons.js';
import {COMPONENTS, COMP_IDS, ITEMS, itemKey, itemFx, itemStats, itemTxt, giveItem, isComp} from '../bestiary/js/items.js';
import {createBattle} from '../bestiary/js/sim.js';
import {runBattle, statsOf, traitCounts, tierOf, COLS, ROWS, HALF} from '../bestiary/js/sim.js';
import {makePool, left, take, give, draw as drawCard, STAR_COPIES} from '../bestiary/js/pool.js';
import {roundOf, damageFor, makeLobby, alive, pairings, rivalFight, ghostFight, knockOut, rivalsEndRound, carouselOffer, carouselOrder, rivalPick, wildArmy, boardOf, placeArmy, flip, START_HP} from '../bestiary/js/lobby.js';
await import('./test-synergies.mjs');
await import('./test-hoard-fire.mjs');
await import('./test-halls.mjs');
if(process.env.GITHUB_EVENT_NAME==='pull_request' && process.env.RUNNER_OS==='Linux')
  await import('./test-phone.mjs');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const ids = new Set();
for (const c of CREATURES) {
  ok(!ids.has(c.id), 'duplicate id ' + c.id); ids.add(c.id);
  ok(REALMS[c.realm], c.id + ' realm'); ok(c.kinds.length === 1 && KINDS[c.kinds[0]], c.id + ' one kind'); ok(ROLES[c.role], c.id + ' role');
  ok(c.dragon ? c.cost >= 6 && c.cost <= 10 && c.quest && c.quest.txt && c.dragonkin : c.cost >= 1 && c.cost <= 5, c.id + ' cost'); ok(c.ab && c.ab.type && c.ab.txt, c.id + ' power');
  ok(c.myth && c.meshy && c.vellum && c.look, c.id + ' text');
}
for (const m of MODES.filter(m => m.ready)) ok(poolOf(m.id).length >= 15, m.id + ' pool size');
// every creature, at every star, fights a mirror: the fight must end and repeat exactly with the same seed
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
let n = 0;
for (const m of MODES.filter(m => m.ready)) {
  const pool = poolOf(m.id), R = rnd(7);
  for (let i = 0; i < 60; i++) {
    const army = side => Array.from({length: 5 + (i % 4)}, (_, k) => ({cid: pool[Math.floor(R() * pool.length)].id, star: 1 + (k % 3 === 0 && i % 2 ? 1 : 0), c: k % 7, r: side === 'A' ? 4 + Math.floor(k / 7) + (k % 2) : 3 - (k % 2)}));
    const a = army('A'), b = army('B');
    const x = runBattle(a, b, i + 1), y = runBattle(a, b, i + 1);
    ok(x.over && ['A', 'B', 'draw'].includes(x.winner), 'fight ends');
    ok(x.winner === y.winner && x.t === y.t, 'same seed, same fight ' + i);
    ok(x.units.every(u => Number.isFinite(u.hp)), 'finite health');
    n++;
  }
}
for (const c of CREATURES) for (const s of [1, 2, 3]) { const st = statsOf(c.id, s); ok(st.hp > 0 && st.atk > 0, c.id + ' stats'); const B = runBattle([{cid: c.id, star: s, c: 3, r: 4}, {cid: c.id, star: s, c: 2, r: 5}], [{cid: 'cyclops', star: 1, c: 3, r: 1}, {cid: 'anansi', star: 1, c: 1, r: 0}], 3); ok(B.over, c.id + ' solo fight'); n++; }
// the set: 97 creatures and 13 dragons, costs spread like TFT's, and the shared pool hands out copies, runs dry and refills on a sale
ok(CREATURES.length === 110, 'the set has 110 creatures (' + CREATURES.length + ')');
const byCost = [1, 2, 3, 4, 5].map(k => CREATURES.filter(c => c.cost === k).length);
ok(byCost.join() === '23,22,25,16,11', 'cost spread ' + byCost.join('/'));
// 30 synergies: 13 homelands, 6 kinds, 10 roles and Dragonkin, and one dragon for every homeland
ok(Object.keys(TRAITS).length === 30 && Object.keys(REALMS).length === 13 && Object.keys(ROLES).length === 10, '30 synergies (' + Object.keys(TRAITS).length + ')');
for (const k of Object.keys(REALMS)) ok(CREATURES.filter(c => c.dragon && c.realm === k).length === 1, k + ' has one dragon');
for (const d of CREATURES.filter(c => c.dragon)) ok(d.quest.name && d.quest.flavour && d.quest.unlock && d.lore && d.lore.txt && d.lore.fact && d.epithet, d.id + ' has Grok\'s quest words, lore and epithet');
for (const [k, T] of Object.entries(TRAITS)) ok(T.th.length === T.txt.length && T.name && T.col, k + ' trait text');
{
  const all = shopPoolOf('europe').concat(shopPoolOf('africa'), shopPoolOf('mideast'), shopPoolOf('asia')), P = makePool(CREATURES), R = rnd(11);
  ok(left(P, 'cyclops') === 30 && left(P, 'hydra') === 9 && left(P, 'tiamat') === 3, 'pool sizes');
  let got = 0; for (let i = 0; i < 9; i++) if (take(P, 'hydra')) got++;
  ok(got === 9 && !take(P, 'hydra') && left(P, 'hydra') === 0, 'a creature runs out');
  give(P, 'hydra', 3, 5); ok(left(P, 'hydra') === 3, 'a sale puts copies back');
  for (let i = 0; i < 200; i++) { const id = drawCard(P, all, 5, R); ok(id && byId[id].cost >= 4 && !byId[id].dragon, 'draws the rolled cost or the nearest, never a dragon'); }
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

// dragons: count 3 toward their homeland, take two places, hatch by quest, show in the shop only once hatched and from level 7
{
  const tc = traitCounts([{cid: 'tiamat', star: 1}, {cid: 'anzu', star: 1}]);
  ok(tc.mesopotamia === 4 && tc.dragonkin === 1 && tc.sorcerer === 1, 'a dragon counts 3 toward its homeland (' + JSON.stringify(tc) + ')');
  ok(tierOf('mesopotamia', tc.mesopotamia) === 2, 'two creatures reach Mesopotamia 4 with a dragon');
  ok(placesOf([{cid: 'tiamat'}, {cid: 'anzu'}]) === 3, 'a dragon takes two places');
  const E = makeEggs('mideast'), base = {rival: true, won: true, lost: false, counts: {}, hp: 80, flawless: false, gold: 10, units: [], floor: []};
  ok(Object.keys(E).length === 3, 'three eggs in the Middle East');
  ok(!questsAfter(E, base).length, 'no quest done by a plain win');
  ok(questsAfter(E, {...base, counts: {mesopotamia: 6}}).join() === 'tiamat', 'Tiamat hatches on a win with Mesopotamia 6');
  questsAfter(E, {...base, counts: {arabia: 4}}); ok(!E.falak.done && E.falak.n === 1, 'Falak counts its first win');
  ok(questsAfter(E, {...base, counts: {arabia: 4}}).join() === 'falak', 'Falak hatches on its second');
  const lose = {...base, won: false, lost: true, counts: {deathless: 2}};
  questsAfter(E, lose); questsAfter(E, {...base}); ok(E.zahhak.n === 0, 'Zahhak needs losses in a row');
  questsAfter(E, lose); questsAfter(E, lose); ok(questsAfter(E, lose).join() === 'zahhak', 'Zahhak hatches on three losses in a row');
  const A = makeEggs('asia'); ok(questsAfter(A, {...base, rival: false, units: [{cid: 'kappa', star: 3}]}).includes('orochi'), 'Orochi hatches on a ★★★');
  const P = makePool(CREATURES), R = rnd(5); let shown = 0;
  for (let i = 0; i < 400; i++) { ok(!dragonSlot(P, ['long'], 6, R), 'no dragons before level 7'); const d = dragonSlot(P, ['long'], 9, R); if (d) shown++; }
  ok(shown === 3 && left(P, 'long') === 0, 'a hatched dragon shows until its three copies are out (' + shown + ')');
  for (const m of MODES.filter(m => m.ready)) for (const d of dragonsOf(m.id)) for (const s of [1, 2]) { const B = runBattle([{cid: d.id, star: s, c: 3, r: 4}, {cid: shopPoolOf(m.id)[0].id, star: s, c: 2, r: 5}], [{cid: 'cyclops', star: 2, c: 3, r: 1}, {cid: 'anansi', star: 2, c: 1, r: 0}, {cid: 'oni', star: 2, c: 4, r: 1}], 9); ok(B.over, d.id + ' fights'); n++; }
}

// the eight-keeper lobby: TFT's round labels, and seven rivals who play a whole game out against each other
ok(['1-1','1-2','1-3','2-1','2-4','2-7','3-1'].join() === [1,2,3,4,7,10,11].map(i => roundOf(i).label).join(), 'round labels');
ok(roundOf(7).kind === 'carousel' && roundOf(10).kind === 'pve' && roundOf(4).kind === 'pvp' && roundOf(2).kind === 'pve', 'round kinds');
ok(damageFor(2, [{star: 2}, {star: 1}]) === 5 && damageFor(5, []) === 10, 'stage damage');
let lobbies = 0, dragonsSeen = 0;
for (const m of MODES.filter(m => m.ready)) for (const seed of [1, 2]) {
  const pool = makePool(poolOf(m.id)), total = Object.values(pool).reduce((s, v) => s + v, 0), L = makeLobby(m.id, pool, seed); let i = 1;
  ok(L.rivals.length === 7 && L.rivals.every(r => r.hp === START_HP && r.roster.length === 1), m.id + ' lobby starts with seven rivals');
  ok(new Set(L.rivals.map(r => r.name)).size === 7 && L.rivals.every(r => r.title && ['greeting', 'win', 'lose', 'out', 'first'].every(k => r.lines[k].length) && realmsOf(m.id).includes(r.realm)), m.id + ' seven named rivals with lines and a realm of this region');
  const dragonBuyers = new Set();
  while (alive(L).length > 1 && i < 90) {
    const R = roundOf(i), results = {};
    if (R.kind === 'pvp') {
      const p = pairings(L, false); ok(p.pairs.flat().length + (p.ghost ? 1 : 0) === alive(L).length, 'everyone fights');
      p.pairs.forEach(([a, b], k) => { const w = rivalFight(L, L.rivals[a - 1], L.rivals[b - 1], R.stage, seed * 1000 + i * 10 + k); results[a] = w === 'A' ? 'won' : 'lost'; results[b] = w === 'B' ? 'won' : 'lost'; });
      if (p.ghost) ghostFight(L, L.rivals[p.ghost - 1], R.stage, i);
    }
    if (R.kind === 'pve') ok(wildArmy(L, i).length >= 2, 'wild creatures appear');
    if (R.kind === 'carousel') {
      const off = carouselOffer(L, pool, R.stage), n = off.length, order = carouselOrder(L, 0);
      ok(n === 9 && order.length === alive(L).length, 'carousel of nine'); for (const id of order) rivalPick(L, L.rivals[id - 1], off);
      ok(off.length === n - order.length, 'each rival takes one'); for (const c of off) give(pool, c, 1, byId[c].cost);
    }
    knockOut(L, pool, alive(L).length + 1);
    if (R.kind !== 'carousel') {
      rivalsEndRound(L, pool, R.stage, results);
      // Knockout empties a rival's roster. Count each buyer at the shop
      // even if a later battle eliminates them before the lobby ends.
      for (const r of alive(L)) if (r.egg && r.roster.some(u => u.cid === r.egg && byId[u.cid].dragon)) dragonBuyers.add(r.id);
    }
    i++;
  }
  ok(alive(L).length === 1, m.id + ' lobby ends with one keeper (' + seed + ')');
  ok(L.rivals.filter(r => r.out).map(r => r.out).every(p => p >= 2 && p <= 8), m.id + ' places');
  ok(Object.values(pool).every(v => v >= 0), m.id + ' no negative copies');
  const held = L.rivals.reduce((s, r) => s + r.roster.reduce((t, u) => t + STAR_COPIES[u.star], 0), 0);
  ok(Object.values(pool).reduce((s, v) => s + v, 0) + held === total, m.id + ' every copy is in the pool or a roster');
  ok(boardOf(alive(L)[0]).length >= 5, m.id + ' winner fields an army');
  for (const r of L.rivals) { const b = boardOf(r); ok(placesOf(b) <= Math.min(r.lvl, 9) && b.filter(u => byId[u.cid].dragon).length <= 1, m.id + ' a rival fields one dragon at most, within its places'); }
  dragonsSeen += dragonBuyers.size;
  lobbies++;
}
// four rows a side: a rival's army fills only its own half, one creature to a place, melee in front
ok(ROWS === 8 && HALF === 4, 'four rows a side');
for (let k = 1; k <= COLS * HALF; k++) {
  const list = Array.from({length: k}, (_, i) => ({cid: CREATURES[(i * 7) % CREATURES.length].id, star: 1}));
  const P = placeArmy(list), keys = new Set(P.map(a => a.c + ',' + a.r));
  ok(P.length === k && keys.size === k && P.every(a => a.r >= 0 && a.r < HALF && a.c >= 0 && a.c < COLS), 'placeArmy ' + k);
  ok(flip(P).every(a => a.r >= HALF && a.r < ROWS), 'flip ' + k);
}
const fr = placeArmy([{cid: 'minotaur', star: 1}]); ok(byId.minotaur.range <= 1 ? fr[0].r === HALF - 1 : true, 'melee starts on the front row');
ok(dragonsSeen > 0, 'rivals hatch and buy dragons (' + dragonsSeen + ')');
// items: every pair of the eight components forges a named full item; forging, the three-item limit and the fight
ok(COMP_IDS.length === 8, 'eight components');
for (const a of COMP_IDS) for (const b of COMP_IDS) { const k = itemKey(a, b); ok(ITEMS[k] && ITEMS[k].n && itemTxt(k) && itemStats(k), 'full item ' + k); }
ok(Object.keys(ITEMS).length === 36, '36 full items (' + Object.keys(ITEMS).length + ')');
{ let g = giveItem([], 'sword'); ok(g.items.join() === 'sword' && !g.made, 'first component');
  g = giveItem(g.items, 'bow'); ok(g.items.join() === 'bow+sword' && g.made === 'bow+sword', 'two components forge');
  g = giveItem(g.items, 'rod'); g = giveItem(g.items, 'mail'); ok(g.items.length === 2 && g.made === 'mail+rod', 'second forge');
  g = giveItem(g.items, 'tear'); ok(g.items.length === 3, 'third slot'); ok(giveItem(['sword+sword', 'rod+rod', 'mail+mail'], 'bow') === null, 'three full items is the limit');
  ok(giveItem(g.items, 'glove').made === 'glove+tear', 'a component joins the lone one even with three items'); }
{ const plain = createBattle([{cid: 'minotaur', star: 1, c: 3, r: 4}], [{cid: 'cyclops', star: 1, c: 3, r: 1}], 5).units[0];
  const armed = createBattle([{cid: 'minotaur', star: 1, c: 3, r: 4, items: ['sword+sword', 'girdle+mail', 'tear']}], [{cid: 'cyclops', star: 1, c: 3, r: 1}], 5).units[0];
  ok(armed.atk === Math.round(plain.atk * (1 + itemFx('sword+sword').atk)), 'items raise attack');
  ok(armed.maxhp === plain.maxhp + 180 && armed.arm === plain.arm + 45 && armed.mana === 20, 'items raise health, armour and starting power');
  const x = runBattle([{cid: 'medusa', star: 2, c: 2, r: 5, items: ['rod+rod', 'glove']}, {cid: 'minotaur', star: 1, c: 3, r: 4, items: ['cloak+mail']}], [{cid: 'cerberus', star: 2, c: 3, r: 1, items: ['bow+sword']}], 9);
  const y = runBattle([{cid: 'medusa', star: 2, c: 2, r: 5, items: ['rod+rod', 'glove']}, {cid: 'minotaur', star: 1, c: 3, r: 4, items: ['cloak+mail']}], [{cid: 'cerberus', star: 2, c: 3, r: 1, items: ['bow+sword']}], 9);
  ok(x.over && x.winner === y.winner && x.t === y.t, 'fights with items end and repeat exactly'); n += 2; }
// the Meshy-only list matches the model files, so a new model is never left out of play by mistake (ph-<id>.glb are the philosophers, not creatures)
{ const fs = await import('fs'), files = fs.readdirSync(new URL('../bestiary/models/', import.meta.url)).filter(f => f.endsWith('.glb') && !f.startsWith('ph-')).map(f => f.slice(0, -4));
  ok(files.every(id => MODELLED.has(id)) && [...MODELLED].every(id => files.includes(id) && byId[id]), 'MODELLED lists exactly the creatures with a models/<id>.glb'); }
// bot playtests (tools/playtest-agora.mjs): whole live games with every seat a bot play out to one keeper
{ const {playGames} = await import('./playtest-agora.mjs'), r = playGames(4, 3, true);
  ok(r.len.every(n => n > 10 && n < 120), 'playtest games end (' + r.len.join() + ')');
  ok(r.P.smart.length === 12 && r.P.plain.length === 16 && [...r.P.smart, ...r.P.plain].every(x => x >= 1 && x <= 8), 'every rival gets a place'); }
console.log(fail ? fail + ' failures' : 'Bestiary: all checks pass (' + CREATURES.length + ' creatures, ' + n + ' fights, ' + lobbies + ' full lobbies)');
process.exit(fail ? 1 : 0);
