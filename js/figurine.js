'use strict';
// =====================================================================
// FIGURINES — every philosopher sculpted as a painted miniature.
// Bodies, robes, cloaks, hair, beards, hats and props are built in code from
// a per-champion spec read off their painting (figspecs.js). The head carries
// the painted face itself: face landmarks found in the artwork give the head's
// shape and pose, and the painting is projected back onto that sculpted head.
// Figure space: feet at y=0, crown at y≈1, facing +z; x is the figure's left.
// =====================================================================
const FIG_SCALE = 1.18; // Phase II: a little smaller, so the floor breathes and the figures read as miniatures
const FG = {heads: null, req: null};
const HEAD_K = .84, SLIM = .94; // refinement pass: head size against the body, and body width
function figHeadsLoad() { if (!FG.req) FG.req = fetch('art/h/heads.json').then(r => r.json()).then(d => { FG.heads = d; }).catch(() => { FG.heads = {}; }); return FG.req; }

// ---------------------------------------------------------------- maths
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vlen = a => Math.hypot(a[0], a[1], a[2]), vnorm = a => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, vlerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// colours carry their material (MT) through mixing and shading, so every vertex knows whether it is cloth, skin, hair or metal
const MT = {cloth: 0, skin: 1, hair: 2, gold: 3, leather: 4, paper: 5, glass: 6, steel: 7, silk: 8};
const tagm = (c, mt) => { const o = c.slice(); o.mt = mt; if (c.e) o.e = c.e; return o; };
const cmix = (a, b, t) => { const o = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; const m = t < .5 ? a.mt : b.mt; if (m != null) o.mt = m; return o; };
const cmul = (a, s) => { const o = [a[0] * s, a[1] * s, a[2] * s]; if (a.mt != null) o.mt = a.mt; return o; };
const HEXMT = {'#c9a040': 3, '#c9b050': 3, '#e8c060': 3, '#d4af37': 3, '#b8902a': 3, '#5a3a20': 4, '#3a2a1a': 4, '#4a2a18': 4, '#6a4020': 4, '#6a4024': 4, '#5a3a1c': 4, '#c8ccd8': 7};
const hx = c => { if (!c) return null; if (Array.isArray(c)) return c; const n = parseInt(c.slice(1), 16), o = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; const m = HEXMT[c.toLowerCase()]; if (m != null) o.mt = m; return o; };
const PAPER = Object.assign([.9, .86, .74], {mt: 5}), PAPER2 = Object.assign([.92, .88, .76], {mt: 5}), PAPER3 = Object.assign([.9, .85, .72], {mt: 5});
const glow = (c, k = 1) => { c = hx(c); const m = (c[0] + c[1] + c[2]) / 3, d = .28; // emissive props read as lit glass and gilt, not neon
  const o = [Math.min(1, (c[0] * (1 - d) + m * d) * 1.08), Math.min(1, (c[1] * (1 - d) + m * d) * 1.08), Math.min(1, (c[2] * (1 - d) + m * d) * 1.08)]; o.e = k * .62; o.mt = MT.glass; return o; }; // emissive: stored as negative texture weight
function h3(x, y, z) { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); }
function vn(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz; const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t; return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), u), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), u), v), L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), u), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), u), v), w); }
const fbm = (x, y, z) => vn(x, y, z) * .6 + vn(x * 2.1 + 5, y * 2.1, z * 2.1) * .3 + vn(x * 4.3, y * 4.3 + 3, z * 4.3) * .1;
function rotAxis(v, k, a) { const c = Math.cos(a), s = Math.sin(a); return vadd(vadd(vmul(v, c), vmul(vcross(k, v), s)), vmul(k, vdot(k, v) * (1 - c))); }

// ---------------------------------------------------------------- mesh builder
class MB {
  constructor() { this.p = []; this.c = []; this.uv = []; this.i = []; this.m = []; this.mt = 0; this.n = null; }
  get nv() { return this.p.length / 3; }
  v(p, c, uv, tw) { this.p.push(p[0], p[1], p[2]); this.c.push(c[0], c[1], c[2], c.e ? -c.e : (tw || 0)); this.m.push(1, c.mt ?? this.mt); this.uv.push(uv ? uv[0] : 0, uv ? uv[1] : 0); return this.nv - 1; }
  grid(nu, nv, f, o = {}) {
    const base = this.nv, cols = o.wrap ? nu : nu + 1, keep = [], i0 = this.i.length;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) { const r = f(i / nu, j / nv); this.v(r.p, r.c, r.uv, r.tw); keep.push(r.k !== false); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const i1 = o.wrap ? (i + 1) % nu : i + 1;
      const a = j * cols + i, b = j * cols + i1, c = (j + 1) * cols + i, d = (j + 1) * cols + i1;
      if (!(keep[a] && keep[b] && keep[c] && keep[d])) continue; this.i.push(base + a, base + c, base + b, base + b, base + c, base + d); }
    if (o.ctr) this.orient(i0, o.ctr);
    return {base, cols, nv}; }
  orient(i0, ctr) { // flip a run of triangles so they face away from ctr(point)
    let s = 0; const P = this.p, I = this.i;
    for (let k = i0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
      const n = vcross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]);
      const m = [(P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3]; s += vdot(n, vsub(m, ctr(m))); }
    if (s < 0) for (let k = i0; k < I.length; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; } }
  normals() { const P = this.p, I = this.i, N = new Float32Array(P.length);
    for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
      const n = vcross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]);
      for (const q of [a, b, c]) { N[q] += n[0]; N[q + 1] += n[1]; N[q + 2] += n[2]; } }
    for (let q = 0; q < N.length; q += 3) { const l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1; N[q] /= l; N[q + 1] /= l; N[q + 2] /= l; }
    this.n = N; return this; }
  map(fn, v0 = 0, v1 = this.nv) { for (let k = v0; k < v1; k++) { const q = fn([this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]], k); this.p[k * 3] = q[0]; this.p[k * 3 + 1] = q[1]; this.p[k * 3 + 2] = q[2]; } }
  append(m) { const b = this.nv; for (const x of m.p) this.p.push(x); for (const x of m.c) this.c.push(x); for (const x of m.uv) this.uv.push(x); for (const x of m.i) this.i.push(x + b); for (const x of m.m) this.m.push(x); if (m.n) { const N = new Float32Array(this.p.length); if (this.n) N.set(this.n); N.set(m.n, b * 3); this.n = N; } }
  fan(ring, ctrP, col, inside) { // close a ring of vertex indices with a centre vertex
    const c = this.v(ctrP, col.mt == null && ring.length ? tagm(col, this.m[ring[0] * 2 + 1]) : col), i0 = this.i.length; for (let k = 0; k < ring.length; k++) this.i.push(c, ring[k], ring[(k + 1) % ring.length]);
    this.orient(i0, () => inside); }
}

// ---------------------------------------------------------------- primitives
function ellip(mb, C, R, o = {}) {
  const nu = o.nu || 22, nv = o.nv || 14, rot = o.rot;
  return mb.grid(nu, nv, (u, v) => { const th = u * TAU, phi = ((o.v0 ?? 0) + v * ((o.v1 ?? 1) - (o.v0 ?? 0))) * Math.PI;
    const d = [Math.sin(phi) * Math.sin(th), Math.cos(phi), Math.sin(phi) * Math.cos(th)]; const r = o.disp ? o.disp(d) : 0;
    let q = [d[0] * R[0] * (1 + r), d[1] * R[1] * (1 + r), d[2] * R[2] * (1 + r)]; if (rot) q = rot(q); const p = vadd(C, q);
    return {p, c: typeof o.col === 'function' ? o.col(d, p) : (o.col || [1, 1, 1]), k: o.keep ? o.keep(d, p) : true}; }, {wrap: true, ctr: () => C}); }
// lathe/sweep of superellipse rings; rows [y, rx, rz, exponent, cz, cx]
function sweep(mb, prof, o = {}) {
  const nu = o.nu || 40, per = o.per || 3, rows = prof.length, nv = (rows - 1) * per, def = [0, .1, .1, 2, 0, 0], full = !o.thr;
  const at = t => { const f = t * (rows - 1), i = Math.min(rows - 2, Math.floor(f)), s = f - i, g = k => prof[Math.max(0, Math.min(rows - 1, k))];
    const P0 = g(i - 1), P1 = g(i), P2 = g(i + 1), P3 = g(i + 2), cr = (a, b, c, d) => .5 * (2 * b + (-a + c) * s + (2 * a - 5 * b + 4 * c - d) * s * s + (-a + 3 * b - 3 * c + d) * s * s * s);
    return def.map((dv, k) => cr(P0[k] ?? dv, P1[k] ?? dv, P2[k] ?? dv, P3[k] ?? dv)); };
  const g = mb.grid(nu, nv, (u, v) => { const [y, rx, rz, n, cz, cx] = at(v); let th; if (full) th = u * TAU; else { const [a, b] = o.thr(y, v); th = a + (b - a) * u; }
    const s = Math.sin(th), c = Math.cos(th), e = 2 / Math.max(1.2, n), sx = Math.sign(s) * Math.abs(s) ** e, sz = Math.sign(c) * Math.abs(c) ** e;
    const f = o.fold ? o.fold(th, y, v, u) : 0, dr = o.dr ? o.dr(th, y, v, u) : 0;
    const p = [cx + (rx * (1 + f) + dr) * sx, y, cz + (rz * (1 + f) + dr) * sz];
    return {p, c: o.col ? o.col(th, y, p, f, v, u) : [1, 1, 1], k: o.keep ? o.keep(th, y, v) : true}; }, {wrap: full, ctr: o.ctr || (m => { const r = at(clamp((prof[0][0] - m[1]) / (prof[0][0] - prof[rows - 1][0] || 1), 0, 1)); return [r[5], m[1], r[4]]; })});
  if (o.capBot && full) { const ring = []; for (let i = 0; i < nu; i++) ring.push(g.base + nv * nu + i); const r = at(1); mb.fan(ring, [r[5], r[0] - .004, r[4]], o.capCol || mb.c.slice((g.base + nv * nu) * 4, (g.base + nv * nu) * 4 + 3), [r[5], r[0] + .05, r[4]]); }
  if (o.capTop && full) { const ring = []; for (let i = 0; i < nu; i++) ring.push(g.base + i); const r = at(0); mb.fan(ring, [r[5], r[0] + (o.capTopH || 0), r[4]], o.capCol || mb.c.slice(g.base * 4, g.base * 4 + 3), [r[5], r[0] - .05, r[4]]); }
  return g; }
function crPath(P, n) { const out = []; const m = P.length - 1;
  for (let k = 0; k <= n; k++) { const f = k / n * m, i = Math.min(m - 1, Math.floor(f)), s = f - i; const g = j => P[Math.max(0, Math.min(m, j))];
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); out.push([0, 1, 2].map(q => .5 * (2 * b[q] + (-a[q] + c[q]) * s + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * s * s + (-a[q] + 3 * b[q] - 3 * c[q] + d[q]) * s * s * s))); }
  return out; }
function tube(mb, pts, rf, o = {}) {
  const ns = o.ns || 14, nu = o.nu || 10, C = pts.length > 2 || o.ns ? crPath(pts, ns) : [pts[0], pts[1]], m = C.length - 1;
  const T = C.map((p, i) => vnorm(vsub(C[Math.min(i + 1, m)], C[Math.max(i - 1, 0)])));
  let n0 = Math.abs(T[0][1]) < .95 ? vnorm(vcross(T[0], [0, 1, 0])) : vnorm(vcross(T[0], [1, 0, 0])); const N = [n0];
  for (let i = 1; i <= m; i++) { const q = N[i - 1]; N.push(vnorm(vsub(q, vmul(T[i], vdot(q, T[i]))))); }
  const g = mb.grid(nu, m, (u, v) => { const i = Math.round(v * m), a = u * TAU, b = vcross(T[i], N[i]), dir = vadd(vmul(N[i], Math.cos(a)), vmul(b, Math.sin(a))), r = rf(v, a, dir, i);
    const p = vadd(C[i], vmul(dir, r)); return {p, c: o.col ? (typeof o.col === 'function' ? o.col(v, a, p) : o.col) : [1, 1, 1]}; }, {wrap: true});
  const near = q => { let best = C[0], bd = 1e9; for (const c of C) { const d = vlen(vsub(q, c)); if (d < bd) { bd = d; best = c; } } return best; };
  mb.orient(mb.i.length - m * nu * 6, near);
  const colAt = v => o.col ? (typeof o.col === 'function' ? o.col(v, 0, C[Math.round(v * m)]) : o.col) : [1, 1, 1];
  if (o.capA) { const ring = []; for (let i = 0; i < nu; i++) ring.push(g.base + i); mb.fan(ring, vsub(C[0], vmul(T[0], rf(0, 0) * (o.capA === 'flat' ? 0 : .6))), o.capCol || colAt(0), C[Math.min(1, m)]); }
  if (o.capB) { const ring = []; for (let i = 0; i < nu; i++) ring.push(g.base + m * nu + i); mb.fan(ring, vadd(C[m], vmul(T[m], rf(1, 0) * (o.capB === 'flat' ? 0 : .6))), o.capCol || colAt(1), C[Math.max(0, m - 1)]); }
  return {C, T}; }
