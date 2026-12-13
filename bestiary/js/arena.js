// =====================================================================
// AGORA · BESTIARY — the setting round the floor, one per region: the ground, the sky, the light, and the trees,
// rocks, ruins and water that make each fight look as if it happens somewhere. Everything is built from simple
// shapes in code (no downloads, nothing to pay for), drawn with instancing so a phone stays quick.
// Props keep out of the floor, the bench and the view between the camera and the floor, so the squares stay clear.
// A Meshy scene can be added later: drop models/arena/<region>.glb in and it is placed round the floor too.
// =====================================================================
import * as THREE from 'three';
import {burn} from './firelight.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ROWS} from './sim.js';
import {mesoKinds, mesoMaterials, mesoScene, mesoSand, mesoPaving, MESO_TALL, MESO_LOW} from './arena-mesopotamia.js';
import {CODE_TEXTURES} from './arena-textures.js';
// a page can ask for the drawn ground and floor-stone textures of arena-textures.js in the regions with no painting (the modes prototype does)
export const arenaLook = {codeTextures: false};

// ---------------------------------------------------------------------- a seeded random, so each setting looks the same every time
function rand(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, z) { // smooth value noise
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const M = (c, o = {}) => new THREE.MeshStandardMaterial({color: new THREE.Color(c), roughness: .85, metalness: 0, flatShading: true, ...o});
const G = {
  cyl: (r1, r2, h, s = 6) => new THREE.CylinderGeometry(r1, r2, h, s),
  cone: (r, h, s = 7) => new THREE.ConeGeometry(r, h, s),
  blob: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  rock: r => new THREE.DodecahedronGeometry(r, 0),
};
const mx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

// ---------------------------------------------------------------------- prop kinds: each is a list of parts [geometry, material, matrix]
// Parts are drawn with one InstancedMesh each, so a hundred trees cost a handful of draw calls.
function kinds(P) {
  const K = {};
  K.pine = [[G.cyl(.07, .11, .9), P.bark, mx(0, .45)], [G.cone(.62, 1.2), P.needle, mx(0, 1.25)], [G.cone(.48, 1), P.needle, mx(0, 1.8)], [G.cone(.32, .8), P.needle, mx(0, 2.3)]];
  K.cypress = [[G.cyl(.05, .08, .5), P.bark, mx(0, .25)], [G.blob(.32, 1), P.cypress, mx(0, 1.35, 0, 0, 0, 0, .9, 3.2, .9)]];
  K.oak = [[G.cyl(.1, .16, 1.2), P.bark, mx(0, .6)], [G.blob(.6, 1), P.leaf, mx(0, 1.55, 0, 0, 0, 0, 1.2, .9, 1.1)], [G.blob(.45, 1), P.leaf2, mx(.45, 1.35, .1)], [G.blob(.42, 1), P.leaf, mx(-.4, 1.4, -.15)]];
  K.jungle = [[G.cyl(.09, .17, 2.4), P.bark, mx(0, 1.2)], [G.blob(.75, 1), P.leaf, mx(0, 2.7, 0, 0, 0, 0, 1.4, .7, 1.3)], [G.blob(.6, 1), P.leaf2, mx(.55, 2.35, .2, 0, 0, 0, 1, .7, 1)], [G.blob(.55, 1), P.leaf, mx(-.5, 2.45, -.25, 0, 0, 0, 1, .75, 1)],
    [G.cyl(.015, .015, 1.4, 4), P.vine, mx(.35, 1.75, .3)], [G.cyl(.015, .015, 1.1, 4), P.vine, mx(-.3, 1.9, .2)]];
  K.palm = (() => { const out = [[G.cyl(.06, .1, .9), P.bark, mx(0, .45, 0, 0, 0, .06)], [G.cyl(.05, .07, .9), P.bark, mx(.06, 1.3, 0, 0, 0, .14)], [G.cyl(.045, .055, .8), P.bark, mx(.17, 2.05, 0, 0, 0, .2)]];
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; out.push([G.box(.9, .02, .22), P.frond, mx(.25 + Math.cos(a) * .42, 2.35, Math.sin(a) * .42, 0, -a, -.45)]); }
    return out; })();
  K.baobab = [[G.cyl(.32, .48, 2.2, 8), P.baobab, mx(0, 1.1)], [G.cyl(.05, .12, .9, 5), P.baobab, mx(.35, 2.4, 0, 0, 0, -.7)], [G.cyl(.05, .12, .9, 5), P.baobab, mx(-.35, 2.4, .1, 0, 0, .7)], [G.cyl(.05, .1, .8, 5), P.baobab, mx(0, 2.5, -.3, .7)],
    [G.blob(.32, 0), P.leaf2, mx(.7, 2.8, 0)], [G.blob(.3, 0), P.leaf2, mx(-.7, 2.8, .1)], [G.blob(.28, 0), P.leaf2, mx(0, 2.9, -.6)]];
  K.fern = (() => { const out = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; out.push([G.cone(.11, .7, 4), P.fern, mx(Math.cos(a) * .22, .22, Math.sin(a) * .22, Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1, 1, 1, .35)]); } return out; })();
  K.bush = [[G.blob(.35, 1), P.leaf2, mx(0, .25, 0, 0, 0, 0, 1.2, .8, 1)], [G.blob(.25, 1), P.leaf, mx(.28, .2, .1)]];
  K.reeds = (() => { const out = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .08 + (i % 3) * .07; out.push([G.cyl(.012, .02, .9 + (i % 3) * .25, 4), P.reed, mx(Math.cos(a) * r, .5, Math.sin(a) * r, (i % 2 - .5) * .2, 0, (i % 3 - 1) * .15)]); } out.push([G.cyl(.03, .03, .14, 5), P.bark, mx(.08, 1.1, 0)]); return out; })();
  K.bamboo = (() => { const out = []; for (let i = 0; i < 6; i++) { const a = i * 2.2, r = .1 + (i % 3) * .09, h = 2.6 + (i % 3) * .6; out.push([G.cyl(.035, .04, h, 5), P.bamboo, mx(Math.cos(a) * r, h / 2, Math.sin(a) * r, 0, 0, (i % 2 - .5) * .08)]); out.push([G.box(.5, .015, .1), P.leaf, mx(Math.cos(a) * r + .15, h - .2, Math.sin(a) * r, 0, a, -.4)]); } return out; })();
  K.blossom = [[G.cyl(.07, .12, 1.1), P.bark, mx(0, .55, 0, 0, 0, .12)], [G.cyl(.04, .06, .7), P.bark, mx(.25, 1.2, 0, 0, 0, -.7)], [G.blob(.5, 1), P.blossom, mx(.1, 1.55, 0, 0, 0, 0, 1.3, .75, 1.2)], [G.blob(.36, 1), P.blossom2, mx(.6, 1.4, .15)], [G.blob(.32, 1), P.blossom, mx(-.35, 1.35, -.2)]];
  K.rock = [[G.rock(.5), P.rock, mx(0, .18, 0, 0, 0, 0, 1, .7, 1)]];
  K.mossrock = [[G.rock(.5), P.rock, mx(0, .18, 0, 0, 0, 0, 1, .7, 1)], [G.blob(.42, 0), P.moss, mx(0, .36, 0, 0, 0, 0, 1, .3, 1)]];
  K.column = [[G.cyl(.22, .24, .12, 12), P.marble, mx(0, .06)], [G.cyl(.17, .19, 2.4, 12), P.marble, mx(0, 1.32)], [G.box(.5, .14, .5), P.marble, mx(0, 2.58)]];
  K.broken = [[G.cyl(.22, .24, .12, 12), P.marble, mx(0, .06)], [G.cyl(.17, .19, .9, 12), P.marble, mx(0, .55, 0, 0, 0, .05)], [G.cyl(.17, .17, .7, 12), P.marble, mx(.55, .17, .2, 0, .4, Math.PI / 2)]];
  K.mudwall = [[G.box(1.6, .8, .35), P.mud, mx(0, .4)], [G.box(.3, .2, .36), P.mud, mx(-.55, .9)], [G.box(.3, .2, .36), P.mud, mx(0, .9)], [G.box(.3, .2, .36), P.mud, mx(.55, .9)]];
  K.dune = [[G.blob(1, 1), P.sand, mx(0, -.1, 0, 0, 0, 0, 2.2, .45, 1.4)]];
  K.lantern = [[G.box(.3, .1, .3), P.stone, mx(0, .05)], [G.cyl(.06, .08, .6, 6), P.stone, mx(0, .4)], [G.box(.34, .26, .34), P.stone, mx(0, .83)], [G.cone(.3, .2, 4), P.stone, mx(0, 1.06, 0, 0, Math.PI / 4)]];
  K.grass = (() => { const out = []; for (let i = 0; i < 5; i++) { const a = i * 1.3; out.push([G.cone(.04, .3 + (i % 2) * .12, 3), P.grass, mx(Math.cos(a) * .08, .15, Math.sin(a) * .08, (i % 2 - .5) * .4, 0, (i % 3 - 1) * .3)]); } return out; })();
  K.flower = [[G.cyl(.01, .01, .25, 3), P.grass, mx(0, .12)], [G.blob(.05, 0), P.flower, mx(0, .27)]];
  return K;
}

