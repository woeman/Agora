// node tools/test-nocturne-combat.mjs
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
const {spells}=await import('../bestiary/js/nocturne-combat.js');
const {nocturneEffects}=await import('../bestiary/js/nocturne-effects.js');
const {RIGGED}=await import('../bestiary/js/roster.js');
const ids=[...RIGGED].filter(id=>!id.startsWith('ph-'));
assert.deepEqual(Object.keys(spells).sort(),ids.sort());
let seed=317;
Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
const loader=new GLTFLoader(),pending=[],numbers=[],contacts=[];
const board=Object.create(Board.prototype);
Object.assign(board,{
  arena:{nocturne:true,update(){}},models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
  C:new T.PerspectiveCamera(),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:1280,height:720})},
  R:{domElement:{height:720},render(s){s.updateMatrixWorld(true)}},
  clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},
  num(f,t,c){numbers.push(c==='crit'?'crit '+t:t)},onContact(e,critical){contacts.push([e.t,critical,e.u])},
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
function valid(){
  let count=0;
  for(const m of board.battleLight.group.children){
    if(!m.visible||!m.isMesh)continue;
    const geo=m.geometry,end=geo.drawRange.count;
    assert(end<=geo.index.count&&end%6===0);
    const data=geo.attributes.position.data;
    assert(data.array.subarray(0,end/6*44).every(Number.isFinite),'nonfinite vertex');
    count+=end;
  }
  return count;
}
board.battleLight=nocturneEffects(board.S,false);
for(const cid of ids){
  const a=spec(cid,3,4);
  const battle=createBattle([a,spec('lamassu',2,4)],[spec('humbaba',3,3),spec('pazuzu',2,3),spec('ghoul',4,3)],61);
  const [f,ally]=battle.units;ally.hp-=230;
  for(const u of battle.units){u.cd=5;u.moveCd=5;u.mana=0}
  f.mana=f.maxMana;
  await sync(battle);
  assert(board.byUid(f.uid).acts?.idle,'missing idle for '+cid);
  battle.step(.05);
  const list=battle.events.splice(0);
  assert(list.some(e=>e.t==='cast'&&e.u===f.uid),'no cast from '+cid);
  if(battle.units.length>5)await sync(battle);
  const before=structuredClone(battle.units),state=battle.R.state();
  board.events(Object.freeze(list.map(x=>Object.freeze(x))));
  const expected={tiamat:'TiamatBreaker',falak:'FalakRift',apep:'ApepEclipse',humbaba:'Seven Auras',fafnir:'Hoard Fire',peri:'Bright Wings',kraken:'Deep Grasp',pazuzu:'West Wind'}[cid];
  const figure=board.byUid(f.uid);
  const parent=cid==='falak'||cid==='tiamat'?board.S:figure.g;
  let peak=0,seen=false;
  for(let k=0;k<40;k++){
    board.frame();peak=Math.max(peak,valid());
    if(expected){
      const spell=parent.getObjectByName(expected);
      if(cid==='fafnir' && spell?.visible)seen=true;
      if((cid==='apep'||cid==='falak'||cid==='tiamat') && spell?.visible && spell.material.opacity>.5)seen=true;
      if(spell)for(const mesh of spell.children){
        if(cid==='humbaba' && mesh.name==='Rising basalt' &&
          new T.Matrix4().fromArray(mesh.instanceMatrix.array).getMaxScaleOnAxis()>.05)seen=true;
        if(cid==='peri' && mesh.name==='Moonlight' && mesh.material.opacity>.5)seen=true;
        const {position,color}=mesh.geometry.attributes;
        assert(position.array.every(Number.isFinite),cid+' cast vertices');
        if(mesh.isInstancedMesh)assert(mesh.instanceMatrix.array.every(Number.isFinite));
        if(color?.itemSize===4){
          assert(color.array.every(Number.isFinite),cid+' cast colours');
          if(!seen)seen=color.array.some((v,i)=>i%4===3&&v>.05);
        }
      }
    }
    if(k===12){
      const time=board.clock.elapsedTime;
      const n=valid();
      board.C.position.set(-4,3,6);board.C.lookAt(0,0,0);
      board.paintFrame();assert.equal(valid(),n);assert.equal(board.clock.elapsedTime,time);
    }
  }
  if(cid==='nasnas')assert(board.S.getObjectByName('Nasnas · Veil resin')?.visible,'missing split residue');
  else if(expected)assert(seen,expected+' never appeared');
  else assert(peak>0,cid);
  assert.deepEqual(battle.units,before,'presentation mutated simulation for '+cid);
  assert.equal(battle.R.state(),state,'presentation consumed simulation randomness');
  board.sync([]);
  if(expected)assert(!parent.getObjectByName(expected),'cast survived removal');
  assert.equal(valid(),0);assert.equal(board.pendingFX.length,0);
  assert(board.battleLight.group.children.every(x=>!x.isPointLight||!x.intensity));
}
console.log('PASS',ids.length,'rigs and casts, finite batched geometry, paused repaint, immutable events and cleanup');
// Promotions use the same figures and timeline as the planning comparison.
const {nightForm}=await import('../bestiary/js/nocturne-ranks.js');
const {rankForm,promotionStar}=await import('../bestiary/js/rank-forms.js');
const variants=ids.filter(id=>nightForm(id)||rankForm(id));
assert.equal(variants.length,28);
assert(variants.includes('tiamat'));
assert(variants.includes('falak'));
assert(variants.includes('apep'));
assert(variants.includes('jormungandr'));
assert(variants.includes('anzu'));
assert(variants.includes('garuda'));
assert(variants.includes('whitediv'));
const jinn=['marid','djinn','ifrit'];
for(const cid of jinn)assert(variants.includes(cid));
const plumage={roc:'TONGUE',huma:'RAIN',simurgh:'PRISM'};
function checkBird(f){
  const eyes=f.body.getObjectByName('Living irises');
  assert(eyes?.parent?.isBone && eyes.material.uniforms.skyTime.value>0,f.cid+' eye flames '+f.star);
  if(f.cid==='simurgh'){
    assert.equal(eyes.parent.name,'head');
    let iris;
    f.body.traverse(o=>{if(o.material?.name==='Simurgh aqua')iris=o});
    assert.deepEqual(eyes.material.uniforms.colour.value.toArray(),iris.material.emissive.toArray());
    assert(f.acts.flight&&f.acts.flight.loop===T.LoopRepeat);
    assert(f.acts.idle.isRunning()&&!f.acts.flight.isRunning(),'flight in planning');
    assert(!f.body.getObjectByName('Peacock aureole'),'detached tail disc');
  }
  const effect=f.body.getObjectByName(plumage[f.cid]);
  assert.equal(!!effect,f.star===3,f.cid+' plumage '+f.star);
  if(effect){
    const anchors=effect.geometry.attributes.source.array;
    assert(anchors.every(Number.isFinite)&&anchors.some(v=>v!==0),f.cid+' plume anchors');
  }
}
for(const cid of Object.keys(plumage))assert(variants.includes(cid));
assert(variants.includes('ghoul'));
assert(variants.includes('nasnas'));
assert(variants.includes('zahhak'));
assert(variants.includes('fafnir'));
assert(variants.includes('manticore'));
assert(variants.includes('kusarikku'));
const lineup=cid=>[1,2,3].map(star=>({cid,key:'rank'+star,side:'A',star,c:star*2-1,r:4,zone:'board'}));
async function loaded(){while(pending.length)await Promise.all(pending.splice(0))}
for(const cid of ids){
  const owned=[1,1,2,2].map(star=>({cid,star}));
  assert.equal(promotionStar(owned,cid,true),3);
  assert.equal(promotionStar(owned,cid),rankForm(cid)?3:1);
  const rows=lineup(cid);
  board.sync(rows);
  await loaded();
  advance(3);
  const figs=[...board.figs.values()];
  assert.equal(new Set(figs.map(f=>f.modelKey)).size,variants.includes(cid)?3:1,cid);
  const shared=new Set();
  for(const f of figs){
    const form=nightForm(cid,f.star)||rankForm(cid,f.star);
    assert.equal(f.modelKey,form?.key||cid);
    assert(f.acts?.idle,cid+' '+f.star);
    if(plumage[cid])checkBird(f);
    if(cid==='whitediv'){
      const light=f.body.getObjectByName('Violet Dominion');
      assert(light?.parent?.isBone && light.parent.name==='root');
      const geo=light.geometry, rest=geo.drawRange.count;
      assert(rest>0 && !shared.has(geo));
      shared.add(geo);
      assert.equal(!!f.acts.cast,f.star>1);
      if(f.star>1){
        f.performance.update(f.acts.cast.getClip().name,.41);
        assert(geo.drawRange.count>rest,'no charge at rank '+f.star);
        f.performance.update(f.acts.cast.getClip().name,.68);
        assert(geo.drawRange.count>rest,'no impact at rank '+f.star);
      }
      for(const a of Object.values(geo.attributes))assert(a.array.every(Number.isFinite));
      f.performance.update('death',1);
      assert.equal(geo.drawRange.count,0);
    }
    if(cid==='anzu'){
      const book=f.body.getObjectByName('book'),seal=f.body.getObjectByName('seal');
      const light=f.body.getObjectByName('Stolen Tablet light');
      assert(book?.isBone && seal?.isBone && f.acts?.catch && f.acts?.miss);
      assert(light && !shared.has(light.material));
      shared.add(light.material);
      const u=light.material.uniforms;
      assert.equal(u.joints.value[0],book.matrixWorld);
      assert.equal(u.joints.value[1],seal.matrixWorld);
      assert(Math.abs(f.acts.cast.getClip().duration/f.acts.cast.timeScale-.84)<.001);
      if(f.star===2)assert(u.joints.value.includes(f.body.getObjectByName('wing_L_4').matrixWorld));
      if(f.star===3)assert(u.joints.value.includes(f.body.getObjectByName('eclipse').matrixWorld));
      f.performance.update('cast',.59);
      assert.equal(u.charge.value,1);
      assert.equal(u.flash.value,1);
      f.performance.update('idle',.5);
      assert.equal(u.charge.value,0);
    }
    if(cid==='garuda'){
      const fire=f.body.getObjectByName('Fire on the primaries');
      assert.equal(fire?.geometry.attributes.position.count ?? 0,[0,24,136][f.star-1]);
      if(fire){
        const joints=fire.material.uniforms.joints.value;
        assert(joints.includes(f.body.getObjectByName('wing_L_4').matrixWorld));
        assert(joints.includes(f.body.getObjectByName('wing_R_4').matrixWorld));
      }
    }
    const bounds=new T.Box3().setFromObject(f.body);
    assert(!bounds.isEmpty()&&Number.isFinite(bounds.max.y),cid+' bounds');
    if(cid==='kraken'){
      const water=f.g.getObjectByName('Run of foam');
      assert(water&&!f.ink);
      const {position,color}=water.geometry.attributes, prior=position.array.slice();
      assert(color.array.some((v,i)=>i%4===0&&v>.65&&color.array[i+3]>.6),'missing whitewater');
      advance(2);
      assert(position.array.every(Number.isFinite)&&position.array.some((v,i)=>v!==prior[i]),'frozen tide');
    }
    f.performance?.update('taunt',.42);
    f.performance?.update('walk',.55);
    f.performance?.update('attack',.5);
    if(!form){
      const materials=new Set();
      f.body.traverse(o=>{if(o.isMesh&&o.material?.isMeshStandardMaterial)materials.add(o.material)});
      assert(materials.size>0,cid);
      for(const mat of materials){
        assert(!shared.has(mat),'rank material leaked '+cid);
        shared.add(mat);
        if(f.star>1){
          const shader={fragmentShader:T.ShaderLib.standard.fragmentShader,vertexShader:T.ShaderLib.standard.vertexShader,uniforms:{}};
          mat.onBeforeCompile(shader);
          assert(shader.fragmentShader.includes('outgoingLight += vec3('),cid+' '+mat.name);
        }
      }
    }
    if(f.star>1)board.promote(f);
  }
  advance(8);assert(valid()>0);
  advance(62);assert.equal(valid(),0);
  board.sync([]);
}
console.log('PASS',3*ids.length,'ranked rigs,',variants.length,'distinct lineages, isolated materials and finite promotion geometry');
// The updated champions share their ranks with Classic and the Gallery.
for(const cid of ['mushussu','karkadann','bahamut','garuda','anzu','whitediv','humbaba','jormungandr','apep','falak','tiamat']){
  const appearance=lineup(cid);
  board.sync(appearance);await loaded();
  for(const night of [false,true]){
    board.arena.nocturne=night;board.sync(appearance);await loaded();
    for(const f of board.figs.values()){
      const form=nightForm(cid,f.star);
      assert.equal(f.modelKey,form.key);
      assert.equal(rankForm(cid,f.star),form);
      if(cid!=='humbaba'){
        assert.equal(f.acts.idle.getClip().name,'idle');
        assert(f.acts.attack);
        assert.equal(!!f.acts.cast,cid!=='whitediv'||f.star>1);
        continue;
      }
      f.performance.update('taunt',.46);
      assert.equal(f.g.getObjectByName('Seven terrors').count,7);
      f.combat.update(0,'cast',.71);
      const basalt=f.g.getObjectByName('Rising basalt'),shoots=f.g.getObjectByName('Cedar shoots');
      const size=m=>new T.Matrix4().fromArray(m.instanceMatrix.array).getMaxScaleOnAxis();
      assert(size(basalt)<.001);
      f.combat.update(0,'cast',1.01);
      assert(size(basalt)>.05 && size(shoots)>.035);
      f.combat.update(0,'cast',.32);
      assert(size(basalt)<.001 && size(shoots)<.001);
      f.combat.update(0,'idle',0);
      assert(!f.g.getObjectByName('Seven Auras'));
    }
  }
  board.sync([]);
}
const failed=nightForm('pazuzu',3).key;
const before=board.models[failed];
board.models[failed]={state:'none'};
board.sync([lineup('pazuzu')[2]]);
assert.equal(board.figs.get('rank3').modelKey,'pazuzu');
board.models[failed]=before;
board.sync([]);

