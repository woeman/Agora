// node tools/test-halls.mjs — every region's creatures have their own hall in the Bestiary, and its painting and numbers agree.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {HALLS} from '../bestiary/js/halls.js';
import {REGIONS, homeOf} from '../bestiary/js/regions.js';

const podiums = readFileSync(new URL('../bestiary/js/podiums.js', import.meta.url), 'utf8');
for (const {id} of REGIONS) {
  assert(HALLS[id], id + ' has no hall');
  assert(id === 'europe' || new RegExp(`function ${id}\\(`).test(podiums), id + ' has no podium of its own');
}
assert.equal(new Set(Object.values(HALLS).map(h => h.art)).size, Object.keys(HALLS).length, 'two regions share a painting');
for (const [id, h] of Object.entries(HALLS)) {
  assert(existsSync(new URL('../bestiary/art/' + h.art, import.meta.url)), h.art + ' is missing');
  assert(h.shore > .5 && h.shore < .9, id + ' shore');
  assert(h.flames.length >= 4 && h.flames.length <= 20, id + ' flames: the shader takes 20');
  for (const [x, y, tall] of h.flames) assert(x > 0 && x < 1 && y > 0 && y < 1 && tall > 0 && tall < .06, id + ' flame outside the picture');
  if (h.bank) {
    assert(h.bank[0][0] === 0 && h.bank.at(-1)[0] === 1, id + ' bank must run from edge to edge');
    h.bank.forEach((p, i) => assert(p[1] >= h.shore && (!i || p[0] > h.bank[i - 1][0]), id + ' bank point ' + i));
  }
}
assert.equal(homeOf('lamassu'), 'mideast');
assert.equal(homeOf('nobody'), 'europe');
console.log('halls ok');
