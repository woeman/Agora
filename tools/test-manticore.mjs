// node tools/test-manticore.mjs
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
const {rankForm,promotionStar,modelFile}=await import('../bestiary/js/rank-forms.js');
const {nightForm}=await import('../bestiary/js/nocturne-ranks.js');
// Drive all four melee contacts and the three separate projectiles with
// the real display clock. The simulator's targets and rolls must not change.
const id='manticore';
assert.equal(promotionStar([1,1,2,2].map(star=>({cid:id,star})),id),3);
for(const night of [false,true]){
  board.arena.nocturne=night;
  if(night)board.battleLight=nocturneEffects(board.S,false);
  for(const star of [1,2,3]){
    const form=rankForm(id,star);
    assert.equal(form,nightForm(id,star));
    assert.equal(modelFile(form.key),'ranks/nocturne/'+id+'-'+star+'.glb');
    assert.equal(readFileSync(new URL(form.image)).toString('ascii',8,12),'WEBP');
    const battle=createBattle([{...spec(id,3,5),star}],[3,2,4].map(c=>spec('ifrit',c,4)),42);
    const [u,...enemies]=battle.units;
    u.target=enemies[0];
    await sync(battle);
    const f=board.byUid(u.uid),foes=enemies.map(v=>board.byUid(v.uid));
    assert.equal(f.modelKey,form.key);
    assert.equal(Object.keys(f.acts).length,15);
    assert(f.performance?.ossuary);
    for(const clip of ['run','stalk','idle','walk','taunt','cast'])assert(f.acts[clip],clip);
    const hook=f.body.getObjectByName('launch');
    assert(hook?.isBone,'volley must originate at the hook socket');
    const group=f.body.getObjectByName('Tail Spines'),quills=group.children.slice(0,3);
    const dust=group.getObjectByName('Paw dust');
    const flare=group.getObjectByName('Venom flare'),wake=group.getObjectByName('Ember wakes');
    const impacts=group.getObjectByName('Spine impacts');
    const joint=f.body.getObjectByName('root'),bind=joint.position.clone();
    const state=battle.R.state(),before=structuredClone(battle.units);
    const rate=board.playbackRate=star===2?2:1;
    for(const clip of ['attack','attack2','attack3','attack4','cast']){
      const cast=clip==='cast',targets=cast?enemies:[enemies[0]];
      f.takes=cast?["attack"]:[clip];numbers.length=0;
      const batch=[cast?{t:'cast',u:u.uid,name:'Tail Spines'}:{t:'atk',a:u.uid,b:enemies[0].uid},
        ...targets.map((v,i)=>({t:'dmg',u:v.uid,n:83+i,how:cast?'ab':'atk'}))];
      board.events(Object.freeze(batch.map(Object.freeze)));
      assert.equal(f.active,f.acts[clip]);assert.equal(f.lunge,0);
      const duration=f.active.getClip().duration/f.active.getEffectiveTimeScale();
      const hit=Math.ceil((cast?.747:.595)*duration*40/rate);
      let lifted=false,fired=false,charged=false;
      for(let k=1;k<=hit;k++){
        board.frame();
        if(dust.visible)lifted=true;
        if(quills.every(q=>q.visible))fired=true;
        if(flare.visible){
          assert(flare.getWorldPosition(new T.Vector3()).distanceTo(hook.getWorldPosition(new T.Vector3()))<1e-5);
          charged=true;
        }
        assert.equal(wake.visible,quills.some(q=>q.visible));
        if(wake.visible)assert(wake.geometry.attributes.position.array.every(Number.isFinite));
        assert(joint.position.distanceTo(bind)<1e-6);
        for(let i=0;i<targets.length;i++){
          assert.equal(numbers.filter(n=>n===(night?'−':'-')+(83+i)).length,k<hit?0:1,clip+' contact at '+k+' of '+hit);
        }
        if(cast&&k===hit-1){
          for(const [i,q] of quills.entries()){
            assert(q.visible);
            const point=q.getWorldPosition(new T.Vector3());
            const target=foes[i].g.localToWorld(new T.Vector3(0,.52*foes[i].size,0));
            assert(point.distanceTo(target)<.7,'quill missed target '+i);
          }
        }
        if(!cast&&k===hit){
          const reach=f.ossuaryStrike.reach*f.performance.scale*f.size;
          assert(Math.abs(f.body.position.z+reach-f.g.position.distanceTo(foes[0].g.position))<.27);
        }
      }
      assert(lifted);assert.equal(fired,cast);assert.equal(charged,cast);assert.equal(impacts.visible,cast);
      assert(quills.every(q=>!q.visible));
      // Heavy hits pause the picture for up to three ticks in real time.
      advance(Math.ceil(.48*duration*40/rate)+3);
      assert(!f.ossuaryStrike&&!dust.visible&&!f.acts[clip].isRunning());
      assert(!impacts.visible&&!wake.visible&&!flare.visible);
      // Circling resumes between swings. No part of the strike remains.
      assert(Math.abs(f.body.position.z-f.footLast.z)<1e-5);
    }
    assert.deepEqual(battle.units,before);assert.equal(battle.R.state(),state);
    board.playbackRate=1;
    board.events([{t:'cast',u:u.uid,name:'Tail Spines'},{t:'dmg',u:enemies[0].uid,n:60,how:'ab'}]);
    advance(4);
    board.events([{t:'atk',a:u.uid,b:enemies[0].uid},{t:'dmg',u:enemies[0].uid,n:34,how:'atk'}]);
    assert.equal(f.active,f.acts.cast,'a basic cut off the volley');
    advance(26);
    assert.deepEqual(quills.map(q=>q.visible),[true,false,false]);
    board.sync([]);assert(!group.parent);
  }
  const key=rankForm(id,1).key,cache=board.models[key];
  board.models[key]={state:'none'};
  const fallback=createBattle([spec(id,3,5)],[spec('ifrit',3,4)],42);
  await sync(fallback);
  const original=board.byUid(fallback.units[0].uid);
  assert.equal(original.modelKey,id);assert(!original.performance);
  board.sync([]);board.models[key]=cache;
}
// A gallery viewer can seek to mid-volley and rewind without opponents.
// The displayed rig and its cached source must not share animated eye glow.
const {ossuaryPerformance}=await import('../bestiary/js/ossuary.js');
for(const star of [1,2,3]){
  const bytes=readFileSync(new URL(modelFile(rankForm(id,star).key),root));
  const gl=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const model=new T.Group();model.add(gl.scene);
  let eye;model.traverse(o=>{if(o.isSkinnedMesh&&/ (amber|ivory)$/.test(o.material.name))eye=o});
  const source=eye.material;
  const effect=ossuaryPerformance(model,rankForm(id,star),star!==3);
  const group=model.getObjectByName('Tail Spines'),quills=group.children.slice(0,3);
  const mix=new T.AnimationMixer(model),action=mix.clipAction(gl.animations.find(c=>c.name==='cast')).play();
  function seek(t){
    action.time=action.getClip().duration*t;mix.update(0);
    effect.update('cast',t);
    return quills.map(q=>q.position.toArray());
  }
  const first=seek(.644);
  assert(quills.every(q=>q.visible));
  assert(eye.material!==source&&eye.material.emissiveIntensity>source.emissiveIntensity);
  seek(.39);assert(!quills.some(q=>q.visible));
  assert.deepEqual(seek(.644),first);
  effect.dispose();assert.equal(eye.material,source);assert(!group.parent);
}
console.log('PASS Manticore ranks, four melee contacts, targeted Tail Spines, both boards, 1x/2x, recovery, fallback, gallery seek and disposal');