// The shared ranks must also load on the classic board.
board.arena.nocturne=false;
for(const cid of ['humbaba','kraken','pazuzu','peri','lamassu','fafnir',...Object.keys(plumage),...jinn]){
  board.sync(lineup(cid));await loaded();advance(2);
  for(const f of board.figs.values()){
    assert.equal(f.modelKey,nightForm(cid,f.star).key);
    if(plumage[cid])checkBird(f);
    else if(jinn.includes(cid))assert(f.jinn);
    else assert(f.combat);
    for(const name of ['attack','attack2','attack3','attack4','cast'])assert(f.acts[name],cid+' '+name);
  }
  board.sync([]);
}
// Exercise the real attack events. Only the visual body should leave its tile.
for(const night of [false,true])for(const [cid,enemy] of [
  ['roc','karkadann'],['huma','karkadann'],['simurgh','karkadann'],['lamassu','karkadann']
]){
  board.arena.nocturne=night;
  const melee=cid==='roc'||cid==='lamassu';
  const duel=createBattle([{...spec(cid,3,4),star:3}],[spec(enemy,3,melee?3:1)],73);
  const [u,v]=duel.units;
  if(cid==='lamassu')assert(u.d.kinds.includes('guardian') && !u.d.kinds.includes('winged'));
  u.cd=0;v.cd=v.moveCd=5;
  await sync(duel);
  const f=board.byUid(u.uid),anchor=f.g.position.clone(),target=board.byUid(v.uid);
  // Altitude oscillates with a different phase for each unit.
  advance(32);
  let peak=0;
  for(let i=0;i<36;i++){board.frame();peak=Math.max(peak,f.body.position.y)}
  assert(f.air && peak>.8 && f.body.position.y>.6,cid+' takeoff');
  if(cid==='simurgh'){
    assert(f.acts.flight.isRunning()&&!f.acts.idle.isRunning(),'idle in combat');
    assert.equal(f.air.stroke.length,0,'double wing stroke');
    const primary=f.body.getObjectByName('primary_L_01');
    const before=primary.quaternion.clone();
    advance(8);
    assert(primary.quaternion.angleTo(before)>.001,'frozen primary');
  }
  assert(!target.air);
  duel.step(.05);
  const events=duel.events.splice(0);
  assert(events.some(e=>e.t==='atk'&&e.a===u.uid&&e.b===v.uid&&e.ranged===!melee));
  const units=structuredClone(duel.units),seedState=duel.R.state();
  board.events(events);
  const p=new T.Vector3(),q=new T.Vector3(),matrix=new T.Matrix4();
  let low=Infinity,shot=false,miss=Infinity;
  for(let i=0;i<56;i++){
    board.frame();
    low=Math.min(low,f.body.position.y);
    assert(f.g.position.distanceTo(anchor)<.001);
    const bolt=board.fx.find(x=>x.kind==='gen'&&x.m?.name==='Sky quill'&&x.m.visible);
    if(bolt){
      shot=true;
      assert(bolt.m.instanceMatrix.array.every(Number.isFinite));
      bolt.m.getMatrixAt(0,matrix);
      p.setFromMatrixPosition(matrix);
    }else if(melee && f.body.position.y<.8)f.body.getWorldPosition(p);
    else continue;
    target.body.getWorldPosition(q);
    miss=Math.min(miss,Math.hypot(p.x-q.x,p.z-q.z));
  }
  assert.equal(shot,!melee,cid+' projectile');
  assert(miss<(melee?f.size:.4),cid+' attack missed '+enemy);
  if(melee)assert(low<.8 && low<peak-.25,cid+' did not dive');
  assert.deepEqual(duel.units,units);
  assert.equal(duel.R.state(),seedState);
  board.sync([{...spec(cid,u.c,u.r),key:f.key,star:3,side:u.side,zone:'board'}]);
  advance(3);
  assert.equal(board.figs.get(f.key),f);
  assert(!f.air && f.body.position.distanceTo(new T.Vector3(0,.1,0))<.02,cid+' planning pose');
  assert(!board.S.getObjectByName('Sky quill'));
  board.sync([]);
}
console.log('PASS eye flames, rank effects, takeoff, dives, shots, tile anchors and return to planning in both arenas');

