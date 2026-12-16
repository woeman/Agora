// node tools/test-nasnas.mjs — exercise the simulation, both boards and real GLBs without WebGL.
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
const id='nasnas',loader=new GLTFLoader(),pending=[];
const clips='idle walk attack attack2 attack3 attack4 cast hit hit2 taunt display watch salute'.split(' ');
async function read(path){
  const bytes=readFileSync(new URL(path,root));
  assert(bytes.length<6000000,path);
  const gl=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  assert.deepEqual(new Set(gl.animations.map(c=>c.name)),new Set(clips));
  for(const clip of gl.animations){
    assert(clip.validate());
    assert(!clip.tracks.some(t=>t.name.startsWith('root.')),'animated base in '+clip.name);
  }
  const flame=gl.scene.getObjectsByProperty('isSkinnedMesh',true).find(m=>m.material.name.endsWith('Witchflame'));
  assert(flame?.material.emissiveIntensity>1 && 'Witchflame B' in flame.morphTargetDictionary);
  return gl;
}
const board=Object.assign(Object.create(Board.prototype),{
  arena:{update(){}},models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
  C:new T.PerspectiveCamera(),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:390,height:640})},
  R:{domElement:{height:640},render(s){s.updateMatrixWorld(true)}},
  clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},
  num(){},
  glyphs:()=>({A:new T.MeshBasicMaterial(),B:new T.MeshBasicMaterial(),top:new T.MeshBasicMaterial()}),
  loader:{load(path,ready){pending.push(read(path).then(ready))}}
});
board.C.position.set(0,9,7);board.C.lookAt(0,0,0);
const spec=(star,c,r)=>({cid:id,c,r,star,items:[]});
async function sync(battle,units=battle.units){
  board.sync(units.map(unit=>({...unit,key:'b'+unit.uid,unit,zone:'board'})),battle);
  while(pending.length)await Promise.all(pending.splice(0));
}
function advance(seconds){
  for(let i=0;i<Math.round(seconds*40/board.playbackRate);i++)board.frame();
}
const resin=()=>board.S.getObjectByName('Nasnas · Veil resin');
const flash=()=>board.S.getObjectByName('Other Half · flash')?.visible;
function checkResin(){
  const mesh=resin();
  assert(mesh?.visible && mesh.geometry.drawRange.count>0,'expected wet seams');
  assert(mesh.geometry.attributes.position.array.every(Number.isFinite));
}
assert.equal(promotionStar([1,1,2,2].map(star=>({cid:id,star})),id),3);
for(const star of [1,2,3]){
  const form=rankForm(id,star),path='ranks/nocturne/nasnas-'+star;
  assert(form && form===nightForm(id,star));
  assert.equal(modelFile(form.key),path+'.glb');
  assert.equal(modelFile(form.echoKey),path+'-echo.glb');
  assert.equal(readFileSync(new URL(form.image)).toString('ascii',8,12),'WEBP');
  for(const night of [false,true]){
    board.arena.nocturne=night;
    board.playbackRate=night?2:1;
    board.lite=star===2;
    const battle=createBattle([spec(star,3,4)],[spec(star,3,3)],42);
    const [u,rival]=battle.units;
    await sync(battle);
    const f=board.byUid(u.uid);
    assert.equal(f.modelKey,form.key);
    assert(f.nasRig && !f.nasEcho && f.acts.idle.isRunning());
    advance(.2);
    assert(!resin()?.visible && !f.nasLink);
    u.mana=u.maxMana;
    battle.step(.05);
    const clone=battle.units.find(v=>v.clone);
    assert.equal(clone.originUid,u.uid);
    assert.equal(clone.hp,Math.round(u.maxhp*.55));
    await sync(battle);
    const echo=board.byUid(clone.uid);
    assert(echo.nasEcho && echo.nasRig && echo.modelKey===form.echoKey);
    assert.equal(echo.headB.position.x,-f.headB.position.x);
    assert(echo.headB.getWorldScale(new T.Vector3()).x>0);
    const before=structuredClone(battle.units),state=battle.R.state();
    board.events(battle.events.splice(0));
    const link=f.nasLink;
    assert(link && link===echo.nasLink && !board.byUid(rival.uid).nasLink);
    advance(.55);
    assert(flash() && !resin()?.visible);
    advance(.25);
    checkResin();
    advance(1.6);
    assert(!flash());
    checkResin();
    assert(Math.abs(link.age-2.4)<1e-5);
    assert.deepEqual(battle.units,before);
    assert.equal(battle.R.state(),state);

    // Later casts deal damage and must not restart the split clock.
    u.mana=u.maxMana;
    battle.step(.05);
    assert(!battle.events.some(e=>e.t==='spawn'));
    board.events(battle.events.splice(0));
    assert(f.nasLink===link && link.age>2);
    const lost=night?f:echo;
    lost.unit.alive=false;
    board.events([{t:'die',u:lost.unit.uid}]);
    advance(1.5);
    assert(!lost.g.visible && !flash());
    checkResin();
    if(star===3){
      // Removing the fallen model must not dry out the survivor.
      await sync(battle,battle.units.filter(unit=>unit.alive));
      advance(.2);
      checkResin();
    }
    board.endBattleLight();
    assert(!f.nasLink && !echo.nasLink && !resin());
    board.sync([]);
  }
}

// The real clone spell falls back to damage if all adjacent cells are occupied.
const blocked=createBattle([spec(1,0,7),spec(1,1,7)],[spec(1,0,6),spec(1,1,6)],7);
blocked.units[0].mana=blocked.units[0].maxMana;
blocked.step(.05);
assert(blocked.events.some(e=>e.t==='cast') && !blocked.events.some(e=>e.t==='spawn'));
await sync(blocked);
board.events(blocked.events);
advance(1);
assert(!flash() && !resin()?.visible && !board.byUid(blocked.units[0].uid).nasLink);
board.sync([]);
console.log('PASS Nasnas · six rigs, three ranks, both boards, blocked and repeat casts, survival and cleanup');
