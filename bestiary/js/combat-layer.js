import {palace} from './lamassu.js';
import {brightWings,flight} from './bright-wings.js';
import {emberTexture} from './nocturne-finish.js';
import {westWind} from './west-wind.js';
// Own the floor for the life of the figure. The cast is driven by the
// skinned action's clock, so it also plays correctly when paused or scrubbed.
import * as T from 'three';
import {footing} from './tidal-footing.js';
import {deepGrasp} from './deep-grasp.js';

export function combatLayer(parent,form,options={}){
  if(!form?.finish || !['kraken','pazuzu','peri','lamassu'].includes(form.id))return null;
  const peri=form.id==='peri';
  const gate=form.id==='lamassu';
  const ground=peri||gate?null:footing(parent,form.id,form.star,options);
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
      if(peri && options.board && spell && age>=1.1 && (age+=dt)<spell.life)spell.update(age);
      else clear();
      return;
    }
    if(crossing && !crossing(seconds))crossing=null;
    age=seconds;
    if(!spell){
      spell=gate?palace(form,options.lite,options.board):peri?brightWings(form,options.lite,target,emberTexture):form.id==='pazuzu'?westWind(form,options.lite,target):deepGrasp(form,options.lite,target);
      if(!options.board && !peri)spell.root.scale.multiplyScalar(gate?.822:.72);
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
  return {aim,update,dispose(){ground?.dispose();clear()}};
}
