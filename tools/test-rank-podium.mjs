// node tools/test-rank-podium.mjs (Node 24)
// Real Three geometry and Board lifecycle/picking, without rasterization.
// Browser validation still covers shader compilation and visual hierarchy.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';

const base=new URL('../bestiary/',import.meta.url);
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  return file?{url:new URL('js/vendor/'+file,base).href,shortCircuit:true}:next(name,context);
}});
const T=await import('three');
const {createRankPodium}=await import('../bestiary/js/rank-podium.js');
function resources(group){
  const out=new Set();group.traverse(o=>{if(o.geometry)out.add(o.geometry);if(o.material)out.add(o.material);});return out;
}
function watch(group){
  const owned=resources(group),counts=new Map();
  for(const resource of owned)resource.addEventListener('dispose',()=>counts.set(resource,(counts.get(resource)||0)+1));
  return ()=>{for(const resource of owned)assert.equal(counts.get(resource),1,'a retired rank resource was leaked or released twice');};
}
function geometryEnvelope(group){
  let radius=0,height=0,low=Infinity,inner=Infinity,vertices=0;
  group.traverse(o=>{
    const p=o.geometry?.attributes.position;if(!p)return;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z);
      assert(Number.isFinite(r+y),'invalid decorative vertex');
      radius=Math.max(radius,r);height=Math.max(height,y);low=Math.min(low,y);inner=Math.min(inner,r);vertices++;
    }
  });
  return {radius,height,low,inner,vertices};
}
const roots=[],stats=[];
for(const lite of [false,true])for(const cid of ['girtablilu','humbaba','pazuzu','ifrit']){
  const root=new T.Group(),existingBodyAura=new T.Group();root.add(existingBodyAura);roots.push(root);
  assert.equal(createRankPodium({root,star:1,cid,lite}),null);
  assert.deepEqual(root.children,[existingBodyAura],'rank one should retain its unadorned physical plinth');
  const refined=createRankPodium({root,star:2,cid,lite,seed:cid});
  const silver=geometryEnvelope(refined.group),silverDone=watch(refined.group);
  assert.equal(refined.diagnostics.gems,2);assert.equal(refined.diagnostics.wisps,0);assert.equal(refined.diagnostics.particles,0);
  const crown=createRankPodium({root,star:3,cid,lite,still:true,seed:cid});
  silverDone();assert(refined.diagnostics.disposed);assert.equal(refined.group.parent,null);
  assert.equal(root.children.length,2);assert.equal(root.children[0],existingBodyAura);
  assert.equal(crown.diagnostics.gems,3);assert(crown.diagnostics.wisps>0);
  assert(lite?crown.diagnostics.particles===0:crown.diagnostics.particles>0);
  let before;
  for(const t of [0,.016,.5,2.3,11,97,2048,4095.9,1e9]){
    crown.update(t,true);
    const bounds=geometryEnvelope(crown.group);
    assert(bounds.radius<.49,`${cid} crosses the podium's tile envelope: ${bounds.radius}`);
    assert(bounds.height<.46,`${cid} rises into the champion silhouette`);
    assert(bounds.low>=.069,`${cid} hides the blue/red team stripe`);
    assert(bounds.inner>.36,`${cid} covers the cost inlay or centre of the plinth`);
    if(t===0)before=Array.from(crown.group.children[1].geometry.attributes.position.array);
    if(t===2.3)assert.notDeepEqual(Array.from(crown.group.children[1].geometry.attributes.position.array),before,'the elemental geometry is not moving');
    crown.group.traverse(o=>{assert(!o.isLight);assert(!o.castShadow);});
  }
  const rich=geometryEnvelope(crown.group);
  assert(rich.height>silver.height+.07,'rank three should have a physically distinct crown');
  const frozen=Array.from(crown.group.children[1].geometry.attributes.position.array),clock=crown.diagnostics.time;
  crown.update(5000,false);
  assert.equal(crown.diagnostics.time,clock);assert.deepEqual(Array.from(crown.group.children[1].geometry.attributes.position.array),frozen);
  assert(crown.group.children.filter(o=>o.isMesh).every(o=>o.visible),'reduced motion removed the engraved/jewelled setting');
  assert(crown.group.children.filter(o=>o.isPoints).every(o=>!o.visible));
  crown.update(5001,true,.4);assert(crown.diagnostics.motion);assert.equal(crown.diagnostics.intensity,.4);
  root.updateMatrixWorld(true);
  const ray=new T.Raycaster(new T.Vector3(.4,2,0),new T.Vector3(0,-1,0));
  assert.deepEqual(ray.intersectObject(crown.group,true),[],'rank ornaments entered hit testing');
  const done=watch(crown.group);crown.dispose();crown.dispose();done();
  assert.deepEqual(root.children,[existingBodyAura]);assert.equal(root.userData.rankPodium,undefined);
  stats.push({cid,lite,vertices:rich.vertices,draws:crown.diagnostics.drawCalls,radius:+rich.radius.toFixed(4),height:+rich.height.toFixed(4)});
}
console.log('PASS rank progression, custom/fallback profiles, mobile geometry budgets, tile/team/cost clearance, motion and idempotent disposal');

