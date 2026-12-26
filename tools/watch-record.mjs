// node tools/watch-record.mjs --run persia [--tries 12] [--out file]
// Finds and records the matches that "watch me play" shows (bestiary/modes/js/agora/watch-runs.json). A run is one keeper
// with one taste (say, Persia) going from arena to arena in the Shallows. Socrates' brain plays every match by the real
// rules; here he is only given a favourite homeland. A match is kept if it is won with that homeland on the floor.
// The moves are written down, and the page plays them again through the same rules, so a run is the same every time.
//   --check  plays every recorded run again and says whether each match still ends as it did (do this after a rules change)
import {readFileSync, writeFileSync, rmSync, existsSync} from 'node:fs';
import * as R from '../bestiary/modes/js/agora/rules.js';
import {byId} from '../bestiary/js/data.js';
import {matchOptions, arenaOf} from '../bestiary/modes/js/shallows-setup.js';
import {traitCounts} from '../bestiary/js/sim.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const HERE = new URL('../bestiary/modes/js/agora/', import.meta.url), FILE = new URL('watch-runs.json', HERE);
const at = (arena, ...layers) => `arena=${arena}&layers=${['scholarly', ...layers]}&rivals=3`;
export const RUNS = {
  persia: {realm: 'persia', keen: 9, plays: [at('sapphire-nocturne'), at('sundering', 'divine'), at('buried-treasury', 'mythic'), at('sun-court', 'political'), at('drowned-shrine', 'divine'), at('ishtar-gate', 'monumental'), at('horizon-5', 'fields')]},
  mesopotamia: {realm: 'mesopotamia', plays: [at('ishtar-gate', 'monumental'), at('sundering-depths'), at('black-land', 'fields'), at('salt-road', 'mats'), at('last-pool', 'oasis'), at('house-of-stone', 'walls'), at('sealed-door', 'tomb')]},
  arabia: {realm: 'arabia', keen: 9, plays: [at('horizon', 'fields'), at('sapphire-nocturne', 'mythic'), at('sun-court', 'political', 'mythic'), at('sundering', 'divine', 'mythic')]},
};
const setupOf = (q, seed) => ({...matchOptions(q), seed}), nameOf = q => arenaOf(new URLSearchParams(q).get('arena')).name;

// what a recorded match needs to be told again
const slim = m => { const {why, key, price, gold, ...rest} = m; return rest; };
export function replay(match, perform, memo) {
  const G = R.newGame(setupOf(match.q, match.seed)); let i = 0;
  for (const m of match.rounds.flatMap(r => [...r, {do: 'fight'}])) { i++; if (m.do === 'fight' || m.do === 'rest') { if (R.startFight(G)) R.finishFight(G); } else if (!perform(G, memo, m) && !m.miss) return {G, bad: i}; }
  return {G, bad: 0};
}

// --pack persia mesopotamia ...: reads /tmp/watch-<run>.json, picks the rounds worth a camera and writes watch-runs.json
if (process.argv.includes('--pack')) {
  const {perform, newMemo} = await import('../bestiary/modes/js/agora/coach-brain.js'), {depth} = await import('../bestiary/modes/js/agora/sundering-state.js');
  const AIM = +arg('aim', 235), all = existsSync(FILE) ? JSON.parse(readFileSync(FILE)) : {};
  for (const run of process.argv.slice(process.argv.indexOf('--pack') + 1).filter(x => RUNS[x])) {
    all[run] = JSON.parse(readFileSync('/tmp/watch-' + run + '.json')).map(m => {
      const G = R.newGame(setupOf(m.q, m.seed)), me = R.you(G), memo = newMemo(), rounds = [], facts = []; let now = [];
      let f = {i: 0, s: 0, why: [], prep: 0};
      const mark = (n, why) => { f.s += n; f.why.push(why); };
      for (const x of m.moves) {
        if (x.do !== 'fight') {
          const was = new Map([...me.board, ...me.bench].map(u => [u.uid, u.star])), tops = new Set([...me.board, ...me.bench].flatMap(u => u.items.filter(i => i.includes('+'))));
          if (!perform(G, memo, x) && !x.miss) throw Error(run + ' ' + m.q + ' does not replay');
          for (const u of [...me.board, ...me.bench]) if (u.star > (was.get(u.uid) || 1)) { mark(u.star > 2 ? 9 : 2, 'star' + u.star); f.prep += 2.4; }
          if (x.do === 'buy') { f.prep += 1; if (byId[x.cid].dragon) mark(7, 'dragon'); }
          if (x.do === 'item') { f.prep += 1.6; if ([...me.board].some(u => u.items.some(i => i.includes('+') && !tops.has(i)))) mark(2, 'forge'); }
          if (x.do === 'answer') { f.prep += 2.5; mark(1, x.kind); }
          now.push(x); continue;
        }
        const deep = depth(G), F = R.startFight(G);
        if (!F) { now.push({do: 'rest'}); continue; } // a day without a fight: its choices belong to the next one
        const opp = F.opp != null ? G.players[F.opp] : null, res = R.finishFight(G);
        if (rounds.length === 0) mark(50, 'first');
        if (G.over) mark(100, 'last'); if (!G.over && depth(G) !== deep) mark(60, 'moves on');
        if (opp && opp.hp <= 0) mark(6, 'falls'); if (res.lost) mark(3, 'lost'); if (F.kind === 'pvp') mark(2, 'rival');
        const left = F.B.units.filter(u => u.alive).length; if (left < 3) mark(3, 'close');
        rounds.push(now); facts.push({...f, t: Math.min(26, F.B.t) + 6 + Math.min(15, f.prep + 2), hp: me.hp}); now = []; f = {i: rounds.length, s: 0, why: [], prep: 0};
      }
      if (!G.over?.won || me.hp !== m.hp) throw Error(run + ' ' + m.q + ' ends differently');
      const show = new Set(facts.filter(f => f.s >= 50).map(f => f.i)); let t = facts.filter(f => show.has(f.i)).reduce((n, f) => n + f.t, 14);
      for (const f of facts.slice().sort((a, b) => b.s - a.s)) if (!show.has(f.i) && t < AIM) { show.add(f.i); t += f.t; }
      console.log(run, nameOf(m.q), rounds.length, 'fights, show', [...show].sort((a, b) => a - b).map(i => i + ':' + facts[i].why.join('/')).join('  '), Math.round(t) + 's');
      return {q: m.q, seed: m.seed, lead: m.lead, hp: m.hp, secs: Math.round(t), hps: facts.map(f => f.hp), show: [...show].sort((a, b) => a - b), rounds};
    });
  }
  writeFileSync(FILE, JSON.stringify(all).replaceAll(',"rounds"', ',\n"rounds"') + '\n');
  process.exit(0);
}

