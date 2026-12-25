// node tools/test-saga-film.mjs (Node 22+)
// The Saga arenas' film sets: every file is there and light, the court is inside the picture on every screen, the set
// stays a handful of draws, and it puts the board back as it found it.
import {registerHooks} from 'node:module';
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import assert from 'node:assert/strict';
registerHooks({resolve(name, context, next) {
  if (name === 'three') return {url: new URL('../bestiary/js/vendor/three.module.min.js', import.meta.url).href, shortCircuit: true};
  return next(name, context);
}});
const T = await import('three');
const here = path => new URL('../bestiary/' + path, import.meta.url);
globalThis.matchMedia = () => ({matches: false});
globalThis.fetch = async url => { const at = here(String(url).slice(3)), ok = existsSync(at); return {ok, status: ok ? 200 : 404, url, json: async () => JSON.parse(readFileSync(at)), arrayBuffer: async () => { const b = readFileSync(at); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }}; };
globalThis.Image = class { set src(url) { queueMicrotask(() => existsSync(here(url.slice(3))) ? this.onload() : this.onerror()); } };

function webpSize(path) {
  const b = readFileSync(here(path)); assert.equal(b.toString('latin1', 8, 12), 'WEBP', path);
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 16383, b.readUInt16LE(28) & 16383];
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 16383) + 1, (n >> 14 & 16383) + 1]; }
  return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
}
const screens = {'a Pixel': [412, 915], 'a Pixel on its side': [915, 412], 'a Mac': [1440, 900], 'a wide monitor': [2560, 1080], 'a tablet': [820, 1180], 'an old phone': [320, 568]};
const sets = readdirSync(here('js/saga/')).filter(f => /^export const \{prepare, cameraPose, makeArena\}/m.test(readFileSync(here('js/saga/' + f), 'utf8')) && /from '.\/(film|horizon-hours).js'/.test(readFileSync(here('js/saga/' + f), 'utf8')));
assert(sets.length, 'no film sets');
for (const file of ['ishtar-gate.js', 'sun-court.js', 'buried-treasury.js', 'sanctuary.js', 'black-land.js', 'salt-road.js', 'last-pool.js', 'house-of-stone.js', 'sealed-door.js', 'horizon.js', 'horizon-2.js', 'horizon-3.js', 'horizon-4.js', 'horizon-5.js']) assert(sets.includes(file), file + ' is not a film set');

