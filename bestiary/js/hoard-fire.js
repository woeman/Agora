// Fafnir IV. Everything is sampled on the current clip's clock, including
// the dust and coals. A seek, pause or second dragon needs no emitter state.
import * as T from 'three';

const {cos,sin,PI}=Math;
const V=T.Vector3;
const palette=[0xcd2509,0xff550e,0xffb232,0xffe793,0xfff9da,0xc04a13,0x211813].map(x=>new T.Color(x));
const step=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const lengths={idle:4,watch:2.74,attack:1.26,attack2:1.43,attack3:1.52,attack4:1.62,
  walk:1.22,taunt:2.14,salute:1.46,display:2.35,hit:.57,hit2:.61,death:1.53,cast:2.6,breath:2.6};
// Local X/Z at front_leg_R_03 and front_leg_L_03 on the four authored
// contacts. They match across the six rigs, including the folded-tail LOD.
const impacts=[[.4,-.322,.892],[1.2,.42,1.032],[2,-.37,1.204],[2,.468,1.272]];
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// Share the noise volume until the last owner leaves the scene.
let noise,owners=0;
function acquireNoise(){
  owners++;
  if(noise)return noise;
  const rnd=random(87876),data=new Uint8Array(64**3);
  for(let i=0;i<data.length;i++)data[i]=rnd()*256;
  noise=new T.Data3DTexture(data,64,64,64);
  noise.format=T.RedFormat;
  noise.minFilter=noise.magFilter=T.LinearFilter;
  noise.wrapR=noise.wrapT=noise.wrapS=T.RepeatWrapping;
  noise.unpackAlignment=1;
  noise.needsUpdate=true;
  return noise;
}

function makeMist(noise3,lite){
  // A pair of tapered streams above the lip. Build once in the skull frame,
  // then bend towards world up as the exhaled air loses momentum.
  const trails=new T.BufferGeometry(),rings=[],indices=[],steps=lite?13:26,sides=lite?6:10;
  for(const sign of [-1,1]){
   const first=rings.length/3;
   for(let i=0;i<=steps;i++)for(let j=0;j<sides;j++){
    rings.push(i/steps,2*PI*j/sides,sign);
    if(i===steps)continue;
    const a=first+i*sides+j,b=first+i*sides+(j+1)%sides;
    indices.push(a,b,b+sides,a,b+sides,a+sides);
   }
  }
  trails.setAttribute('position',new T.Float32BufferAttribute(rings,3));
  trails.setIndex(indices);
  const exhale={value:0};
  const mist=new T.Mesh(trails,new T.ShaderMaterial({
   uniforms:{cloud:{value:noise3},exhale},transparent:true,depthWrite:false,
   vertexShader:`
    uniform float exhale;
    varying vec3 field;
    varying float axial,edge,lag;
    void main(){
     float u=position.x,s=position.z;
     float age=exhale-.018*s;
     vec3 noz=vec3(.065*s,-.048,.411);
     vec3 shoot=vec3(.157*s,-.072,.29);
     float span=length(modelViewMatrix[0].xyz);
     vec3 rise=viewMatrix[1].xyz*(.31*span);
     vec3 center=(modelViewMatrix*vec4(noz+shoot*u,1.)).xyz+rise*u*u;
     vec3 axis=normalize(mat3(modelViewMatrix)*shoot+2.*u*rise);
     vec3 v=normalize(cross(axis,modelViewMatrix[0].xyz)),w=cross(axis,v);
     vec2 radial=vec2(cos(position.y),sin(position.y));
     vec3 normalDir=w*radial.x-v*radial.y;
     float tw=10.*u-13.*age+1.67*s;
     center+=span*u*(w*(.031*sin(tw)+.012*sin(2.63*tw))+.036*v*cos(tw*.87));
     float radius=.011+u*(.045+.047*u);
     gl_Position=projectionMatrix*vec4(center+radius*span*normalDir,1.);
     edge=normalDir.z;
     lag=age-.53*u;
     axial=u;
     field=vec3(radial*(.51+u*1.27),7.*u-12.*age)+vec3(17.*s,.92*age,0.);
    }`,
   fragmentShader:`
    uniform highp sampler3D cloud;
    varying vec3 field;
    varying float axial,edge,lag;
    float sampleAir(vec3 pos){return texture(cloud,(pos+.5)/64.).r-.5;}
    void main(){
     float body=smoothstep(.0,.11,lag)*(1.-smoothstep(.22,.51,lag));
     body*=smoothstep(.0,.053,axial)*(1.-smoothstep(.43,1.,axial));
     if(body<.005)discard;
     float curl=sampleAir(field)+.57*sampleAir(field.yzx*2.39)+.23*sampleAir(field.zxy*5.35);
     float density=smoothstep(.0,1.,edge+.37*curl)*smoothstep(-.31,.38,curl+.11);
     float alpha=body*density*(.48-.21*axial);
     if(alpha<.003)discard;
     gl_FragColor=vec4(vec3(.28,.327,.365)*(.91+.26*curl),alpha);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`
  }));
  mist.frustumCulled=false;mist.visible=false;mist.renderOrder=2;
  mist.name='Nostril smoke';
  return mist;
}

