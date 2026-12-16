import * as T from 'three';

// Offsets to the front of each iris in the local bind frame of the head.
// The final two values are the flame width radius and the plume colour.
const sockets = {
  roc:     [.193, .064, .431, .078, [1, .25, .012]],
  huma:    [.049, .028, .160, .019, [.61, .085, 1]],
  simurgh: [.053, .010, .103, .018, [.014, 1, .79]]
};

// Both trails and the two bright cores share a single draw. The bill and the
// brows still occlude them when the animal turns away from the viewer.
function gaze(head, profile, star, clock) {
  const [x,y,z,r,rgb] = profile, xyz = [], st = [], triangles = [];
  for (const side of [-1,1]) {
    for (let i=0; i<=12; i++) {
      const a = xyz.length/3;
      for (const edge of [-1,1]) {
        xyz.push(side*x,y,z);
        st.push(edge,i/12,side);
      }
      if (i) triangles.push(a-2,a-1,a,a,a-1,a+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('shape',new T.Float32BufferAttribute(st,3));
  geometry.setIndex(triangles);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    blending:T.AdditiveBlending,
    uniforms:{skyTime:clock, radius:{value:r}, colour:{value:new T.Vector3(...rgb)}, height:{value:1.95+.54*star}},
    vertexShader:`
      attribute vec3 shape;
      uniform float radius, height, skyTime;
      varying vec3 uvw;
      void main(){
        float u=shape.x, f=shape.y, s=shape.z;
        float phase=skyTime*8.7+s*2.2;
        float wave=f*10.0-phase;
        float t=max(0.0,(f-.25)/.75);
        float stretch=height*(.90+.14*sin(phase)+.09*sin(phase*1.7));
        float rise=(f-.25)*stretch;
        float lean=t*(1.55+.24*height+.27*sin(wave)+.14*sin(wave*2.3));
        vec3 p=position+radius*vec3(s*(lean+u*1.36),rise+.28*u,.045-.63*t*t+.19*t);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
        uvw=shape;
      }`,
    fragmentShader:`
      varying vec3 uvw;
      uniform float skyTime;
      uniform vec3 colour;
      void main(){
        float u=uvw.x, f=uvw.y, s=uvw.z;
        float t=max(0.0,(f-.25)/.75);
        float phase=skyTime*9.1+s*3.2;
        vec2 c=vec2(u*1.16,(f-.25)*5.0);
        float core=exp(-dot(c,c)*6.);
        float glow=exp(-dot(c,c)*2.8);
        float curl=sin(14.*t-phase+u*4.)+.41*cos(37.*t-1.67*phase);
        float d=abs(u+.11*t*curl);
        float width=.29*(1.-t)*(.98+.28*curl);
        float plume=(1.-smoothstep(.0,width+.07,d))*smoothstep(.18,.31,f)*(1.-smoothstep(.58,1.,f));
        float split=exp(-pow(abs(u-.29*sin(t*10.0)-.23)*10.,2.))*smoothstep(.24,.42,f)*(1.-smoothstep(.46,.74,f));
        float power=(.89+.11*sin(phase))*clamp(glow*.92+plume+.61*split,0.,1.);
        gl_FragColor=vec4(mix(colour,vec3(1.),min(.78,core*.72+plume*.24)),power);
      }`
  });
  material.forceSinglePass=true;
  const eyes=new T.Mesh(geometry,material);
  eyes.name='Living irises';
  eyes.frustumCulled=false;
  eyes.renderOrder=5;
  head.add(eyes);
  return eyes;
}

// Cache the rest-space sampling plan, never an actor or skeleton. Instances
// share the imported buffers but own their emitters, uniforms and materials.
const plans=new WeakMap();
function plan(mesh,id) {
  const geo=mesh.geometry;
  if (plans.has(geo)) return plans.get(geo);
  const {position:pos,skinIndex:j}=geo.attributes;
  const fan=id==='simurgh', queen=id==='huma';
  const bones=mesh.skeleton.bones.map(b=>fan?b.name.startsWith('tail'):b.name.startsWith('wing_'));
  const tests=[];
  for(let i=0;i<bones.length;i++){
    if(!bones[i])continue;
    const start=i;
    while(bones[i+1])i++;
    tests.push('(skinIndex.x >= '+start+'.0 && skinIndex.x <= '+i+'.0)');
  }
  const cut=id==='roc'?.73:queen?.29:0,cols=id==='roc'?15:12,rows=id==='roc'?8:7;
  let top=-Infinity,bottom=Infinity,extent=0;
  const all=[];
  for(let i=0;i<pos.count;i++){
    if(!bones[j.getX(i)]||Math.abs(pos.getX(i))<cut)continue;
    all.push(i);
    const y=pos.getY(i);
    bottom=Math.min(bottom,y);top=Math.max(top,y);
    extent=Math.max(extent,Math.abs(pos.getX(i)));
  }
  if(!all.length||top<=bottom||extent<=cut)return null;
  const bins=[new Map(),new Map()],edges=[new Map(),new Map()];
  for(const i of all){
    const x=pos.getX(i),y=pos.getY(i),side=x>0?1:0;
    const col=Math.min(cols-1,Math.floor(cols*(Math.abs(x)-cut)/(extent-cut)));
    const row=Math.min(rows-1,Math.floor(rows*(y-bottom)/(top-bottom)));
    const key=col*rows+row;
    const old=bins[side].get(key),edge=edges[side].get(col);
    if(old===undefined||pos.getZ(i)>pos.getZ(old))bins[side].set(key,i);
    if(edge===undefined||(queen?y<pos.getY(edge):y>pos.getY(edge)))edges[side].set(col,i);
  }
  const picks=bins.map((bin,i)=>Array.from(new Set([...edges[i].values(),...bin.values()])));
  const data={picks,mask:'('+tests.join(' || ')+')'};
  plans.set(geo,data);
  return data;
}

// One pooled draw per queen. The buffers hold the world point and velocity
// at *release*. Neither a wing stroke nor a later turn can pull an ember back.
// Keep the draw under the rig for visibility and disposal, but deliberately
// omit modelMatrix in the shader so its parent cannot transform a trail twice.
function featherRain(mesh,group,samples,lite,clock){
  const count=lite?52:164,steps=lite?3:6;
  const geometry=new T.InstancedBufferGeometry(),pos=[],index=[];
  for(let i=0;i<=steps;i++){
    pos.push(-1,i/steps,0,1,i/steps,0);
    const n=2*i;
    if(i)index.push(n-2,n-1,n,n,n-1,n+1);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setIndex(index);
  geometry.instanceCount=count;
  function field(name,k){
    const attr=new T.InstancedBufferAttribute(new Float32Array(count*k),k);
    attr.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name,attr);
    return attr;
  }
  const source=field('source',3),wake=field('wake',3),life=field('life',4);
  const mat=new T.ShaderMaterial({
    uniforms:{skyTime:clock,weight:{value:lite?1.5:1}},
    transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false,
    blending:T.AdditiveBlending,
    vertexShader:`
      uniform float skyTime,weight;
      attribute vec3 source,wake;
      attribute vec4 life;
      varying vec4 glow;
      void main(){
        float duration=life.y, size=life.z, seed=life.w;
        float age=max(0.,skyTime-life.x);
        float u=clamp(age/duration,0.,1.);
        float edge=position.x, q=position.y;
        // Evaluate a short history of the same fall for the filament.
        float t=max(0.,age-(1.-q)*(.086+.052*sin(seed)));
        float ratio=t/duration;
        vec3 p=source+wake*(1.-exp(-3.5*t))*.28571;
        float spin=seed+t*(1.35+.72*sin(seed));
        p.xz+=size*t*vec2(.119*cos(spin),.085*sin(spin*.91));
        p.y-=size*(.27*t+(.67+.19*cos(seed*1.84))*ratio*ratio);
        vec4 v=viewMatrix*vec4(p,1.);
        vec2 up=viewMatrix[1].xy;
        vec2 side=normalize(vec2(up.y,-up.x)+vec2(.0001));
        float radius=size*weight*(.023+.008*sin(seed*2.78));
        v.xy+=radius*(side*edge+vec2(-side.y,side.x)*(.5-q)*.81);
        gl_Position=projectionMatrix*v;
        float fade=smoothstep(0.,.095,u)*(1.-smoothstep(.55,1.,u));
        glow=vec4(edge,q,fade*(.84+.16*sin(11.*age+seed)),sin(seed));
      }`,
    fragmentShader:`
      varying vec4 glow;
      void main(){
        float x=abs(glow.x),q=glow.y;
        float core=exp(-x*x*72.);
        float head=exp(-pow(abs(q-.79)*5.9,2.));
        float halo=exp(-x*x*4.6);
        vec3 c=mix(vec3(.42,.046,1.),vec3(.83,.24,1.),.5+.5*glow.w);
        c=mix(c,vec3(.98,.82,1.),core*head);
        float a=(.54*core+.21*halo+.90*head*halo)*q*(1.-smoothstep(.84,1.,q));
        gl_FragColor=vec4(c,a*glow.z);
      }`
  });
  mat.forceSinglePass=true;
  const rain=new T.Mesh(geometry,mat);
  rain.name='RAIN';
  rain.renderOrder=4;
  rain.frustumCulled=false;
  group.add(rain);

  // Independent offsets and gaps scatter releases across both wings, even
  // when two identical models enter play in the same simulation tick.
  let seed=Math.imul(mesh.id,1664525)>>>0;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const next=new Float64Array(count);
  const previous=samples.map(()=>new T.Vector3());
  const origin=new T.Vector3(),last=new T.Vector3(),speed=new T.Vector3();
  let lastSize=0,priorTime=0;
  return ()=>{
    const now=clock.value,dt=now-priorTime;
    origin.setFromMatrixPosition(group.matrixWorld);
    const size=Math.max(1e-5,group.matrixWorld.getMaxScaleOnAxis());
    // Rebase a freshly fitted rig, a shop-to-board jump or a hard seek.
    const reset=!lastSize||dt>.2||dt<0||Math.abs(size-lastSize)>.24*lastSize
      ||origin.distanceToSquared(last)>Math.pow(.76*size+dt*2.5,2);
    for(let i=0;i<samples.length;i++){
      const p=samples[i];
      previous[i].copy(p.at);
      mesh.getVertexPosition(p.index,p.at).applyMatrix4(mesh.matrixWorld);
    }
    let dirty=false;
    for(let i=0;i<count;i++){
      if(!reset&&now<next[i])continue;
      const k=Math.floor(random()*samples.length);
      const at=samples[k].at;
      const duration=.79+.62*random();
      const elapsed=reset?duration*((i+random())/count):Math.max(0,now-next[i]);
      speed.subVectors(at,previous[k]);
      const jump=reset||dt<=0||speed.lengthSq()>.36*size*size;
      // Interpolate the release within this frame. Cap initial momentum
      // so even a fast bank or a change of pose leaves a gentle drift.
      const f=jump?0:Math.min(1,elapsed/dt);
      source.setXYZ(i,at.x-speed.x*f,at.y-speed.y*f,at.z-speed.z*f);
      speed.multiplyScalar(jump?0:.12/dt).clampLength(0,.46*size);
      wake.setXYZ(i,speed.x,speed.y*.38,speed.z);
      life.setXYZW(i,now-elapsed,duration,size,random()*97);
      next[i]=now-elapsed+duration+.046+.39*random();
      dirty=true;
    }
    if(dirty)source.needsUpdate=wake.needsUpdate=life.needsUpdate=true;
    last.copy(origin);lastSize=size;priorTime=now;
  };
}

function plumage(model,id,lite,clock) {
 const roc=id==='roc',queen=id==='huma',fan=id==='simurgh';
 const name=roc?'Roc vanes':queen?'Sunlit silk':'Lapis filigree';
 let mesh;
 model.traverse(o=>{ if(o.isSkinnedMesh&&o.material?.name===name)mesh=o; });
 if(!mesh)return null;
 const layout=plan(mesh,id);
 if(!layout)return null;
 // Anchor in the fitted rig's coordinate system. The presentation scale and
 // the combat bank can change every frame without affecting plume length.
 const root=mesh.skeleton.bones[0].parent;
 const group=new T.Group();
 group.name=roc?'Wildfire':queen?'Amethyst rain':'Thousand eyes';
 group.scale.setScalar(roc?1.89:queen?1.04:.79);
 root.add(group);
 let seed=764183;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const drive={value:0},uniforms={skyTime:clock,skyPower:drive};
 const rainbow=`
  vec3 spectral(float t){
   return 0.51 + 0.49*cos(t+vec3(0.0,-2.0944,2.0944));
  }`
 const shell=fan?`
  // Sweep outwards from the base of the tail in bands, then split each band into petals.
  vec2 p=skyRest.xy+vec2(0.0,0.095);
  float r=length(p);
  float ang=atan(p.x,p.y+0.00005);
  float k=cos(ang*16.0+1.4*sin(5.0*r-2.0*skyTime));
  float f=r*16.1-3.9*skyTime+1.23*k;
  vec3 hue=spectral(f+0.34*sin(ang*9.0));
  float light=pow(0.5+0.5*cos(f*1.25+2.0*k),6.0);
  float strength=skyMask*(0.57+0.17*skyPower);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(hue*2.15+0.32),strength);
  totalEmissiveRadiance+=skyMask*((0.069+light*0.31+0.088*rim+0.05*skyPower)*hue*hue
   +vec3(0.54,0.26,0.048)*pow(0.5+0.5*k,13.0)*light);
 `:roc?`
  float x=abs(skyRest.x);
  float s=skyRest.y*7.4-7.0*skyTime+2.5*sin(x*5.5+skyRest.z*6.0+skyTime*2.3);
  float fire=pow(0.5+0.5*sin(s+sin(s*1.43+x)),2.5);
  float heat=skyMask*(0.13+0.37*fire+rim*0.97+skyPower*0.22);
  totalEmissiveRadiance+=vec3(1.0,0.105+0.145*fire,0.003)*heat;
  totalEmissiveRadiance+=skyMask*vec3(0.93,0.34,0.019)*pow(rim,3.0);
 `:`
  float wave=pow(0.5+0.5*cos(14.*abs(skyRest.x)+4.*skyRest.y-skyTime*3.6),3.0);
  totalEmissiveRadiance+=skyMask*vec3(0.48,0.062,1.)*(0.034+0.45*rim+0.15*wave+0.12*skyPower);
 `
 // Emissive patterns follow the original rest coordinates so they never slide off the feathers.
 const original=mesh.material,material=mesh.material=original.clone();
 const region=roc?'clamp((abs(position.x)-.57)/.86,0.,1.)':
   queen?'clamp((abs(position.x)-.24)/.32,0.,1.)':'clamp(length(position.xy)*3.6,.1,1.)';
  material.customProgramCacheKey=()=>('winged-aura-'+id)
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader='varying float skyMask; varying vec3 skyRest;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    skyMask=${layout.mask}?${region}:0.0;
    skyRest=position;
   `)
   shader.fragmentShader='uniform float skyTime,skyPower; varying float skyMask; varying vec3 skyRest;\n'+rainbow+'\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    {
     float rim=pow(1.0-clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0),1.7);
     ${shell}
    }
   `)
  }

 const samples=[],batches=[];
 const n=lite?(roc?29:queen?24:17):(roc?100:queen?80:56);
 for(const picks of layout.picks){
   // Distribute the reduced set over the whole wing.
   const count=Math.min(n,picks.length);
   for(let i=0;i<count;i++)samples.push({index:picks[Math.floor(i*picks.length/count)],at:new T.Vector3()});
 }
 const rain=queen?featherRain(mesh,group,samples,lite,clock):null;
 const vert=`
  uniform float skyTime,skyPower;
  attribute vec3 source;
  attribute vec4 recipe;
  varying vec2 ribbon;
  varying vec3 state;
  void main(){
   float q=position.y;
   float wing=sign(source.x);
   float seed=recipe.x;
   float shift=skyTime*recipe.y+seed;
   float life=fract(shift);
   float lit=0.5+0.5*sin(shift*6.2831853);
   float width=recipe.z;
   float span=recipe.w;
   vec3 anchor=source;
   float sway=sin(shift*4.92+seed);
   float opacity=1.0;
   float travel=0.0;
   #if defined(TONGUE)
    float h=q*span*(0.74+0.39*lit+0.32*skyPower);
    anchor.y+=h-0.024;
    anchor.z+=0.023-h*0.25;
    anchor.x+=wing*(h*(0.13+0.21*sway)+width*q*(0.63*sin(7.4*q-7.5*skyTime+seed)+0.49*sin(12.5*q-6.0*skyTime+seed*3.0)));
    width*=0.90+0.21*sin(4.4*q+shift*5.0);
    opacity=0.65+0.30*lit;
   #elif defined(CINDER)
    travel=life+q*0.044;
    anchor.y+=span*travel;
    anchor.x+=wing*(0.038*travel+0.051*travel*sin(8.0*travel+seed));
    anchor.z+=0.023+0.042*travel*sway;
    opacity=smoothstep(0.0,0.18,life)*(1.0-smoothstep(0.57,1.0,life));
   #elif defined(PRISM)
    travel=life+q*0.048;
    vec3 vel=normalize(vec3(source.x,source.y-0.59,0.13));
    anchor+=span*travel*vel;
    anchor.x+=0.043*sin(4.0*travel+seed)*travel;
    anchor.z+=0.044;
    opacity=smoothstep(0.0,0.18,life)*(1.0-smoothstep(0.58,1.0,life));
   #endif
   vec4 mv=modelViewMatrix*vec4(anchor,1.0);
   vec3 up=modelViewMatrix[1].xyz;
   vec2 side=normalize(vec2(up.y,-up.x)+vec2(0.0001));
   mv.xy+=side*width*length(modelViewMatrix[0].xyz)*position.x;
   gl_Position=projectionMatrix*mv;
   ribbon=position.xy;
   state=vec3(opacity,lit,seed);
  }`
 const frag=`
  uniform float skyTime,skyPower;
  varying vec2 ribbon;
  varying vec3 state;
  ${rainbow}
  void main(){
   float x=abs(ribbon.x),q=ribbon.y;
   float glow=state.x*(1.0+0.3*skyPower);
   float seed=state.z;
   vec3 col;
   float alpha;
   #if defined(TONGUE)
    float ripple=sin(q*13.5-10.1*skyTime+seed+2.7*ribbon.x);
    float body=0.055+0.89*pow(max(0.0,1.0-q),0.71)*(0.86+0.13*ripple);
    float u=x/body;
    float hot=clamp((1.0-q)*1.52-u*.95+0.13*ripple,0.0,1.0);
    col=mix(vec3(1.0,0.075,0.002),vec3(1.0,0.48,0.006),smoothstep(.09,.76,hot));
    col=mix(col,vec3(1.0,0.94,0.43),pow(hot,3.4));
    float edge=1.0-smoothstep(0.33,1.0,u);
    alpha=glow*(0.69*edge+0.15*pow(1.0-x,2.0))*smoothstep(0.0,0.18,q)*(1.0-smoothstep(0.63,1.0,q));
   #else
    #ifdef PRISM
     col=mix(vec3(.96,.68,.33),spectral(5.0*skyTime+seed),.68);
    #else
     col=mix(vec3(1.0,.28,.009),vec3(1.,.95,.47),state.y);
    #endif
    alpha=glow*(1.0-smoothstep(.04,1.0,x))*(1.0-smoothstep(.0,.52,abs(q-.5)));
   #endif
   gl_FragColor=vec4(col,alpha);
  }`
 // One draw per family. A curved strip remains volumetric even in a banking turn.
 function ribbons(kind,count,segments,w,dw,h,dh,speed,spread){
  const geo=new T.InstancedBufferGeometry(),pos=[],idx=[]
  if(lite){segments=Math.max(2,Math.ceil(segments*.54));w*=1.56;dw*=1.4;}
  for(let i=0;i<=segments;i++){
   pos.push(-1,i/segments,0,1,i/segments,0)
   if(i){const n=2*i;idx.push(n-2,n-1,n,n,n-1,n+1)}
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx)
  const data=[],anchors=[],source=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
  source.setUsage(T.DynamicDrawUsage)
  for(let i=0;i<count;i++){
   const p=samples[i%samples.length]
   anchors.push(p)
   data.push(97*random(),speed+random()*spread,w+random()*dw,h+random()*dh)
  }
  geo.setAttribute('source',source)
  geo.setAttribute('recipe',new T.InstancedBufferAttribute(new Float32Array(data),4))
  geo.instanceCount=count
  const mat=new T.ShaderMaterial({uniforms,defines:{[kind]:1},vertexShader:vert,fragmentShader:frag,transparent:true,blending:kind==='TONGUE'?T.NormalBlending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false})
  mat.forceSinglePass=true
  const obj=new T.Mesh(geo,mat);obj.frustumCulled=false;obj.renderOrder=kind==='TONGUE'?3:4
  obj.name=kind;group.add(obj);batches.push({anchors,source})
 }
 if(roc){
  ribbons('TONGUE',samples.length,11,.032,.053,.097,.244,1.19,1.68)
  ribbons('CINDER',samples.length*(lite?1:2),2,.0028,.0058,.19,.38,.57,.85)
 }else if(fan){
  ribbons('PRISM',samples.length,3,.003,.009,.075,.279,.27,.43)
 }
 let halo
 if(fan){
  const veil=new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
   uniforms,toneMapped:false,
   vertexShader:`
    varying vec2 vPetal;
    void main(){vPetal=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
   `,
   fragmentShader:`
    varying vec2 vPetal;
    uniform float skyTime,skyPower;
    ${rainbow}
    float contour(float s,float w){
     float aa=max(0.0011,fwidth(s)*0.88);
     return 1.0-smoothstep(w,w+aa,abs(s));
    }
    void main(){
     float r=length(vPetal);
     float t=skyTime;
     float angle=atan(vPetal.y,vPetal.x+0.00001);
     float a=angle+t*.076;
     float b=angle-t*.095;
     float petal=0.5+0.5*cos(a*18.);
     float inner=0.5+0.5*cos(b*12.);
     float vein=0.5+0.5*cos(b*36.+1.94*sin(13.*r-1.8*t));
     float rays=pow(0.5+0.5*cos(72.*a-1.5*sin(9.*r-t)),5.0);
     float radius=0.595+0.251*sqrt(petal)+0.018*cos(t*1.93);
     float pulse=fract(r*4.3-0.43*t);
     float wave=1.0-smoothstep(.004,.074,abs(pulse-.5));
     float glint=pow(petal,13.)*exp(-95.*abs(r-radius));
     vec3 gold=vec3(1.,.73,.28),jade=vec3(.028,.96,.91);
     vec3 rainbow=spectral(11.0*r-2.1*t+2.26*cos(12.0*a));
     float k=0.065*contour(r-.867,.002)+0.25*contour(r-.847,.0015);
     k+=0.33*contour(r-radius,.002)+.20*contour(r-.954*radius,.001);
     k+=.28*contour(r-.773,.0015)+.08*contour(r-.752,.002);
     k+=.26*contour(r-.566-inner*.194,.002)+.13*contour(r-.394-.19*sqrt(inner),.006);
     float glow=exp(-14.*abs(r-radius))*(.29+.13*petal);
     float corona=(.19+.36*rays)*exp(-10.*abs(r-.731));
     float rays2=smoothstep(.56,.85,r)*pow(vein,6.0)*.11;
     vec3 color=gold*(k+glint*1.17+rays2)+mix(jade,rainbow,.36)*corona;
     color+=mix(jade,rainbow,.65)*(glow+wave*.162+vein*.045);
     float fade=smoothstep(.28,.59,r)*(1.0-smoothstep(.875,1.,r));
     gl_FragColor=vec4(color,fade*(.87+skyPower*.29));
    }
   `
  })
  veil.forceSinglePass=true
  halo=new T.Mesh(new T.PlaneGeometry(2,2),veil)
  halo.name='Peacock aureole';halo.renderOrder=-4;halo.frustumCulled=false
  group.add(halo)
 }
 const local=new T.Matrix4(),tailBox=new T.Box3();
 function update() {
   // Only these sampled vertices need a CPU skinning pass. Bind matrices
   // are refreshed after the AnimationMixer and the procedural wing offsets.
   root.parent?.updateWorldMatrix(true,false);
   root.updateMatrixWorld(true);
   if(rain){rain();return;}
   local.copy(group.matrixWorld).invert().multiply(mesh.matrixWorld);
   if(halo)tailBox.makeEmpty();
   for(let i=0;i<samples.length;i++){
     const p=samples[i];
     mesh.getVertexPosition(p.index,p.at);
     p.at.applyMatrix4(local);
     if(halo)tailBox.expandByPoint(p.at);
   }
   for(let j=0;j<batches.length;j++){
     const {anchors,source}=batches[j];
     for(let i=0;i<anchors.length;i++){
       const v=anchors[i].at;
       source.setXYZ(i,v.x,v.y,v.z);
     }
     source.needsUpdate=true;
   }
   if(halo){
     const lo=tailBox.min,hi=tailBox.max;
     halo.position.set((lo.x+hi.x)*.5,lo.y+(hi.y-lo.y)*.41,lo.z-.086);
     const radius=Math.max((hi.x-lo.x)*.593,(hi.y-lo.y)*.681);
     halo.scale.set(radius,radius*.84,1);
   }
 }
 function dispose(){
   group.removeFromParent();
   for(const o of group.children){o.geometry.dispose();o.material.dispose();}
   if(mesh.material===material)mesh.material=original;
   material.dispose();
 }
 return {update,dispose};
}

export function skyFire(model,id,star,lite=false) {
  if(!Object.hasOwn(sockets,id))return null;
  const head=model.getObjectByName('head');
  if(!head?.isBone)return null;
  const clock={value:0};
  const eyes=gaze(head,sockets[id],star,clock);
  const wings=star===3?plumage(model,id,lite,clock):null;
  let disposed=false;
  function update(dt=0){
    if(disposed)return;
    clock.value+=dt;
    wings?.update();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    eyes.removeFromParent();
    eyes.geometry.dispose();
    eyes.material.dispose();
    wings?.dispose();
  }
  update();
  return {update,dispose};
}
