// The water and its stonework share these surveyed paths. A route's sampled
// elevation is always downhill; animation changes its surface, not its course.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const mix = T.MathUtils.lerp;
const clamp = T.MathUtils.clamp;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const random = (seed = 73914) => () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
function noise(x, z) {
  const hash = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123; return n - Math.floor(n); };
  const ix = Math.floor(x), iz = Math.floor(z), u = smooth(0, 1, x - ix), v = smooth(0, 1, z - iz);
  return mix(mix(hash(ix, iz), hash(ix + 1, iz), u), mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
}

export function sapphireWaterLayout({lite = false} = {}) {
  const nodes = [], byId = new Map(), routes = [];
  function node(id, position, radii = null, formal = false) {
    const value = {id, position, radii, formal, seed: nodes.length * 1.71};
    nodes.push(value); byId.set(id, value); return value;
  }
  function route(id, from, to, kind, middle, width, speed = .75) {
    const points = [byId.get(from).position, ...middle, byId.get(to).position];
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], 0, p[2])), false, 'centripetal');
    const segments = Math.max(10, Math.ceil(curve.getLength() * (lite ? 2.1 : 3.6)));
    const samples = []; let length = 0;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, p = curve.getPoint(t), scaled = t * (points.length - 1);
      const j = Math.min(points.length - 2, Math.floor(scaled)), f = scaled - j;
      // Do not spline elevation: cubic overshoot could make a river run uphill.
      const y = mix(points[j][1], points[j + 1][1], f);
      const tangent = curve.getTangent(t), l = Math.hypot(tangent.x, tangent.z) || 1;
      const w = width * (kind === 'stream' ? .93 + .12 * Math.sin(t * Math.PI * 3.1 + routes.length) : 1);
      const previous = samples.at(-1);
      if (previous) length += Math.hypot(p.x - previous.x, y - previous.y, p.z - previous.z);
      samples.push({x: p.x, y, z: p.z, width: w, tx: tangent.x / l, tz: tangent.z / l, along: length, t});
    }
    const value = {id, from, to, kind, width, speed, samples, length,
      drop: points[0][1] - points.at(-1)[1], existing: kind === 'existing'};
    routes.push(value); return value;
  }
  node('spring', [0, 4.25, -18.2], [1.45, 1.05]);
  node('header', [0, 2.10, -13], [1.22, 1.02], true);
  route('spring-cascade', 'spring', 'header', 'cascade',
    [[.12, 4.24, -17.25], [-.22, 3.80, -16.5], [.16, 2.70, -15.3], [0, 2.12, -14.05]], .83, 1.2);
  for (const side of [-1, 1]) {
    const name = side < 0 ? 'west' : 'east';
    node(name + '-upper', [side * 10.8, 1.72, -12], [1.32, 1.03], true);
    node(name + '-middle', [side * 11.15, .72, -9.25], [1.30, 1.05]);
    node(name + '-lower', [side * 10.35, -.38, -6.35], [1.64, 1.18]);
    node(name + '-inlet', [side * 4.2, -.09, -4.22]);
    node(name + '-outlet', [side * 4.2, -.09, 4.22]);
    node(name + '-join', [side * (side < 0 ? 9.5 : 9.8), -.96, 6.6]);
    route(name + '-aqueduct', 'header', name + '-upper', 'aqueduct',
      [[side * 3.0, 2.07, -13], [side * 6.0, 1.97, -12.85], [side * 8.8, 1.82, -12.5]], .65, .62);
    route(name + '-upper-fall', name + '-upper', name + '-middle', 'cascade',
      [[side * 10.87, 1.71, -11.02], [side * 11.0, 1.43, -10.55], [side * 11.12, .77, -10.03]], .91, 1.15);
    route(name + '-lower-fall', name + '-middle', name + '-lower', 'cascade',
      [[side * 10.96, .71, -8.33], [side * 10.65, .35, -7.84], [side * 10.43, -.31, -7.19]], 1.08, 1.25);
    route(name + '-court-supply', name + '-middle', name + '-inlet', 'canal',
      [[side * 9.28, .62, -8.45], [side * 7.60, .40, -6.40], [side * 5.20, .15, -5.15]], .59, .65);
    route(name + '-court-channel', name + '-inlet', name + '-outlet', 'existing', [], .72, .5);
    route(name + '-outer-stream', name + '-lower', name + '-join', 'stream',
      [[side * (side < 0 ? 12.05 : 11.65), -.49, -3.55], [side * 10.65, -.65, -.30],
        [side * (side < 0 ? 11.85 : 12.15), -.80, 3.25]], 1.55, .75);
    route(name + '-court-outflow', name + '-outlet', name + '-join', 'outlet',
      [[side * 4.24, -.13, 4.67], [side * 5.8, -.51, 6.08], [side * 7.7, -.82, 6.38]], .51, .9);
  }
  node('confluence', [.4, -1.45, 12.1], [2.42, 1.62]);
  node('outflow', [-5.3, -2.10, 19.3]);
  route('west-front-stream', 'west-join', 'confluence', 'stream',
    [[-8.2, -1.05, 9.2], [-4.8, -1.28, 11.55]], 1.76, .64);
  route('east-front-stream', 'east-join', 'confluence', 'stream',
    [[8.4, -1.06, 9.55], [5.0, -1.29, 12.6]], 1.61, .68);
  route('lower-ravine', 'confluence', 'outflow', 'stream',
    [[-1.25, -1.63, 15.25], [-4.3, -1.92, 17.15]], 1.83, .82);
  const pools = nodes.filter(n => n.radii);
  const impacts = routes.filter(r => r.kind === 'cascade').map(r => {
    const p = r.samples.at(-1);
    return {x: p.x, y: p.y + .017, z: p.z, radius: r.width * .82, seed: impactsSeed(r.id)};
  });
  return {nodes, routes, pools, impacts};
}

