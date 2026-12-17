// The tide court. Retain the slate strata and bevels used in XIX. A new
// dial is cut directly in each slab, with one coordinate frame for all 56.
import * as T from 'three';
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
// The split perimeter of each block chips independently in the vertex shader.
// Top surfaces remain level, with the original 7 by 8 contact coordinates.
function tile(sides=6,rx=.495,rz=.495){
 const pts=[],faces=[],n=sides*4;
 for(const [offset,y,chamfer] of [[0,-.119,.013],[0,-.019,.016],[.011,-.006,.022],[.021,0,.025]]){
  for(let side=0;side<4;side++)for(let i=0;i<sides;i++){
   const k=(2*i/(sides-1)-1)*(side%2?rz:rx);
   const a=k-(i===0?-1:i===sides-1?1:0)*(offset+chamfer);
   const x=rx-offset,z=rz-offset;
   if(side===0)pts.push(-a,y,-z);
   if(side===1)pts.push(-x,y,a);
   if(side===2)pts.push(a,y,z);
   if(side===3)pts.push(x,y,-a);
  }
 }
 for(let j=0;j<3;j++)for(let i=0;i<n;i++){
  const a=j*n+i,b=j*n+(i+1)%n;
  faces.push(a,b,a+n,b,b+n,a+n);
 }
 pts.push(0,0,0);
 for(let i=0;i<n;i++)faces.push(n*4,n*3+i,n*3+(i+1)%n);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(faces);
 const h=g.toNonIndexed();h.computeVertexNormals();g.dispose();return h;
}
const vert=`
 varying vec3 worldPosition,lp,nn,centre;
 void main(){
  centre=instanceMatrix[3].xyz;
  nn=normal;
  vec3 v=position;
  vec2 a=sign(v.xz)*floor(abs(v.xz)*7.+.53)+centre.xz*12.;
  float c=fract(sin(dot(a,vec2(27.183,33.54)))*1137.76);
  float chip=pow(c,5.)*(.014+.009*step(-.006,v.y));
  #ifdef HADAL
   // Large impact scars peel the corner from several independent courses.
   float scar=fract(sin(dot(sign(v.xz)+centre.xz*11.,vec2(16.158,13.312)))*1234.81);
   float outer=smoothstep(.18,.47,min(abs(v.x),abs(v.z)));
   float breakage=outer*pow(scar,6.)+.58*pow(c,9.);
   float bevel=smoothstep(-.086,-.001,v.y);
   chip+=breakage*.055*(.36+.64*bevel);
   v.y-=bevel*(breakage*.041+pow(c,5.)*.009);
  #endif
  if(abs(v.x)>.44 && abs(centre.z)>.1)v.x-=sign(v.x)*chip;
  if(abs(v.z)>.44)v.z-=sign(v.z)*chip;
  lp=v;
  lp.z*=length(instanceMatrix[2].xyz);
  vec4 p=modelMatrix*instanceMatrix*vec4(v,1.);
  worldPosition=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
 }`;
