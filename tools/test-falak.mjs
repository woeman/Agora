// node tools/test-falak.mjs — run the actual rigs, simulation and board without a WebGL context.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {byId} from '../bestiary/js/data.js';
import {createBattle} from '../bestiary/js/sim.js';
import {rankForm,modelFile,promotionStar} from '../bestiary/js/rank-forms.js';
import {nightForm} from '../bestiary/js/nocturne-ranks.js';
import {painting,portrait} from '../bestiary/modes/js/portraits.js';
import {nocturneOffer} from '../bestiary/modes/js/agora/nocturne.js';

const base=new URL('../bestiary/',import.meta.url),id='falak';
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
const {Board}=await import('../bestiary/js/board.js');
const loader=new GLTFLoader(),pending=[],hits=[];
const board=Object.assign(Object.create(Board.prototype),{
  arena:{update(){}},models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
  C:new T.PerspectiveCamera(),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:390,height:640})},
  R:{domElement:{height:640},render(scene){scene.updateMatrixWorld(true)}},
  clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},
  num(f,text,kind){if(kind==='ab')hits.push(f.unit.uid)},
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
  assert.equal(form.title,['The Lure','The Abyssal Hunter','The Last Heaven'][star-1]);
  assert.equal(modelFile(form.key),star===1?'models/'+id+'.glb':'ranks/nocturne/'+name+'.glb');
  const card=nocturneOffer(byId[id],star),path='art/paintings/'+name+'.jpg';
  assert.equal(card,painting(byId[id],undefined,star));
  assert.equal(card,portrait(byId[id],undefined,star));
  assert(card.includes('/'+path) && card.includes('data-rank="'+star+'"'));
  assert(form.image.endsWith('/art/portraits/'+name+'.webp'));
  const jpg=readFileSync(new URL(path,base)),webp=readFileSync(new URL(form.image));
  assert.equal(jpg.readUInt16BE(),0xffd8);
  assert.equal(webp.toString('ascii',8,12),'WEBP');
  assert(!cards.some(x=>x.equals(jpg)) && !portraits.some(x=>x.equals(webp)),'repeated rank art');
  cards.push(jpg);portraits.push(webp);
}

