// Pose the existing birds at an arbitrary point in the trial. All three rigs
// face +Z. Measurements here are in the unscaled local coordinates of each GLB.
import {Vector3,Quaternion,Euler} from 'three';

const form={
  // Hip angle with the shank vertical, neck extension, reach, step cadence,
  // and two sole markers relative to the talon joint (heel and front pad).
  roc:    {hip:.43,neck:.17,reach:1.04,pace:3.7,sole:[[-.212,-.11],[-.219,.61]]},
  huma:   {hip:.45,neck:.032,reach:1.20,pace:4.9,sole:[[-.068,.02],[-.090,.081]]},
  simurgh:{hip:.19,neck:.043,reach:1.10,pace:4.1,sole:[[-.057,-.04],[-.066,.145]]}
};
const turn=Math.PI*2;
const nearFold=[-.60,.20,.51,-.36],farFold=[.35,-.49,-.47,.13];
const {sin,cos,max,min}=Math;
function smooth(t){
  t=min(1,max(0,t));
  return t*t*(3-2*t);
}

export function preparePlumage(model,bones,id,wings){
  const spec=form[id];
  if(!spec)return ()=>{};
  const {body,chest,neck,head,mandible,tail0}=bones;
  const feet=['R','L'].map((side,i)=>({
    sign:i?1:-1,leg:bones['thigh_'+side],ankle:bones['talon_'+side]
  }));
  const axis=new Vector3(),q=new Quaternion(),angles=new Euler();
  function aim(bone,x,y,z,weight){
    q.setFromEuler(angles.set(x,y,z,'YXZ'));
    bone.quaternion.slerp(q,weight);
  }

  // Authored idle and walk clips can have substantial vertical drift. Ground
  // the lower foot after posing, preserving swing height on the other side.
  // No root or game coordinates move. Ease out before talons become targets.
  function plant(amount){
    if(amount<=0)return;
    let lowest=Infinity;
    for(const {ankle} of feet){
      ankle.updateWorldMatrix(true,false);
      for(const [y,z] of spec.sole){
        lowest=min(lowest,axis.set(0,y,z).applyMatrix4(ankle.matrixWorld).y);
      }
    }
    const scale=body.parent.matrixWorld.elements[5];
    if(scale>.1)body.position.y+=amount*max(-.45,min(.28,(.012-lowest)/scale));
  }

  return function pose(u,ms){
    const {
      stream=0,claw=0,cautious=0,crumple=0,flail=0,scurry=0,
      pitch=0,hold=0,height=0,leadSide=sin(u.yaw)>0?-1:1
    }=u;
    const t=ms/1000,step=turn*spec.pace*t;
    const air=smooth(height/.67);
    const glide=u.state==='diving'?0:air*(1-hold)*(1-claw)*(1-stream);
    const rush=stream*(1-claw);
    const rattle=sin(23*t+.55*sin(13*t));
    const heave=sin(15*t+.41*sin(9*t));
    const lowered=crumple*(1-scurry);
    const roc=id==='roc';
    const crest=id==='simurgh';

    // Lead with the beak in a stoop. The neck pitches down from the chest,
    // while the skull counter-rotates to keep the bill aimed along the dive.
    const extension=spec.neck*rush;
    chest.rotateX((roc?.13:.29)*rush+.12*scurry-.14*claw);
    neck.position.z+=extension;
    neck.position.y-=extension*.28;
    aim(neck,roc?.10:.51,0,0,rush);
    aim(head,-(roc?.58:.70)-.33*pitch,0,0,rush);
    if(mandible)mandible.rotateX(.17*claw+.13*flail);
    if(tail0)tail0.rotateX((roc?.32:.14)*rush-.20*claw);

    // The grounded bird favours one shoulder. Its gaze tries to stabilise
    // before the pumping wings and alternating steps take over.
    body.rotateZ(-.22*lowered+.095*flail*heave+.066*scurry*sin(step));
    chest.rotateX(.16*lowered+.07*flail*rattle+.055*scurry*cos(2*step));
    neck.rotateZ(.32*lowered+.16*flail*rattle);
    neck.rotateY(.25*lowered*sin(10*t)+.14*flail*heave);
    head.rotateX(.23*lowered+.095*flail*sin(19*t)+.08*scurry*sin(2*step));
    head.rotateZ(-.18*lowered+.11*flail*heave);

    for(const {bone,side,i} of wings){
      const root=i===1,front=side===1;
      const delay=(i-1)*.68+(front?.73:0);
      // Sweep back at the shoulder as the body rolls into its steepest
      // dive. The distal feathers can still bend with the airflow.
      if(root && rush && u.fold){
        const sweep=rush*u.fold;
        q.setFromEuler(angles.set(-.88*sweep,.26*side*sweep,-.08*side*sweep,'XYZ'));
        bone.quaternion.premultiply(q);
      }
      const beat=sin(24*t+.65*sin(12*t)-delay);
      const broken=front?nearFold:farFold;
      const wrinkle=broken[i-1]*(crest?.65:1)*lowered;
      const flap=(root?.74:.29/i)*beat*flail;
      const running=(.35+.45*sin(2*step-delay))*scurry/i;
      bone.rotateZ(side*(wrinkle+flap+running));
      bone.rotateY(side*((front?.4:-.24)*lowered/i+.19*flail*cos(22*t-delay)/i));
      bone.rotateX((front?1:-1)*(.28*lowered+.13*flail*beat)/i);
    }

    for(const {sign,leg,ankle} of feet){
      // Both legs trail in a dive. Pitch is already present on the outer
      // group, so subtract it once and aim the ankle relative to the shank.
      const shy=sign===leadSide?0:cautious;
      const out=claw*(1-shy),back=rush+claw*shy;
      const hip=spec.hip;
      aim(leg,hip+.36-pitch,0,-.05*sign,.65*glide);
      aim(ankle,.48,.04*sign,0,.65*glide);
      aim(leg,hip+1.25-pitch,0,-.055*sign,back);
      aim(ankle,2.85-hip-1.25,.04*sign,0,back);
      // Extend one probing foot or strike with both. Splay the toes at
      // maximum extension, while leaving the other foot swept behind.
      aim(leg,hip-spec.reach-pitch,0,.11*sign,out);
      aim(ankle,spec.reach-hip-.24,.14*sign,0,out);

      // Two unequal kicks on impact give way to a planted running gait.
      const kick=sin(18*t+sign*1.4);
      aim(leg,hip-.22+.49*kick,0,.23*sign,.78*flail);
      aim(ankle,.20-hip-pitch-.42*kick,sign*.16,0,.78*flail);
      const forward=cos(step)*sign,lift=max(0,sin(step)*sign);
      const stride=hip*.6-.52*forward-.24*lift-pitch;
      aim(leg,stride,0,.05*sign,scurry);
      aim(ankle,-stride-pitch+.48*lift,.08*sign,0,scurry);
      leg.position.y+=scurry*lift*(roc?.29:crest?.107:.061);
    }
    plant((1-smooth(height/.42))*(1-.42*flail)*(1-claw));
  };
}
