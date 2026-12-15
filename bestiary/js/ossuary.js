// The Ossuary. Contact distances are in the authored rig's forward axis at
// 59.5% of each clip. Only the body moves, never the board piece or its cell.
import * as T from 'three';

const reach={
  attack: [1.65,1.69,1.75],
  attack2:[1.68,1.70,1.74],
  attack3:[2.06,2.10,2.00],
  attack4:[1.39,1.44,1.50]
};
const contact=.595, launch=.566, arrival=.747;
const ease=x=>T.MathUtils.smoothstep(x,0,1);
const up=new T.Vector3(0,1,0);

export function cueOssuary(f,targets,clip,play){
  // A mana cast and a basic can land on adjacent ticks. Finish the volley
  // before allowing a new clip to take control of the tail.
  const cast=f.acts.cast;
  if(clip!=='cast' && f.active===cast && cast.isRunning()){
    const left=arrival*cast.getClip().duration-cast.time;
    if(left>0)return left/cast.getEffectiveTimeScale();
  }
  const action=f.acts[clip],u=f.unit;
  const speed=(u?.as||.6)*(u?.asMul||1)*(1+(u?.buffs||[]).reduce((n,b)=>n+(b.as||0),0));
  const duration=clip==='cast'?1.18:Math.min(action.getClip().duration*.64,.91/Math.max(.6,speed));
  const lag=duration*(clip==='cast'?arrival:contact);
  play(f,clip);
  action.setEffectiveTimeScale(action.getClip().duration/duration);
  f.lunge=0;
  f.faceT=lag+.09;
  f.performance.aim(targets);
  f.ossuaryStrike={action,target:targets[0],reach:reach[clip]?.[f.star-1]};
  return lag;
}

export function ossuaryFrame(f){
  const {action,target,reach}=f.ossuaryStrike;
  if(f.dead||f.active!==action||!action.isRunning()){
    f.ossuaryStrike=null;
    return;
  }
  if(!target||!reach)return;
  const t=action.time/action.getClip().duration;
  const gap=Math.hypot(target.g.position.x-f.g.position.x,target.g.position.z-f.g.position.z);
  const step=T.MathUtils.clamp(gap-.09*target.size-reach*f.performance.scale*f.size,-.94,1.05);
  const advance=step<0?ease(t/.55):ease((t-.21)/.37);
  f.body.position.z+=step*advance*(1-ease((t-.68)/.32));
}