function makeFlame(noise3,lite,board){
  const params={cloud:{value:noise3},seconds:{value:0},atJaw:{value:1},front:{value:0},endOfJet:{value:0},quality:{value:lite?(board?14:26):board?24:56}};
  const plumeShader=new T.ShaderMaterial({
   defines:lite||board?{SMALL_JET:1}:{},
   uniforms:params,transparent:true,depthWrite:false,side:T.FrontSide,
   vertexShader:`
    varying vec3 rayOrigin,rayDirection;
    void main(){
     rayOrigin=position+vec3(1.62,1.10,0.);
     // Both the orthographic board and perspective gallery use this volume.
     vec4 eye=modelViewMatrix*vec4(position,1.);
     rayDirection=transpose(mat3(modelViewMatrix))*(isOrthographic?vec3(0.,0.,-1.):eye.xyz);
     gl_Position=projectionMatrix*eye;
    }`,
   fragmentShader:`
    uniform highp sampler3D cloud;
    uniform float seconds,atJaw,front,endOfJet,quality;
    varying vec3 rayOrigin,rayDirection;
    float nv(vec3 p){return texture(cloud,(p+.5)/64.).r*2.-1.;}
    vec3 spin(vec3 p){return vec3(.8*p.y+.6*p.z,-.8*p.x+.36*p.y-.48*p.z,-.6*p.x-.48*p.y+.64*p.z);}
    float curlNoise(vec3 p){
     float s=nv(p);p=spin(p)*2.09;s+=.57*nv(p);p=spin(p)*2.06;s+=.32*nv(p);p=spin(p)*2.03;
     return s+.19*nv(p);
    }
    void main(){
     vec3 rd=normalize(rayDirection);
     vec3 dir=mix(vec3(-1.),vec3(1.),step(vec3(0.),rd));
     vec3 exitPoint=vec3(1.62,1.1,0.)+dir*vec3(1.65,1.1,.9);
     vec3 exits=abs(exitPoint-rayOrigin)/max(vec3(.0001),abs(rd));
     float span=min(min(exits.x,exits.z),exits.y);
     float ds=span/quality;
     float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
     float through=1.;vec3 rgb=vec3(0.);float halo=0.;
     for(int i=0;i<64;i++){
      if(float(i)>=quality||through<.005)break;
      vec3 p=rayOrigin+rd*((float(i)+offset)*ds);
      float x=p.x;
      if(x<.001||x>front+.23||x<endOfJet-.54)continue;
      float u=x*.41667,distal=smoothstep(.54,1.14,u);
      float axis=mix(atJaw,.15,min(1.,u))+.07*sin(3.1416*u)+.115*distal;
      float y=p.y-axis;
      float width=.036+.155*x+.026*distal;
      if(abs(p.z)>width*1.95||y< -1.85*width||y>3.86*width)continue;
      vec3 f=vec3(2.19*(x-3.55*seconds+.29*x*x),4.71*p.z,4.65*y-2.65*seconds);
      float g=nv(f*.73+vec3(2.3,seconds*1.16,7.1));
      float b=nv(f*.91+vec3(27.61,2.3,17.2));
      float c=nv(f*1.27+vec3(0.,13.,.81));
      float s=smoothstep(-.06,1.53,x);
      vec2 circ=vec2(p.z/width+.52*g*s,y/width-.54*b*s-.50*distal*g);
      float r=length(circ);
      vec3 warp=vec3(.57*b+.28*c,.78*c+.14*b,.74*g-.45*b);
      float n=curlNoise(f*1.45+warp);
      #ifdef SMALL_JET
        float roll=nv(spin(f*2.06)+warp*1.31);
      #else
        float roll=curlNoise(spin(f*2.06)+warp*1.31);
      #endif
      float edge=.31*n+.18*roll+.18*c;
      float shape=.837-r*.866+edge*(.55+1.13*s)-.12*u-.35*distal;
      float head=1.-smoothstep(front-.34,front+.068,x+.23*n*s);
      float tail=smoothstep(endOfJet-.21,endOfJet+.045,x+.071*roll);
      float limit=smoothstep(0.,.087,x)*head*tail*(1.-smoothstep(.88,1.28,u+.11*edge));
      float heat=clamp((shape+.13)*limit,0.,1.);
      float burnRate=smoothstep(.036,.64,heat)*(8.7+1.32/width);
      float smoker=length(vec2(circ.x,(circ.y-.65-1.1*distal)*.78));
      float soot=smoothstep(.1,1.27,1.1-smoker+.44*n+.13*roll+.31*distal)*smoothstep(.35,1.72,x)*
          (1.-smoothstep(2.28,3.21,x))*(1.-smoothstep(front-.26,front+.26,x))*smoothstep(endOfJet-.55,endOfJet+.2,x)*(1.-smoothstep(.045,.41,heat));
      float a=1.-exp(-ds*burnRate),m=(1.-a)*(1.-exp(-ds*soot*6.32));
      float h2=heat*heat;
      vec3 fire=vec3(.16+11.9*h2,.003+6.18*h2*h2,.0004+.88*h2*h2*h2);
      float lit=(1.-smoothstep(.53,1.65,r))*(.6+.44*n);
      vec3 smoke=vec3(.016,.012,.013)+lit*vec3(.43,.087,.012);
      halo+=ds*max(0.,1.-.58*r)*limit;
      rgb+=through*(a*fire+m*smoke);
      through*=1.-a-m;
     }
     rgb+=halo*vec3(.29,.045,.003);
     float alpha=min(1.,1.-through+.25*halo);
     if(alpha<.004)discard;
     gl_FragColor=vec4(rgb/alpha,alpha);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`
  });
  const vapor=new T.Mesh(new T.BoxGeometry(3.3,2.2,1.8),plumeShader);
  vapor.renderOrder=3;vapor.visible=false;vapor.name='Hoard Fire';
  return vapor;
}

