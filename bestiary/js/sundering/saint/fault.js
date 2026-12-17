// The outer lamina and its bed come from the very same triangles in the
// carved head. All coordinates are in the sculptor's local frame, +Z facing
// out. Quality changes edge length only. The faults follow identical paths.
const {min,max,abs,sin,cos,hypot,exp,sqrt}=Math;
const sat=x=>max(0,min(x,1)), step=(a,b,x)=>{const f=sat((x-a)/(b-a));return f*f*(3-2*f)};
const cache=new Map();
const plate=[[.459,-.123],[.441,-.160],[.405,-.182],[.397,-.221],[.361,-.246],[.373,-.295],[.355,-.354],[.404,-.392],[.426,-.364],[.432,-.321],[.467,-.302],[.481,-.272],[.514,-.261],[.507,-.201],[.479,-.182]];
function inside(x,y){
 let h=0;
 for(let j=0,k=plate.length-1;j<plate.length;k=j++){
  const [a,b]=plate[k],[c,d]=plate[j];
  if((b>y)!=(d>y)&&x<a+(c-a)*(y-b)/(d-b))h^=1;
 }
 return h;
}
function rand(s){
 return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296};
}
function faults(){
 const grid=new Map(),R=rand(271828),id=(i,j)=>i+128*j;
 // Subdivide the measured paths in the bed of the cheek. The two epochs
 // permit cracks to propagate out from a common junction as the lids part.
 function add(w,start,end,points){
  let length=0,run=0;
  const lens=points.slice(1).map(([x,y],i)=>{const l=hypot(x-points[i][0],y-points[i][1]);length+=l;return l});
  function edge(x,y,X,Y,s,t){
   const a=X-x,b=Y-y,l=hypot(a,b);
   if(l>.014){
    const f=.34+.32*R(),n=(R()-.5)*.39*min(.068,l)/l;
    const mx=x+a*f-b*n,my=y+b*f+a*n,mid=s+(t-s)*f;
    edge(x,y,mx,my,s,mid);edge(mx,my,X,Y,mid,t);return;
   }
   const taper=start===0?.22+.78*step(0,.15,s)*step(1,.74,s):.24+.76*step(1,.78,s);
   const mark={x,y,a,b,k:1/(a*a+b*b),width:w*taper*(.67+.54*R()+.18*sin(22*s)),start:start+(end-start)*s,span:(end-start)*(t-s)};
   const p=w*2.6+.012;
   for(let j=Math.floor((min(y,Y)-p)*16);j<=Math.floor((max(y,Y)+p)*16);j++)
    for(let i=Math.floor((min(x,X)-p)*16);i<=Math.floor((max(x,X)+p)*16);i++){
     const key=id(i,j);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(mark);
    }
  }
  lens.forEach((len,i)=>{edge(...points[i],...points[i+1],run/length,(run+len)/length);run+=len});
 }
 // Old shrinkage at the hairline, the broken temple, and a spall in
 // the jaw. Two different families of veins, with a few fine branches.
 add(.013,0,0,[[-.245,1.064],[-.156,.901],[-.193,.815],[-.116,.718],[-.131,.664],[-.067,.547],[-.085,.464],[.007,.402],[.027,.329]]);
 add(.0063,0,0,[[-.128,.663],[-.214,.559],[-.206,.526],[-.28,.489],[-.33,.412]]);
 add(.008,0,0,[[-.167,.91],[-.053,.814],[.019,.803],[.078,.742],[.141,.731]]);
 add(.0083,0,0,[[.68,.6],[.596,.572],[.537,.496],[.522,.408],[.433,.327],[.396,.213]]);
 add(.005,0,0,[[.535,.5],[.425,.537],[.4,.497],[.293,.478]]);
 add(.0116,0,0,[[-.646,.288],[-.567,.168],[-.574,.093],[-.526,.031],[-.535,-.057],[-.477,-.107],[-.461,-.164],[-.397,-.194],[-.355,-.279],[-.374,-.32],[-.315,-.399]]);
 add(.0065,0,0,[[-.463,-.161],[-.51,-.25],[-.485,-.32],[-.545,-.467]]);
 add(.0057,0,0,[[-.363,-.29],[-.295,-.263],[-.256,-.274],[-.206,-.22]]);
 add(.009,0,0,[[.195,-1.159],[.189,-1.006],[.216,-.941],[.187,-.877],[.226,-.828],[.238,-.767],[.307,-.714]]);
 add(.0054,0,0,[[.197,-1.018],[.078,-.947],[.029,-.96],[-.006,-.92]]);
 add(.0065,0,0,[[-.54,-.696],[-.458,-.624],[-.451,-.583],[-.348,-.557],[-.3,-.487]]);
 // The new rupture starts at the outer canthus. The two propagation
 // fronts meet under the loosened cheek. The lower fork opens last.
 add(.0128,.224,.435,[[.51,.057],[.541,.006],[.516,-.018],[.505,-.079],[.459,-.123]]);
 add(.0106,.43,.627,plate.slice(0,8));
 add(.0091,.432,.622,[plate[0],...plate.slice(7).reverse()]);
 add(.0136,.595,.849,[[.404,-.392],[.328,-.44],[.33,-.486],[.286,-.543],[.298,-.594],[.248,-.665],[.238,-.766]]);
 add(.0068,.466,.641,[[.396,-.22],[.349,-.209],[.304,-.119],[.226,-.114],[.19,-.083]]);
 add(.0066,.545,.712,[[.484,-.268],[.516,-.329],[.538,-.355],[.522,-.419],[.585,-.471]]);
 add(.006,.694,.872,[[.325,-.485],[.38,-.542],[.371,-.637],[.426,-.708]]);
 add(.0055,.329,.519,[[.511,-.03],[.594,-.075],[.614,-.126],[.654,-.148]]);
 // Spatial bins keep meshing local even at the finest setting.
 return (x,y,z)=>{
  if(z<.29)return null;
  const cells=grid.get(id(Math.floor(x*16),Math.floor(y*16)));
  if(!cells)return null;
  let k=1e5,r,along,dist;
  for(const s of cells){
   const f=sat(((x-s.x)*s.a+(y-s.y)*s.b)*s.k),a=x-s.x-f*s.a,b=y-s.y-f*s.b;
   const dd=a*a+b*b;
   if(dd<k*s.width*s.width){k=dd/(s.width*s.width);dist=dd;along=f;r=s}
  }
  return r?{d:sqrt(dist),w:r.width,on:r.start+along*r.span}:null;
 };
}
const field=faults();
const onPlate=(x,y,z)=>z>.4&&x>.34&&x<.528&&y<-.11&&y>-.404;
const key=(i,j)=>i<j?i*1048576+j:j*1048576+i;
// An edge is split once for both adjacent faces. Green triangles along
// a refinement boundary conform to the coarse lattice without T junctions.
function refine(g,q){
 const P=Array.from(g.attributes.position.array),C=Array.from(g.attributes.color.array);
 const target=[.0088,.0061,.00465][q],midpoint=new Map();
 let faces=g.index.array;
 function half(a,b){
  const i=a*3,j=b*3;
  if(max(P[i+2],P[j+2])<.295)return -1;
  const x=(P[i]+P[j])*.5,y=(P[i+1]+P[j+1])*.5,z=(P[i+2]+P[j+2])*.5;
  if(abs(x)>.739||z<.292)return -1;
  const l2=(P[i]-P[j])**2+(P[i+1]-P[j+1])**2;
  if(l2<target*target*.69)return -1;
  const k=key(a,b),old=midpoint.get(k);if(old!==undefined)return old;
  const l=sqrt(l2),f=field(x,y,z),r=f?.d??9;
  let wanted=onPlate(x,y,z)?target*1.52:5;
  if(f&&r<.49*l+2.13*f.w+.006)wanted=min(wanted,target*(r<f.w+.49*l?(f.w<.007?.838:1):1.59));
  if(l<wanted)return -1;
  const idx=P.length/3;midpoint.set(k,idx);
  P.push(x,y,z);for(let t=0;t<3;t++)C.push((C[i+t]+C[j+t])*.5);
  return idx;
 }
 let refined=[],fixed=[];
 for(let s=0;s<6;s++){
  refined=[];midpoint.clear();
  for(let j=0;j<faces.length;j+=3){
   const a=faces[j],b=faces[j+1],c=faces[j+2];
   const ab=half(a,b),bc=half(b,c),ca=half(c,a);
   const mask=(ab>=0?1:0)+(bc>=0?2:0)+(ca>=0?4:0);
   if(!mask){fixed.push(a,b,c);continue}
   if(mask===7)refined.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
   else if(mask===1)refined.push(a,ab,c,ab,b,c);
   else if(mask===2)refined.push(b,bc,a,bc,c,a);
   else if(mask===4)refined.push(c,ca,b,ca,a,b);
   else if(mask===3)refined.push(ab,b,bc,a,ab,c,ab,bc,c);
   else if(mask===6)refined.push(bc,c,ca,b,bc,a,bc,ca,a);
   else if(mask===5)refined.push(ca,a,ab,c,ca,b,ca,ab,b);
  }
  faces=refined;
  if(!faces.length)break;
 }
 for(let i of refined)fixed.push(i);
 return {P,C,I:fixed};
}


