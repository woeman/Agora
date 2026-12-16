// The Demon Star. The porcelain separates at frame 36 of the authored 30 fps clip.
// Everything here follows that action's local time, including a paused repaint.
import * as T from 'three';
import {skinClone} from './pose.js';

const BREAK = 36 / 30;
const sat = t => Math.max(0, Math.min(1,t));
const ease = t => sat(t)**2*(3-2*sat(t));
const crowns = new WeakMap();

function lightMesh(parent, shape, colour, layer) {
  const m = new T.Mesh(shape, new T.MeshBasicMaterial({
    color:colour, transparent:true, blending:T.AdditiveBlending,
    depthWrite:false, depthTest:false, side:T.DoubleSide, toneMapped:false
  }));
  m.material.forceSinglePass=true;
  m.renderOrder=layer;
  parent.add(m);
  return m;
}

// One draw for all eight tapered rays. The long axis follows the star on the mask.
function star() {
  const points=[];
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4, x=Math.cos(angle), y=Math.sin(angle);
    const r=i%2?.52:i%4?.76:1;
    points.push(-.058*y,.058*x,0, r*x,r*y,0, .058*y,-.058*x,0);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  return g;
}

function fracture(b, head, lite) {
  const root=new T.Group();
  root.name='Algol • fracture';
  const crown=new T.Group();
  root.add(crown);
  // From the head pivot to the actual centre of the intact mask.
  const origin=new T.Vector3(0,.0411,.2055);
  head.localToWorld(origin);
  crown.position.copy(origin);
  const flare=lightMesh(crown,star(),0xffdf9d,24);
  const glint=lightMesh(crown,new T.CircleGeometry(.18,24),0xfff4d9,25);
  const waves=[0,1].map(i=>{
    const m=lightMesh(root,new T.RingGeometry(i?.985:.954,1,96),i?0xffdaa1:0xff912b,21+i);
    m.rotation.x=-Math.PI/2;
    m.position.set(origin.x,.134,origin.z);
    return m;
  });
  // Porcelain has a bone-white face, a shaded edge and individual angular velocities.
  const shard=new T.OctahedronGeometry(1);
  const chips=new T.InstancedMesh(shard,new T.MeshBasicMaterial({
    color:0xffefd0,toneMapped:false,side:T.DoubleSide
  }),lite?20:44);
  chips.frustumCulled=false;
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const piece=new T.Object3D();
  const colour=new T.Color();
  const speeds=Array.from({length:chips.count},(_,i)=>{
    const a=i*2.399963, v=1.24+((i*17)%29)*.079;
    chips.setColorAt(i,colour.setHex([0xffedc6,0xcf8740,0xfff9ed,0xffbb64][i%4]));
    return [Math.cos(a)*v,1.1+((i*7)%23)*.143,Math.sin(a)*v,.049+.01*(i%6)];
  });
  root.add(chips);
  b.S.add(root);
  return {
    draw(t) {
      crown.quaternion.copy(b.C.quaternion);
      const spark=1-ease(t/.305);
      flare.scale.setScalar(.35+1.48*ease(t/.102));
      flare.material.opacity=spark;
      glint.scale.setScalar(.46+2.1*ease(t/.115));
      glint.material.opacity=1-ease(t/.163);
      waves.forEach((m,i)=>{
        const u=sat((t-i*.091)/.74);
        m.scale.setScalar(.14+(i?3.79:5.45)*(1-(1-u)**2));
        m.material.opacity=.80*ease(u/.046)*(1-ease(u));
      });
      for(const [i,[dx,dy,dz,r]] of speeds.entries()){
        const fall=origin.y+dy*t-5.8*t*t;
        const size=r*(1-ease((t-.36)/.56))*sat(fall*6);
        piece.position.set(origin.x+dx*t,Math.max(.08,fall),origin.z+dz*t);
        piece.rotation.set(i+t*(7+i%9),i*2-t*11,t*7+i*3);
        piece.scale.set(.54*size,size,.19*size);
        piece.updateMatrix();chips.setMatrixAt(i,piece.matrix);
      }
      chips.instanceMatrix.needsUpdate=true;
    },
    dispose() {
      root.removeFromParent();
      chips.dispose();
      root.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}});
    }
  };
}

export function startUnmask(b,f,lite,resumeAt=null) {
  if(f.unmasked)return;
  f.unmasked=true;
  f.mixer.stopAllAction();
  f.active=f.acts.unmask.reset().play();
  if(resumeAt!=null)f.active.time=resumeAt;
  f.walking=false;
  f.mixer.update(0);
  (b.algolCues??=new Set()).add({f,lite,action:f.active});
  if(resumeAt==null)b.onAlgolReveal?.();
}

