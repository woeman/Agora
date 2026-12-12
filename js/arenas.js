'use strict';
// =====================================================================
// ARENAS — every motion is argued in a place. An arena is painted in three
// depths around the dais:
//   far   screen space, slow parallax: sky, colossi, distant silhouettes   (A.bg)
//   mid   world-anchored to the dais: walls, gates, thrones, banners        (A.arch, drawn with the world transform)
//   near  screen-space overlay at the frame edges: chains, drapery, rain    (drawn each frame by arena.front)
// plus animated passes (lightning, cloth, light shafts) and reactions to
// abilities (arenaEvent). Each layer first asks the asset registry for a
// painted file (assets/manifest.json: arena.<id>.<layer>) and paints a
// procedural version when there is none. Tactical clarity rule: nothing
// animated is drawn over the 7×8 floor except light that keeps its contrast.
// =====================================================================

const ARENAS = {
  state: {id: 'citadel', name: 'The Citadel of Leviathan', sub: 'Sovereignty · Authority · The State', bespoke: true,
    pal: {sky0: '#06080d', sky1: '#141b27', sky2: '#2b3240', stone: '#3a3d44', stoneD: '#15161b', accent: '#c8283a', gold: '#d8a84a', glow: '#ff6a3a', fog: '#0b0e14'}},
  god: {id: 'cathedral', name: 'The Cathedral of Eternity', sub: 'Faith · Metaphysics · The Eternal', bespoke: true,
    pal: {sky0: '#07060b', sky1: '#151020', sky2: '#2a2030', stone: '#6a6070', stoneD: '#1a1620', accent: '#3a6ad8', gold: '#ffd890', glow: '#ffe8b0', fog: '#100c16'}},
  // the rest: named and coloured now, painted as procedural vignettes over the existing splash backdrops
  markets: {id: 'exchange', name: 'The Gilded Exchange', sub: 'Markets · Labour · Value', pal: {accent: '#e0b040', fog: '#140e06'}},
  certainty: {id: 'labyrinth', name: 'The Labyrinth of Reason', sub: 'Certainty · Doubt · Proof', pal: {accent: '#8fa8ff', fog: '#080c1c'}},
  reason: {id: 'academy', name: 'The Academy of the Senses', sub: 'Reason · Experience · Knowledge', pal: {accent: '#ffcf90', fog: '#140a08'}},
  pleasure: {id: 'garden', name: 'The Garden of Epicurus', sub: 'Pleasure · Virtue · The Good Life', pal: {accent: '#ffb070', fog: '#140c08'}},
  death: {id: 'oblivion', name: 'The Shores of Oblivion', sub: 'Death · Memory · What Remains', pal: {accent: '#b8c8e8', fog: '#06080c'}},
  freewill: {id: 'orrery', name: 'The Clockwork Orrery', sub: 'Freedom · Necessity · Cause', pal: {accent: '#a8b8ff', fog: '#080a18'}},
  nature: {id: 'wilds', name: 'The State of Nature', sub: 'Human Nature · Society · Innocence', pal: {accent: '#c8e0a0', fog: '#0a0e08'}},
  history: {id: 'forge', name: 'The Forge of Ages', sub: 'History · Progress · Recurrence', pal: {accent: '#ff9a50', fog: '#140806'}},
  morality: {id: 'tribunal', name: 'The Tribunal of Conscience', sub: 'Duty · Value · Judgement', pal: {accent: '#fff0c8', fog: '#100e0a'}},
  self: {id: 'mirrors', name: 'The Hall of Mirrors', sub: 'Self · Soul · Illusion', pal: {accent: '#ffd890', fog: '#0c0a06'}},
  image: {id: 'mirrors', name: 'The Hall of Simulacra', sub: 'Image · Reality · Copy', pal: {accent: '#ffb8f0', fog: '#0c0a10'}},
  desire: {id: 'wheel', name: 'The Burning Wheel', sub: 'Desire · Suffering · Will', pal: {accent: '#d0a0ff', fog: '#0c0612'}},
};
const arenaOf = m => ARENAS[m.id] || {id: m.id, name: m.q, sub: '', pal: {accent: m.light, fog: '#0a0810'}};

// ---------------------------------------------------------------- shared painting helpers
// tileable value noise, grey 0..255 in the red channel; small and scaled up (cheap, soft)
const NOISE = {};
function noiseTex(n = 128, oct = 4, seed = 1) {
  const key = n + ':' + oct + ':' + seed; if (NOISE[key]) return NOISE[key];
  const r = srng(seed), [c, g] = mkc(n, n), im = g.createImageData(n, n), D = im.data, acc = new Float32Array(n * n);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) { const f = 4 << o, grid = []; for (let i = 0; i < f * f; i++) grid.push(r());
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const gx = x / n * f, gy = y / n * f, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const v = (a, b) => grid[(b % f) * f + (a % f)]; const top = lerp(v(x0, y0), v(x0 + 1, y0), sx), bot = lerp(v(x0, y0 + 1), v(x0 + 1, y0 + 1), sx); acc[y * n + x] += lerp(top, bot, sy) * amp; }
    tot += amp; amp *= .5; }
  for (let i = 0; i < n * n; i++) { const v = acc[i] / tot * 255; D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = v; D[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); NOISE[key] = c; return c;
}
// cloud sprite: noise thresholded into soft masses, lit from above
function cloudTex(w, h, seed, col, lit) {
  const n = noiseTex(128, 5, seed); const [c, g] = mkc(w, h); const [t, tg] = mkc(128, 64);
  tg.drawImage(n, 0, 0, 128, 128, 0, 0, 128, 64); const im = tg.getImageData(0, 0, 128, 64), D = im.data; const [cr, cg, cb] = hex2rgb(col), [lr, lg, lb] = hex2rgb(lit);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4; const fall = Math.sin(y / 64 * Math.PI) * (1 - Math.abs(x / 128 - .5) * .6); const v = D[i] / 255 * fall;
    const a = clamp((v - .28) / .3, 0, 1); const li = clamp((v - .45) / .3, 0, 1) * (1 - y / 64);
    D[i] = lerp(cr, lr, li); D[i + 1] = lerp(cg, lg, li); D[i + 2] = lerp(cb, lb, li); D[i + 3] = a * 235; }
  tg.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, w, h); return c;
}
// stone: fill the current path with a base colour, then noise and mortar courses in multiply
function stoneFill(g, base, seed, scale = 1, courses = 0, box) {
  g.save(); g.clip(); g.fillStyle = base; g.fillRect(box[0], box[1], box[2], box[3]);
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = .55; const n = noiseTex(128, 5, seed); const s = 260 * scale;
  for (let x = box[0]; x < box[0] + box[2]; x += s) for (let y = box[1]; y < box[1] + box[3]; y += s) g.drawImage(n, x, y, s, s);
  g.globalAlpha = 1;
  if (courses > 0) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; for (let y = box[1]; y < box[1] + box[3]; y += courses) { g.beginPath(); g.moveTo(box[0], y); g.lineTo(box[0] + box[2], y); g.stroke();
      const off = ((y / courses) % 2) * courses; for (let x = box[0] + off; x < box[0] + box[2]; x += courses * 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + courses); g.stroke(); } } }
  g.restore();
}
function poly(g, pts) { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); }
function vgrad(g, y0, y1, stops) { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([t, c]) => gr.addColorStop(t, c)); return gr; }

