// Visual positions are independent of the simulation's tile and its RNG.
// Keep the pedestal in place and move only the figure above it.
import * as T from 'three';
import {hunter,stoopStart,pursuit,passArc,bindPass,slipstream,huntPose} from './sky-hunt.js';
import {prismWake} from './prism-wake.js';
import {orbit,flights} from './sky-paths.js';
import {byId,isSkyborne} from './data.js';
import {moveOf} from './formation.js';
import {fallTime} from './signatures.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{const k=clamp(x);return k*k*(3-2*k)};
const phase=(a,b,t)=>ease((t-a)/(b-a));
// Integrate a short push and a longer coast. Speed peaks one fifth of
// the way through the stroke, with no position jump at either end.
function pushOff(start,end,beat){
  const t=clamp((beat-start)/(end-start));
  return t<.2 ? t*t/.2 : 1-(1-t)*(1-t)/.8;
}
const tau=2*Math.PI;
const hues={roc:0xff8b25,huma:0xb465ff,simurgh:0x3affe2,anzu:0xffb934,peri:0xffd5ab,pazuzu:0xb4e383,garuda:0xff8a42,bennu:0xffb27a,sasabonsam:0xe0644a};
const origin=new T.Vector3(), aim=new T.Vector3(), over=new T.Vector3();
export const winged=f=>!!byId[f?.cid]?.kinds.includes('winged');

// Lamassu travels with the flock but retains Guardian targeting and its gate.
export const airborne=f=>f?.cid!=='anzu' && isSkyborne(byId[f?.cid]);

export function airPoint(f,out=new T.Vector3(),height=.48){
  out.copy(f.g.position);
  if(f.air){
    out.copy(f.body.position).applyQuaternion(f.g.quaternion).add(f.g.position);
    out.y+=height*f.size;
  }else{
    // A champion on the ground still moves over its cell (lunges, footwork, staggers): its bar, label and the
    // blows aimed at it follow the body across the floor, not the empty middle of the cell (Will, Dec 18).
    if(f.body){over.set(f.body.position.x,0,f.body.position.z).applyQuaternion(f.g.quaternion);out.x+=over.x;out.z+=over.z;}
    out.y+=height*f.size;
  }
  return out;
}

// How far the flier's body is from where it stands on the cell it holds.
const gapAt=new T.Vector3();
export function airGap(f){
  if(!f?.air||!f.body)return 0;
  f.body.getWorldPosition(gapAt);
  return Math.hypot(gapAt.x-f.g.position.x,gapAt.y-f.g.position.y-.1,gapAt.z-f.g.position.z);
}
// Seconds a flier takes to come down to its cell once meetGround calls it.
export const MEET_TIME=.34;

