#!/usr/bin/env node
// Film strips of the philosophers' movement (bestiary/js/oratory.js) and of the hand on the wand (grip.js), to check by eye.
//   node tools/gesture-shots.cjs [socrates plato ...] [clip=explain,cast] [every=.35] [out=/tmp/out]
// One row for each performance; `cast`, `win`, `loss`, `choose` and `rest` are played as the game plays them. The last picture is the grip.
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),args=process.argv.slice(2);
const A=Object.fromEntries(args.filter(x=>x.includes('=')).map(x=>x.split('=')));
let who=args.filter(x=>!x.includes('='));
if(!who.length)who=fs.readdirSync(path.join(ROOT,'bestiary/models')).map(f=>/^ph-(?!lectern)(.+)\.glb$/.exec(f)?.[1]).filter(Boolean);
const OUT=A.out||'/tmp/out',W=+A.w||200,H=+A.h||260,COLS=+A.cols||9,CLIPS=(A.clip||'talk,cast').split(','),EVERY=+A.every||.35;
const MT={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.webp':'image/webp','.json':'application/json','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>fs.readFile(path.join(ROOT,decodeURIComponent(q.url.split('?')[0])),(e,b)=>{r.writeHead(e?404:200,{'content-type':MT[path.extname(q.url.split('?')[0])]||'application/octet-stream'});r.end(b)})).listen(0);
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const pg=await br.newPage({viewport:{width:W,height:H}});
  pg.on('pageerror',e=>console.log('ERROR',e.message));
  pg.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))console.log(m.text().slice(0,300))});
  await pg.goto(`http://localhost:${srv.address().port}/tools/signature-lab.html`);
  await pg.waitForFunction('window.labReady',null,{timeout:15000,polling:50});
  await pg.evaluate(([w,h])=>{lab.start('ghoul','ghoul',{range:3,w,h})},[W,H]);
  const rows=[];
  for(const id of who){
    await pg.evaluate(id=>B.seat(id),id);
    await pg.waitForFunction(id=>{lab.step(1,false);return lab.ready()&&B.observerId===id&&B.wand?.wand.name==='Wand of '+id},id,{timeout:40000,polling:60});
    const shots=await pg.evaluate(([id,clips,every,cols])=>{
      const out=[],snap=t=>{B.paintFrame();out.push([t,document.getElementById('cv').toDataURL('image/jpeg',.88)])},V=lab.T.Vector3;
      const face=B.guest.parent.getWorldQuaternion(new lab.T.Quaternion()),at=B.guest.getWorldPosition(new V()),run=s=>{for(let t=0;t<s-1e-6;t+=1/60)lab.step(1000/60,false)};
      const view=(dx,dy,dz,look,far)=>{B.C.position.copy(new V(dx,dy,dz).multiplyScalar(far).applyQuaternion(face).add(at));B.C.lookAt(at.x,at.y+look,at.z)};
      B.battleLight.reset();run(2);
      for(const clip of clips){
        view(.42,.42,1,.85,4.1);
        const f=[...B.figs.values()][0],talk=clip==='talk';
        if(clip==='cast')B.wand.cast(B.clock.elapsedTime,f);
        else if(['win','loss','choose','upgrade'].includes(clip))B.observe.react(clip,B.clock.elapsedTime);
        else if(talk)B.observe.pose.show(B.observe.pose.manner.talk[0],B.clock.elapsedTime);
        else if(clip==='rest')B.observe.pose.show('listen',B.clock.elapsedTime);
        else B.observe.pose.show(clip,B.clock.elapsedTime);
        for(let i=0;i<cols-1;i++){run(i?every:.05);snap(clip+' '+(i*every).toFixed(1))}
        const q=B.wand.wand.getWorldPosition(new V());B.C.position.copy(new V(.5,.25,.85).applyQuaternion(face).add(q));B.C.lookAt(q);snap('');
      }
      return out;
    },[id,CLIPS,EVERY,COLS]);
    rows.push(...shots.map(([t,url],i)=>`<div><img src="${url}"><b>${i?'':id+' '}${t}</b></div>`));
  }
  const n=rows.length/COLS,sheet=await br.newPage({viewport:{width:W*COLS,height:H*n}});
  await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${COLS},${W}px);background:#000;font:600 14px sans-serif;color:#fff}div{position:relative;height:${H}px}b{position:absolute;left:5px;top:3px;text-shadow:0 0 4px #000}img{display:block}</style>`+rows.join(''));
  const file=path.join(OUT,`gestures-${who[0]}.jpg`);
  await sheet.screenshot({path:file,type:'jpeg',quality:88});console.log(file);
  await br.close();srv.close();
})();
