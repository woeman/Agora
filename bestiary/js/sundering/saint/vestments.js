// Strand groups for the underwater funeral effigy. Geometry and outlet
// coordinates are in the sculpture's own frame. Water moves the loose ends,
// while the roots stay on the temples even when the head turns.
export function createVestments({T,head,mesh,sockets,lids,quality=1}){
 const {sin,cos,PI,min,max,exp,abs,pow}=Math,tau=2*PI,q=min(3,max(0,quality|0));
 let seed=19346117;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),C=v=>new T.Color(v);
 const sat=x=>max(0,min(1,x)),ease=x=>sat(x)*sat(x)*(3-2*sat(x));
 const U=value=>({value}),uniforms={hour:U(0),breath:U(0),waking:U(0),strength:U(1)};
 const wakeVS=`
  uniform float hour,breath,waking,strength;
  attribute vec3 pigment,detail;
  varying vec3 dye,fold,dir,nrm,worldP;
  vec3 drifting(vec3 p,float u,float weight,float phase){
   float side=sign(p.x),pull=breath*weight;
   float lift=u*u*(1.3-.3*u),shiver=hour*.691+.76*side-.13*p.y;
   float tide=sin(shiver-u*4.+cos(p.z*3.12+.52*hour));
   float slack=sin(1.29*shiver-4.7*u+.38*phase);
   float bend=sin(shiver*.67-u*4.1+.9*phase);
   float tremor=sin(hour*1.62-8.5*u+phase*.17);
   float motion=(.62+.38*strength)*(.86+.31*waking);
   vec3 d=vec3((.087*tide+.061*slack+.037*bend)*weight,
     .062*slack+.037*tremor,.083*bend+.037*tide+.018*tremor)*motion;
   d+=vec3(-.316*side+.031*tremor,.157+.072*tide,.288+.099*bend)*pull;
   p+=lift*d;
   float ridge=.432+.126*smoothstep(-.56,.07,p.y);
   p.x=side*max(ridge,p.x*side);
   return p;
  }
 `;
 const finishVS=`
   nrm=normalMatrix*normal;
   dye=pigment;
   worldP=(modelMatrix*vec4(p,1.)).xyz;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
 const startFS=`
  uniform float hour,breath,waking,strength;
  varying vec3 dye,fold,dir,nrm,worldP;
  float hashCloth(vec2 s){
   vec3 v=fract(s.xyx*vec3(.1143,.1221,.1177));
   v+=dot(v,v.yzx+19.316);
   return fract((v.x+v.z)*v.y);
  }
  float salt(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hashCloth(i),hashCloth(i+vec2(1,0)),f.x),
    mix(hashCloth(i+vec2(0,1)),hashCloth(i+vec2(1)),f.x),f.y);
  }
  void main(){
   if(worldP.y>.0&&cameraPosition.y>worldP.y){
    vec2 cell=abs((worldP.xz*cameraPosition.y-cameraPosition.xz*worldP.y)/(cameraPosition.y-worldP.y));
    if(cell.x<3.72&&cell.y<4.39)discard;
   }
   vec3 eye=normalize(mat3(viewMatrix)*(cameraPosition-worldP));
   vec3 light=normalize(mat3(viewMatrix)*vec3(-.79,.77,.535));
   vec3 surf=normalize(nrm);
   if(dot(surf,eye)<0.)surf=-surf;
   float direct=max(0.,dot(surf,light));
   float rim=pow(max(0.,1.-abs(dot(surf,eye))),2.);
   vec3 lit=vec3(.095,.157,.183)+vec3(.59,.842,.976)*direct;
   vec3 amb=vec3(.0057,.025,.029);
   float haze=.81*smoothstep(12.,38.,distance(worldP,cameraPosition));
   vec3 rgb;float a=1.;
  `;
 const finishFS=`
   gl_FragColor=vec4(mix(rgb,amb,haze),a);
   #include <colorspace_fragment>
  }`;
 function material(vertexShader,fragmentShader,translucent=false){
  return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.DoubleSide,
    transparent:translucent,forceSinglePass:true,depthWrite:!translucent});
 }
 // One indexed buffer per finish, including the short fibres that come
 // free at the torn edges. Width and root-to-tip direction are independent.
 function geometry(){
  const position=[],pigment=[],detail=[],direction=[],index=[];
  function patch(w,h,generate,wrap=false,damaged=null){
   const offset=position.length/3,n=w+(wrap?0:1);
   for(let j=0;j<=h;j++){
    for(let i=0;i<n;i++){
     const [p,k,c,d,axis]=generate(i/w,j/h,i,j);
     position.push(p.x,p.y,p.z);pigment.push(k*c.r,k*c.g,k*c.b);
     detail.push(...d);
     if(axis)direction.push(axis.x,axis.y,axis.z);
     if(j===h||i===w||damaged?.(i,j))continue;
     const a=offset+j*n+i,b=i===n-1?a-i:a+1;
     index.push(a,b,a+n,b,b+n,a+n);
    }
   }
  }
  function install(name,mat){
   const g=new T.BufferGeometry();
   const attribute=(n,a)=>g.setAttribute(n,new T.Float32BufferAttribute(a,3));
   attribute('position',position);attribute('pigment',pigment);
   g.setAttribute('color',g.attributes.pigment);
   attribute('detail',detail);
   if(direction.length)attribute('spine',direction);
   g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
   g.boundingSphere.radius+=.85;
   const obj=new T.Mesh(g,mat);obj.name=name;head.add(obj);return obj;
  }
  return {patch,install};
 }
 const hair=geometry(),silk=geometry(),shells=geometry();
 const hairM=material(wakeVS+`
  attribute vec3 spine;
  varying vec2 kelp;
  void main(){
   vec3 p=drifting(position,detail.x,1.,detail.y);
   vec3 nextP=drifting(position+.054*spine,detail.x+.025,1.,detail.y);
   dir=normalMatrix*(nextP-p);
   fold=detail;
   kelp=vec2(smoothstep(.642,.962,position.z),smoothstep(.52,1.01,abs(position.x)));
`+finishVS,'varying vec2 kelp;\n'+startFS+`
   vec3 t=normalize(dir);
   vec3 h=normalize(light+eye);
   // Project the pigment across the width of each lock. The coordinate
   // closes on its back and follows the strand through every turn.
   float u=fold.z+.045*sin(19.*fold.x+fold.y)+.022*cos(34.*fold.x-.3*fold.y);
   float grain=u*3.03+fold.y*3.01;
   float resolved=1.-smoothstep(.16,.59,fwidth(grain));
   float stripe=salt(vec2(grain,9.*fold.x+fold.y))-.5;
   float vein=resolved*(stripe+.29*sin(grain*6.28318));
   float stain=salt(vec2(u*1.44+fold.y,fold.x*24.+7.21*fold.y));
   float blade=1.-smoothstep(.14,.51,fwidth(u));
   float midrib=(.4+.6*stain)*exp(-8.5*abs(u));
   float margin=smoothstep(.61,1.09,abs(u)+.15*stripe-.05*stain);
   float amber=blade*(.65*midrib+margin)*smoothstep(.12,.65,stain+.21*vein);
   float mineral=smoothstep(.52,.84,stain+.24*vein);
   float depth=(.48+.46*kelp.x+.24*kelp.y)*(.35+.65*smoothstep(.0,.25,fold.x));
   vec3 pigment=dye*mix(vec3(.83,.89,.86),vec3(1.52,1.15,.69),mineral);
   float scatter=.24+.76*sqrt(max(0.,1.-dot(t,light)*dot(t,light)));
   vec3 body=pigment*(vec3(.18,.25,.26)+vec3(.61,.77,.81)*(.76*direct+.24*scatter));
   // Interrupted, anisotropic highlights. The wet crest of the blade
   // catches a narrower secondary glint than the soft, shaded core.
   float shift=dot(t,h)+.094*(stain-.52)+.13*vein;
   float sheen=exp(-36.*(shift-.055)*(shift-.055));
   float wet=exp(-145.*(shift+.146)*(shift+.146));
   float halfDot=max(dot(h,surf),0.);
   float facing=.07+.93*halfDot*halfDot;
   float crest=(.12+.88*direct)*facing;
   vec3 reflection=mix(vec3(.072,.109,.122),vec3(.147,.125,.084),mineral);
   vec3 glint=reflection*crest*(sheen+.85*wet)*(.27+stain+.32*vein);
   body=mix(body,body*1.17+vec3(.034,.021,.009)*(.44+.76*direct),amber);
   float occluded=.37+.36*smoothstep(.33,.67,stain);
   rgb=(body*(.68+.73*vein+.47*stain)*occluded+glint*(.66+.49*mineral)
      +vec3(.003,.007,.007)*rim*direct)*depth;
   // The damp fibre bundles obscure one another under the hood.
   float drape=smoothstep(-.24,.66,dot(surf,light));
   rgb*=vec3(.685,.704,.64)*(.79+.38*stain);
   rgb+=vec3(.009,.017,.015)*rim*stain*drape;
  `+finishFS);
 function strand(curve,steps,radius,depth,twist,c,k,girth,phase){
  let p=V(),t=V(),u=V(1,0,0),b=V(),width=0,z=0;
  const points=Array.from({length:steps+1},(_,i)=>curve(i/steps));
  hair.patch(girth,steps,(r,v,i,j)=>{
   if(!i){
    p=points[j];
    t.subVectors(points[min(j+1,steps)],points[max(j-1,0)]).normalize();
    b.crossVectors(t,u).normalize();u.crossVectors(b,t).normalize();
    width=radius*(.93+.124*cos(23*v+phase)+.047*sin(52*v-phase))*(.13+.87*(1-pow(v,2.7)))*(.66+.34*ease(v*6));
    z=twist*sin(5*v+phase)*.53+phase*.13+v*twist;
   }
   const a=tau*r,x=cos(a)*width;
   const rib=girth>4?.14*sin(3*a+phase+.87*cos(v*13))+.19*cos(2*a+4*v):0;
   const y=(sin(a)+rib)*width*depth;
   const at=p.clone().addScaledVector(u,x*cos(z)-y*sin(z)).addScaledVector(b,x*sin(z)+y*cos(z));
   return [at,k*(.79+.21*sin(a)),c,[v,phase,cos(a)],t];
  },true);
 }
 const margin=max(.575,...(lids||[]).flat().map(p=>abs(p[0])+.095),...(sockets||[]).map(p=>abs(p[0])+.24));
 const hairTone=[0x464336,0x33413d,0x534931,0x253c39,0x625541,0x33342b].map(C);
 for(const d of [-1,1]){
  const locks=[6,8,10,11][q];
  for(let l=0;l<locks;l++){
   const rate=l/(locks-1),inner=l<2;
   const phase=rand()*tau+6.17*(d+1),h=.62+.292*rand()-.21*rate;
   const length=(inner?1.81:1.494)+.75*rand()+.43*rate;
   const root=.488+.168*rate+.07*rand(),width=.022+.032*rand();
   const axis=.037*rand()-.024,outward=.101+rate*.523+.12*sin(phase);
   const z0=.546-.061*rate,front=.656+.157*rand();
   const central=v=>{
    const t=ease(v*4.5),loose=ease((v-.216)/.82);
    const deflect=.082*sin(7.3*v+phase)+.024*cos(15*v+phase*1.19)+.013*sin(23*v-1.2*phase);
    const gather=(inner?.153:.066)*ease((v-.398)/.38);
    const x=margin+.073+rate*.186+deflect*.85+outward*loose-gather;
    const wave=.033*sin(11*v+phase)+.028*cos(15*v+phase*.76)+.042*sin(4*v+phase);
    const y=h-v*length+.118*loose*cos(phase+3.6*v);
    return V(d*(root+(x-root)*t+axis*loose),y,z0+(front-z0)*t+wave+.19*loose);
   };
   strand(central,[15,21,28,36][q],width,.389+.22*rand(),3.6*rand()-1.72,hairTone[l%6],.81,[5,6,7,8][q],phase);
   for(let j=0;j<[5,9,13,17][q];j++){
    const a=rand()*tau,spread=(j%5===0?.187:.092)*rand(),lead=.65+.47*rand();
    const twist=1.12+3.21*rand(),drift=rand()-.5;
    const shade=j===0?C(0x625947):hairTone[Math.floor(rand()*6)];
    const r0=(j%5===1?.0067:.0033)+rand()*.0041;
    const split=.206+.514*rand();
    const curve=v=>{
     const t=lead*v,peel=ease((v-split)/(1-split));
     const p=central(t),theta=a+v*twist+.35*sin(11*v+a);
     const r=width*(.61+.61*sin(a*1.83)**2)+spread*peel;
     p.x+=r*cos(theta)+drift*.38*peel;
     p.x=d*max(margin-.064*ease(-p.y),d*p.x);
     p.z+=.78*r*sin(theta)+.02*cos(v*16+a)+.191*peel*drift;
     p.y+=drift*.225*sin(v*7.6+a)*peel;
     return p;
    };
    strand(curve,[12,17,22,28][q],r0,.83,twist,shade,.73+.36*rand(),3,phase+.37*sin(a));
   }
  }
  // A pair of broader kelp blades twist over each bundle. Their stems
  // emerge under the hood. A small frond follows the silty blade to the
  // first bend and then peels away at its own pace in the undertow.
  for(let i=0;i<2;i++){
   const phase=2.7*i+1.56*d+.89,curve=v=>{
    const y=1.083-.19*i-v*(2.312+.34*i+.14*d);
    const away=ease(v*4.8),free=ease((v-.48)/.59);
    const twist=sin(13.8*v+phase)+.29*cos(24.7*v+.4*d);
    const bound=.596+.044*i+.044*twist+.025*sin(19.*v-1.2*d)+.039*free;
    const x=.421+.108*i+(bound-.421-.108*i)*away;
    const z=.648+away*(.147+.059*i+.057*sin(7.*v+phase)+.026*cos(21.*v+d))+.117*free;
    return V(d*x,y,z);
   };
   strand(curve,[16,23,31,39][q],i?.029:.038,.302,d*(i?2.48:-1.74),hairTone[i?0:1],.92,[5,6,7,8][q],phase);
   const split=v=>{
    const p=curve(.83*v);
    p.x+=.032*sin(9.1*v+phase)+d*.167*ease((v-.46)/.54);
    p.z+=.019*cos(15.67*v+phase);
    return p;
   };
   strand(split,[12,17,22,28][q],.009,.56,1.37,hairTone[4],.69,3,phase+.15);
  }
 }
 // A tattered outer veil. The ceremonial double border follows the warp
 // of the textile. Abrasion opens irregular holes through the weave and
 // the last intact picks break into loose threads near its lower edge.
 const silkM=material(wakeVS+`
   void main(){
    float u=detail.x,v=detail.y;
    vec3 p=drifting(position,v,1.17,detail.z);
    float billow=.57*hour-8.2*v+.74*detail.z+.43*cos(6.2*u-hour*.26);
    p.z+=.085*v*sin(billow)+.039*v*sin(billow*2.24+.93*u);
    p.y+=.079*v*cos(billow+.95*u);
    fold=detail;
    dir=normalMatrix*vec3(.23*cos(billow),-.34*cos(1.28*billow),.13*sin(billow));
 `+finishVS,startFS+`
    vec2 st=fold.xy;
    float hole=salt(st*vec2(8.1,24.4)+fold.z);
    float stain=.57*hole+.43*salt(st*vec2(19.2,51.)-fold.z);
    float grit=hashCloth(floor(st*vec2(67.,260.))+fold.z);
    float edge=min(st.x,1.-st.x);
    float fringe=smoothstep(.71,.972,st.y);
    float fray=.13+.11*grit+.31*fringe+.19*(1.-smoothstep(.0,.12,edge));
    float intact=smoothstep(fray-.073,fray+.049,stain);
    if(intact<.07)discard;
    float selvedge=exp(-abs(edge-.086)*85.)+.43*exp(-abs(edge-.138)*127.);
    vec2 weave=vec2(st.x*31.,st.y*123.);
    vec2 passBand=1.-smoothstep(vec2(.18),vec2(.56),fwidth(weave));
    float weft=dot(passBand,cos(6.283185*weave));
    vec3 n=normalize(surf+dir);
    float sparkle=pow(max(.0,dot(n,normalize(light+eye))),19.);
    float seam=.19+.81*smoothstep(.27,.61,hole);
    float gilding=selvedge*seam;
    rgb=(dye*lit*(.37+.84*stain+.086*weft)+vec3(.006,.031,.033)*rim+.083*sparkle*lit);
    rgb=mix(rgb,vec3(.284,.183,.071)*(.87+.22*weft)*(.24+direct),gilding);
    a=intact*clamp(.34+rim*.18+.32*stain+.083*weft+.32*gilding,.1,.958);
 `+finishFS,true);
 const robes=[0x43514d,0x3c5858,0x706a50,0x4c5449].map(C);
 for(const d of [-1,1]){
  const tapes=q===0?3:q===3?6:5;
  for(let k=0;k<tapes;k++){
   const phase=tau*rand(),side=k/(tapes-1),pin=.53+.41*side+.085*rand();
   const top=1.17-.56*side+.098*sin(phase),sag=1.48+.916*rand()+.368*side;
   const rootZ=.64-.386*side,front=.744+.28*rand();
   const width=(.107+.18*rand())*(k===0?.83:1);
   const pull=.136+.39*rand()+.18*side;
   const edge=v=>.079*sin(v*18+phase)+.044*cos(26*v-.76*phase)+.032*sin(42*v-2*phase);
   const rift=.24+.57*rand();
   const surface=(u,v)=>{
    const t=v*(.981+.027*edge(3*u)+.073*cos(6.1*u+phase)-.156*exp(-((u-rift)**2)*853));
    const crease=sin(8*u+phase+4*t)+.39*cos(19*u-4*t+.48*phase);
    const s=(u-.5)*(1+.31*t+.12*crease+.12*sin(42*t+phase)+edge(v));
    const billow=sin(4*t+1.63*phase)+.46*cos(13*t+phase);
    const turn=.17+1.31*sin(3.72*t+phase)+.36*cos(t*14.2+phase);
    const roll=s*width;
    let x=pin+(.236+.12*side)*ease(t*4)+t*t*pull+.096*billow+roll*cos(turn);
    const y=top-t*sag+.067*crease+.049*sin(24*t+u+.37*phase)*s;
    x=max(x,.703*ease((1.1-y)*3.9));
    const z=rootZ+(front-rootZ)*ease(t*3.92)+roll*sin(turn)+.049*crease+.089*billow+.33*t*t;
    return V(d*x,y,z);
   };
   const W=[7,11,15,19][q],H=[20,29,36,48][q];
   silk.patch(W,H,(u,v)=>{
    const p=surface(u,v),m=.82+.21*cos(17*u-.28*v+phase)+.14*cos(26*v+2*u);
    return [p,m,robes[k%4],[u,v,phase]];
   },false,(i,j)=>j>H*.43&&abs(i/W-rift)<.042&&j/H>.69+.21*cos(i*5+phase));
   for(let i=0;i<[4,7,9,13][q];i++){
    const u=rand(),t=.83+.17*rand(),base=surface(u,t);
    const loose=.133+.38*rand(),a=rand()*tau;
    strand(v=>V(base.x+v*(d*.21+.096*cos(7*v+a)),base.y-loose*v,
       base.z+v*.081*cos(v*4.76+a)),[6,8,10,14][q],.0031,.83,1.98,robes[i%4],1.,3,phase);
   }
  }
 }
 const locks=hair.install('The submerged locks',hairM),ribbons=silk.install('The torn pall',silkM);
 ribbons.renderOrder=4;
 // The outlets of the sessile colonies face out from actual mesh normals.
 // The darker inner whorls are closed and rise into ribbed, chipped cones.
 const source=head.getObjectByName('Wimple and mourning mantle')||mesh;
 const shellM=new T.MeshStandardMaterial({vertexColors:true,roughness:.747,metalness:.034,side:T.DoubleSide});
 const calcareous=[0x968a71,0x8a856c,0xb4aa8a,0x687467,0x716d55,0x615a4c].map(C);
 function anchor(s,x,y,z){
  const points=s.geometry.attributes.position,normals=s.geometry.attributes.normal;
  let score=1e9,ix=0;
  for(let i=0;i<points.count;i++){
   const dx=points.getX(i)-x,dy=points.getY(i)-y,dz=points.getZ(i)-z;
   const r=dx*dx+dy*dy+dz*dz*.34;
   if(r<score){ix=i;score=r}
  }
  const p=V().fromBufferAttribute(points,ix),n=V().fromBufferAttribute(normals,ix);
  if(n.z<0)n.negate();
  n.z+=.28;n.normalize();
  return {p,n};
 }
 const roles=[
  [mesh,-.425,.857,.63,.043],[mesh,-.51,.771,.69,.022],[mesh,.527,.683,.52,.034],
  [mesh,-.56,-.268,.527,.043],[mesh,.51,-.816,.521,.037],
  [source,-.832,.697,.73,.062],[source,.887,.786,.626,.069],
  [source,.988,.337,.555,.047],[source,-.759,-.806,.639,.061],
  [source,.79,-1.029,.581,.039],[source,-.319,1.149,.852,.038],
  [source,1.12,-.44,.528,.051]
 ];
 const profile=[[1.03,-.34,.22],[.88,.21,.55],[.667,.71,.83],[.543,.83,1.32],[.438,.814,1.06],[.413,.54,.16],[.164,.32,.049],[0,.318,.027]];
 for(const [s,x,y,z,r] of roles){
  const {p,n}=anchor(s,x,y,z);
  const tangent=V(0,1,0).cross(n).normalize(),bitangent=n.clone().cross(tangent).normalize();
  for(let j=0;j<[3,5,7,10][q];j++){
   const phi=2.399*j+rand()*.34,w=j===0?r:r*(.251+.36*rand()),ox=j===0?0:r*(1.+.414*rand())+w;
   const foot=p.clone().addScaledVector(tangent,ox*cos(phi)).addScaledVector(bitangent,ox*sin(phi)).addScaledVector(n,-.117*w);
   const lean=rand()*.48-.24,c=calcareous[Math.floor(rand()*6)];
   shells.patch(q<1?6:q===3?12:9,profile.length-1,(u,v,i,h)=>{
    const [radius,rise,k]=profile[h],a=tau*u,flute=cos(a*5+phi);
    const b=radius*w*(1+.134*flute+.051*sin(3*a-phi)),y=w*rise*(1.+.137*sin(3*a+phi)+.114*cos(5*a));
    const at=foot.clone().addScaledVector(tangent,b*cos(a)+lean*y).addScaledVector(bitangent,b*sin(a)).addScaledVector(n,y);
    return [at,k*(.83+.17*flute),c,[u,v,phi]];
   },true);
  }
 }
 shells.install('Cones of the tidal crust',shellM);
 // Three small inward currents converge on the existing nostrils and
 // the parted lips. The final approach accelerates as the stream narrows.
 // Fragment size and volume taper before the chips reach the opening.
 const route=`
  uniform float hour,breath,waking,strength;
  vec3 pullIn(vec4 salt,float heavy,out float scale){
   float phase=fract(salt.x+hour*(.238+.161*salt.z)*(1.-heavy*.364));
   float u=1.-phase;
   float f=1.-phase*(.34+.66*phase);
   float turn=6.2831853*salt.y;
   float sp=turn+(1.-f)*2.61*(1.-heavy*.58)+.21*sin(1.62*hour+salt.z*17.);
   float r=f*(.28+.93*salt.w);
   vec3 source=vec3(cos(sp)*1.52*r,(.79*sin(sp)-.627-1.14*heavy)*r,
    (.39+.63*salt.z)*r+f*(.42+.55*heavy));
   float outX=0.;
   float toNose=step(.626,salt.y);
   if(toNose>.5)outX=salt.y<.814?-.117:.117;
   else outX=(salt.w-.5)*.268;
   vec3 opening=vec3(outX,mix(-.637,-.394,toNose),mix(.793,.822,toNose));
   source.y-=toNose*.13*sin(3.1415926*f);
   scale=strength*smoothstep(.02,.43,breath)*smoothstep(0.,.11,phase)*smoothstep(.0,.093,u);
   return opening+source+vec3(0.,-.087*f,.15*f)*(1.-breath);
  }`;
 const grainCount=[106,243,445,639][q],chips=[11,23,34,49][q];
 const cloud=new T.BufferGeometry(),seeds=new Float32Array(grainCount*4);
 for(let i=0;i<seeds.length;i++)seeds[i]=rand();
 cloud.setAttribute('position',new T.BufferAttribute(new Float32Array(grainCount*3),3));
 cloud.setAttribute('salt',new T.BufferAttribute(seeds,4));
 const dustM=material(route+`
  attribute vec4 salt;
  varying vec2 density;
  void main(){
   float size;
   vec3 p=pullIn(salt,0.,size);
   vec4 viewP=modelViewMatrix*vec4(p,1.);
   density=vec2(size*(.18+.54*breath),salt.w);
   gl_Position=projectionMatrix*viewP;
   gl_PointSize=clamp((6.+17.*salt.z)/max(.5,-viewP.z),1.,6.);
  }`,`
  varying vec2 density;
  void main(){
   vec2 q=gl_PointCoord-.5;
   float alpha=density.x*pow(1.-smoothstep(.018,.51,length(q)),1.46);
   vec3 c=mix(vec3(.078,.117,.103),vec3(.434,.37,.256),density.y);
   gl_FragColor=vec4(c,alpha);
   #include <colorspace_fragment>
  }`,true);
 const dust=new T.Points(cloud,dustM);
 dust.name='Silt entering the stone';dust.frustumCulled=false;dust.renderOrder=8;head.add(dust);
 const shards=new T.IcosahedronGeometry(1,0);
 const routes=new Float32Array(chips*4);
 for(let i=0;i<routes.length;i++)routes[i]=rand();
 shards.setAttribute('salt',new T.InstancedBufferAttribute(routes,4));
 const rubbleM=material(route+`
  attribute vec4 salt;
  varying vec3 shade;
  void main(){
    float size;
    vec3 p=pullIn(salt,1.,size);
    float theta=hour*(.73+salt.x)+salt.y*14.;
    mat2 turn=mat2(cos(theta),-sin(theta),sin(theta),cos(theta));
    vec3 chip=position*vec3(.48+salt.z,.29+.6*salt.w,1.);
    chip.xy=turn*chip.xy;chip.yz=turn*chip.yz;
    vec3 n=normal;n.xy=turn*n.xy;n.yz=turn*n.yz;
    float k=.113+.68*max(.0,dot(n,normalize(vec3(-.56,.78,.16))));
    shade=mix(vec3(.072,.089,.059),vec3(.23,.209,.146),salt.w)*k;
    p+=chip*size*(.007+.029*salt.x*salt.x);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,`
  varying vec3 shade;
  void main(){
   gl_FragColor=vec4(shade,1.);
   #include <colorspace_fragment>
  }`);
 const rubble=new T.InstancedMesh(shards,rubbleM,chips);
 rubble.frustumCulled=false;rubble.name='Chips rising from the altar';head.add(rubble);
 dust.visible=rubble.visible=false;
 return (t,inhale=0,wake=0,decor=1)=>{
  uniforms.hour.value=t;
  uniforms.breath.value=sat(inhale);
  uniforms.waking.value=sat(wake);
  uniforms.strength.value=sat(decor);
  dust.visible=rubble.visible=inhale>.018&&decor>.01;
 };
}
