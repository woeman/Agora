// The route is always relative to the current fight. Wing motion and
// footwork follow the route, never the other way around.
import {AirState as A,intercept,bindPair,tickGrounding,canHit} from './aerial-kernel.mjs';
import {navigate,openLane,split} from './airspace.mjs';
import {flights} from '../../js/sky-paths.js';

const {min,max,hypot,sin,cos,atan2,abs,PI}=Math;
const clamp=x=>max(0,min(1,x));
const limit=(n,m)=>max(-m,min(m,n));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const ramp=(x,a,b)=>ease((x-a)/(b-a));
const arc=x=>4*clamp(x)*(1-clamp(x));
const distance=(a,b)=>hypot(b.x-a.x,b.z-a.z);
const bearing=(a,b)=>atan2(b.x-a.x,b.z-a.z);
const wrap=r=>atan2(sin(r),cos(r));
const fraction=u=>u.hp/u.maxhp;

function turn(u,heading,dt,speed=6.8){
  const delta=limit(wrap(heading-u.yaw),dt*speed);
  u.yaw+=delta;
  return delta/dt;
}

function shift(u,heading,d){
  u.x+=sin(heading)*d;
  u.z+=cos(heading)*d;
}

function advance(u,target,speed,stop,dt){
  const next=min(distance(u,target)-stop,speed*dt);
  if(next>0)shift(u,bearing(u,target),next);
}

// Keep phase continuous through a change of intent. The speed of the
// stroke depends on the effort required to climb, pull out or brake.
function wings(u,dt,pose){
  for(const key of ['effort','pitch','bank','stream','fold','claw','breakaway','flail','scurry','crouch','flare','crumple','hold']){
    const dest=pose[key]||0;
    u[key]+=limit(dest-u[key],dt*(key==='bank'?8.6:13.6));
  }
  // A loaded stroke runs at 3.8–4.7 Hz. Let the wrists settle into a
  // nearly fixed plane as lift takes over from the powered climb.
  const rate=flights[u.cid][4];
  u.beat+=dt*(rate*.69+u.effort*(13.2+rate*1.68));
  u.wind=clamp(pose.wind||0);
}

const pure=u=>u.role==='pure';
const free=u=>u.alive&&u.stun<=0;
const sky=u=>pure(u)&&u.height>.58;
const phase=(u,mode,now,target=null)=>{
  u.air.mode=mode;
  u.air.since=now;
  u.target=target?.name??null;
};
function init(u,{now,random}){
  const hand=random()<.5?1:-1;
  const altitude=flights[u.cid][3]+.05+random()*.54;
  u.air={hand,altitude,since:now,mode:'rise',launch:now+40+random()*110,
    duelAt:0,phase:random()*2*PI,guard:null};
}

// Select a clear lane from the live positions, favouring space inside
// the rim. The same choice works after a miss or a forced grounding.
function escape(u,{now,units}){
  let best=-Infinity;
  for(let i=0;i<12;i++){
    const direction=u.yaw+i*PI/6;
    const p={x:u.x+2.2*sin(direction),z:u.z+2.2*cos(direction)};
    const end={x:u.x+4.9*sin(direction),z:u.z+4.9*cos(direction)};
    const edge=max(0,hypot(end.x,end.z)-5.7);
    let score=.42*cos(direction-u.yaw)-2.4*edge;
    for(const v of units)if(v!==u&&v.alive){
      if(v.height<1)score-=max(0,2.65-distance(p,v))*(v.side===u.side?.48:1);
      if(sky(v))score-=max(0,4.1-distance(end,v));
      if(v.side!==u.side)score-=.39*max(0,5-distance(end,v));
    }
    if(score>best+1e-8){best=score;u.air.out=direction}
  }
  u.state=A.GROUNDED;
  phase(u,'run',now);
}

