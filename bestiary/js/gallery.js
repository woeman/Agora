import {CREATURES,REALMS,TRAITS,traitsOf,vellumLink} from './data.js';
import {emblem} from './synergies.js';
import {comparison} from './compare.js';
import {RIGGED} from './roster.js';
import {previewFormation} from './sim.js';
import {ability,attributes} from './attributes.js';
import {reducedMotion} from './display.js';
import {painting} from '../modes/js/portraits.js';

const $=id=>document.getElementById(id);
const creatures=CREATURES.filter(c=>RIGGED.has(c.id)).sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name));
const tones=['','#becaca','#75d69c','#7bbef8','#e1a4fa','#ffd475'];
const motion=import('./showcase.js').then(({showcase})=>showcase($('gGl'),progress)).catch(()=>null);
let viewer,request,active,playing=false,star=1;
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
function clipLabel(name){
  const base=name.replace(/\d+$/,'');
  return (clipNames[base]||base)+(name.slice(base.length)?' '+name.slice(base.length):'');
}
function stats(){
  const u=previewFormation([{cid:active.id,star,c:0,r:0,items:[]}],false).units[0];
  $('gAbility').innerHTML=ability(u);
  const old=$('gStats').querySelector('details');
  $('gStats').innerHTML=attributes(u,null,false,old?old.open:innerWidth>960);
  for(const b of $('stars').children)b.setAttribute('aria-pressed',String(+b.value===star));
}
for(const i of [1,2,3]){
  const b=document.createElement('button');b.value=i;b.textContent='★'.repeat(i);
  b.setAttribute('aria-label',i+' star');b.onclick=()=>{star=i;stats()};$('stars').append(b);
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
async function show(d){
  if(!d)return;
  active=d;
  const at=group.indexOf(d);
  $('gCount').textContent=(at+1)+' / '+group.length+' · '+d.name;
  for(const b of $('gList').querySelectorAll('button')){
    const selected=b.dataset.id===d.id;
    b.setAttribute('aria-pressed',String(selected));if(selected)reveal(b);
  }
  info(d);
  history.replaceState(null,'','#'+d.id);
  request?.abort();
  request=new AbortController();
  const {signal}=request;
  play(false);viewer?.clear();
  $('clips').disabled=$('reset').disabled=true;
  $('take').replaceChildren();$('stamp').textContent='';$('scrub').value=0;
  $('poster').innerHTML=painting(d,'art/');$('poster').hidden=false;
  $('gGl').style.visibility='hidden';
  $('status').textContent='Loading '+d.name+'…';
  viewer=await motion;
  if(signal.aborted)return;
  try{
    if(!viewer)throw Error('3D unavailable');
    const names=await viewer.load(d.id,signal);
    if(signal.aborted)return;
    names.forEach((name,i)=>$('take').add(new Option(clipLabel(name),String(i))));
    $('poster').hidden=true;$('gGl').style.visibility='visible';
    $('clips').disabled=$('reset').disabled=false;
    $('status').textContent='';
    if($('comparison').open)resumeClip=!reducedMotion();
    else play(!reducedMotion());
  } catch {
    if(signal.aborted)return;
    $('status').textContent=viewer?'Model unavailable. ':'3D unavailable on this device.';
    if(viewer){
      const retry=document.createElement('button');retry.textContent='Retry';
      retry.onclick=()=>show(d);$('status').append(retry);
    }
  }
}
function filter(){
  const realm=$('gRealm').value, cost=$('price').value, query=$('search').value.trim().toLowerCase();
  group=creatures.filter(d=>(!realm||d.realm===realm)&&(!cost||d.cost===+cost)&&
    [d.name,...traitsOf(d).map(k=>TRAITS[k]?.name||'')].some(s=>s.toLowerCase().includes(query)));
  $('gList').innerHTML=group.map(d=>`<button class="gi" type="button" data-id="${d.id}" data-tier="${d.cost}" style="--tone:${tones[Math.min(d.cost,5)]}">
    <span class="art">${painting(d,'art/')}</span><span class="gn">${d.name}</span><span class="cost">${d.cost}</span></button>`).join('');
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
