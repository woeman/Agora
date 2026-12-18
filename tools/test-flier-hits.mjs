// node tools/test-flier-hits.mjs
// A grounded attacker must hit a true flier on its body, not on the empty cell below its flight path
// (Will, Dec 18: this bug came back twice). Real rigs and the board clock; no WebGL needed.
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
let watching=null;const seen=[];
for(const arena of [{nocturne:true,update(){}},{update(){}}]){
  const board=Object.create(Board.prototype);
  Object.assign(board,{
    arena,models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
    C:new T.PerspectiveCamera(),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:1280,height:720})},
    R:{domElement:{height:720},render(s){s.updateMatrixWorld(true)}},
    clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},
    num(f,t,k){if(f===watching&&/[-−]\d/.test(t)&&k!=="ab"&&k!=="po")seen.push(airGap(f))},onContact(){},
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
    watching=board.byUid(u.uid);seen.length=0;
    let far=0;
    for(let i=0;i<40*12&&!battle.over;i++){
      battle.step(1/40);
      const list=battle.events.splice(0);
      if(list.some(e=>e.t==='atk'&&e.b===u.uid&&!e.ranged)&&airGap(watching)>1)far++;
      board.events(list);board.frame();
    }
    assert(far>0,`${flier}: never attacked while away from its cell, so this checks nothing`);
    assert(seen.length>0,`${flier}: ${foe} never hit it`);
    const worst=Math.max(...seen);if(process.env.DBG)console.log(flier,seen.map(x=>x.toFixed(2)).join(" "));
    assert(worst<.35,`${flier} (${arena.nocturne?'Nocturne':'Classic'}): ${foe} hit it while its body was ${worst.toFixed(2)} away from its cell`);
  }
  board.sync([]);
}
console.log('Flier hits: grounded blows land on the flier, not the tile below it.');
process.exit(0);