// Reserve time to level the wings after each effort. Both duel pairing
// and target acquisition respect the same window. The slight variation
// between birds prevents repeated synchronised attacks.
function level(u,now){
  // Keep turning in the direction of the clean tangent on re-entry.
  if(u.air.mode==='peel'||u.air.out!=null)
    u.air.hand=sin(u.yaw-atan2(-u.x,-u.z))<0?-1:1;
  phase(u,'cruise',now);
  u.air.settledAt=now+820+170*sin(u.air.phase+now*.003);
  u.state=A.AIRBORNE;
}

function takeOff(u,{now,dt,emit}){
  const a=u.air,t=now-a.launch;
  const progress=clamp(t/360);
  if(t>0&&u.state!==A.TAKEOFF)emit('lift',u);
  u.state=t<=0?A.GROUNDED:A.TAKEOFF;
  u.height=a.altitude*(1-(1-progress)**2);
  let line=atan2(-u.x,-u.z)+a.hand*.58;
  // A fleeing bird powers straight out of reach before banking.
  const fleeing=a.out!=null;
  if(fleeing)line=a.out;
  const bank=turn(u,line,dt,8.2);
  const launch=ramp(t,-15,120),tail=ramp(progress,.55,1);
  shift(u,u.yaw,dt*(fleeing?mix(6.8,10.9,launch)-7.6*tail:mix(0,7.6-4.3*tail,launch)));
  wings(u,dt,{effort:1-.84*ramp(progress,.75,1),crouch:.20*(1-ramp(t,-15,54)),
    bank:-bank*.066,pitch:-.44+.58*progress,stream:.76*ramp(progress,0,.37)-.4*tail,
    wind:(fleeing?.66:.35)*arc(progress)});
  if(progress===1){level(u,now);a.out=null}
}

function cruise(u,{now,dt}){
  const a=u.air;
  const r=hypot(u.x,u.z);
  const inward=atan2(-u.x,-u.z);
  const bank=turn(u,inward+a.hand*(PI*.83-ramp(r,1.4,6.4)*PI*.62),dt,2.28+3.6*ramp(r,4.64,6.35));
  const rhythm=sin(now*.0024+a.phase);
  shift(u,u.yaw,(3.12+.23*rhythm)*dt);
  u.height+=limit(a.altitude+.16*rhythm-u.height,dt*1.36);
  wings(u,dt,{bank:-.11*bank,pitch:.105+.035*rhythm,effort:.045+.028*rhythm,stream:.19});
}

// A challenger spends the next attack on its rival. Score the approach
// once at commitment, before either bird has turned to face the other.
function challenge(a,b,{now,random}){
  function initiative(u,v){
    const angle=bearing(u,v)-u.yaw;
    const approach=cos(angle)*(.23+.18*clamp(u.air.speed/3.5));
    return u.height*.66+approach+fraction(u)*.43+random()*.64;
  }
  const edge=initiative(a,b)-initiative(b,a);
  for(const [u,v] of [[a,b],[b,a]]){
    phase(u,'meet',now,v);
    u.air.rival=v.name;
    u.air.lastDuel=now;
    u.air.lead=abs(edge)<.15?0:Math.sign(u===a?edge:-edge);
    u.leadSide=sin(u.yaw)>0?-1:1;
    u.cautious=u.air.lead<0?1:0;
  }
}
function meet(a,b,ctx){
  const {dt,now,strike}=ctx;
  const lock= a.cid==='roc'||b.cid==='roc'
    ? (a.cid==='huma'||b.cid==='huma'?1.09:1.36):.89;
  const d=distance(a,b),travel=max(0,(d-lock)/2);
  const closing=ramp(d,lock+2.9,lock);
  const age=now-a.air.since;
  for(const [u,v] of [[a,b],[b,a]]){
    const top=u.air.lead;
    const yawRate=turn(u,bearing(u,v),dt,13.4);
    const align=max(0,cos(bearing(u,v)-u.yaw));
    const speed=(10.8+top*.78)*align*(1-.44*closing);
    shift(u,u.yaw,min(travel,speed*dt));
    const desired=mix(u.air.altitude+.25*top,1.92,closing);
    u.height+=limit(desired-u.height,dt*7.8);
    const reach=ramp(d,lock+(top<0?2.56:2.08),lock+.16)*ramp(age,0,160);
    wings(u,dt,{pitch:.24-.61*reach,claw:reach,bank:-.039*yawRate,wind:.5*(1-closing)*align,
      fold:.44*(1-closing),stream:1-closing,effort:.28+.43*reach});
  }
  const gap=distance(a,b);
  if(age<160||gap>lock+.11||abs(a.height-b.height)>.4||min(a.claw,b.claw)<.74){
    if(age>1330)for(const u of [a,b]){
      level(u,now);u.air.duelAt=now+800;u.cautious=0;
    }
    return;
  }
  const winner=a.air.lead<0?b:a,loser=winner===a?b:a;
  const heading=bearing(winner,loser);
  const reach={range:lock+.14,vertical:.42,force:true};
  const landed=strike(winner,loser,'clash',reach);
  if(!winner.air.lead&&free(loser)&&free(winner))strike(loser,winner,'clash',reach);
  for(const u of [winner,loser]){
    phase(u,'peel',now);
    const f=u.air;
    f.duelAt=now+3350;
    f.push=landed&&f.lead?heading:bearing(u===a?b:a,u);
    f.alt=u.height;
    if(!landed)f.lead=0;
  }
  split(winner,loser,ctx.units);
}

