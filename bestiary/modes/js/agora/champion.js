// Opening values, per target, before defence and critical rolls. These are
// computed from the inspector's simulator preview. Never rebuild a live team.
import {STAR, ROLES, REALMS} from '../../../js/data.js';
import {itemName} from '../../../js/items.js';
import {icon, recommendations, reason, bonuses} from './equipment.js';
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
      ${d.myth?'<details class="myth"><summary>From the Bestiary</summary><p>'+escape(d.myth)+'</p><div data-waffle="'+d.id+'"></div></details>':''}`}
  </div>`;
}

// The pinned bar (Will, Dec 20): tap a champion and this one slim panel stays at the top. Suggested items first,
// each opening its recipe in the Armoury, then the spell and the basic attack in a line each. No hover panel.
function shortName(id){return itemName(id).replace(/^The /,'');}
export function pinnedBar(u,tray,{actual=u.star,sell=0,carried=''}={}){
  const d=u.d,h=highlights(u),mana=Math.min(u.maxMana,u.mana);
  const picks=recommendations(u,tray).map(({id,equipped,ready,held,core})=>{
    const state=equipped?'Worn':held?'In tray':ready?'Ready':'';
    const title=escape(itemName(id)+' · '+bonuses(id)+' · '+reason(u,id));
    return `<button type="button" class="pin-item${core?' core':''}" data-gear="${id}" data-state="${state}" title="${title}"
      aria-label="${escape(itemName(id))}${state?', '+state:''}. Open recipe in the Armoury">${icon(id)}<span>${escape(shortName(id))}</span>${state?'<em>'+state+'</em>':''}</button>`;
  }).join('');
  const worn=(u.items||[]).length;
  return `<div class="selected-champ pinned" data-uid="${u.uid??''}">
    <button class="champion-link" type="button" data-a="details" aria-haspopup="dialog" aria-label="Full stats for ${escape(d.name)}">
      ${championFace(u)}<span><b>${escape(d.name)} <i>${'★'.repeat(actual)}</i></b><small>${REALMS[d.realm].name} · ${ROLES[d.role].name}${worn?' · '+worn+'/3 items':''}</small></span></button>
    <div class="selection-actions">
      <button class="btn" type="button" data-a="details" aria-haspopup="dialog">Stats</button>
      ${carried?'<small class="veteran">Carried · '+carried+'</small>':`<button class="btn sell-now" type="button" data-a="sell" title="Sell (E) · or drag it onto the shop" aria-label="Sell ${escape(d.name)} for ${sell} gold">${sell?'Sell':'Let go'} <b${sell?'':' hidden'}>+${sell}</b><i class="coin" aria-hidden="true"></i></button>`}
      <button type="button" class="dismiss" data-a="dismiss" aria-label="Unpin">×</button>
    </div>
    <div class="pin-items"><span class="pin-label">Suggested <button type="button" data-gear="" class="pin-armoury">Armoury ›</button></span>${picks}</div>
    <div class="pin-moves">
      <p class="pin-spell">${icon(u.cid)}<span><b>${escape(d.ab.name)}</b> <small>${fmt(mana)}/${u.maxMana} mana</small> ${escape(h.special)}</span></p>
      <p class="pin-attack"><b>Attack</b> ${h.attack} dmg · ${fmt(u.as*u.asMul)}/s · ${u.range} ${u.range===1?'tile':'tiles'}${u.crit>0?' · '+Math.round(Math.min(1,u.crit)*100)+'% crit':''}${h.magic?' · <b>Magic</b> '+h.magic:''} · <b>Health</b> ${fmt(u.maxhp)} · <b>Armour</b> ${fmt(u.arm)}</p>
    </div>
  </div>`;
}
