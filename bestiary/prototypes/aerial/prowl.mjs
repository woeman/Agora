// Ground animation for the two Nocturne ranks. The rig origins on
// Mušḫuššu are symmetrical but the visible legs are staggered. Use
// landmarks on the skin as pivots without changing either skeleton.
import {Vector3,Quaternion,Euler} from 'three';

const {sin,cos,hypot,atan2,acos,min,max,PI}=Math;
const clamp=n=>max(0,min(1,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const tau=2*PI;
function ease(n){const f=clamp(n);return f*f*(3-2*f)}
// The forelegs fold on the rise and reach for the floor before the
// hind legs unwind. Zero at both ends leaves the running pose intact.
function foldAt(t,delay=0){
  return ease((t-delay)/.29)*(1-ease((t-.61-delay)/.30));
}

// Side profiles in court units, from shoulder/hip to wrist/ankle.
// Each consecutive pair is height and distance along the animal.
const cat=[
  [.73,.35, .424,.27, .114,.608],
  [.73,.35, .424,.39, .114,.514],
  [.74,-.45, .47,-.22, .25,-.42, .098,-.34],
  [.74,-.45, .47,-.406, .25,-.623, .098,-.613]
];
const snake=[
  [.68,.46, .39,.416, .071,.504],
  [.68,.60, .39,.65, .071,.926],
  [.68,.14, .45,.114, .27,-.02, .073,.059],
  [.68,-.06, .45,-.11, .27,-.29, .073,-.24]
];

// The sole goes backwards at ground speed during stance. On the return
// stroke the ankle folds early and extends again before the next plant.
function step(phase,duty,length,lift){
  const t=phase-Math.floor(phase);
  const swing=clamp((t-duty)/(1-duty));
  const f=swing*swing*(3-2*swing);
  const up=sin(PI*swing)**2;
  return {z:length*(duty*.5-t+f),y:lift*up,toe:up*(.34-.55*f)};
}

export function prepareProwl(model,bones,id){
  const lion=id==='manticore';
  if(!lion&&id!=='mushussu')return ()=>{};
  model.updateWorldMatrix(true,true);
  const q=new Quaternion(),inv=new Quaternion(),turn=new Quaternion(),e=new Euler();
  const origin=new Vector3(),start=new Vector3(),up=new Vector3(0,1,0);
  // Rotate about a calibrated skin anchor rather than the exported
  // transform's origin. Align to the court for legs, to the parent
  // for a travelling wave along a spine or tail.
  function pivot(bone,point=bone.getWorldPosition(new Vector3())){
    const bind=bone.getWorldQuaternion(new Quaternion());
    const parent=bone.parent.getWorldQuaternion(new Quaternion());
    const socket=bone.parent.worldToLocal(point.clone());
    const offset=bone.worldToLocal(point.clone()).multiply(bone.scale);
    return {
      origin(){
        bone.parent.updateWorldMatrix(true,false);
        return start.copy(socket).applyMatrix4(bone.parent.matrixWorld)
          .sub(origin).applyQuaternion(inv.copy(turn).invert());
      },
      set(x,y=0,z=0,absolute=false){
        q.setFromEuler(e.set(x,y,z,'YXZ')).multiply(bind);
        if(absolute){
          q.premultiply(turn);
          bone.parent.getWorldQuaternion(inv);
        }else inv.copy(parent);
        bone.quaternion.copy(q.premultiply(inv.invert()));
        bone.position.copy(socket).sub(start.copy(offset).applyQuaternion(bone.quaternion));
      }
    };
  }
  const pelvis=pivot(bones.spine_01),chest=pivot(bones.spine_02);
  const neck=pivot(bones.neck),head=pivot(bones.head);
  const jaw=bones.mandible&&pivot(bones.mandible);
  const curl=[
    [0,.707,-.03],[0,.68,-.23],[0,.60,-.369],[-.014,.51,-.49],[-.012,.40,-.58],
    [.035,.265,-.625],[.12,.179,-.585],[.224,.134,-.46],[.28,.128,-.295],[.269,.11,-.14]
  ];
  const tail=Array.from({length:lion?9:10},(_,i)=>pivot(
    bones['tail_'+String(i+1).padStart(2,'0')],lion?undefined:new Vector3(...curl[i])));
  const legs=(lion?cat:snake).map((profile,i)=>{
    const fore=i<2,left=i%2===0;
    const prefix=(fore?'fore_':'hind_')+(left?'L':'R');
    const names=[prefix+'_01',prefix+'_02'];
    if(!fore)names.push(prefix+'_03');
    names.push((fore?'hand_':'foot_')+(left?'L':'R'));
    const chain=names.map((name,k)=>{
      const j=k*2,dy=(profile[j+2]??profile[j])-profile[j],dz=(profile[j+3]??profile[j+1])-profile[j+1];
      const point=bones[name].getWorldPosition(new Vector3());
      point.y=profile[j];point.z=profile[j+1];
      return {...pivot(bones[name],point),len:hypot(dy,dz),angle:atan2(dz,-dy)};
    });
    const [a,b,c]=chain,ankle=chain.at(-1);
    const sole=profile.at(-2),rest=profile.at(-1);
    const centre=lion?(fore?.46:-.49):(fore?.59:-.084);

    return function poseLeg(u,flip,swipe,side){
      const {stride,run,bound,pounce,stalk}=u;
      const walk=step(stride+.5*(left===fore),.56,lion?1.28:1.04,.126);
      const gallop=step(stride-(fore?0:.47)-(left?.105:0),.286,lion?2.18:1.84,.248);
      const y=lerp(walk.y,gallop.y,bound);
      const z=lerp(walk.z,gallop.z,bound);
      // The leading forepaw rakes high. The opposite paw prepares to
      // land. Both back legs finish the push with the hocks extended.
      const extension=fore?(lion?.63:.475)+(left?.035:-.09):-.49;
      const lift=fore?(lion?.44:.24)+(left?.105:-.075):.205;
      const tuck=foldAt(flip,fore?0:.078);
      const lead=fore&&side===(left?1:-1)?swipe:0;
      const gather=fore&&!lead?swipe:0;
      const footY=lerp(sole+lerp(y*run,lift,pounce)+.18*lead-.11*gather,
        sole+(fore?.295:.253),tuck);
      const swept=fore?max(-.29,z):min(.282,z);
      const footZ=lerp(lerp(lerp(rest,centre+swept,run),centre+extension,pounce)
        +.23*lead-.29*gather,centre+(fore?-.146:.115),tuck);
      const toe=lerp(lerp(run*lerp(walk.toe,gallop.toe,bound),fore?-.26:.43,pounce)
        +.34*lead,fore?.83:.59,tuck);
      const hip=a.origin();
      let dy=hip.y-footY,dz=footZ-hip.z;
      const hock=atan2(dz,dy)+.21+.24*stalk-.62*pounce-.36*tuck;
      if(!fore){
        dy-=c.len*cos(hock);dz-=c.len*sin(hock);
      }
      // Solve in the sagittal plane. The elbow points back, the
      // knee points forward and the paw remains level on contact.
      const d=max(Math.abs(a.len-b.len)+.001,min(hypot(dy,dz),a.len+b.len-.001));
      const axis=atan2(dz,dy),bend=fore?-1:1;
      const alpha=acos((a.len*a.len+d*d-b.len*b.len)/(2*a.len*d));
      const beta=acos((b.len*b.len+d*d-a.len*a.len)/(2*b.len*d));
      // Turn the entire reach plane from the shoulder rather than
      // stretching the wrist. The paw sweeps out as the prey slips past.
      const rake=lead*(.34*side+.82*(u.turnHead||0));
      a.set(a.angle-axis-bend*alpha,rake,0,true);
      b.set(b.angle-axis+bend*beta,rake,0,true);
      if(!fore)c.set(c.angle-hock,0,0,true);
      ankle.set(toe,rake*1.07,side*lead*.25,true);
    };
  });

  return function pose(u,ms){
    const {stalk,pounce,bound,run,bank,look=0}=u;
    const flip=u.flip||0,tuck=foldAt(flip,.026);
    const swipe=lion?u.swipe||0:0,side=Math.sign(u.paw||0);
    const gaze=lion?u.turnHead||0:0;
    const sight=lerp(look,gaze,Math.abs(gaze))*(1-tuck);
    const twist=.27*swipe*side+.22*gaze;
    const phase=u.stride*tau,t=ms/1000;
    const movement=run*(1-pounce)*(1-.76*stalk)*(1-tuck);
    const swing=movement*lerp(sin(2*phase),cos(phase+.4),bound);
    const breath=sin(4.1*t)*(1-run)*(1-pounce);
    const hurt=u.clip==='hit'?sin(PI*clamp((ms-u.start)/u.duration))**2:0;
    const recoil=u.clip==='attack'?sin(PI*clamp((ms-u.start-330)/250)):0;
    origin.set(u.x||0,u.arc,u.z||0);
    turn.setFromAxisAngle(up,u.yaw);
    // Load the haunches first. The shoulders travel lower than the
    // pelvis and the head counter-rotates to hold the sightline.
    const load=(lion?.134:.172)*stalk+.062*recoil+.062*hurt;
    const bounce=.052*swing+.009*breath-.087*movement+.037*hurt;
    const arch=(lion?.045:.108)*stalk+.088*swing+.09*hurt-.075*pounce;
    pelvis.set(arch+.14*tuck,.04*sin(phase)*movement-.24*twist);
    bones.spine_01.position.y+=(bounce-load)/model.scale.y;
    bones.spine_01.position.z+=(-.09*stalk-.092*hurt+.065*pounce)/model.scale.z;
    chest.set(-.67*arch+.06*stalk+.16*tuck,.19*sight+twist,-.28*side*swipe);
    neck.set((lion?-.18:.84)*stalk+(lion?.04:.97)*pounce-.18*hurt+(lion?.24:.71)*tuck,
      .34*sight+.18*gaze,.11*side*swipe);
    head.set((lion?.065:-.79)*stalk+(lion?.04:-.31)*pounce+.21*hurt+.24*tuck,
      .47*sight+.18*gaze-.085*side*swipe,-.6*bank+.17*hurt+.12*side*swipe);
    jaw?.set(.04+.075*stalk+.38*pounce-.22*recoil*pounce);
    // Alternate compression and release along the flexible tail.
    for(let i=0;i<tail.length;i++){
      const wave=sin(phase-i*.55)*movement;
      const sweep=.034*sin(4*t-.5*i)+.066*wave+.29*bank;
      const uncurl=i===0?.115-.65*arch+1.62*load-.83*bounce+.18*movement+.49*movement*(1-movement):
        -.047+.275*movement+.32*pounce;
      const coil=lion?.051*stalk-.071*pounce:uncurl;
      const wrap=foldAt(flip,i*.009);
      const curl=lion?(i<2?-.06:.09):(i===0?.37:-.049);
      tail[i].set(lerp(coil,curl,wrap)+.018*wave,sweep-.13*twist);
    }
    for(const leg of legs)leg(u,flip,swipe,side);
  };
}
