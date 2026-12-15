// The Nocturne trait ledger is a read-only view of the current formation.
// Keep the same scoring and placement rules as the fight and the move preview.
import {TRAITS,REALMS,KINDS,byId,traitsOf} from '../../../js/data.js';
import {tierOf,traitCounts} from '../../../js/sim.js';
import {DRAGON_LVL} from '../../../js/dragons.js';
import {championFace} from './champion.js';
import {tierChanges} from './formation.js';
import * as R from './rules.js';

const crests = [
  'mesopotamia','persia','arabia','india','olympus','norse','wild','nile',
  'west','central','south','china','japan','beast','serpent','winged',
  'guardian','trickster','deathless','bulwark','juggernaut','brawler','assassin','devourer',
  'hunter','sorcerer','hexer','trapper','mystic','dragonkin','book','crown'
];
export function crest(k) {
  const i=crests.indexOf(k);
  return `<i class="trait-art" aria-hidden="true" data-crest="${i>>4}" style="background-position:${i%4*100/3}% ${(i>>2)%4*100/3}%"></i>`;
}
const kind=k=>REALMS[k]?'Homeland':KINDS[k]?'Kind':k==='dragonkin'?'Bloodline':'Role';
const number=/\d+(?:\.\d+)?/g;
// The rules glossary abbreviates higher tiers ("20% less"). Give each
// tier its own sentence, including secondary bonuses that carry forward.
export function effect(k,i) {
  const T=TRAITS[k], base=T.txt[0].split(': ').at(-1), line=T.txt[i].split(': ').at(-1);
  const [a,b]=line.match(number)||[];
  switch(k){
    case 'nile':return i?`The first ${i+1} fallen allies return at 40% health.`:'The first fallen ally returns at 40% health.';
    case 'south':return `Every 4 seconds, lightning strikes a rival for ${b||a} damage.`;
    case 'wild':return `Wildwood champions gain ${a} armour and heal ${b}% of their health each second.`;
    case 'west':return `When an ally casts, other West Africans gain ${a} mana.`;
    case 'winged':return `Winged champions dodge ${a}% of attacks.`+(i?' They fly to the enemy back row at the start.':'');
    case 'guardian':return `Guardians gain ${a} armour.`+(i?' Adjacent allies gain 15 armour.':'');
    case 'trickster':return i===2?'Tricksters start with full mana.':`Tricksters start with at least ${a}% mana.`;
    case 'juggernaut':return `Juggernauts gain ${a} armour. Their stuns last ${i===2?'twice as long':b+'% longer'}.`;
    case 'sorcerer':return `Sorcerers deal ${a}% more direct spell damage.`;
    case 'hunter':return `Hunters also hit an adjacent rival for ${a}% of attack damage.`;
    case 'hexer':return `Rivals gain mana ${a}% more slowly.`;
    default:return (base[0].toUpperCase()+base.slice(1)).replace(/\d+(?:\.\d+)?/,a)+'.';
  }
}

export function traitData(G,k) {
  const p=R.you(G), T=TRAITS[k], n=traitCounts(p.board)[k]||0, t=tierOf(k,n);
  const seen=new Set(), members=[];
  function add(cid,location,u) {
    if(!cid||seen.has(cid))return;
    seen.add(cid);
    const d=byId[cid];
    if(!traitsOf(d).includes(k))return;
    const weight=traitCounts([{cid}])[k];
    members.push({d,cid,star:u?.star||1,location,weight,u});
  }
  for(const u of p.board)add(u.cid,'Fielded',u);
  for(const u of p.bench)add(u.cid,'Bench',u);
  for(const cid of p.shop)add(cid,'Shop');
  for(const d of R.regionPool(G.region))add(d.id,'Pool');
  for(const d of R.regionDragons(G.region))add(d.id,G.eggs[d.id]?.done?'Hatched':'Egg');
  const cap=members.reduce((s,m)=>s+(m.d.dragon?0:m.weight),0)+
    Math.max(0,...members.filter(m=>m.d.dragon).map(m=>m.weight));
  return {k,T,n,t,next:T.th[t],members,cap};
}