// Build the fracture paths once, then open and cool each strand in the
// shader. All four landings share a single draw call.
function makeFractures(lite,board){
  const xyz=[],widths=[],clock=[],index=[],rays=lite?5:9;
  for(const [i,[hit,x,z]] of impacts.entries()){
    const rnd=random(8428+174*i);
    function fault(px,pz,angle,span,width,branch){
      let prev;
      for(let j=0;j<9;j++){
        const a=angle+(rnd()-.5)*1.45,len=span*(.087+.071*rnd());
        const w=width*(1-j/9)*(.48+1.24*rnd());
        if(j){px+=len*cos(a);pz+=len*sin(a)}
        const row=xyz.length/3;
        for(const f of [-1,1]){
          xyz.push(px,board?.014:.006,pz);
          widths.push(-sin(a)*w*f*2.4,cos(a)*w*f*2.4);
          clock.push(hit,j*.013,f);
        }
        if(j)index.push(prev,row,row+1,prev,row+1,prev+1);
        prev=row;
        if(branch&&(j===3||j===6))fault(px,pz,angle+(j===3?.91:-.76),span*.42,width*.46,false);
      }
    }
    for(let j=0;j<rays;j++)fault(x,z,2*PI*j/rays+.17*i,(.31+.57*rnd())*(hit===2?1.23:.94),.007+.009*rnd(),!lite);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('across',new T.Float32BufferAttribute(widths,2));
  geo.setAttribute('strike',new T.Float32BufferAttribute(clock,3));
  geo.setIndex(index);
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{seconds:{value:0}},side:T.DoubleSide,toneMapped:false,
    vertexShader:`
      uniform float seconds;
      attribute vec2 across;
      attribute vec3 strike;
      varying vec2 fault;
      void main(){
        float age=seconds-strike.x;
        fault=vec2(age-strike.y,strike.z);
        vec3 p=position;
        p.xz+=across*(1.-smoothstep(.84,1.21,age));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 fault;
      void main(){
        float t=fault.x;
        if(t<=0.)discard;
        vec3 c=mix(vec3(1.,.45,.032),vec3(1.,.09,.005),smoothstep(.13,.22,t));
        c=mix(c,vec3(.61,.018,.003),smoothstep(.32,.49,t));
        c=mix(c,vec3(.03,.011,.005),smoothstep(.53,.89,t));
        gl_FragColor=vec4(mix(c,vec3(.006,.004,.003),smoothstep(.32,.48,abs(fault.y))),1.);
        #include <colorspace_fragment>
      }`
  }));
  mesh.name='Hoard fractures';
  mesh.visible=false;
  return mesh;
}

