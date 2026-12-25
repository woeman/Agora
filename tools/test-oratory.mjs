// node tools/test-oratory.mjs
// The philosophers' movement (oratory.js) and grip (grip.js), on their real skeletons and hands: the feet stay planted,
// no joint snaps from one frame to the next, each has a manner of his own, and the fingers close round the wand.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  if(file)return {url:new URL('../bestiary/js/vendor/'+file,import.meta.url).href,shortCircuit:true};
  return next(name,context);
}});
const T=await import('three');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');await MeshoptDecoder.ready;
const {RIGGED}=await import('../bestiary/js/roster.js');
const {closeHand,wandHand,palm}=await import('../bestiary/js/grip.js');
const {orator,mannerOf,sample,LEAVES}=await import('../bestiary/js/oratory.js');
const {CLIPS}=await import('../bestiary/js/gestures-data.js');
const spells=await import('../bestiary/js/spells.js');
assert.equal(LEAVES,spells.LEAVES,'the arm goes out as the spell leaves');

const TYPED={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},SIZE={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function load(id){ // the skeleton and the skinned mesh, without its pictures
  const file=readFileSync(new URL(`../bestiary/models/ph-${id}.glb`,import.meta.url)),end=20+file.readUInt32LE(12),g=JSON.parse(file.subarray(20,end)),bin=file.subarray(end+8);
  const views=new Map(),view=i=>{
    if(!views.has(i)){
      const v=g.bufferViews[i],x=v.extensions?.EXT_meshopt_compression;
      if(x){const out=new Uint8Array(x.count*x.byteStride);MeshoptDecoder.decodeGltfBuffer(out,x.count,x.byteStride,bin.subarray(x.byteOffset||0,(x.byteOffset||0)+x.byteLength),x.mode,x.filter);views.set(i,[out,x.byteStride]);}
      else views.set(i,[bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),v.byteStride]);
    }
    return views.get(i);
  };
  const read=i=>{const a=g.accessors[i],[bytes,stride]=view(a.bufferView),n=SIZE[a.type],K=TYPED[a.componentType],step=stride||n*K.BYTES_PER_ELEMENT,out=new K(a.count*n);
    for(let k=0;k<a.count;k++)out.set(new K(bytes.slice((a.byteOffset||0)+k*step,(a.byteOffset||0)+k*step+n*K.BYTES_PER_ELEMENT).buffer),k*n);
    return new T.BufferAttribute(out,n,!!a.normalized);};
  const joints=new Set(g.skins[0].joints),nodes=g.nodes.map((n,i)=>{const o=joints.has(i)?new T.Bone():n.mesh!=null?new T.SkinnedMesh(new T.BufferGeometry(),new T.MeshBasicMaterial()):new T.Group();
    o.name=n.name||'';if(n.matrix)new T.Matrix4().fromArray(n.matrix).decompose(o.position,o.quaternion,o.scale);
    if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);return o;});
  g.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));
  const model=new T.Group(),scene=new T.Group();g.scenes[g.scene||0].nodes.forEach(i=>scene.add(nodes[i]));model.add(scene);model.updateMatrixWorld(true);
  g.nodes.forEach((n,i)=>{if(n.mesh==null)return;const at=g.meshes[n.mesh].primitives[0].attributes,geo=nodes[i].geometry;
    for(const [k,name] of [['POSITION','position'],['NORMAL','normal'],['JOINTS_0','skinIndex'],['WEIGHTS_0','skinWeight']])geo.setAttribute(name,read(at[k]));
    const skin=g.skins[n.skin],inv=read(skin.inverseBindMatrices).array;
    nodes[i].bind(new T.Skeleton(skin.joints.map(j=>nodes[j]),skin.joints.map((_,j)=>new T.Matrix4().fromArray(inv,j*16))),new T.Matrix4());nodes[i].userData.mesh=true;});
  return {model,scene,mesh:nodes.find(o=>o.userData.mesh)};
}

