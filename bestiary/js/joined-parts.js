// Many champions are sculpted in dozens of materials: the Marid was drawn in 45 pieces, the White Div in 31 (measured
// Dec 25). Most of those pieces have the same textures and the same shader, and differ only in a few numbers: colour,
// roughness, metal, glow, relief. Draw such pieces as one. Each corner knows which piece it belongs to, and the shader looks that
// piece's numbers up in a small table. The pieces themselves stay in the figure as handles: spells and rank effects go on
// changing their materials, and `gather` copies the numbers over before each frame. When a piece is changed in any other
// way (hidden, or given another material), its group goes back to being drawn piece by piece until that is over.
import * as T from 'three';

export const JOINED='Joined parts';
const SEEN=['r','g','b'];
// What the table holds, so what may differ between the pieces of a group.
const FREE=new Set(['uuid','id','_listeners','name','version','needsUpdate','userData','color','roughness','metalness','emissive','emissiveIntensity','envMapIntensity','normalScale']);

let numbers=0;
const known=new WeakMap();
const number=o=>{if(!known.has(o))known.set(o,++numbers);return known.get(o)};
const print=v=>v===null || typeof v!=='object' && typeof v!=='function' ? String(v)
  : v.isColor || v.isVector2 || v.isVector3 || v.isEuler ? v.toArray().join() : Array.isArray(v) ? '['+v.map(print)+']'
  : v.isTexture || v.isPlane ? '#'+number(v) : Object.getPrototypeOf(v)===Object.prototype ? JSON.stringify(v) : '#'+number(v);

// Two materials can only share a drawing call if their finished shaders and everything else they send are the same. Effects
// add their own lines and clocks to a shader as it is built, so have them do it here, on a trial copy of the text.
function look(m){
  const plain=T.ShaderLib[m.isMeshPhysicalMaterial?'physical':'standard'];
  const trial={uniforms:{},vertexShader:plain.vertexShader,fragmentShader:plain.fragmentShader,defines:{}};
  m.onBeforeCompile(trial);
  let key=trial.vertexShader+trial.fragmentShader+m.customProgramCacheKey();
  for(const [k,u] of Object.entries(trial.uniforms))key+=k+number(u);
  for(const k of Object.keys(m))if(!FREE.has(k) && k!=='onBeforeCompile' && k!=='customProgramCacheKey')key+='|'+k+print(m[k]);
  if(!m.envMap)key+='|env'+m.envMapIntensity;
  return key;
}
const fits=o=>o.isSkinnedMesh && o.visible && o.layers.mask===1 && !Array.isArray(o.material) && o.material.isMeshStandardMaterial &&
  !o.material.transparent && !o.customDepthMaterial && !o.children.length && !o.geometry.groups.length &&
  o.geometry.index && o.geometry.drawRange.count===Infinity && !Object.hasOwn(o,'onBeforeRender') && !Object.hasOwn(o,'onAfterRender') &&
  Object.values(o.geometry.attributes).every(a=>!a.isInstancedBufferAttribute);
const shape=o=>Object.entries(o.geometry.attributes).sort(([a],[b])=>a<b?-1:1)
  .map(([n,a])=>[n,a.itemSize,a.normalized,a.array.constructor.name].join()).join(';')+
  Object.entries(o.geometry.morphAttributes).map(([n,l])=>n+l.map(a=>[a.itemSize,a.normalized,a.array.constructor.name].join())).join(';')+
  o.geometry.morphTargetsRelative+JSON.stringify(o.morphTargetDictionary||0);

// Rippling cloth can only be joined where every clip moves the pieces alike.
function sway(o,clips){
  if(!o.morphTargetInfluences?.length)return '';
  const own=o.name+'.morphTargetInfluences';
  return clips.map(c=>c.tracks.filter(t=>t.name===own).map(t=>[...t.times,...t.values].join()).join('/')).join('|');
}
function plan(skins,cast,clips){
  const groups=new Map(),looks=new Map();
  skins.forEach((o,i)=>{
    if(!fits(o))return;
    if(!looks.has(o.material))looks.set(o.material,look(o.material));
    const key=[number(o.parent),number(o.skeleton),o.bindMode,o.matrix.elements,o.bindMatrix.elements,o.renderOrder,o.receiveShadow,
      o.castShadow,cast.has(o),shape(o),sway(o,clips),looks.get(o.material)].join('/');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(i);
  });
  return [...groups.values()].filter(g=>g.length>1);
}

