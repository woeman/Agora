// The hinge angle and all fragments use the pose time, including on reverse seek.
import * as T from 'three';
const {cos,sin,PI}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const hash=x=>{const t=13876.318*sin(x*16.476+12.3);return t-Math.floor(t)};
export const contact={attack:.4,attack2:16/30,attack3:17/30,attack4:14/30,cast:20/30};
export function palace(form,lite=false,board=false){
 const root=new T.Group(),star=form.star,life=1.60,impact=contact.cast;
 root.name='Rank · '+form.title;
 root.scale.setScalar([0,.72,.81,.92][star]*(board?.89:1));
 const wall=new T.Group();wall.position.z=-.63;root.add(wall);
 const bands=[],doors=[],shade=[0,0x224c89,0xbdb198,0x57282a][star],gold=0xe5ab5b;
 // Batch the wrought tracery and voussoirs into a single mesh per hinge.
 const beam=(list,a,b,width,col,depth=width)=>{
  const p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p);
  list.push([p.add(q).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()),new T.Vector3(width,d.length()+width*.17,depth),col]);
 };
 function fit(list,node,name){
  const m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}),list.length);
  m.name=name;m.frustumCulled=false;
  list.forEach(([p,q,s,col],i)=>{m.setMatrixAt(i,new T.Matrix4().compose(p,q,s));m.setColorAt(i,new T.Color(col))});
  bands.push(m);node.add(m);
 }
 function arch(t,s,d=0){return [s*(.792+d)*(1-t*t),1.191+(.97+d)*sin(1.17*t)/sin(1.17),.028+d*.1]}
 const stone=[],blocks=[],letters=[];
 // Projecting ashlar piers, stepped buttresses and a recessed arch.
 const basalt=[0,0x1c2d49,0x988777,0x241f25][star];
 const block=(x,y,w,h,z,d,c)=>beam(blocks,[x,y-h/2,z],[x,y+h/2,z],w,c,d);
 const wedges=(x,y,z,angle,size)=>{
  // A cuneiform impression in the skin of each keystone.
  const dx=size*cos(angle),dy=size*sin(angle);
  beam(letters,[x,y,z],[x+dx,y+dy,z],size*.17,0xff9e31,.012);
  beam(letters,[x-dy*.125,y+dx*.125,z],[x+dy*.125,y-dx*.125,z],size*.32,0xffec97,.016);
 };
 for(const s of [-1,1]){
  for(let k=0;k<star;k++){
   const x=s*(.956+.138*k),n=11+star-2*k,dy=.138;
   for(let j=0;j<n;j++){
    const y=(j+.5)*dy;
    const width=j<2||j===n-1?.206:.146;
    block(x,y,width,dy-width*.17-.005,-.045*k,.23, (j+2*k)%5===0?new T.Color(basalt).multiplyScalar(1.58):basalt);
    if(!k){
     if(j%3===1)block(x,y-.063,.17,.001,.036,.195,0x946536);
     if(j>0 && j<n-1){
      wedges(x-s*.036,y+.026,.142,-PI/2,.06);
      wedges(x+s*.037,y+.032,.142,s===1?-2.39:-.75,.047);
      if(!lite)wedges(x+s*.033,y-.026,.142,s===1?PI:0,.032);
     }
    }
   }
   const h=dy*n;
   // Bronze ribs and a pointed crown on each buttress.
   for(const sign of [-1,1]){
    const edge=x+.065*sign,z=.129-.045*k;
    beam(blocks,[edge,.069,z],[edge,h,z],.012,0xbc8443);
    beam(blocks,[edge,h-.068,z],[x,h+.327,z],.014,gold);
    if(!lite)beam(blocks,[x+.042*sign,.12,z],[x+.042*sign,h-.082,z],.008,0x7c573d);
   }
   for(let j=0;j<4;j++)block(x,h+.046+j*.083,.151-.033*j,.068,-.045*k,.157-j*.029,j===3?gold:basalt);
   beam(blocks,[x,h+.32,-.045*k],[x,h+.47,-.045*k],.015,gold);
  }
  const n=lite?10:16;
  for(let i=0;i<n;i++){
   const p=arch(i/n,s,.061),q=arch((i+1)/n,s,.061);
   p[2]=q[2]=-.057;
   beam(blocks,p,q,.162,i%3?basalt:shade,.17);
   if(star===3)wedges((p[0]+q[0])/2,(p[1]+q[1])/2,.092,Math.atan2(q[1]-p[1],q[0]-p[0]),.048);
  }
 }
 fit(blocks,wall,'Basalt courses');fit(letters,wall,'Molten seals');
 const runes=bands.at(-1);
 runes.material.blending=T.AdditiveBlending;
 const keep=bands.at(-2);
 keep.material.depthWrite=!board;
 
 for(const s of [-1,1]){
  const node=new T.Group();node.position.x=s*.786;wall.add(node);doors.push({s,node});
  const lattice=[],n=lite?14:22;
  for(const off of [0,.054,.109]){
   const w=off===.054?.05:.019;
   beam(stone,[s*(.792+off),0,0],[s*(.792+off),1.19,0],w,off===.054?shade:gold,.067);
   for(let i=0;i<n;i++)beam(stone,arch(i/n,s,off),arch((i+1)/n,s,off),w,off===.054?(i%2?shade:0x956436):0xeebc6b,.069);
  }
  for(let i=0;i<9;i++){
   const y=.06+i*.141;
   beam(stone,[s*.751,y,.043],[s*.94,y,.043],i%4===0?.052:.012,0xe8ba75,.08);
  }
  for(let i=0;i<star;i++){
   const x=s*(.921+.061*i),top=1.44-.22*i;
   beam(stone,[x,.05,0],[x,top,0],.027,gold);
   beam(stone,[x-.042*s,top-.185,0],[x,top+.15,0],.014,gold);
   beam(stone,[x+.042*s,top-.185,0],[x,top+.15,0],.014,gold);
  }
  // Coloured glass within the lancets.
  const v=[],ind=[];
  for(let j=0;j<=n;j++){
   const [x,y]=arch(j/n,s),k=j*2;
   v.push(x-s*.787,.036,0,x-s*.787,y,0);
   if(j)ind.push(k,k-1,k-2,k-1,k,k+1);
  }
  const pane=new T.BufferGeometry();pane.setAttribute('position',new T.Float32BufferAttribute(v,3));pane.setIndex(ind);
  const m=new T.Mesh(pane,new T.MeshBasicMaterial({color:shade,transparent:true,depthWrite:false,side:T.DoubleSide}));m.material.forceSinglePass=true;
  m.name='Glazed bronze';node.add(m);bands.push(m);
  for(let i=0;i<6;i++){
   const u=(i+.38)/6,x=-s*.781*u;
   const h=arch(Math.sqrt(u),s)[1]-.021;
   beam(lattice,[x,.03,.019],[x,h,.019],.022,i%2?0xe6b769:0x99603c);
   if(i>0)for(const y of [.12,.32,1.07,1.27])beam(lattice,[x,y,.018],[x+s*.14,y,.018],.021,gold);
  }
  for(let j=0;j<2;j++){
   const cy=.695+j*.83;let prev;
   for(let i=0;i<=16;i++){
    const a=i*PI/8,r=i%2?.113:.243,p=[-s*.39+r*cos(a),cy+r*sin(a),.049];
    if(prev)beam(lattice,prev,p,.015,0xf5cd79);
    prev=p;
   }
  }
  fit(lattice,node,'Door tracery');
 }
 fit(stone,wall,'Pointed vault');
 // A soft pool of amber runs over the floor without adding lights per unit.
 const v=[],c=[],ix=[],N=48;
 for(let j=0;j<=4;j++)for(let i=0;i<N;i++){
  const a=i*2*PI/N,r=[0,.36,.63,.82,1][j]*(1+.024*sin(7*a));
  v.push(r*cos(a),0,r*sin(a));
  c.push(1,.37,.055,[.46,.53,.27,.084,0][j]);
  if(j){const k=j*N+i,b=j*N+(i+1)%N;ix.push(k,b,k-N,k-N,b,b-N)}
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(c,4));geo.setIndex(ix);
 const glow={depthWrite:false,transparent:true,toneMapped:false,blending:T.AdditiveBlending,side:T.DoubleSide};
 const pool=new T.Mesh(geo,new T.MeshBasicMaterial({...glow,vertexColors:true}));
 pool.name='Amber on stone';pool.material.forceSinglePass=true;pool.position.y=.028;root.add(pool);
 const light=board?null:new T.PointLight(0xffad49,0,3.4,1.9);
 if(light){light.position.set(.14,1.28,.71);root.add(light)}
 const ash=new T.InstancedMesh(new T.TetrahedronGeometry(1),new T.MeshBasicMaterial({...glow}),lite?40:92);
 ash.name='Cinders';ash.frustumCulled=false;root.add(ash);
 for(let j=0;j<ash.count;j++)ash.setColorAt(j,new T.Color([0xffb43a,0xff7020,0xffdf91][j%3]));
 const debris=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({flatShading:true,roughness:.94}),lite?26:54);
 debris.name='Fallen masonry';debris.frustumCulled=false;root.add(debris);
 for(let j=0;j<debris.count;j++)debris.setColorAt(j,new T.Color([0x836648,0x453933,shade,0x987757][j%4]));
 const stamp=new T.Object3D();
 function update(t){
  const u=t-impact;
  const open=ease((u+.005)/.302),rise=ease((t-.109)/.547),fade=ease((life-t)/.44);
  const pulse=ease((u+.075)/.138)*ease((.55-u)/.51);
  // Only the battlefield has a solid floor. Keep the gallery's open plinth clear.
  if(board)wall.position.y=-2.51*(1-rise);
  else wall.scale.y=.015+.985*rise;
  wall.visible=rise>0&&fade>0;
  for(const {s,node} of doors)node.rotation.y=-s*(1.27*open+.04*sin(21*u)*pulse);
  for(const mesh of bands){
   mesh.material.opacity=(mesh.isInstancedMesh?.72+.18*pulse:.21)*fade*rise;
   if(mesh.isInstancedMesh)mesh.material.color.setScalar(.69+.58*pulse+.16*rise);
  }
  keep.material.opacity=(board?.78:1)*rise*fade;
  runes.material.opacity=(.67+.33*pulse)*rise*fade;
  runes.material.color.setScalar(.64+1.55*pulse+.194*sin(19*t));
  if(light)light.intensity=(.45*rise+4.6*pulse)*fade;
  pool.material.opacity=fade*(.079*rise+(board?.57:.91)*pulse);
  pool.scale.setScalar(.73+(board?1.48:1.115)*ease((u+.067)/.43));
  ash.material.opacity=fade*(.47+.39*pulse);
  for(let i=0;i<ash.count;i++){
   const a=hash(i+311)*2*PI,b=hash(i+79);
   const p=clamp((t-.35-.414*hash(433+i))/(.67+.48*b));
   const d=.403+hash(38+i)*(.43+.62*p);
   stamp.position.set(cos(a)*d+.084*sin(7*p+i),.112+(1.14+1.27*b)*p,.84*sin(a)*d-.318+.09*sin(11*p-i));
   stamp.rotation.set(a+4*p,i+p,cos(a+8*p)*.87);
   const size=(.004+.007*b)*sin(PI*p);
   stamp.scale.set(size,size*(1.63+2*hash(i)),size);stamp.updateMatrix();ash.setMatrixAt(i,stamp.matrix);
  }
  ash.instanceMatrix.needsUpdate=true;
  for(let i=0;i<debris.count;i++){
   const a=hash(i)*2*PI,b=hash(i+52),p=clamp((u-.107*hash(103+i)) /(.38+.39*b));
   const d=.315+(.41+.795*hash(i+99))*p;
   const size=(.016+.052*b*b)*Math.pow(sin(p*PI),.48);
   stamp.position.set(cos(a)*d,.04+(.26+.69*b)*4*p*(1-p),sin(a)*d);
   stamp.rotation.set(a+8*p,b+4*p,7*p);
   stamp.scale.set(size,size*(.43+b),size*.78);stamp.updateMatrix();debris.setMatrixAt(i,stamp.matrix);
  }
  debris.instanceMatrix.needsUpdate=true;
 }
 update(0);return {root,life,impact,update};
}

