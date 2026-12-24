// node tools/test-steady.mjs
// What keeps the picture steady: every plinth drawn together (bestiary/js/plinths.js), and a resolution that eases off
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
console.log('OK: plinths together, resolution steady');
