import {footfalls,ignite} from './lamassu.js';
import {ossuaryPerformance} from './ossuary.js';
// Relics are part of the actual skin. Light them in the model cache once,
// leaving the court, ordinary models and their shared textures untouched.
import {dusk} from './bright-wings.js';
import * as T from 'three';
import {bullDust} from './last-door.js';
import {eyeColour} from './figures.js';
import {byId} from './data.js';
import {violetDominion} from './div-violet.js';
import {garudaFire} from './garuda-fire.js';
import {anzuStorm} from './anzu-storm.js';
import {sunMetal} from './sun-metal.js';

// The sea reflects a different colour at each rank. Keep that reflection
// on the scales and ice and preserve the amber eyes and throat emission.
function glacialLight(mat,star) {
  if(/aqua|amber|eye|jaws|coal|light|spark/.test(mat.name)){
    mat.emissiveIntensity=1.5;
    return;
  }
  const hue=['','.080,.135,.160','.055,.174,.219','.04,.273,.335'][star];
  const boost=/ice|claw|horn/.test(mat.name)?'1.23':/dermis/.test(mat.name)?'1.15':'.82';
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float seaRim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.67);
      float seaSky=.5+.5*dot(normal,normalize(vec3(-.6,.7,.52)));
      outgoingLight+=vec3(${hue})*(.23+.77*seaSky)*seaRim;
      outgoingLight+=diffuseColor.rgb*vec3(.82,.94,1.)*(.58+1.38*seaSky)*${boost};
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>`brine-${star}-${boost}`;
}

export function finishRank(root, form) {
  if (!form?.finish) return;
  const {star,finish}=form;
  sunMetal(root,star);
  root.traverse(mesh=>{
    const mat=mesh.material;
    if (!mesh.isMesh || !mat?.isMeshStandardMaterial) return;
    // The rank meshes have occlusion baked into vertex colour. Keep the
    // metal highlights local and preserve the darks in the recessed fields.
    if(form.id==='peri' && mat.transparent){
      mat.depthWrite=false;
      mesh.renderOrder=mat.name.endsWith('train')?2:1;
    }
    const kind=mat.name.split(' ').at(-1);
    if(finish.firstBlood){
      // Preserve the authored eye colour, light maps and translucent fins.
      mesh.frustumCulled=false;
      mat.envMapIntensity=mat.metalness>.4 ? finish.light*.78 : .78;
      if(form.id==='jormungandr')glacialLight(mat,star);
      if(form.id==='tiamat'){
        // Warm light on worn keratin, cool sea reflection at grazing angles.
        if(/aqua|coal|rift/.test(kind))mat.emissiveIntensity=1.32;
        if(/^(skin|ice|claw|rock|custom_web)$/.test(kind)){
          mat.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
              float shore=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
              float sunlit=max(dot(normal,normalize(vec3(-.58,.71,.52))),0.);
              outgoingLight+=diffuseColor.rgb*(vec3(.46,.57,.62)+sunlit*vec3(1.14,.94,.72));
              outgoingLight+=mix(vec3(.046,.097,.119),vec3(.159,.118,.064),sunlit)*shore;
              #include <opaque_fragment>`);
          };
          mat.customProgramCacheKey=()=>'tiamat-scales';
        }
      }
      if(form.id==='falak' && /keratin|skin/.test(mat.name)){
        // A narrow silver edge separates overlapping coils under blue court light.
        mat.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
            outgoingLight+=diffuseColor.rgb*vec3(.55,.49,.69)+vec3(.063,.052,.092)*edge;
            #include <opaque_fragment>`);
        };
        mat.customProgramCacheKey=()=>'falak-scales';
      }
      if(form.id==='apep'){
        // Grazing light on the ridges keeps the scale rows visible under the blue court light.
        if(/keratin|scutes|skin|horn|bronze/.test(mat.name)){
          mat.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
              float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
              float warm=.5+.5*dot(normal,normalize(vec3(-.6,.6,.53)));
              outgoingLight+=diffuseColor.rgb*vec3(1.,.84,.79)*(.49+1.1*warm);
              outgoingLight+=mix(vec3(.046,.046,.069),vec3(.15,.083,.031),warm)*edge;
              #include <opaque_fragment>`);
          };
          mat.customProgramCacheKey=()=>'apep-scales';
        }
      }
      if(mat.transparent)mat.depthWrite=false;
      return;
    }
    if(finish.sky || form.id==='manticore'){
      // The feather atlas is multiplied by vertex colour. Reusing it as
      // emission would brighten even the dark tips of the primary feathers.
      mesh.frustumCulled=false;
      mat.envMapIntensity=kind==='gold'?finish.light:.46;
      return;
    }
    if(form.id==='zahhak'){
      mat.envMapIntensity=kind==='metal' ? finish.light*.78 : kind==='skin'||kind==='hair' ? .36 : .92;
      if(mat.map && !mat.emissiveMap && mat.emissive.getHex()===0){
        mat.emissiveMap=mat.map;
        mat.emissive.setRGB(.028,.025,.023);
      }
      return;
    }
    if(form.id==='ghoul'){
      // Keep the ivory, gold and enamel distinct. Preserve the authored eye light.
      mesh.frustumCulled=false;
      mat.envMapIntensity=kind==='gold'||kind==='bronze'?finish.light:.49;
      if(kind==='silk'||kind==='skin'){
        mat.emissiveMap=mat.map;
        mat.emissive.setRGB(.019,.012,.009);
      }
      return;
    }
    const polished=kind==='metal'||kind==='pearl';
    const organic=kind==='hide'||kind==='wood';
    mat.envMapIntensity=finish.light*[0,.56,.72,.86][star]*(organic?.36:polished?.92:.66);
    if(kind==='soul'){
      mat.emissive.setHex(['kusarikku','manticore'].includes(form.id)?finish.colour:eyeColour(byId[form.id]));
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
        mat.emissive.setRGB(...(form.id==='lamassu'?[.004,.004,.005]:[.014,.015,.019])).multiplyScalar(polished?.6:1);
      }
    }
  });
}

