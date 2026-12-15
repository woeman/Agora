// Relics are part of the actual skin. Light them in the model cache once,
// leaving the court, ordinary models and their shared textures untouched.
import * as T from 'three';
import {eyeColour} from './figures.js';
import {byId} from './data.js';
import {sunMetal} from './sun-metal.js';

export function finishRank(root, form) {
  if (!form?.finish) return;
  const {star,finish}=form;
  sunMetal(root,star);
  root.traverse(mesh=>{
    const mat=mesh.material;
    if (!mesh.isMesh || !mat?.isMeshStandardMaterial) return;
    // The rank meshes have occlusion baked into vertex colour. Keep the
    // metal highlights local and preserve the darks in the recessed fields.
    const kind=mat.name.split(' ').at(-1);
    const polished=kind==='metal'||kind==='pearl';
    const organic=kind==='hide'||kind==='wood';
    mat.envMapIntensity=finish.light*[0,.56,.72,.86][star]*(organic?.36:polished?.92:.66);
    if(kind==='soul'){
      mat.emissive.setHex(eyeColour(byId[form.key.slice(6,-2)]));
      mat.emissiveIntensity=.89+.145*star;
      mat.envMapIntensity=.08;
    }else if(mat.map){
      // A shared sRGB colour map cannot also be sampled as linear roughness.
      // Use the authored surface values while keeping the detail normal.
      if(mat.roughnessMap===mat.map)mat.roughnessMap=null;
      if(mat.metalnessMap===mat.map)mat.metalnessMap=null;
      if(polished){mat.metalness=.72;mat.roughness=.48}
      else if(organic){mat.metalness=.08;mat.roughness=kind==='wood'?.86:.73}
      if(!mat.emissiveMap){
        mat.emissiveMap=mat.map;
        mat.emissive.setRGB(.014,.015,.019).multiplyScalar(polished?.6:1);
      }
    }
  });
}

// Local time in seconds, shared between the battle and the seekable Gallery.
// No state carried between frames. Seeds never consume the battle's RNG.
const {sin,cos,PI}=Math, tau=PI*2;
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>sat(x)**2*(3-2*sat(x));
const seed=i=>{const n=sin(i*85.79+2.45)*4250.493;return n-Math.floor(n)};
const beats={
  cedar:[22/30,1.64], gale:[.74,1.6], gate:[.52,1.36],
  dust:[1.08,1.84], petals:[.63,1.53], tide:[.36,1.60]
};