// A separate back, fractured rim and outer skin. Keep the parent head's
// triangulation and pigmentation all the way to the edge of the loose plate.
function extract(P,C,I){
 const pick=new Map(),edge=new Map(),rim=new Set(),list=[],front=[];
 const origin=[.438,-.231,.718];
 function vertex(n){
  let u=pick.get(n);
  if(u==null){u=list.length;pick.set(n,u);list.push(n)}
  return u;
 }
 function mark(a,b){
  const i=key(a,b);
  if(!edge.delete(i))edge.set(i,[a,b]);
 }
 for(let j=0;j<I.length;j+=3){
  const a=I[j],b=I[j+1],c=I[j+2];
  if(P[a*3+2]<.42||P[a*3]<.32||P[a*3]>.545||P[a*3+1]>-.092||P[a*3+1]<-.43)continue;
  const x=(P[a*3]+P[b*3]+P[c*3])/3,y=(P[a*3+1]+P[b*3+1]+P[c*3+1])/3;
  if(!inside(x+.0025*sin(146*x+93*y),y+.0027*cos(141*y-37*x)))continue;
  const i=vertex(a),k=vertex(b),l=vertex(c);
  front.push(i,k,l);
  mark(i,k);mark(k,l);mark(l,i);
 }
 const n=list.length,ix=front.slice(),p=[],color=[],s=[];
 for(const [a,b] of edge.values()){
  rim.add(a);rim.add(b);
  ix.push(a,a+n,b,b,a+n,b+n);
 }
 for(let j=0;j<front.length;j+=3)ix.push(n+front[j+1],n+front[j],n+front[j+2]);
 for(let side=0;side<=1;side++)for(let j=0;j<n;j++){
  const k=3*list[j],x=P[k],y=P[k+1],z=P[k+2];
  const vein=.5+.22*sin(x*119+y*176)+.28*cos(217*x+54*y);
  const line=field(x,y,z),d=line?.d??99;
  const chip=rim.has(j)?1:step(.012,.002,d);
  const depth=side?-.019-.005*vein:.0011-chip*(.0017+.003*vein);
  p.push(x,y,z+depth);
  for(let c=0;c<3;c++)color.push(C[k+c]*(side?[.58,.43,.295][c]*(.74+.52*vein):1));
  s.push(chip*(side?.53:.18),chip*.6,0);
 }
 return {p,color,s,ix,origin,list,rim};
}