// ---------------------------------------------------------------------- the four settings
// sky: [top, horizon]; fog: [colour, near, far]; sun: [colour, strength, x, y, z]; hemi: [sky, ground, strength]
// ground: base colour and a second colour for patches; water: where a river or pond lies; spots: corner lights
const AREAS = {
  hall: {sky: [0x07060a, 0x07060a], fog: [0x07060a, 16, 30], sun: [0xffe2b0, 2.2, -4, 10, 6], hemi: [0xffe7c2, 0x1a1420, .9], exposure: 1.05,
    ground: null, dais: 0x2a2228, light: 'brazier', glow: 0xff9a4a},
  europe: { // Olympus marble on a green hill, the northern pines on one side and the Wildwood on the other
    sky: [0x5f86b8, 0xd4dfe2], fog: [0xbcc9cf, 18, 56], sun: [0xfff1d8, 2.4, -6, 11, 5], hemi: [0xe4ecff, 0x46553a, 1.05], exposure: 1.02,
    ground: [0x5a7a42, 0x7d8a52], hills: 2.4, dais: 0xcfc8bc, light: 'tripod', glow: 0xffb060, motes: [0xfff4d0, 40, 'drift'],
    mountains: [0x8c9cac, 0xeef2f6], water: {kind: 'sea', col: 0x3d78a0, x: [14, 60], z: [-60, 60]},
    paint: {bark: 0x5a4030, needle: 0x2f5a3a, cypress: 0x2d4e2a, leaf: 0x4f7a34, leaf2: 0x3d6a2c, rock: 0x9a958c, moss: 0x5e7a3a, marble: 0xeeeae2, grass: 0x6a8a44, flower: 0xe8d070},
    place(add, R) {
      // marble colonnade behind and beside the floor
      for (const [x, z, k] of [[-6.2, -5.6, 'column'], [-3.2, -6.5, 'column'], [0, -6.9, 'broken'], [3.2, -6.5, 'column'], [6.2, -5.6, 'column'], [-7, -1.5, 'broken'], [7, -1.7, 'column'], [-7.2, 2.6, 'column'], [7.3, 2.4, 'broken']]) add(k, x, z, 1, R() * 6);
      // the temple far behind, on the hill
      add('temple', 0, -14, 1, 0);
      add('forest', 'pine', [-22, -6.2], [-18, 7], 46, .9, 1.5);   // the North: pines on the left
      add('forest', 'oak', [6.2, 22], [-18, 7], 30, .9, 1.4);       // the Wildwood: oaks on the right
      add('forest', 'cypress', [-7, 7], [-12, -7.5], 10, .9, 1.4);
      add('scatter', 'rock', 24, 6.2, 18, .4, 1.1);
      add('scatter', 'bush', 26, 6.2, 16, .7, 1.2);
      add('scatter', 'grass', 120, 5.8, 20, .9, 1.6);
      add('scatter', 'flower', 70, 5.8, 16, .8, 1.3);
    }},
  africa: { // deep jungle on a brown river: tall trees, palms, ferns, a baobab in a clearing, fireflies
    sky: [0x3d5f3e, 0xa6bb86], fog: [0x6d8a5c, 11, 38], sun: [0xffe0a0, 2.1, 5, 11, 4], hemi: [0xd6ecb0, 0x2a361c, 1.1], exposure: 1.06,
    ground: [0x3e4a22, 0x5a4a2a], hills: 1.6, dais: 0x5a3e28, light: 'firebowl', glow: 0xff9040, motes: [0xd8ff7a, 70, 'firefly'],
    water: {kind: 'river', col: 0x5a6a4a, axis: 'x', at: -9.5, w: 2.6},
    paint: {bark: 0x4a3524, leaf: 0x2f6a2a, leaf2: 0x3f7f30, vine: 0x2d5220, frond: 0x4c8a34, baobab: 0x8a7462, fern: 0x3a7a2e, rock: 0x6a6658, moss: 0x4a7a2a, reed: 0x8a9a4a, grass: 0x4e7a2c, flower: 0xff7a5a},
    place(add, R) {
      add('forest', 'jungle', [-24, 24], [-22, -11.4], 50, .9, 1.6);   // the far bank
      add('forest', 'jungle', [-22, -6.4], [-8, 7], 26, .8, 1.4);
      add('forest', 'jungle', [6.4, 22], [-8, 7], 26, .8, 1.4);
      add('forest', 'palm', [-12, 12], [-8.2, -5.8], 9, .9, 1.3);
      add('forest', 'palm', [-12, -6.2], [-4, 6], 7, .9, 1.2); add('forest', 'palm', [6.2, 12], [-4, 6], 7, .9, 1.2);
      add('baobab', -9.5, 6.5, 1.1, .4); add('baobab', 10, 7, 1, 2);
      add('scatter', 'fern', 60, 5.6, 14, .8, 1.5);
      add('scatter', 'mossrock', 16, 6, 14, .5, 1.2);
      add('scatter', 'reeds', 26, 0, 0, .9, 1.3, 'bank');
      add('scatter', 'grass', 90, 5.8, 18, .9, 1.7);
      add('scatter', 'flower', 40, 5.8, 14, .8, 1.3);
    }},
  mideast: { // Mesopotamia at golden dusk: a plaza before a blue glazed gate, walls, a ziggurat, the river and a canal (arena-mesopotamia.js)
    sky: [0x34306a, 0xf6b070], fog: [0xe0a678, 22, 64], sun: [0xffd398, 2.42, -7, 9, 5], hemi: [0xb7dbff, 0x926450, 1.12], exposure: 1.03,
    ground: [0xd2ae74, 0xb89262], hills: 1, dais: 0xc8a272, daisMap: mesoPaving, groundMap: mesoSand, light: 'brazier', glow: 0xffa050, motes: [0xffe0b0, 55, 'drift'],
    water: [{kind: 'river', col: 0x4c7f7c, axis: 'z', at: -11.2, w: 3}, {kind: 'river', col: 0x56867c, axis: 'x', at: 8.6, w: .9, span: [-12, 30], y: -.6}],
    paint: {bark: 0x6a5038, bark2: 0x7e6244, frond: 0x6a8c3c, frond2: 0x58783a, leaf: 0x5a7a3a, reed: 0xc4ac6a, reed2: 0xa88e56, rock: 0xc09a6a, rock2: 0xa8845a,
      mud: 0xc69c6a, mud2: 0xa87e52, plaster: 0xdcc096, sand: 0xd4b078, grass: 0x9a9448, flower: 0xd8504a, date: 0xd06a22, wood: 0x6a4a30,
      cloth: 0xb8402e, cloth2: 0xeadcb8, clay: 0xb8683c, clay2: 0x9a5434, bitumen: 0x2a2420},
    materials: mesoMaterials, kinds: mesoKinds, scene: mesoScene,
    place() {}},
  asia: { // a misty mountain garden at dawn: bamboo, blossom, a pond, a torii gate and a pagoda
    sky: [0x7e93b4, 0xf0dcd2], fog: [0xd4cfd2, 14, 46], sun: [0xffd8c8, 2.1, 6, 10, 4], hemi: [0xf4eaff, 0x3a4636, 1.05], exposure: 1.04,
    ground: [0x4f6a3e, 0x6a7a4a], hills: 1.8, dais: 0x4a3226, light: 'lantern', glow: 0xffc070, motes: [0xffc0d8, 60, 'petal'],
    mountains: [0x8a9a9a, 0xdfe6e6], karst: true, water: {kind: 'pond', col: 0x5a8a8e, x: 11, z: 3, r: 4.2},
    paint: {bark: 0x4a3428, bamboo: 0x7a9a4a, leaf: 0x5a8a3a, leaf2: 0x4a7a32, blossom: 0xf4b8cc, blossom2: 0xf8d0dc, rock: 0x8a8c86, moss: 0x5a7a3a, stone: 0x9a9890, reed: 0x7a8a4a, grass: 0x5a7a3a, flower: 0xf0a0c0},
    place(add, R) {
      add('torii', 0, -7.2, 1, 0);
      add('pagoda', -8, -15, 1.1, .3);
      add('forest', 'bamboo', [-20, -6.2], [-18, 7], 36, .9, 1.4);
      add('forest', 'blossom', [6.2, 20], [-16, -1.5], 14, .9, 1.4);
      add('forest', 'blossom', [-6, 7], [-14, -8], 7, .9, 1.3);
      add('forest', 'pine', [-12, 22], [-28, -16], 22, 1, 1.6);
      add('scatter', 'mossrock', 18, 6.2, 16, .5, 1.3);
      add('scatter', 'reeds', 16, 0, 0, .8, 1.2, 'bank');
      add('scatter', 'grass', 80, 5.8, 18, .8, 1.4);
      add('scatter', 'flower', 40, 5.8, 14, .7, 1.2);
    }},
};

