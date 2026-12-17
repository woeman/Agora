// Local flight decisions for the three pure flyers. World units and seconds.
// Heading is measured from +Z. Nothing here depends on the spectator camera.
const {abs,atan2,cos,hypot,max,min,PI,sin,sqrt}=Math;
const clamp=x=>max(0,min(1,x));
const limit=(x,b)=>max(-b,min(b,x));
const wrap=x=>atan2(sin(x),cos(x));
const dist=(u,v)=>hypot(u.x-v.x,u.z-v.z);
const bearing=(u,v)=>atan2(v.x-u.x,v.z-u.z);
const ahead=(u,h,d)=>({x:u.x+sin(h)*d,z:u.z+cos(h)*d});
const span={roc:1.38,simurgh:1.08,huma:.91};
const width=u=>span[u.cid]*(1-.35*u.fold);
const airborne=u=>u.alive&&u.height>.58;

// Keep an independent pilot out of the corridor between two challengers.
// Include a bird sprinting into takeoff. An intercepted flyer has no choice
// of route, so the challengers need to wait or pick an open opponent.
export function openLane(u,v,birds){
  const x=v.x-u.x,z=v.z-u.z,d=x*x+z*z;
  for(const b of birds){
    if(b===u||b===v||!b.alive||(!airborne(b)&&!['rise','run'].includes(b.air.mode)))continue;
    for(const t of [0,.22]){
      const p=ahead(b,b.yaw,t*min(8,b.air.speed));
      const dx=p.x-u.x,dz=p.z-u.z,f=(dx*x+dz*z)/max(d,.01);
      if(f>0&&f<1&&hypot(dx-f*x,dz-f*z)<width(b)+1.1)return false;
    }
  }
  return true;
}

// Search from the expected end of the recoil. A single radial retreat can
// run out of court at the rim. Score both exits together so the victor's
// turn cannot carry it straight down the other bird's escape lane.
function exits(u,v,units){
  const a=u.air,away=bearing(v,u),out=[];
  const start=ahead(u,a.push,a.lead<0?2.35:a.lead?.88:1.24);
  for(let i=-8;i<=8;i++){
    const yaw=away+i*PI/12;
    const end=ahead(start,yaw,a.lead<0?3.92:4.86),mid=ahead(start,yaw,2.5);
    let score=cos(yaw-away)*1.55-5*max(0,hypot(end.x,end.z)-5.04);
    for(const p of units){
      if(p===u||p===v||p.role!=='pure'||!airborne(p))continue;
      const future=ahead(p,p.yaw,min(p.air.speed,5)*.38);
      score-=max(0,3.8-dist(mid,future))+max(0,3.5-dist(end,future));
    }
    out.push({yaw,end,score});
  }
  return out;
}
export function split(a,b,units){
  const left=exits(a,b,units),right=exits(b,a,units);
  let best=-Infinity;
  for(const l of left)for(const r of right){
    const score=l.score+r.score+.48*min(8.6,dist(l.end,r.end))-.49*cos(l.yaw-r.yaw);
    // A mirrored split can score identically. Ignore floating-point
    // noise so the same seed picks the same shoulder across engines.
    if(score>best+1e-8){
      best=score;
      a.air.exit=l.yaw;b.air.exit=r.yaw;
    }
  }
}

const duelling=(u,v)=>u.air.mode==='meet'&&v.air.mode==='meet'&&u.target===v.name&&v.target===u.name;
const recoiling=(u,v,now)=>u.air.mode==='peel'&&u.air.rival===v.name&&now-u.air.since<240;
// A diving bird must still be able to reach an opponent on the ground.
const lowPass=(u,v)=>u.air.mode==='dive'&&u.target===v.name&&!airborne(v)&&v.air.mode!=='rise';
function clearToClose(u,v,now){
  return duelling(u,v)||recoiling(u,v,now)||recoiling(v,u,now)||lowPass(u,v)||lowPass(v,u);
}

