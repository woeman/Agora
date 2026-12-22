// Opening values, per target, before defence and critical rolls. These are
// computed from the inspector's simulator preview. Never rebuild a live team.
import {STAR, ROLES, REALMS} from '../../../js/data.js';
import {ITEMS, isComp, hasRoom, itemName} from '../../../js/items.js';
import {icon, recommendations, reason, bonuses, effect, fitItem} from './equipment.js';
import {castMap} from './cast-map.js';
import {painting} from '../portraits.js';
import {nightForm} from '../../../js/nocturne-ranks.js';
import {rankForm} from '../../../js/rank-forms.js';

const escape = s => String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = x => String(+x.toFixed(2));
const supportive = new Set(['haste','shield','taunt','heal','rage','frenzy','clone','cloud']);
export {recommendations as suggestedItems};

export function highlights(u) {
  const a=u.d.ab, scale=STAR.ab[u.star], raw=(a.p||0)*scale;
  const attack=Math.round(u.atk*u.atkMul*u.dmgMul);
  const magic=supportive.has(a.type)?0:Math.round(raw*u.abMul*u.dmgMul);
  const aid=Math.round(raw*(u.healMul??1));
  const power=['shield','taunt','heal'].includes(a.type)?aid:magic;
  let special=(a.txt||'').replaceAll('{p}',String(power));
  switch(a.type){
    case 'cloud': special=`Poisons the target and adjacent enemies for ${fmt(raw)} per second for ${a.dur}s (${fmt(raw*a.dur)} each). Ignores armour and wards.`;break;
    case 'taunt': special=`Gains a ${aid} shield. Enemies within ${a.r} ${a.r===1?'tile':'tiles'} must attack this champion for ${a.dur}s.`;break;
    case 'stomp': special=`Deals ${magic} to adjacent enemies.`+
      (a.taunt?` Forces them to attack this champion for ${a.taunt}s.`:'')+
      (a.shieldAllies?` Shields allies within 2 tiles for ${fmt(a.shieldAllies*scale)} each.`:'');break;
    case 'blink': special=`Slips behind the target and strikes for ${magic} magic damage.`;break;
    case 'cleave': special=`Deals ${magic} to the target and adjacent enemies.`+
      (a.poison?` Poisons them for ${fmt(a.poison*scale)} per second for 3s.`:'');break;
    case 'clone': special=`Summons a double at ${Math.round(a.p*100)}% health. If already summoned or blocked, deals ${Math.round(160*scale*u.dmgMul*u.abMul)} instead.`;break;
    case 'silence': special=`Hits for ${magic}, empties the target’s mana and stuns for ${fmt(a.stun*u.stunMul)}s.`;break;
    case 'stampede': case 'row': special=`Deals ${magic} to each enemy in the target’s ${a.type==='row'?'row':'column'}.`+(a.stun?` Stuns for ${fmt(a.stun*u.stunMul)}s.`:'');break;
    case 'charge': special=`Charges the target for ${magic}.`+(a.stun?` Stuns for ${fmt(a.stun*u.stunMul)}s.`:'')+(a.cleanse?' Clears poison from the caster.':'');break;
  }
  return {
    attack,magic,special,
    rows:[
      ['Health',fmt(u.maxhp)],['Mana cap',fmt(u.maxMana)],['Range',u.range+(u.range===1?' tile':' tiles')],
      ['Attack dmg',attack],['Magic dmg',magic],['Armour',fmt(u.arm)]
    ]
  };
}

export function championFace(u) {
  // Use the entire painted bust, independent of the 3D rig. Multi-star
  // illustrations follow the same rank as the miniature on the floor.
  const face=painting(u.d,undefined,u.star);
  return '<span class="effigy" role="img" aria-label="'+escape(u.d.name)+' portrait">'+face+'</span>';
}

