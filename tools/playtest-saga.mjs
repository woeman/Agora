// node tools/playtest-saga.mjs [--games 60] [--map 1|2|3|4|5] [--star 0..4] [--by ibnsina|alghazali|alfarabi] [--cost 3 | --cid peri] [--items 1|0] [--seed 1] [--foes json] [--edge json] [--upkeep 0] [--mid keep|trade|corrupt] [--relic id] [--law id] [--buy 0..4] [--gate balanced|rush|ignore]
// How often a sensible player wins a Saga match. autoTurn (rules.js) is far too weak to judge difficulty by: it wins about 2%.
// This one plays like a person who knows the game: it buys pairs and synergies, saves for interest, levels on time and
// rolls when behind. --items 0 leaves every item in the tray, as someone ignoring them would.
// --star is the champion carried in (0: none). It keeps its stars. --cid picks one champion, otherwise every --cost creature takes turns.
import {byId, TRAITS, traitsOf} from '../bestiary/js/data.js';
import {traitCounts, tierOf} from '../bestiary/js/sim.js';
import {placeArmy, flip, roundOf} from '../bestiary/js/lobby.js';
import {STAR_COPIES} from '../bestiary/js/pool.js';
import * as L from '../bestiary/modes/js/agora/layers.js';
import * as R from '../bestiary/modes/js/agora/rules.js';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : +process.argv[i + 1]; };
const GAMES = arg('games', 60), MAP = arg('map', 2), STAR = arg('star', 1), COST = arg('cost', 3), ITEMS = arg('items', 1), SEED = arg('seed', 1);

const foes = process.argv.indexOf('--foes'); // try other rivals: --foes '{"drops":2}'
if (foes > 0) L.SAGA_FOES[MAP] = JSON.parse(process.argv[foes + 1]);
const edge = process.argv.indexOf('--edge'); if (edge > 0) Object.assign(L.EDGE, JSON.parse(process.argv[edge + 1]));
if (!arg('upkeep', 1)) L.UPKEEP.fill(0);

