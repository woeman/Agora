// node tools/test-fight-camera.mjs (Node 22+)
// The fight camera: every creature still standing is on screen from every angle and clear of the panels, close enough to
// see, on every screen; hands can move, zoom and turn it without losing the court or looking past a painted arena.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
registerHooks({resolve(name, context, next) {
  if (name === 'three') return {url: new URL('../bestiary/js/vendor/three.module.min.js', import.meta.url).href, shortCircuit: true};
  return next(name, context);
}});
const T = await import('three');
const {FIGHT_VIEWS, createFightCamera, fitLens, zoomLens, insidePicture, useLens, turnedPose, keepCourt, takeTurn, turnBy, cutaway, floorAt, fightersBox, veil, home} = await import('../bestiary/js/fight-camera.js');

const screens = {'a Pixel': [412, 915], 'a Pixel on its side': [915, 412], 'a Mac': [1512, 860], 'a wide monitor': [2560, 1080], 'a tablet': [820, 1180]};
const base = {home: [0, 9.2, 14.3], look: [0, .5, -2]}; // about where a painted arena's picture was taken from
const aim = (C, {home, look}) => { C.position.fromArray(home); C.lookAt(...look); C.updateMatrixWorld(); };
const at3 = (x, z) => { const g = new T.Object3D(); g.position.set(x, 0, z); return g; };
const stand = (x, z, size = 1) => ({unit: {alive: true}, size, g: at3(x, z), body: new T.Object3D()});
const armies = {
  'the opening': [-3, -1, 1, 3].flatMap(x => [stand(x, -3.5), stand(x, 3.5)]), 'a brawl': [stand(-1, 0), stand(0, .5, 1.3), stand(1, -.5), stand(-2, 1)],
  'the last two': [stand(2.6, 2.6), stand(3, 3.5)],
};
let shots = 0;
for (const [screen, [w, h]] of Object.entries(screens)) for (const film of [true, false]) for (const [name, figs] of Object.entries(armies)) for (let i = 0; i < FIGHT_VIEWS.length; i++) {
  const cam = createFightCamera(), C = new T.PerspectiveCamera(38, w / h, .1, 80); C.zoom = .72; if (w < h) C.zoom = .46; C.updateProjectionMatrix();
  const board = {C, figs: new Map(figs.map((f, k) => [k, f])), battle: {}, arena: {film}};
  cam.choose(i); cam.begin(); cam.ring();
  if (cam.pose) { C.zoom = 1; C.updateProjectionMatrix(); }
  aim(C, cam.pose ? turnedPose(cam.pose) : base);
  for (let t = 0; t < 12; t += 1 / 30) { C.clearViewOffset(); C.updateMatrixWorld(); cam.follow(board, 1 / 30); useLens(C, cam.lens); }
  cutaway(C, cam.pose, film);
  const box = fightersBox(figs, C), at = `${FIGHT_VIEWS[i].id}, ${name}, ${screen}${film ? ', painted' : ''}`;
  assert(box.l > -1.001 && box.r < 1.001 && box.b > -1.001 && box.t < 1.001, `${at}: someone is off screen ${JSON.stringify(box)}`);
  for (const f of figs) for (const y of [0, 1.3]) { const p = f.g.position.clone().setY(y * f.size).project(C); assert(p.z > -1 && p.z < 1, `${at}: cut away`); }
  if (cam.view.follow) { // the last few are not blown up without end
    const a = new T.Vector3().project(C), b = new T.Vector3().setFromMatrixColumn(C.matrixWorld, 0).project(C); const square = Math.hypot((a.x - b.x) * w, (a.y - b.y) * h) / 2 / Math.min(h, w * 1.3), f = cam.free, fills = Math.max((box.r - box.l) / (f.r - f.l), (box.t - box.b) / (f.t - f.b));
    assert(square < .23, `${at}: too close`); assert(fills > .85 || square > .17, `${at}: too far (${fills}, ${square})`);
  } else assert.deepEqual(cam.lens, home(), 'the whole board is the whole board');
  if (film && !cam.pose) assert(Math.abs(cam.lens.x) <= 1 - 1 / cam.lens.s + 1e-9 && Math.abs(cam.lens.y) <= 1 - 1 / cam.lens.s + 1e-9, `${at}: past the edge of the picture`);
  shots++;
}
console.log(`PASS ${shots} fights framed: everyone in sight, filling the screen, never past a picture's edge`);

