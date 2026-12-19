// The Ossuary. Contact distances are in the authored rig's forward axis at
// 59.5% of each clip. Only the body moves, never the board piece or its cell.
import * as T from 'three';

// The four strikes alternate forepaws. These reaches are measured from
// the planted root through the cutting edge of each claw at contact.
const reach={attack:2.62,attack2:2.06,attack3:2.62,attack4:2.06};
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
  f.ossuaryStrike={action,target:targets[0],reach:reach[clip]};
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

// Each trail is two intersecting tapered strips. Batch all three into one
// draw call, retaining their silhouettes from the board and gallery cameras.
function trails(group,lite){
  const segments=lite?5:11;
  const geo=new T.BufferGeometry(),indices=[],colours=[];
  const pos=new T.BufferAttribute(new Float32Array(3*4*(segments+1)*3),3);
  for(let q=0;q<3;q++){
    for(let j=0;j<=segments;j++){
      const a=(q*(segments+1)+j)*4,gain=(1-j/segments)**1.5;
      for(let k=0;k<4;k++)colours.push(gain,gain*.30,gain*.062);
      if(j!==segments)for(const k of [a,a+2])indices.push(k,k+1,k+4,k+1,k+5,k+4);
    }
  }
  geo.setIndex(indices);geo.setAttribute('position',pos);
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.89,
    blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,toneMapped:false}));
  mesh.material.forceSinglePass=true;
  mesh.name='Ember wakes';mesh.visible=false;mesh.frustumCulled=false;group.add(mesh);
  const p=new T.Vector3(),side=new T.Vector3(),normal=new T.Vector3();
  let used=0;
  return {
    draw(from,to,direction,progress,arc){
      side.crossVectors(direction,up);
      if(side.lengthSq()<1e-7)side.set(1,0,0);
      side.normalize();normal.crossVectors(side,direction).normalize();
      for(let j=0;j<=segments;j++){
        const s=j/segments,u=Math.max(0,progress-s*.66),w=.044*(1-s)*ease(progress*10);
        p.lerpVectors(from,to,u);p.y+=arc*u*(1-u);
        for(const v of [side,normal]){
          pos.setXYZ(used++,p.x+w*v.x,p.y+w*v.y,p.z+w*v.z);
          pos.setXYZ(used++,p.x-w*v.x,p.y-w*v.y,p.z-w*v.z);
        }
      }
    },
    flush(){
      mesh.visible=used>0;
      if(used){pos.needsUpdate=true;geo.setDrawRange(0,used/(4*(segments+1))*segments*12)}
      used=0;
    },
    dispose(){mesh.material.dispose();geo.dispose()}
  };
}

function charge(group){
  const n=32,pixels=new Uint8Array(4*n*n);
  for(let i=0;i<n*n;i++){
    const x=((i%n)+.5)/n*2-1,y=(Math.floor(i/n)+.5)/n*2-1;
    const f=Math.max(0,1-Math.hypot(x,y));
    pixels.set([255,118+136*f**4,28+161*f**5,255*f**2],i*4);
  }
  const map=new T.DataTexture(pixels,n,n);
  map.magFilter=T.LinearFilter;map.needsUpdate=true;
  const glow=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  glow.name='Venom flare';glow.visible=false;group.add(glow);
  return {glow,dispose(){glow.material.dispose();map.dispose()}};
}

