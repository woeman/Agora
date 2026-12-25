// Brings a dense sculpture (2 million triangles, about 100 MB) down to the game's size and keeps its detail:
//   node tools/creature-bake.mjs <dense.glb> <out.glb> [triangles 60000]
// The mesh is simplified over the same texture layout, then the lost shape is baked into the normal map (blender/bake-creature.py).
// Needs what tools/rig-creature.mjs needs. The board draws lighter copies of its own (bestiary/js/detail.js).
import {createRequire} from 'node:module';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, rmSync, readFileSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
const [src, out, want = '60000'] = process.argv.slice(2);
if (!out) { console.error('node tools/creature-bake.mjs <dense.glb> <out.glb> [triangles]'); process.exit(2); }
const from = createRequire((process.env.NODE_MODULES_DIR ?? process.cwd()).replace(/node_modules\/?$/, '') + '/x.js');
const load = async n => { try { return await import(pathToFileURL(from.resolve(n)).href); } catch { return import(n); } };
const {NodeIO} = await load('@gltf-transform/core'), {ALL_EXTENSIONS} = await load('@gltf-transform/extensions');
const {weld, simplify, prune, dedup} = await load('@gltf-transform/functions'), {MeshoptSimplifier} = await load('meshoptimizer');
const sharp = (await load('sharp')).default; await MeshoptSimplifier.ready;
const SIZE = {colour: 1536, normal: 1024, surface: 512}; // about what the largest champions already cost a phone's memory
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), dir = mkdtempSync(join(tmpdir(), 'bake-'));
try {
  const doc = await io.read(src), light = join(dir, 'light.glb'), png = join(dir, 'normal.png');
  const count = () => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
  const before = count(); await doc.transform(weld());
  for (let k = 0; k < 5 && count() > want * 1.1; k++) await doc.transform(simplify({simplifier: MeshoptSimplifier, ratio: want / count(), error: .002 * 2 ** k}));
  await doc.transform(prune()); await io.write(light, doc);
  const run = spawnSync(process.env.PYTHON ?? 'python3', ['-I', join(dirname(fileURLToPath(import.meta.url)), '../blender/bake-creature.py'), '--', src, light, png, String(SIZE.normal)], {encoding: 'utf8', maxBuffer: 1 << 28});
  if (run.status || !/^BAKED/m.test(run.stdout)) throw Error((run.stdout + run.stderr).slice(-2500));
  const mat = doc.getRoot().listMaterials()[0], fit = async (tex, bytes, size, quality) => tex.setImage(new Uint8Array(await sharp(bytes).resize(size, size, {kernel: 'lanczos3'}).jpeg({quality, chromaSubsampling: '4:4:4'}).toBuffer())).setMimeType('image/jpeg').setURI('');
  const colour = mat.getBaseColorTexture(), surface = mat.getMetallicRoughnessTexture(), normal = mat.getNormalTexture() ?? doc.createTexture('normal');
  mat.setNormalTexture(normal).setNormalScale(1); mat.setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]);
  await Promise.all([fit(colour, Buffer.from(colour.getImage()), SIZE.colour, 86), surface && fit(surface, Buffer.from(surface.getImage()), SIZE.surface, 84), fit(normal, readFileSync(png), SIZE.normal, 88)]);
  await doc.transform(prune(), dedup()); await io.write(out, doc);
  console.log(`${out}: ${before} -> ${count()} triangles, ${(statSync(src).size / 1048576).toFixed(0)} -> ${(statSync(out).size / 1048576).toFixed(1)} MB`);
} finally { rmSync(dir, {recursive: true, force: true}); }
