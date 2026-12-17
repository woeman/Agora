// node tools/test-jinn.mjs — exercise the shipped rigs and both combat paths without a GPU.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('../bestiary/',import.meta.url);
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  return file?{url:new URL('js/vendor/'+file,root).href,shortCircuit:true}:next(name,context);
}});
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>({width:1,height:1,blob});
function element(){
  return {getContext:()=>new Proxy({getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
    {get:(o,k)=>o[k]||(()=>({addColorStop(){}}))}),classList:{toggle(){}},
    appendChild(){},remove(){},querySelector(){return {style:{}}},style:{}};
}
globalThis.document={createElement:element};
globalThis.matchMedia=()=>({matches:false});
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {Board}=await import('../bestiary/js/board.js');
const {createBattle}=await import('../bestiary/js/sim.js');
const {rankForm,promotionStar,modelFile}=await import('../bestiary/js/rank-forms.js');
const {nightForm}=await import('../bestiary/js/nocturne-ranks.js');
const loader=new GLTFLoader(),pending=[];
const clips='idle walk attack attack2 attack3 attack4 cast hit hit2 taunt display watch salute'.split(' ');
const effect=/^(Tide_|Flow_)/;
let triangles=0,bytes=0;
async function load(path){
  const buf=readFileSync(new URL(path,root));
  assert(buf.length<=6000*1024,path);
  bytes+=buf.length;
  const gl=await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),'');
  assert.deepEqual(gl.animations.map(c=>c.name).sort(),clips.slice().sort(),path);
  for(const clip of gl.animations){
    assert(clip.duration>0 && clip.validate(),path+' '+clip.name);
    for(const track of clip.tracks){
      if(!track.name.startsWith('root.'))continue;
      // Ifrit exports constant bind-pose keys on his base.
      const property=track.name.split('.')[1],rest=gl.scene.getObjectByName('root')[property].toArray();
      assert(track.values.every((v,i)=>Math.abs(v-rest[i%rest.length])<1e-5),path+' moving base');
    }
  }
  gl.scene.traverse(o=>{
    if(o.isMesh)triangles+=(o.geometry.index || o.geometry.attributes.position).count/3;
  });
  return gl;
}
const board=Object.assign(Object.create(Board.prototype),{
  arena:{update(){}},models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
  C:new T.PerspectiveCamera(),S:new T.Scene(),cv:{getBoundingClientRect:()=>({width:390,height:640})},
  R:{domElement:{height:640},render(s){s.updateMatrixWorld(true)}},
  clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},num(){},flash(){},
  glyphs:()=>({A:new T.MeshBasicMaterial(),B:new T.MeshBasicMaterial(),top:new T.MeshBasicMaterial()}),
  loader:{load(path,ready){pending.push(load(path).then(ready))}}
});
board.C.position.set(0,9,7);board.C.lookAt(0,0,0);
function pose(f){
  const values=[];
  f.body.traverse(o=>{
    if(effect.test(o.name))values.push(...o.position,...o.quaternion,...o.scale);
  });
  assert(values.length && values.every(Number.isFinite),f.modelKey+' missing or invalid currents');
  return values;
}
for(const cid of ['marid','djinn','ifrit']){
  assert.equal(promotionStar([1,1,2,2].map(star=>({cid,star})),cid),3);
  const titles=new Set();
  for(const star of [1,2,3]){
    const form=rankForm(cid,star),path='ranks/nocturne/'+cid+'-'+star;
    assert(form?.finish.jinn && form===nightForm(cid,star));
    assert.equal(modelFile(form.key),path+'.glb');
    assert.equal(new URL(form.image).href,new URL(path+'.webp',root).href);
    assert.equal(readFileSync(new URL(form.image)).toString('ascii',8,12),'WEBP');
    titles.add(form.title);
    for(const night of [false,true]){
      board.arena.nocturne=night;
      board.playbackRate=night?2:1;
      const spec=r=>({cid,c:3,r,star,items:[]});
      const battle=createBattle([spec(4)],[spec(3)],42);
      board.sync(battle.units.map(u=>({...u,key:'b'+u.uid,unit:u,zone:'board'})),battle);
      await Promise.all(pending.splice(0));
      const [caster,rival]=battle.units;
      const f=board.byUid(caster.uid),peer=board.byUid(rival.uid);
      assert(f.jinn && f.jinn!==peer.jinn && f.modelKey===form.key && f.acts.idle.isRunning());
      const skin=figure=>figure.body.getObjectByProperty('isSkinnedMesh',true);
      const a=skin(f),b=skin(peer);
      assert(a.geometry===b.geometry && a.material!==b.material && a.skeleton!==b.skeleton);
      f.body.traverse(o=>{if(o.isSkinnedMesh)assert.equal(o.skeleton,a.skeleton,'duplicate bone texture')});
      let released=false;
      a.material.addEventListener('dispose',()=>released=true);
      for(const name of clips)assert(!f.acts[name].getClip().tracks.some(t=>effect.test(t.name)));
      const size=new T.Box3().setFromObject(f.body).getSize(new T.Vector3());
      assert(size.y>.5 && size.length()<4,path+' outside board bounds');
      // Compare the caster with an uninterrupted copy. Local currents should
      // keep the same phase even while their parents take different poses.
      f.jinn.seek(.25);peer.jinn.seek(.25);
      const initial=pose(f);
      caster.mana=caster.maxMana;
      rival.cd=5;
      battle.step(.05);
      const before=structuredClone(battle.units),seed=battle.R.state();
      board.events(battle.events.splice(0));
      for(let i=0;i<12/board.playbackRate;i++)board.frame();
      assert(f.acts.cast.isRunning(),path+' interrupted cast');
      const now=pose(f);
      assert.notDeepEqual(now,initial,path+' frozen currents');
      assert.deepEqual(now,pose(peer),path+' cast restarted currents');
      assert.deepEqual(battle.units,before);
      assert.equal(battle.R.state(),seed);
      board.still=true;board.frame();board.still=false;
      assert.deepEqual(pose(f),now,path+' reduced motion');
      board.sync([]);
      assert(released && !f.g.parent && !peer.g.parent);
      board.endBattleLight();
    }
  }
  assert.equal(titles.size,3);
}
assert.equal(Object.keys(board.models).length,9);
assert(triangles>0 && triangles<=600000 && bytes<=50e6,'field mesh budget');
console.log('PASS nine jinn ranks, both boards, continuous currents during casts, reduced motion,',triangles,'triangles,',bytes,'bytes');