function box(mb, c, s, R, colf) { // R: [ax, ay, az] unit axes
  const F = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
  F.forEach(([ax, sg], fi) => { const a = R[ax], b = R[(ax + 1) % 3], d = R[(ax + 2) % 3], sa = s[ax] / 2 * sg, sb = s[(ax + 1) % 3] / 2, sd = s[(ax + 2) % 3] / 2; const col = typeof colf === 'function' ? colf(fi) : colf;
    const i0 = mb.i.length; mb.grid(1, 1, (u, v) => ({p: vadd(c, vadd(vmul(a, sa), vadd(vmul(b, (u * 2 - 1) * sb), vmul(d, (v * 2 - 1) * sd)))), c: col}));
    mb.orient(i0, () => c); }); }
function torus(mb, C, R, r, col, o = {}) { const ax = o.ax || [0, 1, 0], up = Math.abs(ax[1]) < .9 ? [0, 1, 0] : [1, 0, 0], e1 = vnorm(vcross(ax, up)), e2 = vcross(ax, e1);
  const a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU, full = o.a0 == null;
  mb.grid(o.nu || 28, o.nv || 8, (u, v) => { const a = a0 + (a1 - a0) * u, b = v * TAU, rr0 = R * (o.rf ? o.rf(a) : 1); const ring = vadd(vmul(e1, Math.cos(a) * rr0), vmul(e2, Math.sin(a) * rr0)); const rd = vnorm(ring);
    const rt = r * (o.tf ? o.tf(a) : 1); const p = vadd(C, vadd(ring, vadd(vmul(rd, Math.cos(b) * rt), vmul(ax, Math.sin(b) * rt)))); return {p, c: typeof col === 'function' ? col(a, b) : col}; }, {wrap: false, ctr: m => { const q = vsub(m, C); const pr = vsub(q, vmul(ax, vdot(q, ax))); return vadd(C, vmul(vnorm(pr), R)); }}); }

// ---------------------------------------------------------------- ambient occlusion, baked once per figure
// Every part is splatted, in its rest pose, into one occupancy grid; each vertex then casts a few short rays across
// the hemisphere over its normal. Creases, armpits, the throat under a beard and the folds of a robe darken, and
// nothing is computed per frame: the result rides along as a vertex attribute.
const aoDirs = n => { const D = []; for (let i = 0; i < n; i++) { const z = 1 - (i + .5) / n * .8, r = Math.sqrt(1 - z * z), a = i * 2.39996; D.push([Math.cos(a) * r, Math.sin(a) * r, z]); } return D; };
const AO_DIRS = aoDirs(14), AO_DIRS_LO = aoDirs(9); // board figures take fewer rays: they are built while you play
const AO_STEPS = [2.2, 3.2, 4.6, 6.6, 9.4, 13.5, 19];
function bakeAO(meshes, o = {}) {
  const h = o.h || .009, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const m of meshes) for (let i = 0; i < m.p.length; i += 3) for (let k = 0; k < 3; k++) { const v = m.p[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  for (let k = 0; k < 3; k++) { lo[k] -= 4 * h; hi[k] += 4 * h; }
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, Gd = new Uint8Array(nx * ny * nz), ih = 1 / h;
  for (const m of meshes) { const P = m.p, I = m.i;
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ab = Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), ac = Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]), bc = Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2]);
      const n = Math.max(1, Math.ceil(Math.max(ab, ac, bc) * ih * 1.3));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const fu = u / n, fv = v / n, fw = 1 - fu - fv;
        const i = ((P[a] * fw + P[b] * fu + P[c] * fv - lo[0]) * ih) | 0, j = ((P[a + 1] * fw + P[b + 1] * fu + P[c + 1] * fv - lo[1]) * ih) | 0, k = ((P[a + 2] * fw + P[b + 2] * fu + P[c + 2] * fv - lo[2]) * ih) | 0;
        Gd[(k * ny + j) * nx + i] = 1; } } }
  const gy = o.ground ?? -1e9, smax = AO_STEPS[AO_STEPS.length - 1], str = o.k ?? 1.15, DIRS = (FG.det || 1) < 1 ? AO_DIRS_LO : AO_DIRS;
  for (const m of meshes) { const P = m.p, N = m.n, M = m.m;
    for (let q = 0, vi = 0; q < P.length; q += 3, vi++) { const n0 = N[q], n1 = N[q + 1], n2 = N[q + 2];
      // a tangent frame about the normal
      let t0, t1, t2; if (Math.abs(n1) < .9) { t0 = n2; t1 = 0; t2 = -n0; } else { t0 = 0; t1 = -n2; t2 = n1; } const tl = Math.hypot(t0, t1, t2) || 1; t0 /= tl; t1 /= tl; t2 /= tl;
      const b0 = n1 * t2 - n2 * t1, b1 = n2 * t0 - n0 * t2, b2 = n0 * t1 - n1 * t0;
      const sx = P[q] + n0 * h * 1.4, sy = P[q + 1] + n1 * h * 1.4, sz = P[q + 2] + n2 * h * 1.4; let occ = 0;
      for (const d of DIRS) { const w0 = t0 * d[0] + b0 * d[1] + n0 * d[2], w1 = t1 * d[0] + b1 * d[1] + n1 * d[2], w2 = t2 * d[0] + b2 * d[1] + n2 * d[2];
        for (const st of AO_STEPS) { const r = st * h, x = sx + w0 * r, y = sy + w1 * r, z = sz + w2 * r;
          if (y < gy) { occ += .8 * (1 - r / (smax * h * 1.6)); break; }
          const i = ((x - lo[0]) * ih) | 0, j = ((y - lo[1]) * ih) | 0, k = ((z - lo[2]) * ih) | 0; if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) break;
          if (Gd[(k * ny + j) * nx + i]) { occ += 1 - r / (smax * h * 1.6); break; } } }
      M[vi * 2] = Math.max(.18, 1 - occ / DIRS.length * str); } } }

// ---------------------------------------------------------------- head data
function headData(id) {
  const H = FG.heads && FG.heads[id]; if (!H) return null; if (H._d) return H._d;
  const [gx, gy, b64] = H.g, nx = gx[2], ny = gy[2], raw = atob(b64), Z = new Float32Array(nx * ny), ok = new Uint8Array(nx * ny);
  for (let i = 0; i < raw.length; i++) { let v = raw.charCodeAt(i); if (v > 127) v -= 256; if (v !== -128) { Z[i] = v * .005; ok[i] = 1; } }
  // distance (in cells) from the edge of the face, for a soft mask
  const D = new Float32Array(nx * ny); for (let i = 0; i < D.length; i++) D[i] = ok[i] ? 99 : 0;
  for (let it = 0; it < 2; it++) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (!ok[k]) continue; let m = D[k]; if (i > 0) m = Math.min(m, D[k - 1] + 1); if (j > 0) m = Math.min(m, D[k - nx] + 1); if (i === 0 || j === 0) m = Math.min(m, 1); D[k] = m; }
    for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; if (!ok[k]) continue; let m = D[k]; if (i < nx - 1) m = Math.min(m, D[k + 1] + 1); if (j < ny - 1) m = Math.min(m, D[k + nx] + 1); if (i === nx - 1 || j === ny - 1) m = Math.min(m, 1); D[k] = m; } }
  const cell = (x, y) => [(x - gx[0]) / (gx[1] - gx[0]) * (nx - 1), (y - gy[0]) / (gy[1] - gy[0]) * (ny - 1)];
  const samp = (A, x, y, need) => { const [fx, fy] = cell(x, y); if (fx < 0 || fy < 0 || fx > nx - 1 || fy > ny - 1) return null; const i = Math.min(nx - 2, Math.floor(fx)), j = Math.min(ny - 2, Math.floor(fy)), s = fx - i, t = fy - j;
    const k = j * nx + i; if (need && !(ok[k] && ok[k + 1] && ok[k + nx] && ok[k + nx + 1])) return null; return (A[k] * (1 - s) + A[k + 1] * s) * (1 - t) + (A[k + nx] * (1 - s) + A[k + nx + 1] * s) * t; };
  const R = H.R, O = H.O, s = H.s;
  const d = {H, k: H.k, zf: (x, y) => samp(Z, x, y, true), wf: (x, y) => { const v = samp(D, x, y, false); return v == null ? 0 : sst(.6, 3.2, v); },
    uv: p => { const q = [O[0] + s * (R[0] * p[0] + R[1] * p[1] + R[2] * p[2]), O[1] + s * (R[3] * p[0] + R[4] * p[1] + R[5] * p[2])]; return [q[0], -q[1]]; },
    vis: n => R[6] * n[0] + R[7] * n[1] + R[8] * n[2]};
  // head ellipsoid fitted behind the face surface
  const k = H.k, rx = clamp((Math.abs(k.cheekL[0]) + Math.abs(k.cheekR[0])) / 2 * 1.06, .38, .52), ry = .67, cy = .13, rz = .6;
  const diffs = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i; if (!ok[q] || D[q] < 2) continue; const x = gx[0] + (gx[1] - gx[0]) * i / (nx - 1), y = gy[0] + (gy[1] - gy[0]) * j / (ny - 1);
    const t = 1 - (x / rx) ** 2 - ((y - cy) / ry) ** 2; if (t <= .05) continue; diffs.push(Z[q] - rz * Math.sqrt(t)); }
  diffs.sort((a, b) => a - b); const cz = (diffs.length ? diffs[Math.floor(diffs.length * .06)] : -.45) - .015;
  Object.assign(d, {rx, ry, rz, cy, cz});
  const c255 = c => c ? c.map(v => v / 255) : null; d.skin = c255(H.skin) || [.75, .55, .42]; d.hair = c255(H.hair); d.beard = c255(H.beard);
  return H._d = d; }
function skinTone(c) { // lift painted shadow out of a sampled skin colour, keep its hue
  const l = c[0] * .3 + c[1] * .59 + c[2] * .11, t = clamp(l, .42, .7); let o = cmul(c, t / Math.max(.05, l)); const m = (o[0] + o[1] + o[2]) / 3; o = cmix([m, m, m], o, .85); return [Math.min(1, o[0] + .02), Math.min(1, o[1]), Math.min(1, o[2])]; }

// ---------------------------------------------------------------- head
// built in head-local units (face height 1, centred between brow and chin), then placed in figure space
function buildHead(id, S, hd, px) {
  const mb = new MB(), sk = tagm(S.skin ? hx(S.skin) : cmix(hd.skin, skinTone(hd.skin), .5), MT.skin), hc = tagm(hx(S.hc) || hd.hair || [.25, .2, .16], MT.hair), bc = tagm(hx(S.bc) || hd.beard || hc, MT.hair);
  const {rx, ry, rz, cy, cz, k} = hd, C = [0, cy, cz];
  const tex = [], texMark = (v0, v1, gain = 1, lo = .06, hi = .5, dif = true) => tex.push([v0, v1, gain, lo, hi, dif]);
  // skull + face
  let v0 = mb.nv; const bald = S.hair === 'bald' || S.hair === 'balding' || S.hair === 'tonsure';
  ellip(mb, C, [rx, ry, rz], {nu: Math.round(64 * Math.sqrt(FG.det || 1)), nv: Math.round(48 * Math.sqrt(FG.det || 1)), col: (d, p) => p[1] > (bald ? 2 : .35) && d[2] < .2 ? hc : sk,
    rot: q => { const p = vadd(C, q); if (q[2] > -.05) { const z = hd.zf(p[0], p[1]); if (z != null) { const w = hd.wf(p[0], p[1]); q[2] = Math.max(q[2], q[2] + (z - p[2]) * w); } }
      if (q[1] < -.25 * ry) { const t = sst(-.25, -1, q[1] / ry); q[0] *= 1 - .18 * t; } return q; }});
  texMark(v0, mb.nv, 1);
  // ears
  for (const sx of [-1, 1]) { const e = k[sx > 0 ? 'earL' : 'earR']; v0 = mb.nv; ellip(mb, [sx * (rx * .97), (e[1] + k.nose[1]) / 2 - .02, cz + .04], [.06, .14, .1], {nu: 10, nv: 8, col: cmul(sk, .92)}); texMark(v0, mb.nv, .6); }
  // hair
  hairMesh(mb, S, hd, hc, C, texMark);
  beardMesh(mb, S, hd, bc, sk, texMark);
  if (S.gl) glasses(mb, hd, tagm(hx(S.gl), MT.steel));
  if (S.hat) hatMesh(mb, S, hd, texMark);
  if (S.halo) { const hc2 = hx(S.halo); torus(mb, [0, cy + .08, cz - rz - .1], 1.0, .04, glow(hc2, .55), {ax: [0, 0, 1], nu: 48, nv: 6}); }
  // texture projection: weight by how directly the painting saw each surface
  mb.normals();
  const known = new Uint8Array(mb.nv), mark = new Uint8Array(mb.nv);
  for (const [a, b, gain, lo, hi, dif] of tex) for (let i = a; i < b; i++) { const p = [mb.p[i * 3], mb.p[i * 3 + 1], mb.p[i * 3 + 2]], n = [mb.n[i * 3], mb.n[i * 3 + 1], mb.n[i * 3 + 2]];
    const uv = hd.uv(p); mb.uv[i * 2] = uv[0]; mb.uv[i * 2 + 1] = uv[1]; const inb = sst(0, .03, Math.min(uv[0], 1 - uv[0], uv[1], 1 - uv[1]));
    const pre = mb.c[i * 4 + 3], fade = pre <= -2 ? -pre - 2 : 1, vis = hd.vis(n); if (pre >= 0 || pre <= -2) mb.c[i * 4 + 3] = sst(lo, hi, vis) * inb * gain * fade;
    // where the painting shows background or deep shadow instead of hair (Marx's temples), keep the sculpted hair colour
    if (px && mb.c[i * 4 + 3] > 0) { const hr = mb.m[i * 2 + 1] === MT.hair, ref = hr ? hc : sk, tc = texAt(px, uv), lh = ref[0] * .3 + ref[1] * .59 + ref[2] * .11; if (tc && (hr || vis < .75) && tc[0] * .3 + tc[1] * .59 + tc[2] * .11 < lh * (hr ? .42 : .3)) mb.c[i * 4 + 3] *= .12; }
    if (!dif) continue; mark[i] = 1; if (px && vis > .42 && inb > .9) { const c = texAt(px, uv); if (c) { known[i] = 1; mb.c[i * 4] = c[0]; mb.c[i * 4 + 1] = c[1]; mb.c[i * 4 + 2] = c[2]; } } }
  if (px) diffuse(mb, known, mark, 60, .72);
  return mb; }
