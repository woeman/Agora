'use strict';
// =====================================================================
// RENDER — a fixed perspective camera over a marble dais, painted backdrop,
// portrait plaques for champions. World: x right, y up, z toward the viewer.
// Grid cell (c,r): x = c−3, z = r−3.5. Rows 0–3 rival, 4–7 yours. Bench z = 5.15 (see grid.js).
// =====================================================================
const TOKW = 220, TOKH = 262, TOK_WU = 1.0;          // token canvas px, token width in world units
const R = {W: 0, H: 0, dpr: 1, view: {s: 1, ox: 0, oy: 0}, tv: {s: 1, ox: 0, oy: 0}, shake: 0, shakeX: 0, shakeY: 0, flashes: [], punch: 0, t: 0};
// D was 13 for the six-row floor; 15 keeps the back row about as large against the front row as it was (eight rows are deeper)
const CAM = {th: 58 * Math.PI / 180, D: 15, T: [0, 0, .5]};

function camSetup() { CAM.s = Math.sin(CAM.th); CAM.c = Math.cos(CAM.th); CAM.C = [0, CAM.T[1] + CAM.D * CAM.s, CAM.T[2] + CAM.D * CAM.c]; }
function projRaw(x, y, z) { const vx = x - CAM.C[0], vy = y - CAM.C[1], vz = z - CAM.C[2]; const yc = vy * CAM.c - vz * CAM.s, zc = -vy * CAM.s - vz * CAM.c; return [vx / zc, -yc / zc, zc]; }
// base-space projection: [sx, sy, pixels-per-world-unit]
function proj(x, y, z) { const p = projRaw(x, y, z); return [CAM.cx + CAM.F * p[0], CAM.cy + CAM.F * p[1], CAM.F / p[2]]; }
function unproj(bx, by, h) { const X = (bx - CAM.cx) / CAM.F, Y = (by - CAM.cy) / CAM.F; const dx = X, dy = -Y * CAM.c - CAM.s, dz = Y * CAM.s - CAM.c; const t = (h - CAM.C[1]) / dy; return [CAM.C[0] + dx * t, h, CAM.C[2] + dz * t]; }
function fitCamera() {
  camSetup(); CAM.F = 1; CAM.cx = 0; CAM.cy = 0;
  const pts = [[-4.9, 0, -FLOORZ], [4.9, 0, -FLOORZ], [-4.9, -.8, FLOORZ + 1.3], [4.9, -.8, FLOORZ + 1.3], [-3, 1.4, .2 - FLOORZ], [3, 1.4, .2 - FLOORZ]];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of pts) { const q = projRaw(...p); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  CAM.F = Math.min(R.W * .97 / (x1 - x0), R.H * .95 / (y1 - y0));
  CAM.cx = R.W / 2 - CAM.F * (x0 + x1) / 2; CAM.cy = R.H / 2 - CAM.F * (y0 + y1) / 2;
}
// base → screen with the current view (and shake)
function toScreen(bx, by) { const v = R.view; return [bx * v.s + v.ox + R.shakeX, by * v.s + v.oy + R.shakeY]; }
function fromScreen(px, py) { const v = R.view; return [(px - v.ox) / v.s, (py - v.oy) / v.s]; }
// fit a set of world points into a screen rectangle
function fitBox(pts, reg) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const q = proj(...p); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const s = Math.min(reg.w / (x1 - x0), reg.h / (y1 - y0)); return {s, ox: reg.x + reg.w / 2 - s * (x0 + x1) / 2, oy: reg.y + reg.h / 2 - s * (y0 + y1) / 2}; }

// ---------------------------------------------------------------- canvas
function initCanvas() {
  R.cv = $('cv'); R.ctx = R.cv.getContext('2d'); R.cv2 = $('cv2'); R.ctx2 = R.cv2.getContext('2d');
  resize(true);
  addEventListener('resize', () => { clearTimeout(R.rt); R.rt = setTimeout(() => resize(), 140); });
}
function resize(first) {
  const W = innerWidth, H = innerHeight; let dpr = Math.min(typeof Q === 'function' ? Q().dpr : 2, devicePixelRatio || 1) * (typeof PF !== 'undefined' ? PF.dyn : 1);
  const cap = typeof PF !== 'undefined' && PF.form !== 'desktop' ? 3.2e6 : 4.6e6; if (W * H * dpr * dpr > cap) dpr = Math.sqrt(cap / (W * H)); dpr = Math.max(.75, dpr);
  R.W = W; R.H = H; R.dpr = dpr; R.cv.width = R.cv2.width = Math.round(W * dpr); R.cv.height = R.cv2.height = Math.round(H * dpr); if (typeof glResize === 'function') glResize();
  fitCamera(); if (R.arena) buildArena(R.arena.m, true);
  if (typeof layoutView === 'function') layoutView(true);
}

