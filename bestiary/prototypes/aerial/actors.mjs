// The rig and every source clip belong to the game. Only this in-memory
// performance is posed here. Each pose can be sampled directly on a seek.
import * as T from 'three';
import {GLTFLoader} from '../../js/vendor/addons/loaders/GLTFLoader.js';
import {prepareProwl} from './prowl.mjs';
import {preparePlumage} from './plumage.mjs';
import {nightForm} from '../../js/nocturne-ranks.js';
import {rankForm,modelFile} from '../../js/rank-forms.js';
import {prepareModel} from '../../js/pose.js';
import {jinnMotion,prepareJinn} from '../../js/jinn.js';
import {skyFire} from '../../js/sky-fire.js';
import {champions,clamp,fade,mix} from './trials.mjs';

const loader=new GLTFLoader();
const scale={roc:.63,huma:.94,simurgh:1.31,pazuzu:1.04,anzu:.88,garuda:.89,
             peri:.97,ghoul:.84,ifrit:1.65,fafnir:.97,mushussu:1.16,manticore:.98};
const V=T.Vector3;
const rot=new T.Quaternion();

// A few joints of the small Pazuzu are offset from the visible skin.
// Pose about the attachment on the skin. Store markers separately so
// the authored hierarchy and the shared animation clips stay untouched.
const pivots=new WeakMap();
function rememberPivot(model,bone,x,y,z){
  if(!bone)return;
  const world=model.localToWorld(new V(x,y,z));
  pivots.set(bone,{
    local:bone.worldToLocal(world.clone()),
    parent:bone.parent.worldToLocal(world)
  });
}
function anchor(bone){
  const p=pivots.get(bone);
  if(p)bone.position.copy(p.parent).sub(p.local.clone().multiply(bone.scale).applyQuaternion(bone.quaternion));
}

function footshade(map){
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,toneMapped:false,color:0x020308
  }));
  mesh.rotation.x=-Math.PI/2;
  return mesh;
}
export function haloMap(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[.18,.77],[.5,.24],[.86,.026],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(c);
}

// Huma's breast, quills and train share a single vertex-painted surface.
// Map the existing brushwork to antique gold and warm ivory in linear
// light. Keep the ink-dark shaft markings and the bright vane edges.
function giltPlumage(mesh){
  const m=mesh.material,paint=mesh.geometry.getAttribute('color');
  const silk=m.name==='Sunlit silk';
  m.metalness=silk?.025:.32;
  m.roughness=silk?.88:.62;
  m.emissive.setHex(silk?0x181001:0xbb7721);
  if(!paint)return;
  for(let i=0;i<paint.count;i++){
    const r=paint.getX(i),g=paint.getY(i),b=paint.getZ(i);
    const light=(.24*r+.62*g+.14*b)**1.48;
    const ivory=silk?fade(b-g,-.41,-.05):0;
    paint.setXYZ(i,.009+light*mix(.84,.79,ivory),
      .008+light*mix(.53,.755,ivory),.008+light*mix(.18,.67,ivory));
  }
}

// Blend on the actual skin after tone mapping, so a dark hide and a
// luminous crest both flash ivory. Leave additive eye and trail FX alone.
// Install once, preserving the existing fire and plumage shader hooks.
function prepareImpact(model){
  const flash={value:0},materials=new Set();
  model.traverse(o=>{
    if(o.isMesh&&o.material.isMeshStandardMaterial)materials.add(o.material);
  });
  for(const m of materials){
    const before=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-battle-flash';
    m.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      shader.uniforms.hitFlash=flash;
      shader.fragmentShader='uniform float hitFlash;\n'+shader.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        `#include <tonemapping_fragment>
        float sheen=.31+.69*sqrt(max(0.,dot(gl_FragColor.rgb,vec3(.24,.65,.11))));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.96,.875)*sheen,.87*hitFlash);`);
    };
  }
  return flash;
}

