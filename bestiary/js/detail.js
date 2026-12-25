// The champions are sculpted at 50,000 to 220,000 triangles, for the Gallery's close-ups. On the board each one is about
// two hundred pixels tall, so most of those triangles were smaller than a pixel, and a full late round drew 2.6 million
// of them every frame (measured Dec 24): the biggest steady load in the game. Here every model also gets lighter
// triangle lists over the same vertices, textures and skeleton. The board draws the lightest one that stays within about
// a pixel of the sculpture at the current zoom, and the full sculpture as soon as the camera comes close. Its shadow,
// which was drawn part by part from the full sculpture, comes from one small solid instead.
import * as T from 'three';

const ERRORS=[.0025,.0052];   // how far each lighter list may stray, in board tiles for a champion of size 1
const PIXELS=1.1;             // ... and how many screen pixels that may be
const SMALL=600;              // meshes under this many triangles are left alone
const WAIT=2500;              // a model never waits longer than this for its lighter copies

let worker,broken=false,serial=0;
const waiting=new Map();
function ask(job,move){
  if(broken || typeof Worker==='undefined')return Promise.resolve(null);
  try{
    if(!worker){
      worker=new Worker(new URL('./detail-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{waiting.get(data.id)?.(data);waiting.delete(data.id)};
      worker.onerror=()=>{broken=true;for(const done of waiting.values())done(null);waiting.clear();worker.terminate()};
    }
    const id=++serial;
    return new Promise(done=>{
      waiting.set(id,done);
      worker.postMessage({id,...job},move);
      setTimeout(()=>{if(waiting.delete(id))done(null)},WAIT);
    });
  }catch{broken=true;return Promise.resolve(null)}
}

// How much a mesh's own units grow on the way to the board. A skinned mesh takes this from its bones, not its node.
const _a=new T.Vector3(),_raw=new T.Box3(),_put=new T.Box3();
function growth(o){
  const p=o.geometry.attributes.position,step=Math.max(1,Math.floor(p.count/60));
  _raw.makeEmpty();_put.makeEmpty();
  for(let i=0;i<p.count;i+=step){
    _raw.expandByPoint(_a.fromBufferAttribute(p,i));
    _put.expandByPoint(o.getVertexPosition(i,_a).applyMatrix4(o.matrixWorld));
  }
  const raw=_raw.getSize(_a).length(),put=_put.getSize(_a).length();
  return raw>0?put/raw:0;
}

function bounds(o,step){
  const s=new T.Sphere();s.makeEmpty();
  for(let i=0;i<o.geometry.attributes.position.count;i+=step)s.expandByPoint(o.getVertexPosition(i,_a));
  if(step>1)s.radius*=1.2;
  return s;
}

const solid=o=>o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material);
// Cut-out and moving-cloth surfaces keep casting their own shadow.
const plainCaster=o=>o.isSkinnedMesh && !o.material.alphaTest && !o.material.alphaMap && !o.customDepthMaterial &&
  !o.morphTargetInfluences?.length;

// The philosophers came in with a separate skeleton for every garment, fourteen each, and each one was worked out and sent
// to the graphics card in every frame. Join them: one skeleton that holds every bone they use, and the skins renumbered.
export function oneSkeleton(model){
  const skins=[];model.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)});
  const old=new Set(skins.map(o=>o.skeleton));
  if(old.size<2)return;
  const bones=[],inverses=[],places=new Map(),numbers=new Map();
  for(const s of old)numbers.set(s,s.bones.map((bone,i)=>{
    // the same bone can be bound in two ways, so it is known by both
    const key=bone.uuid+s.boneInverses[i].elements.map(x=>x.toFixed(6)).join();
    if(!places.has(key)){places.set(key,bones.length);bones.push(bone);inverses.push(s.boneInverses[i]);}
    return places.get(key);
  }));
  const whole=new T.Skeleton(bones,inverses),owner=new Map();
  for(const o of skins){
    const map=numbers.get(o.skeleton),{skinIndex:from}=o.geometry.attributes;
    if(owner.has(o.geometry) && owner.get(o.geometry)!==o.skeleton)o.geometry=o.geometry.clone();
    if(owner.get(o.geometry)!==o.skeleton){
      owner.set(o.geometry,o.skeleton);
      const to=new (bones.length>255?Uint16Array:Uint8Array)(from.count*4);
      for(let i=0;i<from.count;i++)for(let j=0;j<4;j++)to[i*4+j]=map[from.getComponent(i,j)]??0;
      o.geometry.setAttribute('skinIndex',new T.BufferAttribute(to,4));
    }
    o.bind(whole,o.bindMatrix);
  }
  for(const s of old)s.dispose();
}

