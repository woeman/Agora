// Production geometry checks. Rasterized water, materials and camera framing
// still need the browser gate; the Board suite separately checks real picking.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';

const base = new URL('../bestiary/', import.meta.url);
registerHooks({resolve(name, context, next) {
  const file = name === 'three' ? 'three.module.min.js' : name.startsWith('three/addons/') ? name.slice(6) : null;
  return file ? {url: new URL('js/vendor/' + file, base).href, shortCircuit: true} : next(name, context);
}});

// Only canvas painting and image decoding are stand-ins. All terrain, arches,
// instancing, water geometry, shader attributes and ownership are production.
function element(tag) {
  if (tag === 'canvas') {
    const gradient = () => ({addColorStop() {}});
    const ctx = new Proxy({createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}),
      createRadialGradient: gradient, createLinearGradient: gradient},
    {get: (target, key) => key in target ? target[key] : () => {}});
    return {width: 1, height: 1, getContext: () => ctx};
  }
  return {addEventListener() {}, removeEventListener() {}, set src(value) { this.url = value; }};
}
globalThis.document = {createElement: element, createElementNS: (_namespace, name) => element(name)};
const T = await import('three');
const {sapphireWaterLayout} = await import('../bestiary/js/sapphire-landscape.js');
const {buildSapphireArena} = await import('../bestiary/js/arena-sapphire.js');

const near = (a, b, message) => assert(Math.abs(a - b) < 2e-5, `${message}: ${a} vs ${b}`);
function sceneBudget(root) {
  let draws = 0, triangles = 0, shadowDraws = 0, lights = 0;
  root.traverse(object => {
    if (object.isPointLight || object.isSpotLight) { lights++; assert(!object.castShadow, 'landscape added an expensive shadow light'); }
    if (!object.isMesh) return;
    const geometry = object.geometry, count = object.isInstancedMesh ? object.count : 1;
    const submitted = Array.isArray(object.material) ? Math.max(1, geometry.groups.length) : 1;
    draws += submitted; if (object.castShadow) shadowDraws += submitted;
    triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3 * count;
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      assert([...attribute.array].every(Number.isFinite), `${object.name} has a non-finite ${name}`);
    }
    if (object.instanceMatrix) assert([...object.instanceMatrix.array].every(Number.isFinite), 'invalid instance transform');
  });
  return {draws, shadowDraws, triangles: Math.round(triangles), lights};
}

