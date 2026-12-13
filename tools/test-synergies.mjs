import assert from 'node:assert/strict';
import {TRAITS,CREATURES} from '../bestiary/js/data.js';
import {bonds, bondDetail, bondButton, emblem} from '../bestiary/js/synergies.js';
const paths = new Set();
for(const k of Object.keys(TRAITS)){
  const mark=emblem(k);
  assert.doesNotMatch(mark,/undefined/);
  paths.add(mark.match(/path d="([^"]+)"/)[1]);
  const full=bondDetail(k,[],[],[],CREATURES);
  assert.ok(full.includes(TRAITS[k].name));
  for(const s of TRAITS[k].txt)assert.ok(full.includes(s));
}
assert.equal(paths.size,30);
const board=[{cid:'tiamat'},{cid:'girtablilu'},{cid:'girtablilu'}];
const entries=bonds(board);
assert.equal(entries.find(b=>b.k==='mesopotamia').n,4);
assert.match(bondButton(entries.find(b=>b.k==='mesopotamia')),/Active · 4/);
const sheet=bondDetail('mesopotamia',board,[{cid:'lamassu'}],[null,'girtablilu','humbaba'],CREATURES);
assert.equal(sheet.split('Girtablilu').length,2);
assert.match(sheet,/On the bench<\/b> Lamassu/);
assert.match(sheet,/In the shop<\/b> Humbaba/);
assert.match(sheet,/Tiamat ×3/);
assert.equal((sheet.match(/aria-current/g)||[]).length,1);
console.log('Thirty distinct emblems, tiers, duplicates, dragons and recruiting sources passed.');
