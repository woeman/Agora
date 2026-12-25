// Measures an animated creature GLB without a browser: what it costs to draw, and whether its skin and feet behave.
//   npm i @gltf-transform/core @gltf-transform/extensions meshoptimizer   (outside the repo; point NODE_MODULES_DIR at that node_modules)
//   node tools/rig-check.mjs <file.glb> [more.glb ...]
// For each clip:  long edges = triangle edges pulled to more than 2.5 times their length in the first frame of the idle (torn or webbed
// skin shows up here); low = the lowest point against the idle floor; for the walk, the speed of the feet on the ground in board units a
// second (the board plays a walk made for 1.4) and how unevenly they move (slip). Compare with a creature already in the game.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {statSync} from 'node:fs';
const from = createRequire((process.env.NODE_MODULES_DIR ?? process.cwd()).replace(/node_modules\/?$/, '') + '/x.js');
const load = async n => { try { return await import(pathToFileURL(from.resolve(n)).href); } catch { return import(n); } };
const {NodeIO} = await load('@gltf-transform/core'), {ALL_EXTENSIONS} = await load('@gltf-transform/extensions'), {MeshoptDecoder} = await load('meshoptimizer');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder': MeshoptDecoder});
const mul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const trs = (t, [x, y, z, w], s) => [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
  2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1];
const sample = (ch, t) => {
  const s = ch.getSampler(), T = s.getInput().getArray(), O = s.getOutput(), get = i => O.getElement(i, []), path = ch.getTargetPath();
  let i = 0; while (i < T.length - 1 && T[i + 1] < t) i++;
  const j = Math.min(i + 1, T.length - 1), f = T[j] > T[i] ? Math.min(1, Math.max(0, (t - T[i]) / (T[j] - T[i]))) : 0, a = get(i), b = get(j);
  const sign = path === 'rotation' && a.reduce((q, v, k) => q + v * b[k], 0) < 0 ? -1 : 1, o = a.map((v, k) => v * (1 - f) + sign * b[k] * f);
  if (path === 'rotation') { const n = Math.hypot(...o); return o.map(v => v / n); }
  return o;
};
for (const file of process.argv.slice(2)) {
  const doc = await io.read(file), root = doc.getRoot(), nodes = root.listNodes(), parent = new Map(); nodes.forEach(n => n.listChildren().forEach(c => parent.set(c, n)));
  let tris = 0, calls = 0; const parts = [];
  for (const n of nodes) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) { const ix = p.getIndices(), pos = p.getAttribute('POSITION'); tris += (ix ? ix.getCount() : pos.getCount()) / 3; calls++; parts.push({n, p, skin: n.getSkin(), pos, ix, J: p.getAttribute('JOINTS_0'), W: p.getAttribute('WEIGHTS_0'), m: pos.getCount()}); }
  const total = parts.reduce((s, p) => s + p.m, 0), clips = root.listAnimations();
  console.log(`\n${file.split('/').pop()}  ${(statSync(file).size / 1024).toFixed(0)} KB, ${tris} triangles, ${calls} draw calls, ${Math.max(0, ...root.listSkins().map(s => s.listJoints().length))} bones, ${clips.length} clips`);
  if (!clips.length || !root.listSkins().length) { console.log('  no skeleton or no clips'); continue; }
  const pose = (clip, t) => {
    const over = new Map(); if (clip) for (const c of clip.listChannels()) { if (c.getTargetPath() === 'weights' || !c.getTargetNode()) continue; const o = over.get(c.getTargetNode()) ?? {}; o[c.getTargetPath()] = sample(c, t); over.set(c.getTargetNode(), o); }
    const world = new Map(), w = n => { let g = world.get(n); if (!g) { const o = over.get(n) ?? {}, l = trs(o.translation ?? n.getTranslation(), o.rotation ?? n.getRotation(), o.scale ?? n.getScale()); g = parent.has(n) ? mul(w(parent.get(n)), l) : l; world.set(n, g); } return g; };
    const out = new Float32Array(total * 3); let at = 0;
    for (const {n, skin, pos, J, W, m} of parts) {
      const M = skin && J ? skin.listJoints().map((j, k) => mul(w(j), skin.getInverseBindMatrices().getElement(k, []))) : [w(n)], v = [], j = [], q = [];
      for (let i = 0; i < m; i++, at += 3) { pos.getElement(i, v); if (skin && J) { J.getElement(i, j); W.getElement(i, q); } else { j[0] = 0; q[0] = 1; q.length = 1; }
        const sum = q.reduce((a, b) => a + b, 0) || 1; for (let k = 0; k < q.length; k++) if (q[k]) { const g = M[j[k]], f = q[k] / sum; for (let r = 0; r < 3; r++) out[at + r] += f * (g[r] * v[0] + g[4 + r] * v[1] + g[8 + r] * v[2] + g[12 + r]); } }
    }
    return out;
  };
  const idle = clips.find(c => c.getName() === 'idle') ?? clips[0], rest = pose(idle, 0), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; rest.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const tall = hi[1] - lo[1], k = 1.15 / Math.max(tall, Math.max(hi[0] - lo[0], hi[2] - lo[2]) * 1.15 / 1.7), edges = []; let base = 0;
  const far = (P, a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  for (const {ix, m} of parts) { const n = ix ? ix.getCount() : m, g = i => base + (ix ? ix.getScalar(i) : i); for (let i = 0; i < n; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = g(i + a), q = g(i + b), l = far(rest, p, q); if (p < q && l > .004 * tall) edges.push([p, q, l]); } base += m; }
  for (const clip of clips) {
    const secs = Math.max(...clip.listSamplers().map(s => s.getInput().getArray().at(-1))), n = clip.getName() === 'walk' ? 24 : 12; let long = 0, worst = 1, low = 9e9, prev; const vs = [];
    for (let i = 0; i <= n; i++) {
      const P = pose(clip, secs * i / n); let c = 0; for (const [a, b, l] of edges) { const r = far(P, a, b) / l; if (r > 2.5) c++; if (r > worst) worst = r; } long = Math.max(long, c);
      for (let q = 1; q < P.length; q += 3) low = Math.min(low, P[q]);
      if (clip.getName() === 'walk' && prev) { for (let q = 0; q < P.length; q += 3) if (Math.max(P[q + 1], prev[q + 1]) < lo[1] + .025 * tall) vs.push(Math.hypot(P[q] - prev[q], P[q + 2] - prev[q + 2]) * k / (secs / n)); } prev = P;
    }
    vs.sort((a, b) => a - b); const at = f => vs[Math.floor(vs.length * f)] ?? 0;
    console.log(`  ${clip.getName().padEnd(9)} ${secs.toFixed(2)}s  long edges ${String(long).padStart(4)}, worst ${worst.toFixed(1).padStart(5)}x  low ${((low - lo[1]) / tall).toFixed(3)}` + (vs.length ? `  feet ${at(.5).toFixed(2)}/s (middle half ${at(.25).toFixed(2)} to ${at(.75).toFixed(2)})` : ''));
  }
}
