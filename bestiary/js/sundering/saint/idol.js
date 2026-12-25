import {createFault} from './fault.js';
import {refineCarving} from './patina.js';
import {createVestments} from './vestments.js';
import {calcite} from './limestone.js';
import {createEffigy} from './effigy.js';
// The three monuments of Thalassopolis. All dimensions are in floor tiles.
import * as T from 'three';
const {sin,cos,PI,pow,abs,exp,sqrt,min,max}=Math,TAU=PI*2;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const C=n=>new T.Color(n),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
function node(parent,x=0,y=0,z=0){let n=new T.Group();parent.add(n);n.position.set(x,y,z);return n}
// A continuous moving frame along each carved bead, rib, finger and strand.
// Write one indexed mesh per finish, including the sweeps' baked concave shading.
export function carver(parent,mat){
 let xyz=[],rgb=[],ix=[];
 function surface(W,H,fn){
  const first=xyz.length/3;
  for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
   const [x,y,z,c,k=1]=fn(i/W,j/H,i,j);
   xyz.push(x,y,z);rgb.push(c.r*k,c.g*k,c.b*k);
   if(i&&j){const a=first+j*(W+1)+i,b=a-W-1;ix.push(b-1,b,a,a,a-1,b-1)}
  }
 }
 function tube(path,w,c,facets=6,shade=.92){
  const base=C(c),l=path.length-1;
  let p=path.map(v=>v.isVector3?v:V(...v)),n=V(1,0,0),b=V(),d=V();
  surface(facets,l,(u,v,i,j)=>{
   if(!i){
    d.subVectors(p[min(l,j+1)],p[max(0,j-1)]).normalize();
    if(abs(d.dot(n))>.994)n.set(0,1,0);
    b.crossVectors(d,n).normalize(); n.crossVectors(b,d).normalize();
   }
   let r=(typeof w==='number'?w:w[j]),a=u*TAU,pt=p[j];
   let x=r*cos(a),y=r*sin(a);
   return [pt.x+n.x*x+b.x*y,pt.y+n.y*x+b.y*y,pt.z+n.z*x+b.z*y,base,shade*(.92+.08*cos(3*a))];
  })
 }
 function ball(x,y,z,a,b,d,c,N=8){
  const col=C(c);surface(N,Math.ceil(N*.68),(u,v)=>{
   let t=TAU*u,p=(v-.5)*PI;
   return [x+a*sin(t)*cos(p),y+b*sin(p),z+d*cos(t)*cos(p),col,.89+.11*sin(p)];
  })
 }
 function bake(name,mode=false){
  let g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(ix);g.computeVertexNormals();
  let m=new T.Mesh(g,mat||new T.MeshStandardMaterial({roughness:.77,metalness:.1,vertexColors:true,side:T.DoubleSide}));m.name=name;
  m.castShadow=mode;m.receiveShadow=true;parent.add(m);xyz=[];rgb=[];ix=[];return m
 }
 return {surface,tube,ball,bake};
}
const pale=0xa4aaa0, slate=0x425252, brass=0xb59054,bronze=0x776046,silt=0x606d67;
function portrait(parent,variant,quality,R){
 const head=node(parent),M=carver(head);
 const {mesh,eyes:sockets,lids}=createEffigy(T,head,quality);
 refineCarving(mesh);
 // The mantle is one continuous cut of fabric. The inner edge follows the
 // brow, temples and jaw. The outer edge folds behind the shoulders. The
 // visible pleats originate at the brow and relax as they hang down.
 const dye=C(0x40524d),velvet=C(0x293c3b),edge=C(0x8c8062);
 const qualityN=[38,47,76,94][quality],curl=(a)=>exp(-a*a);
 const ridge=(keys,n)=>{
  const i=min(keys.length-2,Math.floor(n)),a=keys[max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[min(keys.length-1,i+2)],t=n-i;
  return b.map((x,k)=>x+.5*t*(c[k]-a[k]+t*((2*a[k]-5*x+4*c[k]-d[k])+t*(3*(x-c[k])+d[k]-a[k]))));
 };
 // Longitudinal sections of the opening and of the outer envelope. The
 // return of the rolled edge casts a narrow shadow onto the inner veil.
 const path=[
  [0,1.052,.816,0,.597,.089],
  [.376,1.025,.757,.233,.526,.064],
  [.621,.847,.667,.408,.447,.053],
  [.746,.517,.593,.575,.259,-.102],
  [.757,.176,.579,.647,.061,-.161],
  [.722,-.212,.508,.686,-.076,-.171],
  [.647,-.578,.408,.734,-.118,-.236],
  [.576,-.955,.412,.842,-.171,-.219],
  [.531,-1.281,.467,.973,-.177,-.198],
  [.464,-1.553,.535,1.147,-.111,-.179],
  [.334,-1.866,.624,1.456,-.125,-.084],
  [.196,-2.222,.71,1.83,-.037,.063],
  [.094,-2.77,.753,2.11,.043,.011]
 ];
 const skirt=(t,u)=>{
  const d=t<0?-1:1,n=abs(t)*12,[x0,y0,z0,dx,dy,z1]=ridge(path,n);
  const asym=clamp(n/3),side=clamp((n-.55)/3.3),fall=clamp((n-2.9)/7);
  const warp=.12*sin(4.7*u+6*t)+.068*sin(13*u-2.5*t)+.041*cos(27*u+8*t);
  const f=u*TAU*(3.97+.53*fall+.21*d*asym)+warp*2.26+.74*sin(4*t+3*u)+.18*asym*sin(n*2.8);
  const gather=sin(f)+.38*sin(2*f+.19)+.19*sin(2.72*f+1.49*n);
  const mass=.18+.82*side;
  const pinch=pow(.5+.5*cos(f+.74*sin(t*8)),3);
  const pleat=.11*gather*mass-.067*pinch+.025*cos(2.1*f+.91*n)+.027*sin(11*t+23*u+sin(13*u));
  const welt=.043*curl((u-.04)/.041)+.022*curl((u-.108)/.018)-.019*curl((u-.148)/.023);
  const etch=.012*sin(t*191+u*28+sin(t*58)+.84*cos(u*66))+.005*cos(t*347+u*138);
  const sag=.047*sin(t*4.72+u*3)+.019*sin(t*16.3-u*8)+.023*cos(18.18*t+1.09);
  const r=u+pleat*.27*side;
  const xx=d*(x0+dx*r)+.048*asym*sin(n*1.34+1.3*d+u)+.017*asym*sin(3.05*n+d);
  const yy=y0+r*dy+sag+(.068*gather+welt+etch)*(1-side)+.057*sin(16*t+u*4)*fall;
  const zz=z0+(z1-z0)*pow(u,1.76)+.056*sin(u*PI)+pleat+welt+etch+.68*sag+.052*asym*sin(t*4+u*5);
  const ao=(.85+.176*gather-.378*pinch)*(1-.66*curl((u-.142)/.031))*(1-.84*pow(u,4));
  return [xx,yy,zz,u<.074?edge:u<.143?velvet:dye,max(.061,ao)*(.78+.21*cos(5*t+u)+.06*sin(24*t+9*u))];
 };
 const hood=carver(head,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.827,metalness:.145}));
 hood.surface(2*qualityN,[25,41,53,65][quality],(u,v)=>skirt(2*u-1,v));
 // Return beneath the face opening and towards the back of the head,
 // with softened edges and a deep, dark undercut inside the hood.
 hood.surface(2*qualityN,7,(u,v)=>{
  const t=2*u-1,[x,y,z]=skirt(t,0),inset=.024+.046*(1-cos(v*PI));
  return [x*(1-inset),y+.042*sin(v*PI)-inset*.8,z-v*(.66+.07*cos(t*35)),velvet,.11+.49*(1-v)**4];
 });
 const stitch=carver(head,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.61,metalness:.49}));
 for(let j=0;j<2;j++){
  const line=Array.from({length:2*qualityN+1},(_,i)=>skirt(i/qualityN-1,[.0,.111][j]).slice(0,3));
  stitch.tube(line,line.map((_,i)=>.012+.003*cos(i*1.74)),j?0x83765a:0x6f5e40,5);
 }
 // The relief worked into the hem survives in patches where the gilt is sheltered.
 for(let j=-86;j<86;j++){
  if(sin(36.719*j+2.13)*cos(14.34*j)<-.31)continue;
  const a=j/86,pts=[];
  for(let i=0;i<=7;i++){
   const u=i/7;
   const [x,y,z]=skirt(a+u/86,.05+.011*cos(u*TAU));
   pts.push([x,y,z+.012]);
  }
  stitch.tube(pts,.006,0x746950,4,.65);
 }
 // The dense twists of the wimple fit under the chin and flare into the
 // mantle. Undercut sags across the breast, asymmetrically pulled tight.
 hood.surface(qualityN,[32,45,62,77][quality],(u,v)=>{
   const a=(u-.5)*4.6,c=cos(a),s=sin(a);
   const k=5.62*v+.145*sin(4*a+3*v)+.113*sin(8*v+8*a);
   const fold=sin(TAU*k)-.26*cos(TAU*k*2-.85);
   const recess=pow(.5-.5*sin(TAU*k-.48),2);
   const z=.26+.73*v+.061*fold-.038*recess;
   const x=s*(.612+.63*v+.91*v*v+.036*fold);
   const y=-.72-1.697*v-(.465+.31*v)*c*c+.084*sin(2.3*a+4*v)*v;
   const light=(.62+.174*fold-.21*recess)*(.22+.78*clamp(v*4.7));
   return [x,y,(z+.28)*c-.28+.068*sin(a*2.8+2*v),velvet,max(.025,light)];
 });
 // Neck core. The jaw casts a permanent contact shadow around the throat.
 hood.surface(qualityN,15,(u,v)=>{
  const a=u*TAU,h=cos(a),k=.446+.184*v+.043*cos(a*4+v*2);
  return [k*sin(a),-.7-v*1.68,-.358+h*(k-.103+.1*v),dye,.142+.251*v];
 });
 hood.bake('Wimple and mourning mantle',true);
 stitch.bake('Broken gold thread');
 if(variant===1){
   function twig(x,y,z,a,l,num){
    const next=[x+sin(a)*l,y+cos(a)*l,z+.045];M.tube([[x,y,z],next],[l*.147,l*.086],pale,4);
    if(num)for(let d of [-1,1])twig(...next,a+d*(.24+.53*R()),l*.78,num-1);
   }
   for(let d of [-1,1])for(let j=0;j<6;j++)twig(d*(.38+R()*.11),.08,.584,(R()-.54)*1.98,.112+R()*.086,5);
 }
 if(variant===1)M.bake('The widow below');
 const ash=calcite(mesh,sockets,lids);
 const context={T,head,mesh,sockets,lids,quality};
 const fracture=createFault({...context,quality:quality===1?0:quality});
 // The sealed portrait retains its original, uninterrupted eyelid triangles.
 mesh.geometry.setAttribute('restStone',mesh.geometry.attributes.position.clone());
 fracture(1,true);
 head.traverse(o=>{if(o.material)o.material.fog=false});
 mesh.material.userData.reliefStone={value:bedrock()};
 mesh.material.addEventListener('dispose',()=>mesh.material.userData.reliefStone.value.dispose());
 const drapery=createVestments({...context,quality:quality===1?0:quality});
 return {head,ash,drapery,mesh};
}

