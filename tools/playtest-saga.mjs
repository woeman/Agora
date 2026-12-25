// node tools/playtest-saga.mjs [--games 60] [--map 1..11] [--layer 1|0] [--star 0..4] [--by ibnsina|alghazali|alfarabi] [--cost 3 | --cid peri] [--items 1|0] [--seed 1] [--foes json] [--edge json] [--upkeep 0] [--tune '{"simurgh":{"atkMul":0.8}}']
// How often a sensible player wins a Saga match. autoTurn (rules.js) is far too weak to judge difficulty by: it wins about 2%.
// This one plays like a person who knows the game: it buys pairs and synergies, saves for interest, levels on time and
// rolls when behind. --items 0 leaves every item in the tray, as someone ignoring them would.
// --star is the champion carried in (0: none). It keeps its stars. --cid picks one champion, otherwise every --cost creature takes turns.
import {byId, TRAITS, traitsOf} from '../bestiary/js/data.js';
import {traitCounts, tierOf} from '../bestiary/js/sim.js';
import {placeArmy, flip, roundOf} from '../bestiary/js/lobby.js';
import {STAR_COPIES} from '../bestiary/js/pool.js';
import {encounter, regionOf} from '../bestiary/modes/js/saga-progress.js';
import * as L from '../bestiary/modes/js/agora/layers.js';
import * as R from '../bestiary/modes/js/agora/rules.js';
import {applyTune} from './creature-tune.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : +process.argv[i + 1]; };
const GAMES = arg('games', 60), MAP = arg('map', 2), STAR = arg('star', 1), COST = arg('cost', 3), ITEMS = arg('items', 1), SEED = arg('seed', 1);
const LAYER = arg('layer', 1); // 0: ignore what the encounter teaches (no trade, no votes bought, no bricks)

const foes = process.argv.indexOf('--foes'); // try other rivals: --foes '{"drops":2}'
if (foes > 0) L.SAGA_FOES[MAP] = JSON.parse(process.argv[foes + 1]);
const edge = process.argv.indexOf('--edge'); if (edge > 0) Object.assign(L.EDGE, JSON.parse(process.argv[edge + 1]));
applyTune();
const pool = process.argv.indexOf('--pool'); if (pool > 0) Object.assign(L.POOL, JSON.parse(process.argv[pool + 1])); // --pool '{"heal":0.02}'
const tomb = process.argv.indexOf('--tomb'); if (tomb > 0) Object.assign(L.TOMB, JSON.parse(process.argv[tomb + 1])); // --tomb '{"bots":0.4}'
const mats = process.argv.indexOf('--mats'); if (mats > 0) Object.assign(L.MATS, JSON.parse(process.argv[mats + 1])); // --mats '{"under":3}'
if (arg('gate', 0)) L.LAST_GATE.cost = arg('gate', 0);
const fo = process.argv.indexOf('--drops'); if (fo > 0) L.SAGA_FOES[MAP].drops = +process.argv[fo + 1];
const hor = process.argv.indexOf('--horizon'); if (hor > 0) Object.assign(L.HORIZON, JSON.parse(process.argv[hor + 1])); // --horizon '{"last":30}'
const fin = process.argv.indexOf('--finale'); if (fin > 0) Object.assign(L.FINALE, JSON.parse(process.argv[fin + 1])); // --finale '{"last":30}'
if (!arg('upkeep', 1)) L.UPKEEP.fill(0);

