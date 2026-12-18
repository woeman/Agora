// The near cloister is a set of carved sweeps. Cut stone, gold leaf,
// skeletal fans and live shells share a vertex palette and one material.
import * as T from 'three';
const {sin,cos,PI,abs,min,max,sqrt,pow,ceil,floor}=Math,tau=2*PI;
const V=(...p)=>new T.Vector3(...p);
const C=n=>new T.Color(n);
const sat=x=>min(1,max(0,x));
const smooth=(lo,hi,x)=>{const k=sat((x-lo)/(hi-lo));return k*k*(3-2*k)};
function stream(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function skin(){
 // Tileable coarse pitting, fine accretion and the gradients of their
 // combined height in a single stable field. Sample in carving space.
 const size=256,L=size-1,r=stream(37551),n=size*size;
 const a=Float32Array.from({length:n},r),rgba=new Uint8Array(4*n);
 const F=(i,j)=>a[(i&L)+size*(j&L)];
 const fract=u=>u-floor(u);
 function noise(x,y){
  const i=floor(x),j=floor(y),u=fract(x),v=fract(y);
  return ((1-u)*F(i,j)+u*F(i+1,j))*(1-v)+v*((1-u)*F(i,j+1)+u*F(i+1,j+1));
 }
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const k=i+j*size;
  const fine=F(i,j),h=noise(i/4,j/4),f=noise(i/16,j/16);
  rgba[k*4]=255*(fine*.25+h*.28+f*.47);
  rgba[k*4+1]=255*(.6*fine+.4*noise((i+74)/8,(j+14)/8));
  rgba[k*4+2]=128+126*(F(i-1,j)-F(i+1,j));
  rgba[k*4+3]=128+126*(F(i,j-1)-F(i,j+1));
 }
 const map=new T.DataTexture(rgba,size,size);map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 const m=new T.ShaderMaterial({
   uniforms:{grit:{value:map},hour:{value:0},shadowing:{value:0}},
   side:T.DoubleSide,
   vertexShader:`
    attribute vec3 pigment;
    attribute float gilt;
    varying vec3 tint,localP,eyeP,slope;
    varying float leaf;
    void main(){
     localP=position;
     tint=pigment;
     leaf=gilt;
     slope=normalMatrix*normal;
     eyeP=(modelViewMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*vec4(eyeP,1.);
    }`,
   fragmentShader:`
    varying vec3 tint,localP,eyeP,slope;
    varying float leaf;
    uniform sampler2D grit;
    uniform float hour,shadowing;
    void main(){
     vec3 N=normalize(slope);
     vec3 eye=normalize(-eyeP);
     if(dot(eye,N)<0.)N=-N;
     vec3 p=localP;
     vec2 uv=p.xy+vec2(.59,.64)*p.z;
     vec4 granules=texture2D(grit,uv*.85);
     vec4 bed=texture2D(grit,(uv+.037*granules.r)*vec2(.69,.22)+.231);
     vec4 patina=texture2D(grit,(p.xy+vec2(-.67,.35)*p.z)*.267);
     vec3 salt=vec3(granules.ba-.5,bed.b-.5);
     vec3 rough=mat3(viewMatrix)*(.51*salt+.182*(patina.abg-.5));
     N=normalize(N+rough-N*dot(N,rough));
     float pits=smoothstep(.51,.81,granules.r+.13*(bed.r-.51));
     float wear=smoothstep(.49,.79,patina.r+.42*(bed.r-.49)+.087*granules.r);
     float gold=leaf*(1.-.76*pits*wear);
     vec3 verdigris=mix(vec3(1.),vec3(.347,.92,.821),wear*.79);
     vec3 base=tint*verdigris*max(.05,(.64+1.47*(bed.r-.35)+1.18*(granules.g-.5)+.88*(patina.r-.5)-.31*pits));
     vec3 key=normalize(mat3(viewMatrix)*vec3(-.54,.82,.32));
     vec3 oculus=normalize(mat3(viewMatrix)*vec3(2.40-p.x,3.9,-1.54));
     vec3 back=normalize(mat3(viewMatrix)*vec3(.52,.68,.417));
     float direct=max(0.,dot(N,key));
     float sun=max(0.,dot(N,oculus));
     float east=max(0.,dot(N,back));
     float grazing=pow(1.-clamp(dot(N,eye),0.,1.),2.4);
     float pattern=sin(10.1*p.x+4.15*p.z-2.78*p.y+.46*hour+.67*sin(2.74*p.y+.61*hour));
     pattern+=.48*sin(12.*p.z+6.65*p.y+sin(1.1*p.x+hour*.26)-.32*hour);
     float lightnet=.67+.98*pow(max(0.,1.-abs(pattern)),2.5);
     vec3 lighting=vec3(.114,.177,.19)+vec3(.48,.557,.512)*direct+
         (vec3(.39,.66,.644)*sun+.33*east)*lightnet;
     vec3 bounce=reflect(-eye,N);
     float window=pow(max(0.,dot(bounce,oculus)),19.);
     float glint=pow(max(0.,dot(bounce,back)),59.);
     float sky=pow(max(0.,dot(bounce,key)),15.);
     float damp=.19+.97*granules.g+.48*bed.g;
     float sheen=damp*(.32*window+.21*glint+.14*sky)*(.048+.76*gold+.092*grazing);
     vec3 outRGB=base*lighting*mix(1.,1.17,gold)+mix(vec3(.43,.79,.88),vec3(1.,.84,.57),gold)*sheen;
     outRGB+=vec3(.053,.106,.114)*grazing*sun*damp*(.17+.94*gold+.62*wear);
     // The light opening is between the capitals, above and just
     // behind the shafts. A wet, mineral crust beads the light on
     // the edges first, then into the old chisel marks beneath.
     float chip=smoothstep(.27,.76,granules.g+.19*(patina.r-.51));
     float saltMark=smoothstep(.5,.69,.63*granules.r+.37*bed.r-.08*(patina.b-.53));
     float fleck=chip*saltMark;
     float inward=smoothstep(-.5,1.,dot(N,oculus));
     float exposed=smoothstep(.004,.029,dot(tint,vec3(.25,.65,.10)));
     float recess=1.-smoothstep(9.45,11.72,p.z+max(0.,2.36-p.y)*.78);
     vec3 copper=mix(vec3(1.,.911,.65),vec3(1.29,.617,.271),pits);
     float band=.49+.38*cos(1.73*p.y+2.5*p.x)+.29*sin(6.37*p.y-5.8*p.z);
     float shine=.61+.9*chip+.59*max(.0,band);
     float lobe=pow(max(0.,dot(bounce,oculus)),6.9);
     float rim=pow(max(0.,1.-clamp(dot(N,eye),0.,1.)),3.65);
     float dry=smoothstep(.19,.56,granules.r+.09*bed.r);
     outRGB*=mix(vec3(1.43,1.298,1.012),vec3(1.85,1.012,.571),gold);
     outRGB*=.72+.49*chip;
     outRGB+=mix(vec3(.234,.484,.489),vec3(1.,.723,.314),gold)*
        (.32*window+.12*glint+.23*lobe+.071*rim+.075*sky)*shine*dry*exposed;
     outRGB+=copper*gold*exposed*(.026+.176*sun+.047*direct+.34*glint)*(.31+.78*chip+.5*band);
     outRGB+=vec3(.269,.33,.247)*fleck*inward*inward*exposed*(.48+.57*grazing);
     outRGB+=vec3(.11,.195,.213)*inward*(.061+.19*saltMark)*exposed;
     outRGB*=.032+.968*recess;
     outRGB*=1.-.74*shadowing;
     gl_FragColor=vec4(outRGB,1.);
     #include <colorspace_fragment>
    }`
 });
 m.addEventListener('dispose',()=>map.dispose());
 return m;
}
function quarry(root,mat,label){
 const points=[],colors=[],metal=[],ids=[];
 const data=(x,y,z,c,shade,m)=>{
   points.push(x,y,z);colors.push(c.r*shade,c.g*shade,c.b*shade);metal.push(m);
 };
 function sheet(n,h,fn,m=0){
  const first=points.length/3;
  for(let j=0;j<=h;j++)for(let i=0;i<=n;i++){
   const [v,c,s=1]=fn(i/n,j/h,i,j);
   data(v.x,v.y,v.z,c,s,m);
   if(i&&j){const a=first+j*(n+1)+i,b=a-n-1;ids.push(b-1,b,a,b-1,a,a-1)}
  }
 }
 // Transport a local basis along each path so adjoining collars and ribs
 // share the same silhouette even near an inflection of a chain.
 function tube(path,r,col,n=6,m=0,k=1){
  let N=V(0,0,1),B=V(),D=V();
  const end=path.length-1,colour=C(col);
  sheet(n,end,(u,v,i,j)=>{
   if(i===0){
    D.subVectors(path[min(end,j+1)],path[max(0,j-1)]).normalize();
    if(abs(D.dot(N))>.98)N.set(1,0,0);
    B.crossVectors(D,N).normalize();N.crossVectors(B,D);
   }
   const a=u*tau,s=typeof r==='number'?r:r[j];
   const p=path[j].clone().addScaledVector(N,s*cos(a)).addScaledVector(B,s*sin(a));
   return [p,colour,k*(.90+.10*cos(2*a))];
  },m);
 }
 function spin(x,z,profile,c,radial=22,metallic=0,mult=1){
  const col=C(c);
  sheet(radial,profile.length-1,(u,v,i,j)=>{
    const [y,r,k=1]=profile[j],a=u*tau;
    return [V(x+r*sin(a),y,z+r*cos(a)),col,k*mult]
  },metallic);
 }
 function orb(p,r,c,n=6,m=0,k=1){
  const col=C(c);
  sheet(n,ceil(n*.52),(u,v)=>{
    const s=tau*u,h=PI*(v-.5);
    return [V(r*cos(h)*cos(s),r*sin(h),r*cos(h)*sin(s)).add(p),col,k*(.48+.52*v)];
  },m);
 }
 function block(x,y,z,w,h,d,c,k=1,tilt=0){
   const v=[];
   for(let i=0;i<8;i++){
    const X=(i&1?.5:-.5)*w,Y=(i&2?.5:-.5)*h,Z=(i&4?.5:-.5)*d;
    v.push(V(x+X*cos(tilt)-Y*sin(tilt),y+Y*cos(tilt)+X*sin(tilt),z+Z));
   }
   const col=C(c);
   for(const [a,b,d,e,g] of [[4,5,6,7,.69],[1,0,3,2,.39],[0,4,2,6,.64],[5,1,7,3,.74],[2,6,3,7,1],[4,0,5,1,.31]]){
    const src=[a,b,d,e];sheet(1,1,(u,v)=>[vtx(src[u+v*2]),col,k*g]);
   }
   function vtx(i){return v[i]}
 }
 function bake(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('pigment',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('gilt',new T.Float32BufferAttribute(metal,1));
  g.setIndex(ids);g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mat);mesh.name=label;root.add(mesh);return mesh;
 }
 return {sheet,tube,spin,orb,block,bake};
}
export function createArch(scene,q=1){
 const gen=stream(715003),rand=(a,b)=>a+gen()*(b-a);
 const material=skin(),root=new T.Group();root.name='The Processional Gate';scene.add(root);
 const left=new T.Group(),right=new T.Group();root.add(left,right);
 const west=quarry(left,material,'Canticle of the western arch'),east=quarry(right,material,'The eastern pier');
 const low=q===0,N=low?20:40,segments=low?4:7;
 const stone=0x46605a,iron=0x293f41,brass=0xb48949,bronze=0x825b32,foliate=0xddba70,shade=0x162225;
 const steps=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
 function collar(g,x,y,z,R,w,c=brass,scale=1){
  g.spin(x,z,[[y-w,R-w,.26],[y-.52*w,R+.18*w,.68],[y+.24*w,R+.26*w],[y+w,R-.49*w,.81]],c,N,.86,scale);
 }
 function thorn(g,p,r,c,k=1){
  g.spin(p.x,p.z,[[p.y,r*.49,.28],[p.y+r*.84,r,.86],[p.y+r*1.7,r*.54],[p.y+r*3.2,0]],c,low?5:7,.62,k);
 }
 function shell(g,p,n,r){
  const U=V().crossVectors(n,abs(n.y)>.9?V(1,0,0):V(0,1,0)).normalize();
  const B=V().crossVectors(n,U).normalize(),h=r*rand(.56,1.81);
  const profile=[[0,1.2,.21],[.36,1,.43],[1,.85,1.1],[1.08,.64,1.35],[.8,.53,.19],[.48,.05,.06]];
  const col=C(gen()<.42?0x999b88:gen()<.51?0xa0966c:0x656c61);
  g.sheet(low?6:10,5,(u,v,i,j)=>{
   let [a,b,k]=profile[j];const t=u*tau;
   const s=b*r*(1+.091*cos(5*t)+.13*sin(3*t-.7));
   const centre=p.clone().addScaledVector(n,h*a*(.93+.14*sin(3*t)));
   centre.addScaledVector(U,s*cos(t)+.23*h*a).addScaledVector(B,s*sin(t));
   return [centre,col,k*(.87+.13*sin(4*t))];
  });
 }
 function pier(g,x,z,side){
  const fac=low?54:90,shaftN=low?12:19;
  const height=y=>2.47+y*4.71;
  // Deep flutes run out into a rounded return at both ends of the shaft.
  g.sheet(fac,shaftN,(u,v)=>{
   const a=u*tau,h=height(v),flute=pow(.5+.5*cos(a*18),3);
   const waviness=.009*sin(h*11.+sin(a*7.))+.014*sin(8*a+h*5)+.006*sin(h*16+a*10);
   const r=.492+.036*flute+.012*sin(PI*v)+waviness;
   const k=(.69+.72*flute)*(.68+.32*sin(PI*v))*(.72+.28*cos(a*5+h*1.85));
   return [V(x+r*sin(a),h,z+r*cos(a)),C(stone),k];
  });
  for(let i=0;i<18;i++){
   const a=i*tau/18,pt=(y,r)=>V(x+r*sin(a),y,z+r*cos(a));
   const gold=i%3===0;
   g.tube(steps(6,u=>pt(height(u),.525+.009*sin(PI*u))),.011,gold?brass:0x426764,4,gold?.91:.19,gold?.65:.51);
  }
  // Cut plinth, moulded torus and cavetto. Copper has survived on the
  // ridge of the return but pooled water darkens the underside.
  g.spin(x,z,[[-18,.9],[1.58,.79,.4],[1.85,.77,.67],[1.91,.83],[1.96,.81],[2.03,.721,.46],[2.06,.727,.74],[2.33,.61,.64],[2.42,.62,.33],[2.46,.67,.88],[2.54,.684,.91],[2.61,.643,.61],[2.65,.554,.29],[2.72,.551],[2.81,.495,.41]],stone,N);
  g.spin(x,z,[[6.974,.49,.42],[7.07,.547],[7.14,.55,.65],[7.18,.581,.44],[7.54,.634,.48],[7.58,.701,.77],[7.628,.747],[7.73,.748,.56],[7.81,.722,.37],[7.91,.788,.69],[8.13,.881],[8.93,.97,.56],[10,.98,.44]],iron,N);
  for(const [y,r,w] of [[1.91,.83,.034],[2.06,.734,.016],[2.46,.665,.036],[2.57,.69,.029],[2.701,.567,.024],[2.782,.544,.013],[7.065,.555,.026],[7.13,.574,.015],[7.54,.668,.024],[7.632,.751,.041],[7.71,.757,.014],[7.809,.733,.027]]){
   collar(g,x,y,z,r,w,(y>7.5||y<2.66)?brass:bronze);
  }
  // A diadem of small pointed lights, finials, and pierced roundels.
  for(let i=0;i<14;i++){
   const a=(i+.17)*tau/14;
   if(cos(a)<-.55)continue;
   const radial=(arc,y,r=.59+.159*(y-7.13))=>V(x+r*sin(a+arc),y,z+r*cos(a+arc));
   const post=radial(-.21,7.144);
   g.tube([post,radial(-.21,7.314),radial(-.21,7.496)], [.022,.016,.021],brass,5,.77);
   for(const d of [-1,1]){
    g.tube(steps(low?4:6,t=>radial(.21*d*(1-t*t),7.298+.165*t+.041*sin(PI*t))),.014,foliate,5,.84);
    g.tube(steps(low?4:6,t=>radial(.204*d*(1-t*t),7.236+.133*t+.029*sin(PI*t))),.01,bronze,4,.61);
   }
   g.orb(radial(0,7.492),.035,brass,6,.94);
   g.orb(radial(.21,7.126),.026,foliate,5,.96);
   if(!low)g.tube(steps(7,t=>radial(.064*sin(t*tau),7.436+.039*cos(t*tau),.669)),.0068,foliate,4,.87);
  }
  for(const y of [2.67,3.54,4.08,5.39,6.84,7.112,7.765]){
   const a=rand(-1,1.15)-side*.36;
   const count=low?5:13;
   for(let i=0;i<count;i++){
    const b=a+rand(-.244,.244),h=y+rand(-.109,.073);
    const R=h>7.61?.73:h>7?.559:h<2.65?.637:.492;
    const p=V(x+R*sin(b),h,z+R*cos(b));
    const n=V(sin(b),rand(.04,.67),cos(b)).normalize();
    const r=rand(.021,.068)*(i===1?1.91:1.08);
    shell(g,p,n,r);
   }
  }
  // Torn, staggered acanthus leaves grow out of the ring.
  for(let i=0;i<12;i++){
   const a=(i+.12)*tau/12;
   if(cos(a)<-.48)continue;
   const anchor=(r,h,k=0)=>V(x+r*sin(a+k),h,z+r*cos(a+k));
   g.tube([anchor(.715,7.68),anchor(.77,7.839),anchor(.904,8.016),anchor(.993,8.274)],[.032,.044,.026,.005],brass,5,.916);
   for(const d of [-1,1]){
    const edge=[anchor(.723,7.644),anchor(.769,7.85,d*.052),anchor(.89,7.994,d*.113),anchor(.961,8.079,d*.155),anchor(.99,8.168,d*.179)];
    g.tube(edge,[.037,.054,.082,.043,.004],stone,6,.117);
    g.tube(edge.map(v=>v.clone().add(V(.051*sin(a),0,.053*cos(a)))),[.011,.018,.026,.019,.004],foliate,4,.86);
   }
   const vine=steps(7,t=>anchor(.566-.066*t,7.076-.48*t*t,.067*sin(t*tau)));
   g.tube(vine,[.022,.021,.019,.016,.013,.009,.006,.002],bronze,4,.76);
  }
  if(side>0)for(const y of [4.52,4.63])collar(g,x,y,z,.561,.019,foliate);
  // Multi-sized sponge chimneys along the inner, illuminated rim.
  for(const [yy,aa] of [[5.34,.72],[4.17,.973],[7.807,.334],[2.61,.941],[3.04,.607]]){
   const count=low?4:9;
   for(let i=0;i<count;i++){
    const b=(aa+rand(-.17,.206))*(-side),h=yy+rand(-.098,.091);
    const R=h>7.61?.758:h<2.71?.642:.484;
    const p=V(x+R*sin(b),h,z+R*cos(b));
    const n=V(sin(b)*.889,rand(.1,1.34),cos(b)).normalize();
    shell(g,p,n,i===0?.106:rand(.013,.074));
   }
  }
 }
 pier(west,-1.90,9,-1);pier(east,6.32,9,1);
 // Repeated lancet tracery. The openwork consists of genuine voids, not
 // a texture, so each side of every lobe foreshortens as the camera dives.
 function spring(g,x,y,z,d,R,lift,count,scale){
  const arc=(t,rr,depth=0)=>V(x+d*(R-rr*cos(t)),y+lift*(rr/R)*sin(t),z+depth);
  for(const [rd,r,delta,col,m,s] of [[-.339,.274,-.087,iron,0,.82],[-.555,.119,.118,stone,0,.78],[-.646,.033,.151,brass,.84,1],[-.44,.022,.178,bronze,.79,.75],[-.051,.082,.124,stone,.14,.74],[.021,.026,.151,brass,.74,.82],[-.111,.025,.162,bronze,.66,.86]]){
   const path=steps(low?19:28,t=>arc(t*1.591,R+rd*scale,delta*scale));
   g.tube(path,r*scale,col,segments,m,s);
  }
  for(let i=0;i<count;i++){
   const t=(i+.5)*1.591/count,rr=R-.298*scale;
   const L=.215*scale;
   const quatre=(u,k)=>{const a=tau*u,r=L*k*(.81+.23*cos(4*a));return arc(t+r*sin(a)/rr,rr+r*cos(a),.204*scale)};
   g.tube(steps(low?12:24,t=>quatre(t,1)),scale*.041,iron,5,.021,.74);
   g.tube(steps(low?12:24,t=>quatre(t,.82).add(V(0,0,.031*scale))),scale*.013,foliate,4,.94);
   g.tube(steps(low?2:6,t=>arc((i+1)*1.591/count,R-(.11+t*.365)*scale,.21*scale)),scale*.015,brass,4,.9);
  }
 }
 for(const [g,x,z,d] of [[west,-1.90,9,1],[east,6.32,9,-1]])spring(g,x+d*.44,7.56,z,d,3.775,2.49,10,1);
 // The side chapel behind the lettering remains in deep shade, seen only through its own small arch.
 west.block(-4.355,4.6,7.62,4.3,10.6,.3,0x0d2224,.82);
 // Beyond it the gate runs on as a ruined wall of coursed stone (Will, Dec 18: pulling back on the Quick Play ascent
 // showed a bare dark block left of the pillar). Weathered blocks in uneven courses, a broken skyline where courses
 // have fallen away, a half-collapsed archway standing in front of the wall further left, and fallen blocks below.
 // It has its own random stream, so the rest of the gate is built exactly as before.
 {
  const wr=stream(918273),r=(a,b)=>a+wr()*(b-a);
  const tones=[0x46605a,0x3e5652,0x4f6862,0x384d4b,0x55706a];
  const opening=(x,y)=>Math.abs(x+4.355)<2.02&&y<7.32+Math.sqrt(Math.max(0,4.1-(x+4.355)**2))+.12;
  const skyline=x=>{ // the wall stands tallest by the gate and crumbles lower to the west, with bites taken out of it
   const t=Math.min(1,Math.max(0,(-x-2.3)/22));
   return 15.5-7.5*t*t+1.1*Math.sin(x*.9)+.7*Math.sin(x*2.3+1)-(Math.abs(x+13.5)<2.2?2.6*(1-Math.abs(x+13.5)/2.2):0);
  };
  const course=.56;
  for(let row=0;row*course<17;row++){
   const y0=-.8+row*course;let x=-2.32-(row%2?r(.3,.7):0);
   while(x>-25){
    const w=r(.75,1.55),cx=x-w/2,top=skyline(cx),y=y0+course/2;
    x-=w;
    if(y>top-1.2*(.5+.5*Math.sin(cx*1.9))*(.6+.4*Math.sin(cx*.7+2)))continue; // the broken skyline, smooth enough that no block floats
    if(opening(cx,y))continue;                         // keep the chapel's arch open
    const c=tones[Math.floor(wr()*tones.length)],k=r(.62,1.02)*(y>top-2?.9:1);
    if(y<top-1.4&&y>1.2&&wr()<.035)continue;          // here and there a block has dropped out of the face
    west.block(cx,y,7.86+r(-.11,.11),w-.05,course-.05,r(.55,.75),c,k,r(-.015,.015));
   }
  }
  // the half-collapsed archway: two pier stubs and the springing of an arch from the taller one
  const pier=(px,h)=>{for(let y=0;y<h;y+=.62){const w=r(1,1.12);west.block(px+r(-.04,.04),y+.31,9.55,w,.58,1.05,tones[Math.floor(wr()*5)],r(.7,1),r(-.02,.02));}};
  pier(-17.6,5.4);pier(-11.2,7.6);
  const cx=-14.4,R=3.05,spring=7.6;
  for(let i=0;i<7;i++){ // voussoirs climbing from the east pier; the rest of the arch has fallen
   const a=(i+.5)/14*Math.PI,len=.52;
   west.block(cx+R*Math.cos(a),spring+R*Math.sin(a),9.55,len,.85,1,tones[i%5],r(.75,1),a+Math.PI/2);
  }
  for(let i=0;i<2;i++){const a=(13-i+.5)/14*Math.PI;west.block(cx+R*Math.cos(a)+.02,spring-2.2+R*Math.sin(a),9.55,.52,.85,1,tones[i+2],.8,a+Math.PI/2);}
  // fallen blocks at the foot of the wall
  for(let i=0;i<14;i++){
   const fx=r(-22,-8),s=r(.5,1.1);
   west.block(fx,s*.32,r(9.2,11.5),s*r(1,1.6),s*.6,s*r(.8,1.2),tones[Math.floor(wr()*5)],r(.55,.85),r(-.5,.5));
  }
 }
 west.tube([V(-4.352,8.42,8.96),V(-4.352,8.91,8.96),V(-4.352,9.42,8.96)],[.073,.239,.138],stone,8);
 west.orb(V(-4.352,8.76,9.084),.072,brass,7,.89);
 for(const [x,d] of [[-1.9,-1],[-6.81,1]])spring(west,x+d*.47,7.32,8.89,d,2.015,1.4,6,.938);
 for(let i=0;i<18;i++){
  const r=rand(.027,.12);
  west.tube([V(-2.65-.24*i,1.01,8.31),V(-2.65-.24*i,8.3,8.31)],r,i%3?0x142323:0x141e1c,5,.04,.47);
 }
 function spindle(g,p,s=1){
  const {x,y,z}=p;
  g.spin(x,z,[[y-1.77*s,.137*s],[y-.511*s,.113*s],[y-.465*s,.081*s,.4],[y-.216*s,.073*s],[y-.191*s,.114*s,.65],[y-.145*s,.171*s,.82],[y-.098*s,.156*s],[y-.065*s,.091*s],[y-.013*s,.067*s]],iron,12);
  collar(g,x,y-.128*s,z,.162*s,.021*s,brass);
  collar(g,x,y-.229*s,z,.092*s,.012*s,bronze);
  g.orb(p,.091*s,brass,9,.76,.55);
  thorn(g,V(x,y+.045*s,z),.036*s,foliate);
  for(let i=0;i<6;i++){
   const a=i*tau/6,stem=(r,h)=>V(x+r*s*cos(a),y+s*h,z+r*s*sin(a));
   g.tube([stem(.043,.08),stem(.092,.012),stem(.073,-.048),stem(.09,-.081)],s*.008,foliate,4,.85);
  }
 }
 function join(g,p,b,h,sz){
  // Oval chain links alternate orientation around the cable tangent.
  const mid=t=>p.clone().lerp(b,t).add(V(0,-4.*h*t*(1-t),0));
  const loops=max(5,ceil((p.distanceTo(b)+h*.6)/sz)),count=low?7:11;
  let prev=mid(0);
  for(let j=0;j<loops;j++){
   const t=(j+.5)/loops,pt=mid(t),next=mid((j+1)/loops);
   const X=next.clone().sub(prev);
   const up=V(0,sin(j*PI/2+.26),cos(j*PI/2+.26));
   const Y=V().crossVectors(X,up).normalize();
   const ring=steps(count,v=>pt.clone().addScaledVector(X,cos(tau*v)*.763).addScaledVector(Y,sz*.42*sin(tau*v)));
   g.tube(ring,sz*.127,j%7?0x665538:brass,low?3:5,.83,rand(.51,1));
   prev=next;
  }
 }
 const outer=[V(-1.11,4.031,9.16),V(.27,3.08,8.32),V(.914,2.472,7.304),V(1.824,1.556,6.815)];
 for(let i=0;i<outer.length;i++){
  const p=outer[i],s=1.-.129*i;
  spindle(west,p,s);
  if(i){
   const prev=outer[i-1];
   join(west,prev,p,.56*s,.092*s);
   const lowA=prev.clone().add(V(0,-.972,0)),lowB=p.clone().add(V(0,-.938,0));
   west.tube([lowA,lowB],.07,stone,7,.28);
   west.tube([lowA.clone().add(V(0,.05,0)),lowB.clone().add(V(0,.05,0))],.024,brass,5,.67);
   for(let j=0;j<4;j++){
    const base=lowA.clone().lerp(lowB,(j+.5)/4);
    west.tube([base,base.clone().add(V(0,-1.84,0))],.046,iron,6);
    for(const sign of [1,-1]){
     const sweep=steps(5,t=>base.clone().addScaledVector(lowB.clone().sub(lowA),t*t*sign*.13).add(V(0,-.216+.189*t,.032)));
     west.tube(sweep,.019,brass,4,.93);
    }
   }
  }
 }
 const post=V(5.13,3.06,8.99);
 spindle(east,post,1.05);
 join(east,post,V(6.07,4.03,8.93),.278,.131);
 join(east,V(2.92,1.39,8.66),post,.43,.128);
 // The abbey steps are built into the rock shelf beneath the
 // outer balustrade. Continue under the lens for the portrait view.
 // The left rail and right landing have different parallax on phones.
 const way=quarry(root,material,'Tidal stair and salt marches');
 const pave=(x,y,z,s,h,d,c,k,n)=>{
   way.block(x,y,z,s,h,d,c,k,rand(-.011,.011));
   // Chipped arrises and a thread of copper on each worn leading edge.
   const edge=steps(low?2:5,t=>V(x+s*(t-.5),y+.5*h+rand(-.007,.005),z+.49*d-rand(0,.012)));
   way.tube(edge,.011,0x878976,low?3:4,.28,k);
   if(n>=0&&n%3===0)way.tube(edge.map(p=>p.clone().add(V(0,-.033,.014))),.008,brass,4,.89,k);
 };
 for(let j=-15;j<=11;j++){
   const close=j<0,near=-min(0,j);
   const y=2.28-.126*max(0,j)-near*.064,z=9.64-.321*j;
   const n=low?5:10,width=close?10.8:9.91-.53*j;
   const mid=1.183+(close?0:.216*j),s=width/n;
   for(let k=0;k<n;k++){
    const X=mid+s*(k-n*.5+.5),Y=y+rand(-.011,.012),Z=z+rand(-.013,.013);
    const p=rand(.53,.96)*(.36+.64*smooth(-.62,.83,X))*(.24+.76*(1-smooth(6,14,near)));
    pave(X,Y,Z,s-.008,.179,.36,gen()<.45?0x556158:0x4e615e,p,j);
   }
   way.block(mid,y-2.697,z,width,5.21,.361,0x132124);
 }
 // The two supports are bonded to the shelf all the way to the
 // lower city. The heavy balusters rise out of these buttresses.
 for(const [g,x,z] of [[east,5.13,8.99],[west,-1.11,9.16]]){
  g.spin(x,z,[[-16,.79,.45],[.87,.688,.58],[1.53,.481,.55],[1.89,.461,.68],[2.11,.368,.71],[2.21,.328,.93],[2.26,.301,.66],[2.347,.15,.66],[2.39,.139,.48]],iron,14);
  collar(g,x,2.311,z,.243,.032,brass);
 }
 // Lost tesserae and small sponges in the lee of the stair rails.
 for(let n=0;n<(low?19:42);n++){
  const t=rand(-5,8),h=2.388-.126*max(0,t)+.064*min(0,t);
  const x=(n%2?-.98+.356*max(0,t):5.22-.12*max(0,t))+rand(-.246,.237);
  const p=V(x,h,9.64-t*.321);
  const size=rand(.024,.115);
  way.orb(p,size,gen()<.5?stone:iron,6,.13);
  if(n%3===0)shell(way,p,V(rand(-.35,.35),1,.228).normalize(),size*.83);
 }
 way.bake();
 for(let j=0;j<13;j++){
   const x=-2.05-j*.429;
   west.block(x,2.204,9.61,.426,.16,.339,stone,.82);
   west.tube([V(x,2.259,9.771),V(x-.426,2.258,9.771)],.031,bronze,5,.68);
   west.tube([V(x,2.225,9.675),V(x,.295,9.675)],.051,iron,6);
   for(const d of [-1,1])west.tube(steps(5,t=>V(x+d*.214*t*t,1.876+.254*t,9.7)),.024,brass,5,.61,.56);
 }
 // Gorgonians grow up out of the sill. Each stem forks with its own
 // lean and tapers continuously, tipped by exposed amber polyps.
 function coral(g,p,h,hand,col){
  const tilt=rand(-.44,.44),light=C(col).lerp(C(0xd77633),.47);
  function fork(p,a,L,r,n){
   const dt=rand(-.23,.23);
   const path=steps(3,u=>{
    const b=a+dt*u;
    return V(p.x+L*(sin(b)*u+.071*sin(PI*u)),p.y+L*cos(b)*u,p.z+L*(u*tilt+sin(1.42*u+b)*.083));
   });
   g.tube(path,[r,.881*r,.742*r,r*.646],col,low?4:5,.15,.48+.142*(5-n)+rand(-.14,.19));
   const tip=path[3];
   if(n<=0){g.orb(tip,r*1.082,light,low?3:5,.29,rand(.81,1.59));return}
   const twist=rand(-.184,.184);
   fork(tip,a*.76+rand(.197,.647)+twist,L*rand(.669,.82),r*.739,n-1);
   fork(tip,a*.85-rand(.13,.51)+twist,L*rand(.648,.854),r*.764,n-1);
   if(n>1&&gen()<.34)fork(path[2],a+hand*rand(.54,1.14),L*.66,r*.56,n-2);
  }
  fork(p,.32*hand,h*.368,h*.045,low?4:5);
 }
 const colonies=[
  [west,-5.26,1.82,10.543,1.91,1],[west,-4.447,1.72,10.41,1.287,-1],
  [west,-4.016,1.85,10.214,.94,1],[west,-3.46,1.924,10.3,.85,1],
  [west,-2.327,2.092,9.523,.611,-1],[west,-1.453,1.95,9.746,.51,1],
  [east,5.782,1.813,9.611,1.29,-1],[east,6.22,2.28,9.56,1.35,-1],
  [east,5.41,1.617,9.873,.98,-1],[east,5.506,1.71,9.588,.792,1]
 ];
 for(let i=0;i<colonies.length;i++){
  const [g,x,y,z,h,hand]=colonies[i];
  g.orb(V(x,y,z),.315,iron,9,.03);
  coral(g,V(x,y,z),h,hand,[0x993923,0xa1451d,0xb55627,0xa05420][i%4]);
  for(let k=0;k<(low?4:19);k++){
    const w=rand(.029,.118);
    shell(g,V(x+rand(-.347,.333),y+rand(.094,.217),z+rand(-.228,.317)),V(rand(-.38,.32),1,rand(-.39,.45)).normalize(),w);
  }
 }
 west.bake();east.bake();
 return f=>{
  material.uniforms.hour.value=f.t;material.uniforms.shadowing.value=f.eclipse||0;
  const width=f.aspect||f.cam.aspect;
  // On a portrait screen the eye is to the east of the steps. Preserve
  // the sightline between the elevated balcony and the sleeping figure.
  const portrait=1-smooth(.83,1.21,width);
  const widescreen=smooth(1.81,2.5,width);
  left.position.x=-1.51*widescreen;
  right.position.x=portrait*(1.83+max(0.,width-.48)*5.7)+2.11*widescreen;
  root.visible=(f.dive||0)<.78;
 };
}