{ // a flier's circuit does not pump the view in and out
  const cam = createFightCamera(), C = new T.PerspectiveCamera(38, 1.76, .1, 80); aim(C, base);
  const bird = stand(3, 0), board = {C, figs: new Map([[0, bird], [1, stand(-1, 0)]]), battle: {}, arena: {}}; cam.begin();
  assert.equal(cam.follow(board, 1 / 30), false, 'it opens on both sides'); assert.deepEqual(cam.lens, home()); cam.ring();
  let low = 9, high = 0;
  for (let t = 0; t < 30; t += 1 / 30) { bird.g.position.set(3 * Math.cos(t), 0, 3 * Math.sin(t)); C.clearViewOffset(); C.updateMatrixWorld(); cam.follow(board, 1 / 30); if (t > 10) { low = Math.min(low, cam.lens.s); high = Math.max(high, cam.lens.s); } }
  assert(high / low < 1.35, `the view pumps ${low} to ${high}`);
}
{ // by hand
  const l = home(), at = {x: .4, y: -.3}, C = new T.PerspectiveCamera(38, 1.76, .1, 80); aim(C, base);
  const spot = floorAt(C, at.x, at.y); zoomLens(l, 2, at); useLens(C, l); assert(floorAt(C, at.x, at.y).distanceTo(spot) < 1e-6, 'the spot under the pointer stays there');
  l.x = 5; l.y = 5; useLens(C, l); for (let i = 0; i < 6; i++) { keepCourt(C, l); useLens(C, l); }
  const mid = floorAt(C); assert(!mid || (Math.abs(mid.x) < 4.6 && Math.abs(mid.z) < 5.2), 'lost the court');
  const edge = insidePicture({x: 3, y: -3, s: .5}); assert.deepEqual([Math.abs(edge.x), Math.abs(edge.y), edge.s], [0, 0, 1]);

  const cam = createFightCamera(); cam.lens = {x: .1, y: -.2, s: 2}; C.zoom = .8; C.updateProjectionMatrix(); useLens(C, cam.lens);
  const pivot = floorAt(C), beside = pivot.clone().add(new T.Vector3(1, 0, 0)), was = beside.clone().project(C);
  takeTurn(cam, C, new T.Vector3()); C.clearViewOffset(); C.zoom = 1; C.updateProjectionMatrix(); aim(C, turnedPose(cam.turn)); useLens(C, cam.lens);
  assert(pivot.clone().project(C).length() - 1 < .01 && Math.abs(beside.clone().project(C).x - was.x) < .02, 'the view jumps when a turn starts');
  assert(cam.follows, 'turning keeps following');
  for (let i = 0; i < 200; i++) turnBy(cam.turn, .1, .1, true); assert(cam.turn.yaw < .9 && cam.turn.pitch < 1.45, 'a painted arena can be seen only so far round');
  for (let i = 0; i < 200; i++) turnBy(cam.turn, .1, 0); assert(Math.abs(cam.turn.yaw) <= Math.PI + .1);
  assert.equal(veil({yaw: 0, pitch: .5}), 0); assert.equal(veil({yaw: .7, pitch: .5}), 1);
  const kept = {}, saved = {get: () => kept.id, set: id => { kept.id = id; }}; createFightCamera(saved).choose(2); assert.equal(createFightCamera(saved).view.id, 'low', 'the angle is kept for the next fight');
}
console.log('PASS a circling flier leaves the view steady; zoom, move, turn and the kept angle');
