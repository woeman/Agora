import {tiamatRelease} from './tiamat-sea.js';
import {falakRelease} from './falak-void.js';
import {fireRuby} from './ruby-lance.js';
import {evade} from './sky-hunt.js';
import {sidestep,stagger,heavy,impact as weigh, fell} from './footwork.js';
import {flinch, critFlash} from './readability.js';
import {airPoint,airStrike,winged,airborne,meetGround} from './winged-flight.js';
import {biteTime,serpentStrike} from './damavand.js';
import {contact,lamassuStrike} from './lamassu.js';
import {healingFeather} from './healing-feather.js';
import {cueOssuary} from './ossuary.js';
import {runningBull,cueBull} from './last-door.js';
import {wingImpact} from './bright-wings.js';
// Translate immutable fight events into cues on Board's playback clock. No
// effect infers damage from distance, performs a roll, or moves a game unit.
import {Vector3} from 'three';
import {byId} from './data.js';
import {begins,lands,falls,give,signatureOf} from './signatures.js';
import {cueGate} from './sun-gate.js';

// Colour, path of the cast, residue, and seconds to the first contact.
// Basic attacks use the four authored strikes, with exceptions for older rigs.
export const spells={
  ammit:      [0xff8a5c,null,null,.52],
  anansi:     [0xffc95e,null,null,.55],
  anzu:       [0xffc86b,'quill','blessing',.60],
  apep:       [0xffac57,'fire','abyss',.60],
  bahamut:    [0x7dcce8,null,'fissure',.55],
  banshee:    [0xc4dcf4,'wind',null,.56],
  bennu:      [0xffb27a,'quill',null,.60],
  buffalo:    [0xe8c48a,null,null,.62],
  djinn:      [0x82c6ff,'bolt',null,.48],
  draugr:     [0x8fd3b8,null,'abyss',.50],
  fafnir:     [0xff762d,'fire',null,.58],
  falak:      [0xa897fa,null,'abyss',.60],
  fenrir:     [0xb4c8ee,null,'fissure',.50],
  garuda:     [0xff9761,'blink','blessing',.60],
  ghoul:      [0xffb153,'blink',null,14/30],
  girtablilu: [0xffaf44,null,'gate',.60],
  grootslang: [0xbfe0ff,null,null,.60],
  'hai-uri':  [0xd8d2c0,null,null,.52],
  huma:       [0xc084ff,null,'blessing',.60],
  humbaba:    [0xb4de91,null,'seven',.50],
  ifrit:      [0xff682e,'fire','fissure',.54],
  ijapa:      [0xffa552,null,null,.52],
  jackal:     [0xffd27a,null,null,.58],
  jormungandr:[0x83d9cf,'tide','abyss',.60],
  karkadann:  [0xf4c278,null,'fissure',.55],
  kholumolumo:[0xd9b48c,null,null,.58],
  kraken:     [0x83dbed,'grasp','tidepool',.33],
  kusarikku:  [0xff9462,null,'fissure',.40],
  lamassu:    [0xffcd70,null,'gate',.54],
  manticore:  [0xed745b,'quill',null,.47],
  marid:      [0x87d8fa,'tide','tidepool',.54],
  mummy:      [0x6fb4ff,null,null,.50],
  mushussu:   [0xd6d678,'wind',null,13/30],
  nasnas:     [0xcbadfa,null,'abyss',.60],
  ninki:      [0xb6d95c,null,null,.62],
  pazuzu:     [0xbb956e,'wind','tempest',.60],
  peri:       [0xbac9df,'blink',null,wingImpact],
  roc:        [0xff9135,null,null,.91],
  sasabonsam: [0xe0644a,'blink',null,.60],
  scarab:     [0xffd45c,null,null,.66],
  simurgh:    [0x87e6cf,'quill','blessing',.60],
  sleipnir:   [0x9fcfff,null,'blessing',.60],
  sobek:      [0x6fd0b0,null,null,.55],
  sphinx:     [0xffcf74,'quill',null,.60],
  tiamat:     [0x71caff,'tide','tidepool',.60],
  whitediv:   [0xb456ff,null,'abyss',.53],
  zahhak:     [0x9fe9a9,'wind',null,.58]
};
const strikes={
  humbaba:[13,15],kusarikku:[13,15],mushussu:[6,8],manticore:[6,8],
  lamassu:[6,8],ghoul:[6,8],peri:[7,9],marid:[7,9],djinn:[7,9]
};
const basic=['attack','attack2','attack3','attack4'];
const sea=0x8eddfb, amber=0xffb660, mint=0x94e2be, ivory=0xffe6a3;
const outcome=e=>e.t==='dmg'||e.t==='block';
const start=e=>['atk','cast','stomp','grab','sky','zap','end'].includes(e.t);
const impact=(d,t)=>d&&d.g.visible&&!d.dead&&t.figs.get(d.key)===d;
const body=f=>airPoint(f,undefined,.52);
const colour=f=>spells[f?.cid]?.[0]||amber;
function direction(source,target){
  return source?(target.air?airPoint(target,undefined,0):target.g.position.clone()).sub(source.g.position).setY(0).normalize():new Vector3();
}

