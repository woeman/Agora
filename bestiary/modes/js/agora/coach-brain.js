// =====================================================================
// AGORA · SOCRATES THE COACH, his brain. Pure: no DOM, so tools/test-coach.mjs plays whole matches with it.
// plan() looks at the match and names ONE next move with the reasons for it; perform() makes that move through
// the game's own verbs. coach.js shows the move and coach-words.js says it.
//
// He only knows what a player may know: the shop, the purse and the rivals' boards (the Rivals panel shows them).
// He never looks at the dice to come. His odds are honest: he fights the next round many times over with seeds of
// his own, against every rival you could meet, and counts.
//
// plan() is a generator that yields between fights, so the page can spread the thinking over many frames.
// =====================================================================
import * as R from './rules.js';
import * as L from './layers.js';
import {byId, TRAITS, traitsOf, MAXLVL} from '../../../js/data.js';
import {traitCounts, tierOf, rng, COLS, ROWS, HALF} from '../../../js/sim.js';
import {placeArmy, flip} from '../../../js/lobby.js';
import {STAR_COPIES} from '../../../js/pool.js';
import {usesFor, applyUse} from './equipment.js';

const worth = u => byId[u.cid].cost * STAR_COPIES[u.star];
const width = u => byId[u.cid].dragon ? 2 : 1;
const own = p => [...p.board, ...p.bench];
const LEVEL_BY_STAGE = [0, 3, 5, 6, 7, 8, 9, 9]; // the level to stand at in the stage after this one
const ROLLS = 8, STONES = 6;

// what he remembers from one move to the next. Everything but `calm` is forgotten when the round changes.
export const newMemo = () => ({round: -1});
function remember(G, memo) {
  if (memo.round !== G.round || memo.seed !== G.seed) Object.assign(memo, {round: G.round, seed: G.seed, rolls: 0, stones: 0, refused: new Set(), team: null});
  return memo;
}
export const refuse = (G, memo, move) => remember(G, memo).refused.add(move.key);

// ------------------------------------------------------------------ the fights in his head
function imagine(G) {
  const copy = JSON.parse(JSON.stringify({...G, R: null, pending: [], fight: null, report: null, history: null, log: []}));
  copy.R = rng(1); return copy;
}
// who the next fight could be against (rules.js startFight never repeats the last two while there is a choice)
export function possibleFoes(G) {
  if (R.roundAt(G).kind !== 'pvp') return R.rivals(G);
  const live = R.rivals(G), fresh = live.filter(p => !(R.you(G).recent || []).includes(p.id));
  return fresh.length ? fresh : live;
}
const specs = board => board.map(u => ({cid: u.cid, star: u.star, c: u.c, r: u.r, items: u.items, uid0: u.uid}));
// How often this board wins, 0 to 1. change(copy) may alter the imagined match first. A draw counts half.
function* odds(G, board, tries, change) {
  const g = imagine(G), me = R.you(g); me.board = board.map(u => ({...u}));
  if (change) change(g, me);
  const foes = possibleFoes(g).slice(0, 4), armies = foes.map(p => R.armyOf(g, p));
  let won = 0, n = 0;
  for (let t = 0; t < tries; t++) for (let f = 0; f < foes.length; f++) {
    if (!armies[f].length) { won++; n++; continue; }
    const B = R.makeBattle(g, me, specs(me.board), foes[f], armies[f], 7907 * (t + 1) + 31 * foes[f].id);
    for (let k = 0; !B.over && k < 2000; k++) B.step(.05);
    won += B.winner === 'A' ? 1 : B.winner === 'B' ? 0 : .5; n++;
    yield;
  }
  return {p: n ? won / n : 1, n};
}

