// Visual positions are independent of the simulation's tile and its RNG.
// Keep the pedestal in place and move only the figure above it.
import * as T from 'three';
import {byId} from './data.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{const k=clamp(x);return k*k*(3-2*k)};
const phase=(a,b,t)=>ease((t-a)/(b-a));
const tau=2*Math.PI;
const hues={roc:0xff8b25,huma:0xb465ff,simurgh:0x3affe2,anzu:0xffb934,peri:0xffd5ab,pazuzu:0xb4e383,garuda:0xff8a42};
const origin=new T.Vector3(), aim=new T.Vector3();
export const winged=f=>!!byId[f?.cid]?.kinds.includes('winged');

export function airPoint(f,out=new T.Vector3(),height=.48){
  out.copy(f.g.position);
  if(f.air){
    out.copy(f.body.position).applyQuaternion(f.g.quaternion).add(f.g.position);
    out.y+=height*f.size;
  }else out.y+=height*f.size;
  return out;
}

function ensure(f){
  if(f.air)return f.air;
  const seed=((Number(f.unit?.uid)||1)*.61803398875%1)*tau;
  const air=f.air={age:0,seed,phase:seed,side:f.side==='A'?1:-1,stroke:[],approach:0};
  f.body.traverse(node=>{
    const k=/^wing_([LR])_0?([1-4])$/.exec(node.name);
    if(k)air.stroke.push({node,s:k[1]==='L'?1:-1,i:Number(k[2]),base:node.quaternion.clone()});
    else if(node.userData.wingSide)air.stroke.push({node,s:node.userData.wingSide,i:1,base:node.quaternion.clone()});
  });
  return air;
}

// Restore the mixer pose before applying the next frame. Three.js can omit
// writes to an unchanged track, particularly when scrubbing a paused fight.
export function restoreWings(f){
  if(f.air?.posed){
    for(const part of f.air.stroke)part.node.quaternion.copy(part.base);
    f.air.posed=false;
  }
}
export function land(f){
  if(!f.air)return;
  restoreWings(f);
  f.air=null;
  f.body.position.set(0,.1,0);
  f.body.rotation.set(0,0,0);
}

// Return real seconds until contact for each renderer's existing hit scheduler.
export function airStrike(board,a,b,clip,ranged,landed,special=false){
  const air=ensure(a);
  const length=a.acts?.[clip]?.getClip().duration;
  const delay=special&&a.cid==='roc'?.91:ranged?.49:Math.min(.53,Math.max(.28,(length||.83)*.49));
  if(!air.strike?.special || special || air.strike.t>air.strike.delay){
    air.strike={target:b,t:0,delay,ranged,special};
  }
  a.lunge=0;
  a.faceT=delay+.085;
  if(ranged && landed)quill(board,a,b,delay);
  if(landed && special && a.cid==='roc'){
    board.schedule(()=>{
      if(board.figs.get(a.key)!==a||!board.battle||a.dead||board.figs.get(b.key)!==b)return;
      board.shake=Math.max(board.shake||0,a.star===3?.23:.095);
      if(!b.air)board.ringFx(b,'#ff9434',a.star===3?1.36:.88);
    },1000*delay);
  }
  return delay;
}

// A grounded attacker can still reach the occupied tile. Bring the flier
// down on that beat, without interrupting a concurrent airborne duel.
export function meetGround(f,delay=.4){
  if(!winged(f))return;
  const air=ensure(f);
  air.approach=Math.max(air.approach,delay+.24);
}

