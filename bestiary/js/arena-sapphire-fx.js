// Sapphire Night's living water, fire and atmosphere. These are scene meshes,
// not an overlay: perspective, depth and the surrounding architecture remain real.
// The clock is visual only and never consumes the game's random sequence.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {burn} from './firelight.js';
import {sapphirePoolGeometry} from './sapphire-landscape.js';

const TAU = Math.PI * 2;
const fract = n => n - Math.floor(n);
const clamp = (n,a=0,b=1) => Math.max(a,Math.min(b,n));
const smooth = (a,b,n) => { const x=clamp((n-a)/(b-a)); return x*x*(3-2*x); };
const hash = (x,y) => fract(Math.sin(x*127.1+y*311.7)*43758.5453123);
const GLSL_NOISE = `
  float hash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
  float noise2(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
    float a=hash2(i),b=hash2(i+vec2(1.,0.)),c=hash2(i+vec2(0.,1.)),d=hash2(i+vec2(1.,1.));
    return a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y;}
  float cloudNoise(vec2 p){float sum=0.,w=.55;for(int i=0;i<4;i++){
    sum+=w*noise2(p);p=vec2(p.x*1.73+p.y*.31+2.4,p.y*1.83-p.x*.29-1.7);w*=.5;}return sum;}
`;
const COLOR_OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

function addAttribute(geometry,name,value) {
  geometry.setAttribute(name,new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(value),1));
  return geometry;
}
function seeded(seed=48371) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

