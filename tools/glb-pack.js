#!/usr/bin/env node
'use strict';
// Packs a Meshy rigged and animated GLB into the game's compact model format, art/m/<id>.agm (gzipped), plus its colour
// texture art/m/<id>.webp. The game's WebGL is hand-written (no three.js), so rather than parse glTF at runtime
// the model is baked offline into flat arrays the shader can use directly, and every clip is resampled at a fixed rate.
//   node tools/glb-pack.js <anim.glb> <id> [--rig rigged.glb] [--fps 30] [--tex 1024]
// Clip names come from the meshy state.json beside the GLB when present (tools/meshy.js writes it).
//
// File layout: "AGM1", u32 header length, JSON header, then 4-byte-aligned blobs named in header.blobs:
//   pos i16x4 (header.q: centre xyz and half-size), nor i8x4, uv u16x2 (unorm), jnt u8x4, wgt u8x4 (unorm), idx u16, ibm f32x16 per joint,
//   per clip: rot i16x4 (unorm quaternions, frames x joints), tra f32x3 (frames, root joint only).
const fs = require('fs'), path = require('path'), {execFileSync} = require('child_process');
const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const [src, id] = args; if (!src || !id) { console.log('usage: glb-pack.js <anim.glb> <id> [--rig rigged.glb]'); process.exit(1); }
const FPS = +(opt('--fps') || 20), TEX = +(opt('--tex') || 1024);

function readGLB(file) {
  const b = fs.readFileSync(file); if (b.toString('ascii', 0, 4) !== 'glTF') throw new Error('not a GLB: ' + file);
  let o = 12, json = null, bin = null;
  while (o < b.length) { const len = b.readUInt32LE(o), type = b.readUInt32LE(o + 4), d = b.subarray(o + 8, o + 8 + len);
    if (type === 0x4E4F534A) json = JSON.parse(d.toString('utf8')); else if (type === 0x004E4942) bin = d; o += 8 + len; }
  const g = json; g.bin = bin;
  const CN = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}, NC = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16};
  g.acc = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], nc = NC[a.type], cs = CN[a.componentType], st = v.byteStride || nc * cs, base = (v.byteOffset || 0) + (a.byteOffset || 0), out = new Float64Array(a.count * nc);
    const rd = {5120: (p) => bin.readInt8(p), 5121: p => bin.readUInt8(p), 5122: p => bin.readInt16LE(p), 5123: p => bin.readUInt16LE(p), 5125: p => bin.readUInt32LE(p), 5126: p => bin.readFloatLE(p)}[a.componentType];
    const nm = a.normalized ? {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}[a.componentType] : 1;
    for (let i = 0; i < a.count; i++) for (let c = 0; c < nc; c++) out[i * nc + c] = rd(base + i * st + c * cs) / nm;
    out.nc = nc; return out; };
  g.image = i => { const im = g.images[i], v = g.bufferViews[im.bufferView]; return {mime: im.mimeType, data: bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)}; };
  return g;
}
// ---- small matrix helpers (column-major, like glTF and the game)
const mmul = (a, b) => { const o = new Float64Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const I4 = () => { const m = new Float64Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
function trs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) { const [x, y, z, w] = q, m = new Float64Array(16);
  m[0] = (1 - 2 * (y * y + z * z)) * s[0]; m[1] = 2 * (x * y + z * w) * s[0]; m[2] = 2 * (x * z - y * w) * s[0];
  m[4] = 2 * (x * y - z * w) * s[1]; m[5] = (1 - 2 * (x * x + z * z)) * s[1]; m[6] = 2 * (y * z + x * w) * s[1];
  m[8] = 2 * (x * z + y * w) * s[2]; m[9] = 2 * (y * z - x * w) * s[2]; m[10] = (1 - 2 * (x * x + y * y)) * s[2];
  m[12] = t[0]; m[13] = t[1]; m[14] = t[2]; m[15] = 1; return m; }
const local = n => n.matrix ? Float64Array.from(n.matrix) : trs(n.translation, n.rotation, n.scale);
const xf = (m, p, w = 1) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12] * w, m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13] * w, m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14] * w];

