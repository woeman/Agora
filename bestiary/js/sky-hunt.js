// Choreography only. The simulator has already decided who connects,
// misses or evades. All curves use board time, including variable playback.
import {Euler, Quaternion} from 'three';

export const hunter=id=>id==='roc'||id==='huma'||id==='simurgh';
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const ramp=(a,b,t)=>ease((t-a)/(b-a));
const beat=(a,b,c,d,t)=>ramp(a,b,t)*(1-ramp(c,d,t));
const angles=new Euler(),rotation=new Quaternion();
function pose(node,w,x,y=0,z=0){
  node.quaternion.slerp(rotation.setFromEuler(angles.set(x,y,z)),w);
}

// Reserve the opening of Elephant Hunter for the glide. The target and
// impact clock remain live throughout the stoop.
export const stoopStart=.39;
export function pursuit(f,s){
  const t=s.t/s.delay;
  if(f.cid==='roc' && !s.ranged && !s.meet)
    return ramp(s.special?stoopStart:.19,1,t);
  return ramp(s.meet?0:.015,s.delay,s.t);
}

// A successful return strike turns a pass into a short talon lock. Both
// bodies turn about their shared midpoint, then peel off on opposite arcs.
export function bindPass(a,b,landed){
  const x=a.air.strike,y=b.air.strike;
  if(x.target!==b || y?.target!==a || !x.meet || !y.meet)return;
  x.connects=landed;
  y.struck=landed;
  if(!x.paired||x.grip||!x.connects||!y.connects)return;
  const spiral=x.twist;
  for(const s of [x,y]){
    s.grip=true;
    s.hold+=spiral?.16:.065;
    s.lock=s.t;
  }
}

export function passArc(f,s,p){
  const t=s.t,h=s.delay,after=t-s.hold;
  const enter=ramp(0,h,t),away=ramp(0,.74,after);
  const stroke=Math.sin(Math.PI*enter);
  const pull=Math.sin(Math.PI*away);
  const side=s.hand;
  // Huma's feet hang much higher on the rig than Roc's. Line up the
  // breasts for a hit, then fall back out of the attacker's way.
  const lift=f.cid==='huma'?-.28:f.cid==='roc'?.14:0;
  const high=s.leading && s.twist;
  let height=lift*enter*(1-away)+(high?.42:.08)*stroke;
  let across=side*(high?.08:.37)*stroke;
  const breakaway=beat(0,.14,.22,.74,after);
  let outward=(s.struck?.33:.11)*breakaway;
  if(s.grip && s.paired){
    const k=ramp(Math.max(s.lock,h),s.hold+.105,t)*(1-away);
    const angle=k*(s.twist?1.45:.57);
    across+=side*s.radius*Math.sin(angle);
    outward+=s.radius*(Math.cos(angle)-1);
    height-=(s.twist?.51:.13)*k;
    s.turn=side*angle;
  }
  // Keep lateral momentum through the break. The struck champion drops
  // first, then catches itself with an asymmetric stroke.
  across+=side*(s.struck?.82:.52)*pull;
  height+=.19*pull-(s.struck?.32:.06)*breakaway;
  const dx=Math.sin(s.bearing),dz=Math.cos(s.bearing);
  p.x+=across*dz-outward*dx;
  p.z-=across*dx+outward*dz;
  p.y=Math.max(.93,p.y+height);
}

// No additional dodge roll is sampled. The renderer supplies an existing
// dodge event, not a miss by the attacker. Start banking before contact.
export function evade(f,delay){
  const a=f?.air;
  if(f?.cid!=='huma'||!a||a.slip||f.dead||f.unit?.stun>0)return;
  a.slip={age:0,delay,sign:a.side};
}

export function slipstream(a,dt){
  const slip=a.slip;
  if(!slip)return;
  const t=(slip.age+=dt),h=slip.delay;
  if(t>=h+.41){a.slip=null;return}
  const q=beat(Math.max(0,h-.30),h,h+.025,h+.41,t);
  const width=a.strike?.connects ? .15 : a.strike?.paired ? 1.15 : .62;
  const yaw=a.strike?.bearing??a.yaw;
  a.point.x+=Math.cos(yaw)*slip.sign*q*width;
  a.point.z-=Math.sin(yaw)*slip.sign*q*width;
  a.point.y+=q*.16;
  slip.roll=q*slip.sign;
}

