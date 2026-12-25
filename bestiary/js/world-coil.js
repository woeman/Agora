import * as T from 'three';
import {JOINED} from './joined-parts.js';
const {sin,cos,PI,pow}=Math, tau=2*PI;
const vec=(...a)=>new T.Vector3(...a);
const sat=x=>Math.max(0,Math.min(x,1));
const e=(a,b,t)=>{const x=sat((t-a)/(b-a));return x*x*(3-2*x)};
const gate=(a,b,c,d,t)=>e(a,b,t)*(1-e(c,d,t));
const mix=(a,b,k)=>a+(b-a)*k;
const attr=(a,n=3)=>new T.Float32BufferAttribute(a,n);

// The rank meshes already contain the articulated face. Keep complete facial
// primitives shared with the model. For mixed skin/ice meshes, filter once per
// GLB and own just the cast's partial copies. Never dispose a unit's geometry.
const selections = new WeakMap();
function facialIndices(geometry, head, jaw) {
  if (selections.has(geometry)) return selections.get(geometry);
  const {skinIndex: ids, skinWeight: weights} = geometry.attributes;
  const include = new Uint8Array(ids.count);
  for (let i = 0; i < ids.count; i++) {
    const a = ids.getX(i), b = ids.getY(i);
    include[i] = a === head || a === jaw || ((b === head || b === jaw) && weights.getY(i) > .02);
  }
  const indices = geometry.index.array;
  let kept = null;
  for (let k = 0; k < indices.length; k += 3) {
    const a = indices[k], b = indices[k + 1], c = indices[k + 2];
    if (include[a] && include[b] && include[c]) {
      if (kept) kept.push(a, b, c);
    } else if (!kept) kept = Array.from(indices.subarray(0, k));
  }
  // null means the entire primitive belongs to the head. [] means none.
  selections.set(geometry, kept);
  return kept;
}

function jaws(f,root,dispose,lite){
 const face=new T.Group(); root.add(face);
 let scute,skel,hinge,socket,muzzle=.782;
 f.body.traverse(src=>{
   if(!src.isSkinnedMesh||!src.geometry.index)return;
   if(src.name===JOINED)return; // the same pieces again, drawn as one (joined-parts.js)
   if(!src.material.emissive)return; // the board's shadow solid (detail.js) is no part of the face
   if(src.material.name.includes("custom_scutes"))scute=src.material;
   const {bones,boneInverses}=src.skeleton, h=bones.findIndex(x=>x.name==='head'),j=bones.findIndex(x=>x.name==='jaw');
   if(h<0||j<0)return;
   const kept=facialIndices(src.geometry,h,j);
   if(kept && !kept.length)return;
   if(!skel){
     const bind=i=>vec().setFromMatrixPosition(boneInverses[i].clone().invert());
     const palette=bones.map(()=>new T.Bone());
     socket=bind(h);hinge=palette[j];
     // The nape blends head and neck6 weights. Carry its second influence with the crown.
     palette.forEach((bone,i)=>bone.position.copy(bind(i)).sub(socket));
     muzzle=.111/Math.max(.104,hinge.position.length());
     face.add(...palette);skel=new T.Skeleton(palette,boneInverses.map(m=>m.clone()));
     dispose.push(skel);
   }
   const g=kept ? src.geometry.clone() : src.geometry;
   if(kept){ g.setIndex(kept);dispose.push(g) }
   const mat=src.material.clone();
   mat.emissive.add(new T.Color(.011,.029,.041));
   if(/jaws|aqua|coal|eye/.test(mat.name))mat.emissiveIntensity*=2;
   if(/ice|skin|dermis|rock|claw/.test(mat.name)){
    mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight += .97*diffuseColor.rgb + vec3(.03,.25,.29)*pow(1.-clamp(dot(normal, normalize(vViewPosition)),0.,1.),2.4);\n#include <opaque_fragment>')};
    mat.customProgramCacheKey=()=>'world_coil_rim';
   }
   const m=new T.SkinnedMesh(g,mat);m.bind(skel,new T.Matrix4());
   m.frustumCulled=false;m.castShadow=!lite;face.add(m);dispose.push(mat)
 });
 if(!skel)return null;
 face.scale.setScalar(muzzle);
 return {face,hinge,scute};
}

