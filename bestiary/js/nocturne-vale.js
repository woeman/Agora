// Surfaces and planting unique to the Nocturne court. The near mountains
// retain their actual surveyed vertices, including the citadel footings.
import * as T from 'three';
const tau=Math.PI*2;
const output=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

// Follow the surfaces in world space so the stone courses stay at one scale
// across thin pillars, sloping rock and the broad stair treads.
export function dressStone(P,maps,clock,enabled) {
  const families={
    cliff:['mountain'],
    stone:['riverbank','stone','carvedStone','stoneShade','stonePale','stoneDark','weatheredStone','citadel','citadelShade','wetRock','basalt'],
    metal:['silver','tarnish','bronze','lapis']
  };
  for(const [family,keys] of Object.entries(families)) for(const name of keys){
    const material=P[name];
    material.userData.still=true; // it colours the stone and never moves it (court-solid.js)
    material.customProgramCacheKey=()=>'nocturne-'+family+'-1';
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{uWear:enabled,uCrag:{value:maps.slate},uClock:clock});
      shader.vertexShader='varying vec3 vRock;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 posStone=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          posStone=instanceMatrix*posStone;
        #endif
        vRock=(modelMatrix*posStone).xyz;
        #include <project_vertex>`);
      shader.fragmentShader=`
        uniform float uWear,uClock;
        uniform sampler2D uCrag;
        varying vec3 vRock;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(uWear>.5){
          vec3 nRock=inverseTransformDirection(normal,viewMatrix);
          vec3 blend=pow(abs(nRock),vec3(3.));
          blend/=max(.001,blend.x+blend.y+blend.z);
          vec3 pRock=vRock*${family==='cliff'?'.143':'.52'};
          float grit=dot(blend,vec3(texture2D(uCrag,pRock.zy).g,texture2D(uCrag,pRock.xz).g,texture2D(uCrag,pRock.xy).g));
          ${family==='cliff'?cliff:family==='stone'?limestone:alloy}
        }
        #include <opaque_fragment>`);
      // Keep distant ledges distinct through the normal scene fog.
      if(family==='cliff')shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
        vec3 noFog=gl_FragColor.rgb;
        #include <fog_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,noFog,.68*uWear);`);
    };
    material.needsUpdate=true;
  }
}
const limestone=`
  float wet=smoothstep(.82,1.85,1.9-vRock.y);
  float patina=clamp(.42+grit*1.48,.33,1.12);
  float groove=abs(fract(vRock.y*3.42+grit*.049)-.5);
  float cut=1.-smoothstep(.004,.023+fwidth(groove)*.64,groove);
  float chips=1.-smoothstep(.03,.135,grit);
  float baseAO=.70+.30*smoothstep(.0,.6,vRock.y);
  outgoingLight*=patina*baseAO*(1.-.24*wet)*(1.-.32*cut*(1.-abs(nRock.y)));
  outgoingLight*=mix(vec3(.79,.83,.95),vec3(.25,.38,.42),wet*chips*.74);
  outgoingLight+=vec3(.012,.023,.058)*max(nRock.y,0.)*patina;
`;
const alloy=`
  float rim=pow(1.-abs(dot(nRock,normalize(cameraPosition-vRock))),3.);
  outgoingLight*=.39+min(.79,grit*1.65);
  outgoingLight+=vec3(.065,.087,.123)*rim;
`;
const cliff=`
  float stratum=texture2D(uCrag,vRock.xy*.042+vRock.z*.021).g;
  float face=clamp(dot(nRock,normalize(vec3(-.82,.52,.14)))*.94+.16,.06,1.);
  float ridge=smoothstep(.0,10.,vRock.y+stratum*3.);
  float frost=smoothstep(.55,.91,grit*.83+stratum*.17+nRock.y*.22+ridge*.42);
  vec3 shale=mix(vec3(.006,.013,.028),vec3(.075,.106,.209),ridge*.74+.12);
  vec3 stone=shale*(.13+grit*2.7)*(.19+face*1.57)+vec3(.18,.28,.45)*frost*(.19+face*.72);
  float veil=texture2D(uCrag,vRock.xy*vec2(.018,.064)+vec2(uClock*.002,0.)).g;
  float farMist=smoothstep(16.,51.,length(vRock.xz));
  float haze=(.45+.52*veil)*(1.-smoothstep(-1.,5.2,vRock.y+veil*1.6));
  outgoingLight=mix(outgoingLight*.57,stone,.89);
  outgoingLight+=vec3(.015,.031,.075)*farMist+vec3(.012,.031,.079)*haze;
`;

