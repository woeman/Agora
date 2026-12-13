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

import * as R from '../bestiary/modes/js/agora/rules.js';
import {destinations,tierChanges,moveOptions} from '../bestiary/modes/js/agora/formation.js';
const g=R.newGame({region:'mideast',seed:145,quick:true,layers:[]}), p=R.you(g);
p.lvl=5;
p.board=['tiamat','girtablilu','lamassu','ifrit'].map((cid,c)=>({cid,c,r:4,items:[],uid:g.uid++,star:1}));
p.bench=['zahhak','ifrit','marid','anzu'].map(cid=>({cid,items:[],uid:g.uid++,star:1}));
const save=R.snapshot(g);
let swaps=0,blocked=0;
for(const u of p.bench){
  assert.doesNotMatch(moveOptions(g,u.uid),/undefined|NaN/);
  for(const option of destinations(g,u.uid)){
    const copy=R.restore(save), allowed=R.place(copy,u.uid,option.c,option.r);
    assert.equal(allowed,!option.reason);
    if(!allowed){blocked++;continue}
    assert.deepEqual(option.changes,tierChanges(p.board,R.you(copy).board));
    swaps++;
  }
}
assert.ok(swaps && blocked);
assert.equal(R.snapshot(g),save);
console.log('Placement previews:',swaps,'legal and',blocked,'blocked.');