function ensure(f){
  if(f.air)return f.air;
  const seed=((Number(f.unit?.uid)||1)*.61803398875%1)*tau;
  const side=f.side==='A'?1:-1;
  // Pick a launch position behind the line, on the flier's own half.
  // Different rows in a column fan out without using simulation RNG.
  const {x:liftX,z:liftZ}=f.g.position;
  const spread=(side*liftZ-2.25)*.44+.17*Math.sin(seed);
  const roc=f.cid==='roc',hunts=hunter(f.cid);
  let entry;
  if(roc){
    // Enter the rear straight backwards, aligned with the deployment file.
    const x=Math.max(-3.8,Math.min(3.8,liftX*1.13+spread));
    entry=side*Math.acos(x/(flights.roc[1]*1.33));
  }else{
    const x=liftX*1.12+spread,z=side*Math.min(3.22,side*liftZ+1.45);
    let best=Infinity;
    for(let k=0;k<36;k++){
      const t=k*tau/36+.095*Math.sin(seed),p=orbit(f.cid,0,t,side,aim);
      const d=(p.x-x)**2+(p.z-z)**2;
      if(d<best){best=d;entry=t}
    }
  }
  // Lift from the deployment point even if the simulation takes a step
  // toward an enemy on the first beat. Smaller, faster wings clear it first.
  const beat=(flights[f.cid]||flights.griffin)[4];
  const rise=.405-.095*clamp((beat-4.6)/5.3);
  const air=f.air={age:0,seed,entry,side,stroke:[],joints:[],approach:0,
    liftX,liftZ,rise,watch:roc?1.64:.69+1.94*rise+.07*Math.sin(seed),
    yaw:f.g.rotation.y,bank:0,point:new T.Vector3(),last:null,pitch:0,drop:0,
    hunts,passes:0,homeOrder:f.body.rotation.order,route:{},pathTime:0};
  f.body.rotation.order='YXZ';
  // Simurgh's authored stroke runs shoulder to wrist to individual primaries.
  // Keep the flight path and talon choreography, without bending the wings twice.
  const feathered=f.cid==='simurgh' && f.body.getObjectByName('primary_L_01')?.isBone;
  f.body.traverse(node=>{
    if(node.isBone && hunts){
      if(node.name==='neck')air.neck={node,base:node.quaternion.clone()};
      if(/^(body|chest|thigh_[LR]|talon_[LR]|tail0)$/.test(node.name))
        air.joints.push({node,base:node.quaternion.clone()});
    }
    if(feathered)return;
    const k=/^wing_([LR])_0?([1-4])$/.exec(node.name);
    if(k)air.stroke.push({node,s:k[1]==='L'?1:-1,i:Number(k[2]),base:node.quaternion.clone()});
    else if(/^wing_fold(_R)?$/.test(node.name))air.stroke.push({node,s:node.name.endsWith('_R')?-1:1,i:1,base:node.quaternion.clone()});
    else if(node.userData.wingSide)air.stroke.push({node,s:node.userData.wingSide,i:1,base:node.quaternion.clone()});
  });
  for(const part of air.stroke)part.sweep=upright(f,part.node);
  return air;
}
// Some wing joints point along their own Y axis (Bennu, Sasabonsam). A sweep about that axis would wring the wing like
// a cloth, so those sweep about the body's upright instead. The others keep their own Y, which is upright already.
function upright(f,node){
  const next=node.children.find(c=>c.isBone && c.name.startsWith('wing'));
  if(!next || Math.abs(next.position.y)<.8*next.position.length())return null;
  return new T.Vector3(0,1,0).applyQuaternion(f.g.getWorldQuaternion(new T.Quaternion()))
    .applyQuaternion(node.getWorldQuaternion(new T.Quaternion()).invert());
}

// Restore the mixer pose before applying the next frame. Three.js can omit
// writes to an unchanged track, particularly when scrubbing a paused fight.
export function restoreWings(f){
  if(f.air?.posed){
    for(const part of f.air.stroke)part.node.quaternion.copy(part.base);
    const neck=f.air.neck;
    if(neck)neck.node.quaternion.copy(neck.base);
    if(f.air.braced){
      for(const part of f.air.joints)part.node.quaternion.copy(part.base);
      f.air.braced=false;
    }
    f.air.posed=false;
  }
}
export function land(f){
  if(!f.air)return;
  restoreWings(f);
  f.body.rotation.order=f.air.homeOrder;
  f.air=null;
  f.body.position.set(0,.1,0);
  f.body.rotation.set(0,0,0);
}

