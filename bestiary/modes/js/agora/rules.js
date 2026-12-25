// =====================================================================
// AGORA · MODES PROTOTYPE — the game rules. Pure: no DOM, no drawing, so tools/test-agora-modes.mjs can play
// whole games in Node. view.js draws it and calls the verbs at the bottom.
//
// One game = you and seven computer rivals sharing one pool, in stages and rounds as the Bestiary's lobby
// (stage 1: three wild rounds; then each stage: three rival rounds, the carousel, two rival rounds, a wild round).
// The fight itself is the Bestiary's own seeded sim (../../../js/sim.js); the layers (layers.js) change the
// units as a fight starts and watch it as it runs.
//
import {fullRoster} from '../../../js/edition.js';
import {RIGGED} from '../../../js/roster.js';
// =====================================================================
import {CREATURES, REALMS, KINDS, TRAITS, byId, MAXLVL, XPNEED, LVL_ODDS, placesOf, traitsOf} from '../../../js/data.js';
import {COPIES, STAR_COPIES, left, take, give} from '../../../js/pool.js';
import {createBattle, rng, traitCounts, tierOf, COLS, ROWS, HALF, squareKey, walks} from '../../../js/sim.js';
import {roundOf, damageFor, STAGE_DMG, placeArmy, flip, START_HP, PLAYERS} from '../../../js/lobby.js';
import {RIVALS} from '../../../js/lines.js';
import {randomComponent, giveItem, isComp, randomItem} from '../../../js/items.js';
import {makeEggs, questsAfter, dragonSlot, hatched} from '../../../js/dragons.js';
import * as L from './layers.js';
import * as Boss from './boss.js';
import * as D from './descent.js';
import {lend} from './counsel-ledger.js';

export const BENCH = 9, SHOP = 5, ROLL = 2, XPBUY = 4;
export const REGIONS = ['mideast', 'europe', 'africa', 'asia'];
const cheb = (a, b) => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r));
const pick = (R, a) => a[Math.floor(R() * a.length)];
const shuffle = (R, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const roster = fullRoster ? CREATURES : CREATURES.filter(c => RIGGED.has(c.id));
const counsellors = (fullRoster ? L.COUNSEL : L.COUNSEL.filter(c => RIGGED.has('ph-' + c.id))).filter(c => !c.saga);
// Quick Play and the Sundering, set in the Middle East, share Saga's three (layers.js SAGA_COUNSEL; Will, Dec 22).
// Everything else (the Grand game, other regions) keeps the wide pool.
// Quick Play, the Sundering and Saga open with a philosopher in round one; the Grand game waits for 2-1 (Will, Dec 22).
const advisedFirst = G => G.setup.prototypeGame || G.setup.saga;
export const counselPool = G => G.setup.saga ? L.SAGA_COUNSELS[G.home] || L.SAGA_COUNSEL : G.setup.prototypeGame && G.home === 'mideast' ? L.SAGA_COUNSEL : counsellors;
// Keep every stage of Odyssey playable while other regions are still being
// rigged. Visitors bring their actual traits, names and shop prices with them.
const shops = new Map(REGIONS.map(region => {
  const native = roster.filter(c => REALMS[c.realm]?.region === region && !c.dragon);
  const full = native.length >= 15 && [1,2,3,4,5].every(k=>native.some(c=>c.cost === k));
  return [region, full || fullRoster ? native : roster.filter(c=>!c.dragon)];
}));
export const regionPool = region => shops.get(region);
export const hasVisitors = region => regionPool(region).some(c=>REALMS[c.realm].region !== region);
export const regionDragons = region => roster.filter(c => REALMS[c.realm] && REALMS[c.realm].region === region && c.dragon);
// The Shallows lets the player choose who, and what, is in the match (js/shallows-setup.js). Every other mode has no
// setup.shallows and keeps its region's full lists.
const allowed = (G, kind) => G.setup.shallows ? c => G.setup.shallows[kind].includes(c.id) : () => true;
export const shopList = G => G.setup.shallows ? roster.filter(c => !c.dragon && allowed(G, 'champions')(c)) : regionPool(G.region);
// Its test mode opens every region at once, dragons included.
export const eggList = (G, region = G.region) => (G.setup.shallows?.all ? roster.filter(c => c.dragon) : regionDragons(region)).filter(allowed(G, 'champions'));
const saga = (G, n) => !!G.setup.saga && G.setup.sagaMap === n;
const finale = G => saga(G, 6); // Saga's last match: the five encounters again, an act each (layers.js FINALE)
export const inFinale = finale;
const horizon = G => saga(G, 12); // and Africa's (layers.js HORIZON)
export const inHorizon = horizon;
const acts = G => finale(G) || horizon(G); // both play in five acts, one a stage
export const inActs = acts;
// The line across the middle: 1 if you hold a row of theirs, -1 if they hold one of yours. Your front row moves with it.
export const lineOf = G => G.on.line && G.line || 0;
export const frontRow = (G, p = you(G)) => p === you(G) ? HALF - lineOf(G) : HALF;
export const roundAt = (G, i = G.round) => G.boss ? Boss.bossRound(i) : G.descent ? {stage: 1 + D.bandAt(G.descent.depth), step: G.descent.depth, kind: 'pve', label: 'Depth ' + G.descent.depth} : acts(G) ? L.finaleRound(i) : roundOf(i);
export const entryStage = G => acts(G) ? L.FINALE.entry : L.ENTRY_STAGE;
const relicList = G => L.RELICS.filter(r => allowed(G, 'relics')(r) && !(G.setup.saga && L.SAGA_NO_RELIC.includes(r.id)));
export const fullCopies = cid => COPIES[byId[cid].cost];

// ------------------------------------------------------------------ a new game
// setup: {layers: [...ids], region: 'mideast', seed: number, name: 'You'}
export function newGame(setup) {
  const on = {}; for (const k of setup.layers || []) on[k] = true;
  const seed = (setup.seed ?? Math.floor(Math.random() * 1e9)) >>> 0, R = rng(seed);
  const home = REGIONS.includes(setup.region) ? setup.region : 'mideast';
  const pool = {}; for (const c of roster) pool[c.id] = COPIES[c.cost];
  const startHp = setup.boss ? Boss.HP : setup.descent ? D.RULES.lamps : setup.saga ? setup.sagaMap === 6 ? L.FINALE.hp : setup.sagaMap === 12 ? L.HORIZON.hp : L.SAGA_HP : setup.quick ? 32 : on.odyssey ? L.ODYSSEY_HP : START_HP;
  const G = {setup, on, seed, R, home, region: home, pool, round: 1, uid: 1, log: [], pending: [], over: null, stageSeen: 0,
    law: null, lawPrev: null, dice: null, raid: null, wonders: {}, market: {last: {}, idle: {}}, eggs: null, fightNo: 0, startHp, ...setup.boss && {boss: Boss.begin(setup.boss, setup.carry?.star)}};
  G.eggs = makeEggs2(G, home);
  const order = shuffle(R, RIVALS.map((_, i) => i)), kinds = Object.keys(KINDS);
  G.players = [player(G, 0, setup.name || 'You', '', false)];
  if (setup.descent) return goDown(G);
  if (G.boss) { // a boss match (boss.js): you and it, and nobody else. Its seat keeps score; it never shops.
    const b = Boss.bossOf(G); G.players.push(Object.assign(player(G, 1, byId[b.cid].name, b.title, true), {boss: true, hp: 100, lines: []}));
  } else for (let i = 1; i < (setup.quick ? 4 : PLAYERS); i++) {
    const w = RIVALS[order[(i - 1) % RIVALS.length]], p = player(G, i, w.name, w.title, true);
    p.style = w.style; p.lines = w.lines || []; p.kind = w.kind || pick(R, kinds); p.realm = homeRealm(G, w.home);
    G.players.push(p);
  }
  for (const w of [...L.WONDERS, ...L.GATE, L.LAST_GATE]) G.wonders[w.id] = {by: null, prog: {}};
  // Saga: the champion you carried here waits outside (enter, below). Coming alone costs health instead (layers.js).
  const carried = setup.saga && setup.carry && roster.some(c => c.id === setup.carry.cid) ? setup.carry : null;
  if (setup.saga && setup.alone) you(G).hp -= L.SAGA_ALONE;
  G.foes = setup.saga && !G.boss && L.SAGA_FOES[setup.sagaMap || 1] || null;
  if (finale(G)) Object.assign(G.players[1], {name: 'The Other You', short: 'Other you', title: 'who chose the opposite, every time', other: true, lines: []});
  if (horizon(G)) Object.assign(G.players[1], {name: 'The Heir', short: 'The Heir', title: 'who was left everything you let go', other: true, lines: []});
  if (carried) {
    const star = carried.star || 1, scars = carried.scars || 1, by = L.ENTRY[carried.by] ? carried.by : 'ibnsina', d = byId[carried.cid];
    you(G).carry = {cid: d.id, star, scars, by, ...carried.now && {now: true}};
    if (G.foes) { // the rivals won their own first match, and each of them carries somebody too
      const gap = id => Math.abs(byId[id].cost - d.cost), near = ids => shuffle(R, ids.filter(id => id !== d.id)).sort((a, b) => gap(a) - gap(b));
      const hunters = near((L.HUNTERS[home] || L.NEMESES)[L.threatOf(d)].filter(id => roster.some(c => c.id === id)));
      rivals(G).forEach((p, i) => {
        const nemesis = i < G.foes.nemeses, kin = regionPool(home).filter(c => c.realm === p.realm || c.kinds[0] === p.kind);
        // the finale: your own champion's shadow, and beside it whoever you left behind on the way here
        const left = acts(G) && !nemesis && (setup.left || []).filter(t => roster.some(c => c.id === t.cid))[i - 1];
        if (finale(G) && nemesis) { p.carry = {...you(G).carry, nemesis, shadow: true}; delete p.carry.now; p.kind = d.kinds[0]; return; }
        if (left) { p.carry = {cid: left.cid, star, scars: left.scars || 1, nemesis: false, left: true, by: pick(R, Object.keys(L.ENTRY))}; return; }
        const cid = nemesis ? hunters[i % hunters.length] : near((kin.length ? kin : regionPool(home)).map(c => c.id))[0] || hunters[0];
        p.carry = {cid, star, scars, nemesis, by: pick(R, Object.keys(L.ENTRY))}; if (nemesis) p.kind = byId[cid].kinds[0];
      });
    }
  }
  // everyone starts with one one-cost creature and one item component
  for (const p of G.players) {
    if (p.boss) continue;
    const list = shopList(G), low = Math.min(...list.map(c => c.cost)), ones = list.filter(c => c.cost === low), cid = pick(R, ones).id;
    if (take(pool, cid)) { const u = unit(G, cid, 1); if (p.bot) p.roster.push(u); else { p.bench.push(u); } }
    if (!p.bot || G.foes) p.tray.push(randomComponent(R));
    if (p.bot) arm(G, p);
  }
  if (carried?.now) enter(G, you(G)); // a trial starts with its champion already inside
  startRound(G);
  return G;
}
// The Endless Descent (descent.js): no rivals, no gold. One creature and one item part to start with, and your first picks.
function goDown(G) {
  const me = you(G), ones = shopList(G).filter(c => c.cost === Math.min(...shopList(G).map(x => x.cost)));
  G.descent = {depth: 1, relics: [], lost: 0};
  me.gold = D.RULES.start; me.lvl = D.levelAt(1);
  const cid = pick(G.R, ones).id; if (take(G.pool, cid)) me.bench.push(unit(G, cid, 1));
  me.tray.push(randomComponent(G.R));
  if (G.on.scholarly) offerCounsel(G);
  dealDepth(G); return G;
}
function dealDepth(G) {
  const me = you(G);
  me.lvl = D.levelAt(G.descent.depth) + (D.holds(G, 'tenure') ? 1 : 0);
  if (!(me.lock && me.shop.length)) fillShop(G, me);
  me.lock = false; me.freeRolls = 1 + (D.holds(G, 'lantern') ? 1 : 0);
}
function finishDepth(G, F) {
  const me = you(G), X = G.descent, won = F.B.winner === 'A', here = X.depth, band = D.bandAt(here), res = {won, lost: !won, dmg: 0, loot: [], kind: 'pve', opp: null, depth: here};
  me.last = won ? 'won' : 'lost'; me.streak = won ? Math.max(1, me.streak + 1) : Math.min(-1, me.streak - 1);
  if (!won) {
    if (D.holds(G, 'recurrence') && X.recurred !== band) { X.recurred = band; res.spared = true; say(G, 'You have lost this fight before. It costs nothing the first time.'); }
    else { me.hp--; X.lost++; res.dmg = 1; say(G, me.hp > 0 ? `A lamp goes out. ${me.hp} left.` : 'The last lamp goes out.'); }
  }
  G.history = G.history || []; G.history.push({r: 'Depth ' + here, won, lost: !won, dmg: res.dmg, opp: null});
  G.fight = null; G.lastIncome = [];
  if (me.hp <= 0) { G.over = {place: 1, won: false, depth: here}; return res; }
  me.gold += res.picks = D.RULES.picks + (D.veiled(G) ? 1 : 0);
  if (won) {
    X.depth++; res.loot.push(randomComponent(G.R)); me.tray.push(...res.loot);
    if (here % D.BAND === 0) {
      G.pending.push({kind: 'landing', options: D.LANDING.filter(x => x.open(me)).map(x => x.id), title: 'A landing'});
      const eggs = here >= 10 ? Object.keys(G.eggs).filter(id => !G.eggs[id].done) : [];
      if (eggs.length) { const id = pick(G.R, eggs); G.eggs[id].done = true; res.hatched = [id]; say(G, `${byId[id].name} has followed you down. It can turn up among your cards.`); }
    }
    G.pending.push({kind: 'strange', options: D.offerStrange(G), title: 'A strange relic'});
  }
  G.round++; dealDepth(G); return res;
}
function makeEggs2(G, region) { const E = {}; for (const d of eggList(G, region)) E[d.id] = {n: 0, done: false}; return E; }
// a rival's favoured homeland: its own if this region's shop has at least three of its creatures, otherwise one that does
// (until every region is modelled, most shops lend the Middle East's creatures, so Japan or Olympus would favour nothing)
function homeRealm(G, want) {
  const n = k => shopList(G).filter(c => c.realm === k).length;
  let rs = Object.keys(REALMS).filter(k => REALMS[k].region === G.region && n(k) >= 3); if (!rs.length) rs = Object.keys(REALMS).filter(k => n(k) >= 3);
  if (!rs.length) rs = Object.keys(REALMS).filter(n); // a small Shallows roster
  return rs.includes(want) ? want : pick(G.R, rs);
}
function player(G, id, name, title, bot) {
  return {id, name, title, bot, hp: G.startHp, gold: (G.setup.quick ? 5 : 2) + (!bot && G.setup.relaxed ? 4 : 0), lvl: 3, xp: 0, streak: 0, wins: 0, pvpWins: 0, out: 0,
    board: [], bench: [], roster: [], shop: [], lock: false, tray: [], freeRolls: 0,
    counsel: [], blessing: null, relics: [], statesman: null, smUsed: -9, tiles: [], ore: 0, fish: 0, focus: null,
    spent: 0, spentLast: 0, backed: null, last: null, history: []};
}
function unit(G, cid, star, items) { return {uid: G.uid++, cid, star, items: items ? items.slice() : []}; }
export const you = G => G.players[0];
export const alive = G => G.players.filter(p => p.hp > 0);
export const rivals = G => G.players.filter(p => p.bot && p.hp > 0);
export const stageOf = G => roundAt(G).stage;
export const label = G => roundAt(G).label;
const say = (G, s) => { G.log.push({r: label(G), s}); if (G.log.length > 80) G.log.shift(); };

// ------------------------------------------------------------------ prices (Mercantile and the senate's laws)
export function priceOf(G, cid) {
  if (G.descent) return byId[cid].dragon ? 2 : 1; // a pick a card, whatever it is
  const d = byId[cid]; let p = d.cost;
  if (G.on.mercantile) p += L.marketDelta(left(G.pool, cid), fullCopies(cid), d.cost, G.market.idle[cid] || 0);
  if (G.law && G.law.id === 'levy' && d.kinds[0] === G.law.who) p += 1;
  if (G.law && G.law.id === 'patron' && d.realm === G.law.who) p -= 1;
  if (G.law && G.law.id === 'sumptuary' && d.cost >= 4) p += 1;
  if (G.law && G.law.id === 'scales' && d.cost >= 4 && !d.dragon) p -= 1;
  return Math.max(1, p);
}
// never more than the shop asks today, or a law that lowers prices would pay for buying and selling the same creature
export function sellValue(G, u) {
  if (G.descent) return [0, 0, 1, 4][u.star]; // letting one go frees a place, no more
  const p = G.on.mercantile ? priceOf(G, u.cid) : Math.min(byId[u.cid].cost, priceOf(G, u.cid)); return p * STAR_COPIES[u.star] - (u.star > 1 ? 1 : 0); }
export const rollCost = (G, p) => p.freeRolls > 0 ? 0 : G.descent ? 1 : G.law && G.law.id === 'conscription' ? 1 : ROLL;
function marketTick(G) {
  for (const c of roster) { const n = left(G.pool, c.id); if (G.market.last[c.id] === n) G.market.idle[c.id] = (G.market.idle[c.id] || 0) + 1; else G.market.idle[c.id] = 0; G.market.last[c.id] = n; }
}

// ------------------------------------------------------------------ the shop
function drawCost(G, lvl) { const odds = LVL_ODDS[Math.max(1, Math.min(MAXLVL, lvl))]; let x = G.R() * 100; for (let i = 0; i < 5; i++) { if (x < odds[i]) return i + 1; x -= odds[i]; } return 1; }
function drawCard(G, cost) {
  const list = shopList(G);
  for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
    const opts = list.filter(c => c.cost === cost + d && left(G.pool, c.id) > 0); if (!opts.length) continue;
    let x = G.R() * opts.reduce((s, c) => s + left(G.pool, c.id), 0);
    for (const c of opts) { x -= left(G.pool, c.id); if (x < 0) { take(G.pool, c.id); return c.id; } }
    take(G.pool, opts[0].id); return opts[0].id;
  }
  return null;
}
function returnShop(G, p) { for (const cid of p.shop) if (cid) give(G.pool, cid, 1, byId[cid].cost); p.shop = []; }
function fillShop(G, p) {
  returnShop(G, p);
  const eggs = p.bot ? (p.egg ? [p.egg] : []) : hatched(G.eggs);
  for (let i = 0; i < SHOP; i++) { const dr = eggs.length ? dragonSlot(G.pool, eggs, Math.min(MAXLVL, p.lvl), G.R) : null; p.shop.push(dr || drawCard(G, drawCost(G, p.lvl))); }
}
const owned = p => [...p.board, ...p.bench, ...p.roster];
export const seated = p => p.bench.length + (p.tomb ? 1 : 0); // whoever is buried keeps a place to come back to
const benchFull = p => seated(p) >= BENCH;
// three alike make one a star higher; items move to it (extras go to the tray)
function merge(G, p, cid) {
  for (let again = true; again;) {
    again = false;
    for (const star of [1, 2]) {
      const all = owned(p).filter(u => u.cid === cid && u.star === star); if (all.length < 3) continue;
      const three = all.slice(0, 3), keep = three.find(u => p.board.includes(u)) || three[0];
      const items = three.flatMap(u => u.items);
      for (const u of three) if (u !== keep) remove(p, u);
      const scars = three.find(isCarried)?.scars; if (scars) keep.scars = scars; if (three.some(u => u.plat)) keep.plat = true; // the carried champion lives on in the merged one
      if (three.some(u => u.nemesis)) keep.nemesis = true; if (three.some(u => u.shadow)) keep.shadow = true;
      keep.star = star + 1; keep.items = [];
      for (const it of items) { const r = giveItem(keep.items, it); if (r) keep.items = r.items; else if (!p.bot || G.foes) p.tray.push(it); }
      if (!p.bot) say(G, `${byId[cid].name} rose to ${'★'.repeat(keep.star)}.`);
      again = true;
    }
  }
}
function remove(p, u) { for (const k of ['board', 'bench', 'roster']) { const i = p[k].indexOf(u); if (i >= 0) p[k].splice(i, 1); } }
// Saga: what a carried champion costs its keeper each round once it is in, by the stars it came with. That much gold is never spent.
export const upkeepOf = (G, p = you(G)) => p.entered ? L.UPKEEP[p.carry.star] : 0;
export const spendable = (G, p = you(G)) => Math.max(0, p.gold - upkeepOf(G, p));
function canBuy(G, p, cid) {
  if (!cid) return false;
  const pairs = owned(p).filter(u => u.cid === cid && u.star === 1).length >= 2;
  return spendable(G, p) >= priceOf(G, cid) && (p.bot ? true : !benchFull(p) || pairs);
}
export function buy(G, slot, p = you(G)) {
  const cid = p.shop[slot]; if (!canBuy(G, p, cid)) return false;
  const cost = priceOf(G, cid); p.gold -= cost; p.spent += cost; p.shop[slot] = null;
  const u = unit(G, cid, 1); if (p.bot) p.roster.push(u); else p.bench.push(u);
  merge(G, p, cid); return true;
}
// Saga's carried champion: marked by its scars, and never for sale. It can only be traded between matches.
export const isCarried = u => u.scars > 0;
// a carried champion comes in once its keeper meets the condition, from ENTRY_STAGE on. True if it entered.
function enter(G, p) {
  const k = p.carry; if (!k || p.entered || !k.now && !(acts(G) && stageOf(G) >= L.FINALE.door) && (stageOf(G) < entryStage(G) || !L.ENTRY[k.by].met(p.bot ? botArmyUnits(p) : p.board, p, G))) return false;
  const d = byId[k.cid], w = d.dragon ? 2 : 1, floor = !p.bot && places(p) + w <= p.lvl && !(d.dragon && p.board.some(x => byId[x.cid].dragon));
  if (!p.bot && !floor && benchFull(p)) { p.shutOut = G.round; say(G, `${d.name} is at the door, but your bench is full.`); return false; } // it tries again next round
  const star = Math.min(3, k.star), u = Object.assign(unit(G, k.cid, star), {scars: k.scars}, k.star > 3 && {plat: true}, k.nemesis && {nemesis: true}, k.shadow && {shadow: true});
  take(G.pool, k.cid, STAR_COPIES[star]);
  if (p.bot) p.roster.push(u);
  else { p.bench.push(u); if (floor) stand(G, p, u); }
  p.entered = G.round; merge(G, p, k.cid);
  say(G, `${d.name} ${p.bot ? 'joins ' + p.name : 'has come for you'}.`);
  (G.entrances = G.entrances || []).push({p: p.id, cid: k.cid, uid: u.uid, star: k.star, nemesis: !!k.nemesis, ...k.shadow && {shadow: true}, ...k.left && {left: true}});
  return true;
}
export function sell(G, uid, p = you(G)) {
  const u = owned(p).find(x => x.uid === uid); if (!u || isCarried(u)) return false;
  p.gold += sellValue(G, u); if (!inherit(G, p, u.cid, u.star)) give(G.pool, u.cid, STAR_COPIES[u.star], byId[u.cid].cost);
  if (!p.bot || G.foes) for (const it of u.items) p.tray.push(...(isComp(it) ? [it] : it.split('+')));
  for (const r of p.relics) if (r.uid === uid) r.uid = null;
  remove(p, u); return true;
}
export function roll(G, p = you(G)) {
  const c = rollCost(G, p); if (c && spendable(G, p) < c) return false;
  if (p.freeRolls > 0) p.freeRolls--; else { p.gold -= c; p.spent += c; }
  fillShop(G, p); return true;
}
function addXP(p, n) { p.xp += n; while (p.lvl < MAXLVL && p.xp >= XPNEED[p.lvl]) { p.xp -= XPNEED[p.lvl]; p.lvl++; } if (p.lvl >= MAXLVL) p.xp = 0; }
export function buyXP(G, p = you(G)) { if (G.descent || spendable(G, p) < XPBUY || p.lvl >= MAXLVL) return false; p.gold -= XPBUY; p.spent += XPBUY; addXP(p, 4); return true; }
export function toggleLock(G) { you(G).lock = !you(G).lock; }

