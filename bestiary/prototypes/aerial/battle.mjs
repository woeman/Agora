// Nightfall VI. The match advances only from the current state, commands
// and the seeded stream. Rendering can consume one tick or an entire replay.
import {createBattle,MAX_T} from '../../js/sim.js';
import {STAR} from '../../js/data.js';
import {champions} from './trials.mjs';
import {makeCombatant,AirState as A} from './aerial-kernel.mjs';
import {separateFlight} from './airspace.mjs';
import {advanceFlight} from './battle-flight.mjs';
import {advanceHunt} from './battle-hunt.mjs';

export const tick=40;
export const defaultOrder=['Pazuzu','Fafnir','Mushussu','Ifrit','Simurgh','Anzu',
  'Manticore','Algol','Garuda','Roc','Peri','Huma'];
const slots=[[1,4],[3,4],[5,4],[1,6],[3,7],[5,6]];
const sizes={Fafnir:.97,Manticore:.78,Mushussu:.58,Algol:.59,Garuda:.58,Peri:.44};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const yawDelta=v=>Math.atan2(Math.sin(v),Math.cos(v));
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const dt=tick/1000;
const radius=7.15;
const caught=u=>u.state===A.GRAPPLED;
const d3=(u,v)=>Math.hypot(dist(u,v),u.height-v.height);
const variables=('x z height yaw pitch bank crouch arc run speed look stride stalk bound surge pounce leap claw '+
  'stream fold effort beat flare breakaway scurry flail crumple hold cautious wind flip swipe paw turnHead watch watchPitch avoid').split(' ');
const poseBase=Object.fromEntries(variables.map(k=>[k,0]));
function snapshot(u){
  const {name,side,role,cid,star,hp,maxhp,mana,maxMana,shield,alive,clip,start,duration,
    state,stun,target,grab,leadSide,deathAt,dealt,kills,healed,casts,bodyRadius}=u;
  const out={name,side,role,cid,star,hp,maxhp,mana,maxMana,shield,alive,clip,start,duration,
    state,stun,target,grab,leadSide,deathAt,dealt,kills,healed,casts,bodyRadius};
  for(const k of variables)out[k]=u[k];
  return out;
}

