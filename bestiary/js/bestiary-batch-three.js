// Batch three. Visuals only. The simulation owns all movement destinations,
// damage, stun, target selection and taunts. Each Board effect disposes normally.
import * as T from 'three';
const PI=Math.PI,V=T.Vector3,Y=new V(0,1,0),Z=new V(0,0,1);
const sun=0xffca32, white=0xfff8bc, green=0x46ff9f;
const ease=t=>{t=Math.max(0,Math.min(t,1));return t*t*(3-2*t)};
const note={
  // [frame, forward reach, side adjustment, impact height] per move, fitted space.
  mushussu:[[6,.888,-.009,.493],[8,.844,0,.417],[13,.874,0,.52]],
  manticore:[[6,.912,-.069,.528],[8,.643,.062,.717]]
};
export function thirdRig(f){return !!(f?.acts?.cast && Object.hasOwn(note,f.cid))}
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
   m.visible=true;paint(m,x,Math.max(0,k));
 }});
 return m;
}
function tint(g,alpha){g.traverse(o=>{if(o.material)o.material.opacity=Math.min(1,Math.max(0,alpha))})}
function flat(m){m.rotation.x=-PI/2;return m}
function aimCamera(B,m){m.quaternion.copy(B.C.quaternion)}
// Add reach on the existing board lunge. The skeleton root stays fixed.
// Chest depth at the two strike heights. The moving target's scale is applied separately.
const profiles={mushussu:[.45,.65],manticore:[.433,.466],kusarikku:[.14,.196],ghoul:[.155,.258],humbaba:[.226,.291]};
function impact(B,f,target,move,origin,colour,swing){
 if(!target||B.still)return 0;
 const [frame,reach,side,height]=note[f.cid][move],at=frame/30;
 const dir=target.g.position.clone().sub(origin).setY(0),distance=dir.length();
 if(distance<.08)return 0;
 dir.normalize();
 const offset=new V(dir.z,0,-dir.x);
 // On a tight rank, catch the outer shoulder instead of reaching between the forelegs.
 const lateral=side*f.size + (distance<1.16 && f.cid==='mushussu' && move===1 && target.cid==='mushussu' ? .107 : 0);
 const radius=profiles[target.cid]?.[height>.64?1:0]??.195;
 const k=Math.max(.013,Math.min(1.51,distance-reach*f.size-radius*target.size+.044));
 f.lunge=f.lungeT=at/.4;f.lungeK=k;f.faceT=at+.07;
 f.lungeDir=dir.clone().addScaledVector(offset,lateral/k);
 const m=mount(B,'B3 contact',.23,(g,fx,p)=>{
   if(!fx.shown){
    if(f.dead||!target.g.visible||!f.acts[swing||['attack','attack2','cast'][move]].isRunning()){fx.skip=true}
    if(!fx.skip)B.shake=Math.max(B.shake||0,move===2?.16:.096);
    fx.shown=true;
   }
   if(fx.skip){g.visible=false;return}
   g.position.copy(target.g.position).addScaledVector(dir,-radius*target.size).setY(height*f.size+.085);
   aimCamera(B,g);g.scale.setScalar(.39+ease(p*1.66)*.89);
   tint(g,(1-p)**1.55);
 },at);
 flare(m,colour,17,.018,.33,.033);arc(m,white,.05,.043);arc(m,colour,.168,.009);
 return at;
}
export function thirdBlow(B,f,target,swing){
 return impact(B,f,target,(swing==='attack2'||swing==='attack4')?1:0,f.g.position,f.cid==='manticore'?0xff5542:0x43deff,swing);
}
// Two glazed pillars, a gold rosette and a fan of venom following the sweep.
function ishtar(B,f,targets,primary){
 const from=f.g.position.clone(),toward=(primary?.g.position.clone()||from.clone().add(Z)).sub(from).setY(0).normalize();
 const gate=mount(B,'B3 special',.97,(g,x,k)=>{
  const a=ease(x.t/.30),fade=1-ease((x.t-.45)/.47);
  g.position.copy(from).addScaledVector(toward,.12);
  g.rotation.y=Math.atan2(toward.x,toward.z);
  g.scale.set((.43+.57*a)*f.size,Math.max(.001,a*f.size),f.size);
  tint(g,.82*a*fade);
  seal.rotation.z=.33*x.t;
 });
 const seal=new T.Group();gate.add(seal);seal.position.set(0,1.282,0);
 flare(seal,sun,8,.035,.14,.038);arc(seal,white,.045,.016);
 const azure=0x238cff,ice=0x4deaff;
 for(const sign of [-1,1]){
  const tower=new T.Group();gate.add(tower);tower.position.set(sign*.641,.09,0);
  band(tower,azure,.19,1,(t,a,b)=>{a.set(-.095,t*1.055,0);b.set(1,0,0)}).material.color.multiplyScalar(.38);
  for(const side of [-1,1])band(tower,ice,.022,1,(t,a,b)=>{a.set(side*.106,t*1.07,0);b.set(1,0,0)});
  for(const y of [.084,.97,1.05])band(tower,sun,.034,1,(t,a,b)=>{a.set(-.157+.314*t,y,.008);b.set(0,1,0)});
  for(const dx of [-.115,0,.115])band(tower,sun,.073,1,(t,a,b)=>{a.set(dx-.036,1.05+.126*t,0);b.set(1,0,0)});
  for(let j=0;j<3;j++)arc(tower,sun,.046,.017,PI/4,PI*2.25).position.y=.292+j*.236;
 }
 for(const [r,col,w] of [[.512,sun,.021],[.553,azure,.068],[.624,ice,.017]]){
   const m=arc(gate,col,r,w,0,PI);m.position.y=.644;
 }
 const cut=mount(B,'B3 cleave',.49,(g,x,k)=>{
  g.position.copy(from).addScaledVector(toward,Math.min(1.2,primary?.g.position.distanceTo(from)||.8)*ease(k*2.33)*.63).setY(.52);
  g.rotation.y=Math.atan2(toward.x,toward.z)+1.36-.99*ease(k*1.8);
  g.scale.setScalar(.58+.75*ease(k*1.62));tint(g,Math.sin(PI*k)**.76);
 },.285);
 for(const [r,c,h] of [[.83,green,0],[.91,0xf4ff76,.043],[.76,ice,-.061]]){
  const a=flat(arc(cut,c,r,.058,-2.23,-.49,true));a.position.y=h;
 }
 for(const target of targets){
  const venom=mount(B,'B3 venom',.57,(g,x,k)=>{
   g.position.copy(target.g.position).setY(.11+.19*k);g.scale.setScalar(.29+ease(k*2.6)*.52);
   g.rotation.y=-k*1.72;tint(g,(1-k)**1.2)
  },13/30);
  flat(arc(venom,green,.45,.041));
  band(venom,0xc1ff55,.038,56,(t,a,b)=>{
    const l=4*PI*t,r=.38-.19*t;a.set(r*Math.cos(l),.74*t,r*Math.sin(l));b.set(0,Math.sin(PI*t),0);
  });
 }
}
// A spine starts on the last tail bone. Capture it once at release so it
// continues in world space while the lion returns to its fighting stance.
function spines(B,f,targets){
 const sting=f.body.getObjectByName('tail_09');
 const tip=new V(),pos=new V(),aim=new V(),up=new V(),side=new V();
 const gather=mount(B,'B3 special',.72,(g,x,k)=>{
  if(x.t<.5||!x.fired){
    if(sting){tip.set(0,.14,0);sting.localToWorld(tip)}
    else tip.copy(f.g.position).setY(1.13);
    if(x.t>=.5)x.fired=true;
  }
  g.position.copy(tip);aimCamera(B,g);g.rotateZ(k*1.3);
  g.scale.setScalar(.24+ease(k*1.42)*.93);
  tint(g,ease(k*2.39)*(1-ease((x.t-.5)/.22)));
 });
 arc(gather,0xf33583,.146,.025);flare(gather,0xff6a28,12,.07,.186,.031);
 arc(gather,white,.033,.049);
 const active=targets.slice(0,3);
 active.forEach((target,i)=>{
  const start=new V(),end=new V(),dir=new V();
  const bend=active.length===3?[0,.29,-.29][i]:(i-(active.length-1)*.5)*.25;
  const hue=[0xff2857,0xff9325,0xf33bff][i];
  const dart=mount(B,'B3 spine',.31,(g,x,k)=>{
   if(!x.ready){
    if(sting){start.set(0,.14,0);sting.localToWorld(start)}
    else start.copy(f.g.position).setY(1.16);
    x.ready=true;
   }
   end.copy(target.g.position).setY(.57*target.size+.09);
   dir.subVectors(end,start);side.crossVectors(dir,Y).normalize();
   const loft=.24+Math.abs(bend)*.4;
   pos.lerpVectors(start,end,k).addScaledVector(side,bend*Math.sin(k*PI));pos.y+=loft*Math.sin(k*PI);
   aim.copy(dir).addScaledVector(side,bend*PI*Math.cos(k*PI));aim.y+=loft*PI*Math.cos(k*PI);
   g.position.copy(pos);g.quaternion.setFromUnitVectors(Z,aim.normalize());
   g.scale.setScalar(.54+.52*ease(k*4));tint(g,1);
  },.5);
  for(let j=0;j<2;j++){
   const quill=band(dart,j?white:hue,j?.058:.091,20,(t,a,b)=>{
    const w=(t<.68?.20:1.06)*Math.sin(PI*t);
    a.set(-w*.06,0,-.64*(1-t));b.set(2*w,0,0);
   });quill.rotation.z=j*PI/2;
   const trail=band(dart,j?hue:0xf74876,.048,14,(t,a,b)=>{
    a.set(0,0,-.144-.693*t);b.set(1-t,t*(1-t),0);
   });trail.rotation.z=j*PI/2;
  }
  const burst=mount(B,'B3 bloom',.31,(g,x,k)=>{
   g.position.copy(target.g.position).setY(.57*target.size+.09);
   aimCamera(B,g);g.scale.setScalar(.43+ease(k)*.95);tint(g,(1-k)**1.25)
  },.81);
  flare(burst,hue,15,.035,.36,.037);arc(burst,0xffb22e,.161,.025);arc(burst,white,.025,.044);
 });
}
export function thirdCast(B,f,targets){
 if(B.still)return 0;
 const main=B.byUid(f.unit?.target?.uid);
 const target=targets.includes(main)?main:targets[0]||main;
 if(f.cid==='manticore'){spines(B,f,targets);return targets.length ? .81 : 0}
 ishtar(B,f,targets,target);
 return target?impact(B,f,target,2,f.g.position,green):0;
}
