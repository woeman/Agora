import {wingImpact} from './bright-wings.js';
import {byId} from './data.js';
// Bestiary IV. The simulation supplies every enemy, damage event and landing cell.
// Match each delayed visual to its own event. A simultaneous hit can never borrow its delay.
import * as T from 'three';
const PI=Math.PI,V=T.Vector3,Y=new V(0,1,0),Z=new V(0,0,1);
const gold=0xffc93e,blue=0x124aff,sky=0x32caff,ice=0x30f5ff,sea=0x117aff,rose=0xff42b3,white=0xfffee4,jade=0x4effc8;
const ease=t=>{t=Math.max(0,Math.min(t,1));return t*t*(3-2*t)};
const palette={djinn:[blue,sky],marid:[sea,ice],peri:[rose,jade]};
export const fourthRig=f=>!!(f?.acts?.cast&&Object.hasOwn(palette,f.cid));
// Short ribbons are triangle strips. Width stays visible on mobile renderers.
function band(g,c,w,n,fn){
 const pos=new T.BufferAttribute(new Float32Array((n+1)*6),3),geo=new T.BufferGeometry(),ix=[];
 geo.setAttribute('position',pos);
 for(let j=0;j<n;j++){const a=j*2;ix.push(a,a+1,a+2,a+1,a+2,a+3)}
 geo.setIndex(ix);
 const mat=new T.MeshBasicMaterial({color:c,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false});
 mat.forceSinglePass=true;
 const m=new T.Mesh(geo,mat);m.frustumCulled=false;g.add(m);
 const a=new V(),b=new V();
 for(let j=0;j<=n;j++){
   fn(j/n,a,b);pos.setXYZ(2*j,a.x,a.y,a.z);
   b.multiplyScalar(w).add(a);pos.setXYZ(2*j+1,b.x,b.y,b.z);
 }
 return m;
}
function arc(g,col,r,w,start=0,end=2*PI,tip=false){
 return band(g,col,w,Math.max(16,Math.ceil(13*(end-start))),(t,a,b)=>{
  const l=start+(end-start)*t,s=Math.sin(l),c=Math.cos(l);
  a.set(r*c,r*s,0);b.set(c,s,0).multiplyScalar(tip?Math.sin(PI*t):1);
 });
}
function flare(g,c,n,r,l,w){
 return band(g,c,w,n*3,(t,a,b)=>{
  const i=Math.round(t*3*n),theta=2*PI*(Math.floor(i/3)+(i%3-.7)*.073)/n;
  const s=Math.sin(theta),co=Math.cos(theta),rr=r+(i%3===1?l*(.55+.45*Math.cos(i*1.17)**2):0);
  a.set(co*rr,s*rr,0);b.set(-s,co,0).multiplyScalar(i%3===1?1:0);
 });
}
function mount(B,name,life,paint,delay=0){
 const m=new T.Group();m.name=name;m.visible=false;B.S.add(m);
 B.fx.push({kind:'gen',m,life,t:-delay,upd(x,k){
   if(k< -1e-6)return;
   m.visible=true;paint(m,x,Math.min(1,Math.max(0,k)));
 }});
 return m;
}
function tint(g,alpha){g.traverse(o=>{if(o.material)o.material.opacity=Math.min(1,Math.max(0,alpha))})}
function flat(m){m.rotation.x=-PI/2;return m}
function aimCamera(B,m){m.quaternion.copy(B.C.quaternion)}
// Points are in local bone space. The named attachments follow the pose and star scale.
function socket(f,name,x,y,z){
 const joint=f.body.getObjectByName(name);
 return p=>joint?joint.localToWorld(p.set(x,y,z)):p.copy(f.g.position).setY(.7*f.size);
}
function mark(f){
 if(fourthRig(f)){
  if(f.cid==='djinn')return socket(f,'spine_02',-.0095,.0822,.1645);
  if(f.cid==='marid')return socket(f,'spine_02',.08587,.25522,.34681);
  return socket(f,'spine_02',.0514,.0255,.0783);
 }
 return p=>p.copy(f.g.position).setY(.62*f.size+.08);
}
function release(f,other){
 if(f.cid==='marid')return other?socket(f,'hand_L',.0105,.14775,.0382):socket(f,'hand_R',.00609,.22036,-.00258);
 const left=(f.cid==='peri')!==other;
 return socket(f,left?'hand_L':'hand_R',0,.135,0);
}
function spark(B,target,delay,pair,major=false){
 const read=mark(target),r=major?.36:.242;
 const g=mount(B,'B4 contact',major?.31:.21,(o,x,k)=>{
  if(!x.started){
   x.started=true;read(o.position);
   if(major)B.shake=Math.max(B.shake||0,.09);
  }
  aimCamera(B,o);o.scale.setScalar(.34+.98*ease(k*1.58));tint(o,(1-k)**1.28);
 },delay);
 flare(g,pair[0],major?16:10,.034,r,.046);
 arc(g,pair[1],r*.46,.024);arc(g,white,.017,.048);
 if(major)arc(g,pair[0],r*.73,.011);
}
// A comet takes its starting point from the releasing limb and tracks the selected
// victim up to the frame of contact. Two curved ribbons keep the path legible.
function comet(B,origin,target,delay,flight,col,style,offset=0){
 const dest=mark(target),start=new V(),end=new V(),v=new V(),side=new V(),mid=new V();
 const g=mount(B,'B4 flight',flight,(o,x,k)=>{
  if(!x.launched){origin(start);x.launched=true}
  dest(end);v.subVectors(end,start);side.crossVectors(v,Y).normalize();
  const u=Math.sin(k*PI),h=style==='marid'?.135:.208;
  mid.lerpVectors(start,end,k).addScaledVector(side,offset*u);mid.y+=h*u;
  o.position.copy(mid);
  v.addScaledVector(side,PI*offset*Math.cos(k*PI));v.y+=PI*h*Math.cos(k*PI);
  if(v.lengthSq()>.00001)o.quaternion.setFromUnitVectors(Z,v.normalize());
  o.rotateZ(k*PI*1.2);
  o.scale.setScalar(.65+.35*ease(k*4));
 },delay);
 if(style==='djinn')return blueFire(g);
 if(style==='marid')return waterBall(g);
 for(const sign of [-1,1]){
  const width=style==='peri'?.044:.068;
  band(g,sign>0?col[0]:col[1],width,22,(t,a,b)=>{
    const theta=4.65*t,rad=sign*(style==='peri'?.154:.089)*Math.sin(PI*t);
    a.set(Math.cos(theta)*rad,Math.sin(theta)*rad,-.71*t);
    b.set(Math.sin(theta),-Math.cos(theta),0).multiplyScalar(Math.sin(PI*t)**.7);
  });
 }
 for(let i=0;i<2;i++){
  const core=band(g,i?white:col[1],.076,13,(t,a,b)=>{
   const r=Math.sin(PI*t);a.set(-.04*r,0,.048-.41*t);b.set(r,0,0);
  });core.rotation.z=PI*i/2;
 }
}
function hitWindow(list,event){
 const events=[];
 for(let j=list.indexOf(event)+1;j<list.length;j++){
  const x=list[j];
  if(['cast','stomp','atk','end'].includes(x.t))break;
  events.push(x);
 }
 return events;
}
function align(events,unit,at,timed,kind){
 const hit=events.find(e=>e.u===unit&&((e.t==='dmg'&&e.how===kind)||e.t==='block'));
 if(!hit)return false;
 timed.set(hit,at);
 const n=events.indexOf(hit);
 for(const other of [events[n-1],events[n+1]]){
  if(other?.u===unit&&['crit','die','rise'].includes(other.t))timed.set(other,at);
 }
 return true;
}
export function fourthShot(B,f,target,swing,list,event,timed){
 const second=swing==='attack2'||swing==='attack4',delay=(second?9:7)/30,flight=7/30;
 const col=palette[f.cid],data=hitWindow(list,event);
 f.faceT=.55;
 if(!align(data,event.b,delay+flight,timed,'atk'))return;
 comet(B,release(f,second),target,delay,flight,col,f.cid,swing==='attack3'?.23:swing==='attack4'?-.29:second?-.135:.082);
 spark(B,target,delay+flight,col);
 if(f.cid==='marid')splash(B,target,delay+flight);
}
function charge(B,f,name,at,c1,c2,source){
 const orb=mount(B,name,at+.18,(g,x,k)=>{
  source(g.position);aimCamera(B,g);g.rotateZ(k*1.07);
  g.scale.setScalar(.12+.87*ease(x.t/at)+.32*ease((x.t-at)/.154));
  tint(g,ease(k*3.7)*(1-ease((x.t-at)/.167)));
 });
 arc(orb,c1,.172,.024);arc(orb,c2,.141,.011);
 flare(orb,c1,13,.144,.116,.028);flare(orb,c2,8,.012,.112,.037);
}
function fire(B,f,targets,timed,events){
 const col=palette.djinn;
 charge(B,f,'B4 special',.4,blue,sky,release(f,false));
 charge(B,f,'B4 ember',.4,sky,0x499aff,release(f,true));
 targets.forEach((t,i)=>{
  const start=(12+(i?6+4*(i-1):0))/30,flight=(i?4:6)/30;
  const source=i?mark(targets[i-1]):release(f,false);
  comet(B,source,t,start,flight,col,'djinn',i%2?-.21:.21);
  if(!i)comet(B,release(f,true),t,start,flight,[0x366bff,sky],'djinn',-.21);
  align(events,t.unit.uid,start+flight,timed,'ab');spark(B,t,start+flight,col,true);
  // A thin filament hangs in the air after each leap.
  const a=new V(),b=new V(),dir=new V();
  const trail=mount(B,'B4 cinder',flight+.22,(o,x,k)=>{
   if(!x.ever){source(a);x.ever=true}
   mark(t)(b);o.position.copy(a);dir.subVectors(b,a);
   if(dir.lengthSq()>.00001)o.quaternion.setFromUnitVectors(Z,dir.clone().normalize());
   o.scale.z=dir.length()*Math.min(x.t/flight,1);tint(o,.81*(1-ease((x.t-flight)/.22)));
  },start);
  for(let j=0;j<2;j++)band(trail,j?sky:blue,.028,24,(q,v,w)=>{
   const r=.073*Math.sin(PI*q),th=15*q+j*PI;
   v.set(r*Math.sin(th),r*Math.cos(th),q);w.set(1,.7,0).multiplyScalar(Math.sin(PI*q));
  });
 });
}
// A rolled wave travels from the animated crest to the actual row of victims.
function tide(B,f,targets,timed,events){
 const origin=socket(f,'surge_03',0,.19,.049),col=palette.marid;
 charge(B,f,'B4 special',.5,ice,sea,origin);
 if(!targets.length)return;
 const points=targets.map(t=>t.g.position.clone());
 const xs=points.map(p=>p.x);
 const width=Math.max(...xs)-Math.min(...xs)+1.04;
 const goal=new V((Math.min(...xs)+Math.max(...xs))/2,.09,points[0].z);
 const start=new V(),rolls=[];
 const wave=mount(B,'B4 breaker',.64,(g,x,k)=>{
  if(!x.live){origin(start);x.live=true}
  const p=Math.min(1,x.t/(7/30)),collapse=ease((x.t-7/30)/.4);
  g.position.lerpVectors(start,goal,p);g.scale.set(width*(.1+.9*ease(p)),.13+(.95-.91*collapse)*p,1);
  g.rotation.y=f.side==='A'?PI:0;
  tint(g,.89*(1-collapse));
  rolls.forEach((o,i)=>{o.rotation.z=-.97*p+.55*collapse+i*.15;o.position.y=.58+.05*Math.sin(i*2+x.t*11)});
 },.5);
 for(let i=0;i<6;i++){
  band(wave,[0x1241cd,0x1177ef,0x09b1ff,0x14f6ef,ice,white][i],i===5?.05:.102,66,(t,v,w)=>{
   const h=.063*Math.sin(t*14+i*.54)+.038*Math.cos(t*26+i*.67);
   v.set(t-.5,.071+i*.098+h,-.24*Math.sin(PI*i/5));
   w.set(0,.64+.41*Math.sin(t*16+.8*i)**2,.16);
  });
 }
 const count=Math.min(8,Math.max(2,Math.ceil(width*1.35)));
 for(let j=0;j<count;j++){
  const curl=new T.Group();wave.add(curl);rolls.push(curl);
  curl.position.x=(j+.5)/count-.5;curl.scale.x=1/width;
  arc(curl,ice,.137,.076,-.9,3.8,true);arc(curl,white,.218,.038,.2,3.86,true);
  arc(curl,0x409eff,.083,.037,-1,4.36,true);
 }
 for(const t of targets){
  const dt=22/30;
  align(events,t.unit.uid,dt,timed,'ab');spark(B,t,dt,col,true);
  const wake=mount(B,'B4 foam',.41,(o,x,k)=>{
   o.position.copy(t.g.position).setY(.098);o.scale.setScalar(.29+k*.7);tint(o,1-k);
  },dt);
  flat(arc(wake,ice,.58,.049));flat(arc(wake,white,.49,.016));
 }
}
function wings(B,f,targets,goal,timed,events){
 const target=targets[0],start=f.g.position.clone(),end=goal.clone(),col=palette.peri;
 const halo=mount(B,'B4 special',.66,(o,x,k)=>{
  o.position.copy(start).setY(.66+.19*k);aimCamera(B,o);
  o.scale.setScalar(.46+ease(k*2.43)*.88);tint(o,(1-k)**1.12);
 });
 // Four jewelled lobes stay behind as a brief afterimage.
 for(const sign of [-1,1])for(const top of [false,true]){
  const petal=new T.Group();halo.add(petal);
  petal.rotation.z=sign*(top?.86:2.13);
  for(const i of [0,1])band(petal,i?jade:rose,.031,48,(q,v,w)=>{
   const T=2*PI*q,r=i?.69:1;
   v.set(Math.sin(T)*.15*r,(top?.34:.25)*(1-Math.cos(T))*r,0);
   w.set(Math.sin(T),-Math.cos(T),0);
  });
 }
 if(!target)return;
 const dir=target.g.position.clone().sub(end).setY(0),dist=dir.length();
 if(dist>.01)dir.normalize();
 // The simulation has already chosen a free cell, or left Peri where she was.
 if(end.distanceTo(start)>.05){
  f.g.position.copy(end);f.to.copy(end);
  const light=mount(B,'B4 silk',.48,(g,x,k)=>{
   g.position.copy(start).setY(.58);tint(g,.81*Math.sin(PI*k)**.72);
  });
  const delta=end.clone().sub(start);const side=new V().crossVectors(delta,Y).normalize();
  for(let i=0;i<3;i++)band(light,[rose,jade,gold][i],.041,37,(u,a,b)=>{
   const v=Math.sin(PI*u);a.copy(delta).multiplyScalar(u).addScaledVector(side,(i-1)*.28*v);
   a.y+=v*(.48+.19*Math.cos(PI*3*u+i*2));b.set(0,v,0);
  });
 }
 f.faceT=.57;
 f.g.rotation.y=f.yaw=Math.atan2(dir.x,dir.z);
 const at=14/30;
 f.lunge=f.lungeT=at/.4;f.lungeK=Math.min(1.18,Math.max(.042,dist-.495*f.size-.096*target.size));
 f.lungeDir=dir;
 if(dist>1.76)comet(B,release(f,false),target,9/30,5/30,col,'peri',.17);
 align(events,target.unit.uid,at,timed,'ab');spark(B,target,at,col,true);
 const slash=mount(B,'B4 sweep',.35,(o,x,k)=>{
  o.position.copy(target.g.position).setY(.72);aimCamera(B,o);o.rotateZ(-1.3+ease(k)*2.2);
  o.scale.setScalar(.53+.62*k);tint(o,Math.sin(PI*k)**.61);
 },.32);
 arc(slash,rose,.43,.067,-1.2,1.59,true);arc(slash,jade,.51,.034,-1.4,1.45,true);
}
export function fourthCast(B,f,list,event,goal,timed,replaced){
 const events=hitWindow(list,event);
 const bolts=events.filter(e=>e.t==='bolt');
 const hits=events.filter(e=>(e.t==='dmg'&&e.how==='ab')||e.t==='block');
 const ids=f.cid==='djinn'&&bolts.length?bolts.map(e=>e.b):hits.map(e=>e.u);
 const targets=Array.from(new Set(ids)).map(id=>B.byUid(id)).filter(Boolean);
 if(f.cid==='djinn'){bolts.forEach(x=>replaced.add(x));fire(B,f,targets.slice(0,3),timed,events)}
 if(f.cid==='marid')tide(B,f,targets,timed,events);
 if(f.cid==='peri'){
  if(f.combat){
   f.combat.aim(targets[0]);
   if(ids.length)align(events,ids[0],wingImpact,timed,'ab');
  }else wings(B,f,targets,goal,timed,events);
 }
}