// Squares nobody can stand on, seen from p's own side of the floor (theirs is rows HALF and up). The fight goes round them.
export const solidAt = (G, p, c, r) => !!G.on.oasis && L.POOL.at.some(w => w.c === c && w.r === r) || !!G.on.walls && hasWall(p, c, r);
export const hasWall = (p, c, r) => !!p?.walls?.some(w => w.c === c && w.r === r);
const solidSquares = (G, aP, bP) => {
  const set = new Set(), lost = way => aP?.id === you(G).id && !!bP && lineOf(G) === way;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    // a wall on a row that has changed hands is gone: whoever holds the ground now cleared it
    if (r >= HALF ? solidAt(G, aP, c, r) && !(lost(-1) && r === HALF && hasWall(aP, c, r)) : solidAt(G, bP, c, ROWS - 1 - r) && !(lost(1) && r === HALF - 1 && hasWall(bP, c, HALF))) set.add(squareKey(c, r));
  }
  return set;
};

// ------------------------------------------------------------------ your floor: rows HALF..ROWS-1
export const places = p => placesOf(p.board);
// Read the same placement constraints for the preview and the committed move.
export function placementAt(G, uid, c, r) {
  const p=you(G), u=owned(p).find(x=>x.uid===uid);
  if (!u || !Number.isInteger(c) || !Number.isInteger(r) || r<frontRow(G) || r>=ROWS || c<0 || c>=COLS) return {reason: lineOf(G) < 0 && r === HALF ? 'They hold that row now. Win it back.' : 'Choose your half of the board.'};
  if (solidAt(G, p, c, r)) return {reason: hasWall(p, c, r) ? 'There is a wall on it.' : 'That is water. Nobody stands in it.'};
  const there=p.board.find(x=>x.c===c && x.r===r && x!==u);
  if (p.bench.includes(u)) {
    const dragon=byId[u.cid].dragon;
    if (dragon && p.board.some(x=>byId[x.cid].dragon && x!==there)) return {reason:'Only one dragon can take the field.'};
    const after=places(p)+(dragon?2:1)-(there?(byId[there.cid].dragon?2:1):0);
    if (after>p.lvl) return {reason:'Needs '+after+' places. Swap or gain a level.'};
  }
  return {u,there};
}
export function place(G, uid, c, r) {
  const p=you(G), {u,there,reason}=placementAt(G,uid,c,r);
  if(reason) return false;
  if(p.bench.includes(u)){
    p.bench.splice(p.bench.indexOf(u), 1); if (there) { p.board.splice(p.board.indexOf(there), 1); delete there.c; delete there.r; p.bench.push(there); }
    u.c = c; u.r = r; p.board.push(u); return true;
  }
  if (there) { there.c = u.c; there.r = u.r; }
  u.c = c; u.r = r; return true;
}
export function toBench(G, uid) {
  const p = you(G), u = p.board.find(x => x.uid === uid); if (!u || benchFull(p)) return false;
  p.board.splice(p.board.indexOf(u), 1); delete u.c; delete u.r; p.bench.push(u); return true;
}
// fill empty places from the bench, best first, into the rows their range wants
export function autoPlace(G, p = you(G)) {
  const score = u => byId[u.cid].cost * (u.star === 1 ? 1 : u.star === 2 ? 3 : 9);
  for (const u of p.bench.slice().sort((a, b) => score(b) - score(a))) {
    const d = byId[u.cid]; if (places(p) + (d.dragon ? 2 : 1) > p.lvl) continue;
    if (d.dragon && p.board.some(x => byId[x.cid].dragon)) continue;
    stand(G, p, u);
  }
}
// one creature from the bench to the first free cell its range wants
function stand(G, p, u) {
  const d = byId[u.cid], r0 = d.range >= 3 ? ROWS - 1 : d.range === 2 ? ROWS - 2 : frontRow(G);
  const field = G.on.fields && (p.fields || []).find(f => f.r === r0 && !p.board.some(x => x.c === f.c && x.r === f.r));
  if (field) return place(G, u.uid, field.c, field.r);
  for (const r of [r0, ...[HALF - 1, HALF, HALF + 1, HALF + 2, HALF + 3].filter(r => r !== r0 && r >= frontRow(G))])
    for (const c of [3, 2, 4, 1, 5, 0, 6]) if (!solidAt(G, p, c, r) && !p.board.some(x => x.c === c && x.r === r)) return place(G, u.uid, c, r);
}
export function giveItemTo(G, trayIdx, uid) {
  const p = you(G), it = p.tray[trayIdx], u = owned(p).find(x => x.uid === uid); if (!it || !u) return false;
  const r = giveItem(u.items, it); if (!r) return false; u.items = r.items; p.tray.splice(trayIdx, 1); return r.made || true;
}
export function equipRelic(G, relicId, uid) { const r = you(G).relics.find(x => x.id === relicId); if (!r) return false; r.uid = uid; return true; }

