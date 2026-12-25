// node tools/test-finishers.mjs [creature ...]
// The three-star finishing moves (bestiary/js/finishers.js): every creature has a film of its own, the right length and not
// too heavy for a phone, and its sparks draw at every shape of screen, in real numbers and in the room there is. Then the
// rules: who earns one and when, that a film still on its way is not waited for, that nobody's death is lost, and that no
// fight is changed.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const root=new URL('../bestiary/',import.meta.url);
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  if(file)return {url:new URL('js/vendor/'+file,root).href,shortCircuit:true};
  return next(name,context);
}});
const T=await import('three');
const {RIGGED}=await import('../bestiary/js/roster.js');
const {byId}=await import('../bestiary/js/data.js');
const {finishers,createFinishers,HIT,END}=await import('../bestiary/js/finishers.js');
const {nocturneEffects}=await import('../bestiary/js/nocturne-effects.js');
const only=process.argv.slice(2),ids=only.length?only:[...RIGGED].filter(id=>!id.startsWith('ph-'));
const wrong=[];const check=(ok,text)=>{if(!ok)wrong.push(text)};

// A film that plays as fast as it is told to, in place of the browser's.
const films=new URL('art/finishers/',root);let refuse=false,late=0;
const video=()=>{const v={currentTime:0,playbackRate:1,readyState:4,paused:true,seeking:false,videoWidth:1280,videoHeight:720,setAttribute(){},removeAttribute(){},load(){},
  addEventListener(name,done){queueMicrotask(done)},play(){if(refuse)return Promise.reject(new Error('no'));v.paused=false;v.begun=0;return Promise.resolve()},pause(){v.paused=true},
  step(dt){if(!v.paused && (v.begun+=dt)>late)v.currentTime+=dt*v.playbackRate}};playing.add(v);return v};
const playing=new Set();
globalThis.document={createElement:tag=>tag==='video'?video():null};
let asked=[];globalThis.fetch=async path=>{asked.push(path);return {ok:true,blob:async()=>({arrayBuffer:async()=>new ArrayBuffer(8)})}};
URL.createObjectURL=()=>'blob:x';URL.revokeObjectURL=()=>{};
const settle=()=>new Promise(r=>setTimeout(r));

// A board with two creatures and nothing else, and the real brushes.
function stand(lite,aspect){
  const scene=new T.Scene(),fx=nocturneEffects(scene,lite),camera=new T.PerspectiveCamera(38,aspect,.1,80);
  camera.position.set(0,9,8);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const [glow]=fx.group.children.filter(m=>m.isMesh);
  const fig=(uid,cid,star,side,x,z)=>{const g=new T.Group();g.add(new T.Group());g.position.set(x,0,z);scene.add(g);return {cid,star,side,g,body:g.children[0],size:1.2,acts:{},unit:{uid,cid,star,side,alive:true}}};
  const figs=[fig(1,'roc',3,'A',-1.5,2),fig(2,'ghoul',1,'B',1.5,-1),fig(3,'marid',3,'A',0,2),fig(4,'ghoul',1,'B',0,-2),fig(5,'djinn',2,'A',2,2)];
  const board={S:scene,figs:new Map(figs.map(f=>[f.unit.uid,f])),clock:{elapsedTime:0},battle:{t:0,over:false,units:figs.map(f=>f.unit)},battleLight:fx,lite,C:camera,playbackRate:1,
    byUid:id=>figs.find(f=>f.unit.uid===id)};
  return {fx,camera,glow,figs,board,fin:createFinishers(board)};
}
const run=(fin,dt=1/60)=>{for(const v of playing)v.step(dt);return fin.tick(dt)};
let most=0;
for(const [lite,aspect] of [[false,1.78],[false,.46],[true,.46],[true,2.1]]){
  const {fx,camera,glow,figs,board,fin}=stand(lite,aspect),room=lite?1100:3500,[a,v]=figs;
  a.cid=ids[0];fin.prepare(a.cid);await settle();v.unit.slainBy=1;
  let fell=0,covered=0,frames=0;assert(fin.begin(fin.plan(v),()=>fell++));
  assert(Number.isFinite(fin.clock(a,.016))&&Number.isFinite(fin.clock(v,.016)),"it may begin halfway through a frame, before its own clock has run");
  while(fin.on){
    fx.tick(1/60);fx.paint(camera,fin);frames++;covered+=fin.covers;
    const n=glow.visible?glow.geometry.drawRange.count/6:0,d=glow.geometry.attributes.position.data.array;
    for(let j=0;j<n*44;j++)if(!Number.isFinite(d[j])){check(false,'the sparks write a number that is not one');break}
    if(fin.age>.4 && fin.age<1.9)check(n>10,`no sparks at ${fin.age.toFixed(2)} s`);
    most=Math.max(most,n/room);run(fin);
  }
  check(fell===1,`its victim fell ${fell} times`);check(most<=.92,'too many sparks');
  check(covered/frames>.5 && covered/frames<.7,`the film stands alone for ${covered} of ${frames} frames`);
  assert(!board.S.children.find(m=>m.name==='Finishing film').visible,'the sheet is put away');
}
// Length and size, read from the file itself.
const lengthOf=b=>{const i=b.indexOf('mvhd')+4;return b[i]?0:b.readUInt32BE(i+16)/b.readUInt32BE(i+12)};
let bytes=0;
const titles=new Map();
for(const id of ids){
  const f=finishers[id];check(f,`${id}: has no finishing move`);if(!f)continue;
  check(byId[id],`${id}: no such creature`);
  check(f.title && f.title.length<=26,`${id}: its title should be 1 to 26 letters`);
  check(!titles.has(f.title),`${id}: same title as ${titles.get(f.title)}`);titles.set(f.title,id);
  check(f.focus.length===2 && f.focus.every(x=>x>=0 && x<=1),`${id}: its focus is off the picture`);
  let b;try{b=readFileSync(new URL(id+'.mp4',films))}catch{check(false,`${id}: has no film`);continue}
  bytes+=b.length;check(b.length<1.6e6,`${id}: its film is ${(b.length/1e6).toFixed(1)} MB, 1.6 at most`);
  check(b.indexOf('moov')<b.indexOf('mdat'),`${id}: its film should start with its index (faststart)`);
  check(b.includes('avc1') && b.includes('mp4a'),`${id}: its film should be H.264 with AAC sound`);
  check(Math.abs(lengthOf(b)-END)<.12,`${id}: its film runs ${lengthOf(b).toFixed(2)} s, ${END} wanted`);
}
for(const id in finishers)check(RIGGED.has?.(id)??[...RIGGED].includes(id),`${id}: a finishing move for a creature with no body`);

