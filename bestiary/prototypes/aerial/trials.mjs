// Direct an isolated encounter using Agora's real battle roster + stats.
// The tile simulator's step() is intentionally not run. At each 10 ms tick
// a physical trajectory, a contact test and a recorded pose share one clock.
import {createBattle} from '../../js/sim.js';
import {orbit} from '../../js/sky-paths.js';
import {AirState as A, makeCombatant, canHit, nearestReachable, setFlight,
        intercept, bindPair, tickGrounding, orbitGround} from './aerial-kernel.mjs';

export const champions={
  Roc:['roc',2], Huma:['huma',3], Simurgh:['simurgh',2],
  Pazuzu:['pazuzu',1], Anzu:['anzu',1], Garuda:['garuda',1],
  Peri:['peri',2], Algol:['ghoul',3], Ifrit:['ifrit',2], Fafnir:['fafnir',3]
};
export const groups=[['Roc','Huma','Simurgh'],['Pazuzu','Anzu','Garuda'],['Algol','Ifrit','Fafnir']];
export const defaults={mode:'catch',flier:'Roc',hybrid:'Pazuzu',ground:'Algol',rival:'Huma',launch:3240};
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
  const {mode,flier,hybrid,ground,rival,launch}={...defaults,...options};
  const sky=mode==='sky',peri=mode==='orbit';
  const names=peri?['Peri',ground]:sky?[flier,rival]:[flier,hybrid,ground];
  if(new Set(names).size!==names.length)throw Error('Select distinct fighters');
  const specs=names.map((name,i)=>{
    const [cid,star]=champions[name];
    return {cid,star,c:2+i,r:i?5:2};
  });
  const battle=createBattle(specs.slice(0,1),specs.slice(1),188);
  const actors=battle.units.map((unit,i)=>{
    const {hp,maxhp,atk,arm,range,cid,star}=unit;
    return {...makeCombatant(names[i]),hp,maxhp,atk,arm,range,cid,star,
      yaw:0,bank:0,pitch:0,crouch:0,leap:0,fold:0,hold:0,clip:'idle',start:0,duration:0};
  });
  const [bird,guard,ally]=actors;
  const frames=[],events=[];
  const duration=peri?9200:sky?8200:9000;
  let now=0,bind=null,caught=false,landing=null;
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
      b.pitch=.15*q+.53*arch(u)-.24*fade(t,3400,3600);
      b.fold=arch(u);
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
        const down=1-fade(t,5560,6210);
        b.crouch=.23*down+.08*arch((t-4280)/270);
        b.pitch=.29*down;b.bank=-.11*down;
      }
    }
    if(!caught && t>3600 && t<6210){
      // The interceptor comes down empty. The flier follows through with
      // its original strike, flares, then deliberately settles on its feet.
      leap(a,t);
      const f=fade(t,3600,4070);
      b.x=-.47+.64*f-.79*fade(t,4100,5020);b.z=-.5*arch((t-3600)/1400);
      b.pitch=-.09+.52*arch((t-3600)/650);
      setFlight(b,t<4070?A.DIVING:t<5020?A.LANDING:A.GROUNDED,
        1.65*(1-f)+.56*arch((t-4070)/950));
      face(a,b);face(b,a);
      if(t===4060)hit(b,a,'swoop',{range:1.35,verticalReach:.51});
    }
    const approach=fade(t,caught?4210:4650,caught?5030:5500);
    const retreat=fade(t,5770,7350);
    const span=g.range===2?1.93:g.cid==='fafnir'?1.34:1.06;
    g.x=mix(waitX,(t<6210?b.x:b.landedX)-span*.89,approach)-.84*retreat;
    g.z=mix(waitZ,(t<6210?b.z:b.landedZ)+span*.445,approach)+.44*retreat;
    if(t===(caught?4200:4660)) mark(g,'walk',t,800);
    const strike=caught?5220:5650;
    if(t===strike-360 && nearestReachable(g,[b],reach(g)))mark(g,'attack',t,750);
    if(t===strike)hit(g,b,g.range>1?'ember':'counter',reach(g),g.range>1?240:0);
    if(t===5800)mark(g,'walk',t,1580);
    if(t===6230)mark(b,'attack',t,850);
    if(t>=6210){
      const forward=arch((t-6210)/820);
      const home=fade(t,7300,8990);
      b.x=mix(mix(b.landedX,a.restX-1.04,forward),startX,home);
      b.z=mix(mix(b.landedZ,a.restZ,.74*forward),startZ,home);
      b.pitch=.21*forward*(1-home);
      a.x=mix(a.restX,1.23,home);a.z=mix(a.restZ,.04,home);
      if(t===6600)hit(b,a,'strike',{range:1.27,verticalReach:.5});
      face(b,a);face(a,b);
      if(t===7280){mark(b,'walk',t,1580);mark(a,'walk',t,1590)}
    }else{b.landedX=b.x;b.landedZ=b.z;a.restX=a.x;a.restZ=a.z}
    if(t>7300){
      const k=fade(t,7300,9000);g.x=mix(g.x,waitX,k);g.z=mix(g.z,waitZ,k);
    }
    face(g,b);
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
    const t=now;
    for(const [i,a] of actors.entries()){
      const sign=i?1:-1,u=fade(t,300,1450),v=fade(t,5550,6710);
      const closing=fade(t,2160,3210),away=fade(t,3370,4760);
      const arc=Math.PI*(fade(t,3210,4300)+fade(t,4430,6080));
      const wing=orbit(a.cid,t/1000,i?0:Math.PI,sign);
      const cruise=1.86+.14*wing.y+sign*.15;
      a.x=sign*((1.95+.44*arch(t/2670))*(1-closing)+(.46+1.49*away)*closing*Math.cos(arc));
      a.z=sign*(.6*(1-closing)+(1.24+.66*away)*Math.sin(arc)+.6*away);
      a.pitch=.19*u*(1-v)-.35*arch((t-3010)/640);
      a.bank=sign*(.34*arch(t/3200)+.58*arch((t-3220)/1200));
      a.fold=arch((t-2350)/890);
      const altitude=u*(1-v)*mix(cruise,1.68,closing-away)+.29*sign*arch((t-3250)/1210);
      setFlight(a,t<300||t>=6710?A.GROUNDED:t<1450?A.TAKEOFF:t<5550?A.AIRBORNE:A.LANDING,altitude);
    }
    face(bird,guard);face(guard,bird);
    if(t===3220){
      hit(bird,guard,'clash',{range:1.13,verticalReach:.38});
      hit(guard,bird,'clash',{range:1.13,verticalReach:.38});
    }
  }
  for(;now<=duration;now+=10){
    if(peri)dance();else if(sky)crossing();else capture();
    frames.push(actors.map(a=>({...a})));
  }
  return {mode,names,events,duration,caught,jump,at:ms=>frames[Math.floor(Math.max(0,Math.min(duration,ms))/10)]};
}
