// The index is the position in the paintings, independent of recipe order.
import {COMP_IDS, ITEMS, isComp, itemName, itemTxt, itemStats, itemFx, giveItem, itemKey} from '../../../js/items.js';
import * as R from './rules.js';
import {byId} from '../../../js/data.js';
const paintings = [
  'bow+bow bow+cloak bow+girdle bow+glove bow+mail bow+rod bow+sword bow+tear cloak+cloak cloak+girdle cloak+glove cloak+mail',
  'cloak+rod cloak+sword cloak+tear girdle+girdle girdle+glove girdle+mail girdle+rod girdle+sword girdle+tear glove+glove glove+mail glove+rod',
  'glove+tear mail+mail mail+rod mail+sword mail+tear rod+rod rod+sword rod+tear sword+sword sword+tear tear+tear chest',
  'glove+sword girtablilu humbaba pazuzu peri ghoul jormungandr kraken apep anzu mushussu lamassu tiamat kusarikku manticore simurgh',
  'zahhak huma karkadann whitediv nasnas djinn bahamut roc ifrit marid falak garuda fafnir magic compass helm',
  'mummy ammit jackal sphinx bennu scarab sobek anansi ijapa ninki sasabonsam buffalo kholumolumo hai-uri grootslang draugr',
  'fenrir sleipnir banshee field'
];
export const atlas=new Map();
paintings.forEach((row,sheet)=>row.split(' ').forEach((name,i)=>atlas.set(name,[sheet,i])));
export function icon(id) {
  if(isComp(id))return '<span class="relic-art" data-part="'+id+'" aria-hidden="true"></span>';
  const [sheet,i]=atlas.get(id)||atlas.get('magic');
  const y=Math.floor(i/4)*100/(sheet<3?2:3); // the last sheet is a single row, always y 0
  return '<span class="relic-art" data-sheet="'+sheet+'" style="background-position:'+((i%4)*100/3)+'% '+y+'%" aria-hidden="true"></span>';
}
export const bonuses=id=>itemStats(id);
export const catalogue=Object.keys(ITEMS).sort((a,b)=>itemName(a).localeCompare(itemName(b),'en'));
const fields={
  Attack:['atk','dmg','crit','as','splash'],
  Magic:['ab','mana'],
  Defence:['arm','hp','shield','ward','dodge'],
  Sustain:['regen','leech']
};
export const categories=['All',...Object.keys(fields),'Ready'];
const norm=s=>s.toLowerCase().replace(/[’']/g,'').trim();
export function matches({part='',query='',filter='All'},ready){
  const text=norm(query);
  const ids=part?COMP_IDS.map(c=>itemKey(c,part)):catalogue;
  return ids.filter(id=>{
    const fx=itemFx(id);
    if(filter==='Ready'&&!ready(id))return false;
    if(fields[filter]&&!fields[filter].some(k=>fx[k]))return false;
    return !text||norm([itemName(id),bonuses(id),...id.split('+').map(itemName)].join(' ')).includes(text);
  });
}

// A loose component on a champion must participate in the next craft.
// Match physical copies once, including repeated ingredients like two Tears.
export function fitItem(items=[],tray=[],id){
  const direct=tray.indexOf(id),loose=items.find(isComp);
  const ingredients=id.split('+'),need=ingredients.slice();
  const inSlot=loose && ingredients.includes(loose) && direct<0;
  if(inSlot)need.splice(need.indexOf(loose),1);
  const indexes=[], missing=[];
  if(direct>=0)indexes.push(direct);
  else for(const part of need){
    const index=tray.findIndex((val,i)=>val===part&&!indexes.includes(i));
    if(index<0)missing.push(part);else indexes.push(index);
  }
  const blocked=direct<0&&loose&&!inSlot;
  const proposed=giveItem(items,inSlot?need[0]:id);
  const ready=!!proposed&&!blocked&&!missing.length;
  return {ready,missing,held:direct>=0,blocked:blocked?loose:null,full:!proposed,
    indexes:indexes.sort((a,b)=>b-a),items:proposed?.items,using:inSlot?loose:null};
}

// Revalidate for the selected champion on confirmation, then give the
// components through the game's normal equipment rules in one undo step.
export function craft(G,uid,id){
  if(!ITEMS[id])return false;
  const p=R.you(G),u=[...p.board,...p.bench].find(a=>a.uid===uid);
  if(!u)return false;
  const plan=fitItem(u.items,p.tray,id);
  if(!plan.ready)return false;
  for(const index of plan.indexes)R.giveItemTo(G,index,uid);
  return true;
}

const builds={
  bulwark:'girdle+mail cloak+mail cloak+girdle girdle+girdle mail+tear cloak+cloak mail+mail girdle+tear',
  juggernaut:'mail+tear girdle+mail cloak+mail girdle+girdle cloak+girdle rod+tear mail+rod cloak+rod',
  brawler:'girdle+sword bow+bow sword+sword cloak+sword glove+sword bow+glove bow+sword girdle+glove',
  assassin:'glove+sword bow+glove girdle+sword sword+sword bow+bow glove+rod glove+tear cloak+sword',
  devourer:'cloak+rod girdle+sword girdle+mail bow+bow cloak+girdle mail+tear cloak+mail rod+rod',
  hunter:'bow+bow bow+sword glove+sword sword+sword bow+glove cloak+sword bow+tear glove+glove',
  sorcerer:'rod+tear rod+rod glove+rod bow+rod cloak+rod tear+tear girdle+rod bow+tear',
  hexer:'bow+tear rod+rod rod+tear cloak+rod bow+rod glove+rod cloak+tear girdle+rod',
  trapper:'rod+tear bow+tear girdle+mail cloak+rod bow+rod glove+rod mail+tear rod+rod',
  mystic:'bow+tear cloak+tear cloak+mail tear+tear girdle+tear bow+bow bow+cloak cloak+girdle',
  cloud:'bow+tear bow+bow cloak+tear tear+tear girdle+tear bow+cloak mail+tear cloak+mail',
  taunt:'girdle+mail cloak+mail mail+tear cloak+girdle girdle+girdle cloak+cloak mail+mail girdle+tear'
};
// The eight items that suit a champion (its data.js entry), best first.
export function buildFor(d){
  const t=d.ab.type;
  const profile=t==='cloud'||t==='taunt'?t:['shield','heal','haste'].includes(t)?'mystic':
    ['clone','frenzy','rage'].includes(t)?'brawler':d.role;
  return builds[profile].split(' ');
}
export function recommendations(u,tray=[]){
  const ids=buildFor(u.d),items=u.items||[];
  const all=ids.map((id,i)=>({id,core:i<3,equipped:items.includes(id),...fitItem(items,tray,id)}));
  // Keep the suggested build stable. Prioritise attainable alternatives.
  const score=o=>o.equipped?0:o.held?1:o.ready?2:o.blocked?6:3+o.missing.length;
  return all.slice(0,3).concat(all.slice(3).sort((a,b)=>score(a)-score(b)).slice(0,3));
}
export function reason(u,id){
  const a=u.d.ab,fx=itemFx(id);
  const earlier=fx.mana&&u.mana<u.maxMana;
  if(a.type==='cloud'&&(fx.mana||fx.as))return earlier?
    'An earlier '+a.name+' starts the poison sooner. Magic damage does not strengthen its ticks.':
    fx.as?'Faster attacks refill mana between clouds.':'Opening mana is already full. Extra mana will not carry over.';
  if(a.type==='taunt'&&fx.shield)return 'The opening shield absorbs hits before '+a.name+' draws enemies in.';
  if(a.type==='taunt'&&(fx.arm||fx.hp)&&!fx.mana)return 'Helps '+u.d.name+' survive the extra attacks drawn by '+a.name+'.';
  if(earlier)return 'Starts closer to casting '+a.name+' by '+Math.min(u.maxMana-u.mana,fx.mana)+' mana.';
  if(fx.ab&&['shield','heal','taunt','cloud','haste','rage','clone','frenzy'].includes(a.type))return 'Direct magic damage does not increase the main effect of '+a.name+'.';
  if(fx.ab)return 'Strengthens each direct hit from '+a.name+'.';
  if(fx.splash)return 'Basic attacks also strike a neighbouring enemy.';
  if(fx.leech)return 'Turns damage dealt into healing during a long fight.';
  if(fx.regen)return 'Restores health each second while '+u.d.name+' holds position.';
  if(fx.as)return 'More attacks mean faster mana gain between casts.';
  if(fx.atk||fx.crit||fx.dmg)return 'Improves the damage of basic attacks between casts.';
  if(fx.shield)return 'An opening shield buys time to cast '+a.name+'.';
  if(fx.dodge)return 'Avoids some incoming basic attacks entirely.';
  if(fx.ward)return 'Reduces incoming spell damage after armour.';
  if(fx.hp||fx.arm)return 'Adds durability against sustained attacks.';
  return 'Opening mana is already full. Extra mana will not carry over.';
}

// Who should take this tray item (Will, Dec 22: make items clearer)? One entry for each champion with room, best first.
// kind: 'forge' makes the full item `id` now, with `other`, which the champion holds (held) or the tray does;
//       'hold' takes the part to wait for `id`, which still needs `other`; 'give' hands over a finished item.
// fit: 2 for a core item of that champion's build, 1 for any other in it, 0 for the rest.
export function usesFor(p,index){
  const item=p.tray[index];
  if(!item)return [];
  const spare=p.tray.filter((it,i)=>i!==index&&isComp(it)),out=[];
  for(const u of [...p.board,...p.bench]){
    const items=u.items||[],loose=items.find(isComp),d=byId[u.cid],build=buildFor(d);
    if(!giveItem(items,item))continue;
    const rank=id=>{const i=build.indexOf(id);return i<0?10:i;};
    const best=ids=>[...ids].sort((a,b)=>rank(a)-rank(b))[0];
    let use;
    if(!isComp(item))use={kind:'give',id:item};
    else if(loose)use={kind:'forge',id:itemKey(loose,item),other:loose,held:true};
    else {
      const made=spare.length&&best(spare.map(c=>itemKey(c,item)));
      // Two spare parts that suit nobody are better kept apart than forged for the sake of it.
      if(made&&rank(made)<10)use={kind:'forge',id:made};
      else use={kind:'hold',id:best(COMP_IDS.map(c=>itemKey(c,item)))};
      const pair=use.id.split('+');pair.splice(pair.indexOf(item),1);use.other=pair[0];
    }
    const r=rank(use.id),field=p.board.includes(u);
    out.push({u,...use,field,fit:r<3?2:r<8?1:0,
      score:r+(use.kind==='hold'?3:0)+(field?0:6)-(u.star-1)*2-d.cost*.3});
  }
  return out.sort((a,b)=>a.score-b.score);
}
// The best item someone on the board could forge right now, if it suits them.
export function bestForge(p){
  return p.tray.flatMap((it,index)=>usesFor(p,index).map(o=>({...o,index})))
    .filter(o=>o.kind==='forge'&&o.field&&o.fit).sort((a,b)=>a.score-b.score)[0]||null;
}
// Do what a usesFor entry says, through the game's own rules.
export function applyUse(G,index,use){
  if(use.kind==='forge'&&!use.held)return craft(G,use.u.uid,use.id);
  return !!R.giveItemTo(G,index,use.u.uid);
}
// What an item does, in the words the rest of the match uses: mana and spells, not power.
export const effect=id=>itemTxt(id).replace(/power damage/,'magic damage').replace(/(\d+ (?:starting )?)power/,'$1mana')
  .replace(/Powers/g,'Spells').replace(/powers/g,'spells');
