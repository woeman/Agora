import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {prepareModel,CLIP_SWAP} from './pose.js';
import {deepEyes} from './deep-eyes.js';
import {flameIt,flameTick} from './flames.js';
import {finishRank,rankSpectacle,rankPerformance} from './rank-finish.js';
import {rankForm,modelFile} from './rank-forms.js';
import {graphics} from './display.js';

// Geometry and textures belong to a single GLTF load. Sprite maps for eyes
// are shared by deepEyes and stay alive across model changes.
function dispose(root) {
  const assets=new Set();
  root.traverse(o=>{
    if(o.isInstancedMesh) assets.add(o);
    if(o.geometry && !o.isSprite) assets.add(o.geometry);
    if(o.skeleton) assets.add(o.skeleton);
    for(const m of [].concat(o.material||[])) {
      if(!o.isSprite) for(const value of Object.values(m)) if(value?.isTexture && value!==m.envMap) assets.add(value);
      assets.add(m);
    }
  });
  for (const asset of assets) asset.dispose?.();
}

export function showcase(cv,progress) {
  const quality=graphics(), loader=new GLTFLoader();
  const renderer=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:!quality.lite});
  renderer.setPixelRatio(quality.ratio);
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1,.03,30);
  const key=new T.DirectionalLight(0xffe0b4,2.55);
  key.position.set(-2.5,4.5,3.5); key.castShadow=true;
  key.shadow.mapSize.set(quality.shadow,quality.shadow);
  Object.assign(key.shadow.camera,{left:-1.65,right:1.65,top:1.65,bottom:-1.65});
  key.shadow.normalBias=.0035;
  const rim=new T.DirectionalLight(0x99dfff,1.66);rim.position.set(3,1.9,-4);
  // A broad fill keeps gilt and dark robes legible against the lit skyline.
  const fill=new T.DirectionalLight(0xffe8ce,1.08);
  fill.position.set(2,1.25,4.4);scene.add(fill);
  const turn=new T.Group();
  scene.add(turn,key,rim,new T.HemisphereLight(0xfff2e4,0x95776d,1.42));
  for(const [r,h,y,color] of [[.94,.115,-.168,0x102731],[.921,.02,-.107,0xf2bd6d],
    [.9,.055,-.075,0x1e546c],[.862,.024,-.038,0xce9349],[.818,.029,-.014,0x153c4e]]) {
    const tier=new T.Mesh(new T.CylinderGeometry(r,r+.012,h,64),
      new T.MeshStandardMaterial({color,roughness:.46,metalness:.29}));
    tier.position.y=y;tier.receiveShadow=true;scene.add(tier);
  }
  const ticks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:0xf2c579,metalness:.49}),72);
  const stamp=new T.Object3D();
  for(let i=0;i<72;i++){
    const a=i*Math.PI/36;
    stamp.position.set(Math.sin(a)*.762,.003,Math.cos(a)*.762);
    stamp.rotation.y=a; stamp.scale.set(i%6?.009:.025,.005,i%6?.039:.081);
    stamp.updateMatrix();ticks.setMatrixAt(i,stamp.matrix);
  }
  scene.add(ticks);
  let yaw=0, tilt=.19, zoom=1, drag=null, playing=false, rate=1, dirty=true;
  let life=null, currentForm=null, spell=null, spellTime=0;
  let model=null, mixer=null, action=null, clips=[], last=0, lastProgress=0;
  function reset(){yaw=0;tilt=.19;zoom=1;dirty=true}
  function resize(){
    const {width,height}=cv.parentElement.getBoundingClientRect();
    if(!width||!height)return;
    renderer.setSize(width,height,false);camera.aspect=width/height;
    camera.updateProjectionMatrix();dirty=true;
  }
  new ResizeObserver(resize).observe(cv.parentElement);resize();
  cv.onpointerdown=e=>{
    if(!e.isPrimary)return;
    drag={x:e.clientX,y:e.clientY,yaw,tilt};cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    yaw=drag.yaw+(e.clientX-drag.x)*.012;
    tilt=T.MathUtils.clamp(drag.tilt+(e.clientY-drag.y)*.006,-.06,1.05);dirty=true;
  };
  cv.onpointercancel=cv.onlostpointercapture=cv.onpointerup=()=>{drag=null};
  cv.addEventListener('wheel',e=>{
    e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.63,1.5);dirty=true;
  },{passive:false});
  function duration(){return Math.max(spell?.life||0,action.getClip().duration)}
  function tell(){if(action)progress(spell ? spellTime : action.time,duration())}
  function sampleSpell(t){
    spellTime=t;
    action.time=Math.min(t,action.getClip().duration-.00001);
    mixer.update(0);
    spell.update(t);
  }
  function loop(now){
    requestAnimationFrame(loop);
    const dt=Math.min(.06,(now-last)/1000);last=now;
    if(!model || document.hidden || (!playing&&!dirty))return;
    if(playing){
      if(spell)sampleSpell((spellTime+dt*rate)%duration());
      else mixer.update(dt*rate);
      flameTick(dt*rate,renderer.domElement.height);
      if(now-lastProgress>65){tell();lastProgress=now}
    }
    const clip=action.getClip();
    if(life)life.update(clip.name,action.time/clip.duration);
    // Hold a fixed composition for a whole take, including when scrubbing.
    let range=3.08,y=.49;
    if(currentForm?.finish){
      const {motif}=currentForm.finish;
      const attack=clip.name.startsWith('attack');
      if(spell){
        range=motif==='cedar'?4.53:4.09;
        y=motif==='cedar'?.97:.74;
      }else if(motif==='cedar' && clip.name==='taunt'){
        range=3.88;y=.79;
      }else if(motif==='petals' && clip.name==='display'){
        range=4.61;y=.92;
      }else if(motif==='gate'){
        range=attack?3.92:3.34;y=attack?.71:.64;
      }else if(motif==='petals'){
        range=attack||clip.name==='walk'?3.44:3.18;y=.61;
      }else if(motif==='gale' && ['taunt','display','salute'].includes(clip.name)){
        range=3.42;y=.63;
      }else if(motif==='cedar'||motif==='gale'){
        range=attack?(motif==='gale'?3.53:3.33):3.15;y=.56;
      }
    }
    const dist=range*zoom/Math.min(1,camera.aspect*.94);
    turn.rotation.y=yaw;
    camera.position.set(0,y+Math.sin(tilt)*dist,Math.cos(tilt)*dist);
    camera.lookAt(0,y,0);
    renderer.render(scene,camera);dirty=false;
  }
  requestAnimationFrame(loop);
  function clearSpell(){
    if(!spell)return;
    turn.remove(spell.root);
    dispose(spell.root);
    spell=null;
  }
  function clear(){
    life?.dispose();life=null;
    clearSpell();currentForm=null;
    playing=false;action=null;clips=[];
    if(!model)return;
    mixer.stopAllAction();mixer.uncacheRoot(model);
    turn.remove(model);dispose(model);
    model=mixer=null;
  }
  function choose(i){
    clearSpell();
    mixer.stopAllAction();action=mixer.clipAction(clips[i]).reset().play();
    if(currentForm?.finish && clips[i].name==='cast'){
      spell=rankSpectacle(currentForm,quality.lite);
      spell.root.scale.multiplyScalar(.72);
      turn.add(spell.root);
      sampleSpell(0);
    }
    mixer.update(0);dirty=true;tell();
  }
  async function load(id,signal,star=1,keepCamera=false){
    const form=rankForm(id,star);
    async function read(key) {
      const file=modelFile(key);
      const res=await fetch(file,{signal});
      if(!res.ok)throw Error('Model unavailable');
      return loader.parseAsync(await res.arrayBuffer(),file.slice(0,file.lastIndexOf('/')+1));
    }
    let gl, fallback=false;
    try { gl=await read(form?.key || id); }
    catch (error) {
      if(signal.aborted || !form || form.key===id) throw error;
      fallback=true;
      gl=await read(id);
    }
    if(signal.aborted){dispose(gl.scene);return null}
    const rig=prepareModel(id,gl);
    if (!fallback) finishRank(rig,form);
    const box=new T.Box3().setFromObject(rig), size=box.getSize(new T.Vector3()),centre=box.getCenter(new T.Vector3());
    const scale=fallback ? 1 : (form?.finish?.galleryScale?.[form.star-1] ?? 1);
    const k=1.15*scale/Math.max(size.y,size.x*.75,size.z*.75);
    rig.position.set(-centre.x*k,-box.min.y*k,-centre.z*k);
    rig.scale.setScalar(k);
    const idle=CLIP_SWAP[id]?.idle||'idle';
    const takes=gl.animations.filter(c=>c.duration>0 && CLIP_SWAP[id]?.[c.name]!==null);
    if(!takes.length){dispose(rig);throw Error('No takes')}
    takes.sort((a,b)=>Number(b.name===idle)-Number(a.name===idle));
    clear();currentForm=fallback?null:form;if(!keepCamera)reset();clips=takes;
    const engraved=!!currentForm?.finish;
    key.intensity=engraved?3.09:2.55;
    rim.color.setHex(engraved?0xb1d4ff:0x99dfff);
    rim.intensity=engraved?2.52:1.66;
    fill.color.setHex(engraved?0xe6e2ec:0xffe8ce);
    fill.intensity=engraved?.89:1.08;
    model=new T.Group();model.add(rig);
    model.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=o.receiveShadow=true;
      for(const m of [].concat(o.material)) {
        // A painted metal texture needs a diffuse term without an HDR environment.
        if(m.isMeshStandardMaterial && m.metalnessMap) m.metalness*=.68;
      }
    });
    if(!currentForm?.finish || id!=='pazuzu')deepEyes(id,model);
    flameIt(id,model);
    turn.add(model);mixer=new T.AnimationMixer(model);
    life=rankPerformance(model,currentForm,quality.lite);
    choose(0);resize();
    return clips.map(c=>c.name);
  }
  return {load,clear,choose,reset,play(on){playing=on},speed(n){rate=n},
    seek(f){
      if(!action)return;
      if(spell)sampleSpell(duration()*Math.min(f,.99999));
      else action.time=action.getClip().duration*Math.min(f,.99999);
      mixer.update(0);dirty=true;tell();
    }};
}
