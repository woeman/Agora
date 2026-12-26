// node tools/watch-record.mjs --run persia [--from 1] [--tries 12] [--out file]
// Finds and records the matches that "watch me play" shows (bestiary/modes/js/agora/watch-runs.json). A run is one keeper
// with one taste (say, Persia) walking a whole region of the Saga, champion in hand. Socrates' brain plays every match by
// the real rules; here he is only given a favourite homeland. A match is kept if it is won with that homeland on the floor.
// The moves are written down, and the page plays them again through the same rules, so a run is the same every time.
//   --check  plays every recorded run again and says whether each match still ends as it did (do this after a rules change)
import {readFileSync, writeFileSync, rmSync, existsSync} from 'node:fs';
import * as R from '../bestiary/modes/js/agora/rules.js';
import {byId} from '../bestiary/js/data.js';
import {encounter, regionOf} from '../bestiary/modes/js/saga-progress.js';
import {traitCounts} from '../bestiary/js/sim.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const HERE = new URL('../bestiary/modes/js/agora/', import.meta.url), FILE = new URL('watch-runs.json', HERE);
export const RUNS = {
  persia: {realm: 'persia', keen: 9, maps: [1, 2, 3, 4, 5, 6, 101], star: ['simurgh', 'zahhak', 'karkadann', 'whitediv', 'manticore', 'huma']},
  mesopotamia: {realm: 'mesopotamia', maps: [1, 2, 3, 4, 5, 6, 101], star: ['anzu', 'pazuzu', 'humbaba', 'lamassu', 'mushussu', 'kusarikku']},
  nile: {realm: 'nile', maps: [7, 8, 9, 10, 11, 12, 102], star: []},
  south: {realm: 'south', maps: [7, 8, 9, 10, 11, 12, 102], star: []},
};
const setupOf = (n, seed, carry) => { const e = encounter(n); return {carry, alone: false, layers: e.layers, region: regionOf(e), seed, quick: true, saga: true, sagaMap: n === 1 ? undefined : n, boss: e.boss}; };

// what a recorded match needs to be told again
const slim = m => { const {why, key, price, gold, ...rest} = m; return rest; };
export function replay(match, perform, memo) {
  const G = R.newGame(setupOf(match.n, match.seed, match.carry)); let i = 0;
  for (const m of match.rounds.flatMap(r => [...r, {do: 'fight'}])) { i++; if (m.do === 'fight' || m.do === 'rest') { if (R.startFight(G)) R.finishFight(G); } else if (!perform(G, memo, m)) return {G, bad: i}; }
  return {G, bad: 0};
}