// ------------------------------------------------------------------ rounds
export function startRound(G) {
  const R = G.R, rd = roundAt(G), st = rd.stage, me = you(G);
  if (G.on.mercantile) marketTick(G);
  // a new stage
  if (st !== G.stageSeen) {
    G.stageSeen = st;
    if (finale(G)) { G.act = st; for (const k of L.FINALE_LAYERS[st - 1] || []) G.on[k] = true; }
    if (horizon(G)) { G.act = st; for (const k of L.HORIZON_LAYERS[st - 1] || []) G.on[k] = true; if (st === 3) flood(G); if (st === 5) G.line = 0; }
    if (G.on.odyssey) {
      const next = L.regionFor(st, G.home);
      if (next !== G.region) { G.region = next; Object.assign(G.eggs, makeEggs2(G, next)); say(G, `The journey reaches ${regionName(next)}.`); if (G.on.terrestrial) for (const p of G.players) p.tiles = []; }
    }
    if (G.on.terrestrial && (st === 1 || G.on.odyssey && G.region !== G.tileRegion || st === 4)) {
      G.tileRegion = G.region;
      const keep = me.tiles.length && !(G.on.odyssey && st > 1 && st !== 4) ? me.tiles : [];
      me.tiles = st === 4 && !G.on.odyssey ? me.tiles : keep;
      G.pending.push({kind: 'tile', options: L.tileOffer(R), title: st === 4 && me.tiles.length ? 'A second home tile' : 'Choose your home tile'});
      for (const p of rivals(G)) { if (st !== 4 || G.on.odyssey) p.tiles = []; p.tiles.push(pick(R, L.tileOffer(R))); }
    }
  }
  if (G.on.divine && (finale(G) ? rd.label === '2-1' : G.round === 1)) {
    // gods whose homeland has creatures in this shop come first, so the offer is never three blessings for creatures you can't buy
    const live = b => b.realms.some(k => shopList(G).some(c => c.realm === k)) ? 0 : 1;
    const offer = () => shuffle(R, L.BLESSINGS).sort((a, b) => live(a) - live(b)).slice(0, 3);
    const opts = [2, 6].includes(G.setup.sagaMap) ? L.SAGA_BLESSINGS.map(id => L.BLESSING_BY[id]) : offer(); // Saga II: Marduk or Ishtar
    G.pending.unshift({kind: 'blessing', options: opts.map(b => b.id), title: 'A god’s blessing'});
    for (const p of rivals(G)) p.blessing = pick(R, [2, 6].includes(G.setup.sagaMap) ? opts : offer()).id; // rivals choose between the same two
  }
  if (G.on.water && st > 1 && G.tideSeen !== st) { G.tideSeen = st; say(G, `The tide rises: ${L.TIDE[L.tideOf(st)]}.` + (L.tideHigh(st) && !L.tideHigh(st - 1) ? ' High tide: Marid and Bahamut wake.' : '')); }
  G.rain = !!(G.on.water && rd.kind === 'pve');
  if (G.on.scholarly && (acts(G) ? G.round === 1 : advisedFirst(G) ? G.round === 1 || L.COUNSEL_ROUNDS.slice(1).includes(rd.label) : L.COUNSEL_ROUNDS.includes(rd.label))) offerCounsel(G);
  if (saga(G, 3) && rd.label === '2-1' || finale(G) && rd.label === '3-1') { const p = pick(R, rivals(G)); G.tablet = p.id; say(G, `${p.name} has found the Tablet of Destinies.`); }
  if (saga(G, 3) && rd.label === L.BARGAIN.round) offerBargain(G);
  if (saga(G, 4) && G.round === 1) seatStatesmen(G);
  if (sits(G, rd)) { // a law set in stone stands through the sitting
    if (G.law && G.law.stages > 0) say(G, `${lawName(G.law).name} is set in stone. The senate goes home early.`);
    else senateOpen(G);
  }
  if ((saga(G, 4) || finale(G) && st === 4) && rd.kind === 'carousel') { for (const p of alive(G)) p.tray.push(randomComponent(R)); say(G, 'The senate takes the carousel’s day, and pays every keeper an item part.'); }
  if (saga(G, 5) || finale(G) && st === 5) masons(G);
  if (G.on.fields && rd.kind === 'carousel') harvest(G);
  if (G.on.walls && (G.round === L.WALLS.first || st > 1 && st !== G.quarried)) { G.quarried = st; for (let i = 0; i < (horizon(G) ? L.HORIZON.stones : 1); i++) quarry(G); }
  if (G.on.tomb) unseal(G);
  // Pandora's box
  for (const p of alive(G)) for (const r of p.relics) if (r.id === 'pandora' && !r.opened && G.round >= r.opens) openPandora(G, p, r);
  // the dice
  if (G.on.terrestrial && G.round > 1) rollDice(G);
  // the carousel (no fight that round)
  if (rd.kind === 'carousel' && (saga(G, 5) || finale(G) && st === 5)) labourDay(G);
  else if (marketDay(G)) openMarket(G);
  else if (rd.kind === 'carousel' && !saga(G, 4) && !(finale(G) && st === 4)) {
    const costs = st <= 2 ? [1, 1, 1, 2, 2, 2, 3, 3, 3] : st <= 3 ? [2, 2, 2, 3, 3, 3, 4, 4, 4] : [3, 3, 3, 4, 4, 4, 4, 5, 5];
    const offer = costs.map(c => drawCard(G, c)).filter(Boolean).map(cid => ({cid, item: randomComponent(R)}));
    const order = alive(G).map(p => ({p, tie: R()})).sort((a, b) => a.p.hp - b.p.hp || a.tie - b.tie).map(x => x.p);
    const before = order.slice(0, order.indexOf(me) < 0 ? order.length : order.indexOf(me));
    for (const p of before) if (p.bot && !p.boss) botCarousel(G, p, offer);
    G.carouselAfter = me.hp > 0 ? order.slice(order.indexOf(me) + 1).filter(p => p.bot && !p.boss) : [];
    if (me.hp > 0 && offer.length) G.pending.push({kind: 'carousel', options: offer, title: 'The carousel'});
    else finishCarousel(G, offer);
    G.carouselOffer = offer;
    if (G.on.mythic && (saga(G, 3) || finale(G) || [2, 4, 6].includes(st))) offerRelics(G);
  }
  for (const p of alive(G)) { if (!p.boss && !(p === me && me.lock && me.shop.length)) fillShop(G, p); }
  me.lock = false;
  me.freeRolls = me.relics.some(r => r.id === 'tripod') ? 1 : 0;
  me.spentLast = me.spent; me.spent = 0;
}
export const regionName = r => ({mideast: 'the Middle East', europe: 'Europe and the North', africa: 'Africa', asia: 'Asia'})[r] || r;

