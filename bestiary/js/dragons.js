// =====================================================================
// AGORA · BESTIARY — dragons: eggs, quests and the dragon shop slot. Pure rules, no DOM.
// Each region's dragons start as eggs. Finish a dragon's quest and its egg hatches: from level 7 it can then
// turn up in your shop. Dragons take two places on the floor and you can field one at a time.
// =====================================================================
import {byId, dragonsOf} from './data.js';
import {left, take} from './pool.js';

export const DRAGON_LVL = 7;
// the chance that each shop slot is a hatched dragon, by level
export const DRAGON_ODDS = [0, 0, 0, 0, 0, 0, 0, .05, .08, .12];

export function makeEggs(mode) { const E = {}; for (const d of dragonsOf(mode)) E[d.id] = {n: 0, done: false}; return E; }
export const hatched = E => Object.keys(E).filter(id => E[id].done);
export const goalOf = q => q.wins || q.streak || q.losses || (q.stars && q.stars.n) || 1;

const meets = (need, counts) => !need || Object.entries(need).every(([k, v]) => (counts[k] || 0) >= v);

// After a fight. ctx: {rival, won, lost, counts (your traits on the floor), hp (after the fight), flawless,
// gold (after income), units (everything you own: {cid, star}), floor (your floor: {cid, star})}. Returns what hatched.
export function questsAfter(E, ctx) {
  const out = [];
  for (const [id, e] of Object.entries(E)) {
    if (e.done) continue; const q = byId[id].quest;
    if (q.wins && ctx.rival && ctx.won && meets(q.need, ctx.counts)) e.n++;
    if (q.streak && ctx.rival) e.n = ctx.won && meets(q.need, ctx.counts) ? e.n + 1 : 0;
    if (q.losses && ctx.rival) e.n = ctx.lost && meets(q.need, ctx.counts) ? e.n + 1 : 0;
    if (q.low && ctx.rival && ctx.won && ctx.hp <= q.low) e.n = 1;
    if (q.flawless && ctx.rival && ctx.won && ctx.flawless) e.n = 1;
    if (q.gold && ctx.gold >= q.gold) e.n = 1;
    if (q.stars) e.n = Math.max(e.n, ctx.floor.filter(u => byId[u.cid].realm === q.stars.realm && u.star >= 2).length);
    if (q.three && ctx.units.some(u => u.star >= 3)) e.n = 1;
    if (e.n >= goalOf(q)) { e.n = goalOf(q); e.done = true; out.push(id); }
  }
  return out;
}

// maybe turn a shop slot into a hatched dragon, weighted by copies left; returns its id (taken from the pool) or null
export function dragonSlot(pool, ids, lvl, R) {
  if (lvl < DRAGON_LVL || !ids.length || R() >= DRAGON_ODDS[lvl]) return null;
  const opts = ids.filter(id => left(pool, id) > 0); if (!opts.length) return null;
  let x = R() * opts.reduce((s, id) => s + left(pool, id), 0);
  for (const id of opts) { x -= left(pool, id); if (x < 0) { take(pool, id); return id; } }
  take(pool, opts[0]); return opts[0];
}