// colour of the head texture at uv (null where the painting has no figure)
function texAt(px, uv) { const W = px.width, H = px.height, x = clamp(uv[0] * W - .5, 0, W - 1.001), y = clamp(uv[1] * H - .5, 0, H - 1.001), i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j, D = px.data;
  const at = (a, b, k) => D[(b * W + a) * 4 + k]; if (at(i, j, 3) < 150 || at(i + 1, j + 1, 3) < 150) return null;
  return [0, 1, 2].map(k => ((at(i, j, k) * (1 - s) + at(i + 1, j, k) * s) * (1 - t) + (at(i, j + 1, k) * (1 - s) + at(i + 1, j + 1, k) * s) * t) / 255); }
// spread painted colours from the seen side of the head across the unseen side, so the seam disappears
function diffuse(mb, known, mark, iters, keep) {
  const n = mb.nv, nb = Array.from({length: n}, () => []), I = mb.i;
  for (let k = 0; k < I.length; k += 3) { const a = I[k], b = I[k + 1], c = I[k + 2]; if (!(mark[a] && mark[b] && mark[c])) continue; nb[a].push(b, c); nb[b].push(a, c); nb[c].push(a, b); }
  const C = mb.c, base = new Float32Array(n * 3), cur = new Float32Array(n * 3), reach = new Float32Array(n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { base[i * 3 + k] = C[i * 4 + k]; cur[i * 3 + k] = C[i * 4 + k]; }
  for (let i = 0; i < n; i++) reach[i] = known[i] ? 1 : 0;
  for (let it = 0; it < iters; it++) for (let i = 0; i < n; i++) { if (!mark[i] || known[i] || !nb[i].length) continue; let r = 0, g = 0, b = 0, w = 0, re = 0;
    for (const j of nb[i]) { const wj = .15 + reach[j]; r += cur[j * 3] * wj; g += cur[j * 3 + 1] * wj; b += cur[j * 3 + 2] * wj; w += wj; re = Math.max(re, reach[j]); }
    cur[i * 3] = r / w; cur[i * 3 + 1] = g / w; cur[i * 3 + 2] = b / w; reach[i] = re * .97; }
  for (let i = 0; i < n; i++) { if (!mark[i] || known[i] || C[i * 4 + 3] < 0) continue; const k = keep * reach[i]; for (let q = 0; q < 3; q++) C[i * 4 + q] = base[i * 3 + q] * (1 - k) + cur[i * 3 + q] * k; } }
function hairMesh(mb, S, hd, hc, C, texMark) {
  const {rx, ry, rz, cy, cz, k} = hd, st = S.hair || 'short'; if (st === 'bald') return;
  // [top, side, back thickness, curl, lowest y at the sides, lowest y at the back] (head-local units)
  const P = {short: [.05, .04, .05, 0, .02, -.26], curly: [.13, .1, .1, .045, -.02, -.3], wild: [.26, .24, .18, .07, -.12, -.32], long: [.07, .08, .08, .02, -.05, -.32], bigwig: [.24, .26, .2, .06, -.2, -.34],
    wig: [.07, .06, .08, .015, -.04, -.26], balding: [.03, .09, .08, .04, -.06, -.28], tonsure: [.04, .05, .05, .02, .0, -.25], topknot: [.045, .03, .04, 0, .05, -.25], ushnisha: [.06, .05, .05, .05, .0, -.25],
    bun: [.08, .06, .08, .01, .02, -.26], swept: [.12, .06, .08, .03, .02, -.26], balding_wild: [.02, .24, .22, .1, -.08, -.3]}[st] || [.05, .04, .05, 0, .02, -.26];
  const [tTop, tSide, tBack, curl, ySide, yBack] = P, line = k.brow[1] + (st === 'balding' || st === 'balding_wild' ? .3 : st === 'wig' ? -.02 : .0);
  const v0 = mb.nv;
  ellip(mb, C, [rx, ry, rz], {nu: Math.round(56 * (FG.det || 1)), nv: Math.round(40 * (FG.det || 1)), v0: 0, v1: .82, col: hc,
    disp: d => { const top = sst(.2, .9, d[1]), back = sst(.1, -.8, d[2]); let t = tSide + (tTop - tSide) * top + (tBack - tSide) * back * (1 - top);
      if (st === 'balding' || st === 'balding_wild') t *= sst(.7, .45, d[1]); if (st === 'tonsure') t *= sst(.86, .78, d[1]);
      if (curl) t += curl * (fbm(d[0] * 7 + 3, d[1] * 7, d[2] * 7) - .45) * 2; if (st === 'ushnisha') t += .03 * Math.abs(Math.sin(d[0] * 40) * Math.sin(d[1] * 40) * Math.sin(d[2] * 40)) ** .5;
      if (st === 'wig') t += .02 * Math.sin(d[2] * 9) * (1 - top);
      // over the face the hair sinks into the skull at the hairline, so the painted forehead runs on into painted hair without a step
      const yy = cy + d[1] * ry, fr = sst(.05, .5, d[2]) * sst(.85, .6, Math.abs(d[0])); t *= 1 - fr * (1 - sst(line - .02, line + .22, yy));
      if (d[2] > 0) t *= 1 - sst(0, .25, hd.wf(d[0] * rx * .97, yy)) * (1 - sst(line, line + .16, yy)); // and thins to nothing where it is cut away around the face
      const ybd = ySide + (yBack - ySide) * sst(.1, -.8, d[2]); t *= .25 + .75 * sst(ybd, ybd + .16, yy); // and thins to its lower edge over the temples and nape
      return Math.max(.004, t) / ((rx + ry + rz) / 3); },
    keep: (d, p) => { const y = p[1]; const front = d[2] > .05 && Math.abs(d[0]) < .9; if (front && hd.wf(p[0] * .97, y) > .25 && y < line) return false; if (front && y < line - .02 && d[2] > .45) return false;
      const yb = ySide + (yBack - ySide) * sst(.1, -.8, d[2]); if (y < yb) return false;
      if ((st === 'balding' || st === 'balding_wild') && d[1] > .55) return false; if (st === 'tonsure' && d[1] > .84) return false; return true; }});
  texMark(v0, mb.nv, 1, .15, .5);
  const top = [0, cy + ry, cz];
  if (st === 'topknot' || st === 'bun') { const b = st === 'bun' ? [0, cy + ry * .78, cz - rz * .55] : [0, cy + ry + .1, cz - .05]; ellip(mb, b, st === 'bun' ? [.26, .22, .22] : [.15, .17, .15], {col: hc, disp: d => .05 * (fbm(d[0] * 6, d[1] * 6, d[2] * 6) - .5)}); }
  if (st === 'ushnisha') ellip(mb, [0, cy + ry + .05, cz], [.24, .2, .24], {col: hc, disp: d => .07 * Math.abs(Math.sin(d[0] * 30) * Math.sin(d[2] * 30))});
  if (st === 'wig') { for (const sx of [-1, 1]) for (let r = 0; r < 2; r++) tube(mb, [[sx * (rx + .06), cy - .08 + r * .17, cz + .2], [sx * (rx + .1), cy - .08 + r * .17, cz - .05], [sx * (rx + .02), cy - .08 + r * .17, cz - .32]], () => .075, {col: hc, capA: 1, capB: 1, ns: 6, nu: 10});
    tube(mb, [[0, cy - .1, cz - rz - .02], [0, cy - .35, cz - rz - .05], [0, cy - .7, cz - rz + .02]], v => .07 * (1 - v * .4), {col: hc, capA: 1, capB: 1, ns: 6});
    ellip(mb, [0, cy - .3, cz - rz - .08], [.12, .07, .05], {col: [.06, .05, .06]}); }
  if (st === 'long' || st === 'bigwig') { const big = st === 'bigwig', yEnd = big ? -1.9 : -1.3, w = big ? 1.75 : 1.2;
    const v1 = mb.nv;
    sweep(mb, [[cy + .25, rx * w * .95, rz * 1.05], [cy - .2, rx * w, rz * 1.02], [-.5, rx * w * 1.03, rz * .95], [-.95, rx * w * (big ? 1.1 : 1.08), rz * .85], [yEnd, rx * w * (big ? 1.05 : 1.12), rz * .7]].map(r => [r[0], r[1], r[2], 2, cz - .04]),
      {nu: 30, per: 3, thr: () => big ? [.55, TAU - .55] : [.95, TAU - .95], col: () => hc, fold: (th, y) => curl * 1.6 * (fbm(th * 2.5, y * 4, 1) - .5) + (big ? .06 * Math.sin(th * 9 + y * 7) : .03 * Math.sin(th * 14))});
    texMark(v1, mb.nv, .9, .2, .55); }
  if (false) for (const sx of [-1, 1]) ellip(mb, [sx * (rx + .02), cy - .06, cz - .14], [.17, .22, .3], {col: hc, nu: 20, nv: 14, disp: d => .55 * (fbm(d[0] * 4 + sx * 3, d[1] * 4, d[2] * 4) - .5) + .25 * Math.max(0, d[0] * sx)});
}
function beardMesh(mb, S, hd, bc, sk, texMark) {
  const st = S.beard; if (!st || st === 'none' || st === 'stubble') return; const {rx, cz, k} = hd, v0 = mb.nv;
  const mo = k.mouth, ch = k.chin, jw = (Math.abs(k.jawL[0]) + Math.abs(k.jawR[0])) / 2;
  if (st === 'moustache' || st === 'bigmoustache' || st === 'goatee' || st === 'full' || st === 'long' || st === 'short') {
    const big = st === 'bigmoustache', w = big ? .34 : .2, y = mo[1] + .065, z = mo[2] + .03;
    tube(mb, [[-w, y - (big ? .14 : .04), z - .1], [-w * .5, y + .005, z - .02], [0, y + .02, z + .015], [w * .5, y + .005, z - .02], [w, y - (big ? .14 : .04), z - .1]], v => (big ? .065 : .035) * (.5 + .5 * Math.sin(Math.PI * v)), {col: bc, ns: 12, nu: 8});
  }
  if (st === 'goatee') { sweep(mb, [[mo[1] - .06, .1, .1], [ch[1] - .02, .12, .1], [ch[1] - .14, .08, .08], [ch[1] - .24, .03, .03]].map(r => [r[0], r[1], r[2], 2, ch[2] - .08]), {nu: 16, per: 2, col: () => bc, ctr: m => [0, m[1], ch[2] - .1]}); }
  if (st === 'short' || st === 'full' || st === 'long') {
    const L = (st === 'long' ? .95 : st === 'full' ? .42 : .16) * (S.bl || 1), wide = st === 'short' ? 1.0 : 1.12, th = st === 'short' ? .045 : .08;
    // shell over the jaw and cheeks
    const sh = mb.nv;
    ellip(mb, [0, hd.cy, cz], [rx + th, hd.ry + th * .6, hd.rz + th], {nu: Math.round(48 * (FG.det || 1)), nv: Math.round(36 * (FG.det || 1)), v0: .4, v1: 1, col: bc,
      rot: q => { const p = vadd([0, hd.cy, cz], q), yTop = Math.abs(p[0]) < .2 ? mo[1] - .05 : k.nose[1] - .05 + Math.abs(p[0]) * .1, tt = .15 + .85 * sst(yTop, yTop - .16, p[1]); // the shell thins to nothing at its top edge, so the cheeks show no step
        const rr = [rx + th, hd.ry + th * .6, hd.rz + th], sc = [1 - (1 - tt) * th / rr[0], 1 - (1 - tt) * th * .6 / rr[1], 1 - (1 - tt) * th / rr[2]]; q = [q[0] * sc[0], q[1] * sc[1], q[2] * sc[2]]; const p2 = vadd([0, hd.cy, cz], q);
        if (q[2] > -.1) { const z = hd.zf(p2[0] / (1 + th * tt), p2[1]); if (z != null) { const w = hd.wf(p2[0] / (1 + th * tt), p2[1]); q[2] = Math.max(q[2], q[2] + (z + th * .8 * tt - p2[2]) * w); } } return q; },
      keep: (d, p) => d[2] > -.35 && p[1] < (Math.abs(p[0]) < .2 ? mo[1] - .05 : k.nose[1] - .05 + Math.abs(p[0]) * .1) && p[1] > ch[1] - .2 && Math.abs(p[0]) > (p[1] > mo[1] - .12 ? .16 : 0)});
    // the beard mass below the chin
    const zt = ch[2] - .14, rows = st === 'long' ? [[mo[1] - .08, jw * .9, .22], [ch[1] - .02, jw * wide, .3], [ch[1] - .3, jw * .85, .27], [ch[1] - .6, jw * .6, .21], [ch[1] - L * .9, jw * .32, .13], [ch[1] - L, jw * .12, .07]]
      : st === 'full' ? [[mo[1] - .08, jw * .95, .22], [ch[1] - .02, jw * wide, .3], [ch[1] - .22, jw * .9, .26], [ch[1] - L, jw * .4, .14]] : [[mo[1] - .08, jw * .9, .2], [ch[1] - .02, jw * .95, .24], [ch[1] - L, jw * .5, .12]];
    sweep(mb, rows.map((r, i) => [r[0], r[1], r[2], 2, zt + i * .02]), {nu: Math.round(52 * (FG.det || 1)), per: Math.round(4 * (FG.det || 1)), col: (t, y, p, f) => cmul(bc, clamp(.84 + f * 2.6, .62, 1.12)), fold: (t, y) => .05 * (fbm(Math.cos(t) * 2, Math.sin(t) * 2 + y * 6, 2) - .5) + .045 * crease(t * 14 + y * 3 + fbm(Math.cos(t), y * 4, 3) * 3) + .022 * crease(t * 33 + y * 9), ctr: m => [0, m[1], zt], capBot: true}); // locks of hair, lit and shadowed strand by strand
  }
  texMark(v0, mb.nv, S.bt ?? .7, .12, .55, false);
  for (let i = v0; i < mb.nv; i++) { const y = mb.p[i * 3 + 1]; mb.c[i * 4 + 3] = -2 - sst(ch[1] - (S.bt2 ?? .32), ch[1] + .02, y); } }
function glasses(mb, hd, col) { const k = hd.k, r = .135, y = (k.eyeL[1] + k.eyeR[1]) / 2 + .01;
  const ez = Math.max(k.eyeL[2], k.eyeR[2]) + .11;
  for (const e of [k.eyeR, k.eyeL]) torus(mb, [e[0] * 1.02, y, ez], r, .018, col, {ax: [0, 0, 1], nu: 24, nv: 6});
  tube(mb, [[k.eyeR[0] + r, y + .03, ez], [0, y + .05, ez + .01], [k.eyeL[0] - r, y + .03, ez]], () => .014, {col, ns: 6, nu: 6});
  for (const [e, sx] of [[k.eyeR, -1], [k.eyeL, 1]]) tube(mb, [[e[0] + sx * r, y, ez - .01], [sx * (hd.rx + .02), y + .02, ez - .25], [sx * (hd.rx + .02), y - .03, hd.cz - .05]], () => .013, {col, ns: 6, nu: 6}); }
function hatMesh(mb, S, hd, texMark) {
  const {rx, ry, rz, cy, cz} = hd, t = S.hat, c1 = hx(S.hat1) || [.1, .1, .1], c2 = hx(S.hat2) || c1, v0 = mb.nv, top = cy + ry;
  if (t === 'turban') { sweep(mb, [[top - .42, rx * 1.12, rz * 1.12], [top - .2, rx * 1.3, rz * 1.28], [top + .02, rx * 1.18, rz * 1.16], [top + .18, rx * .8, rz * .82], [top + .22, .02, .02]].map(r => [r[0], r[1], r[2], 2, cz - .02]),
      {nu: 40, per: 4, col: (th, y) => Math.abs(y - (top - .25)) < .05 && S.hat2 ? c2 : c1, fold: (th, y) => .05 * Math.sin(th * 3 + y * 22) + .02 * Math.sin(th * 11)}); }
  if (t === 'mitre') { sweep(mb, [[top - .28, rx * 1.05, rz * 1.02], [top - .05, rx * 1.1, rz * .92], [top + .4, rx * .95, rz * .55], [top + .75, rx * .45, rz * .3], [top + .9, .03, .03]].map(r => [r[0], r[1], r[2], 2, cz]),
      {nu: 36, per: 4, col: (th, y, p) => (Math.abs(p[0]) < .07 || Math.abs(y - (top - .12)) < .06) ? c2 : c1, dr: (th, y) => y > top + .1 ? -.12 * Math.abs(Math.cos(th)) ** 8 * sst(top + .1, top + .9, y) : 0});
    for (const sx of [-1, 1]) box(mb, [sx * .18, top - .65, cz - rz - .02], [.12, .6, .02], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c1); }
  if (t === 'capotain') { tube(mb, [[0, top - .2, cz], [0, top - .17, cz]], () => rx * 1.9, {col: c1, capA: 'flat', capB: 'flat', nu: 32});
    sweep(mb, [[top - .2, rx * 1.12, rz * 1.12], [top + .25, rx * 1.05, rz * 1.05], [top + .55, rx * .95, rz * .95]].map(r => [r[0], r[1], r[2], 2, cz]), {nu: 32, per: 3, col: (th, y) => y < top - .1 ? c2 : c1, capTop: true, capCol: c1});
    tube(mb, [[rx * .9, top - .05, cz + .2], [rx * 1.3, top + .4, cz + .1], [rx * 1.2, top + .7, cz - .1]], v => .09 * Math.sin(Math.PI * v) + .01, {col: hx('#2a7a7a'), ns: 8}); }
  if (t === 'cap') { ellip(mb, [0, top - .04, cz + .02], [rx * 1.22, .22, rz * 1.25], {col: c1, v1: .55, disp: d => .04 * Math.sin(Math.atan2(d[0], d[2]) * 4)}); }
  if (t === 'guan') { box(mb, [0, top + .2, cz - .05], [.22, .26, .3], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], c1); tube(mb, [[-.3, top + .22, cz - .05], [.3, top + .22, cz - .05]], () => .02, {col: hx('#c9a040'), capA: 1, capB: 1});
    for (const sx of [-1, 1]) tube(mb, [[sx * .08, top + .1, cz - .2], [sx * .25, top - .3, cz - .35], [sx * .32, top - .8, cz - .3]], () => .025, {col: c1, ns: 6}); }
  if (t === 'crown') { const n = 9; sweep(mb, [[top - .25, rx * 1.12, rz * 1.12], [top - .02, rx * 1.15, rz * 1.15]].map(r => [r[0], r[1], r[2], 2, cz]), {nu: 36, per: 2, col: () => c1});
    for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.sin(a) * rx * 1.13, z = cz + Math.cos(a) * rz * 1.13; tube(mb, [[x, top - .05, z], [x * 1.04, top + .28, z + (z - cz) * .04]], v => .07 * (1 - v) + .005, {col: c1, ns: 3, nu: 6});
      ellip(mb, [x * 1.02, top - .13, cz + Math.cos(a) * rz * 1.16], [.04, .04, .04], {col: glow(c2, .6), nu: 8, nv: 6}); } }
  if (t === 'laurel') { const lc = hx('#6a8a3a'), gc = hx('#c9b050'), lk = 1.04 + ({curly: .24, wild: .42, short: .08, balding: .12, long: .12}[S.hair] ?? .1); for (let i = 0; i < 26; i++) { const a = (i / 26 - .5) * 4.6 + Math.PI, x = Math.sin(a) * rx * lk, z = cz + Math.cos(a) * rz * lk, y = cy + .36 - Math.cos(a) * .07;
      for (const tilt of [-.5, .5]) ellip(mb, [x, y + tilt * .05, z], [.06, .03, .13], {col: i % 4 ? lc : gc, nu: 10, nv: 6, rot: q => rotAxis(rotAxis(q, [1, 0, 0], tilt), [0, 1, 0], a + .4 * tilt)}); } }
  texMark(v0, mb.nv, .9, .15, .5); }

