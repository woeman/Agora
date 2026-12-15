// Bright Wings. All times are in playback seconds, including when the
// gallery seeks backward. The simulator alone selects the landing cell.
import * as T from 'three';
const {sin,cos,PI}=Math,tau=2*PI;
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>sat(x)**2*(3-2*sat(x));
const seed=i=>{const n=sin(i*85.79+2.45)*4250.493;return n-Math.floor(n)};
export const wingImpact=.63, wingLife=1.54;
export function dusk(t){
 const gate=(a,b,c,d)=>smooth((t-a)/(b-a))*smooth((d-t)/(d-c));
 const shadow=gate(.019,.339,.414,.634);
 const burst=gate(.458,.608,.65,1.042);
 const needle=gate(.536,.616,.634,.775);
 return {shadow,burst,needle};
}
function mote(i,t){
 const side=(i&1)?1:-1, key=771+i*31,grain=seed(key+2),az=seed(key+3)*tau;
 const late=seed(key+7), vertical=seed(key+6);
 const start=.468+.235*late, u=sat((t-start)/(.56+.261*grain));
 const decay=sin(u*PI)**.85;
 const scale=(.0032+.006*seed(key+13))*decay;
 const radius=(.126+.339*grain)+(.28+.293*seed(key+5))*(1-(1-u)**3);
 const x=side*radius+.084*sin(az+4*u)*u;
 const y=.471+.691*vertical+(.11+.13*grain)*sin(PI*u)-(.443+.31*vertical)*u*u;
 const z=-.185+.16*cos(az)+(.32+.23*seed(key+9))*u+.061*sin(az+u*4);
 const tilt=az+6.5*u;
 return [x,y,z,scale,tilt];
}

export function flight(f,victim,goal){
  const start=f.g.position.clone();
  const aim=victim.g.position.clone().sub(goal).setY(0);
  f.faceT=.59;
  if(aim.lengthSq()>.0001)f.g.rotation.y=f.yaw=Math.atan2(aim.x,aim.z);
  f.lungeT=f.lunge=wingImpact/.4;
  f.lungeK=Math.min(.32,Math.max(.04,aim.length()-.53*f.size-.13*victim.size));
  f.lungeDir=aim.normalize();
  if(start.distanceTo(goal)<=.05)return null;
  f.hold=.56;
  return t=>{
    if(!f.dead)f.g.position.lerpVectors(start,goal,smooth((t-.344)/.216));
    return t<.56 && !f.dead;
  };
}
export function brightWings({star},lite,target,emberTexture){
  const root=new T.Group(),actions=[];
  root.name='Bright Wings';
  const strength=[0,.68,.83,1][star];
  root.scale.setScalar(strength);
  const count=n=>Math.ceil(n*strength*(lite?.58:1));
  const glow={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};
  function batch(name,geometry,n,palette,paint,settings){
    const material=new T.MeshBasicMaterial(settings);
    const mesh=new T.InstancedMesh(geometry,material,n), stamp=new T.Object3D();
    mesh.name=name;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<n;i++)mesh.setColorAt(i,new T.Color(palette[i%palette.length]));
    root.add(mesh);
    actions.push((t,u)=>{
      for(let i=0;i<n;i++){
        paint(stamp,i,t,u);
        stamp.updateMatrix();
        mesh.setMatrixAt(i,stamp.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    });
    return material;
  }
  // Warm light drains off the court. A dusty reflection moves out under each wing.
  const shade=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:emberTexture(),color:0x070711,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide
  }));
  shade.name='Wing shadow';shade.rotation.x=-PI/2;shade.position.y=.027;root.add(shade);
  actions.push(t=>{
    const {shadow,burst}=dusk(t);
    shade.scale.set(2.13+1.38*burst,1.56+.26*burst,1);shade.material.opacity=.93*shadow+.45*burst;
    shade.visible=shade.material.opacity>.005;
  });
  // Use a folded flake, dark on one side. Almost edge-on as it sinks.
  const flake=new T.BufferGeometry();
  flake.setAttribute('position',new T.Float32BufferAttribute([-.54,-.88,.07,-.19,1.095,.23,.60,.37,-.05,.29,-.51,-.26],3));
  flake.setIndex([0,1,2,0,2,3]);flake.computeVertexNormals();
  const fall=batch('Moth scales',flake,count(51),[0x79716b,0x392f27,0xe7d8ad,0xd2ddeb],(o,i,t)=>{
    const [x,y,z,sz,angle]=mote(i,t);
    o.position.set(x,y,z);o.rotation.set(angle,angle*.44,angle*1.46);
    o.scale.setScalar(Math.max(.0000001,sz));
  },{side:T.DoubleSide,depthWrite:false,transparent:true,toneMapped:true,opacity:.84});
  const plane=new T.PlaneGeometry(1,1);
  const glowmat=batch('Moonlight',plane,2,[0xbbc9df,0xa6b3c4],(o,i,t)=>{
    const {burst}=dusk(t);
    o.position.set((i?1:-1)*(.17+.34*burst),.057,.07);
    o.rotation.set(-PI/2,0,i?.34:-.34);
    o.scale.set(.31+burst*1.05,.42+.59*burst,1);
  },{...glow,map:emberTexture(),side:T.DoubleSide});
  actions.push(t=>{const v=dusk(t);glowmat.opacity=.43*v.needle+.29*v.burst;fall.opacity=.84*smooth((wingLife-t)/.255)});
  if(target){
    const contact=batch('Afterlight',new T.PlaneGeometry(1,1),3,[0xe0e9fd,0xc5cede,0xadaa9b],(o,i,t,u)=>{
      const v=smooth((u+.04)/.064)*smooth((.29-u)/.264);
      o.position.copy(target).setY(.49+.047*i+u*.19);
      o.rotation.set(0,i*PI/3,.19);
      o.scale.set(.3*v,.94*v,1);
    },{...glow,map:emberTexture(),side:T.DoubleSide});
    actions.push((t,u)=>{contact.opacity=.63*smooth((.28-u)/.24)});
  }
  function update(seconds){
    const t=Math.max(0,Math.min(wingLife,seconds));
    for(const fn of actions)fn(t,t-wingImpact);
  }
  update(0);
  return {root,life:wingLife,update};
}
