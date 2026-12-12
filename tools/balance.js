#!/usr/bin/env node
'use strict';
// =====================================================================
// BALANCE — headless batch simulation. Usage:
//   node tools/balance.js [--battles 3000] [--seed 7] [--out docs/balance]
// Writes latest.json and latest.md (champion, faction, role, cost and star
// findings). These are simulation findings under the sampling assumptions
// printed in the report, not verdicts on fun or on human play.
// =====================================================================
const fs = require('fs');
const path = require('path');
const {api, runBattle, ROOT} = require('./simcore');

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return acc; }, []));
const N = +(args.battles || 3000), SEED = +(args.seed || 7), OUT = path.resolve(ROOT, args.out || 'docs/balance');
const A = api(); if (args.duel) A.setDuel(true); const TAG = args.duel ? 'duel' : 'latest';
const rng = (() => { let s = SEED; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
const pickR = a => a[Math.floor(rng() * a.length)];
const MELEE = new Set(['bulwark', 'questioner', 'agitator']);

function place(ids, stars) { // the game's own auto-fill rule: melee to the front rows, ranged behind
  const used = new Set(), out = [];
  ids.forEach((id, i) => { const melee = MELEE.has(A.CHM[id].r); const rows = melee ? A.OWN_ROWS : A.OWN_ROWS.slice().reverse();
    for (const r of rows) { const c = A.COL_ORDER.find(c => !used.has(c + ',' + r)); if (c !== undefined) { used.add(c + ',' + r); out.push({id, star: stars[i], c, r}); return; } } });
  return out;
}
// a random team whose summed cost lands near a budget, so cheap and dear champions meet fairly often
function team(n, budget, excl) {
  for (let tries = 0; tries < 60; tries++) {
    const pool = A.CH.filter(c => !excl.has(c.id)); const ids = [];
    while (ids.length < n) { const c = pickR(pool); if (!ids.includes(c.id)) ids.push(c.id); }
    const cost = ids.reduce((s, id) => s + A.CHM[id].c, 0); if (Math.abs(cost - budget) <= 2 || tries === 59) return ids;
  }
}
const stat = () => ({n: 0, w: 0, dmg: 0, surv: 0});
const add = (o, k, win, dmg, surv) => { const s = o[k] || (o[k] = stat()); s.n++; s.w += win ? 1 : 0; s.dmg += dmg; s.surv += surv ? 1 : 0; };
const wilson = (w, n) => { if (!n) return [0, 0]; const z = 1.96, p = w / n, d = 1 + z * z / n, c = p + z * z / (2 * n), e = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - e) / d, (c + e) / d]; };