function makeSparks(star,lite,board,chest){
  const jetCount=lite?36:board?76:156,gritCount=lite?22:board?44:95;
  const ash=new T.BufferGeometry(),N=9*(jetCount+2*gritCount+15);
  const p=new T.BufferAttribute(new Float32Array(N*3),3).setUsage(T.DynamicDrawUsage);
  const c=new T.BufferAttribute(new Float32Array(N*3),3).setUsage(T.DynamicDrawUsage);
  ash.setAttribute('position',p);
  ash.setAttribute('color',c);
  ash.setDrawRange(0,0);
  const mesh=new T.Mesh(ash,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  mesh.frustumCulled=false;
  mesh.name='Hoard sparks';
  mesh.visible=false;

  // Select the openings on the skinned furnace panels by UV. These move
  // with the chest, including the separate breathing joints.
  const seams=[],uv=chest?.geometry.attributes.uv;
  if(star===3 && uv)for(let j=0;j<uv.count;j++){
    if(Math.abs(uv.getY(j)-.5)<.025&&Math.abs(uv.getX(j)-.66)<.036)seams.push(j);
  }
  let count=0;
  const q=new V(),drift=new V(),end=new V(),a=new V(),b=new V(),d=new V();
  const toStage=new T.Matrix4(),perp=new V();
  function vert(u,color){
    p.setXYZ(count,u.x,u.y,u.z);
    c.setXYZ(count++,color.r,color.g,color.b);
  }
  function spark(r,idx){
    end.copy(q).add(drift);
    a.set(q.x+r,q.y+r,q.z);
    b.set(q.x-r,q.y-r,q.z);
    d.set(q.x+r,q.y-r,q.z+r);
    const col=palette[idx];
    vert(end,col);vert(a,col);vert(b,col);
    vert(end,col);vert(b,col);vert(d,col);
    vert(end,col);vert(d,col);vert(a,col);
  }
  function update(id,t,start,dir,k,phase,charge,casting,resting){
    count=0;
    if(k>.01){
      const rnd=random(145);
      perp.set(-dir.z,0,dir.x);
      for(let j=0;j<jetCount;j++){
        const u=(rnd()+t*(.9+.64*rnd()))%1,angle=2*PI*rnd(),r=(.065+.57*u)*k;
        q.copy(start).addScaledVector(dir,2.42*k*u).addScaledVector(perp,r*sin(angle));
        q.y+=k*((.163-start.y)*u+.081*sin(PI*u)+Math.max(0,u-.9)**2*6)+r*(cos(angle)+u*u*rnd());
        drift.copy(dir);drift.y=1.56*u-.5;drift.multiplyScalar(rnd()*.125*k);
        const size=(.003+.006*rnd())*k;
        if(q.y>.016)spark(size,1+j%3);
      }
    }
    if(casting)for(const [hit,x,z] of impacts){
      const age=t-hit;
      if(age<0||age>.476)continue;
      const rnd=random(Math.round(9866+x*1000));
      for(let j=0;j<gritCount;j++){
        const angle=2*PI*rnd(),vel=(1+.8*rnd())*(hit===2?1.24:1);
        drift.set(cos(angle),0,sin(angle));
        q.set(x,.013,z).addScaledVector(drift,.06+vel*age);
        q.y+=age*(rnd()*2.88-6.09*age);
        drift.multiplyScalar(.044);drift.y=.052-.25*age;
        const size=(.004+.014*rnd())*(1-2*age);
        if(q.y>.002)spark(size,j%3?6:2);
      }
    }
    if(seams.length&&id!=='death'){
      toStage.copy(mesh.parent.matrixWorld).invert().multiply(chest.matrixWorld);
      for(let j=0;j<15;j++){
        const birth=j<9?(j*.38197+.029)%1:(casting?.049:resting?.45:.25)+.016*(j-9);
        const age=((1+phase-birth)%1)*(lengths[id]||1),life=.49+.32*((j*13)%17)/17;
        if(age>=life||(j>=9&&!resting&&!casting&&!id.startsWith('attack')))continue;
        const u=age/life;
        chest.getVertexPosition(seams[(j*7+2)%seams.length],q);
        const side=q.x<0?-1:1;
        q.applyMatrix4(toStage);
        const v=sin(j*3.61+6.8*u),rise=.24+.19*((j*13)%19)/19;
        q.x+=side*(.011+u*(.094+.038*v));
        q.y+=u*rise*(.68+.32*u);
        q.z+=.012+u*(.093+.063*cos(j+u*3.));
        const size=(.0036+.0016*sin(j*1.93))*(1+.51*charge)*step(u,0,.09)*(1-step(u,.48,1));
        drift.set(side*(.82+.94*v),2.5+1.3*u,.6).multiplyScalar(size);
        spark(size,u<.23?3:u<.56?2:u<.84?1:0);
      }
    }
    ash.setDrawRange(0,count);
    mesh.visible=count>0;
    if(count)for(const attr of [p,c]){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,count*3);
      attr.needsUpdate=true;
    }
  }
  return {mesh,update};
}