// Prepare a loaded model, before it is first shown. `casts` says which of its meshes throw a shadow on the board.
export async function lighten(model,casts,seams=false){
  oneSkeleton(model);
  model.updateMatrixWorld(true);
  const list=[],arrays=[],known=new Map();
  model.traverse(o=>{list.push(o)});
  const take=a=>{if(!known.has(a)){known.set(a,arrays.length);arrays.push(a)}return known.get(a)};
  const attr=a=>a && {array:take(a.isInterleavedBufferAttribute?a.data.array:a.array),size:a.itemSize,normalized:a.normalized,
    offset:a.isInterleavedBufferAttribute?a.offset:0,stride:a.isInterleavedBufferAttribute?a.data.stride:a.itemSize};
  // three.js sorts by a moving skin's bounds, and works them out from every vertex the first time it is drawn (160 ms for a
  // late round). Give each skin its bounds here; copies inherit them.
  for(const o of list)if(o.isSkinnedMesh && o.boundingSphere===null)o.boundingSphere=bounds(o,o.material?.transparent?1:Math.ceil(o.geometry.attributes.position.count/60));
  const meshes=list.map(o=>{
    const g=o.geometry;
    if(!solid(o) || !g?.index || g.index.count<SMALL*3 || g.groups.length || !g.attributes.position)return null;
    const {position,normal,uv,color}=g.attributes;
    return {count:position.count,position:attr(position),normal:attr(normal),uv:attr(uv),color:attr(color),index:take(g.index.array),scale:growth(o),seams};
  });
  // One shadow solid needs one skeleton. The parts are joined in its bind space.
  const casters=list.map((o,i)=>[o,i]).filter(([o])=>solid(o) && casts(o) && plainCaster(o));
  const bones=casters[0]?.[0].skeleton,share=casters.filter(([o])=>o.skeleton===bones);
  const cast=share.map(([o])=>{
    const {position,skinIndex,skinWeight}=o.geometry.attributes,index=o.geometry.index;
    return {count:position.count,position:attr(position),skinIndex:attr(skinIndex),skinWeight:attr(skinWeight),
      index:index?take(index.array):null,bind:o.bindMatrix.elements.slice(),
      bound:growth(o)/(new T.Vector3().setFromMatrixScale(o.bindMatrix).x||1)};
  });
  if(!meshes.some(Boolean) && !cast.length)return null;
  // The model keeps its own arrays. The worker gets copies, so nothing here can change under it.
  const copies=arrays.map(a=>a.slice());
  const made=await ask({arrays:copies,meshes,cast,errors:ERRORS},copies.map(a=>a.buffer));
  if(!made || made.error)return null;
  const levels=new Map();
  made.lists.forEach((lists,i)=>{
    if(!lists?.some(Boolean))return;
    const full=list[i].geometry;
    let last=full;
    levels.set(i,[full,...lists.map(index=>{
      if(!index)return last;
      const g=new T.BufferGeometry();
      // the same attribute objects, so the graphics card keeps one copy of the vertices
      for(const [name,a] of Object.entries(full.attributes))g.setAttribute(name,a);
      Object.assign(g.morphAttributes,full.morphAttributes);g.morphTargetsRelative=full.morphTargetsRelative;
      g.setIndex(new T.BufferAttribute(index,1));
      g.boundingBox=full.boundingBox;g.boundingSphere=full.boundingSphere;g.name=full.name;g.userData=full.userData;
      return last=g;
    })]);
  });
  let shade=null;
  if(made.shade){
    const g=new T.BufferGeometry(),{position,skinIndex,skinWeight,index}=made.shade;
    g.setAttribute('position',new T.BufferAttribute(position,3));
    g.setAttribute('skinIndex',new T.BufferAttribute(skinIndex,4));
    g.setAttribute('skinWeight',new T.BufferAttribute(skinWeight,4));
    g.setIndex(new T.BufferAttribute(index,1));
    shade={geometry:g,parts:share.map(([,i])=>i)};
  }
  return {levels,shade};
}

