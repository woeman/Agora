#!/usr/bin/env node
'use strict';
// Footnote balance: the same random match-ups fought with and without one full footnote on side A's
// most valuable thinker, for each footnote. Prints the win-rate gain per footnote. Usage:
//   node tools/item-balance.js [--battles 800] [--duel] [--seed 5]
const {api, runBattle} = require('./simcore');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return acc; }, []));
const N = +(args.battles || 800), A = api(); A.setDuel(!!args.duel);
let s = +(args.seed || 5); const rng = () => (s = s * 16807 % 2147483647) / 2147483647; const pick = a => a[Math.floor(rng() * a.length)];
const MELEE = new Set(['bulwark', 'questioner', 'agitator']);
function place(ids, stars) { const used = new Set(), out = [];
  ids.forEach((id, i) => { const rows = MELEE.has(A.CHM[id].r) ? A.OWN_ROWS : A.OWN_ROWS.slice().reverse(); for (const r of rows) { const c = A.COL_ORDER.find(c => !used.has(c + ',' + r)); if (c !== undefined) { used.add(c + ',' + r); out.push({id, star: stars[i], c, r}); return; } } }); return out; }
function team(n, excl) { const pool = A.CH.filter(c => !excl.has(c.id)); const ids = []; while (ids.length < n) { const c = pick(pool); if (!ids.includes(c.id)) ids.push(c.id); } return ids; }
const games = [];
for (let i = 0; i < N; i++) { const n = 4 + Math.floor(rng() * 3); const a = team(n, new Set()), b = team(n, new Set(a)); const st = () => a.map(() => rng() < .25 ? 2 : 1);
  games.push({a: place(a, st()), b: place(b, st()), motion: pick(A.MOTIONS).id, seed: 1 + Math.floor(rng() * 2e9)}); }
const ids = ['ink+ink', 'hemlock+ink', 'ink+lantern', 'ink+toga', 'ink+wine', 'hemlock+hemlock', 'hemlock+lantern', 'hemlock+toga', 'hemlock+wine', 'lantern+lantern', 'lantern+toga', 'lantern+wine', 'toga+toga', 'toga+wine', 'wine+wine'];
const carry = g => g.a.slice().sort((x, y) => A.CHM[y.id].c * 3 ** (y.star - 1) - A.CHM[x.id].c * 3 ** (x.star - 1))[0];
const run = (g, item, role) => { const a = g.a.map(x => ({...x})); if (item) { const c = a.find(x => x.id === carry(g).id); c.items = [item]; } return runBattle({a, b: g.b, motion: g.motion, seed: g.seed}).win; };
const base = games.map(g => run(g, null)); const bw = base.filter(Boolean).length / N;
console.log(`baseline ${(bw * 100).toFixed(1)}% over ${N} games (${args.duel ? 'duel' : 'classic'})`);
const out = [];
for (const id of ids) { let w = 0; games.forEach(g => { if (run(g, id)) w++; }); out.push([id, w / N - bw]); }
out.sort((x, y) => y[1] - x[1]); for (const [id, d] of out) console.log(`${id.padEnd(16)} ${(d >= 0 ? '+' : '') + (d * 100).toFixed(1)} pts`);
