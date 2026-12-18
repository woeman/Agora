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
  board.sync([]);
}
console.log('Footwork: dodges sidestep, heavy blows stagger, melee circles between swings.');
process.exit(0);
