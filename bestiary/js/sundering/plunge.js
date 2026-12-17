import * as T from 'three';
// A drowned belfry passes the rider at speed. World-space landmarks keep parallax
// independent of roll, field of view and the speed of the camera pursuit.
export function createPlunge(scene,court,q){
 const {sin,cos,max,min,PI,exp,pow}=Math,TAU=PI*2;
 const clamp=x=>min(1,max(0,x)),e=x=>clamp(x)**2*(3-2*clamp(x)),s=(a,b,x)=>e((x-a)/(b-a));
 const X=4.91,Z=-1.27;
 let seed=42;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const group=new T.Group();group.name='The well of bells';scene.add(group);group.visible=false;
 const dummy=new T.Object3D(),c=new T.Color(),mat=new T.MeshStandardMaterial({roughness:.84,metalness:.12,flatShading:true});
 const rubble=new T.InstancedMesh(new T.DodecahedronGeometry(.84,0),mat,q?293:111);
 group.add(rubble);rubble.frustumCulled=false;rubble.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const boulders=[];
 for(let i=0;i<rubble.count;i++){
  const r=rand(),a=rand()*TAU,rad=2.6+rand()*2.6;
  boulders.push([a,rad,rand()*1.4,rand()*4-1,rand()*2.7+.2,rand()*5,rand(),.028+pow(r,3)*.39]);
  rubble.setColorAt(i,c.setHex([0x45514a,0x32413b,0x626956,0x273b3b,0x97825a][i%5]).multiplyScalar(.38+rand()*.58));
 }
 // Band courses and buttresses of the sunken shaft, occasional gilt mouldings
 // and tiny pairs of burning windows scrolling out of sight.
 let beams=[],lamps=[];
 const loc=(x,y,z,w,h,d,a,col,lit=false)=>{
  dummy.position.set(X+x,y,Z+z);dummy.scale.set(w,h,d);dummy.rotation.set(0,a,0);dummy.updateMatrix();
  (lit?lamps:beams).push([dummy.matrix.clone(),new T.Color(col).multiplyScalar(.58+.41*rand())]);
 };
 const ribs=q?26:19;
 for(let i=0;i<ribs;i++){
  let a=TAU*i/ribs,x=sin(a),z=cos(a);
  const r=8.8+rand()*2.3+(z>0?2:0);
  let base=-8-rand()*6;
  const add=(off,y,yh,o,w,d,h,lit=false)=>loc((r+off)*x+o*z,y,(r+off)*z-o*x,w,yh,d,a,h,lit);
  add(.8,base-23,46,0,4.83,1.54,0x0d1b21);
  add(-.26,base-20,40,0,1.32,1.1,0x364642);
  for(let j=-1;j<=1;j++)add(-.9,base-20,40,.4*j,.18,.22,0x364541);
  for(let k=0;k<5;k++){
   let y=-14.1-k*7.54;
   add(-.12,y,1.12,0,4.21,1.28,0x2e4542);
   add(-.9,y+.33,.185,0,4.29,.5,0x786245);
   add(-.22,y-.59,.56,0,1.97,1.53,0x2c4040);
   add(-.31,y+.76,.291,0,1.78,1.65,0x42423b);
   if(rand()<.7) for(let j of [1.014,1.284])add(-.29,y-2.09,.26+rand()*.74,j,.073,.087,0xbf6d33,true);
  }
 }
 for(let k=0;k<6;k++)for(let j=0;j<ribs;j++){
  let a=(j+.5)*TAU/ribs,r=7.12+(cos(a)>.45?2.41:0),y=-11.7-k*6.9;
  if((k===0||k===2)&&rand()<.24)continue;
  for(let n of [0,1]) loc(sin(a)*r,y+n*.355,cos(a)*r,2.1*r*PI/ribs,n?.143:.58,n?.54:.39,a,n?0x655437:0x29393b);
 }
 for(let [arr,m] of [[beams,mat],[lamps,new T.MeshBasicMaterial({color:0xffd9a0})]]){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),m,arr.length);
  arr.forEach(([a,c],i)=>{mesh.setMatrixAt(i,a);mesh.setColorAt(i,c)});group.add(mesh)
 }
 const grain=new T.BufferGeometry(),n=q?4400:2100;
 const pos=new Float32Array(n*3),tab=new Float32Array(n*3);
 for(let i=0;i<n;i++){
  const a=rand()*TAU,r=2.21+4.71*rand();
  pos.set([X+r*sin(a),1-rand()*57,Z+r*cos(a)],i*3);
  tab.set([rand(),rand(),rand()],i*3);
 }
 grain.setAttribute('position',new T.BufferAttribute(pos,3));grain.setAttribute('mixes',new T.BufferAttribute(tab,3));
 const u={tf:{value:0},rise:{value:0},sz:{value:1}};
 const snow=new T.Points(grain,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:u,
 vertexShader:`attribute vec3 mixes;uniform float tf,rise,sz; varying vec4 packedV;
 void main(){
  vec3 p=position;
  p.y+=tf*(.11+.87*mixes.y);
  p.x+=.18*cos(p.y+.72*tf);p.z+=.106*sin(4.*mixes.x+tf*1.8);
  vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
  float radius=.012+.10*pow(mixes.x,6.);
  float h=clamp(sz*projectionMatrix[1].y*radius/max(.3,-v.z),1.,72.);
  float stretch=mix(1.,6.,rise*(1.-mixes.x));
  float alpha=(1.-smoothstep(7.,19.,-v.z))*smoothstep(.32,1.4,-v.z)*smoothstep(.65,1.44,tf);
  gl_PointSize=h*stretch;packedV=vec4(stretch,mixes.y,mixes.x,alpha);
 }`,fragmentShader:`varying vec4 packedV;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;p.x*=packedV.x;p.y*=1.12;
  float d=dot(p,p);if(d>=1.)discard;
  float a=(.11+.43*packedV.y);
  if(packedV.z>.73){
   float rim=exp(-54.*(d-.73)*(d-.73));
   a=(.08+rim*(.36+.24*cos(3.*p.y-p.x*2.))+.51*exp(-26.*dot(p-vec2(.36,-.44),p-vec2(.36,-.44))));
  }else a*=(1.-d);
  gl_FragColor=vec4(.44,.8,.87,a*packedV.w);
  #include <colorspace_fragment>
 }`}));
 snow.frustumCulled=false;snow.renderOrder=11;group.add(snow);
 const rot=new T.Vector3();
 function pose(f){
  const {cam,aspect}=f,t=f.fall||0;
  court.position.set(X,.836,Z);court.rotation.set(0,0,0);
  group.visible=t>.49;
  if(t<=0)return;
  const y=Math.max(0,t-1.12),a=clamp(y/2.6);
  const drop=43*(.09*a+.91*a*a),v=s(.85,1.74,t),r=s(1.12,1.8,t);
  const quake=(u,amp)=>t<u?0:amp*exp(-7.8*(t-u));
  const knock=quake(.58,.91)+quake(.876,.79)+quake(1.122,2.87)+quake(1.46,1.13)+quake(2.09,.7)+quake(3.16,1.17);
  const shake=.03*s(0,.5,t)+knock+.24*v+.57*s(2.97,3.64,t);
  const yaw=r*(.149+.277*sin(4.2*y)-y*.28),lean=-.17*sin(5.2*y)*r;
  court.rotation.set(r*(.056+.073*cos(6.93*y))+.008*shake*sin(t*47),yaw,lean-.018*shake*cos(t*31)-.052*s(.62,1.1,t));
  court.position.x+=r*.47*sin(y*4.1)+.038*shake*cos(33*t);
  court.position.y+=-drop-.178*s(.84,1.12,t)+.042*shake*sin(t*51);
  court.position.z+=r*.28*cos(3.17*y);
  court.updateMatrixWorld(true);
  // Camera flinches before the first bridge cracks, then tries to catch up.
  const back=s(.05,1.28,t),pitch=s(1.43,2.15,t),down=s(2.58,3.62,t);
  const tail=v*(.24+.65*y)*exp(-.51*y);
  const spin=.32*back+.63*r*sin(y*2.03)+.24*down;
  const boom=5.576+.908*back+.23*v-1.38*down;
  const height=3.57+.706*back+1.27*pitch+1.48*down+.428*knock;
  const jitter=i=>.65*sin(t*(57+i)+i*3.2)+.35*sin(t*(93-i*1.7)+4.7*i);
  cam.position.set(X+boom*sin(spin)+.126*shake*jitter(2),.836-drop+height+tail+.147*shake*jitter(7),Z+boom*cos(spin)+.092*shake*jitter(4));
  rot.copy(court.position);rot.y+=.12*back+.36*v+.21*sin(5.17*y)*v+.082*shake*jitter(12);
  rot.x+=.109*shake*jitter(15);
  cam.lookAt(rot);
  cam.rotateZ(-.043*back+v*(.137*sin(4.44*y)-.112*cos(2.721*y))+.024*shake*jitter(6));
  const ratio=1-s(.73,1.35,aspect);
  cam.fov+=back*(7.3-11.5*ratio)+sin(y*6.)*v*2.75+knock*1.47;
  cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  f.dropped=drop;f.eclipse=min(.956,f.eclipse+.764*s(1.18,2.58,t)+.18*s(3.,3.68,t));
  u.tf.value=t;u.rise.value=v;u.sz.value=f.height*.56;
  if(!group.visible)return;
  boulders.forEach(([w,r0,tm,speed,damp,rs,vv,r],i)=>{
   let b=max(0,t-.56-tm*.81);
   dummy.rotation.set(rs*b,vv+speed*b,w+rs*.56*b);
   const rad=r0+b*(.31+damp*.26);
   dummy.position.set(X+sin(w)*rad,.316+speed*b-(4.935+damp)*b*b-.38*vv,Z+cos(w)*rad);
   dummy.scale.setScalar((b>0?1:0)*r);dummy.scale.z*=.52;dummy.scale.y*=.48+vv;
   dummy.updateMatrix();rubble.setMatrixAt(i,dummy.matrix);
  });rubble.instanceMatrix.needsUpdate=true;
 }
 return pose;
}
