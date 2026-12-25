// node tools/test-shallows.mjs
// The Shallows' choices: what is on offer, that they survive the address, and that whole matches keep to them.
import assert from 'node:assert/strict';
import * as S from '../bestiary/modes/js/shallows-setup.js';
import * as R from '../bestiary/modes/js/agora/rules.js';
import {depth, cuts} from '../bestiary/modes/js/agora/sundering-state.js';
import {byId, REALMS} from '../bestiary/js/data.js';
import {RIGGED} from '../bestiary/js/roster.js';
import {existsSync} from 'node:fs';
const RIGGED_CREATURES = new Set([...RIGGED].filter(id => byId[id] && !id.startsWith('ph-')));

assert.equal(S.ARENAS.map(a => a.name).join(), 'Sapphire Realm,The Sundering,Sundering Depths,Drowned Shrine,Buried Treasury,Sun Court,Ishtar Gate,The Black Land,The Salt Road,The Last Pool,The House of Stone,The Sealed Door,The Horizon,The Horizon at sunrise');
for (const a of S.ARENAS) assert(existsSync(new URL(`../bestiary/art/arena/pick-${a.id}.webp`, import.meta.url)), a.id);
assert(S.CHAMPIONS.every(c => REALMS[c.realm].region === 'mideast') && S.CHAMPIONS.length > 20, 'only the Middle East can be picked');
assert.equal(S.MODES.map(m => m.id).join(), 'classic,scholar,pantheon,agora');
assert(!S.SHALLOWS_LAYERS.some(l => l.id === 'water'), 'the tide is Saga’s');

// the address keeps every choice, and drops nonsense
const s = S.fresh();
Object.assign(s, {arena: 'drowned-shrine', layers: ['divine', 'mythic'], rivals: 7, champions: new Set(['ifrit', 'tiamat']), relics: new Set(['pandora'])});
assert.deepEqual(S.fromQuery(S.toQuery(s)), s);
assert.deepEqual(S.fromQuery('arena=old-bestiary&layers=scholarly,water,odyssey,x&no-champions=hydra&rivals=99'), S.fresh());
assert.equal(S.fromQuery('layers=').layers.length, 0, 'Classic has no layers');
for (const a of S.ARENAS) assert.equal(S.matchOptions('arena=' + a.id).shallows.arena, a.id);
assert.equal(S.fresh().arena, 'sapphire-nocturne', 'the default arena');
assert.equal(S.problem(S.fresh()), null);
const few = S.fresh(); few.champions = new Set(S.CHAMPIONS.filter(c => !c.dragon).slice(7).map(c => c.id));
assert.match(S.problem(few), /8 champions/);
assert.equal(S.matchOptions(S.toQuery(few)).shallows.champions.length, S.CHAMPIONS.length, 'too few in the address: everyone plays');

