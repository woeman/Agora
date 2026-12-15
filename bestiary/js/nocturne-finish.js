// Relics are part of the actual skin. Light them in the model cache once,
// leaving the court, ordinary models and their shared textures untouched.
import * as T from 'three';
import {bullDust} from './last-door.js';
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
      mat.emissive.setHex(form.id==='kusarikku'?finish.colour:eyeColour(byId[form.id]));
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

// No state carried between frames. Seeds never consume the battle's RNG.
const {sin,cos,PI}=Math, tau=PI*2;
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>sat(x)**2*(3-2*sat(x));
const seed=i=>{const n=sin(i*85.79+2.45)*4250.493;return n-Math.floor(n)};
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
    const closed=sat(lid?.morphTargetInfluences?.[narrow]??0);
    for(const sprite of sprites){
      sprite.material.opacity=pulse*(1-smooth(closed/.93));
      if(lid)sprite.scale.y=sprite.scale.x*(.77-.67*closed);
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
