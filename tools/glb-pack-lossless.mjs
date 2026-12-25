// Packs a champion GLB for download without changing a single vertex, weight, triangle or keyframe: only the way its
// numbers are stored. For models whose effects read exact vertices (Nasnas, Pazuzu, the great serpents), where
// tools/glb-smooth.mjs, which simplifies and quantises, must not be used. The vendored GLTFLoader unpacks it by default.
//   npm i @gltf-transform/core @gltf-transform/extensions meshoptimizer   (outside the repo)
//   node tools/glb-pack-lossless.mjs <file.glb> [more.glb ...]            rewrites each file in place, if it gets smaller
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
import {readFileSync,writeFileSync} from 'node:fs';
await MeshoptEncoder.ready;await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
// Everything the numbers are for, in the order the model lists it.
const numbers=doc=>{
  const out=[],put=(what,a,tri)=>{if(a)out.push([what,a.getType(),a.getComponentType(),a.getNormalized(),a.getArray(),tri])},root=doc.getRoot();
  root.listMeshes().forEach((m,i)=>m.listPrimitives().forEach((p,j)=>{
    put(`${i}.${j} index`,p.getIndices(),true);
    for(const s of p.listSemantics())put(`${i}.${j} ${s}`,p.getAttribute(s));
    p.listTargets().forEach((t,k)=>{for(const s of t.listSemantics())put(`${i}.${j} ${k} ${s}`,t.getAttribute(s))});
  }));
  root.listSkins().forEach((k,i)=>put('skin '+i,k.getInverseBindMatrices()));
  root.listAnimations().forEach((a,i)=>a.listChannels().forEach((c,j)=>{
    const at=`${i}.${j} ${c.getTargetNode()?.getName()} ${c.getTargetPath()} ${c.getSampler().getInterpolation()}`;
    put(at+' in',c.getSampler().getInput());put(at+' out',c.getSampler().getOutput());
  }));
  return out;
};
// A triangle may be stored starting from another of its corners. That is the same triangle.
const turn=a=>{const out=a.slice();for(let i=0;i<a.length;i+=3){const k=[a[i],a[i+1],a[i+2]],m=k.indexOf(Math.min(...k));for(let j=0;j<3;j++)out[i+j]=k[(m+j)%3]}return out};
for(const file of process.argv.slice(2)){
  const before=readFileSync(file),doc=await io.readBinary(new Uint8Array(before));
  if(doc.getRoot().listExtensionsUsed().some(e=>e.extensionName==='EXT_meshopt_compression')){console.log(file,'is packed already');continue}
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
  const after=await io.writeBinary(doc),again=numbers(await io.readBinary(after));
  // every number must come back exactly as it was
  const was=numbers(doc),same=again.length===was.length && was.every(([what,type,kind,norm,a,tri],i)=>{
    const [w,t,k,n,b]=again[i];
    if(w!==what||t!==type||k!==kind||n!==norm||a.length!==b.length)return false;
    const x=tri?turn(a):a,y=tri?turn(b):b;
    for(let j=0;j<x.length;j++)if(x[j]!==y[j])return false;
    return true;
  });
  if(!same){console.log(file,'LEFT ALONE: the numbers did not come back the same');process.exitCode=1;continue}
  if(after.length>before.length*.93){console.log(file,'left alone: nothing to gain');continue}
  writeFileSync(file,after);console.log(file,(before.length/1e6).toFixed(2),'->',(after.length/1e6).toFixed(2),'MB');
}