const worth = u => byId[u.cid].cost * STAR_COPIES[u.star];
// the best team for these places: value plus what each creature lights, one dragon at most
function team(units, lvl, mesoBoost = false) {
  const out = [], left = units.slice(); let used = 0;
  for (;;) {
    const n = traitCounts(out), have = new Set(out.map(u => u.cid)); let best = null, top = -1;
    const mesoNow = out.filter(u => byId[u.cid].realm === 'mesopotamia').length;
    for (const u of left) {
      const d = byId[u.cid]; if (used + (d.dragon ? 2 : 1) > lvl || d.dragon && out.some(x => byId[x.cid].dragon)) continue;
      const lit = have.has(u.cid) ? 0 : traitsOf(d).reduce((s, k) => s + tierOf(k, (n[k] || 0) + 1) - tierOf(k, n[k] || 0), 0);
      const mb = mesoBoost && mesoNow < L.SAGA_GATE.minMeso && d.realm === 'mesopotamia' ? 3 : 0;
      if (worth(u) + 4 * lit + mb > top) { top = worth(u) + 4 * lit + mb; best = u; }
    }
    if (!best) return out; out.push(best); left.splice(left.indexOf(best), 1); used += byId[best.cid].dragon ? 2 : 1;
  }
}
const MID = process.argv.includes('--mid') && process.argv[process.argv.indexOf('--mid') + 1];
const RELIC = process.argv.includes('--relic') && process.argv[process.argv.indexOf('--relic') + 1];
const LAW = process.argv.includes('--law') && process.argv[process.argv.indexOf('--law') + 1];
const BUY_VOTES = process.argv.includes('--buy') ? arg('buy', 0) : null;
const GATE = (process.argv.includes('--gate') && process.argv[process.argv.indexOf('--gate') + 1]) || 'balanced';
function scoreLaw(G, me, x) {
  const units = me.board.length ? me.board : me.bench, my = k => units.filter(u => byId[u.cid].kinds[0] === k).length;
  const hps = R.alive(G).map(q => q.hp), topHp = Math.max(...hps), lowHp = Math.min(...hps);
  switch (x.id) {
    case 'lex_talionis': return me.hp >= G.startHp * .6 && me.streak >= 0 ? 1.8 : -1.5;
    case 'builder_code': return my('guardian') * 1.6 - .4;
    case 'debt_relief': return me.gold >= 20 ? -2.2 : 2.1;
    case 'sumptuary_seal': return units.filter(u => byId[u.cid].cost === 2).length * 1.1 - units.filter(u => byId[u.cid].cost >= 4).length * 1.3;
    case 'silver_levy': return me.hp === lowHp && lowHp < topHp ? 2.8 : me.hp === topHp && lowHp < topHp ? -2.4 : .3;
    case 'blood_price': return me.streak > 0 ? 2.2 : me.streak < 0 ? -2.0 : .1;
    case 'river_ordeal': return (my('trickster') + units.filter(u => ['sorcerer', 'hexer', 'mystic'].includes(byId[u.cid].role)).length) * .9 - my('guardian') * .7;
    case 'marsh_peace': return me.hp < G.startHp * .55 ? 2.3 : me.gold > 25 ? .4 : -1.1;
    case 'open_market': return me.lvl >= 6 || me.gold < 20 ? 1.4 : -1.0;
  }
  return 0;
}
function turn(G) {
  const me = R.you(G); let guard = 0;
  while (G.pending.length && guard++ < 10) {
    const q = G.pending[0];
    if (q.kind === 'carousel') R.answer(G, 0);
    else if (q.kind === 'midpoint') R.answer(G, MID && q.options.includes(MID) ? MID : q.options[0]);
    else if (q.kind === 'relic') {
      const hasMeso = [...me.board, ...me.bench].some(u => byId[u.cid].realm === 'mesopotamia');
      const want = RELIC && q.options.includes(RELIC) ? RELIC
        : q.options.find(id => id !== 'tablet' || hasMeso) || q.options[0];
      R.answer(G, want);
    } else if (q.kind === 'senate') {
      const forced = LAW ? q.options.findIndex(o => o.id === LAW) : -1;
      const ranked = q.options.map((x, i) => [scoreLaw(G, me, x), i]).sort((a, b) => b[0] - a[0]);
      const pick = forced >= 0 ? forced : ranked[0][1];
      const gap = ranked[0][0] - ranked[1][0];
      const spare = Math.max(0, R.spendable(G) - (R.stageOf(G) <= 2 ? 6 : 12));
      let buy = 0;
      if (BUY_VOTES != null) {
        while (buy < BUY_VOTES && R.extraVoteCost(G, buy) != null && R.extraVotesTotal(G, buy + 1) <= R.spendable(G)) buy++;
      } else {
        const wantBuy = forced >= 0 ? 2 : gap >= 1.8 ? 2 : gap >= .9 ? 1 : 0;
        while (buy < wantBuy && R.extraVoteCost(G, buy) != null && R.extraVotesTotal(G, buy + 1) <= spare) buy++;
      }
      R.answer(G, {law: pick, buy, move: R.moveReady(G) && (forced >= 0 || ranked[0][0] >= 1.2)});
    } else R.answer(G, q.options[0]);
  }
  const st = R.stageOf(G), own = () => [...me.board, ...me.bench], low = me.hp < 25, xc = R.xpCost(G), rc = R.rollCost(G, me);
  const want = cid => { const d = byId[cid], n = own().filter(u => u.cid === cid && u.star < 3).length, tc = traitCounts(team(own(), me.lvl));
    const needMeso = G.setup.sagaMap === 5 && GATE === 'balanced' && G.wonders.ishtargate.by == null && d.realm === 'mesopotamia' && own().filter(u => byId[u.cid].realm === 'mesopotamia').length < 2;
    return n || needMeso || d.cost >= 4 || own().length < me.lvl + 1 || traitsOf(d).some(k => tc[k] && TRAITS[k]?.th.some(t => t === tc[k] + 1)); };
  const shop = () => { for (let i = 0; i < me.shop.length; i++) if (me.shop[i] && want(me.shop[i])) {
    if (me.bench.length >= R.BENCH) { const keep = new Set(team(own(), me.lvl)), w = me.bench.filter(u => !keep.has(u) && !R.isCarried(u)).sort((a, b) => worth(a) - worth(b))[0]; if (w) R.sell(G, w.uid); }
    R.buy(G, i); } };
  const goal = [0, 3, 5, 6, 7, 8, 9, 9][Math.min(st + 1, 7)], floor = low ? 0 : st <= 2 ? 10 : st === 3 ? 30 : 20;
  // Saga V 'rush' strategy: hoard and dump every spendable coin into the Ishtar Gate (buying Mesopotamians first if needed)
  const rushing = G.setup.sagaMap === 5 && GATE === 'rush' && G.wonders.ishtargate.by == null;
  if (rushing) {
    if (R.mesoCount(G, me) < L.SAGA_GATE.minMeso) {
      for (let i = 0; i < me.shop.length; i++) if (me.shop[i] && byId[me.shop[i]].realm === 'mesopotamia') R.buy(G, i);
      const all0 = own(), mesos = all0.filter(u => byId[u.cid].realm === 'mesopotamia').slice(0, 2);
      const rest = team(all0.filter(u => !mesos.includes(u)), Math.max(0, me.lvl - mesos.length));
      const pick0 = [...mesos, ...rest], spots0 = flip(placeArmy(pick0.map(u => ({cid: u.cid, uid: u.uid}))));
      for (const u of all0) { delete u.c; delete u.r; }
      me.board = pick0; me.bench = all0.filter(u => !pick0.includes(u)).slice(0, R.BENCH);
      for (const s of spots0) Object.assign(pick0.find(u => u.uid === s.uid), {c: s.c, r: s.r});
    }
    if (!R.gateReason(G, me) && R.spendable(G) >= 2) R.layStone(G, L.SAGA_GATE.id, R.spendable(G));
  }
  // Saga V 'balanced' strategy: build steadily from spare gold when fielding 2+ Mesopotamians without starving the army
  const wantGate = G.setup.sagaMap === 5 && GATE === 'balanced' && G.wonders.ishtargate.by == null && me.hp >= 22;
  const buildBalanced = () => {
    if (!wantGate) return;
    const allNow = own(), pickNow = team(allNow, me.lvl, true);
    const mesos = pickNow.filter(u => byId[u.cid].realm === 'mesopotamia').length;
    if (mesos < L.SAGA_GATE.minMeso) return;
    me.board = pickNow; me.bench = allNow.filter(u => !pickNow.includes(u)).slice(0, R.BENCH);
    const W = G.wonders.ishtargate, mine = W.prog[me.id] || 0, rem = R.wonderCost(G, L.SAGA_GATE.id) - mine, spare = R.spendable(G);
    if (rem <= spare && rem <= 10) R.layStone(G, L.SAGA_GATE.id, rem);
    else if (st >= 2 && spare >= 8) R.layStone(G, L.SAGA_GATE.id, 2);
  };
  if (!rushing) {
    while (me.lvl < goal && R.spendable(G) >= xc + (st >= 3 && !low ? 10 : 0) && R.buyXP(G));
    buildBalanced();
    shop();
    for (let i = 0; i < 8 && me.gold - rc >= floor && R.spendable(G) >= rc && (st >= 3 || low); i++) { R.roll(G); shop(); }
    buildBalanced();
  }
  // field the team, tanks in front and archers behind, exactly as rivals do
  const all = own(), pick = team(all, me.lvl, wantGate), spots = flip(placeArmy(pick.map(u => ({cid: u.cid, uid: u.uid}))));
  for (const u of all) { delete u.c; delete u.r; }
  me.board = pick; me.bench = all.filter(u => !pick.includes(u)).slice(0, R.BENCH);
  for (const s of spots) Object.assign(pick.find(u => u.uid === s.uid), {c: s.c, r: s.r});
  if (ITEMS) for (const u of pick.slice().sort((a, b) => worth(b) - worth(a))) for (let i = me.tray.length - 1; i >= 0; i--) R.giveItemTo(G, i, u.uid);
  if (G.on.mythic) for (const r of me.relics) {
    const holder = pick.filter(u => !R.relicReason(G, r.id, u)).sort((a, b) => worth(b) - worth(a))[0];
    if (holder && r.uid !== holder.uid) R.equipRelic(G, r.id, holder.uid);
  }
}
const BY = process.argv.includes('--by') && process.argv[process.argv.indexOf('--by') + 1], entered = [], theirs = [];
let rivalSeats = 0;
const CID = process.argv.includes('--cid') && process.argv[process.argv.indexOf('--cid') + 1];
let won = 0, place = 0, rounds = 0, hp = 0, gateMine = 0, gateFoe = 0, gateAt = [];
const shopping = R.regionPool('mideast').filter(c => c.cost === COST);
const MAP_LAYERS = {1: ['scholarly', 'water'], 2: ['divine'], 3: ['mythic'], 4: ['political'], 5: ['monumental']};
for (let g = 0; g < GAMES; g++) {
  const G = R.newGame({layers: MAP_LAYERS[MAP] || ['divine'], region: 'mideast', quick: true, saga: true, sundering: MAP === 1, sagaMap: MAP > 1 ? MAP : undefined,
    seed: SEED * 1e5 + g * 31, ...(STAR && MAP > 1 ? {carry: {cid: CID || shopping[g % shopping.length].id, star: STAR, scars: Math.min(L.SCAR_MAX, Math.max(1, STAR - 1)), by: BY || Object.keys(L.ENTRY)[g % 3]}} : {})});
  for (let i = 0; i < 80 && !G.over; i++) { turn(G); if (R.startFight(G)) R.finishFight(G); }
  if (R.you(G).carry) { if (R.you(G).entered) entered.push(R.you(G).entered); for (const p of G.players.slice(1)) { rivalSeats++; if (p.entered) theirs.push(p.entered); } }
  if (MAP === 5) { const by = G.wonders.ishtargate.by; if (by === 0) gateMine++; else if (by != null) gateFoe++; if (by != null && G.gateFinished) gateAt.push(G.gateFinished.round); }
  won += !!G.over?.won; place += G.over?.place || 4; rounds += G.round; hp += R.you(G).hp;
}
const mid = a => { const s = a.slice().sort((x, y) => x - y), r = s[s.length >> 1]; return r ? roundOf(r).label : 'never'; };
if (entered.length || rivalSeats) console.log(`  yours entered in ${Math.round(100 * entered.length / GAMES)}% of matches, half of them by ${mid(entered)}; rivals' in ${Math.round(100 * theirs.length / rivalSeats)}%, by ${mid(theirs)}`);
if (MAP === 5) {
  const mid = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? roundOf(s[s.length >> 1]).label : 'never'; };
  console.log(`  gate (${GATE}): finished by you in ${Math.round(100 * gateMine / GAMES)}%, by a rival in ${Math.round(100 * gateFoe / GAMES)}%, by anyone in ${Math.round(100 * (gateMine + gateFoe) / GAMES)}%, half of finishes by ${mid(gateAt)}`);
}
console.log(`map ${MAP}, ${STAR && MAP > 1 ? `${CID || 'a ' + COST + '-cost'} at ${STAR} star` : 'no champion'}, ${ITEMS ? 'items used' : 'items ignored'}: wins ${Math.round(100 * won / GAMES)}% of ${GAMES}, average place ${(place / GAMES).toFixed(2)}, ${(rounds / GAMES).toFixed(1)} rounds, ${(hp / GAMES).toFixed(0)} health left`);