// --pack persia mesopotamia ...: reads /tmp/watch-<run>.json, picks the rounds worth a camera and writes watch-runs.json
if (process.argv.includes('--pack')) {
  const {perform, newMemo} = await import('../bestiary/modes/js/agora/coach-brain.js'), {depth} = await import('../bestiary/modes/js/agora/sundering-state.js');
  const AIM = +arg('aim', 235), all = existsSync(FILE) ? JSON.parse(readFileSync(FILE)) : {};
  for (const run of process.argv.slice(process.argv.indexOf('--pack') + 1).filter(x => RUNS[x])) {
    all[run] = JSON.parse(readFileSync('/tmp/watch-' + run + '.json')).map(m => {
      const G = R.newGame(setupOf(m.n, m.seed, m.carry)), me = R.you(G), memo = newMemo(), rounds = [], facts = []; let now = [];
      let f = {i: 0, s: 0, why: [], prep: 0};
      const mark = (n, why) => { f.s += n; f.why.push(why); };
      for (const x of m.moves) {
        if (x.do !== 'fight') {
          const was = new Map([...me.board, ...me.bench].map(u => [u.uid, u.star])), tops = new Set([...me.board, ...me.bench].flatMap(u => u.items.filter(i => i.includes('+'))));
          if (!perform(G, memo, x)) throw Error(run + ' ' + m.n + ' does not replay');
          for (const u of [...me.board, ...me.bench]) if (u.star > (was.get(u.uid) || 1)) { mark(u.star > 2 ? 9 : 2, 'star' + u.star); f.prep += 2.4; }
          if (x.do === 'buy') { f.prep += 1; if (byId[x.cid].dragon) mark(7, 'dragon'); }
          if (x.do === 'item') { f.prep += 1.6; if ([...me.board].some(u => u.items.some(i => i.includes('+') && !tops.has(i)))) mark(2, 'forge'); }
          if (x.do === 'answer') { f.prep += 2.5; mark(1, x.kind); }
          now.push(x); continue;
        }
        const seat = me.entered === G.round, was = G.act, deep = depth(G), F = R.startFight(G);
        if (seat) mark(20, 'enters');
        if (!F) { now.push({do: 'rest'}); continue; } // a day without a fight: its choices belong to the next one
        const opp = F.opp != null ? G.players[F.opp] : null, res = R.finishFight(G);
        if (rounds.length === 0) mark(50, 'first');
        if (G.over) mark(100, 'last'); if (!G.over && (G.act !== was || depth(G) !== deep)) mark(60, 'moves on');
        if (opp && opp.hp <= 0) mark(6, 'falls'); if (res.boss?.broke) mark(12, 'broke'); if (res.lost) mark(3, 'lost'); if (F.kind === 'pvp') mark(2, 'rival');
        const left = F.B.units.filter(u => u.alive).length; if (left < 3) mark(3, 'close');
        rounds.push(now); facts.push({...f, t: Math.min(26, F.B.t) + 6 + Math.min(15, f.prep + 2), hp: me.hp}); now = []; f = {i: rounds.length, s: 0, why: [], prep: 0};
      }
      if (!G.over?.won || me.hp !== m.hp) throw Error(run + ' ' + m.n + ' ends differently');
      const show = new Set(facts.filter(f => f.s >= 50).map(f => f.i)); let t = facts.filter(f => show.has(f.i)).reduce((n, f) => n + f.t, 14);
      for (const f of facts.slice().sort((a, b) => b.s - a.s)) if (!show.has(f.i) && t < AIM) { show.add(f.i); t += f.t; }
      console.log(run, encounter(m.n).name, rounds.length, 'fights, show', [...show].sort((a, b) => a - b).map(i => i + ':' + facts[i].why.join('/')).join('  '), Math.round(t) + 's');
      return {n: m.n, seed: m.seed, carry: m.carry, leaves: m.leaves, hp: m.hp, secs: Math.round(t), hps: facts.map(f => f.hp), show: [...show].sort((a, b) => a - b), rounds};
    });
  }
  writeFileSync(FILE, JSON.stringify(all).replaceAll(',"rounds"', ',\n"rounds"') + '\n');
  process.exit(0);
}

if (process.argv.includes('--check')) {
  const {perform, newMemo} = await import('../bestiary/modes/js/agora/coach-brain.js'); let bad = 0;
  for (const [id, run] of Object.entries(JSON.parse(readFileSync(FILE)))) for (const m of run) {
    const {G, bad: at} = replay(m, perform, newMemo()), ok = !at && !!G.over?.won && R.you(G).hp === m.hp; if (!ok) bad++;
    console.log(`${ok ? 'ok ' : 'BAD'} ${id} ${encounter(m.n).name}: ${G.over?.won ? 'won' : 'not won'} with ${R.you(G).hp} (was ${m.hp})${at ? ', stopped at move ' + at : ''}`);
  }
  process.exit(bad ? 1 : 0);
}