const A = readGLB(src), RG = opt('--rig') ? readGLB(opt('--rig')) : A;
const skinNode = RG.nodes.findIndex(n => n.skin != null && n.mesh != null); if (skinNode < 0) throw new Error('no skinned mesh');
const skin = RG.skins[RG.nodes[skinNode].skin], mesh = RG.meshes[RG.nodes[skinNode].mesh];
const parentOf = g => { const p = new Int32Array(g.nodes.length).fill(-1); g.nodes.forEach((n, i) => (n.children || []).forEach(c => { p[c] = i; })); return p; };
const par = parentOf(RG), joints = skin.joints, jIdx = new Map(joints.map((n, i) => [n, i]));
// world matrix of everything above the skeleton's root (often an armature node with a scale or rotation)
const worldOf = (g, i, pp) => { let m = I4(); for (let k = pp[i]; k >= 0; k = pp[k]) m = mmul(local(g.nodes[k]), m); return m; };
const JP = joints.map(n => { let p = par[n]; while (p >= 0 && !jIdx.has(p)) p = par[p]; return p >= 0 ? jIdx.get(p) : -1; });
const roots = joints.map((n, i) => i).filter(i => JP[i] < 0);
// ---- geometry: all primitives merged
let P = [], N = [], UV = [], J = [], W = [], IX = [], texIdx = null;
for (const pr of mesh.primitives) { const a = pr.attributes, base = P.length / 3;
  const p = RG.acc(a.POSITION), n = a.NORMAL != null ? RG.acc(a.NORMAL) : null, t = a.TEXCOORD_0 != null ? RG.acc(a.TEXCOORD_0) : null, j = RG.acc(a.JOINTS_0), w = RG.acc(a.WEIGHTS_0);
  const nv = p.length / 3; P.push(...p); N.push(...(n || new Float64Array(nv * 3))); UV.push(...(t || new Float64Array(nv * 2))); J.push(...j); W.push(...w);
  const ix = pr.indices != null ? RG.acc(pr.indices) : Float64Array.from({length: nv}, (_, i) => i); for (const k of ix) IX.push(k + base);
  const mat = RG.materials && RG.materials[pr.material]; const bc = mat && mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorTexture; if (bc && texIdx == null) texIdx = RG.textures[bc.index].source; }
const nv = P.length / 3; if (nv > 65535) throw new Error('too many vertices for 16-bit indices: ' + nv);
const ibm = RG.acc(skin.inverseBindMatrices);
// bind pose world matrices = inverse(ibm); used for the model's height and to put its feet at y = 0
const rest = joints.map(n => local(RG.nodes[n])), pre = roots.map(r => worldOf(RG, joints[r], par));
// skinned bind-pose bounds (vertices are already in bind space for Meshy rigs, but compute via skinning to be sure)
const bindWorld = []; for (let i = 0; i < joints.length; i++) bindWorld[i] = JP[i] < 0 ? mmul(pre[roots.indexOf(i)], rest[i]) : mmul(bindWorld[JP[i]], rest[i]);
const skinM = bindWorld.map((m, i) => mmul(m, Float64Array.from(ibm.subarray(i * 16, i * 16 + 16))));
let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (let v = 0; v < nv; v++) { const q = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = W[v * 4 + k]; if (!w) continue; const r = xf(skinM[J[v * 4 + k]], [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]); q[0] += r[0] * w; q[1] += r[1] * w; q[2] += r[2] * w; }
  for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], q[c]); hi[c] = Math.max(hi[c], q[c]); } }
// ---- clips: sample every joint's local rotation (and the root's translation) at FPS

const nameToJoint = new Map(joints.map((n, i) => [RG.nodes[n].name, i]));
const state = (() => { try { return JSON.parse(fs.readFileSync(path.join(path.dirname(src), 'state.json'), 'utf8')); } catch (e) { return {}; } })();
const clipNames = state.clips ? state.clips.map(c => c[0]) : [];
function sampler(AN, s, t) { const T = AN.acc(s.input), V = AN.acc(s.output), nc = V.length / T.length; let i = 0; while (i < T.length - 1 && T[i + 1] <= t) i++;
  if (t <= T[0]) return Array.from(V.subarray(0, nc)); if (i >= T.length - 1 || s.interpolation === 'STEP') return Array.from(V.subarray(i * nc, i * nc + nc));
  const k = (t - T[i]) / (T[i + 1] - T[i]), a = V.subarray(i * nc, i * nc + nc), b = V.subarray((i + 1) * nc, (i + 1) * nc + nc);
  if (nc === 4) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const sg = d < 0 ? -1 : 1; const o = [0, 1, 2, 3].map(c => a[c] * (1 - k) + b[c] * k * sg); const l = Math.hypot(...o); return o.map(x => x / l); }
  return Array.from(a).map((x, c) => x * (1 - k) + b[c] * k); }
