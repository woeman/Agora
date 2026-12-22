// node tools/test-item-uses.mjs
// Items (Will, Dec 22): tapping a part says who should take it, and doing what it says gives exactly that.
import assert from 'node:assert/strict';
import * as R from '../bestiary/modes/js/agora/rules.js';
import {usesFor,bestForge,applyUse,buildFor,effect} from '../bestiary/modes/js/agora/equipment.js';
import {COMP_IDS,ITEMS,isComp} from '../bestiary/js/items.js';
import {byId} from '../bestiary/js/data.js';

const game=(tray,...list)=>{
  const G=R.newGame({layers:['scholarly','water'],region:'mideast',quick:true,saga:true,sundering:true,seed:5}),p=R.you(G);
  p.board=list.map(([cid,...items],i)=>({uid:900+i,cid,star:1,items,c:i,r:5}));p.bench=[];p.tray=tray;
  return {G,p};
};
{ // a champion holding a part must forge with it
  const {G,p}=game(['tear'],['pazuzu','rod']),[o]=usesFor(p,0);
  assert.equal(o.kind,'forge');assert.equal(o.id,'rod+tear');assert(o.held);
  assert(applyUse(G,0,o));assert.deepEqual(p.board[0].items,['rod+tear']);assert.deepEqual(p.tray,[]);
}
{ // two parts in the tray forge together, and only those two are spent
  const {G,p}=game(['glove','girdle','bow','mail'],['karkadann']),o=bestForge(p);
  assert.equal(o.id,'girdle+mail');assert.equal(o.fit,2);
  assert(applyUse(G,o.index,o));assert.deepEqual(p.board[0].items,['girdle+mail']);assert.deepEqual(p.tray.sort(),['bow','glove']);
}
{ // a lone part: hold it for the best item it can become
  const {G,p}=game(['tear'],['lamassu']),[o]=usesFor(p,0);
  assert.equal(o.kind,'hold');assert(o.id.split('+').includes('tear')&&o.id.split('+').includes(o.other));
  assert.equal(bestForge(p),null);assert(applyUse(G,0,o));assert.deepEqual(p.board[0].items,['tear']);
}
{ // no room, nobody home, and a finished item
  assert.deepEqual(usesFor(game(['tear'],['lamassu','bow+bow','bow+bow','bow+bow']).p,0),[]);
  assert.deepEqual(usesFor(game(['tear']).p,0),[]);
  assert.equal(usesFor(game(['bow+bow'],['lamassu']).p,0)[0].kind,'give');
}
// every part on every champion: the suggestion is always possible and gives what it promised
for(const cid of R.regionPool('mideast').map(c=>c.id)){
  assert(buildFor(byId[cid]).every(id=>ITEMS[id]),cid);
  for(const a of COMP_IDS)for(const b of COMP_IDS)for(const held of [[],['bow'],['bow+bow','sword']]){
    const {G,p}=game([a,b],[cid,...held]),[o]=usesFor(p,0);
    assert(applyUse(G,0,o),cid+' '+a+' '+b);
    assert(p.board[0].items.includes(o.kind==='hold'?a:o.id));
  }
}
for(const id of [...COMP_IDS,...Object.keys(ITEMS)])assert(!/power/i.test(effect(id)),id+': '+effect(id));
assert.equal(isComp('tear'),true);
console.log('item uses ok');