// ------------------------------------------------------------------ picks you answer (G.pending)
function offerCounsel(G, extra) {
  const pool = counselPool(G), me = you(G), taken = new Set(me.counsel), opts = shuffle(G.R, pool.filter(c => !taken.has(c.id))).slice(0, 3).map(c => c.id);
  if (!opts.length) return;
  G.pending.push({kind: 'counsel', options: opts, title: extra ? 'The Library: one more philosopher' : 'Choose your counsel'});
  if (!extra) for (const p of rivals(G)) { if (p.boss) continue; const o = shuffle(G.R, pool.filter(c => !p.counsel.includes(c.id))).slice(0, 3); if (!o.length) continue; const fit = o.find(c => c.fit(botArmyUnits(p), ctxOf(G, p))); p.counsel.push((fit || o[0]).id); }
}
function offerRelics(G) {
  const me = you(G), opts = shuffle(G.R, relicList(G).filter(r => !me.relics.some(x => x.id === r.id))).slice(0, 3).map(r => r.id);
  if (opts.length) G.pending.push({kind: 'relic', options: opts, title: 'A relic'});
  for (const p of rivals(G)) if (G.R() < .8) { const r = pick(G.R, relicList(G).filter(x => !p.relics.some(y => y.id === x.id))); if (r) p.relics.push({id: r.id, uid: null, opens: G.round + 3}); }
}
// Saga III's midpoint trade: a relic now, for health and a scar. You may refuse; rivals weigh it by the health they have left.
function offerBargain(G) {
  const me = you(G), opts = shuffle(G.R, relicList(G).filter(r => !me.relics.some(x => x.id === r.id))).slice(0, 2).map(r => r.id);
  if (me.hp > L.BARGAIN.hp && opts.length) G.pending.push({kind: 'bargain', options: [...opts, 'refuse'], title: 'The vault offers a trade'});
  for (const p of rivals(G)) if (p.hp > 35 && G.R() < .5) {
    const r = pick(G.R, relicList(G).filter(x => !p.relics.some(y => y.id === x.id)));
    p.hp -= L.BARGAIN.hp; p.relics.push({id: r.id, uid: null, opens: G.round + 3}); scar(p); say(G, `${p.name} makes the vault’s trade.`);
  }
}
const scar = p => { for (const u of owned(p)) if (isCarried(u)) u.scars++; if (p.carry && !p.entered) p.carry.scars++; };
const best = p => p.board.slice().sort((a, b) => byId[b.cid].cost * b.star - byId[a.cid].cost * a.star)[0];
// The Tablet of Destinies goes to whoever beats its holder. Returns true if it moved.
function takeTablet(G, winner, loser) {
  if (G.tablet == null || G.tablet !== loser.id) return false;
  G.tablet = winner.id; say(G, `${winner === you(G) ? 'You take' : winner.name + ' takes'} the Tablet of Destinies from ${loser === you(G) ? 'you' : loser.name}.`); return true;
}
// Fields (Saga, the Black Land). A win leaves the winner a field where its best survivor started, or takes the loser's
// newest. fought: the fight it was won in, side: the winner's. Returns {c, r, from: the loser's id or null}, or null.
function winField(G, winner, loser, fought, side) {
  const own = winner.fields = winner.fields || [], lost = loser?.fields || [];
  const taken = lost.findLast(f => !L.hasField(winner, f.c, f.r));
  let f = taken;
  if (taken) lost.splice(lost.indexOf(taken), 1);
  else {
    const home = u => ({c: u.hc, r: side === 'A' ? u.hr : ROWS - 1 - u.hr});
    // a copy made mid-fight (Hai-uri’s) started on no square of its own
    const u = fought.units.filter(u => u.side === side && u.alive && u.hc != null).sort((a, b) => b.dealt - a.dealt).find(u => { const h = home(u); return h.r >= HALF && !L.hasField(winner, h.c, h.r); });
    if (!u) return null;
    f = home(u);
  }
  own.push({c: f.c, r: f.r}); if (own.length > L.FIELD.max) own.shift();
  const heir = taken && loser === you(G) && winner !== heirOf(G) && heirOf(G);
  if (heir && !L.hasField(heir, f.c, f.r)) { (heir.fields = heir.fields || []).push({c: f.c, r: f.r}); if (heir.fields.length > L.FIELD.max) heir.fields.shift(); }
  if (winner === you(G) || loser === you(G)) say(G, taken ? `${winner === you(G) ? 'You take' : winner.name + ' takes'} a field from ${loser === you(G) ? 'you' : loser.name}.` : winner === you(G) ? 'Your best creature’s square is now a field.' : `${winner.name} has a new field.`);
  return {c: f.c, r: f.r, from: taken ? loser.id : null};
}
// The Horizon: the last rival is left whatever you let go. A creature you sell goes to it, copies and all.
const heirOf = G => horizon(G) ? G.players.find(p => p.other && !p.out) : null;
function inherit(G, p, cid, star) {
  const h = p === you(G) && L.HORIZON.will && heirOf(G); if (!h) return false;
  h.roster.push(unit(G, cid, star)); merge(G, h, cid); (G.willed = G.willed || []).push({cid, star}); return true;
}
// Act III: the pool rises where it likes. Fields under it are gone, and whoever stood there steps aside.
function flood(G) {
  for (const p of alive(G)) if (p.fields) p.fields = p.fields.filter(f => !L.POOL.at.some(w => w.c === f.c && w.r === f.r));
  makeRoom(G);
}
// your floor has shrunk, or part of it is under water: whoever has lost their square takes the nearest open one
function makeRoom(G) {
  const me = you(G), top = frontRow(G);
  for (const u of me.board) {
    if (u.r >= top && !solidAt(G, me, u.c, u.r)) continue;
    let best = null, bd = Infinity;
    for (let r = top; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (solidAt(G, me, c, r) || me.board.some(x => x !== u && x.c === c && x.r === r)) continue;
      const d = Math.abs(r - u.r) * COLS + Math.abs(c - u.c); if (d < bd) { bd = d; best = {c, r}; }
    }
    if (best) Object.assign(u, best);
  }
}
// Act V: a win moves the line a row onto their ground, a loss a row onto yours
function moveLine(G, won) {
  const was = G.line, me = you(G); G.line = Math.max(-1, Math.min(1, was + (won ? 1 : -1))); if (G.line === was) return 0;
  if (G.line < 0) { const down = (me.walls || []).filter(w => w.r === HALF).length; if (down) { me.walls = me.walls.filter(w => w.r !== HALF); me.stones += down; } }
  makeRoom(G);
  say(G, G.line > 0 ? 'The line moves. You hold a row of their ground.' : G.line < 0 ? 'The line moves. They hold a row of yours.' : 'The line is back in the middle.');
  return G.line - was;
}
// a rival's army stands on what it holds: one row fewer, or one of yours
function atLine(G, p, army) {
  const n = lineOf(G); if (!n) return army;
  const free = (c, r) => !army.some(x => x.c === c && x.r === r) && !(r < HALF ? solidAt(G, p, c, ROWS - 1 - r) : L.POOL.at.some(w => w.c === c && w.r === r));
  for (const u of army.filter(u => u.r === HALF - 1)) {
    if (n < 0) { if (byId[u.cid].range < 2 && free(u.c, HALF)) u.r = HALF; continue; }
    let best = null, bd = Infinity;
    for (let r = 0; r < HALF - 1; r++) for (let c = 0; c < COLS; c++) if (free(c, r)) { const d = (HALF - 1 - r) * COLS + Math.abs(c - u.c); if (d < bd) { bd = d; best = {c, r}; } }
    if (best) Object.assign(u, best);
  }
  return army;
}
function harvest(G) {
  for (const p of alive(G)) p.gold += (p.fields || []).length * L.FIELD.pay;
  const n = (you(G).fields || []).length * L.FIELD.pay;
  say(G, n ? `Harvest: your fields pay ${n} gold.` : 'Harvest: you have no fields. Everyone else is having a lovely day.');
}
// a rival uses the ground too: it moves its creatures along their own rows, front row first, onto its fields or to the water
export function onGround(G, p, army) {
  if (G.on.oasis || G.on.walls) offSolid(G, p, army);
  const good = horizon(G) ? [...p?.fields || [], ...G.on.oasis ? BANK : [], ...G.on.walls ? shelters(G, p) : []].filter(f => !solidAt(G, p, f.c, f.r)) : G.on.fields ? p?.fields || [] : G.on.oasis ? BANK : G.on.walls ? shelters(G, p) : [], has = (c, r) => good.some(f => f.c === c && f.r === r);
  for (const f of good) {
    const r = ROWS - 1 - f.r; if (army.some(u => u.c === f.c && u.r === r)) continue;
    const u = army.filter(u => u.r === r && !has(u.c, f.r)).sort((a, b) => byId[b.cid].cost * b.star - byId[a.cid].cost * a.star)[0];
    if (u) u.c = f.c;
  }
  // and the thirst grows: each stage one more leaves the back rows to drink
  if (G.on.oasis && p?.bot) for (const u of army.filter(u => !has(u.c, ROWS - 1 - u.r)).sort((a, b) => a.r - b.r).slice(0, L.POOL.thirst[Math.min(stageOf(G), L.POOL.thirst.length) - 1])) {
    const f = L.POOL.shore.find(f => !army.some(x => x.c === f.c && x.r === ROWS - 1 - f.r)); if (f) { u.c = f.c; u.r = ROWS - 1 - f.r; }
  }
  return army;
}
// the squares right behind a keeper's own walls
export const shelters = (G, p) => (p?.walls || []).map(w => ({c: w.c, r: w.r + 1})).filter(s => s.r < ROWS && !solidAt(G, p, s.c, s.r));
const BANK = []; for (let r = HALF; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (L.isBank(c, r)) BANK.push({c, r});
// An army is arranged without knowing the ground: whoever landed on a solid square takes the nearest open one, its own row first.
function offSolid(G, p, army) {
  for (const u of army) {
    if (!solidAt(G, p, u.c, ROWS - 1 - u.r)) continue;
    let best = null, bd = Infinity;
    for (let r = 0; r < HALF; r++) for (let c = 0; c < COLS; c++) {
      if (solidAt(G, p, c, ROWS - 1 - r) || army.some(x => x.c === c && x.r === r)) continue;
      const d = Math.abs(r - u.r) * COLS + Math.abs(c - u.c); if (d < bd) { bd = d; best = {c, r}; }
    }
    Object.assign(u, best);
  }
  return army;
}
// The House of Stone. Why a wall can't go there, or null if it can: every square left must still be reachable on foot from
// every other, whatever the opponent has built.
export function wallReason(G, p, c, r) {
  if (!G.on.walls || !(p.stones > 0)) return 'You have no wall to lay.';
  if (!(c >= 0 && c < COLS && r >= HALF && r < ROWS)) return 'Lay it on your half.';
  if (r < frontRow(G, p)) return 'They hold that row now. Win it back.';
  if (solidAt(G, p, c, r)) return hasWall(p, c, r) ? 'There is a wall here already.' : 'Nobody can build on water.';
  if (p.board.some(u => u.c === c && u.r === r)) return 'Somebody is standing here.';
  if ((p.walls || []).length >= L.WALLS.most) return `${L.WALLS.most} walls are the most that can stand.`;
  const shut = new Set(); let front = r === HALF ? 1 : 0, open = null, n = 0;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (y < HALF || x === c && y === r || solidAt(G, p, x, y)) { shut.add(squareKey(x, y)); if (y === HALF && !(x === c && y === r)) front++; } else { n++; open = [x, y]; }
  }
  if (front > L.WALLS.front) return 'That would close the front row. There is no gate.';
  return walks(shut, ...open).size < n ? 'That would wall somebody in. There is no gate.' : null;
}
export function layWall(G, c, r, p = you(G)) {
  if (wallReason(G, p, c, r)) return false;
  p.stones--; (p.walls = p.walls || []).push({c, r}); return true;
}
// a new stage: a wall for everyone. The rivals lay theirs at once
function quarry(G) { for (const p of alive(G)) p.stones = (p.stones || 0) + 1; for (const p of rivals(G)) build(G, p); }
function build(G, p) {
  const plan = L.WALL_PLANS[p.id % L.WALL_PLANS.length];
  while (p.stones > 0) { const at = plan.find(([c, r]) => !wallReason(G, p, c, r)); if (!at) return; layWall(G, ...at, p); }
}
// beaten: the newest wall comes down and the winner carries the stones off
function pullDown(G, winner, loser) {
  const w = loser?.walls?.pop(); if (!w) return null;
  winner.stones = (winner.stones || 0) + 1;
  if (winner === you(G)) say(G, `You pull down a wall of ${loser.name}’s, and keep the stones.`); else if (loser === you(G)) say(G, `${winner.name} pulls down your newest wall, and keeps the stones.`);
  if (winner.bot) build(G, winner);
  return w;
}
// Saga V: Mesopotamian creatures lay a brick each, every round, and the carousel's day is spent on the works.
export const masonsOf = p => (p.bot ? botArmyUnits(p) : p.board).filter(u => byId[u.cid].realm === L.MASON).length;
const courses = G => finale(G) ? [L.LAST_GATE] : L.GATE;
export const openCourse = G => courses(G).find(w => G.wonders[w.id].by == null) || null;
const bricks = (G, p, n) => { const w = openCourse(G); if (w && n) lay(G, p, w.id, n, true); return !!w; };
function masons(G) { for (const p of shuffle(G.R, alive(G))) bricks(G, p, masonsOf(p)); } // shuffled, so no seat always lays the last brick
function labour(G, p, id) {
  const n = L.LABOUR.find(x => x.id === id).n;
  if (id === 'bricks') { if (!bricks(G, p, n)) p.gold += n; } else if (id === 'wages') p.gold += n; else for (let i = 0; i < n; i++) p.tray.push(randomComponent(G.R));
}
function labourDay(G) {
  if (you(G).hp > 0) G.pending.push({kind: 'labour', options: L.LABOUR.filter(x => x.id !== 'bricks' || openCourse(G)).map(x => x.id), title: 'A building day'});
  for (const p of rivals(G)) labour(G, p, openCourse(G) && G.R() < .5 ? 'bricks' : G.R() < .5 ? 'wages' : 'tools');
}
// the finale's last rival takes what you turned down
function opposite(G, what, rest) {
  const o = acts(G) && G.players.find(p => p.other); if (!o) return;
  if (what === 'blessing') o.blessing = rest; else if (!rest.includes(o.counsel[0])) o.counsel = [pick(G.R, rest)];
}
export function answer(G, choice) {
  const q = G.pending[0], me = you(G); if (!q) return false;
  switch (q.kind) {
    case 'blessing': me.blessing = choice; opposite(G, 'blessing', L.SAGA_BLESSINGS.find(b => b !== choice)); say(G, `You took ${L.BLESSING_BY[choice].name}’s blessing.`); break;
    case 'counsel': if (!L.COUNSEL_BY[choice]) break; me.counsel.push(choice); me.observer = choice; opposite(G, 'counsel', counselPool(G).filter(c => c.id !== choice).map(c => c.id)); say(G, `${L.COUNSEL_BY[choice].name} joins your counsel.`); break;
    case 'relic': { me.relics.push({id: choice, uid: best(me)?.uid ?? null, opens: G.round + 3}); say(G, `You took ${L.RELIC_BY[choice].name}.`); break; }
    case 'bargain':
      if (choice === 'refuse' || !q.options.includes(choice)) { say(G, 'You left the vault’s trade on the table.'); break; }
      me.hp -= L.BARGAIN.hp; scar(me); me.relics.push({id: choice, uid: best(me)?.uid ?? null, opens: G.round + 3});
      say(G, `You traded ${L.BARGAIN.hp} health for ${L.RELIC_BY[choice].name}.`); break;
    case 'labour': labour(G, me, choice); say(G, `A building day: ${L.LABOUR.find(x => x.id === choice).txt}`); break;
    case 'mat': if (!trade(G, q, choice)) return true; break;
    case 'tile': me.tiles.push(q.options[choice]); say(G, `Your home tile: ${L.TERRAIN[q.options[choice].t].name} ${q.options[choice].n}.`); break;
    case 'carousel': {
      const o = q.options[choice]; if (!o) break;
      if (benchFull(me)) { me.gold += byId[o.cid].cost; give(G.pool, o.cid, 1, byId[o.cid].cost); } else { me.bench.push(unit(G, o.cid, 1)); merge(G, me, o.cid); }
      me.tray.push(o.item); q.options.splice(choice, 1); finishCarousel(G, q.options); break;
    }
    case 'statesman': if (choice === me.statesman) { say(G, `${L.STATESMAN_BY[choice].name} keeps your seat in the senate.`); break; }
      me.statesman = choice; me.smUsed = -9; say(G, `${L.STATESMAN_BY[choice].name} takes your seat in the senate.`); break;
    case 'senate': senateClose(G, choice); break;
    case 'strange': if (!q.options.includes(choice)) return false; D.takeStrange(G, me, choice); say(G, `You took ${D.RELIC_BY[choice].name}.`); break;
    case 'landing': if (!q.options.includes(choice)) return false; D.LANDING_BY[choice].take(G, me); say(G, `At the landing: ${D.LANDING_BY[choice].name.toLowerCase()}.`); break;
  }
  G.pending.shift(); return true;
}
function finishCarousel(G, offer) {
  for (const p of G.carouselAfter || []) botCarousel(G, p, offer);
  G.carouselAfter = []; for (const o of offer) give(G.pool, o.cid, 1, byId[o.cid].cost); offer.length = 0;
}
function botCarousel(G, p, offer) {
  if (!offer.length) return;
  const score = o => byId[o.cid].cost + (byId[o.cid].realm === p.realm || byId[o.cid].kinds[0] === p.kind ? 3 : 0) + (p.roster.some(u => u.cid === o.cid) ? 2 : 0) + G.R();
  // one roll each, not one a comparison: browsers compare in different orders, and a seed must deal the same match in all of them
  const o = offer.map(o => ({o, s: score(o)})).sort((a, b) => b.s - a.s)[0].o; offer.splice(offer.indexOf(o), 1);
  const u = unit(G, o.cid, 1); u.items = [randomItem(G.R)].slice(0, G.R() < .5 ? 1 : 0); p.roster.push(u); merge(G, p, o.cid);
}
// ------------------------------------------------------------------ the silent trade (Saga, the Salt Road; layers.js MATS)
// One pick in three steps: 'leave' (put a creature on your mat), 'offers' (their gold beside it), 'mats' (your gold beside theirs).
// The Sealed Door. Why this one can't be buried, or null if it can.
export function tombReason(G, p, uid) {
  const u = owned(p).find(x => x.uid === uid);
  if (!G.on.tomb || !u) return 'There is nobody to bury.';
  if (p.tomb) return 'Your tomb is taken.';
  if (isCarried(u)) return 'Your champion has been through enough.';
  if (byId[u.cid].dragon) return 'Nobody digs a tomb that size.';
  if (u.star >= L.TOMB.top) return `${'★'.repeat(u.star)} is as grand as it gets.`;
  return p.bench.length - (p.bench.includes(u) ? 1 : 0) >= BENCH ? 'Your bench is full. Leave it a place to come back to.' : null;
}
export const tombFights = G => horizon(G) ? L.HORIZON.fights : L.TOMB.fights;
export function bury(G, uid, p = you(G)) {
  if (tombReason(G, p, uid)) return false;
  const u = owned(p).find(x => x.uid === uid); remove(p, u); delete u.c; delete u.r;
  p.tomb = {u, left: tombFights(G), round: G.round}; return true;
}
// changed your mind: the plaster is still wet until the round's fight
export const wet = (G, p = you(G)) => !!p.tomb && p.tomb.round === G.round;
export function digUp(G, p = you(G)) { if (!wet(G, p)) return false; comeBack(p); return true; }
function comeBack(p) { const {u} = p.tomb; p.tomb = null; (p.bot ? p.roster : p.bench).push(u); return u; }
// what a robber gets, and what it would fetch in the shop: its price
export const lootOf = (G, p) => p.tomb ? sellValue(G, p.tomb.u) : 0;
// a new round: whoever has lain through its fights comes back a star higher
function unseal(G) {
  for (const p of alive(G)) {
    if (!p.tomb || p.tomb.left > 0) continue;
    const u = comeBack(p); u.star++; const {cid, star} = u;
    if (p === you(G)) { (G.risen = G.risen || []).push({cid, star}); say(G, `The door opens. ${byId[cid].name} is back, at ${'★'.repeat(star)}.`); }
    merge(G, p, cid);
  }
}
// beaten with somebody in the tomb: the winner breaks in
function rob(G, winner, loser) {
  if (!loser?.tomb) return null;
  const gold = lootOf(G, loser), {cid} = comeBack(loser); winner.gold += gold; merge(G, loser, cid);
  if (winner === you(G)) say(G, `You break into ${loser.name}’s tomb and leave with ${gold} gold.`); else if (loser === you(G)) say(G, `${winner.name} breaks into your tomb. ${byId[cid].name} is back too early, and they have ${gold} gold.`);
  return {cid, gold};
}
// a rival buries somebody it can nearly do without: the first on its bench, or the last on the floor
function digFor(G, p) {
  if (p.tomb || G.R() >= L.TOMB.bots) return;
  const field = botArmyUnits(p), rest = p.roster.filter(u => !field.includes(u)), worth = u => byId[u.cid].cost * STAR_COPIES[u.star];
  const u = [...rest, ...field.slice().sort((a, b) => worth(a) - worth(b)).slice(0, L.TOMB.spare)].filter(u => !tombReason(G, p, u.uid)).sort((a, b) => worth(b) - worth(a) || a.uid - b.uid)[0];
  if (u) bury(G, u.uid, p);
}
export const marketDay = (G, rd = roundAt(G)) => !!G.on.mats && (horizon(G) ? rd.kind === 'carousel' : L.marketStep(rd.step, rd.stage));
const ladenDay = (G, rd = roundAt(G)) => horizon(G) || rd.step === L.MATS.laden;
export const nextMarket = G => { for (let i = G.round + 1; i < G.round + 12; i++) if (marketDay(G, roundAt(G, i))) return i - G.round; return null; };
export const canLeave = u => !isCarried(u);
const usualPrice = (G, o) => priceOf(G, o.cid) + (o.item ? L.MATS.part : 0);
// how badly a rival wants a creature: 0 not at all, 1 it suits them, 2 a second copy, 3 the third
function longing(p, cid, star = 1) {
  const same = p.roster.filter(u => u.cid === cid && u.star === star).length; if (star < 3 && same) return same > 1 ? 3 : 2;
  const d = byId[cid]; return d.realm === p.realm || d.kinds[0] === p.kind || botWants(p, cid) ? 1 : 0;
}
function openMarket(G) {
  const rd = roundAt(G), laden = ladenDay(G, rd), me = you(G), traders = shuffle(G.R, rivals(G));
  const mats = L.MATS.costs[Math.min(4, rd.stage)].map(c => drawCard(G, c)).filter(Boolean).map((cid, i) => {
    const o = {cid, from: traders[i]?.id ?? null, item: laden ? randomComponent(G.R) : null};
    o.usual = usualPrice(G, o); o.ask = Math.max(1, o.usual - L.MATS.under + Math.floor(G.R() * L.MATS.play)); o.eyes = rivals(G).filter(p => p.id !== o.from && longing(p, cid)).length;
    return o;
  });
  const q = {kind: 'mat', step: 'leave', title: 'The silent trade', mats, options: []};
  if (me.hp > 0) G.pending.push(q); else closeMarket(G, mats);
}
// the piles rivals leave beside your creature. What they have is all they can put down.
function pilesFor(G, u) {
  return rivals(G).map(p => ({from: p.id, gold: Math.min(spendable(G, p), Math.max(1, Math.round(sellValue(G, u) * L.MATS.want[longing(p, u.cid, u.star)] * (.9 + .2 * G.R())))), third: longing(p, u.cid, u.star) === 3})).filter(o => o.gold > 0);
}
function takePile(G, u, o) {
  const me = you(G), p = G.players[o.from];
  for (const it of u.items) me.tray.push(...(isComp(it) ? [it] : it.split('+')));
  for (const r of me.relics) if (r.uid === u.uid) r.uid = null;
  remove(me, u); const sold = unit(G, u.cid, u.star); p.roster.push(sold); p.gold -= o.gold; me.gold += o.gold; merge(G, p, u.cid);
  (G.traded = G.traded || []).push({cid: u.cid, star: u.star, to: p.id, gold: o.gold});
  say(G, `${p.name} took your ${byId[u.cid].name} and left ${o.gold} gold.`);
}
// put gold beside a mat. They take all of it if it is enough, however much too much it is. If not, it lies there once
// more for you to add to, unless somebody else is quicker.
function putDown(G, q, i, gold) {
  const o = q.mats[i], me = you(G); gold = Math.floor(gold);
  if (!o || q.put && q.put.i !== i || !(gold > (q.put?.gold || 0)) || gold > spendable(G) || !hasRoom(me, o.cid)) return false;
  const name = byId[o.cid].name, whose = o.from == null ? 'The caravan' : G.players[o.from].name;
  if (gold >= o.ask) {
    me.gold -= gold; if (o.from != null) G.players[o.from].gold += gold;
    me.bench.push(unit(G, o.cid, 1)); merge(G, me, o.cid); if (o.item) me.tray.push(o.item);
    q.mats.splice(i, 1); q.result = {ok: true, cid: o.cid, gold}; say(G, `${whose} took your ${gold} gold and left you ${name}.`); return 'done';
  }
  if (q.put) { q.result = {ok: false, cid: o.cid}; say(G, `${whose} would not part with ${name} for ${gold} gold.`); return 'done'; }
  const rival = G.R() < o.eyes * L.MATS.snatch && rivals(G).filter(p => p.id !== o.from && spendable(G, p) >= o.ask && longing(p, o.cid)).sort((a, b) => longing(b, o.cid) - longing(a, o.cid) || a.id - b.id)[0];
  if (rival) { q.mats.splice(i, 1); carryOff(G, rival, o); q.result = {ok: false, cid: o.cid, by: rival.id}; say(G, `${rival.name} put down more, and has ${name}.`); return 'done'; }
  q.put = {i, gold}; return true;
}
export const hasRoom = (p, cid) => !benchFull(p) || owned(p).filter(u => u.cid === cid && u.star === 1).length >= 2;
function carryOff(G, p, o) { // a rival pays and carries it off
  const pay = Math.min(spendable(G, p), o.ask); p.gold -= pay; if (o.from != null) G.players[o.from].gold += pay;
  const u = unit(G, o.cid, 1); if (o.item) p.tray.push(o.item); p.roster.push(u); merge(G, p, o.cid); arm(G, p);
}
// what is left when you have finished: on the laden day each rival buys one, the least healthy first
function closeMarket(G, mats) {
  if (ladenDay(G)) for (const p of rivals(G).filter(p => !p.boss).map(p => ({p, tie: G.R()})).sort((a, b) => a.p.hp - b.p.hp || a.tie - b.tie).map(x => x.p)) {
    const o = mats.filter(o => o.from !== p.id && spendable(G, p) >= o.ask).map(o => ({o, s: byId[o.cid].cost + 3 * longing(p, o.cid) + G.R()})).sort((a, b) => b.s - a.s)[0]?.o;
    if (o) { mats.splice(mats.indexOf(o), 1); carryOff(G, p, o); }
  }
  for (const o of mats) give(G.pool, o.cid, 1, byId[o.cid].cost); mats.length = 0;
}
// choice: 'leave' takes a creature's uid or 'none'; 'offers' a pile's index or 'keep'; 'mats' {i, gold} or 'none'. True when the day is over.
function trade(G, q, choice) {
  const me = you(G);
  if (q.step === 'leave') {
    if (choice === 'none') { q.step = 'mats'; return false; }
    const u = owned(me).find(x => x.uid === choice); if (!u || !canLeave(u)) return false;
    q.uid = u.uid; q.options = pilesFor(G, u); q.step = 'offers'; return false;
  }
  if (q.step === 'offers') {
    const u = owned(me).find(x => x.uid === q.uid), o = q.options[choice];
    if (u && o) takePile(G, u, o); else if (choice !== 'keep') return false; else if (u) say(G, `You took your ${byId[u.cid].name} back off the mat.`);
    q.options = []; q.step = 'mats'; return false;
  }
  if (choice !== 'none' && putDown(G, q, choice?.i, choice?.gold) !== 'done') return false;
  G.lastTrade = q.result || null; closeMarket(G, q.mats); return true;
}