export function createMelee({seed=188,order=defaultOrder,equal=false}={}){
  if(order.length!==12||new Set(order).size!==12||order.some(n=>!Object.hasOwn(champions,n)))
    throw Error('A match needs all twelve champions, once each.');
  if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid battle seed.');
  const specs=order.map((name,i)=>{
    const [cid,star]=champions[name], [c,r]=slots[i%6];
    return {cid,star:equal&&cid==='fafnir'?2:star,c,r:i<6?r:7-r};
  });
  const base=createBattle(specs.slice(0,6),specs.slice(6),seed);
  const random=base.R;
  const units=base.units.map((stats,i)=>{
    const name=order[i],sign=i<6?1:-1;
    const {uid,...data}=stats; // Do not depend on the game-wide ID counter.
    const x=(stats.c-3)*1.94,z=sign*[1.99,1.48,1.99,4.34,5.57,4.34][i%6];
    return {...data,...makeCombatant(name),...poseBase,x,z,yaw:i<6?Math.PI:0,
      slot:i,cd:stats.cd+random()*.28,radius:sizes[name]??.53,
      clip:'idle',start:0,duration:0,lockedUntil:0,grab:null,brace:0,deathAt:null,
      dealt:0,kills:0,healed:0,casts:0,hasteTo:0,haste:0,queue:null,focusUntil:0};
  });
  const byName=Object.fromEntries(units.map(u=>[u.name,u]));
  const events=[],pending=[];
  let now=0,over=false,winner=null;
  const foes=u=>units.filter(v=>v.alive&&u.side!==v.side);
  const busy=u=>!u.alive||u.stun>0||u.lockedUntil>now;
  function emit(kind,u,v=u,extras={}){
    const e={kind,at:now,from:u.name,to:v.name,x:v.x,y:v.height,z:v.z,
      damage:0,travel:0,...extras};
    events.push(e);
    return e;
  }
  function setClip(u,clip,duration){
    u.clip=clip;u.start=now;u.duration=duration;
  }
  function face(u,v,rate=9){
    const diff=yawDelta(Math.atan2(v.x-u.x,v.z-u.z)-u.yaw);
    u.yaw+=clamp(diff,-rate*dt,rate*dt);
  }
  function move(u,x,z,speed){
    const len=Math.hypot(x-u.x,z-u.z);
    if(len<1e-6)return;
    const k=Math.min(1,speed*dt/len);
    u.x+=(x-u.x)*k;u.z+=(z-u.z)*k;
  }
  function choose(u,list){
    let best=null,score=Infinity;
    for(const v of list){
      if(!v.alive||v.side===u.side||caught(v))continue;
      const crowd=units.filter(p=>p!==u&&p.alive&&p.side===u.side&&p.target===v.name).length;
      const priority=(v.name===u.target?-.72:0)+crowd*.43+(v.hp/v.maxhp)*.84+
        (v.state===A.STAGGERED?-2.2:0);
      const weight=d3(u,v)+priority;
      if(weight<score){score=weight;best=v}
    }
    return best;
  }
  function heal(u,v,n){
    if(!v.alive)return;
    const gain=Math.min(v.maxhp-v.hp,Math.round(n*(base.side[u.side].healMul||1)));
    if(gain>0){
      v.hp+=gain;u.healed+=gain;
      emit('heal',u,v,{heal:gain});
    }
  }
  function mana(u,n){u.mana=Math.min(u.maxMana,u.mana+n*u.manaMul)}
  function stun(u,v,seconds){
    if(!v.alive||!seconds||caught(v))return;
    v.stun=Math.max(v.stun,seconds*u.stunMul);
    v.queue=null;
  }
  function damage(u,v,raw,kind,type='atk',extras={}){
    if(!v.alive||v.side===u.side||caught(v))return 0;
    if(type==='atk'&&kind!=='slam'&&v.dodge>0&&random()<v.dodge){
      emit('dodge',u,v);return 0;
    }
    let amount=raw*u.dmgMul;
    if(type==='ab')amount*=u.abMul*v.abTaken;
    if(type!=='poison')amount*=100/(100+Math.max(0,v.arm));
    if(type!=='poison'&&u.crit&&random()<u.crit)amount*=2;
    amount=Math.max(1,Math.round(amount));
    const shield=Math.min(amount,v.shield);
    v.shield-=shield;
    const loss=Math.min(v.hp,amount-shield);
    v.hp-=loss;u.dealt+=loss;
    emit(kind,u,v,{...extras,damage:loss,absorbed:shield,sourceHeight:u.height});
    if(type!=='poison'&&loss>0)mana(v,4);
    if(v.hp===0){
      if(v.revive&&!v.revived){
        v.revived=true;v.poison=[];v.hp=Math.round(v.maxhp*v.revive);
        emit('rise',v,v,{heal:v.hp});
      }else{
        edge(v);
        // Release the victim in the same frame, even if the lethal hit
        // came after flight already ran. The next flight tick lands it.
        const held=byName[v.grab];
        if(held&&caught(held)){
          held.state=A.LANDING;held.hold=0;held.grappledBy=null;
        }
        v.alive=false;v.deathAt=now;v.target=null;v.grab=null;v.queue=null;
        v.fall=v.height;
        v.wind=v.flip=v.swipe=v.turnHead=0;
        v.hold=v.stalk=v.arc=v.pounce=v.brace=v.run=v.bound=v.surge=0;u.kills++;
        setClip(v,'hit',810);emit('death',u,v);
      }
    }else if(loss>0&&type!=='poison'&&!v.queue&&v.state===A.GROUNDED&&v.clip!=='attack'&&!v.grab){
      setClip(v,'hit',310);
    }
    if(loss&&u.alive){
      const drain=u.leech+(type==='atk'?u.steal:0);
      if(drain)heal(u,u,loss*drain);
      if(u.venom&&type==='atk'&&v.alive)v.poison.push({u,dps:u.venom,left:3,next:now+1000});
    }
    return loss;
  }
  function edge(u){
    const d=Math.hypot(u.x,u.z);
    if(d>radius){u.x*=radius/d;u.z*=radius/d}
  }
  function cast(u,v){
    const a=u.d.ab,p=a.p*STAR.ab[u.star];
    const en=foes(u).filter(q=>!caught(q)),allies=units.filter(q=>q.alive&&q.side===u.side);
    const victims=(c,r)=>en.filter(q=>d3(c,q)<=r);
    const hit=q=>damage(u,q,p,'power','ab',{ability:a.name});
    u.mana=0;u.casts++;emit('cast',u,v,{ability:a.name});
    switch(a.type){
      case 'heal':
        for(const q of allies.sort((b,c)=>b.hp/b.maxhp-c.hp/c.maxhp).slice(0,a.n))heal(u,q,p);
        break;
      case 'haste':
        for(const q of allies){q.hasteTo=now+a.dur*1000;q.haste=a.p}
        break;
      case 'devour':
        hit(v);
        if(v.alive&&v.hp/v.maxhp<a.exec){damage(u,v,v.hp*4,'power','ab');heal(u,u,.15*u.maxhp)}
        break;
      case 'multi':
        for(const q of en.sort((a,b)=>d3(u,a)-d3(u,b)).slice(0,a.n))projectile(u,q,'power',p,9.5,0,'ab');
        break;
      case 'cleave':case 'cloud':
        for(const q of victims(v,1.84)){
          if(a.type==='cleave')hit(q);
          if(q.alive)q.poison.push({u,dps:a.type==='cloud'?p:a.poison*STAR.ab[u.star],left:a.dur||3,next:now+1000});
        }
        break;
      case 'breath':
        u.stomp={born:now,n:0,hit:new Set(),p};
        u.lockedUntil=now+a.dur*1000;setClip(u,'cast',a.dur*1000);break;
      case 'silence':
        hit(v);v.mana=0;stun(u,v,a.stun);break;
      case 'blink':case 'leap':{
        const ground=en.filter(q=>q.height<.53);
        const q=(a.type==='leap'?ground.sort((b,c)=>dist(u,c)-dist(u,b))[0]:v)??v;
        const sign=q.side==='A'?1:-1;
        const places=Array.from({length:10},(_,i)=>{
          const angle=i*Math.PI/5;
          return {x:q.x+1.4*Math.sin(angle),z:q.z+sign*1.4*Math.cos(angle)};
        });
        const landing=places.find(t=>Math.hypot(t.x,t.z)<radius&&units.every(k=>k===u||!k.alive||k.height>.6||dist(k,t)>.96));
        if(landing){
          emit('blink',u,q);u.x=landing.x;u.z=landing.z;
          u.yaw=Math.atan2(q.x-u.x,q.z-u.z);u.target=q.name;
        }
        if(q.height<.61&&dist(u,q)<=2.1){hit(q);stun(u,q,a.stun)}
        else if(u.cid==='peri'&&q===v)projectile(u,v,'power',p,5.2,260,'ab');
        break;
      }
    }
  }
  function stomp(u){
    const h=u.stomp,a=u.d.ab;
    if(!h)return;
    const age=now-h.born;
    if(h.n<3&&age>=[400,1200,2000][h.n]){
      const share=[.25,.25,.50][h.n++];
      emit('stomp',u);
      let total=0;
      for(const q of foes(u)){
        if(q.height>.59||dist(u,q)>3.30||caught(q))continue;
        total+=damage(u,q,h.p*share,'power','ab');
        if(q.alive&&dist(u,q)<2.12&&!h.hit.has(q.name)){
          h.hit.add(q.name);stun(u,q,a.stun);
          const len=dist(u,q)||1;
          q.pushX=(q.x-u.x)/len;q.pushZ=(q.z-u.z)/len;
        }
      }
      heal(u,u,total*a.heal);
    }
    if(age>=a.dur*1000)u.stomp=null;
  }
  function projectile(u,v,kind,raw,range,travel,type='atk'){
    const ms=travel||Math.max(160,Math.min(510,Math.round(d3(u,v)*78)));
    const due=now+Math.ceil(ms/tick)*tick;
    pending.push({u,v,due,kind,raw,range,type,x:u.x,height:u.height,z:u.z});
    emit('shot',u,v,{travel:due-now,projectile:kind});
  }
  function strike(u,v,kind,{range=1.85,vertical=.60,ranged=false,travel=0,power=1,force=false}={}){
    if(!u.alive||!v?.alive||caught(u)||caught(v)||u.side===v.side||u.stun>0||(!force&&u.cd>0))return false;
    if((ranged?d3(u,v):dist(u,v))>range||(!ranged&&Math.abs(u.height-v.height)>vertical))return false;
    const ready=u.mana>=u.maxMana&&kind!=='slam'&&kind!=='clash';
    u.cd=1/(u.as*u.asMul*(now<u.hasteTo?1+u.haste:1));
    if(ready){cast(u,v);return true}
    mana(u,10);
    const raw=u.atk*u.atkMul*power;
    if(ranged)projectile(u,v,kind,raw,range,travel);
    else damage(u,v,raw,kind,'atk',{ranged:false,gap:dist(u,v),limit:range,vertical});
    return true;
  }
  function ground(u){
    if(u.queue){
      const {v,at,range,ranged,kind}=u.queue;
      if(!v.alive){u.queue=null;u.target=null;return}
      face(u,v);
      if(now>=at){
        u.queue=null;
        if(!strike(u,v,kind,{range,ranged})){emit('miss',u,v);u.cd=.16}
      }
      return;
    }
    const ranged=u.range>1, range=ranged?u.range*1.83:u.radius+1.16;
    const eligible=foes(u).filter(v=>!caught(v)&&(ranged||v.height<=.6));
    let v=choose(u,eligible);
    if(!v){
      // Guard the reachable edge of a flier's pass. Wait for a landing
      // or an interception before starting a melee wind-up.
      v=choose(u,foes(u));
      if(!v){u.target=null;return}
      u.target=v.name;face(u,v);
      if(dist(u,v)>2)move(u,v.x,v.z,2.12);
      return;
    }
    u.target=v.name;face(u,v);
    const gap=ranged?d3(u,v):dist(u,v);
    if(gap>range*.90&&gap>1.2)move(u,v.x,v.z,u.cid==='fafnir'?1.94:2.56);
    if(gap<=range&&u.cd<=0){
      const wind=u.cid==='fafnir'?400:ranged?240:280;
      const kind=u.cid==='ifrit'?'ember':ranged?'bolt':'strike';
      u.queue={v,range,ranged,kind,at:now+wind};
      setClip(u,u.mana>=u.maxMana?'attack2':'attack',wind*2.1);
    }
  }
  function separate(flightPairs){
    const live=units.filter(u=>u.alive);
    for(let k=0;k<3;k++){
      for(const [i,u] of live.entries())for(let j=i+1;j<live.length;j++){
        const v=live[j];
        // A somersault clears bodies at its apex. Arc affects physical
        // separation only, so a vault never grants flight or immunity.
        if(Math.abs((u.height+u.arc)-(v.height+v.arc))>.85||u.grab===v.name||v.grab===u.name)continue;
        const d=dist(u,v),gap=(u.radius+v.radius)*(u.height>.8?.85:1)-d;
        if(gap<=0)continue;
        const dx=d?(u.x-v.x)/d:1,dz=d?(u.z-v.z)/d:0;
        const mobility=q=>q.grab||caught(q)?0:1-.87*(q.brace||0);
        const a=mobility(u),b=mobility(v);
        if(a+b<=0)continue;
        const force=gap/(a+b);
        u.x+=dx*force*a;u.z+=dz*force*a;v.x-=dx*force*b;v.z-=dz*force*b;
      }
      // A ground shuffle at the bottom of a dive can push wings back
      // together. Enforce their clearance in the same solver pass.
      for(const [u,v] of flightPairs)separateFlight(u,v,now);
      for(const u of live)edge(u);
    }
  }
  const ctx={now,dt,units,random,dist,foes,busy,move,face,choose,setClip,strike,emit};
  const orderOfAction=units.slice();
  function step(){
    if(over)return;
    now+=tick;ctx.now=now;
    for(const u of units){
      if(!u.alive)continue;
      u.prevX=u.x;u.prevZ=u.z;
      u.stun=Math.max(0,u.stun-dt);u.cd=Math.max(0,u.cd-dt);
      if(u.pushX||u.pushZ){
        u.x+=.28*u.pushX;u.z+=.28*u.pushZ;
        u.pushX*=.72;u.pushZ*=.72;
      }
      for(const p of u.poison)if(now>=p.next&&u.alive){
        p.left--;p.next+=1000;damage(p.u,u,p.dps,'poison','poison');
      }
      u.poison=u.poison.filter(p=>p.left>0);
    }
    const flightPairs=advanceFlight(ctx);
    for(let i=orderOfAction.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [orderOfAction[i],orderOfAction[j]]=[orderOfAction[j],orderOfAction[i]];
    }
    for(const u of orderOfAction){
      if(!u.alive||u.role==='pure')continue;
      if(u.stomp){stomp(u);continue}
      if(busy(u)){
        u.queue=null;
        // A stun stops the next attack. A committed vault still has
        // to land, so keep the current trajectory under the hunter.
        if(u.hunt?.phase==='vault')advanceHunt(ctx,u);
        else if(u.role==='orbit'){
          u.stalk=u.arc=u.pounce=u.brace=u.run=u.bound=u.surge=0;
          u.flip=u.swipe=u.turnHead=0;
        }
        continue;
      }
      if(u.role==='orbit')advanceHunt(ctx,u);else ground(u);
    }
    for(let i=pending.length-1;i>=0;i--){
      const shot=pending[i],{u,v,kind,raw,range,type}=shot;
      if(now<shot.due)continue;
      pending.splice(i,1);
      if(!v.alive)continue;
      if(caught(v)||d3(shot,v)>range+.8){emit('miss',u,v);continue}
      damage(u,v,raw,kind,type,{ranged:true});
    }
    separate(flightPairs);
    for(const u of units){
      if(u.alive){
        if(u.role==='ground'||u.role==='hybrid'){
          const stepDist=Math.hypot(u.x-u.prevX,u.z-u.prevZ);
          u.speed=stepDist/dt;u.stride+=stepDist/1.60;u.run=clamp(u.speed/2.1,0,1);
        }
        continue;
      }
      const age=(now-u.deathAt)/1000;
      u.height=Math.max(0,u.fall-5.9*age*age);
      u.bank*=.75;u.effort=0;u.flail=0;u.run=0;u.look=0;
    }
    const a=units.some(u=>u.alive&&u.side==='A'),b=units.some(u=>u.alive&&u.side==='B');
    if(!a||!b||now>=MAX_T*1000){
      over=true;winner=a&&!b?'A':b&&!a?'B':'draw';
    }
  }
  return {units,events,step,get now(){return now},get over(){return over},get winner(){return winner}};
}

