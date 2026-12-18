#!/usr/bin/env node
// =====================================================================
// AGORA -> Unity: reference matches for the C# port.
//
//   node unity/tools/parity-matches.mjs     writes unity/CoreTests/parity-matches.json
//
// Plays whole games in the web game's own rules (modes/js/agora/rules.js) with its autoplayer, every preset and every
// layer alone, then games where a scripted player tries every verb a person has (buy, sell, drag, forge, bribe, lay
// stone...), legal or not, and records the state of the lobby after each round: the random stream, the pool, and every player's
// health, gold, level and creatures. unity/CoreTests plays the same games in Agora.Core and must match every round.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const load = p => import(pathToFileURL(path.join(ROOT, p)).href);
const R = await load('bestiary/modes/js/agora/rules.js');
const {PRESETS, LAYERS} = await load('bestiary/modes/js/agora/layers.js');

const unit = u => u.cid + '*' + u.star + (u.items.length ? '[' + u.items.join(',') + ']' : '') + (u.c === undefined ? '' : '@' + u.c + ',' + u.r);
const state = G => ({
  round: G.round, rng: G.R.state(), region: G.region, pool: Object.values(G.pool).join(','), law: G.law ? G.law.id + (G.law.who || '') : '',
  wonders: Object.entries(G.wonders).filter(([, w]) => w.by != null).map(([id, w]) => id + ':' + w.by).join(','),
  eggs: Object.entries(G.eggs).map(([id, e]) => id + ':' + e.n + (e.done ? '!' : '')).join(','), pending: G.pending.map(q => q.kind).join(','),
  players: G.players.map(p => [p.hp, p.gold, p.lvl, p.xp, p.streak, p.out, p.shop.map(x => x || '-').join(','), [...p.board, '|', ...p.bench, '|', ...p.roster].map(u => u === '|' ? u : unit(u)).join(' '),
    p.tray.join(','), p.counsel.join(','), p.blessing || '', p.relics.map(r => r.id).join(','), p.statesman || ''].join(';')),
});
const games = [];
for (const region of ['mideast', 'europe', 'africa', 'asia']) for (const seed of [1, 2, 3]) games.push({name: 'classic', region, seed, layers: []});
for (const seed of [11, 12, 13]) games.push({name: 'quick', region: 'mideast', seed, layers: [], quick: true, prototypeGame: true});
for (const seed of [21, 22, 23]) games.push({name: 'sundering', region: 'mideast', seed, layers: ['scholarly'], quick: true, prototypeGame: true, sundering: true});
games.push({name: 'practice', region: 'mideast', seed: 31, layers: [], relaxed: true});
for (const l of LAYERS) for (const seed of [41, 42]) games.push({name: 'only ' + l.id, region: 'mideast', seed, layers: [l.id]});
for (const p of PRESETS.filter(p => !p.page && p.layers.length)) for (const seed of [51, 52, 53]) games.push({name: p.id, region: ['mideast', 'africa', 'asia'][seed - 51], seed, layers: p.layers});

for (const l of [[], ['scholarly'], ['mythic'], ['political'], ['monumental', 'terrestrial'], ['mythic', 'terrestrial', 'mercantile'], LAYERS.map(l => l.id)])
  for (const seed of [61, 62, 63, 64]) games.push({name: 'hands', region: ['mideast', 'europe', 'africa', 'asia'][seed - 61], seed, layers: l, hands: true});

for (let seed = 71; seed <= 88; seed++) games.push({name: 'senate hands', region: 'mideast', seed, layers: ['political'], hands: true});
for (const seed of [91, 92, 93, 94, 95, 96]) games.push({name: 'dice hands', region: 'mideast', seed, layers: ['mythic', 'terrestrial', 'monumental'], hands: true});