// The glacial horizon lies beyond the three ranges. Blending both ends of
// each sector allows continuous rotation without a vertical cut in the sky.
export function horizon(maps,clock,field,cover) {
  const sky=new T.Mesh(new T.SphereGeometry(59,48,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{atlas:{value:maps.peaks},ready:maps.skyReady,hour:clock,wind:field,cover},
    vertexShader:`varying vec3 horizon;
      void main(){horizon=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform sampler2D atlas,wind;
      uniform float hour,ready,cover;
      varying vec3 horizon;
      void main(){
        if(ready<.5)discard;
        vec3 dir=normalize(horizon);
        float u=atan(dir.x,-dir.z)*.47746483+.588;
        float h=dir.y*1.27+.145;
        float s=fract(u);
        // Explicit derivatives avoid a blurred mip at the UV discontinuity.
        vec2 dx=vec2(dFdx(u)*.88,dFdx(h)),dy=vec2(dFdy(u)*.88,dFdy(h));
        float v=clamp(h,.006,.993);
        vec3 col=textureGrad(atlas,vec2(s*.88,v),dx,dy).rgb;
        if(s<.13636)col=mix(textureGrad(atlas,vec2(.88+s*.88,v),dx,dy).rgb,col,smoothstep(.0,.13636,s));
        vec2 drift=vec2(hour*.0027,.0);
        float vapour=texture2D(wind,dir.xz*.7+dir.y*vec2(0.,2.3)+drift).r;
        col*=vec3(.54,.60,.79)*(1.-.26*cover);
        col+=vec3(.022,.048,.107)*(.32+vapour);
        col=mix(col,vec3(.004,.012,.044),smoothstep(.87,1.23,h));
        col=mix(vec3(.009,.018,.045),col,smoothstep(-.23,.22,h));
        gl_FragColor=vec4(col,1.);${output}
      }`
  }));
  sky.name='Nocturne · glacial horizon';sky.renderOrder=-2;
  return sky;
}