// The loser is thrown backwards, the victor takes the high shoulder.
// Turn the impact into a long powered withdrawal, then flare into glide.
function peel(u,{now,dt}){
  const a=u.air,t=now-a.since,down=a.lead<0,even=!a.lead;
  const turnOut=ramp(t,down?95:35,down?405:365);
  let angle=wrap(a.exit-a.push);
  if(abs(abs(angle)-PI)<1e-8)angle=a.hand*PI;
  let drift=a.push+angle*turnOut;
  const edge=ramp(hypot(u.x,u.z),5.1,6.65);
  if(edge>0){
    const radial=atan2(u.x,u.z),delta=wrap(drift-radial);
    drift+=(Math.sign(delta)||a.hand)*max(0,1.89-abs(delta))*edge;
  }
  const spin=wrap(u.yaw-drift);
  const rate=turn(u,down?drift+spin*(1-ramp(t,70,350)):drift,dt,14.4);
  const power=ramp(t,95,320)*(1-ramp(t,420,765));
  const recoil=1-ramp(t,90,295);
  const speed=mix(3.22+5.37*power,down?11.85:even?7.2:3.85,recoil);
  shift(u,drift,dt*speed);
  const fall=ramp(t,0,265)*(1-ramp(t,290,740));
  u.height=max(.44,mix(a.alt,a.altitude,ramp(t,295,755))+fall*(down?-1.37:.85));
  if(t>180)u.cautious=0;
  wings(u,dt,{bank:-rate*.063+fall*(down?.26:0)*a.hand,pitch:down?-.41*fall:-.26*fall+.18,
    flail:down?.88*fall:0,breakaway:down?fall:0,claw:1-ramp(t,16,172),
    wind:.29*fall+.59*power,effort:.07+.91*power,stream:.81*power});
  if(t>=760)level(u,now);
}

