// No scene objects, board slots or wall clock in the hit rules. Distances
// are in court units. Durations inside the kernel are integer milliseconds.
export const AirState = Object.freeze({
  GROUNDED:'grounded', TAKEOFF:'takeoff', AIRBORNE:'airborne',
  DIVING:'diving', LANDING:'landing', GRAPPLED:'grappled',
  STAGGERED:'staggered', RECOVERING:'recovering'
});
export const Roles = Object.freeze({PURE:'pure', HYBRID:'hybrid', GROUND:'ground', ORBIT:'orbit'});
export const TEST_ROSTER = Object.freeze({
  Huma:Roles.PURE, Roc:Roles.PURE, Simurgh:Roles.PURE,
  Pazuzu:Roles.HYBRID, Anzu:Roles.HYBRID, Garuda:Roles.HYBRID,
  Peri:Roles.ORBIT, Mushussu:Roles.ORBIT, Manticore:Roles.ORBIT, Algol:Roles.GROUND, Ifrit:Roles.GROUND, Fafnir:Roles.GROUND
});
const A=AirState;
const flying=new Set([A.TAKEOFF,A.AIRBORNE,A.DIVING,A.LANDING]);
const ready=u=>u.alive!==false && ![A.GRAPPLED,A.STAGGERED,A.RECOVERING].includes(u.state);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function makeCombatant(name,x=0,z=0){
  if(!Object.hasOwn(TEST_ROSTER,name)) throw Error('Unknown test combatant: '+name);
  // A lunge reaches the near shoulder of a long-bodied opponent.
  // Radii are measured from each beast's centre to the front of the
  // throat or mane. The tail and raised stinger stay outside the target volume.
  const bodyRadius=name==='Manticore'?.98:name==='Mushussu'?1.02:0;
  return {name,role:TEST_ROSTER[name],bodyRadius,x,z,height:0,state:A.GROUNDED,
    stateUntil:0,grappledBy:null,immuneUntil:0,readyAt:0,alive:true};
}
export function isAirborne(u){
  return u.role===Roles.PURE && flying.has(u.state) && u.height>0;
}
export function canHit(a,b,{range=1.5,verticalReach=1.5,antiAir=false}={}){
  if(a===b || !ready(a) || b.alive===false || b.state===A.GRAPPLED) return false;
  const gap=Math.abs(a.height-b.height);
  if(antiAir) return Math.hypot(flat(a,b),gap)<=range;
  const shoulder=a.bodyRadius&&b.bodyRadius?b.bodyRadius:0;
  return flat(a,b)<=range+shoulder && gap<=verticalReach;
}
export function nearestReachable(a,foes,limits){
  let best=null,d=Infinity;
  for(const b of foes){
    if(!canHit(a,b,limits))continue;
    const gap=Math.hypot(flat(a,b),b.height-a.height);
    if(gap<d){best=b;d=gap}
  }
  return best;
}
export function setFlight(u,state,height=0){
  if(u.role!==Roles.PURE)throw Error('Only pure-winged units use sustained flight');
  if(!ready(u) || (!flying.has(state) && state!==A.GROUNDED))throw Error('Invalid flight transition');
  if(!Number.isFinite(height))throw Error('Invalid altitude');
  u.state=state;
  u.height=flying.has(state)?Math.max(0,height):0;
}
export function intercept(a,b,now,{reach=1.16,verticalReach=1.14,duration=680,cooldown=4300}={}){
  if(a.role!==Roles.HYBRID || !ready(a) || !isAirborne(b) || b.alive===false ||
     b.state!==A.DIVING || now<b.immuneUntil || now<a.readyAt ||
     !canHit(a,b,{range:reach,verticalReach}))return false;
  a.readyAt=now+cooldown;
  b.state=A.GRAPPLED;
  b.grappledBy=a.name;
  b.stateUntil=now+duration;
  return true;
}
// Anchor both bodies to a common trajectory after contact. The flier
// drops under acceleration. Both sets of feet reach the court together.
export function bindPair(a,b,now){
  const start={ax:a.x,az:a.z,bx:b.x,bz:b.z,ah:a.height,bh:b.height};
  const duration=b.stateUntil-now;
  return clock=>{
    const t=Math.min(1,Math.max(0,(clock-now)/duration));
    if(t===0){
      a.x=start.ax;a.z=start.az;a.height=start.ah;
      b.x=start.bx;b.z=start.bz;b.height=start.bh;
      return;
    }
    const pull=t*t,spin=(a.name==='Garuda'?1.04:a.name==='Anzu'?.38:.74)*t;
    const midX=(start.ax+start.bx)/2-.32*Math.sin(t*Math.PI);
    const midZ=(start.az+start.bz)/2+.32*t;
    const dx=(start.ax-start.bx)/2,dz=(start.az-start.bz)/2;
    const x=dx*Math.cos(spin)-dz*Math.sin(spin),z=dz*Math.cos(spin)+dx*Math.sin(spin);
    a.x=midX+x;a.z=midZ+z;b.x=midX-x;b.z=midZ-z;
    a.height=t===1?0:start.ah*(1-pull)+.1*Math.sin(t*Math.PI);
    b.height=t===1?0:start.bh*(1-pull)+.08*Math.sin(t*Math.PI);
  };
}
export function tickGrounding(u,now,{staggerDuration=1280,recovery=650,protection=2300}={}){
  if(now<u.stateUntil)return null;
  if(u.state===A.GRAPPLED){
    u.state=A.STAGGERED;u.height=0;u.grappledBy=null;
    u.stateUntil+=staggerDuration;
    return 'slam';
  }
  if(u.state===A.STAGGERED){
    u.state=A.RECOVERING;u.stateUntil+=recovery;
    return 'recover';
  }
  if(u.state===A.RECOVERING){
    u.state=A.GROUNDED;u.immuneUntil=u.stateUntil+protection;
    return 'release';
  }
  return null;
}
export function orbitGround(unit,center,angle,radius=1.4){
  if(unit.role!==Roles.ORBIT)throw Error('Ground orbit requires orbit role');
  unit.x=center.x+Math.cos(angle)*radius;
  unit.z=center.z+Math.sin(angle)*radius;
  unit.height=0;unit.state=A.GROUNDED;
  return unit;
}