// ------------------------------------------------------------------ choosing a team
function lights(out, d) {
  if (out.some(u => u.cid === d.id)) return 0;
  const n = traitCounts(out);
  return traitsOf(d).reduce((s, k) => { const add = d.dragon && k === d.realm ? 3 : 1; return s + tierOf(k, (n[k] || 0) + add) - tierOf(k, n[k] || 0); }, 0);
}
// the best team for these places: what each creature cost, plus `weight` for every bonus it lights; one dragon at most
export function pickTeam(units, places, weight = 4) {
  const out = [], rest = units.slice(); let used = 0;
  for (;;) {
    let best = null, top = -1;
    for (const u of rest) {
      const d = byId[u.cid]; if (used + width(u) > places || d.dragon && out.some(x => byId[x.cid].dragon)) continue;
      const score = worth(u) + weight * lights(out, d) + (R.isCarried(u) ? 6 : 0) + u.items.length * .5;
      if (score > top) { top = score; best = u; }
    }
    if (!best) return out; out.push(best); rest.splice(rest.indexOf(best), 1); used += width(best);
  }
}
const sameTeam = (a, b) => a.length === b.length && a.every(u => b.includes(u));
const tough = u => { const d = byId[u.cid]; return (d.kinds[0] === 'guardian' ? 100 : 0) + (d.role === 'bulwark' || d.role === 'juggernaut' ? 50 : 0) + worth(u); };
// a few sensible ways to stand the same team: across the middle, gathered on one side, or with the archers in a corner
function formations(G, team) {
  const list = team.slice().sort((a, b) => tough(b) - tough(a)).map(u => ({cid: u.cid, star: u.star, uid: u.uid}));
  const base = flip(R.onGround(G, R.you(G), placeArmy(list))), top = R.frontRow(G);
  // the Horizon: the front row steps up to the line, or back from it
  if (top !== HALF) for (const s of base.filter(s => s.r === HALF && (top > HALF || byId[s.cid].range < 2))) {
    const free = (c, r) => !R.solidAt(G, R.you(G), c, r) && !base.some(x => x !== s && x.c === c && x.r === r);
    find: for (let r = top; r < ROWS; r++) for (const c of [...Array(COLS).keys()].sort((a, b) => Math.abs(a - s.c) - Math.abs(b - s.c))) if (free(c, r)) { s.c = c; s.r = r; break find; }
  }
  const shifted = by => { // whole rows slid sideways as far as they go
    const out = base.map(s => ({...s}));
    for (let r = top; r < ROWS; r++) {
      const row = out.filter(s => s.r === r).sort((a, b) => a.c - b.c);
      if (by(r) < 0) row.forEach((s, i) => { s.c = i; }); else if (by(r) > 0) row.forEach((s, i) => { s.c = COLS - row.length + i; });
    }
    return out;
  };
  const back = r => r >= HALF + 2;
  return [base, shifted(() => -1), shifted(() => 1), shifted(r => back(r) ? -1 : 0), shifted(r => back(r) ? 1 : 0)];
}
const standing = (team, spots) => spots.map(s => ({...team.find(u => u.uid === s.uid), c: s.c, r: s.r}));