function data(T,source,quality){
 const {P,C,I}=refine(source,quality);
 const size=P.length/3,chip=extract(P,C,I);
 const rest=Float32Array.from(P),open=rest.slice(),base=new Float32Array(P.length),cut=base.slice();
 const onset=new Float32Array(size).fill(-1);
 const R=rand(75126);
 const inset=new Set(chip.list.filter((v,i)=>!chip.rim.has(i)));
 for(let j=0;j<size;j++){
  const k=j*3,x=P[k],y=P[k+1],z=P[k+2];
  if(z<.292)continue;
  const f=field(x,y,z),r=R();
  if(inset.has(j)){
   // A laminated, wet shell. Thin sinuous folds change direction around
   // a central hollow, leaving a dark shadow under the broken perimeter.
   const a=x-.425-.21*(y+.245),b=y+.253;
   const d=1.25*a+.011*cos(b*26.)+.005*sin(61*b);
   const rib=sin(225*d+2.35*sin(31*b+1.1)+1.3*cos(61*x-11*b)),ridge=(.5+.5*rib)**2;
   const shadow=step(.014,.001,f?.d??9);
   const bowl=step(.071,.009,hypot(a,.53*b));
   const h=.053-.009*ridge+.009*shadow-.018*bowl+.0014*(r-.5);
   rest[k+2]-=h;open[k+2]=rest[k+2];
   for(let c=0;c<3;c++)C[k+c]=[.129,.089,.082][c]*(.15+.89*ridge+.64*bowl+.14*r);
   cut[k]=base[k]=.31+.62*shadow;
   cut[k+2]=base[k+2]=1.-shadow;
   continue;
  }
  if(!f||f.d>f.w*2.5+.008)continue;
  const {d,w,on}=f;
  const chert=.5+.16*cos(143*x+217*y)+.16*sin(427*x+159*y)+.18*(2*r-1);
  const drift=.52+.28*cos(x*48.+y*30.)+.20*sin(y*97.-x*69.);
  const old=on===0;
  const width=w*(.65+.49*chert)*(old?.51+.49*drift:.79+.36*drift);
  const v=d/max(width,.002);
  const root=step(1.015,.21,v),land=step(2.26,.34,v);
  const lip=step(.66,1.16,v)*step(2.44,1.19,v);
  const rough=max(0,.9-chert*1.2);
  const dark=sat(.96*root+.204*land+rough*lip*.13)*(old?.56+.31*drift:1.);
  const pale=lip*(.38+.54*r);
  const offset=width*(root*(-1.22-.62*r)-land*(.21+.37*rough)+lip*(.142+.28*r))*(old?.72:1.);
  const power=on===0?1:(on<.385?.24:.053);
  // Preserve the eye's wet rim and small natural pores around the roots.
  const protect=step(.476,.517,abs(x))+step(.051,.128,abs(y-.049));
  const zOff=offset*min(1,protect);
  const z0=z+zOff*power;
  rest[k+2]=z0;open[k+2]=z+zOff;
  cut[k]=dark;cut[k+1]=pale;
  base[k]=dark*power;base[k+1]=pale*power;
  if(on>0&&((dark+pale)>.0001||abs(zOff)>.000001))onset[j]=on;
 }
 const g=new T.BufferGeometry();
 const pos=new T.BufferAttribute(rest,3);
 g.setIndex(I);
 g.setAttribute('position',pos);
 g.computeVertexNormals();
 const n0=g.attributes.normal.array.slice();
 g.setAttribute('position',new T.BufferAttribute(open,3));
 g.computeVertexNormals();
 const n1=g.attributes.normal.array;
 // Include neighbours whose normal rotates at an advancing edge.
 const ids=[];
 for(let i=0;i<size;i++){
  const k=3*i;
  if(onset[i]<0&&(n0[k]!==n1[k]||n0[k+1]!==n1[k+1]||n0[k+2]!==n1[k+2]))
   onset[i]=field(P[k],P[k+1],P[k+2])?.on||(.244+.587*step(.041,-.757,P[k+1]));
  if(onset[i]>=0)ids.push(i);
 }
 const indices=g.index;g.dispose();
 return {rest,open,base,cut,indices,n0,n1,colors:Float32Array.from(C),onset,ids:new Uint32Array(ids),chip};
}