const impactsSeed = id => [...id].reduce((a, c) => a + c.charCodeAt(0) * .013, 0);

export function sapphirePoolOutline(pool, segments = 28, scale = 1) {
  const [x, y, z] = pool.position, [rx, rz] = pool.radii;
  return Array.from({length: segments}, (_, i) => {
    const a = i / segments * TAU;
    const weathered = pool.formal ? 1 : 1 + .055 * Math.sin(a * 3 + pool.seed) + .035 * Math.sin(a * 5 - pool.seed);
    return {x: x + Math.cos(a) * rx * weathered * scale, y, z: z + Math.sin(a) * rz * weathered * scale};
  });
}

export function sapphirePoolGeometry(pool, {lite = false, height = 0, scale = 1} = {}) {
  const edge = sapphirePoolOutline(pool, lite ? 24 : 40, scale), [x, y, z] = pool.position;
  const positions = [x, y + height, z], uv = [.5, .5], indices = [];
  edge.forEach(p => { positions.push(p.x, p.y + height, p.z); uv.push(.5 + (p.x - x) / pool.radii[0] / 2 / scale, .5 + (p.z - z) / pool.radii[1] / 2 / scale); });
  for (let i = 0; i < edge.length; i++) indices.push(0, 1 + (i + 1) % edge.length, i + 1);
  const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

export function buildSapphireLandscape({root, materials: P, geometry, put, arch, layout, lite = false}) {
  const rnd = random(), routes = layout.routes.filter(r => ['stream', 'outlet'].includes(r.kind));
  const bronze = P.bronze ? 'bronze' : 'tarnish', opal = P.opal ? 'opal' : 'gem';
  // FX consumes a bounded selection of real stones touching the wet edge.
  // These contacts decorate the surveyed river; they never alter its samples.
  const contacts = layout.contacts = [];
  const ivySites = [[-6.66, -7.87, 1.49], [6.66, -7.87, 1.49]];
  function segmentsFor(list) {
    return list.flatMap(r => {
      const points = r.samples.filter((_, i) => i % (lite ? 3 : 4) === 0);
      if (points.at(-1) !== r.samples.at(-1)) points.push(r.samples.at(-1));
      return points.slice(1).map((b, i) => ({a: points[i], b}));
    });
  }
  const channelSegments = segmentsFor(routes), waterSegments = segmentsFor(layout.routes.filter(r => !r.existing));
  function nearestWater(x, z, segments) {
    let distance = Infinity, y = 0;
    for (const {a, b} of segments) {
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / Math.max(.0001, dx * dx + dz * dz), 0, 1);
      const d = Math.hypot(x - mix(a.x, b.x, t), z - mix(a.z, b.z, t)) - mix(a.width, b.width, t) / 2;
      if (d < distance) { distance = d; y = mix(a.y, b.y, t); }
    }
    return {distance, y};
  }
  const cascadePoints = layout.routes.filter(r => r.kind === 'cascade').flatMap(r => r.samples);
  const groundShade = new T.Color(0x344b63), groundLight = new T.Color(0x748288), mossShade = new T.Color(0x40574e);
  function height(x, z) {
    // The court's structural footprint is fixed and never pushed up by a bank.
    if (Math.abs(x) < 6.3 && z > -8.2 && z < 5.6) return -.96;
    const distant = 1 - Math.exp(-Math.pow(Math.hypot(x, z) / 12, 2));
    let h = -1.34 + distant * ((noise(x * .15, z * .15) - .5) * 1.04 + (noise(x * .56, z * .56) - .5) * .19);
    h += 2.9 * Math.exp(-((x / 7) ** 2 + ((z + 18.2) / 4.3) ** 2));
    // Cut riverbeds, then lift a narrow soft bank above their water line.
    const channel = nearestWater(x, z, channelSegments), distance = channel.distance;
    if (distance < 2.0) {
      const bed = channel.y - .29, bank = channel.y + .17;
      const river = mix(bed, bank, smooth(-.15, .32, distance));
      h = mix(river, h, smooth(.52, 2.0, distance));
    }
    let shelf = null, shelfDistance = Infinity;
    for (const p of cascadePoints) {
      const d = Math.hypot(x - p.x, z - p.z) - p.width / 2;
      if (d < shelfDistance) { shelf = p; shelfDistance = d; }
    }
    if (shelf && shelfDistance < 1.6) {
      const ledge = shelf.y - .28 + smooth(-.1, .45, shelfDistance) * .36;
      h = mix(ledge, h, smooth(.56, 1.6, shelfDistance));
    }
    for (const pool of layout.pools) {
      const [px, py, pz] = pool.position, d = Math.hypot((x - px) / pool.radii[0], (z - pz) / pool.radii[1]);
      if (d < 2.12) {
        const basin = mix(py - .26, py + .18, smooth(.86, 1.15, d));
        h = mix(basin, h, smooth(1.35, 2.12, d));
      }
    }
    // Cut through a pool's rim at the actual entry/exit. Interpolating between
    // surveyed segments also keeps narrow outflows open between terrain cells.
    const water = nearestWater(x, z, waterSegments);
    if (water.distance < .82) h = Math.min(h, water.y - .32 + smooth(-.05, .66, water.distance) * .46);
    // Forward scenery stays below the court even in the side planning views.
    return z > 4.5 && Math.abs(x) < 8.5 ? Math.min(h, -.36) : h;
  }
  const near = new T.PlaneGeometry(56, 48, lite ? 76 : 118, lite ? 64 : 104);
  near.rotateX(-Math.PI / 2).translate(0, 0, -1);
  const far = new T.PlaneGeometry(115, 115, lite ? 24 : 36, lite ? 24 : 36); far.rotateX(-Math.PI / 2);
  for (const [g, local] of [[near, true], [far, false]]) {
    const p = g.attributes.position, colors = new Float32Array(p.count * 3), c = new T.Color();
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (local ? 18 : 30), uv.getY(i) * (local ? 18 : 30));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = local ? height(x, z) : -3.1 + (noise(x * .09, z * .09) - .5) * 1.1;
      p.setY(i, y);
      c.copy(groundShade).lerp(groundLight, noise(x * .27, z * .27) * .50);
      c.lerp(mossShade, smooth(.48, .82, noise(x * .19 + 8, z * .19)) * .36);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3)); g.computeVertexNormals();
  }
  const terrainGeometry = mergeGeometries([far, near], false); near.dispose(); far.dispose();
  const terrain = new T.Mesh(terrainGeometry, P.riverbank); terrain.name = 'sapphire-sculpted-riverbanks'; terrain.receiveShadow = true; root.add(terrain);

  // One irregular rock is reused with different scales, colours and rotations.
  const rock = geometry.weatheredRock = new T.IcosahedronGeometry(1, 1), rp = rock.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), s = .87 + noise(x * 4 + y, z * 4 - y) * .24;
    rp.setXYZ(i, x * s, y * s * (.90 + noise(z * 3, x * 3) * .16), z * s);
  }
  rock.computeVertexNormals();
  const box = (material, x, y, z, w, h, d, yaw = 0) => put('block', material, x, y, z, w, h, d, 0, yaw);
  const stoneBetween = (material, a, b, width, thick, yOffset = 0) => {
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    put('block', material, (a.x + b.x) / 2, (a.y + b.y) / 2 + yOffset, (a.z + b.z) / 2,
      width, thick, length + .035, 0, Math.atan2(dx, dz));
  };
  const beds = [];
  for (const pool of layout.pools) {
    beds.push(sapphirePoolGeometry(pool, {lite, height: -.235, scale: 1.06}));
    const edge = sapphirePoolOutline(pool, pool.formal ? 20 : lite ? 16 : 24, 1.045);
    const routesAtPool = layout.routes.filter(r => r.from === pool.id || r.to === pool.id);
    for (let i = 0; i < edge.length; i++) {
      const a = edge[i], b = edge[(i + 1) % edge.length], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      // Leave actual openings where an inlet or outlet crosses the bank.
      const opening = routesAtPool.some(r => r.samples.some(p => Math.hypot(x - p.x, z - p.z) < p.width * .65));
      if (opening) continue;
      if (pool.formal) {
        stoneBetween('stoneShade', a, b, .23, .32, -.055);
        stoneBetween(i % 4 ? 'stone' : 'tarnish', a, b, .27, .055, .13);
        if (i % 2 === 0) {
          const outward = p => ({x: pool.position[0] + (p.x - pool.position[0]) * 1.10,
            y: p.y, z: pool.position[2] + (p.z - pool.position[2]) * 1.10});
          const aa = outward(a), bb = outward(b);
          stoneBetween('lapis', aa, bb, .025, .105, -.018);
          stoneBetween(bronze, aa, bb, .030, .018, .046);
          if (i % 6 === 0) put('gem', opal, (aa.x + bb.x) / 2,
            pool.position[1] + .071, (aa.z + bb.z) / 2, .040, .027, .040);
        }
      } else {
        const size = .25 + rnd() * .26;
        put('weatheredRock', i % 3 ? 'wetRock' : 'weatheredStone', x, pool.position[1] - .045, z,
          size, .17 + rnd() * .09, size * .8, rnd() * .4, rnd() * TAU, rnd() * .2);
      }
    }
    if (pool.formal && pool.id.endsWith('-upper')) {
      const side = Math.sign(pool.position[0]);
      ivySites.push([pool.position[0] + side * pool.radii[0] * 1.11,
        pool.position[2], pool.position[1] + .145]);
    }
  }
  const bedGeometry = mergeGeometries(beds, false); beds.forEach(g => g.dispose());
  const bedMesh = new T.Mesh(bedGeometry, P.wetRock); bedMesh.name = 'sapphire-basin-floors'; bedMesh.receiveShadow = true; root.add(bedMesh);

  const aqueductArch = arch(2.12, .02, 1.45, .22, .85);
  let aqueductSpans = 0;
  for (const route of layout.routes.filter(r => r.kind === 'aqueduct' || r.kind === 'canal')) {
    const step = Math.max(1, Math.round(route.samples.length / (route.length / .53)));
    for (let i = 0; i < route.samples.length - 1; i += step) {
      const a = route.samples[i], b = route.samples[Math.min(i + step, route.samples.length - 1)];
      stoneBetween('wetRock', a, b, route.width + .22, .14, -.16);
      if (route.kind === 'canal') {
        const floor = height((a.x + b.x) / 2, (a.z + b.z) / 2), base = (a.y + b.y) / 2 - .23;
        if (base > floor + .08) stoneBetween('weatheredStone', a, b, route.width + .29, base - floor, (base + floor) / 2 - (a.y + b.y) / 2);
      }
      for (const side of [-1, 1]) {
        const offset = p => ({x: p.x - p.tz * side * (p.width / 2 + .095), y: p.y, z: p.z + p.tx * side * (p.width / 2 + .095)});
        stoneBetween(i % 3 ? 'stoneShade' : 'weatheredStone', offset(a), offset(b), .18, .30, -.035);
        if (route.kind === 'aqueduct') stoneBetween('stone', offset(a), offset(b), .21, .045, .135);
      }
    }
    if (route.kind !== 'aqueduct') continue;
    for (let distance = 1.65; distance < route.length - 1; distance += 2.05) {
      const p = route.samples.find(s => s.along >= distance) || route.samples.at(-1);
      const yaw = Math.atan2(-p.tz, p.tx), archY = p.y - 1.64;
      put(aqueductArch, 'weatheredStone', p.x, archY, p.z, 1, 1, 1, 0, yaw); aqueductSpans++;
      for (const side of [-1, 1]) {
        const x = p.x + p.tx * side * .98, z = p.z + p.tz * side * .98, bottom = height(x, z) - .08;
        const h = Math.max(.12, archY - bottom);
        box('stoneDark', x, bottom + h / 2, z, .34, h, .88, yaw);
        box('stone', x, archY + .04, z, .44, .11, .98, yaw);
      }
    }
  }

  // Rock shelves sit beneath every cascade. The moving sheets follow the same
  // sampled descent, so neither the water nor a lip floats above its support.
  for (const route of layout.routes.filter(r => r.kind === 'cascade')) {
    const every = Math.max(2, Math.floor(route.samples.length / (lite ? 5 : 8)));
    for (let i = 0; i < route.samples.length - 1; i += every) {
      const p = route.samples[i], s = route.width * (.65 + rnd() * .24);
      put('weatheredRock', 'wetRock', p.x, p.y - .27, p.z, s, .27, .44 + rnd() * .25, -.12, rnd() * .4, .08);
      for (const side of [-1, 1]) put('weatheredRock', i % 2 ? 'weatheredStone' : 'moss',
        p.x - p.tz * side * (p.width * .6 + .13), p.y - .06, p.z + p.tx * side * (p.width * .6 + .13),
        .35 + rnd() * .23, .25 + rnd() * .18, .43 + rnd() * .28, rnd() * .4, rnd() * TAU, .15);
    }
  }

  let bankRocks = 0, reeds = 0;
  for (const route of routes) {
    const every = Math.max(2, Math.round(route.samples.length / (route.length / (lite ? 1.65 : 1.05))));
    for (let i = 0; i < route.samples.length; i += every) {
      const p = route.samples[i];
      for (const side of [-1, 1]) {
        const offset = p.width * (.55 + rnd() * .14), x = p.x - p.tz * side * offset, z = p.z + p.tx * side * offset;
        const groundY = height(x, z), size = .19 + rnd() * .28;
        put('weatheredRock', rnd() > .38 ? 'wetRock' : 'weatheredStone', x, groundY + .08, z,
          size * 1.4, size * .66, size, rnd() * .5, rnd() * TAU, rnd() * .35); bankRocks++;
        if (route.kind === 'stream' && contacts.length < (lite ? 8 : 16) &&
            i % (every * 2) === 0 && side === (Math.round(i / every) % 4 === 0 ? -1 : 1) &&
            offset < p.width / 2 + size * 1.08 && groundY + .08 - size * .80 < p.y + .05) {
          contacts.push({x, y: p.y, z, radius: size * .90, tx: p.tx, tz: p.tz, kind: 'rock'});
        }
        if (rnd() > .42) {
          put('weatheredRock', 'moss', x + side * .05, groundY + size * .48, z, size * .9, .055, size * .8, 0, rnd() * TAU);
        }
        if (route.kind !== 'stream' || rnd() < .38) continue;
        for (let k = 0; k < (lite ? 2 : 3); k++) {
          const rx = x + (rnd() - .5) * .28, rz = z + (rnd() - .5) * .28;
          const h = .30 + rnd() * .34, y = height(rx, rz);
          put('tapered', 'reed', rx, y + h / 2, rz, .016, h, .016, .06, rnd() * TAU, (rnd() - .5) * .20, .018);
          if (k === 0) put('leaf', 'lavender', rx, y + h, rz, .027, .07, .025, 0, rnd() * TAU, 0, .025);
          reeds++;
        }
      }
    }
  }

  const bridges = [];
  for (const route of layout.routes.filter(r => r.id.endsWith('outer-stream'))) {
    const p = route.samples.reduce((a, b) => Math.abs(a.z + .9) < Math.abs(b.z + .9) ? a : b);
    const span = p.width + 1.26, acrossX = -p.tz, acrossZ = p.tx, yaw = Math.atan2(-acrossZ, acrossX);
    const deckY = p.y + .85;
    const bridge = arch(span, .02, .70, .20, 1.04);
    put(bridge, 'weatheredStone', p.x, p.y + .02, p.z, 1, 1, 1, 0, yaw);
    box('stone', p.x, deckY - .05, p.z, span + .15, .16, 1.09, yaw);
    for (const side of [-1, 1]) {
      const x = p.x + p.tx * side * .49, z = p.z + p.tz * side * .49;
      box('stoneShade', x, deckY + .105, z, span + .05, .15, .14, yaw);
      const faceX = p.x + p.tx * side * .57, faceZ = p.z + p.tz * side * .57;
      box('lapis', faceX, deckY + .105, faceZ, span - .13, .061, .025, yaw);
      for (const along of [-.32, 0, .32]) {
        box(bronze, faceX + acrossX * span * along, deckY + .106,
          faceZ + acrossZ * span * along, .035, .105, .033, yaw);
      }
      for (const edge of [-1, 1]) {
        const bx = p.x + acrossX * edge * (span / 2 + .23) + p.tx * side * .49;
        const bz = p.z + acrossZ * edge * (span / 2 + .23) + p.tz * side * .49;
        box('stone', bx, deckY + .10, bz, .24, .28, .24);
        if (side === 1 && edge === -1)
          ivySites.push([bx + p.tx * .13, bz + p.tz * .13, deckY + .24]);
      }
    }
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = p.x + acrossX * side * (span / 2 + .35 + i * .43), z = p.z + acrossZ * side * (span / 2 + .35 + i * .43);
      box(i % 2 ? 'stoneShade' : 'weatheredStone', x, deckY - .13 - i * .11, z, .46, .14, 1.05, yaw);
    }
    bridges.push({x: p.x, y: deckY, z: p.z, span});
  }

  // The far banks hold small ruined cloisters. No new tall object is placed in
  // the front camera corridor; the water and fallen masonry frame that side.
  const ruinArch = arch(2.30, .03, 1.35, .24, .52);
  for (const side of [-1, 1]) {
    for (let i = 0; i < (lite ? 2 : 3); i++) {
      const x = side * (14.15 + .35 * Math.sin(i)), z = -13.7 + i * 2.55, y = height(x, z);
      const h = i === 1 ? 2.7 : 1.4 + rnd() * 1.0;
      box('stoneDark', x, y + .12, z, .88, .25, .88);
      put('tapered', 'weatheredStone', x, y + .3 + h / 2, z, .24, h, .24);
      box('stone', x, y + h + .34, z, .70, .16, .70, .07);
      if (i === 1) {
        const z2 = z - 2.25, y2 = height(x, z2);
        put('tapered', 'stoneShade', x, y2 + .3 + h / 2, z2, .24, h, .24);
        put(ruinArch, 'weatheredStone', x, y + h + .39, z - 1.125, 1, 1, 1, 0, Math.PI / 2);
        ivySites.push([x + side * .22, z + .36, y + h + .42]);
      }
      put('column', 'stoneShade', x + side * .7, y + .18, z + .9, .22, 1.7, .22, Math.PI / 2, .3 * side, .14);
    }
    for (let i = 0; i < (lite ? 5 : 8); i++) {
      const x = side * (13.2 + rnd() * 3.5), z = -7.8 + rnd() * 6.0, y = height(x, z), h = 1.7 + rnd() * 1.9;
      put('column', 'stoneDark', x, y + .6, z, .045, 1.2, .045);
      put('leaf', 'cypress', x, y + .4 + h / 2, z, .24 + rnd() * .1, h / 2, .29, 0, rnd() * TAU, 0, .009);
      put('leaf', 'leaf', x + side * .08, y + .7 + h * .3, z, .19, h * .32, .20, 0, rnd() * TAU, 0, .013);
    }
    // Bare broken foundations are low enough for the forward side views.
    for (let i = 0; i < (lite ? 7 : 12); i++) {
      const x = side * (8.2 + rnd() * 5.0), z = 5.8 + rnd() * 3.6, y = height(x, z);
      box(i % 3 ? 'weatheredStone' : 'stoneShade', x, y + .08, z, .5 + rnd(), .16 + rnd() * .12, .4 + rnd() * .5, rnd() * .6);
      if (i % 3 === 0) {
        box('lapis', x + .11, y + .195, z + .03, .29, .022, .19, .20);
        box(bronze, x + .11, y + .21, z + .03, .33, .011, .025, .20);
      }
    }
  }
  // Ivy hangs from sheltered outer masonry. The moving leaves share the same
  // material and geometry batches as the existing planting.
  for (const [index, [x, z, top]] of ivySites.entries()) {
    if (lite && index >= 6) continue;
    box('cypress', x, top - .27, z, .018, .56, .018);
    for (let j = 0; j < 3; j++) {
      put('leaf', j % 2 ? 'leaf' : 'moss', x + (j % 2 ? .046 : -.046),
        top - .14 - j * .16, z + .035, .075, .105, .030, .10, j * .40, j % 2 ? -.36 : .36, .025);
    }
  }
  const diagnostics = {waterRoutes: layout.routes.length, activeRoutes: layout.routes.filter(r => !r.existing).length,
    pools: layout.pools.length, cascades: layout.impacts.length, aqueductSpans, bridges, bankRocks, reeds,
    wetRockContacts: contacts.length,
    routeGraph: layout.routes.map(r => ({id: r.id, from: r.from, to: r.to, drop: r.drop, samples: r.samples.length})),
    nodes: layout.nodes.map(n => ({id: n.id, position: [...n.position]}))};
  root.userData.sapphireLandscape = diagnostics;
  return {height, diagnostics};
}
