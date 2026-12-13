// =====================================================================
// AGORA · BESTIARY — the Mesopotamia setting in detail (Will, Dec 12: "get one setting looking really nice").
// A plaza before a blue glazed city gate at golden dusk, in the manner of Babylon's Ishtar Gate: rows of gold bulls
// and dragons on blue brick, stepped mudbrick walls, an Ur-style ziggurat beyond, flat-roofed houses, a market stall,
// a reed house (mudhif) and boats on the river, a canal with a little bridge in front, date palms, birds and smoke.
// Everything is built in code from simple shapes and small drawn textures, so it costs no downloads. The two lamassu
// statues by the gate reuse the game's own lamassu model, turned to stone.
// Static set pieces are merged into one mesh per material, so the whole city is a few dozen draw calls.
// =====================================================================
import {gardens} from './hanging-gardens.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// the lamassu is rigged now, and a plain clone would still follow the first statue's bones; give the copy its own
function cloneRig(src) {
  const c = src.clone(true), bones = {};
  c.traverse(o => { if (o.isBone) bones[o.name] = o; });
  c.traverse(o => { if (o.isSkinnedMesh) { const sk = o.skeleton; o.bind(new THREE.Skeleton(sk.bones.map(b => bones[b.name] || b), sk.boneInverses), o.bindMatrix); } });
  return c;
}

const mx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cyl = (r1, r2, h, s = 7) => new THREE.CylinderGeometry(r1, r2, h, s);
const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);
const blob = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
// a square block whose sides lean in (the batter of a mudbrick tier): bottom wb × db, top k times that
const tier = (wb, db, h, k = .9) => { const g = new THREE.CylinderGeometry(k / Math.SQRT2, 1 / Math.SQRT2, h, 4, 1); g.rotateY(Math.PI / 4); g.scale(wb, 1, db); return g; };
const vase = (() => { const p = [[0, 0], [.1, 0], [.16, .06], [.2, .2], [.19, .34], [.12, .46], [.07, .5], [.085, .56], [.06, .57]].map(([x, y]) => new THREE.Vector2(x, y)); return new THREE.LatheGeometry(p, 8); })();

