// node tools/test-lamassu.mjs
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
const {nocturneEffects}=await import('../bestiary/js/nocturne-effects.js');
let seed=317;
Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
const loader=new GLTFLoader(),pending=[],numbers=[],contacts=[];
const board=Object.create(Board.prototype);
Object.assign(board,{
  arena:{nocturne:true,update(){}},models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
  C:new T.PerspectiveCamera(36),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:390,height:640})},
  R:{setSize(){},domElement:{height:720},render(s){s.updateMatrixWorld(true)}},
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
const {rankForm,promotionStar,modelFile}=await import('../bestiary/js/rank-forms.js');
const {nightForm}=await import('../bestiary/js/nocturne-ranks.js');
const id='lamassu';
assert.equal(promotionStar([1,1,2,2].map(star=>({cid:id,star})),id),3);
for(const night of [false,true]){
  board.arena.nocturne=night;
  if(night)board.battleLight=nocturneEffects(board.S,false);
  for(const star of [1,2,3]){
    const form=rankForm(id,star);
    assert.equal(form,nightForm(id,star));
    assert.equal(modelFile(form.key),'ranks/nocturne/'+id+'-'+star+'.glb');
    assert.equal(readFileSync(new URL(form.image)).toString('ascii',8,12),'WEBP');
    const ally={...spec(id,2,5),star};
    const battle=createBattle([{...spec(id,3,5),star},ally],[spec('ifrit',3,4)],42);
    const [u,v,enemy]=battle.units;
    u.target=enemy;
    await sync(battle);
    const f=board.byUid(u.uid),other=board.byUid(v.uid);
    assert.equal(f.modelKey,form.key);
    assert.equal(Object.keys(f.acts).length,13);
    assert(f.combat&&f.performance);
    assert(f.body.getObjectByName('LamassuRig').userData.frontal);
    const joint=f.body.getObjectByName('root'),bind=joint.position.clone();
    const state=battle.R.state(),before=structuredClone(battle.units);
    const rate=board.playbackRate=star===2?2:1;
    const dust=f.body.getObjectByName('Hoof dust');
    for(const [clip,frame] of Object.entries({attack:12,attack2:16,attack3:17,attack4:14,cast:20})){
      const cast=clip==='cast';
      f.takes=[clip];numbers.length=0;contacts.length=0;
      const batch=cast?[{t:'cast',u:u.uid,name:'Palace Gate'},{t:'shield',u:u.uid},{t:'shield',u:v.uid}]:
        [{t:'atk',a:u.uid,b:enemy.uid},{t:'dmg',u:enemy.uid,n:83,how:'atk'}];
      board.events(Object.freeze(batch.map(Object.freeze)));
      assert.equal(f.active,f.acts[clip]);
      const hit=Math.ceil(frame/30*40/rate);
      let lifted=false;
      for(let k=1;k<=hit+8;k++){
        board.frame();
        lifted ||= dust.visible;
        assert(joint.position.distanceTo(bind)<1e-6);
        // A delay can land between two display frames at double speed.
        if(!cast && k!==hit)assert.equal(numbers.filter(n=>n===(night?'−':'-')+'83').length,k<hit?0:1,clip+' contact at '+k+' of '+hit);
        if(cast&&k===hit+2){
          const vault=f.g.getObjectByName('Pointed vault');
          assert(vault?.isInstancedMesh && vault.parent.visible);
          assert(!other.g.getObjectByName('Pointed vault'));
          assert(f.g.getObjectByName('Amber on stone').material.opacity>.1);
          for(const name of ['Cinders','Fallen masonry','Molten seals','Basalt courses']){
            const mesh=f.g.getObjectByName(name);
            assert(mesh.instanceMatrix.array.every(Number.isFinite));
          }
          if(night)assert.equal(contacts.filter(e=>e[0]==='shield'&&e[2]===v.uid).length,1);
        }
      }
      advance(Math.ceil(1.85*40/rate));
      assert(lifted,clip+' dust');
      assert(!dust.visible&&!f.acts[clip].isRunning());
      assert(!f.g.getObjectByName('Pointed vault'));
    }
    assert.deepEqual(battle.units,before);assert.equal(battle.R.state(),state);
    board.playbackRate=1;
    board.sync([]);
  }
  // Both teams field six units. Project actual animated geometry at phone sizes.
  const team=Array.from({length:6},(_,i)=>({...spec(id,1+2*(i%3),i<3?4:6),star:i%3+1}));
  const crowd=createBattle(team,team.map(u=>({...u,r:7-u.r,items:[]})),43);
  await sync(crowd);assert.equal(board.figs.size,12);
  board.events(crowd.units.map(u=>({t:'cast',u:u.uid,name:'Palace Gate'})));
  advance(29);
  const point=new T.Vector3(),matrix=new T.Matrix4();
  for(const [width,height] of [[320,480],[390,640],[430,700]]){
    board.resize(width,height);
    board.C.updateMatrixWorld(true);
    for(const f of board.figs.values()){
      const vault=f.g.getObjectByName('Pointed vault');
      assert(vault);
      let edge=0;
      const project=()=>{
        point.project(board.C);
        edge=Math.max(edge,Math.abs(point.x),Math.abs(point.y));
      };
      f.body.traverse(o=>{
        if(!o.isSkinnedMesh)return;
        for(let i=0;i<o.geometry.attributes.position.count;i+=11){
          o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld);
          project();
        }
      });
      const piers=f.g.getObjectByName('Basalt courses');
      for(let i=0;i<piers.count;i++){
        piers.getMatrixAt(i,matrix);
        for(let j=0;j<piers.geometry.attributes.position.count;j++){
          point.fromBufferAttribute(piers.geometry.attributes.position,j).applyMatrix4(matrix).applyMatrix4(piers.matrixWorld);
          project();
        }
      }
      assert(edge<1,'offscreen at '+width+' px, edge '+edge);
    }
  }
  board.sync([]);
  const key=rankForm(id,1).key,cache=board.models[key];
  board.models[key]={state:'none'};
  const fallback=createBattle([spec(id,3,5)],[spec('ifrit',3,4)],42);
  await sync(fallback);
  const original=board.byUid(fallback.units[0].uid);
  assert.equal(original.modelKey,id);assert(!original.performance);
  board.sync([]);board.models[key]=cache;
}
console.log('PASS Lamassu ranks, hits, shields, isolated gates, both boards, 1x/2x, 12 units on three phone layouts and fallback');
