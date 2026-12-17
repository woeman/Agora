import * as T from 'three';
// Two sets of swells, one for the moving silver underside of the sea
// and one for refracted slivers cast onto the vaults. All fields tile.
function seaState(T){
 const L=256,N=L*L, data=new Uint8Array(N*4), height=new Float32Array(N), mass=new Float32Array(N),spec=new Float32Array(N);
 let seed=202601;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const at=(x,y)=>(x&255)+((y&255)<<8);
 function layer(n,m,amp,field){
  const s=Float32Array.from({length:n*m},rand);
  for(let j=0,k=0;j<L;j++){
   const v=j*m/L,y=v|0,b=y*n,c=(y+1)%m*n;
   let h=v-y;h=h*h*(3-2*h);
   for(let i=0;i<L;i++,k++){
    const u=i*n/L,x=u|0,X=(x+1)%n;
    let f=u-x;f=f*f*(3-2*f);const a=s[b+x]+(s[b+X]-s[b+x])*f;
    field[k]+=amp*(a+(s[c+x]+(s[c+X]-s[c+x])*f-a-.5)*h-.5*(1-h));
   }
  }
 }
 for(const [n,m,a] of [[3,4,.81],[6,12,.356],[12,24,.143],[27,48,.057],[57,96,.021],[110,158,.009]])layer(n,m,a,height);
 for(const [n,m,a] of [[5,5,.78],[13,11,.39],[34,39,.197],[80,80,.113]])layer(n,m,a,mass);
 // Deposit refracted energy on a plane. A fold in the projection
 // concentrates rays and produces an unbroken caustic.
 const ix=new Float32Array(N),iy=new Float32Array(N);
 for(let j=0,k=0;j<L;j++)for(let i=0;i<L;i++,k++){
  const f=(x,y)=>mass[at(x,y)];
  ix[k]=(f(i+3,j)-f(i-3,j))*48+(f(i+7,j)-f(i-7,j))*34;
  iy[k]=(f(i,j+3)-f(i,j-3))*48+(f(i,j+7)-f(i,j-7))*34;
 }
 for(let j=0;j<L*3;j++)for(let i=0;i<L*3;i++){
   const x=i/3,y=j/3,a=x|0,b=y|0,u=x-a,v=y-b;
   const interp=f=>(f[at(a,b)]*(1-u)+f[at(a+1,b)]*u)*(1-v)+(f[at(a,b+1)]*(1-u)+f[at(a+1,b+1)]*u)*v;
   let p=x+interp(ix),r=y+interp(iy),lo=Math.floor(p),up=Math.floor(r);
   p-=lo;r-=up;
   spec[at(lo,up)]+=(1-p)*(1-r);spec[at(lo+1,up)]+=p*(1-r);
   spec[at(lo,up+1)]+=(1-p)*r;spec[at(lo+1,up+1)]+=p*r;
 }
 const byte=k=>Math.max(0,Math.min(255,Math.round(k)));
 for(let j=0,k=0;j<L;j++)for(let i=0;i<L;i++,k++){
  data[k*4]=byte(127.5+2070*(height[at(i+1,j)]-height[at(i-1,j)]));
  data[k*4+1]=byte(127.5+1670*(height[at(i,j+1)]-height[at(i,j-1)]));
  data[k*4+2]=byte(127.5+260*mass[k]);data[k*4+3]=byte(9.6*spec[k]);
 }
 const tex=new T.DataTexture(data,L,L);
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex;
}
// A single light-space depth pass for the fixed stone. Cache by composition.
// Do not freeze fish, fronds, ambient wisps or the leviathan into the map.
function occluders(renderer,q){
 const dim=[768,1280,1792][q],cam=new T.OrthographicCamera(-15,15,15,-15,.12,72);
 const cast=new T.WebGLRenderTarget(dim,dim,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 cast.depthTexture=new T.DepthTexture(dim,dim,T.UnsignedIntType);
 const matte=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
 const axis=new T.Vector3(-.444,1,.23).normalize(),focus=new T.Vector3(4.36,4.7,-3.75);
 cam.position.copy(focus).addScaledVector(axis,36);cam.lookAt(focus);cam.updateMatrixWorld();
 const project=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 let last=-999;
 const invalidate=()=>{last=-999;};
 renderer.domElement?.addEventListener?.('webglcontextrestored',invalidate);
 function update(scene,f){
  let shift=Math.round(1000*(1-T.MathUtils.smoothstep(f.aspect,.73,1.2)));
  if(shift===last)return;
  let off=[];const prior=scene.overrideMaterial,occlusion=scene.background;
  scene.traverse(o=>{
   if(o.visible&&(o.name==='The Gate • combatants'||o.name==='The well of bells'||o.isPoints||o.isLine||o.isSprite||o.material?.transparent||
       o.name==='The lantern road'||o.name==='The Processional Gate'||o.name==='Hanging laminaria · the two piers'||o.name==='Fauna study')){
     o.visible=false;off.push(o);
   }
  });
  scene.overrideMaterial=matte;scene.background=null;
  try{renderer.setRenderTarget(cast);renderer.render(scene,cam);last=shift}
  finally{scene.overrideMaterial=prior;scene.background=occlusion;off.forEach(o=>o.visible=true)}
 }
 return {update,dim,project,texture:cast.depthTexture,dispose(){renderer.domElement?.removeEventListener?.('webglcontextrestored',invalidate);cast.dispose();matte.dispose()}};
}
export function water(renderer,q){
 const target=new T.WebGLRenderTarget(4,4,{colorSpace:T.SRGBColorSpace});
 const size=new T.Vector2();
 target.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);
 const u={},swell=seaState(T),stone=occluders(renderer,q);
 for(const [k,v] of Object.entries({canopy:stone.texture,sundial:stone.project,pcf:1/stone.dim,swells:swell,closeup:0,ocean:target.texture,ground:target.depthTexture,field:null,texel:new T.Vector2(),clock:0,passage:0,sapphire:0,blackout:0,sink:0,depthFall:0,aspect:1,lens:null,eye:null}))u[k]={value:v};
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:u,depthWrite:false,depthTest:false,
  vertexShader:`varying vec2 uv1a;void main(){uv1a=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 uv1a;
   uniform sampler2D ocean,ground,field;
   uniform float sink,depthFall,sapphire,clock,passage,blackout,aspect;
   uniform vec2 texel;
   uniform mat4 lens,eye;
   float h(vec2 p){
    vec3 a=fract(p.xyx*vec3(.11369,.1234,.13787));
    a+=dot(a,a.yzx+23.57);
    return fract((a.x+a.y)*a.z);
   }
   float n(vec2 p){
    vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
    return mix(mix(h(a),h(a+vec2(1,0)),b.x),mix(h(a+vec2(0,1)),h(a+vec2(1)),b.x),b.y);
   }
   uniform sampler2D canopy,swells;
   uniform mat4 sundial;
   uniform float pcf;
   uniform float closeup;
   vec3 mapLight(vec3 p){return (sundial*vec4(p,1.)).xyz*.5+.5;}
   float occlusion(vec3 p,float bias){
    float z=texture2D(canopy,p.xy).x;
    return smoothstep(-.00043,.00051,z-p.z+bias);
   }
   float litStone(vec3 p,float len){
    vec2 d=abs(p.xy-.5);
    if(max(d.x,d.y)>.494||p.z<=.0||p.z>=1.||len<7.)return 1.;
    float bias=.00076+pcf*.41;
    vec3 v=vec3(.632,.312,0.)*pcf;
    float k=occlusion(p+v,bias)+occlusion(p-v,bias)+occlusion(p+vec3(-v.y,v.x,0.),bias)+occlusion(p-vec3(-v.y,v.x,0.),bias);
    return .25*k;
   }
   // The same flow field drives the caustic net, underwater skylight and rays.
   vec3 tide(vec2 uv,float t){
    vec4 a=texture2D(swells,uv*.117+vec2(.012,-.018)*t);
    vec4 b=texture2D(swells,mat2(.158,.067,-.067,.158)*uv+.072*(a.xy-.5)+vec2(-.011,.025)*t);
    float l=max(.0,a.a+.671*b.a-.442);
    return vec3(a.b*.63+b.b*.37,min(1.7,l*l*2.41),a.r*b.g);
   }
   vec3 canopyWater(vec3 dir,vec3 origin,float t,vec3 backdrop){
    backdrop*=1.+.56*smoothstep(-.21,.142,dir.y);if(dir.y<.11)return backdrop;
    vec2 uv=origin.xz+dir.xz*((14.4-origin.y)/max(.035,dir.y));
    vec2 p=(origin.xz*vec2(.033,.011)+dir.xz*vec2(.88,.178)/max(.139,dir.y+.051));
    p.x+=.066*sin(p.y*7.79+.37*t);
    p=mat2(.84,.484,-.618,.919)*p;
    vec4 broad=texture2D(swells,p*.56-vec2(.016,.009)*t);
    p+=vec2(.099,.077)*(broad.xy-.5);
    vec4 a=texture2D(swells,p+vec2(.009,.008)*t);
    vec4 b=texture2D(swells,mat2(1.81,.802,-.802,1.81)*p+(a.xy-.5)*.041+vec2(.017,-.019)*t);
    vec4 c=texture2D(swells,4.38*p+vec2(-.034,-.024)*t);
    vec2 w=1.24*(a.rg-.5)+.73*(b.rg-.5)+.33*(c.rg-.5);
    vec3 normalSky=normalize(vec3(w.x,-1.,w.y));
    float dotSun=clamp(dot(reflect(dir,normalSky),normalize(vec3(-.107,-.095,-.981))),0.,1.);
    float glint=pow(dotSun,37.)+.99*pow(dotSun,119.);
    float spark=smoothstep(.42,.84,a.b*.71+b.b*.29);
    vec3 horizon=mix(vec3(.0019,.033,.047),vec3(.047,.23,.188),.37+.62*spark);
    vec2 k=dir.xy-vec2(.034,.332);
    float hole=exp(-dot(k,k)*52.);
    horizon+=vec3(.093,.341,.273)*hole*(.35+.87*a.b);
    horizon+=vec3(.861,1.03,.797)*glint*(.089+hole*2.84);
    horizon+=vec3(.077,.172,.123)*max(0.,w.y)*(a.a+b.a);
    horizon+=vec3(.151,.36,.289)*hole*max(0.,1.8*broad.z-.525);
    float opening=smoothstep(.142,.311,dir.y+.019*(a.z-.5));
    return mix(backdrop,horizon,opening);
   }
   // Refracted path in world space, shared by the water column and the bed.
   float bands(vec2 p){
    float l=clock*.385;
    p+=.37*sin(p.yx*1.87+vec2(l,-l*1.13))+.19*cos(p*3.47-l*.7);
    float a=sin(dot(p,vec2(2.8,-.92))+l*1.3)+.56*cos(dot(p,vec2(1.64,3.75))-l);
    float b=sin(dot(p,vec2(-.473,3.31))+l*.54)+.59*cos(p.x*4.19-l*1.159);
    return .055/(.055+a*a*6.2)+.059/(.058+b*b*5.4);
   }
   void main(){
    vec2 uv=uv1a,p=uv-.5;
    vec2 ds=vec2(.008,.012);
    vec3 wake=texture2D(field,uv).rgb;
    vec2 adv=wake.xy-.5019608;
    vec2 wave=vec2(texture2D(field,uv+vec2(ds.x,0)).b-texture2D(field,uv-vec2(ds.x,0)).b,
      texture2D(field,uv+vec2(0,ds.y)).b-texture2D(field,uv-vec2(0,ds.y)).b);
    float t=clock;
    vec2 drift=vec2(sin(18.*p.y+t*.56+sin(9.*p.x-.37*t)),cos(19.*p.x+t*.48+cos(11.*p.y+.71*t)));
    float edge=dot(p,p);
    vec2 offset=((.00041+.00072*edge)*drift+.041*adv+.033*wave+.008*drift*wake.b)*vec2(1./aspect,1.);
    uv=clamp(uv-offset,texel,1.-texel);
    float z=texture2D(ground,uv).x;
    vec4 local=lens*vec4(uv*2.-1.,2.*z-1.,1.);
    vec3 rel=mat3(eye)*(local.xyz/local.w);
    float range=length(rel);vec3 dir=normalize(rel);
    vec3 origin=eye[3].xyz,world=origin+rel;
    float gate=smoothstep(1.,11.,range);
    float title=1.-passage;
    vec3 rgb=texture2D(ocean,uv).rgb;
    // Subpixel highlights in the bronze and fins, with restrained halation.
    vec3 blur=vec3(0.);
    for(int i=0;i<8;i++){
     float s=float(i)+.5;vec2 r=vec2(cos(2.39996*s),sin(2.39996*s));
     vec3 c=texture2D(ocean,uv+texel*r*(.41+s*.7)).rgb;
     blur+=max(c-.384,vec3(0.))*.066;
    }
    float face=(1.-smoothstep(3.41,5.97,length((world-vec3(9.61,7.1,-7.92))*vec3(1.18,.752,1.11))))*gate;
    float grain=h(gl_FragCoord.xy);
    float height=smoothstep(-9.,8.,world.y);
    float rock=1.-step(.999992,z);
    vec3 sun=normalize(vec3(-.444,1.,.23));
    vec3 lp=mapLight(world);
    float lit=litStone(lp,range);
    float nearArch=1.-smoothstep(10.,14.,range);
    float stageLight=1.-smoothstep(2.15,4.24,length((world-vec3(4.91,.84-depthFall,-1.27))*vec3(.93,1.56,.88)));
    float board=passage*stageLight;
    lit=mix(lit,1.,max(closeup,board*.8));
    vec2 floorUv=world.xz+vec2(.444,-.23)*(world.y-3.);
    vec3 current=tide(floorUv,t);
    float radiance=.21+1.52*smoothstep(.21,.76,current.x);
    float net=current.y;
    vec3 dx=dFdx(world),dy=dFdy(world);
    vec3 cr=cross(dx,dy);
    vec3 N=cr*inversesqrt(max(dot(cr,cr),1.e-15));
    if(dot(dir,N)>0.)N=-N;
    float relief=(1.-smoothstep(.17,.81,max(length(dx),length(dy))));
    float grazing=pow(1.-clamp(dot(-dir,N),0.,1.),3.);
    float ndl=max(0.,dot(N,sun));
    float highlight=pow(max(0.,dot(normalize(sun-dir),N)),18.);
    float warm=smoothstep(.021,.192,rgb.r-rgb.b);
    float lamp=smoothstep(.213,.727,rgb.r)*smoothstep(.09,.317,rgb.r-rgb.b);
    float emission=max(lamp,clamp(.56*warm+.19*smoothstep(.43,.88,rgb.r),0.,1.));
    float focal=1.-smoothstep(2.91,7.16,abs(floorUv.x-4.93));
    float light=lit*(.317+.683*focal)*radiance;
    float farArch=(1.-nearArch)*rock;
    float caustics=net*lit*(.27+.73*focal)*(1.-.78*board);
    float fade=mix(.311,1.,1.-farArch);
    vec3 illumination=mix(vec3(.163,.342,.464),vec3(1.125,1.414,1.27),min(1.,.97*light+.23*focal));
    illumination*=.89+.29*light;
    illumination+=vec3(1.36,1.91,1.32)*caustics*(.37+.77*ndl)*(.23+.77*relief);
    illumination=mix(illumination,vec3(.89,1.16,1.143)+vec3(1.29,1.54,1.28)*caustics,stageLight*.79);
    illumination=mix(illumination,vec3(.681,.954,1.01)+.27*radiance+.53*net,nearArch*.713);
    vec3 marble=mix(vec3(.252,.338,.359),vec3(1.04,1.058,.982),.213+.756*lit);
    marble*=.728+.297*radiance+.316*net;
    marble*=mix(1.18,.56,smoothstep(8.51,10.73,world.x));
    rgb=mix(rgb,vec3(1.041,1.027,.999)*dot(rgb,vec3(.258,.658,.084)),face*.897);
    illumination=mix(illumination,marble,face*.905);
    rgb*=mix(illumination,vec3(1.26,1.106,.923),emission);
    float saltEdge=smoothstep(.301,.81,dot(N,sun))*(.19+.68*grazing)+.72*highlight;
    float crest=smoothstep(.23,.81,grazing)*smoothstep(-.48,.51,ndl);
    float etched=smoothstep(.483,.69,current.x)*mix(.43,1.,current.z)+min(.78,net);
    rgb+=vec3(.115,.163,.151)*saltEdge*(.17+etched)*lit*face*relief;
    rgb+=vec3(.079,.154,.124)*crest*lit*(.15+etched)*relief*rock;
    float glitter=(.039+.113*current.z)*highlight+.145*grazing*ndl;
    rgb+=mix(vec3(.51,.811,.85),vec3(1.,.76,.41),warm)*glitter*relief*light*rock*(.314+.68*caustics)*(1.-.81*face);
    float inView=1.-smoothstep(23.,47.,range);
    float contact=0.;
    for(int i=0;i<${q?7:4};i++){
     float n0=float(i)+.5;
     vec2 dr=vec2(cos(2.39996*n0),sin(2.39996*n0))*(1.5+.37*n0*n0)*texel;
     float z1=texture2D(ground,uv+dr).x;
     float delta=(z-z1)/max(.00023,1.-z1);
     contact+=smoothstep(.004,.031,delta)*(1.-smoothstep(.046,.177,delta));
    }
    rgb*=1.-${q?.061:.092}*contact*inView*(1.-emission);
    vec3 bl=blur*vec3(1.04,.879,.737);
    rgb+=bl*(.75+warm);
    // The halo of a dying wick stays warm even where the surrounding stone loses its red light.
    float cover=blackout*(1.-.94*emission);
    float over=smoothstep(-.36,.39,dir.y);
    float hole=exp(-21.*(dir.x-.079)*(dir.x-.079));
    float aperture=over*hole;
    float scatter=n(dir.xy*6.4+vec2(.057*t,.014*t))+.29*n(dir.xy*15.43-.022*t);
    vec3 salt=mix(vec3(.0009,.0062,.012),vec3(.0047,.067,.086),height);
    salt+=vec3(.025,.171,.149)*aperture*aperture*(.66+.38*scatter);
    float depth=max(0.,range-9.3)*(1.-.837*face);
    vec3 shade=exp(-vec3(.054,.029,.024)*depth);
    vec3 ceiling=canopyWater(dir,origin,t,salt);
    vec3 fog=mix(salt,ceiling,smoothstep(40.,82.,range));
    rgb=rgb*mix(shade,vec3(.978,.941,.826),emission)+fog*(1.-shade)*(1.-.76*face);
    rgb=mix(ceiling,rgb,rock);
    rgb*=1.-cover*vec3(.911,.851,.808);
    // Integrate the occluded beam along this viewing ray. Fixed-depth intervals
    // keep adjoining silhouettes continuous as the camera crosses the parapet.
    float reach=min(44.,range);
    float shafts=0.;
    vec3 lightStart=mapLight(origin),deltaLight=mapLight(origin+dir)-lightStart;
    const int steps=${q===0?6:q===1?10:14};
    float gap=34./float(steps);
    float flowFront=.15*sin(t*.37)+.093*cos(t*.697);
    for(int i=0;i<steps;i++){
     float dist=4.+gap*(float(i)+.428+.008*(grain-.5));
     vec3 a=origin+dir*dist;
     vec3 ls=lightStart+deltaLight*dist;
     float outside=step(.495,max(abs(ls.x-.5),abs(ls.y-.5)));
     float clearRay=mix(smoothstep(-.008,.016,texture2D(canopy,ls.xy).r-ls.z),.78,outside);
     vec2 st=a.xz+vec2(.444,-.23)*(a.y-3.);
     float gateX=st.x-4.89+flowFront;
     float intensity=exp(-.126*gateX*gateX);
     float diffused=.084+.916*intensity;
     vec2 screenWave=vec2(st.x*.146,st.y*.025)+vec2(.013*t,-.009*t);
     vec4 l=texture2D(swells,screenWave);
     float ribbon=1.34*smoothstep(.325,.719,l.z)+.872*l.w*l.w+.116;
     float backscatter=smoothstep(-4.,11.4,a.y)*exp(-.033*dist);
     shafts+=clearRay*diffused*backscatter*ribbon*(1.-smoothstep(reach-.88*gap,reach+.09*gap,dist));
    }
    shafts*=gap*.059;
    float tilt=dir.x+.354*dir.y;
    float ray=tilt+.0098*sin(t*.37+tilt*24.)-.0026*cos(79.*tilt-t*.496);
    float lane=exp(-154.*(tilt-.116)*(tilt-.116));
    float lightCurtain=texture2D(swells,vec2(ray*2.08+.018*t,.019*t+.5+.016*dir.y)).b;
    float fineCurtain=texture2D(swells,vec2(3.61*ray-.008*t,.03*t-.021*dir.y)).b;
    float stripe=.38*smoothstep(.38,.88,lightCurtain)+.083+.864*smoothstep(.446,.711,fineCurtain)*smoothstep(.272,.524,lightCurtain);
    stripe+=.19*pow(.5+.5*cos(ray*311.+2.31*fineCurtain+t*.14),4.);
    float shower=lane*over*over*stripe*smoothstep(6.,27.,range);
    float warmth=1.-blackout*.965;
    rgb+=vec3(.109,.292,.244)*shafts*warmth*(1.-.65*face);
    rgb+=vec3(.262,.423,.306)*shower*warmth;
    float distant=exp(-19.*(dir.x+.052)*(dir.x+.052))*smoothstep(15.,42.,range);
    rgb+=vec3(.012,.089,.101)*distant*(.44+.62*height)*warmth;
    float cleft=1.-smoothstep(0.,9.55,length((world-vec3(.51,4.17,-17.81))*vec3(1.,1.17,.681)));
    rgb+=vec3(.021,.104,.081)*cleft*(.7+.42*scatter)*warmth;
    rgb+=vec3(.114,.276,.24)*aperture*aperture*aperture*smoothstep(12.,35.,range)*warmth;
    rgb+=vec3(.106,.307,.293)*(length(wave)+length(adv)*.217)*(.63+.37*grain);
    rgb=mix(rgb,vec3(.62*rgb.r+.211*rgb.b,.427*rgb.g+.134*rgb.r,.172*rgb.g+1.51*rgb.b),sapphire*(1.-.88*warm));
    float abbey=1.-smoothstep(-2.59,-2.14,world.x);
    abbey*=smoothstep(6.96,7.88,world.z)*(1.-smoothstep(8.57,8.84,world.z))*(1.-smoothstep(6.9,7.6,world.y));
    // Retain detail in the deep shade behind the cast bronze menu.
    rgb*=1.-.72*abbey;
    rgb+=vec3(.003,.009,.011)*abbey;
    float abyss=1.-smoothstep(-8.3,-1.61,world.y+depthFall*.983);
    float swept=smoothstep(1.12,1.74,sink);
    if(swept>0.){
      float speedBlur=swept*smoothstep(.69,3.69,range)*smoothstep(.014,.261,edge);
      vec2 fdir=(.019*vec2(.27*sin(6.*sink),1.)-.028*p)*speedBlur;
      vec3 blur=texture2D(ocean,uv+fdir).rgb+texture2D(ocean,uv-.73*fdir).rgb+texture2D(ocean,uv+fdir*.46).rgb;
      rgb=mix(rgb,.19*blur, .44*speedBlur*(1.-.9*board));
      float remote=smoothstep(4.,14.,range);
      rgb=mix(rgb,vec3(.001,.008,.012),swept*remote*.908);
      rgb*=1.-swept*.24*(1.-lamp);
      rgb+=vec3(.047,.102,.12)*swept*step(.0,z)*(.09+grain*.035)*(1.-exp(-range*.16));
    }
    rgb=mix(rgb,vec3(.001,.006,.012),rock*abyss*mix(.39,.93,passage));
    rgb*=1.-smoothstep(.159,.542,edge)*.512;
    rgb*=vec3(1.023,1.031,1.085);
    rgb=max(vec3(0.),rgb-.00142);
    rgb=rgb/(.881+rgb*.436);
    rgb=pow(rgb,vec3(1.101,1.091,1.072));
    gl_FragColor=vec4(rgb,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(grain-.5)*.016;
   }
   `
 }));
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 quad.frustumCulled=false;
 function paint(scene,f){
  renderer.getDrawingBufferSize(size);
  if(target.width!==size.x||target.height!==size.y){target.setSize(size.x,size.y);u.texel.value.set(1/size.x,1/size.y)}
  stone.update(scene,f);u.closeup.value=f.specimen?1:0;
  u.sapphire.value=f.blue?1:0;u.clock.value=f.t;u.lens.value=f.cam.projectionMatrixInverse;u.eye.value=f.cam.matrixWorld;
  u.aspect.value=f.aspect;u.sink.value=f.fall||0;u.depthFall.value=f.dropped||0;u.blackout.value=f.eclipse;u.passage.value=f.dive;u.field.value=f.flow;
  renderer.setRenderTarget(target);renderer.render(scene,f.cam);renderer.setRenderTarget(null);renderer.render(quad,cam);
 }
 return {paint,dispose(){quad.geometry.dispose();quad.material.dispose();target.dispose();stone.dispose();swell.dispose()}};
}