// The planned step gives warning even on the very first tick of a charge.
// Predict closest approach in relative space, including vertical motion.
function crossing(u,v){
  const x=u.x-v.x,z=u.z-v.z,y=u.height-v.height;
  const dx=u.air.vx-v.air.vx,dz=u.air.vz-v.air.vz,dy=u.air.vy-v.air.vy;
  const speed2=dx*dx+dz*dz+dy*dy;
  const t=min(.64,max(0,-(x*dx+z*dz+y*dy)/max(.01,speed2)));
  const px=x+t*dx,pz=z+t*dz,py=y+t*dy;
  const gap=hypot(px,pz,py*1.36);
  const room=width(u)+width(v)+.94;
  const risk=clamp((room+.55-gap)/1.55)*(1-.62*t/.64);
  // Choose opposite shoulders on a head-on approach. The relative velocity
  // reverses for the other pilot, so both agree on the side to pass.
  const normal=hypot(px,pz)>.42||hypot(dx,dz)<.3?atan2(px,pz):atan2(dz,-dx);
  return {v,risk,normal};
}

function steer(u,{now,dt,emit}){
  const a=u.air,p=a.obstacle,canTurn=a.mode==='cruise'&&u.stun<=0;
  if(canTurn&&p&&p.risk>.10){
    const last=a.dodge;
    const same=last?.v===p.v&&last.until>now;
    // Hold the chosen shoulder through near-zero crossing angles. Don't
    // reverse the bank every time a wingbeat changes the projected miss.
    const normal=same?last.normal+limit(wrap(p.normal-last.normal),dt*2.7):p.normal;
    a.dodge={normal,v:p.v,until:now+240,risk:max(p.risk,same?last.risk-dt*2.6:0)};
    if(p.risk>.44&&p.v.side!==u.side&&now>=(a.alertAt??0)){
      emit('evade',u,p.v);a.alertAt=now+1350;
    }
  }
  const pass=a.dodge;
  if(!canTurn||!pass||!pass.v.alive||pass.until<=now)a.dodge=null;
  const danger=a.dodge?pass.risk*clamp((pass.until-now)/185):0;
  u.avoid+=limit(danger-u.avoid,dt*(danger>u.avoid?7:3.9));
  if(danger>0){
    // Retain forward airspeed when a threat interrupts the turn onto a
    // ground target. An aiming bird must never swivel in place to evade.
    const d=max(2.75,hypot(a.vx,a.vz))*dt;
    // At the rim the open side is along the tangent. Blend the pilot's
    // ordinary turn and avoidance bank once, so they cannot cancel out
    // for a whole second with the beak pointed out of bounds.
    const rim=clamp((hypot(a.x,a.z)-5.05)/1.12);
    const radial=atan2(a.x,a.z),lateral=wrap(a.yaw-radial);
    const side=abs(lateral)>.14?Math.sign(lateral):-a.hand;
    let normal=pass.normal;
    if(rim>0&&abs(lateral)<1.72)
      normal+=wrap(radial+side*1.92-normal)*rim;
    const correction=limit(wrap(normal-a.yaw),dt*6.4);
    const weight=max(rim,min(1,danger*1.86));
    const turn=wrap(u.yaw-a.yaw)*(1-weight)+correction*weight;
    u.yaw=a.yaw+turn;
    u.x=a.x+d*sin(u.yaw);u.z=a.z+d*cos(u.yaw);
    const up=pass.v.air.mode!=='cruise'||a.altitude>pass.v.air.altitude;
    const h=a.altitude+(up?.98:-.64)*danger;
    u.height+=limit(h-u.height,dt*3.6*danger);
    u.bank=a.bank+limit(limit(-.108*turn/dt,.79)-a.bank,dt*8.6);
  }
  // Eye line is independent of attack targeting. Retain peripheral vision
  // of the nearest enemy even when yielding to an ally or hunting below.
  const v=a.focus;
  const awake=v&&airborne(u)&&u.stun<=0&&a.mode!=='dive';
  const rel=awake?wrap(bearing(u,v)-u.yaw):0;
  const attention=a.mode==='cruise'?1-.82*u.stream:1;
  const yaw=awake?sin(rel)*(1+max(0,-cos(rel))*.66)*attention:0;
  const pitch=awake?atan2(v.height-u.height,dist(u,v))*1.55:0;
  u.watch+=limit(limit(yaw,1)-u.watch,dt*7.5);
  u.watchPitch+=limit(limit(pitch,1)-u.watchPitch,dt*5.5);
}

