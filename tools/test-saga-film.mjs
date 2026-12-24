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
const sets = readdirSync(here('js/saga/')).filter(f => readFileSync(here('js/saga/' + f), 'utf8').includes("from './film.js'"));
assert(sets.length, 'no film sets');

for (const file of sets) {
  const {prepare, cameraPose, makeArena} = await import('../bestiary/js/saga/' + file), id = /id: '([^']+)'/.exec(readFileSync(here('js/saga/' + file), 'utf8'))[1];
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
console.log('saga film ok');
