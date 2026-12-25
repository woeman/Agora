// Footwork (Will, Dec 18: make combat movement visible). Three purely visual moves, drawn on the figure's body
// above its cell, so the simulation, its random numbers and every tile stay exactly as they were:
//  - a dodge is a real sidestep (a low, leaning roll for the small and quick) out of the line of the blow, then back;
//  - a heavy blow (a critical hit, or one that takes an eighth of a champion's life) staggers it back a step;
//  - a melee fighter holding beside its foe circles it slowly between swings instead of standing still.
// True fliers keep their own flight; a champion that is stunned, walking, leaping or striking does not circle.
import {byId} from './data.js';
import {give} from './signatures.js';
import {airborne,airGap} from './winged-flight.js';
import {moveOf} from './formation.js';

const sm=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
const flying=(board,f)=>airborne(f)&&!!f.air&&!(board.battle?.formation&&moveOf(byId[f.cid])!=='flier');

// Ground covered by the planted feet in one second of each walk clip, for a figure of size 1, measured on the models.
// The legs then turn over as fast as the creature travels, so its feet grip the floor. No step cycle runs quicker than
// about a third of a second: a tortoise carried across the court at a champion's pace has to slide a little.
const STRIDE={mummy:.37,ammit:.67,jackal:.58,sphinx:.79,bennu:.39,scarab:.92,'hai-uri':1.4,sobek:.59,anansi:1.17,ijapa:.27,ninki:.5,
  sasabonsam:.59,buffalo:.73,kholumolumo:.59};
export function stepRate(f,speed,circling){
  const stride=STRIDE[f.cid];
  if(!stride)return null;
  const top=Math.max(2.6,f.acts.walk.getClip().duration/.36);
  return Math.min(top,Math.max(circling?.45:1.2,speed/(stride*(f.size||1))));
}

export function sidestep(f,delay=.19){
  if(!f||f.dead||f.air||f.unit?.stun>0)return;
  f.dodgeSide=-(f.dodgeSide||1);
  f.step={t:-Math.max(0,delay-.14),T:.5,side:f.dodgeSide,roll:(byId[f.cid]?.size??f.size??1)<1.05};
}
export function heavy(f,n,crit){
  const max=f?.unit?.maxhp||0;
  return !!crit||(max>0&&n>=max/8);
}
export function stagger(f){
  if(!f||f.dead||f.air)return;
  f.reel={t:0,T:.62,k:give(f)}; // the heavy ones hardly shift
}

// Called once a frame after the board has placed the body over its cell. cy and sy are the cosine and sine of the
// figure's yaw; a world offset (x, z) becomes (x*cy - z*sy, x*sy + z*cy) in the body's own frame, as for lunges.
export function footwork(board,f,dt,cy,sy,T){
  const b=f.body,s=f.size||1,x0=b.position.x,z0=b.position.z;
  if(f.step){
    const st=f.step;st.t+=dt;
    if(st.t>=st.T)f.step=null;
    else if(st.t>0){
      const p=st.t/st.T,k=p<.3?sm(p/.3):1-sm((p-.42)/.58);   // out fast, a beat away, then back
      b.position.x+=st.side*.34*s*k;
      b.rotation.z-=st.side*(st.roll?.42:.18)*k;               // the quick ones throw themselves sideways
      b.position.y-=(st.roll?.07:.03)*s*Math.sin(Math.PI*Math.min(1,p/.6));
    }
  }
  if(f.reel){
    const r=f.reel;r.t+=dt;
    if(r.t>=r.T)f.reel=null;
    else{
      const p=r.t/r.T,k=(p<.22?sm(p/.22):1-sm((p-.22)/.78))*(r.k??1);
      b.position.z-=.3*s*k;b.rotation.x-=.16*k;              // knocked back a step, then it finds its feet again
    }
  }
  // Circling: only melee champions holding beside a living foe, in a fight that is running.
  const u=f.unit,want=(()=>{
    if(!u||!board.battle||board.still||board.battle.over||f.dead||u.stun>0||(u.range||1)>1)return 0;
    if(flying(board,f)||f.leap||f.sortie||f.pushed>0||f.pulled>0||f.hold>0||f.rubyLock||f.bullStrike||f.ossuaryStrike)return 0;
    const t=u.target,tf=t&&t.alive&&board.figs.get('b'+t.uid);
    if(!tf||tf.dead||airGap(tf)>.35)return 0; // never prowl round the empty cell of a flier that is up in the air
    const dx=f.g.position.x-tf.g.position.x,dz=f.g.position.z-tf.g.position.z,d=Math.hypot(dx,dz);
    if(d>1.9||d<.3||Math.hypot(f.to.x-f.g.position.x,f.to.z-f.g.position.z)>.05)return 0;
    f.circleFrom={dx,dz};
    return f.lunge>0||f.bite>0||f.step||f.reel?0:1;
  })();
  f.circleW=(f.circleW||0)+(want-(f.circleW||0))*Math.min(1,dt*(want?1.6:7));
  if(f.circleW>.001&&f.circleFrom){
    f.circleSeed??=((Number(u?.uid)||1)*2.39996)%(Math.PI*2);
    const a=.27*Math.sin(T*.72+f.circleSeed)+.08*Math.sin(T*1.9+2*f.circleSeed); // a slow, uneven prowl to and fro
    const {dx,dz}=f.circleFrom,c=Math.cos(a)-1,sn=Math.sin(a),w=f.circleW;
    const ox=(dx*c+dz*sn)*w,oz=(dz*c-dx*sn)*w;                                    // the cell's offset swung round the foe
    b.position.x+=ox*cy-oz*sy;b.position.z+=ox*sy+oz*cy;
    b.rotation.y-=a*w;                                                            // keep facing the foe as it moves round
  }
  // how fast the footwork is carrying the body, so the board can walk the legs at a matching pace
  const fx=b.position.x-x0,fz=b.position.z-z0,last=f.footLast||(f.footLast={x:fx,z:fz});
  const v=dt>0?Math.hypot(fx-last.x,fz-last.z)/dt:0;last.x=fx;last.z=fz;
  f.footSpeed=(f.footSpeed||0)+(v-(f.footSpeed||0))*Math.min(1,dt*10);
}

// Weight on the big hits (Will, Dec 18): a critical or heavy blow, or a killing one, freezes the picture for a few
// hundredths of a second, jolts the camera a touch and throws a splash ring out across the floor where it lands.
export function impact(board,f,kill=false,rings=true){
  if(!board||board.still||!f)return;
  board.hitStop=Math.max(board.hitStop||0,kill?.11:.07);
  board.jolt=Math.max(board.jolt||0,kill?.26:.17);
  if(!rings)return; // a creature with its own death shows that instead
  board.ringFx?.(f,'#eaf6ff',kill?1.25:.9);
  board.ringFx?.(f,'#7fd3ff',kill?.85:.6,.05);
}

// Deaths that land (Dec 18): the killing blow of a round (the last champion standing on that side falls) slows the
// whole board for a moment, so the end of a fight reads as an ending rather than a cut.
export function lastStanding(board,f){
  if(!board?.figs||!f)return false;
  for(const x of board.figs.values())if(x!==f&&x.side===f.side&&x.unit&&!x.dead&&x.g?.visible!==false)return false;
  return true;
}
export function fell(board,f){
  if(!board||board.still||!f)return;
  board.lastKill=f;
  f.slump=f.acts?.death?0:(Math.random()<.5?-1:1); // a model with its own death clip plays that; the rest buckle
  if(lastStanding(board,f))board.slowMo=Math.max(board.slowMo||0,.7);
}