// Return real seconds until contact for each renderer's existing hit scheduler.
export function airStrike(board,a,b,clip,landed,{ranged,special,clash}){
  const air=ensure(a);
  const length=a.acts?.[clip]?.getClip().duration;
  const delay=special&&a.cid==='roc'?.91:ranged?.49:Math.min(.53,Math.max(clash?.41:.28,(length||.83)*.49));
  if(!air.strike?.special || special || air.strike.t>air.strike.delay){
    if(!clash||!cross(a,b,delay)){
      // An ability may replace a normal attack halfway through its pull-out.
      // Blend from the actual airborne pose instead of resetting to the route.
      const from=air.strike&&!air.strike.ranged?air.point.clone():null;
      air.strike={target:b,t:0,delay,ranged,special,from};
    }
    if(clash && air.strike?.meet){
      bindPass(a,b,landed);
      if(b.air?.strike?.target===a)prismWake(board,b);
    }
    prismWake(board,a);
    if(clash && landed){
      const cue=air.strike;
      board.schedule(()=>{if(a.air?.strike===cue)spark(board,a,b)},1000*delay);
    }
  }
  a.lunge=0;
  a.faceT=delay+.085;
  if(ranged && landed)quill(board,a,b,delay);
  if(landed && special && a.cid==='roc'){
    const cue=air.strike;
    board.schedule(()=>{
      if(board.battle && !a.dead && a.air?.strike===cue && board.figs.get(a.key)===a)board.onRocDive?.();
    },1000*delay*stoopStart);
    board.schedule(()=>{
      if(board.figs.get(a.key)!==a||!board.battle||a.dead||board.figs.get(b.key)!==b)return;
      board.shake=Math.max(board.shake||0,a.star===3?.23:.095);
      if(!b.air)board.ringFx(b,'#ff9434',a.star===3?1.36:.88);
    },1000*delay);
  }
  return delay;
}

// A pass has two poses, even when only one champion attacks. Both use fixed
// world-space contact points so neither chases last frame's correction.
function cross(a,b,delay){
  if(b.cid==='anzu')return false; // never pull the grounded interceptor into an orbit
  const x=a.air,y=ensure(b);
  const active=s=>s?.meet && s.t<=s.hold;
  // Never pull a pinned defender, a gate cast or an existing attack away
  // from its target. The newcomer alone flies to the live body instead.
  if(b.unit?.stun>0||b.pushed>0||b.pulled>0||y.pin||y.approach>0)return false;
  if(active(x.strike)&&active(y.strike)&&x.strike.target===b&&y.strike.target===a){
    // The return stroke can land later. Extend the pass without restarting it.
    for(const s of [x.strike,y.strike]){
      s.delay=Math.min(s.delay,s.t+delay);
      s.hold=Math.max(s.hold,s.t+delay+.04);
    }
    return true;
  }
  if(active(y.strike)||y.strike&&!y.strike.meet&&y.strike.t<y.strike.delay+.32)return false;
  const p=airPoint(a,undefined,0),q=airPoint(b,undefined,0);
  const yaw=Math.atan2(q.x-p.x,q.z-p.z),gap=.29*(a.size+b.size);
  const dir=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const centre=p.clone().lerp(q,.56);
  centre.y=Math.max(1.28,centre.y);
  const paired=x.hunts&&y.hunts;
  const count=++x.passes;
  const hand=(count%2?1:-1)*x.side;
  const twist=count%2===1;
  const pose=(target,from,meet,bearing)=>({target,from,meet,bearing,t:0,delay,hold:delay+.04,
    paired,leading:target===b,hand,twist,radius:gap*.5});
  x.strike=pose(b,p,centre.clone().addScaledVector(dir,-gap*.5),yaw);
  y.strike=pose(a,q,centre.addScaledVector(dir,gap*.5),yaw+Math.PI);
  return true;
}

// A short, camera-facing burst between the two bodies, released by board.fx.
function spark(board,a,b){
  if(!board.battle||a.dead||b.dead||board.figs.get(a.key)!==a||board.figs.get(b.key)!==b)return;
  airPoint(a,origin,.53);airPoint(b,aim,.53);
  if(origin.distanceTo(aim)>.58*(a.size+b.size))return;
  const m=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
    color:0xffe6b8,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending
  }),10);
  m.name='Sky clash';
  m.position.copy(origin).lerp(aim,.5);
  m.quaternion.copy(board.C.quaternion);
  const ray=new T.Object3D();
  for(let i=0;i<m.count;i++){
    const t=tau*i/m.count+.32;
    ray.position.set(.27*Math.cos(t),.27*Math.sin(t),0);
    ray.rotation.z=t;
    ray.scale.set(i%2?.14:.26,.029,.026);
    ray.updateMatrix();m.setMatrixAt(i,ray.matrix);
  }
  board.S.add(m);
  board.fx.push({kind:'gen',m,t:0,life:.24,upd(x,k){
    m.scale.setScalar(.35+1.24*Math.sqrt(k));m.material.opacity=1-k*k;
  }});
}

