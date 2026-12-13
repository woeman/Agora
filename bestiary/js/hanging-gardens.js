// The inner court. Repeated brick, faience, leaf and petal work is batched
// by shape. All motion comes from the scene clock, never the combat RNG.
import * as T from 'three';
import {eveningClouds} from './clouds.js';

const gold = 0xeeb460, lapis = 0x14376c, tile = 0x136c82, shade = 0x112338;
export function gardens({root, updates, lights}, gateZ=-5.43) {
  const batches = new Map(), dummy = new T.Object3D();
  const block = new T.BoxGeometry(), disc = new T.CylinderGeometry(1,1,1,12);
  const jewel = new T.OctahedronGeometry(), leaf = new T.SphereGeometry(1,6,4);
  // A pad, its stamens and its petals ride the same swell.
  let motion = null;
  const mouths = [], moving = [];
  function shape(type,col,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    dummy.position.set(x,y,z); dummy.scale.set(w,h,d); dummy.rotation.set(rx,ry,rz); dummy.updateMatrix();
    if (!batches.has(type)) batches.set(type,[]);
    batches.get(type).push([dummy.matrix.clone(),new T.Color(col),motion]);
  }
  // Shared ribbon surface for the two canals and six stepped spillways.
  const positions=[], flow=[], indices=[];
  function strip(rows) {
    let i = positions.length/3;
    rows.forEach(([a,b,v,fall],j)=>{
      positions.push(...a,...b); flow.push(0,v,fall,1,v,fall);
      if(j) indices.push(i-2,i-1,i,i,i-1,i+1);
      i+=2;
    });
  }
  let seed=31415;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Enamel finials on the bridge, a tiled runner and low riverside plantings.
  // The centre remains below the bench in modes that put reserves in the scene.
  for(const side of [-1,1]){
    for(const z of [7.64,9.56]){
      const x=side*1.36;
      shape(disc,lapis,x,.337,z,.167,.056,.167);
      shape(disc,gold,x,.379,z,.154,.027,.154);
      shape(jewel,0xffb958,x,.503,z,.106,.185,.106);
      shape(disc,gold,x,.632,z,.083,.033,.083);
    }
    shape(block,lapis,side*1.35,.223,8.6,.186,.038,1.62);
    shape(block,gold,side*1.35,.25,8.6,.07,.017,1.62);
    for(const x of [.44,1.13]) {
      shape(block,lapis,side*x,-.309,6.04,.133,.016,2.8);
      shape(block,gold,side*x,-.295,6.04,.029,.012,2.8);
    }
    for(let i=0;i<11;i++){
      const z=4.79+i*.253;
      shape(block,i%2?tile:lapis,.79*side,-.302,z,.138,.012,.138,0,.785);
      shape(block,gold,.79*side,-.29,z,.065,.012,.065,0,.785);
    }
    for(let i=0;i<9;i++){
      const z=7.82+.195*i;
      shape(block,tile,.86*side,-.088,z,.142,.015,.142,0,.785);
      shape(block,gold,.86*side,-.076,z,.067,.012,.067,0,.785);
    }
    for(let j=0;j<11;j++){
      const z=7.18+.21*Math.cos(j*5), x=side*(1.92+j*.32);
      shape(leaf,0x294f43,x,-.398,z,.31,.146,.233);
      for(let k=0;k<6;k++){
        const a=k*2.4+j;
        motion={kind:'leaf',phase:a*.5+j*.34,weight:.36};
        shape(leaf,[0x287652,0x609543,0x357153][k%3],x+.165*Math.cos(a),-.271+.047*Math.sin(a),
          z+.165*Math.sin(a),.215,.044,.072,0,-a,.36+.24*Math.sin(a));
      }
      motion=null;
      if(j%2)shape(jewel,j%3?0xe27d61:0xffbf69,x,-.118,z,.075,.128,.081);
    }
  }
  // The royal road. The stair noses and rosettes are part of the existing
  // instance batches so the procession adds no new draw calls.
  for(let i=0;i<5;i++){
    const y=.026+i*.065, z=-4.63-i*.30, half=1.63-i*.07;
    shape(block,i%2?lapis:0x1c526d,0,y-.084,z,2*half,.166,.305);
    shape(block,gold,0,y+.002,z+.132,2*half,.014,.023);
    shape(block,0x792f39,0,y+.003,z,1.16,.018,.30);
    for(const sign of [-1,1]){
      shape(block,gold,sign*.56,y+.015,z,.035,.015,.30);
      for(let k=0;k<4;k++) shape(block,k%2?gold:0x60caba,sign*(.68+.16*k),y+.02,z,.078,.018,.078,0,.785);
    }
  }
  // Eight-pointed star of the evening on the neutral seam.
  for(const x of [-3.55,0,3.55]){
    const r=x===0?.14:.108;
    shape(disc,gold,x,.073,0,r,.016,r);
    shape(disc,lapis,x,.085,0,r*.84,.015,r*.84);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      shape(jewel,j%2?0x73d4ce:gold,x+r*.42*Math.cos(a),.101,r*.42*Math.sin(a),r*.39,.014,r*.143,0,-a);
    }
  }
  for (const side of [-1,1]) {
    function box(col,x,y,z,w,h,d) {shape(block,col,x*side,y,z,w,h,d)}
    // Stepped terraces with a gold and turquoise running border.
    box(shade,4.52,-.22,0,1.18,.26,8.94);
    box(lapis,5.9,.02,0,1.92,.79,8.8);
    box(0xad7040,6.36,.34,0,1.15,.91,8.6);
    for (const [x,y,w,h,col] of [[3.83,.007,.35,.10,lapis],[3.98,.052,.06,.11,gold],
      [5.06,.42,.26,.09,gold],[5.35,.49,.91,.12,tile],[5.34,.56,.95,.05,gold],
      [6.41,.81,1.37,.1,lapis],[6.41,.885,1.42,.055,gold]]) box(col,x,y,0,w,h,8.6);
    for (let i=0;i<17;i++){
      const z=(i-8)*.5;
      shape(block,i%2?gold:0x7ddbd2,side*3.825,.073,z,.144,.04,.144,0,Math.PI/4);
      box(i%2?0x1c587b:lapis,5.015,.19,z,.19,.38,.474);
      shape(jewel,gold,4.914*side,.18,z,.055,.109,.103);
    }
    for (const z of [-4.32,4.32]){
      box(lapis,1.98,-.003,z,3.94,.112,.21);
      box(gold,1.98,.058,z,3.94,.029,.036);
      box(lapis,4.49,0,z,1,.22,.21);
    }
    // Inset lapis panels beneath the spillways and scalloped gold lips.
    for (const z of [-2.86,0,2.86]){
      for(let i=-3;i<=3;i++){
        box(i%2?0x34908c:0x194575,5.395,.957,z+i*.093,.545,.028,.084);
        shape(disc,gold,side*4.84,.96,z+i*.099,.058,.031,.058);
      }
    }
    for(let i=0;i<8;i++){
      const z=i-3.5;
      for(const k of [-1,1]) shape(block,0xf3cd85,side*3.584,.048,z+k*.147,.019,.018,.36,0,k*side*.32);
      shape(jewel,tile,side*3.584,.059,z,.059,.025,.073);
    }
    // Twin lotus fountains flank the processional gate. Keep the highest
    // petal below a champion's shoulder and the pool clear of the back rank.
    const cx=side*2.5;
    for (const [col,y,r,h] of [
      [lapis,-.2,.81,.41],[gold,.015,.82,.05],[tile,.072,.75,.073],
      [lapis,.137,.78,.085],[gold,.19,.79,.038],[0x2699a2,.213,.707,.02],
      [lapis,.41,.163,.38],[gold,.565,.24,.062],[tile,.65,.332,.12],
      [lapis,.733,.387,.054],[gold,.778,.404,.042],[0x60d1cb,.805,.357,.016]
    ]) shape(disc,col,cx,y,gateZ,r,h,r);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6, dx=Math.cos(a), dz=Math.sin(a);
      shape(jewel,j%2?gold:0x58ccce,cx+.758*dx,.12,gateZ+.758*dz,.058,.071,.069,0,-a);
      shape(jewel,j%2?gold:0xfce09d,cx+.133*dx,.922,gateZ+.133*dz,.069,.184,.058,0,-a,-.81);
      if(j%2)continue;
      // Narrow ribbons pour over six lips into the lower basin.
      const ribbon=[];
      for(let k=0;k<=6;k++){
        const p=k/6, r=.35+.25*p, h=.815+.115*p-.7*p*p;
        const x=cx+r*dx, z=gateZ+r*dz, w=.057-p*.018;
        ribbon.push([[x+w*dz,h,z-w*dx],[x-w*dz,h,z+w*dx],.76+.97*p*p,1]);
      }
      strip(ribbon);
      for(let n=0;n<4;n++){
        motion={kind:'foam',phase:j*2+n*3+side};
        shape(leaf,n%2?0xd8fff4:0x72e7dc,cx+.593*dx+.041*Math.sin(n*5),.24,
          gateZ+.593*dz+.041*Math.cos(n*5),.058,.031,.047);
      }
      motion=null;
    }
    shape(jewel,0x64efdf,cx,1.03,gateZ,.108,.21,.108);
    strip([-4.27,4.27].map(z=>[[side*4,-.024,z],[side*4.99,-.024,z],z,0]));
    for (const z of [-2.86,0,2.86]){
      box(lapis,5.38,.73,z,1.03,.45,1.1);
      for(const s of [-1,1]) {
        box(gold,5.24,.968,z+s*.39,.94,.11,.12);
        box(0x286682,4.9,.72,z+s*.46,.31,.69,.26);
        box(gold,4.9,1.085,z+s*.46,.34,.085,.295);
        shape(jewel,0x71e1db,side*4.91,1.19,z+s*.46,.125,.16,.125);
      }
      box(gold,5.24,.926,z,.96,.07,.9);
      strip([[5.69,.98,0],[4.87,.98,.82],[4.75,.91,.98],[4.63,.7,1.21],[4.55,.4,1.52],[4.5,-.036,1.97]]
        .map(([x,y,v])=>[[x*side,y,z-.325],[x*side,y,z+.325],v,1]));
      mouths.push([side,z]);
      for(let j=0;j<19;j++) {
        motion = {kind:'foam', phase:j*2.4+z+side};
        shape(leaf,j%2?0xe0fff8:0x78ded6,side*(4.37+.22*random()),.01+random()*.058,z-.32+random()*.64,.075,.035,.063);
      }
      motion = null;
    }
    for (const z of [-3.92,-1.72,-1.16,1.07,1.82,3.88]){
      const x=side*(4.24+random()*.42);
      motion = {kind:'lotus', phase:2.7*z+x};
      shape(disc,0x287960,x,.001,z,.157,.017,.157);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        shape(jewel, i%2?0xf48b94:0xffded1,x+.062*Math.cos(a),.075,z+.062*Math.sin(a),.055,.094,.043,0,-a,-.75);
      }
      shape(leaf,gold,x,.117,z,.045,.045,.045);
      motion = null;
    }
    // Date palms with arched sprays of fronds. Leave the sight line from
    // the observer's platform open on the near left terrace.
    for(const z of [-3.45,-.82,3.72]){
      const x=side*(6.49+random()*.28), h=1.85+random()*.55;
      shape(disc,0x755038,x,.91+h*.5,z,.115,h,.115);
      for(let i=0;i<8;i++) shape(disc,0xc5904d,x,.98+h*i/8,z,.133,.048,.133);
      for(let j=0;j<11;j++){
        const a=j*2.4, L=.76+random()*.68;
        for(let n=0;n<5;n++){
          const t=(n+.5)/5, r=t*L;
          motion = {kind:'leaf', phase:z*.75+x*.44+a*.14, weight:t*t};
          shape(leaf,[0x175443,0x29725a,0x80a545,0x418556][(j+n)%4],
            x+r*Math.cos(a),.91+h+.42*Math.sin(t*2.9)-.38*t*t,z+r*Math.sin(a),
            .175*L,.07,.17*(1.19-t*.85),0,-a,Math.atan2(1.22*Math.cos(t*2.9)-.76*t,L));
        }
      }
    }
    for(let i=0;i<64;i++){
      const z=(random()-.5)*8.38, x=5.83+random()*.8;
      motion = {kind:'leaf', phase:z*.75+side*x*.44, weight:.22};
      shape(leaf,[0x224b3e,0x377444,0x719941][i%3],side*x,.97,z,.34,.15+random()*.19,.28);
      if(i%3)shape(jewel,i%2?0xff9e63:0xdd4672,side*x,1.24,z,.096,.116,.12);
      if(i%2) continue;
      for(let k=0;k<3+i%5;k++) {
        motion = {kind:'leaf', phase:z*.75+side*x*.44, weight:.22+k*.09};
        shape(leaf,k%2?0x4f904e:0x286448,side*(5.76-.052*k),1.1-.076*k,z+.041*Math.sin(k*2),.12,.095,.057,.58,0,.3);
      }
    }
    motion = null;
  }
  for(const [geo,list] of batches){
    const mat=new T.MeshStandardMaterial({roughness:geo===leaf?.79:.48,metalness:geo===jewel?.31:.07});
    const m=new T.InstancedMesh(geo,mat,list.length);
    const actors=[];
    list.forEach(([matrix,color,motion],i)=>{
      m.setMatrixAt(i,matrix);m.setColorAt(i,color);
      if (motion) actors.push({start:16*i+12, rest:matrix.elements, motion});
    });
    if (actors.length) {
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      moving.push({buffer:m.instanceMatrix, actors});
    }
    m.receiveShadow=true; m.castShadow=geo!==jewel;root.add(m);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('flow',new T.Float32BufferAttribute(flow,3));geo.setIndex(indices);
  const time={value:0}, moon={value:0};
  const water=new T.ShaderMaterial({
    uniforms:{time,moon},side:T.DoubleSide,
    vertexShader:`attribute vec3 flow; varying vec3 f;
    void main(){f=flow;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 f; uniform float time,moon;
    void main(){
      float u=f.x, z=f.y;
      vec3 white=vec3(.84,1.,.98);
      vec3 col;
      if (f.z>.5) {
        // Invert travel distance to get an accelerating sheet as it clears the lip.
        float travel=min(.82,z)+sqrt(.04+max(0.,z-.82))-.20;
        float v=travel-1.15*time;
        float strand=sin(81.*u+1.1*sin(u*31.)+.44*sin(10.*v+u*20.));
        float curl=sin(v*21.+u*12.+sin(u*47.+v*7.));
        float streak=smoothstep(-.25,1.,strand+.48*curl);
        col=mix(vec3(.024,.39,.45),white,.14+.54*streak+.12*curl);
        col=mix(col,white,.48*smoothstep(1.62,1.95,z)+.25*exp(-110.*(z-.86)*(z-.86)));
      } else {
        float v=z-time*.14;
        float wave=sin(v*16.+sin(u*23.+v*3.))+sin(v*12.-u*8.+sin(v*4.+u*4.));
        float rim=smoothstep(.27,.5,abs(u-.5));
        col=mix(vec3(.012,.15,.19),vec3(.02,.51,.46),.55+.19*wave-.40*rim);
        // Compute distance from the nearest line of impact in canal coordinates.
        float dz=max(abs(mod(z+1.43,2.86)-1.43)-.23,0.);
        float dist=length(vec2((u-.47)*.99,dz))+.013*wave;
        float crest=smoothstep(.59,1.,cos(dist*36.-time*6.8));
        float foam=1.-smoothstep(.05,.19,dist+.022*sin(z*88.+time*7.));
        col=mix(col,white,.78*foam+.32*crest*exp(-dist*2.3));
        col+=vec3(.47,.38,.21)*smoothstep(1.47,1.98,wave);
      }
      col*=mix(vec3(1.),vec3(.49,.69,.94),moon);
      if(f.z<.5){
        // Fragmented amber columns under the two braziers at each end.
        float d=4.25-abs(z);
        float w=.45+.55*sin(46.*d+3.*time+sin(42.*u-3.7*time));
        float axis=u-.36+.08*sin(17.*d+2.*time)+.05*sin(58.*d-time);
        float glint=exp(-d*1.28-32.*axis*axis)*w*w;
        col+=vec3(1.,.46,.095)*(.49+1.21*moon)*glint;
        col+=vec3(.32,.57,.91)*moon*pow(max(0.,sin(z*32.+u*18.-time*3.+sin(55.*u))),7.)*.19;
      }
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  root.add(new T.Mesh(geo,water));
  const fire=new T.BufferGeometry(), sparks=new T.BufferAttribute(new Float32Array(4*18*3),3);
  fire.setAttribute('position',sparks);
  const embers=new T.Points(fire,new T.PointsMaterial({color:0xffc468,size:.042,transparent:true,opacity:.91,depthWrite:false,blending:T.AdditiveBlending}));
  embers.frustumCulled=false;root.add(embers);
  // The tops of the terraces frame the sky during the camera approach.
  const cloudMap=new T.CanvasTexture(eveningClouds());
  cloudMap.colorSpace=T.SRGBColorSpace;
  cloudMap.wrapS=T.RepeatWrapping; cloudMap.repeat.x=4;
  const horizon=new T.Mesh(new T.CylinderGeometry(46,46,14,48,1,true),
    new T.MeshBasicMaterial({map:cloudMap, side:T.BackSide, depthWrite:false,
      transparent:true, opacity:.39, fog:false}));
  horizon.position.y=12;
  root.add(horizon);

  // A single buffer for the short, arcing jets kicked up below all six falls.
  const count=24, sprayGeo=new T.BufferGeometry();
  const drops=new T.BufferAttribute(new Float32Array(mouths.length*count*3),3).setUsage(T.DynamicDrawUsage);
  sprayGeo.setAttribute('position',drops);
  const spray=new T.Points(sprayGeo,new T.PointsMaterial({
    color:0xe6fff9, size:.028, transparent:true, opacity:.76, depthWrite:false
  }));
  spray.frustumCulled=false;root.add(spray);
  updates.push((t,night=0)=>{
    time.value=t; moon.value=night;
    horizon.material.opacity=.39-.17*night;
    cloudMap.offset.x=-(t*.002)%1;
    mouths.forEach(([side,z],i)=>{
      for(let j=0;j<count;j++){
        const n=i*count+j, p=(t*(1.78+(j%7)*.12)+n*.618)%1;
        drops.setXYZ(n, side*(4.49-(.06+.03*(j%9))*p),
          .027+(.34+.094*(j%6))*p*(1-p), z+.27*Math.sin(n*37)+.12*p*Math.sin(n*17));
      }
    });
    drops.needsUpdate=true;
    for (const {buffer,actors} of moving) {
      const a=buffer.array;
      for (const {start,rest,motion} of actors) {
        const {kind,phase,weight}=motion;
        let x=rest[12], y=rest[13], z=rest[14];
        if (kind==='lotus') {
          x+=.034*Math.sin(t*.67+phase);
          y+=.014*Math.sin(t*1.82+phase)+.005*Math.sin(t*3.01+phase);
          z+=.039*Math.cos(t*.73+phase);
        } else if (kind==='foam') {
          x+=.043*Math.sin(t*4.3+phase);
          y+=.025*Math.sin(t*7.2+phase);
          z+=.028*Math.cos(t*5.1+phase);
        } else {
          const gust=weight*(.065*Math.sin(.9*t+phase)+.026*Math.sin(1.86*t+phase));
          x+=gust; z+=.46*gust; y+=weight*.049*Math.cos(1.5*t+phase);
        }
        a[start]=x; a[start+1]=y; a[start+2]=z;
      }
      buffer.needsUpdate=true;
    }
    lights.slice(0,4).forEach((l,i)=>{
      for(let j=0;j<18;j++){
        const k=(t*(.45+.04*(j%6))+j*.618+i*.26)%1;
        sparks.setXYZ(i*18+j,l.position.x+Math.sin(j*32+t*1.2)*(.065+k*.23),l.position.y+k*1.15,l.position.z+.13*Math.cos(j*25+t));
      }
    });
    sparks.needsUpdate=true;
  });
}
