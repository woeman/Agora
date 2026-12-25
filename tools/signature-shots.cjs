#!/usr/bin/env node
// Contact sheets of the creatures' own moves (bestiary/js/signatures.js), for checking them by eye.
//   node tools/signature-shots.cjs karkadann [ghoul] [star=1] [range=2] [view=front|side] [out=/tmp/out] [rows=strike,cast,hit,death] [foe=humbaba]
// One JPEG per creature: a row per move, frames left to right. The number is seconds from the start of the move.
// In "hit" and "death" the creature named is the one struck, seen on the far square.
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),args=process.argv.slice(2);
const A=Object.fromEntries(args.filter(x=>x.includes('=')).map(x=>x.split('='))),who=args.filter(x=>!x.includes('='));
const OUT=A.out||'/tmp/out',STAR=+(A.star||1),ROWS=(A.rows||'strike,cast,hit,death').split(',');
const TIMES={strike:[.1,.2,.3,.4,.5,.65,.85],cast:[.1,.25,.4,.55,.7,.9,1.2],hit:[.33,.38,.44,.52,.62,.75,.95],death:[.1,.25,.4,.55,.7,.9,1.1]};
const MT={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.webp':'image/webp','.json':'application/json','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>fs.readFile(path.join(ROOT,decodeURIComponent(q.url.split('?')[0])),(e,b)=>{r.writeHead(e?404:200,{'content-type':MT[path.extname(q.url.split('?')[0])]||'application/octet-stream'});r.end(b)})).listen(0);
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  for(const id of who){
    const frames=(await Promise.all(ROWS.map(async row=>{
      const frames=[];
      const pg=await br.newPage({viewport:{width:360,height:330}});
      pg.on('pageerror',e=>console.log(id,row,'ERROR',e.message));
      pg.on('console',m=>{if(['error'].includes(m.type())&&!/404/.test(m.text()))console.log(id,row,m.text().slice(0,300))});
      const T0=Date.now(),lap=n=>A.time&&console.log(id,row,n,Date.now()-T0);
      await pg.goto(`http://localhost:${srv.address().port}/tools/signature-lab.html`);
      await pg.waitForFunction('window.labReady',null,{timeout:15000,polling:50});
      const struck=row==='hit'||row==='death',foe=A.foe||(id==='ghoul'?'humbaba':'ghoul');
      const range=await pg.evaluate(async([id,struck,far])=>struck?1:far||Math.min(3,(await import('/bestiary/js/data.js')).byId[id].range||1),[id,struck,+A.range||0]);
      const u=await pg.evaluate(([a,b,o])=>lab.start(a,b,o),[struck?foe:id,struck?id:foe,{star:struck?1:STAR,foeStar:struck?STAR:1,range}]);
      await pg.waitForFunction(()=>{lab.step(1,false);return lab.ready()},null,{timeout:30000,polling:80}).catch(async()=>console.log(id,row,'still loading',await pg.evaluate(()=>lab.busy())));
      lap('loaded');
      // fliers are already up; drawn once so that the shaders exist
      await pg.evaluate(()=>{for(let i=0;i<70;i++)lab.step(33,false);lab.step(33)});
      await pg.evaluate(([row,u,range])=>{
        const max=lab.battle.units.find(x=>x.uid===u.V).maxhp,n=Math.round(max*(row==='death'?.2:.1));
        const hit=[{t:'dmg',u:u.V,n,how:row==='cast'?'ab':undefined}];
        if(row==='death')lab.events([{t:'die',u:u.V}]);
        else if(row==='cast')lab.events([{t:'cast',u:u.A,name:'',target:u.V},...hit]);
        else lab.events([{t:'atk',a:u.A,b:u.V,ranged:range>1&&row!=='hit'},...hit]);
        B.slowMo=B.hitStop=0; // the lab's one victim is always the last of its side; show its death at full speed
      },[row,u,range]);
      lap('settled');let t=0;
      for(const stop of TIMES[row]){
        await pg.evaluate(n=>{for(let i=1;i<=n;i++)lab.step(1000/60,i===n)},Math.max(1,Math.round((stop-t)*60)));t=stop;
        if(!struck)await pg.evaluate(([u,view])=>{ // keep a flying attacker in the picture
          const f=B.byUid(u.A),v=B.byUid(u.V),q=new lab.T.Vector3();if(!f.air)return;
          f.body.getWorldPosition(q);q.y+=.4;q.lerp(v.g.position,.35);
          const [x,y,z]=view==='front'?[0,5,5]:view==='side'?[4.5,1,0]:[4.6,3,3.2];
          B.C.position.set(q.x+x,q.y+y,q.z+z);B.C.lookAt(q);
        },[u,A.view]);
        frames.push({row,t:stop,url:await pg.evaluate(()=>{B.paintFrame();return document.getElementById('cv').toDataURL('image/jpeg',.86)})});
      }
      lap('shot');await pg.close();return frames;
    }))).flat();
    const pg=await br.newPage({viewport:{width:360*7,height:330*ROWS.length}});
    await pg.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(7,360px);background:#000;font:600 20px sans-serif;color:#fff}div{position:relative;height:330px}b{position:absolute;left:8px;top:6px;text-shadow:0 0 4px #000}img{display:block}</style>`+
      frames.map(f=>`<div><img src="${f.url}"><b>${f.t===TIMES[f.row][0]?id+' '+f.row+' ':''}${f.t}</b></div>`).join(''));
    const file=path.join(OUT,`${id}-${STAR}.jpg`);
    await pg.screenshot({path:file,type:'jpeg',quality:84});await pg.close();console.log(file);
  }
  await br.close();srv.close();
})();