// A grounded attacker can still reach the occupied tile. Bring the flier
// down on that beat, without interrupting a concurrent airborne duel.
export function meetGround(f,delay=.4){
  if(!airborne(f))return;
  const air=ensure(f);
  // Queue a descent, a moment of contact, then a longer climbing arc.
  const begin=Math.min(.38,delay*.84);
  if(!air.approach||air.approach<.55 || begin<air.approach-.55){
    air.dipIn=begin;
    air.dipStart=air.drop;
    air.dipAge=0;
  }
  air.approach=Math.max(air.approach,delay+.55);
}

const wrap=t=>Math.atan2(Math.sin(t),Math.cos(t));
const tangent={};
function circuit(f,a,beat){
  // Brake into a brief hover, then build forward speed from zero. An
  // attack can take over at any time, including during the backstroke.
  const run=Math.max(0,a.pathTime-a.watch);
  const t=run<.72?run*run/1.44:run-.36;
  // Formation fights keep yesterday's arena-wide circuit for true fliers (Will, Dec 18: the small hover over
  // their own cell undid the orbiting flight); they strike from the air and never step out on foot.
  const route=orbit(f.cid,t,a.entry,a.side,a.route);
  orbit(f.cid,t+.035,a.entry,a.side,tangent);
  a.course=Math.atan2(tangent.x-route.x,tangent.z-route.z);
  const p=a.point.set(route.x,route.y,route.z);
  if(a.age<1.25){
    const climb=pushOff(.14,.81,beat),out=phase(.16,1.25,a.age);
    p.x=a.liftX+(p.x-a.liftX)*out;
    if(f.cid==='roc'){
      const back=.54*pushOff(.15,1.04,beat)+.46*phase(.13,1.12,a.age);
      p.z=a.liftZ+(p.z-a.liftZ)*back;
    }else{
      const kick=1.12*clamp(3.75-a.side*a.liftZ)*pushOff(.14,.89,beat);
      p.z+=(a.liftZ+a.side*kick-p.z)*(1-out);
    }
    // Carry momentum above hover height, then catch the fall on the upstroke.
    const crest=.22*(1-phase(.81,1.32,beat))-.052*(1-phase(1.32,1.80,beat));
    p.y=.1+(p.y-.1+crest)*climb;
  }
  return p;
}

// Before the combat clock starts, let the eyes settle on one visible
// opponent. This is a visual cue only. The simulation chooses every hit.
function watchBearing(board,f,a,p){
  const front=Math.atan2(-p.x,-a.side*1.25-p.z);
  if(a.age<.38)return front;
  if(!a.scouted){
    a.scouted=true;
    let best=Infinity;
    for(const v of board.figs.values()){
      if(!v.unit||v.side===f.side||v.dead||v.unit.hidden)continue;
      const d=(v.g.position.x-p.x)**2+(v.g.position.z-p.z)**2;
      if(d<best){best=d;a.mark=v}
    }
  }
  const chosen=f.unit.target;
  const mark=chosen?.alive&&!chosen.hidden?board.figs.get('b'+chosen.uid):a.mark;
  if(!mark||mark.dead||mark.unit?.hidden)return front;
  const foe=Math.atan2(mark.g.position.x-p.x,mark.g.position.z-p.z);
  return front+wrap(foe-front)*phase(.38,1.13,a.age);
}

