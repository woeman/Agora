// Opening values, per target, before defence and critical rolls. These are
// computed from the inspector's simulator preview. Never rebuild a live team.
import {STAR, ROLES, REALMS} from '../../../js/data.js';
import {isComp, itemArt, itemName, itemStats} from '../../../js/items.js';
import {painting} from '../portraits.js';
import {nocturneOffer} from './nocturne.js';
import {rankForm} from '../../../js/rank-forms.js';

const escape = s => String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = x => String(+x.toFixed(2));
const supportive = new Set(['haste','shield','taunt','heal','rage','frenzy','clone','cloud']);
const builds = {
  bulwark: ['girdle+mail','cloak+mail','cloak+girdle','girdle+girdle','mail+tear'],
  juggernaut: ['mail+tear','girdle+mail','cloak+mail','girdle+girdle','cloak+girdle'],
  brawler: ['girdle+sword','bow+bow','sword+sword','cloak+sword','glove+sword'],
  assassin: ['glove+sword','bow+glove','girdle+sword','sword+sword','bow+bow'],
  devourer: ['cloak+rod','girdle+sword','girdle+mail','bow+bow','cloak+girdle'],
  hunter: ['bow+bow','bow+sword','glove+sword','sword+sword','bow+glove'],
  sorcerer: ['rod+tear','rod+rod','glove+rod','bow+rod','cloak+rod'],
  hexer: ['bow+tear','rod+rod','rod+tear','cloak+rod','bow+rod'],
  trapper: ['rod+tear','bow+tear','girdle+mail','cloak+rod','bow+rod'],
  mystic: ['bow+tear','tear+tear','girdle+tear','bow+bow','cloak+girdle']
};
// Cloud damage bypasses the power multiplier. Supports benefit from
// starting mana and attack speed, not a staff's damage bonus.
export function suggestedItems(u, tray=[]) {
  const type=u.d.ab.type;
  const profile=type==='cloud' ? ['bow+tear','tear+tear','bow+bow','cloak+tear','girdle+tear'] :
    type==='shield'||type==='heal'||type==='haste' ? builds.mystic :
    type==='taunt' ? builds.bulwark : type==='clone'||type==='frenzy'||type==='rage' ? builds.brawler : builds[u.d.role];
  const owned=u.items || [], single=owned.find(isComp);
  const bag=[...tray.filter(isComp),...(single?[single]:[])];
  return profile.filter(id=>!owned.includes(id)).map(id=>{
    const left=bag.slice();
    const missing=id.split('+').filter(key=>{
      const i=left.indexOf(key);
      if(i<0)return true;
      left.splice(i,1);
      return false;
    });
    return {id,missing,held:tray.includes(id)};
  }).sort((a,b)=>Number(b.held)-Number(a.held)||a.missing.length-b.missing.length).slice(0,2);
}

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
  const face=rankForm(u.cid,u.star) && u.star>1 ? painting(u.d,undefined,u.star) : nocturneOffer(u.d,1);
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
export function championPanel(u,context,tray,artUrl,quick=false) {
  const d=u.d, h=highlights(u);
  const choices=suggestedItems(u,tray).map(({id,missing,held})=>{
    const recipe=id.split('+').map(itemName).join(' + '), ready=held?'In tray':missing.length?'':'Can forge';
    const icons=itemArt(id).map(a=>'<img alt="" src="'+artUrl(a)+'">').join('');
    return `<div class="recipe"><span>${icons}</span><div><b>${itemName(id)}</b>${ready?'<em>'+ready+'</em>':''}
      ${quick?'':'<small>'+recipe+'</small><small>'+itemStats(id).replace('starting power','starting mana').replace('power damage','magic damage')+'</small>'}</div></div>`;
  }).join('');
  return `<div class="champion-panel${quick?' quick':''}">
    <div class="champion-head">${championFace(u)}
      <div class="champion-identity">
        <div class="champion-kicker">${context} <span aria-label="${u.star} star">${'★'.repeat(u.star)}</span></div>
        <h2>${escape(d.name)}</h2>
        <div class="champion-lineage">${REALMS[d.realm].name} · ${ROLES[d.role].name}${d.dragon?' · 2 places':''}</div>
      </div>
    </div>
    ${statLine(h.rows)}
    <div class="invocation"><div><b>${escape(d.ab.name)}</b><span>Mana ${fmt(Math.min(u.maxMana,u.mana))} / ${u.maxMana}</span></div>
      <p>${escape(h.special)}</p></div>
    <div class="relic-title">Suggested items</div>
    <div class="pairings">${choices}</div>
    ${quick?'':'<div class="reading-note">Opening stats · Damage per target before defence and critical hits.</div>'}
  </div>`;
}
