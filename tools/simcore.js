'use strict';
// =====================================================================
// SIMCORE — loads the game's real combat code (util, grid, data, combat,
// abilities, entanglements) into a Node vm context with the presentation
// layer stubbed out, so battles run headless, fast and deterministically.
// The browser and this harness run the same files; only drawing is absent.
// =====================================================================
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const FILES = ['js/util.js', 'js/grid.js', 'js/data.js', 'js/content/entanglements.js', 'js/combat.js', 'js/abilities.js'];

// everything the combat code calls for sound, light, particles and text
const NOOP_FNS = ['fxAdd', 'part', 'burst', 'sparks', 'dirSparks', 'smoke', 'glyphs', 'shatter', 'num', 'shake', 'flash', 'punch',
  'light', 'gfx', 'debris', 'sfx', 'impactFrame', 'speak', 'cutin', 'arenaEvent', 'entangleFx', 'ascendFx'];

function makeContext() {
  const ctx = {console, Math, JSON, Object, Array, Set, Map, Number, String, Boolean, Date, Promise, Error, isFinite, parseInt, parseFloat, Symbol, Infinity, NaN};
  for (const n of NOOP_FNS) ctx[n] = () => {};
  ctx.wantCut = () => false;
  ctx.figReady = () => false;
  ctx.proj = () => [0, 0, 1];
  ctx.glowSpr = () => null;
  ctx.TRAIL = {};
  ctx.FXDRAW = {};
  ctx.G = {ok: false, lights: []};
  ctx.R = {t: 0, arena: {m: {floor: 'marble'}}, flashes: []};
  ctx.S = {gold: 0, side: 'A', mode: 'battle', cutins: false};
  ctx.endBattle = win => { ctx.__result = {win}; };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of FILES) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, {filename: f});
  }
  // lexical (const/let) globals are not properties of the context: export what the harness needs
  vm.runInContext(`globalThis.__api = {B, CH, CHM, FACTIONS, ROLES, MOTIONS, MOTM, ABIL, STARMUL, POOL, SIMRNG, SIM_DT,
    makeUnit, startBattle, battleStep, alive, teamTiers, TT: () => TT, setTT: v => { TT = v; },
    ENT: typeof ENTANGLEMENTS !== 'undefined' ? ENTANGLEMENTS : null};`, ctx);
  return ctx;
}

let CTX = null;
function api() { if (!CTX) CTX = makeContext(); return CTX.__api; }

// team: [{id, star, c, r}] — c 0..6; rows for team 0 are 3..5, team 1 rows 0..2 (they are mirrored if given 3..5)
function runBattle({a, b, motion = 'god', side = 'A', seed = 1, maxT = 70, gold = 0}) {
  const A = api(); CTX.__result = null; CTX.S.gold = gold; CTX.S.side = side;
  const units = [];
  for (const x of a) { const u = A.makeUnit(x.id, x.star || 1, 0, x.c, x.r); u.bench = false; units.push(u); }
  for (const x of b) { const r = x.r >= 3 ? 5 - x.r : x.r; const u = A.makeUnit(x.id, x.star || 1, 1, 6 - x.c, r); u.bench = false; units.push(u); }
  const m = A.MOTM[motion];
  A.startBattle(units, m, side, seed);
  const B = A.B; let guard = 0;
  while (!CTX.__result && guard++ < maxT / A.SIM_DT) A.battleStep(A.SIM_DT);
  const res = CTX.__result || {win: null};
  const per = units.map(u => ({id: u.id, team: u.team, star: u.star, dead: u.dead, hp: Math.round(u.hp), maxHp: Math.round(u.maxHp), dmg: Math.round(B.stats[u.uid] || 0), casts: u.casts, conv: u.conv}));
  const hash = hashResult(per, B.t);
  return {win: res.win, t: +B.t.toFixed(2), timeout: !!B.timeout, units: per, rngCalls: A.SIMRNG.calls, hash};
}
function hashResult(per, t) { let h = 2166136261; const s = JSON.stringify(per) + ':' + t.toFixed(4); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }

module.exports = {api, runBattle, makeContext, ROOT};