// Skin a straight tube to the moving curve, one bone per section. Compute
// the ridged normals once in bind space. The GPU turns them with the plates
// while the CPU updates just the spine, including on low graphics settings.
const tubes = new Map();
function tube(lite, n) {
 if(tubes.has(lite))return tubes.get(lite).clone();
 let seed=17543;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const h=lite?12:24, P=[],C=[],U=[],F=[],joints=[],weights=[];
 const add=(i,l,r,w,color,x,y)=>{
   const j=P.length/3;P.push(i*16/n+l,.3*r,.3*w);C.push(...color);U.push(x,y);
   joints.push(i,0,0,0);weights.push(1,0,0,0);return j;
 };
 const quad=(a,b,c,d)=>F.push(a,b,c,b,d,c);
 for(let i=0;i<=n;i++){
  for(let j=0;j<=h;j++){
   const a=tau*j/h;
   const k=1+.024*sin(i*2.3+j*.84)+.021*cos(i*.59+j*1.9)+.017*rand();
   const brightness=(.80+.19*cos(i*.23+j*.71)+.31*rand())*(.91+.26*Math.abs(cos(a)));
   const x=add(i,0,k*cos(a),k*sin(a),[.087*brightness,.151*brightness,.194*brightness],j/h,i/19);
   if(j<h&&i<n)quad(x,x+1,x+h+1,x+h+2)
  }
 }
 // Jagged keeled scutes with staggered, fractured ice spurs.
 const ridges=lite?1:3;
 for(let l=-ridges;l<=ridges;l++)for(let i=3+Math.abs(l)%2;i<n-1;i+=(Math.abs(l)>1?2:1)){
   const a=l*.47+rand()*.12+.07*sin(i*.21);
   const long=.16+.08*rand(),wide=.20+.10*rand();
   let prominence=(l===0?.57:Math.abs(l)===1?.32:.115)*(.37+rand()*.91)*(.8+.27*sin(i*.41));
   if((i%9===1||i%13===0)&&Math.abs(l)<2)prominence*=1.48;
   const s=P.length/3,light=.56+.44*rand();
   const ice=prominence>.32;
   for(let [u,v,z] of [[-.70,.0,-.08],[-.36,-.95,-.02],[.61,-.8,.028],[.98,0,.025],[.64,.81,.025],[-.37,1,-.052],[.42,.1,.11],[.85+prominence,0,prominence+.08]]){
     const b=a+v*wide,R=1+z;
     const snow=z>.18?Math.min(1,z*(ice?1.32:.5)):0;
     const m=light*(z>.05?1.15:rand()*.5+.29);
     add(i,u*long,R*cos(b),R*sin(b),[m*.125+snow*.66,m*.216+snow*.81,m*.27+snow*.92],.42+.23*v,(i+u*2)/21);
   }
   for(let [x,y,z] of [[0,1,6],[1,2,6],[6,2,7],[2,3,7],[3,4,7],[4,6,7],[4,5,6],[5,0,6]])F.push(s+x,s+y,s+z)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',attr(P));geo.setAttribute('color',attr(C));geo.setAttribute('uv',attr(U,2));geo.setIndex(F);
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
 geo.setAttribute('skinWeight',attr(weights,4));
 geo.computeVertexNormals();
 tubes.set(lite,geo);
 return geo.clone();
}
function wyrm(scute,root,rand,dispose,lite,rank){
 const n=lite?76:144, geo=tube(lite,n);
 const bones=Array.from({length:n+1},()=>new T.Bone());
 for(const bone of bones)bone.matrixAutoUpdate=false;
 const skin=new T.Skeleton(bones,bones.map((_,i)=>new T.Matrix4().makeTranslation(-i*16/n,0,0)));
 const mat=new T.MeshStandardMaterial({color:0xd8e3e9,metalness:.09,roughness:.44,vertexColors:true,side:T.DoubleSide,emissive:0x03151c});
 for(const key of ['map','normalMap'])if(scute?.[key]){
   const tex=scute[key].clone();tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;mat[key]=tex;dispose.push(tex)
 }
 if(mat.normalMap)mat.normalScale.set(.66,.66);
 const body=new T.SkinnedMesh(geo,mat);
 body.add(...bones);body.bind(skin,new T.Matrix4());root.add(body);
 body.castShadow=!lite;body.frustumCulled=false;dispose.push(skin);
 const glints=new T.BufferGeometry(),V=[],I=[],cracks=[];
 for(const sign of [-1,1])for(let j=0;j<(lite?3:7)*rank;j++){
  const s=Math.floor(rand()*(n-13))+3,off=rand()*.75+.59;
  const size=7+Math.floor(7*rand());
  for(let k=0;k<size;k++){
   const i=s+Math.floor(k*.77),a=sign*(off+.27*sin(k*.65)+rand()*.15),v=V.length/3;
   V.push(0,0,0,0,0,0);cracks.push([v,i,a,.034*sin(PI*k/(size-1))+.008]);
   if(k)I.push(v-2,v-1,v,v-1,v+1,v)
  }
 }
 glints.setIndex(I);glints.setAttribute('position',attr(V));
 const lineMat=new T.MeshBasicMaterial({color:0x72ffff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
 lineMat.forceSinglePass=true;
 glints.attributes.position.setUsage(T.DynamicDrawUsage);
 const line=new T.Mesh(glints,lineMat);line.frustumCulled=false;root.add(line);
 dispose.push(geo,mat,glints,lineMat);
 const v=vec(),up=vec(0,1,0),path=bones.map(()=>({p:vec(),D:vec(),N:vec(),B:vec()}));
 function emit(out,j,{p,D,N,B},l,r,w){
   v.copy(p).addScaledVector(D,l).addScaledVector(N,r).addScaledVector(B,w);
   out.setXYZ(j,v.x,v.y,v.z)
 }
 return (sample,flash)=>{
   for(let i=0;i<=n;i++)sample(i/n,path[i]);
   for(let i=0;i<=n;i++){
    const a=path[i],{D,B,N}=a;
    D.subVectors(path[Math.min(i+1,n)].p,path[Math.max(0,i-1)].p).normalize();
    B.crossVectors(D,up).normalize();
    N.crossVectors(B,D).multiplyScalar(a.radius/.3);B.multiplyScalar(a.radius/.3);
    bones[i].matrix.makeBasis(D,N,B).setPosition(a.p);
    bones[i].matrixWorldNeedsUpdate=true;
   }
   const out=glints.attributes.position;
   for(const [v,i,a,k] of cracks)for(let q=0;q<2;q++){
      const b=a+k*(q?1:-1);
      emit(out,v+q,path[i],q*.007,.3345*cos(b),.3345*sin(b))
   }
   out.needsUpdate=true;lineMat.opacity=(.64+.34*flash)*rank/3;
   mat.emissive.setRGB(.002,.014+flash*.099,.025+flash*.136);
   return path[0]
 };
}

// A crest with a torn lip, inner undertow and foaming fronts. Board coordinates
// go through the same camera as the rig, including the moving camera in a replay.
function surge(root,rand,dispose,baseX,baseZ,span,room,lite){
 const uniforms={
   t:{value:0},squeeze:{value:0},pulse:{value:0},
   reach:{value:new T.Vector2(baseX,baseZ)},span:{value:span}
 };
 // Only shade the patch joining the caster to the struck row. Clip it to
 // the board, including when the cast comes from the far side or a corner.
 const left=Math.max(-room.left,Math.min(-span-2.6,baseX-1.2));
 const right=Math.min(room.right,Math.max(span+2.6,baseX+1.2));
 const back=Math.max(-room.back,Math.min(-2.6,baseZ-1.2));
 const front=Math.min(room.front,Math.max(2.6,baseZ+1.2));
 const density=lite?6:14;
 const G=new T.PlaneGeometry(right-left,front-back,Math.ceil((right-left)*density),Math.ceil((front-back)*density));
 G.rotateX(-PI/2);G.translate((left+right)/2,0,(back+front)/2);
 const common=`
 uniform float t,squeeze,pulse,span;
 uniform vec2 reach;
 float soft(float a,float b,float x){return smoothstep(a,b,x);}
 float gate(float a,float b,float c,float d,float x){return soft(a,b,x)*(1.-soft(c,d,x));}
 float hash(vec2 v) {
   vec3 p=fract(vec3(v.xyx)*vec3(.1031,.103,.0973));
   p+=dot(p,p.yzx+33.33);
   return fract((p.x+p.y)*p.z);
 }
 float noise(vec2 p) {
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
 }
 float bell(float x){return exp(-x*x);}
 vec4 swell(vec2 p){
   float tide=gate(.202,.329,.753,.927,t);
   vec2 w=mix(reach,vec2(0.),soft(.135,.288,t));
   float advance=soft(.12,.33,t);
   float run=length((p-w)*vec2(1./(.58+advance*.46),1.21));
   float bow=bell((run-.59)*3.)*gate(.105,.19,.248,.341,t);
   vec2 edge=vec2(max(abs(p.x)-span,0.),p.y);
   float d=length(edge);
   float contour=noise(p*4.4+t*4.);
   float width=1.26-.605*squeeze+.095*sin(p.x*3.+t*25.)+(.5-contour)*.24;
   float lip=bell((d-width)*4.6)*tide;
   float floorTide=soft(.215,.355,t)*(1.-soft(.699,.896,t))*(1.-soft(.6,1.75,d));
   float ripple=(d-(t-.588)*10.2+(.5-contour)*.14);
   float surge=gate(.58,.608,.733,.853,t)*bell(6.*ripple);
   return vec4(bow,lip,floorTide,surge);
 }`;
 const mat=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,
  vertexShader:common+`
   varying vec2 P; varying float crest;
   void main(){
     P=position.xz;
     vec4 f=swell(P);
     float chop=noise(P*10.4-vec2(0.,t*11.))+.44*noise(P*24.+t*17.);
     crest=dot(f,vec4(.45,.27,.04,.18))*chop;
     vec3 pt=position;pt.y=.018+crest;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
   }`,
  fragmentShader:common+`
  varying vec2 P; varying float crest;
  void main(){
    vec4 f=swell(P);
    vec2 flow=vec2(P.x+sin(P.y*7.-t*31.)*.035,P.y+.018*cos(P.x*9.+t*48.));
    float chop=noise(flow*20.+vec2(t*9.,t*21.))*.66+noise(flow*43.-t*19.)*.34;
    float fine=noise(flow*83.+t*33.);
    float field=dot(f,vec4(.96,.93,.78,1.));
    float light=dot(f,vec4(.63,.46,.19,.86));
    float foam=smoothstep(.78,1.22,crest*2.14+chop*.9+fine*.26);
    foam*=soft(.025,.59,field);
    float fleck=pow(max(0.,sin(12.*flow.y+chop*6.5+t*37.)),9.)*pow(fine,3.);
    float a=clamp(field*(.99+foam*.8+(chop-.46)*1.2)+pulse*f.z*.25,0.,1.);
    if(a<.012)discard;
    vec3 deep=mix(vec3(.005,.037,.079),vec3(.002,.24,.30),pow(chop,1.64));
    vec3 c=deep+vec3(.05,.42,.50)*(light*chop+fleck+f.z*pulse*1.33);
    c=mix(c,vec3(.65,.91,1.),foam*.88);
    c+=vec3(.23,.50,.61)*pow(foam,2.)*(1.+pulse);
    gl_FragColor=vec4(c,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
 });
 const water=new T.Mesh(G,mat);root.add(water);water.renderOrder=3;water.frustumCulled=false;
 // Curved sheets of blown spindrift, in three distinct bursts.
 const count=lite?285:910;const shots=[],positions=[],colors=[],index=[];
 for(let i=0;i<count;i++){
  const band=i<count*.125?0:i<count*.62?1:2;
  const k=rand(),a=tau*rand(),x=cos(a),z=sin(a),speed=.18+rand()*.57;
  const start=band===0?.155+rand()*.102:band===1?.222+.35*rand():.578+.098*rand();
  const dur=.073+.115*rand(),height=.11+pow(rand(),3)*(.55+band*.46);
  const dist=band===0?.58:band===1?1.28:.61;
  const x0=band===0?baseX*(1-e(.132,.288,start))+x*dist:Math.tanh(4.5*x)*span+dist*x;
  const z0=band===0?baseZ*(1-e(.132,.288,start))+z*dist:dist*z;
  shots.push({x,z,x0,z0,speed,start,dur,height,size:.005+.019*rand()});
  const brightness=.18+.7*rand();
  for(let k=0;k<4;k++){
    positions.push(0,0,0);colors.push(brightness*.59,brightness*.934,brightness,k===0?.23:1);
  }
  let j=i*4;index.push(j,j+1,j+2,j+1,j+3,j+2)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',attr(positions));g.setAttribute('color',attr(colors,4));g.setIndex(index);
 const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
 m.forceSinglePass=true;
 g.attributes.position.setUsage(T.DynamicDrawUsage);
 const drops=new T.Mesh(g,m);root.add(drops);drops.renderOrder=5;drops.frustumCulled=false;dispose.push(g,m,G,mat);
 return (t,k,pulse)=>{
  uniforms.t.value=t;uniforms.squeeze.value=k;uniforms.pulse.value=pulse;
  const P=g.attributes.position;let j=0;
  for(const q of shots){
    const h=(t-q.start)/q.dur;
    if(h<=0||h>=1)continue;
    const x=q.x0+q.x*q.speed*h,z=q.z0+q.z*q.speed*h,y=.062+4*h*(1-h)*q.height;
    if(x < -room.left || x > room.right || z < -room.back || z > room.front)continue;
    const w=q.size*Math.sin(PI*h);
    const v=Math.min(.073,.022/Math.max(.25,q.height));
    const dx=q.x*q.speed*v,dy=(4.-8.*h)*v*q.height,dz=q.z*q.speed*v;
    P.setXYZ(j++,x-dx,y-dy,z-dz);
    P.setXYZ(j++,x+w,y,z);P.setXYZ(j++,x-w,y,z);
    P.setXYZ(j++,x+dx*.4,y+dy*.4+w,z+dz*.4)
  }
  g.setDrawRange(0,j/4*6);P.needsUpdate=true;m.opacity=.82+.12*pulse;
 };
}

// Snapshot only the affected figures at cast time. Use the outside targets,
// not the average of the row, so an uneven formation cannot escape the loop.
// The half-tile centre aisle makes the 7 × 8 arena 8.5 units deep.
export function worldCoil(b,f,enemies){
 const origin=f?.g?.position;
 if(!origin || !f.body || b.still)return null;
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(const enemy of enemies || []){
   const p=enemy?.g?.position;
   if(!p || enemy===f || !Number.isFinite(p.x) || !Number.isFinite(p.z))continue;
   minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
   minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);
 }
 if(!Number.isFinite(minX))return null;
 const x0=(minX+maxX)*.5,z0=(minZ+maxZ)*.5;
 const half=(maxX-minX)*.5,depth=(maxZ-minZ)*.5;
 const sign=Math.sign(origin.z-z0) || (f.side==='B'?-1:1);
 const room={left:3.5+sign*x0, right:3.5-sign*x0, back:4.25+sign*z0, front:4.25-sign*z0};
 const root=new T.Group(),dragon=new T.Group(),owned=[];
 root.name='Jörmungandr • World Coil';
 root.position.set(x0,0,z0);root.rotation.y=sign<0?PI:0;root.visible=false;
 root.add(dragon);
 const lite=!!b.lite,rank=f.star||1;
 const headParts=jaws(f,dragon,owned,lite);
 if(!headParts)return null;
 const {face,hinge,scute}=headParts, bindSize=face.scale.x;
 let seed=17543;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const body=wyrm(scute,dragon,rand,owned,lite,rank);
 const water=surge(root,rand,owned,sign*(origin.x-x0),sign*(origin.z-z0),Math.max(0,half-.09),room,lite);
 const points=Array.from({length:16},()=>vec());
 const frame=new T.CatmullRomCurve3(points,false,'catmullrom',.5);
 const scale=(.82+.06*rank)*(.86+.14*sat(half));
 b.S.add(root);
 function update(t){
   root.visible=t>.103&&t<.935;if(!root.visible)return;
   const close=gate(.548,.624,.696,.831,t),pulse=gate(.598,.623,.642,.752,t);
   water(t,close,pulse);
   dragon.visible=t>.213&&t<.839;if(!dragon.visible)return;
   const pull=e(.697,.838,t),up=e(.435,.531,t);
   const headHeight=1.94+.123*sin((t-.47)*18)-close*.401+.172*e(.606,.641,t);
   const dx=.11*sin(t*31)-.12*close;
   const width=half+1.045-.56*close;
   const left=Math.min(width,room.left-.055),right=Math.min(width,room.right-.055);
   const z=depth+1.271-.645*close;
   const front=Math.min(z,room.front-.05);
   const back=Math.min(z,room.back-.05);
   const feed=1-e(.206,.505,t);
   const p0=.927*feed;
   // Compress each bend independently at the rails. The jaw still lifts
   // above the target when the occupied row is one tile wide or against a wall.
   const crownX=Math.max(.69-room.left, Math.min(room.right-.69,.11+dx));
   points[0].set(crownX,headHeight*scale,-Math.min(room.back-.11,.705+depth-.016*close+.818*pull));
   points[1].set(-.19*left+dx,(1.80-.269*close)*scale,-Math.min(room.back-.09,1.1+depth-.16*close+.46*pull));
   points[2].set(-.47*left,(1.25-.268*close)*scale,-Math.min(room.back-.08,back+.28));
   points[3].set(-left*.819,.736,-back*.833);
   points[4].set(-left,.45,-.075);
   points[5].set(-left*.837,.31,front*.861);
   points[6].set(-left*.404,.22,Math.min(front*1.114,room.front-.04));
   points[7].set(.056,.28,front);
   points[8].set(right*.44,.245,Math.min(front*1.08,room.front-.04));
   points[9].set(right*.84,.391,front*.88);
   points[10].set(right,.601,.048);
   points[11].set(right*.839,.418,-back*.794);
   points[12].set(right*.53,.301,-Math.min(room.back-.04,1.08*back));
   points[13].set(.115*right,.184,-back);
   points[14].set(-.235*left,.028,-back);
   points[15].set(-.5*left,-.58,-back*.79);
   const head=body((u,station)=>{
     const q=u+p0;
     const p=station.p;
     frame.getPoint(Math.min(q,1),p);
     const floor=e(.86,.983,q);
     const wave=.4*sin(45*u-t*34)+.6*cos(u*18-t*23);
     p.y+=wave*.076-.77*floor;
     p.x+=.034*sin(32*u+t*43);
     p.z+=wave*.047;
     if(q>1)p.x-=(q-1)*left*.42;
     // Tail slips into the tiles behind the head. Delayed release follows
     // the neck to let the last spines break through the surface in order.
     const sub=e(.707+.034*u,.805+.025*u,t);
     p.y-=sub*(Math.max(0,p.y)+1.57)+2.05*(1-e(.217,.263,t));
     station.radius=scale*(.303+.015*wave+.036*cos(19*u))*(1.06-.28*u)*(1-.5*floor)*(.96+.12*close);
     if(u<.05)station.radius*=1+.152*(1-u/.05);
   },pulse);
   face.position.copy(head.p);
   const turn=Math.atan2(-head.D.x,-head.D.z),yaw=mix(turn,.044+.15*sin(t*18)-.17*close,up);
   face.rotation.set(-.178-.205*up+.606*close+.66*pull,yaw,.112*sin(t*28)+.198*close,'YXZ');
   face.scale.setScalar(bindSize*scale*(.828+.213*up));
   hinge.rotation.x=.39+.485*gate(.409,.504,.576,.619,t)-.333*gate(.578,.62,.654,.704,t)+.081*sin(53*t);
 }
 function dispose(){root.removeFromParent();for(const o of owned)o.dispose();owned.length=0}
 return {update,dispose};
}