let stoneBytes;
function bedrock(){
 const size=512,mask=size-1,count=size*size;
 if(!stoneBytes){
  let seed=129347;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const heights=new Float32Array(count),fine=new Float32Array(count),erosion=new Float32Array(count);
  function strata(cells,gain,output){
   const g=Float32Array.from({length:cells*cells},rand),k=cells/size,w=cells-1;
   for(let y=0,i=0;y<size;y++){
    const j=y*k|0,b0=j*cells,b1=((j+1)&w)*cells,dy=y*k-j,fy=dy*dy*(3-2*dy);
    for(let x=0;x<size;x++,i++){
     const l=x*k|0,h=(l+1)&w,dx=x*k-l,fx=dx*dx*(3-2*dx);
     const a=g[b0+l],b=g[b1+l];
     output[i]+=gain*((a+(g[b0+h]-a)*fx)*(1-fy)+(b+(g[b1+h]-b)*fx)*fy);
    }
   }
  }
  for(let j=2;j<9;j++)strata(1<<j,.43*Math.pow(.59,j-2),heights);
  for(let j=4;j<=9;j++)strata(1<<j,.37*Math.pow(.65,j-4),fine);
  // A warped periodic Voronoi field gives each fault hairline a bevel
  // and breaks it up where softer sediment fills the fissures.
  const seeds=Float32Array.from({length:128},rand),clamp=n=>Math.max(0,Math.min(1,n));
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
   const u=x/64+.44*heights[i]+.34*fine[i],v=y/64+.54*heights[(i+51143)&(count-1)]+.24*fine[(i+126)&(count-1)];
   const a=u|0,b=v|0;
   let p=8,q=8;
   for(let j=b-1;j<=b+1;j++)for(let k=a-1;k<=a+1;k++){
    const m=((j&7)*8+(k&7))*2,dx=k+.13+.74*seeds[m]-u,dy=j+.13+.74*seeds[m+1]-v,d=dx*dx+dy*dy;
    if(d<p){q=p;p=d}else if(d<q)q=d;
   }
   const fault=clamp(1-(q-p)*22)*clamp(4.3*heights[i]-1.5);
   erosion[i]=fault*fault;
  }
  const data=new Uint8Array(count*4),bump=new Float32Array(count);
  for(let i=0;i<count;i++){
   bump[i]=heights[i]*.4+fine[i]*.55-.19*erosion[i];
   data[4*i]=clamp(.51+1.24*(heights[i]-.5)+.53*(fine[i]-.5))*255;
   data[4*i+1]=clamp(erosion[i]) *255;
  }
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
   const gx=bump[y*size+((x-1)&mask)]-bump[y*size+((x+1)&mask)];
   const gy=bump[((y-1)&mask)*size+x]-bump[((y+1)&mask)*size+x];
   data[4*i+2]=clamp(.5+gx*3.1)*255;
   data[4*i+3]=clamp(.5+gy*3.1)*255;
  }
  stoneBytes=data;
 }
 const map=new T.DataTexture(stoneBytes,size,size,T.RGBAFormat);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.needsUpdate=true;
 return map;
}
export function createSaint(scene,q){
 const idol=node(scene,10.62,5.99,-11.35);
 const {head,ash,drapery,mesh}=portrait(idol,0,q>0?2:1,Math.random);
 idol.name='Saint of the Drowned City';
 // Her eyes and cheeks remain stony. Only the fronds share the current.
 idol.rotation.set(.093,-.425,-.04,'YXZ');
 idol.scale.setScalar(5.38);
 const nave=carver(idol,new T.MeshStandardMaterial({vertexColors:true,roughness:.72,side:T.DoubleSide}));
 // A stone nimbus with dulled gilt returns sits behind the two hems.
 for (let i=0;i<5;i++){
  const r=1.19+i*.114;
  const arc=Array.from({length:106},(_,j)=>{
   const a=(j/105-.5)*4.29;return [r*sin(a),r*cos(a)-.18,-.34-.023*i];
  });
  nave.tube(arc,i%2?.021:.089,i%2?0x916f38:0x20302d,9);
 }
 for(let j=0;j<67;j+=(q===0?2:1)){
  const a=(j/66-.5)*4.43,k=1.38+(j%2?.049:0)+.033*sin(j*8);
  nave.tube([1.24,1.31,k,k+.057].map(r=>[r*sin(a),r*cos(a)-.18,-.536]),[.022,.043,.041,.001],j%3?0x413a2a:0x77613b);
 }
 nave.bake('Murex and gold');
 const niche=new T.Mesh(new T.SphereGeometry(1,36,26),new T.MeshBasicMaterial({color:0x020a0d}));
 niche.scale.set(1.52,2.27,.719);niche.position.set(0,-.93,-.592);idol.add(niche);
 const key=new T.PointLight(0xfff5e4,91,23,2),rim=new T.PointLight(0xa2e7eb,38,19,2);
 scene.add(key,rim);rim.position.set(14,12,-10);
 // She seems asleep when the page opens. Then the eyes part, find you, and follow the pointer a beat too late.
 let awake=0,gx=0,gy=0,turn=0;
 const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
 function watch(f){
  const eyes=ash.watch.value,{still,pointer}=f,dt=f.dt||0;
  if(still){eyes.set(.62,0,0,.75);idol.rotation.z=-.04;return}
  awake+=dt;ash.weep.value=awake;
  // Whoever has not moved for a while is simply stared at.
  const idle=(performance.now()-(pointer?.at||-1e6))>9000,k=1-exp(-dt*(idle?.55:1.5));
  gx+=((idle?0:clamp(pointer.x-.38,-1,1))-gx)*k;gy+=((idle?0:clamp(pointer.y-.35,-1,1))-gy)*k;
  turn+=((idle?0:clamp(pointer.x-.38,-1,1))-turn)*(1-exp(-dt*.35));
  const beat=awake%17.3,blink=awake>17?smooth(0,.55,beat)*(1-smooth(.8,2.3,beat)):0;
  const parted=smooth(2.2,6.4,awake)*(.62+.05*sin(awake*.31));
  // When the great shadow passes over and the lamps drown, the eyes are the last thing left.
  eyes.set(max(parted*(1-blink),1.05*f.eclipse),gx+.05*sin(awake*.9)*sin(awake*.23),gy,.72+.9*f.eclipse);
  idol.rotation.y+=.055*turn;idol.rotation.z=-.04-.045*smooth(5,40,awake)-.012*sin(awake*.13);
 }
 return f=>{
  const t=f.t;drapery(t*.67,0,0,.96);
  watch(f);
  key.position.set(3.6+1.1*sin(.234*t),11.44+.84*cos(.132*t),-2.4);
  key.intensity=(87+14*sin(.83*t)+21*cos(.486*t))*(1-.94*f.eclipse);
  rim.intensity=(44+8*sin(.493*t))*(1-.86*f.eclipse);
 };
}
