#!/usr/bin/env node
// =====================================================================
// AGORA -> Unity: export the two arenas as GLB models, built by the web game's own code.
//
//   npm i three@0.170.0 playwright       (outside the repo; three must match bestiary/js/vendor)
//   node unity/tools/export-arenas.mjs --modules <that folder>
//
// The Sapphire court and the Sundering are drawn by code in three.js, so there is no model file to copy. This opens
// the web game's modules in a headless browser, lets them build each arena exactly as the game does, bakes every
// instanced stone into plain meshes and saves the result with three's GLTFExporter:
//
//   unity/Agora/Assets/Agora/Models/Arenas/sapphire.glb, sundering-gate.glb, sundering-shrine.glb
//   unity/Agora/Assets/Agora/Resources/AgoraData/arenas.json   sky, fog and light colours, and what could not be exported
//
// What does not come across: anything drawn by a custom shader (sky dome, moving water, mist, flames) and particles.
// Those are listed in arenas.json under "shaderOnly" and are re-made in Unity (Runtime/Arena.cs).
// =====================================================================
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'unity/Agora/Assets/Agora/Models/Arenas');
const arg = n => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : null; };
const mods = path.resolve(arg('--modules') || process.env.AGORA_NODE_MODULES || ROOT);
const req = createRequire(pathToFileURL(mods + '/'));
let chromium; try { ({chromium} = req('playwright')); } catch { ({chromium} = createRequire(import.meta.url)('playwright')); }
const exporterSrc = fs.readFileSync(path.join(path.dirname(req.resolve('three')), '../examples/jsm/exporters/GLTFExporter.js'), 'utf8');

