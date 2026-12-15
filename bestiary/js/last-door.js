// The Last Door. Distances are measured from the hoof line in the authored
// assets at the strike frame, before the board fits each model to its cell.
import * as T from 'three';

const contact=.595;
const reach={
  attack:  [2.11,2.14,2.32],
  attack2: [1.80,1.79,1.90],
  attack3: [1.92,1.95,2.20],
  attack4: [1.91,1.90,2.06],
  cast:    [2.10,2.24,2.77]
};
const smooth=t=>{t=T.MathUtils.clamp(t,0,1);return t*t*(3-2*t)};

export function runningBull(f){
  return f.cid==='kusarikku' && f.modelKey==='ranks/nocturne/kusarikku-'+f.star && !!f.acts?.cast;
}

export function cueBull(f,target,clip,play){
  // Mana can trigger a cast immediately before a basic. Preserve the rush
  // until impact and attach the following damage to that same contact.
  const rush=f.acts.cast;
  if(clip!=='cast' && f.active===rush && rush.isRunning()){
    const left=contact*rush.getClip().duration-rush.time;
    if(left>0)return left/rush.getEffectiveTimeScale();
  }
  const action=f.acts[clip],u=f.unit;
  const speed=(u?.as||.6)*(u?.asMul||1)*(1+(u?.buffs||[]).reduce((n,b)=>n+(b.as||0),0));
  const duration=clip==='cast'?1.32:Math.min(action.getClip().duration*.62,.9/Math.max(.6,speed));
  play(f,clip);
  action.setEffectiveTimeScale(action.getClip().duration/duration);
  f.lunge=0;
  f.faceT=duration*contact+.1;
  f.bullStrike={action,target,extent:reach[clip][f.star-1]*f.bullScale};
  return duration*contact;
}

export function bullFrame(f){
  const {action,target,extent}=f.bullStrike;
  if(f.dead || f.active!==action || !action.isRunning()){
    f.bullStrike=null;
    return;
  }
  if(!target)return;
  // Keep the backstep and three hoof plants. At close range make room
  // during the gather. Farther away, close the gap during the drive.
  const phase=action.time/action.getClip().duration;
  const gap=Math.hypot(target.g.position.x-f.g.position.x,target.g.position.z-f.g.position.z);
  const offset=T.MathUtils.clamp(gap-.09*target.size-extent,-.94,.92);
  const entry=offset<0?.46*smooth(phase/.18)+.54*smooth((phase-.2)/.38):smooth((phase-.2)/.38);
  f.body.position.z+=offset*entry*(1-smooth((phase-.68)/.32));
}

// A single reusable buffer for shingle kicked off the stone. Sample the
// clip clock directly so a backwards Gallery scrub restores the same pose.
export function bullDust(model,form,lite){
  const rig=model.getObjectByName('spine_01')?.parent?.parent;
  if(!rig)return null;
  const chips=lite?6:14;
  const geometry=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(3*chips*4),3);
  const tint=new T.BufferAttribute(new Float32Array(3*chips*4),3);
  geometry.setAttribute('position',pos);geometry.setAttribute('color',tint);
  const material=new T.PointsMaterial({size:.015,transparent:true,depthWrite:false,vertexColors:true,opacity:.76});
  const motes=new T.Points(geometry,material);
  motes.name='Threshold dust';motes.frustumCulled=false;motes.visible=false;rig.add(motes);
  const plants=[[.205,-1,-.38],[.331,1,.021],[.44,-1,.536],[.537,1,1.09]];
  const steps={cast:[-1,1.48],attack:[1,.98],attack2:[-1,.95],attack3:[-1,1.10],attack4:[1,1.04]};
  function update(name,t){
    const step=steps[name];
    motes.visible=false;
    if(!step)return;
    let count=0;
    for(const [at,side,z] of plants){
      if(t<at || t>at+.16)continue;
      for(let j=0;j<chips;j++){
        const a=j*2.4+z,age=(t-at)/(.12+.04*Math.cos(3*a));
        if(age>=1)continue;
        const r=.05+age*(.18+.12*Math.sin(a*5));
        const x=side*step[0]*(.34+.035*(form.star-2));
        pos.setXYZ(count,x+Math.cos(a)*r,-.986+age*(1-age)*(.45+.3*Math.sin(7*a)),z*step[1]-.04+Math.sin(a)*r-.10*age);
        const value=(1-age)*(.5+.3*Math.sin(a*4));
        tint.setXYZ(count,value,value*.63,value*.33);
        count++;
      }
    }
    motes.visible=count>0;
    geometry.setDrawRange(0,count);pos.needsUpdate=tint.needsUpdate=true;
  }
  return {update,dispose(){motes.removeFromParent();material.dispose();geometry.dispose()}};
}
