// node tools/test-planning-camera.mjs
// Project and ray-pick the actual 7 x 4 placement geometry with Three.js.
import assert from 'node:assert/strict';
import * as T from '../bestiary/js/vendor/three.module.min.js';
import {planningFraming} from '../bestiary/js/framing.js';

const tiles = [];
for (let r = 4; r < 8; r++) for (let c = 0; c < 7; c++) {
  const tile = new T.Mesh(new T.BoxGeometry(.966, .08, .966));
  tile.position.set(c - 3, 0, r - 3.5 + .25);
  tile.userData = {c, r};
  tile.updateMatrixWorld();
  tiles.push(tile);
}
const ray = new T.Raycaster();
for (const width of [302, 342, 372, 412]) for (const height of [220, 280, 320, 420]) {
  const pose = planningFraming(width / height);
  const camera = new T.OrthographicCamera(pose.left, pose.right, pose.top, pose.bottom, .1, 80);
  camera.position.fromArray(pose.home);
  camera.lookAt(new T.Vector3(...pose.look));
  camera.updateMatrixWorld();
  let narrowest = Infinity, shallowest = Infinity;
  const project = p => p.clone().project(camera);
  for (const tile of tiles) {
    const corners = [[-.483, -.483], [.483, -.483], [-.483, .483], [.483, .483]]
      .map(([dx, dz]) => project(tile.position.clone().add(new T.Vector3(dx, .04, dz))));
    for (const p of corners) {
      assert.ok(Math.abs(p.x) < .99 && Math.abs(p.y) < .99, `cropped tile ${width}x${height}`);
    }
    const w = Math.min(corners[1].x - corners[0].x, corners[3].x - corners[2].x) * width / 2;
    const h = Math.abs(corners[2].y - corners[0].y) * height / 2;
    narrowest = Math.min(narrowest, w);
    shallowest = Math.min(shallowest, h);
    // Centre and four inset corners must select this exact tile, with no
    // neighbour overlap or dependence on a creature's changing pose.
    for (const [dx, dz] of [[0, 0], [-.44, -.44], [.44, -.44], [-.44, .44], [.44, .44]]) {
      const p = project(tile.position.clone().add(new T.Vector3(dx, .04, dz)));
      ray.setFromCamera(new T.Vector2(p.x, p.y), camera);
      assert.equal(ray.intersectObjects(tiles, false)[0]?.object, tile, `wrong tile ${width}x${height}`);
    }
    // Leave room above all ranks' normal standing heights, including the
    // outer columns. This is a camera envelope, not a new model-size limit.
    for (const dx of [-.49, .49]) {
      const head = project(tile.position.clone().add(new T.Vector3(dx, 2.2, 0)));
      assert.ok(Math.abs(head.x) < .99 && Math.abs(head.y) < .99, `cropped head ${width}x${height}`);
    }
  }
  if (width >= 372 && height >= 280) {
    assert.ok(narrowest >= 44 && shallowest >= 44, `small target ${width}x${height}`);
  }
  console.log(`${width}x${height}: smallest tile ${narrowest.toFixed(1)} x ${shallowest.toFixed(1)} CSS px; all 140 taps passed`);
}
