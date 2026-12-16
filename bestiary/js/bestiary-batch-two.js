// Batch two. Visuals only. The simulation owns all movement destinations,
// damage, stun, target selection and taunts. Each Board effect disposes normally.
import * as T from 'three';
const PI=Math.PI,V=T.Vector3, X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const sun=0xffca32, fire=0xff5623, white=0xfff8bc, ivory=0xffdda1, ghost=0xde6329;
const spectrum=[0xff3968,0xff8327,0xffdf38,0x39ff96,0x27e2ff,0x6677ff,0xed53ff];
const ease=t=>{t=Math.max(0,Math.min(t,1));return t*t*(3-2*t)};
const note={
  // [frame, forward reach, side adjustment, impact height] per move, fitted space.
  kusarikku:[[13,.671,-.075,.70],[15,.695,-.025,.75],[12,.37,-.094,.78]],
  ghoul:[[6,.76,-.048,.46],[8,.52,.093,.56],[14,.71,.057,.49]],
  humbaba:[[13,.799,-.026,.66],[15,.78,.083,.70],[15,0,0,.09]]
};
export function secondRig(f){return !!(f?.acts?.cast && Object.hasOwn(note,f.cid))}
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
// Different silhouettes at ankle, waist, chest and brow level.
const profiles={kusarikku:[.013,.137,.184,.219],ghoul:[.246,.112,.265,.388],humbaba:[.172,.231,.291,.286]};
function impact(B,f,target,move,origin,colour,swing){
 if(!target||B.still)return 0;
 // Fitted claw contacts at frames 6, 8 and 14. All ranks share the same skeleton.
 const algol=f.modelKey?.startsWith('ranks/nocturne/ghoul-');
 const [frame,reach,side,height]=algol?[[6,.604,-.079,.33],[8,.485,.138,.383],[14,.57,.083,.35]][move]:note[f.cid][move],at=frame/30;
 const dir=target.g.position.clone().sub(origin).setY(0),distance=dir.length();
 if(distance<.08)return 0;
 dir.normalize();
 const offset=new V(dir.z,0,-dir.x);
 // The low, wide stance leaves a gap in the centre at shin height.
 const split=height<.4 && target.cid==='ghoul';
 const lateral=side*f.size+(split?.246*target.size/.88:0);
 const radius=split?.333:profiles[target.cid]?.[height<.4?0:height<.65?1:height<.85?2:3]??.17;
 // The board pitches the shoulders further during long lunges. Compensate
 // for that missing tilt on short, straight steps at chest height.
 const shoulder=height>.69?.046*ease((1.27-distance)/.27):0;
 const k=Math.max(f.cid==='humbaba' && move===0?.089:.07,Math.min(1.51,distance-reach*f.size-radius*target.size+.034+shoulder));
 f.lunge=f.lungeT=at/.4;f.lungeK=k;f.faceT=at+.07;
 f.lungeDir=dir.clone().addScaledVector(offset,lateral/Math.max(k,.225));
 const m=mount(B,'B2 contact',.23,(g,fx,p)=>{
   if(!fx.shown){
    if(f.dead||!target.g.visible||!f.acts[swing||['attack','attack2','cast'][move]].isRunning()){fx.skip=true}
    if(!fx.skip)B.shake=Math.max(B.shake||0,move===2?.16:.096);
    fx.shown=true;
   }
   if(fx.skip){g.visible=false;return}
   g.position.copy(target.g.position).addScaledVector(dir,-radius*target.size).addScaledVector(offset,split?.22:0).setY(height*f.size+.085);
   aimCamera(B,g);g.scale.setScalar(.39+ease(p*1.66)*.89);
   tint(g,(1-p)**1.55);
 },at);
 flare(m,colour,17,.018,.33,.033);arc(m,white,.05,.043);arc(m,colour,.168,.009);
 return at;
}
// Read the animated endpoints at the hand bone. The six recent samples form a tapered strip.
// A repeated update while orbiting the paused viewer must leave the history unchanged.
function sweep(B,f,move,at) {
 const joint=f.body.getObjectByName('hand_L');
 if(!joint)return;
 const axe=f.cid==='kusarikku', color=axe?sun:0x38ffdc;
 const tip=axe?new V(.1911,.2567,.7085):new V(-.0456,.8867,.0866);
 const heel=axe?new V(.0887,.2043,.3156):new V(-.0594,.4158,.0445);
 const history=[],a=new V(),b=new V();
 const g=mount(B,'B2 sweep',.42,(g,x,t)=>{
   if(f.dead || !f.acts[move].isRunning()){g.visible=false;return}
   if(history.at(-1)?.t!==x.t){
     joint.updateWorldMatrix(true,false);
     history.push({t:x.t,tip:tip.clone().applyMatrix4(joint.matrixWorld),heel:heel.clone().applyMatrix4(joint.matrixWorld)});
     while(history.length>2&&x.t-history[0].t>.123)history.shift();
   }
   if(history.length<2){g.visible=false;return}
   for(const [m,width] of [[fan,.67],[edge,.082]]){
     const p=m.geometry.attributes.position;
     for(let j=0;j<=8;j++){
       const u=j/8,s=u*(history.length-1),i=Math.min(Math.floor(s),history.length-2);
       a.lerpVectors(history[i].tip,history[i+1].tip,s-i);
       b.lerpVectors(history[i].heel,history[i+1].heel,s-i);
       p.setXYZ(j*2,a.x,a.y,a.z);
       a.lerp(b,width*u);p.setXYZ(j*2+1,a.x,a.y,a.z);
     }
     p.needsUpdate=true;
     m.material.opacity=(m===fan?.33:.79)*ease(t*4)*(1-ease((t-.55)/.45));
   }
 },at-.185);
 const fan=band(g,color,1,8,()=>{}),edge=band(g,axe?white:0xc4ffff,1,8,()=>{});
}
export function secondBlow(B,f,target,swing){
 if(f.cid!=='ghoul')sweep(B,f,swing,((swing==='attack2'||swing==='attack4')?15:13)/30);
 return impact(B,f,target,(swing==='attack2'||swing==='attack4')?1:0,f.g.position,f.cid==='ghoul'?ivory:f.cid==='humbaba'?0x49ffd0:sun,swing);
}
function bull(B,f,from,goal){
 const origin=from.clone().setY(.74*f.size),end=goal.clone().setY(.76*f.size);
 const disc=mount(B,'B2 special',1.02,(g,x,k)=>{
  const t=x.t,s=ease((t-.12)/.28),pulse=Math.exp(-(((t-.4)/.075)**2));
  g.position.lerpVectors(origin,end,s);aimCamera(B,g);
  g.scale.setScalar(.35+ease(t/.25)*.57+pulse*.41+.57*ease((t-.42)/.6));
  tint(g,ease(t/.09)*(1-ease((t-.47)/.49)));
  sunburst.rotation.z=t*.71;
  for(const a of horns)a.scale.y=.7+.42*s;
 });
 const sunburst=new T.Group();disc.add(sunburst);
 flare(sunburst,fire,24,.38,.232,.042);flare(sunburst,sun,12,.38,.305,.024);
 arc(disc,fire,.32,.044);arc(disc,white,.35,.012);arc(disc,sun,.366,.016);
 const horns=[-1,1].map(d=>band(disc,sun,.105,32,(t,a,b)=>{
  a.set(d*(.055+.50*Math.sin(t*PI*.58)),.015-.17*Math.sin(t*PI)+.34*t*t*t,0);
  b.set(-d*t,.95-t*.68,0).multiplyScalar(1-t**2);
 }));
 const ground=mount(B,'B2 dust',.48,(g,x,k)=>{
  g.position.copy(goal).setY(.126);g.scale.setScalar(.12+ease(k)*.92);tint(g,(1-k)**1.25)
 },.37);
 flat(arc(ground,fire,1,.058));flat(arc(ground,sun,.82,.025));flat(flare(ground,sun,24,.83,.36,.035));
}
function ghoul(B,f,from,goal){
 // Leave a copper silhouette of the actual pre-blink pose at the old cell.
 const skins=[];f.body.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)});
 const ghostGroup=mount(B,'B2 special',.98,(g,x,k)=>{
  const t=x.t;
  g.position.copy(from);g.position.y+=k*.19;
  g.scale.set(1-k*.39,1+.24*k,1-k*.39);
  tint(g,.92*ease(t/.065)*(1-ease((t-.21)/.63)));
  halo.scale.setScalar(.74+.46*ease(k*2));
  aimCamera(B,halo);halo.rotateZ(.93*t);
 });
 const halo=new T.Group();halo.position.y=.566;ghostGroup.add(halo);
 arc(halo,ghost,.58,.047,0,1.56*PI,true);arc(halo,ivory,.637,.022,.94*PI,2.18*PI,true);
 if(skins.length){
  const vertices=[],v=new V();
  const stride=Math.max(6,Math.ceil(skins.reduce((n,s)=>n+s.geometry.attributes.position.count,0)/2100));
  f.body.updateWorldMatrix(true,true);
  for(const skin of skins){
   skin.skeleton.update();
   for(let i=0;i<skin.geometry.attributes.position.count;i+=stride){
    skin.getVertexPosition(i,v);v.applyMatrix4(skin.matrixWorld).sub(from);vertices.push(v.x,v.y,v.z);
   }
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  ghostGroup.add(new T.Points(geometry,new T.PointsMaterial({color:ghost,size:.022,transparent:true,opacity:.78,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})));
 }
 const claw=mount(B,'B2 rake',.60,(g,x,k)=>{
   aimCamera(B,g);g.rotateZ(.49-ease(k)*.86);g.position.copy(goal).setY(.785-.26*ease(k));
   g.scale.setScalar(.28+.89*ease(k*3));tint(g,ease(k*4)*(1-ease((k-.36)/.63)));
 },.26);
 for(let i=-1;i<=1;i++){
  const cut=band(claw,ivory,.061,34,(t,a,b)=>{
   a.set(-.448+.86*t,.22-.68*t+.14*Math.sin(PI*t)+i*.15,0);b.set(.32,1,0).multiplyScalar(Math.sin(PI*t));
  });cut.rotation.z=.16*i;
 }
 arc(claw,ghost,.517,.058,.1,4.57,true);
}
function auras(B,f){
 const root=mount(B,'B2 special',1.46,(g,x,k)=>{
   const t=x.t;g.position.copy(f.g.position);
   aimCamera(B,crown);crown.position.y=.68*f.size;
   for(let i=0;i<7;i++){
    const up=ease((t-.038*i)/.25),fade=1-ease((t-.59-.037*i)/.44),q=(t-.50-.058*i)/.56;
    petals[i].scale.setScalar(.26+.82*up);tint(petals[i],up*fade);
    const wave=waves[i];wave.visible=q>=0&&q<1;
    if(wave.visible){wave.scale.setScalar(.16+1.5*(1-(1-q)**2));tint(wave,1-q**1.6)}
   }
   if(t>=.5&&!x.landed){B.shake=Math.max(B.shake||0,.175);x.landed=true}
 });
 const crown=new T.Group();root.add(crown);
 const petals=[],waves=[];
 for(let i=0;i<7;i++){
   const a=PI*(.02+.96*i/6),col=spectrum[i],leaf=new T.Group();
   crown.add(leaf);leaf.rotation.z=a;
   band(leaf,col,.036,48,(t,v,w)=>{
    const theta=2*PI*t;v.set(.59+.27*Math.cos(theta),.128*Math.sin(theta),0);w.set(Math.cos(theta),Math.sin(theta),0);
   });
   const pupil=arc(leaf,col,.061,.046);pupil.position.x=.69;
   petals.push(leaf);
   const wave=flat(arc(root,col,1,.031));wave.position.y=.125+.013*i;waves.push(wave)
 }
}
export function secondCast(B,f,targets,destination){
 if(B.still)return 0;
 const from=f.g.position.clone(),target=targets[0]||B.byUid(f.unit?.target?.uid);
 if(f.cid==='humbaba'){auras(B,f);return .5}
 const goal=target?.g.position.clone()||destination.clone();
 if(f.cid==='ghoul')ghoul(B,f,from,goal);else bull(B,f,from,goal);
 // landBeside already chose the destination. Only the rendering of the move changes.
 if(from.distanceTo(destination)>.05){
   if(f.cid==='ghoul')f.g.position.copy(destination);
   else f.g.position.lerp(destination,.42);
 }
 return impact(B,f,target,2,destination,f.cid==='ghoul'?ivory:fire);
}
