// =====================================================================
// AGORA · BESTIARY — the lobby: you and seven AI rivals share one pool, as in TFT.
// Pure rules, no drawing: stages and rounds, the rivals' shopping, pairings,
// damage, the carousel and the wild creatures. main.js drives it; tools/test-bestiary.mjs checks it.
// =====================================================================
import {KINDS, byId, shopPoolOf, dragonsOf, realmsOf, MAXLVL, XPNEED, LVL_ODDS} from './data.js';
import {dragonSlot} from './dragons.js';
import {COPIES, STAR_COPIES, left, take, give, draw as drawCard} from './pool.js';
import {runBattle, rng, COLS, ROWS, HALF} from './sim.js';

export const START_HP = 100, PLAYERS = 8, BOARD_CAP = 9;

// Rival keepers, written by Grok (lines.js). Each favours one realm and one kind, so its boards have a shape you can scout:
// its home realm when the region has it, otherwise one of the region's realms at random.
import {RIVALS} from './lines.js';

// ------------------------------------------------------------------ stages and rounds
// Stage 1 is three rounds against wild creatures. From stage 2 every stage runs seven rounds:
// three against rivals, the carousel, two more against rivals, then a wild round. Like TFT.
export function roundOf(i) {
  if (i <= 3) return {stage: 1, step: i, kind: 'pve', label: '1-' + i};
  const k = i - 4, stage = 2 + Math.floor(k / 7), step = 1 + (k % 7);
  return {stage, step, label: stage + '-' + step, kind: step === 4 ? 'carousel' : step === 7 ? 'pve' : 'pvp'};
}
// health lost on a defeat: the stage's base damage plus one for each surviving star, as in TFT
export const STAGE_DMG = [0, 0, 2, 5, 8, 10, 12, 17];
export function damageFor(stage, survivors) { return STAGE_DMG[Math.min(stage, 7)] + survivors.reduce((s, u) => s + u.star, 0); }
export function income(gold, streak, won) { return 5 + Math.min(5, Math.floor(gold / 10)) + (Math.abs(streak) >= 5 ? 3 : Math.abs(streak) >= 4 ? 2 : Math.abs(streak) >= 2 ? 1 : 0) + (won ? 1 : 0); }

// ------------------------------------------------------------------ the lobby
export function makeLobby(mode, pool, seed) {
  const R = rng(seed ^ 0x5bd1e995), realms = realmsOf(mode), kinds = Object.keys(KINDS), order = RIVALS.map((_, i) => i).sort(() => R() - .5);
  const ones = shopPoolOf(mode).filter(c => c.cost === 1);
  const rivals = Array.from({length: PLAYERS - 1}, (_, i) => {
    const who = RIVALS[order[i % RIVALS.length]], home = realms.includes(who.home) ? who.home : realms[Math.floor(R() * realms.length)];
    const r = {id: i + 1, name: who.name, title: who.title, style: who.style, lines: who.lines, hp: START_HP, gold: 2, lvl: 3, xp: 0, streak: 0, realm: home, kind: who.kind || kinds[Math.floor(R() * kinds.length)], roster: [], out: 0, last: []};
    const first = ones[Math.floor(R() * ones.length)].id; if (take(pool, first)) r.roster.push({cid: first, star: 1});
    return r;
  });
  return {mode, seed, R, rivals, round: 1, placed: []};
}
export const alive = L => L.rivals.filter(r => r.hp > 0);

const value = (r, u) => byId[u.cid].cost * (u.star === 1 ? 1 : u.star === 2 ? 3 : 9) + (byId[u.cid].realm === r.realm || byId[u.cid].kinds.includes(r.kind) ? 1.5 : 0) + (r.roster.filter(x => x.cid === u.cid).length > 1 ? 1 : 0);
// the creatures a rival fields: its best, up to its level; a dragon takes two places, and only one dragon fields
export function boardOf(r) {
  const cap = Math.min(r.lvl, BOARD_CAP), out = []; let used = 0, dragon = false;
  for (const u of r.roster.slice().sort((a, b) => value(r, b) - value(r, a))) {
    const d = byId[u.cid], w = d.dragon ? 2 : 1; if (d.dragon && dragon) continue;
    if (used + w > cap) continue; out.push(u); used += w; if (d.dragon) dragon = true;
  }
  return out;
}

function rivalMerge(r) {
  for (let again = true; again;) {
    again = false;
    for (const star of [1, 2]) {
      const groups = {}; for (const u of r.roster) if (u.star === star) (groups[u.cid] = groups[u.cid] || []).push(u);
      for (const [cid, list] of Object.entries(groups)) if (list.length >= 3) { const three = list.slice(0, 3); r.roster = r.roster.filter(u => !three.includes(u)); r.roster.push({cid, star: star + 1}); again = true; }
    }
  }
}
function rivalXP(r, n) { r.xp += n; while (r.lvl < MAXLVL && r.xp >= XPNEED[r.lvl]) { r.xp -= XPNEED[r.lvl]; r.lvl++; } if (r.lvl >= MAXLVL) r.xp = 0; }