// A fast analytic approximation to drag in still water. Independent
// flakes decelerate horizontally, reaching their terminal descent speed.
function motes(T,head,quality){
 const R=rand(51985),n=[38,79,126][quality],pieces=[];
 const geo=new T.IcosahedronGeometry(1,0);
 const mat=new T.MeshStandardMaterial({roughness:.8,metalness:.03});
 const cloud=new T.InstancedMesh(geo,mat,n);
 const pivot=new T.Object3D(),hue=new T.Color();
 cloud.name='Grains of the detached cheek';cloud.frustumCulled=false;
 cloud.instanceMatrix.setUsage(T.DynamicDrawUsage);
 head.add(cloud);
 for(let i=0;i<n;i++){
  const dust=i%3!==0,t=R(),a=(i%2?1:-1)*(.046+.02*R());
  const p={x:.437+a+t*.029,y:-.15-.207*t,z:.727-.034*t-a*.47,
   age:.618+.065*R()+.027*t,xs:.048+.24*R(),ys:.174*R()-.054,zs:.09+.32*R(),
   spin:5+14*R(),mass:dust?.035+.225*R():.28+.39*R(),
   size:dust?.0013+.0028*R():.0031+.009*R()**4};
  pieces.push(p);cloud.setColorAt(i,hue.setRGB(.37,.325,.249).multiplyScalar(.42+.8*R()));
 }
 return (u,still)=>{
  cloud.visible=!still&&u>.616&&u<1.;
  if(!cloud.visible)return;
  for(let i=0;i<n;i++){
   const p=pieces[i],a=max(0,(u-p.age)*15),drift=1-exp(-a*1.9),slow=1-exp(-a*3.75);
   const size=p.size*step(0,.066,a)*step(1.,.846,u);
   pivot.position.set(p.x+p.xs*drift+.018*a*sin(p.spin+a*1.81),p.y+p.ys*drift-(a-.267*slow)*p.mass,p.z+p.zs*drift+.014*sin(a*4.71));
   pivot.rotation.set(p.spin*drift+.49*a,1.34*p.spin*slow+.38*a,p.spin*.31+a);
   pivot.scale.set(size,.58*size,1.46*size);
   pivot.updateMatrix();cloud.setMatrixAt(i,pivot.matrix);
  }
  cloud.instanceMatrix.needsUpdate=true;
 };
}

