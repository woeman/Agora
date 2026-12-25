// node tools/test-coach.mjs [--games 12]
// Socrates the coach (bestiary/modes/js/agora/coach-brain.js): the match he promises to win is still won, every move he
// names is one the game accepts, thinking changes nothing in the match, and he has words for all of it.
// --games n also plays n quick matches from other deals and prints how many he wins (about ten seconds each).
import assert from 'node:assert/strict';
import * as R from '../bestiary/modes/js/agora/rules.js';
import {planNow, perform, newMemo} from '../bestiary/modes/js/agora/coach-brain.js';
import {words, verdict} from '../bestiary/modes/js/agora/coach-words.js';
import {matchOptions, COACH_MATCH} from '../bestiary/modes/js/shallows-setup.js';

const look = G => JSON.stringify({G, r: G.R.state()});
function play(query, seed, check, extra) {
  const G = R.newGame({...matchOptions(query), ...extra, seed}), memo = newMemo(), told = {}; let moves = 0;
  while (!G.over) {
    assert.ok(moves++ < 1500, 'the match never ends');
    const before = check && look(G), m = planNow(G, memo);
    assert.ok(m, `no advice in round ${R.label(G)}`);
    if (check) {
      assert.equal(look(G), before, `thinking changed the match (${m.key})`);
      const w = words(m, G, told); for (const k of ['head', 'quip', 'why', 'waffle']) assert.ok(w[k] && !/undefined|NaN|null|\[object/.test(w[k]), `${m.key}: ${k} reads "${w[k]}"`);
    }
    if (m.do === 'fight') { if (R.startFight(G)) R.finishFight(G); }
    else assert.ok(perform(G, memo, m), `the game refused ${JSON.stringify(m)} in round ${R.label(G)}`);
  }
  return {G, moves};
}

const seed = +new URLSearchParams(COACH_MATCH).get('seed'), {G, moves} = play(COACH_MATCH, seed, true);
assert.ok(G.over.won, `Socrates lost the match he promises to win (place ${G.over.place}). Pick another seed for COACH_MATCH in shallows-setup.js`);
// the layers bring their own picks: gods, relics, laws, land. A few rounds of everything, whoever wins.
play('layers=divine,mythic,political,terrestrial,mercantile,monumental,caravans&rivals=3', 31, true);
play('layers=scholarly,walls&rivals=3', 9, true); play('layers=scholarly,oasis&rivals=3', 10, true); play('layers=scholarly,tomb&rivals=3', 11, true); // walls to lay, water to share
play('layers=scholarly,mats&rivals=3', 8, true); // the silent trade, offer by offer
for (const seed of [12, 13]) play('', seed, true, {layers: ['scholarly', 'fields'], region: 'africa', saga: true, sagaMap: 12}); // the Horizon: all of it, and a front row that moves
for (const p of [.95, .8, .55, .3, .1]) for (const r of ['won', 'lost', 'draw']) assert.ok(verdict(p, r));
console.log(`Socrates wins his own match in ${G.round} rounds and ${moves} moves, ${R.you(G).hp} health left`);

const at = process.argv.indexOf('--games'), n = at < 0 ? 0 : +process.argv[at + 1];
let won = 0; for (let g = 0; g < n; g++) won += play('', 4000 + g * 37).G.over.won;
if (n) console.log(`other quick matches: ${won} of ${n} won`);