// A single pass, simultaneous attacks and a late reply must all meet in the air.
for(const night of [false,true])for(const [cid,enemy,reply] of [
  ['huma','roc',null],['roc','huma',0],['lamassu','huma',11],['huma','lamassu',6],['simurgh','huma',14]
]){
  board.arena.nocturne=night;
  const duel=createBattle([spec(cid,3,4)],[spec(enemy,3,3)],73);
  const [u,v]=duel.units;
  u.cd=0;v.cd=reply===0?0:5;
  await sync(duel);advance(96);
  const pair=[board.byUid(u.uid),board.byUid(v.uid)];
  const previous=pair.map(f=>f.body.getWorldPosition(new T.Vector3()));
  const sparks=new Set(),p=new T.Vector3();
  let units,rng;
  for(let i=0;i<78;i++){
    if(i===0||i===reply){
      if(i)v.cd=0;
      duel.step(.05);
      const events=duel.events.splice(0);
      const attacks=events.filter(e=>e.t==='atk');
      assert.equal(attacks.length,reply===0?2:1);
      assert(attacks.every(e=>e.clash && !e.ranged));
      units=structuredClone(duel.units);rng=duel.R.state();
      board.events(events);
    }
    board.frame();
    pair.forEach((f,j)=>{
      f.body.getWorldPosition(p);
      assert(f.air && p.y>.8 && !f.unit.stun && f.g.position.distanceTo(f.to)<.001,f.cid+' left the sky');
      assert(p.distanceTo(previous[j])<.75,f.cid+' jumped during intercept');
      previous[j].copy(p);
    });
    for(const {m} of board.fx){
      assert.notEqual(m?.name,'Sky quill');
      if(m?.name!=='Sky clash'||sparks.has(m))continue;
      sparks.add(m);
      const gap=previous[0].distanceTo(previous[1]);
      assert(gap>.3 && gap<1 && m.position.y>1 && m.instanceMatrix.array.every(Number.isFinite),'air contact');
    }
    assert.deepEqual(duel.units,units);
    assert.equal(duel.R.state(),rng);
  }
  assert.equal(sparks.size,reply===null?1:2);
  assert([...sparks].every(m=>!m.parent));
  board.sync([]);
  assert(!board.fx.length && !board.pendingFX.length && !valid());
}
console.log('PASS airborne contact, staggered replies, one-sided passes and Lamassu in both arenas');