if (process.argv.includes('--check')) {
  const {perform, newMemo} = await import('../bestiary/modes/js/agora/coach-brain.js'); let bad = 0;
  for (const [id, run] of Object.entries(JSON.parse(readFileSync(FILE)))) for (const m of run) {
    const {G, bad: at} = replay(m, perform, newMemo()), ok = !at && !!G.over?.won && R.you(G).hp === m.hp; if (!ok) bad++;
    console.log(`${ok ? 'ok ' : 'BAD'} ${id} ${nameOf(m.q)}: ${G.over?.won ? 'won' : 'not won'} with ${R.you(G).hp} (was ${m.hp})${at ? ', stopped at move ' + at : ''}`);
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

function play(q, seed) {
  const G = R.newGame(setupOf(q, seed)), memo = brain.newMemo(), moves = []; let low = R.you(G).hp;
  while (!G.over && moves.length < 1500) {
    const m = brain.planNow(G, memo); if (!m) break;
    const rec = slim(m);
    if (m.do === 'fight') { if (R.startFight(G)) R.finishFight(G); low = Math.min(low, R.you(G).hp); }
    else if (!brain.perform(G, memo, m)) { brain.refuse(G, memo, m); rec.miss = 1; } // refused, but some of it may have been done: it is made again as it was
    moves.push(rec);
  }
  return {G, moves, low};
}
const done = existsSync(out) ? JSON.parse(readFileSync(out)) : [];
for (const [n, q] of [...run.plays.entries()].slice(done.length)) {
  let best = null;
  for (let t = 0, hits = 0; t < TRIES * 4 && !(t >= TRIES && best) && hits < 3; t++) {
    const seed = 1000 * (n + 1) + 37 * t + 5, {G, moves, low} = play(q, seed), me = R.you(G); if (!G.over?.won) continue;
    const own = traitCounts(me.board.map(u => ({...u, d: byId[u.cid]})))[run.realm] || 0, stars = Math.max(...me.board.map(u => u.star)); if (own < (run.least || 3)) continue; hits++;
    // a close match with the homeland well lit and big stars
    const worth = own * 3 + stars * 3 + (low < 20 ? 4 : 0) + (low < 10 ? 3 : 0) - Math.abs(G.round - 17) * .3;
    if (!best || worth > best.worth) best = {worth, own, low, G, moves, seed};
  }
  if (!best) { console.log(id, q, 'no win'); process.exit(1); }
  const me = R.you(best.G), lead = me.board.slice().sort((a, b) => (byId[b.cid].realm === run.realm) - (byId[a.cid].realm === run.realm) || byId[b.cid].cost * 3 ** b.star - byId[a.cid].cost * 3 ** a.star)[0];
  done.push({q, seed: best.seed, lead: {cid: lead.cid, star: lead.star}, hp: me.hp, rounds: best.G.round, moves: best.moves});
  writeFileSync(out, JSON.stringify(done));
  console.log(id, nameOf(q), 'seed', best.seed, 'round', best.G.round, 'hp', me.hp, 'low', best.low, 'own', best.own, 'board', me.board.map(u => u.cid + u.star).join(' '), 'moves', best.moves.length);
}