// The slam, pin and scramble share the battle clock. Keep one clear
// attack window for the grounded side before the bird kicks free.
const dragTime=440;
const releaseTiming={staggerDuration:800,recovery:360};
const leapHeight={pazuzu:.96,anzu:.82,garuda:1.15};
function release(u,ctx){
  const a=u.air,guard=a.guard;
  a.guard=null;
  if(!guard)return;
  guard.readyAt=max(guard.readyAt,ctx.now+850);
  guard.grab=null;guard.hold=guard.crouch=0;
  // A missed leap still has to land, including when the prey dies or
  // a strike breaks the hold. Preserve the height at interruption.
  if(guard.alive&&guard.height>0){
    const duration=80+210*Math.sqrt(guard.height);
    guard.landing={start:ctx.now,duration,height:guard.height,leap:guard.leap};
    guard.lockedUntil=ctx.now+duration;
  }else{
    guard.leap=0;
    guard.lockedUntil=ctx.now;
  }
}
function interceptDive(u,target,ctx){
  const {now,dt,units,random,emit}=ctx;
  const f=u.air,t=now-f.since;
  if(!f.attempt&&t>=40&&t<=120&&now>=u.immuneUntil){
    // A defender can only cover a neighbour if it can reach the
    // descending talons before the bird clears the last body length.
    const line=bearing(target,u);
    const predicted={x:target.x+1.64*sin(line),z:target.z+1.64*cos(line)};
    let guard=null,best=Infinity;
    for(const g of units){
      if(g.role!=='hybrid'||g.side===u.side||ctx.busy(g)||g.grab||g.readyAt>now)continue;
      const cost=distance(predicted,g)-.42*cos(bearing(g,u)-g.yaw);
      if(cost<min(best,2.85)){best=cost;guard=g}
    }
    if(guard){
      f.attempt=true;
      if(random()>.85-.10*best)return false;
      f.guard=guard;f.leapAt=now;
      guard.grab=u.name;
      guard.target=u.name;
      guard.lockedUntil=now+420;
    }
  }
  const g=f.guard;
  if(!g)return false;
  if(!free(g)){release(u,ctx);return false}
  const age=now-f.leapAt;
  const q=clamp((age-20)/320);
  g.crouch=.2*(1-ramp(age,0,84));g.leap=arc(q);
  g.height=leapHeight[g.cid]*g.leap;
  turn(g,bearing(g,u),dt,15);
  if(age>20)advance(g,u,8.94,.94,dt);
  if(age>345){release(u,ctx);return false}
  if(age<80||distance(g,u)<.57||u.height<.66)return false;
  // intercept() consumes the guard cooldown only on real contact.
  if(!intercept(g,u,now,{duration:dragTime}))return false;
  phase(u,'held',now,g);
  g.lockedUntil=now+dragTime;
  g.hold=u.hold=1;
  f.bind=bindPair(g,u,now);
  emit('catch',g,u);
  return true;
}

function held(u,ctx){
  const {now,dt}=ctx,a=u.air,g=a.guard;
  const q=clamp((now-a.since)/dragTime);
  a.bind(now);
  turn(g,bearing(g,u),dt,11);
  turn(u,bearing(u,g),dt,11);
  g.leap=1-q;
  wings(u,dt,{hold:1,bank:-.52*arc(q),pitch:.34*q,claw:.67*(1-q),crumple:ramp(q,.86,1)});
  if(tickGrounding(u,now,releaseTiming)!=='slam')return;
  a.bind=null;
  release(u,ctx);
  phase(u,'down',now);
  ctx.strike(g,u,'slam',{range:1.2,vertical:.1,force:true,power:1.25});
  if(u.alive)ctx.setClip(u,'hit2',490);
}

function struggle(u,ctx){
  const t=ctx.now-u.air.since;
  const flail=ramp(t,125,350)*(1-ramp(t,860,1160));
  const fold=1-ramp(t,200,630);
  const down=1-ramp(t,780,1150);
  wings(u,ctx.dt,{crumple:fold,flail,crouch:.24*down,
    pitch:.31*down+.10*sin(t*.030)*flail,bank:-.36*fold+.21*flail*sin(t*.034)});
  if(tickGrounding(u,ctx.now,releaseTiming)==='release')escape(u,ctx);
}

