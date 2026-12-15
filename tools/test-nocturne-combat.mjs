// node tools/test-nocturne-combat.mjs
// Exercise real rigs and the board clock. No WebGL or audio device required.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('../bestiary/',import.meta.url);
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  if(file)return {url:new URL('js/vendor/'+file,root).href,shortCircuit:true};
  return next(name,context);
}});
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>({width:1,height:1,blob});
function element(){
  return {getContext:()=>new Proxy({getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]||(()=>({addColorStop(){}}))}),classList:{toggle(){}},
    appendChild(){},remove(){},querySelector(){return {style:{}}},style:{}};
}
globalThis.document={createElement:element};
globalThis.matchMedia=()=>({matches:false});
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {Board}=await import('../bestiary/js/board.js');
const {createBattle}=await import('../bestiary/js/sim.js');
const {spells}=await import('../bestiary/js/nocturne-combat.js');
const {nocturneEffects}=await import('../bestiary/js/nocturne-effects.js');
const {RIGGED}=await import('../bestiary/js/roster.js');
const ids=[...RIGGED].filter(id=>!id.startsWith('ph-'));
assert.deepEqual(Object.keys(spells).sort(),ids.sort());
let seed=317;
Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
const loader=new GLTFLoader(),pending=[],numbers=[],contacts=[];
const board=Object.create(Board.prototype);
Object.assign(board,{
  arena:{nocturne:true,update(){}},models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
  C:new T.PerspectiveCamera(),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:1280,height:720})},
  R:{domElement:{height:720},render(s){s.updateMatrixWorld(true)}},
  clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},
  num(f,t){numbers.push(t)},onContact(e,critical){contacts.push([e.t,critical,e.u])},
  glyphs:()=>({A:new T.MeshBasicMaterial(),B:new T.MeshBasicMaterial(),top:new T.MeshBasicMaterial()}),
  loader:{load(url,ready){
    const bytes=readFileSync(new URL(url,root));
    pending.push(loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'').then(ready));
  }}
});
board.C.position.set(0,9,7);board.C.lookAt(0,0,0);
const spec=(cid,c,r)=>({cid,c,r,star:1,items:[]});
async function sync(battle){
  board.sync(battle.units.map(u=>({key:'b'+u.uid,cid:u.cid,star:u.star,side:u.side,zone:'board',unit:u,r:u.r,c:u.c})),battle);
  while(pending.length)await Promise.all(pending.splice(0));
}
function advance(n){for(let i=0;i<n;i++)board.frame()}
function valid(){
  let count=0;
  for(const m of board.battleLight.group.children){
    if(!m.visible||!m.isMesh)continue;
    const geo=m.geometry,end=geo.drawRange.count;
    assert(end<=geo.index.count&&end%6===0);
    const data=geo.attributes.position.data;
    assert(data.array.subarray(0,end/6*44).every(Number.isFinite),'nonfinite vertex');
    count+=end;
  }
  return count;
}
board.battleLight=nocturneEffects(board.S,false);
for(const cid of ids){
  const a=spec(cid,3,4);
  const battle=createBattle([a,spec('lamassu',2,4)],[spec('humbaba',3,3),spec('pazuzu',2,3),spec('ghoul',4,3)],61);
  const [f,ally]=battle.units;ally.hp-=230;
  for(const u of battle.units){u.cd=5;u.moveCd=5;u.mana=0}
  f.mana=f.maxMana;
  await sync(battle);
  assert(board.byUid(f.uid).acts?.idle,'missing idle for '+cid);
  battle.step(.05);
  const list=battle.events.splice(0);
  assert(list.some(e=>e.t==='cast'&&e.u===f.uid),'no cast from '+cid);
  if(battle.units.length>5)await sync(battle);
  const before=structuredClone(battle.units),state=battle.R.state();
  board.events(Object.freeze(list.map(x=>Object.freeze(x))));
  let peak=0;
  for(let k=0;k<40;k++){
    board.frame();peak=Math.max(peak,valid());
    if(k===12){
      const time=board.clock.elapsedTime;
      const n=valid();
      board.C.position.set(-4,3,6);board.C.lookAt(0,0,0);
      board.paintFrame();assert.equal(valid(),n);assert.equal(board.clock.elapsedTime,time);
    }
  }
  assert(peak>0,cid);
  assert.deepEqual(battle.units,before,'presentation mutated simulation for '+cid);
  assert.equal(battle.R.state(),state,'presentation consumed simulation randomness');
  board.sync([]);
  assert.equal(valid(),0);assert.equal(board.pendingFX.length,0);
  assert(board.battleLight.group.children.every(x=>!x.isPointLight||!x.intensity));
}
console.log('PASS',ids.length,'rigs and casts, finite batched geometry, paused repaint, immutable events and cleanup');
const battle=createBattle([spec('humbaba',3,4)],[spec('girtablilu',3,3)],211);
const [a,b]=battle.units;
await sync(battle);
const atk={t:'atk',a:a.uid,b:b.uid},dmg={t:'dmg',how:'atk',u:b.uid,n:105};
const actor=board.byUid(a.uid);
actor.takes=['attack'];numbers.length=contacts.length=0;
board.events([atk,{t:'crit',u:b.uid},dmg]);
advance(16);assert.equal(numbers.length,0);assert.equal(contacts.length,0);
advance(2);assert.equal(numbers.length,1);assert.match(numbers[0],/Critical.*105/);
assert.deepEqual(contacts,[['dmg',true,b.uid]]);assert(valid()>0);
advance(40);assert.equal(valid(),0);
actor.takes=['attack'];
board.events([atk,{t:'dodge',u:b.uid}]);advance(18);
assert.equal(numbers.at(-1),'dodge');assert.equal(valid(),0);
actor.takes=['attack'];board.playbackRate=2;
board.events([atk,{t:'block',u:b.uid}]);advance(8);assert.equal(valid(),0);
advance(1);assert.equal(numbers.at(-1),'Blocked');assert(valid()>0);
board.playbackRate=1;
board.events([atk,dmg]);board.sync([]);numbers.length=0;
await sync(battle);advance(35);assert.equal(numbers.length,0);assert.equal(valid(),0);
board.events([{t:'dmg',u:b.uid,n:21,how:'poison'},{t:'die',u:b.uid}]);advance(5);
assert(board.byUid(b.uid).dead);assert(valid()>0);
advance(65);assert(!board.byUid(b.uid).g.visible);assert.equal(valid(),0);
board.sync([]);
console.log('PASS critical timing and sound, dodge, 2× block, lethal hit and cancellation across rounds');
for(const lite of [false,true]){
  const old=board.battleLight.group;
  let released=0;
  for(const m of old.children)if(m.isMesh)for(const x of [m.geometry,m.material])x.addEventListener('dispose',()=>released++);
  board.endBattleLight();
  assert.equal(old.parent,null);assert.equal(released,4);
  board.battleLight=nocturneEffects(board.S,lite);
  await sync(battle);
  for(let n=0;n<150;n++)board.events([{t:'dmg',u:b.uid,n:100,how:'ab'}]);
  advance(3);assert(valid()>0&&valid()<=6*(lite?1340:4240));
  board.sync([]);
}
board.endBattleLight();board.still=true;await sync(battle);numbers.length=0;
board.events([atk,dmg]);assert.equal(numbers.length,1);assert.equal(board.battleLight,null);assert.equal(board.pendingFX.length,0);
console.log('PASS bounded normal and low graphics budgets, disposal and reduced motion');
