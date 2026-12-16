// node tools/test-zahhak.mjs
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
const loader=new GLTFLoader(),pending=[],numbers=[];
const board=Object.create(Board.prototype);
Object.assign(board,{
  arena:{nocturne:true,update(){}},models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
  C:new T.PerspectiveCamera(36),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:390,height:640})},
  R:{setSize(){},domElement:{height:720},render(s){s.updateMatrixWorld(true)}},
  clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},
  num(f,t){numbers.push(t)},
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
const {rankForm,promotionStar,modelFile}=await import('../bestiary/js/rank-forms.js');
const {nightForm}=await import('../bestiary/js/nocturne-ranks.js');
const {skinClone}=await import('../bestiary/js/pose.js');
const {winter}=await import('../bestiary/js/damavand.js');
const id='zahhak';
const clips='idle walk watch taunt display salute attack attack2 attack3 attack4 hit hit2 cast'.split(' ');
// Independent of the renderer. Peak forward reach in each authored take, in seconds.
const contact={attack:[.30,.30,.283],attack2:[.4,.4,.367],attack3:[.367,.367,.317],attack4:[.467,.50,.433]};
const at=o=>o.getWorldPosition(new T.Vector3());
const ember=sc=>sc.getObjectsByProperty('isMesh',true).find(o=>o.material?.name==='zahhak ember')?.material;

function checkRig(model,star){
  const sc=skinClone(model.scene.children[0]),mixer=new T.AnimationMixer(sc);
  assert(Math.abs(sc.rotation.y-T.MathUtils.degToRad(-12))<1e-6);
  const base=sc.getObjectByName('root'),bind=base.position.clone();
  const jaws=[0,1].map(i=>sc.getObjectByName('jaw'+i));
  const chains=['fetter0_14','fetter1_16'].map(name=>sc.getObjectByName(name));
  const peaks=[-Infinity,-Infinity],bites=[0,0],rise=[0,0];
  assert.deepEqual(new Set(model.clips.map(c=>c.name)),new Set(clips));
  for(const clip of model.clips){
    const cast=clip.name==='cast';
    if(cast)assert(Math.abs(clip.duration-1.6)<1e-5);
    const action=mixer.clipAction(clip).reset().play();
    action.paused=true;
    const floor=star===3?chains.map(o=>at(o).y):[];
    const frames=cast?48:8;
    for(let k=0;k<=frames;k++){
      action.time=clip.duration*k/frames;
      mixer.update(0);
      assert(base.position.distanceTo(bind)<1e-6,clip.name+' moved the base');
      if(!cast)continue;
      for(const [i,jaw] of jaws.entries()){
        const z=at(jaw).z;
        if(z>peaks[i]){peaks[i]=z;bites[i]=action.time}
        if(star===3)rise[i]=Math.max(rise[i],at(chains[i]).y-floor[i]);
      }
    }
    action.stop();
  }
  assert(Math.abs(bites[0]-.59)<.05 && Math.abs(bites[1]-.80)<.05,'cast strikes '+bites);
  if(star!==3)return;
  assert(rise.every(d=>d>.1),'both chains lift');
  const eye=ember(sc),cobra=sc.getObjectByName('snake1_4'),q=cobra.quaternion.clone();
  const target=new T.Group();target.position.set(3,1,4);
  const hem=sc.getObjectByName('cloth1_0'),rest=hem.scale.y;
  const fx=winter(sc,star,true,true);
  fx.update('idle',.2,target,.05);
  assert(fx.tracking && !q.equals(cobra.quaternion));
  fx.restoreAim();assert(q.equals(cobra.quaternion));
  fx.update('cast',.37,target,.05);assert(!fx.tracking);
  fx.update('cast',.5);assert(hem.scale.y<rest);
  fx.dispose();assert.equal(ember(sc),eye);assert.equal(hem.scale.y,rest);
}