const worth = u => byId[u.cid].cost * STAR_COPIES[u.star];
// the best team for these places: value plus what each creature lights, one dragon at most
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
// the Salt Road: leave what the team can do without, take a pile that beats selling it, then pay the usual price for something useful
const trades = {left: 0, sold: 0, over: 0, bids: 0, got: 0};
function market(G, q) {
  const me = R.you(G), all = [...me.board, ...me.bench], keep = new Set(team(all, me.lvl));
  if (!LAYER) return R.answer(G, 'none');
  if (q.step === 'leave') { const u = all.filter(u => !keep.has(u) && R.canLeave(u)).sort((a, b) => worth(b) - worth(a))[0]; if (u) trades.left++; return R.answer(G, u ? u.uid : 'none'); }
  if (q.step === 'offers') {
    const u = all.find(x => x.uid === q.uid), top = q.options.map((o, i) => ({i, ...o})).sort((a, b) => b.gold - a.gold)[0], pair = all.filter(x => x.cid === u.cid && x.star === u.star).length > 1;
    if (!top || top.gold < R.sellValue(G, u) * (pair ? 1.5 : 1)) return R.answer(G, 'keep'); trades.sold++; trades.over += top.gold - R.sellValue(G, u); return R.answer(G, top.i);
  }
  if (q.put) { const o = q.mats[q.put.i]; if (o.usual + 1 > R.spendable(G)) return R.answer(G, 'none'); if (R.answer(G, {i: q.put.i, gold: o.usual + 1}) && G.lastTrade?.ok) trades.got++; if (G.pending[0] === q) R.answer(G, 'none'); return; }
  const n = traitCounts(team(all, me.lvl)), score = o => byId[o.cid].cost + 4 * all.filter(u => u.cid === o.cid && u.star === 1).length + traitsOf(byId[o.cid]).filter(k => TRAITS[k]?.th.some(t => t === (n[k] || 0) + 1)).length * 2;
  const best = q.mats.map((o, i) => ({i, o, s: score(o)})).filter(x => x.o.usual <= R.spendable(G) && R.hasRoom(me, x.o.cid) && x.s >= 5).sort((a, b) => b.s - a.s)[0];
  if (!best) return R.answer(G, 'none');
  trades.bids++; R.answer(G, {i: best.i, gold: best.o.usual}); if (G.pending[0] !== q && G.lastTrade?.ok) trades.got++;
}
function turn(G) {
  const me = R.you(G); let guard = 0;
  while (G.pending.length && guard++ < 10) { const q = G.pending[0]; if (q.kind === 'mat') { market(G, q); continue; } R.answer(G, q.kind === 'carousel' ? 0
    : q.kind === 'senate' ? (LAYER ? {law: 0, buy: me.gold >= 20 ? 1 : 0, bribe: false, move: R.moveReady(G)} : {law: null})
    : q.kind === 'bargain' ? (LAYER && me.hp > 30 ? q.options[0] : 'refuse') : q.kind === 'labour' && !LAYER ? 'wages' : q.options[0]); }
  const st = R.stageOf(G), own = () => [...me.board, ...me.bench], low = me.hp < 25;
  const want = cid => { const d = byId[cid], n = own().filter(u => u.cid === cid && u.star < 3).length, tc = traitCounts(team(own(), me.lvl));
    return n || d.cost >= 4 || own().length < me.lvl + 1 || traitsOf(d).some(k => tc[k] && TRAITS[k]?.th.some(t => t === tc[k] + 1)); };
  const shop = () => { for (let i = 0; i < me.shop.length; i++) if (me.shop[i] && want(me.shop[i])) {
    if (me.bench.length >= R.BENCH) { const keep = new Set(team(own(), me.lvl)), w = me.bench.filter(u => !keep.has(u) && !R.isCarried(u)).sort((a, b) => worth(a) - worth(b))[0]; if (w) R.sell(G, w.uid); }
    R.buy(G, i); } };
  const goal = [0, 3, 5, 6, 7, 8, 9, 9][Math.min(st + 1, 7)], floor = low ? 0 : st <= 2 ? 10 : st === 3 ? 30 : 20;
  while (me.lvl < goal && me.gold >= 4 + (st >= 3 && !low ? 10 : 0) && R.buyXP(G));
  shop();
  if ((MAP === 5 || MAP === 6 && st === 5) && LAYER) for (let w; (w = R.openCourse(G)) && R.spendable(G) >= (MAP === 6 ? 2 : Math.max(floor, 10) + 2) && R.layStone(G, w.id, 2););
  for (let i = 0; i < 8 && me.gold - 2 >= floor && (st >= 3 || low); i++) { R.roll(G); shop(); }
  // --bury n: seal the best creature the team can spare, or failing that one of its n least worth. 0: never
  if (G.on.tomb && arg('bury', 1) && !me.tomb) {
    const t = team(own(), me.lvl), u = [...own().filter(u => !t.includes(u)), ...t.sort((a, b) => worth(a) - worth(b)).slice(0, arg('bury', 1) - 1)].filter(u => worth(u) >= arg('least', 1) && !R.tombReason(G, me, u.uid)).sort((a, b) => worth(b) - worth(a))[0];
    if (u && R.bury(G, u.uid)) tombs.sealed++;
  }
  // field the team, tanks in front and archers behind, exactly as rivals do
  if (G.on.walls && arg('build', 1)) { me.board = me.board.splice(0).filter(u => { delete u.c; me.bench.push(u); return false; }); while (me.stones > 0) { const at = L.WALL_PLANS[0].find(([c, r]) => !R.wallReason(G, me, c, r)); if (!at) break; R.layWall(G, ...at); } }
  const all = own(), pick = team(all, me.lvl), placed = placeArmy(pick.map(u => ({cid: u.cid, star: u.star, uid: u.uid}))), spots = flip(LAYER || G.on.oasis || G.on.walls ? R.onGround(G, me, placed) : placed);
  for (const u of all) { delete u.c; delete u.r; }
  me.board = pick; me.bench = all.filter(u => !pick.includes(u)).slice(0, R.BENCH);
  for (const s of spots) Object.assign(pick.find(u => u.uid === s.uid), {c: s.c, r: s.r});
  // the line is yours: the front row steps forward. It is theirs: whoever stood there steps back
  const top = R.frontRow(G), open = (c, r) => !R.solidAt(G, me, c, r) && !pick.some(x => x.c === c && x.r === r);
  for (const u of pick) if (top < 4 && u.r === 4 && open(u.c, 3) && LAYER) u.r = 3; else if (u.r < top) for (let r = top; r < 8 && u.r < top; r++) for (const c of [u.c, 3, 2, 4, 1, 5, 0, 6]) if (open(c, r)) { u.c = c; u.r = r; break; }
  // --drink n: a keeper who brings up to n from the back rows down to the water before every fight
  if (G.on.oasis) for (const u of pick.filter(u => !L.isBank(u.c, u.r)).sort((a, b) => b.r - a.r).slice(0, arg('drink', 0))) { const s = L.POOL.shore.map(f => [f.c, f.r]).find(([c, r]) => !pick.some(x => x.c === c && x.r === r)); if (s) [u.c, u.r] = s; }
  if (ITEMS) for (const u of pick.slice().sort((a, b) => worth(b) - worth(a))) for (let i = me.tray.length - 1; i >= 0; i--) R.giveItemTo(G, i, u.uid);
}
const BY = process.argv.includes('--by') && process.argv[process.argv.indexOf('--by') + 1], entered = [], theirs = [];
let rivalSeats = 0;
const CID = process.argv.includes('--cid') && process.argv[process.argv.indexOf('--cid') + 1];
const acts = [0, 0, 0, 0, 0, 0], gate = [0, 0, 0], gateWon = [0, 0, 0]; let duel = 0, duelLen = 0; // the finale only
let held = 0, theirsHeld = 0; // the Black Land: fields when the match ends
const tombs = {sealed: 0, risen: 0, robbed: 0, robberies: 0, gold: 0};
let heirBest = 0; const lines = [0, 0, 0]; // the Horizon: rounds with the line on your ground, in the middle, on theirs
let stood = 0, theyStood = 0;
const water = {n: 0, t: 0, mine: 0, theirs: 0, none: 0, A: 0, B: 0};
let won = 0, place = 0, rounds = 0, hp = 0;
const REGION = regionOf(encounter(MAP)), shopping = R.regionPool(REGION).filter(c => c.cost === COST);
for (let g = 0; g < GAMES; g++) {
  const G = R.newGame({layers: encounter(MAP).layers, region: REGION, quick: true, saga: true, sundering: MAP === 1, sagaMap: MAP > 1 ? MAP : undefined,
    seed: SEED * 1e5 + g * 31, ...(STAR && MAP > 1 ? {carry: {cid: CID || shopping[g % shopping.length].id, star: STAR, scars: Math.min(3, Math.max(1, STAR - 1)), by: BY || Object.keys(L.ENTRY)[g % 3]}} : {})});
  for (let i = 0; i < 80 && !G.over; i++) { turn(G); const F = R.startFight(G); if (!F) continue; const end = R.finishFight(G); if (end?.robbery) tombs.robbed++; if (G.on.line && F.opp != null) { lines[R.lineOf(G) + 1]++; } if (end?.robbed) { tombs.robberies++; tombs.gold += end.robbed.gold; } const w = F.B.water; if (w) { water.n++; water.t += F.B.t; water.mine += w.held.A; water.theirs += w.held.B; water.none += F.B.t - w.held.A - w.held.B; water.A += w.healed.A; water.B += w.healed.B; } }
  if (R.you(G).carry) { if (R.you(G).entered) entered.push(R.you(G).entered); for (const p of G.players.slice(1)) { rivalSeats++; if (p.entered) theirs.push(p.entered); } }
  if (MAP === 6) { const by = G.wonders['gate-last'].by; acts[R.stageOf(G)]++; duel += G.lastStand ? 1 : 0; duelLen += G.lastStand ? G.round - G.lastStand : 0; gate[by == null ? 2 : by ? 1 : 0]++; gateWon[by == null ? 2 : by ? 1 : 0] += !!G.over?.won; }
  if (MAP === 12) { acts[R.stageOf(G)]++; duel += G.lastStand ? 1 : 0; duelLen += G.lastStand ? G.round - G.lastStand : 0; }
  if (G.on.fields) { held += (R.you(G).fields || []).length; theirsHeld += Math.max(...G.players.slice(1).map(p => (p.fields || []).length)); }
  if (G.on.walls) { stood += (R.you(G).walls || []).length; theyStood += G.players.slice(1).reduce((n, p) => n + (p.walls || []).length, 0) / 3; }
  tombs.risen += (G.risen || []).length;
  won += !!G.over?.won; if (MAP === 12 && !G.over?.won) { const w = G.players.slice(1).sort((a, b) => b.hp - a.hp)[0]; if (w.other) heirBest++; } place += G.over?.place || 4; rounds += G.round; hp += R.you(G).hp;
}

