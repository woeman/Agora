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
const {plinth,createPlinths}=await import('../bestiary/js/plinths.js');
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