// ---------------------------------------------------------------- body
const SH_Y = .718, SH_X = .154; // the shoulder joint sits inside the deltoid, so the arm grows out of the torso
function bodyProfile(S) { const w = S.w || 1, f = S.f; const sx = f ? .9 : 1, wx = f ? .86 : 1;
  return [[.80, .04, .042, 2], [.79, .056, .05, 2], [.777, .088 * sx, .062, 2.1], [.763, .122 * sx * w, .074, 2.3], [.748, .148 * sx * w, .082, 2.5], [.731, .163 * sx * w, .088, 2.5], [.71, .163 * w * (f ? .94 : 1), .091, 2.4], [.68, .153 * w * (f ? .92 : 1), .093, 2.3], [.62, .14 * w * wx, .09, 2.1], [.55, .128 * w * wx, .085, 2], [.5, .124 * w * wx, .083, 2], [.44, .134 * w, .09, 2]]; }
// cloth folds: rounded ridges and sharp creases (|sin| has a cusp at its zero), wandering as they fall; the phase
// noise is sampled on a circle so a full turn of cloth closes without a seam
const crease = x => 2 * Math.abs(Math.sin(x * .5)) - 1.273;
function fold(amp, k1 = 9, k2 = 17, seed = 0) { return (th, y) => { const a = amp(y); if (!a) return 0; const ph = fbm(Math.cos(th) * .9 + seed, Math.sin(th) * .9 + y * 2.5, seed) * 4; return a * (.62 * crease(k1 * th + ph) + .38 * crease(k2 * th + 1.7 + ph * 1.3)); }; }
// a himation: diagonal swags under its rolled upper edge, from the left shoulder down to the right hip
function drapeFold(th, y, w) { const x = .15 * w * Math.sin(th), d = y - (.44 + (x + .14) / .3 * .32); if (d > .03) return 0;
  return .05 * Math.exp(-(((d + .013) / .011) ** 2)) + .03 * crease(48 * d + 1.5 * Math.sin(th * 3)) * sst(.0, -.05, d) * (1 - sst(-.2, -.45, d)); }