export function rankSpectacle(form,lite=false){
  const {star,finish:{motif,colour}}=form;
  const [impact,life]=beats[motif], root=new T.Group(), actions=[];
  root.name='Rank · '+form.title;
  const strength=[0,.68,.83,1][star], light=({gale:0xc44230,cedar:0x9eb5a4,gate:0xe2b56d,dust:0xde7f3e,petals:0xdca88b,tide:0x66a6b4})[motif]||colour;
  root.scale.setScalar(strength);
  const count=n=>Math.ceil(n*strength*(lite?.58:1));
  const glow={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};
  function batch(name,geometry,n,palette,paint,settings=glow){
    const material=settings.flatShading?new T.MeshStandardMaterial(settings):new T.MeshBasicMaterial(settings);
    const mesh=new T.InstancedMesh(geometry,material,n), stamp=new T.Object3D();
    mesh.name=name;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<n;i++)mesh.setColorAt(i,new T.Color(palette[i%palette.length]));
    root.add(mesh);
    actions.push((t,u)=>{
      for(let i=0;i<n;i++){
        paint(stamp,i,t,u,tau*i/n,seed(i),n);
        stamp.updateMatrix();
        mesh.setMatrixAt(i,stamp.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    });
    return material;
  }
  // Local +Y is the long axis. A positive bend splays a spike outwards.
  function radial(o,a,r,y,bend,w,h,z=w,roll=0){
    o.position.set(r*cos(a),y,r*sin(a));
    o.rotation.set(roll,-a,-bend,'YXZ');
    o.scale.set(Math.max(.00001,w),Math.max(.00001,h),Math.max(.00001,z));
  }
  const chip=()=>new T.OctahedronGeometry(1);
  const ring=new T.RingGeometry(.974,1,lite?42:88);
  ring.rotateX(-PI/2);
  batch('Pressure waves',ring,star+1,[light,0xffefcc],(o,i,t,u)=>{
    const a=i===0?1-sat(t/impact):sat((u-.058*(i-1))/.55);
    const r=i===0?.77*a:.19+1.28*(1-(1-a)**2);
    const w=r*Number(a>0 && a<1);
    o.position.set(0,.048+.014*i,0);o.rotation.y=a;o.scale.set(w,1,w);
  },{...glow,opacity:.36,side:T.DoubleSide});
  const earth=motif==='cedar', surf=motif==='tide', rock=earth||motif==='dust';
  // Fragments use individual ballistic arcs with a narrow launch window.
  batch(surf?'Whitewater':'Sparks',surf?new T.SphereGeometry(1,5,4):chip(),count(surf?110:56),
    surf?[0xb2ffff,0x408dff,0x68d5ff,0xeaffff]:[light,light,0xffe5a2],
    (o,i,t,u,a,v)=>{
      const p=sat((u-.145*seed(i+72))/(.36+v*(surf?.73:.46)));
      const h=(surf?1.61:1.24)*(.18+.82*seed(i+13)), size=(.008+v*.019)*sin(PI*p)**.43;
      radial(o,a+.12*v,.19+(.47+seed(i+8)*1.03)*p,.083+4*h*p*(1-p),
        Math.atan2(1,4*h*(1-2*p)),size,size*(1.55+Math.abs(p-.5)*6));
    });
  if(rock){
    const n=earth?6+2*star:7+2*star;
    // Forking veins of light at fixed angles, growing out towards the stone.
    const fissures=batch('Fractures',new T.BoxGeometry(),n*6,[light,0xffdf77,light],(o,i,t,u)=>{
      const j=i%6,k=Math.floor(i/6),a=tau*k/n;
      const q=sat((u-.02*j)/.48),v=smooth(q*10)*smooth((1-q)*1.9);
      const side=(k%2?1:-1)*(j%2?1:-1);
      const r=.18+.163*j;
      o.position.set(cos(a)*r,.053,sin(a)*r);
      o.rotation.set(0,-a+side*.27,0);
      o.scale.set(.23*v,.007,.035*v*(1-.103*j));
    });
    fissures.opacity=.85;
    // Broken ridges with a slanted fracture face. Each instance still
    // follows its own trajectory and casts no additional shadow.
    const crag=new T.CylinderGeometry(.48,1,2,7,2);
    const pos=crag.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const r=1+.17*cos(17*x+4*z+5*y);
      pos.setXYZ(i,x*r+.22*y,y+.43*x+.28*z+.11*sin(12*z),r*z);
    }
    crag.computeVertexNormals();
    const stone={flatShading:true,roughness:.91,metalness:.055};
    batch('Rising basalt',crag,n,
      earth?[0x443f38,0x594b3f,0x244541]:[0x523941,0x332c38,0x703e2a],(o,i,t,u,a,v)=>{
        const q=sat((u-.08*v)/.7);
        const k=smooth(q*5)*smooth((1-q)*2.3),h=(.14+.33*v)*k;
        radial(o,a,.57+.24*seed(i+8)+.17*k,h*.72,.29+.42*v,.166*k,h,.126*k,i*.084);
      },stone);
    batch('Split rock',new T.DodecahedronGeometry(1),count(32),[0x916344,0x443843,0xb28553,0x554335],
      (o,i,t,u,a,v)=>{
        const q=sat((u-.107*v)/(.41+.35*seed(i+5))), size=(.037+.072*v)*sin(PI*q)**.46;
        radial(o,a,.32+q*(.4+.94*seed(i+32)),.066+4*(.28+.94*v)*(.69+.31*Math.abs(cos(a)))*q*(1-q),i+8*q,size,size*1.29,size*.85,5*q);
      },stone);
    if(earth){
      // Each shoot follows a bent stem with paired, opening leaves.
      const stem=(k,p,t)=>.64+.26*seed(k+4)+.154*sin(3*p+t*3+k);
      const spikes=4+star*2;
      batch('Cedar shoots',new T.CylinderGeometry(.55,1,1,5),spikes*6,[0x392c1b,0x544232],(o,i,t,u)=>{
        const k=Math.floor(i/6),j=i%6;
        const p=j/6,q=sat((u-.095*seed(k)-.05)/.74),v=smooth(4*q)*smooth((1-q)*2.8);
        const y=(.51+.78*seed(k))*v/6,dr=stem(k,p+1/6,t)-stem(k,p,t);
        radial(o,(k+.35)*tau/spikes,stem(k,p,t)+dr*.5,(j+.5)*y,Math.atan2(dr,y),.032*v,Math.hypot(dr,y)*v*1.1);
      },{});
      const sprig=facets(tri=>{
        for(const side of [-1,1])for(let j=0;j<7;j++){
          const h=-.95+.226*j,x=side*(.94-.095*j);
          tri(0xf6dfae,[0,h],[x,h+.51,.11],[.05*side,h+.29,.22]);
          tri(0x98bc97,[x,h+.51,.11],[0,h+.47],[.05*side,h+.29,.22]);
        }
        tri(0xfde8ae,[-.11,-1],[.11,-1],[0,1.28]);
      });
      batch('New growth',sprig,spikes*8,[0x567660,0x9a9455,0x415443,0xb7914e],(o,i,t,u)=>{
        const k=Math.floor(i/8),j=i%8,p=.37+j*.078,a=(k+.35)*tau/spikes;
        const q=sat((u-.095*seed(k)-.05)/.74),v=smooth(4*q)*smooth((1-q)*2.8);
        const s=smooth((q-p*.19)*4)*v,tilt=(j%2?1:-1)*s;
        radial(o,a,stem(k,p,t)+tilt*.094,(.51+.78*seed(k))*p*v+.055*s,tilt,.105*s,.237*s,.086*s,.49*sin(i+t*5));
      },{side:T.DoubleSide,vertexColors:true});
    }else{
      batch('Amber fault',chip(),n*2,[0xff6c15,0xffbf27,0xffe0a1],(o,i,t,u,a,v)=>{
        const q=sat((u-.11*v)/.66),h=smooth(q*5)*smooth((1-q)*1.7)*(.24+.76*Math.abs(cos(a)));
        radial(o,a,.48+.34*v+.17*h,.43*h*(1+v),.12+.62*v,.059*h,(.46+.44*v)*h);
      });
    }
  }
  // One indexed strip per continuous sheet. Faces wrap around the caster
  // so the crest, whirlwind and wings of the portal read from either team.
  function sheet(name,cols,rows,palette,place,options={},panels=1){
    const g=new T.BufferGeometry(), index=[], colors=[], stride=cols+1;
    const pos=new T.BufferAttribute(new Float32Array(stride*(rows+1)*3),3);
    pos.setUsage(T.DynamicDrawUsage);
    for(let j=0;j<=rows;j++){
      const c=new T.Color(palette[Math.floor(j/rows*(palette.length-1))]);
      for(let i=0;i<=cols;i++){
        colors.push(c.r,c.g,c.b);
        const k=i+stride*j;
        if(j&&i && (panels===1 || i%(cols/panels)))index.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
      }
    }
    g.setIndex(index);g.setAttribute('position',pos);g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexColors:true,toneMapped:false,...options});
    material.forceSinglePass=true;
    const mesh=new T.Mesh(g,material);
    mesh.frustumCulled=false;mesh.name=name;root.add(mesh);
    actions.push((t,u)=>{
      for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
        place(pos,i+stride*j,t,u,i/cols,j/rows,material);
      }
      pos.needsUpdate=true;
    });
  }
  if(surf){
    const sample=new Float32Array(5);
    function breaker(u,layer,angle,y){
      const p=sat((u-layer*.103)/(.874-.13*layer));
      const a=angle+.324*layer+.237*p;
      const crest=sin(7*a+.87*layer)+.53*sin(13*a-.63)+.29*sin(23*a+p*3)+.21*cos(38*a);
      const swell=smooth(3.8*p)*(1-smooth(1.36*(p-.21)));
      const curl=sin(y*PI*.76)*y*.93+p*y*.72;
      const high=(.29+.101*sin(5*a)+.96*smooth((crest+.47)*.48)+.34*Math.max(0,crest-.97))*swell*(layer?.68:1);
      const radius=.18+.89*p+.24*layer+.48*y+.061*crest*y-.19*sin(y*PI)+.226*y**6+.039*sin(15*a-y*7)*y;
      const altitude=.029+(.85*y+.21*sin(PI*y)-.11*y**8)*high+.071*swell*sin(y*PI)+.034*y*sin(a*37+8*p);
      sample[0]=a;sample[1]=radius;sample[2]=altitude;sample[3]=curl;sample[4]=p;
      return sample;
    }
    // Outward-travelling surf. The inner wall folds back as the outer one
    // breaks into a ridged foam lip and separate jets.
    for(let layer=0;layer<(star===1?1:2);layer++){
      sheet('Breaking wave',lite?88:176,10,
        [0x071425,0x0c263e,0x193643,0x1c4853,0x255967,0x236d80,0x347683,0x4b8b99,0x76a9ac,0xafd7d1,0xe6f1e6],
        (pos,k,t,u,x,y,mat)=>{
          const [a,r,h,,p]=breaker(u,layer,tau*x,y);
          pos.setXYZ(k,cos(a)*r,h,sin(a)*r);
          mat.opacity=(layer?.46:.76)*smooth(9*p)*smooth(4*(1-p));
        });
    }
    // Follow the same crest with a broken white lip. Foam separates from
    // the water just after the apex, then falls faster than the sheet.
    batch('Whitecaps',new T.SphereGeometry(1,5,4),count(172),
      [0xfffdff,0xbcdadc,0x77b9c4,0xeeffff],(o,i,t,u,theta,v)=>{
        const [a,r,h,curl,p]=breaker(u,0,theta,1-.066*v);
        const d=smooth((p-.16)*2.32);
        const k=smooth(7*p)*smooth((1-p)*3)*(.012+.037*v);
        radial(o,a,r+d*.254*seed(i+17),Math.max(.036,h+.021+.32*sin(PI*d)*v-.51*d*d),-.5+curl,k,1.63*k,k*1.24);
      },{transparent:true,opacity:.86,depthWrite:false,toneMapped:false});
    // Narrow sheets follow the jets past the rim of the wider wave.
    const jets=8+star*2;
    sheet('Spray',jets*5,9,[0x103947,0x487f8c,0x95c5cc,0xebf7e7],
      (pos,k,t,u,x,y,mat)=>{
        const n=Math.floor(x*jets+.00001),side=(x*jets-n)*2.5-1;
        const p=sat((u-.069*seed(n))/.94);
        const q=smooth((1-p)*2.05)*smooth(p*3.16);
        const a=tau*n/jets+.15*seed(n+8)+y*y*.22;
        const r=.23+.66*y+.51*p+.21*y**5;
        const w=side*(.107-.094*y)*q;
        const h=(1.09+.84*seed(n+35))*(.65+.35*Math.abs(cos(a)));
        pos.setXYZ(k,r*cos(a)-w*sin(a),.04+h*q*(1.44*y-.51*y*y),r*sin(a)+w*cos(a));
        mat.opacity=.77*smooth(7*u)*smooth((.94-u)*4);
      },{},jets);
    batch('Flying foam',chip(),count(65),[0x6cfbff,0xf8ffff,0xc2efff],(o,i,t,u,a,v)=>{
      const q=sat((u-.094*v)/.88),k=smooth(q*8)*smooth((1-q)*2);
      radial(o,a+.33*q,.437+.92*q,.038+(1.05-q)*k*(.07+.21*v),.81+q,.019*k,.093*k);
    });
  }else if(motif==='gale'){
    // Tighten around the rising demon, then spill out in a blood-red gust.
    for(let h=0;h<star+2;h++){
      const shadow=h%2===0;
      sheet('Sirocco',lite?32:66,3,shadow?[0x160f1b,0x100815,0x230f18,0x762027]:[0x380f20,0x751728,0xc0322e,0xe89459],
        (pos,k,t,u,x,y,mat)=>{
          const v=smooth(t/.38)*smooth((life-t)/.47);
          const a=h*2.4+x*5.04-9*t;
          const r=.32+.38*x+.41*smooth(u/.34)+.082*cos(t*6+x*3+h);
          const z=.045+(.18*h+x*.99+.069*sin(5*a+t))*v;
          pos.setXYZ(k,r*cos(a),z+(y-.5)*(shadow?.116:.051)*sin(PI*x)*v,r*sin(a));
          mat.opacity=v*(shadow?.67:.82);
        },shadow?{}:{blending:T.AdditiveBlending});
    }
    batch('Cinder storm',chip(),count(55),[0xff3643,0x9a1cfe,0xff9501],(o,i,t,u,a,v)=>{
      const s=smooth(t/.37)*smooth((life-t)/.48),q=(v+t*.83)%1;
      const k=sin(PI*q)*s;
      radial(o,a-10*t,.3+.59*q+.25*smooth(u/.32),.03+q*1.88,1.3,.013*k,.114*k,.018*k,1.14);
    });
  }else if(motif==='gate'){
    // Separate square jambs, voussoirs, and sunrise rays behind the bull.
    batch('Gates of lapis',new T.BoxGeometry(),18,[0x20324b,0x9a7143,0x426476],(o,i,t,u)=>{
      const j=i%9,k=smooth((t-.028*j)/.19)*smooth((life-t)/.32);
      o.position.set(i<9?-.7:.7,.084+.126*j,-.39);
      o.scale.set((j===0||j===8?.235:.136)*k,.114*k,.18*k);
    },{});
    batch('Golden arch',new T.BoxGeometry(),23,[0xe3b061,0x71a3bb,0xffdf98],(o,i,t,u)=>{
      const a=i*PI/22,k=smooth((t-.152-.027*Math.min(i,22-i))/.19)*smooth((life-t)/.41);
      // A pointed two-centre arch rising to the keystone.
      const x=cos(a);
      o.position.set(.7*x,1.138+.69*sin(a)+.235*(1-Math.abs(x)),-.39);
      o.rotation.z=a+Math.sign(x)*.31*sin(a);
      o.scale.set((i===11?.39:.184)*k,.085*k,.131*k);
    });
    batch('Sunrise',chip(),count(36),[0xffd660,0xffefc0,0x3ec7ff],(o,i,t,u,a,v,n)=>{
      const k=smooth((u+.11)/.27)*smooth((life-t)/.6),f=PI*(i+.5)/n;
      o.position.set(.971*cos(f),1.07+.98*sin(f)+.244*(1-Math.abs(cos(f))),-.434);
      o.rotation.z=f-PI*.5;o.scale.set(.021*k,(.18+.246*v)*k,.032*k);
    });
  }else if(motif==='petals'){
    // Two staggered tiers unfurl from a bud to an open lotus.
    for(let h=0;h<2;h++){
      const n=7+star*2+h;
      sheet('Lotus',n*(lite?8:14),9,h?[0x572130,0xa73645,0xe99e79,0xffe2ac]:[0x341531,0x7f1543,0xb35858,0xf2c49f],
        (pos,k,t,u,x,y,mat)=>{
          const a=tau*(Math.floor(x*n+1e-6)+.5)/n+.24*h+t*.48;
          const w=(x*n+1e-6)%1*(lite?16/7:28/13)-1,open=smooth((t-.09*h)/.68);
          const m=smooth(t/.43)*smooth((life-t)/.48);
          const r=.134+(.32+.69*open-.19*h)*y*m+.049*sin(y*PI);
          const side=.248*w*sin(PI*y)**.59*m;
          const height=y*(1.23-.9*open+.21*h)+.044*w*w*sin(PI*y)+(.236+.089*sin(4*a))*y**5;
          pos.setXYZ(k,r*cos(a)-side*sin(a),.028+height*m,r*sin(a)+side*cos(a));
          mat.opacity=.84*m;
        },{},n);
    }
    batch('Rose petals',chip(),count(55),[0x8a1b31,0xf5c17b,0xffb49f,0xb25055],(o,i,t,u,a,v)=>{
      const p=sat((t-v*.38)/1.12),s=sin(p*PI);
      radial(o,a+4*p,.22+.81*p,.071+(1.22+v*.67)*s,9*p+i,.041*s,.083*s,.018*s,i+10*p);
    },{});
  }
  function update(seconds){
    const t=Math.max(0,Math.min(life,seconds));
    for(const fn of actions)fn(t,t-impact);
  }
  update(0);
  return {root,life,impact,update};
}