const errors = []; const origErr = console.error; console.error = (...a) => { errors.push(a.map(String).join(' ').slice(0, 200)); };
const t0 = Date.now();
const champ = {}, faction = {}, role = {}, cost = {}, motionS = {}, durations = []; let timeouts = 0, draws = 0;
const casted = new Set();
for (let i = 0; i < N; i++) {
  const n = 3 + Math.floor(rng() * 4); const budget = Math.round(n * (1.6 + rng() * 2.2));
  const ids0 = team(n, budget, new Set()), ids1 = team(n, budget, new Set(ids0));
  const st = () => Array.from({length: n}, () => rng() < .25 ? 2 : 1);
  const s0 = st(), s1 = st();
  const motion = pickR(A.MOTIONS).id, side = rng() < .5 ? 'A' : 'N';
  const r = runBattle({a: place(ids0, s0), b: place(ids1, s1), motion, side, seed: 1 + Math.floor(rng() * 2e9)});
  if (r.win === null) { draws++; continue; }
  if (r.timeout) timeouts++; durations.push(r.t);
  for (const u of r.units) { if (u.casts) casted.add(u.id); const win = u.team === 0 ? r.win : !r.win; const d = A.CHM[u.id];
    add(champ, u.id, win, u.dmg, !u.dead); add(faction, d.f, win, u.dmg, !u.dead); add(role, d.r, win, u.dmg, !u.dead); add(cost, d.c, win, u.dmg, !u.dead); }
  add(motionS, motion, r.win, 0, false);
}
// star scaling: a ★★ champion against two ★ copies of itself (the cost-equivalent of what it absorbed, minus one)
const star = {};
for (const c of A.CH) { let w = 0; const k = 6; for (let j = 0; j < k; j++) { const r = runBattle({a: place([c.id], [2]), b: place([c.id, c.id], [1, 1]), motion: pickR(A.MOTIONS).id, side: 'A', seed: 99 + j * 31}); if (r.win) w++; } star[c.id] = w / k; }
// entanglements: the same match-ups with the system on and off (members + fillers against a cost-matched team)
const ent = [];
if (A.ENT) {
  const rngE = (() => { let s2 = SEED + 5; return () => (s2 = s2 * 16807 % 2147483647) / 2147483647; })(); const pickE = a => a[Math.floor(rngE() * a.length)];
  const K = 80;
  const trial = (mk) => { let on = 0, off = 0; for (let j = 0; j < K; j++) { const {a, b, motion} = mk(j); const seed = 500 + j * 13;
      A.setEnt(true); if (runBattle({a, b, motion, side: 'A', seed}).win) on++; A.setEnt(false); if (runBattle({a, b, motion, side: 'A', seed}).win) off++; } A.setEnt(true); return {on: on / K, off: off / K, uplift: (on - off) / K}; };
  const fill = (ids, n) => { const out = [...ids]; while (out.length < n) { const c = pickE(A.CH); if (!out.includes(c.id)) out.push(c.id); } return out; };
  for (const al of A.ENT.alliances) { const res = trial(j => { const mem = al.members.slice(0, Math.max(al.need, al.members.length)); const ids = fill(mem, 4); const opp = team(4, ids.reduce((s3, id) => s3 + A.CHM[id].c, 0), new Set(ids)); return {a: place(ids, ids.map(() => 1)), b: place(opp, opp.map(() => 1)), motion: pickE(A.MOTIONS).id}; });
    ent.push({type: 'alliance', id: al.id, name: al.name, ...res}); }
  for (const rv of A.ENT.rivalries) { const res = trial(j => { const a0 = fill([rv.a], 4), b0 = fill([rv.b], 4).filter(id => !a0.includes(id) || id === rv.b); while (b0.length < 4) { const c = pickE(A.CH); if (!a0.includes(c.id) && !b0.includes(c.id)) b0.push(c.id); } return {a: place(a0, a0.map(() => 1)), b: place(b0, b0.map(() => 1)), motion: pickE(A.MOTIONS).id}; });
    ent.push({type: 'rivalry', id: rv.id, name: rv.name, a: rv.a, ...res}); }
}
console.error = origErr;
const secs = (Date.now() - t0) / 1000;

const table = (o, label, keyName = k => k) => Object.entries(o).map(([k, s]) => ({k, name: keyName(k), n: s.n, wr: s.w / s.n, ci: wilson(s.w, s.n), dmg: s.dmg / s.n, surv: s.surv / s.n})).sort((a, b) => b.wr - a.wr);
const champs = table(champ, 'champion', k => A.CHM[k].short);
// compare each champion to the average of its cost tier (cost is the main confound in random teams)
const tierAvg = {}; for (const c of champs) { const t = A.CHM[c.k].c; (tierAvg[t] = tierAvg[t] || []).push(c.wr); } for (const t in tierAvg) tierAvg[t] = tierAvg[t].reduce((a, b) => a + b, 0) / tierAvg[t].length;
for (const c of champs) c.vsTier = c.wr - tierAvg[A.CHM[c.k].c];
const flagged = champs.filter(c => Math.abs(c.vsTier) > .08 && c.n >= 150).sort((a, b) => b.vsTier - a.vsTier);
durations.sort((a, b) => a - b); const q = p => durations[Math.floor(p * (durations.length - 1))];
const report = {generated: new Date().toISOString(), battles: N, seed: SEED, seconds: secs, draws, timeouts, timeoutRate: timeouts / Math.max(1, N - draws),
  duration: {p10: q(.1), median: q(.5), p90: q(.9)}, errors: errors.slice(0, 50), errorCount: errors.length, neverCast: A.CH.map(c => c.id).filter(id => !casted.has(id)),
  champions: champs, factions: table(faction, 'faction', k => A.FACTIONS[k].name), roles: table(role, 'role', k => A.ROLES[k].name), cost: table(cost, 'cost', k => 'cost ' + k),
  motions: table(motionS, 'motion', k => A.MOTM[k].q), starTwoVsTwoOnes: star, flagged, entanglements: ent};