const lightFall=`
uniform vec4 fires;
uniform float hours,sun;
float lampAt(vec2 v){
 vec2 lr=mix(fires.xy,fires.zw,step(0.,v.y));
 return mix(lr.x,lr.y,step(0.,v.x));
}
float wick(vec2 v, float rad){
 vec2 d=abs(v)-vec2(3.103,3.477);
 return lampAt(v)/(1.+rad*dot(d,d));
}
`;
const frag=`
 varying vec3 worldPosition,lp,nn,centre;
 uniform sampler2D strata;
 ${lightFall}
 float hash21(vec2 a){vec3 p=fract(a.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float line(float d,float w){
  float aa=max(.0001,.55*fwidth(d));
  return (1.-smoothstep(max(0.,w-aa),w+aa,abs(d)))*min(1.,1.57*w/aa);
 }
 void main(){
  vec2 q=(lp.xz+centre.xz)*vec2(.814285714,.765);
  vec2 cell=centre.xz,l=abs(lp.xz);
  float h=hash21(cell);
  float gap=.495-max(l.x,l.y);
  vec2 uv=q+vec2(.41,-.52);
  vec4 macro=texture2D(strata,uv*.162);
  vec4 grain=texture2D(strata,mat2(.369,-.113,.115,.337)*uv+h*vec2(.13,.38));
  vec4 fine=texture2D(strata,uv*1.26+vec2(h,.46));
  vec4 debris=texture2D(strata,q*2.47+vec2(h,.47),-.48);
  vec2 bed=vec2(q.x+.31*q.y,q.y-.21*q.x);
  bed=mix(bed,bed.yx,step(.52,h));
  vec4 shale=texture2D(strata,bed*vec2(.21,.98)+vec2(.11,1.32)*h+.038*grain.rr);
  float speck=dot(debris.ba-.5,vec2(.44,.78));
  float patina=macro.r*.37+grain.r*.31+fine.r*.21+shale.r*.11+.052*speck;
  float fault=clamp(macro.g*1.07+grain.g*.71+.49*shale.g,0.,1.);
  float vein=line(macro.r+.21*grain.r+.06*q.y-.497,.012);
  float bedding=.66*shale.r+.26*grain.r+.08*debris.r;
  float calcite=line(bedding-.286-fine.r*.23,.012)*smoothstep(.51,.79,grain.r+.23*macro.r);
  float pits=smoothstep(.653,.91,shale.r+.18*debris.r);
  float outer=max(abs(q.x)-2.85,abs(q.y)-3.225);
  float shelf=smoothstep(-.59,.06,outer+.21*(fine.r-.5));
  float sand=smoothstep(.36,.76,.25*grain.r+.44*shelf+.28*debris.r+.35*shale.r-.118+.12*speck);
  vec3 albedo=mix(vec3(.013,.024,.025),vec3(.141,.191,.17),clamp(.45+1.84*(patina-.46)+.289*(h-.5),.06,1.));
  albedo*=.66+.58*debris.r+.22*vein-.39*pits+.31*speck-.65*fault;
  albedo+=vec3(.047,.062,.049)*(calcite+.73*max(0.,pow(abs(2.*shale.r-1.),3.)));
  albedo=mix(albedo,vec3(.15,.138,.093)*(.44+.93*debris.r+.36*speck),sand*.75);
  vec2 worn=q+.004*(fine.ba-.5)+.011*(grain.ba-.5);
  float r=length(worn),a=atan(worn.y+.000001,worn.x+.00001);
  float theta=a*1.27323954;
  float ray=abs(fract(theta+.5)-.5)*.785398;
  float shortRay=step(.25,abs(fract(theta*.5+.5)-.5));
  float edge=(.113*max(0.,1.-r/(.94-shortRay*.295)));
  float crossRay=r*sin(ray);
  float star=1.-smoothstep(edge-.003,edge+.003,crossRay);
  star*=1.-smoothstep(.606,.68,shortRay*r);
  star*=1.-smoothstep(.86,.97,r);
  float facet=.57+.43*step(.0,sin(a*8.));
  float dial=line(r-2.27,.008)+.56*line(r-2.319,.004)+.96*line(r-1.486,.006);
  float spoke=line(crossRay,.007)*(1.-smoothstep(2.25,2.285,r))*.76;
  float seg=fract(a*15.278874+.5);
  float indexes=line((seg-.5)*.145,.006)*step(abs(r-2.25),.019+.034*pow(.5+.5*cos(a*24.),8.));
  float node=length(vec2(r-2.27,fract(a*1.1140846+.5)*1.91-.955));
  float moon=length(vec2(r-2.293,fract(a*1.1140846+.5)*1.91-.966));
  dial+=line(node-.079,.007)+step(node,.06)*step(.052,moon)+.84*line(r-.443,.006);
  float specks=line(length(fract(worn*1.69-.25)-vec2(.43,.59)),.018);
  float dialCuts=clamp(dial+spoke+indexes+.47*specks,0.,1.);
  float seams=line(gap-.004,.009)+line(outer+.031,.011)+.67*line(outer+.061,.004);
  float intact=clamp(.72+.58*(grain.r-.43)+.18*speck-.51*fault-.76*sand,.17,1.);
  vec3 gold=vec3(.629,.412,.178)*(.68+.37*debris.r+.21*speck);
  vec3 pigment=mix(albedo,gold,clamp((seams*.80+dialCuts*.85)*intact,0.,1.));
  pigment=mix(pigment,gold*facet*.79,star*(.23+.64*intact));
  vec3 view=normalize(cameraPosition-worldPosition);
  vec2 dw=(macro.ba-.5)*.22+(grain.ba-.5)*.166+(debris.ba-.5)*.15;
  vec3 n=normalize(nn+vec3(dw.x,.0,dw.y));
  vec3 mirrored=reflect(-view,n);
  float sky=max(0.,dot(mirrored,normalize(vec3(-.24,.59,-.71))));
  float gleam=pow(sky,42.)*max(0.,.76+.22*speck+1.22*(fine.r-.56));
  float caustic=.65+.23*cos(1.33*q.x-.54*q.y+.42*hours+.7*shale.r)+.28*macro.r;
  float scuff=(1.-.57*fault)*(1.-.67*sand);
  float lam=wick(q,2.11);
  float rim=1.-smoothstep(.0,.047,gap);
  vec3 rgb=pigment*(.31+sun*(.51+.47*caustic))*(.98-.26*shelf);
  rgb+=sun*scuff*vec3(.54,.78,.69)*(.12*gleam+.052*max(0.,n.y-.7));
  rgb+=vec3(1.,.381,.064)*lam*(.33+1.93*pigment.r+.35*speck);
  // Broken, foreshortened reflections catch in the water-worn facets.
  vec3 toLamp=vec3(sign(q.x)*3.103-q.x,.702,sign(q.y)*3.477-q.y);
  float glint=pow(max(0.,dot(mirrored,normalize(toLamp))),28.);
  rgb+=vec3(1.,.52,.18)*lam*(.031+.82*glint)*scuff;
  rgb*=1.-.25*shelf-.22*rim;
  rgb*=.32+.68*max(0.,nn.y)-.11*rim;
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
 }
`;

