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
import {createBattle, rng, statsOf, traitCounts, tierOf, COLS, ROWS, HALF} from '../../../js/sim.js';
import {roundOf, damageFor, STAGE_DMG, placeArmy, flip, START_HP, PLAYERS} from '../../../js/lobby.js';
import {RIVALS} from '../../../js/lines.js';
import {randomComponent, giveItem, isComp, randomItem} from '../../../js/items.js';
import {makeEggs, questsAfter, dragonSlot, hatched} from '../../../js/dragons.js';
import * as L from './layers.js';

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
export const counselPool = G => G.setup.saga || (G.setup.prototypeGame && G.home === 'mideast') ? L.SAGA_COUNSEL : counsellors;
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
export const eggList = (G, region = G.region) => regionDragons(region).filter(allowed(G, 'champions'));
const relicList = G => L.RELICS.filter(allowed(G, 'relics'));
export const fullCopies = cid => COPIES[byId[cid].cost];

// ------------------------------------------------------------------ a new game
// setup: {layers: [...ids], region: 'mideast', seed: number, name: 'You'}
export function newGame(setup) {
  const on = {}; for (const k of setup.layers || []) on[k] = true;
  const seed = (setup.seed ?? Math.floor(Math.random() * 1e9)) >>> 0, R = rng(seed);
  const home = REGIONS.includes(setup.region) ? setup.region : 'mideast';
  const pool = {}; for (const c of roster) pool[c.id] = COPIES[c.cost];
  const startHp = setup.saga ? L.SAGA_HP : setup.quick ? 32 : on.odyssey ? L.ODYSSEY_HP : START_HP;
  const G = {setup, on, seed, R, home, region: home, pool, round: 1, uid: 1, log: [], pending: [], over: null, stageSeen: 0,
    law: null, stoneLaw: null, lawPrev: null, lastSenate: null, dice: null, raid: null, wonders: {}, market: {last: {}, idle: {}}, eggs: null, fightNo: 0, startHp};
  G.eggs = makeEggs2(G, home);
  const order = shuffle(R, RIVALS.map((_, i) => i)), kinds = Object.keys(KINDS);
  G.players = [player(G, 0, setup.name || 'You', '', false)];
  for (let i = 1; i < (setup.quick ? 4 : PLAYERS); i++) {
    const w = RIVALS[order[(i - 1) % RIVALS.length]], p = player(G, i, w.name, w.title, true);
    p.style = w.style; p.lines = w.lines || []; p.kind = w.kind || pick(R, kinds); p.realm = homeRealm(G, w.home);
    G.players.push(p);
  }
  for (const w of L.WONDERS) G.wonders[w.id] = {by: null, prog: {}};
  // Saga: the champion you carried here waits outside (enter, below). Coming alone costs health instead (layers.js).
  const carried = setup.saga && setup.carry && roster.some(c => c.id === setup.carry.cid) ? setup.carry : null;
  if (setup.saga && setup.alone) you(G).hp -= L.SAGA_ALONE;
  G.foes = setup.saga && L.SAGA_FOES[setup.sagaMap || 1] || null;
  if (carried) {
    const star = carried.star || 1, scars = Number.isFinite(carried.scars) ? Math.min(L.SCAR_MAX, Math.max(0, Math.floor(carried.scars))) : 1, by = L.ENTRY[carried.by] ? carried.by : 'ibnsina', d = byId[carried.cid];
    const legacy = carried.legacy && Number.isFinite(carried.legacy.hp) && Number.isFinite(carried.legacy.atk) ? {hp: Math.round(carried.legacy.hp), atk: Math.round(carried.legacy.atk)} : null;
    you(G).carry = {cid: d.id, star, scars, by, ...(carried.corrupt && {corrupt: true}), ...carried.now && {now: true}, ...(typeof carried.item === 'string' && carried.item && {item: carried.item}), ...(legacy && {legacy})};
    if (G.foes) { // the rivals won their own first match, and each of them carries somebody too
      const gap = id => Math.abs(byId[id].cost - d.cost), near = ids => shuffle(R, ids.filter(id => id !== d.id)).sort((a, b) => gap(a) - gap(b));
      const hunters = near(L.NEMESES[L.threatOf(d)].filter(id => roster.some(c => c.id === id)));
      rivals(G).forEach((p, i) => {
        const nemesis = i < G.foes.nemeses, kin = regionPool(home).filter(c => c.realm === p.realm || c.kinds[0] === p.kind);
        const cid = nemesis ? hunters[i % hunters.length] : near((kin.length ? kin : regionPool(home)).map(c => c.id))[0] || hunters[0];
        const ease = G.foes.rivalEase || 0;
        p.carry = {cid, star, scars: Math.max(0, scars - ease), nemesis, by: pick(R, Object.keys(L.ENTRY))}; if (nemesis) p.kind = byId[cid].kinds[0];
      });
    }
  }
  // everyone starts with one one-cost creature and one item component
  for (const p of G.players) {
    if (setup.sagaMap === 4) { p.statesman = 'hammurabi'; p.smStage = -9; }
    if (setup.sagaMap === 5) p.seekGate = true;
    const list = shopList(G), low = Math.min(...list.map(c => c.cost)), ones = list.filter(c => c.cost === low), cid = pick(R, ones).id;
    if (take(pool, cid)) { const u = unit(G, cid, 1); if (p.bot) p.roster.push(u); else { p.bench.push(u); } }
    if (!p.bot || (G.foes && G.foes.kit !== 0)) p.tray.push(randomComponent(R));
    if (p.bot) arm(G, p);
  }
  if (carried?.now) enter(G, you(G)); // a trial starts with its champion already inside
  startRound(G);
  return G;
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
  return {id, name, title, bot, hp: G.startHp, gold: (G.setup.quick ? 5 : 2) + (!bot && G.setup.relaxed ? 4 : 0) + (!bot && G.setup.sagaMap === 4 ? 2 : 0), lvl: 3, xp: 0, streak: 0, wins: 0, pvpWins: 0, out: 0,
    board: [], bench: [], roster: [], shop: [], lock: false, tray: [], freeRolls: 0,
    counsel: [], blessing: null, relics: [], statesman: null, smUsed: -9, tiles: [], ore: 0, fish: 0, focus: null,
    spent: 0, spentLast: 0, backed: null, last: null, history: []};
}
function unit(G, cid, star, items) { return {uid: G.uid++, cid, star, items: items ? items.slice() : []}; }
export const you = G => G.players[0];
export const alive = G => G.players.filter(p => p.hp > 0);
export const rivals = G => G.players.filter(p => p.bot && p.hp > 0);
export const stageOf = G => roundOf(G.round).stage;
export const label = G => roundOf(G.round).label;
const say = (G, s) => { G.log.push({r: label(G), s}); if (G.log.length > 80) G.log.shift(); };