// ---------------------------------------------------------------- emblems
function drawEmblem(g, key, x, y, r, col) {
  g.save(); g.translate(x, y); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(1, r * .12); g.lineCap = 'round'; g.lineJoin = 'round';
  const L = r;
  switch (key) {
    case 'laurel': for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const a = Math.PI * (.62 + i * .13); g.save(); g.translate(s * Math.cos(a) * L * .72, Math.sin(a) * L * .72 - L * .1); g.rotate(s * (a + Math.PI * .1)); g.beginPath(); g.ellipse(0, 0, L * .13, L * .28, 0, 0, TAU); g.fill(); g.restore(); } } g.beginPath(); g.arc(0, -L * .1, L * .72, Math.PI * .58, Math.PI * 1.42, true); g.stroke(); break;
    case 'column': g.fillRect(-L * .32, -L * .5, L * .64, L * 1.0); g.fillRect(-L * .55, -L * .7, L * 1.1, L * .2); g.fillRect(-L * .5, L * .5, L * 1.0, L * .2); g.globalCompositeOperation = 'destination-out'; for (let i = -1; i <= 1; i++) g.fillRect(i * L * .18 - L * .04, -L * .44, L * .08, L * .88); g.globalCompositeOperation = 'source-over'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * L * .5, -L * .62, L * .14, 0, TAU); g.fill(); } break;
    case 'radiant': for (let i = 0; i < 2; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillRect(-L * .48, -L * .48, L * .96, L * .96); g.restore(); } g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, L * .3, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; g.beginPath(); g.arc(0, 0, L * .16, 0, TAU); g.fill(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + Math.PI / 8; g.beginPath(); g.moveTo(Math.cos(a) * L * .78, Math.sin(a) * L * .78); g.lineTo(Math.cos(a) * L * 1.0, Math.sin(a) * L * 1.0); g.stroke(); } break;
    case 'geometry': g.beginPath(); g.arc(0, 0, L * .9, 0, TAU); g.stroke(); g.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * L * .9, Math.sin(a) * L * .9); } g.closePath(); g.stroke(); g.beginPath(); g.arc(0, L * .0, L * .45, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(0, -L * .9); g.lineTo(0, L * .45); g.stroke(); break;
    case 'crown': g.beginPath(); g.moveTo(-L * .8, L * .45); g.lineTo(-L * .85, -L * .35); g.lineTo(-L * .4, L * .05); g.lineTo(0, -L * .6); g.lineTo(L * .4, L * .05); g.lineTo(L * .85, -L * .35); g.lineTo(L * .8, L * .45); g.closePath(); g.fill(); g.fillRect(-L * .82, L * .5, L * 1.64, L * .2); for (const p of [[-.85, -.42], [0, -.7], [.85, -.42]]) { g.beginPath(); g.arc(p[0] * L, p[1] * L, L * .12, 0, TAU); g.fill(); } break;
    case 'lantern': g.fillRect(-L * .1, -L * .95, L * .2, L * .2); g.beginPath(); g.moveTo(-L * .45, -L * .7); g.lineTo(L * .45, -L * .7); g.lineTo(L * .35, -L * .55); g.lineTo(-L * .35, -L * .55); g.fill(); g.beginPath(); g.moveTo(-L * .35, -L * .5); g.lineTo(L * .35, -L * .5); g.lineTo(L * .42, L * .45); g.lineTo(-L * .42, L * .45); g.closePath(); g.stroke(); g.globalAlpha = .55; g.fill(); g.globalAlpha = 1; g.fillRect(-L * .5, L * .5, L * 1.0, L * .18); g.beginPath(); g.ellipse(0, 0, L * .12, L * .24, 0, 0, TAU); g.fillStyle = '#fff6d0'; g.fill(); break;
    case 'coins': for (let i = 0; i < 4; i++) { const yy = L * (.5 - i * .3); g.beginPath(); g.ellipse(0, yy, L * .75, L * .26, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = Math.max(1, r * .07); g.stroke(); } g.strokeStyle = col; break;
    case 'star': g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? L * .42 : L * 1.0; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr2, Math.sin(a) * rr2); } g.closePath(); g.fill(); break;
    case 'spiral': g.beginPath(); for (let i = 0; i <= 80; i++) { const t = i / 80, a = t * TAU * 2.6, rr2 = L * .95 * t; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr2, Math.sin(a) * rr2); } g.lineWidth = Math.max(1.4, r * .16); g.stroke(); break;
    case 'infinity': g.beginPath(); for (let i = 0; i <= 80; i++) { const t = i / 80 * TAU, d = 1 + Math.sin(t) ** 2; g[i ? 'lineTo' : 'moveTo'](L * .95 * Math.cos(t) / d, L * .95 * Math.sin(t) * Math.cos(t) / d); } g.lineWidth = Math.max(1.4, r * .17); g.stroke(); break;
    case 'atom': for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, 0, L * .95, L * .32, i * Math.PI / 3, 0, TAU); g.stroke(); } g.beginPath(); g.arc(0, 0, L * .16, 0, TAU); g.fill(); break;
    case 'screen': g.beginPath(); if (g.roundRect) g.roundRect(-L * .9, -L * .62, L * 1.8, L * 1.2, L * .22); else g.rect(-L * .9, -L * .62, L * 1.8, L * 1.2); g.stroke(); g.beginPath(); g.moveTo(-L * .35, -L * .62); g.lineTo(-L * .62, -L * .98); g.moveTo(L * .35, -L * .62); g.lineTo(L * .62, -L * .98); g.stroke(); g.beginPath(); g.moveTo(-L * .22, -L * .26); g.lineTo(L * .34, 0); g.lineTo(-L * .22, L * .26); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-L * .5, L * .9); g.lineTo(L * .5, L * .9); g.stroke(); break;
    case 'yinyang': g.beginPath(); g.arc(0, 0, L * .92, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, L * .92, -Math.PI / 2, Math.PI / 2); g.arc(0, L * .46, L * .46, Math.PI / 2, -Math.PI / 2, true); g.arc(0, -L * .46, L * .46, Math.PI / 2, -Math.PI / 2); g.closePath(); g.fill(); g.beginPath(); g.arc(0, -L * .46, L * .13, 0, TAU); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, L * .46, L * .13, 0, TAU); g.fill(); g.restore(); break;
  }
  g.restore();
}
const EMBURL = {};
function emblemURL(key, col, size = 40) { const k = key + col + size; if (EMBURL[k]) return EMBURL[k]; const [c, g] = mkc(size, size); drawEmblem(g, key, size / 2, size / 2, size * .4, col); return EMBURL[k] = c.toDataURL(); }

