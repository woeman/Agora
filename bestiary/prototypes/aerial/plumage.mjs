// Pose the existing birds at an arbitrary point in the trial. All three rigs
// face +Z. Measurements here are in the unscaled local coordinates of each GLB.
import {Vector3,Quaternion,Euler} from 'three';
import {AirState as A} from './aerial-kernel.mjs';

const form={
  // Hip angle with the shank vertical, neck extension, reach, step cadence,
  // gliding angle per wing joint, sole markers and outer primary tip.
  roc:    {hip:.43,neck:.17,reach:1.04,pace:3.7,span:[-.20,-.015,.05,.08],
           sole:[[.38,-.235,-.54],[0,-.235,.88],[.49,-.235,.61],[-.49,-.235,.61]],tips:[[.98,-.38,-.30],[.90,.30,-.19]]},
  huma:   {hip:.45,neck:.032,reach:1.20,pace:4.9,span:[-.19,-.06,.05,.06],
           sole:[[0,-.075,.03],[0,-.092,.08]],tips:[[-.064,-.49,-.02],[.068,.345,.106],[0,-.46,.028]]},
  simurgh:{hip:.19,neck:.043,reach:1.10,pace:4.1,span:[.18,.39,.22,.09],
           sole:[[0,-.071,-.15],[0,-.071,.23],[.13,-.071,.13],[-.13,-.071,.13]],tips:[[-.04,-.30,-.45]]}
};
const turn=Math.PI*2;
const nearFold=[-.60,.20,.51,-.36],farFold=[.35,-.49,-.47,.13];
// Share the stroke across four joints. Each array runs from shoulder to primaries.
const drive=[.67,.11,.065,.036],lag=[0,.38,.82,1.3];
const brake=[.33,-.16,.16,.09],retract=[.23,-.35,.55,.16];
const sweep=[.63,-.21,.49,.14],twist=[-.66,.11,.10,.04];
const {sin,cos,max,min}=Math;
function smooth(t){
  t=min(1,max(0,t));
  return t*t*(3-2*t);
}