// ------------------------------------------------------------------ prices (Mercantile and the senate's laws)
export const activeLaws = G => [G.law, G.stoneLaw].filter(Boolean);
export const hasLaw = (G, id) => !!(G.on.political && activeLaws(G).some(l => l.id === id));
export function priceOf(G, cid) {
  const d = byId[cid]; let p = d.cost;
  if (G.on.mercantile) p += L.marketDelta(left(G.pool, cid), fullCopies(cid), d.cost, G.market.idle[cid] || 0);
  if (G.on.political) for (const law of activeLaws(G)) {
    if (law.id === 'levy' && d.kinds[0] === law.who) p += 1;
    if (law.id === 'patron' && d.realm === law.who) p -= 1;
    if ((law.id === 'sumptuary' || law.id === 'sumptuary_seal') && d.cost >= 4) p += 1;
    if (law.id === 'sumptuary_seal' && d.cost === 2) p -= 1;
  }
  return Math.max(1, p);
}
export function sellValue(G, u) { const p = G.on.mercantile ? priceOf(G, u.cid) : byId[u.cid].cost; return p * STAR_COPIES[u.star] - (u.star > 1 ? 1 : 0); }
export const rollCost = (G, p) => {
  if (p.freeRolls > 0) return 0;
  let c = ROLL;
  if (hasLaw(G, 'conscription') || hasLaw(G, 'open_market')) c -= 1;
  if (hasLaw(G, 'marsh_peace')) c += 1;
  return Math.max(1, c);
};
export const xpCost = G => hasLaw(G, 'open_market') ? XPBUY + 1 : XPBUY;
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
  for (let i = 0; i < SHOP; i++) { const dr = eggs.length ? dragonSlot(G.pool, eggs, p.lvl, G.R) : null; p.shop.push(dr || drawCard(G, drawCost(G, p.lvl))); }
}
const owned = p => [...p.board, ...p.bench, ...p.roster];
const benchFull = p => p.bench.length >= BENCH;
// three alike make one a star higher; items move to it (extras go to the tray)
function merge(G, p, cid) {
  for (let again = true; again;) {
    again = false;
    for (const star of [1, 2]) {
      const all = owned(p).filter(u => u.cid === cid && u.star === star); if (all.length < 3) continue;
      const three = all.slice(0, 3), keep = three.find(u => p.board.includes(u)) || three[0];
      const items = three.flatMap(u => u.items);
      for (const u of three) if (u !== keep) remove(p, u);
      const carry = three.find(isCarried); if (carry) { keep.scars = Math.max(keep.scars || 0, carry.scars || 0); keep.carried = true; }
      if (three.some(u => u.plat)) keep.plat = true; // the carried champion lives on in the merged one
      if (three.some(u => u.corrupt)) keep.corrupt = true;
      if (three.some(u => u.nemesis)) keep.nemesis = true;
      const heir = three.find(u => u.legacy); if (heir) keep.legacy = heir.legacy;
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
// Saga's carried champion: marked by its scars (or traded in mid-match), and never for sale.
export const isCarried = u => u.scars > 0 || !!u.carried;
// a carried champion comes in once its keeper meets the condition, from ENTRY_STAGE on. True if it entered.
function enter(G, p) {
  const k = p.carry; if (!k || p.entered || !k.now && (stageOf(G) < L.ENTRY_STAGE || !L.ENTRY[k.by].met(p.bot ? botArmyUnits(p) : p.board, p, G))) return false;
  const d = byId[k.cid], w = d.dragon ? 2 : 1, floor = !p.bot && places(p) + w <= p.lvl && !(d.dragon && p.board.some(x => byId[x.cid].dragon));
  if (!p.bot && !floor && benchFull(p)) return false; // nowhere to stand yet: it tries again next round
  const star = Math.min(3, k.star), u = Object.assign(unit(G, k.cid, star), {scars: k.scars, carried: true}, k.star > 3 && {plat: true}, k.corrupt && {corrupt: true}, k.nemesis && {nemesis: true}, k.legacy && {legacy: k.legacy}, k.item && {items: [k.item]});
  take(G.pool, k.cid, STAR_COPIES[star]);
  if (p.bot) p.roster.push(u);
  else { p.bench.push(u); if (floor) stand(G, p, u); }
  p.entered = G.round; merge(G, p, k.cid);
  say(G, `${d.name} ${p.bot ? 'joins ' + p.name : 'has come for you'}.`);
  (G.entrances = G.entrances || []).push({p: p.id, cid: k.cid, uid: u.uid, star: k.star, nemesis: !!k.nemesis});
  return true;
}
export function sell(G, uid, p = you(G)) {
  const u = owned(p).find(x => x.uid === uid); if (!u || isCarried(u)) return false;
  p.gold += sellValue(G, u); give(G.pool, u.cid, STAR_COPIES[u.star], byId[u.cid].cost);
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
export function buyXP(G, p = you(G)) { const c = xpCost(G); if (spendable(G, p) < c || p.lvl >= MAXLVL) return false; p.gold -= c; p.spent += c; addXP(p, 4); return true; }
export function toggleLock(G) { you(G).lock = !you(G).lock; }

// ------------------------------------------------------------------ your floor: rows HALF..ROWS-1
export const places = p => placesOf(p.board);
// Read the same placement constraints for the preview and the committed move.
export function placementAt(G, uid, c, r) {
  const p=you(G), u=owned(p).find(x=>x.uid===uid);
  if (!u || !Number.isInteger(c) || !Number.isInteger(r) || r<HALF || r>=ROWS || c<0 || c>=COLS) return {reason:'Choose your half of the board.'};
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
  const d = byId[u.cid], r0 = d.range >= 3 ? ROWS - 1 : d.range === 2 ? ROWS - 2 : HALF;
  for (const r of [r0, ...[HALF, HALF + 1, HALF + 2, HALF + 3].filter(r => r !== r0)])
    for (const c of [3, 2, 4, 1, 5, 0, 6]) if (!p.board.some(x => x.c === c && x.r === r)) return place(G, u.uid, c, r);
}
export function giveItemTo(G, trayIdx, uid) {
  const p = you(G), it = p.tray[trayIdx], u = owned(p).find(x => x.uid === uid); if (!it || !u) return false;
  const r = giveItem(u.items, it); if (!r) return false; u.items = r.items; p.tray.splice(trayIdx, 1); return r.made || true;
}
// Saga III: the Tablet of Destinies bonds only to a Mesopotamian creature.
export function relicReason(G, relicId, u) {
  if (!u) return 'Choose a creature first.';
  if (G.setup.sagaMap === 3 && relicId === 'tablet' && byId[u.cid].realm !== 'mesopotamia')
    return 'The Tablet of Destinies bonds only to a Mesopotamian creature.';
  return null;
}
export function equipRelic(G, relicId, uid) {
  const me = you(G), r = me.relics.find(x => x.id === relicId), u = owned(me).find(x => x.uid === uid);
  if (!r || !u || relicReason(G, relicId, u)) return false;
  r.uid = uid; return true;
}
export function roundKind(G, round = G.round) {
  const k = roundOf(round).kind;
  if (G.setup.sagaMap === 4 && k === 'carousel') return 'senate';
  if (G.setup.sagaMap === 5 && k === 'carousel') return 'pvp';
  return k;
}

// ------------------------------------------------------------------ rounds
export function startRound(G) {
  const R = G.R, rd = roundOf(G.round), st = rd.stage, me = you(G);
  if (G.on.mercantile) marketTick(G);
  // a new stage
  if (st !== G.stageSeen) {
    G.stageSeen = st;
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
  if (G.round === 1 && G.on.divine) {
    // gods whose homeland has creatures in this shop come first, so the offer is never three blessings for creatures you can't buy
    const live = b => b.realms.some(k => shopList(G).some(c => c.realm === k)) ? 0 : 1;
    const offer = () => shuffle(R, L.BLESSINGS).sort((a, b) => live(a) - live(b)).slice(0, 3);
    const opts = G.setup.sagaMap === 2 ? L.SAGA_BLESSINGS.map(id => L.BLESSING_BY[id]) : offer(); // Saga II: Marduk or Ishtar
    G.pending.unshift({kind: 'blessing', options: opts.map(b => b.id), title: 'A god’s blessing'});
    for (const p of rivals(G)) p.blessing = pick(R, offer()).id;
  }
  if (G.on.water && st > 1 && G.tideSeen !== st) { G.tideSeen = st; say(G, `The tide rises: ${L.TIDE[L.tideOf(st)]}.` + (L.tideHigh(st) && !L.tideHigh(st - 1) ? ' High tide: Marid and Bahamut wake.' : '')); }
  G.rain = !!(G.on.water && rd.kind === 'pve');
  if (G.on.scholarly && (advisedFirst(G) ? G.round === 1 || L.COUNSEL_ROUNDS.slice(1).includes(rd.label) : L.COUNSEL_ROUNDS.includes(rd.label))) offerCounsel(G);
  if (G.on.political) {
    if (G.setup.sagaMap === 4) {
      if ((st === 1 && rd.step === 3) || roundKind(G) === 'senate') senateOpen(G);
    } else if (st >= 2 && rd.step === 2) senateOpen(G);
  }
  // Saga III: midpoint trade once, as stage 4 opens
  if (G.setup.sagaMap === 3 && st === 4 && !G.tradeDone) openMidpoint(G);
  // Pandora's box
  for (const p of alive(G)) for (const r of p.relics) if (r.id === 'pandora' && !r.opened && G.round >= r.opens) openPandora(G, p, r);
  // the dice
  if (G.on.terrestrial && G.round > 1) rollDice(G);
  // the carousel (no fight that round)
  if (roundKind(G) === 'carousel') {
    if (G.setup.sagaMap === 3 && [2, 4, 6].includes(st)) {
      // Saga III: relics only at the stage 2, 4 and 6 carousels
      offerRelics(G);
    } else {
      const costs = st <= 2 ? [1, 1, 1, 2, 2, 2, 3, 3, 3] : st <= 3 ? [2, 2, 2, 3, 3, 3, 4, 4, 4] : [3, 3, 3, 4, 4, 4, 4, 5, 5];
      const offer = costs.map(c => drawCard(G, c)).filter(Boolean).map(cid => ({cid, item: randomComponent(R)}));
      // One tie-break each. A sort may ask for the same pair more than once, and Node and the browser do not ask equally often.
      const order = alive(G).map(p => ({p, tie: R()})).sort((a, b) => a.p.hp - b.p.hp || a.tie - b.tie).map(x => x.p);
      const before = order.slice(0, order.indexOf(me) < 0 ? order.length : order.indexOf(me));
      for (const p of before) if (p.bot) botCarousel(G, p, offer);
      G.carouselAfter = me.hp > 0 ? order.slice(order.indexOf(me) + 1).filter(p => p.bot) : [];
      if (me.hp > 0 && offer.length) G.pending.push({kind: 'carousel', options: offer, title: 'The carousel'});
      else finishCarousel(G, offer);
      G.carouselOffer = offer;
      if (G.on.mythic && [2, 4, 6].includes(st)) offerRelics(G);
    }
  }
  for (const p of alive(G)) { if (!(p === me && me.lock && me.shop.length)) fillShop(G, p); }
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
  if (!extra) for (const p of rivals(G)) { const o = shuffle(G.R, pool.filter(c => !p.counsel.includes(c.id))).slice(0, 3); if (!o.length) continue; const fit = o.find(c => c.fit(botArmyUnits(p), ctxOf(G, p))); p.counsel.push((fit || o[0]).id); }
}
function relicOfferFor(G, p) {
  const avail = relicList(G).filter(r => !p.relics.some(x => x.id === r.id));
  if (G.setup.sagaMap === 3 && stageOf(G) === 2 && avail.some(r => r.id === 'tablet')) {
    const rest = shuffle(G.R, avail.filter(r => r.id !== 'tablet')).slice(0, 2).map(r => r.id);
    return ['tablet', ...rest];
  }
  return shuffle(G.R, avail).slice(0, 3).map(r => r.id);
}
function offerRelics(G) {
  const me = you(G), opts = relicOfferFor(G, me);
  if (opts.length) G.pending.push({kind: 'relic', options: opts, title: G.setup.sagaMap === 3 ? 'Choose a relic' : 'A relic'});
  if (G.setup.sagaMap === 3) {
    // Saga III: rivals play by the same rules — every alive rival picks from 3 relics (Tablet included at stage 2)
    for (const p of rivals(G)) {
      const ro = relicOfferFor(G, p); if (!ro.length) continue;
      const units = botArmyUnits(p), hasMeso = units.some(u => byId[u.cid].realm === 'mesopotamia');
      const eligible = ro.filter(id => id !== 'tablet' || hasMeso);
      const id = pick(G.R, eligible.length ? eligible : ro);
      p.relics.push({id, uid: null, opens: G.round + 3});
    }
    return;
  }
  for (const p of rivals(G)) if (G.R() < .8) { const r = pick(G.R, relicList(G).filter(x => !p.relics.some(y => y.id === x.id))); if (r) p.relics.push({id: r.id, uid: null, opens: G.round + 3}); }
}
// ------------------------------------------------------------------ Saga III: the midpoint trade (once, before stage 4)
function unitStats(spec) {
  const star = Math.min(3, spec.star || 1), s = statsOf(spec.cid, star);
  const hpM = L.scarHealth(spec.scars || 0) * (spec.plat ? L.PLATINUM.hp : 1) * (spec.corrupt ? L.CORRUPT.hp : 1);
  const dmgM = L.scarDamage(spec.scars || 0) * (spec.plat ? L.PLATINUM.dmg : 1) * (spec.corrupt ? L.CORRUPT.dmg : 1);
  return {hp: Math.round(s.hp * hpM), atk: Math.round(s.atk * dmgM), star: spec.plat ? 4 : star, scars: spec.scars || 0, plat: !!spec.plat, corrupt: !!spec.corrupt};
}
function rarerReplacement(G, curCid) {
  const cur = byId[curCid], pool = shopList(G).filter(c => c.id !== curCid && !c.dragon);
  const wantCost = cur.cost < 5 ? Math.min(5, Math.max(4, cur.cost + 2)) : 5;
  let opts = pool.filter(c => c.cost === wantCost);
  if (!opts.length) opts = pool.filter(c => c.cost > cur.cost);
  if (!opts.length) opts = pool;
  return pick(G.R, opts).id;
}
export function midpointPreview(subject, replacementCid, extra = {}) {
  const now = unitStats(subject);
  const nextScars = Math.min(L.SCAR_MAX, (subject.scars || 0) + 1);
  const keep = unitStats({...subject, scars: nextScars});
  const trade = unitStats({cid: replacementCid, star: 1, scars: 0, plat: false, corrupt: false});
  const at2 = unitStats({cid: replacementCid, star: 2, scars: 0, plat: false, corrupt: false});
  const share = L.legacyShare(extra.stage || 4);
  const corrupt = unitStats({...subject, corrupt: true});
  return {now, keep: {...keep, scars: nextScars}, trade: {...trade, cid: replacementCid, item: extra.item || null, at2: {hp: at2.hp + Math.round(now.hp * share), atk: at2.atk + Math.round(now.atk * share)}}, corrupt};
}
function subjectOf(p) {
  const all = owned(p);
  const carried = all.find(isCarried);
  if (carried) return {u: carried, cid: carried.cid, star: carried.plat ? 4 : carried.star, scars: carried.scars || 0, plat: !!carried.plat, corrupt: !!carried.corrupt, uid: carried.uid};
  if (p.carry) return {u: null, cid: p.carry.cid, star: p.carry.star || 1, scars: p.carry.scars || 0, plat: (p.carry.star || 1) > 3, corrupt: !!p.carry.corrupt, uid: null};
  const top = all.slice().sort((a, b) => byId[b.cid].cost * STAR_COPIES[b.star] - byId[a.cid].cost * STAR_COPIES[a.star])[0];
  return top ? {u: top, cid: top.cid, star: top.star, scars: top.scars || 0, plat: !!top.plat, corrupt: !!top.corrupt, uid: top.uid} : null;
}
function applyMidpoint(G, p, choice, repCid, subjectUid, item) {
  const u = subjectUid != null ? owned(p).find(x => x.uid === subjectUid) : owned(p).find(isCarried);
  const cid = u ? u.cid : p.carry?.cid;
  if (!cid) return;
  if (choice === 'keep') {
    const nextScars = Math.min(L.SCAR_MAX, ((u ? u.scars : p.carry?.scars) || 0) + 1);
    if (u) { u.scars = nextScars; u.carried = true; }
    if (p.carry) p.carry.scars = nextScars;
    if (!p.bot) say(G, `${byId[cid].name} stays at your side, wounded (${nextScars} ${nextScars === 1 ? 'scar' : 'scars'}).`);
  } else if (choice === 'trade') {
    const oldStar = u ? (u.plat ? 4 : u.star) : (p.carry?.star || 1);
    const oldScars = u ? (u.scars || 0) : (p.carry?.scars || 0);
    if (!p.bot) {
      G.traded = G.traded || [];
      G.traded.push({cid, star: oldStar, scars: oldScars, at: G.setup.sagaMap || 3});
    }
    const old = unitStats({cid, star: Math.min(3, oldStar), scars: oldScars, plat: oldStar > 3, corrupt: !!(u ? u.corrupt : p.carry?.corrupt)});
    const gift = item || randomItem(G.R);
    const legacy = {hp: old.hp, atk: old.atk};
    if (u) {
      give(G.pool, u.cid, STAR_COPIES[Math.min(3, u.star)], byId[u.cid].cost);
      if (!p.bot || G.foes) for (const it of u.items) p.tray.push(...(isComp(it) ? [it] : it.split('+')));
      for (const r of p.relics) if (r.uid === u.uid) r.uid = null;
      take(G.pool, repCid, 1);
      const nu = Object.assign(unit(G, repCid, 1), {carried: true, scars: 0, items: [gift], legacy});
      if (p.board.includes(u)) { nu.c = u.c; nu.r = u.r; p.board[p.board.indexOf(u)] = nu; }
      else if (p.bench.includes(u)) p.bench[p.bench.indexOf(u)] = nu;
      else if (p.roster.includes(u)) p.roster[p.roster.indexOf(u)] = nu;
      merge(G, p, repCid);
    }
    if (p.carry) p.carry = {cid: repCid, star: 1, scars: 0, by: p.carry.by, legacy, item: gift};
    if (!p.bot) say(G, `You traded ${byId[cid].name} for ${byId[repCid].name} ★.`);
  } else if (choice === 'corrupt') {
    if (u) { u.corrupt = true; u.carried = true; }
    if (p.carry) p.carry.corrupt = true;
    if (!p.bot) say(G, `The dark water corrupts ${byId[cid].name}: −${Math.round((1 - L.CORRUPT.hp) * 100)}% health, +${Math.round((L.CORRUPT.dmg - 1) * 100)}% damage.`);
  }
}
function openMidpoint(G) {
  G.tradeDone = true;
  const me = you(G);
  for (const p of rivals(G)) {
    const sub = subjectOf(p); if (!sub) continue;
    const rep = rarerReplacement(G, sub.cid);
    applyMidpoint(G, p, pick(G.R, ['keep', 'trade', 'corrupt']), rep, sub.uid);
  }
  if (me.hp <= 0) return;
  const sub = subjectOf(me); if (!sub) return;
  const rep = rarerReplacement(G, sub.cid);
  G.pending.push({kind: 'midpoint', title: 'The Vault’s Bargain', subject: {cid: sub.cid, star: sub.star, scars: sub.scars, plat: sub.plat, corrupt: sub.corrupt, uid: sub.uid}, replacement: rep, item: randomItem(G.R), options: ['keep', 'trade', 'corrupt']});
}
export function answer(G, choice) {
  const q = G.pending[0], me = you(G); if (!q) return false;
  switch (q.kind) {
    case 'blessing': me.blessing = choice; say(G, `You took ${L.BLESSING_BY[choice].name}’s blessing.`); break;
    case 'counsel': if (!L.COUNSEL_BY[choice]) break; me.counsel.push(choice); me.observer = choice; say(G, `${L.COUNSEL_BY[choice].name} joins your counsel.`); break;
    case 'relic': {
      const best = me.board.filter(u => !relicReason(G, choice, u)).sort((a, b) => byId[b.cid].cost * b.star - byId[a.cid].cost * a.star)[0];
      me.relics.push({id: choice, uid: best ? best.uid : null, opens: G.round + 3});
      say(G, best ? `You took ${L.RELIC_BY[choice].name}.` : `You took ${L.RELIC_BY[choice].name}. It waits in hand until you field a Mesopotamian creature.`);
      break;
    }
    case 'midpoint': applyMidpoint(G, me, choice, q.replacement, q.subject.uid, q.item); break;
    case 'tile': me.tiles.push(q.options[choice]); say(G, `Your home tile: ${L.TERRAIN[q.options[choice].t].name} ${q.options[choice].n}.`); break;
    case 'carousel': {
      const o = q.options[choice]; if (!o) break;
      if (benchFull(me)) { me.gold += byId[o.cid].cost; give(G.pool, o.cid, 1, byId[o.cid].cost); } else { me.bench.push(unit(G, o.cid, 1)); merge(G, me, o.cid); }
      me.tray.push(o.item); q.options.splice(choice, 1); finishCarousel(G, q.options); break;
    }
    case 'statesman': me.statesman = choice; say(G, `${L.STATESMAN_BY[choice].name} takes your seat in the senate.`); break;
    case 'senate': senateClose(G, choice); break;
  }
  G.pending.shift(); return true;
}
function finishCarousel(G, offer) {
  for (const p of G.carouselAfter || []) botCarousel(G, p, offer);
  G.carouselAfter = []; for (const o of offer) give(G.pool, o.cid, 1, byId[o.cid].cost); offer.length = 0;
}
function botCarousel(G, p, offer) {
  if (!offer.length) return;
  // Score once. Calling the random roll inside the sort made the next shop depend on how often the sort compared two creatures.
  const scored = offer.map(o => ({o, score: byId[o.cid].cost + (byId[o.cid].realm === p.realm || byId[o.cid].kinds[0] === p.kind ? 3 : 0) + (p.roster.some(u => u.cid === o.cid) ? 2 : 0) + G.R()}));
  scored.sort((a, b) => b.score - a.score);
  const o = scored[0].o; offer.splice(offer.indexOf(o), 1);
  const u = unit(G, o.cid, 1); u.items = [randomItem(G.R)].slice(0, G.R() < .5 ? 1 : 0); p.roster.push(u); merge(G, p, o.cid);
}
function openPandora(G, p, r) {
  r.opened = true; const x = G.R(), me = p === you(G);
  if (x < .22) { p.hp = Math.max(1, p.hp - 8); if (me) say(G, 'Pandora’s box opens: a curse. You lose 8 health, and hope is left inside.'); }
  else if (x < .55) { p.gold += 12; if (me) say(G, 'Pandora’s box opens: 12 gold.'); }
  else if (x < .8) { const u = owned(p).filter(u => u.star < 3).sort((a, b) => byId[b.cid].cost - byId[a.cid].cost)[0]; if (u) { u.star++; if (me) say(G, `Pandora’s box opens: ${byId[u.cid].name} rises a star.`); } else p.gold += 12; }
  else { if (me) { p.tray.push(randomComponent(G.R), randomComponent(G.R), randomComponent(G.R)); say(G, 'Pandora’s box opens: three item components.'); } else p.gold += 8; }
}

// ------------------------------------------------------------------ the senate (Political)
function lawCopy(G, l) { const x = {id: l.id}; if (l.who === 'kind') x.who = pick(G.R, Object.keys(KINDS)); if (l.who === 'realm') x.who = pick(G.R, Object.keys(REALMS).filter(k => REALMS[k].region === G.region && (!G.setup.shallows || shopList(G).some(c => c.realm === k)))); return x; }
export function lawName(x) { const l = L.LAW_BY[x.id]; const w = x.who ? (KINDS[x.who] ? KINDS[x.who].name + 's' : L.realmName(x.who)) : ''; return {name: l.name.replace('{who}', w), txt: l.txt.replace('{who}', w)}; }
export function lawTeamLine(G, x, p = you(G)) {
  const units = p.board.length ? p.board : [...p.board, ...p.bench], my = k => units.filter(u => byId[u.cid].kinds[0] === k).length;
  const live = alive(G), hps = live.map(q => q.hp), topHp = Math.max(...hps), lowHp = Math.min(...hps);
  switch (x.id) {
    case 'lex_talionis': return p.hp >= G.startHp * .6 ? 'Your healthy team would hit harder under this law.' : 'Your wounded team would pay extra health on every loss.';
    case 'builder_code': return my('guardian') ? `Your ${my('guardian')} Guardian${my('guardian') > 1 ? 's' : ''} would gain armour, and everyone would attack slower.` : 'You have no Guardians, so this law would only slow your attacks.';
    case 'debt_relief': return p.gold >= 20 ? 'You would lose interest and gain only 2 gold a round.' : 'You would gain 2 gold a round and skip interest.';
    case 'sumptuary_seal': return units.filter(u => byId[u.cid].cost === 2).length >= units.filter(u => byId[u.cid].cost >= 4).length ? 'Your cheaper creatures would cost less to buy.' : 'Your costly creatures would cost more to buy.';
    case 'silver_levy': return p.hp === lowHp && lowHp < topHp ? 'You are lowest on health, so you would gain 3 gold a round.' : p.hp === topHp && lowHp < topHp ? 'You lead on health, so you would pay 2 gold a round.' : 'This tithe would not pay or tax you right now.';
    case 'blood_price': return p.streak > 0 ? 'Your win streak would pay 2 extra gold.' : 'A loss would cost your team 2 extra health.';
    case 'river_ordeal': return 'Your creatures would fill power faster and start with less health.';
    case 'marsh_peace': return p.hp < G.startHp * .55 ? 'Lost fights would cost your wounded team half the health.' : 'Lost fights would hurt less, but your shop rolls would cost more.';
    case 'open_market': return p.lvl >= 6 || p.gold < 20 ? 'Your shop rolls would cost 1 gold.' : 'Buying experience would cost you 5 gold instead of 4.';
  }
  return 'This law would change the next stage for every keeper.';
}
function botLawScore(G, p, x) {
  const units = botArmyUnits(p), my = id => units.filter(u => byId[u.cid].kinds[0] === id).length, rl = id => units.filter(u => byId[u.cid].realm === id).length;
  const hps = alive(G).map(q => q.hp), topHp = Math.max(...hps), lowHp = Math.min(...hps);
  switch (x.id) {
    case 'dole': return 2; case 'austerity': return p.gold >= 30 ? -3 : 1; case 'levy': return -my(x.who) + .5;
    case 'patron': return rl(x.who) * 1.2; case 'walls': return my('guardian') - 1; case 'games': return p.hp > 50 ? 1.5 : -2;
    case 'poorlaw': return p.hp < 40 ? 3 : -.5; case 'embargo': return -.5; case 'pax': return p.hp < 50 ? 2.5 : -1; case 'conscription': return 1;
    case 'sumptuary': return -units.filter(u => byId[u.cid].cost >= 4).length + 1; case 'colonies': return 1.5; case 'triumph': return p.streak > 0 ? 2 : 0;
    case 'ostracism': return p.hp === topHp ? -2 : 1; case 'phalanx': return .5;
    // Saga IV · Hammurabi's 9 laws
    case 'lex_talionis': return p.hp >= G.startHp * .6 && p.streak >= 0 ? 1.8 : -1.5;
    case 'builder_code': return my('guardian') * 1.6 - rl('persia') * .8 - .4;
    case 'debt_relief': return p.gold >= 20 ? -2.2 : 2.1;
    case 'sumptuary_seal': return units.filter(u => byId[u.cid].cost === 2).length * 1.1 - units.filter(u => byId[u.cid].cost >= 4).length * 1.3;
    case 'silver_levy': return p.hp === lowHp && lowHp < topHp ? 2.8 : p.hp === topHp && lowHp < topHp ? -2.4 : .3;
    case 'blood_price': return p.streak > 0 ? 2.2 : p.streak < 0 ? -2.0 : .1;
    case 'river_ordeal': return (my('trickster') + units.filter(u => ['sorcerer', 'hexer', 'mystic'].includes(byId[u.cid].role)).length) * .9 - my('guardian') * .7;
    case 'marsh_peace': return p.hp < G.startHp * .55 ? 2.3 : p.gold > 25 ? .4 : -1.1;
    case 'open_market': return p.lvl >= 6 || p.gold < 20 ? 1.4 : -1.0;
  }
  return 0;
}
function senateOpen(G) {
  const me = you(G), st = stageOf(G);
  if (G.setup.sagaMap === 4) {
    // Set in Stone: a law with 2 stages shifts into stoneLaw for its second stage while a new law is voted on.
    if (G.stoneLaw) { G.lawPrev = G.stoneLaw; G.stoneLaw = null; }
    if (G.law && G.law.stages >= 2) { G.stoneLaw = {...G.law, stages: 1}; }
    else if (G.law) G.lawPrev = G.law;
    const pool = L.SAGA_LAWS.filter(l => l.id !== G.stoneLaw?.id);
    const laws = shuffle(G.R, pool).slice(0, 3).map(l => lawCopy(G, l));
    const prefs = rivals(G).map(p => {
      const ranked = laws.map((x, i) => [botLawScore(G, p, x), i]).sort((a, b) => b[0] - a[0]);
      return {p, best: ranked[0][1], gap: ranked[0][0] - ranked[1][0]};
    });
    G.senate = {laws, prefs, bribe: null, stage: st};
    if (me.hp > 0) G.pending.push({kind: 'senate', options: laws, bribe: null, title: 'The Sun Court sits'});
    else senateClose(G, null);
    return;
  }
  const laws = shuffle(G.R, L.LAWS).slice(0, 3).map(l => lawCopy(G, l));
  if (!me.statesman && me.hp > 0) G.pending.push({kind: 'statesman', options: shuffle(G.R, L.STATESMEN.filter(s => s.tier === 1)).slice(0, 2).map(s => s.id), title: 'Seat a statesman'});
  for (const p of rivals(G)) if (!p.statesman) p.statesman = pick(G.R, L.STATESMEN.filter(s => s.tier === 1)).id;
  // a rival who wants another law offers you gold for your vote
  const prefs = rivals(G).map(p => ({p, best: laws.map((x, i) => [botLawScore(G, p, x), i]).sort((a, b) => b[0] - a[0])[0][1]}));
  const briber = prefs.length ? pick(G.R, prefs) : null;
  const bribe = briber ? {from: briber.p.id, law: briber.best, gold: (2 + Math.floor(st / 2)) * (me.statesman === 'cleopatra' ? 2 : 1)} : null;
  G.senate = {laws, prefs, bribe, stage: st};
  if (me.hp > 0) G.pending.push({kind: 'senate', options: laws, bribe, title: 'The senate meets'});
  else senateClose(G, null);
}
export const voteCost = G => you(G).statesman === 'cyrus' ? 1 : 2;
export const extraVoteCost = (G, boughtSoFar) => G.setup.sagaMap === 4 ? (L.SAGA_VOTE_PRICES[boughtSoFar] ?? null) : (boughtSoFar < 3 ? voteCost(G) : null);
export const extraVotesTotal = (G, count) => { let sum = 0; for (let i = 0; i < count; i++) sum += extraVoteCost(G, i) || 0; return sum; };
export const moveReady = (G, p = you(G)) => {
  if (!p.statesman) return false;
  if (G.setup.sagaMap === 4) return p.statesman === 'hammurabi' && !G.stoneLaw && stageOf(G) - (p.smStage ?? -9) >= 2;
  return G.round - p.smUsed >= 8;
};
// choice: {law: index | null, buy: 0..4, bribe: bool, move: bool, pick: lawId (Cleopatra)}
function senateClose(G, choice) {
  const S = G.senate, me = you(G), tally = S.laws.map(() => 0), backers = S.laws.map(() => []);
  const breakdown = S.laws.map(() => []);
  let lawIdx = null, mult = 1, keepOld = false, cancel = false, twoStages = false, stoneLawIdx = null;
  if (choice) {
    const sm = me.statesman ? L.STATESMAN_BY[me.statesman] : null, move = choice.move && moveReady(G, me) ? sm && sm.id : null;
    if (move) { me.smUsed = G.round; me.smStage = stageOf(G); say(G, `${sm.name}: ${sm.move}.`); }
    if (move === 'cleopatra' && choice.pick) { S.laws.push(lawCopy(G, L.LAW_BY[choice.pick])); tally.push(0); backers.push([]); breakdown.push([]); choice.law = S.laws.length - 1; }
    lawIdx = choice.bribe && S.bribe ? S.bribe.law : choice.law;
    if (choice.bribe && S.bribe) { me.gold += S.bribe.gold; const b = G.players[S.bribe.from]; b.gold = Math.max(0, b.gold - S.bribe.gold); say(G, `You took ${S.bribe.gold} gold from ${b.name} for your vote.`); }
    const maxBuy = G.setup.sagaMap === 4 ? L.SAGA_VOTE_PRICES.length : 3;
    let buy = Math.max(0, Math.min(maxBuy, choice.buy || 0));
    while (buy > 0 && spendable(G, me) < extraVotesTotal(G, buy)) buy--;
    const cost = extraVotesTotal(G, buy);
    me.gold -= cost; me.spent += cost;
    if (move === 'pericles') mult = 3;
    if (move === 'cicero') { keepOld = true; me.gold += 3; }
    if (move === 'solon') cancel = true;
    if (move === 'hammurabi') { twoStages = true; stoneLawIdx = lawIdx; }
    if (move === 'themistocles') me.gold += 6;
    if (move === 'hatshepsut') me.tray.push(randomComponent(G.R), randomComponent(G.R));
    if (move === 'ashoka') { for (const p of alive(G)) p.hp = Math.min(G.startHp, p.hp + (p === me ? 12 : 6)); }
    const smv = sm ? sm.votes : 0;
    if (lawIdx != null && S.laws[lawIdx]) {
      const votes = (1 + smv + buy * (G.setup.sagaMap === 4 || me.statesman === 'cicero' ? 2 : 1)) * mult;
      tally[lawIdx] += votes; backers[lawIdx].push(me.id);
      breakdown[lawIdx].push({id: me.id, name: 'You', votes, bought: buy, stone: move === 'hammurabi'});
    }
    if (me.statesman === 'pericles') me.gold += 3;
    if (me.statesman === 'ashoka') me.hp = Math.min(G.startHp, me.hp + 4);
    me.backed = lawIdx;
  }
  for (const {p, best, gap = 0} of S.prefs) {
    if (p.hp <= 0) continue;
    let bought = 0, usedStone = false;
    if (G.setup.sagaMap === 4) {
      // Rivals buy extra votes at the same escalating prices when they want a law and have spare gold
      const budget = Math.max(0, spendable(G, p) - (stageOf(G) <= 2 ? 6 : 12));
      const want = gap >= 2.2 ? 1 : 0;
      for (let k = 0; k < want; k++) {
        const nextCost = extraVotesTotal(G, bought + 1);
        if (nextCost <= budget && G.R() < .55) bought++;
      }
      if (bought > 0) { const c = extraVotesTotal(G, bought); p.gold -= c; p.spent += c; }
      if (moveReady(G, p) && gap >= 1.5 && G.R() < .5) { p.smUsed = G.round; p.smStage = stageOf(G); usedStone = true; }
    } else if (p.gold > 20 && G.R() < .4) bought = 1;
    const v = 1 + (p.statesman ? L.STATESMAN_BY[p.statesman].votes : 0) + bought * (G.setup.sagaMap === 4 ? 2 : 1);
    tally[best] += v; backers[best].push(p.id);
    breakdown[best].push({id: p.id, name: p.name, votes: v, bought, stone: usedStone});
  }
  if (S.bribe && !(choice && choice.bribe)) { /* the briber's gold stays home */ }
  if (keepOld && G.law) { G.law.stages = 1; say(G, `The senate is talked out. ${lawName(G.law).name} stands.`); G.senate = null; return; }
  if (cancel) { G.law = null; say(G, 'The senate sits, and lifts every law: none is in force this stage.'); G.senate = null; return; }
  const top = Math.max(...tally), win = tally.map((v, i) => [v, i]).filter(([v]) => v === top).map(([, i]) => i);
  const first = choice && choice.move && me.statesman === 'augustus' && lawIdx != null && me.smUsed === G.round;
  const w = first ? lawIdx : lawIdx != null && win.includes(lawIdx) && me.statesman === 'pericles' ? lawIdx : pick(G.R, win);
  const stoneWon = (twoStages && w === stoneLawIdx) || breakdown[w].some(b => b.stone);
  const totalVotes = tally.reduce((a, b) => a + b, 0);
  G.law = {...S.laws[w], by: backers[w], votes: tally[w], of: totalVotes, stages: stoneWon ? 2 : 1, ...(stoneWon && {stone: true})};
  if (G.setup.sagaMap === 4) for (const b of breakdown[w]) {
    G.players[b.id].gold += 2; // backing the winning law pays 2 gold; vote gold is not returned
  }
  G.lastSenate = {stage: S.stage, laws: S.laws.map(l => ({...l})), tally, breakdown, winner: w, total: totalVotes, stone: stoneWon, stoneCarried: G.stoneLaw ? {...G.stoneLaw} : null};
  say(G, `The senate passed ${lawName(G.law).name}, ${tally[w]} votes of ${G.law.of}${stoneWon ? ' (set in stone for 2 stages)' : ''}.`);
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
export const regionWonders = G => G.setup.sagaMap === 5 ? [L.WONDER_BY[L.SAGA_GATE.id]] : L.WONDERS.filter(w => w.region === G.region && allowed(G, 'wonders')(w));
export const wondersOf = (G, p) => L.WONDERS.filter(w => G.wonders[w.id].by === p.id).map(w => w.id);
export const wonderCost = (G, wid) => G.setup.sagaMap === 5 && wid === L.SAGA_GATE.id ? L.SAGA_GATE.cost : L.WONDER_BY[wid].cost;
export const wonderTxt = (G, wid) => G.setup.sagaMap === 5 && wid === L.SAGA_GATE.id ? L.SAGA_GATE.txt : L.WONDER_BY[wid].txt;
export function mesoCount(G, p = you(G)) {
  const units = p.bot ? botArmyUnits(p) : p.board;
  return units.filter(u => byId[u.cid].realm === 'mesopotamia').length;
}
export function gateReason(G, p = you(G), wid = L.SAGA_GATE.id) {
  if (G.setup.sagaMap !== 5 || wid !== L.SAGA_GATE.id) return null;
  if (G.wonders[wid]?.by != null) return 'The Ishtar Gate is already complete.';
  if (mesoCount(G, p) < L.SAGA_GATE.minMeso) return `Field at least ${L.SAGA_GATE.minMeso} Mesopotamian creatures on your board to put gold into the Ishtar Gate.`;
  return null;
}
const has = (G, p, wid) => G.on.monumental && G.wonders[wid] && G.wonders[wid].by === p.id;
function focusWonder(G, p) { const open = regionWonders(G).filter(w => G.wonders[w.id].by == null); if (p.focus && open.some(w => w.id === p.focus)) return p.focus; return open[0] && open[0].id; }
function lay(G, p, wid, n, free) {
  if (!wid) { p.gold += Math.ceil(n / 3); return false; }
  const W = G.wonders[wid], def = L.WONDER_BY[wid]; if (W.by != null) return false;
  if (gateReason(G, p, wid)) return false;
  const cost = wonderCost(G, wid), rem = cost - (W.prog[p.id] || 0);
  if (rem <= 0) return false;
  if (!free) {
    n = Math.min(n, rem);
    if (n <= 0 || spendable(G, p) < n) return false;
    p.gold -= n; p.spent += n;
  }
  W.prog[p.id] = (W.prog[p.id] || 0) + n;
  if (G.setup.sagaMap === 5 && wid === L.SAGA_GATE.id && W.halfBy == null && W.prog[p.id] >= Math.ceil(cost / 2)) {
    W.halfBy = p.id;
    const bonus = L.SAGA_GATE.halfGold || 0;
    if (bonus) { p.gold += bonus; say(G, `${p === you(G) ? 'You reach' : p.name + ' reaches'} the halfway mark of the Ishtar Gate and ${p === you(G) ? 'take' : 'takes'} ${bonus} gold.`); }
  }
  if (W.prog[p.id] >= cost) {
    W.by = p.id; G.gateFinished = {by: p.id, wid, round: G.round};
    if (G.setup.sagaMap === 5 && wid === L.SAGA_GATE.id) for (const q of G.players) q.seekGate = false;
    say(G, `${p === you(G) ? 'You' : p.name} finished ${def.name}.`);
    for (const [id, v] of Object.entries(W.prog)) if (+id !== p.id) { G.players[id].gold += Math.floor(v / 2); }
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
    const mesoNow = out.filter(u => byId[u.cid].realm === 'mesopotamia').length;
    for (const u of left) {
      if (!fits(u)) continue; const d = byId[u.cid]; let lit = 0;
      if (!have.has(u.cid)) for (const k of traitsOf(d)) { const n = counts[k] || 0, add = d.dragon && k === d.realm ? 3 : 1; lit += tierOf(k, n + add) - tierOf(k, n); }
      const mb = p.seekGate && mesoNow < L.SAGA_GATE.minMeso && d.realm === 'mesopotamia' ? 6 : 0;
      const sc = value(u) + SYN_W * lit + mb; if (sc > score) { score = sc; best = u; }
    }
    if (!best) return out; take(best); left.splice(left.indexOf(best), 1);
  }
}
// would this creature light a synergy tier on the rival's board, or take one a step nearer?
function botWants(p, cid) {
  const board = botArmyUnits(p), d = byId[cid]; if (board.some(u => u.cid === cid)) return false;
  if (p.seekGate && d.realm === 'mesopotamia' && board.filter(u => byId[u.cid].realm === 'mesopotamia').length < L.SAGA_GATE.minMeso) return true;
  const counts = traitCounts(board);
  return traitsOf(d).some(k => { const n = counts[k] || 0, next = TRAITS[k] && TRAITS[k].th.find(t => t > n); return next && n > 0 && next - n <= (d.dragon && k === d.realm ? 3 : 1) + 1; });
}
const specsOf = list => list.map(u => ({cid: u.cid, star: u.star, c: u.c, r: u.r, items: u.items, uid0: u.uid}));
export function armyOf(G, p) { return p.bot ? placeArmy(specsOf(botArmyUnits(p))) : specsOf(p.board); }
function wildArmy(G) {
  const {stage, step} = roundOf(G.round), R = rng(G.seed + G.round * 104729), pool = shopList(G);
  const n = stage === 1 ? 1 + step : Math.min(9, 3 + stage), maxCost = Math.min(5, stage), star = stage >= 5 ? 2 : 1;
  let opts = pool.filter(c => c.cost <= maxCost && c.cost >= Math.max(1, maxCost - 2));
  if (!opts.length) opts = pool; // only a Shallows roster can leave a cost empty
  // Saga's water: shrine guardians surface in the rain. Same count, costs and stars; most of them are Guardians.
  const guards = G.on.water ? opts.filter(c => c.kinds[0] === 'guardian') : [];
  return placeArmy(Array.from({length: n}, () => ({cid: pick(R, guards.length && R() < .7 ? guards : opts).id, star: stage >= 6 && R() < .3 ? 3 : star})));
}
export function ctxOf(G, p) {
  const units = p.bot ? botArmyUnits(p) : p.board;
  return {empty: Math.max(0, p.lvl - placesOf(units)), routes: G.on.caravans && !(G.law && G.law.id === 'embargo') ? L.routesHeld(units).length : 0, streak: p.streak};
}

// the layers, as a fight starts. side: 'A' or 'B'; p: the player (null for wild creatures); specs: the army in order.
export function applyLayers(G, B, side, p, specs) {
  if (!p) return;
  const mine = B.units.filter(u => u.side === side), foes = B.units.filter(u => u.side !== side), S = B.side[side];
  mine.forEach((u, i) => { u.src = specs[i] && specs[i].uid0; });
  const units = specs.map(s => ({cid: s.cid, star: s.star})), ctx = ctxOf(G, p), X = (S.lx = {});
  const hpMul = (u, m) => { u.maxhp = Math.round(u.maxhp * m); u.hp = u.maxhp; };
  const front = side === 'A' ? Math.min(...mine.map(u => u.r)) : Math.max(...mine.map(u => u.r));
  const foeFront = side === 'A' ? Math.max(...foes.map(u => u.r)) : Math.min(...foes.map(u => u.r));
  // Saga: carried champions, on either side: their scars, platinum, water corruption, and a nemesis's edge over yours (layers.js NEMESES)
  for (const u of mine) {
    const own = (p.bot ? p.roster : [...p.board, ...p.bench]).find(x => x.uid === u.src);
    if (!own || !(own.scars || own.plat || own.corrupt || own.nemesis || own.legacy)) continue;
    if (own.legacy) { const share = L.legacyShare(stageOf(G)); u.maxhp += Math.round(own.legacy.hp * share); u.hp = u.maxhp; u.atk += Math.round(own.legacy.atk * share); }
    if (own.scars) { hpMul(u, L.scarHealth(own.scars)); u.dmgMul *= L.scarDamage(own.scars); }
    if (own.plat) { u.plat = true; hpMul(u, L.PLATINUM.hp); u.dmgMul *= L.PLATINUM.dmg; }
    if (own.corrupt) { u.corrupt = true; hpMul(u, L.CORRUPT.hp); u.dmgMul *= L.CORRUPT.dmg; }
    if (!own.nemesis || !you(G).carry) continue;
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
      case 'heraclitus': mine.forEach(u => u.venom = Math.max(u.venom, big ? 36 : 12)); break;
      case 'suntzu': mine.filter(u => u.r === front).forEach(u => { u.cd = 0; u.asMul *= 1.15; u.tzu = 5; if (big) u.dmgMul *= 1.25; }); break;
      case 'diogenes': { const m = big ? 1 + .15 * Math.min(4, ctx.empty) : 1.04; mine.forEach(u => { hpMul(u, m); u.atkMul *= m; u.dodge += .08; u.jeer = 1; u.shrug = 1; }); break; }
      case 'marcus': mine.forEach(u => { u.arm += 12; u.guard = Math.max(u.guard || 0, .22); }); if (big) X.marcus = 1; break;
      case 'epictetus': mine.forEach(u => { u.abTaken *= .92; u.guard = Math.max(u.guard || 0, .22); }); if (big) mine.filter(u => u.d.kinds[0] === 'deathless' && u.revive).forEach(u => u.revive = 1); break;
      case 'plato': { mine.forEach(u => hpMul(u, 1.06)); if (big) { const n = {}; for (const s of units) n[byId[s.cid].realm] = (n[byId[s.cid].realm] || 0) + 1; const [rl, k] = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; mine.filter(u => u.d.realm === rl).forEach(u => { hpMul(u, 1 + .08 * (k - 1)); u.dmgMul *= 1 + .08 * (k - 1); }); } break; }
      case 'laozi': mine.forEach(u => u.regen += big ? .03 : .01); break;
      case 'socrates': foes.forEach(u => u.mana = 0); mine.forEach(u => u.question = 1); if (big) foes.filter(u => u.r === foeFront).forEach(u => u.stun = Math.max(u.stun, 1.5)); break;
      case 'aristotle': mine.forEach(u => { u.asMul *= big ? 1.15 : 1.05; if (big) { hpMul(u, 1.15); u.atkMul *= 1.15; } }); break;
      case 'hobbes': { const top = mine.slice().sort((a, b) => b.d.cost - a.d.cost || b.star - a.star)[0]; if (top) { hpMul(top, big ? 1.6 : 1.2); if (big) { top.dmgMul *= 1.25; mine.forEach(u => { if (u !== top) u.arm += 10; }); } } break; }
      case 'nietzsche': X.nietzsche = 1; if (big) mine.filter(u => u.star >= 2).forEach(u => u.dmgMul *= 1.25); break;
      case 'descartes': S.weigh = (S.weigh || 0) + (big ? 2 : 1); break;
      case 'confucius': mine.forEach(u => { if (mine.some(v => v !== u && cheb(u, v) === 1)) { u.arm += big ? 25 : 8; if (big) u.dmgMul *= 1.1; } }); break;
      case 'epicurus': if (big) S.healMul = (S.healMul || 1) * 1.3; break;
      // Saga, Encounter 1
      case 'ibnsina': mine.forEach(u => { u.shield += Math.round(u.maxhp * (big ? .25 : .08)); if (big && u.d.kinds[0] === 'guardian') u.abTaken *= .85; }); break;
      case 'alfarabi': mine.forEach(u => { const city = big && mine.some(v => v !== u && cheb(u, v) === 1); u.manaMul *= city ? 1.25 : 1.1; if (city) u.asMul *= 1.12; }); break;
      case 'alghazali': mine.forEach(u => { u.dodge += big ? .12 : .06; }); if (big) mine.filter(u => u.d.kinds[0] === 'deathless' && u.revive).forEach(u => u.revive = Math.max(u.revive, .7)); break;
    }
  }
  // Water (Saga): high tide wakes Marid and Bahamut; the flooded square slows the dry-footed and suits sea creatures
  if (G.on.water) {
    const st = stageOf(G), flood = L.floodTile(G.seed, side, COLS, ROWS);
    if (L.tideHigh(st)) mine.filter(u => L.TIDE_SEA.has(u.cid)).forEach(u => { hpMul(u, L.TIDE_HP); u.dmgMul *= L.TIDE_DMG; u.tide = 1; X.tide = (X.tide || 0) + 1; });
    for (const u of mine) if (u.c === flood.c && u.r === flood.r) { u.flooded = 1; if (L.SEA.has(u.cid)) u.dmgMul *= L.FLOOD_SEA_DMG; else u.asMul *= L.FLOOD_SLOW; }
  }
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
    const ok = u => !relicReason(G, r.id, u);
    const h = p.bot ? mine.filter(ok).sort((a, b) => b.d.cost * b.star - a.d.cost * a.star)[0] : mine.find(u => u.src === r.uid && ok(u));
    if (!h) continue;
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
  // Monumental
  if (G.on.monumental) {
    if (has(G, p, 'gardens')) mine.forEach(u => u.regen += .015);
    if (has(G, p, 'ishtargate')) mine.forEach(u => { u.arm += G.setup.sagaMap === 5 ? L.SAGA_GATE.arm : 20; if (G.setup.sagaMap === 5 && L.SAGA_GATE.hp) hpMul(u, L.SAGA_GATE.hp); });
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
  // Political: the law(s) in force (current + any law Set in Stone)
  if (G.on.political && activeLaws(G).length) {
    if (hasLaw(G, 'walls') || hasLaw(G, 'builder_code')) mine.filter(u => u.d.kinds[0] === 'guardian').forEach(u => u.arm += 25);
    if (hasLaw(G, 'builder_code')) mine.forEach(u => u.asMul *= .9);
    if (hasLaw(G, 'games') || hasLaw(G, 'lex_talionis')) mine.forEach(u => u.dmgMul *= 1.15);
    if (hasLaw(G, 'river_ordeal')) mine.forEach(u => { u.manaMul *= 1.25; hpMul(u, .9); });
    if (hasLaw(G, 'phalanx')) mine.forEach(u => { if (mine.some(v => v !== u && cheb(u, v) === 1)) u.arm += 12; });
    if (p.statesman === 'hammurabi' && activeLaws(G).some(l => l.by?.includes(p.id))) mine.filter(u => u.d.realm === 'mesopotamia').forEach(u => hpMul(u, 1.3));
  }
  if (G.on.political && p.statesman === 'hatshepsut') mine.filter(u => u.d.realm === 'nile').forEach(u => hpMul(u, 1.12));
  // Terrestrial: fish feed the sea creatures
  if (G.on.terrestrial && p.fish) { mine.filter(u => L.SEA.has(u.cid)).forEach(u => hpMul(u, 1 + .1 * p.fish)); }
}

// what the layers do while a fight runs (wraps B.step)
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
      if (X.marcus) for (const u of mine) { const add = Math.min(60 - (u.aur || 0), 4 * dt); if (add > 0) { u.aur = (u.aur || 0) + add; u.arm += add; } }
      if (X.nietzsche) for (const u of mine) if (!u.nz && u.hp < u.maxhp / 2) { u.nz = true; u.dmgMul *= 1.15; }
    }
    for (const u of B.units) {
      if (u.tzu > 0) { u.tzu -= dt; if (u.tzu <= 0) u.asMul /= 1.15; }
      if (u.gyges > 0) { u.gyges -= dt; if (u.gyges <= 0) u.hidden = false; }
    }
    step0(dt);
    // Odin: the fallen feed the rest
    for (const v of B.units) {
      if (v.alive || v.odinSeen) continue; v.odinSeen = true; const X = B.side[v.side].lx;
      if (X && X.bless === 'odin') for (const u of B.units) if (u.alive && u.side === v.side) { const m = 1.08 + .03 * X.blessN; u.dmgMul *= m; u.asMul *= m; B.events.push({t: 'zap', u: u.uid, col: '#9fd4ff', soft: true}); }
    }
  };
}
export function makeBattle(G, aP, aSpecs, bP, bSpecs, seed) {
  const B = createBattle(aSpecs, bSpecs, seed, {formation: true}); // formation fights (js/formation.js)
  applyLayers(G, B, 'A', aP, aSpecs); applyLayers(G, B, 'B', bP, bSpecs);
  for (const u of B.units) u.mana = Math.min(u.mana, u.maxMana);
  hookStep(B); return B;
}
function runOut(B) { let n = 0; while (!B.over && n++ < 2000) B.step(.05); if (!B.over) { B.over = true; B.winner = 'draw'; } return B; }

// once you are out of a playtest that plays on, the rivals' rounds still run
export function playOn(G) { if (!G.over && you(G).hp <= 0) endRound(G, {}); }

// you: set up this round's fight. Returns null on a carousel round (no fight).
export function startFight(G) {
  if (G.pending.length || G.over) return null;
  const rk = roundKind(G), me = you(G);
  if (rk === 'carousel' || rk === 'senate') { if (G.setup.sagaMap === 4) for (const p of alive(G)) p.last = null; endRound(G, {}); return null; }
  if (!me.board.length) autoPlace(G);
  const mine = specsOf(me.board);
  let opp = null, theirs;
  if (rk === 'pve') theirs = wildArmy(G);
  else {
    const live = rivals(G), recent = me.recent || [];
    let opts = live.filter(p => !recent.includes(p.id)); if (!opts.length) opts = live;
    opp = pick(G.R, opts); me.recent = [opp.id, ...recent].slice(0, Math.min(2, live.length - 1));
    theirs = placeArmy(specsOf(botArmyUnits(opp)));
  }
  G.fightNo++;
  const B = makeBattle(G, me, mine, opp, theirs, G.seed + G.round * 7919);
  G.fight = {B, opp: opp && opp.id, kind: rk};
  return G.fight;
}
// the rivals fight each other (out of sight), then everyone is paid and shops
export function finishFight(G) {
  const F = G.fight; if (!F) return null; if (!F.B.over) runOut(F.B);
  const rd = roundOf(G.round), st = rd.stage, me = you(G), won = F.B.winner === 'A', lost = F.B.winner === 'B';
  const surv = side => F.B.units.filter(u => u.alive && u.side === side);
  const res = {won, lost, dmg: 0, loot: [], kind: F.kind, opp: F.opp};
  const loseHp = (p, base) => { let d = base; if (hasLaw(G, 'games') || hasLaw(G, 'lex_talionis') || hasLaw(G, 'blood_price')) d += 2; if (hasLaw(G, 'pax') || hasLaw(G, 'marsh_peace')) d = Math.ceil(d / 2); p.hp -= d; return d; };
  if (F.kind === 'pve') {
    if (lost) res.dmg = loseHp(me, Math.max(1, damageFor(Math.max(st, 2), surv('B')) - 2));
    const n = won ? (st === 1 ? 1 : 2 + Math.floor(st / 2)) : 1; for (let i = 0; i < n; i++) { const it = randomComponent(G.R); me.tray.push(it); res.loot.push(it); }
    if (won && st >= 2) { me.gold += 2; res.gold = 2; }
  } else {
    const opp = G.players[F.opp];
    if (won) { loseHp(opp, damageFor(st, surv('A'))); me.streak = Math.max(1, me.streak + 1); opp.streak = Math.min(-1, opp.streak - 1); me.pvpWins++; opp.last = 'lost'; }
    else if (lost) { res.dmg = loseHp(me, damageFor(st, surv('B'))); me.streak = Math.min(-1, me.streak - 1); opp.streak = Math.max(1, opp.streak + 1); opp.last = 'won'; }
    else { res.dmg = loseHp(me, STAGE_DMG[Math.min(st, 7)]); loseHp(opp, STAGE_DMG[Math.min(st, 7)]); }
  }
  me.last = won ? 'won' : lost ? 'lost' : 'draw';
  // after-fight healing
  if (won && G.on.scholarly) { if (me.counsel.includes('epicurus')) me.hp = Math.min(G.startHp, me.hp + (L.COUNSEL_BY.epicurus.fit(me.board, ctxOf(G, me)) ? 5 : 2)); }
  if (G.on.divine && me.blessing === 'dagda' && me.hp > 0) me.hp = Math.min(G.startHp, me.hp + (L.realmCount(me.board, 'wild') >= 2 ? 4 : 2));
  me.fish = 0;
  // dragons' quests
  const counts = traitCounts(specsOf(me.board)), tiers = {}; for (const k of Object.keys(counts)) tiers[k] = counts[k];
  const done = questsAfter(G.eggs, {rival: F.kind === 'pvp', won, lost, counts: tiers, hp: me.hp, flawless: won && surv('A').length === F.B.units.filter(u => u.side === 'A').length, gold: me.gold, units: owned(me), floor: me.board});
  for (const id of done) say(G, `${byId[id].name}’s egg hatches. From level 7 it can turn up in your shop.`);
  res.hatched = done;
  // the statesman's quest (not in Saga IV, where Hammurabi holds your seat)
  if (G.on.political && G.setup.sagaMap !== 4 && me.statesman && L.STATESMAN_BY[me.statesman].tier === 1 && me.pvpWins >= L.STATESMAN_QUEST && !me.greatOffered) {
    me.greatOffered = true; G.pending.push({kind: 'statesman', options: shuffle(G.R, L.STATESMEN.filter(s => s.tier === 2)).slice(0, 2).map(s => s.id), title: 'A greater statesman answers your call'});
  }
  G.history = G.history || []; G.history.push({r: rd.label, won, lost, dmg: res.dmg, opp: F.opp});
  G.fight = null;
  endRound(G, {[me.id]: won ? 'won' : 'lost'});
  return res;
}

function botFights(G) {
  const rd = roundOf(G.round), st = rd.stage, rk = roundKind(G); if (rk === 'carousel' || rk === 'senate') return;
  const me = you(G), live = rivals(G).filter(p => !(G.fightLog && G.fightLog.includes(p.id)));
  const lastOpp = me.hp > 0 && G.history && G.history.length ? G.history[G.history.length - 1].opp : null;
  if (rk === 'pve') { for (const p of live) { const R = rng(G.seed + p.id * 31 + G.round); if (R() < Math.max(.05, .45 - st * .08)) p.hp -= 2; p.gold += R() < .6 ? 2 : 0; if (G.setup.sagaMap === 4) p.last = null; } return; }
  const rest = shuffle(G.R, live.filter(p => p.id !== lastOpp));
  while (rest.length >= 2) {
    const a = rest.pop(), b = rest.pop(), A = flip(armyOf(G, a)), Bs = armyOf(G, b);
    if (!A.length || !Bs.length) continue;
    const F = runOut(makeBattle(G, a, A, b, Bs, G.seed + G.round * 131 + a.id * 7 + b.id));
    const sa = F.units.filter(u => u.alive && u.side === 'A'), sb = F.units.filter(u => u.alive && u.side === 'B');
    const law = d => { if (hasLaw(G, 'games') || hasLaw(G, 'lex_talionis') || hasLaw(G, 'blood_price')) d += 2; if (hasLaw(G, 'pax') || hasLaw(G, 'marsh_peace')) d = Math.ceil(d / 2); return d; };
    if (F.winner === 'A') { b.hp -= law(damageFor(st, sa)); a.streak = Math.max(1, a.streak + 1); b.streak = Math.min(-1, b.streak - 1); a.pvpWins++; a.last = 'won'; b.last = 'lost'; }
    else if (F.winner === 'B') { a.hp -= law(damageFor(st, sb)); b.streak = Math.max(1, b.streak + 1); a.streak = Math.min(-1, a.streak - 1); b.pvpWins++; b.last = 'won'; a.last = 'lost'; }
    else { const d = law(STAGE_DMG[Math.min(st, 7)]); a.hp -= d; b.hp -= d; a.last = b.last = 'draw'; }
  }
}

// income for anyone; returns the parts, for the panel
export function incomeOf(G, p, won) {
  const parts = [['Base', 5]];
  const interest = hasLaw(G, 'austerity') || hasLaw(G, 'debt_relief') ? 0 : Math.min(5, Math.floor(p.gold / 10)); if (interest) parts.push(['Interest', interest]);
  const s = Math.abs(p.streak), streak = s >= 5 ? 3 : s >= 4 ? 2 : s >= 2 ? 1 : 0; if (streak) parts.push([p.streak > 0 ? 'Win streak' : 'Loss streak', streak]);
  if (won) parts.push(['Win', 1]);
  if (upkeepOf(G, p)) parts.push([byId[p.carry.cid].name + '’s upkeep', -upkeepOf(G, p)]);
  if (won && (hasLaw(G, 'triumph') || hasLaw(G, 'blood_price'))) parts.push([hasLaw(G, 'blood_price') ? 'Blood Price' : 'Triumph', 2]);
  const live = alive(G), hps = live.map(x => x.hp), topHp = Math.max(...hps), lowHp = Math.min(...hps);
  if (hasLaw(G, 'ostracism') && p.hp === topHp) parts.push(['Ostracism', -2]);
  if (hasLaw(G, 'silver_levy') && live.length > 1 && topHp > lowHp && p.hp === topHp) parts.push(['Silver Tithe', -2]);
  if (G.on.political && p.statesman === 'themistocles') parts.push(['Themistocles', 1]);
  if (G.on.mythic && p.relics.some(r => r.id === 'sampo')) parts.push(['The Sampo', 1]);
  const ctx = ctxOf(G, p);
  if (G.on.scholarly && p.counsel.includes('smith')) parts.push(['Adam Smith', ctx.routes > 0 ? 3 : 1]);
  if (G.on.scholarly && p.counsel.includes('keynes')) { const k = Math.floor(p.spentLast * (p.streak <= -2 ? .5 : .25)); if (k) parts.push(['Keynes', k]); }
  if (G.on.caravans && ctx.routes) parts.push(['Trade routes', ctx.routes * L.ROUTE_GOLD]);
  if (G.on.mythic && p.relics.some(r => r.id === 'draupnir')) parts.push(['Draupnir', 2]);
  if (hasLaw(G, 'dole')) parts.push(['Grain dole', 2]);
  if (hasLaw(G, 'debt_relief')) parts.push(['Debt Jubilee', 2]);
  if (hasLaw(G, 'poorlaw') && p.hp === lowHp) parts.push(['Poor law', 4]);
  if (hasLaw(G, 'silver_levy') && live.length > 1 && topHp > lowHp && p.hp === lowHp) parts.push(['Silver Tithe', 3]);
  if (has(G, p, 'zimbabwe')) parts.push(['Great Zimbabwe', 2]);
  if (has(G, p, 'colossus')) parts.push(['Colossus', 2]);
  if (has(G, p, 'persepolis')) parts.push(['Persepolis', 1]);
  return parts;
}
function endRound(G, results) {
  const st = stageOf(G), me = you(G);
  botFights(G);
  // knock-outs: their creatures go back to the pool
  let order = G.players.filter(p => !p.out).length;
  // Lowest HP goes out first. Resolve simultaneous ties in seat order.
  const fallen = G.players.filter(p => p.hp <= 0 && !p.out).sort((a,b) => a.hp - b.hp || b.id - a.id);
  for (const p of fallen) {
    p.out = order--; p.hp = 0;
    for (const u of [...p.roster, ...p.board, ...p.bench]) give(G.pool, u.cid, STAR_COPIES[u.star], byId[u.cid].cost);
    p.roster = []; if (p.bot) returnShop(G, p); say(G, p === me ? 'You are out.' : `${p.name} is out.`);
  }
  // playtests (tools/playtest-agora.mjs) set setup.untilLast to let the rivals play on after you fall
  if (me.hp <= 0 && !(G.setup.untilLast && rivals(G).length > 1)) { if (G.setup.untilLast) for (const p of rivals(G)) p.out = 1; G.over = {place: me.out, won: me.out === 1}; return; }
  if (!rivals(G).length) { me.out = 1; G.over = {place: 1, won: true}; say(G, 'You are the last keeper standing.'); return; }
  // income, experience and the rivals' turn at the shop
  for (const p of alive(G)) {
    const parts = incomeOf(G, p, results[p.id] === 'won' || p.last === 'won');
    if (G.setup.relaxed && p === me) parts.push(['Practice', 2]);
    const gold = parts.reduce((s, x) => s + x[1], 0); p.gold += gold; if (p === me) G.lastIncome = parts;
    addXP(p, (G.setup.quick ? 4 : 2) + (has(G, p, 'nalanda') ? 2 : 0) + (has(G, p, 'ziggurat') ? 2 : 0) + (has(G, p, 'library') && !G.on.scholarly ? 2 : 0)
      + (hasLaw(G, 'colonies') ? 1 : 0) + (G.on.political && p.statesman === 'augustus' ? 1 : 0) + (G.on.mythic && p.relics.some(r => r.id === 'sampo') ? 1 : 0));
    if (G.on.political && G.law && G.law.stages <= 0) { /* expired below */ }
  }
  if (G.law && G.setup.sagaMap !== 4) { if (roundOf(G.round + 1).step === 2 && roundOf(G.round + 1).stage >= 3) G.law.stages--; if (G.law.stages <= 0 && G.on.political) { G.lawPrev = G.law; } }
  if (G.foes && roundOf(G.round).kind === 'pve') for (const p of rivals(G)) for (let n = G.foes.drops; n > 0; n--) p.tray.push(randomComponent(G.R));
  for (const p of rivals(G)) botTurn(G, p, st);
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
  const R = G.R, target = [0, 3, 5, 6, 7, 8, 9, 9][Math.min(st + 1, 7)], xc = xpCost(G), rc = rollCost(G, p);
  if (!p.egg && st >= 4 && G.R() < .12) { const ds = eggList(G); if (ds.length) p.egg = pick(R, ds).id; }
  while (p.lvl < target && spendable(G, p) >= xc + (st >= 3 ? 10 : 0)) { p.gold -= xc; addXP(p, 4); }
  const keep = st <= 2 ? 10 : st <= 4 ? 30 : p.hp < 40 ? 0 : 20;
  // a wonder, now and then (in Saga V, rivals follow the same 2-Mesopotamian rule for the Ishtar Gate)
  if (G.on.monumental) {
    if (G.setup.sagaMap === 5) {
      const wid = L.SAGA_GATE.id, W = G.wonders[wid];
      if (W.by == null && !gateReason(G, p, wid) && p.hp >= 22) {
        const mine = W.prog[p.id] || 0, rem = L.SAGA_GATE.cost - mine, spare = spendable(G, p);
        if (rem <= spare && rem <= 4) lay(G, p, wid, rem, false);
        else if (spare > keep + 3) lay(G, p, wid, Math.min(2, spare - keep, rem), false);
      }
    } else if (p.gold > keep + 4 && R() < .55) { const w = p.focus && G.wonders[p.focus].by == null ? p.focus : (regionWonders(G).filter(w => G.wonders[w.id].by == null)[0] || {}).id; if (w) { p.focus = w; lay(G, p, w, 2 + Math.floor(st / 2), false); } }
  }
  let rolls = 0;
  for (;;) {
    for (let i = 0; i < SHOP; i++) {
      const cid = p.shop[i]; if (!cid) continue; const d = byId[cid], price = priceOf(G, cid);
      const fits = d.dragon || d.realm === p.realm || d.kinds[0] === p.kind || (!p.plain && botWants(p, cid)), pairs = p.roster.some(u => u.cid === cid && u.star < 3), room = p.roster.length < p.lvl + 4;
      if (spendable(G, p) >= price && (fits || pairs || p.roster.length < p.lvl) && (room || pairs)) buy(G, i, p);
    }
    if (p.gold - rc < keep || rolls >= 5 || spendable(G, p) < rc + 2) break; p.gold -= rc; rolls++; fillShop(G, p);
  }
  const value = u => byId[u.cid].cost * STAR_COPIES[u.star] + (byId[u.cid].realm === p.realm || byId[u.cid].kinds[0] === p.kind ? 1.5 : 0);
  while (p.roster.length > p.lvl + 4) { const w = p.roster.filter(u => !isCarried(u)).sort((a, b) => value(a) - value(b))[0]; sell(G, w.uid, p); }
  arm(G, p);
}

// ------------------------------------------------------------------ playing yourself, for tests and ?auto=1
export function autoTurn(G) {
  const me = you(G);
  let guard = 0;
  while (G.pending.length && guard++ < 10) {
    const q = G.pending[0];
    if (q.kind === 'senate') answer(G, {law: 0, buy: me.gold > 30 ? 1 : 0, bribe: !!q.bribe && G.R() < .5, move: moveReady(G) && G.R() < .5});
    else if (q.kind === 'tile' || q.kind === 'carousel') answer(G, 0);
    else answer(G, q.options[0]);
  }
  const st = stageOf(G), xc = xpCost(G);
  while (me.lvl < [0, 3, 5, 6, 7, 8, 9, 9][Math.min(st + 1, 7)] && spendable(G) >= xc + (st >= 3 ? 10 : 0)) buyXP(G);
  for (let k = 0; k < 3; k++) { for (let i = 0; i < SHOP; i++) if (me.shop[i] && spendable(G) >= priceOf(G, me.shop[i]) + 2) buy(G, i); if (me.gold > 30) roll(G); }
  while (me.bench.length > 6) sell(G, me.bench.filter(u => !isCarried(u)).sort((a, b) => byId[a.cid].cost - byId[b.cid].cost)[0].uid);
  autoPlace(G);
  for (let i = me.tray.length - 1; i >= 0; i--) { const u = me.board.find(x => x.items.length < 3); if (u) giveItemTo(G, i, u.uid); }
  if (G.on.mythic) for (const r of me.relics) if (!me.board.some(u => u.uid === r.uid)) { const u = me.board.filter(x => !relicReason(G, r.id, x)).sort((a, b) => byId[b.cid].cost * b.star - byId[a.cid].cost * a.star)[0]; if (u) equipRelic(G, r.id, u.uid); }
  if (G.on.monumental) {
    if (G.setup.sagaMap === 5) {
      if (!gateReason(G, me) && spendable(G) > 22) layStone(G, L.SAGA_GATE.id, 2);
    } else if (me.gold > 40) { const w = regionWonders(G).find(w => G.wonders[w.id].by == null); if (w) layStone(G, w.id, 4); }
  }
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
      ![4, PLAYERS].includes(G.players.length) || !G.setup || G.fight ||
      G.over || (G.pending.length && !openingCounsel(G)) || !REGIONS.includes(G.region)) throw Error('Invalid planning save');
  if (!fullRoster && G.players.some(p => [...p.board,...p.bench,...p.roster].some(u=>!RIGGED.has(u.cid)) ||
      p.shop.some(id=>id && !RIGGED.has(id)) || p.counsel.some(id=>!RIGGED.has('ph-'+id) && !L.COUNSEL_BY[id]?.saga)))
    throw Error('Saved formation contains an unavailable rig');
  G.R = rng(cursor);
  if (G.senate) for (const entry of G.senate.prefs) entry.p = G.players[entry.p.id];
  if (G.carouselAfter) G.carouselAfter = G.carouselAfter.map(p => G.players[p.id]);
  return G;
}
