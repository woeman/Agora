// node tools/test-saga-match.mjs (Node 22+)
// Saga II's match: Marduk or Ishtar only, Saga's health, and never the Sundering's fall or its shrine.
// (The arenas' looks are checked by test-saga-film.mjs.)
import assert from 'node:assert/strict';
const L=await import('../bestiary/modes/js/agora/layers.js'),R=await import('../bestiary/modes/js/agora/rules.js');
const {depth,cuts}=await import('../bestiary/modes/js/agora/sundering-state.js');

for(const seed of [1,2,7]){
  const G=R.newGame({layers:['divine'],region:'mideast',quick:true,saga:true,sagaMap:2,seed});
  assert.deepEqual(G.pending[0].options,['marduk','ishtar']);assert.equal(G.startHp,L.SAGA_HP);assert.equal(depth(G),null);
  for(let i=0;i<80&&!G.over;i++){R.autoTurn(G);if(R.startFight(G))R.finishFight(G);assert.deepEqual(cuts(G,null),[])}
  assert(G.over,'the match ends');
  assert(['marduk','ishtar'].includes(R.you(G).blessing));
}
assert.equal(R.newGame({layers:['divine'],region:'mideast',seed:1}).pending[0].options.length,3,'other modes still offer three gods');
console.log('saga match ok');