fs.mkdirSync(OUT, {recursive: true});
fs.writeFileSync(path.join(OUT, TAG + '.json'), JSON.stringify(report, null, 1));
const pct = v => (v * 100).toFixed(1) + '%';
const md = [`# Balance simulation report${args.duel ? ' (duel combat)' : ''}`, ``, `Generated ${report.generated} · ${N} battles · seed ${SEED} · ${secs.toFixed(1)}s headless.`, ``,
  `**What this is.** Random teams of 3–6 champions with similar summed cost, a quarter of units at ★★, random motion and side, placed by the game's own auto-fill rule. No items, doctrines, economy or human positioning. Treat every number as a lead to investigate, not a balance verdict.`, ``,
  `- Timeouts (48s limit, decided on remaining Conviction): ${pct(report.timeoutRate)}`, `- Battle length: p10 ${q(.1)}s · median ${q(.5)}s · p90 ${q(.9)}s`, `- Ability errors caught: ${errors.length}${errors.length ? ' (first: ' + errors[0] + ')' : ''}`, `- Champions that never cast: ${report.neverCast.length ? report.neverCast.join(', ') : 'none'}`, ``,
  `## Outliers against their cost tier (|Δ| > 8 points, n ≥ 150)`, ``, `| Champion | Cost | Win rate | 95% CI | vs tier | Avg damage |`, `|---|---|---|---|---|---|`,
  ...flagged.map(c => `| ${c.name} | ${A.CHM[c.k].c} | ${pct(c.wr)} | ${pct(c.ci[0])}–${pct(c.ci[1])} | ${c.vsTier >= 0 ? '+' : ''}${(c.vsTier * 100).toFixed(1)} | ${Math.round(c.dmg)} |`), ``,
  `## By cost`, ``, `| Cost | n | Win rate |`, `|---|---|---|`, ...report.cost.sort((a, b) => a.k - b.k).map(c => `| ${c.k} | ${c.n} | ${pct(c.wr)} |`), ``,
  `## By faction`, ``, `| Faction | n | Win rate | Survival |`, `|---|---|---|---|`, ...report.factions.map(c => `| ${c.name} | ${c.n} | ${pct(c.wr)} | ${pct(c.surv)} |`), ``,
  `## By role`, ``, `| Role | n | Win rate | Avg damage |`, `|---|---|---|---|`, ...report.roles.map(c => `| ${c.name} | ${c.n} | ${pct(c.wr)} | ${Math.round(c.dmg)} |`), ``,
  `## Motion: how often the team arguing "your" side wins`, ``, `| Motion | n | Team-0 win rate |`, `|---|---|---|`, ...report.motions.map(c => `| ${c.name} | ${c.n} | ${pct(c.wr)} |`), ``,
  `## Star scaling: one ★★ against two ★ copies of itself (6 seeds each)`, ``, `Expected to be above 50% since a ★★ absorbs three copies. Champions at or below 50%: ${Object.entries(star).filter(([, v]) => v <= .5).map(([k, v]) => A.CHM[k].short + ' ' + pct(v)).join(', ') || 'none'}.`, ``,
  `## Entanglements: the same match-ups with the system on and off (80 each)`, ``, `For alliances, team 0 fields the members plus random fillers against a cost-matched team. For rivalries, team 0 holds the first-named thinker, team 1 the second; the uplift is for team 0. Small, positive alliance uplifts are the design target (roughly +2 to +10 points).`, ``, `| Type | Entanglement | Win rate on | off | Uplift |`, `|---|---|---|---|---|`,
  ...ent.map(e => `| ${e.type} | ${e.name} | ${pct(e.on)} | ${pct(e.off)} | ${e.uplift >= 0 ? '+' : ''}${(e.uplift * 100).toFixed(1)} |`), ``,
  `## All champions`, ``, `| Champion | Cost | n | Win rate | vs tier |`, `|---|---|---|---|---|`, ...champs.map(c => `| ${c.name} | ${A.CHM[c.k].c} | ${c.n} | ${pct(c.wr)} | ${(c.vsTier * 100).toFixed(1)} |`), ``].join('\n');
fs.writeFileSync(path.join(OUT, TAG + '.md'), md);
console.log(`${N} battles in ${secs.toFixed(1)}s · timeouts ${pct(report.timeoutRate)} · median ${q(.5)}s · errors ${errors.length} · outliers ${flagged.length}`);
console.log('flagged:', flagged.map(c => `${c.name} ${(c.vsTier * 100).toFixed(0)}`).join(', '));