function* bestBoard(G, memo) {
  const me = R.you(G), all = own(me);
  const sign = [me.lvl, me.hp, ...all.map(u => `${u.uid}.${u.star}.${u.items.join('/')}`).sort()].join('|');
  if (memo.team?.sign === sign) return memo.team;
  const teams = [];
  for (const w of [4, 1, 8]) { const t = pickTeam(all, me.lvl, w); if (!teams.some(x => sameTeam(x, t))) teams.push(t); }
  // the same team with one place changed, for the reserves that come closest
  const first = teams[0], idle = all.filter(u => !first.includes(u)).sort((a, b) => worth(b) - worth(a)).slice(0, 3);
  for (const u of idle) for (const x of first.slice().sort((a, b) => worth(a) - worth(b)).slice(0, 2)) {
    const t = first.map(y => y === x ? u : y);
    if (t.reduce((s, y) => s + width(y), 0) <= me.lvl && t.filter(y => byId[y.cid].dragon).length < 2 && !(R.isCarried(x))) teams.push(t);
  }
  const pvp = R.roundAt(G).kind === 'pvp', tries = [];
  for (const [i, team] of teams.slice(0, 7).entries()) {
    const ways = formations(G, team);
    for (const spots of pvp ? ways.slice(0, i ? 1 : 5) : i ? [] : ways.slice(0, 1)) tries.push({team, spots, p: 1, n: 0});
  }
  const full = R.places(me) >= Math.min(me.lvl, all.reduce((s, u) => s + width(u), 0));
  const now = me.board.length && full ? {team: me.board.slice(), spots: me.board.map(u => ({uid: u.uid, c: u.c, r: u.r})), p: 1, n: 0, now: true} : null;
  if (now) tries.push(now);
  if (pvp) {
    for (const t of tries) Object.assign(t, yield* odds(G, standing(t.team, t.spots), 3));
    // the best few again, more carefully, and the winner's team in its other formations
    tries.sort((a, b) => b.p - a.p);
    const lead = tries[0]; if (lead.team !== teams[0] && !lead.now) for (const spots of formations(G, lead.team).slice(1)) { const t = {team: lead.team, spots}; Object.assign(t, yield* odds(G, standing(t.team, t.spots), 3)); tries.push(t); }
    tries.sort((a, b) => b.p - a.p);
    const last = [...new Set([...tries.slice(0, 4), ...(now ? [now] : [])])];
    for (const t of last) Object.assign(t, yield* odds(G, standing(t.team, t.spots), 10));
    last.sort((a, b) => b.p - a.p);
    // a rearrangement has to earn the trouble
    const pick = now && last[0].p - now.p < .06 ? now : last[0];
    return memo.team = {sign, ...pick, was: now ? now.p : null};
  }
  return memo.team = {sign, ...(now || tries[0]), was: null, p: null};
}

// ------------------------------------------------------------------ is this creature worth having?
// Returns why, or null: 'third' (makes a star), 'light' (lights a bonus), 'body' (an empty place), 'pair', 'dear' (4 gold up)
export function wants(G, cid, team = null) {
  const me = R.you(G), d = byId[cid], all = own(me), same = all.filter(u => u.cid === cid && u.star < 3);
  if (d.dragon && all.some(u => byId[u.cid].dragon) && !same.length) return null;
  if (same.filter(u => u.star === 1).length >= 2) return {k: 'third', star: same.filter(u => u.star === 2).length >= 2 ? 3 : 2};
  team = team || pickTeam(all, me.lvl); const n = traitCounts(team);
  if (!team.some(u => u.cid === cid)) for (const k of traitsOf(d)) if (n[k] && TRAITS[k].th.includes(n[k] + 1)) return {k: 'light', trait: k, n: n[k] + 1};
  if (all.length < me.lvl) return {k: 'body'};
  if (same.length) return {k: 'pair', have: same.reduce((s, u) => s + STAR_COPIES[u.star], 0)};
  if (d.cost >= 4) return {k: 'dear'};
  return all.length < me.lvl + 1 ? {k: 'spare'} : null;
}
const KEEN = {third: 6, light: 5, dear: 4, body: 4, pair: 3, spare: 1};
// the least useful creature on the bench, if anyone can go
function leastUseful(G, except) {
  const me = R.you(G), team = pickTeam(own(me), me.lvl);
  const copies = u => own(me).filter(x => x.cid === u.cid && x.star === u.star).length;
  return me.bench.filter(u => !team.includes(u) && !R.isCarried(u) && u.cid !== except)
    .sort((a, b) => (copies(a) > 1) - (copies(b) > 1) || worth(a) - worth(b))[0] || null;
}

