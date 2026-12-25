// node tools/playtest-boss.mjs [--boss tiamat|apep] [--games 40] [--star 0..4] [--careful 1|0] [--seed 1]
// How often a sensible player beats a Saga boss (modes/js/agora/boss.js). It shops like tools/playtest-saga.mjs's player.
// --careful 1 also reads the marked floor and stands its creatures where the next meeting's attacks don't land;
// --careful 0 places them as in any other match. The gap between the two is what positioning is worth.
import {byId, TRAITS, traitsOf} from '../bestiary/js/data.js';
import {traitCounts, tierOf, HALF, ROWS, COLS} from '../bestiary/js/sim.js';
import {placeArmy, flip} from '../bestiary/js/lobby.js';
import {STAR_COPIES} from '../bestiary/js/pool.js';
import {encounter} from '../bestiary/modes/js/saga-progress.js';
import * as Boss from '../bestiary/modes/js/agora/boss.js';
import * as L from '../bestiary/modes/js/agora/layers.js';
import * as R from '../bestiary/modes/js/agora/rules.js';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : isNaN(process.argv[i + 1]) ? process.argv[i + 1] : +process.argv[i + 1]; };
const ID = arg('boss', 'tiamat'), GAMES = arg('games', 40), STAR = arg('star', 2), CAREFUL = arg('careful', 1), SEED = arg('seed', 1), WHO = Boss.BOSSES[ID];
const tune = arg('phases', ''); if (tune) JSON.parse(tune).forEach((p, i) => Object.assign(WHO.phases[i], p)); // --phases '[{"hp":9000}]'
for (const m of Object.values(WHO.moves)) m.share *= arg('share', 1);

