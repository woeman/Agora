'use strict';
// =====================================================================
// FX — particles, scripted effects, screen effects, weather, numbers
// Everything lives in world space and is projected each frame.
// =====================================================================
const PT = [], FX = [], NUMS = [], WX = [];
const SPR = new Map();
function glowSpr(col) { let s = SPR.get('g' + col); if (s) return s; const [c, g] = mkc(64, 64); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, rgba(lighten(col, .5), .9)); gr.addColorStop(.45, rgba(col, .35)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); SPR.set('g' + col, c); return c; }
function softSpr(col) { let s = SPR.get('s' + col); if (s) return s; const [c, g] = mkc(64, 64); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, rgba(col, .55)); gr.addColorStop(.6, rgba(col, .2)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); SPR.set('s' + col, c); return c; }
function smokeSpr() { let s = SPR.get('smoke'); if (s) return s; const [c, g] = mkc(96, 96); for (let i = 0; i < 7; i++) { const x = 48 + rr(-16, 16), y = 48 + rr(-16, 16), r = rr(18, 34); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 96, 96); } SPR.set('smoke', c); return c; }
function flareSpr(col) { let s = SPR.get('f' + col); if (s) return s; const [c, g] = mkc(128, 128); g.translate(64, 64); g.globalCompositeOperation = 'lighter'; for (const [w, h] of [[64, 3], [3, 64], [40, 2], [2, 40]]) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h)); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.3, rgba(col, .5)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.save(); if (w === 40 || h === 40) g.rotate(Math.PI / 4); g.fillRect(-w, -h, w * 2, h * 2); g.restore(); } g.drawImage(glowSpr(col), -24, -24, 48, 48); SPR.set('f' + col, c); return c; }