// ------------------------------------------------------------------ the picks: gods, counsel, relics, laws
function* choose(G, q) {
  const me = R.you(G), key = 'answer:' + q.kind;
  const board = me.board.length ? me.board : [];
  // try each on and fight with it, when there is a board and somebody to fight
  const trial = function* (options, change) {
    const rows = []; for (const id of options) rows.push({id, ...(yield* odds(G, board, 8, (g, m) => change(g, m, id)))});
    return rows.sort((a, b) => b.p - a.p);
  };
  switch (q.kind) {
    case 'counsel': {
      if (!board.length) { const pref = ['ibnsina', 'alfarabi', 'alghazali'].find(id => q.options.includes(id)); return {do: 'answer', key, kind: q.kind, choice: pref || q.options[0], why: {k: 'early'}}; }
      const rows = yield* trial(q.options, (g, m, id) => { m.counsel = [...m.counsel, id]; });
      return {do: 'answer', key, kind: q.kind, choice: rows[0].id, why: {k: 'tried', rows}};
    }
    case 'blessing': {
      if (!board.length) return {do: 'answer', key, kind: q.kind, choice: q.options[0], why: {k: 'early'}};
      const rows = yield* trial(q.options, (g, m, id) => { m.blessing = id; });
      return {do: 'answer', key, kind: q.kind, choice: rows[0].id, why: {k: 'tried', rows}};
    }
    case 'relic': case 'bargain': {
      const ids = q.options.filter(id => id !== 'refuse');
      const best = board.slice().sort((a, b) => worth(b) - worth(a))[0];
      const plain = board.length ? (yield* odds(G, board, 8)).p : 0;
      const rows = board.length ? yield* trial(ids, (g, m, id) => { m.relics = [...m.relics, {id, uid: best.uid, opens: 1e9}]; }) : ids.map(id => ({id, p: 0}));
      if (q.kind === 'bargain' && (me.hp <= L.BARGAIN.hp + 10 || rows[0].p - plain < .08)) return {do: 'answer', key, kind: q.kind, choice: 'refuse', why: {k: 'refuse'}};
      return {do: 'answer', key, kind: q.kind, choice: rows[0].id, why: board.length ? {k: 'tried', rows} : {k: 'early'}};
    }
    case 'carousel': {
      const team = pickTeam(own(me), me.lvl);
      const rows = q.options.map((o, i) => { const w = wants(G, o.cid, team); return {i, w, s: (w ? KEEN[w.k] * 2 : 0) + byId[o.cid].cost * 1.5}; }).sort((a, b) => b.s - a.s);
      return {do: 'answer', key, kind: q.kind, choice: rows[0].i, cid: q.options[rows[0].i].cid, item: q.options[rows[0].i].item, why: {k: 'carousel', want: rows[0].w}};
    }
    case 'tile': { // the land whose number comes up and pays the most, on average
      const rows = q.options.map((t, i) => ({i, s: L.ODDS36(t.n) * L.PAYS[t.n]})).sort((a, b) => b.s - a.s);
      return {do: 'answer', key, kind: q.kind, choice: rows[0].i, why: {k: 'tile', n: q.options[rows[0].i].n, per: Math.round(rows[0].s / 36 * 10) / 10}};
    }
    case 'mat': {
      const team = pickTeam(own(me), me.lvl), all = own(me), twin = u => all.filter(x => x.cid === u.cid && x.star === u.star).length > 1, step = q.step, k = key + step;
      if (step === 'leave') { const u = all.filter(u => !team.includes(u) && R.canLeave(u) && !twin(u)).sort((a, b) => worth(b) - worth(a))[0]; return {do: 'answer', key: k, kind: q.kind, step, choice: u ? u.uid : 'none', cid: u?.cid, why: {k: 'mat', w: u ? 'leave' : 'nothing'}}; }
      if (step === 'offers') { const u = all.find(x => x.uid === q.uid), top = q.options.map((o, i) => ({...o, i})).sort((a, b) => b.gold - a.gold)[0], sell = R.sellValue(G, u), good = top && top.gold >= sell; return {do: 'answer', key: k, kind: q.kind, step, choice: good ? top.i : 'keep', cid: u.cid, why: {k: 'mat', w: good ? 'take' : 'keep', gold: top?.gold, sell}}; }
      const purse = R.spendable(G), rows = q.mats.map((o, i) => ({i, o, w: wants(G, o.cid, team)})).filter(x => x.w && KEEN[x.w.k] > 2 && x.o.usual <= purse && R.hasRoom(me, x.o.cid)).sort((a, b) => KEEN[b.w.k] - KEEN[a.w.k] || b.o.usual - a.o.usual);
      const at = q.put ? {i: q.put.i, o: q.mats[q.put.i]} : rows[0], gold = q.put ? Math.max(q.put.gold, at.o.usual) + 1 : at?.o.usual;
      return at && gold <= purse ? {do: 'answer', key: k + (q.put ? 2 : ''), kind: q.kind, step, choice: {i: at.i, gold}, cid: at.o.cid, why: {k: 'mat', w: q.put ? 'more' : 'bid', gold}} : {do: 'answer', key: k, kind: q.kind, step, choice: 'none', why: {k: 'mat', w: 'pass'}};
    }
    case 'labour': {
      const w = R.openCourse(G), near = w && w.cost - (G.wonders[w.id].prog[me.id] || 0) <= 12;
      return {do: 'answer', key, kind: q.kind, choice: near && q.options.includes('bricks') ? 'bricks' : q.options.includes('wages') ? 'wages' : q.options[0], why: {k: 'labour'}};
    }
    case 'statesman': return {do: 'answer', key, kind: q.kind, choice: q.options.slice().sort((a, b) => L.STATESMAN_BY[b].votes - L.STATESMAN_BY[a].votes)[0], why: {k: 'statesman'}};
    case 'senate': {
      const rows = board.length ? yield* trial(q.options.map((_, i) => i), (g, m, i) => { g.law = {...q.options[i], stages: 1, by: []}; }) : [{id: 0, p: 0}];
      return {do: 'answer', key, kind: q.kind, choice: {law: rows[0].id, buy: R.spendable(G) >= 20 ? 1 : 0, bribe: q.bribe?.law === rows[0].id, move: false}, why: {k: 'senate', rows}};
    }
  }
  return {do: 'answer', key, kind: q.kind, choice: q.options[0], why: {k: 'early'}};
}

