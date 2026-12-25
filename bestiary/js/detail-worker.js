// Makes the lighter copies used by detail.js, away from the page's own thread.
// In: a model's vertex data. Out: shorter triangle lists over the same vertices, and one small solid for its shadow.
import {MeshoptSimplifier as S} from './vendor/addons/libs/meshopt_simplifier.module.js';

const UNIT={Int8Array:127,Uint8Array:255,Uint8ClampedArray:255,Int16Array:32767,Uint16Array:65535};
// Unpack one attribute into plain floats, `into` at `at` of every `step`.
function unpack(a,count,arrays,into,step,at,size=a.size){
  const src=arrays[a.array],unit=a.normalized?UNIT[src.constructor.name]||1:1,n=Math.min(size,a.size);
  for(let i=0,j=a.offset;i<count;i++,j+=a.stride){
    for(let k=0;k<n;k++){const v=src[j+k];into[i*step+at+k]=unit===1?v:Math.max(-1,v/unit);}
  }
}
const tight=(index,count)=>count<65536?new Uint16Array(index):index;

// Every triangle list keeps the shape within `error` (in the model's own size), minding the normals, paint and texture.
// `seams`: never join triangles across a cut in the texture. A philosopher's skin is hundreds of small patches, pale face
// beside dark robe, and joining them drew pale slivers down the cloth (Dec 25).
function lighter(mesh,arrays,errors){
  const {count}=mesh,P=new Float32Array(count*3);
  unpack(mesh.position,count,arrays,P,3,0);
  const parts=[['normal',3,.15],['uv',2,1],['color',3,.5]].filter(([key])=>mesh[key]);
  const step=parts.reduce((n,p)=>n+p[1],0),A=new Float32Array(count*Math.max(1,step)),W=[];
  let at=0;
  for(const [key,size,weight] of parts){unpack(mesh[key],count,arrays,A,step,at,size);at+=size;for(let i=0;i<size;i++)W.push(weight);}
  const full=new Uint32Array(arrays[mesh.index]),span=S.getScale(P,3)*mesh.scale;
  let last=full.length;
  return errors.map(error=>{
    if(!span)return null;
    const goal=Math.min(1,error/span),flags=mesh.seams?['Prune']:['Prune','Permissive'];
    const [index]=step?S.simplifyWithAttributes(full,P,3,A,step,W,null,0,goal,flags):S.simplify(full,P,3,0,goal,flags);
    // A mesh that is all fine detail can vanish: keep it whole. A list that saves little isn't worth its memory.
    if(!index.length || index.length>last*.85)return null;
    last=index.length;
    return tight(index,count);
  });
}

// The casting parts as one closed-enough skin: positions in the shared bind space, so one skeleton moves them all.
function shade(cast,arrays){
  let verts=0,tris=0;
  for(const m of cast){verts+=m.count;tris+=m.index==null?m.count:arrays[m.index].length;}
  const P=new Float32Array(verts*3),J=new Uint16Array(verts*4),W=new Float32Array(verts*4),I=new Uint32Array(tris);
  let v=0,n=0;
  for(const m of cast){
    const p=new Float32Array(m.count*3),j=new Float32Array(m.count*4),w=new Float32Array(m.count*4),e=m.bind;
    unpack(m.position,m.count,arrays,p,3,0);unpack(m.skinIndex,m.count,arrays,j,4,0);unpack(m.skinWeight,m.count,arrays,w,4,0);
    for(let i=0;i<m.count;i++){
      const x=p[i*3],y=p[i*3+1],z=p[i*3+2],o=(v+i)*3;
      P[o]=e[0]*x+e[4]*y+e[8]*z+e[12];P[o+1]=e[1]*x+e[5]*y+e[9]*z+e[13];P[o+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
    }
    J.set(j,v*4);W.set(w,v*4);
    const index=m.index==null?null:arrays[m.index],k=index?index.length:m.count;
    for(let i=0;i<k;i++)I[n++]=v+(index?index[i]:i);
    v+=m.count;
  }
  const span=S.getScale(P,3)*cast[0].bound;
  if(!span)return null;
  let [index]=S.simplify(I,P,3,0,Math.min(1,.016/span),['Prune','Permissive']);
  if(index.length>12000)[index]=S.simplifySloppy(I,P,3,null,9000,.04);
  if(!index.length)return null;
  // keep only the vertices still in use
  const slot=new Int32Array(verts).fill(-1);let used=0;
  for(let i=0;i<index.length;i++){const o=index[i];if(slot[o]<0)slot[o]=used++;index[i]=slot[o];}
  const position=new Float32Array(used*3),skinIndex=new Uint16Array(used*4),skinWeight=new Float32Array(used*4);
  for(let o=0;o<verts;o++){
    const s=slot[o];if(s<0)continue;
    for(let k=0;k<3;k++)position[s*3+k]=P[o*3+k];
    for(let k=0;k<4;k++){skinIndex[s*4+k]=J[o*4+k];skinWeight[s*4+k]=W[o*4+k];}
  }
  return {position,skinIndex,skinWeight,index:tight(index,used)};
}

self.onmessage=async({data})=>{
  const {id,arrays,meshes,cast,errors}=data,out={id,lists:[],shade:null};
  try{
    await S.ready;
    out.lists=meshes.map(m=>m?lighter(m,arrays,errors):null);
    if(cast.length)out.shade=shade(cast,arrays);
  }catch(error){out.error=String(error)}
  const move=[];
  for(const l of out.lists)for(const a of l||[])if(a)move.push(a.buffer);
  if(out.shade)for(const a of Object.values(out.shade))move.push(a.buffer);
  postMessage(out,move);
};
