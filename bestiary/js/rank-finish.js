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
      if(finish.motif==='tide' && (kind==='hide'||kind==='silk')){
        mat.roughness=.62;mat.metalness=.037;
      }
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

export function rankSpectacle(form,lite=false,target=null){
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
  const earth=motif==='cedar', surf=motif==='tide', rock=earth||motif==='dust';
  if(!surf){
    const ring=new T.RingGeometry(.974,1,lite?42:88);
    ring.rotateX(-PI/2);
    batch('Pressure waves',ring,star+1,[light,0xffefcc],(o,i,t,u)=>{
      const a=i===0?1-sat(t/impact):sat((u-.058*(i-1))/.55);
      const r=i===0?.77*a:.19+1.28*(1-(1-a)**2);
      const w=r*Number(a>0 && a<1);
      o.position.set(0,.048+.014*i,0);o.rotation.y=a;o.scale.set(w,1,w);
    },{...glow,opacity:.36,side:T.DoubleSide});
    // Fragments use individual ballistic arcs with a narrow launch window.
    batch('Sparks',chip(),count(56),
      [light,light,0xffe5a2],
      (o,i,t,u,a,v)=>{
        const p=sat((u-.145*seed(i+72))/(.36+v*.46));
        const h=1.24*(.18+.82*seed(i+13)), size=(.008+v*.019)*sin(PI*p)**.43;
        radial(o,a+.12*v,.19+(.47+seed(i+8)*1.03)*p,.083+4*h*p*(1-p),
          Math.atan2(1,4*h*(1-2*p)),size,size*(1.55+Math.abs(p-.5)*6));
      });
  }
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
    // One local space for the arm, its contact patch and the falling sheet.
    // Local coordinates also let the gallery scrub backwards with no trails.
    const focus=target||new T.Vector3(.51,0,.54);
    const sea=new T.Color(0x0b202d),glass=new T.Color(0x307681),froth=new T.Color(0xe1e8de);
    const tint=new T.Color(), origin=new T.Vector3();
    actions.push((t,u)=>origin.copy(focus).multiplyScalar(1-.43*smooth(u/.76)));
    function surface(name,cols,rows,fn,roughness=.24){
      const g=new T.BufferGeometry(),tri=[],n=(cols+1)*(rows+1);
      const p=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
      const c=new T.BufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);
      for(let j=1;j<=rows;j++)for(let i=1;i<=cols;i++){
        const k=j*(cols+1)+i;
        tri.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
      }
      g.setIndex(tri);g.setAttribute('position',p);g.setAttribute('color',c);
      const mat=new T.MeshStandardMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
        vertexColors:true,roughness,metalness:.07});
      mat.forceSinglePass=true;
      const mesh=new T.Mesh(g,mat);
      mesh.name=name;mesh.frustumCulled=false;root.add(mesh);
      actions.push((t,u)=>{
        for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
          const k=j*(cols+1)+i;
          const alpha=fn(p,k,t,u,tau*i/cols,j/rows);
          c.setXYZW(k,tint.r,tint.g,tint.b,sat(alpha));
        }
        p.needsUpdate=c.needsUpdate=true;g.computeVertexNormals();
      });
    }
    // Inward spiral before contact. The patch then flattens out and recedes.
    surface('Undertow',lite?56:104,lite?8:14,(p,k,t,u,a,y)=>{
      const draw=smooth(t/.293),out=smooth(u/.61),fade=smooth((life-t)/.57);
      const phase=a+4.6*t+3.8*y;
      const streak=sin(4*phase)+.53*cos(7*phase+4*y)+.34*sin(13*a+11*t-y*6);
      const lace=smooth((streak-.69)*1.42),swell=sin(PI*y);
      const radius=(.016+(.41+.486*draw+.41*out)*y)*(.94+.077*sin(3*a+7*y)+.031*streak);
      const h=.038+(.063+.034*streak+.093*(1-out))*draw*swell*fade;
      p.setXYZ(k,origin.x+radius*cos(a),h,origin.z+radius*sin(a));
      tint.copy(sea).lerp(glass,.18+.33*y).lerp(froth,lace*swell*(.27+.44*out));
      return .85*fade*draw*(1-smooth((y-.67)*3));
    });
    // A non-uniform breaking front. Each sector releases at a different
    // instant. The thinnest sections split, leaving clear gaps in the lip.
    // Break highest on the flanks, leaving an opening through the middle.
    const flank=a=>.32+.68*smooth((Math.abs(cos(a))-.24)*1.66);
    const crest=(a,x)=>.5+.26*sin(3*a-.65)+.205*sin(7*a+1.8*x)+.109*cos(13*a-1.64*x)+.062*sin(27*a+4*x);
    surface('Breaking wave',lite?108:212,lite?11:19,(pos,k,t,u,a,y)=>{
      const q=sat((u-.041*sin(a*3)-.017*cos(7*a))/.87);
      const lift=smooth(4.55*q)*(1-smooth((q-.235)*1.47));
      const roll=smooth((q-.162)*2.45),c=crest(a,q);
      const grain=sin(29*a+5*y-4*q)*cos(13*a-9*y+5*q)+.42*sin(51*a-y*7);
      const bulk=(.24+1.31*sat(c)+.089*grain)*lift*flank(a+.31);
      const tip=y**5,back=sin(PI*y),angle=a+.23*y+.28*q;
      const radius=.084+.811*q+.273*y+.34*tip*(.69+.75*roll)+.146*c-.123*back+.027*grain*y+.057*sin(15*a-7*y)*y*y;
      const h=.045+bulk*(y+.13*back-.43*tip*roll)+.115*grain*tip*lift;
      pos.setXYZ(k,origin.x+radius*cos(angle),Math.max(.032,h),origin.z+radius*sin(angle));
      const veins=sin(67*a-3.1*y+grain)+.56*cos(37*a+1.92*y+1.4*grain);
      const foam=smooth((y-.859+grain*.128+.074*veins)*6.1);
      tint.copy(sea).lerp(glass,.07+.56*y+.08*grain).lerp(froth,foam*(.49+.18*grain)+.13*smooth(veins-.21)*y);
      const holes=smooth(2.72*(c+.379+.34*grain+.14*veins-.658*y*y-.28*roll));
      return smooth(12*q)*smooth((1-q)*3.52)*holes*(.31+.31*foam+.094*back);
    });
    const spray={transparent:true,depthWrite:false,opacity:.84};
    batch('Sea spray',new T.SphereGeometry(1,5,3),count(328),
      [0xf1eee1,0x94b4bd,0x5e96a6,0xbad3d2],(o,i,t,u,theta,v)=>{
        const a=theta+.17*seed(i+53), c=sat(crest(a,.26));
        const q=sat((u-.048-.21*seed(i+83))/(.31+.38*seed(i+12)+.22*c));
        const altitude=(.37+1.38*c)*(.46+.65*v)*(.47+.53*flank(a+.31));
        const radius=.31+.15*c+q*(.39+1.01*seed(i+7));
        const scale=(.0024+.009*seed(i+74)**3)*smooth(q*11)*smooth((1-q)*6);
        radial(o,a+.29+.17*q,radius,.055+4*altitude*q*(1-q),
          Math.atan2(1,4*altitude*(1-2*q)),scale,scale*(1.07+5.1*Math.abs(q-.5)));
        o.position.add(origin);
      },spray);
    batch('Torn foam',new T.SphereGeometry(1,5,3),count(124),
      [0xb4ccc8,0xc8d7cc,0xf9f5df],(o,i,t,u,theta,v)=>{
        const q=sat((u-.041*sin(theta*3)-.017*cos(7*theta))/.87),c=crest(theta,q);
        const lift=smooth(4.55*q)*(1-smooth((q-.235)*1.47)),roll=smooth((q-.162)*2.45);
        const height=(.24+1.31*sat(c))*lift*flank(theta+.31);
        const radius=.357+.811*q+.42*(.59+.93*roll)+.146*c+v*.154;
        const scale=(.003+.011*seed(i+40))*smooth((c-.1)*3)*lift;
        radial(o,theta+.23+.28*q,radius,.044+height*(1-.43*roll)+.136*v*lift,
          .71+roll,scale*1.45,scale,scale*2.13);
        o.position.add(origin);
      },spray);
    // The battle supplies a moving victim in local coordinates. Continue
    // the outermost arm to their tile and tighten its tip around them.
    if(target){
      const axis=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(0,1,0);
      const point=new T.Vector3(),next=new T.Vector3(),normal=new T.Vector3(),side=new T.Vector3();
      const ink=new T.Color([0,0x784436,0x4b4742,0x3c393d][star]),rim=new T.Color(0xb88465);
      function line(out,y,t){
        const q=smooth(t/.34),haul=smooth((t-.796)/.259);
        const reach=q*(1-haul),curl=smooth((y-.59)*2.44);
        const angle=curl*5.81+.6*haul;
        out.copy(target).multiplyScalar(reach*smooth(y*1.4))
          .addScaledVector(right,(sin(y*7)*.13+sin(angle)*.32)*q)
          .addScaledVector(axis,-cos(angle)*.31*curl);
        out.y=.14+.25*sin(PI*y)*reach+(.18+.59*curl)*reach-.12*haul;
        return out;
      }
      function section(y,t){
        axis.copy(target).setY(0).normalize();
        if(axis.lengthSq()<.001)axis.set(0,0,1);
        right.crossVectors(up,axis);
        line(point,y,t);line(next,y+.001,t).sub(point).normalize();
        side.crossVectors(next,up);
        if(side.lengthSq()<1e-8)side.copy(right);
        side.normalize();normal.crossVectors(side,next).normalize();
        return (.006+.118*(1-y**1.44))*smooth(t/.162)*smooth((1.053-t)/.32);
      }
      // Continue the same flattened sucker bed and raised lateral folds
      // into the extension that spans the distance to the captured unit.
      surface('Coiling arm',lite?12:18,lite?40:64,(p,k,t,u,a,y)=>{
        const c=cos(a),s=sin(a),ridge=cos(6*a+.93*sin(y*9)+4*y);
        const edge=Math.exp(-47*(c-.52)**2);
        const w=section(y,t)*(1+.072*ridge+.084*edge+.033*sin(32*y+3*s));
        point.addScaledVector(normal,w*c*(1-.31*Math.max(0,c)**1.74))
          .addScaledVector(side,w*s*(.83+.22*c));
        p.setXYZ(k,point.x,point.y,point.z);
        tint.copy(ink).lerp(rim,.071+.152*smooth((c-.66)*3)+.053*ridge+.126*edge);
        return smooth(t/.066)*smooth((1.053-t)/.33);
      },.37);
      const front=new T.Vector3(0,0,1);
      batch('Cups',new T.TorusGeometry(1,.315,4,7),lite?30:54,[0x907055,0x855d46],(o,i,t,u,a,v,n)=>{
        const y=.133+.836*(Math.floor(i/2)+(i%2)*.35)/(n/2),w=section(y,t);
        normal.addScaledVector(side,i%2?.47:-.47).normalize();
        o.position.copy(point).addScaledVector(normal,.799*w);
        o.quaternion.setFromUnitVectors(front,normal);
        o.scale.setScalar(Math.max(.00001,.192*w));
      },{flatShading:true,roughness:.61});
    }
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

export function rankCast(board,unit,form,lite=false,victim=null){
  if(board.still||!form?.finish||unit.modelKey!==form.key)return;
  const target=form.finish.motif==='tide' && victim?.g ? new T.Vector3() : null;
  const {root:m,life,impact,update}=rankSpectacle(form,lite,target);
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
    if(target && seconds<=1.053)target.subVectors(victim.g.position,m.position).setY(0).divideScalar(m.scale.x);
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
  const lids=id==='kraken'?root.getObjectByName('krakenTideSkin'+star):null;
  const narrow=lids?.morphTargetDictionary?.Narrow;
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
    // The light sits just in front of the lens. Read the actual lid position
    // so scrubbing, attack blends and the final blink all close over the fire.
    const closed=sat(lids?.morphTargetInfluences?.[narrow]??0);
    for(const sprite of sprites){
      sprite.material.opacity=pulse*(1-smooth(closed/.93));
      if(lids)sprite.scale.y=sprite.scale.x*(.77-.67*closed);
    }
    for(const job of jobs)job(name,t);
  }
  update('idle',0);
  return {update,dispose(){
    for(const s of sprites){s.removeFromParent();s.material.dispose()}
    for(const mesh of group.children){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()}
    group.removeFromParent();
  }};
}