// Five pairs describe one four-point star. Adjacent tips have zero width,
// so the strip can jump to the next star without drawing a connecting line.
function stream(group,color,count,droplet=false){
 const strip=band(group,color,1,count*5-1,(_,a,b)=>{a.set(0,0,0);b.set(0,0,0)});
 const pos=strip.geometry.attributes.position;
 pos.setUsage(T.DynamicDrawUsage);
 return (time,fn)=>{
  let index=0;
  const row=(x,y,z,w)=>{pos.setXYZ(index++,x-w,y,z);pos.setXYZ(index++,x+w,y,z)};
  const star=(x,y,z,r,h)=>{
   if(droplet){
    row(x,y+h,z,0);row(x,y+.25*h,z,.72*r);row(x,y-.26*h,z,r);
    row(x,y-.71*h,z,.73*r);row(x,y-h,z,0);return;
   }
   row(x,y+h,z,0);row(x,y+.19*h,z,.18*r);row(x,y,z,r);
   row(x,y-.19*h,z,.18*r);row(x,y-h,z,0);
  };
  for(let i=0;i<count;i++)fn(i,time,star);
  pos.needsUpdate=true;
 };
}
function glitter(g){
 const streams=[rose,0xffda70,jade].map(c=>stream(g,c,14));
 return (time,boost)=>{
  streams.forEach((draw,j)=>draw(time,(i,t,star)=>{
   const q=3*i+j,seed=q*2.39996323;
   const u=(q*.41421356+t*(.35+.135*Math.cos(q*5.8)**2))%1;
   const theta=seed+u*2.85+.26*Math.sin(t*1.8+q);
   const r=.13+.25*u+.131*Math.sin(seed*1.73)**2+.1*boost*u;
   const shimmer=.44+.56*(.5+.5*Math.cos(t*(6+q%5)+q))**3;
   const w=(.032+.019*Math.cos(q)**2)*Math.sin(PI*u)**.48*shimmer*(1+.7*boost);
   const x=Math.cos(theta)*r;
   // Leave a small window clear in front of her eyes.
   const size=w*(1-.78*ease(.13,.015,Math.abs(x))*ease(.15,.02,Math.abs(u-.76)));
   star(x,.018+1.39*u,Math.sin(theta)*r*.77,size,size*1.44);
  }));
 };
}
function eddies(g){
 // Thin scalloped foam lines travel up the outside of the moving water.
 const curls=[sea,ice,0xb7fbff].map((c,i)=>{
  const m=band(g,c,i===0?.032:.016,40,(u,a,b)=>{
   const theta=u*3.82,r=.313-.10*u+.025*Math.sin(7*u);
   a.set(r*Math.cos(theta),.019+.26*u*u+.026*Math.sin(theta*3),r*Math.sin(theta));
   b.set(.4*Math.cos(theta),1,.4*Math.sin(theta)).multiplyScalar(Math.sin(u*PI));
  });
  m.material.opacity=i===2?.69:.51;
  return m;
 });
 return t=>curls.forEach((m,j)=>{
  m.rotation.y=-2.4*t+j*2.14;
  m.position.set(-.054,.018+.015*Math.sin(4*t+j),-.032);
  m.scale.setScalar(.97+.108*Math.sin(3.1*t+j));
 });
}
// Blue fire rises in uneven tongues from the moving plume and the four crest
// controls. Smooth, nonperiodic noise is tied to the board clock for scrubbing.
function crown(B,f,g){
 const hash=k=>{let x=Math.sin(k*127.1+311.7)*43758.5453;return x-Math.floor(x)};
 function noise(t,s){
  const i=Math.floor(t),u=t-i;
  return 2*((1-ease(u))*hash(i+323*s)+ease(u)*hash(i+1+323*s))-1;
 }
 const controls=['tail_04','tail_03','tail_02','tail_01','flame_high','flame_curl','flame_side','flame_low'];
 const joints=controls.map(k=>f.body.getObjectByName(k));
 const p=joints.map(()=>new V()),across=new V(),at=new V(),q=new T.Quaternion();
 if(joints.some(j=>!j))return ()=>{g.visible=false};
 const n=16, count=24;
 const layers=[0x202aff,0x0579ff,0x46eaff].map((color,k)=>{
  const o=band(g,color,1,(n+1)*count-1,()=>{});
  o.material.opacity=[.36,.51,.66][k];
  const attr=o.geometry.attributes.position;attr.setUsage(T.DynamicDrawUsage);
  return attr;
 });
 const dots=stream(g,0x58cbff,22,true);
 return (t,boost)=>{
  for(let i=0;i<p.length;i++){
   joints[i].getWorldPosition(p[i]);f.body.worldToLocal(p[i]);
  }
  f.body.getWorldQuaternion(q).invert();
  across.set(1,0,0).applyQuaternion(B.C.quaternion).applyQuaternion(q);
  const gust=noise(t*1.9,99)+.44*noise(t*4.63,71);
  const power=.92+.22*noise(t*1.62,132)+.34*boost;
  for(let j=0;j<count;j++){
   const hair=j>=14,idx=hair?4+(j-14)%4:Math.floor(j*3/14);
   const u=j*3/14-idx,seed=hash(12+j),phi=j*2.4;
   if(hair)at.copy(p[idx]);else at.lerpVectors(p[idx],p[idx+1],u);
   const swirl=phi+1.7*t+.42*gust,rad=hair?.031:.043+.018*idx;
   at.x+=rad*Math.cos(swirl);at.z+=rad*Math.sin(swirl);
   if(hair){at.y+=.037;at.z-=.014}
   const f1=noise(t*5.3,j),f2=noise(t*8.7,j+63);
   const height=(hair?.117:.16)*(.95+.62*seed+.41*f1+.16*f2)*power;
   const width=(hair?.023:.033)*(.89+.28*f2+.39*seed);
   const bend=.06*gust+.036*noise(t*3.2,j+12);
   for(let i=0;i<=n;i++){
    const s=i/n;
    for(let layer=0;layer<3;layer++){
     const v=s*(1-.258*layer),lobe=Math.sin(PI*s)**.66*(1-.82*s);
     const wave=6.1*v+phi-9*t+1.6*f1;
     const x=at.x+v*v*bend+v*(.022*Math.sin(wave)+.016*Math.sin(1.71*wave+phi));
     const y=at.y+v*height;
     const z=at.z+(.036*Math.cos(wave)-.045*(hair?1:0))*v;
     const r=width*(1.36-.47*layer)*lobe*(.81+.29*Math.cos(8*v-7*t+phi));
     const a=layers[layer],k=(j*(n+1)+i)*2;
     a.setXYZ(k,x-r*across.x,y-r*across.y,z-r*across.z);
     a.setXYZ(k+1,x+r*across.x,y+r*across.y,z+r*across.z);
    }
   }
  }
  layers.forEach(a=>a.needsUpdate=true);
  dots(t,(j,time,star)=>{
   const base=p[j%8],u=(hash(j)*3+time*(.86+.82*hash(j+4)))%1;
   const w=.0085*Math.sin(PI*u)**.65,spin=2.4*j+3.8*u;
   star(base.x+(.061+u*.11)*Math.cos(spin)+.054*gust*u,base.y+.36*u,base.z+.121*Math.sin(spin),w,w*2.2);
  });
 };
}
export function fourthAura(B,f,time){
 if(byId[f.cid]?.dragon){scaleFire(B,f,time,flameRamp[f.cid]||flameRamp.zmey);return}
 if(f.cid==='kraken'&&legendary(f)){vapour(B,f,time);return}
 if(!fourthRig(f)||B.still||f.dead||!f.g.visible||(f.cid==='peri' && f.combat && f.acts.cast.isRunning())){
  if(f.aura)f.aura.group.visible=false;
  return;
 }
 if(!f.aura){
  const group=new T.Group();group.name='B4 '+f.cid+' aura';f.body.add(group);
  const animate=f.cid==='peri'?glitter(group):f.cid==='djinn'?crown(B,f,group):eddies(group);
  let seed=0;
  for(const ch of String(f.key))seed=(seed*31+ch.charCodeAt(0))%991;
  f.aura={group,animate,offset:seed*.017};
 }
 const {group,animate,offset}=f.aura;
 group.visible=true;
 if(f.cid==='peri'){
  f.body.getWorldQuaternion(group.quaternion).invert().multiply(B.C.quaternion);
 }
 const action=f.acts.cast;
 const boost=action.isRunning()?Math.sin(PI*Math.min(1,action.time/action.getClip().duration)):0;
 animate(time+offset,boost);
}
export function removeFourthAura(f){
 if(!f.aura)return;
 const g=f.aura.group;g.removeFromParent();
 g.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
 f.aura=null;
}
// The leading lobe opens into several tapered, separately curling tongues.
function blueFire(g){
 for(let j=0;j<7;j++){
  const mid=j>=5,theta=j*2.4;
  const m=band(g,mid?(j===5?sky:0xaeefff):blue,1,27,(q,a,b)=>{
   const s=Math.sin(PI*q)**.6;
   const width=(mid?.092:.152)*s*(1-q)**.83;
   const bend=(mid?.035:.084)*s*(.69+Math.sin(10*q+theta)*.8);
   a.set(bend-width,-.02*s*Math.cos(q*9+theta),.08-q*(mid?.56:.67+.19*Math.sin(j*5)));
   b.set(width*2,0,0);
  });
  m.rotation.z=theta;m.material.opacity=mid?.80:.53;
 }
}
function waterBall(g){
 for(let i=0;i<5;i++){
  const m=band(g,[sea,0x088fff,ice,sea,0xbffbff][i],1,26,(u,a,b)=>{
   const h=Math.sin(PI*u)**.56;
   const r=h*(.115+.045*Math.sin(7*u+i));
   a.set(r-.08*h,.038*Math.sin(8*u+i),.067-u*(.57+.21*Math.cos(i)));
   b.set(.132*h,.07*h,0);
  });
  m.rotation.z=2.4*i;
 }
 arc(g,ice,.106,.029,.08,5.19,true);
}
// Contact starts at the hit socket. Each sheet rises, fans out and falls.
// Two shared strips carry the detached spray, with separate ballistic paths.
function splash(B,target,delay){
 const read=mark(target),jets=[],drops=[];
 const g=mount(B,'B4 splash',.53,(o,x,k)=>{
  if(!x.started){read(o.position);x.started=true}
  const open=ease(k*3.7),fade=1-ease((k-.39)/.61);
  o.position.y=Math.max(.1,o.position.y);
  jets.forEach((m,i)=>{
   const a=2.4*i+(.19*k),r=.13+.93*ease(k*1.78);
   m.rotation.y=a;
   m.scale.set(r,.13+open*(1.03-.85*k*k),r);
   m.position.y=-.44*k*k;
   m.material.opacity=.86*fade;
  });
  for(const [j,draw] of drops.entries())draw(k,(i,t,star)=>{
   const n=j+2*i,th=2.4*n,r=(.87+.42*Math.cos(3.7*n))*t**.73;
   const y=t*(1.32+1.12*Math.sin(n*4.13)**2)-2.71*t*t;
   const w=.031*fade*(.6+.45*Math.cos(2.8*n)**2);
   star(r*Math.cos(th),y,r*Math.sin(th),w,w*1.76);
  });
  spray.quaternion.copy(B.C.quaternion);
 },delay);
 for(let i=0;i<10;i++){
  const m=band(g,[sea,ice,0x32a9ff,0xc0ffff][i%4],1,20,(t,a,b)=>{
   const r=.09+t*(.49+.23*Math.sin(i*1.3));
   const h=.24+.51*Math.sin(2.3*i)**2;
   const w=(.095+.032*Math.cos(19*t+i))*Math.sin(PI*t)**.48*(1-.75*t);
   a.set(r,h*(2.31*t-1.46*t*t)-.09,-w);
   b.set(.026*w,.58*w,2*w);
  });
  jets.push(m);
 }
 const spray=new T.Group();g.add(spray);
 drops.push(stream(spray,0xd3ffff,15,true),stream(spray,ice,15,true));
}

