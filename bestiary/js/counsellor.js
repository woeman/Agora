import * as T from 'three';
import {skinClone} from './pose.js';
import {RIGGED} from './roster.js';

// The imported idle is a combat stance. Pose the upper body from rest,
// leaving the hips, robe and feet planted. All angles are relative to bind.
export function observe(model, id) {
  const v=new T.Vector3(), q=new T.Quaternion(), world=new T.Quaternion();
  const bones={};
  model.traverse(b=>{ if(b.isBone) bones[b.name]={b,rest:b.quaternion.clone()}; });
  const thoughtful=['socrates','aristotle','descartes','hobbes'].includes(id);
  const raised=['confucius','plato','diogenes'].includes(id)?'Left':'Right';
  const phase=id.charCodeAt(1)*.66;
  function aim(key,end,x,y,z){
    const b=bones[key]?.b, child=bones[end]?.b;
    if(!b||!child) return;
    b.parent.getWorldQuaternion(world).invert();
    model.getWorldQuaternion(q);
    const to=v.set(x,y,z).normalize().applyQuaternion(q).applyQuaternion(world);
    const from=child.position.clone().normalize().applyQuaternion(b.quaternion);
    b.quaternion.premultiply(q.setFromUnitVectors(from,to));
  }
  const joints=['LeftArm','RightArm','RightForeArm','LeftForeArm','Spine','Head'];
  return t=>{
    const slow=Math.sin(t*.71+phase), look=Math.sin(t*.39+phase);
    const pause=(.5+.5*Math.cos(t*.61+phase))**4;
    for(const key of joints) if(bones[key])bones[key].b.quaternion.copy(bones[key].rest);
    const spine=bones.Spine?.b, head=bones.Head?.b;
    if(spine){spine.rotateX(.052+.015*slow);spine.rotateZ(.038+.013*look)}
    if(head){head.rotateY(.16+.135*look); head.rotateX(.13+.09*pause+.024*slow);head.rotateZ(-.06+.05*slow)}
    for(const side of ['Left','Right']){
      const s=side==='Left'?1:-1, wide=id==='confucius'?.44:.21;
      if(side===raised){
        // Elbow forward. The hand rests at the chest or just below the beard.
        aim(side+'Arm',side+'ForeArm',s*wide,-.68,thoughtful?.82:.48);
        aim(side+'ForeArm',side+'Hand',s*(-.76+.06*slow),thoughtful?.86+.18*pause:.32+.22*pause,.16+.065*look);
      }else{
        aim(side+'Arm',side+'ForeArm',s*wide,-1,.035);
        aim(side+'ForeArm',side+'Hand',s*.055,-1,.24+.04*slow);
      }
    }
  };
}

// This group never enters board.figs, picking, combat, pathfinding or stats.
export function seat(board,id) {
  if(board.observerId===id)return;
  board.observerId=id;
  board.observe=null;
  if(board.terrace) {board.terrace.visible=false;board.guest.clear()}
  if(!id||!RIGGED.has('ph-'+id))return;
  if(!board.terrace){
    const group=board.terrace=new T.Group();board.S.add(group);
    for(const [r,y,h,c] of [[.57,.03,.27,0x10284a],[.6,.17,.06,0xf3be69],[.5,.24,.105,0x196775],[.49,.31,.04,0xf9ce79],[.44,.34,.04,0x163353]]){
      const m=new T.Mesh(new T.CylinderGeometry(r,r,h,12),new T.MeshStandardMaterial({color:c,metalness:.22,roughness:.54}));
      m.position.y=y;m.castShadow=m.receiveShadow=true;group.add(m);
    }
    const guest=board.guest=new T.Group();guest.position.y=.36;guest.rotation.y=1.02;guest.scale.setScalar(1.66);group.add(guest);
    group.position.set(-4.37,.02,1.43);
  }
  board.terrace.visible=true;
  board.loadModel('ph-'+id,m=>{
    if(board.observerId!==id)return;
    const guest=skinClone(m.scene);
    guest.traverse(o=>{if(o.isMesh)o.castShadow=true});
    board.guest.clear();board.guest.add(guest);
    board.observe=observe(guest,id);board.observe(0);
  });
}