export function createSapphireEffects({root,lite=false,still=false,waterY=-.09,channelX=4.2,landscape=null,
  channelWidth=.72,moonPosition=[-11,16,-30],
  braziers=[[-4.65,.85,-3.65],[4.65,.85,-3.65],[-4.65,.85,3.65],[4.65,.85,3.65],[-3,1.9,-6.2],[3,1.9,-6.2]],
  fountains=[{x:-2.45,z:-5.3},{x:2.45,z:-5.3}],
  spillways=[-1,1].flatMap(side=>[-2.75,0,2.75].map(z=>({x:side*4.65,toX:side*4.2,z,top:.92,bottom:-.09,width:.38})))
}={}) {
  if(!root) throw new Error('Sapphire effects need an arena root');
  const group=new T.Group();group.name='sapphire-living-atmosphere';root.add(group);
  const rnd=seeded(),time={value:0},moonCover={value:0},phaseWeight={value:.5},pixelRatio={value:1};
  const moon=new T.Vector3(...moonPosition),clouds=[],lights=[];
  const reflectedFires=braziers.map(([x,y,z])=>new T.Vector4(x,y+.2,z,1));
  // Use one shared repeatable field for the clouds and the illumination probe.
  // Sampling these exact bytes avoids CPU/GPU sin-hash precision differences.
  const cloudSize=128,cloudBytes=new Uint8Array(cloudSize*cloudSize*4);
  function periodicNoise(x,y,period){
    const ix=Math.floor(x),iy=Math.floor(y),fx=fract(x),fy=fract(y),u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    const h=(a,b)=>hash(((a%period)+period)%period,((b%period)+period)%period);
    const a=h(ix,iy),b=h(ix+1,iy),c=h(ix,iy+1),d=h(ix+1,iy+1);
    return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
  }
  for(let y=0;y<cloudSize;y++)for(let x=0;x<cloudSize;x++){
    let n=0,w=.54;
    for(let i=0;i<4;i++){const period=4*2**i;n+=w*periodicNoise(x/cloudSize*period,y/cloudSize*period,period);w*=.5;}
    const k=(y*cloudSize+x)*4,value=Math.round(clamp(n)*255);cloudBytes[k]=cloudBytes[k+1]=cloudBytes[k+2]=value;cloudBytes[k+3]=255;
  }
  const cloudField=new T.DataTexture(cloudBytes,cloudSize,cloudSize,T.RGBAFormat);
  cloudField.wrapS=cloudField.wrapT=T.RepeatWrapping;cloudField.minFilter=cloudField.magFilter=T.LinearFilter;cloudField.generateMipmaps=false;cloudField.needsUpdate=true;
  function sampleCloud(x,y){
    const px=fract(x)*cloudSize-.5,py=fract(y)*cloudSize-.5,ix=Math.floor(px),iy=Math.floor(py),u=fract(px),v=fract(py);
    const pixel=(a,b)=>cloudBytes[((((b%cloudSize)+cloudSize)%cloudSize)*cloudSize+((a%cloudSize)+cloudSize)%cloudSize)*4]/255;
    const a=pixel(ix,iy),b=pixel(ix+1,iy),c=pixel(ix,iy+1),d=pixel(ix+1,iy+1);
    return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
  }
  const diagnostics=root.userData.sapphireEffects={time:0,phase:'planning',cloudCover:0,waterSurfaces:0,
    spillways:spillways.length,fountains:fountains.length,flames:braziers.length,cloudLayers:lite?2:3,
    mistRibbons:lite?4:7,particles:0,landscapeRoutes:landscape?.routes.filter(r=>!r.existing).length||0,
    landscapePools:landscape?.pools.length||0,lite,still};

  // One draw call carries every stream and pool. The moving normals and broken
  // moon path are deliberately quieter than the pale stone and selection marks.
  const waterParts=[];
  function waterPart(geometry,flow=0,round=0,speed=1,depth=.46,formal=0) {
    const count=geometry.attributes.position.count;
    addAttribute(geometry,'aFlow',flow);addAttribute(geometry,'aRound',round);addAttribute(geometry,'aSpeed',speed);
    addAttribute(geometry,'aDepth',depth);addAttribute(geometry,'aFormal',formal);
    if(!geometry.attributes.aTravel){
      const travel=new Float32Array(count);for(let i=0;i<count;i++)travel[i]=geometry.attributes.uv.getY(i);
      geometry.setAttribute('aTravel',new T.BufferAttribute(travel,1));
    }
    if(!geometry.attributes.aDirection){
      const direction=new Float32Array(count*2);for(let i=0;i<count;i++)direction[i*2+1]=1;
      geometry.setAttribute('aDirection',new T.BufferAttribute(direction,2));
    }
    waterParts.push(geometry);
  }
  for(const side of [-1,1]) {
    const g=new T.PlaneGeometry(channelWidth,8.44,2,lite?24:48);
    g.rotateX(-Math.PI/2).translate(side*channelX,waterY,0);waterPart(g,0,0,.48,.42,1);diagnostics.waterSurfaces++;
  }
  const lip=new T.PlaneGeometry(7.2,.18,lite?24:42,1);lip.rotateX(-Math.PI/2).translate(0,waterY,4.25);waterPart(lip,0,0,.45,.28,1);diagnostics.waterSurfaces++;
  function ribbon(points,width,flow=1,speed=1,depth=.45,formal=0) {
    const positions=[],uv=[],indices=[],travel=[],direction=[],across=flow===3?(lite?2:4):1;
    let distance=0;
    points.forEach((p,i)=>{
      const previous=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
      const dx=next[0]-previous[0],dz=next[2]-previous[2],l=Math.hypot(dx,dz)||1;
      const sx=Math.abs(dx)+Math.abs(dz)<.0001 ? 1 : -dz/l, sz=Math.abs(dx)+Math.abs(dz)<.0001 ? 0 : dx/l;
      const w=(p[3]??width)*(flow===3?1:.86+.14*Math.sin(i/Math.max(1,points.length-1)*Math.PI))*.5;
      if(i)distance+=Math.hypot(p[0]-previous[0],p[1]-previous[1],p[2]-previous[2]);
      for(let k=0;k<=across;k++){
        const u=k/across,offset=(u*2-1)*w;
        positions.push(p[0]+sx*offset,p[1],p[2]+sz*offset);uv.push(u,i/(points.length-1));
        travel.push(p[4]??distance);direction.push(p[5]??dx/l,p[6]??dz/l);
        if(i&&k){const n=i*(across+1)+k,previousRow=n-(across+1);indices.push(previousRow-1,previousRow,n-1,n-1,previousRow,n);}
      }
    });
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('aTravel',new T.Float32BufferAttribute(travel,1));
    g.setAttribute('aDirection',new T.Float32BufferAttribute(direction,2));
    g.setIndex(indices);g.computeVertexNormals();waterPart(g,flow,0,speed,depth,formal);
    g.userData.sampleCount=points.length;g.userData.verticesPerSample=across+1;return g;
  }
  for(const s of spillways) {
    const points=[];
    for(let i=0;i<=(lite?10:16);i++) {
      const p=i/(lite?10:16),q=Math.sin(p*Math.PI/2);
      points.push([s.x+(s.toX-s.x)*q,s.top+(s.bottom-s.top)*p*p,s.z]);
    }
    ribbon(points,s.width);
  }
  for(const f of fountains) {
    for(const [r,y] of [[.70,.12],[.33,.82]]) {
      const g=new T.CircleGeometry(r,lite?24:40);g.rotateX(-Math.PI/2).translate(f.x,y,f.z);waterPart(g,0,1,.46,.24,1);diagnostics.waterSurfaces++;
    }
    const n=lite?6:10;
    for(let i=0;i<n;i++) {
      const a=i/n*TAU,points=[];
      for(let j=0;j<=10;j++){const p=j/10,r=.30+.36*p;points.push(new T.Vector3(f.x+Math.cos(a)*r,.83+.22*p-.91*p*p,f.z+Math.sin(a)*r));}
      waterPart(new T.TubeGeometry(new T.CatmullRomCurve3(points),lite?8:14,.016,4,false),2);
    }
    // A fine central plume splits into three strands and falls back into the upper bowl.
    for(let i=0;i<3;i++) {
      const points=[],a=i*TAU/3;
      for(let j=0;j<=12;j++){const p=j/12;points.push(new T.Vector3(f.x+Math.cos(a)*p*.15,.83+2.76*p*(1-p),f.z+Math.sin(a)*p*.15));}
      waterPart(new T.TubeGeometry(new T.CatmullRomCurve3(points),lite?10:16,.014,4,false),2);
    }
  }
  if(landscape){
    for(const pool of landscape.pools){
      waterPart(sapphirePoolGeometry(pool,{lite}),0,1,pool.formal?.28:.22,pool.formal?.66:.9,pool.formal?1:0);
      diagnostics.waterSurfaces++;
    }
    for(const route of landscape.routes){
      if(route.existing)continue;
      const formal=route.kind==='aqueduct'||route.kind==='canal';
      const depth=route.kind==='stream'?.72:route.kind==='outlet'?.42:.34;
      const g=ribbon(route.samples.map(p=>[p.x,p.y,p.z,p.width,p.along,p.tx,p.tz]),route.width,route.kind==='cascade'?1:3,route.speed,depth,formal?1:0);
      g.userData.routeId=route.id;
      diagnostics.waterSurfaces++;
    }
  }
  let offset=0;const flowRoutes=[];
  for(const g of waterParts){
    if(g.userData.routeId)flowRoutes.push({id:g.userData.routeId,offset,count:g.attributes.position.count,
      samples:g.userData.sampleCount,verticesPerSample:g.userData.verticesPerSample});
    offset+=g.attributes.position.count;
  }
  const waterGeometry=mergeGeometries(waterParts,false);waterParts.forEach(g=>g.dispose());
  const waterMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{uNocturne:{value:0},uTime:time,uCover:moonCover,uMoon:{value:moon.clone().normalize()},uField:{value:cloudField},
      uFire:{value:reflectedFires.length?reflectedFires:[new T.Vector4()]}},
    vertexShader:`
      uniform float uTime;attribute float aFlow,aRound,aTravel,aSpeed,aDepth,aFormal;attribute vec2 aDirection;
      varying vec3 vWorld;varying vec2 vUv,vDirection;varying float vFlow,vRound,vTravel,vSpeed,vDepth,vFormal;
      void main(){vec3 p=position;vUv=uv;vFlow=aFlow;vRound=aRound;vTravel=aTravel;vDirection=aDirection;vSpeed=aSpeed;vDepth=aDepth;vFormal=aFormal;
        if(aFlow<.5)p.y+=(.009*sin(p.z*8.1-uTime*1.75)+.006*sin(p.x*15.+p.z*3.1+uTime*.91))*(.4+.6*aSpeed);
        else if(aFlow>2.5)p.y+=.010*sin(aTravel*6.4-uTime*2.4*aSpeed)+.006*sin(uv.x*11.+aTravel*3.2-uTime*aSpeed);
        else {float wave=sin(uv.y*28.-uTime*6.1+position.z)*.008;p.z+=wave;p.x+=wave*.45;}
        vec4 world=modelMatrix*vec4(p,1.);vWorld=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`
      uniform float uTime,uCover,uNocturne;uniform vec3 uMoon;uniform sampler2D uField;
      uniform vec4 uFire[${Math.max(1,braziers.length)}];
      varying vec3 vWorld;varying vec2 vUv,vDirection;varying float vFlow,vRound,vTravel,vSpeed,vDepth,vFormal;
      void main(){float falling=step(.5,vFlow)*(1.-step(2.5,vFlow)),river=step(2.5,vFlow),t=uTime;
        vec2 q=vWorld.xz;
        float flow=mix(sin(q.y*11.-t*2.4+sin(q.x*13.+t)*1.8),sin(vTravel*9.-t*4.8*vSpeed+sin(vUv.x*8.+t*.6)*1.3),river);
        vec2 drift=mix(vec2(t*.19,-t*.31),-vDirection*t*.40*vSpeed,river);
        // Shared filtered mineral noise gives small glints rather than a field
        // of broad white blobs. Calm basins use slower, shallower normals.
        float broad=texture2D(uField,q*.16+drift*.045).r;
        float fine=texture2D(uField,q*.83+drift*.11+vec2(.31,.57)).r;
        float facets=broad*.63+fine*.37;
        float alongWave=.075*cos(vTravel*6.4-t*2.4*vSpeed);
        vec2 ripple=mix(vec2(.11*cos(q.x*15.+q.y*3.1+t*.91),.10*cos(q.y*8.1-t*1.75)),vDirection*alongWave+vec2(-vDirection.y,vDirection.x)*.065*cos(vUv.x*11.+vTravel*3.2-t*vSpeed),river);
        ripple*=mix(.40+vSpeed*.50,1.,river);
        ripple+=(vec2(broad,fine)-.5)*.045;
        vec3 N=normalize(vec3(ripple.x,1.,ripple.y));
        vec3 V=normalize(cameraPosition-vWorld);float fresnel=pow(1.-max(0.,dot(N,V)),3.);
        float moonPath=pow(max(0.,dot(reflect(-uMoon,N),V)),92.)*(.3+.7*facets)*(1.-.65*uCover);
        float edge=clamp(vRound>.5?1.-length((vUv-.5)*2.):min(vUv.x,1.-vUv.x)*2.,0.,1.);
        float depth=vDepth*(.24+.76*smoothstep(.02,.72,edge));
        float shallow=1.-smoothstep(.12,.72,depth);
        vec3 col=mix(vec3(.027,.105,.112),vec3(.008,.029,.053),depth);
        col+=vec3(.055,.105,.14)*facets*.37;
        col=mix(col,vec3(.18,.31,.40),fresnel*.55);
        col+=moonPath*vec3(.38,.58,.75);
        // Fine broken lips stay attached to their bank. Wider streams develop
        // more uneven foam; formal channels keep a narrow silver meniscus.
        float lacing=smoothstep(.43,.61,fine+.12*flow);
        float foam=(1.-smoothstep(.012,mix(.14,.065,vFormal),edge))*(.035+.16*lacing);
        float broken=pow(max(0.,flow),15.)*smoothstep(.47,.63,fine)*river*.055;
        col+=(foam+broken)*vec3(.32,.46,.48);
        // A subdued caustic web is visible in shallow water, beneath the small
        // reflected ripples. Alpha also reveals the real basin floor/mosaics.
        vec2 bent=q*7.4+vec2(sin(q.y*2.8+t*.28),cos(q.x*3.2-t*.21))*.84;
        float web=abs(sin(bent.x)*cos(bent.y));
        float caustic=pow(1.-smoothstep(.025,.14,web),2.);
        col+=caustic*shallow*(.012+.018*vFormal)*vec3(.45,.79,.68);
        float poolRipples=pow(max(0.,sin(length((vUv-.5)*2.)*43.-t*2.6)),18.)*(1.-smoothstep(.15,1.,length((vUv-.5)*2.)))*vRound;
        col+=poolRipples*(1.-vDepth)*vec3(.024,.045,.055);
        // Every reflection takes its heat from the same burn sample as the
        // matching flame and light. Geometry/camera determine its position.
        vec3 copper=vec3(0.);
        for(int i=0;i<${Math.max(1,braziers.length)};i++){
          vec3 delta=uFire[i].xyz-vWorld;float dist2=dot(delta,delta);
          vec3 L=normalize(delta);
          float reflected=pow(max(0.,dot(reflect(-L,N),V)),48.);
          if(uNocturne>.5){
            float glitter=pow(max(0.,dot(reflect(-L,N),V)),19.);
            float penumbra=exp(-1.65*length(delta.xz));
            copper+=vec3(1.49,.38,.057)*uFire[i].w*(glitter*.62+.39*penumbra)*(.21+facets*facets*2.)/(1.+dist2*.10);
          }
          col+=vec3(.86,.31,.055)*reflected*uFire[i].w*(.45+.55*facets)/(1.+dist2*.16);
        }
        float tube=step(1.5,vFlow)*(1.-river);
        float stream=mix(vTravel*.84,vUv.x,tube);
        float across=mix(vUv.x,vUv.y,tube);
        float strands=.5+.5*sin(across*39.+sin(stream*14.-t*3.8)*1.6);
        float rushing=.5+.5*sin(stream*47.-t*9.2+across*13.);
        float beads=.65+.35*sin(stream*87.-t*14.3+across*23.);
        vec3 streamCol=vec3(.014,.046,.066)+vec3(.13,.24,.29)*pow(strands,7.)
          +vec3(.026,.052,.063)*rushing;
        streamCol+=pow(max(0.,rushing*beads),9.)*vec3(.12,.19,.20);
        col=mix(col,streamCol,falling);
        float feather=smoothstep(0.,.08,across)*(1.-smoothstep(.92,1.,across));
        float surfaceAlpha=.52+.34*depth+.08*fresnel;
        float alpha=mix(surfaceAlpha,(.28+.43*pow(strands,2.))*beads*feather,falling);
        if (uNocturne>.5) {
          // Moonlight traces the spillway curtains, the landing rings and
          // the running current. Waves stay on their existing flow paths.
          float d=length(vec2(abs(q.x)-4.20,mod(q.y+1.375,2.75)-1.375));
          float glint=pow(.5+.5*sin(d*42.-t*5.+broad*3.),5.)*exp(-d*3.);
          float bath=length(vec2(abs(q.x)-2.45,q.y+5.30));
          // Ripples cut the vertical reflections into short, moving facets.
          vec2 chopUV=vec2(q.x+.085*sin(q.y*9.4+t*1.78+fine*4.),q.y+.044*cos(q.x*9.+t*.82));
          float chop=texture2D(uField,chopUV*vec2(.71,3.7)+vec2(t*.026,-.12*t)).r;
          float shimmer=texture2D(uField,chopUV*vec2(1.56,6.3)+vec2(-.06*t,.19*t)).r;
          float fleck=smoothstep(.58,.86,.58*shimmer+.36*chop+.17*fine);
          float wake=exp(-2.8*d);
          float fringe=smoothstep(.05,.71,edge);
          float moonGilt=pow(max(0.,dot(reflect(-uMoon,N),V)),31.)*(1.-.63*uCover);
          float riffle=smoothstep(.32,.77,.50*shimmer+.50*chop);
          float lip=1.-smoothstep(.0,.119,edge);
          float glass=(.12+1.47*riffle)*(.49+.61*fine);
          vec3 water=mix(vec3(.001,.004,.018),vec3(.002,.024,.058),fringe);
          water+=vec3(.009,.045,.099)*glass*(1.44*chop+fine+.22*flow);
          water+=vec3(.25,.59,.97)*fleck*(.09+.45*glint+moonGilt+.35*wake);
          water+=vec3(.065,.31,.57)*(glint*.79+wake*(.32+chop)*.78);
          water+=vec3(.11,.44,.77)*max(0.,1.-bath)*(.32+.67*fleck+.24*poolRipples);
          water+=copper*(.09+1.94*riffle*riffle)+vec3(.18,.32,.52)*moonGilt*facets*glass;
          water*=.31+.69*fringe;
          water+=vec3(.19,.38,.46)*(lip*fleck+glint*chop+pow(wake,2.)*riffle);
          water+=vec3(.24,.47,.72)*pow(riffle,4.)*(.11+.83*glint+.53*fresnel);
          // Travelling filaments accelerate over the lip and separate as
          // they fall. Fine aerated edges are brightest near the impact.
          vec2 threadUV=vec2(across*2.4,stream*.49-t*.52);
          float thread=texture2D(uField,threadUV+sin(stream*6.-t*3.2)*.061).r;
          float froth=texture2D(uField,threadUV*vec2(1.91,3.7)).g;
          float plume=smoothstep(.19,.84,thread*.61+froth*.43);
          vec3 spray=vec3(.049,.21,.37)+vec3(.28,.51,.73)*plume;
          spray+=vec3(.7,.85,.91)*(pow(froth,4.)+.40*pow(strands,12.)*plume);
          col=mix(col*.17+water,spray,falling);
          alpha=mix(.94,feather*(.40+.53*plume),falling);
        }
        gl_FragColor=vec4(col,alpha);${COLOR_OUT}
      }`});
  const water=new T.Mesh(waterGeometry,waterMaterial);water.name='sapphire-water';water.renderOrder=1;
  water.userData.flowRoutes=flowRoutes;group.add(water);

  // Landings and actual wet rocks share one very light contact pass. A rock's
  // eddy is moved just inside its surveyed channel and points downstream.
  const wakeSources=(landscape?.impacts||[]).map(p=>({...p,kind:0}));
  for(const contact of landscape?.contacts||[]){
    let sample=null,distance=Infinity;
    for(const route of landscape.routes.filter(r=>r.kind==='stream'||r.kind==='outlet'))for(const p of route.samples){
      const d=Math.hypot(p.x-contact.x,p.z-contact.z);
      if(d<distance){sample=p;distance=d;}
    }
    if(!sample)continue;
    const radius=Math.min(contact.radius*1.7,sample.width*.35);
    wakeSources.push({x:contact.x+(sample.x-contact.x)*.55+sample.tx*radius*.24,
      y:sample.y+.017,z:contact.z+(sample.z-contact.z)*.55+sample.tz*radius*.24,
      radius,tx:sample.tx,tz:sample.tz,kind:1,seed:wakeSources.length*1.73});
  }
  diagnostics.contactWakes=wakeSources.length;
  if(wakeSources.length){
    const wakeGeometry=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),seeds=new Float32Array(wakeSources.length),kinds=new Float32Array(wakeSources.length);
    wakeGeometry.setAttribute('aSeed',new T.InstancedBufferAttribute(seeds,1));
    wakeGeometry.setAttribute('aWake',new T.InstancedBufferAttribute(kinds,1));
    const wakeMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{uTime:time},vertexShader:`attribute float aSeed,aWake;varying vec2 vUv;varying float vSeed,vWake;
        void main(){vUv=uv;vSeed=aSeed;vWake=aWake;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float uTime;varying vec2 vUv;varying float vSeed,vWake;${GLSL_NOISE}
        void main(){vec2 p=(vUv-.5)*2.;float r=length(p),angle=atan(p.y,p.x);
          float broken=.35+.65*noise2(vec2(angle*2.4+vSeed,r*8.-uTime*.5));
          float ring=pow(max(0.,sin(r*33.-uTime*3.3+vSeed)),13.);
          float alpha=ring*broken*(1.-smoothstep(.08,.96,r))*smoothstep(0.,.07,r)*.29;
          if(vWake>.5){
            vec2 eddy=p-vec2(sign(p.x)*.23,.13);float er=length(eddy),ea=atan(eddy.y,eddy.x);
            float coil=pow(max(0.,sin(er*30.-ea*sign(p.x)*2.-uTime*1.5+vSeed)),16.);
            float wake=pow(max(0.,sin(p.y*28.-uTime*2.3+vSeed)),18.);
            alpha=(coil*.18+wake*.035)*broken*(1.-smoothstep(.15,.98,r))*smoothstep(-.85,-.1,p.y);
          }
          gl_FragColor=vec4(vec3(.27,.43,.46),alpha);${COLOR_OUT}}`});
    const wakes=new T.InstancedMesh(wakeGeometry,wakeMaterial,wakeSources.length),placement=new T.Object3D();
    wakeSources.forEach((p,i)=>{
      placement.position.set(p.x,p.y+.015,p.z);
      placement.rotation.y=p.kind?Math.atan2(-p.tx,-p.tz):0;
      placement.scale.set(p.radius*(p.kind?.68:1),1,p.radius*(p.kind?1.25:.8));
      placement.updateMatrix();wakes.setMatrixAt(i,placement.matrix);seeds[i]=p.seed;kinds[i]=p.kind;
    });
    wakes.name='sapphire-cascade-wakes';wakes.renderOrder=2;group.add(wakes);
  }

  // The flame is three intersecting, wind-bent tongues per brazier. Every wick
  // stays anchored to its bowl; one burn value also controls its nearby light.
  const flameGeo=new T.PlaneGeometry(.48,.77,4,10).translate(0,.385,0);
  const flameSeeds=new Float32Array(braziers.length*3),flameHeat=new Float32Array(braziers.length*3),
    flameStretch=new Float32Array(braziers.length*3),flameLean=new Float32Array(braziers.length*3),flameStates=[];
  const flameMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.NormalBlending,
    uniforms:{uTime:time},vertexShader:`
      uniform float uTime;attribute float aSeed;attribute float aHeat;attribute float aStretch;attribute float aLean;
      varying vec2 vUv;varying float vSeed;varying float vHeat;
      void main(){vUv=uv;vSeed=aSeed;vHeat=aHeat;vec3 p=position;
        p.x+=pow(uv.y,1.6)*(.19*aLean+.025*sin(uTime*9.+uv.y*8.+aSeed));
        p.y*=aStretch*(.88+.12*sin(aSeed));
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float uTime;varying vec2 vUv;varying float vSeed;varying float vHeat;${GLSL_NOISE}
      void main(){vec2 uv=vUv;float y=uv.y;
        float billow=noise2(vec2(uv.x*7.+vSeed,y*6.-uTime*2.7));
        float centre=.5+.16*y*sin(y*5.-uTime*3.3+vSeed);
        float width=(.40*(1.-pow(y,.85))+.018)*(.58+.64*billow);
        float body=1.-smoothstep(width*.45,width,abs(uv.x-centre));
        float alpha=body*smoothstep(0.,.04,y)*(1.-smoothstep(.72,1.,y))*(.68+.32*billow);
        float core=pow(1.-y,5.)*(1.-smoothstep(.012,.075,abs(uv.x-centre)));
        vec3 col=mix(vec3(.73,.035,.002),vec3(1.,.25,.016),1.-y);
        col=mix(col,vec3(1.,.62,.16),core);
        gl_FragColor=vec4(col*(.78+.12*vHeat),alpha*.91);${COLOR_OUT}}`});
  const flames=new T.InstancedMesh(flameGeo,flameMat,braziers.length*3);flames.name='sapphire-brazier-flames';flames.frustumCulled=false;
  flameGeo.setAttribute('aSeed',new T.InstancedBufferAttribute(flameSeeds,1));
  flameGeo.setAttribute('aHeat',new T.InstancedBufferAttribute(flameHeat,1));
  flameGeo.setAttribute('aStretch',new T.InstancedBufferAttribute(flameStretch,1));
  flameGeo.setAttribute('aLean',new T.InstancedBufferAttribute(flameLean,1));
  const dummy=new T.Object3D();
  braziers.forEach(([x,y,z],i)=>{
    for(let j=0;j<3;j++){const k=i*3+j;dummy.position.set(x,y,z);dummy.rotation.set(0,j*Math.PI/3,0);dummy.scale.setScalar(1);dummy.updateMatrix();flames.setMatrixAt(k,dummy.matrix);flameSeeds[k]=i*2.39996+j*.87;}
  });flames.instanceMatrix.needsUpdate=true;group.add(flames);
  const lightIndices=lite?[0,3]:[0,1,2,3];
  for(const i of lightIndices){const [x,y,z]=braziers[i],p=new T.PointLight(0xffaa52,lite?3.8:3.2,5.2,2);p.position.set(x,y+.23,z);p.name='sapphire-firelight-'+i;group.add(p);lights.push({light:p,index:i,strength:p.intensity});}

  // Drift clouds in actual space between the moon and the court. CPU sampling
  // below uses this same field, so a passing cloud also softens the moonlight.
  const cloudVertex='varying vec2 vUv;varying vec3 vCloudWorld;void main(){vUv=uv;vec4 world=modelMatrix*vec4(position,1.);vCloudWorld=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}';
  for(let i=0;i<(lite?2:3);i++) {
    const cloud={x:i===1?7:0,y:15+(i===1?-3.2:i===2?3.5:0),z:-25-i*1.5,width:70,height:14,seed:i*3.7,opacity:i===0?.65:.31};
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{uTime:time,uSeed:{value:cloud.seed},uOpacity:{value:cloud.opacity},uCloudField:{value:cloudField},uMoon:{value:moon}},vertexShader:cloudVertex,
      fragmentShader:`uniform float uTime;uniform float uSeed;uniform float uOpacity;uniform sampler2D uCloudField;uniform vec3 uMoon;varying vec2 vUv;varying vec3 vCloudWorld;
        void main(){vec2 p=vec2(vUv.x*5.2+uTime*.014+uSeed,vUv.y*3.4+uSeed*.31);
          float n=texture2D(uCloudField,p*.17).r;float edge=smoothstep(0.,.17,vUv.y)*(1.-smoothstep(.72,1.,vUv.y));
          edge*=smoothstep(0.,.08,vUv.x)*(1.-smoothstep(.92,1.,vUv.x));
          float alpha=smoothstep(.36,.68,n)*edge*uOpacity;
          float detail=texture2D(uCloudField,p*.51+vec2(.13,.4)).r;
          vec2 toMoon=(vCloudWorld.xy-uMoon.xy)/17.;float moonRim=exp(-dot(toMoon,toMoon));
          float rim=smoothstep(.36,.46,n)*(1.-smoothstep(.52,.69,n));
          vec3 col=mix(vec3(.039,.052,.095),vec3(.19,.23,.34),smoothstep(.42,.8,n));
          col+=vec3(.15,.19,.25)*rim*moonRim+vec3(.024,.021,.04)*detail;
          gl_FragColor=vec4(col,alpha);${COLOR_OUT}}`});
    const mesh=new T.Mesh(new T.PlaneGeometry(cloud.width,cloud.height),material);mesh.position.set(cloud.x,cloud.y,cloud.z);mesh.name='sapphire-cloud-bank-'+i;mesh.renderOrder=3;group.add(mesh);clouds.push(cloud);
  }
  const haloMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{uCover:moonCover},vertexShader:cloudVertex,fragmentShader:`varying vec2 vUv;uniform float uCover;
      void main(){float r=length((vUv-.5)*2.);float a=exp(-r*r*7.)*(1.-smoothstep(.66,1.,r));
        gl_FragColor=vec4(vec3(.32,.42,.68),a*.16*(1.-.5*uCover));${COLOR_OUT}}`});
  const halo=new T.Mesh(new T.PlaneGeometry(14,14),haloMat);halo.position.copy(moon).multiplyScalar(1.015);halo.lookAt(0,3,0);halo.name='sapphire-moon-halo';halo.renderOrder=-3;group.add(halo);

  // Tall, thin veils climb along the outer walls. The world-space cutout is a
  // second guard against obscuring any playable square, from any camera angle.
  const fogParts=[],fogLocations=[[-5.1,0,0,0,8.8,1.45],[5.1,0,0,0,8.8,1.45],
    [0,0,-8,Math.PI/2,14,2.5],[-7.5,0,-4,0,9,2.5],[7.5,0,-4,0,9,2.5],
    [-4.8,0,3.7,Math.PI/2,2.2,.8],[4.8,0,3.7,Math.PI/2,2.2,.8]].slice(0,lite?4:7);
  if(landscape)fogLocations.push(...[[-11.1,-.4,-8,0,6.2,1.45],[11.1,-.4,-8,0,6.2,1.45],
    [0,2.1,-15.1,Math.PI/2,4.4,1.5],[.4,-1.3,12.1,Math.PI/2,6,.65]].slice(0,lite?2:4));
  diagnostics.mistRibbons=fogLocations.length;
  fogLocations.forEach(([x,y,z,rot,w,h],i)=>{
    const g=new T.PlaneGeometry(w,h,lite?5:10,3).translate(0,h*.5,0);
    // Plane normal points inward from the bank; a loose curved edge prevents a flat curtain.
    const p=g.attributes.position;
    for(let k=0;k<p.count;k++)p.setZ(k,Math.sin(p.getX(k)/w*TAU+i)*.24);
    g.rotateY(Math.PI/2+rot).translate(x,y-.16,z);addAttribute(g,'aSeed',i*1.7);fogParts.push(g);
  });
  const fogGeo=mergeGeometries(fogParts,false);fogParts.forEach(g=>g.dispose());
  const fogMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{uTime:time,uPhase:phaseWeight},vertexShader:`uniform float uTime;attribute float aSeed;
      varying vec2 vUv;varying vec3 vWorld;varying float vSeed;
      void main(){vUv=uv;vSeed=aSeed;vec3 p=position;
        p.y+=sin(p.z*.9+p.x*.7+uTime*.28+aSeed)*.10*uv.y;
        p.x+=sin(p.z*.4+uTime*.17+aSeed)*.12*uv.y;
        vec4 world=modelMatrix*vec4(p,1.);vWorld=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`uniform float uTime;uniform float uPhase;varying vec2 vUv;varying vec3 vWorld;varying float vSeed;${GLSL_NOISE}
      void main(){vec2 p=vec2(vUv.x*4.4+uTime*.038+vSeed,vUv.y*3.2-uTime*.075);
        float curl=cloudNoise(p+vec2(.6*sin(p.y*2.+uTime*.17),.3*sin(p.x*2.)));
        float small=noise2(p*4.1+vec2(uTime*.1,-uTime*.14));
        float body=smoothstep(.33,.73,curl+.1*small);
        float edge=smoothstep(0.,.08,vUv.x)*(1.-smoothstep(.87,1.,vUv.x));
        edge*=smoothstep(0.,.09,vUv.y)*pow(1.-vUv.y,1.4);
        float grid=smoothstep(3.68,4.12,abs(vWorld.x));
        grid=max(grid,1.-smoothstep(-4.85,-4.4,vWorld.z));
        float alpha=body*edge*grid*(.14+.15*uPhase);
        vec3 col=mix(vec3(.26,.31,.43),vec3(.58,.64,.76),curl);
        gl_FragColor=vec4(col,alpha);${COLOR_OUT}}`});
  const mist=new T.Mesh(fogGeo,fogMat);mist.name='sapphire-climbing-mist';mist.renderOrder=4;group.add(mist);

  // Spray, wake droplets and lifted embers share a small, soft point pass.
  const spraySources=[...spillways.map(f=>({x:f.toX,y:waterY+.035,z:f.z,inner:0,spread:.36,height:.30})),
    ...fountains.map(f=>({x:f.x,y:.135,z:f.z,inner:.59,spread:.18,height:.21})),
    ...(landscape?.impacts||[]).map(f=>({x:f.x,y:f.y,z:f.z,inner:0,spread:.42,height:.47}))];
  const sprayCount=(lite?70:150)+(landscape?(lite?48:84):0),emberCount=lite?24:48,total=sprayCount+emberCount;
  const particlePositions=new Float32Array(total*3),particleColors=new Float32Array(total*3),particleFade=new Float32Array(total);
  const particleSeeds=Array.from({length:total},(_,i)=>({phase:rnd(),speed:.6+rnd()*.7,rnd:rnd(),angle:rnd()*TAU,source:i<sprayCount?i%spraySources.length:i%braziers.length}));
  const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(particlePositions,3));pg.setAttribute('color',new T.BufferAttribute(particleColors,3));pg.setAttribute('aFade',new T.BufferAttribute(particleFade,1));
  for(let i=0;i<total;i++){const warm=i>=sprayCount;particleColors.set(warm?[1.,.55,.20]:[.59,.77,.91],i*3);}
  const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending,
    uniforms:{uRatio:pixelRatio},vertexShader:`uniform float uRatio;attribute float aFade;varying vec3 vColor;varying float vFade;
      void main(){vColor=color;vFade=aFade;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(7.,uRatio*50./max(2.,-p.z));}`,
    fragmentShader:`varying vec3 vColor;varying float vFade;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*4.)*(1.-smoothstep(.6,1.,r))*vFade;gl_FragColor=vec4(vColor,a);${COLOR_OUT}}`});
  const particles=new T.Points(pg,pm);particles.frustumCulled=false;particles.name='sapphire-spray-and-embers';group.add(particles);diagnostics.particles=total;

  const starCount=lite?55:110,starPositions=new Float32Array(starCount*3),starSeeds=new Float32Array(starCount);
  for(let i=0;i<starCount;i++){const a=(rnd()-.5)*Math.PI*1.5,e=.12+rnd()*.75,r=58;
    starPositions.set([Math.sin(a)*Math.cos(e)*r,Math.sin(e)*r,-Math.cos(a)*Math.cos(e)*r],i*3);starSeeds[i]=rnd()*TAU;}
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(starPositions,3));sg.setAttribute('aSeed',new T.BufferAttribute(starSeeds,1));
  const sm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{uTime:time,uRatio:pixelRatio},vertexShader:`uniform float uTime;uniform float uRatio;attribute float aSeed;varying float vAlpha;
      void main(){vAlpha=.32+.3*sin(aSeed+uTime*.35)*sin(aSeed+uTime*.35);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=uRatio*(1.+fract(aSeed)*1.1);}`,
    fragmentShader:`varying float vAlpha;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.71,.78,.97,(1.-smoothstep(.1,1.,r))*vAlpha);${COLOR_OUT}}`});
  const stars=new T.Points(sg,sm);stars.name='sapphire-stars';stars.renderOrder=-4;group.add(stars);

  // A small flock leaves the far ruins occasionally. It belongs to the shared
  // visual clock, so pause, reduced motion and hidden tabs freeze the same pose.
  const birdCount=lite?3:5,birdPositions=[-.025,0,.13,.025,0,.13,0,0,-.17,
    0,0,.04,-.27,0,-.025,-.12,0,.15,0,0,.04,.12,0,.15,.27,0,-.025];
  const bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute(birdPositions,3));
  const birdSeeds=new Float32Array(birdCount);for(let i=0;i<birdCount;i++)birdSeeds[i]=i*.73;
  bg.setAttribute('aBird',new T.InstancedBufferAttribute(birdSeeds,1));
  const bm=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{uTime:time},vertexShader:`uniform float uTime;attribute float aBird;varying float vFade;
      void main(){float flight=mod(uTime+aBird*.9,97.)/22.,p=clamp(flight,0.,1.);
        vFade=smoothstep(0.,.08,p)*(1.-smoothstep(.92,1.,p));
        vec3 point=position;point.y+=abs(point.x)*sin(uTime*6.1+aBird*2.7)*.85;
        point+=vec3(-22.+40.*p-aBird*.45,10.2+aBird*.17+sin(p*3.14159265)*2.8,-23.7-aBird*.6);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);}`,
    fragmentShader:`varying float vFade;void main(){if(vFade<.01)discard;gl_FragColor=vec4(.018,.025,.040,vFade*.88);${COLOR_OUT}}`});
  const birds=new T.InstancedMesh(bg,bm,birdCount);birds.name='sapphire-distant-birds';birds.frustumCulled=false;group.add(birds);
  diagnostics.birds=birdCount;

  // A few fallen leaves follow the surveyed streams. This tiny instanced pass
  // adds a recognisable scale cue without filling the court with particles.
  let leaves=null,leafStates=[],leafFade=null,leafPose=null;
  if(landscape){
    const routes=landscape.routes.filter(r=>r.kind==='stream'&&r.id!=='lower-ravine');
    leafStates=routes.slice(0,lite?2:4).map((route,i)=>({route,phase:.17+i*.219}));
    const positions=[0,0,-.13,-.045,.007,.015,0,.013,.105,0,0,-.13,0,.013,.105,.045,.007,.015];
    const colors=[.16,.12,.035,.11,.15,.08,.28,.23,.10,.16,.12,.035,.28,.23,.10,.20,.17,.07];
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    leafFade=new Float32Array(leafStates.length);geometry.setAttribute('aFade',new T.InstancedBufferAttribute(leafFade,1));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexColors:true,
      vertexShader:`attribute float aFade;varying float vFade;varying vec3 vColour;
        void main(){vFade=aFade;vColour=color;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`varying float vFade;varying vec3 vColour;void main(){gl_FragColor=vec4(vColour,vFade);${COLOR_OUT}}`});
    leaves=new T.InstancedMesh(geometry,material,leafStates.length);leaves.name='sapphire-stream-leaves';leaves.frustumCulled=false;
    leafPose=new T.Object3D();leaves.renderOrder=2;group.add(leaves);
  }
  diagnostics.streamLeaves=leafStates.length;

  function cloudAlpha(c,x,y,t) {
    if(x<0||x>1||y<0||y>1)return 0;
    const n=sampleCloud((x*5.2+t*.014+c.seed)*.17,(y*3.4+c.seed*.31)*.17);
    return smooth(.36,.68,n)*smooth(0,.17,y)*(1-smooth(.72,1,y))*smooth(0,.08,x)*(1-smooth(.92,1,x))*c.opacity;
  }
  let baseline=null,disposed=false;
  function lighting(board,t) {
    if(disposed)return;
    const at=17+Math.max(0,Number.isFinite(t)?t:0)%65536;
    const cam=board.C?.position || {x:0,y:13,z:10};let transmission=1;
    for(const c of clouds){
      const k=(c.z-cam.z)/(moon.z-cam.z);
      if(k<=0||k>=1)continue;
      const x=cam.x+(moon.x-cam.x)*k,y=cam.y+(moon.y-cam.y)*k;
      transmission*=1-cloudAlpha(c,(x-c.x)/c.width+.5,(y-c.y)/c.height+.5,at);
    }
    const cover=clamp(1-transmission);moonCover.value=cover;diagnostics.cloudCover=cover;
    baseline ||= {sun:board.sun?.intensity??2.8,hemi:board.hemi?.intensity??1};
    if(board.sun)board.sun.intensity=baseline.sun*(1-.34*cover);
    if(board.hemi)board.hemi.intensity=baseline.hemi*(1-.13*cover);
    if(board.R)pixelRatio.value=Math.min(2,board.R.getPixelRatio());
    return cover;
  }
  function update(t=0) {
    if(disposed)return;
    // The Board owns motion preferences and pauses its visual clock. Honouring
    // the supplied t lets its explicit Animate control also resume this scene.
    const at=17+Math.max(0,Number.isFinite(t)?t:0)%65536;
    time.value=at;diagnostics.time=at;
    for(let i=0;i<braziers.length;i++) {
      const b=flameStates[i]=burn(at,i);
      reflectedFires[i].w=b.heat;
      for(let j=0;j<3;j++){const k=i*3+j;flameHeat[k]=b.heat;flameStretch[k]=b.stretch;flameLean[k]=b.lean;}
    }
    flameGeo.attributes.aHeat.needsUpdate=true;flameGeo.attributes.aStretch.needsUpdate=true;flameGeo.attributes.aLean.needsUpdate=true;
    for(const {light,index,strength} of lights){const b=flameStates[index],[x,y,z]=braziers[index];
      light.intensity=strength*b.heat;light.position.set(x-.055*b.lean,y+.19+.05*b.stretch,z);
      light.color.setRGB(1,.24+.06*b.heat,.035+.02*b.heat);
    }
    for(let i=0;i<total;i++){
      const s=particleSeeds[i],age=fract(at*s.speed*.45+s.phase);let x,y,z,fade;
      if(i<sprayCount){
        const f=spraySources[s.source],r=f.inner+age*f.spread*(.55+.45*s.rnd);
        x=f.x+Math.cos(s.angle)*r;z=f.z+Math.sin(s.angle)*r;y=f.y+Math.sin(age*Math.PI)*f.height*(.45+.55*s.rnd);
        fade=Math.sin(age*Math.PI)*.36;
      }else{const b=braziers[s.source];x=b[0]+Math.sin(at*.65+s.angle)*age*.24;z=b[2]+Math.cos(s.angle+at*.3)*age*.19;y=b[1]+.20+age*(.75+s.rnd*.8);fade=(1-age)*smooth(0,.1,age)*.62;}
      const k=i*3;particlePositions[k]=x;particlePositions[k+1]=y;particlePositions[k+2]=z;particleFade[i]=fade;
    }
    pg.attributes.position.needsUpdate=true;pg.attributes.aFade.needsUpdate=true;
    if(leaves){
      leafStates.forEach(({route,phase},i)=>{
        const age=fract(at*.014*route.speed+phase),along=age*(route.samples.length-1),j=Math.min(route.samples.length-2,Math.floor(along));
        const a=route.samples[j],b=route.samples[j+1],f=along-j,drift=.06*Math.sin(at*.23+phase*TAU);
        const x=a.x+(b.x-a.x)*f-a.tz*drift,z=a.z+(b.z-a.z)*f+a.tx*drift,y=a.y+(b.y-a.y)*f;
        leafPose.position.set(x,y+.029+.004*Math.sin(at*.8+phase*TAU),z);
        leafPose.rotation.set(.025*Math.sin(at*.8+phase),Math.atan2(a.tx,a.tz)+Math.sin(at*.39+phase*TAU)*.5,0);
        leafPose.updateMatrix();leaves.setMatrixAt(i,leafPose.matrix);
        leafFade[i]=smooth(0,.035,age)*(1.-smooth(.94,1.,age))*.87;
      });
      leaves.instanceMatrix.needsUpdate=true;leaves.geometry.attributes.aFade.needsUpdate=true;
    }
  }
  function setPhase(phase='planning') {
    diagnostics.phase=['planning','combat','preview'].includes(phase)?phase:'planning';
    phaseWeight.value=diagnostics.phase==='planning'?.18:diagnostics.phase==='combat'?.72:1;
  }
  // Geometry/materials belong to the arena root and are disposed by its owner.
  // This hook only prevents an old clock callback writing into a retired scene.
  function dispose(){disposed=true;}
  setPhase('planning');update(0);
  return {root:group,water,flames,lights:lights.map(x=>x.light),mist,clouds,update,setPhase,lighting,dispose,diagnostics};
}