function intercept(f,a,target,attack,dive){
  airPoint(target,aim,.4);
  const p=a.point;
  const dx=aim.x-p.x,dz=aim.z-p.z,dist=Math.max(.001,Math.hypot(dx,dz));
  a.bearing=Math.atan2(dx,dz);
  a.tilt=Math.atan2(p.y+.3-aim.y,dist);
  if(dive<=0)return;
  const reach=(attack.special?.56:f.cid==='roc'?.49:.36)*f.size;
  const k=dive*Math.max(0,1-reach/dist);
  p.x+=dx*k;p.z+=dz*k;
  const landing=Math.max(.15,aim.y-(target.air?.31:.065));
  p.y+=(landing-p.y)*dive;
  // Curved pull-out instead of retracing the line of attack.
  if(attack.t>attack.delay){
    const bend=Math.sin(Math.PI*dive)*Math.min(f.cid==='roc'?1.14:.6,.24*dist)*a.side;
    p.x+=bend*dz/dist;p.z-=bend*dx/dist;
  }
}

export function fly(board,f,dt){
  // Formation fights: only true fliers take to the air; half-winged champions stay on foot and hop.
  if(!board.battle||!f.unit||board.still||!airborne(f)||(board.battle.formation&&moveOf(byId[f.cid])!=='flier')){
    land(f);
    return;
  }
  const pos=f.body.position;
  if(f.dead){
    if(f.air){
      const a=f.air;
      a.fall=(a.fall||0)+dt;
      const T=fallTime(f);
      if(a.last)pos.lerp(a.last,1-ease(a.fall/T));
      if(a.fall>=T)land(f);
    }
    return;
  }
  const a=ensure(f),u=f.unit;
  const pinned=u.stun>0||f.pushed>0||f.pulled>0;
  a.age+=dt;
  a.pathTime+=dt*(pinned?.15:1);
  const first=a.age/a.rise;
  const p=circuit(f,a,first);
  const cue=a.strike;
  if(cue)cue.t+=dt;
  const t=cue?.t||0,hit=cue?.delay||.4,release=cue?.hold||hit;
  const target=cue&&board.figs.get(cue.target.key)===cue.target?cue.target:null;
  const focus=target?phase(0,hit*.76,t)*(1-phase(release+.03,release+.39,t)):0;
  const dive=target&&!cue.ranged?pursuit(f,cue)*(1-phase(release+.032,release+.74,t)):0;
  if(cue?.meet){
    a.bearing=cue.bearing;
    if(t<hit)p.lerpVectors(cue.from,cue.meet,dive);
    else p.lerp(cue.meet,1-phase(release,release+.74,t));
    if(a.hunts){
      passArc(f,cue,p);
      a.bearing-=cue.turn||0;
    }
  }else{
    if(target)intercept(f,a,target,cue,dive);
    if(cue?.from)p.lerp(cue.from,1-phase(0,Math.min(.36,hit*.84),t));
  }
  if(cue&&t>release+.75)a.strike=null;
  if(a.slip)slipstream(a,dt);

  if(a.approach>0){
    a.approach=Math.max(0,a.approach-dt);
    a.dipAge+=dt;
    a.drop=(a.dipStart+(1-a.dipStart)*phase(0,a.dipIn,a.dipAge))*phase(0,.47,a.approach);
  }
  // Coming down to strike on foot, it kicks up a puff of dust as it touches the floor.
  if(a.drop>.9&&!a.dusted){a.dusted=true;board.onLand?.(f);}
  else if(a.drop<.3)a.dusted=false;
  a.stagger=clamp((a.stagger||0)+dt*(pinned?2.55:-1.85));
  a.pin=ease(a.stagger);
  if(board.battle.over)a.finish=(a.finish||0)+dt;
  const home=phase(.28,1.48,a.finish||0);
  const anchor=Math.max(a.drop,a.pin,home);
  const glide=phase(.14,.52,first)*(1-anchor);
  const turn=phase(a.watch,a.watch+.72,a.pathTime);
  const watch=(1-turn)*(1-focus)*glide;
  const launch=1-phase(.88,1.82,first);
  const thrust=phase(.14,.43,first)*(1-phase(.45,.96,first));
  const brake=phase(.55,.94,first)*(1-phase(.98,1.53,first));
  const recoil=(-.26*thrust+.17*brake)*(1-anchor)*(1-focus);
  const [,,,,beat]=flights[f.cid]||flights.griffin;
  const wing=a.age*beat+a.seed;
  const effort=Math.min(1,.45+.29*Math.sin(a.age*1.86+a.seed)+.72*(1-turn)+.49*Number(t>hit));
  p.y+=glide*effort*.069*Math.sin(wing)*(1-dive)*phase(.70,1.4,first);

  // The parent can walk and turn while the model is a board-width away.
  // Invert its current yaw so turning the tile cannot whip the flier around.
  const yaw=f.g.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
  const dx=p.x-f.g.position.x,dz=p.z-f.g.position.z;
  pos.x=pos.x*anchor+(dx*c-dz*s)*(1-anchor);
  pos.z=pos.z*anchor+(dz*c+dx*s)*(1-anchor);
  pos.y=pos.y*anchor+(p.y-f.g.position.y)*(1-anchor);
  (a.last??=new T.Vector3()).copy(pos);
  let heading=a.course,inward=a.yaw;
  // Keep watching the opposing front line through liftoff. Steer from
  // the current heading so a tangent crossing ±π cannot reverse the bank.
  if(turn<1){
    inward=watchBearing(board,f,a,p);
    heading=a.yaw+wrap(inward-a.yaw)*(1-turn)+wrap(a.course-a.yaw)*turn;
  }
  if(target)heading+=wrap(a.bearing-heading)*focus*(cue.ranged?1-.39*turn:1);
  heading+=wrap(yaw-heading)*(1-glide);
  const was=a.yaw;
  a.yaw+=wrap(heading-a.yaw)*(1-Math.exp(-dt*(focus?13:8)));
  // Lean into the turn (Will, Dec 18): roll with how fast the heading is swinging, like a bird carving round.
  a.turnRate=(a.turnRate||0)+((dt>0?wrap(a.yaw-was)/dt:0)-(a.turnRate||0))*(1-Math.exp(-dt*5));
  const carve=Math.min(.5,Math.abs(a.turnRate)*.2)*Math.sign(a.turnRate)*glide*(1-.7*focus);
  const bank=a.route.bank*glide*turn*(1-.82*focus)-carve;
  a.bank+=(bank-a.bank)*(1-Math.exp(-dt*6));
  const pitch=.19*glide-(.19+.19*launch)*watch+focus*(cue?.ranged?Math.min(.48,Math.max(-.25,a.tilt)):.47*Math.sin(Math.PI*clamp(t/hit))-.19*dive);
  a.pitch+=(pitch-a.pitch)*(1-Math.exp(-dt*12));
  // The filtered angles can outlast a fast landing. Hand the whole pose
  // back to the ground animation at contact, including pitch and roll.
  f.body.rotation.z+=a.bank*(1-anchor);
  f.body.rotation.y+=wrap(a.yaw-yaw)*glide;
  f.body.rotation.x+=a.pitch*(1-anchor)+recoil;
  // Load the chest without lowering the feet through the plinth. The
  // talons and tail trail the initial thrust and fold on the recovery.
  if(first<1.82 && a.joints.length){
    const gather=phase(0,.14,first)*(1-phase(.14,.33,first));
    const fold=phase(.29,.73,first)*(1-phase(.92,1.82,first));
    const weight=(1-anchor)*(1-focus);
    for(const {node,base} of a.joints){
      base.copy(node.quaternion);
      if(node.name==='body')continue;
      const bend=node.name==='chest' ? .26*gather-.11*thrust :
        node.name==='tail0' ? -.23*thrust+.14*brake :
        node.name.startsWith('thigh') ? .30*thrust-.49*fold : .38*fold;
      node.rotateX(weight*bend);
    }
    a.braced=true;
  }
  if(a.neck){
    const {node,base}=a.neck;
    base.copy(node.quaternion);
    if(watch){
      // Lead the turn with the head, check the flank, then look down the
      // line of attack. Let attack clips take over without a pose snap.
      const scan=.23*Math.sin(a.seed)*phase(.20,.58,a.age)*(1-phase(.64,1.23,a.age));
      node.rotateY(watch*(scan+Math.max(-.42,Math.min(.42,wrap(inward-a.yaw)))));
      node.rotateX(watch*(.16+.16*phase(.43,1.08,a.age)-.85*recoil));
    }
  }

  // Raise the leading edge before the body lifts, then drive the wing
  // tips down in sequence. Blend back to the individual's cruising rhythm.
  const power=(f.acts?.cast?.isRunning()?.25:1)*phase(0,.15,first)*(1-anchor);
  // The longest primaries on crowned Roc would cross above his spine.
  const crest=f.cid==='roc' && f.star===3 ? .37 : .60;
  for(const part of a.stroke){
    const {node,base,i,s}=part;
    base.copy(node.quaternion);
    const open=node.userData.wingSide?.78:f.cid==='simurgh'?.25:f.cid==='lamassu'?.36:0;
    const lag=(i-1)*.46,q=wing-lag;
    let flap=effort*(.43*Math.sin(q)+.066*Math.sin(2*q)),sweep=.064*Math.cos(q);
    if(launch){
      const stroke=first-.066*(i-1);
      const down=phase(.13,.56,stroke),up=phase(.56,1.43,stroke);
      flap+=(crest-(crest+.57)*down+1.02*up-flap)*launch;
      sweep+=(.17-.34*down+.26*up-sweep)*launch;
    }
    node.rotateZ(s*power*(open+flap+.2*dive)/i);
    const back=s*power*(sweep+.32*dive)/i;
    if(part.sweep)node.rotateOnAxis(part.sweep,back);else node.rotateY(back);
  }
  if(a.hunts && first>=1.82)huntPose(f,a,phase(.77,1.21,a.age)*(1-anchor),dt);
  a.posed=true;
}

