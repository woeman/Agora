// The philosophers' account of a fight (bestiary/modes/js/agora/counsel-ledger.js): it must count real things, change nothing,
// and have a full-length painting and a headline for every philosopher who can be offered.
import {existsSync} from 'node:fs';
import * as R from '../bestiary/modes/js/agora/rules.js';
import * as L from '../bestiary/modes/js/agora/layers.js';
import {ledger, verdict} from '../bestiary/modes/js/agora/counsel-ledger.js';
let bad = 0; const ok = (x, what) => { if (!x) { bad++; console.error('FAIL ' + what); } };
const run = B => { const out = []; for (let n = 0; !B.over && n < 2000; n++) { B.step(.05); out.push(JSON.stringify(B.events.splice(0))); } return out.join() + B.winner; };

for (const c of L.COUNSEL) {
  ok(existsSync(new URL(`../art/counsel/${c.id}.webp`, import.meta.url)), `${c.name} has a full-length painting`);
  ok(c.gift?.length === 2 && c.greater?.length === 2, `${c.name} has a headline for both boons`);
}
const worked = new Map(), paidLater = new Set(['smith', 'keynes', 'epicurus']);
for (const region of ['mideast', 'africa']) for (const seed of [3, 8]) for (const c of L.COUNSEL) {
  const G = R.newGame({layers: ['scholarly'], region, seed});
  for (let n = 0; !G.over && n < 14; n++) {
    R.autoTurn(G); R.you(G).hp = 60; R.you(G).counsel = [c.id];
    const F = R.startFight(G); if (!F) continue;
    if (n > 3) {
      // the same fight with the counting taken off runs blow for blow the same
      const me = R.you(G), before = JSON.stringify({...G, fight: null});
      const opp = F.opp != null ? G.players[F.opp] : null;
      if (opp) {
        const specs = R.specsOf ? R.specsOf(me.board) : null;
        if (specs) { const make = () => R.makeBattle(G, me, specs, opp, R.armyOf(G, opp), 99), a = make(), b = make(); for (const u of b.units) delete u.gift; ok(run(a) === run(b), `${c.name}: counting changes nothing`); }
      }
      run(F.B);
      const said = verdict(F, [c.name]), [row] = ledger(F.B, 'A', [c.id]);
      ok(typeof said === 'string' && said.length > 10, `${c.name}: a verdict`);
      ok(JSON.stringify({...G, fight: null}) === before, `${c.name}: the fight without them leaves the match alone`);
      ok(!!row === !paidLater.has(c.id), `${c.name}: a line in the account`);
      if (row) { ok(Number.isFinite(row.n) && row.n >= 0 && !/NaN|undefined/.test(row.what + row.more), `${c.name}: ${JSON.stringify(row)}`); worked.set(c.id, Math.max(worked.get(c.id) || 0, row.n)); }
      if (c.id === 'descartes' && row) ok(row.n <= 2, 'Descartes raises two at most');
    }
    R.finishFight(G);
  }
}
for (const [id, n] of worked) ok(n > 0, `${id} did something in some fight`);
console.log([...worked].map(([id, n]) => id + ' ' + n).join(', '));
if (bad) process.exit(1); console.log('counsel ledger ok');
