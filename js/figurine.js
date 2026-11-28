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
const cmix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], cmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const hx = c => { if (!c) return null; if (Array.isArray(c)) return c; const n = parseInt(c.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const glow = (c, k = 1) => { c = hx(c); const m = (c[0] + c[1] + c[2]) / 3, d = .28; // emissive props read as lit glass and gilt, not neon
  const o = [Math.min(1, (c[0] * (1 - d) + m * d) * 1.08), Math.min(1, (c[1] * (1 - d) + m * d) * 1.08), Math.min(1, (c[2] * (1 - d) + m * d) * 1.08)]; o.e = k * .62; return o; }; // emissive: stored as negative texture weight
function h3(x, y, z) { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); }
function vn(x, y, z) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz; const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t; return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), u), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), u), v), L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), u), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), u), v), w); }
const fbm = (x, y, z) => vn(x, y, z) * .6 + vn(x * 2.1 + 5, y * 2.1, z * 2.1) * .3 + vn(x * 4.3, y * 4.3 + 3, z * 4.3) * .1;
function rotAxis(v, k, a) { const c = Math.cos(a), s = Math.sin(a); return vadd(vadd(vmul(v, c), vmul(vcross(k, v), s)), vmul(k, vdot(k, v) * (1 - c))); }

// ---------------------------------------------------------------- mesh builder
class MB {
  constructor() { this.p = []; this.c = []; this.uv = []; this.i = []; this.n = null; }
  get nv() { return this.p.length / 3; }
  v(p, c, uv, tw) { this.p.push(p[0], p[1], p[2]); this.c.push(c[0], c[1], c[2], c.e ? -c.e : (tw || 0)); this.uv.push(uv ? uv[0] : 0, uv ? uv[1] : 0); return this.nv - 1; }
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
  append(m) { const b = this.nv; for (const x of m.p) this.p.push(x); for (const x of m.c) this.c.push(x); for (const x of m.uv) this.uv.push(x); for (const x of m.i) this.i.push(x + b); if (m.n) { const N = new Float32Array(this.p.length); if (this.n) N.set(this.n); N.set(m.n, b * 3); this.n = N; } }
  fan(ring, ctrP, col, inside) { // close a ring of vertex indices with a centre vertex
    const c = this.v(ctrP, col), i0 = this.i.length; for (let k = 0; k < ring.length; k++) this.i.push(c, ring[k], ring[(k + 1) % ring.length]);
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
  const g = mb.grid(nu, m, (u, v) => { const i = Math.round(v * m), a = u * TAU, b = vcross(T[i], N[i]), r = rf(v, a);
    const p = vadd(C[i], vadd(vmul(N[i], Math.cos(a) * r), vmul(b, Math.sin(a) * r))); return {p, c: o.col ? (typeof o.col === 'function' ? o.col(v, a, p) : o.col) : [1, 1, 1]}; }, {wrap: true});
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
  const mb = new MB(), sk = S.skin ? hx(S.skin) : cmix(hd.skin, skinTone(hd.skin), .5), hc = hx(S.hc) || hd.hair || [.25, .2, .16], bc = hx(S.bc) || hd.beard || hc;
  const {rx, ry, rz, cy, cz, k} = hd, C = [0, cy, cz];
  const tex = [], texMark = (v0, v1, gain = 1, lo = .06, hi = .5, dif = true) => tex.push([v0, v1, gain, lo, hi, dif]);
  // skull + face
  let v0 = mb.nv; const bald = S.hair === 'bald' || S.hair === 'balding' || S.hair === 'tonsure';
  ellip(mb, C, [rx, ry, rz], {nu: 64, nv: 48, col: (d, p) => p[1] > (bald ? 2 : .35) && d[2] < .2 ? hc : sk,
    rot: q => { const p = vadd(C, q); if (q[2] > -.05) { const z = hd.zf(p[0], p[1]); if (z != null) { const w = hd.wf(p[0], p[1]); q[2] = Math.max(q[2], q[2] + (z - p[2]) * w); } }
      if (q[1] < -.25 * ry) { const t = sst(-.25, -1, q[1] / ry); q[0] *= 1 - .18 * t; } return q; }});
  texMark(v0, mb.nv, 1);
  // ears
  for (const sx of [-1, 1]) { const e = k[sx > 0 ? 'earL' : 'earR']; v0 = mb.nv; ellip(mb, [sx * (rx * .97), (e[1] + k.nose[1]) / 2 - .02, cz + .04], [.06, .14, .1], {nu: 10, nv: 8, col: cmul(sk, .92)}); texMark(v0, mb.nv, .6); }
  // hair
  hairMesh(mb, S, hd, hc, C, texMark);
  beardMesh(mb, S, hd, bc, sk, texMark);
  if (S.gl) glasses(mb, hd, hx(S.gl));
  if (S.hat) hatMesh(mb, S, hd, texMark);
  if (S.halo) { const hc2 = hx(S.halo); torus(mb, [0, cy + .08, cz - rz - .1], 1.0, .04, glow(hc2, .55), {ax: [0, 0, 1], nu: 48, nv: 6}); }
  // texture projection: weight by how directly the painting saw each surface
  mb.normals();
  const known = new Uint8Array(mb.nv), mark = new Uint8Array(mb.nv);
  for (const [a, b, gain, lo, hi, dif] of tex) for (let i = a; i < b; i++) { const p = [mb.p[i * 3], mb.p[i * 3 + 1], mb.p[i * 3 + 2]], n = [mb.n[i * 3], mb.n[i * 3 + 1], mb.n[i * 3 + 2]];
    const uv = hd.uv(p); mb.uv[i * 2] = uv[0]; mb.uv[i * 2 + 1] = uv[1]; const inb = sst(0, .03, Math.min(uv[0], 1 - uv[0], uv[1], 1 - uv[1]));
    const pre = mb.c[i * 4 + 3], fade = pre <= -2 ? -pre - 2 : 1, vis = hd.vis(n); if (pre >= 0 || pre <= -2) mb.c[i * 4 + 3] = sst(lo, hi, vis) * inb * gain * fade;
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
  ellip(mb, C, [rx, ry, rz], {nu: 56, nv: 40, v0: 0, v1: .82, col: hc,
    disp: d => { const top = sst(.2, .9, d[1]), back = sst(.1, -.8, d[2]); let t = tSide + (tTop - tSide) * top + (tBack - tSide) * back * (1 - top);
      if (st === 'balding' || st === 'balding_wild') t *= sst(.7, .45, d[1]); if (st === 'tonsure') t *= sst(.86, .78, d[1]);
      if (curl) t += curl * (fbm(d[0] * 7 + 3, d[1] * 7, d[2] * 7) - .45) * 2; if (st === 'ushnisha') t += .03 * Math.abs(Math.sin(d[0] * 40) * Math.sin(d[1] * 40) * Math.sin(d[2] * 40)) ** .5;
      if (st === 'wig') t += .02 * Math.sin(d[2] * 9) * (1 - top);
      return Math.max(.012, t) / ((rx + ry + rz) / 3); },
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
    ellip(mb, [0, hd.cy, cz], [rx + th, hd.ry + th * .6, hd.rz + th], {nu: 48, nv: 36, v0: .4, v1: 1, col: bc,
      rot: q => { const p = vadd([0, hd.cy, cz], q); if (q[2] > -.1) { const z = hd.zf(p[0] / (1 + th), p[1]); if (z != null) { const w = hd.wf(p[0] / (1 + th), p[1]); q[2] = Math.max(q[2], q[2] + (z + th * .8 - p[2]) * w); } } return q; },
      keep: (d, p) => d[2] > -.35 && p[1] < (Math.abs(p[0]) < .2 ? mo[1] - .05 : k.nose[1] - .05 + Math.abs(p[0]) * .1) && p[1] > ch[1] - .2 && Math.abs(p[0]) > (p[1] > mo[1] - .12 ? .16 : 0)});
    // the beard mass below the chin
    const zt = ch[2] - .14, rows = st === 'long' ? [[mo[1] - .08, jw * .9, .22], [ch[1] - .02, jw * wide, .3], [ch[1] - .3, jw * .85, .27], [ch[1] - .6, jw * .6, .21], [ch[1] - L * .9, jw * .32, .13], [ch[1] - L, jw * .12, .07]]
      : st === 'full' ? [[mo[1] - .08, jw * .95, .22], [ch[1] - .02, jw * wide, .3], [ch[1] - .22, jw * .9, .26], [ch[1] - L, jw * .4, .14]] : [[mo[1] - .08, jw * .9, .2], [ch[1] - .02, jw * .95, .24], [ch[1] - L, jw * .5, .12]];
    sweep(mb, rows.map((r, i) => [r[0], r[1], r[2], 2, zt + i * .02]), {nu: 44, per: 3, col: (t, y, p, f) => cmul(bc, clamp(.84 + f * 2.6, .62, 1.12)), fold: (t, y) => .05 * (fbm(t * 3, y * 6, 2) - .5) + .025 * Math.sin(t * 16 + y * 4) + .014 * Math.sin(t * 37 + y * 9), ctr: m => [0, m[1], zt], capBot: true}); // locks of hair, lit and shadowed strand by strand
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
  if (t === 'laurel') { const lc = hx('#6a8a3a'), gc = hx('#c9b050'); for (let i = 0; i < 22; i++) { const a = (i / 22 - .5) * 4.4 + Math.PI, x = Math.sin(a) * rx * 1.04, z = cz + Math.cos(a) * rz * 1.04, y = cy + .32 - Math.cos(a) * .06;
      ellip(mb, [x, y, z], [.07, .035, .1], {col: i % 3 ? lc : gc, nu: 8, nv: 6, rot: q => rotAxis(q, [0, 1, 0], a + .6)}); } }
  texMark(v0, mb.nv, .9, .15, .5); }

// ---------------------------------------------------------------- body
const SH_Y = .736, SH_X = .163;
function bodyProfile(S) { const w = S.w || 1, f = S.f; const sx = f ? .9 : 1, wx = f ? .86 : 1;
  return [[.80, .04, .042, 2], [.776, .05, .05, 2], [.763, .105 * sx, .072, 2.3], [.748, .148 * sx * w, .082, 2.7], [.728, .158 * sx * w, .088, 2.6], [.68, .15 * w * (f ? .92 : 1), .093, 2.3], [.62, .14 * w * wx, .09, 2.1], [.55, .128 * w * wx, .085, 2], [.5, .124 * w * wx, .083, 2], [.44, .134 * w, .09, 2]]; }
function fold(amp, k1 = 9, k2 = 17, seed = 0) { return (th, y) => { const a = amp(y); if (!a) return 0; const ph = fbm(th * .6 + seed, y * 2.5, seed) * 4; return a * (.62 * Math.sin(k1 * th + ph) + .38 * Math.sin(k2 * th + 1.7 + ph * 1.3)); }; }
function buildBody(S, sk) {
  const body = new MB(), shells = [], g = S.g, c = hx(S.c), c2 = hx(S.c2) || cmul(c, .8), tr = hx(S.t), legs = hx(S.legs) || cmul(c, .75), hose = hx(S.hose) || [.88, .85, .8], shoe = hx(S.shoe) || [.08, .07, .07];
  const prof = bodyProfile(S), skirt = g === 'robe' || g === 'gown' || g === 'hanfu' || g === 'habit';
  const drapeC = hx(S.drape), bareR = S.bare === 'R';
  const dl = (x, y) => y < .44 + (x + .14) / .3 * .32; // himation line: left shoulder down to the right hip
  const trimBand = (y, y0, w = .018) => tr && Math.abs(y - y0) < w;
  const shade = (col, f) => cmul(col, 1 + f * 4.5);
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
  const torsoFold = g === 'armour' || g === 'plate' ? () => 0 : fold(y => .01 * sst(.7, .5, y) + (drapeC ? .012 : 0), 9, 21, 3);
  const dr = g === 'armour' ? (th, y) => { const fx = Math.sin(th), fz = Math.cos(th); return fz > 0 ? (.012 * Math.exp(-(((y - .665) / .04) ** 2)) * (1 - Math.abs(Math.abs(fx) - .4) * 2.2) + .004 * Math.cos(y * 70) * sst(.6, .5, y)) * fz : 0; }
    : g === 'plate' ? (th, y) => Math.cos(th) > 0 ? .008 * Math.cos(th) ** 6 * sst(.5, .7, y) : 0 : null;
  if (S.lotus) sweep(body, prof.concat([[.42, .14, .095, 2]]), {nu: 52, per: 3, capBot: true, fold: torsoFold, col: colTorso});
  else if (skirt) {
    const rows = prof.concat([[.34, .148 * (S.w || 1), .1, 2], [.22, .162 * (S.w || 1), .112, 2], [.11, .176 * (S.w || 1), .124, 2], [.035, .19 * (S.w || 1), .135, 2], [.0, .188 * (S.w || 1), .133, 2]]);
    const hemC = hx(S.hem) || c2;
    sweep(body, rows, {nu: 76, per: 4, capBot: true, capCol: cmul(c, .5), fold: (th, y) => torsoFold(th, y) + .022 * sst(.5, .05, y) * (.6 * Math.sin(9 * th + fbm(th, y * 3, 1) * 3) + .4 * Math.sin(16 * th + 2)), dr,
      col: (th, y, p, f) => { if (y < .07 && drapeC && (!S.rag)) return shade(hemC, f); if (trimBand(y, .03)) return shade(tr, f); return colTorso(th, y, p, f); },
      keep: S.rag ? (th, y) => y > .02 + .03 * fbm(th * 3, 1, 1) : null});
    if (!S.lotus) for (const sx of [-1, 1]) ellip(body, [sx * .05, .014, .132 * (S.w || 1)], [.03, .016, .045], {col: S.barefoot ? sk : shoe, nu: 10, nv: 6});
  } else {
    sweep(body, prof.concat([[.4, .136 * (S.w || 1), .09, 2], [.37, .12, .08, 2]]), {nu: 76, per: 4, capBot: true, fold: torsoFold, dr, col: colTorso});
    // legs
    for (const sx of [-1, 1]) {
      const hip = [sx * .062, .44, 0], knee = [sx * .066, .245, .012], ank = [sx * .066, .055, 0];
      const breech = g === 'coat';
      tube(body, [hip, knee, ank], v => (breech ? (v < .5 ? .062 - v * .02 : .046 - (v - .5) * .02) : .058 - v * .018), {col: v => breech && v > .52 ? hose : g === 'armour' ? (v > .45 ? hx(S.greave) || c : sk) : g === 'plate' ? c : legs, ns: 10, nu: 12, capA: 1});
      ellip(body, [sx * .068, .028, .03], [.042, .03, .08], {col: g === 'armour' ? cmul(hx('#5a3a20'), 1) : shoe, nu: 12, nv: 8, v1: .62});
      if (g === 'coat') ellip(body, [sx * .068, .052, .095], [.018, .012, .006], {col: hx('#c9a040'), nu: 6, nv: 4});
    }
    // coat skirts / pteruges
    if (g === 'coat' || g === 'frock' || g === 'suit' || g === 'trench') { const sh = new MB(), y1 = g === 'suit' ? .36 : g === 'trench' ? .17 : g === 'coat' ? .25 : .27, fl = g === 'coat' ? .06 : g === 'trench' ? .07 : g === 'suit' ? .01 : .03, op = g === 'coat' ? .55 : g === 'suit' ? .2 : .3;
      sweep(sh, [[.52, .126, .085], [.45, .14, .094], [(.45 + y1) / 2, .148 + fl * .5, .1 + fl * .4], [y1, .15 + fl, .102 + fl * .7]].map(r => [r[0], r[1] * (S.w || 1) + .006, r[2] + .006, 2]),
        {nu: 44, per: 3, thr: (y, v) => [op + v * .25 * (g === 'coat' ? 1 : .4), TAU - op - v * .25 * (g === 'coat' ? 1 : .4)], fold: fold(y => .03 * sst(.5, .25, y), 7, 13, 5), col: (th, y, p, f) => (trimBand(y, y1 + .012, .012) || (tr && Math.abs(Math.cos(th)) > .82 && Math.cos(th) > 0)) ? shade(tr, f) : shade(c, f)});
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
    const rows = [[.79, .062, .062], [.766, .125, .092], [.748, .182, .102], [.72, .19, .11], [.6, .178, .115], [.45, .18, .125], [.3, .198, .143], [.15, .215, .158], [.035, .228, .168]].filter(r => r[0] >= short).map(r => [r[0], r[1] * (S.w || 1), r[2], 2, -.01]);
    sweep(sh, rows, {nu: 56, per: 3, thr: (y, v) => { const a = op * (1 - .5 * sst(.6, .79, y)) + .1 * sst(.6, .2, y); return [a, TAU - a]; },
      fold: fold(y => .028 * sst(.72, .2, y) + .006, 8, 15, 7), col: (th, y, p, f) => { const e = Math.min(Math.abs(th - op), Math.abs(TAU - op - th)); return shade(tr && (y < .05 || (S.ctrim !== false && Math.cos(th) > Math.cos(op + .14))) ? tr : cc, f); }});
    shells.push({mb: sh, back: lc});
    if (S.clasp !== false && g !== 'suit') ellip(body, [0, .748, .088], [.028, .028, .012], {col: glow(tr || hx('#c9a040'), .25), nu: 10, nv: 6}); }
  if (S.hood) { ellip(body, [0, .775, -.07], [.115, .08, .09], {col: hx(S.hood), disp: d => .06 * Math.sin(Math.atan2(d[0], d[2]) * 5) * (1 - Math.abs(d[1]))}); }
  // belt, emblem, lap, lotus
  if (S.belt === 'rope') { torus(body, [0, .515, 0], 1, .012, hx(S.beltc || '#c8b48a'), {rf: a => Math.hypot(Math.sin(a) * .126, Math.cos(a) * .086), nu: 40, nv: 6, ax: [0, 1, 0]});
    tube(body, [[.03, .51, .086], [.045, .4, .1], [.04, .28, .115]], () => .009, {col: hx(S.beltc || '#c8b48a'), capB: 1, ns: 6}); }
  if (S.belt === 'sash') sweep(body, [[.57, .132, .09], [.49, .128, .088]].map(r => [r[0], r[1] + .008, r[2] + .006, 2]), {nu: 44, per: 2, col: () => hx(S.beltc || '#3a2a1a')});
  if (S.emb) { const ec = S.emb === 'sun' ? glow('#e8b040', .7) : S.emb === 'cross' ? hx('#3a7a4a') : glow('#c9a040', .3); ellip(body, [S.emb === 'medal' ? .07 : 0, .66, .096], S.emb === 'cross' ? [.022, .05, .01] : [.035, .035, .012], {col: ec, nu: 12, nv: 6});
    if (S.emb === 'sun') for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; tube(body, [[Math.cos(a) * .035, .66 + Math.sin(a) * .035, .1], [Math.cos(a) * .065, .66 + Math.sin(a) * .065, .098]], v => .006 * (1 - v), {col: glow('#e8b040', .8), ns: 2, nu: 5}); } }
  if (S.lotus) { ellip(body, [0, .455, .03], [.25 * (S.w || 1), .07, .18], {col: (d, p) => shade(Math.abs(p[0]) < .06 && d[2] > .3 ? (drapeC || c) : c, .01 * Math.sin(Math.atan2(d[0], d[2]) * 9)), nu: 32, nv: 14});
    for (const sx of [-1, 1]) ellip(body, [sx * .12, .43, .14], [.08, .045, .06], {col: sk, nu: 10, nv: 6});
    const pc = hx(S.petal || '#e8a0b8'); for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { const a = (i + r * .5) / 12 * TAU, R0 = r ? .16 : .21;
      ellip(body, [Math.sin(a) * R0, .4 + r * .02, Math.cos(a) * R0], [.055, .026, .085], {col: (d) => cmix(pc, glow('#fff0f4', .2), sst(.2, 1, d[2] * .5 + .5) * .5), nu: 10, nv: 6, rot: q => rotAxis(rotAxis(q, [1, 0, 0], -.55), [0, 1, 0], a)}); }
    ellip(body, [0, .38, 0], [.24, .035, .24], {col: hx('#4a6a3a'), nu: 24, nv: 6}); }
  return {body, shells}; }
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
function buildArm(S, side, sk) { // side -1 right, +1 left
  const mb = new MB(), key = side < 0 ? 'R' : 'L', pose = POSE[S[key] || 'rest'] || POSE.rest, mir = p => [p[0] * -side, p[1], p[2]];
  const Sh = [side * SH_X, SH_Y, -.005], E = mir(pose[0]), H = mir(pose[1]);
  const c = hx(S.armc) || (S.drape && side > 0 ? hx(S.drape) : hx(S.c)), sl = S.sl || 'fit', bare = sl === 'bare' || (S.bare === 'R' && side < 0), cuff = S.cuff;
  const wide = sl === 'wide', sc = hx(S.cloak && S.cloakArm ? S.cloak : null) || c;
  const wristIn = vlerp(E, H, .86);
  tube(mb, [vadd(Sh, [-side * .05, .004, 0]), Sh, E, wristIn], v => bare ? .037 - v * .01 : wide ? .042 + .03 * sst(.45, 1, v) : sl === 'short' ? (v < .25 ? .046 : .035 - v * .007) : .04 - v * .009,
    {col: v => bare || (sl === 'short' && v > .28) ? sk : shade0(sc, 0), ns: 14, nu: 12, capA: 1, capB: wide ? 'flat' : 1, capCol: wide ? cmul(sc, .3) : null});
  if (cuff) { const d = vnorm(vsub(H, E)), cc = cuff === 'lace' ? [.93, .91, .86] : hx(cuff); torus(mb, vadd(wristIn, vmul(d, .012)), .04, .014, cc, {ax: d, nu: 20, nv: 6, tf: a => cuff === 'lace' ? 1 + .35 * Math.sin(a * 9) : 1}); }
  // hand
  const d = vnorm(vsub(H, E)); const hs = S['h' + key] || handFor(S[key]);
  const hp = vadd(H, vmul(d, .015)), hr = hs === 'open' ? [.029, .011, .032] : hs === 'fist' ? [.026, .026, .028] : [.024, .021, .031];
  ellip(mb, hp, hr, {col: sk, nu: 12, nv: 8, rot: q => alignTo(q, d, hs === 'open' ? [0, 1, 0] : null)});
  if (hs === 'point') tube(mb, [vadd(hp, vmul(d, .02)), vadd(hp, vmul(d, .07))], v => .009 * (1 - v * .3), {col: sk, capB: 1, nu: 6});
  else if (!['chin', 'temple', 'pipe'].includes(S[key])) tube(mb, [vadd(hp, vadd(vmul(d, -.005), [side * -.018, .01, .01])), vadd(hp, vadd(vmul(d, .025), [side * -.025, .02, .015]))], () => .009, {col: sk, capB: 1, nu: 6});
  const pr = S['p' + key]; if (pr) prop(mb, pr, H, d, side, S);
  return {mb, pivot: Sh}; }
const shade0 = (c) => c;
function handFor(pose) { return ({gesture: 'open', orb: 'open', mudra: 'open', raise: 'point', point: 'point', fist: 'fist', lantern: 'fist', staff: 'fist', sword: 'fist'})[pose] || 'hold'; }
function alignTo(q, d, up) { // rotate local q (z = along d) into world
  const z = d, u = up || (Math.abs(z[1]) < .9 ? [0, 1, 0] : [1, 0, 0]), x = vnorm(vcross(u, z)), y = vcross(z, x); return vadd(vadd(vmul(x, q[0]), vmul(y, q[1])), vmul(z, q[2])); }
function prop(mb, t, H, d, side, S) {
  const gold = hx('#c9a040'), at = vadd(H, vmul(d, .03)), up = [0, 1, 0];
  const pc = hx(S.propc);
  if (t === 'book') { const cc = pc || hx('#6a2418'); const ax = vnorm([-side * .5, .2, 1]), ay = vnorm(vcross(ax, [side, 0, 0])), az = vcross(ax, ay);
    box(mb, vadd(at, [side * -.03, -.01, .02]), [.03, .11, .085], [ax, vnorm(vcross(az, ax)), az], fi => fi < 2 || fi === 4 ? cc : [.9, .86, .74]); }
  if (t === 'scroll') { tube(mb, [vadd(at, [-.075, -.01, 0]), vadd(at, [.075, .01, 0])], () => .02, {col: [.9, .85, .72], capA: 'flat', capB: 'flat', nu: 12});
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
    else if (t === 'firepage') { box(mb, vadd(at, [0, .02, .01]), [.07, .09, .004], [[1, 0, 0], vnorm([0, 1, -.3]), vnorm([0, .3, 1])], [.92, .88, .76]); ellip(mb, vadd(at, [0, .09, .01]), [.03, .05, .03], {col, nu: 10, nv: 8}); }
    else ellip(mb, c0, [r, r, r], {col, nu: 14, nv: 10, disp: t === 'flame' ? dd => .3 * Math.max(0, dd[1]) : t === 'globe' ? dd => .05 * Math.sin(dd[0] * 9) * Math.sin(dd[1] * 9) : null}); }
  if (t === 'cube') box(mb, vadd(at, [0, .05, .01]), [.05, .05, .05], [vnorm([1, 1, 0]), vnorm([-1, 1, 0]), [0, 0, 1]], glow('#a0e0ff', .7));
  if (t === 'quill') tube(mb, [vsub(at, vmul(d, .02)), vadd(at, [0, .09, .02]), vadd(at, [side * -.02, .17, .02])], v => .004 + .016 * Math.sin(Math.PI * Math.min(1, v * 1.2)), {col: [.95, .94, .9], ns: 8, nu: 6});
  if (t === 'cup') { tube(mb, [vadd(at, [0, -.01, 0]), vadd(at, [0, .02, 0]), vadd(at, [0, .055, 0])], v => .008 + .04 * v * v, {col: gold, ns: 6, nu: 14, capA: 1}); }
  if (t === 'chains') for (let i = 0; i < 4; i++) torus(mb, vadd(H, [side * .01 * i, -.05 - i * .035, .0]), .018, .006, glow('#e8b040', .5), {ax: i % 2 ? [1, 0, 0] : [0, 0, 1], nu: 12, nv: 5});
  if (t === 'shield') { ellip(mb, vadd(H, [side * .02, -.01, .05]), [.13, .16, .025], {col: (dd) => Math.hypot(dd[0], dd[1]) > .93 ? gold : hx(S.shieldc || '#2a4a9a'), nu: 24, nv: 10});
    ellip(mb, vadd(H, [side * .02, 0, .075]), [.035, .045, .01], {col: gold, nu: 10, nv: 6}); }
  if (t === 'paper') box(mb, vadd(at, [0, .03, .01]), [.075, .1, .004], [[1, 0, 0], vnorm([0, 1, -.4]), vnorm([0, .4, 1])], [.92, .88, .76]);
  if (t === 'blade') box(mb, vadd(at, [0, .06, .01]), [.012, .12, .03], [[1, 0, 0], vnorm([0, 1, .3]), vnorm([0, -.3, 1])], glow('#ffe8a0', .9));
  if (t === 'sword') { box(mb, vadd(H, [0, .2, .015]), [.02, .34, .006], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], hx('#c8ccd8')); box(mb, vadd(H, [0, .03, .015]), [.09, .016, .02], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], gold); }
  if (t === 'pipe' || t === 'cigar' || t === 'cig') { const a = vadd(at, [side * -.01, .02, .03]), b = vadd(a, [side * -.06, .015, .04]); tube(mb, [a, b], () => t === 'cig' ? .005 : .009, {col: t === 'pipe' ? hx('#4a2a18') : t === 'cig' ? [.95, .94, .9] : hx('#6a4024'), capA: 1, capB: 1, nu: 6});
    if (t === 'pipe') tube(mb, [b, vadd(b, [0, .035, 0])], () => .016, {col: hx('#4a2a18'), capA: 1, nu: 8}); ellip(mb, t === 'pipe' ? vadd(b, [0, .036, 0]) : b, [.008, .008, .008], {col: glow('#ff6020', .9), nu: 6, nv: 4}); }
  if (t === 'flask') { ellip(mb, vadd(at, [0, .04, .01]), [.04, .04, .04], {col: glow('#40ffb0', .8), nu: 12, nv: 8}); tube(mb, [vadd(at, [0, .075, .01]), vadd(at, [0, .11, .01])], () => .012, {col: hx('#a0c8c0'), capB: 1, nu: 6}); }
}

// ---------------------------------------------------------------- assembly
function figBuild(id, px) {
  const S = FIGSPEC[id], hd = headData(id); if (!S || !hd) return null;
  const sk = hx(S.skin) || skinTone(hd.skin);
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
  for (const a of arms) { a.mb.map(p => [p[0] * SLIM, p[1], p[2]]); a.pivot = [a.pivot[0] * SLIM, a.pivot[1], a.pivot[2]]; }
  for (const m of [body, head, arms[0].mb, arms[1].mb, ...shells.map(s => s.mb)]) if (!m.n) m.normals();
  const R = hd.H.R, ez = [R[2], R[5], R[8]];
  const hyaw = clamp(Math.atan2(ez[0], ez[2]), -.7, .7) * .6 + (S.hyaw || 0), hpitch = -clamp(Math.asin(clamp(ez[1], -1, 1)), -.5, .5) * .3;
  return {body, head, arms, shells, neck: [0, .8, 0], base, scale, top: S.lotus ? top - .36 : top, hat: S.hat, hyaw, hpitch}; }