// One instanced trail per shot. Freeze the launch point, then follow the
// target through its bank. The board advances and releases this with its FX.
function quill(board,a,b,delay){
  const duration=Math.min(.31,delay*.63),launch=delay-duration;
  const colour=new T.Color(hues[a.cid]||0xa6dcff);
  const mesh=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
    transparent:true,opacity:.96,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending
  }),14);
  mesh.name='Sky quill';mesh.visible=false;mesh.frustumCulled=false;
  for(let i=0;i<mesh.count;i++)mesh.setColorAt(i,colour.clone().lerp(new T.Color(0xfffcdf),Math.max(0,1-i*.4)));
  const from=new T.Vector3(),end=new T.Vector3(),o=new T.Object3D();
  let fired=false;
  board.S.add(mesh);
  board.fx.push({kind:'gen',m:mesh,t:0,life:delay+.1,upd(x){
    if(x.t<launch)return;
    if(board.figs.get(b.key)!==b||!board.battle||(!fired&&(board.figs.get(a.key)!==a||a.dead))){
      mesh.visible=false;x.t=x.life;return;
    }
    if(!fired){
      if(a.headB)a.headB.getWorldPosition(from);
      else airPoint(a,from,.63);
      fired=mesh.visible=true;
    }
    airPoint(b,end,.44);
    origin.subVectors(end,from).normalize();
    for(let i=0;i<mesh.count;i++){
      const p=(x.t-launch-i*.007)/duration;
      o.position.lerpVectors(from,end,clamp(p));
      o.position.y+=.14*Math.sin(Math.PI*clamp(p));
      o.lookAt(aim.copy(o.position).add(origin));
      const r=p<0||p>1?0:.063*(1-i/mesh.count);
      o.scale.set(r,r,1.75*r);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }});
}
