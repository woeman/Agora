import {COMP_IDS, isComp, itemName} from '../../../js/items.js';
import {byId} from '../../../js/data.js';
import {metrics} from '../../../js/attributes.js';
import * as R from './rules.js';
import {inspectUnit} from './inspector.js';
import {championFace, highlights} from './champion.js';
import {bonuses, icon, matches, fitItem, craft, categories, recommendations, reason} from './equipment.js';

const stars=n=>'★'.repeat(n);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function comparison(before,after){
  // Show actual, capped values. An attack bonus may change damage without
  // changing the spell, and excess starting mana cannot cross the cap.
  const rows=u=>[...metrics(u).filter(([label])=>!['Power damage','Attack block','Power block'].includes(label)),
    ['Magic dmg',highlights(u).magic]];
  const a=rows(before);
  const changes=rows(after).flatMap(([name,v],i)=>v===a[i][1]?[]:
    ['<div><dt>'+name.replace('Starting power','Mana')+'</dt><dd><s>'+a[i][1]+'</s> → <b>'+v+'</b></dd></div>']);
  return changes.length?'<dl class="gear-delta">'+changes.join('')+'</dl>':'<p>No change to opening stats.</p>';
}

function recipe(id,plan,tray){
  const source=plan.held?[]:tray.slice();
  let equipped=plan.using;
  return id.split('+').map(part=>{
    const at=source.indexOf(part);
    let state='';
    if(equipped===part){state='Equipped';equipped=null;}
    else if(at>=0){source.splice(at,1);state='In tray';}
    else if(!plan.held)state='Missing';
    return `<button type="button" data-material="${part}" title="See all ${itemName(part)} combinations">
      ${icon(part)}<span>${itemName(part)}<small>${state}</small></span></button>`;
  }).join('<span>+</span>');
}
export function inspectItem(G,unit,id){
  const p=R.you(G),owned=unit&&(p.board.includes(unit)||p.bench.includes(unit));
  const plan=fitItem(unit?.items,p.tray,id);
  const before=unit&&inspectUnit(G,unit);
  const after=unit&&plan.items&&inspectUnit(G,unit,plan.items);
  const hint=plan.full?'All three equipment slots are full.':plan.blocked?
    'Finish the equipped '+itemName(plan.blocked)+' first.':
    plan.held?'Finished item in your tray':plan.ready?'Both components available':
    'Needs '+plan.missing.map(itemName).join(' + ');
  const action=owned&&plan.ready;
  return `<div class="relic-focus">
    ${icon(id)}<div><small class="arm-label">${plan.held?'In tray':plan.ready?'Ready to forge':'Forged item'}</small>
      <h3>${itemName(id)}</h3><p>${bonuses(id)}</p></div></div>
    <div class="forge-pair">${recipe(id,plan,p.tray)}</div>
    ${before?`<div class="arm-match">${championFace(before)}
      <div><b>${esc(before.d.name)} <i>${stars(unit.star)}</i></b><p>${esc(reason(before,id))}</p></div></div>
      ${after?comparison(before,after):''}`:'<p>Recruit a champion to compare equipment.</p>'}
    <div class="forge-foot"><p>${hint}</p>
      ${action?`<button class="forge-action" data-forge="${id}">${plan.held?'Equip':'Forge & equip'} · ${esc(before.d.name)}</button>`:
        unit&&!owned?'<p>Shop preview · Recruit to equip</p>':''}
    </div>`;
}

function itemTile(id,chosen,plan,part,core){
  const partner=part&&id.split('+').find(c=>c!==part)||part;
  const note=part?'+ '+itemName(partner):plan.held?'In tray':plan.ready?'Ready':core?'Core item':'';
  return `<button class="relic-tile" data-item="${id}" aria-pressed="${id===chosen}"
    title="${itemName(id)} · ${bonuses(id)}" data-ready="${plan.ready}">
    ${icon(id)}<b>${itemName(id)}</b>${part?'':'<span class="tile-recipe" aria-hidden="true">'+id.split('+').map(c=>icon(c)).join('<i>+</i>')+'</span>'}${note?'<small>'+note+'</small>':''}</button>`;
}

