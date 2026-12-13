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

import {scoutBody,comparisonReport,openingOf} from '../bestiary/modes/js/agora/scout.js';
import {fightRows} from '../bestiary/js/fight-stats.js';
for(const player of g.players){
  const army=R.armyOf(g,player);
  const html=scoutBody(army,[],player.bot);
  assert.equal(html.split('class="occupied"').length-1,army.length);
  assert.doesNotMatch(html,/undefined|NaN/);
}
assert.equal(R.snapshot(g),save);
const match=R.startFight(g), opening=openingOf(match.B);
const firstFrame=JSON.stringify(opening);
R.finishFight(g);
assert.equal(JSON.stringify(opening),firstFrame);
const sheetReport=comparisonReport({opening,team:fightRows(match.B),rival:fightRows(match.B,'B')});
assert.match(sheetReport,/Opening formations/);
assert.equal(sheetReport.split('class="occupied"').length-1,opening.length);
assert.doesNotMatch(sheetReport,/undefined|NaN/);
assert.equal(comparisonReport({team:[]}), '');
console.log('Scouting and fight comparison passed.');

import {comparison} from '../bestiary/js/compare.js';
import {RIGGED} from '../bestiary/js/roster.js';
const rigs=CREATURES.filter(d=>RIGGED.has(d.id));
for(const [i,a] of rigs.entries()){
  const b=rigs[(i+1)%rigs.length];
  for(let star=1;star<=3;star++){
    const html=comparison(a,b,star,4-star);
    assert.ok(html.includes(a.name)&&html.includes(b.name));
    assert.doesNotMatch(html,/undefined|NaN|\{p\}/);
  }
}
console.log('Gallery comparisons:',rigs.length*3,'star and creature combinations.');