const budgets = [];
for (const lite of [false, true]) {
  const layout = sapphireWaterLayout({lite}), nodes = new Map(layout.nodes.map(n => [n.id, n]));
  assert.equal(nodes.size, layout.nodes.length, 'duplicate hydraulic node ID');
  const reached = new Set(['spring']);
  for (let i = 0; i < nodes.size; i++) for (const route of layout.routes) if (reached.has(route.from)) reached.add(route.to);
  assert.equal(reached.size, nodes.size, 'a pool or outflow is disconnected from the source');
  assert(reached.has('outflow'));
  for (const route of layout.routes) {
    assert(nodes.has(route.from) && nodes.has(route.to));
    const first = route.samples[0], last = route.samples.at(-1);
    for (const [p, node] of [[first, nodes.get(route.from)], [last, nodes.get(route.to)]]) {
      near(p.x, node.position[0], route.id + ' endpoint x'); near(p.y, node.position[1], route.id + ' endpoint y');
      near(p.z, node.position[2], route.id + ' endpoint z');
    }
    assert(route.drop >= 0, route.id + ' rises above its source');
    for (let i = 0; i < route.samples.length; i++) {
      const p = route.samples[i]; assert(Object.values(p).every(Number.isFinite));
      assert(p.width > .35 && p.width < 2.3);
      near(Math.hypot(p.tx, p.tz), 1, route.id + ' flow direction');
      assert(Math.abs(p.x) > 3.65 || p.z < -4.35 || p.z > 4.15, route.id + ' enters the playable grid');
      if (i) {
        assert(p.y <= route.samples[i - 1].y + 1e-9, route.id + ' has a local uphill section');
        assert(p.along > route.samples[i - 1].along, route.id + ' has a duplicate sample');
      }
    }
  }

  const arena = buildSapphireArena({lite}), water = arena.root.getObjectByName('sapphire-water');
  assert(water); assert(arena.root.getObjectByName('sapphire-sculpted-riverbanks'));
  assert(arena.root.getObjectByName('sapphire-cascade-wakes'));
  const info = arena.root.userData.sapphireLandscape;
  assert.equal(info.waterRoutes, layout.routes.length); assert.equal(info.pools, layout.pools.length);
  assert.equal(info.bridges.length, 2); assert(info.aqueductSpans >= 8); assert(info.bankRocks > 60);
  assert.equal(water.userData.flowRoutes.length, layout.routes.filter(r => !r.existing).length);
  const terrain = arena.root.getObjectByName('sapphire-sculpted-riverbanks'), down = new T.Vector3(0, -1, 0);
  terrain.updateMatrixWorld(true);
  for (const route of layout.routes.filter(r => ['stream', 'outlet'].includes(r.kind))) {
    for (const p of route.samples.filter((_, i) => i % 3 === 0)) {
      const ray = new T.Raycaster(new T.Vector3(p.x, p.y + 6, p.z), down), hit = ray.intersectObject(terrain)[0];
      assert(hit && hit.point.y < p.y + .025, `${route.id} river centre is buried under terrain at ${p.x.toFixed(2)},${p.z.toFixed(2)}`);
    }
  }

  // Inspect the merged production vertex ranges, not a second water generator.
  // Each cross-section must be centred on the shared stone/terrain path, with
  // a positive downstream distance and the correct water level at each end.
  const positions = water.geometry.attributes.position, travel = water.geometry.attributes.aTravel;
  const directions = water.geometry.attributes.aDirection, speeds = water.geometry.attributes.aSpeed;
  for (const range of water.userData.flowRoutes) {
    const route = layout.routes.find(r => r.id === range.id); assert(route);
    assert.equal(range.samples, route.samples.length);
    assert.equal(range.count, range.samples * range.verticesPerSample);
    for (let i = 0; i < range.samples; i++) {
      const first = range.offset + i * range.verticesPerSample, last = first + range.verticesPerSample - 1, p = route.samples[i];
      near((positions.getX(first) + positions.getX(last)) / 2, p.x, range.id + ' water/stone x');
      near((positions.getZ(first) + positions.getZ(last)) / 2, p.z, range.id + ' water/stone z');
      near(positions.getY(first), p.y, range.id + ' water level');
      near(travel.getX(first), p.along, range.id + ' downstream texture distance');
      near(directions.getX(first), p.tx, range.id + ' current x'); near(directions.getY(first), p.tz, range.id + ' current z');
      near(speeds.getX(first), route.speed, range.id + ' current speed');
    }
  }
  const pose = new Float32Array(positions.array), originalTime = water.material.uniforms.uTime.value;
  arena.update(3.5); assert(water.material.uniforms.uTime.value > originalTime);
  assert.deepEqual(positions.array, pose, 'surface animation changed the surveyed river course');
  arena.setPhase('planning'); arena.update(3.5);
  assert.equal(water.material.uniforms.uTime.value, originalTime + 3.5, 'phase change rewound the water');

  const budget = sceneBudget(arena.root); budgets.push(budget);
  assert(budget.draws <= 100, 'landscape exceeded the scene draw budget');
  assert(budget.triangles <= (lite ? 145000 : 230000), 'landscape exceeded the triangle budget');
  assert.equal(budget.lights, lite ? 2 : 4, 'landscape added light passes');
  arena.dispose(); arena.dispose();
  console.log('PASS', lite ? 'lite' : 'normal', 'connected downhill network, shared water/stone vertices and budgets', JSON.stringify(budget));
}
assert(budgets[1].triangles < budgets[0].triangles * .78, 'lite terrain/water/plant density did not reduce enough');
console.log('PASS Sapphire landscape topology and source geometry. Planning picking is verified by test-sapphire-arena.mjs; GPU review is separate.');
