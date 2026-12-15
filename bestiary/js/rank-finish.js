// Relics are part of the actual skin. Light them in the model cache once,
// leaving the court, ordinary models and their shared textures untouched.
import * as T from 'three';
import {sunMetal} from './sun-metal.js';

export function finishRank(root, form) {
  if (!form?.finish) return;
  const {star,finish}=form;
  sunMetal(root,star);
  root.traverse(mesh=>{
    const mat=mesh.material;
    if (!mesh.isMesh || !mat?.isMeshStandardMaterial) return;
    mat.envMapIntensity=finish.light * [.0,.72,.9,1.1][star];
    if (mat.map && !mat.emissiveMap) {
      // A trace of the painted colour survives under the shoulder or wing.
      mat.emissiveMap=mat.map;
      mat.emissive.addScalar(.035*star);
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
  const strength=[0,.68,.83,1][star], light=motif==='gale'?0xff3849:colour;
  root.scale.setScalar(strength);
  const count=n=>Math.ceil(n*strength*(lite?.58:1));
  const glow={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};
  function batch(name,geometry,n,palette,paint,settings=glow){
    const material=new T.MeshBasicMaterial(settings);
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
  const ring=new T.RingGeometry(.924,1,lite?42:88);
  ring.rotateX(-PI/2);
  batch('Pressure waves',ring,star+1,[light,0xffefcc],(o,i,t,u)=>{
    const a=i===0?1-sat(t/impact):sat((u-.058*(i-1))/.55);
    const r=i===0?.77*a:.19+1.28*(1-(1-a)**2);
    const w=r*Number(a>0 && a<1);
    o.position.set(0,.048+.014*i,0);o.rotation.y=a;o.scale.set(w,1,w);
  },{...glow,opacity:.48,side:T.DoubleSide});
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
    batch('Rising basalt',new T.CylinderGeometry(.43,1,2,5),n,
      earth?[0x314835,0x61452d,0x223530]:[0x592637,0x2a2334,0x913e2a],(o,i,t,u,a,v)=>{
        const q=sat((u-.08*v)/.7);
        const k=smooth(q*5)*smooth((1-q)*2.3),h=(.14+.33*v)*k;
        radial(o,a,.57+.24*seed(i+8)+.17*k,h*.72,.29+.42*v,.166*k,h,.126*k,i*.084);
      },{});
    batch('Split rock',new T.DodecahedronGeometry(1),count(32),[0x916344,0x443843,0xb28553,0x554335],
      (o,i,t,u,a,v)=>{
        const q=sat((u-.107*v)/(.41+.35*seed(i+5))), size=(.045+.084*v)*sin(PI*q)**.46;
        radial(o,a,.32+q*(.4+.94*seed(i+32)),.066+4*(.28+.94*v)*q*(1-q),i+8*q,size,size*1.29,size*.85,5*q);
      },{});
    if(earth){
      // Each shoot follows a bent stem with paired, opening leaves.
      const stem=(k,p,t)=>.64+.26*seed(k+4)+.154*sin(3*p+t*3+k);
      const spikes=4+star*2;
      batch('Cedar shoots',new T.CylinderGeometry(.55,1,1,5),spikes*6,[0x517832,0x719c24],(o,i,t,u)=>{
        const k=Math.floor(i/6),j=i%6;
        const p=j/6,q=sat((u-.095*seed(k)-.05)/.74),v=smooth(4*q)*smooth((1-q)*2.8);
        const y=(.51+.78*seed(k))*v/6,dr=stem(k,p+1/6,t)-stem(k,p,t);
        radial(o,(k+.35)*tau/spikes,stem(k,p,t)+dr*.5,(j+.5)*y,Math.atan2(dr,y),.032*v,Math.hypot(dr,y)*v*1.1);
      },{});
      batch('New growth',chip(),spikes*8,[0x41bb59,0x87e656,0x139353,0xf5cc44],(o,i,t,u)=>{
        const k=Math.floor(i/8),j=i%8,p=.37+j*.078,a=(k+.35)*tau/spikes;
        const q=sat((u-.095*seed(k)-.05)/.74),v=smooth(4*q)*smooth((1-q)*2.8);
        const s=smooth((q-p*.19)*4)*v,tilt=(j%2?1:-1)*s;
        radial(o,a,stem(k,p,t)+tilt*.094,(.51+.78*seed(k))*p*v+.055*s,tilt,.073*s,.206*s,.049*s,.49*sin(i+t*5));
      },{side:T.DoubleSide});
    }else{
      batch('Amber fault',chip(),n*2,[0xff6c15,0xffbf27,0xffe0a1],(o,i,t,u,a,v)=>{
        const q=sat((u-.11*v)/.66),h=smooth(q*5)*smooth((1-q)*1.7);
        radial(o,a,.48+.34*v+.17*h,.43*h*(1+v),.12+.62*v,.059*h,(.46+.44*v)*h);
      });
    }
  }
  // One indexed strip per continuous sheet. Faces wrap around the caster
  // so the crest, whirlwind and wings of the portal read from either team.
  function sheet(name,cols,rows,palette,place,options={}){
    const g=new T.BufferGeometry(), index=[], colors=[], stride=cols+1;
    const pos=new T.BufferAttribute(new Float32Array(stride*(rows+1)*3),3);
    pos.setUsage(T.DynamicDrawUsage);
    for(let j=0;j<=rows;j++){
      const c=new T.Color(palette[Math.floor(j/rows*(palette.length-1))]);
      for(let i=0;i<=cols;i++){
        colors.push(c.r,c.g,c.b);
        const k=i+stride*j;
        if(j&&i)index.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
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
    // Outward-travelling surf. The inner wall folds back as the outer one
    // breaks into a ridged foam lip and separate jets.
    for(let layer=0;layer<(star===1?1:2);layer++){
      sheet('Breaking wave',lite?84:156,8,[0x063790,0x0a82c2,0x1585df,0x127eb4,0x16cbe1,0x46e0f1,0x6bebff,0xc1fbff,0xffffff],
        (pos,k,t,u,x,y,mat)=>{
          const p=sat((u-layer*.097)/(.893-.11*layer)),a=tau*x+.32*layer+.206*p;
          const crest=sin(7*a+.8*layer)+.53*sin(13*a-.6)+.37*sin(23*a+p*3)+.21*cos(38*a);
          const swell=smooth(3.2*p)*(1-smooth(1.35*(p-.22)));
          const high=(.19+.16*(1+sin(5*a))+.79*Math.max(0,crest)**1.37)*swell*(layer?.67:1);
          const r=.195+.91*p+.23*layer+.33*y+.077*crest*y-.123*sin(y*PI)+.174*y**6;
          pos.setXYZ(k,cos(a)*r,.024+y*high+.078*swell*sin(y*PI),sin(a)*r);
          mat.opacity=(layer?.45:.78)*smooth(9*p)*smooth(4*(1-p));
        });
    }
    batch('Flying foam',chip(),count(65),[0x6cfbff,0xf8ffff,0xc2efff],(o,i,t,u,a,v)=>{
      const q=sat((u-.094*v)/.88),k=smooth(q*8)*smooth((1-q)*2);
      radial(o,a+.33*q,.437+.92*q,.038+(1.05-q)*k*(.07+.21*v),.81+q,.019*k,.093*k);
    });
  }else if(motif==='gale'){
    // Tighten around the rising demon, then spill out in a blood-red gust.
    for(let h=0;h<star+2;h++){
      const shadow=h%2===0;
      sheet('Sirocco',lite?32:66,3,shadow?[0x200c31,0x080512,0x100617,0xc71c55]:[0x430725,0x911745,0xff3543,0xff9454],
        (pos,k,t,u,x,y,mat)=>{
          const v=smooth(t/.38)*smooth((life-t)/.47);
          const a=h*2.4+x*5.04-9*t;
          const r=.32+.38*x+.41*smooth(u/.34)+.082*cos(t*6+x*3+h);
          const z=.045+(.18*h+x*.99+.069*sin(5*a+t))*v;
          pos.setXYZ(k,r*cos(a),z+(y-.5)*(shadow?.20:.084)*sin(PI*x)*v,r*sin(a));
          mat.opacity=v*(shadow?.81:.92);
        },shadow?{}:{blending:T.AdditiveBlending});
    }
    batch('Cinder storm',chip(),count(55),[0xff3643,0x9a1cfe,0xff9501],(o,i,t,u,a,v)=>{
      const s=smooth(t/.37)*smooth((life-t)/.48),q=(v+t*.83)%1;
      const k=sin(PI*q)*s;
      radial(o,a-10*t,.3+.59*q+.25*smooth(u/.32),.03+q*1.88,1.3,.013*k,.114*k,.018*k,1.14);
    });
  }else if(motif==='gate'){
    // Separate square jambs, voussoirs, and sunrise rays behind the bull.
    batch('Gates of lapis',new T.BoxGeometry(),18,[0x245fbb,0xde9e47,0x5eaeda],(o,i,t,u)=>{
      const j=i%9,k=smooth((t-.028*j)/.19)*smooth((life-t)/.32);
      o.position.set(i<9?-.7:.7,.084+.126*j,-.39);
      o.scale.set((j===0||j===8?.235:.136)*k,.114*k,.18*k);
    },{});
    batch('Golden arch',new T.BoxGeometry(),23,[0xffbd4b,0x70eeff,0xffe9a2],(o,i,t,u)=>{
      const a=i*PI/22,k=smooth((t-.152-.027*Math.min(i,22-i))/.19)*smooth((life-t)/.41);
      o.position.set(.7*cos(a),1.138+.68*sin(a),-.39);
      o.rotation.z=a;
      o.scale.set((i===11?.39:.184)*k,.085*k,.131*k);
    });
    batch('Sunrise',chip(),count(36),[0xffd660,0xffefc0,0x3ec7ff],(o,i,t,u,a,v,n)=>{
      const k=smooth((u+.11)/.27)*smooth((life-t)/.6),f=PI*(i+.5)/n;
      o.position.set(.971*cos(f),1.07+.98*sin(f),-.434);
      o.rotation.z=f-PI*.5;o.scale.set(.021*k,(.18+.246*v)*k,.032*k);
    });
  }else if(motif==='petals'){
    // Two staggered tiers unfurl from a bud to an open lotus.
    for(let h=0;h<2;h++){
      const n=7+star*2+h;
      sheet('Lotus',n*(lite?6:12),6,h?[0xaf254d,0xe55670,0xffbd9a,0xfffaba]:[0x6e1355,0xcd2678,0xf47fc3,0xffdec5],
        (pos,k,t,u,x,y,mat)=>{
          const a=tau*(Math.floor(x*n)+.5)/n+.24*h+t*.48;
          const w=(x*n%1)*2-1,open=smooth((t-.09*h)/.68);
          const m=smooth(t/.43)*smooth((life-t)/.48);
          const r=.134+(.32+.69*open-.19*h)*y*m+.049*sin(y*PI);
          const side=.303*w*sin(PI*y)**.59*m;
          const height=y*(1.23-.9*open+.21*h)+.12*w*w*sin(PI*y)+.19*y**5;
          pos.setXYZ(k,r*cos(a)-side*sin(a),.028+height*m,r*sin(a)+side*cos(a));
          mat.opacity=.78*m;
        });
    }
    batch('Rose petals',chip(),count(55),[0xff4879,0xffd26a,0xffacd1,0xd169cf],(o,i,t,u,a,v)=>{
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