// Exercise actual mixer poses at the existing contact times. A dodge and
// a missed attack have different owners, and neither should get a hit spark.
for(const night of [false,true]){
  board.arena.nocturne=night;
  const match=async(cid,enemy)=>{
    const battle=createBattle([{...spec(cid,4,5),star:3}],[{...spec(enemy,2,2),star:3}],62);
    await sync(battle);advance(124);
    return battle.units.map(u=>board.byUid(u.uid));
  };
  const [roc,prey]=await match('roc','humbaba');
  let rushes=0;
  board.onRocDive=()=>rushes++;
  const wing=roc.air.stroke.find(x=>x.i===1).node;
  const spread=wing.quaternion.clone();
  advance(14);
  assert(spread.angleTo(wing.quaternion)<.01,'flapping during glide');
  const cast=[{t:'cast',u:roc.unit.uid,target:prey.unit.uid,name:'Elephant Hunter'},
    {t:'dmg',u:prey.unit.uid,how:'ab',n:320}];
  board.events(cast);
  assert.equal(roc.air.strike.delay,.91);
  advance(12); // 300ms, the last frame before the wings start folding
  assert.equal(rushes,0);
  assert(roc.body.position.y>1.6 && spread.angleTo(wing.quaternion)<.02,'glide cut short');
  advance(12);
  assert.equal(rushes,1);
  assert(roc.body.rotation.x>.85 && spread.angleTo(wing.quaternion)>.55,'no folded stoop');
  advance(13);
  assert(roc.body.position.y<.8 && roc.body.rotation.x<0,'talons should lead on impact');
  advance(36);
  assert(!roc.air.strike && roc.body.position.y>1.5);
  board.events(cast);
  board.sync([]);
  advance(18);
  assert.equal(rushes,1,'a cancelled drop made noise in the next round');
  delete board.onRocDive;

  const swipe=(a,b)=>({t:'atk',a:a.unit.uid,b:b.unit.uid,clash:true,ranged:false});
  for(const dodge of [false,true]){
    const [a,b]=await match('roc','huma');
    board.events([swipe(a,b),dodge?{t:'dodge',u:b.unit.uid}:{t:'miss',u:a.unit.uid}]);
    advance(Math.ceil(40*a.air.strike.delay));
    assert.equal(!!b.air.slip,dodge);
    if(dodge){
      assert(Math.abs(b.air.slip.roll)>.95);
      const p=a.body.getWorldPosition(new T.Vector3()),q=b.body.getWorldPosition(new T.Vector3());
      assert(p.distanceTo(q)>1,'evasion read as contact');
    }
    assert(!board.S.getObjectByName('Sky clash'));
    advance(44);assert(!b.air.slip);
    board.sync([]);
  }
  const [a,b]=await match('simurgh','huma');
  const hit=(a,b)=>[swipe(a,b),{t:'dmg',u:b.unit.uid,how:'atk',n:65}];
  const before=structuredClone(board.battle.units);
  board.events(hit(a,b));advance(2);board.events(hit(b,a));
  const wake=board.S.getObjectByName('Prism wake');
  assert.equal(wake.children.length,2);
  assert(a.air.strike.grip&&b.air.strike.grip);
  const source=a.body.getObjectByProperty('isSkinnedMesh',true);
  let disposed=0;
  for(const m of wake.children){
    assert.equal(m.geometry,source.geometry);
    assert.equal(m.skeleton,source.skeleton);
    m.material.addEventListener('dispose',()=>disposed++);
  }
  advance(Math.ceil(40*a.air.strike.delay));
  assert.equal(disposed,2);assert(!wake.parent);
  advance(6);
  assert(Math.abs(a.air.strike.turn)>.1 && a.air.strike.turn===b.air.strike.turn);
  advance(48);
  assert(!a.air.strike && !b.air.strike);
  assert.deepEqual(board.battle.units,before);
  const lite=board.lite;
  board.lite=true;
  board.events(hit(a,b));
  assert(!board.S.getObjectByName('Prism wake'));
  board.lite=lite;
  board.sync([]);
}
console.log('PASS silent glide, folded dive, evasions, talon lock and prism cleanup in both arenas');