function mobility(u){
  if(u.stun>0)return 0;
  switch(u.air.mode){
    case 'cruise':return 1;
    case 'rise':return .64;
    case 'peel':return .51;
    case 'run':return .48;
    case 'meet':return .28;
    case 'dive':return .18;
    default:return 0; // a grapple or a grounded body
  }
}

// Last line of defence for a third bird cutting through a duel, opposite
// stoops, or a sudden launch. Resolve the proposed step on the original
// side of the separating plane, so even fast wings cannot swap places.
export function separateFlight(u,v,now){
  if(!u.alive||!v.alive)return;
  const a=u.air,b=v.air,mu=mobility(u),mv=mobility(v);
  if(!(mu+mv))return;
  // Reserve room *before* flight levels converge. Otherwise a bird
  // launching underneath a stoop can unfold right through its opponent.
  const dy=u.height-v.height;
  const rising=q=>q.air.mode==='rise'||(q.air.mode==='run'&&now-q.air.since>=200);
  const under=u.height<v.height?u:v;
  const h=rising(under)?max(0,abs(dy)-1.85):
    max(0,min(abs(dy),abs(dy)+Math.sign(dy)*(a.vy-b.vy)*.085));
  if(h>=2.28)return;
  const lift=q=>rising(q)?1:clamp(q.height/.78);
  const extension=min(lift(u),lift(v));
  const wings=(width(u)+width(v)+.44)*extension;
  const radius=max(sqrt(max(0,1.94**2-h*h)),wings*(1-clamp((h-.55)/1.73)));
  const x=a.x-b.x,z=a.z-b.z,d=hypot(x,z);
  const nx=d?x/d:1,nz=d?z/d:0;
  const gap=(u.x-v.x)*nx+(u.z-v.z)*nz;
  // At takeoff, grow clearance progressively out of the ground footprint.
  const floor=airborne(u)&&airborne(v)?sqrt(max(0,1.68**2-dy*dy)):0;
  const push=min(radius,max(d+.31,floor))-gap;
  if(push<=0)return;
  const k=push/(mu+mv);
  u.x+=nx*k*mu;u.z+=nz*k*mu;
  v.x-=nx*k*mv;v.z-=nz*k*mv;
}

export function navigate(birds,ctx){
  const {dt,now}=ctx,live=birds.filter(u=>u.alive);
  for(const u of live){
    const a=u.air;
    a.vx=(u.x-a.x)/dt;a.vz=(u.z-a.z)/dt;a.vy=(u.height-a.y)/dt;
    a.obstacle=null;
    let score=Infinity,focus=null;
    for(const v of live){
      if(v===u||v.side===u.side||!airborne(v))continue;
      const weight=dist(u,v)+(v===a.focus?-.64:0);
      if(weight<score){score=weight;focus=v}
    }
    a.focus=focus;
  }
  const pairs=[];
  const launching=u=>u.air.mode==='rise'||(u.air.mode==='run'&&now-u.air.since>=160);
  for(const u of live)for(const v of live){
    if(u===v||clearToClose(u,v,now))continue;
    if((!airborne(u)&&!launching(u))||(!airborne(v)&&!launching(v)))continue;
    if(u.slot<v.slot)pairs.push([u,v]);
    if(!airborne(u)||(!airborne(v)&&v.air.mode!=='rise'))continue;
    const p=crossing(u,v);
    if(p.risk>(u.air.obstacle?.risk??0))u.air.obstacle=p;
    if(p.risk>.24&&u.side!==v.side&&p===u.air.obstacle)u.air.focus=v;
  }
  for(const u of live)steer(u,ctx);
  return pairs;
}
