// node tools/test-fafnir.mjs — run the actual GLBs and board clock without WebGL.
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
const loader=new GLTFLoader(),pending=[],numbers=[];
const id='fafnir',attacks=['attack','attack2','attack3','attack4'];
const clips=['idle','walk','watch','display','taunt','salute','hit','hit2','death',...attacks,'cast','breath'];
async function read(path){
  const bytes=readFileSync(new URL(path,root));
  assert(bytes.length<6000000,path);
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
}
function checkRig(gl){
  const {scene,animations}=gl;
  assert.deepEqual(animations.map(c=>c.name).sort(),[...clips].sort());
  for(const clip of animations){
    assert(clip.validate());
    assert(!clip.tracks.some(t=>t.name.startsWith('root.')),'animated root in '+clip.name);
    if(['cast','breath'].includes(clip.name))assert(Math.abs(clip.duration-2.6)<1e-5);
  }
  const idle=animations.find(c=>c.name==='idle');
  for(const bone of ['flank','keel','ribs','sternum'])assert(idle.tracks.some(t=>t.name===bone+'.scale'));
  for(const bone of ['root','mouth','jaw','throat','head'])assert(scene.getObjectByName(bone)?.isBone);
  let triangles=0;
  scene.traverse(o=>{if(o.isSkinnedMesh)triangles+=o.geometry.index.count/3});
  return triangles;
}
const board=Object.assign(Object.create(Board.prototype),{
  arena:{update(){}},models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
  C:new T.PerspectiveCamera(),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:390,height:640})},
  R:{domElement:{height:640},render(s){s.updateMatrixWorld(true)}},
  clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},
  num(f,t){numbers.push(t)},
  glyphs:()=>({A:new T.MeshBasicMaterial(),B:new T.MeshBasicMaterial(),top:new T.MeshBasicMaterial()}),
  loader:{load(path,ready){pending.push(read(path).then(ready))}}
});
board.C.position.set(0,9,7);board.C.lookAt(0,0,0);
async function setup(star){
  const ally={cid:id,c:3,r:4,star,items:[]};
  const battle=createBattle([ally,{...ally,c:2,items:[]}],[{cid:'ifrit',c:3,r:3,star:1,items:[]}],42);
  const [u,other,target]=battle.units;
  u.target=target;
  board.sync(battle.units.map(unit=>({...unit,key:'b'+unit.uid,unit,zone:'board'})),battle);
  while(pending.length)await Promise.all(pending.splice(0));
  const a=u.uid,b=target.uid;
  const cast=[{t:'cast',u:a,target:b,name:'Hoard Fire'},{t:'breath',a,b,all:[b],r:2}];
  return {battle,f:board.byUid(a),ally:board.byUid(other.uid),cast,attack:{t:'atk',a,b}};
}
function advance(seconds){
  for(let i=0;i<Math.round(seconds*40/board.playbackRate);i++)board.frame();
}
assert.equal(promotionStar([1,1,2,2].map(star=>({cid:id,star})),id),3);
for(const star of [1,2,3]){
  const form=rankForm(id,star),path='ranks/nocturne/fafnir-'+star;
  assert(form && form===nightForm(id,star));
  assert.equal(modelFile(form.key),path+'.glb');
  assert.equal(modelFile(form.galleryKey),path+'-gallery.glb');
  assert.equal(readFileSync(new URL(form.image)).toString('ascii',8,12),'WEBP');
  const small=checkRig(await read(modelFile(form.key))),full=checkRig(await read(modelFile(form.galleryKey)));
  assert(small>0 && small<38500 && full>small);
  for(const night of [false,true]){
    board.arena.nocturne=night;
    board.playbackRate=star===2?2:1;
    const {battle,f,ally,cast,attack}=await setup(star);
    const before=structuredClone(battle.units),state=battle.R.state();
    assert.equal(f.modelKey,form.key);
    assert(f.acts.idle.isRunning() && f.combat && !f.look);
    const joint=f.body.getObjectByName('root'),bind=joint.position.clone();
    assert(Math.abs(joint.getWorldScale(new T.Vector3()).x-[.724,.810,.908][star-1])<1e-5);
    f.acts.idle.time=2.5;
    advance(.1);
    assert(f.body.getObjectByName('Nostril smoke')?.visible);
    const seen=new Set();
    for(let i=0;i<4;i++){
      numbers.length=0;
      board.events([attack,{t:'dmg',u:attack.b,n:83,how:'atk'}]);
      const clip=f.active.getClip(),hits=()=>numbers.filter(n=>n===(night?'−':'-')+'83').length;
      seen.add(clip.name);
      advance(clip.duration*.45);
      assert.equal(hits(),0,'damage before '+clip.name);
      advance(clip.duration*.15);
      assert.equal(hits(),1,'missed contact on '+clip.name);
      advance(clip.duration*.55);
      assert.equal(hits(),1,'duplicate contact on '+clip.name);
      assert(!f.bite && !f.aura && joint.position.distanceTo(bind)<1e-6);
    }
    assert.deepEqual(seen,new Set(attacks));
    board.events(Object.freeze(cast.map(Object.freeze)));
    assert(f.active===f.acts.cast && !f.acts.breath.isRunning());
    advance(.45);
    const flame=f.body.getObjectByName('Hoard Fire');
    assert(flame?.visible && !ally.body.getObjectByName('Hoard Fire')?.visible);
    for(const name of ['Hoard sparks','Hoard fractures']){
      const mesh=f.body.getObjectByName(name);
      assert(mesh?.visible && mesh.geometry.attributes.position.array.every(Number.isFinite),name);
    }
    board.events([{t:'dmg',u:attack.a,n:15,how:'atk'},attack,{t:'dmg',u:attack.b,n:43,how:'atk'}]);
    advance(1.65);
    assert(f.active===f.acts.cast && flame.visible && joint.position.distanceTo(bind)<1e-6);
    advance(.4);
    assert(!flame.visible && f.acts.cast.isRunning());
    advance(.3);
    assert(!f.acts.cast.isRunning() && !f.rear);
    assert.deepEqual(battle.units,before);assert.equal(battle.R.state(),state);
    board.sync([]);
    assert(!f.body.getObjectByName('Hoard Fire'));
    board.endBattleLight();
  }
}
board.still=true;
const calm=await setup(3);
board.events(calm.cast);advance(.5);
assert(!calm.f.combat && !calm.f.body.getObjectByName('Hoard Fire') && !calm.f.acts.cast.isRunning());
board.sync([]);
board.still=false;
board.models[rankForm(id,1).key]={state:'none'};
const fallback=await setup(1);
assert.equal(fallback.f.modelKey,id);
assert(!fallback.f.combat && fallback.f.acts.idle.isRunning());
board.sync([]);
console.log('PASS Fafnir IV, six models, both boards, four strikes, Hoard Fire, 1x/2x, cleanup, calm mode and fallback');