const glyphs=[
  'M12 21 3 12C-3 4 7-1 12 6C17-1 27 4 21 12Z M12 8V18M8 12H16',
  'M12 2C10 6 5 11 5 15A7 7 0 0 0 19 15C19 11 14 6 12 2Z M8 14Q7 18 12 19',
  'M12 4A8 8 0 1 0 12.01 4 M12 1V8M12 16V23M1 12H8M16 12H23 M12 11V13',
  'M3 21 8 16M4 12 12 20M7 15 17 3 21 3 21 7 10 18M11 13 19 5',
  'M12 1 14 9 22 12 14 15 12 23 10 15 2 12 10 9Z M4 3 6 6M20 3 18 6M4 21 6 18M20 21 18 18',
  'M12 2 21 5V11Q20 18 12 22Q4 18 3 11V5Z M12 5V18M7 8H17'
];
export function statLine(rows) {
  return '<dl class="vitals">'+rows.map(([k,v],i)=>
    `<div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[i]}"/></svg>${k}</dt><dd>${v}</dd></div>`).join('')+'</dl>';
}
function itemChoice(u,option,quick){
  const {id,equipped,ready,held,core}=option;
  const label=equipped?'Equipped':held?'In tray':ready?'Ready':'';
  const title=escape(itemName(id)+' · '+bonuses(id)+' · '+reason(u,id));
  if(quick)return '<span class="pick-art'+(core?' core':'')+'">'+icon(id)+'</span>';
  return `<button type="button" class="pick-art${core?' core':''}" data-gear="${id}" title="${title}"
    aria-label="${title}" aria-haspopup="dialog">${icon(id)}<b>${itemName(id)}</b>${label?'<em>'+label+'</em>':''}</button>`;
}
function ranks(u,actual){
  return '<div class="rank-tabs" aria-label="Preview star level">'+[1,2,3].map(i=>
    '<button type="button" data-rank="'+i+'" aria-pressed="'+(i===u.star)+'" aria-label="Preview '+i+' star">'+
    '★'.repeat(i)+'</button>').join('')+(actual!==u.star?'<small>Preview · Current '+'★'.repeat(actual)+'</small>':'')+'</div>';
}
function sockets(u){
  return '<div class="worn"><span>Equipped</span>'+Array.from({length:3},(_,i)=>{
    const id=u.items?.[i];
    return id?'<button type="button" data-gear="'+id+'" title="'+escape(itemName(id)+' · '+bonuses(id))+'" aria-label="'+escape(itemName(id))+'">'+icon(id)+'</button>':
      '<span class="empty-setting" aria-label="Empty slot">◇</span>';
  }).join('')+'<button class="open-gear" data-gear="">Armoury ›</button></div>';
}
export function championPanel(u,context,tray,quick=false,actual=u.star,tags='',compare=false) {
  const d=u.d,h=highlights(u),items=recommendations(u,tray);
  const form=nightForm(d.id,u.star)||rankForm(d.id,u.star);
  const choices=items.map(o=>itemChoice(u,o,quick));
  const mana=Math.min(u.maxMana,u.mana);
  const pct=n=>fmt(100*n)+'%';
  return `<div class="champion-panel${quick?' quick':''}">
    <div class="champion-head">${championFace(u)}
      <div class="champion-identity">
        <div class="champion-kicker">${context} ${quick?'<span>'+'★'.repeat(u.star)+'</span>':ranks(u,actual)}</div>
        <h2>${escape(d.name)}</h2>
        ${!quick && form?'<div class="rank-epithet">'+escape(form.title)+'</div>':''}
        <div class="champion-lineage">${REALMS[d.realm].name} · ${ROLES[d.role].name}${d.dragon?' · 2 places':''}</div>
      </div>
    </div>
    ${!quick && compare?'<button type="button" data-ascension class="btn rank-compare">Compare star ranks in 3D</button>':''}
    ${tags}
    ${quick?'':`<div class="starting-bars"><span>Health ${fmt(u.maxhp)}</span><span style="--mana:${pct(mana/u.maxMana)}">Mana ${fmt(mana)} / ${u.maxMana}</span></div>`}
    ${statLine(h.rows)}
    ${quick?'':`<div class="secondary-stats"><span>Speed <b>${fmt(u.as*u.asMul)}/s</b></span><span>Crit <b>${pct(Math.min(1,u.crit))}</b></span><span>Magic ward <b>${pct(1-u.abTaken)}</b></span></div>`}
    <div class="invocation">${icon(u.cid)}<div><b>${escape(d.ab.name)}</b>${quick?'<span>Mana '+fmt(mana)+' / '+u.maxMana+'</span>':''}</div>
      <p>${escape(h.special)}</p></div>
    ${quick?'':castMap(d.ab)+sockets(u)}
    <div class="relic-title">Suggested items</div>
    ${quick?'<div class="suggestions quick-six">'+choices.join('')+'</div>':
      `<div class="kit"><div><h4>Core build</h4><div class="suggestions">${choices.slice(0,3).join('')}</div></div>
      <div><h4>Alternatives</h4><div class="suggestions">${choices.slice(3).join('')}</div></div></div>
      <div class="reading-note">Select an item for its recipe and effects. Damage shown before defence and critical hits.</div>
      ${d.myth?'<details class="myth"><summary>From the Bestiary</summary><p>'+escape(d.myth)+'</p></details>':''}`}
  </div>`;
}