// Hold the combat clock after acquisition to isolate the flight path from tile movement.
for(const night of [false,true]){
  board.arena.nocturne=night;
  const duel=createBattle(
    [spec('roc',1,4),spec('huma',3,6),spec('simurgh',5,7),spec('karkadann',5,4)],
    [spec('pazuzu',0,1),spec('peri',3,2),spec('garuda',5,3),spec('humbaba',1,3),spec('anzu',2,1)],76);
  for(const u of duel.units){u.cd=u.moveCd=20;u.mana=0}
  duel.step(.05);
  const units=structuredClone(duel.units),rng=duel.R.state();
  await sync(duel);
  const tracks=[...board.figs.values()].map(f=>({f,bounds:new T.Box3(),anchor:f.to.clone()}));
  const p=new T.Vector3();
  board.playbackRate=2;
  // At 2x each board frame spans 50 ms. Watch the first downstroke
  // from both ends of the court, including the rear corner.
  const forward=new T.Vector3(),inward=new T.Vector3();
  advance(5);
  for(let i=6;i<=8;i++){
    board.frame();
    for(const {f,anchor} of tracks){
      if(f.cid==='humbaba'||f.cid==='karkadann'||f.cid==='anzu')continue;
      const side=f.side==='A'?1:-1;
      f.body.getWorldPosition(p);
      f.body.getWorldDirection(forward).setY(0).normalize();
      inward.set(-p.x,0,-side*1.25-p.z).normalize();
      assert(p.y>.9 && inward.dot(forward)>.89,f.cid+' should rise facing the fight');
      if(i===6 && Math.abs(anchor.z)<1)
        assert((p.z-anchor.z)*side>.1,f.cid+' should push back off the front line');
    }
  }
  advance(20);
  // Even the fast fliers should still be watching a real opponent 1.4s
  // into a held opening. No target or move is written to the simulation.
  for(const {f} of tracks)if(f.air){
    const mark=board.byUid(f.unit.target?.uid) || f.air.mark;
    assert(mark && mark.side!==f.side);
    f.body.getWorldPosition(p);
    f.body.getWorldDirection(forward).setY(0).normalize();
    inward.subVectors(mark.g.position,p).setY(0).normalize();
    assert(inward.dot(forward)>.92,f.cid+' turned its back on the fight');
  }
  let spread=0;
  for(let i=0;i<240;i++){
    board.frame();
    const cells=new Set();
    for(const {f,bounds,anchor} of tracks){
      assert(f.g.position.distanceTo(anchor)<.001,f.cid+' moving plinth');
      if(f.cid==='humbaba'||f.cid==='karkadann'||f.cid==='anzu'){assert(!f.air);continue}
      assert(f.air && f.body.matrixWorld.elements.every(Number.isFinite),f.cid+' flight pose');
      f.body.getWorldPosition(p);
      bounds.expandByPoint(p);
      cells.add(Math.round(p.x)+','+Math.round(p.z));
    }
    if(cells.size>=5)spread++;
  }
  board.playbackRate=1;
  for(const {f,bounds:{min,max}} of tracks)if(f.air){
    assert(min.z<-1.5 && max.z>1.5 && max.x-min.x>4,f.cid+' should sweep both halves of the arena');
  }
  assert(spread>180,'flyers should follow distinct paths');
  assert.deepEqual(duel.units,units);
  assert.equal(duel.R.state(),rng);
  board.sync([]);
  assert(tracks.every(({f})=>!f.air && !f.g.parent));
  assert(!board.fx.length && !board.pendingFX.length && !valid());
}
console.log('PASS six independent flights across both board halves, grounded opponents and battle cleanup');
// A lone Roc on either side backs over his own rim and waits before
// circling. Sample a full lap, including the corners, without attack cues.
for(const night of [false,true]){
  board.arena.nocturne=night;
  const duel=createBattle([{...spec('roc',1,4),star:3}],[{...spec('roc',5,0),star:3}],76);
  await sync(duel);
  const tracks=[...board.figs.values()].map(f=>({f,previous:f.to.clone(),box:new T.Box3()}));
  const p=new T.Vector3(),forward=new T.Vector3();
  // Sample at 25 ms so we see the load, the impulse and the catch as
  // separate poses. The ordinary circuit still has the same speed limit.
  board.playbackRate=1;
  for(let i=1;i<=536;i++){
    const time=i/40;
    board.frame();
    for(const {f,previous,box} of tracks){
      const side=f.side==='A'?1:-1;
      f.body.getWorldPosition(p);
      if(time===.05)assert(Math.abs(p.y-.1)<.01 && Math.abs(p.z-f.to.z)<.01,'Roc must brace on his tile');
      if(time===.2){
        assert(p.y>1.5 && (p.z-f.to.z)*side>(4.5-Math.abs(f.to.z))*.25,'Roc should lurch up and back');
        assert(-side*f.body.getWorldDirection(forward).z>.6,'Roc should keep sight of his opponent');
      }
      if(time<=1.6)assert(side*(p.z-previous.z)>-.001,'Roc reversed his retreat');
      if(time>=1.15 && time<=1.6){
        assert(side*p.z>4.5 && Math.abs(p.x-f.to.x)<1);
        assert(-side*f.body.getWorldDirection(forward).z>.67,'Roc must face the fight');
      }
      if(time>=1.65){
        assert(Math.abs(p.x)>3.5 || Math.abs(p.z)>4.25,'Roc cut across a corner');
        box.expandByPoint(p);
      }
      if(i>1)assert(p.distanceTo(previous)<(time<=.25?.59:.325),'Roc jumped on the way to his circuit');
      previous.copy(p);
    }
  }
  for(const {box:{min,max}} of tracks)assert(min.x<-4.2 && max.x>4.2 && min.z<-4.8 && max.z>4.8);
  board.playbackRate=1;board.sync([]);
}
console.log('PASS Roc retreats facing his opponent and clears all four corners on both sides');
board.arena.nocturne=true;
// Bright Wings gathers in shadow, crosses to the simulated cell and hits once.
// An opposing copy shares the rig, but never the cast lighting.
for(const nocturne of [true,false]){
  board.arena.nocturne=nocturne;
  for(const star of [1,2,3]){
    const duel=createBattle([{...spec('peri',3,4),star}],[{...spec('peri',3,3),star}],76);
    const [caster,target]=duel.units;
    for(const u of duel.units){u.cd=5;u.moveCd=5;u.mana=0}
    caster.mana=caster.maxMana;
    await sync(duel);advance(3);
    const source=board.byUid(caster.uid),opponent=board.byUid(target.uid);
    const membrane=f=>{
      let mat;
      f.body.traverse(o=>{if(o.material?.name==='Peri moonwing')mat=o.material});
      return mat;
    };
    const wing=membrane(source),other=membrane(opponent);
    assert(wing&&other&&wing!==other);
    const baseline=other.emissive.clone(),start=source.g.position.clone();
    duel.step(.05);
    const cues=duel.events.splice(0);
    assert(cues.some(e=>e.t==='jump'&&e.u===caster.uid));
    const state=structuredClone(duel.units);
    numbers.length=0;
    board.events(cues);
    advance(12);
    assert(source.g.position.distanceTo(start)<.01);
    assert(wing.color.r<other.color.r);
    const effect=source.g.getObjectByName('Bright Wings');
    assert(effect?.getObjectByName('Moth scales'));
    assert(!source.g.getObjectByName('Swallowtails')?.visible);
    assert(!source.aura?.group.visible);
    advance(12);
    assert.equal(numbers.length,1);
    assert(source.g.position.distanceTo(source.to)<.01);
    assert(wing.emissive.b>baseline.b+.18);
    assert(other.emissive.equals(baseline));
    advance(3);
    assert.equal(numbers.length,2);
    assert(effect.getObjectByName('Moonlight').material.opacity>.25);
    advance(45);
    assert.equal(effect.parent,null);
    assert(wing.emissive.equals(baseline));
    assert.deepEqual(duel.units,state);
    board.sync([]);
  }
}
board.arena.nocturne=true;
console.log('PASS Bright Wings in both arenas at all three ranks, lighting isolation, landing, contact and cleanup');