// ---------------------------------------------------------------------- small drawn textures (greyscale, tinted by each material's colour)
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function canvasTex(draw, rep = [1, 1], size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t;
}
const grey = v => `rgb(${v | 0},${v | 0},${v | 0})`;
// brick courses: rows × cols, each brick a little lighter or darker, joints darker, a dusting of grit; glaze adds a shine
function bricks(rows, cols, {base = 228, joint = 150, vary = 34, glaze = false, seed = 1} = {}, rep) {
  return canvasTex((g, S) => {
    const R = rng(seed); g.fillStyle = grey(joint); g.fillRect(0, 0, S, S);
    const h = S / rows, w = S / cols;
    for (let r = 0; r < rows; r++) { const off = r % 2 ? w / 2 : 0;
      for (let c = -1; c <= cols; c++) { const x = c * w + off, v = base - R() * vary;
        g.fillStyle = grey(v); g.fillRect(x + 1.5, r * h + 1.5, w - 3, h - 3);
        if (glaze) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 3, r * h + 2.5, w - 9, 2); } } }
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${.05 + R() * .07})`; g.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2); }
  }, rep);
}
// wind-ripples in the sand, soft enough to tile without showing
function sand(rep) {
  return canvasTex((g, S) => {
    const R = rng(7), img = g.createImageData(S, S), d = img.data;
    const ph = Array.from({length: 4}, () => [R() * 6.28, 2 + Math.floor(R() * 3)]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S * 6.2832, v = y / S * 6.2832;
      let k = 0; for (const [p, f] of ph) k += Math.sin(v * f * 3 + Math.sin(u * f + p) * 1.4 + p);
      const n = 236 + k * 4 + (R() - .5) * 16, i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, n)); d[i + 3] = 255; }
    g.putImageData(img, 0, 0);
  }, rep);
}
export const mesoSand = () => sand([28, 28]);
export const mesoPaving = () => bricks(8, 4, {base: 232, joint: 120, vary: 30, seed: 5}, [2, 2]);

// ---------------------------------------------------------------------- materials: the paint from arena.js, plus textures
// P holds the setting's paint as materials (arena.js makes them); this adds the brick textures and the few extras.
export function mesoMaterials(P) {
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({color: new THREE.Color(c), roughness: .88, metalness: 0, flatShading: true, ...o});
  P.mud.map = bricks(12, 5, {seed: 2}, [1, 1]); P.mud.needsUpdate = true;
  P.mud2.map = bricks(10, 4, {seed: 3, base: 220}, [1, 1]); P.mud2.needsUpdate = true;
  P.glaze = M(0x2d5ea8, {roughness: .38, metalness: .08, map: bricks(14, 6, {base: 235, joint: 120, vary: 40, glaze: true, seed: 4}, [1.4, 1.4]), flatShading: false});
  P.glazeDark = M(0x1d3e78, {roughness: .45});
  P.gold = M(0xe6b448, {roughness: .32, metalness: .65, flatShading: false});
  P.white = M(0xf0e6cc, {roughness: .5});
  P.dark = M(0x1c140e, {roughness: 1});
  P.road = M(0xd0ae80, {roughness: .95, map: bricks(8, 4, {base: 232, joint: 110, vary: 30, seed: 6}, [1, 4]), flatShading: false});
  P.stoneStatue = M(0xd8c4a0, {roughness: .92, flatShading: false});
  return P;
}

// ---------------------------------------------------------------------- prop kinds drawn many times (instanced by arena.js)
export function mesoKinds(P) {
  const K = {};
  // date palm: a gently curved ringed trunk, a crown of fronds that rise then droop, clusters of orange dates
  K.datepalm = (() => { const out = []; let x = 0, y = 0;
    for (let i = 0; i < 6; i++) { const r = .11 - i * .008; out.push([cyl(r * .92, r, .46, 6), i % 2 ? P.bark : P.bark2, mx(x, y + .23, 0, 0, i, .05 + i * .02)]); x += .03 + i * .012; y += .44; }
    out.push([blob(.16, 0), P.bark2, mx(x, y + .02, 0)]);
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + (i % 2) * .2, up = i % 3 === 0 ? .55 : .2, f = i % 2 ? P.frond : P.frond2;
      out.push([box(.62, .02, .2), f, mx(x + Math.cos(a) * .3, y + .1 + up * .3, Math.sin(a) * .3, 0, -a, up)]);
      out.push([box(.66, .015, .17), f, mx(x + Math.cos(a) * .86, y + .1 + up * .3 - .12, Math.sin(a) * .86, 0, -a, -.55)]); }
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + .4; out.push([blob(.1, 0), P.date, mx(x + Math.cos(a) * .17, y - .16, Math.sin(a) * .17, 0, 0, 0, 1, 1.5, 1)]); }
    return out; })();
  // a flat-roofed mudbrick house: parapet, a dark door, two small windows, roof beams through the wall
  K.house = [[box(1.6, 1.3, 1.4), P.mud, mx(0, .65)], [box(1.66, .14, .1), P.mud2, mx(0, 1.36, .66)], [box(1.66, .14, .1), P.mud2, mx(0, 1.36, -.66)], [box(.1, .14, 1.4), P.mud2, mx(.78, 1.36)], [box(.1, .14, 1.4), P.mud2, mx(-.78, 1.36)],
    [box(.34, .64, .03), P.dark, mx(-.3, .32, .71)], [box(.2, .18, .03), P.dark, mx(.38, .82, .71)], [box(.18, .16, .03), P.dark, mx(.79, .8, .2, 0, Math.PI / 2)],
    ...[-.55, -.15, .25, .65].map(x => [cyl(.035, .035, .22, 5), P.wood, mx(x, 1.16, .74, Math.PI / 2)])];
  K.house2 = [[box(1.9, 1.2, 1.6), P.mud, mx(0, .6)], [box(1.1, 1, 1), P.plaster, mx(-.35, 1.7, -.2)], [box(1.96, .12, .08), P.mud2, mx(0, 1.26, .78)], [box(1.16, .12, .08), P.mud2, mx(-.35, 2.24, .3)],
    [box(.36, .66, .03), P.dark, mx(.5, .33, .81)], [box(.2, .2, .03), P.dark, mx(-.35, 1.75, .31)], [box(.18, .18, .03), P.dark, mx(-.4, .8, .81)],
    [box(.9, .03, .55), P.cloth, mx(.5, .98, 1.02, .28)], [cyl(.02, .02, .95, 4), P.wood, mx(.1, .48, 1.26)], [cyl(.02, .02, .95, 4), P.wood, mx(.9, .48, 1.26)],
    [box(.08, 1.3, .06), P.wood, mx(.75, .92, -.1, 0, 0, .35)], ...[0, 1, 2, 3].map(i => [box(.3, .03, .05), P.wood, mx(.62 + i * .08, .5 + i * .26, -.1)])];
  // a cluster of storage jars, one sealed with bitumen
  K.jars = [[vase, P.clay, mx(0, 0, 0, 0, 0, 0, 1.1)], [vase, P.clay2, mx(.3, 0, .12, 0, 1, 0, .85)], [vase, P.clay, mx(-.2, 0, .26, 0, 2, 0, .7)], [blob(.07, 0), P.bitumen, mx(0, .64, 0, 0, 0, 0, 1, .5, 1)], [cyl(.12, .14, .18, 7), P.clay2, mx(.12, .09, -.3)]];
  // a sandstone outcrop in layers
  K.crag = [[box(1.6, .5, 1.2), P.rock, mx(0, .2, 0, 0, .1)], [box(1.2, .45, .95), P.rock2, mx(.1, .64, -.05, 0, -.15)], [box(.75, .4, .6), P.rock, mx(-.05, 1.05, .05, 0, .3)], [box(.4, .22, .35), P.rock2, mx(.2, 1.35, 0, 0, .7)]];
  K.sedge = (() => { const out = []; for (let i = 0; i < 6; i++) { const a = i * 2.3, r = .05 + (i % 3) * .05; out.push([cone(.025, .42 + (i % 3) * .12, 3), i % 2 ? P.reed : P.grass, mx(Math.cos(a) * r, .22, Math.sin(a) * r, (i % 2 - .5) * .35, 0, (i % 3 - 1) * .25)]); } return out; })();
  // sun-dried bricks stacked, and a row of fresh ones in their moulds
  K.bricks = (() => { const out = []; for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) out.push([box(.3, .1, .18), P.mud2, mx(-.45 + i * .32 + l * .16, .05 + l * .1, 0, 0, (l % 2) * .05)]);
    for (let i = 0; i < 5; i++) out.push([box(.26, .06, .15), P.mud, mx(-.6 + i * .3, .03, .5)]); return out; })();
  // a market stall: striped awning on poles, a table of baskets
  K.stall = [...[[-.7, -.4], [.7, -.4], [-.7, .4], [.7, .4]].map(([x, z]) => [cyl(.03, .03, 1.5, 4), P.wood, mx(x, .75, z)]),
    ...[0, 1, 2, 3, 4].map(i => [box(.32, .025, 1.1), i % 2 ? P.cloth2 : P.cloth, mx(-.64 + i * .32, 1.52, 0, .18)]),
    [box(1.3, .08, .6), P.wood, mx(0, .7)], [box(.08, .66, .5), P.wood, mx(-.55, .35)], [box(.08, .66, .5), P.wood, mx(.55, .35)],
    [cyl(.17, .13, .14, 8), P.reed, mx(-.35, .81, 0)], [blob(.13, 1), P.date, mx(-.35, .87, 0, 0, 0, 0, 1, .55, 1)],
    [cyl(.17, .13, .14, 8), P.reed, mx(.05, .81, .05)], [blob(.13, 1), P.frond, mx(.05, .87, .05, 0, 0, 0, 1, .55, 1)],
    [cyl(.15, .12, .14, 8), P.reed, mx(.42, .81, -.05)], [blob(.12, 1), P.flower, mx(.42, .87, -.05, 0, 0, 0, 1, .55, 1)],
    [vase, P.clay, mx(.85, 0, .3, 0, 0, 0, .8)]];
  // bundles of cut reeds, the stuff of the reed houses
  K.reedpile = [[cyl(.12, .12, 1.6, 7), P.reed, mx(0, .12, 0, 0, 0, Math.PI / 2)], [cyl(.12, .12, 1.5, 7), P.reed2, mx(.05, .12, .26, 0, 0, Math.PI / 2)], [cyl(.11, .11, 1.4, 7), P.reed, mx(0, .32, .13, 0, 0, Math.PI / 2)],
    [cyl(.13, .13, .04, 7), P.bitumen, mx(.3, .12, 0, 0, 0, Math.PI / 2)], [cyl(.13, .13, .04, 7), P.bitumen, mx(-.3, .12, .26, 0, 0, Math.PI / 2)]];
  // a brick well with a wooden frame, a pulley and a bucket
  K.well = [[cyl(.42, .46, .55, 10), P.mud2, mx(0, .27)], [cyl(.3, .3, .02, 10), P.bitumen, mx(0, .555)], [box(.07, 1.2, .07), P.wood, mx(-.38, .9)], [box(.07, 1.2, .07), P.wood, mx(.38, .9)],
    [box(.9, .07, .07), P.wood, mx(0, 1.48)], [cyl(.07, .07, .05, 8), P.wood, mx(0, 1.4, 0, Math.PI / 2)], [cyl(.006, .006, .7, 3), P.reed2, mx(.06, 1.05)], [cyl(.08, .06, .12, 7), P.wood, mx(.06, .68)],
    [vase, P.clay, mx(.6, 0, .2, 0, 0, 0, .75)], [vase, P.clay2, mx(.55, 0, -.25, 0, 1, 0, .6)]];
  return K;
}
export const MESO_TALL = ['datepalm', 'house', 'house2', 'crag', 'stall', 'well'];
export const MESO_LOW = ['jars', 'sedge', 'bricks', 'reedpile'];

// ---------------------------------------------------------------------- merged set pieces
function builder() {
  const parts = new Map();
  const b = {
    add(mat, geo, m) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); (parts.get(mat) || parts.set(mat, []).get(mat)).push(g); return b; },
    into(group, {cast = true, receive = true} = {}) {
      for (const [mat, list] of parts) { const geo = mergeGeometries(list); list.forEach(g => g.dispose()); const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = cast; mesh.receiveShadow = receive; group.add(mesh); }
      parts.clear(); return group; },
  };
  return b;
}
// a row of stepped merlons (the Mesopotamian crenellation) along x, from x0 to x1, at height y on the line z
function merlons(b, mat, x0, x1, y, z, d = .22, s = 1) {
  const n = Math.max(1, Math.round((x1 - x0) / (.46 * s)));
  for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * (x1 - x0) / n; b.add(mat, box(.32 * s, .2 * s, d), mx(x, y + .1 * s, z)); b.add(mat, box(.17 * s, .16 * s, d), mx(x, y + .28 * s, z)); }
}
// relief animals for the gate: a bull (aurochs) or a dragon (mushussu), side on, facing dir (±1), in gold on the glaze
function animal(b, mat, x, y, z, dir, dragon, s = 1.25) {
  const p = (px, py, w, h, rz = 0) => b.add(mat, box(w * s, h * s, .045), mx(x + px * dir * s, y + py * s, z, 0, 0, rz * dir));
  if (!dragon) { p(0, 0, .36, .16); p(.23, .06, .12, .1, -.2); p(.21, .15, .025, .1, .5); p(.12, -.14, .035, .14); p(.05, -.14, .035, .14); p(-.08, -.14, .035, .14); p(-.14, -.14, .035, .14); p(-.21, .0, .1, .02, .7); }
  else { p(0, 0, .32, .11); p(.15, .1, .05, .16, -.3); p(.22, .19, .13, .05); p(.24, .24, .02, .07, .4); p(.11, -.12, .03, .14); p(.06, -.12, .03, .14); p(-.1, -.12, .04, .14, .2); p(-.15, -.12, .04, .14, -.2); p(-.28, .06, .2, .03, -.5); }
}
// a band of rosettes: white discs with gold hearts
function rosettes(b, P, x0, x1, y, z, r = .07) { const n = Math.round((x1 - x0) / (r * 3.2)); for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * (x1 - x0) / n;
  b.add(P.white, cyl(r, r, .03, 8), mx(x, y, z, Math.PI / 2)); b.add(P.gold, cyl(r * .45, r * .45, .04, 6), mx(x, y, z + .01, Math.PI / 2)); } }

// the Ishtar-style gate, facing +z, its foot at y
function gate(P, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); const b = builder();
  const TW = 1.7, TD = 1.7, TH = 4.7, CX = 2.15, CW = 2.6, CD = 1.3, CH = 3.9;
  b.add(P.mud2, box(CX * 2 + TW + .6, .5, TD + .5), mx(0, .1));                         // the plinth
  for (const sx of [-1, 1]) { const tx = sx * CX;
    b.add(P.glaze, box(TW, TH, TD), mx(tx, TH / 2 + .35));
    merlons(b, P.glazeDark, tx - TW / 2, tx + TW / 2, TH + .35, TD / 2 - .11, .22, 1.1); merlons(b, P.glazeDark, tx - TW / 2, tx + TW / 2, TH + .35, -TD / 2 + .11, .22, 1.1);
    for (const sz of [-1, 1]) b.add(P.glazeDark, box(.22, .4, TD - .5), mx(tx + sz * (TW / 2 - .11), TH + .55, 0));
    const fz = TD / 2 + .02;
    rosettes(b, P, tx - TW / 2 + .05, tx + TW / 2 - .05, .62, fz); rosettes(b, P, tx - TW / 2 + .05, tx + TW / 2 - .05, TH + .12, fz);
    b.add(P.gold, box(TW + .02, .05, .03), mx(tx, .76, fz)); b.add(P.gold, box(TW + .02, .05, .03), mx(tx, TH - .03, fz));
    for (let row = 0; row < 3; row++) { const ay = 1.35 + row * 1.08, drag = row % 2 === 1;
      for (const k of [-.38, .38]) animal(b, P.gold, tx + k, ay, fz, -sx, drag); }
    for (let i = 0; i < 2; i++) b.add(P.dark, box(.12, .5, .03), mx(tx + (i ? .45 : -.45), TH - .5, fz)); }
  // the arch block between the towers, with the doorway
  b.add(P.glaze, box(CW, CH, CD), mx(0, CH / 2 + .35));
  merlons(b, P.glazeDark, -CW / 2, CW / 2, CH + .35, CD / 2 - .11, .22, 1.05);
  const fz = CD / 2 + .015, dw = 1.3, dh = 2.15;
  b.add(P.dark, box(dw, dh, .04), mx(0, dh / 2 + .35, fz));
  b.add(P.dark, new THREE.CircleGeometry(dw / 2, 14, 0, Math.PI), mx(0, dh + .35, fz + .02));
  b.add(P.gold, new THREE.TorusGeometry(dw / 2 + .07, .055, 4, 16, Math.PI), mx(0, dh + .35, fz + .03));
  b.add(P.gold, box(.07, dh, .06), mx(-dw / 2 - .07, dh / 2 + .35, fz + .03)); b.add(P.gold, box(.07, dh, .06), mx(dw / 2 + .07, dh / 2 + .35, fz + .03));
  rosettes(b, P, -CW / 2 + .05, CW / 2 - .05, CH + .1, fz);
  animal(b, P.gold, -.55, 3.35, fz, 1, true, 1.05); animal(b, P.gold, .55, 3.35, fz, -1, true, 1.05);
  // the doors themselves, ajar: cedar with bronze bands, just inside the arch
  for (const sx of [-1, 1]) { b.add(P.wood, box(.62, dh - .05, .08), mx(sx * .5, dh / 2 + .35, -.1, 0, sx * .5));
    for (const yy of [.8, 1.5, 2.1]) b.add(P.gold, box(.62, .05, .1), mx(sx * .5, yy, -.1, 0, sx * .5)); }
  b.into(g);
  return g;
}

// a length of city wall from x0 to x1 along z, with ribbed buttresses and stepped merlons; foot at y
function wall(b, P, x0, x1, y, z, h = 2.5) {
  const L = x1 - x0, cx = (x0 + x1) / 2;
  b.add(P.mud, tier(L, .95, h, .97), mx(cx, y + h / 2, z));
  for (let x = x0 + .5; x < x1 - .3; x += 1) b.add(P.mud2, box(.32, h - .2, .14), mx(x, y + h / 2 - .1, z + .47));
  merlons(b, P.mud2, x0, x1, y + h, z + .36); merlons(b, P.mud2, x0, x1, y + h, z - .36);
  b.add(P.mud2, box(L, .1, .95), mx(cx, y + h - .02, z));
}
function tower(b, P, x, y, z, w = 1.5, h = 3.3) {
  b.add(P.mud, tier(w, w, h, .94), mx(x, y + h / 2, z));
  const t = y + h, e = w * .94 / 2 - .11;
  merlons(b, P.mud2, x - e - .1, x + e + .1, t, z + e); merlons(b, P.mud2, x - e - .1, x + e + .1, t, z - e);
  b.add(P.mud2, box(.22, .4, w * .94 - .4), mx(x - e, t + .2, z)); b.add(P.mud2, box(.22, .4, w * .94 - .4), mx(x + e, t + .2, z));
  b.add(P.dark, box(.14, .5, .03), mx(x, y + h * .62, z + w * .47 + .01));
  b.add(P.mud2, box(w * .96, .12, w * .96), mx(x, t - .05, z));
}

// the ziggurat: three battered tiers with buttress ribs, three stairways meeting at a gatehouse, a blue shrine on top
function ziggurat(P, x, y, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); const b = builder();
  const T = [[16, 12, 3, 0], [11, 8.4, 2.4, -1.2], [7, 5.4, 2, -2]]; let h = 0;
  T.forEach(([w, d, th, oz], i) => {
    b.add(i % 2 ? P.mud2 : P.mud, tier(w, d, th, .93), mx(0, h + th / 2, oz));
    const n = Math.round(w / 1.1); for (let k = 0; k < n; k++) { const bx = -w / 2 + (k + .5) * w / n; if (Math.abs(bx) < 1.3) continue; b.add(P.mud2, box(.4, th * .9, .2), mx(bx * .965, h + th * .45, oz + d / 2 * .965)); }
    b.add(P.dark, box(w * .93 + .04, .12, d * .93 + .04), mx(0, h + th - .02, oz));
    h += th; });
  // the shrine on top: glazed blue with a gold band
  b.add(P.glaze, box(3.4, 2, 2.6), mx(0, h + 1, -2)); b.add(P.gold, box(3.46, .14, 2.66), mx(0, h + 1.7, -2)); b.add(P.dark, box(.7, 1.1, .03), mx(0, h + .55, -.69));
  merlons(b, P.glazeDark, -1.7, 1.7, h + 2, -.82, .22, 1.2);
  // the great central stair straight up the front, and the two side stairs along the face, meeting at a gatehouse
  // each step is a solid block from the foot of its flight to its tread, so the flight reads as built, not floating
  const step = (x0, z0, x1, z1, y0, y1, w, n) => { const run = Math.hypot(x1 - x0, z1 - z0) / n, ry = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i < n; i++) { const k = (i + .5) / n, top = y0 + (y1 - y0) * (i + 1) / n; b.add(P.mud2, box(w, top - y0 + .02, run + .02), mx(x0 + (x1 - x0) * k, (top + y0) / 2, z0 + (z1 - z0) * k, 0, ry)); } };
  step(0, 12.5, 0, 6, 0, 3, 1.7, 14);
  for (const sx of [-1, 1]) step(sx * 7.6, 6.4, sx * 1.2, 6.4, 0, 3, 1.1, 12);
  b.add(P.mud, box(2.4, 1.6, 1.8), mx(0, 3.8, 5.4)); b.add(P.dark, box(.8, 1, .03), mx(0, 3.5, 6.31)); merlons(b, P.mud2, -1.2, 1.2, 4.6, 6.2);
  step(0, 4.4, 0, 2.6, 3, 5.4, 1.4, 8);
  b.into(g);
  return g;
}

// a mudhif, the arched reed guest house of the southern marshes: a vault of reed ribs, bundled reed pillars at the door
function mudhif(P, x, y, z, ry, L = 3.2, r = 1.05) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; const b = builder();
  const vault = new THREE.CylinderGeometry(r, r, L, 14, 1, true, 0, Math.PI); vault.rotateZ(Math.PI / 2); vault.rotateY(Math.PI / 2);
  b.add(P.reed2, vault, mx(0, 0, 0));
  for (let i = 0; i <= 7; i++) b.add(P.reed, new THREE.TorusGeometry(r + .04, .06, 4, 14, Math.PI), mx(0, 0, -L / 2 + i * L / 7, 0, 0, 0));
  for (const sz of [-1, 1]) { b.add(P.reed, new THREE.CircleGeometry(r, 14, 0, Math.PI), mx(0, 0, sz * L / 2, 0, sz > 0 ? 0 : Math.PI));
    for (const sx of [-1, 1]) { b.add(P.reed, cyl(.1, .16, 1.9, 7), mx(sx * (r - .05), .9, sz * (L / 2 + .05))); b.add(P.reed, cone(.1, .3, 7), mx(sx * (r - .05), 1.98, sz * (L / 2 + .05))); } }
  b.add(P.dark, box(.5, .8, .02), mx(0, .4, L / 2 + .015));
  for (let i = 0; i < 5; i++) b.add(P.dark, box(.08, .08, .02), mx(-.48 + i * .24, .95, L / 2 + .015));
  b.into(g);
  g.traverse(o => { if (o.isMesh && o.material === P.reed2) o.material.side = THREE.DoubleSide; });
  return g;
}
function reedboat(P) { const b = builder();
  b.add(P.bitumen, blob(.5, 1), mx(0, 0, 0, 0, 0, 0, .34, .2, 1.8));
  b.add(P.bitumen, cone(.08, .7, 5), mx(0, .3, 1.02, 1.1)); b.add(P.bitumen, cone(.08, .5, 5), mx(0, .22, -.95, -1.2));
  b.add(P.wood, cyl(.02, .02, 2, 4), mx(.12, .4, .1, .6, 0, .2));
  return b.into(new THREE.Group()); }
function coracle(P) { const b = builder();
  b.add(P.bitumen, cyl(.55, .42, .32, 12), mx(0, .05)); b.add(P.reed2, new THREE.TorusGeometry(.53, .04, 4, 14), mx(0, .21, 0, Math.PI / 2));
  b.add(P.reed, cyl(.16, .16, .3, 7), mx(.15, .3, .1, 0, 0, Math.PI / 2)); b.add(P.clay, vase, mx(-.2, .1, -.1, 0, 0, 0, .55));
  return b.into(new THREE.Group()); }
// a low bridge over the canal: a brick deck and parapets over a dark arch
function bridge(P, x, y, z, len, w) { const g = new THREE.Group(); g.position.set(x, y, z); const b = builder();
  b.add(P.road, box(w, .16, len), mx(0, .32)); for (const sx of [-1, 1]) { b.add(P.mud2, box(.18, .3, len), mx(sx * (w / 2 - .09), .55)); b.add(P.mud, box(.28, .45, .28), mx(sx * (w / 2 - .09), .6, len / 2 - .14)); b.add(P.mud, box(.28, .45, .28), mx(sx * (w / 2 - .09), .6, -len / 2 + .14)); }
  for (const sz of [-1, 1]) b.add(P.mud2, box(w, .9, .3), mx(0, -.05, sz * (len / 2 - .15)));
  b.add(P.dark, box(w - .1, .5, len - .7), mx(0, -.05));
  return b.into(g); }

// ---------------------------------------------------------------------- the whole scene
// ctx: {root, P, height, add, updates, flames, lights, onModel, R, inWater}
export function mesoScene(ctx) {
  gardens(ctx);
  const {root, P, height, add, updates, onModel} = ctx;
  const GZ = -7.05, SZ = GZ + 1.62;

  // the plaza: the processional way of baked brick from the camera, over the canal, past the floor to the gate
  const road = (z0, z1, w) => { const len = z1 - z0, geo = box(w, .08, len), m = new THREE.Mesh(geo, P.road.clone());
    m.material.map = P.road.map.clone(); m.material.map.repeat.set(w / 1.4, len / 1.4); m.material.map.needsUpdate = true;
    m.position.set(0, -.36, (z0 + z1) / 2); m.receiveShadow = true; root.add(m);
    const kerb = builder(); for (const sx of [-1, 1]) kerb.add(P.mud2, box(.16, .12, len), mx(sx * (w / 2 + .08), -.33, (z0 + z1) / 2)); kerb.into(root, {cast: false}); };
  road(GZ + .4, -4.6, 2.9); road(4.6, 7.55, 2.9); road(9.65, 15, 2.9);
  root.add(bridge(P, 0, -.5, 8.6, 2.2, 2.9));

  // the gate, the walls running off it each way, and towers along them
  root.add(gate(P, 0, height(0, GZ) - .05, GZ));
  const wb = builder(), WZ = GZ - .05;
  const segs = [[-8.4, -5.6], [-5.6, -3.05], [3.05, 5.6], [5.6, 9.2], [9.2, 12.8], [12.8, 16.4], [16.4, 20]];
  for (const [a, c] of segs) { const m = (a + c) / 2; wall(wb, P, a, c, height(m, WZ) - .35, WZ, 2.75); }
  for (const tx of [-8.4, -5.6, 5.6, 9.2, 12.8, 16.4, 20]) tower(wb, P, tx, height(tx, WZ) - .4, WZ, 1.55, 3.65);
  wb.into(root);

  // the lamassu by the gate: the game's own model, turned to stone, on brick plinths (it loads once and is copied)
  const plinths = builder(); for (const sx of [-1, 1]) { plinths.add(P.mud2, box(1.1, .55, 1.62), mx(sx * 2.5, -.1, SZ)); plinths.add(P.gold, box(1.14, .06, 1.66), mx(sx * 2.5, .16, SZ)); }
  plinths.into(root);
  onModel?.('models/lamassu.glb', root, scene => {
    const bb = new THREE.Box3().setFromObject(scene), size = bb.getSize(new THREE.Vector3()), k = 1.95 / size.y;
    scene.traverse(o => { if (o.isMesh) { o.material = P.stoneStatue; o.castShadow = true; o.receiveShadow = true; } });
    for (const sx of [-1, 1]) { const s = sx < 0 ? scene : cloneRig(scene); const holder = new THREE.Group(); holder.add(s);
      s.scale.setScalar(k); s.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
      holder.position.set(sx * 2.5, .19, SZ); root.add(holder); }
  });

  // banners on the gate towers: blue cloth with a gold edge, stirring in the evening wind
  // A common breeze travels from the fixed pole to the free edge. Both
  // strips share a seam and a wave, with a slight sag under gravity.
  const flags = [], still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(cyl(.03, .03, 1.8, 5), P.wood);
    pole.position.set(sx*2.15,height(0,GZ)+5.95,GZ+.3); root.add(pole);
    const flag = new THREE.Group(); flag.position.copy(pole.position); flag.position.y += .85;
    flag.rotation.y = .27; root.add(flag);
    for (const [top, h, mat] of [[0,.44,P.glaze],[.44,.06,P.gold]]) {
      const geo = new THREE.PlaneGeometry(.72,h,14,2);
      const fabric = mat.clone(); fabric.side = THREE.DoubleSide;
      const strip = new THREE.Mesh(geo,fabric); flag.add(strip);
      flags.push({geo, top, h, sx});
    }
  }
  function wind(t) {
    for (const {geo, top, h, sx} of flags) {
      const p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i=0; i<p.count; i++) {
        const u = uv.getX(i), drop = top+h*(1-uv.getY(i)), phase = 6*u - t*2.1 + sx*.34;
        p.setXYZ(i,.71*u,-drop - .082*u*u + .018*u*Math.sin(phase),.081*u*Math.sin(phase+drop*.6));
      }
      p.needsUpdate = true; geo.computeVertexNormals();
    }
  }
  wind(0); if (!still) updates.push(wind);

  // beyond the gate: the ziggurat and the roofs of the inner city
  root.add(ziggurat(P, 1.5, height(1.5, -24) - .2, -24, 1));
  add('forest', 'house', [-10, 18], [-16, -10.2], 26, .85, 1.25);
  add('forest', 'house2', [-8, 16], [-17, -10.4], 12, .9, 1.2);
  add('forest', 'datepalm', [-9, 18], [-20, -10], 14, 1, 1.5);

  // the river side (left): a reed house, reed piles, boats on the water, palms along both banks, reeds in the shallows
  root.add(mudhif(P, -8.45, height(-8.45, 1.6) - .06, 1.6, 0));
  add('reedpile', -7.6, -1.4, 1, .3); add('reedpile', -7.7, 4.6, .9, 2.6);
  const boats = [[reedboat(P), -11.3, -2.6, .15], [reedboat(P), -10.7, 10.5, -.3], [coracle(P), -11.6, 4.4, 0]];
  for (const [bt, x, z, ry] of boats) { bt.position.set(x, -.66, z); bt.rotation.y = ry; root.add(bt); }
  updates.push(t => boats.forEach(([bt, , z], i) => { bt.position.y = -.68 + Math.sin(t * 1.3 + i * 2) * .03; bt.rotation.z = Math.sin(t * 1.1 + i) * .04; bt.position.z = z + Math.sin(t * .2 + i) * .3; }));
  add('forest', 'datepalm', [-10, -7.4], [-6.2, 12], 9, 1, 1.45, 'bank');
  add('forest', 'datepalm', [-22, -13], [-24, 14], 26, .9, 1.5);
  add('scatter', 'reeds', 70, 0, 0, .9, 1.6, 'bank');

  // the town side (right): houses, a stall, jars, drying bricks, palms
  for (const [k, x, z, s, ry] of [['house2', 8.6, -4.4, 1.05, -.12], ['house', 10.6, -1.3, 1, -.4], ['house', 8.4, 3.7, .95, -1.35], ['house2', 11.4, 2.6, 1, -1.5], ['house', 12.6, -5.2, 1.1, .1], ['house', 14, .8, 1, -1.2]]) add(k, x, z, s, ry);
  add('stall', 7.7, -.2, 1, -1.45); add('well', 8.8, 1.65, 1, .5); add('well', -8.45, -3.2, .9, 1.2);
  for (const [x, z, sc, ry] of [[-6.4, -5.7, 1.25, 1], [6.5, -5.8, 1.3, 2.5], [-7.4, 5.4, 1.2, 4], [7.6, 4.6, 1.15, .2]]) add('datepalm', x, z, sc, ry);
  for (const [x, z, s, ry] of [[6.9, -2.3, 1, .4], [7.1, 1.6, .9, 2], [9.6, 5.6, .9, 1], [6.3, 6.1, .8, 3], [-6.2, -5.6, .9, .7]]) add('jars', x, z, s, ry);
  add('bricks', 9.4, 6.4, 1, .3); add('bricks', 6.6, -5.9, .9, -.2);
  add('forest', 'datepalm', [7.4, 16], [-6.5, 7], 7, 1.05, 1.45);
  add('crag', 15.5, 6, 1.3, .4); add('crag', 17, -2, 1.6, 1.2); add('crag', 13.2, 9.5, 1, 2.2); add('crag', -15, -12, 1.4, .6);
  for (const [x, z, sc, ry] of [[19, -9, 1.6, .3], [22, -2, 2, 1.1], [20, 6, 1.5, 2], [25, 10, 2.2, .7], [24, -14, 2, 2.6], [15, 15, 1.8, .4]]) add('dune', x, z, sc, ry);

  // the front, toward the camera: only low things, along the canal
  add('scatter', 'sedge', 70, 0, 0, .8, 1.4, 'bank');
  add('scatter', 'rock', 18, 6.5, 18, .35, .9);
  add('scatter', 'grass', 70, 6, 18, .7, 1.2);
  add('scatter', 'jars', 4, 7.5, 13, .7, .9);

  // smoke from a cooking fire on a roof and from behind the walls, and birds wheeling over the ziggurat and the river:
  // each drawn as one instanced mesh, so all of it costs two draw calls
  const srcs = [[10.6, -1.3], [-3.5, -12.5], [6, -13.5]], PER = 7;
  const smoke = new THREE.InstancedMesh(blob(.22, 1), new THREE.MeshLambertMaterial({color: 0xe8d8c4, transparent: true, opacity: .32, depthWrite: false}), srcs.length * PER);
  smoke.frustumCulled = false; root.add(smoke);
  const BIRDS = 9, wings = new THREE.InstancedMesh(box(.42, .02, .1), new THREE.MeshBasicMaterial({color: 0x2a2026}), BIRDS * 2); wings.frustumCulled = false; root.add(wings);
  const flock = Array.from({length: BIRDS}, (_, i) => [i < 6 ? [2, -20, 5 + i * .7, 11 + (i % 3) * 1.3] : [-12, 0, 3 + i * .5, 6 + i * .3], i * 1.7]);
  const o = new THREE.Object3D(), w = new THREE.Object3D(); o.add(w);
  updates.push(t => {
    srcs.forEach(([x, z], si) => { const y = height(x, z) + 1.5; for (let i = 0; i < PER; i++) { const k = (t * .18 + i / PER) % 1;
      o.position.set(x + Math.sin(k * 3 + i) * .3 + k * .9, y + k * 3.2, z - k * .4); o.rotation.set(0, 0, 0); o.scale.setScalar((.5 + k * 2.2) * Math.sin(k * Math.PI)); o.updateMatrix(); smoke.setMatrixAt(si * PER + i, o.matrix); } });
    smoke.instanceMatrix.needsUpdate = true;
    flock.forEach(([[cx, cz, rad, y], ph], i) => { const a = t * .25 + ph, f = Math.sin(t * 7 + ph * 3) * .5;
      o.position.set(cx + Math.cos(a) * rad, y + Math.sin(t * .7 + ph) * .3, cz + Math.sin(a) * rad); o.rotation.set(0, -a, 0); o.scale.setScalar(1);
      for (const sd of [-1, 1]) { w.position.set(sd * .2, 0, 0); w.rotation.set(0, 0, -sd * f); o.updateMatrixWorld(true); wings.setMatrixAt(i * 2 + (sd > 0 ? 1 : 0), w.matrixWorld); } });
    wings.instanceMatrix.needsUpdate = true;
  });

  // the low sun itself, a glowing disc on the horizon behind the left of the city
  const sunDir = new THREE.Vector3(-.62, .1, -.78).normalize();
  for (const [r, c, o] of [[3.2, 0xfff0c8, 1], [7, 0xffc078, .35], [13, 0xff9a5a, .14]]) { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: o, fog: false, depthWrite: false}));
    d.position.copy(sunDir).multiplyScalar(66); d.lookAt(0, 0, 0); d.renderOrder = -1; root.add(d); }
}