// the scripted player: its own random stream, so the game's stays the rules' alone. Each move is written down with its result.
const L = await load('bestiary/modes/js/agora/layers.js');
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function hands(G, H) {
  const me = R.you(G), ops = [], n = k => Math.floor(H() * k), any = a => a[n(a.length)], uid = () => { const u = any([...me.board, ...me.bench]); return u ? u.uid : 0; };
  const did = (op, ok) => ops.push(op + (ok ? ' +' : ' -'));
  const answers = () => {
    while (G.pending.length) {
      const q = G.pending[0], t = G.on.terrestrial ? q.options.indexOf('tripod') : -1, i = t >= 0 ? t : n(q.options.length);
      if (q.kind === 'senate') {
        const c = {law: H() < .15 ? null : i, buy: n(4), bribe: H() < .3, move: !!R.moveReady(G) && H() < .8}; // as the web screen: a move is offered only when it is ready
        if (me.statesman === 'cleopatra' && H() < .8) c.pick = any(L.LAWS).id;
        did(`senate ${c.law ?? -1} ${c.buy} ${+c.bribe} ${+c.move} ${c.pick || '-'}`, R.answer(G, c));
      } else did(`answer ${i}`, R.answer(G, q.kind === 'tile' || q.kind === 'carousel' ? i : q.options[i]));
    }
  };
  answers();
  for (let k = 6 + n(14); k > 0; k--) {
    const x = H();
    if (x < .25) { const s = n(5); did(`buy ${s}`, R.buy(G, s)); }
    else if (x < .31) { const u = uid(); did(`sell ${u}`, R.sell(G, u)); }
    else if (x < .5) { const u = uid(), c = n(8) - (H() < .05 ? 1 : 0), r = 3 + n(5); did(`place ${u} ${c} ${r}`, R.place(G, u, c, r)); }
    else if (x < .56) { const u = uid(); did(`bench ${u}`, R.toBench(G, u)); }
    else if (x < .63) did('roll', R.roll(G));
    else if (x < .68) did('xp', R.buyXP(G));
    else if (x < .71) { R.toggleLock(G); did('lock', true); }
    else if (x < .85) { const t = n(me.tray.length + 1), u = uid(); did(`item ${t} ${u}`, t < me.tray.length && R.giveItemTo(G, t, u)); }
    else if (x < .88) { R.autoPlace(G); did('auto', true); }
    else if (x < .93) { const w = any(R.regionWonders(G)), k = 1 + n(8); if (G.on.monumental && w) did(`stone ${w.id} ${k}`, R.layStone(G, w.id, k)); }
    else if (x < .96) { if (G.on.terrestrial) did('tripod', R.tripodReroll(G)); }
    else if (me.relics.length) { const r = any(me.relics).id, u = uid(); if (u) did(`relic ${r} ${u}`, R.equipRelic(G, r, u)); }
    answers(); // the Library can offer a philosopher at once
  }
  if (H() < .75) { R.autoTurn(G); did('turn', true); }
  return ops;
}

for (const g of games) {
  const {name, hands: byHand, ...setup} = g, H = dice(g.seed * 101 + g.layers.length), G = R.newGame(setup); g.rounds = [state(G)];
  while (!G.over && g.rounds.length < 90) {
    const rec = {}; if (byHand) rec.ops = hands(G, H); else R.autoTurn(G);
    const F = R.startFight(G);
    if (F) { const r = R.finishFight(G); rec.fight = `${r.kind};${r.opp ?? ''};${r.won ? 'won' : r.lost ? 'lost' : 'draw'};${r.dmg};${r.loot.join(',')};${r.hatched.join(',')};${F.B.t.toFixed(4)}`; }
    g.rounds.push({...rec, ...state(G)});
  }
  g.place = G.over ? G.over.place : 0;
}
const out = path.join(ROOT, 'unity/CoreTests/parity-matches.json');
fs.writeFileSync(out, JSON.stringify({about: 'Reference matches from modes/js/agora/rules.js; see unity/tools/parity-matches.mjs', games}) + '\n');
console.log(`wrote ${games.length} games, ${games.reduce((s, g) => s + g.rounds.length, 0)} rounds, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