function openPandora(G, p, r) {
  r.opened = true; const x = G.R(), me = p === you(G);
  if (x < .22) { p.hp = Math.max(1, p.hp - 8); if (me) say(G, 'Pandora’s box opens: a curse. You lose 8 health, and hope is left inside.'); }
  else if (x < .55) { p.gold += 12; if (me) say(G, 'Pandora’s box opens: 12 gold.'); }
  else if (x < .8) { const u = owned(p).filter(u => u.star < 3).sort((a, b) => byId[b.cid].cost - byId[a.cid].cost)[0]; if (u) { u.star++; if (me) say(G, `Pandora’s box opens: ${byId[u.cid].name} rises a star.`); } else p.gold += 12; }
  else { if (me) { p.tray.push(randomComponent(G.R), randomComponent(G.R), randomComponent(G.R)); say(G, 'Pandora’s box opens: three item components.'); } else p.gold += 8; }
}

// ------------------------------------------------------------------ the senate (Political)
function lawCopy(G, l) { const x = {id: l.id}; if (l.who === 'kind') x.who = pick(G.R, Object.keys(KINDS)); if (l.who === 'realm') x.who = pick(G.R, Object.keys(REALMS).filter(k => G.setup.shallows ? shopList(G).some(c => c.realm === k) : REALMS[k].region === G.region)); return x; }
export function lawName(x) { const l = L.LAW_BY[x.id]; const w = x.who ? (KINDS[x.who] ? KINDS[x.who].name + 's' : L.realmName(x.who)) : ''; return {name: l.name.replace('{who}', w), txt: l.txt.replace('{who}', w)}; }
function botLawScore(G, p, x) {
  const units = botArmyUnits(p), my = id => units.filter(u => byId[u.cid].kinds[0] === id).length, rl = id => units.filter(u => byId[u.cid].realm === id).length;
  switch (x.id) {
    case 'dole': return 2; case 'austerity': return p.gold >= 30 ? -3 : 1; case 'levy': return -my(x.who) + .5;
    case 'patron': return rl(x.who) * 1.2; case 'walls': return my('guardian') - 1; case 'games': return p.hp > 50 ? 1.5 : -2;
    case 'poorlaw': return p.hp < 40 ? 3 : -.5; case 'embargo': return -.5; case 'pax': return p.hp < 50 ? 2.5 : -1; case 'conscription': return 1;
    case 'sumptuary': return -units.filter(u => byId[u.cid].cost >= 4).length + 1; case 'colonies': return 1.5; case 'triumph': return p.streak > 0 ? 2 : 0;
    case 'eye': return .5; case 'flood': return p.streak < 0 ? 3 : -.5; case 'builder': return units.some(u => byId[u.cid].cost >= 4) && p.hp > 25 ? 2 : -1;
    case 'scales': return units.filter(u => byId[u.cid].cost >= 4).length + .5;
    case 'ostracism': return p.hp === Math.max(...alive(G).map(x => x.hp)) ? -2 : 1; case 'phalanx': return .5;
  }
  return 0;
}
const sits = (G, rd) => finale(G) ? rd.stage === 4 && [1, 3].includes(rd.step) : !!G.on.political && rd.stage >= 2 && (G.setup.saga && L.SENATE_STEPS[G.setup.sagaMap] || [2]).includes(rd.step);
// what the senate can pass here: Saga IV has the Code, and no trade routes to embargo
export const lawBook = G => finale(G) ? L.CODE_LAWS : saga(G, 4) ? [...L.CODE_LAWS, ...L.LAWS.filter(l => l.id !== 'embargo')] : L.LAWS;
function seatStatesmen(G) {
  G.pending.push({kind: 'statesman', options: L.SAGA_STATESMEN.slice(), title: 'Who speaks for you?'});
  for (const p of rivals(G)) p.statesman = pick(G.R, L.STATESMEN.filter(s => s.tier === 1)).id;
}
function senateOpen(G) {
  const me = you(G), st = stageOf(G);
  const code = finale(G) ? shuffle(G.R, L.CODE_LAWS.filter(l => l.id !== G.law?.id)).slice(0, 3) : saga(G, 4) ? shuffle(G.R, L.CODE_LAWS.filter(l => l.id !== G.law?.id)).slice(0, 1) : []; // one of the three is always from the Code
  const laws = [...code, ...shuffle(G.R, L.LAWS.filter(l => lawBook(G).includes(l))).slice(0, 3 - code.length)].map(l => lawCopy(G, l));
  if (!finale(G) && !me.statesman && me.hp > 0) G.pending.push({kind: 'statesman', options: shuffle(G.R, L.STATESMEN.filter(s => s.tier === 1)).slice(0, 2).map(s => s.id), title: 'Seat a statesman'});
  if (!finale(G)) for (const p of rivals(G)) if (!p.statesman) p.statesman = pick(G.R, L.STATESMEN.filter(s => s.tier === 1)).id;
  // a rival who wants another law offers you gold for your vote
  const prefs = rivals(G).map(p => ({p, best: laws.map((x, i) => [botLawScore(G, p, x), i]).sort((a, b) => b[0] - a[0])[0][1]}));
  const briber = prefs.length && !finale(G) ? pick(G.R, prefs) : null;
  const bribe = briber ? {from: briber.p.id, law: briber.best, gold: (2 + Math.floor(st / 2)) * (me.statesman === 'cleopatra' ? 2 : 1)} : null;
  G.senate = {laws, prefs, bribe, stage: st};
  if (me.hp > 0) G.pending.push({kind: 'senate', options: laws, bribe, title: 'The senate meets'});
  else senateClose(G, null);
}
// the votes a keeper has before buying any
export const votesOf = (G, p = you(G)) => 1 + (p.statesman ? L.STATESMAN_BY[p.statesman].votes : 0) + (finale(G) && G.tablet === p.id ? L.FINALE.vote : 0);
export const voteCost = G => you(G).statesman === 'cyrus' ? 1 : 2;
export const moveReady = G => !!you(G).statesman && (you(G).smUsed < 0 || roundAt(G, you(G).smUsed).stage !== stageOf(G)); // once a stage
// choice: {law: index | null, buy: 0..3, bribe: bool, move: bool, pick: lawId (Cleopatra)}
function senateClose(G, choice) {
  const S = G.senate, me = you(G), tally = S.laws.map(() => 0), backers = S.laws.map(() => []);
  let lawIdx = null, mult = 1, keepOld = false, cancel = false, twoStages = false;
  if (choice) {
    const sm = me.statesman ? L.STATESMAN_BY[me.statesman] : null, move = choice.move && moveReady(G) ? sm && sm.id : null;
    if (move) { me.smUsed = G.round; say(G, `${sm.name}: ${sm.move}.`); }
    if (move === 'cleopatra' && choice.pick) { S.laws.push(lawCopy(G, L.LAW_BY[choice.pick])); tally.push(0); backers.push([]); choice.law = S.laws.length - 1; }
    lawIdx = choice.bribe && S.bribe ? S.bribe.law : choice.law;
    if (choice.bribe && S.bribe) { me.gold += S.bribe.gold; const b = G.players[S.bribe.from]; b.gold = Math.max(0, b.gold - S.bribe.gold); say(G, `You took ${S.bribe.gold} gold from ${b.name} for your vote.`); }
    const buy = Math.max(0, Math.min(3, choice.buy || 0)), cost = buy * voteCost(G);
    const bought = spendable(G) >= cost ? buy : 0; me.gold -= bought * voteCost(G); me.spent += bought * voteCost(G);
    if (move === 'pericles') mult = 3;
    if (move === 'cicero') { keepOld = true; me.gold += 3; }
    if (move === 'solon') cancel = true;
    if (move === 'hammurabi') twoStages = true;
    if (move === 'themistocles') me.gold += 6;
    if (move === 'hatshepsut') me.tray.push(randomComponent(G.R), randomComponent(G.R));
    if (move === 'ashoka') { for (const p of alive(G)) p.hp = Math.min(G.startHp, p.hp + (p === me ? 12 : 6)); }
    if (lawIdx != null && S.laws[lawIdx]) { tally[lawIdx] += (votesOf(G) + bought * (me.statesman === 'cicero' ? 2 : 1)) * mult; backers[lawIdx].push(me.id); }
    if (me.statesman === 'pericles') me.gold += 3;
    if (me.statesman === 'ashoka') me.hp = Math.min(G.startHp, me.hp + 4);
    me.backed = lawIdx;
  }
  for (const {p, best} of S.prefs) { if (p.hp <= 0) continue; const v = votesOf(G, p) + (p.gold > 20 && G.R() < .4 ? 1 : 0); tally[best] += v; backers[best].push(p.id); }
  if (S.bribe && !(choice && choice.bribe)) { /* the briber's gold stays home */ }
  if (keepOld && G.law) { G.law.stages = 1; say(G, `The senate is talked out. ${lawName(G.law).name} stands.`); G.senate = null; return; }
  if (cancel) { G.law = null; say(G, 'The senate sits, and lifts every law: none is in force this stage.'); G.senate = null; return; }
  const top = Math.max(...tally), win = tally.map((v, i) => [v, i]).filter(([v]) => v === top).map(([, i]) => i);
  const first = choice && choice.move && me.statesman === 'augustus' && lawIdx != null && me.smUsed === G.round;
  const w = first ? lawIdx : lawIdx != null && win.includes(lawIdx) && me.statesman === 'pericles' ? lawIdx : pick(G.R, win);
  G.law = {...S.laws[w], by: backers[w], votes: tally[w], of: tally.reduce((a, b) => a + b, 0), stages: twoStages && w === lawIdx ? 2 : 1};
  say(G, `The senate passed ${lawName(G.law).name}, ${tally[w]} votes of ${G.law.of}.`);
  if (lawIdx === w && me.statesman === 'solon') me.gold += 2;
  if (lawIdx === w && choice && choice.move && me.statesman === 'cyrus') for (const id of backers[w]) if (id !== me.id) { const b = G.players[id]; if (b.gold > 0) { b.gold--; me.gold++; } }
  G.senate = null;
}

// ------------------------------------------------------------------ the dice (Terrestrial)
function yieldTo(G, p, t, k) {
  const me = p === you(G), T = L.TERRAIN[t.t];
  switch (T.yields) {
    case 'fish': p.hp = Math.min(G.startHp, p.hp + 2 * k); p.fish += k; break;
    case 'ore': p.ore += k; while (p.ore >= 2) { p.ore -= 2; if (me) p.tray.push(randomComponent(G.R)); else p.gold += 2; } break;
    case 'grain': p.gold += 2 * k; break;
    case 'stone': if (G.on.monumental) lay(G, p, focusWonder(G, p), 3 * k, true); else p.gold += k; break;
    case 'timber': addXP(p, k); break;
  }
  if (me) say(G, `Your ${T.name.toLowerCase()} ${t.n} pays ${k > 1 ? k + ' ' : ''}${T.yields}.`);
}
export const stoic = p => p.counsel.some(id => L.COUNSEL_BY[id].stoic);
function payDice(G, p, sum) {
  if (sum === 7) { if (stoic(p)) p.gold += 1; return; }
  for (const t of p.tiles) if (t.n === sum && !(G.raid === t.n && !stoic(p))) yieldTo(G, p, t, L.PAYS[t.n]);
}
function rollDice(G) {
  const d = [1 + Math.floor(G.R() * 6), 1 + Math.floor(G.R() * 6)], s = d[0] + d[1]; G.dice = d;
  if (s === 7) { const nums = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]; G.raid = pick(G.R, nums); say(G, `A seven: raiders fall on every ${G.raid}. Those lands pay nothing until the next seven.`); }
  for (const p of alive(G)) payDice(G, p, s);
}
export function tripodReroll(G) {
  const me = you(G); if (!me.relics.some(r => r.id === 'tripod') || me.tripodStage === stageOf(G)) return null;
  me.tripodStage = stageOf(G); const d = [1 + Math.floor(G.R() * 6), 1 + Math.floor(G.R() * 6)];
  if (d[0] + d[1] !== 7) payDice(G, me, d[0] + d[1]); say(G, `The Pythia rolls again for you: ${d[0] + d[1]}.`); return d;
}

// ------------------------------------------------------------------ wonders (Monumental)
export const regionWonders = G => finale(G) ? [L.LAST_GATE] : saga(G, 5) ? L.GATE : L.WONDERS.filter(w => w.region === G.region && allowed(G, 'wonders')(w));
export const wondersOf = (G, p) => [...L.WONDERS, ...L.GATE, L.LAST_GATE].filter(w => G.wonders[w.id].by === p.id).map(w => w.id);
const has = (G, p, wid) => G.on.monumental && G.wonders[wid] && G.wonders[wid].by === p.id;
function focusWonder(G, p) { const open = regionWonders(G).filter(w => G.wonders[w.id].by == null); if (p.focus && open.some(w => w.id === p.focus)) return p.focus; return open[0] && open[0].id; }
function lay(G, p, wid, n, free) {
  if (!wid) { p.gold += Math.ceil(n / 3); return false; }
  const W = G.wonders[wid], def = L.WONDER_BY[wid]; if (W.by != null || (L.GATE.includes(def) && openCourse(G) !== def)) return false;
  if (!free) { n = Math.min(n, def.cost - (W.prog[p.id] || 0)); if (spendable(G, p) < n) return false; p.gold -= n; p.spent += n; } // never charge past the finish
  W.prog[p.id] = (W.prog[p.id] || 0) + n;
  if (W.prog[p.id] >= def.cost) {
    W.by = p.id; (G.built = G.built || []).push(wid); say(G, `${p === you(G) ? 'You' : p.name} finished ${def.name}.`);
    for (const [id, v] of Object.entries(W.prog)) if (+id !== p.id) { const back = Math.floor(v / 2); G.players[id].gold += back; if (G.players[id] === you(G) && back) { say(G, `Your ${v} ${L.GATE.includes(def) || finale(G) ? 'bricks' : 'stone'} came back as ${back} gold.`); G.refund = back; } }
    if (wid === 'library' && p === you(G) && G.on.scholarly) offerCounsel(G, true);
  }
  return true;
}
export function layStone(G, wid, n = 2) { const me = you(G); me.focus = wid; return lay(G, me, wid, n, false); }

