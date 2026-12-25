// node tools/test-signatures.mjs [creature ...]
// Every creature's own moves (bestiary/js/signatures.js): all of them are there, no two are alike, they begin and end at
// rest, they stay on the mark when the blow lands, the joints they bend exist in every rank, and they cost next to nothing.
import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('../bestiary/',import.meta.url);
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  if(file)return {url:new URL('js/vendor/'+file,root).href,shortCircuit:true};
  return next(name,context);
}});
const T=await import('three');
const {RIGGED}=await import('../bestiary/js/roster.js');
const {signatures,perform}=await import('../bestiary/js/signatures.js');
const {rankForm,modelFile}=await import('../bestiary/js/rank-forms.js');
const {nightForm}=await import('../bestiary/js/nocturne-ranks.js');
const {nocturneEffects}=await import('../bestiary/js/nocturne-effects.js');
// These four have a body but live in Europe, which nobody can play yet. Give them moves before it opens.
const waiting=new Set(['banshee','draugr','fenrir','sleipnir']);
const roster=[...RIGGED].filter(id=>!id.startsWith('ph-')&&!waiting.has(id)),only=process.argv.slice(2),ids=only.length?only:roster;
const QUADS=170,LITE=110;   // the most one mark may draw in a frame
const wrong=[];const check=(ok,text)=>{if(!ok)wrong.push(text)};

const joints=file=>{
  const b=readFileSync(new URL(file,root)),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
  return new Set((j.skins||[]).flatMap(s=>s.joints.map(i=>j.nodes[i].name)));
};
const fresh=()=>({x:0,y:0,z:0,rx:0,ry:0,rz:0,scale:1,bones:{},turn(name,axis,angle){assert('xyz'.includes(axis));(this.bones[name]||={x:0,y:0,z:0})[axis]+=angle}});
const size=o=>Math.max(...['x','y','z','rx','ry','rz'].map(k=>Math.abs(o[k])),Math.abs(o.scale-1),...Object.values(o.bones).flatMap(b=>Object.values(b).map(Math.abs)));
const finite=o=>Number.isFinite(size(o));

