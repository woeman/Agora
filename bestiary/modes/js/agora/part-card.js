// The card for a tray item (Will, Dec 22): what it does, and which champions want it and what it becomes on them.
// Pictures first, so it reads at a glance on a phone. Tapping a row does it.
import {isComp,itemName} from '../../../js/items.js';
import {byId} from '../../../js/data.js';
import {painting} from '../portraits.js';
import {icon,effect,usesFor} from './equipment.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const VERB={forge:'Forge',hold:'Give',give:'Give'};

export function partCard(p,index,rows=3){
  const item=p.tray[index],uses=usesFor(p,index).slice(0,rows);
  const row=(o,i)=>{
    const d=byId[o.u.cid],name=esc(d.name),made=esc(itemName(o.id));
    const art=o.kind==='give'?icon(o.id):
      icon(item)+'<i>+</i><span class="pc-other"'+(o.kind==='hold'?' data-missing':'')+'>'+icon(o.other)+'</span><i>=</i>'+icon(o.id);
    const line=o.kind==='hold'?'Needs '+esc(itemName(o.other)):esc(effect(o.id));
    return `<button type="button" class="pc-row" data-use="${i}" data-kind="${o.kind}"
      aria-label="${VERB[o.kind]}: ${name}, ${made}. ${line}">
      <span class="pc-face">${painting(d,undefined,o.u.star)}</span>
      <span class="pc-what"><b>${name}${p.bench.includes(o.u)?' <small class="pc-at">bench</small>':''}${o.fit===2?' <em>Great fit</em>':''}</b><span class="pc-sum">${art}</span>
      <small><strong>${made}</strong> · ${line}</small></span>
      <span class="pc-do">${VERB[o.kind]}</span></button>`;
  };
  return `<div class="pc-head">${icon(item)}<span><b>${esc(itemName(item))}</b><small>${esc(effect(item))}</small></span><button type="button" class="pc-shut" data-shut aria-label="Cancel">×</button></div>
    ${uses.map(row).join('')||'<p>'+(p.board.length+p.bench.length?'Everyone’s hands are full.':'Recruit a champion first.')+'</p>'}
    ${uses.length?'<small class="pc-foot">'+(isComp(item)?'Two parts forge an item. ':'')+'Or drag it to anyone.</small>':''}`;
}
