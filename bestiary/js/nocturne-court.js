// Nocturne's astrolabe is let into the stone. Each line meets the same
// grout on both halves of the board, even while the player orbits it.
import * as T from 'three';
import {ravens} from './nocturne-flight.js';
import {horizon,lowCloud,standards,wisteria,contactShadows} from './nocturne-vale.js';
const TAU = 2*Math.PI;
const {sin,cos} = Math;

function dial(clock,maps,water,echo) {
  const plate = new T.PlaneGeometry(7,8.5).rotateX(-Math.PI/2);
  const engraving = new T.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{hour:clock,echo,slate:{value:maps.slate},fires:water.uFire,cover:water.uCover},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float hour,cover;
      uniform vec3 echo;
      uniform vec4 fires[6];
      uniform sampler2D slate;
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
        // A brushed surface with a bright cut on the upper edge. Use the
        // actual tile spacing so the lip ends at the grout, even in orbit.
        vec2 q=vec2(p.x+.5,pos.y-.25);
        vec2 local=fract(q)-.5;
        float grain=texture2D(slate,p*.243).g;
        float mineral=texture2D(slate,p*.106+vec2(.7,.32)).g;
        float steel=.26*sin(p.x*9.+p.y*8.)+.31*(grain-.23);
        vec3 floorPos=vec3(p.x,.043,p.y);
        vec3 eye=normalize(cameraPosition-floorPos);
        vec3 viewRay=reflect(-eye,normalize(vec3(.036*(grain-.21),1.,.036*(mineral-.2))));
        float gleam=pow(max(0.,cos(a*2.-hour*.14+eye.x*1.5)),9.);
        vec3 silver=vec3(.50,.69,.96),gold=vec3(.93,.54,.226);
        vec3 colour=mix(gold,silver,clamp(.24+.51*gleam+steel,.02,.98));
        colour*=.72+.54*steel+.54*gleam;
        float alpha=mark+rim+middle+max(seam,stud);
        float bevel=rule(edge-.483,.006)*(.08+.14*step(0.,local.y+sign(p.y)*local.x));
        float wear=.56+.38*smoothstep(.03,.34,grain);
        float diamond=rule(lozenge(abs(local)-.421,vec2(.048)),.006);
        float cornerCut=rule(abs(local.x)+abs(local.y)-.822,.005)*smoothstep(.31,.39,min(tile.x,tile.y));
        float frame=rule(edge-.439,.004)*smoothstep(.29,.43,min(tile.x,tile.y));
        alpha=clamp((1.2*alpha+bevel+.21*diamond+.16*cornerCut+.21*frame)*wear,0.,.82);
        // Direct torchlight and its oblique streak on the mineral polish
        // use the heat and centres of the six actual flames.
        float amber=0.;
        for(int i=0;i<6;i++){
          vec3 dv=fires[i].xyz-floorPos;
          float spec=pow(max(dot(viewRay,normalize(dv)),0.),48.);
          amber+=fires[i].w*(.072+spec*1.37)/(.42+dot(dv,dv));
        }
        float gate=pow(max(0.,dot(viewRay,normalize(vec3(0.,2.82,-7.66)-floorPos))),26.);
        float blue=exp(-.74*abs(p.y+4.))*(.42+.58*cos(p.x*2.45));
        float spill=exp(-abs(3.62-pos.x)*2.23)*(.54+.43*cos(2.285*p.y));
        float sheen=(.57+.98*grain+mineral)*(.96-.34*cover);
        vec3 lamp=vec3(1.58,.46,.099)*amber+vec3(.041,.153,.39)*spill;
        lamp+=vec3(.072,.16,.48)*(gate*.81+max(blue,0.)*.32);
        float outerLight=exp(-abs(abs(p.x)-3.39)*5.);
        lamp+=echo*(outerLight*.44+gate*.7+max(blue,0.)*.37);
        float etch=.06*(1.-smoothstep(.06,.23,grain))+.19*smoothstep(.405,.484,edge);
        if (river>.01) {
          alpha=clamp(mark+middle+.13*river,0.,.86);
          colour=mix(vec3(.012,.034,.083),colour,smoothstep(.1,.32,alpha));
          etch=.13;
        } else if (edge>.493) discard;
        // Soft reflected colour and the inlay share one transparent pass.
        float film=clamp(.19+etch+min(.22,length(lamp)*1.8),.15,.65);
        vec3 glaze=vec3(.009,.019,.045)*(.13+1.32*grain)+lamp*sheen;
        float opacity=alpha+(1.-alpha)*film;
        gl_FragColor=vec4((colour*alpha+glaze*film*(1.-alpha))/opacity,opacity);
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
export function nocturneCourt(lite,windows,maps,water,still=false) {
  const root = new T.Group();
  root.name='Nocturne · the court of the twin moons';
  const clock={value:0},echo={value:new T.Color(0,0,0)},tint=new T.Color();
  const birds=still?null:ravens(lite);
  if(birds)root.add(birds.mesh);
  let started=-Infinity,life=1;
  function respond(event){
    if(still)return;
    if(!event){birds.reset();started=-Infinity;echo.value.setRGB(0,0,0);return}
    if(event==='combat')birds.scatter(clock.value);
    started=clock.value;life=event==='combat'?1.58:3.55;
    tint.set(event==='A'?0xffb549:event==='B'?0xa53459:event==='draw'?0xa6bbd4:0x70cfff);
  }
  const {mesh,follow}=contactShadows(),sites=[],flags=[];
  root.add(mesh,dial(clock,maps,water,echo),horizon(maps,clock,water.uField,water.uCover),lowCloud(lite,clock,water.uField,water.uCover));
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
    gilt:metal(0xeac089,0x361d08,.57,.38),
    argent:metal(0xb3cbea,0x101a31,.55,.36),
    enamel:metal(0x173066,0x030920,.42,.24),
    onyx:metal(0x17142a,0x030516,.29,.47),
    jewel:metal(0x419aff,0x1460e8,.42,.18),
    crystal:metal(0x87daff,0x226dcf,.32,.22),
    garden:metal(0xffffff,0x010212,.025,.88)
  };
  for(const alloy of [mat.gilt,mat.argent,mat.enamel,mat.onyx]){
    alloy.bumpMap=maps.slate;alloy.bumpScale=.006;
  }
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
  // An open lancet has a deep reveal. A second, thinner casting lies in
  // front of each window, with the hood sitting on the two clustered shafts.
  const outline=new T.Shape();
  outline.moveTo(-.5,0);outline.lineTo(-.5,.42);
  outline.quadraticCurveTo(-.5,.76,0,1);
  outline.quadraticCurveTo(.5,.76,.5,.42);
  outline.lineTo(.5,0);outline.lineTo(.427,0);outline.lineTo(.427,.42);
  outline.quadraticCurveTo(.427,.72,0,.94);
  outline.quadraticCurveTo(-.427,.72,-.427,.42);
  outline.lineTo(-.427,0);outline.closePath();
  shapes.vault=new T.ExtrudeGeometry(outline,{depth:.115,curveSegments:lite?3:5,bevelThickness:.008,bevelSize:.006,bevelSegments:1});
  mat.ashlar=metal(0x7a808e,0x040818,.16,.68);
  mat.ashlar.map=maps.slate;mat.ashlar.bumpMap=maps.slate;mat.ashlar.bumpScale=.021;
  function turret(x,y,z,r,h){
    drum('ashlar',x,y+.22*h,z,r,h*.45);
    for(const [f,d] of [[0,1.26],[.067,1.10],[.414,1.12],[.456,1.22]])drum('gilt',x,y+h*f,z,r*d,.027*h);
    put('spire','enamel',x,y+.713*h,z,r*1.16,.5*h,r*1.16);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      put('spire','gilt',x+cos(a)*r*.95,y+.257*h,z+sin(a)*r*.95,.042,h*.37,.042);
      if(j%2===0)put('gem','gilt',x+cos(a)*r,y+.5*h,z+sin(a)*r,.043,h*.108,.043);
      if(j%2)put('gem','lamp',x+cos(a)*r,y+.23*h,z+sin(a)*r,r*.145,h*.115,r*.145);
    }
    put('bead','gilt',x,y+h*.96,z,.066);
    put('spire','gilt',x,y+h*1.045,z,.035,h*.16,.035);
  }
  mat.lamp=metal(0xffc06c,0xe7701b,.06,.5);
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
      circle.traverse(o=>{o.userData.moves=true}); // see court-solid.js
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
      // Silver ribs around a cut sapphire lantern. The lantern has a
      // pierced crown, a recessed light source and a fluted metal foot.
      const ht=big?.62:.49;
      drum('enamel',xx,1.205,zz,.247,.108);
      ring('gilt',xx,1.245,zz,.252);
      put('gem','jewel',xx,1.25+ht*.33,zz,.202,.45*ht,.202,0,.28);
      put('round','crystal',xx,1.25+ht*.34,zz,.089,ht*.51,.089);
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        put('vault','gilt',xx+.17*sin(a),1.24,zz+.17*cos(a),.163,ht*.67,.23,0,a);
        put('gem','argent',xx+.156*sin(a),1.24+ht*.65,zz+.156*cos(a),.022,.142,.027,0,a);
      }
      drum('gilt',xx,1.25+ht*.66,zz,.198,.044);
      put('spire','enamel',xx,1.25+ht*.82,zz,.199,.34*ht,.199);
      put('spire','gilt',xx,1.25+ht*1.07,zz,.04,.23,.04);
      halo(xx,1.25+.34*ht,zz,.89,0x4d9aff,.76);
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
      const f=i/nodes,a=phase+2.4*i,d=.034*(1-.69*f);
      const u=x+cos(a)*d+f*lean,v=y-f*tall,w=z+sin(a)*d;
      put('leaf','garden',u,v,w,d*1.16,d*1.77,d*.96,.43,a,.35,petal[Math.floor(rand()*petal.length)]);
    }
  }
  function cascade(x,y,z,r) {
    sites.push([x,y,z,r]);
    for(let j=0;j<(lite?8:14);j++){
      const a=rand()*TAU,b=r*(.3+.7*rand());
      const u=x+b*cos(a),w=z+.83*b*sin(a),v=y+.05+rand()*.18;
      put('leaf','garden',u,v,w,.068,.025,.154,.15+rand()*.59,1.57-a,.68,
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
    // Buttressed side chapels are open all the way through to the valley.
    turret(s*4.62,3.88,-7.55,.369,1.91);
    turret(s*2.37,3.51,-7.61,.18,1.13);
    for(let j=0;j<5;j++){
      const x=(5.7+j*1.17)*s,z=-8.47-j*.23,y=.13-j*.12,h=3.23-.12*j;
      put('vault','ashlar',x,y,z,1.23,h,3.21);
      put('vault','gilt',x,y,z+.376,1.09,h*.962,.25);
      for(const f of [-1,1]){
        put('vault','ashlar',x+f*.247,y,z+.11,.486,h*.76,.89);
        block('gilt',x+f*.55,y+.19*h,z+.4,.026,.38*h,.05);
      }
      put('meridian','gilt',x,y+h*.782,z+.41,.13,.13,.61);
      const px=x-s*.585;
      block('ashlar',px,y+1.28,z,.28,3.78,.53);
      block('gilt',px,y+2.9,z,.36,.067,.61);
      turret(px,y+3.16,z,.158,j===0?1.75:.86);
      if(j%2===0)cascade(px,y+2.95,z+.25,.33);
    }
    // Tie the parapet into the stepped foundation. The niches under each
    // wing sit behind the basin and stay clear of the walkable floor.
    for(let i=0;i<4;i++){
      const x=s*(1.97+i*.94);
      block('ashlar',x,-.103,-6.78,.947,.73,.84);
      block('onyx',x,-.051,-6.351,.77,.59,.06);
      put('vault','ashlar',x,-.477,-6.317,.8,.831,.79);
      put('vault','gilt',x,-.477,-6.222,.697,.769,.062);
    }
    block('gilt',s*3.36,.56,-6.299,3.87,.038,.035);
    // A silk standard suspended on a gilt bar by each sanctuary wing.
    for(const [x,y,z,w,h,a] of [[5.23,3.29,-7.31,.62,1.78,.22],[7.56,3.32,-6.64,.54,1.52,.09]]){
      const yaw=-s*a;
      flags.push([s*x,y,z,w,h,yaw]);
      put('cube','gilt',s*x,y,z,w+.22,.045,.045,0,yaw);
      for(const end of [-1,1])put('bead','gilt',s*x+end*cos(yaw)*(w+.21)/2,y,z-end*sin(yaw)*(w+.21)/2,.055);
      block('ashlar',s*x,y-.035,z-.28,.12,.108,.58);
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
  const gate=eclipse(clock);
  gate.material.uniforms.echo=echo;
  root.add(gate);
  // Use the actual recesses from the ridge's terrain-dependent architecture.
  for(const [x,y,z,width,height] of windows){
    block('gilt',x,y,z,width*.72,height*.86,.021);
    halo(x,y,z+.06,height*.92+.17,0xffb574,.7,.04);
  }
  // The near lip is low enough to leave even the back rank selectable.
  // Lily leaves cup the light on the dark water below the stairs.
  const mirror=mere(clock,water);
  mirror.material.uniforms.echo=echo;
  root.add(mirror);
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
  root.add(wisteria(sites,maps,clock,lite),standards(lite,clock,flags));
  root.add(lightVeils(glows,clock),sparks(motes,clock,rand));
  const key=new T.DirectionalLight(0xffdfc0,.91);
  key.position.set(3.3,7.4,3.5);root.add(key);
  const back=new T.DirectionalLight(0x8faaff,.53);
  back.position.set(-6.1,3.1,-6);root.add(back);
  function tick(t) {
    clock.value=t;
    birds?.fly(t);
    const u=Math.min(1,Math.max(0,(t-started)/life));
    const pulse=(1-Math.exp(-24*u))*(1-u)**1.65;
    echo.value.copy(tint).multiplyScalar(pulse);
    key.color.set(0xffdfc0).lerp(tint,pulse*.28);
    back.color.set(0x8faaff).lerp(tint,pulse*.46);
    for(const {circle,side,band} of orbits){
      circle.rotation.set(.55+band*.68,.41*side+t*.22*side*(band===1?-1:1),t*(.19+.05*band)+band*.67);
    }
    const veil=water.uCover.value;
    key.intensity=.92-.27*veil;
    back.intensity=.58-.12*veil;
    moon.emissiveIntensity=.92+.17*sin(t*1.42);
  }
  tick(0);
  return {root,tick,follow,clock,respond};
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
  uniform vec3 echo;
  varying vec2 v; varying vec3 surface; uniform float cover;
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
    col=mix(col,echo*(.33+fog*2.4+1.75*exp(-d*8.)),min(.74,length(echo)));
    col+=echo*(2.1+plasma)*exp(-d*14.);
    return mix(base*.54,col,smoothstep(.573,.612,r));
  }
`;
function skyPanel(name,clock,w,h,body,rows=1) {
  const m=new T.ShaderMaterial({uniforms:{hour:clock,echo:{value:new T.Color(0,0,0)}},side:T.DoubleSide,
    vertexShader:`varying vec2 v; varying vec3 surface;
      void main(){surface=(modelMatrix*vec4(position,1.)).xyz;v=(uv-vec2(.5))*vec2(${w.toFixed(4)},${h.toFixed(4)});gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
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
function mere(clock,water) {
  const pool=skyPanel('Nocturne · star pool',clock,9.35,5.24,`
    // Oblique views carry the gate across the pool. From overhead the
    // reflection gives way to a much fainter submerged celestial dial.
    vec3 viewer=normalize(cameraPosition-surface);
    vec2 p=vec2(v.x,v.y-1.05);
    float rip=dust(vec2(p.x*6.+hour*.27,p.y*31.-hour*.68));
    float chop=dust(vec2(p.x*17.+rip,p.y*58.+hour*.76));
    float trail=sin(p.y*71.+rip*6.+hour*1.4);
    vec2 ripple=vec2(.026*trail+.055*rip,.16*rip+.041*trail);
    vec3 N=normalize(vec3(.026*(rip-.5),1.,.058*(chop-.5)+.006*trail));
    vec3 refl=reflect(-viewer,N);
    float fresnel=pow(1.-max(0.,dot(viewer,N)),3.);
    float hit=(-7.66-surface.z)/min(-.15,refl.z);
    vec2 gate=surface.xy+hit*refl.xy-vec2(0.,2.82);
    float mirror=smoothstep(.02,.25,-refl.z)*(1.-smoothstep(1.63,2.46,length(gate)));
    vec2 reflection=mix((p+ripple)*vec2(1.,.89),gate,mirror);
    float fade=1.-smoothstep(.25,2.45,length(reflection));
    vec3 col=vec3(.002,.012,.036)+vec3(.018,.064,.15)*rip*chop;
    col+=sky(reflection)*fade*(.26+.25*rip+.52*mirror);
    float gleam=pow(max(.0,trail),5.)*rip;
    float sparkle=smoothstep(.51,.86,.29*rip+.46*chop+.25*(.5+.5*trail));
    col+=vec3(.092,.19,.33)*(.35+chop)*fresnel*(1.-cover*.57);
    col+=vec3(.19,.39,.67)*sparkle*sparkle*(.42+fresnel);
    float shore=4.7-abs(v.x);
    vec2 point=vec2(shore,mod(v.y+2.565,1.71)-.855);
    float dist=length(point);
    float wave=pow(.5+.5*cos(38.*dist-2.8*hour+trail*.38),7.);
    col+=vec3(.19,.49,.96)*wave*exp(-3.85*dist);
    col+=vec3(.04,.22,.73)*exp(-dist*3.3)*(.8+gleam);
    for(int i=0;i<4;i++){
      vec3 lamp=vec3((i<2?-.83:.83)*((i==0||i==3)?3.53:1.),.32,5.65);
      vec3 d=lamp-surface;
      float sheen=pow(max(dot(normalize(d),refl),0.),55.);
      col+=vec3(.23,.53,1.)*(sheen+.41*exp(-length(d)*1.67))*(.28+2.1*sparkle);
    }
    float lane=abs(v.x)+.09*trail;
    float blue=exp(-abs(lane-.83)*6.)+exp(-abs(lane-2.93)*6.);
    col+=vec3(.38,.57,1.)*blue*gleam*smoothstep(-2.5,2.6,v.y);
    col+=vec3(.69,.23,.036)*sparkle*exp(-abs(lane-2.37)*3.);
    float ring=length(p);
    float crest=pow(.5+.5*cos(32.*ring-2.1*hour+.7*trail),8.);
    col+=vec3(.10,.19,.38)*crest*exp(-abs(ring-1.13)*3.)*(.3+rip);`);
  pool.material.uniforms.cover=water.uCover;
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
