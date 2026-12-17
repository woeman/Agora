#!/usr/bin/env node
// =====================================================================
// AGORA -> Unity: reference fights for the C# port.
//
//   node unity/tools/parity-fights.mjs [count]    writes unity/CoreTests/parity-fights.json
//
// Runs seeded formation fights in the web game's own sim (bestiary/js/sim.js) with random armies, items and stars,
// and records each outcome: winner, length, and every unit's final health. unity/CoreTests replays the same fights
// in Agora.Core and must match them exactly, so a rule change in either game shows up as a failed test.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const load = p => import(pathToFileURL(path.join(ROOT, p)).href);
const {CREATURES, PHILOS} = await load('bestiary/js/data.js');
const {createBattle, rng, COLS, HALF} = await load('bestiary/js/sim.js');
const {COMP_IDS, itemKey} = await load('bestiary/js/items.js');

const COUNT = +process.argv[2] || 400;
const R = rng(20261217);
const pick = list => list[Math.floor(R() * list.length)];
const roster = [...CREATURES, ...PHILOS.slice(0, 3)];

function army(side) {
  const n = 1 + Math.floor(R() * 8), cells = new Set(), out = [];
  let dragon = false;
  for (let i = 0; i < n; i++) {
    let d = pick(roster);
    if (d.dragon && dragon) d = pick(roster.filter(x => !x.dragon));
    dragon ||= !!d.dragon;
    let c, r; do { c = Math.floor(R() * COLS); r = (side === 'A' ? HALF : 0) + Math.floor(R() * HALF); } while (cells.has(c + ',' + r));
    cells.add(c + ',' + r);
    const items = [];
    for (let k = Math.floor(R() * 4); k > 0; k--) items.push(R() < .5 ? pick(COMP_IDS) : itemKey(pick(COMP_IDS), pick(COMP_IDS)));
    out.push({cid: d.id, star: 1 + Math.floor(R() * R() * 3), c, r, items});
  }
  return out;
}

const fights = [];
for (let i = 0; i < COUNT; i++) {
  const A = army('A'), B = army('B'), seed = Math.floor(R() * 2 ** 31);
  const b = createBattle(A, B, seed, {formation: true});
  const firstUid = b.units[0].uid;
  while (!b.over) b.step(.05);
  fights.push({seed, firstUid, a: A, b: B, winner: b.winner, t: +b.t.toFixed(6), units: b.units.map(u => ({cid: u.cid, alive: u.alive, hp: u.hp, clone: !!u.clone}))});
}
const out = path.join(ROOT, 'unity/CoreTests/parity-fights.json');
fs.mkdirSync(path.dirname(out), {recursive: true});
fs.writeFileSync(out, JSON.stringify({about: 'Reference formation fights from bestiary/js/sim.js; see unity/tools/parity-fights.mjs', dt: .05, fights}) + '\n');
const w = fights.reduce((m, f) => (m[f.winner] = (m[f.winner] || 0) + 1, m), {});
console.log(`wrote ${fights.length} fights to ${path.relative(ROOT, out)}:`, w);
