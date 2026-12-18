// Applied once at import, before computing bounds or creating AnimationMixers.
// Angles in degrees, relative to the GLB's own authored parent transforms.
// The first aligns the whole silhouette, the second adjusts the gaze alone.
import {BufferAttribute, Skeleton, Quaternion, Vector3, MathUtils} from 'three';

const facing = {
  anzu: [0],
  apep: [15],
  bahamut: [2],
  banshee: [-23],
  djinn: [16, 9],
  draugr: [-20],
  fafnir: [17],
  falak: [16],
  fenrir: [0],
  garuda: [-29, -17],
  ghoul: [20, -6],
  girtablilu: [-35, 42],
  humbaba: [0],
  ifrit: [-25, 8],
  jormungandr: [0],
  karkadann: [-6, -10],
  kraken: [0],
  kusarikku: [0],
  lamassu: [-37, 73],
  manticore: [-21, -41],
  marid: [-17],
  mushussu: [0],
  nasnas: [-10, 5],
  pazuzu: [0],
  peri: [-5, -25],
  shahmaran: [-12],
  sleipnir: [-57],
  sphinx: [0],
  tiamat: [0],
  whitediv: [-12],
  zahhak: [-12],
};

function turnJoint(gl, bone, degrees) {
  // World vertical expressed in the joint parent's bind space. Local Y
  // often points along a limb in a Blender armature.
  const axis = new Vector3(0,1,0).applyQuaternion(bone.parent.getWorldQuaternion(new Quaternion()).invert());
  const delta = new Quaternion().setFromAxisAngle(axis, MathUtils.degToRad(degrees));
  bone.quaternion.premultiply(delta);
  const q = new Quaternion();
  for (const clip of gl.animations) for (const track of clip.tracks) {
    if (track.name !== bone.name + '.quaternion' || track.getValueSize() !== 4) continue;
    for (let i = 0; i < track.values.length; i += 4)
      q.fromArray(track.values,i).premultiply(delta).normalize().toArray(track.values,i);
  }
}