export function rankCast(board,unit,form,lite=false){
  if(board.still||!form?.finish||unit.modelKey!==form.key)return;
  const {root:m,life,impact,update}=rankSpectacle(form,lite);
  const stomp=form.finish.motif==='cedar';
  m.position.copy(unit.g.position);
  board.S.add(m);
  board.fx.push({m,kind:'gen',life,t:0,upd(x,k){
    const seconds=k*life;
    if(!x.landed){
      m.position.copy(unit.g.position);
      if(seconds>=impact){
        x.landed=true;
        if(stomp)board.shake=Math.max(board.shake||0,.14+.052*form.star);
      }
    }
    update(seconds);
  }});
  return {impact};
}

// Eye sockets are authored in bind space. Keep the small corona on the
// actual skull as it turns, with the eyelid and flame animation in the GLB.
let falloff;
function emberTexture(){
  if(falloff)return falloff;
  const n=64, rgba=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const d=Math.hypot(x-31.5,y-31.5)/32;
    rgba.set([255,255,255,Math.round(255*sat(1-d)**2.25)],4*(y*n+x));
  }
  falloff=new T.DataTexture(rgba,n,n);
  falloff.minFilter=falloff.magFilter=T.LinearFilter;
  falloff.needsUpdate=true;
  return falloff;
}

