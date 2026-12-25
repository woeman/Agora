// node tools/test-footwork.mjs
// Footwork: a dodge is a visible sidestep, a heavy blow staggers a champion back, and melee fighters circle
// their foe between swings (Will, Dec 18). Real rigs and the board clock; no WebGL needed.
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
const {nocturneEffects}=await import('../bestiary/js/nocturne-effects.js');
const {airPoint}=await import('../bestiary/js/winged-flight.js');
const {showTarget,finale,leanIn,pullIn}=await import('../bestiary/js/readability.js');
const loader=new GLTFLoader(),pending=[];
for(const arena of [{nocturne:true,update(){}},{update(){}}]){
  const name=arena.nocturne?'Nocturne':'Classic';
  const board=Object.create(Board.prototype);
  Object.assign(board,{
    arena,models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
    C:new T.PerspectiveCamera(),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:1280,height:720})},
    R:{domElement:{height:720},render(s){s.updateMatrixWorld(true)}},
    clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},
    num(){},onContact(){},
    glyphs:()=>({A:new T.MeshBasicMaterial(),B:new T.MeshBasicMaterial(),top:new T.MeshBasicMaterial()}),
    loader:{load(url,ready){
      const bytes=readFileSync(new URL(url,root));
      pending.push(loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'').then(ready));
    }}
  });
  board.C.position.set(0,9,7);board.C.lookAt(0,0,0);
  if(arena.nocturne)board.battleLight=nocturneEffects(board.S,false);
  const spec=(cid,c,r)=>({cid,c,r,star:1,items:[]});
  const battle=createBattle([spec('kusarikku',3,4)],[spec('ghoul',3,3)],5,{formation:true});
  board.battle=battle;
  board.sync(battle.units.map(u=>({key:'b'+u.uid,cid:u.cid,star:u.star,side:u.side,zone:'board',unit:u,r:u.r,c:u.c})),battle);
  while(pending.length)await Promise.all(pending.splice(0));
  const [a,b]=battle.units,A=board.byUid(a.uid),B=board.byUid(b.uid);
  a.target=b;b.target=a;
  for(const u of battle.units){u.cd=99;u.mana=0}
  const frames=n=>{const out=[];for(let i=0;i<n;i++){board.frame();out.push(B.body.position.clone())}return out};
  frames(60);                                 // settle; both stand on their cells, side by side
  // circling: with no swing for a while, the body drifts round its foe and back
  let strode=0;const prowl=[];for(let i=0;i<200;i++){board.frame();prowl.push(Math.hypot(B.body.position.x,B.body.position.z));if(B.walking)strode++;}
  assert(B.acts?.walk,`${name}: the ghoul has no walk clip to test with`);
  assert(strode>20,`${name}: the legs never stepped while circling`);
  assert(Math.max(...prowl)>.12,`${name}: no circling between swings (max ${Math.max(...prowl).toFixed(3)})`);
  // a dodge: the body moves sideways (its own x), well clear of the line of the blow, then comes back
  board.events([{t:'atk',a:a.uid,b:b.uid},{t:'dodge',u:b.uid}]);
  let tag=0;const dodge=[];for(let i=0;i<40;i++){board.frame();dodge.push(B.body.position.clone());const p=airPoint(B);tag=Math.max(tag,Math.hypot(p.x-B.g.position.x,p.z-B.g.position.z));}
  assert(tag>.25,`${name}: the health bar stayed on the cell while the body sidestepped (${tag.toFixed(2)})`);
  const side=Math.max(...dodge.map(p=>Math.abs(p.x)));
  assert(side>.25,`${name}: a dodge moved only ${side.toFixed(2)} sideways`);
  frames(40);
  // a heavy blow: the body is knocked back (its own -z) by a step
  B.circleW=0;const before=frames(1)[0].z;
  board.events([{t:'atk',a:a.uid,b:b.uid},{t:'crit',u:b.uid},{t:'dmg',u:b.uid,n:Math.round(b.maxhp/6)}]);
  const cam=board.C.position.clone();
  let weight=0;const reels=[];for(let i=0;i<40;i++){board.frame();reels.push(B.body.position.z);if(board.hitStop>0&&board.jolt>0)weight++;}
  assert(weight>0,`${name}: a heavy blow neither paused the picture nor jolted the camera`);
  const reel=Math.min(...reels);
  assert(board.C.position.distanceTo(cam)<1e-9,`${name}: the jolt moved the camera for good`);
  assert(before-reel>.16,`${name}: a heavy blow moved it back only ${(before-reel).toFixed(2)}`);
  // reading the fight: a nearly full mana bar winds up, a tap shows the target line, light hits flinch
  {
    const A=board.byUid(a.uid);a.mana=a.maxMana||100;a.maxMana||=100;a.target=b;
    for(let i=0;i<8;i++)board.frame();
    assert(A.wind?.self.visible&&A.wind.mark.visible,`${name}: a full mana bar did not wind up`);
    a.mana=0;for(let i=0;i<20;i++)board.frame();
    assert(!A.wind,`${name}: the wind-up outlived the cast`);
    assert(showTarget(board,A));board.frame();
    assert(board.aimLine?.g.visible&&board.aimLine.strip.visible,`${name}: a tapped champion showed no target line`);
    const z0=B.body.position.z;board.events([{t:'dmg',u:b.uid,n:1}]);let flinched=0;
    for(let i=0;i<12;i++){board.frame();flinched=Math.max(flinched,z0-B.body.position.z);}
    assert(flinched>.02,`${name}: a light hit did not flinch`);
  }
  // the round's last blow: the last champion on its side buckles, then drops, with the board in slow motion
  for(const x of board.figs.values())if(x!==B&&x.side===B.side)x.dead=true;
  board.slowMo=0;board.hitStop=0;if(B.acts)delete B.acts.death;
  board.events([{t:'die',u:b.uid}]);
  let slow=0,tilt=0;for(let i=0;i<60;i++){board.frame();slow=Math.max(slow,board.slowMo||0);if(B.dead)tilt=Math.max(tilt,Math.hypot(B.body.rotation.x,B.body.rotation.z));}
  assert(B.dead,`${name}: the killing blow did not land`);
  assert(slow>.3,`${name}: the round's final blow was not slowed`);
  assert(tilt>.3,`${name}: the dying champion did not buckle (${tilt.toFixed(2)})`);
  // the end of the round: the winners cheer and the camera eases in on the last blow
  const winner=a.side,won={units:[...board.figs.values()].filter(x=>x.unit).map(x=>x.unit)};a.dealt=500;
  const top=finale(board,won,winner,()=>{});
  assert.equal(top,a,`${name}: the top damage dealer was not named`);
  const cam0=board.C.position.clone();let hop=0,moved=0;const W=board.byUid(a.uid);
  for(let i=0;i<30;i++){board.frame();hop=Math.max(hop,W.g.position.y);moved=Math.max(moved,board.pull?board.pull.t:0);}
  assert(hop>.1,`${name}: the winners did not cheer`);assert(moved>0,`${name}: the camera did not ease in`);
  assert(board.C.position.distanceTo(cam0)<1e-6,`${name}: the ease-in moved the camera for good`);
  board.sync([]);
}
// Damage numbers: quick small hits on one champion merge into a running total, labels stack in rows, big hits are big.
{
  const kids=[],ov={get childElementCount(){return kids.length},appendChild(e){kids.push(e)}};
  globalThis.document.createElement=()=>{const cls=new Set();return {style:{},textContent:'',set className(v){cls.clear();v.split(' ').forEach(x=>x&&cls.add(x))},get className(){return [...cls].join(' ')},classList:{toggle(k,on){on?cls.add(k):cls.delete(k)},contains:k=>cls.has(k)}}};
  const b={ov,fx:[]},f={unit:{maxhp:800}};
  for(const n of [12,9,14])Board.prototype.num.call(b,f,'−'+n,'');
  assert.equal(kids.length,1,'quick small hits were not merged');assert.equal(kids[0].textContent,'−35');
  Board.prototype.num.call(b,f,'dodge','mi');Board.prototype.num.call(b,f,'−150','');
  assert.equal(kids.length,3);assert.deepEqual(b.fx.map(x=>x.slot),[0,1,2],'labels did not stack');
  assert(kids[2].className.includes('big'),'a heavy hit was not drawn large');
}
// The lean towards the last blow. On a film set the camera must not move at all (that tears the picture): the lens closes in.
{
  const C=new T.PerspectiveCamera(38,1.6,.1,400);C.position.set(0,9.32,15.54);C.lookAt(0,3.65,-2.8);C.zoom=.67;C.updateProjectionMatrix();C.updateMatrixWorld();
  const at=new T.Vector3(1.5,.4,-2),far=new T.Vector3(3,.4,-2),see=p=>p.clone().project(C),home=C.position.clone(),lens=C.projectionMatrix.clone(),a=see(at),b=see(far);
  let back=leanIn({C,arena:{film:true}},at,.2,new T.Vector3());
  assert.deepEqual(C.position,home,'the camera stays where the picture was painted');
  assert.ok(see(at).distanceTo(a)<1e-6,'the blow stays where it is on the screen');
  assert.ok(Math.abs((see(far).x-see(at).x)/(b.x-a.x)-1.25)<1e-6,'and everything grows around it');
  back();assert.deepEqual(C.projectionMatrix,lens,'and the lens goes back');
  back=leanIn({C,arena:{}},at,.2,new T.Vector3());assert.ok(C.position.distanceTo(home)>1,'a built court is still walked into');
  back();assert.ok(C.position.distanceTo(home)<1e-9);
  const board={C,arena:{film:true},pull:{t:0,T:2.2,at}};assert.equal(typeof pullIn(board,1.1,new T.Vector3()),'function');
  C.projectionMatrix.copy(lens);assert.equal(pullIn(board,1.2,new T.Vector3()),null);assert.equal(board.pull,null,'and it ends');
}
console.log('Footwork: dodges sidestep, heavy blows stagger, melee circles, deaths buckle, numbers stack, wind-ups, target lines, flinches and the finale.');
process.exit(0);