// ------------------------------------------------------------------ fights
// A rival fields its best creatures up to its level, and reads its synergies the way a player does: each creature is
// worth its gold (three copies for a ★★, nine for a ★★★), plus a little for its favoured homeland or kind, plus
// SYN_W for every synergy tier it lights. A dragon takes two places and only one fields. (p.plain, for playtests only,
// is the old rival that ignores synergies.)
const SYN_W = 4;
function botArmyUnits(p, roster = p.roster) {
  const fav = d => d.realm === p.realm || d.kinds[0] === p.kind ? 1.5 : 0;
  const value = u => byId[u.cid].cost * STAR_COPIES[u.star] + fav(byId[u.cid]);
  const out = []; let used = 0, dragon = false;
  const fits = u => { const d = byId[u.cid], w = d.dragon ? 2 : 1; return !(d.dragon && dragon) && used + w <= p.lvl; };
  const take = u => { out.push(u); used += byId[u.cid].dragon ? 2 : 1; if (byId[u.cid].dragon) dragon = true; };
  const sorted = roster.slice().sort((a, b) => value(b) - value(a));
  if (p.plain) { for (const u of sorted) if (fits(u)) take(u); return out; }
  const left = sorted.slice();
  for (;;) {
    const counts = traitCounts(out), have = new Set(out.map(u => u.cid));
    let best = null, score = -1;
    for (const u of left) {
      if (!fits(u)) continue; const d = byId[u.cid]; let lit = 0;
      if (!have.has(u.cid)) for (const k of traitsOf(d)) { const n = counts[k] || 0, add = d.dragon && k === d.realm ? 3 : 1; lit += tierOf(k, n + add) - tierOf(k, n); }
      const sc = value(u) + SYN_W * lit; if (sc > score) { score = sc; best = u; }
    }
    if (!best) return out; take(best); left.splice(left.indexOf(best), 1);
  }
}
// would this creature light a synergy tier on the rival's board, or take one a step nearer?
function botWants(p, cid) {
  const board = botArmyUnits(p), d = byId[cid]; if (board.some(u => u.cid === cid)) return false;
  const counts = traitCounts(board);
  return traitsOf(d).some(k => { const n = counts[k] || 0, next = TRAITS[k] && TRAITS[k].th.find(t => t > n); return next && n > 0 && next - n <= (d.dragon && k === d.realm ? 3 : 1) + 1; });
}
const specsOf = list => list.map(u => ({cid: u.cid, star: u.star, c: u.c, r: u.r, items: u.items, uid0: u.uid}));
export function armyOf(G, p) { return p.bot ? onGround(G, p, placeArmy(specsOf(botArmyUnits(p)))) : specsOf(p.board); }
function wildArmy(G) {
  const {stage, step} = roundAt(G), R = rng(G.seed + G.round * 104729), pool = shopList(G);
  const n = stage === 1 ? 1 + step : Math.min(9, 3 + stage), maxCost = Math.min(5, stage), star = stage >= 5 ? 2 : 1;
  let opts = pool.filter(c => c.cost <= maxCost && c.cost >= Math.max(1, maxCost - 2));
  if (!opts.length) opts = pool; // only a Shallows roster can leave a cost empty
  // Saga's water: shrine guardians surface in the rain. Same count, costs and stars; most of them are Guardians.
  const guards = G.on.water ? opts.filter(c => c.kinds[0] === 'guardian') : [];
  return offSolid(G, null, placeArmy(Array.from({length: n}, () => ({cid: pick(R, guards.length && R() < .7 ? guards : opts).id, star: stage >= 6 && R() < .3 ? 3 : star}))));
}
export function ctxOf(G, p) {
  const units = p.bot ? botArmyUnits(p) : p.board;
  return {empty: Math.max(0, p.lvl - placesOf(units)), routes: G.on.caravans && !(G.law && G.law.id === 'embargo') ? L.routesHeld(units).length : 0, streak: p.streak};
}

// does this keeper's team fight in the sea? Act V of the finale, for everyone but the gate's owner
export const atSea = (G, p) => finale(G) && stageOf(G) === 5 && G.wonders[L.LAST_GATE.id].by !== p.id;
// the layers, as a fight starts. side: 'A' or 'B'; p: the player (null for wild creatures); specs: the army in order.
export function applyLayers(G, B, side, p, specs) {
  if (!p) return;
  const mine = B.units.filter(u => u.side === side), foes = B.units.filter(u => u.side !== side), S = B.side[side];
  mine.forEach((u, i) => { u.src = specs[i] && specs[i].uid0; });
  const units = specs.map(s => ({cid: s.cid, star: s.star})), ctx = ctxOf(G, p), X = (S.lx = {});
  const hpMul = (u, m) => { u.maxhp = Math.round(u.maxhp * m); u.hp = u.maxhp; };
  const front = side === 'A' ? Math.min(...mine.map(u => u.r)) : Math.max(...mine.map(u => u.r));
  const foeFront = side === 'A' ? Math.max(...foes.map(u => u.r)) : Math.min(...foes.map(u => u.r));
  // Saga: carried champions, on either side: their scars, platinum, and a nemesis's edge over yours (layers.js NEMESES)
  for (const u of mine) {
    const own = (p.bot ? p.roster : p.board).find(x => x.uid === u.src); if (!own?.scars) continue;
    hpMul(u, L.scarHealth(own.scars)); u.dmgMul *= L.scarDamage(own.scars);
    if (own.plat) { u.plat = true; hpMul(u, L.PLATINUM.hp); u.dmgMul *= L.PLATINUM.dmg; }
    if (own.shadow) u.shadow = true;
    if (!own.nemesis) continue;
    const yours = byId[you(G).carry.cid], kind = L.threatOf(yours), gap = 1 + L.EDGE.gap * Math.max(0, yours.cost - u.d.cost);
    hpMul(u, gap); u.dmgMul *= gap;
    if (kind === 'far') u.ambush = true;
    if (kind === 'tank') for (const f of foes) if (you(G).board.some(x => isCarried(x) && x.uid === f.src)) { f.arm *= 1 - L.EDGE.shred; f.abTaken *= 1 + L.EDGE.pierce; }
    if (kind === 'near') hpMul(u, 1 + L.EDGE.wall);
  }
  // Scholarly
  for (const id of G.on.scholarly ? p.counsel : []) {
    const c = L.COUNSEL_BY[id], big = c.fit(units, ctx);
    switch (id) {
      case 'heraclitus': { const v = big ? 36 : 12; mine.forEach(u => { lend(u, id, {venom: Math.max(0, v - u.venom) / v}); u.venom = Math.max(u.venom, v); }); break; }
      case 'suntzu': mine.filter(u => u.r === front).forEach(u => { u.cd = 0; u.asMul *= 1.15; u.tzu = 5; if (big) u.dmgMul *= 1.25; lend(u, id, {opening: 1.15, dmg: big ? 1.25 : 1}); }); break;
      case 'diogenes': { const m = big ? 1 + .15 * Math.min(4, ctx.empty) : 1.04; mine.forEach(u => { const was = u.maxhp; hpMul(u, m); u.atkMul *= m; u.dodge += .08; u.jeer = 1; u.shrug = 1; lend(u, id, {dodge: .08, hp: u.maxhp - was, blow: m}); }); break; }
      case 'marcus': mine.forEach(u => { u.arm += 12; u.guard = Math.max(u.guard || 0, .22); lend(u, id, {arm: 12, guard: 1}); }); if (big) X.marcus = 1; break;
      case 'epictetus': mine.forEach(u => { u.abTaken *= .92; u.guard = Math.max(u.guard || 0, .22); lend(u, id, {power: .92, guard: 1}); }); if (big) mine.filter(u => u.d.kinds[0] === 'deathless' && u.revive).forEach(u => u.revive = 1); break;
      case 'plato': { const was = new Map(mine.map(u => [u, u.maxhp])); mine.forEach(u => hpMul(u, 1.06)); if (big) { const n = {}; for (const s of units) n[byId[s.cid].realm] = (n[byId[s.cid].realm] || 0) + 1; const [rl, k] = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; mine.filter(u => u.d.realm === rl).forEach(u => { hpMul(u, 1 + .08 * (k - 1)); u.dmgMul *= 1 + .08 * (k - 1); lend(u, id, {dmg: 1 + .08 * (k - 1)}); }); } mine.forEach(u => lend(u, id, {hp: u.maxhp - was.get(u)})); break; }
      case 'laozi': mine.forEach(u => { const v = big ? .03 : .01; u.regen += v; lend(u, id, {regen: v / u.regen}); }); break;
      case 'socrates': foes.forEach(u => u.mana = 0); mine.forEach(u => u.question = 1); if (big) foes.filter(u => u.r === foeFront).forEach(u => u.stun = Math.max(u.stun, 1.5)); break;
      case 'aristotle': mine.forEach(u => { const was = u.maxhp; u.asMul *= big ? 1.15 : 1.05; if (big) { hpMul(u, 1.15); u.atkMul *= 1.15; } lend(u, id, {hp: u.maxhp - was, blow: big ? 1.15 * 1.15 : 1.05}); }); break;
      case 'hobbes': { const top = mine.slice().sort((a, b) => b.d.cost - a.d.cost || b.star - a.star)[0]; if (top) { const was = top.maxhp; hpMul(top, big ? 1.6 : 1.2); lend(top, id, {hp: top.maxhp - was, dmg: big ? 1.25 : 1}); if (big) { top.dmgMul *= 1.25; mine.forEach(u => { if (u !== top) u.arm += 10; }); } } break; }
      case 'nietzsche': X.nietzsche = 1; if (big) mine.filter(u => u.star >= 2).forEach(u => { u.dmgMul *= 1.25; lend(u, id, {dmg: 1.25}); }); break;
      case 'descartes': S.weighOwn = S.weigh || 0; S.weigh = S.weighOwn + (big ? 2 : 1); break;
      case 'confucius': mine.forEach(u => { if (mine.some(v => v !== u && cheb(u, v) === 1)) { u.arm += big ? 25 : 8; if (big) u.dmgMul *= 1.1; lend(u, id, {arm: big ? 25 : 8, dmg: big ? 1.1 : 1}); } }); break;
      case 'epicurus': if (big) S.healMul = (S.healMul || 1) * 1.3; break;
      // Saga, Encounter 1
      case 'ibnsina': mine.forEach(u => { const own = Math.round(u.maxhp * (big ? .25 : .08)), calm = big && u.d.kinds[0] === 'guardian'; u.shield += own; if (calm) u.abTaken *= .85; lend(u, id, {shield: own, power: calm ? .85 : 1}); }); break;
      case 'alfarabi': mine.forEach(u => { const city = big && mine.some(v => v !== u && cheb(u, v) === 1); u.manaMul *= city ? 1.25 : 1.1; if (city) u.asMul *= 1.12; lend(u, id, {mana: city ? 1.25 : 1.1}); }); break;
      case 'alghazali': mine.forEach(u => { u.dodge += big ? .12 : .06; lend(u, id, {dodge: big ? .12 : .06}); }); if (big) mine.filter(u => u.d.kinds[0] === 'deathless' && u.revive).forEach(u => u.revive = Math.max(u.revive, .7)); break;
      // Saga, Africa
      case 'ibnkhaldun': { const m = big ? alive(G).some(x => x.hp > p.hp) ? 1.12 : 1.06 : 1.04; mine.filter(u => mine.some(v => v !== u && cheb(u, v) === 1)).forEach(u => { const was = u.maxhp; hpMul(u, m); u.dmgMul *= m; lend(u, id, {hp: u.maxhp - was, dmg: m}); }); break; }
      case 'amo': mine.forEach(u => { u.unfeeling = big ? .5 : .85; if (big) u.abTaken *= .88; lend(u, id, {power: big ? .88 : 1}); }); break;
      case 'hypatia': for (const u of L.inLine(mine)) { u.dmgMul *= big ? 1.15 : 1.05; if (big) u.arm += 15; u.lined = 1; lend(u, id, {arm: big ? 15 : 0, dmg: big ? 1.15 : 1.05}); } break;
    }
  }
  // Water (Saga): high tide wakes Marid and Bahamut; the flooded square slows the dry-footed and suits sea creatures
  if (G.on.water) {
    const st = stageOf(G), flood = L.floodTile(G.seed, side, COLS, ROWS);
    if (L.tideHigh(st)) mine.filter(u => L.TIDE_SEA.has(u.cid)).forEach(u => { hpMul(u, L.TIDE_HP); u.dmgMul *= L.TIDE_DMG; u.tide = 1; X.tide = (X.tide || 0) + 1; });
    for (const u of mine) if (u.c === flood.c && u.r === flood.r) { u.flooded = 1; if (L.SEA.has(u.cid)) u.dmgMul *= L.FLOOD_SEA_DMG; else u.asMul *= L.FLOOD_SLOW; }
  }
  // Fields (Saga): whoever starts on one is better fed
  if (G.on.fields) for (const u of mine) if (L.hasField(p, u.c, side === 'A' ? u.r : ROWS - 1 - u.r)) { u.field = 1; hpMul(u, L.FIELD.hp); }
  // the Horizon: whoever starts on ground that was the other side's
  const n = lineOf(G); if (n) for (const u of mine) if (side === 'A' && n > 0 && u.r === HALF - 1 || side === 'B' && n < 0 && u.r === HALF) { u.gained = 1; u.dmgMul *= 1 + L.HORIZON.held; }
  // the finale's last act: the sea is in, and only the gate keeps it off a floor
  if (atSea(G, p)) { X.sea = 1; mine.forEach((u, i) => { u.seaAt = 1 + i % 5 * .2; }); } // a wave at a time, not everyone at once
  // Divine
  const bl = G.on.divine && p.blessing;
  if (bl) {
    const n = L.BLESSING_BY[bl].realms.reduce((s, r) => s + L.realmCount(units, r), 0); X.bless = bl; X.blessN = n;
    if (bl === 'ishtar') mine.forEach(u => { const s = Math.round(u.maxhp * (u.d.realm === 'mesopotamia' ? .3 : .12)); u.shield += s; });
    if (bl === 'marduk') { foes.filter(u => u.d.cost >= 5).forEach(u => hpMul(u, 1 / 1.3)); mine.filter(u => u.d.realm === 'mesopotamia').forEach(u => u.asMul *= 1.1); }
    if (bl === 'dagda') mine.forEach(u => u.regen += u.d.realm === 'wild' ? .02 : .01);
    if (bl === 'zeus') X.zeusT = 3;
  }
  // Mythic relics
  if (G.on.mythic) for (const r of p.relics) {
    const h = p.bot ? mine.slice().sort((a, b) => b.d.cost * b.star - a.d.cost * a.star)[0] : mine.find(u => u.src === r.uid); if (!h) continue;
    h.relic = r.id;
    if (r.id === 'mjolnir') h.splash = Math.max(h.splash, .5);
    if (r.id === 'fleece') { hpMul(h, 1.3); mine.filter(u => u.d.realm === h.d.realm).forEach(u => u.dmgMul *= 1.1); }
    if (r.id === 'gyges') { h.hidden = true; h.gyges = 4; }
    if (r.id === 'aegis') h.shield += Math.round(h.maxhp * .45);
    if (r.id === 'pomegranate') h.revive = Math.max(h.revive || 0, .5);
    if (r.id === 'tablet') h.manaMul *= 1.4;
    if (r.id === 'gungnir') { h.asMul *= 1.2; h.dmgMul *= 1.15; }
    if (r.id === 'cauldron') mine.filter(u => cheb(u, h) <= 1).forEach(u => u.regen += .02);
    if (r.id === 'eye') h.mana = h.maxMana;
    if (r.id === 'medusa') { const v = foes.slice().sort((a, b) => cheb(a, h) - cheb(b, h))[0]; if (v) v.stun = Math.max(v.stun, 3); }
  }
  // the Tablet of Destinies (Saga III)
  if (G.tablet === p.id) mine.forEach(u => { u.manaMul *= u.d.realm === L.TABLET.realm ? L.TABLET.kin : L.TABLET.rest; u.tablet = 1; });
  // Monumental
  if (G.on.monumental) {
    if (has(G, p, 'gate-lions')) mine.forEach(u => u.asMul *= 1.12);
    if (has(G, p, 'gate-bulls')) mine.forEach(u => u.arm += 20);
    if (has(G, p, 'gate-dragons')) mine.forEach(u => u.dmgMul *= 1.15);
    if (has(G, p, 'gardens')) mine.forEach(u => u.regen += .015);
    if (has(G, p, 'ishtargate')) mine.forEach(u => u.arm += 20);
    if (has(G, p, 'persepolis')) mine.forEach(u => u.asMul *= 1.08);
    if (has(G, p, 'pyramids')) S.weigh = (S.weigh || 0) + 1;
    if (has(G, p, 'parthenon')) mine.forEach(u => u.dmgMul *= 1.12);
    if (has(G, p, 'heorot')) mine.forEach(u => hpMul(u, 1.15));
    if (has(G, p, 'greatwall')) mine.forEach(u => u.arm += 25);
    if (has(G, p, 'himeji')) mine.forEach(u => hpMul(u, u.d.kinds[0] === 'guardian' ? 1.3 : 1.1));
    if (has(G, p, 'pharos')) { mine.forEach(u => u.asMul *= 1.1); foes.forEach(u => { u.hidden = false; u.gyges = 0; }); }
    if (has(G, p, 'stonehenge')) mine.forEach(u => u.manaMul *= 1.2);
    if (has(G, p, 'terracotta')) mine.forEach(u => { hpMul(u, 1.12); u.arm += 10; });
  }
  // Political: the law in force
  if (G.on.political && G.law) {
    if (G.law.id === 'walls') mine.filter(u => u.d.kinds[0] === 'guardian').forEach(u => u.arm += 25);
    if (G.law.id === 'games') mine.forEach(u => u.dmgMul *= 1.15);
    if (G.law.id === 'eye') X.eye = 1;
    if (G.law.id === 'builder') { const top = mine.slice().sort((a, b) => b.d.cost - a.d.cost || b.star - a.star)[0]; if (top) hpMul(top, 1.3); }
    if (G.law.id === 'phalanx') mine.forEach(u => { if (mine.some(v => v !== u && cheb(u, v) === 1)) u.arm += 12; });
    if (p.statesman === 'hammurabi' && G.law.by.includes(p.id)) mine.filter(u => u.d.realm === 'mesopotamia').forEach(u => hpMul(u, 1.15));
  }
  if (G.on.political && p.statesman === 'hatshepsut') mine.filter(u => u.d.realm === 'nile').forEach(u => hpMul(u, 1.12));
  // Terrestrial: fish feed the sea creatures
  if (G.on.terrestrial && p.fish) { mine.filter(u => L.SEA.has(u.cid)).forEach(u => hpMul(u, 1 + .1 * p.fish)); }
  if (G.descent) D.wearRelics(G, B, ctx.empty);
}