// Record the fixed-step simulation for free seeking. Events, poses and
// health are all captured from the same run, never a prearranged script.
export function melee(options={}){
  const game=createMelee(options),frames=[];
  function record(){frames.push(game.units.map(snapshot))}
  record();
  while(!game.over){game.step();record()}
  const at=ms=>frames[clamp(Math.floor(ms/tick),0,frames.length-1)];
  function poseAt(ms){
    if(ms<=0||ms>=game.now||ms%tick===0)return at(ms);
    const a=at(ms),b=at(ms+tick),f=ms%tick/tick;
    return a.map((u,i)=>{
      const out={...u},v=b[i];
      if(dist(u,v)>1.5)return out;
      for(const k of variables)if(u[k]!==v[k])out[k]=u[k]+f*(v[k]-u[k]);
      // One turn is the same orientation as zero. Wrapping the tail
      // of a roll linearly back to zero would spin the rig backwards.
      if(u.flip>.5&&v.flip===0)out.flip=u.flip+f*(1-u.flip);
      out.paw=v.swipe>u.swipe?v.paw:u.paw;
      out.yaw=u.yaw+f*yawDelta(v.yaw-u.yaw);
      return out;
    });
  }
  return {at,poseAt,events:game.events,duration:game.now,winner:game.winner,
    names:game.units.map(u=>u.name),seed:options.seed??188,mode:'battle'};
}
