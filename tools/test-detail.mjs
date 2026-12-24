// node tools/test-detail.mjs
// The board's lighter copies (bestiary/js/detail.js): same vertices and skeleton, far fewer triangles, one shadow solid,
// full sculpture close up. Real models, real worker code; no WebGL needed.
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
// the worker module, run in this thread
let page;
globalThis.postMessage=data=>page.onmessage({data});
globalThis.Worker=class{constructor(){page=this}postMessage(data){globalThis.onmessage({data})}terminate(){}};
await import('../bestiary/js/detail-worker.js');
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {lighten,wear,shed,chooseDetail,shadowSolids}=await import('../bestiary/js/detail.js');
const {skinClone}=await import('../bestiary/js/pose.js');

const triangles=root=>{let n=0;root.traverse(o=>{if(o.isMesh && o.geometry.index)n+=o.geometry.index.count/3});return n};
for(const file of ['ranks/nocturne/ghoul-1','ranks/nocturne/marid-2','models/tiamat','models/ph-ibnsina']){
  const b=readFileSync(new URL(file+'.glb',root));
  const gl=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
  const model=new T.Group();model.add(gl.scene);
  gl.scene.scale.setScalar(1.15/new T.Box3().setFromObject(gl.scene).getSize(new T.Vector3()).y);
  // joining the philosophers' garments under one skeleton must not move a vertex
  const skins=[],spots=()=>skins.flatMap(o=>[0,.3,.7].map(k=>o.getVertexPosition(Math.floor(k*o.geometry.attributes.position.count),new T.Vector3()).applyMatrix4(o.matrixWorld)));
  model.updateMatrixWorld(true);model.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)});
  const bones=[...new Set(skins.flatMap(o=>o.skeleton.bones))];
  bones.forEach((b,i)=>b.rotateX(.1*Math.sin(i)));model.updateMatrixWorld(true);for(const o of skins)o.skeleton.update();
  const stood=spots();
  const before=triangles(model),made=await lighten(model,()=>true);
  assert.equal(new Set(skins.map(o=>o.skeleton)).size,1,file+' needs one skeleton');
  skins[0].skeleton.update();spots().forEach((v,i)=>assert(v.distanceTo(stood[i])<1e-3,file+' moved a vertex'));
  assert(made,file+' got no lighter copies');
  assert.equal(triangles(model),before,'the source sculpture must stay whole');
  for(const [,[full,...lists]] of made.levels)for(const g of lists){
    assert.equal(g.attributes.position,full.attributes.position,'a lighter copy must share its vertices');
    let top=0;for(const i of g.index.array)top=Math.max(top,i);
    assert(top<full.attributes.position.count && g.index.count%3===0 && g.index.count<=full.index.count);
  }
  const copy=skinClone(model);copy.traverse(o=>{if(o.isMesh)o.castShadow=true});
  const f={g:new T.Group(),body:new T.Group()};f.g.add(f.body);f.body.add(copy);wear(f,copy,made);
  f.g.updateMatrixWorld(true);
  const camera=new T.PerspectiveCamera(38,1.6,.1,80);
  const board={C:camera,R:{domElement:{height:1800}},standing:()=>[f]};
  const look=d=>{camera.position.set(0,1,d);camera.lookAt(0,.6,0);camera.updateMatrixWorld();chooseDetail(board);return triangles(copy)};
  const shade=f.detail.shade?triangles(f.detail.shade):0;
  const far=look(18)-shade,near=look(1.5)-shade;
  assert.equal(near,before,file+' must be whole close up');
  assert(far<before*.6,`${file} is still ${far} of ${before} triangles on the board`);
  // the shadow solid stands in only while the shadow is drawn
  if(f.detail.shade){
    assert(shade<14000);
    let during;
    const R={shadowMap:{render(){during=[f.detail.shade.visible,f.detail.cast.some(o=>o.castShadow)]}}};
    shadowSolids(R,()=>[f]);R.shadowMap.render();
    assert.deepEqual(during,[true,false]);
    assert(!f.detail.shade.visible && f.detail.cast.every(o=>o.castShadow));
    f.detail.cast[0].visible=false;R.shadowMap.render();
    assert.deepEqual(during,[false,true],'a hidden part must bring the ordinary shadows back');
    // the solid follows the same bones: its extent matches the sculpture's
    const size=o=>new T.Box3().setFromObject(o,true).getSize(new T.Vector3());
    f.detail.cast[0].visible=true;
    const all=new T.Box3();for(const o of f.detail.cast)all.expandByObject(o,true);
    const a=all.getSize(new T.Vector3()),c=size(f.detail.shade);
    for(const k of 'xyz')assert(Math.abs(a[k]-c[k])<.09,`${file} shadow is ${c[k].toFixed(2)} not ${a[k].toFixed(2)} on ${k}`);
  }
  shed(f);assert.equal(f.detail,null);
  console.log(`${file}: ${before} triangles, ${far} on the board, shadow ${shade}`);
}
console.log('PASS lighter copies share their vertices, stay whole close up, and cast one matching shadow');