for(const night of [false,true])for(const star of [1,2,3]){
  // A shielded neighbour, the primary victim, its other neighbour and
  // a fourth enemy outside Swallow the World's two-tile radius.
  const enemies=[2,3,4,0].map(c=>({cid:'ifrit',star:1,c,r:night?4:3,items:[]}));
  const side=[{cid:id,c:3,r:night?2:5,star,items:[]}];
  const battle=createBattle(night?enemies:side,night?side:enemies,213,{formation:night});
  const caster=battle.units.find(u=>u.cid===id),foes=battle.units.filter(u=>u!==caster);
  for(const u of battle.units)u.cd=u.moveCd=8;
  caster.mana=caster.maxMana;
  foes[0].shield=3500;
  board.arena.nocturne=night;
  board.playbackRate=star===2?2:1;
  board.lite=night;
  board.sync(battle.units.map(u=>({...u,key:'b'+u.uid,unit:u,zone:'board'})),battle);
  while(pending.length)await Promise.all(pending.splice(0));
  board.frame();
  const f=board.byUid(caster.uid),joint=f.body.getObjectByName('root');
  assert.equal(f.modelKey,rankForm(id,star).key);
  assert(joint?.isBone && joint.position.length()<1e-6);
  assert(!f.an && !f.froth,'legacy slither or froth on an articulated model');
  // The raised plates and the skin underneath must both deform with the rig.
  const layers=[];
  f.body.traverse(o=>{
    if(o.isSkinnedMesh && o.material.map && o.material.normalMap)layers.push(o.material.name);
  });
  for(const layer of ['Falak custom_keratin','Falak skin'])assert(layers.includes(layer),layer);
  const head=f.body.getObjectByName('head'),maw=star===3;
  const hinge=head.getObjectByName(maw?'petal0':'jaw');
  assert(head.isBone && hinge?.isBone && f.body.getObjectByName('spine0')?.isBone);
  if(maw)for(let i=0;i<7;i++)assert(head.getObjectByName('petal'+i)?.isBone);
  for(const name of clips){
    const clip=f.acts[name].getClip();
    assert(clip.validate() && clip.duration>0,name);
    assert(!clip.tracks.some(t=>t.name.startsWith('root.')),'moving root in '+name);
  }
  const fx=f.voidFx,source=fx.source,debris=head.getObjectByName('FalakDebris');
  const beacon=head.getObjectByName('beacon'),lure=head.getObjectByName('FalakLure');
  assert(source.parent===head && debris.parent===head && !debris.visible);
  if(maw){
    assert(!beacon && !lure && source.isMesh && source.name==='FalakVortex' && source.visible);
  }else{
    assert(beacon?.isBone && lure?.parent===beacon && lure.visible);
    assert.equal(source.name,'FalakThroat');
    assert(!source.visible);
  }
  const rest=hinge.quaternion.clone(),origin=(lure||source).getWorldPosition(new T.Vector3());
  battle.step(.05);
  const list=battle.events;
  const cast=list.find(e=>e.t==='cast' && e.name==='Swallow the World' && e.u===caster.uid);
  assert.equal(cast?.target,foes[1].uid,'lost primary target on impact');
  assert(list.some(e=>e.t==='block' && e.u===foes[0].uid));
  const targets=foes.slice(1,3).map(u=>u.uid);
  assert.deepEqual(list.filter(e=>e.t==='dmg' && e.how==='ab').map(e=>e.u),targets);
  assert(foes[0].stun>0 && foes[3].stun===0 && !list.some(e=>e.u===foes[3].uid));
  const before=structuredClone(battle.units),state=battle.R.state();
  hits.length=0;
  board.events(Object.freeze(list.map(Object.freeze)));
  assert(fx.active && f.acts.cast.isRunning());
  const rift=board.S.getObjectByName('FalakRift');
  const centre=board.byUid(targets[0]).g.position;
  assert(rift && rift.position.x===centre.x && rift.position.z===centre.z,'rift missed primary victim');
  let peak=0,moved=false,closed=false;
  for(let frame=0;frame<72/board.playbackRate;frame++){
    board.frame();
    // Contact is 600 ms after cast, at 40 fps before playback scaling.
    if((frame+1)*board.playbackRate<24)assert(!hits.length,'damage labels before contact');
    if(rift.visible)peak=Math.max(peak,rift.material.opacity);
    if(debris.visible && debris.material.opacity>.9){
      assert(source.visible && source.material.opacity>(maw?.9:.5));
      assert(debris.geometry.attributes.position.array.every(Number.isFinite));
      const pos=(lure||source).getWorldPosition(new T.Vector3());
      if(lure){
        assert(lure.scale.x>.90);
        assert(pos.distanceTo(beacon.getWorldPosition(new T.Vector3()))<1e-6);
      }
      if(hinge.quaternion.angleTo(rest)>.05 && pos.distanceTo(origin)>.02)moved=true;
    }
    if(maw && fx.active && !source.visible)closed=true;
    assert(joint.position.length()<1e-6 && source.matrixWorld.elements.every(Number.isFinite));
  }
  assert(moved && (!maw || closed),'cast failed to animate the bite or close the vortex');
  assert(peak>.90 && !rift.visible && !debris.visible && !fx.active,'rift failed to peak and clear');
  assert.deepEqual(hits,targets,'missing or duplicated damage labels');
  assert.deepEqual(battle.units,before,'renderer changed the simulation');
  assert.equal(battle.R.state(),state,'renderer consumed a simulation draw');
  // A later cast with no target may animate its mouth but must never reuse the old tile.
  board.events([{...cast,target:-1}]);
  assert(fx.active);
  fx.update(.42);
  assert(debris.visible && !rift.visible);
  const tg=targets.map(uid=>board.byUid(uid));
  assert(fx.start(tg));
  fx.update(.42);
  assert(rift.visible);
  f.dead=true;
  fx.update(.05);
  assert(!fx.active && !rift.visible && !debris.visible && !source.visible && !lure?.visible);
  f.dead=false;
  board.still=true;
  board.events([cast]);
  fx.update(.42);
  assert(!fx.active && !rift.visible && !debris.visible,'reduced motion played the vortex');
  board.still=false;
  assert(fx.start(tg));
  fx.update(.42);
  const resources=new Set([rift.geometry,rift.material,rift.material.map,debris.geometry,debris.material,
    source.material,source.material.map,maw?source.geometry:lure.material]);
  for(const item of resources)item.addEventListener('dispose',()=>resources.delete(item));
  board.sync([]);
  assert(!resources.size && !rift.parent && !debris.parent && !source.parent && !lure?.parent
    && !board.pendingFX.length,'leaked Falak effects');
  board.endBattleLight();
}
console.log('PASS Falak ranks, paintings, portraits, 14 clips, lure, vortex and cleanup on both boards');
