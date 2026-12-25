// node tools/test-steady.mjs
// What keeps the picture steady: plinths, rank podiums and the Kraken's water drawn together, and a resolution that eases off
// only when that helps (Board.pace). No WebGL needed.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
const root=new URL('../bestiary/',import.meta.url);
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  if(file)return {url:new URL('js/vendor/'+file,root).href,shortCircuit:true};
  return next(name,context);
}});
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
globalThis.self=globalThis;
const T=await import('three');
const {courtSolid}=await import('../bestiary/js/court-solid.js');
const {plinth,createPlinths,createSquares}=await import('../bestiary/js/plinths.js');
const {createRankPodium,createPodiums}=await import('../bestiary/js/rank-podium.js');
const {flameIt}=await import('../bestiary/js/flames.js');
const {skinClone}=await import('../bestiary/js/pose.js');
const {Board}=await import('../bestiary/js/board.js');

const stone=()=>new T.MeshStandardMaterial({color:0x334455});
const gly={top:stone(),A:stone(),B:stone()};
const board={S:new T.Scene(),glyphs:()=>gly},plinths=createPlinths(board);
const figure=(side,x,cost)=>{const g=new T.Group(),{parts}=plinth(gly,{side,cost});g.position.x=x;g.add(...parts);board.S.add(g);return {g,plinth:parts}};
const figs=[figure('A',1,0xff0000),figure('B',2,0x00ff00),figure('A',3,0x0000ff)];
board.S.updateMatrixWorld(true);
plinths.gather(figs);
const drawn=plinths.group.children;
assert.equal(drawn.length,7);
assert(drawn.every(m=>m.count===3 && m.visible));
const at=new T.Matrix4(),colour=new T.Color();
drawn[4].getMatrixAt(1,at);assert.equal(at.elements[12],2);
drawn[4].getColorAt(1,colour);assert.equal(colour.getHex(),0x00ff00,'the cost inlay keeps its own colour');
drawn[5].getColorAt(0,colour);assert.equal(colour.getHex(),0x3a8dff,'the team ring keeps its side');
const camera=new T.Layers();
assert(figs.every(f=>f.plinth.every(p=>!p.layers.test(camera))),'a figure must not draw its own pieces as well');
assert.deepEqual(drawn.map(m=>m.castShadow),[true,false,false,false,false,false,false]);
figs[0].g.visible=false;plinths.gather(figs);
assert(drawn.every(m=>m.count===2),'a fallen champion takes its plinth along');
drawn[0].getMatrixAt(0,at);assert.equal(at.elements[12],2);
plinths.gather([]);assert(drawn.every(m=>!m.visible));

// the rank podiums: one draw per kind, however many champions wear them, and only what they keep travels
{
  const S=new T.Scene(),podiums=createPodiums({S}),camera=new T.PerspectiveCamera();camera.position.set(0,6,8);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const crowned=(cid,star,x,z)=>{const g=new T.Group();g.position.set(x,0,z);S.add(g);return {g,rankAura:createRankPodium({root:g,star,cid,seed:cid+x,together:true})}};
  const ranks=[crowned('ifrit',3,0,2),crowned('ghoul',3,1,-2),crowned('humbaba',3,2,0),crowned('ifrit',2,3,0),crowned('humbaba',2,4,0),{g:new T.Group(),rankAura:null}];
  S.updateMatrixWorld(true);
  assert(ranks.slice(0,5).every(f=>f.rankAura.group.children.length===0),'a champion must not draw its podium as well');
  const count=m=>m.isInstancedMesh?m.count:m.geometry.instanceCount,shown=()=>podiums.group.children.filter(m=>m.visible).map(m=>[m.name,count(m)]);
  ranks[0].rankAura.update(5,true,.34,900);podiums.gather(ranks,camera);
  assert.deepEqual(shown(),[['Rank 3 carved settings',2],['Rank 3 inlays and low relic crowns',2],['Rank 3 relic motes together',2],
    ['Rank 3 carved settings',1],['Rank 3 inlays and low cedar crowns',1],['Rank 3 cedar motes together',1],
    ['Rank 2 carved settings',2],['Rank 2 inlays and low relic crowns',2]]);
  const [solid,trim]=podiums.group.children,own=ranks[0].rankAura.diagnostics;
  const where=new T.Matrix4();solid.getMatrixAt(0,where);assert.equal(where.elements[14],-2,'the farthest is drawn first');
  assert.deepEqual([...trim.geometry.attributes.aFlow.array.slice(3,6)],[own.time,1,.34].map(Math.fround),'each keeps its own time and brightness');
  assert.equal(solid.geometry.attributes.aJewel.array[1],Math.fround(own.glow));
  assert(podiums.group.children.every(m=>!m.castShadow));
  // the shader language only promises sixteen inputs, and three.js declares some whether they are used or not
  for(const m of podiums.group.children){
    const slots=a=>a.itemSize===16?4:1,names=new Set(['position','normal','uv',...Object.keys(m.geometry.attributes)]);
    const n=[...names].reduce((sum,k)=>sum+(m.geometry.attributes[k]?slots(m.geometry.attributes[k]):1),m.isInstancedMesh?4:0);
    assert(n<=16,m.name+' takes '+n+' inputs');
  }
  for(const f of ranks)f.rankAura?.update(6,false,1,900);podiums.gather(ranks,camera);
  assert(shown().length===6 && !shown().some(([n])=>n.includes('motes')),'no motes with reduced motion');
  ranks[1].g.visible=false;ranks[0].rankAura=null;podiums.gather(ranks,camera);
  assert(!solid.visible && !trim.visible,'a fallen champion takes its podium along');
}

