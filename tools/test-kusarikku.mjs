// node tools/test-kusarikku.mjs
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
const id='kusarikku';
assert.equal(promotionStar([1,1,2,2].map(star=>({cid:id,star})),id),3);

for(const night of [false,true]){
  board.arena.nocturne=night;
  if(night)board.battleLight=nocturneEffects(board.S,false);
  for(let star=1;star<=3;star++){
    const form=rankForm(id,star);
    assert.equal(form,nightForm(id,star));
    assert.equal(modelFile(form.key),'ranks/nocturne/'+id+'-'+star+'.glb');
    assert.equal(readFileSync(new URL(form.image)).toString('ascii',8,12),'WEBP');
    const battle=createBattle([{...spec(id,3,5),star}],[spec('ifrit',3,4)],42);
    const [u,v]=battle.units;
    u.target=v;
    await sync(battle);
    const f=board.byUid(u.uid), foe=board.byUid(v.uid);
    assert.equal(f.modelKey,form.key);
    assert.equal(Object.keys(f.acts).length,13);
    const dust=f.body.getObjectByName('Threshold dust');
    assert(dust);
    const root=f.body.getObjectByName('root'),bind=root.position.clone();
    const state=battle.R.state(),before=structuredClone(battle.units);
    for(const clip of ['attack','attack2','attack3','attack4','cast']){
      const cast=clip==='cast';
      f.takes=[clip];numbers.length=0;
      board.events([cast?{t:'cast',u:u.uid,name:'Bull Rush'}:{t:'atk',a:u.uid,b:v.uid},
        {t:'dmg',u:v.uid,n:83,how:cast?'ab':'atk'}]);
      assert.equal(f.active,f.acts[clip]);assert.equal(f.lunge,0);
      const duration=f.active.getClip().duration/f.active.getEffectiveTimeScale();
      const rate=board.playbackRate=star===2?2:1;
      const hit=Math.ceil(.595*duration*40/rate);
      let grit=false,lo=0,hi=0;
      const hips=f.body.getObjectByName('spine_01');
      for(let k=1;k<=hit+1;k++){
        board.frame();
        if(dust.visible)grit=true;
        lo=Math.min(lo,hips.position.z);hi=Math.max(hi,hips.position.z);
        assert(root.position.distanceTo(bind)<1e-6);
        if(k<hit)assert(!numbers.some(x=>String(x).includes('83')),clip+' early contact');
        if(k===hit){
          assert.equal(numbers.filter(x=>String(x).includes('83')).length,1);
          assert(Math.abs(f.body.position.z+f.bullStrike.extent-f.g.position.distanceTo(foe.g.position))<.27);
        }
      }
      assert(grit && hi-lo>1.3,clip+' run-up');
      advance(Math.ceil(.45*duration*40/rate));
      assert(!f.bullStrike && !dust.visible && !f.acts[clip].isRunning());
      assert(Math.abs(f.body.position.z)<1e-5);
    }
    assert.deepEqual(battle.units,before);assert.equal(battle.R.state(),state);
    board.playbackRate=1;
    board.events([{t:'cast',u:u.uid,name:'Bull Rush'},{t:'dmg',u:v.uid,n:60,how:'ab'}]);
    advance(4);
    board.events([{t:'atk',a:u.uid,b:v.uid},{t:'dmg',u:v.uid,n:34,how:'atk'}]);
    assert.equal(f.active,f.acts.cast,'a basic cut off Bull Rush');
    board.sync([]);assert(!dust.parent);
  }
}
console.log('PASS Kusarikku: three ranks, five running takes, both boards, 1x/2x, contact, recovery and cleanup');