const score=x=>x.n+(x.next?'/'+x.next:' MAX');
const heading=x=>`<div class="trait-head">${crest(x.k)}<div><small>${kind(x.k)}${REALMS[x.k]?' · '+x.T.txt[0].split(':')[0]:''}</small><h3>${x.T.name}</h3></div><strong>${score(x)}</strong></div>`;
const state=(x,i)=>i===x.t-1?'Active':i===x.t?'Next':i<x.t?'Passed':'Later';
function tiers(x,quick=false){
  return '<div class="trait-steps">'+x.T.th.map((n,i)=>{
    const status=state(x,i);
    if(quick&&status!=='Active'&&status!=='Next')return '';
    return `<div data-step="${status}"><b>${n}</b><small>${status}</small><div>${effect(x.k,i)}</div></div>`;
  }).join('')+'</div>';
}
const available=m=>m.location==='Bench'||m.location==='Shop';
const hint=x=>x.next==null?'Maximum tier active':x.cap<x.next?'Next tier unavailable in this pool':
  x.next-x.n+' more to reach '+x.next;
export function traitPreview(G,k) {
  const x=traitData(G,k);
  const targets=x.members.filter(available).slice(0,3);
  return `<section class="trait-preview">${heading(x)}${tiers(x,true)}
    <div class="trait-note">${hint(x)}</div>
    ${targets.map(m=>`<div class="trait-target">${championFace(m)}<b>${m.d.name}</b><small>${m.location} · +${m.weight}</small></div>`).join('')}
    <div class="trait-hint">Open for all tiers and champions ›</div></section>`;
}