// the Kraken's water: one draw for all his arms, placed by the bones of the copy it belongs to
{
  const rig=new T.Group(),bones=[0,1,2].map(i=>{const b=new T.Bone();b.name='tentacle_'+i;b.position.set(i,0,0);return b});
  rig.name='Rig';rig.add(...bones);
  const g=new T.BufferGeometry(),n=30,place=new Float32Array(n*3),index=new Uint16Array(n*4),weight=new Float32Array(n*4);
  for(let i=0;i<n;i++){place[i*3]=i%3;index[i*4]=i%3;weight[i*4]=1}
  g.setAttribute('position',new T.BufferAttribute(place,3));g.setAttribute('skinIndex',new T.BufferAttribute(index,4));g.setAttribute('skinWeight',new T.BufferAttribute(weight,4));
  const skin=new T.SkinnedMesh(g,stone());rig.add(skin);rig.updateMatrixWorld(true);skin.bind(new T.Skeleton(bones));
  const root=new T.Group();root.add(rig);flameIt('kraken',root);
  const clouds=o=>{const l=[];o.traverse(m=>{if(m.isPoints)l.push(m)});return l};
  assert.equal(clouds(root).length,1);
  const copy=skinClone(root),[water]=clouds(copy),camera=new T.PerspectiveCamera();
  assert.equal(water.geometry.attributes.position.count,88);
  copy.getObjectByName('tentacle_1').position.set(1,7,0);copy.updateMatrixWorld(true);
  water.onBeforeRender(null,null,camera);
  const at=water.material.uniforms.uAt.value,xs=new Set();
  for(let i=0;i<88*4;i+=4){xs.add(at[i]);assert.equal(at[i+1],at[i]===1?7:0,'the drops must ride this copy\'s bones');assert.equal(at[i+3],1)}
  assert.deepEqual([...xs].sort(),[0,1,2]);
}

// the squares: drawn together until one is lit up, still there to be picked
const tiles=[0,1,2].map(i=>{const t=new T.Mesh(new T.BoxGeometry(1,.1,1),stone());t.position.x=i;return t});
const field={S:new T.Scene(),tiles};field.S.add(...tiles);
const squares=createSquares(field);field.S.updateMatrixWorld(true);squares.gather();
assert.equal(squares.mesh.count,3);assert(tiles.every(t=>!t.visible));
const ray=new T.Raycaster(new T.Vector3(1,5,0),new T.Vector3(0,-1,0));
assert.equal(ray.intersectObjects(tiles,false)[0].object,tiles[1],'a square must stay pickable');
tiles[1].material.emissive.setHex(0x224466);squares.gather();
assert(tiles[1].visible && squares.mesh.count===2,'a lit square draws itself');
for(const t of tiles){t.material.transparent=true;t.material.opacity=0}
tiles[2].material.opacity=.45;squares.gather();
assert.deepEqual(tiles.map(t=>t.visible),[false,false,true]);assert.equal(squares.mesh.count,0);

// the court's solid: still stone only, and the shadows go back when it leaves
const court=new T.Group(),brick=(name,edit)=>{const m=new T.Mesh(new T.BoxGeometry(1,1,1),stone());m.name=name;m.castShadow=true;edit?.(m);court.add(m);return m};
for(let i=0;i<8;i++)brick('stone');
const glass=brick('glass',m=>{m.material.transparent=true}),leaf=brick('leaf',m=>{m.material.alphaTest=.5}),
  orbit=brick('orbit',m=>{m.userData.moves=true}),cloth=brick('cloth',m=>{m.material.onBeforeCompile=()=>{}}),gone=brick('gone',m=>{m.visible=false});