// A hem attached to the spine should follow its parent. Limit secondary
// movement relative to the bind pose; never scale a skinned garment.
const cloth = {
  ghoul: {drape: .52}, humbaba: {drape: .60}, kusarikku: {drape: .48},
  nasnas: {veil0: .22, veil1: .31, veil2: .4}
};
function settleCloth(gl, weights) {
  const q = new Quaternion(), other = new Quaternion();
  for (const clip of gl.animations) for (const track of clip.tracks) {
    const [name, prop] = track.name.split('.');
    const weight = weights[name];
    if (!weight) continue;
    const bone = gl.scene.getObjectByName(name);
    if (!bone?.isBone) continue;
    const values = track.values, input = values.slice(), size = track.getValueSize();
    const loop = /^(idle|walk|watch)$/i.test(clip.name);
    if (prop === 'position' && size === 3) {
      // All four rigs hang from a moving parent. Pin the seam to it.
      for (let i = 0; i < values.length; i += 3) bone.position.toArray(values, i);
    }
    if (prop !== 'quaternion' || size !== 4) continue;
    for (let i = 0; i < values.length; i += 4) {
      const prev = i ? i-4 : loop ? values.length-8 : 0;
      const next = i+4 < values.length ? i+4 : loop ? 4 : i;
      q.fromArray(input,i).slerp(other.fromArray(input,prev),.25).slerp(other.fromArray(input,next),.2);
      const angle = q.angleTo(bone.quaternion);
      const amount = Math.min(weight, MathUtils.degToRad(9) / Math.max(angle,.001));
      q.slerp(bone.quaternion,1-amount).normalize().toArray(values,i);
    }
    if (loop && values.length >= 8) {
      const end = values.length-4;
      q.fromArray(values,0).slerp(other.fromArray(values,end),.5).toArray(values,0);
      q.toArray(values,end);
    }
  }
}
// Some wind variants store cloth as additive mesh shapes. Cap their
// combined displacement and preserve the phase delay of the travelling wave.
// Only the four named cloth channels are touched, never face or body morphs.
const fabric = {
  karkadann:.22, whitediv:.32, humbaba:.32, kusarikku:.34, ifrit:.39,
  lamassu:.28, anzu:.40, garuda:.48, peri:.48, ghoul:.4, nasnas:.46,
  zahhak:.44, marid:.44, djinn:.44
};
function settleWind(gl, gain) {
  for (const clip of gl.animations) for (const tr of clip.tracks) {
    if (!tr.name.endsWith('.morphTargetInfluences')) continue;
    const node = gl.scene.getObjectByName(tr.name.slice(0,tr.name.lastIndexOf('.')));
    const dict = node?.morphTargetDictionary;
    if (!dict || dict['Ripple A'] == null) continue;
    const count = tr.getValueSize(), n = tr.times.length;
    if (count !== node.morphTargetInfluences.length || n < 3) continue;
    const channels = ['Ripple A','Ripple B','Ripple C','Follow through'].map(k => dict[k]).filter(Number.isInteger);
    const input = tr.values.slice(), loop = /^(idle|watch|walk)$/i.test(clip.name);
    const strength = gain * (/^(idle|watch)$/i.test(clip.name) ? .65 : 1);
    for (let i=0; i<n; i++) {
      const lo = i ? i-1 : loop ? n-2 : 0, hi = i<n-1 ? i+1 : loop ? 1 : n-1;
      let sum = 0;
      for (const c of channels) {
        const v = (input[lo*count+c] + 2*input[i*count+c] + input[hi*count+c]) * .25;
        tr.values[i*count+c] = strength * v;
        sum += Math.abs(v);
      }
      if (sum > 1) for (const c of channels) tr.values[i*count+c] /= sum;
    }
    if (loop) for (const c of channels) {
      const last = (n-1)*count+c;
      tr.values[c] = tr.values[last] = (tr.values[c] + tr.values[last]) * .5;
    }
  }
}
// The paired-wing import has narrow strips of the original shoulder skin
// stretched all the way to the feathers. Mask those faces at load time.
// Pin the face selection to the exact topology so a re-export is untouched.
function tidyWingRoots(scene) {
  const body=scene.getObjectByName('Lamassu'), geo=body?.geometry;
  if(!body?.isSkinnedMesh || !scene.getObjectByName('wing_fold_R') ||
     geo.index?.count!==35169 || geo.attributes.position.count!==18976) return;
  const indices=geo.index.array;
  let hash=2166136261;
  for(const i of indices) hash=Math.imul(hash^i,16777619);
  if((hash>>>0)!==0xde4e98cd)return;

  const seam=new Set([
    3422,3600,3601,3602,3604,4445,4447,4448,4449,8348,8349,8352,8353,
    8562,8564,8565,8566,8567,9854,9877,9878,9879,
    11019,11028,11029,11030,11050,11051,11081,11678,11698
  ]);
  const kept=new Uint16Array(indices.length-seam.size*3);
  for(let i=0,j=0;i<indices.length;i+=3) {
    if(seam.has(i/3))continue;
    kept[j++]=indices[i];kept[j++]=indices[i+1];kept[j++]=indices[i+2];
  }
  geo.setIndex(new BufferAttribute(kept,1));

  // Spread the upper flight feathers along the rig's lateral axis. Blend
  // back to the sockets, leaving the skeleton, clips and hoof anchors alone.
  const pos=geo.attributes.position, axis=new Vector3(0,1,0);
  const v=new Vector3(), yaw=MathUtils.degToRad(49);
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).applyAxisAngle(axis,-yaw);
    const k=MathUtils.smoothstep(v.y,.29,.68)*(1-MathUtils.smoothstep(v.z,.22,.37));
    if(!k)continue;
    v.x+=.085*k*MathUtils.clamp(v.x*5,-1,1);
    v.applyAxisAngle(axis,yaw);
    pos.setXYZ(i,v.x,v.y,v.z);
  }
  pos.needsUpdate=true;
  geo.computeBoundingBox();geo.computeBoundingSphere();
}