// Project a recruit on a copy. If no free slot exists, offer real swaps
// instead of showing a bonus that would require an extra place.
export function forecast(G,x,m,replace) {
  const p=R.you(G), on=m.location==='Fielded';
  const unit=m.u||{cid:m.cid,star:1,items:[]};
  const fits=board=>R.places({board})<=p.lvl && board.filter(u=>byId[u.cid].dragon).length<=1;
  const withUnit=p.board.concat(unit);
  const swaps=!on&&!fits(withUnit)?p.board.filter(u=>fits(withUnit.filter(v=>v!==u))):[];
  const outgoing=swaps.find(u=>u.uid===replace)||swaps[0];
  const after=on?p.board.filter(u=>u!==m.u):withUnit.filter(u=>u!==outgoing);
  const n=traitCounts(after)[x.k]||0;
  return {n,swaps,outgoing,valid:on||fits(after),changes:tierChanges(p.board,after)};
}
function compare(G,x,m,replace) {
  const {n,swaps,outgoing,valid,changes}=forecast(G,x,m,replace);
  const on=m.location==='Fielded', dragon=m.d.dragon;
  const label=on?'If benched · ':'If fielded · ';
  const trade=swaps.length?`<label>Swap for <select data-swap>${swaps.map(u=>`<option value="${u.uid}"${u===outgoing?' selected':''}>${byId[u.cid].name} ${'★'.repeat(u.star)}</option>`).join('')}</select></label>`:'';
  const delta=changes.map(c=>`<button type="button" data-jump="${c.k}" class="${c.gain?'gain':'loss'}">${crest(c.k)}${c.name} ${c.from||'Off'} → ${c.to||'Off'} ›</button>`).join('');
  const dupe=on&&n===x.n;
  return `<div class="trait-outcome"><small>Preview only</small><div><b>${label}${m.d.name}</b>${valid?`<strong>${x.n} → ${n}</strong>`:''}</div>
    ${trade}
    ${!valid?'Free more places or level up to field this champion.':dupe?'Another copy still counts.':delta||'No tier changes.'}
    ${dragon?'<p>One dragon per team. Uses two places and counts as three for its homeland.'+(m.location==='Egg'?' '+m.d.quest.txt+' to hatch the egg. Shop offers start at level '+DRAGON_LVL+'.':'')+'</p>':''}
    </div>`;
}
function detail(x) {
  return `${heading(x)}${tiers(x)}
    <div class="trait-note">${hint(x)}</div>
    ${x.members.length?`<div class="trait-sub">Champions <span>Select a portrait to preview a change</span></div>
      <div class="trait-members">${x.members.map(m=>`<button type="button" data-member="${m.cid}" data-place="${m.location}">
        ${championFace(m)}<span>${m.d.name}<small>${m.location} · ${m.location==='Fielded'?'':'+'}${m.weight}</small></span></button>`).join('')}</div>
      <div class="trait-compare" aria-live="polite"></div>
      <p>Each distinct champion on the board counts once. Extra copies and stars add no points.</p>`:
      '<p>There are no champions with this trait in your current pool.</p>'}`;
}
const filters=['Team','One away','All'];
export function openTraits({G,box,modal,close,key,returnTo,returnLabel}) {
  const entries=Object.keys(TRAITS).map(k=>traitData(G,k))
    .sort((a,b)=>b.t-a.t||b.n-a.n||Number(!!b.cap)-Number(!!a.cap)||a.T.name.localeCompare(b.T.name));
  let current=entries.find(x=>x.k===key)||entries[0];
  let filter=current.n?'Team':'All', query='', chosen;
  modal(`<section class="trait-book" aria-label="Team traits" data-page="${key?'detail':'list'}">
    <div class="trait-bar">${crest('book')}<h2>Team traits</h2>
      <button type="button" data-list>‹ Traits</button>
      ${returnTo?`<button type="button" data-return>‹ ${returnLabel}</button>`:''}
      <button type="button" data-done>Close</button></div>
    <div class="trait-index">
      <input type="search" placeholder="Find a trait or champion" aria-label="Find a trait or champion">
      <div class="trait-filters">${filters.map(f=>`<button type="button" data-filter="${f}">${f}</button>`).join('')}</div>
      <div class="trait-list"></div>
    </div>
    <div class="trait-detail" tabindex="-1"></div>
  </section>`);
  const root=box.querySelector('.trait-book'), list=root.querySelector('.trait-list');
  const pane=root.querySelector('.trait-detail'), search=root.querySelector('input');
  function results(){
    return entries.filter(x=>(filter==='Team'?x.n:filter==='One away'?x.next===x.n+1&&x.cap>=x.next:true)&&
      [x.T.name,kind(x.k),...x.members.map(m=>m.d.name)].some(s=>s.toLowerCase().includes(query)));
  }
  function index(refocus=false){
    for(const b of root.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',b.dataset.filter===filter);
    const found=results();
    if(!found.includes(current)) current=found[0];
    list.innerHTML=found.map(x=>`<button type="button" data-pick="${x.k}" aria-pressed="${x===current}" class="${x.t?'lit':''}">
      ${crest(x.k)}<span>${x.T.name}<small>${x.t?'Active':x.n?'Building':x.cap?kind(x.k):'Outside pool'}</small></span><strong>${score(x)}</strong></button>`).join('')||
      '<p>No matching traits. Try All or clear the search.</p>';
    if(refocus)list.scrollTop=0;
    else list.querySelector('[aria-pressed=true]')?.scrollIntoView?.({block:'nearest'});
    show();
  }
  function preview(m,swap){
    chosen=m;
    for(const el of pane.querySelectorAll('[data-member]'))el.setAttribute('aria-pressed',el.dataset.member===m.cid);
    pane.querySelector('.trait-compare').innerHTML=compare(G,current,m,swap);
  }
  function show(){
    pane.innerHTML=current?detail(current):'<p>Select another filter to explore traits.</p>';
    pane.scrollTop=0;
    if(current?.members.length)preview(current.members.find(available)||current.members.find(m=>!m.u)||current.members[0]);
  }
  search.oninput=()=>{query=search.value.trim().toLowerCase();if(query)filter='All';index(true);};
  root.onchange=e=>{if(e.target.matches('[data-swap]')){preview(chosen,+e.target.value);pane.querySelector('[data-swap]')?.focus({preventScroll:true});}};
  box.onclick=e=>{
    const b=e.target.closest('button'); if(!b)return;
    const d=b.dataset;
    if('done' in d)return close();
    if('return' in d)return returnTo();
    if('list' in d){
      root.dataset.page='list';
      const selected=list.querySelector('[aria-pressed=true]');
      selected?.focus({preventScroll:true});selected?.scrollIntoView?.({block:'nearest'});return;
    }
    if(d.filter){filter=d.filter;return index(true);}
    if(d.member){
      preview(current.members.find(m=>m.cid===d.member));
      pane.querySelector('.trait-compare').scrollIntoView?.({block:'nearest'});return;
    }
    if(d.jump||d.pick){
      current=entries.find(x=>x.k===(d.jump||d.pick));
      root.dataset.page='detail';
      if(d.jump){search.value=query='';filter=current.n?'Team':'All';index();}
      else {
        for(const el of list.querySelectorAll('[data-pick]'))el.setAttribute('aria-pressed',el===b);
        show();
      }
      if(d.jump||innerWidth<=740)pane.focus({preventScroll:true});
    }
  };
  index();
}