// The last eight imported figures use the game's event list for all hits and heals.
const crestColors={
 roc:[0xff7118,0xffe187],anzu:[0xffb326,0x7695ff],simurgh:[0x06ffbc,0xffcf4a],
 huma:[0xff9a22,0xfe347f],girtablilu:[0xff4718,0xffdd41],nasnas:[0x8546ff,0x4ffff9],
 zahhak:[0x48ff63,0xb32dff],falak:[0x661aff,0x28bbff]
};
export const finalRig=f=>!!(f?.acts?.cast&&Object.hasOwn(crestColors,f.cid));
function emitSocket(f,k){
 const n=({girtablilu:['claw1','claw0','sting5','head'],nasnas:['reach2'],zahhak:['snake0_4','snake1_4'],falak:['head'],roc:['head','wing_L_2','talon_L','wing_R_2'],anzu:['hand_R','hand_L'],simurgh:['wing_R_2','wing_L_2','head'],huma:['head','wing_L_2','wing_R_2']})[f.cid];
 return socket(f,n[k%n.length],0,0,0);
}
function insignia(B,target,name,pair,at,r=.51){
 const g=mount(B,name,.62,(o,x,k)=>{
  o.position.copy(target.g.position).setY(.115+.27*k);
  o.rotation.set(-PI/2,0,k*1.9);
  o.scale.setScalar(.24+.94*ease(k*2.4));tint(o,.87*(1-ease(k)));
 },at);
 arc(g,pair[0],r,.033);arc(g,pair[1],r*.71,.013);
 for(let i=0;i<6;i++)arc(g,pair[1],r*.87,.046,i*PI/3,i*PI/3+.68,true);
}
function fang(B,f,target,idx,at,col){
 const read=emitSocket(f,idx),goal=mark(target),a=new V(),b=new V(),delta=new V();
 const beam=mount(B,'Venom',.37,(m,x,k)=>{
  read(a);goal(b);delta.subVectors(b,a);
  m.position.copy(a);m.scale.z=delta.length()*ease(k*2.94);
  if(delta.lengthSq()>.00001)m.quaternion.setFromUnitVectors(Z,delta.normalize());
  m.rotateZ(k*4);tint(m,1-ease((k-.45)*1.82));
 },at-.127);
 for(let j=0;j<2;j++)band(beam,col[j],.068,24,(u,p,w)=>{
  const theta=9*u+j*PI,r=.087*Math.sin(u*PI);
  p.set(r*Math.sin(theta),r*Math.cos(theta),u);w.set(.53,1,0).multiplyScalar(1-u*.7);
 });
}
// Measured in fitted body lengths at contact. Reach changes with the pose.
// Stop at the outside of a coiled serpent instead of travelling to its centre.
function stepTo(f,target,k,at){
 const dir=target.g.position.clone().sub(f.g.position).setY(0);
 const reach={girtablilu:[.58,.536,.61,.55],roc:[.70,.913,.75,.616,.74],
   zahhak:[.318,.318,.312,.313],nasnas:[.39,.429,.397,.326]}[f.cid]?.[k]??.44;
 const radius={falak:.51,nasnas:.155,zahhak:.24,anzu:.20,ghoul:.14}[target.cid]??.19;
 f.lunge=f.lungeT=at/.4;
 f.lungeK=Math.min(1.37,Math.max(.05,dir.length()-reach*f.size-radius*target.size));
 f.lungeDir=dir.normalize();
}
export function finalShot(B,f,target,swing,list,event,timed){
 const k=['attack','attack2','attack3','attack4'].indexOf(swing),at=[9,12,11,14][k]/30;
 const col=crestColors[f.cid],data=hitWindow(list,event),impact=at+(event.ranged?.21:0);
 f.faceT=impact+.11;
 if(!align(data,event.b,impact,timed,'atk'))return;
 if(event.ranged)comet(B,emitSocket(f,k),target,at,.21,col,'feather',k%2?-.19:.19);
 else{
  stepTo(f,target,k,at);
  if(f.cid==='zahhak'||f.cid==='girtablilu'&&k===2)fang(B,f,target,k,at,col);
 }
 spark(B,target,impact,col);
}
export function finalCast(B,f,list,event,timed){
 const c=f.cid,pair=crestColors[c],events=hitWindow(list,event);
 const hits=events.filter(e=>e.t==='dmg'&&e.how==='ab'||e.t==='block');
 const friends=[...B.figs.values()].filter(u=>u.side===f.side&&!u.dead&&u.g.visible);
 const healers=events.filter(e=>e.t==='heal').map(e=>B.byUid(e.u)).filter(Boolean);
 const source=emitSocket(f,0),at=.6;
 charge(B,f,'Invocation',at,pair[0],pair[1],source);
 insignia(B,f,'Invocation seal',pair,.16,.47);
 if(c==='simurgh'||c==='huma'){
  for(const [j,ally]of (c==='huma'?friends:healers).entries()){
   if(f!==ally)comet(B,emitSocket(f,j),ally,at-.21,.29,pair,'feather',j%2?.25:-.25);
   insignia(B,ally,c==='huma'?'Crown':'Healing Feather',pair,.63);
   const effect=mount(B,c==='huma'?'Crown':'Plume',.71,(g,x,k)=>{
    g.position.copy(ally.g.position).setY(.61+k*.87);aimCamera(B,g);tint(g,Math.sin(k*PI)**.66);
   },.42);
   for(const sign of [-1,1])band(effect,pair[sign===1?0:1],.038,26,(u,v,w)=>{
    const y=c==='huma'?.14*Math.cos(5*PI*u):.38*u;
    v.set(sign*(c==='huma'?u*.24:.108*Math.sin(PI*u)),y,0);w.set(.5,1,0);
   });
  }
 }
 if(c==='girtablilu'){
  const sunGate=mount(B,'Sun Gate',.91,(g,x,k)=>{
   g.position.copy(f.g.position).setY(.67);aimCamera(B,g);
   g.scale.setScalar(.27+.76*ease(k*3));tint(g,.86*Math.sin(PI*k));
  },.27);
  arc(sunGate,pair[0],.64,.052);arc(sunGate,pair[1],.55,.023);flare(sunGate,pair[1],22,.59,.29,.058);
 }
 if(c==='nasnas'){
  const twin=mount(B,'Other Half',.74,(g,x,k)=>{
   g.position.copy(f.g.position).setY(.76);aimCamera(B,g);g.rotateZ(.51*k);tint(g,Math.sin(PI*k));
  },.23);
  for(let j=0;j<2;j++)arc(twin,pair[j],.41,.077,PI*(j+.5),PI*(j+1.5),true).position.x=(2*j-1)*.15;
 }
 const seen=new Set();
 hits.forEach((event,j)=>{
  const target=B.byUid(event.u);if(!target||seen.has(target))return;seen.add(target);
  if(c==='zahhak')fang(B,f,target,j,at,pair);
  if(c==='anzu')comet(B,source,target,.36,.24,pair,'feather',.24);
  if(c==='falak'){
   insignia(B,target,'Swallow the World',pair,.32,.61);
   const well=mount(B,'Vortex',.64,(o,x,k)=>{
    o.position.copy(target.g.position).setY(.14);o.rotation.set(-PI/2,0,6*k);
    o.scale.setScalar(.16+Math.sin(PI*k));tint(o,.89*(1-k*k));
   },.31);
   for(let n=0;n<3;n++)band(well,pair[n%2],.066,40,(u,v,b)=>{
    const t=u*5.4+n*2*PI/3;v.set(.53*u*Math.cos(t),.53*u*Math.sin(t),.26*u);
    b.set(Math.cos(t),Math.sin(t),0).multiplyScalar(Math.sin(u*PI));
   });
  }
  if(c==='roc')stepTo(f,target,4,at);
  align(events,event.u,at,timed,'ab');spark(B,target,at,pair,true);
 });
}