// ---------------------------------------------------------------- building an arena
// ---------------------------------------------------------------- the look of each painted arena
// trim: the metal of the floor's border, grid and inlays; inlay: the dark stone set between them; motif: the border's
// pattern; emb: the floor's centre medallion (drawEmblem); glow: how the painting's light sources behave
// (fire flickers, candle wavers, sun shimmers, cold pulses slowly, storm flashes with the lightning);
// fog: a drifting haze in the corners; rays: shafts of light from above; sparks: embers rising from the fires.
const ARENA_LOOK = {
  citadel: {trim: '#c9a24a', inlay: '#5a1018', motif: 'chain', emb: 'crown', glow: 'storm', fog: '#1c2432', sparks: 1},
  cathedral: {trim: '#d9b25e', inlay: '#1e3a86', motif: 'quatrefoil', emb: 'radiant', glow: 'candle', rays: 1},
  exchange: {trim: '#e6b84a', inlay: '#2a0e0c', motif: 'coin', emb: 'coins', glow: 'candle', rays: 1},
  labyrinth: {trim: '#9ab4ff', inlay: '#081034', motif: 'meander', emb: 'geometry', glow: 'cold', fog: '#1a2650'},
  academy: {trim: '#ecc98c', inlay: '#3a1a10', motif: 'meander', emb: 'column', glow: 'sun', rays: 1},
  garden: {trim: '#e8d09a', inlay: '#4e6a34', motif: 'vine', emb: 'laurel', glow: 'sun', rays: 1},
  oblivion: {trim: '#b4c2d6', inlay: '#0e131a', motif: 'wave', emb: 'infinity', glow: 'cold', fog: '#465262'},
  orrery: {trim: '#d8aa54', inlay: '#0c1644', motif: 'gear', emb: 'atom', glow: 'candle'},
  wilds: {trim: '#a89660', inlay: '#22301a', motif: 'vine', emb: 'spiral', glow: 'sun', fog: '#2e3e2e', rays: 1},
  forge: {trim: '#d0844a', inlay: '#1c0e08', motif: 'rivet', emb: 'star', glow: 'fire', sparks: 1, heat: 1},
  tribunal: {trim: '#dcbc6c', inlay: '#1c2436', motif: 'meander', emb: 'lantern', glow: 'sun', rays: 1},
  mirrors: {trim: '#e8c474', inlay: '#140e06', motif: 'bead', emb: 'yinyang', glow: 'candle', glints: 1},
  wheel: {trim: '#d8a84a', inlay: '#24102e', motif: 'lotus', emb: 'spiral', glow: 'fire', fog: '#3a2052', sparks: 1},
};
// called from buildArena: returns true if it painted A.bg itself
function arenaBuild(A, m) {
  const ar = arenaOf(m); A.ar = ar; A.fx = {flash: 0, dim: 0, tint: null, tintT: 0, bolts: [], next: 3 + Math.random() * 4, stir: 0};
  const W = R.W, H = R.H, dpr = R.dpr, tall = H > W * 1.15;
  // painted files win over procedural layers; a phone held upright gets the tall painting when there is one
  const far = (tall && assetImg(AID.arenaLayer(ar.id, 'farp'))) || assetImg(AID.arenaLayer(ar.id, 'far')), mid = assetImg(AID.arenaLayer(ar.id, 'mid')), near = assetImg(AID.arenaLayer(ar.id, 'near'));
  A.near = near || null; A.painted = !!far; A.look = ARENA_LOOK[ar.id] || null; A.FL = null; A.glowPts = null; A.fogTex = null;
  const ftex = A.look && arenaFloorTex(ar.id); if (ftex) { A.floorTex = ftex.floor; A.benchTex = ftex.bench; A.FL = ftex.FL; } else { A.floorTex = A.benchTex = null; }
  if (!ar.bespoke && !far) return false;
  const [bc, bg] = mkc(W * dpr * 1.08, H * dpr * 1.08); bg.scale(dpr * 1.08, dpr * 1.08);
  if (far) { const s = Math.max(W / far.width, H / far.height), fw = far.width * s, fh = far.height * s, fx = (W - fw) / 2, fy = (H - fh) / 2; bg.imageSmoothingQuality = 'high'; bg.drawImage(far, fx, fy, fw, fh);
    paintedGrade(bg, W, H, m);
    // the painting's own light sources, mapped to the screen (the backdrop is drawn 8% oversize, offset by the parallax)
    const pts = typeof ARENA_GLOW !== 'undefined' && ARENA_GLOW[ar.id] && ARENA_GLOW[ar.id][far === assetImg(AID.arenaLayer(ar.id, 'farp')) ? 'farp' : 'far'];
    if (pts) A.glowPts = pts.map(([x, y, r, col, k], i) => ({x: -W * .04 + 1.08 * (fx + x * fw), y: -H * .04 + 1.08 * (fy + y * fh), r: Math.max(3, 1.08 * r * fw), col, k, ph: i * 2.39, warm: hex2rgb(col)[0] > hex2rgb(col)[2] + 20}));
    if (A.look && A.look.fog && Q() !== QUALITY.low) A.fogTex = cloudTex(Math.min(900, W * .8), Math.min(380, H * .4), 7 + ar.id.length, A.look.fog, lighten(A.look.fog, .35)); }
  else if (ar.id === 'citadel') paintCitadelFar(bg, W, H, ar.pal, A);
  else if (ar.id === 'cathedral') paintCathedralFar(bg, W, H, ar.pal, A);
  A.bg = bc;
  // the mid layer is drawn in base (world) coordinates with a generous margin, because the view zooms and pans
  // (a painted backdrop already shows the architecture, so the procedural walls and thrones stand down)
  if (far && !mid) { A.arch = null; return true; }
  const M = A.archM = {x: -W * .35, y: -H * .6, w: W * 1.7, h: H * 1.75}; const cs = clamp(Math.sqrt(5e6 / (M.w * M.h * dpr * dpr)), .5, 1);
  const [ac, ag] = mkc(M.w * dpr * cs, M.h * dpr * cs); ag.scale(dpr * cs, dpr * cs); ag.translate(-M.x, -M.y);
  if (mid) { const s = Math.max(M.w / mid.width, M.h / mid.height); ag.drawImage(mid, M.x, M.y, mid.width * s, mid.height * s); }
  else if (ar.id === 'citadel') paintCitadelMid(ag, ar.pal, A);
  else if (ar.id === 'cathedral') paintCathedralMid(ag, ar.pal, A);
  A.arch = ac;
  return true;
}
// a painted backdrop is graded so the floor reads first: a soft vignette, the motion's light, and a shade where the dais stands
function paintedGrade(g, W, H, m) {
  let gr = g.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .3, W / 2, H * .5, Math.max(W, H) * .8); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'soft-light'; g.fillStyle = rgba(m.light, .18); g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
  const c = proj(0, 0, .6); gr = g.createRadialGradient(c[0], c[1], 0, c[0], c[1], c[2] * 6.5); gr.addColorStop(0, 'rgba(4,3,6,.55)'); gr.addColorStop(.7, 'rgba(4,3,6,.25)'); gr.addColorStop(1, 'rgba(4,3,6,0)');
  const sy = .75 * FLOORZ / 3.5; g.save(); g.translate(c[0], c[1]); g.scale(1, sy); g.translate(-c[0], -c[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H / sy); g.restore();
}