function hunt(u,ctx){
  const {now,dt,foes,choose}=ctx,f=u.air;
  if(now<f.settledAt+190){cruise(u,ctx);return}
  const ground=foes(u).filter(v=>!sky(v)&&v.air?.mode!=='rise'&&v.state!==A.GRAPPLED&&v.height<.5);
  // Prefer a crossing run with enough room to build up speed. If the
  // last foe is directly below, bank out first rather than dropping
  // vertically in place. A rim or a chase can shorten that run.
  const lane=ground.filter(v=>distance(u,v)>=3.9&&distance(u,v)<6.6);
  const target=ground.find(v=>v.name===u.target)||choose(u,lane.length?lane:ground);
  if(!target||u.cd>.31){u.target=null;cruise(u,ctx);return}
  u.target=target.name;
  const d=distance(u,target),line=bearing(u,target);
  if(d<3.52&&now-f.settledAt<780&&hypot(u.x,u.z)<6){
    const roll=turn(u,line+f.hand*2.35,dt,10.8);
    shift(u,u.yaw,dt*7.4);
    wings(u,dt,{stream:.79,bank:-.069*roll,effort:.72,pitch:.09});
    return;
  }
  const yawRate=turn(u,line,dt,11.6);
  const bearingError=wrap(line-u.yaw);
  const speed=8.46*max(.17,cos(bearingError));
  shift(u,u.yaw,min(max(0,d-4.21),dt*speed));
  u.height+=limit(f.altitude+.28-u.height,dt*3.4);
  wings(u,dt,{stream:.94,bank:-.052*yawRate,effort:.74,pitch:.16});
  if(d<6.12&&abs(bearingError)<.48){
    f.top=u.height;
    f.drive=clamp((distance(u,target)-1.13)/4.5);
    f.attempt=false;
    u.state=A.DIVING;
    phase(u,'dive',now,target);
    ctx.emit('dive',u,target);
  }
}

function dive(u,ctx){
  const {now,dt}=ctx,f=u.air,t=now-f.since;
  const target=ctx.units.find(v=>v.name===u.target);
  if(!target?.alive||sky(target)||target.air?.mode==='rise'||target.state===A.GRAPPLED){
    release(u,ctx);
    if(u.height>.94)level(u,now);
    else{u.state=A.LANDING;phase(u,'land',now)}
    return;
  }
  const heading=bearing(u,target),q=clamp(t/360);
  const reach=target.radius+u.radius+.5;
  const yawRate=turn(u,heading,dt,12.6);
  // A fast-moving target can clear the stoop after the bird commits.
  // Check the live distance again at the bottom of the trajectory.
  const drive=(8.2+11.95*arc(q))*(.27+.73*f.drive);
  advance(u,target,drive,max(1,reach-.26),dt);
  u.height=mix(f.top,.23,ramp(q,.10,1));
  const flare=ramp(q,.63,.935);
  wings(u,dt,{stream:1-flare,bank:-.039*yawRate,pitch:.21+.57*arc(q)-.44*flare,wind:arc(q),
    fold:arc(q)*(1-flare),claw:flare,flare:flare*.41,effort:flare*.24});
  if(interceptDive(u,target,ctx))return;
  if(q<.87)return;
  // Huma and Simurgh can loose a shot from the low pass if their
  // opponent outruns talon range. Roc must make physical contact.
  const ranged=u.range>1&&distance(u,target)>reach;
  if(!ctx.strike(u,target,ranged?'bolt':'swoop',ranged?
    {range:1.39*u.range,ranged:true,travel:240}:{range:reach,vertical:.56})){
    if(t<440)return;
    u.cd=max(u.cd,.39);
    ctx.emit('miss',u,target);
  }
  release(u,ctx);
  u.state=A.LANDING;
  phase(u,'land',now,target);
}

function land(u,ctx){
  const {now,dt}=ctx,t=now-u.air.since;
  u.height=max(0,u.height-dt*6.8);
  u.state=u.height>0?A.LANDING:A.GROUNDED;
  wings(u,dt,{claw:1-ramp(t,0,144),crouch:.16*arc(t/200),flare:1-ramp(t,0,200)});
  if(t<215)return;
  if(u.cd<=0){
    const list=ctx.foes(u).filter(v=>canHit(u,v,{range:u.radius+v.radius+.39,verticalReach:.5}));
    const target=ctx.choose(u,list);
    if(target&&ctx.strike(u,target,'strike',{range:u.radius+target.radius+.39,vertical:.5}))
      ctx.setClip(u,'attack',410);
  }
  escape(u,ctx);
}

