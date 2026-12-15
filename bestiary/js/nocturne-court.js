// Nocturne's astrolabe is let into the stone. Each line meets the same
// grout on both halves of the board, even while the player orbits it.
import * as T from 'three';
const TAU = 2*Math.PI;
const {sin,cos} = Math;

function dial(clock) {
  const plate = new T.PlaneGeometry(7,8.5).rotateX(-Math.PI/2);
  const engraving = new T.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{hour:clock},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float hour;
      const float PI=3.14159265;
      float aa;
      float rule(float d,float w) {
        return 1.-smoothstep(max(0.,w-aa*.52),w+aa*.52,abs(d));
      }
      // Rotate into a single bay of a repeating circular ornament.
      vec2 fold(float a,float r,float n) {
        float b=(fract(a*n/(2.*PI)+.5)-.5)*2.*PI/n;
        return vec2(cos(b),abs(sin(b)))*r;
      }
      float lozenge(vec2 v,vec2 size){
        return (dot(abs(v)/size,vec2(1.))-1.)*min(size.x,size.y);
      }
      void main() {
        aa=max(fwidth(p.x),fwidth(p.y));
        float r=length(p),a=atan(p.y,p.x+.00001);
        vec2 pos=abs(p);
        vec2 tile=abs(fract(vec2(p.x+.5,pos.y-.25))-.5);
        float edge=max(tile.x,tile.y);
        // A hairline polished bevel and a four-point stud in each corner.
        float seam=rule(edge-.473,.005)*.23;
        float stud=(1.-smoothstep(.023,.023+aa,dot(abs(tile-.449),vec2(1.))))*.5;
        float rim=0.;
        vec2 v=fold(a,r,8.), w=fold(a+PI/8.,r,8.), dial=fold(a,r,16.);
        // The wind rose has a long and a short set of chased, split rays.
        float longRay=lozenge(v-vec2(1.02,0.),vec2(.98,.165));
        float shortRay=lozenge(w-vec2(.8,0.),vec2(.69,.105));
        float ray=min(longRay,shortRay);
        float sun=rule(ray,.010)*.82+.12*(1.-smoothstep(-aa,aa,ray));
        sun+=.21*step(ray,0.)*step(0.,sin(16.*a));
        sun+=.55*rule(dial.y,.006)*step(ray,0.);
        sun*=smoothstep(.32,.5,r);
        float inside=rule(r-.374,.013)+.66*rule(r-.445,.006);
        inside+=rule(r-.27,.008)+.23*rule(r-.19,.06);
        inside+=rule(fold(a,r,32.).y,.006)*rule(r-.405,.026);
        // Fine overlapping arcs form a gothic rose window under the points.
        float petals=rule(length(w-vec2(.88,0.))-.59,.008);
        petals+=rule(length(v-vec2(.92,0.))-.81,.006);
        petals*=smoothstep(.49,.63,r)*smoothstep(.01,.065,ray);
        float ticks=rule(fold(a,r,96.).y,.009)*rule(r-1.86,.052);
        ticks+=rule(fold(a,r,24.).y,.014)*rule(r-1.86,.084);
        float rings=rule(r-1.762,.008)+rule(r-1.796,.007)+rule(r-1.94,.012)+rule(r-1.998,.005);
        float pearls=rule(length(dial-vec2(2.07,0.))-.049,.009);
        pearls+=.55*rule(length(fold(a+.098175,r,16.)-vec2(2.07,0.)),.023);
        // A pair of fine, interlaced circular bands.
        float knot=rule(abs(r-2.20)-.059*abs(cos(a*16.)),.009);
        float mark=.37*sun+.40*inside+.16*petals+.25*ticks+.31*rings+.38*pearls+.18*knot;
        mark+=.16*rule(r-2.30,.008);
        // Corner fans keep the outer fields dark behind the armies.
        vec2 corner=vec2(3.42,4.17)-pos;
        float cr=length(corner),ca=atan(corner.y,corner.x);
        vec2 fan=fold(ca-PI*.25,cr,20.);
        float cf=lozenge(fan-vec2(.38,0.),vec2(.34,.052));
        float corners=.4*rule(cf,.008)+.27*rule(cr-.77,.012)+.18*rule(cr-.83,.006);
        corners+=.29*rule(fold(ca,cr,52.).y,.009)*rule(cr-.912,.044);
        corners+=.29*rule(cr-.998,.006)+.12*rule(cr-1.075,.006);
        if(min(corner.x,corner.y)>0.) mark+=corners;
        rim+=.52*rule(min(corner.x,corner.y),.01);
        // The equator carries the central blue stone and a pair of wings.
        float river=1.-smoothstep(.223,.239,pos.y);
        vec2 filigree=vec2(mod(pos.x+.24,.48)-.24,pos.y);
        float braid=rule(lozenge(filigree,vec2(.24,.077)),.008);
        float bar=rule(pos.y-.157,.009)+.4*rule(pos.y-.187,.006);
        float fleck=rule(length(filigree),.021)+.25*rule(length(filigree)-.046,.008);
        float middle=(.42*braid+.57*bar+.62*fleck)*river*smoothstep(2.27,2.39,r);
        float steel=sin(p.x*36.+sin(p.y*34.)*3.)*.07+sin(p.x*9.+p.y*8.)*.14;
        float gleam=pow(max(0.,cos(a*2.-hour*.24)),18.);
        vec3 silver=vec3(.52,.69,.87);
        vec3 gold=vec3(.95,.62,.30);
        vec3 colour=mix(gold,silver,.28+.33*gleam+steel);
        colour*=.72+steel+.40*gleam;
        float alpha=mark+rim+middle+max(seam,stud);
        if (river>.01) {
          alpha=mark+middle+.12*river;
          colour=mix(vec3(.012,.034,.083),colour,smoothstep(.10,.26,alpha));
        } else if (edge>.493) discard;
        if (alpha<.006) discard;
        gl_FragColor=vec4(colour,clamp(alpha,0.,.85));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const floor = new T.Mesh(plate,engraving);
  floor.name='Nocturne · chased wind rose';
  floor.position.y=.043;
  floor.renderOrder=1;
  return floor;
}

// One batch per alloy, with a single vertex-colour batch for the flowers.
// Static fittings never rebuild their transforms in the animation loop.
export function nocturneCourt(lite,windows=[]) {
  const root = new T.Group();
  root.name='Nocturne · the court of the twin moons';
  const clock={value:0};
  root.add(dial(clock));
  let state=1442;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  const n=lite?6:10;
  const shapes={
    cube:new T.BoxGeometry(1,1,1),
    round:new T.CylinderGeometry(1,1,1,n*2),
    gem:new T.OctahedronGeometry(1),
    bead:new T.IcosahedronGeometry(1,0),
    ring:new T.TorusGeometry(1,.055,4,n*3).rotateX(Math.PI/2),
    meridian:new T.TorusGeometry(1,.016,5,lite?48:88),
    leaf:new T.OctahedronGeometry(1),
    spire:new T.CylinderGeometry(.03,1,1,n)
  };
  const metal=(color,emissive,metalness,roughness)=>new T.MeshStandardMaterial({color,emissive,metalness,roughness});
  const mat={
    gilt:metal(0xffd897,0x503116,.65,.29),
    argent:metal(0xc4d9fc,0x182741,.59,.29),
    enamel:metal(0x173066,0x030920,.42,.24),
    onyx:metal(0x17142a,0x030516,.29,.47),
    jewel:metal(0x419aff,0x1460e8,.42,.18),
    crystal:metal(0x98eeff,0x3093ed,.22,.18),
    garden:metal(0xffffff,0x050323,.09,.73)
  };
  const batches=new Map(),dummy=new T.Object3D();
  function put(shape,key,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0,colour) {
    const label=shape+'-'+key;
    let b=batches.get(label);
    if(!b)batches.set(label,b={shape,key,items:[]});
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d);dummy.updateMatrix();
    b.items.push([dummy.matrix.clone(),colour]);
  }
  const ring=(key,x,y,z,r,w=r)=>put('ring',key,x,y,z,r,w,r);
  const drum=(key,x,y,z,r,h)=>put('round',key,x,y,z,r,h,r);
  const block=(key,...args)=>put('cube',key,...args);
  // A star sapphire sits in the break between the opposing ranks.
  drum('onyx',0,.054,0,.213,.022);
  ring('gilt',0,.074,0,.194);
  ring('argent',0,.076,0,.156);
  put('gem','jewel',0,.077,0,.152,.078,.152,0,Math.PI/4);
  for(let i=0;i<8;i++) {
    const a=TAU*i/8;
    put('bead','gilt',.175*cos(a),.089,.175*sin(a),.017);
  }
  for(const s of [-1,1]) {
    for(const x of [3.54,3.79]) block('gilt',s*x,.076,0,.024,.023,8.62);
    for(let k=0;k<16;k++){
      const z=k*.52-3.9;
      for(const h of [-1,1]) {
        put('gem','argent',3.675*s,.069,z+.112*h,.043,.024,.146,0,.33*h);
        put('gem','gilt',3.675*s,.071,z+.112*h,.039,.021,.146,0,-.33*h);
      }
      put('gem',k%2?'jewel':'crystal',3.675*s,.09,z,.062,.044,.103);
    }
    for(const z of [-4.21,0,4.21]) {
      const x=s*3.69;
      drum('onyx',x,.066,z,.179,.063);
      ring('gilt',x,.103,z,.169);
      ring('argent',x,.11,z,.132);
      for(let k=0;k<8;k++){
        const a=k*TAU/8;
        put('gem','gilt',x+cos(a)*.14,.107,z+sin(a)*.14,.067,.033,.026,0,-a);
      }
      put('gem','crystal',x,.128,z,.118,.085,.12,0,Math.PI/4);
    }
  }
  for(const z of [-4.33,4.33]){
    block('gilt',0,.059,z,7.53,.023,.027);
    for(let i=-15;i<=15;i++){
      put('gem',i%2?'argent':'gilt',i*.225,.059,z,.11,.025,.046);
    }
  }

  // Armillary spheres share a single orbit mesh. Their axes are inclined
  // differently, like the ecliptic and the equator on a celestial globe.
  const orbits=[],glows=[],motes=[];
  const halo=(x,y,z,r,c,power,pulse=.1)=>glows.push([x,y,z,r,c,power,pulse]);
  const hoop=new T.TorusGeometry(1,.041,5,lite?32:56);
  const pearl=new T.SphereGeometry(.236,n*2,n*2);
  const moon=new T.MeshStandardMaterial({color:0xbeeaff,emissive:0x589bff,roughness:.22,metalness:.12});
  const stones=new T.IcosahedronGeometry(.048,0);
  for(const s of [-1,1]){
    const x=s*2.45,z=-5.3;
    for(const [r,y] of [[.823,.21],[.762,.235],[.394,.85]]){
      ring('gilt',x,y,z,r,.44);
    }
    for(let k=0;k<24;k++) {
      const a=k*TAU/24;
      put('gem',k%3?'argent':'crystal',x+cos(a)*.794,.247,z+sin(a)*.794,.062,.092,.055,0,-a);
      put('gem','gilt',x+cos(a)*.33,.842,z+sin(a)*.33,.096,.083,.054,0,-a);
    }
    const axis=new T.Group();
    axis.position.set(x,1.19,z+.24);root.add(axis);
    const globe=new T.Mesh(pearl,moon);
    globe.name='Nocturne · moon globe';
    axis.add(globe);
    halo(x,1.23,z+.24,.91,0x488fff,.69);
    for(let i=0;i<3;i++){
      const radius=.325+i*.104;
      const circle=new T.Mesh(hoop,i===1?mat.argent:mat.gilt);
      circle.name='Nocturne · armillary band';
      circle.scale.setScalar(radius);
      axis.add(circle);
      const star=new T.Mesh(stones,i===2?mat.crystal:mat.gilt);
      star.position.x=1;star.scale.setScalar(1/radius);circle.add(star);
      orbits.push({circle,side:s,band:i});
    }
    // Arcaded waterfall heads on the real outgoing channels.
    for(const zz of [-2.75,0,2.75]){
      const big=zz===0,xx=5.055*s;
      block('onyx',xx,.97,zz,.84,.102,.77);
      block('gilt',xx,1.026,zz,.91,.03,.79);
      block('enamel',xx,1.063,zz,.86,.05,.73);
      for(let k=0;k<2;k++) {
        const b=(k-.5)*.55;
        for(const ix of [-.33,.33]){
          const X=xx+ix;
          drum('gilt',X,1.11,zz+b,.095,.08);
          put('spire','argent',X,1.3,zz+b,.071,.39,.071);
          put('gem','gilt',X,1.504,zz+b,.043,.065,.043);
        }
        block('gilt',s*4.605,.9,zz+b,.035,.245,.038);
      }
      drum('onyx',xx,1.118,zz,.327,.085);
      ring('gilt',xx,1.154,zz,.307);
      const ht=big?.55:.31;
      for(let i=0;i<10;i++){
        const a=i*TAU/10;
        put('gem',i%2?'gilt':'argent',xx+.222*cos(a),1.27,zz+.222*sin(a),.103,.204,.069,.23*sin(a),-a,-.23*cos(a));
      }
      put('gem','jewel',xx,1.23+.30*ht,zz,.233,ht,.234,0,.28);
      put('gem','crystal',xx,1.29+.35*ht,zz,.181,ht,.183,0,1.);
      halo(xx,1.36+.58*ht,zz,.65,0x357dff,.54);
      halo(s*4.21,.014,zz,.625,0x47cfff,.41);
      halo(s*4.58,.88,zz,.41,0x3cc0ff,.48);
      for(let k=0;k<(lite?8:22);k++)motes.push([4.19*s,.014,zz,1]);
    }
    // Faceted rims and scalloped feet rather than bare cups of fire.
    for(const [x,z,y] of [[4.65*s,-3.65,.85],[4.65*s,3.65,.85],[3*s,-6.2,1.9]]) {
      for(const [r,h] of [[.312,0],[.274,-.14],[.236,-.235]])ring('gilt',x,y+h,z,r);
      for(let i=0;i<12;i++){
        const a=i*TAU/12;
        put('gem',i%2?'argent':'gilt',x+.292*cos(a),y+.02,z+.292*sin(a),.06,.117,.049,0,-a);
      }
      halo(x,y+.2,z,.99,0xff872d,.61,.28);
      halo(x,y+.19,z,.45,0xffc15a,.66,.19);
      for(let k=0;k<(lite?4:13);k++)motes.push([x,y+.09,z,2]);
    }
    for(let k=0;k<(lite?19:42);k++)motes.push([s*(3.8+rand()*1.9),rand()*.9,rand()*9-4.6,0]);
  }

  // A procession of pendant racemes. Leaves, buds and petals are separate
  // facets, clustered round bending stems rather than a flat hedge texture.
  const petal=[0x7365d5,0x9383ff,0x795ac1,0xc19bfa,0xe1cafc,0x987ee3];
  const greens=[0x183c4a,0x2d536c,0x315f61,0x182e4a,0x1f3943,0x395264];
  function bloom(x,y,z,tall) {
    const nodes=lite?4:6,lean=rand()*.17-.085,phase=rand()*TAU;
    for(let i=0;i<nodes;i++){
      const f=i/nodes,a=phase+2.4*i,d=.068*(1-.69*f);
      const u=x+cos(a)*d+f*lean,v=y-f*tall,w=z+sin(a)*d;
      put('leaf','garden',u,v,w,d*1.16,d*1.77,d*.96,.43,a,.35,petal[Math.floor(rand()*petal.length)]);
    }
  }
  function cascade(x,y,z,r) {
    for(let j=0;j<(lite?13:27);j++){
      const a=rand()*TAU,b=r*(.3+.7*rand());
      const u=x+b*cos(a),w=z+.83*b*sin(a),v=y+.05+rand()*.18;
      put('leaf','garden',u,v,w,.073,.069,.18,.15+rand()*.59,1.57-a,.68,
        greens[Math.floor(rand()*greens.length)]);
      if(j%2===0)bloom(u,v+.027,w,.28+.42*rand());
    }
  }
  for(const s of [-1,1]){
    for(const z of [-4.25,-1.49,1.36,4.26]) {
      const x=s*5.09;
      drum('onyx',x,.24,z,.38,.38);
      ring('gilt',x,.44,z,.387);
      cascade(x,.54,z,.39);
      cascade(x+s*.51,.50,z-.04,.45);
    }
    for(const z of [-2.75,0,2.75]) {
      cascade(s*5.54,1.19,z,.33);
      for(const q of [-1,1])cascade(s*5.18,.93,z+q*.457,.23);
    }
    for(const z of [-4.35,-1.15,2.3]) {
      const x=6.14*s,h=z>1?1.78:z< -2?3.25:2.8;
      ring('gilt',x,h,z,.323);
      cascade(x,h+.14,z,.47);
      cascade(x-.21*s,h-.22,z,.35);
    }
    // Follow the stone risers with fine inlaid treads.
    for(let j=0;j<7;j++){
      const y=-.015+j*.1,z=-4.535-j*.34;
      block('gilt',.725*s,y,z,.029,.024,.313);
      for(let i=0;i<4;i++) put('gem','gilt',(.085+i*.174)*s,y+.012,z,.082,.012,.046);
      if(j%2===0 && j<6){
        drum('enamel',1.264*s,y+.064,z,.128,.131);
        ring('gilt',1.264*s,y+.129,z,.119);
        put('gem','crystal',1.264*s,y+.192,z,.082,.146,.082);
        halo(1.264*s,y+.214,z,.29,0x538aff,.63);
      }
    }
  }
  // The far arch frames an eclipse. The meridian and hour studs are
  // separate meshes in front of the moving sky.
  const gateY=2.82;
  for(const [r,key,thickness] of [[1.78,'argent',.022],[1.7,'gilt',.043],[1.53,'gilt',.014],[1.05,'argent',.018]]){
    put('meridian',key,0,gateY,-7.528,r,r,thickness/.016);
  }
  for(let i=0;i<72;i++) {
    const a=i*TAU/72,r=1.615;
    put('gem',i%6?'gilt':'crystal',cos(a)*r,gateY+sin(a)*r,-7.44,i%6?.04:.116,i%6?.015:.052,.045,0,0,a);
    if(i%6===0)put('gem','gilt',cos(a)*1.29,gateY+sin(a)*1.29,-7.49,.19,.034,.032,0,0,a);
  }
  for(const s of [-1,1]){
    // Additional landing and a pair of sconces cast light onto the threshold.
    block('onyx',s*.74,.746,-7.13,1.48,.032,1.57);
    for(let i=0;i<4;i++)block('gilt',s*(.73+i*.11),.766,-7.13,.027,.012,1.57);
    for(let i=0;i<11;i++)put('gem','gilt',s*.27,.77,-6.42-.14*i,.297,.016,.064,0,s*.26);
    for(const z of [-6.66,-7.64]) {
      drum('onyx',s*1.69,.91,z,.194,.37);
      ring('gilt',s*1.69,1.082,z,.20);
      put('gem','crystal',s*1.69,1.23,z,.142,.27,.142);
      halo(s*1.69,1.27,z,.74,0x49b6ff,.67);
    }
    for(let k=0;k<3;k++)cascade(s*(3.67+.42*k),3.55,-7.21,.34);
    for(let k=0;k<3;k++)cascade(s*(2.55+k*.61),.76,-6.52,.39);
    for(let k=0;k<8;k++) {
      const a=.28+k*.138;
      const x=s*2.37*cos(a),y=3.42+1.98*sin(a);
      put('bead','crystal',x,y,-6.95,.046);
      if(k%2===0)halo(x,y,-6.91,.22,0x87aaff,.49);
    }
    for(let k=0;k<18;k++)motes.push([rand()*1.85*s,.89+rand()*2.67,-7.22,0]);
  }
  halo(0,gateY,-7.25,2.7,0x4979ff,.25);
  halo(0,5.20,-6.85,.77,0x9157ff,.46);
  root.add(eclipse(clock));
  // Use the actual recesses from the ridge's terrain-dependent architecture.
  for(const [x,y,z,width,height] of windows){
    block('gilt',x,y,z,width*.72,height*.86,.021);
    halo(x,y,z+.06,height*.92+.17,0xffb574,.7,.04);
  }
  // The near lip is low enough to leave even the back rank selectable.
  // Lily leaves cup the light on the dark water below the stairs.
  root.add(mere(clock));
  block('onyx',0,-1.20,8.20,9.68,1.90,5.52);
  root.add(overflow(clock));
  for(let k=-3;k<=3;k++)halo(k*.22,-1.34,11.87,.48,0x9bf3ff,.53);
  for(let i=-18;i<=18;i++){
    if(Math.abs(i)<4)continue;
    put('gem',i%3?'argent':'jewel',i*.247,-.085,10.807,.111,.028,.048);
  }
  for(const s of [-1,1]) {
    block('enamel',s*2.82,-.183,10.81,4.03,.175,.23);
    block('gilt',s*2.82,-.094,10.73,4.03,.022,.025);
    block('argent',s*2.82,-.099,10.89,4.03,.025,.041);
    block('enamel',s*2.82,-.77,10.98,4.03,.13,.16);
    block('gilt',s*2.82,-.73,11.068,4.03,.025,.026);
    for(let k=0;k<5;k++){
      const x=s*(.89+k*.94);
      block('enamel',x,-.94,11.025,.26,1.6,.28);
      block('gilt',x,-.48,11.03,.32,.063,.32);
      put('gem','jewel',x,-.8,11.183,.13,.22,.12);
      halo(x,-.8,11.28,.65,0x459aff,.49);
    }
    block('enamel',s*4.706,-.18,8.165,.25,.17,5.30);
    block('gilt',s*4.60,-.094,8.165,.025,.02,5.30);
    for(let i=0;i<4;i++){
      const x=s*4.7,z=5.65+i*1.71;
      block('onyx',x,-.11,z,.36,.38,.36);
      block('gilt',x,.089,z,.34,.025,.34);
      put('gem','jewel',x,.24,z,.124,.207,.124);
      halo(x,.26,z,.67,0x509bff,.64);
    }
    for(let k=0;k<8;k++)cascade(s*(1.19+.47*k),-.13,10.98,.27);
    for(const z of [4.69,4.99,5.31]) {
      const y=-.093-(z-4.69)*.31;
      block('enamel',s*1.87,y,z,3.74,.031,.274);
      block('gilt',s*1.87,y+.015,z+.118,3.74,.018,.021);
      for(let i=0;i<10;i++)put('gem','argent',s*(.19+i*.37),y+.024,z,.176,.022,.061);
    }
    for(const x of [.83,2.93]){
      block('onyx',s*x,-.24,5.65,.44,.52,.41);
      block('gilt',s*x,.022,5.65,.45,.038,.42);
      drum('enamel',s*x,.104,5.65,.155,.175);
      ring('gilt',s*x,.198,5.65,.151);
      put('gem','crystal',s*x,.28,5.65,.136,.194,.136);
      halo(s*x,.32,5.65,.78,0x658eff,.59);
    }
    for(let k=0;k<5;k++)cascade(s*(1.38+.29*k),-.03,5.62,.24);
    for(let i=0;i<(lite?13:25);i++) {
      const z=6.12+rand()*3.4, x=s*(1.02+rand()*2.84),r=.098+rand()*.148;
      put('leaf','garden',x,-.201+rand()*.02,z,r,.028,r*.83,.02,rand()*6,0,0x215467);
      if(i%3)continue;
      for(let j=0;j<9;j++){
        const a=j*TAU/9;
        put('leaf','garden',x+cos(a)*.082,-.132,z+sin(a)*.082,.113,.054,.048,0,-a,.44,
          j%2?0xbc9dff:0x9173c9);
      }
      put('bead','gilt',x,-.09,z,.065);
      halo(x,-.06,z,.39,0xff9e61,.62);
    }
  }
  // Illumination follows the paths along both banks. Use the same leaf
  // batch for the cypress sprays, the irises and the garden in the pool.
  for(const s of [-1,1]){
    for(const [i,z] of [-5.3,-2.2,1.1,4].entries()){
      const x=s*(6.7+.4*(i%2));
      const shoots=lite?22:56;
      for(let j=0;j<shoots;j++){
        const f=j/shoots,a=j*2.4+.5*rand(),r=(.13+.22*rand())*(1-.78*f);
        put('leaf','garden',x+r*cos(a),.57+2.07*f,z+r*sin(a),
          .23*(1-.63*f),.29+rand()*.23,.16*(1-.47*f),.08,-a,-.31,
          greens[Math.floor(rand()*greens.length)]);
      }
      const xx=x-s*.48;
      drum('onyx',xx,.23,z,.104,.57);
      ring('gilt',xx,.48,z,.13);
      put('gem','gilt',xx,.73,z,.155,.112,.155);
      put('gem','gilt',xx,.88,z,.033,.086,.033);
      halo(xx,.59,z,.91,0xffaa57,.66,.09);
      halo(xx,.59,z,.28,0xffebad,.95,.14);
      for(let k=0;k<(lite?11:25);k++){
        const a=k*2.4,r=.18+.58*rand(),u=x+r*cos(a),v=z+1.32*r*sin(a);
        const h=.12+.29*rand();
        put('leaf','garden',u,.02,v,.27,h,.26,.19,a,.54,
          greens[Math.floor(rand()*greens.length)]);
        if(k%4===0)bloom(u,h+.13,v,.19);
      }
      for(let k=0;k<(lite?3:8);k++)motes.push([x+rand()-.5,rand()*.78,z+rand()-.5,0]);
    }
  }
  // An upper key catches the gate relief without affecting the playing
  // surface. The cyan spill on the lower steps comes from the same portal.
  if(!lite){
    const archLight=new T.PointLight(0x84afff,22,7.5,2);
    archLight.position.set(0,4.3,-4.9);
    root.add(archLight);
  }
  for(const [label,{shape,key,items}] of batches){
    const mesh=new T.InstancedMesh(shapes[shape],mat[key],items.length);
    mesh.name='Nocturne · '+label;
    for(let i=0;i<items.length;i++){
      const [matrix,colour]=items[i];
      mesh.setMatrixAt(i,matrix);
      if(colour!=null)mesh.setColorAt(i,new T.Color(colour));
    }
    mesh.computeBoundingSphere();root.add(mesh);
  }
  root.add(lightVeils(glows,clock),sparks(motes,clock,rand));
  const key=new T.DirectionalLight(0xffeed8,1.14);
  key.position.set(3.3,7.4,3.5);root.add(key);
  const back=new T.DirectionalLight(0x8886ff,.66);
  back.position.set(-6.1,3.1,-6);root.add(back);
  function tick(t) {
    clock.value=t;
    for(const {circle,side,band} of orbits){
      circle.rotation.set(.55+band*.68,.41*side+t*.22*side*(band===1?-1:1),t*(.19+.05*band)+band*.67);
    }
    moon.emissiveIntensity=1.12+.17*sin(t*1.42);
  }
  tick(0);
  return {root,tick};
}