// The pinned bar: tap a champion (board or bench) and build suggested items right in the bar without opening the Armoury.
function shortName(id){return itemName(id).replace(/^The /,'');}
export function recipeParts(id,plan,tray=[]){
  const source=plan.held?[]:tray.slice();
  let worn=plan.using;
  return id.split('+').map(part=>{
    if(plan.held)return {part,have:true,where:'tray'};
    if(worn===part){worn=null;return {part,have:true,where:'worn'};}
    const at=source.indexOf(part);
    if(at>=0){source.splice(at,1);return {part,have:true,where:'tray'};}
    return {part,have:false,where:'missing'};
  });
}
export function barItemState(o,allFull){
  if(o.equipped)return {label:'Worn',kind:'worn',buildable:false};
  if(o.ready)return {label:'Build',kind:'build',buildable:true};
  if(allFull)return {label:'Slots full',kind:'full',buildable:false};
  if(o.missing.length===1)return {label:'Needs 1 part',kind:'need1',buildable:false};
  if(o.missing.length>=2)return {label:'Needs 2 parts',kind:'need2',buildable:false};
  if(o.blocked)return {label:'Finish part',kind:'blocked',buildable:false};
  return {label:'Slots full',kind:'full',buildable:false};
}
function missingLine(missing){
  if(missing.length===2&&missing[0]===missing[1])return 'Needs 2× '+itemName(missing[0]);
  return 'Missing '+missing.map(itemName).join(' + ');
}
function barSlots(items,allFull){
  const slots=Array.from({length:3},(_,i)=>{
    const id=items[i];
    if(!id)return '<span class="pin-slot empty" aria-label="Empty item slot">◇</span>';
    const label=escape(itemName(id)+' · '+effect(id));
    if(isComp(id))return `<span class="pin-slot loose" title="${label}" aria-label="${label}">${icon(id)}</span>`;
    return `<button type="button" class="pin-slot filled" data-pin-item="${id}" title="${label}" aria-label="${label}">${icon(id)}</button>`;
  }).join('');
  return `<div class="pin-slots" role="group" aria-label="Current items">${slots}${allFull?'<span class="pin-full" role="status">All 3 slots full</span>':''}</div>`;
}
function barCard(u,tray,id,allFull){
  if(!ITEMS[id])return '';
  const items=u.items||[],plan=fitItem(items,tray,id);
  const parts=recipeParts(id,plan,tray);
  const worn=items.includes(id);
  const partsHtml=parts.map(p=>`<span class="pin-card-part ${p.have?'have':'miss'}">${icon(p.part)}<span>${escape(itemName(p.part))}${p.where==='worn'?' <small>(worn)</small>':''}</span></span>`).join('<i class="pin-plus" aria-hidden="true">+</i>');
  let action;
  if(allFull)action='<p class="pin-card-note full">All 3 slots are full.</p>';
  else if(plan.blocked)action=`<p class="pin-card-note">Finish equipped ${escape(itemName(plan.blocked))} first.</p>`;
  else if(plan.missing.length)action=`<p class="pin-card-note miss">${escape(missingLine(plan.missing))}</p>`;
  else action=`<button type="button" class="pin-build" data-pin-build="${id}">${plan.held?'Equip':'Build'}${worn?' another':''}</button>`;
  return `<div class="pin-card" role="region" aria-label="${escape(itemName(id))} recipe">
    <div class="pin-card-head">${icon(id)}<div class="pin-card-copy">
      <b>${escape(itemName(id))}${worn?' <em class="pin-worn-tag">Worn</em>':''}</b>
      <p class="pin-card-fx">${escape(effect(id))}</p>
      <p class="pin-card-why">${escape(reason(u,id))}</p>
    </div><button type="button" class="pin-card-close" data-pin-close aria-label="Close item card">×</button></div>
    <div class="pin-card-foot"><div class="pin-card-parts">${partsHtml}</div>${action}</div>
  </div>`;
}
export function pinnedBar(u,tray,{actual=u.star,sell=0,carried='',picked=null}={}){
  const d=u.d,h=highlights(u),mana=Math.min(u.maxMana,u.mana),items=u.items||[];
  const allFull=!hasRoom(items);
  const rank=o=>o.ready&&!o.equipped?0:!o.equipped&&!allFull&&!o.blocked&&o.missing.length===1?1:!o.equipped&&!allFull&&!o.blocked&&o.missing.length>=2?2:o.equipped?3:4;
  const sorted=recommendations(u,tray).map((o,i)=>({...o,order:i})).sort((a,b)=>rank(a)-rank(b)||a.order-b.order);
  const picks=sorted.map(o=>{
    const st=barItemState(o,allFull);
    const parts=recipeParts(o.id,o,tray);
    const partsHtml=parts.map(p=>`<span class="pin-part ${p.have?'have':'miss'}">${icon(p.part)}</span>`).join('');
    const title=escape(itemName(o.id)+' · '+effect(o.id)+' · '+st.label);
    return `<button type="button" class="pin-item${st.buildable?' buildable':''}${o.core?' core':''}" data-pin-item="${o.id}" data-state="${st.kind}" aria-pressed="${picked===o.id}" title="${title}"
      aria-label="${escape(itemName(o.id))}, ${st.label}">
      <span class="pin-item-top">${icon(o.id)}<span class="pin-name">${escape(shortName(o.id))}</span></span>
      <span class="pin-item-bot"><span class="pin-parts" aria-hidden="true">${partsHtml}</span><em class="pin-state">${st.label}</em></span></button>`;
  }).join('');
  const detail=picked&&ITEMS[picked]?barCard(u,tray,picked,allFull):'';
  return `<div class="selected-champ pinned" data-uid="${u.uid??''}">
    <div class="pin-top">
      <button class="champion-link" type="button" data-a="details" aria-haspopup="dialog" aria-label="Full stats for ${escape(d.name)}">
        ${championFace(u)}<span><b>${escape(d.name)} <i>${'★'.repeat(actual)}</i></b><small>${REALMS[d.realm].name} · ${ROLES[d.role].name}</small></span></button>
      ${barSlots(items,allFull)}
      <div class="selection-actions">
        <button class="btn" type="button" data-a="details" aria-haspopup="dialog">Stats</button>
        ${carried?'<small class="veteran">Carried · '+carried+'</small>':`<button class="btn sell-now" type="button" data-a="sell" title="Sell (E) · or drag it onto the shop" aria-label="Sell ${escape(d.name)} for ${sell} gold">Sell <b>+${sell}</b><i class="coin" aria-hidden="true"></i></button>`}
        <button type="button" class="dismiss" data-a="dismiss" aria-label="Unpin">×</button>
      </div>
    </div>
    <div class="pin-items">
      <div class="pin-items-head"><span class="pin-label">Suggested items</span><button type="button" data-gear="" class="pin-armoury">All items ›</button></div>
      <div class="pin-rail" role="list" aria-label="Suggested items">${picks}</div>
    </div>
    ${detail||`<div class="pin-moves">
      <p class="pin-spell">${icon(u.cid)}<span><b>${escape(d.ab.name)}</b> <small>${fmt(mana)}/${u.maxMana} mana</small> ${escape(h.special)}</span></p>
      <p class="pin-attack"><b>Attack</b> ${h.attack} dmg · ${fmt(u.as*u.asMul)}/s · ${u.range} ${u.range===1?'tile':'tiles'}${u.crit>0?' · '+Math.round(Math.min(1,u.crit)*100)+'% crit':''}${h.magic?' · <b>Magic</b> '+h.magic:''} · <b>Health</b> ${fmt(u.maxhp)} · <b>Armour</b> ${fmt(u.arm)}</p>
    </div>`}
  </div>`;
}
