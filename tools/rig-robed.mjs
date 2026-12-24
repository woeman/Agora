// Gives a still, robed figure (separate turban, face, robe, mantle, sleeve, hand and shoe parts, arms hanging, facing +z,
// metres) the few bones bestiary/js/counsellor.js poses, and trims it to about 28k triangles. Made for ChatGPT's Ibn Sina,
// Al-Farabi and Al-Ghazali (v4.1, Dec 22); newer versions with the same part names can be put straight through it.
//   npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp   (outside the repo)
//   node tools/rig-robed.mjs <still.glb> bestiary/models/ph-<id>.glb
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld, simplify, prune, dedup, textureCompress, meshopt} from '@gltf-transform/functions';
import {MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder} from 'meshoptimizer';
import sharp from 'sharp';
const [src, out, target = 28000] = process.argv.slice(2);
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder});
const doc = await io.read(src), root = doc.getRoot(), scene = root.listScenes()[0], buffer = root.listBuffers()[0];
const tris = () => root.listMeshes().flatMap(m => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
const before = tris();
await doc.transform(weld(), simplify({simplifier: MeshoptSimplifier, ratio: target / before, error: .004}));

// name: [parent, position]. The hands' own Y runs down the fingers, as in the Meshy rigs, so the wand sits the same way.
const BONES = {
  Hips: [null, [0, .93, 0]], Spine: ['Hips', [0, 1.02, 0]], Head: ['Spine', [0, 1.48, 0]],
  LeftArm: ['Spine', [.2, 1.36, 0]], LeftForeArm: ['LeftArm', [.255, 1.1, .02]], LeftHand: ['LeftForeArm', [.23, .85, .085]],
  RightArm: ['Spine', [-.2, 1.36, 0]], RightForeArm: ['RightArm', [-.255, 1.1, .02]], RightHand: ['RightForeArm', [-.23, .85, .085]],
};
const names = Object.keys(BONES), at = n => BONES[n][1], node = {}, ibm = [];
for (const n of names) {
  const [parent, p] = BONES[n], q = parent ? at(parent) : [0, 0, 0], hand = n.endsWith('Hand');
  node[n] = doc.createNode(n).setTranslation(p.map((v, i) => v - q[i])).setRotation(hand ? [0, 0, 1, 0] : [0, 0, 0, 1]);
  (parent ? node[parent] : scene).addChild(node[n]);
  ibm.push(...(hand ? [-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, p[0], p[1], -p[2], 1] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1]));
}
const skin = doc.createSkin('rig').setSkeleton(node.Hips).setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(new Float32Array(ibm)).setBuffer(buffer));
for (const n of names) skin.addJoint(node[n]);

const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function weights(part, [x, y]) {
  const side = x > 0 ? 'Left' : 'Right', chest = step(.92, 1.2, y);
  if (/face/.test(part)) { const h = step(1.43, 1.5, y); return {Head: h, Spine: 1 - h}; }
  if (/turban|eyeball|iris/.test(part)) return {Head: 1};
  if (/shoe/.test(part)) return {Hips: 1};
  if (/hand/.test(part)) { const h = step(.88, .83, y); return {[side + 'Hand']: h, [side + 'ForeArm']: 1 - h}; }
  if (/sleeve/.test(part)) { const s = step(1.43, 1.33, y), f = step(1.17, 1.03, y); return {Spine: 1 - s, [side + 'Arm']: s * (1 - f), [side + 'ForeArm']: s * f}; }
  const drape = .7 * step(.19, .28, Math.abs(x)) * step(1.02, 1.2, y); // the mantle over the upper arm goes some way with it
  return {[side + 'Arm']: drape, Spine: (1 - drape) * chest, Hips: (1 - drape) * (1 - chest)};
}
for (const n of root.listNodes()) {
  const mesh = n.getMesh(); if (!mesh) continue;
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION'), count = pos.getCount(), J = new Uint8Array(count * 4), W = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) Object.entries(weights(n.getName(), pos.getElement(i, []))).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1])
      .forEach(([b, w], k) => { J[i * 4 + k] = names.indexOf(b); W[i * 4 + k] = w; });
    prim.setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(J).setBuffer(buffer));
    prim.setAttribute('WEIGHTS_0', doc.createAccessor().setType('VEC4').setArray(W).setBuffer(buffer));
  }
  n.setSkin(skin);
}
// The plain skin and leather colours were written as sRGB, but glTF reads them as linear, which washes them out.
for (const m of root.listMaterials()) if (!m.getBaseColorTexture()) m.setBaseColorFactor(m.getBaseColorFactor().map((v, i) => i < 3 ? v ** 2.2 : v));
// A quiet breath. The web build only seats a philosopher whose model has an idle clip.
const time = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0, 2, 4])).setBuffer(buffer), idle = doc.createAnimation('idle');
for (const [n, a] of [['Spine', .012], ['Head', -.012]]) {
  const s = doc.createAnimationSampler().setInput(time).setOutput(doc.createAccessor().setType('VEC4').setArray(new Float32Array([0, 0, 0, 1, a, 0, 0, Math.sqrt(1 - a * a), 0, 0, 0, 1])).setBuffer(buffer));
  idle.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node[n]).setTargetPath('rotation').setSampler(s));
}
await doc.transform(textureCompress({encoder: sharp, targetFormat: 'jpeg', quality: 84, resize: [1024, 1024]}), prune({keepLeaves: true}), dedup(), meshopt({encoder: MeshoptEncoder, level: 'medium'}));
await io.write(out, doc);
console.log(out, 'tris', before, '->', tris());