// All three rigs use +Z forward. Pose the feather chains in local space
// after the mixer, then let restoreWings put the sampled clip back.
export function huntPose(f,a,weight,dt){
  const s=a.strike,roc=f.cid==='roc',huma=f.cid==='huma';
  const t=s?.t||0,hit=s?.delay||1,u=t/hit;
  const after=t-(s?.hold??hit);
  const attacking=!!s;
  const ground=roc && attacking && !s.meet && !s.ranged;
  const begin=s?.special?stoopStart:.19;
  const fold=ground?beat(begin-.06,begin+.18,.77,.975,u):0;
  const drop=ground?beat(begin,begin+.20,.71,.99,u):0;
  const strike=attacking?ramp(.69,.98,u)*(1-ramp(.035,.31,after)):0;
  const recovery=attacking?beat(.025,.17,.23,.58,after):0;
  const lead=attacking?beat(0,.28,.74,1,u):0;
  const slip=a.slip?.roll||0;
  const rake=s?.meet?strike:0;
  const check=s?.struck?recovery:0;
  const sign=s?.hand??a.side;
  const bank=huma?.69:roc?.24:.48;
  const cast=f.acts?.cast?.isRunning();
  // A long, flat, noiseless stretch punctuated by a single correction.
  // Don't start a correction while the bird is sighting its next target.
  const drift=roc?beat(3.96,4.28,4.54,4.88,(a.age-1)%5.3):0;
  const ready=f.unit.target?.alive && f.unit.cd<.52;
  const soar=roc?1-(ready||attacking?0:drift):0;
  const aim=attacking || ready;
  a.lockOn=(a.lockOn||0)+((aim?1:0)-(a.lockOn||0))*(1-Math.exp(-dt*11));
  const steady=weight*soar;
  const action=weight*Math.max(lead,strike,Math.abs(slip),recovery);
  if(!action&&!steady&&!a.lockOn)return;
  // Tilt about the breast rather than the tile. Authored full spins take
  // priority over the extra bank, including during the two support casts.
  const spin=!roc && (cast||f.acts?.attack4?.isRunning());
  const tilt=sign*(bank*lead-(s?.struck?.92:.43)*recovery);
  const roll=spin?0:tilt+slip*1.43;
  const release=weight*(1-ramp(.18,.51,after));
  if(ground){
    const pitch=.085+(s.special?1.03:.75)*drop-.41*strike-.19*recovery;
    f.body.rotation.x+=(pitch-f.body.rotation.x)*release;
  }
  if(a.neck){
    const neck=a.neck.node;
    const delta=(a.bearing??a.yaw)-a.yaw;
    const look=attacking?Math.max(-.48,Math.min(.48,Math.atan2(Math.sin(delta),Math.cos(delta)))):0;
    neck.rotateY(weight*look*lead);
    neck.rotateX(weight*(a.lockOn*(roc?.24:.14)-.32*drop-.12*strike));
  }
  for(const {node,base} of a.joints){
    base.copy(node.quaternion);
    if(node.name==='body'){
      if(ground)pose(node,release,0);
      node.rotateZ(roll*weight);
      node.rotateX(weight*(-.31*rake+.13*check));
    }else if(node.name==='chest'){
      node.rotateX(weight*(.12*lead-.15*strike+.16*check));
    }else if(node.name==='tail0'){
      node.rotateY(weight*(-.48*roll+(roc?0:.21*sign*lead)));
      node.rotateX(weight*(.18*fold-.24*strike+.24*recovery));
    }else if(node.name.startsWith('thigh')){
      const leg=.4*fold-(roc?.67:.54)*strike;
      pose(node,Math.max(action,steady),leg);
    }else if(node.name.startsWith('talon')){
      pose(node,Math.max(action,steady),-.1*fold-.18*strike,node.name.endsWith('L')?.09:-.09);
    }
  }
  a.braced=true;
  for(const {node,s:side,i} of a.stroke){
    const twist=side*sign;
    let sweep,flap;
    if(roc){
      sweep=-.11+.72*fold+.11*strike+.09*lead*(s?.meet?1:0);
      flap=-.32+.4*fold+.47*strike-.19*recovery+.12*twist*check;
    }else if(huma){
      sweep=-.09+.4*Math.abs(slip)+.18*lead;
      flap=-.32+.14*Math.abs(slip)+(.5-.34*Math.abs(slip))*strike+.16*twist*lead+.21*twist*check;
    }else{
      sweep=-.14+.14*lead;
      flap=.45-.43*lead+.06*strike+.13*twist*check;
    }
    pose(node,Math.max(action,steady),0,side*sweep/i,side*flap/i);
  }
}
