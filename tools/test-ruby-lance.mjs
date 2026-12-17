// node tools/test-ruby-lance.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {createBattle} from '../bestiary/js/sim.js';
import {CREATURES,isSkyborne} from '../bestiary/js/data.js';

const spec=(cid,c,r)=>({cid,c,r,star:1});
function setup(id='roc',reach=3){
  const b=createBattle([spec('bahamut',3,4)],[spec('humbaba',3,3),spec(id,4,4-reach)],37);
  const [bull,guard,foe]=b.units;
  guard.stun=foe.stun=15;
  guard.hp=foe.hp=10000;
  bull.target=guard;
  bull.mana=guard.mana=foe.mana=0;
  function spend(){
    bull.cd=0;
    b.events.length=0;
    b.step(.05);
    return b.events.find(e=>e.t==='atk'&&e.a===bull.uid);
  }
  return {b,bull,guard,foe,spend};
}
for(const id of [...CREATURES.filter(isSkyborne).map(x=>x.id),'mushussu','manticore']){
  const {b,bull,guard,foe,spend}=setup(id);
  const seed=b.R.state();
  for(let i=1;i<=6;i++){
    const e=spend();
    assert.equal(e.b,i%3?guard.uid:foe.uid,id);
    assert.equal(!!e.ruby,i%3===0);
    assert.equal(e.ranged,!!e.ruby);
    assert(!e.clash);
    assert.equal(bull.target,guard);
    assert.equal(b.events.filter(x=>x.t==='dmg'&&x.how==='atk').length,1);
    assert.equal(bull.mana,10*i*bull.manaMul);
    assert.equal(bull.range,1);
    assert.equal(b.R.state(),seed);
  }
}
for(const excluded of ['hidden','dead','out','taunt','ordinary','invulnerable']){
  const {bull,guard,foe,spend}=setup(excluded==='ordinary'?'karkadann':'huma',excluded==='out'?4:3);
  if(excluded==='dead')foe.alive=false;
  if(excluded==='hidden')foe.hidden=true;
  if(excluded==='invulnerable')foe.invulnerable=true;
  if(excluded==='taunt'){bull.taunt=guard;bull.tauntT=.8}
  spend();spend();
  const e=spend();
  assert.equal(e.b,guard.uid);assert(!e.ruby);
}
for(const defence of ['miss','dodge','block']){
  const {b,bull,foe,guard,spend}=setup();
  spend();spend();
  if(defence==='miss'){bull.miss=1;bull.missT=.08}
  if(defence==='dodge')foe.dodge=1;
  if(defence==='block')foe.shield=999;
  const hp=foe.hp;
  assert(spend().ruby);
  assert(b.events.some(e=>e.t===defence));assert.equal(foe.hp,hp);
  assert.equal(spend().b,guard.uid);assert.equal(spend().b,guard.uid);
  assert(spend().ruby);
}
{
  const {bull,guard,foe,spend}=setup();
  guard.orbiting=true;
  spend();spend();
  bull.mana=bull.maxMana;
  assert.equal(spend(),undefined);  // cast never spends the third attack
  assert.equal(spend().b,foe.uid);   // flier before circling ground foe
  foe.hidden=true;
  spend();spend();
  assert(spend().ruby);
}
console.log('Ruby Lance cadence, targeting, taunts, misses, shields and mana passed');

const root=new URL('../bestiary/',import.meta.url);
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  if(file)return {url:new URL('js/vendor/'+file,root).href,shortCircuit:true};
  return next(name,context);
}});
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>({width:1,height:1,blob});
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {mountRuby,fireRuby}=await import('../bestiary/js/ruby-lance.js');
const {skinClone}=await import('../bestiary/js/pose.js');
for(const star of [1,2,3]){
  const bytes=readFileSync(new URL(star===1?'models/bahamut.glb':'ranks/nocturne/bahamut-'+star+'.glb',root));
  const gl=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const actor=skinClone(gl.scene),mix=new T.AnimationMixer(actor);
  mix.clipAction(gl.animations.find(x=>x.name==='idle')).play();
  const a={g:actor,star,size:1,key:'source'}, b={g:new T.Group(),body:new T.Group(),key:'foe',size:1,air:{}};
  b.g.add(b.body);
  const chest=new T.Object3D();
  chest.name='chest';b.body.add(chest);
  const B={S:new T.Scene(),C:new T.PerspectiveCamera(),fx:[],figs:new Map([[a.key,a],[b.key,b]])};
  B.C.position.set(4,8,7);B.C.lookAt(0,0,0);
  B.S.add(actor,b.g);
  mountRuby(a,actor);
  assert(a.aimRuby && a.jewelB.parent.name==='bull_head');
  for(const miss of [false,true]){
    const delay=fireRuby(B,a,b,miss);
    const fx=B.fx.pop(),beam=fx.m.getObjectByName('Ruby Lance');
    let connected=0;
    for(let i=0;i<=60;i++){
      fx.t=i/60;
      mix.update(1/60);
      b.body.position.set(1.3*Math.sin(fx.t*4),1.8+.35*Math.cos(fx.t*10),3);
      fx.upd(fx);
      B.S.updateMatrixWorld(true);
      if(fx.t>=delay&&beam.visible){
        connected++;
        const impact=chest.getWorldPosition(new T.Vector3());
        const start=a.jewelB.getWorldPosition(new T.Vector3());
        const end=beam.localToWorld(new T.Vector3(1,0,0));
        assert(beam.position.distanceTo(start)<1e-5);
        assert(miss?end.distanceTo(impact)>.6:end.distanceTo(impact)<1e-5);
      }
    }
    assert(connected>15);
    fx.releaseRuby();assert.equal(a.rubyLock,null);B.S.remove(fx.m);
  }
}
console.log('Ruby Lance gem placement and moving target tracking passed at all three ranks');