export function alignImpact(list,e,at,timed){
 return align(hitWindow(list,e),e.b,at,timed,'atk');
}

// Visual follow-through only. Distances and hit times never enter the simulation.
const heraldry={
 anzu:[0xffc445,0x699fff],roc:[0xff9135,0xffebac],huma:[0xff401d,0xffcc46],simurgh:[0x00ecad,0xffda60],
 garuda:[0xb51b17,0xffc548],pazuzu:[0x773bcc,0x81ffd6],zahhak:[0x70f7aa,0xd185ff],falak:[0x733cff,0x36cfff],
 jormungandr:[0x28bcca,0xffce79],kraken:[0x187c92,0xcafff4],apep:[0x437144,0xc2cb8b],
 tiamat:[0x2565b3,0x78faff],fafnir:[0xff4c11,0xffce51]
};
export const legendary=f=>!!(f?.acts?.attack4&&f.acts.cast&&Object.hasOwn(heraldry,f.cid));
const rnd=n=>{let x=Math.sin(38.539*n+8.745)*40191.4;return x-Math.floor(x)};
const frac=x=>x-Math.floor(x);
const swell=x=>Math.sin(PI*Math.max(0,Math.min(1,x)));
const full=2*PI;
// Many disconnected ribbons share one indexed buffer. Degenerate endpoints
// keep the material continuous between strips without joining their tips.
function loom(g,colour,count,n,add=false){
 const m=band(g,colour,1,count*(n+1)-1,()=>{}),attr=m.geometry.attributes.position;
 attr.setUsage(T.DynamicDrawUsage);
 if(!add)m.material.blending=T.NormalBlending;
 const point=(j,k,x,y,z,a,b,c)=>{
  const i=(j*(n+1)+k)*2;
  if(k===0||k===n)a=b=c=0;
  attr.setXYZ(i,x-a,y-b,z-c);attr.setXYZ(i+1,x+a,y+b,z+c);
 };
 return (opacity,plot)=>{
  m.visible=opacity>.003;m.material.opacity=Math.min(1,Math.max(0,opacity));if(!m.visible)return;
  for(let j=0;j<count;j++)for(let k=0;k<=n;k++)plot(j,k,k/n,point);
  attr.needsUpdate=true;
 };
}
const seaInk=[0x064052,0x157287,0x4cb6bc,0xd9fbf1],venomInk=[0x064821,0x16cf29,0x6dff16,0xd6ff72];
function tideField(g,ink,size,crest){
 const count=crest?10:6;
 const layers=ink.map((c,k)=>loom(g,c,count,crest?54:28,k===3));
 return (time,intensity,opacity)=>{
  layers.forEach((draw,l)=>draw(opacity*[.84,.8,.68,.52][l],(j,k,u,row)=>{
   const phi=full*j/count+time*(1.5+.25*Math.sin(j*1.74))+u*2.36;
   const curl=.97*u+.035*Math.sin(6*phi-3*time);
   const r=size*(.15+curl*.83+.032*l+.035*Math.sin(4*phi+time));
   const h=(.097+.061*Math.sin(j*5))*size+(crest?.48:.14)*intensity;
   const breaker=Math.pow(swell(u),1.7)*(.71+.22*Math.sin(9*u+j-time*6)+.14*Math.cos(21*u+j)+.057*Math.sin(37*u-6*time));
   const w=[.113,.068,.035,.008][l]*size*swell(u)**.6;
   const x=Math.sin(phi),z=Math.cos(phi);
   row(j,k,x*r,.029+l*.006+breaker*h*(.67+.13*l),z*r,x*w,w*(.17+.49*intensity),z*w);
  }));
 };
}
function beads(g,colour,n,plus=false){
 const draw=loom(g,colour,n,5,plus);
 return (alpha,t,flight)=>draw(alpha,(j,k,u,row)=>{
  const seed=rnd(j+34),x=frac(seed+t*(.8+.51*rnd(j+76)));
  const [px,py,pz,sx,sy,sz,r]=flight(j,x,seed);
  const l=(u-.5)*r,w=r*swell(u)**.79;
  row(j,k,px+l*sx,py+l*sy,pz+l*sz,w,0,-w*.56);
 });
}
function seaBed(f,g){
 const eddy=tideField(g,seaInk,.52,false);
 const fonts=Array.from({length:8},(_,i)=>f.body.getObjectByName('tentacle_'+(i+1)+'_0'+(i<4?4:3)));
 const drops=beads(g,0xb6eee8,40),p=fonts.map(()=>new V());
 return t=>{
  eddy(t*.82,.51+.16*Math.cos(t*2),.96);
  for(let j=0;j<8;j++)if(fonts[j])g.worldToLocal(fonts[j].getWorldPosition(p[j]));
  drops(.72,t,(j,u,s)=>{
   const a=p[j%8],x=a.x+.022*Math.sin(11*j+3*u),y=.033+Math.max(.01,a.y-.032)*(1-u*u);
   return [x,y,a.z+.027*s,.12,1+4.4*u,.24,.007*swell(u)**.56];
  });
 };
}
function scatter(B,target,at,scale=1,ink=seaInk,liquid=true){
 const sea=ink===seaInk;
 const g=mount(B,sea?'Surf':'Spatter',sea?.91:.66,(o,x,k)=>{
  o.position.copy(target.g.position);o.position.y=.032;
  const fade=1-ease((k-.57)/.42);
  if(eddy)eddy(k*1.24,swell(k)**1.4,fade);
  flecks.forEach((drop,l)=>drop(fade*(l===2?.67:.91),0,(j,u,s)=>{
   const t=Math.min(1,k*(1.08+.45*rnd(j*9+l))+.05*rnd(23*j)-.03);
   const v=Math.max(0,t),a=full*rnd(j+52*l),r=(.13+v*(.21+.68*s))*scale;
   const y=(sea?.1:.55)*(1-v)+4*v*(1-v)*(.2+(sea?1.04:.64)*rnd(j*17+l))*scale;
   return [Math.cos(a)*r,y,Math.sin(a)*r,2*Math.cos(a),(1-2*v)*6,2*Math.sin(a),(.007+.018*rnd(9*j+2))*swell(v)**.38*scale];
  }));
 },at);
 const eddy=sea&&liquid?tideField(g,ink,scale*.84,true):null;
 const flecks=[1,2,3].map(l=>beads(g,ink[l],sea?36:20,l===3&&sea));
}
function jet(B,read,target,at,span,ink,kind){
 // Liquid clings as it leaves the mouth, thins into threads, then breaks up.
 const fire=kind==='fire',venom=kind==='venom',light=kind==='storm';
 const origin=new V(),dest=new V(),side=new V(),aim=mark(target),point=new V();
 const count=fire?13:venom?8:8;
 const g=mount(B,kind,span+(fire?.47:.26),(o,x,k)=>{
  const t=x.t,fall=ease((t-span)/(fire?.47:.26));if(!x.start){x.start=true;read(origin)}
  if(fire||venom||kind==="brine")read(origin);aim(dest);side.subVectors(dest,origin).cross(Y).normalize();
  const lead=ease(t/span),back=ease((t-(fire?.47:.26))/span),tail=fire?0:back;
  layers.forEach((put,l)=>put((1-fall*.94)*[.91,.92,.83,.64][l],(j,n,u,row)=>{
   const r=rnd(2*j),q=tail+(lead-tail)*u,arc=swell(q);
   const swirl=j*2.4+t*8-q*6;
   const wave=(.02+.071*r)*Math.sin(swirl)+(light?.083*Math.sin(34*q+j+12*t):0);
   point.copy(origin).lerp(dest,q).addScaledVector(side,arc*wave);
   point.y+=arc*((venom?.13:.2)+.068*Math.cos(swirl+q*3));
   if(fire)point.y+=q*q*(.43*r+.083*Math.sin(32*q+swirl));
   const rip=(.74+.25*Math.sin(q*22+t*21+j));
   const aperture=fire?(.056+.14*q*r):venom?(.016+.021*r):.028;
   const w=aperture*rip*[1,.71,.42,.18][l]*swell(u)**.36;
   row(j,n,point.x,point.y+l*.003,point.z,side.x*w,w*(j%2?1:-1),side.z*w);
  }));
 },Math.max(0,at-span));
 const layers=ink.map((c,l)=>loom(g,c,count,21,fire||light||(venom&&l===3)));
}
function grasp(B,f,target,at,grab){
 const source=socket(f,grab?'tentacle_2_03':'tentacle_1_03',0,0,0);
 const a=new V(),b=new V(),side=new V(),p=new V();
 const g=mount(B,'Deep Grasp',grab?.92:.74,(o,x,k)=>{
  source(a);b.copy(target.g.position).setY(.47*target.size);
  side.subVectors(b,a).cross(Y).normalize();
  const q=ease(x.t/at)*(1-ease((k-.67)/.33));
  layers.forEach((put,l)=>put((1-ease((k-.8)*5))*(l===3?.78:.98),(j,i,u,row)=>{
   const t=u*q,phi=t*10-k*7+j*2.42;
   const hook=ease((t-.6)/.39),s=hook*full;
   p.copy(a).lerp(b,Math.min(t*1.41,1)).addScaledVector(side,swell(t)*.15*Math.cos(phi)+.24*Math.sin(s)*hook);
   p.y+=swell(t)*(.32+.18*Math.sin(phi))+.18*hook*Math.cos(s);
   p.z+=.16*hook*Math.cos(s);
   const w=(.117-.072*t)*q*[1,.78,.42,.08][l];
   row(j,i,p.x,p.y+l*.011,p.z,w*side.x,w*.8,side.z*w);
  }));
 },0);
 const layers=[0x132f42,0x20637a,0x418892,0xa9eee5].map((c,i)=>loom(g,c,2,37,i===3));
 scatter(B,target,at,grab?1:.71);if(grab)scatter(B,f,0,.71);
}
function serpent(B,f,target,j,at){
 const source=socket(f,'snake'+j+'_4',0,0,0),goal=mark(target);
 const a=new V(),b=new V(),side=new V(),p=new V(),d=j?1:-1;
 const g=mount(B,'Royal serpent',.69,(o,x,k)=>{
  source(a);goal(b);side.subVectors(b,a).cross(Y).normalize();
  const lead=ease(x.t/.337),back=ease((x.t-.356)/.325);
  const reach=.947*lead*(1-back),sine=swell(reach);
  hood.position.copy(a).lerp(b,reach).addScaledVector(side,d*sine*(.36+.16*Math.cos(8*reach-7*k)));
  hood.position.y+=sine*(.4+.168*Math.sin(8*reach+k*6));
  aimCamera(B,hood);hood.rotateZ(-d*(.71+1.1*reach));
  hood.scale.setScalar(Math.min(1,lead*3)*(1-back));
  layers.forEach((put,l)=>put(1-back*.89,(j,n,u,row)=>{
   const t=u*lead*(1-back),co=swell(t);
   p.copy(a).lerp(b,t).addScaledVector(side,d*co*(.36+.16*Math.cos(8*t-7*k)));
   p.y+=co*(.4+.168*Math.sin(8*t+k*6))+.016*l;
   const head=Math.exp(-Math.pow((u-.94)*18,2));
   const w=(.073+.098*head+.008*Math.sin(60*u)) * [1,.76,.36,.084][l];
   row(j,n,p.x,p.y,p.z,w*side.x,w*(l===2?-.7:.81),w*side.z);
  }));
 },at-.337);
 const hood=new T.Group();g.add(hood);
 const face=band(hood,0x35132d,1,16,(u,p,w)=>{
  const q=.101*swell(u)**.6*(1.3-.73*u);
  p.set(-q,.144-.226*u,.042);w.set(q*2,0,0);
 });
 face.material.blending=T.NormalBlending;
 for(const side of [-1,1]){
  band(hood,j?0xffad34:0x99ffda,1,8,(u,p,w)=>{
   p.set(side*(.027+.029*u),.012+.021*u,.062);w.set(0,.02*swell(u),0);
  });
  band(hood,0xffdf9b,1,7,(u,p,w)=>{
   p.set(side*(.055-.022*u),-.028-.098*u,.064);w.set(side*.024*(1-u),0,0);
  });
 }
 const layers=[0x1f1327,0x7f2145,0xffb44c,j?0xff5aab:0x47fbb0].map((c,l)=>loom(g,c,1,42,l===3));
}
function whirl(B,target,at,pair,kind){
 const gale=kind==='anzu'||kind==='roc'||kind==='pazuzu'||kind==='garuda';
 const g=mount(B,kind+' wake',1.04,(o,x,k)=>{
  o.position.copy(target.g.position);o.position.y=.061;
  const pulse=swell(k)**.69;
  ribbons.forEach((put,l)=>put((l===0?.31:.49)*pulse,(j,i,u,row)=>{
   const t=(u+j)/5,theta=full*(j/5+u*.93+k*(gale?1.54:-1.14));
   const r=(gale?.17+.6*u:.61-.32*u)*(.51+.68*pulse);
   const h=gale?u*(1.35+.17*Math.cos(5*k+j)):kind==='falak'?.06+.47*u*u:.1+.91*u;
   const w=[.084,.027,.007][l]*swell(u)**.59;
   row(j,i,Math.cos(theta)*r,h*pulse+.006*l,Math.sin(theta)*r,w*Math.cos(theta),.89*w,w*Math.sin(theta));
  }));
 },Math.max(.01,at-.44));
 const ribbons=[gale?0x986139:0x2c1454,pair[0],pair[1]].map((c,j)=>loom(g,c,5,32,j>0));
}
function tablet(B,f){
 const g=mount(B,'Tablet of Destinies',.96,(o,x,k)=>{
  o.position.copy(f.g.position).setY(1.18+Math.sin(k*PI)*.65);
  aimCamera(B,o);o.rotateY(.42*Math.sin(k*7));o.scale.setScalar(swell(k)**.61);tint(o,swell(k)**.5);
 },.04);
 const slab=band(g,0x99602b,.44,1,(u,p,w)=>{p.set(-.22,.31-u*.62,0);w.set(1,0,0)});
 slab.material.blending=T.NormalBlending;
 for(const side of [-1,1]){
  band(g,gold,.023,1,(u,p,w)=>{p.set(side*.22,.31-.62*u,.01);w.set(1,0,0)});
  band(g,white,.014,1,(u,p,w)=>{p.set(-.22+u*.44,side*.31,.01);w.set(0,1,0)});
 }
 const marks=loom(g,0xffe990,24,3,true);
 marks(1,(j,k,u,row)=>row(j,k,-.16+j%4*.092+.061*u,.234-.09*Math.floor(j/4)+.037*u*(j%3-1),.018,0,.022*(1-u),0));
 for(let j=0;j<10;j++)arc(g,j%2?sky:gold,.37+j*.009,.017,j*.63,j*.63+.46,true);
}
function coronet(B,f,pair,at){
 const g=mount(B,'Featherfall',1.17,(o,x,k)=>{
  o.position.copy(f.g.position);o.position.y=.08;
  const bloom=swell(k)**.65;
  for(let l=0;l<2;l++)fans[l](bloom,(j,i,u,row)=>{
   const d=j<11?-1:1,theta=.24+(j%11)*.112+.14*Math.sin(8*k);
   const r=bloom*(.48+.96*u)*(.88+.17*Math.cos(6*theta));
   const width=(l?.009:.049)*swell(u)**.68;
   row(j,i,d*r*Math.sin(theta),.41+r*Math.cos(theta)+k*.54,-.31-.28*u+.04*l,width*Math.cos(theta),-d*width*Math.sin(theta),.013*swell(u));
  });
 },Math.max(.03,at-.52));
 const fans=pair.map(c=>loom(g,c,22,11,true));
}
function eclipse(B,f){
 const g=mount(B,'Eclipse',1.35,(o,x,k)=>{
  o.position.copy(f.g.position).setY(1.34+.36*swell(k));aimCamera(B,o);
  o.scale.setScalar(swell(k)**.47);o.rotateZ(.51*k);tint(o,ease(6*k)*(1-ease(6*k-5)));
 },.04);
 const sun=band(g,0x120e17,1,64,(u,p,w)=>{p.set(0,0,0);w.set(.3*Math.cos(full*u),.3*Math.sin(full*u),0)});
 sun.material.blending=T.NormalBlending;
 arc(g,0xdf9645,.30,.024);arc(g,0xffda84,.317,.015,-.85,1.4,true);
 flare(g,0xba7644,27,.32,.103,.013);
}
function vapour(B,f,t){
 if(!f.aura){
  const group=new T.Group();group.name='Undertow';f.g.add(group);
  f.aura={group,animate:seaBed(f,group),offset:1.114*f.bob};
 }
 f.aura.group.visible=!B.still&&!f.dead&&f.g.visible;
 if(f.aura.group.visible)f.aura.animate(t+f.aura.offset);
}
const heat=[0xce2c06,0xff6910,0xffbb27,0xfff2b8];
function originOf(f,k=0){
 if(f.mouthB)return socket(f,'mouth',0,0,0);
 if(f.cid==='anzu'||f.cid==='garuda')return socket(f,k%2?'hand_L':'hand_R',0,0,0);
 return socket(f,'head',0,.045,.049);
}
export function legendGrab(B,f,v){if(!B.still)grasp(B,f,v,.226,true)}
export function legendShot(B,f,v,move,list,e,timed){
 const k=['attack','attack2','attack3','attack4'].indexOf(move);
 const c=f.cid,col=heraldry[c],release=[.30,.40,.367,.467][k],at=c==='kraken'?.394:release+(e.ranged?.212:0);
 const hit=align(hitWindow(list,e),e.b,at,timed,'atk');
 f.faceT=at+.11;
 if(c==='apep')venomRings(B,f,release+.074);
 if(!e.ranged){
  if(c==='roc'||c==='zahhak')stepTo(f,v,k,at);
  else{
   const d=v.g.position.clone().sub(f.g.position).setY(0);
   f.lunge=f.lungeT=at/.4;f.lungeK=Math.min(1.4,Math.max(.065,d.length()-(c==='fafnir'?.61:.47)*f.size-.14*v.size));
   f.lungeDir=d.normalize();
  }
 }
 if(!hit)return;
 if(c==='apep'){
  jet(B,originOf(f),v,at,.29,venomInk,'venom');scatter(B,v,at,.71,venomInk,false);toxic(B,v,at);return;
 }
 if(c==='kraken'){grasp(B,f,v,at,false);return}
 if(c==='tiamat'){jet(B,originOf(f),v,at,.26,seaInk,'brine');scatter(B,v,at,.48,seaInk,false);return}
 if(c==='zahhak')serpent(B,f,v,k%2,at);
 else if(c==='fafnir'&&k===3)whirl(B,v,at,col,'hoard');
 else if(e.ranged)comet(B,originOf(f,k),v,release,.212,col,'feather',k%2?.21:-.21);
 spark(B,v,at,col);
}
export function legendCast(B,f,list,e,timed){
 const c=f.cid,pair=heraldry[c],events=hitWindow(list,e),at=c==='roc'&&f.air?.strike?.special?.91:.6;
 if(c==='huma'||c==='simurgh'){
  finalCast(B,f,list,e,timed);coronet(B,f,pair,at);return;
 }
 if(c==='anzu'){
  // The ranked rig carries its own floating book and animated seal.
  if(!f.body.getObjectByName('book'))tablet(B,f);
  plumes(B,f,c,at);
 }
 if(c==='apep'){eclipse(B,f);venomRings(B,f,at+.062)}
 if(c==='falak'||c==='jormungandr')abyss(B,f,at,c);
 if(c==='roc'||c==='garuda')plumes(B,f,c,at);
 if(c==='pazuzu')whirl(B,f,at,pair,c);
 if(c==='tiamat')scatter(B,f,.12,1.18);
 if(c==='kraken')scatter(B,f,.14,.83);
 if(c==='fafnir')charge(B,f,'Hoard Fire',.51,pair[0],pair[1],originOf(f));
 const foes=new Set();
 for(const ev of events){
  if(!(ev.t==='block'||(ev.t==='dmg'&&ev.how==='ab')))continue;
  const target=B.byUid(ev.u);
  if(!target||foes.has(ev.u))continue;
  const j=foes.size;foes.add(ev.u);
  const impact=c==='kraken'?.33:c==='zahhak'?.58+j*.127:c==='fafnir'?.58+j*.027:at;
  align(events,ev.u,impact,timed,'ab');
  if(c==='kraken'){
   if(!events.some(q=>q.t==='pulled'&&q.u===ev.u))grasp(B,f,target,impact,true);
   continue;
  }
  if(c==='apep'){
   if(j<3)jet(B,originOf(f),target,impact,.32,venomInk,'venom');
   scatter(B,target,impact,.75,venomInk,false);toxic(B,target,impact);continue;
  }
  if(c==='fafnir'){
   if(j<4)jet(B,originOf(f),target,impact,.27,heat,'fire');
   scatter(B,target,impact,.76,heat,false);continue;
  }
  if(c==='zahhak'){
   if(!j)shock(B,f,pair,.26);
   serpent(B,f,target,j%2,impact);
   if(!events.some(q=>q.t==='dmg'&&q.u!==ev.u&&q.how==='ab'))serpent(B,f,target,1,impact+.14);
  }
  if(c==='roc'||c==='garuda'){
   if(c==='roc'&&!f.air)stepTo(f,target,4,at);
   shock(B,target,pair,impact);
  }
  if(c==='anzu'){
   whirl(B,target,at,pair,c);
   const hand=originOf(f);
   jet(B,hand,target,at,.27,[0x5741ca,0x497cff,0x8abaff,0xfff4bd],'storm');
   jet(B,p=>p.copy(target.g.position).setY(2.22),target,at+.047,.12,[0x445ab3,0x738fff,0x85cbff,0xffe2a1],'storm');
  }
  if(c==='tiamat'){
   if(j<2)jet(B,originOf(f),target,at,.27,seaInk,'brine');
   scatter(B,target,at,j===0?1.1:.6,seaInk,j<2);continue;
  }
  if((c==='falak'||c==='jormungandr')&&j<3)abyss(B,target,at,c);
  spark(B,target,impact,pair,true);
 }
}
// Diverging seed trails for a passing wing or a feather strike. The visible
// tip follows the last primary and travels in the wake of the bird.
function plumes(B,f,c,at){
 const group=mount(B,'Primaries',.93,(o,x,k)=>{
  o.position.copy(f.g.position);
  parts.forEach((put,l)=>put(.91*swell(k)**.55,(j,i,u,row)=>{
   const sign=j%2?1:-1,spin=j*2.399+k*3.4+u*.18;
   const flight=ease(k*.93+.15*rnd(j*3));
   const size=.1+.25*rnd(j+91),spread=.12+flight*(.4+rnd(j*21));
   const flex=sign*size*(u+.7*Math.sin(2*PI*k+j));
   const y=.91+flight*.52+.46*Math.cos(spin)*swell(k)-u*.14;
   const width=.040*(l?.22:1)*Math.pow(swell(u),.7);
   row(j,i,sign*spread+flex,y+l*.01,.46*Math.cos(spin)+.47*flight,width*.68,width,0);
  }));
 },Math.max(.01,at-.5));
 const parts=[heraldry[c][0],0xffe2a4].map((col,i)=>loom(group,col,23,9,i===1));
}
function shock(B,v,pair,at){
 const g=mount(B,'Shock front',.63,(o,x,k)=>{
  o.position.copy(v.g.position);
  const r=.09+ease(k)*.84;
  dust((1-k)**.77,0,(j,z,s)=>{
   const a=j*2.4,L=r*(.54+.61*s),up=.06+3.7*k*(1-k)*(.09+.47*rnd(j+112));
   return [L*Math.sin(a),up,L*Math.cos(a),4*Math.sin(a),.85-2*k,3*Math.cos(a),.014+.016*rnd(j)];
  });
  lip(.71*(1-k),(j,i,u,row)=>{
   const a=(j+u)*full/11;
   row(j,i,r*Math.cos(a),.085+.033*Math.sin(a*15),r*Math.sin(a),.084*Math.cos(a),.028,.084*Math.sin(a));
  });
 },at);
 const lip=loom(g,pair[0],11,7,true),dust=beads(g,pair[1],56);
}
function abyss(B,v,at,kind){
 const dark=kind==='falak',pair=heraldry[kind];
 const g=mount(B,dark?'Event horizon':'Midgard',1.09,(o,x,k)=>{
  o.position.copy(v.g.position);o.position.y=.072;
  const size=ease(k*3.15)*(1-ease((k-.64)*2.8));
  o.scale.setScalar(Math.max(.001,size));
  disc.material.opacity=dark?.88:.42;
  rings.forEach((put,l)=>put((l===0?.89:.73)*swell(k)**.43,(j,i,u,row)=>{
   const theta=full*(u*(dark?.74:1.68)+k+j*(dark?.23:.5));
   const r=dark?.157+.637*(1-u)+.051*j:.43+u*.105;
   const y=dark?.021+.16*(1-u)+.057*Math.cos(3*theta+12*k):.12+u*(1.32-.74*k);
   const w=(l===0?.088:l===1?.044:.012)*swell(u)**.37;
   row(j,i,Math.cos(theta)*r,y+l*.022,Math.sin(theta)*r,Math.cos(theta)*w,w*.72,Math.sin(theta)*w);
  }));
  specks(.86*swell(k),0,(j,u,s)=>{
   const f=frac(s+k),a=full*f+2.4*j,r=dark?.13+f*.92:.52+.11*Math.cos(a*3);
   return [r*Math.sin(a),dark?.1+.38*f*f:.09+u*1.13,r*Math.cos(a),2,-1,0,.015*swell(f)];
  });
 },at-.43);
 const disc=band(g,dark?0x0e0824:0x0c3950,1,60,(u,p,w)=>{p.set(0,0,0);w.set(.79*Math.cos(u*full),0,.79*Math.sin(u*full))});
 disc.material.blending=T.NormalBlending;
 const rings=[dark?0x351676:0x07506a,pair[0],pair[1]].map((col,l)=>loom(g,col,dark?5:2,48,l>0));
 const specks=beads(g,pair[1],38,true);
}
function toxic(B,target,at){
 const group=mount(B,'Venom residue',1.07,(o,x,k)=>{
  o.position.copy(target.g.position);
  for(let l=0;l<3;l++)film[l](.81*(1-ease((k-.42)*1.72)),(j,i,u,row)=>{
   const q=rnd(43*j),a=full*j/11,r=ease(k*5)*(.044+q*.28+u*.16);
   const w=(l===0?.056:l===1?.026:.005)*swell(u)*ease(k*5);
   row(j,i,Math.sin(a)*r,.044+l*.005,Math.cos(a)*r,w*Math.cos(a),.004,-w*Math.sin(a));
  });
 },at+.11);
 const film=[0x147621,0x36df17,0xa2ff40].map(c=>loom(group,c,11,8));
}

