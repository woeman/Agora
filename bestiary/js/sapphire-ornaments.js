// Architectural jewellery for the Sapphire court. Every carving is geometry;
// repeated feathers, stones and settings use the arena's existing instance
// batches. No decoration enters the playable floor or adds a light.
import * as T from 'three';

const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;

// A shallow, bevelled relief feather with a raised central spine. It has only
// 48 triangles, so carved wings can retain their silhouette in the lite court.
function reliefFeather() {
  const outline = [[0, 0], [-.28, .18], [-.31, .48], [-.18, .80],
    [0, 1], [.18, .80], [.31, .48], [.28, .18]].reverse();
  const positions = [], uv = [], indices = [];
  for (const [scale, depth] of [[1, -.055], [1, .015], [.80, .10]]) {
    for (const [x, y] of outline) {
      positions.push(x * scale, .5 + (y - .5) * scale, depth);
      uv.push(x * scale + .5, .5 + (y - .5) * scale);
    }
  }
  const front = positions.length / 3; positions.push(0, .52, .16); uv.push(.5, .52);
  const back = positions.length / 3; positions.push(0, .5, -.055); uv.push(.5, .5);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    indices.push(back, j, i, i, j, i + 8, j, j + 8, i + 8,
      i + 8, j + 8, i + 16, j + 8, j + 16, i + 16,
      i + 16, j + 16, front);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

// The spiral is cast once and repeated as brows, crown terminals and brackets.
function scrollGeometry(lite) {
  const points = [[-.48, -.05, 0], [-.28, .18, 0], [.04, .32, 0],
    [.30, .25, 0], [.36, .04, 0], [.24, -.10, 0],
    [.08, -.07, 0], [.05, .06, 0], [.15, .11, 0]];
  return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))),
    lite ? 10 : 16, .035, 4, false);
}