// Loose drifting banks of mist are clipped by the terrain depth buffer.
// The nearest lies behind the gate, well outside the formation.
export function lowCloud(lite,clock,field,cover) {
  const g=new T.PlaneGeometry(1,1,22,3);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*15)*.027);
  const m=new T.ShaderMaterial({
    uniforms:{hour:clock,wind:field,cover},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 v; varying vec3 w;
      void main(){v=uv;w=(instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying vec2 v;varying vec3 w;uniform float hour,cover;uniform sampler2D wind;
      void main(){
        vec2 a=vec2(w.x*.045+w.z*.073-hour*.004,w.y*.092+.023*w.x);
        float n=texture2D(wind,a).r;
        float billow=texture2D(wind,a*2.9+vec2(.15*n,hour*.009)).g;
        float d=smoothstep(.23,.8,.69*n+.31*billow);
        float edge=sin(v.x*3.14159)*sin(v.y*3.14159);
        float fade=smoothstep(3.,9.,distance(w,cameraPosition));
        gl_FragColor=vec4(vec3(.078,.14,.32)*(.56+.70*n-.18*cover),edge*fade*d*.51);${output}
      }`
  });
  const patches=[[0,1,-12.9,39,4.75,0],[0,3.05,-22,61,5.2,-.044],[-16,.55,0,40,4.8,1.7],[16,.85,0,40,5.2,-1.7],
    [0,1.9,22,58,6.8,0],[4,5.1,-28,65,3.2,.08],[-16,2.8,-15,24,4.8,.15],[17,2.5,-11,21,4.8,-.36]];
  const mesh=new T.InstancedMesh(g,m,lite?5:patches.length),obj=new T.Object3D();
  mesh.name='Nocturne · mist in the ravines';mesh.renderOrder=2;
  for(let i=0;i<mesh.count;i++){
    const [x,y,z,w,h,a]=patches[i];
    obj.position.set(x,y,z);obj.scale.set(w,h,w);obj.rotation.y=a;obj.updateMatrix();
    mesh.setMatrixAt(i,obj.matrix);
  }
  return mesh;
}

// Pendant sprays bend out from the stone and hang under gravity. They retain
// their orientation as the player orbits. Each tier grows from its own socket.
export function wisteria(sites,maps,clock,lite){
  const g=new T.PlaneGeometry(1,1,lite?4:8,lite?4:7);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),t=.5-p.getY(i);
    p.setXYZ(i,x,.10-t,.25*Math.min(1,t*4)-x*x*.65+.03*Math.sin(x*7+t*8));
  }
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{hour:clock,spray:{value:maps.vine},ready:maps.vineReady},
    vertexShader:`
      uniform float hour;
      varying vec2 v;
      varying float tint,fire;
      void main(){
        vec3 root=instanceMatrix[3].xyz;
        float seed=dot(root,vec3(3.29,11.57,7.91));
        tint=.78+.27*sin(seed); v=uv;
        if(cos(seed)<0.)v.x=1.-v.x;
        vec3 p=position;
        float pendulum=(1.-uv.y)*(1.-uv.y);
        p.x+=.053*pendulum*sin(hour*1.43+seed+uv.y);
        p.z+=.026*pendulum*cos(hour*1.97+seed*1.2);
        vec4 w=instanceMatrix*vec4(p,1.);
        fire=exp(-length(vec3(abs(w.x)-4.65,w.y-1.,abs(w.z)-3.65))*1.69);
        gl_Position=projectionMatrix*modelViewMatrix*w;
      }`,
    fragmentShader:`
      varying vec2 v;varying float tint,fire;
      uniform sampler2D spray;
      uniform float ready,hour;
      void main(){
        vec4 c=texture2D(spray,v);
        if(ready<.5||c.a<.38)discard;
        vec3 hue=vec3(.64,.77,1.26)*tint+vec3(2.75,.98,.14)*fire*(1.+.18*sin(hour*7.));
        gl_FragColor=vec4(c.rgb*hue*(.6+.51*v.y),1.);${output}
      }`
  });
  const per=lite?3:5;
  const mesh=new T.InstancedMesh(g,m,sites.length*per),obj=new T.Object3D();
  mesh.name='Nocturne · hanging wisteria';
  let i=0;
  for(const [x,y,z,r] of sites)for(let k=0;k<per;k++){
    const a=k*tau/per+2.418*Math.floor(i/per)+.73*x; // varied arc and length from cluster to cluster
    const radius=r*(.65+.19*Math.sin(i*2.4));
    const length=r*(1.73+.64*Math.sin(i*1.8));
    obj.position.set(x+Math.sin(a)*radius,y+.22+.045*Math.cos(i),z+Math.cos(a)*radius);
    obj.scale.set(r*(lite?2.24:1.83),length,r);
    obj.rotation.set(.11,a,.14*Math.cos(i*1.82),'YXZ');obj.updateMatrix();
    mesh.setMatrixAt(i++,obj.matrix);
  }
  return mesh;
}

// A single batched pass anchors moving pieces on the marble even at low
// shadow quality. Suppress contact as a model leaps or disappears.
export function contactShadows(){
  const plane=new T.PlaneGeometry(1.52,1.52).rotateX(-Math.PI/2);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){
      float d=length(v);float ambient=1.-smoothstep(.15,.43,d);
      float projected=1.-smoothstep(.06,.46,length((v-vec2(.03,-.105))*vec2(1.42,1.08)));
      gl_FragColor=vec4(.004,.006,.016,ambient*.72+projected*.35);
    }`});
  const mesh=new T.InstancedMesh(plane,m,56);
  mesh.name='Nocturne · contact shadows';mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=2;
  const pose=new T.Matrix4(),shadow=new T.Vector3();
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  function follow(figures){
    let n=0;
    for(const {g,fade,air,body} of figures.values()){
      if(!g.visible || fade<.08 || g.position.y>.48 || n===56)continue;
      const s=Math.max(.15,Math.min(1,fade*1.4)*(1.-Math.max(0,g.position.y-.04)));
      // Project the moving silhouette onto the paving. Its pedestal remains
      // on the occupied tile. Lift widens the penumbra below a banking flier.
      if(air && body){
        shadow.copy(body.position).applyQuaternion(g.quaternion).add(g.position);
        const spread=1+.21*Math.max(0,shadow.y);
        pose.makeScale(s*spread,1,s).setPosition(shadow.x,.045,shadow.z);
      }else pose.makeScale(s,1,s).setPosition(g.position.x,.045,g.position.z);
      mesh.setMatrixAt(n++,pose);
    }
    mesh.count=n;
    if(n)mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,follow};
}

// A single instanced stand of firs. Each whorl carries folded, tapered
// boughs with irregular lower edges. Trunks meet the sampled ridge triangles.
export function firs(lite,ranges,bank,clock,maps) {
  let seed=352;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const verts=[],colors=[],indices=[];
  function vertex(x,y,z,shade){
    const i=verts.length/3;
    verts.push(x,y,z);
    colors.push(.026*shade,.081*shade,.101*shade);
    return i;
  }
  const levels=lite?4:6,twigs=lite?4:6;
  for(let j=0;j<levels;j++){
    const f=j/levels,base=f*.8+.08;
    const top=vertex(0,Math.min(1.03,base+.33),0,1.3-.36*f);
    const first=top+1;
    for(let k=0;k<twigs*2;k++){
      const a=(k+.19*rand())*Math.PI/twigs+j*2.4;
      const r=(k%2?.185:.098)*(1.-f*.79)*(.74+rand()*.45);
      vertex(Math.cos(a)*r,base+rand()*.084+(k%2?-.041:.078),Math.sin(a)*r,.21+.91*rand());
    }
    for(let k=0;k<twigs*2;k++)indices.push(top,first+(k+1)%(twigs*2),first+k);
  }
  // Bark below the first bough.
  const start=vertex(0,-.17,0,.25);
  for(let k=0;k<5;k++)vertex(.026*Math.cos(k*tau/5),.27,.026*Math.sin(k*tau/5),.24);
  for(let k=0;k<5;k++)indices.push(start,start+k+1,start+(k+1)%5+1);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
    shader.uniforms.hour=clock;
    shader.vertexShader='uniform float hour;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x+=.013*position.y*position.y*sin(hour*1.08+instanceMatrix[3].x*.72+instanceMatrix[3].z*.37);`);
  };
  const sites=[];
  const near=[];
  for(const side of [-1,1]){
    for(let i=0;i<(lite?65:130);i++){
      const x=side*(rand()*22),z=-21+rand()*6;
      const y=ranges[2].height(x,z);
      if(y>-.7)sites.push([x,y-.06,z,.27+rand()*1.25]);
    }
    for(let i=0;i<(lite?18:43);i++){
      const x=side*(12.8+rand()*4.5),z=-12.7+rand()*17;
      near.push([x,bank(x,z)-.16,z,1.25+rand()*3.43]);
    }
    for(const [i,z] of [-5.3,-2.2,1.1,4].entries()){
      const x=side*(6.7+.4*(i%2));
      near.push([x,.18,z,3.55+rand()*.65],[x+side*.36,.05,z+.27,2.54+rand()*.24]);
    }
  }
  sites.push(...near);
  const obj=new T.Object3D(),forest=new T.InstancedMesh(g,m,sites.length);
  forest.name='Nocturne · alpine firs';
  sites.forEach(([x,y,z,h],i)=>{
    obj.position.set(x,y,z);const width=i>=sites.length-near.length?.68:1.05;
    obj.scale.set(h*width,h,h*width);
    obj.rotation.set(rand()*.08,rand()*tau,rand()*.09-.045);obj.updateMatrix();
    forest.setMatrixAt(i,obj.matrix);
    forest.setColorAt(i,new T.Color().setScalar(.38+rand()*.7));
  });
  // A second, closer level of detail grows around the solid crown.
  // The needles on each branch are cut out in depth, never camera-facing.
  const wood=new T.Group();wood.add(forest);
  const bough=new T.PlaneGeometry(1,1).translate(.50,-.30,0.);
  const needles=new T.ShaderMaterial({
    uniforms:{hour:clock,leaf:{value:maps.fir},ready:maps.firReady},side:T.DoubleSide,
    vertexShader:`varying vec2 v;varying float shade,fade;uniform float hour;
      void main(){
        v=uv;
        vec3 anchor=instanceMatrix[3].xyz;
        vec3 p=position;
        float wave=sin(hour*.98+anchor.x+anchor.y*2.+anchor.z*.34);
        p.y+=.055*uv.x*uv.x*wave;
        vec4 w=instanceMatrix*vec4(p,1.);
        shade=.4+.35*uv.x+.21*cos(anchor.y*24.+anchor.z);
        fade=.53*smoothstep(15.,45.,distance(cameraPosition,w.xyz));
        gl_Position=projectionMatrix*modelViewMatrix*w;
      }`,
    fragmentShader:`varying vec2 v;varying float shade,fade;
      uniform sampler2D leaf;uniform float ready;
      void main(){
        vec4 c=texture2D(leaf,v);
        if(ready<.5||c.a<.43)discard;
        vec3 frost=c.rgb*vec3(.29,.53,.85)*shade*(.58+.45*v.y);
        gl_FragColor=vec4(mix(frost,vec3(.053,.09,.173),fade),1.);${output}
      }`
  });
  const whorls=lite?9:13, branches=lite?5:8;
  const stand=new T.InstancedMesh(bough,needles,near.length*whorls*branches);
  stand.name='Nocturne · spruce branches';
  let idx=0;
  for(const [x,y,z,h] of near){
    for(let j=0;j<whorls;j++)for(let k=0;k<branches;k++){
      const f=j/whorls;
      const reach=(.216+.097*rand())*h*(1.-.84*f);
      obj.position.set(x,y+h*(.192+.80*f+rand()*.056),z);
      obj.rotation.set((rand()-.5)*1.34,k*tau/branches+j*2.42+rand()*.53,rand()*.37-.29+.53*f,'YXZ');
      obj.scale.set(reach,reach*(.44+.34*rand()),reach);
      obj.updateMatrix();stand.setMatrixAt(idx++,obj.matrix);
    }
  }
  wood.add(stand);
  return wood;
}