// Each tier dragon has a four-stop ramp, from tinted root to hot tip.
// The board also draws carved pieces for dragons with no GLB yet.
const flameRamp={
 apep:[0x045e21,0x11c535,0x74ff22,0xd7ff83],
 tiamat:[0x082db8,0x026eff,0x00c9ff,0x97faff],
 falak:[0x30137c,0x7023ff,0xb951ff,0xd6bdff],
 fafnir:[0x952803,0xe96502,0xffb909,0xffed96],
 zahhak:[0x0c4d42,0x02ac74,0x2cffb0,0xb7ffce],
 mokele:[0x43451a,0xb48f35,0xdad956,0xfaf3bb],
 inkanyamba:[0x114e72,0x008fba,0x39e9f9,0xbdfffc],
 long:[0x026143,0x00be83,0xebe23b,0xfff3ab],
 orochi:[0x670620,0xdb1427,0xff4a27,0xffac7f],
 ladon:[0x38680d,0x89b710,0xf7c62f,0xffeda1],
 zmey:[0x873109,0xe65b15,0xff9327,0xffdb79],
 aido:[0x7b1b84,0xf24580,0x57beff,0xbaf9ff],
 vritra:[0x143980,0x3463ca,0x8eb8ff,0xf2ffff]
};
const scaleBones={
 apep:['body_07','body_06','body_05','body_04','body_03','body_02','body_01','tail_02','tail_03','tail_04','tail_05'],
 tiamat:['body_05','body_04','body_03','body_02','body_01',...Array.from({length:8},(_,j)=>'tail_0'+(j+1))],
 falak:['bend1','bend2','bend3',...Array.from({length:10},(_,j)=>'ring'+String(j*3).padStart(2,'0')),'tip0'],
 fafnir:['neck_04','neck_03','neck_02','neck_01','spine_02','spine_01','tail_01','tail_02','tail_03','tail_04','tail_05','tail_06'],
 zahhak:['snake0_3','snake0_2','snake0_1','snake0_0','chest','snake1_0','snake1_1','snake1_2','snake1_3']
};
const hotScales=new WeakMap();
function flameSites(f){
 let skin;
 f.body.traverse(o=>{if(o.isSkinnedMesh&&o.name!=='Shadow solid')skin=o}); // the shadow's solid (detail.js) has no normals to grow scales from
 const anchors=[];
 function site(mesh,index,j,side){anchors.push({mesh,index,j,side,pt:new V(),seed:rnd(j*9+103*side+35)})}
 if(skin&&scaleBones[f.cid]){
  const geo=skin.geometry;
  if(!hotScales.has(geo)){
   const pos=geo.attributes.position,ids=geo.attributes.skinIndex,normal=geo.attributes.normal;
   const p=new V(),n=new V(),all=skin.skeleton.bones.map(()=>[]),picks=[];
   for(let k=0;k<pos.count;k++)all[ids.getX(k)]?.push(k);
   for(const [j,b] of scaleBones[f.cid].entries()){
    const scales=all[skin.skeleton.bones.findIndex(x=>x.name===b)];
    if(!scales?.length)continue;
    const center=new V();
    for(const k of scales)center.add(p.fromBufferAttribute(pos,k));
    center.divideScalar(scales.length);
    for(let side=0;side<2;side++){
     const outward=new V(f.cid==='apep'||f.cid==='zahhak'?(side?-.92:.92):.46*Math.sin(j*1.53),side?.76:.51,side?-.79:.91).normalize();
     let index=scales[0],score=-Infinity;
     for(const k of scales){
      p.fromBufferAttribute(pos,k).sub(center);
      const v=p.dot(outward)+.028*n.fromBufferAttribute(normal,k).dot(outward)-.17*p.length();
      if(v>score){score=v;index=k}
     }
     picks.push([index,j,side]);
    }
   }
   hotScales.set(geo,picks)
  }
  for(const pick of hotScales.get(geo))site(skin,...pick);
 }
 if(!anchors.length){
  // Sample the actual surfaces of the procedural figure before the aura
  // is attached. Retain the local mesh reference so moving parts carry fire.
  f.body.updateWorldMatrix(true,true);
  const inv=f.body.matrixWorld.clone().invert(),pool=[],p=new V(),box=new T.Box3();
  f.body.traverseVisible(mesh=>{
   const a=mesh.geometry?.attributes.position;
   if(!mesh.isMesh||!a||mesh.material?.transparent)return;
   const m=inv.clone().multiply(mesh.matrixWorld);
   for(let k=0;k<a.count;k+=Math.max(1,Math.floor(a.count/83))){
    mesh.getVertexPosition(k,p).applyMatrix4(m);
    pool.push({mesh,k,p:p.clone()});box.expandByPoint(p);
   }
  });
  const span=box.max.y-box.min.y;
  let sites=pool.filter(a=>a.p.y>box.min.y+.19*span&&a.p.y<box.min.y+.9*span);
  if(!sites.length)sites=pool;
  if(sites.length){
   let next=sites[Math.floor(sites.length*.32)];
   for(let j=0;j<13;j++){
    site(next.mesh,next.k,j>>1,j%2);
    let best=.003,candidate=null;
    for(const a of sites){
     a.d=Math.min(a.d??Infinity,a.p.distanceToSquared(next.p));
     if(a.d>best){best=a.d;candidate=a}
    }
    if(!candidate)break;
    next=candidate;
   }
  }
 }
 return anchors;
}
function scaleFire(B,f,t,ramp){
 if(B.still||f.dead||!f.g.visible){if(f.aura)f.aura.group.visible=false;return}
 if(!f.aura){
  const anchors=flameSites(f);
  if(!anchors.length)return;
  const group=new T.Group();group.name='Dragon fire / '+f.cid;f.g.add(group);
  group.userData.sources=anchors.length;
  const layers=ramp.map((c,i)=>loom(group,c,anchors.length,10,i>0));
  const sparks=beads(group,ramp[2],anchors.length,true),inv=new T.Matrix4(),eye=new V(),across=new V(),ascend=new V();
  const strength=({tiamat:1,apep:.65,falak:.75,zahhak:.67,fafnir:.94})[f.cid]||.63;
  f.aura={group,offset:1.3*f.bob,animate:(t,cast)=>{
   f.g.updateWorldMatrix(true,true);
   inv.copy(group.matrixWorld).invert();
   for(const a of anchors)a.mesh.getVertexPosition(a.index,a.pt).applyMatrix4(a.mesh.matrixWorld).applyMatrix4(inv);
   B.C.getWorldDirection(eye);eye.transformDirection(inv);
   across.crossVectors(eye,Y).normalize();ascend.crossVectors(across,eye).normalize();
   for(const a of anchors){
    const phi=t*(5.14+2.09*a.seed)-.65*a.j+4.6*a.side;
    const sweep=Math.pow(.5+.5*Math.cos(t*4.82-.93*a.j),2);
    a.h=Math.max(.022,.055+.080*a.seed+.085*sweep+.021*Math.sin(phi)+.017*Math.sin(1.715*phi)+cast*.105)*(a.j>9?.73:1)*strength;
    a.width=(.016+a.seed*.009+.012*sweep+cast*.012)*strength;
    a.wind=strength*(.019*Math.sin(phi*.75)+(.013+.026*cast)*Math.cos(.48*phi));
   }
   layers.forEach((draw,l)=>draw([.75,.87,.86,.89][l],(j,k,u,row)=>{
    const a=anchors[j],v=u*[1,.90,.74,.51][l],o=a.pt;
    const age=t*8-j*4.11-7*v,curl=v*(a.wind+strength*(.025*Math.sin(age)+.011*Math.cos(1.72*age)));
    const w=a.width*[1.58,1.12,.66,.32][l]*(1-v*.81)*Math.pow(swell(u),.59)*(.94+.17*Math.sin(age+.4*l));
    const y=v*a.h;
    row(j,k,o.x+across.x*curl+ascend.x*y*.43,o.y+y*.82+.004,o.z+across.z*curl+ascend.z*y*.43,across.x*w,across.y*w,across.z*w);
   }));
   sparks(.72,t*.55,(j,x,q)=>{
    const a=anchors[j],o=a.pt,d=x*a.h*1.83;
    return [o.x+d*.23*Math.sin(16*q+t),o.y+d,o.z+d*.25*Math.cos(t+19*q),.35,1,.3,(.003+.006*q)*swell(x)];
   });
  }};
 }
 const {group,animate,offset}=f.aura;
 const a=f.acts?.cast,cast=a?.isRunning()?swell(a.time/a.getClip().duration):0;
 group.visible=true;animate(t+offset,cast);
}