export async function actor(name,shadeMap,rank,battle=false){
  const [id,original]=champions[name],star=rank??original;
  const gilt=battle&&id==='huma';
  const form=rankForm(id,star)??nightForm(id,star);
  const path=modelFile(form?.key??id);
  const gl=globalThis.readArenaGLB?
    await loader.parseAsync(await globalThis.readArenaGLB(path),''):
    await loader.loadAsync(new URL('../../'+path,import.meta.url).href);
  const model=prepareModel(id,gl,form),root=new T.Group(),body=new T.Group(),base=new T.Group();
  const group=new T.Group(),shadow=footshade(shadeMap);
  group.add(root,shadow);root.add(body);body.add(base);base.add(model);
  let clips=gl.animations,fire;
  if(id==='ifrit'){
    const fx=prepareJinn(model,form,clips);
    fire=jinnMotion(model,fx);
    clips=fx.actions;
    model.scale.multiplyScalar(scale[id]);model.position.multiplyScalar(scale[id]);
  }else{
    const y=new T.Box3().setFromObject(model).min.y;
    model.scale.setScalar(scale[id]);
    model.position.y=-(id==='fafnir'?-.955:y)*scale[id];
  }
  // Pitch about the rib cage. Keep feet, rather than a long tail, over the root.
  const pivot=id==='huma'?1.03:.68;
  base.position.y=-pivot;body.position.y=pivot;
  const bones={},wings=[],plumes=[],saved=[];
  model.traverse(o=>{
    if(o.isMesh){
      o.frustumCulled=false;
      const m=o.material;
      if(m.transparent){m.depthWrite=false;o.renderOrder=/train/.test(m.name)?2:1}
      if(m.metalness>.42)m.metalness*=.65;
      if(gilt)giltPlumage(o);
      if(id==='mushussu')m.color.multiplyScalar(1.45);
      if(m.map && m.map===m.roughnessMap)m.roughnessMap=null;
    }
    if(!o.isBone)return;
    bones[o.name]=o;
    const w=/^wing_([LR])_0?([1-4])$/.exec(o.name);
    if(w)wings.push({bone:o,side:w[1]==='L'?1:-1,i:+w[2]});
    const plume=id==='huma'&&/^(tail0|train_[1-5]_0)$/.test(o.name);
    if(plume)plumes.push(o);
    saved.push([o,o.quaternion.clone(),o.position.clone()]);
  });
  if(id==='pazuzu'){
    for(const side of ['L','R']){
      const sign=side==='L'?1:-1;
      rememberPivot(model,bones['wing_'+side+'_01'],.105*sign,.218,-.056);
      rememberPivot(model,bones['wing_'+side+'_02'],.229*sign,.261,-.327);
      rememberPivot(model,bones['arm_'+side+'_01'],.214*sign,.14,.154);
      rememberPivot(model,bones['arm_'+side+'_02'],.295*sign,-.257,.118);
      rememberPivot(model,bones['hand_'+side],.304*sign,-.745,.554);
    }
  }
  const plumage=preparePlumage(model,bones,id,wings);
  const beast=id==='manticore'||id==='mushussu';
  const prowl=beast?prepareProwl(model,bones,id):null;
  // Keep the gaze pass alone. The third-rank wing shader and rain
  // otherwise reintroduce violet light over the painted surface.
  const eyes=skyFire(model,id,gilt?Math.min(star,2):star,innerWidth<720);
  if(gilt&&eyes){
    const glow=bones.head.getObjectByName('Living irises').material.uniforms;
    glow.colour.value.set(1,.59,.19);
    glow.height.value*=.74;
  }
  const flash=battle?prepareImpact(model):null;
  const mixer=new T.AnimationMixer(model);
  const actions={};
  for(const clip of clips){
    const a=mixer.clipAction(clip);
    a.play();a.paused=true;a.weight=0;
    actions[clip.name]=a;
  }
  let lastTime=0;
  function pose(u,ms,mode){
    const t=ms/1000;
    if(flash)flash.value=mode==='battle'?clamp(u.hitFlash??0):0;
    // Restore the mixer pose before applying a new sample. Never
    // accumulate the last frame's neck, foot, grip or wing corrections.
    for(const [node,q,p] of saved){
      node.quaternion.copy(q);
      node.position.copy(p);
    }
    const f=clamp((ms-u.start)/Math.max(1,u.duration));
    let active=actions[u.clip],k=u.duration?fade(f,0,.18)*(1-fade(f,.68,1)):0;
    if(!active)k=0;
    for(const a of Object.values(actions))a.weight=0;
    const idle=actions.idle;
    idle.time=t%idle.getClip().duration;
    // Drive the gait by distance so a backstep reverses foot placement
    // and the stride speeds up during the dash.
    const run=(beast||mode==="battle"&&(u.role==="ground"||u.role==="hybrid"))&&actions.walk?u.run:0;
    if(run){
      actions.walk.time=((u.stride%1+1)%1)*actions.walk.getClip().duration;
      actions.walk.weight=(1-k)*run;
    }
    idle.weight=(1-k)*(1-run);
    if(active && k){active.weight=k;active.time=active.getClip().duration*f}
    mixer.update(0);
    fire?.seek(t);
    for(const [node,q,p] of saved){q.copy(node.quaternion);p.copy(node.position)}
    // Huma's root is at the end of the long train, below her feet.
    // Put her weight on her talons and sweep the train back as she lands.
    const train=id==='huma'?mix(.655,.50,fade(u.height,0,1.22))*(1-u.crouch):0;
    root.position.set(u.x,u.height+u.arc-train*root.scale.y,u.z);
    root.rotation.y=u.yaw;
    body.rotation.set(u.pitch,0,u.bank,'YXZ');
    body.scale.y=1-u.crouch;
    body.position.y=pivot*body.scale.y;
    body.position.z=0;
    if(u.role==='pure'){
      const air=fade(u.height,0,.8);
      if(plumes.length){
        const axis=new V(1,0,0).applyQuaternion(bones.body.quaternion.clone().invert());
        for(const plume of plumes)plume.rotateOnWorldAxis(axis,1.02*(1-air));
      }
      plumage(u,ms);
    }else if(beast){
      prowl(u,ms);
      if(u.flip>0){
        // The leg solver works in the animal's upright frame. Rotate the
        // whole tucked pose about its ribs afterwards. The angular speed
        // peaks when the limbs are closest to the axis of rotation.
        const phase=u.flip*2*Math.PI;
        const roll=phase-.62*Math.sin(phase);
        const centre=id==='mushussu'?.24:.04;
        body.rotation.x+=roll;
        body.position.y+=centre*Math.sin(roll);
        body.position.z=centre*(1-Math.cos(roll));
      }
    }else if(u.role==='hybrid'){
      for(const {bone,side,i} of wings){
        const lift=Math.max(u.leap,u.hold);
        bone.rotateZ(side*(u.crouch*1.25-.52*lift)/i);
        bone.rotateY(side*(.1-.24*lift)/i);
      }
      if(id==='pazuzu'){
        for(const [bone] of saved)anchor(bone);
      }
      bones.spine_01?.rotateX(u.crouch*.92-u.leap*.14);
      bones.jaw?.rotateX(.26*u.leap);
    }else if(id==='peri'){
      // The train follows a turn. The root never bobs off the floor.
      bones.spine_01?.rotateY(-.32);
      for(const {bone,side,i} of wings)bone.rotateZ(side*(.09*Math.sin(3.7*t-i*.51))/i);
    }
    shadow.position.set(u.x-.07*u.height,.012,u.z-.055*u.height);
    shadow.material.opacity=.92/(1+1.42*u.height+1.85*u.arc);
    const footprint=battle&&u.role!=='pure'?root.scale.y:1;
    const w=((id==='peri'?1.24:id==='fafnir'?2.35:1.79)+u.height*.5)*footprint;
    shadow.scale.set(w,beast?w*(1.1+.21*u.pounce):w*.82,1);
    if(beast)shadow.rotation.z=u.yaw;
    root.updateMatrixWorld(true);
    eyes?.update(t-lastTime);lastTime=t;
  }
  function dispose(){
    eyes?.dispose();fire?.dispose();mixer.stopAllAction();mixer.uncacheRoot(model);
    const resources=new Set();
    model.traverse(o=>{
      if(!o.isMesh)return;
      resources.add(o.geometry);resources.add(o.material);
      if(o.skeleton)resources.add(o.skeleton);
      for(const key of Object.keys(o.material))if(o.material[key]?.isTexture)resources.add(o.material[key]);
    });
    for(const r of resources){r.dispose();if(r.isTexture)r.image?.close?.()}
    shadow.geometry.dispose();shadow.material.dispose();group.removeFromParent();
  }
  return {id,name,group,root,shadow,bones,pose,dispose};
}