// Hoof contact in Lamassu bind space. No timers or random state.
export function footfalls(rig,batch,falloff,lite){
 const hoof={idle:[.514,.117,.871,.42],walk:[.23,.216,.675,.51],attack:[.465,.287,1.0,.74],attack2:[16/33,.358,.85,1.08],attack3:[.341,.28,-.26,.75],attack4:[.475,.271,.75,.59],cast:[20/48,.327,.72,1.17],taunt:[.49,.275,.836,.74]};
 const val=i=>{const k=Math.sin((i+1)*71.16)*3951.61;return k-Math.floor(k)};
 const n=lite?13:26;
 const here=rig.position,k=rig.scale.x;
 const place=dust=>(o,i,clip,t,mat)=>{
   const cue=hoof[clip];if(!cue)return false;
   const left=t>.5;
   if(clip==='walk'&&left)t-=.5;
   const [at,duration,z,weight]=cue;
   const p=(t-at)/duration;
   if(p<0||p>1)return false;
   const side=clip==='walk'?(left?1:-1):clip==='idle'?-1:(i%2===0?-1:1);
   const v=Math.max(0,Math.min(1,(p-.124*val(i))/(.62+.224*val(i+35))));
   const a=6.28318*val(i+11),dist=weight*(.047+.615*(1-(1-v)**2)*(.43+.63*val(i+5)));
   const height=dust?.019+.173*v:.007+.155*4*v*(1-v)*(.3+.71*val(i+16));
   o.position.set(here.x+k*(side*(clip==="idle"?.296:.221)+Math.sin(a)*dist),.006+k*height,here.z+k*(z+Math.cos(a)*dist));
   const sz=k*weight*(dust?.189+.224*v:.011+.021*val(i+61))*Math.max(0,Math.sin(Math.PI*v))**.56;
   o.scale.set(sz*1.36,sz*(dust?.69:.64),sz);
   o.rotation.set(dust?0:i+.9*v,dust?0:3*v,a+(dust?.41:2)*v);
   return true;
 };
 batch('Hoof dust',new T.PlaneGeometry(1,1),n,{map:falloff(),color:0xc8a880,transparent:true,opacity:lite?.25:.31,depthWrite:false,side:T.DoubleSide},place(true));
 batch('Stone grit',new T.TetrahedronGeometry(1),n,{color:0x997553},place(false));
}

