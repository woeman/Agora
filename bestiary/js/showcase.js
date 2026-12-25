import {podiums} from './podiums.js';
import {HALLS} from './halls.js';
import {homeOf} from './regions.js';
import {seaGallery} from './tiamat-sea.js';
import {falakVoid} from './falak-void.js';
import {apepSun} from './apep-eclipse.js';
import {nasnasGallery} from './nasnas-gallery.js';
import {prepareJinn,jinnMotion} from './jinn.js';
import {hoardFire} from './hoard-fire.js';
import {winter} from './damavand.js';
import {skyFire} from './sky-fire.js';
import {wingLife} from './bright-wings.js';
import {combatLayer} from './combat-layer.js';
import {finishRank,rankPerformance} from './nocturne-finish.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {prepareModel,placeFirstBlood,CLIP_SWAP} from './pose.js';
import {deepEyes} from './deep-eyes.js';
import {flameIt,flameTick} from './flames.js';
import {rankForm,modelFile} from './rank-forms.js';
import {graphics} from './display.js';

// Geometry and textures belong to a single GLTF load. Sprite maps for eyes
// are shared by deepEyes and stay alive across model changes.
function dispose(root,rigReleased=false) {
  const assets=new Set();
  root.traverse(o=>{
    if(o.geometry && !o.isSprite) assets.add(o.geometry);
    if(o.skeleton && !rigReleased) assets.add(o.skeleton);
    for(const m of [].concat(o.material||[])) {
      if(!o.isSprite) for(const value of Object.values(m)) if(value?.isTexture) assets.add(value);
      if(!rigReleased) assets.add(m);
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
  const stand=podiums(scene);
  let yaw=0, tilt=.19, zoom=1, drag=null, playing=false, rate=1, dirty=true;
  let model=null, mixer=null, action=null, clips=[], last=0, lastProgress=0;
  // Each Falak rank has a different profile. Preserve manual orbit adjustments on rank changes.
  const falakYaw=[.733,-.593,-.105],falakTilt=[.296,.209,.157];
  function reset(){
    if(profile?.id==='ghoul'){yaw=.06;tilt=.105;zoom=1;dirty=true;return}
    if(profile?.id==='tiamat'||profile?.id==='falak'){
      yaw=0;tilt=.19;zoom=1;dirty=true;return;
    }
    if(profile?.id==='apep'){
      const i=profile.star-1;
      yaw=[.35,.18,.08][i];tilt=[.37,.19,.145][i];zoom=1;dirty=true;return;
    }
    if(profile?.finish.firstBlood){
      yaw=profile.id==='jormungandr'?0:profile.id==='anzu'?-.22:profile.id==='whitediv'?.13:profile.id==='garuda'?-.34:profile.id==='bahamut'?-1.025:profile.id==='karkadann'?-.93:-.84;
      tilt=.145;zoom=1;dirty=true;return;
    }
    if(profile?.finish.jinn){yaw=.08;tilt=.13;zoom=1;dirty=true;return}
    if(profile?.finish.sky){yaw=.1;tilt=.143;zoom=1;dirty=true;return}
    const id=profile?.id;
    yaw=id==='fafnir'?.68:id==='zahhak'?-.07:id==='peri'?.156:id==='lamassu'?[0,1.036,.924,.271][profile.star]:
      id==='manticore'?-.67:id==='kusarikku'?.88:id==='kraken'?.29:!id||id==='nasnas'?0:.46;
    tilt=id==='kraken'?.35:['peri','zahhak','nasnas'].includes(id)?.105:.19;
    zoom=1;dirty=true;
  }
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
  function tell(){if(action)progress(action.time,action.getClip().duration)}
  let life=null,layer=null,profile=null,split=null,mirror=null,fire=null,elements=null;
  function loop(now){
    requestAnimationFrame(loop);
    const dt=Math.min(.06,(now-last)/1000);last=now;
    if(!model || document.hidden || (!playing&&!dirty))return;
    if(playing){
      mixer.update(dt*rate);flameTick(dt*rate,renderer.domElement.height);
      elements?.update(dt*rate);
      if(now-lastProgress>65){tell();lastProgress=now}
    }
    const clip=action.getClip(),attack=clip.name.startsWith('attack'),cast=clip.name==='cast';
    const peri=profile?.id==='peri';
    life?.update(clip.name,action.time/(peri&&cast?1.2:clip.duration));
    layer?.update(playing?dt*rate:0,clip.name,action.time);
    fire?.update(playing?dt*rate:0);
    const tide=profile?.id==='kraken';
    const running=profile?.id==='kusarikku' && (cast||attack);
    let range=running?(cast?4.75:4.22):profile?(cast?(tide?4.34:4.49):attack?(tide?4.14:3.91):tide?3.43:3.15):3.08;
    let y=running?.57:profile?(cast?.74:attack?.64:tide?.492:.56):.49;
    if(elements){
      // Keep a common field of view across ranks, including Ifrit's widest swing.
      range=3.52;
      y=profile.finish.galleryScale[profile.star-1]*(profile.id==='djinn'?.53:.5);
    }
    if(split){
      const k=profile.finish.galleryScale[profile.star-1];
      range=k*(attack?5.15:clip.name==='idle'?4.45:4.7);
      if(cast&&mirror){
        // Pull back with the flash to keep both veils in frame on phones.
        const wide=k*Math.max(5.15,6.95/Math.max(1,camera.aspect*.94));
        range=T.MathUtils.lerp(range,wide,T.MathUtils.smoothstep(action.time,.29,.78));
      }
      y=k*(cast||clip.name==='walk'?1.03:.956);
    }
    if(profile?.finish.sky){
      // Keep the zoom consistent across ranks. The tall display clips and
      // Roc's long dive need more space for the flame and the tips of the fan.
      const k=profile.finish.galleryScale[profile.star-1];
      const display=clip.name==='display', roc=profile.id==='roc', huma=profile.id==='huma';
      range=display?(roc?4.12:huma?3.92:5.26):cast?(roc?4.52:3.93):attack?4:roc?3.91:3.53;
      y=(roc?.51:huma?.695:.585)*k+(huma?.105:0)+(display?.10:cast?.07:0);
    }
    if(profile?.id==='humbaba'){
      if(clip.name==='taunt'){range=3.9;y=.8}
      if(cast){range=4.53;y=.97}
    }
    if(profile?.id==='ghoul'){
      const wide=['walk','salute','taunt'].includes(clip.name);
      range=attack||cast||wide?3.69:clip.name==='unmask'?3.46:3.28;
      y=clip.name==='unmask'?.615:.543;
    }
    if(profile?.id==='zahhak'){
      const calm=clip.name==='idle'||clip.name==='watch';
      range=calm?2.78:cast||clip.name==='attack4'?3.72:3.46;
      y=calm?(profile.star===3?.62:.562):.651;
    }
    if(profile?.id==='lamassu'){
      const high=['taunt','display'].includes(clip.name);
      range=cast?4.44:attack?4.19:high?4.2:3.23;
      y=cast?.776:attack?.694:profile.star===3?.628:.547;
    }
    if(profile?.id==='manticore'){
      // Leave room for the far quill at the end of Tail Spines on square screens.
      range=cast?4.96:attack?4.2:3.12;
      y=cast?.68:attack?.59:.55;
    }
    if(profile?.id==='fafnir'){
      // Keep the far horn and the tip of the fire in frame as the head swings.
      range=cast?8.44*profile.finish.galleryScale[profile.star-1]:attack?5.7:5;
      y=cast?.82:.85;
    }
    if(peri){
      // Display lifts her far above the plinth. Keep both wing tips in view.
      const display=clip.name==='display';
      range=display?4.61:cast?3.28:attack?3.55:clip.name==='walk'?3.32:3.12;
      y=display?.92:.68;
    }
    if(profile?.finish.firstBlood){
      // Fixed camera centres keep the moving extremities in frame without
      // following the tail or bobbing with individual footsteps.
      const i=profile.star-1;
      if(profile.id==='whitediv'){
        const k=profile.finish.galleryScale[i];
        const wide=attack || cast || ['judgment','walk','taunt','death'].includes(clip.name);
        y=[.975,1.08,1.32][i]*k;
        range=(wide ? [6.5,6.4,6.8] : [4.7,6.24,6.3])[i]*k;
      }else if(profile.id==='tiamat'){
        // Protect the arching mace and both wing pairs through a full strike.
        const k=profile.finish.galleryScale[i],fall=clip.name==='death';
        const wide=attack || ['taunt','display','walk'].includes(clip.name);
        y=(fall?[1.26,1.66,2.06]:[1.03,1.97,2.36])[i]*k;
        range=(cast?[11.68,12.72,11.62]:fall?[11.12,12.36,12.19]:wide?[10.53,11.95,11.41]:[8.72,9.72,10.54])[i]*k;
      }else if(profile.id==='falak'){
        // Allow the lure to swing forward and the seven jaws to flare during the bite.
        const k=profile.finish.galleryScale[i];
        const wide=cast || clip.name==='death';
        y=(attack?[.69,1.53,1.98]:wide?[.79,1.62,2.02]:[.29,1.38,1.92])[i]*k;
        range=(attack?[9.68,9.19,9.37]:wide?[7.84,8.06,9.18]:[7.29,7.29,8.99])[i]*k;
      }else if(profile.id==='apep'){
        // The low first rank strikes along the plinth. The later heads rise vertically.
        const k=profile.finish.galleryScale[i];
        const falling=clip.name==='death';
        y=(cast?[.72,1.73,2.05]:falling?[.255,1.42,1.85]:[.195,1.31,1.70])[i]*k;
        range=(cast?[6.35,7.51,9.05]:attack?[7.35,6.12,8.26]:falling?[6.31,6.3,8.34]:[5.84,5.96,7.84])[i]*k;
      }else if(profile.id==='jormungandr'){
        // Give the lateral strikes room and keep the glacial horns above the jaw in frame.
        const k=profile.finish.galleryScale[i];
        const raised=attack || cast || ['taunt','display','salute'].includes(clip.name);
        y=(raised?[1.09,1.52,2.18]:[.88,1.34,2.12])[i]*k;
        range=(attack?[6.6,7.45,9.87]:raised?[5.55,6.85,9.52]:[5.18,6.28,9.44])[i]*k;
      }else if(profile.id==='anzu'){
        // Frame the book's ascent, the raised claws and the eclipse in the same shot.
        const k=profile.finish.galleryScale[i];
        const calm=['idle','watch','salute'].includes(clip.name);
        const grab=clip.name==='catch'||clip.name==='miss';
        const high=grab||cast||clip.name==='chain';
        y=([1.42,1.42,1.45][i]-(grab?.09:0))*k;
        range=(high?[7.2,7.05,7.2]:calm?[6.2,6.6,6.4]:[6.45,7.55,6.8])[i]*k;
      }else if(profile.id==='garuda'){
        // Leave space for the crown and extended primaries during the lunge.
        const lift=cast || clip.name==='catch' || clip.name==='miss';
        const spread=lift || attack || clip.name.startsWith('hit') || clip.name==='display' || clip.name==='taunt';
        y=[.54,.59,.66][i]+(lift ? .12 : 0);
        range=spread ? [3.85,4.42,4.18][i] : [2.94,3.42,3.54][i];
      }else if(profile.id==='karkadann'){
        y=[.365,.438,.516][i];range=[3.18,3.33,4.04][i]+(attack||cast ? .42 : 0);
      }else if(profile.id==='mushussu'){
        y=[.34,.55,.751][i];range=[3.5,3.24,3.93][i]+(attack||cast||clip.name==='walk' ? .61 : 0);
      }else{
        y=[.66,.805,.833][i]+(cast ? .22 : 0);range=[3.37,3.79,4.03][i]+(cast ? .9 : attack ? .53 : 0);
      }
    }
    turn.rotation.y=yaw;
    let elevation=tilt;
    if(profile?.id==='tiamat'){
      const i=profile.star-1;
      turn.rotation.y+=[.673,.836,.062][i];
      elevation=T.MathUtils.clamp(tilt-.19+[.179,.153,.093][i],-.06,1.05);
      const orbit=[12.45,14.54,15.04][i]*profile.finish.galleryScale[i];
      const offset=2*Math.abs(Math.sin(yaw/2))+Math.abs(tilt-.19);
      range=T.MathUtils.lerp(range,Math.max(range,orbit),T.MathUtils.smoothstep(offset,0,.456));
    }
    if(profile?.id==='falak'){
      const i=profile.star-1;
      turn.rotation.y+=falakYaw[i];
      elevation=T.MathUtils.clamp(tilt-.19+falakTilt[i],-.06,1.05);
      // As the coil turns broadside, ease out to its swept radius at neutral zoom.
      const wide=cast || clip.name==='death';
      const orbit=(attack?[12.16,9.78,11.12]:wide?[9.93,8.31,10.36]:[9.22,8.24,10.11])[i];
      const turnAmount=2*Math.abs(Math.sin(yaw/2))+Math.abs(tilt-.19);
      range=T.MathUtils.lerp(range,orbit*profile.finish.galleryScale[i],T.MathUtils.smoothstep(turnAmount,0,.47));
    }
    let dist=range/Math.min(1,camera.aspect*.94);
    const focus=profile?.id==='fafnir'?(cast?2.15*profile.finish.galleryScale[profile.star-1]:.14):
      profile?.id==='manticore'&&cast?.65:0;
    const x=focus*Math.sin(yaw),z=focus*Math.cos(yaw);
    // Fit the lower front edge of the plinth, keeping the existing headroom.
    // Work at neutral zoom so the wheel can still bring a creature in close.
    const tangent=Math.tan(T.MathUtils.degToRad(camera.fov*.5));
    const sine=Math.sin(elevation),cosine=Math.cos(elevation);
    const depth=dist+(y+.20)*sine-(.94-z)*cosine;
    const bottom=(y+.20)*cosine+(.94-z)*sine;
    const margin=.94;
    const drop=Math.max(0,bottom-margin*tangent*depth)/(cosine+margin*(1-tangent*sine));
    y-=drop;
    dist+=drop/tangent;
    // The outside lip can still meet a side on a portrait tablet. Fit its
    // tangent to the horizontal field of view, except on deliberate pans.
    if(!focus){
      const side=margin*tangent*camera.aspect;
      const rimDistance=.94*Math.hypot(1,side*cosine)/side-(y+.20)*sine;
      dist=Math.max(dist,rimDistance);
    }
    dist*=zoom;
    camera.position.set(x,y+sine*dist,z+cosine*dist);
    camera.lookAt(x,y,z);
    if(split){
      camera.updateMatrixWorld();
      split.update(cast,action.time,camera);
    }
    renderer.render(scene,camera);dirty=false;
  }
  requestAnimationFrame(loop);
  function clear(){
    // jinnMotion owns the cloned materials and skeletons. The gallery still
    // owns their geometry and texture maps, unlike the shared board cache.
    const rigReleased=!!elements;
    elements?.dispose();elements=null;
    fire?.dispose();fire=null;
    life?.dispose();layer?.dispose();life=layer=profile=null;
    split?.dispose();split=null;
    if(mirror){dispose(mirror.scene);mirror=null;renderer.localClippingEnabled=false}
    playing=false;action=null;clips=[];
    if(!model)return;
    mixer.stopAllAction();mixer.uncacheRoot(model);
    turn.remove(model);dispose(model,rigReleased);
    model=mixer=null;
  }
  function choose(i){
    mixer.stopAllAction();action=mixer.clipAction(clips[i]).reset().play();
    mixer.update(0);dirty=true;tell();
  }
  async function load(id,signal,star=1,keepCamera=false){
    const form=rankForm(id,star);
    let ranked=form?.finish?form:null,gl;
    async function read(key){
      const file=modelFile(key),res=await fetch(file,{signal});
      if(!res.ok)throw Error('Model unavailable');
      return loader.parseAsync(await res.arrayBuffer(),file.slice(0,file.lastIndexOf('/')+1));
    }
    // Full sculpts are fetched only here. A cached battle rig still works offline.
    if(form?.galleryKey){
      try{gl=await read(form.galleryKey)}
      catch(error){if(signal.aborted)throw error}
    }
    try{gl??=await read(form?.key||id)}
    catch(error){
      if(!ranked||signal.aborted)throw error;
      ranked=ranked.finish.firstBlood?rankForm(id,1):null;
      gl=await read(id);
    }
    if(signal.aborted){dispose(gl.scene);return null}
    const rig=prepareModel(id,gl,ranked);
    const hollow=ranked?.id==='fafnir',nasnas=ranked?.id==='nasnas';
    let jinn=null;
    if(ranked?.finish.jinn){
      jinn=prepareJinn(rig,ranked,gl.animations,true);
    }else if(ranked?.finish.firstBlood){
      finishRank(rig,ranked);
      placeFirstBlood(rig,ranked,ranked.finish.galleryScale[ranked.star-1]);
    }else if(hollow||nasnas){
      const k=ranked.finish.galleryScale[star-1];
      rig.position.set(0,(nasnas?.95175:.955)*k,0);
      rig.scale.setScalar(k);
    }else{
      if(ranked)finishRank(rig,ranked);
      const box=new T.Box3().setFromObject(rig), size=box.getSize(new T.Vector3()),centre=box.getCenter(new T.Vector3());
      const k=1.15*(ranked?.finish.galleryScale?.[star-1]??1)/Math.max(size.y,size.x*.75,size.z*.75);
      rig.position.set(-centre.x*k,-box.min.y*k,-centre.z*k);
      if(['kusarikku','manticore','lamassu'].includes(ranked?.id))rig.position.z=0;
      if(ranked?.finish.sky){
        // Centre on the feet. The young Simurgh's tail sweeps to one side.
        rig.position.x=rig.position.z=0;
        if(id==='huma')rig.position.y+=.105;
      }
      rig.scale.setScalar(k);
    }
    const idle=CLIP_SWAP[id]?.idle||'idle';
    const takes=(jinn?.actions||gl.animations).filter(c=>c.duration>0 && !(hollow && c.name==='breath') && CLIP_SWAP[id]?.[c.name]!==null);
    // A sculpt that has no skeleton yet still stands on the plinth.
    if(!gl.animations.length)takes.push(new T.AnimationClip('still',1,[]));
    if(!takes.length){dispose(rig);throw Error('No takes')}
    takes.sort((a,b)=>Number(b.name===idle)-Number(a.name===idle));
    let echo=null;
    if(nasnas&&ranked.echoKey&&takes.some(c=>c.name==='cast')){
      // An offline device can have the mortal but not the companion rig.
      try{echo=await read(ranked.echoKey)}catch{/* keep the solo takes */}
      if(signal.aborted||!echo?.animations.some(c=>c.name==='cast')){
        if(echo)dispose(echo.scene);
        if(signal.aborted){dispose(rig);return null}
        echo=null;
      }
    }
    clear();profile=ranked;mirror=echo;
    if(!keepCamera)reset();
    key.intensity=ranked?3.09:2.55;
    rim.intensity=ranked?2.52:1.66;
    rim.color.setHex(ranked?0xb1d4ff:0x99dfff);
    // The light from behind takes some of the hall's own colour.
    stand(homeOf(id));
    if(HALLS[homeOf(id)]?.rim)rim.color.lerp(new T.Color(HALLS[homeOf(id)].rim),.6);
    fill.intensity=ranked?.89:1.08;
    fill.color.setHex(ranked?0xe6e2ec:0xffe8ce);
    // Hold the last pose just long enough to see the loose scales settle.
    if(ranked?.id==='peri'){
      const cast=takes.find(c=>c.name==='cast');
      if(cast)cast.duration=wingLife;
    }
    clips=takes;
    model=new T.Group();model.add(rig);
    model.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=!((ranked?.id==='peri'||ranked?.finish.firstBlood) && o.material?.transparent);
      o.receiveShadow=true;
      if(jinn||ranked?.finish.firstBlood)return;
      if(hollow||nasnas){o.frustumCulled=false;return}
      for(const m of [].concat(o.material)) {
        // A painted metal texture needs a diffuse term without an HDR environment.
        if(m.isMeshStandardMaterial && m.metalnessMap) m.metalness*=.68;
      }
    });
    if(!jinn && !ranked?.finish.firstBlood){
      if(!ranked||!['nasnas','zahhak','pazuzu','peri','kusarikku','manticore','lamassu','fafnir'].includes(id))deepEyes(id,model);
      flameIt(id,model);
    }
    if(jinn){
      // Separate from the action mixer so a change of take keeps the current flowing.
      elements=jinnMotion(model,jinn);
    }else if(nasnas){
      renderer.localClippingEnabled=!!mirror;
      split=nasnasGallery(scene,turn,gl,mirror,quality.lite);
    }else if(ranked?.finish.sky)fire=skyFire(model,id,star,quality.lite);
    else if(ranked?.id==='tiamat')life=seaGallery(model,ranked.star,quality.lite);
    else if(ranked?.id==='falak')life=falakVoid(model,ranked.star,quality.lite);
    else if(ranked?.id==='apep')life=apepSun(model,star,quality.lite);
    else if(hollow)layer=hoardFire(rig,ranked,quality.lite,false);
    else if(ranked){
      life=id==='zahhak'?winter(model,star,quality.lite):rankPerformance(model,ranked,quality.lite);
      layer=combatLayer(turn,ranked,{lite:quality.lite});
      // Hold the last keyframe while the cedar shoots and stone settle.
      if(layer?.timing){
        const cast=clips.find(c=>c.name==='cast');
        if(cast)cast.duration=Math.max(cast.duration,layer.timing.life);
      }
    }
    turn.add(model);mixer=new T.AnimationMixer(model);
    choose(0);resize();
    return clips.map(c=>c.name);
  }
  return {load,clear,choose,reset,play(on){playing=on},speed(n){rate=n},
    seek(f){
      if(!action)return;
      action.time=action.getClip().duration*Math.min(f,.99999);
      elements?.seek(action.time);
      mixer.update(0);dirty=true;tell();
    }};
}
