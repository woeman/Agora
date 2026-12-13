import * as T from 'three';
import {skinClone} from './pose.js';
import {RIGGED} from './roster.js';

// The imported idle is a combat stance. Pose the upper body from rest,
// leaving the hips, robe and feet planted. All angles are relative to bind.
export function observe(model, id) {
  const v=new T.Vector3(), q=new T.Quaternion(), world=new T.Quaternion();
  const bones={}, from=new T.Vector3();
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
    from.copy(child.position).normalize().applyQuaternion(b.quaternion);
    b.quaternion.premultiply(q.setFromUnitVectors(from,to));
  }
  const joints=['LeftArm','RightArm','RightForeArm','LeftForeArm','Spine','Head','LeftHand','RightHand'];
  let cue='', start=0;
  const tempo={socrates:.49,aristotle:.56,descartes:.43,hobbes:.47,plato:.63,
    diogenes:.7,nietzsche:.54,confucius:.42}[id] || .5;
  function pose(t) {
    const slow=Math.sin(t*.71+phase), look=Math.sin(t*.39+phase);
    const pause=(.5+.5*Math.cos(t*.61+phase))**4;
    const elapsed=t-start, p=Math.min(1,Math.max(0,elapsed/(cue==='choose'?2.4:1.62)));
    const beat=cue?Math.sin(Math.PI*p)**2:0, bow=cue==='loss'?beat:0;
    const nod=cue==='win'||cue==='upgrade'?beat*(.55-.45*Math.cos(p*4*Math.PI)):0;
    // Long intervals of observation, then an unhurried, open-handed aside.
    const wave=(.5+.5*Math.cos(t*tempo+phase))**5;
    const sweep=wave*(thoughtful?.7:.94)*(1-beat)+(cue==='loss'?0:beat*.96);
    for(const key of joints) if(bones[key])bones[key].b.quaternion.copy(bones[key].rest);
    const spine=bones.Spine?.b, head=bones.Head?.b;
    if(spine){
      spine.rotateX(.045+.018*slow+.12*bow-.047*sweep);
      spine.rotateZ(.032+.023*look);
      spine.rotateY(.055*look+.083*sweep);
    }
    if(head){
      head.rotateY(.09+.24*look+.17*sweep);
      head.rotateX(.14+.105*pause+.024*slow+.23*nod+.18*bow-.1*sweep);
      head.rotateZ(-.055+.055*slow-.08*bow);
    }
    for(const side of ['Left','Right']){
      const s=side==='Left'?1:-1, wide=id==='confucius'?.44:.21;
      if(side===raised){
        // Keep the elbow outside the sleeve as the forearm unfolds.
        aim(side+'Arm',side+'ForeArm',s*(wide+.19*sweep),-.68-.18*bow,(thoughtful?.82:.48)+.13*sweep);
        aim(side+'ForeArm',side+'Hand',s*(-.76+.06*slow+.84*sweep),
          (thoughtful?.86+.18*pause:.32+.22*pause)*(1-.79*sweep),.16+.065*look+.92*sweep);
        bones[side+'Hand']?.b.rotateY(s*(.08+.44*sweep));
        bones[side+'Hand']?.b.rotateX(-.09*sweep);
      }else{
        aim(side+'Arm',side+'ForeArm',s*(wide+.025*slow),-1,.035+.04*bow);
        aim(side+'ForeArm',side+'Hand',s*.055,-1,.24+.04*slow+.16*sweep);
      }
    }
  }
  pose.react=(event,t)=>{cue=event; start=t};
  return pose;
}

function balustrade(group) {
  // A low, open reading terrace. Keep the view from the board unobstructed.
  const enamel=new T.MeshStandardMaterial({color:0x184560,roughness:.58});
  const brass=new T.MeshStandardMaterial({color:0xe4aa54,metalness:.38,roughness:.38});
  const post=new T.CylinderGeometry(.039,.05,.32,8);
  const cap=new T.OctahedronGeometry(.071);
  const rail=new T.TorusGeometry(.53,.033,6,24,Math.PI*.85);
  for(let i=0;i<=6;i++){
    const a=.72+i*Math.PI*.85/6;
    for(const [geo,mat,y] of [[post,enamel,.46],[cap,brass,.67]]){
      const part=new T.Mesh(geo,mat);
      part.position.set(.53*Math.cos(a),y,-.53*Math.sin(a));group.add(part);
    }
  }
  const rim=new T.Mesh(rail,brass);
  rim.rotation.set(-Math.PI/2,0,.72);rim.position.y=.618;group.add(rim);
}

// This group never enters board.figs, picking, combat, pathfinding or stats.
export function seat(board,id) {
  if(board.observerId===id)return;
  board.observerId=id;
  board.observe=null;
  if(board.terrace) {
    board.terrace.visible=false;
    board.guest.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose()});
    board.guest.clear();
  }
  if(!id||!RIGGED.has('ph-'+id))return;
  if(!board.terrace){
    const group=board.terrace=new T.Group();board.S.add(group);
    for(const [r,y,h,c] of [[.57,.03,.27,0x10284a],[.6,.17,.06,0xf3be69],[.5,.24,.105,0x196775],[.49,.31,.04,0xf9ce79],[.44,.34,.04,0x163353]]){
      const m=new T.Mesh(new T.CylinderGeometry(r,r,h,12),new T.MeshStandardMaterial({color:c,metalness:.22,roughness:.54}));
      m.position.y=y;m.castShadow=m.receiveShadow=true;group.add(m);
    }
    balustrade(group);
    const glow=new T.PointLight(0xffdfa6,2.6,2.45,1.55);
    glow.position.set(.95,1.96,.97);
    group.add(glow);
    const guest=board.guest=new T.Group();guest.position.y=.36;guest.rotation.y=1.02;guest.scale.setScalar(1.66);group.add(guest);
    group.position.set(-4.37,.02,1.43);
  }
  board.terrace.visible=true;
  board.loadModel('ph-'+id,m=>{
    if(board.observerId!==id)return;
    const guest=skinClone(m.scene);
    guest.traverse(o=>{if(o.isMesh)o.castShadow=true});
    board.guest.clear();board.guest.add(guest);
    board.observe=observe(guest,id);
    const t=board.still?0:board.clock?.elapsedTime||0;
    board.observe(t); if(!board.still) board.observe.react('choose',t);
  });
}