export function hoardFire(rig,form,lite=false,board=false){
  const n=form.star,find=name=>rig.getObjectByName(name);
  const head=find('head'),mouth=find('mouth'),throat=find('throat');
  const floor=new T.Group();
  floor.position.y=-.955;
  const spectral={value:0},lit=[],fireTime={value:0},shell=[],originals=new Map();
  let chest=null;
  // Board instances share the GLB. Animate private material copies while
  // keeping the geometry, maps and skeletons owned by the caller.
  rig.traverse(o=>{
    if(!o.isMesh || !o.material?.name.startsWith('Fafnir ') || o.material.name.includes('gilt'))return;
    originals.set(o,o.material);
    const m=o.material=o.material.clone();
    if(/heart|eye|marrow/.test(m.name)){
     if(n===3&&m.name.includes('heart'))chest=o;
     lit.push(m);
     if(m.name.includes('eye')){
      m.onBeforeCompile=shader=>{
       shader.uniforms.feeding=fireTime;
       shader.fragmentShader='uniform float feeding;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        #ifdef USE_EMISSIVEMAP
          vec2 uvF=vEmissiveMapUv;
          float flame = .85+.21*sin(uvF.x*17.2+uvF.y*3.71-feeding*13.)+.124*sin(uvF.x*26.7-uvF.y*5.7-feeding*19.21);
          totalEmissiveRadiance *= vec3(1.,flame,.23+.72*flame);
        #endif
       `);
      };
     }
     return;
    }
    m.onBeforeCompile=shader=>{
     shader.uniforms.phaseShift=spectral;
     shader.fragmentShader='uniform float phaseShift;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=pow(1.0-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),1.65);
      vec3 coldLight=mix(vec3(.014,.072,.112),vec3(.48,1.,1.27),rim);
      outgoingLight=mix(outgoingLight,coldLight+.31*outgoingLight,phaseShift);
      #include <opaque_fragment>
     `);
    };
    shell.push(m);
   });

  const cloud=acquireNoise(),mist=makeMist(cloud,lite),jet=makeFlame(cloud,lite,board);
  const sparks=makeSparks(n,lite,board,chest),cracks=makeFractures(lite,board);
  rig.add(floor);
  head.add(mist);
  floor.add(jet,sparks.mesh,cracks);
  const params=jet.material.uniforms;
  const start=new V(),dir=new V(),point=new V(),inverse=new T.Matrix4();
  const lights=[];
  function lamp(parent,color,range,decay,x=0,y=0,z=0){
    const l=new T.PointLight(color,0,range*rig.scale.x,decay);
    l.position.set(x,y,z);
    parent.add(l);lights.push(l);
    return l;
  }
  // Dynamic lights are limited to the full gallery. A battle may have
  // several dragons and must keep the same scene lighting between turns.
  let eyes,core,jaw,ground;
  if(!board&&!lite){
    eyes=[-1,1].map(s=>lamp(find(s===1?'eye_L':'eye_R'),0xff690f,.137,1.45,s*.033,-.002,.025));
    if(n===3)core=lamp(find('spine_02'),0xff5008,.37,1.6,0,.169,.62);
    jaw=lamp(floor,0xff812e,1.25,1.6);
    ground=lamp(floor,0xff6711,2.2,1.5);
  }
  let disposed=false;
  function update(dt,id,t,fade=1){
    if(disposed)return;
    const casting=id==='cast'||id==='breath',resting=id==='idle'||id==='watch';
    const phase=Math.min(1,t/(lengths[id]||1));
    const f=casting?step(t,.01,.175)*(1-step(t,.52,.8))*fade:0;
    const k=casting?step(t,.242,.52)*(1-step(t,2.063,2.303))*fade:0;
    spectral.value=f;
    for(const m of shell){
      if(m.transparent!==(f>0)){m.transparent=f>0;m.needsUpdate=true}
      m.opacity=1-.49*f;
    }
    const inhale=resting?.5-.5*cos(2*PI*phase):0;
    mist.material.uniforms.exhale.value=(phase-.5)/.38;
    mist.visible=resting&&phase>.5&&phase<.88&&fade>0;
    const charge=casting?step(t,.005,.219)*(1-step(t,.236,.54)):
      id.startsWith('attack')?step(phase,.025,.29)*(1-step(phase,.31,.59)):0;
    const pulse=.79+.52*inhale+.093*sin(14.12*t)+.073*cos(30.55*t+1.09)+.047*sin(57.78*t);
    fireTime.value=t;
    for(const m of lit){
      const marrow=m.name.includes('marrow');
      m.emissiveIntensity=m.name.includes('eye')?(4.1+.9*k)*pulse:
        (marrow?1.08:1.51+.69*inhale)+k*(1+.4*sin(t*41))+.19*cos(t*6)+charge*(marrow?.71:3.38);
    }
    jet.visible=false;
    if(casting||chest){
      // Update ancestors and the skinned bind matrices before sampling the
      // muzzle or the furnace. Renderer's normal matrix pass runs later.
      rig.updateWorldMatrix(true,false);
      rig.updateMatrixWorld(true);
    }
    if(casting&&t>.24&&t<2.49&&fade>0){
      inverse.copy(floor.matrixWorld).invert();
      start.setFromMatrixPosition(mouth.matrixWorld).applyMatrix4(inverse);
      dir.copy(start).sub(point.setFromMatrixPosition(head.matrixWorld).applyMatrix4(inverse)).setY(0).normalize();
      start.lerp(point.setFromMatrixPosition(throat.matrixWorld).applyMatrix4(inverse),.41);
      start.y-=.061;
      params.front.value=-.25+3.84*step(t,.235,.605);
      params.endOfJet.value=-.57+4.52*step(t,2.05,2.487);
      params.atJaw.value=start.y;
      params.seconds.value=t;
      jet.visible=params.front.value>0&&params.endOfJet.value<3.76;
      jet.position.copy(start).addScaledVector(dir,1.62).setY(1.10);
      jet.rotation.y=-Math.atan2(dir.z,dir.x);
    }
    if(eyes){
      for(const eye of eyes)eye.intensity=(.0102+.004*k)*pulse*fade;
      if(core)core.intensity=.092*(pulse+.43*k+1.64*charge)*fade;
      jaw.intensity=k*(1.3+.36*cos(51*t));
      ground.intensity=2*k;
      if(k){
        jaw.position.copy(start).addScaledVector(dir,.1);
        ground.position.copy(start).addScaledVector(dir,2.42*k).setY(start.y*(1-k)+.163*k+.22);
      }
    }
    cracks.visible=casting&&t>.4&&fade>0;
    cracks.material.uniforms.seconds.value=t;
    sparks.update(id,t,start,dir,k,phase,charge,casting,resting);
    floor.visible=fade>0;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    floor.removeFromParent();
    mist.removeFromParent();
    for(const l of lights)l.removeFromParent();
    for(const o of [mist,jet,sparks.mesh,cracks]){
      o.geometry.dispose();
      o.material.dispose();
    }
    for(const [o,material] of originals){
      o.material.dispose();
      o.material=material;
    }
    if(!--owners){noise.dispose();noise=null}
  }
  // The board turns the actor toward its target. Let the head animate
  // independently so the jet follows the authored sweep.
  return {aim(){},update,dispose};
}
