// node tools/test-saga-economy.mjs: money and votes do what the screen says (playtest, Dec 25)
import assert from 'node:assert/strict';
const L=await import('../bestiary/modes/js/agora/layers.js'),R=await import('../bestiary/modes/js/agora/rules.js');
const {byId}=await import('../bestiary/js/data.js');
const court=(carry)=>{const G=R.newGame({layers:['political'],region:'mideast',quick:true,saga:true,sagaMap:4,seed:7,carry});while(G.pending.length)R.answer(G,G.pending[0].kind==='senate'?{law:null}:G.pending[0].options[0]);return G};

// a law that lowers a price never makes buying and selling pay
for(const law of [{id:'patron',who:byId.marid.realm},{id:'scales'}]){
  const G=court(),me=R.you(G);G.law={...law,stages:1};
  for(const cid of ['marid',me.shop.find(Boolean),'simurgh']){me.gold=20;me.shop[0]=cid;const was=me.gold;assert(R.buy(G,0));const u=me.bench.at(-1);R.sell(G,u.uid);assert(me.gold<=was,`${law.id}: ${cid} sells for no more than it costs`)}
}
// a statesman's move comes back with the next stage, and a new statesman brings an unused one
{const G=court(),me=R.you(G);const at=label=>{for(let i=1;i<40;i++)if(R.roundAt(G,i).label===label)return i};
 G.round=at('2-4');me.smUsed=G.round;assert(!R.moveReady(G));G.round=at('3-1');assert(R.moveReady(G));
 me.smUsed=G.round;G.pending=[{kind:'statesman',options:['augustus',me.statesman]}];const old=me.statesman;
 R.answer(G,old);assert.equal(me.statesman,old);assert(!R.moveReady(G),'keeping yours keeps its used move');
 G.pending=[{kind:'statesman',options:['augustus',old]}];R.answer(G,'augustus');assert(R.moveReady(G),'a new statesman has not moved yet')}
// votes and bricks never spend the gold held for a champion's upkeep
{const G=court({cid:'peri',star:2,scars:1,by:'ibnsina',now:true}),me=R.you(G);assert(R.upkeepOf(G)>0,'the champion is in');
 me.gold=6;G.senate={laws:[{id:'dole'}],prefs:[],bribe:null,stage:2};G.pending=[{kind:'senate',options:[]}];R.answer(G,{law:0,buy:3});
 assert(me.gold>=R.upkeepOf(G),'upkeep is still there after voting')}
// a round without a fight pays no win
{const G=court();let days=0;for(let i=0;i<40&&!G.over;i++){R.autoTurn(G);const calm=R.roundAt(G).kind==='carousel';if(R.startFight(G))R.finishFight(G);
  if(calm&&G.lastIncome){days++;assert(!G.lastIncome.some(([k])=>k==='Win'),'no win paid on a day without a fight')}}assert(days>0)}
console.log('saga economy ok');
