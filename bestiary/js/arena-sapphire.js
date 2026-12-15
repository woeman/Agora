// A real, layered moonlit court. Its geometry never enters the playable grid.
// The region still owns the rules and creature pool; this module owns scenery.
import * as T from 'three';
import {nocturneCourt} from './nocturne-court.js';
import {dressStone,firs} from './nocturne-vale.js';
import {makeGuardians} from './nocturne-guardians.js';
import {sapphireMaterials} from './sapphire-materials.js';
import {createSapphireEffects} from './arena-sapphire-fx.js';
import {sapphireWaterLayout, buildSapphireLandscape} from './sapphire-landscape.js';
import {buildSapphireOrnaments} from './sapphire-ornaments.js';

const TAU = Math.PI * 2;
const MOON = [-3, 14, -32];
function random(seed) {
  let n = seed >>> 0;
  return () => ((n = Math.imul(n, 1664525) + 1013904223 >>> 0) / 4294967296);
}

// Continuous value noise gives the ridgelines broken, weathered contours. Each
// range is a solid heightfield, so the view retains depth when the camera moves.
function landscapeNoise(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const hash = (a, b) => {
    const n = Math.sin(a * 127.1 + b * 311.7 + seed * 73.3) * 43758.5453123;
    return n - Math.floor(n);
  };
  return T.MathUtils.lerp(T.MathUtils.lerp(hash(ix, iz), hash(ix + 1, iz), u),
    T.MathUtils.lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
}

function mountainRange({width, depth, z, peaks, seed, low, high, lite, material, name}) {
  function height(x, worldZ) {
    const crestZ = z + Math.sin(x * .13 + seed) * 1.7
      + (landscapeNoise(x * .18, 0, seed) - .5) * 2.2;
    const shoulder = Math.exp(-Math.pow(Math.abs((worldZ - crestZ) / (depth * .31)), 1.42));
    let summit = 1.2;
    for (const [px, ph, pw] of peaks) summit = Math.max(summit, ph * Math.exp(-Math.pow((x - px) / pw, 2)));
    const erosion = .65 + landscapeNoise(x * .27, worldZ * .19, seed) * .42
      + landscapeNoise(x * .69, worldZ * .47, seed + 9) * .17;
    // Broken spines and narrow gullies give the skyline rock faces instead of
    // smooth conical shoulders. The original vertex count is unchanged.
    const fault = Math.pow(Math.abs(landscapeNoise(x * .43, worldZ * .35, seed + 22) - .5) * 2, 1.3);
    const channel = Math.max(0, landscapeNoise(x * .72, worldZ * .56, seed + 31) - .49) * 3.4;
    const massif = Math.max(0, summit * erosion - fault * 1.5 - channel) * shoulder;
    const strata = Math.floor((massif + Math.sin(x * .23) * .10) / .48) * .48;
    return -1.15 + massif * .76 + Math.max(0, strata) * .24;
  }
  const columns = lite ? 66 : 104, rows = lite ? 18 : 28;
  const g = new T.PlaneGeometry(width, depth, columns, rows);
  g.rotateX(-Math.PI / 2); g.translate(0, 0, z);
  const p = g.attributes.position, uv = g.attributes.uv, colors = new Float32Array(p.count * 3);
  const shade = new T.Color(low), light = new T.Color(high), c = new T.Color();
  const slate = new T.Color(0x76808a), basalt = new T.Color(0x283343);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), worldZ = p.getZ(i), y = height(x, worldZ);
    p.setY(i, y);
    const worn = landscapeNoise(x * .41, worldZ * .45, seed + 43);
    const exposure = Math.min(1, Math.max(0, y / 17 + worn * .30));
    const dx = (height(x + .23, worldZ) - height(x - .23, worldZ)) / .46;
    const dz = (height(x, worldZ + .23) - height(x, worldZ - .23)) / .46;
    const steep = 1 - 1 / Math.sqrt(1 + dx * dx + dz * dz);
    const seam = Math.pow(Math.max(0, Math.sin(y * 2.7 + x * .16 + worldZ * .13)), 6);
    c.copy(shade).lerp(light, exposure);
    c.lerp(slate, steep * .26 + seam * .17);
    c.lerp(basalt, Math.max(0, .48 - worn) * .46);
    c.multiplyScalar(.78 + landscapeNoise(x * .83, worldZ * .87, seed + 7) * .34);
    colors.set([c.r, c.g, c.b], i * 3);
    uv.setXY(i, (x + width / 2) / 4, (worldZ - z + depth / 2) / 4);
  }
  g.setAttribute('color', new T.BufferAttribute(colors, 3)); g.computeVertexNormals();
  const mesh = new T.Mesh(g, material); mesh.name = name; mesh.receiveShadow = true;
  // Props and stratum patches use the rendered triangles, not an analytical
  // height that can diverge on a coarse ridge. This prevents suspended shelves
  // and city foundations when a low camera looks along a mountain flank.
  function surfaceHeight(x, worldZ) {
    const u = (x + width / 2) / width * columns, v = (worldZ - z + depth / 2) / depth * rows;
    if (u < 0 || v < 0 || u > columns || v > rows) return height(x, worldZ);
    const ix = Math.min(columns - 1, Math.floor(u)), iz = Math.min(rows - 1, Math.floor(v));
    const fu = u - ix, fv = v - iz, a = iz * (columns + 1) + ix;
    const ha = p.getY(a), hb = p.getY(a + columns + 1), hc = p.getY(a + columns + 2), hd = p.getY(a + 1);
    return fu + fv <= 1
      ? ha + (hd - ha) * fu + (hb - ha) * fv
      : hb * (1 - fu) + hc * (fu + fv - 1) + hd * (1 - fv);
  }
  return {mesh, height: surfaceHeight};
}

