// node tools/test-healing-feather.mjs
// Use the real simulation's recipient order, plus an airborne moving target.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const root=new URL('../bestiary/',import.meta.url);
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  if(file)return {url:new URL('js/vendor/'+file,root).href,shortCircuit:true};
  return next(name,context);
}});
const T=await import('three');
const {createBattle}=await import('../bestiary/js/sim.js');
const {healingFeather}=await import('../bestiary/js/healing-feather.js');
const spec=(cid,c,r)=>({cid,c,r,star:1,items:[]});
const battle=createBattle([spec('simurgh',3,4),spec('lamassu',2,4),spec('djinn',3,5),
  spec('karkadann',4,4)],[spec('humbaba',3,3)],61);
const [bird,first,second,extra,enemy]=battle.units;
for(const u of battle.units){u.cd=5;u.moveCd=5;u.mana=0}
for(const [i,u] of [first,second,bird,extra].entries())u.hp=Math.round(u.maxhp*(.3+i*.2));
bird.mana=bird.maxMana;
battle.step(.05);
const start=battle.events.findIndex(e=>e.t==='cast'&&e.u===bird.uid);
assert(start>=0);
const heals=Object.freeze(battle.events.slice(start+1,start+4).map(e=>Object.freeze(e)));
assert(heals.every(e=>e.t==='heal'&&e.n>0));
assert.deepEqual(heals.map(e=>e.u),[first.uid,second.uid,bird.uid]);
const before=structuredClone(battle.units),rng=battle.R.state();

function scene(star=1,lite=false){
  const figs=new Map(),S=new T.Scene(),C=new T.PerspectiveCamera();
  C.position.set(0,9,7);C.lookAt(0,0,0);
  for(const u of battle.units){
    const g=new T.Group(),body=new T.Group(),chest=new T.Object3D();
    chest.name='chest';body.add(chest);g.add(body);S.add(g);
    g.position.set(u.c,0,u.r);
    const air=u===bird||u===first;
    if(air)body.position.y=1.3;
    figs.set(u.uid,{g,body,star,air,size:1,key:u.uid,side:u.side,
      acts:{cast:{timeScale:1.2,getClip:()=>({duration:1.633})}}});
  }
  return {S,C,figs,lite,fx:[],byUid:uid=>figs.get(uid)};
}
const palettes=new Set();
let peak=0;
for(const lite of [true,false])for(const rank of [1,2,3]){
  const b=scene(rank,lite),timed=new Map();
  const targets=healingFeather(b,b.byUid(bird.uid),heals,timed);
  assert.deepEqual([...timed.keys()],heals);
  assert.deepEqual([...targets.keys()],heals.map(e=>b.byUid(e.u)));
  assert.deepEqual([...timed.values()],[...targets.values()]);
  const [a,c,d]=[...timed.values()];
  assert(Math.abs(a-(1.633/1.2*.255+.43))<1e-6&&a<c&&c<d);
  assert.equal(b.fx.length,1);
  const [fx]=b.fx,geo=fx.m.geometry,{position,color}=geo.attributes;
  assert.equal(fx.m.parent,b.S);
  for(let frame=1;frame/60<fx.life;frame++){
    b.byUid(first.uid).body.position.x=frame/60;
    fx.t=frame/60;fx.upd(fx);
    const count=geo.drawRange.count;
    assert(count>0&&count<=geo.index.count&&count%3===0);
    let n=0;
    for(let i=0;i<count;i++)n=Math.max(n,geo.index.array[i]+1);
    peak=Math.max(peak,n);
    assert(n<=position.count&&n<=color.count);
    assert(position.array.subarray(0,n*3).every(Number.isFinite));
    assert(color.array.subarray(0,n*4).every(x=>x>=0&&x<=1));
    if(frame===10)palettes.add(color.array.slice(0,3).join());
  }
  fx.t=fx.life+.01;fx.upd(fx);
  assert.equal(geo.drawRange.count,0);
  assert.equal(fx.m.visible,false);
}
assert.equal(palettes.size,3);

// Ignored events include a rival, a duplicate, the fourth target, and
// another ally's drain following the next action.
const fake=u=>({t:'heal',n:3,u:u.uid});
const b=scene(),caster=b.byUid(bird.uid);
b.still=true;
assert.equal(healingFeather(b,caster,heals).size,0);
assert.equal(b.fx.length,0);
b.still=false;
assert.equal(healingFeather(b,caster,[...heals,fake(extra)]).size,3);
const timed=new Map();
const targets=healingFeather(b,caster,[fake(enemy),heals[0],heals[0],{t:'atk'},fake(extra)],timed);
assert.deepEqual([...timed.keys()],[heals[0]]);
const ally=b.byUid(first.uid),fx=b.fx.at(-1);
fx.upd({t:.5});
caster.dead=true;
const positions=fx.m.geometry.attributes.position;
for(const x of [1,2]){
  ally.body.position.x=x;
  fx.upd({t:targets.get(ally)+.25});
  assert(fx.m.visible);
  assert(Math.abs(positions.getX(0)-ally.g.position.x-x)<1e-5);
}
b.figs.set(ally.key,{...ally});
fx.upd({t:targets.get(ally)+.3});
assert.equal(fx.m.visible,false);
assert.deepEqual(battle.units,before);
assert.equal(battle.R.state(),rng);
console.log('Healing Feather passed all ranks and both detail levels. Peak vertices:',peak);
