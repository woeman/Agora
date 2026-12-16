import * as T from 'three';
import {nasnasEffects} from './nasnas.js';

// Keep one seekable take for the split and its aftermath. The shared clock
// keeps the mirrors in step when scrubbing, changing speed or swapping ranks.
function otherHalf(clips) {
  const cast=clips.find(c=>c.name==='cast'), idle=clips.find(c=>c.name==='idle');
  const strike=clips.find(c=>c.name==='attack2');
  if(!idle||!strike)return cast;
  for(const [clip,duration] of [[idle,1],[strike,strike.duration],[idle,1.5]]){
    for(const track of cast.tracks){
      const next=clip.tracks.find(c=>c.name===track.name);
      if(!next)continue;
      const end=next.times.findIndex(t=>t>duration);
      const count=end<0?next.times.length:end, stride=track.getValueSize();
      // Adjacent clips share their neutral boundary key.
      const times=next.times.slice(1,count).map(t=>cast.duration+t);
      track.times=Float32Array.from([...track.times,...times]);
      track.values=Float32Array.from([...track.values,...next.values.subarray(stride,count*stride)]);
    }
    cast.duration+=duration;
  }
  return cast;
}

function mask(root) {
  const plane=new T.Plane();
  root.traverse(o=>{
    if(!o.isMesh)return;
    o.frustumCulled=false;
    for(const m of [].concat(o.material)){
      m.clippingPlanes=[plane];
      m.clipShadows=true;
    }
  });
  return plane;
}

export function nasnasGallery(scene,turn,gl,mirror,lite) {
  const mortal=gl.scene, echo=mirror?.scene;
  const k=mortal.scale.x;
  const left=echo&&mask(mortal),right=echo&&mask(echo);
  const effects=nasnasEffects(scene,mortal,echo??null,lite);
  if(!echo)return {update(cast,t,camera){effects.update(-1,camera,k,false,t)},dispose(){effects.dispose()}};

  // A sibling keeps the duplicate bone names out of the main animation mixer.
  turn.add(echo);
  echo.visible=false;
  echo.scale.setScalar(k);
  const mixer=new T.AnimationMixer(echo);
  otherHalf(gl.animations);
  const action=mixer.clipAction(otherHalf(mirror.animations)).play();
  const ease=T.MathUtils.smoothstep;
  return {
    update(cast,t,camera){
      const spread=ease(t,.475,.839);
      const gap=cast?k*((.196-.134*ease(t,.37,.535))*(1-spread)+.915*spread):0;
      mortal.position.x=-gap;
      echo.position.set(gap,mortal.position.y,0);
      mortal.rotation.y=.08726646*ease(gap/k,.26,.87);
      echo.rotation.y=-mortal.rotation.y;
      echo.visible=cast&&t>.26;
      if(echo.visible){action.time=t;mixer.update(0)}

      // Join at the midline, then unfold both veils. Keep the slicing
      // planes aligned with the bodies as the user rotates the plinth.
      const join=1-ease(t,.26,.4),open=4*ease(t,.56,.825);
      turn.updateMatrixWorld(true);
      left.normal.set(-1,0,0).transformDirection(turn.matrixWorld);
      right.normal.copy(left.normal).negate();
      left.constant=k*(cast?1.2*join+open:4);
      right.constant=k*(-1.3*join+open);
      effects.update(cast?t:-1,camera,k,cast,t);
    },
    dispose(){
      mixer.stopAllAction();mixer.uncacheRoot(echo);
      effects.dispose();echo.removeFromParent();
    }
  };
}