// ------------------------------------------------------------------ the next move
// {do, key, why: {k, ...}, and what perform() needs}. `why` is numbers and ids; the words are coach-words.js.
export function* plan(G, memo) {
  if (!G || G.over || G.fight) return null;
  remember(G, memo);
  if (G.pending.length) return yield* choose(G, G.pending[0]);
  const me = R.you(G), all = own(me), st = R.stageOf(G), purse = R.spendable(G), rd = R.roundAt(G), low = me.hp <= G.startHp * .5;
  const can = key => !memo.refused.has(key), team = pickTeam(all, me.lvl);
  // the purse he won't go below: interest is a coin for every ten, up to five. Close to death, saving is for the heirs.
  const floor = low || st <= 1 ? 0 : st === 2 ? 10 : st === 3 ? 30 : 20;

  const offers = me.shop.map((cid, i) => cid && {cid, i, w: wants(G, cid, team), price: R.priceOf(G, cid)}).filter(o => o && o.w && o.price <= purse && can('buy:' + o.i + o.cid))
    .sort((a, b) => KEEN[b.w.k] - KEEN[a.w.k] || byId[b.cid].cost - byId[a.cid].cost);
  const buy = o => ({do: 'buy', key: 'buy:' + o.i + o.cid, slot: o.i, cid: o.cid, price: o.price, why: o.w});
  // a finished star, then a level, then the rest of the shop
  if (offers[0]?.w.k === 'third') return buy(offers[0]);
  // nobody levels an empty floor: fill the places there are before paying for another
  const body = all.length < me.lvl && offers[0]; if (body && R.seated(me) < R.BENCH) return buy(body);
  const goal = LEVEL_BY_STAGE[Math.min(st + 1, 7)];
  if (me.lvl < Math.min(goal, MAXLVL) && purse >= R.XPBUY + (st >= 3 && !low ? 10 : 0) && can('xp')) return {do: 'xp', key: 'xp', why: {k: 'xp', lvl: me.lvl, places: R.places(me)}};
  for (const o of offers) {
    if (o.w.k === 'spare' && purse - o.price < floor) continue;
    if (R.seated(me) < R.BENCH) return buy(o);
    const out = leastUseful(G, o.cid); if (out && can('sell:' + out.uid)) return {do: 'sell', key: 'sell:' + out.uid, uid: out.uid, cid: out.cid, gold: R.sellValue(G, out), why: {k: 'room', forCid: o.cid}};
  }
  // stone and bricks, when there is money that isn't doing anything
  const open = G.on.monumental && R.regionWonders(G).find(w => G.wonders[w.id].by == null && (!L.GATE.includes(w) || R.openCourse(G) === w));
  const stoneFloor = R.inFinale(G) ? 2 : Math.max(floor, 10) + (G.setup.sagaMap === 5 ? 0 : 20);
  if (open && purse >= stoneFloor + 2 && memo.stones < STONES * (R.inFinale(G) ? 2 : 1) && can('lay')) return {do: 'lay', key: 'lay', wid: open.id, why: {k: 'lay', left: open.cost - (G.wonders[open.id].prog[me.id] || 0)}};
  const cost = R.rollCost(G, me);
  if (memo.rolls < ROLLS && can('roll') && (cost === 0 || purse - cost >= floor && (st >= 3 || low))) return {do: 'roll', key: 'roll', cost, why: {k: cost === 0 ? 'free' : low ? 'desperate' : 'rich', keep: floor}};
  if (rd.kind === 'carousel') return {do: 'fight', key: 'fight', why: {k: 'rest'}};

  // stand the team where it wins most
  const T = yield* bestBoard(G, memo);
  if (can('stand') && T.spots.length) {
    const moved = T.spots.filter(s => { const u = me.board.find(x => x.uid === s.uid); return !u || u.c !== s.c || u.r !== s.r; });
    if (moved.length || me.board.length !== T.spots.length) {
      const fresh = T.spots.map(s => me.bench.find(u => u.uid === s.uid)).filter(Boolean);
      // whoever steps down needs a seat, and two must sit before a dragon can stand
      const down = me.board.length - (T.spots.length - fresh.length), seats = R.BENCH - R.seated(me);
      if (down > seats + (fresh.some(u => byId[u.cid].dragon) ? 0 : fresh.length)) {
        const out = me.bench.filter(u => !fresh.includes(u) && !R.isCarried(u) && can('sell:' + u.uid)).sort((x, y) => worth(x) - worth(y))[0];
        if (out) return {do: 'sell', key: 'sell:' + out.uid, uid: out.uid, cid: out.cid, gold: R.sellValue(G, out), why: {k: 'room', forCid: null}};
      }
      return {do: 'stand', key: 'stand', spots: T.spots.map(({uid, c, r}) => ({uid, c, r})), why: {k: fresh.length ? 'field' : 'shape', p: T.p, was: T.was, n: T.n, cids: fresh.map(u => u.cid)}};
    }
  }
  // a wall goes in front of whoever shoots, the best of them first
  if (G.on.walls && me.stones > 0 && can('wall')) {
    const shooter = me.board.filter(u => byId[u.cid].range >= 3 && !R.wallReason(G, me, u.c, u.r - 1)).sort((a, b) => worth(b) - worth(a))[0];
    const at = shooter ? {c: shooter.c, r: shooter.r - 1} : (([c, r]) => ({c, r}))(L.WALL_PLANS[0].find(([c, r]) => !R.wallReason(G, me, c, r)) || []);
    if (at.r) return {do: 'wall', key: 'wall', ...at, why: {k: 'wall', cid: shooter?.cid || null}};
  }
  // whoever the team can best spare for two fights goes into the tomb
  if (G.on.tomb && !me.tomb && can('bury')) {
    const by = us => us.filter(u => !R.tombReason(G, me, u.uid)).sort((a, b) => worth(b) - worth(a)), spare = by(me.bench)[0], last = by(me.board).at(-1), u = spare || rd.kind === 'pve' && me.board.length > 3 && last;
    if (u) return {do: 'bury', key: 'bury', uid: u.uid, cid: u.cid, star: u.star + 1, why: {k: 'bury', cid: u.cid, star: u.star + 1}};
  }
  // then hand out what is in the tray
  if (me.tray.length) {
    let best = null;
    me.tray.forEach((it, index) => { for (const use of usesFor(me, index)) if (use.field && can('item:' + index + it + use.u.uid) && (!best || use.score < best.use.score)) best = {index, it, use}; });
    // early on a loose part waits for its partner; nobody should die with parts in the drawer
    if (best) return {do: 'item', key: 'item:' + best.index + best.it + best.use.u.uid, index: best.index, item: best.it, uid: best.use.u.uid, cid: best.use.u.cid, use: {kind: best.use.kind, id: best.use.id, held: best.use.held, other: best.use.other}, why: {k: best.use.kind, fit: best.use.fit}};
  }
  const p = rd.kind === 'pvp' && me.board.length ? (yield* cached(G, memo)) : null;
  return {do: 'fight', key: 'fight', why: {k: rd.kind === 'pvp' ? 'pvp' : 'wild', p, foes: possibleFoes(G).map(x => x.name)}};
}
function* cached(G, memo) {
  const sign = R.you(G).board.map(u => [u.uid, u.star, u.c, u.r, u.items.join('/')].join('.')).sort().join('|');
  if (memo.last?.sign !== sign || memo.last.round !== G.round) memo.last = {sign, round: G.round, p: (yield* odds(G, R.you(G).board, 12)).p};
  return memo.last.p;
}