// ---------------------------------------------------------------- tokens (portrait plaques)
const TOK = new Map(), TOKW_ = new Map();
const METAL = [ // bronze, silver, gold — [dark, mid, light, highlight]
  ['#3a2312', '#8a5a2e', '#c98e52', '#f3c58e'],
  ['#2a2e36', '#8a94a6', '#d4dbe8', '#ffffff'],
  ['#4a3006', '#b4801e', '#f2c64e', '#fff2b8']];
function archPath(g, x, y, w, h) { const r = w / 2; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + r); g.arc(x + r, y + r, r, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); }
function tokenKey(id, star, team) { return id + '|' + star + '|' + team; }
function token(id, star, team) {
  const k = tokenKey(id, star, team); let t = TOK.get(k);
  const im = IMG['p:' + id] ? IMG[id] : (img(id, portraitURL(id)), null);
  if (t && (t.ok || !im)) return t.c;
  const c = buildToken(id, star, team, im); TOK.set(k, {c, ok: !!im}); return c;
}
function buildToken(id, star, team, im) {
  const [c, g] = mkc(TOKW, TOKH); const d = CHM[id], F = FACTIONS[d.f], M = METAL[star - 1];
  const fx = 12, fy = 26, fw = TOKW - 24, fh = 212; // outer frame
  // drop glow
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.shadowOffsetY = 4; archPath(g, fx, fy, fw, fh); g.fillStyle = M[0]; g.fill(); g.restore();
  // metal frame with bevel
  let gr = g.createLinearGradient(fx, fy, fx + fw, fy + fh); gr.addColorStop(0, M[3]); gr.addColorStop(.25, M[2]); gr.addColorStop(.55, M[1]); gr.addColorStop(.8, M[2]); gr.addColorStop(1, M[0]);
  archPath(g, fx, fy, fw, fh); g.fillStyle = gr; g.fill();
  // engraved inner line
  archPath(g, fx + 5, fy + 5, fw - 10, fh - 10); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; g.stroke();
  archPath(g, fx + 6.5, fy + 6.5, fw - 13, fh - 13); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.stroke();
  // faction rim + portrait window
  const ix = fx + 11, iy = fy + 11, iw = fw - 22, ih = fh - 18;
  archPath(g, ix - 3, iy - 3, iw + 6, ih + 6); g.fillStyle = F.col; g.fill();
  archPath(g, ix, iy, iw, ih); g.save(); g.clip();
  g.fillStyle = darken(F.col, .75); g.fillRect(ix, iy, iw, ih);
  if (im) { const s = Math.max(iw / im.width, ih / im.height); const w = im.width * s, h = im.height * s; g.drawImage(im, ix + (iw - w) / 2, iy + (ih - h) * .3, w, h); }
  else { g.fillStyle = rgba(F.col, .4); g.font = '700 64px Cinzel, serif'; g.textAlign = 'center'; g.fillText(d.short[0], ix + iw / 2, iy + ih * .62); }
  // vignette & rim light inside window
  gr = g.createLinearGradient(0, iy + ih * .55, 0, iy + ih); gr.addColorStop(0, 'rgba(8,6,10,0)'); gr.addColorStop(1, 'rgba(8,6,10,.85)'); g.fillStyle = gr; g.fillRect(ix, iy, iw, ih);
  gr = g.createRadialGradient(ix + iw / 2, iy + ih * .35, iw * .3, ix + iw / 2, iy + ih * .4, iw * .9); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = gr; g.fillRect(ix, iy, iw, ih);
  if (team === 1) { g.fillStyle = 'rgba(120,10,20,.12)'; g.fillRect(ix, iy, iw, ih); }
  g.restore();
  archPath(g, ix, iy, iw, ih); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.5; g.stroke();
  // nameplate
  const py = fy + fh - 26, ph = 36;
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6;
  g.beginPath(); g.moveTo(4, py); g.lineTo(TOKW - 4, py); g.lineTo(TOKW - 14, py + ph / 2); g.lineTo(TOKW - 4, py + ph); g.lineTo(4, py + ph); g.lineTo(14, py + ph / 2); g.closePath();
  gr = g.createLinearGradient(0, py, 0, py + ph); gr.addColorStop(0, team ? '#3a1216' : '#1a1622'); gr.addColorStop(1, team ? '#1c0709' : '#0b0a10'); g.fillStyle = gr; g.fill(); g.restore();
  g.strokeStyle = M[2]; g.lineWidth = 2; g.stroke();
  g.fillStyle = M[3]; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 23; const nm = d.short.toUpperCase(); g.font = `700 ${fs}px Cinzel, serif`; while (g.measureText(nm).width > TOKW - 40 && fs > 12) { fs--; g.font = `700 ${fs}px Cinzel, serif`; }
  g.fillText(nm, TOKW / 2, py + ph / 2 + 1);
  // keystone medallion
  const mx = TOKW / 2, my = fy + 2;
  g.beginPath(); g.arc(mx, my, 21, 0, TAU); gr = g.createLinearGradient(mx - 21, my - 21, mx + 21, my + 21); gr.addColorStop(0, M[3]); gr.addColorStop(.5, M[1]); gr.addColorStop(1, M[0]); g.fillStyle = gr; g.fill();
  g.beginPath(); g.arc(mx, my, 16, 0, TAU); g.fillStyle = '#0d0b12'; g.fill();
  drawEmblem(g, F.emb, mx, my, 10.5, F.col);
  // star pips under the plate
  const sy = py + ph + 9;
  for (let i = 0; i < star; i++) { const sx = TOKW / 2 + (i - (star - 1) / 2) * 22; g.save(); g.translate(sx, sy); g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? 4 : 9; g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = M[3]; g.strokeStyle = M[0]; g.lineWidth = 1.5; g.fill(); g.stroke(); g.restore(); }
  return c;
}
function whiteOf(c) { let w = TOKW_.get(c); if (w) return w; const [wc, g] = mkc(c.width, c.height); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff8ea'; g.fillRect(0, 0, c.width, c.height); TOKW_.set(c, wc); return wc; }
const SIL = new Map();
function silOf(c, col) { const k = col; let m = SIL.get(c); if (!m) { m = {}; SIL.set(c, m); } if (m[k]) return m[k]; const [wc, g] = mkc(c.width, c.height); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); return m[k] = wc; }

