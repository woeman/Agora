#!/usr/bin/env node
// Measures the motion-relevance weight in the shop: node tools/shop-odds.js
// For every motion and round, how often a shop slot shows a thinker with a view on the motion,
// split by side, with and without the 1.5x weight. Uses the real data tables and the same draw.
'use strict';
const {api} = require('./simcore'); const A = api();
const vm = require('vm'), fs = require('fs'), path = require('path');
const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/data.js'), 'utf8') + ';globalThis.ODDS=ODDS', ctx);
const ODDS = ctx.ODDS; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function slot(round, m, W) { const w = ODDS[round]; let r = rnd() * 100, cost = 1; for (let k = 0; k < 5; k++) { if (r < w[k]) { cost = k + 1; break; } r -= w[k]; }
  const ids = A.CH.filter(c => c.c === cost).map(c => c.id); const ws = ids.map(id => m.st[id] ? W : 1), tot = ws.reduce((a, b) => a + b, 0); let q = rnd() * tot; for (let i = 0; i < ids.length; i++) { q -= ws[i]; if (q < 0) return ids[i]; } return ids[ids.length - 1]; }
const N = 20000, rows = [];
for (const W of [1, 1.5]) { let rel = 0, aye = 0, nay = 0, tot = 0; for (const m of A.MOTIONS) for (let round = 0; round < 10; round++) for (let i = 0; i < N / 10; i++) { const id = slot(round, m, W); tot++; const st = m.st[id]; if (st) { rel++; st[0] === 'A' ? aye++ : nay++; } }
  rows.push({W, rel: rel / tot, aye: aye / tot, nay: nay / tot}); }
const stance = A.MOTIONS.map(m => Object.keys(m.st).length); console.log(`thinkers with a view per motion: min ${Math.min(...stance)}, max ${Math.max(...stance)} of 60`);
for (const r of rows) console.log(`weight ${r.W}: relevant ${(r.rel * 100).toFixed(1)}% of slots (Aye ${(r.aye * 100).toFixed(1)}%, Nay ${(r.nay * 100).toFixed(1)}%), about ${(r.rel * 5).toFixed(2)} of 5 per shop`);