function run(u,ctx){
  const {now,dt}=ctx,t=now-u.air.since;
  turn(u,u.air.out,dt,13.4);
  const pace=ramp(t,20,152);
  shift(u,u.yaw,dt*(.77+pace*6.1));
  wings(u,dt,{pitch:.22,scurry:ramp(t,0,75),crouch:.12*pace});
  if(t>=320){
    phase(u,'rise',now);
    u.air.launch=now+40;
  }
}

function interrupted(u,ctx){
  release(u,ctx);
  u.air.bind=null;
  u.grappledBy=null;
  u.cautious=0;
  phase(u,'stunned',ctx.now);
  u.height=max(0,u.height-ctx.dt*7.8);
  u.state=u.height>0?A.LANDING:A.GROUNDED;
  wings(u,ctx.dt,{flail:u.height>.1?.66:0,crouch:.13});
  if(free(u)&&u.height===0)escape(u,ctx);
}

// Only one pair can commit per fighter. Once engaged, no other bird
// can claim either participant as a fresh challenger during this pass.
export function advanceFlight(ctx){
  const {units,now}=ctx;
  for(const g of units){
    const land=g.landing;
    if(!land||!g.alive)continue;
    const p=clamp((now-land.start)/land.duration);
    g.height=land.height*(1-p*p);
    g.leap=land.leap*(1-p);
    if(p===1)g.landing=null;
  }
  const birds=units.filter(pure);
  const airborne=[];
  const skyFinish=units.every(u=>!u.alive||pure(u));
  for(const u of birds){
    if(!u.air)init(u,ctx);
    const a=u.air;
    u.wind=0;
    if(!u.alive){release(u,ctx);continue}
    a.speed=hypot(u.x-(a.x??u.x),u.z-(a.z??u.z))/ctx.dt;
    a.x=u.x;a.z=u.z;a.y=u.height;a.yaw=u.yaw;a.bank=u.bank;
    if(a.mode==='down'){struggle(u,ctx);continue}
    if(!free(u)||a.mode==='stunned'||(a.mode==='held'&&!free(a.guard))){
      interrupted(u,ctx);continue;
    }
    if(a.mode==='meet'){
      const other=birds.find(b=>b.name===u.target);
      if(!other||!free(other)||other.air.mode!=='meet'||other.target!==u.name){
        level(u,now);u.cautious=0;
      }
    }
    // With only the birds left, spend half a second regaining balance
    // after the wide split, then use any clear line to close again.
    const settled=now>=a.settledAt||(skyFinish&&now-a.since>=520);
    if(a.mode==='cruise'&&settled&&u.cd<=.16&&(now>=a.duelAt||ctx.foes(u).every(sky)))airborne.push(u);
  }
  while(airborne.length>1){
    // In a two-on-one finish, give the free wing a chance to break in
    // instead of letting the closer pair repeat the same lock forever.
    airborne.sort((a,b)=>(a.air.lastDuel??0)-(b.air.lastDuel??0));
    const a=airborne.shift();
    const b=ctx.choose(a,airborne.filter(v=>v.side!==a.side&&openLane(a,v,birds)));
    if(!b)continue;
    airborne.splice(airborne.indexOf(b),1);
    challenge(a,b,ctx);
  }
  const handled=new Set();
  for(const u of birds){
    if(!free(u)||handled.has(u))continue;
    switch(u.air.mode){
      case 'rise':takeOff(u,ctx);break;
      case 'cruise':hunt(u,ctx);break;
      case 'meet':{
        const v=birds.find(b=>b.name===u.target);
        if(v&&free(v)){meet(u,v,ctx);handled.add(v)}
        break;
      }
      case 'peel':peel(u,ctx);break;
      case 'dive':dive(u,ctx);break;
      case 'held':held(u,ctx);break;
      case 'land':land(u,ctx);break;
      case 'run':run(u,ctx);break;
    }
  }
  return navigate(birds,ctx);
}
