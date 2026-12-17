// node tools/check-sundering.mjs
import assert from 'node:assert/strict';
import * as R from '../bestiary/modes/js/agora/rules.js';
import {depth, cuts} from '../bestiary/modes/js/agora/sundering-state.js';

const match = (seed, sundering) => R.newGame({
  seed, sundering, region: 'mideast', layers: ['scholarly'], prototypeGame: true, quick: true
});

function play(seed, enabled) {
  const game = match(seed, enabled), seen = [];
  assert.equal(depth(game), enabled ? 'gate' : null);
  for (let i = 0; i < 80 && !game.over; i++) {
    R.autoTurn(game);
    if (!R.startFight(game)) continue; // carousel
    const before = depth(game);
    R.finishFight(game);
    const events = cuts(game, before);
    assert.equal(events.includes('grasp'), enabled && !!game.over);
    seen.push(...events);
  }
  assert.ok(game.over);
  assert.deepEqual(seen, enabled ? ['fall', 'grasp'] : []);
  return [game.history, game.over, game.R.state()];
}

// Identical combat, placement and random stream in ordinary Quick Play.
for (const seed of [1, 2, 19]) assert.deepEqual(play(seed, true), play(seed, false));

// Simulate an elimination on the *other* pairing, with or without an
// elimination on the player's board. Only change HP after pairings lock.
for (const simultaneous of [false, true]) {
  const game = match(1, true);
  for (let i = 0; i < 3; i++) {
    R.autoTurn(game);
    R.startFight(game);
    R.finishFight(game);
    assert.deepEqual(cuts(game, 'gate'), []);
  }
  R.autoTurn(game);
  const fight = R.startFight(game);
  assert.equal(fight.kind, 'pvp');
  for (const p of R.rivals(game)) if (simultaneous || p.id !== fight.opp) p.hp = 1;
  if (simultaneous) Object.assign(fight.B, {over: true, winner: 'A'});
  assert.equal(depth(game), 'gate');
  R.finishFight(game);
  assert.ok(game.players.some(p => p.bot && p.id !== fight.opp && p.out));
  assert.equal(!!game.players[fight.opp].out, simultaneous);
  assert.deepEqual(cuts(game, 'gate'), ['fall']);
  assert.equal(depth(game), 'shrine');
  const restored = R.restore(R.snapshot(game));
  assert.equal(depth(restored), 'shrine');
  assert.deepEqual(cuts(restored, 'shrine'), []);
}

// The player's first elimination can also be the match's last round.
const last = match(2, true);
R.autoTurn(last);
const finalFight = R.startFight(last);
R.you(last).hp = 1;
Object.assign(finalFight.B, {over: true, winner: 'B'});
R.finishFight(last);
assert.ok(last.over && !last.over.won);
assert.deepEqual(cuts(last, 'gate'), ['fall', 'grasp']);
console.log('Sundering OK: match parity, remote and simultaneous eliminations, resume, finale.');