// Local light scatter in view-facing quads. Depth testing keeps the glow
// behind passing creatures. No fullscreen blur or additional render target.
function lightVeils(lights,clock) {
  const g=new T.PlaneGeometry(2,2);
  const m=new T.ShaderMaterial({
    uniforms:{hour:clock},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float hour;
      varying vec2 spot;
      varying vec3 tint;
      void main() {
        spot=position.xy;
        vec4 v=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        float pulse=instanceMatrix[2].z;
        float n=hour*(pulse>.14?8.:1.55)+v.x+v.z;
        tint=instanceColor*instanceMatrix[1].y*(1.+pulse*sin(n)*cos(n*.61));
        v.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec2 spot;
      varying vec3 tint;
      void main(){
        float d=dot(spot,spot);
        float glow=(exp(-d*6.5)*.46+exp(-d*32.)*.53)*(1.-smoothstep(.55,1.,d));
        gl_FragColor=vec4(tint,glow);
      }`
  });
  const halo=new T.InstancedMesh(g,m,lights.length);
  halo.name='Nocturne · fire and moon halos';
  halo.renderOrder=7;halo.frustumCulled=false;
  lights.forEach(([x,y,z,r,colour,power,pulse],i)=>{
    halo.setMatrixAt(i,new T.Matrix4().makeScale(r,power,pulse).setPosition(x,y,z));
    halo.setColorAt(i,new T.Color(colour));
  });
  return halo;
}
function sparks(motes,clock,rand) {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(motes.flatMap(([x,y,z])=>[x,y,z]),3));
  g.setAttribute('seed',new T.Float32BufferAttribute(motes.flatMap(m=>[rand(),rand(),rand(),m[3]]),4));
  const m=new T.ShaderMaterial({
    uniforms:{hour:clock},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float hour;
      attribute vec4 seed;
      varying vec3 tint;
      varying float opacity;
      void main(){
        vec3 p=position;
        bool spray=seed.w==1.;
        bool fire=seed.w==2.;
        float rate=spray?1.64:(fire?.46:.13);
        float t=fract(seed.x+hour*rate*(.74+.56*seed.z));
        float h=6.2831853*seed.y;
        vec3 dir=vec3(cos(h),0.,sin(h));
        if(spray){
          p+=dir*(.07+t*.31);
          p.y+=4.*t*(1.-t)*(.06+.18*seed.z);
        }else{
          p+=dir*(.10+t*.16);
          p.x+=.058*sin(h+hour*1.7+t*3.);
          p.y+=t*(.46+.74*seed.z);
        }
        tint=fire?vec3(1.,.44,.085):(spray?vec3(.34,.77,1.):vec3(.64,.53,1.));
        opacity=sin(t*3.14159)*(.7+.3*cos(h+hour*3.));
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((spray?31.:53.)*(.62+.69*seed.z)/(-v.z),1.,9.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float opacity;
      void main(){
        vec2 d=2.*gl_PointCoord-1.;
        gl_FragColor=vec4(tint,opacity*exp(-3.2*dot(d,d)));
      }`
  });
  const cloud=new T.Points(g,m);
  cloud.name='Nocturne · spray, embers and pollen';
  cloud.renderOrder=8;cloud.frustumCulled=false;
  return cloud;
}

// The same stellar field supplies the arch and its broken reflection.
// Noise is analytic so the scene is independent of texture downloads.
const stars=`
  uniform float hour;
  varying vec2 v;
  float hash2(vec2 p) {
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float dust(vec2 p) {
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),
               mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.)),f.x),f.y);
  }
  float mist(vec2 p) {
    mat2 turn=mat2(1.66,1.27,-1.27,1.66);
    return .53*dust(p)+.27*dust(turn*p)+.14*dust(turn*turn*p)+.06*dust(8.*p);
  }
  vec3 sky(vec2 p) {
    float r=length(p),a=atan(p.y,p.x+.0001);
    float t=hour*.066;
    vec2 ray=vec2(cos(a),sin(a));
    float f=mist(p*2.6+vec2(-t,.2*t)+ray*.6);
    float n=mist(p*4.+f*1.25+vec2(0.,t));
    float plasma=mist(ray*7.+p*2.-t);
    float d=abs(r-.61);
    vec3 base=vec3(.007,.01,.048);
    vec3 gas=mix(vec3(.19,.035,.62),vec3(.032,.40,.94),n);
    float fog=pow(clamp(f*n*2.42,0.,1.),2.);
    vec3 col=base+gas*fog*mix(.59,1.4,plasma);
    vec2 cell=p*14.,id=floor(cell);
    float flash=hash2(id+7.);
    vec2 star=fract(cell)-vec2(hash2(id),hash2(-id));
    col+=vec3(.81,.95,1.)*exp(-dot(star,star)*97.)*pow(flash,5.)*(1.+.57*sin(hour+id.x));
    col+=gas*pow(plasma,1.6)*3.2*exp(-d*3.5);
    float flare=max(.0,cos(a-.68));
    col+=vec3(.12,.63,1.)*exp(-d*18.)*(.54+plasma*1.28);
    col+=vec3(1.8,1.42,1.)*exp(-d*88.)*(.32+flare);
    col+=vec3(1.2,1.,.62)*pow(flare,41.)*exp(-d*7.);
    return mix(base*.54,col,smoothstep(.573,.612,r));
  }
`;
function skyPanel(name,clock,w,h,body,rows=1) {
  const m=new T.ShaderMaterial({uniforms:{hour:clock},side:T.DoubleSide,
    vertexShader:`varying vec2 v;
      void main(){v=(uv-vec2(.5))*vec2(${w.toFixed(4)},${h.toFixed(4)});gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:stars+`
      void main(){ `+body+`
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const object=new T.Mesh(new T.PlaneGeometry(w,h,1,rows),m);
  object.name=name;return object;
}
function eclipse(clock) {
  const gate=skyPanel('Nocturne · eclipse',clock,4.34,4.51,`
    vec2 uv=vec2(v.x,v.y+.165);
    if(length(vec2(v.x/2.129,max(0.,uv.y-.57)/1.73))>1.)discard;
    vec3 col=sky(uv);
    col+=vec3(.04,.18,.63)*smoothstep(1.9,2.21,abs(uv.x));`);
  gate.position.set(0,2.985,-7.66);
  return gate;
}
function mere(clock) {
  const pool=skyPanel('Nocturne · star pool',clock,9.35,5.24,`
    vec2 p=vec2(v.x,v.y-1.05);
    float rip=dust(vec2(p.x*5.+hour*.25,p.y*38.-hour*.46));
    float trail=sin(p.y*69.+rip*6.+hour*1.4);
    vec2 ripple=vec2(.026*trail+.055*rip,.18*rip+.04*trail);
    vec2 reflection=p+ripple;
    reflection.y*=.89;
    float fade=1.-smoothstep(.3,2.3,length(reflection));
    vec3 col=vec3(.006,.03,.066)+vec3(.026,.052,.182)*rip;
    col+=sky(reflection)*fade*(.36+.33*rip);
    float gleam=pow(max(.0,trail),6.)*rip;
    col+=vec3(.11,.44,.98)*gleam*exp(-abs(abs(v.x)-.83)*3.);
    col+=vec3(.51,.17,.07)*gleam*exp(-abs(abs(v.x)-2.3)*2.);
    // Reflected lamps break into short strokes. Expanding ringlets come
    // from the four real lamp bases along each side of the pool.
    float shore=4.7-abs(v.x);
    vec2 point=vec2(shore,mod(v.y+2.565,1.71)-.855);
    float dist=length(point);
    float wave=pow(.5+.5*cos(38.*dist-2.8*hour+trail*.38),7.);
    col+=vec3(.19,.49,.96)*wave*exp(-3.85*dist);
    col+=vec3(.04,.22,.73)*exp(-dist*3.3)*(.8+gleam);
    float lane=abs(v.x)+.09*trail;
    float blue=exp(-abs(lane-.83)*6.)+exp(-abs(lane-2.93)*6.);
    col+=vec3(.38,.57,1.)*blue*gleam*smoothstep(-2.5,2.6,v.y);
    float ring=length(p);
    float crest=pow(.5+.5*cos(32.*ring-2.1*hour+.7*trail),8.);
    col+=vec3(.12,.24,.59)*crest*exp(-abs(ring-1.13)*3.)*(.3+rip);`);
  pool.rotation.x=-Math.PI/2;
  pool.position.set(0,-.215,8.21);
  return pool;
}

// The sill empties into the confluence of the two mountain streams.
function overflow(clock) {
  const fall=skyPanel('Nocturne · lower falls',clock,1.68,1,`
    float t=.5-v.y;
    float f=hour*1.1-t*2.;
    float strands=dust(vec2(v.x*41.,f));
    float sweep=dust(vec2(v.x*9.,f*2.));
    vec3 col=mix(vec3(.01,.065,.26),vec3(.12,.69,1.),strands*sweep);
    col+=vec3(.41,.9,1.)*smoothstep(.61,.86,strands);
    col+=vec3(.48,.88,1.)*smoothstep(.85,1.17,t+.22*sweep);`,16);
  const p=fall.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=.5-p.getY(i);
    p.setXYZ(i,p.getX(i),-.214-1.38*t*t,10.595+1.29*t);
  }
  return fall;
}