// A rival's turn at the shop: level to keep pace with the stage, keep fifty gold for interest once it has it,
// buy what fits its realm and kind or pairs with what it owns, and sell the spare.
export function rivalShop(L, r, pool, stage) {
  const R = L.R, creatures = shopPoolOf(L.mode), target = [0, 3, 5, 6, 7, 8, 9, 9][Math.min(stage, 7)];
  while (r.lvl < target && r.gold >= 4 + (stage >= 3 ? 10 : 0)) { r.gold -= 4; rivalXP(r, 4); }
  const keep = stage <= 2 ? 10 : stage <= 4 ? 30 : r.hp < 40 ? 0 : 20;
  let rolls = 0;
  for (;;) {
    const odds = LVL_ODDS[r.lvl], shop = Array.from({length: 5}, () => { const dr = r.egg ? dragonSlot(pool, [r.egg], r.lvl, R) : null; if (dr) return dr; let x = R() * 100, cost = 1; for (let i = 0; i < 5; i++) { if (x < odds[i]) { cost = i + 1; break; } x -= odds[i]; } return drawCard(pool, creatures, cost, R); });
    for (let i = 0; i < 5; i++) {
      const cid = shop[i]; if (!cid) continue; const d = byId[cid];
      const fits = d.dragon || d.realm === r.realm || d.kinds.includes(r.kind), pairs = r.roster.some(u => u.cid === cid && u.star < 3), room = r.roster.length < r.lvl + 4;
      if (r.gold >= d.cost && (fits || pairs || r.roster.length < r.lvl) && (room || pairs)) { r.gold -= d.cost; r.roster.push({cid, star: 1}); shop[i] = null; rivalMerge(r); }
    }
    for (const cid of shop) if (cid) give(pool, cid, 1, byId[cid].cost);
    if (r.gold - 2 < keep || rolls >= 6 || r.gold < 4) break; r.gold -= 2; rolls++;
  }
  // sell the weakest spare beyond board plus four on the bench
  while (r.roster.length > r.lvl + 4) { const w = r.roster.slice().sort((a, b) => value(r, a) - value(r, b))[0]; r.roster.splice(r.roster.indexOf(w), 1); r.gold += byId[w.cid].cost; give(pool, w.cid, STAR_COPIES[w.star], byId[w.cid].cost); }
}

// ------------------------------------------------------------------ placing an army
// melee in front, reach behind them, ranged on the back row; the row between reach and ranged takes the overflow.
// Rows 0 to HALF-1 are the far side, row 0 the back.
export function placeArmy(list) {
  const FRONT = HALF - 1, REACH = HALF - 2, BACK = 0;
  const want = a => { const rg = byId[a.cid].range; return rg >= 3 ? BACK : rg === 2 ? REACH : FRONT; };
  // each row's own order, front to back, for when a row is full
  const order = r => r === FRONT ? [FRONT, REACH, 1, BACK] : r === REACH ? [REACH, 1, FRONT, BACK] : [BACK, 1, REACH, FRONT];
  const seen = new Set(), out = [], byRow = {};
  for (const a of list) (byRow[want(a)] = byRow[want(a)] || []).push(a);
  for (const r of [FRONT, REACH, BACK]) {
    const l = byRow[r] || [], st = Math.floor((COLS - Math.min(COLS, l.length)) / 2);
    l.forEach((a, i) => {
      for (const rr of [...new Set(order(r))]) {
        const cols = Array.from({length: COLS}, (_, k) => (st + i + k) % COLS);
        const c = cols.find(cc => !seen.has(cc + ',' + rr));
        if (c !== undefined) { seen.add(c + ',' + rr); out.push({...a, c, r: rr}); return; }
      }
    });
  }
  return out;
}
// the same army seen from your side of the floor (rows HALF to ROWS-1), for rival-against-rival fights
export const flip = army => army.map(a => ({...a, r: ROWS - 1 - a.r}));

// ------------------------------------------------------------------ wild creatures (the PvE rounds)
export function wildArmy(L, i) {
  const {stage, step} = roundOf(i), R = rng(L.seed + i * 104729), pool = shopPoolOf(L.mode);
  const n = stage === 1 ? 1 + step : Math.min(9, 3 + stage), maxCost = Math.min(5, stage), star = stage >= 5 ? 2 : 1;
  const opts = pool.filter(c => c.cost <= maxCost && c.cost >= Math.max(1, maxCost - 2));
  return placeArmy(Array.from({length: n}, () => ({cid: opts[Math.floor(R() * opts.length)].id, star: stage >= 6 && R() < .3 ? 3 : star})));
}
export const wildLoot = i => roundOf(i).stage === 1 ? 1 : 2 + Math.floor(roundOf(i).stage / 2);

