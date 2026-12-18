// node tools/test-tiamat.mjs — run the actual rigs, simulation and board without a WebGL context.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {createBattle} from '../bestiary/js/sim.js';
import {rankForm,modelFile,promotionStar} from '../bestiary/js/rank-forms.js';
import {nightForm} from '../bestiary/js/nocturne-ranks.js';

const base=new URL('../bestiary/',import.meta.url),id='tiamat';
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  return file?{url:new URL('js/vendor/'+file,base).href,shortCircuit:true}:next(name,context);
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
const {tiamatRelease,seaGallery}=await import('../bestiary/js/tiamat-sea.js');
const {Board}=await import('../bestiary/js/board.js');
const loader=new GLTFLoader(),pending=[],hits=[];
const board=Object.assign(Object.create(Board.prototype),{
  arena:{update(){}},models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
  C:new T.PerspectiveCamera(),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:390,height:640})},
  R:{domElement:{height:640},render(scene){scene.updateMatrixWorld(true)}},
  clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},
  num(f,text,kind){if(kind==='ab'||(!kind && /[−-]\d/.test(text)))hits.push(f.unit.uid)},
  glyphs:()=>({A:new T.MeshBasicMaterial(),B:new T.MeshBasicMaterial(),top:new T.MeshBasicMaterial()}),
  loader:{load(path,ready){
    const bytes=readFileSync(new URL(path,base));
    pending.push(loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'').then(ready));
  }}
});
board.C.position.set(0,9,7);board.C.lookAt(0,0,0);