// Offsets measured at the feet in the idle clips. A long horn, a raised barb
// or the bull's ruby mustn't move the centre of the figure on its tile.
export function placeFirstBlood(root,form,k) {
  const i=form.star-1;
  // Both hybrids have a fixed sole pivot, independent of the wings and regalia.
  if(form.id==='garuda'||form.id==='anzu')root.position.set(0,0,0);
  else if(form.id==='tiamat'){
    // Use the planted feet or the coil as the pivot, independent of the tail mace.
    root.position.set(i===2?.12:0,0,[-.11,.09,.12][i]);
  }
  else if(form.id==='falak'){
    // Resting bounds only. Opening the seven jaws must never move the base.
    root.position.set([.10288,-.15747,.05152][i],[.00816,.01742,.02672][i],[-.09302,-.01144,-.16612][i]);
  }
  else if(form.id==='apep'){
    // Centre each coil at rest. The jaws, shackle and side heads animate above it.
    root.position.set([.0447,.0393,0][i],[.0103,.0106,.01393][i],[-.02629,-.31574,-.12888][i]);
  }
  else if(form.id==='jormungandr'){
    // Centre the resting coils once. Lifting the head or striking never shifts the base.
    root.position.set([.0035,-.0908,-.1034][i],[.0668,.0329,.0374][i],[.0659,-.0854,-.0412][i]);
  }
  else if(form.id==='whitediv'){
    // Centre the stance of all three ranks. Neither the mace nor the orrery
    // contributes to this pivot, and the stationary root bone stays intact.
    root.rotation.y=-.265;
    root.position.set(-.1056,.9502,.0263);
  }
  else if(form.id==='karkadann')root.position.set(.19,.694,-.115);
  else if(form.id==='mushussu')root.position.set(0,.563,-[.387,.086,.095][i]);
  else root.position.set(0,[1.21,1.43,1.34][i],0); // fin clearance through the dive
  root.position.multiplyScalar(k);
  root.scale.setScalar(k);
}

export function prepareModel(id, gl, form) {
  // Algol was authored facing +Z and has its own drape and jaw channels.
  if(form?.id==='ghoul'){gl.scene.updateMatrixWorld(true);return gl.scene}
  const sc = gl.scene;
  // These rigs already face forward. The old adjustments would twist their necks.
  if(form?.finish?.jinn || form?.finish?.firstBlood)return sc;
  // Both halves already face forward and share their own veil choreography.
  if(form?.id==='nasnas')return sc;
  if(id==='lamassu' && form?.id==='lamassu' && sc.getObjectByName('LamassuRig')?.userData.frontal){
    sc.updateMatrixWorld(true);
    return sc;
  }
  if(id==='lamassu') tidyWingRoots(sc);
  // The Ossuary and Hollow King ranks were authored facing forward.
  const [body = 0, head = 0] = ['manticore','fafnir'].includes(form?.id) ? [] : facing[id] || [];
  sc.rotateY(MathUtils.degToRad(body));
  sc.updateMatrixWorld(true);
  const joint = head && sc.getObjectByName('head');
  if (joint?.isBone) {
    // Share a large turn across the neck rather than twisting one seam.
    const neck = joint.parent;
    if (Math.abs(head) >= 22 && neck?.isBone && /^neck/.test(neck.name)) {
      turnJoint(gl, neck, head * .4);
      turnJoint(gl, joint, head * .6);
    } else turnJoint(gl, joint, head);
  }
  // The new mantle follows a moving pelvis. Pinning it to the legacy bind
  // position drops its hem below the ground during the run-up.
  if (cloth[id] && form?.id!=='kusarikku') settleCloth(gl, cloth[id]);
  if (fabric[id]) settleWind(gl, fabric[id]);
  sc.updateMatrixWorld(true);
  return sc;
}

// copy a model so a rigged one gets its own skeleton (a plain clone would still follow the original's bones)
export function skinClone(src) {
  const c = src.clone(true), bones = {}, skins = new Map();
  c.traverse(o => { if (o.isBone) bones[o.name] = o; });
  // Meshes sharing a skin in the source share a single bone texture in
  // this clone. A second figure still needs its own animated skeleton.
  c.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const sk = o.skeleton;
    if (!skins.has(sk)) skins.set(sk,new Skeleton(sk.bones.map(b => bones[b.name] || b), sk.boneInverses));
    o.bind(skins.get(sk), o.bindMatrix);
  });
  return c;
}

// Shared clip aliases for the court and the collection.
export const CLIP_SWAP = {garuda: {taunt: 'salute'}};
