// =====================================================================
// AGORA · BESTIARY — the shared pool, as in TFT: every creature has a set number of copies (30 / 25 / 18 / 10 / 9 by cost).
// Cards showing in your shop and creatures held by you or your rival are out of the pool, so the more copies others hold,
// the harder that creature is to find. Selling puts copies back (a ★★ is three copies, a ★★★ nine).
// =====================================================================
export const COPIES = [0, 30, 25, 18, 10, 9, 3, 3, 3, 3, 3]; // dragons (6 to 10): three of each
export const STAR_COPIES = [0, 1, 3, 9];

export function makePool(creatures) { const p = {}; for (const c of creatures) p[c.id] = COPIES[c.cost]; return p; }
export const left = (pool, cid) => pool[cid] || 0;
export function take(pool, cid, n = 1) { const k = Math.min(n, left(pool, cid)); pool[cid] = left(pool, cid) - k; return k; }
export function give(pool, cid, n = 1, cost) { pool[cid] = Math.min(COPIES[cost] ?? Infinity, left(pool, cid) + n); }

// draw one card of the rolled cost, weighted by the copies left; if that cost has run dry, the nearest cost that has any
export function draw(pool, creatures, cost, R) {
  for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
    const opts = creatures.filter(c => c.cost === cost + d && left(pool, c.id) > 0); if (!opts.length) continue;
    let x = R() * opts.reduce((s, c) => s + left(pool, c.id), 0);
    for (const c of opts) { x -= left(pool, c.id); if (x < 0) { take(pool, c.id); return c.id; } }
    take(pool, opts[opts.length - 1].id); return opts[opts.length - 1].id;
  }
  return null;
}