// West Wind replaces the generic green circle only for this attack.
{
  board.arena.nocturne=false;
  const battle=createBattle([spec('pazuzu',3,4)],[spec('humbaba',3,3)],74);
  const [caster,victim]=battle.units;
  await sync(battle);
  const rings=[],old=board.ringFx;
  board.ringFx=(f,colour)=>rings.push(colour);
  board.events([{t:'cast',u:caster.uid,name:'West Wind'},{t:'cloud',u:victim.uid}]);
  advance(24);
  const dust=board.byUid(caster.uid).g.getObjectByName('Scoured earth');
  assert(dust && dust.material.map?.isDataTexture);
  assert.equal(dust.material.blending,T.NormalBlending);
  assert.equal(rings.length,0);
  board.events([{t:'cloud',u:victim.uid}]);
  assert.deepEqual(rings,['#7fd18a']);
  board.ringFx=old;
  board.sync([]);board.arena.nocturne=true;
}
// Drive the comparison using real Three.js rigs with stubbed dialog metrics.
const {showRanks}=await import('../bestiary/modes/js/agora/rank-view.js');
const oldDocument=globalThis.document;
globalThis.Option=class {constructor(text,value){Object.assign(this,{text,value})}};
const savedTick=board.onTick;
board.perspectiveCamera=board.C;
board.C.fov=38;
for(const [width,height,head,foot] of [[1440,900,70,180],[390,844,68,184],[844,390,40,96]]){
  const controls={};
  let dialog;
  const control=()=>Object.assign(element(),{
    append(){},add(){},setAttribute(){},lastElementChild:{},dataset:{},showModal(){},close(){this.onclose()},
    setPointerCapture(){},querySelector(k){return controls[k]??=control()}
  });
  globalThis.document={body:{append(d){dialog=d}},createElement:type=>['dialog','button'].includes(type)?control():element()};
  globalThis.innerWidth=width;
  board.cv.getBoundingClientRect=()=>({width,height});
  const spin=controls['.rank-spin']=control();
  spin.clientHeight=height-head-foot;
  controls.header={offsetHeight:head};controls.footer={offsetHeight:foot};
  const original=lineup('ghoul').slice(0,1);
  board.sync(original);
  showRanks(board,'pazuzu',2,()=>board.sync(original));
  const click=dataset=>dialog.onclick({target:{closest:()=>({dataset})}});
  assert.equal(board.figs.size,width<620?1:3);
  click({all:''});
  for(const id of variants){
    const select=controls.select;
    select.value=id;select.onchange();advance(2);
    for(const f of board.figs.values()){
      const v=f.g.position.clone().project(board.C);
      assert(Math.abs(v.x)<.88 && Math.abs(v.y)<.83,'off screen '+width+' '+id);
    }
  }
  spin.onpointerdown({isPrimary:true,clientX:12});
  spin.onpointermove({isPrimary:true,clientX:98});
  assert(board.figs.get('study1').yaw>.9);
  spin.onlostpointercapture();
  click({level:3});assert.equal(board.figs.size,1);
  click({replay:''});advance(12);assert(board.figs.has('study1'));
  advance(48);assert(board.figs.has('study2')&&valid()>0);
  advance(72);assert(board.figs.has('study3')&&valid()>0);
  click({close:''});
  assert(!board.comparing);assert.equal(board.onTick,savedTick);
  assert.equal(board.figs.get('rank1').cid,'ghoul');assert.equal(valid(),0);
  board.sync([]);
}
globalThis.document=oldDocument;
console.log('PASS comparison controls, spin, ascension and return at desktop and both phone orientations');