export function fly(board,f,dt){
  if(!board.battle||!f.unit||board.still||!winged(f)){
    land(f);
    return;
  }
  if(f.dead){
    if(f.air){
      f.air.fall=(f.air.fall||0)+dt;
      const from=f.air.last;
      if(from)f.body.position.lerp(from,1-ease(f.air.fall/.27));
      if(f.air.fall>=.27)land(f);
    }
    return;
  }
  const a=ensure(f), u=f.unit;
  const pinned=u.stun>0 || f.pushed>0 || f.pulled>0;
  a.age+=dt;
  a.phase+=dt*(pinned?.29:1.46)*a.side;
  a.approach=Math.max(0,a.approach-dt);
  const cue=a.strike;
  if(cue)cue.t+=dt;
  const contact=cue?.delay||.4, clock=cue?.t||0;
  const attack=cue&&board.figs.get(cue.target.key)===cue.target;
  const target=attack?cue.target:null;
  const focus=attack?phase(0,contact*.75,clock)*(1-phase(contact+.04,contact+.4,clock)):0;
  const dive=attack&&!cue.ranged?phase(contact*.18,contact,clock)*(1-phase(contact+.03,contact+.5,clock)):0;
  if(cue&&clock>contact+.51)a.strike=null;
  const ground=phase(0,.19,a.approach);
  const cast=f.acts?.cast?.isRunning();
  const lift=phase(0,.46,a.age)*(1-.96*ground)*(pinned?.26:1);
  const settle=1-Math.exp(-dt*11);
  a.lift=(a.lift||0)+(lift-(a.lift||0))*settle;
  const rise=a.lift;
  const angle=a.phase;
  // A small ellipse leaves a legible path even in a crowded front row.
  const radius=(.42+.095*Math.sin(a.seed))*(1-.76*focus)*rise*(cast?.56:1);
  const wave=Math.sin(a.age*(f.cid==='roc'?6.95:8.52)+a.seed);
  const pos=f.body.position;
  const dx=radius*Math.cos(angle), dz=radius*.83*Math.sin(angle);
  const c=Math.cos(f.g.rotation.y),s=Math.sin(f.g.rotation.y);
  pos.x+=dx*c-dz*s;
  pos.z+=dz*c+dx*s;
  pos.y+=rise*(1.08+.23*Math.sin(angle+.2)+.095*wave+.16*Math.cos(a.seed));
  const bank=.23*rise*(1-focus);
  f.body.rotation.z+=bank*Math.cos(angle);
  f.body.rotation.y+=.39*rise*Math.sin(angle)*(1-focus);
  f.body.rotation.x+=.11*rise;
  if(target){
    // Follow animated targets. Use a common altitude for a simultaneous
    // melee clash so that two dives never chase each other's corrections.
    airPoint(target,aim,.4);
    if(target.air&&target.air.strike?.target===f&&!target.air.strike.ranged){
      aim.copy(target.g.position);aim.y+=1.48;
    }
    aim.sub(f.g.position);
    const distance=Math.hypot(aim.x,aim.z);
    const yaw=Math.atan2(aim.x,aim.z)-f.g.rotation.y;
    f.body.rotation.y+=focus*Math.atan2(Math.sin(yaw),Math.cos(yaw));
    if(cue.ranged){
      f.body.rotation.x+=focus*Math.max(-.33,Math.min(.52,Math.atan2(pos.y+.3-aim.y,distance)));
    }else{
      const reach=(cue.special?.59:f.cid==='roc'?.49:.36)*f.size;
      const move=Math.max(0,distance-reach);
      const x=aim.x*c-aim.z*s,z=aim.z*c+aim.x*s;
      const k=move/Math.max(.01,distance);
      pos.x+=(x*k-pos.x)*dive;
      pos.z+=(z*k-pos.z)*dive;
      const landing=Math.max(.15,aim.y-(target.air?.31:.065));
      pos.y+=(landing-pos.y)*dive;
      f.body.rotation.x+=.38*Math.sin(Math.PI*clamp(clock/contact))-.15*dive;
    }
  }
  (a.last??=new T.Vector3()).copy(pos);
  const fast=cast?.25:1;
  for(const part of a.stroke){
    const {node,base,i,s}=part;
    base.copy(node.quaternion);
    const open=node.userData.wingSide?.78:f.cid==='simurgh'?.25:f.cid==='roc'&&f.star===1?.2:0;
    const q=a.age*(f.cid==='roc'?6.95:8.52)+a.seed-(i-1)*.46;
    node.rotateZ(s*rise*fast*(open+.32*Math.sin(q)+.05*Math.sin(2*q)+.18*dive)/i);
    node.rotateY(s*rise*fast*(.045*Math.cos(q)+.14*dive)/i);
  }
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