const seated=[...RIGGED].filter(id=>id.startsWith('ph-')).map(id=>id.slice(3)),manners=new Set(),v=new T.Vector3(),w=new T.Vector3();
let spent=0,frames=0;
for(const id of seated){
  const {model,scene,mesh}=load(id),side=wandHand(id);
  closeHand(scene,id);
  const grip=scene.userData.hands[side],free=scene.userData.hands[side==='Left'?'Right':'Left'];
  assert(grip?.shaft&&free&&!free.shaft,id+': one hand on the wand, one free');
  // most of what is beyond the knuckles lies close round the shaft
  const {at}=palm(mesh,side,id==='confucius'),shaft=new T.Vector3(...grip.shaft),hold=new T.Vector3(...grip.hold),f=new T.Vector3(...grip.f);
  const off=at.map(p=>{v.subVectors(p,hold);return v.addScaledVector(shaft,-v.dot(shaft)).length()/grip.size}).filter((d,i)=>at[i].dot(f)>grip.size*.45);
  assert(off.length>30&&off.filter(d=>d<.3).length>off.length*.84,`${id}: the fingers are closed (${off.filter(d=>d<.3).length} of ${off.length})`);
  assert(Math.max(...at.map(p=>p.dot(f)))<grip.size*.97,id+': no finger is left sticking out');

  const manner=mannerOf(id);manners.add(JSON.stringify(manner));
  for(const name of [...manner.talk,...manner.cast])assert(CLIPS[name],name);
  for(const name of manner.cast)assert(CLIPS[name].beat>.2,name+' has a moment for the spell');
  const bones={};model.traverse(b=>{if(b.isBone)bones[b.name]=b});
  const h=new T.Box3().setFromPoints(Object.values(bones).map(b=>b.getWorldPosition(new T.Vector3()))).getSize(v).y;
  const place=n=>model.worldToLocal(bones[n].getWorldPosition(new T.Vector3()));
  const chest=place('Spine'),desk={Left:new T.Vector3(.09*h,chest.y-.1*h,.22*h),Right:new T.Vector3(-.09*h,chest.y-.1*h,.22*h)};
  const feet=['LeftFoot','RightFoot'].map(place),lengths={arm:place('RightArm').distanceTo(place('RightForeArm')),leg:place('LeftUpLeg').distanceTo(place('LeftLeg'))};
  const pose=orator(model,id,desk,()=>true);assert(pose,id+' has every joint');
  const last={},reach=[new T.Box3(),new T.Box3()],seen=new Set();let worst=0,where='';
  for(let i=0;i<30*70;i++){
    const t=i/30;
    if(i===300)pose.react('cast',t,.8);if(i===420)pose.react('cast',t,-1.4);if(i===435)pose.react('cast',t,0);if(i===900)pose.react('upgrade',t);if(i===1500)pose.react('win',t);if(i===1800)pose.react('loss',t);
    const t0=performance.now();pose(t);spent+=performance.now()-t0;frames++;seen.add(pose.playing());
    model.updateMatrixWorld(true);
    for(const [n,b] of Object.entries(bones)){
      const q=b.quaternion;assert(Number.isFinite(q.x+q.y+q.z+q.w)&&Math.abs(q.length()-1)<.01,`${id}: ${n} at ${t}`);
      if(last[n]){const a=q.angleTo(last[n]);if(a>worst){worst=a;where=`${n} at ${t.toFixed(2)} s in ${pose.playing()}`;}}
      (last[n]||=q.clone()).copy(q);
    }
    ['LeftFoot','RightFoot'].forEach((n,j)=>assert(place(n).distanceTo(feet[j])<.012*h,`${id}: ${n} slid at ${t.toFixed(2)} s`));
    ['LeftHand','RightHand'].forEach((n,j)=>reach[j].expandByPoint(place(n)));
  }
  assert(worst<.52,`${id}: ${where} turned ${(worst*57.3).toFixed(0)} degrees in one frame`);
  assert(Math.abs(place('RightArm').distanceTo(place('RightForeArm'))-lengths.arm)<1e-3*h&&Math.abs(place('LeftUpLeg').distanceTo(place('LeftLeg'))-lengths.leg)<1e-3*h,'no limb stretches');
  assert(reach.every(b=>b.getSize(w).length()>.5*h),id+' uses both hands');assert(seen.size>=6,id+' has more than one thing to do');
  if(process.argv.includes('-v'))console.log(id,(worst*57.3).toFixed(0)+'°',where,[...seen].join(' '));
}
assert.equal(manners.size,seated.length,'each has a manner of his own');
// a mirrored passage is the same passage from the other side
const a={q:Array.from({length:14},()=>new T.Quaternion()),sway:new T.Vector3()},b={q:a.q.map(q=>q.clone()),sway:new T.Vector3()};
sample('summon',.6,false,a);sample('summon',.6,true,b);
v.set(-1,0,0).applyQuaternion(a.q[11]);w.set(1,0,0).applyQuaternion(b.q[7]);assert(Math.abs(v.x+w.x)+Math.abs(v.y-w.y)+Math.abs(v.z-w.z)<1e-3);
console.log(`oratory and grip ok: ${seated.length} philosophers, ${(spent/frames).toFixed(3)} ms a frame each`);
