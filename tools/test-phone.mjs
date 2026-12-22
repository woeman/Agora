// Run with Node and Google Chrome. Uses a disposable browser profile and
// an isolated local origin, never a player's live site or saved match.
import {createServer} from 'node:http';
import {readFile, mkdtemp, rm} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import assert from 'node:assert/strict';

// The Sapphire Night layout check and the Regions & sandbox trial went with those screens (Will, Dec 18).
async function quickPlay(damavand=false){
  const done=msg=>fetch('/trial-result',{method:'POST',body:msg});
  const frame=document.querySelector('iframe');
  const one=s=>frame.contentDocument.querySelector(s);
  const win=()=>frame.contentWindow;
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  async function visit(src){
    const load=new Promise(resolve=>frame.onload=resolve);
    frame.src=src;
    await load;
  }
  async function waitFor(test,what){
    for(let i=0;i<280;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,50));
    }
    throw Error('Missing '+what);
  }
  try{
    localStorage.removeItem('agora-court-rigs-v1');
    localStorage.removeItem('agora-modes-flat');
    localStorage.removeItem('agora-calm');
    localStorage.setItem('agora-quality','low');
    localStorage.setItem('agora-bestiary-music-v1','off');
    if(damavand){
      // The three high-detail kings get a fresh GPU process and timer.
      frame.width=390;frame.height=844;
      const errors=[];
      const ready=n=>!one('#clips').disabled && one('#stars [aria-pressed=true]')?.value===String(n);
      await visit('/bestiary/gallery.html?star=3#zahhak');
      const titles=['The Usurper','The Serpent King','The Prisoner of Damavand'];
      const logError=win().console.error;
      win().console.error=(...args)=>{errors.push(args.join(' '));logError(...args)};
      for(const rank of [3,1,2]){
        if(rank!==3)one('#stars button[value="'+rank+'"]').click();
        await waitFor(()=>ready(rank),'Zahhak rank '+rank);
        check(one('#gMeta').textContent.includes(titles[rank-1]),'wrong Zahhak caption');
        const file='/ranks/nocturne/zahhak-'+rank+'.glb';
        check(win().performance.getEntriesByType('resource').some(e=>e.name.endsWith(file)),'missing '+file);
        const select=one('#take'),cast=one('#take [data-clip=cast]');
        check(select.options.length===13 && cast?.textContent==='Curse of Damavand','missing Damavand clips');
        select.value=cast.value;
        select.dispatchEvent(new (win().Event)('change'));
        const context=one('#gGl').getContext('webgl2');
        // Scrub both releases, including the animated skin and instanced venom.
        for(const value of [395,528]){
          one('#scrub').value=value;
          one('#scrub').dispatchEvent(new (win().Event)('input'));
          await new Promise(resolve=>win().requestAnimationFrame(()=>win().requestAnimationFrame(resolve)));
          check(context && !context.isContextLost() && context.getError()===context.NO_ERROR,'Damavand WebGL error');
        }
        check(!errors.length,errors.join(' '));
      }
      return done('PASS Zahhak XII, all three Gallery models and both cobra releases on a 390 px screen');
    }
    await visit('/bestiary/modes/agora.html?mode=prototype&seed=50&tut=0');
    check(one('html[data-nocturne]'),'Nocturne default in Quick Play');
    check(one('#bench img.rank-face')?.src.endsWith('/art/paintings/girtablilu-1.jpg'),'starter');
    one('[data-invite]').click();
    one('[data-fill]').click();
    const player=()=>Array.from(win().__b3?.figs.values()||[]).find(f=>f.cid==='girtablilu' && f.side==='A');
    await waitFor(()=>player()?.gateTips?.gateTip && player().star===1,'starter rig');
    const offer=n=>one('#shop button.card[aria-label^="Girtablilu"] '+(n===1?'.nocturne-face':'[data-rank="'+n+'"]'))?.closest('button');
    check(offer(1),'one-star offer');offer(1).click();
    check(!offer(2)&&offer(1)&&/Upgrade/.test(offer(1).textContent),'a pair still offers the one-star painting, tagged as an upgrade');offer(1).click();
    await waitFor(()=>player()?.modelKey==='ranks/girtablilu-2' && player().gateTips?.gateTip,'two-star upgrade');
    one('[data-a=fight]').click();
    await waitFor(()=>player()?.inBattle && player().star===2 && player().acts?.cast,'promoted fighter');
    await visit('/bestiary/gallery.html?star=3#girtablilu');
    const ready=n=>!one('#clips').disabled && one('#stars [aria-pressed=true]')?.value===String(n);
    await waitFor(()=>ready(3),'three-star gallery');
    check(one('#gMeta').textContent.includes('Eater of the Sun'),'three-star caption');
    const take=one('#take');
    take.value=take.querySelector('[data-clip=cast]').value;
    take.dispatchEvent(new (win().Event)('change'));
    one('#play').click();
    one('#stars button[value="1"]').click();
    one('#stars button[value="2"]').click();
    await waitFor(()=>ready(2),'rapid rank change');
    check(take.selectedOptions[0].dataset.clip==='cast' && one('#play').textContent==='Play','lost paused stinger pose');
    check(win().performance.getEntriesByType('resource').some(e=>e.name.endsWith('ranks/girtablilu-2.glb')),'rank-specific GLB');
    // Exercise the full-detail dragon in the real Gallery on mobile.
    frame.width=390;frame.height=844;
    await visit('/bestiary/gallery.html?roster=full&star=3#fafnir');
    await waitFor(()=>ready(3),'Fafnir gallery');
    check(one('#gMeta').textContent.includes('The Hollow King'),'Fafnir rank');
    const files=win().performance.getEntriesByType('resource').map(e=>e.name);
    check(files.some(n=>n.endsWith('/fafnir-3-gallery.glb')) && !files.some(n=>n.endsWith('/fafnir-3.glb')),'wrong gallery model');
    const flame=one('#take [data-clip=cast]');
    check(flame?.textContent==='Hoard Fire','missing Hoard Fire');
    const errors=[],original=win().console.error;
    win().console.error=(...args)=>{errors.push(args.join(' '));original(...args)};
    one('#take').value=flame.value;
    one('#take').dispatchEvent(new (win().Event)('change'));
    one('#play').click();
    const gl=one('#gGl').getContext('webgl2');
    for(const value of [180,465,775]){
      one('#scrub').value=value;
      one('#scrub').dispatchEvent(new (win().Event)('input'));
      await new Promise(resolve=>win().requestAnimationFrame(()=>win().requestAnimationFrame(resolve)));
      check(gl && !gl.isContextLost() && gl.getError()===gl.NO_ERROR,'Hoard Fire WebGL error');
    }
    check(!errors.length,errors.join(' '));
    done('PASS Quick Play starter, two recruits, promoted rig in combat, Gallery rank changes and Fafnir Hoard Fire');
  }catch(e){done('FAIL '+e.message+' '+e.stack)}
}
const types={'.glb':'model/gltf-binary','.js':'text/javascript','.css':'text/css','.html':'text/html','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg'};
let receiveTrial;
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    if(path==='/trial-result' && req.method==='POST'){
      let message='';
      for await(const chunk of req)message+=chunk;
      res.end();
      receiveTrial?.(message);
      return;
    }
    if(path==='/quick-check'||path==='/zahhak-check'){
      res.setHeader('Content-Type','text/html; charset=utf-8');
      return res.end('<!doctype html><iframe width="960" height="640"></iframe><script>('+quickPlay.toString()+')('+(path==='/zahhak-check')+')</script>');
    }
    if(!/^\/(bestiary|fonts|art|icons)\//.test(path) || !types[extname(path)])throw Error();
    res.setHeader('Content-Type',types[extname(path)]);
    res.end(await readFile(new URL('..'+path,import.meta.url)));
  }catch{res.writeHead(404).end()}
});
const profile=await mkdtemp(join(tmpdir(),'agora-browser-'));
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  for(const mode of ['quick','zahhak']){
    const stills=false;
    const path=mode==='zahhak'?'/zahhak-check':'/quick-check';
    const url='http://127.0.0.1:'+server.address().port+path;
    // Unlike layout checks, actual image decoding and the GPU process run
    // on real time. Wait for the page to finish before closing its browser.
    const result=new Promise(resolve=>{receiveTrial=resolve});
    const browser=execFile(process.env.CHROME_BIN||'google-chrome',[
      '--headless','--disable-background-networking','--user-data-dir='+profile,'--disable-dev-shm-usage',
      stills?'--disable-webgl':'--use-angle=swiftshader',stills?'--window-size=390,844':'--window-size=800,600',url
    ],{timeout:mode==='stills'||mode==='trial'?60000:120000,maxBuffer:2000000});
    const exit=new Promise(resolve=>browser.once('close',code=>resolve('FAIL browser closed '+code)));
    try{
      const message=await Promise.race([result,exit]);
      console.log(mode+' trial:',message);
      assert.match(message,/^PASS /);
    }finally{
      receiveTrial=null;
      browser.kill();
      await exit;
    }
  }
}finally{
  server.close();
  await rm(profile,{recursive:true,force:true,maxRetries:3});
}
