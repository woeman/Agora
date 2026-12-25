// node tools/test-finishers.mjs [creature ...]
// The three-star finishing moves (bestiary/js/finishers.js): every creature has one of its own, each draws something at
// every shape of screen, writes only real numbers, stays inside the room the two effect meshes have, and paints little with
// the one dear brush. Then the rules: who earns one and when, that nobody's death is lost, and that no fight is changed.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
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
const {SHAPES,shapeOf}=await import('../bestiary/js/finishers/shapes.js');
const only=process.argv.slice(2),ids=only.length?only:[...RIGGED].filter(id=>!id.startsWith('ph-'));
const wrong=[];const check=(ok,text)=>{if(!ok)wrong.push(text)};

for(const name of SHAPES){
  const s=shapeOf(name),cut=s.faces.reduce((n,[a,b,c])=>{const [p,q,r]=[a,b,c].map(i=>s.points[i]);return n+Math.abs((q.x-p.x)*(r.y-p.y)-(r.x-p.x)*(q.y-p.y))/2},0);
  const whole=Math.abs(s.points.reduce((n,p,i)=>{const q=s.points[(i+1)%s.points.length];return n+(p.x*q.y-q.x*p.y)/2},0));
  check(Math.abs(cut-whole)<whole*.02,`the shape "${name}" crosses itself (${cut.toFixed(2)} of ${whole.toFixed(2)})`);
}

// A board with two creatures and nothing else, and the real brushes.
function stand(lite,aspect){
  const scene=new T.Scene(),fx=nocturneEffects(scene,lite),camera=new T.PerspectiveCamera(38,aspect,.1,80);
  camera.position.set(0,9,8);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const [glow,smoke]=fx.group.children.filter(m=>m.isMesh);
  const fig=(uid,cid,star,side,x,z)=>{const g=new T.Group();g.add(new T.Group());g.position.set(x,0,z);scene.add(g);return {cid,star,side,g,body:g.children[0],size:1.2,acts:{},unit:{uid,cid,star,side,alive:true}}};
  const figs=[fig(1,'roc',3,'A',-1.5,2),fig(2,'ghoul',1,'B',1.5,-1),fig(3,'marid',3,'A',0,2),fig(4,'ghoul',1,'B',0,-2),fig(5,'djinn',2,'A',2,2)];
  const board={clock:{elapsedTime:0},battle:{t:0,over:false,units:figs.map(f=>f.unit)},battleLight:fx,lite,C:camera,playbackRate:1,
    byUid:id=>figs.find(f=>f.unit.uid===id)};
  return {fx,camera,glow,smoke,figs,board,fin:createFinishers(board)};
}
const area=(d,i)=>{ // of one quad, in square units on the sheet
  const p=j=>[d[i+j*11],d[i+j*11+1],d[i+j*11+2]],[a,b,c,e]=[0,1,2,3].map(p),s=(u,v)=>u.map((x,k)=>x-v[k]),x=(u,v)=>Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
  return x(s(c,a),s(e,b))/2;
};
let most=[0,0];
for(const [lite,aspect] of [[false,1.78],[false,.46],[true,.46],[true,2.1]]){
  const {fx,camera,glow,smoke,figs,board,fin}=stand(lite,aspect),h=2*Math.tan(19*Math.PI/180),screen=4*h*h*aspect;
  const room=[lite?1100:3500,lite?620:1100];
  for(const id of ids){
    if(!finishers[id])continue;
    const [a,v]=figs;a.cid=id;board.battle={...board.battle,t:0};v.unit.slainBy=1;
    const warn=console.warn;let broke=null;console.warn=(...x)=>{broke=x.join(' ')};
    let fell=0;assert(fin.begin(fin.plan(v),()=>fell++));
    let peak=[0,0],dear=0,least=1e9;
    while(fin.on){
      fx.tick(1/30);fx.paint(camera,(...x)=>fin.draw(...x));
      [glow,smoke].forEach((m,k)=>{
        const n=m.visible?m.geometry.drawRange.count/6:0,d=m.geometry.attributes.position.data.array;
        peak[k]=Math.max(peak[k],n);
        for(let j=0;j<n*44;j++)if(!Number.isFinite(d[j])){check(false,`${id}: writes a number that is not one`);break}
        if(k){let sum=0;for(let j=0;j<n;j++)if(d[j*44+9]===2)sum+=Math.min(screen,area(d,j*44));dear=Math.max(dear,sum/screen)}
        if(k && fin.age>.3 && fin.age<1.2)least=Math.min(least,n);
      });
      fin.tick(1/30);
    }
    console.warn=warn;
    const at=`${id} (${lite?'light':'full'}, ${aspect})`;
    check(!broke,`${at}: ${broke}`);check(fell===1,`${at}: its victim fell ${fell} times`);
    check(least>12,`${at}: hardly draws anything (${least})`);
    peak.forEach((n,k)=>{most[k]=Math.max(most[k],n/room[k]);check(n<=room[k]*.92,`${at}: ${n} ${k?'cut-outs':'lights'} at once, room for ${room[k]}`)});
    check(dear<=1.1,`${at}: smoke covers ${dear.toFixed(2)} screens`);
  }
}
const titles=new Map(),looks=new Map();
for(const id of ids){
  const f=finishers[id];check(f,`${id}: has no finishing move`);if(!f)continue;
  check(byId[id],`${id}: no such creature`);
  check(f.title && f.title.length<=26,`${id}: its title should be 1 to 26 letters`);
  check(!titles.has(f.title),`${id}: same title as ${titles.get(f.title)}`);titles.set(f.title,id);
  const text=f.draw.toString().replace(/\s+/g,'').replace(/[\d.]+/g,'#');check(!looks.has(text),`${id}: same picture as ${looks.get(text)}`);looks.set(text,id);
}
for(const id in finishers)check(RIGGED.has?.(id)??[...RIGGED].includes(id),`${id}: a finishing move for a creature with no body`);