const worth = u => byId[u.cid].cost * STAR_COPIES[u.star];
function team(units, lvl) {
  const out = [], left = units.slice(); let used = 0;
  for (;;) {
    const n = traitCounts(out), have = new Set(out.map(u => u.cid)); let best = null, top = -1;
    for (const u of left) {
      const d = byId[u.cid]; if (used + (d.dragon ? 2 : 1) > lvl || d.dragon && out.some(x => byId[x.cid].dragon)) continue;
      const lit = have.has(u.cid) ? 0 : traitsOf(d).reduce((s, k) => s + tierOf(k, (n[k] || 0) + 1) - tierOf(k, n[k] || 0), 0);
      if (worth(u) + 4 * lit > top) { top = worth(u) + 4 * lit; best = u; }
    }
    if (!best) return out; out.push(best); left.splice(left.indexOf(best), 1); used += byId[best.cid].dragon ? 2 : 1;
  }
}
// One creature at a time onto the square that costs it least, twice over: attacks that hit it, then the row its range wants.
function stand(G, units) {
  const spots = flip(placeArmy(units.map(u => ({cid: u.cid, star: u.star, uid: u.uid}))));
  if (!CAREFUL || R.roundAt(G).kind !== 'boss') return spots;
  for (let pass = 0; pass < 2; pass++) for (const s of spots) {
    const range = byId[s.cid].range, want = range >= 3 ? ROWS - 1 : range === 2 ? ROWS - 2 : HALF; let best = null, low = Infinity;
    for (let r = HALF; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (spots.some(o => o !== s && o.c === c && o.r === r)) continue;
      Object.assign(s, {c, r});
      const plan = Boss.attacks(G, spots), fights = range <= 2 ? {c: Math.max(1, Math.min(5, c)), r: Boss.EDGE} : s; // melee walk to the front
      const cost = plan.reduce((n, m) => n + m.share * (m.moves ? spots.filter(o => Boss.struck(m, o)).length : Boss.struck(m, fights) ? 1 : 0), 0) + .02 * Math.abs(r - want);
      if (cost < low) { low = cost; best = {c, r}; }
    }
    Object.assign(s, best);
  }
  return spots;
}
function turn(G) {
  const me = R.you(G); let guard = 0;
  while (G.pending.length && guard++ < 10) { const q = G.pending[0]; R.answer(G, q.kind === 'carousel' ? 0 : q.options[0]); }
  const st = R.stageOf(G), own = () => [...me.board, ...me.bench], low = me.hp < 25;
  const want = cid => { const d = byId[cid], n = own().filter(u => u.cid === cid && u.star < 3).length, tc = traitCounts(team(own(), me.lvl));
    return n || d.cost >= 4 || own().length < me.lvl + 1 || traitsOf(d).some(k => tc[k] && TRAITS[k]?.th.some(t => t === tc[k] + 1)); };
  const shop = () => { for (let i = 0; i < me.shop.length; i++) if (me.shop[i] && want(me.shop[i])) {
    if (me.bench.length >= R.BENCH) { const keep = new Set(team(own(), me.lvl)), w = me.bench.filter(u => !keep.has(u) && !R.isCarried(u)).sort((a, b) => worth(a) - worth(b))[0]; if (w) R.sell(G, w.uid); }
    R.buy(G, i); } };
  const goal = [0, 4, 6, 7, 8, 9, 9][Math.min(st, 6)], floor = low || st >= 5 ? 0 : 10;
  while (me.lvl < goal && me.gold >= 4 + (st >= 3 && !low ? 6 : 0) && R.buyXP(G));
  shop();
  for (let i = 0; i < 8 && me.gold - 2 >= floor && (st >= 3 || low); i++) { R.roll(G); shop(); }
  const all = own(), pick = team(all, me.lvl), spots = stand(G, pick);
  for (const u of all) { delete u.c; delete u.r; }
  me.board = pick; me.bench = all.filter(u => !pick.includes(u)).slice(0, R.BENCH);
  for (const s of spots) Object.assign(pick.find(u => u.uid === s.uid), {c: s.c, r: s.r});
  for (const u of pick.slice().sort((a, b) => worth(b) - worth(a))) for (let i = me.tray.length - 1; i >= 0; i--) R.giveItemTo(G, i, u.uid);
}
let won = 0, met = 0, left = 0, hp = 0; const broke = [[], [], []], took = {}, secs = {};
const E = encounter(WHO.n), shopping = R.regionPool(WHO.region).filter(c => c.cost === 3);
for (let g = 0; g < GAMES; g++) {
  const G = R.newGame({layers: E.layers, region: WHO.region, quick: true, saga: true, sagaMap: WHO.n, boss: ID, seed: SEED * 1e5 + g * 31,
    ...(STAR ? {carry: {cid: shopping[g % shopping.length].id, star: STAR, scars: 2, by: Object.keys(L.ENTRY)[g % 3], now: true}} : {})});
  for (let i = 0; i < 60 && !G.over; i++) {
    turn(G); const F = R.startFight(G); if (!F) continue;
    const res = R.finishFight(G); if (!res.boss) continue;
    (took[G.boss.met] = took[G.boss.met] || []).push(F.B.units.filter(u => u.side === 'A').reduce((s, u) => s + (u.dealt || 0), 0)); (secs[G.boss.met] = secs[G.boss.met] || []).push(F.B.t);
    if (res.boss.broke) broke[G.boss.phase - 1].push(G.boss.met);
  }
  won += !!G.over?.won; met += G.boss.met; left += G.over?.won ? 0 : Boss.health(G); hp += G.over?.won ? R.you(G).hp : 0;
}
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
console.log(`${ID}, ${STAR ? STAR + '-star champion' : 'no champion'}, ${CAREFUL ? 'careful' : 'careless'}: beats it in ${Math.round(100 * won / GAMES)}% of ${GAMES}, ${(met / GAMES).toFixed(1)} meetings, ${(hp / (won || 1)).toFixed(0)} health left when it wins, boss at ${(left / (GAMES - won || 1)).toFixed(0)}% when it doesn't`);
console.log('  bars broken at meeting ' + broke.map(a => `${mean(a).toFixed(1)} (${Math.round(100 * a.length / GAMES)}%)`).join(', ') + ' · damage by meeting ' + Object.values(took).map(a => Math.round(mean(a) / 1000) + 'k').join(' ') + ' · seconds ' + Object.values(secs).map(a => Math.round(mean(a))).join(' '));