// No state carried between frames. Seeds never consume the battle's RNG.
const {sin,cos,PI}=Math, tau=PI*2;
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>sat(x)**2*(3-2*sat(x));
const seed=i=>{const n=sin(i*85.79+2.45)*4250.493;return n-Math.floor(n)};
let falloff;
export function emberTexture(){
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

// Seven Auras. The original ranked leap lands on frame 22 at 30 fps.
// Recompute every transform from clip time so the Gallery can scrub backwards.
export const cedarTiming={impact:22/30,life:1.64};
export function cedarStomp(form,lite=false){
  const {star}=form,{impact,life}=cedarTiming,root=new T.Group(),actions=[];
  root.name='Seven Auras';
  const strength=[0,.68,.83,1][star],light=0x9eb5a4;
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
  // Fragments use individual ballistic arcs with a narrow launch window.
  batch('Sparks',chip(),count(56),[light,light,0xffe5a2],
    (o,i,t,u,a,v)=>{
      const p=sat((u-.145*seed(i+72))/(.36+v*.46));
      const h=1.24*(.18+.82*seed(i+13)), size=(.008+v*.019)*sin(PI*p)**.43;
      radial(o,a+.12*v,.19+(.47+seed(i+8)*1.03)*p,.083+4*h*p*(1-p),
        Math.atan2(1,4*h*(1-2*p)),size,size*(1.55+Math.abs(p-.5)*6));
    });
  const n=6+2*star;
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
    [0x443f38,0x594b3f,0x244541],(o,i,t,u,a,v)=>{
      const q=sat((u-.08*v)/.7);
      const k=smooth(q*5)*smooth((1-q)*2.3),h=(.14+.33*v)*k;
      radial(o,a,.57+.24*seed(i+8)+.17*k,h*.72,.29+.42*v,.166*k,h,.126*k,i*.084);
    },stone);
  batch('Split rock',new T.DodecahedronGeometry(1),count(32),[0x916344,0x443843,0xb28553,0x554335],
    (o,i,t,u,a,v)=>{
      const q=sat((u-.107*v)/(.41+.35*seed(i+5))), size=(.037+.072*v)*sin(PI*q)**.46;
      radial(o,a,.32+q*(.4+.94*seed(i+32)),.066+4*(.28+.94*v)*(.69+.31*Math.abs(cos(a)))*q*(1-q),i+8*q,size,size*1.29,size*.85,5*q);
    },stone);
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
  function update(seconds){
    const t=Math.max(0,Math.min(life,seconds));
    for(const fn of actions)fn(t,t-impact);
  }
  update(0);
  return {root,life,impact,update};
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

export function rankPerformance(root,form,lite=false){
  if(form?.id==='whitediv')return violetDominion(root,form.star,lite);
  if(form?.id==='garuda')return garudaFire(root,form.star,lite);
  if(form?.id==='anzu')return anzuStorm(root,form.star,lite);
  if(!form?.finish || form.finish.firstBlood)return null;
  if(form.id==='manticore')return ossuaryPerformance(root,form,lite);
  if(form.id==='kusarikku')return bullDust(root,form,lite);
  const id=form.id,wick=root.getObjectByName(id+'Wick');
  const head=root.getObjectByName('head'),sk=wick?.skeleton;
  if(!sk || !wick.userData.embers || !sk.bones.includes(head))return null;
  const {star}=form, group=new T.Group(),stamp=new T.Object3D(), jobs=[];
  const sprites=[],colour=eyeColour(byId[id]);
  const lid=id==='kraken'?root.getObjectByName('krakenTideSkin'+star):null;
  const narrow=lid?.morphTargetDictionary?.Narrow;
  const glow={transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending};
  for(const {center,width} of wick.userData.embers){
    const sprite=new T.Sprite(new T.SpriteMaterial({...glow,map:emberTexture(),color:colour}));
    sprite.position.fromArray(center).applyMatrix4(wick.bindMatrix).applyMatrix4(sk.boneInverses[sk.bones.indexOf(head)]);
    sprite.scale.setScalar(width*(id==='peri'?2.4:id==='lamassu'?1.97:id==='kraken'?3.4:5.4));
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
  // Materials are cloned per actor. Reusing a cached GLB must never light every Peri at once.
  const solar=id==='lamassu'?ignite(root):null;
  if(solar){
    footfalls(root.children[0],batch,emberTexture,lite);
    jobs.push(solar.update);
  }
  const castMats=[];
  if(id==='peri'){
    root.traverse(mesh=>{
      if(!mesh.isSkinnedMesh||!mesh.material?.isMeshStandardMaterial)return;
      const base=mesh.material,personal=base.clone();mesh.material=personal;
      const membrane=base.name==='Peri moonwing';
      const fabric=['Peri brocade','Peri vestment','Peri train'].includes(base.name);
      castMats.push({mesh,base,personal,membrane,fabric});
    });
    jobs.push((clip,p)=>{
      const {shadow,burst,needle}=dusk(clip==='cast'?p*1.2:0);
      for(const {base,personal,membrane,fabric} of castMats){
        personal.color.copy(base.color).multiplyScalar(1-shadow*(membrane?.6:fabric?.51:.3));
        personal.emissive.copy(base.emissive);
        personal.envMapIntensity=base.envMapIntensity*(1-.39*shadow+.14*burst);
        personal.emissiveIntensity=base.emissiveIntensity*(1-.64*shadow);
        if(membrane){
          const v=(.82*burst+2.2*needle)*(.53+.16*star);
          personal.emissive.r+=v*.111;
          personal.emissive.g+=v*.187;
          personal.emissive.b+=v*.28;
        }else if(base.name==='peri metal'){
          personal.emissive.setRGB(.049*needle,.042*needle,.031*needle);
        }
      }
      if(clip==='cast')for(const sprite of sprites)sprite.material.opacity=.09+.19*needle;
    });
  }
  if(id==='peri' && star===3){
    const midpoint=sprites[0].position.clone().lerp(sprites[1].position,.5),focus=new T.Vector3();
    jobs.push(()=>{
      head.localToWorld(focus.copy(midpoint));
      root.worldToLocal(focus);
      group.position.set(focus.x,focus.y-.93,focus.z-.16);
    });
    // The idle companions fade completely during Bright Wings.
    batch('Swallowtails',facets(butterfly),10,{vertexColors:true,side:T.DoubleSide,toneMapped:false},(o,i,name,t)=>{
      if(name==='cast')return false;
      const j=i>>1,s=i%2?1:-1,a=tau*(t+j/5),flap=sin((6+j%3)*tau*t+2.14*j);
      o.position.set(.63*cos(a),.55+.32*sin(a*2+j)+.08*sin(3*a),.48*sin(a));
      o.rotation.set(.34*sin(2*a),s*(.56+.77*flap)+(s<0?PI:0),.55*cos(a),'ZXY');
      o.scale.setScalar(.038+.012*sin(j+2));
      return true;
    });
  }
  function update(name,t){
    const fire=name==='cast'||name==='taunt'||name.startsWith('attack');
    const pulse=.29+.046*star+.058*sin(9*tau*t)+.041*sin(13*tau*t)+.34*fire*sin(PI*t)**2;
    const closed=sat(lid?.morphTargetInfluences?.[narrow]??0);
    for(const sprite of sprites){
      sprite.material.opacity=pulse*(1-smooth(closed/.93));
      if(lid)sprite.scale.y=sprite.scale.x*(.77-.67*closed);
    }
    for(const job of jobs)job(name,t);
  }
  update('idle',0);
  return {update,dispose(){
    solar?.dispose();
    for(const {mesh,base,personal} of castMats){
      if(mesh.material===personal)mesh.material=base;
      personal.dispose();
    }
    for(const s of sprites){s.removeFromParent();s.material.dispose()}
    for(const mesh of group.children){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()}
    group.removeFromParent();
  }};
}

// For the remaining roster, keep each copy's lighting local. Shared rig
// materials also serve opponents, ordinary boards and the one-star model.
export function rankMetal(root,star){
  if(star<2)return;
  const materials=new Map();
  root.traverse(mesh=>{
    const base=mesh.material;
    if(!mesh.isMesh || !base?.isMeshStandardMaterial)return;
    if(!materials.has(base)){
      const mat=base.clone();
      const tint=star===3?'vec3(1.0,0.47,0.12) * 0.43':'vec3(0.38,0.71,1.0) * 0.24';
      mat.onBeforeCompile=function(shader,renderer){
        base.onBeforeCompile.call(this,shader,renderer);
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
          'outgoingLight += '+tint+' * pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0);\n#include <opaque_fragment>');
      };
      mat.customProgramCacheKey=()=>base.customProgramCacheKey()+'-night-'+star;
      materials.set(base,mat);
    }
    mesh.material=materials.get(base);
  });
  sunMetal(root,star);
  for(const m of materials.values())m.envMapIntensity=star===3?2.1:1.45;
  return {dispose(){for(const m of materials.values())m.dispose()}};
}
