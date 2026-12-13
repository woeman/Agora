// =====================================================================
// AGORA · BESTIARY — ground and floor-stone textures drawn in code for the regions that have no painting yet
// (europe, africa, asia; the Middle East draws its own in arena-mesopotamia.js). Each is a small greyscale canvas,
// tiling without seams, tinted by the material's own colour, so nothing is downloaded and a phone stays quick.
// Used only where a page asks for them (arenaLook.codeTextures), so far the modes prototype.
// =====================================================================
import * as THREE from 'three';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function canvasTex(draw, rep = [1, 1], size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t;
}
const grey = v => `rgb(${v | 0},${v | 0},${v | 0})`;
// draw a shape at x,y and again wherever it would spill over an edge, so the tile has no seam
function wrap(S, x, y, r, f) { for (const dx of [0, -S, S]) for (const dy of [0, -S, S]) if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) f(x + dx, y + dy); }
// soft, tileable value noise filling the canvas: base ± amp, with cells of `cell` pixels
function noiseFill(g, S, {base, amp, cell, seed}) {
  const R = rng(seed), n = Math.round(S / cell), v = Array.from({length: n * n}, () => R());
  const at = (i, j) => v[((j + n) % n) * n + ((i + n) % n)], img = g.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const fx = x / cell, fy = y / cell, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w);
    const k = at(i, j) * (1 - su) * (1 - sw) + at(i + 1, j) * su * (1 - sw) + at(i, j + 1) * (1 - su) * sw + at(i + 1, j + 1) * su * sw;
    const o = (y * S + x) * 4, c = Math.max(0, Math.min(255, base + (k - .5) * 2 * amp)); d[o] = d[o + 1] = d[o + 2] = c; d[o + 3] = 255; }
  g.putImageData(img, 0, 0);
}
const grit = (g, S, R, n, a = .08) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${a * (.5 + R())})`; g.fillRect(R() * S, R() * S, 1 + R() * 1.5, 1 + R() * 1.5); } };

// ------------------------------------------------------------------ grounds
// a meadow: soft patches, then hundreds of short blades leaning every way, a few clover dots
const meadow = () => canvasTex((g, S) => {
  noiseFill(g, S, {base: 214, amp: 26, cell: 32, seed: 11}); const R = rng(12); g.lineCap = 'round';
  for (let i = 0; i < 1500; i++) { const x = R() * S, y = R() * S, l = 3 + R() * 6, a = -Math.PI / 2 + (R() - .5) * 1.4, v = 150 + R() * 105;
    wrap(S, x, y, 10, (X, Y) => { g.strokeStyle = grey(v); g.lineWidth = .8 + R() * .8; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); g.stroke(); }); }
  for (let i = 0; i < 60; i++) { const x = R() * S, y = R() * S; wrap(S, x, y, 3, (X, Y) => { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(X, Y, 1.2, 0, 7); g.fill(); }); }
}, [26, 26]);
// jungle floor: dark soil, fallen leaves of every size and shade, twigs
const leafLitter = () => canvasTex((g, S) => {
  noiseFill(g, S, {base: 170, amp: 30, cell: 24, seed: 21}); const R = rng(22);
  for (let i = 0; i < 420; i++) { const x = R() * S, y = R() * S, l = 4 + R() * 7, w = l * (.35 + R() * .2), a = R() * Math.PI, v = 150 + R() * 100;
    wrap(S, x, y, 12, (X, Y) => { g.save(); g.translate(X, Y); g.rotate(a); g.fillStyle = grey(v); g.beginPath(); g.ellipse(0, 0, l, w, 0, 0, 7); g.fill();
      g.strokeStyle = grey(v - 50); g.lineWidth = .6; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }); }
  for (let i = 0; i < 40; i++) { const x = R() * S, y = R() * S, l = 8 + R() * 14, a = R() * 6.28;
    wrap(S, x, y, 24, (X, Y) => { g.strokeStyle = grey(95 + R() * 40); g.lineWidth = 1.2; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); g.stroke(); }); }
  grit(g, S, R, 1200);
}, [26, 26]);
// a moss garden: deep soft cushions, lighter tufts and small pale pebbles
const moss = () => canvasTex((g, S) => {
  noiseFill(g, S, {base: 200, amp: 40, cell: 20, seed: 31}); const R = rng(32);
  for (let i = 0; i < 700; i++) { const x = R() * S, y = R() * S, r = 1.5 + R() * 3.5, v = 185 + R() * 70;
    wrap(S, x, y, r, (X, Y) => { g.fillStyle = grey(v); g.globalAlpha = .55; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.globalAlpha = 1; }); }
  for (let i = 0; i < 45; i++) { const x = R() * S, y = R() * S, r = 1.5 + R() * 2.2;
    wrap(S, x, y, r + 1, (X, Y) => { g.fillStyle = grey(70); g.beginPath(); g.ellipse(X + .8, Y + .8, r, r * .8, 0, 0, 7); g.fill(); g.fillStyle = grey(250); g.beginPath(); g.ellipse(X, Y, r, r * .8, 0, 0, 7); g.fill(); }); }
  grit(g, S, R, 900, .06);
}, [26, 26]);

// ------------------------------------------------------------------ the raised floor round the squares
// marble flags: big slabs, a faint vein or two wandering across each, thin joints
const marbleFlags = () => canvasTex((g, S) => {
  const R = rng(41), n = 4, w = S / n; g.fillStyle = grey(150); g.fillRect(0, 0, S, S);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const off = r % 2 ? w / 2 : 0;
    for (const dx of [0, -S]) { const x = c * w + off + dx, y = r * w; g.fillStyle = grey(236 - R() * 22); g.fillRect(x + 1.5, y + 1.5, w - 3, w - 3);
      g.save(); g.beginPath(); g.rect(x + 1.5, y + 1.5, w - 3, w - 3); g.clip(); g.strokeStyle = 'rgba(90,90,100,.28)'; g.lineWidth = .9;
      for (let k = 0; k < 2; k++) { let px = x + R() * w, py = y; g.beginPath(); g.moveTo(px, py); for (let s = 0; s < 8; s++) { px += (R() - .5) * 18; py += w / 8; g.lineTo(px, py); } g.stroke(); }
      g.restore(); } }
  grit(g, S, R, 700, .05);
}, [2.5, 2.5]);
// rough laterite blocks: uneven courses, chipped edges, earthy speckle
const roughBlocks = () => canvasTex((g, S) => {
  const R = rng(51); g.fillStyle = grey(110); g.fillRect(0, 0, S, S);
  const rows = 5, h = S / rows;
  for (let r = 0; r < rows; r++) { let x = -R() * 40; while (x < S) { const w = 34 + R() * 40, v = 205 - R() * 45;
      for (const dx of [0, S, -S]) { g.fillStyle = grey(v); g.beginPath(); const X = x + dx, Y = r * h; g.moveTo(X + 2 + R() * 2, Y + 2); g.lineTo(X + w - 2 - R() * 2, Y + 2 + R() * 2); g.lineTo(X + w - 2, Y + h - 2 - R() * 2); g.lineTo(X + 2 + R() * 2, Y + h - 2); g.closePath(); g.fill(); }
      x += w; } }
  grit(g, S, R, 2200, .1);
}, [2.5, 2.5]);
// dark boards: long planks with grain, staggered ends, a peg at each end
const planks = () => canvasTex((g, S) => {
  const R = rng(61), rows = 8, h = S / rows; g.fillStyle = grey(70); g.fillRect(0, 0, S, S);
  for (let r = 0; r < rows; r++) { let x = -R() * S * .5; while (x < S) { const w = S * (.45 + R() * .4), v = 200 - R() * 40;
      for (const dx of [0, S, -S]) { const X = x + dx, Y = r * h; g.fillStyle = grey(v); g.fillRect(X + 1, Y + 1, w - 2, h - 2);
        g.strokeStyle = `rgba(0,0,0,.18)`; g.lineWidth = .7; for (let k = 0; k < 4; k++) { const yy = Y + 3 + R() * (h - 6); g.beginPath(); g.moveTo(X + 2, yy); g.bezierCurveTo(X + w * .3, yy + (R() - .5) * 4, X + w * .7, yy + (R() - .5) * 4, X + w - 2, yy); g.stroke(); }
        g.fillStyle = grey(60); for (const px of [X + 6, X + w - 6]) { g.beginPath(); g.arc(px, Y + h / 2, 1.4, 0, 7); g.fill(); } }
      x += w; } }
  grit(g, S, R, 600, .05);
}, [2.5, 2.5]);

export const CODE_TEXTURES = {
  europe: {ground: meadow, dais: marbleFlags},
  africa: {ground: leafLitter, dais: roughBlocks},
  asia: {ground: moss, dais: planks},
};