const clipsOf = (AN, names) => (AN.animations || []).map((an, ci) => {
  let dur = 0; const ch = {}; for (const c of an.channels) { const nm = AN.nodes[c.target.node].name, j = nameToJoint.get(nm); if (j == null) continue; const s = an.samplers[c.sampler]; const T = AN.acc(s.input); dur = Math.max(dur, T[T.length - 1]); (ch[j] = ch[j] || {})[c.target.path] = s; }
  const F = Math.max(2, Math.round(dur * FPS) + 1), nj = joints.length, rot = new Int16Array(F * nj * 4), tra = new Float32Array(F * 3);
  for (let f = 0; f < F; f++) { const t = Math.min(dur, f / FPS);
    for (let j = 0; j < nj; j++) { const n = RG.nodes[joints[j]], c = ch[j] || {}; const q = c.rotation ? sampler(AN, c.rotation, t) : (n.rotation || [0, 0, 0, 1]); for (let k = 0; k < 4; k++) rot[(f * nj + j) * 4 + k] = Math.round(q[k] * 32767);
      if (JP[j] < 0 && j === roots[0]) { const tr = c.translation ? sampler(AN, c.translation, t) : (n.translation || [0, 0, 0]); tra.set(tr, f * 3); } } }
  return {name: names[ci] || an.name || 'clip' + ci, src: an.name, frames: F, dur, rot, tra}; });
const clips = clipsOf(A, clipNames);
// more clips made later on the same rig (tools/meshy.js strike): --extra strike.glb:strike[,name2]
for (let i = 0; i < args.length; i++) if (args[i] === '--extra') { const [f, nm] = args[i + 1].split(':'); clips.push(...clipsOf(readGLB(f), (nm || '').split(','))); }
// --clips-only: a shared clip pack (art/m/<id>.agm with no mesh), holding just the --extra clips. Every Meshy rig in the game has the
// same 24 joints in the same order, so skin3d.js plays these on any model (the emotes: dances and the flop)
if (args.includes('--clips-only')) { const extra = clips.slice(clipNames.length), bl = [], hd = {v: 1, id, fps: FPS, kind: 'clips', joints: joints.map(n => RG.nodes[n].name), hipY: (RG.nodes[joints[roots[0]]].translation || [0, 0, 0])[1], blobs: {}, clips: []}; let o = 0;
  const put2 = (name, ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); hd.blobs[name] = [o, b.length]; bl.push(b); o += b.length; const pad = (4 - o % 4) % 4; if (pad) { bl.push(Buffer.alloc(pad)); o += pad; } };
  for (const c of extra) { put2('rot.' + c.name, c.rot); put2('tra.' + c.name, c.tra); hd.clips.push({name: c.name, src: c.src, frames: c.frames, dur: +c.dur.toFixed(4)}); }
  const hj = Buffer.from(JSON.stringify(hd)), hp = Buffer.alloc((4 - (8 + hj.length) % 4) % 4, 32), head = Buffer.alloc(8); head.write('AGM1', 0, 'ascii'); head.writeUInt32LE(hj.length + hp.length, 4);
  const ob = path.join(ROOT, 'art/m', id + '.agm'); fs.writeFileSync(ob, require('zlib').gzipSync(Buffer.concat([head, hj, hp, ...bl]), {level: 9}));
  console.log(`${id}: clip pack ${extra.map(c => `${c.name}(${c.dur.toFixed(2)}s)`).join(' ')}, ${(fs.statSync(ob).size / 1024).toFixed(0)} KB`); process.exit(0); }