// ---------------------------------------------------------------- particles
function part(o) { const cap = typeof Q === 'function' ? Q().particles : 1500; if (PT.length > cap) PT.splice(0, PT.length - cap); const p = Object.assign({x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: .6, t: 0, s: .08, s1: null, col: '#ffffff', a: 1, k: 'glow', add: true, rot: 0, vr: 0}, o); PT.push(p); return p; }
function burst(x, y, z, col, n = 12, sp = 2.2, o = {}) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, e = rr(-.2, 1), v = sp * rr(.35, 1); part(Object.assign({x, y, z, vx: Math.cos(a) * v, vy: e * v * .8 + .6, vz: Math.sin(a) * v, g: -5, drag: 2.2, life: rr(.35, .8), col, k: rnd() < .55 ? 'spark' : 'glow', s: rr(.03, .07)}, o)); } }
function sparks(x, y, z, col, n = 10, sp = 4, o = {}) { for (let i = 0; i < n; i++) { const a = rnd() * TAU; part(Object.assign({x, y, z, vx: Math.cos(a) * sp * rr(.4, 1), vy: rr(.5, 2.5), vz: Math.sin(a) * sp * rr(.4, 1), g: -9, drag: 1.5, life: rr(.25, .55), col, k: 'spark', s: rr(.02, .04)}, o)); } }
function dirSparks(x, y, z, dx, dz, col, n = 10, sp = 5) { for (let i = 0; i < n; i++) { const a = Math.atan2(dz, dx) + rr(-.7, .7), v = sp * rr(.4, 1); part({x, y, z, vx: Math.cos(a) * v, vy: rr(.3, 2.2), vz: Math.sin(a) * v, g: -9, drag: 1.4, life: rr(.2, .45), col, k: 'spark', s: rr(.02, .04)}); } }
function smoke(x, y, z, col = '#2a2430', n = 5, o = {}) { for (let i = 0; i < n; i++) part(Object.assign({x: x + rr(-.2, .2), y: y + rr(0, .2), z: z + rr(-.2, .2), vx: rr(-.4, .4), vy: rr(.3, .9), vz: rr(-.4, .4), drag: 1.2, life: rr(.8, 1.4), col, k: 'smoke', add: false, s: rr(.25, .45), s1: rr(.7, 1.1), a: .7, rot: rnd() * TAU, vr: rr(-1, 1)}, o)); }
function glyphs(x, y, z, chars, col, n = 6, o = {}) { for (let i = 0; i < n; i++) { const a = rnd() * TAU; part(Object.assign({x, y, z, vx: Math.cos(a) * rr(.6, 1.6), vy: rr(.8, 2), vz: Math.sin(a) * rr(.6, 1.6), drag: 1.6, g: -1, life: rr(.7, 1.2), col, k: 'glyph', txt: chars[Math.floor(rnd() * chars.length)], s: rr(.18, .3), rot: rr(-.4, .4), vr: rr(-1.5, 1.5)}, o)); } }
function stepParts(dt) {
  for (let i = PT.length - 1; i >= 0; i--) { const p = PT[i]; p.t += dt; if (p.t >= p.life) { PT.splice(i, 1); continue; }
    p.vy += p.g * dt; if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
    if (p.k === 'butterfly') { p.vx += Math.sin(R.t * 3 + p.ph) * dt * 2; p.vy += Math.cos(R.t * 4 + p.ph) * dt * 1.5; }
    if (p.k === 'petal' || p.k === 'feather' || p.k === 'paper') { p.vx += Math.sin(R.t * 2 + p.ph) * dt * 1.2; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt;
    if (p.floor != null && p.y < p.floor) { p.y = p.floor; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } }
}
function drawParts(g) {
  for (const p of PT) {
    const [sx, sy, k] = proj(p.x, p.y, p.z); const f = p.t / p.life; let a = p.a * (f < .1 ? f / .1 : 1 - Math.max(0, (f - .4) / .6));
    if (p.k === 'ember') a *= .6 + .4 * Math.sin(R.t * 20 + p.ph);
    const sz = (p.s1 == null ? p.s : lerp(p.s, p.s1, f)) * k; if (sz < .3 || a <= 0) continue;
    g.globalAlpha = clamp(a, 0, 1); g.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
    switch (p.k) {
      case 'glow': case 'ember': { const s = glowSpr(p.col); g.drawImage(s, sx - sz, sy - sz, sz * 2, sz * 2); break; }
      case 'flare': { const s = flareSpr(p.col); g.drawImage(s, sx - sz, sy - sz, sz * 2, sz * 2); break; }
      case 'spark': { const [ex, ey] = proj(p.x - p.vx * .05, p.y - p.vy * .05, p.z - p.vz * .05); g.strokeStyle = p.col; g.lineWidth = Math.max(1, sz * .6); g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(.6, sz * .25); g.stroke(); break; }
      case 'smoke': { g.save(); g.translate(sx, sy); g.rotate(p.rot); g.globalAlpha = clamp(a, 0, 1) * .8; const s = smokeSpr(); g.drawImage(silOf(s, p.col), -sz, -sz, sz * 2, sz * 2); g.restore(); break; }
      case 'glyph': { g.save(); g.translate(sx, sy); g.rotate(p.rot); g.font = `${p.bold ? 700 : 600} ${Math.round(sz)}px ${p.font || 'Cinzel, serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = p.col; g.shadowBlur = sz * .6; g.fillStyle = p.col; g.fillText(p.txt, 0, 0); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(p.txt, 0, 0); g.restore(); break; }
      case 'petal': { g.save(); g.translate(sx, sy); g.rotate(p.rot); g.scale(1, .55 + .45 * Math.sin(R.t * 6 + p.ph)); g.fillStyle = p.col; g.beginPath(); g.ellipse(0, 0, sz, sz * .55, 0, 0, TAU); g.fill(); g.restore(); break; }
      case 'coin': { g.save(); g.translate(sx, sy); const w = Math.abs(Math.cos(R.t * 9 + p.ph)); g.scale(Math.max(.15, w), 1); g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(0, 0, sz, 0, TAU); g.fill(); g.strokeStyle = '#8a5a14'; g.lineWidth = Math.max(1, sz * .18); g.stroke(); g.fillStyle = '#fff2b0'; g.beginPath(); g.arc(-sz * .3, -sz * .3, sz * .3, 0, TAU); g.fill(); g.restore(); break; }
      case 'butterfly': { g.save(); g.translate(sx, sy); const fl = Math.abs(Math.sin(R.t * 14 + p.ph)); g.fillStyle = p.col; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * sz * .5 * (.3 + fl), -sz * .2, sz * .55 * (.3 + fl), sz * .7, sd * .4, 0, TAU); g.fill(); } g.fillStyle = '#2a2030'; g.fillRect(-sz * .06, -sz * .6, sz * .12, sz * 1.0); g.restore(); break; }
      case 'feather': { g.save(); g.translate(sx, sy); g.rotate(p.rot); g.fillStyle = p.col; g.beginPath(); g.ellipse(0, 0, sz * .25, sz, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -sz); g.lineTo(0, sz); g.stroke(); g.restore(); break; }
      case 'paper': { g.save(); g.translate(sx, sy); g.rotate(p.rot); g.fillStyle = p.col; g.fillRect(-sz * .5, -sz * .35, sz, sz * .7); g.fillStyle = 'rgba(40,30,20,.5)'; for (let i = 0; i < 3; i++) g.fillRect(-sz * .38, -sz * .2 + i * sz * .16, sz * .76, Math.max(1, sz * .05)); g.restore(); break; }
      case 'shard': drawShard(g, p, sx, sy, k, a); break;
      case 'drop': { g.fillStyle = p.col; g.beginPath(); g.arc(sx, sy, sz * .5, 0, TAU); g.fill(); break; }
      case 'leaf': { g.save(); g.translate(sx, sy); g.rotate(p.rot); g.fillStyle = p.col; g.beginPath(); g.moveTo(0, -sz); g.quadraticCurveTo(sz * .7, 0, 0, sz); g.quadraticCurveTo(-sz * .7, 0, 0, -sz); g.fill(); g.restore(); break; }
      case 'ring': { g.strokeStyle = p.col; g.lineWidth = Math.max(1, sz * .15); g.beginPath(); g.arc(sx, sy, sz, 0, TAU); g.stroke(); break; }
    }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
// ---------------------------------------------------------------- shatter (a persuaded champion breaks apart)
const SHARDS = (() => { const r = srng(99), out = [], cx = .5, cy = .45, N = 9; const angs = []; for (let i = 0; i < N; i++) angs.push((i + .2 + r() * .6) / N * TAU);
  const edge = a => { const dx = Math.cos(a), dy = Math.sin(a); let t = 1e9; if (dx > 1e-6) t = Math.min(t, (1 - cx) / dx); if (dx < -1e-6) t = Math.min(t, -cx / dx); if (dy > 1e-6) t = Math.min(t, (1 - cy) / dy); if (dy < -1e-6) t = Math.min(t, -cy / dy); return [cx + dx * t, cy + dy * t]; };
  const corners = [[1, 1], [0, 1], [0, 0], [1, 0]].map(p => ({p, a: (Math.atan2(p[1] - cy, p[0] - cx) + TAU) % TAU}));
  const ring = angs.map(a => [cx + Math.cos(a) * (.16 + r() * .1), cy + Math.sin(a) * (.14 + r() * .1)]);
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, a0 = angs[i], a1 = j ? angs[j] : angs[0] + TAU; out.push([[cx, cy], ring[i], ring[j]]);
    const poly = [ring[i], edge(a0)]; for (const c of corners) { for (const ca of [c.a, c.a + TAU]) if (ca > a0 && ca < a1) poly.push(c.p); } poly.push(edge(a1)); poly.push(ring[j]); out.push(poly); }
  return out; })();
function shatter(u) {
  const tok = token(u.id, u.star, u.team); const [x, y, z] = [u.x, u.fy || 0, u.z];
  for (const poly of SHARDS) { let mx = 0, my = 0; for (const p of poly) { mx += p[0]; my += p[1]; } mx /= poly.length; my /= poly.length;
    const dx = mx - .5, dy = my - .45; part({k: 'shard', add: false, tok, poly, mx, my, x: x + dx * TOK_WU * .9, y: y + (1 - my) * TOK_WU * 1.3, z: z + .02, vx: dx * rr(2, 4.5), vy: rr(1.5, 4) - dy * 2, vz: rr(-.5, 1.5), g: -11, drag: .6, life: rr(.9, 1.4), rot: 0, vr: rr(-6, 6), s: 1, floor: y + .02}); }
  const col = FACTIONS[u.d.f].col; burst(x, y + .6, z, col, 26, 3.2); sparks(x, y + .6, z, '#ffffff', 10, 5);
  for (let i = 0; i < 8; i++) part({x: x + rr(-.2, .2), y: y + .6 + rr(0, .4), z, vy: rr(.8, 1.6), vx: rr(-.2, .2), life: rr(1.2, 2), col, k: 'glow', s: rr(.08, .16), drag: .5});
  fxAdd({k: 'ring', x, z, h: y, r0: .2, r1: 1.4, col, life: .6, w: .08});
}
function drawShard(g, p, sx, sy, k, a) {
  const w = TOK_WU * k, h = w * TOKH / TOKW; g.save(); g.globalAlpha = clamp(a * 1.2, 0, 1); g.translate(sx, sy); g.rotate(p.rot);
  g.beginPath(); p.poly.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] - p.mx) * w, (q[1] - p.my) * h)); g.closePath(); g.save(); g.clip();
  g.drawImage(p.tok, -p.mx * w, -p.my * h, w, h); g.restore(); g.restore();
}

// ---------------------------------------------------------------- scripted effects
function fxAdd(o) { const f = Object.assign({t: 0, life: 1, layer: 'top'}, o);
  if (typeof G !== 'undefined' && G.ok) { if (f.k === 'pillar') { light(f.x, 1.6, f.z + .2, f.col, 1.8, 3.4, f.life * .8); gfx({k: 'column', x: f.x, z: f.z, col: f.col, w: (f.w || .55) * .62, life: f.life, h: 7}); gfx({k: 'column', x: f.x, z: f.z, col: '#ffffff', w: (f.w || .55) * .22, life: f.life * .8, h: 7, a: .7}); gfx({k: 'wave', x: f.x, z: f.z, col: f.col, r: 1.1, life: .6}); } else if (f.k === 'sun') light(f.x, 3.5, f.z + 1, '#fff2c0', 3, 7, f.life); else if (f.k === 'bolt') { light(f.b[0], f.b[1] + .3, f.b[2] + .3, f.col, 2.6, 3.6, f.life, {flicker: true}); gfx({k: 'shell', x: f.b[0], y: f.b[1], z: f.b[2], col: f.col, r: .45, life: .3}); } else if (f.k === 'beam') light((f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2, (f.a[2] + f.b[2]) / 2 + .3, f.col, 1.3, 2.6, f.life); else if (f.k === 'lotus') light(f.x, .6, f.z, '#ffd890', 2.2, 4, f.life * .7); else if (f.k === 'clearing') light(f.x, 1.2, f.z, '#f4f0dc', 1.6, 3, f.life); else if (f.k === 'hand') light(f.x, 2, f.z + .5, '#ffd070', 2, 4, f.life); else if (f.k === 'wave') light(0, 1.2, (f.z0 + f.z1) / 2, f.col2, 1.6, 6, f.life); else if (f.k === 'room') light(cellX((f.box[0] + f.box[2]) / 2), 1, cellZ((f.box[1] + f.box[3]) / 2), '#ff4a3a', 1.6, 2.8, f.life, {flicker: true}); } if (['ring', 'circle', 'disc', 'tiles', 'axes', 'scorch', 'clearing', 'lotus', 'grid', 'crack'].includes(f.k) && !o.layer) f.layer = 'ground';
  if (f.k === 'crack' && !f.br) { f.br = []; const n = f.n || 7; for (let i = 0; i < n; i++) { let a = i / n * TAU + rr(-.3, .3), x = f.x, z = f.z; const pts = [[x, z]]; const len = (f.r || 1.2) * rr(.6, 1.1); for (let k = 0; k < 6; k++) { a += rr(-.5, .5); x += Math.cos(a) * len / 6; z += Math.sin(a) * len / 6 * .85; pts.push([x, z]); } f.br.push(pts); } } FX.push(f); return f; }
function stepFx(dt) { for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t += dt; if (f.tick) f.tick(f, dt); if (f.t >= f.life) FX.splice(i, 1); } }
function ellipseAt(g, x, h, z, r) { const c = proj(x, h, z), a = proj(x + r, h, z), b = proj(x, h, z + r), b2 = proj(x, h, z - r); g.ellipse(c[0], c[1], Math.abs(a[0] - c[0]), Math.abs(b[1] - b2[1]) / 2, 0, 0, TAU); return c; }
function groundCircle(g, x, h, z, r, n = 40) { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU; const p = proj(x + Math.cos(a) * r, h, z + Math.sin(a) * r); g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); } }
function drawFx(g, layer) {
  for (const f of FX) { if (f.layer !== layer || f.t < 0) continue; const k = clamp(f.t / f.life, 0, 1), fade = k < .12 ? k / .12 : 1 - Math.max(0, (k - .6) / .4);
    g.globalAlpha = 1; g.globalCompositeOperation = 'lighter';
    switch (f.k) {
      case 'ring': { const r = lerp(f.r0, f.r1, easeOut(k)); g.strokeStyle = rgba(f.col, (1 - k) * .9); g.lineWidth = Math.max(1, (f.w || .06) * proj(f.x, f.h || 0, f.z)[2] * (1 - k * .6)); groundCircle(g, f.x, f.h || 0, f.z, r); g.stroke(); break; }
      case 'disc': { const c = proj(f.x, f.h || 0, f.z); const rx = f.r * c[2]; g.save(); g.translate(c[0], c[1]); g.scale(1, .58); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, rgba(f.col, .55 * fade)); gr.addColorStop(1, rgba(f.col, 0)); g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); break; }
      case 'circle': { // rotating magic circle with glyph ring
        const r = f.r * (k < .15 ? easeOut(k / .15) : 1), rot = R.t * (f.spin || .8); g.strokeStyle = rgba(f.col, .85 * fade); g.lineWidth = 1.6;
        groundCircle(g, f.x, f.h || 0, f.z, r); g.stroke(); groundCircle(g, f.x, f.h || 0, f.z, r * .78); g.stroke();
        g.lineWidth = 1; const n = f.n || 6; g.beginPath(); for (let i = 0; i <= n; i++) { const a = rot + i * TAU / n * (f.step || 2); const p = proj(f.x + Math.cos(a) * r * .78, f.h || 0, f.z + Math.sin(a) * r * .78); g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); } g.stroke();
        if (f.chars) { g.fillStyle = rgba(f.col, fade); for (let i = 0; i < 12; i++) { const a = -rot * .6 + i * TAU / 12; const p = proj(f.x + Math.cos(a) * r * .89, f.h || 0, f.z + Math.sin(a) * r * .89); g.font = `700 ${Math.max(8, p[2] * .14)}px ${f.font || 'Cinzel, serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.chars[i % f.chars.length], p[0], p[1]); } }
        const c = proj(f.x, f.h || 0, f.z); g.save(); g.translate(c[0], c[1]); g.scale(1, .55); const gr = g.createRadialGradient(0, 0, 0, 0, 0, r * c[2]); gr.addColorStop(0, rgba(f.col, .3 * fade)); gr.addColorStop(1, rgba(f.col, 0)); g.fillStyle = gr; g.fillRect(-r * c[2], -r * c[2], r * c[2] * 2, r * c[2] * 2); g.restore(); break; }
      case 'tiles': { g.fillStyle = rgba(f.col, .32 * fade); g.strokeStyle = rgba(f.col, .9 * fade); g.lineWidth = 1.5; for (const [c, r] of f.cells) { const t = R.arena.tiles[r * COLS + c]; if (!t) continue; g.beginPath(); t.q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fill(); g.stroke(); } break; }
      case 'axes': { const ex = lerp(0, 1, easeOut(Math.min(1, k * 3))); g.lineCap = 'round';
        for (const [a, b] of [[[f.x - 3.6 * ex, .05, f.z], [f.x + 3.6 * ex, .05, f.z]], [[f.x, .05, f.z - HALF * ex], [f.x, .05, f.z + HALF * ex]]]) { const p = proj(...a), q = proj(...b); for (const [w, al] of [[10, .2], [4, .5], [1.5, 1]]) { g.strokeStyle = rgba(w > 2 ? f.col : '#ffffff', al * fade); g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } }
        g.fillStyle = rgba('#ffffff', fade); g.font = '600 14px Cinzel, serif'; const px = proj(f.x + 3.4 * ex, .1, f.z), pz = proj(f.x, .1, f.z - (HALF - .2) * ex); g.fillText('x', px[0] + 6, px[1] - 4); g.fillText('y', pz[0] + 6, pz[1]); break; }
      case 'scorch': { g.globalCompositeOperation = 'source-over'; const c = proj(f.x, .01, f.z); const rx = f.r * c[2]; g.save(); g.translate(c[0], c[1]); g.scale(1, .55); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, `rgba(10,6,4,${.6 * fade})`); gr.addColorStop(1, 'rgba(10,6,4,0)'); g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); break; }
      case 'clearing': { g.globalCompositeOperation = 'source-over'; const c = proj(f.x, 0, f.z); const rx = 2.2 * c[2]; g.save(); g.translate(c[0], c[1]); g.scale(1, .56); const gr = g.createRadialGradient(0, 0, rx * .28, 0, 0, rx); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, `rgba(4,6,8,${.55 * fade})`); gr.addColorStop(1, 'rgba(4,6,8,0)'); g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
        g.globalCompositeOperation = 'lighter'; g.save(); g.translate(c[0], c[1]); g.scale(1, .56); const g2 = g.createRadialGradient(0, 0, 0, 0, 0, rx * .45); g2.addColorStop(0, rgba('#f4f0dc', .5 * fade)); g2.addColorStop(1, rgba('#f4f0dc', 0)); g.fillStyle = g2; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); break; }
      case 'lotus': { const c = proj(f.x, .02, f.z), s = c[2] * 1.9 * easeBack(Math.min(1, k * 2.2)); g.save(); g.translate(c[0], c[1]); g.scale(1, .5);
        for (let ring = 0; ring < 3; ring++) { const n = 8 + ring * 2, rad = s * (1 - ring * .26); for (let i = 0; i < n; i++) { const a = i / n * TAU + ring * .3 + R.t * .1; g.save(); g.rotate(a); const gr = g.createLinearGradient(0, 0, rad, 0); gr.addColorStop(0, rgba('#ffe7a0', .7 * fade)); gr.addColorStop(1, rgba(ring ? '#ffb8d0' : '#ff9fc4', .15 * fade)); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(rad * .5, rad * .24, rad, 0); g.quadraticCurveTo(rad * .5, -rad * .24, 0, 0); g.fill(); g.restore(); } } g.restore(); break; }
      case 'beam': { const p = proj(...f.a), q = proj(...f.b); const w = (f.w || .25) * (p[2] + q[2]) / 2 * (1 - k * .5); g.lineCap = 'round';
        for (const [m, al, col] of [[2.6, .18, f.col], [1.3, .45, f.col], [.45, 1, '#ffffff']]) { g.strokeStyle = rgba(col, al * fade); g.lineWidth = Math.max(1, w * m); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } break; }
      case 'bolt': { if (!f.pts || f.t - (f.rt || 0) > .05) { f.rt = f.t; f.pts = jag(f.a, f.b, f.n || 8, f.amp || .35); } const P = f.pts.map(p => proj(...p)); g.lineCap = 'round'; g.lineJoin = 'round';
        for (const [w, al, col] of [[9, .18, f.col], [4, .5, f.col], [1.5, 1, '#ffffff']]) { g.strokeStyle = rgba(col, al * fade); g.lineWidth = w; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); } break; }
      case 'pillar': { const b = proj(f.x, 0, f.z), t = proj(f.x, 9, f.z); const w = (f.w || .55) * b[2] * (k < .2 ? easeOut(k / .2) : 1 - (k - .2) * .5);
        const gr = g.createLinearGradient(b[0] - w, 0, b[0] + w, 0); gr.addColorStop(0, rgba(f.col, 0)); gr.addColorStop(.5, rgba(f.col, .75 * fade)); gr.addColorStop(1, rgba(f.col, 0)); g.fillStyle = gr;
        g.beginPath(); g.moveTo(b[0] - w, b[1]); g.lineTo(t[0] - w * .4, t[1]); g.lineTo(t[0] + w * .4, t[1]); g.lineTo(b[0] + w, b[1]); g.closePath(); g.fill();
        const g2 = g.createLinearGradient(b[0] - w * .25, 0, b[0] + w * .25, 0); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(.5, `rgba(255,255,255,${.55 * fade})`); g2.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = g2; g.fillRect(b[0] - w * .25, t[1], w * .5, b[1] - t[1]); break; }
      case 'slash': { // crescent swipe: a tapering blade of light with a white core and trailing speed lines
        const c = proj(...f.p), r = c[2] * (f.r || .55), a0 = f.a0 ?? -2.4, head = a0 + 2.5 * easeOut(Math.min(1, k * 3.2)), tail = a0 + 2.5 * sst(.15, 1, k), rot = f.rot || 0, cr = Math.cos(rot), sr = Math.sin(rot);
        const P = (ang, rad) => { const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad * .6; return [c[0] + x * cr - y * sr, c[1] + x * sr + y * cr]; };
        const blade = (wmul, col, al) => { const N = 18, out = [], inn = []; for (let i = 0; i <= N; i++) { const t = i / N, ang = tail + (head - tail) * t, w = r * .22 * wmul * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), .6) * (1 - k * .4); out.push(P(ang, r + w * .5)); inn.push(P(ang, r - w * .5)); }
          g.fillStyle = rgba(col, al * (1 - k * .8)); g.beginPath(); out.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); for (let i = inn.length - 1; i >= 0; i--) g.lineTo(inn[i][0], inn[i][1]); g.closePath(); g.fill(); };
        if (head > tail + .02) { blade(2.2, f.col, .3); blade(1.1, f.col, .75); blade(.38, '#ffffff', 1);
          g.lineCap = 'round'; g.strokeStyle = rgba(f.col, .5 * (1 - k)); g.lineWidth = Math.max(1, r * .03); for (const m of [1.25, .78]) { g.beginPath(); for (let i = 0; i <= 10; i++) { const p = P(tail + (head - tail) * (.2 + .7 * i / 10), r * m); g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); } g.stroke(); }
          const hp = P(head, r); g.drawImage(flareSpr(f.col), hp[0] - r * .5, hp[1] - r * .5, r, r); } break; }
      case 'crack': { g.globalCompositeOperation = 'source-over'; g.lineCap = 'round'; g.lineJoin = 'round'; const grow = easeOut(Math.min(1, k * 8));
        for (const br of f.br) { const m = Math.max(2, Math.round(br.length * grow)); const P = br.slice(0, m).map(([x, z]) => proj(x, .012, z)); g.strokeStyle = `rgba(8,6,6,${.75 * fade})`; g.lineWidth = Math.max(1, P[0][2] * .035); g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke();
          if (k < .35) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(f.col || '#ffb060', (1 - k / .35) * .8); g.lineWidth = Math.max(1, P[0][2] * .018); g.stroke(); g.globalCompositeOperation = 'source-over'; } } break; }
      case 'text': { const c = proj(f.x, f.y + k * .5, f.z); g.globalCompositeOperation = 'source-over'; g.globalAlpha = fade; g.font = `700 ${Math.round(f.small ? clamp(c[2] * .12, 10, 15) : clamp(c[2] * .16, 11, 19))}px Cinzel, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(8,6,10,.85)'; g.strokeText(f.txt, c[0], c[1]); g.fillStyle = f.col; g.fillText(f.txt, c[0], c[1]); g.globalAlpha = 1; break; }
      default: if (FXDRAW[f.k]) FXDRAW[f.k](g, f, k, fade);
    }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
function jag(a, b, n, amp) { const pts = [a]; for (let i = 1; i < n; i++) { const t = i / n; pts.push([lerp(a[0], b[0], t) + rr(-amp, amp), lerp(a[1], b[1], t) + rr(-amp, amp) * .7, lerp(a[2], b[2], t) + rr(-amp, amp)]); } pts.push(b); return pts; }

// bespoke big effects
const FXDRAW = {
  cave(g, f, k, fade) { // Plato: darkness dome over targets, then the sun
    for (const u of f.us) { const c = proj(u.x, .6, u.z); const fig3 = typeof figReady === 'function' && figReady(u.id), r = c[2] * (fig3 ? .62 : .95); g.globalCompositeOperation = 'source-over'; const dark = k < .7 ? Math.min(1, k * 4) : 1 - (k - .7) / .3;
      const gr = g.createRadialGradient(c[0], c[1], r * .1, c[0], c[1], r); gr.addColorStop(0, `rgba(6,4,10,${(fig3 ? .7 : .92) * dark})`); gr.addColorStop(.8, `rgba(6,4,10,${(fig3 ? .5 : .75) * dark})`); gr.addColorStop(1, 'rgba(6,4,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(c[0], c[1], r, 0, TAU); g.fill();
      if (!fig3 && k > .25 && k < .7) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5; const sh = token(u.id, u.star, u.team); const w = TOK_WU * c[2] * 1.15; g.drawImage(silOf(sh, '#5a4a7a'), c[0] - w / 2 + Math.sin(R.t * 3) * 4, c[1] - w * 1.25, w, w * TOKH / TOKW); g.globalAlpha = 1; } } },
  sun(g, f, k, fade) { const c = proj(f.x, 6.5, f.z); const r = c[2] * (1.2 + k * 1.5); g.drawImage(glowSpr(f.col), c[0] - r, c[1] - r, r * 2, r * 2); g.drawImage(flareSpr('#ffffff'), c[0] - r * .7, c[1] - r * .7, r * 1.4, r * 1.4); },
  wave(g, f, k, fade) { // Hobbes' Leviathan / Laozi's water: a crest rolling across the floor
    const z = lerp(f.z0, f.z1, easeOut(k)); const rise = Math.sin(Math.PI * Math.min(1, k * 1.15)); const hgt = f.hgt * rise; const N = 28;
    const xs = []; for (let i = 0; i <= N; i++) xs.push(lerp(-4.3, 4.3, i / N));
    const crest = xs.map((x, i) => [x, hgt * (.82 + .18 * Math.sin(x * 1.4 + R.t * 5) + .08 * Math.sin(x * 3.1 - R.t * 7)), z]);
    const lip = crest.map(([x, y, zz]) => [x, y * .72, zz - f.dir * .45]);
    const back = xs.map(x => [x, 0, z + f.dir * 1.3]);
    const P = a => a.map(p => proj(...p));
    const C = P(crest), Lp = P(lip), Bk = P(back);
    g.globalCompositeOperation = 'source-over';
    // body (behind the crest)
    let gr = g.createLinearGradient(0, C[N >> 1][1], 0, Bk[N >> 1][1]); gr.addColorStop(0, rgba(f.col2, .78 * fade)); gr.addColorStop(.5, rgba(f.col, .62 * fade)); gr.addColorStop(1, rgba(f.col, 0)); g.fillStyle = gr;
    g.beginPath(); C.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); for (let i = N; i >= 0; i--) g.lineTo(Bk[i][0], Bk[i][1]); g.closePath(); g.fill();
    // curling lip in front of the crest
    gr = g.createLinearGradient(0, C[N >> 1][1], 0, Lp[N >> 1][1] + 20); gr.addColorStop(0, rgba('#ffffff', .85 * fade)); gr.addColorStop(.35, rgba(f.col2, .7 * fade)); gr.addColorStop(1, rgba(f.col, .25 * fade)); g.fillStyle = gr;
    g.beginPath(); C.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); for (let i = N; i >= 0; i--) g.lineTo(Lp[i][0], Lp[i][1] + 6); g.closePath(); g.fill();
    // foam
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (const [w, al] of [[10, .18], [4, .5], [1.6, .95]]) { g.strokeStyle = rgba('#f4fbff', al * fade); g.lineWidth = w; g.beginPath(); C.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); }
    if (fade > .2) for (let i = 0; i < 5; i++) { const x = rr(-4, 4); const y = hgt * .9; part({x, y, z, vx: rr(-.4, .4), vy: rr(1.5, 3.5), vz: -f.dir * rr(.8, 2.4), g: -9, life: rr(.4, .8), col: '#eaf6ff', k: 'drop', add: true, s: rr(.03, .07)}); if (rnd() < .3) smoke(x, y, z, '#cfe4f0', 1, {add: true, a: .35, life: .7, s: .2, s1: .5}); }
    if (f.crown && k < .85) { const p = proj(0, hgt + .7, z); g.globalAlpha = fade; drawEmblem(g, 'crown', p[0], p[1], p[2] * .32, '#ffd870'); g.drawImage(glowSpr('#ffd870'), p[0] - p[2] * .5, p[1] - p[2] * .5, p[2], p[2]); g.globalAlpha = 1; } },
  hand(g, f, k, fade) { // Smith: a vast gilded hand descends, fingers down, and presses
    const y = k < .42 ? lerp(5.2, 1.1, easeIn(k / .42)) : 1.1 - Math.min(.25, (k - .42) * .8); const c = proj(f.x, y, f.z); const s = c[2] * 1.25; g.save(); g.translate(c[0], c[1]); g.globalAlpha = fade;
    const path = () => { g.beginPath(); g.moveTo(-s * .3, -s * 1.5); g.lineTo(-s * .34, -s * .62); g.quadraticCurveTo(-s * .42, -s * .3, -s * .4, -s * .1);
      const F = [[-.31, .52], [-.11, .72], [.09, .68], [.27, .5]]; let x0 = -s * .4;
      for (const [fx, len] of F) { const cx = fx * s; g.lineTo(cx - s * .085, -s * .05); g.lineTo(cx - s * .08, s * len - s * .07); g.quadraticCurveTo(cx, s * len + s * .04, cx + s * .08, s * len - s * .07); g.lineTo(cx + s * .085, -s * .05); }
      g.lineTo(s * .38, -s * .18); g.quadraticCurveTo(s * .62, -s * .28, s * .74, -s * .02); g.quadraticCurveTo(s * .78, s * .1, s * .66, s * .08); g.quadraticCurveTo(s * .5, -s * .08, s * .36, -s * .42); g.lineTo(s * .32, -s * 1.5); g.closePath(); };
    g.restore(); { const sh = proj(f.x, 0, f.z); const sr = sh[2] * (.6 + .9 * (1 - (y - 1.1) / 4.1)); g.save(); g.globalAlpha = fade * .7; g.translate(sh[0], sh[1]); g.scale(1, .5); const sg = g.createRadialGradient(0, 0, 0, 0, 0, sr); sg.addColorStop(0, 'rgba(10,6,2,.85)'); sg.addColorStop(1, 'rgba(10,6,2,0)'); g.fillStyle = sg; g.fillRect(-sr, -sr, sr * 2, sr * 2); g.restore(); }
    g.save(); g.translate(c[0], c[1]); g.globalAlpha = fade;
    g.globalCompositeOperation = 'lighter'; g.drawImage(glowSpr('#ffcf70'), -s * 1.3, -s * 1.2, s * 2.6, s * 2.4); g.globalCompositeOperation = 'source-over';
    path(); const gr = g.createLinearGradient(-s * .5, -s * 1.5, s * .5, s * .7); gr.addColorStop(0, 'rgba(150,96,24,0)'); gr.addColorStop(.3, 'rgba(196,140,48,.75)'); gr.addColorStop(.7, 'rgba(242,196,96,.92)'); gr.addColorStop(1, 'rgba(255,240,196,.98)'); g.fillStyle = gr; g.fill();
    g.globalCompositeOperation = 'source-over'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,236,180,.95)'; g.lineWidth = Math.max(1.5, s * .025); path(); g.stroke();
    g.strokeStyle = 'rgba(255,236,180,.45)'; g.lineWidth = 1; for (const fx of [-.31, -.11, .09, .27]) { g.beginPath(); g.moveTo(fx * s, s * .12); g.lineTo(fx * s, s * .3); g.stroke(); }
    g.restore(); g.globalAlpha = 1; },
  boulder(g, f, k, fade) { const x = lerp(f.a[0], f.b[0], k), z = lerp(f.a[2], f.b[2], k); const c = proj(x, .42, z); const r = c[2] * .42; g.globalCompositeOperation = 'source-over'; g.globalAlpha = fade;
    const gr = g.createRadialGradient(c[0] - r * .35, c[1] - r * .35, r * .1, c[0], c[1], r); gr.addColorStop(0, '#d8c8a8'); gr.addColorStop(.6, '#8a7458'); gr.addColorStop(1, '#3a2e22'); g.fillStyle = gr; g.beginPath(); g.arc(c[0], c[1], r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(40,30,20,.6)'; g.lineWidth = 2; const rot = k * 14; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(c[0], c[1], r * (.4 + i * .18), rot + i, rot + i + 1.4); g.stroke(); }
    if (rnd() < .7) smoke(x, .1, z, '#8a7a62', 1, {life: .8, s: .2, s1: .6}); g.globalAlpha = 1; },
  veil(g, f, k, fade) { const xs = lerp(-5, 5, easeOut(k)); const a = proj(xs - 1.5, 0, -3), b = proj(xs + .5, 0, -3), c2 = proj(xs + .5, 2.2, 3.2), d = proj(xs - 1.5, 2.2, 3.2); const gr = g.createLinearGradient(a[0], 0, b[0], 0); gr.addColorStop(0, 'rgba(230,240,255,0)'); gr.addColorStop(.7, `rgba(230,240,255,${.32 * fade})`); gr.addColorStop(1, `rgba(255,255,255,${.6 * fade})`); g.fillStyle = gr; g.beginPath(); g.moveTo(a[0], a[1] - 160); g.lineTo(b[0], b[1] - 160); g.lineTo(c2[0], c2[1] + 40); g.lineTo(d[0], d[1] + 40); g.closePath(); g.fill(); },
  search(g, f, k, fade) { const u = f.u; const c = proj(u.x, 0, u.z), top = proj(u.x - 1.5, 8, u.z - 2); const w = c[2] * .7; const gr = g.createLinearGradient(top[0], top[1], c[0], c[1]); gr.addColorStop(0, `rgba(255,250,235,${.05 * fade})`); gr.addColorStop(1, `rgba(255,250,235,${.45 * fade})`); g.fillStyle = gr; g.beginPath(); g.moveTo(top[0] - 6, top[1]); g.lineTo(top[0] + 6, top[1]); g.lineTo(c[0] + w, c[1]); g.lineTo(c[0] - w, c[1]); g.closePath(); g.fill();
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = `rgba(10,8,12,${.6 * fade})`; g.lineWidth = Math.max(2, c[2] * .05); for (let i = -2; i <= 2; i++) { const p = proj(u.x + i * .16, 1.4, u.z + .3), q = proj(u.x + i * .16, 0, u.z + .3); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } },
  stars(g, f, k, fade) { const P = f.us.map(u => proj(u.x, 1.6 + Math.sin(R.t * 2 + u.uid) * .05, u.z)); g.strokeStyle = rgba('#cfd8ff', .7 * fade); g.lineWidth = 1.2; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke();
    for (const p of P) { const s = p[2] * .35 * (1 + .2 * Math.sin(R.t * 9)); g.drawImage(flareSpr('#b8c8ff'), p[0] - s, p[1] - s, s * 2, s * 2); }
    for (const u of f.us) { const p = proj(u.x, 1.6, u.z), q = proj(u.x, .5, u.z); g.strokeStyle = rgba('#b8c8ff', .4 * fade); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); } },
  room(g, f, k, fade) { const [c0, r0, c1, r1] = f.box; const x0 = cellX(c0) - .5, x1 = cellX(c1) + .5, z0 = cellZ(r0) - .5, z1 = cellZ(r1) + .5, hh = 1.5;
    const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; g.strokeStyle = rgba('#ff5a4a', .85 * fade); g.lineWidth = 2;
    for (const y of [0, hh]) { g.beginPath(); corners.forEach(([x, z], i) => { const p = proj(x, y, z); g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); g.closePath(); g.stroke(); }
    for (const [x, z] of corners) { const p = proj(x, 0, z), q = proj(x, hh, z); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    g.fillStyle = rgba('#ff3a2a', .08 * fade); const P = corners.map(([x, z]) => proj(x, hh, z)); g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.fill(); },
  tendril(g, f, k, fade) { const a = wpos(f.u, .8); g.lineCap = 'round'; for (const v of f.vs) { if (v.dead) continue; const b = wpos(v, .6); const P = []; for (let i = 0; i <= 16; i++) { const t = i / 16; P.push(proj(lerp(a[0], b[0], t) + Math.sin(t * 9 + R.t * 6 + v.uid) * .18 * Math.sin(t * Math.PI), lerp(a[1], b[1], t) + Math.sin(t * Math.PI) * .8, lerp(a[2], b[2], t))); }
      for (const [w, al, col] of [[8, .2, f.col], [3, .6, f.col], [1, 1, '#ffe8ff']]) { g.strokeStyle = rgba(col, al * fade); g.lineWidth = w; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); } } },
  network(g, f, k, fade) { const us = f.us.filter(u => !u.dead); g.lineWidth = 1.5; for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) { const p = proj(...wpos(us[i], .9)), q = proj(...wpos(us[j], .9)); g.strokeStyle = rgba(f.col, (.35 + .25 * Math.sin(R.t * 10 + i + j)) * fade); g.beginPath(); g.moveTo(p[0], p[1]); const mx = (p[0] + q[0]) / 2 + rr(-6, 6), my = (p[1] + q[1]) / 2 + rr(-6, 6); g.lineTo(mx, my); g.lineTo(q[0], q[1]); g.stroke(); } },
  chain(g, f, k, fade) { const P = f.pts.map(p => proj(...p)); g.strokeStyle = rgba('#d0d4dc', fade); g.lineWidth = 2; for (let s = 0; s < P.length - 1; s++) { const n = 8; for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(P[s][0], P[s + 1][0], t), y = lerp(P[s][1], P[s + 1][1], t) + Math.sin(t * Math.PI) * 10; g.beginPath(); g.ellipse(x, y, 5, 3, i % 2 ? .6 : -.6, 0, TAU); g.stroke(); } } },
  banner(g, f, k, fade) { const c = proj(f.x, 0, f.z), top = proj(f.x, 2.4 * easeOut(Math.min(1, k * 2)), f.z); g.globalCompositeOperation = 'source-over'; g.globalAlpha = fade; g.strokeStyle = '#2a1a10'; g.lineWidth = Math.max(2, c[2] * .04); g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(top[0], top[1]); g.stroke();
    const w = c[2] * .9, h = c[2] * .55; g.fillStyle = f.col; g.beginPath(); g.moveTo(top[0], top[1]); for (let i = 0; i <= 10; i++) { const t = i / 10; g.lineTo(top[0] + w * t, top[1] + Math.sin(t * 5 + R.t * 8) * h * .12); } for (let i = 10; i >= 0; i--) { const t = i / 10; g.lineTo(top[0] + w * t, top[1] + h + Math.sin(t * 5 + R.t * 8) * h * .12); } g.closePath(); g.fill();
    if (f.star) drawEmblem(g, 'star', top[0] + w * .3, top[1] + h * .5, h * .3, '#ffd23a'); g.globalAlpha = 1; },
  city(g, f, k, fade) { const c = proj(f.x, 4.2, f.z); const s = c[2] * 2.6; g.globalAlpha = fade * (k < .3 ? k / .3 : 1); g.save(); g.translate(c[0], c[1]);
    const gr = g.createLinearGradient(0, -s * .6, 0, s * .3); gr.addColorStop(0, 'rgba(255,240,200,.9)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(-s, s * .3); for (const [x, h] of [[-1, .1], [-.85, .35], [-.7, .2], [-.55, .55], [-.4, .3], [-.2, .75], [-.05, .5], [0, 1], [.05, .5], [.2, .75], [.4, .3], [.55, .55], [.7, .2], [.85, .35], [1, .1]]) { g.lineTo(x * s, -h * s * .6); } g.lineTo(s, s * .3); g.closePath(); g.fill(); g.restore(); g.globalAlpha = 1; },
  eye(g, f, k, fade) { const c = proj(f.x, 4.5, f.z); const s = c[2] * 1.4 * easeOut(Math.min(1, k * 3)); g.globalAlpha = fade; g.strokeStyle = '#d8ff9a'; g.lineWidth = 2; g.beginPath(); g.ellipse(c[0], c[1], s, s * .42, 0, 0, TAU); g.stroke(); g.drawImage(glowSpr('#b8ff7a'), c[0] - s * .5, c[1] - s * .5, s, s); g.fillStyle = '#1a2a0a'; g.beginPath(); g.arc(c[0], c[1], s * .16, 0, TAU); g.fill(); g.globalAlpha = 1;
    for (const u of f.us) { if (u.dead) continue; const p = proj(u.x, .3, u.z); g.strokeStyle = rgba('#b8ff7a', .25 * fade); g.lineWidth = 1; g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(p[0], p[1]); g.stroke(); } },
  cone(g, f, k, fade) { const a = proj(...f.a); for (const b0 of f.bs) { const b = proj(...b0); const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]); gr.addColorStop(0, rgba(f.col, .7 * fade)); gr.addColorStop(1, rgba(f.col, 0)); g.fillStyle = gr; g.beginPath(); g.moveTo(a[0], a[1]); const nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny) || 1; g.lineTo(b[0] + nx / l * 40, b[1] + ny / l * 40); g.lineTo(b[0] - nx / l * 40, b[1] - ny / l * 40); g.closePath(); g.fill(); } },
  orbit(g, f, k, fade) { const u = f.u; if (u.dead) return; for (let i = 0; i < f.chars.length; i++) { const a = R.t * 2.4 + i * TAU / f.chars.length; const p = proj(u.x + Math.cos(a) * .5, (u.fy || 0) + 1.55 + Math.sin(a * 2) * .06, u.z + Math.sin(a) * .5); g.font = `700 ${Math.round(p[2] * .22)}px Cinzel, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = rgba(f.col, fade); g.shadowColor = f.col; g.shadowBlur = 8; g.fillText(f.chars[i], p[0], p[1]); g.shadowBlur = 0; } },
  hammer(g, f, k, fade) { const c = proj(f.x, .3, f.z); g.drawImage(glowSpr('#ff9a3a'), c[0] - c[2] * 1.4, c[1] - c[2] * .9, c[2] * 2.8, c[2] * 1.8); },
  grid(g, f, k, fade) { g.strokeStyle = rgba(f.col, .5 * fade); g.lineWidth = 1; for (let i = -4; i <= 4; i++) { const p = proj(f.x + i * .5, .02, f.z - 2), q = proj(f.x + i * .5, .02, f.z + 2); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); const a = proj(f.x - 2, .02, f.z + i * .5), b = proj(f.x + 2, .02, f.z + i * .5); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } },
};

