import {refineCarving} from './saint/patina.js';
import {createEffigy} from './saint/effigy.js';
import {calcite} from './saint/limestone.js';
import {createFault} from './saint/fault.js';
import {createVestments} from './saint/vestments.js';
import * as T from 'three';
export function createShrine(renderer,q){


const {respiration}=(()=>{
// One twelve-second tide drives the ground, wrack, silt and pressure note.
// The asymmetrical exhale takes longer. Sampling by seconds keeps a scrub,
// a late join and a frame at the same instant in phase.
function respiration(t,still=false){
 if(still||!Number.isFinite(t))return {swell:.5,flow:0,inhale:0};
 const phase=((t-3.6)%12+12)%12;
 const up=phase<4.8;
 const a=Math.PI*(up?phase/4.8:(phase-4.8)/7.2);
 const swell=.5-.5*(up?1:-1)*Math.cos(a);
 const wave=Math.sin(a);
 return {swell,flow:(up?1:-2/3)*wave,inhale:up?wave:0};
}

return {respiration};})();


const {connectLighting}=(()=>{

// Integrate the gold inlay shader with Three's packed directional shadow map.
// The animated rig itself casts the long shadow. A shorter analytic contact
// shadow stays enabled on hardware using the low power renderer.
const U=value=>({value});
function connectLighting(scene,group,key,q,id,architecture) {
 const tiles=[],mats=new Set(); let strata;
 group.traverse(o=>{if(o.material?.name==='AgoraRitualStone'){tiles.push(o);strata=o.material.uniforms.strata}});
 const anchors=Array.from({length:24},()=>new T.Vector4());
 const shadows={wakeShadow:U(new T.Vector2()),shadowTex:U(null),shadowVP:U(key.shadow.matrix),texel:U(0),feet:U(anchors),nFeet:U(0)};
 key.castShadow=!!q;
 const res=q===3?2048:q===2?1536:1024;
 key.shadow.mapSize.set(res,res);
 Object.assign(key.shadow.camera,{left:-6.75,right:6.75,top:6.75,bottom:-6.75,near:.3,far:27});
 if(id==='trench'){
  const reach=8.25;
  Object.assign(key.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:.29,far:32});
 }
 key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.022;key.shadow.bias=-.00028;key.shadow.radius=1.72;
 for(const o of tiles){
  const m=o.material;
  o.onBeforeRender=()=>{
   shadows.shadowTex.value=key.shadow.map?.texture||null;
   shadows.texel.value=shadows.shadowTex.value?1/res:0;
  };
  if(mats.has(m))continue;mats.add(m);
  Object.assign(m.uniforms,shadows);
  m.fragmentShader=m.fragmentShader.replace('float courtShadow(vec2 p){return 1.;}',`
  #include <packing>
  uniform float texel;
  uniform sampler2D shadowTex;
  uniform mat4 shadowVP;
  uniform int nFeet;
  uniform vec2 wakeShadow;
  uniform vec4 feet[24];
  float courtShadow(vec2 p){
   // A broad umbra and the broken fringe of the trailing fin.
   float distanceToWing=abs(p.x-wakeShadow.x+.24*p.y+.21*sin(p.y*1.83));
   float penumbra=1.-smoothstep(1.02,4.61,distanceToWing);
   float k=1.-wakeShadow.y*penumbra*(.43+.03*sin(2.4*p.x+1.46*p.y));
   for(int j=0;j<24;j++){
    if(j>=nFeet)break;
    vec2 v=p-feet[j].xy;
    float r=dot(v,v);
    if(r<1.25){
     float f=1.-smoothstep(.02,.424,r);
     float b=1.-smoothstep(.0,.268,dot(v-vec2(.27,-.18),v-vec2(.27,-.18)));
     k*=1.-feet[j].z*(.41*f+(texel>0.?.05:.36)*b);
    }
   }
   if(texel>0.){
    vec3 u=(shadowVP*vec4(p.x,-.006,p.y,1.)).xyz;
    float sum=0.;
    for(int j=0;j<9;j++){
     vec2 shift=vec2(float(j%3)-1.,float(j/3)-1.)*texel*1.13;
     float z=unpackRGBAToDepth(texture2D(shadowTex,u.xy+shift));
     sum+=smoothstep(.0002,.0017,u.z-z);
    }
    k*=1.-sum*(.63/9.);
   }
   return max(.20,k);
  }`);
 }
 const time=U(0);
 if(id==='trench')architecture.traverse(o=>{
  const m=o.material;
  if(!m?.isMeshStandardMaterial)return;
  if(m.customProgramCacheKey().startsWith('sanctuary-burial'))m.userData.reliefStone=strata;
  if(o.receiveShadow&&!o.isInstancedMesh&&!m.transparent&&!/coral|sponge|filaments|plankton/i.test(o.name))o.castShadow=true;
 });
 // Three-dimensional mineral grain. Local-space projections follow moving
 // parts and instances. The RGBA strata carry albedo, cavities and two slopes.
 architecture.traverse(o=>{
  const m=o.material;
  if(!strata||!m?.isMeshStandardMaterial||mats.has(m)||m.transparent)return;
  if(m.customProgramCacheKey().startsWith('sanctuary-')||id==='sapphire'||id==='obsidian')return;
  mats.add(m);const before=m.onBeforeCompile,cache=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>cache+'-mineral-'+id+q;
  m.onBeforeCompile=function(s,r){
   before.call(this,s,r);
   s.uniforms.gritMap=strata;s.uniforms.seaHour=time;
   s.vertexShader='varying vec3 grottoPos;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   grottoPos=position;
   #ifdef USE_INSTANCING
     grottoPos=(instanceMatrix*vec4(position,1.)).xyz;
   #endif`);
   s.fragmentShader='varying vec3 grottoPos;uniform sampler2D gritMap;uniform float seaHour;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 strataCoord=grottoPos.xy*vec2(.29,.28)+grottoPos.z*vec2(.173,.269);
   vec4 scaleBed=texture2D(gritMap,strataCoord),peb=texture2D(gritMap,strataCoord*3.48);
   float layer=scaleBed.r*.72+.28*peb.r;
   float pit=clamp(scaleBed.g*.79+peb.g*.23,0.,.84);
   float soft=clamp(.12+layer*1.48-pit,.13,1.48);
   ${id==='trench'?'soft=mix(.87,soft,.66);':''}
   diffuseColor.rgb*=soft;
   diffuseColor.rgb+=vec3(.03,.032,.026)*smoothstep(.52,.86,layer);
   ${id==='trench'?`float wave=sin(grottoPos.x*4.27+.47*seaHour+3.11*scaleBed.r+grottoPos.z);
    wave+=cos(grottoPos.z*3.78+grottoPos.y*3.8+.62*seaHour+2.62*peb.r);
    diffuseColor.rgb+=vec3(.03,.12,.145)*pow(max(0.,1.-abs(wave)),5.)*(.012+.129*diffuseColor.g);`:''}
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+layer*.37-.28+.44*pit,.27,.98);`)
    .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 slope=((scaleBed.ba-.5)*.54+(peb.ba-.5)*.28);
    vec3 grainN=mat3(viewMatrix)*vec3(slope,slope.x*.43+slope.y*.38);
    normal=normalize(normal+grainN-normal*dot(normal,grainN));
    `);
  }
 });
 // In low, oblique views the nave pilasters, fossil ribs and fans can
 // intercept rays to the outer ranks. Test the actual plane intersection.
 // The soft dither outside the playing area keeps the cut unobtrusive.
 if(id==='trench'){
  const protectedMaterials=new Set();
  architecture.traverse(o=>{
   const m=o.material;
   if(!m||m.isShaderMaterial||protectedMaterials.has(m))return;
   protectedMaterials.add(m);
   const orig=m.onBeforeCompile,tag=m.customProgramCacheKey();
   m.customProgramCacheKey=()=>tag+'-board-window';
   m.onBeforeCompile=function(s,renderer){
    orig.call(this,s,renderer);
    s.vertexShader='varying vec3 guardP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec4 localGuard=vec4(position,1.);
     #ifdef USE_INSTANCING
       localGuard=instanceMatrix*localGuard;
     #endif
     guardP=(modelMatrix*localGuard).xyz;
    `);
    s.fragmentShader='varying vec3 guardP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     if(guardP.y>.02&&guardP.y<cameraPosition.y){
      vec2 dest=abs((guardP.xz*cameraPosition.y-cameraPosition.xz*guardP.y)/max(.001,cameraPosition.y-guardP.y));
      float border=max(dest.x-3.73,dest.y-4.44);
      if(border<0.)discard;
      if(border<.17&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>smoothstep(0.,.17,border))discard;
     }
    `);
   };
  });
 }
 return (t,event,rise)=>{
  if(id==='trench'){
   const x=event.kind==='eclipse',fin=event.kind==='passing';
   shadows.wakeShadow.value.set(x?11.-22.*event.u:fin?event.u*20.-10.:16.*rise-8.,
    x?event.power:fin?.61*event.power:.46*Math.sin(Math.PI*rise));
  }
  time.value=t;let j=0;
  for(const g of scene.children){
   if(g===group||!g.visible)continue;
   for(const a of g.children){
    if(!a.userData.figure||!a.visible||j>=anchors.length)continue;
    const k=a.children[2]?.position.y||0;
    anchors[j++].set(a.position.x,a.position.z,Math.max(.14,1-k*.93)*a.scale.x,0);
   }
  }
  shadows.nFeet.value=j;
 }
}

return {connectLighting};})();



const {step,handSeconds,plunge,abyss}=(()=>{
// The court, the foam, the lens and the sound cues share one cut clock.
const {min,max,exp}=Math;
const step=(a,b,u)=>{const x=min(1,max(0,(u-a)/(b-a)));return x*x*(3-2*x)};
const bell=(u,c,w)=>exp(-((u-c)**2)/(w*w));
const handSeconds=36;
function plunge(u,still=false){
 const rise=still?.954:min(1,1.5*u);
 const show=still?1:step(.355,.537,u);
 const brace=still?.88:step(.52,.672,u);
 const heave=still?0:bell(u,.670,.011);
 // The fall continues between the two pressure fronts. The lens overtakes
 // the knuckles and passes the quiet ridges on the other side of the wrist.
 const hook=still?0:step(.68,.696,u);
 const snatch=still?0:step(.89,.909,u);
 const fall=still?0:.235*hook+.253*step(.687,.781,u)+.146*step(.767,.906,u)
                        +.219*snatch+.147*step(.899,.945,u);
 const first=still?0:step(.677,.682,u)*(1-step(.692,.722,u));
 const last=still?0:step(.889,.894,u)*(1-step(.901,.932,u));
 const velocity=still?0:min(1,first+.82*bell(u,.731,.034)+.49*bell(u,.782,.014)+last+.57*bell(u,.913,.012));
 const squeeze=still?0:.12*step(.692,.772,u)+.326*step(.782,.894,u)+.554*step(.887,.942,u);
 const crush=still?0:step(.698,.791,u);
 const yaw=still?0:-.17*step(.516,.68,u)-.53*hook-2.10*step(.684,.792,u)
                   -.476*step(.774,.906,u)-1.025*step(.89,.942,u);
 // A single continuous break in the silt. Still and live play never
 // pass through the hanging reefs or uncover the seam in the rock.
 const reverse=!still&&u>=.787;
 const glimpse=still?0:step(.787,.806,u)*(1-step(.886,.908,u));
 const foam=still?0:step(.769,.785,u)*(1-step(.789,.806,u));
 const dark=still?.56:min(1,.21*step(.05,.283,u)+.308*step(.282,.53,u)
           +.068*step(.56,.715,u)+.048*step(.717,.797,u)+.366*step(.89,.951,u));
 const cloak=still?1:step(.139,.435,u);
 const glint=still?.48:.30*step(.386,.679,u)+.022*bell(u,.438,.03)
       +.59*bell(u,.701,.025)+.42*bell(u,.75,.019)-.28*step(.758,.787,u)
       +.19*step(.787,.816,u)*(1-step(.872,.90,u))+.68*bell(u,.897,.012);
 return {u,still,rise,show,brace,heave,hook,fall,velocity,squeeze,crush,dark,depth:fall*106,yaw,cloak,glint,
   snatch,first,last,reverse,glimpse,foam};
}
function abyss(ev){
 return ev?.guided&&(ev.kind==='grasp'||ev.kind==='ascension')?plunge(ev.u,ev.still):null;
}

return {step,handSeconds,plunge,abyss};})();

const {adjustPad,buildNail}=(()=>{
// The nail grows out of a returned proximal fold. All coordinates are in
// the last phalanx, with the dorsal face looking down its local -Z axis.
const {sin,cos,abs,exp,min,max,pow,sqrt,PI}=Math;
const smooth=(a,b,t)=>{const v=max(0,min(1,(t-a)/(b-a)));return v*v*(3-2*v)};
const bell=(d,w)=>exp(-d*d/(w*w));
const arch=(u,x)=>.729-.097*(1-smooth(.793,.872,u))-.093*smooth(.80,.952,u)-.236*pow(max(0,(u-.892)/.132),2)-.843*x*x-.31*x*x*x*x;
function adjustPad(local,u,c,s,digit,radius){
 if(u<.77||c>-.13)return;
 // Return the shell under the keratin. Round out the distal fingertip
 // between the ridges of the basalt to meet the two lateral folds.
 const grip=smooth(.757,.809,u)*smooth(-.13,-.60,c);
 const x=local.x/radius;
 const target=-(arch(u,x)-.074)*radius;
 local.y*=1-.94*grip;
 local.z+=grip*(max(local.z,target)-local.z);
}
function buildNail({T,end,digit,thumb,length,radius,q,name,protect,pull,shock}){
 const f2=thumb?.748:.768;
 const pos=[],colors=[],data=[],kind=[],triangles=[];
 const vertex=(x,y,z,a,b,part,wear,shade)=>{
  pos.push(x*radius,(y-f2)*length,-z*radius);
  data.push(a,b,part,wear);
  const k=part>1.5?0x354648:part>.5?0x999584:0x69655e;
  const tint=new T.Color(k);
  const lum=shade*(.95+.053*cos(39*a+17*b+digit));
  colors.push(tint.r*lum,tint.g*lum,tint.b*lum);
  kind.push(3);
  return kind.length-1;
 };
 const stitch=(x,y,z,w)=>triangles.push(x,y,z,z,w,x);
 const root=[.816,.811,.813,.815,.804][digit];
 const tip=[1.018,1.013,1.023,1.014,1.009][digit];
 const fracture=[-.18,.38,-.47,.16,.55][digit];
 const profile=(a,b)=>{
  const aa=a*a;
  const x=a*(thumb?.492:.467)*(1+.061*sin(PI*b)-.113*b*b-.025*cos(5*b+digit))+.014*b*sin(4*b+digit);
  const y0=root+.017*aa+.011*aa**4+.002*sin(3*a+digit);
  const chipped=.009*bell(a-fracture,.068)+.004*bell(a+.57*fracture,.108)+.00045*sin(a*31+digit*2)+.0015*cos(6*a+digit);
  const y1=tip-.014*aa-.024*aa**5-chipped;
  const y=y0+(y1-y0)*b;
  // A crown over the matrix that flattens into a translucent, chipped lip.
  const z=arch(y,x)+.011*sin(2*b+digit+4*a)+.0039*sin(a*21+digit+.65*sin(5*b))-.015*aa**5;
  return [x,y,z];
 };
 const A=[18,24,28,36][q],B=[13,18,20,26][q];
 const stride=A+1,around=[];
 for(let j=0;j<=B;j++)for(let i=0;i<=A;i++){
  const a=i/A*2-1,b=j/B;
  const [x,y,z]=profile(a,b);
  const sides=smooth(.76,1,abs(a))*(1-smooth(.56,.94,b));
  const crescent=1-smooth(.105,.173,b+.154*a*a);
  const shade=(.81+.67*crescent-.47*sides+.47*smooth(.77,.99,b))*(.33+.67*smooth(0,.13,b));
  const idx=vertex(x,y,z,a,b,0,0,shade);
  if(j&&i)stitch(idx,idx-stride,idx-stride-1,idx-1);
 }
 for(let i=0;i<A;i++)around.push(i);
 for(let j=0;j<B;j++)around.push(A+stride*j);
 for(let i=A;i>0;i--)around.push(i+stride*B);
 for(let j=B;j>0;j--)around.push(stride*j);
 // A partly detached lip over a dark seam. Successive returns control
 // the bevel and thickness, then sink the bed into the finger.
 let prev=around;
 for(const [k,depth,scale,tuck,shade] of [
   [1,.011,1.012,.001,1.1],[1,.052,1.016,.002,1.0],
   [1,.072,.997,.003,.65],[3,.084,.959,.011,.14],
   [3,.122,.921,.021,.26],[3,.304,.829,.046,.69]]){
  const next=around.map(i=>{
   const a=data[4*i],b=data[4*i+1],free=smooth(.67,1,b);
   const slide=tuck*free,rt=1+(scale-1)*(1-.28*free);
   return vertex(pos[3*i]/radius*rt,pos[3*i+1]/length+f2-slide,-pos[3*i+2]/radius-depth,a,b,k,depth,shade);
  });
  for(let i=0;i<prev.length;i++){
   const p=(i+1)%prev.length;stitch(prev[i],prev[p],next[p],next[i]);
  }
  prev=next;
 }
 // The bed is sealed across the underside of the free edge.
 const center=vertex(0,.881,.215,0,.5,3,1,.15);
 for(let i=0;i<prev.length;i++)triangles.push(center,prev[i],prev[(i+1)%prev.length]);
 // Sculpt the cuticle as a single sweep embracing both sides. Its
 // inner wall turns away from the light, incising a fine dark channel.
 const path=[];
 for(let j=B;j>0;j--)path.push([-1,j/B*.814]);
 for(let i=0;i<=A;i++)path.push([i/A*2-1,0]);
 for(let j=1;j<=B;j++)path.push([1,j/B*.814]);
 const roll=[[-.017,-.054,.09],[-.016,.003,.19],[-.012,.019,.96],[.006,.02,.67],[.023,.032,1.05],[.039,.025,.92],[.091,-.009,.82],[.151,-.099,.74],[.143,-.293,.62]];
 for(let i=0;i<path.length;i++){
  const [a,b]=path[i];
  const [x,y,z]=profile(a,b),v=profile(...path[max(0,i-1)]),w=profile(...path[min(path.length-1,i+1)]);
  const dx=w[0]-v[0],dy=(w[1]-v[1])*length/radius;
  const inv=1/max(.00001,Math.hypot(dx,dy)),wx=dy*inv,wy=-dx*inv;
  const side=abs(wx),width=.92+.105*sin(8*a+34*b+digit)+.064*sin(13*a+65*b);
  const endT=smooth(.49,.814,b),gain=(1-.82*endT)*width;
  for(let j=0;j<roll.length;j++){
   const [d,h,shade]=roll[j];
   const xx=x+wx*d*gain,yy=y+wy*d*gain*radius/length;
   const lift=z+(h-.63*side*d)*gain-.152*endT+.008*cos(21*b+10*a+digit)+.005*sin(9*a+42*b+1.55*j)-.048*smooth(.04,.16,d);
   const idx=vertex(xx,yy,lift,a,b,2,j/(roll.length-1),shade);
   if(i&&j)stitch(idx,idx-roll.length,idx-roll.length-1,idx-1);
  }
 }
 const g=new T.BufferGeometry();
 const attrib=(name,arr,n)=>g.setAttribute(name,new T.Float32BufferAttribute(arr,n));
 attrib('position',pos,3);attrib('rock',pos,3);attrib('color',colors,3);attrib('kind',kind,1);attrib('layer',data,4);
 g.setIndex(triangles);g.computeVertexNormals();g.computeBoundingSphere();
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{
   digit:{value:digit},protect:protect||{value:0},pull:pull||{value:1},shock:shock||{value:0},
   crack:{value:fracture}
 },vertexShader,fragmentShader});
 const obj=new T.Mesh(g,mat);obj.name='Shale nail · '+name;end.add(obj);return obj;
}
const vertexShader=`
 attribute vec3 color;
 attribute vec4 layer;
 varying vec4 nail;
 varying vec3 dye,N,wp;
 void main(){
   vec4 p=modelMatrix*vec4(position,1.);
   wp=p.xyz; N=normalize(mat3(modelMatrix)*normal);
   dye=color; nail=layer;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`;
const fragmentShader=`
 varying vec4 nail;
 varying vec3 dye,N,wp;
 uniform float protect,pull,shock,crack,digit;
 float knHash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
  v+=dot(v,v.zyx+19.19);
  return fract((v.x+v.y)*v.z);
 }
 float knNoise(vec2 v){
  vec2 p=floor(v),t=fract(v);
  t=t*t*(3.-2.*t);
  return mix(mix(knHash(p),knHash(p+vec2(1.,0.)),t.x),
             mix(knHash(p+vec2(0.,1.)),knHash(p+1.),t.x),t.y);
 }
 void main(){
  vec3 d=cameraPosition-wp;
  if(protect>.5&&d.y>0.&&wp.y>0.){
    vec2 ground=abs((wp.xz*cameraPosition.y-cameraPosition.xz*wp.y)/max(.001,d.y));
    float edge=max(ground.x-4.14,ground.y-4.82);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(smoothstep(0.,1.85,edge)<=grain)discard;
  }
  vec3 n=normalize(N),eye=normalize(d);
  if(dot(n,eye)<0.)n=-n;
  vec3 key=normalize(vec3(-.53,.82,.31)),back=normalize(vec3(.26,.71,-.86));
  float face=max(0.,dot(n,key)),cold=max(0.,dot(n,back)),rim=pow(1.-max(0.,dot(eye,n)),3.);
  float x=nail.x,y=nail.y;
  vec2 p=nail.xy+vec2(4.76,8.11)*digit;
  float low=knNoise(p*vec2(3.61,4.89));
  float salt=knNoise(p*vec2(17.6,23.45)+low*1.51);
  float pit=knNoise(p*vec2(56.4,87.9)+salt);
  // The grains start at the matrix. Longer fibres follow the curvature
  // of the plate and fracture into smaller strokes near the damaged tip.
  float u=p.x+.025*sin(y*5.7+digit)+.029*low+.0045*salt;
  float vein=knNoise(vec2(u*25.,p.y*1.66));
  float detail=1.-smoothstep(.008,.031,fwidth(x));
  float fibre=mix(.5,knNoise(vec2(u*97.,p.y*6.49)),detail);
  float lines=(vein-.5)*.69+(fibre-.5)*.61;
  float mark=abs(x)-.91+.053*salt;
  float part=nail.z;
  vec3 color;
  if(part<1.5){
   float aa=clamp(fwidth(x)*.58,.001,.034);
   float edge=smoothstep(.81,.924,y+.06*x*x+.057*salt-.023*low);
   float moon=1.-smoothstep(.112,.163,y+.19*x*x+.045*(salt-.5));
   float matrix=smoothstep(.003,.084,y)*(1.-.57*smoothstep(-.111,.07,mark)*(1.-edge));
   float groove=x-crack+.105*(1.-y)+.038*(salt-.5)+.016*(pit-.5);
   float gap=min(abs(groove),abs(groove-.43*max(0.,.88-y))+.107*max(.819-y,0.));
   float fissure=(1.-smoothstep(.005,.011+aa,gap))*smoothstep(.72,.963,y);
   float chip=(1.-smoothstep(.004,.013+aa,abs(gap-.021)))*smoothstep(.83,.975,y);
   float bruise=smoothstep(.32,.79,low+.28*vein-.045*salt);
   float wash=.75+.31*salt+.13*pit+.23*lines;
   vec3 base=mix(vec3(.82,.74,.75),vec3(.47,.53,.62),bruise);
   base=mix(base,vec3(1.13,1.05,.91),max(moon*.75,edge*.82));
   base*=dye*(.76+.31*low)*wash*(1.+.48*lines)*(1.+.31*edge);
   // Diffuse light filtering through the nail bed, then a broad,
   // broken skylight reflection over the ridges on its upper surface.
   color=base*(vec3(.081,.134,.172)+vec3(.51,.69,.74)*face+.29*cold)*matrix;
   vec3 halfVec=normalize(eye+key);
   float gloss=pow(max(0.,dot(n,halfVec)),42.);
   float silk=pow(max(0.,dot(n,normalize(back+eye))),19.);
   float rough=(.61+.39*salt+.67*lines)*(.67+.33*pit);
   color+=vec3(.148,.201,.229)*(.71*gloss+.264*silk+.41*rim)*rough*(1.-.63*edge)*matrix;
   color+=vec3(.009,.011,.013)*moon*matrix+vec3(.032,.038,.039)*chip*(.39+.61*face);
   float ridges=.46*(vein-.5)+.58*(fibre-.5)+.17*(salt-.5);
   float caustic=exp(-66.*pow(abs(x+.26*y+.055*low-.47*dot(eye,key)-.14*sin(digit+3.*y)),2.));
   float glint=caustic*max(0.,.23+.64*ridges)*(.25+.75*face)*(.26+.74*cold);
   color+=vec3(.22,.31,.36)*glint*matrix*(1.-.64*edge);
   color*=1.-fissure*.96;
  }else{
   float c=nail.w;
   float grit=knNoise(vec2(x*32.+75.*y,21.*c)+low*1.8);
   float wrinkle=smoothstep(.48,.99,knNoise(vec2(x*6.5+7.*y,c*6.2)+salt*.59));
   float stain=(.31+.79*salt+.44*pit)*(.59+.71*low)*(.42+1.09*grit)*(1.-.59*wrinkle);
   color=dye*stain*(vec3(.047,.078,.101)+vec3(.34,.52,.57)*face+vec3(.12,.23,.28)*cold);
   color+=vec3(.061,.115,.151)*rim*salt*(.43+.57*face);
   color*=part>2.5?.36:1.;
  }
  float blue=smoothstep(4.,39.,length(d));
  color*=mix(.55,.94,smoothstep(4.,17.,wp.y))*(1.-.21*blue-.34*(1.-pull));
  color+=vec3(.0017,.0048,.0068)*blue*(1.1-.55*pull);
  color+=vec3(.16,.24,.23)*shock*face*face*(.032+.052*salt);
  gl_FragColor=vec4(color,.196);
  #include <colorspace_fragment>
 }`;

return {adjustPad,buildNail};})();

const {createWrack}=(()=>{
// Holdfasts are indexed into the actual moving skin. Every blade has a
// different frill, spring and pitch, but shares the surge with its neighbours.
// Everything is evaluated from chapter time so pausing and scrubbing work.


const {sin,cos,PI,max,min,sqrt,abs}=Math;
function createWrack(T,hand,q,stone){
 let seed=3495830;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const tau=PI*2;
 const palette=[0x47502e,0x4e5435,0x263d2b,0x405436,0x1e3930,0x3f4a28,0x514331,0x4c5d39,0x274537].map(k=>new T.Color(k));
 const roots=[],rgb=[],local=[],ix=[],warp=[];
 function blade(root,length,width,phase,tone,down,azimuth){
  const start=rgb.length/3;
  const n=length<.7?3:length<1.56?5:length<3?8:[9,12,14,16][q];
  const split=length>1.3&&rnd()<.39,saw=split?.32:.12;
  const freq=4.4+rnd()*6.6,twist=(rnd()-.5)*8.6,rim=rnd()*.93+.74;
  for(let j=0;j<=n;j++){
   const f=j/n;
   const tooth=j===n?.006:.99+saw*sin(phase+11*f)+(j%2?saw:-saw);
   const w=width*tooth*(.21+.8*sin(PI*f)**.72);
   const phi=phase+twist*f+.56*cos(f*9+phase);
   const z=sin(phi),x=cos(phi),y=.24*sin(azimuth+f*9.8);
   warp.push(x*w,z*w,y*w,freq*f,1/(.18+3.4*f),.1*f*f);
   for(let side=-1;side<=1;side+=2){
    const g=(.33+.74*sqrt(f)+.164*rnd())*(side===1?rim:.94);
    rgb.push(tone.r*g,tone.g*g,tone.b*g);
    local.push(side,f*length,phase);
   }
   if(j){const i=start+2*j;ix.push(i-2,i-1,i,i,i-1,i+1)}
  }
  root.blades.push({start,n,span:length/n,phase,down,ax:cos(azimuth),ay:sin(azimuth)});
 }
 function grow(g,N,rows,base=-1){
  const palm=base>=0,phaseDigit=roots.length*.87;
  // Put the darkest growth in damp hollows. Recolour in rest space to
  // retain the same patch outlines through all three bending joints.
  const {position,normal,color,rock}=g.attributes;
  for(let j=0;j<position.count;j++){
   const x=rock.getX(j),y=rock.getY(j),z=rock.getZ(j);
   const bed=.42+.18*cos(2.46*x-.28*z+sin(3*y))+.23*sin(2.78*z-.81*y+sin(7.11*x))+.21*rnd();
   const f=min(1,max(0,(bed-.29)*1.63));
   color.setXYZ(j,color.getX(j)*(1-.24*f),color.getY(j)*(1+.34*f),color.getZ(j)*(1-.68*f));
  }
  const count=(palm?[50,90,117,140]:[13,23,31,40])[q];
  for(let k=0;k<count;k++){
   // Bias to lateral and dorsal folds. Keep a collar of bare skin under
   // the nail, and the stone in the centre of the palm entirely clear.
   let a=(k*2.399963+rnd()*.77)%tau;
   let r;
   if(palm){
    r=rnd()<.21?base*(.68+.32*rnd()):base+(.17+.78*rnd())*rows;
    a=(1.38+.62*(rnd()-.5))*(k%2?-1:1);
    if(k%3===0){
     // A fringe of older growth across the top surface of the wrist.
     // Give the upper palm two long bare furrows either side of the board.
     a=(.14+.77*abs(sin(k*1.467)))*(k%2?-1:1);
     r=base+(.21+.29*sin(k*1.234))*rows;
    }else if(k%5===1){
     // Inner beds trail around either side of the raised sanctuary.
     a=(.46+.13*sin(k*.38))*(k%2?-1:1);
     r=base+(.63+.139*cos(k*.94))*rows;
    }
   }else{
    if(k%3===0)a=PI+(rnd()-.5)*1.87;
    const u=k%4===1?.564+.135*rnd():.032+.648*rnd();
    r=(u+.138)*rows/1.138;
    if(k%6===1){
     a=PI+.92*cos(1.54*k+.87*phaseDigit);
     r=(.847+.035*sin(1.98*k+phaseDigit))*rows/1.138;
    }
   }
   const index=Math.round(r)*N+Math.round(N*(1+a/tau))%N;
   const root={i:3*index,p:position.array,n:normal.array,blades:[]};roots.push(root);
   const phase=3.4*rnd()+a*.4+r*.053,azimuth=rnd()*tau;
   const tone=palette[Math.floor(rnd()*palette.length)];
   const down=rnd()>(palm?.68:k%6===1?.86:.25)?-1:.49;
   const len=(.81+3.97*rnd()**1.3)*(palm?1.25:k%6===1?.74:1);
   const width=.082+.133*rnd();
   const group=q?3+(rnd()<.48?1:0):3;
   for(let b=0;b<group;b++){
    const hue=b===0?tone:palette[Math.floor(rnd()*palette.length)];
    blade(root,len*(b?.42+.61*rnd():1),b===2?.031:width*(1-b*.148),phase+.533*b,hue,down,azimuth+.67*b);
   }
   // Short mossy tufts soften the joins between rock and the long blades.
   for(let b=0;b<(q?5:2);b++)
    blade(root,.18+rnd()*.46,.034+.092*rnd(),phase+.55*b,tone,.69*sin(b),azimuth+b*2.4);
  }
 }
 function finish(){
  const g=new T.BufferGeometry(),F=T.Float32BufferAttribute;
  const p=new T.BufferAttribute(new Float32Array(rgb.length),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',p);g.setAttribute('color',new F(rgb,3));
  g.setAttribute('rock',new F(local,3));g.setAttribute('kind',new F(new Float32Array(rgb.length/3),1));
  g.setIndex(ix);
  const mat=new T.ShaderMaterial({
   uniforms:stone.uniforms,side:T.DoubleSide,vertexShader:stone.vertexShader,
   fragmentShader:`
   varying vec3 dye,localP,N,wp;
   varying float role;
   uniform float protect,pull;
   void main(){
    vec3 v=cameraPosition-wp;
    if(protect>.5&&v.y>0.&&wp.y>0.){
     vec2 ground=abs((wp.xz*cameraPosition.y-cameraPosition.xz*wp.y)/max(.001,v.y));
     if(ground.x<5.7&&ground.y<6.38)discard;
    }
    v=normalize(v);
    vec3 n=normalize(N);
    float incidence=abs(dot(n,v));
    float rim=pow(1.-min(1.,incidence),3.);
    float side=abs(dot(n,vec3(-.51,.82,.24)));
    float stipe=1.-smoothstep(.0,.16,abs(localP.x));
    float filaments=.87+.13*sin(localP.x*22.+.76*sin(localP.z+localP.y*11.));
    vec3 deep=dye*(.23+.51*side)*filaments*vec3(.8,1.,1.18)*(1.+.28*stipe);
    deep+=vec3(.009,.021,.018)*rim*(.4+.6*side);
    gl_FragColor=vec4(deep*(.58+.42*pull),.196);
    #include <colorspace_fragment>
   }`});
  const mesh=new T.Mesh(g,mat);
  mesh.name='Wrack · kelp and sea moss';mesh.frustumCulled=false;hand.add(mesh);
  const normal=new T.BufferAttribute(new Float32Array(rgb.length),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('normal',normal);
  const w=new Float32Array(warp),out=p.array,norm=normal.array;
  let prev=-1,prevRise=-1,prevGrip=-1,prevDepth=-1;
  return (time,rise,grip,depth)=>{
   if(prev===time&&prevRise===rise&&prevGrip===grip&&prevDepth===depth)return;
   prev=time;prevRise=rise;prevGrip=grip;prevDepth=depth;
   // The drag front picks up the trailing tips first and combs everything
   // upwards. Local +Z is the normal to the centre of the palm.
   const surge=min(1,sqrt(max(0,depth)*.068)),t=.83*time+.077*depth;
   // The wrist is towards -Y in hand space. The slack at the end of
   // each breath travels along the blade instead of snapping it around.
   const now=respiration(time).flow,late=respiration(time-.69).flow;
   const intake=step(53,62,depth)*(1-step(66,88,depth));
   for(const root of roots){
    const {p:A,n:B,i}=root;
    const x=A[i],y=A[i+1],z=A[i+2],nx=B[i],ny=B[i+1],nz=B[i+2];
    const pulse=t+.41*x-.23*y+.17*z;
    const drift=.22+.17*surge+.29*sin(.67*pulse);
    const flowX=drift-surge*.049*y,flowY=-.057-.183*surge+.22*cos(.53*pulse)+surge*.049*x;
    const load=(.52-.46*surge)*(.92+.14*sin(.43*x+.58*y));
    for(const blade of root.blades){
     const {start,n,span,ax,ay,phase,down}=blade;
     const angle=pulse+.47*phase;
     const draw=load*now+.73*intake,lag=load*(late-now)/n;
     const fx=flowX+.39*ax-.42*draw,fy=flowY+.39*ay-.91*draw,fz=down*(1-surge)+1.19*surge;
     let X=x,Y=y,Z=z;
     for(let j=0,k=start*3;j<=n;j++,k+=6){
      const a=w[k],b=w[k+1],c=w[k+2];
      if(j){
       const weight=w[k+4],bend=angle-w[k+3];
       const s=.66*sin(bend),f=.51*cos(bend);
       const dx=fx+nx*weight+s-.42*j*lag,dy=fy+ny*weight+f-.91*j*lag,dz=fz+nz*weight+.64*f+surge*w[k+5];
       const d=span/sqrt(dx*dx+dy*dy+dz*dz+.00001);
       X+=dx*d;Y+=dy*d;Z+=dz*d;
       // Comb any inward-growing tips around the protected court.
       if(abs(X)<2.54&&abs(Y)<2.54){
        const r=2.54/sqrt(X*X+Y*Y+.00001);
        if(r>1.){X*=r;Y*=r}
       }
       // Evaluate both edge normals directly from this stipe segment.
       const U=b*dz-c*dy,V=c*dx-a*dz,W=a*dy-b*dx;
       const inv=1/sqrt(U*U+V*V+W*W+1.e-17);
       norm[k]=norm[k+3]=U*inv;norm[k+1]=norm[k+4]=V*inv;norm[k+2]=norm[k+5]=W*inv;
       if(j===1)for(let m=0;m<6;m++)norm[k-6+m]=norm[k+m];
      }
      out[k]=X-a;out[k+1]=Y-b;out[k+2]=Z-c;
      out[k+3]=X+a;out[k+4]=Y+b;out[k+5]=Z+c;
     }
    }
   }
   p.needsUpdate=normal.needsUpdate=true;
  };
 }
 return {grow,finish};
}

return {createWrack};})();

const {createTitan}=(()=>{


// The Hand Beneath the City. In the resting silhouette the four long
// digits read as reefs. Each sleeve spans three articulated phalanges.
// The carved stone, bronze galleries and ruined spires move with the bone.
const {sin,cos,PI,abs,pow,min,max,exp}=Math,TAU=2*PI;
const clamp=v=>max(0,min(1,v)),ramp=(a,b,t)=>{const v=clamp((t-a)/(b-a));return v*v*(3-2*v)};
const bump=(d,w)=>exp(-d*d/(w*w));
const vs=`
 attribute vec3 color;
 attribute vec3 rock;
 attribute float kind;
 varying vec3 dye,localP,N,wp;
 varying float role;
 void main(){
   vec4 p=modelMatrix*vec4(position,1.);
   wp=p.xyz;localP=rock;N=normalize(mat3(modelMatrix)*normal);
   dye=color;role=kind;gl_Position=projectionMatrix*viewMatrix*p;
 }`;
const fs=`
 varying vec3 dye,localP,N,wp;
 varying float role;
 uniform float hour,pull,shock,protect,descent;
 float hash(vec3 p){
  p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
 }
 float titanGranite(vec3 a){
  vec3 p=floor(a),t=fract(a);
  t=t*t*(3.-2.*t);
  vec3 b=vec3(1.,0.,0.);
  return mix(mix(mix(hash(p),hash(p+b),t.x),mix(hash(p+b.yxz),hash(p+b+b.yxz),t.x),t.y),
      mix(mix(hash(p+b.yyx),hash(p+b+b.yyx),t.x),mix(hash(p+b.yzx+b.yyx),hash(p+1.),t.x),t.y),t.z);
 }
 void main(){
  vec3 d=cameraPosition-wp;
  if(protect>.5&&d.y>0.&&wp.y>.0){
    vec2 ground=abs((wp.xz*cameraPosition.y-cameraPosition.xz*wp.y)/max(.001,d.y));
    // Leave a soft, stable margin around the active lanes during play.
    float edge=max(ground.x-4.14,ground.y-4.82);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(smoothstep(0.,1.85,edge)<=grain)discard;
  }
  vec3 eye=normalize(d);
  vec3 n=normalize(N);
  if(dot(eye,n)<0.)n=-n;
  float a=titanGranite(localP*1.27);
  float b=titanGranite(localP*5.6+a);
  float salt=titanGranite(localP*vec3(13.,4.,15.)+a*2.5);
  float bands=sin(24.*localP.y+7.34*a-2.5*b);
  float vein=smoothstep(.87,1.,bands)*smoothstep(.29,.66,b);
  float rough=smoothstep(.33,.71,salt*.76+.24*b);
  vec3 v=mix(n,normalize(n+vec3(salt-.5,b-.5,a-.5)*.55),.67);
  vec3 key=normalize(vec3(-.52,.85,.24)), back=normalize(vec3(.32,.54,-.92));
  float face=clamp(dot(v,key)*.73+.27,0.,1.);
  float rim=pow(1.-max(0.,dot(n,eye)),2.56);
  float fringe=pow(max(0.,dot(back,v)),1.8);
  // Obsidian worn to dull anthracite. The blue grazing reflection
  // breaks on the ribs of the fingers, leaving the undersides in shadow.
  float grime=titanGranite(localP*vec3(5.2,.83,5.2)+vec3(a,salt,b));
  float faults=1.-smoothstep(.018,.087,abs(b-.38+.15*(a-.5)));
  float ribs=sin(112.*localP.y+24.*grime+6.*b);
  vec3 color=dye*(vec3(.028,.047,.062)+face*vec3(.29,.39,.42)+fringe*vec3(.084,.282,.319));
  color*=mix(.57,1.22,grime)*(.91+.11*ribs-.51*faults);
  color*=.53+.76*a+.38*rough-.24*vein;
  color+=rim*(.017+.131*face)*vec3(.44,.78,.92)*(.29+.83*salt)*(.36+.64*fringe);
  color+=vec3(.12,.23,.249)*pow(max(0.,dot(reflect(-eye,v),key)),46.)*(.017+.47*rough);
  if(role>.5&&role<1.5){
   color+=vec3(.49,.302,.127)*(.34+.66*rough)*max(0.,dot(normalize(key+eye),v))*.22;
  }
  if(role>2.5){
   // The folded undercut of the nail has no polished limestone rind.
   float lines=sin(63.*localP.x+3.5*b+2.6*a+.47*salt);
   float split=1.-smoothstep(.006,.036,abs(grime+.15*a-.432));
   float gloss=pow(max(0.,dot(normalize(eye+key),n)),23.);
   color=(.28+.65*face)*dye*(.71+.112*lines+.39*a)*(.64+.62*grime-.36*split);
   color+=vec3(.15,.192,.21)*(.63*gloss+.29*rim)*(.6+.18*lines+.45*salt);
  }else if(role>1.5)color=dye*(.69+.24*pull+.08*sin(hour*2.3+wp.x*14.)+1.21*shock);
  // Suspended minerals under the arch. Keep the distant silhouettes
  // distinct from the backlight between the fingers.
  float depthTint=mix(.5,.9,smoothstep(7.,20.,wp.y+descent));
  float blue=smoothstep(4.,39.,length(d));
  float extinction=1.-.23*blue-.38*(1.-pull);
  color*=extinction*depthTint;
  color+=vec3(.0017,.0048,.0068)*blue*(1.1-.55*pull);
  color+=vec3(.17,.24,.23)*shock*face*face*(.053+.058*rough);
  // Opaque pass. Mark the basalt in the offscreen matte for the
  // separate water scatter term used at the end of the descent.
  gl_FragColor=vec4(color,mix(.196,1.,smoothstep(12.,26.,-localP.y)));
  #include <colorspace_fragment>
 }`;
function interpolate(points,x){
 let i=1;
 while(i<points.length-1&&x>points[i][0])i++;
 const a=points[i-1],b=points[i];return a[1]+(b[1]-a[1])*ramp(a[0],b[0],x);
}
function createTitan({T,root,quality,seed=1}){
 const q=quality|0;
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion();
 const hand=new T.Group();hand.name='The Hand Beneath the City';root.add(hand);
 const stone=new T.ShaderMaterial({uniforms:{hour:{value:0},descent:{value:0},pull:{value:0},shock:{value:0},protect:{value:1}},
   side:T.DoubleSide,vertexShader:vs,fragmentShader:fs});
 let rstate=38423;const rng=()=>((rstate=Math.imul(rstate,1664525)+1013904223>>>0)/4294967296);
 const rock=new T.Color(0x414b4a),limb=new T.Color(0x45514f),bronze=new T.Color(0x886842),
  pale=new T.Color(0x686f70),black=new T.Color(0x242b30),flame=new T.Color(0xffcc81);
 const euler=new T.Euler(0,0,0,'ZYX');
 function geometry(parent,name){
  const pos=[],colors=[],tex=[],kind=[],ix=[];
  function point(x,y,z,c,f=1,k=0){
   pos.push(x,y,z);colors.push(c.r*f,c.g*f,c.b*f);tex.push(x,y,z);kind.push(k);
   return pos.length/3-1;
  }
  function join(a,b,c,d){ix.push(a,b,c,a,c,d)}
  function bridge(n,first){
   for(let i=0;i<n;i++){
    const a=first+i,b=first+(i+1)%n;
    join(a,b,b+n,a+n);
   }
  }
  // All sweeps wind counterclockwise looking from outside the stone.
  function lathe(x,z,y,r,h,c,profile,sides=7,role=0,lean=0){
   const shift=rng()*1.7;
   for(let j=0;j<profile.length;j++){
    const [u,a,f=1]=profile[j],first=pos.length/3;
    for(let k=0;k<sides;k++){
     const angle=k/sides*TAU+shift;
     point(x+sin(angle)*a*r+lean*u,y+u*h,z+cos(angle)*a*r,c,f*(.88+.21*rng()),role);
    }
    if(j)bridge(sides,first-sides);
   }
  }
  function draw(dynamic=false){
   const g=new T.BufferGeometry();
   const att=(key,a,n)=>g.setAttribute(key,new T.Float32BufferAttribute(a,n));
   att('position',pos,3);att('color',colors,3);att('rock',tex,3);att('kind',kind,1);g.setIndex(ix);
   g.computeVertexNormals();g.computeBoundingSphere();
   const item=new T.Mesh(g,stone);
   parent.add(item);item.name=name;
   if(dynamic){
    g.attributes.position.setUsage(T.DynamicDrawUsage);
    g.attributes.normal.setUsage(T.DynamicDrawUsage);
    item.frustumCulled=false;
   }
   return g;
  }
  return {point,join,bridge,lathe,draw};
 }
 // Palm and wrist. The metacarpals fan out under ridges running into
 // the four roots. Carve two transverse lines across the cupped palm.
 const heel=geometry(hand,'The continental shelf');
 const aCount=[43,68,82,100][q],rows=[35,61,83,96][q];
 const offsets=[-6.54,-2.49,1.88,6.03];
 // The longitudinal and transverse arches are cupped around the court.
 // They continue unbroken from the wrist through each finger socket.
 const basin=(x,h)=>.028*x*x+.157*max(0,h-1.53)**1.58-1.16*ramp(-3,-9,h)-.054*min(9,max(0,-h-6))**2-.98*max(0,-h-15);
 // Continue past the wrist into the abyss. Portrait cameras see far
 // below the heel of the hand. Preserve the existing sampling and seed.
 const extension=q?26:13;
 for(let j=-extension;j<=rows;j++){
  const u=max(0,j)/rows,h=j<0?-15+25*j/extension:u*23-15;
  const forearm=ramp(-15,-35,h);
  const w=interpolate([[-15,5.83],[-5.5,6.11],[-1.4,7.46],[2.75,8.61],[5.64,8.19],[7.21,7.79],[8,.09]],h)+1.38*forearm;
  for(let i=0;i<aCount;i++){
   const theta=i/aCount*TAU,s=sin(theta),c=cos(theta);
   const x=w*s;
   const mound=1.47*bump(x-5.87,2.65)*bump(h-.41,3.38)+.96*bump(x+5.68,2.064)*bump(h+.59,4.18);
   const furrow=exp(-((h-3.32+.13*x-.038*x*x)**2)/.089)+.86*bump(h-1.63-.289*x,.182)
     +.84*bump(x-2.69-.126*(h-.12)**2,.159)*bump(h,4.72)+.75*bump(x+2.94+.091*(h+.52)**2,.17)*bump(h+1.17,4.71);
   // The creases branch around the thumb pad and terminate across
   // the wrist. Each branch is carved into the same shelf as the board.
   const line=Math.abs(x-1.93-.21*h-.104*(h+2.25)**2+.081*sin(5*h));
   const life=bump(line,.295)*bump(h+2.15,4.96)+.62*bump(x+2.1-.46*(h+3.6),.23)*bump(h+4,2.21)
     +.66*bump(h+5.81+.27*cos(.84*x)-.111*x,.232)*bump(x+1.33,3.02);
   const crag=sin(14*theta+h*.247)*sin(4.26*h+theta*3)+.64*sin(theta*33-h*2.9);
   const pad=offsets.reduce((sum,r,k)=>sum+(.46+.42*ramp(-2,5,h))*bump(x-r*(.69+.31*u),1.267),0);
   const lev=1.1*sin(.22*x+.9)+.24*cos(1.63*x);
   const mass=2.36+.937*forearm-.427*ramp(2.7,7,h)+mound+pad+.136*crag-.355*furrow-.45*life;
   const shade=(.62+.32*(j<0?.53+.412*sin(theta*7+2.2*h):rng()))*max(.06,1.-.54*furrow)*(.51+.49*pad)*(.38+.61*u)*max(.09,1.-.77*life);
   heel.point(x+.089*crag,h+lev*ramp(5.,8.,h),mass*c+basin(x,h),rock,shade);
  }
  if(j>-extension)heel.bridge(aCount,(j+extension-1)*aCount);
 }
 const wrack=createWrack(T,hand,q,stone);
 wrack.grow(heel.draw(),aCount,rows,extension);
 const temple=[[0,1,.56],[.55,.91,.84],[.58,1.08,1.06],[.63,1.06,.86],[.66,.78,.92],[.83,.78,.78],[.84,.87,1.1],[1,.025,1.1]];
 const lamp=[[0,1],[1,.8]];
 const cuff=[[0,.98,.33],[.056,1.04,.87],[.109,1.055,1.13],[.156,1.018,.51],[.263,1,.93],[.732,1,.75],[.824,1.027,.57],[.87,1.052,1.08],[.96,1.044,.75],[1,.994,.38]];
 function abbey(parent,radius,scale,index){
  const b=geometry(parent,'The drowned abbey '+index),n=q===0?11:22;
  // Scale cues: a tarnished ring with little gold ribs, and the remains
  // of an entire precinct built on its upper ledge.
  const r=radius*1.076;
  b.lathe(0,0,-.41*scale,r,.97*scale,bronze,cuff,q===0?28:58,1);
  for(let i=0;i<n;i++){
   const a=i*TAU/n, x=sin(a)*r,z=cos(a)*r;
   b.lathe(x,z,-.23*scale,.086,.63*scale,bronze,[[0,1,.58],[.23,1.3,1.04],[.79,1,.7],[1,1.5,1.25]],5,1);
   if(i%3!==1)b.lathe(x*.99,z*.99,.407,.187,.34+rng()*.83,black,temple,6,0,.11*rng());
   if(cos(a)>.05)b.lathe(x*1.055,z*1.055,.064,.04,.076,flame,lamp,5,2);
  }
  b.draw();
 }
 const axes=[V(1,0,0),V(0,1,0),V(0,0,1)];
 const roots=[
  [-6.38,6.28,-1.16,10.91,1.58,.428,.53,.92,.78],
  [-2.61,7.01,-.34,13.93,1.916,.184,.32,.83,.70],
  [1.62,7.26,-.02,15.42,2.073,-.074,.26,.74,.63],
  [5.74,6.35,-.48,13.48,1.86,-.343,.43,1.02,.72],
  [5.93,-1.225,1.08,10.26,2.30,-1.035,.274,.73,.87]
 ];
 const fingers=[];
 for(let digit=0;digit<5;digit++){
  const thumb=digit===4,[x,y,z,length,radius,splay,a0,a1,a2]=roots[digit];
  const names=['little','ring','middle','index','thumb'];
  const body=geometry(hand,'Phalanges · '+names[digit]);
  const N=[18,24,32,42][q],H=[44,64,86,107][q];
  const proportions=thumb?[.404,.344,.252]:[.435,.333,.232];
  const f1=proportions[0],f2=f1+proportions[1],l1=f1*length,l2=f2*length;
  const tail=V(x,y,z+basin(x,y)),pitch=Q(),dV=V(),q0=Q(),q1=Q(),q2=Q(),j1=V(),j2=V(),orientation=Q();
  const row=[];
  const knuckle=new T.Group();knuckle.name='Joint · '+names[digit];hand.add(knuckle);
  const end=new T.Group();end.name='Terminal · '+names[digit];hand.add(end);
  if(digit===1||digit===4)abbey(knuckle,radius*.967,thumb?1.14:.94,digit);
  const profile=[[-.146,.89],[-.077,1.05],[.031,1.09],[.159,.937],[.316,.79],[f1-.047,.878],[f1,.972],[f1+.049,.861],[f1+.17,.706],[f2-.038,.714],[f2,.786],[f2+.053,.714],[.902,.638],[.96,.466],[.993,.245],[1,.003]];
  // Columnar basalt on the flanks, compressed folds over the hinge, and
  // long calcified tendon bundles under a thin water-worn mantle.
  for(let j=0;j<=H;j++){
   const u=-.138+1.138*j/H,base=interpolate(profile,u)*radius;
   const bend=bump(u-f1,.059)+bump(u-f2,.04);
   const v=length*u;
   const qrow={v,ring:[],o:V(),r:Q()};row.push(qrow);
   for(let i=0;i<N;i++){
    const angle=i/N*TAU,c=cos(angle),s=sin(angle);
    const fold=(1.+sin(213*u+.666*sin(3.6*angle)+.98*cos(4*angle)))**3*.125*bend;
    const core=sin(angle*8+3.5*u+digit)*.063+.031*cos(14*angle+6*u+sin(29*u));
    const rockFace=.049*sin(16*angle+u*81.+digit)+.043*sin(28*angle+u*19)+.069*(rng()-.5);
    const recess=bump(abs(s)-.522,.161)*(.041+.094*bump(u-.4,.35));
    const radius=base*(1.+core+rockFace-.098*fold-recess);
    const h=(.072*sin(4*angle+u*15)+.045*sin(11*angle-9*u))*min(1,base);
    const local=V(s*radius,h,c*radius*(1.036-.075*u)+.071*base*sin(u*6.21));
    adjustPad(local,u,c,s,digit,roots[digit][4]);
    qrow.ring.push(local);
    const fac=(.794+.27*rng())*(1.-fold*.54)*(1.-recess*3.31)*(1.+core*3.4+rockFace*2.2)*(.67+.31*u);
    body.point(local.x,v+local.y,local.z,limb,fac);
   }
   if(j)body.bridge(N,(j-1)*N);
  }
  const g=body.draw(true),pos=g.attributes.position;
  wrack.grow(g,N,H);
  buildNail({T,end,digit,thumb,length,radius,q,name:names[digit],protect:stone.uniforms.protect,pull:stone.uniforms.pull,shock:stone.uniforms.shock});
  // Preserve the settlement's layout when geometry detail changes.
  for(let i=0;i<10*(q===0?9:16);i++)rng();
  // Ruined belfries and tiny warm windows on the tidal ledge of the
  // first knuckle. Buildings are rigid children of the moving segment.
  const settlement=geometry(knuckle,'The last parish · '+names[digit]);
  for(let i=0;i<(q?29:13);i++){
   const theta=rng()*TAU,w=.122+rng()*.22,rad=radius*(.88+.132*rng());
   const x0=sin(theta)*rad,z0=cos(theta)*rad;
   const h=.33+1.36*rng()**2*(i%9===2?1.57:1);
   const y0=-.51+rng()*.82;
   settlement.lathe(x0,z0,y0,w,h,rng()>.39?black:rock,temple,6,0,.146*sin(theta));
   if(z0>0)settlement.lathe(x0,z0+w*.857,y0+h*.271,.039,h*.18,flame,lamp,5,2);
  }
  settlement.draw();
  function solve(age,rest,grip){
   // Flexion travels from the little finger to the opposing thumb.
   const force=ramp([0,.083,.134,.174,.261][digit],1,grip);
   const rootBend=[.52,.69,.726,.565,.521][digit]*force;
   const off=[.036,.021,0,.094,.051][digit];
   const opening=ramp(.105+off,.475+off,age);
   const clench=ramp(.315+off,.68+off,age);
   const follow=ramp(.392+off,.733+off,age);
   const close=ramp(.509+off,.795+off,age);
   const settle=ramp(.784,.982,age);
   const late=(digit===2?1:.34)*ramp(.79,.932,age);
   const spring=(rest?0:.054)*sin(max(0,age-.655)*39)*exp(-max(0,age-.655)*12);
   const spread=thumb?-.74-.221*clench+.22*force:splay*(.79+.18*opening-.38*clench)+.04*settle+[ -.11,-.043,.035,.108,.16][digit]*force;
   // Roll the outside fingers in towards the palm. The thumb opposes
   // the four fingers from the side, never rotating on the same axis.
   const opposing=thumb?-.803-.182*follow-.045*force:digit===0?.42:digit===1?.196:digit===2?-.053:-.34;
   // The thumb swings up from the near side, the last digit to close.
   // A bowed base joins the vertical fingers to the horizontal palm.
   const lift=thumb?ramp(.226,.61,age):ramp(.094+off,.47+off,age);
   const hinge=thumb?-.253+.266*lift+.458*clench-.012*settle:-.82+.704*lift+a0*clench-.041*settle;
   q0.setFromEuler(euler.set(hinge+rootBend,opposing,spread));
   q0.premultiply(pitch.setFromAxisAngle(axes[0],PI*.5));
   q1.copy(q0).multiply(orientation.setFromAxisAngle(axes[0],.062+(a1+(thumb?.15:.025))*follow-(thumb?.015:.087)*settle+spring+(thumb?.195:.24)*force));
   q2.copy(q1).multiply(orientation.setFromAxisAngle(axes[0],.078+(a2+(thumb?.07:.19))*close-.011*settle+.203*late+.11*force));
   j1.set(0,l1,0).applyQuaternion(q0).add(tail);
   j2.set(0,l2-l1,0).applyQuaternion(q1).add(j1);
   knuckle.position.copy(j1);knuckle.quaternion.copy(q0);
   end.position.copy(j2);end.quaternion.copy(q2);
   let ix=0;
   for(const f of row){
    const v=f.v;
    if(v<l1)f.o.set(0,v,0).applyQuaternion(q0).add(tail);
    else if(v<l2)f.o.set(0,v-l1,0).applyQuaternion(q1).add(j1);
    else f.o.set(0,v-l2,0).applyQuaternion(q2).add(j2);
    if(v<(l1+l2)*.5)f.r.copy(q0).slerp(q1,ramp(l1-radius*.79,l1+radius*.79,v));
    else f.r.copy(q1).slerp(q2,ramp(l2-radius*.593,l2+radius*.593,v));
    for(const s of f.ring){
     dV.copy(s).applyQuaternion(f.r).add(f.o);pos.setXYZ(ix++,dV.x,dV.y,dV.z);
    }
   }
   pos.needsUpdate=true;g.computeVertexNormals();
  }
  fingers.push(solve);
 }
 const current=wrack.finish();
 let last=-3,previous=false,pressure=-1;
 return (t,u,still,cam,guided=false,grip=0,depth=0)=>{
  const awake=clamp(u||0);
  const rise=ramp(.112,.584,awake),curl=ramp(.34,.786,awake);
  // At rest only the tops break the silhouette, like weathered stacks.
  const recoil=still?0:.31*sin(48*max(0,awake-.655))*exp(-12*max(0,awake-.655));
  // Full scale from the opening shot. Nothing inflates during the reveal.
  // Cinematic and playable rigs each have a constant scale. The
  // cinematic palm is deeper so the same court rests above its creases.
  const scale=guided?4.52:3.16;
  hand.scale.setScalar(scale);
  hand.position.set(-.47+.3*rise,-29.10+17.25*rise+.958*curl+recoil+.56*grip,-2.18+1.09*rise+.69*curl);
  hand.position.y*=scale/3.16;
  hand.rotation.order='YXZ';
  hand.rotation.set(-PI*.5-.095*(1.-rise),-.093+.116*rise-.048*curl,.014*(1.-rise));
  stone.uniforms.protect.value=guided?0:1;
  if(last!==awake||previous!==still||pressure!==grip){
   for(const apply of fingers)apply(awake,still,grip);
   last=awake;previous=still;pressure=grip;
  }
  current(still?0:t,awake,grip,depth);
  stone.uniforms.pull.value=rise;
  stone.uniforms.descent.value=depth;
  stone.uniforms.shock.value=still?0:.46*bump(awake-.36,.031)+bump(awake-.655,.028);
  stone.uniforms.hour.value=still?0:t;
  hand.visible=guided||cam.position.z>-12;
 };
}


return {createTitan};})();

const {createShear}=(()=>{
// The shudder travels through the old foundations first. Heavy chips fall
// free, chalk hangs in the water and fine grains catch the passing front.
// All paths are evaluated from absolute time so a seek cannot add a burst.
function createShear({T,root,quality=1,variant=0,seed=0}){
 const q=Math.max(0,Math.min(3,quality|0)),{sin,cos,exp,min,max}=Math;
 const group=new T.Group();
 group.name='The shudder in the stone';group.visible=false;root.add(group);
 const district=root.getObjectByName('The sunken districts');
 let state=(seed^0x4d3457^variant*7919)>>>0;
 const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 const between=(lo,hi)=>lo+(hi-lo)*rand();
 const sat=v=>min(1,max(0,v));
 function ramp(v){const x=sat(v);return x*x*(3-2*x)}
 // Emitters sit on the outer cornices of the belfries, on the reliquary
 // ledges and in the sand below the last row of slate. Leave the face clear.
 const sites=[],down=variant===1?1.5:variant===2?2.1:0;
 for(const d of [-1,1]){
  const aisle=d<0?-3.971:variant===2?3.59:3.85;
  sites.push(
   [d*3.48,1.32+d*.51-down,-12.59],
   [d*10.77,4.56-down,-11.41],
   [d*6.25,(d>0?-.56:1.95)-down,-7.09],
   [aisle-d*.97,2.05,-6.96],
   [aisle+d*1.07,d>0?1.24:1.84,-6.92],
   [aisle,.045,-6.84]
  );
 }
 // Progress .36 and .655 are the arrival times at the doorway. Displaced
 // material moves much slower than this pulse.
 const arrival=(x,z,k)=>[.253,.36,.655][k]+.0063*(z+6.76)+.00015*x*x;
 const uniforms={wave:{value:0},current:{value:0},lift:{value:0},density:{value:0},rise:{value:new T.Vector2()}};
 // A repeating, two-channel distribution for the edges of the clouds.
 // Sampling two turbulent scales avoids circular, uniformly soft puffs.
 const n=64,texels=new Uint8Array(n*n*4);
 for(let c=0;c<2;c++){
  const field=new Float32Array(n*n);
  for(let len=16;len>=1;len>>=1){
   const m=n/len,size=m*m,src=Float32Array.from({length:size},rand);
   const weight=.39*Math.pow(len/16,.575);
   for(let y=0,i=0;y<n;y++){
    const v=(y/len)|0,fy=ramp(y/len-v),j=v*m,k=(v+1)%m*m;
    for(let x=0;x<n;x++,i++){
     const u=(x/len)|0,b=(u+1)%m,fx=ramp(x/len-u);
     const a0=src[j+u]*(1-fx)+src[j+b]*fx,a1=src[k+u]*(1-fx)+src[k+b]*fx;
     field[i]+=weight*((1-fy)*a0+fy*a1);
    }
   }
  }
  for(let i=0;i<n*n;i++)texels[4*i+c]=Math.round(255*sat(.057+field[i]));
 }
 const texture=new T.DataTexture(texels,n,n,T.RGBAFormat);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;texture.needsUpdate=true;
 const travel=`
  attribute vec4 surge;
  attribute vec4 grain;
  uniform float wave,current,lift,density;
  uniform vec2 rise;
  varying float gain,seedHue,turn;
  vec4 drift(){
   float age=(wave-surge.x)*24.;
   if(age<=0.||age>=surge.y){gain=0.;return vec4(0.,0.,2.,0.);}
   float f=age/surge.y;
   // Integrate an initial impulse under drag. A little dense material
   // settles out first. Fine flocs linger in the alternating eddies.
   float d=1.-exp(-1.87*age);
   float slip=age-d*.53476;
   float stone=surge.w,phase=grain.x*31.42;
   vec3 p=position;
   // Recover the height of the ledge at release. The cloud starts with
   // the ledge's vertical speed, then separates as the eddy slows.
   float k=clamp((surge.x-rise.x)*rise.y,0.,1.);
   p.y+=stone*(lift+5.*k*k*(3.-2.*k)+.669*rise.y*k*(1.-k)*d);
   p.z+=d*grain.w*surge.z;
   p.x+=d*grain.y*surge.z;
   p.y+=grain.z*d*surge.z;
   p.y-=(.036+.185*stone+.095*grain.x)*slip;
   p.y+=.16*sin(phase+current*.66+age*.57)*d;
   p.x+=.11*slip*(.5+sin(.87*p.z+age*.61+current*.28));
   p.z+=.079*slip*cos(p.x*.73+phase+age*.26);
   vec4 v=modelViewMatrix*vec4(p,1.);
   // Guard the field of play while orbiting at either end of the board.
   float nearSide=dot(normalize(cameraPosition.xz+vec2(.0001)),normalize(p.xz));
   float guard=1.-smoothstep(.08,.61,nearSide);
   if(p.y>.001&&p.y<cameraPosition.y){
    vec2 target=abs((p.xz*cameraPosition.y-cameraPosition.xz*p.y)/max(.001,cameraPosition.y-p.y));
    guard*=smoothstep(.04,.49,max(target.x-3.71,target.y-4.47));
   }
   gain=density*guard*surge.z*smoothstep(0.,.084,age)*(1.-smoothstep(.16,1.,f));
   gain*=smoothstep(.42,1.94,-v.z)*(1.-.58*smoothstep(11.,30.,-v.z));
   seedHue=grain.x;turn=phase+(.34+grain.y*.67)*age;
   return v;
  }`;
 function grains(mist){
  const n=(mist?[92,172,251,325]:[384,875,1320,1784])[q],g=new T.BufferGeometry();
  const xyz=[],surge=[],grain=[],corner=[],ix=[];
  for(let i=0;i<n;i++){
   const side=i%2?1:-1;
   const level=i%13<2?0:i%13<6?1:2;
   const tower=i%7<3;
   let x,y,z;
   if(tower){
    const site=sites[(i*5+(i/7|0))%sites.length];
    x=site[0]+between(-.27,.27);y=site[1]+between(-.17,.21);z=site[2]+between(.02,.34);
   }else{
    const flank=i%5===3;
    x=side*(flank?between(4.19,6.02):between(1.92,5.95));
    y=flank?between(-.45,.12):between(-.27,.12);
    z=flank?between(-4.51,3.74):between(-6.07,-4.56);
   }
   const start=max(.20,arrival(x,z,level))+(tower?.036:.018)*rand()**2;
   const size=[.27,.56,1][level]*between(.72,1.16);
   const life=between(mist?3.7:2.77,mist?6.78:5.23);
   const id=rand(),vx=(tower?-1:1)*Math.sign(x)*between(-.21,.82),vy=tower?between(-.48,.86):between(.48,1.96),vz=between(.19,tower?1.47:.91);
   for(let j=0;j<(mist?4:1);j++){
    xyz.push(x,y,z);surge.push(start,life,size,tower?1:0);grain.push(id,vx,vy,vz);
    if(mist)corner.push(j===1||j===2?1:-1,j>1?1:-1);
   }
   if(mist){const a=i*4;ix.push(a,a+1,a+2,a,a+2,a+3)}
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('surge',new T.Float32BufferAttribute(surge,4));
  g.setAttribute('grain',new T.Float32BufferAttribute(grain,4));
  if(mist){g.setAttribute('corner',new T.Float32BufferAttribute(corner,2));g.setIndex(ix)}
  return g;
 }
 const ash=new T.Mesh(grains(true),new T.ShaderMaterial({
  uniforms:{...uniforms,floc:{value:texture},fill:{value:[.238,.188,.156,.135][q]}},
  depthWrite:false,transparent:true,
  vertexShader:travel+`
  attribute vec2 corner;varying vec2 basis;varying float expanding;
  void main(){
   vec4 eye=drift();
   if(gain<.001){gl_Position=vec4(3.,3.,3.,1.);return;}
   float age=max(0.,24.*(wave-surge.x));
   expanding=1.-exp(-.56*age);
   float width=(.09+.91*expanding)*(.41+1.13*seedHue)*(.42+.58*surge.z);
   basis=corner;
   vec2 side=corner*vec2(.98+.31*expanding,.63+.24*surge.w);
   float a=turn*.56;
   eye.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*side*width;
   gl_Position=projectionMatrix*eye;
  }`,
  fragmentShader:`
  uniform sampler2D floc;uniform float fill;
  varying float gain,seedHue,turn,expanding;varying vec2 basis;
  void main(){
   float d=dot(basis,basis);
   if(d>=1.)discard;
   vec2 uv=basis*.364+vec2(seedHue,1.65*seedHue-.093*expanding);
   vec2 a=texture2D(floc,uv).rg;
   vec2 b=texture2D(floc,uv*2.88+(a-.51)*.365+vec2(.024*turn,0.)).rg;
   float mass=clamp((a.x*.71+b.y*.29)*2.19-.42,0.,1.);
   float alpha=mass*gain*fill*(1.-smoothstep(.016,.962,d+(a.y-.5)*.51));
   vec3 c=mix(vec3(.025,.043,.044),vec3(.151,.192,.168),b.x*.49+seedHue*.51);
   c+=vec3(.083,.132,.132)*max(0.,a.y-b.y+.05);
   gl_FragColor=vec4(c,alpha);
   #include <colorspace_fragment>
  }`
 }));
 const snow=new T.Points(grains(false),new T.ShaderMaterial({
  uniforms,depthWrite:false,transparent:true,
  vertexShader:travel+`
   void main(){
    vec4 eye=drift();
    if(gain<.001){gl_PointSize=1.;gl_Position=vec4(3.,3.,3.,1.);return;}
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp((13.+22.*seedHue*seedHue)/(-eye.z),1.,4.2);
   }`,
  fragmentShader:`
   varying float turn,seedHue,gain;
   void main(){
    vec2 p=gl_PointCoord-.5;
    float shine=pow(max(0.,sin(turn*2.81)),6.);
    vec3 c=mix(vec3(.069,.097,.095),vec3(.34,.436,.435),seedHue)+vec3(.21,.205,.158)*shine;
    gl_FragColor=vec4(c,gain*(.39+.31*shine)*(1.-smoothstep(.021,.247,dot(p,p))));
    #include <colorspace_fragment>
   }`
 }));
 ash.name='Silt carried from the cornices';snow.name='Shaken mineral drift';
 ash.frustumCulled=snow.frustumCulled=false;ash.renderOrder=5;snow.renderOrder=6;
 group.add(ash,snow);
 // A clipped, tapered lump of stone, shallow on one side. Its complete
 // back and front catch the same submerged key and rim lights as the ruins.
 const lump=new T.OctahedronGeometry(1,0);
 const points=lump.attributes.position;
 for(let i=0;i<points.count;i++){
  if(points.getX(i)===-1)points.setXYZ(i,-.74,.28,.16);
  if(points.getY(i)===1)points.setXYZ(i,.39,.78,.23);
  if(points.getZ(i)===-1)points.setXYZ(i,-.22,-.11,-.53);
 }
 lump.computeVertexNormals();
 const count=[54,106,166,208][q];
 const rocks=new T.InstancedMesh(lump,new T.MeshStandardMaterial({roughness:.93,flatShading:true}),count);
 rocks.frustumCulled=false;rocks.name='Stone shed by the belfries';
 rocks.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(rocks);
 const scratch=new T.Object3D();
 const stone=[0x627370,0x3f4b49,0x938a77,0x363e3d,0x818271].map(c=>new T.Color(c));
 rocks.setColorAt(0,stone[0]);rocks.instanceColor.setUsage(T.DynamicDrawUsage);
 const chips=Array.from({length:count},(_,i)=>{
  const [x,y,z]=sites[(i*5+(i/11|0))%sites.length],major=i%5>=2;
  const size=.027+.117*rand()**3;
  const start=arrival(x,z,major?2:i%9?1:0)+.037*rand()**2;
  return {x:x+between(-.27,.27),y:y+between(-.18,.21),z:z+between(.04,.31),
   start,size:size*(major?1:.72),flat:between(.21,.88),spin:between(-5.1,4.2),
   vx:Math.sign(x)*between(-.77,.36),vy:between(-.36,1.18),vz:between(.57,1.75),
   fall:.42+size*11,rotation:rand()*6.28,life:between(3.33,6.47)};
 });
 return function shake(t,progress,still=false,decor=1,kind=''){
  const p=sat(progress),k=sat(decor);
  group.visible=!still&&k>.001&&p>.2&&p<.969;
  if(!group.visible)return;
  const fade=ramp((p-.2)/.021)*ramp((.969-p)/.061)*k;
  // Lift is a relative correction so the same emitter also works when
  // the city is stationary. Match the three rise curves in descent.js.
  const delay=kind==='grasp'?.27:kind==='ascension'?.045:0;
  const speed=!district?0:kind==='grasp'?1/.665:kind==='ascension'?1/.811:kind==='tolling'?1:0;
  const lift=(district?.position.y||0)-5*ramp((p-delay)*speed);
  uniforms.rise.value.set(delay,speed);
  uniforms.density.value=fade;uniforms.lift.value=lift;
  uniforms.wave.value=p;uniforms.current.value=t;
  let active=0;
  for(let i=0;i<count;i++){
   const r=chips[i],s=24*(p-r.start);
   if(s<=0||s>=r.life)continue;
   // Linear drag produces a finite horizontal throw and terminal descent.
   const h=1-exp(-1.88*s),v=s-h/1.88;
   const scale=r.size*ramp(s/.054)*ramp((r.life-s)/1.29)*fade;
   const at=sat((r.start-delay)*speed);
   const height=lift+5*ramp(at),coast=.665*speed*at*(1-at)*h;
   scratch.position.set(r.x+r.vx*h+.082*v*sin(r.spin+v),r.y+height+coast+r.vy*h-r.fall*v,r.z+r.vz*h);
   scratch.rotation.set(r.rotation+r.spin*h+.38*v,r.rotation*1.91+.71*r.spin*s,r.spin+.42*s);
   scratch.scale.set(scale,scale*(1.+r.flat),scale*r.flat);scratch.updateMatrix();
   rocks.setColorAt(active,stone[i%5]);rocks.setMatrixAt(active++,scratch.matrix);
  }
  rocks.count=active;rocks.visible=active>0;
  if(active)rocks.instanceMatrix.needsUpdate=rocks.instanceColor.needsUpdate=true;
 };
}

return {createShear};})();

const {makePresence}=(()=>{
// In the brief gap behind the hand there is only a passage between
// encrusted folds. The submerged parts are attached to the wrist rig.
// All visible surfaces, encrustations and folds have depth.

const {sin,cos,sqrt,exp,abs,pow,min,max,PI}=Math,TAU=2*PI;
const bell=x=>exp(-x*x),sat=x=>min(1,max(0,x));
const palette=(a,r=.84,g=1,b=.96)=>[a*r,a*g,a*b];
function makePresence(T,rig,q){
 let seed=195062;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const V=(...a)=>new T.Vector3(...a);
 const vault=new T.Group();
 vault.name='Through the narrow water';vault.visible=false;
 vault.rotation.y=-.36;rig.add(vault);
 const glimpse={value:0},age={value:0};
 const shader=new T.ShaderMaterial({
  name:'Abyssal escarpment',side:T.DoubleSide,toneMapped:false,
  uniforms:{glimpse,age,low:{value:q?0:1}},
  vertexShader:VERTEX,fragmentShader:FRAGMENT
 });
 if(!q){shader.transparent=true;shader.blending=T.NoBlending}
 const posed=[];
 function stone(name){
  const xyz=[],dye=[],rest=[],indices=[],offset=[],clock=[];
  function patch(h,n,f,wrap=false){
   const begin=xyz.length/3,stride=n+Number(!wrap);
   for(let j=0;j<=h;j++)for(let i=0;i<stride;i++){
    const [p,b,c,start=.08,dur=.96,k=0]=f(i/n,j/h,i,j);
    xyz.push(p.x,p.y,p.z);dye.push(c[0],c[1],c[2]);
    rest.push(p.x,p.y,p.z);
    offset.push(b.x-p.x,b.y-p.y,b.z-p.z);
    clock.push(start,1/dur,k);
    if(j&&i<n){
     const a=begin+j*stride+i,r=begin+j*stride+(i+1)%stride;
     indices.push(a-stride,r-stride,a,a,r-stride,r);
    }
   }
  }
  function finish(){
   const g=new T.BufferGeometry(),F=T.Float32BufferAttribute;
   const positions=new F(xyz,3);positions.setUsage(T.DynamicDrawUsage);
   g.setAttribute('position',positions);g.setAttribute('rock',new F(rest,3));
   g.setAttribute('color',new F(dye,3));g.setIndex(indices);
   g.computeVertexNormals();
   const obj=new T.Mesh(g,shader);obj.name=name;
   obj.frustumCulled=false;
   if(!q)obj.renderOrder=1000001;
   vault.add(obj);
   const source=g.attributes.rock.array,D=new Float32Array(offset),M=new Float32Array(clock);
   let previous=-1;
   posed.push(t=>{
    if(previous===t)return;
    previous=t;
    const p=positions.array;
    for(let i=0;i<p.length;i+=3){
     const y=sat((t-M[i])*M[i+1]),f=y*y*(3-2*y);
     const tip=M[i+2],a=source[i],b=source[i+1],z=source[i+2];
     const wave=tip?tip*sin(a*.66+z*.43+t*7.9):0;
     p[i]=a+D[i]*f+wave;
     p[i+1]=b+D[i+1]*f+.31*wave;
     p[i+2]=z+D[i+2]*f+tip*f*.98;
    }
    positions.needsUpdate=true;
    g.computeVertexNormals();
   });
  }
  return {patch,finish};
 }
 const limbs=stone('The living escarpment'),brow=stone('The vaulted seam'),gill=stone('The breathing fold');
 const axes=[V(0,0,1),V(1,0,0),V(0,1,0)];
 function centreline(ctrl,N){
  const curve=new T.CatmullRomCurve3(ctrl.map(p=>V(...p)));
  let across=V(1,0,0);
  const table=[];
  for(let i=0;i<=N;i++){
   const v=i/N,o=curve.getPoint(v),dir=curve.getTangent(v);
   if(!i||abs(across.dot(dir))>.99)across.crossVectors(abs(dir.z)<.94?axes[0]:axes[2],dir);
   across.addScaledVector(dir,-dir.dot(across)).normalize();
   const up=dir.clone().cross(across).normalize();
   table.push({o,dir,R:across.clone(),U:up});
  }
  return table;
 }
 function radial(frame,angle){
  return frame.R.clone().multiplyScalar(cos(angle)).addScaledVector(frame.U,sin(angle));
 }
 // An eroded cup. The small dark pit, offset lip and foot have separate
 // elevations. The same local coordinates are carried on the moving skin.
 function cup(bank,frames,theta,r,w,lag,duration,tall,shell=false){
  const phi=rand()*6,lean=.32*(rand()-.5);
  const rims=shell?[1,.75,.46,.30]:[1.12,.97,.81,.66,.38,.21];
  const heights=shell?[-.27,1.09,1.32,.27]:[-.28,.31,.63,.52,.19,.08];
  const ring=frames.map(f=>{
   const a=radial(f,theta);
   return {o:f.o.clone().addScaledVector(a,r),a,d:f.dir,b:radial(f,theta+PI*.5)};
  });
  const size=shell?(q?6:4):(q?15:9);
  bank.patch(rims.length-1,size,(u,v,i,j)=>{
   const beta=TAU*u;
   const ridge=sin(5*beta+phi)*.046+.072*sin(3*beta+phi*2);
   const radius=w*rims[j]*(1+ridge);
   const h=w*(heights[j]+.12*ridge)*tall;
   const p=ring.map(({o,a,d,b})=>o.clone().addScaledVector(a,h)
     .addScaledVector(d,radius*sin(beta)*.86+lean*h)
     .addScaledVector(b,radius*cos(beta)));
   const shade=(shell?[.38,.97,1.32,.16]:[.31,.64,1.1,.85,.37,.11])[j]*(.87+.25*rand());
   return [...p,palette(shade,shell?1.04:1.07,shell?1.1:.89,shell?.96:.79),lag,duration];
  },true);
 }
 // Encrusted whips of black coral with the fork of the outer reefs.
 function sprig(bank,pair,dir,span,width,lag,duration,twig=false){
  const tip=pair.map((o,i)=>o.clone().addScaledVector(dir[i],span));
  const phi=rand()*TAU,bend=V(.21*cos(phi),.13,.21*sin(phi));
  const B=dir.map(d=>d.clone().cross(abs(d.x)<.85?axes[1]:axes[2]).normalize());
  const C=dir.map((d,i)=>d.clone().cross(B[i]).normalize());
  bank.patch(twig?3:6,twig?3:4,(u,v)=>{
   const r=width*(1-.89*v),a=u*TAU;
   const p=pair.map((o,i)=>o.clone().lerp(tip[i],v)
    .addScaledVector(bend,span*sin(v*PI)*.65)
    .addScaledVector(B[i],cos(a)*r).addScaledVector(C[i],sin(a)*r));
   return [...p,palette(.17+.26*v,.81,.91,.69),lag,duration,v*.03];
  },true);
  if(!twig)for(const s of [-1,1]){
   const f=.27+rand()*.32;
   sprig(bank,pair.map((o,i)=>o.clone().lerp(tip[i],f).addScaledVector(bend,span*sin(f*PI)*.65)),
    dir.map((d,i)=>d.clone().addScaledVector(B[i],s*(.42+rand()*.38)).normalize()),
    span*(1.07-f),width*.64,lag,duration,true);
  }
 }
 function tuft(bank,oo,lag,duration,span,tint){
  const phase=rand()*TAU,run=span*(.25+.76*rand()),sw=span*.031;
  const drift=(rand()-.53)*.33;
  bank.patch(q?10:6,1,(u,y)=>{
   const v=y*run,fold=sin(y*7+phase),s=(2*u-1)*sw*(1-.94*y)*(.64+.36*fold);
   const base=V(v*drift+v*.14*fold+s,-.93*v,.11*v*cos(y*9+phase)+.18*v);
   const p=oo[0].clone().add(base),b=oo[1].clone().add(base);
   b.z+=v*y*.69;b.y+=v*y*.31;
   return [p,b,palette(tint*(.71+.29*cos(6*y+phase)),.79,1,.49),lag+.088*y,duration,y*y*span*.065];
  });
 }
 // Two independent paths drive each limb. Parallel transport keeps each
 // cross-section round through a curl, including the cirri and cup rims.
 function fold(a,b,radius,start,duration,cast,style=0){
  const major=style===1||style===4,minor=style===2;
  const H=major?(q?103:57):minor?(q?34:21):(q?66:32);
  const N=major?(q?44:23):minor?(q?11:8):(q?25:13);
  const rest=centreline(a,H),bent=centreline(b,H);
  const phase=6.28*rand();
  const lag=y=>start+y*.086;
  function body(y,theta){
   const growth=style===3?.76+.22*sin(y*PI):(.075+.925*pow(1-y,.73));
   const taper=style===4?.035+.965*pow(1-y,.78):major?.48+.52*growth:style===3?growth:.026+.974*growth;
   const l=theta*3+phase,t=y*21+phase;
   const striations=sin((major?115:79)*y+.67*sin(l+t*.25)+.44*cos(11*theta+phase)+.86*sin(t));
   const edge=.035*sin(7*theta+2.8*sin(t*.29))+.021*sin(21*theta+.41*t);
   const ridge=.069*striations-.053*pow(.5+.5*striations,8);
   const rib=.055*sin(t-2*theta)+.067*cos(t*.56+theta+.36*phase)+edge;
   const r=radius*taper*(1+ridge+rib+.018*sin(y*281+15*theta+.88*sin(49*theta)));
   const light=(.77+.19*striations+.088*cos(12*theta+6*y)+.09*sin(t*1.8+theta*3));
   return [r,light];
  }
  limbs.patch(H,N,(x,y,i,j)=>{
   const theta=x*TAU,[r,grain]=body(y,theta);
   const s=.5+.5*cos(3*theta+phase+y*29);
   const c=palette(grain*(minor?.54:.9),.76+.23*s,.91+.13*s,.94-.22*s);
   const p=[rest[j],bent[j]].map(f=>f.o.clone().addScaledVector(radial(f,theta),r));
   return [...p,c,lag(y),duration];
  },true);
  if(minor)return;
  if(cast!==null){
   // The ragged double rows only become legible as a limb rolls over.
   const rows=major?(q?23:15):12;
   for(let k=0;k<rows;k++)for(const edge of [-1,1]){
    const j=Math.floor(H*(.08+.84*(k+(edge>0?.38:0))/rows));
    const y=j/H,frames=[rest[j],bent[j]];
    const theta=cast+.25*edge+.39*sin(y*4+phase)+.055*(rand()-.5);
    const r=body(y,theta)[0];
    cup(limbs,frames,theta,r*.976,r*(.158+.061*rand()),lag(y),duration,.72+.41*rand());
   }
  }
  const clusters=major?(q?29:12):(q?9:4);
  for(let n=0;n<clusters;n++){
   const side=rand()*TAU,base=rand()*.98;
   for(let m=0;m<(q?6:3);m++){
    const j=Math.round(sat(base+.033*(rand()-.5))*H);
    const theta=side+.32*(rand()-.5),y=j/H,frames=[rest[j],bent[j]];
    const r=body(y,theta)[0];
    const along=frames.map(f=>radial(f,theta));
    const pair=frames.map((f,i)=>f.o.clone().addScaledVector(along[i],r*.978));
    if(!m&&n%4===0)sprig(limbs,pair,along,.39*r,.039*r,lag(y),duration);
    if(n%3===1)tuft(limbs,pair,lag(y),duration,(.59+1.32*rand())*r,.32+.43*rand());
    cup(limbs,frames,theta,r*.98,r*(.018+.057*rand()**2),lag(y),duration,.46+.51*rand(),true);
   }
  }
 }
 // At entry these are interlocking ridges. A slow, offset roll exposes
 // the underside first on the left, then high on the opposite wall.
 fold([[34,8,48],[25,6,24],[16,5,16],[8,2,15],[1,2.1,16],[-8,2.1,19]],
      [[34,8,48],[25,7,24],[16,6,16],[8,3.5,15],[1,2,16],[-8,0,19]],4.52,.08,.47,null,3);
 fold([[-25,25,55],[-22,15,34],[-15,10,25],[-10,10,16],[-8,5,10],[-9,-4,6]],
      [[-25,26,55],[-22,15,34],[-15,12,25],[-11,11,16],[-10,7,10],[-7,-3,7]],5.3,.025,.48,2.15,1);
 fold([[31,18,58],[19,11,43],[13,7,31],[12,6,24],[6,4.35,22],[2.1,3.57,24],[-4,3.12,26]],
      [[31,18,58],[19,13,43],[14.6,9,31],[12,9.6,24],[7.42,13.6,24.8],[4.1,13.3,28.7],[4.76,11.1,32.7]],
      3.67,.142,.49,1.32,1);
 fold([[-17,22,57],[-12,26,47],[-9.7,22,37],[-8,16,30],[-9,9,26],[-10,1,25],[-7,-5,25]],
      [[-17,22,57],[-12,26,47],[-10,22,38],[-8.1,16,33],[-6.8,9.4,33.9],[-3.3,5.92,35.8],[1.18,5.92,36.4]],
      5,.337,.49,1.24,1);
 fold([[24,23,60],[13,22,51],[5,20.4,40],[-3,19,33],[-8,22,28],[-13,28,25]],
      [[24,23,60],[13,24,51],[5,21.7,40],[-2,20.5,33],[-7,23,28],[-13,28,25]],4.81,.318,.46,null,3);
 fold([[11,20,58],[12,13,49],[8.2,11,42],[7.4,6.1,35.5],[8,-1,32],[14,-6,35]],
      [[11,20,58],[12,13,49],[9,12,42],[8.1,7,35.5],[10,1.4,34],[15,2.7,38]],4.5,.48,.42,-1.9,1);
 fold([[-17,-8,45],[-10,.4,42],[-5,3,44],[3,3.35,43],[9,3.72,41],[17,1,38]],
      [[-17,-8,45],[-11,.4,42],[-5,3,44],[3,4.2,44],[10,5,41],[17,3,38]],3.56,.484,.35,2.6,3);
 // Monumental roots and smaller, very distant, trailing filaments.
 for(let k=0;k<(q?37:20);k++){
  const side=k%2===0?1:-1,r=rand(),phase=TAU*rand();
  const z=16+rand()*39,near=6.4+rand()*13.9,h=39+rand()*19;
  const A=[],B=[];
  for(let j=0;j<=8;j++){
   const t=j/8;
   const x=side*(near+2.91*cos(phase+t*5.8)+.94*sin(t*14.6+phase));
   const y=30.7-h*t;
   const Z=z+4.1*sin(phase+t*7.31)+12*(1-t);
   A.push([x,y,Z]);
   B.push([x+side*2.1*t*sin(phase-t*8),y+3.53*t*t,Z+1.5*t*cos(t*7+phase)]);
  }
  fold(A,B,.16+r*r*2.07,.13+.4*rand(),.51,null,2);
 }
 // A hanging fan of much heavier crests on either side of the intake.
 for(let side of [-1,1])for(let j=0;j<5;j++){
  const x=side*(6.7+3.5*j),a=5.3*j,z=48.4+4.1*sin(a);
  const A=[[x*.96,24,57],[x,16,53],[x*1.15,9,z],[x*.87,4,z-2],[x*.66,-2,z-6],[x*1.15,-15,z-5]];
  const B=A.map(([X,Y,Z],i)=>[X+side*i*.63*i/5,Y+.55*i,Z+1.42*sin(a+Y*.33)]);
  fold(A,B,2.5+1.97*rand(),.42+.07*rand(),.44,j<2?1.9:null,0);
 }
 // The fallen arch rolls against the light. Its tip clears the
 // camera at the apex, with the two leading rows of cups facing in.
 fold([[17,-8,45],[12,0,40],[7,2.3,35],[2,3.5,32],[-2,4.4,32],[-7,4.8,34],[-10,5.6,36],[-13,6,37]],
      [[17,-8,45],[10,-1,40],[6,5.8,34],[3.1,10.2,32],[1.9,13.6,32.6],[.03,15.28,33.1],[-3.04,14.63,34.1],[-3.82,12.07,34.63],[-2.55,11.19,34.97]],
      3.21,.097,.441,-1.65,4);
 fold([[-26,29,59],[-14,24,48],[-10,19,44],[-8,13,42],[-7,7,41],[-9,1,41],[-13,-7,43]],
      [[-26,29,59],[-14,23,48],[-10,16,44],[-7,11,42],[-3.5,10.2,41.6],[-2.95,12.44,41.9],[-4.57,13.17,43.25]],
      3.04,.32,.448,-1.34,4);
 // Only the underside of a single enormous overhang is present.
 // This is a recessed respiratory fold, never a matched pair of eyes.
 function roof(x){
  return 16.64-.114*x+.96*sin(.36*x+.31)+.42*cos(.79*x-.27)+.13*cos(1.44*x);
 }
 function wall(x){
  return 51.6+.16*x+.013*x*x+1.07*sin(.34*x+.63)+.17*sin(x*1.73);
 }
 for(let layer=0;layer<3;layer++){
  brow.patch(q?34:15,q?167:83,(u,v)=>{
   const x=64*(u-.5),lip=layer===0;
   const wr=.36*sin(2.91*x+.88*cos(16*v))+.24*cos(5*x-8*v)+.105*sin(x*11+11*v);
   const crease=sin(6*v*PI+.711*sin(x*.5)+.227*wr);
   const y=roof(x)+(lip?10.9*v:layer===1?12.65*v+6.58:-10.65-19*v);
   const z=wall(x)+(lip?-2.26-3.4*sin(v*PI):layer===1?-2.8-5.6*sin(v*PI):1.-4.5*sin(v*PI));
   const dark=lip?.31+.69*step(.02,.28,v):.8;
   const grade=dark*(.49+.061*crease+.18*wr+.088*sin(x*.49+3*v));
   const a=V(x,y+.24*wr,z+wr+.152*crease),b=a.clone();
   b.y+=(lip?-.971:.76)*(1-v);b.z+=1.25*bell(x*.094);
   return [a,b,palette(grade,.88,1.,.96),.616+.032*sin(.51*x),.283];
  });
 }
 gill.patch(q?70:42,q?160:87,(u,v)=>{
  const x=52*(u-.5),h=roof(x);
  const fold=sin(PI*v),depth=.83+.21*cos(x*.8);
  const waves=6.17*v+.35*sin(.63*x+1.45*v)+.24*cos(.34*x+12*v)+.13*sin(1.83*x+9*v);
  const groove=pow(.5+.5*cos(TAU*waves),2.2);
  const scale=.78+.18*sin(9*x+v*5)+.09*cos(21*x+v*22);
  const y=h+3.8-18.1*v,z=wall(x)+1.37+depth*fold-.528*groove;
  const a=V(x,y,z),b=V(x*(1-.23*fold),h+3.45-15.55*v-1.77*fold,z+3.51*fold+.47*cos(waves*3.1416));
  const tint=(.09+.36*groove)*scale*(.29+.71*fold);
  return [a,b,palette(tint,1.25,.88,.73),.586+.084*v+.032*cos(.44*x),.218];
 });
 for(let j=0;j<(q?183:84);j++){
  const x=42*(rand()-.5),a=V(x,roof(x)+.6,wall(x)-3.97-rand()*.97);
  const b=a.clone().add(V(0,-.87,1.));
  const s=.85+rand()**2*6.7;
  tuft(brow,[a,b],.62,.21,s,.26+.28*rand());
  if(j%8===0)sprig(brow,[a,b],[V(-.13,-1,-.07),V(-.12,-1,.17)],s*.65,s*.039,.618,.221);
 }
 // A tide of particles welded to the same coordinate system as the
 // ridges. As it breathes in, their trajectories converge at the fold.
 const cloud=new T.BufferGeometry(),count=q?5600:2350;
 const snow=new T.Float32BufferAttribute(new Float32Array(3*count),3);
 const size=new T.Float32BufferAttribute(new Float32Array(count),1);
 const initial=new Float32Array(3*count);
 for(let j=0;j<count;j++){
  initial[j*3]=28*rand()-15;initial[j*3+1]=rand()*22;
  initial[j*3+2]=5+49*rand();size.setX(j,rand());
 }
 snow.setUsage(T.DynamicDrawUsage);
 cloud.setAttribute('position',snow);cloud.setAttribute('drift',size);
 const pixels={value:600},drawing=new T.Vector2();
 const flecks=new T.Points(cloud,new T.ShaderMaterial({
  uniforms:{pixels,glimpse,age},toneMapped:false,transparent:true,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  vertexShader:`
   uniform float pixels,age,glimpse;attribute float drift;
   varying float weight;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    float d=max(1.,-p.z);
    float spark=drift*drift;
    float r=(.55+spark)*.15*pixels/d;
    gl_PointSize=clamp(r,1.24,11.);
    weight=(.018+.32*spark*spark)*glimpse*(.76+.24*sin(age*5.5+47.*drift));
    weight*=smoothstep(1.,10.,d)*(1.-smoothstep(22.,68.,d));
   }`,
  fragmentShader:`
   varying float weight;
   void main(){
    vec2 p=gl_PointCoord-.5;
    gl_FragColor=vec4(.57,.82,.92,weight*exp(-17.*dot(p,p)));
    #include <colorspace_fragment>
   }`
 }));
 flecks.name='Silt in the gullet';flecks.frustumCulled=false;
 flecks.renderOrder=1000002;
 flecks.onBeforeRender=r=>{pixels.value=r.getDrawingBufferSize(drawing).y};
 vault.add(flecks);
 posed.push(t=>{
  const wind=step(.18,1.14,t);
  for(let j=0;j<count;j++){
   const i=j*3,x=initial[i],y=initial[i+1],z=initial[i+2];
   const d=wind*(.63+.32*size.array[j]),a=sin(z+j+.9*t);
   snow.setXYZ(j,x-(x+1)*.55*d+.49*a+.47*t,
     y-(y-13)*.47*d+.51*cos(j+3*t)+1.3*t,z+1.8*t+8.4*d+.63*a);
  }
  snow.needsUpdate=true;
 });
 limbs.finish();brow.finish();gill.finish();
 return v=>{
  vault.visible=!!v?.glimpse;
  if(!vault.visible)return;
  const t=(v.u-.787)/.103;
  age.value=t;glimpse.value=v.glimpse;
  for(const solve of posed)solve(t);
 };
}

const VERTEX=`
 attribute vec3 rock,color;
 varying vec3 place,vDye,norm,lens;
 void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  place=rock;vDye=color;norm=normalMatrix*normal;lens=-p.xyz;
  gl_Position=projectionMatrix*p;
 }`;
const FRAGMENT=`
 varying vec3 place,vDye,norm,lens;
 uniform float age,glimpse,low;
 float code(vec3 v){
  v=fract(v*.1031);v+=dot(v,v.zyx+33.33);
  return fract((v.x+v.y)*v.z);
 }
 float fleck(vec3 p){
  vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  vec3 q=vec3(1.,0.,0.);
  return mix(mix(mix(code(i),code(i+q),f.x),mix(code(i+q.yxz),code(i+q+q.yxz),f.x),f.y),
   mix(mix(code(i+q.yzx),code(i+q+q.yzx),f.x),mix(code(i+q.yxz+q.yzx),code(i+1.),f.x),f.y),f.z);
 }
 float bell(float x){return exp(-x*x);}
 void main(){
  vec3 n=normalize(norm),eye=normalize(lens);
  if(dot(eye,n)<0.)n=-n;
  float t=age;
  vec3 p=place;
  float a=fleck(p*1.49),b=fleck(p*5.72+a*2.38),c=fleck(p*19.7+b*1.53);
  float fine=fleck(p*57.2+c*1.89);
  vec3 v=normalize(n+vec3(c-.5,b-.5,fine-.5)*.56);
  vec3 key=normalize(vec3(-.52,.81,-.36));
  float rim=pow(1.-max(0.,dot(n,eye)),2.);
  float shine=pow(max(0.,dot(v,normalize(eye+key))),28.);
  float unit=pow(max(0.,dot(v,key)),1.44);
  float furrow=sin(21.*p.y+4.*sin(p.z*2.1+.7*a)+7.*b+1.2*c);
  float salt=.23+.25*a+.37*b+.27*c+.17*fine;
  salt*=.72+.28*smoothstep(.016,.112,abs(b-.457+.19*(a-.5)));
  salt*=.92+.081*furrow+.061*sin(p.x*74.+a*31.+b*9.);
  float shaft=bell((p.x+.26*p.y-10.5+12.*t)*.158);
  float rake=bell((t-.814)*8.13)*smoothstep(38.,48.,p.z);
  float ray=shaft*(.23+.86*rake);
  float shade=(.076+.46*unit+.15*rim)*(.58+.59*shaft+.54*rake);
  shade+=.26*rake*shaft*max(0.,dot(v,vec3(.36,.43,.82)));
  float saturn=.129*shine*(.36+1.73*ray)+.057*rim*(.32+ray);
  float range=length(lens);
  vec3 dye=vDye*vec3(.71,.97,1.06)*shade*salt+vec3(.72,.94,1.04)*saturn*(.22+b+.4*c);
  dye*=.52+.48*smoothstep(-1.,9.,p.y);
  dye*=.34+.66*exp(-.0094*max(0.,range-16.));
  if(low>.5){
   float falloff=smoothstep(5.,69.,lens.z);
   vec2 axis=lens.xy/max(.01,lens.z);
   float band=-axis.x-.27*axis.y-.19+.42*t;
   float light=bell((axis.y+.32)*2.2)*(.32+.68*bell(4.2*band));
   float gas=.026+falloff*(.052+light*.28);
   dye=glimpse*(dye+gas*vec3(.51,.86,1.))*(1.-.87*smoothstep(.3,1.12,length(axis)));
  }
  vec3 lin=mix(dye/12.92,pow((max(dye,vec3(0.))+.055)/1.055,vec3(2.4)),step(.04045,dye));
  gl_FragColor=vec4(lin,.455);
  #include <colorspace_fragment>
 }`;

return {makePresence};})();

const {createUndertaker}=(()=>{
// The wrist leads away from the city along the palm's negative local Y.
// Restore upright axes inside the hand. Local +Z now leads to the owner,
// who faces back towards the court. The whole rig follows the same spiral.


const {sin,cos,PI,abs,max,pow,exp}=Math;
const bell=(x,w)=>exp(-x*x/(w*w));
function createUndertaker({T,root,quality:q}){
 const hand=root.getObjectByName('The Hand Beneath the City');
 const shelf=hand.getObjectByName('The continental shelf').geometry.attributes.position;
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const group=(parent,name)=>{
  const g=new T.Group();g.name=name;parent.add(g);return g;
 };
 const rig=group(hand,'The Undertaker');
 rig.rotation.x=PI/2;rig.visible=false;
 const elbow=V(9,-47,59);
 const current={value:0},flow={value:0};
 let state=172921;
 const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 const rind=[new T.Color(0x21291b),new T.Color(0x182920)];
 const blade=[new T.Color(0x2d3019),new T.Color(0x283322),new T.Color(0x1c2920),new T.Color(0x2b2b18)];
 const ash=new T.Color(0x161e20);

 const skin=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{current,flow},
  vertexShader:`
   attribute vec3 color;
   attribute vec2 drift;
   uniform float current,flow;
   varying vec3 patina,N,D;
   varying float depth;
   void main(){
    vec3 a=position;
    a.x+=drift.x*(.32*sin(current+drift.y)+.13*cos(2.6*current+3.*drift.y));
    a.y+=drift.x*(1.54*flow+.12*cos(current+drift.y));
    vec4 w=modelMatrix*vec4(a,1.);
    depth=1.-smoothstep(25.,45.,position.z);
    D=cameraPosition-w.xyz;
    N=mat3(modelMatrix)*normal;
    patina=color;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`
   varying vec3 patina,N,D;
   varying float depth;
   void main(){
    vec3 n=normalize(N);
    float rim=1.-abs(dot(n,normalize(D)));
    float wet=.32*max(0.,n.y)+.13;
    vec3 dye=patina*wet+vec3(.0006,.0015,.0017)*rim*rim;
    gl_FragColor=vec4(dye*depth,.196);
    #include <colorspace_fragment>
   }`});
 // A bed of short, dark moss over the flexors, with clumps of long ribbon
 // kelp rooted in the same vertices. Only the free end moves in the current.
 function bank(){
  const p=[],col=[],ix=[],drift=[];
  const put=(v,c,k,l=0,phase=0)=>{
   p.push(v.x,v.y,v.z);col.push(k*c.r,k*c.g,k*c.b);drift.push(l,phase);
   return p.length/3-1;
  };
  const bridge=(a,b,c,d)=>ix.push(a,b,c,c,b,d);
  function weeds(point,normal,length){
   const angle=2*PI*rnd(),phase=6*rnd(),shade=blade[Math.floor(4*rnd())];
   const width=(.062+.105*rnd())*Math.sqrt(length);
   const rake=.06+.17*rnd(),steps=length>3?9:4;
   for(let i=0;i<=steps;i++){
    const t=i/steps,turn=phase+t*4.62;
    const outward=length*.24*sin(t*PI*.87)+.19*t;
    const v=point.clone().addScaledVector(normal,outward);
    v.y+=length*(.18*sin(PI*t)-.90*pow(t,1.61));
    v.x+=t*length*(rake*cos(angle)+.12*sin(turn));
    v.z+=t*length*(rake*sin(angle)+.064*sin(2*turn));
    const w=width*pow(max(.001,sin(PI*(.13+.87*t))),.61)*(.81+.21*sin(17*t+phase));
    const dx=cos(angle+1.95*t)*w,dz=sin(angle+1.95*t)*w;
    const f=turn+.15*v.y,l=t*t*length*.31;
    const k=put(V(v.x-dx,v.y,v.z-dz),shade,.55+.3*t,l,f);
    put(V(v.x+dx,v.y,v.z+dz),shade,.86+.4*t,l,f);
    if(i)bridge(k-2,k-1,k,k+1);
   }
  }
  function loft(rings,sides,surface,cover){
   const roots=[];
   let prior=-1;
   for(let j=0;j<=rings;j++){
    const row=p.length/3,u=j/rings;
    for(let i=0;i<sides;i++){
     const angle=2*PI*i/sides;
     const [v,n]=surface(u,angle,i);
     const stain=.24*sin(.44*v.x+.18*v.y)+.26*cos(.84*v.z+.65*v.x)+.21*rnd()+.25*n.y;
     const moss=stain>-.11;
     put(v,moss?rind[stain>.28?0:1]:ash,.53+.31*rnd()+.27*stain);
     if(moss&&rnd()<cover)roots.push([v,n]);
     if(j){const a=(i+1)%sides;bridge(prior+i,prior+a,row+i,row+a)}
    }
    prior=row;
   }
   for(const [p,n] of roots){
    const len=2.7+6.8*rnd();
    for(let i=0;i<3;i++)weeds(p,n,len*(.24+.76*rnd()));
   }
  }
  function draw(parent,name){
   const geo=new T.BufferGeometry();
   for(const [key,array,size] of [['position',p,3],['color',col,3],['drift',drift,2]])
    geo.setAttribute(key,new T.Float32BufferAttribute(array,size));
   geo.setIndex(ix);geo.computeVertexNormals();
   const m=new T.Mesh(geo,skin);
   m.name=name;m.raycast=()=>{};

   parent.add(m);
  }
  return {draw,loft,weeds};
 }
 // Read the actual edge, including irregularities and the thumb-side rise.
 // The first ring of the extension is coincident at every detail setting.
 let N=1;
 while(N<shelf.count&&shelf.getY(N)===shelf.getY(0))N++;
 const at=i=>V(shelf.getX(i),shelf.getZ(i),-shelf.getY(i));
 const socket=V();
 for(let i=0;i<N;i++)socket.add(at(i));
 socket.divideScalar(N);
 const course=new T.CubicBezierCurve3(socket,V(.4,-36,46),V(6,-47.7,52),elbow);
 const surface=(u,a,i)=>{
  const v=course.getPoint(u),off=at(i).sub(socket);
  const swell=sin(PI*u);
  off.x*=1+.13*swell;
  off.y*=1+.91*swell;
  off.z-=sin(a)*2.6*swell;
  return [v.add(off),off.normalize()];
 };
 const cuff=bank();
 cuff.loft(4,N,(u,a,i)=>surface(u*.22,a,i),.099);

 const rows=[];
 for(let k=0;k<shelf.count&&shelf.getY(k)<-22;k+=N)rows.push(k);
 for(let i=0;i<(q?76:38);i++){
  const row=rows[Math.floor(rnd()*rows.length)],k=Math.floor(rnd()*N);
  const p=at(row+k),n=V(sin(2*PI*k/N),cos(2*PI*k/N),0);
  for(let j=0;j<4;j++)cuff.weeds(p,n,2+rnd()*7);
 }
 cuff.draw(rig,'Wrack · drowned cuff');
 const presence=makePresence(T,rig,q);
 return v=>{
  presence(v);
  rig.visible=!!v&&v.show>.001&&v.dark<.9999;
  if(!rig.visible)return;
  current.value=v.still?0:21.6*v.u;
  flow.value=v.still?0:v.velocity;
 };
}

return {createUndertaker};})();

const {tileSize,whiteWater,surgeClock,stormField,stormFragment}=(()=>{
// A bank of entrained air crosses the lens during the last acceleration.
// RG are two independent curl displacements, B is a folded density field,
// A holds droplets of many sizes. Tile edges and all octave derivatives
// wrap so moving the sampling window never exposes a seam.
const {sin,cos,min,max,sqrt,floor,round}=Math;
const smooth=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const byte=x=>max(0,min(255,round(x)));
const tileSize=q===0?256:512;
let pattern=null;
function whiteWater(){
 if(pattern)return pattern;
 let seed=257948;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const n=tileSize,mask=n-1,map=pattern=new Uint8Array(n*n*4);
 const grid=Float32Array.from({length:65536},()=>random()*2-1);
 function noise(x,y,s){
  const X=x*s,Y=y*s,i=floor(X),j=floor(Y),a=X-i,b=Y-j;
  const u=a*a*(3-2*a),v=b*b*(3-2*b);
  const l=i&(s-1),r=(i+1)&(s-1),lo=(j&(s-1))*256,hi=((j+1)&(s-1))*256;
  return (1-v)*((1-u)*grid[l+lo]+u*grid[r+lo])+v*((1-u)*grid[l+hi]+u*grid[r+hi]);
 }
 function current(x,y){
  return .73*noise(x,y,4)+.37*noise(x+.3,y-.2,8)+.21*noise(x,y+.12,16)+
    .112*noise(x,y,32)+.073*noise(x-.65,y,64)+.044*noise(x,y,128);
 }
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
  const x=i/n,y=j/n,r=current(x,y),g=current(y+.52,-x+.321);
  const a=x+.115*r,b=y+.115*g;
  const froth=.58*noise(a,b,8)+.4*noise(a+.57,b,16)+.29*noise(a,b-.323,32)
        +.22*noise(a,b,64)+.167*noise(a,b,128)+.11*noise(a,b,256);
  map[k]=byte(127.5+112*r);map[k+1]=byte(127.5+112*g);
  map[k+2]=byte(127.5+115*froth+21*(random()-.5));
 }
 // Fill the finer wakes with torn microbubbles and crescent glints.
 for(let i=0;i<(tileSize===256?3825:15300);i++){
  const x=random()*n,y=random()*n,s=.39+random()**5*3.1;
  const power=70+185*random();
  for(let j=floor(y-s-1);j<=y+s+1;j++)for(let k=floor(x-s-1);k<=x+s+1;k++){
   const a=k-x,b=j-y,r=sqrt(a*a+b*b);
   if(r>s+.7)continue;
   const v=(1-smooth(s-.48,s+.72,r))*(1-smooth(.9,2.1,s)*.89*(1-smooth(.36,.84,r/s)));
   const ii=((j&mask)*n+(k&mask))*4+3;
   map[ii]=max(map[ii],byte(v*power*(.73+(.39*b-.26*a)/s)));
  }
 }
 return map;
}

function surgeClock(u,aspect){
 const t=(u-.876)*36;
 const speed=t*.72+.9*smooth(.884,.914,u)+.64*smooth(.908,.945,u);
 return {
  t:speed,
  gate:smooth(.876,.89,u), fill:smooth(.882,.912,u),
  peak:smooth(.882,.918,u), ebb:smooth(.919,.948,u),
  cx:.048*cos(1.56*speed)+.014*sin(4.23*speed),
  cy:.036*sin(2.43*speed)-.023*cos(3*speed),
  w:sqrt(aspect),h:sqrt(1/aspect)
 };
}

const stormField=`
 uniform vec4 turn,eye;
 uniform sampler2D water;
 uniform float drift;
 vec2 spin(vec2 p,float a){
   float c=cos(a),s=sin(a);
   return vec2(p.x*c-p.y*s,p.y*c+p.x*s);
 }
 vec4 bankAt(vec2 at){
  float gate=turn.x,fill=turn.y,peak=turn.z,ebb=turn.w;
  if(ebb>=1.)return vec4(0.,0.,0.,1.);
  float t=drift;
  vec2 p=(at-.5-eye.xy)*eye.zw;
  float d=length(p);
  // Differential rotation by radius, followed by local overturning.
  float twist=3.29*d-.85*t-.64/(d+.39);
  vec2 q=spin(p,twist)*(.73+.061*cos(.84*t)) + vec2(.24+.063*t,.82-.117*t);
  vec3 swell=texture2D(water,q*.69).rgb-.5;
  vec4 wake=texture2D(water,q*1.52+.319*swell.rg+vec2(.076*t,-.12*t))-.5;
  vec2 fold=q+.089*swell.rg+.042*wake.gr;
  vec4 lace=texture2D(water,fold*2.23+vec2(-.063*t,.049*t))-.5;
  vec4 foam=texture2D(water,fold*4.51-.07*wake.rg+vec2(.07*t,.18*t))-.5;
  vec2 wash=spin(p,1.38*d-1.34*t)*1.67+vec2(.041*t,-.221*t);
  vec4 spray=texture2D(water,wash+.041*swell.rg);
  float dust=texture2D(water,wash*2.21+vec2(.17*t,.14*t)).a;
  float surge=.241*swell.y+.134*wake.x+.087*lace.b+.05*foam.b;
  float crest=d+surge-.584+.744*fill;
  float rim=1.-smoothstep(.0,.193,abs(crest-.084));
  float cover=gate*mix(smoothstep(-.095,.154,crest),1.,smoothstep(.85,1.,fill));
  float plume=.45*swell.z+.35*wake.z+.21*lace.z+.165*foam.z;
  float eddy=.362+.72*swell.x+.36*wake.y+.52*plume+.18*rim;
  float arc=1.-smoothstep(.0,.096,abs(eddy+.19*foam.x-.49));
  float edge=smoothstep(.03,.56,eddy);
  float flecks=(.74*spray.a+.31*dust+.3*(lace.a+.5)+.19*(foam.a+.5));
  float backlight=1.-.48*smoothstep(.34,.86,d);
  float shaft=smoothstep(.093,.651,.286+.55*swell.x-.16*swell.y+.34*plume+.31*wake.y+.24*rim);
  float penumbra=smoothstep(-.031,.288,d+.29*surge+.12*peak);
  float salt=.018+.034*edge+smoothstep(.1,.88,eddy)*(.39+.31*plume+.24*foam.z)
           +arc*(.16+.34*lace.y)+flecks*(.22+.7*edge)+.081*rim;
  // Broader clouds roll past the rapid shear layer. Dirtier water
  // punches holes in the lower side of each backlit billow.
  vec3 bank=texture2D(water,wash*.36+.073*swell.rg+vec2(.119*t+.233,.035*t-.32)).rgb-.5;
  float mass=.81*bank.x+.55*bank.y-.24*swell.x+.25*plume+.13*wake.y+.046*foam.y;
  float milk=smoothstep(.023,.322,mass)*(.25+.177*bank.z+.17*plume+.18*edge);
  float silver=(max(.0,salt)*(.09+.79*shaft)+milk)*(.27+.73*penumbra)*backlight*(.36+.78*peak);
  float shade=1.-smoothstep(.0,1.,ebb*(.95+.81*d+.46*surge+.22*lace.z)+.27*ebb*ebb);
  vec3 tint=mix(vec3(.27,.53,.74),vec3(.88,.98,1.),smoothstep(.03,.88,silver+.67*milk));
  return vec4((vec3(.004,.019,.032)+silver*tint)*shade,cover);
 }`;
const stormFragment=stormField+`
 varying vec2 at;
 void main(){gl_FragColor=bankAt(at);}`;


return {tileSize,whiteWater,surgeClock,stormField,stormFragment};})();

const {createPlumes,makeSpindrift}=(()=>{

// A pocket of turbulent water within a few metres of the moving lens.
// Each large pocket trails many smaller, faster fragments. The paths and
// broken highlights depend entirely on the shot clock, including on seek.
const {sqrt,sin,cos,min,max,PI}=Math,TAU=PI*2;
const smooth=(a,b,u)=>{const t=min(1,max(0,(u-a)/(b-a)));return t*t*(3-2*t)};
function createPlumes(quality){
 let state=192753;
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 const families=[],n=[119,196,266,322][quality];
 let count=0;
 // Depth order is fixed. A different burst at each depth breaks up
 // apparent walls of foam and gives the leading pockets parallax.
 for(let i=0;i<n;i++){
  const front=i/(n-1);
  const p={front,x:rand(),y:rand(),phase:TAU*rand(),speed:.67+.55*rand(),fizz:[]};
  const size=.38+1.12*rand();
  const number=4+Math.floor(rand()*14);
  const broad=(.0035+.004*front+.028*front**5)*size;
  for(let k=0;k<number;k++){
   const r=k===0?1:.063+.52*rand()**3;
   const offset=k===0?0:.009+broad*(.6+rand()*3.8);
   p.fizz.push({r:r*broad,offset,phase:TAU*rand(),silver:.31+.69*rand(),pitch:rand()-.5});
   count++;
  }
  families.push(p);
 }
 function whirl(u,aspect,put){
  const {t,gate,fill,peak,ebb,cx,cy,w,h}=surgeClock(u,aspect);
  const mx=min(1,1/aspect),my=min(1,aspect);
  for(const p of families){
   const {front,phase,speed}=p;
   const f=p.y+t*speed*(.18+.23*front);
   const l=f-Math.floor(f);
   const d=.05+.84*(1-l)+.045*sin(t*2.3+phase);
   const visible=smooth(0,.166,l)*(1-smooth(.84,1,l))*smooth(.34,.61,d+.53*fill);
   const force=visible*gate*(.19+.81*peak)*(1-ebb);
   if(force<.002)continue;
   const a=phase+t*(.69+.23*front)+.5/(d+.39)-2.3*d;
   const x=cx+cos(a)*d/w,y=cy+sin(a)*d/h;
   const swell=1+smooth(.88,.995,front)*(.93+.35*sin(phase+1.47*t));
   const size=(.78+.92*peak+.53*front)*(.71+.6*d)*swell;
   const z=.81+6.2*(1-front)**2;
   for(const g of p.fizz){
    const roll=g.phase+phase+t*(4.32+2.3*g.pitch);
    const radius=g.r*size;
    const X=x+g.offset*(sin(g.phase+a)+.26*sin(roll))*mx;
    const Y=y+g.offset*(cos(g.phase+a)+.23*cos(roll))*my;
    if(Math.abs(X)>.51+1.75*radius*mx||Math.abs(Y)>.51+1.75*radius*my)continue;
    const oblate=1.21+smooth(.004,.037,radius)*(.28+.22*sin(roll));
    const turn=a+PI*.5+.65*g.pitch+.46*sin(roll*.75);
    put(X,Y,z,radius*oblate,radius/oblate,turn,roll,force*(.56+.54*front)*g.silver,turn);
   }
  }
 }
 function sample(v,aspect,put){
  if(!v||v.still||v.u>=.948)return;
  const u=v.u;
  if(u>.876)return whirl(u,aspect,put);
  const eject=smooth(.678,.687,u)*(1-smooth(.703,.739,u));
  const cut=smooth(.751,.781,u)*(1-smooth(.794,.805,u));
  const wake=.36*smooth(.68,.709,u)*(1-smooth(.75,.789,u));
  const force=min(1,eject+cut+wake);
  if(force<.001)return;
  const flood=smooth(.768,.784,u)*(1-smooth(.792,.802,u));
  const seconds=(u-.68)*36;
  const pull=seconds*.51+1.09*smooth(.68,.704,u)+1.52*smooth(.762,.805,u);
  const narrow=min(1,aspect),height=1/narrow,width=height*aspect;
  for(const p of families){
   const {front,x,y,phase,speed}=p;
   const f=y+pull*speed*(.36+1.09*front);
   const y0=(f-Math.floor(f)-.5)*1.49;
   const size=(1+.54*y0*front)*(.58+.62*force+.95*flood);
   const bend=.045*sin(phase+seconds*5+5.7*y0);
   const xx=(x-.5)*1.2*(1+.48*y0*front)+.098*sin(4.9*x+seconds*1.47+2.6*y0)+bend;
   const near=.27+.72*front;
   const pressure=force*(.37+.42*front+.2*flood);
   const z=.81+6.2*(1-front)**2;
   for(const g of p.fizz){
    const roll=g.phase+phase+seconds*(5.6+2.3*g.pitch);
    const radius=g.r*size;
    const X=xx+g.offset*(sin(g.phase)+.33*sin(roll))/width;
    const Y=y0-g.offset*(.71+cos(g.phase)+.28*cos(roll))/height;
    if(Math.abs(X)>.51+1.45*radius/width||Math.abs(Y)>.51+1.45*radius/height)continue;
    // Retain a brief opening over the city during the first downward
    // shock. The second cloud sweeps right over the lens.
    const gap=smooth(.045,.27,X*X*width*width+Y*Y*height*height);
    const alpha=pressure*g.silver*(1-(1-gap)*.59*(1-flood));
    const oblate=1+smooth(.004,.037,radius)*(.34+.15*sin(roll)+.13*near);
    const rx=radius*oblate,ry=radius*(1+.56*force*(1-front))/oblate;
    const turn=.91*g.pitch+.37*sin(roll*.75)+.4*cos(2.5*y0+phase+seconds*1.36);
    put(X,Y,z,rx,ry,turn,roll,alpha,front);
   }
  }
 }
 return {sample,count};
}

// Air in water has a lower index of refraction. At the critical angle
// the central transmitted image breaks into an inverted outer reflection.
// Distort the normal with a travelling cap wave and a pinched trailing lip.
const vs=`
 attribute vec2 corner;
 attribute vec4 bubble;
 varying vec2 st,screenUV;
 varying vec4 data;
 void main(){
   st=corner;
   data=bubble;
   vec3 p=position;
   vec2 axis=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
   p.xy*=(-p.z)/axis;
   vec4 clip=projectionMatrix*vec4(p,1.);
   screenUV=clip.xy/(2.*clip.w)+.5;
   gl_Position=clip;
 }`;
const fs=stormField+`
 varying vec2 st,screenUV;
 varying vec4 data;
 uniform sampler2D plate;
 uniform float sampled;
 uniform vec2 fit;
 void main(){
   vec2 p=st;
   float t=data.x;
   float size=data.z,pressure=smoothstep(.003,.038,size);
   p.x*=1.+pressure*(.17*p.y+.078*sin(3.5*p.y+t));
   p.y+=pressure*(.089*sin(5.*p.x+t)+.038*sin(9.*p.x-.68*t)+.084*cos(3.*p.x-.39*t));
   float radius=length(p);
   float aa=clamp(.7*fwidth(radius)+.028+pressure*.027,.036,.56);
   float coverage=1.-smoothstep(1.-aa,1.+aa,radius);
   if(coverage<=0.)discard;
   float cap=sqrt(max(0.,1.-dot(p,p)));
   float tir=smoothstep(.727-aa*.56,.775+aa*.56,radius);
   vec2 v=p*(1.-.18*cap);
   float phase=sin(11.*v.x+3.*v.y+1.36*t)+.53*cos(15.*v.y-1.71*t);
   float key=clamp(-.487*v.x+.943*v.y+.16*cap+.031*phase,0.,1.);
   float side=clamp(.46*v.x-.77*v.y+.044*phase,0.,1.);
   float sheen=.33+.67*smoothstep(-.5,1.,phase);
   float shine=pow(key,6.)*(.44+1.4*sheen)*(.19+.81*tir);
   float lower=pow(side,6.)*(.15+.61*sheen)*tir;
   float hot=length((p-vec2(-.31,.52))*vec2(.72,1.3));
   float bead=1.-smoothstep(.0,.16+aa,hot);
   float caustic=1.-smoothstep(.008,.051+aa,abs(radius-.749+.015*phase));
   float rim=pow(1.-cap,2.)*(.21+.7*key+.36*side)*sheen;
   float mist=smoothstep(.055,.43,aa);
   float light=.022+.15*mist+.082*tir+.45*rim+.46*caustic*(.12+key+side*.49)*sheen+
     shine+lower+bead*(.56+.28*sin(t));
   vec3 reflected=vec3(0.);
   if(turn.x>.0&&size>.023){
    // The wide air pockets pass a refracted, inverted view of the
    // churning foam through the near lip at the critical angle.
    vec2 q=screenUV+fit*size*spin(p,data.w)*mix(.64,-1.94,tir);
    vec4 glass=bankAt(clamp(q,vec2(.001),vec2(.999)));
    reflected=glass.rgb*glass.rgb*glass.a*(.11+.29*tir);
   }else if(sampled>.5){
    vec2 q=screenUV+fit*size*vec2(p.x,p.y)*mix(.64,-1.94,tir);
    reflected=.076*min(vec3(.46),texture2D(plate,clamp(q,vec2(.001),vec2(.999))).rgb);
   }
   vec3 hue=mix(vec3(.24,.49,.61),vec3(.82,.97,1.),smoothstep(.1,.83,light));
   vec3 shade=reflected+hue*light*light;
   float alpha=coverage*data.y*(.55+.42*tir+.46*mist+.37*bead);
   gl_FragColor=vec4(shade,min(.94,alpha));
   #include <colorspace_fragment>
 }`;

function makeSpindrift(T,quality,shroud){
 const plume=createPlumes(quality),n=plume.count;
 const geo=new T.BufferGeometry();
 const attribute=(name,size)=>{
  const a=new T.BufferAttribute(new Float32Array(size*4*n),size);
  geo.setAttribute(name,a);return a;
 };
 const xyz=attribute('position',3),corner=attribute('corner',2),data=attribute('bubble',4);
 xyz.setUsage(T.DynamicDrawUsage);data.setUsage(T.DynamicDrawUsage);
 const ix=[];
 for(let i=0;i<n;i++){
  const k=4*i;
  for(let j=0;j<4;j++)corner.setXY(k+j,(j===0||j===3)?-1.38:1.38,j<2?-1.38:1.38);
  ix.push(k,k+1,k+2,k,k+2,k+3);
 }
 geo.setIndex(ix);
 const uniforms={plate:{value:null},sampled:{value:0},fit:{value:new T.Vector2()}};
 const mat=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms,transparent:true,
  depthTest:false,depthWrite:false,toneMapped:false});
 const foam=new T.Mesh(geo,mat);
 foam.frustumCulled=false;foam.name='Air torn from the court';
 const tile=new T.DataTexture(whiteWater(),tileSize,tileSize);
 tile.wrapS=tile.wrapT=T.RepeatWrapping;
 tile.magFilter=tile.minFilter=T.LinearFilter;
 tile.needsUpdate=true;
 const storm={water:{value:tile},turn:{value:new T.Vector4()},eye:{value:new T.Vector4()},drift:{value:0}};
 Object.assign(uniforms,storm);
 const breaker=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:stormFragment,uniforms:storm,transparent:true,
  depthTest:false,depthWrite:false,toneMapped:false
 }));
 breaker.frustumCulled=false;breaker.name='Undertow';
 shroud.geometry.addEventListener('dispose',()=>{
  geo.dispose();mat.dispose();tile.dispose();breaker.geometry.dispose();breaker.material.dispose();
 });
 let field=null;
 shroud.userData.drawFoam=(renderer,camera,plate=null)=>{
  if(!field||field.still||!renderer.isWebGLRenderer)return;
  const aspect=camera.aspect,w=min(1,1/aspect),h=min(1,aspect);
  let k=0;
  plume.sample(field,aspect,(x,y,z,rx,ry,angle,roll,alpha,front)=>{
   const a=cos(angle),b=sin(angle);
   for(let j=0;j<4;j++,k++){
    const X=corner.getX(k)*rx,Y=corner.getY(k)*ry;
    xyz.setXYZ(k,2*(x+w*(X*a-Y*b)),2*(y+h*(X*b+Y*a)),-z);
    data.setXYZW(k,roll,alpha,rx,front);
   }
  });
  if(!k&&field.u<=.876)return;
  const clear=renderer.autoClear;
  try{
   renderer.autoClear=false;
   if(field.u>.876){
    const state=surgeClock(field.u,aspect);
    storm.turn.value.set(state.gate,state.fill,state.peak,state.ebb);
    storm.eye.value.set(state.cx,state.cy,state.w,state.h);
    storm.drift.value=state.t;
    renderer.render(breaker,camera);
   }else storm.turn.value.set(0,0,0,0);
   if(!k)return;
   geo.setDrawRange(0,k*1.5);
   xyz.needsUpdate=data.needsUpdate=true;
   uniforms.plate.value=plate;uniforms.sampled.value=plate?1:0;
   uniforms.fit.value.set(w,h);
   renderer.render(foam,camera);
  }finally{
   renderer.autoClear=clear;
   uniforms.plate.value=null;
  }
 };
 return v=>{field=v};
}

return {createPlumes,makeSpindrift};})();

const {createDownfall}=(()=>{

// This layer stays in the surrounding water while the court and lens
// plunge. Screen speed is determined by distance, lens angle and drag.
function createDownfall(T,parent,quality){
 let s=812733;
 const rnd=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
 const count=[465,1120,1720,2230][quality],xyz=[],data=[],corners=[],ix=[];
 for(let k=0;k<count;k++){
  const x=(rnd()-.5)*113,z=53-rnd()*91,y=68-rnd()*188;
  const grain=rnd(),rate=rnd(),r=rnd();
  for(let i=0;i<4;i++){
   xyz.push(x,y,z);data.push(grain,rate,r);
   corners.push((i===0||i===3)?-1:1,i<2?-1:1);
  }
  const p=k*4;ix.push(p,p+1,p+2,p,p+2,p+3);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 g.setAttribute('current',new T.Float32BufferAttribute(data,3));
 g.setAttribute('corner',new T.Float32BufferAttribute(corners,2));g.setIndex(ix);
 const dive={velocity:{value:0},deep:{value:0},drag:{value:0}};
 const whiteout=new T.Mesh(g,new T.ShaderMaterial({uniforms:dive,depthWrite:false,transparent:true,side:T.DoubleSide,
  blending:T.AdditiveBlending,vertexShader:`
   attribute vec3 current;
   attribute vec2 corner;
   varying vec2 st;
   varying float dim,gold;
   uniform float velocity,deep,drag;
   void main(){
    vec3 p=position;
    p.y+=deep*(.81+.19*current.y);
    p.x+=1.1*drag*sin(2.7*drag+position.z);
    vec4 w=modelViewMatrix*vec4(p,1.);
    vec3 route=mat3(viewMatrix)*vec3(.015*sin(p.y),1.,.014);
    vec2 a=route.xy*w.z-route.z*w.xy;
    float radial=length(a)/max(1.,-w.z);
    a=normalize(a+vec2(.001));
    float width=.008+.047*current.x*current.x;
    float reach=width+(.06+4.61*current.y*current.y)*velocity*radial;
    w.xy+=vec2(-a.y,a.x)*corner.x*width+a*reach*corner.y;
    gl_Position=projectionMatrix*w;
    st=corner;
    dim=smoothstep(1.,9.,-w.z)*(1.-smoothstep(52.,100.,-w.z))*velocity*(.063+.41*current.z);
    gold=step(.924,current.z);
   }`,fragmentShader:`
   varying vec2 st;
   varying float dim,gold;
   void main(){
    float a=dim*(1.-smoothstep(.0,1.,abs(st.x)))*(1.-smoothstep(.12,1.,abs(st.y)));
    gl_FragColor=vec4(mix(vec3(.31,.61,.78),vec3(.88,.60,.31),gold),a);
    #include <colorspace_fragment>
   }`}));
 whiteout.name='The ascending drift';whiteout.frustumCulled=false;whiteout.visible=false;whiteout.renderOrder=743;
 parent.add(whiteout);
 // Fallback for a device without a depth render target.
 const shroud=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{pall:{value:new T.Vector3()},night:{value:0},shut:{value:0}},transparent:true,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 at;void main(){at=uv-.5;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 at;uniform float night,shut;uniform vec3 pall;
   void main(){float r=length(at*vec2(1.82,1.65));
    float mouth=smoothstep(.47,1.128,r+.541*shut+.041*sin(4.*at.x-8.*at.y+9.*pall.z));
    float x=at.x-.28*at.y+.41*sin(17.7*pall.z)+.031*sin(22.*pall.z-17.*at.y);
    float pool=1.-smoothstep(.13,.58,r);
    float light=.074+.89*pool+(.43+.91*exp(-8.41*x*x))*pall.y*(1.-.78*pool);
    float dim=(1.-smoothstep(.707,1.,night))*(1.-night*.71)*(1.-(.63+.359*shut)*mouth)*mix(1.,light,pall.x);
    float crossing=smoothstep(.786,.805,pall.z)*(1.-smoothstep(.891,.932,pall.z));
    float foam=smoothstep(.769,.785,pall.z)*(1.-smoothstep(.789,.806,pall.z));
    dim=mix(dim,.02+.44*(1.-smoothstep(.17,.97,r)),crossing);
    float wash=.89+.21*sin(21.*at.x+13.*at.y+410.*pall.z);
    gl_FragColor=vec4(vec3(.063,.097,.113)*wash*foam,1.-dim*(1.-foam));
   }`
 }));
 shroud.name='Extinction';shroud.frustumCulled=false;shroud.renderOrder=1e6;shroud.visible=false;parent.add(shroud);
 const froth=makeSpindrift(T,quality,shroud);
 return {shroud,frame(v){
  froth(v);
  // Counter the yaw of the sinking court. Marine snow in open water
  // lags behind its rotation, then streaks up past the camera.
  whiteout.rotation.y=-(v?.yaw||0)*.87;
  whiteout.visible=(v?.velocity||0)>.008;
  if(whiteout.visible){
   dive.velocity.value=v.velocity;dive.deep.value=v.depth;dive.drag.value=v.fall;
  }
  shroud.visible=false;
  shroud.material.uniforms.pall.value.set(v?.cloak||0,v?.glint||0,v?.still ? .655 : (v?.u||0));
  shroud.material.uniforms.night.value=v?.dark||0;
  shroud.material.uniforms.shut.value=v?.squeeze||0;
 }};
}

return {createDownfall};})();

const {bottomCurrent,createPressure}=(()=>{
// Moving gardens and collapse at the edge of the submerged district.



// With the wrist down-current, suspended grains travel along -X,+Z.
// A grain tracks displacement, while a rooted blade leans into velocity.
// The ends of long blades trail the root by just over half a second.
function bottomCurrent(out,t,event){
 const v=event?.drowning;
 if(event?.still||v?.still)return out.set(0,0,0,0);
 const clock=v?v.u*36:t;
 const {swell,flow}=respiration(clock);
 const draw=v?step(.795,.908,v.u):0;
 return out.set(swell-.5,flow,respiration(clock-.59).flow,draw);
}

function createPressure({T,root,quality:q,variant,seed}){
 let state=seed+2026;
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 const U=value=>({value}),uni={clock:U(0),pulse:U(0),progress:U(0),count:U(.8),darkness:U(0)};
 uni.tide=U(new T.Vector4());
 const p=[],f=[],idx=[];
 const {sin,cos,PI}=Math;
 const g=new T.BufferGeometry();
 // Tapered ribbons share a current field so neighbouring fronds move together.
 for(let side of [-1,1])for(let j=0;j<[17,33,46,64][q];j++){
  let z=-5.34+rand()*11,x=side*(4.25+rand()*2.87),y=-1.05-rand()*.38,l=.61+rand()*.79,b=rand();
  for(let blade=0;blade<(q?15:9);blade++){
   const a=blade*2.4,X=x+.19*cos(a),Z=z+.23*sin(a),w=.017+rand()*.041,h=l*(.63+rand()*.61);
   let k=p.length/3;
   for(let n=0;n<=9;n++){
    const v=n/9,dk=w*(1.12-v**3.1),r=.13*v+.064*v*sin(j+n);
    for(let d of [-1,1]){
     p.push(X+cos(a)*r+dk*d*sin(a+v*2),y+v*h,Z+sin(a)*r+dk*d*cos(a+v*2));
     f.push(v,b,rand()*.14+blade/17,d);
    }
    if(n){let m=k+n*2;idx.push(m-2,m-1,m,m,m-1,m+1)}
   }
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('flow',new T.Float32BufferAttribute(f,4));g.setIndex(idx);
 const seaweed=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:uni,
 vertexShader:`attribute vec4 flow;varying vec4 h;varying vec3 wp;
 uniform float clock,pulse;uniform vec4 tide;
 void main(){
  vec3 a=position;float v=flow.x*flow.x;
  float response=mix(tide.y,tide.z,flow.x*(.56+.44*flow.y));
  float bend=(.73+.35*flow.y)*response+.79*tide.w;
  a.x+=v*(.126*sin(a.z*1.22+clock*1.27+a.y*1.38)+.071*sin(a.y*4.13+clock*1.7+flow.z*3.1)+.032-.16*bend);
  a.z+=v*(.116*cos(clock*.97+position.x+.92*a.y)+.333*bend);
  a.y-=v*(.05+.04*sin(clock*.8+a.x)+pulse*.18+.066*bend*bend);
  h=flow;wp=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(a,1.);
 }`,
 fragmentShader:`varying vec4 h;varying vec3 wp;uniform float darkness;
 void main(){
  if(wp.y>.0){
   vec2 p=abs((wp.xz*cameraPosition.y-cameraPosition.xz*wp.y)/max(.001,cameraPosition.y-wp.y));
   if(p.x<3.83&&p.y<4.53)discard;
  }
  vec3 c=mix(vec3(.008,.022,.017),vec3(.095,.073,.027),h.y);
  c*=.14+(h.z*.62+1.5*h.x*h.x)*(.73+.27*sin(h.w*12.+h.x*23.));
  c+=vec3(.045,.128,.113)*pow(h.x,7.)*(.47+abs(h.w))*(1.-darkness);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`}));
 seaweed.name='Meadow of ribbon worms';root.add(seaweed);
 const silt=new T.BufferGeometry(),N=[168,468,684,1070][q],centres=[],attr=[];
 for(let i=0;i<N;i++){
  const d=i%2?1:-1,x=d*(3.94+rand()*3.96),z=-6.5+rand()*10.7;
  centres.push(x,-.35-rand()*.84,z);attr.push(rand(),rand(),rand(),rand());
 }
 silt.setAttribute('position',new T.Float32BufferAttribute(centres,3));
 silt.setAttribute('seed',new T.Float32BufferAttribute(attr,4));
 const s=new T.Points(silt,new T.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,
 vertexShader:`attribute vec4 seed;uniform float clock,pulse,progress,count;uniform vec4 tide;varying float a,r;
 void main(){
  vec3 x=position;float rise=clamp((progress-.31*seed.x)*1.53,0.,1.);
  x.y+=rise*(.9+seed.y*4.2);
  x.x+=.72*rise*sin(clock*.78+seed.w*16.)+.23*sign(x.x);
  x.z+=1.25*rise*cos(clock*.61+seed.w*18.);
  x+=vec3(-.51,.10,1.10)*tide.x*rise*(.46+.29*seed.y);
  vec4 p=modelViewMatrix*vec4(x,1.);
  gl_Position=projectionMatrix*p;
  float side=dot(normalize(cameraPosition.xz),normalize(x.xz));
  gl_PointSize=clamp((328.+440.*seed.z)*(1.+rise)/max(.1,-p.z),2.,112.);
  a=pulse*(1.-smoothstep(.08,.58,side))*(.053+.096*seed.y)*count*smoothstep(.0,.24,rise);
  r=seed.w;
 }`,fragmentShader:`varying float a,r;void main(){
  float d=length(gl_PointCoord-.5);float alpha=1.-smoothstep(.01,.50,d);
  gl_FragColor=vec4(mix(vec3(.027,.053,.043),vec3(.171,.181,.128),r),alpha*a);
  #include <colorspace_fragment>
 }`}));
 s.frustumCulled=false;s.name='Sediment front';root.add(s);
 const n=[23,66,103,146][q],chunks=new T.InstancedMesh(new T.DodecahedronGeometry(),new T.MeshStandardMaterial({flatShading:true,roughness:.94,color:0x595347}),n);
 chunks.name='Collapsing archivolts';chunks.frustumCulled=false;root.add(chunks);
 const a=new T.Object3D(),stones=Array.from({length:n},(_,i)=>[(i%2?1:-1)*(3.83+rand()*5.11),2+rand()*6,-12+rand()*8,rand()*.32,rand()*.114+.035]);
 return(t,phase,burst,decor,cam,e)=>{
  const impact=e.kind==='pressure'?e.power:0;
  bottomCurrent(uni.tide.value,t,e);
  uni.clock.value=e.drowning?e.drowning.u*36:t;uni.pulse.value=impact;uni.progress.value=e.u;uni.count.value=decor;
  uni.darkness.value=e.kind==='passing'||e.kind==='silence'?e.power:0;
  chunks.visible=s.visible=impact>.002&&decor>.02;
  if(chunks.visible){
   for(let i=0;i<n;i++){
    const [x,y,z,delay,r]=stones[i],u=Math.max(0,e.u-delay),k=r*impact;
    a.position.set(x+.31*sin(t+i),y-17.2*u*u,z+sin(t*.6+z)*u*1.6);
    a.rotation.set(u*6+i,u*3.2+x,u*2.13);
    a.scale.set(k,k*(.37+i%4),k*.74);a.updateMatrix();chunks.setMatrixAt(i,a.matrix);
   }
   chunks.instanceMatrix.needsUpdate=true;
  }
 }
}

return {bottomCurrent,createPressure};})();


const {createFauna}=(()=>{
// The False Harbour. Longitudinal stations on the jaw, mantle and spine
// carry a travelling flexion wave. Three native draws cover all the fauna.
const {abs,sin,cos,min,max,sqrt,PI,pow,exp}=Math, tau=PI*2;
const clamp=x=>max(0,min(1,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const mix=(x,y,k)=>x+(y-x)*k;
const path=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));

// A small indexed loft builder. Topology is immutable after the dive starts.
// Anatomical weights are independent of colour. This keeps the teeth attached
// to the hinge and the fringe of each fin attached to the backbone.
function carve(T){
 const P=[],K=[],F=[],A=[],cache=new Map();
 function vertex(p,col,aux,gain=1) {
  if(!cache.has(col))cache.set(col,new T.Color(col));
  const c=cache.get(col);
  P.push(...p);K.push(c.r*gain,c.g*gain,c.b*gain);
  A.push(aux?.[0]||0,aux?.[1]||0,aux?.[2]||0);
 }
 function loft(m,n,fn,closed=true) {
  const row=closed?n:n+1, off=P.length/3;
  for(let i=0;i<=m;i++)for(let j=0;j<row;j++){
   vertex(...fn(i/m,j/n,i,j));
   if(!i||(!closed&&j===n))continue;
   const c=off+i*row+j,d=off+i*row+(j+1)%row,a=c-row,b=d-row;
   F.push(a,b,c,b,d,c);
  }
 }
 function bulb(x,y,z,r,h,w,col,aux,n=7){
  loft(max(3,Math.round(n*.63)),n,(u,v)=>{
   const a=(u-.5)*PI,b=tau*v;
   return [[x+r*sin(a),y+h*cos(a)*cos(b),z+w*cos(a)*sin(b)],col,aux];
  });
 }
 function vein(points,radii,col,aux,n=5) {
  let p=points.map(a=>new T.Vector3(...a)),t=new T.Vector3(),s=new T.Vector3(0,1,0),b=new T.Vector3();
  const L=p.length-1;
  loft(L,n,(u,v,i,j)=>{
   if(!j){
    t.subVectors(p[min(i+1,L)],p[max(i-1,0)]).normalize();
    if(abs(t.dot(s))>.97){if(abs(t.z)<.7)s.set(0,0,1);else s.set(0,1,0)}
    b.crossVectors(t,s).normalize();s.crossVectors(b,t).normalize();
   }
   const r=typeof radii==='number'?radii:radii[i],a=r*cos(tau*v),c=-r*sin(tau*v);
   return [[p[i].x+s.x*a+b.x*c,p[i].y+s.y*a+b.y*c,p[i].z+s.z*a+b.z*c],col,aux];
  })
 }
 function shape(){
  const g=new T.BufferGeometry();
  for(const [key,a] of [['position',P],['tincture',K],['rig',A]])g.setAttribute(key,new T.Float32BufferAttribute(a,3));
  g.setIndex(F);g.computeVertexNormals();g.computeBoundingSphere();
  return g;
 }
 return {loft,bulb,vein,shape};
}

// Monotone Hermite interpolation in each cross section. Sharp gill creases
// can be placed very close to the operculum without a catmull-rom overshoot.
function sections(stations){
 function value(i,j){
  if(i<=0||i>=stations.length-1)return 0;
  const a=stations[i-1],b=stations[i],c=stations[i+1],
   l=(b[j]-a[j])/(b[0]-a[0]),r=(c[j]-b[j])/(c[0]-b[0]);
  return l*r<=0?0:2*l*r/(l+r);
 }
 return x=>{
  let i=0;while(i<stations.length-2&&x>stations[i+1][0])i++;
  const a=stations[i],b=stations[i+1],k=b[0]-a[0],u=clamp((x-a[0])/k);
  return a.slice(1).map((v,j)=>mix(v,b[j+1],smooth(u))+k*u*(1-u)*((1-u)*value(i,j+1)-u*value(i+1,j+1)));
 };
}
function dragonGeometry(T,q,rand){
 const {loft,vein,bulb,shape}=carve(T);
 const slate=0x485b5d,ink=0x0e1419,vent=0x412d37,skin=0x253237;
 const mouth=[1,0,0],eye=[0,0,-2],branchia=[0,0,-3],barb=[0,0,-4],ray=[0,0,-5];
 const sign=()=>2*rand()-1,bump=(x,width)=>exp(-(x*x)/(width*width));
 // Transverse sections from caudal peduncle to premaxilla. A high crown
 // drops abruptly to the nasal bridge. The throat is a distensible pouch.
 const cross=sections([
  [-9.72,.025,-.16,.011],[-8.85,.134,-.151,.071],[-7.1,.185,-.211,.132],
  [-5.2,.41,-.27,.24],[-2.6,.606,-.55,.384],[-.85,.78,-.81,.548],
  [.62,1.04,-1.006,.76],[1.86,1.234,-1.257,.928],[2.74,1.37,-1.324,1.021],
  [3.43,1.482,-1.188,1.12],[3.91,1.62,-.51,1.108],[4.56,1.674,.046,.986],
  [5.18,1.462,.142,.873],[5.63,1.018,.113,.72],[6.21,.788,.029,.518],
  [6.55,.39,-.04,.297],[6.686,.159,.066,.013]
 ]);
 const lower=sections([[2.42,-.482,-.82,.52],[3.1,-.49,-1.311,.841],
  [3.78,-.658,-1.508,.958],[4.486,-.824,-1.436,.916],[5.49,-.869,-1.254,.746],
  [6.23,-.55,-1.016,.54],[6.755,-.429,-.81,.32],[7.02,-.258,-.593,.238],[7.13,-.302,-.345,.019]]);
 function near(x,a,side,k=1,hinge=false){
  const [top,belly,w]=(hinge?lower:cross)(x),s=sin(a)*side,c=cos(a);
  const ridges=sin(7*a+.9*sin(x*1.21))*.019+.009*sin(27*a+3*x)+.004*sin(73*a+sin(8*x));
  const furrow=hinge?0:-.042*bump(c+.18,.089)*smooth((2.4-x)*1.4);
  const relief=hinge?.011*sin(a*9+x*5):ridges*w+furrow;
  return [x,mix(top,belly,.5-.5*c)+relief*c,s*(w+relief)*k];
 }
 const N=[106,145,176,205][q],ring=[25,34,46,54][q];
 loft(N,ring,(u,v)=>{
  const x=mix(-9.72,6.686,1.5*u-.5*u*u),a=tau*v,c=cos(a),p=near(x,a,1);
  const belly=smooth(-c*1.32),m=cos(5*(x-c*c*.54)+.45*cos(x*3));
  const tone=c<-.31?0x746e64:c<.17?0x435457:c<.56?0x32434a:0x242931;
  p[2]*=1.-.132*bump(x-4.94,.343)*bump(p[1]-.99,.289);
  const orbit=1-.82*bump(x-4.89,.49)*bump(p[1]-1.02,.45);
  const cover=1-.78*bump(x-2.16-.41*c*c,.37)*(1-abs(c));
  return [p,tone,null,(.698+.23*belly+.05*m+.092*sin(19*a+x*.82))*orbit*cover];
 });
 loft(q?49:31,q?22:18,(u,v)=>{
  const x=mix(2.42,7.13,u),a=tau*v;
  return [near(x,a,1,1,true),cos(a)>.38?vent:cos(a)<-.51?0x544742:0x455151,mouth,.732+.123*cos(12*a+x)];
 });
 // A folded floor spans the corner of the jaws. Pigment grows darker
 // toward the pharynx. The outer margin continues into the maxillary bone.
 for(const d of [-1,1]){
  const arcs=(u,v)=>{
   const a=near(3.03+1.81*u,2.05,d,.96),b=near(3.21+1.795*u,.93,d,.917,true);
   const fold=sin(PI*v);
   return [mix(a[0],b[0],v)-(.08+.41*u)*fold,mix(a[1],b[1],v),mix(a[2],b[2],v)+d*(.062*sin(42*u+v*2.5)-.26*u)*fold]
  };
  loft(31,9,(u,v)=>[arcs(u,v),vent,[v,0,0],.31+.29*u+.21*cos(42*u+v*2.5)],false);
  for(let i=0;i<4;i++){
   const u=.92-.116*i;
   loft(7,6,(v,k)=>{
    const p=arcs(u,v),b=k*tau;
    return [[p[0]+.039*cos(b),p[1],p[2]+.052*sin(b)],0x6a504c,[v,0,0],.88-.17*i];
   })
  }
  for(let jaw=0;jaw<2;jaw++){
   const aux=jaw?mouth:null,first=jaw?3.55:3.84,last=jaw?7.088:6.634;
   function lip(u,side=1) {
    const x=mix(first,last,u),p=near(x,jaw?.856:2.24,d,1,!!jaw);
    p[1]+=(jaw?1:-1)*(.052+.016*sin(46*u+3*d));
    p[2]*=side;return p;
   }
   vein(path(41,u=>lip(u)),path(41,u=>.044+.052*(1-u)**2+.009*cos(33*u+d)),0x65665c,aux,7);
   vein(path(41,u=>lip(u,.895)),path(41,u=>.058+.042*(1-u)),0x684345,aux,7);
   vein(path(32,u=>near(mix(first,last,u),jaw?1.21:1.972,d,1.023,!!jaw)),
     path(32,u=>.027+.019*sin(u*5)),0x263336,aux,5);
   // Staggered palatine needles and main sickle fangs. Damaged teeth
   // have short, thicker tips and the other side has a different spacing.
   const count=jaw?18:16;
   for(let row=0;row<2;row++)for(let i=0;i<count;i++){
    if(row&&(!q||rand()<.27))continue;
    const u=(i+.45+.34*sign())/count;
    const [x,y,z]=lip(u,row?.718:.94),principal=!row&&[3,7,11,count-2].includes(i);
    const old=rand()<.16&&!principal;
    const h=(.26+.24*rand()+.41*u*u+.55*principal)*(.74+.26*sin(u*PI))*min(1,u*5.6+.12);
    const l=h*(row?.55:old?.39:1)*(jaw?1.074:1);
    const w=(.026+.041*h+.019*principal)*(row?.58:1);
    const tilt=.07+rand()*.26,depth=sign()*.115,hook=.18+rand()*.19;
    const point=t=>[x+l*t*(tilt-hook*t*(1+t)),y+(jaw?1:-1)*l*t,z*(1-.13*t)+d*l*t*(depth+.105*(1-t))];
    const length=q?7:4;
    const auxDental=[jaw,0,-1];
    const roots=path(length,point),radii=path(length,t=>w*(.019+pow(1-t,1.31)+.087*old));
    vein(roots,radii,row?0x69675b:principal?0xb6af91:i%3?0x9d9377:0x88856f,auxDental,q?6:4);
    if(!row)bulb(x,y,z,w*1.29,w*1.06,w*1.22,0x694643,aux,6);
   }
  }
  // Bony orbital rim, vitreous dome, round dilated pupil, hazy off-axis
  // tapetum and a faint silver reflection on the edge of the cornea.
  const ex=4.927,ey=.996;
  bulb(ex,ey,d*.827,.423,.309,.131,ink,null,18);
  const rim=(u,k=1)=>[ex+.395*k*cos(u*tau),ey+(.263+.042*cos(u*tau))*k*sin(u*tau)-.044*cos(u*tau)+.013*sin(4*tau*u),d*(.894-.077*cos(tau*u)-.096*sin(tau*u)+.022*cos(tau*5*u))];
  vein(path(32,u=>rim(u,1.09)),path(32,u=>.043+.028*sin(u*tau)+.011*sin(5*tau*u)),0x425257,null,6);
  vein(path(32,u=>rim(u,.92)),.024,0x443e36,null,5);
  bulb(ex,ey,d*.866,.295,.241,.155,0x182029,eye,19);
  bulb(ex+.039,ey-.007,d*.94,.196,.177,.088,0x615e4e,[0,.092,-2],17);
  bulb(ex+.059,ey-.018,d*.984,.171,.149,.055,0x090d11,eye,17);
  bulb(ex+.011,ey+.067,d*1.029,.028,.012,.009,0x93b3ab,[0,.46,-2],7);
  // The sloping skull and sensory canals converge on a pair of nares.
  for(let j=0;j<7;j++){
   const x0=3.13+.53*rand(),a0=.49+.171*j;
   const marks=path(21,u=>near(x0+(4.86-x0)*u,a0+.41*u-.16*sin(5.6*u)+.025*sin(22*u+j),d,1.019));
   vein(marks,path(21,u=>.006+(.019+.011*cos(j))*sin(PI*u)),j%2?0x3e4c45:0x273139,null,5);
  }
  for(let j=0;j<2;j++){
   const p=near(5.62+j*.235,1.18+j*.12,d,1.002);
   bulb(...p,.09,.048,.047,0x303938,null,8);
   bulb(p[0]+.03,p[1]+.024,p[2]+d*.025,.057,.037,.032,ink,null,8);
  }
  // Two thin, flared overlapping plates leave a dark slit behind the
  // operculum. Hairline branchiostegal rays spread over its ventral lip.
  function plate(u,v,lobe=0){
   const a=.42+2.46*u,arch=sin(PI*u);
   const b=2.885+.41*u-.94*arch+.071*sin(6.8*u)+lobe*.22;
   const x=mix(b,3.917+.338*u+.216*arch,v);
   const lift=arch*(.19*(1-v)+.083*sin(v*PI)+.032*lobe+.017*cos(19*u+4*v));
   const p=near(x,a,d,1+lift);
   p[1]+=.044*arch*(1-v)*cos(a);return p
  }
  loft(q?31:21,q?13:8,(u,v)=>{
   const b=mix(.88,1.31,sin(v*PI))+.075*cos(31*u-4*v);
   return [plate(u,v),u>.72?0x635c52:0x364548,branchia,b]
  },false);
  const cut=path(25,u=>plate(u,0));
  vein(cut,path(25,u=>.012+.045*sin(PI*u)),0x62665d,branchia,6);
  vein(cut.map(([x,y,z])=>[x-.061,y,z*.908]),path(25,u=>.012+.092*sin(PI*u)),0x24181e,branchia,6);
  for(let i=0;i<9;i++){
   const a=.072+.098*i;
   vein(path(13,u=>plate(a+(.52-a)*u*.51,u*.76)),path(13,u=>.006+.019*(1-u)**2),
      i<5?0x384549:0x63574f,branchia,4);
  }
  for(let k=0;k<4;k++){
   const b=2.85+.307*k;
   vein(path(12,u=>near(b+.312*u+.16*sin(u*3.31),2.19+.72*u,d,1.023,true)),
    path(12,u=>.023+.042*sin(u*PI)),0x736657,mouth,5)
  }
  // A sparse paired line of light organs sits in a dark sensory groove.
  for(let j=0;j<36;j++){
   const x=-7.96+j*.273+.017*sign(),k=.014+.048*j/35;
   const a=2.074+.132*sin(1.43*x);
   const [xx,y,z]=near(x,a,d,1.023);
   bulb(xx,y,z,k*1.71,k*1.16,k*.46,ink,null,5);
   bulb(xx,y,z+d*k*.28,k,k*.68,k*.39,0x6c9a97,[0,.12+.52*rand(),0],6);
  }
  // Broad pectoral, tapering ray tips and filamentous free rays.
  const fin=(u,v)=>[2.076-.316*u-v*(3.58-.73*u*u+.077*cos(PI*23*u)),.041-.37*u+v*(.61-1.87*u)+.117*sin(v*PI+u*3),d*(.916+v*(1.69-1.1*u)+.29*sin(v*PI)+v*.055*sin(11*PI*u))];
  loft(42,9,(u,v)=>[fin(u,v),0x3b4948,[0,0,.18+.65*v],.43+.31*pow(abs(cos(PI*11*u)),7)],false);
  for(let i=0;i<=11;i++){
   const l=1+.19*rand()+(i%3===0?.26:0);
   vein(path(9,v=>fin(i/11,v*l)),path(9,v=>.008+.036*(1-v)**2),i?slate:0x65706a,ray,4);
  }
 }
 // The dorsal veil is ragged, interrupted and folded. A few long primary
 // spines project above the torn web. The ventral web trails towards the tail.
 for(const d of [1,-1]){
  const n=d===1?24:14;
  const rays=Array.from({length:n+1},(_,j)=>.68+.28*rand()+.23*sin(.953*j));
  function sail(u,v){
   const x=mix(d>0?2.78:-.31,-8.95,u),limb=sin(PI*pow(u,.53));
   const j=min(n-1,Math.floor(n*u)),p=n*u-j;
   const h=(d>0?1:.47)*(.043+limb*(.43+.69*(1-u)))*mix(rays[j],rays[j+1],smooth(p));
   return [x-v*(.38+.71*limb+.35*limb*(1-v)),cross(x)[d>0?0:1]+d*((h*(1-.173*sin(PI*p))*v)-.066),(.27*sin(u*6)+.056*sin(27*u))*v]
  }
  loft(n*4,5,(u,v)=>[sail(u,v),0x415a5c,[0,0,.2+.74*v],.48+.46*v],false);
  for(let i=0;i<n;i++){
   const u=i/n,l=1+.51*rand()+.462*(i===2||i===5);
   vein(path(8,v=>sail(u,v*l)),path(8,v=>.002+.032*(1-v)**1.37),0x5f655a,ray,5);
  }
 }
 const fork=(u,v)=>{
   const f=u*2-1,h=abs(f);
   return [-9.28-v*(1.24+1.34*pow(h,1.55)),f*(.107+v*(1.59+max(0,f)*.486)),.012*sin(u*16)];
 };
 loft(36,6,(u,v)=>[fork(u,v),slate,[0,0,.86]],false);
 for(let i=0;i<=14;i++)vein(path(7,v=>fork(i/14,v)),path(7,v=>.046*(1.02-v)),slate,ray,5);
 // The illicium rises from the forehead and bends with the weight of its esca.
 const stalk=u=>[4.06+3.81*u+.29*sin(PI*u)-.124*sin(tau*u),1.508+1.57*sin(PI*u*.916)-.921*u,.193*sin(4.71*u)];
 const lure=path(43,stalk);
 vein(lure,path(43,u=>.016+.128*(1-u)**3),0x4f5d58,barb,7);
 const tip=lure.at(-1);
 bulb(...tip,.106,.172,.098,0x426b69,[0,.76,-4],12);
 bulb(tip[0]+.02,tip[1]-.031,tip[2]+.045,.074,.119,.056,0xa1cbc2,[0,1.04,-4],11);
 for(let k=0;k<10;k++){
  const a=tau*k/10,l=.13+.36*rand(),r=.063+.089*rand();
  vein(path(8,u=>[tip[0]+r*sin(a+u)*u-.045*sin(6*u),tip[1]-l*u,tip[2]+r*cos(a)*u]),
    path(8,u=>.015*(1.02-u)),0x8aaca0,[0,.27,-4],4);
 }
 for(let k=0;k<6;k++){
  const a=k*2.4,x0=4.55+.35*k,bend=.49+.76*rand(),[x,y,z]=near(x0,PI+.221*sin(a),1,1,true);
  vein(path(10,u=>[x-bend*(u*u*.98+.11*u),y-.71*bend*sin(2.25*u),z+.38*sin(a)*u]),path(10,u=>.021*(1.019-u)),slate,mouth,4);
 }
 return shape();
}

function lanternGeometry(T) {
 const {loft,bulb,shape}=carve(T),fin=0x627271;
 const rings=[[-.31,.015],[-.20,.045],[-.08,.072],[.132,.093],[.259,.084],[.38,.052],[.461,.004]];
 loft(rings.length-1,8,(u,v,i,j)=>{
  const [x,h]=rings[i],a=v*tau;
  const col=[0x2c3937,0x43656a,0xbfccc0,0x748c86,0x526568,0x748c86,0xbfccc0,0x43656a][j];
  return [[x,h*cos(a),h*.608*sin(a)],col,[0,j===2||j===6?1:.1,0]];
 });
 loft(6,1,(u,v)=>{
  const k=u*2-1;
  return [[-.30-v*(.102+.136*k*k),k*(.023+.121*v),0],fin];
 },false);
 for(const d of [-1,1]){
  bulb(.327,.018,.039*d,.021,.019,.012,0x0c1518,null,5);
  loft(2,1,(u,v)=>[[.199-.071*u-v*.165,.006-.05*u-.049*v,.046*d+d*.089*v*(1-u)],fin],false);
  loft(2,1,(u,v)=>[[-.186+u*.252-.087*v,d*(.04+.02*u+v*.087*u),0],fin],false);
 }
 return shape();
}

function bellGeometry(T,q,rand){
 const {loft,vein,bulb,shape}=carve(T),blue=0x6eabb6,lip=0x92d2c8;
 const cap=(u,v)=>{
  const a=v*tau,b=u*1.88,r=.72*sin(b)*(1+.052*u*u*cos(12*a));
  return [r*cos(a),.69*cos(b)+.033*pow(u,5)*sin(12*a),r*sin(a)];
 };
 loft(10,q>0?48:24,(u,v)=>[cap(u,v),blue,[.16+u**14*.37,.064+u**12*.269,0]]);
 vein(path(72,u=>cap(1,u)),.014,lip,[.55,.23,0],4);
 for(let j=0;j<12;j++) {
  const a=tau*j/12;
  if(q)vein(path(11,u=>cap(u,j/12)),.006,lip,[.306,.16,0],3);
  const l=1.32+1.85*rand();
  const [x,y,z]=cap(1,j/12);
  const tentacle=u=>[x*(1-.58*u)+.038*sin(7*u+j)*u,y-l*u,z*(1-.52*u)+.074*sin(9*u+a)*u];
  vein(path(q?15:8,tentacle),path(q?15:8,u=>.021*(1-.91*u)),0x88a5a5,[.42,.144,0],3);
  if(j%3)continue;
  bulb(.193*cos(a),.29,.193*sin(a),.175,.233,.147,lip,[.42,.15,0],8);
  loft(23,2,(u,v)=>{
   const b=a+3.1*u+v*.81,k=.203-.13*u+.08*cos(v*PI)+.047*sin(u*26+v*3);
   return [[k*cos(b),.23-u*1.97+.049*v*sin(u*33),k*sin(b)],blue,[.25,.13,0]];
  },false);
 }
 return shape();
}

const vHead=`
attribute vec3 tincture,rig;
uniform float clock,alarm;
varying vec3 world,norm,tone,pivot,joint;
varying float spark;
void main(){
 vec3 p=position,n=normal;
 joint=rig;
 tone=tincture;
 pivot=p;
 spark=0.;
`;
const vTail=`
 world=(frame*vec4(p,1.)).xyz;
 norm=normalize(mat3(frame)*n);
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`;
const minnowVS='uniform float tailRun;\n'+vHead+`
 mat4 frame=modelMatrix*instanceMatrix;
 float phase=fract(float(gl_InstanceID)*.618034)*6.283;
 float beat=clock*(9.3+.96*sin(phase))+phase*8.+p.x*5.+tailRun;
 float wave=max(.0,.32-p.x);
 p.z+=(.144+.063*alarm)*wave*wave*sin(beat);
 n.x+=(.39+.15*alarm)*wave*cos(beat)*n.z;
 spark=.5+.5*sin(clock*2.85+phase*4.+frame[3].x*1.84);
`+vTail;
const jellyVS=vHead+`
 mat4 frame=modelMatrix*instanceMatrix;
 float phase=fract(float(gl_InstanceID)*.618034)*6.283;
 float beat=clock*(1.71+.18*sin(phase))+phase;
 float lengthArm=max(0.,-.15-p.y);
 float jet=pow(.5+.5*sin(beat+.64*p.y),2.);
 p.xz*=(1.-jet*.195);
 p.y+=.122*jet*clamp(p.y+.23,-.38,1.);
 p.x+=lengthArm*(.131*sin(.93*clock+phase-lengthArm*1.47+p.z)+.18);
 p.z+=lengthArm*.109*cos(.74*clock+phase-lengthArm*1.52+p.x);
 spark=.63+.31*jet;
`+vTail;
const dragonVS=vHead+`
 mat4 frame=modelMatrix;
 // Veil bends at the pterygiophores. The stiff proximal portion remains
 // against the flank. Both membrane and associated rays share the soft tip.
 if(rig.z>.0||rig.z< -4.5){
  float fan=smoothstep(.91,2.46,abs(position.z));
  float span=smoothstep(1.02,1.93,abs(position.y));
  float beat=clock*1.71+.61*p.x+abs(position.z);
  float finWave=sin(beat)*.252;
  p.y+=fan*finWave;
  p.z+=fan*sign(p.z)*cos(beat)*.174+(1.-fan)*span*finWave;
  n.y-=fan*.17*sin(beat);
 }
 if(abs(rig.z+3.)<.01){
  // Inhalation and opening of the gill slit.
  float air=(.54+.46*cos(clock*1.54+.807))*smoothstep(.13,.92,abs(p.z))*(1.-smoothstep(2.46,3.82,p.x));
  p.z+=air*sign(p.z)*.096;
 }
 if(abs(rig.z+4.)<.01){
  float hanging=smoothstep(4.19,7.91,p.x);
  p.z+=.34*hanging*sin(clock*1.38-p.x*.37);
  p.y+=.171*hanging*cos(clock*1.29-p.x*.34);
  p.x+=.164*hanging*sin(clock*.91-p.x*.17);
 }
 float bite=rig.x*(-.217+.063*sin(clock*1.54)+.018*sin(clock*2.91));
 mat2 hinge=mat2(cos(bite),sin(bite),-sin(bite),cos(bite));
 vec2 jointXY=vec2(3.15,-.51);
 p.xy=jointXY+hinge*(p.xy-jointXY);
 n.xy=hinge*n.xy;
 // Increasing amplitude of lateral displacement from head to tail.
 float w=clock*1.41+.515*p.x;
 float a=max(0.,4.-p.x);
 float amp=.084+.0073*a*a;
 float slope=.515*amp*cos(w)-.0146*a*sin(w);
 p.z+=amp*sin(w);
 p.y+=.137*amp*sin(w*.84-.51);
 p.x+=.00023*a*a*a-slope*position.z;
 n.xz=mat2(1.,slope,-slope,1.)*n.xz;
 spark=.62+.174*sin(clock*1.34-p.x*.83);
`+vTail;

const fHead=`
uniform float clock,alarm,visibility;
uniform vec3 current;
varying vec3 world,norm,tone,pivot,joint;
varying float spark;
void main(){
 vec3 v=normalize(cameraPosition-world);
 vec3 n=normalize(norm);
 if(dot(v,n)<.0)n=-n;
 vec3 l=normalize(vec3(-.42,.87,.219));
 vec3 hv=normalize(l+v);
 float gleam=clamp(dot(n,hv),.0,1.);
 float rim=pow(max(.0,1.-abs(dot(n,v))),2.);
 float dist=distance(world,cameraPosition);
 float sky=max(0.,dot(n,l));
 float alpha=1.;
 vec3 color;
`;
const fTail=`
 gl_FragColor=vec4(color,alpha);
 #include <colorspace_fragment>
}
`;
const minnowFS=fHead+`
 float scale=sin(197.*pivot.x+1.7*cos(240.*pivot.y));
 color=tone*(.052+.31*sky+.044*joint.y*spark);
 color+=current*(.032*rim+pow(gleam,22.)*(.117+.83*spark*spark+.096*scale));
 color=mix(color,vec3(.005,.019,.022),smoothstep(7.,29.,dist)*.86);
`+fTail;
const jellyFS=fHead+`
 float radii=cos(12.*atan(pivot.x+.0001,pivot.z)+.48*sin(pivot.y*6.42));
 float ribs=pow(abs(radii),13.);
 float fresnel=.69*rim+.184*ribs+.322*joint.y;
 alpha=clamp(.67*joint.x+.28*fresnel,.0,.52)*(1.-smoothstep(7.,31.,dist))*(1.-.76*alarm);
 // The transparent bell catches glancing light along its radial canals.
 color=(tone*(.194+.42*fresnel)+current*(.37*joint.y+pow(gleam,43.)*.49+.14*rim))*spark;
`+fTail;
const salinity=`
float granule(vec3 p){
 p=fract(p*vec3(.1031,.11369,.13787));
 p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
float surfaceNoise(vec3 p){
 vec3 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec3 e=vec3(1.,0.,0.),s=e.zxy,h=e.yzx;
 return mix(mix(mix(granule(i),granule(i+e),f.x),mix(granule(i+s),granule(i+s+e),f.x),f.y),
            mix(mix(granule(i+h),granule(i+h+e),f.x),mix(granule(i+h+s),granule(i+1.),f.x),f.y),f.z);
}
`;
const dragonFS=salinity+fHead+`
 float veil=clamp(joint.z,0.,1.);
 float tooth=1.-step(.04,abs(joint.z+1.));
 float lens=1.-step(.04,abs(joint.z+2.));
 float horn=1.-step(.04,abs(joint.z+5.));
 // Waterborne mottling follows the unflected surface in all camera views.
 vec3 local=pivot*vec3(2.72,4.72,4.55);
 float broad=surfaceNoise(local);
 float stain=surfaceNoise(local*3.71+broad*1.99);
 float brine=surfaceNoise(local*8.81+stain*1.48);
 float mask=(1.-tooth)*(1.-lens);
 float tarnish=.46+.62*broad+.54*stain+.138*brine;
 vec2 grid=vec2(pivot.x-.084*sin(2.61*pivot.y),pivot.y+.217*pivot.z);
 grid=grid*vec2(9.34,13.2)+.26*vec2(stain,broad);
 float fidelity=1.-smoothstep(.27,1.07,length(fwidth(grid)));
 grid.x+=.5*mod(floor(grid.y),2.);
 vec2 cell=fract(grid)-.5;
 float shingle=smoothstep(.31,.465,length(cell))*(.43+.57*cell.x);
 float scales=mask*fidelity*(1.-smoothstep(1.75,3.5,pivot.x));
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 if(noise>visibility*(1.-.218*veil))discard;
 if(world.y>.0&&cameraPosition.y>world.y){
  vec2 g=abs((world.xz*cameraPosition.y-cameraPosition.xz*world.y)/(cameraPosition.y-world.y));
  if(g.x<3.78&&g.y<4.51)discard;
 }
 // Shallow ridges split the specular lobe. The slime film over the scales
 // carries a second, narrower lobe. The cornea stays optically smooth.
 vec2 slope=(vec2(brine,stain)-.5)*.499*mask+scales*cell*(1.22*shingle-.25);
 vec3 tv=normalize(cross(abs(n.y)<.96?vec3(0.,1.,0.):vec3(.0,.0,1.),n));
 vec3 micro=normalize(n+slope.x*tv+slope.y*cross(n,tv));
 vec3 cold=normalize(vec3(.55,.87,-.47));
 float scatter=max(0.,dot(micro,cold));
 float lambert=max(0.,dot(micro,l));
 float gloss=clamp(dot(micro,hv),.0,1.);
 float edge=pow(max(.0,1.-abs(dot(micro,v))),3.);
 float film=pow(gloss,53.)*(.038+.159*stain+.032*sky);
 film+=.107*pow(gleam,94.)*(.094+.906*brine);
 float cap=pow(clamp(dot(micro,normalize(v+cold)),.0,1.),49.);
 vec3 glint=vec3(.49,.67,.754)*film+vec3(.38,.56,.603)*(.25*cap+.116*edge*sky);
 // Exposed dentine is ivory only at its thinnest edges, with diffuse
 // transmission from above. Pigment and occlusion collect at the root.
 float translucency=tooth*(.13+.231*rim)+.051*veil;
 float base=.093+.477*lambert+.147*scatter+translucency;
 float variation=mix(.91+.19*broad,tarnish,mask)*(.917+.266*brine)*(1.-scales*shingle*.41);
 color=tone*base*variation*vec3(.73,.91,1.);
 color+=vec3(.009,.015,.018)*mask*edge;
 color+=glint*(.74+.31*scatter+.49*lens);
 color+=tone*veil*(.057*sky+.129*scatter);
 color+=vec3(.011,.013,.012)*horn*stain;
 color+=vec3(.036,.047,.053)*lens*rim;
 float spokes=sin(atan(pivot.y-.989,pivot.x-4.966+.0001)*59.+1.09*brine);
 color*=1.+.234*spokes*lens;
 // Broken cold reflections along the operculum. The small point of
 // bioluminescence ahead of the upper jaw picks out the front teeth.
 float flecklight=smoothstep(.41,.83,brine*.43+broad*.57);
 vec3 escaVec=vec3(7.87,1.01,-.17)-pivot;
 float esca=1./(.45+dot(escaVec,escaVec));
 color+=vec3(.128,.349,.375)*esca*max(.07,dot(normalize(escaVec),micro))*(.21+.81*tooth);
 color+=vec3(.43,.62,.67)*(.33*cap+.06*scatter*edge)*flecklight;
 color+=tone*joint.y*joint.y*spark*3.27;
 color=mix(color,vec3(.004,.016,.018),smoothstep(12.,39.,dist)*.87);
`+fTail;


function createFauna({T,root,variant=0,quality=1,seed=9124}){
 const q=min(3,max(0,quality|0));
 let state=seed+variant*7949;
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const clock={value:0},alarm={value:0},visibility={value:1},tailRun={value:0},
  current={value:new T.Color([0xb8d6cb,0x99bfcc,0xb8cabc,0xb3c3c7][variant%4])};
 function material(vertexShader,fragmentShader,transparent=false){
  return new T.ShaderMaterial({
   vertexShader,fragmentShader,side:T.DoubleSide,transparent,depthWrite:!transparent,
   uniforms:{clock,alarm,current,visibility,tailRun},forceSinglePass:true
  });
 }
 const route=new T.Group(),dragon=new T.Mesh(dragonGeometry(T,q,rand),material(dragonVS,dragonFS));
 dragon.name='The False Harbour';dragon.frustumCulled=false;dragon.visible=false;
 route.add(dragon);root.add(route);
 function shoal(name,g,m,count){
  const o=new T.InstancedMesh(g,m,count);
  o.name=name;o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;
  root.add(o);return o;
 }
 const F=[65,129,207,265][q],J=[4,7,10,12][q];
 const fish=shoal('Silversides',lanternGeometry(T),material(minnowVS,minnowFS),F);
 const medusa=shoal('Glass bells',bellGeometry(T,q,rand),material(jellyVS,jellyFS,true),J);
 const sample=new T.Object3D(),camDefault=new T.Vector3(0,9,15);
 sample.rotation.order='YXZ';
 const streams=[
  [-.87,8.86,1.31,.155],[-2.34,7.86,.79,-.127],
  [-.41,7.42,-.31,-.137],[2.46,9.84,1.94,.119],
  [1.37,10.81,.97,-.105],[.26,8.54,.46,.131]
 ];
 const school=path(F-1,(_,i)=>{
  const k=i%(4+(q>0)+(q>1)),[a,r,y,w]=streams[k],lag=(rand()+rand()-1)*.54;
  return {a:a+lag+variant*.29,r:r+1.06*(rand()+rand()-1),y:y+.94*(rand()+rand()-1),w,
    lag,sz:.163+.179*rand(),ph:rand()*tau,escape:rand()};
 });
 const jellies=path(J-1,(_,i)=>({
   a:-.68+2.4*i+.19*rand(),r:6.83+rand()*3.34,
   y:-.35+rand()*2.51,sz:.137+rand()*.213,ph:tau*rand()
 }));
 // Intersect the eye-to-animal line with the board to keep nearby wildlife
 // clear of the action. The transition is continuous even during an orbit.
 let eye=camDefault;
 function place(batch,count,x,y,z,heading,bank,tilt,sz) {
  if(y>-.65&&eye.y>y){
   const f=eye.y/(eye.y-y);
   const dx=abs(eye.x+f*(x-eye.x))-4.12,dz=abs(eye.z+f*(z-eye.z))-4.85;
   sz*=smooth(max(dx,dz)*1.34);
  }
  const d2=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2;
  sz*=smooth((d2-3)/10);
  if(sz<.006)return count;
  sample.position.set(x,y,z);sample.rotation.set(bank,heading,tilt);
  sample.scale.setScalar(sz);sample.updateMatrix();
  batch.setMatrixAt(count,sample.matrix);return count+1;
 }
 // In the low tracking shot a ribbon of fish crosses the arch. The
 // outer shoal feels the tension first and turns before the rubble falls.
 // Keep the path analytic so reversing the scrubber restores the shoal.
 const pos=new T.Vector3(),ahead=new T.Vector3();
 function part(out,u,i,s){
  const {lag,escape:e,ph}=s,side=i%2?1:-1,layer=(i%7)*.167;
  const age=u-.055*lag-.036*(1-layer);
  const split=smooth((age-.214)/.15),burst=smooth((age-.531)/.157);
  const front=smooth((age-.355)/.067),wash=smooth((age-.651)/.104);
  const twist=sin(ph),ripple=.126*sin(14*u+ph);
  const dx=.54+4.3*u+1.47*lag+split*(.45+e*2.31)+burst*(3.94+e*3.18);
  const dy=.308*cos(ph+u*9.7)+split*(.41+1.12*twist)+burst*(.74+1.92*twist);
  out.set(side*(dx+ripple)-.73,4.49+layer*1.46+.67*lag+dy+.33*front+.43*wash,
    -8.32+1.93*lag-2.23*layer+.41*cos(ph+u*12)+split*(.26+e)+.41*front+burst*(1.21+e)+1.9*wash);
 }
 let previous=-1;
 return (t,phase,burst=0,decor=1,cam,event)=>{
  clock.value=t;eye=cam?.position||camDefault;
  const kind=event?.kind,passing=kind==='passing',u=event?.u??0,amount=clamp(decor);
  const fear=(passing||kind==='silence')?clamp(event.power??1):0;
  const heave=(kind==='grasp'||kind==='ascension'||kind==='tolling')&&!event.still;
  const split=heave?smooth((u-.217)/.156):0,scatter=heave?smooth((u-.539)/.17):0;
  const rush=(.58*split*smooth((.51-u)/.127)+scatter*smooth((.944-u)/.219));
  const drag=heave?(.39*smooth((u-.36)/.064)*smooth((.568-u)/.124)+smooth((u-.655)/.084)*smooth((.991-u)/.222)):0;
  alarm.value=max(fear,rush);
  // Extra strokes integrate to whole cycles, leaving the tail phase
  // continuous when the tide recedes and control returns to the match.
  tailRun.value=tau*(2*split+4*scatter);
  if(passing&&(previous<0||u<previous-.01))route.rotation.y=Math.atan2(eye.x,eye.z);
  previous=passing?u:-1;
  visibility.value=smooth(u/.086)*smooth((1-u)/.11)*smooth(amount*4);
  dragon.visible=passing&&visibility.value>.001;
  if(dragon.visible){
   const x=(u-.5)*44-.26;
   // Crest the processional steps, inside the front line of the city.
   // The guided perspective is low enough to see it rising over the arch.
   const elevation=event.guided?3.72:1.86;
   dragon.position.set(x,elevation+.24*sin(t*.42)+.82*(2*u-1)**2,-4.93-5.75*(2*u-1)**4);
   dragon.rotation.set(.082*sin(t*.43),Math.atan2(24*(u-.5),44),-.031+.038*cos(t*.32));
  }
  let count=0;
  for(let i=0;i<F*amount;i++){
   const {a,r,y,w,lag,sz,ph,escape}=school[i];
   if(heave&&event.guided&&i%9<4){
    part(pos,u,i,school[i]);part(ahead,u+.002,i,school[i]);
    ahead.sub(pos);
    const yaw=Math.atan2(-ahead.z,ahead.x),incline=Math.atan2(ahead.y,Math.hypot(ahead.x,ahead.z));
    count=place(fish,count,pos.x,pos.y,pos.z,yaw,.139*sin(ph+t*1.8)+.46*rush*cos(ph),incline,
      sz*(1.18+.17*escape)*smooth(F*amount-i));
    continue;
   }
   const turn=t*w+.056*sin(t*.62+lag*3+r*.38),surge=clamp(fear*(1.09+escape*.54)-.048*escape);
   const angle=a+turn+.013*sin(t*.95+ph)+surge*(escape-.49)*1.49;
   const radius=r+.38*cos(3*turn+2*lag)+.68*burst*sin(ph)+surge*(5.74+5.1*escape)+rush*(1.03+1.89*escape);
   const h=y+.44*sin(2.51*turn+lag*5.39+r)+.11*sin(t*1.27+ph)+surge*(3.55*sin(ph)-.75)+rush*(.67+1.88*sin(ph));
   const head=-angle-Math.sign(w)*(PI*.5-.61*rush)+.1*sin(3.8*t+ph)+surge*(escape-.5)*1.78;
   count=place(fish,count,radius*cos(angle),h,radius*sin(angle)+drag*(.57+.48*escape),head,
    .17*sin(t*2.11+ph)+.36*(surge+rush)*cos(ph),.093*cos(t*1.27+ph)+.33*(surge+rush)*sin(ph),
    sz*(1-.89*surge)*smooth(F*amount-i));
  }
  fish.count=count;fish.instanceMatrix.needsUpdate=true;
  count=0;
  for(let i=0;i<J*amount;i++){
   const {a,r,y,sz,ph}=jellies[i],angle=a+.029*t+.036*sin(t*.49+ph);
   count=place(medusa,count,r*cos(angle),y+.58*sin(.31*t+ph)+.087*cos(t*1.7+ph)+.29*drag,r*sin(angle)+.91*drag,
    angle,.17*cos(t*.43+ph)+.39*drag,.118*sin(.57*t+ph),sz*smooth(J*amount-i));
  }
  medusa.count=count;medusa.instanceMatrix.needsUpdate=true;
 };
}


return {createFauna};})();

const {buildCity}=(()=>{
// All districts share one tiling relief. Red stores absorption, green
// stores pools of fine grey salt, and BA are central differences of height.
// UVs come from a projection onto the nearest local plane of the stone.
function carbonate(T,quality){
 const n=quality?256:128,mask=n-1,area=n*n;
 let s=816218;
 const rand=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
 const value=new Float32Array(area),ridge=new Float32Array(area);
 const smooth=a=>a*a*(3-2*a);
 for(let step=n>>2;step>=1;step>>=1){
  const count=n/step,d=count-1,weight=Math.pow(step/n,.39);
  const field=Float32Array.from({length:count*count},()=>rand()-.5);
  for(let y=0,i=0;y<n;y++){
   const row=(y/step)|0,a=row*count,b=((row+1)&d)*count,fy=smooth(y/step-row);
   for(let x=0;x<n;x++,i++){
    const j=(x/step)|0,k=(j+1)&d,fx=smooth(x/step-j);
    const l=field[a+j]+(field[a+k]-field[a+j])*fx;
    const h=field[b+j]+(field[b+k]-field[b+j])*fx;
    const f=l+(h-l)*fy;
    value[i]+=f*weight;ridge[i]+=(.27-Math.abs(f))*(step<8?.29:.15);
   }
  }
 }
 // Shell pits occur in colonies. A pale rim remains when the shell is gone.
 for(let j=0;j<area*.021;j++){
  const x=rand()*n,y=rand()*n,si=(y|0)*n+(x|0);
  if(value[si]<-.07&&rand()<.8)continue;
  const r=.58+2.62*rand()**3,h=.24+.71*rand();
  for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++){
   const dx=(x|0)+u-x,dy=(y|0)+v-y;
   const t=(dx*dx+.71*dy*dy)/(r*r);
   if(t>1.3)continue;
   const i=(((y|0)+v)&mask)*n+(((x|0)+u)&mask);
   const pit=t>.56?.16*(1.3-t):-.58*(1-t/.56);
   ridge[i]+=pit*h;
  }
 }
 const pixels=new Uint8Array(4*area),height=new Float32Array(area);
 const sat=a=>Math.max(0,Math.min(1,a));
 for(let i=0;i<area;i++){
  const salt=smooth(sat(.46+value[i]*1.55+ridge[i])),cavity=sat(-ridge[i]*3.2-.12);
  pixels[i*4]=255*sat(.5+.66*value[i]+.76*ridge[i]-.4*cavity);
  pixels[i*4+1]=255*salt;
  height[i]=.34*value[i]+.48*ridge[i]+.07*salt-.15*cavity;
 }
 for(let i=0;i<area;i++){
  const q=i*4,x=i&mask,y=i-x;
  pixels[q+2]=255*sat(.5+1.41*(height[y+((x-1)&mask)]-height[y+((x+1)&mask)]));
  pixels[q+3]=255*sat(.5+1.41*(height[(i-n)&(area-1)]-height[(i+n)&(area-1)]));
 }
 const tex=new T.DataTexture(pixels,n,n);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 tex.name='Hadal limestone';return tex;
}

// The drowned processional city. Local x runs along a façade and +z faces out.
// Wedge-shaped voussoirs, perforated arcades and folded vestments are real solids.
function buildCity({T,root,stationary=root,variant=0,quality=1,seed=127}){
 const {cos,sin,PI,sqrt,abs,min,max,atan2,hypot}=Math,TAU=PI*2;
 let state=seed+31407+variant*837;
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 const between=(a,b)=>a+rand()*(b-a);
 const stone=0x3b4544, ash=0x61635c, silt=0x47504b, dark=0x1c2627, bronze=0x8d7751;
 const ink=0x070c0d, slate=0x28332f, salt=0x66695e, lead=0x282f2c, veil=0x686b61;
 const cache=new Map(),rgb=hex=>{if(!cache.has(hex))cache.set(hex,new T.Color(hex));return cache.get(hex)};
 const wallMat=new T.MeshStandardMaterial({vertexColors:true,flatShading:false,side:T.DoubleSide,roughness:.96,metalness:.012});
 const flameMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 const sectors=[],segmentCount=12;
 function part(a=null,h=0){
  const data={xyz:[],rgb:[],ix:[]};
  const section={a,h,stone:data,fire:{xyz:[],rgb:[],ix:[]},meshes:[]};
  sectors.push(section);return section;
 }
 // The worn courses under each pair of piers are the fracture planes.
 // Keep the crown and its votive flames together on one rigid hinge.
 let cut=null;
 const failures=[];
 function split(x,y,z,side,shrine=false){
  const foundation=section;
  const arch=part(foundation.a,foundation.h);
  const pivot=new T.Vector3(x,y,z);
  const advance=new T.Vector3(-x,0,-z-(shrine?1.65:1.05)).normalize();
  const axis=new T.Vector3(advance.z,0,-advance.x);
  const start=shrine?(side>0?.688:.697):(side>0?.701:.713);
  cut={foundation,arch,pivot,advance,axis,start,shrine,side};
  failures.push(cut);use(arch);
 }
 function complete(){if(cut){use(cut.foundation);cut=null}}
 const sunken=part();
 const high=Array.from({length:segmentCount},(_,i)=>part(TAU*i/segmentCount,8.4));
 function sector(x,z){return high[(Math.round(atan2(x,z)/TAU*segmentCount)+segmentCount)%segmentCount]}
 let section=sunken,mat=sunken.stone;
 function use(s){section=s;mat=s.stone}
 function frame(x,y,z,a=0,k=1){
  const c=cos(a)*k,s=sin(a)*k;
  return (u,v,w)=>[x+c*u+s*w,y+k*v,z+c*w-s*u]
 }
 function sub(F,x,y,z,a=0,k=1){
  const c=cos(a)*k,s=sin(a)*k;
  return (u,v,w)=>F(x+c*u+s*w,y+k*v,z+c*w-s*u);
 }
 function face(col,f,a,b,c,d){
  const prior=mat;
  if(cut&&Math.max(a[1],b[1],c[1],d?d[1]:-100)<=cut.pivot.y+.008){
   mat=prior===section.fire?cut.foundation.fire:cut.foundation.stone;
  }
  const C=rgb(col),k=mat.xyz.length/3,r=C.r*f,g=C.g*f,l=C.b*f;
  const V=p=>{
   mat.xyz.push(...p);
   // Below the street level the stone retains very little bounce light.
   const t=min(1,max(.052,1+p[1]*.089));
   mat.rgb.push(r*t,g*t,l*t);
  };
  V(a);V(b);V(c);mat.ix.push(k,k+1,k+2);
  if(d){V(d);mat.ix.push(k,k+2,k+3)}
  mat=prior;
 }
 // A separate stream for stone damage keeps the skyline coherent when
 // the amount of close-up ornament changes between graphics settings.
 let damageState=seed+76281;
 const fault=()=>((damageState=Math.imul(damageState,22695477)+1>>>0)/4294967296);
 // A spalled, hand-dressed block. The eight arrises are cut individually.
 // The battered cap is clipped at the acute corner and recessed at the back.
 function ashlar(F,x,y,z,w,h,d,col,scale=1,drift=0,tint=1){
  const p=[],q=[],a=w*.5,b=d*.5;
  const setback=min(.11,a*.48,b*.51,h*.49);
  const wear=min(.046,.09*h),lip=min(.012,.064*h);
  for(let i=0;i<4;i++){
   const X=i===1||i===2?1:-1,Z=i<2?-1:1;
   const u=setback*(.13+.92*fault()),v=setback*(.17+.95*fault());
   const r=wear*(fault()-.49);
   const point=(dx,dz,top)=>{
    const k=top?scale:1,y1=top?h-lip+r:lip;
    return F(x+(a-dx)*X*k+(top?drift:0),y+y1,z+(b-dz)*Z*k);
   };
   for(let j=0;j<2;j++){
    const first=i%2===j;
    p.push(point(first?0:u,first?v:0,false));
    q.push(point(first?0:v,first?u:0,true));
   }
  }
  const top=F(x+drift,y+h+wear*.46,z);
  for(let j=0;j<8;j++){
   const i=(j+1)%8;
   face(col,tint*(j%2?.88+.13*fault():.64+.43*fault()),p[j],p[i],q[i],q[j]);
   face(col,tint*(1.04+.19*fault()),q[i],q[j],top);
  }
 }
 // Shards of broken stone and encrusted fragments rest in protected pockets.
 function spall(F,x,y,z,r,amount=5){
  for(let i=0;i<amount;i++){
   const a=TAU*fault(),k=r*fault(),u=x+k*cos(a),v=z+k*.43*sin(a);
   const s=r*(.071+.37*(1.-i/amount))*(.47+fault());
   const h=s*(.15+.64*fault()),K=sub(F,u,y-.018,v,a,s);
   const p=K(-.91,0,-.38),q=K(.41,-.1,-.62),t=K(.85,.18,.38),m=K(-.55,.18,.663),n=K(.021,h/s+.09,0);
   const dye=i%3===1?ash:stone;
   face(dye,.69,p,q,n);face(dye,.79,q,t,n);face(dye,.93,t,m,n);face(dye,.71,m,p,n);
  }
 }
 // Bent corner standards left standing when crockets or pinnacles snap off.
 function pinnacle(F,x,y,z,w,h,broken=false){
  const drift=(fault()-.5)*w*.33,N=sub(F,x,y,z,fault()*.47);
  const rise=h*(broken?.43+.34*fault():1);
  const m=quality?7:5;
  let prev;
  const levels=quality?[[0,.49],[.109,.52],[.167,.385],[.218,.474],[.703,broken?.334:.163],[1,broken?.299:.019]]:[[0,.5],[.21,.398],[1,broken?.24:.02]];
  for(const [f,r] of levels){
   const next=[];
   for(let i=0;i<m;i++){
    const a=i*TAU/m,k=1+.15*(fault()-.5),rad=w*r*k;
    const damage=broken&&f===1?(fault()-.43)*.4:0;
    next.push(N(f*drift+rad*cos(a),rise*(f+damage),rad*sin(a)));
   }
   if(prev)for(let j=0;j<m;j++){
    const a=(j+1)%m;
    face(f===.218?ash:stone,.76+.24*fault(),prev[j],prev[a],next[a],next[j]);
   }
   prev=next;
  }
  if(broken){
   const cap=N(drift,rise*.92,0);
   for(let j=0;j<m;j++)face(silt,.88,prev[j],prev[(j+1)%m],cap);
  }
 }
 function spire(F,height,major){
  // Ribbed octagonal flèche, with a sagging collar of slate and patches
  // of exposed structural stone. Crown ribs kick out at the springing.
  const count=major?12:8,tip=(fault()-.5)*.38;
  const levels=major?[[0,1.08],[.053,.863],[.109,.808],[.156,.721],[.489,.47],[.722,.248],[1,.018]]:[[0,.989],[.143,.758],[.529,.417],[1,.009]];
  const edge=Array.from({length:count},()=>.92+fault()*.128);
  const rail=(i,h,r,ox=0,oy=0)=>{
   const a=(i+.5)*TAU/count+ox;
   return F((r*edge[i])*cos(a)+h*tip,2.041+h*height+oy,r*edge[i]*sin(a));
  };
  let base;
  for(const [h,r] of levels){
   const band=[];
   for(let i=0;i<count;i++)band.push(rail(i,h,r));
   if(base)for(let i=0;i<count;i++){
    const j=(i+1)%count;
    if(fault()>.031||h<.135){
     face((i+1)%4?lead:slate,.78+.19*fault(),base[i],base[j],band[j],band[i]);
    }
   }
   base=band;
  }
  if(major){
   for(let i=0;i<count;i+=2){
    let last;
    for(const [h,r] of levels){
     const crown=rail(i,h,r+.032),left=rail(i,h,r,-.053),right=rail(i,h,r,.053);
     if(last){
      face(stone,.79,last[0],last[1],crown,left);
      face(silt,.91,last[1],last[2],right,crown);
     }
     last=[left,crown,right];
    }
    // Carved, crocket-like projections follow the outward ribs.
    if(quality>1)for(let k=1;k<=7;k++){
     const h=.226+.074*k,r=.838*(1-h)+.031;
     if(fault()<.28)continue;
     face(ash,.75,rail(i,h-.021,r+.011),rail(i,h,r,-.051),rail(i,h+.017,r+.066),rail(i,h,r,.043));
    }
   }
   for(let j=0;j<4;j++){
    const G=sub(F,0,0,0,PI*j*.5);
    const crown=.49+.35*fault();
    block(G,0,2.076,.799,.549,.593,.254,stone,.95);
    lancet(G,0,2.128,.938,.304,.436);
    arch(G,0,2.358,.918,.195,.242,.069,.112,silt,4);
    for(const d of [-1,1]){
     const p=G(d*.33,2.592,.973),b=G(0,2.592+crown,.717),a=G(0,2.579,.962);
     face(slate,.94,p,b,a);
     face(silt,.67,p,b,G(d*.371,2.592,.939));
     if(quality)neck(G,d*.217,2.119,.946,.053,.036,.461,ash,5,.86);
    }
   }
  }
 }

 // Frustum, allowing a small displaced crown on stones thrown out of plumb.
 function block(F,x,y,z,w,h,d,col=stone,taper=1,lean=0,fade=1){
  
  if(cut&&h>.6){
   const low=F(x,y,z)[1],high=F(x,y+h,z)[1];
   const f=(cut.pivot.y-low)/(high-low);
   if(f>.014&&f<.986){
    const mid=1+(taper-1)*f;
    block(F,x,y,z,w,f*h,d,col,mid,f*lean,fade);
    block(F,x+lean*f,y+f*h,z,w*mid,h*(1-f),d*mid,col,taper/mid,(1-f)*lean,fade);
    return;
   }
  }
  if(section!==sunken&&w>.27&&d>.182&&h>.114&&taper>.38&&y+h>-3){
   ashlar(F,x,y,z,w,h,d,col,taper,lean,fade);return;
  }
  const a=w*.5,b=d*.5,a1=a*taper,b1=b*taper;
  const p0=F(x-a,y,z-b),p1=F(x+a,y,z-b),p2=F(x+a,y,z+b),p3=F(x-a,y,z+b);
  const r0=F(x-a1+lean,y+h,z-b1),r1=F(x+a1+lean,y+h,z-b1),r2=F(x+a1+lean,y+h,z+b1),r3=F(x-a1+lean,y+h,z+b1);
  face(col,fade,p3,p2,r2,r3);face(col,fade,p1,p0,r0,r1);
  face(col,fade*.96,p0,p3,r3,r0);face(col,fade*.96,p2,p1,r1,r2);
  face(col,fade*1.2,r3,r2,r1,r0);
  if(d>.2&&y<3)face(col,fade*.61,p0,p1,p2,p3);
 }
 // String courses, shaft flutes, and the flared carved feet of piers.
 function neck(F,x,y,z,r0,r1,h,col,n=7,fac=1){
  let a=F(x+r0,y,z),b=F(x+r1,y+h,z);
  for(let i=1;i<=n;i++){
   const si=sin(TAU*i/n),co=cos(TAU*i/n);
   const c=F(x+r0*co,y,z+r0*si),d=F(x+r1*co,y+h,z+r1*si);
   face(col,fac*(i%2?.93:1.06),c,a,b,d);a=c;b=d;
  }
 }
 function light(F,x,y,z,k){
  mat=section.fire;
  const top=F(x,y+.03*k,z),base=F(x,y-.035*k,z),a=F(x-.017*k,y,z-.012*k),
   b=F(x+.017*k,y,z-.012*k),c=F(x,y,z+.021*k);
  const f=between(.76,1.6);
  face(0xffbd7c,f,top,a,base,b);face(0xffe5b6,f,top,c,base,a);face(0xffd290,f,top,b,base,c);
  mat=section.stone;
 }
 function offerings(F,x,y,z,w,n,k=1){
  for(let j=0;j<n;j++){
   const xx=x+between(-w,w),zz=z+between(-.06,.06),l=between(.045,.19)*k;
   block(F,xx,y,zz,.043*k,l,.044*k,0xc1ae82,.8);
   if(rand()>.19)light(F,xx,y+l+.018*k,zz,k*.92);
  }
 }
 function pendant(F,x,y,z,h,k=1){
  block(F,x,y-h,z,.011*k,h,.011*k,bronze);
  neck(F,x,y-h-.1*k,z,.101*k,.017*k,.1*k,bronze,6);
  neck(F,x,y-h-.25*k,z,.012*k,.101*k,.15*k,0x7c6240,6);
  if(rand()>.52)light(F,x,y-h-.136*k,z+.098*k,.85*k);
 }
 // Circular arcs meeting at a cusp, with a continuous stone intrados.
 function arch(F,x,y,z,r,h,t,d,col,n=6,broken=0){
  for(const side of [-1,1]){
   const vertex=(u,v,l)=>{
    const a=u*PI/3;
    return F(x+side*((2*r+v)*cos(a)-r),y+(2*h/sqrt(3)+v)*sin(a),z+l)
   };
   for(let i=0;i<n;i++){
    if(broken&&i>=n*(broken===side?.37:.64))continue;
    const gap=(.012+.023*fault())/n;
    const u=i/n+gap,v=(i+1)/n-gap,f=between(.584,1.139),a=d*(.44+.12*fault());
    const p=vertex(u,0,a),q=vertex(v,0,a),s=vertex(v,t,a),t0=vertex(u,t,a),
      b=vertex(u,0,-a),c=vertex(v,0,-a),e=vertex(v,t,-a),g=vertex(u,t,-a);
    face(col,f,p,q,s,t0);face(col,f,c,b,g,e);
    face(col,f*.42,b,c,q,p);face(col,f*1.1,t0,s,e,g);
    // Dark returns on the exposed end of each voussoir.
    if(t>.083&&d>.13){
     face(col,f*.424,q,c,e,s);face(col,f*.427,b,p,t0,g);
     if(section!==sunken&&quality&&t>.109&&h>.42){
      const off=min(t*.15,d*.071);
      const a0=vertex(u,.017,a+.004),a1=vertex(v,.017,a+.004);
      const b0=vertex(u,.035,a+off),b1=vertex(v,.035,a+off);
      face(silt,.84,a0,a1,b1,b0);
      face(ash,.78,b0,b1,vertex(v,.059,a),vertex(u,.059,a));
     }
    }
    if(broken&&i<n*(broken===side?.37:.64)&&i+1>=n*(broken===side?.37:.64)){
     const M=vertex(v+.064,.57*t,.17*d);
     face(silt,.7,s,q,M);face(ash,.72,q,c,M);face(col,.61,c,e,M);face(lead,.63,e,s,M);
    }
   }
  }
 }
 function lancet(F,x,y,z,w,h,glazed=false){
  const arm=w*.5,rise=min(w*.96,h*.4),sill=y+h-rise;
  const l=F(x-arm,y,z),r=F(x+arm,y,z),a=F(x+arm,sill,z),b=F(x-arm,sill,z),o=F(x,sill+rise,z);
  const m=F(x+arm*.74,sill+rise*.61,z),n=F(x-arm*.74,sill+rise*.61,z);
  face(ink,1,l,r,a,b);face(ink,1,b,a,m,n);face(ink,1,n,m,o);
  if(glazed){
   const k=w*.09;
   face(ash,.58,F(x-k,y,z+.006),F(x+k,y,z+.006),F(x+k,sill+.24*rise,z+.006),F(x-k,sill+.24*rise,z+.006));
   if(rand()>.77)light(F,x+arm*.46,y+.14*h,z+.018,1.24);
  }
 }
 // A mourner at the avenue threshold. Continuous drapery, recessed hood and
 // inclined mantle. Irregular pleats continue around the back for reverse views.
 function mourner(F){
  const n=quality?26:15;
  const hem=[[0,.32,.226,0,0],[.08,.284,.21,.008,.028],[.33,.224,.171,.017,.05],[.67,.17,.166,-.011,.023],[.81,.196,.151,-.019,0],[1.04,.261,.14,-.027,-.016],[1.16,.189,.12,-.025,.012],[1.22,.095,.1,-.02,.05]];
  let row;
  for(const [y,w,d,x,z] of hem){
   const next=[];
   for(let i=0;i<=n;i++){
    const a=i*TAU/n,fold=1+.13*cos(a*7+y*.54)+.053*sin(a*10-y*2);
    next.push(F(x+w*sin(a)*fold,y+.025*cos(4*a+y),z+d*cos(a)*fold))
    if(i&&row)face(veil,fold**2*.86,row[i-1],row[i],next[i],next[i-1]);
   }row=next;
  }
  for(const side of [-1,1]){
   const shoulder=F(side*.194,1.02,.016),elbow=F(.198*side,.742,.127),wrist=F(.033*side,.848,.241);
   face(salt,.78,shoulder,elbow,wrist);
   row=null;
   for(const [y,x,z,r] of [[1.065,.17,0,.075],[.82,.21,.06,.095],[.672,.21,.126,.083],[.733,.15,.17,.098],[.816,.058,.222,.049],[.861,.003,.241,.034]]){
    const next=[];
    for(let i=0;i<=9;i++){
     const a=i*TAU/9,k=r*(.81+.19*cos(a*4));
     next.push(F(side*x+k*cos(a),y+k*sin(a)*(.9-y)*1.34,z+k*sin(a)))
     if(i&&row)face(y>.85&&x<.1?0x989582:ash,.9+.15*sin(a*3),row[i-1],row[i],next[i],next[i-1]);
    }
    row=next;
   }
  }
  // Deep, hollow hood. A moving camera can see the inner lining.
  row=null;
  for(const [y,w,d,z,slit] of [[1.04,.246,.164,.022,.91],[1.18,.157,.168,.059,.75],[1.305,.143,.153,.073,.66],[1.406,.122,.134,.094,.59],[1.473,.096,.102,.088,.37],[1.508,.024,.044,.052,0]]){
   const next=[];
   for(let i=0;i<=14;i++){
    const a=slit+(TAU-2*slit)*i/14,k=i===0||i===14?1.21:1;
    next.push(F(w*sin(a)-.018,y,z+k*d*cos(a)));
    if(i&&row)face(veil,1+.13*sin(4*a),row[i-1],row[i],next[i],next[i-1]);
   }
   if(row)face(ink,.67,row[0],next[0],next[14],row[14]);
   row=next;
  }
 }
 // Threads of anemone growth fixed to the undersides of the carved arches.
 function fringe(F,x,y,z,w,length,count){
  for(let j=0;j<count;j++){
   const xx=x+sin(j*2.41)*w,k=.4+.5*cos(j*5.2)**2;
   const col=j%3?0x4c6055:0x798073,l=(.6+.35*sin(j*1.27))*length;
   let a=F(xx,y,z),b=F(xx+.034*k,y,z);
   for(let i=1;i<=5;i++){
    const f=i/5,v=xx+.04*sin(f*6+j)*f,ww=.043*k*(1-f*f)+.003;
    const c=F(v,y-f*l,z+.029*sin(j*3.16+f*3)),d=F(v+ww,y-f*l,z+.034*cos(j+f*1.28));
    face(col,1.-.75*f,a,b,d,c);a=c;b=d;
   }
  }
 }
 function shrine(x,z,side,scale){
  const a=atan2(x,z),F=frame(x,-.95,z,z<0?-side*.68:PI+side*.68,scale);
  use(part(a,4.22));
  if(z<0)split(x,-3.14,z,side,true);
  block(F,0,-12,-.22,2.13,11.74,1.54,slate,.83);
  block(F,0,-.38,-.18,1.73,.33,1.47,stone,.95);
  block(F,0,-.078,-.21,1.76,.14,1.58,ash,1.05);
  block(F,0,.062,-.28,1.31,2.7,.35,slate);
  block(F,0,.07,-.107,1.04,1.58,.17,dark);
  lancet(F,0,.09,-.014,.98,2.37);
  block(F,0,.07,.214,.96,.23,.745,ash,.81);
  block(F,0,.306,.228,.886,.057,.804,veil);
  mourner(sub(F,0,.368,.22,.08*side,1.174));
  for(const d of [-1,1]){
   const p=d*.657;
   // Scrollwork catches the light beside the trailing edge of each veil.
   if(quality){
    for(let i=0;i<9;i++){
     let v=p+d*.168,b=.288+.164*i;
     ring(F,v,b,.434,.067,.021,.051,ash,6);
     if(i%2===0)block(F,v+d*.05,b,.476,.048,.125,.052,salt,.121,d*.028);
    }
   }
   block(F,p,.06,.063,.266,1.64,.68,stone);
   for(let i=0;i<(quality?3:1);i++){
    const g=p+(i-1)*.08;
    neck(F,g,.21,.398,.087,.06,1.553,ash,6);
    neck(F,g,.058,.395,.12,.08,.192,salt,6);
    neck(F,g,1.704,.397,.07,.105,.119,ash,6);
   }
   block(F,p,1.82,.068,.464,.095,.93,silt,.956);
   block(F,p,1.91,.068,.373,.16,.8,ash,.825);
   for(let j=0;j<4;j++){
    const xx=p+d*(.145+.136*j),h=between(1.16,2.78)+.6*(j%2);
    block(F,xx,-2,-.34,.238,2+h,.77,j%2?silt:stone,.85);
    block(F,xx,h,-.34,.231,.079,.8,ash,1.1);
    pinnacle(F,xx,h+.079,-.34,.231,between(.31,1.01),fault()<.28);
    if(quality&&j%2===1)spall(F,xx,h+.039,-.014,.174,5);
   }
   for(let j=0;j<6;j++){
    const xx=p+d*(.057*j),h=between(1.91,3.02);
    block(F,xx,1.842,.173,.102,h-1.842,.196,silt);
    pinnacle(F,xx,h,.173,.109,.358+.33*fault(),fault()<.47);
   }
  }
  arch(F,0,1.86,.043,.52,.64,.218,.72,stone,8);
  arch(F,0,1.86,.428,.541,.68,.067,.117,ash,9);
  arch(F,0,1.86,.48,.601,.757,.047,.108,veil,10);
  arch(F,0,1.86,.461,.74,.9,.059,.17,ash,8);
  for(const d of [-1,1]){
   arch(F,d*.269,1.83,.372,.266,.38,.035,.1,salt,5);
   pendant(F,d*.437,2.166,.431,between(.26,.69),.41);
   if(quality){
    fringe(F,d*.682,1.89,.547,.196,.697,23);
    fringe(F,d*.493,.053,.58,.377,.347,16);
    fringe(F,d*.114,2.58,.462,.099,.41,7);
   }
   if(quality)for(let i=0;i<7;i++){
    const x=d*(.08+i*.094),h=2.81-abs(x)*1.2;
    block(F,x,h,.402,.076,between(.115,.263),.098,stone,.42);
   }
  }
  pinnacle(F,0,2.73,.19,.17,.893,false);
  if(quality){
   // Paired cusps, receding into broken trefoil niches around the mourner.
   for(let side of [-1,1]){
    const u=.516*side;
    arch(F,.177*side,2.031,.42,.151,.31,.039,.073,ash,4);
    ring(F,.311*side,2.114,.455,.066,.018,.053,salt,8);
    spall(F,u,.089,.542,.37,13);
    spall(F,.78*side,-.23,.923,.309,7);
    for(let i=1;i<=5;i++){
     const a=i*.073,h=2.44+.2*fault()+.273*cos(i*.44);
     const v=side*(.68+a);
     neck(F,v,1.91,.047,.052,.025,h-1.91,stone,6);
     neck(F,v,h-.13,.049,.024,.066,.052,ash,6);
    }
   }
  }
  if(quality)oculus(F,0,2.371,.44,.126,false);
  for(let j=0;j<5;j++)block(F,0,-1.18+j*.227,.796-j*.086,1.914-.044*j,.23,.686,j%2?stone:silt);
  offerings(F,0,.093,.524,.88,quality?22:9,.88);
  for(const d of [-1,1])offerings(F,d*.516,-.26,.851,.25,quality?7:3,1);
  complete();
 }
 // A stone causeway, with an exposed section where the river broke the crown.
 function causeway(F,count,gap,broad,fall,tall=false){
  const w=.178*gap,h=.578*gap,depth=.24*gap,half=count*.5*gap;
  for(let i=0;i<=count;i++){
   const x=i*gap-half,cap=-h*.19;
   block(F,x,-14,0,w*1.39,14-h,depth*1.19,slate,.76);
   block(F,x,-h-.291,0,w*1.36,.241,depth*1.446,stone,1.13);
   block(F,x,-h-.041,0,w*1.59,.094,depth*1.697,ash,.925);
   if(i!==fall&&i!==fall+1)block(F,x,-h+.036,0,w*.68,h+cap,depth*.92,stone,.97);
   if(broad){
    for(const d of [-1,1]){
     block(F,x+d*w*.465,-h-5,depth*.542,w*.29,4.719,depth*.246,silt,.82);
     block(F,x+d*w*.465,-h-.306,depth*.542,w*.32,.064,depth*.336,ash);
    }
    block(F,x,-h-4.22,depth*.671,w*.363,4.221,depth*.456,stone,.73);
    block(F,x,-h-.02,depth*.671,w*.291,.348,depth*.41,ash,.36);
   }
   if(i>=count)continue;
   const c=x+.5*gap,r=.5*(gap-w*.93),broken=i===fall?(i%2?-1:1):0;
   arch(F,c,-h,0,r,h*.844,.133*gap,depth,stone,broad?7:4,broken);
   if(broad)arch(F,c,-h,.506*depth,r+.036*gap,h*.886,.025*gap,depth*.22,ash,7,broken);
   if(broken)continue;
   block(F,c,-.145*gap,0,gap,.111*gap,depth*1.11,silt);
   if(broad){
    for(let j=0;j<13;j++){
     const xx=x+(j+.5)*gap/13;
     block(F,xx,-.128*gap,depth*.544,.064*gap,.088*gap,depth*.074,j%3?silt:stone,.974,0,.82+.28*cos(j));
     if(quality&&j%2)block(F,xx,-.234*gap,depth*.47,.044*gap,.109*gap,depth*.234,ash,1.27);
    }
   }
   block(F,c,-.049*gap,0,gap,.049*gap,depth*1.31,ash);
   const n=broad?13:6;
   for(let j=0;j<n;j++){
    if(rand()<.18)continue;
    const v=x+gap*(j+.5)/n,top=between(.027,.079)*gap;
    const skew=between(-.043,.043);
    if(tall&&quality){
     ashlar(F,v,0,depth*.473,gap/n*.89,top,.139,stone,.923,skew);
     if(fault()>.51)spall(F,v,top,depth*.473,.137,3);
    }else block(F,v,0,depth*.473,gap/n*.87,top,.122,stone,.914,skew);
    if(rand()>.5)light(F,v,top+.058,depth*.46,1.051);
   }
   if(broad){
    for(let j=0;j<5;j++){
     const b=between(-.7,.7);
     if(rand()>.38)pendant(F,c+b*r,-h*(.139+.49*abs(b)),.641*depth,between(.19,1.21),between(.33,.79));
    }
    if(quality){
     fringe(F,c-r*.6,-h*.167,depth*.596,.18*gap,.5,12);
     fringe(F,c+r*.69,-h*.178,depth*.586,.14*gap,.868,11);
    }
    const p=between(.39,1.49);
    block(F,x,0,0,w*.72,p,depth*.66,silt,.8);
    block(F,x,p,0,w*.711,.068,depth*.69,ash);
    if(tall)pinnacle(F,x,p+.068,0,w*.611,.76+.844*fault(),fault()<.61);
    else block(F,x,p+.068,0,w*.6,.302,depth*.52,stone,.14);
   }
  }
 }
 function belfry(F,major,ruin){
  const sides=major?4:3,shell=major?stone:slate;
  const rows=major?4:2;
  block(F,0,-19,0,2.09,19,2.09,shell,.948,between(-.22,.22));
  block(F,0,-.41,0,2.08,.23,2.08,silt,1.11);
  block(F,0,-.157,0,2.29,.179,2.29,ash,.915);
  for(let j=0;j<sides;j++){
   const G=sub(F,0,0,0,j*PI*.5);
   // A narrow capital and shaft behind each recess make the dark lancets
   // remain legible against the silt, even when lit by a grazing key.
   for(let row=1;row<=rows;row++){
    const y=-row*2.23-.296;
    for(const sign of [-1,1]){
     const off=sign*.382;
     lancet(G,off,y,1.072,.56,1.718,major);
     if(major&&row===1){
      for(const sign of [-1,1]){
       block(G,off+sign*.293,-2.599,1.124,.045,1.372,.039,ash);
       arch(G,off+sign*.143,-1.454,1.109,.133,.273,.033,.072,ash,3);
      }
      arch(G,off,-1.259,1.075,.304,.502,.058,.092,ash,3);
      block(G,off,y-.052,1.1,.63,.071,.19,silt);
     }
    }
    if(row<rows)block(G,0,y-.274,1,2.02,.102,.294,silt);
   }
   const height=ruin?between(.37,1.97):between(1.962,2.032);
   block(G,-.869,-8.5,.869,.449,8.5,.449,stone,.793);
   block(G,-.87,0,.87,.331,height+.19,.331,shell,.768);
   if(major){
    // Broken piers expose the darker core of the wall. The lower ashlar
    // courses survive as irregular corbels on either side of each buttress.
    const rows=quality===3?9:6;
    for(let k=0;k<rows;k++){
     const m=(height+.18)/rows,r=.28-k*.008;
     ashlar(G,-.871,k*m,1.012,r,m,.173,k%3?stone:silt,.972,.008*(fault()-.5),.75+.29*fault());
    }
    if(ruin){
     spall(G,-.87,height+.192,.87,.33,6);
     for(let j=0;j<5;j++){
      const offset=.31*j-.63,h=.041+fault()*.42;
      ashlar(G,offset,0,.912,.274,h,.395,j%2?silt:stone,.72,(fault()-.5)*.19);
      if(j%2===1)spall(G,offset,h,.92,.161,4);
     }
    }
   }
   if(major){
    // Small bronze reliquaries on the carved outer cornice.
    for(let i=0;i<5;i++){
     const cx=(i-2)*.407;
     block(G,cx,-.693,1.041,.161,.423,.112,ash,1.162);
     block(G,cx,-.724,1.038,.165,.063,.148,silt,.89);
    }
    for(let i=0;i<4;i++){
     const x=.82-.129*i;
     block(G,x,-3,1.064,.099,2.948,.19,slate);
     block(G,x,-.158,1.111,.109,.147,.206,ash);
    }
    block(G,-.861,-6.769,1.093,.17,6.749,.326,ash,.828);
    block(G,-.856,-5.708,1.313,.27,3.404,.46,slate,.88);
    block(G,-.856,-2.304,1.313,.276,.32,.442,silt,.14,.013);
    block(G,0,0,.867,.166,height,.223,stone);
    for(const d of [-1,1])if(!ruin||rand()>.46){
     arch(G,d*.405,height*.721,.867,.354,height*.27,.103,.224,silt,4);
    }
   }else if(!ruin)arch(G,0,1.047,.863,.708,.881,.144,.206,stone,4);
   if(!ruin||rand()>.28){
    block(G,-.87,height+.18,.87,.32,.086,.32,ash);
    const spireHeight=between(.73,2.282);rand();
    pinnacle(G,-.87,height+.27,.87,.282,spireHeight,ruin||fault()<.11);
   }
  }
  if(!ruin){
   block(F,0,1.97,0,2.145,.119,2.145,silt);
   const y=between(2.1,5.41);
   spire(F,y+.36,major);
  }
 }
 function ruinField(){
  // Far districts on either side of the trench. Long silhouettes at depth
  // are kept lightweight, retaining the gaps between distant streets.
  use(sunken);
  const n=quality?129:72;
  for(let j=0;j<n;j++){
   const a=j*2.3999632,r=between(9,31),x=r*sin(a),z=r*cos(a);
   if(abs(x)<3.5&&abs(z)<12)continue;
   const h=between(2,10),y=-h-15,F=frame(x,y,z,between(0,TAU));
   const w=between(.72,3.72),d=between(.65,3.97);
   block(F,0,0,0,w,15,d,j%3?dark:slate,.858,between(-.32,.44),.78);
   if(j%2)block(F,0,15,0,.902*w,min(h-1,between(.56,2.862)),.9*d,lead,.12,between(-.274,.432));
   if(j%3===0){
    block(F,0,13.734,0,w,.238,d,stone);
    for(let k=0;k<4;k++)lancet(F,(k-1.5)*w*.18,12,d*.443,w*.117,.958);
   }
  }
  for(let i=0;i<(quality?87:41);i++){
   const a=i*2.4,r=between(6.25,28),fo=frame(r*sin(a),-15,r*cos(a),a);
   const w=between(1.324,4.885);
   block(fo,0,-9,0,w,between(7,12),w*.82,dark,.345,between(-2,2));
  }
  for(let i=0;i<(quality?37:19);i++){
   const a=i*2.3999632,r=between(16.47,31.862),x=r*sin(a),z=r*cos(a);
   const y=between(-6.23,3.781)+(abs(x)<4?-3:0);
   use(sector(x,z));
   const k=between(.381,1.288);
   belfry(frame(x,y,z,a+PI+between(-.313,.383),k),false,i%3===2);
  }
 }
 ruinField();
 // Two levels of the broken processional aqueduct are permanently below
 // the board. The upper galleries continue past the sides of the shrine.
 use(sunken);
 causeway(frame(0,-3.65,-11.961,.173),8,3.81,true,variant===2?4:2);
 causeway(frame(-1.2,-8.68,-15.8,-.316),7,4.743,false,3);
 causeway(frame(1,-3.95,11.628,PI+.34),7,3.731,!!quality,1);
 for(const side of [-1,1]){
  use(sunken);
  causeway(frame(side*8.684,-3.682,1,-side*1.69),6,3.417,true,side===1?2:4);
  if(quality)causeway(frame(side*13.682,-9.116,0,-side*.92),6,3.66,false,2);
  const n=variant===1?1:variant===2?2:0;
  shrine(side*(n===1?6.468:5.832),n===2?-4.86:-4.57,side,n===1?.93:1.108);
  if(quality)shrine(side*6.557,5.868,side,.901);
  for(const [x,y,z,k,broken] of [
   [7.173,side>0?-1.65:-.08,-8.146,1.039,n===2||side>0],
   [10.486,side>0?.86:-.61,-4.758,1.171,n===1],
   [9.873,-2.639,3.732,.905,side<0],
   [7.728,.043,8.776,1.183,side>0],
   [3.711,-.84,12.928,.86,false],
   [4.203,side*.51,-13.824,.939,side===1],
   [11.728,2.67,-12.56,1.13,side<0]
  ]){
   use(sector(x*side,z));
   if(x===10.486)split(x*side,-3.91,z,side);
   belfry(frame(x*side,y-(n===1?1.5:n===2?2.1:0),z,atan2(-side*x,-z)+between(-.296,.296),k),!!quality,broken);
   complete();
  }
  // Flying bridges whose piers serrate the silhouette of the distant city.
  for(let i=0;i<3;i++){
   const x=side*(9.32+i*2.75),z=2.26-i*7.052;
   use(sector(x,z));
   causeway(frame(x,1.371+side*.808+(variant===1?-3:variant===2?-2:.2)+.56*i,z,-side*1.262),2,3.55,true,variant===2?1:-2,true);
  }
  use(sector(side*5.136,-15.64));
  causeway(frame(side*5.136,variant===0?1.23+1.11*side:-1.732,-15.64,side*.062),2,4.916,!!quality,side<0?1:0,true);
 }
 // A landmark on the far axis of the nave, seen when orbiting behind it.
 for(let j=0;j<3;j++){
  const x=(j-1)*5.86,z=15.738+(j===1?1.91:0);
  use(sector(x,z));
  causeway(frame(x,j===1?2.764:.363,z,PI+(j-1)*.265),2,3.715,true,-2,true);
 }
 // Waterlogged tracery. Each retaining ring has a dark soffit and the
 // remaining glass is simply open water beyond its stone petals.
 function ring(F,x,y,z,r,t,d,col,n=32,e=.998){
  for(let j=0;j<n;j++){
   const a=TAU*j/n,b=TAU*(j+1)/n;
   if(j/n>e)continue;
   function p(angle,rad,front){return F(x+rad*cos(angle),y+rad*sin(angle),z+front*.5*d)}
   const l=p(a,r,1),m=p(b,r,1),o=p(a,r+t,1),n0=p(b,r+t,1),
    k=p(a,r,-1),h=p(b,r,-1),u=p(a,r+t,-1),v=p(b,r+t,-1);
   face(col,1,l,m,n0,o);face(col,.78,k,h,v,u);
   face(col,.495,l,m,h,k);face(col,.89,o,n0,v,u);
  }
 }
 function oculus(F,x,y,z,r,pierced=true){
  ring(F,x,y,z,.91*r,.069*r,.139*r,salt,30);
  ring(F,x,y,z,.977*r,.073*r,.11*r,stone,30,pierced?.66:1);
  ring(F,x,y,z,.226*r,.034*r,.138*r,bronze,20);
  if(quality)ring(F,x,y,z+.038*r,.855*r,.023*r,.129*r,ash,35);
  for(let i=0;i<10;i++){
   const a=TAU*i/10;
   if(pierced&&i===2)continue;
   const q=a+.314159;
   const p=(angle,ratio)=>F(x+ratio*r*cos(angle),y+ratio*r*sin(angle),z+.061*r);
   face(salt,.8,p(q-.06,.246),p(q+.06,.246),p(q+.023,.919),p(q-.023,.919));
   if(quality)ring(F,x+.629*r*cos(a),y+.629*r*sin(a),z+.048*r,.178*r,.025*r,.042*r,ash,9);
  }
 }
 function ambulatory(){
  use(sector(0,8));
  const F=frame(0,-1.51,8.59,PI,.915);
  for(const d of [-1,1]){
   const x=2.262*d;
   block(F,x,-14,0,.687,16.96,.974,stone,.92);
   block(F,x,-.191,0,.792,.136,1.251,ash);
   for(let j=0;j<5;j++){
    const v=x+d*(j*.176-.219),h=2.18+j*.213;
    block(F,v,-4.239,.515,.168,4.239+h,.318,silt);
    block(F,v,h,.515,.17,.106,.359,salt);
    block(F,v,h+.106,.515,.109,.17+j*.299,.24,stone,.04);
   }
   arch(F,d*.752,-3.794,.055,.679,1.289,.086,.485,ash,6);
   for(let j=0;j<9;j++){
    const a=d*(.186+j*.166),k=.131+cos(a*.817)*1.765;
    block(F,a,-1.962,.163,.085,k,.245,silt);
   }
   for(let j=0;j<5;j++)pendant(F,d*(.193+j*.402),2.968-j*.148,.536,.354+rand()*.572,.523);
  }
  oculus(F,0,.099,.075,1.964);
  arch(F,0,.136,.102,2.027,2.888,.288,.659,stone,13);
  arch(F,0,.162,.427,2.156,3.026,.076,.197,ash,12);
  arch(F,0,.168,.431,2.299,3.237,.095,.195,silt,10);
  block(F,0,-2.181,.161,4.006,.232,.379,silt);
 }
 // Near the lens, spires dissolve into the water before they can hide a square.
 // One angular coordinate per sector keeps windows and their surrounds together.
 // Grazing light catches chipped beds, weathered joints and streaks of oxides.
 const skyline={value:0};
 const crust=carbonate(T,quality);wallMat.uniforms={carbonateRelief:{value:crust}};
 for(const m of [wallMat,flameMat]){
  const relief=m===wallMat;
  m.onBeforeCompile=sh=>{
   sh.uniforms.skyline=skyline;
   const stonePosition=relief?'varying vec3 ashlarP;':'';
   sh.vertexShader='uniform float skyline; attribute vec3 cityBearing; varying float cityDissolve; '+stonePosition+'\n'+sh.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float bearing=dot(cityBearing.xy,normalize(cameraPosition).xz);
     cityDissolve=(1.-skyline)*smoothstep(cityBearing.z-.14,cityBearing.z,bearing);
     ${relief?'ashlarP=position;':''}
   `);
   sh.fragmentShader='varying float cityDissolve; '+stonePosition+'\n'+sh.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     if(cityDissolve>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
   `);
   if(!relief)return;
   sh.uniforms.carbonateRelief=wallMat.uniforms.carbonateRelief;
   sh.fragmentShader='uniform sampler2D carbonateRelief;\n'+sh.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 bedding=normalize(normal*mat3(viewMatrix));
    bool ledge=abs(bedding.y)>.65;
    vec3 tangentBed=ledge?vec3(1.,0.,0.):(abs(bedding.z)>abs(bedding.x)?vec3(1.,0.,0.):vec3(0.,0.,1.));
    vec3 axisBed=ledge?vec3(0.,0.,1.):vec3(0.,1.,0.);
    vec2 lime=vec2(dot(ashlarP,tangentBed),dot(ashlarP,axisBed));
    vec4 strataA=texture2D(carbonateRelief,lime*.49);
    vec4 strataB=texture2D(carbonateRelief,lime*1.94+strataA.ba*.046);
    vec4 drip=texture2D(carbonateRelief,.26*lime*vec2(3.27,.52)+.014*strataB.rg);
    vec2 pores=(strataA.ba-.5)*.39+(strataB.ba-.5)*.28;
    float waterWear=clamp(.44+strataA.r*.53+strataB.r*.31+drip.r*.31,.19,1.32);
    // A staggered bond with losses along the softer part of the bedding.
    vec2 course=lime*vec2(2.43,5.28)+.077*strataA.gr+.037*strataB.gr;
    course.x+=.5*mod(floor(course.y),2.);
    vec2 seam=fract(course)-.5;
    vec2 bed=vec2(.5)-abs(seam);
    float crevice=min(bed.x*1.91,bed.y);
    float joints=(1.-smoothstep(.009,.077,crevice))*(ledge?.32:1.)*(1.-smoothstep(.25,.93,fwidth(course.y)));
    vec2 edgeBed=bed.x*1.91<bed.y?vec2(sign(seam.x),0.):vec2(0.,sign(seam.y));
    pores+=edgeBed*joints*.21;
    vec3 reliefN=mat3(viewMatrix)*(pores.x*tangentBed+pores.y*axisBed);
    normal=normalize(normal+reliefN-normal*dot(reliefN,normal));
    float bloom=clamp(.21*strataB.g+.23*drip.g+.49*strataA.g-.25,0.,1.);
    vec3 oxideDye=mix(vec3(.76,.88,.84),vec3(1.13,1.05,.94),drip.g);
    diffuseColor.rgb*=oxideDye*waterWear*(1.-.43*joints);
    diffuseColor.rgb+=vec3(.021,.021,.017)*bloom*(.17+.83*max(0.,bedding.y))*(1.-joints);
    roughnessFactor=clamp(.95-.12*strataA.r+.061*joints,.79,.985);
   `);
  };
  m.customProgramCacheKey=()=>relief?'sanctuary-hadal-city':'sanctuary-hadal-votive';
 }

 ambulatory();
 // The two half-buried shrines at the threshold. The eastern casing seats
 // the eye in devotions.js. The western shrine carries a broken solar nimbus.
 function reliquary(d){
  const x=d<0?-3.971:variant===2?3.59:3.85,z=-7.565;
  use(sector(x,z));
  const F=frame(x,-.565,z,-d*.241);
  block(F,0,-9,0,2.56,9.175,1.36,slate,.84);
  block(F,0,.175,0,2.331,.107,1.397,silt,1.04);
  block(F,0,.282,0,2.4,.159,1.413,ash,.912);
  block(F,0,.441,0,2.19,.069,1.307,bronze);
  block(F,0,.51,0,2.116,.236,1.178,lead,.934);
  for(let i=-4;i<=4;i++){
   const a=i*.233;
   lancet(F,a,-.57,.613,.156,.664);
   arch(F,a,-.129,.641,.087,.245,.022,.061,ash,4);
   if(i%2===0)pendant(F,a,.32,.817,.574+rand()*.47,.593);
   neck(F,a,.512,.558,.083,.046,.129,silt,6);
   neck(F,a,.641,.558,.046,.006,.086,ash,6);
  }
  offerings(F,0,.515,.626,.953,quality?23:11,.684);
  for(let s of [-1,1]){
   const a=1.092*s,broken=s===d;
   block(F,a,-8.65,.27,.354,9.068,.566,stone,.916);
   const h=broken?(d>0?1.265:1.87):2.145;
   const N=sub(F,a,.406,-.108);
   block(N,0,0,0,.317,h,.631,stone,.805,broken?.047*s:0);
   for(let j=-1;j<=1;j++){
    const w=j*.106;
    neck(N,w,0,.227,.071,.041,h,ash);
    neck(N,w,h-.188,.227,.059,.098,.161,silt);
    neck(N,w,h-.027,.227,.098,.106,.027,bronze);
   }
   block(N,0,h,.039,.392,.093,.617,ash,.95);
   if(!broken){
    neck(N,0,h+.092,.031,.137,.104,.501,slate);
    neck(N,0,h+.593,.031,.132,.013,1.124,ash);
   }else{
    ashlar(N,.048*s,h+.087,0,.219,.26,.49,silt,.472,.054*d);
    spall(N,0,h+.077,0,.294,11);
    pinnacle(N,.048*s,h+.31,0,.119,.506,true);
   }
   if(quality){
    fringe(N,0,h+.059,.324,.18,.511,9);
    const c=broken?7:11;
    for(let k=0;k<c;k++){
     const y=k*h/c;
     ashlar(N,-s*.162,y,-.089,.118,h/c,.451,stone,.88,.012*s,.863);
    }
    for(let u of [-1,1]){
     neck(N,u*.147,0,.243,.043,.026,h*.89,slate,7);
     neck(N,u*.147,h*.89,.243,.026,.057,h*.074,silt,7);
     neck(N,u*.147,h*.964,.243,.059,.058,h*.036,salt,7);
    }
    if(!broken)arch(F,s*.82,2.227,-.116,.246,.43,.04,.096,ash,5);
   }
  }
  for(let k=-4;k<=4;k++){
   const u=k*.224;
   ashlar(F,u,.489,.591,.224,.115,.228,k%2?slate:stone,.934,(fault()-.5)*.029,.78+.19*fault());
   if(quality)spall(F,u,.594,.602,.157,5);
  }
  arch(F,0,2.45,-.202,1.081,1.816,.206,.423,stone,10,d>0?1:0);
  arch(F,0,2.45,.037,1.098,1.825,.049,.085,salt,10,d>0?1:0);
  if(quality){
   arch(F,0,2.45,.039,1.201,1.934,.077,.082,silt,14,d>0?1:0);
   for(let s of [-1,1]){
    const n=d<0?12:s===1?4:7;
    for(let j=0;j<n;j++){
     const a=(j+.52)*PI/36;
     const x=s*(2.475*cos(a)-1.16),y=2.45+2.342*sin(a);
     const k=.061+.066*fault(),r=.139+.116*fault();
     ring(F,x,y,.093,k*.469,.014,.057,ash,7);
     const o=F(x+s*cos(a)*.061,y+.071*sin(a),.017);
     const p=F(x+s*cos(a)*r,y+sin(a)*r,.035);
     for(const dir of [-1,1]){
      const w=F(x+.12*dir*sin(a),y-.12*dir*s*cos(a),-.032);
      face(stone,.81,o,w,p);face(silt,.73,F(x,y,-.116),w,p);
     }
    }
   }
  }
  if(d>0){
   // A concave dark apse behind the hinge, open towards the combat floor.
   for(let i=-7;i<7;i++){
    const p=(j,y)=>F(1.101*sin(j*.216),y,-.573*cos(j*.216));
    face(lead,.67,p(i,.64),p(i+1,.64),p(i+1,2.566),p(i,2.566));
   }
  }else{
   ring(F,0,2.389,.094,.654,.107,.153,silt,30,.844);
   ring(F,0,2.389,.199,.618,.031,.093,bronze,30,.914);
   for(let i=-7;i<=9;i++){
    const a=i*.184,tip=between(.847,1.07);
    const p=(r,b,z)=>F(sin(b)*r,2.389+cos(b)*r,z);
    face(ash,.8,p(.734,a-.072,.122),p(.734,a+.072,.122),p(tip,a,.02));
    face(bronze,.85,p(.725,a,.2),p(.734,a+.072,.122),p(tip,a,.02));
   }
   mourner(sub(F,0,.75,.228,.084,1.345));
   for(let s of [-1,1]){
    mourner(sub(F,s*.686,.675,.37,-s*.437,.69));
    pendant(F,s*.717,3.687,.134,.841+rand()*.58,.739);
    for(let j=-2;j<=2;j++)pendant(F,s*.815+.062*j,1.741,.438,.541+.323*rand(),.312);
   }
   light(F,0,1.97,.588,1.267);
  }
 }
 // Alternating scallop shells and foliated arches, carved into the overhang.
 // Each rib returns into the wall. The coping sits below the playable surface.
 function predella(F,n,w){
  block(F,0,-1.391,0,n*w,.978,.14,slate);
  for(let j=0;j<n;j++){
   const a=(j-(n-1)/2)*w,N=sub(F,a,0,.032,0,w);
   block(N,0,-.543,0,.992,.098,.23,silt,1.009,0,between(.53,.87));
   block(N,0,-.581,.067,1,.038,.139,bronze,.975);
   const R=.431;
   lancet(N,0,-1.974,.041,R*2,1.376);
   arch(N,0,-1.193,.087,R,.53,.052,.132,ash,6);
   if(quality)arch(N,0,-1.193,.117,R-.034,.491,.021,.083,bronze,6);
   const cuts=quality?19:11;
   // Folded fan, with the deep occlusion of each flute baked into the vertex tint.
   for(let i=0;i<cuts;i++){
    const q=(k,r,f)=>{
     const t=(k/cuts-.5)*2.29;
     return N(.354*r*sin(t),-1.413+.574*r*cos(t),.064+.147*(1.-r)+r*f);
    };
    const c=q(i,.093,0),m=q(i+.5,.983,.089),l=q(i,.947,.009),r=q(i+1,.947,.009);
    face(i%3===0?bronze:salt,.76,c,m,l);face(silt,.86,c,r,m);
    face(lead,.61,l,m,r);
   }
   if(j===n-1){
    neck(N,.49,-2.529,.104,.068,.052,1.31,stone,6);
    neck(N,.49,-1.331,.104,.054,.114,.153,silt,7);
    block(N,.49,-1.178,.123,.207,.058,.186,bronze,1.107);
   }
   const h=j%4?1.31:1.982;
   neck(N,-.49,-1.219-h,.104,.068,.052,h,stone,6);
   neck(N,-.49,-1.331,.104,.054,.114,.153,silt,7);
   block(N,-.49,-1.178,.123,.207,.058,.186,bronze,1.107);
   neck(N,0,-1.433,.188,.017,.082,.11,bronze,6);
   neck(N,0,-1.323,.188,.082,.022,.048,ash,6);
   if(quality&&rand()>.29)fringe(N,0,-.539,.148,.446,.312,5);
  }
 }
 reliquary(-1);reliquary(1);
 use(sunken);
 predella(frame(0,-.043,4.479),9,.807);
 predella(frame(0,-.043,-4.479,PI),9,.807);
 if(quality>1)for(const side of [-1,1])predella(frame(3.747*side,-.043,0,side*.5*PI),11,.806);



 // Merge all masonry by sector. The foreground rim is separately culled
 // so a spire can never be between the camera and the playable squares.
 for(const s of sectors){
  for(const bin of [s.stone,s.fire]){
   if(!bin.ix.length)continue;
   const geom=new T.BufferGeometry();
   // An irregular contour follows the erosion of upper stonework. Every
   // coincident point receives the same displacement, even on a sector seam.
   for(let i=0;i<bin.xyz.length;i+=3){
    const x=bin.xyz[i],y=bin.xyz[i+1],z=bin.xyz[i+2];
    const edge=sin(7*x+3.2*y+z)*sin(z*10.2-y*5+x*3.4);
    const tide=sin(.371*z+.12*y)*cos(x*.47-.28*y);
    const strain=max(-.42,min(.33,.036*y))+.09;
    const scar=sin(3.97*x-3.49*y+.71*z)*cos(5.92*z+.31*y);
    const pore=sin(43.731*x+54.123*y+33.61*z)*sin(28.11*y+14.472*z);
    if(bin===s.stone){
     const wear=(.927+.15*scar+.126*edge+.051*pore),moss=.11*tide+.076*edge;
     bin.rgb[i]*=wear*(1.-moss);bin.rgb[i+1]*=wear;bin.rgb[i+2]*=wear*(1.+moss*.52);
    }
    bin.xyz[i]+=strain*tide+.017*edge;
    bin.xyz[i+1]+=.086*tide+.021*edge;
    bin.xyz[i+2]+=strain*.6*cos(.51*x+.37*y)+.009*edge;
   }
   geom.setAttribute('color',new T.Float32BufferAttribute(bin.rgb,3));
   geom.setAttribute('position',new T.Float32BufferAttribute(bin.xyz,3));
   const bearing=new Int8Array(bin.xyz.length);
   const u=s.a===null?0:Math.round(127*sin(s.a)),v=s.a===null?0:Math.round(127*cos(s.a)),
         radius=s.h<5?68:74;
   for(let i=0;i<bearing.length;i+=3){bearing[i]=u;bearing[i+1]=v;bearing[i+2]=radius}
   geom.setAttribute('cityBearing',new T.BufferAttribute(bearing,3,true));
   geom.setIndex(bin.ix);geom.computeVertexNormals();geom.computeBoundingSphere();
   const mesh=new T.Mesh(geom,bin===s.stone?wallMat:flameMat);
   mesh.name=bin===s.fire?'Votive offerings':'Drowned city';
   s.meshes.push(mesh);(s===sunken?stationary:root).add(mesh);
  }
  delete s.stone;delete s.fire;
 }
 const swing=new T.Quaternion(),shift=new T.Vector3();
 for(const f of failures)for(const m of f.arch.meshes)if(m.material===wallMat){
  m.name=f.shrine?'Fallen reliquary':'Fallen belfry';
 }
 function fracture(u){
  for(const {arch,pivot,advance,axis,start,shrine,side} of failures){
   const t=max(0,min(1.4,(u-start)/(shrine?.037:.046)));
   // Angular acceleration until impact, followed by a damped skip.
   const s=min(1,t),after=max(0,t-1);
   const a=s*s*(1.32-.32*s)-.082*sin(14*after)*Math.exp(-6*after);
   const buckle=(shrine?1.423:1.465)*a+side*.033*s;
   swing.setFromAxisAngle(axis,buckle);
   shift.copy(pivot).applyQuaternion(swing).negate().add(pivot)
    .addScaledVector(advance,(shrine?.6:.93)*s*s);
   shift.y+=(shrine?-.88:.27)*s*s-.24*Math.sin(1.47*s);
   for(const m of arch.meshes){
    m.position.copy(shift);
    m.quaternion.copy(swing);
   }
  }
 }
 return (t,phase,burst,decor,camera,event={})=>{
  fracture(event.drowning&&!event.drowning.still?event.drowning.u:0);
  // The final tracking shot travels on the near side of the dais.
  // Keep whole sectors stable for its duration to preserve silhouettes.
  skyline.value=1;
  const {x,y,z}=camera.position,len=Math.max(1.e-6,hypot(x,y,z));
  for(const s of sectors)if(s.a!==null){
   const dot=(x*sin(s.a)+z*cos(s.a))/len;
   // After the cut the camera is behind the skyline, looking out from
   // the wreckage. The outer districts have slipped away into darkness.
   const visible=event.drowning?.reverse? !high.includes(s):skyline.value?cos(s.a)<.26:dot<(s.h<5?.55:.60);
   for(const mesh of s.meshes)mesh.visible=visible;
  }
  flameMat.color.setScalar((.61+.11*sin(4.32*t)+.075*sin(8.71*t)+.58*phase+.49*burst)*(.68+.32*decor));
 };
}

return {buildCity};})();

const {createDevotions}=(()=>{
// Thalassopolis. The votive line is an instanced sculpture. The eye itself
// is a corneal volume under two separate moving, ridged nictitating membranes.
function createDevotions({T,root,variant=0,quality=1,seed=1}){
 const {sin,cos,PI,exp,max,min,sqrt,pow,abs}=Math,tau=2*PI;
 let state=seed+0x836179;
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 const clamp=x=>min(1,max(0,x)),smooth=(a,b,n)=>{let p=clamp((n-a)/(b-a));return p*p*(3-2*p)};
 const material=(color=0xffffff)=>new T.MeshStandardMaterial({color,vertexColors:true,roughness:.74,metalness:.17,side:T.DoubleSide});
 const colours=new Map();
 const tint=c=>{if(!colours.has(c))colours.set(c,new T.Color(c));return colours.get(c)};
 function workshop(){
  const xyz=[],rgb=[],ix=[];
  function patch(w,h,at){
   const base=xyz.length/3;
   for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    const [x,y,z,c,k=1]=at(i/w,j/h,i,j),p=tint(c);
    xyz.push(x,y,z);rgb.push(p.r*k,p.g*k,p.b*k);
    if(i&&j){const a=base+j*(w+1)+i,b=a-w-1;ix.push(b-1,b,a,a,a-1,b-1)}
   }
  }
  function stack(path,col,n=10,ripple=0){
   patch(n,path.length-1,(u,v,i,j)=>{
    const [x,y,z,r,d,k=1]=path[j],a=tau*u,l=1+ripple*(.74*cos(7*a+v*2.43)+.32*sin(11*a-v*1.3));
    return [x+sin(a)*r*l,y,z+d*cos(a)*l,col,k*l*l];
   })
  }
  function finish(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(ix);
   g.computeVertexNormals();g.computeBoundingSphere();return g
  }
  return {patch,stack,finish}
 }
 // Upper courses of a collapsed shrine. The eye has grown through the
 // breach. Each short length of masonry has independent bevels and damage.
 const holder=new T.Group();
 holder.position.set(variant===2?3.59:3.85,1.286,-7.136);
 holder.rotation.order='YXZ';holder.rotation.set(-.226,-.241,-.083);
 holder.name='The reliquary of the Witness';root.add(holder);
 const bone=workshop(),deep=0x1a2423,slate=0x38403d,pale=0x928f79,iron=0x323531,limestone=0x51554c,patina=0x44615a;
 const stress=a=>.021*cos(5*a+.7)+.016*sin(12*a)+.008*cos(23*a+1.22);
 function seat(a,r,h,z){
  const k=stress(a),x=cos(a),y=sin(a);
  return [(r+k)*x,y*(h+.83*k)+x*.057-.02*cos(2*a)+.044*sin(3*a+.36),z+.76*k];
 }
 function course(r,h,z,w,d,n,twist,colour,ruin){
  for(let j=0;j<n;j++){
   const from=(j+twist+.024)*tau/n,to=from+.948*tau/n;
   const a=(from+to)*.5,above=sin(a),side=cos(a);
   const frag=rand(),grit=rand(),stain=rand(),k=ruin*(frag-.5);
   if(ruin>.8&&above>.24&&((side>.18&&frag<.53)||frag<.14))continue;
   const hue=stain<.1?patina:stain<.27?slate:colour;
   const profile=[[-.86,-1],[-1,-.68],[-1,.69],[-.79,.97],[.64,1],[.94,.79],[1,.48],[1,-.7],[.76,-1],[-.86,-1]];
   bone.patch(profile.length-1,quality?7:4,(u,v,i)=>{
    const [across,depth]=profile[i],b=from+(to-from)*v;
    const chip=.013*(rand()-.5)+ruin*(.007*sin(32*b)+.018*sin(13*b+4.7*u));
    const bevel=1-.16*pow(abs(v*2-1),8);
    const thickness=(w*across+.042*k)*bevel+chip;
    const offset=ruin*.24*max(0,above)*max(0,above)*(.66+frag);
    const p=seat(b,r+thickness,h+thickness+offset,z+d*depth*bevel+chip+.122*k+.043*grit*sin(b*8));
    const oc=.28+.51*max(0,depth)+.14*abs(across);
    return [...p,hue,oc*(.7+.63*grit)*bevel*(.77+.34*rand())];
   });
  }
 }
 course(1.07,.73,-.125,.165,.346,22,.43,deep,.095);
 course(1.295,.921,-.28,.207,.344,16,.02,limestone,1.13);
 course(1.16,.82,.013,.068,.173,27,.41,limestone,.32);
 course(1.083,.749,.13,.062,.14,21,.184,slate,.12);
 // Scars left by a stripped bronze moulding, interlocking ribs and a
 // dark vermicular seam directly above the fleshy margin.
 for(let k=0;k<6;k++){
  const r=[1.002,1.047,1.065,1.108,1.248,1.315][k],w=[.04,.034,.01,.012,.052,.015][k];
  const z=[.19,.23,.244,.248,.105,.058][k];
  bone.patch(quality?7:5,quality?98:56,(u,v)=>{
   const a=v*tau,b=u*tau,h=r-.313,braid=k===2||k===3;
   const shift=braid?.031*sin(28*a+(k===3?PI:0)):.013*cos(8*a);
   const edge=shift+w*cos(b)+.006*sin(a*33);
   const t=seat(a,r+edge,h+edge,z+w*sin(b)+(braid?.031*cos(28*a+(k===3?PI:0)):0));
   return [...t,[deep,iron,0x857353,patina,iron,slate][k],(.61+.32*sin(b))*(.83+.36*rand())];
  });
 }
 // Buttresses carry the weight into the lost district below. The masonry
 // alignment counteracts the tilt of the collapsing keystone.
 for(let sign of [-1,1])for(let j=0;j<5;j++){
  let x=sign*(.99+.092*j),y0=-.31-rand()*.49,z0=-.06-j*.13;
  const col=rand()<.25?iron:limestone;
  const steps=6+Math.floor(rand()*3),path=[];
  for(let m=0;m<steps;m++){
   const y=y0-.524*m,w=(.129+.034*cos(7*m))*(.94+rand()*.29);
   path.push([x-y*.081,y,z0+y*.179,w,.153,.48+.33*rand()]);
   path.push([x-y*.081,y-.443,z0+y*.179,w*1.12,.165,.71]);
   path.push([x-y*.081,y-.475,z0+y*.179,w*1.13,.133,.34]);
  }
  bone.stack(path,col,6,.081);
 }
 // Empty calcareous tubes nest in colonies on the shaded inner edge.
 const colonies=quality?16:9;
 for(let i=0;i<colonies;i++){
  const origin=rand()*tau,teeth=3+Math.floor(rand()*(quality?12:5));
  for(let j=0;j<teeth;j++){
   const a=origin+(rand()-.5)*.34,r=1.021+rand()*.143;
   const [x,y,z]=seat(a,r,r-.315,.214),sz=.014+.052*rand()**2,lean=(rand()-.6)*sz;
   const hue=rand()<.36?slate:rand()<.8?0x6d6e5e:pale;
   bone.patch(6,4,(u,v,k,l)=>{
    const b=u*tau,w=sz*[1.4,1.05,.838,.594,.47][l],h=sz*[-1.17,.29,.93,1.,-.23][l];
    return [x+w*cos(b)+lean*v,y+w*sin(b),z+h+.15*sz*sin(b*3+a),hue,[.25,.76,.94,.82,.035][l]*(.76+.29*rand())];
   });
  }
 }
 // Ragged ribbons of organic matter attached to the submerged sill.
 for(let j=0;j<(quality?52:24);j++){
  const a=PI+.05+rand()*3.04,[x,y,z]=seat(a,1.13,.78,.193),l=.164+1.51*rand()**2,w=.004+.025*rand();
  const hue=j%5?0x394843:0x756851;
  bone.patch(3,quality?11:6,(u,v)=>{
   const b=u*tau,r=w*(1.06-v)*(.68+.41*cos(v*12));
   return [x+r*cos(b)+.067*cos(v*7.47+a)+v*.11,y-l*v,z+.048*sin(v*9+a)+v*.172+r*sin(b),hue,.67-.42*v];
  });
 }
 const casing=new T.Mesh(bone.finish(),material());holder.add(casing);casing.name='The ossified socket';
 // A shallow corneal cap rises above the sclera. Its gradient changes
 // the light travelling into the iris independently of the reflected vault.
 // Both pads close on the same seam. Their edges turn back under
 // the wet rim before they meet the sclera, even at grazing angles.
 const tissues=[];
 for(const side of [-1,1]){
  const nx=quality?64:32,ny=quality?24:14,lid=workshop();
  function point(u,v,open){
   const a=(u-.5)*PI,x=sin(a)*1.027,rad=cos(a);
   const seam=.076*(2*u-1)+.081*cos(u*7.1-.31)+.014*sin(19*u+.21)-.018;
   const lift=side>0?.549+.046*sin(5.7*u)-.041*cos(8*u+.26):.489-.054*cos(6.2*u-.25)+.018*sin(9*u);
   const layer=v<.102?v*.297:.0303+(v-.102)*1.08;
   const lat=seam+side*((open*lift-.004)*(1-layer)+1.59*layer);
   const fold=sin(29.7*v+1.17*cos(u*13+v)+.71*sin(u*29)+.41*sin(u*44+v*17));
   const centre=exp(-((v-.074)**2)/.0026);
   const nick=exp(-((v-.187-.037*sin(7*u))**2)/.00117);
   const welt=.017*centre-.014*nick+.013*fold*smooth(.126,.32,v)+.005*sin(27*u+v*6);
   const contact=(1-smooth(.04,.088,v))*(.95+.05*cos(41*u));
   const z=-.044+rad*(.553*cos(lat)+.017+welt+.009*side-.071*contact);
   return [x,.716*rad*sin(lat),z];
  }
  lid.patch(nx,ny,(u,v)=>{
   const crease=sin(29.7*v+1.17*cos(u*13+v)+.71*sin(u*29)+.41*sin(u*44+v*17));
   const k=.57+.154*crease+.114*sin(18*u+v*9)+.175*rand()-.176*v;
   const inner=smooth(.0,.084,v),fold=exp(-((v-.187-.037*sin(7*u))**2)/.0017);
   return [...point(u,v,0),v<.104?0x845956:v<.223?0x644741:0x55514a,
    max(.071,k)*(.135+.865*inner)*(1-.39*fold)];
  });
  const membrane=material();membrane.roughness=.489;membrane.metalness=.022;
  membrane.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 pad;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    pad=position;`);
   shader.fragmentShader=`
    varying vec3 pad;
    float pore(vec2 p){
     vec3 v=fract(vec3(p.x,p.y,p.x)*vec3(.1031,.11369,.13787));
     v+=dot(v,v.yzx+19.19);return fract((v.x+v.y)*v.z);
    }
    float creaseNoise(vec2 p){
     vec2 m=floor(p),u=fract(p);u*=u*(3.-2.*u);
     return mix(mix(pore(m),pore(m+vec2(1.,0.)),u.x),mix(pore(m+vec2(0.,1.)),pore(m+1.),u.x),u.y);
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 plane=vec2(pad.x+.13*pad.z,pad.y-.108*pad.z);
    float vein=creaseNoise(plane*vec2(19.,6.5));
    float grit=creaseNoise(plane*vec2(78.,53.)+vein);
    float band=pad.y+pad.z*.35+.024*vein+.012*grit;
    float fibre=sin(190.*band+2.46*sin(pad.x*12.)+3.8*cos(51.*band+5.*pad.x));
    float wrinkle=sin(56.*pad.x+7.9*sin(9.*pad.x+band)+13.*band);
    float grain=creaseNoise(plane*vec2(233.,191.))-.5;
    float close=1.-smoothstep(.003,.025,length(fwidth(pad)));
    diffuseColor.rgb*=.856+.153*vein+.121*grit+.032*wrinkle+(.054*fibre+.278*grain)*close;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.91,.68,.61),exp(-abs(vein-.44+.062*grit)*34.));
    float margin=smoothstep(.002,.081,diffuseColor.r);
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-.16*margin+.032*wrinkle+(.039*fibre+.147*grain)*close,.285,.703);
   `).replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    reflectedLight.directSpecular*=.13+.87*margin;
    reflectedLight.indirectSpecular*=.13+.87*margin;
   `);
  };
  membrane.customProgramCacheKey=()=>'witness-folds-1';
  const g=lid.finish();g.attributes.position.setUsage(T.DynamicDrawUsage);
  const m=new T.Mesh(g,membrane);m.name=side>0?'Thickened upper lid':'Lower lid';holder.add(m);
 }
}

return {createDevotions};})();

const {tileZ,createFloor}=(()=>{


const tileZ=r=>r-3.5+(r<4?-.25:.25);
// Hand-cut slate, veined lazurite, garnet glass, serpentine, porphyry,
// vellum and meteoric iron. Colours are entered in sRGB, all light is linear.
const cols={
 trench:[0x0b1518,0x555f5e,0xc3a571,0x68d1be,7,'HADAL'],
 sapphire:[0x111b2e,0x525d79,0xb8b5a5,0xa6ceef,12,'LAPIS'],
 obsidian:[0x140f15,0x4d373c,0xad8662,0xee573a,8,'GARNET'],
 emerald:[0x141d1b,0x485945,0x9d8961,0x8fd388,5,'GROVE'],
 imperial:[0x2c191c,0x835849,0xc59d61,0xffaf5b,16,'PORPHYRY'],
 ivory:[0x4c301e,0xb3966a,0x331c17,0xfac77a,6,'MANUSCRIPT'],
 eclipse:[0x10101b,0x3b3751,0xb4a893,0xb78bea,9,'SIDEREAL']
};
// Every world samples the same seamless four-channel data at different
// scales. The first two channels store strata and fault depth. The other
// two store the tangent slopes. Only the CPU byte array persists on travel.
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
function tile(rx=.495,rz=.495){
 const pts=[],faces=[],sides=8,n=sides*4;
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
  vec4 p=modelMatrix*instanceMatrix*vec4(v,1.);
  worldPosition=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
 }`;
const frag=`
 varying vec3 worldPosition,lp,nn,centre;
 uniform vec3 lo,hi,metal,flare,lightTint;
 uniform sampler2D strata;
 uniform int responseCount;
 uniform vec4 resonance[19],residualLight[19];
 uniform vec2 spot;
 uniform float t,phase,burst,N,decor,brightness,hover,selecting,folio,variation;
 const float TAU=6.28318530718;
 float hash21(vec2 a){vec3 p=fract(a.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float rule(float d,float w){
  float aa=max(.0001,.53*fwidth(d));
  return (1.-smoothstep(max(0.,w-aa),w+aa,abs(d)))*min(1.,1.62*w/aa);
 }
 float belt(float x,float y,float w){return smoothstep(y-w-.009,y-w,x)*(1.-smoothstep(y+w,y+w+.009,x));}
 // A row of cuneiform cut marks. Each tiny sign selects an upright, a
 // diagonal, a fork and a foot from its sequence number.
 float letters(vec2 q, float seed){
  vec2 p=vec2(fract(q.x)-.5,q.y);
  float h=hash21(vec2(floor(q.x),seed)),s=step(.5,h)*2.-1.;
  float cut=step(.18,h)*rule(p.x+.23*s,.062);
  cut=max(cut,rule(p.y-s*p.x-.04,.064)*step(abs(p.x),.34));
  cut=max(cut,rule(p.y+.25,.043)*step(abs(p.x),.29)*step(.34,fract(4.*h)));
  cut=max(cut,rule(p.y+s*p.x-.12,.05)*step(abs(p.x),.26)*step(.64,fract(9.*h)));
  return cut*(1.-smoothstep(.32,.4,abs(p.y)))*step(abs(p.x),.41);
 }
 float courtShadow(vec2 p){return 1.;}
 void main(){
  vec2 q=worldPosition.xz, l=abs(lp.xz),cell=centre.xz;
  float h=hash21(cell+variation),edge=max(l.x,l.y);
  float bridge=1.-step(.12,abs(cell.y));
  float gap=mix(.495-edge,min(.242-l.y,3.495-l.x),bridge);
  float t0=t*.34;
  float family=N-7.;
  vec2 uv=q+vec2(variation*1.463,variation*.633)+vec2(.61,-1.34)*family;
  vec4 macro=texture2D(strata,uv*.123+vec2(.041,.3));
  vec4 grain=texture2D(strata,mat2(.246,-.115,.115,.246)*uv+h*vec2(.17,.371));
  vec4 fine=texture2D(strata,uv*.722+vec2(h,.46));
  vec4 flecks=texture2D(strata,uv*.523+vec2(.73,.97),-.65);
  float speck=dot(flecks.ba-.5,vec2(.94,.68));
  float patina=macro.r*.44+grain.r*.36+fine.r*.20+.054*speck;
  float fault=clamp(macro.g*1.44+grain.g*.55,0.,1.);
  float vein=rule(macro.r+.21*grain.r+.06*q.y-.497,.014);
  float pore=smoothstep(.66,.96,fine.r);
  float erosion=clamp((grain.r-.32)*1.65+fault*.7,0.,1.);
  vec3 albedo=mix(lo,hi,clamp(.5+1.67*(patina-.48)+.134*(h-.5),.06,1.));
  albedo*=.79+fine.r*.38+.18*vein-.34*pore+.21*speck;
  // The relief is carved against the world axes to keep every inscription
  // continuous across both rows of blocks and the recessed centre stone.
  float r=length(q),a=atan(q.y+.000001,q.x+.00001),seg=a/TAU;
  float d=abs(q.x),f=abs(q.y),rim=max(d-2.5,f-3.25);
  float annulus=2.54+.125*variation;
  #ifdef HADAL
   annulus=3.17-.145*variation;
  #endif
  float glyph=letters(vec2(seg*76.,(r-annulus)*4.25),N);
  float rimCut=rule(rim-.85,.009)+rule(rim-.891,.004);
  float seal=rule(r-annulus-.121,.009)+rule(r-annulus+.12,.008)+rule(r-annulus-.161,.004);
  float engrave=0.,inscription=0.,wet=.29,rough=.57;
  float rays=cos(N*a);
  float compass=rule(r-1.45-.65*rays,.010)+rule(r-1.43+.65*rays,.006);
  float rosette=rule(r-1.33-.73*sqrt(max(0.,.5+.5*rays)),.011);
  float fin=rule(r-1.55,.012)+rule(r-1.615,.004);
  vec3 glint=flare,shade=metal;
  #ifdef HADAL
   // Parallel cleavage follows the bedding of an individual flagstone.
   // The centre crossing was cut from one long block.
   vec2 bedding=vec2(q.x+.21*q.y,q.y-.21*q.x);
   bedding=mix(bedding,bedding.yx,step(.52,h)*(1.-bridge));
   vec2 slabUV=bedding*vec2(.183,.87)+vec2(76.917,13.797)*h;
   slabUV.y+=.042*(grain.r-.5)+.012*(fine.r-.5);
   vec4 shale=texture2D(strata,slabUV);
   vec4 debris=texture2D(strata,mat2(.81,.35,-.35,.81)*q*1.73+vec2(.12,.67),-.74);
   vec4 flow=texture2D(strata,q*vec2(.23,.184)+vec2(.13,.726)+.072*fine.rr);
   float beddingField=.66*shale.r+.26*grain.r+.08*debris.r;
   float flakes=pow(1.-abs(2.*beddingField-1.),5.);
   float graphite=smoothstep(.32,.72,beddingField+.12*(flecks.r-.5));
   float breakAge=smoothstep(.3,.78,flow.r-.32*grain.r+.2);
   float frost=smoothstep(.22,.69,grain.r+fine.r*.22+shale.r*.11);
   float pitEdge=gap-.032*(shale.r+debris.r-.72)-.035*max(0.,fine.r-.61);
   float split=clamp(1.03*fault+.48*shale.g+.75*flow.g,0.,1.);
   float pit=(1.-smoothstep(.004,.12,pitEdge))*smoothstep(.25,.76,fine.r+debris.r*.2);
   float peeling=smoothstep(.43,.91,split+.43*breakAge+.32*pit);
   // A wide apron of settled silt wraps the perimeter. Specks of sand
   // collect inside the mortises and in hollows between worn cleats.
   float shelf=smoothstep(.24,1.17,rim+.37*(flow.r-.5)+.23*(debris.r-.5));
   float covering=shelf*(.42+.58*breakAge)+.26*flow.r+.16*debris.r+.23*(fine.r-.5);
   float ooze=smoothstep(.39,.82,covering+.33*pit+.19*split);
   float outerShade=(1.-smoothstep(.004,.27,1.-rim))*.41;
   float calcite=rule(beddingField-.286-fine.r*.23,.012)*smoothstep(.51,.79,flow.r+.23*grain.r);
   float whiteSalt=pow(max(.0,grain.r*.62+flow.r*.28+fine.r*.42-.26),4.);
   vec3 hue=mix(vec3(.68,.84,1.),vec3(1.18,1.05,.91),h);
   albedo=mix(lo,hi,clamp(.474+1.52*(patina-.46)+.103*(h-.5)+.29*(beddingField-.5),.05,1.))*hue;
   albedo*=.56+.26*graphite+.32*frost+.28*debris.r+.38*speck-.31*pit-.23*peeling;
   albedo+=vec3(.033,.037,.032)*(calcite+.4*flakes*(.23+.57*debris.r)+whiteSalt);
   albedo=mix(albedo,vec3(.099,.103,.079)*(.35+.67*debris.r+.28*grain.r+.47*speck),ooze*.91);
   albedo*=1.-outerShade;
   wet=(.82+.15*graphite)*(1.-.78*ooze);
   rough=.51-.21*graphite+.21*peeling+.24*ooze;
   fault=split*(1.-ooze*.53);
   // Carved in situ, then shifted by settlement. Different blocks have
   // slipped a few millimetres. Lost corners interrupt the inscriptions.
   vec2 worn=q+(vec2(h,fract(h*9.157))-.5)*.033+vec2(fine.r-.5,grain.r-.5)*.026;
   r=length(worn);a=atan(worn.y+.000001,worn.x+.00001);seg=a/TAU;
   glyph=letters(vec2(seg*76.,(r-annulus)*4.25),N);
   seal=rule(r-annulus-.119,.015)+rule(r-annulus+.121,.008)+.51*rule(r-annulus-.167,.006);
  #endif
  #if defined(HADAL)
   // Only a handful of the long radial cuts retain a metal lining.
   float blades=abs(sin(4.*a))*r*.25;
   float spokes=rule(blades,.009)*belt(r,1.73,1.24);
   float points=rule(blades-.124*max(0.,.93-r),.013)*belt(r,.55,.36);
   float rays2=abs(cos(4.*a))*r*.25;
   points+=.85*rule(rays2-.11*max(0.,.59-r),.01)*belt(r,.36,.22);
   points+=.42*(1.-smoothstep(.004,.014,blades-.11*max(0.,.93-r)))*belt(r,.55,.36)*step(.0,sin(8.*a));
   float orbits=rule(r-2.16,.012)+rule(r-2.23,.005)+rule(r-.59,.006);
   engrave=.83*seal+.58*orbits+.36*spokes+.82*points;
   engrave+=.56*rule(r-.27,.015)+.51*rule(r-.16,.006);
   float o=length(vec2((fract(seg*7.+.5)-.5)*2.3,r-2.64));
   engrave+=.87*rule(o-.159,.012)+.45*rule(o-.184,.005);
   float moon=length(vec2((fract(seg*7.+.5)-.5)*2.3+.039,r-2.593));
   engrave+=.74*(1.-smoothstep(.109,.122,o))*smoothstep(.096,.113,moon);
   inscription=glyph*(.69+.07*sin(t0+8.*a));
   inscription+=.56*letters(vec2(seg*58.,(r-1.99)*3.5),4.);
   vec2 heavens=q*.97;
   float constellation=hash21(floor(heavens));
   vec2 pt=fract(heavens)-.5;
   vec2 b=.64*vec2(constellation-.5,fract(constellation*7.)-.5);
   float star=length(pt-b);
   engrave+=.46*rule(star,.021)*belt(r,1.85,1.16);
   engrave+=.28*rule(abs(pt.x-b.x)+abs(pt.y-b.y)-.067,.009)*belt(r,1.85,1.13);
   engrave+=.8*rule(r,.11);
   engrave+=.62*rule(blades,.013)*belt(r,.61,.44);
   engrave+=.84*rule(r-.34,.008);
   rimCut=0.;
   glint=mix(vec3(.51,.66,.65),flare,.38);
  #elif defined(LAPIS)
   wet=.64;rough=.34;
   albedo+=vec3(.038,.043,.063)*vein*(.4+grain.r);
   float star=rule(r-2.13+.61*abs(sin(6.*a)),.014);
   float moon=length(vec2((fract(12.*seg+.5)-.5)*1.3,r-2.37));
   engrave=.72*star+.49*fin+.61*seal+.64*rule(moon-.079,.013);
   engrave+=.48*rule(r-1.95+.48*abs(cos(6.*a)),.007)+.62*rule(r-.99,.012);
   inscription=.54*glyph+.63*rule(sin(a*72.),.23)*belt(r,2.13,.08);
  #elif defined(GARNET)
   wet=.81;rough=.29;
   vec2 arch=vec2((fract(8.*seg+.5)-.5)*1.42,r-1.79);
   float rose=length(arch);
   engrave=.78*seal+.84*rosette+.55*rule(rose-.37,.012)+.56*rule(rose-.42,.009);
   engrave+=.49*rule(r-.9-.27*rays,.009)+.46*rule(r-.96-.27*rays,.008);
   float foil=length(abs(arch)-vec2(.138));
   engrave+=.5*rule(foil-.134,.009)*belt(r,1.79,.31);
   inscription=.55*glyph+.51*rule(r-2.22,.009);
   albedo+=vec3(.061,.001,.003)*smoothstep(.37,.87,macro.r)*max(0.,rays)*smoothstep(1.,3.7,r);
   glint=vec3(.76,.25,.19);
  #elif defined(GROVE)
   wet=.85;rough=.46;
   float moss=smoothstep(.41,.78,macro.r+.6*fault)*smoothstep(.31,.61,grain.r);
   albedo=mix(albedo,vec3(.048,.064,.016),moss*.77);
   float vines=sin(a*5.+r*.61);
   float woods=rule(r-1.84-.46*vines,.014)+rule(r-1.89-.46*vines,.006);
   engrave=.55*seal+.56*woods+.44*compass+.37*rule(r-.81,.018);
   inscription=.58*glyph+.58*rule(r-2.81-.05*cos(a*32.),.007);
  #elif defined(PORPHYRY)
   rough=.45;
   float dash=step(.05,cos(a*96.));
   float twist=.5+.5*cos(a*24.);
   float band=belt(r,annulus,.11);
   vec2 tess=abs(fract(vec2(seg*96.,(r-annulus)*11.))-.5);
   float mortar=smoothstep(.42,.5,max(tess.x,tess.y));
   albedo=mix(albedo,mix(metal*.54,hi*.48,dash),band*(1.-mortar)*.65);
   engrave=.82*seal+.57*rule(r-1.92-.24*twist,.014)+.59*rule(r-2.15+.24*twist,.012);
   engrave+=.56*fin+.59*rule(r-.87,.019)+.44*rule(r-.92,.007);
   inscription=.76*rule(r-1.29+.13*rays,.018)+.64*rule(r-1.18-.13*rays,.012);
   float braid=mix(q.y,q.x,step(d-2.5,f-3.25));
   rimCut+=rule(rim-.713+.07*cos(16.*braid),.01)+rule(rim-.713-.07*cos(16.*braid),.01);
  #elif defined(MANUSCRIPT)
   rough=.68;wet=.07;
   float notes=letters(vec2(q.y*6.8,(d-3.12)*6.),folio);
   notes+=letters(vec2(q.x*6.2,(f-3.88)*5.2),folio+2.);
   engrave=.78*seal+.56*fin+.63*rule(r-1.6-.54*abs(cos(3.*a)),.012);
   engrave+=.55*rule(r-1.6-.54*abs(sin(3.*a)),.012)+.41*rule(r-.81,.016);
   inscription=.85*glyph+.74*notes;
   albedo*=.88+.19*grain.r+.04*cos(q.y*53.+.3*macro.r);
  #else
   wet=.74;rough=.29;
   vec2 el=mat2(.819,.574,-.574,.819)*q;
   float ellipse=length(el*vec2(.77,1.57)),crossing=length(el*vec2(1.45,.66));
   engrave=.77*seal+.55*rule(ellipse-1.91,.009)+.39*rule(crossing-2.,.008);
   engrave+=.78*rule(r-.84,.016)+.53*rule(r-.89,.005)+.45*fin;
   inscription=.78*glyph+.54*rule(sin(a*81.),.28)*belt(r,1.76,.09);
   float node=length(vec2((fract(9.*seg+.5)-.5)*1.68,r-2.29));
   engrave+=.68*rule(node-.075,.017)+.98*rule(node,.025);
   albedo+=flare*.12*vein*macro.r;
  #endif
  #ifndef HADAL
   // A small inlaid boss centred in the threshold, on the same axes as
   // the lettering and constellations. Its facets catch the light in turn.
   float pole=abs(sin(a*4.))*r*.25;
   engrave+=.75*rule(r-.37,.014)+.59*rule(r-.415,.006);
   engrave+=.89*rule(pole-.123*max(0.,.76-r),.012)*belt(r,.4,.31);
   engrave+=.77*rule(r,.064)+.51*rule(r-.12,.021);
  #endif
  float lip=1.-smoothstep(.012,.065,gap);
  float stroke=clamp(engrave+rimCut*.57+inscription,0.,1.);
  float wear=clamp(.41+patina*.97-.47*erosion-.55*fault+.18*speck,.04,.92);
  #ifdef HADAL
   float loss=clamp(.79*peeling+.64*ooze+.54*pit+.86*split+.52*smoothstep(.55,.85,grain.r),0.,1.);
   float tarnish=clamp(smoothstep(.34,.76,.53*flow.r+.28*shale.r+.36*debris.r)-.25*speck,.0,1.);
   float glitter=smoothstep(.38,.78,grain.r+.24*debris.r+.42*speck);
   shade=mix(metal*vec3(.96,.86,.71),vec3(.037,.115,.088),tarnish*.92);
   shade*=.66+.82*glitter;
   stroke*=1.-.57*loss;
   wear=clamp((.51+.68*glitter)*(1.-loss)*(.78+.25*grain.r),0.,1.);
   lip=max(lip,.69*pit);
   inscription*=1.-loss;
  #endif
  float inlay=stroke*decor*wear;
  // Thin carved hollows gather sediment. The few unbroken flecks of
  // burnished metal are left proud, and take a moving edge highlight.
  float cut=clamp(.67*stroke*decor+.93*fault+.42*lip,0.,1.);
  float cavity=(1.-.74*cut)*(.71+.29*smoothstep(.009,.043,gap));
  float vignette=1.-.24*smoothstep(-.3,1.,rim);
  float roughness=clamp(rough+(grain.r-.45)*.32+fault*.19-inlay*.25,.16,.86);
  vec2 slope=(macro.ba-.5)*.247+(grain.ba-.5)*.174+(flecks.ba-.5)*.152;
  float heightField=.008*patina-.005*stroke*decor-.012*fault;
  #ifdef HADAL
   cavity*=max(.13,1.-.53*pit-.16*peeling-.54*(1.-smoothstep(.003,.047,pitEdge)));
   // Joint walls catch a softer light than the exposed polished edges.
   cavity=mix(cavity,max(cavity,.57),ooze*.77);
   float spall=step(.74,h)*smoothstep(.53,.71,beddingField);
   heightField+=.012*graphite+.004*flakes-.006*spall+.006*calcite-.012*pit-.008*peeling+.008*ooze;
   heightField-=.009*stroke*decor;
   slope+=.23*(shale.ba-.5)+.14*(debris.ba-.5);
   slope*=1.-.66*ooze;
   roughness=clamp(roughness-.14*inlay+.15*ooze,.16,.91);
  #endif
  float dx=dFdx(heightField),dy=dFdy(heightField);
  vec2 px=dFdx(q),py=dFdy(q);
  float det=px.x*py.y-px.y*py.x;
  slope-=clamp((vec2(py.y,-py.x)*dx+vec2(-px.y,px.x)*dy)*sign(det)/max(.0000001,abs(det)),vec2(-.31),vec2(.31));
  vec3 nrm=normalize(nn+vec3(slope.x,0.,slope.y));
  vec3 view=normalize(cameraPosition-worldPosition);
  vec3 skyRay=reflect(-view,nrm);
  vec3 sun=normalize(vec3(-.57,.84,.4));
  vec3 sheen=normalize(vec3(-.22,.49,-.82));
  float grazing=pow(1.-clamp(dot(view,nrm),0.,1.),5.);
  float fresnel=.034+.966*grazing;
  float spec=pow(max(0.,dot(skyRay,sheen)),mix(216.,8.,roughness));
  float sky=.5+.5*sin(1.36*q.x+.54*q.y+t0+1.16*macro.r);
  float falloff=.73+.28*smoothstep(-4.,-.3,q.y+q.x*.42);
  float water=0.;
  vec3 reflection=vec3(0.);
  #if defined(HADAL) || defined(LAPIS) || defined(GROVE)
   // Two advected wave fields form travelling caustics. The reflection
   // samples an upright source on the opposite shore along the view ray.
   vec2 coord=mat2(.16,.11,-.11,.16)*q;
   float swell=texture2D(strata,coord+vec2(.016*t,.007*t)).r;
   float tidal=texture2D(strata,coord*1.24+vec2(-.013*t,.008*t)+.118*swell).r;
   float crest=1.-smoothstep(.004,.075,abs(tidal+.28*swell-.63));
   float sourceZ=max(.16,-skyRay.z);
   vec2 anchor=worldPosition.xy+skyRay.xy*((q.y+6.4)/sourceZ);
   float broken=1.-smoothstep(0.,.58,abs(anchor.x+.95*(tidal-.48)));
   float lens=broken*smoothstep(.02,.61,-skyRay.z)*(1.-smoothstep(.24,5.5,anchor.y));
   float scattering=.45+.55*smoothstep(.24,.73,swell*tidal+.3*sky);
   water=wet*decor*scattering*(.16+.87*crest);
   #ifdef HADAL
    reflection+=vec3(.21,.094,.037)*lens*.15*(.65+.35*sin(2.6*t+12.*q.y+tidal*8.))*wet;
    float shaft=exp(-.48*pow(abs(q.x+1.56+.32*q.y+.19*sin(.3*t)),2.));
    falloff=.68+.64*shaft*(.53+.47*sky);
    reflection+=glint*water*.034*(.43+.58*shaft);
    // Long cool ribbons reflected in the slick, unburied plates.
    float opening=smoothstep(.08,.63,skyRay.y);
    float bay=exp(-11.*abs(skyRay.x+.33+.102*skyRay.z));
    float hush=.5+.5*sky;
    reflection+=vec3(.104,.168,.185)*opening*(.17+.65*bay)*wet*wet*(.33+.67*sky)*hush;
   #elif defined(LAPIS)
    reflection+=glint*(.12*lens+.032*water);
   #else
    reflection+=glint*(.042*lens+.018*water);
    falloff=.62+.56*smoothstep(.28,.76,tidal*.37+sky*.62);
   #endif
  #elif defined(GARNET)
   float window=pow(abs(cos(2.43*q.x+.16*q.y+2.*grain.r)),4.)*sky;
   reflection+=glint*.052*window*smoothstep(.52,3.4,d);
  #elif defined(PORPHYRY)
   reflection+=glint*.039*sky*smoothstep(1.9,3.5,d);
  #elif defined(MANUSCRIPT)
   falloff=.84+.29*sky;
   reflection+=glint*.06*sky*smoothstep(2.7,3.6,d);
  #else
   reflection+=glint*.049*grain.g*(.41+.59*sky)*(.74+.21*phase);
  #endif
  float diffuse=.41+.72*max(0.,dot(nrm,sun));
  vec3 col=albedo*diffuse*cavity*vignette*falloff;
  col+=reflection*(1.-.68*cut);
  col=mix(col,shade*(.43+.41*patina)*(.74+.64*spec),inlay);
  col+=spec*fresnel*glint*(.14+wet*.89+inlay*1.3)*cavity;
  col+=glint*(.017+.042*wet)*grazing;
  #ifdef HADAL
   float polish=pow(max(0.,dot(skyRay,normalize(vec3(-.22,.46,-.858)))),64.);
   float lipLight=(1.-smoothstep(.014,.081,pitEdge))*max(.0,.7*nn.x+.51*nn.z);
   col+=vec3(.067,.098,.104)*cavity*wet*wet*polish;
   col+=vec3(.12,.11,.088)*lipLight*(1.-ooze)*(.14+.86*debris.r);
   col+=vec3(.212,.156,.085)*inlay*(.11+glitter*(.42+.82*spec));
  #endif
  col*=lightTint*brightness;
  col *= courtShadow(worldPosition.xz);
  vec3 lightWash=vec3(0.);
  float disturbed=0.;
  for(int i=0;i<19;i++){
   if(i>=responseCount)break;
   vec4 pool=resonance[i],castLight=residualLight[i];
   vec2 delta=q-pool.xy;
   float d2=dot(delta,delta);
   if(d2>pool.w*pool.w*1.72)continue;
   float dist=sqrt(d2);
   float f=dist/pool.w;
   float extent=1.-smoothstep(.63,1.29,f);
   float contact=castLight.a;
   float scatter=1.;
   float rip=0.;
   if(pool.z>=0.){
    float u=pool.z;
    scatter=(1.-u)*(1.-u);
    float dr=f-(1.-exp(-3.3*u));
    float wake=exp(-abs(dr)*19.)-.51*exp(-abs(dr+.092)*13.);
    rip=wake*(.37+.63*wet);
    disturbed+=rip*scatter*contact*extent;
   }
   vec3 localRay=normalize(vec3(-delta.x,.37,-delta.y));
   float response=.45+.69*max(dot(localRay,nrm),0.);
   float glancing=pow(max(0.,dot(localRay,skyRay)),20.);
   lightWash+=castLight.rgb*contact*scatter*extent*(response*.46/(1.+4.2*d2)+.44*wet*glancing+.154*rip);
  }
  // Preserve hue where several spells illuminate the same tile.
  lightWash/=(1.+.98*max(max(lightWash.r,lightWash.g),lightWash.b));
  col+=decor*(lightWash*(.53+.37*cavity+.31*stroke)+disturbed*glint*.114);
  col=max(vec3(.0001),col);

  float arc=smoothstep(.41,1.,cos(3.*a-.43*t));
  float echo=1.-smoothstep(.0,.36,abs(mod(r-.91*t,4.)-2.));
  col+=flare*decor*(.09*echo*burst*(.19+.81*stroke)+inscription*arc*(.024+phase*.039));
  float inset=rule(edge-.428,.014);
  if(bridge<.5){
   if(selecting>.5 && cell.y>0.)col+=flare*(.022+.17*inset);
   if(hover>.5 && distance(spot,cell)<.4)col+=flare*(.081+.58*inset);
  }
  gl_FragColor=vec4(max(col,vec3(0.)),1.);
  #include <colorspace_fragment>
 }`;
// Thin material disturbed at the floor. Dust is buoyant in the trench,
// ballistic over dry stone, and wind-blown across the library and forest.
const residues={
 trench:[0x9fa599,.98,1],sapphire:[0xb2c2d0,.72,.72],obsidian:[0x9b7661,.39,.1],
 ivory:[0xb89c71,.024,.05],emerald:[0x92936e,.74,.52],imperial:[0xcdac7f,.24,0],eclipse:[0xb2a1c8,.68,.46]
};
function aftermath(root,world,u){
 const [dye,wet,water]=residues[world];
 const U=value=>({value});
 const max=19,glints=Array.from({length:max},()=>new T.Vector4()),pools=glints.map(()=>new T.Vector4());
 Object.assign(u,{responseCount:U(0),resonance:U(glints),residualLight:U(pools)});
 const capacity=344,g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
 const shape=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
 g.setAttribute('position',pos);g.setAttribute('swirl',shape);
 const cloud=new T.Points(g,new T.ShaderMaterial({
  uniforms:{dye:U(new T.Color(dye)),screen:U(720),water:U(water)},
  depthWrite:false,transparent:true,toneMapped:false,
  vertexShader:`
   attribute vec4 swirl;
   uniform float screen;
   varying vec4 f;
   void main(){
    vec4 eye=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(swirl.y*screen*projectionMatrix[1][1]*.5/max(.1,-eye.z),1.,56.);
    f=swirl;
   }`,
  fragmentShader:`
   uniform vec3 dye;
   uniform float water;
   varying vec4 f;
   void main(){
    vec2 xy=gl_PointCoord*2.-1.;
    float r=dot(xy,xy);
    if(r>1.)discard;
    float soft=pow(max(0.,1.-r),2.);
    float grain=.68+.24*cos(xy.x*6.2+f.z)*sin(xy.y*4.+f.z*1.68);
    float pin=step(.467,f.w);
    float shell=exp(-abs(r-.43)*6.3)*water;
    float a=mix(soft*grain,.94*soft+.6*shell,pin);
    vec3 c=dye*(.68+pin*.96);
    gl_FragColor=vec4(c,a*f.x);
    #include <colorspace_fragment>
   }`
 }));
 cloud.name='Settling sediment';cloud.frustumCulled=false;cloud.renderOrder=7;cloud.visible=false;
 cloud.onBeforeRender=renderer=>{cloud.material.uniforms.screen.value=renderer.getDrawingBufferSize(size).y};
 const size=new T.Vector2();root.add(cloud);
 const tau=Math.PI*2;
 return function react(actors,t,phase,quality,decor){
  const sf=actors?.userData?.surface;
  u.responseCount.value=0;
  cloud.visible=false;
  if(!sf||!actors.visible)return;
  // Surface wetness controls the projected skin samples. Low-power mode
  // keeps the contact effects and uses the baked-inlay specular response.
  sf.configure(quality,wet*decor,t);
  if(!decor)return;
  let lights=0,particles=0;
  const count=[6,11,15,19][quality]||11;
  for(const actor of actors.children){
   const s=actor.userData;
   if(!s.figure||s.star<3||!actor.visible||lights>=count-2)continue;
   const p=actor.position;
   const strength=.18+.042*Math.sin(2.16*t+p.x);
   glints[lights].set(p.x,p.z,-1,1.09);
   const c=s.essence;
   pools[lights++].set(c.r,c.g,c.b,strength*actor.scale.x);
  }
  // Magical glows get priority over glancing impacts in a crowded round.
  for(let pass=0;pass<2;pass++){
   for(let i=0;i<Math.min(sf.index,sf.contacts.length);i++){
    const e=sf.contacts[(sf.index-1-i)%sf.contacts.length];
    const age=(sf.time-e.at)/e.duration;
    if(age<0||age>=1||(pass===0)!==(e.kind===2))continue;
    const pulse=Math.sin(Math.min(1,age*5)*Math.PI*.5)*(1-age)*(1-age);
    if(lights<count){
     const c=e.colour;
     glints[lights].set(e.x,e.z,age,e.radius);
     pools[lights++].set(c.r,c.g,c.b,e.power*(e.kind===2?1.:e.kind===1?.36:.13));
    }
    const total=Math.floor(((e.kind===2?19:e.kind===1?10:7)+quality*4)*decor);
    for(let j=0;j<total&&particles<capacity;j++){
     const u=e.seed+j*.61803398875,v=u%1,k=(u*7.37119)%1;
     const a=tau*v,life=Math.min(1,age*(.96+.51*k));
     const fine=j%3===0;
     const r=(.079+(1-Math.exp(-3.28*life))*(.18+.56*k)*e.radius)*(.66+.37*e.power);
     const x=e.x+r*Math.cos(a)+water*.13*life*Math.sin(4*life+e.seed);
     const z=e.z+r*Math.sin(a)+.17*life*life;
     const y=.036+(.1+.24*v)*Math.sin(life*Math.PI)*e.power+water*life*(fine?.47:.23);
     if(Math.abs(x)>3.52||Math.abs(z)>4.28)continue;
     pos.setXYZ(particles,x,y,z);
     const radius=(fine?.017+.032*k:(.092+.22*k)*(.54+life*1.43))*(.59+e.power*.49);
     const opacity=e.power*pulse*(fine?.72:.224)*(1-life*.55)*Math.min(1,decor*1.3);
     shape.setXYZW(particles,opacity,radius,u+age*4,fine?1:0);
     particles++;
    }
   }
  }
  u.responseCount.value=lights;
  if(particles){
   cloud.visible=true;g.setDrawRange(0,particles);
   shape.needsUpdate=true;pos.needsUpdate=true;
  }
 };
}


// The Trench rests on a weathered block course. Every seam, chip, fragment
// and shell is part of one static mesh. It has no effect on ray picking.
function sunkenMargin(root,variant,u){
 let seed=690129+2267*variant;
 const R=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const {sin,cos,abs,min,max,PI}=Math,tau=PI*2;
 const p=[],rgb=[],ix=[];
 const ink=new T.Color();
 const stone=[0x474b47,0x333d40,0x3e4340,0x414948,0x394240,0x3e3d38,0x373b39];
 const shells=[0x847865,0x928977,0x65645a,0x504d3e,0x847a6a];
 const pick=a=>a[Math.floor(R()*a.length)];
 function add(x,y,z,c,tint=1){
  const index=p.length/3;
  p.push(x,y,z);
  ink.setHex(c).multiplyScalar(tint);
  rgb.push(ink.r,ink.g,ink.b);
  return index;
 }
 function connect(i,n){
  for(let k=0;k<n;k++){
   const a=i+k,b=i+(k+1)%n;
   ix.push(a,a+n,b,a+n,b+n,b);
  }
 }
 function cap(i,n,centre){
  for(let k=0;k<n;k++)ix.push(i+k,centre,i+(k+1)%n);
 }
 // A clipped cuboid with spalled corners. The cross sections form one
 // volume with a shadow line below the upper lip. No separate trim boxes.
 function stoneBlock(x,y,z,X,H,Z,colour,flute=false,dark=1){
  const toe=min(X,Z)*.24;
  const corners=[[-X+toe,-Z],[.07*X,-Z],[X-toe,-Z],[X,-Z+toe],[X,.03*Z],[X,Z-toe],
   [X-toe,Z],[-.11*X,Z],[-X+toe,Z],[-X,Z-toe],[-X,-.06*Z],[-X,-Z+toe]];
  const loss=corners.map(()=>R()**4);
  const tilt=.014*(R()-.5);
  const rings=flute?[[0,.013,.33],[.32,.004,.67],[.46,.021,.44],[.63,.017,.45],[.7,.0,.95],[.87,.004,.99],[1,.021,.79]]:
   [[0,.008,.41],[.32,.0,.68],[.82,.0,.94],[.948,.006,.95],[1,.018,.89]];
  let start;
  for(const [s,cut,value] of rings){
   let i=p.length/3;
   for(let a=0;a<corners.length;a++){
    const [l,w]=corners[a],chip=(loss[a]*.032+.005*R())*(.32+.68*s);
    add(x+l*(1-(cut+chip)/X),y-H*(1.-s)-chip*.32+tilt*l/X,z+w*(1-(cut+chip)/Z),
     colour,dark*(.73+.45*R())*value*(1-.49*loss[a]));
   }
   if(s>0)connect(start,corners.length);
   start=i;
  }
  cap(start,corners.length,add(x,y-.003,z,colour,.94*dark));
 }
 // Squat exposed fossils and loose flakes sit in irregular piles below the
 // living surface. Each cup has a dark hollow and a chipped calcareous rim.
 function flake(x,y,z,r,colour,cup){
  const n=cup?7:5,a=R()*tau,h=(cup?.93:.37)*r;
  const angle=R()*tau,co=cos(angle),si=sin(angle);
  const width=cup?.87:.34+R()*.34,irregular=Array.from({length:n},()=>.65+.47*R());
  const rings=cup?[[0,1.26,.32],[.83,.76,.75],[1,.47,1.21],[.41,.33,.072]]:[[0,1.12,.36],[.83,.82,1.08]];
  let start;
  for(const [k,m,g] of rings){
   const b=p.length/3;
   for(let i=0;i<n;i++){
    const t=tau*i/n+a,j=r*m*irregular[i],l=cos(t)*j,w=sin(t)*j*width;
    add(x+co*l+si*w,y+h*(k-.13+.16*R()),z-si*l+co*w,colour,g*(.71+R()*.44));
   }
   if(k>0)connect(start,n);
   start=b;
  }
  cap(start,n,add(x,y+h*(cup?.32:1.13),z,colour,cup?.04:1.02));
 }
 // Recessed interior, visible only through the wide joints.
 stoneBlock(0,-.066,0,3.59,.416,4.33,0x151d1e,false,.57);
 for(const side of [-1,1])for(const end of [false,true]){
  const axis=(a,y,d)=>end?[a,y,d*side]:[d*side,y,a];
  const ledge=end?4.25:3.5;
  // Three separate courses with offset joints and dovetail-shaped losses.
  for(let tier=0;tier<3;tier++){
   const half=end?3.657+tier*.063:4.235+tier*.042;
   const count=(end?12:15)-(tier%2?3:0);
   const lengths=Array.from({length:count},()=>.76+R()*.49);
   const unit=2*half/lengths.reduce((a,b)=>a+b);
   let a=-half;
   for(let j=0;j<count;j++){
    const x=unit*lengths[j],centre=a+x*.5;
    const tuck=(R()**3)*.032;
    const y=[-.008,-.154,-.318][tier]-(R()-.23)*.02-tuck;
    const d=ledge+[.089,.088,.133][tier]-.57*tuck;
    const h=x*.5-.005-.007*R(),w=[.088,.105,.16][tier]-.009*R();
    const c=tier===1&&j%6===0?0x505047:pick(stone);
    stoneBlock(...axis(centre,y,d),end?h:w,.187,end?w:h,c,tier!==1,1-.15*tier);
    if(!tier){
     // Surviving bronze staples sit flush in the capstones and are
     // interrupted by small drifts, exposing the iron tongues underneath.
     if(R()>.64){
      let m=centre-.52*h+R()*h;
      const metal=R()<.51?0x5c644e:0x866d46;
      const b=.055+R()*.036;
      stoneBlock(...axis(m,y+.014,d),end?b:.084,.048,end?.084:b,metal,false,.86);
      for(const dx of [-1,1]){
       flake(...axis(m+dx*b*.58,y+.013,d),.019,0x957d56,false);
      }
     }
     // A section of windrow is a low ridge with one broken edge. The
     // highest clumps sit outside the last rank of playable cells.
     if(R()<.78){
      const m=centre+(R()-.5)*h,r=.12+R()*.44;
      const land=ledge-.006+R()*.072,height=.017+.031*R();
      const cells=9,profile=[];
      for(let b=0;b<=cells;b++){
       const v=(b/cells-.5)*2,w=max(0.,1-v*v),k=m+r*v;
       const crest=land+R()*.043,h0=w*(.6+.62*R())*height;
       const row=[];
       for(const [off,rise,light] of [[-.19,-.045,.44],[-.075,-.002,.86],[-.018,h0,1.02],[.047,h0*.49,.91],[.12,-.056,.36]]){
        const j=crest+off*w+.03*(R()-.5);
        row.push(add(...axis(k,-.024+w*(.015+rise),j),R()>.3?0x66604e:0x696658,light*(.63+R()*.41)));
       }
       profile.push(row);
       if(b>0){
        const prev=profile[b-1];
        for(let i=0;i<4;i++){
         const m=prev[i],n=row[i];
         if((end?1:-1)*side>0)ix.push(m,m+1,n,n,m+1,n+1);
         else ix.push(m,n,m+1,n,n+1,m+1);
        }
       }
      }
      for(let b=0;b<16;b++){
       const i=R(),v=(i-.5)*2,s=1-v*v;
       const k=m+v*r,offset=.18*(R()-.57),shelf=land+offset;
       const reach=max(0.,1-abs(offset)*12);
       const cup=b<3&&R()>.48;
       const size=.007+R()**2*(cup?.028:.06);
       const base=-.015+.012*s+max(.0,.62*reach*height*s);
       flake(...axis(k,base,shelf),size,cup?pick(shells):R()<.53?pick(stone):0x857b62,cup);
      }
     }
    }
    a+=x;
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(ix);g.computeVertexNormals();
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.145});
 material.customProgramCacheKey=()=> 'trench-step-4';
 material.onBeforeCompile=s=>{
  s.uniforms.bed=u.strata;
  s.vertexShader='varying vec3 blockPosition;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   blockPosition=position;
  `);
  s.fragmentShader='varying vec3 blockPosition;uniform sampler2D bed;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 section=blockPosition.xz+vec2(.63,1.12)*blockPosition.y;
   vec4 cliff=texture2D(bed,section*.56),pits=texture2D(bed,section*2.85);
   float joint=clamp(cliff.g+.68*pits.g,0.,1.);
   diffuseColor.rgb*=clamp(.16+.68*cliff.r+.89*pits.r-.71*joint,.13,1.42);
   diffuseColor.rgb+=vec3(.008,.012,.009)*smoothstep(.42,.70,cliff.r);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 fracturing=((cliff.ba-.5)*.26+(pits.ba-.5)*.37);
   vec3 chipDirection=mat3(viewMatrix)*vec3(fracturing,fracturing.y*.7+fracturing.x*.32);
   normal=normalize(normal+chipDirection-normal*dot(normal,chipDirection));
  `);
 };
 const margin=new T.Mesh(g,material);margin.receiveShadow=true; margin.name='Pitted capstones, shell drifts and drowned bronzes';
 root.add(margin);
}

function createFloor(root,world,variant){
 const [l,h,m,f,n,symbol]=cols[world],U=value=>({value}),color=i=>U(new T.Color(i));
 const uniforms={
  lo:color(l),hi:color(h),metal:color(m),flare:color(f),lightTint:color(0xffffff),
  spot:U(new T.Vector2()),N:U(n),decor:U(.8),t:U(0),phase:U(0),burst:U(0),
  hover:U(0),selecting:U(0),brightness:U(1),folio:U(variant),variation:U(variant),strata:U(bedrock())
 };
 const material=new T.ShaderMaterial({
  name:'AgoraRitualStone',uniforms,defines:{[symbol]:1},vertexShader:vert,fragmentShader:frag
 });
 const field=new T.InstancedMesh(tile(),material,56);
 const matrix=new T.Matrix4();
 for(let r=0;r<8;r++)for(let c=0;c<7;c++){
  const height=-.003-.006*Math.abs(Math.sin((r*7+c)*8.76));
  field.setMatrixAt(r*7+c,matrix.makeTranslation(c-3,height,tileZ(r)));
 }
 root.add(field);
 const crossing=new T.InstancedMesh(tile(3.495,.244),material,1);
 crossing.setMatrixAt(0,matrix.makeTranslation(0,-.02,0));root.add(crossing);

 const stone=new T.MeshStandardMaterial({color:l,roughness:.87,metalness:.083});
 const bronze=new T.MeshStandardMaterial({color:new T.Color(m).multiplyScalar(.53),metalness:.65,roughness:.55});
 const grave=new T.MeshStandardMaterial({color:new T.Color(h).multiplyScalar(.41),roughness:.76,metalness:.29});
 const parts=[[],[],[]];
 function slab(i,x,y,z,w,H,D,angle=0){
  parts[i].push(new T.BoxGeometry(w,H,D).rotateY(angle).translate(x,y,z));
 }
 function peg(i,x,y,z,r){
  parts[i].push(new T.CylinderGeometry(r*.81,r,.024,6).translate(x,y,z));
 }
 if(world==='trench')sunkenMargin(root,variant,uniforms);

 // Break the slabs from the outer files inward, then restore the mesh
 // byte-for-byte for replay or a return to the saved match.
 const laid=field.instanceMatrix.array.slice(),model=new T.Object3D();
 let fracture=0;
 function buckle(amount){
  if(amount===fracture)return;
  fracture=amount;
  crossing.visible=amount<.47;
  if(!amount)field.instanceMatrix.array.set(laid);
  else for(let i=0;i<56;i++){
   const x=i%7-3,z=tileZ(Math.floor(i/7)),side=Math.sign(x||Math.sin(i));
   const stagger=.47-.11*Math.abs(x)-.023*Math.abs(z)+.054*Math.cos(13*i);
   const f=T.MathUtils.smoothstep(amount,stagger,1);
   const ridge=Math.sin(i*4.915+1.1);
   const settled=T.MathUtils.smoothstep(f,.42,1);
   const arc=4*f*(1-f);
   const heap=f*(.28+.52*(1-Math.abs(x)/3)+.21*ridge)+.52*settled*(1+Math.sin(16.47*i));
   model.position.set(x*(1-.41*f)+f*ridge*.24,laid[i*16+13]+heap+arc*(1.62+.85*ridge+.27*Math.abs(x)),z*(1.-.361*f)+.51*ridge*f);
   model.rotation.set(f*(.56*Math.sign(z)+1.73*ridge),f*1.37*Math.cos(8.43*i),-side*f*(1.33+.52*ridge));
   model.updateMatrix();field.setMatrixAt(i,model.matrix);
  }
  field.instanceMatrix.needsUpdate=true;
 }
 return {react:aftermath(root,world,uniforms),tick(t,p,b,d,brightness,tint,stage=0,collapse=0){
  if(world==='trench')buckle(collapse);
  uniforms.t.value=t;uniforms.phase.value=p;uniforms.burst.value=b;uniforms.decor.value=d;
  uniforms.brightness.value=brightness;uniforms.lightTint.value.copy(tint);uniforms.folio.value=variant+stage;
 },highlight(cell,selecting){
  uniforms.selecting.value=selecting?1:0;uniforms.hover.value=cell?1:0;
  if(cell)uniforms.spot.value.set(cell.c-3,tileZ(cell.r));
 }};
}

return {tileZ,createFloor};})();

const {carver,monument}=(()=>{








// The three monuments of Thalassopolis. All dimensions are in floor tiles.

const {sin,cos,PI,pow,abs,exp,sqrt,min,max}=Math,TAU=PI*2;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const C=n=>new T.Color(n),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
function node(parent,x=0,y=0,z=0){let n=new T.Group();parent.add(n);n.position.set(x,y,z);return n}
// A continuous moving frame along each carved bead, rib, finger and strand.
// Write one indexed mesh per finish, including the sweeps' baked concave shading.
function carver(parent,mat){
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
 const qualityN=[38,61,76,94][quality],curl=(a)=>exp(-a*a);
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

 mesh.geometry.setAttribute('restStone',mesh.geometry.attributes.position.clone());
 const fracture=createFault({...context,quality:quality===1?0:quality});
 fracture(1,true);
 const drapery=createVestments({...context,quality:quality===1?0:quality});
 return {head,ash,drapery};
}

// Radial voussoirs set off the recess. Gilt leaf bosses survive in the deep mouldings.
function reliquary(frame,quality,variant,R){
 const M=carver(frame),B=carver(frame,new T.MeshStandardMaterial({roughness:.44,metalness:.55,side:T.DoubleSide,vertexColors:true}));
 // Sections through the battered doorway. Local coordinates follow the
 // two-centred arch, then descend tangentially along each jamb. Keystones
 // bear real end faces, recessed joints, projecting fillets and hollow ovolos.
 const orders=[
 [1.428,-.676,.18],[1.428,-.016,.41],[1.453,.066,.57],[1.47,.143,.83],
 [1.496,.171,1],[1.529,.163,.92],[1.564,.13,.69],[1.575,.073,.34],
 [1.613,.077,.33],[1.63,.133,.69],[1.646,.174,.82],[1.66,.186,.96],
 [1.672,.146,.61],[1.694,.129,.56],[1.755,.118,.51],[1.798,.14,.73],
 [1.827,.176,.82],[1.836,.211,.94],[1.862,.239,1.04],[1.899,.23,.94],
 [1.919,.183,.63],[1.929,.126,.49],[1.95,.081,.33],[1.977,.047,.18],
 [2.018,.048,.22],[2.058,.104,.59],[2.07,.142,.86],[2.088,.158,.99],
 [2.149,.159,.94],[2.182,.133,.67],[2.189,.091,.56],[2.191,.036,.39],
 [2.231,.067,.64],[2.256,.087,.77],[2.306,.039,.94],[2.308,-.296,.31],
 [2.336,-.493,.23],[2.326,-.675,.19],[1.428,-.676,.18]];
 const arch=(d,w,t,z=0)=>[d*(t<0?w:w*(2*cos(t*PI/3)-1)),1.49+(t<0?3.1*t:1.68*w*sin(t*PI/3)),z];
 const rock=[0x565a55,0x595e5c,0x444e4a,0x3d4844,0x5c625b,0x4e5452,0x656962,0x4c524f].map(C);
 const lumps=quality?8:5;
 for(const d of [-1,1]){
  const spaces=[-.979,-.768,-.621,-.502,-.397,-.247,-.147,-.046,0];
  for(let i=1;i<=16;i++)spaces.push(i/16);
  for(let j=0;j<spaces.length-1;j++){
   const s=spaces[j],e=spaces[j+1],h=e-s;
   const trace=R()*57,split=R()*.019,gap=h*.012,lean=(R()-.51)*.018,slip=(R()-.5)*.04;
   const base=rock[Math.floor(R()*rock.length)];
   const k0=R()*.24+.78,broken=R()<.14;
   M.surface(orders.length-1,lumps+2,(u,v,i,l)=>{
     let [w,z,b]=orders[i];
     const edge=min(l,lumps+2-l),cap=edge===0;
     const p=clamp((l-1)/lumps),stripe=sin(trace+w*23+cos(w*32+1.6*p))+cos(49*p+33*w+trace);
     const chip=(edge<=1?.023:.002)*(.51+.5*stripe);
     let t=s+gap+(h-gap*2)*p+(p<.5?1:-1)*(edge===1?.0043:0);
     if(cap){b*=.13;z=-.497}
     else {
      const spall=broken&&w>2.013?.122*clamp((stripe+.42)*.762):0;
      z+=.0053*stripe+slip+lean*p-abs(chip)-spall;
      w+=.0038*stripe+.16*chip;
      if(edge===1)b*=.66;
      b*=.884+.116*stripe-spall*1.98;
     }
     const [x,y]=arch(d,w,t,z);
     return [x,y,z,base,b*k0];
   });
   // Gilding has peeled away along the path of the current.
   if(R()>.32){
    const start=R()*.36,stop=.64+R()*.36,path=[];
    for(let k=0;k<=8;k++)path.push(arch(d,1.656,s+h*(start+(stop-start)*k/8),.187+slip+.006*cos(k*1.368+trace)));
    B.tube(path,[.001,.007,.012,.012,.011,.012,.012,.006,.001],0x94825a,5);
   }
  }
  // A shallow recess houses a cycle of leaf bosses. Carve individual
  // veins into the lobes, with several missing after the collapse.
  for(let j=-26;j<52;j++){
   const t=(j+.49)/52,w=1.736,rad=.81+R()*.33,z=.143+R()*.007;
   if(R()<.27)continue;
   const oxide=R()<.57?0x7c775c:0x5b6257;
   for(let leaf=-1;leaf<=1;leaf+=2){
    const color=C(oxide);
    M.surface(quality?5:3,quality?5:3,(u,v)=>{
     const a=(u-.5)*2,f=sqrt(max(.002,sin(PI*v))),k=abs(a);
     const [x,y]=arch(d,w+leaf*(f*rad*.026*(1+a*.72)+v*.011),t+(v-.5)*.0166*rad,0);
     return [x,y,z+.045*f*(1-k*.53+exp(-a*a*87)*.38),color,.29+.64*f*(1-k*.32)];
    });
   }
  }
  // Tapered shafts on stepped plinths. Broken crosses expose the stone
  // core of the pinnacles rather than ending every column in a point.
  for(let k=0;k<4;k++){
   const x=d*(2.42+.266*k),z=-.61+.17*sin(k),h=2.14+1.54*cos(k*.98)+(R()-.26)*.93;
   const radius=.17+.045*R(),rubble=R()<.53;
   const rings=[[-.98,1.42],[-.42,1.1],[-.4,1.22],[-.32,1.22],[-.31,1.11],[.03,1.08],
    [.08,1.21],[.154,1.21],[.2,1],[h*.45,.96],[h-.46,.93],[h-.42,1.21],[h-.386,1.38],[h-.346,1.28],[h-.325,1.05],[h-.23,1.17],[h-.16,1.23],[h-.09,1.27],[h-.055,1.31],[h-.005,1.33],[h+.023,.94],[h+.052,.98],[h+.082,.95],[h+.194,.89],[h+.38,rubble?.84:.68],[h+(rubble?.46:.78),rubble?.54:.21],[h+(rubble?.46:.865),.003]];
   const c=rock[Math.floor(R()*rock.length)],lean=.04+R()*.113;
   M.surface(quality?24:12,rings.length-1,(u,v,i,l)=>{
    const a=u*TAU,[y,r]=rings[l],flute=.5+.5*cos(8*a+.4);
    const depth=r*radius*(.89+.124*flute+.025*sin(a*3+4*y));
    return [x+depth*sin(a)+lean*d*v,y+(rubble&&l>=23?.09:.006)*cos(4*a+8.9*v),z+depth*cos(a),c,(.62+.38*flute)*(l===11||l===14||l===20?.47:.85)];
   });
  }
 }
 const steps=carver(frame);
 for(let i=0;i<9;i++){
  const x=2.15+.083*i,y=-.115*i-.062,z=.804+.206*i;
  for(let k=-4;k<=4;k++){
   const start=x*(k-.5)/4.5,end=x*(k+.5)/4.5,lip=R()*.018,shade=rock[Math.floor(R()*rock.length)];
   const profile=[[-.252,-.143,.28],[-.191,.076,.48],[-.163,.081,.77],[.134,.079,.92],[.165,.062,1.11],[.166,.032,.62],[.146,.026,.36],[.143,-.021,.32],[.181,-.055,.62],[.159,-.19,.43]];
   steps.surface(7,profile.length-1,(u,v,j,l)=>{
    const [s,h,m]=profile[l],dent=.006*sin(1.3*j+12*l+k);
    return [start+(end-start-.009)*u,y+h+lip+dent-(j===0||j===7?.016:0),z+s+dent,shade,m*(j===0||j===7?.55:1)];
   });
  }
 }

 steps.bake('Threshold');M.bake('Nine orders of cut stone');B.bake('Verdigris and brass');
}
function monument(root,variant,quality,R){
 const shrine=node(root,0,-.54,-6.76),frame=node(shrine),idol=node(shrine);
 const {head,ash,drapery}=portrait(idol,variant,Math.max(quality,1),R);
 
 if(variant===0)reliquary(frame,quality,variant,R);
 else {
  let M=carver(frame);
  if(variant===1){
   const crown=node(idol);crown.position.y=1.018;
   let tower=carver(crown);
   for(let i=0;i<17;i++){
    let a=i*TAU/17,x=.69*sin(a),z=.68*cos(a),h=.57+.82*R();
    tower.tube([[x,-.49,z],[x,.33,z],[x,.37,z],[x,h,z]],[.166,.108,.159,.002],0x4b5b54,7);
    for(let j of [-1,1])tower.tube([[x+j*.071,.023,z+.087],[x+j*.071,.47,z+.087],[x+j*.071,.74,z+.087]],[.027,.043,.003],silt,5);
   }
   tower.bake('The city of the crown');idol.rotation.z=-.57;idol.position.set(.38,1.31,0);idol.scale.setScalar(1.38)
  }else{
   idol.position.set(-.25,1.06,-.83);idol.scale.setScalar(1.46);idol.rotation.z=.22;idol.rotation.y=.96;
   for(let d of [-1,1])for(let i=0;i<8;i++){
    let z=-.36+i*1.148,h=4.05-i*.47,pts=[],rad=[];
    for(let k=0;k<=18;k++){
     let a=k/18;
     pts.push([d*(5.36+1.28*sin(a*PI)-1.05*a*a),-4+(h+4)*a,z-a*.73]);
     rad.push(.033+.285*pow(1-a,.53)+.09*exp(-((a-.77)**2)/.004));
    }
    M.tube(pts,rad,0xa8a186,10);
   }
   M.bake('Ribbed vault');
  }
 }
 // A deep blind interior, light caught in sea dust only at the threshold.
 const niche=new T.Mesh(new T.SphereGeometry(1,28,20),new T.MeshBasicMaterial({color:0x010406,fog:false}));
 niche.scale.set(variant?2.49:1.82,2.58,1.02);niche.position.set(0,1.55,variant===2?-2.74:-1.105);frame.add(niche);
 // A few offering bowls survive on the lowest tread. Tiny colonies of
 // lantern polyps emit a soft mineral amber at the waterline.
 const lamps=carver(frame,new T.MeshBasicMaterial({vertexColors:true})),cups=carver(frame,new T.MeshStandardMaterial({vertexColors:true,metalness:.48,roughness:.64,side:T.DoubleSide}));
 const profile=[[0,-.023,.21],[.64,-.024,.38],[.71,-.015,.71],[.64,-.004,.86],[.26,.012,.46],[.27,.028,.43],[.59,.053,.77],[.88,.117,.68],[.94,.16,.76],[1,.174,.9],[1,.192,.93],[.94,.198,1.18],[.888,.177,.65],[.806,.14,.41],[.642,.087,.29],[0,.081,.11]];
 for(const [x,y,z,r,count] of [[-1.53,.037,.877,.225,14],[-1.132,.03,.82,.116,4],[-1.95,-.078,1.046,.124,0],[1.95,.027,.878,.176,6],[1.71,.033,.726,.13,0]]){
   const c=C(0x93795a),brim=C(0xb8996d);
   cups.surface(quality?28:16,profile.length-1,(u,v,i,l)=>{
    const a=u*TAU,[radius,h,shade]=profile[l];
    return [x+r*radius*cos(a),y+h*r*4+.008*sin(5*a),z+radius*r*sin(a),l>8&&l<=11?brim:c,shade*(.61+.27*cos(11*a)+.11*cos(6*a+54*h))];
   });
   for(let i=0;i<count;i++){
    const a=i*2.38,w=r*.7*R(),X=x+w*sin(a),Y=y+.69*r,Z=z+w*cos(a),scale=.009+r*.036,h=.032+R()*.063;
    lamps.tube([[X,Y-.036,Z],[X,Y+.011,Z],[X+.004,Y+h,Z]],[scale*1.7,scale*.85,scale*.28],0xcf8951,5,.57);
    lamps.ball(X+.004,Y+h,Z,scale*.97,scale*1.22,scale*.91,i%2?0xe6ab72:0xffce83,6);
   }
 }
 cups.bake('Oxidised brass offerings');lamps.bake('Vigil');

 const glow=new T.PointLight(0xffac65,.68,3.7);glow.position.set(-1.48,.23,1.02);frame.add(glow);
 const side=new T.PointLight(0xcaf1ff,10,6.74);side.position.set(-2.42,3.91,2.32);frame.add(side);

 // Seal the face in its original sleeping pose. The veil and lamps share the current.
 head.position.set(.09,1.76,-.20);
 head.rotation.set(-.038,-.146,.083);
 head.name='Our Lady of the Undertow';
 return (t,p,burst,cam,event={},rise=0,decor=1)=>{
  drapery(t,0,0,decor);
  const pulse=sin(.88*t)+.57*cos(2.17*t)+.27*sin(3.61*t);
  glow.intensity=1.83+.184*pulse+burst*.27;
  side.position.z=2.65;side.color.setHex(0xd2f0eb);
  side.intensity=(13.3+1.52*sin(.28*t))*(1+1.03*T.MathUtils.smoothstep(cam.position.z,3,16));
  side.position.x=-2.43+.206*sin(t*.173);
 }
}

return {carver,monument};})();

const {trench}=(()=>{














// Thalassopolis • The Sundering Depths. Local space units are one board tile.
// The effigy and seven eyes follow Haven Isle's embedded Mariana scene.
// City blocks, reef, osseous arches and creature rigs are built in 3D.

const {PI,sin,cos,abs,max,min,sqrt}=Math, TAU=PI*2;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const up=V(0,1,0);
function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function addM(parent,geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);parent.add(m);return m;
}
function weave(parent,waterClock){

 const tags=new Map(),tmp=new T.Object3D(),c=new T.Color();
 function piece(k,color,x,y,z,sx,sy,sz,rot){
  let bin=tags.get(k);if(!bin){bin=[];tags.set(k,bin)}
  tmp.position.set(x,y,z);tmp.scale.set(sx,sy,sz);
  if(rot?.isQuaternion)tmp.quaternion.copy(rot);else tmp.rotation.set(...(rot||[0,0,0]));
  tmp.updateMatrix();bin.push([tmp.matrix.clone(),c.set(color).clone()]);
 }
 function lance(a,b,w,color,shape='cone'){
  const d=b.clone().sub(a),l=d.length();if(l<.0001)return;
  const p=a.clone().lerp(b,.5);piece(shape,color,p.x,p.y,p.z,w,l,w,new T.Quaternion().setFromUnitVectors(up,d.normalize()));
 }
 function bake(){
  const stone=new T.MeshStandardMaterial({flatShading:true,roughness:.78,metalness:.22});
  const lamp=new T.MeshBasicMaterial();
  // Cut through near pillars only where a real camera ray would hit the court.
  if(waterClock)for(const material of [stone,lamp]){
   material.onBeforeCompile=shader=>{
    shader.uniforms.seaTime=waterClock;
    shader.vertexShader='varying vec3 seaPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    seaPos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader='varying vec3 seaPos;uniform float seaTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(seaPos.y>0.02){
     vec2 proj=abs((seaPos.xz*cameraPosition.y-cameraPosition.xz*seaPos.y)/max(.005,cameraPosition.y-seaPos.y));
     if(proj.x<3.73 && proj.y<4.44)discard;
    }
    float hour=seaTime*.4;
    vec2 pp=seaPos.xz+.65*seaPos.y;
    float caustic=sin(4.7*pp.x+cos(3.3*pp.y+hour)+hour)+.56*cos(5.2*pp.y+sin(4.*pp.x-hour)+hour);
    float ripple=pow(max(0.,1.-abs(caustic)),5.);
    float shimmer=.057*ripple+.011+.015*cos(pp.x+hour);
    float height=smoothstep(-10.,0.,seaPos.y);
    float bands=sin(seaPos.y*28.41)*.5+.5;
    float seaGrain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    diffuseColor.rgb*=.48+.44*height+.15*bands+.15*seaGrain;
    diffuseColor.rgb+=vec3(.025,.12,.13)*shimmer*(.24+height);
    `);
   };
   material.customProgramCacheKey=()=> 'mariana-v3';
  }
  for(const [kind,list] of tags){
   const geo=kind==='cone'?new T.ConeGeometry(1,1,6):kind==='spire'?new T.CylinderGeometry(.62,1,1,8):
    kind==='pillar'?new T.CylinderGeometry(1,1,1,14):kind==='gem'?new T.OctahedronGeometry(1):
    kind==='rock'?new T.IcosahedronGeometry(1,1):kind==='torus'?new T.TorusGeometry(1,.065,5,12):new T.BoxGeometry(1,1,1);
   const mesh=new T.InstancedMesh(geo,['gem','lit'].includes(kind)?lamp:stone,list.length);
   list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
   parent.add(mesh);
  }
 }
 return {piece,lance,bake};
}
function trench({root,variant:v,quality:q,seed}){
 let s=seed+v*503;const R=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296),rnd=(a,b)=>a+(b-a)*R();
 const dark=0x1d2726,blue=0x283430,trim=0x8d784d,bone=0x948b74,moss=0x314643,green=0x719e92,dim=0x2c9497,silt=0x545950;
 const waterClock={value:0};const city=group(root),sculpt=weave(city,waterClock);
 const {piece:P,lance:L}=sculpt;
 const sunken=group(root);sunken.name='The sunken districts';
 const district={T,root:sunken,variant:v,quality:q,seed};
 const cityTick=buildCity({...district,stationary:root}),worship=monument(root,v,q,R);
 const corals=carver(city), polyps=carver(city,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.76}));
 const reef=[0xa49c86,0x878273,0x827662,0x95a6a1,0x815d47,0x526664];
 function fan(x,y,z,a,h,d,r,c,j){
  const next=[x+sin(a)*h*cos(r),y+h*cos(a),z+h*sin(a)*sin(r)+rnd(-.034,.034)];
  corals.tube([[x,y,z],next],[.105*h,.049*h],c,4);
  if(d){
   fan(...next,a+rnd(.11,.7),h*rnd(.64,.85),d-1,r+rnd(-.2,.2),c,j);
   fan(...next,a-rnd(.16,.56),h*rnd(.66,.84),d-1,r,c,j);
  }else if(R()<.09&&j%2)polyps.ball(...next,.008,.011,.009,0xa3cbbb,4);
 }
 for(let d of [-1,1])for(let i=0;i<(q?48:29);i++){
  const x=d*rnd(3.93,7.89),z=rnd(-6.17,6.05),y=rnd(-2.27,-.48)+.13*sin(2*x);
  P('rock',i%2?dark:blue,x,y-.33,z,rnd(.27,.75),.65,rnd(.41,1.15),[R(),R(),R()]);
  if(i%2===0){
   const h=rnd(.12,.41)*(v===1?1.41:1);
   fan(x,y,z,rnd(-.64,.64),h,q?5:4,R()*2,reef[i%5],i/2);
  }else for(let k=0;k<9;k++){
   const f=k*2.4,a=x+cos(f)*.36,b=z+sin(f)*.36,h=rnd(.12,.68),r=rnd(.028,.064),col=k%3?0x846039:0x485b48;
   corals.tube([[a,y,b],[a+.06*cos(f),y+h*.72,b],[a+.11*cos(f),y+h,b],[a+.12*cos(f),y+h+.02,b],[a+.11*cos(f),y+h*.91,b]],[r*.61,r*.95,r,r*.91,r*.72],col,7);
  }
 }
 for(let d of [-1,1]){
   for(let i=0;i<34;i++){
     let z=-4.38+i*.256,x=3.85*d,top=-.24+rnd(-.12,.08);
     P('box',i%3?dark:blue,x,top-.47,z,rnd(.53,.85),.98,.25,[.032*R(),.061*R(),.11*R()]);
     if(i%3===0)P('rock',i%4?blue:silt,x,top,z,.31,.23,.44,[R(),R(),R()]);
     if(i%4===0)fan(x,top,z,.48*d,rnd(.08,.194),q?5:4,R()*.9,reef[i%5],i);
     if(i%5===0){
      for(let j=0;j<11;j++){
       const f=j*2.39,h=R()*.236+.1;
       corals.tube([[x,top,z],[x+.054*cos(f),top+h*.62,z+.065*sin(f)],[x+.143*cos(f),top+h,z+.154*sin(f)]],[.021,.017,.0022],0x9f9987,4);
      }
     }
   }
   if(v===1)for(let j=0;j<9;j++){
    let x=d*(4.8+.59*R()),z=-7+j*1.53,h=R()*2.37-.29;
    P('pillar',moss,x,-3,z,.365,6+h,.365,[.106,.02,d*.05]);
    for(let i=0;i<22;i++){
     let a=i*2.39;P('rock',reef[i%6],x+.2*sin(a),h*.5+i*.033,z+.22*cos(a),.42,.05,.35,[rnd(-.3,.3),a,.22])
    }
   }
 }
 corals.bake('Sponges, anemones and gorgonian fans');polyps.bake('Plankton in the fan tips');
  // Stony coral fans occupy pockets of the architecture and grow outwards
 // toward the current. Branching ratios diminish along each stem. Fine end
 // branches are 3D line segments and the thicker parts are tapered tubes.
 const twigs=[],colours=[],stems=carver(city,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.81,emissive:0x242219,emissiveIntensity:.22}));
 const dyes=[0x5d6963,0x8f876d,0x69604c,0x658178,0x655342];

 for(let d of [-1,1])for(let j=0;j<(q?19:11);j++){
   let X=d*(4.31+(j%3===2?.76:.064)+R()*.22),Y=-.45-.21*R(),Z=-4.6+9.27*(j+.3)/(q?19:11);
   const depth=(v===1?1.38:1)*(j%4===1?1.34:1),a=rnd(-.68,.68),tone=dyes[j%5];
   const seabed=V(X,Y,Z),front=V(d*cos(a),0,sin(a)),right=V(-d*sin(a),0,cos(a));
   function fork(origin,ang,len,i){
     let tip=origin.clone().addScaledVector(front,len*sin(ang)).addScaledVector(up,len*cos(ang)).addScaledVector(right,rnd(-.26,.26)*len);
     if(abs(tip.x)<3.91)tip.x=3.91*d;
     const elbow=origin.clone().lerp(tip,.52).addScaledVector(right,.065*len);
     if(i>=3)stems.tube([origin,elbow,tip],[len*.128,len*.09,len*.07],tone,5);
     else{
       twigs.push(...origin.toArray(),...tip.toArray());
       const colour=new T.Color(tone).multiplyScalar((.72+R()*.82)*(i===0?.78:1));
       colours.push(...colour.toArray(),...colour.toArray());
     }
     if(i<1)return;
     const heading=ang*.92+sin(X*Z+ang*12.)*.057;
     fork(tip,heading+rnd(.16,.57),len*rnd(.68,.86),i-1);
     fork(tip,heading-rnd(.18,.62),len*rnd(.67,.87),i-1);
     if(R()<.47)fork(elbow,heading+rnd(-.8,.8),len*.61,i-1);
   }
   fork(seabed,rnd(-.31,.66),rnd(.184,.34)*depth,q?5:4);
   if(j%3===1)for(let k=0;k<16;k++){
    const ang=k*2.399,r=.23+.23*R();
    stems.tube([[X,Y,Z],[X+.063*cos(ang),Y+r*.74,Z+.07*sin(ang)],[X+.18*cos(ang),Y+r*.89,Z+.18*sin(ang)],[X+.22*cos(ang),Y+r*.77,Z+.22*sin(ang)]],[.018,.014,.008,.001],0xaf9882,4);
   }
 }
 stems.bake('Ghost corals');
 const web=new T.BufferGeometry();
 web.setAttribute('position',new T.Float32BufferAttribute(twigs,3));
 web.setAttribute('color',new T.Float32BufferAttribute(colours,3));
 const lace=new T.LineSegments(web,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.49,depthWrite:false}));city.add(lace);

 for(let i=0;i<5;i++)P('box',i%2?0x2a3635:dark,0,-.54-i*.21,0,7.58-i*.11,.28,8.84-i*.07);
 P('spire',dark,0,-6.57,0,6.35,10.3,6.15);
 sculpt.bake();

 const options={T,root,variant:v,quality:q,seed};

 createDevotions(options);
 const fish=createFauna(options),ruin=createPressure(options);
 // The hand is constructed only if this arena reaches the end of the lobby.
 let titan,beast,shear,hand;
 function grasp(t,cam,decor,event){
  const d=event.drowning;
  if(!d){
   if(hand){hand.visible=false;shear(t,0);sunken.position.y=0}
   return;
  }
  if(!titan){
   titan=createTitan(options);shear=createShear(options);beast=createUndertaker(options);
   hand=root.getObjectByName('The Hand Beneath the City');
  }
  sunken.position.y=5*step(.27,.935,d.rise);
  titan(d.u*36,d.rise,false,cam,true,d.squeeze,d.depth);
  // Start below the field of view, including tall portrait screens.
  hand.position.y-=48*(1-step(.24,.405,d.u));
  hand.visible=d.dark<.99999;
  beast(d);
  shear(t,d.rise,false,decor,'grasp');
 }
 return(t,p,burst,decor,cam,stage,event={kind:'none',power:0,u:0})=>{
  waterClock.value=t;
  grasp(t,cam,decor,event);
  worship(t,p,burst,cam,event,0,decor);
  cityTick(t,p,burst,decor,cam,event);
  const faunaEvent=event.drowning?{...event,guided:false,u:event.drowning.rise}:event;
  fish(t,p,burst,decor,cam,faunaEvent);ruin(t,p,burst,decor,cam,event);
 };
}

return {trench};})();

const {createWorld}=(()=>{











const worlds={
 trench:{name:'Mariana Trench',short:'Hadal',builder:trench,layout:'war',finish:'midnight',
   places:['The Sundering Depths','The Coral Nave','The Leviathan Vault'],weather:['Marine snow','Bubble vents','Black tide'],
   scene:[0x0c3343,0x06141a,0x02080e,0x799aaa,0xd8e7ec,0x8ad9ff],tone:['#97c3ba','#081114','#c2a776']},
};
const C=x=>new T.Color(x),U=value=>({value});
function dissolve(group){
 const resources=new Set();
 group.traverse(o=>{
  if(o.isInstancedMesh)resources.add(o);
  if(o.geometry)resources.add(o.geometry);
  for(const m of [o.material].flat()){
   if(!m)continue;resources.add(m);
   for(const v of Object.values(m))if(v?.isTexture)resources.add(v);
   for(const u of Object.values(m.uniforms||{}))if(u.value?.isTexture)resources.add(u.value);
  }
 });
 group.removeFromParent();
 resources.forEach(o=>o.dispose?.());
}
const noise=`
 float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float noise(vec3 p){
 vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 vec3 a=vec3(1,0,0),b=a.zxy,c=a.yzx;
 return mix(mix(mix(hash(i),hash(i+a),f.x),mix(hash(i+b),hash(i+a+b),f.x),f.y),
 mix(mix(hash(i+c),hash(i+a+c),f.x),mix(hash(i+c+b),hash(i+a+c+b),f.x),f.y),f.z);
 }
 float clouds(vec3 p){return noise(p)*.59+noise(p*2.31)*.24+noise(p*4.7)*.12+noise(p*11.1)*.05;}`;
function vault(group,id,env,quality){
 const aqua=id==='trench',sun=id==='imperial',space=id==='eclipse',moon=id==='sapphire';
 const uniforms={dawn:U(C(env[0])),topC:U(C(env[1])),low:U(C(env[2])),clock:U(0),amount:U(1),sunspot:U(0),light:U(C(env[4])),intensity:U(1)};
 const vert='varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
 // A finer submerged dome prevents gaps when the wide rolling lens
 // crosses the crown. It draws first, independent of the court depth.
 const shell=aqua?new T.SphereGeometry(90,120,72):new T.SphereGeometry(95,36,24);
 const sky=new T.Mesh(shell,new T.ShaderMaterial({side:T.BackSide,depthTest:!aqua,depthWrite:false,uniforms,vertexShader:vert,fragmentShader:`
 varying vec3 p;uniform float clock,amount,intensity;uniform vec3 dawn,topC,low;${noise}
 void main(){
 vec3 v=normalize(p);float cloud=clouds(v*5.+vec3(.015*clock,0.,0.));
 vec3 c=mix(low,dawn,smoothstep(-.85,-.21,v.y));
 c=mix(c,topC,smoothstep(-.15,.7,v.y));
 c*=.58+.82*cloud;
 ${space?'c+=(.005+.31*pow(cloud,4.))*vec3(.42,.26,.76)*smoothstep(.14,.58,cloud);':''}
 ${aqua?'c+=vec3(.013,.073,.097)*pow(cloud,1.62)*(.49+.64*smoothstep(-.22,.7,v.y));':''}
 gl_FragColor=vec4(c*intensity,1.);
 #include <colorspace_fragment>
 }`}));
 sky.renderOrder=-200;group.add(sky);
 let disc=null;
 if(moon||sun||space){
  const size=space?6.2:moon?3.62:4.1;
  disc=new T.Group();disc.name='Solar disc';disc.position.set(sun?-14:0,-9,-44);group.add(disc);
  const sphere=new T.Mesh(new T.SphereGeometry(size,64,32),new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:`
   varying vec3 p;uniform float clock,amount,sunspot;uniform vec3 light;${noise}
   void main(){
    vec3 h=normalize(p);float angle=clouds(h*4.+.043);
    float eclipse=1.-smoothstep(.925,.938,length(h.xy-vec2(2.1*(1.-sunspot),0.)));
    vec3 c=mix(light*(.5+.62*angle),vec3(.0012,.001,.004),eclipse);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`}));
  disc.add(sphere);
  const corona=new T.Mesh(new T.RingGeometry(size*.997,size*3.7,96,4),new T.ShaderMaterial({uniforms,vertexShader:vert,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fragmentShader:`
   varying vec3 p;uniform float clock,sunspot;uniform vec3 light;${noise}
   void main(){
    float d=max(0.,length(p.xy)/${size.toFixed(3)}-1.);
    float a=atan(p.y,p.x);float dust=clouds(vec3(normalize(p.xy)*7.,clock*.08+d*2.));
    vec2 unitP=normalize(p.xy);
    float plume=clouds(vec3(unitP*14.+.3*dust,clock*.074-d*.39));
    float ray=pow(smoothstep(.28,.78,plume),2.)*(1.+.43*cos(8.*a+3.*dust));
    ray+=.19*pow(.5+.5*sin(73.*a+14.*plume+.6*clock),3.);
    float alpha=exp(-d*15.)*(.46+dust)+exp(-d*3.99)*(.03+ray*.55+dust*.31);
    gl_FragColor=vec4(mix(light,vec3(1.,.58,.28),sunspot*.41),alpha);
    #include <colorspace_fragment>
   }`}));
  disc.add(corona);
 }
 if(space||moon){
  const stars=new T.BufferGeometry(),arr=new Float32Array((quality?2200:600)*3);
  for(let i=0;i<arr.length;i+=3){const a=i*2.399963,y=2*i/arr.length-1,b=77*Math.sqrt(1-y*y);arr.set([b*Math.cos(a),77*y,b*Math.sin(a)],i)}
  stars.setAttribute('position',new T.BufferAttribute(arr,3));
  const field=new T.Points(stars,new T.PointsMaterial({color:0xf1e6fc,size:.128,fog:false,transparent:true,opacity:space?.95:.52,depthWrite:false}));
  group.add(field);
 }
 return(t,p,cam,intensity)=>{
  sky.position.copy(cam.position);
  uniforms.clock.value=t;uniforms.intensity.value=intensity;
  uniforms.sunspot.value=space?1:moon?T.MathUtils.smoothstep(p,1.65,3):0;
  if(disc){
   const pitch=Math.atan2(cam.position.y,Math.hypot(cam.position.x,cam.position.z));
   const altitude=Math.min(1.24,pitch-.217/Math.max(.78,cam.zoom));
   disc.position.y=cam.position.y-(44+Math.hypot(cam.position.x,cam.position.z))*Math.tan(altitude)+Math.sin(t*.021)*.2;
   disc.lookAt(cam.position);
  }
 };
}
function weather(group,id,quality,seed){
 let s=seed;const rand=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
 let N=id==='trench'?[460,1250,1840,2650][quality]:[170,425,790,1130][quality];
 const geo=new T.BufferGeometry(),array=new Float32Array(N*3);
 for(let i=0;i<N;i++)array.set([rand()*23-11.5,rand()*15-7,rand()*21-13],i*3);
 geo.setAttribute('position',new T.BufferAttribute(array,3));
 const u={time:U(0),rate:U(1),alpha:U(1),hue:U(C(0xc4ecff)),size:U(1),rain:U(0)};
 const abyss=id==='trench';
 if(abyss)u.tide=U(new T.Vector4());
 const dust=new T.Points(geo,new T.ShaderMaterial({uniforms:u,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
 vertexShader:`uniform float time,rate,alpha,size,rain;varying float v;
 ${abyss?'uniform vec4 tide;':''}
 void main(){
  vec3 p=position;float n=fract(p.x*4.3758+p.y*7.71);
  p.y=mod(p.y+time*rate*(.4+.61*n),15.)-7.;
  ${abyss?`
  // Small eddies persist during slack water. Heavy flakes change course
  // a fraction later, so the drifting cloud never moves as one sheet.
  float eddy=sin(1.2*position.x+.37*time);
  float lag=.042+.061*n+.034*eddy;
  float travel=(tide.x-lag*tide.y)*(.85+.39*n)+tide.w*(4.65+1.79*n);
  p+=travel*vec3(-.51,.1,1.10);
  p.x+=.315*cos(time*.42+n*20.);
  p.z+=.326*eddy;`:`
  p.x+=1.16*cos(time*.42+n*20.)+rain*.15*p.y;
  p.z+=sin(time*.37+p.x*1.2);`}
  vec4 pt=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*pt;
  ${abyss?`
  float depth=max(1.,-pt.z);
  float centre=smoothstep(-4.5,3.4,p.y);
  float shaft=1.-smoothstep(.1,5.64,abs(p.x+.57*p.y+3.42));
  float fleck=fract(dot(position.xz,vec2(31.941,45.651)));
  float lens=1.-smoothstep(1.,5.5,depth);
  gl_PointSize=clamp((27.+68.*n*n)*size/depth,1.,5.)+lens*8.*fleck;
  v=(.15+.55*fleck*fleck+.35*centre)*alpha*mix(.45,1.45,shaft);
  v*=smoothstep(.21,1.26,depth)*(1.-smoothstep(12.,26.,depth));
  v*=.72+.28*sin(time*.61+position.x*33.);
  v*=1.-.82*lens;`:`
  gl_PointSize=clamp((39.+54.*n)*size/max(1.,-pt.z),1.,19.);
  v=(.47+.31*sin(time*.85+position.x*33.))*alpha*smoothstep(2.,9.,-pt.z)*(1.-smoothstep(19.,30.,-pt.z));`}
 }`,
 fragmentShader:`varying float v;uniform vec3 hue;uniform float rain;
 void main(){vec2 xy=gl_PointCoord-.5;xy.x*=1.+rain*7.;float f=1.-smoothstep(.03,.5,length(xy));
 gl_FragColor=vec4(hue,v*f);
 #include <colorspace_fragment>
 }`}));
 if(abyss)dust.name='Snow in the undertow';
 dust.frustumCulled=false;group.add(dust);
 const styles={
 'Marine snow':[0xb5d8d9,-.121,.61],'Bubble vents':[0x97fcff,.88,1.54],'Black tide':[0xb18858,.18,.74],
 Wisteria:[0xd8adf0,-.54,1.25],Snowfall:[0xe1faff,-1.56,.88],'Silver rain':[0xcad9fe,-6,2.75],
 'Falling ash':[0xc5a79a,-.32,.67],Cinders:[0xff6c35,.97,1.18],Thunder:[0xff9f76,.62,.76],
 Incense:[0xdfc388,.23,.57],'Golden dust':[0xfbaa35,-.44,.91],Petals:[0xf39bd5,-.85,1.35],
 Fireflies:[0xeaff91,.12,1.14],Rain:[0xabeeff,-5,2.6],'Falling leaves':[0xc6bb4a,-.5,1.52],
 'Book dust':[0xdeb77a,.19,.67],'Loose folios':[0xffcf82,-.83,1.12],Embers:[0xff9646,1,1.21],
 Starfall:[0xe4cdff,-1.5,.72],Aether:[0xb79bff,.24,1.1],'Meteor shower':[0xffbb6b,-4,2.82]};
 return(t,p,decor,setting,event)=>{
  const style=setting<0?worlds[id].weather[p<.93?0:p<2.67?1:2]:worlds[id].weather[setting];
  dust.visible=setting!==3&&decor>0;
  if(!dust.visible)return false;
  if(abyss){
   bottomCurrent(u.tide.value,t,event);
   if(event.drowning)t=event.drowning.u*36;
  }
  const [c,r,k]=styles[style];u.time.value=t;u.rate.value=r;u.size.value=k;u.rain.value=r<-3?1:0;u.alpha.value=decor*(id==="trench"?.37:.72);
  u.hue.value.set(c);geo.setDrawRange(0,Math.floor(N*decor));
  return style==='Thunder'&&Math.sin(t*.71)>.978;
 };
}
function createWorld(scene,s){
 const {world:id,variant,quality}=s,spec=worlds[id],palette=spec.scene;
 const group=new T.Group(),architecture=new T.Group(),seed=7123+414*variant;
 group.add(architecture);
 const floor=createFloor(group,id,variant),sky=vault(group,id,palette,quality),particles=weather(group,id,quality,seed);
 const mounted=new T.PerspectiveCamera();
 
 const animate=spec.builder({T,root:architecture,world:id,variant,quality,seed});
 const ambient=new T.HemisphereLight(palette[3],palette[2],1.5);
 const key=new T.DirectionalLight(palette[4],2.3);key.position.set(-5.9,8.1,3.7);
 const rim=new T.DirectionalLight(palette[5],2);rim.position.set(2.4,2.1,-5);
 const face=new T.DirectionalLight(0xf9f5dc,.43);face.position.set(.1,4,7);
 group.add(key,ambient,rim,face);
 if(id==='trench')group.add(key.target,rim.target,face.target);
 const lighting=connectLighting(scene,group,key,quality,id,architecture);
 scene.fog=new T.Fog(palette[0],16,48);
 scene.background=C(palette[1]);
 scene.add(group);
 const tint=[0xffc19c,0xfff9ed,0xcdc1ff,0x9bafe6].map(C);
 const dusk=C(palette[4]),mix=C(0xffffff),white=C(0xffffff),baseFog=C(palette[0]);
 let rain=null;
 return {court:group,floor,dispose(){key.shadow.dispose();dissolve(group)},tick(t,p,b,camera,settings,stage,ev={kind:"none",u:0,power:0}){
  const dive=ev.drowning||null;
  if(dive&&!rain)rain=createDownfall(T,group,quality);
  scene.userData.drowning=dive;scene.userData.shroud=rain?.shroud;
  rain?.frame(dive);
  group.position.y=dive?-dive.depth:0;
  group.rotation.y=dive?.yaw||0;
  if(dive){
   // The court, city and creature descend together. Local behaviours
   // such as eye tracking still use the lens relative to the court.

   mounted.copy(camera,false);mounted.position.y+=dive.depth;
   // Camera-dependent LOD and sight lines are solved in court space.
   mounted.position.applyAxisAngle(group.up,-dive.yaw);
   mounted.rotateOnWorldAxis(group.up,-dive.yaw);
   mounted.updateMatrixWorld();camera=mounted;
  }
  const rise=dive?step(.27,.935,dive.rise):0;
  scene.userData.courtRise=rise;
  lighting(t,ev,rise);
  const d=settings.decor,light=settings.light;
  const shadow=id==='trench'?ev.power*(ev.kind==='eclipse'?.52:ev.kind==='passing'?.37:ev.kind==='silence'?.28:ev.kind==='witness'?.09:0):0;
  const bright=(light<0?1:[1.13,1.47,.96,.69][light])*(1-shadow);
  face.intensity=.43+shadow*.52;
  const cloud=id==='sapphire'?.91+.09*Math.sin(t*.51):1;
  const flash=particles(t,p,d,settings.weather,ev)?Math.pow(.5+.5*Math.sin(t*28),4)*1.28:0;
  const fogOffset=Math.max(0,camera.position.length()-16.4);
  scene.fog.near=16.9+fogOffset;scene.fog.far=(id==='trench'?43:51)+fogOffset;
  scene.fog.color.copy(baseFog).multiplyScalar(bright*(1+.22*Math.sin(.11*t)));
  key.color.copy(dusk);if(light>=0)key.color.lerp(tint[light],.58);
  key.intensity=(id==='trench'?2.18:2.54)*bright*cloud+flash;rim.intensity=1.72+.45*b+flash;
  const drift=Math.sin(t*.27)*.6;key.position.x=-5.9+drift;
  ambient.intensity=(id==='trench'?.64:.83)*bright+.10*b;
  if(id==='trench'){
   // The key crosses the court from one side. Restrict the warm bounce
   // to the figures. Most of the architecture is lit across its edges.
   key.position.set(-7.57+.39*drift,10.1,2.28+.33*Math.sin(t*.136));
   key.intensity=(1.75+.146*rise)*bright;
   key.color.lerp(tint[0],.28*rise);
   rim.color.setHex(palette[5]).lerp(tint[0],rise*.29);
   ambient.intensity=.32*bright+.076*b;
   rim.position.set(3.61,3.64,-7.68);rim.intensity=(2.28+.49*rise)*bright+.20*b;
   face.position.set(1.7,1.52,5.8);face.color.setHex(0xa1b6b9);face.intensity=.18+shadow*.4;
   scene.fog.near=17.2+fogOffset;
   scene.fog.far=34.8+fogOffset;
   scene.fog.color.copy(baseFog).multiplyScalar((.84+.09*Math.sin(.11*t))*bright);
  }
  mix.copy(white);if(light>=0)mix.lerp(tint[light],.24);
  if(dive){
   // A bank of silt swallows the sky. Hold a little contrast on the
   // central stone after the last skylight has disappeared.
   const sea=1-.982*dive.cloak;
   scene.fog.color.multiplyScalar(sea);
   key.intensity*=1-.24*dive.cloak;
   face.intensity*=1-.75*dive.cloak;
   ambient.intensity*=1-.83*dive.cloak;
   rim.intensity*=1-.48*dive.cloak+.77*dive.glint;
  }
  sky(t,p,camera,dive?.reverse?0:bright*(1-.994*(dive?.cloak||0))+(id==='trench'&&ev.kind==='eclipse'?.27*ev.power:0));floor.tick(t,p,b,d,bright*cloud,mix,stage,dive?.crush||0);
  const troop=scene.children.find(g=>g!==group&&g.visible&&g.isGroup&&g.children.some(a=>a.userData.figure));floor.react(troop,t,p,quality,d);
  animate(t,p,b,d,camera,stage,ev);
 }};
}


return {createWorld};})();

const {createCinema}=(()=>{

// Two-stage photographic finish. Depth is sampled before adding any glow,
// so atmospheric shafts stop naturally at the first opaque surface.
const planeVS='varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}';
const U=value=>({value});
const pass=(uniforms,fragmentShader)=>{
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader:planeVS,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false}));
 mesh.frustumCulled=false;return mesh;
};
const extract=`
 varying vec2 coord;
 uniform sampler2D film;
 uniform vec2 pixel;
 vec3 sampleHot(vec2 p){
   vec3 a=texture2D(film,p).rgb;
   return a*smoothstep(.32,.97,max(max(a.r,a.g),a.b));
 }
 void main(){
  vec2 v=pixel*.88;
  vec3 l=sampleHot(coord+v)+sampleHot(coord-v)+sampleHot(coord+vec2(v.x,-v.y))+sampleHot(coord+vec2(-v.x,v.y));
  gl_FragColor=vec4(l*.25,1.);
 }`;
const grade=`
 varying vec2 coord;
 uniform sampler2D film,depthImage,heat;
 uniform vec2 pixel;
 uniform vec2 shadowFin;
 uniform float reveal;
 uniform vec4 drown,haunt;
 uniform vec3 pall;
 uniform float time,aqua,amount,planesNear,planesFar,deep,pressure,tide,ultra;
 uniform mat4 inverseLens,eye;
 uniform vec3 airTint;
 float lum(vec3 c){return dot(c,vec3(.226,.677,.097));}
 float field(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
 }
 float mist(vec2 p){
  vec2 f=fract(p),i=floor(p);
  f*=f*(3.-2.*f);
  return mix(mix(field(i),field(i+vec2(1.,0.)),f.x),mix(field(i+vec2(0.,1.)),field(i+1.),f.x),f.y);
 }
 float axial(float z){return planesNear*planesFar/(planesFar-z*(planesFar-planesNear));}
 // Cross-bilateral horizon samples preserve the fine silhouettes at the rear.
 float cavity(vec2 uv,float z){
  float occ=0.; vec2 d=vec2(.82,.56);
  for(int j=0;j<10;j++){
   d=mat2(-.737,.676,-.676,-.737)*d;
   float k=1.5+float(j)*.96;
   float h=axial(texture2D(depthImage,uv+(d*pixel)*k).x);
   float dz=z-h;
   occ+=smoothstep(.04,.059+k*.012,dz)*(1.-smoothstep(.18,1.23,dz));
  }
  return 1.-occ*.073;
 }
 vec3 soften(vec2 uv){
  vec2 r=3.*pixel;
  vec3 c=texture2D(heat,uv).rgb*.17;
  vec2 d=vec2(.84,.54);
  for(int j=0;j<12;j++){
   d=mat2(-.853,.522,-.522,-.853)*d;
   c+=texture2D(heat,uv+d*r*(.68+.38*float(j))).rgb*(.091-float(j)*.004);
  }
  return c;
 }
 float sheet(vec3 p){
  float s=p.x+.46*p.y+.27*p.z, k=p.z+.71*p.y;
  float b=sin(2.38*s+.28*sin(2.3*k+time*.09)+time*.13);
  float l=.48+.5*sin(s*.8+.29*sin(k*.91)+time*.104);
  return (.05+.42*pow(abs(b),10.)+.33*pow(abs(sin(6.3*s+.34*k+.21*time)),12.)+.72*l)*l;
 }
 // Scene depth is in floor-tile units. Blur only a guided shot, never a
 // tactical view. Keep foreground edges from bleeding through a rear object.
 uniform float focusD,sharpness;
 vec3 lensBlur(vec2 uv,float z,vec3 rgb,float jitter){
  float zf=max(1.,focusD);
  float farCoC=abs(1./zf-1./z);
  float radius=clamp((farCoC-.009)*.073,.0,.0086)*sharpness;
  if(radius<pixel.y*.47)return rgb;
  vec3 accum=rgb;float total=1.;
  vec2 p=vec2(cos(jitter*6.283),sin(jitter*6.283));
  for(int i=0;i<14;i++){
   p=mat2(-.737369,.675490,-.675490,-.737369)*p;
   vec2 v=uv+vec2(pixel.x/pixel.y,1.)*radius*p*sqrt((float(i)+.64)/14.);
   float z2=axial(texture2D(depthImage,v).x);
   float weight=1.-smoothstep(.18,.83,z-z2);
   total+=weight;
   accum+=texture2D(film,v).rgb*weight;
  }
  return mix(rgb,accum/total,smoothstep(.47,1.45,radius/pixel.y));
 }
 // Integrate a shaft through the basin from overhead. The density falls
 // off underneath the platform, and each broken band is stationary in the city.
 float submergedShaft(vec3 k){
  vec2 q=k.xz-vec2(-.57,.23)*k.y;
  float slot=q.x+.183*q.y;
  float slit=slot+.13*sin(.4*q.y+.073*time)+.16*sin(1.06*slot+.049*time);
  float distanceFromWing=abs(q.x-shadowFin.x+.24*q.y+.21*sin(q.y*1.83));
  float umbra=1.-shadowFin.y*(1.-smoothstep(1.,4.61,distanceFromWing))*.91;
  float broad=umbra*exp(-.034*(slit+3.42)*(slit+3.42));
  float ribbon=.38+.21*sin(1.88*slit+.08*time)+.18*sin(3.49*slit+.24*sin(q.y*.91)-.05*time);
  ribbon+=.052*sin(13.4*slit+.31*sin(3.81*slit+.14*q.y)+.12*time);
  float fall=smoothstep(-5.9,4.55,k.y);
  return (.23+.77*fall)*(.44+.56*fall)*(.079+.96*broad)*ribbon*ribbon;
 }
 vec3 immersion(vec3 rgb,vec3 pos,vec3 dir,float along,float shafts,float sceneBias,float edge){
  // Shorter travel over the board holds the colour of units and gold.
  float range=max(0.,along-sceneBias);
  float court=(1.-smoothstep(3.42,4.47,abs(pos.x)))*(1.-smoothstep(4.29,5.64,abs(pos.z)))*(1.-smoothstep(1.81,3.1,pos.y));
  float animal=tide*smoothstep(1.64,3.15,pos.y)*(1.-smoothstep(4.94,6.28,abs(pos.z)));
  float standoff=mix(1.,.51,court)*(1.-.48*animal);
  float farCity=smoothstep(8.7,22.,range);
  float nearArch=1.-smoothstep(2.2,5.5,length((pos-vec3(0.,1.,-6.55))*vec3(1.,1.,1.6)));
  float d=standoff*max(0.,range-2.)*(.36+.72*farCity)*(1.-.73*nearArch);
  float steeple=reveal*smoothstep(2.2,5.,pos.y)*(1.-smoothstep(24.,33.,range));
  float ridge=reveal*smoothstep(5.,12.,pos.y)*(1.-smoothstep(33.,36.,range));
  d*=1.-max(.35*steeple,.622*ridge);
  vec3 transmit=exp(-d*vec3(.138,.094,.076));
  // A ray with no surface encounter ends at the optical range of
  // the water. The sky mesh is only a boundary, not the scattering depth.
  float waterline=eye[3].y+dir.y*min(along,25.);
  float silty=smoothstep(-6.,.89,waterline);
  float top=pow(clamp(.47+.59*dir.y,.02,1.),2.);
  vec3 water=mix(vec3(.0010,.0059,.0095),vec3(.006,.040,.050),silty);
  water+=vec3(.028,.099,.121)*top*(.61+.39*cos(dir.x*4.4+.64));
  float drift=1.-exp(-d*.087);
  // The dim region behind the shrine picks up only a little forward scatter.
  vec3 veil=water*drift*(.89-.31*tide);
  // A break in the ceiling diffuses light into the distant water.
  // The space between individual fingers stays luminous as they close.
  float aperture=exp(-3.82*(dir.x+.107)*(dir.x+.107))*smoothstep(-.08,.52,dir.y);
  aperture*=smoothstep(35.,49.,length(pos-eye[3].xyz))*reveal;
  veil+=vec3(.105,.247,.266)*aperture*(.92+.08*cos(21.*dir.x+dir.y*5.));
  vec3 beam=vec3(.128,.294,.312)*shafts*(1.-.62*tide)*(.58+.42*silty)*(1.-.34*nearArch);
  rgb=rgb*transmit+veil+beam;
  rgb=mix(rgb,rgb*vec3(.78,.895,1.035),.27+.23*farCity);
  rgb*=mix(1.,.84,edge);
  return rgb;
 }

 void main(){
  vec2 edge=coord-.5;
  float fringe=smoothstep(.21,.64,length(edge));
  vec2 uv=coord+edge*fringe*pressure*(.006*sin(length(edge)*25.-time*2.1)+.004*sin(time*2.9));
  uv+=pressure*.00085*fringe*vec2(sin(32.*uv.y+time),cos(41.*uv.x-time));
  // Two waves cross the lens. The second starts only after the lights go out.
  float surge=haunt.z+.55*drown.z+.39*haunt.y;
  float foldA=0.,foldB=0.;
  if(surge>.02){
   float clock=pall.z*36.;
   foldA=.63*sin(22.*edge.x+clock*7.5-2.3*sin(edge.y*17.+12.*clock))+sin(-12.*edge.y+clock*15.+edge.x*9.);
   foldB=sin(edge.x*17.6+7.*clock+.72*sin(-28.*edge.y+6.*clock))+.36*cos(-29.*edge.y+clock*19.);
   uv+=vec2(.006*pixel.x/pixel.y*foldA,-.011*foldB)*(.46+dot(edge,edge))*surge;
   uv=clamp(uv,pixel,1.-pixel);
  }
  float d=texture2D(depthImage,uv).x,z=axial(d),grain=field(gl_FragCoord.xy);
  vec4 plate=texture2D(film,uv);
  vec3 a=plate.rgb;
  // A narrow edge filter takes the shimmer off wires and tracery.
  vec3 x1=texture2D(film,uv-vec2(pixel.x,0.)).rgb,x2=texture2D(film,uv+vec2(pixel.x,0.)).rgb;
  vec3 y1=texture2D(film,uv-vec2(0.,pixel.y)).rgb,y2=texture2D(film,uv+vec2(0.,pixel.y)).rgb;
  float m=lum(a);
  float h=abs(lum(x1)+lum(x2)-2.*m),v=abs(lum(y1)+lum(y2)-2.*m);
  // A short tangent search smooths steep edges on fine stonework. Blend
  // only between the local extrema so the gold rules remain sharp.
  float grad=max(h,v);
  if(grad>.023){
   vec2 slope=vec2(lum(y2)-lum(y1),lum(x1)-lum(x2));
   vec2 stepUV=pixel*slope/(.016+max(abs(slope.x),abs(slope.y)));
   vec3 along=.5*(texture2D(film,uv+stepUV*.67).rgb+texture2D(film,uv-stepUV*.67).rgb);
   vec3 crossEdge=.5*(h>v?y1+y2:x1+x2);
   a=mix(a,mix(crossEdge,along,.68),.47*smoothstep(.023,.18,grad));
  }
  if(aqua>.5&&focusD>0.)a=lensBlur(uv,z,a,grain);
  float occlusion=cavity(uv,z);
  a*=occlusion*(1.-.31*aqua*(1.-occlusion));
  vec4 viewP=inverseLens*vec4(uv*2.-1.,d*2.-1.,1.);
  vec3 wp=(eye*vec4(viewP.xyz/viewP.w,1.)).xyz;
  vec3 from=eye[3].xyz;vec3 course=wp-from;
  float lengthInAir=min(36.,length(course));vec3 dir=normalize(course);
  float shafts=0.;
  float setback=max(0.,length(from+vec3(0.,drown.w,0.))-10.3);
  float activeRay=aqua>.5?min(28.,lengthInAir)-.33*setback:lengthInAir;
  activeRay=max(.01,activeRay);
  if(amount>.01){
   int steps=ultra>.5?16:8;
   for(int j=0;j<16;j++){
    if(j>=steps) break;
    float ray=(float(j)+mix(grain,.5,.936*aqua))/float(steps)*activeRay;
    vec3 point=from+dir*ray;
    if(aqua>.5){
     shafts+=submergedShaft(point)*smoothstep(1.5,11.,ray)*exp(-.066*max(0.,ray-12.));
     continue;
    }
    float nearSide=smoothstep(7.,16.,ray)*smoothstep(.33,6.7,abs(point.x)+max(0.,-point.z-2.));
    shafts+=sheet(point)*nearSide*exp(-.084*max(0.,ray-13.));
   }
   if(aqua>.5)shafts*=activeRay*.139*amount/float(steps);
   else shafts*=8./float(steps)*lengthInAir*.0063*amount*(.95-.37*dir.x);
  }
  vec3 fog=mix(vec3(.11,.124,.158),vec3(.127,.27,.233),aqua);
  if(aqua<.5){
   // Coloured aerial perspective beyond the court. Keep luminous apertures
   // and the painted tile boundaries distinct in the air nearer the lens.
   float recede=smoothstep(13.,33.,lengthInAir-setback);
   float airborne=.38*recede*(1.-smoothstep(.14,.57,lum(a)));
   a=mix(a,airTint*.72,airborne);
   a+=fog*shafts*.83;
   a*=1.-.108*fringe;
  }
  else {
   // Keep the titan opaque through the distant blue water. Its separate
   // matte is written to alpha by the basalt material before this pass.
   float titan=reveal*(1.-smoothstep(.012,.052,abs(plate.a-.196)));
   vec3 deepStone=a*vec3(.82,.94,1.02)+vec3(.00056,.0025,.0031)+vec3(.014,.037,.046)*shafts;
   a=mix(immersion(a,wp,dir,lengthInAir,shafts,setback,fringe),deepStone,titan*.928);
  }
  vec3 glow=soften(uv);
  a+=glow*(.226+.21*deep)*(1.-.29*aqua);
  // A slate black point, gently compressed highlights, cooler shadows and
  // a warm shoulder on skin and brass. All calculations here are linear.
  float luminosity=lum(a);
  a=mix(vec3(luminosity),a,.89-.042*aqua);
  vec3 tone=mix(vec3(.93,.973,1.028),vec3(1.025,1.008,.971),smoothstep(.013,.37,luminosity));
  a*=tone*mix(vec3(1.),vec3(.76,.88,.94),tide*(.31+.69*fringe));
  a=max(a,vec3(0.));
  vec3 x=a*(1.15-.059*deep);
  a=pow(max(vec3(.00045),x*(1.11+x*.37)/(1.+x*.60+x*x*.458)),vec3(1.038));
  a+=vec3(.0008,.0014,.00155);
  if(aqua>.5){
   // Film toe. Preserve detail at the dark end and tighten bright scatter.
   a=max(vec3(0.),a-vec3(.0016,.0012,.0011));
   a=pow(a,vec3(1.071,1.052,1.043))*1.096+vec3(.00047,.00141,.00226);
  }
  gl_FragColor=vec4(a,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(grain-.5)*(.016-.005*aqua);
  // Short, broken slits of light catch the backs of the nails.
  // Keep a pool of light on the city using reconstructed world position.
  // The rest of the sea goes black well before the court disappears.
  if(drown.x>0.){
   float t=pall.z;
   vec3 p=wp+vec3(0.,drown.w,0.);
   float pool=1.-smoothstep(6.,24.,length(p*vec3(1.,.866,1.)));
   float outer=length(edge*vec2(1.85,1.68));
   float mouth=smoothstep(.0,.228,drown.x)*smoothstep(.47,1.128,outer+.541*drown.y+.041*sin(4.*edge.x-8.*edge.y+9.*t));
   float ribbon=edge.x-.28*edge.y+.41*sin(17.7*t)+.031*sin(22.*t-17.*edge.y);
   float windowLight=exp(-8.41*ribbon*ribbon);
   float slit=pall.y*(.33+.82*windowLight);
   float coal=smoothstep(.19,.70,lum(gl_FragColor.rgb));
   float grip=1.-smoothstep(.012,.052,abs(plate.a-.196));
   float light=mix(.066+1.03*pool+.39*slit+.37*coal,.075+1.58*slit+.25*pool,grip);
   float fade=1.-smoothstep(.707,1.,drown.x);
   float open=(1.-.71*drown.x)*(1.-mouth*(.63+.359*drown.y))*mix(1.,light,pall.x);
   open*=1.+.64*pool*smoothstep(.681,.709,t)*(1.-smoothstep(.765,.80,t));
   // A moving ceiling light reaches the hand through the collapsing towers.
   float wave=smoothstep(.49,.63,t)*(1.-smoothstep(.759,.785,t));
   open+=wave*(.081+.126*windowLight)*grip*(1.-.86*mouth);
   open+=.064*wave*pool;
   float dist=length(course);
   if(haunt.w>.5)open*=mix(1.25,1.87,grip);
   vec3 c=max(vec3(0.),gl_FragColor.rgb-(.0102+.0157*pall.x)*drown.x);
   c*=open*vec3(1.-.16*drown.x,1.,1.+.028*drown.x);
   c+=pall.x*pall.y*windowLight*(1.-.5*mouth)*vec3(.00745,.02078,.0251);
   if(haunt.w>.5){
    // Through the wrist. Backscatter increases with the free water
    // between the lens and each fold, even as the arm moves across it.
    c*=.75*(1.-smoothstep(39.,126.,z));
    if(haunt.x>0.){
     float rock=1.-smoothstep(.018,.052,abs(plate.a-.455));
     vec3 ink=mix(plate.rgb*12.92,1.055*pow(max(plate.rgb,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),plate.rgb));
     float now=(t-.787)/.103,sec=t*36.;
     vec2 v=vec2(edge.x*pixel.y/pixel.x,-edge.y-.026);
     float cloud=mist(v*4.+vec2(.1,-.81)*sec)*.66+mist(v*9.+vec2(.51,-.49)*sec)*.34;
     float band=v.x-.27*v.y-.23+.42*now+.075*cloud;
     float ray=.55+.28*sin(23.*band+4.1*cloud)+.18*cos(60.*band+3.*cloud);
     float fog=smoothstep(5.,69.,z);
     float beam=exp(-4.84*(v.y+.32)*(v.y+.32))*(.32+.68*exp(-17.64*band*band));
     float gas=(6.6+fog*(13.4+beam*87.*(.49+.51*ray)))*(.54+1.02*cloud);
     float vig=(1.-.86*smoothstep(.24,1.15,outer))*(1.-.18*smoothstep(0.,.38,v.y));
     vec3 rockLight=rock*ink*(.86+.33*cloud)+vec3(.51,.86,1.)*gas/255.;
     c=c*(1.-rock)+haunt.x*vig*(rockLight+(grain-.5)*.0118);
    }
   }
   if(haunt.y>0.){
    float lamp=(.49+.23*foldA+.11*foldB+.15*grain)*(.68+edge.y);
    c=mix(c,vec3(.62,.94,1.)*(.051+.094*lamp),haunt.y*(.967+.033*min(1.,abs(foldA))));
   }
   gl_FragColor.rgb=c*fade;
  }

 }`;
function createCinema(renderer){
 const size=new T.Vector2(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const main=new T.WebGLRenderTarget(4,4,{colorSpace:T.SRGBColorSpace});
 main.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);
 const hot=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
 const u={haunt:U(new T.Vector4()),pall:U(new T.Vector3()),drown:U(new T.Vector4()),reveal:U(0),shadowFin:U(new T.Vector2()),airTint:U(new T.Color()),focusD:U(0),sharpness:U(1),film:U(main.texture),depthImage:U(main.depthTexture),heat:U(hot.texture),pixel:U(new T.Vector2(1,1)),inverseLens:U(null),eye:U(null),time:U(0),planesNear:U(.08),planesFar:U(140),amount:U(1),aqua:U(0),deep:U(0),pressure:U(0),tide:U(0),ultra:U(0)};
 const bloom=pass({film:u.film,pixel:u.pixel},extract),print=pass(u,grade);
 let disabled=false;
 const draw=(scene,cam,t,s,ev={})=>{
  const pull=scene.userData.drowning;
  u.haunt.value.set(pull?.glimpse||0,pull?.foam||0,(pull?.first||0)+(pull?.last||0),Number(!!pull?.reverse));
  u.pall.value.set(pull?.cloak||0,pull?.glint||0,pull?.still ? .655 : (pull?.u||0));
  u.drown.value.set(pull?.dark||0,pull?.squeeze||0,pull?.velocity||0,pull?.depth||0);
  if(!s.quality||disabled||!renderer.setRenderTarget){
   if(scene.userData.shroud)scene.userData.shroud.visible=!!pull?.dark;
   renderer.render(scene,cam);
   scene.userData.shroud?.userData.drawFoam?.(renderer,cam);
   return;
  }
  if(scene.userData.shroud)scene.userData.shroud.visible=false;
  renderer.getDrawingBufferSize(size);
  const w=Math.max(2,size.x),h=Math.max(2,size.y);
  const resized=main.width!==w||main.height!==h;
  if(resized){
   main.setSize(w,h);hot.setSize(Math.ceil(w/3),Math.ceil(h/3));u.pixel.value.set(1/w,1/h);
  }
  u.inverseLens.value=cam.projectionMatrixInverse;u.eye.value=cam.matrixWorld;
  u.reveal.value=ev.kind==='grasp'?T.MathUtils.smoothstep(ev.u,.094,.348):
   ev.kind==='ascension'?T.MathUtils.smoothstep(ev.u,.03,.49):scene.userData.courtRise||0;
  u.shadowFin.value.set(ev.kind==='eclipse'?11.-22.*ev.u:(ev.u||0)*20.-10.,ev.kind==='eclipse'?ev.power:ev.kind==='passing'?.61*ev.power:0);
  u.pressure.value=ev.still?0:(ev.power||0)*(ev.kind==='pressure'?1:ev.kind==='inhalation'?.37:ev.kind==='tolling'||ev.kind==='ascension'?.29:0);
  if(!ev.still&&pull){
   const shock=(at,w)=>Math.exp(-Math.pow((ev.u-at)/w,2));
   u.pressure.value=.32*shock(.244,.013)+.64*shock(.441,.015)+1.75*shock(.685,.009)+.75*pull.velocity+1.75*shock(.894,.011);
  }
  u.tide.value=ev.kind==='passing'||ev.kind==='silence'?ev.power:ev.kind==='eclipse'?.42*ev.power:0;
  u.ultra.value=Number(s.quality===3);
  u.time.value=t;u.focusD.value=s.world==='trench'?cam.userData.focusD||0:0;
  u.sharpness.value=s.quality===1?.67:1;
  u.planesNear.value=cam.near;u.planesFar.value=cam.far;
  u.airTint.value.copy(scene.fog?.color||scene.background);
  u.aqua.value=Number(s.world==='trench');u.deep.value=Number(s.finish==='midnight');
  u.amount.value=s.decor*(s.world==='trench'?.84:s.world==='eclipse'?0:.29);
  try{
   renderer.setRenderTarget(main);
   if(resized&&renderer.getContext().checkFramebufferStatus(0x8D40)!==0x8CD5)throw Error('Depth target unavailable');
   renderer.render(scene,cam);
   renderer.setRenderTarget(hot);renderer.render(bloom,camera);
   renderer.setRenderTarget(null);renderer.render(print,camera);
   scene.userData.shroud?.userData.drawFoam?.(renderer,cam,main.texture);
  }catch(e){
   renderer.setRenderTarget(null);disabled=true;
   console.warn('Using direct lighting',e);
   if(scene.userData.shroud)scene.userData.shroud.visible=!!pull?.dark;
   renderer.render(scene,cam);
   scene.userData.shroud?.userData.drawFoam?.(renderer,cam);
  }
 }

 draw.dispose=()=>{main.dispose();hot.dispose();for(let m of [bloom,print]){m.material.dispose();m.geometry.dispose()}};
 return draw;
}
return {createCinema};})();
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.08,140);
 const config={world:'trench',variant:0,quality:q===2?1:0,decor:.95,weather:0,light:-1,finish:'midnight'};
 const world=createWorld(scene,config),cinema=createCinema(renderer);
 const post={...config,quality:1},ev={kind:'none',u:0,power:0};
 const {sin,cos,PI,hypot,max,min,atan}=Math,cl=x=>min(1,max(x,0));
 const smooth=(x)=>{let a=cl(x);return a*a*(3-2*a)};
 const mix=(a,b,t)=>a+(b-a)*t;
 // A continuous camera departure from the player's perspective. The
 // end sequence lasts 10.8 seconds, including the last half second of black.
 function finalLens(age,aspect){
  const seconds=14.5,u=cl(.24+age/seconds);
  const v=plunge(u),ease=step(0,1.95,age);
  const surface=step(0,1.55,age);
  v.rise*=step(.24,.407,u);v.cloak*=surface;v.dark*=surface;v.glint*=surface;
  const narrow=cl((1.43-aspect)/.98);
  let x,y,z,a,b,c,f,roll=0;
   // Stay on the wrist side of the court, facing into the fingers.
   // The lens rises well clear of the fingers before the palm turns.
   // During the fall the distant water is the only stable horizon.
   const s=u;
   const k=step(.074,.333,s);
   const back=step(.306,.574,s),crane=step(.512,.728,s);
   const approach=step(.716,.788,s),drag=v.hook*(1.-step(.697,.726,s));
   x=1.48*(1.-k)-1.42*k+2.4*back-5.55*crane+1.74*approach;
   y=1.61+3.43*k+8.2*back+59.7*crane-11.3*approach+18.6*drag;
   z=(-1.61)*(1.-k)+12.2*k+16.9*back-4.12*crane-6.3*approach+narrow*1.32*(1.-k);
   a=.07-.39*k+.62*back-.31*crane;
   b=1.32+2.14*k+1.17*back-1.47*crane-1.66*approach+13.6*drag;
   c=-6.11-.35*k+4.85*back+1.36*crane;
   f=(31.5+14*narrow)*(1.-k)+(52.-3.75*back+1.28*crane-3.*approach)*k;
   // Tall screens keep a close crop on the city. No zooming out to
   // include the owner's silhouette, even on a very tall screen.
   const fit=Math.max(0,Math.min(1.96,1.1/Math.max(.32,aspect)-1));
   const dolly=fit*.14*k;
   x+=(x-a)*dolly;y+=(y-b)*dolly;z+=(z-c)*dolly;
   f+=k*(Math.atan(Math.tan(f*Math.PI/360)*(1.+fit*.586)/(1.+dolly))*360/Math.PI-f);
   // Orbit with the shelf above the gap between the ring and middle
   // finger. Let the suspended camera bank around its optical axis as
   // it is dragged down, leaving the city visible until the knuckles fold.
   // On the second rush the lens falls between two knuckles. The reverse
   // angle is cut at peak foam, facing from the shards back up the wrist.
   if(v.reverse){
    // Local coordinates run from the wrist into a narrow canyon.
    // The current overtakes the camera. Bank into the first curl, then
    // lift under the next mass before the last rush of air hits.
    const w=Math.min(1.2,(u-.787)/.103),k=v.snatch;
    const X=1.73*Math.cos(4.8*w)-.53+.9*k;
    const Y=10.36-1.28*Math.sin(w*5.7)+1.3*w-5.8*k;
    const Z=4.1+34.4*w+2.3*w*w+3.1*k;
    const hx=-.157+.20*Math.sin(5.3*w-.41)+.086*w;
    const hy=-.199+.355*step(.02,.47,w)+.071*Math.sin(8.1*w)-.49*k;
    const C=Math.cos(.385),S=Math.sin(.385);
    x=4.52*(C*X-S*Z)-.17;
    y=4.52*Y+(-10.892+.56*v.squeeze)*(4.52/3.16);
    z=4.52*(S*X+C*Z)-.4;
    a=x+18*(C*hx-S);b=y+18*hy;c=z+18*(S*hx+C);
    f=65.+16*narrow-7.*step(.76,.88,u)+13*k;
   }
   const co=Math.cos(v.yaw),si=Math.sin(v.yaw);
   [x,z]=[co*x+si*z,co*z-si*x];
   [a,c]=[co*a+si*c,co*c-si*a];
   {
    roll=-v.yaw-.064*back+.187*crane+.11*drag+.72*approach+.023*v.velocity*Math.sin(96*s);
    if(v.reverse)roll=-.295+.535*step(.78,.852,u)-.402*step(.843,.904,u)-1.16*step(.887,.939,u);
    x+=v.velocity*(.46*Math.sin(131*s)+.088*Math.sin(269*s));
   }

  const offset=cam.view?.enabled?cam.view.offsetY:0;
  cam.position.lerp(new T.Vector3(x,y-v.depth,z),ease);
  cam.lookAt(a*ease,(b-v.depth)*ease,c*ease);
  if(roll)cam.rotateZ(roll*ease);
  cam.fov=mix(cam.fov,f,ease);
  cam.far=mix(140,1100,ease);
  cam.userData.focusD=v.reverse?0:Math.hypot(x-a,y-b,z-c)+3.87;
  if(ease<1)cam.setViewOffset(1000*aspect,1000,0,offset*(1-ease),1000*aspect,1000);
  else cam.clearViewOffset();
  for(const [hit,weight] of [[.437,.78],[.68,6.9],[.7,4.2],[.726,2.65],[.753,2.8],[.782,3.4],[.89,6.4],[.906,5.5]]){
   const s=(u-hit)*seconds;
   if(s<0||s>2.6||(hit<.787&&u>.803))continue;
   const strength=weight*smooth(s/.032)*Math.exp(-2.5*s)*(seconds<20?.79:1);
   cam.position.x+=strength*.102*Math.sin(32*s);
   cam.position.y+=strength*(.158*Math.sin(37*s)+.092*Math.sin(12*s));
   cam.position.z+=strength*.197*Math.sin(19*s);
   cam.rotateZ(.016*strength*Math.sin(22*s));
   cam.rotateX(.009*strength*(Math.sin(31*s)+.53*Math.cos(56*s)));
   cam.rotateY(.007*strength*(Math.sin(40*s)+.48*Math.sin(23*s)));
  }

  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  return {kind:'grasp',u,power:surface,guided:true,drowning:v};
 }
 function frame(t,dt,aspect,impact=3,finalAge=-1,lens=null){
  cam.far=140;cam.userData.focusD=0;
  const u=cl(impact/3);
  const narrow=1-smooth((aspect-.65)/.57),pitch=(27.5+11.5*narrow)*PI/180;
  const r=17.8,zTarget=r*cos(pitch),yTarget=r*sin(pitch);
  const h0=4.36*sin(pitch)/(r-4.36*cos(pitch));
  const h1=(6.6*sin(pitch)+2.44*cos(pitch))/(r+6.6*cos(pitch)-2.44*sin(pitch));
  const fit=max((h1+h0)/1.548,3.72/(aspect*(r-4.31*cos(pitch)-1.17*sin(pitch))*.953));
  const center=(h1-h0)*.5;
  const a=smooth(u/.276),b=smooth((u-.214)/.786),c=smooth((u-.236)/.764);
  const x=mix(mix(-1.17,.46,a),0,b);
  const y=mix(mix(9.01,1.82,a),yTarget,b);
  const z=mix(mix(6.74,-.84,a),zTarget,b);
  const targetY=mix(mix(.24,1.235,a),0,b),targetZ=mix(mix(-1.37,-6.5,a),0,b);
  cam.position.set(x,y,z);cam.lookAt(0,targetY,targetZ);
  cam.rotateZ(-.089*(1.-a)+.026*sin(PI*b));
  const kick=Math.exp(-impact*4.3);
  cam.rotateZ(.079*kick*sin(47.*impact));
  cam.position.x+=kick*.29*sin(52.*impact);
  cam.position.y+=kick*.33*cos(61.*impact);
  cam.clearViewOffset();cam.aspect=aspect;cam.zoom=1;
  cam.fov=2*atan(mix(mix(max(.529,.51/aspect),max(.255,.212/aspect),a),fit,c))*180/PI;
  cam.setViewOffset(1000*aspect,1000,0,-1000*center/(2*fit)*c,1000*aspect,1000);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  const event=finalAge<0?ev:finalLens(finalAge,aspect);
  if(lens)lens(cam);
  world.tick(t,0,0,cam,config,1,event);
  cinema(scene,cam,t,post,event);
 }
 return {scene,cam,frame,court:world.court,floor:world.floor,dispose(){world.dispose();cinema.dispose()}};
}