// whole matches
const seen = G => G.players.flatMap(p => [...p.board, ...p.bench, ...p.roster].map(u => u.cid).concat(p.shop.filter(Boolean)));
function match(setup, seed) {
  const o = S.matchOptions(S.toQuery(setup)), G = R.newGame({...o, seed}), may = new Set(o.shallows.champions);
  if (o.shallows.arena.startsWith('sundering')) G.setup.sundering = true;
  const start = depth(G); let falls = 0, relics = 0, wonders = 0;
  for (let n = 0; n < 120 && !G.over; n++) {
    for (const cid of seen(G)) assert(may.has(cid), cid + ' was not picked');
    for (const id of Object.keys(G.eggs)) assert(may.has(id), id + ' egg');
    for (const q of G.pending) if (q.kind === 'relic') { assert.equal(q.options.length, 3); for (const id of q.options) assert(o.shallows.relics.includes(id), id); }
    R.autoTurn(G);
    const was = depth(G);
    if (R.startFight(G)) { for (const u of G.fight.B.units) if (byId[u.cid]) assert(may.has(u.cid), u.cid + ' fought'); R.finishFight(G); }
    falls += cuts(G, was).filter(c => c === 'fall').length;
    for (const p of G.players) { assert(p.gold >= 0 && Number.isFinite(p.hp)); for (const r of p.relics) { assert(o.shallows.relics.includes(r.id)); relics++; } }
  }
  assert(G.over, 'the match ends');
  for (const [id, w] of Object.entries(G.wonders)) if (Object.keys(w.prog).length) { assert(o.shallows.wonders.includes(id), id); wonders += w.by != null; }
  assert.equal(G.players.length, setup.rivals + 1);
  return {start, falls, relics, wonders, place: G.over.place, at: R.label(G)};
}
for (const m of S.MODES) for (const rivals of [3, 7]) for (const seed of [1, 2, 3]) {
  const x = S.fresh(); x.layers = m.layers.slice(); x.rivals = rivals; const got = match(x, seed);
  if (seed === 1) console.log(m.id, rivals, 'rivals:', JSON.stringify(got));
}
// small and lopsided rosters: eight one- and two-golds, eight costly ones, one homeland
const shop = S.CHAMPIONS.filter(c => !c.dragon).sort((a, b) => a.cost - b.cost), all = S.MODES.at(-1).layers;
for (const keep of [shop.slice(0, 8), shop.slice(-8)]) for (const rivals of [3, 7]) for (const seed of [4, 5]) {
  const x = S.fresh(); x.rivals = rivals; x.layers = all.slice(); x.champions = new Set(S.CHAMPIONS.filter(c => !keep.includes(c)).map(c => c.id));
  x.relics = new Set(['pandora', 'mjolnir', 'eye']); x.wonders = new Set(S.OPEN_WONDERS.slice(1).map(w => w.id));
  assert.equal(S.problem(x), null); match(x, seed);
}
// test mode: every creature with a model, its own switch in the address, and whole matches from any region alone
const cheat = S.fresh(); cheat.all = true; cheat.champions = new Set(['mummy']);
assert.deepEqual(S.fromQuery(S.toQuery(cheat)), cheat);
assert.equal(S.fromQuery('no-champions=mummy').champions.size, 0, 'a locked creature is not in a normal setup');
assert(!S.matchOptions('').shallows.champions.some(id => REALMS[byId[id].realm].region !== 'mideast'), 'off unless switched on');
assert.deepEqual(new Set(S.matchOptions('all=1').shallows.champions), RIGGED_CREATURES);
assert.deepEqual(Object.keys(R.newGame({...S.matchOptions('all=1'), seed: 1}).eggs).sort(), S.EVERYONE.filter(c => c.dragon).map(c => c.id).sort());
for (const m of S.MODES) for (const rivals of [3, 7]) for (const only of [null, 'africa', 'locked']) for (const seed of [7, 8, 9]) {
  const x = S.fresh(); x.all = true; x.rivals = rivals; x.layers = m.layers.slice();
  const region = c => REALMS[c.realm].region;
  if (only) x.champions = new Set(S.EVERYONE.filter(c => only === 'africa' ? region(c) !== only : region(c) === 'mideast').map(c => c.id));
  assert.equal(S.problem(x), null); match(x, seed);
}
// the Sundering falls once; its Depths start at the bottom and never fall; the others have no Sundering at all
for (const [arena, start, falls] of [['sundering', 'gate', 1], ['sundering-depths', 'shrine', 0], ['sapphire-nocturne', null, 0], ['drowned-shrine', null, 0],
  ['buried-treasury', null, 0], ['sun-court', null, 0], ['ishtar-gate', null, 0], ['black-land', null, 0], ['salt-road', null, 0], ['last-pool', null, 0], ['house-of-stone', null, 0], ['sealed-door', null, 0], ['horizon', null, 0], ['horizon-5', null, 0]]) {
  const x = S.fresh(); x.arena = arena; const got = match(x, 6); assert.equal(got.start, start); assert.equal(got.falls, falls, arena);
}
console.log('shallows ok');