// The floor, bench and the view from the camera to the floor must stay clear; this is the shape to keep out of.
// The floor runs z ±(ROWS/2), the bench sits just in front of it, and the camera looks from further in front, so
// in front of the bench (toward the camera) only low things may go.
const FRONT = ROWS / 2 + 2.7, BACK = -(ROWS / 2 + .7);
const KEEP = (x, z, tall) => (Math.abs(x) < 4.9 && z > BACK && z < FRONT) || (tall && Math.abs(x) < 7.2 && z > FRONT - 1.9) || (tall && Math.abs(x) < 5.6 && z > BACK - .3);
const CORNERS = (() => { const bz = ROWS / 2 + .4; return [[-4.6, -bz], [4.6, -bz], [-4.6, bz + .2], [4.6, bz + .2]]; })();
const ART = '../art/bestiary/arena/';

const loader = new THREE.TextureLoader(), cache = {};
// load a painting from art/bestiary/arena/ if it exists; nothing happens if it doesn't
function tex(name, use) {
  const ok = t => { const c = t.clone(); c.needsUpdate = true; use(c); };
  if (cache[name] === null) return; if (cache[name]) return ok(cache[name]);
  loader.load(ART + name, t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; cache[name] = t; ok(t); }, undefined, () => { cache[name] = null; });
}
export const arenaTexture = tex;
// a page that lives deeper than bestiary/ (the modes prototype) points the paintings back up a level
export const arenaArtPath = p => loader.setPath(p);

