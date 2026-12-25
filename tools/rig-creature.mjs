// Gives a still creature model a skeleton and a full set of clips, for free and offline (blender/creatures/README.md).
//   probe a new model:  node tools/rig-creature.mjs probe <still.glb> <yaw> <picture.png>
//   rig it:             node tools/rig-creature.mjs rig <still.glb> <blender/creatures/id.json> <out.glb> [skeleton.png]
//   measure it:         node tools/rig-check.mjs <out.glb>
// Needs, outside the repo:  npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
//                           pip install bpy numpy scipy pillow
// NODE_MODULES_DIR points at that node_modules, PYTHON at the Python that has bpy (both optional).
// It unpacks the GLB (Blender's Python build can't read meshopt), runs blender/rig-creature.py, then compresses the result as
// glb-smooth.mjs does. Textures and the triangle count are left as they were. It never writes into bestiary/models by itself.
import {createRequire} from 'node:module';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
const [mode, src, arg, out, skeleton] = process.argv.slice(2);
if (!['probe', 'rig'].includes(mode) || !out) { console.error('node tools/rig-creature.mjs probe <still.glb> <yaw> <picture.png>\nnode tools/rig-creature.mjs rig <still.glb> <settings.json> <out.glb> [skeleton.png]'); process.exit(2); }
const from = createRequire((process.env.NODE_MODULES_DIR ?? process.cwd()).replace(/node_modules\/?$/, '') + '/x.js');
const load = async n => { try { return await import(pathToFileURL(from.resolve(n)).href); } catch { return import(n); } };
const {NodeIO} = await load('@gltf-transform/core'), {ALL_EXTENSIONS} = await load('@gltf-transform/extensions');
const {dequantize, resample, meshopt} = await load('@gltf-transform/functions'), {MeshoptEncoder, MeshoptDecoder} = await load('meshoptimizer');
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder});
const dir = mkdtempSync(join(tmpdir(), 'rig-'));
try {
  const plain = join(dir, 'plain.glb'), raw = join(dir, 'rigged.glb'), doc = await io.read(src);
  await doc.transform(dequantize());
  for (const e of doc.getRoot().listExtensionsUsed()) if (/meshopt|quantization/i.test(e.extensionName)) e.dispose();
  await io.write(plain, doc);
  const script = join(dirname(fileURLToPath(import.meta.url)), '../blender/rig-creature.py');
  const args = mode === 'probe' ? ['probe', plain, arg, out] : ['rig', plain, arg, raw, '-', ...skeleton ? [skeleton] : []];
  const run = spawnSync(process.env.PYTHON ?? 'python3', ['-I', script, '--', ...args], {encoding: 'utf8', maxBuffer: 1 << 28});
  const text = (run.stdout ?? '') + (run.stderr ?? '');
  console.log(text.split('\n').filter(l => /^(SLICE|PROBE|CLIP|RELAX|CUT|WARNING|EXPORTED|Traceback)|Error/.test(l) && !/draco|meshopt/i.test(l)).join('\n'));
  if (run.error) throw run.error;
  if (run.status || (mode === 'rig' && !/^EXPORTED/m.test(text))) { console.error(text.slice(-2500)); process.exitCode = 1; }
  else if (mode === 'rig') {
    const rigged = await io.read(raw);
    await rigged.transform(resample(), meshopt({encoder: MeshoptEncoder, level: 'medium', quantizationVolume: 'scene'}));
    await io.write(out, rigged);
    console.log(`${out}: ${(statSync(src).size / 1024).toFixed(0)} KB still, ${(statSync(out).size / 1024).toFixed(0)} KB animated`);
  }
} finally { rmSync(dir, {recursive: true, force: true}); }
