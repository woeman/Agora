// Direct an isolated encounter using Agora's real battle roster + stats.
// The tile simulator's step() is intentionally not run. At each 10 ms tick
// a physical trajectory, a contact test and a recorded pose share one clock.
import {orbitEncounter} from './orbit.mjs';
import {createBattle} from '../../js/sim.js';
import {orbit} from '../../js/sky-paths.js';
import {AirState as A, makeCombatant, canHit, nearestReachable, setFlight,
        intercept, bindPair, tickGrounding, orbitGround} from './aerial-kernel.mjs';

export const champions={
  Roc:['roc',2], Huma:['huma',3], Simurgh:['simurgh',2],
  Pazuzu:['pazuzu',1], Anzu:['anzu',1], Garuda:['garuda',1],
  Peri:['peri',2], Mushussu:['mushussu',2], Manticore:['manticore',3],
  Algol:['ghoul',3], Ifrit:['ifrit',2], Fafnir:['fafnir',3]
};
export const groups=[['Roc','Huma','Simurgh'],['Pazuzu','Anzu','Garuda'],['Algol','Ifrit','Fafnir'],['Peri','Mushussu','Manticore']];
export const defaults={mode:'catch',flier:'Roc',hybrid:'Pazuzu',ground:'Algol',rival:'Huma',launch:3240,orbiter:'Peri',opponent:null,advantage:0};
export const windowMs={open:3100,close:3380};
export const clamp=x=>Math.min(1,Math.max(0,x));
export const ease=x=>clamp(x)**2*(3-2*clamp(x));
export const fade=(t,a,b)=>ease((t-a)/(b-a));
export const mix=(a,b,f)=>a+(b-a)*f;
const arch=t=>4*clamp(t)*(1-clamp(t));
const tau=Math.PI*2;
function face(u,v){u.yaw=Math.atan2(v.x-u.x,v.z-u.z)}
function mark(u,clip,start,duration){u.clip=clip;u.start=start;u.duration=duration}
function reach(u){
  const shot=u.range>1;
  return {range:u.range*1.25+(u.cid==='fafnir'?.28:0),verticalReach:.46,antiAir:shot};
}