// what the layers do while a fight runs (wraps B.step)
// The pool: who has more at the water is counted all the time, and once a second that side heals. Level, and nobody does.
function drink(B, heal, dt) {
  const w = B.water; w.n = {A: 0, B: 0};
  for (const u of B.units) if (u.alive && L.isBank(u.c, u.r)) w.n[u.side]++;
  w.side = w.n.A === w.n.B ? null : w.n.A > w.n.B ? 'A' : 'B';
  if (w.side) w.held[w.side] += dt;
  if (B.t < w.next) return; w.next += 1;
  for (const u of B.units) if (u.alive && u.side === w.side) { const was = u.hp; heal(u, u.maxhp * L.POOL.heal); w.healed[u.side] += u.hp - was; }
}
function hookStep(B) {
  const step0 = B.step;
  const hit = (v, n, col) => {
    if (!v.alive) return; n = Math.round(n * 100 / (100 + Math.max(0, v.arm)));
    if (v.shield > 0) { const s = Math.min(v.shield, n); v.shield -= s; n -= s; }
    B.events.push({t: 'zap', u: v.uid, col}); if (n <= 0) return;
    v.hp -= n; B.events.push({t: 'dmg', u: v.uid, n, how: 'light'});
    if (v.hp <= 0) { if (v.revive && !v.revived) { v.revived = true; v.hp = Math.round(v.maxhp * v.revive); B.events.push({t: 'rise', u: v.uid}); } else { v.alive = false; v.hp = 0; B.events.push({t: 'die', u: v.uid}); } }
  };
  const heal = (u, n) => { if (!u.alive || u.hp >= u.maxhp) return; const h = Math.min(u.maxhp - u.hp, Math.round(n)); u.hp += h; if (h >= 8) B.events.push({t: 'heal', u: u.uid, n: h}); };
  B.step = dt => {
    for (const side of ['A', 'B']) {
      const X = B.side[side].lx; if (!X) continue;
      const mine = B.units.filter(u => u.alive && u.side === side), foes = B.units.filter(u => u.alive && u.side !== side);
      if (X.bless === 'zeus') { X.zeusT -= dt; if (X.zeusT <= 0) { X.zeusT += 3; const v = foes.sort((a, b) => b.hp - a.hp)[0]; if (v) hit(v, 110 + 35 * X.blessN, '#ffe680'); } }
      if (X.bless === 'ra' && B.t < 5 + X.blessN) for (const u of mine) { u.raAcc = (u.raAcc || 0) + u.maxhp * .04 * dt; if (u.raAcc >= 20) { heal(u, u.raAcc); u.raAcc = 0; } }
      if (X.sea) for (const u of mine) if (!L.SEA.has(u.cid)) { u.sea = (u.sea || 0) + u.maxhp * L.FINALE.sea * dt; if (B.t >= (u.seaAt || 1)) { u.seaAt = (u.seaAt || 1) + 1; const n = Math.min(u.hp - 1, Math.round(u.sea)); u.sea = 0; if (n > 0) { u.hp -= n; u.taken = (u.taken || 0) + n; u.drowned = (u.drowned || 0) + n; } } } // it wears them down, but never strikes the last blow
      if (X.marcus) for (const u of mine) { const add = Math.min(60 - (u.aur || 0), 4 * dt); if (add > 0) { u.aur = (u.aur || 0) + add; u.arm += add; if (u.gift?.arm?.id === 'marcus') u.gift.arm.v += add; } }
      if (X.nietzsche) for (const u of mine) if (!u.nz && u.hp < u.maxhp / 2) { u.nz = true; u.nzFrom = u.dealt || 0; u.dmgMul *= 1.15; }
    }
    if (B.water) drink(B, heal, dt);
    D.tickRelics(B, dt);
    for (const u of B.units) {
      if (u.tzu > 0) { u.tzu -= dt; if (u.tzu <= 0) { u.asMul /= 1.15; u.opened = u.basicDamage || 0; } }
      if (u.gyges > 0) { u.gyges -= dt; if (u.gyges <= 0) u.hidden = false; }
    }
    step0(dt);
    // Amo: a stun wears off sooner on his side
    for (const u of B.units) if (u.unfeeling) { const was = u.stunWas || 0; if (u.stun > was) { u.unfelt = (u.unfelt || 0) + (u.stun - was) * (1 - u.unfeeling); u.stun = was + (u.stun - was) * u.unfeeling; } u.stunWas = u.stun; }
    // An Eye for an Eye (Saga IV): the one who struck it down pays, though never with its life
    for (const v of B.units) {
      if (v.alive || v.eyeSeen || !B.side[v.side].lx?.eye) continue; v.eyeSeen = true;
      const by = B.units.find(u => u.uid === v.slainBy && u.alive); if (!by) continue;
      const n = Math.min(by.hp - 1, Math.round(by.maxhp * .2)); if (n > 0) { by.hp -= n; B.events.push({t: 'zap', u: by.uid, col: '#ff7a5c'}, {t: 'dmg', u: by.uid, n, how: 'light'}); }
    }
    // Odin: the fallen feed the rest
    for (const v of B.units) {
      if (v.alive || v.odinSeen) continue; v.odinSeen = true; const X = B.side[v.side].lx;
      if (X && X.bless === 'odin') for (const u of B.units) if (u.alive && u.side === v.side) { const m = 1.08 + .03 * X.blessN; u.dmgMul *= m; u.asMul *= m; B.events.push({t: 'zap', u: u.uid, col: '#9fd4ff', soft: true}); }
    }
  };
}
export function makeBattle(G, aP, aSpecs, bP, bSpecs, seed) {
  const haunted = !!bP?.boss, B = createBattle(aSpecs, bSpecs, seed, {formation: true, boss: haunted && Boss.BIG, solid: solidSquares(G, aP, bP), cover: G.on.walls && L.WALLS.cover}); // formation fights (js/formation.js)
  if (G.descent) D.meetGroup(G, B);
  applyLayers(G, B, 'A', aP, aSpecs); applyLayers(G, B, 'B', haunted ? null : bP, bSpecs);
  for (const u of B.units) u.mana = Math.min(u.mana, u.maxMana);
  if (G.on.oasis) B.water = {side: null, n: {A: 0, B: 0}, healed: {A: 0, B: 0}, held: {A: 0, B: 0}, next: 1};
  hookStep(B); return haunted ? Boss.haunt(G, B, aSpecs) : B;
}
function runOut(B) { let n = 0; while (!B.over && n++ < 2000) B.step(.05); if (!B.over) { B.over = true; B.winner = 'draw'; } return B; }

// once you are out of a playtest that plays on, the rivals' rounds still run
export function playOn(G) { if (!G.over && you(G).hp <= 0) endRound(G, {}); }

// you: set up this round's fight. Returns null on a carousel round (no fight).
export function startFight(G) {
  if (G.pending.length || G.over) return null;
  const rd = roundAt(G), me = you(G);
  if (rd.kind === 'carousel') { endRound(G, {}); return null; }
  if (!me.board.length) autoPlace(G);
  const mine = G.descent ? D.castShadow(G, specsOf(me.board)) : specsOf(me.board);
  let opp = null, theirs;
  if (G.descent) theirs = D.groupOf(G).army;
  else if (rd.kind === 'pve') theirs = wildArmy(G);
  else if (G.boss) { opp = G.players[1]; theirs = Boss.armyFor(G); }
  else {
    const live = rivals(G), recent = me.recent || [];
    let opts = live.filter(p => !recent.includes(p.id)); if (!opts.length) opts = live;
    opp = pick(G.R, opts); me.recent = [opp.id, ...recent].slice(0, Math.min(2, live.length - 1));
    theirs = atLine(G, opp, armyOf(G, opp));
  }
  G.fightNo++;
  // the tomb is shut: the Heir has whoever is in it, too
  const t = horizon(G) && me.tomb, h = t && !t.double && heirOf(G); if (h) { t.double = true; h.roster.push(unit(G, t.u.cid, t.u.star)); merge(G, h, t.u.cid); }
  const B = makeBattle(G, me, mine, opp, theirs, G.seed + G.round * 7919);
  G.fight = {B, opp: opp && opp.id, kind: rd.kind};
  // The same fight, same rolls, with your counsel sent home: counsel-ledger.js plays it out of sight to say what they changed.
  if (G.on.scholarly && me.counsel.length) G.fight.sendHome = () => makeBattle(G, {...me, counsel: []}, mine, opp, theirs, G.seed + G.round * 7919);
  return G.fight;
}
// what a lost fight costs once the law has had its say
function lawDamage(G, d) {
  const law = G.on.political && G.law && G.law.id;
  return law === 'games' ? d + 2 : law === 'builder' ? d + 3 : law === 'pax' ? Math.ceil(d / 2) : d;
}
// the rivals fight each other (out of sight), then everyone is paid and shops
export function finishFight(G) {
  const F = G.fight; if (!F) return null; if (!F.B.over) runOut(F.B);
  if (G.descent) return finishDepth(G, F);
  const rd = roundAt(G), st = rd.stage, me = you(G), won = F.B.winner === 'A', lost = F.B.winner === 'B';
  const surv = side => F.B.units.filter(u => u.alive && u.side === side);
  const res = {won, lost, dmg: 0, loot: [], kind: F.kind, opp: F.opp};
  const loseHp = (p, base) => { const d = lawDamage(G, base); p.hp -= d; return d; };
  if (F.kind === 'pve') {
    if (lost) res.dmg = loseHp(me, Math.max(1, damageFor(Math.max(st, 2), surv('B')) - 2));
    const n = won ? (st === 1 ? 1 : 2 + Math.floor(st / 2)) : 1; for (let i = 0; i < n; i++) { const it = randomComponent(G.R); me.tray.push(it); res.loot.push(it); }
    if (won && st >= 2) { me.gold += 2; res.gold = 2; }
  } else if (F.kind === 'boss') {
    const it = G.players[1], phase = Boss.phaseOf(G).name; res.boss = Boss.settle(G, F.B); it.hp = Boss.health(G);
    if (res.boss.dmg) res.dmg = loseHp(me, res.boss.dmg);
    if (res.boss.broke) {
      me.pvpWins++; me.streak = Math.max(1, me.streak + 1); me.gold += Boss.SPOILS.gold; res.gold = Boss.SPOILS.gold;
      for (let i = 0; i < Boss.SPOILS.parts; i++) { const x = randomComponent(G.R); me.tray.push(x); res.loot.push(x); }
      say(G, res.boss.slain ? `${it.name} is dead.` : `${phase} is broken. ${it.name} has ${it.hp}% left.`);
    } else { me.streak = Math.min(-1, me.streak - 1); say(G, `You take ${res.boss.took}% off ${it.name}. ${it.hp}% left.`); }
  } else {
    const opp = G.players[F.opp];
    if (won) { opp.hp -= damageFor(st, surv('A')); me.streak = Math.max(1, me.streak + 1); opp.streak = Math.min(-1, opp.streak - 1); me.pvpWins++; opp.last = 'lost'; }
    else if (lost) { res.dmg = loseHp(me, damageFor(st, surv('B'))); me.streak = Math.min(-1, me.streak - 1); opp.streak = Math.max(1, opp.streak + 1); opp.last = 'won'; }
    else { res.dmg = loseHp(me, STAGE_DMG[Math.min(st, 7)]); opp.hp -= STAGE_DMG[Math.min(st, 7)]; }
  }
  if (F.kind === 'pvp' && (won || lost)) { const o = G.players[F.opp]; if (takeTablet(G, won ? me : o, won ? o : me)) res.tablet = won ? 'won' : 'lost'; }
  if (G.on.walls && F.kind === 'pvp') { const o = G.players[F.opp]; if (won) res.wall = pullDown(G, me, o); else if (lost) res.wallLost = pullDown(G, o, me); }
  if (G.on.tomb && F.kind === 'pvp') { const o = G.players[F.opp]; if (won) res.robbed = rob(G, me, o); else if (lost) res.robbery = rob(G, o, me); }
  if (G.on.fields && won) res.field = winField(G, me, F.kind === 'pvp' ? G.players[F.opp] : null, F.B, 'A');
  else if (G.on.fields && lost && F.kind === 'pvp') res.fieldLost = winField(G, G.players[F.opp], me, F.B, 'B');
  if (G.on.line && F.kind === 'pvp' && (won || lost)) res.line = moveLine(G, won);
  me.last = won ? 'won' : lost ? 'lost' : 'draw';
  // after-fight healing
  if (won && G.on.scholarly) { if (me.counsel.includes('epicurus')) me.hp = Math.min(G.startHp, me.hp + (L.COUNSEL_BY.epicurus.fit(me.board, ctxOf(G, me)) ? 5 : 2)); }
  if (G.on.divine && me.blessing === 'dagda' && me.hp > 0) me.hp = Math.min(G.startHp, me.hp + (L.realmCount(me.board, 'wild') >= 2 ? 4 : 2));
  me.fish = 0;
  // dragons' quests
  const counts = traitCounts(specsOf(me.board)), tiers = {}; for (const k of Object.keys(counts)) tiers[k] = counts[k];
  const done = questsAfter(G.eggs, {rival: F.kind !== 'pve', won, lost, counts: tiers, hp: me.hp, flawless: won && surv('A').length === F.B.units.filter(u => u.side === 'A').length, gold: me.gold, units: owned(me), floor: me.board});
  for (const id of done) say(G, `${byId[id].name}’s egg hatches. From level 7 it can turn up in your shop.`);
  res.hatched = done;
  // the statesman's quest
  if (G.on.political && me.statesman && L.STATESMAN_BY[me.statesman].tier === 1 && me.pvpWins >= L.STATESMAN_QUEST && !me.greatOffered) {
    me.greatOffered = true; G.pending.push({kind: 'statesman', options: [...shuffle(G.R, L.STATESMEN.filter(s => s.tier === 2)).slice(0, 2).map(s => s.id), me.statesman], title: 'A greater statesman answers your call'});
  }
  G.history = G.history || []; G.history.push({r: rd.label, won, lost, dmg: res.dmg, opp: F.opp, ...res.boss && {caught: res.boss.caught}});
  G.fight = null;
  endRound(G, {[me.id]: won ? 'won' : 'lost'});
  return res;
}

