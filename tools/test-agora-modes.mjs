// Plays whole games of the modes prototype in Node, one per preset and a few seeds, and checks nothing breaks.
// node tools/test-agora-modes.mjs
import * as G0 from '../bestiary/modes/js/agora/rules.js';
import {PRESETS, LAYERS} from '../bestiary/modes/js/agora/layers.js';
import * as O from '../bestiary/modes/js/agora/oracle.js';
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
// The Oracle: every themed board, under every twist, must have a winning build on the six creatures open from the start,
// and the same build must give the same result twice (the share line depends on it).
{
  const t0 = Date.now();
  for (const th of O.THEMES) for (const tw of O.TWISTS) {
    const P = O.puzzleFor(1, th.id, tw.id), r = O.solve(P, th.offers.slice(0, 6));
    ok(r.wins.length > 0, `oracle ${th.id} / ${tw.id} has no win on the open shelf (${r.tried} builds)`);
    if (r.wins[0]) { const again = O.verdict(O.runOut(O.battleFor(P, O.autoSpots(r.wins[0])))); ok(again === 'win', `oracle ${th.id} / ${tw.id} not repeatable`); }
    for (const f of th.foes) ok(f.r >= 0 && f.r < O.HALF && f.c >= 0 && f.c < O.COLS, `oracle ${th.id} foe ${f.cid} off its half`);
    ok(th.offers.length === 8 && th.offers.every(c => c in O.byIdCheck), `oracle ${th.id} shelf`);
  }
  for (let n = 1; n <= 60; n++) { const P = O.puzzleFor(n); ok(P.theme && P.twist && P.purse > 0 && P.places > 0, 'oracle day ' + n); }
  ok(O.dayNumber(new Date(2026, 11, 1)) === 1 && O.dayNumber(new Date(2026, 11, 13)) === 13, 'oracle day numbers');
  ok(O.shareLine(O.puzzleFor(13), ['loss', 'draw', 'win']).includes('3/6'), 'oracle share line');
  console.log(`oracle: ${O.THEMES.length} boards × ${O.TWISTS.length} twists solvable, ${Date.now() - t0} ms`);
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
