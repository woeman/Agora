// node tools/test-algol.mjs    •    Node 24
// Use the game's real planning, board, rig, mixer and combat code. No GPU is required.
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
const element=()=>({
  getContext:()=>new Proxy({getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]||(()=>({addColorStop(){}}))}),
  classList:{toggle(){}},appendChild(){},remove(){},querySelector(){return {style:{}}},style:{}
});
globalThis.document={createElement:element};
globalThis.matchMedia=()=>({matches:false});
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const lib=f=>import(new URL(f,root));
const {Board}=await lib('js/board.js');
const {trackAlgol}=await lib('js/algol.js');
const {createBattle}=await lib('js/sim.js');
const {rankForm,promotionStar,modelFile}=await lib('js/rank-forms.js');
const {nightForm}=await lib('js/nocturne-ranks.js');
const {byId}=await lib('js/data.js');
const {painting}=await lib('modes/js/portraits.js');
const {nocturneOffer}=await lib('modes/js/agora/nocturne.js');
const {nocturneEffects}=await lib('js/nocturne-effects.js');
const id='ghoul',d=byId[id];
assert.equal(d.name,'Algol');
assert.equal(d.cost,1);
assert.equal(d.range,1);
assert.deepEqual([d.ab.name,d.ab.type,d.ab.p],['False Traveller','blink',180]);
assert.equal(promotionStar([1,1,2,2].map(star=>({cid:id,star})),id),3);
const sound=readFileSync(new URL('ranks/nocturne/ghoul-unmask.wav',root));
assert.equal(sound.toString('ascii',8,12),'WAVE');
let seed=693;
Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
const loader=new GLTFLoader(),pending=[];
let sounds=0,painted;
const board=Object.create(Board.prototype);
Object.assign(board,{
  arena:{nocturne:true,update(){}},models:{},fx:[],figs:new Map(),tiles:[],ov:element(),
  C:new T.PerspectiveCamera(36),S:new T.Scene(),base:'',cv:{getBoundingClientRect:()=>({width:390,height:640})},
  R:{setSize(){},domElement:{height:720},render(s,camera){
    s.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    painted=camera.projectionMatrix.clone();
  }},
  clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/40;return 1/40}},
  num(){},onAlgolReveal(){sounds++},
  glyphs:()=>({A:new T.MeshBasicMaterial(),B:new T.MeshBasicMaterial(),top:new T.MeshBasicMaterial()}),
  loader:{load(url,ready){
    const bytes=readFileSync(new URL(url,root));
    pending.push(loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'').then(ready));
  }}
});

const fracture=()=>board.S.getObjectByName('Algol • fracture');
const movement=()=>Math.max(...painted.elements.map((x,i)=>Math.abs(x-board.C.projectionMatrix.elements[i])));
function checkImpact(f){
  // The board clock advances at 40 Hz. The two halves part at 36/30 s.
  const c=board.C, projection=c.projectionMatrix.clone(), inverse=c.projectionMatrixInverse.clone();
  const position=c.position.clone(), facing=c.quaternion.clone();
  let peak=0,first=0,burst,shards,initial;
  for(let i=1;i<=100;i++){
    board.frame();
    assert(c.position.equals(position)&&c.quaternion.equals(facing),'camera pose drift');
    assert(c.projectionMatrix.equals(projection)&&c.projectionMatrixInverse.equals(inverse),'projection drift');
    const amount=movement();
    if(amount>0&&!first)first=i;
    peak=Math.max(peak,amount);
    if(i<48||i>=72)assert.equal(amount,0,'shake outside impact window at tick '+i);
    if(i<48)assert(!fracture(),'porcelain broke early');
    if(i===40&&f){
      assert(f.body.getObjectByName('visage').scale.x<.55);
      board.sync([row(3),{...row(3,'peer'),c:5}]);
      board.promote(f);
      assert(f.active.time>.98,'a redraw must not restart the clip');
    }
    if(i===59&&f)assert(f.body.getObjectByName('visage').scale.x>1);
    if(i===first){
      burst=fracture();
      assert(burst?.visible && burst.children.length,'missing burst');
      shards=burst.getObjectByProperty('isInstancedMesh',true);
      assert(shards?.count>1,'no porcelain pieces');
      initial=shards.instanceMatrix.array.slice();
      if(f){
        // The health tag must follow the same projected point as the model.
        const p=f.g.position.clone();p.y+=1.25*f.size;
        p.applyMatrix4(c.matrixWorldInverse).applyMatrix4(painted);
        const [x,y]=f.el.style.transform.match(/[-.0-9]+(?=px)/g).map(Number);
        assert(Math.abs(x-(1+p.x)*195)<1e-6&&Math.abs(y-(1-p.y)*320)<1e-6,'detached HUD');
      }
      const saved=painted;
      board.paintFrame();
      assert(painted.equals(saved)&&c.projectionMatrix.equals(projection),'repaint must hold the jolt');
    }
    if(i===55){
      assert(shards?.instanceMatrix.array.every(Number.isFinite));
      assert.notDeepEqual(shards.instanceMatrix.array,initial,'stationary shards');
    }
    if(burst&&fracture())assert.equal(fracture(),burst,'duplicate burst');
  }
  assert(first===48||first===49,'first shake tick '+first);
  assert(peak>.005&&peak<.12,'projection impulse '+peak);
  assert(!fracture(),'burst did not expire');
}