const mirrored=brick('mirrored',m=>{m.scale.x=-1;m.position.y=3});
const solid=courtSolid(court);
assert.equal(solid.pieces,9);
const [heap]=solid.group.children;
assert(heap.castShadow && !heap.material.colorWrite && heap.geometry.attributes.position.count===9*36);
assert([glass,leaf,orbit,cloth,gone].every(m=>m.castShadow) && !mirrored.castShadow);
{ // a mirrored stone keeps its faces outward
  const p=heap.geometry.attributes.position,v=[0,1,2].map(i=>new T.Vector3().fromBufferAttribute(p,8*36+i));
  const n=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
  assert(n.dot(v[0].clone().sub(mirrored.position))>0);
}
solid.remove();assert(mirrored.castShadow && !court.getObjectByName('Court solid'));

// a make-believe screen: `cost` says how long a frame takes at a given sharpness
function run(cost,seconds,ratio=2){
  let now=ratio;const seen=[now];
  const b={still:false,ratioTop:()=>2,R:{getPixelRatio:()=>now,setPixelRatio(x){now=x;seen.push(x)}}};
  for(let t=0;t<seconds;){const raw=cost(now);Board.prototype.pace.call(b,raw);t+=raw}
  return {now,seen};
}
assert.deepEqual(run(()=>1/60,60).seen,[2],'a steady picture keeps its detail');
const slow=run(r=>Math.max(1/60,r*r/110),30);
assert(slow.now<=1.5 && slow.now>=1,'a slow graphics card gets fewer pixels, got '+slow.now);
const capped=run(()=>1/30,50);
assert.equal(capped.now,2,'when fewer pixels do not help, the detail comes back');
assert(capped.seen.length<=3,'and it does not keep trying: '+capped.seen);
// pieces that differ only in a few numbers are drawn as one, and come apart again when one of them is changed otherwise
{
  const {join,part,gather,JOINED}=await import('../bestiary/js/joined-parts.js');
  const root=new T.Group(),bone=new T.Bone(),skeleton=new T.Skeleton([bone]);root.add(bone);
  const skin=(name,x,more={})=>{
    const g=new T.BoxGeometry(1,1,1).translate(x,0,0),n=g.attributes.position.count;g.clearGroups();
    g.setAttribute('skinIndex',new T.BufferAttribute(new Uint8Array(n*4),4));
    g.setAttribute('skinWeight',new T.BufferAttribute(new Float32Array(n*4).fill(1),4));
    const m=new T.SkinnedMesh(g,new T.MeshStandardMaterial({name,...more}));root.add(m);m.bind(skeleton,new T.Matrix4());return m;
  };
  const gold=skin('gold',0,{color:0xff0000,metalness:.9}),silk=skin('silk',2,{color:0x00ff00,roughness:.3}),mist=skin('mist',4,{transparent:true}),
    flame=skin('flame',6);
  flame.material.onBeforeCompile=s=>{s.uniforms.uOwn={value:0};s.fragmentShader='uniform float uOwn;\n'+s.fragmentShader};
  root.updateMatrixWorld(true);
  const f={cid:'test',star:1},m={clips:[]};
  join(f,root,m);
  assert.equal(f.joined.length,1);
  const [{mesh,data,parts}]=f.joined,eye=new T.Layers();
  assert.equal(mesh.name,JOINED);assert.deepEqual(parts.map(p=>p.mesh),[gold,silk]);
  assert.equal(mesh.geometry.index.count,gold.geometry.index.count*2);
  assert.equal(mesh.geometry.attributes.position.getX(24),silk.geometry.attributes.position.getX(0));
  assert.deepEqual([gold,silk,mist,flame,mesh].map(o=>o.layers.test(eye)),[false,false,true,true,true]);
  assert.deepEqual([...data.a.slice(0,8)],[1,0,0,1,0,1,0,Math.fround(.3)]);
  const text={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  mesh.material.onBeforeCompile(text);
  assert(!/uniform (vec3 diffuse|vec3 emissive|float roughness|float metalness);/.test(text.fragmentShader),'the table takes the place of the settings');
  silk.material.emissive.set(0xffffff);silk.material.emissiveIntensity=2;gather([f]);
  assert.deepEqual([...data.b.slice(4,8)],[2,2,2,0],'a spell that lights up one piece still shows');
  silk.visible=false;gather([f]);assert(!mesh.visible && gold.layers.test(eye),'a hidden piece must not be drawn with the rest');
  silk.visible=true;gather([f]);assert(mesh.visible && !gold.layers.test(eye));
  part(f);assert(!mesh.parent && gold.layers.test(eye) && silk.layers.test(eye));
}
console.log('OK: plinths, podiums and water together, resolution steady');
