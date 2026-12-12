#!/usr/bin/env node
'use strict';
// =====================================================================
// DUEL-COMPARE — runs the same match-ups under classic and duel combat.
//   node tools/duel-compare.js [--battles 1500] [--layouts 150]
// Reports outcome agreement, battle length, simulation speed, how much the
// placement of your champions changes the result, and how many effects
// each form asks the renderer to draw. Writes docs/balance/duel-compare.md.
// =====================================================================
const fs = require('fs');
const path = require('path');
const {api, runBattle, ROOT, makeContext} = require('./simcore');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return acc; }, []));
const N = +(args.battles || 1500), L = +(args.layouts || 150), PER = 12;
const A = api(); if (args.set) for (const kv of String(args.set).split(',')) { const [k, v] = kv.split('='); A.DUEL[k] = +v; }
const mk = seed => { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; };
let rng = mk(11); const pickR = a => a[Math.floor(rng() * a.length)];
const MELEE = new Set(['bulwark', 'questioner', 'agitator']);
function place(ids, stars) { const used = new Set(), out = [];
  ids.forEach((id, i) => { const melee = MELEE.has(A.CHM[id].r); const rows = melee ? A.OWN_ROWS : A.OWN_ROWS.slice().reverse();
    for (const r of rows) { const c = [3, 2, 4, 1, 5, 0, 6].find(c => !used.has(c + ',' + r)); if (c !== undefined) { used.add(c + ',' + r); out.push({id, star: stars[i], c, r}); return; } } });
  return out; }
