// node tools/test-flier-aim.mjs
// A grounded attacker holding beside a true flier's cell must face and swing at the flier where it is in the air,
// not at its empty cell (Will, Dec 20). Real rigs and the board clock; no WebGL needed.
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
let seed=317;
Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
const {airGap}=await import('../bestiary/js/winged-flight.js');
const loader=new GLTFLoader(),pending=[];
for(const arena of [{nocturne:true,update(){}},{update(){}}]){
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
  async function sync(battle){
    board.sync(battle.units.map(u=>({key:'b'+u.uid,cid:u.cid,star:u.star,side:u.side,zone:'board',unit:u,r:u.r,c:u.c})),battle);
    while(pending.length)await Promise.all(pending.splice(0));
  }
  for(const [flier,foe] of [['roc','ghoul'],['huma','fenrir'],['simurgh','humbaba'],['peri','ghoul']]){
    const battle=createBattle([spec(flier,3,6)],[spec(foe,3,2)],5,{formation:true});
    board.battle=battle;
    await sync(battle);
    const u=battle.units[0];u.hp=u.maxHp=1e6;
    const fl=board.byUid(u.uid),atk=board.byUid(battle.units[1].uid);
    const body=new T.Vector3(),cell=new T.Vector3();
    let n=0,off=0,worst=0,lunges=0,badLunge=0;
    for(let i=0;i<40*12&&!battle.over;i++){
      battle.step(1/40);
      board.events(battle.events.splice(0));board.frame();
      if(atk.lunge>0&&atk.lungeT-atk.lunge<.03&&airGap(fl)>.35){
        lunges++;fl.body.getWorldPosition(body);
        const want=Math.atan2(body.x-atk.g.position.x,body.z-atk.g.position.z),got=Math.atan2(atk.lungeDir.x,atk.lungeDir.z);
        if(Math.abs(Math.atan2(Math.sin(want-got),Math.cos(want-got)))>.5)badLunge++;
      }
      // judge facing only once the attacker holds beside the flier's cell and the flier is well away from it
      if(atk.unit.target!==u||atk.walking||airGap(fl)<1.2||i<40*2)continue;
      fl.body.getWorldPosition(body);cell.copy(fl.g.position);
      const dx=body.x-atk.g.position.x,dz=body.z-atk.g.position.z;
      if(Math.hypot(dx,dz)<.6)continue;
      const want=Math.atan2(dx,dz),toCell=Math.atan2(cell.x-atk.g.position.x,cell.z-atk.g.position.z);
      if(Math.abs(Math.atan2(Math.sin(want-toCell),Math.cos(want-toCell)))<.6)continue; // cell and body in the same direction: says nothing
      const d=Math.abs(Math.atan2(Math.sin(want-atk.yaw),Math.cos(want-atk.yaw)));
      n++;if(d>.6)off++;worst=Math.max(worst,d);
    }
    if(process.env.DBG)console.log(arena.nocturne?'Nocturne':'Classic',flier,foe,{n,off,worst:worst.toFixed(2),lunges,badLunge});
    assert(n>8,`${flier}: never flew clear of its cell while ${foe} held beside it, so this checks nothing`);
    assert(off/n<.35,`${flier} (${arena.nocturne?'Nocturne':'Classic'}): ${foe} faced the empty cell, not the flier, ${off} of ${n} frames`); // a quick head turn may lag a swooping flier a few frames
    assert(!badLunge,`${flier}: ${badLunge} of ${lunges} lunges went at the empty cell`);
  }
  board.sync([]);
}
console.log('Flier aim: grounded attackers face and swing at the flier in the air, not its empty cell.');
process.exit(0);