// The gallery can jump straight to a frame in mid-flight. Use the measured
// launch socket at the release key instead of the hook's current, curled pose.
const releasePoints=[[.408,2.257,-.188],[.374,2.669,.337],[.687,2.773,.692]];
export function ossuaryPerformance(model,form,lite){
  const rig=model.children[0],tip=rig?.getObjectByName('launch');
  if(!tip)return null;
  const group=new T.Group();
  group.name='Tail Spines';
  const shape=new T.LatheGeometry([[-.356,.001],[-.122,.043],[-.079,.026],[.045,.061],[.345,.001]]
    .map(([h,r])=>new T.Vector2(r,h)),lite?5:9);
  const ivory=new T.MeshStandardMaterial({color:0xf4e3bd,metalness:.17,roughness:.38,emissive:0xf67723,emissiveIntensity:1.14});
  const shots=Array.from({length:3},()=>{
    const mesh=new T.Mesh(shape,ivory);
    mesh.visible=false;group.add(mesh);
    return {mesh,source:new T.Vector3(),fired:false};
  });
  const eyes=[];
  rig.traverse(o=>{
    if(!o.isSkinnedMesh||!/(?:^| )(amber|ivory)$/.test(o.material.name))return;
    const base=o.material,lit=base.clone();o.material=lit;
    eyes.push({o,base,lit});
  });
  const wake=trails(group,lite),flare=charge(group);
  const paws=['L','R'].map(k=>rig.getObjectByName('paw_front_'+k));
  const count=lite?7:18;
  function cloud(name,colour,size,bursts,light){
    const attr=new T.BufferAttribute(new Float32Array(count*bursts*3),3);
    const geo=new T.BufferGeometry().setAttribute('position',attr);
    const mat=new T.PointsMaterial({color:colour,size,transparent:true,depthWrite:false,opacity:light?.92:.67,
      blending:light?T.AdditiveBlending:T.NormalBlending});
    const points=new T.Points(geo,mat);
    points.name=name;points.visible=false;points.frustumCulled=false;group.add(points);
    let n=0;
    return {
      burst(p,k){
        if(k<0||k>=1)return;
        for(let j=0;j<count;j++){
          const v=k*(1+.45*Math.sin(j*2.37)**2);
          if(v>=1)continue;
          const a=j*2.4,r=v*((light?.64:.31)+.12*Math.cos(5*a));
          attr.setXYZ(n++,p.x+r*Math.cos(a),p.y+v*(1-v)*(light?1.86:.63),p.z+r*Math.sin(a)-v*.1);
        }
      },
      flush(){
        points.visible=n>0;
        if(n){geo.setDrawRange(0,n);attr.needsUpdate=true}
        n=0;
      },
      dispose(){geo.dispose();mat.dispose()}
    };
  }
  const dust=cloud('Paw dust',0xc39d7d,.046,2,false);
  const sparks=cloud('Spine impacts',0xffad54,.064,3,true);
  rig.add(group);
  const socket=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3(),dir=new T.Vector3(),paw=new T.Vector3();
  let targets=null;
  function update(clip,t){
    const cast=clip==='cast',strike=clip.startsWith('attack');
    if(cast||strike){
      for(let i=0;i<2;i++){
        const at=cast?.54+.065*i:.552+.059*i;
        if(!paws[i]||t<at||t>at+.163)continue;
        paw.set(0,-.126,.176);rig.worldToLocal(paws[i].localToWorld(paw));paw.y=.016;
        dust.burst(paw,(t-at)/.163);
      }
    }
    dust.flush();
    const power=cast?ease((t-.17)/.36)*ease((.72-t)/.106):0;
    for(const {base,lit} of eyes){
      const flash=strike?1.74*Math.exp(-(((t-contact)/.092)**2)):0;
      lit.emissiveIntensity=base.emissiveIntensity*(1+power*4.3+flash);
    }
    const {glow}=flare;
    glow.visible=power>0;
    if(glow.visible){
      rig.worldToLocal(tip.getWorldPosition(socket));
      glow.position.copy(socket);
      glow.scale.setScalar(.17+power*(.83+.082*Math.cos(56*t)));glow.material.opacity=power;
    }
    for(let i=0;i<shots.length;i++){
      const shot=shots[i],q=shot.mesh,actor=targets?.[i],start=launch+i*.019;
      const active=cast&&t>=start&&t<arrival+.136&&(!targets||actor?.g);
      q.visible=!!active&&t<arrival;
      if(!active){shot.fired=false;continue}
      if(actor){
        // Keep the release point fixed in world space while a moving
        // victim and the recovering tail pull away from one another.
        if(!shot.fired){tip.getWorldPosition(shot.source);shot.fired=true}
        rig.worldToLocal(from.copy(shot.source));
        if(actor.body)actor.body.localToWorld(to.set(0,.52,0));
        else actor.g.localToWorld(to.set(0,.52*actor.size,0));
        rig.worldToLocal(to);
      }else{
        from.fromArray(releasePoints[form.star-1]);
        to.set((i-1)*1.46,.15,3.52-.34*Math.abs(i-1));
      }
      if(!q.visible){sparks.burst(to,(t-arrival)/.136);continue}
      const u=(t-start)/(arrival-start),arc=2.01;
      q.position.lerpVectors(from,to,u);q.position.y+=arc*u*(1-u);
      dir.subVectors(to,from);dir.y+=arc*(1-2*u);dir.normalize();
      q.quaternion.setFromUnitVectors(up,dir);
      q.scale.setScalar(Math.min(1,u*10));
      wake.draw(from,to,dir,u,arc);
    }
    wake.flush();sparks.flush();
  }
  return {ossuary:true,scale:rig.scale.x,aim(list){
      targets=list.slice(0,3);for(const shot of shots)shot.fired=false;
    },update,
    dispose(){
      group.removeFromParent();dust.dispose();sparks.dispose();wake.dispose();flare.dispose();
      shape.dispose();ivory.dispose();
      for(const {o,base,lit} of eyes){o.material=base;lit.dispose()}
      targets=null;
    }};
}