// Two-link, presentation-only IK. First aim the upper arm towards a
// bent elbow, then align the forearm with the moving talon. The root
// never gets pulled out of its trajectory to make a missed grab connect.
const pos=node=>node.localToWorld(pivots.get(node)?.local.clone()??new V());
function align(bone,tip,target,weight){
  const base=pos(bone),from=pos(tip).sub(base).normalize(),to=target.clone().sub(base).normalize();
  const q=bone.parent.getWorldQuaternion(new T.Quaternion());
  rot.setFromUnitVectors(from,to).multiply(q).premultiply(q.invert()).multiply(bone.quaternion);
  bone.quaternion.slerp(rot,weight);
  anchor(bone);
  bone.updateWorldMatrix(true,true);
}
export function reachFor(fighter,flier,amount){
  if(!amount)return;
  for(const side of ['L','R']){
    const other=side==='L'?'R':'L';
    const arm=fighter.bones['arm_'+side+'_01']||fighter.bones['arm_'+side];
    const elbow=fighter.bones['arm_'+side+'_02'],hand=fighter.bones['hand_'+side];
    const target=flier.bones['talon_'+other];
    if(!arm||!hand||!target)continue;
    const goal=pos(target),origin=pos(arm),line=goal.clone().sub(origin);
    if(!elbow){align(arm,hand,goal,amount*.64);continue}
    const e=pos(elbow),l1=e.distanceTo(origin),l2=e.distanceTo(pos(hand));
    const dist=Math.min(l1+l2-.001,Math.max(Math.abs(l1-l2)+.001,line.length()));
    const parallel=(l1*l1-l2*l2+dist*dist)/(2*dist);
    line.normalize();
    const bend=new V(side==='L'?1:-1,-.7,-.27).applyQuaternion(fighter.root.quaternion);
    bend.addScaledVector(line,-line.dot(bend)).normalize();
    const desired=origin.addScaledVector(line,parallel).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-parallel*parallel)));
    align(arm,elbow,desired,amount);
    align(elbow,hand,goal,amount);
  }
}
