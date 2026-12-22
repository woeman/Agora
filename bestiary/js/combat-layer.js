import {palace} from './lamassu.js';
import {brightWings,flight} from './bright-wings.js';
import {emberTexture} from './nocturne-finish.js';
import {westWind} from './west-wind.js';
// Own the floor for the life of the figure. The cast is driven by the
// skinned action's clock, so it also plays correctly when paused or scrubbed.
import * as T from 'three';
import {cedarStomp,cedarTiming} from './nocturne-finish.js';
import {footing} from './tidal-footing.js';
import {deepGrasp} from './deep-grasp.js';

const cast=(form,lite,board,target)=>form.id==='humbaba'?cedarStomp(form,lite):form.id==='lamassu'?palace(form,lite,board)
  :form.id==='peri'?brightWings(form,lite,target,emberTexture):form.id==='pazuzu'?westWind(form,lite,target):deepGrasp(form,lite,target);
const casts=form=>!!form?.finish && ['humbaba','kraken','pazuzu','peri','lamassu'].includes(form.id);
// One spare copy of the cast, so its shaders can be built before the fight (shader-keeper.js).
export const castRehearsal=(form,lite)=>casts(form)?cast(form,lite,true,new T.Vector3(0,0,1.08)).root:null;

export function combatLayer(parent,form,options={}){
  if(!casts(form))return null;
  const peri=form.id==='peri';
  const gate=form.id==='lamassu';
  const cedar=form.id==='humbaba';
  const ground=cedar||peri||gate?null:footing(parent,form.id,form.star,options);
  const target=options.board?new T.Vector3():null;
  let spell=null,victim=null,crossing=null,age=0;
  function clear(){
    if(!spell)return;
    spell.root.removeFromParent();
    spell.root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      o.geometry?.dispose();o.material?.dispose();
    });
    spell.dispose?.();spell=null;victim=null;crossing=null;age=0;
  }
  function update(dt,clip,seconds,fade=1){
    ground?.update(dt,clip,seconds,fade);
    if(clip!=='cast'){
      // Keep the last scales falling while the rig eases back to idle.
      if(options.board && spell && ((peri && age>=1.1)||(cedar && age>=cedarTiming.impact))
         && (age+=dt)<spell.life)spell.update(age);
      else clear();
      return;
    }
    if(crossing && !crossing(seconds))crossing=null;
    age=seconds;
    if(!spell){
      spell=cast(form,options.lite,options.board,target);
      if(!options.board && !peri && !cedar)spell.root.scale.multiplyScalar(gate?.822:.72);
      parent.add(spell.root);
    }
    if(target){
      if(victim?.g){
        victim.g.getWorldPosition(target);
        parent.worldToLocal(target).setY(0).divideScalar(spell.root.scale.x);
      }else target.set(0,0,1.08);
    }
    spell.update(seconds);
  }
  function aim(unit){
    victim=unit;
    if(peri && unit && options.actor?.unit){
      const actor=options.actor;
      crossing=flight(actor,unit,options.landing(actor.unit.c,actor.unit.r));
    }
  }
  return {aim,update,timing:cedar?cedarTiming:null,dispose(){ground?.dispose();clear()}};
}