// ---------------------------------------------------------------- arena
// backdrop painting (graded), dais floor (mode-7 strips), columns and braziers
const FLOORS = {marble: {face: '#9a8f80', faceD: '#4a4238', col: '#e8e0d0', fog: '#2a2430'}, obsidian: {face: '#2a2630', faceD: '#0c0b10', col: '#3a3440', fog: '#0c0a12'},
  porphyry: {face: '#6a2026', faceD: '#24080c', col: '#8a3036', fog: '#1a0a0c'}, jade: {face: '#2e6a56', faceD: '#0e2a22', col: '#3e8a70', fog: '#0a1a16'},
  lapis: {face: '#25346e', faceD: '#0a1030', col: '#34489a', fog: '#080c20'}};
const BRAZ = [[-3.82, .28 - FLOORZ], [3.82, .28 - FLOORZ], [-3.82, FLOORZ - .28], [3.82, FLOORZ - .28]]; // on the dais corners
async function prepArena(m) {
  // the arena's painted backdrop and floor arrive with it, so the room does not change under the player a moment later
  const aid = typeof arenaOf === 'function' ? arenaOf(m).id : null, lay = aid ? ['far', 'farp', 'floor'].map(l => assetAsync(AID.arenaLayer(aid, l))) : [];
  await Promise.all([imgAsync('fl_' + m.floor, `art/f/floor_${m.floor}.webp`), imgAsync('bn_' + m.floor, `art/f/bench_${m.floor}.webp`), imgAsync('sp_' + m.art, splashURL(m.art)), ...lay]);
}
function buildArena(m, keep) {
  const A = keep && R.arena && R.arena.m === m ? R.arena : {m, t0: R.t};
  A.m = m; A.light = m.light; R.arena = A;
  const W = R.W, H = R.H, dpr = R.dpr;
  // backdrop
  const [bc, bg] = mkc(W * dpr * 1.08, H * dpr * 1.08); bg.scale(dpr * 1.08, dpr * 1.08);
  bg.fillStyle = '#07060a'; bg.fillRect(0, 0, W, H);
  const sp = IMG['sp_' + m.art], meta = ART_META[m.art];
  const painted = typeof arenaBuild === 'function' && arenaBuild(A, m); // a bespoke or painted arena replaces the splash backdrop
  if (sp && !painted) {
    const s = Math.max(W / sp.width, H * 1.05 / sp.height) * 1.02; const w = sp.width * s, h = sp.height * s;
    let x = W * .5 - meta.fx * w, y = H * .13 - meta.fy * h; x = clamp(x, W - w, 0); y = clamp(y, H - h, 0);
    // soft focus: draw small then large
    const [tc, tg] = mkc(w / 5, h / 5); tg.drawImage(sp, 0, 0, w / 5, h / 5);
    bg.globalAlpha = 1; bg.imageSmoothingQuality = 'high'; bg.drawImage(tc, x, y, w, h);
    bg.globalAlpha = .55; bg.drawImage(sp, x, y, w, h); bg.globalAlpha = 1;
  }
  // grade: darken toward the floor, tint with the motion's light, vignette
  let gr = bg.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(6,5,10,.18)'); gr.addColorStop(.45, 'rgba(6,5,10,.5)'); gr.addColorStop(1, 'rgba(4,3,6,.92)'); bg.fillStyle = gr; bg.fillRect(0, 0, W, H);
  bg.globalCompositeOperation = 'soft-light'; bg.fillStyle = rgba(m.light, .35); bg.fillRect(0, 0, W, H); bg.globalCompositeOperation = 'source-over';
  gr = bg.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .2, W / 2, H * .5, Math.max(W, H) * .78); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.75)'); bg.fillStyle = gr; bg.fillRect(0, 0, W, H);
  if (!painted) { A.bg = bc; A.arch = null; }
  // world layer (base coords)
  const cs = clamp(Math.sqrt(7e6 / (W * H * dpr * dpr)), 1, 1.4); A.cs = cs; const [fc, fg] = mkc(W * dpr * cs, H * dpr * cs); fg.scale(dpr * cs, dpr * cs);
  const FL = A.FL || FLOORS[m.floor];
  // shadow pit under the dais
  const pc = proj(0, -.5, .5); const bes = A.ar && (A.ar.bespoke || A.painted); gr = fg.createRadialGradient(pc[0], pc[1], 0, pc[0], pc[1], pc[2] * (bes ? 5.2 : 7.5)); gr.addColorStop(0, rgba(FL.fog, bes ? .8 : .95)); gr.addColorStop(.6, rgba(FL.fog, bes ? .35 : .7)); gr.addColorStop(1, rgba(FL.fog, 0)); fg.fillStyle = gr; fg.fillRect(0, 0, W, H);
  if (!(A.ar && (A.ar.bespoke || A.painted))) drawColumns(fg, m, FL);
  // dais top
  const tex = A.floorTex || IMG['fl_' + m.floor], btex = A.benchTex || IMG['bn_' + m.floor];
  if (tex) mode7(fg, tex.height === FLOOR_TH ? tex : fitFloorTex(tex), -4.1, 4.1, -FLOORZ, FLOORZ, 0, dpr * cs);
  // lighting: pool of light on the centre, falling away to the edges
  { const c = proj(0, 0, .2); const r = c[2] * 6.2; fg.save(); const Q = [[-4.1, 0, -FLOORZ], [4.1, 0, -FLOORZ], [4.1, 0, FLOORZ], [-4.1, 0, FLOORZ]].map(p => proj(...p)); fg.beginPath(); Q.forEach((p, i) => fg[i ? 'lineTo' : 'moveTo'](p[0], p[1])); fg.closePath(); fg.clip(); fg.globalCompositeOperation = 'multiply'; fg.translate(c[0], c[1]); fg.scale(1, .62 * FLOORZ / 3.5); // the pool reaches as far down the deeper floor as it did down the six-row one
    const lg = fg.createRadialGradient(0, 0, r * .15, 0, 0, r); const dim = m.floor === 'marble' ? '#4a4252' : '#706678'; lg.addColorStop(0, m.floor === 'marble' ? '#cfc4b8' : '#f4f0ec'); lg.addColorStop(.55, mixc('#ffffff', dim, .45)); lg.addColorStop(1, dim);
    fg.fillStyle = lg; fg.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 3.2); fg.restore(); }
  // front face of dais
  quad(fg, [[-4.1, 0, FLOORZ], [4.1, 0, FLOORZ], [4.1, BENCHY, FLOORZ], [-4.1, BENCHY, FLOORZ]], FL.face, FL.faceD, true);
  // bench ledge + front face
  const BZ1 = FLOORZ + 1.3; // the bench ledge runs from the dais edge to here
  if (btex) mode7(fg, btex, -4.9, 4.9, FLOORZ, BZ1, BENCHY, dpr * cs);
  quad(fg, [[-4.9, BENCHY, BZ1], [4.9, BENCHY, BZ1], [4.9, -.85, BZ1], [-4.9, -.85, BZ1]], FL.face, FL.faceD, true);
  // inlay edges
  for (const [a, b, col] of [[[-4.1, 0, FLOORZ], [4.1, 0, FLOORZ], 'rgba(255,240,210,.55)'], [[-4.9, BENCHY, BZ1], [4.9, BENCHY, BZ1], 'rgba(255,240,210,.4)']]) { const p = proj(...a), q = proj(...b); fg.strokeStyle = col; fg.lineWidth = 1.4; fg.beginPath(); fg.moveTo(p[0], p[1]); fg.lineTo(q[0], q[1]); fg.stroke(); }
  // contact shadow along the base of the faces
  const fb = proj(0, -.85, BZ1); gr = fg.createLinearGradient(0, fb[1], 0, fb[1] + fb[2] * .8); gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); fg.fillStyle = gr; fg.fillRect(0, fb[1], W, fb[2] * .8);
  for (const b of BRAZ) drawBrazier(fg, b[0], b[1]);
  A.floor = fc;
  // tile quads for hit-testing and highlights
  A.tiles = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) A.tiles.push({c, r, q: [proj(cellX(c) - .5, 0, cellZ(r) - .5), proj(cellX(c) + .5, 0, cellZ(r) - .5), proj(cellX(c) + .5, 0, cellZ(r) + .5), proj(cellX(c) - .5, 0, cellZ(r) + .5)]});
  A.bench = []; for (let i = 0; i < BENCHN; i++) A.bench.push({i, q: [proj(benchX(i) - .44, BENCHY, BENCHZ - .44), proj(benchX(i) + .44, BENCHY, BENCHZ - .44), proj(benchX(i) + .44, BENCHY, BENCHZ + .44), proj(benchX(i) - .44, BENCHY, BENCHZ + .44)]});
  initWeather(m);
  return A;
}
// Floor textures are laid out at 160 px per world unit: COLS × ROWS slabs inside a border of 96 px at the sides and
// 80 px (half a tile) at the far and near ends, so mode7 maps the texture's height onto the dais from −FLOORZ to FLOORZ.
// The painted art/f/floor_*.webp were drawn for a floor of six rows; fitFloorTex lengthens such a texture to this grid
// by repeating whole slab bands (each half keeps its outer row, its row at the midline and the midline itself, and its
// inner row is repeated), so the painted joints still land on the grid and the medallion stays whole at the centre.
const FLOOR_U = 160, FLOOR_Y0 = 80, FLOOR_TH = ROWS * FLOOR_U + 2 * FLOOR_Y0, FLOORFIT = new WeakMap();
function floorRowMap(rows, srcRows) { const h = rows / 2, sh = srcRows / 2; return r => { const far = r < h, k = far ? r : rows - 1 - r; // k: 0 at the outer row, h − 1 at the midline
  const s = k === 0 ? 0 : k === h - 1 ? sh - 1 : clamp(Math.round(1 + (k - 1) * (sh - 3) / Math.max(1, h - 3)), 1, Math.max(1, sh - 2)); return far ? s : srcRows - 1 - s; }; }
