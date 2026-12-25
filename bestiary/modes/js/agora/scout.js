import {byId} from '../../../js/data.js';
import {COLS, HALF, ROWS} from '../../../js/sim.js';
import {bonds,emblem} from '../../../js/synergies.js';
import {itemName} from '../../../js/items.js';
import {portrait} from '../portraits.js';

// Keep a compact record of the opening, before movement, deaths and summons.
// Never retain the battle, a live unit, or the player's inventory in the report.
export function openingOf(B) {
  return B.units.filter(x=>!x.clone).map(({cid,side,c,r,star})=>({cid,side,c,r,star}));
}

export function armyMap(army,side) {
  const enemy=side==='B', ahead=army.some(u=>enemy?u.r>=HALF:u.r<HALF)?1:0; // the Horizon: a side can hold a row of the other's ground
  const cells=[];
  for(let r=enemy?0:HALF-ahead;r<(enemy?HALF+ahead:ROWS);r++)for(let c=0;c<COLS;c++){
    const unit=army.find(u=>u.c===c && u.r===r);
    if(!unit){cells.push('<span></span>');continue}
    cells.push(`<span class="occupied">${portrait(byId[unit.cid],undefined,unit.star)}<b>${'★'.repeat(unit.star)}</b></span>`);
  }
  const list=army.slice().sort((a,b)=>(enemy?b.r-a.r:a.r-b.r)||a.c-b.c).map(u=>{
    const row=enemy?HALF+ahead-u.r:u.r-HALF+ahead+1;
    const items=u.items?.length?' · '+u.items.map(itemName).join(', '):'';
    return `<li><b>${String.fromCharCode(65+u.c)}${row}</b><span>${byId[u.cid].name} ${'★'.repeat(u.star)}${items}</span></li>`;
  }).join('');
  return `<section class="army ${enemy?'opposing':''}">
    <div class="army-grid" aria-hidden="true">${cells.join('')}</div>
    <div class="army-caption">A–G from left to right · Row 1 at the ${enemy?'bottom':'top'} faces the enemy</div>
    <ul class="army-names">${list}</ul></section>`;
}
export function activeBonds(army) {
  const active=bonds(army).filter(x=>x.t);
  return active.length?'<div class="army-bonds">'+active.map(({k,n,t,T})=>
    `<div>${emblem(k)}<span><b>${T.name} · ${n}</b><small>${T.txt[t-1]}</small></span></div>`).join('')+'</div>':
    '<p class="fine">No active synergies</p>';
}

export function scoutBody(army,reserves,bot) {
  const side=bot?'B':'A';
  return `<section class="scout">
    ${army.length?armyMap(army,side)+activeBonds(army):'<p class="fine">No creatures on the board.</p>'}
    ${reserves.length?'<h3>Reserves</h3><p>'+reserves.map(u=>byId[u.cid].name+' '+'★'.repeat(u.star)).join(' · ')+'</p>':''}
    </section>`;
}

function comparison(team,rival,key,label){
  const total=units=>Math.round(units.reduce((sum,u)=>sum+(u[key]||0),0));
  const a=total(team), b=total(rival);
  const bars=a+b?`<i><em style="width:${100*a/(a+b)}%"></em></i>`:'';
  return `<div><b>${a}</b><span>${label}</span><b>${b}</b>${bars}</div>`;
}

export function comparisonReport(r) {
  if(!r.rival?.length)return '';
  const pairs=[['dealt','Damage'],['aid','Aid'],['blocked','Blocked'],['casts','Casts']];
  const totals=pairs.filter(([k])=>r.team.concat(r.rival).some(u=>u[k]!=null)).map(([k,label])=>
    comparison(r.team,r.rival,k,label)).join('');
  const order=[...r.team.map(x=>({...x,side:'You'})),...r.rival.map(x=>({...x,side:'Rival'}))]
    .filter(x=>Number.isFinite(x.fellAt)).sort((a,b)=>a.fellAt-b.fellAt);
  const timeline=order.length?`<details><summary>Order of falls</summary><ol class="falls">${order.map(u=>
    '<li><time>'+u.fellAt.toFixed(1)+'s</time><span>'+byId[u.cid].name+' '+'★'.repeat(u.star)+'</span><b>'+u.side+'</b></li>').join('')}</ol></details>`:'';
  const formations=r.opening?`<details><summary>Opening formations</summary>${['B','A'].map(side=>{
    const units=r.opening.filter(x=>x.side===side);
    return '<h3>'+(side==='A'?'Your side':'Opposition')+'</h3>'+armyMap(units,side)+activeBonds(units);
  }).join('')}</details>`:'';
  return `<section class="rundown"><div class="head-to-head">
    <div><strong>You</strong><span>Battle totals</span><strong>Rival</strong></div>
    ${totals}</div>${timeline}${formations}</section>`;
}