for(const file of readdirSync(films))check(finishers[file.replace('.mp4','')],`${file}: a film for no one`);

// ---- the rules
{
  const {figs,board,fin}=stand(false,1.78),[roc,v,marid,w,two]=figs,B=board.battle;
  const go=job=>{fin.begin(job,()=>{});while(fin.on)run(fin,.05)};
  v.unit.slainBy=1;assert.equal(fin.plan(v),null,'none while its film is still on its way');
  asked=[];fin.prepare('roc');fin.prepare('roc');fin.prepare('marid');await settle();assert.equal(asked.length,2,'each is fetched once');
  v.unit.slainBy=5;assert.equal(fin.plan(v),null,'two stars do not earn one');
  v.unit.slainBy=null;assert.equal(fin.plan(v),null,'poison and the like have no author');
  v.unit.slainBy=1;const job=fin.plan(v);assert(job);
  assert.equal(fin.holds(()=>{}),false,'nothing waits before it begins');
  const order=[];
  assert(fin.begin(job,()=>order.push('first')));assert(fin.holds(()=>order.push('second')));
  assert.equal(run(fin,.05),0,'the world holds its breath');assert.deepEqual(order,[]);
  w.unit.slainBy=3;assert.equal(fin.plan(w),null,'never two at once');
  while(fin.on)run(fin,.05);
  assert.deepEqual(order,['first','second'],'everyone falls once, in order');
  assert.equal(fin.tick(.05),null,'the clock is given back');
  assert.equal(fin.plan(w),null,'not straight after another');
  B.t=6;go(fin.plan(w));
  B.t=20;v.unit.slainBy=1;assert.equal(fin.plan(v),null,'once a fight each');
  w.unit.alive=false;v.unit.slainBy=3;assert.equal(fin.plan(v),null,'and kept back when one foe is left');v.unit.slainBy=1;
  B.over=true;v.unit.alive=w.unit.alive=false;assert(fin.plan(v)?.last,'but the blow that ends it always gets one');
  fin.tick(4);assert.equal(fin.coming,false,'a blow that never lands is forgotten');
  board.still=true;assert.equal(fin.plan(v),null,'none with reduced motion');board.still=false;
  board.noFinishers=true;assert.equal(fin.plan(v),null,'none in a fight nobody is watching');board.noFinishers=false;
  B.t=25;let fell=0;fin.begin(fin.plan(v),()=>fell++);fin.cancel();assert.equal(fell,1,'skipping never loses a death');assert(!fin.on);
  B.t=30;fell=0;fin.begin(fin.plan(v),()=>fell++);fin.end();fin.tick(1);assert.equal(fell,1,'nor does a tap');
  // The film leads: one that starts late holds the blow back with it, and one that will not play is turned by hand.
  const hit=(slow,no)=>{late=slow;refuse=no;let at=null,seen=0;B.t+=20;B.over=true;board.battle={...B};
    fin.begin(fin.plan(v),()=>{at=seen;});const f=[...playing].find(x=>!x.paused)||null;
    return (async()=>{await settle();while(fin.on){run(fin);if(at===0){at=f?f.currentTime:-1}seen=0}late=0;refuse=false;return at})()};
  const shown=await hit(.12,false);assert(Math.abs(shown-HIT)<.07,`the blow falls on the frame that shows it (${shown})`);
  assert.equal(await hit(0,true),-1,'and a phone that refuses to play still gets its blow');
  // No more than a handful of films are held, and never one whose creature stands on the board is dropped.
  for(const id of Object.keys(finishers))fin.prepare(id);await settle();asked=[];
  fin.prepare('roc');fin.prepare('marid');assert.equal(asked.length,0,'those on the board are kept');
  fin.prepare('anzu');assert.equal(asked.length,1,'the oldest of the others is let go');
}
assert(HIT<END && END<=2.5,'over in two and a half seconds');
if(wrong.length){console.error([...new Set(wrong)].join('\n'));process.exit(1)}
console.log(`Finishers: ${ids.length} creatures, each with a film of its own, ${Math.round(bytes/1e6)} MB in all. The sparks use at most ${Math.round(most*100)}% of the light there is room for.`);