const id = arg('run'), run = RUNS[id], TRIES = +arg('tries', 12), out = arg('out', '/tmp/watch-' + id + '.json');
// Socrates with a favourite homeland, and quicker to make up his mind. His own file is left as it is.
const tmp = new URL(`.watch-brain-${id}.mjs`, HERE);
let src = readFileSync(new URL('coach-brain.js', HERE), 'utf8');
const swap = (a, b) => { if (!src.includes(a)) throw Error('coach-brain.js has changed: ' + a); src = src.replaceAll(a, b); };
swap('const score = worth(u) + weight * lights(out, d)', `const score = worth(u) + (d.realm === '${run.realm}' ? ${run.keen || 5} : 0) + weight * lights(out, d)`);
swap("  if (all.length < me.lvl) return {k: 'body'};", `  if (d.realm === '${run.realm}' && !all.some(u => u.cid === cid)) return {k: 'light', trait: d.realm, n: 0};\n  if (all.length < me.lvl) return {k: 'body'};`);
swap('t.spots), 3)', 't.spots), 2)'); swap('t.spots), 10)', 't.spots), 5)');
writeFileSync(tmp, src); const brain = await import(tmp.href); rmSync(tmp);

function play(n, seed, carry) {
  const G = R.newGame(setupOf(n, seed, carry)), memo = brain.newMemo(), moves = []; let low = R.you(G).hp;
  while (!G.over && moves.length < 1500) {
    const m = brain.planNow(G, memo); if (!m) break;
    const rec = slim(m);
    if (m.do === 'fight') { if (R.startFight(G)) R.finishFight(G); low = Math.min(low, R.you(G).hp); }
    else if (!brain.perform(G, memo, m)) { brain.refuse(G, memo, m); continue; }
    moves.push(rec);
  }
  return {G, moves, low};
}
const done = existsSync(out) ? JSON.parse(readFileSync(out)) : [];
let carry = done.length ? done.at(-1).leaves : arg('carry') ? JSON.parse(arg('carry')) : undefined;
for (const n of run.maps.slice(done.length)) {
  let best = null;
  for (let t = 0, hits = 0; t < TRIES * 4 && !(t >= TRIES && best) && hits < 3; t++) {
    const seed = 1000 * n + 37 * t + 5, boss = !!encounter(n).boss, c = carry && {...carry, ...boss ? {now: true} : {}};
    const {G, moves, low} = play(n, seed, c), me = R.you(G); if (!G.over?.won) continue;
    const own = traitCounts(me.board.map(u => ({...u, d: byId[u.cid]})))[run.realm] || 0, stars = Math.max(...me.board.map(u => u.star)); if (own < 2) continue; hits++;
    // a close match with the homeland well lit, big stars, and the champion through the door
    const worth = own * 3 + stars * 3 + (me.entered || !carry ? 6 : 0) + (low < 30 ? 4 : 0) + (low < 15 ? 3 : 0) - Math.abs(G.round - 17) * .3;
    if (!best || worth > best.worth) best = {worth, own, low, stars, G, moves, seed, c};
  }
  if (!best) { console.log(id, n, 'no win'); process.exit(1); }
  const me = R.you(best.G), k = me.carry, all = [...me.board, ...me.bench], rank = u => (u.scars ? 1000 : 0) + (byId[u.cid].realm === run.realm ? 100 : 0) + (run.star.includes(u.cid) ? 40 - run.star.indexOf(u.cid) * 4 : 0) + byId[u.cid].cost * u.star;
  const u = all.filter(u => !byId[u.cid].dragon).sort((a, b) => rank(b) - rank(a))[0];
  const leaves = encounter(n).boss ? carry : k && !me.entered ? {...k, now: undefined} : {cid: u.cid, star: u.scars && (u.plat || k?.star >= 3) ? 4 : u.star, scars: Math.min(9, (u.scars || 0) + 1), by: k?.by || me.counsel[0] || 'ibnsina'};
  done.push({n, seed: best.seed, carry: best.c, leaves, hp: me.hp, rounds: best.G.round, moves: best.moves}); carry = leaves;
  writeFileSync(out, JSON.stringify(done));
  console.log(id, n, encounter(n).name, 'seed', best.seed, 'round', best.G.round, 'hp', me.hp, 'low', best.low, 'own', best.own, 'board', me.board.map(u => u.cid + u.star).join(' '), 'entered', me.entered, 'leaves', leaves.cid + leaves.star, 'moves', best.moves.length);
}