function finish(b,cue){
  cue.fx?.dispose();
  b.algolCues.delete(cue);
  if(cue.f.reserve){
    cue.f.g.removeFromParent();
    cue.f.mixer.stopAllAction();
    // A clone has its own bone textures but shares the cached surfaces.
    const bones=new Set();
    cue.f.g.traverse(o=>{if(o.isSkinnedMesh)bones.add(o.skeleton)});
    for(const s of bones)s.dispose();
  }
}

export function cancelUnmask(b,figure) {
  if(!figure)b.algolPending=null;
  if(!b.algolCues)return;
  for(const c of b.algolCues)if(!figure||c.f===figure)finish(b,c);
}

export function tickAlgol(b,dt) {
  for(const c of b.algolCues){
    const {f,action}=c;
    if(b.still||b.battle||f.dead||f.active!==action||(!f.reserve&&b.figs.get(f.key)!==f)){
      finish(b,c);continue;
    }
    if(f.reserve){
      f.mixer.update(dt);
      const s=action.time;
      f.g.scale.setScalar(f.size*(.7+.66*ease(s/.32))*(1-ease((s-2.13)/.37)));
      if(s>=action.getClip().duration){finish(b,c);continue}
    }
    const t=action.time-BREAK;
    if(t< -1e-6)continue;
    if(t>=.95&&!f.reserve){finish(b,c);continue}
    if(t<.95){
      c.fx??=fracture(b,f.headB,c.lite);
      c.fx.draw(Math.max(0,t));
    }else if(c.fx){c.fx.dispose();c.fx=null}
  }
}

// Add a short kick and a weaker rebound in screen coordinates. Preserve
// the player's perspective, orthographic framing, orbit and projection offsets.
export function paintUnmask(b,paint) {
  let t=Infinity;
  for(const c of b.algolCues){
    const age=c.action.time-BREAK;
    if(c.fx&&age>=-1e-6)t=Math.min(t,Math.max(0,age));
  }
  if(t>=.56||b.still||b.battle)return paint();
  const camera=b.C, matrix=camera.projectionMatrix, a=matrix.elements;
  const i=camera.isOrthographicCamera?12:8, x=a[i], y=a[i+1];
  const amp=.039*(1-t/.56)**2+.009*Math.exp(-(((t-.165)/.05)**2));
  a[i]+=amp*Math.cos(56*t);
  a[i+1]+=amp*(.69*Math.cos(76*t+.31)+.29*Math.sin(32*t));
  camera.projectionMatrixInverse.copy(matrix).invert();
  try{return paint()}
  finally{
    a[i]=x;a[i+1]=y;
    camera.projectionMatrixInverse.copy(matrix).invert();
  }
}

// A reserve has no physical tile. Show a temporary rig above the centre
// of the formation without creating a unit or occupying a playable cell.
function reserveReveal(b,key,lite) {
  const token=b.algolPending={key};
  b.model('ghoul',{star:3,night:!!b.arena?.nocturne,podium(m){
    if(b.algolPending!==token)return;
    b.algolPending=null;
    const clip=m.clips?.find(a=>a.name==='unmask');
    if(!clip||b.still||b.battle||b.comparing)return;
    const g=skinClone(m.scene), mixer=new T.AnimationMixer(g);
    const size=.61/g.children[0].scale.x;
    g.position.set(0,1.07,1.44);
    g.rotation.x=-.46;
    g.scale.setScalar(size*.7);
    b.S.add(g);
    const unmask=mixer.clipAction(clip).setLoop(T.LoopOnce,1);
    unmask.clampWhenFinished=true;
    startUnmask(b,{reserve:true,key,g,size,mixer,acts:{unmask},headB:g.getObjectByName('head')},lite);
  }});
}

// Compare owned ranks after a successful render. This includes automatic
// merges and keeps a restored game, a layout change or a new round quiet.
export function trackAlgol(b,me,lite=false) {
  if(!b||b.battle||b.comparing)return;
  const prior=crowns.get(me);
  const keys=new Set();
  for(const u of [...me.board,...me.bench]){
    if(u.cid==='ghoul'&&u.star===3)keys.add('my'+u.uid);
  }
  crowns.set(me,keys);
  // Deploying during the reveal hands the same playhead to the field rig.
  if(b.algolPending){
    const {key}=b.algolPending;
    const field=b.figs.get(key);
    if(!keys.has(key)||field)b.algolPending=null;
    if(keys.has(key)&&field)b.promote(field);
  }
  if(b.algolCues)for(const c of b.algolCues){
    if(!c.f.reserve)continue;
    const field=b.figs.get(c.f.key);
    if(!keys.has(c.f.key)||field){
      const t=c.action.time;
      finish(b,c);
      if(keys.has(c.f.key)&&field?.acts?.unmask)startUnmask(b,field,c.lite,t);
    }
  }
  if(!prior||b.still)return;
  for(const key of keys)if(!prior.has(key)){
    const f=b.figs.get(key);
    if(f)b.promote(f);
    else reserveReveal(b,key,lite);
  }
}