assert.equal(promotionStar([1,1,2,2].map(star=>({cid:id,star})),id),3);
for(const night of [false,true]){
  board.arena.nocturne=night;
  if(night)board.battleLight=nocturneEffects(board.S,false);
  for(const star of [1,2,3]){
    const form=rankForm(id,star);
    assert.equal(form,nightForm(id,star));
    assert.equal(modelFile(form.key),'ranks/nocturne/zahhak-'+star+'.glb');
    assert.equal(readFileSync(new URL(form.image)).toString('ascii',8,12),'WEBP');
    const battle=createBattle([3,2].map(c=>({...spec(id,c,5),star})),[3,4,2].map(c=>spec('ifrit',c,4)),42);
    const [u,ally,...foes]=battle.units;
    u.target=foes[0];
    await sync(battle);
    const f=board.byUid(u.uid),peer=board.byUid(ally.uid);
    assert.equal(f.modelKey,form.key);
    if(!night)checkRig(board.models[form.key],star);
    const state=battle.R.state(),before=structuredClone(battle.units);
    const rate=board.playbackRate=night?2:1;
    const mist=f.body.getObjectByName('Damavand mist'),rain=f.body.getObjectByName('Venom');
    const other=peer.body.getObjectByName('Venom');
    assert(mist?.isPoints && rain?.isInstancedMesh && other!==rain);
    const eye=ember(f.body),neighbour=ember(peer.body);
    if(star===3)assert(eye && eye!==neighbour);
    for(const clip of ['attack','attack2','attack3','attack4','cast']){
      const cast=clip==='cast';
      const expected=cast?[.59,.80,.80]:[contact[clip][star-1]];
      f.takes=[cast?'attack':clip];numbers.length=0;
      const batch=[cast?{t:'cast',u:u.uid,name:'Shoulder Serpents'}:{t:'atk',a:u.uid,b:foes[0].uid},
        ...foes.slice(0,expected.length).map((v,i)=>({t:'dmg',u:v.uid,n:83+i,how:cast?'ab':'atk'}))];
      board.events(Object.freeze(batch.map(Object.freeze)));
      assert.equal(f.active,f.acts[clip]);
      let sprayed=false,lit=false;
      for(let k=1;k<=80/rate;k++){
        board.frame();
        // A follow-up swing during the wind-up cannot cancel either bite or start a lunge.
        if(cast && k===4){
          board.events([{t:'atk',a:u.uid,b:foes[0].uid},{t:'miss',u:foes[0].uid}]);
          assert(f.active===f.acts.cast && !(f.lunge>0),'interrupted cast');
        }
        for(const [i,time] of expected.entries()){
          const actual=numbers.includes((night?'−':'-')+(83+i)),elapsed=k*rate/40;
          // A scheduled callback may land on the frame after an exact multiple of dt.
          if(elapsed<time || elapsed>=time+rate/40)
            assert.equal(actual,elapsed>=time,clip+' target '+i+' at '+elapsed+'s');
        }
        assert(!other.visible,'casting affected the other king');
        if(rain.visible){
          assert(cast && mist.visible && rain.count>0);
          assert(rain.instanceMatrix.array.every(Number.isFinite));
          assert(mist.geometry.attributes.position.array.every(Number.isFinite));
          sprayed=true;
        }
        if(cast && star===3 && k*rate/40<.59 && eye.emissiveIntensity>neighbour.emissiveIntensity+1)lit=true;
      }
      if(star===3 && cast)assert(lit,'glare must precede first strike');
      assert.equal(sprayed,cast);
      assert(!rain.visible && !mist.visible && !f.acts[clip].isRunning());
      assert.deepEqual(numbers.filter(t=>/^[-−]/.test(t)).map(t=>t.slice(1)),cast?['83','84','85']:['83']);
    }
    assert.deepEqual(battle.units,before);assert.equal(battle.R.state(),state);
    const pending=new Set([rain,rain.geometry,rain.material,mist.geometry,mist.material,mist.material.map]);
    if(eye)pending.add(eye);
    for(const item of pending)item.addEventListener('dispose',()=>pending.delete(item));
    board.sync([]);
    assert(!rain.parent && !mist.parent && pending.size===0,'unreleased effects');
  }
  board.playbackRate=1;
  const key=rankForm(id,1).key,cache=board.models[key];
  board.models[key]={state:'none'};
  const fallback=createBattle([spec(id,3,5)],[spec('ifrit',3,4)],42);
  await sync(fallback);
  const original=board.byUid(fallback.units[0].uid);
  assert.equal(original.modelKey,id);assert(!original.body.getObjectByName('Venom'));
  board.sync([]);board.models[key]=cache;
}
console.log('PASS Zahhak · 39 clips, both boards, 1×/2×, contact timing, uninterrupted casts, chains, tracking, isolated eyes, venom, disposal and fallback');
