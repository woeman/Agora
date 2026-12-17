#!/usr/bin/env node
// =====================================================================
// AGORA -> Unity: bring the web game's models and painted art into the Unity project.
//
//   npm i @gltf-transform/core @gltf-transform/extensions meshoptimizer sharp     (in any folder outside the repo)
//   node unity/tools/sync-assets.mjs --modules <that folder> [--ranks]
//
// Models  bestiary/models/<id>.glb        -> unity/Agora/Assets/Agora/Models/Champions/<id>.glb
//         bestiary/ranks/nocturne/*.glb   -> unity/Agora/Assets/Agora/Models/Ranks/        (only with --ranks: 168 MB)
//   The web models are meshopt-compressed, which Unity's glTFast reads only with an experimental package. So the
//   compression is undone here (geometry and animation are identical; KHR_mesh_quantization stays, glTFast reads it).
// Art     bestiary/art/<id>.webp          -> .../Resources/AgoraArt/cards/<id>.png          (Unity can't import WebP)
//         art/items/<name>.jpg            -> .../Resources/AgoraArt/items/<name>.jpg
//
// Files whose source hasn't changed are skipped (a small stamp file records each source's hash), so it is cheap to rerun
// after the web models change. Nothing in the web game is touched.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ASSETS = path.join(ROOT, 'unity/Agora/Assets/Agora');
const arg = n => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : null; };
const mods = arg('--modules') || process.env.AGORA_NODE_MODULES || ROOT;
const req = createRequire(pathToFileURL(path.resolve(mods) + '/'));
const use = async name => import(pathToFileURL(req.resolve(name)).href);

const {NodeIO} = await use('@gltf-transform/core');
const {ALL_EXTENSIONS, EXTMeshoptCompression} = await use('@gltf-transform/extensions');
const {MeshoptDecoder, MeshoptEncoder} = await use('meshoptimizer');
const sharp = (await use('sharp')).default;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});

const stampFile = path.join(ROOT, 'unity/tools/.sync-stamps.json');
const stamps = fs.existsSync(stampFile) ? JSON.parse(fs.readFileSync(stampFile, 'utf8')) : {};
const hash = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 16);
const rel = f => path.relative(ROOT, f).split(path.sep).join('/');
let done = 0, skipped = 0;
async function sync(src, dst, make) {
  const h = hash(src), key = rel(dst);
  if (stamps[key] === h && fs.existsSync(dst)) { skipped++; return; }
  fs.mkdirSync(path.dirname(dst), {recursive: true});
  await make(src, dst); stamps[key] = h; done++;
}

async function model(src, dst) {
  const doc = await io.read(src);
  for (const ext of doc.getRoot().listExtensionsUsed()) if (ext instanceof EXTMeshoptCompression) ext.dispose();
  await io.write(dst, doc);
}
const glbs = dir => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.glb')).sort().map(f => path.join(dir, f)) : [];

for (const f of glbs(path.join(ROOT, 'bestiary/models'))) await sync(f, path.join(ASSETS, 'Models/Champions', path.basename(f)), model);
if (process.argv.includes('--ranks'))
  for (const f of glbs(path.join(ROOT, 'bestiary/ranks/nocturne'))) await sync(f, path.join(ASSETS, 'Models/Ranks', path.basename(f)), model);

const artDir = path.join(ROOT, 'bestiary/art');
for (const f of fs.readdirSync(artDir).filter(f => f.endsWith('.webp')).sort())
  await sync(path.join(artDir, f), path.join(ASSETS, 'Resources/AgoraArt/cards', f.replace(/\.webp$/, '.png')),
    (s, d) => sharp(s).resize(256, 256, {fit: 'cover'}).png({compressionLevel: 9}).toFile(d));
const itemDir = path.join(ROOT, 'art/items');
for (const f of fs.readdirSync(itemDir).filter(f => f.endsWith('.jpg')).sort())
  await sync(path.join(itemDir, f), path.join(ASSETS, 'Resources/AgoraArt/items', f), (s, d) => sharp(s).resize(128, 128, {fit: 'cover'}).jpeg({quality: 86}).toFile(d));

fs.writeFileSync(stampFile, JSON.stringify(Object.fromEntries(Object.entries(stamps).sort()), null, 1) + '\n');
console.log(`sync-assets: ${done} written, ${skipped} unchanged`);