function buildBody(S, sk) {
  const body = new MB(), shells = [], g = S.g, c = g === 'armour' ? tagm(hx(S.c), MT.gold) : g === 'plate' ? tagm(hx(S.c), MT.steel) : hx(S.c), c2 = hx(S.c2) || cmul(c, .8), tr = hx(S.t), legs = hx(S.legs) || cmul(c, .75), hose = hx(S.hose) || [.88, .85, .8], shoe = tagm(hx(S.shoe) || [.08, .07, .07], MT.leather);
  const prof = bodyProfile(S), skirt = g === 'robe' || g === 'gown' || g === 'hanfu' || g === 'habit', tailored = g === 'coat' || g === 'frock' || g === 'suit' || g === 'trench';
  const openAt = y => g === 'suit' ? (y > .56 ? .52 * sst(.56, .77, y) : 0) : g === 'coat' ? .32 + .1 * sst(.7, .45, y) : .22;
  const drapeC = hx(S.drape), bareR = S.bare === 'R';
  const dl = (x, y) => y < .44 + (x + .14) / .3 * .32; // himation line: left shoulder down to the right hip
  const trimBand = (y, y0, w = .018) => tr && Math.abs(y - y0) < w;
  const shade = (col, f) => cmul(col, clamp(1 + f * 1.8, .8, 1.12)); // the baked occlusion does the real work in the creases
  const colTorso = (th, y, p, f) => {
    let col = c; const front = Math.cos(th), xs = p[0], ang = Math.acos(clamp(front, -1, 1));
    if (g === 'coat' || g === 'frock' || g === 'suit' || g === 'trench') { const open = g === 'suit' ? (y > .56 ? .52 * sst(.56, .77, y) : 0) : g === 'coat' ? .32 + .1 * sst(.7, .45, y) : .22;
      const k = sst(.035, -.035, ang - open); col = cmix(c, c2, k); if (tr && g !== 'suit') col = cmix(col, tr, Math.max(0, 1 - Math.abs(ang - open - .05) / .045) * .9);
      if (g === 'suit' && S.tie && y > .5) col = cmix(col, hx(S.tie), sst(.075, .045, Math.abs(Math.sin(th))) * sst(.5, .53, y) * (front > 0 ? 1 : 0));
      if (g === 'suit' && y < .56 && front > .97 && Math.abs(y - .5) < .006) col = cmix(col, [.08, .07, .07], .6); }
    if (S.cross && front > 0 && y > .5) { const v = Math.abs(Math.sin(th)) - .5 * sst(.5, .79, y) * (1 - .25 * sst(.6, .5, y)); col = cmix(col, c2, sst(.02, -.02, v)); if (tr) col = cmix(col, tr, Math.max(0, 1 - Math.abs(v - .03) / .025) * .85); }
    if (S.scales) { const a = th * 3.6, b = y * 58, fv = b - Math.floor(b), fu = a + .5 * (Math.floor(b) & 1); const e = Math.abs(fu - Math.round(fu)); col = cmul(col, (.72 + .45 * fv) * (e < .06 ? .7 : 1)); }
    if (drapeC && y < .79) { const d = y - (.44 + (xs + .14) / .3 * .32); col = cmix(col, drapeC, sst(.012, -.012, d)); if (tr) col = cmix(col, tr, Math.max(0, 1 - Math.abs(d + .006) / .01) * .9);
      if (bareR && y > .5) col = cmix(col, sk, sst(-.012, .012, d)); }
    if (g === 'robe' && tr && S.stole) col = cmix(col, tr, sst(.975, .99, front));
    return shade(col, f); };
  const torsoFold = g === 'armour' || g === 'plate' ? () => 0 : fold(y => .022 * sst(.72, .5, y) + (drapeC ? .006 : 0), 9, 17, 3);
  const drF = drapeC ? (th, y) => drapeFold(th, y, S.w || 1) : () => 0;
  const dr = g === 'armour' ? (th, y) => { const fx = Math.sin(th), fz = Math.cos(th); return fz > 0 ? (.012 * Math.exp(-(((y - .665) / .04) ** 2)) * (1 - Math.abs(Math.abs(fx) - .4) * 2.2) + .004 * Math.cos(y * 70) * sst(.6, .5, y)) * fz : 0; }
    : g === 'plate' ? (th, y) => Math.cos(th) > 0 ? .008 * Math.cos(th) ** 6 * sst(.5, .7, y) : 0
    : tailored ? (th, y) => { const ang = Math.acos(clamp(Math.cos(th), -1, 1)), op = openAt(y); if (!op && g === 'suit') return 0; // lapels and front edges stand proud of the cloth beneath
      return (g === 'suit' || g === 'frock' ? .006 * sst(.55, .64, y) : .0035) * Math.exp(-(((ang - op + .035) / .035) ** 2)); } : null;
  if (S.lotus) sweep(body, prof.concat([[.42, .14, .095, 2]]), {nu: 52, per: 3, capBot: true, fold: torsoFold, col: colTorso});
  else if (skirt) {
    const rows = prof.concat([[.34, .148 * (S.w || 1), .1, 2], [.22, .162 * (S.w || 1), .112, 2], [.11, .176 * (S.w || 1), .124, 2], [.035, .19 * (S.w || 1), .135, 2], [.0, .188 * (S.w || 1), .133, 2]]);
    const hemC = hx(S.hem) || c2, skirtFold = fold(y => .02 * sst(.56, .46, y) + .15 * sst(.5, 0, y), 9, 15, 11), hv0 = body.nv;
    sweep(body, rows, {nu: Math.round(96 * (FG.det || 1)), per: Math.round(4 * (FG.det || 1)), capBot: true, capCol: cmul(c, .5), fold: (th, y) => torsoFold(th, y) + drF(th, y) + skirtFold(th, y), dr,
      col: (th, y, p, f) => { if (y < .07 && drapeC && (!S.rag)) return shade(hemC, f); if (trimBand(y, .03)) return shade(tr, f); return colTorso(th, y, p, f); },
      keep: S.rag ? (th, y) => y > .02 + .03 * fbm(th * 3, 1, 1) : null});
    // the hem lifts in the hollows of the folds and rests on the ground on their ridges
    body.map(p => { if (p[1] > .05) return p; const th = Math.atan2(p[0], p[2]), f = skirtFold(th, .02) / .15; return [p[0], p[1] + .012 * clamp(.5 - f * .6, 0, 1) * sst(.05, .0, p[1]), p[2]]; }, hv0, body.nv);
    if (!S.lotus) for (const sx of [-1, 1]) foot(body, [sx * .052, 0, .075 * (S.w || 1)], S.barefoot ? sk : shoe, sx, {bare: S.barefoot, s: .9});
  } else {
    sweep(body, prof.concat([[.4, .136 * (S.w || 1), .09, 2], [.37, .12, .08, 2]]), {nu: Math.round(76 * (FG.det || 1)), per: 4, capBot: true, fold: (th, y) => torsoFold(th, y) + drF(th, y), dr, col: colTorso});
    // legs
    for (const sx of [-1, 1]) {
      const hip = [sx * .062, .44, 0], knee = [sx * .066, .245, .012], ank = [sx * .066, .055, 0];
      const breech = g === 'coat';
      const grv = g === 'armour', gc = grv ? tagm(hx(S.greave) || c, MT.gold) : null;
      // a leg with a thigh, a knee and a calf; greaves stand proud of the shin with a ridge down the front
      tube(body, [hip, knee, ank], (v, a, dir = [0, 0, 1]) => { let r = legR(v) * (breech ? 1.04 : 1); if (breech && v < .52) r += .004 + .003 * Math.sin(a * 4 + v * 20);
        if (grv && v > .45) r += .006 + .006 * Math.max(0, dir[2]) ** 4 * sst(.45, .55, v) * sst(1, .9, v); if (!grv && g !== 'plate' && !breech) r += .004 + .002 * Math.sin(a * 3 + v * 11 + sx); return r; },
        {col: v => breech && v > .52 ? hose : grv ? (v > .45 ? gc : sk) : g === 'plate' ? c : legs, ns: Math.round(16 * (FG.det || 1)), nu: Math.round(14 * (FG.det || 1)), capA: 1});
      foot(body, [sx * .067, 0, .005], grv ? tagm(hx('#5a3a20'), MT.leather) : shoe, sx, {strap: grv});
      if (g === 'coat') ellip(body, [sx * .068, .052, .095], [.018, .012, .006], {col: hx('#c9a040'), nu: 6, nv: 4});
    }
    // coat skirts / pteruges
    if (g === 'coat' || g === 'frock' || g === 'suit' || g === 'trench') { const sh = new MB(), y1 = g === 'suit' ? .36 : g === 'trench' ? .17 : g === 'coat' ? .25 : .27, fl = g === 'coat' ? .06 : g === 'trench' ? .07 : g === 'suit' ? .01 : .03, op = g === 'coat' ? .55 : g === 'suit' ? .2 : .3;
      sweep(sh, [[.52, .126, .085], [.45, .14, .094], [(.45 + y1) / 2, .148 + fl * .5, .1 + fl * .4], [y1, .15 + fl, .102 + fl * .7]].map(r => [r[0], r[1] * (S.w || 1) + .006, r[2] + .006, 2]),
        {nu: 44, per: 3, thr: (y, v) => [op + v * .25 * (g === 'coat' ? 1 : .4), TAU - op - v * .25 * (g === 'coat' ? 1 : .4)], fold: fold(y => .055 * sst(.52, .22, y) + .008, 7, 13, 5), col: (th, y, p, f) => (trimBand(y, y1 + .012, .012) || (tr && Math.abs(Math.cos(th)) > .82 && Math.cos(th) > 0)) ? shade(tr, f) : shade(c, f)});
      shells.push({mb: sh, back: cmul(c2, .55)}); }
    if (g === 'armour') { const sh = new MB(); sweep(sh, [[.47, .14, .095], [.4, .15, .1], [.32, .158, .106]].map(r => [r[0], r[1] + .008, r[2] + .006, 2]), {nu: 48, per: 3, col: (th, y) => (y < .345 ? hx('#c9a040') : Math.sin(th * 14) > 0 ? hx(S.pteruges || '#5a3a1c') : cmul(hx(S.pteruges || '#5a3a1c'), .8)), dr: th => .006 * (Math.sin(th * 14) > 0 ? 1 : -1)});
      sweep(sh, [[.36, .132, .09], [.27, .14, .095]].map(r => [r[0], r[1], r[2], 2]), {nu: 40, per: 2, col: () => c2, fold: fold(() => .03, 11, 19, 2)}); shells.push({mb: sh, back: cmul(c2, .5)}); }
    if (g === 'plate') { const sh = new MB(); sweep(sh, [[.47, .142, .096], [.38, .156, .104], [.3, .16, .106]].map(r => [r[0], r[1] + .006, r[2] + .006, 2]), {nu: 44, per: 3, col: (th, y) => (Math.abs(y - .38) < .01 ? cmul(c, .7) : c)}); shells.push({mb: sh, back: cmul(c, .5)}); }
  }
  // neck
  const neckC = S.neck === 'turtle' ? hx(S.nc) || c : S.neck === 'high' ? c : sk;
  tube(body, [[0, .74, -.004], [0, .8, -.002], [0, .86, .0]], v => .044 - v * .006, {col: neckC, ns: 4, nu: 14});
  if (S.neck === 'high') { const sh = new MB(); sweep(sh, [[.735, .085, .075], [.79, .078, .072], [.83, .08, .075]].map(r => [r[0], r[1], r[2], 2, -.008]), {nu: 30, per: 2, thr: () => [.9, TAU - .9], col: () => c}); shells.push({mb: sh, back: cmul(c, .5)}); }
  neckwear(body, S, c, c2, sk);
  // cloak
  if (S.cloak) { const sh = new MB(), cc = hx(S.cloak), lc = hx(S.cl) || cmul(cc, .55), op = S.cop ?? .75, short = S.mantle ? .5 : 0;
    const rows = [[.795, .062, .06], [.784, .1, .078], [.77, .14, .092], [.753, .18, .104], [.73, .2, .113], [.7, .198, .114], [.6, .18, .116], [.45, .18, .125], [.3, .198, .143], [.15, .215, .158], [.035, .228, .168]].filter(r => r[0] >= short).map(r => [r[0], r[1] * (S.w || 1), r[2], 2, -.01]);
    sweep(sh, rows, {nu: Math.round(72 * (FG.det || 1)), per: 3, thr: (y, v) => { const a = op * (1 - .5 * sst(.6, .79, y)) + .1 * sst(.6, .2, y); return [a, TAU - a]; },
      fold: fold(y => .075 * sst(.74, .12, y) + .012, 8, 15, 7), col: (th, y, p, f) => { const e = Math.min(Math.abs(th - op), Math.abs(TAU - op - th)); return shade(tr && (y < .05 || (S.ctrim !== false && Math.cos(th) > Math.cos(op + .14))) ? tr : cc, f); }});
    shells.push({mb: sh, back: lc});
    if (S.clasp !== false && g !== 'suit') ellip(body, [0, .748, .088], [.028, .028, .012], {col: glow(tr || hx('#c9a040'), .25), nu: 10, nv: 6}); }
  if (S.hood) { ellip(body, [0, .775, -.07], [.115, .08, .09], {col: hx(S.hood), disp: d => .06 * Math.sin(Math.atan2(d[0], d[2]) * 5) * (1 - Math.abs(d[1]))}); }
  // belt, emblem, lap, lotus
  if (S.belt === 'rope') { torus(body, [0, .515, 0], 1, .012, hx(S.beltc || '#c8b48a'), {rf: a => Math.hypot(Math.sin(a) * .126, Math.cos(a) * .086), nu: 40, nv: 6, ax: [0, 1, 0]});
    tube(body, [[.03, .51, .086], [.045, .4, .1], [.04, .28, .115]], () => .009, {col: hx(S.beltc || '#c8b48a'), capB: 1, ns: 6}); }
  if (S.belt === 'sash') sweep(body, [[.57, .132, .09], [.49, .128, .088]].map(r => [r[0], r[1] + .008, r[2] + .006, 2]), {nu: 44, per: 2, col: () => tagm(hx(S.beltc || '#3a2a1a'), MT.silk)});
  if (S.emb && S.emb !== 'yinyang') { const ec = S.emb === 'sun' ? glow('#e8b040', .7) : S.emb === 'cross' ? hx('#3a7a4a') : glow('#c9a040', .3); ellip(body, [S.emb === 'medal' ? .07 : 0, .66, .096], S.emb === 'cross' ? [.022, .05, .01] : [.035, .035, .012], {col: ec, nu: 12, nv: 6});
    if (S.emb === 'sun') for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; tube(body, [[Math.cos(a) * .035, .66 + Math.sin(a) * .035, .1], [Math.cos(a) * .065, .66 + Math.sin(a) * .065, .098]], v => .006 * (1 - v), {col: glow('#e8b040', .8), ns: 2, nu: 5}); } }
  if (S.lotus) { ellip(body, [0, .455, .03], [.25 * (S.w || 1), .07, .18], {col: (d, p) => shade(Math.abs(p[0]) < .06 && d[2] > .3 ? (drapeC || c) : c, .01 * Math.sin(Math.atan2(d[0], d[2]) * 9)), nu: 32, nv: 14});
    for (const sx of [-1, 1]) ellip(body, [sx * .12, .43, .14], [.08, .045, .06], {col: sk, nu: 10, nv: 6});
    const pc = hx(S.petal || '#e8a0b8'); for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { const a = (i + r * .5) / 12 * TAU, R0 = r ? .16 : .21;
      ellip(body, [Math.sin(a) * R0, .4 + r * .02, Math.cos(a) * R0], [.055, .026, .085], {col: (d) => cmix(pc, glow('#fff0f4', .2), sst(.2, 1, d[2] * .5 + .5) * .5), nu: 10, nv: 6, rot: q => rotAxis(rotAxis(q, [1, 0, 0], -.55), [0, 1, 0], a)}); }
    ellip(body, [0, .38, 0], [.24, .035, .24], {col: hx('#4a6a3a'), nu: 24, nv: 6}); }
  // buttons down a waistcoat or a jacket front
  if (tailored && !S.nobtn) { const bc = S.btn ? hx(S.btn) : tr ? tagm(tr, MT.gold) : tagm(cmul(c, .55), MT.leather), ys = g === 'suit' ? [.53, .48] : g === 'coat' ? [.7, .655, .61, .565, .52] : [.66, .6, .54];
    for (const y of ys) { const r = profAt(prof, y), th = g === 'suit' ? .09 : 0; ellip(body, [Math.sin(th) * r[0] * SLIMI, y, Math.cos(th) * r[1] + .004], [.008, .008, .004], {col: bc, nu: 8, nv: 5}); } }
  if (S.emb === 'yinyang') ellip(body, [0, .5, profAt(prof, .5)[1] + .006], [.034, .034, .006], {nu: 28, nv: 8, col: d => { const x = d[0], y = d[1], r = Math.hypot(x, y); if (r > .9) return tagm(hx('#c9a040'), MT.gold);
    const up = y > 0, top = Math.hypot(x, y - .45) < .45, bot = Math.hypot(x, y + .45) < .45; let dark = x < 0; if (top) dark = true; if (bot) dark = false; if (Math.hypot(x, y - .45) < .13) dark = false; if (Math.hypot(x, y + .45) < .13) dark = true; return dark ? [.06, .05, .05] : [.92, .9, .86]; }});
  if (S.perch) perch(body, S.perch, S.perchSide || 1);
  return {body, shells}; }