// Supply only DOM/canvas surfaces and a CPU renderer. The figure creation,
// model replacement, death event, phase tick and tile picking stay production.
function element(){
  const style={},gradient=()=>({addColorStop(){}}),context=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient}, {get:(o,k)=>o[k]||(()=>{})});
  return {width:390,height:342,style,classList:{toggle(){}},appendChild(){},remove(){},querySelector(){return {style:{}}},getContext:()=>context,
    getBoundingClientRect:()=>({left:0,top:0,width:390,height:342})};
}
const storage=new Map([['agora-quality','high']]);
globalThis.localStorage={getItem:key=>storage.get(key)||null};
globalThis.document={createElement:element};
globalThis.matchMedia=()=>({matches:false});
const {Board}=await import('../bestiary/js/board.js');
const {planningFraming}=await import('../bestiary/js/framing.js');
const board=Object.create(Board.prototype),canvas=element();
Object.assign(board,{S:new T.Scene(),C:new T.PerspectiveCamera(),ov:element(),cv:canvas,tiles:[],benchTiles:[],figs:new Map(),models:{},fx:[],still:false,
  ray:new T.Raycaster(),clock:{elapsedTime:0,getDelta(){this.elapsedTime+=1/60;return 1/60;}},
  R:{domElement:canvas,render(scene,camera){scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);}},
  loader:{load(){throw new Error('Unexpected model request in the rank lifecycle fixture');}}});
for(const key of ['girtablilu','ranks/girtablilu-2','ranks/girtablilu-3']){
  const scene=new T.Group();scene.add(new T.Mesh(new T.BoxGeometry(.3,.8,.3),new T.MeshStandardMaterial()));
  board.models[key]={state:'ok',scene,clips:[]};
}
board.floor();
const pose=planningFraming(390/342);board.C=new T.OrthographicCamera(pose.left,pose.right,pose.top,pose.bottom,.1,80);
board.C.position.fromArray(pose.home);board.C.lookAt(...pose.look);board.C.updateMatrixWorld(true);
const entry=star=>({key:'keeper',cid:'girtablilu',star,side:'A',zone:'board',c:3,r:5});
board.sync([entry(1)],null);const one=board.figs.get('keeper');assert.equal(one.rankAura,null);
const glyphs=board.glyphs(),original=[glyphs.top,glyphs.A,glyphs.B].map(m=>({uuid:m.uuid,colour:m.color.getHex(),emissive:m.emissive.getHex(),glow:m.emissiveIntensity}));
board.sync([entry(2)],null);const two=board.figs.get('keeper');assert.notEqual(two,one);assert.equal(one.g.parent,null);
const twoDone=watch(two.rankAura.group);
board.sync([entry(3)],null);twoDone();const three=board.figs.get('keeper');
assert.equal(three.rankAura.group.parent,three.g);assert(!three.body.children.includes(three.rankAura.group));
const anchored=three.rankAura.group.getWorldPosition(new T.Vector3());
three.body.position.set(.3,.2,.2);three.g.updateMatrixWorld(true);
assert(three.rankAura.group.getWorldPosition(new T.Vector3()).equals(anchored),'the podium follows a body lunge');
const beforeSwap=three.rankAura,swapDone=watch(beforeSwap.group);
board.swap(three);swapDone();assert.notEqual(three.rankAura,beforeSwap);
assert.equal(three.g.children.filter(o=>o.name==='Rank 3 podium').length,1);
assert.deepEqual([glyphs.top,glyphs.A,glyphs.B].map(m=>({uuid:m.uuid,colour:m.color.getHex(),emissive:m.emissive.getHex(),glow:m.emissiveIntensity})),original,'rank creation mutated shared team/glyph materials');

let picks=0;
for(const lite of [false,true]){
  storage.set('agora-quality',lite?'low':'high');board.rankPodium(three);
  for(const moving of [false,true]){
    board.still=!moving;board.frame();board.S.updateMatrixWorld(true);
    for(const tile of board.tiles){
      const p=tile.position.clone().project(board.C),hit=board.pick((p.x+1)*195,(1-p.y)*171);
      assert(hit&&hit.zone==='board'&&hit.c===tile.userData.c&&hit.r===tile.userData.r,'rank decoration changed tile picking');picks++;
    }
  }
}
// The actual frame loop lowers the podium while a cast owns the visual focus.
three.unit={uid:1,alive:true,hp:100,maxhp:100,mana:0,maxMana:100,c:3,r:5};
board.battle={};board.still=false;
three.acts={cast:{isRunning:()=>true}};board.frame();
assert(three.rankAura.diagnostics.intensity<.5);
three.acts=null;board.frame();assert(three.rankAura.diagnostics.intensity>.5&&three.rankAura.diagnostics.intensity<1);
const dead=three.rankAura,deathDone=watch(dead.group);
board.events([{t:'die',u:1}]);deathDone();assert.equal(three.rankAura,null);assert(three.dead);
board.sync([entry(3)],null);assert(board.figs.get('keeper').rankAura,'a formation reset did not restore rank decoration');
const removeDone=watch(board.figs.get('keeper').rankAura.group);
board.sync([],null);removeDone();assert.equal(board.figs.size,0);
console.log('PASS actual Board rank/model replacement, separate body ownership, death/reset/removal, cast emphasis and',picks,'real tile picks');
console.table(stats);
