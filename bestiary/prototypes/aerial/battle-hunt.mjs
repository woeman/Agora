// Ground hunters move by steering relative to their prey. No waypoint,
// target, impact time or winner is scheduled before the fight.
const {hypot, sin, cos, atan2, min, max} = Math;
const clamp=(x,lo=0,hi=1)=>min(hi,max(lo,x));
function ease(x,lo,hi){
  const f=clamp((x-lo)/(hi-lo));
  return f*f*(3-2*f);
}
function heading(x,z){
  const d=hypot(x,z)||1;
  return {x:x/d,z:z/d};
}
function enter(h,phase,now){
  h.phase=phase;h.since=now;
}
function start(ctx){
  return {phase:'circle',since:ctx.now,last:ctx.now,hand:ctx.random()<.5?1:-1,
    reconsider:0,nextCut:0,cut:1,vx:0,vz:0};
}

// Rank the two available flanks before committing to the pass. Prefer
// open ground to running into the rail or into a cluster of defenders.
function lane(ctx,u,v,n,hand){
  let score=0;
  for(const f of [-1,1.6]){
    const x=v.x+n.x*f+hand*n.z*1.3,z=v.z+n.z*f-hand*n.x*1.3;
    score+=max(0,hypot(x,z)-6.25)*2;
    for(const other of ctx.units){
      if(other===u||other===v||!other.alive||other.height>.8)continue;
      score+=max(0,1.6-hypot(x-other.x,z-other.z));
    }
  }
  return score;
}

// Return an inward-biased tangent near the rim. Filter the desired velocity
// so Peri's glide does not kink when she switches targets.
function drift(ctx,u,h,n,radial,tangent,speed,glide){
  const d=hypot(u.x,u.z);
  const rim=ease(d,5.1,7.1);
  const dir=heading(n.x*radial+n.z*tangent*h.hand-rim*u.x*.33,
                    n.z*radial-n.x*tangent*h.hand-rim*u.z*.33);
  const k=min(1,ctx.dt*(glide?5.4:u.name==='Mushussu'?17:11));
  h.vx+=(speed*dir.x-h.vx)*k;h.vz+=(speed*dir.z-h.vz)*k;
  ctx.move(u,u.x+h.vx,u.z+h.vz,hypot(h.vx,h.vz));
}

function glide(ctx,u,h,v,n,d){
  const range=u.range*1.55;
  const radius=max(2.25,Math.sqrt(max(0,range**2-v.height**2))-.85);
  drift(ctx,u,h,n,clamp((d-radius)*1.1,-1.6,2.4),.93,d>range?3.3:2.46,true);
  ctx.face(u,v,6);
  u.bank=.085*h.hand*sin(ctx.now*.002);
  if(u.cd<=0&&hypot(ctx.dist(u,v),v.height)<=range-.12){
    ctx.setClip(u,'cast',670);
    ctx.strike(u,v,'spell',{ranged:true,range,travel:280});
  }
}

// A somersault spends the hunter's existing momentum. Require a clear
// landing and a near-forward lane, then commit through a ballistic arc.
// It is a manoeuvre, not a dodge. The fighter can still take damage.
function tryVault(ctx,u,h){
  const cat=u.name==='Manticore';
  if(u.speed<(cat?3.75:5.8)||ctx.now<u.vaultAt||ctx.random()>.27)return false;
  const span=cat?560:480;
  const length=clamp(u.speed*(span/1000),cat?3.2:3.55,cat?4.5:4.8);
  const start=ctx.random()<.5?-1:1;
  for(const aim of [0,.39*start,-.39*start]){
    const angle=u.yaw+aim;
    const endX=u.x+length*sin(angle),endZ=u.z+length*cos(angle);
    if(hypot(endX,endZ)>6.6)continue;
    if(ctx.units.some(v=>v!==u&&v.alive&&v.height<1.5&&hypot(v.x-endX,v.z-endZ)<1.48))continue;
    const bend=(endX*cos(angle)-endZ*sin(angle))>0?-1:1;
    h.jump={span,angle,length,bend,peak:cat?1.38:1.16};
    u.vaultAt=ctx.now+7800+ctx.random()*4600;
    enter(h,'vault',ctx.now);
    ctx.emit('vault',u,u);
    return true;
  }
  return false;
}
function vault(ctx,u,h){
  const {span,angle,length,bend,peak}=h.jump;
  const t=clamp((ctx.now-h.since)/span);
  const yaw=angle+bend*.24*(2*t-1);
  const travel=length*ctx.dt*1000/span;
  if(t>0)ctx.move(u,u.x+sin(yaw),u.z+cos(yaw),travel/ctx.dt);
  u.flip=t;
  u.arc=4*peak*t*(1-t);
  u.swipe=u.stalk=u.turnHead=u.brace=u.pounce=u.surge=0;
  if(t===1){
    enter(h,'circle',ctx.now);
    h.reconsider=0;
    h.vx=sin(yaw)*length*1000/span;
    h.vz=cos(yaw)*length*1000/span;
  }
}

