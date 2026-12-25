#!/usr/bin/env node
// Contact sheet of the philosophers' wands and spells (bestiary/js/wand.js, spells.js), for checking them by eye.
//   node tools/spell-shots.cjs [socrates plato ...] [floor=dark|pale] [on=humbaba] [out=/tmp/out]
// One row each: the wand close up, then the cast. The number is seconds from the start of the cast.
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),args=process.argv.slice(2);
const A=Object.fromEntries(args.filter(x=>x.includes('=')).map(x=>x.split('=')));
let who=args.filter(x=>!x.includes('='));
if(!who.length)who=fs.readdirSync(path.join(ROOT,'bestiary/models')).map(f=>/^ph-(?!lectern)(.+)\.glb$/.exec(f)?.[1]).filter(Boolean);
const OUT=A.out||'/tmp/out',PALE=A.floor==='pale',TIMES=[.5,1.1,1.62,1.95,2.3,2.7];
const MT={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.webp':'image/webp','.json':'application/json','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>fs.readFile(path.join(ROOT,decodeURIComponent(q.url.split('?')[0])),(e,b)=>{r.writeHead(e?404:200,{'content-type':MT[path.extname(q.url.split('?')[0])]||'application/octet-stream'});r.end(b)})).listen(0);
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const pg=await br.newPage({viewport:{width:360,height:330}});
  pg.on('pageerror',e=>console.log('ERROR',e.message));
  pg.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))console.log(m.text().slice(0,300))});
  await pg.goto(`http://localhost:${srv.address().port}/tools/signature-lab.html`);
  await pg.waitForFunction('window.labReady',null,{timeout:15000,polling:50});
  await pg.evaluate(([pale,foe])=>{lab.start(foe||'humbaba','ghoul',{star:1,range:3});
    if(pale){const m=new lab.T.Mesh(new lab.T.PlaneGeometry(40,40),new lab.T.MeshBasicMaterial({color:0xcdb892}));m.rotation.x=-Math.PI/2;m.position.y=.05;B.S.add(m);B.S.background=new lab.T.Color(0xcdb892);}},[PALE,A.on]);
  const rows=[];
  for(const id of who){
    await pg.evaluate(id=>B.seat(id),id);
    await pg.waitForFunction(id=>{lab.step(1,false);return lab.ready()&&B.observerId===id&&B.wand?.wand.name==='Wand of '+id},id,{timeout:40000,polling:60});
    const shots=await pg.evaluate(([id,times])=>{
      const out=[],snap=()=>{B.paintFrame();out.push(document.getElementById('cv').toDataURL('image/jpeg',.88))};
      B.battleLight.reset();for(let i=0;i<40;i++)lab.step(33,false);
      const V=lab.T.Vector3,q=new V(),keep=[B.C.position.clone(),B.C.quaternion.clone()];
      const tip=()=>{B.wand.wand.updateWorldMatrix(true,true);return B.wand.wand.localToWorld(q.set(0,.22,0))};
      tip();B.C.position.set(q.x+.55,q.y+.25,q.z+1.25);B.C.lookAt(q);snap();
      const f=[...B.figs.values()][0],wide=()=>{B.C.position.set(-1.8,3.6,8.2);B.C.lookAt(-1.9,1.1,.9)},
        near=()=>{const o=f.g.position;B.C.position.set(o.x+.5,3.4,o.z+6.6);B.C.lookAt(o.x,1.45,o.z)};
      B.wand.cast(B.clock.elapsedTime,f);let t=0;
      for(const stop of times){while(t<stop-1e-6){lab.step(1000/60,false);t+=1/60}stop<1.4?wide():near();snap()}
      B.C.position.copy(keep[0]);B.C.quaternion.copy(keep[1]);return out;
    },[id,TIMES]);
    rows.push(...shots.map((url,i)=>`<div><img src="${url}"><b>${i?TIMES[i-1]:id}</b></div>`));
  }
  const sheet=await br.newPage({viewport:{width:360*7,height:330*who.length}});
  await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(7,360px);background:#000;font:600 20px sans-serif;color:#fff}div{position:relative;height:330px}b{position:absolute;left:8px;top:6px;text-shadow:0 0 4px #000}img{display:block}</style>`+rows.join(''));
  const file=path.join(OUT,`spells-${who[0]}-${PALE?'pale':'dark'}.jpg`);
  await sheet.screenshot({path:file,type:'jpeg',quality:86});console.log(file);
  await br.close();srv.close();
})();