// One geometry out of several, at each level of detail (detail.js).
function weld(members){
  const levels=Math.max(...members.map(m=>m.length)),full=members.map(m=>m[0]),starts=[];
  let count=0;
  for(const g of full){starts.push(count);count+=g.attributes.position.count;}
  const lay=pick=>{
    const a=pick(full[0]),n=a.itemSize,all=new a.array.constructor(count*n);
    full.forEach((g,k)=>{
      const from=pick(g),at=starts[k]*n;
      if(!from.isInterleavedBufferAttribute){all.set(from.array.subarray(0,from.count*n),at);return;}
      const {array,stride}=from.data;
      for(let i=0;i<from.count;i++)for(let j=0;j<n;j++)all[at+i*n+j]=array[i*stride+from.offset+j];
    });
    return new T.BufferAttribute(all,n,a.normalized);
  };
  const attributes={},morphs={};
  for(const name of Object.keys(full[0].attributes))attributes[name]=lay(g=>g.attributes[name]);
  for(const [name,list] of Object.entries(full[0].morphAttributes))morphs[name]=list.map((_,i)=>lay(g=>g.morphAttributes[name][i]));
  const piece=new Uint8Array(count);
  full.forEach((g,k)=>piece.fill(k,starts[k],starts[k]+g.attributes.position.count));
  attributes.aPiece=new T.BufferAttribute(piece,1);
  return Array.from({length:levels},(_,level)=>{
    const lists=members.map(m=>m[Math.min(level,m.length-1)].index);
    const index=new (count>65535?Uint32Array:Uint16Array)(lists.reduce((n,l)=>n+l.count,0));
    let at=0;
    lists.forEach((l,k)=>{for(let i=0;i<l.count;i++)index[at++]=l.array[i]+starts[k];});
    const g=new T.BufferGeometry();
    for(const [name,a] of Object.entries(attributes))g.setAttribute(name,a);
    Object.assign(g.morphAttributes,morphs);g.morphTargetsRelative=full[0].morphTargetsRelative;
    g.setIndex(new T.BufferAttribute(index,1));
    return g;
  });
}

const swap=(text,from,to)=>{if(!text.includes(from))throw Error('Joined parts: no '+from);return text.replace(from,to)};
function table(first,size){
  const m=first.clone(),shine=!!first.envMap,bumps=!!first.normalMap,data={a:new Float32Array(size*4),b:new Float32Array(size*4),c:new Float32Array(size*3)};
  m.name=JOINED;m.clippingPlanes=first.clippingPlanes;
  m.onBeforeCompile=function(shader,renderer){
    first.onBeforeCompile.call(this,shader,renderer);
    shader.uniforms.pieceA={value:data.a};shader.uniforms.pieceB={value:data.b};shader.uniforms.pieceC={value:data.c};
    const ways='flat varying vec4 vPieceA;\nflat varying vec4 vPieceB;\nflat varying vec3 vPieceC;\n';
    shader.vertexShader='attribute float aPiece;\nuniform vec4 pieceA['+size+'];\nuniform vec4 pieceB['+size+'];\nuniform vec3 pieceC['+size+'];\n'+ways+
      swap(shader.vertexShader,'void main() {','void main() {\nint piece=int(aPiece+.5);vPieceA=pieceA[piece];vPieceB=pieceB[piece];vPieceC=pieceC[piece];');
    // The shader's own settings become ordinary variables, filled in first thing, so every line after that works as before.
    let text=shader.fragmentShader;
    for(const line of ['vec3 diffuse','vec3 emissive','float roughness','float metalness'])text=swap(text,'uniform '+line+';',line+';');
    if(shine)text=swap(text,'#include <envmap_common_pars_fragment>',swap(T.ShaderChunk.envmap_common_pars_fragment,'uniform float envMapIntensity;','float envMapIntensity;'));
    if(bumps)text=swap(text,'#include <normalmap_pars_fragment>',swap(T.ShaderChunk.normalmap_pars_fragment,'uniform vec2 normalScale;','vec2 normalScale;'));
    shader.fragmentShader=ways+swap(text,'void main() {','void main() {\ndiffuse=vPieceA.rgb;roughness=vPieceA.a;emissive=vPieceB.rgb;metalness=vPieceB.a;'+
      (shine?'\n#ifdef USE_ENVMAP\nenvMapIntensity=vPieceC.x;\n#endif':'')+(bumps?'\n#ifdef USE_NORMALMAP_TANGENTSPACE\nnormalScale=vPieceC.yz;\n#endif':''));
  };
  m.customProgramCacheKey=()=>first.customProgramCacheKey()+'-joined-'+size+shine+bumps;
  return {material:m,data};
}