const {PI,sin,cos,min,max}=Math,tau=PI*2,signs=[-1,1];
const ink=new T.Color();
// Single indexed mesh for all opaque masonry, metalwork and coral.
// The emissive attribute indexes one of four independently burning lamps.
// Every stone stays in one draw call. The spans move in the reference frame
// of the city. Only the last fragments of the rim ride the plunge before
// peeling off. Bind-space vertices make seeking and reversing deterministic.
function releaseMasonry(root,g,parts){
 const position=g.attributes.position,normal=g.attributes.normal;
 const rest=position.array.slice(),norm=normal.array.slice();
 const p=position.array,n=normal.array;
 position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
 const deck=new T.Matrix4().makeScale(.68,.68,.68).setPosition(4.91,.836,-1.27);
 const offset=new T.Matrix4(),matrix=new T.Matrix4(),axis=new T.Vector3(),center=new T.Vector3(),pivot=new T.Vector3();
 const size=new T.Vector3(),rot=new T.Quaternion(),yaw=new T.Quaternion(),up=new T.Vector3(0,1,0);
 const ease=t=>{const x=min(1,max(0,t));return x*x*(3.-2.*x)};
 let broken=false;
 return function release(seconds){
  if(seconds<.56){
   if(broken){
    p.set(rest);n.set(norm);position.needsUpdate=normal.needsUpdate=true;broken=false;
   }
   if(seconds<=0){root.updateMatrix();deck.copy(root.matrix)}
   return;
  }
  broken=true;
  root.updateMatrix();
  offset.copy(root.matrix).invert().multiply(deck);
  for(const b of parts){
   const dt=max(0,seconds-b.start);
   const dx=sin(b.angle),dz=cos(b.angle);
   const wobble=b.loose?0:.018*sin(dt*42)*Math.exp(-dt*5.6);
   // Water resistance brings small spalls to terminal velocity. Massive
   // spans accelerate for longer as their hinges snap one after another.
   const time=dt<.92?dt*dt:1.84*dt-.8464;
   const twist=b.hinge ? ease(dt/b.hinge) : dt*(1.-.18*min(1,dt));
   const slide=b.speed*dt+b.kick*time;
   const lift=b.lift*dt-b.gravity*time;
   pivot.set(...b.pivot);
   center.set(pivot.x+dx*slide-dz*b.side*dt,pivot.y+lift,pivot.z+dz*slide+dx*b.side*dt);
   axis.set(dz,b.tilt,-dx).normalize();
   rot.setFromAxisAngle(axis,b.spin*twist+wobble);
   yaw.setFromAxisAngle(up,b.yaw*dt);
   rot.premultiply(yaw);
   size.set(1,b.fold ? 1.-b.fold*ease(dt/.83) : 1,1);
   matrix.compose(center,rot,size);
   pivot.multiply(size).applyQuaternion(rot);
   matrix.setPosition(center.sub(pivot));
   if(!b.loose)matrix.premultiply(offset);
   const e=matrix.elements;
   for(let j=b.from;j<b.to;j+=3){
    const x=rest[j],y=rest[j+1],z=rest[j+2],a=norm[j],v=norm[j+1],c=norm[j+2];
    p[j]=e[0]*x+e[4]*y+e[8]*z+e[12];
    p[j+1]=e[1]*x+e[5]*y+e[9]*z+e[13];
    p[j+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
    n[j]=e[0]*a+e[4]*v+e[8]*c;
    n[j+1]=e[1]*a+e[5]*v+e[9]*c;
    n[j+2]=e[2]*a+e[6]*v+e[10]*c;
   }
  }
  position.needsUpdate=normal.needsUpdate=true;
 };
}
function mason(q){
 const p=[],c=[],k=[],ix=[],parts=[];
 const mark=()=>p.length;
 function detach(from,pivot,start,properties={}){
  parts.push({from,to:mark(),pivot,start,angle:Math.atan2(pivot[0],pivot[2]),speed:0,kick:0,lift:0,gravity:0,side:0,spin:0,yaw:0,tilt:0,...properties});
 }
 const add=(x,y,z,h,b=1,fire=0)=>{
  const i=k.length;p.push(x,y,z);
  ink.setHex(h).multiplyScalar(b);c.push(ink.r,ink.g,ink.b);k.push(fire);return i;
 };
 function join(i,n){
  for(let j=0;j<n;j++){
   const a=i+j,b=i+(j+1)%n;ix.push(a,a+n,b,a+n,b+n,b);
  }
 }
 function turn(x,y,z,profile,h,n=8,angle=.5,fire=0){
  if(!q&&y<-.1)n=min(n,5);
  const offset=k.length;
  let i=offset;
  for(const [a,r,shade=1,col=h] of profile){
   for(let j=0;j<n;j++){
    const u=(j+angle)*tau/n;
    add(x+r*sin(u),y+a,z-r*cos(u),col,shade*(.938+.061*cos(u*3)),fire);
   }
   if(i!==offset)join(i-n,n);i+=n;
  }
  for(let j=1;j<n-1;j++){
   ix.push(offset,offset+j,offset+j+1,i-n,i-n+j+1,i-n+j);
  }
 }
 function pier(x,y,z,r,height,h,n=8,r2=r,fire=0){turn(x,y,z,[[0,r,.71],[height,r2]],h,n,.5,fire)}
 function beam(A,B,r,h,r2=r,n=5){
  if(!q)n=min(n,4);
  const v=new T.Vector3(...B).sub(new T.Vector3(...A)).normalize(),
   u=new T.Vector3(abs(v.y)>.85?1:0,abs(v.y)>.85?0:1,0).cross(v).normalize(),
   w=new T.Vector3().crossVectors(u,v);
  const i=k.length;
  for(const b of [0,1]){
   const a=b?B:A,s=b?r2:r;
   for(let j=0;j<n;j++){
    const th=(j+.5)*tau/n,dx=s*cos(th),dz=s*sin(th);
    add(a[0]+dx*u.x+dz*w.x,a[1]+dx*u.y+dz*w.y,a[2]+dx*u.z+dz*w.z,h,.85+.15*cos(th));
   }
  }
  join(i,n);
 }
 function box(x,y,z,a,b,d,h){
  const i=k.length;
  for(let j=0;j<8;j++){
   const up=j>>2,side=(j+1)&2,end=j&2;
   add(x+(side?.5:-.5)*a,y+(up?.5:-.5)*b,z+(end?.5:-.5)*d,h,up?1:.56);
  }
  join(i,4);
  ix.push(i,i+1,i+2,i+2,i+3,i,i+4,i+6,i+5,i+6,i+4,i+7);
 }
 // A trapezoidal block aligned to any slope or azimuth. The little spread
 // on the bottom keeps the worn joints legible at a grazing angle.
 function course(a,b,w,w1,h,col){
  const i=k.length,dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
  const nx=-dz/len,nz=dx/len;
  for(const up of [0,1]){
   for(const j of [0,1,2,3]){
    const end=j===1||j===2,t=end?b:a;
    const c=(end? w1:w)*(j<2?-.5:.5)*(up?1:1.031);
    add(t[0]+nx*c,t[1]-(1-up)*h,t[2]+nz*c,col,up?.94:.38);
   }
  }
  join(i,4);
  ix.push(i,i+1,i+2,i+2,i+3,i,i+4,i+6,i+5,i+6,i+4,i+7);
 }
 function finish(root,u){
  const g=new T.BufferGeometry();
  for(const [a,b,d] of [['position',p,3],['color',c,3],['burn',k,1]])g.setAttribute(a,new T.Float32BufferAttribute(b,d));
  g.setIndex(ix);g.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.61,metalness:.224,side:T.DoubleSide});
  mat.customProgramCacheKey=()=> 'agate-wick-3';
  mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,u);
   s.vertexShader='attribute float burn;varying float activeWick;varying vec3 area;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    area=position;activeWick=burn;
   `);
   s.fragmentShader=lightFall+'varying vec3 area;varying float activeWick;uniform sampler2D strata;uniform float falling;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    // Let the falling camera squeeze through a broken stair or arch
    // without a near-plane-sized face swallowing the court for a frame.
    if(falling>1.4){
     float nearGap=smoothstep(1.4,1.94,falling);
     float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
     if(vViewPosition.z < nearGap*(2.76+noise*1.13)) discard;
    }
    vec2 surface=area.xz+vec2(.39,1.36)*area.y;
    vec4 pat=texture2D(strata,surface*.629),salt=texture2D(strata,surface*3.16);
    float weather=clamp(.94+.88*(pat.r-.5)+.97*(salt.r-.5)-.57*(pat.g+.69*salt.g),.17,1.63);
    vec3 original=diffuseColor.rgb;
    float gilt=smoothstep(.028,.17,original.r-original.b);
    float verdigris=smoothstep(.42,.72,pat.r-.12*salt.r)*(.63+.37*gilt);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.015,.057,.046),.66*gilt*verdigris);
    diffuseColor.rgb*=weather*(.71+.47*smoothstep(.48,.72,pat.r+.18*salt.r));
    diffuseColor.rgb+=vec3(.012,.017,.011)*smoothstep(.47,.73,pat.r+.19*salt.r)*(.23+.77*weather);
    diffuseColor.rgb*=1.-.77*smoothstep(.9,8.,-area.y);
   `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 debris=.56*(pat.ba-.5)+.31*(salt.ba-.5);
    vec3 bend=mat3(viewMatrix)*vec3(debris.x,debris.x*.5+debris.y*.21,debris.y);
    // The low relief is mixed into a hand-cut face normal. The shared rim
    // normal retains a bevel highlight instead of rounding an entire stone.
    vec3 planeN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
    normal=normalize(mix(normal,planeN,.79));
    normal=normalize(normal+bend-normal*dot(bend,normal));
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(.74-.31*gilt+.14*(pat.r-.5),.36,.89);
   `).replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    float aura=wick(area.xz,4.6)/(1.+(area.y-.39)*(area.y-.39)*6.8);
    totalEmissiveRadiance+=vec3(1.,.324,.048)*(.058+1.13*original.r)*weather*aura;
    vec3 lightDir=normalize(mat3(viewMatrix)*(vec3(sign(area.x)*3.103,.69,sign(area.z)*3.477)-area));
    float cosine=max(0.,dot(normal,lightDir));
    float shine=pow(max(0.,dot(reflect(-lightDir,normal),normalize(vViewPosition))),29.);
    totalEmissiveRadiance+=vec3(1.,.386,.075)*(.2+original.r*1.91)*(cosine+.93*shine)*aura;
    vec2 foot=abs(area.xz)-vec2(3.103,3.477);
    float contact=1.-smoothstep(.31,.54,length(foot));
    diffuseColor.rgb*=1.-.71*contact*(1.-smoothstep(-.08,.12,area.y));
    float chip=smoothstep(.59,.81,salt.r+.21*pat.r);
    totalEmissiveRadiance+=vec3(.226,.118,.031)*gilt*weather*(.118+chip)*(1.-verdigris)*(.72+.39*sun)*smoothstep(-4.8,-.1,area.y);
    if(activeWick>.5){
     float flutter=lampAt(area.xz);
     float core=.7+.42*salt.r+.32*sin(17.*area.y+hours*4.);
     totalEmissiveRadiance+=vec3(3.34,1.09,.223)*flutter*core*min(2.,activeWick-0.5);
    }
   `);
  };
  const m=new T.Mesh(g,mat);m.name='The tide court • broken flying buttresses, balustrades and votive glass';root.add(m);
  m.frustumCulled=false;
  return releaseMasonry(root,g,parts);
 }
 return {turn,pier,beam,box,course,finish,mark,detach};
}