// Keep the leg phase tied to actual signed travel. Mušḫuššu faces the
// opponent while retreating, so its gait naturally reverses.
function gait(ctx,u,v,dx,dz){
  const cat=u.name==='Manticore',yaw=u.yaw;
  const speed=hypot(dx,dz)/ctx.dt;
  const sight=atan2(v.x-u.x,v.z-u.z);
  const back=!cat&&u.hunt.phase==='clear';
  if(u.hunt.phase==='vault'&&!u.flip)return;
  if(speed<.5||back||u.hunt.phase==='watch')ctx.face(u,v,cat?9:15);
  else ctx.face(u,{x:u.x+dx,z:u.z+dz},cat?9:16);
  u.speed=speed;u.run=ease(speed,.08,1.8);u.bound=ease(speed,2.35,5);
  const len=cat?1.28+.9*u.bound:1.04+.80*u.bound;
  u.stride+=(dx*sin(u.yaw)+dz*cos(u.yaw))/len;
  if(!u.flip)u.look+=.46*(clamp(sin(sight-u.yaw),-.68,.68)-u.look);
  const roll=.16*u.run*Math.tanh(sin(u.yaw-yaw)*2.8);
  u.bank+=.35*(roll-u.bank);
}

function hunt(ctx,u,h,v,n,d){
  const {now}=ctx,cat=u.name==='Manticore';
  // A long muzzle and an extended paw can meet the near side of a
  // creature. Neither the tail nor the stinger extends melee range.
  const reach=v.bodyRadius?2.24:1.27+v.radius;
  const gap=d-reach;
  const low=v.height<=.55;
  u.brace=u.stalk=u.pounce=u.surge=u.arc=u.flip=u.swipe=u.turnHead=0;
  u.vaultAt??=ctx.now+1450+ctx.random()*2300;
  if(h.phase==='vault'){vault(ctx,u,h);return}
  if((h.phase==='circle'||(cat&&h.phase==='clear'&&now-h.since>=320))&&
    tryVault(ctx,u,h)){vault(ctx,u,h);return}

  if(h.phase==='circle'){
    // Several short radial cuts for the serpent, a sweeping arc for the lion.
    // Against an all-air team they track the low pass and wait for a landing.
    if(now>=h.nextCut){
      h.cut*=-1;
      h.nextCut=now+(cat?280:125)+ctx.random()*(cat?175:210);
      if(!cat){
        // Cut hard toward and away from the prey. Reverse the orbit
        // only when a feint has room, preserving the wider sprints.
        if(gap>1.5&&ctx.random()<.23)h.hand*=-1;
        h.dash=8.3+ctx.random()*3.2;
      }
    }
    const urgent=low&&(gap<.30||v.state==='staggered'||v.state==='recovering');
    if(low&&gap<(cat?2.73:3.32)&&u.cd<(cat?.56:.31)&&(urgent||now-h.since>(cat?340:250))){
      enter(h,'watch',now);
      h.wait=cat?460+ctx.random()*310:185+ctx.random()*188;
      h.vx=h.vz=0;
    }else{
      const side=cat?.9:1.32;
      const attraction=low?gap-1.68:d-1.7;
      const radial=clamp(attraction,-1.54,2.52)+(cat?0:h.cut*1.62);
      drift(ctx,u,h,n,radial,side,cat?4.78:h.dash,false);
    }
  }
  if(h.phase==='watch'){
    const elapsed=now-h.since;
    u.brace=1;
    u.stalk=ease(elapsed,0,min(360,h.wait*.7));
    // A pin or a rival closing to arm's length can shorten the wait.
    if(!low||gap>3.52){
      enter(h,'circle',now);
      h.reconsider=0;
    }else if(u.cd<=0&&elapsed>=(gap<.30||v.state==='staggered'?120:h.wait)){
      enter(h,'rush',now);
      if(cat&&lane(ctx,u,v,n,h.hand)>lane(ctx,u,v,n,-h.hand)+.1)h.hand*=-1;
      if(cat)u.paw=-h.hand;
      h.launch=now;
      h.coil=u.stalk;
      ctx.setClip(u,'attack',660);
      ctx.emit('spring',u,u);
    }
  }
  if(h.phase==='rush'){
    const elapsed=now-h.since;
    // Offset the lion's approach to leave the shoulder free for the
    // follow-through. The serpent strikes along the direct line.
    const side=cat?1.12*h.hand:0;
    const advance=d+(cat?.38:0);
    const dir=heading(n.x*advance+n.z*side,n.z*advance-n.x*side);
    const speed=(cat?10.8:14.6)*(.50+.50*ease(elapsed,0,cat?165:102));
    const travel=cat?speed:min(speed,max(0,gap+.04)/ctx.dt);
    ctx.move(u,u.x+dir.x,u.z+dir.z,travel);
    const contact=low&&ctx.dist(u,v)<=reach;
    // Validate the original target again. A turn, a takeoff or a stun
    // can spoil the attack after all the winding up has already happened.
    if((contact&&elapsed>=80)||!low||elapsed>=490){
      if(contact)ctx.strike(u,v,cat?'rake':'snap',{range:reach,vertical:.55});
      else u.cd=max(u.cd,.27);
      const sideStep=cat?0:(.58+ctx.random()*.74)*h.hand;
      h.out=cat?dir:heading(-dir.x+sideStep*dir.z,-dir.z-sideStep*dir.x);
      h.exit={x:v.x,z:v.z};
      h.landed=now;
      enter(h,'clear',now);
    }
  }else if(h.phase==='clear'){
    const elapsed=now-h.since,span=cat?520:320;
    const speed=(cat?10.75:12.45)*(1-.83*ease(elapsed,span*.39,span));
    ctx.move(u,u.x+h.out.x,u.z+h.out.z,speed);
    if(elapsed>=span){
      enter(h,'circle',now);
      h.reconsider=0;
      h.vx=cat?h.out.x*speed:0;h.vz=cat?h.out.z*speed:0;
    }
  }
  if(h.phase==='rush'||h.phase==='clear'){
    const elapsed=now-h.launch;
    const release=h.phase==='clear'?now-h.landed:0;
    u.stalk=h.coil*(1-ease(elapsed,0,154));
    u.pounce=ease(elapsed+ctx.dt*1000,0,140)*(1-ease(release,20,cat?258:171));
    if(cat){
      u.swipe=ease(elapsed+40,0,120)*(1-ease(release,30,290));
      u.turnHead=u.paw*ease(elapsed,0,130)*(.26+.74*ease(release,0,135))*(1-ease(release,215,487));
    }
    u.surge=u.pounce;
    u.arc=(cat?.30:.17)*ease(elapsed,0,190)*(1-ease(release,0,cat?198:100));
  }
}

