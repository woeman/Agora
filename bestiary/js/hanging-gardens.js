// The inner court. Repeated brick, faience, leaf and petal work is batched
// by shape. All motion comes from the scene clock, never the combat RNG.
import * as T from 'three';

const gold = 0xeeb460, lapis = 0x14376c, tile = 0x136c82, shade = 0x112338;
export function gardens({root, updates, lights}) {
  const batches = new Map(), dummy = new T.Object3D();
  const block = new T.BoxGeometry(), disc = new T.CylinderGeometry(1,1,1,12);
  const jewel = new T.OctahedronGeometry(), leaf = new T.SphereGeometry(1,6,4);
  function shape(type,col,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    dummy.position.set(x,y,z); dummy.scale.set(w,h,d); dummy.rotation.set(rx,ry,rz); dummy.updateMatrix();
    if (!batches.has(type)) batches.set(type,[]);
    batches.get(type).push([dummy.matrix.clone(),new T.Color(col)]);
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
      for(let j=0;j<19;j++) shape(leaf,j%2?0xb2f2dc:0x61d8d0,side*(4.37+.22*random()),.01+random()*.058,z-.32+random()*.64,.075,.035,.063);
    }
    for (const z of [-3.92,-1.72,-1.16,1.07,1.82,3.88]){
      const x=side*(4.24+random()*.42);
      shape(disc,0x287960,x,.001,z,.157,.017,.157);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        shape(jewel, i%2?0xf48b94:0xffded1,x+.062*Math.cos(a),.075,z+.062*Math.sin(a),.055,.094,.043,0,-a,-.75);
      }
      shape(leaf,gold,x,.117,z,.045,.045,.045);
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
          shape(leaf,[0x175443,0x29725a,0x80a545,0x418556][(j+n)%4],
            x+r*Math.cos(a),.91+h+.42*Math.sin(t*2.9)-.38*t*t,z+r*Math.sin(a),
            .175*L,.07,.17*(1.19-t*.85),0,-a,Math.atan2(1.22*Math.cos(t*2.9)-.76*t,L));
        }
      }
    }
    for(let i=0;i<64;i++){
      const z=(random()-.5)*8.38, x=5.83+random()*.8;
      shape(leaf,[0x224b3e,0x377444,0x719941][i%3],side*x,.97,z,.34,.15+random()*.19,.28);
      if(i%3)shape(jewel,i%2?0xff9e63:0xdd4672,side*x,1.24,z,.096,.116,.12);
      if(i%2) continue;
      for(let k=0;k<3+i%5;k++)
        shape(leaf,k%2?0x4f904e:0x286448,side*(5.76-.052*k),1.1-.076*k,z+.041*Math.sin(k*2),.12,.095,.057,.58,0,.3);
    }
  }
  for(const [geo,list] of batches){
    const mat=new T.MeshStandardMaterial({roughness:geo===leaf?.79:.48,metalness:geo===jewel?.31:.07});
    const m=new T.InstancedMesh(geo,mat,list.length);
    list.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)});
    m.receiveShadow=true; m.castShadow=geo!==jewel;root.add(m);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('flow',new T.Float32BufferAttribute(flow,3));geo.setIndex(indices);
  const time={value:0};
  const water=new T.ShaderMaterial({
    uniforms:{time},side:T.DoubleSide,
    vertexShader:`attribute vec3 flow; varying vec3 f;
    void main(){f=flow;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 f; uniform float time;
    void main(){
      float u=f.x,v=f.y-time*(.16+f.z*1.08);
      float wave=sin(v*16.+sin(u*23.+v*3.))+sin(v*12.-u*8.+sin(v*4.+u*4.));
      float glint=smoothstep(1.42,1.96,wave);
      float thread=smoothstep(.65,1.,sin(u*57.+sin(v*9.)*.46));
      float rim=smoothstep(.27,.5,abs(u-.5));
      vec3 col=mix(vec3(.012,.18,.20),vec3(.02,.53,.49),.55+.19*wave-.40*rim);
      col=mix(col,vec3(.12,.68,.70)+.43*thread,f.z*.81);
      gl_FragColor=vec4(col+(.22+.29*f.z)*glint,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  root.add(new T.Mesh(geo,water));
  const fire=new T.BufferGeometry(), sparks=new T.BufferAttribute(new Float32Array(4*18*3),3);
  fire.setAttribute('position',sparks);
  const embers=new T.Points(fire,new T.PointsMaterial({color:0xffc468,size:.042,transparent:true,opacity:.91,depthWrite:false,blending:T.AdditiveBlending}));
  embers.frustumCulled=false;root.add(embers);
  updates.push(t=>{
    time.value=t;
    lights.slice(0,4).forEach((l,i)=>{
      l.intensity=3.75+.45*Math.sin(t*8+i)+.22*Math.cos(13*t);
      for(let j=0;j<18;j++){
        const k=(t*(.45+.04*(j%6))+j*.618+i*.26)%1;
        sparks.setXYZ(i*18+j,l.position.x+Math.sin(j*32+t*1.2)*(.065+k*.23),1.36+k*1.15,l.position.z+.13*Math.cos(j*25+t));
      }
    });
    sparks.needsUpdate=true;
  });
}
