// node tools/test-apep.mjs — run the actual rigs, simulation and board without a WebGL context.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {byId} from '../bestiary/js/data.js';
import {createBattle} from '../bestiary/js/sim.js';
import {rankForm,modelFile,promotionStar} from '../bestiary/js/rank-forms.js';
import {nightForm} from '../bestiary/js/nocturne-ranks.js';
import {painting,portrait} from '../bestiary/modes/js/portraits.js';
import {nocturneOffer} from '../bestiary/modes/js/agora/nocturne.js';

const base=new URL('../bestiary/',import.meta.url),id='apep';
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
  assert.equal(form.title,['The Fettered Viper','The Unbinding','The Eclipse'][star-1]);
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
  // Swallow the sun with one shielded enemy and two exposed enemies.
  // The shield absorbs damage but the blind still affects its owner.
  const enemies=[0,3,5].map(c=>({cid:'ifrit',star:1,c,r:night?4:3,items:[]}));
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
  for(const layer of ['Apep custom_keratin','Apep custom_scutes'])assert(layers.includes(layer),layer);
  for(const name of ['head','jaw','spine0'])assert(f.body.getObjectByName(name)?.isBone,name);
  for(const name of ['Lhead','Ljaw','Rhead','Rjaw','Ra']){
    assert.equal(!!f.body.getObjectByName(name)?.isBone,star===3,name);
  }
  for(const name of clips){
    const clip=f.acts[name].getClip();
    assert(clip.validate() && clip.duration>0,name);
    assert(!clip.tracks.some(t=>t.name.startsWith('root.')),'moving root in '+name);
  }
  const sun=f.body.getObjectByName('ApepSunfire');
  if(star===3)assert(sun?.visible && sun.parent.name==='Ra','missing solar core');
  const corona=f.body.getObjectByName('ApepEclipse');
  assert(corona?.parent===joint && !corona.visible,'eclipse before cast');
  battle.step(.05);
  const list=battle.events;
  assert(list.some(e=>e.t==='cast' && e.name==='Eclipse' && e.u===caster.uid));
  assert(list.some(e=>e.t==='block' && e.u===foes[0].uid));
  const targets=foes.slice(1).map(u=>u.uid);
  assert.deepEqual(list.filter(e=>e.t==='dmg' && e.how==='ab').map(e=>e.u),targets);
  for(const u of foes)assert(u.miss===byId[id].ab.miss && u.missT>0);
  const before=structuredClone(battle.units),state=battle.R.state();
  hits.length=0;
  board.events(Object.freeze(list.map(Object.freeze)));
  assert.equal(hits.length,0,'damage labels before contact');
  assert(f.eclipse.active && f.acts.cast.isRunning());
  let peak=0;
  for(let frame=0;frame<72/board.playbackRate;frame++){
    board.frame();
    if(corona.visible)peak=Math.max(peak,corona.material.opacity);
    assert(joint.position.length()<1e-6 && corona.matrixWorld.elements.every(Number.isFinite));
  }
  assert(peak>.90 && !corona.visible && !f.eclipse.active,'eclipse failed to peak and clear');
  assert.deepEqual(hits,targets,'missing or duplicated damage labels');
  assert.deepEqual(battle.units,before,'renderer changed the simulation');
  assert.equal(battle.R.state(),state,'renderer consumed a simulation draw');
  const fx=f.eclipse;
  const tg=foes.map(u=>board.byUid(u.uid));
  assert(fx.start(tg));
  fx.update(.21);
  f.dead=true;
  fx.update(.05);
  assert(!fx.active && !corona.visible,'eclipse survived death');
  f.dead=false;
  board.still=true;
  assert(!fx.start(tg));
  board.still=false;
  assert(fx.start(tg));
  fx.update(.21);
  const resources=new Set([corona.material,corona.material.map,sun.material,sun.material.map]);
  for(const item of resources)item.addEventListener('dispose',()=>resources.delete(item));
  board.sync([]);
  assert(!resources.size && !corona.parent && !sun.parent && !board.pendingFX.length,'leaked eclipse');
  board.endBattleLight();
}
console.log('PASS Apep ranks, paintings, portraits, 14 clips, Eclipse, blind and cleanup on both boards');