// Draw the fine surfaces once. All seven masks and both wings of each
// butterfly reuse their respective geometry through instance transforms.
function facets(draw){
  const pos=[],col=[];
  function tri(tint,p,q,r){
    const c=new T.Color(tint);
    for(const v of [p,q,r]){
      pos.push(v[0],v[1],v[2]||0);
      col.push(c.r,c.g,c.b);
    }
  }
  draw(tri);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  return geo;
}

function cedarMask(tri){
  const jade=0x92c4ad, blue=0x5596cd, sea=0x1d4d69, bone=0xe4e6cc;
  tri(sea,[0,.45,.25],[-.94,.58],[0,1.08]);
  tri(sea,[0,.45,.25],[0,1.08],[.94,.58]);
  for(const s of [-1,1]){
    const p=(x,y,z=.08)=>[s*x,y,z];
    tri(jade,p(.86,.42),p(.56,.78),p(1.09,1.54));
    tri(blue,p(.61,.77),p(.34,.88),p(.42,1.23));
    tri(jade,p(0,.27,.25),p(.27,.93),p(0,1.43));
    tri(jade,p(.04,.2),p(.94,.53),p(.72,.78));
    tri(bone,p(.12,.08),p(.74,.32),p(.44,-.02));
    tri(blue,p(.22,-.22),p(.83,.17),p(.7,-.39));
    tri(sea,p(.47,-.31),p(.72,-.32),p(.18,-1.1));
    tri(jade,p(.48,-.55),p(.36,-.32),p(.16,-1.16));
    tri(bone,p(.17,-.3),p(.34,-.29),p(.28,-.62));
    tri(blue,p(0,-.85),p(.25,-.77),p(0,-1.52));
    tri(jade,p(0,.38,.21),p(.14,-.28,.21),p(0,-.17,.39));
  }
}