export function advanceHunt(ctx,u){
  const {now}=ctx;
  // A skipped turn means another action took control (stun, casting).
  // Never resume an interrupted rush at its old impact point.
  if(!u.hunt||now-u.hunt.last>ctx.dt*1500)u.hunt=start(ctx);
  const h=u.hunt,peri=u.name==='Peri';
  h.last=now;
  const foes=ctx.foes(u).filter(v=>v.state!=='grappled');
  let v=foes.find(b=>b.name===u.target);
  // A killing blow cannot erase the committed follow-through. Keep the
  // strike point only as a gaze reference until the hunter is clear.
  if(!v&&h.phase==='vault'){
    v={x:u.x+sin(u.yaw),z:u.z+cos(u.yaw)};
    u.target=null;
  }else if(!v&&h.phase==='clear'){
    v=h.exit;
    u.target=null;
  }else if(!v||(now>=h.reconsider&&h.phase==='circle')){
    const low=foes.filter(b=>b.height<=.55);
    if(!v)enter(h,'circle',now);
    v=ctx.choose(u,!peri&&low.length?low:foes);
    u.target=v?.name??null;
    h.reconsider=now+380+ctx.random()*195;
  }
  if(!v){
    u.run=u.speed=u.bank=u.stalk=u.pounce=u.surge=u.arc=u.bound=u.brace=u.flip=u.swipe=u.turnHead=0;
    return;
  }
  const {x,z}=u,n=heading(v.x-x,v.z-z),d=ctx.dist(u,v);
  if(peri)glide(ctx,u,h,v,n,d);
  else{
    hunt(ctx,u,h,v,n,d);
    gait(ctx,u,v,u.x-x,u.z-z);
  }
}
