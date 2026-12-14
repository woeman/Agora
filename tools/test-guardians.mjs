// node tools/test-guardians.mjs (Node 22.15+). Exercise the same loader,
// skin clones, poses and material hooks as the game without a WebGL context.
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {RIGGED} from '../bestiary/js/roster.js';
import {byId, REALMS} from '../bestiary/js/data.js';

const vendor = new URL('../bestiary/js/vendor/', import.meta.url);
registerHooks({resolve(specifier, context, next) {
  if (specifier === 'three')
    return {shortCircuit:true, url:new URL('three.module.min.js', vendor).href};
  return next(specifier, context);
}});
const T = await import('three');
const {GLTFLoader} = await import('../bestiary/js/vendor/addons/loaders/GLTFLoader.js');
const {prepareModel, skinClone} = await import('../bestiary/js/pose.js');
const {regalia} = await import('../bestiary/js/regalia.js');
// GLTFLoader still resolves embedded images and binds their texture slots.
globalThis.self = globalThis;
globalThis.createImageBitmap = async blob => {
  assert.ok(blob.size > 0);
  return {width:1, height:1};
};
const loader = new GLTFLoader();
const joints = {
  bahamut: ['fin_L_02', 'fin_R_02'],
  girtablilu: ['pincer0', 'pincer1'],
  karkadann: ['front_leg_R_03', 'front_leg_L_03'],
  garuda: ['paw_R', 'paw_L'],
  kraken: ['tentacle_3_04', 'tentacle_4_04'],
  lamassu: ['primaries_L', 'primaries_R'],
};

function materialTest(id, material) {
  // A cloned instance may already own a motion or flame shader.
  const mesh = new T.SkinnedMesh(new T.BufferGeometry(), material.clone());
  const mat = mesh.material;
  mat.onBeforeCompile = shader => { shader.uniforms.motion = {value: 1}; };
  mat.customProgramCacheKey = () => 'motion';
  regalia(id, mesh);
  regalia(id, mesh);
  const shader = {...T.ShaderLib.standard, uniforms:{}};
  mat.onBeforeCompile(shader);
  assert.equal(shader.uniforms.motion.value, 1);
  assert.equal(shader.fragmentShader.split('uniform vec3 originEnamel').length, 2, id);
  assert.equal(shader.fragmentShader.split('vec3 pigment =').length, 2, id);
  assert.ok(shader.uniforms.originLight.value.equals(new T.Color(REALMS[byId[id].realm].col)), id);
  assert.match(mat.customProgramCacheKey(), /^motion\//);
}

function rigTest(id, gl, scene) {
  for (const bone of joints[id]) assert.ok(scene.getObjectByName(bone)?.isBone, id+' '+bone);
  const mixer = new T.AnimationMixer(scene);
  const v = new T.Vector3();
  for (const name of ['idle','walk','attack','cast']) {
    const clip = T.AnimationClip.findByName(gl.animations, name);
    assert.ok(clip?.duration > 0, id+' '+name);
    mixer.stopAllAction();
    mixer.clipAction(clip).play();
    mixer.setTime(.4 * clip.duration);
    scene.updateMatrixWorld(true);
    scene.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const a = o.geometry.attributes;
      const bones = o.skeleton.bones;
      for (let i=0; i<a.position.count; i++) {
        o.getVertexPosition(i, v);
        assert.ok(Number.isFinite(v.lengthSq()), id);
        if (name !== 'idle') continue;
        const bone = bones[a.skinIndex.getX(i)].name;
        if (id === 'garuda') assert.notEqual(bone, 'ledge');
        if (id === 'karkadann' && a.position.getY(i) < -.57) {
          assert.match(bone, /_leg_[LR]_03$/);
          assert.ok(a.skinWeight.getX(i) > .999, 'hoof must stay rigid');
        }
      }
    });
  }
}

let count = 0;
for (const id of RIGGED) {
  if (id.startsWith('ph-')) continue;
  const data = await readFile(new URL('../bestiary/models/'+id+'.glb', import.meta.url));
  const gl = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset+data.length), '');
  const model = prepareModel(id, gl);
  model.traverse(o => { if (o.isSkinnedMesh) materialTest(id, o.material); });
  if (joints[id]) rigTest(id, gl, skinClone(model));
  count++;
}
console.log('Checked', count, 'champions and', Object.keys(joints).length, 'revised rigs.');