const abs=Math.abs;
const dark=0x1c3235,slate=0x455b57,bronze=0x966938,gold=0xe4b570,brass=0xbb8a4d,moss=0x384d42;
function build(root,q,u){
 const {turn,pier,beam,box,course,finish,mark,detach}=mason(q);
 let seed=564;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 let weather=6127052;
 const toss=()=>((weather=Math.imul(weather,1664525)+1013904223>>>0)/4294967296);
 const jitter=()=>2*toss()-1;
 function spall(mark,where,begin,loose=false){
  const r=toss();
  detach(mark,where,begin,{
   loose,spin:jitter()*6.7,tilt:jitter(),yaw:jitter()*3.3,
   speed:.33+1.98*toss(),kick:loose?.69:1.9,side:jitter()*1.3,
   lift:loose?(1.9+3.11*toss()):(.24+2.62*toss()),
   gravity:loose?-.82:5.12+6.4*r
  });
 }
 // Pointed double ribs divide just above the abacus. A smaller gold moulding
 // follows the inner arris of each solid archivolt.
 function arch(A,B,height,r,trim){
  for(const side of signs){
   const a=side<0?A:B,b=side<0?B:A;
   let prev=a;
   const count=q?7:4;
   for(let j=1;j<=count;j++){
    const v=j/count,dx=.5*(1.-cos(1.36*v))/(1.-cos(1.36)),dy=.72*sin(PI*.5*v)+.28*v;
    const n=[a[0]+dx*(b[0]-a[0]),a[1]+height*dy,a[2]+dx*(b[2]-a[2])];
    beam(prev,n,r*1.18,slate,r*1.18,q?6:4);
    if(trim)beam([prev[0],prev[1]-r,prev[2]],[n[0],n[1]-r,n[2]],r*.23,trim, r*.23,4);
    prev=n;
   }
  }
 }
 const posts=[[-3.103,3.477],[-3.103,-3.477],[3.103,-3.477],[3.103,3.477]];
 // The ambulatory is laid on eight stone webs instead of enclosing the vault
 // in solid walls. The long, dark gaps between the ribs reveal the city below.
 const rim=4.69;
 function point(a,r,y=0){return [r*sin(a),y,r*cos(a)]}
 const corners=Array.from({length:9},(_,i)=>point((i-.5)*PI/4,rim));
 function path(a,b,t,y,off=0){
  const dx=b[0]-a[0],dz=b[2]-a[2],s=off/Math.hypot(dx,dz);
  return [a[0]+dx*t-s*dz,y,a[2]+dz*t+s*dx];
 }
 function trim(a,b,t0,t1,y,w,h,color,off=0){
  course(path(a,b,t0,y,off),path(a,b,t1,y,off),w,w,h,color);
 }
 // The sunken core goes almost black behind the arcade.
 // The old main shaft telescopes into the abyss ahead of the court.
 const shaft=mark();
 turn(0,0,0,[[-105,.78],[-41,.883],[-14,1.05],[-9,1.44],[-7,1.31],[-6.6,1.7],[-6.31,1.76],[-3.7,1.7],[-2,2.29],[-1.76,2.57],[-1.31,2.57]],0x0d2122,8);
 detach(shaft,[0,-1.31,0],.691,{gravity:18.8,fold:.62});
 turn(0,0,0,[[-1.33,2.57],[-.42,3.64]],0x0d2122,8);
 turn(0,0,0,[[-.75,4.21],[-.52,4.52],[-.46,4.583],[-.424,4.641,1,bronze],[-.391,4.59],[-.34,4.622],[-.23,4.701],[-.195,4.712,1,brass],[-.156,4.647],[-.104,4.646]],dark,8);
 for(let j=0;j<8;j++){
  const a=corners[j],b=corners[j+1],theta=(j-.5)*PI/4;
  const x=a[0],z=a[2];
  const near=z>0||x<0,steps=near?12:7;
  // Ashlar blocks and paired mouldings along the lip.
  for(let i=0;i<steps;i++){
   const mid=(i+.5)/steps,L=.505/steps;
   trim(a,b,mid-L,mid+L,-.057-.017*rand(),1.25+rand()*.06,.153,rand()>.53?0x40514c:0x52625b,-.433);
   const first=mark();
   const chip=rand()**4;
   trim(a,b,mid-L+.001,mid+L-.001,-.044-.024*chip,.32-.055*chip,.165,rand()>.31?0x5c685e:slate,.016);
   if(near&&i%3===0)trim(a,b,mid-.024,mid+.024,-.284,.147,.211,bronze,.102);
   if(near&&rand()>.65&&j%2===1&&abs(mid-.5)>.185){
    const [X,Y,Z]=path(a,b,mid,-.08,.04);
    pier(X,Y,Z,.049+rand()*.049,.058+rand()**3*.089,slate,6,.033);
   }
   if(toss()<.48)spall(first,path(a,b,mid,-.16,.026),.71+toss()*.72,true);
  }
  trim(a,b,0,1,-.189,.092,.025,gold,.139);
  trim(a,b,.01,.99,-.036,.029,.049,brass,-.167);
  if(j%2){
   // Two weathered runs of cast rail turn back into the lantern supports.
   for(const side of signs)for(let i=0;i<4;i++){
    const rail=mark();
    const at=i=>side<0?.056+i*.071:.944-i*.071;
    const A=path(a,b,at(i),-.087,.031),B=path(a,b,at(i+1),-.087,.031);
    const [x,y,z]=A,h=.241+.031*cos(i*PI);
    turn(x,y,z,[[0,.083],[.083,.044],[.176,.036],[.197,.068,1,bronze],[h,.026]],dark,5);
    if(i===3)continue;
    beam([x,.113,z],[B[0],.113,B[2]],.041,brass,.041,5);
    if(q){
     const m=path(A,B,.5,.089);
     beam([x,-.029,z],m,.02,slate,.028,4);
     beam([B[0],-.029,B[2]],m,.02,slate,.028,4);
    }
    if(side===(j<4?-1:1)&&i<3)spall(rail,A,1.06+.067*i+.041*j,true);
   }
  }
  if(j%2===0)trim(a,b,0,1,-.079,.25,.066,dark,-1.088);
  // Kelp hangs from the broken lip and tattered chains survive in recesses.
  if(near){
   for(let i=0;i<(q?17:8);i++){
    const t=.06+.87*rand(),height=.13+rand()**3*1.79,thickness=.008+.021*rand();
    let m=path(a,b,t,-.196,.138);
    for(let k=1;k<=3;k++){
     const next=path(a,b,t+.021*sin(i+k),-.19-height*k/3,.176+.05*cos(i*.76+k));
     beam(m,next,thickness,0x293d2e,thickness*(1.039-k*.296),3);
     m=next;
    }
   }
   for(let part=0;part<2;part++){
    const chain=t=>path(a,b,(part+t)*.5,-.297-.251*sin(PI*t),.102+.073*sin(PI*t));
    for(let i=0;i<7;i++){
     const m=mark(),v=(part?.5:0)+(i+.5)/14;
     beam(chain(i/7),chain((i+1)/7),.019,bronze,.021,4);
     // The centre link goes first. Each following segment starts its
     // fall a fraction after the previous one, like an unzipping seam.
     detach(m,chain((i+.5)/7),.622+.05*j+abs(.5-v)*.38,{spin:jitter()*6,speed:.29+.46*toss(),gravity:8.65+1.91*toss(),side:jitter()*.29});
    }
   }
  }
  const radius=.32+rand()*.11;
  const column=mark(),when=.655+.29*toss();
  turn(x,0,z,[[-104,.092],[-26,.131],[-13,.139],[-7.8,.221],[-7.15,.25]],dark,8);
  detach(column,[x,-7.15,z],when,{speed:.06,kick:1.71,spin:-.081,hinge:1.42,gravity:1.51});
  const capital=mark();
  turn(x,0,z,[[-7.15,.25],[-7.06,.336],[-6.89,.317,1,bronze],[-6.6,.258],[-3.15,.287],[-3.03,.35,1,bronze],[-2.87,.295],[-2.55,.291],[-2.24,.256],[-1.04,.27],[-.81,.377],[-.74,.368,1,brass],[-.66,.403],[-.39,radius],[-.335,.468,1,bronze],[-.237,.423],[-.167,.437,1,brass],[-.084,.413],[-.037,.372]],dark,8);
  detach(capital,[x,-4.1,z],when,{speed:.36,kick:4.84,spin:.874,hinge:1.11,side:.42*jitter(),gravity:6.34+toss()});
  // Cast finials and the tarnished octagonal cap beneath each.
  turn(x,0,z,[[-.078,.306],[-.042,.331,1,brass],[-.017,.301],[.015,.269],[.041,.177,1,bronze],[.086,.13],[.104,.113,1,brass],[.123,.065],[.208+rand()**3*.54,.009]],slate,7);
  if(!near&&!q)continue;
  const quills=mark();
  for(const s of signs){
   const [X,,Z]=point(theta+s*.045,rim+.179);
   pier(X,-11.4,Z,.041,10.91,slate,6,.114);
   pier(X,-2.94,Z,.078,2.313,bronze,5,.062);
   if(near)pier(X,-1.381,Z,.049,.658,brass,5,.032);
  }
  for(let k=0;k<5;k++){
   const [X,,Z]=point(theta,rim+.29);
   pier(X,-2.626-1.83*k,Z,.028,.78,0xd6892e,5,.021,.744);
  }
  detach(quills,[x,-1.5,z],when,{spin:-.62,hinge:1.31,speed:.51,side:jitter()*1.62,kick:3.42,gravity:7.2});
  const rib=mark();
  arch(path(a,b,0,-3.14),path(a,b,1,-3.14),2.61,.208,bronze);
  arch(path(a,b,.036,-6.84,-.042),path(a,b,.964,-6.84,-.042),4.68,.183,0);
  const mid=path(a,b,.5,-3.18,.015);
  beam(mid,path(a,b,.5,-.522,.015),.061,slate,.149);
  if(q||near)for(const side of [0,.5]){
   arch(path(a,b,side,-2.91,.041),path(a,b,side+.5,-2.91,.041),1.71,.088,q?brass:0);
  }
  detach(rib,mid,.59+.228*toss(),{spin:1.067,hinge:1.44,tilt:.32*jitter(),speed:.67,side:.92*jitter(),kick:4.39,gravity:5.6+1.53*toss()});
  if(near){
   for(let i=1;i<8;i++){
    const t=i/8,depth=abs(t-.5),h=.28+depth*depth*2.31;
    beam(path(a,b,t,-.413,.042),path(a,b,t,-.399-h,.042),.103,slate,.028);
    trim(a,b,t-.019,t+.019,-.357,.119,.088,brass,.053);
   }
   // Broken outer flying ribs. Their needles are offset from the corners
   // and hang well below the play surface even during the descent.
   const reach=1.38+rand()*.83,H=-1.-.75*rand(),T=theta+.052;
   const [dx,,dz]=point(T,rim+reach);
   const sidePost=mark();
   turn(dx,H,dz,[[-104,.086],[-9,.121],[-4,.223],[-2.01,.235],[-1.82,.319],[-1.723,.313,1,bronze],[-1.401,.245],[-.53,.277],[-.44,.329,1,brass],[-.31,.282],[.017,.19],[.392,.141],[.49,.081,1,bronze],[.61+rand()*.49,.019]],dark,6);
   detach(sidePost,[dx,H,dz],1.24,{spin:-.074,hinge:1.76,kick:1.01,gravity:.08});
   const outer=mark();
   let prev=point(theta,rim,-.61),low=point(theta,rim,-2.39);
   for(let i=1;i<=7;i++){
    const t=i/7,h=t*(.29+.71*t*t);
    const v=point(theta+.052*t,rim+reach*t,-.61+h*(H-1.2));
    const next=point(theta+.052*t,rim+reach*t,-2.39+h*(H-2.3));
    beam(prev,v,.158,slate,.156,6);beam(low,next,.109,dark,.121);
    if(i%2===0)beam(v,next,.058,slate,.087);
    if(q)beam([prev[0],prev[1]+.14,prev[2]],[v[0],v[1]+.14,v[2]],.034,brass,.023,4);
    low=next;prev=v;
   }
   detach(outer,[dx,H,dz],when+.122,{spin:-1.38,hinge:.86,speed:.3,kick:1.54,side:1.44*jitter(),gravity:4.58});
  }
 }
 // The old square 7 by 8 slate field sits slightly proud of its setting.
 box(0,-.218,0,6.412,.226,7.132,dark);
 for(const side of signs){
  for(const axis of [0,1]){
   const n=axis?18:16;
   const A=axis?[3.08*side,0,3.47]:[-3.103,0,3.453*side];
   const B=axis?[3.08*side,0,-3.47]:[3.103,0,3.453*side];
   const d=axis?.409:.416;
   for(let j=0;j<n;j++){
    trim(A,B,(j+.004)/n,(j+.996)/n,-.023-.015*rand(),d,.124,rand()<.46?slate:0x6b7366);
    if(j%3===0)trim(A,B,(j+.48)/n,(j+.63)/n,-.015,d,.049,bronze);
   }
   for(const s of signs)trim(A,B,.005,.995,-.011,.022,.027,brass,s*d*.441);
  }
 }
 // Two city viaducts arc back up after dipping out of sight. Two fractured
 // stairways spiral into the foreground. Each tread is independently cut.
 function stairs(s,front){
  const reach=s<0?17.66:15.13, bays=front?4:5,steps=q?(front?12:11):(front?8:7),N=bays*steps;
  const at=(t,lateral=0,offset=0)=>{
   const x=front?1.36+5.26*t*t+2.71*t:4.19+(reach-4.19)*t;
   const z=front?4.101+5.1*t-.78*t*t:1.87*t+sin(PI*t)*(s<0?-4.36:3.15);
   const dx=front?10.52*t+2.71:reach-4.19,dz=front?5.1-1.56*t:1.87+PI*cos(PI*t)*(s<0?-4.36:3.15);
   const a=lateral/Math.hypot(dx,dz);
   const y=front?-.093-4.73*t:-.093+(s<0?1.32:.51)*t-1.86*sin(t*PI);
   return [s*(x-dz*a),y+offset,z+dx*a];
  };
  const w=front?.788:.779;
  const rupture=front?(s<0?.619:.752):(s<0?.862:.677);
  function breakSpan(from,bay,fraction,outer=false,chain=false){
   const first=bay===0;
   const edge=(bay+(fraction>.5?1:0))/bays;
   const pivot=at(edge),a=at(bay/bays),b=at((bay+1)/bays);
   // Keep the arches of the outer city in their original frame. The
   // spans nearest the well give way at the keystone and rotate back.
   if(bay>1){detach(from,pivot,99);return}
   const hinge=(fraction>.5?1:-1),angle=Math.atan2(b[0]-a[0],b[2]-a[2]);
   const chips=chain?.19:.032;
   const start=rupture+bay*.251+(outer?-.023:0)+abs(.5-fraction)*.18+(chain?.011:0);
   const d=(first?1:.53);
   detach(from,pivot,start,{angle,
    spin:d*(-hinge*(1.49+chips*jitter())),hinge:.82+fraction*.18,
    yaw:jitter()*chips,tilt:jitter()*chips,
    speed:(first?.4:.09)+chips*toss(),kick:first?1.77:.62,
    gravity:d*((fraction>.5?2.11:5.62)+jitter()*chips),
    side:d*(fraction>.5?-.45:.62)+chips*jitter(),lift:chain?toss()*.75:0
   });
  }
  for(let j=0;j<N;j++){
   const t=j/N,t1=(j+1)/N,fracture=rand()**5;
   const p=at(t),r=at(t1);
   const h=Math.max(p[1],r[1])-.013-.036*fracture;
   p[1]=r[1]=h;
   const bay=Math.floor(j/steps),fraction=(j%steps+.5)/steps;
   const tread=mark();
   course(p,r,w-.088*fracture,w-.084*rand()**4,.285,rand()>.54?0x66726b:slate);
   breakSpan(tread,bay,fraction);
   for(const side of signs){
    const edge=mark();
    const k=w*.5*side;
    const broken=rand()<.132&&j%steps!==0;
    if(!broken)course(at(t,k,.048),at(t1,k,.048),.139,.145,.317,slate);
    const sag=u=>.339-.171*sin(PI*u);
    if(j===0){
     const [x,y,z]=at(t,k);
     turn(x,y,z,[[-.134,.165],[.064,.108],[.096,.123,1,bronze],[.154,.066],[.316,.061],[.336,.085,1,brass],[.404,.044],[.482,.011]],dark,6);
    }else if(j%steps!==0&&j%3===0){
     const [x,y,z]=at(t,k);
     pier(x,y,z,.036,sag(j%steps/steps)+.01,bronze,5,.021);
    }
    breakSpan(edge,bay,fraction);
    const link=mark();
    beam(at(t,k,sag(j%steps/steps)),at(t1,k,sag((j%steps+1)/steps)),.023,brass,.024,4);
    breakSpan(link,bay,fraction,false,true);
   }
  }
  for(let j=0;j<bays;j++){
   const a=j/bays,b=(j+1)/bays;
   for(const s of signs){
    const k=w*.5*s,p=at(a,k),r=at(b,k);
    const [x,y,z]=r,H=rand()>.79?.89:.306;
    const spine=mark();
    turn(x,y,z,q?[[-107,.084],[-8,.163],[-3,.194],[-2.33,.158],[-2.17,.217,1,bronze],[-2.04,.167],[-.77,.16],[-.55,.225],[-.461,.27,1,bronze],[-.171,.222],[.016,.153],[.149,.099],[.25,.069,1,brass],[.369,.068],[.381,.088,1,bronze],[H+.12,.013]]:[[-107,.084],[-3,.191],[-2.17,.211,1,bronze],[-.77,.16],[-.461,.27,1,bronze],[.016,.153],[.25,.069],[.381,.087,1,brass],[H+.12,.013]],dark,6);
    if(j===1||j===3)pier(x,y+.144,z,.068,.127,0xc47a28,5,.066,1.12);
    detach(spine,[x,y,z],j===0?rupture+.461:99,{spin:-.081,hinge:.85,gravity:.98,kick:.55});
    // Each half arch springs from its own level to a common keystone.
    const mid=at((a+b)*.5,k,-.418);
    for(const start of [p,r]){
     const spans=mark();
     let prev=[start[0],start[1]-2.214,start[2]];
     const H=mid[1]-prev[1];
     const count=q?5:3;
     for(let i=1;i<=count;i++){
      const t=i/count,next=path(start,mid,t*t,start[1]-2.214+H*(1.56*t-.56*t*t));
      beam(prev,next,.142,slate,.153,5);
      if(q&&s>0)beam([prev[0],prev[1]-.109,prev[2]],[next[0],next[1]-.109,next[2]],.026,bronze,.022,4);
      prev=next;
     }
     breakSpan(spans,j,start===p?.25:.75,true);
    }
    for(let i=0;i<3;i++){
     const low=at(a+(b-a)*i/3,k,-.26),high=at(a+(b-a)*(i+1)/3,k,-.26);
     const blocks=mark();
     beam(low,high,.125,dark,.126,5);
     breakSpan(blocks,j,(i+.5)/3,true);
    }
   }
  }
 }
 for(const side of signs){stairs(side,false);stairs(side,true)}
 // Four faceted votives. Repeated glass facets sit behind the brass ribs.
 for(const [x,z] of posts){
  turn(x,0,z,[[-2.33,.056],[-1.93,.148],[-1.84,.162,1,bronze],[-1.75,.162],[-.81,.299],[-.69,.429],[-.56,.452,1,brass],[-.431,.416],[-.271,.503],[-.221,.496,1,bronze],[-.102,.423],[-.091,.43,1,brass],[-.062,.369]],dark,8);
  turn(x,0,z,[[-.24,.331],[-.03,.362],[.015,.308,1,bronze],[.058,.329],[.088,.272],[.288,.254],[.32,.295,1,brass],[.38,.314],[.405,.301,1,brass],[.445,.233],[.46,.229,1,gold],[.487,.244],[.537,.213],[.55,.206,1,brass]],dark,8);
  turn(x,0,z,[[.526,.183],[.6,.175],[.758,.168],[.818,.169],[.876,.119]],0xc37723,8,.5,1.69);
  turn(x,0,z,[[.813,.208],[.834,.216,1,gold],[.855,.211],[.882,.158],[.924,.133],[.974,.046],[1.007,.044,1,gold],[1.038,.022],[1.066,.041],[1.10,.032,1,brass],[1.159,.002]],bronze,8);
  for(let i=0;i<8;i++){
   const a=(i+.5)*tau/8;
   const pt=(r,Y,b=0)=>[x+sin(a+b)*r,Y,z-cos(a+b)*r];
   beam(pt(.208,.535),pt(.196,.827),.024,bronze,.018,6);
   beam(pt(.279,.081),pt(.25,.31),.019,bronze,.019,5);
   beam(pt(.204,.838),pt(.038,.99),.015,brass,.008);
   beam(pt(.22,.552),pt(.205,.834),.006,gold,.005,4);
   for(const d of signs){
    beam(pt(.201,.721),pt(.195,.793,.109*d),.011,bronze,.013);
    beam(pt(.195,.793,.109*d),pt(.178,.821,PI*.125*d),.013,brass,.011);
   }
  }
 }
 // Branching red fans cling to the sheltered side of parapets.
 function fan(x,z,angle,size){
  const yaw=(rand()-.5)*1.53;
  function branch(a,dir,len,lvl){
   const dx=len*sin(dir),dy=len*cos(dir);
   const b=[a[0]+dx*cos(yaw),a[1]+dy,a[2]+dx*sin(yaw)+dy*.34];
   const r=.17*len*(.74+.66*rand());
   beam(a,b,r,lvl===0?(rand()<.55?0xcc5733:0xd28b42):(rand()<.55?0xaf391e:0x8b492f),r*(lvl?.76:.23),4);
   if(!lvl)return;
   branch(b,dir+.145+rand()*.54,len*(.55+.385*rand()),lvl-1);
   branch(b,dir-.183-rand()*.53,len*(.589+.32*rand()),lvl-1);
   if(rand()>.83)branch(b,dir,len*.77,lvl-1);
  }
  for(let i=0;i<4;i++)branch([x,.003,z],angle+(i-1.5)*.72,size*(.71+.44*rand()),q?4:3);
 }
 for(const s of signs){
  for(const k of signs){
   fan(s*3.12,k*2.831,s*.21,.114);
   fan(s*3.203,k*2.43,s*.14,.081);
   if(k<0)fan(s*2.627,k*3.406,-s*.38,.142);
   for(let i=0;i<(q?31:11);i++){
    const x=s*(2.991+.231*rand()),z=k*(2.331+.95*rand()),r=.021+.044*rand()**2;
    turn(x,-.034,z,[[0,r*1.31],[r*1.89,r*.75],[r*2.06,r*.69],[r*1.65,r*.51,.51]],rand()<.38?0x865237:0x97836a,5);
   }
  }
 }
 // Buried fragments pack the broken haunches under the octagon. The
 // long irregular chips are exposed when the ribs drop out, with a few
 // whole chunks remaining caught in the bed of the moving slab.
 for(let j=0;j<8;j++){
  const a=corners[j],b=corners[j+1],count=q?19:9;
  for(let i=0;i<count;i++){
   const t=(i+.5)/count,l=.26/count+.43*toss()/count;
   const depth=.17+.61*toss(),off=-.186+.157*jitter(),from=mark();
   const y=-.46-.12*toss();
   course(path(a,b,t-l,y,off),path(a,b,t+l,y-.2*toss(),off+.043*jitter()),.108+.236*toss(),.112+.294*toss(),depth,toss()<.84?slate:bronze);
   if(toss()<.8)spall(from,path(a,b,t,y-depth*.5,off),.577+.89*toss(),toss()<.52);
  }
 }
 const release=finish(root,u);
 const glass=new T.PlaneGeometry(1.93,1.93);
 const halos=new T.InstancedMesh(glass,new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:u,
  vertexShader:`varying vec2 p;varying float energy;${lightFall}
    void main(){
      vec4 centre=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      p=position.xy/0.965;
      energy=lampAt(instanceMatrix[3].xz);
      gl_Position=projectionMatrix*(centre+vec4(position.xy,.252,0.));
    }`,
  fragmentShader:`
    varying vec2 p;varying float energy;
    void main(){
     float r=dot(p,p);
     float w=(1.51*exp(-138.*r)+.194*exp(-23.*r)+.057*exp(-5.2*r))*(1.-smoothstep(.49,1.,r));
     gl_FragColor=vec4(vec3(1.,.331,.041),w*energy);
     #include <colorspace_fragment>
    }`
 }),4);
 const a=new T.Matrix4();
 posts.forEach(([x,z],i)=>halos.setMatrixAt(i,a.makeTranslation(x,.671,z)));
 halos.name='Amber refraction';halos.frustumCulled=false;halos.renderOrder=4;root.add(halos);
 return release;
}
export function createCourt(scene,q=1){
 const root=new T.Group();
 root.position.set(4.05,0,0);root.name='The sunken processional court';scene.add(root);
 const u={strata:{value:bedrock()},hours:{value:0},sun:{value:1},falling:{value:0},fires:{value:new T.Vector4(1,1,1,1)}};
 const material=new T.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag,defines:{HADAL:1}});
 const slabs=new T.InstancedMesh(tile(q?6:4),material,63);
 slabs.name='Astronomical brass • 7 × 8 drowned slate';
 slabs.scale.set(5.7/7,1,.765);
 const a=new T.Matrix4();
 // The seven narrow pieces complete the astrolabe across the central
 // channel. They are recessed below both playable ranks.
 for(let i=0;i<56;i++){
  const r=i/7|0;
  slabs.setMatrixAt(i,a.makeTranslation(i%7-3,-.003-.004*abs(sin(i*8.76)),r-3.5+(r<4?-.25:.25)));
 }
 for(let c=0;c<7;c++)slabs.setMatrixAt(56+c,a.makeScale(1,1,.49).setPosition(c-3,-.035,0));
 root.add(slabs);const release=build(root,q,u);
 // The oil wicks gutter at unrelated frequencies. The moving pools of light
 // beneath them, the reflected colour and the distant haze follow the same wick.
 return function tick({t,still,eclipse=0,fall=0}){
  const breaking=fall>0?fall:0;
  u.falling.value=breaking;
  release(breaking);
  if(still)t=0;
  u.hours.value=t;u.sun.value=1.-.815*eclipse;
  for(let i=0;i<4;i++){
   const h=(4.36+i*.311)*t+i*8.91;
   const intensity=.943+.133*sin(h)+.108*cos(h*1.73+.362*sin(.22*h))+.073*sin(2.72*h)-.221*max(0,sin(.49*h+.6*i))**9;
   const jolt=breaking>0?min(1,max(0,(breaking-.4)*2.6)):0;
   const gust=1.-jolt*(.21+.56*max(0,sin(breaking*(13.+i*.927)+i*2.34))**3);
   u.fires.value.setComponent(i,intensity*gust*(1.+.136*eclipse));
  }
 };
}
