// Run with node tools/test-sun-gate.mjs on Node 24. Exercise the production
// loader, Board, animation mixers, model fitting, and battle clock without a GPU.
// The timings cover JavaScript and world matrices, not rasterization or image decode.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const base=new URL('../bestiary/',import.meta.url);
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  if(file)return {url:new URL('js/vendor/'+file,base).href,shortCircuit:true};
  return next(name,context);
}});
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {Board}=await import('../bestiary/js/board.js');
const {createBattle}=await import('../bestiary/js/sim.js');

globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>({width:1,height:1,blob});
const loader=new GLTFLoader(),V=T.Vector3;
function fakeEl(){return {getContext:()=>new Proxy({},{get:()=>()=>({addColorStop(){}})}),classList:{toggle(){}},appendChild(){},remove(){},querySelector(){return {style:{}}},style:{}}}
globalThis.document={createElement:fakeEl};
globalThis.matchMedia=()=>({matches:false});
let seed0=73913; Math.random=()=>((seed0=seed0*16807%2147483647)/2147483647);
let loads=[],pending=[],failures=new Set(),digits=[];
function newBoard(){
 const b=Object.create(Board.prototype);
 Object.assign(b,{models:{},fx:[],figs:new Map(),tiles:[],ov:fakeEl(),C:new T.PerspectiveCamera(),S:new T.Scene(),base:'',R:{domElement:{height:700},render(s){s.updateMatrixWorld(true)}},clock:{elapsedTime:0,delta:1/60,getDelta(){this.elapsedTime+=this.delta;return this.delta}},cv:{getBoundingClientRect:()=>({width:1280,height:720})},num(f,t){digits.push([t,this.clock.elapsedTime])},glyphs:()=>({A:new T.MeshBasicMaterial(),B:new T.MeshBasicMaterial(),top:new T.MeshBasicMaterial()}),loader:{load(url,next,_,err){
   const key=url.split('/').pop();
   loads.push(key);
   if(failures.has(key)){pending.push(Promise.resolve().then(err));return;}
   const b=readFileSync(new URL(url,base));
   pending.push(loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'').then(next));
 }}});
 b.C.position.set(0,9,7); b.C.lookAt(0,0,0); b.C.updateMatrixWorld();
 return b;
}
async function finish(){while(pending.length)await Promise.all(pending.splice(0));}
function specs(units){return units.map(u=>({key:'b'+u.uid,cid:u.cid,star:u.star,side:u.side,unit:u,r:u.r,c:u.c,zone:'board'}))}
function unit(cid,star,r,c){return {cid,star,r,c,items:[]}}
function match(star,enemy='humbaba',diag=false,short=false){
 const battle=createBattle([unit('girtablilu',star,4,3)],[unit(enemy,2,short?4:3,short||diag?4:3)],51);
 const [u,t]=battle.units;u.target=t;t.target=u;
 return battle;
}
const b=newBoard();
async function performanceTest(){
 const seed=47327;
 const aa=[unit('girtablilu',1,4,0),unit('girtablilu',2,4,2),unit('girtablilu',3,4,4),unit('humbaba',2,4,6),unit('pazuzu',2,5,3),unit('lamassu',1,5,1),unit('ghoul',2,5,5)];
 const bb=aa.map(s=>({...s,c:6-s.c,r:7-s.r}));
 const battle=createBattle(aa,bb,seed);
 b.sync(specs(battle.units),battle);await finish();

 const t0=performance.now(),times=[];let count=0,casts=0,strokes=0;
 for(let i=0;i<1200;i++){
   if(i%3===0&&!battle.over){
    battle.step(.05);
    const list=battle.events.splice(0);
    count+=list.length;
    b.events(list);
   }
   const t=performance.now();b.frame();times.push(performance.now()-t);
   for(const x of b.fx){
    if(x.m?.name==='Sun Gate'&&!x.recorded){x.recorded=true;casts++}
    if(x.m?.name==='Pincer'&&!x.recorded){x.recorded=true;strokes++}
   }
 }
 const elapsed=performance.now()-t0;
 console.log('14 units',count,'events',strokes,'swings',casts,'casts',elapsed.toFixed(2),'ms',times.sort((a,b)=>a-b)[600].toFixed(3),'median',times[1140].toFixed(3),'p95');
 assert(casts>0&&strokes>0);
 const end=battle.units.map(u=>[u.hp,u.mana,!!u.alive,u.shield,u.casts||0]);
 const control=createBattle(aa,bb,seed);
 for(let i=0;i<400&&!control.over;i++)control.step(.05);
 assert.deepEqual(end,control.units.map(u=>[u.hp,u.mana,!!u.alive,u.shield,u.casts||0]));
 b.sync([],false);
 assert.equal(b.fx.length,0);
}
const metrics=[];
for(let enemy of ['humbaba','lamassu','ghoul','pazuzu']){
 for(let star of [1,2,3])for(let position of [0,1,2]){
  for(const [i,clip] of ['attack','attack2','attack3','attack4','cast'].entries()){
   const battle=match(star,enemy,position===1,position===2),[u,t]=battle.units;
   b.sync(specs(battle.units),battle);await finish();
   const f=b.byUid(u.uid),e=b.byUid(t.uid),hit=[9,12,11,14,18][i];
   assert(f.gateTips&&f.gateTips.gateJaw1&&f.gateTips.gateTip&&f.gateTips.gateJaw0);
   f.takes=[clip];digits=[];
   const evt=i===4?[{t:'cast',u:u.uid},{t:'shield',u:u.uid}]:[{t:'atk',a:u.uid,b:t.uid},{t:'dmg',u:t.uid,n:10,how:'atk'}];
   b.events(evt);
   for(let j=0;j<hit*2;j++)b.frame();
   const at=b.fx.find(x=>x.m?.name===(i===4?'Sun Gate':'Pincer'));
   assert(at?.m.visible);
   const names=[['gateJaw0'],['gateJaw1'],['gateJaw0','gateJaw1'],['gateJaw1'],['gateTip']][i];
   const actual=new V();
   for(const name of names)actual.add(f.gateTips[name].getWorldPosition(new V()));
   actual.divideScalar(names.length);
   const diff=actual.clone().sub(e.g.position);
   const dir=f.g.position.clone().sub(e.g.position).normalize();
   const offAxis=Math.abs(diff.x*dir.z-diff.z*dir.x);
   const radius=diff.dot(dir);
   let nearest=100;
   e.g.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    const v=new V();
    for(let j=0;j<m.geometry.attributes.position.count;j+=4){
     m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld);
     nearest=Math.min(nearest,v.distanceTo(actual));
    }
   });
   metrics.push({star,enemy,clip,position,offAxis,radius,nearest,y:actual.y});
   assert(at.m.children.some(o=>o.isGroup&&o.visible&&o.position.distanceTo(actual)<.0001));
   for(let j=0;j<3;j++)b.frame();
   if(i!==4)assert.equal(digits.filter(x=>x[0]==='-10').length,1);else assert(!digits.some(x=>x[0]?.toString().startsWith('-')));
  }
 }
}
console.log('loads',loads,'cases',metrics.length);
assert.equal(loads.length,7);
assert.deepEqual(loads.filter(k=>k.startsWith('girtablilu')).sort(), ['girtablilu-2.glb','girtablilu-3.glb','girtablilu.glb']);
assert.equal(metrics.length,180);
for (const m of metrics) {
 // The contact point is the midpoint for a clamp. Account for gaps between
 // limbs, idle motion, and a sparse surface sample, measured in board cells.
 assert(m.nearest < .16 && Math.abs(m.offAxis) < .14, JSON.stringify(m));
}
for(const c of ['humbaba','lamassu','ghoul','pazuzu']){
 let a=metrics.filter(e=>e.enemy===c);
 for(const k of ['nearest']){
   const arr=a.map(e=>e[k]).sort((a,b)=>a-b);
   console.log(c,'surface distance in cells (min, median, p95, max)',...[0,22,42,44].map(i=>+arr[i].toFixed(3)));
 }
}
await performanceTest();
async function edgeCases(){
 const test=newBoard();
 const battle=match(2),[a,t]=battle.units;
 failures.add('girtablilu-2.glb');
 test.sync(specs(battle.units),battle);await finish();
 const baseRig=test.byUid(a.uid);
 assert.equal(baseRig.modelKey,'girtablilu');assert(baseRig.acts.cast);assert(baseRig.gateTips?.gateTip);
 assert.equal(baseRig.star,2);assert.equal(test.hasModel('girtablilu'),'ok');
 failures.clear();
 const next=match(1),[u,v]=next.units;
 test.sync(specs(next.units),next);
 const later=match(3),[u2,v2]=later.units;
 test.sync(specs(later.units),later);await finish();
 const f=test.byUid(u2.uid);
 assert(f.gateTips && f.modelKey.endsWith('3'));
 assert(!test.byUid(u.uid));
 const swing=()=>[{t:'atk',a:u2.uid,b:v2.uid},{t:'dmg',u:v2.uid,how:'atk',n:65}];
 const sun=()=>[{t:'cast',u:u2.uid,name:'Sun Gate'},{t:'shield',u:u2.uid}];
 const frame=(n)=>{for(let j=0;j<n;j++)test.frame()};
 for(const result of ['miss','dodge']){
  test.events([swing()[0],{t:result,u:result==='miss'?u2.uid:v2.uid}]);
  frame(18);assert(!test.fx.some(x=>x.m?.name==='Pincer'));frame(70);
 }
 for(const rate of [1,2,4]){
  test.playbackRate=rate;
  digits=[];
  test.events(sun());frame(1);test.events(swing());
  frame(Math.ceil(36/rate)-1);
  assert(f.active===f.acts.cast);
  assert(test.fx.some(x=>x.m?.name==='Sun Gate'));
  frame(Math.ceil(35/rate));assert.equal(digits.filter(x=>x[0]==='-65').length,1);
  frame(85);
  test.events(swing());frame(1);test.events(sun());
  frame(Math.ceil(34/rate));assert(f.active===f.acts.cast);
  frame(90);
 }
 test.still=true;
 test.events(sun());test.events(swing());frame(5);
 assert(!test.fx.some(x=>['Pincer','Sun Gate'].includes(x.m?.name)));
 test.still=false;test.events(sun());test.events(swing());frame(2);
 test.sync([],false);frame(100);
 assert.equal(test.fx.length,0);assert.equal(test.pendingFX.length,0);
 console.log('PASS fallback, stale loader, misses, dodge, close cast and attack at 1x/2x/4x, reduced motion, cleanup');
}
await edgeCases();

