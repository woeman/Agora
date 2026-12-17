import * as T from 'three';

// Submerged particles have depth, arbitrary periods and a phase delay in
// the current. Attached fronds follow the same water at the projected root.
const current=`
 uniform float hour,ratio,eclipse,approach,awake,pressure;
 uniform vec4 hand;
 uniform sampler2D wake;
 vec3 curl(vec3 p,float t){
  float wave=.413*t-.53*p.y+.35*p.z,turn=.58*p.x+.22*t-.48*p.z;
  return vec3(sin(wave)+.35*sin(2.4*turn-.58*t),.39*cos(wave+turn),.6*cos(turn)+.26*sin(wave*1.37));
 }
 vec3 disturb(vec4 clip){
  vec2 uv=clip.xy/max(.001,clip.w);
  vec2 delta=(uv-hand.xy)*vec2(ratio,1.);
  float kick=pressure*exp(-25.*dot(delta,delta));
  vec2 v=hand.zw/(1.+length(hand.zw));
  vec3 liquid=texture2D(wake,clamp(.5+.5*uv,.002,.998)).rgb;
  vec2 nudge=(.82*delta+.46*vec2(-delta.y,delta.x)+.052*v)*kick;
  nudge+=.135*(liquid.xy-vec2(.50196));
  float gain=awake*smoothstep(.35,1.1,clip.w)*(1.-smoothstep(.84,1.18,max(abs(uv.x),abs(uv.y))));
  return gain*vec3(nudge/vec2(ratio,1.),max(kick,liquid.b));
 }
`;
export function createTide(scene,q=1){
 let seed=52071;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const between=(a,b)=>a+(b-a)*random();
 const U=value=>({value});
 const uniforms={hour:U(0),ratio:U(1),eclipse:U(0),approach:U(0),awake:U(1),hand:U(new T.Vector4()),wake:U(null),pressure:U(0),east:U(0),west:U(0)};
 const attr=(g,name,a,n=3)=>g.setAttribute(name,new T.Float32BufferAttribute(a,n));
 const N=[1570,2850,4260][q],minutes=[],grain=[],air=[];
 for(let i=0;i<N;i++){
  minutes.push(between(-10,15),between(-4,14),between(-8,17.4));
  grain.push(random(),random(),random(),random());
  air.push(0,0,0);
 }
 // Small bubbles escape in pulses from joints in the wall.
 for(const [x,y,z,H,scale] of [[-1.2,2.2,8.36,7.1,.9],[.48,-1.2,1.97,8,.61],[7.02,-.67,-1.1,6.86,.7],[5.43,1.86,7.93,7.6,1.04],[-2.17,-3.8,-5.19,15.9,.91],[2.08,.2,6.8,7.6,.47]]){
  const key=random(),n=[12,21,29][q];
  for(let i=0;i<n;i++){
   minutes.push(x+between(-.052,.052),y,z+between(-.051,.051));
   grain.push(random(),random(),random(),random());
   air.push(scale,H,key);
  }
 }
 const plume=new T.BufferGeometry();
 attr(plume,'position',minutes);attr(plume,'grain',grain,4);attr(plume,'vent',air);
 const snow=new T.Points(plume,new T.ShaderMaterial({
  uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  vertexShader:current+`
   attribute vec4 grain;
   attribute vec3 vent;
   varying vec4 haze;
   varying vec2 detail;
   void main(){
    vec3 p=position;
    float t=hour,age=0.,live=1.;
    bool gas=vent.x>0.;
    if(gas){
     age=fract(vent.z+.037*t+grain.w*.176);
     p.y+=age*vent.y;
     float spread=.014+.131*age;
     p.xz+=vec2(sin(3.15*t+grain.x*41.),cos(3.7*t+grain.z*83.))*spread;
     p+=curl(p,t)*(.035+.39*age);
     live=smoothstep(.0,.048,age)*(1.-smoothstep(.74,.98,age));
    }else{
     p.y=mod(position.y+4.-t*(.023+.062*grain.z),18.)-4.;
     p.x=mod(position.x+10.+t*(.067+.069*grain.y),25.)-10.;
     p+=curl(p,t+2.1*grain.w)*(.251+.54*grain.y);
     live=smoothstep(-4.,-2.6,p.y)*(1.-smoothstep(12.,14.,p.y));
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vec4 clip=projectionMatrix*mv;
    float depth=max(.1,-mv.z);
    vec3 drift=disturb(clip);
    clip.xy+=drift.xy*clip.w*(.37+.77*grain.w)*(.51+.53*smoothstep(15.,20.,p.z));
    gl_Position=clip;
    float angle=clip.x/max(.001,clip.w);
    float textZone=mix(1.,.12,(1.-smoothstep(-.38,-.12,angle))*smoothstep(.89,1.31,ratio)*(1.-approach));
    float fade=live*textZone*smoothstep(.57,2.27,depth)*(1.-smoothstep(18.,32.,depth));
    fade*=mix(1.,.33,approach);
    float shaft=exp(-.057*pow(abs(p.x+.42*(p.y-4.)-2.57+.63*sin(t*.43)),2.));
    float lens=1.-smoothstep(1.85,5.2,depth);
    float glimmer=.38+.62*pow(.5+.5*cos(t*(.51+grain.w*1.85)+grain.x*34.),3.);
    float lit=(.24+.66*shaft+.15*glimmer)*(1.-.81*eclipse);
    if(gas){
     gl_PointSize=clamp(vent.x*(41.+85.*grain.x*grain.x)/depth,1.1,17.);
     haze=vec4(.6,.92,1.,fade*lit*(.44+.51*grain.w));
    }else{
     gl_PointSize=clamp((13.+37.*pow(grain.w,5.))/depth,1.35,5.2)+lens*(1.5+4.9*grain.w);
     float plankton=smoothstep(.927,.985,grain.x);
     vec3 tint=mix(vec3(.59,.81,.75),vec3(.73,.77,.54),grain.y);
     tint=mix(tint,vec3(.12,.91,.95),plankton);
     float alpha=(.049+.217*grain.z*grain.z+.29*plankton)*lit;
     alpha*=(.6+.57*glimmer)*(1.-.84*lens);
     haze=vec4(tint,fade*(alpha+.21*drift.z*(.4+plankton)));
    }
    detail=vec2(vent.x,grain.x);
   }`,
  fragmentShader:`
   varying vec4 haze;
   varying vec2 detail;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float g=0.;
    if(detail.x>0.){
     p.y*=1.06+.14*detail.y;
     float r=length(p);
     // The reflected sliver and the softer refracted highlight leave
     // a window of clear water through the bubble.
     vec2 lamp=vec2(-.57,-.71);
     float upper=max(0.,dot(p,lamp)),low=max(0.,-dot(p,lamp));
     float shell=exp(-70.*(r-.73)*(r-.73));
     g=(.092+.65*upper+.26*low)*shell;
     g+=.81*exp(-61.*dot(p-lamp*.63,p-lamp*.63));
     g+=.25*exp(-18.*dot(p+lamp*.5,p+lamp*.5));
     g*=1.-smoothstep(.75,1.,r);
    }else g=1.-smoothstep(.025,.94,length(p));
    gl_FragColor=vec4(haze.rgb,g*haze.a);
    #include <colorspace_fragment>
   }`
 }));
 snow.name='Near water · suspended grains and silver vents';
 snow.frustumCulled=false;snow.renderOrder=12;scene.add(snow);

 // Laminaria cling to the pier in irregular groups. Tapered blades
 // self-occlude as they wind in and out of the light.
 const leaves=new T.BufferGeometry(),xyz=[],uv=[],dna=[],ix=[];
 function frond(x,y,z,len,wide,tilt,phase,side,margin=1){
  const count=Math.ceil(len*[9,15,22][q])+4;
  const rib=q===0?2:4;
  const base=xyz.length/3;
  const twist=between(.94,2.31),hue=random(),radius=Math.min(.09,len*.079);
  const kink=between(.38,1.22),split=between(.49,.85);
  for(let i=0;i<=count;i++){
   const t=i/count,h=t*len;
   const turn=phase+twist*h+1.42*Math.sin(h*3.14+phase);
   const core=x+tilt*t+radius*(Math.sin(phase+h*4.16)-Math.sin(phase));
   const fall=y-h+.048*t*Math.cos(h*5+phase);
   const depth=z+radius*Math.sin(h*2.71);
   const w=wide*(.23+.77*Math.pow(Math.max(0,Math.sin(t*Math.PI)),.53))*(1-.16*Math.sin(h*12+phase))*(1-t**8);
   for(let j=0;j<=rib;j++){
    const a=j/rib*2-1;
    const jag=.85+.17*Math.sin(h*22.4+a*1.18)+.107*random();
    const b=a*w*jag*(1-.42*Math.exp(-(((t-split)*48)**2))*(a>0?1:0));
    const bow=.31*w*(1-a*a);
    xyz.push(core+Math.cos(turn)*b-Math.sin(turn)*bow,fall+.23*b*Math.sin(h*9+phase),depth+Math.sin(turn)*b+Math.cos(turn)*bow);
    uv.push(a,t);
    dna.push(side,phase,hue,margin*t*kink);
    const idx=base+i*(rib+1)+j;
    if(i&&j)ix.push(idx-rib-2,idx-rib-1,idx,idx-rib-2,idx,idx-1);
   }
  }
 }
 for(let side of [-1,1]){
  const x=side<0?-1.453:5.86;
  const directions=side<0?1:-1;
  const rows=side<0?[5.21,3.9,2.18,3.48,1.74,1.87,4.04]:[3.8,4.72,1.79,2.64,4.05];
  for(const [j,len] of rows.entries()){
   const up=j<2?0:between(.2,.86);
   frond(x+between(-.118,.154),8.02+up,9.064+between(-.065,.171),len,j<2?.092:between(.026,.058),directions*(j<2?.213:between(.185,.66)),random()*6.28,side);
  }
  for(let i=0;i<(q?21:12);i++){
   const d=between(.047,1.88);
   const root=7.65+2.36*Math.sqrt(Math.max(.01,1-(1-d/3.74)**2));
   frond(x+directions*d,root,9.04+random()*.11,between(.22,1.1),between(.009,.041),directions*between(-.146,.195),random()*6.28,side,.63);
  }
 }
 attr(leaves,'position',xyz);attr(leaves,'uv',uv,2);attr(leaves,'dna',dna,4);leaves.setIndex(ix);
 const growth=new T.Mesh(leaves,new T.ShaderMaterial({
  uniforms,side:T.DoubleSide,
  vertexShader:current+`
   uniform float east,west;
   attribute vec4 dna;
   varying vec4 leaf;
   varying vec3 world;
   void main(){
    vec3 p=position;
    p.x+=dna.x>0.?east:west;
    float sway=dna.w;
    p+=curl(p,hour)*sway*vec3(.25,.058,.148);
    p.x+=.066*sway*sin(.83*hour+2.43*p.y+dna.y);
    vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
    vec3 drift=disturb(clip);
    p+=vec3(drift.xy*.76,drift.z*.065)*sway;
    world=p;
    leaf=vec4(uv,dna.zy);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   uniform float eclipse;
   varying vec4 leaf;
   varying vec3 world;
   void main(){
    vec3 n=normalize(cross(dFdx(world),dFdy(world)));
    vec3 eye=normalize(cameraPosition-world);
    vec3 key=normalize(vec3(-.36,.84,-.42));
    float x=leaf.x,h=leaf.y;
    float vein=sin(x*16.+2.*sin(h*13.+leaf.w))*.5+.5;
    float midrib=exp(-18.*abs(x));
    float edge=smoothstep(.7,.99,abs(x));
    float glow=.12+.88*abs(dot(n,key));
    float gloss=pow(abs(dot(n,normalize(eye+key))),12.);
    float tint=.5+.5*sin(leaf.w+12.8*h+sin(19.*h));
    vec3 olive=mix(vec3(.017,.042,.017),vec3(.123,.098,.024),.64*leaf.z+.36*tint);
    vec3 c=olive*(.49+.89*vein+.33*midrib)*glow;
    c+=vec3(.099,.079,.029)*edge*glow+vec3(.13,.184,.153)*gloss*(.17+.69*tint);
    c*=.46+.43*smoothstep(0.,.14,h);
    c*=1.-.87*eclipse;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 }));
 growth.name='Hanging laminaria · the two piers';growth.frustumCulled=false;scene.add(growth);
 return f=>{
  const a=uniforms,p=f.pointer;
  a.hour.value=f.t;a.ratio.value=f.aspect;a.eclipse.value=f.eclipse;
  a.approach.value=f.dive;a.awake.value=f.still?0:1;
  a.hand.value.set(p.x,p.y,p.vx,p.vy);a.pressure.value=p.power;
  a.wake.value=f.flow;
  const portrait=1-T.MathUtils.smoothstep(f.aspect,.83,1.21),wide=T.MathUtils.smoothstep(f.aspect,1.81,2.5);
  a.east.value=portrait*(1.83+Math.max(0,f.aspect-.48)*5.7)+2.11*wide;
  a.west.value=-1.51*wide;
  growth.visible=f.dive<.78;
 };
}