// ---- the rules
{
  const {figs,board,fin}=stand(false,1.78),[roc,v,marid,w,two]=figs,B=board.battle;
  const run=job=>{fin.begin(job,()=>{});while(fin.on)fin.tick(.05)};
  v.unit.slainBy=5;assert.equal(fin.plan(v),null,'two stars do not earn one');
  v.unit.slainBy=null;assert.equal(fin.plan(v),null,'poison and the like have no author');
  v.unit.slainBy=1;const job=fin.plan(v);assert(job);
  assert.equal(fin.holds(()=>{}),false,'nothing waits before it begins');
  const order=[];
  assert(fin.begin(job,()=>order.push('first')));assert(fin.holds(()=>order.push('second')));
  assert.equal(fin.tick(.4),0,'the world holds its breath');assert.deepEqual(order,[]);
  w.unit.slainBy=3;assert.equal(fin.plan(w),null,'never two at once');
  while(fin.on)fin.tick(.05);
  assert.deepEqual(order,['first','second'],'everyone falls once, in order');
  assert.equal(fin.tick(.05),null,'the clock is given back');
  assert.equal(fin.plan(w),null,'not straight after another');
  B.t=6;run(fin.plan(w));
  B.t=20;v.unit.slainBy=1;assert.equal(fin.plan(v),null,'once a fight each');
  w.unit.alive=false;v.unit.slainBy=3;assert.equal(fin.plan(v),null,'and kept back when one foe is left');v.unit.slainBy=1;
  B.over=true;v.unit.alive=w.unit.alive=false;assert(fin.plan(v)?.last,'but the blow that ends it always gets one');
  fin.tick(4);assert.equal(fin.coming,false,'a blow that never lands is forgotten');
  board.still=true;assert.equal(fin.plan(v),null,'none with reduced motion');board.still=false;
  board.noFinishers=true;assert.equal(fin.plan(v),null,'none in a fight nobody is watching');board.noFinishers=false;
  B.t=25;let fell=0;fin.begin(fin.plan(v),()=>fell++);fin.cancel();assert.equal(fell,1,'skipping never loses a death');assert(!fin.on);
  B.t=30;fell=0;fin.begin(fin.plan(v),()=>fell++);fin.end();fin.tick(1);assert.equal(fell,1,'nor does a tap');
}
assert(HIT<END && END<=2,'over in two seconds');
if(wrong.length){console.error([...new Set(wrong)].join('\n'));process.exit(1)}
console.log(`Finishers: ${ids.length} creatures, all their own, at four shapes of screen. The fullest frame uses ${Math.round(most[0]*100)}% of the light and ${Math.round(most[1]*100)}% of the cut-outs there is room for.`);