// count what a mark writes, on the real brushes
function painter(lite){
  const scene=new T.Scene(),fx=nocturneEffects(scene,lite),camera=new T.PerspectiveCamera(38,1,.1,80);
  camera.position.set(0,9,8);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const [glow,smoke]=fx.group.children.filter(m=>m.isMesh);
  const actor=()=>{const g=new T.Group(),body=new T.Group();g.add(body);scene.add(g);return {g,body,size:1.2,star:3}};
  const f=actor(),foe=actor();foe.g.position.set(0,0,-1);scene.updateMatrixWorld();
  return (draw,opts)=>{
    let most=0;
    for(let i=0;i<=24;i++){
      fx.reset();fx.sign(draw,f,{life:1,heading:1,crit:true,power:.3,contact:.4,target:foe,...opts});
      fx.tick(Math.min(.999,i/24));fx.paint(camera);
      const quads=[glow,smoke].reduce((n,m)=>n+(m.visible?m.geometry.drawRange.count/6:0),0);
      most=Math.max(most,quads);
      for(const m of [glow,smoke])if(m.visible){const d=m.geometry.attributes.position.data.array;for(let j=0;j<m.geometry.drawRange.count/6*44;j++)if(!Number.isFinite(d[j])){m.visible=false;assert.fail('a mark wrote a number that is not one, at '+i/24)}}
    }
    return most;
  };
}
// A creature may fight as its stand-in picture while its model loads: no bones, no mixer, and no error.
for(const id of ids){
  if(!signatures[id]?.strike)continue;
  const g=new T.Group(),body=new T.Group();g.add(body);
  const f={cid:id,g,body,size:1,act:{move:signatures[id].strike,t:0,contact:.4,n:0}};
  try{for(let i=0;i<20;i++)perform({battle:true},f,.05)}catch(e){check(false,`${id}: its picture can't strike: ${e.message}`)}
}
const full=painter(false),light=painter(true);
const seen=new Map();
let bones=0,marks=0;
for(const id of ids){
  const s=signatures[id];
  check(s,`${id}: has no moves of its own`);if(!s)continue;
  for(const [part,key] of [['strike','pose'],['strike','mark'],['hit','pose'],['hit','give'],['death','pose'],['death','draw']])check(s[part]?.[key]!=null,`${id}: no ${part}.${key}`);
  check(Number.isInteger(s.col),`${id}: no colour`);
  const files=[1,2,3].map(star=>modelFile((nightForm(id,star)||rankForm(id,star))?.key||id)).filter(Boolean);
  const rigs=files.map(f=>[f,existsSync(new URL(f,root))?joints(f):null]).filter(x=>x[1]);
  check(rigs.length,`${id}: found no model to check (${files})`);
  const used=new Set();
  const pose=(name,fn,arg,span)=>{
    if(!fn)return;
    for(let i=0;i<=40;i++){
      const o=fresh(),t=i/40*span;fn(t,o,arg,t*(arg.T||1));
      check(finite(o),`${id}: ${name} is not a number at ${t}`);
      Object.keys(o.bones).forEach(b=>used.add(b));
      if(name!=='death'){
        if(i===0||i===40)check(size(o)<.035,`${id}: ${name} does not ${i?'end':'begin'} at rest (${size(o).toFixed(2)})`);
        check(o.scale===1,`${id}: ${name} changes its size (only a death may)`);
        check(Math.hypot(o.x,o.z)<=.45,`${id}: ${name} leaves its square at ${t}`);
        if(t===1 && name!=='hit')check(Math.abs(o.x)<=.16 && o.z>=-.05 && o.z<=.25,`${id}: ${name} is off its mark when the blow lands`);
      }else if(i===0)check(size(o)<.05,`${id}: death does not begin at rest`);
    }
  };
  pose('strike',s.strike?.pose,{n:1,contact:.4},2);pose('strike',s.strike?.pose,{n:2,contact:.4},2);
  pose('cast',s.cast?.pose,{n:1,contact:.6},2);
  for(const side of [-1,1]){pose('hit',s.hit?.pose,{T:s.hit?.T||.42,power:1,side},1);pose('death',s.death?.pose,{T:s.death?.T||1.15,side},1)}
  check(s.hit?.give>=.2 && s.hit?.give<=1.6,`${id}: hit.give should be between .2 and 1.6`);
  const d=s.death||{};check((d.T??1.15)<=1.5 && (d.gate??.42)<(d.T??1.15) && (d.sink??.55)<(d.T??1.15)-.2,`${id}: death must be over in 1.5 s, with time to fall`);
  for(const b of used)for(const [f,has] of rigs)check(has.has(b),`${id}: ${f} has no joint "${b}"`);
  bones+=used.size;
  for(const [name,draw,follow] of [['strike.mark',s.strike?.mark],['cast.draw',s.cast?.draw,true],['cast.mark',s.cast?.mark],['hit.draw',s.hit?.draw],['death.draw',s.death?.draw,true]]){
    if(!draw)continue;marks++;
    const a=full(draw,{follow,col:s.col}),b=light(draw,{follow,col:s.col});
    check(a>0,`${id}: ${name} draws nothing`);check(a<=QUADS,`${id}: ${name} draws ${a} pieces at once (at most ${QUADS})`);check(b<=LITE,`${id}: ${name} draws ${b} pieces on a light device (at most ${LITE})`);
  }
  for(const part of ['strike','cast','hit','death'])for(const key of ['pose','mark','draw']){
    const fn=s[part]?.[key];if(!fn)continue;
    const text=fn.toString().replace(/\s+/g,'').replace(/[\d.]+/g,'#');
    check(!seen.has(text),`${id}: ${part}.${key} is the same move as ${seen.get(text)}`);seen.set(text,`${id} ${part}.${key}`);
  }
}
if(wrong.length){console.error(wrong.join('\n'));process.exit(1)}
console.log(`Signatures: ${ids.length} creatures, ${marks} marks, ${bones} joints bent, all distinct, at rest at both ends, on the mark at contact.`);