export function trial(options={}){
  const {mode,flier,hybrid,ground,rival,launch,orbiter,opponent,advantage}={...defaults,...options};
  const sky=mode==='sky',peri=mode==='orbit';
  const names=peri?[orbiter,opponent??ground]:sky?[flier,rival]:[flier,hybrid,ground];
  if(![-1,0,1].includes(advantage))throw Error('Unknown sky duel pattern');
  const encounter=peri && (orbiter!=='Peri'||groups[3].includes(names[1]));
  if(new Set(names).size!==names.length)throw Error('Select distinct fighters');
  const specs=names.map((name,i)=>{
    const [cid,star]=champions[name];
    return {cid,star,c:2+i,r:i?5:2};
  });
  const battle=createBattle(specs.slice(0,1),specs.slice(1),188);
  const actors=battle.units.map((unit,i)=>{
    const {hp,maxhp,atk,arm,range,cid,star}=unit;
    return {...makeCombatant(names[i]),hp,maxhp,atk,arm,range,cid,star,
      stream:0,claw:0,cautious:0,crumple:0,flail:0,scurry:0,run:0,surge:0,stride:0,
      yaw:0,bank:0,pitch:0,crouch:0,leap:0,fold:0,hold:0,clip:'idle',start:0,duration:0};
  });
  const [bird,guard,ally]=actors;
  const frames=[],events=[];
  const duration=encounter?9600:peri?9200:sky?8200:11400;
  let now=0,bind=null,caught=false,landing=null,escaper=null;
  // Blend headings around the short arc so a turn past north cannot spin
  // the creature through a full revolution.
  const turn=(from,to,k)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*k;
  function emit(kind,source,target,damage=0,travel=0){
    events.push({kind,at:now,from:source.name,to:target.name,damage,travel,
      x:target.x,y:target.height,z:target.z});
  }
  function hit(a,b,kind,limits=reach(a),travel=0){
    // Validate on the strike frame, even if a prior wind-up found a victim.
    if(!canHit(a,b,limits))return false;
    const amount=Math.min(b.hp,Math.max(1,Math.round(a.atk*100/(100+Math.max(0,b.arm)))));
    b.hp-=amount;
    b.alive=b.hp>0;
    emit(kind,a,b,amount,travel);
    if(b.state!==A.STAGGERED)mark(b,'hit',now,410);
    return true;
  }
  const jump=launch==null?Infinity:launch;
  const [lift,apex]={Pazuzu:[.96,.61],Anzu:[.82,.26],Garuda:[1.15,.40]}[hybrid];
  const startX=-.78,startZ=-.54,waitX=-2.72,waitZ=.65;
  function leap(a,t){
    const v=clamp((t-jump)/720);
    // An attempt made after the dive has passed gets cut short.
    const power=jump>windowMs.close?.42:1;
    a.leap=arch(v)*power;
    const advance=fade(v,0,.36)*(1-fade(v,.64,1));
    a.x=1.23-(1.23-apex)*power*advance;
    a.z=.04+Math.sin(v*tau)*(hybrid==='Garuda'?.30:.16)*power;
    a.height=lift*a.leap;
    const start=Math.min(jump,3510);
    a.crouch=.24*fade(t,2650,3140)*(1-fade(t,start,start+150))+
      .14*arch((t-jump-720)/300)*power;
  }
  function capture(){
    const b=bird,a=guard,g=ally,t=now;
    // Enter on the left, bank around the far edge, then commit to the stoop.
    if(t<=3600){
      const q=fade(t,240,1270),u=clamp((t-2640)/960);
      const cruise=orbit(b.cid,(t-2600)/1000,3.95,1);
      const h=flier==='Huma'?2.1:flier==='Roc'?2.28:2.18;
      const y=q*(h+.12*Math.sin((t-2600)*.004)+.18*(cruise.y-2));
      const left=-2.04+.16*cruise.x+.25*Math.cos(t*.002);
      const back=-1.15+.32*cruise.z;
      b.x=mix(mix(startX,left,q),-.47,u*u);
      b.z=mix(mix(startZ,back,q),0,ease(u));
      b.bank=arch(q)*.15-.39*fade(t,1050,2110)*(1-fade(t,2550,3440));
      // Slipstream first, then open the feet just before the grab.
      b.stream=fade(t,470,1580)*(1-fade(t,3260,3570));
      b.pitch=.21*q+.52*arch(u)-.30*fade(t,3360,3600);
      b.fold=fade(t,2440,2970)*(1-fade(t,3200,3570));
      b.crouch=arch(t/440)*.13;
      setFlight(b,t<240?A.GROUNDED:t<1270?A.TAKEOFF:t<2640?A.AIRBORNE:A.DIVING,mix(y,1.65,u*u));
      leap(a,t);
      face(a,b);face(b,a);
      if(t===3600){
        // The grab must be at its apex as the talons cross the catch point.
        caught=jump>=windowMs.open && jump<=windowMs.close && intercept(a,b,t);
        if(caught){bind=bindPair(a,b,t);emit('catch',a,b)}
        else emit('miss',a,b);
      }
    }
    if(caught && t>=3600){
      const f=clamp((t-3600)/680);
      if(t<=4280){
        bind(t);face(a,b);face(b,a);
        a.hold=b.hold=1;a.leap=1-f;
        a.crouch=0;
        b.bank=-.42*arch(f);
        b.crumple=fade(t,4200,4360);
        b.pitch=mix(-.09,.29,f);
        if(t===4280)landing={x:a.x,z:a.z};
      }
      const event=tickGrounding(b,t);
      if(event==='slam'){
        hit(a,b,'slam',{range:1.16,verticalReach:.04});
        mark(b,'hit2',t,580);
      }
      if(t>=4280){
        const release=fade(t,4310,4870);
        a.hold=b.hold=1-release;
        a.crouch=.26*arch((t-4280)/600);
        a.x=landing.x+.82*release;a.z=landing.z+.08*release;
        face(a,b);face(b,a);
        const down=1-fade(t,5480,6190);
        b.crumple=fade(t,4200,4360)*(1-fade(t,4980,5840));
        b.flail=fade(t,4670,5050)*(1-fade(t,5930,6620));
        b.crouch=.205*down+.105*arch((t-4280)/270);
        b.pitch=.29*down+.088*Math.sin((t-4650)*.021)*b.flail;
        b.bank=-.32*b.crumple+.17*b.flail*Math.sin((t-5100)*.024);
      }
    }
    if(!caught && t>3600 && t<6210){
      // The interceptor comes down empty. The flier follows through with
      // its original strike, flares, then deliberately settles on its feet.
      leap(a,t);
      const f=fade(t,3600,4070);
      b.x=-.47+.64*f-.79*fade(t,4100,5020);b.z=-.5*arch((t-3600)/1400);
      b.pitch=-.09+.52*arch((t-3600)/650);
      b.claw=fade(t,3610,3990)*(1-fade(t,4070,4530));
      setFlight(b,t<4070?A.DIVING:t<5020?A.LANDING:A.GROUNDED,
        1.65*(1-f)+.56*arch((t-4070)/950));
      face(a,b);face(b,a);
      if(t===4060)hit(b,a,'swoop',{range:1.35,verticalReach:.51});
    }
    const approach=fade(t,caught?4210:4650,caught?5030:5500);
    const retreat=fade(t,5770,7350);
    const span=g.range===2?1.93:g.cid==='fafnir'?1.34:1.06;
    g.x=mix(mix(waitX,(t<6210?b.x:b.landedX)-span*.89,approach),-2.81,retreat);
    g.z=mix(mix(waitZ,(t<6210?b.z:b.landedZ)+span*.445,approach),-.59,retreat);
    if(t===(caught?4200:4660)) mark(g,'walk',t,800);
    const strike=caught?5220:5650;
    if(t===strike-360 && nearestReachable(g,[b],reach(g)))mark(g,'attack',t,750);
    if(t===strike)hit(g,b,g.range>1?'ember':'counter',reach(g),g.range>1?240:0);
    if(t===5800)mark(g,'walk',t,1580);
    if(!caught&&t===6230)mark(b,'attack',t,850);
    if(t<6210){
      b.landedX=b.x;b.landedZ=b.z;a.restX=a.x;a.restZ=a.z;
    }else{
      // The clean dive earns another swipe. A bird that was pinned
      // needs this interval to find its footing and run instead.
      const forward=caught?0:arch((t-6210)/820);
      const reset=fade(t,7660,10650);
      b.x=mix(b.landedX,a.restX-1.04,forward);
      b.z=mix(b.landedZ,a.restZ,.74*forward);
      if(!caught)b.pitch=.21*forward;
      a.x=mix(a.restX,1.23,reset);a.z=mix(a.restZ,.04,reset);
      if(!caught&&t===6600)hit(b,a,'strike',{range:1.27,verticalReach:.5});
      if(t===7670)mark(a,'walk',t,2360);
      g.x=mix(g.x,waitX,reset);g.z=mix(g.z,waitZ,reset);
      face(b,a);
      const leave=caught?6210:7030;
      if(t===leave)escaper={x:b.x,z:b.z,yaw:b.yaw};
      if(t>=leave)escape(b,t,leave);
      face(a,b);
    }
    // A close overhead pass should not make a defender snap through a half turn.
    const previous=g.yaw;
    face(g,b);
    if(t)g.yaw=previous+Math.max(-.065,Math.min(.065,turn(previous,g.yaw,1)-previous));
  }
  function escape(b,t,leave){
    // Retreat through the open lane between the two defenders. A staggered
    // flier takes a shorter first step, then springs away on the strong wing.
    const takeoff=caught?7540:7930;
    const run=clamp((t-leave)/(takeoff-leave));
    const step=fade(run,0,.32),dash=fade(run,.21,1);
    b.scurry=fade(run,0,.14)*(1-fade(t,takeoff-110,takeoff+260));
    const sway=.054*Math.sin(run*9*Math.PI)*b.scurry;
    b.x=escaper.x+.16*step-1.03*dash+sway;
    b.z=escaper.z+.46*step+.96*dash;
    const toLane=turn(escaper.yaw,.14,fade(run,0,.29));
    b.yaw=turn(toLane,-1.34,fade(run,.27,1))+.06*Math.sin(32*run)*b.scurry;
    b.pitch+=.22*b.scurry;
    b.crouch=.1*b.scurry+.13*arch((t-takeoff+200)/320);
    if(t<takeoff)return;
    const lift=fade(t,takeoff,takeoff+800),returning=fade(t,9640,10900);
    const round=fade(t,takeoff,10400);
    const flight=Math.PI*1.18*round;
    const center=escaper.x-.87;
    b.x=mix(center-1.49*Math.sin(flight),startX,returning);
    b.z=mix(escaper.z+1.42-1.58*(1-Math.cos(flight)),startZ,returning);
    const altitude=lift*(1-returning)*(2.07+.115*Math.sin((t-takeoff)*.005));
    const state=t<takeoff+800?A.TAKEOFF:t<9640?A.AIRBORNE:t<10900?A.LANDING:A.GROUNDED;
    setFlight(b,state,altitude);
    b.stream=.8*lift*(1-returning);
    b.bank=.43*arch(round)*(1-returning);
    b.pitch=.22*b.scurry-.32*arch((t-takeoff)/690)+.21*b.stream;
    b.yaw=turn(-1.34-flight,Math.atan2(1.23-startX,.04-startZ),fade(t,9630,10900));
  }
  function dance(){
    const a=bird,b=guard,t=now;
    const min=b.cid==='fafnir'?1.27:1.03;
    const close=arch((t-3200)/2350);
    orbitGround(a,b,1.03*Math.PI+t*tau/duration,2.74-close*(2.74-min));
    face(a,b);face(b,a);
    a.bank=.095*Math.sin(t*tau/duration);
    if(t===1350||t===6620)mark(a,'cast',t,1050);
    if(t===2120||t===7390)hit(a,b,'spell',reach(a),365);
    // The nearest point, not a starting tile, determines who can connect.
    if(t===3650&&b.range>1)mark(b,'attack2',t,800);
    if(t===4070&&b.range>1)hit(b,a,'ember',reach(b),250);
    if(t===4050&&b.range===1&&nearestReachable(b,[a],reach(b)))mark(b,'attack',t,820);
    if(t===4440&&b.range===1)hit(b,a,'counter');
  }
  function crossing(){
    const t=now,ascend=fade(t,300,1450),descend=fade(t,5550,6710);
    const closing=fade(t,2160,3210),away=fade(t,3370,4760);
    const lock=names.includes('Roc')?(names.includes('Huma')?.54:.68):.433;
    // An uncommitted bird keeps one talon under its breast. The other bird
    // can plant both feet, drive through the crossing and take its altitude.
    const push=1-(1-clamp((t-3220)/1020))**3;
    const reset=fade(t,4430,6260);
    const impact=push*(1-reset);
    const roll=arch((t-3220)/1340);
    for(const [i,a] of actors.entries()){
      const sign=i?1:-1,defending=sign===advantage;
      const wing=orbit(a.cid,t/1000,i?0:Math.PI,sign);
      const cruise=1.86+.14*wing.y+sign*.15;
      const arc=Math.PI*(fade(t,3210,4300)+fade(t,4430,6080));
      const flank=1.95+.44*arch(t/2670);
      const base=mix(flank,lock,closing);
      if(advantage===0){
        a.x=sign*(flank*(1-closing)+mix(lock,1.95,away)*closing*Math.cos(arc));
        a.z=sign*(.6*(1-closing)+(1.24+.66*away)*Math.sin(arc)+.6*away);
      }else{
        const drive=defending?1.83:.89;
        a.x=sign*mix(base,1.95,reset)+advantage*drive*impact;
        a.z=sign*(.6*(1-closing+reset)+.76*roll+1.75*arch((t-4430)/1830));
      }
      a.stream=ascend*(1-fade(t,2500,3020))+.72*fade(t,4460,4930)*(1-descend);
      a.cautious=defending?1:0;
      a.claw=fade(t,defending?2600:2760,3190)*(1-fade(t,3310,defending?3560:3870));
      a.pitch=.19*ascend*(1-descend)-.41*a.claw+(defending?-.46:.23)*roll;
      a.bank=sign*(.34*arch(t/3200)+(defending?.91:.37)*roll);
      a.flail=defending?roll*.86:0;
      a.fold=.62*arch((t-2210)/880);
      const elevation=advantage===0?.29*sign*roll:(defending?-1.14:.32)*impact;
      const altitude=ascend*(1-descend)*(mix(cruise,1.68,closing-away)+elevation);
      setFlight(a,t<300||t>=6710?A.GROUNDED:t<1450?A.TAKEOFF:t<5550?A.AIRBORNE:A.LANDING,altitude);
    }
    face(bird,guard);face(guard,bird);
    if(t===3220){
      const limits={range:2*lock+.01,verticalReach:.38};
      if(advantage>=0)hit(bird,guard,'clash',limits);
      if(advantage<=0)hit(guard,bird,'clash',limits);
    }
  }
  for(;now<=duration;now+=10){
    if(encounter)orbitEncounter({actors,now,hit,mark,reach,face,duration,emit});
    else if(peri)dance();else if(sky)crossing();else capture();
    frames.push(actors.map(a=>({...a})));
  }
  return {mode,names,advantage,encounter,events,duration,caught,jump,at:ms=>frames[Math.floor(Math.max(0,Math.min(duration,ms))/10)]};
}
