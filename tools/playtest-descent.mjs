// node tools/playtest-descent.mjs [--games 200] [--seed 1] [--all 1] [--skill 0..2] [--relics 1] [--might '{"step":.03}']
// How deep runs of the Endless Descent go. --skill 0 is autoTurn (rules.js): it grabs pairs and costly cards. 1 also buys towards
// synergies and rolls with spare picks. 2 also looks before it leaps: it tries a few ways to stand and keeps the best, as a
// person reading the group below would. --relics 1 counts how far runs that hold each relic get.
import {byId, TRAITS, traitsOf} from '../bestiary/js/data.js';
import {traitCounts} from '../bestiary/js/sim.js';
import {STAR_COPIES} from '../bestiary/js/pool.js';
import * as D from '../bestiary/modes/js/agora/descent.js';
import * as R from '../bestiary/modes/js/agora/rules.js';
import {matchOptions} from '../bestiary/modes/js/shallows-setup.js';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const GAMES = +arg('games', 200), SEED = +arg('seed', 1), SKILL = +arg('skill', 1), ALL = +arg('all', 0), RELICS = +arg('relics', 0);
Object.assign(D.MIGHT, JSON.parse(arg('might', '{}'))); Object.assign(D.RULES, JSON.parse(arg('rules', '{}')));
const worth = u => byId[u.cid].cost * STAR_COPIES[u.star];
function turn(G, draw) {
  const me = R.you(G);
  while (G.pending.length) { const q = G.pending[0]; R.answer(G, q.kind === 'landing' && me.hp < 3 ? q.options[0] : q.options[Math.floor(draw() * q.options.length)]); }
  if (!SKILL) return R.autoTurn(G);
  const own = () => [...me.board, ...me.bench];
  const score = cid => { if (!cid) return -1; const d = byId[cid], n = own().filter(u => u.cid === cid && u.star < 3).length, tc = traitCounts(me.board), thin = own().length < me.lvl;
    return n * 5 + d.cost * 1.5 + (thin ? 6 : 0) + 2 * traitsOf(d).filter(k => tc[k] && TRAITS[k]?.th.some(t => t === tc[k] + 1)).length; };
  for (let g = 0; me.gold > 0 && g < 30; g++) {
    R.field(G);
    const [s, i] = me.shop.map((c, i) => [score(c), i]).sort((a, b) => b[0] - a[0])[0];
    if (s < (me.freeRolls > 0 ? 8 : 6) && R.roll(G)) continue;
    if (s < 0) break;
    if (me.bench.length >= R.BENCH) R.sell(G, me.bench.slice().sort((a, b) => worth(a) - worth(b))[0].uid);
    if (!R.buy(G, i)) break;
  }
  R.field(G);
  for (const u of me.board.slice().sort((a, b) => worth(b) - worth(a))) for (let i = me.tray.length - 1; i >= 0; i--) R.giveItemTo(G, i, u.uid);
  if (SKILL > 1) { // swap squares, keep what does best against the group it can see (a different roll of the dice from the real one)
    const home = me.board.map(u => [u, u.c, u.r]), set = l => l.forEach(([u, c, r]) => { u.c = c; u.r = r; });
    const test = () => { let s = 0; for (const k of [1, 2]) { const B = R.makeBattle(G, me, R.armyOf(G, me), null, D.groupOf(G).army, G.seed + G.round * 31 + k * 101); for (let n = 0; !B.over && n < 1000; n++) B.step(.05); s += B.units.reduce((a, u) => a + (u.alive ? (u.side === 'A' ? 1 : -1) * u.hp / u.maxhp : 0), 0) + (B.winner === 'A' ? 10 : 0); } return s; };
    let bestAt = home, top = test();
    for (let k = 0; k < 6 && top < 20; k++) { const spots = home.map(h => [h[1], h[2]]).sort(() => draw() - .5); set(home.map((h, i) => [h[0], ...spots[i]])); const s = test(); if (s > top) { top = s; bestAt = me.board.map(u => [u, u.c, u.r]); } }
    set(bestAt);
  }
}
const tried = [], lostAt = []; const depths = [], firstLoss = [], by = {}, fights = [];
for (let g = 0; g < GAMES; g++) {
  let x = SEED * 9973 + g; const draw = () => ((x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d) + 0x9e3779b9 >>> 0) / 4294967296);
  const G = R.newGame({...matchOptions(ALL ? 'all=1&layers=scholarly' : 'layers=scholarly'), quick: false, descent: true, seed: SEED * 1e5 + g * 31}); let first = 0;
  for (let i = 0; i < 300 && !G.over; i++) { turn(G, draw); R.startFight(G); const r = R.finishFight(G); tried[r.depth] = (tried[r.depth] || 0) + 1; lostAt[r.depth] = (lostAt[r.depth] || 0) + r.lost; if (r.dmg && !first) first = r.depth; }
  depths.push(G.over?.depth ?? 999); firstLoss.push(first); fights.push(G.history.length);
  for (const id of new Set(G.descent.relics)) (by[id] = by[id] || []).push(depths.at(-1));
}
const q = (a, p) => a.slice().sort((m, n) => m - n)[Math.floor((a.length - 1) * p)];
console.log(`skill ${SKILL}: depth 10% ${q(depths, .1)}, half ${q(depths, .5)}, 90% ${q(depths, .9)}, best ${q(depths, 1)} · first lamp lost at ${q(firstLoss, .5)} · fights ${q(fights, .5)}`);
console.log('  fights lost at each depth: ' + tried.map((n, d) => n >= 8 ? `${d}:${Math.round(100 * lostAt[d] / n)}%` : '').filter(Boolean).join(' '));
if (RELICS) for (const [id, l] of Object.entries(by).sort((a, b) => q(b[1], .5) - q(a[1], .5))) console.log(`  ${id.padEnd(12)} held in ${String(l.length).padStart(4)} · average depth ${(l.reduce((s, v) => s + v, 0) / l.length).toFixed(1)}`);
