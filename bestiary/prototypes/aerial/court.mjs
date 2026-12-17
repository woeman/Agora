// A suspended observatory. All surfaces are generated locally from a fixed seed.
// Bake the ambient light into the scenery so adding a fighter never relights the set.
const TAU = Math.PI * 2;
const {sin, cos} = Math;
export const courtRadius = 5.3;
const radius = courtRadius;
const lamps = 12;

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}

function noiseMap(random) {
  const out = canvas(512);
  const layer = canvas(512);
  out.fillStyle = '#000';
  out.fillRect(0, 0, 512, 512);
  out.globalCompositeOperation = 'lighter';
  for (let size = 4; size <= 512; size *= 2) {
    const image = layer.createImageData(size, size);
    for (let i = 0; i < image.data.length; i += 4) {
      image.data[i] = image.data[i+1] = image.data[i+2] = random() * 254;
      image.data[i+3] = 255;
    }
    layer.putImageData(image, 0, 0);
    out.globalAlpha = .353 * (size/4)**-.57;
    out.drawImage(layer.canvas, 0, 0, size, size, 0, 0, 512, 512);
  }
  return out.canvas;
}

function glow(ctx, x, y, r, colour, falloff = .3) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, colour);
  grad.addColorStop(falloff, colour.slice(0,7) + '28');
  grad.addColorStop(1, colour.slice(0,7) + '00');
  ctx.fillStyle = grad;
  ctx.fillRect(x-r, y-r, r*2, r*2);
}

