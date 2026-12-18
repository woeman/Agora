// node tools/test-jormungandr.mjs — run the actual rigs, simulation and board without a WebGL context.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {byId} from '../bestiary/js/data.js';
import {createBattle} from '../bestiary/js/sim.js';
import {rankForm,modelFile,promotionStar} from '../bestiary/js/rank-forms.js';
import {nightForm} from '../bestiary/js/nocturne-ranks.js';
import {painting,portrait} from '../bestiary/modes/js/portraits.js';
import {nocturneOffer} from '../bestiary/modes/js/agora/nocturne.js';

const base=new URL('../bestiary/',import.meta.url),id='jormungandr';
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

const clips=['idle','walk','watch','taunt','display','salute','attack','attack2','attack3','attack4','hit','hit2','cast'];
const cards=[],portraits=[];
for(const star of [1,2,3]){
  const owned=[[],[1,1],[1,1,2,2]][star-1].map(s=>({cid:id,star:s}));
  assert.equal(promotionStar(owned,id),star);
  const form=rankForm(id,star),name=id+'-'+star;
  assert.equal(form,nightForm(id,star));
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

const coilName='Jörmungandr • World Coil';
for(const night of [false,true])for(const star of [1,2,3]){
  // The outside shield must still be wrapped. At three stars the primary
  // target dies, so the renderer cannot rely on the caster's current target.
  const foe=(c,r=3)=>({cid:'ifrit',star:1,c,r:night?7-r:r,items:[]});
  const enemies=[foe(0),foe(3),foe(5),foe(3,1)];
  const side=[{cid:id,c:3,r:night?2:5,star,items:[]}];
  const battle=createBattle(night?enemies:side,night?side:enemies,213,{formation:night});
  const caster=battle.units.find(u=>u.cid===id);
  const [left,middle,right,other]=battle.units.filter(u=>u!==caster);
  for(const u of battle.units)u.cd=u.moveCd=8;
  caster.mana=caster.maxMana;
  left.shield=3500;
  board.arena.nocturne=night;
  board.playbackRate=star===2?2:1;
  board.sync(battle.units.map(u=>({...u,key:'b'+u.uid,unit:u,zone:'board'})),battle);
  while(pending.length)await Promise.all(pending.splice(0));
  board.frame();
  const f=board.byUid(caster.uid),joint=f.body.getObjectByName('root');
  assert.equal(f.modelKey,rankForm(id,star).key);
  assert(joint?.isBone && joint.position.length()<1e-6);
  for(const name of ['head','jaw','neck0','wake0'])assert(f.body.getObjectByName(name)?.isBone,name);
  for(const name of clips){
    const clip=f.acts[name].getClip();
    assert(clip.validate() && clip.duration>0,name);
    assert(!clip.tracks.some(t=>t.name.startsWith('root.')),'moving root in '+name);
  }
  const pool=board.S.getObjectByName('Jörmungandr • tidal wash '+star);
  const water=pool?.getObjectByName('Undertow and broken surf')?.geometry.attributes.position;
  assert(pool?.visible && water,'missing sea pool');
  const surface=water.array.slice();
  board.frame();board.frame();
  assert(!water.array.every((v,i)=>v===surface[i]),'frozen sea pool');
  const centre=board.byUid(left.uid).g.position.clone().lerp(board.byUid(right.uid).g.position,.5);
  battle.step(.05);
  const list=battle.events;
  assert(list.some(e=>e.t==='cast' && e.name==='World Coil' && e.u===caster.uid));
  assert(list.some(e=>e.t==='block' && e.u===left.uid));
  assert.deepEqual(list.filter(e=>e.t==='dmg' && e.how==='ab').map(e=>e.u),[middle.uid,right.uid]);
  assert(list.some(e=>e.t==='stun' && e.u===left.uid && e.s===1));
  assert(!list.some(e=>e.u===other.uid));
  const before=structuredClone(battle.units),state=battle.R.state();
  hits.length=0;
  board.events(Object.freeze(list.map(Object.freeze)));
  assert.equal(hits.length,0,'damage labels before contact');
  let seen=false,submerged=false,jaws=false;
  for(let frame=0;frame<80/board.playbackRate;frame++){
    board.frame();
    const coil=board.S.getObjectByName(coilName);
    if(!f.body.visible)submerged=true;
    if(coil?.visible && !jaws)coil.traverseVisible(mesh=>{
      if(mesh.isSkinnedMesh)jaws=true;
      if(mesh.isMesh)assert(mesh.geometry.attributes.position.array.every(Number.isFinite));
    });
    if(coil?.visible && !seen){
      seen=true;
      assert(Math.hypot(coil.position.x-centre.x,coil.position.z-centre.z)<1e-4,'coil missed the row');
    }
    assert(joint.position.length()<1e-6 && f.body.matrixWorld.elements.every(Number.isFinite));
  }
  assert(seen && submerged && jaws,'missing dive, coil or head');
  assert(f.body.visible && !board.S.getObjectByName(coilName),'caster failed to recover');
  assert.deepEqual(hits,[middle.uid,right.uid],'missing or duplicated damage labels');
  assert.deepEqual(battle.units,before,'renderer changed the simulation');
  assert.equal(battle.R.state(),state,'renderer consumed a simulation draw');
  board.sync([]);
  assert(!pool.parent && !board.pendingFX.length,'leftover pool or delayed effects');
  board.endBattleLight();
}
console.log('PASS Jörmungandr ranks, portraits, 13 clips, moving water and World Coil on both boards at 1× and 2×');