export function buildArena(mode, onModel) {
  const A = AREAS[mode] || AREAS.hall, R = rand([...String(mode)].reduce((s, c) => s * 31 + c.charCodeAt(0), 7));
  const root = new THREE.Group(); root.name = 'arena';
  const flames = [], lights = [], updates = [];
  const P = {}; for (const [k, c] of Object.entries(A.paint || {})) P[k] = M(c, k === 'marble' ? {roughness: .55} : k === 'blossom' || k === 'blossom2' ? {roughness: .9} : {});
  P.stone ||= M(0x8a8680);
  if (A.materials) A.materials(P);

  // ------------------------------------------------ sky dome: a gradient from the horizon up, drawn behind everything
  const skyGeo = new THREE.SphereGeometry(70, 24, 12), top = new THREE.Color(A.sky[0]), hor = new THREE.Color(A.sky[1]), col = [];
  const pos = skyGeo.attributes.position; for (let i = 0; i < pos.count; i++) { const k = Math.max(0, pos.getY(i) / 70); col.push(...hor.clone().lerp(top, Math.pow(k, .6)).toArray()); }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false}));
  sky.renderOrder = -1; root.add(sky);
  const duskTint=new THREE.Color(0x848ac7);
  let backdrop;
  if(mode==='mideast') updates.push((t,night)=>{
    sky.material.color.set(0xffffff).lerp(duskTint,night);
    if(backdrop) backdrop.color.copy(sky.material.color);
  });

  // ------------------------------------------------ the ground: rolling, flat under the floor, cut by a river where there is one
  // water: one sheet or several (a river and a canal); a river can be limited to a span along its length
  const WS = [].concat(A.water || []), W = WS.length > 0;
  const wet = (W, x, z) => W.kind === 'river' ? Math.max(0, 1 - Math.abs((W.axis === 'x' ? z : x) - W.at) / (W.w / 2 + 1.2)) *
      (W.span ? Math.max(0, Math.min(1, (W.axis === 'x' ? x : z) - W.span[0] + 1, W.span[1] + 1 - (W.axis === 'x' ? x : z))) : 1) :
    W.kind === 'pond' ? Math.max(0, 1 - Math.hypot(x - W.x, z - W.z) / (W.r + 1)) : W.kind === 'sea' ? Math.max(0, Math.min(1, (x - W.x[0] + 2) / 4)) : 0;
  const inWater = (x, z) => WS.reduce((m, w) => Math.max(m, wet(w, x, z)), 0);
  const height = (x, z) => {
    const d = Math.hypot(x, (z - .5) * 1.1), flat = Math.max(0, Math.min(1, (d - 7.5) / 9));
    let h = (noise(x * .12, z * .12) - .4) * (A.hills || 1) * flat + Math.pow(Math.max(0, -z - 14) / 18, 1.6) * 2.2;
    const w = inWater(x, z); h = h * (1 - w) - w * 1.1;
    return h - .38;
  };
  if (A.ground) {
    const g = new THREE.PlaneGeometry(140, 140, 90, 90); g.rotateX(-Math.PI / 2);
    const gp = g.attributes.position, c0 = new THREE.Color(A.ground[0]), c1 = new THREE.Color(A.ground[1]), gc = [], tmp = new THREE.Color();
    for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); gp.setY(i, height(x, z));
      tmp.copy(c0).lerp(c1, Math.min(1, noise(x * .3 + 9, z * .3) * 1.3)).multiplyScalar(.9 + hash(x, z) * .14);
      if (inWater(x, z) > .3) tmp.lerp(new THREE.Color(0x5a4a34), .5); gc.push(...tmp.toArray()); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3)); g.computeVertexNormals();
    const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, flatShading: true, map: A.groundMap ? A.groundMap() : arenaLook.codeTextures && CODE_TEXTURES[mode] ? CODE_TEXTURES[mode].ground() : null})); ground.receiveShadow = true; root.add(ground);
    // ChatGPT's painted ground, if it has landed: tiled over the hills, the vertex colours kept as a light tint
    tex(mode + '-ground.jpg', t => { t.repeat.set(26, 26); const m = ground.material; m.map = t; m.color.set(0xffffff);
      const c = g.attributes.color; for (let i = 0; i < c.count; i++) { const k = .55 + .45 * (c.getX(i) + c.getY(i) + c.getZ(i)) / 3 / Math.max(.2, (c0.r + c0.g + c0.b) / 3); c.setXYZ(i, Math.min(1.1, k), Math.min(1.1, k), Math.min(1.1, k)); } c.needsUpdate = true; m.needsUpdate = true; });
  }
  // Distant channels share the same lighting, fog and shadows as the shore.
  WS.forEach((W, i) => {
    let geo, wx = 0, wz = 0;
    if (W.kind === 'river') { const len = W.span ? W.span[1] - W.span[0] + 2 : 140, mid = W.span ? (W.span[0] + W.span[1]) / 2 : 0;
      geo = W.axis === 'x' ? new THREE.PlaneGeometry(len, W.w + 1.6) : new THREE.PlaneGeometry(W.w + 1.6, len);
      if (W.axis === 'x') { wz = W.at; wx = mid; } else { wx = W.at; wz = mid; } }
    else if (W.kind === 'pond') { geo = new THREE.CircleGeometry(W.r + .4, 32); wx = W.x; wz = W.z; }
    else { geo = new THREE.PlaneGeometry(W.x[1] - W.x[0], 140); wx = (W.x[0] + W.x[1]) / 2 + 1; }
    geo.rotateX(-Math.PI / 2);
    const wm = new THREE.MeshStandardMaterial({color: W.col, roughness: .15, metalness: .25, transparent: true, opacity: .88});
    if(mode==='mideast') current(wm,W.axis==='x',updates);
    const y0 = W.y ?? -.62, water = new THREE.Mesh(geo, wm); water.position.set(wx, y0, wz); water.renderOrder = i; root.add(water);
    const base = new THREE.Color(W.col); updates.push(t => { wm.color.copy(base).offsetHSL(0, 0, Math.sin(t * .8 + i) * .025); water.position.y = y0 + Math.sin(t * .6 + i) * .015; });
  });
  // ChatGPT's painted distance, if it has landed: wrapped round the back on a tall ring, in front of the sky
  const hills = new THREE.Group(); root.add(hills);
  if (A.ground) tex(mode + '-backdrop.jpg', t => { t.repeat.set(4, 1); t.wrapT = THREE.ClampToEdgeWrapping;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 44, 48, 1, true), new THREE.MeshBasicMaterial({map: t, side: THREE.BackSide, fog: false, depthWrite: false}));
    backdrop=ring.material; backdrop.color.copy(sky.material.color); ring.position.y = 3.2; ring.renderOrder = -1; root.add(ring); hills.visible = false; });
  // far mountains: a ring of peaks behind, faded by the fog
  if (A.mountains) {
    const mm = M(A.mountains[0], {fog: true}), snow = M(A.mountains[1]);
    for (let i = 0; i < 14; i++) { const a = -Math.PI * .95 + i / 13 * Math.PI * .9 + (R() - .5) * .1, d = 44 + R() * 10, h = 8 + R() * 10;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (A.karst) { const p = new THREE.Mesh(G.cyl(1.6 + R(), 2.6 + R() * 1.5, h * 1.3, 7), mm); p.position.set(x, h * .65 - 1, z); hills.add(p);
        const cap = new THREE.Mesh(G.blob(2.2, 0), P.leaf || mm); cap.position.set(x, h * 1.3 - 1, z); cap.scale.set(1, .5, 1); hills.add(cap); }
      else { const p = new THREE.Mesh(G.cone(7 + R() * 5, h, 6), mm); p.position.set(x, h / 2 - 1, z); p.rotation.y = R() * 3; hills.add(p);
        const s = new THREE.Mesh(G.cone(2.2, h * .28, 6), snow); s.position.set(x, h - 1 - h * .14 + .02, z); s.rotation.y = p.rotation.y; hills.add(s); }
    }
  }

  // ------------------------------------------------ props, instanced by kind
  const K = kinds(P), batches = {}; if (A.kinds) Object.assign(K, A.kinds(P));
  const put = (kind, x, z, s = 1, ry = 0, sink = 0) => {
    if (!K[kind]) return; (batches[kind + (Math.hypot(x, z) < 11 ? '|near' : '|far')] ||= []).push(mx(x, height(x, z) - sink, z, 0, ry, 0, s));
  };
  const okAt = (x, z, kind) => { const tall = !['grass', 'flower', 'fern', 'rock', 'mossrock', ...MESO_LOW].includes(kind);
    if (KEEP(x, z, tall)) return false; if (W && inWater(x, z) > .45 && kind !== 'reeds' && kind !== 'sedge') return false; return true; };
  const bankAt = (x, z) => W && inWater(x, z) > .15 && inWater(x, z) < .6;
  const add = (what, ...a) => {
    if (what === 'forest') { // kind, x range, z range, count, min scale, max scale, 'bank' = only near the water
      const [kind, xr, zr, n, s0, s1, where] = a; let made = 0, tries = 0;
      while (made < n && tries++ < n * 30) { const x = xr[0] + R() * (xr[1] - xr[0]), z = zr[0] + R() * (zr[1] - zr[0]);
        if (!okAt(x, z, kind) || (where === 'bank' && !bankAt(x, z))) continue; put(kind, x, z, s0 + R() * (s1 - s0), R() * 6); made++; }
    } else if (what === 'scatter') { // kind, count, inner radius, outer radius, min scale, max scale, where
      const [kind, n, r0, r1, s0, s1, where] = a; let made = 0, tries = 0;
      while (made < n && tries++ < n * 40) { let x, z;
        if (where === 'bank' || where === 'right') { x = (R() - .5) * 50; z = (R() - .5) * 50; if (where === 'right' && x < 8) continue; }
        else { const ang = R() * Math.PI * 2, d = r0 + Math.sqrt(R()) * (r1 - r0); x = Math.cos(ang) * d; z = Math.sin(ang) * d * .9 - 1; }
        if (!okAt(x, z, kind) || (where === 'bank' && !bankAt(x, z))) continue; put(kind, x, z, s0 + R() * (s1 - s0), R() * 6); made++; }
    } else if (K[what]) { const [x, z, s, ry] = a; put(what, x, z, s, ry); }
    else if (what === 'temple') root.add(temple(P, a[0], height(a[0], a[1]) + .02, a[1], a[2]));
    else if (what === 'ziggurat') root.add(ziggurat(P, a[0], height(a[0], a[1]), a[1], a[2]));
    else if (what === 'torii') root.add(torii(a[0], -.36, a[1], a[2]));
    else if (what === 'pagoda') root.add(pagoda(a[0], height(a[0], a[1]), a[1], a[2], a[3]));
    else if (what === 'baobab') put('baobab', a[0], a[1], a[2], a[3]);
  };
  if (A.place) A.place(add, R);
  if (A.scene) A.scene({root, P, height, add, updates, flames, lights, R, inWater, onModel: mode !== 'hall' ? onModel : null});
  const sway = [];
  // each kind's parts are merged into one geometry per material first, so a palm of twenty parts is two or three draw calls
  const merged = {};
  const partsOf = kind => merged[kind] ||= (() => { const by = new Map();
    for (const [geo, mat, off] of K[kind]) { const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(off); (by.get(mat) || by.set(mat, []).get(mat)).push(g); }
    return [...by].map(([mat, gs]) => [gs.length > 1 ? mergeGeometries(gs) : gs[0], mat]); })();
  for (const [key, list] of Object.entries(batches)) { // only the props near the floor cast shadows: the far ones would cost a phone a second pass for nothing
    const [kind, where] = key.split('|');
    const tall = where === 'near' && ['pine', 'oak', 'jungle', 'palm', 'baobab', 'bamboo', 'blossom', 'cypress', 'column', 'broken', 'mudwall', ...MESO_TALL].includes(kind);
    for (const [geo, mat] of partsOf(kind)) {
      const im = new THREE.InstancedMesh(geo, mat, list.length), tint = new THREE.Color();
      list.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, tint.setScalar(.86 + hash(i, kind.length) * .24)); });
      im.castShadow = tall; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; root.add(im);
      if (['leaf', 'leaf2', 'frond', 'frond2', 'blossom', 'blossom2', 'needle', 'bamboo'].some(k => mat === P[k])) sway.push(im);
    }
  }
  // the leaves breathe a little
  if (sway.length) updates.push(t => { const k = Math.sin(t * .9) * .012; for (const im of sway) im.rotation.z = k; });

  // ------------------------------------------------ corner lights: tripods, fire bowls, torches or stone lanterns, each with a flame
  for (const [x, z] of CORNERS) {
    const p = new THREE.PointLight(A.glow, mode === 'hall' ? 6 : 4.5, 7, 1.6); p.position.set(x, 1.4, z); root.add(p); lights.push(p);
    const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g);
    const wood = M(0x4a3424), bronze = M(0x8a6a3a, {metalness: .5, roughness: .45}), clay = M(0xa8784a);
    let fy = 1.3, lamp;
    if (A.light === 'tripod') { for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(G.cyl(.025, .03, 1.25, 4), bronze); const a = i / 3 * Math.PI * 2; l.position.set(Math.cos(a) * .14, .58, Math.sin(a) * .14); l.rotation.set(Math.sin(a) * .22, 0, -Math.cos(a) * .22); g.add(l); }
      const bowl = new THREE.Mesh(G.cyl(.24, .1, .16, 10), bronze); bowl.position.y = 1.18; g.add(bowl); fy = 1.38; }
    else if (A.light === 'firebowl') { const post = new THREE.Mesh(G.cyl(.08, .12, 1, 6), wood); post.position.y = .5; g.add(post); const bowl = new THREE.Mesh(G.cyl(.26, .12, .2, 8), M(0x3a3028)); bowl.position.y = 1.08; g.add(bowl); fy = 1.32; }
    else if (A.light === 'brazier') { const base = M(0xa87e52); for (const [geo, y] of [[G.box(.5, .5, .5), .25], [G.box(.58, .08, .58), .54]]) { const m = new THREE.Mesh(geo, base); m.position.y = y; m.castShadow = true; g.add(m); }
      const bowl = new THREE.Mesh(G.cyl(.3, .16, .2, 10), bronze); bowl.position.y = .68; g.add(bowl); fy = .92; }
    else if (A.light === 'torch') { const post = new THREE.Mesh(G.cyl(.05, .07, 1.2, 6), wood); post.position.y = .6; g.add(post); const cup = new THREE.Mesh(G.cyl(.14, .08, .18, 8), clay); cup.position.y = 1.24; g.add(cup); fy = 1.45; }
    else if (A.light === 'lantern') { for (const [geo, y] of [[G.box(.36, .1, .36), .05], [G.cyl(.07, .09, .6, 6), .4], [G.box(.4, .3, .4), .85], [G.cone(.36, .24, 4), 1.12]]) { const m = new THREE.Mesh(geo, P.stone); m.position.y = y; if (y > 1) m.rotation.y = Math.PI / 4; g.add(m); }
      lamp = new THREE.Mesh(G.box(.26, .2, .42), new THREE.MeshBasicMaterial({color: 0xffd890})); lamp.position.y = .85; g.add(lamp); p.position.y = .9; fy = null; }
    else { const b = new THREE.Mesh(G.cyl(.18, .24, 1.1, 8), M(0x3a2c22)); b.position.y = .55; g.add(b); }
    const id=lights.length, strength=mode==='mideast'?3.75:p.intensity;
    let flame;
    if (fy) {
      // Pivot at the wick so the base never lifts away from the bowl.
      flame=new THREE.Mesh(G.cone(.15,.43,9).clone().translate(0,.215,0),
        new THREE.MeshBasicMaterial({color:0xffad45}));
      flame.position.set(x,fy-.2,z);
      const heart=new THREE.Mesh(G.cone(.099,.31,8),new THREE.MeshBasicMaterial({color:0xffefac}));
      heart.position.set(.016,.143,.052);
      flame.add(heart);root.add(flame);flames.push(flame);
    }
    updates.push((t,night)=>{
      const {heat,stretch,lean}=burn(t,id);
      // Stone lanterns shelter the flame from strong gusts.
      p.intensity=strength*(1+.5*night)*(lamp ? .5+.5*heat : heat);
      if (lamp) {
        lamp.material.color.setHex(0xffd890).multiplyScalar(.35+.65*heat);
      } else {
        flame.scale.set(.92+.08*heat,stretch,1);
        flame.rotation.z=lean;flame.rotation.x=.28*lean;
        flame.material.color.setRGB(1,.22+.24*heat,.025+.045*heat);
        p.position.set(x-.21*lean,fy-.2+.23*stretch,z+.06*lean);
      }
    });
  }

  // ------------------------------------------------ drifting motes: fireflies, dust, petals
  if (A.motes) {
    const [c, n, how] = A.motes, pts = new Float32Array(n * 3), seed = [];
    for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, d = 5 + R() * 13; seed.push([Math.cos(a) * d, .4 + R() * 3, Math.sin(a) * d - 1, R() * 6]); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const pm = new THREE.PointsMaterial({color: c, size: how === 'petal' ? .12 : how === 'firefly' ? .1 : .06, transparent: true, opacity: .85, depthWrite: false, blending: how === 'firefly' ? THREE.AdditiveBlending : THREE.NormalBlending});
    const motes = new THREE.Points(geo, pm); root.add(motes);
    updates.push(t => { for (let i = 0; i < n; i++) { const [x, y, z, ph] = seed[i];
      if (how === 'petal') { const fall = ((t * .35 + ph) % 4) ; pts[i * 3] = x + Math.sin(t * .7 + ph) * .6; pts[i * 3 + 1] = 4 - fall; pts[i * 3 + 2] = z + Math.cos(t * .5 + ph) * .4; }
      else if (how === 'firefly') { pts[i * 3] = x + Math.sin(t * .6 + ph) * .7; pts[i * 3 + 1] = y * .6 + .3 + Math.sin(t * 1.3 + ph * 2) * .3; pts[i * 3 + 2] = z + Math.cos(t * .5 + ph) * .7; }
      else { pts[i * 3] = x + Math.sin(t * .2 + ph) * 1.2; pts[i * 3 + 1] = y + Math.sin(t * .4 + ph) * .3; pts[i * 3 + 2] = z + Math.cos(t * .15 + ph) * 1.2; } }
      geo.attributes.position.needsUpdate = true; if (how === 'firefly') pm.opacity = .6 + Math.sin(t * 3) * .25; });
  }

  // a Meshy scene for this region, if one has been added (models/arena/<region>.glb)
  if (onModel && mode !== 'hall') onModel('models/arena/' + mode + '.glb', root);

  return {root, A, flames, lights, daisMap: A.daisMap ? A.daisMap() : arenaLook.codeTextures && CODE_TEXTURES[mode] ? CODE_TEXTURES[mode].dais() : null, update: (t,night=0) => updates.forEach(f => f(t,night))};
}

