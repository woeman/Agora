// Shrinks a Meshy GLB for the Bestiary (about 1 to 2 MB): welds and simplifies the mesh with meshoptimizer to a
// target triangle count, and re-encodes textures as JPEG (1024 colour, 512 for normal and roughness), so no decoder is needed.
//   npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp   (outside the repo)
//   node tools/glb-shrink.mjs <meshy.glb> bestiary/models/<id>.glb 28000
// Then measure the eyes from a render and add them to bestiary/js/model-eyes.js.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld, simplify, prune, dedup, textureCompress} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
const [src, out, target] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const count = () => { let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += p.getIndices().getCount() / 3; return t; };
const before = count();
await doc.transform(weld());
let ratio = +target / count();
for (let k = 0; k < 4 && count() > +target * 1.15; k++) {
  await doc.transform(simplify({simplifier: MeshoptSimplifier, ratio: Math.min(1, +target / count()), error: 0.02 * (k + 1)}));
}
const mat = doc.getRoot().listMaterials()[0];
const base = mat.getBaseColorTexture();
for (const t of doc.getRoot().listTextures()) {
  const s = t === base ? 1024 : 512;
  const buf = await sharp(Buffer.from(t.getImage())).resize(s, s).jpeg({quality: t === base ? 82 : 78}).toBuffer();
  t.setImage(new Uint8Array(buf)).setMimeType('image/jpeg').setURI('');
}
await doc.transform(prune(), dedup());
await io.write(out, doc);
console.log(out, 'tris', before, '->', count());
