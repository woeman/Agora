// node tools/test-shared-pictures.mjs
// One copy of every picture (bestiary/js/shared-pictures.js): the ranks of a champion share theirs, models that are still in
// use keep them when another goes, and a long match lets go of what nobody needs. Real models; no WebGL needed.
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
let decoded=0;
globalThis.createImageBitmap=async()=>{decoded++;return {width:1024,height:1024}};
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {sharePictures,retire}=await import('../bestiary/js/shared-pictures.js');

const loader=sharePictures(new GLTFLoader()),plain=new GLTFLoader();
const open=(file,by=loader)=>{const b=readFileSync(new URL(file+'.glb',root));return by.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')};
const maps=gl=>{const out=[];gl.scene.traverse(o=>{for(const [slot,t] of Object.entries(o.material||{}))if(t?.isTexture)out.push([o.name+' '+slot,t])});return out};
const READ=['wrapS','wrapT','magFilter','minFilter','anisotropy','colorSpace','channel','flipY','generateMipmaps'];

// Every map is read exactly as three.js would have set it up, and two maps that were one texture still are.
for(const file of ['ranks/nocturne/kraken-2','ranks/nocturne/karkadann-1','ranks/nocturne/lamassu-3','models/ph-ibnsina']){
  const a=maps(await open(file)),b=maps(await open(file,plain));
  assert.equal(a.length,b.length);
  a.forEach(([name,t],i)=>{
    assert.equal(name,b[i][0]);
    for(const k of READ)assert.equal(t[k],b[i][1][k],`${file} ${name} ${k}`);
    a.forEach(([,u],j)=>{if(b[i][1]===b[j][1])assert.equal(t,u,file+' '+name+' was one texture')});
  });
}
const before=decoded,one=await open('models/tiamat'),first=decoded-before;
const [two,three]=await Promise.all([open('ranks/nocturne/tiamat-2'),open('ranks/nocturne/tiamat-3')]);
assert(first>=3);
assert(decoded-before<first*2,`three ranks decoded ${decoded-before} pictures, one alone ${first}`);
const both=one.kit.textures.filter(t=>two.kit.textures.includes(t));
assert(both.length>=3,'the ranks share texture objects');
for(const t of both)assert.equal(t.source.version,1,'sharing must not mark a picture as changed: it would be sent again');

// Letting one rank go frees only what no other rank uses.
const freed=new Set();
for(const gl of [one,two,three])for(const t of gl.kit.textures)t.addEventListener('dispose',()=>freed.add(t));
one.kit.release();
assert(!both.some(t=>freed.has(t)));
two.kit.release();three.kit.release();
for(const t of both)assert(freed.has(t));
const again=decoded;await open('models/tiamat');
assert.equal(decoded-again,first,'a champion that comes back is decoded afresh');

// The board lets go of the longest unwanted model, one at a time, and never one that is standing, wanted or a philosopher.
const model=(wanted,n=40)=>{const m={state:'ok',wanted,released:0,kit:{textures:Array.from({length:n},()=>({source:{data:{width:1024,height:1024}}})),release(){m.released++}}};return m};
const now=1e6,models={old:model(0),older:model(-1e6),standing:model(-2e6),recent:model(now-1000),'ph-kant':model(0),
  'ranks/x-1':model(now),'ranks/x-1-echo':model(-3e6),loading:{state:'loading'}};
const board={models,figs:new Map([['a',{modelKey:'standing'}]]),battle:{}};
assert.equal(retire(board,now),null);board.battle=null;
const {older}=models;
assert.equal(retire(board,now),'older');assert.equal(older.released,1);assert(!models.older);
assert.equal(retire(board,now),'old');
assert.equal(retire(board,now),null);
board.models={old:model(0)};assert.equal(retire(board,now),null,'nothing goes while there is room');
console.log('shared pictures: ok');