// Makes the move. False if the game would not have it. Rolls and the fight itself have pages of their own to run
// (sounds, scenes), so coach.js sends those through the page's buttons; here they are plain, for the tests.
export function perform(G, memo, m) {
  const me = R.you(G); remember(G, memo);
  switch (m.do) {
    case 'answer': return R.answer(G, m.choice);
    case 'buy': return me.shop[m.slot] === m.cid && R.buy(G, m.slot);
    case 'xp': return R.buyXP(G);
    case 'sell': return R.sell(G, m.uid);
    case 'roll': memo.rolls++; return R.roll(G);
    case 'lay': memo.stones++; return R.layStone(G, m.wid, 2);
    case 'item': { const use = usesFor(me, m.index).find(x => x.u.uid === m.uid); return !!use && me.tray[m.index] === m.item && applyUse(G, m.index, use); }
    case 'stand': return stand(G, m.spots);
    case 'wall': return R.layWall(G, m.c, m.r);
    case 'bury': return R.bury(G, m.uid);
    case 'fight': return true;
  }
  return false;
}
// Everyone to their square, by the same verbs a hand would use: swap in the newcomers, walk off the rest, then arrange.
function stand(G, spots) {
  const me = R.you(G), going = new Set(spots.map(s => s.uid));
  // a dragon leaves first: only one may stand there, and it takes two places
  const leaver = () => me.board.filter(u => !going.has(u.uid)).sort((a, b) => width(b) - width(a))[0];
  for (const s of spots) {
    if (!me.bench.some(u => u.uid === s.uid)) continue;
    const out = leaver(); if (out && R.place(G, s.uid, out.c, out.r)) continue; // straight across
    for (;;) { // a dragon may need two to step down before it fits
      const at = freeSquare(G, me, s); if (at && R.place(G, s.uid, at.c, at.r)) break;
      const u = leaver(); if (!u || !R.toBench(G, u.uid)) break;
    }
  }
  for (const u of me.board.filter(u => !going.has(u.uid))) R.toBench(G, u.uid);
  for (const s of spots) if (me.board.some(u => u.uid === s.uid)) R.place(G, s.uid, s.c, s.r);
  return spots.every(s => me.board.some(u => u.uid === s.uid && u.c === s.c && u.r === s.r));
}
function freeSquare(G, me, s) {
  if (!me.board.some(u => u.c === s.c && u.r === s.r)) return s;
  for (let r = R.frontRow(G); r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!R.solidAt(G, me, c, r) && !me.board.some(u => u.c === c && u.r === r)) return {c, r};
  return null;
}
// for the tests: think to the end at once
export function planNow(G, memo) { const it = plan(G, memo); for (;;) { const x = it.next(); if (x.done) return x.value; } }