const row=(star,key='my7')=>({key,cid:id,star,side:'A',zone:'board',c:3,r:5});
const load=async()=>{while(pending.length)await Promise.all(pending.splice(0))};
function advance(n){for(let i=0;i<n;i++)board.frame()}
for(const night of [true,false]){
  board.C=night?new T.PerspectiveCamera(36,.61,.1,60):new T.OrthographicCamera(-3,3,5,-5,.1,60);
  board.C.position.set(3,9,-6);board.C.lookAt(1,0,.5);board.C.updateMatrixWorld();
  board.arena.nocturne=night;
  board.battleLight=night?nocturneEffects(board.S,false):null;
  const before=sounds;
  const owner={board:[{uid:7,cid:id,star:1}],bench:[]};
  for(const star of [1,2,3]){
    const form=rankForm(id,star),name='ranks/nocturne/ghoul-'+star;
    assert.equal(form,nightForm(id,star));
    assert.equal(modelFile(form.key),name+'.glb');
    assert.equal(readFileSync(new URL(form.image)).toString('ascii',8,12),'WEBP');
    const card = painting(d,undefined,star);
    assert.equal(nocturneOffer(d,star),card);
    assert(card.includes('/art/paintings/ghoul-'+star+'.jpg') && !card.includes(form.image));
    const list=[row(star),row(star,'peer')];
    list[1].c=5;
    board.sync(list);
    const f=board.figs.get('my7'),peer=board.figs.get('peer');
    owner.board[0].star=star;board.trackPromotions(owner);
    if(star>1)board.promote(f); // The purchase notification follows the roster render.
    await load();
    assert.equal(f.modelKey,form.key);
    assert.equal(f.body.getObjectByName('root').parent.rotation.y,0);
    assert.equal(Object.keys(f.acts).length,star===3?14:13);
    assert.notEqual(f.headB,peer.headB);
    const k=f.body.children[0].children[0].scale.x*f.size;
    assert(Math.abs(k-[0,.49,.55,.61][star])<1.e-6);
    assert.equal(sounds-before,star===3?1:0);
    if(star!==3){assert(!f.acts.unmask);advance(52);assert(!fracture()&&!movement());continue}
    const face=f.body.getObjectByName('visage'),other=peer.body.getObjectByName('visage');
    assert.equal(f.active,f.acts.unmask);
    assert(face.scale.x<.55 && other.scale.x===1);
    // The actual pose clock, not elapsed wall time, must determine the impulse.
    f.active.paused=true;advance(12);f.active.paused=false;
    assert.equal(f.active.time,0);
    checkImpact(f);
    advance(14);
    assert.equal(sounds-before,1);
    assert(!f.active && f.acts.idle.isRunning() && Math.abs(face.scale.x-1)<1e-6);
    assert.equal(other.scale.x,1);
  }
  board.sync([]);board.still=true;board.sync([row(3)]);
  const f=board.figs.get('my7');
  board.promote(f);
  assert(!f.active && f.body.getObjectByName('visage').scale.x===1);
  advance(53);
  assert(!movement()&&!fracture());
  board.sync([]);board.still=false;
  for(const star of [1,2,3]){
    const battle=createBattle([{cid:id,star,c:3,r:4,items:[]}],[{cid:'ifrit',star:1,c:3,r:3,items:[]}],48);
    const [u,v]=battle.units;
    u.target=v;
    board.sync(battle.units.map(q=>({key:'b'+q.uid,cid:q.cid,star:q.star,side:q.side,zone:'board',unit:q,r:q.r,c:q.c})),battle);
    await load();
    const a=board.byUid(u.uid);
    board.promote(a);
    assert(!a.acts.unmask?.isRunning()&&!fracture());
    const original=structuredClone(battle.units),random=battle.R.state();
    for(const name of ['attack','attack2','attack3','attack4','cast']){
      a.takes=[name];
      const cast=name==='cast';
      board.events([cast?{t:'cast',u:u.uid,name:'False Traveller'}:{t:'atk',a:u.uid,b:v.uid},
        {t:'dmg',u:v.uid,n:73,how:cast?'ab':'atk'}]);
      assert.equal(a.active,a.acts[name]);
      advance(80);
      assert(!a.acts.unmask?.isRunning());
      assert(a.headB.matrixWorld.elements.every(Number.isFinite));
    }
    assert.equal(battle.R.state(),random);
    assert.deepEqual(battle.units,original);
    board.sync([]);
  }
  assert.equal(sounds-before,1);
  // A sold piece must not leave a jolt or throw a delayed one into the next scene.
  board.sync([row(3)]);board.promote(board.figs.get('my7'));advance(50);
  assert(fracture());
  board.sync([]);advance(1);
  assert(!movement()&&!fracture());

  // A promoted reserve has no corresponding floor figure. A temporary display
  // must never alter the player's roster or re-trigger on a normal redraw.
  const me={board:[],bench:[{uid:9,cid:id,star:2}]};
  const count=board.S.children.length;
  delete board.models[rankForm(id,3).key];
  trackAlgol(board,me);me.bench[0].star=3;
  const snapshot=structuredClone(me),was=sounds;
  trackAlgol(board,me,true);trackAlgol(board,me,true);
  assert.equal(sounds,was,'defer until the mesh arrives');
  await load();
  checkImpact();
  advance(25);trackAlgol(board,me);
  trackAlgol(board,structuredClone(me)); // First render of a restored game.
  assert.equal(sounds,was+1);
  assert.deepEqual(me,snapshot);
  assert.equal(board.figs.size,0);
  assert.equal(board.S.children.length,count);
  // Placing the unit during the wind-up carries its clock over exactly once.
  const deploy={board:[],bench:[{uid:7,cid:id,star:2}]};
  board.trackPromotions(deploy);
  deploy.bench[0].star=3;
  board.trackPromotions(deploy);
  const played=sounds;
  advance(20);
  deploy.board.push(deploy.bench.pop());
  board.sync([row(3)]);
  board.trackPromotions(deploy);
  const placed=board.figs.get('my7');
  assert(Math.abs(placed.acts.unmask.time-.5)<1e-6);
  assert.equal(board.algolCues.size,1);
  advance(28);
  assert(fracture()&&movement());
  assert.equal(sounds,played);
  board.sync([]);advance(1);
  assert(!fracture()&&!movement());
  for(const sold of [true,false]){
    delete board.models[rankForm(id,3).key];
    const roster={board:[],bench:[{uid:31,cid:id,star:2}]};
    board.trackPromotions(roster);
    roster.bench[0].star=3;
    board.trackPromotions(roster);
    assert(pending.length);
    if(sold){roster.bench=[];board.trackPromotions(roster)}
    else board.sync([],createBattle([],[]));
    board.sync([]);
    await load();advance(52);
    assert(!movement()&&!fracture(),'stale bench callback');
    assert.equal(board.S.children.length,count);
    assert.equal(sounds,played);
  }
  board.battleLight?.dispose();
  console.log('PASS',night?'Nocturne':'Classic','3 ranks, portraits, board and bench unmask, shake, cleanup, reduced motion, four strikes and False Traveller. Combat state preserved.');
}