// ------------------------------------------------------------------ a static server over the repository
const TYPES = {'.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary'};
const PAGE = `<!doctype html><meta charset="utf-8"><canvas id="c" width="640" height="360"></canvas>
<script type="importmap">{"imports":{"three":"./js/vendor/three.module.min.js","three/addons/":"./js/vendor/addons/"}}</script>`;
const server = http.createServer((q, s) => {
  const url = decodeURIComponent(q.url.split('?')[0]);
  if (url === '/bestiary/__export.html') { s.writeHead(200, {'content-type': 'text/html'}); return s.end(PAGE); }
  if (url === '/bestiary/js/vendor/addons/exporters/GLTFExporter.js') { s.writeHead(200, {'content-type': 'text/javascript'}); return s.end(exporterSrc); }
  const file = path.join(ROOT, url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, {'content-type': TYPES[path.extname(file)] || 'application/octet-stream'}); fs.createReadStream(file).pipe(s);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/bestiary/`;

// ------------------------------------------------------------------ in the page: build, bake, export
async function inPage(which) {
  const T = await import('three');
  const {GLTFExporter} = await import('three/addons/exporters/GLTFExporter.js');
  const {mergeGeometries} = await import('three/addons/utils/BufferGeometryUtils.js');
  const hex = c => '#' + new T.Color(c).getHexString();
  let root, meta = {};
  if (which === 'sapphire') {
    const {buildSapphireArena} = await import('./js/arena-sapphire.js');
    const a = buildSapphireArena({lite: false, still: true, base: ''});
    root = a.root; const A = a.A;
    meta = {sky: A.sky.map(hex), fog: {colour: hex(A.fog[0]), near: A.fog[1], far: A.fog[2]}, sun: {colour: hex(A.sun[0]), intensity: A.sun[1], position: A.sun.slice(2)},
      hemi: {sky: hex(A.hemi[0]), ground: hex(A.hemi[1]), intensity: A.hemi[2]}, exposure: A.exposure, dais: hex(A.dais), tileColours: (a.tileColors || []).map(hex)};
  } else {
    const renderer = new T.WebGLRenderer({canvas: document.getElementById('c'), antialias: false});
    const made = which === 'sundering-gate' ? (await import('./js/sundering/gate.js')).createGate(renderer, 1) : (await import('./js/sundering/shrine.js')).createShrine(renderer, 1);
    root = made.scene;
    // The gate scene is sculpted in its own units; the web game maps the 7x8 court into it with this matrix (sundering/arena.js `upper`).
    // Undo it here so that, like Sapphire and the shrine, the court's 56 cells sit at the origin in board units.
    if (which === 'sundering-gate') { const upper = new T.Matrix4().makeScale(.68 * 5.7 / 7, .68 * .79, .68 * .765).setPosition(4.91, .836, -1.27); root.applyMatrix4(upper.invert()); }
    try { made.frame(4, .016, 16 / 9, 4, -1, () => {}); } catch (e) { try { made.frame(4, .016, 1, {x: 0, y: 0, vx: 0, vy: 0, power: 0}, {still: true, fall: 0, lens: () => {}}); } catch (e2) { meta.frameError = String(e2); } }
    const cam = made.cam; cam.updateMatrixWorld();
    meta = {...meta, camera: {position: cam.position.toArray(), quaternion: cam.quaternion.toArray(), fov: cam.fov, near: cam.near, far: cam.far},
      background: root.background?.isColor ? hex(root.background) : null, fog: root.fog ? {colour: hex(root.fog.color), near: root.fog.near ?? 0, far: root.fog.far ?? 0, density: root.fog.density ?? 0} : null};
  }
  // images may still be loading (carved stone maps); give them a moment
  await new Promise(r => setTimeout(r, 2500));
  root.updateMatrixWorld(true);

  const out = new T.Group(); out.name = which;
  const shaderOnly = [], lights = [], skipped = {};
  const plain = new Map();
  const plainOf = m => {
    if (!m.isShaderMaterial && !m.isRawShaderMaterial) return m;
    return null;
  };
  let tris = 0;
  root.traverse(o => {
    if (o.isLight) { lights.push({type: o.type, colour: hex(o.color), intensity: o.intensity, position: o.getWorldPosition(new T.Vector3()).toArray(), ground: o.groundColor ? hex(o.groundColor) : undefined}); return; }
    let seen = o; for (let p = o; p; p = p.parent) if (!p.visible) seen = null;
    if (!o.isMesh || !seen) { if (o.isPoints || o.isLine || o.isSprite) skipped[o.type] = (skipped[o.type] || 0) + 1; return; }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.some(m => !plainOf(m))) {
      const m = mats.find(x => x.isShaderMaterial || x.isRawShaderMaterial), box = new T.Box3().setFromObject(o), colours = {};
      for (const [k, u] of Object.entries(m.uniforms || {})) if (u.value?.isColor) colours[k] = hex(u.value);
      shaderOnly.push({name: o.name || o.parent?.name || '', geometry: o.geometry.type, min: box.min.toArray().map(v => +v.toFixed(2)), max: box.max.toArray().map(v => +v.toFixed(2)), colours, transparent: !!m.transparent});
      return;
    }
    let g;
    if (o.isInstancedMesh) {
      const parts = [], M = new T.Matrix4(), col = new T.Color();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, M); M.premultiply(o.matrixWorld);
        const p = o.geometry.clone().applyMatrix4(M);
        if (o.instanceColor) { o.getColorAt(i, col); const n = p.attributes.position.count, a = new Float32Array(n * 3); for (let k = 0; k < n; k++) a.set([col.r, col.g, col.b], k * 3); p.setAttribute('color', new T.BufferAttribute(a, 3)); }
        parts.push(p);
      }
      if (!parts.length) return;
      g = mergeGeometries(parts, false);
    } else g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (!g || !g.attributes.position) return;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'tangent'].includes(k)) g.deleteAttribute(k);
    for (const k of Object.keys(g.morphAttributes || {})) delete g.morphAttributes[k];
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    const mesh = new T.Mesh(g, o.material); mesh.name = o.name || 'mesh'; out.add(mesh);
  });
  const box = new T.Box3().setFromObject(out);
  // Two hidden markers, so Unity can tell which way an importer turned the court: __north is on the rivals' side, __east on web +x.
  for (const [name, x, z] of [['__north', 0, -30], ['__east', 30, 0]]) { const m = new T.Mesh(new T.BoxGeometry(.2, .2, .2), new T.MeshBasicMaterial({color: 0x000000})); m.name = name; m.position.set(x, -60, z); out.add(m); }
  const buffer = await new GLTFExporter().parseAsync(out, {binary: true, maxTextureSize: 1024, onlyVisible: true});
  const bytes = new Uint8Array(buffer); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return {glb: btoa(s), meta: {...meta, meshes: out.children.length - 2, triangles: Math.round(tris), bounds: {min: box.min.toArray().map(v => +v.toFixed(2)), max: box.max.toArray().map(v => +v.toFixed(2))}, lights, shaderOnly, skipped}};
}

// ------------------------------------------------------------------ run
const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const arenas = {};
fs.mkdirSync(OUT, {recursive: true});
for (const which of ['sapphire', 'sundering-gate', 'sundering-shrine']) {
  const page = await browser.newPage();
  page.on('pageerror', e => console.warn(`  [${which}] page error: ${e.message}`));
  await page.goto(base + '__export.html');
  try {
    const {glb, meta} = await page.evaluate(inPage, which);
    const bytes = Buffer.from(glb, 'base64');
    fs.writeFileSync(path.join(OUT, which + '.glb'), bytes);
    arenas[which] = meta;
    console.log(`${which}: ${meta.meshes} meshes, ${meta.triangles} triangles, ${(bytes.length / 1048576).toFixed(1)} MB, ${meta.shaderOnly.length} shader-only pieces left for Unity`);
  } catch (e) { console.error(`${which}: FAILED ${e.message.split('\n')[0]}`); arenas[which] = {error: e.message.split('\n')[0]}; }
  await page.close();
}
await browser.close(); server.close();
const dataFile = path.join(ROOT, 'unity/Agora/Assets/Agora/Resources/AgoraData/arenas.json');
fs.writeFileSync(dataFile, JSON.stringify({source: 'woeman/Agora web game', generator: 'unity/tools/export-arenas.mjs',
  about: 'Light, sky and fog for each exported arena, and the shader-only pieces Unity must re-make. Web coordinates: x right, y up, z toward the player.', arenas}, null, 1) + '\n');
console.log('wrote ' + path.relative(ROOT, dataFile));