const mid = a => { const s = a.slice().sort((x, y) => x - y), r = s[s.length >> 1]; return r ? (MAP === 6 || MAP === 12 ? L.finaleRound(r) : roundOf(r)).label : 'never'; };
if (entered.length || rivalSeats) console.log(`  yours entered in ${Math.round(100 * entered.length / GAMES)}% of matches, half of them by ${mid(entered)}; rivals' in ${Math.round(100 * theirs.length / rivalSeats)}%, by ${mid(theirs)}`);
console.log(`map ${MAP}, ${STAR && MAP > 1 ? `${CID || 'a ' + COST + '-cost'} at ${STAR} star` : 'no champion'}, ${ITEMS ? 'items used' : 'items ignored'}: wins ${Math.round(100 * won / GAMES)}% of ${GAMES}, average place ${(place / GAMES).toFixed(2)}, ${(rounds / GAMES).toFixed(1)} rounds, ${(hp / GAMES).toFixed(0)} health left`);
if (MAP === 6) console.log(`  ended in act I to V: ${acts.slice(1).join(' ')} · last duel in ${duel}, about ${(duelLen / (duel || 1)).toFixed(1)} rounds · gate yours ${gate[0]} (won ${gateWon[0]}), a rival's ${gate[1]} (won ${gateWon[1]}), nobody's ${gate[2]} (won ${gateWon[2]})`);
if (MAP === 12) console.log(`  ended in act I to V: ${acts.slice(1).join(' ')} · last duel in ${duel}, about ${(duelLen / (duel || 1)).toFixed(1)} rounds · the Heir led ${heirBest} of the lost · after a fight the line is yours ${lines[2]}, level ${lines[1]}, theirs ${lines[0]} · ${(tombs.sealed / GAMES).toFixed(1)} buried, ${(tombs.risen / GAMES).toFixed(1)} back`);
if (MAP === 7) console.log(`  fields at the end: yours ${(held / GAMES).toFixed(1)}, the best rival's ${(theirsHeld / GAMES).toFixed(1)}`);
if (MAP === 8) console.log(`  a match: ${(trades.left / GAMES).toFixed(1)} left on the mat, ${(trades.sold / GAMES).toFixed(1)} sold for ${(trades.over / (trades.sold || 1)).toFixed(1)} over the shop's price; ${(trades.bids / GAMES).toFixed(1)} bids, ${(trades.got / GAMES).toFixed(1)} bought`);
if (MAP === 9) console.log(`  a fight: you hold the water ${Math.round(100 * water.mine / water.t)}% of the time, they do ${Math.round(100 * water.theirs / water.t)}%, nobody ${Math.round(100 * water.none / water.t)}%; it gives you ${Math.round(water.A / water.n)} health and them ${Math.round(water.B / water.n)}`);
if (MAP === 10) console.log(`  walls at the end: yours ${(stood / GAMES).toFixed(1)}, a rival's ${(theyStood / GAMES).toFixed(1)}`);
if (MAP === 11) console.log(`  a match: ${(tombs.sealed / GAMES).toFixed(1)} buried, ${(tombs.risen / GAMES).toFixed(1)} back a star higher, ${(tombs.robbed / GAMES).toFixed(1)} robbed; you robbed ${(tombs.robberies / GAMES).toFixed(1)} for ${(tombs.gold / (tombs.robberies || 1)).toFixed(1)} gold each`);