const SLIMI = 1; // buttons are placed before the figure is slimmed
function profAt(prof, y) { for (let k = 1; k < prof.length; k++) if (y >= prof[k][0]) { const a = prof[k - 1], b = prof[k], t = (a[0] - y) / (a[0] - b[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; } return [prof[prof.length - 1][1], prof[prof.length - 1][2]]; }
// a bird on the shoulder: Hegel's owl of Minerva, Kierkegaard's raven
function perch(mb, kind, sx) { const owl = kind === 'owl', c = tagm(hx(owl ? '#8a6a48' : '#1a1a20'), MT.hair), c2 = tagm(hx(owl ? '#d8c8a8' : '#2a2a34'), MT.hair), o = [sx * .135, .79, -.005];
  ellip(mb, vadd(o, [0, .045, 0]), [.032, .048, .034], {col: (d) => d[2] > .55 && owl ? c2 : c, nu: 14, nv: 10, disp: d => .04 * Math.sin(d[1] * 20 + Math.atan2(d[0], d[2]) * 3) * (d[2] < 0 ? 1 : .3)});
  ellip(mb, vadd(o, [0, .1, .008]), [.026, .024, .024], {col: c, nu: 14, nv: 10});
  if (owl) { for (const ex of [-1, 1]) { ellip(mb, vadd(o, [ex * .011, .104, .028]), [.009, .009, .004], {col: c2, nu: 10, nv: 6}); ellip(mb, vadd(o, [ex * .011, .104, .031]), [.004, .004, .003], {col: tagm(glow('#e0a020', .5), MT.glass), nu: 8, nv: 5});
      tube(mb, [vadd(o, [ex * .014, .118, .004]), vadd(o, [ex * .02, .134, 0])], v => .005 * (1 - v), {col: c, nu: 5}); } }
  else for (const ex of [-1, 1]) ellip(mb, vadd(o, [ex * .012, .106, .02]), [.003, .003, .003], {col: tagm([.9, .85, .7], MT.glass), nu: 6, nv: 4});
  tube(mb, [vadd(o, [0, .098, .03]), vadd(o, [0, owl ? .092 : .096, owl ? .04 : .055])], v => (owl ? .005 : .006) * (1 - v * .8), {col: tagm(hx(owl ? '#4a3a2a' : '#3a3a30'), MT.leather), nu: 6, capB: 1});
  tube(mb, [vadd(o, [0, .02, -.03]), vadd(o, [0, .0, -.06])], v => .016 * (1 - v * .6), {col: c, nu: 8}); // tail
  for (const ex of [-1, 1]) ellip(mb, vadd(o, [ex * .022, .045, -.008]), [.012, .04, .028], {col: c, nu: 10, nv: 8, disp: d => .1 * Math.sin(d[1] * 14)}); }
const LEG_R = [[0, .06], [.2, .056], [.42, .046], [.5, .041], [.58, .043], [.7, .045], [.85, .036], [1, .029]];
const legR = v => { for (let k = 1; k < LEG_R.length; k++) if (v <= LEG_R[k][0]) { const [a, ra] = LEG_R[k - 1], [b, rb] = LEG_R[k], t = (v - a) / (b - a); return ra + (rb - ra) * t * t * (3 - 2 * t); } return .029; };
// a foot: a narrow heel, a high instep and a tapering toe on a flat sole; bare feet get toes and sandal straps
function foot(mb, at, col, sx, o = {}) { const s = o.s || 1, sole = tagm(cmul(hx('#3a2a1a'), .8), MT.leather), DT = FG.det || 1;
  ellip(mb, [at[0], .022 * s, at[2] + .03 * s], [.033 * s, .024 * s, .07 * s], {col: (d, p) => !o.bare && p[1] < .006 ? sole : col, nu: Math.round(16 * DT), nv: Math.round(10 * DT),
    rot: q => { const z = q[2] / (.07 * s); q[0] *= z < 0 ? 1 - .2 * z * z : 1 - .12 * z * z; q[1] *= z < 0 ? 1.15 : 1 - .45 * z * z; q[1] = Math.max(q[1], -.0215 * s); q[0] += sx * .006 * s * Math.max(0, z); return q; }});
  if (o.bare) { for (let i = 0; i < 4; i++) ellip(mb, [at[0] + sx * (-.016 + i * .011) * s, .009 * s, at[2] + (.093 - i * i * .003) * s], [.0065 * s, .0065 * s, .009 * s], {col, nu: 8, nv: 6});
    ellip(mb, [at[0], .003 * s, at[2] + .03 * s], [.035 * s, .004 * s, .074 * s], {col: sole, nu: 14, nv: 4});
    for (const z of [.055, -.005]) torus(mb, [at[0], .019 * s, at[2] + z * s], .028 * s, .0035, sole, {ax: [0, 0, 1], nu: 16, nv: 4, rf: a => Math.sin(a) > -.2 ? 1 : 1.2}); }
  if (o.strap) for (const y of [.05, .08, .11]) torus(mb, [at[0], y, at[2]], .036, .004, sole, {nu: 16, nv: 4}); }
function neckwear(mb, S, c, c2, sk) {
  const n = S.neck, wc = hx(S.nc) || [.93, .91, .86];
  if (n === 'cravat') { sweep(mb, [[.79, .03, .02], [.76, .05, .03], [.72, .052, .035], [.68, .03, .025]].map(r => [r[0], r[1], r[2], 2, .074]), {nu: 18, per: 2, col: (th, y, p, f) => cmul(wc, 1 + f * 3), fold: (th, y) => .12 * Math.sin(th * 5 + y * 60), ctr: m => [0, m[1], .07], capBot: true});
    torus(mb, [0, .772, 0], 1, .018, wc, {rf: a => Math.hypot(Math.sin(a) * .052, Math.cos(a) * .056), nu: 24, nv: 5}); }
  if (n === 'ruff') torus(mb, [0, .79, .005], .085, .045, (a, b) => cmul(wc, .9 + .1 * Math.cos(a * 30)), {nu: 64, nv: 8, tf: a => 1 + .25 * Math.sin(a * 30)});
  if (n === 'lace') sweep(mb, [[.79, .062, .06], [.765, .13, .1], [.72, .175, .118]].map(r => [r[0], r[1], r[2], 2.2, .004]), {nu: 40, per: 3, thr: () => [-1.55, 1.55], col: () => wc, dr: (th, y) => y < .73 ? .008 * Math.sin(th * 24) : 0});
  if (n === 'bands') for (const sx of [-1, 1]) box(mb, [sx * .013, .735, .093], [.022, .07, .006], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], wc);
  if (n === 'tie' || n === 'open') torus(mb, [0, .775, 0], 1, .014, hx(S.shirt) || [.9, .88, .84], {rf: a => Math.hypot(Math.sin(a) * .052, Math.cos(a) * .056), nu: 24, nv: 5});
  if (n === 'scarf') { const sc = hx(S.nc) || c2; torus(mb, [0, .77, 0], 1, .032, sc, {rf: a => Math.hypot(Math.sin(a) * .06, Math.cos(a) * .066), nu: 28, nv: 8});
    tube(mb, [[.03, .76, .075], [.05, .66, .1], [.045, .52, .105]], v => .03 * (1 - v * .3), {col: (v, a, p) => cmul(sc, .92 + .08 * Math.sin(p[1] * 90)), ns: 8, nu: 8}); }
}

// ---------------------------------------------------------------- arms
const POSE = { // elbow, hand for the right arm (x<0); the left arm mirrors x
  rest: [[-.205, .58, -.005], [-.215, .44, .035]], chin: [[-.13, .6, .13], [-.06, .745, .125]], support: [[-.19, .59, .07], [.07, .6, .135]],
  book: [[-.2, .58, .05], [-.11, .64, .15]], gesture: [[-.24, .64, .1], [-.29, .71, .21]], raise: [[-.23, .88, .03], [-.24, 1.04, .06]],
  heart: [[-.17, .6, .09], [-.05, .67, .135]], staff: [[-.235, .6, .07], [-.25, .68, .15]], lantern: [[-.25, .84, .07], [-.27, .97, .11]],
  fist: [[-.26, .84, .04], [-.27, .99, .06]], cup: [[-.23, .6, .12], [-.2, .76, .2]], temple: [[-.21, .79, .11], [-.11, .93, .07]],
  lap: [[-.2, .56, .06], [-.045, .53, .15]], mudra: [[-.19, .58, .07], [-.15, .72, .16]], point: [[-.25, .7, .11], [-.3, .79, .23]],
  clasp: [[-.17, .6, .09], [-.025, .65, .15]], orb: [[-.23, .6, .1], [-.2, .66, .22]], quill: [[-.2, .6, .1], [-.13, .71, .17]],
  pipe: [[-.15, .62, .13], [-.06, .76, .13]], pocket: [[-.2, .56, .0], [-.15, .47, .06]], hip: [[-.25, .6, -.03], [-.16, .5, .02]],
  scroll: [[-.2, .58, .06], [-.12, .63, .16]], sword: [[-.22, .58, .06], [-.24, .6, .16]],
};
// An arm sculpted rather than piped: a deltoid at the shoulder, the swell of the upper arm, a narrow elbow, the
// forearm's belly and a slim wrist. Sleeves sit over it with their own weight: folds bunch at the elbow, a wide
// sleeve hangs from the forearm like a bell, a short sleeve ends in a turned hem.
const ARM_R = [[0, .04], [.1, .043], [.24, .04], [.4, .035], [.5, .031], [.56, .031], [.66, .033], [.8, .029], [.93, .024], [1, .022]];
const armR = v => { for (let k = 1; k < ARM_R.length; k++) if (v <= ARM_R[k][0]) { const [a, ra] = ARM_R[k - 1], [b, rb] = ARM_R[k], t = (v - a) / (b - a); return ra + (rb - ra) * t * t * (3 - 2 * t); } return .022; };
function buildArm(S, side, sk) { // side -1 right, +1 left
  const mb = new MB(), key = side < 0 ? 'R' : 'L', pose = POSE[S[key] || 'rest'] || POSE.rest, mir = p => [p[0] * -side, p[1], p[2]];
  const Sh = [side * SH_X, SH_Y, -.005], E = mir(pose[0]), H = mir(pose[1]);
  const c = hx(S.armc) || (S.drape && side > 0 ? hx(S.drape) : hx(S.c)), sl = S.sl || 'fit', bare = sl === 'bare' || (S.bare === 'R' && side < 0), cuff = S.cuff;
  const wide = sl === 'wide', sc = hx(S.cloak && S.cloakArm ? S.cloak : null) || c, DT = FG.det || 1;
  const wristIn = vlerp(E, H, .8), skin = v => bare || (sl === 'short' && v > .3);
  const ph = side * 1.7 + (S.c ? parseInt(S.c.slice(1, 3), 16) * .05 : 0);
  const rf = (v, a, dir = [0, 0, 1]) => { const r0 = armR(v) * .9; if (skin(v)) return r0 + (v < .15 ? .004 * Math.max(0, dir[1]) : 0) - .003 * Math.max(0, -vdot(dir, vnorm(vsub(Sh, E)))) * sst(.4, .5, v) * sst(.62, .52, v);
    const el = Math.exp(-(((v - .52) / .08) ** 2)); // the cloth gathers into rings at the bend of the elbow
    let r = r0 + .007 + .004 * Math.sin(a * 3 + ph + v * 6) + el * (.005 + .004 * Math.sin(v * 70 + a * 2 + ph));
    r += .0035 * Math.sin(a * 5 + v * 9 + ph * 2) * (1 - el); // long folds down the sleeve
    if (sl === 'short' && v > .2) r += .006 * sst(.2, .29, v);
    if (wide) r += .012 * sst(.3, 1, v) + .055 * Math.max(0, -dir[1]) ** 1.5 * sst(.35, 1, v) + .006 * Math.sin(a * 6 + v * 8);
    else if (v > .86) r += .003 * sst(.86, .95, v); // a sleeve that ends a little proud of the wrist
    return r; };
  tube(mb, [vadd(Sh, [-side * .05, .006, 0]), Sh, E, wristIn], rf,
    {col: v => skin(v) ? sk : sc, ns: Math.round(22 * DT), nu: Math.round(16 * DT), capA: 1, capB: wide ? 'flat' : 1, capCol: wide ? cmul(sc, .3) : null});
  if (!wide) tube(mb, [vlerp(E, H, .74), vlerp(E, H, 1.02)], v => armR(.9 + v * .1) * .9, {col: sk, nu: 10, capB: 1});
  if (cuff) { const d = vnorm(vsub(H, E)), cc = cuff === 'lace' ? [.93, .91, .86] : hx(cuff); torus(mb, vadd(wristIn, vmul(d, .012)), .036, .012, cc, {ax: d, nu: 24, nv: 6, tf: a => cuff === 'lace' ? 1 + .35 * Math.sin(a * 9) : 1}); }
  if (S.g === 'armour') { const gc = tagm(hx(S.c), MT.gold); for (let k = 0; k < 2; k++) // a domed pauldron with one lame beneath it
      ellip(mb, vadd(Sh, [side * (.008 + k * .01), .012 - k * .026, 0]), k ? [.046, .022, .05] : [.054, .034, .058], {col: gc, nu: 22, nv: 10, v1: .5, rot: q => rotAxis(q, [0, 0, 1], side * (.3 + k * .2))}); }
  const d = vnorm(vsub(H, E)), hs = S['h' + key] || handFor(S[key]);
  hand(mb, H, d, side, hs, S[key] || 'rest', sk);
  const pr = S['p' + key]; if (pr) prop(mb, pr, H, d, side, S);
  return {mb, pivot: Sh, hp: H}; }
// A hand with a palm, four fingers in three joints and an opposed thumb, curled to suit what it is doing.
const HANDS = { // finger curls per joint [base, middle, tip] (radians); spread; thumb [out, curl]
  open: {f: [[.12, .18, .12], [.1, .15, .1], [.12, .18, .12], [.18, .22, .15]], sp: .1, th: [.75, .25]},
  hold: {f: [[.95, 1.1, .7], [1, 1.15, .75], [1.05, 1.2, .8], [1.1, 1.2, .8]], sp: .02, th: [.35, .6]},
  fist: {f: [[1.45, 1.55, 1.1], [1.5, 1.6, 1.1], [1.5, 1.6, 1.1], [1.5, 1.6, 1.1]], sp: 0, th: [.25, 1]},
  point: {f: [[.05, .05, .05], [1.45, 1.55, 1.1], [1.5, 1.6, 1.1], [1.5, 1.6, 1.1]], sp: .02, th: [.3, .9]},
  rest: {f: [[.35, .45, .3], [.4, .5, .35], [.45, .55, .35], [.5, .55, .4]], sp: .04, th: [.4, .3]},
};
function hand(mb, H, d, side, hs, pose, sk) {
  const st = HANDS[hs === 'open' ? 'open' : hs === 'fist' ? 'fist' : hs === 'point' ? 'point' : pose === 'rest' || pose === 'pocket' || pose === 'hip' ? 'rest' : 'hold'];
  const med = [-side, 0, 0], perp = (v, ax) => vnorm(vsub(v, vmul(ax, vdot(v, ax))));
  // the palm faces up for an open gesture, inward for everything else
  let pn = hs === 'open' ? perp([med[0] * .45, 1, .2], d) : hs === 'point' ? perp([med[0], -.6, 0], d) : perp(vadd(med, [0, -.15, -.2]), d);
  let tx = vcross(d, pn); if (vdot(tx, hs === 'open' ? [side, 0, 0] : [0, .3, 1]) < 0) tx = vmul(tx, -1); // the thumb side of the hand
  const DT = FG.det || 1, nu = Math.max(5, Math.round(7 * DT)), L = .074, at = (o, x, y, z) => vadd(o, vadd(vmul(tx, x), vadd(vmul(pn, y), vmul(d, z))));
  const c0 = at(H, 0, 0, .006);
  ellip(mb, at(c0, 0, 0, .021), [.0215, .0105, .026], {col: sk, nu: Math.round(14 * DT), nv: Math.round(10 * DT), rot: q => vadd(vadd(vmul(tx, q[0]), vmul(pn, q[1] - .003 * Math.max(0, q[1] / .0105) * (1 - (q[0] / .0215) ** 2))), vmul(d, q[2]))});
  const fl = [.95, 1, .96, .78], fx = [.0135, .0045, -.0045, -.0135];
  for (let f = 0; f < 4; f++) { let p = at(c0, fx[f], .001, .043), dir = vnorm(vadd(d, vmul(tx, (fx[f] / .0135) * st.sp * .5))), up = pn; const pts = [vsub(p, vmul(dir, .006)), p];
    const seg = [.021, .014, .011].map(x => x * fl[f]);
    for (let j = 0; j < 3; j++) { const ax = vnorm(vcross(dir, up)); dir = rotAxis(dir, ax, -st.f[f][j]); up = rotAxis(up, ax, -st.f[f][j]); p = vadd(p, vmul(dir, seg[j])); pts.push(p); }
    tube(mb, pts, v => (.0058 - .0014 * v) * (f === 3 ? .88 : 1), {col: sk, ns: Math.round(8 * DT), nu, capB: 1}); }
  // thumb: from the heel of the palm, out to the side and then across
  let p = at(c0, .017, .004, .012), dir = vnorm(vadd(vmul(d, .75), vadd(vmul(tx, st.th[0]), vmul(pn, .15)))); const pts = [p];
  for (let j = 0; j < 2; j++) { p = vadd(p, vmul(dir, j ? .016 : .022)); pts.push(p); dir = vnorm(rotAxis(dir, d, 0) ); dir = vnorm(vsub(dir, vmul(tx, st.th[1] * .55))); dir = vnorm(vsub(dir, vmul(pn, st.th[1] * .35))); }
  pts.push(vadd(p, vmul(dir, .012)));
  tube(mb, pts, v => .0072 - .0018 * v, {col: sk, ns: Math.round(8 * DT), nu, capB: 1}); }
const shade0 = (c) => c;
function handFor(pose) { return ({gesture: 'open', orb: 'open', mudra: 'open', raise: 'point', point: 'point', fist: 'fist', lantern: 'fist', staff: 'fist', sword: 'fist'})[pose] || 'hold'; }
function alignTo(q, d, up) { // rotate local q (z = along d) into world
  const z = d, u = up || (Math.abs(z[1]) < .9 ? [0, 1, 0] : [1, 0, 0]), x = vnorm(vcross(u, z)), y = vcross(z, x); return vadd(vadd(vmul(x, q[0]), vmul(y, q[1])), vmul(z, q[2])); }
function prop(mb, t, H, d, side, S) {
  const gold = hx('#c9a040'), at = vadd(H, vmul(d, .03)), up = [0, 1, 0];
  const pc = hx(S.propc);
  if (t === 'book') { const cc = tagm(pc || hx('#6a2418'), MT.leather), gl = tagm(hx('#c9a040'), MT.gold); const ax = vnorm([-side * .5, .2, 1]), ay = vnorm(vcross(ax, [side, 0, 0])), az = vcross(ax, ay), R = [ax, vnorm(vcross(az, ax)), az];
    // a bound book: page block, two boards, a rounded spine with gilt bands
    const c0 = vadd(at, [side * -.03, -.01, .02]); box(mb, vadd(c0, vmul(R[2], .002)), [.022, .102, .078], R, PAPER);
    for (const s2 of [-1, 1]) box(mb, vadd(c0, vmul(R[0], s2 * .0125)), [.004, .11, .084], R, cc);
    const sp = vsub(c0, vmul(R[2], .041)); tube(mb, [vsub(sp, vmul(R[1], .055)), vadd(sp, vmul(R[1], .055))], () => .0135, {col: cc, nu: 10, capA: 'flat', capB: 'flat'});
    for (const y of [-.035, -.012, .012, .035]) torus(mb, vadd(sp, vmul(R[1], y)), .0136, .0018, gl, {ax: R[1], nu: 12, nv: 4}); }
  if (t === 'scroll') { tube(mb, [vadd(at, [-.075, -.01, 0]), vadd(at, [.075, .01, 0])], () => .02, {col: PAPER3, capA: 'flat', capB: 'flat', nu: 12});
    for (const s2 of [-1, 1]) tube(mb, [vadd(at, [s2 * .075, s2 * .01, 0]), vadd(at, [s2 * .09, s2 * .012, 0])], () => .026, {col: hx('#6a4020'), capA: 1, capB: 1, nu: 10}); }
  if (t === 'lantern') { const c0 = vadd(H, [0, -.08, .01]); box(mb, c0, [.05, .07, .05], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], glow('#ffc060', .85)); for (const y of [-.04, .04]) box(mb, vadd(c0, [0, y, 0]), [.062, .012, .062], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], hx('#3a2a1a'));
    tube(mb, [vadd(c0, [0, .045, 0]), vadd(H, [0, -.005, 0])], () => .004, {col: hx('#3a2a1a'), nu: 5}); }
  if (t === 'staff' || t === 'crozier' || t === 'sceptre' || t === 'wood') { const top = t === 'sceptre' ? vadd(H, [0, .2, .01]) : [H[0], 1.12, H[2] + .01], bot = t === 'sceptre' ? vadd(H, [0, -.22, 0]) : [H[0], .015, H[2] - .01];
    const col = t === 'wood' ? hx('#5a3a20') : gold; tube(mb, t === 'wood' ? [bot, vlerp(bot, top, .5), vadd(top, [.02, 0, 0])] : [bot, top], v => t === 'wood' ? .016 + .005 * Math.sin(v * 30) : .012, {col, ns: t === 'wood' ? 10 : 2, nu: 8, capA: 1, capB: 1});
    if (t === 'crozier') tube(mb, [top, vadd(top, [0, .08, 0]), vadd(top, [-side * .05, .13, 0]), vadd(top, [-side * .09, .08, 0]), vadd(top, [-side * .06, .04, 0])], () => .014, {col: gold, ns: 12, capB: 1});
    if (t === 'sceptre') ellip(mb, vadd(top, [0, .03, 0]), [.035, .04, .035], {col: glow('#e8c060', .4), nu: 10, nv: 8}); }
  if (t === 'orb' || t === 'star' || t === 'flame' || t === 'heart' || t === 'globe' || t === 'bolt' || t === 'darkorb' || t === 'apple' || t === 'firepage' || t === 'butterfly') {
    const col = {orb: glow('#ffc050', .65), star: glow('#80b0ff', .7), flame: glow('#ff7a20', 1), heart: glow('#ff8a40', .9), globe: glow('#e8b850', .5), bolt: glow('#c070ff', 1), darkorb: glow('#7a40c0', .8), apple: hx('#a01818'), firepage: glow('#ff9a30', .9), butterfly: glow('#80c0ff', .8)}[t];
    const r = t === 'apple' ? .028 : t === 'globe' ? .055 : .042, c0 = vadd(at, [0, t === 'heart' ? 0 : .05, .01]);
    if (t === 'butterfly') { for (const s2 of [-1, 1]) ellip(mb, vadd(c0, [s2 * .03, .01, 0]), [.035, .025, .006], {col, nu: 10, nv: 6, rot: q => rotAxis(q, [0, 1, 0], s2 * .5)}); }
    else if (t === 'firepage') { box(mb, vadd(at, [0, .02, .01]), [.07, .09, .004], [[1, 0, 0], vnorm([0, 1, -.3]), vnorm([0, .3, 1])], PAPER2); ellip(mb, vadd(at, [0, .09, .01]), [.03, .05, .03], {col, nu: 10, nv: 8}); }
    else ellip(mb, c0, [r, r, r], {col, nu: 14, nv: 10, disp: t === 'flame' ? dd => .3 * Math.max(0, dd[1]) : t === 'globe' ? dd => .05 * Math.sin(dd[0] * 9) * Math.sin(dd[1] * 9) : null}); }
  if (t === 'cube') box(mb, vadd(at, [0, .05, .01]), [.05, .05, .05], [vnorm([1, 1, 0]), vnorm([-1, 1, 0]), [0, 0, 1]], glow('#a0e0ff', .7));
  if (t === 'quill') tube(mb, [vsub(at, vmul(d, .02)), vadd(at, [0, .09, .02]), vadd(at, [side * -.02, .17, .02])], v => .004 + .016 * Math.sin(Math.PI * Math.min(1, v * 1.2)), {col: [.95, .94, .9], ns: 8, nu: 6});
  if (t === 'cup') { tube(mb, [vadd(at, [0, -.01, 0]), vadd(at, [0, .02, 0]), vadd(at, [0, .055, 0])], v => .008 + .04 * v * v, {col: gold, ns: 6, nu: 14, capA: 1}); }
  if (t === 'chains') for (let i = 0; i < 4; i++) torus(mb, vadd(H, [side * .01 * i, -.05 - i * .035, .0]), .018, .006, glow('#e8b040', .5), {ax: i % 2 ? [1, 0, 0] : [0, 0, 1], nu: 12, nv: 5});
  if (t === 'shield') { ellip(mb, vadd(H, [side * .02, -.01, .05]), [.13, .16, .025], {col: (dd) => Math.hypot(dd[0], dd[1]) > .93 ? gold : hx(S.shieldc || '#2a4a9a'), nu: 24, nv: 10});
    ellip(mb, vadd(H, [side * .02, 0, .075]), [.035, .045, .01], {col: gold, nu: 10, nv: 6}); }
  if (t === 'paper') box(mb, vadd(at, [0, .03, .01]), [.075, .1, .004], [[1, 0, 0], vnorm([0, 1, -.4]), vnorm([0, .4, 1])], PAPER2);
  if (t === 'blade') box(mb, vadd(at, [0, .06, .01]), [.012, .12, .03], [[1, 0, 0], vnorm([0, 1, .3]), vnorm([0, -.3, 1])], glow('#ffe8a0', .9));
  if (t === 'sword') { box(mb, vadd(H, [0, .2, .015]), [.02, .34, .006], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], hx('#c8ccd8')); box(mb, vadd(H, [0, .03, .015]), [.09, .016, .02], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], gold); }
  if (t === 'pipe' || t === 'cigar' || t === 'cig') { const a = vadd(at, [side * -.01, .02, .03]), b = vadd(a, [side * -.06, .015, .04]); tube(mb, [a, b], () => t === 'cig' ? .005 : .009, {col: t === 'pipe' ? hx('#4a2a18') : t === 'cig' ? [.95, .94, .9] : hx('#6a4024'), capA: 1, capB: 1, nu: 6});
    if (t === 'pipe') tube(mb, [b, vadd(b, [0, .035, 0])], () => .016, {col: hx('#4a2a18'), capA: 1, nu: 8}); ellip(mb, t === 'pipe' ? vadd(b, [0, .036, 0]) : b, [.008, .008, .008], {col: glow('#ff6020', .9), nu: 6, nv: 4}); }
  if (t === 'lens') { const c0 = vadd(at, [0, .045, .012]); torus(mb, c0, .03, .0045, gold, {ax: [0, 0, 1], nu: 24, nv: 5}); ellip(mb, c0, [.028, .028, .005], {col: tagm([.62, .74, .8], MT.glass), nu: 18, nv: 8}); }
  if (t === 'rose') { const g2 = tagm(hx('#3a5a2a'), MT.leather), rc = hx('#b0182a'), top = vadd(at, [side * -.01, .1, .02]); tube(mb, [vadd(at, [0, -.03, 0]), at, top], () => .0035, {col: g2, nu: 5});
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .006 + i * .0018; ellip(mb, vadd(top, [Math.cos(a) * r, .008 - i * .0012, Math.sin(a) * r]), [.011, .009, .006], {col: cmul(rc, .8 + .03 * i), nu: 8, nv: 6, rot: q => rotAxis(q, [0, 1, 0], a)}); }
    ellip(mb, vadd(at, [side * -.004, .05, .01]), [.014, .004, .008], {col: g2, nu: 8, nv: 4}); }
  if (t === 'scales') { const top = vadd(at, [0, .13, .02]), bar = .075; tube(mb, [vadd(at, [0, -.01, .02]), top], () => .004, {col: gold, nu: 6, capB: 1}); ellip(mb, vadd(top, [0, .006, 0]), [.008, .008, .008], {col: gold, nu: 8, nv: 6});
    tube(mb, [vadd(top, [-bar, -.004, 0]), vadd(top, [0, .002, 0]), vadd(top, [bar, -.004, 0])], () => .0028, {col: gold, nu: 5, ns: 6});
    for (const s2 of [-1, 1]) { const pc0 = vadd(top, [s2 * bar, -.075, 0]); for (const a of [0, 2.1, 4.2]) tube(mb, [vadd(top, [s2 * bar, -.004, 0]), vadd(pc0, [Math.cos(a) * .022, .004, Math.sin(a) * .022])], () => .0009, {col: gold, nu: 4});
      ellip(mb, pc0, [.026, .009, .026], {col: gold, nu: 16, nv: 6, v0: .5}); } }
  if (t === 'wheat') { const wc = tagm(hx('#d0a848'), MT.paper); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, b = vadd(at, [Math.cos(a) * .006, -.05, Math.sin(a) * .006]), tp = vadd(at, [Math.cos(a) * .03, .12 + .01 * Math.sin(i * 3), Math.sin(a) * .03 + .02]);
      tube(mb, [b, at, tp], () => .0022, {col: wc, nu: 4, ns: 6}); ellip(mb, vadd(tp, [0, .02, 0]), [.0055, .022, .0055], {col: cmul(wc, 1.05), nu: 8, nv: 8, disp: d => .25 * Math.abs(Math.sin(d[1] * 14))}); } }
  if (t === 'coins') for (let i = 0; i < 5; i++) tube(mb, [vadd(at, [i * .002 * side, .01 + i * .0055, .015]), vadd(at, [i * .002 * side, .0145 + i * .0055, .015])], () => .016, {col: gold, nu: 16, capA: 'flat', capB: 'flat'});
  if (t === 'hourglass') { const c0 = vadd(at, [0, .055, .015]), gc = tagm([.8, .82, .78], MT.glass), sand = tagm(hx('#d8b070'), MT.paper);
    sweep(mb, [[.045, .022, .022], [.025, .018, .018], [.003, .003, .003], [-.025, .018, .018], [-.045, .022, .022]].map(r => [c0[1] + r[0], r[1], r[2], 2, c0[2], c0[0]]), {nu: 18, per: 3, col: (th, y) => y < c0[1] - .02 ? sand : gc});
    for (const y of [-.05, .05]) tube(mb, [vadd(c0, [0, y - .004, 0]), vadd(c0, [0, y + .004, 0])], () => .03, {col: hx('#5a3a20'), nu: 16, capA: 'flat', capB: 'flat'});
    for (const a of [0, 2.1, 4.2]) tube(mb, [vadd(c0, [Math.cos(a) * .026, -.05, Math.sin(a) * .026]), vadd(c0, [Math.cos(a) * .026, .05, Math.sin(a) * .026])], () => .003, {col: hx('#5a3a20'), nu: 5}); }
  if (t === 'cane') { const wd = tagm(hx('#3a2418'), MT.leather), bot = [H[0] + side * .03, .015, H[2] + .05]; tube(mb, [bot, vadd(H, [0, -.01, .005])], () => .007, {col: wd, nu: 8, capA: 1});
    tube(mb, [vadd(H, [0, -.01, .005]), vadd(H, [0, .02, .01]), vadd(H, [-side * .02, .03, .02]), vadd(H, [-side * .035, .015, .025])], () => .007, {col: wd, nu: 8, ns: 8, capB: 1}); }
  if (t === 'grapes') { const gc = tagm(hx('#4a1a4a'), MT.glass), c0 = vadd(at, [0, -.03, .02]); for (let i = 0; i < 14; i++) { const r = i < 1 ? 0 : i < 6 ? .012 : .02, a = i * 2.4; ellip(mb, vadd(c0, [Math.cos(a) * r * (1 - i * .03), -i * .0045, Math.sin(a) * r * .7]), [.0085, .0085, .0085], {col: gc, nu: 8, nv: 6}); }
    ellip(mb, vadd(c0, [.012, .014, -.004]), [.022, .004, .016], {col: tagm(hx('#4a6a2a'), MT.leather), nu: 10, nv: 4}); }
  if (t === 'astrolabe') { const c0 = vadd(at, [0, .055, .015]); for (const ax of [[0, 1, 0], vnorm([1, 0, .4]), vnorm([0, .5, 1])]) torus(mb, c0, .038, .0025, gold, {ax, nu: 32, nv: 4});
    ellip(mb, c0, [.012, .012, .012], {col: tagm(hx('#3a5a8a'), MT.glass), nu: 10, nv: 8}); tube(mb, [vadd(c0, [0, -.05, 0]), vadd(c0, [0, .05, 0])], () => .0025, {col: gold, nu: 5}); }
  if (t === 'flask') { ellip(mb, vadd(at, [0, .04, .01]), [.04, .04, .04], {col: glow('#40ffb0', .8), nu: 12, nv: 8}); tube(mb, [vadd(at, [0, .075, .01]), vadd(at, [0, .11, .01])], () => .012, {col: hx('#a0c8c0'), capB: 1, nu: 6}); }
}

