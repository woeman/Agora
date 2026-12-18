// Run with Node and Google Chrome. Uses a disposable browser profile and
// an isolated local origin, never a player's live site or saved match.
import {createServer} from 'node:http';
import {readFile, mkdtemp, rm} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import assert from 'node:assert/strict';

async function exercise(){
  const result=document.querySelector('pre'), frame=document.querySelector('iframe');
  const log=[];
  function check(condition,message){if(!condition)throw Error(message)}
  try {
    const R=await import('/bestiary/modes/js/agora/rules.js');
    const g=R.newGame({seed:41,quick:true,region:'mideast',layers:[]});
    const me=R.you(g);
    me.board=['girtablilu','lamassu','ifrit'].map((cid,i)=>({cid,star:1,uid:g.uid++,c:i+2,r:4,items:[]}));
    localStorage.setItem('agora-court-rigs-v1',R.snapshot(g));
    localStorage.setItem('agora-calm','1');
    localStorage.setItem('agora-bestiary-music-v1','off');
    const loaded=new Promise(resolve=>frame.onload=resolve);
    // The original list and unit detail selectors below belong to Sapphire Night.
    frame.src='/bestiary/modes/agora.html?mode=resume&saves=1&arena=sapphire-night&flat=1&tut=0';
    await loaded;
    const d=frame.contentDocument;
    await d.fonts.ready;
    const find=s=>d.querySelector(s), rect=s=>find(s).getBoundingClientRect();
    function fits(s){
      const el=find(s);
      check(el && el.offsetHeight && el.scrollWidth<=el.clientWidth+1,s+' clipped or missing');
    }
    for(const [w,h] of [[320,568],[375,667],[390,844],[430,932],[844,390],[768,1024],[1280,800]]){
      frame.width=w; frame.height=h;
      // Force layout and allow the game to recalculate its square size.
      void frame.offsetWidth;
      frame.contentWindow.dispatchEvent(new Event('resize'));
      check(d.documentElement.scrollWidth<=w+1,'page wider than '+w);
      if(w<=960){
        check(rect('[data-bonds]').height>=44,'Traits target at '+w);
        find('[data-bonds]').click();
      }
      const scope=w<=960?'#box ':'#traits ';
      const cell=scope+'[data-bond="mesopotamia"]';
      fits(cell);
      check(rect(cell+' .sigil').width>=34 && rect(cell).height>=44,'small emblem at '+w);
      check(parseFloat(frame.contentWindow.getComputedStyle(find(cell+' span')).fontSize)>=14,'small name at '+w);
      find(cell).click();
      fits('#box');fits('.bond-detail');
      check(rect('.bond-detail .sigil').width>=48 && !!find('.thresholds [aria-current]'),'missing details at '+w);
      find('[data-list]').click();find('[data-done]').click();
      check(!find('.modal.show'),'return failed');
      if(w<=960 && h>=740)check(rect('#traits .bond').height>=44,'hidden strip at '+w);
      check(rect('#bench').bottom<=rect('#tools').top+1 || rect('#bench').right<=rect('#tools').left+1,'overlap at '+w);
      const beforeSelection=rect('#floor');
      find('#bench .u').click();
      const afterSelection=rect('#floor');
      check(beforeSelection.top===afterSelection.top && beforeSelection.height===afterSelection.height,'selection shifted board at '+w);
      check(rect('#sel').height===52 && !find('#coach').getClientRects().length,'selection did not replace advice at '+w);
      find('#sel [data-a=details]').click();
      fits('.unit-look');fits('#box');
      find('.unit-look [data-bond]').click();
      find('#box [data-offer]').click();
      check(!!find('.unit-look'),'creature details return at '+w);
      find('.unit-look [data-done]').click();
      if(w<=960)check(rect('#bench .slot').width>=44 && rect('#bench .slot').height>=44,'small reserve target at '+w);
      find('[data-a=moves]').click();
      fits('.moves');fits('#box');
      check(find('[data-move]:enabled'),'no placement choices');
      find('#box [data-done]').click();
      find('#sel [data-a=dismiss]').click();
      find('#inspect').click();find('#shop [data-i]').click();
      fits('.shop-look');fits('#box');
      find('.browse [data-next]').click();
      find('.shop-look [data-bond]').click();
      find('[data-offer]').click();
      check(find('.browse strong').textContent.includes('2 of'),'lost offer');
      find('#box [data-done]').click();find('#inspect').click();
      if(w<=960)find('[data-scout]').click();
      find((w<=960?'#box ':'#lobby ')+'[data-pid="1"]').click();
      fits('.army-grid');fits('#box');
      find('[data-other]').click();fits('.army-grid');
      find('[data-standings]').click();find('#box [data-done]').click();
      log.push(w+'x'+h);
    }
    frame.width=320;frame.height=568;void frame.offsetWidth;
    find('#menuBtn').click();find('#box [data-a=how]').click();
    const example=find('.at-page .bond-example');
    check(example && example.textContent.includes('Active · 2') && example.textContent.includes('2/4'),'guide example');
    for(const page of d.querySelectorAll('.at-page')){
      if(page.contains(example))break;
      find('.at-deck [data-a=next]').click();
    }
    fits('.at-foot');fits('.bond-example');
    check(rect('.bond-example .sigil').width>=34,'guide emblem');
    check(example.closest('.at-page').scrollWidth<=frame.width,'wide guide');
    find('.at-deck .at-x').click();
    log.push('guide example');
    // Try a real card-floor fight at the narrowest width. Pausing, reading
    // both sides and skipping must still complete exactly one saved round.
    frame.width=320;frame.height=568;void frame.offsetWidth;
    frame.contentWindow.dispatchEvent(new Event('resize'));
    find('[data-a=fight]').click();
    async function waitFor(selector){
      for(let i=0;i<80;i++){
        const el=find(selector);
        if(el)return el;
        await new Promise(resolve=>setTimeout(resolve,25));
      }
      throw Error('Missing '+selector);
    }
    const pause=await waitFor('[data-pause]');
    pause.click();
    check(pause.textContent==='Resume','pause');
    find('.watch-controls [data-traits]').click();
    fits('.watch-sheet');
    check(rect('.watch-sheet .sigil').width>=34,'small battle emblem');
    find('.watch-sheet [data-bond]').click();
    fits('.watch-sheet .bond-detail');
    find('.watch-sheet [data-back]').click();
    find('.watch-sheet [data-side="B"]').click();
    check(!!find('.watch-sheet [data-bond]'),'rival synergies');
    find('.watch-sheet [data-close]').click();
    check(pause.textContent==='Resume','manual pause changed');
    // Use the game's camera and label projection with a stand-in renderer,
    // so Chrome can catch a missing repaint even when GPU access is disabled.
    const {Board}=await import('/bestiary/js/board.js');
    const {frameFight}=await import('/bestiary/modes/js/agora/fight3d.js');
    const {PerspectiveCamera,Vector3}=await import('three');
    const fig={g:{position:new Vector3(-2,0,1.5)},size:1,el:{style:{}}};
    const num={kind:'num',t:.2,life:.8,dx:2,f:fig,el:{style:{}}};
    const arena=Object.create(Board.prototype);
    let paints=0;
    Object.assign(arena,{
      C:new PerspectiveCamera(38,1),figs:new Map([[1,fig]]),fx:[num],watch:{paused:true},
      cv:{getBoundingClientRect:()=>({width:frame.width*1,height:frame.height*1})},
      R:{setSize(){},render(scene,camera){paints++;camera.updateMatrixWorld()}},
      fit(){this.resize(+frame.width,+frame.height)}
    });
    const unit=find('#floor .u.A.fighting');
    function square(){
      const p=unit.getBoundingClientRect(),floor=rect('#floor');
      return [(p.left-floor.left-1)/p.width,(p.top-floor.top-1)/p.height].map(n=>Math.round(n*10));
    }
    const start=square();
    let previous='';
    for(const [w,h] of [[320,568],[844,390],[320,568]]){
      frame.width=w;frame.height=h;void frame.offsetWidth;
      frame.contentWindow.dispatchEvent(new Event('resize'));
      check(String(start)===String(square()),'card moved off its square during pause');
      frameFight(arena);
      const bar=fig.el.style.transform;
      check(bar && bar!==previous && !bar.includes('NaN'),'stale 3D health bars');
      check(num.el.style.transform && num.t===.2,'damage overlay moved in time');
      previous=bar;
    }
    check(paints===3 && pause.textContent==='Resume','paused repaint');
    log.push('paused rotation');
    find('.watch-controls [data-skip]').click();
    const report=await waitFor('[data-report]');
    check(JSON.parse(localStorage.getItem('agora-court-rigs-v1')).game.round===2,'round progress');
    report.click();fits('#box');
    check(find('.rundown .army-grid'),'recap formations');
    log.push('pause/traits/skip/recap');
    const galleryLoaded=new Promise(resolve=>frame.onload=resolve);
    frame.src='/bestiary/gallery.html#lamassu';
    await galleryLoaded;
    const gd=frame.contentDocument;
    await gd.fonts.ready;
    const q=s=>gd.querySelector(s);
    check(q('#gName').textContent==='Lamassu','gallery deep link');
    for(const [w,h] of [[320,568],[390,844],[844,390],[1280,800]]){
      frame.width=w;frame.height=h;void frame.offsetWidth;
      q('#compare').click();
      check(q('#comparison').open,'comparison missing');
      q('#second').value='ifrit';q('#secondStar').value=3;
      q('#secondStar').dispatchEvent(new Event('change',{bubbles:true}));
      const dialog=q('#comparison');
      check(dialog.scrollWidth<=dialog.clientWidth+1,'comparison clipped at '+w);
      check(q('#comparisonBody').textContent.includes('Ifrit · ★★★'),'star comparison');
      q('#stopCompare').click();
      check(q('#gBonds .sigil').getBoundingClientRect().width>=34,'gallery emblems');
    }
    q('#gBonds summary').click();
    q('#gBonds [data-peer]').click();
    check(q('#gName').textContent!=='Lamassu','peer navigation');
    log.push('gallery comparisons');
    check(q('#gChronicles').offsetHeight>=44,'chronicles entry unavailable');
    q('#gList [data-id=pazuzu]').click();
    q('#stars button[value="2"]').click();
    check(!q('#gTale').hidden && q('#gTale').href.endsWith('#pazuzu/2'),'rank-aware story link');
    const textReady=new Promise(resolve=>frame.onload=resolve);
    frame.src=q('#gTale').href;
    await textReady;
    const book=frame.contentDocument, page=s=>book.querySelector(s);
    await book.fonts.ready;
    check(page('#plate-name').textContent==='The Sirocco','wrong linked painting');
    check(page('#model').href.endsWith('star=2#pazuzu'),'3D return link');
    const names=['girtablilu','pazuzu','humbaba'];
    for (const [i,name] of names.entries()) {
      // Synchronous render, also used on back/forward and the next-story link.
      frame.contentWindow.history.replaceState(null,'','#'+name);
      frame.contentWindow.dispatchEvent(new Event('hashchange'));
      check(page('#champion').textContent.toLowerCase()===name,'wrong chronicle '+name);
      check(book.querySelectorAll('#story p').length===5 && page('#relic').textContent.length>100,'incomplete tale');
      for(const [w,h] of [[320,568],[390,844],[768,1024],[844,390],[960,640],[1280,800],[1440,900]]) {
        frame.width=w;frame.height=h;void frame.offsetWidth;
        check(book.documentElement.scrollWidth<=w+1,'chronicle overflow '+name+' '+w);
        for(const selector of ['#champion','#canvas','.actions','#volumes','#read','#story']){
          const item=page(selector).getBoundingClientRect();
          check(item.width>0 && item.left>=-1 && item.right<=w+1,'story bounds '+selector+' '+w);
        }
        check(page('#read').offsetHeight>=44,'small read button');
      }
      for (const n of [1,2,3]) {
        page('figure button[value="'+n+'"]').click();
        check(page('#plate').src.endsWith(name+'-'+n+'.webp') && page('#caption').textContent.length>68,'missing artwork '+name+' '+n);
      }
      page('#canvas').click();
      check(page('#lightbox').open && page('#enlarged').src===page('#plate').src,'painting modal');
      page('#forward').click();
      check(page('#enlarged').src.endsWith(name+'-1.webp'),'next artwork');
      page('#lightbox .close').click();
      page('[data-origins]').click();
      check(page('#history').open && book.querySelectorAll('#citations li').length===[2,3,3][i],'origins');
      page('#history .close').click();
    }
    page('#read').click();
    check(page('#reader').getBoundingClientRect().top<2,'read link');
    page('#paper').click(); page('#larger').click();
    check(page('#reader').classList.contains('light') && page('#story').textContent.includes('The hum continues.'),'reader');
    page('#return').click();
    localStorage.removeItem('agora-reading-v1');
    log.push('chronicles, nine ranks and origins');
    localStorage.removeItem('agora-court-rigs-v1');
    const fresh=new Promise(resolve=>frame.onload=resolve);
    frame.src='/bestiary/modes/agora.html?mode=classic&saves=1&region=mideast&seed=14&flat=1&tut=0';
    await fresh;
    const classic=s=>frame.contentDocument.querySelector(s);
    check(classic('html[data-nocturne]'),'Nocturne default in Classic');
    check(classic('#bench img.rank-face')?.src.endsWith('/art/paintings/girtablilu-1.jpg'),'Classic starter');
    classic('#shop button.card[aria-label^="Girtablilu"] .nocturne-face').closest('button').click();
    check(!classic('#shop button.card[aria-label^="Girtablilu"] [data-rank="2"]'),'Classic offer keeps its one-star painting');
    classic('#shop button.card[aria-label^="Girtablilu"] .nocturne-face').closest('button').click();
    check(classic('#bench img.rank-face')?.src.endsWith('/art/paintings/girtablilu-2.jpg'),'Classic upgraded reserve');
    log.push('Classic rank art');
    result.textContent='PASS '+log.join(' ');
  }catch(err){result.textContent='FAIL '+log.join(' ')+' '+err.message+' '+err.stack}
}
// Exercise both entry paths with the page's real markup, app modules and
// assets. Observe swaps on the board only inside this disposable test page.
async function trial(){
  const fallback=new URLSearchParams(location.search).has('stills');
  const finish=msg=>fetch('/trial-result',{method:'POST',body:msg});
  window.addEventListener('error',e=>finish('FAIL '+e.message),{once:true});
  function check(condition,message){if(!condition)throw Error(message)}
  try{
    localStorage.setItem('agora-quality','low');
    localStorage.setItem('agora-bestiary-music-v1','off');
    const {Board}=await import('./js/board.js');
    const swap=Board.prototype.swap;
    let board;
    Board.prototype.swap=function(f){board=this;return swap.call(this,f)};
    await import('./js/main.js');
    if(fallback){
      const turn=document.querySelector('.gate-study button');
      check(turn,'missing WebGL guidance');
      for(const side of ['court','rear']){
        const images=Array.from(document.querySelectorAll('.gate-study img'));
        check(images.length===3,'missing a star rank');
        await Promise.all(images.map(image=>image.decode()));
        check(images.every((im,i)=>im.src.endsWith((i+1)+'-'+side+'.webp')),side);
        check(document.querySelector('.gate-study').scrollWidth<=innerWidth+1,'clipped stills');
        turn.click();
      }
      return finish('PASS all three ranks, front and back without WebGL');
    }
    for(let i=0;i<240;i++){
      if(board?.figs.size===6 && Array.from(board.figs.values()).every(f=>f.mixer))break;
      await new Promise(r=>setTimeout(r,50));
    }
    check(board?.figs.size===6,'missing figures');
    const line=()=>Array.from(board.figs.values()).filter(f=>f.cid==='girtablilu').sort((a,b)=>a.star-b.star);
    const inspect=()=>{
      check(line().length===3,'missing a scorpion');
      line().forEach((f,i)=>{
        const key=i?'ranks/girtablilu-'+(i+1):'girtablilu';
        check(f.star===i+1 && f.modelKey===key && f.gateTips?.gateTip && f.acts?.attack4,'missing rig '+key);
      });
      board.frame();
      const gl=board.R.getContext();
      check(!gl.isContextLost() && gl.getError()===gl.NO_ERROR,'graphics error');
      check(board.R.info.render.triangles>140000,'empty board');
    };
    inspect();
    document.getElementById('bFight').click();
    inspect();
    check(line().every(f=>f.inBattle),'Fight lost the lineup');
    finish('PASS WebGL planning and combat, three ranks, '+board.R.info.render.triangles+' triangles');
  }catch(e){finish('FAIL '+e.message+' '+e.stack)}
}
// Drive the real Quick Play page from an isolated origin. The chosen game
// naturally offers a one-star starter plus two matching one-gold recruits.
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
    await visit('/bestiary/gallery.html?star=3#fafnir');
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
    if(path==='/bestiary/index.html' && new URL(req.url,'http://localhost').searchParams.get('trial')==='girtablilu'){
      const html=await readFile(new URL('../bestiary/index.html',import.meta.url),'utf8');
      res.setHeader('Content-Type','text/html; charset=utf-8');
      return res.end(html.replace('<script type="module" src="js/main.js"></script>',
        '<script type="module">('+trial.toString()+')()</script>'));
    }
    if(path==='/quick-check'||path==='/zahhak-check'){
      res.setHeader('Content-Type','text/html; charset=utf-8');
      return res.end('<!doctype html><iframe width="960" height="640"></iframe><script>('+quickPlay.toString()+')('+(path==='/zahhak-check')+')</script>');
    }
    if(path==='/'){
      res.setHeader('Content-Type','text/html; charset=utf-8');
      return res.end('<!doctype html><script type="importmap">{"imports":{"three":"/bestiary/js/vendor/three.module.min.js","three/addons/":"/bestiary/js/vendor/addons/"}}</script><pre>Waiting</pre><iframe width="390" height="844"></iframe><script>('+exercise.toString()+')()</script>');
    }
    if(!/^\/(bestiary|fonts|art|icons)\//.test(path) || !types[extname(path)])throw Error();
    res.setHeader('Content-Type',types[extname(path)]);
    res.end(await readFile(new URL('..'+path,import.meta.url)));
  }catch{res.writeHead(404).end()}
});
const profile=await mkdtemp(join(tmpdir(),'agora-browser-'));
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const {stdout}=await promisify(execFile)(process.env.CHROME_BIN||'google-chrome',[
    '--headless','--disable-gpu','--disable-background-networking','--user-data-dir='+profile,
    '--disable-dev-shm-usage','--virtual-time-budget=12000','--dump-dom','http://127.0.0.1:'+server.address().port
  ],{timeout:45000,maxBuffer:2000000});
  const result=stdout.match(/<pre>([\s\S]*?)<\/pre>/)?.[1];
  console.log('Court layout:',result);
  assert.match(result||'',/^PASS /);
  for(const mode of ['stills','trial','quick','zahhak']){
    const stills=mode==='stills';
    const path=mode==='zahhak'?'/zahhak-check':mode==='quick'?'/quick-check':'/bestiary/index.html?trial=girtablilu'+(stills?'&stills':'');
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