export function createFault({T,head,mesh,quality}){
 const q=min(2,quality|0);
 if(!cache.has(q))cache.set(q,data(T,mesh.geometry,q));
 const {rest,open,base,cut,n0,n1,onset,ids,indices,colors,chip}=cache.get(q);
 const g=mesh.geometry;
 const attr=(a,dynamic=false)=>new T.BufferAttribute(a,3).setUsage(dynamic?T.DynamicDrawUsage:T.StaticDrawUsage);
 g.setIndex(indices.clone());g.setAttribute('position',attr(rest.slice(),true));
 g.setAttribute('normal',attr(n0.slice(),true));g.setAttribute('color',attr(colors.slice()));
 g.setAttribute('scarData',attr(base.slice(),true));g.computeBoundingSphere();
 const sg=new T.BufferGeometry();
 sg.setAttribute('position',attr(Float32Array.from(chip.p)));
 sg.setAttribute('color',attr(Float32Array.from(chip.color)));
 sg.setAttribute('scarData',attr(Float32Array.from(chip.s)));
 sg.setIndex(chip.ix);sg.computeVertexNormals();
 const pivot=new T.Group(),shell=new T.Mesh(sg,mesh.material);
 shell.name='The first flake';pivot.name='The fault below the eye';
 pivot.add(shell);head.add(pivot);
 shell.castShadow=true;shell.receiveShadow=true;
 const [x,y,z]=chip.origin;
 shell.position.set(-x,-y,-z);
 const fall=motes(T,head,q);
 const amount=new Float32Array(onset.length);
 // Compose against the current eyelid pose rather than a snapshot of
 // the uncut head. A read of a new lid vertex has no associated offset.
 function mineral(k,p,n){
  const a=amount[k/3];
  if(!a)return;
  p[k+2]+=a*(open[k+2]-rest[k+2]);
  for(let c=k;c<k+3;c++)n[c]+=a*(n1[c]-n0[c]);
 }
 g.userData.mineral=mineral;
 let last=-1;
 return function fracture(u,still=false,repair=false){
  // Seeks, replays, skipping chapters and restoring the viewer all evaluate
  // an absolute state. No dependence on frame rate or the tournament seed.
  const age=still?(u<.635?0:1):sat(u);
  const drop=max(0,(age-.635)*15),lift=step(.509,.66,age),f=1.-exp(-drop*1.77);
  const sink=.62*(drop-(1.-exp(-drop*2.61))/2.61);
  pivot.visible=age<.989;
  pivot.position.set(x+.011*lift+.196*f+.019*drop*sin(4*drop),y+.068*f-sink,z+.018*lift+.331*f+.057*drop);
  pivot.rotation.set(-.088*lift-1.92*f-.94*drop,.124*lift+1.38*f+.36*drop,.098*lift-.563*f-.25*drop);
  pivot.scale.setScalar(1-step(.885,.989,age));
  if(repair){
   // During Restore or an ambient return, grow a thin rind in place.
   // The falling shard and suspended grit never travel backwards.
   pivot.visible=age<.955;
   pivot.position.set(x,y,z);
   pivot.rotation.set(0,0,0);pivot.scale.setScalar(1.-step(0,.955,age));
  }
  fall(age,still||repair);
  if(last===age)return;
  const {position,normal,scarData}=g.attributes;
  const lo=min(age,last)-.066,hi=max(age,last)+.015;
  last=age;
  if(hi<.205||lo>.89)return;
  // Neighbouring rows share one upload. Retain the two lid ranges for
  // this frame while skipping the much larger unbroken rear of the head.
  const parts=[position,normal,scarData];
  // Unrendered frames can accumulate behind the viewer. Coalesce to a
  // complete refresh before any pending edits can be forgotten.
  if(scarData.updateRanges.length>0){
   for(const buffer of parts){
    buffer.clearUpdateRanges();buffer.addUpdateRange(0,buffer.array.length);
   }
  }
  const pose=g.userData.pose;
  let from=-1,to=-1;
  function flush(){
   if(from>=0)for(const a of parts)a.addUpdateRange(from,to-from);
  }
  for(let j=0;j<ids.length;j++){
   const i=ids[j],o=onset[i];if(o<lo||o>hi)continue;
   const k=i*3,a=step(o-.014,o+.063,age);
   if(a===amount[i])continue;
   amount[i]=a;
   if(pose)pose(k);
   else{
    position.array[k+2]=rest[k+2]+a*(open[k+2]-rest[k+2]);
    for(let c=k;c<k+3;c++)normal.array[c]=n0[c]+a*(n1[c]-n0[c]);
   }
   for(let c=k;c<k+3;c++)scarData.array[c]=base[c]+a*(cut[c]-base[c]);
   if(from<0||k-to>339){flush();from=k}
   to=k+3;
  }
  if(from>=0){flush();for(const buffer of parts)buffer.needsUpdate=true}
 };
}
