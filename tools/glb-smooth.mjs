// Makes a champion GLB light enough to load quickly on a phone without visibly changing it (Will, Dec 17):
// meshes above maxTris are gently simplified, keyframes are resampled, and geometry and animation are
// meshopt-compressed (EXT_meshopt_compression; the vendored GLTFLoader decodes it by default). Textures are untouched.
// Skip models whose effects read exact vertices (Nasnas cloth, Pazuzu gate contact tests).
//   npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer   (outside the repo)
//   node tools/glb-smooth.mjs <in.glb> <out.glb> [maxTris=60000]
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {simplify, weld, resample, meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder, MeshoptSimplifier} from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const [src, out, max = '60000'] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder});
const doc = await io.read(src);
const tris = () => { let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += (p.getIndices()?.getCount() ?? 0) / 3; return t; };
const before = tris();
if (before > +max) {
  await doc.transform(weld());
  await doc.transform(simplify({simplifier: MeshoptSimplifier, ratio: +max / tris(), error: .004}));
}
// One quantisation volume for the whole model keeps a single skin (one bone texture per figure).
await doc.transform(resample(), meshopt({encoder: MeshoptEncoder, level: 'medium', quantizationVolume: 'scene'}));
await io.write(out, doc);
console.log(src.split('/').pop(), 'tris', before, '->', tris());
