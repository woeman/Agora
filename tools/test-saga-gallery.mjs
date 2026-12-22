// node tools/test-saga-gallery.mjs (Node 22+)
// Saga II's gallery: seats clear of the court and inside the building, a phone-sized budget, and the crowd's reaction.
import {registerHooks} from 'node:module';
import {statSync} from 'node:fs';
import assert from 'node:assert/strict';
registerHooks({resolve(name,context,next){
  if(name==='three')return {url:new URL('../bestiary/js/vendor/three.module.min.js',import.meta.url).href,shortCircuit:true};
  return next(name,context);
}});
const T=await import('three');
const {createGallery,seats,TIERS}=await import('../bestiary/js/saga/gallery.js');
const L=await import('../bestiary/modes/js/agora/layers.js'),R=await import('../bestiary/modes/js/agora/rules.js');
const {depth,cuts}=await import('../bestiary/modes/js/agora/sundering-state.js');

// everyone sits above the fight and outside the 7x8 floor
const all=seats();
assert(all.length>110&&all.length<190,`crowd of ${all.length}`);
assert.deepEqual(all,seats(),'the seating is the same every match');
for(const p of all){assert(p.y>=3.3);assert(Math.abs(p.x)>5.5||p.z<-9);assert(p.row<TIERS)}

const tint=(p,n,out)=>out.setRGB(1,1,1);
for(const lite of [false,true]){
  const g=createGallery({lite,tint});
  let triangles=0,draws=0;
  g.root.traverse(o=>{if(!o.isMesh)return;draws++;const G=o.geometry,n=(G.index||G.attributes.position).count/3*(o.isInstancedMesh?o.count:1);triangles+=n;
    for(const a of Object.values(G.attributes))assert(a.array.every(Number.isFinite),o.name)});
  assert(draws<=6,`${draws} draws`);assert(triangles<(lite?90000:140000),`${triangles} triangles`);
  console.log(`${lite?'phone':'desktop'}: ${g.people.length} spectators, ${draws} draws, ${Math.round(triangles)} triangles`);
  // at rest nobody stirs; a knockout brings most to their feet; then they all sit again
  const up=()=>g.people.filter(p=>p.up>.5).length;
  let t=10;g.tick(t);assert.equal(up(),0);
  g.react({x:-3,z:2});let most=0,first=null;
  for(let i=0;i<30;i++){g.tick(t+=.05);most=Math.max(most,up());first??=g.people.find(p=>p.up>.3)}
  assert(most>g.people.length*.55,`${most} stood`);
  assert(first.x<0&&first.z>-6,'the nearest seats rise first');
  g.react({x:3,z:0});for(let i=0;i<200;i++)g.tick(t+=.05);
  assert.equal(g.people.filter(p=>p.up>0).length,0,'everyone sits down again');
  g.ovation('A');for(let i=0;i<34;i++)g.tick(t+=.05);assert(up()>g.people.length*.8);
  g.dispose();
}

// the match: Marduk or Ishtar only, Saga's health, and never the Sundering's fall or its shrine
for(const seed of [1,2,7]){
  const G=R.newGame({layers:['divine'],region:'mideast',quick:true,saga:true,sagaMap:2,seed});
  assert.deepEqual(G.pending[0].options,['marduk','ishtar']);assert.equal(G.startHp,L.SAGA_HP);assert.equal(depth(G),null);
  for(let i=0;i<80&&!G.over;i++){R.autoTurn(G);if(R.startFight(G))R.finishFight(G);assert.deepEqual(cuts(G,null),[])}
  assert(G.over,'the match ends');
  assert(['marduk','ishtar'].includes(R.you(G).blessing));
}
assert.equal(R.newGame({layers:['divine'],region:'mideast',seed:1}).pending[0].options.length,3,'other modes still offer three gods');
assert(statSync(new URL('../bestiary/models/saga/drowned-shrine.glb',import.meta.url)).size<5.5e6);
console.log('saga gallery ok');