function stoneDisk(random, cloud, res, battle) {
  const c = canvas(res);
  c.translate(res/2, res/2);
  c.scale(res/(2*radius), res/(2*radius));
  const polar = (r, a) => [r*cos(a), r*sin(a)];
  function stroke(colour, width) {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.stroke();
  }
  function ring(r, colour, width=.008, start = 0, end = TAU) {
    c.beginPath();
    c.arc(0,0,r,start,end);
    stroke(colour, width);
  }
  function line(colour, width, ...points) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i=1; i<points.length; i++) c.lineTo(...points[i]);
    stroke(colour, width);
  }
  function plate(rad, sides, length, width, colour) {
    c.beginPath();
    for(let i=0;i<sides;i++) c.lineTo(rad+length*cos(TAU*i/sides),width*sin(TAU*i/sides));
    c.closePath();
    c.fillStyle = colour;
    c.fill();
  }
  c.fillStyle = '#111924';
  c.fillRect(-6,-6,12,12);
  // Concentric, staggered courses. The seams give a grounded fighter a point
  // of reference without leaving an attackable square under an airborne bird.
  let inner = 0;
  for (const [outer, blocks] of [[.95,1],[1.66,10],[2.42,15],[3.18,19],[3.98,24],[4.81,32],[5.22,48],[5.34,48]]) {
    const step = TAU/blocks;
    const turn = random()*step;
    for (let i=0; i<blocks; i++) {
      const a = i*step+turn, b = a+step;
      c.beginPath();
      c.arc(0,0,outer-.006,a,b);
      c.arc(0,0,inner+.006,b,a,true);
      c.closePath();
      const light = 20+random()*4 - Math.max(0,outer-2.6)*2;
      c.fillStyle = 'hsl('+(211+random()*8)+' 26% '+light+'%)';
      c.fill();
      stroke('#0d1721b0', .011);
      ring(outer-.017, '#c7d9e036', .009, a, b);
      if(blocks>1) {
        line('#91a9b544',.011,polar(inner+.008,a+.004),polar(outer-.016,a+.004));
        if(random()<.64) {
          let x = outer, y = a+random()*step;
          const crack = [];
          for(let j=0;j<7;j++) {
            crack.push(polar(x,y));
            x -= random()*.068;
            y += (random()-.62)*.13/x;
          }
          line('#0c151d90',.007,...crack);
        }
      }
    }
    inner=outer;
  }
  const metal = '#af8653', bevel = '#ecd095', dark = '#171a1d';
  // A small, worn compass under the action, and a broader, brighter scale at the rim.
  // Lower the compass inlay by about a quarter under battle lighting.
  // Keep the underlying stone, outer dial and candle reflections intact.
  const engraving = battle ? '#77572d' : metal;
  c.globalAlpha = .53;
  for (const r of [.31,.84,.898,1.01,1.04,2.34,2.38,3.23,3.27,3.91]) ring(r, engraving,.011);
  for (let i=0;i<16;i++) {
    const length = i%4===0 ? 2.22 : i%2===0 ? 1.49 : .82;
    c.beginPath();
    c.moveTo(.19,-.124);
    c.lineTo(length,0);
    c.lineTo(.39,0);
    c.fillStyle = battle ? '#79653f' : '#b7a37a';
    c.fill();
    line(engraving,.012,[.19,-.124],[length,0],[.19,.124]);
    c.rotate(TAU/16);
  }
  for(let i=0;i<8;i++) {
    c.rotate(TAU/8);
    c.save();
    c.translate(2.28, 0);
    ring(.97,engraving,.008, -2.46, 2.46);
    c.restore();
    plate(3.25,4,.11,.044,battle ? '#a68755' : bevel);
    plate(3.25,4,.06,.02,dark);
  }
  c.globalAlpha=1;
  for (const [r,w] of [[3.94,.018],[4.02,.025],[4.105,.018],[4.68,.012],[4.755,.044],[4.845,.018],[5.14,.018],[5.23,.041],[5.29,.018]]) {
    ring(r,dark,w+.034);
    ring(r,metal,w);
    ring(r+.008,bevel,.007);
  }
  for(let i=0;i<192;i++) {
    const l = i%8===0?.113:i%2===0?.068:.035;
    line(i%8===0?bevel:metal,.012,[4.675-l,0],[4.675,0]);
    line(metal,.009,[4.03,0],[4.095,0]);
    c.rotate(TAU/192);
  }
  for(let i=0;i<48;i++) {
    const major = i%6===0;
    const top = major?4.88:4.5;
    line(dark,.051,[3.99,-.026],[4.24,-.095],[top,0],[4.24,.095],[3.99,.026]);
    line(major?bevel:metal,.018,[3.99,-.026],[4.24,-.095],[top,0],[4.24,.095],[3.99,.026]);
    plate(4.24,4,major?.12:.07,major?.062:.037,major?bevel:metal);
    plate(4.99,4,.11,.18,dark);
    plate(4.99,4,.081,.14,metal);
    plate(4.99,4,.043,.098,dark);
    c.rotate(TAU/48);
  }
  c.save();
  c.globalCompositeOperation='overlay';
  c.globalAlpha=.6;
  c.drawImage(cloud,-5.4,-5.4,10.8,10.8);
  for(const w of [2.8,1.35]) {
    c.rotate(.73);
    c.globalAlpha=.42;
    for(let x=-8;x<8;x+=w) for(let y=-8;y<8;y+=w) c.drawImage(cloud,x,y,w,w);
  }
  c.restore();
  // Weather the gold as well as the paving.
  for(let i=0;i<6400;i++) {
    const x=random()*11-5.5,y=random()*11-5.5;
    line(random()>.78?'#eff0e239':'#090f1b57',.003+random()*.01,[x,y],[x+random()*.065,y+random()*.036]);
  }
  glow(c,-1.6,-3.25,4.4,'#9cbde63f',.44);
  for(let i=0;i<lamps;i++) {
    c.rotate(TAU/lamps);
    glow(c,5.48,0,1.43,'#ff9c4d99',.64);
  }
  return c.canvas;
}