// Pick eight actual scale vertices around each cross section in bind space.
// Averaging their animated positions follows the bowed neck even during recoil.
const venomSites=new WeakMap();
function sections(skin){
 const geo=skin.geometry;
 if(venomSites.has(geo))return venomSites.get(geo);
 const sk=skin.skeleton,pos=geo.attributes.position;
 const path=['head','body_07','body_06','body_05','body_04','body_03','body_02','body_01','tail_02','tail_03','tail_04','tail_05','tail_06'];
 const spine=path.map(n=>new V().setFromMatrixPosition(sk.boneInverses[sk.bones.indexOf(sk.getBoneByName(n))].clone().invert()));
 spine.push(new V(.906,-.74,-.766));
 const radii=[.176,.142,.144,.155,.15,.15,.148,.135,.111,.097,.085,.064,.05,.032];
 const p=new V(),q=new V();
 const stations=spine.map((c,i)=>{
  const t=spine[Math.min(i+1,spine.length-1)].clone().sub(spine[Math.max(0,i-1)]).normalize();
  const a=new V().crossVectors(t,Math.abs(t.y)<.86?Y:Z).normalize(),b=new V().crossVectors(a,t);
  const ring=[];
  for(let j=0;j<8;j++){
   const theta=PI*j/4;
   q.copy(c).addScaledVector(a,radii[i]*Math.cos(theta)).addScaledVector(b,radii[i]*Math.sin(theta));
   let d=Infinity,index=0;
   for(let k=0;k<pos.count;k++){
    const val=p.fromBufferAttribute(pos,k).distanceToSquared(q);
    if(val<d){d=val;index=k}
   }
   ring.push(index)
  }
  return ring
 });
 venomSites.set(geo,stations);return stations
}
function venomRings(B,f,delay){
 if(B.still||f.dead)return;
 let skin;f.body.traverse(o=>{if(o.isSkinnedMesh&&o.name!=='Shadow solid')skin=o});if(!skin)return;
 const stations=sections(skin),points=stations.map(()=>new V()),rs=points.map(()=>0);
 const path=new T.CatmullRomCurve3(points,false,'centripetal'),p=new V(),radial=new V();
 const pulses=[0,.105,.21].map(lag=>({lag,c:new V(),t:new V(),a:new V(),b:new V()}));
 const group=mount(B,'Apep • venom rings',1.14,(m,x,k)=>{
  if(f.dead||B.still||!f.g.visible||!f.g.parent||!skin.parent){m.visible=false;return}
  skin.updateWorldMatrix(true,false);f.body.updateWorldMatrix(true,true);
  for(let i=0;i<stations.length;i++){
   const v=points[i];v.set(0,0,0);
   for(const j of stations[i])v.add(skin.getVertexPosition(j,p));
   v.multiplyScalar(.125);let r=0;
   for(const j of stations[i])r=Math.max(r,skin.getVertexPosition(j,p).distanceTo(v));
   rs[i]=(r*1.035+.019)*skin.matrixWorld.getMaxScaleOnAxis();
   v.applyMatrix4(skin.matrixWorld)
  }
  for(const z of pulses){
   const t=Math.max(0,Math.min(1,(k-z.lag)/.79));
   const q=t*(rs.length-1),i=Math.min(rs.length-2,Math.floor(q));
   z.alpha=ease(t*15)*(1-ease((t-.907)*10.76));
   z.r=(rs[i]+(rs[i+1]-rs[i])*(q-i))*(1+.037*Math.sin(11*t));
   path.getPoint(t,z.c);
   z.t.subVectors(path.getPoint(Math.min(1,t+.012),p),path.getPoint(Math.max(0,t-.012),z.b)).normalize();
   z.a.crossVectors(z.t,Math.abs(z.t.y)<.91?Y:Z).normalize();z.b.crossVectors(z.t,z.a);
  }
  m.userData.progress=k;
  layers.forEach((put,l)=>put([.38,.81,1,.98][l],(j,n,u,row)=>{
   const z=pulses[j],a=full*(u*1.055-.0275);
   radial.copy(z.a).multiplyScalar(Math.cos(a)).addScaledVector(z.b,Math.sin(a));
   const w=[.043,.022,.012,.0048][l]*z.alpha*(1-.14*j)*Math.min(1,z.r*13);
   p.copy(z.c).addScaledVector(radial,z.r+.001*l);
   row(j,n,p.x,p.y,p.z,w*(z.t.x+radial.x*.67),w*(z.t.y+radial.y*.67),w*(z.t.z+radial.z*.67))
  }))
 },delay);
 const layers=[0x09b830,0x05e235,0x71ff04,0xe0ff91].map((c,i)=>loom(group,c,3,42,i!==1));
}