const battle=createBattle([spec('humbaba',3,4)],[spec('girtablilu',3,3)],211);
const [a,b]=battle.units;
await sync(battle);
const atk={t:'atk',a:a.uid,b:b.uid},dmg={t:'dmg',how:'atk',u:b.uid,n:105};
const actor=board.byUid(a.uid);
actor.takes=['attack'];numbers.length=contacts.length=0;
board.events([atk,{t:'crit',u:b.uid},dmg]);
advance(16);assert.equal(numbers.length,0);assert.equal(contacts.length,0);
advance(2);assert.equal(numbers.length,1);assert.match(numbers[0],/^crit −105$/);
assert.deepEqual(contacts,[['dmg',true,b.uid]]);assert(valid()>0);
advance(40);assert.equal(valid(),0);
actor.takes=['attack'];
board.events([atk,{t:'dodge',u:b.uid}]);advance(18);
assert.equal(numbers.at(-1),'dodge');assert.equal(valid(),0);
actor.takes=['attack'];board.playbackRate=2;
board.events([atk,{t:'block',u:b.uid}]);advance(8);assert.equal(valid(),0);
advance(1);assert.equal(numbers.at(-1),'Blocked');assert(valid()>0);
board.playbackRate=1;
board.events([atk,dmg]);board.sync([]);numbers.length=0;
await sync(battle);advance(35);assert.equal(numbers.length,0);assert.equal(valid(),0);
board.events([{t:'dmg',u:b.uid,n:21,how:'poison'},{t:'die',u:b.uid}]);advance(5);
assert(board.byUid(b.uid).dead);assert(valid()>0);
advance(65);assert(!board.byUid(b.uid).g.visible);assert.equal(valid(),0);
board.sync([]);
console.log('PASS critical timing and sound, dodge, 2× block, lethal hit and cancellation across rounds');
for(const lite of [false,true]){
  const old=board.battleLight.group;
  let released=0;
  for(const m of old.children)if(m.isMesh)for(const x of [m.geometry,m.material])x.addEventListener('dispose',()=>released++);
  board.endBattleLight();
  assert.equal(old.parent,null);assert.equal(released,4);
  board.battleLight=nocturneEffects(board.S,lite);
  await sync(battle);
  for(let n=0;n<150;n++)board.events([{t:'dmg',u:b.uid,n:100,how:'ab'}]);
  advance(3);assert(valid()>0&&valid()<=6*(lite?1340:4240));
  board.sync([]);
}
board.endBattleLight();board.still=true;await sync(battle);numbers.length=0;
board.events([atk,dmg]);assert.equal(numbers.length,1);assert.equal(board.battleLight,null);assert.equal(board.pendingFX.length,0);
console.log('PASS bounded normal and low graphics budgets, disposal and reduced motion');
