#!/usr/bin/env node
// Contact sheets of the three-star finishing moves (bestiary/js/finishers.js), for checking them by eye.
//   node tools/finisher-shots.cjs [roc ghoul ...] [shape=desk|phone] [lite=1] [by=N per sheet] [times=.2,.6] [films=dir] [out=/tmp/out]
// A row per creature, frames left to right in seconds; the blow lands at 1.2. One pair of stand-ins plays them all.
// A browser that cannot play H.264 (Playwright's own Chromium) needs films=dir, a folder of the same films as <id>.webm.
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),args=process.argv.slice(2);
const A=Object.fromEntries(args.filter(x=>x.includes('=')).map(x=>x.split('='))),names=args.filter(x=>!x.includes('='));
const OUT=A.out||'/tmp/out',PHONE=A.shape==='phone',[W,H]=PHONE?[230,500]:[448,252],TIMES=(A.times||'.2,.55,.9,1.15,1.25,1.6,2.02').split(',').map(Number),BY=+(A.by||(PHONE?3:6));
const MT={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary','.webp':'image/webp','.json':'application/json','.wasm':'application/wasm'};
const find=u=>A.films&&u.startsWith('/bestiary/art/finishers/')?path.join(A.films,path.basename(u,'.mp4')+'.webm'):path.join(ROOT,u);
const srv=http.createServer((q,r)=>fs.readFile(find(decodeURIComponent(q.url.split('?')[0])),(e,b)=>{r.writeHead(e?404:200,{'content-type':MT[path.extname(q.url.split('?')[0])]||'application/octet-stream'});r.end(b)})).listen(0);
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const pg=await br.newPage({viewport:{width:W,height:H}});
  pg.on('pageerror',e=>console.log('ERROR',e.message));
  pg.on('console',m=>{if(['error','warning'].includes(m.type())&&!/404|GPU stall|GL Driver/.test(m.text()))console.log(m.text().slice(0,300))});
  await pg.goto(`http://localhost:${srv.address().port}/tools/signature-lab.html`);
  await pg.waitForFunction('window.labReady',null,{timeout:20000,polling:50});
  const ids=await pg.evaluate(async()=>Object.keys((await import('/bestiary/js/finishers.js')).finishers));
  const u=await pg.evaluate(o=>lab.start('kusarikku','ghoul',o),{star:3,range:2,w:W,h:H});
  await pg.waitForFunction(()=>{lab.step(1,false);return lab.ready()},null,{timeout:60000,polling:80});
  await pg.evaluate(([u,lite,phone])=>{
    if(lite)B.lite=true;
    const C=B.C,mid=B.byUid(u.A).g.position.clone().lerp(B.byUid(u.V).g.position,.5);
    C.fov=38;C.position.set(mid.x+(phone?2.5:5),phone?9:5,mid.z+(phone?9:6));C.lookAt(mid);C.updateProjectionMatrix();
    for(let i=0;i<30;i++)lab.step(33,false);lab.step(33);
  },[u,+A.lite||0,PHONE]);
  const rows=[];
  for(const id of names.length?names:ids){
    const urls=await pg.evaluate(async([u,id,times])=>{
      const F=(await import('/bestiary/js/finishers.js')).finishers,a=B.byUid(u.A),v=B.byUid(u.V),cid=a.cid,keep=F[cid];
      const get=async id=>{const reel=B.finishers.prepare(id);for(let i=0;i<200&&!reel.ready;i++)await new Promise(r=>setTimeout(r,50));return reel};
      await get(cid);const reel=await get(id);if(!reel.ready)return ['its film did not load'];
      reel.video.play=()=>Promise.reject();       // turned by hand here, a frame at a time
      B.finishers.showAs=id;F[cid]={...F[id],col:F[id].col||(await import('/bestiary/js/signatures.js')).signatureOf({cid:id})?.col};
      B.battle.t=(B.battle.t||0)+20;v.unit.slainBy=u.A;
      B.finishers.cancel();B.battle={...B.battle,over:true};v.unit.alive=false;   // the last blow of a new fight, which always earns one
      const job=B.finishers.plan(v);if(!job)return ['no plan'];
      B.finishers.begin(job,()=>{},null);
      const list=[];let t=0;
      for(const stop of times){const n=Math.max(1,Math.round((stop-t)*60));for(let i=1;i<=n;i++)lab.step(1000/60,false);t+=n/60;
        await new Promise(r=>{reel.video.addEventListener('seeked',r,{once:true});reel.video.currentTime=stop});reel.texture.needsUpdate=true;B.paintFrame();list.push(document.getElementById('cv').toDataURL('image/jpeg',.88))}
      B.finishers.cancel();F[cid]=keep;return list;
    },[u,id,TIMES]);
    if(!urls[0].startsWith('data:')){console.log(id,urls[0]);continue}
    rows.push({id,urls});
  }
  const sheet=await br.newPage({viewport:{width:W*TIMES.length*(PHONE&&BY>1?1:1),height:H*BY}});
  for(let i=0;i<rows.length;i+=BY){
    const part=rows.slice(i,i+BY);
    await sheet.setViewportSize({width:W*TIMES.length,height:H*part.length});
    await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${TIMES.length},${W}px);background:#000;font:600 16px sans-serif;color:#fff}div{position:relative;height:${H}px}b{position:absolute;left:6px;top:4px;text-shadow:0 0 4px #000,0 0 4px #000}img{display:block}</style>`+
      part.map(r=>r.urls.map((x,j)=>`<div><img src="${x}"><b>${j?'':r.id+' '}${TIMES[j]}</b></div>`).join('')).join(''));
    const file=path.join(OUT,`${PHONE?'phone':'desk'}-${String(i/BY).padStart(2,'0')}.jpg`);
    await sheet.screenshot({path:file,type:'jpeg',quality:86});console.log(file,part.map(r=>r.id).join(' '));
  }
  await br.close();srv.close();
})();