// ---------------------------------------------------------------------- set pieces
function temple(P, x, y, z, s) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
  const m = P.marble, roof = M(0xc8b8a0);
  for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(G.box(9 - i * .5, .3, 5 - i * .5), m); st.position.y = .15 + i * .3; g.add(st); }
  for (let i = 0; i < 6; i++) for (const zz of [-1.7, 1.7]) { const c = new THREE.Mesh(G.cyl(.22, .26, 3, 10), m); c.position.set(-3.4 + i * 1.36, 2.4, zz); g.add(c); }
  const ent = new THREE.Mesh(G.box(8.4, .5, 4.2), m); ent.position.y = 4.1; g.add(ent);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 8.6, 3, 1), roof); ped.rotation.z = Math.PI / 2; ped.scale.set(1, 1, .35); ped.position.y = 4.95; g.add(ped);
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  return g;
}
function ziggurat(P, x, y, z, s) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); const mud = P.mud, dark = M(0x8a6a48);
  for (let i = 0; i < 4; i++) { const w = 14 - i * 3.2, t = new THREE.Mesh(G.box(w, 1.8, w * .8), i % 2 ? dark : mud); t.position.y = .9 + i * 1.8; g.add(t); }
  const stair = new THREE.Mesh(G.box(1.8, 1, 9), dark); stair.position.set(0, 3, 6); stair.rotation.x = -.62; g.add(stair);
  const shrine = new THREE.Mesh(G.box(2.4, 1.4, 2), M(0x3a5a8a)); shrine.position.y = 7.9; g.add(shrine);
  return g;
}
function torii(x, y, z, s) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s * 1.15);
  const red = M(0xc8402e, {roughness: .6}), black = M(0x1e1a1a);
  for (const xx of [-2.3, 2.3]) { const p = new THREE.Mesh(G.cyl(.16, .19, 3.4, 10), red); p.position.set(xx, 1.7, 0); g.add(p); const f = new THREE.Mesh(G.cyl(.22, .22, .3, 10), black); f.position.set(xx, .15, 0); g.add(f); }
  const nuki = new THREE.Mesh(G.box(5.4, .2, .2), red); nuki.position.y = 2.7; g.add(nuki);
  const kasagi = new THREE.Mesh(G.box(6.4, .26, .34), black); kasagi.position.y = 3.5; g.add(kasagi);
  const shimaki = new THREE.Mesh(G.box(6, .2, .3), red); shimaki.position.y = 3.28; g.add(shimaki);
  for (const sgn of [-1, 1]) { const tip = new THREE.Mesh(G.box(.6, .22, .34), black); tip.position.set(sgn * 3.35, 3.6, 0); tip.rotation.z = sgn * .25; g.add(tip); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function pagoda(x, y, z, s, ry) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = ry || 0;
  const wall = M(0xd8c8a8), roof = M(0x2e3a3a), red = M(0xa83a2a);
  let h = 0; for (let i = 0; i < 5; i++) { const w = 3.2 - i * .45;
    const b = new THREE.Mesh(G.box(w, 1.1, w), i % 2 ? red : wall); b.position.y = h + .55; g.add(b);
    const r = new THREE.Mesh(G.cone(w * .95, .7, 4), roof); r.rotation.y = Math.PI / 4; r.position.y = h + 1.4; g.add(r); h += 1.4; }
  const sp = new THREE.Mesh(G.cyl(.04, .06, 1.6, 5), M(0xc8a040, {metalness: .5})); sp.position.y = h + .7; g.add(sp);
  return g;
}