export function buildSapphireOrnaments({root, materials: P, geometry, put, arch,
  ranges, layout, lite = false}) {
  const material = (key, fallback) => P[key] ? key : fallback;
  const M = {
    basalt: material('basalt', 'recess'),
    carving: material('carvedStone', 'stonePale'),
    bronze: material('bronze', 'tarnish'),
    opal: material('opal', 'gem'),
    window: material('windowGlow', 'tarnish'),
  };
  geometry.reliefFeather = reliefFeather();
  geometry.courtScroll = scrollGeometry(lite);
  geometry.courtSetting = new T.TorusGeometry(1, .035, 3, lite ? 16 : 24);
  geometry.smallSetting = new T.RingGeometry(.92, 1, 12);
  geometry.smallSeal = new T.CylinderGeometry(1, 1, 1, 8);
  geometry.courtMouth = arch(.46, .10, .39, .075, .07);
  geometry.crownArch = arch(4.84, .02, 2.03, .18, .14);
  geometry.crownInner = arch(4.43, .02, 1.74, .045, .05);
  const counts = {guardianReliefs: 0, rosettes: 0, waterMasks: 0,
    fountainPetals: 0, cityBuildings: 0};
  const box = (mat, x, y, z, sx, sy, sz, ry = 0) =>
    put('block', mat, x, y, z, sx, sy, sz, 0, ry);

  // A small local frame lets the same actual relief be laid flat as a mosaic
  // or face a side channel without introducing separate geometry or textures.
  function frame(x, y, z, rx = 0, ry = 0, rz = 0) {
    const rotation = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz));
    const origin = new T.Vector3(x, y, z), position = new T.Vector3();
    const angle = new T.Euler(), local = new T.Quaternion();
    return (kind, mat, px, py, pz, sx = 1, sy = sx, sz = sx, ax = 0, ay = 0, az = 0) => {
      position.set(px, py, pz).applyQuaternion(rotation).add(origin);
      local.setFromEuler(angle.set(ax, ay, az)).premultiply(rotation);
      angle.setFromQuaternion(local);
      put(kind, mat, position.x, position.y, position.z, sx, sy, sz, angle.x, angle.y, angle.z);
    };
  }
  function rosette(place, x, y, z, radius, rich = true) {
    const seal = rich ? 'disc' : 'smallSeal';
    place(seal, M.basalt, x, y, z, radius * 1.10, .055, radius * 1.10, HALF_PI);
    place(seal, 'lapis', x, y, z + .035, radius, .045, radius, HALF_PI);
    place(rich ? 'courtSetting' : 'smallSetting', M.bronze, x, y, z + .066, radius, radius, radius);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      if (rich) {
        place('reliefFeather', i % 2 ? M.carving : 'silver',
          x + Math.sin(a) * radius * .18, y + Math.cos(a) * radius * .18, z + .065,
          radius * .47, radius * .69, radius * .30, 0, 0, -a);
      } else {
        place('gem', i % 2 ? M.carving : 'silver',
          x + Math.sin(a) * radius * .49, y + Math.cos(a) * radius * .49, z + .068,
          radius * .12, radius * (i % 2 ? .28 : .37), radius * .055, 0, 0, -a);
      }
    }
    place('gem', M.opal, x, y, z + radius * .15, radius * .23, radius * .23, radius * .14);
    if (rich) for (let i = 0; i < 8; i++) {
      const a = (i + .5) * TAU / 8;
      place('gem', M.bronze, x + Math.cos(a) * radius,
        y + Math.sin(a) * radius, z + .065, radius * .065, radius * .065, .025);
    }
    counts.rosettes++;
  }

  const front = frame(0, 0, 0);

  // The old open gateway remains beneath a lapis crown. The two bevelled
  // archivolts catch the moon while the inset blue band carries the carving.
  put('crownArch', 'lapis', 0, 3.36, -7.17);
  put('crownInner', M.bronze, 0, 3.39, -7.065);
  for (let i = 1; i < (lite ? 14 : 20); i++) {
    const a = Math.PI * i / (lite ? 14 : 20);
    put('reliefFeather', i % 3 === 0 ? M.opal : 'silver',
      Math.cos(a) * 2.32, 3.37 + Math.sin(a) * 1.96, -7.070,
      .12, .19, .14, 0, 0, a - HALF_PI);
  }
  // Crown shoulders and swept silver wings are legible from the court view.
  for (const side of [-1, 1]) {
    const wing = frame(side * .39, 5.12, -7.00);
    for (let i = 0; i < (lite ? 7 : 10); i++) {
      const t = i / (lite ? 6 : 9), x = side * (.10 + t * 1.13);
      wing('reliefFeather', i % 3 === 0 ? M.bronze : 'silver',
        x, -.12 - t * .12, -.015 - t * .02,
        .25, .48 + .23 * Math.sin(t * Math.PI), .30,
        0, 0, -side * (.58 + t * .48));
      if (i % 2 === 0) wing('reliefFeather', 'lapis',
        x, -.17 - t * .10, .035, .14, .32, .20, 0, 0, -side * (.67 + t * .48));
    }
    put('courtScroll', M.bronze, side * 1.74, 5.16, -7.11,
      .64, .76, .76, 0, side < 0 ? Math.PI : 0, -side * .26);
    put('reliefFeather', M.carving, side * 1.77, 5.25, -7.13,
      .15, .59, .48, 0, 0, -side * .28);
    box(M.basalt, side * 2.325, 2.10, -7.185, .27, 1.56, .055);
    box('lapis', side * 2.325, 2.10, -7.145, .12, 1.47, .045);
    for (const y of [1.44, 2.10, 2.76])
      put('gem', M.opal, side * 2.325, y, -7.10, .052, .085, .035);
  }
  rosette(front, 0, 5.19, -6.98, .43);
  for (const [x, height] of [[-.42, .33], [-.21, .44], [0, .59], [.21, .44], [.42, .33]]) {
    put('reliefFeather', x === 0 ? M.opal : 'silver', x, 5.48, -7.075,
      .13, height, .40, 0, 0, -x * .8);
  }

  // A pair of shallow, winged guardian carvings occupy the rear wing walls.
  // Their ivory faces, curled beards and individually carved feathers stay
  // inside the gate's existing silhouette instead of looming over the grid.
  function guardian(x, side) {
    const place = frame(x, .78, -7.00);
    place('block', M.basalt, 0, 1.17, -.22, 1.54, 2.36, .28);
    place('block', 'lapis', 0, 1.17, -.057, 1.36, 2.13, .065);
    for (const s of [-1, 1]) {
      place('block', M.bronze, s * .71, 1.17, -.01, .045, 2.29, .055);
      place('block', M.carving, s * .76, 1.17, -.14, .06, 2.43, .11);
    }
    for (const y of [.04, 2.30]) {
      place('block', M.bronze, 0, y, -.01, 1.45, .045, .055);
      place('block', M.carving, 0, y + (y > 1 ? .065 : -.065), -.14, 1.61, .09, .12);
    }
    for (const s of [-1, 1]) {
      const feathers = lite ? 6 : 9;
      for (let i = 0; i < feathers; i++) {
        const t = i / (feathers - 1);
        place('reliefFeather', i % 3 === 0 ? M.carving : 'silver',
          s * (.18 + t * .24), .58 + t * .15, .045,
          .28, 1.03 + .29 * t, .38, 0, 0, -s * (.24 + .38 * t));
        if (i % 2 === 0) place('reliefFeather', 'lapis',
          s * (.19 + t * .22), .58 + t * .15, .112,
          .105, .71 + .30 * t, .30, 0, 0, -s * (.24 + .38 * t));
      }
      place('leaf', M.carving, s * .24, .48, .12, .21, .33, .13);
      place('block', M.carving, s * .25, .18, .22, .23, .16, .21);
      for (const offset of [-.065, 0, .065])
        place('block', M.bronze, s * .25 + offset, .17, .332, .012, .105, .018);
    }
    place('leaf', M.carving, 0, .91, .16, .31, .56, .18);
    place('reliefFeather', 'lapis', 0, .66, .29, .58, .59, .36, 0, 0, Math.PI);
    place('leaf', M.carving, 0, 1.63, .21, .255, .32, .20);
    place('block', M.carving, 0, 1.60, .403, .065, .20, .08);
    for (const s of [-1, 1]) {
      place('block', M.basalt, s * .105, 1.71, .385, .12, .030, .028, 0, 0, -s * .10);
      place('gem', M.opal, s * .102, 1.705, .409, .034, .014, .014);
      place('courtScroll', M.carving, s * .19, 1.49, .35, .22, .24, .25, 0, s < 0 ? Math.PI : 0, s * .30);
    }
    // Layered curls form a relief beard, not a freely moving character.
    for (let row = 0; row < 4; row++) for (let col = -1; col <= 1; col++) {
      place('leaf', row % 2 ? M.carving : M.bronze, col * (.11 - row * .012),
        1.41 - row * .10, .36, .058, .080, .041);
    }
    place('block', 'lapis', 0, 1.93, .19, .52, .13, .32);
    place('block', M.bronze, 0, 1.98, .36, .54, .055, .045);
    for (const s of [-1, 1])
      place('courtScroll', M.carving, s * .24, 2.02, .23, .40, .40, .43, 0, s < 0 ? Math.PI : 0, -s * .45);
    place('gem', M.opal, 0, 1.96, .40, .07, .09, .035);
    for (const dx of [-.16, 0, .16])
      place('reliefFeather', 'silver', dx, 1.99, .27, .12, dx ? .21 : .29, .34, 0, 0, -dx * .4);
    rosette(place, 0, .78, .38, .14, false);
    // Small repaired corner joints give the paired carvings different histories.
    place('block', M.bronze, side * .66, side < 0 ? .34 : 2.02, .02, .16, .055, .065, 0, 0, side * .38);
    counts.guardianReliefs++;
  }
  guardian(-3.53, -1); guardian(3.53, 1);

  // Friezes tie the gateway, outer parapets and fountain pedestals together.
  for (const side of [-1, 1]) {
    box(M.basalt, side * 5.36, 1.13, -7.819, 2.64, .55, .04);
    box('lapis', side * 5.36, 1.13, -7.786, 2.45, .37, .045);
    for (const y of [.875, 1.385]) box(M.bronze, side * 5.36, y, -7.773, 2.65, .028, .055);
    for (let i = 0; i < 5; i++)
      rosette(front, side * (4.46 + i * .45), 1.13, -7.735, .125, false);
    for (const [z, top] of [[-4.35, 3.10], [-1.15, 2.65], [2.3, 1.65]]) {
      const place = frame(side * 6.14, 0, z + .26);
      place('block', 'lapis', 0, top * .52, -.01, .13, Math.max(.32, top - .86), .035);
      place('courtScroll', M.bronze, 0, top - .05, .01, .55, .45, .45, 0, side < 0 ? Math.PI : 0);
      if (z < 1) rosette(place, 0, top - .17, .035, .10, false);
    }
    for (const z of [-2.75, 0, 2.75]) {
      // The mouth remains centred on the existing falling water's origin.
      const place = frame(side * 4.63, 0, z, 0, -side * HALF_PI);
      place('courtMouth', M.carving, 0, .745, -.025, 1, 1, 1);
      place('block', M.basalt, 0, .93, -.065, .36, .15, .025);
      place('block', M.bronze, 0, .805, .012, .40, .043, .065);
      for (const s of [-1, 1]) {
        place('courtScroll', M.bronze, s * .18, 1.015, -.015, .24, .27, .33, 0, s < 0 ? Math.PI : 0);
        place('gem', M.opal, s * .12, 1.055, .018, .027, .018, .018);
        place('reliefFeather', 'lapis', s * .24, .82, -.02, .18, .27, .27, 0, 0, -s * .12);
      }
      counts.waterMasks++;
    }
  }

  // Scalloped jewellery at the two existing fountain bowls. The fixed spouts
  // and water surface positions are unchanged.
  for (const x of [-2.45, 2.45]) {
    const z = -5.3;
    for (const [radius, y, height] of [[.80, .055, .18], [.38, .685, .15]]) {
      const petals = lite ? 10 : 16;
      for (let i = 0; i < petals; i++) {
        const a = i * TAU / petals;
        put('reliefFeather', i % 4 === 0 ? M.opal : M.carving,
          x + Math.cos(a) * radius, y, z + Math.sin(a) * radius,
          radius * .24, height, .24, 0, HALF_PI - a);
        counts.fountainPetals++;
      }
      put('courtSetting', M.bronze, x, y + height * .75, z,
        radius, radius, radius, HALF_PI);
    }
    for (const y of [.26, .42, .59]) {
      put('courtSetting', M.bronze, x, y, z, .155, .155, .155, HALF_PI);
      put('gem', M.opal, x, y, z + .148, .033, .044, .02);
    }
    const mosaic = frame(x, .071, z, -HALF_PI);
    rosette(mosaic, 0, 0, 0, .35, false);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      mosaic('reliefFeather', 'silver', Math.sin(a) * .44, Math.cos(a) * .44,
        -.010, .12, .18, .055, 0, 0, -a);
    }
  }

  // The dais fascia is low enough for every placement and battle view. Deep
  // inset lapis panels carry little rosettes, while the actual tile rim stays
  // unchanged and selection marks remain entirely separate.
  for (const side of [-1, 1]) {
    const fascia = frame(side * 6.405, -.63, -.45, 0, side * HALF_PI);
    for (let i = 0; i < (lite ? 7 : 11); i++) {
      const u = (i / ((lite ? 7 : 11) - 1) - .5) * 10.8;
      fascia('block', M.basalt, u, 0, 0, .72, .30, .035);
      fascia('block', 'lapis', u, 0, .025, .62, .22, .035);
      if (i % 2 === 0) rosette(fascia, u, 0, .055, .085, false);
    }
  }
  for (let i = -4; i <= 4; i++) {
    box(M.basalt, i * 1.25, -.64, 5.82, .88, .29, .035);
    box('lapis', i * 1.25, -.64, 5.848, .77, .22, .035);
    if (i % 2 === 0) rosette(front, i * 1.25, -.64, 5.88, .085, false);
  }

  // A terraced city, seen between the gateway and distant mountains. Its
  // repeated blocks are instanced with the court rather than separate props.
  function cityBuilding(x, z, width, depth, height, index) {
    const floor = ranges[1].height(x, z) - .35, steps = index % 3 === 0 ? 3 : 2;
    box('citadelShade', x, floor + height / 2, z, width, height, depth);
    for (let tier = 0; tier < steps; tier++) {
      const w = width * (1 - tier * .16), d = depth * (1 - tier * .16), y = floor + height + tier * .23;
      box(tier % 2 ? 'lapis' : 'citadel', x, y, z, w + .10, .22, d + .10);
      box(M.bronze, x, y + .115, z + d / 2, w + .12, .024, .034);
    }
    const windows = Math.max(2, Math.round(width / .33));
    for (let row = 0; row < (height > 2 ? 3 : 2); row++) for (let j = 0; j < windows; j++) {
      const px = x + (j - (windows - 1) / 2) * (width / windows), y = floor + .45 + row * .51;
      box(M.basalt, px, y, z + depth / 2 + .012, .11, .29, .018);
      if ((j + row + index) % 3 === 0)
        box(M.window, px, y - .02, z + depth / 2 + .025, .054, .19, .009);
    }
    for (const side of [-1, 1])
      box('citadel', x + side * width * .44, floor + height / 2, z + depth * .48,
        .07, height, .11);
    if (index % 3 === 0) {
      const y = floor + height + steps * .23;
      put('gem', M.opal, x, y + .24, z, .10, .28, .10);
      put('courtSetting', M.bronze, x, y + .15, z, .23, .23, .23);
    }
    counts.cityBuildings++;
  }
  const district = [
    [-6.8, -31.3, 1.1, 1.1, 2.3], [-5.3, -31.7, .94, 1.1, 3.0],
    [-3.9, -31.1, 1.35, 1.15, 1.8], [-2.0, -31.6, .91, 1.2, 2.7],
    [.0, -31.9, 1.3, 1.2, 2.1], [1.9, -32.1, 1.45, 1.2, 2.8],
    [4.1, -33.0, 1.4, 1.2, 2.4], [6.2, -32.6, 1.7, 1.4, 2.7],
    [12.1, -32.2, 1.4, 1.1, 2.8], [14.2, -31.4, 1.2, 1.2, 2.1],
    [16.0, -30.7, 1.1, 1.1, 2.7], [17.8, -30.4, .88, 1.1, 2.3],
    [19.2, -29.7, 1.0, 1.0, 1.7],
  ];
  district.forEach((p, i) => { if (!lite || i % 3 !== 1) cityBuilding(...p, i); });

  // Small stars are set into the dry formal basins. Their position follows the
  // shared survey; nothing changes water levels, flow directions or endpoints.
  for (const pool of layout.pools.filter(p => p.formal)) {
    const [x, y, z] = pool.position, place = frame(x, y - .226, z, -HALF_PI);
    rosette(place, 0, 0, 0, Math.min(...pool.radii) * .42, false);
  }
  root.userData.sapphireOrnaments = {...counts, handcrafted: true,
    instanced: true, additionalLights: 0, maxGateHeight: 6.07};
  return root.userData.sapphireOrnaments;
}