// ---------------------------------------------------------------- assembly
function figBuild(id, px) {
  const S = FIGSPEC[id], hd = headData(id); if (!S || !hd) return null;
  const sk = tagm(hx(S.skin) || skinTone(hd.skin), MT.skin);
  const {body, shells} = buildBody(S, sk);
  const head = buildHead(id, S, hd, px);
  // head-local → figure space
  // refined proportions: the head is a sixth smaller than the earlier miniature, sitting at the same chin line, so the
  // figure reads nearer five heads tall than four. The whole figure is then raised back to its old height (see scale).
  const fs0 = .158 * 1.17 * (S.hs || 1), fs = fs0 * HEAD_K, chin = 1 - 2 * hd.ry * fs0, hy = chin - (hd.cy - hd.ry) * fs, hz = .012 - hd.cz * fs0 + (fs0 - fs) * .4, top = chin + 2 * hd.ry * fs;
  head.map(p => [p[0] * fs, p[1] * fs + hy, p[2] * fs + hz]);
  const arms = [buildArm(S, -1, sk), buildArm(S, 1, sk)];
  const base = S.lotus ? .36 : 0, scale = (S.h || 1) * (S.lotus ? 1.14 : 1) / top;
  // a slimmer, more statuesque build: narrow the body, sleeves and props a touch about the centre line
  for (const m of [body, ...shells.map(s => s.mb)]) m.map(p => [p[0] * SLIM, p[1], p[2]]);
  for (const a of arms) { a.mb.map(p => [p[0] * SLIM, p[1], p[2]]); a.pivot = [a.pivot[0] * SLIM, a.pivot[1], a.pivot[2]]; if (a.hp) a.hp = [a.hp[0] * SLIM, a.hp[1], a.hp[2]]; }
  const parts = [body, head, arms[0].mb, arms[1].mb, ...shells.map(s => s.mb)]; for (const m of parts) if (!m.n) m.normals();
  bakeAO(parts, {ground: S.lotus ? .36 : 0});
  const R = hd.H.R, ez = [R[2], R[5], R[8]];
  const hyaw = clamp(Math.atan2(ez[0], ez[2]), -.7, .7) * .6 + (S.hyaw || 0), hpitch = -clamp(Math.asin(clamp(ez[1], -1, 1)), -.5, .5) * .3;
  const hairCol = cmul(hx(S.hc) || hd.hair || [.25, .2, .16], .5);
  return {body, head, arms, shells, hairCol, neck: [0, .8, 0], base, scale, top: S.lotus ? top - .36 : top, hat: S.hat, hyaw, hpitch}; }