const clips=['idle','walk','watch','taunt','display','salute','attack','attack2','attack3','attack4','hit','hit2','cast','death'];
const cards=[],portraits=[];
for(const star of [1,2,3]){
  const owned=[[],[1,1],[1,1,2,2]][star-1].map(s=>({cid:id,star:s}));
  assert.equal(promotionStar(owned,id),star);
  const form=rankForm(id,star),name=id+'-'+star;
  assert.equal(form,nightForm(id,star));
  assert.equal(form.title,['The Brine Bastion','The Winged Deluge','Mother of the Abyss'][star-1]);
  assert.equal(modelFile(form.key),star===1?'models/tiamat.glb':'ranks/nocturne/'+name+'.glb');
  assert(form.image.endsWith('/art/portraits/'+name+'.webp'));
  const jpg=readFileSync(new URL('art/paintings/'+name+'.jpg',base)),webp=readFileSync(new URL(form.image));
  assert.equal(jpg.readUInt16BE(),0xffd8);
  assert.equal(webp.toString('ascii',8,12),'WEBP');
  assert(!cards.some(x=>x.equals(jpg)) && !portraits.some(x=>x.equals(webp)),'repeated rank art');
  cards.push(jpg);portraits.push(webp);
}
function checkRig(f,star){
  const joint=f.body.getObjectByName('root'),head=joint.getObjectByName('head');
  assert.equal(f.modelKey,rankForm(id,star).key);
  assert(joint.isBone && head.isBone && head.getObjectByName('mouth')?.isBone);
  assert(!f.an && !f.froth,'legacy slither or foam on the new rig');
  for(const side of ['L','R']){
    for(const limb of ['main','lower'])assert(joint.getObjectByName(limb+side+'Digits')?.isBone);
    for(const [wing,rank] of [['wing',2],['fin',3]]){
      assert.equal(!!joint.getObjectByName(wing+side+'Humerus')?.isBone,star>=rank);
      assert.equal(!!joint.getObjectByName(wing+side+'Ray4')?.isBone,star>=rank);
    }
  }
  const layers=new Map();
  f.body.traverse(o=>{if(o.isSkinnedMesh)layers.set(o.material.name,o.material)});
  for(const name of ['Tiamat ice','Tiamat skin']){
    const mat=layers.get(name);
    assert(mat?.map && mat.normalMap && mat.roughnessMap,name);
  }
  assert.equal(!!layers.get('Tiamat custom_web')?.map,star>1);
  if(star>1)assert(layers.get(star===3?'Tiamat rift':'Tiamat coal').emissive.g>0);
  for(const name of clips){
    const clip=f.acts[name].getClip();
    assert(clip.validate() && clip.duration>0,name);
    assert(!clip.tracks.some(t=>t.name.startsWith('root.')),'moving root in '+name);
    if(name.startsWith('attack')){
      const beat=(name==='attack3'||name==='attack4') ? .284 : .435;
      assert(Math.abs(tiamatRelease(clip)/clip.duration-beat)<.001);
    }
  }
}
function checkMesh(mesh){
  assert(mesh.visible && mesh.isMesh && mesh.matrixWorld.elements.every(Number.isFinite),mesh.name);
  assert(mesh.geometry.attributes.position.array.every(Number.isFinite),mesh.name+' vertices');
  assert(mesh.geometry.attributes.color.array.every(Number.isFinite),mesh.name+' colours');
}
// Reuse the detached rig under a turntable transform. Jump backwards across
// impact, seek forward again and verify the same water surface is rebuilt.
function checkGallery(f,lite){
  const model=f.body;
  model.rotation.y=.83;
  model.scale.setScalar(.425);
  const life=seaGallery(model,f.star,lite),action=f.acts.cast;
  const effect=name=>model.getObjectByName('Tiamat'+name);
  const [foam,flood,wave,source]=['Foam','Flood','Breaker','Throat'].map(effect);
  const seek=t=>{
    action.time=t*action.getClip().duration;
    f.mixer.update(0);
    life.update('cast',t);
  };
  f.mixer.stopAllAction();
  action.reset().play();
  seek(.72);
  checkMesh(flood);
  checkMesh(wave);
  const pos=flood.geometry.attributes.position.array;
  const shot=pos.slice();
  const emitter=model.worldToLocal(source.getWorldPosition(new T.Vector3()));
  assert(emitter.distanceTo(new T.Vector3().fromArray(pos))<.1,'gallery flood missed the jaws');
  seek(.38);
  assert(!wave.visible && !flood.visible && source.visible);
  seek(.72);
  assert.deepEqual(pos,shot,'gallery seek left stale stream geometry');
  life.update('idle',.32);
  assert(foam.visible && !wave.visible && !flood.visible && !source.visible);
  life.update('death',.95);
  assert(!foam.visible && !effect('Seam')?.visible);
  life.dispose();
  for(const effect of [foam,flood,wave,source])assert(!effect.parent,'leaked gallery water');
}
for(const night of [false,true])for(const star of [1,2,3]){
  // Shield the primary, put the first damaged creature off-centre, leave
  // another just beyond reach. A hit list alone cannot identify the tile.
  const foes=[2,3,4,1].map(c=>({cid:'ifrit',star:1,c,r:night?4:3,items:[]}));
  const side=[{cid:id,c:3,r:night?2:5,star,items:[]}];
  const battle=createBattle(night?foes:side,night?side:foes,213,{formation:night});
  const caster=battle.units.find(u=>u.cid===id);
  const [left,primary,right,outside]=battle.units.filter(u=>u!==caster);
  for(const u of battle.units)u.cd=u.moveCd=8;
  caster.mana=caster.maxMana;
  primary.shield=3500;
  board.arena.nocturne=night;
  board.playbackRate=star===2?2:1;
  board.lite=night;
  board.sync(battle.units.map(u=>({...u,key:'b'+u.uid,unit:u,zone:'board'})),battle);
  while(pending.length)await Promise.all(pending.splice(0));
  board.frame();
  const f=board.byUid(caster.uid),target=board.byUid(primary.uid),fx=f.seaFx;
  checkRig(f,star);
  const foam=f.g.getObjectByName('TiamatFoam'),source=f.body.getObjectByName('TiamatThroat');
  assert(fx && fx.source===source && source===f.mouthB && source.parent.name==='head');
  checkMesh(foam);
  assert(!fx.active && !board.S.getObjectByName('TiamatFlood'));
  assert(!fx.start([]),'no target must not replay a flood');
  const origin=source.getWorldPosition(new T.Vector3()),jaw=f.body.getObjectByName('mouth');
  const rest=jaw.quaternion.clone(),tile=target.g.position.clone();
  battle.step(.05);
  const list=battle.events.splice(0);
  const cast=list.find(e=>e.t==='cast' && e.name==='Primeval Sea' && e.u===caster.uid);
  assert.equal(cast?.target,primary.uid,'missing centre of Primeval Sea');
  assert(list.some(e=>e.t==='block' && e.u===primary.uid) && primary.stun>0);
  assert(!list.some(e=>e.u===outside.uid) && !outside.stun);
  const victims=[left.uid,right.uid];
  assert.deepEqual(list.filter(e=>e.t==='dmg' && e.how==='ab').map(e=>e.u),victims);
  // The simulation can retarget at once while the visual cast is still playing.
  caster.target=outside;
  const before=structuredClone(battle.units),state=battle.R.state();
  hits.length=0;
  board.events(Object.freeze(list.map(Object.freeze)));
  assert(fx.active && f.acts.cast.isRunning());
  const flood=board.S.getObjectByName('TiamatFlood'),wave=board.S.getObjectByName('TiamatBreaker');
  assert(flood && wave && !wave.visible && !flood.visible);
  const root=f.body.getObjectByName('root');
  let streamed=false,broke=false;
  for(let frame=1;frame<=72/board.playbackRate;frame++){
    board.frame();
    const ticks=frame*board.playbackRate;
    if(ticks<24)assert(!hits.length && !wave.visible,'early impact');
    if(ticks===20){
      checkMesh(flood);
      const yaw=Math.atan2(tile.x-f.g.position.x,tile.z-f.g.position.z);
      assert(Math.cos(f.yaw-yaw)>.999,'retargeted the flood');
      assert(jaw.quaternion.angleTo(rest)>.1,'mouth stayed closed');
      assert(source.getWorldPosition(new T.Vector3()).distanceTo(origin)>.015,'stationary flood source');
      streamed=true;
    }
    if(ticks===26){
      checkMesh(wave);
      assert.deepEqual(hits,victims,'impact out of sync');
      assert.equal(wave.position.x,tile.x);
      assert.equal(wave.position.z,tile.z);
      broke=true;
    }
    assert(root.position.length()<1e-6 && source.matrixWorld.elements.every(Number.isFinite));
  }
  assert(streamed && broke && !fx.active && !wave.visible && !flood.visible);
  assert.deepEqual(hits,victims,'duplicated damage labels');
  assert.deepEqual(battle.units,before,'visuals mutated the simulation');
  assert.equal(battle.R.state(),state,'visuals consumed simulation randomness');

  // One contact per shot, even when the clip contains two bites.
  hits.length=0;
  const take=star===1?'attack':'attack3';
  f.takes=[take];
  board.events([{t:'atk',a:caster.uid,b:primary.uid,ranged:true},{t:'dmg',how:'atk',n:19,u:primary.uid}]);
  const contact=tiamatRelease(f.acts[take].getClip())+.212;
  for(let frame=1;frame<=66/board.playbackRate;frame++){
    board.frame();
    if(frame*board.playbackRate/40<contact)assert(!hits.length,'early basic attack');
  }
  assert.deepEqual(hits,[primary.uid],'basic attack contacts');

  // Reuse the same allocation on recast. The breaker stays on the original
  // tile even when the target travels during the wind-up.
  assert(fx.start([target]));
  target.g.position.x+=2;
  fx.update(.61);
  assert(wave.visible && wave.position.x===tile.x);
  assert(fx.start([target]));
  assert(!wave.visible && !flood.visible);
  fx.update(.61);
  assert(wave.visible && wave.position.x===target.g.position.x);
  target.g.position.copy(tile);
  f.dead=true;
  fx.update(.05);
  assert(!fx.active && !wave.visible && !flood.visible && !foam.visible);
  f.dead=false;
  board.still=true;
  board.events([cast]);
  fx.update(.61);
  assert(!fx.active && !wave.visible && !flood.visible,'reduced motion played the flood');
  board.still=false;
  assert(fx.start([target]));
  fx.update(.61);
  const resources=new Set([foam.geometry,foam.material,flood.geometry,flood.material,
    wave.geometry,wave.material,source.material,source.material.map]);
  for(const item of resources)item.addEventListener('dispose',()=>resources.delete(item));
  board.sync([]);
  assert(!resources.size && !foam.parent && !flood.parent && !wave.parent && !source.parent,
    'leaked Tiamat effects');
  assert.equal(board.pendingFX.length,0);
  board.endBattleLight();
  checkGallery(f,board.lite);
}
console.log('PASS Tiamat ranks, portraits, 14 clips, Primeval Sea timing, area, recast, both boards, gallery seeks and cleanup');