// A figure has just been given its copy of the model: note its parts, and hang its shadow solid on it.
export function wear(f,copy,made){
  f.detail=null;
  // The board keeps every champion in view. Working out a moving skin's bounds cost up to 20 ms per champion.
  copy.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false});
  if(!made)return;
  const list=[];copy.traverse(o=>{list.push(o)});
  const parts=[];
  for(const [i,geometries] of made.levels)if(list[i]?.geometry===geometries[0])parts.push({mesh:list[i],geometries});
  f.detail={parts,level:0,shade:null,cast:[]};
  const cast=made.shade?.parts.map(i=>list[i]);
  if(cast?.every(o=>o?.isSkinnedMesh && o.castShadow && o.skeleton===cast[0].skeleton)){
    const m=cast[0].material,shade=new T.SkinnedMesh(made.shade.geometry,new T.MeshBasicMaterial({
      side:cast.every(o=>o.material.side===m.side)?m.side:T.DoubleSide,clippingPlanes:m.clippingPlanes,clipShadows:m.clipShadows
    }));
    shade.name='Shadow solid';shade.castShadow=true;shade.frustumCulled=false;shade.visible=false;shade.boundingSphere=new T.Sphere();shade.raycast=()=>{};
    cast[0].parent.add(shade);shade.updateMatrixWorld(true);
    shade.bind(cast[0].skeleton,new T.Matrix4());
    f.detail.shade=shade;f.detail.cast=cast;
  }
}
export function shed(f){f.detail?.shade?.material.dispose();f.detail=null;}

const _b=new T.Vector3(),_c=new T.Vector3(),_d=new T.Vector3();
// Screen pixels per tile where this figure stands.
function sharpness(camera,height,at){
  if(camera.isOrthographicCamera)return height*camera.zoom/(camera.top-camera.bottom);
  const depth=Math.max(.5,_b.copy(at).applyMatrix4(camera.matrixWorldInverse).z*-1);
  return height*camera.projectionMatrix.elements[5]/(2*depth);
}
export function setLevel(f,level){
  const d=f.detail;if(!d || d.level===level)return;
  for(const {mesh,geometries} of d.parts){
    // something else may have dressed this mesh since: leave that alone
    if(mesh.geometry===geometries[d.level])mesh.geometry=geometries[level];
  }
  d.level=level;
}
export function chooseDetail(board,camera=board.C){
  const height=board.R.domElement.height;
  if(!height)return;
  camera.updateMatrixWorld();
  for(const f of board.standing()){
    if(!f.detail)continue;
    const px=sharpness(camera,height,_c.setFromMatrixPosition(f.body.matrixWorld))*(_d.setFromMatrixScale(f.body.matrixWorld).x||1);
    let level=0;
    // a little give when stepping back up, so a drifting camera doesn't flip between the two
    ERRORS.forEach((error,i)=>{if(error*px<=PIXELS*(f.detail.level>i?1.12:1))level=i+1});
    setLevel(f,level);
  }
}

// three.js draws shadows inside its own frame. Swap the solids in just for that part.
export function shadowSolids(renderer,figures){
  const pass=renderer.shadowMap,draw=pass.render;
  pass.render=function(...args){
    const back=[];
    for(const f of figures()){
      const d=f.detail;
      if(!d?.shade || !f.g.visible || !d.cast.every(o=>o.visible && o.castShadow && o.parent))continue;
      d.shade.visible=true;
      for(const o of d.cast)o.castShadow=false;
      back.push(d);
    }
    try{return draw.apply(this,args)}
    finally{for(const d of back){d.shade.visible=false;for(const o of d.cast)o.castShadow=true}}
  };
}
