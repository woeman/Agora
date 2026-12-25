// Packs a rigged Meshy philosopher, or his lectern, for the court's sidelines (Dec 25): trims the mesh, keeps the fine
// colour, normal and roughness maps at sizes that suit the board, and leaves only a quiet breath of an animation.
//   npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp   (outside the repo)
//   node tools/pack-counsel.mjs <meshy.glb> bestiary/models/ph-<id>.glb [triangles] [colour px] [normal px]
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld, simplify, prune, dedup, meshopt} from '@gltf-transform/functions';
import {MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder} from 'meshoptimizer';
import sharp from 'sharp';
const [src, out, target = 36000, colour = 2048, fine = 1024] = process.argv.slice(2);
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder});
const doc = await io.read(src), root = doc.getRoot(), buffer = root.listBuffers()[0];
const tris = () => root.listMeshes().flatMap(m => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
const before = tris();
await doc.transform(weld(), simplify({simplifier: MeshoptSimplifier, ratio: Math.min(1, target / before), error: .003}));
// three.js works the tangents out in the shader; the stored ones only cost memory.
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) p.setAttribute('TANGENT', null);
const mat = root.listMaterials()[0].setAlphaMode('OPAQUE').setDoubleSided(false);
// The courts have no reflections to mirror, so true metal turns black: gold thread keeps only a little of its sheen.
mat.setMetallicFactor(.25);
for (const t of root.listTextures()) {
  const s = +(t === mat.getBaseColorTexture() ? colour : t === mat.getNormalTexture() ? fine : 512);
  const image = await sharp(Buffer.from(t.getImage())).resize(s, s).jpeg({quality: t === mat.getBaseColorTexture() ? 84 : 82, chromaSubsampling: '4:4:4'}).toBuffer();
  t.setImage(new Uint8Array(image)).setMimeType('image/jpeg').setURI('');
}
for (const a of root.listAnimations()) { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); }
const bone = n => root.listNodes().find(o => o.getName() === n);
if (bone('Head')) { // the web build only seats a philosopher whose model has an idle clip
  const time = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0, 2, 4])).setBuffer(buffer), idle = doc.createAnimation('idle');
  for (const [n, a] of [['Spine', .012], ['Head', -.012]]) {
    const [x, y, z, w] = bone(n).getRotation(), c = Math.sqrt(1 - a * a); // rest, then turned a touch about its own x
    const s = doc.createAnimationSampler().setInput(time).setOutput(doc.createAccessor().setType('VEC4').setBuffer(buffer)
      .setArray(new Float32Array([x, y, z, w, x * c + w * a, y * c + z * a, z * c - y * a, w * c - x * a, x, y, z, w])));
    idle.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(bone(n)).setTargetPath('rotation').setSampler(s));
  }
}
await doc.transform(prune({keepLeaves: true}), dedup(), meshopt({encoder: MeshoptEncoder, level: 'medium'}));
await io.write(out, doc);
console.log(out, 'tris', before, '->', tris());