function skyline(random, cloud) {
  // The cylinder wraps at +Z. Keep both ends of the painted skyline continuous.
  const w=4096, h=640, y0=212, moonX=innerWidth<innerHeight?2148:2208, moonY=y0-29;
  const c=canvas(w,h);
  const g=c.createLinearGradient(0,0,0,h);
  [[0,'#050b18'],[.19,'#10253d'],[.34,'#436381'],[.5,'#263a4e'],[1,'#080f1c']]
    .forEach(([p,v])=>g.addColorStop(p,v));
  c.fillStyle=g;
  c.fillRect(0,0,w,h);
  glow(c,moonX,moonY,236,'#b5d6ff7b',.65);
  for(let i=0;i<1750;i++){
    const x=w*random(),y=random()*y0;
    const r=random()**4*1.5+.32;
    c.fillStyle=i%4?'#e4edffbf':'#f8c495';
    c.fillRect(x,y,r,r);
    if(r>1.67) glow(c,x,y,6,'#d9edf990');
  }
  glow(c,moonX,moonY,88,'#ffecaadb',.62);
  c.fillStyle='#fff1c9';
  c.beginPath();
  c.arc(moonX,moonY,25.5,0,TAU);
  c.fill();
  c.save();
  c.clip();
  c.globalAlpha=.25;
  c.drawImage(cloud,moonX-44,moonY-42,92,90);
  c.restore();
  c.save();
  c.globalCompositeOperation='overlay';
  for(let i=-1;i<4;i++) {
    c.save();
    c.translate(i*1024+453,0);
    if(i%2) { c.translate(1024,0); c.scale(-1,1); }
    c.globalAlpha=.91;
    c.drawImage(cloud,0,0,1024,252);
    c.globalAlpha=.57;
    c.drawImage(cloud,0,125,1024,100);
    c.restore();
  }
  c.restore();
  // Distant snow lines, then the silhouettes of the drowned city.
  for(const [height,shade,lit] of [[-6,'#344d68','#67809a'],[17,'#233951','#49627a'],[38,'#1a2d43','#2f4760']]) {
    const peaks = [];
    for(let i=0;i<64;i++) peaks.push(random()*65-32);
    const get = k=>peaks[(k+64)%64];
    const profile = [];
    for(let x=0;x<w;x++) {
      const k=Math.floor(x/64), u=x/64-k;
      const fine = sin(TAU*x*69/w)*4 + cos(TAU*x*207/w)*3 + sin(TAU*x*439/w)*1.5;
      const pass = 25*Math.exp(-((x-moonX)**2)/3800);
      profile.push(y0+height+get(k)*(1-u)+get(k+1)*u+fine+pass+random()*2);
    }
    for(let x=0;x<w;x++) {
      const y = profile[x];
      c.fillStyle=shade;
      c.fillRect(x,y,1,h-y);
      if(profile[(x+w-4)%w] > y) {
        c.fillStyle=lit;
        c.fillRect(x,y,1,random()*9);
      }
    }
  }
  for(let i=0;i<440;i++) {
    const x=random()*w, ww=2+random()*11, y=y0+9+random()*33+12*sin(x*TAU*19/w);
    c.fillStyle='#14253b';
    c.fillRect(x,y,ww,190);
    c.fillRect(x-1,y+2,ww+2,1);
    c.fillRect(x+ww*.49,y-ww*2,.54,ww*2);
    c.beginPath();
    c.moveTo(x-1,y+1);
    c.lineTo(x+ww/2,y-ww*(random()*3.14+.33));
    c.lineTo(x+ww+1,y+1);
    c.fill();
    c.fillStyle='#d39a63';
    for(let j=0;j<4;j++) if(random()<.37) c.fillRect(x+ww*random(),y+j*5+4,1,2);
  }
  const haze=c.createLinearGradient(0,y0,0,h);
  for(const [k,tint] of [[0,'#62769500'],[.16,'#5366809f'],[.35,'#16283d'],[.67,'#0c192a'],[1,'#080f1c']])
    haze.addColorStop(k,tint);
  c.fillStyle=haze;
  c.fillRect(0,y0,w,h-y0);
  const upper=c.createLinearGradient(0,0,0,110);
  upper.addColorStop(0,'#080f1c');
  upper.addColorStop(.24,'#080f1c99');
  upper.addColorStop(1,'#080f1c00');
  c.fillStyle=upper;
  c.fillRect(0,0,w,110);
  return c.canvas;
}