// Sample the fitted cast in model space, including halfway between its authored
// frames. A step to reach an opponent is added separately by the board.
for (const key of ['girtablilu','ranks/girtablilu-2','ranks/girtablilu-3']) {
  const {scene,clips}=b.models[key], mixer=new T.AnimationMixer(scene);
  const cast=clips.find(c=>c.name==='cast');
  const action=mixer.clipAction(cast).setLoop(T.LoopOnce);
  action.clampWhenFinished=true;
  action.play();
  const point=name=>scene.getObjectByName(name).getWorldPosition(new V());
  const six=Array.from({length:6},(_,i)=>'leg'+i+'_');
  const frames=[];
  for(let i=0;i<=90;i++){
    mixer.setTime(i/60);
    frames.push({head:point('head'),body:point('body'), feet:six.map(n=>point(n+'2')), knees:six.map(n=>point(n+'1'))});
  }
  const [rest]=frames, load=frames[24], hit=frames[36];
  const maxFoot=Math.max(...frames.flatMap(p=>p.feet.map((v,i)=>v.distanceTo(rest.feet[i]))));
  assert(maxFoot<.002, key+' feet drifted during the cast');
  assert(load.body.z < rest.body.z-.025 && hit.body.z > load.body.z+.05, key+' needs a weight shift');
  assert(load.head.z < rest.head.z-.12 && hit.head.z > load.head.z+.22, key+' needs a full wind-up');
  for (const [i,knee] of rest.knees.entries()) {
    assert(frames.some(f=>f.knees[i].distanceTo(knee)>.025), key+' leg '+i+' did not flex');
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(scene);
}
console.log('PASS three fitted casts, planted feet and six flexing legs at 60 Hz');
