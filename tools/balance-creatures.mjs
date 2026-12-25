// node tools/balance-creatures.mjs [--fights 1200] [--ids ghoul,peri] [--region africa] [--stars 1,2,3] [--seed 1] [--tune json|file] [--json out.json] [--jobs 4]
// How strong is each creature for its price? It swaps one creature for another of the same cost in otherwise identical teams
// (the same allies on both sides, both sides of the floor), so 50% means "exactly as good as its peers".
//   mixed  allies drawn at random    kin  allies that share a trait with the creature, as a player building round it would have
//   lead   its win rate at one, two and three stars (both kinds of allies)
// Five-golds are compared with five-golds, one-golds with one-golds. A dragon stands against two five-golds, as in playtest-agora.
// --region keeps to the creatures of one region's shop, as a match there does; otherwise every region's creatures meet.
// Healthy: 42 to 58% (dragons 60 to 75%, since they cost a quest). Everything is seeded, so a run repeats exactly, however
// many --jobs share the work (one creature a job).
import fs from 'node:fs';
import {promisify} from 'node:util';
import {execFile} from 'node:child_process';
import {byId, traitsOf} from '../bestiary/js/data.js';
import {createBattle} from '../bestiary/js/sim.js';
import {placeArmy, flip} from '../bestiary/js/lobby.js';
import * as G from '../bestiary/modes/js/agora/rules.js';
import {applyTune} from './creature-tune.mjs';

applyTune();
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const FIGHTS = +arg('fights', 1200), SEED = +arg('seed', 1), STARS = arg('stars', '1,2,3').split(',').map(Number), IDS = arg('ids', '') && arg('ids').split(',');
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const WHERE = G.REGIONS.filter(r => !arg('region', '') || r === arg('region'));
export const SHOP = [...new Map(WHERE.flatMap(r => G.regionPool(r)).map(c => [c.id, c])).values()];
export const DRAGONS = [...new Map(WHERE.flatMap(r => G.regionDragons(r)).map(c => [c.id, c])).values()];

function fight(a, b, seed) {
  const B = createBattle(flip(placeArmy(a)), placeArmy(b), seed, {formation: true});
  let n = 0; while (!B.over && n++ < 2000) B.step(.05);
  return {win: B.winner === 'A' ? 1 : B.winner === 'B' ? 0 : .5, t: B.t};
}
function draw(R, list, n, not) { const pool = list.filter(c => !not.has(c.id)), got = []; while (got.length < n && pool.length) { const c = pool.splice(Math.floor(R() * pool.length), 1)[0]; got.push(c); not.add(c.id); } return got; }

export function measure(c, fights = FIGHTS, seed = SEED) {
  const peers = c.dragon ? SHOP.filter(x => x.cost === 5) : SHOP.filter(x => x.cost === c.cost && x.id !== c.id);
  const R = rnd(seed * 7919 + [...c.id].reduce((s, ch) => s * 31 + ch.charCodeAt(0) & 0xffffff, 7));
  const cells = {}, versus = {}; let time = 0, n = 0;
  for (const star of STARS) for (const mode of ['mixed', 'kin']) {
    let w = 0, k = 0; const per = Math.max(1, Math.round(fights / (STARS.length * 2) / 2));
    for (let g = 0; g < per; g++) {
      const foe = c.dragon ? draw(R, peers, 2, new Set()) : [peers[g % peers.length]], used = new Set([c.id, ...foe.map(x => x.id)]);
      const size = 3 + Math.floor(R() * 4); // three to six allies: a floor of levels 4 to 7
      const kin = SHOP.filter(x => traitsOf(x).some(t => traitsOf(c).includes(t)));
      const allies = mode === 'kin' ? draw(R, kin, Math.ceil(size * .6), used) : []; allies.push(...draw(R, SHOP, size - allies.length, used));
      const rest = allies.map(x => ({cid: x.id, star: Math.max(1, star - (R() < .5 ? 1 : 0))}));
      const a = [{cid: c.id, star}, ...rest], b = [...foe.map(x => ({cid: x.id, star})), ...rest.map(u => ({...u}))], s = 1 + Math.floor(R() * 2e9);
      const one = fight(a, b, s), two = fight(b, a, s + 1), got = one.win + 1 - two.win;
      w += got; k += 2; time += one.t + two.t; n += 2;
      for (const x of foe) { const v = versus[x.id] ||= [0, 0]; v[0] += got; v[1] += 2; }
    }
    cells[mode + star] = w / k;
  }
  const mean = f => { const v = Object.entries(cells).filter(([k]) => f(k)).map(e => e[1]); return v.reduce((s, x) => s + x, 0) / v.length; };
  return {id: c.id, cost: c.cost, all: mean(() => true), mixed: mean(k => k.startsWith('mixed')), kin: mean(k => k.startsWith('kin')),
    stars: Object.fromEntries(STARS.map(s => [s, mean(k => k.endsWith(s))])), versus: Object.fromEntries(Object.entries(versus).map(([k, v]) => [k, v[0] / v[1]])), secs: time / n, fights: n};
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const pct = x => (x * 100).toFixed(0).padStart(3) + '%';
  const list = [...SHOP, ...DRAGONS].filter(c => !IDS || IDS.includes(c.id)).sort((a, b) => a.cost - b.cost), JOBS = +arg('jobs', 1), rows = [];
  if (process.argv.includes('--raw')) { console.log(JSON.stringify(list.map(c => measure(c)))); process.exit(); } // one job's share
  if (JOBS < 2) rows.push(...list.map(c => measure(c)));
  else {
    const todo = list.map((c, i) => [c.id, i]), pass = ['region', 'tune', 'fights', 'seed', 'stars'].flatMap(k => arg(k, '') ? ['--' + k, arg(k)] : []);
    await Promise.all(Array.from({length: JOBS}, async () => { for (let t; (t = todo.shift());) {
      const {stdout} = await promisify(execFile)(process.execPath, [process.argv[1], '--raw', '--ids', t[0], ...pass], {maxBuffer: 1e7}); rows[t[1]] = JSON.parse(stdout)[0];
    } }));
  }
  console.log('| creature | cost | overall | mixed | kin | ' + STARS.map(s => s + ' star').join(' | ') + ' | against each peer |\n|---|---|---|---|---|' + STARS.map(() => '---|').join('') + '---|');
  for (const r of rows) console.log(`| ${byId[r.id].name} (${r.id}) | ${r.cost} | ${pct(r.all)} | ${pct(r.mixed)} | ${pct(r.kin)} | ${STARS.map(s => pct(r.stars[s])).join(' | ')} | ${Object.entries(r.versus).map(([k, v]) => k + pct(v)).join(', ')} |`);
  console.log(`\n${rows[0]?.fights} fights each; the margin of error is about ${(100 / Math.sqrt(rows[0]?.fights || 1)).toFixed(1)} points.`);
  if (arg('json', '')) fs.writeFileSync(arg('json'), JSON.stringify(rows, null, 1));
}