// ---------------------------------------------------------------- projectiles
const PJ = [];
function shoot(o) { const p = Object.assign({t: 0, sp: 9, arc: .4, kind: 'orb', trail: true}, o); if (typeof G !== 'undefined' && G.ok && (p.big || ['flame', 'light', 'orb', 'will', 'gold', 'water', 'flask', 'glyph', 'monad'].includes(p.kind))) light(0, 0, 0, p.col || TRAIL[p.kind] || '#ffffff', p.big ? 1.6 : .8, p.big ? 2.6 : 1.6, 2, {obj: p}); const [ax, ay, az] = p.from; p.x = ax; p.y = ay; p.z = az; p.dist = Math.hypot(p.to[0] - ax, p.to[2] - az) || .1; p.dur = p.dur || p.dist / p.sp; PJ.push(p); return p; }
function stepProj(dt) {
  for (let i = PJ.length - 1; i >= 0; i--) { const p = PJ[i]; p.t += dt; const tg = p.target && !p.target.dead ? wpos(p.target, .6) : p.to; p.to = tg; const k = clamp(p.t / p.dur, 0, 1);
    const ox = p.x, oy = p.y, oz = p.z; p.x = lerp(p.from[0], tg[0], k); p.z = lerp(p.from[2], tg[2], k); p.y = lerp(p.from[1], tg[1], k) + Math.sin(k * Math.PI) * p.arc * p.dist * .25; p.vx = (p.x - ox) / dt; p.vy = (p.y - oy) / dt; p.vz = (p.z - oz) / dt;
    if (p.trail) trailOf(p, dt);
    if (k >= 1) { PJ.splice(i, 1); if (typeof G !== 'undefined') for (const l of G.lights) if (l.obj === p) l.life = l.t; if (p.hit) p.hit(p); } }
}
const TRAIL = {light: '#fff0c0', flame: '#ffb050', orb: '#bfffd8', monad: '#c8d0ff', leaf: '#b8ff9a', cube: '#a8d8ff', razor: '#ffffff', dagger: '#ff4a5a', flask: '#7aff9a', ball: '#fff8e8', grain: '#e8c870', coin: '#ffd860', planet: '#c8a0ff', swan: '#30283a', glyph: '#9fe0ff', grape: '#ff9ad8', page: '#ffe8a0', scroll: '#fff0d0', quill: '#a8c8ff', gleam: '#c8ff8a', dove: '#ffffff', spark: '#8fe8ff', note: '#ff6a5a', eye: '#ffd0e8', will: '#c890ff', lamp: '#f8f0d8', water: '#9fe0ff', gold: '#ffd870'};
function trailOf(p, dt) {
  const col = p.col || TRAIL[p.kind] || '#ffffff';
  if (p.kind === 'swan') { if (rnd() < .5) part({x: p.x, y: p.y, z: p.z, vx: rr(-.3, .3), vy: rr(-.2, .2), vz: rr(-.3, .3), life: .8, col: '#1a1420', k: 'feather', add: false, s: .09, rot: rnd() * TAU, vr: rr(-3, 3), g: -1, ph: rnd() * 6}); return; }
  if (p.kind === 'coin' || p.kind === 'note') { if (rnd() < .3) part({x: p.x, y: p.y, z: p.z, life: .5, col, k: 'glow', s: .06}); return; }
  part({x: p.x + rr(-.03, .03), y: p.y + rr(-.03, .03), z: p.z, life: rr(.2, .4), col, k: 'glow', s: p.big ? .2 : .1, s1: .02});
  if (rnd() < .35) part({x: p.x, y: p.y, z: p.z, vx: -p.vx * .05 + rr(-.3, .3), vy: rr(-.3, .3), vz: -p.vz * .05, life: .35, col, k: 'spark', s: .02});
}
function drawProj(g) {
  g.globalCompositeOperation = 'lighter';
  for (const p of PJ) { const [sx, sy, k] = proj(p.x, p.y, p.z); const col = p.col || TRAIL[p.kind] || '#fff'; const s = k * (p.big ? .32 : .17);
    switch (p.kind) {
      case 'coin': g.globalCompositeOperation = 'source-over'; g.save(); g.translate(sx, sy); g.scale(Math.max(.2, Math.abs(Math.cos(p.t * 18))), 1); g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(0, 0, s * .6, 0, TAU); g.fill(); g.strokeStyle = '#7a5010'; g.lineWidth = 1.5; g.stroke(); g.restore(); g.globalCompositeOperation = 'lighter'; break;
      case 'dagger': case 'razor': { const a = Math.atan2(p.vz * .5 - p.vy, p.vx); g.save(); g.translate(sx, sy); g.rotate(Math.atan2(-(p.vy) + p.vz * .4, p.vx)); g.fillStyle = p.kind === 'razor' ? '#ffffff' : '#e8e8f0'; g.beginPath(); g.moveTo(s * 1.4, 0); g.lineTo(-s * .6, -s * .16); g.lineTo(-s * .6, s * .16); g.closePath(); g.fill(); g.restore(); g.drawImage(glowSpr(col), sx - s, sy - s, s * 2, s * 2); break; }
      case 'cube': { g.save(); g.translate(sx, sy); g.rotate(p.t * 6); g.strokeStyle = '#d8f0ff'; g.lineWidth = 1.5; g.strokeRect(-s * .45, -s * .45, s * .9, s * .9); g.rotate(.6); g.strokeRect(-s * .32, -s * .32, s * .64, s * .64); g.restore(); g.drawImage(glowSpr(col), sx - s, sy - s, s * 2, s * 2); break; }
      case 'glyph': case 'note': case 'page': case 'scroll': { g.globalCompositeOperation = 'source-over'; g.font = `700 ${Math.round(s * 1.5)}px Cinzel, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 10; g.fillStyle = '#ffffff'; g.fillText(p.ch || (p.kind === 'glyph' ? '∀' : p.kind === 'note' ? '£' : p.kind === 'page' ? '§' : '¶'), sx, sy); g.shadowBlur = 0; g.globalCompositeOperation = 'lighter'; break; }
      case 'swan': { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#100c14'; g.beginPath(); g.ellipse(sx, sy, s * .8, s * .35, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(sx + s * .5, sy); g.quadraticCurveTo(sx + s * .9, sy - s * .9, sx + s * 1.1, sy - s * .6); g.lineWidth = s * .14; g.strokeStyle = '#100c14'; g.stroke(); g.fillStyle = '#ff6a2a'; g.fillRect(sx + s * 1.05, sy - s * .66, s * .25, s * .1); g.globalCompositeOperation = 'lighter'; break; }
      case 'ball': { g.globalCompositeOperation = 'source-over'; const gr = g.createRadialGradient(sx - s * .2, sy - s * .2, 1, sx, sy, s * .6); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#c8b890'); g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, s * .55, 0, TAU); g.fill(); g.globalCompositeOperation = 'lighter'; g.drawImage(glowSpr('#ffe8c0'), sx - s, sy - s, s * 2, s * 2); break; }
      case 'flask': { g.globalCompositeOperation = 'source-over'; g.save(); g.translate(sx, sy); g.rotate(p.t * 10); g.fillStyle = 'rgba(120,255,160,.8)'; g.beginPath(); g.arc(0, s * .1, s * .5, 0, TAU); g.fill(); g.fillStyle = '#d0e8e0'; g.fillRect(-s * .12, -s * .7, s * .24, s * .4); g.restore(); g.globalCompositeOperation = 'lighter'; g.drawImage(glowSpr('#7aff9a'), sx - s, sy - s, s * 2, s * 2); break; }
      default: { g.drawImage(glowSpr(col), sx - s * 1.6, sy - s * 1.6, s * 3.2, s * 3.2); g.drawImage(glowSpr('#ffffff'), sx - s * .5, sy - s * .5, s, s); }
    } }
  g.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- numbers & labels
let NUMK = 0;
function num(x, y, z, txt, col, o = {}) {
  if (o.tgt && /^\d+!?$/.test(String(txt))) { const ex = NUMS.find(n => n.tgt === o.tgt && n.col === col && n.t < .16 && !n.crit && !o.crit); if (ex) { ex.val += +String(txt).replace('!', ''); ex.txt = String(Math.round(ex.val)); ex.t = 0; ex.size = Math.min(1.5, ex.size + .08); return; } o.val = +String(txt).replace('!', ''); } NUMK = (NUMK + 1) % 4; NUMS.push(Object.assign({x: x + [-.22, .2, -.08, .28][NUMK] + rr(-.06, .06), y: y + [0, .14, .28, .07][NUMK], z, txt: String(txt), col, t: 0, life: o.life || .95, size: o.size || 1, vx: rr(-.25, .25)}, o)); if (NUMS.length > 80) NUMS.shift(); }
function stepNums(dt) { for (let i = NUMS.length - 1; i >= 0; i--) { const n = NUMS[i]; n.t += dt; n.x += n.vx * dt; if (n.t >= n.life) NUMS.splice(i, 1); } }
function drawNums(g) {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const n of NUMS) { const k = n.t / n.life; const pop = k < .15 ? easeBack(k / .15) : 1; const [bx, by, sc] = proj(n.x, n.y + easeOut(k) * .7, n.z); const [sx, sy] = toScreen(bx, by);
    const fs = Math.round(clamp(sc * R.view.s * .2, 12, 24) * n.size * pop); g.globalAlpha = k > .65 ? 1 - (k - .65) / .35 : 1;
    g.font = `${n.crit ? 900 : 700} ${fs}px Cinzel, serif`; g.lineWidth = Math.max(3, fs * .22); g.strokeStyle = 'rgba(6,4,8,.9)'; g.strokeText(n.txt, sx, sy); g.fillStyle = n.col; g.fillText(n.txt, sx, sy); }
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- screen effects
function shake(a) { if (!RM) R.shake = Math.max(R.shake, a * (typeof CFG !== 'undefined' ? CFG.intensity : 1)); }
function flash(col, a = .35, life = .25) { if (RM) a *= .4; if (typeof CFG !== 'undefined') a *= .35 + .65 * CFG.intensity; R.flashes.push({col, a, t: 0, life}); }
function punch(a = .03) { if (!RM) R.punch = Math.max(R.punch, a * (typeof CFG !== 'undefined' ? CFG.intensity : 1)); }

// ---------------------------------------------------------------- weather & atmosphere
function initWeather(m) { WX.length = 0; const n = {rain: 140, ash: 60, embers: 50, petals: 34, motes: 46, gold: 50, stars: 40}[m.weather] || 30; for (let i = 0; i < n; i++) WX.push(newW(m.weather, true)); }
function newW(kind, init) { const w = {kind, x: rr(-7, 7), y: init ? rr(-.5, 7) : 7.5, z: rr(-1.5 - FLOORZ, FLOORZ + 2), ph: rnd() * TAU, s: rr(.03, .07)};
  if (kind === 'rain') { w.vy = -rr(9, 12); w.vx = -1.2; w.s = .025; }
  else if (kind === 'embers') { w.y = init ? rr(-.5, 6) : -.5; w.vy = rr(.4, 1); w.vx = rr(-.2, .2); w.s = rr(.02, .05); }
  else if (kind === 'ash') { w.vy = -rr(.3, .7); w.vx = rr(-.3, .3); }
  else if (kind === 'petals') { w.vy = -rr(.4, .8); w.vx = rr(.2, .6); w.s = rr(.05, .08); }
  else { w.vy = rr(-.15, .15); w.vx = rr(-.15, .15); w.y = rr(0, 5); } return w; }
function stepWeather(dt) { for (let i = 0; i < WX.length; i++) { const w = WX[i]; w.x += (w.vx + (w.kind === 'petals' || w.kind === 'ash' ? Math.sin(R.t + w.ph) * .4 : 0)) * dt; w.y += w.vy * dt; w.z += (w.kind === 'motes' || w.kind === 'gold' ? Math.cos(R.t * .3 + w.ph) * .1 : 0) * dt;
  if (w.y < -1.2 || w.y > 8 || Math.abs(w.x) > 8) WX[i] = newW(w.kind, w.kind === 'motes' || w.kind === 'gold' || w.kind === 'stars'); } }
function drawWeather(g) {
  const m = R.arena && R.arena.m; if (!m) return;
  for (const w of WX) { const [sx, sy, k] = proj(w.x, w.y, w.z); if (sx < -20 || sx > R.W + 20 || sy < -20 || sy > R.H + 20) continue;
    switch (w.kind) {
      case 'rain': { const [ex, ey] = proj(w.x - w.vx * .03, w.y - w.vy * .03, w.z); g.strokeStyle = 'rgba(190,215,255,.32)'; g.lineWidth = 1; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke(); break; }
      case 'embers': { g.globalCompositeOperation = 'lighter'; const s = w.s * k * (1 + .5 * Math.sin(R.t * 8 + w.ph)); g.drawImage(glowSpr(m.light), sx - s * 2, sy - s * 2, s * 4, s * 4); g.globalCompositeOperation = 'source-over'; break; }
      case 'ash': g.fillStyle = 'rgba(200,200,210,.4)'; g.fillRect(sx, sy, Math.max(1, w.s * k * .4), Math.max(1, w.s * k * .4)); break;
      case 'petals': { g.save(); g.translate(sx, sy); g.rotate(R.t * 1.5 + w.ph); g.scale(1, .5 + .5 * Math.sin(R.t * 3 + w.ph)); g.fillStyle = 'rgba(255,190,215,.75)'; g.beginPath(); g.ellipse(0, 0, w.s * k * .6, w.s * k * .35, 0, 0, TAU); g.fill(); g.restore(); break; }
      case 'stars': { g.globalCompositeOperation = 'lighter'; const s = w.s * k * (.6 + .4 * Math.sin(R.t * 3 + w.ph)); g.drawImage(glowSpr('#c8d4ff'), sx - s * 2, sy - s * 2, s * 4, s * 4); g.globalCompositeOperation = 'source-over'; break; }
      default: { g.globalCompositeOperation = 'lighter'; const s = w.s * k * (.6 + .4 * Math.sin(R.t * 1.4 + w.ph)); g.drawImage(glowSpr(w.kind === 'gold' ? '#ffd470' : m.light), sx - s * 1.5, sy - s * 1.5, s * 3, s * 3); g.globalCompositeOperation = 'source-over'; }
    } }
}
function drawRays(g) { // god rays from above, in screen space
  const m = R.arena && R.arena.m; if (!m) return; g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) { const x = R.W * (.18 + i * .16) + Math.sin(R.t * .13 + i * 2) * R.W * .03; const w = R.W * (.05 + .03 * Math.sin(i * 3.1)); const a = .045 + .025 * Math.sin(R.t * .4 + i);
    const gr = g.createLinearGradient(x, 0, x - R.W * .12, R.H * .85); gr.addColorStop(0, rgba(m.light, a)); gr.addColorStop(1, rgba(m.light, 0)); g.fillStyle = gr;
    g.beginPath(); g.moveTo(x - w * .3, 0); g.lineTo(x + w * .3, 0); g.lineTo(x - R.W * .12 + w, R.H * .85); g.lineTo(x - R.W * .12 - w, R.H * .85); g.closePath(); g.fill(); }
  g.globalCompositeOperation = 'source-over';
}
function drawBraziers(g) {
  const m = R.arena.m; g.globalCompositeOperation = 'lighter';
  for (const [x, z] of BRAZ) { const fl = .85 + .15 * Math.sin(R.t * 11 + x * 3) * Math.sin(R.t * 7.3 + z);
    const c = proj(x, 0, z); g.save(); g.translate(c[0], c[1]); g.scale(1, .55); const r = c[2] * 2.4 * fl; const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, rgba('#ffb060', .28)); gr.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
    const t = proj(x, .9, z); const s = t[2] * .55 * fl; g.drawImage(glowSpr('#ff9a40'), t[0] - s, t[1] - s * 1.3, s * 2, s * 2);
    if (rnd() < .7) part({x: x + rr(-.08, .08), y: .88, z: z + rr(-.05, .05), vy: rr(.9, 1.6), vx: rr(-.1, .1), life: rr(.35, .6), col: rnd() < .5 ? '#ffb050' : '#ff7a2a', k: 'glow', s: rr(.07, .12), s1: .01});
    if (rnd() < .08) part({x, y: .95, z, vy: rr(1, 2), vx: rr(-.3, .3), life: 1.2, col: '#ffc070', k: 'ember', s: .02, ph: rnd() * 6}); }
  g.globalCompositeOperation = 'source-over';
}