// ---- write
const blobs = [], hdr = {v: 1, id, fps: FPS, nv, ni: IX.length, joints: joints.map((n, i) => ({name: RG.nodes[n].name, parent: JP[i], t: RG.nodes[n].translation || [0, 0, 0], r: RG.nodes[n].rotation || [0, 0, 0, 1], s: RG.nodes[n].scale || [1, 1, 1]})),
  root: roots[0], pre: Array.from(pre[0]), lo, hi, blobs: {}, clips: []};
let off = 0; const put = (name, ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); hdr.blobs[name] = [off, b.length]; blobs.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { blobs.push(Buffer.alloc(pad)); off += pad; } };
// positions as int16 within a cube around the bind pose (uniform scale, so normals stay true); the runtime folds the
// dequantisation into the bone matrices
let qlo = [1e9, 1e9, 1e9], qhi = [-1e9, -1e9, -1e9]; for (let v = 0; v < nv; v++) for (let c = 0; c < 3; c++) { qlo[c] = Math.min(qlo[c], P[v * 3 + c]); qhi[c] = Math.max(qhi[c], P[v * 3 + c]); }
const qc = [0, 1, 2].map(c => (qlo[c] + qhi[c]) / 2), qh = Math.max(...[0, 1, 2].map(c => (qhi[c] - qlo[c]) / 2)) * 1.0001; hdr.q = [...qc, qh];
const pq = new Int16Array(nv * 4); for (let v = 0; v < nv; v++) for (let c = 0; c < 3; c++) pq[v * 4 + c] = Math.round((P[v * 3 + c] - qc[c]) / qh * 32767); put('pos', pq);
const nor = new Int8Array(nv * 4); for (let v = 0; v < nv; v++) { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; for (let c = 0; c < 3; c++) nor[v * 4 + c] = Math.round(N[v * 3 + c] / l * 127); } put('nor', nor);
put('uv', Uint16Array.from(UV, x => Math.round(Math.min(1, Math.max(0, x)) * 65535)));
put('jnt', Uint8Array.from(J));
const wq = new Uint8Array(nv * 4); for (let v = 0; v < nv; v++) { const w = [0, 1, 2, 3].map(k => W[v * 4 + k]), s = w.reduce((a, b) => a + b, 0) || 1; const q = w.map(x => Math.round(x / s * 255)); q[q.indexOf(Math.max(...q))] += 255 - q.reduce((a, b) => a + b, 0); wq.set(q, v * 4); } put('wgt', wq);
put('idx', Uint16Array.from(IX)); put('ibm', Float32Array.from(ibm));
for (const c of clips) { put('rot.' + c.name, c.rot); put('tra.' + c.name, c.tra); hdr.clips.push({name: c.name, src: c.src, frames: c.frames, dur: +c.dur.toFixed(4)}); }
const hj = Buffer.from(JSON.stringify(hdr)), hp = Buffer.alloc((4 - (8 + hj.length) % 4) % 4, 32);
const head = Buffer.alloc(8); head.write('AGM1', 0, 'ascii'); head.writeUInt32LE(hj.length + hp.length, 4);
fs.mkdirSync(path.join(ROOT, 'art/m'), {recursive: true});
const outBin = path.join(ROOT, 'art/m', id + '.agm'); fs.writeFileSync(outBin, require('zlib').gzipSync(Buffer.concat([head, hj, hp, ...blobs]), {level: 9})); // gzip: the browser inflates it (DecompressionStream)
// texture: the base colour, resized and saved as webp (Pillow)
if (texIdx != null) { const im = RG.image(texIdx), tmp = path.join(require('os').tmpdir(), `agm_${id}.${im.mime.includes('png') ? 'png' : 'jpg'}`); fs.writeFileSync(tmp, im.data);
  execFileSync('python3', ['-I', '-c', `import sys;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB');im=im.resize((${TEX},${TEX}),Image.LANCZOS);im.save(sys.argv[2],quality=88,method=6)`, tmp, path.join(ROOT, 'art/m', id + '.webp')]); }
console.log(`${id}: ${nv} vertices, ${IX.length / 3} triangles, ${joints.length} joints, clips ${clips.map(c => `${c.name}(${c.dur.toFixed(2)}s)`).join(' ')}, height ${(hi[1] - lo[1]).toFixed(3)}, ${(fs.statSync(outBin).size / 1024).toFixed(0)} KB`);
