import {CREATURES,MODELLED,REALMS,TRAITS,realmsOf,traitsOf,vellumLink} from './data.js';
import {fillWaffle} from './waffle.js';
import {REGIONS,isUnlocked,regionOf} from './regions.js';
import {fullRoster} from './edition.js';
import {emblem} from './synergies.js';
import {comparison} from './compare.js';
import {RIGGED} from './roster.js';
import {previewFormation} from './sim.js';
import {ability,attributes} from './attributes.js';
import {reducedMotion} from './display.js';
import {rankForm} from './rank-forms.js';
import {backdrop} from './backdrop.js';
import {painting} from '../modes/js/portraits.js';
import {bindShopArtFallback} from '../modes/js/shop-art.js';
bindShopArtFallback();

import {entries} from './mesopotamia.js';

const $=id=>document.getElementById(id);
const everyone=[...CREATURES].sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name));
// An open region shows its models. A locked one shows only the paintings.
// Test mode opens every model: the switch under the shelf, remembered on this device, or the unlisted ?roster=full link.
const CHEAT='agora-bestiary-test';
const cheat=fullRoster||(()=>{try{return localStorage.getItem(CHEAT)==='1'}catch{return false}})();
const creatures=everyone.filter(c=>(cheat||isUnlocked(c)) && (RIGGED.has(c.id)||MODELLED.has(c.id)));
const tones=['','#becaca','#75d69c','#7bbef8','#e1a4fa','#ffd475'];
const motion=import('./showcase.js').then(({showcase})=>showcase($('gGl'),progress)).catch(()=>null);
const hall=backdrop($('gStage'),$('gHall'));
let viewer,request,active,playing=false,star=1,held=null;
const initialStar=Number(new URLSearchParams(location.search).get('star'));
if([1,2,3].includes(initialStar))star=initialStar;
let group=creatures, region=REGIONS[0].id;
function progress(time,duration){
  $('scrub').value=Math.round(time/duration*1000);
  $('scrub').style.setProperty('--progress', $('scrub').value/10+'%');
  $('stamp').textContent=time.toFixed(1)+' / '+duration.toFixed(1)+'s';
}
function play(on) {
  playing=on; viewer?.play(on);
  $('play').textContent=on?'Pause':'Play';
  $('play').dataset.playing=String(on);
  $('play').title=$('play').textContent;
}
$('play').onclick=()=>play(!playing);
$('scrub').oninput=e=>{play(false);viewer?.seek(+e.target.value/1000)};
$('take').onchange=e=>{viewer?.choose(+e.target.value); play(true)};
$('pace').onchange=e=>viewer?.speed(+e.target.value);
$('reset').onclick=()=>viewer?.reset();
$('cast').onclick=()=>{
  const cast=$('take').querySelector('[data-clip="cast"]');
  if(!cast || $('clips').disabled)return;
  $('take').value=cast.value;
  viewer.choose(+cast.value);
  play(true);
  if(innerWidth<=960)$('gStage').scrollIntoView({block:'start'});
};
function focusStage(on){
  document.body.classList.toggle('focused',on);
  document.querySelector('#gTop h1').textContent=on?active.name:'Bestiary';
  const button=$('focusView');
  button.setAttribute('aria-pressed',String(on));
  button.title=on?'Restore view':'Expand view';
  button.setAttribute('aria-label',button.title);
  button.focus({preventScroll:true});
  if(!on && innerWidth<=960)$('gStage').scrollIntoView({block:'start'});
}
$('focusView').onclick=()=>focusStage(!document.body.classList.contains('focused'));
const clipNames={still:'Still',idle:'Idle',watch:'Watch',walk:'Walk',taunt:'Challenge',cast:'Cast',salute:'Salute',hit:'Hit reaction',breath:'Breath',display:'Display',death:'Fall',attack:'Attack'};
const pincers={attack:'Left pincer',attack2:'Right pincer',attack3:'Double clamp',attack4:'Backhand',cast:'Sun Gate · Sting'};
const bullTakes={attack:'Right hook',attack2:'Rising uppercut',attack3:'Double hammer',attack4:'Backhand',cast:'Bull Rush'};
const ossuaryTakes={attack:'Raking swipe',attack2:'Rising claw',attack3:'Pounce',attack4:'Shoulder rush',cast:'Tail Spines'};
const lamassuTakes={attack:'Horn thrust',attack2:'Double stomp',attack3:'Turning kick',attack4:'Wing bash',cast:'Palace Gate'};
const fafnirTakes={attack:'Lunging bite',attack2:'Claw rake',attack3:'Double slam',attack4:'Tail sweep',cast:'Hoard Fire',hit:'Recoil I',hit2:'Recoil II'};
const damavandTakes={attack:'Left cobra',attack2:'Sweeping bite',attack3:'Alternating strikes',attack4:'Twin descent',cast:'Curse of Damavand'};
function clipLabel(name){
  if(active.id==='ghoul'){
    const title={unmask:'Tear off the mask',cast:'False Traveller',attack:'Left rake',attack2:'Right rake',attack3:'Low sweep',attack4:'Hooking swipe'}[name];
    if(title)return title;
  }
  if(active.id==='nasnas' && name==='cast')return 'Other Half';
  if(active.id==='nasnas' && name==='walk')return 'Hop';
  if(active.id==='zahhak' && damavandTakes[name])return damavandTakes[name];
  if(active.id==='fafnir' && fafnirTakes[name])return fafnirTakes[name];
  if(active.id==='lamassu' && lamassuTakes[name])return lamassuTakes[name];
  if(active.id==='manticore' && ossuaryTakes[name])return ossuaryTakes[name];
  if(active.id==='kusarikku' && bullTakes[name])return bullTakes[name];
  if(active.id==='girtablilu' && pincers[name])return pincers[name];
  const base=name.replace(/\d+$/,'');
  return (clipNames[base]||base)+(name.slice(base.length)?' '+name.slice(base.length):'');
}
// Promote the same rows the game uses in the full breakdown. The other
// metrics stay in the disclosure, so values are never repeated or rounded twice.
const essentials=[
  ['Health','Health','M12 21C-6 9 5-1 12 7 19-1 30 9 12 21ZM4 12h5l2-3 2 6 2-3h5','#db9281'],
  ['Attack','Attack','M7 15 17 3l4-1-1 5L9 17M4 13l7 7m-4-4-5 5m1-2 2 2','#f3d59c'],
  ['Armour','Armour','M12 2 3 6v4q0 8 9 12 9-4 9-12V6ZM12 5v13M6 8l6-3 6 3','#a2c5d4'],
  ['Attacks / sec','Attacks/s','M12 2v4m-3-4h6m2 5 3-3M12 14l4-5M6 8a9 9 0 1 1 0 11M1 11h7m-5 4h5','#d9c598'],
  ['Range','Range','M12 4a8 8 0 1 0 .01 0M12 1v6m0 10v6M1 12h6m10 0h6M12 10l2 2-2 2-2-2z','#b1ceb9'],
  ['Starting power','Power','M12 2 5 13l7 9 7-9zM12 2v20M5 13l7-3 7 3','#b1b8ec']
];
function combatStats(u){
  const expanded=$('gStats').querySelector('details')?.open;
  $('gStats').innerHTML=attributes(u,null,false,expanded);
  const rows=new Map([...$('gStats').querySelectorAll('dl > div')].map(row=>[row.firstElementChild.textContent,row]));
  $('essentials').replaceChildren();
  for(const [key,label,mark,color] of essentials){
    const row=rows.get(key);
    if(!row)continue;
    row.title=key;
    row.firstElementChild.textContent=label;
    row.firstElementChild.setAttribute('aria-label',key);
    row.lastElementChild.insertAdjacentHTML('afterbegin',
      `<svg aria-hidden="true" style="color:${color}" viewBox="0 0 24 24"><path d="${mark}"/></svg>`);
    $('essentials').append(row);
  }
  const details=$('gStats').firstElementChild;
  const caption=()=>{details.querySelector('summary').textContent=details.open?'Fewer stats':'More stats'};
  details.ontoggle=caption;
  caption();
}
function stats(){
  const page=entries.find(e=>e.id===active.id);
  const tale=$('gTale');
  tale.hidden=!page;
  $('gChronicles').href=page?'chronicles.html#'+page.id+'/'+star:'chronicles.html';
  if(page){
    tale.href=$('gChronicles').href;
    tale.textContent='Read '+page.title+' ›';
  }
  const u=previewFormation([{cid:active.id,star,c:0,r:0,items:[]}],false).units[0];
  $('gAbility').innerHTML=ability(u).replace('</b> · ','</b>');
  combatStats(u);
  const title=rankForm(active.id,star)?.title;
  $('gMeta').textContent=title && title!==active.name ? title : '';
  if(document.body.classList.contains('focused'))document.querySelector('#gTop h1').textContent=active.name;
  for(const b of $('stars').children)b.setAttribute('aria-pressed',String(+b.value===star));
}
for(const i of [1,2,3]){
  const b=document.createElement('button');b.type='button';b.value=i;
  b.innerHTML='<svg aria-hidden="true"><use href="#star"/></svg>'.repeat(i);
  b.title=i+(i===1?' star':' stars');
  b.setAttribute('aria-label',i+' star');b.onclick=()=>{
    if(star===i || !active)return;
    star=i;
    // Keep the whole filtered shelf in sync without moving focus or scroll.
    for(const tile of $('gList').querySelectorAll('[data-id]')){
      const id=tile.dataset.id;
      if(rankForm(id,i))tile.querySelector('.art').innerHTML=painting({id},'art/',i);
    }
    show(active,true);
  };$('stars').append(b);
}
function info(d){
  $('gInfo').scrollTop=0;
  $('gRole').textContent=REALMS[d.realm].name+' · '+(d.range===1?'Melee':d.range===2?'Reach':'Ranged');
  $('gCost').textContent=d.cost+' gold';
  $('gName').textContent=d.name;
  $('gMyth').textContent=d.myth||'';
  fillWaffle($('gWaffle'),d.id);
  if(d.vellum){
    const link=document.createElement('a');link.href=vellumLink(d);
    link.target='_blank';link.rel='noopener';link.textContent='Read the myth ↗';$('gMyth').append(link);
  }
  if(d.id==='girtablilu'){
    const link=document.createElement('a');
    link.href='modes/agora.html?mode=prototype&seed=29';
    link.textContent='Quick Play with Girtablilu ★';
    $('gMyth').append(link);
  }
  stats();
  $('gBonds').innerHTML=traitsOf(d).filter(k=>TRAITS[k]).map(k=>{
    const b=TRAITS[k];
    const peers=creatures.filter(x=>x.id!==d.id && traitsOf(x).includes(k));
    const peeks=peers.length?'<div class="peers">'+peers.map(x=>'<button type="button" data-peer="'+x.id+'">'+x.name+'</button>').join('')+'</div>':'';
    return `<details><summary>${emblem(k)}<span>${b.name}<small>${b.th.join(' / ')}</small></span></summary>${b.th.map((n,i)=>'<p><b>'+n+'</b> · '+b.txt[i]+'</p>').join('')}${peeks}</details>`;
  }).join('');
}
// The table only reads the sim. Keep one model loaded and resume its clip
// from the same frame if it was playing before comparison.
let resumeClip=false;
for(const select of [$('first'),$('second')]){
  for(const d of creatures)select.add(new Option(d.name,d.id));
}
for(const select of [$('firstStar'),$('secondStar')]){
  for(const n of [1,2,3])select.add(new Option('★'.repeat(n),n));
}
function compareNow(){
  const a=creatures.find(x=>x.id===$('first').value);
  const b=creatures.find(x=>x.id===$('second').value);
  $('comparisonBody').innerHTML=comparison(a,b,+$('firstStar').value,+$('secondStar').value);
}
$('comparison').onchange=compareNow;
$('compare').onclick=()=>{
  if(!active)return;
  const candidate=group.find(d=>d!==active && d.realm===active.realm)||
    group.find(d=>d!==active)||creatures.find(d=>d!==active)||active;
  $('first').value=active.id;
  $('second').value=candidate.id;
  $('firstStar').value=$('secondStar').value=star;
  resumeClip=playing;play(false);
  compareNow();$('comparison').showModal();$('comparison').scrollTop=0;
};
$('stopCompare').onclick=()=>$('comparison').close();
$('comparison').onclose=()=>{if(resumeClip && !$('clips').disabled)play(true);resumeClip=false};
$('gBonds').onclick=e=>{
  const button=e.target.closest('[data-peer]');
  if(!button)return;
  const d=creatures.find(x=>x.id===button.dataset.peer);
  if(!group.includes(d) || region!==regionOf(d)){
    $('search').value='';
    enter(regionOf(d),d);
  }else show(d);
  if(innerWidth<=960)$('gStage').scrollIntoView({block:'start'});
};
function reveal(button){
  const pane=$('gList'), a=pane.getBoundingClientRect(), b=button.getBoundingClientRect();
  if (b.top<a.top) pane.scrollTop-=a.top-b.top+4;
  if (b.bottom>a.bottom) pane.scrollTop+=b.bottom-a.bottom+4;
  if (b.left<a.left) pane.scrollLeft-=a.left-b.left+8;
  if (b.right>a.right) pane.scrollLeft+=b.right-a.right+8;
}
async function show(d,switchRank=false){
  if(!d)return;
  // Moving to another champion always opens on its one-star form (Will, Dec 18), so the shelf shows one stars too.
  if(!switchRank && active && d.id!==active.id && star!==1){
    star=1;
    for(const tile of $('gList').querySelectorAll('[data-id]'))
      if(rankForm(tile.dataset.id,2)||rankForm(tile.dataset.id,3))tile.querySelector('.art').innerHTML=painting({id:tile.dataset.id},'art/',1);
  }
  // Keep a paused pose, camera and chosen attack while comparing ranks.
  // A fast second click must preserve the pose from the last completed load.
  if(!switchRank){
    // A shared Other Half link can open directly on the split. Honour reduced motion.
    const cast=!active && d.id==='nasnas' && new URLSearchParams(location.search).get('take')==='cast';
    held=cast?{clip:'cast',progress:0}:null;
  }
  else if(!$('clips').disabled)held={clip:$('take').selectedOptions[0]?.dataset.clip,
    progress:+$('scrub').value/1000,playing};
  active=d;
  hall.show(regionOf(d));
  count(d);
  for(const b of $('gList').querySelectorAll('button')){
    const selected=b.dataset.id===d.id;
    b.setAttribute('aria-pressed',String(selected));if(selected)reveal(b);
  }
  if(switchRank)stats();else info(d);
  const url=new URL(location.href);
  url.hash=d.id;
  if(d.id!=='nasnas')url.searchParams.delete('take');
  if(star>1)url.searchParams.set('star',star);else url.searchParams.delete('star');
  history.replaceState(null,'',url);
  request?.abort();
  request=new AbortController();
  const {signal}=request;
  play(false);viewer?.clear();
  $('clips').disabled=$('reset').disabled=true;
  $('cast').hidden=true;
  $('scrub').style.setProperty('--progress','0%');
  $('take').replaceChildren();$('stamp').textContent='';$('scrub').value=0;
  $('poster').innerHTML=painting(d,'art/',rankForm(d.id,star)?.star);
  $('poster').hidden=false;
  $('gGl').style.visibility='hidden';
  $('status').textContent='Loading '+d.name+'…';
  viewer=await motion;
  if(signal.aborted)return;
  try{
    if(!viewer)throw Error('3D unavailable');
    const names=await viewer.load(d.id,signal,star,switchRank);
    if(signal.aborted)return;
    names.forEach((name,i)=>{
      const option=new Option(clipLabel(name),String(i));
      option.dataset.clip=name;
      $('take').add(option);
    });
    const resume=held?.playing ?? !reducedMotion();
    const clip=names.indexOf(held?.clip);
    if(clip>=0){
      $('take').value=String(clip);viewer.choose(clip);viewer.seek(held.progress);
    }
    held=null;
    $('poster').hidden=true;$('gGl').style.visibility='visible';
    $('clips').disabled=$('reset').disabled=false;
    $('cast').hidden=!names.includes('cast') || !d.ab?.name;
    $('cast').title='Play '+(d.ab?.name||'ability');
    $('status').textContent='';
    if($('comparison').open)resumeClip=resume;
    else play(resume);
  } catch {
    if(signal.aborted)return;
    $('status').textContent=viewer?'Model unavailable. ':'3D unavailable on this device.';
    if(viewer){
      const retry=document.createElement('button');retry.textContent='Retry';
      retry.onclick=()=>show(d,switchRank);$('status').append(retry);
    }
  }
}
function count(d){
  const n=group.indexOf(d)+1;
  $('gCount').textContent=n ? String(n).padStart(2,'0')+' / '+String(group.length).padStart(2,'0') : 'No matches';
}
// The shelf is one region at a time, in the shop's order: one gold up to
// five, then the dragons. That keeps about 25 creatures in view, not 100.
const tierOf=d=>d.dragon?'dragon':String(d.cost);
const tiers=['1','2','3','4','5','dragon'].map(id=>({id,name:id==='dragon'?'Dragons':id+' gold'}));
const lock='<svg aria-hidden="true"><use href="#lock"/></svg>';
const opened=d=>creatures.includes(d);
const isOpen=id=>creatures.some(d=>regionOf(d)===id);
function tile(d){
  const tone=`data-tier="${d.cost}" style="--tone:${tones[Math.min(d.cost,5)]}"`;
  const face=(open)=>`<span class="art">${painting(d,'art/',open?rankForm(d.id,star)?.star:1)}</span><span class="gn">${d.name}</span><span class="cost">${d.cost}</span>`;
  return opened(d)
    ? `<button class="gi" type="button" data-id="${d.id}" ${tone}>${face(true)}</button>`
    : isOpen(regionOf(d)) ? `<div class="gi locked" role="img" aria-label="${d.name}, ${d.cost} gold, no 3D model yet" ${tone}>${face(false)}<span class="bar">No model yet</span></div>`
    : `<div class="gi locked" role="img" aria-label="${d.name}, ${d.cost} gold, locked" ${tone}>${face(false)}<span class="bar">${lock}</span></div>`;
}
function enter(id,pick){
  region=id;
  $('gRealm').replaceChildren(new Option('All lands',''),...realmsOf(id).map(k=>new Option(REALMS[k].name,k)));
  filter(pick);
}
function filter(pick){
  const realm=$('gRealm').value, query=$('search').value.trim().toLowerCase();
  const found=everyone.filter(d=>[d.name,...traitsOf(d).map(k=>TRAITS[k]?.name||'')].some(s=>s.toLowerCase().includes(query)));
  const shelf=found.filter(d=>regionOf(d)===region && (!realm||d.realm===realm));
  const open=isOpen(region);
  for(const tab of $('gRegions').children){
    const here=tab.dataset.region===region;
    tab.setAttribute('aria-pressed',String(here));
    // While searching, each tab says how many it holds, so a creature in another region is never lost.
    tab.querySelector('.n').textContent=found.filter(d=>regionOf(d)===tab.dataset.region).length;
  }
  $('gList').innerHTML=tiers.map(t=>{
    const row=shelf.filter(d=>tierOf(d)===t.id);
    return row.length?`<section class="tier" data-group="${t.id}" aria-label="${t.name}"><h3>${t.name}<small>${row.length}</small></h3><div class="row">${row.map(tile).join('')}</div></section>`:'';
  }).join('');
  for(const chip of $('gTiers').children)chip.disabled=!shelf.some(d=>tierOf(d)===chip.value);
  $('gList').scrollTo(0,0);
  $('gLocked').hidden=open;
  if(!open)$('gLocked').innerHTML=lock+'<span>'+REGIONS.find(r=>r.id===region).short+' is locked for now.</span>';
  if(!shelf.length){
    $('gList').innerHTML='<p>No creatures match. <button type="button">Clear filters</button></p>';
    $('gList').querySelector('button').onclick=()=>{$('gRealm').value=$('search').value='';filter()};
  }
  // A locked shelf is only for looking. The model on the stage, and the arrows beside it, stay as they were.
  if(!open){
    $('gCount').textContent=shelf.length+' locked';
    if(!active)show(creatures[0]);
    return;
  }
  group=shelf.filter(opened);
  $('gPrev').disabled=$('gNext').disabled=group.length<2;
  if(!group.length){$('gCount').textContent='No matches';return}
  const chosen=pick||group.find(d=>d.id===(active?.id||location.hash.slice(1)))||group[0];
  if(chosen===active) {
    count(active);
    for(const b of $('gList').querySelectorAll('[data-id]')){
      b.setAttribute('aria-pressed',String(b.dataset.id===active.id));
      if(b.dataset.id===active.id)reveal(b);
    }
  }else show(chosen);
}
function seeAll(on){
  document.body.classList.toggle('all',on);
  $('gAll').setAttribute('aria-pressed',String(on));
  $('gAll').textContent=on?'Show less':'See all';
}
$('gAll').onclick=()=>{
  const on=!document.body.classList.contains('all');
  seeAll(on);
  document.querySelector('.library').scrollIntoView({block:on?'start':'nearest'});
};
$('gList').onclick=e=>{
  const button=e.target.closest('[data-id]');
  if(!button)return;
  // On a phone the full shelf runs down the page, so close it and go back up to the model.
  if(document.body.classList.contains('all')){
    seeAll(false);
    if(innerWidth<=960)$('gStage').scrollIntoView({block:'start'});
  }
  show(creatures.find(d=>d.id===button.dataset.id));
};
function step(dir){
  if(group.length>1)show(group[(group.indexOf(active)+dir+group.length)%group.length]);
}
for(const r of REGIONS){
  const b=document.createElement('button');
  b.type='button';b.dataset.region=r.id;b.title=r.name;
  b.classList.toggle('shut',!isOpen(r.id));
  b.innerHTML='<span>'+r.short+'</span><small>'+(isOpen(r.id)?'':lock+'<i>Locked, </i>')+'<b class="n"></b></small>';
  b.onclick=()=>enter(r.id);
  $('gRegions').append(b);
}
for(const t of tiers){
  const b=document.createElement('button');
  b.type='button';b.value=t.id;b.setAttribute('aria-label','Go to '+t.name);
  b.innerHTML=t.id==='dragon'?'Dragons':t.id+'<svg aria-hidden="true"><use href="#coin"/></svg>';
  b.onclick=()=>{
    const pane=$('gList'), part=pane.querySelector('[data-group="'+t.id+'"]');
    if(document.body.classList.contains('all') && innerWidth<=960)return part.scrollIntoView({block:'start'});
    const a=pane.getBoundingClientRect(), p=part.getBoundingClientRect();
    pane.scrollBy(innerWidth<=960?p.left-a.left-10:0,innerWidth<=960?0:p.top-a.top);
  };
  $('gTiers').append(b);
}
$('gCheat').setAttribute('aria-checked',String(cheat));
$('gCheat').onclick=()=>{
  try{cheat?localStorage.removeItem(CHEAT):localStorage.setItem(CHEAT,'1')}catch{/* the address below still opens them */}
  // Which models are open is settled once, as the page loads, so load it again.
  const url=new URL(location.href);
  url.searchParams.delete('roster');
  if(!cheat)try{if(localStorage.getItem(CHEAT)!=='1')throw 0}catch{url.searchParams.set('roster','full')}
  history.replaceState(null,'',url);
  location.reload();
};
$('gRealm').onchange=$('search').oninput=()=>filter();
$('gPrev').onclick=()=>step(-1);$('gNext').onclick=()=>step(1);
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.body.classList.contains('focused')){focusStage(false);return}
  if($('comparison').open||e.target.closest('input,select')||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
});
// A shared link opens on its creature's own region. A link to a locked one opens on the first region.
const linked=creatures.find(d=>d.id===location.hash.slice(1));
enter(linked?regionOf(linked):REGIONS[0].id);

window.addEventListener('resize',()=>{
  const picked=$('gList').querySelector('[aria-pressed=true]');
  if(picked)reveal(picked);
});