// Fafnir's four clips already include the forward stride. Match the impact
// to the authored key, without sliding the whole figure off its base.
export function fafnirStrike(actor,clip,play){
  const contact=actor.acts[clip].getClip().duration*.523;
  actor.faceT=contact+.08;
  play(actor,clip);
  return contact;
}

export function playNocturne(B,list,choose,play){
  const fx=B.battleLight;
  const at=(time,f,fn)=>B.schedule(()=>{
    if(B.arena?.nocturne&&B.battleLight===fx&&B.figs.get(f.key)===f)fn();
  },time*1000);
  function passage(a,b,path,arrive,col,r){
    if(!fx||!path||!b||b===a)return;
    const reach=path==='grasp',beam=path==='bolt';
    const span=Math.min(arrive,a.seaFx && path==='tide' ? .212 : reach?.36:beam?.12:path==='quill'?.214:.39);
    at(arrive-span,a,()=>{
      if(impact(b,B))fx.add('passage',path,body(a),span*(reach?2:beam?1.56:1.24),col,r,a,b);
    });
  }
  function aftermath(source,f,e,info){
    if(!f||f.dead)return;
    B.onContact?.(e,info.crit,source,info);
    const p=body(f),canMove=!B.still;
    const put=(kind,time,col,r)=>fx?.add('impact',kind,p,time,col,r);
    switch(e.t){
      case 'dmg': {
        const poison=e.how==='poison',spell=e.how==='ab',crit=info.crit;
        if(canMove&&!poison){
          const d=direction(source,f);
          f.recoil=d;
          f.knock=f.knockT=crit?.34:.27;
          f.recoilStrength=(crit?.146:spell?.092:.065)*give(f);
          if(heavy(f,e.n,crit)){stagger(f);weigh(B,f);}else if(!poison)flinch(f);
          if(crit)critFlash(B,f);
          play(f,f.acts?.hit2&&((f.reacts=(f.reacts||0)+1)%2===0)?'hit2':'hit');
          const heading=Math.atan2(d.z,d.x);
          // Begin at the near surface rather than the occluded centre.
          fx?.anchor(f,p);
          p.addScaledVector(d,-Math.min(.32,.225*f.size));
          const col=crit?ivory:e.how==='light'?sea:spell||info.ranged?colour(source):amber;
          // The silver reflection on the target already marks Bright Wings.
          const signed=lands(B,source,f,p,{spell,crit,power:e.n/(f.unit?.maxhp||800),heading});
          if((!signed||crit) && !(spell && source?.cid==='peri' && source.combat))fx?.add('impact',crit?'critical':spell?'spell':'hit',p,crit?.65:.53,col,
            crit?1.16:spell?.98:Math.min(.9,.59+e.n/820),null,null,heading);
        }
        if(poison)put('poison',.51,mint,.43);
        // A critical is one large gold number, never a word plus a number.
        B.num(f,'−'+e.n,crit?'crit':spell?'ab':poison?'po':e.how==='light'?'li':'');
        break;
      }
      case 'die':
        weigh(B,f,true,!signatureOf(f)?.death);
        if(canMove)play(f,f.acts?.death?'death':'hit');
        else {f.g.visible=false;f.fade=0}
        f.dead=true;f.deadT=f.bite=f.lunge=0;f.rankAura?.dispose();f.rankAura=null;fell(B,f);
        if(!falls(B,f))put('fall',1.16,amber,Math.min(1.17,f.size));break;
      case 'miss':case 'dodge': B.num(f,e.t,'mi');break;
      case 'feast': B.num(f,'Man-eater ×'+e.n,'cast');break;
      case 'rise': put('rise',1,ivory,1);B.num(f,e.weigh?'Weighed and returned':'Rises','cast');break;
      case 'block': put('block',.46,sea,.85);B.num(f,'Blocked','mi');break;
      case 'shield': put('ward',.74,ivory,.86);break;
      case 'heal': put('heal',.58,mint,.75);B.num(f,'+'+e.n,'he');break;
      case 'spawn': B.pendingSpawn=true;if(!f.nasLink)put('rise',.72,colour(f),.81);break;
    }
  }
  function grab(f,lag){
    if(!f)return;
    if(!B.still){f.hold=lag;f.pulled=lag+.56}
    at(lag,f,()=>{if(!f.dead)B.num(f,'Dragged in','cast')});
  }
  function action(e,tail){
    const cast=e.t==='cast',a=B.byUid(cast?e.u:e.a);
    if(!a)return null;
    const victims=tail.filter(x=>outcome(x)&&(x.t==='block'||x.how==='ab'));
    const primary=cast?e.target??tail.find(x=>x.t==='cloud'||x.t==='pulled')?.u??victims[0]?.u:e.b;
    const v=B.byUid(primary);
    const [col,path,field,castTime]=spells[a.cid]||[amber,'quill',null,.48];
    const clip=e.ruby?'idle':cast?(a.cid==='fafnir'&&!a.combat&&a.acts?.breath?'breath':a.acts?.cast?'cast':'attack'):choose(a);
    const index=Math.max(0,basic.indexOf(clip));
    const strike=a.seaFx ? tiamatRelease : a.voidFx ? falakRelease : null;
    const release=strike && !cast && a.acts?.[clip] ? strike(a.acts[clip].getClip()) : (strikes[a.cid]?.[index%2]??[9,12,11,14][index])/30;
    let lag=cast?castTime:release+(e.ranged?.212:0);
    const missed=tail[0]?.t==='miss'||tail[0]?.t==='dodge';
    if(cast)B.num(a,e.name||byId[a.cid]?.ab.name,'cast');
    a.lastAct=B.clock.elapsedTime;
    if(B.still||!fx)return {a,v,lag:0,cast,ranged:e.ranged};
    if(cast && a.cid==='simurgh'){
      play(a,clip);
      const targets=healingFeather(B,a,tail);
      return {a,v,cast,targets,lag:0};
    }
    if(e.ruby && v)return {a,v,lag:fireRuby(B,a,v,missed),cast,ranged:true};
    if(!cast && v && B.battle && (winged(a)||e.clash)){
      play(a,clip);
      const hit=!missed && tail.some(x=>x.u===e.b && outcome(x));
      lag=airStrike(B,a,v,clip,hit,e);
      return {a,v,lag,cast,ranged:e.ranged};
    }
    if(!cast && !e.ranged && B.battle && airborne(v))meetGround(v);
    if(cast && v && a.cid==='roc' && B.battle)
      lag=airStrike(B,a,v,clip,true,{special:true});
    if(cast && a.nasLink?.source===a && a.nasLink.age===0){
      play(a,clip);
      return {a,v,lag:0,cast};
    }
    const area=a.seaFx || a.voidFx;
    if(cast && area && area.start(v ? [v] : [],lag)){
      play(a,clip);
      a.faceT=lag;
      return {a,v,lag,cast};
    }
    if(cast && a.eclipse){
      const rivals=[...new Set(victims.map(hit=>B.byUid(hit.u)).filter(Boolean))];
      if(a.eclipse.start(rivals,lag)){
        play(a,clip);
        a.faceT=lag;
        return {a,v,lag,cast};
      }
    }
    if(cast && a.tide){
      const row=[...new Set(victims.map(hit=>B.byUid(hit.u)).filter(Boolean))];
      if(a.tide.start(row,lag)){
        play(a,clip);
        a.faceT=lag;
        return {a,v,lag,cast};
      }
    }
    if(a.cid==='fafnir' && a.combat){
      if(!cast)return {a,v,lag:fafnirStrike(a,clip,play),cast,ranged:e.ranged};
      a.faceT=.4;
      play(a,'cast');
      return {a,v,lag:0,cast};
    }
    if(a.performance?.damavand){
      if(!cast)return {a,v,lag:serpentStrike(a,v,clip,play),cast,ranged:e.ranged};
      play(a,clip);
      const targets=new Map();
      for(const event of victims){
        const to=B.byUid(event.u);
        if(to && !targets.has(to))targets.set(to,biteTime(targets.size));
      }
      return {a,v,lag:biteTime(0),cast,targets};
    }
    if(a.cid==='lamassu' && a.combat){
      if(cast)play(a,clip);
      lag=cast?contact.cast:lamassuStrike(a,v,clip,play);
      if(B.battle)meetGround(a,lag);
      return {a,v,lag,cast,ranged:e.ranged};
    }
    if(a.performance?.ossuary){
      const targets=cast?[...new Set(victims.map(x=>B.byUid(x.u)).filter(Boolean))]:[v];
      lag=cueOssuary(a,targets,clip,play);
      return {a,v,lag,cast,ranged:e.ranged};
    }
    if(runningBull(a))lag=cueBull(a,v,clip,play);
    else if(a.gateTips&&a.acts?.[clip]){
      const victim=v||B.byUid(a.unit?.target?.uid);
      lag=cueGate(B,a,victim,clip,play,!missed);
      if(victim && victim.g.position.distanceTo(a.g.position)<=1.94)meetGround(victim,lag);
    }
    else{
      play(a,clip);
      if(a.jewel)a.jewel.up=.67;
      if(a.froth)a.froth.up=.46;
      if(v&&!cast&&!a.eclipse&&!a.voidFx&&!a.seaFx){
        a.lungeDir=direction(a,v);
        a.lunge=a.lungeT=release/.4;
        const dist=a.g.position.distanceTo(v.g.position);
        const reach=({humbaba:.78,lamassu:.72,mushussu:.88,manticore:.86,ghoul:.62,kusarikku:.68}[a.cid]??.54)*a.size;
        a.lungeK=e.ranged?-.082:Math.min(.91,Math.max(.062,dist-reach-.113*v.size));
      }
    }
    a.faceT=lag+.08;
    if(!cast){
      if(e.ranged&&!missed&&tail.some(x=>x.u===e.b&&outcome(x)))
        passage(a,v,path||'quill',lag,col,.68);
      return {a,v,lag,cast,ranged:e.ranged};
    }
    // The sculpted cast follows the skeleton. Keep only one visual owner,
    // retaining the target and the original contact time for the combat log.
    if(a.combat){
      a.combat.aim(v);
      return {a,v,lag:a.combat.timing?.impact ?? lag,cast};
    }
    fx.add('field','charge',body(a),lag+.046,col,.94,a);
    const self=['gate','seven','blessing'].includes(field)||['apep','bahamut','whitediv','nasnas'].includes(a.cid);
    const focus=self?a:v||a;
    if(field)at(Math.max(0,lag-(field==='gate'?.34:.09)),focus,()=>{
      const r=field==='gate'?1.17:field==='blessing'?.94:field==='seven'?1.42:field==='tempest'?1.33:1.45;
      fx.add('field',field,body(focus),field==='tempest'?1.64:field==='gate'?1.25:.93,col,r);
    });
    const targets=new Map();
    const sequence=tail.filter(x=>x.t==='bolt');
    // Chain lightning travels from the previous victim. For area spells
    // a single wave carries the cast, while each victim gets a local hit.
    const shots=sequence.length?sequence:
      tail.filter(x=>x.t==='cloud'||victims.includes(x));
    for(const [j,x] of shots.entries()){
      const to=B.byUid(x.t==='bolt'?x.b:x.u);
      const from=x.t==='bolt'?B.byUid(x.a):a;
      if(!to||!from)continue;
      const time=lag+Math.min(4,j)*(sequence.length?.126:a.cid==='zahhak'?.107:a.cid==='manticore'?.058:0);
      targets.set(to,time);
      const fan=['manticore','zahhak','fafnir'].includes(a.cid);
      if(sequence.length||j===0||(fan&&j<4))passage(from,to,path,time,col,1);
    }
    if(a.cid==='huma')for(const ally of B.figs.values()){
      if(ally.side===a.side&&impact(ally,B))at(lag,ally,()=>fx.add('impact','heal',body(ally),.71,col,.82));
    }
    return {a,v,lag,cast,targets};
  }

  // Match only the outcomes belonging to the current action window. A crit
  // belongs to the following damage event, never to a later attack on that unit.
  let current=null,last=null,crit=null;
  for(let i=0;i<list.length;i++){
    const e=list[i],f=B.byUid(e.u);
    if(start(e)){current=null;crit=null;last=null}
    if(e.t==='cast'||e.t==='atk'){
      let end=i+1;
      while(end<list.length&&!start(list[end]))end++;
      current=action(e,list.slice(i+1,end));
      // the creature's own way of moving, laid over its clip; it never changes when the blow lands
      if(current && !(e.ruby)){
        const contact=current.lag||(e.t==='cast'?spells[current.a.cid]?.[3]:0),cast=e.t==='cast';
        begins(B,current.a,{contact,cast,target:current.v,ranged:e.ranged});
        if(cast)B.onCast?.(current.a,contact);
      }
      continue;
    }
    // Stomp damage is emitted at the footfall, already on the simulation clock.
    if(e.t==='stomp'){
      current={a:f,lag:0,cast:true};
      continue;
    }
    if(e.t==='grab'){
      const a=B.byUid(e.a),v=B.byUid(e.b);
      if(a&&v){
        if(!B.still && a.combat){
          a.combat.aim(v);play(a,'cast');
        }else{
          if(!B.still)play(a,'attack');
          passage(a,v,'grasp',.27,sea,1);
        }
        grab(v,.27);
      }
      continue;
    }
    if(!f)continue;
    if(e.t==='pulled'){grab(f,current?.lag||.32);continue}
    if(e.t==='sky'||e.t==='zap'){
      if(fx){
        const start=body(f).setY(5.8);
        fx.add('passage','bolt',start,.24,sea,1,null,f);
      }
      continue;
    }
    if(e.t==='crit'){crit=f;continue}
    if(e.t==='scream'&&!B.still)f.scream=.7;
    if(!['dmg','block','miss','dodge','die','rise','shield','heal','spawn','feast'].includes(e.t))continue;
    const follow=(e.t==='die'||e.t==='rise')&&last?.f===f;
    const linked=current&&e.how!=='poison'&&e.how!=='light'&&(
      (current.cast&&(e.how==='ab'||!e.how))||(!current.cast&&
        (e.how==='splash'||f===current.v||e.t==='miss'||(e.t==='heal'&&current.a===f))));
    const src=linked?current.a:null;
    // The central leaf of Palace Gate already covers its caster.
    if(e.t==='shield'&&f===src&&(spells[src.cid]?.[2]==='gate'||signatureOf(src)?.cast?.wards))continue; // so does a signature that is a ward
    const lag=follow?last.lag:linked?current.targets?.get(f)??current.lag:0;
    const info={crit:crit===f&&e.t==='dmg',ranged:current?.ranged};
    if(outcome(e)){last={f,lag};crit=null}
    if(e.t==='dodge' && !B.still){evade(f,lag||.19);sidestep(f,lag||.19);B.onMove?.('dodge',f,lag||.19);}
    const show=e.t==='die' && B.finishers?.plan(f); // a three-star's killing blow: finishers.js
    at(lag,f,()=>{
      const fall=()=>aftermath(src,f,e,info);
      if(show && B.finishers.begin(show,fall,play))return;
      if(e.t==='die' && B.finishers?.holds(fall))return;
      fall();
    });
  }
}