// The same clock drives Gallery scrubbing and both arenas. All transient
// material and colour changes belong to one instance, including mirrored teams.
export function ossuaryPerformance(model,form,lite){
  const rig=model.children[0],tail=rig?.getObjectByName('tail_09');
  if(!tail)return null;
  const group=new T.Group();
  group.name='Tail Spines';
  const shape=new T.LatheGeometry([[-.245,.0002],[-.055,.034],[-.025,.021],[.022,.028],[.208,.0002]]
    .map(([h,r])=>new T.Vector2(r,h)),lite?5:9);
  const ivory=new T.MeshStandardMaterial({color:0xf4e3bd,metalness:.17,roughness:.38,emissive:0x263542});
  const quills=Array.from({length:3},()=>{
    const m=new T.Mesh(shape,ivory);m.visible=false;group.add(m);return m;
  });
  const eyes=[],gems=[],restore=[];
  let coat=null,base,rows,tear,ash;
  const head=rig.getObjectByName('head'),hip=rig.getObjectByName('spine_01');
  const origin=hip.position.z;
  const ascended=form.star===3;
  if(ascended){
    rig.traverse(o=>{
      if(!o.isSkinnedMesh)return;
      const mat=o.material,kind=mat.name.split(' ').pop();
      if(kind==='soul'||kind==='lit'){
        const own=o.material=mat.clone();
        (kind==='soul'?eyes:gems).push(own);
        restore.push(()=>{o.material=mat;own.dispose()});
      }
      if(kind!=='hide')return;
      // The ivory plating follows the last nine bones of this skeleton.
      const source=o.geometry,copy=o.geometry=source.clone();
      restore.push(()=>{o.geometry=source;copy.dispose()});
      coat=copy.attributes.color;base=source.attributes.color;
      rows=Array.from({length:9},()=>[]);
      const joint=copy.attributes.skinIndex;
      const segments=o.skeleton.bones.map(b=>/^tail_0[1-9]$/.test(b.name)?Number(b.name.slice(-1))-1:-1);
      for(let i=0;i<coat.count;i++){
        const segment=segments[joint.getX(i)];
        if(segment>=0&&base.getY(i)>.071)rows[segment].push(i);
      }
    });
    const cloud=new T.BufferGeometry();
    cloud.setAttribute('position',new T.BufferAttribute(new Float32Array((lite?16:54)*3),3));
    ash=new T.Points(cloud,new T.PointsMaterial({color:0xc7d7ea,size:1.55,sizeAttenuation:false,
      transparent:true,opacity:.46,depthWrite:false}));
    ash.name='Silver ash';ash.frustumCulled=false;group.add(ash);
    tear=new T.Mesh(new T.SphereGeometry(.011,8,6),new T.MeshStandardMaterial({color:0xcee6e1,emissive:0x435765,roughness:.16}));
    tear.position.set(-.074,-.344,.513);tail.add(tear);
  }
  let lit=false;
  function pulse(clip,t){
    if(!ascended)return;
    const cast=clip==='cast',beat=Math.exp(-(((t-.57)/.097)**2));
    for(const m of eyes)m.emissiveIntensity=1.05+(cast?3.55:clip.startsWith('attack')?1.98:0)*beat;
    for(const m of gems)m.emissiveIntensity=1.84+.56*Math.sin(t*Math.PI*2)+(cast?6.7*beat:0);
    tear.visible=!cast||t<.51||t>.92;
    tear.scale.set(.78,1.66+.36*Math.cos(t*Math.PI*2),.78);
    const p=ash.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=(i*.618034+t)%1,a=i*1.362+Math.sin(t*2*Math.PI+.31*i)*.28;
      const radius=.37+.115*(1+Math.sin(i*4.3));
      p.setXYZ(i,radius*Math.sin(a)+head.position.x,-.72+1.59*u,.39+radius*Math.cos(a)+hip.position.z-origin);
    }
    p.needsUpdate=true;
    const active=cast&&t>.16&&t<.72;
    if(!coat||(!active&&!lit))return;
    lit=active;
    for(let j=0;j<9;j++){
      const a=active?.83*Math.exp(-(((t-.247-j*.0385)/.061)**2)):0;
      for(const i of rows[j])coat.setXYZ(i,Math.min(1,base.getX(i)+a*.44),
        Math.min(1,base.getY(i)+a*.76),Math.min(1,base.getZ(i)+a));
    }
    coat.needsUpdate=true;
  }
  const count=lite?6:14;
  const points=new T.BufferGeometry(),dustPos=new T.BufferAttribute(new Float32Array(6*count*3),3);
  points.setAttribute('position',dustPos);
  const dust=new T.Points(points,new T.PointsMaterial({color:0xc39d7d,size:.016,opacity:.6,depthWrite:false,transparent:true}));
  dust.name='Paw dust';dust.visible=false;dust.frustumCulled=false;group.add(dust);
  const contacts=[[.195,-1,.52,.48],[.31,1,.59,.57],[.488,1,-.45,.72],[.652,-1,.55,1.2],[.66,1,.43,.92],[.815,-1,-.45,.42]];
  const travel={cast:.41,attack:.55,attack2:.64,attack3:.84,attack4:.48};
  function scatter(clip,t){
    let n=0;
    if(travel[clip])for(const [at,s,z,gain] of contacts){
      if(t<at||t>at+.18)continue;
      for(let i=0;i<count;i++){
        const a=i*2.4+z,k=(t-at)/(.14+.04*Math.cos(a*4));
        if(k>=1)continue;
        const r=k*(.12+.06*Math.cos(5*a));
        dustPos.setXYZ(n++,.22*s+r*Math.cos(a),-.793+gain*k*(1-k)*.39,
          z+travel[clip]*(at<.4?.28:1)+r*Math.sin(a)-k*.12);
      }
    }
    dust.visible=n>0;
    if(n){points.setDrawRange(0,n);dustPos.needsUpdate=true}
  }
  rig.add(group);
  const from=new T.Vector3(),to=new T.Vector3(),dir=new T.Vector3();
  let targets=null,launched=false;
  function update(clip,t){
    scatter(clip,t);pulse(clip,t);
    const flying=clip==='cast'&&t>=launch&&t<arrival;
    if(!flying)launched=false;
    if(flying&&!launched){
      // During a live cast take the tip once, before the recovery curl.
      // A scrub into mid-flight in the Gallery uses the measured release point.
      if(targets){
        from.set(-.074,-.344,.513);
        rig.worldToLocal(tail.localToWorld(from));
      }else from.set(.22,.844-(3-form.star)*.058,1.018-(3-form.star)*.058);
      launched=true;
    }
    for(let i=0;i<3;i++){
      const q=quills[i],k=[0,-1,1][i],start=launch+Math.abs(k)*.014;
      const actor=targets?.[i];
      q.visible=flying&&t>=start&&(!targets||!!actor?.g);
      if(!q.visible)continue;
      const u=(t-start)/(arrival-start);
      if(actor){
        to.set(0,.52*actor.size,0);
        rig.worldToLocal(actor.g.localToWorld(to));
      }else to.set(.22+.82*k,from.y-.884-.33*k,from.z+2.18);
      const arc=actor?.27:.19;
      q.position.lerpVectors(from,to,u);q.position.y+=arc*u*(1-u);
      dir.subVectors(to,from);dir.y+=arc*(1-2*u);
      q.quaternion.setFromUnitVectors(up,dir.normalize());
      q.scale.setScalar(Math.min(1,u*10));
    }
  }
  return {ossuary:true,scale:rig.scale.x,aim(list){targets=list.slice(0,3);launched=false},update,
    dispose(){
      group.removeFromParent();points.dispose();dust.material.dispose();shape.dispose();ivory.dispose();
      if(ash){ash.geometry.dispose();ash.material.dispose()}
      if(tear){tear.removeFromParent();tear.geometry.dispose();tear.material.dispose()}
      for(const reset of restore)reset();
      targets=null;
    }};
}