export const ARENA_MODES = Object.keys(AREAS);

// Moving reflections in world space prevent long strips stretching the waves.
// Keep the standard material's lighting and mist. The bridge casts a cool
// reflection, with warm broken highlights directly below its lanterns.
function current(material,across,updates) {
  const riverTime={value:0}, riverMoon={value:0};
  updates.push((t,n=0)=>{riverTime.value=t;riverMoon.value=n});
  material.customProgramCacheKey=()=>across?'canal':'river';
  material.onBeforeCompile=program=>{
    Object.assign(program.uniforms,{riverTime,riverMoon});
    program.vertexShader='varying vec2 waterXZ;\n'+program.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nwaterXZ=(modelMatrix*vec4(position,1.)).xz;');
    program.fragmentShader='varying vec2 waterXZ;uniform float riverTime,riverMoon;\n'+program.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 waterUV=${across?'waterXZ - vec2(0.,8.6)':'waterXZ.yx + vec2(0.,11.2)'};
      float along=waterUV.x-.32*riverTime, crossStream=waterUV.y;
      float roughWave=sin(8.*along + 2.*sin(12.*crossStream+.7*riverTime))
                    + sin(27.*crossStream+3.2*along+sin(along*11.+riverTime))
                    + .55*sin(57.*crossStream-2.*riverTime+3.*sin(along*6.));
      float glimmer=smoothstep(1.32,2.48,roughWave);
      float bank=smoothstep(${across?'.47,1.2':'1.1,2.3'},abs(crossStream+.04*roughWave));
      vec3 cool=mix(vec3(.009,.119,.17),vec3(.046,.38,.39),.5+.16*roughWave-.36*bank);
      cool*=mix(vec3(1.),vec3(.62,.72,.95),riverMoon);
      float pier=abs(waterUV.x)+.07*roughWave;
      float lamp=${across?'exp(-3.9*abs(pier-1.64))':'0.'};
      vec3 reflection=mix(vec3(.51,.78,.85),vec3(1.,.56,.16),lamp);
      diffuseColor.rgb=cool+reflection*glimmer*.64+vec3(1.,.57,.13)*lamp*(.12+.19*riverMoon)*(.8+.31*roughWave);
    `);
  };
}
