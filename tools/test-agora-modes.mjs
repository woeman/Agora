// Plays whole games of the modes prototype in Node, one per preset and a few seeds, and checks nothing breaks.
// node tools/test-agora-modes.mjs
import * as G0 from '../bestiary/modes/js/agora/rules.js';
import {PRESETS, LAYERS} from '../bestiary/modes/js/agora/layers.js';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const games = [];
for (const p of PRESETS.filter(p => !p.page)) for (const region of ['mideast', 'europe', 'africa', 'asia']) for (const seed of [1, 2]) games.push({name: p.id, layers: p.layers, region, seed});
for (const L of LAYERS) games.push({name: 'only ' + L.id, layers: [L.id], region: 'mideast', seed: 7});
for (const g of games) {
  const t0 = Date.now(); let G, rounds = 0, err = null, fights = 0;
  try {
    G = G0.newGame({layers: g.layers, region: g.region, seed: g.seed});
    while (!G.over && rounds++ < 80) {
      G0.autoTurn(G);
      const F = G0.startFight(G);
      if (F) { fights++; G0.finishFight(G); }
      for (const p of G.players) { if (!(p.gold >= 0)) throw new Error(p.name + ' gold ' + p.gold); if (!Number.isFinite(p.hp)) throw new Error('hp NaN'); }
      for (const cid in G.pool) if (G.pool[cid] < 0) throw new Error('pool below 0 ' + cid);
    }
  } catch (e) { err = e; }
  ok(!err, `${g.name} ${g.region} ${g.seed}: ${err && err.stack}`);
  ok(G && G.over, `${g.name} ${g.region} ${g.seed} ended (round ${G && G.round})`);
  if (G) console.log(`${g.name.padEnd(18)} ${g.region.padEnd(8)} seed ${g.seed}: ${G.over ? (G.over.won ? 'won' : 'place ' + G.over.place) : 'unfinished'} at ${G0.label(G)}, ${fights} fights, ${Date.now() - t0} ms` +
    (g.layers.includes('political') ? `, law ${G.law ? G.law.id : '-'}` : '') + (g.layers.includes('monumental') ? `, wonders built ${Object.values(G.wonders).filter(w => w.by != null).length}` : ''));
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