export function openArmoury({G,modal,box,back,unit,id,change,complete,equip}){
  const p=R.you(G),units=[...p.board,...p.bench];
  if(unit&&!units.includes(unit))units.unshift(unit);
  unit=unit||units[0];
  const initialPart=isComp(id)?id:'';
  let chosen=initialPart?'':id;
  // From a champion (Will, Dec 20): open on that champion's suggested items, with the chosen one's recipe beside it.
  const fromChampion=!!unit&&!initialPart&&(!id||recommendations(inspectUnit(G,unit),p.tray).some(o=>o.id===id));
  const state={part:initialPart,filter:fromChampion?'Build':'All',query:''};
  const direct=!!id&&!initialPart;
  const count=part=>p.tray.filter(c=>c===part).length;
  const candidates=()=>unit?recommendations(inspectUnit(G,unit),p.tray):[];
  const plan=key=>fitItem(unit?.items,p.tray,key);
  const stateFor=key=>plan(key).ready;
  const fits=()=>state.filter==='Build'?candidates().map(c=>c.id):matches(state,stateFor);
  const sections=unit?['All','Build',...categories.slice(1)]:categories;
  const options=units.map((u,i)=>{
    const origin=p.board.includes(u)?'Board':p.bench.includes(u)?'Bench':'Shop';
    return '<option value="'+i+'"'+(u===unit?' selected':'')+'>'+origin+' · '+esc(byId[u.cid].name)+' '+stars(u.star)+' · '+(u.items?.length||0)+'/3</option>';
  }).join('');
  const parts=COMP_IDS.map(c=>`<button data-material="${c}" aria-pressed="${state.part===c}" title="${itemName(c)} · ${bonuses(c)}" aria-label="${itemName(c)}, ${count(c)} in tray">
    ${icon(c)}<b>${itemName(c)}</b>${count(c)?'<em>'+count(c)+'</em>':''}</button>`).join('');
  const supply=p.tray.map((it,i)=>`<button data-give="${i}" title="Give ${itemName(it)}" aria-label="Give ${itemName(it)}">${icon(it)}</button>`).join('');
  modal(`<section class="armoury">
    <header class="arm-header">${icon('chest')}<h2>Armoury</h2>
      <button class="arm-back" data-done>Back</button></header>
    <div class="arm-provisions">
      <div class="arm-bag"><b>Tray<small>Tap to give</small></b>${supply||'<small>Empty</small>'}</div>
      ${unit?'<select aria-label="Champion to compare" data-bearer>'+options+'</select>':''}
    </div>
    <div class="arm-split">
      <section class="arm-library">
        <div class="arm-filters">
          <input type="search" data-search aria-label="Search items, effects and ingredients" placeholder="Search by name, effect or ingredient" autocomplete="off">
          <select data-filter aria-label="Filter items">${sections.map(k=>'<option value="'+k+'"'+(k===state.filter?' selected':'')+'>'+(k==='Build'?'Suggested for '+esc(byId[unit.cid].name):k==='All'?'All items':k)+'</option>').join('')}</select>
        </div>
        <button class="arm-chart-toggle" data-chart aria-pressed="false">▦ Recipe chart · every pair at a glance</button>
        <div class="component-title">Choose a component to see its eight recipes</div>
        <div class="component-rail">${parts}</div>
        <div class="arm-count"><span aria-live="polite"></span><button data-reset>Clear</button></div>
        <div class="relic-grid"></div>
      </section>
      <section class="arm-details" aria-live="polite"></section>
    </div></section>`,true);
  const pane=box.querySelector('.armoury'),q=s=>pane.querySelector(s);
  const grid=q('.relic-grid'),details=q('.arm-details'),input=q('[data-search]'),filter=q('[data-filter]'),exit=q('[data-done]');
  const detail=active=>{
    pane.classList.toggle('reading-item',!!active);
    exit.textContent=active&&!direct?'All items':'Back';
    details.innerHTML=chosen?(active?'<button class="arm-all" data-all>‹ All items</button>':'')+inspectItem(G,unit,chosen):'';
    details.scrollTop=0;
  };
  // The recipe chart (Will, Dec 18: easier to see how items combine): the eight components across and down, the
  // full item where they meet. Lit: you hold both parts in your tray right now.
  function chart(){
    const have=c=>count(c), key=(a,b)=>[a,b].sort().join('+');
    const head='<th></th>'+COMP_IDS.map(c=>`<th><button data-material="${c}" title="${itemName(c)}">${icon(c)}${have(c)?'<em>'+have(c)+'</em>':''}</button></th>`).join('');
    const rows=COMP_IDS.map(a=>'<tr><th><button data-material="'+a+'" title="'+itemName(a)+'">'+icon(a)+(have(a)?'<em>'+have(a)+'</em>':'')+'</button></th>'+
      COMP_IDS.map(b=>{const k=key(a,b),lit=a===b?have(a)>=2:have(a)&&have(b);
        return `<td><button data-item="${k}" class="${lit?'lit':''}" title="${itemName(a)} + ${itemName(b)} = ${itemName(k)} · ${bonuses(k)}">${icon(k)}</button></td>`;}).join('')+'</tr>').join('');
    return '<table class="recipe-chart"><thead><tr>'+head+'</tr></thead><tbody>'+rows+'</tbody></table><p class="arm-hint">Lit: you hold both parts. Tap an item for its full effect.</p>';
  }
  function refresh(show=false){
    q('[data-chart]').setAttribute('aria-pressed',String(!!state.chart));
    if(state.chart){ q('.arm-count span').textContent='36 items · 8 components'; grid.innerHTML=chart(); detail(show&&chosen); return; }
    const keys=fits();
    if(!keys.includes(chosen))chosen=keys.find(stateFor)||keys[0];
    const intro=state.part?itemName(state.part)+' · '+keys.length+' combinations':
      state.filter==='Build'?'3 core items · 3 alternatives':keys.length+' of 36 items';
    q('.arm-count span').textContent=intro;
    for(const b of pane.querySelectorAll('.component-rail button'))b.setAttribute('aria-pressed',String(b.dataset.material===state.part));
    grid.innerHTML=keys.length?keys.map((k,i)=>itemTile(k,chosen,plan(k),state.part,state.filter==='Build'&&i<3)).join(''):
      '<p class="arm-empty">No matching items. Clear the filters to see all 36.</p>';
    grid.scrollTop=0;
    if(chosen&&!narrow()){
      const active=grid.querySelector('[aria-pressed=true]');
      if(active&&active.offsetTop+active.offsetHeight>grid.clientHeight)
        grid.scrollTop=active.offsetTop-8;
    }
    detail(show&&chosen);
  }
  function reset(part=''){
    state.query=input.value='';
    state.filter=filter.value='All';
    state.part=part;chosen=null;refresh();
  }
  function narrow(){return matchMedia('(max-width:760px)').matches;}
  pane.oninput=e=>{
    if(e.target===input){state.query=input.value;if(state.filter==='Build')filter.value=state.filter='All';refresh();}
  };
  pane.onchange=e=>{
    if(e.target===filter){
      state.filter=filter.value;
      if(state.filter==='Build'){state.part='';state.query=input.value='';}
      refresh();
    }else if(e.target.hasAttribute('data-bearer')){
      unit=units[+e.target.value];
      const build=filter.querySelector('[value=Build]');if(build)build.textContent='Suggested for '+byId[unit.cid].name;
      refresh(narrow()&&pane.classList.contains('reading-item'));
    }
  };
  box.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    if(d.all!=null){detail(false);grid.querySelector('[aria-pressed=true]')?.focus();return;}
    if(d.done!=null){
      if(pane.classList.contains('reading-item')&&!direct){
        detail(false);grid.querySelector('[aria-pressed=true]')?.focus();return;
      }
      return back();
    }
    if(d.chart!=null){state.chart=!state.chart;chosen=null;return refresh();}
    if(d.reset!=null){state.chart=false;return reset();}
    if(d.material){state.chart=false;return reset(d.material===state.part&&b.closest('.component-rail')?'':d.material);}
    if(d.give!=null)return equip(+d.give);
    if(d.item){
      chosen=d.item;
      for(const el of grid.querySelectorAll('[data-item]'))el.setAttribute('aria-pressed',String(el.dataset.item===chosen));
      detail(state.chart||narrow());
      if(narrow())exit.focus({preventScroll:true});
    }
    if(d.forge&&d.forge===chosen&&unit&&change(()=>craft(G,unit.uid,chosen)))complete(unit,chosen);
  };
  refresh(narrow()&&chosen);
}