// An open stone arch, with an intrados rather than a dark painted rectangle.
function arch(width, spring, peak, thickness, depth) {
  const w = width / 2, s = new T.Shape(), inner = w - thickness, roof = peak - thickness;
  s.moveTo(-w, 0); s.lineTo(-w, spring);
  s.bezierCurveTo(-w, spring + (peak - spring) * .55, -w * .48, peak, 0, peak);
  s.bezierCurveTo(w * .48, peak, w, spring + (peak - spring) * .55, w, spring);
  s.lineTo(w, 0); s.lineTo(inner, 0); s.lineTo(inner, spring);
  s.bezierCurveTo(inner, spring + (roof - spring) * .55, inner * .48, roof, 0, roof);
  s.bezierCurveTo(-inner * .48, roof, -inner, spring + (roof - spring) * .55, -inner, spring);
  s.lineTo(-inner, 0); s.closePath();
  const g = new T.ExtrudeGeometry(s, {depth, bevelEnabled: true, bevelSize: .025,
    bevelThickness: .025, bevelSegments: 1, curveSegments: 18});
  g.translate(0, 0, -depth / 2); return g;
}

export function buildSapphireArena({lite = false, still = false, base = ''} = {}) {
  const root = new T.Group(); root.name = 'sapphire-night-arena';
  root.userData.theme = 'sapphire-night'; root.userData.phase = 'planning';
  const {materials: P, tileMap, daisMap, textures, stopLoading, nocturneMaps} = sapphireMaterials({lite, base});
  const A = {
    sky: [0x101735, 0x6a7099], fog: [0x354565, 22, 78],
    sun: [0xd2ddff, 2.35, ...MOON], hemi: [0xbdc9ef, 0x373152, 1.48],
    exposure: 1.12, dais: 0xa2b0c6, ground: true,
  };
  const R = random(71964), geometry = {
    block: new T.BoxGeometry(1, 1, 1),
    column: new T.CylinderGeometry(1, 1, 1, lite ? 10 : 16),
    tapered: new T.CylinderGeometry(.84, 1, 1, lite ? 10 : 16),
    bowl: new T.CylinderGeometry(1, .68, 1, lite ? 16 : 24, 1, true),
    disc: new T.CylinderGeometry(1, 1, 1, lite ? 16 : 24),
    cone: new T.ConeGeometry(1, 1, lite ? 7 : 10),
    gem: new T.OctahedronGeometry(1),
    leaf: new T.IcosahedronGeometry(1, 1),
  };
  const dummy = new T.Object3D(), batches = new Map(), moving = [];
  function put(kind, material, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, wind = 0) {
    const g = typeof kind === 'string' ? geometry[kind] : kind;
    const m = typeof material === 'string' ? P[material] : material;
    const key = g.uuid + '/' + m.uuid;
    if (!batches.has(key)) batches.set(key, {g, m, items: [], name: `${typeof kind === 'string' ? kind : 'arch'}-${typeof material === 'string' ? material : 'carving'}`});
    dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
    batches.get(key).items.push({matrix: dummy.matrix.clone(), x, y, z, sx, sy, sz, rx, ry, rz, wind});
  }
  const box = (material, x, y, z, w, h, d, ry = 0) => put('block', material, x, y, z, w, h, d, 0, ry);
  const disk = (material, x, y, z, r, h) => put('disc', material, x, y, z, r, h, r);
  function star(x, y, z, radius, material = 'silver') {
    for (let k = 0; k < 4; k++) put('gem', material, x, y, z, radius, .018, radius * .22, 0, k * Math.PI / 4);
    disk('gem', x, y + .018, z, radius * .18, .025);
  }
  function column(x, z, height, radius = .3, baseY = -.02, broken = false) {
    box('stoneDark', x, baseY + .06, z, radius * 3.12, .13, radius * 3.12);
    box('stonePale', x, baseY + .16, z, radius * 2.85, .10, radius * 2.85);
    disk('silver', x, baseY + .23, z, radius * 1.33, .05);
    disk('stone', x, baseY + .31, z, radius * 1.2, .12);
    disk('lapis', x, baseY + .40, z, radius * 1.04, .055);
    put('tapered', P.carvedStone ? 'carvedStone' : 'stone',
      x, baseY + .37 + height / 2, z, radius, height, radius);
    const flutes = lite ? 7 : 10;
    for (let k = 0; k < flutes; k++) {
      const a = k * TAU / flutes;
      put('column', 'stoneShade', x + Math.cos(a) * radius * .87,
        baseY + .37 + height / 2, z + Math.sin(a) * radius * .87, .024, height * .94, .024);
    }
    const top = baseY + .37 + height;
    if (!broken) {
      disk('silver', x, top + .035, z, radius * 1.08, .07);
      disk('stonePale', x, top + .13, z, radius * 1.27, .12);
      box('stonePale', x, top + .24, z, radius * 2.95, .12, radius * 2.95);
      box('lapis', x, top + .24, z + radius * 1.486, radius * 1.78, .055, .018);
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + k * Math.PI / 2;
        put('gem', 'tarnish', x + Math.cos(a) * radius * .9, top + .13,
          z + Math.sin(a) * radius * .9, radius * .26, .14, radius * .26, 0, a);
      }
    } else {
      put('block', 'stonePale', x, top + .035, z, radius * 1.88, .10, radius * 1.6, .06, .1, -.09);
    }
    return top + .3;
  }

  // A broad undercroft supports the dais. The water is inset below the grid;
  // neither the bridge nor an ornamental rim covers a selectable tile.
  box('stoneDark', 0, -.62, -.45, 12.8, .46, 12.5);
  box('lapis', 0, -.365, -.45, 12.55, .08, 12.2);
  box('stoneShade', 0, -.292, -.45, 12.32, .064, 12.02);
  for (const side of [-1, 1]) {
    box('lapis', side * 3.675, -.032, 0, .22, .12, 8.55);
    box('silver', side * 3.57, .037, 0, .027, .022, 8.25);
    box('stonePale', side * 3.79, .035, 0, .047, .065, 8.57);
    box('recess', side * 4.2, -.20, 0, .78, .18, 8.65);
    box('stoneShade', side * 4.64, -.03, 0, .11, .25, 8.72);
    box('silver', side * 4.64, .105, 0, .13, .025, 8.75);
    box('stone', side * 5.35, -.075, -.08, 1.26, .22, 9.8);
    box('stoneDark', side * 6.08, -.08, -.22, .18, .45, 10.1);
    box('stonePale', side * 6.08, .158, -.22, .26, .055, 10.15);
    for (let i = 0; i < 17; i++) {
      const z = -4 + i * .5;
      put('gem', 'silver', side * 3.685, .045, z, .074, .019, .074, 0, Math.PI / 4);
      if (i % 4 === 0) disk('gem', side * 3.685, .062, z, .029, .012);
    }
    for (let i = 0; i < 16; i++) {
      const z = -4.6 + i * .62;
      box(i % 3 === 0 ? 'stoneShade' : 'stone', side * 5.34, .052, z, 1.18, .035, .60);
      if (i % 3 === 1) star(side * 5.35, .074, z, .12, 'tarnish');
    }
    // Stone water mouths, repeated along the perimeter like the concept art.
    for (const z of [-2.75, 0, 2.75]) {
      box('stoneDark', side * 5.04, .36, z, .88, .77, .93);
      box('stone', side * 5.04, .77, z, .99, .11, 1.04);
      box('lapis', side * 4.91, .843, z, .81, .036, .67);
      box('stonePale', side * 5.00, .92, z, .96, .075, .12);
      for (const sign of [-1, 1]) {
        box('stonePale', side * 4.99, .90, z + sign * .33, .95, .12, .12);
        box('silver', side * 4.98, .966, z + sign * .33, .96, .016, .13);
      }
      box('stoneShade', side * 4.67, .90, z, .14, .14, .55);
      box('recess', side * 4.591, .868, z, .018, .105, .38);
    }
  }
  // Pale lips and inset rosettes across the front and rear. The approach is
  // deliberately low: a close phone camera may look over it at any time.
  for (const z of [-4.25, 4.25]) {
    box('lapis', 0, -.042, z, 7.57, .12, .25);
    box('stonePale', 0, .028, z + Math.sign(z) * .11, 7.61, .045, .038);
    box('silver', 0, .025, z - Math.sign(z) * .10, 7.58, .020, .025);
    for (const x of [-3, -2, -1, 0, 1, 2, 3]) star(x, .034, z, x === 0 ? .12 : .07);
  }
  for (let i = 0; i < 3; i++) {
    const z = 4.67 + i * .31, y = -.12 - i * .10;
    box('stone', 0, y - .08, z, 7.7 + i * .45, .15, .34);
    box('silver', 0, y + .003, z + .14, 7.7 + i * .45, .018, .035);
  }

  // Twin tiered fountains are geometric bowls with moving water added by FX.
  for (const x of [-2.45, 2.45]) {
    const z = -5.3;
    disk('stoneDark', x, -.10, z, .84, .24);
    disk('stonePale', x, .012, z, .84, .06);
    put('bowl', 'stone', x, .10, z, .79, .15, .79);
    disk('silver', x, .185, z, .81, .027);
    disk('lapis', x, .05, z, .65, .015);
    put('tapered', 'stone', x, .45, z, .13, .56, .13);
    disk('silver', x, .62, z, .19, .05);
    put('bowl', 'stonePale', x, .735, z, .38, .17, .38);
    disk('silver', x, .825, z, .39, .025);
    disk('lapis', x, .68, z, .29, .015);
    put('cone', 'stonePale', x, 1.015, z, .06, .35, .06);
    for (let k = 0; k < 12; k++) {
      const a = k * TAU / 12;
      put('gem', k % 3 === 0 ? 'gem' : 'silver', x + Math.cos(a) * .80,
        .17, z + Math.sin(a) * .80, .035, .057, .035, 0, -a);
    }
  }
  // A processional stair leads through an open arcade. Every riser has depth,
  // and each column is fluted rather than a painted prop card.
  for (let i = 0; i < 7; i++) {
    const z = -4.54 - i * .34, y = -.13 + i * .10;
    box('stone', 0, y, z, 2.94 + i * .045, .2, .36);
    box('silver', 0, y + .105, z + .145, 3.0 + i * .045, .018, .035);
    box('lapis', 0, y + .108, z, 1.42, .013, .30);
    for (const s of [-1, 1]) box('tarnish', s * .74, y + .12, z, .024, .014, .31);
  }
  box('stoneShade', 0, .46, -7.18, 10.7, .45, 1.72);
  box('stonePale', 0, .704, -7.18, 10.85, .055, 1.82);
  const mainArch = arch(4.65, .02, 1.90, .27, .62);
  const mainInlay = arch(4.76, .02, 1.96, .045, .045);
  for (const x of [-2.325, 2.325]) column(x, -7.55, 2.00, .34, .72);
  put(mainArch, 'stonePale', 0, 3.39, -7.55);
  put(mainInlay, 'silver', 0, 3.38, -7.20);
  for (const side of [-1, 1]) {
    const x = side * 4.62;
    column(x, -7.55, 2.55, .37, .72);
    box('stone', side * 3.45, 3.37, -7.55, 1.7, .16, .57);
    box('silver', side * 3.45, 3.47, -7.22, 1.7, .025, .04);
    put('cone', 'stonePale', x, 4.14, -7.55, .32, .60, .32);
    put('gem', 'gem', x, 4.43, -7.55, .07, .10, .07);
    // The shallow wing wall carries a band of geometric inlay, not lettering.
    box('stoneShade', side * 5.05, 1.10, -8.09, 3.35, .8, .45);
    box('stonePale', side * 5.05, 1.54, -8.09, 3.5, .09, .59);
  }

  // Asymmetric broken colonnades give the court a long history and a readable
  // silhouette, while leaving the approach and all 56 squares unobstructed.
  const smallArch = arch(2.00, .02, .92, .19, .42);
  for (const side of [-1, 1]) {
    for (const [z, h] of [[-4.35, 2.7], [-1.15, 2.25], [2.3, 1.25]]) {
      column(side * 6.14, z, h, .26, .10, z > 1);
    }
    const rearX = side * 7.6;
    for (const offset of [-1, 1]) column(rearX + offset, -7.0, 1.75, .23, -.10);
    put(smallArch, 'stone', rearX, 2.32, -7.0);
    box('stonePale', rearX, 3.28, -7.0, 2.45, .13, .55);
    // A fallen section outside the low approach still reads as volumetric stone.
    put('column', 'stoneShade', side * 7.13, .15, 2.6, .24, 1.55, .24, Math.PI / 2, .25 * side, .13);
    box('stone', side * 6.85, .03, 3.75, .6, .29, .5, .32);
  }

  // Six carved braziers. FX roots at their real bowl surfaces so a flame never
  // floats above its own support when it leans in the wind.
  const braziers = [];
  for (const side of [-1, 1]) {
    for (const z of [-3.65, 3.65]) braziers.push([side * 4.65, .85, z]);
    braziers.push([side * 3.0, 1.90, -6.2]);
  }
  for (const [x, top, z] of braziers) {
    const h = top - .18;
    box('stoneDark', x, .08, z, .57, .18, .57);
    box('stone', x, h / 2 + .09, z, .38, h - .12, .38);
    for (const s of [-1, 1]) box('tarnish', x + s * .18, h / 2 + .09, z, .022, h - .19, .26);
    box('stonePale', x, h, z, .57, .09, .57);
    put('bowl', 'silver', x, top - .085, z, .30, .15, .30);
    disk('recess', x, top - .022, z, .265, .015);
  }

  // Cypress and lavender are real clustered shapes. Only their upper foliage
  // and flower heads sway; the stone planters remain perfectly still.
  for (const side of [-1, 1]) {
    for (const [i, z] of [-5.3, -2.2, 1.1, 4.0].entries()) {
      const x = side * (6.7 + (i % 2) * .4), h = 1.9 + R() * .7;
      put('column', 'stoneDark', x, .48, z, .045, 1.1, .045);
      put('leaf', 'cypress', x, .65 + h / 2, z, .24, h / 2, .24, 0, R() * 6, 0, .008);
      put('leaf', 'leaf', x + .04 * side, 1.05 + h * .35, z + .025, .13, h * .34, .14, 0, .3, 0, .012);
    }
    for (let i = 0; i < (lite ? 24 : 42); i++) {
      const x = side * (5.55 + R() * .36), z = -4.6 + R() * 9;
      const h = .13 + R() * .24;
      put('leaf', 'leaf', x, .12, z, .17, .10, .18, 0, R() * 6);
      put('column', 'cypress', x, .18 + h / 2, z, .012, h, .012);
      put('leaf', i % 3 ? 'lavender' : 'violet', x, .18 + h, z,
        .045, .085, .045, 0, R() * 6, 0, .035);
    }
  }

  // Three irregular mountain ranges carry their colour in the vertices:
  // lavender haze behind, blue slate nearer the court. Eroded shoulders join
  // each summit into a continuous mass rather than a row of separate cones.
  const rangeSpecs = [
    {name: 'sapphire-distant-ridge', width: 84, depth: 18, z: -39, seed: 3,
      peaks: [[-38, 10, 7], [-26, 14, 8], [-12, 8, 9], [1, 13, 9], [16, 15, 7], [32, 11, 11]],
      low: 0x536288, high: 0xa5a4bf},
    {name: 'sapphire-citadel-ridge', width: 68, depth: 18, z: -29, seed: 8,
      peaks: [[-29, 9, 8], [-17, 12, 6], [-4, 5, 7], [10, 8.3, 9], [25, 9, 10]],
      low: 0x30456d, high: 0x8898b8},
    {name: 'sapphire-near-ridge', width: 60, depth: 15, z: -19.5, seed: 15,
      peaks: [[-27, 5.8, 8], [-15, 4.2, 7], [0, 1.8, 10], [18, 3.8, 7], [28, 6.5, 6]],
      low: 0x253b5e, high: 0x6e83a5},
  ];
  const ranges = rangeSpecs.map(spec => mountainRange({...spec, lite, material: P.mountain}));
  for (const range of ranges) root.add(range.mesh);

  // The citadel grows out of its ridge. Narrow terraces follow the crest;
  // exposed arches and piers meet real terrain instead of a floating slab.
  const windows = [];
  function lancet(x,y,z,w,h,d) {
    windows.push([x,y,z+d*.5+.012,w,h]);
    box('recess',x,y,z,w,h,d);
  }
  const citadelArch = arch(1.62, .02, 1.10, .17, .49);
  for (let i = 0; i < 8; i++) {
    const x = 2.9 + i * 1.55, z = -28.5 + Math.sin(i * .52) * .75;
    const rock = ranges[1].height(x, z), terrace = rock + 1.48;
    put(citadelArch, 'citadel', x, terrace - 1.09, z);
    box('citadelShade', x, terrace + .08, z, 1.67, .16, 1.2);
    box('citadel', x, terrace + .205, z + .49, 1.70, .075, .24);
    for (const s of [-1, 1]) {
      const px = x + s * .72, footing = ranges[1].height(px, z) - .18;
      const h = Math.max(.4, terrace - .88 - footing);
      box('citadelShade', px, footing + h / 2, z, .32, h, .75);
      box('citadel', px, terrace - .83, z + .015, .38, .13, .81);
    }
    if (i === 0 || i === 7 || i % 2 === 1) {
      const h = 1.5 + R() * 2.05, radius = .25 + R() * .12;
      put('column', 'citadel', x, terrace + .20 + h / 2, z - .22, radius, h, radius);
      disk('citadelShade', x, terrace + h + .23, z - .22, radius * 1.17, .14);
      put('cone', 'lapis', x, terrace + h + .83, z - .22, radius * 1.22, 1.1, radius * 1.22);
      put('gem', 'silver', x, terrace + h + 1.45, z - .22, .04, .19, .04);
      for (let j = 0; j < 2; j++) lancet(x, terrace + .70 + j * .70,
        z + radius - .215, .09, .34, .019);
    }
  }
  const keepX = 9.3, keepZ = -30.2, keepBase = ranges[1].height(keepX, keepZ) - .06;
  box('citadelShade', keepX, keepBase + .45, keepZ, 4.1, .90, 2.8);
  box('citadel', keepX, keepBase + 2.1, keepZ, 2.45, 3.3, 1.9);
  box('citadelShade', keepX, keepBase + 3.82, keepZ, 2.7, .18, 2.04);
  box('lapis', keepX, keepBase + 3.98, keepZ, 2.36, .15, 1.74);
  for (const s of [-1, 1]) {
    const x = keepX + s * 1.45, h = s < 0 ? 4.7 : 5.45;
    put('column', 'citadel', x, keepBase + h / 2, keepZ + .1, .34, h, .34);
    disk('citadelShade', x, keepBase + h, keepZ + .1, .42, .18);
    put('cone', 'lapis', x, keepBase + h + .85, keepZ + .1, .44, 1.55, .44);
    put('gem', 'silver', x, keepBase + h + 1.72, keepZ + .1, .05, .24, .05);
    for (let j = 0; j < 4; j++) lancet(x, keepBase + .8 + j * .88,
      keepZ + .443, .12, .42, .018);
  }
  for (let i = 0; i < 5; i++) {
    const x = keepX - .94 + i * .47;
    lancet(x, keepBase + 2.40, keepZ + .957, .19, 1.06, .023);
    box('citadel', x - .15, keepBase + 2.39, keepZ + .99, .055, 1.27, .10);
    put('cone', 'citadel', x, keepBase + 4.25 + (i === 2 ? .55 : 0), keepZ,
      .20, i === 2 ? 1.4 : .38, .20);
  }
  // A broken secondary outpost makes the skyline asymmetrical.
  for (let i = 0; i < 4; i++) {
    const x = -20.0 + i * .86, z = -29.1, baseY = ranges[1].height(x, z) - .1;
    const h = [1.6, 2.7, 1.2, 2.1][i];
    box('citadelShade', x, baseY + h / 2, z, .52, h, .78);
    box('citadel', x, baseY + h, z, .65, .11, .87);
  }

  const waterLayout = sapphireWaterLayout({lite});
  const banks=buildSapphireLandscape({root, materials: P, geometry, put, arch, layout: waterLayout, lite});
  buildSapphireOrnaments({root, materials: P, geometry, put, arch, ranges,
    layout: waterLayout, lite});

  // One instanced draw per geometry/material pair, regardless of stone count.
  let instanceCount = 0;
  for (const {g, m, items, name} of batches.values()) {
    const mesh = new T.InstancedMesh(g, m, items.length);
    mesh.name = 'sapphire-' + name;
    // Submerged rock, moss and thin reeds do not need another shadow draw.
    mesh.castShadow = ![P.wetRock, P.moss, P.reed].includes(m); mesh.receiveShadow = true;
    items.forEach((item, i) => mesh.setMatrixAt(i, item.matrix));
    const animated = items.flatMap((item, i) => item.wind ? [{...item, index: i}] : []);
    if (animated.length) { mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); moving.push([mesh, animated]); }
    mesh.computeBoundingSphere(); root.add(mesh); instanceCount += items.length;
  }

  const sky = new T.Mesh(new T.SphereGeometry(68, 24, 16), new T.ShaderMaterial({
    uniforms: {zenith: {value: new T.Color(0x101735)}, horizon: {value: new T.Color(0x6a7099)}},
    vertexShader: 'varying vec3 vDirection;void main(){vDirection=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 zenith;uniform vec3 horizon;varying vec3 vDirection;void main(){float h=pow(clamp(vDirection.y,0.,1.),.45);gl_FragColor=vec4(mix(horizon,zenith,h),1.);}',
    side: T.BackSide, depthWrite: false, fog: false,
  }));
  sky.name = 'sapphire-night-sky'; sky.renderOrder = -3; root.add(sky);
  const moon = new T.Mesh(new T.SphereGeometry(3.3, lite ? 20 : 32, lite ? 12 : 20), P.moon);
  moon.name = 'sapphire-moon'; moon.position.fromArray(MOON); moon.rotation.y = .5; root.add(moon);

  const fx = createSapphireEffects({root, lite, still, moonPosition:MOON, landscape: waterLayout});
  root.userData.sapphireArchitecture = {instances: instanceCount, batches: batches.size,
    fountains: 2, spillways: 6, braziers: braziers.length, mountainRanges: ranges.length,
    terrainBoundCitadel: true, moon: moon.position.toArray()};
  let phase = 'planning';
  function update(t) {
    const time = t;
    for (const [mesh, list] of moving) {
      for (const p of list) {
        dummy.position.set(p.x, p.y, p.z); dummy.scale.set(p.sx, p.sy, p.sz);
        dummy.rotation.set(p.rx + Math.sin(time * .68 + p.x + p.z) * p.wind * .35,
          p.ry, p.rz + Math.sin(time * .84 + p.x * .7 + p.z * .31) * p.wind);
        dummy.updateMatrix(); mesh.setMatrixAt(p.index, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    fx.update(time);
    if (court?.root.visible) court.tick(time);
  }
  function setPhase(value) {
    phase = value; root.userData.phase = value; fx.setPhase(value);
  }
  let guardians, court;
  function setNocturne(enabled) {
    if (enabled && !guardians) {
      guardians = makeGuardians(P,lite);
      const maps=nocturneMaps(), water=fx.water.material.uniforms;
      court = nocturneCourt(lite,windows,maps,water,still);
      dressStone(P,maps,court.clock,water.uNocturne);
      court.root.add(firs(lite,ranges,banks.height,court.clock,maps));
      root.add(guardians,court.root);
    }
    if(!enabled)court?.respond(null);
    if (guardians) guardians.visible = court.root.visible = enabled;
    P.mountain.color.set(enabled ? 0x9facd0 : 0xffffff);
    fx.water.material.uniforms.uNocturne.value = enabled ? 1 : 0;
  }
  let disposed = false;
  function dispose() {
    if (disposed) return; disposed = true;
    stopLoading();
    fx.dispose?.();
    const gs = new Set(Object.values(geometry)), ms = new Set(Object.values(P)), ts = new Set(textures);
    root.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry) gs.add(o.geometry);
      for (const m of [].concat(o.material || [])) {
        ms.add(m);
        for (const value of Object.values(m)) if (value?.isTexture) ts.add(value);
        for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture) ts.add(u.value);
      }
    });
    gs.forEach(g => g.dispose()); ms.forEach(m => m.dispose()); ts.forEach(t => t.dispose());
  }
  update(0);
  return {root, A, daisMap, tileMap, tileColors: [0xc1cddd, 0x9baec7, 0xc8c4cf, 0xa6a5bb],
    tileRoughness: .70, tileMetalness: .16, update, setPhase, setNocturne,
    respond(event){if(court?.root.visible)court.respond(event);},
    placeShadows(figures){if(court?.root.visible)court.follow(figures);},
    lighting: (board, t) => fx.lighting(board, t), dispose,
    get phase() { return phase; }};
}