// Silk fixed to its rod at the top edge. Travelling waves gain amplitude
// toward the lower corners and their derivatives determine the highlights.
export function standards(lite,clock,sockets){
  const g=new T.PlaneGeometry(1,1,lite?8:14,lite?12:22).translate(0,-.5,0);
  const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{hour:clock},
    vertexShader:`
      uniform float hour;
      varying vec2 v;
      varying vec3 w;
      void main(){
        v=uv;
        vec3 p=position;
        float fall=1.-v.y;
        float beat=hour*1.52+instanceMatrix[3].x*.4-fall*3.4;
        float gust=sin(beat)+.51*sin(1.66*beat-.68+v.x);
        p.z+=.047*sin(v.x*16.+.23+gust*fall)*(1.-.53*fall)+.136*fall*gust;
        p.x+=fall*fall*(.12+.12*gust);
        p.y+=fall*(.009*gust*gust+.017*cos(p.x*7.+beat));
        w=(instanceMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:`
      varying vec2 v; varying vec3 w;
      float line(float d,float r){float aa=fwidth(d)*.65;return 1.-smoothstep(r-aa,r+aa,abs(d));}
      void main(){
        vec3 normal=normalize(cross(dFdx(w),dFdy(w)));
        float lustre=pow(abs(dot(normal,normalize(vec3(.45,.66,.84)))),3.);
        float x=abs(v.x-.5);
        float hem=v.y-.28*x;
        float trim=line(x-.433,.017)+line(x-.37,.005)+line(hem-.048,.009)+line(hem-.076,.004);
        vec2 p=vec2(v.x-.5,(v.y-.64)*2.84);
        float a=atan(p.y,p.x+.0001),r=length(p);
        float ray=pow(max(0.,cos(8.*a)),3.);
        float flare=1.-smoothstep(.111,.162,r-.207*ray);
        trim+=line(r-.245,.013)+flare;
        trim+=line(x-.035,.011)*(1.-smoothstep(.27,.33,abs(v.y-.48)));
        trim+=line(abs(x)+abs(v.y-.278)*1.65-.124,.012);
        if(hem<0.)discard;
        vec3 velvet=mix(vec3(.008,.018,.065),vec3(.036,.104,.365),lustre);
        vec3 metal=vec3(.53,.26,.067)*(.38+1.81*lustre);
        vec3 col=mix(velvet,metal,clamp(trim,0.,1.));
        gl_FragColor=vec4(col*(.57+v.y*.6),1.);${output}
      }`});
  const mesh=new T.InstancedMesh(g,m,sockets.length),dummy=new T.Object3D();
  mesh.name='Nocturne · embroidered standards';
  sockets.forEach(([x,y,z,w,h,a],i)=>{
    dummy.position.set(x,y,z);dummy.scale.set(w,h,w);dummy.rotation.y=a;
    dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  });
  return mesh;
}