// Batch the entire arcade, basalt plinth and lantern fittings into a single mesh.
function masonry(T, random) {
  const positions=[], colours=[], textureUV=[], lampAnchor=[], indices=[], lights=[];
  let anchor=[0,0];
  const palette=new Map();
  function quad(a,b,c,d,colour,scale=1){
    if(!palette.has(colour)) palette.set(colour,new T.Color(colour));
    const col=palette.get(colour), n=positions.length/3;
    for(const point of [a,b,c,d]) {
      positions.push(...point);
      lampAnchor.push(...anchor);
      textureUV.push(point[0]*.29+point[2]*.19,point[1]*.22+point[2]*.1);
      colours.push(col.r*scale,col.g*scale,col.b*scale);
    }
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function frame(angle,r) {
    const x=sin(angle), z=-cos(angle);
    return (u,y,v=0)=>[x*(r-v)-z*u,y,z*(r-v)+x*u];
  }
  function drum(f,y0,y1,b,t,sides,colour,dx=0,dz=0){
    for(let i=0;i<sides;i++){
      const a=TAU*(i-.5)/sides, b1=a+TAU/sides;
      const p=(ang,r,y)=>f(dx+sin(ang)*r,y,dz+cos(ang)*r);
      const l=p(a,t,y1),r=p(b1,t,y1);
      const shading=(.71+.25*cos(a+1.08))*(.9+random()*.16);
      quad(p(a,b,y0),p(b1,b,y0),r,l,colour,shading);
      if(t>0) quad(l,r,f(dx,y1,dz),f(dx,y1,dz),colour,1.22);
    }
  }
  const stone=0x253649, edge=0x405367, recess=0x122034, gilt=0x967046;
  const origin=frame(0,0);
  drum(origin,-2,-.38,4.6,5.18,96,recess);
  drum(origin,-.39,-.33,5.26,5.26,96,gilt);
  drum(origin,-.33,-.06,5.22,5.34,96,stone);
  drum(origin,-.065,-.009,5.34,5.31,96,gilt);
  for(let i=0;i<lamps;i++) {
    const f=frame(TAU*i/lamps,5.24);
    drum(f,-1.32,-.3,.06,.345,8,stone);
    drum(f,-.3,.01,.368,.3,8,recess);
    anchor=[sin(TAU*i/lamps),-cos(TAU*i/lamps)];
    drum(f,.01,.062,.29,.29,8,gilt);
    drum(f,.062,.32,.25,.164,8,stone);
    drum(f,.083,.115,.256,.25,8,recess);
    drum(f,.275,.31,.202,.202,8,edge);
    drum(f,.146,.243,.186,.223,8,recess);
    drum(f,.32,.361,.176,.176,8,gilt);
    drum(f,.361,.54,.136,.29,10,0x6d4330);
    drum(f,.422,.451,.225,.228,10,0xaa6e36);
    drum(f,.491,.519,.277,.284,10,0x242431);
    drum(f,.54,.575,.286,.285,10,0xe19042);
    drum(f,.575,.587,.213,.213,10,0xffcc75);
    for(let j=0;j<5;j++) {
      const a=j*TAU/5;
      drum(f,.45,.81,.052,.001,4,gilt,.254*sin(a),.254*cos(a));
    }
    lights.push([...f(0,.77),1.78]);
    anchor=[0,0];
  }
  // Twin orders of pointed arches beyond the floor. Leave an opening to the moon.
  const count=20, step=TAU/count, dist=14.8, reach=dist*sin(step/2);
  function arch(f,x,y,w,depth,off,colour) {
    for(const sign of [-1,1]) {
      const p=(i,k,v)=>f(x+sign*(2*w+k)*(cos(i*Math.PI/48)-.5),y+(2*w+k)*sin(i*Math.PI/48),off+v);
      for(let i=0;i<16;i++) {
        const lit=.64+random()*.32;
        quad(p(i,0,0),p(i+1,0,0),p(i+1,depth,0),p(i,depth,0),colour,lit);
        quad(p(i,0,0),p(i,0,-depth*1.6),p(i+1,0,-depth*1.6),p(i+1,0,0),recess);
      }
    }
  }
  for(let i=0;i<count;i++) {
    if(i===0||i===count-1) continue;
    const a=(i+.5)*step;
    const f=frame(a,dist);
    const broken=i===1 || i===count-2 || i%6===0;
    const y=broken?1.52+random():4+random()*.47;
    drum(f,-7,y,.61,.51,8,recess);
    drum(f,-6,y,.41,.34,8,stone,0,.42);
    for(const dx of [-.37,.37]) {
      drum(f,-6,y-.19,.154,.122,7,edge,dx,.48);
      drum(f,y-.21,y+.46,.161,.005,7,stone,dx,.48);
    }
    for (const h of [-.96,-.71,y-.3,y-.14]) drum(f,h,h+.092,.844,.845,8,edge);
    drum(f,y-.05,y+.34,.6,.4,8,stone);
    drum(f,y+.34,y+(broken?1.5:2.65),.4,.002,8,recess);
    drum(f,-1.85,-1.29,.04,.31,8,stone,0,1.07);
    drum(f,-1.34,-1.22,.31,.31,8,gilt,0,1.07);
    lights.push([...f(0,-1.01,1.07),2.11]);
    if(i===count-2) continue;
    const bay=frame(a+step/2,dist*cos(step/2));
    arch(bay,0,-.91,reach-.53,.483,0,stone);
    arch(bay,0,-.91,reach-.63,.12,.17,edge);
    const centre=-.91+(reach-.63)*Math.sqrt(3);
    drum(bay,centre-.48,centre+.41,.016,.137,5,stone,0,.105);
    drum(bay,centre-.11,centre+.07,.138,.175,5,edge,0,.118);
    drum(bay,centre+.41,centre+1.57,.163,0,5,recess,0,.105);
    if(i%4===2) {
      drum(bay,-7,-1.27,.135,.107,6,stone);
      for(const side of [-1,1]) arch(bay,side*(reach-.63)*.5,-1.27,(reach-.63)*.5,.13,0,stone);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(textureUV,2));
  geo.setAttribute('lamp',new T.Float32BufferAttribute(lampAnchor,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geo.setIndex(indices);
  return {geo,lights};
}

// At long focal distances on portrait screens the camera can sit outside
// the colonnade. Cut away the near wall and lower the near fires together.
const clearance=`
  float cutaway(vec2 facing) {
    float d=max(length(cameraPosition.xz),.001);
    return smoothstep(.37,.78,dot(facing,cameraPosition.xz/d))*
      (1.-smoothstep(.28,.43,cameraPosition.y/d));
  }
`;

function stonework(T,stone){
  return new T.ShaderMaterial({
    side:T.DoubleSide,toneMapped:false,vertexColors:true,
    uniforms:{stone:{value:stone}},
    vertexShader:`
      attribute vec2 lamp;
      varying vec2 texCoord;
      varying vec3 tint;
      ${clearance}
      void main(){
        vec3 p=position;
        float cover=cutaway(lamp);
        p.xz=mix(p.xz,lamp*5.24,cover);
        p.y=mix(p.y,.01,cover);
        if(length(p.xz)>10.) {
          float across=dot(p.xz,cameraPosition.xz)/max(.001,length(cameraPosition.xz));
          p.y-=16.*smoothstep(5.,11.,across);
        }
        texCoord=uv; tint=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D stone;
      varying vec2 texCoord;
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(texture2D(stone,texCoord).rgb*tint,1.);
        #include <colorspace_fragment>
      }`
  });
}

// One billboard batch. Expanding in view space gives every fire a constant
// physical scale and keeps the haze at the same depth as its brazier.
function torches(T,lights,time) {
  const geometry=new T.BufferGeometry(), pos=[], uv=[], param=[], index=[];
  lights.forEach(([x,y,z,w],i)=>{
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      pos.push(x,y,z);
      uv.push(a,b);
      param.push(w,i*7.37);
    }
    const j=i*4;
    index.push(j,j+1,j+2,j,j+2,j+3);
  });
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('fire',new T.Float32BufferAttribute(param,2));
  geometry.setIndex(index);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{time},vertexShader:`
      ${clearance}
      attribute vec2 fire;
      varying vec2 point;
      varying float phase;
      void main() {
        point=uv; phase=fire.y;
        float cover=length(position.xz)>10.?smoothstep(5.,11.,dot(position.xz,cameraPosition.xz)/max(.001,length(cameraPosition.xz))):cutaway(normalize(position.xz));
        vec3 centre=position;
        centre.y-=cover*(length(position.xz)>10.?16.:.76);
        vec4 p=modelViewMatrix*vec4(centre,1.);
        p.xy+=uv*fire.x*.5*(1.-cover);
        gl_Position=projectionMatrix*p;
      }`,fragmentShader:`
      varying vec2 point;
      varying float phase;
      uniform float time;
      void main() {
        vec2 p=point;
        float t=phase+time*8.;
        float strength=.87+.085*sin(t)+.045*cos(t*3.7);
        float x=p.x+(.14+p.y)*(.103*sin(t+p.y*7.)+.063*sin(1.34*t-p.y*14.));
        float y=p.y/strength;
        float flame=max(0.,1.-length(vec2(x*(7.5+8.*y),y*3.35)));
        float inner=max(0.,1.-length(vec2(x*13.,(y+.105)*5.)));
        float haze=pow(max(0.,1.-length(p)),4.)*strength;
        vec3 colour=vec3(1.,.38,.075)*flame*2.+vec3(1.,.84,.53)*inner+vec3(.96,.36,.07)*haze*.72;
        gl_FragColor=vec4(colour,1.);
      }`
  });
  return new T.Mesh(geometry,material);
}

export function createCourt(THREE,scene,scale=1,battle=false) {
  const T=THREE;
  let seed=13259;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const cloud=noiseMap(random);
  const group=new T.Group(), prev=scene.background;
  group.scale.setScalar(scale);
  scene.background=new T.Color(0x080f1c);
  scene.add(group);
  function make(geometry,options) {
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({toneMapped:false,fog:false,...options}));
    group.add(mesh);
    return mesh;
  }
  function tex(surface){
    const t=new T.CanvasTexture(surface);
    t.colorSpace=T.SRGBColorSpace;
    return t;
  }
  const map=tex(stoneDisk(random,cloud, Math.min(innerWidth,innerHeight)<600?1024:2048,battle));
  map.anisotropy=4;
  const floor=make(new T.CircleGeometry(radius,128),{map});
  floor.rotation.x=-Math.PI/2;
  const sky=make(new T.CylinderGeometry(39,39,38.3,116,1,true),{
    map:tex(skyline(random,cloud)),side:T.BackSide
  });
  sky.position.y=-6.46;
  const {geo,lights}=masonry(T,random);
  const stone=new T.CanvasTexture(cloud);
  stone.wrapS=stone.wrapT=T.MirroredRepeatWrapping;
  group.add(new T.Mesh(geo,stonework(T,stone)));

  // A slow bank of mist softens the far ends of the piers. Near silhouettes
  // and the fighting surface always stay clear, even in overhead view.
  const layer=canvas(512,256);
  layer.drawImage(cloud,0,0,512,256);
  layer.globalCompositeOperation='destination-in';
  const grad=layer.createLinearGradient(0,0,0,256);
  for(const [k,colour] of [[0,'#0000'],[.34,'#000e'],[1,'#0000']]) grad.addColorStop(k,colour);
  layer.fillStyle=grad;
  layer.fillRect(0,0,512,256);
  const mist=tex(layer.canvas);
  mist.wrapS=T.MirroredRepeatWrapping;
  mist.repeat.x=4;
  const veil=make(new T.CylinderGeometry(12,12,8,64,1,true),{
    map:mist,side:T.BackSide,color:0x91acdb,transparent:true,
    opacity:.49,depthWrite:false,blending:T.AdditiveBlending
  });
  veil.position.y=-4.33;
  const time={value:0};
  group.add(torches(T,lights,time));
  return {
    update(seconds){time.value=seconds; mist.offset.x=seconds*.004;},
    dispose(){
      scene.remove(group);
      scene.background=prev;
      stone.dispose();
      group.children.forEach(mesh=>{
        mesh.geometry.dispose();
        mesh.material.map?.dispose();
        mesh.material.dispose();
      });
    }
  };
}