function randomPlace(ids, stars, r2) { const cells = []; for (const r of A.OWN_ROWS) for (let c = 0; c < A.COLS; c++) cells.push([c, r]);
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(r2() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  return ids.map((id, i) => ({id, star: stars[i], c: cells[i][0], r: cells[i][1]})); }
function team(n, budget, excl) { for (let tries = 0; tries < 60; tries++) { const pool = A.CH.filter(c => !excl.has(c.id)); const ids = [];
  while (ids.length < n) { const c = pickR(pool); if (!ids.includes(c.id)) ids.push(c.id); } const cost = ids.reduce((s, id) => s + A.CHM[id].c, 0); if (Math.abs(cost - budget) <= 2 || tries === 59) return ids; } }
const both = cfg => { A.setDuel(false); const c = runBattle(cfg); A.setDuel(true); const d = runBattle(cfg); A.setDuel(false); return [c, d]; };
const pct = v => (v * 100).toFixed(1) + '%';
const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// 1 · the same random battles under both forms
const res = {classic: {t: [], win0: 0, to: 0, ms: 0, surv: []}, duel: {t: [], win0: 0, to: 0, ms: 0, surv: []}}; let agree = 0, n = 0;
for (let i = 0; i < N; i++) {
  const k = 3 + Math.floor(rng() * 4); const budget = Math.round(k * (1.6 + rng() * 2.2));
  const ids0 = team(k, budget, new Set()), ids1 = team(k, budget, new Set(ids0)); const st = () => Array.from({length: k}, () => rng() < .25 ? 2 : 1);
  const cfg = {a: place(ids0, st()), b: place(ids1, st()), motion: pickR(A.MOTIONS).id, side: rng() < .5 ? 'A' : 'N', seed: 1 + Math.floor(rng() * 2e9)};
  for (const mode of ['classic', 'duel']) { A.setDuel(mode === 'duel'); const t0 = process.hrtime.bigint(); const r = runBattle(cfg); res[mode].ms += Number(process.hrtime.bigint() - t0) / 1e6;
    res[mode].t.push(r.t); if (r.win) res[mode].win0++; if (r.timeout) res[mode].to++; res[mode].surv.push(r.units.filter(u => !u.dead).length); res[mode][i] = r.win; }
  if (res.classic[i] === res.duel[i]) agree++; n++;
}
A.setDuel(false);

// 2 · does placement matter? fixed rivals, many layouts of the same team, several seeds per layout.
// Seeds alone already flip close fights, so the signal is the spread between layouts beyond that noise.
const SEEDS = +(args.seeds || 6);
const lay = {classic: {sd: 0, gain: 0, flipSeed: 0}, duel: {sd: 0, gain: 0, flipSeed: 0}};
rng = mk(23);
for (let i = 0; i < L; i++) {
  const ids0 = team(4, 12, new Set()), ids1 = team(4, 12, new Set(ids0)); const s1 = [1, 1, 1, 1];
  const b = place(ids1, s1), motion = pickR(A.MOTIONS).id; const r2 = mk(1000 + i);
  const layouts = [place(ids0, s1), ...Array.from({length: PER}, () => randomPlace(ids0, s1, r2))];
  for (const mode of ['classic', 'duel']) { A.setDuel(mode === 'duel');
    const ps = layouts.map(a => { let w = 0; for (let k = 0; k < SEEDS; k++) if (runBattle({a, b, motion, side: 'A', seed: 77 + i * 31 + k * 7}).win) w++; return w / SEEDS; });
    const mean = ps.reduce((x, y) => x + y, 0) / ps.length; const varB = ps.reduce((x, p) => x + (p - mean) ** 2, 0) / (ps.length - 1); const noise = ps.reduce((x, p) => x + p * (1 - p), 0) / ps.length / SEEDS;
    lay[mode].sd += Math.sqrt(Math.max(0, varB - noise)); lay[mode].gain += Math.max(...ps.slice(1)) - ps[0]; if (ps[0] > 0 && ps[0] < 1) lay[mode].flipSeed++; }
}
A.setDuel(false);

// 3 · how much each form asks the renderer to draw (raw effect calls, counted headless, before the duel form's damping)
function fxCounts(duel) { const ctx = makeContext(); const cnt = {}; const COUNT = ['part', 'burst', 'sparks', 'dirSparks', 'smoke', 'glyphs', 'light', 'gfx', 'debris', 'fxAdd', 'num', 'shake'];
  const api2 = ctx.__api; api2.setDuel(duel); for (const k of COUNT) ctx[k] = () => { cnt[k] = (cnt[k] || 0) + 1; }; let shots = 0; ctx.shoot = () => { shots++; };
  const r3 = mk(5); let battles = 0;
  for (let i = 0; i < 60; i++) { const ids0 = [], ids1 = []; while (ids0.length < 6) { const c = A.CH[Math.floor(r3() * 60)].id; if (!ids0.includes(c)) ids0.push(c); } while (ids1.length < 6) { const c = A.CH[Math.floor(r3() * 60)].id; if (!ids0.includes(c) && !ids1.includes(c)) ids1.push(c); }
    ctx.__result = null; const units = api2.simUnits(place(ids0, [1, 1, 1, 1, 1, 1]), place(ids1, [1, 1, 1, 1, 1, 1])); api2.startBattle(units, api2.MOTM[A.MOTIONS[i % A.MOTIONS.length].id], 'A', 3 + i); let g = 0; while (!ctx.__result && g++ < 3500) api2.battleStep(api2.SIM_DT); battles++; }
  for (const k in cnt) cnt[k] = Math.round(cnt[k] / battles); cnt.projectiles = Math.round(shots / battles); return cnt; }
const fxC = fxCounts(false);

const R = m => res[m];
const md = [`# Classic and duel combat, side by side`, ``, `Generated ${new Date().toISOString()} by \`node tools/duel-compare.js\`. Same teams, placements, motions, sides and seeds under both forms.`, ``,
  `## The same ${n} random battles`, ``, `| | Classic | Duel |`, `|---|---|---|`,
  `| Team-0 win rate (should sit near 50%) | ${pct(R('classic').win0 / n)} | ${pct(R('duel').win0 / n)} |`,
  `| Median battle length | ${med(R('classic').t)}s | ${med(R('duel').t)}s |`,
  `| Timeouts (48s) | ${pct(R('classic').to / n)} | ${pct(R('duel').to / n)} |`,
  `| Champions still standing at the end (median) | ${med(R('classic').surv)} | ${med(R('duel').surv)} |`,
  `| Simulation time per battle | ${(R('classic').ms / n).toFixed(2)} ms | ${(R('duel').ms / n).toFixed(2)} ms |`, ``,
  `The two forms pick the same winner in **${pct(agree / n)}** of battles, so the duel form keeps most of what makes a team strong but reshuffles close fights.`, ``,
  `## Does placement matter?`, ``, `${L} match-ups of four ★ champions against a fixed, auto-placed rival team. Each team is tried in auto-fill and ${PER} random layouts on its own half of the floor, ${SEEDS} seeds each.`, ``,
  `| | Classic | Duel |`, `|---|---|---|`,
  `| How far layout moves the win chance (between-layout SD, seed noise removed) | ${(lay.classic.sd / L * 100).toFixed(1)} pts | ${(lay.duel.sd / L * 100).toFixed(1)} pts |`,
  `| Best of ${PER} random layouts vs auto-fill (win-chance gain) | +${(lay.classic.gain / L * 100).toFixed(1)} pts | +${(lay.duel.gain / L * 100).toFixed(1)} pts |`,
  `| Match-ups where the seed alone can flip the auto-fill result | ${pct(lay.classic.flipSeed / L)} | ${pct(lay.duel.flipSeed / L)} |`, ``,
  `The best-of-${PER} gain is inflated by seed noise in both columns equally; the SD row is the cleaner measure.`, ``,
  `## Effects requested per six-a-side battle (classic, counted headless)`, ``, `| Call | Per battle |`, `|---|---|`, ...Object.entries(fxC).map(([k, v]) => `| ${k} | ${v} |`), ``,
  `In the browser the duel form drops burst, sparks, dirSparks, smoke, debris and every dynamic light, keeps one particle in four (glyphs, coins and paper are kept), keeps only soul and pillar 3D effects, replaces projectiles with a single line of argument, and cuts shake to 30% and flashes to 40%. The measured frame cost is in the prototype report.`, ``].join('\n');
fs.writeFileSync(path.join(ROOT, 'docs/balance/duel-compare.md'), md);
console.log(md);