function fill({parts,data}){
  for(let i=0,k=0,c=0;i<parts.length;i++,k+=4,c+=3){
    const m=parts[i].own,g=m.emissiveIntensity;
    for(let j=0;j<3;j++){data.a[k+j]=m.color[SEEN[j]];data.b[k+j]=m.emissive[SEEN[j]]*g;}
    data.a[k+3]=m.roughness;data.b[k+3]=m.metalness;data.c[c]=m.envMapIntensity;data.c[c+1]=m.normalScale.x;data.c[c+2]=m.normalScale.y;
  }
}

// Join a figure's pieces, once it is fully dressed. `m` is its loaded model, which keeps the welded geometry for the next one.
export function join(f,copy,m){
  part(f);
  const skins=[],cast=new Set(f.detail?.shade?f.detail.cast:[]);
  copy.traverse(o=>{if(o.isSkinnedMesh && o!==f.detail?.shade)skins.push(o)});
  // Working out what fits together takes a few milliseconds. It is the same for every copy that is dressed the same way.
  const dress=[f.cid,f.star,!!f.night,!!f.plat,!!f.shade,!!f.nasEcho,!!f.detail,!!f.detail?.shade,skins.map(o=>o.material.name+o.castShadow+o.visible)].join('|');
  const made=m.joined||=new Map();
  if(!made.has(dress))made.set(dress,plan(skins,cast,[...m.clips||[],...m.jinn?.ambient?[m.jinn.ambient]:[]]).map(members=>({members})));
  const levels=new Map(f.detail?.parts.map(p=>[p.mesh,p.geometries]));
  f.joined=[];
  for(const g of made.get(dress)){
    const own=g.members.map(i=>skins[i]),first=own[0];
    g.geometries||=weld(own.map(o=>levels.get(o)||[o.geometry]));
    const {material,data}=table(first.material,Math.max(8,2**Math.ceil(Math.log2(own.length))));
    const mesh=new T.SkinnedMesh(g.geometries[Math.min(f.detail?.level||0,g.geometries.length-1)],material);
    mesh.name=JOINED;mesh.frustumCulled=false;mesh.boundingSphere=first.boundingSphere;mesh.raycast=()=>{};
    mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.renderOrder=first.renderOrder;
    mesh.matrix.copy(first.matrix);mesh.matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);mesh.bindMode=first.bindMode;
    if(first.morphTargetInfluences){mesh.morphTargetInfluences=first.morphTargetInfluences;mesh.morphTargetDictionary=first.morphTargetDictionary;}
    first.parent.add(mesh);mesh.updateMatrixWorld(true);
    mesh.bind(first.skeleton,first.bindMatrix);
    const group={mesh,data,parts:own.map(o=>({mesh:o,own:o.material})),on:true};
    for(const o of own)o.layers.disableAll();
    if(cast.has(first))f.detail.cast.push(mesh);
    if(f.detail && g.geometries.length>1)f.detail.parts.push({mesh,geometries:g.geometries});
    fill(group);f.joined.push(group);
  }
}
export function part(f){
  for(const {mesh,parts} of f.joined||[]){
    mesh.removeFromParent();mesh.material.dispose();
    for(const p of parts)p.mesh.layers.set(0);
  }
  f.joined=null;
}

// Cloth that ripples is moved piece by piece, and nearly always all pieces alike.
const alike=(a,b)=>a===b || !!a && !!b && a.every((v,i)=>v===b[i]);

// Before the scene is drawn.
export function gather(figures){
  for(const f of figures)for(const g of f.joined||[]){
    const on=g.parts.every(({mesh,own})=>mesh.visible && mesh.material===own && !own.transparent && own.envMap===g.mesh.material.envMap && mesh.parent===g.mesh.parent && alike(mesh.morphTargetInfluences,g.mesh.morphTargetInfluences));
    if(on!==g.on){
      g.on=g.mesh.visible=on;
      for(const {mesh} of g.parts)on?mesh.layers.disableAll():mesh.layers.set(0);
    }
    if(on)fill(g);
  }
}

// While shaders are being built ahead of time, the handles needn't have theirs built too.
export function disguise(root){
  const back=[];
  root.traverse(o=>{
    if(o.name!==JOINED || !o.isSkinnedMesh)return;
    for(const p of o.parent.children)if(p.isSkinnedMesh && !p.layers.mask){back.push([p,p.material]);p.material=o.material;}
  });
  return ()=>{for(const [o,m] of back)o.material=m};
}
export const freeJoined=m=>{for(const groups of m.joined?.values()||[])for(const g of groups)for(const geometry of g.geometries||[])geometry.dispose();m.joined=null};