// The eclipse is part of the breastplate rig. Never brighten every copy of the champion.
export function ignite(rig){
 const surfaces=[];
 rig.traverse(mesh=>{
  if(!mesh.isSkinnedMesh || !['Lamp','Banked embers'].includes(mesh.material?.name))return;
  const base=mesh.material,local=base.clone();
  mesh.material=local;surfaces.push({mesh,base,local});
 });
 return {
  update(name,p){
   const hot=name==='cast'?ease((p-.048)/.172)*ease((.909-p)/.391):0;
   for(const {base,local} of surfaces)local.emissiveIntensity=base.emissiveIntensity*(1+hot*(2.36+.29*sin(61*p)));
  },
  dispose(){
   for(const {mesh,base,local} of surfaces){
    if(mesh.material===local)mesh.material=base;
    local.dispose();
   }
  }
 };
}
// All times in seconds. Both renderers use the same point of contact.
export function lamassuStrike(a,v,clip,play){
 const delay=contact[clip];
 play(a,clip);
 if(!v || !delay || a.acts.cast.isRunning())return delay;
 a.faceT=delay+.156;
 a.lungeDir=v.g.position.clone().sub(a.g.position).setY(0);
 const distance=a.lungeDir.length();
 a.lungeDir.normalize();
 const reach={attack:.683,attack2:.535,attack3:.618,attack4:.651}[clip]*a.size;
 a.lunge=a.lungeT=delay/.4;
 a.lungeK=Math.min(.89,Math.max(.065,distance-reach-.157*v.size));
 return delay;
}

