#!/usr/bin/env node
// Plays whole lobbies headless, every school run by the AI in js/modes.js, every debate by the real combat code.
//   node tools/lobby-sim.js [--lobbies 20] [--form assembly|council] [--seed 1] [--classic] [--no-tenets] [--quiet]
// Reports how long a lobby lasts, placements by temperament, levels by round, reputation lost per round,
// how varied the winning floors are, and how fast it runs.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const {makeContext, ROOT} = require('./simcore');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const N = +arg('lobbies', 20), FORM = arg('form', 'assembly'), SEED0 = +arg('seed', 1), QUIET = !!arg('quiet', false);

function load() {
  const ctx = makeContext(); vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/modes.js'), 'utf8'), ctx, {filename: 'js/modes.js'});
  vm.runInContext('globalThis.__m = {FORMS, MAXLVL, PERSONAS, TENETS, START_LVL};', ctx); return ctx;
}
const ctx = load(), A = ctx.__api, M = ctx.__m; A.setDuel(!arg('classic', false));

function fight(j) {
  ctx.__result = null; ctx.S.side = j.side; const units = A.simUnits(j.A, j.B), m = A.MOTM[j.motion];
  ctx.applyTenets(units, 0, j.tA, m, j.side); ctx.applyTenets(units, 1, j.tB, m, j.side); A.startBattle(units, m, j.side, j.seed);
  let g = 0; while (!ctx.__result && g++ < 70 / A.SIM_DT) A.battleStep(A.SIM_DT);
  const win = ctx.__result ? ctx.__result.win : false, left = t => units.filter(u => u.team === t && !u.dead).map(u => ({id: u.id, star: u.star}));
  return {win, leftA: left(0), leftB: left(1)};
}
function playLobby(seed, tenets = true) {
  const L = ctx.lobbyNew(FORM, seed, true); L.tenets = tenets; const F = M.FORMS[FORM]; const r = ctx.srng(seed);
  const motions = []; while (motions.length < 80) motions.push(...ctx.shuffle(A.MOTIONS.map(m => m.id), r));
  const lv = [], dmg = []; let round = 0, fights = 0;
  for (; round < 60; round++) {
    const live = L.players.filter(p => p.alive); if (live.length <= 1) break; const m = A.MOTM[motions[round]];
    const used = ctx.poolUsed(live.map(p => p.army));
    for (const p of live) { if (round > 0) ctx.addXp(p, F.xpRound); ctx.aiTurn(L, p, round, m, used); }
    lv[round] = live.reduce((s, p) => s + p.lvl, 0) / live.length;
    ctx.lobbyPair(L, round); const jobs = ctx.lobbyJobs(L, round, m, -1); let d = 0;
    for (const j of jobs) { const res = fight(j); fights++; ctx.lobbyApply(L, round, j.a, j.b, j.ghost, res.win, res.leftA, res.leftB); d += L.results[L.results.length - 1].dmg; }
    dmg[round] = d / jobs.length;
    for (const p of live) { const last = L.results.filter(x => x.round === round && (x.a === p.i || (x.b === p.i && !x.ghost))).pop(); const won = last ? (last.a === p.i ? last.winA : !last.winA) : false; ctx.aiIncome(p, won, F); }
    ctx.lobbyEliminate(L, round);
  }
  const win = L.players.find(p => p.place === 1) || L.players.find(p => p.alive);
  const mainFac = p => { const c = {}; for (const a of p.army) if (a.loc === 'board') { const f = A.CHM[a.id].f; c[f] = (c[f] || 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1])[0] || ['none', 0]; };
  return {rounds: round, players: L.players.map(p => ({persona: p.persona, place: p.place || 1, lvl: p.lvl, tenets: p.tenets.slice(), fac: mainFac(p)[0], board: p.army.filter(a => a.loc === 'board').map(a => a.id + '★' + a.star)})), lv, dmg, fights, winner: win};
}

if (require.main === module) {
  const t0 = Date.now(); const all = []; let fights = 0;
  for (let k = 0; k < N; k++) { const g = playLobby(SEED0 + k * 101, !arg('no-tenets', false)); all.push(g); fights += g.fights; if (!QUIET) process.stdout.write(`lobby ${k + 1}: ${g.rounds} rounds, winner ${g.winner.persona} (${g.players.find(p => p.place === 1).fac}) · ${g.players.find(p => p.place === 1).board.join(' ')}\n`); }
  const ms = Date.now() - t0, rounds = all.map(g => g.rounds).sort((a, b) => a - b);
  console.log(`\n${N} lobbies of ${FORM} in ${(ms / 1000).toFixed(1)} s · ${fights} debates · ${(ms / fights).toFixed(1)} ms a debate`);
  console.log(`rounds to a winner: min ${rounds[0]}, median ${rounds[rounds.length >> 1]}, max ${rounds[rounds.length - 1]}`);
  const per = {}; for (const g of all) for (const p of g.players) { const x = per[p.persona] = per[p.persona] || {n: 0, place: 0, wins: 0, top4: 0}; x.n++; x.place += p.place; if (p.place === 1) x.wins++; if (p.place <= 4) x.top4++; }
  console.log('by temperament (average place, wins, top four):'); for (const [k, x] of Object.entries(per)) console.log(`  ${k.padEnd(7)} ${(x.place / x.n).toFixed(2)} avg · ${(x.wins / x.n * 100).toFixed(0)}% wins · ${(x.top4 / x.n * 100).toFixed(0)}% top four · n=${x.n}`);
  const avg = key => { const out = []; for (let r = 0; r < 30; r++) { const v = all.map(g => g[key][r]).filter(x => x != null); if (v.length >= N / 3) out.push(+(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)); } return out; };
  console.log('average level by round:', avg('lv').join(' '));
  console.log('average reputation lost by the loser, by round:', avg('dmg').join(' '));
  const facs = {}; for (const g of all) { const w = g.players.find(p => p.place === 1); facs[w.fac] = (facs[w.fac] || 0) + 1; }
  console.log('winning floors by main school:', Object.entries(facs).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  const ten = {}; for (const g of all) for (const p of g.players) for (const t of p.tenets) { const x = ten[t.startsWith('dev_') ? 'devotion' : t] = ten[t.startsWith('dev_') ? 'devotion' : t] || {n: 0, place: 0}; x.n++; x.place += p.place; }
  console.log('tenets (times taken, average place):', Object.entries(ten).sort((a, b) => a[1].place / a[1].n - b[1].place / b[1].n).map(([k, x]) => `${k} ${x.n}/${(x.place / x.n).toFixed(1)}`).join(', '));
}
module.exports = {playLobby, load, ctx};