// ------------------------------------------------------------------ pairings
// You meet a rival you haven't met in your last two fights where you can; the others pair off.
// An odd one out fights a copy of a random rival's board, as TFT's ghost.
export function pairings(L, youAlive) {
  const R = L.R, live = alive(L).map(r => r.id);
  const recent = L.youLast || [];
  let mine = live.filter(id => !recent.includes(id)); if (!mine.length) mine = live;
  const you = youAlive && live.length ? mine[Math.floor(R() * mine.length)] : null;
  const rest = live.filter(id => id !== you).sort(() => R() - .5), pairs = [];
  while (rest.length >= 2) pairs.push([rest.pop(), rest.pop()]);
  const ghost = rest.length ? rest.pop() : null;
  if (you) L.youLast = [you, ...recent].slice(0, Math.min(2, live.length - 1));
  return {you, pairs, ghost};
}

// rival against rival, fought out in full without drawing
export function rivalFight(L, a, b, stage, seed) {
  const A = flip(placeArmy(boardOf(a))), B = placeArmy(boardOf(b));
  if (!A.length || !B.length) return settle(a, b, A.length ? 'A' : B.length ? 'B' : 'draw', [], [], stage);
  const F = runBattle(A, B, seed), surv = side => F.units.filter(u => u.alive && u.side === side);
  return settle(a, b, F.winner, surv('A'), surv('B'), stage);
}
function settle(a, b, winner, sa, sb, stage) {
  if (winner === 'A') { b.hp -= damageFor(stage, sa); a.streak = Math.max(1, a.streak + 1); b.streak = Math.min(-1, b.streak - 1); }
  else if (winner === 'B') { a.hp -= damageFor(stage, sb); b.streak = Math.max(1, b.streak + 1); a.streak = Math.min(-1, a.streak - 1); }
  else { a.hp -= STAGE_DMG[Math.min(stage, 7)]; b.hp -= STAGE_DMG[Math.min(stage, 7)]; }
  return winner;
}
// a ghost fight: the odd rival fights a copy of another's board; only the real rival can lose health
export function ghostFight(L, g, stage, seed) {
  const others = alive(L).filter(r => r !== g); if (!others.length) return;
  const copy = {...others[Math.floor(L.R() * others.length)], hp: 999, streak: 0};
  rivalFight(L, g, copy, stage, seed);
}

// rivals who fall give their creatures back to the pool
export function knockOut(L, pool, placeFrom) {
  for (const r of L.rivals) if (r.hp <= 0 && !r.out) {
    r.out = placeFrom; r.hp = 0;
    for (const u of r.roster) give(pool, u.cid, STAR_COPIES[u.star], byId[u.cid].cost); r.roster = [];
  }
}

// end of a round for every rival: income, two experience and a turn at the shop.
// From stage 4 a rival may finish one dragon's quest (out of sight), and that dragon can then show in its shop.
export function rivalsEndRound(L, pool, stage, results) {
  const eggs = dragonsOf(L.mode);
  for (const r of alive(L)) {
    if (!r.egg && stage >= 4 && eggs.length && L.R() < .12) r.egg = eggs[Math.floor(L.R() * eggs.length)].id;
    r.gold += income(r.gold, r.streak, results[r.id] === 'won'); rivalXP(r, 2); rivalShop(L, r, pool, stage);
  }
}

// ------------------------------------------------------------------ the carousel
// Nine creatures on the wheel; the lowest health picks first, two at a time, as in TFT.
export function carouselOffer(L, pool, stage) {
  const R = L.R, creatures = shopPoolOf(L.mode), offer = [];
  const costs = stage <= 2 ? [1, 1, 1, 2, 2, 2, 3, 3, 3] : stage <= 3 ? [2, 2, 2, 3, 3, 3, 4, 4, 4] : [3, 3, 3, 4, 4, 4, 4, 5, 5];
  for (const cost of costs) { const cid = drawCard(pool, creatures, cost, R); if (cid) offer.push(cid); }
  return offer;
}
// the order to pick: lowest health first; ties go to the luck of the draw
export function carouselOrder(L, youHp) {
  const list = [...alive(L).map(r => ({id: r.id, hp: r.hp})), ...(youHp > 0 ? [{id: 0, hp: youHp}] : [])];
  return list.sort((a, b) => a.hp - b.hp || L.R() - .5).map(x => x.id);
}
// a rival takes what fits it best from what's left on the wheel
export function rivalPick(L, r, offer) {
  if (!offer.length) return null;
  const score = cid => { const d = byId[cid]; return d.cost + (d.realm === r.realm || d.kinds.includes(r.kind) ? 3 : 0) + (r.roster.some(u => u.cid === cid) ? 2 : 0) + L.R(); };
  const cid = offer.slice().sort((a, b) => score(b) - score(a))[0]; offer.splice(offer.indexOf(cid), 1);
  r.roster.push({cid, star: 1}); rivalMerge(r); return cid;
}
