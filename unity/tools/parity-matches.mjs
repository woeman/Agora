#!/usr/bin/env node
// =====================================================================
// AGORA -> Unity: reference matches for the C# port.
//
//   node unity/tools/parity-matches.mjs     writes unity/CoreTests/parity-matches.json
//
// Plays whole games in the web game's own rules (modes/js/agora/rules.js) with its autoplayer, every preset and every
// layer alone, and records the state of the lobby after each round: the random stream, the pool, and every player's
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

for (const g of games) {
  const {name, ...setup} = g, G = R.newGame(setup); g.rounds = [state(G)];
  while (!G.over && g.rounds.length < 90) {
    R.autoTurn(G); const before = G.round, F = R.startFight(G), rec = {};
    if (F) { const r = R.finishFight(G); rec.fight = `${r.kind};${r.opp ?? ''};${r.won ? 'won' : r.lost ? 'lost' : 'draw'};${r.dmg};${r.loot.join(',')};${r.hatched.join(',')};${F.B.t.toFixed(4)}`; }
    g.rounds.push({...rec, ...state(G)});
  }
  g.place = G.over ? G.over.place : 0;
}
const out = path.join(ROOT, 'unity/CoreTests/parity-matches.json');
fs.writeFileSync(out, JSON.stringify({about: 'Reference matches from modes/js/agora/rules.js; see unity/tools/parity-matches.mjs', games}) + '\n');
console.log(`wrote ${games.length} games, ${games.reduce((s, g) => s + g.rounds.length, 0)} rounds, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
