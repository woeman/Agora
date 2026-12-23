import * as R from './rules.js';
import {LVL_ODDS, TRAITS, traitsOf, byId} from '../../../js/data.js';
import {previewFormation, tierOf, traitCounts} from '../../../js/sim.js';
import {roundOf} from '../../../js/lobby.js';
import {itemName} from '../../../js/items.js';
import {icon,bonuses} from './equipment.js';

export function inspectUnit(G, unit, items=unit.items, star=unit.star) {
  const p = R.you(G), field = p.board.includes(unit);
  const specs = field ? R.armyOf(G,p) : [{...unit,uid0:unit.uid,c:0,r:0}];
  const i = field ? specs.findIndex(s=>s.uid0===unit.uid) : 0;
  specs[i].items = items; specs[i].star = star;
  const B = previewFormation(specs,field);
  if (field || unit.scars || unit.plat || unit.corrupt) R.applyLayers(G,B,'A',p,specs);
  return {...B.units[i],healMul:B.side.A.healMul || 1};
}

export function gains(board,cid) {
  const now = traitCounts(board), next = traitCounts([...board,{cid}]);
  return traitsOf(byId[cid]).filter(k=>TRAITS[k]).map(k=>{
    const a = now[k]||0, b = next[k], tier = tierOf(k,b), T = TRAITS[k];
    return {k,T,a,b,tier,up:tier>tierOf(k,a)};
  });
}
export function placement(board,cid) {
  const list = gains(board,cid);
  if (!list.some(x=>x.a!==x.b)) return '<p>Already fielded. Duplicates do not add trait counts.</p>';
  return '<div class="ledger"><b>If fielded alongside this team</b>'+list.map(({T,a,b,tier,up})=>
    `<div class="${up?'delta':''}"><span>${T.name} · ${a} → ${b}</span><b>${up?'Activates':T.th[tier]?'Next at '+T.th[tier]:'Max'}</b></div>${up?'<small>'+T.txt[tier-1]+'</small>':''}`
  ).join('')+'</div>';
}
export function itemLine(it) {
  return '<div class="item-line">'+icon(it)+'<div><b>'+itemName(it)+'</b><br>'+bonuses(it)+'</div></div>';
}
const interest = (G,p) => R.incomeOf(G,p,false).find(([k])=>k==='Interest')?.[1]||0;
export function spending(G,cost) {
  const p=R.you(G), held=R.upkeepOf(G), gold=p.gold-cost;
  if (gold<held) return 'Need '+(held-gold)+' more gold'+(held?' · '+held+' held for upkeep':'');
  const lost=interest(G,p)-interest(G,{...p,gold});
  return gold+' left'+(lost?' · −'+lost+' interest':'');
}
export function ledger(G) {
  const p=R.you(G), rd=roundOf(G.round), base=interest(G,p);
  function estimate(win) {
    const who={...p}, loot=win && rd.kind==='pve' && rd.stage>=2 ? 2 : 0;
    if (rd.kind==='pvp') who.streak=win?Math.max(1,p.streak+1):Math.min(-1,p.streak-1);
    who.gold+=loot;
    const parts=R.incomeOf(G,who,win);
    if (loot) parts.push(['Loot',loot]);
    return `<div><span>${win?'Victory':'Defeat'}</span><b>+${parts.reduce((n,x)=>n+x[1],0)} gold</b></div><small>${parts.map(([k,v])=>k+' '+v).join(' · ')}</small>`;
  }
  const next = interest(G,{...p,gold:50})===0?'Interest suspended':base===5?'Maximum interest':(base+1)*10-p.gold+' more gold for +1 interest';
  return `<h2>Treasury · ${p.gold} gold</h2><div class="ledger"><div><span>Interest now · +${base}</span><b>${next}</b></div>
    <div><span>Roll shop</span><b>${spending(G,R.rollCost(G,p))}</b></div>
    ${p.lvl+1<LVL_ODDS.length?'<div><span>Buy XP</span><b>'+spending(G,R.xpCost(G))+'</b></div>':''}
    </div><p>Every 10 gold kept earns 1 interest, up to 5. A win or loss streak pays extra from the second fight.</p>
    ${['carousel','senate'].includes(R.roundKind(G))?'':'<div class="ledger"><b>Estimated income if you hold</b>'+estimate(true)+estimate(false)+'</div><small>At current standings, before new laws or bonuses.</small>'}
    <div class="ledger"><b>Shop odds · level ${p.lvl}</b>
    ${LVL_ODDS[p.lvl].map((v,i)=>'<div><span>Cost '+(i+1)+'</span><b>'+v+'%</b></div>').join('')}</div><small>Before pool availability.</small>
    <div class="row"><button class="btn pri" data-done>Return to shop</button></div>`;
}