for (const file of sets) {
  const {prepare, cameraPose, makeArena} = await import('../bestiary/js/saga/' + file), id = /id: '([^']+)'/.exec(readFileSync(here('js/saga/' + file), 'utf8'))?.[1] || file.replace('.js', '');
  for (const which of ['desk', 'phone']) {
    const film = `saga/film/${id}-${which}.webp`, [w, h] = webpSize(film);
    assert(Math.max(w, h) >= 2200 && Math.max(w, h) <= 4096, `${film} is ${w}x${h}`); // sharp on a phone, and within every phone's texture limit
    assert(statSync(here(film)).size + statSync(here(film.replace('.webp', '-live.webp'))).size < 2.6e6, film + ' is heavy');
  }
  let last = null;
  for (const [name, [w, h]] of Object.entries(screens)) {
    globalThis.innerWidth = w; globalThis.innerHeight = h;
    const meta = await prepare('../'), m = meta[w >= h ? 'desk' : 'phone'], C = new T.PerspectiveCamera(38, w / h, .1, 80);
    const {look, home} = cameraPose(C); C.position.fromArray(home); C.lookAt(...look); C.updateMatrixWorld();
    for (const x of [-3.75, 3.75]) for (const z of [-4.25, 4.25]) { // the 7x8 floor
      const p = new T.Vector3(x, 0, z).project(C); assert(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, `${id}: the floor's corner is off ${name}`);
    }
    // and nothing outside the picture is ever on screen
    const up = Math.tan(19 * Math.PI / 180) / C.zoom; assert(up <= m.ty + 1e-6 && up * C.aspect <= m.tx + 1e-6, `${id}: ${name} sees past the picture`);

    const tile = () => { const t = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({color: 0x808080})); t.userData.base = t.material.color.clone(); return t; };
    const S = new T.Scene(), midline = new T.Object3D(), tiles = [tile(), tile()]; S.add(midline, ...tiles); tiles[1].material.emissive.setHex(0x224466);
    const board = {S, C, midline, tiles, still: false, R: {render() {}, domElement: {height: h}}}, arena = makeArena(board);
    let draws = 0, tris = 0; const parts = [];
    arena.root.traverse(o => { if (!o.isMesh && !o.isPoints) return; parts.push(o); draws++; if (o.isMesh) tris += (o.geometry.index || o.geometry.attributes.position).count / 3 * (o.geometry.instanceCount < 1e6 ? o.geometry.instanceCount : 1); assert([...o.geometry.attributes.position.array].every(Number.isFinite), o.name); });
    assert(draws <= 4, `${id}: ${draws} draws`); assert(tris < 22000, `${id}: ${tris} triangles`);
    assert(!parts.some(o => o.isLight), 'no lights of its own');
    arena.update(1); arena.paint(); assert(!midline.visible); assert.equal(tiles[0].material.opacity, 0); assert(tiles[1].material.opacity > 0, 'a hint still shows');
    const film = parts.find(o => o.name.startsWith('film')), {stir} = film.material.uniforms;
    arena.respond('combat'); arena.knockout({x: 0, z: 0}); const risen = stir.value; arena.respond('A');
    for (let t = 1; t < 12; t += .05) arena.update(t); assert.equal(stir.value, 0, 'the crowd settles'); last = {draws, tris, risen};
    arena.dispose(); assert(midline.visible); assert.equal(tiles[0].material.opacity, 1); assert.equal(arena.root.children.length, 0);
  }
  console.log(`${id}: ${last.draws} draws, ${Math.round(last.tris)} triangles on a phone${last.risen ? ', with a crowd that stirs' : ''}`);
}
// Africa: the live sun stands where the picture's does, the ground is level under the board, and each can be chosen
for (const [id, script] of [['black-land', 'blackland'], ['salt-road', 'saltroad'], ['last-pool', 'lastpool'], ['house-of-stone', 'housestone'], ['sealed-door', 'sealeddoor'], ...['', '-2', '-3', '-4', '-5'].map(n => ['horizon' + n, 'horizon'])]) {
  const act = script === 'horizon' && (+id.slice(8) || 1), module = readFileSync(here(`js/saga/${act ? 'horizon-hours' : id}.js`), 'utf8'), scene = readFileSync(new URL(`../blender/saga-film/${script}.py`, import.meta.url), 'utf8');
  const [x, y, z] = (act ? RegExp(`^SUNS = .*\\b${act}: \\(([^)]+)\\)`, 'm') : /^SUN = \(([^)]+)\)/m).exec(scene)[1].split(',').map(Number), sun = [...module.matchAll(/sun: \[0x\w+, ([^\]]+)\]/g)][act ? act - 1 : 0][1].split(',').map(Number).slice(1);
  assert(new T.Vector3(...sun).angleTo(new T.Vector3(x, z, -y)) < .02, id + ': the shadows fall another way in the picture');
  const meta = JSON.parse(readFileSync(here(`saga/film/${id}.json`))), bin = readFileSync(here(`saga/film/${id}.bin`));
  for (const which of ['desk', 'phone']) {
    const m = meta[which]; let on = 0;
    const at = i => [0, 1, 2].map(k => m.lo[k] + bin.readUInt16LE(m.at + (i * 3 + k) * 2) / 65535 * m.size[k]), first = m.at + Math.ceil(m.verts * 6 / 4) * 4;
    for (let t = 0; t < m.tris; t++) { // a flat floor may be a few large triangles, so what is measured is their height over each square's middle
      const [a, b, c] = [0, 1, 2].map(k => at(bin.readUInt16LE(first + (t * 3 + k) * 2))), area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (!area) continue;
      for (let px = -3; px <= 3; px++) for (let pz = -3.5; pz <= 3.5; pz++) {
        const v = ((px - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (pz - a[2])) / area, w = ((b[0] - a[0]) * (pz - a[2]) - (px - a[0]) * (b[2] - a[2])) / area; if (v < 0 || w < 0 || v + w > 1) continue;
        const py = a[1] + v * (b[1] - a[1]) + w * (c[1] - a[1]); if (Math.abs(py) > .3) continue; // a wall or a branch in front
        on++; assert(py < .043, `${id} ${which}: the ground pokes through the board at ${px}, ${pz}`);
      }
    }
    assert(on > 40, `${id} ${which}: ground under only ${on} squares`);
  }
  if (act > 1 && act < 5) continue; // only midnight and sunrise can be chosen
  for (const file of ['agora/view.js', 'shallows-setup.js']) assert(readFileSync(here('modes/js/' + file), 'utf8').includes(`'${id}'`), file + ' does not know ' + id);
  assert(existsSync(here(`art/arena/pick-${id}.webp`)), 'the Shallows has no picture of ' + id);
}
console.log('saga film ok');