export function preparePlumage(model,bones,id,wings){
  const spec=form[id];
  if(!spec)return ()=>{};
  const roc=id==='roc',crest=id==='simurgh';
  const {body,chest,neck,head,mandible,tail0}=bones;
  const feet=['R','L'].map((side,i)=>({
    sign:i?1:-1,leg:bones['thigh_'+side],ankle:bones['talon_'+side]
  }));
  const axis=new Vector3(),up=new Vector3(0,1,0),q=new Quaternion(),angles=new Euler();
  const identity=new Quaternion();
  const guards=wings.filter(w=>w.i===4).map(({bone,side})=>({
    joint:bone.parent.parent.parent,
    markers:spec.tips.map(([x,y,z])=>[bone,x*side,y,z])
  }));
  if(id==='huma')for(const i of [2,3,4,5]){
    const side=i%2?1:-1;
    guards.push({
      joint:bones['train_'+i+'_0'],
      markers:i<4?[[bones['train_'+i+'_3'],.081*side,-.071,-.018]]:[
        [bones['train_'+i+'_2'],.076*side,.038,.042],
        [bones['train_'+i+'_3'],-.186*side,.07,.146],
        [bones['train_'+i+'_3'],.032*side,.072,.035]]
    });
  }
  const train=id==='huma'?Object.values(bones).filter(o=>/^train_[1-5]_0$/.test(o.name)):[];
  function aim(bone,x,y,z,weight){
    q.setFromEuler(angles.set(x,y,z,'YXZ'));
    bone.quaternion.slerp(q,weight);
  }

  // Hold the rival in view even as the shoulders roll. Steer the beak
  // relative to the flight heading, damping the authored idle as the bird
  // focuses. Share the correction between the neck and skull without
  // stretching the neck or moving the chest off its flight path.
  const frame=new Quaternion(),bill=new Quaternion();
  function glance(yaw,look,elevation,guard){
    const focus=min(1,Math.hypot(look,elevation,guard));
    if(!focus)return;
    chest.getWorldQuaternion(frame);
    frame.premultiply(q.setFromAxisAngle(up,-yaw));
    bill.copy(neck.quaternion).multiply(head.quaternion);
    angles.setFromQuaternion(q.multiplyQuaternions(frame,bill),'YXZ');
    const settle=.88*focus*(2-focus);
    angles.y=angles.y*(1-settle)+look*(roc?.96:crest?1.10:1.18);
    angles.x+=(.04-angles.x)*settle-elevation*(roc?.34:.44);
    angles.z=angles.z*(1-.76*settle)-look*(roc?.04:crest?.09:.16);
    // Desired bill in chest space, then the rotation from the current bill.
    frame.invert().multiply(q.setFromEuler(angles));
    q.multiplyQuaternions(frame,bill.invert());
    neck.quaternion.premultiply(bill.copy(identity).slerp(q,crest?.44:.35));
    head.quaternion.copy(neck.quaternion).invert().multiply(frame);
  }

  // Authored idle and walk clips can have substantial vertical drift. Ground
  // the lower foot after posing, preserving swing height on the other side.
  // No root or game coordinates move. Ease out before talons become targets.
  function plant(amount){
    if(amount<=0)return;
    let lowest=Infinity;
    for(const {ankle,sign} of feet){
      ankle.updateWorldMatrix(true,false);
      // Only the supporting foot levels its pads. A forward-reaching foot
      // can still curl up and a swinging foot can follow the leg freely.
      const m=ankle.matrixWorld.elements;
      const load=amount*(1-smooth((m[13]-.16)/.22));
      axis.set(m[1],m[5],m[9]).normalize();
      q.setFromUnitVectors(up,axis);
      ankle.quaternion.multiply(q.slerp(identity,1-load*.92));
      ankle.updateWorldMatrix(false,false);
      for(const [x,y,z] of spec.sole){
        lowest=min(lowest,axis.set(x*sign,y,z).applyMatrix4(ankle.matrixWorld).y);
      }
    }
    const scale=body.parent.matrixWorld.elements[5];
    if(scale>.1){
      const load=lowest<0?smooth(amount*6):amount;
      body.position.y+=load*max(-.45,min(.53,(.012-lowest)/scale));
    }
  }

  // Keep feathers above the floor. Express the floor normal in the pivot
  // parent's frame, then rotate the lowest tip up along its circular arc.
  // Only the affected shoulder (or one ribbon in Huma's train) yields.
  const point=new Vector3(),normal=new Vector3();
  function clearTips({joint,markers}){
    // A second pass catches the trailing edge if a large roll lowers it.
    for(let pass=0;pass<2;pass++){
      let low=.05;
      for(const [tip,x,y,z] of markers){
        tip.updateWorldMatrix(true,false);
        axis.set(x,y,z).applyMatrix4(tip.matrixWorld);
        if(axis.y<low){low=axis.y;point.copy(axis)}
      }
      if(low>=.05)return;
      const parent=joint.parent,m=parent.matrixWorld.elements;
      parent.worldToLocal(point).sub(joint.position);
      normal.set(m[1],m[5],m[9]);
      const length=max(.001,normal.length()*point.length());
      const vertical=point.dot(normal);
      const angle=h=>Math.asin(max(-1,min(1,h/length)));
      const adjustment=min(.62,angle(vertical+.05-low)-angle(vertical));
      axis.crossVectors(point,normal).normalize();
      joint.quaternion.premultiply(q.setFromAxisAngle(axis,adjustment));
    }
  }

  return function pose(u,ms){
    const {
      stream=0,claw=0,cautious=0,crumple=0,flail=0,scurry=0,
      pitch=0,bank=0,height=0,leadSide=sin(u.yaw)>0?-1:1,
      effort=0,beat=0,flare=0,breakaway=0,fold=0,
      watch=0,watchPitch=0,avoid=0
    }=u;
    const t=ms/1000;
    // Match the short escape sprint in the free battle. Trials retain
    // their own escape speed and do not have a wind channel.
    const step=turn*spec.pace*t*(u.wind===undefined?1:1.48);
    const air=smooth(height/.67);
    const power=effort*(1-fold)*(1-.63*claw);
    const opening=max(air,effort,flare);
    const glide=air*(1-claw)*(1-stream)*(1-flare);
    const foldWing=fold*(1-claw);
    const brace=max(flare,claw);
    const strain=sin(beat-.44)*power;
    const rush=stream*(1-claw);
    const rattle=sin(23*t+.55*sin(13*t));
    const heave=sin(15*t+.41*sin(9*t));
    const lowered=crumple*(1-scurry);
    const free=u.alive&&!(u.stun>0)&&(u.state===A.AIRBORNE||u.state===A.TAKEOFF);
    const alert=free?air*(1-max(claw,flail,fold,crumple,flare,u.hold||0)):0;
    const guard=alert*avoid;

    // The authored idles contain their own flaps, head turns and vertical
    // bobbing. Suppress those in air so the chest follows the powered stroke.
    aim(body,0,0,0,.82*air*(1-flail));
    body.position.y+=.044*strain/model.scale.y;
    chest.rotateX(-.056*strain-.09*flare);
    neck.rotateX(.12*air-.15*foldWing+.04*strain);
    if(tail0)tail0.rotateY(-.46*bank);

    // Lead with the beak in a stoop. The neck pitches down from the chest,
    // while the skull counter-rotates to keep the bill aimed along the dive.
    const extension=spec.neck*rush;
    chest.rotateX((roc?.13:.29)*rush+.12*scurry-.14*claw);
    neck.position.z+=extension;
    neck.position.y-=extension*.28;
    aim(neck,roc?.10:.51,0,0,rush);
    aim(head,-(roc?.58:.70)-.33*pitch,0,0,rush);
    if(mandible)mandible.rotateX(.17*claw+.13*flail);
    const liftTail=(1-air)*((roc?.14:crest?0:.29)+.35*flare+.12*lowered);
    if(tail0)tail0.rotateX((roc?.32:.14)*rush-.20*claw+.075*power*sin(beat-.94)+liftTail);
    for(const ribbon of train)ribbon.rotateX(liftTail);
    neck.rotateY(-.22*bank*air);
    head.rotateZ(-.56*bank*air);
    head.rotateX(-.07*strain+.15*flare);

    // The grounded bird favours one shoulder. Its gaze tries to stabilise
    // before the pumping wings and alternating steps take over.
    body.rotateZ(-.22*lowered+.095*flail*heave+.066*scurry*sin(step));
    chest.rotateX(.16*lowered+.07*flail*rattle+.055*scurry*cos(2*step));
    neck.rotateZ(.32*lowered+.16*flail*rattle);
    neck.rotateY(.25*lowered*sin(10*t)+.14*flail*heave);
    head.rotateX(.23*lowered+.095*flail*sin(19*t)+.08*scurry*sin(2*step));
    head.rotateZ(-.18*lowered+.11*flail*heave);
    glance(u.yaw,watch*alert,watchPitch*alert,guard);

    for(const {bone,side,i} of wings){
      const root=i===1,front=side===1,j=i-1;
      const delay=j*.68+(front?.73:0);
      // Beat zero is the top of a loaded stroke. The elbow rises first
      // on recovery, the wrist folds back and soft primaries follow last.
      const inside=max(0,min(1,-side*bank*1.65));
      const phase=beat-lag[j]-.16*inside;
      const recovery=max(0,-sin(phase))*power;
      const recoil=cos(phase)-cos(beat);
      const stroke=power*(1-.25*inside);
      const bend=drive[j]*stroke*cos(phase)+.21*power*recoil;
      const lowGuard=(1-smooth(height/.68))*max(0,-bend);
      // Brace the low wing early during a losing roll. A wing pointing
      // straight down would have no stable direction to bend on contact.
      const shield=smooth(height/.32)*inside*flail*(1-smooth((height-.56)/1.02));
      const braceAngle=crest?1.10:.61;
      const lift=(root?braceAngle:.02)*shield+spec.span[j]+bend+.79*lowGuard+brake[j]*brace
        +(root?.15:0)*inside*breakaway-(root?.19:0)*foldWing;
      // Draw the threatened wing back at the wrist and elbow. A head-on
      // pass narrows both wings without adding another beat to the stroke.
      const shieldWing=guard*(.48+.42*side*watch);
      const tuck=(foldWing+.55*shieldWing)*sweep[j]+retract[j]*(recovery+.54*inside)
        +.075*sin(phase)*stroke/i+.14*brace/i;
      const feather=twist[j]*foldWing+(.18*sin(phase)*stroke-.29*recovery)/i;
      q.setFromEuler(angles.set(feather,tuck*side,lift*side,'ZYX'));
      bone.quaternion.slerp(q,opening*.94);
      bone.rotateY(side*.34*(1-opening)/i);

      // Uneven wingbeats when pinned. One wrist buckles while the
      // opposite shoulder beats against the ground to recover balance.
      const struggle=sin(24*t+.65*sin(12*t)-delay);
      const broken=front?nearFold:farFold;
      const wrinkle=broken[i-1]*(crest?.65:1)*lowered;
      const flap=(root?.72:.31/i)*struggle*flail*(1-.33*inside*air);
      const running=(.35+.45*sin(2*step-delay))*scurry*(1-effort)/i;
      bone.rotateZ(side*(wrinkle+flap+running));
      bone.rotateY(side*((front?.4:-.24)*lowered/i+.19*flail*cos(22*t-delay)/i));
      bone.rotateX((front?1:-1)*(.28*lowered+.13*flail*struggle)/i);
    }

    for(const {sign,leg,ankle} of feet){
      // Both legs trail in a dive. Pitch is already present on the outer
      // group, so subtract it once and aim the ankle relative to the shank.
      const shy=sign===leadSide?0:cautious;
      const out=claw*(1-shy),back=rush+claw*shy;
      // Keep the near talon clear without tucking past a full stoop.
      const trail=back+(1-back)*guard*(.33+.27*sign*watch);
      const hip=spec.hip;
      aim(leg,hip+.78-pitch+.065*strain,0,-.05*sign,.83*glide);
      aim(ankle,.74,.04*sign,0,.83*glide);
      aim(leg,hip+1.41-pitch,0,-.055*sign,trail);
      aim(ankle,3.02-hip-1.41,.04*sign,0,trail);
      // Brake with the feet: lift the hocks first, then level the toes
      // before the sole constraints take over at ground contact.
      const settle=flare*smooth(height/.34);
      aim(leg,hip-.56-pitch,0,.085*sign,settle);
      aim(ankle,.66-hip,.08*sign,0,settle);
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
    plant((1-smooth(height/.59))*(1-.12*flail)*(1-claw));
    if(height<1.45)for(const guard of guards)clearTips(guard);
  };
}
