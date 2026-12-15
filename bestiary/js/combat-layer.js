import {westWind} from './west-wind.js';
// Own the floor for the life of the figure. The cast is driven by the
// skinned action's clock, so it also plays correctly when paused or scrubbed.
import * as T from 'three';
import {footing} from './tidal-footing.js';
import {deepGrasp} from './deep-grasp.js';

export function combatLayer(parent,form,options={}){
  if(!form?.finish || !['kraken','pazuzu'].includes(form.id))return null;
  const ground=footing(parent,form.id,form.star,options);
  const target=options.board?new T.Vector3():null;
  let spell=null,victim=null;
  function clear(){
    if(!spell)return;
    spell.root.removeFromParent();
    spell.root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      o.geometry?.dispose();o.material?.dispose();
    });
    spell.dispose?.();spell=null;victim=null;
  }
  function update(dt,clip,seconds,fade=1){
    ground.update(dt,clip,seconds,fade);
    if(clip!=='cast'){clear();return}
    if(!spell){
      spell=form.id==='pazuzu'?westWind(form,options.lite,target):deepGrasp(form,options.lite,target);
      if(!options.board)spell.root.scale.multiplyScalar(.72);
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
  return {aim(unit){victim=unit},update,dispose(){ground.dispose();clear()}};
}
