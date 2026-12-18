import {CREATURES,REALMS,TRAITS,traitsOf,vellumLink} from './data.js';
import {emblem} from './synergies.js';
import {comparison} from './compare.js';
import {RIGGED} from './roster.js';
import {previewFormation} from './sim.js';
import {ability,attributes} from './attributes.js';
import {reducedMotion} from './display.js';
import {rankForm} from './rank-forms.js';
import {painting} from '../modes/js/portraits.js';
import {bindShopArtFallback} from '../modes/js/shop-art.js';
bindShopArtFallback();

import {entries} from './mesopotamia.js';

const $=id=>document.getElementById(id);
const creatures=CREATURES.filter(c=>RIGGED.has(c.id)).sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name));
const tones=['','#becaca','#75d69c','#7bbef8','#e1a4fa','#ffd475'];
const motion=import('./showcase.js').then(({showcase})=>showcase($('gGl'),progress)).catch(()=>null);
let viewer,request,active,playing=false,star=1,held=null;
const initialStar=Number(new URLSearchParams(location.search).get('star'));
if([1,2,3].includes(initialStar))star=initialStar;
let group=creatures;
function progress(time,duration){
  $('scrub').value=Math.round(time/duration*1000);
  $('stamp').textContent=time.toFixed(1)+' / '+duration.toFixed(1)+'s';
}
function play(on) {
  playing=on; viewer?.play(on);
  $('play').textContent=on?'Pause':'Play';
}
$('play').onclick=()=>play(!playing);
$('scrub').oninput=e=>{play(false);viewer?.seek(+e.target.value/1000)};
$('take').onchange=e=>{viewer?.choose(+e.target.value); play(true)};
$('pace').onchange=e=>viewer?.speed(+e.target.value);
$('reset').onclick=()=>viewer?.reset();
const clipNames={idle:'Idle',watch:'Watch',walk:'Walk',taunt:'Challenge',cast:'Cast',salute:'Salute',hit:'Hit reaction',breath:'Breath',display:'Display',death:'Fall',attack:'Attack'};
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
  $('gAbility').innerHTML=ability(u);
  const old=$('gStats').querySelector('details');
  $('gStats').innerHTML=attributes(u,null,false,old?old.open:innerWidth>960);
  for(const b of $('stars').children)b.setAttribute('aria-pressed',String(+b.value===star));
}
for(const i of [1,2,3]){
  const b=document.createElement('button');b.value=i;b.textContent='★'.repeat(i);
  b.setAttribute('aria-label',i+' star');b.onclick=()=>{
    if(star===i || !active)return;
    star=i;
    // Keep the whole filtered shelf in sync without moving focus or scroll.
    for(const tile of $('gList').querySelectorAll('[data-id]')){
      const id=tile.dataset.id;
      if(rankForm(id,i))tile.querySelector('.art').innerHTML=painting({id},'art/',i);
    }
    if(rankForm(active.id,i))show(active,true);
    else stats();
  };$('stars').append(b);
}
function info(d){
  $('gInfo').scrollTop=0;
  $('gMeta').textContent=REALMS[d.realm].name+' · '+d.cost+' gold · '+(d.range===1?'Melee':d.range===2?'Reach':'Ranged');
  $('gName').textContent=d.name;
  $('gMyth').textContent=d.myth||'';
  if(d.vellum){
    const link=document.createElement('a');link.href=vellumLink(d);
    link.target='_blank';link.rel='noopener';link.textContent='Read the myth ↗';$('gMyth').append(link);
  }
  if(d.id==='girtablilu'){
    const link=document.createElement('a');
    link.href='modes/agora.html?mode=prototype&seed=50';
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
  if(!group.includes(d)){
    $('gRealm').value=$('price').value=$('search').value='';
    filter();
  }
  show(d);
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
  const at=group.indexOf(d);
  $('gCount').textContent=(at+1)+' / '+group.length+' · '+d.name;
  for(const b of $('gList').querySelectorAll('button')){
    const selected=b.dataset.id===d.id;
    b.setAttribute('aria-pressed',String(selected));if(selected)reveal(b);
  }
  if(switchRank)stats();else info(d);
  const form=rankForm(d.id,star);
  if(form)$('gMeta').textContent=form.title+' · '+REALMS[d.realm].name+' · '+d.cost+' gold · '+(d.range===1?'Melee':d.range===2?'Reach':'Ranged');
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
function filter(){
  const realm=$('gRealm').value, cost=$('price').value, query=$('search').value.trim().toLowerCase();
  group=creatures.filter(d=>(!realm||d.realm===realm)&&(!cost||d.cost===+cost)&&
    [d.name,...traitsOf(d).map(k=>TRAITS[k]?.name||'')].some(s=>s.toLowerCase().includes(query)));
  $('gList').innerHTML=group.map(d=>`<button class="gi" type="button" data-id="${d.id}" data-tier="${d.cost}" style="--tone:${tones[Math.min(d.cost,5)]}">
    <span class="art">${painting(d,'art/',rankForm(d.id,star)?.star)}</span><span class="gn">${d.name}</span><span class="cost">${d.cost}</span></button>`).join('');
  $('gPrev').disabled=$('gNext').disabled=group.length<2;
  if(!group.length){
    $('gList').innerHTML='<p>No creatures match. <button type="button">Clear filters</button></p>';
    $('gList').querySelector('button').onclick=()=>{$('gRealm').value=$('price').value=$('search').value='';filter()};
    $('gCount').textContent='No matches';return;
  }
  for(const b of $('gList').children)b.onclick=()=>show(group.find(d=>d.id===b.dataset.id));
  const chosen=group.find(d=>d.id===(active?.id||location.hash.slice(1)))||group[0];
  if(chosen===active) {
    $('gCount').textContent=group.indexOf(active)+1+' / '+group.length+' · '+active.name;
    for(const b of $('gList').children){
      b.setAttribute('aria-pressed',String(b.dataset.id===active.id));
      if(b.dataset.id===active.id)reveal(b);
    }
  }else show(chosen);
}
function step(dir){
  if(group.length>1)show(group[(group.indexOf(active)+dir+group.length)%group.length]);
}
$('gRealm').add(new Option('All lands',''));
for(const k of new Set(creatures.map(c=>c.realm))) $('gRealm').add(new Option(REALMS[k].name,k));
for(const cost of new Set(creatures.map(c=>c.cost))) $('price').add(new Option(cost+' gold',cost));
$('gRealm').onchange=$('price').onchange=$('search').oninput=filter;
$('gPrev').onclick=()=>step(-1);$('gNext').onclick=()=>step(1);
window.addEventListener('keydown',e=>{
  if($('comparison').open||e.target.closest('input,select')||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
});
filter();

window.addEventListener('resize',()=>{
  const picked=$('gList').querySelector('[aria-pressed=true]');
  if(picked)reveal(picked);
});