function fitFloorTex(tex) {
  let out = FLOORFIT.get(tex); if (out) return out;
  const U = FLOOR_U * tex.width / (COLS * FLOOR_U + 192), Y0 = FLOOR_Y0 * U / FLOOR_U, srcRows = Math.round((tex.height - 2 * Y0) / U);
  const [c, g] = mkc(tex.width, Math.round(FLOOR_TH * U / FLOOR_U));
  if (srcRows >= 2 && srcRows % 2 === 0 && Math.abs(srcRows * U + 2 * Y0 - tex.height) < 2) { const map = floorRowMap(ROWS, srcRows);
    g.drawImage(tex, 0, 0, tex.width, Y0, 0, 0, tex.width, Y0); // far border
    const X0 = (tex.width - COLS * U) / 2;
    for (let r = 0; r < ROWS; r++) { const sy = Y0 + map(r) * U, dy = Y0 + r * U; g.drawImage(tex, 0, sy, tex.width, U, 0, dy, tex.width, U);
      // a repeated band takes its slabs three columns along, so the same veins do not sit side by side
      if (r && map(r) === map(r - 1)) for (let cl = 0; cl < COLS; cl++) g.drawImage(tex, X0 + (cl + 3) % COLS * U, sy, U, U, X0 + cl * U, dy, U, U); }
    g.drawImage(tex, 0, tex.height - Y0, tex.width, Y0, 0, Y0 + ROWS * U, tex.width, Y0); } // near border
  else g.drawImage(tex, 0, 0, c.width, c.height); // an unknown layout: stretched
  FLOORFIT.set(tex, c); return c;
}
function mode7(g, tex, X0, X1, Z0, Z1, h, dpr) {
  const top = proj(0, h, Z0)[1], bot = proj(0, h, Z1)[1];
  const step = 1 / dpr;
  for (let y = Math.floor(top * dpr) / dpr; y < bot; y += step) {
    const zA = unproj(CAM.cx, y, h)[2], zB = unproj(CAM.cx, y + step, h)[2];
    if (zB < Z0 || zA > Z1) continue;
    const z = (zA + zB) / 2; const L = proj(X0, h, z), Rr = proj(X1, h, z);
    const vA = (clamp(zA, Z0, Z1) - Z0) / (Z1 - Z0) * tex.height, vB = (clamp(zB, Z0, Z1) - Z0) / (Z1 - Z0) * tex.height;
    g.drawImage(tex, 0, vA, tex.width, Math.max(.5, vB - vA), L[0], y, Rr[0] - L[0], step + .35 / dpr);
  }
}
function quad(g, pts, c1, c2, molding) {
  const P = pts.map(p => proj(...p)); g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath();
  const gr = g.createLinearGradient(0, P[0][1], 0, P[3][1]); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fill();
  if (molding) { const y1 = lerp(P[0][1], P[3][1], .28); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(P[0][0], y1); g.lineTo(P[1][0], y1); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(P[0][0], y1 + 1.5); g.lineTo(P[1][0], y1 + 1.5); g.stroke(); }
}
function drawColumns(g, m, FL) {
  const chinese = m.floor === 'jade';
  for (const sx of [-1, 1]) { const x = sx * 4.85, z = -.55 - FLOORZ, rad = .46;
    const b = proj(x, -2.4, z), t = proj(x, 16, z); const rb = rad * b[2], rt = rad * t[2];
    const base = chinese ? '#8a2018' : mixc(FL.col, '#d8ccb8', .35), lit = lighten(base, .45), mid = base, dk = darken(base, .82);
    const gr = g.createLinearGradient(b[0] - rb, 0, b[0] + rb, 0); const hl = sx < 0 ? .68 : .32;
    gr.addColorStop(0, dk); gr.addColorStop(hl - .22, mid); gr.addColorStop(hl, lit); gr.addColorStop(hl + .06, lighten(base, .6)); gr.addColorStop(hl + .2, mid); gr.addColorStop(1, darken(base, .9));
    g.beginPath(); g.moveTo(b[0] - rb, b[1]); g.lineTo(t[0] - rt, t[1]); g.lineTo(t[0] + rt, t[1]); g.lineTo(b[0] + rb, b[1]); g.closePath(); g.fillStyle = gr; g.fill();
    if (!chinese) { for (let i = -9; i <= 9; i++) { const f = Math.sin(i / 10 * Math.PI / 2); const shade = (f * (sx < 0 ? 1 : -1) + 1) / 2; g.strokeStyle = `rgba(0,0,0,${.12 + .22 * (1 - shade)})`; g.lineWidth = Math.max(1, rb * .05); g.beginPath(); g.moveTo(b[0] + f * rb, b[1]); g.lineTo(t[0] + f * rt, t[1]); g.stroke();
        g.strokeStyle = `rgba(255,255,255,${.04 + .1 * shade})`; g.lineWidth = 1; g.beginPath(); g.moveTo(b[0] + f * rb + 1.5, b[1]); g.lineTo(t[0] + f * rt + 1, t[1]); g.stroke(); } }
    else { for (const yy of [1.2, 3.6, 6]) { const a = proj(x, yy, z); g.fillStyle = '#e0b050'; g.fillRect(a[0] - rad * a[2], a[1] - 3, rad * a[2] * 2, 6); } }
    // brazier warmth on the shaft and cool sky light
    const wl = proj(x, 1.1, z); const wg = g.createRadialGradient(wl[0] - sx * rb * .4, wl[1], 0, wl[0], wl[1], rb * 3.2); wg.addColorStop(0, 'rgba(255,170,90,.32)'); wg.addColorStop(1, 'rgba(255,170,90,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = wg; g.fillRect(wl[0] - rb * 3.2, wl[1] - rb * 3.2, rb * 6.4, rb * 6.4); g.globalCompositeOperation = 'source-over';
    // atmospheric fade into the pit
    const top = proj(x, .6, z); const fg2 = g.createLinearGradient(0, top[1], 0, b[1]); fg2.addColorStop(0, rgba(FL.fog, 0)); fg2.addColorStop(1, rgba(FL.fog, 1)); g.fillStyle = fg2; g.fillRect(b[0] - rb - 6, top[1], rb * 2 + 12, b[1] - top[1] + 2);
  }
}
function drawBrazier(g, x, z) {
  const base = proj(x, 0, z), top = proj(x, .82, z), k = base[2];
  g.strokeStyle = '#2a1a0e'; g.lineWidth = Math.max(1.5, k * .045);
  for (const dx of [-.16, 0, .16]) { const a = proj(x + dx, 0, z + (dx ? .06 : -.1)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(top[0] + dx * k * .25, top[1] + k * .1); g.stroke(); }
  const bw = .26 * k; const gr = g.createLinearGradient(top[0] - bw, 0, top[0] + bw, 0); gr.addColorStop(0, '#4a2a12'); gr.addColorStop(.4, '#c08848'); gr.addColorStop(1, '#3a200e');
  g.beginPath(); g.ellipse(top[0], top[1], bw, bw * .32, 0, 0, Math.PI); g.lineTo(top[0] - bw, top[1]); g.fillStyle = gr; g.fill();
  g.beginPath(); g.moveTo(top[0] - bw, top[1]); g.quadraticCurveTo(top[0], top[1] + bw * 1.1, top[0] + bw, top[1]); g.fill();
  g.beginPath(); g.ellipse(top[0], top[1], bw, bw * .3, 0, 0, TAU); g.fillStyle = '#1a0c06'; g.fill(); g.strokeStyle = '#e0a860'; g.lineWidth = 1; g.stroke();
}