function butterfly(tri){
  const a=[0,0],b=[.55,.7,.11],c=[1,.85],d=[.93,.17],e=[.55,-.1],f=[.66,-.6],g=[.31,-.66];
  tri(0xe8c78a,a,b,c);tri(0x7a344a,a,c,d);tri(0xb98d49,a,d,e);
  tri(0x436479,a,e,f);tri(0xe6ddc2,a,f,g);
  tri(0xffbe55,g,f,[.72,-1.1]);tri(0xffe595,a,[.06,.4],[0,-.55]);
}

function sunWheel(tri){
  const p=(r,a)=>[r*cos(a),r*sin(a)];
  for(let i=0;i<96;i++){
    const a=tau*i/96,b=tau*(i+1)/96;
    for(const r of [.78,.94]){
      tri(0xffd885,p(r,a),p(r,b),p(r+.012,b));
      tri(0xffd885,p(r,a),p(r+.012,b),p(r+.012,a));
    }
    if(i%4)continue;
    const tip=p(i%8===0?1.18:1,a);
    tri(0xffffc9,p(.72,a),p(.87,a-.061),tip);
    tri(0xffae4e,p(.72,a),tip,p(.87,a+.061));
  }
}

export function rankPerformance(root,form,lite=false){
  if(!form?.finish)return null;
  const id=form.key.slice(6,-2),wick=root.getObjectByName(id+'Wick');
  const head=root.getObjectByName('head'),sk=wick?.skeleton;
  if(!sk || !wick.userData.embers || !sk.bones.includes(head))return null;
  const {star}=form, group=new T.Group(),stamp=new T.Object3D(), jobs=[];
  const sprites=[],colour=eyeColour(byId[id]);
  const glow={transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending};
  for(const {center,width} of wick.userData.embers){
    const sprite=new T.Sprite(new T.SpriteMaterial({...glow,map:emberTexture(),color:colour}));
    sprite.position.fromArray(center).applyMatrix4(wick.bindMatrix).applyMatrix4(sk.boneInverses[sk.bones.indexOf(head)]);
    sprite.scale.setScalar(width*(id==='kraken'?3.4:5.4));
    sprite.name='Eye fire';
    head.add(sprite);
    sprites.push(sprite);
  }
  group.name='Rank details';
  root.add(group);
  function batch(title,geometry,count,style,place){
    const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial(style),count);
    mesh.name=title;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
    jobs.push((name,t)=>{
      mesh.visible=false;
      for(let i=0;i<count;i++){
        if(!place(stamp,i,name,t,mesh.material))break;
        mesh.visible=true;
        stamp.updateMatrix();
        mesh.setMatrixAt(i,stamp.matrix);
      }
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
    });
  }
  if(id==='humbaba'){
    batch('Seven terrors',facets(cedarMask),7,{...glow,side:T.DoubleSide,vertexColors:true},(o,i,name,t,mat)=>{
      if(name!=='taunt'||t<.15||t>.96)return false;
      const j=i-3,a=j*.47,d=Math.abs(j)*.033;
      const v=smooth((t-.15-d)/.19)*smooth((.96-d-t)/.18);
      const radius=.44+v*.39;
      o.position.set(radius*sin(a),.675+radius*cos(a)+.028*sin(35*t+j),-.235-.21*cos(a));
      o.rotation.set(-.11,.13*sin(j+27*t)-a*.14,-a*.31);
      o.scale.setScalar(.0001+v*(.098+.012*star-.012*Math.abs(j)));
      mat.opacity=.70+.15*cos(56*t);
      return true;
    });
    // Each foot plants half a cycle after its partner. Scatter a few
    // needles from the contact point, with no debris between clips.
    batch('Cedar litter',new T.OctahedronGeometry(1),lite?8:18,{color:0xc2af54},(o,i,name,t)=>{
      if(name!=='walk')return false;
      const side=i%2?1:-1,a=tau*seed(i),u=sat(((t+(side>0?.5:0))%1)/.46);
      const w=sin(PI*u),r=.27*u*(.48+seed(i+7));
      o.position.set(.16*side+r*cos(a),.016+.103*w*(.6+seed(i+8)),.16-.45*u+r*sin(a));
      o.rotation.set(7*u,a,5*u);
      o.scale.set(.009*w,.029*w,.005*w);
      return true;
    });
  }
  if(id==='peri' && star===3){
    // Transform the midpoint of her eyes back into the fitted model.
    // The wheel follows her ascent without inheriting the head's tilt.
    const midpoint=sprites[0].position.clone().lerp(sprites[1].position,.5);
    const focus=new T.Vector3();
    jobs.push(()=>{
      head.localToWorld(focus.copy(midpoint));
      root.worldToLocal(focus);
      group.position.set(focus.x,focus.y-.93,focus.z-.16);
    });
    batch('Sun embroidery',facets(sunWheel),1,{...glow,vertexColors:true,side:T.DoubleSide},(o,i,name,t,mat)=>{
      const bloom=name==='cast'?sin(PI*t)**2:0;
      o.position.set(0,.89,-.27);
      o.rotation.set(0,0,tau*t/12);
      o.scale.setScalar(.336+.095*bloom);
      mat.opacity=.68*bloom;
      return bloom>.001;
    });
    batch('Swallowtails',facets(butterfly),10,{vertexColors:true,side:T.DoubleSide,toneMapped:false},(o,i,name,t)=>{
      const j=i>>1,s=i%2?1:-1,a=tau*(t+j/5),burst=name==='cast'?sin(PI*t)**2:0;
      const flap=sin((6+j%3)*tau*t+2.14*j);
      const span=.038+.012*sin(j+2)+.013*burst;
      o.position.set((.63+.22*burst)*cos(a),.55+.32*sin(a*2+j)+.08*sin(3*a)+.18*burst,.48*sin(a));
      o.rotation.set(.34*sin(2*a),s*(.56+.77*flap)+(s<0?PI:0),.55*cos(a),'ZXY');
      o.scale.setScalar(span);
      return true;
    });
  }
  function update(name,t){
    const fire=name==='cast'||name==='taunt'||name.startsWith('attack');
    const pulse=.29+.046*star+.058*sin(9*tau*t)+.041*sin(13*tau*t)+.34*fire*sin(PI*t)**2;
    for(const sprite of sprites)sprite.material.opacity=pulse;
    for(const job of jobs)job(name,t);
  }
  update('idle',0);
  return {update,dispose(){
    for(const s of sprites){s.removeFromParent();s.material.dispose()}
    for(const mesh of group.children){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()}
    group.removeFromParent();
  }};
}