function botFights(G) {
  if (G.boss) return;
  const rd = roundAt(G), st = rd.stage; if (rd.kind === 'carousel') return;
  const me = you(G), live = rivals(G).filter(p => !(G.fightLog && G.fightLog.includes(p.id)));
  const lastOpp = me.hp > 0 && G.history && G.history.length ? G.history[G.history.length - 1].opp : null;
  if (rd.kind === 'pve') { for (const p of live) { const R = rng(G.seed + p.id * 31 + G.round); if (R() < Math.max(.05, .45 - st * .08)) p.hp -= 2; p.gold += R() < .6 ? 2 : 0; if (G.on.fields && R() < .6) { const u = pick(R, armyOf(G, p).filter(u => !L.hasField(p, u.c, ROWS - 1 - u.r))); if (u) { (p.fields = p.fields || []).push({c: u.c, r: ROWS - 1 - u.r}); if (p.fields.length > L.FIELD.max) p.fields.shift(); } } } return; }
  const rest = shuffle(G.R, live.filter(p => p.id !== lastOpp));
  while (rest.length >= 2) {
    const a = rest.pop(), b = rest.pop(), A = flip(armyOf(G, a)), Bs = armyOf(G, b);
    if (!A.length || !Bs.length) continue;
    const F = runOut(makeBattle(G, a, A, b, Bs, G.seed + G.round * 131 + a.id * 7 + b.id));
    const sa = F.units.filter(u => u.alive && u.side === 'A'), sb = F.units.filter(u => u.alive && u.side === 'B');
    const law = d => lawDamage(G, d);
    if (F.winner === 'A') { b.hp -= law(damageFor(st, sa)); a.streak = Math.max(1, a.streak + 1); b.streak = Math.min(-1, b.streak - 1); a.pvpWins++; }
    else if (F.winner === 'B') { a.hp -= law(damageFor(st, sb)); b.streak = Math.max(1, b.streak + 1); a.streak = Math.min(-1, a.streak - 1); b.pvpWins++; }
    else { a.hp -= STAGE_DMG[Math.min(st, 7)]; b.hp -= STAGE_DMG[Math.min(st, 7)]; }
    if (F.winner === 'A') takeTablet(G, a, b); else if (F.winner === 'B') takeTablet(G, b, a);
    if (G.on.walls && F.winner !== 'draw') F.winner === 'A' ? pullDown(G, a, b) : pullDown(G, b, a);
    if (G.on.tomb && F.winner !== 'draw') F.winner === 'A' ? rob(G, a, b) : rob(G, b, a);
    if (G.on.fields && F.winner !== 'draw') F.winner === 'A' ? winField(G, a, b, F, 'A') : winField(G, b, a, F, 'B');
  }
}

// income for anyone; returns the parts, for the panel
export function incomeOf(G, p, won) {
  const parts = [['Base', 5]];
  const interest = G.on.political && G.law && G.law.id === 'austerity' ? 0 : Math.min(5, Math.floor(p.gold / 10)); if (interest) parts.push(['Interest', interest]);
  const s = Math.abs(p.streak), streak = s >= 5 ? 3 : s >= 4 ? 2 : s >= 2 ? 1 : 0; if (streak) parts.push([p.streak > 0 ? 'Win streak' : 'Loss streak', streak]);
  if (won) parts.push(['Win', 1]);
  if (upkeepOf(G, p)) parts.push([byId[p.carry.cid].name + '’s upkeep', -upkeepOf(G, p)]);
  if (won && G.on.political && G.law && G.law.id === 'triumph') parts.push(['Triumph', 2]);
  if (G.on.political && G.law && G.law.id === 'ostracism' && p.hp === Math.max(...alive(G).map(x => x.hp))) parts.push(['Ostracism', -2]);
  if (G.on.political && p.statesman === 'themistocles') parts.push(['Themistocles', 1]);
  if (G.on.mythic && p.relics.some(r => r.id === 'sampo')) parts.push(['The Sampo', 1]);
  const ctx = ctxOf(G, p);
  if (G.on.scholarly && p.counsel.includes('smith')) parts.push(['Adam Smith', ctx.routes > 0 ? 3 : 1]);
  if (G.on.scholarly && p.counsel.includes('keynes')) { const k = Math.floor(p.spentLast * (p.streak <= -2 ? .5 : .25)); if (k) parts.push(['Keynes', k]); }
  if (G.on.caravans && ctx.routes) parts.push(['Trade routes', ctx.routes * L.ROUTE_GOLD]);
  if (G.on.mythic && p.relics.some(r => r.id === 'draupnir')) parts.push(['Draupnir', 2]);
  if (G.on.political && G.law && G.law.id === 'flood' && !won && p.streak < 0) parts.push(['Flood clause', 3]);
  if (G.on.political && G.law && G.law.id === 'dole') parts.push(['Grain dole', 2]);
  if (G.on.political && G.law && G.law.id === 'poorlaw' && p.hp === Math.min(...alive(G).map(x => x.hp))) parts.push(['Poor law', 4]);
  if (has(G, p, 'zimbabwe')) parts.push(['Great Zimbabwe', 2]);
  if (has(G, p, 'colossus')) parts.push(['Colossus', 2]);
  if (has(G, p, 'persepolis')) parts.push(['Persepolis', 1]);
  return parts;
}
function endRound(G, results) {
  const st = stageOf(G), me = you(G);
  botFights(G);
  // the finale: the other you outlasts the rest, then stands up for one last meeting
  const other = acts(G) && G.players.find(p => p.other && !p.out);
  if (other) {
    if (other.hp <= 0 && !G.lastStand && rivals(G).some(p => p !== other)) other.hp = 1;
    if (!G.lastStand && me.hp > 0 && !rivals(G).some(p => p !== other)) { G.lastStand = G.round; other.hp = Math.max(other.hp, (horizon(G) ? L.HORIZON : L.FINALE).last); say(G, `Only you two are left. ${other.name} rises with ${other.hp} health.`); }
  }
  if (G.on.tomb && roundAt(G).kind !== 'carousel') for (const p of G.players) if (p.tomb) p.tomb.left--;
  // knock-outs: their creatures go back to the pool
  let order = G.players.filter(p => !p.out).length;
  // Lowest HP goes out first. Resolve simultaneous ties in seat order.
  const fallen = G.players.filter(p => p.hp <= 0 && !p.out).sort((a,b) => a.hp - b.hp || b.id - a.id);
  for (const p of fallen) {
    p.out = order--; p.hp = 0;
    if (p.tomb) comeBack(p);
    for (const u of [...p.roster, ...p.board, ...p.bench]) give(G.pool, u.cid, STAR_COPIES[u.star], byId[u.cid].cost);
    p.roster = []; if (G.tablet === p.id) { const heir = shuffle(G.R, alive(G))[0]; G.tablet = heir ? heir.id : null; } // the Tablet never leaves the game with its keeper
    if (p.bot) returnShop(G, p); say(G, p === me ? 'You are out.' : `${p.name} is out.`);
  }
  // playtests (tools/playtest-agora.mjs) set setup.untilLast to let the rivals play on after you fall
  if (me.hp <= 0 && !(G.setup.untilLast && rivals(G).length > 1)) { if (G.setup.untilLast) for (const p of rivals(G)) p.out = 1; G.over = {place: me.out, won: me.out === 1}; return; }
  if (!rivals(G).length) { me.out = 1; G.over = {place: 1, won: true}; say(G, G.boss ? 'It is over, and you are still here.' : 'You are the last keeper standing.'); return; }
  // income, experience and the rivals' turn at the shop
  for (const p of alive(G)) {
    const parts = incomeOf(G, p, roundAt(G).kind !== 'carousel' && (results[p.id] === 'won' || p.last === 'won')); // no fight, no win to pay
    if (G.setup.relaxed && p === me) parts.push(['Practice', 2]);
    const gold = parts.reduce((s, x) => s + x[1], 0); p.gold += gold; if (p === me) G.lastIncome = parts;
    addXP(p, (G.setup.quick ? 4 : 2) + (has(G, p, 'nalanda') ? 2 : 0) + (has(G, p, 'ziggurat') ? 2 : 0) + (has(G, p, 'library') && !G.on.scholarly ? 2 : 0)
      + (G.on.political && G.law && G.law.id === 'colonies' ? 1 : 0) + (G.on.political && p.statesman === 'augustus' ? 1 : 0) + (G.on.mythic && p.relics.some(r => r.id === 'sampo') ? 1 : 0));
    if (G.on.political && G.law && G.law.stages <= 0) { /* expired below */ }
  }
  if (G.law && sits(G, roundAt(G, G.round + 1))) { G.law.stages--; if (G.law.stages <= 0) G.lawPrev = G.law; }
  if (G.foes && roundAt(G).kind === 'pve') for (const p of rivals(G)) for (let n = G.foes.drops; n >= 1 || n > 0 && G.R() < n; n--) p.tray.push(randomComponent(G.R));
  for (const p of rivals(G)) if (!p.boss) botTurn(G, p, st);
  G.round++;
  G.entrances = []; for (const p of alive(G)) enter(G, p);
  startRound(G);
}

// ------------------------------------------------------------------ the rivals' turn
// a rival puts on what it holds: armour on Guardians, blades and rods on the rest, its best creature first
const TOUGH = ['mail', 'cloak', 'girdle'];
function arm(G, p) {
  if (!G.foes) return;
  const field = botArmyUnits(p);
  for (const pass of [0, 1]) for (let i = p.tray.length - 1; i >= 0; i--) for (const u of field) {
    if (!pass && (byId[u.cid].kinds[0] === 'guardian') !== TOUGH.includes(p.tray[i])) continue;
    const r = giveItem(u.items, p.tray[i]); if (r) { u.items = r.items; p.tray.splice(i, 1); break; }
  }
}
function botTurn(G, p, st) {
  const R = G.R, target = [0, 3, 5, 6, 7, 8, 9, 9][Math.min(st + 1, 7)];
  if (!p.egg && st >= 4 && G.R() < .12) { const ds = eggList(G); if (ds.length) p.egg = pick(R, ds).id; }
  while (p.lvl < target && spendable(G, p) >= 4 + (st >= 3 ? 10 : 0)) { p.gold -= 4; addXP(p, 4); }
  const keep = st <= 2 ? 10 : st <= 4 ? 30 : p.hp < 40 ? 0 : 20;
  // a wonder, now and then
  if (G.on.monumental && p.gold > keep + 4 && R() < .55) { const w = p.focus && G.wonders[p.focus].by == null ? p.focus : (regionWonders(G).filter(w => G.wonders[w.id].by == null)[0] || {}).id; if (w) { p.focus = w; lay(G, p, w, 2 + Math.floor(st / 2), false); } }
  let rolls = 0;
  for (;;) {
    for (let i = 0; i < SHOP; i++) {
      const cid = p.shop[i]; if (!cid) continue; const d = byId[cid], price = priceOf(G, cid);
      const fits = d.dragon || d.realm === p.realm || d.kinds[0] === p.kind || (!p.plain && botWants(p, cid)), pairs = p.roster.some(u => u.cid === cid && u.star < 3), room = p.roster.length < p.lvl + 4;
      if (spendable(G, p) >= price && (fits || pairs || p.roster.length < p.lvl) && (room || pairs)) buy(G, i, p);
    }
    if (p.gold - 2 < keep || rolls >= 5 || spendable(G, p) < 4) break; p.gold -= 2; rolls++; fillShop(G, p);
  }
  const value = u => byId[u.cid].cost * STAR_COPIES[u.star] + (byId[u.cid].realm === p.realm || byId[u.cid].kinds[0] === p.kind ? 1.5 : 0);
  while (p.roster.length > p.lvl + 4) { const w = p.roster.filter(u => !isCarried(u)).sort((a, b) => value(a) - value(b))[0]; sell(G, w.uid, p); }
  arm(G, p);
  if (G.on.tomb) digFor(G, p);
}

// ------------------------------------------------------------------ playing yourself, for tests and ?auto=1
// a plain player of the Descent: pairs first, then the costliest card, the best team on the floor
function autoDepth(G) {
  const me = you(G); while (G.pending.length) answer(G, G.pending[0].options[0]);
  const own = cid => owned(me).filter(u => u.cid === cid && u.star < 3).length, worth = u => byId[u.cid].cost * STAR_COPIES[u.star];
  for (let guard = 0; me.gold > 0 && guard++ < 20;) {
    const i = me.shop.map((cid, i) => [cid ? own(cid) * 4 + byId[cid].cost : -1, i]).sort((a, b) => b[0] - a[0])[0];
    if (i[0] < 0) { if (!roll(G)) break; continue; }
    if (benchFull(me)) sell(G, me.bench.slice().sort((a, b) => worth(a) - worth(b))[0].uid);
    if (!buy(G, i[1])) break;
  }
  field(G);
  for (let i = me.tray.length - 1; i >= 0; i--) { const u = me.board.slice().sort((a, b) => worth(b) - worth(a)).find(x => giveItem(x.items, me.tray[i])); if (u) giveItemTo(G, i, u.uid); }
}
// put the best team you own on the floor, tanks in front and archers behind
export function field(G, p = you(G)) {
  const all = [...p.board, ...p.bench], team = botArmyUnits({...p, realm: null, kind: null}, all);
  for (const u of all) { delete u.c; delete u.r; }
  p.board = team; p.bench = all.filter(u => !team.includes(u));
  for (const s of flip(offSolid(G, p, placeArmy(specsOf(team))))) Object.assign(team.find(u => u.uid === s.uid0), {c: s.c, r: s.r});
}
export function autoTurn(G) {
  if (G.descent) return autoDepth(G);
  const me = you(G);
  let guard = 0;
  while (G.pending.length && guard++ < 10) {
    const q = G.pending[0];
    if (q.kind === 'senate') answer(G, {law: 0, buy: me.gold > 30 ? 1 : 0, bribe: !!q.bribe && G.R() < .5, move: moveReady(G) && G.R() < .5});
    else if (q.kind === 'tile' || q.kind === 'carousel') answer(G, 0);
    else if (q.kind === 'mat') answer(G, 'none');
    else if (q.kind === 'bargain') answer(G, me.hp > 35 ? q.options[0] : 'refuse');
    else answer(G, q.options[0]);
  }
  const st = stageOf(G);
  while (me.lvl < [0, 3, 5, 6, 7, 8, 9, 9][Math.min(st + 1, 7)] && spendable(G) >= 4 + (st >= 3 ? 10 : 0)) buyXP(G);
  for (let k = 0; k < 3; k++) { for (let i = 0; i < SHOP; i++) if (me.shop[i] && spendable(G) >= priceOf(G, me.shop[i]) + 2) buy(G, i); if (me.gold > 30) roll(G); }
  while (me.bench.length > 6) sell(G, me.bench.filter(u => !isCarried(u)).sort((a, b) => byId[a.cid].cost - byId[b.cid].cost)[0].uid);
  autoPlace(G);
  for (let i = me.tray.length - 1; i >= 0; i--) { const u = me.board.find(x => x.items.length < 3); if (u) giveItemTo(G, i, u.uid); }
  if (G.on.monumental && me.gold > 40) { const w = regionWonders(G).find(w => G.wonders[w.id].by == null); if (w) layStone(G, w.id, 4); }
}

// Checkpoint between decisions only. Preserve the random stream as well as
// shared references so undo and reload cannot change the next roll.
// The first adviser is part of shopping. Preserve that offer across undo
// and reload, but keep every other unanswered decision out of saves.
export function openingCounsel(G) {
  const q = G.pending[0];
  return !!(advisedFirst(G) && G.round === 1 && G.on.scholarly &&
    G.pending.length === 1 && q.kind === 'counsel' &&
    !you(G).counsel.length && Array.isArray(q.options) && q.options.length &&
    q.options.every(id => counselPool(G).some(c => c.id === id)));
}
export function snapshot(G) {
  if (G.fight || (G.pending.length && !openingCounsel(G)) || G.over) return null;
  return JSON.stringify({v: 1, cursor: G.R.state(), game: G});
}
export function restore(data) {
  const {v, cursor, game: G} = JSON.parse(data);
  if (v !== 1 || !Number.isInteger(cursor) || !Array.isArray(G?.players) ||
      !(G.descent ? [1] : G.boss ? [2] : [4, PLAYERS]).includes(G.players.length) || !G.setup || G.fight ||
      G.over || (G.pending.length && !openingCounsel(G)) || !REGIONS.includes(G.region)) throw Error('Invalid planning save');
  if (!fullRoster && G.players.some(p => [...p.board,...p.bench,...p.roster,...p.tomb ? [p.tomb.u] : []].some(u=>!RIGGED.has(u.cid)) ||
      p.shop.some(id=>id && !RIGGED.has(id)) || p.counsel.some(id=>!RIGGED.has('ph-'+id) && !L.COUNSEL_BY[id]?.saga)))
    throw Error('Saved formation contains an unavailable rig');
  G.R = rng(cursor);
  if (G.senate) for (const entry of G.senate.prefs) entry.p = G.players[entry.p.id];
  if (G.carouselAfter) G.carouselAfter = G.carouselAfter.map(p => G.players[p.id]);
  return G;
}
