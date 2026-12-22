// Living waters of the Processional Gate. +X is the nose of each animal,
// +Y the dorsal side. All of the silhouettes are actual modelled surfaces.
import * as T from 'three';
const {sin,cos,abs,sqrt,max,min,exp,atan2}=Math,PI=Math.PI,TAU=2*PI;
const limit=(a,l=0,r=1)=>max(l,min(r,a));
const ease=t=>(t=limit(t),t*t*(3-2*t));
const bell=x=>exp(-x*x);
function lathe(){
 const positions=[],color=[],indices=[];
 function patch(n,m,shape,closed=false){
  const width=n+1;
  for(let j=0;j<=(closed?m-1:m);j++)for(let i=0;i<=n;i++){
   const [x,y,z,c,scale=1]=shape(i/n,j/m,i,j);
   const v=positions.length/3;
   positions.push(x,y,z);
   color.push(c[0]*scale,c[1]*scale,c[2]*scale);
   if(i===n||j===m)continue;
   const b=v+((closed&&j===m-1)?-(m-1):1)*width;
   indices.push(v,b,v+1,v+1,b,b+1);
  }
 }
 const tube=(n,m,fn)=>patch(n,m,(u,v,i,j)=>fn(u,v*TAU,i,j),true);
 function rings(rows,m,shade){
  tube(rows.length-1,m,(u,a,i,j)=>{
   const [x,y,h,r]=rows[i];
   return [x,y+h*cos(a),r*sin(a),...shade(x,cos(a),sin(a),i,j)];
  });
 }
 function pupil(x,y,z,r,c){
  tube(4,6,(u,a)=>[x-r*cos(u*PI),y+r*sin(u*PI)*cos(a),z+r*.6*sin(u*PI)*sin(a),c]);
 }
 function geometry(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('tint',new T.Float32BufferAttribute(color,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
 }
 return {tube,rings,patch,pupil,geometry};
}
function shad(q){
 const {pupil,rings,patch,geometry}=lathe();
 const back=[.041,.11,.119],line=[.6,.78,.72],flank=[.315,.479,.48],fin=[.079,.157,.158];
 rings([[-.325,.006,.014,.007],[-.267,.006,.022,.012],[-.122,.005,.056,.032],[.087,0,.085,.046],
  [.224,.003,.084,.051],[.238,.003,.08,.05],[.263,.002,.077,.05],[.346,.008,.06,.038],
  [.398,.005,.034,.025],[.451,-.004,.003,.002]],q?12:8,(x,y,z,i)=>[
   y>.35?back:y>-.3?line:flank,i===5?.49:i===6?1.27:1]);
 // Sickle tail, first dorsal, second dorsal and paired pectorals.
 patch(6,2,(u,v)=>{
  const s=2*u-1;
  return [-.312-v*(.096+.137*s*s),.004+s*(.016+.11*v),0,fin,.68+.47*v];
 });
 for(const s of [-1,1]){
  patch(2,1,(u,v)=>[.174-.098*u-.148*v,.006-.016*u-.062*v,s*(.044+.069*v*(1-u)),fin]);
  patch(3,1,(u,v)=>[-.215+.278*u-.079*v,s*(.038+.043*u+v*(.011+.049*sin(PI*u))),0,fin,.94-.33*u]);
  pupil(.34,.024,s*.04,.018,[.023,.048,.048]);
  if(q)pupil(.344,.032,s*.049,.007,[.79,.7,.43]);
 }
 return geometry();
}
function manta(q){
 const {rings,tube,patch,pupil,geometry}=lathe();
 const back=[.019,.05,.056],under=[.293,.386,.362],ink=[.005,.013,.02];
 rings([[-1.08,0,.031,.052],[-.87,.002,.12,.257],[-.52,.006,.201,.456],
  [-.10,0,.24,.601],[.32,-.016,.238,.632],[.716,-.003,.211,.586],
  [.944,-.004,.144,.484],[.985,.005,.082,.402],[.993,.005,.004,.27]],30,(x,y,z,i)=>[
    i>=7?ink:y>-.18?back:under,.74+.27*abs(y)]);
 for(const s of [-1,1]){
  // Broad cartilaginous diamond-shaped fins. Both edges trail the base.
  tube(q?36:24,q?20:14,(u,a)=>{
   const leading=.883-.643*u-.883*u*u;
   const chord=(1.883-.75*u-.31*sin(u*PI*1.2))*(1.-u**2.67);
   // The cartilage narrows into a flexible rounded tip.
   const n=(1.-cos(a))/2, h=sin(a),tip=ease((u-.79)/.21);
   return [leading-n*chord-.049*n*(1.-n)+tip*.047*(.5-n),
    .059*sin(PI*n)*(1.-tip)+.137*h*(1-.971*u)**1.52-.031*n,
    s*(.348+u*2.724-.088*tip*(2.*n-1.)**2),h<-.17?under:back,.84+.21*h];
  });
  // Two rolled horn-like cephalic fins and a low eye ridge.
  tube(12,10,(u,a)=>[.795+.635*u,.048-.135*sin(PI*u)+(.151-.113*u)*cos(a),
   s*(.479+.103*u-.068*u*u+.075*sin(a)*(1-u)),sin(a)>.23?back:under,.92-.46*u]);
  pupil(.854,.083,s*.54,.065,ink);
  for(let j=0;j<5;j++)patch(8,1,(u,v)=>{
   const z=.141+.319*u;
   return [.601-.164*j-.061*sin(PI*u)+.019*v,-.237+.27*z*z,s*z,ink];
  });
 }
 // Dorsal fin and tapering whip.
 patch(6,2,(u,v)=>[-.932+.388*u-.134*v,v*.314*sin(PI*u)**.76,.008,back]);
 tube(24,6,(u,a)=>[-.851-3.33*u,.042*(1.-.874*u**.4)*cos(a),.042*(1.-.874*u**.4)*sin(a),back]);
 return geometry();
}
function titan(){
 const {rings,tube,geometry}=lathe(),skin=[.005,.015,.02];
 rings([[-8.64,.26,.175,.115],[-7.82,.207,.324,.25],[-6.4,.057,.54,.47],
  [-5.14,-.027,.766,.739],[-2,0,1.387,1.236],[.86,-.037,1.662,1.525],
  [2.81,.028,1.614,1.686],[4.76,.174,1.386,1.575],
  [6.43,.327,.87,1.167],[7.71,.397,.277,.63],[8.05,.33,.03,.03]],24,
    (x,y,z)=>[skin,.69+.25*cos(y*5)]);
 for(const s of [-1,1]){
  tube(15,12,(u,a)=>[3.4-5.4*u+(.86+.15*sin(PI*u*3))*cos(a)*(1.-u**4),
   -.48-2.17*sin(u*1.64)+.183*sin(a)*(1.-u),s*(1.16+2.28*sin(1.47*u)),skin]);
  tube(16,12,(u,a)=>[-8.41-1.52*u**1.94+.92*cos(a)*(1.-u**3),
   .18+.148*sin(a)*(1.-u**2)+.138*u,s*(3.13*u),skin]);
 }
 return geometry();
}
const commonVS=`
 attribute vec3 tint;
 uniform float waterTime,alarm;
 varying vec3 atSea,normalSea,tone,localP;
 varying float halo;
 void main(){
  vec3 p=position;
  vec3 n=normal;
  localP=p;tone=tint;halo=0.;
  mat4 basis=modelMatrix;
`;
const finishVS=`
  atSea=(basis*vec4(p,1.)).xyz;
  normalSea=mat3(basis)*n;
  gl_Position=projectionMatrix*viewMatrix*vec4(atSea,1.);
 }
`;
const fishVS='attribute float stablePhase;\n'+commonVS+`
 basis*=instanceMatrix;
 float phase=stablePhase;
 float tail=max(0.,.309-p.x);
 float beat=waterTime*(12.7+2.6*sin(phase))+phase+6.1*p.x+alarm;
 float amp=(.157+.019*cos(phase))*tail*tail;
 p.z+=amp*sin(beat);
 n.x+=n.z*(tail*.286*sin(beat)-6.1*amp*cos(beat));
 halo=sin(phase*34.5+waterTime*3.4+basis[3].x*1.6);
`+finishVS;
const mantaVS=commonVS+`
 float u=abs(p.z)*.326;
 float phase=waterTime*2.47-2.37*u+.94*p.x;
 float w=sin(phase);
 p.y+=(1.35*w+.18)*u*u;
 p.z*=1.-.159*u*w*w;
 n.z-=sign(p.z)*n.y*(.85*u*w-.927*u*u*cos(phase));
 n.x-=n.y*1.1*u*u*cos(phase);
 float grip=max(0.,-.97-p.x);
 p.z+=.061*grip*grip*sin(waterTime*1.59-grip);
 p.y+=.037*grip*grip*sin(waterTime*1.8-grip*1.16);
`+finishVS;
const whaleVS=commonVS+`
 float peduncle=max(-p.x-.62,0.);
 p.y+=.018*peduncle*peduncle*sin(waterTime*1.46+.57*p.x);
 p.z+=.007*peduncle*peduncle*sin(.69*waterTime+.285*p.x);
 p.y+=.45*sin(.68*waterTime)*smoothstep(1.7,3.1,abs(p.z));
`+finishVS;
const commonFS=`
 varying vec3 atSea,normalSea,tone,localP;
 varying float halo;
 uniform float waterTime,dark;
 float hash(vec3 x){
  vec3 p=fract(x*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
 }
 void main(){
  vec3 n=normalize(normalSea),eye=normalize(cameraPosition-atSea);
  if(dot(n,eye)<0.)n=-n;
  vec3 l=normalize(vec3(-.29,.95,.29));
  float glancing=pow(max(0.,1.-abs(dot(n,eye))),2.);
  float crest=max(0.,dot(normalize(eye+l),n));
  vec2 uv=atSea.xz+atSea.y*vec2(.38,.18);
  float key=.81+.22*sin(uv.x*2.5+waterTime*1.37+sin(uv.y*4.8-waterTime*.881));
  float direct=max(0.,.23+.77*dot(l,n));
  vec3 rgb;
`;
const finishFS=`
  gl_FragColor=vec4(rgb*(1.-.82*dark),1.);
  #include <colorspace_fragment>
 }
`;
const fishFS=commonFS+`
  float flash=smoothstep(.33,.882,halo);
  rgb=tone*(.29+.78*direct+.68*flash)*key;
  rgb+=vec3(.7,.865,.761)*pow(crest,29.)*(.45+flash*.93);
  rgb+=vec3(.21,.46,.52)*glancing*(.36+flash*.53)*direct;
  rgb+=vec3(.09,.055,.012)*smoothstep(.997,1.,halo)*direct;
  rgb*=mix(1.61,.73,smoothstep(10.,28.,length(cameraPosition-atSea)));
`+finishFS;
const mantaFS=commonFS+`
  vec3 c=localP;
  // Dark dorsal saddle, broken pale shoulders and a wet leading edge.
  // Filter the fine ridges before they shrink below a screen pixel.
  float z=abs(c.z),dorsal=smoothstep(-.084,.05,c.y);
  float u=clamp((z-.348)/2.724,0.,1.);
  float seam=.883-.643*u-.883*u*u-c.x;
  float grain=hash(floor(c*85.))-.5;
  float rib=36.*c.x+11.*z*z;
  float pleat=sin(rib)*(1.-smoothstep(.7,3.14,fwidth(rib)));
  float shoulder=.057+.091*sin(z*11.+.21*sign(c.z))+.025*sin(z*29.);
  float bar=c.x+.84*z-.973+shoulder+.056*grain;
  float patchy=(1.-smoothstep(.036,.213,abs(bar)))*smoothstep(.31,.62,z)*(1.-smoothstep(.91,1.46,z));
  float band=(1.-smoothstep(.015,.105,abs(seam)))*smoothstep(.43,1.04,z);
  float gleam=pow(crest,29.);
  float shine=(.052+.142*direct)*gleam*key;
  rgb=tone*key*(.151+.713*direct)*(.88+.16*grain-.112*u*pleat);
  rgb+=vec3(.057,.077,.074)*patchy*dorsal*(.48+.52*direct);
  rgb+=vec3(.025,.065,.074)*glancing*(.58+.35*grain);
  rgb+=vec3(.42,.569,.54)*(shine+.073*band*glancing);
`+finishFS;
const whaleFS=commonFS+`
  rgb=tone*(.88+.18*direct);
  rgb+=vec3(.007,.024,.026)*glancing;
`+finishFS;
// Each band has a preferred migrating lane, with a different along-stream
// station for every animal. Pair separation, heading alignment and pressure
// disturbances are integrated on top of that shared, smooth trajectory.
const lengths=[8.6,10.8,9.6,6.9,8.2];
function lane(v,g,t,i,fish){
 const {along:a,up:y,deep:z,phase:h}=fish;
 const lift=.092*sin(t*1.93+h)+.062*cos(.866*t+1.38*h);
 let x,Y,Z;
 if(g===0){
  // Resident shoal. A long elliptical turn with a slow cross-current.
  const u=.221*t+.198*a+.23;
  x=3.02+4.893*sin(u);
  Z=4.917+1.72*cos(u)+z;
  Y=4.136+.61*sin(u*1.86+.25)+.52*cos(t*.29+.55*a)+y*.68;
 }else if(g===1){
  // High silver ribbon catching the shaft just below the light opening.
  const u=t%22,k=Math.floor(t/22);
  x=-4.1+2.09*(u>11?u-22:u)+a;
  Y=7.12-.123*x+.496*sin(.49*x-.856*t)+.5*sin(.47*t)+y*.76;
  Z=-1.7+z*1.23+.88*sin(t*.495+.37*a);
 }else if(g===2){
  const u=(t+7.9)%24;
  x=20.49-1.86*u+a;
  Y=2.56+.133*x+.627*sin(.64*x+.83*t)+.32*cos(.63*t)+y*.68;
  Z=1.75+1.13*z+1.02*sin(.41*x+.5*t);
 }else if(g===3){
  // Enters from the left behind the gate, so it slips out from behind the pier into the opening. At z 7.9 it
  // swam inside the left wall (z 6.7 to 11.8) and looked like fish passing through stone (Will, Dec 20).
  const u=(t+16.9)%26;
  x=-15.46+1.892*u+a;
  Y=4.62+.295*x+.628*cos(.65*x-.86*t)+y*.584;
  Z=5.05+.73*z-.41*cos(.98*t+.47*a);
 }else{
  const u=(t+3)%36;
  x=33.-2.46*u+a;
  Y=6.85-.112*x+.342*cos(.78*x+.895*t)+y*.48;
  Z=-4.75+z+.74*sin(t*.72+.41*a);
 }
 return v.set(x+.097*sin(.932*t+h),Y+lift,Z+.094*sin(1.6*t+.513*h));
}
// Over the sunken court, seen from the players' camera (Saga): one shoal circles the floor and two cross it, low enough
// that the champions always stand in front of them.
function overCourt(v,g,t,i,fish){
 const {along:a,up:y,deep:z,phase:h}=fish;
 if(g===0){const u=.19*t+.24*a;v.set(4.91+2.7*sin(u),1.72+.14*sin(2*u)+y*.3,-1.3+2.05*cos(u)+z*.5);}
 else{
  const way=g===1?1:-1,u=(t+(g===1?3:12))%19;
  v.set(4.91+way*(1.05*(u-9.5))+a,1.62+.12*sin(.6*a+t)+y*.3,(g===1?-2.5:.2)+z*.7+.34*sin(.45*u+a));
 }
 v.x+=.04*sin(.93*t+h);v.y+=.03*sin(1.9*t+h);return v;
}
export function createShoals(scene,q=1){
 let seed=190719;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const group=new T.Group();
 group.name='The lantern road';scene.add(group);
 const uniforms={waterTime:{value:0},alarm:{value:0},dark:{value:0}};
 function body(name,geo,vs,fs,count){
  const material=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms,side:T.DoubleSide,toneMapped:false});
  const mesh=count?new T.InstancedMesh(geo,material,count):new T.Mesh(geo,material);
  if(count)mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.name=name;mesh.frustumCulled=false;group.add(mesh);return mesh;
 }
 const populations=[[19,24,18,8,12],[29,43,34,12,22],[43,65,55,18,35]][q];
 const sizes=[.24,.242,.311,.435,.185];
 const vec=()=>new T.Vector3();
 const bands=populations.map((n,k)=>Array.from({length:n},(_,j)=>{
  const a=(j+.66*rng())/n-.5,radius=.38+.61*cos(a*PI),ph=rng()*TAU,weight=sqrt(rng())*radius;
  return {along:lengths[k]*a,up:cos(ph)*weight,deep:sin(ph)*weight,phase:TAU*rng(),
    size:sizes[k]*(.706+.553*rng()),speed:.83+.37*rng(),bank:0,dx:0,
    p:vec(),course:vec(),v:vec(),force:vec(),off:vec(),aim:vec(),pulse:0};
 }));
 const fish=body('Silver pilchards',shad(q),fishVS,fishFS,populations.reduce((a,b)=>a+b,0));
 const phases=new T.InstancedBufferAttribute(Float32Array.from({length:fish.count},(_,i)=>i*2.39996323),1).setUsage(T.DynamicDrawUsage);
 fish.geometry.setAttribute('stablePhase',phases);
 let ordinal=0;for(const group of bands)for(const member of group)member.tailPhase=(ordinal++)*2.39996323;
 const reef=body('Black manta',manta(q),mantaVS,mantaFS);
 const shade=body('The eclipsing shadow',titan(),whaleVS,whaleFS);
 const pose=new T.Object3D();
 pose.rotation.order=reef.rotation.order=shade.rotation.order='YZX';
 const projected=vec(),xRight=vec(),yUp=vec(),eye=vec(),dif=vec(),head=vec(),previous=vec();
 let prior=-999;
 return function tick(f){
  const {cam,aspect,eclipse=0,pointer,ray=0,leviathan=0,still=false,school:over=0}=f,dive=over?0:f.dive||0;
  const t=still?0:f.t,dt=limit(f.dt||0,0,.05),reset=still||abs(prior-t)>.3;
  const power=pointer?limit(pointer.power||0):0;
  uniforms.waterTime.value=t;
  uniforms.dark.value=eclipse;
  uniforms.alarm.value=still?0:uniforms.alarm.value+dt*(4*power+5*eclipse+7*dive);
  prior=t;
  // Bank into a shallow dive. The trailing edge of each wing lags the
  // shoulder. Tail and cephalic fins stay attached in the same local rig.
  reef.visible=!still&&ray>0&&ray<1&&dive<.93;
  if(reef.visible){
   // Travel through open water behind the gate. The old arc approached
   // z=6.93 before adding the near wing, crossing both piers at z=9.
   // Reserve the full animated span, including the tilt and delayed flap.
   const lift=1-ease((aspect-.73)/.47),pitch=TAU*ray+.18;
   reef.position.set(-17+40*ray,6.21+.86*sin(pitch)+.76*lift,2.67+.311*sin(PI*ray));
   reef.rotation.set(.334+.154*cos(TAU*ray-2.86),-.0244*cos(PI*ray),.134*cos(pitch));
   reef.scale.setScalar(1.28*(1-ease((dive-.16)/.77)));
  }
  shade.visible=!still&&leviathan>0&&leviathan<1;
  if(shade.visible){
   // Pass above and behind the Saint's hood. On the old line (y 13, z -15) the near fin cut through the carved
   // head (Will, Dec 20). The hood rises to y 15.8 between z -8 and -16 and falls to 8.8 by z -20.
   shade.position.set(48-103*leviathan,16+1.21*sin(TAU*leviathan),-27+1.2*cos(PI*leviathan));
   shade.rotation.set(.161,PI+.10,-.083*cos(TAU*leviathan));
   shade.scale.setScalar(1.787);
  }
  xRight.setFromMatrixColumn(cam.matrixWorld,0);
  yUp.setFromMatrixColumn(cam.matrixWorld,1);
  eye.setFromMatrixColumn(cam.matrixWorld,2);
  const damping=exp(-3.47*dt),turn=1.-exp(-10.26*dt);
  const vel=pointer?min(4,Math.hypot(pointer.vx||0,pointer.vy||0)):0;
  const region=(.27+.059*vel)*limit(aspect/.9,.63,1.);
  let index=0;
  for(let k=0;k<bands.length;k++){
   const school=bands[k];
   // Refresh all neighbours before evaluating pair forces. This keeps
   // interactions symmetric and independent of instancing order.
   for(let i=0;i<school.length;i++){
    const a=school[i];
    const path=over&&k<3?overCourt:lane;
    path(a.p,k,t,i,a);
    path(a.course,k,t+.016,i,a);
    a.course.sub(a.p).multiplyScalar(62.5);
    const teleported=a.course.lengthSq()>100;
    if(teleported)a.course.set(k===2||k===4?-2:2,0,0);
    if(reset||teleported){a.v.set(0,0,0);a.off.set(0,0,0);a.aim.copy(a.course).normalize();a.pulse=0;a.bank=0;}
    a.p.add(a.off);
    a.force.set(0,0,0);
    a.pulse*=exp(-dt*2.3);
    if(power>.001&&!still&&dive<.8){
     // Project into the same aspect-correct coordinates as the water.
     // Resolve the force back onto the local tangent plane. A fish in the
     // far shoal receives the same angular stimulus as a foreground fish.
     projected.copy(a.p).project(cam);
     const dx=(projected.x-pointer.x)*aspect,dy=projected.y-pointer.y;
     const rr=dx*dx+dy*dy;
     if(rr<region*region&&projected.z<1&&projected.z>0){
      const r=sqrt(rr);
      const kick=(1-r/region)**1.33*power;
      const force=(49+vel*4.7)*a.speed*kick;
      const px=r>.0001?dx/r:sin(a.phase),py=r>.0001?dy/r:cos(a.phase);
      // Lateral preference prevents a vertical pass from sweeping a
      // whole school in one direction.
      a.force.addScaledVector(xRight,force*(px+.134*py*sin(a.phase)));
      a.force.addScaledVector(yUp,force*(py+.189*px*cos(a.phase)));
      a.force.addScaledVector(eye,force*.32*sin(a.phase));
      a.pulse=max(a.pulse,kick);
     }
    }
    if(reef.visible){
     dif.subVectors(a.p,reef.position);
     const r=dif.lengthSq();
     if(r<10)a.force.addScaledVector(dif,6.92*(1-r/10));
    }
    if(dive>.001){
     dif.subVectors(a.p,cam.position);
     const forward=-dif.dot(eye),x=dif.dot(xRight),y=dif.dot(yUp);
     const surge=ease(dive*6)*ease((9.-forward)*.25)*ease((forward+1.)*.52);
     if(surge>0){
      a.force.addScaledVector(xRight,27*surge*(x>0?1:-1)*ease((4.7-abs(x))*.46));
      a.force.addScaledVector(yUp,22*surge*(y>0?1:-1)*ease((4-abs(y))*.44));
      a.pulse=max(a.pulse,surge);
     }
    }
    if(eclipse>.02){
     const flow=ease(eclipse*2.7);
     a.force.x-=flow*(4+2*a.speed);
     a.force.y-=flow*(3.1+2*sin(a.phase));
    }
    a.force.addScaledVector(a.off,-3.82);
   }
   for(let i=0;i<school.length&&!still;i++){
    const a=school[i];
    for(let j=i+1;j<school.length;j++){
     const b=school[j],r=a.p.distanceToSquared(b.p);
     if(r>.81)continue;
     const radius=(a.size+b.size)*.663;
     if(r<radius*radius&&r>.00001){
      const impulse=8.1*(1/sqrt(r)-1/radius);
      dif.subVectors(a.p,b.p);
      a.force.addScaledVector(dif,impulse);b.force.addScaledVector(dif,-impulse);
     }
     dif.subVectors(b.v,a.v);
     const aligning=.34*(1.-r/.81);
     a.force.addScaledVector(dif,aligning);b.force.addScaledVector(dif,-aligning);
    }
   }
   for(const a of school){
    a.v.addScaledVector(a.force,dt).multiplyScalar(damping).clampLength(0,6.6);
    a.off.addScaledVector(a.v,dt).clampLength(0,4.3);
    a.p.addScaledVector(a.v,dt);
    previous.copy(a.aim);
    head.copy(a.course).add(a.v);
    if(head.lengthSq()>.02)a.aim.lerp(head.normalize(),turn).normalize();
    const yaw=-atan2(a.aim.z,a.aim.x);
    const pitch=Math.asin(limit(a.aim.y,-.988,.988));
    const curl=(a.aim.x*previous.z-a.aim.z*previous.x)/max(.011,dt);
    a.bank+=(limit(curl*.167,-.88,.88)-a.bank)*(1-exp(-dt*6.85));
    const roll=.119*sin(3.318*t+a.phase)+a.bank;
    const safe=ease((cam.position.distanceTo(a.p)-.7)/1.62)*(1-ease((dive-.36)/.46))*(over||1);
    // Retain all steering state. Only transfer the strokes which could draw a fin.
    projected.copy(a.p).project(cam);
    if(safe<.0002||projected.z<0||projected.z>1||abs(projected.x)>1.23||abs(projected.y)>1.21)continue;
    pose.position.copy(a.p);pose.rotation.set(roll,yaw,pitch);
    pose.scale.setScalar(a.size*max(.00003,safe));
    pose.updateMatrix();phases.setX(index,a.tailPhase);fish.setMatrixAt(index++,pose.matrix);
   }
  }
  phases.needsUpdate=true;fish.count=index;fish.visible=dive<.82&&index>0;
  fish.instanceMatrix.needsUpdate=true;
 };
}