// ---------------------------------------------------------------- the arguing floor of a painted arena
// The painted material (arena.<id>.floor) is cut into the COLS × ROWS slabs at the game's exact grid, each slab from its
// own part of the stone and bevelled, with a border in the arena's motif, a metal midline and a medallion. 160 px per world
// unit, the layout render.js expects (FLOOR_TH; the six-row art/f/floor_*.webp are lengthened to it by fitFloorTex), so
// mode7 maps it unchanged. Built once per arena and kept.
const FLOOR_CACHE = {};
function arenaFloorTex(id) {
  if (FLOOR_CACHE[id]) return FLOOR_CACHE[id];
  const mat = assetImg(AID.arenaLayer(id, 'floor')), L = ARENA_LOOK[id]; if (!mat || !L) return null;
  const U = FLOOR_U, X0 = 96, Y0 = FLOOR_Y0, TW = COLS * U + 2 * X0, TH = ROWS * U + 2 * Y0, r = srng(id.length * 131 + id.charCodeAt(0));
  // the material's own colour, for the dais faces
  const [ac, ag] = mkc(8, 8); ag.drawImage(mat, 0, 0, 8, 8); const px = ag.getImageData(0, 0, 8, 8).data; let cr = 0, cg = 0, cb = 0; for (let i = 0; i < 256; i += 4) { cr += px[i]; cg += px[i + 1]; cb += px[i + 2]; }
  const avg = rgb2hex(cr / 64, cg / 64, cb / 64), lum = (cr * .3 + cg * .59 + cb * .11) / 64 / 255;
  const [c, g] = mkc(TW, TH); const trim = L.trim, inlay = L.inlay;
  // border: the stone darkened and steeped in the inlay colour
  g.drawImage(mat, 0, 0, TW, TH); g.globalCompositeOperation = 'multiply'; g.fillStyle = mixc(inlay, '#000000', .2); g.globalAlpha = .82; g.fillRect(0, 0, TW, TH); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  floorMotif(g, L.motif, trim, TW, TH, X0, Y0);
  // slabs
  for (let rw = 0; rw < ROWS; rw++) for (let cl = 0; cl < COLS; cl++) {
    const x = X0 + cl * U, y = Y0 + rw * U, sz = mat.width * (.28 + r() * .1), sx = r() * (mat.width - sz), sy = r() * (mat.height - sz), rot = Math.floor(r() * 4);
    g.save(); g.beginPath(); g.rect(x, y, U, U); g.clip(); g.translate(x + U / 2, y + U / 2); g.rotate(rot * Math.PI / 2); g.drawImage(mat, sx, sy, sz, sz, -U / 2, -U / 2, U, U); g.restore();
    const v = (r() - .5) * .14; g.fillStyle = v > 0 ? `rgba(255,248,235,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(x, y, U, U);
    // bevel: light from the far left, shade toward the viewer
    let gr = g.createLinearGradient(x, y, x, y + 7); gr.addColorStop(0, 'rgba(255,250,240,.22)'); gr.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = gr; g.fillRect(x, y, U, 7);
    gr = g.createLinearGradient(x, y, x + 6, y); gr.addColorStop(0, 'rgba(255,250,240,.14)'); gr.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = gr; g.fillRect(x, y, 6, U);
    gr = g.createLinearGradient(x, y + U - 9, x, y + U); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.38)'); g.fillStyle = gr; g.fillRect(x, y + U - 9, U, 9);
    gr = g.createLinearGradient(x + U - 7, y, x + U, y); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = gr; g.fillRect(x + U - 7, y, 7, U);
  }
  // very pale stone is toned down a little, so pale robes still stand out against it
  if (lum > .68) { g.globalCompositeOperation = 'multiply'; g.fillStyle = mixc('#ffffff', '#8a8070', (lum - .68) * 1.6); g.fillRect(X0, Y0, COLS * U, ROWS * U); g.globalCompositeOperation = 'source-over'; }
  // joints between the slabs, with a hairline of metal in each
  g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= COLS; i++) { g.moveTo(X0 + i * U, Y0); g.lineTo(X0 + i * U, Y0 + ROWS * U); } for (let i = 0; i <= ROWS; i++) { g.moveTo(X0, Y0 + i * U); g.lineTo(X0 + COLS * U, Y0 + i * U); } g.stroke();
  g.strokeStyle = rgba(trim, lum > .55 ? .55 : .32); g.lineWidth = 1; g.stroke();
  // the midline between the two halves, and the medallion at its centre
  const my = Y0 + HALF * U; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(X0, my - 4, COLS * U, 9); metalLine(g, X0, my, X0 + COLS * U, my, trim, 4);
  const mx = X0 + COLS / 2 * U, mr = 46; g.beginPath(); g.arc(mx, my, mr + 6, 0, TAU); g.fillStyle = 'rgba(0,0,0,.6)'; g.fill(); g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fillStyle = inlay; g.fill();
  metalRing(g, mx, my, mr, trim, 4); metalRing(g, mx, my, mr - 9, trim, 1.5); drawEmblem(g, L.emb, mx, my, mr * .5, trim);
  // the field fades a little toward its edges, as if the light falls off
  const gr = g.createRadialGradient(TW / 2, TH / 2, TH * .25, TW / 2, TH / 2, TW * .62); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = gr; g.fillRect(0, 0, TW, TH);
  // the bench: the same stone, darker, with eight recessed places
  const BW = 1568, BH = 208, [bc, bg] = mkc(BW, BH); bg.drawImage(mat, 0, mat.height * .3, mat.width, mat.height * .25, 0, 0, BW, BH); bg.globalCompositeOperation = 'multiply'; bg.fillStyle = mixc(inlay, '#505050', .5); bg.fillRect(0, 0, BW, BH); bg.globalCompositeOperation = 'source-over';
  metalLine(bg, 0, 5, BW, 5, trim, 2);
  for (let i = 0; i < BENCHN; i++) { const cx = (benchX(i) + 4.9) * U, cy = (BENCHZ - FLOORZ) * U, w = .88 * U, h = .82 * U; roundRect(bg, cx - w / 2, cy - h / 2, w, h, 12); bg.fillStyle = 'rgba(0,0,0,.4)'; bg.fill();
    const ig = bg.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); ig.addColorStop(0, 'rgba(0,0,0,.45)'); ig.addColorStop(.25, 'rgba(0,0,0,0)'); ig.addColorStop(1, 'rgba(255,240,220,.06)'); bg.fillStyle = ig; bg.fill(); bg.strokeStyle = rgba(trim, .55); bg.lineWidth = 2; bg.stroke(); }
  const face = mixc(avg, inlay, .35);
  return FLOOR_CACHE[id] = {floor: c, bench: bc, FL: {face: mixc(face, '#000000', .2), faceD: mixc(face, '#000000', .78), col: avg, fog: mixc(inlay, '#000000', .55)}};
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// a gilt line: dark under-stroke, the metal, and a bright edge
function metalLine(g, x0, y0, x1, y1, col, w) { g.lineCap = 'butt'; for (const [c, lw, dy] of [['rgba(0,0,0,.6)', w + 2, 1], [darken(col, .35), w, 0], [lighten(col, .45), Math.max(1, w * .35), -w * .2]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0 + dy); g.lineTo(x1, y1 + dy); g.stroke(); } }
function metalRing(g, x, y, rad, col, w) { for (const [c, lw, d] of [['rgba(0,0,0,.6)', w + 2, 1], [darken(col, .3), w, 0], [lighten(col, .45), Math.max(1, w * .35), -w * .2]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y + d, rad, 0, TAU); g.stroke(); } }
// the border band around the slabs: two fillets and a running pattern between them, plus corner rosettes
function floorMotif(g, motif, trim, TW, TH, X0, Y0) {
  const o = 14, i0 = 22; // outer fillet inset, band start
  const bands = [[i0, i0, TW - i0, i0, 0], [TW - i0, i0, TW - i0, TH - i0, 1], [TW - i0, TH - i0, i0, TH - i0, 0], [i0, TH - i0, i0, i0, 1]];
  // fillets
  g.lineJoin = 'miter'; for (const [inset, w] of [[o, 3], [X0 - 12, 2]]) { const iy = inset * Y0 / X0; for (const [c, lw, d] of [['rgba(0,0,0,.55)', w + 2, 1], [darken(trim, .3), w, 0], [lighten(trim, .4), 1, -.6]]) { g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(inset, iy + d, TW - inset * 2, TH - iy * 2); } }
  g.save(); g.strokeStyle = trim; g.fillStyle = trim; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
  // the band runs from (X0-12)… to … along each side: centre line of the band at bandC from the edge
  const bx = (o + X0 - 12) / 2, by = (o * Y0 / X0 + Y0 - 12 * Y0 / X0) / 2, hw = (X0 - 12 - o) / 2 - 6, hh = (Y0 - 12 * Y0 / X0 - o * Y0 / X0) / 2 - 6;
  const run = (x0, y0, x1, y1, half, f) => { const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len, step = half * 2.2, n = Math.floor(len / step); const pad = (len - n * step) / 2;
    for (let k = 0; k < n; k++) { const t = pad + (k + .5) * step; g.save(); g.translate(x0 + ux * t, y0 + uy * t); g.rotate(Math.atan2(uy, ux)); f(half, k, step); g.restore(); } };
  const sides = [[X0, by, TW - X0, by, hh], [TW - bx, Y0, TW - bx, TH - Y0, hw], [TW - X0, TH - by, X0, TH - by, hh], [bx, TH - Y0, bx, Y0, hw]];
  const pat = {
    meander: (h) => { const s = h * 1.1; g.lineWidth = Math.max(2, h * .16); g.beginPath(); g.moveTo(-s, s * .8); g.lineTo(-s, -s * .8); g.lineTo(s * .7, -s * .8); g.lineTo(s * .7, s * .4); g.lineTo(-s * .3, s * .4); g.lineTo(-s * .3, -s * .3); g.lineTo(s * .25, -s * .3); g.moveTo(s * .7, s * .8); g.lineTo(s * 1.1, s * .8); g.lineTo(-s, s * .8); g.stroke(); },
    chain: (h, k) => { g.lineWidth = Math.max(2, h * .2); g.beginPath(); if (k % 2) g.ellipse(0, 0, h * 1.25, h * .5, 0, 0, TAU); else g.ellipse(0, 0, h * 1.25, h * .22, 0, 0, TAU); g.stroke(); },
    quatrefoil: (h) => { g.lineWidth = Math.max(1.5, h * .12); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.arc(Math.cos(a) * h * .38, Math.sin(a) * h * .38, h * .38, 0, TAU); g.stroke(); } g.beginPath(); g.arc(0, 0, h * .16, 0, TAU); g.fill(); },
    coin: (h, k) => { g.lineWidth = Math.max(1.5, h * .12); g.beginPath(); g.arc(0, 0, h * .7, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, h * .45, 0, TAU); g.globalAlpha = .5; g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(h * 1.1, 0, h * .14, 0, TAU); g.fill(); },
    vine: (h, k, st) => { g.lineWidth = Math.max(1.5, h * .12); g.beginPath(); g.moveTo(-st / 2, 0); g.bezierCurveTo(-st / 4, -h * .9, st / 4, h * .9, st / 2, 0); g.stroke(); for (const s of [-1, 1]) { g.save(); g.translate(s * st * .2, -s * h * .38); g.rotate(s * .8); g.beginPath(); g.ellipse(0, 0, h * .42, h * .17, 0, 0, TAU); g.fill(); g.restore(); } },
    wave: (h, k, st) => { g.lineWidth = Math.max(1.5, h * .13); g.beginPath(); g.moveTo(-st / 2, h * .5); g.quadraticCurveTo(-st / 4, -h * .9, st * .05, -h * .2); g.arc(-st * .06, -h * .05, h * .28, -.3, Math.PI * 1.3, false); g.moveTo(st * .05, -h * .2); g.quadraticCurveTo(st * .3, h * .4, st / 2, h * .5); g.stroke(); },
    gear: (h) => { g.lineWidth = Math.max(1.5, h * .1); const R0 = h * .62; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, rr = i % 2 ? R0 : R0 * 1.28; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.stroke(); g.beginPath(); g.arc(0, 0, h * .22, 0, TAU); g.stroke(); },
    rivet: (h, k) => { g.globalAlpha = .7; g.fillRect(-h * 1.05, -h * .62, h * 2.1, h * 1.24); g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(-h * .95, -h * .52, h * 1.9, h * 1.04); g.fillStyle = trim; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.beginPath(); g.arc(sx * h * .7, sy * h * .3, h * .14, 0, TAU); g.fill(); } },
    bead: (h, k) => { g.beginPath(); if (k % 2) g.ellipse(0, 0, h * .55, h * .3, 0, 0, TAU); else g.arc(0, 0, h * .22, 0, TAU); g.fill(); },
    lotus: (h) => { g.lineWidth = Math.max(1.5, h * .11); for (const a of [-.7, 0, .7]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, h * .6); g.quadraticCurveTo(h * .42, 0, 0, -h * .75); g.quadraticCurveTo(-h * .42, 0, 0, h * .6); g.stroke(); g.restore(); } },
  };
  const f = pat[motif] || pat.meander; for (const [x0, y0, x1, y1, half] of sides) run(x0, y0, x1, y1, half, f);
  // corner rosettes
  for (const [cx, cy] of [[bx, by], [TW - bx, by], [TW - bx, TH - by], [bx, TH - by]]) { const rr = Math.min(hw, hh) + 4; g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.fillStyle = 'rgba(0,0,0,.5)'; g.fill(); metalRing(g, cx, cy, rr, trim, 2.5); g.fillStyle = trim; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.beginPath(); g.ellipse(cx + Math.cos(a) * rr * .45, cy + Math.sin(a) * rr * .45, rr * .32, rr * .12, a, 0, TAU); g.fill(); } }
  g.restore();
}

// ---------------------------------------------------------------- a painted arena comes alive (screen space, cosmetic only)
// Its light sources flicker or breathe, fires throw sparks, haze drifts through the corners, and the citadel's lightning
// lights the whole painting. All of it is a handful of sprites per frame; Low quality keeps only the glows.
function paintedAmb(g, A, px, py) {
  const L = A.look, F = A.fx, t = R.t, still = RM, low = Q() === QUALITY.low; if (!L) return;
  const W = R.W, H = R.H;
  // haze: two soft banks crossing the lower corners
  if (A.fogTex && !low) { const f = A.fogTex, fw = f.width, fh = f.height; g.globalAlpha = .32; for (const [y0, sp, dir] of [[H - fh * .85, 9, 1], [H * .02, 6, -1]]) { const x = ((t * sp * dir) % fw + fw) % fw; g.drawImage(f, x - fw + px * .6, y0 + py * .6); g.drawImage(f, x + px * .6, y0 + py * .6); if (W > fw * 2 - x) g.drawImage(f, x + fw + px * .6, y0 + py * .6); } g.globalAlpha = 1; }
  if (L.rays && Q() !== QUALITY.low) drawRays(g);
  // lightning lights up the painting itself (the colossus in the clouds, the towers)
  if (F && F.flash > .02) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, F.flash) * .32; g.drawImage(A.bg, -W * .04 + px, -H * .04 + py, W * 1.08, H * 1.08); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  if (F && F.dim > .02) { g.fillStyle = `rgba(4,3,8,${F.dim * .45})`; g.fillRect(0, 0, W, H); }
  if (!A.glowPts) return;
  g.globalCompositeOperation = 'lighter';
  const heat = L.heat ? .8 + .35 * Math.max(0, Math.sin(t * .9)) ** 6 : 1;
  for (const p of A.glowPts) {
    let k; const mode = L.glow === 'storm' ? (p.warm ? 'fire' : 'storm') : L.glow;
    if (still) k = .7;
    else if (mode === 'fire') k = .55 + .25 * Math.sin(t * 9.3 + p.ph) * Math.sin(t * 5.7 + p.ph * 2) + .2 * Math.sin(t * 2.1 + p.ph);
    else if (mode === 'candle') k = .72 + .14 * Math.sin(t * 6.1 + p.ph) * Math.sin(t * 3.3 + p.ph * 1.7);
    else if (mode === 'sun') k = .6 + .14 * Math.sin(t * .6 + p.ph);
    else if (mode === 'storm') k = .15 + .1 * Math.sin(t * .7 + p.ph) + (F ? F.flash * 1.4 : 0);
    else k = .5 + .22 * Math.sin(t * .9 + p.ph);
    k *= (.45 + p.k * .55) * (p.warm ? heat : 1); const s = Math.min(p.r * (3.2 + k * 1.6), Math.max(W, H) * .09);
    g.globalAlpha = clamp(k * (mode === 'sun' ? .2 : .34), 0, 1); g.drawImage(glowSpr(p.col), p.x + px - s, p.y + py - s, s * 2, s * 2);
  }
  g.globalAlpha = 1;
  // sparks from the fires
  if (L.sparks && !low && !still) { const n = Q() === QUALITY.medium ? 16 : 30; A.sparks = A.sparks || [];
    const fires = A.glowPts.filter(p => p.warm); if (fires.length && A.sparks.length < n && Math.random() < .5) { const p = fires[Math.floor(Math.random() * fires.length)]; A.sparks.push({x: p.x + (Math.random() - .5) * p.r * 2, y: p.y, vx: (Math.random() - .5) * 14, vy: -18 - Math.random() * 30, life: 1.2 + Math.random() * 1.6, t: 0, col: Math.random() < .5 ? '#ffb050' : '#ff7a2a'}); }
    const dt = clamp(t - (A.sparkT ?? t), 0, .05); A.sparkT = t;
    for (let i = A.sparks.length - 1; i >= 0; i--) { const s = A.sparks[i]; s.t += dt; if (s.t >= s.life) { A.sparks.splice(i, 1); continue; } s.x += (s.vx + Math.sin(t * 3 + i) * 8) * dt; s.y += s.vy * dt; const a = 1 - s.t / s.life, z = 2 + 2 * a; g.globalAlpha = a * .8; g.drawImage(glowSpr(s.col), s.x + px - z, s.y + py - z, z * 2, z * 2); } g.globalAlpha = 1; }
  // mirrors: a glint runs across a frame now and then
  if (L.glints && !still) { const gdt = clamp(t - (A.glintLast ?? t), 0, .05); A.glintLast = t; A.glint = (A.glint || 0) - gdt; if (A.glint <= 0) { A.glint = 1.5 + Math.random() * 3; A.glintP = A.glowPts[Math.floor(Math.random() * A.glowPts.length)]; A.glintT = 0; }
    if (A.glintP && A.glintT < .6) { A.glintT += gdt; const k = Math.sin(Math.PI * A.glintT / .6), s = 18 + A.glintP.r * 4; g.globalAlpha = k * .8; g.drawImage(flareSpr('#fff0c8'), A.glintP.x + px - s, A.glintP.y + py - s, s * 2, s * 2); g.globalAlpha = 1; } }
  g.globalCompositeOperation = 'source-over';
}

// ================================================================ THE CITADEL OF LEVIATHAN
// A storm over a fortress of state. Far: a crowned colossus made of a multitude stands in the clouds, seen only
// when lightning breaks (after the 1651 frontispiece of Hobbes’s Leviathan: a sovereign whose body is the people).
// Mid: a black wall and iron portcullis behind the floor, the empty throne above it, crimson banners, bastions.
function paintCitadelFar(g, W, H, P, A) {
  // storm light: brighter toward the left, where the colossus stands behind the throne
  g.fillStyle = vgrad(g, 0, H, [[0, '#0c111c'], [.35, '#1c2536'], [.7, '#2c3446'], [1, '#0c0d12']]); g.fillRect(0, 0, W, H);
  let gr = g.createRadialGradient(W * .16, H * .2, 0, W * .16, H * .2, W * .5); gr.addColorStop(0, 'rgba(150,170,210,.22)'); gr.addColorStop(1, 'rgba(150,170,210,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  gr = g.createRadialGradient(W * .85, H * .7, 0, W * .85, H * .7, W * .45); gr.addColorStop(0, 'rgba(190,70,40,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // the colossus, cached so lightning can reveal it
  A.colossus = paintColossus(W, H, P); A.colossusA = .5;
  g.globalAlpha = A.colossusA; g.drawImage(A.colossus, 0, 0, W, H); g.globalAlpha = 1;
  A.clouds = [cloudTex(W * 1.2, H * .42, 11, '#232a3a', '#7a86a0'), cloudTex(W * 1.2, H * .36, 23, '#171c28', '#4a5670'), cloudTex(W * 1.3, H * .3, 37, '#0e1119', '#323c52')];
  g.globalAlpha = .7; g.drawImage(A.clouds[0], -W * .1, H * .02); g.globalAlpha = 1;
  // the far city: towers along both edges of the frame, windows lit
  const r = srng(91);
  for (const side of [0, 1]) for (let i = 0; i < 12; i++) { const base = H * (.66 + r() * .1); const x = side ? W * (.72 + i * .026) : W * (.02 + i * .026); const w = 16 + r() * 34, h = 80 + r() * r() * 260;
    g.fillStyle = mixc('#0a0c12', '#1a2030', r() * .5); g.fillRect(x - w / 2, base - h, w, H); for (let k = 0; k < Math.floor(w / 8); k++) g.fillRect(x - w / 2 + k * 8, base - h - 6, 4, 6);
    if (r() < .45) { g.beginPath(); g.moveTo(x - w / 2 - 3, base - h); g.lineTo(x, base - h - w * 1.2); g.lineTo(x + w / 2 + 3, base - h); g.fill(); }
    for (let k = 0; k < 5; k++) if (r() < .5) { g.fillStyle = `rgba(255,${100 + r() * 60 | 0},50,${.5 + r() * .4})`; g.fillRect(x - w / 3 + r() * w * .6, base - h + 14 + r() * h * .8, 2, 4); } }
  g.fillStyle = vgrad(g, H * .5, H, [[0, 'rgba(24,28,40,0)'], [.5, 'rgba(20,24,34,.6)'], [1, 'rgba(8,9,13,.96)']]); g.fillRect(0, H * .5, W, H);
  paintThroneFar(g, W * .18, H * .43, H * .3, P, A);
  gr = g.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .3, W / 2, H * .5, Math.max(W, H) * .85); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
// a crowned giant rising behind the clouds, holding sword and crozier; its body is drawn as a crowd of tiny figures
function paintColossus(W, H, P) {
  const [c, g] = mkc(W, H); const sc = Math.min(W, H * 1.5) / 1100, cx = W * .18, top = H * .0;
  const body = new Path2D();
  body.ellipse(cx, top + 120 * sc, 46 * sc, 56 * sc, 0, 0, TAU);
  body.moveTo(cx - 70 * sc, top + 168 * sc); body.quadraticCurveTo(cx - 210 * sc, top + 182 * sc, cx - 250 * sc, top + 260 * sc);
  body.lineTo(cx - 230 * sc, top + 900 * sc); body.lineTo(cx + 230 * sc, top + 900 * sc); body.lineTo(cx + 250 * sc, top + 260 * sc);
  body.quadraticCurveTo(cx + 210 * sc, top + 182 * sc, cx + 70 * sc, top + 168 * sc); body.closePath();
  body.moveTo(cx + 235 * sc, top + 250 * sc); body.quadraticCurveTo(cx + 330 * sc, top + 300 * sc, cx + 380 * sc, top + 210 * sc); body.lineTo(cx + 410 * sc, top + 235 * sc); body.quadraticCurveTo(cx + 350 * sc, top + 350 * sc, cx + 240 * sc, top + 330 * sc); body.closePath();
  body.moveTo(cx - 235 * sc, top + 250 * sc); body.quadraticCurveTo(cx - 330 * sc, top + 300 * sc, cx - 380 * sc, top + 220 * sc); body.lineTo(cx - 410 * sc, top + 245 * sc); body.quadraticCurveTo(cx - 350 * sc, top + 350 * sc, cx - 240 * sc, top + 330 * sc); body.closePath();
  g.fillStyle = '#3e4862'; g.fill(body);
  g.save(); g.clip(body); const r = srng(5);
  for (let y = top + 150 * sc; y < top + 910 * sc; y += 6 * sc) for (let x = cx - 420 * sc; x < cx + 420 * sc; x += 5.5 * sc) { if (r() < .15) continue; g.fillStyle = r() < .5 ? '#c0c8dc' : '#6a7490'; g.globalAlpha = .4 + r() * .5; g.beginPath(); g.arc(x + (r() - .5) * 2 * sc, y, 1.7 * sc, 0, TAU); g.fill(); }
  const sh = g.createLinearGradient(cx - 250 * sc, 0, cx + 250 * sc, 0); sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.55)'); g.globalAlpha = 1; g.fillStyle = sh; g.fillRect(0, 0, W, H);
  g.restore(); g.globalAlpha = 1;
  g.fillStyle = '#d0a850'; g.beginPath(); g.moveTo(cx - 50 * sc, top + 78 * sc); for (let i = 0; i <= 6; i++) { const x = cx - 50 * sc + i * 100 / 6 * sc; g.lineTo(x, top + (i % 2 ? 62 : 30) * sc); } g.lineTo(cx + 50 * sc, top + 78 * sc); g.closePath(); g.fill();
  g.strokeStyle = '#d0d4e0'; g.lineWidth = 8 * sc; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + 395 * sc, top + 225 * sc); g.lineTo(cx + 480 * sc, top - 80 * sc); g.stroke();
  g.lineWidth = 5 * sc; g.beginPath(); g.moveTo(cx + 368 * sc, top + 208 * sc); g.lineTo(cx + 428 * sc, top + 242 * sc); g.stroke();
  g.strokeStyle = '#d0a850'; g.lineWidth = 6 * sc; g.beginPath(); g.moveTo(cx - 395 * sc, top + 235 * sc); g.lineTo(cx - 440 * sc, top - 60 * sc); g.arc(cx - 425 * sc, top - 60 * sc, 16 * sc, Math.PI, Math.PI * 2.2); g.stroke();
  g.fillStyle = '#ff6040'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 17 * sc, top + 118 * sc, 6 * sc, 3 * sc, 0, 0, TAU); g.fill(); }
  return c;
}
function paintCitadelMid(g, P, A) {
  const k0 = proj(0, 0, -.1 - FLOORZ)[2];
  // a low battlement closes the back of the floor (kept low so the rival back row stays readable)
  const wz = -.8 - FLOORZ; const L = proj(-5.4, -1.2, wz), Rr = proj(9, -1.2, wz), Lt = proj(-5.4, .3, wz), Rt = proj(9, .3, wz);
  poly(g, [Lt, Rt, Rr, L]); stoneFill(g, '#5a5e68', 7, .5, Math.max(6, k0 * .16), [L[0], Lt[1], Rr[0] - L[0], L[1] - Lt[1]]);
  poly(g, [Lt, Rt, Rr, L]); g.fillStyle = vgrad(g, Lt[1], L[1], [[0, 'rgba(160,180,220,.22)'], [.15, 'rgba(0,0,0,.1)'], [.6, 'rgba(0,0,0,.55)'], [1, 'rgba(4,5,8,.95)']]); g.fill();
  g.fillStyle = '#2a2c33'; const step = (Rt[0] - Lt[0]) / 40; for (let i = 0; i < 40; i += 2) g.fillRect(Lt[0] + i * step, Lt[1] - step * .7, step, step * .7 + 1);
  // left: a high tower whose summit holds the throne, overlooking the floor; the colossus looms behind it
  // right: the gatehouse with its iron portcullis, banners either side
  paintTowerTop(g, P, 6.8, 1.1 - FLOORZ, 1.55, k0, 'gate');
  A.bannerSpots = [{x: 5.0, y: 2.7, z: 1.2 - FLOORZ}];
  A.bannerTex = bannerTex(P.accent, P.gold);
  // near bastions at the front corners, dark, framing the bench
  for (const s of [-1, 1]) paintBastion(g, P, s, k0);
  const pl = proj(-12, -2.6, wz), pt = proj(0, -2.6, FLOORZ + 1.5);
  g.fillStyle = vgrad(g, pl[1] - k0 * 1.2, pt[1], [[0, 'rgba(8,10,16,0)'], [.5, 'rgba(8,10,16,.6)'], [1, 'rgba(4,5,8,1)']]); g.fillRect(A.archM.x, pl[1] - k0 * 1.2, A.archM.w, A.archM.y + A.archM.h - pl[1] + k0 * 1.2);
}
// a square tower beside the floor; its top carries the throne or the gate
function paintTowerTop(g, P, x, z, half, k0, what) {
  const yTop = what === 'low' ? .35 : 3.4, s = Math.sign(x);
  const a = proj(x - half, -3, z), b = proj(x + half, -3, z), c = proj(x + half, yTop, z), d = proj(x - half, yTop, z);
  poly(g, [d, c, b, a]); stoneFill(g, '#585c66', 17 + s, .45, Math.max(7, k0 * .2), [Math.min(a[0], d[0]), d[1], Math.abs(b[0] - a[0]) + 4, a[1] - d[1]]);
  poly(g, [d, c, b, a]); const gr = g.createLinearGradient(a[0], 0, b[0], 0); gr.addColorStop(0, s < 0 ? 'rgba(0,0,0,.55)' : 'rgba(150,170,210,.18)'); gr.addColorStop(.5, 'rgba(0,0,0,.1)'); gr.addColorStop(1, s < 0 ? 'rgba(150,170,210,.2)' : 'rgba(0,0,0,.6)'); g.fillStyle = gr; g.fill();
  poly(g, [d, c, b, a]); g.fillStyle = vgrad(g, d[1], a[1], [[0, 'rgba(0,0,0,0)'], [.55, 'rgba(0,0,0,.3)'], [1, 'rgba(4,5,8,.97)']]); g.fill();
  // the side face, for depth (seen toward the centre)
  const e = proj(x - s * half, yTop, z - 1.6), f = proj(x - s * half, -3, z - 1.6), dd = s > 0 ? d : c, aa = s > 0 ? a : b;
  poly(g, [dd, e, f, aa]); g.fillStyle = '#2a2d35'; g.fill(); poly(g, [dd, e, f, aa]); g.fillStyle = vgrad(g, e[1], f[1], [[0, 'rgba(120,140,180,.12)'], [1, 'rgba(0,0,0,.9)']]); g.fill();
  // merlons
  const w = Math.abs(c[0] - d[0]); g.fillStyle = '#4a4e58'; for (let i = 0; i < 5; i++) g.fillRect(Math.min(c[0], d[0]) + i * w / 5 + w / 20, d[1] - w / 9, w / 10, w / 9 + 1);
  if (what === 'low') return;
  // portcullis in the face of the gatehouse
  const ga = proj(x - half * .55, -.2, z + .02), gb = proj(x + half * .55, -.2, z + .02), gt = proj(x, 2.5, z + .02), gs = proj(x - half * .55, 1.7, z + .02), gs2 = proj(x + half * .55, 1.7, z + .02);
  g.beginPath(); g.moveTo(ga[0], ga[1]); g.lineTo(gs[0], gs[1]); g.quadraticCurveTo(gs[0], gt[1], gt[0], gt[1]); g.quadraticCurveTo(gs2[0], gt[1], gs2[0], gs2[1]); g.lineTo(gb[0], gb[1]); g.closePath();
  g.fillStyle = '#050407'; g.fill(); g.save(); g.clip();
  const em = g.createRadialGradient(gt[0], ga[1], 0, gt[0], ga[1], (gb[0] - ga[0]) * 1.1); em.addColorStop(0, 'rgba(255,100,40,.55)'); em.addColorStop(1, 'rgba(60,10,0,0)'); g.fillStyle = em; g.fillRect(ga[0], gt[1], gb[0] - ga[0], ga[1] - gt[1]);
  g.strokeStyle = '#121216'; g.lineWidth = Math.max(2.5, k0 * .06); for (let i = 1; i < 8; i++) { const xx = lerp(ga[0], gb[0], i / 8); g.beginPath(); g.moveTo(xx, gt[1]); g.lineTo(xx, ga[1] + 4); g.stroke(); }
  for (let y = gt[1] + k0 * .25; y < ga[1]; y += k0 * .38) { g.beginPath(); g.moveTo(ga[0], y); g.lineTo(gb[0], y); g.stroke(); }
  g.restore(); g.strokeStyle = 'rgba(200,170,110,.4)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(gs[0], gs[1]); g.quadraticCurveTo(gs[0], gt[1], gt[0], gt[1]); g.quadraticCurveTo(gs2[0], gt[1], gs2[0], gs2[1]); g.stroke();
}
// the empty throne on a high terrace beyond the walls, under the colossus (screen space, frontal)
function paintThroneFar(g, cx, base, h, P, A) {
  const u = h / 10; A.throneScr = [cx, base - u * 4.2, u];
  // terrace: a stepped mass of black stone falling away into the fog
  g.fillStyle = vgrad(g, base - u * 1.2, base + u * 6, [[0, '#2a2e38'], [.3, '#161920'], [1, 'rgba(10,11,15,0)']]);
  g.beginPath(); g.moveTo(cx - u * 8, base + u * 6); g.lineTo(cx - u * 5.5, base - u * .2); g.lineTo(cx + u * 5.5, base - u * .2); g.lineTo(cx + u * 8, base + u * 6); g.closePath(); g.fill();
  for (let i = 0; i < 4; i++) { const w = u * (5.2 - i * .8), y = base - u * (.2 + i * .42); g.fillStyle = mixc('#3a3e48', '#14161c', i * .15); g.fillRect(cx - w, y - u * .42, w * 2, u * .42); g.fillStyle = 'rgba(200,210,235,.22)'; g.fillRect(cx - w, y - u * .42, w * 2, 1.5); }
  const y0 = base - u * 1.9;
  // a pair of braziers on the terrace
  for (const sd of [-1, 1]) { const bx = cx + sd * u * 3.6, by = y0 + u * .2; g.fillStyle = '#1a1210'; g.fillRect(bx - u * .12, by - u * 1.1, u * .24, u * 1.1);
    const fl = g.createRadialGradient(bx, by - u * 1.3, 0, bx, by - u * 1.3, u * 1.6); fl.addColorStop(0, 'rgba(255,190,110,.95)'); fl.addColorStop(.25, 'rgba(255,120,50,.45)'); fl.addColorStop(1, 'rgba(255,90,40,0)'); g.fillStyle = fl; g.fillRect(bx - u * 1.6, by - u * 2.9, u * 3.2, u * 3.2); }
  // the throne: tall pointed back, gold-edged, a red seat
  const back = [[-1.05, 0], [-1.2, -3.2], [-.8, -5.6], [0, -7], [.8, -5.6], [1.2, -3.2], [1.05, 0]].map(([x, y]) => [cx + x * u, y0 + y * u]);
  poly(g, back); g.fillStyle = vgrad(g, y0 - u * 7, y0, [[0, '#4a1c24'], [.55, '#7a222c'], [1, '#2a0c10']]); g.fill();
  g.strokeStyle = P.gold; g.lineWidth = Math.max(1.5, u * .1); poly(g, back); g.stroke();
  const inner = back.map(([x, y]) => [lerp(x, cx, .32), lerp(y, y0 - u * 3, .22)]); poly(g, inner); g.strokeStyle = rgba(P.gold, .55); g.lineWidth = Math.max(1, u * .05); g.stroke();
  g.save(); g.translate(cx, y0 - u * 4.4); drawEmblem(g, 'crown', 0, 0, u * .9, P.gold); g.restore();
  g.fillStyle = '#1c0c0e'; g.fillRect(cx - u * 1.5, y0 - u * 1.2, u * 3, u * 1.2); g.strokeStyle = P.gold; g.lineWidth = Math.max(1, u * .07); g.strokeRect(cx - u * 1.5, y0 - u * 1.2, u * 3, u * 1.2);
  g.fillStyle = P.accent; g.fillRect(cx - u * 1.1, y0 - u * 1.45, u * 2.2, u * .3);
  for (const sd of [-1, 1]) { g.fillStyle = '#2a1416'; g.fillRect(cx + sd * u * 1.5 - (sd > 0 ? 0 : u * .4), y0 - u * 2.1, u * .4, u * 2.1); g.fillStyle = P.gold; g.beginPath(); g.arc(cx + sd * u * 1.7, y0 - u * 2.15, u * .22, 0, TAU); g.fill(); }
  // cold rim light from the storm on the left edges
  g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(150,175,230,.35)'; g.lineWidth = Math.max(1, u * .08); g.beginPath(); g.moveTo(back[0][0], back[0][1]); g.lineTo(back[1][0], back[1][1]); g.lineTo(back[2][0], back[2][1]); g.lineTo(back[3][0], back[3][1]); g.stroke(); g.globalCompositeOperation = 'source-over';
}
function paintBastion(g, P, s, k0) {
  const x = s * 5.9, z = FLOORZ - .9, r = 1.0;
  const b = proj(x, -3, z), t = proj(x, 1.6, z); const rb = r * b[2], rt = r * t[2];
  const path = () => { g.beginPath(); g.moveTo(b[0] - rb, b[1]); g.lineTo(t[0] - rt, t[1]); g.ellipse(t[0], t[1], rt, rt * .3, 0, Math.PI, 0, false); g.lineTo(b[0] + rb, b[1]); g.closePath(); };
  path(); const box = [Math.min(b[0] - rb, t[0] - rt), t[1] - rt, rb * 2 + Math.abs(t[0] - b[0]) + rt, b[1] - t[1] + rt];
  g.save(); stoneFill(g, '#4a4e58', 31 + s, .45, Math.max(7, k0 * .2), box); g.restore();
  path(); const gr = g.createLinearGradient(b[0] - rb, 0, b[0] + rb, 0); const lit = s < 0 ? .7 : .3;
  gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(lit - .2, 'rgba(0,0,0,.25)'); gr.addColorStop(lit, 'rgba(255,170,100,.16)'); gr.addColorStop(lit + .15, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,.9)'); g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(14,14,18,.9)'; g.lineWidth = Math.max(2, k0 * .07); for (const yy of [-.4, .9]) { const a = proj(x, yy, z); g.beginPath(); g.ellipse(a[0], a[1], r * a[2], r * a[2] * .2, 0, 0, Math.PI); g.stroke(); }
  // a brazier glow on its top
  const top = proj(x, 1.7, z); const wg = g.createRadialGradient(top[0], top[1], 0, top[0], top[1], k0 * 1.2); wg.addColorStop(0, 'rgba(255,140,60,.4)'); wg.addColorStop(1, 'rgba(255,110,50,0)'); g.fillStyle = wg; g.fillRect(top[0] - k0 * 1.2, top[1] - k0 * 1.2, k0 * 2.4, k0 * 2.4);
}
// a crimson banner with a gold crown, rendered once; waved in strips each frame
function bannerTex(col, gold) {
  const w = 120, h = 420; const [c, g] = mkc(w, h);
  g.fillStyle = vgrad(g, 0, h, [[0, darken(col, .25)], [.5, col], [1, darken(col, .45)]]); g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h - 40); g.lineTo(w / 2, h); g.lineTo(0, h - 40); g.closePath(); g.fill();
  g.strokeStyle = gold; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, 26); g.beginPath(); g.moveTo(8, h - 50); g.lineTo(w / 2, h - 14); g.lineTo(w - 8, h - 50); g.stroke();
  g.save(); g.translate(w / 2, h * .42); drawEmblem(g, 'crown', 0, 0, 34, gold); g.restore();
  g.globalCompositeOperation = 'multiply'; const n = noiseTex(64, 3, 3); g.globalAlpha = .5; g.drawImage(n, 0, 0, w, h); g.globalAlpha = 1;
  // vertical folds
  g.globalCompositeOperation = 'source-atop'; for (let x = 0; x < w; x += 2) { const f = Math.sin(x / w * Math.PI * 3); g.fillStyle = f > 0 ? `rgba(255,220,200,${f * .08})` : `rgba(0,0,0,${-f * .3})`; g.fillRect(x, 0, 2, h); }
  return c;
}

// ================================================================ THE CATHEDRAL OF ETERNITY
// An endless nave seen from its crossing: clustered pillars, pointed arches, a rose window that pours light onto
// the floor. Nietzsche’s cast puts the light out for a while; Covenant casts make it blaze.
function paintCathedralFar(g, W, H, P, A) {
  g.fillStyle = vgrad(g, 0, H, [[0, '#0a0810'], [.5, '#171222'], [1, '#08060c']]); g.fillRect(0, 0, W, H);
  // receding bays of the nave: arches shrinking toward a vanishing point above the centre
  const vx = W / 2, vy = H * .18;
  for (let i = 9; i >= 0; i--) { const t = i / 9, s = lerp(.12, 1.25, (1 - t) ** 1.6), w = W * .5 * s, h = H * .9 * s, x = vx, y = vy + (H * .55) * s;
    g.fillStyle = mixc('#1c1626', '#08060c', t * .6); g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w, y - h * .55); g.quadraticCurveTo(x - w, y - h, x, y - h * 1.1); g.quadraticCurveTo(x + w, y - h, x + w, y - h * .55); g.lineTo(x + w, y); g.closePath(); g.fill();
    g.strokeStyle = `rgba(200,180,150,${.05 + .1 * (1 - t)})`; g.lineWidth = 1 + 3 * (1 - t); g.stroke();
    g.fillStyle = mixc('#2a2232', '#0c0a10', t * .7); for (const sd of [-1, 1]) g.fillRect(x + sd * w - w * .05, y - h * .6, w * .1, h * .6); }
  // the rose window, cached separately for the glow animation
  A.rose = roseTex(); const rs = Math.min(W, H) * .34; A.roseBox = [vx - rs / 2, vy - rs * .25, rs, rs];
  g.drawImage(A.rose, ...A.roseBox);
  // haze of incense
  g.fillStyle = vgrad(g, H * .3, H, [[0, 'rgba(60,50,70,0)'], [.6, 'rgba(30,24,40,.5)'], [1, 'rgba(6,5,8,.95)']]); g.fillRect(0, H * .3, W, H);
  const gr = g.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .2, W / 2, H * .5, Math.max(W, H) * .8); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
function roseTex() {
  const n = 512, [c, g] = mkc(n, n), cx = n / 2, r = n * .46; const cols = ['#2a5ad8', '#c8283a', '#e8b040', '#2a9a6a', '#6a3ac8', '#d86a2a'];
  g.fillStyle = '#0c0a10'; g.beginPath(); g.arc(cx, cx, r * 1.04, 0, TAU); g.fill();
  const rr0 = srng(77);
  for (let ring = 0; ring < 4; ring++) { const r0 = r * ring / 4, r1 = r * (ring + 1) / 4, k = 8 * (ring + 1);
    for (let i = 0; i < k; i++) { const a0 = i / k * TAU, a1 = (i + 1) / k * TAU; g.beginPath(); g.arc(cx, cx, r1 - 3, a0 + .02, a1 - .02); g.arc(cx, cx, r0 + 3, a1 - .02, a0 + .02, true); g.closePath();
      const col = cols[Math.floor(rr0() * cols.length)]; const gr = g.createRadialGradient(cx, cx, r0, cx, cx, r1); gr.addColorStop(0, lighten(col, .35)); gr.addColorStop(1, col); g.fillStyle = gr; g.globalAlpha = .82; g.fill(); g.globalAlpha = 1; } }
  // lead tracery
  g.strokeStyle = '#0a080c'; g.lineWidth = 6; for (let ring = 1; ring <= 4; ring++) { g.beginPath(); g.arc(cx, cx, r * ring / 4, 0, TAU); g.stroke(); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.beginPath(); g.moveTo(cx, cx); g.lineTo(cx + Math.cos(a) * r, cx + Math.sin(a) * r); g.stroke(); }
  g.fillStyle = '#ffe8b0'; g.beginPath(); g.arc(cx, cx, r * .08, 0, TAU); g.fill();
  return c;
}
function paintCathedralMid(g, P, A) {
  const k0 = proj(0, 0, -.1 - FLOORZ)[2];
  // clustered pillars stepping back on each side of the floor
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (5.4 + i * .3), z = FLOORZ - 1.9 - i * 2.7 * FLOORZ / 3.5, r = .5 - i * .05;
    const b = proj(x, -3, z), t = proj(x, 12, z), rb = r * b[2], rt = r * t[2];
    const path = () => { g.beginPath(); g.moveTo(b[0] - rb, b[1]); g.lineTo(t[0] - rt, t[1]); g.lineTo(t[0] + rt, t[1]); g.lineTo(b[0] + rb, b[1]); g.closePath(); };
    path(); stoneFill(g, mixc(P.stone, '#000000', .25 + i * .12), 40 + i + s, .35, 0, [Math.min(b[0] - rb, t[0] - rt), t[1], rb * 2 + Math.abs(t[0] - b[0]) + rt, b[1] - t[1]]);
    path(); const gr = g.createLinearGradient(b[0] - rb, 0, b[0] + rb, 0); const lit = s < 0 ? .7 : .3; gr.addColorStop(0, 'rgba(0,0,0,.8)'); gr.addColorStop(lit, 'rgba(255,230,190,.16)'); gr.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = gr; g.fill();
    // shafts of the cluster
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, rb * .06); for (const f of [-.5, 0, .5]) { g.beginPath(); g.moveTo(b[0] + f * rb, b[1]); g.lineTo(t[0] + f * rt, t[1]); g.stroke(); }
    // candles at the foot of the near pillars
    if (i < 2) { const cpt = proj(x - s * .2, .05, z + .7); for (let j = 0; j < 5; j++) { const cx = cpt[0] + (j - 2) * cpt[2] * .1, h = cpt[2] * (.12 + (j % 3) * .05); g.fillStyle = '#e8dcc0'; g.fillRect(cx - 1.5, cpt[1] - h, 3, h);
      const fl = g.createRadialGradient(cx, cpt[1] - h - 3, 0, cx, cpt[1] - h - 3, cpt[2] * .25); fl.addColorStop(0, 'rgba(255,220,150,.9)'); fl.addColorStop(.3, 'rgba(255,170,80,.3)'); fl.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = fl; g.fillRect(cx - cpt[2] * .25, cpt[1] - h - 3 - cpt[2] * .25, cpt[2] * .5, cpt[2] * .5); } }
    const fz = proj(x, .2, z); g.fillStyle = vgrad(g, fz[1], b[1], [[0, 'rgba(8,6,12,0)'], [1, 'rgba(6,5,8,1)']]); g.fillRect(b[0] - rb - 4, fz[1], rb * 2 + 8, b[1] - fz[1]); }
  // the altar rail behind the floor
  const rz = -.6 - FLOORZ, a = proj(-4.4, 0, rz), b = proj(4.4, 0, rz), c = proj(4.4, .55, rz), d = proj(-4.4, .55, rz); poly(g, [d, c, b, a]); g.fillStyle = '#1a1420'; g.fill();
  g.strokeStyle = 'rgba(255,216,144,.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(d[0], d[1]); g.lineTo(c[0], c[1]); g.stroke();
  for (let i = 0; i <= 22; i++) { const x = lerp(-4.3, 4.3, i / 22), p0 = proj(x, 0, rz), p1 = proj(x, .5, rz); g.strokeStyle = 'rgba(200,170,120,.4)'; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }
  const pl = proj(0, -2.6, -2.5 - FLOORZ), pt = proj(0, -2.6, FLOORZ + 1.5); g.fillStyle = vgrad(g, pl[1], pt[1], [[0, 'rgba(8,6,12,.2)'], [1, 'rgba(4,3,6,1)']]); g.fillRect(A.archM.x, pl[1], A.archM.w, A.archM.y + A.archM.h - pl[1]);
}

// ---------------------------------------------------------------- per-frame animation
// back: after the far layer (screen space). mid: after the arch layer (world transform set). front: overlay (screen space).
// ambience shared by every arena: a breathing aura behind the far rail, pillars of light in the side wedges,
// and motes rising through the visible margins. Screen space, outside the floor rectangle, and budgeted by quality.
function arenaAmbience(g, A, px, py) {
  const W = R.W, H = R.H, m = A.m, col = (A.ar && A.ar.pal && A.ar.pal.accent) || m.light, t = R.t, q = Q(), still = RM;
  const n = q === QUALITY.low ? 14 : q === QUALITY.medium ? 28 : 44;
  if (!A.motes || A.motes.length !== n) A.motes = Array.from({length: n}, (_, i) => ({side: i % 3, x: Math.random(), y: Math.random(), s: .6 + Math.random() * 1.4, v: .012 + Math.random() * .03, ph: Math.random() * 6.28}));
  g.save(); g.globalCompositeOperation = 'lighter';
  // aura behind the far rail
  const br = .16 + .06 * Math.sin(t * .4) + (A.fx ? A.fx.flash * .2 : 0), cx = W * .5 + px * .5, cy = H * .14 + py * .5;
  let gr = g.createRadialGradient(cx, cy, 0, cx, cy, W * .42); gr.addColorStop(0, rgba(col, br)); gr.addColorStop(.45, rgba(col, br * .35)); gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.fillRect(0, 0, W, H * .5);
  // two pillars of light in the side wedges
  if (!A.painted) for (const sx of [.07, .93]) { const x = W * sx + px * .3, a = .07 + .035 * Math.sin(t * .7 + sx * 9); gr = g.createLinearGradient(x - W * .05, 0, x + W * .05, 0); gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(.5, rgba(col, a)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(x - W * .05, 0, W * .1, H); }
  // motes: in the left wedge, the right wedge, or the top band
  const spr = glowSpr(col);
  for (const o of A.motes) { if (!still) { o.y -= o.v * (1 / 60); if (o.y < -.02) { o.y = 1.02; o.x = Math.random(); } }
    let x, y; if (o.side === 0) { x = o.x * .2; y = o.y; } else if (o.side === 1) { x = .8 + o.x * .2; y = o.y; } else { x = .15 + o.x * .7; y = o.y * .17; }
    x = x * W + Math.sin(t * .6 + o.ph) * 8 + px * .4; y = y * H + py * .4; const sz = (5 + o.s * 6) * (1 + .3 * Math.sin(t * 2 + o.ph)); g.globalAlpha = .35 + .25 * Math.sin(t * 1.3 + o.ph); g.drawImage(spr, x - sz, y - sz, sz * 2, sz * 2); }
  g.restore();
}
function arenaBack(g, A, px, py) {
  arenaAmbience(g, A, px, py);
  const ar = A.ar; if (!ar || !A.fx) return; const W = R.W, H = R.H, F = A.fx;
  if (A.painted) { paintedAmb(g, A, px, py); if (ar.id === 'citadel') for (const b of F.bolts) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(210,225,255,${b.a})`; g.lineWidth = b.w; g.beginPath(); b.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); g.lineWidth = b.w * 4; g.strokeStyle = `rgba(140,170,255,${b.a * .25})`; g.stroke(); g.globalCompositeOperation = 'source-over'; } return; }
  if (ar.id === 'citadel') {
    // drifting cloud banks
    if (A.clouds) { const t = R.t; for (let i = 0; i < 3; i++) { const c = A.clouds[i], sp = [6, 11, 18][i], w = c.width, x = -((t * sp) % w);
        g.globalAlpha = [.55, .7, .85][i] * (1 - F.dim * .4); const y = [-H * .02, H * .06, H * .16][i] + py * (i + 1) * .6; g.drawImage(c, x + px * (i + 1), y); g.drawImage(c, x + w + px * (i + 1), y); } g.globalAlpha = 1; }
    // lightning reveals the colossus
    if (F.flash > 0 && A.colossus) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, F.flash) * .55; g.drawImage(A.colossus, px - W * .04, py - H * .04, W * 1.08, H * 1.08); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.fillStyle = `rgba(180,200,255,${F.flash * .14})`; g.fillRect(0, 0, W, H); }
    for (const b of F.bolts) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(210,225,255,${b.a})`; g.lineWidth = b.w; g.beginPath(); b.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); g.lineWidth = b.w * 4; g.strokeStyle = `rgba(140,170,255,${b.a * .25})`; g.stroke(); g.globalCompositeOperation = 'source-over'; }
    if (A.throneScr) { const [tx, ty, u] = A.throneScr; const r = u * (3 + F.stir * 4); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(tx + px, ty + py, 0, tx + px, ty + py, r); gr.addColorStop(0, `rgba(255,70,50,${.1 + .05 * Math.sin(R.t * 1.3) + F.stir * .45})`); gr.addColorStop(1, 'rgba(255,60,50,0)'); g.fillStyle = gr; g.fillRect(tx + px - r, ty + py - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; }
    if (F.stir > 0) { g.fillStyle = `rgba(120,10,20,${F.stir * .22})`; g.fillRect(0, 0, W, H); }
  } else if (ar.id === 'cathedral') {
    if (A.rose) { const lit = clamp(1 - F.dim, 0, 1) * (.75 + .25 * Math.sin(R.t * .7)) + F.flash * .6; const [x, y, w, h] = A.roseBox;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = .35 * lit; g.drawImage(A.rose, x - w * .1 + px, y - h * .1 + py, w * 1.2, h * 1.2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      if (F.dim > .2) { g.fillStyle = `rgba(4,3,8,${F.dim * .55})`; g.beginPath(); g.arc(x + w / 2 + px, y + h / 2 + py, w * .5, 0, TAU); g.fill(); } }
  }
}
// rays of the rose window falling on the floor (world space, under the units)
function arenaMid(g, A) {
  const ar = A.ar; if (!ar || !A.fx) return; const F = A.fx;
  if (ar.id === 'cathedral') { const lit = clamp(1 - F.dim, 0, 1) * (1 + F.flash * 1.5); if (lit <= .02) return; g.globalCompositeOperation = 'lighter';
    const top = proj(0, 9, -9); for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.7 + Math.sin(R.t * .2 + i) * .3, f0 = proj(x - .5, 0, -1 + (i % 2)), f1 = proj(x + .5, 0, -1 + (i % 2));
      const gr = g.createLinearGradient(0, top[1], 0, f0[1]); const col = ['#ffd890', '#a8c0ff', '#ffb0a0', '#ffe8b0', '#b8ffd8'][i]; gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(.6, rgba(col, .05 * lit)); gr.addColorStop(1, rgba(col, .1 * lit)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(top[0] - 20 + i * 10, top[1]); g.lineTo(top[0] + 20 + i * 10, top[1]); g.lineTo(f1[0], f1[1]); g.lineTo(f0[0], f0[1]); g.closePath(); g.fill(); }
    g.globalCompositeOperation = 'source-over'; }
  if (ar.id === 'citadel') {
    if (A.bannerTex) for (const b of A.bannerSpots) drawBanner(g, A.bannerTex, b, F); }
}
function drawBanner(g, tex, b, F) {
  const top = proj(b.x, b.y, b.z), k = top[2], w = k * .9, h = k * 3.1, strips = 12, sw = tex.width / strips;
  for (let i = 0; i < strips; i++) { const t = i / strips; const wave = Math.sin(R.t * 1.6 + b.x + t * 3.2) * k * .07 * t + Math.sin(R.t * 3.1 + t * 7) * k * .02 * t; const shade = .82 + .18 * Math.sin(R.t * 1.6 + b.x + t * 3.2 + 1.2);
    g.globalAlpha = shade; g.drawImage(tex, i * sw, 0, sw + .5, tex.height, top[0] - w / 2 + t * w + wave * .4, top[1] + wave * .25, w / strips + .6, h); }
  g.globalAlpha = 1;
  if (F.flash > 0) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(160,180,255,${F.flash * .12})`; g.fillRect(top[0] - w / 2, top[1], w, h); g.globalCompositeOperation = 'source-over'; }
}
function arenaFront(g, A) {
  const ar = A.ar; if (!ar || !A.fx) return; const W = R.W, H = R.H, F = A.fx;
  if (A.near) { g.drawImage(A.near, 0, 0, W, H); }
  else if (ar.id === 'citadel' && !A.painted) { // hanging chains in the upper corners, swaying
    g.strokeStyle = 'rgba(14,14,18,.92)'; g.lineWidth = 3;
    for (const [x0, len, ph] of [[W * .03, H * .3, 0], [W * .075, H * .2, 1.7], [W * .925, H * .24, 2.6], [W * .97, H * .34, .9]]) { const sway = Math.sin(R.t * .8 + ph) * 8; for (let y = 0; y < len; y += 9) { const x = x0 + sway * (y / len) ** 2; g.beginPath(); g.ellipse(x, y, 3, 5.5, 0, 0, TAU); g.stroke(); } }
  }
  if (F.flash > 0) { g.globalCompositeOperation = 'lighter'; g.fillStyle = ar.id === 'cathedral' ? `rgba(255,236,190,${F.flash * .1})` : `rgba(170,190,255,${F.flash * .09})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
}
function arenaStep(dt) {
  const A = R.arena; if (!A || !A.fx || !A.ar) return; const F = A.fx;
  F.flash = Math.max(0, F.flash - dt * 2.6); F.stir = Math.max(0, F.stir - dt * .35); if (F.dimT > 0) { F.dimT -= dt; F.dim = Math.min(1, F.dim + dt * 2.5); } else F.dim = Math.max(0, F.dim - dt * .6);
  for (const b of F.bolts) b.a -= dt * 3.2; F.bolts = F.bolts.filter(b => b.a > 0);
  if (A.ar.id === 'citadel' && !RM) { F.next -= dt; if (F.next <= 0) { F.next = 4 + Math.random() * 7; strike(A, .55 + Math.random() * .45); } }
}
function strike(A, power = 1) {
  const W = R.W, H = R.H, F = A.fx; F.flash = Math.max(F.flash, power * (RM ? .3 : 1));
  if (RM) return; let x = W * (Math.random() < .5 ? .1 + Math.random() * .25 : .65 + Math.random() * .25), y = 0; const pts = [[x, y]];
  while (y < H * (.35 + Math.random() * .2)) { y += 14 + Math.random() * 26; x += (Math.random() - .5) * 46; pts.push([x, y]); }
  F.bolts.push({pts, a: 1, w: 1.5 + power * 1.5});
  if (typeof sfx === 'function' && power > .4) sfx(power > .8 ? 'thunder' : 'thunderFar');
}

// ---------------------------------------------------------------- abilities touch the room (cosmetic only)
// a short caption over the arena: its name when a debate opens, or what the arena just did
function toastArena(line, title) {
  const el = typeof document !== 'undefined' && document.getElementById('arenacard'); if (!el) return;
  el.querySelector('.an').textContent = title || ''; el.querySelector('.an').style.display = title ? '' : 'none';
  el.querySelector('.as').textContent = line || '';
  el.classList.add('show'); clearTimeout(toastArena.h); toastArena.h = setTimeout(() => el.classList.remove('show'), title ? 2600 : 1900);
}
function arenaCard(m) { const a = arenaOf(m); if (a.name) toastArena(a.sub, a.name); }
function arenaEvent(kind, d) {
  const A = R.arena; if (!A || !A.fx || !A.ar) return; const F = A.fx, id = A.ar.id, u = d && d.u;
  if (kind === 'cast' && u) {
    const big = u.d.c >= 4 || u.star >= 2;
    if (id === 'citadel') {
      if (u.id === 'hobbes') { F.stir = 1; strike(A, 1); setTimeout(() => strike(A, .8), 350); if (typeof toastArena === 'function') toastArena('The Leviathan stirs'); }
      else if (u.d.f === 'sovereign') { F.stir = Math.max(F.stir, .45); }
      else if (big) strike(A, .6);
    } else if (id === 'cathedral') {
      if (u.id === 'nietzsche') { F.dimT = 6; F.dim = Math.max(F.dim, .4); if (typeof toastArena === 'function') toastArena('The light goes out of the window'); }
      else if (u.d.f === 'covenant') F.flash = Math.max(F.flash, .8);
      else if (big) F.flash = Math.max(F.flash, .35);
    }
  } else if (kind === 'ascend') { F.flash = 1; if (id === 'citadel') strike(A, 1); }
  else if (kind === 'fall' && id === 'citadel' && u && u.crownM) { F.stir = 1; strike(A, 1); }
}
