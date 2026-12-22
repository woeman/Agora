// Saga, Map IV: the Sun Court (Hammurabi's Senate), built from bestiary/saga/sun-court.glb.
// Loaded as a standalone preview via ?mode=sun-court, matching sanctuary.js's lighting and floor conventions.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// The model's court is the board's own 7x8 floor. Lift it level with the pickable tiles the champions stand on.
const FLOOR = .036;
// Every brazier and hanging gallery lamp in the model: baked once per vertex at load, so no real point lights are added.
const LAMPS = [
  [-2.13, 2.57, -7.19], [2.17, 2.57, -7.19],
  [-4.92, 1.87, -3.95], [-4.92, 1.87,  1.95],
  [ 4.92, 1.87, -3.95], [ 4.92, 1.87,  1.95],
];

let model = null;
// Load before the match is drawn: Board.setArena builds a court synchronously.
export async function prepare(base = '../') {
  return model ??= await new GLTFLoader().loadAsync(base + 'saga/sun-court.glb').then(g => (relight(g.scene), g.scene));
}

// Warm brazier and lamplight + soft daylight wash over the pale 7x8 limestone board so dark champions read clearly.
export function lampTint(p, n, out, lamps = LAMPS) {
  let sum = 0;
  for (const [x, y, z] of lamps) {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 22) continue;
    const d = Math.sqrt(d2) || 1, face = Math.max(0, (dx * n.x + dy * n.y + dz * n.z) / d);
    sum += (.28 + .72 * face) / (.45 + d2) * (1 - d2 / 22);
  }
  sum = Math.min(1.5, sum * 1.45);
  const onBoard = n.y > .7 && Math.abs(p.x) < 3.6 && Math.abs(p.z) < 4.35 && Math.abs(p.y) < .2 ? .08 : 0;
  return out.setRGB(1 + onBoard + sum * .78, 1 + onBoard * .96 + sum * .38, 1 + onBoard * .88 + sum * .08);
}

const hour = {value: 0};
function ripple(m) {
  m.onBeforeCompile = s => {
    s.uniforms.hour = hour;
    s.vertexShader = 'varying vec2 pool;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npool=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = 'varying vec2 pool;uniform float hour;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `
      vec2 wave=vec2(sin(pool.x*2.4+pool.y*1.2+hour*.8)+.55*sin(pool.x*5.0-pool.y*3.6-hour*1.2),
                     sin(pool.y*2.6-pool.x*.9+hour*.7)+.55*sin(pool.y*4.5+pool.x*4.0+hour*1.0));
      normal=normalize(normal+mat3(viewMatrix)*vec3(wave.x,0.,wave.y)*.06);`);
  };
  m.customProgramCacheKey = () => 'saga-sun-court-water';
  return m;
}

function relight(scene) {
  scene.updateMatrixWorld(true);
  const p = new T.Vector3(), n = new T.Vector3(), c = new T.Color(), turn = new T.Matrix3();
  scene.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material, name = m.name;
    o.receiveShadow = name === 'ritual-stone';
    o.castShadow = false;
    if (name === 'water') {
      o.material = ripple(new T.MeshStandardMaterial({
        name, color: 0x225a62, roughness: .18, metalness: .12, transparent: true, opacity: .76, depthWrite: false,
      }));
      m.dispose();
      return;
    }
    if (name === 'flame' || name === 'lamp-glass') {
      if (name === 'flame') {
        m.emissive.setRGB(1, .82, .52);
        m.emissiveIntensity = 1.75;
      } else {
        m.emissive.setRGB(.95, .42, .08);
        m.emissiveIntensity = 1.05;
      }
      return;
    }
    if (name === 'leaf') {
      m.side = T.DoubleSide;
      m.metalness = 0;
    }
    if (name === 'ritual-stone') {
      m.roughness = 1;
      m.metalness = 0;
    } else if (m.metalnessMap && name !== 'aged-gold') m.metalness = 0;
    turn.getNormalMatrix(o.matrixWorld);
    const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, oldC = o.geometry.attributes.color;
    const C = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
      n.fromBufferAttribute(N, i).applyMatrix3(turn).normalize();
      lampTint(p, n, c);
      if (oldC) { c.r *= oldC.getX(i); c.g *= oldC.getY(i); c.b *= oldC.getZ(i); }
      c.toArray(C, i * 3);
    }
    o.geometry.setAttribute('color', new T.BufferAttribute(C, 3));
    m.vertexColors = true;
  });
}

// One camera framing the Sun Court cleanly on both upright phones and wide desktops:
// upright phone keeps the full 7x8 floor, side and rear lawmakers, and all three law tablets in view.
export function cameraPose(C) {
  const wide = C.aspect >= 1, pitch = wide ? .49 : .54, radius = 18.5;
  const look = wide ? [0, 1.95, -2.0] : [0, 1.55, -2.35];
  const pose = {look, home: [0, look[1] + radius * Math.sin(pitch), look[2] + radius * Math.cos(pitch)]};
  C.zoom = 1; C.position.fromArray(pose.home); C.lookAt(...look); C.updateMatrixWorld(); C.updateProjectionMatrix();
  const p = C.position.clone(); let zoom = 4;
  for (const [x, y, z, right, top, bottom] of wide
    ? [[3.85, 0, 4.5, .72, 1, .92], [7.5, 4.4, -4.5, .94, .92, 1], [6.2, 6.1, -11.55, .94, .76, 1], [2.3, 6.95, -9.8, .9, .78, 1]]
    : [[3.72, 0, 4.4, .93, 1, .49], [5.35, 1.6, -4.2, .96, .85, 1], [4.45, 5.1, -9.45, .90, .58, 1], [6.1, 6.05, -11.55, .95, .60, 1]]) {
    p.set(x, y, z).project(C);
    zoom = Math.min(zoom, right / Math.abs(p.x), p.y > 0 ? top / p.y : bottom / -p.y);
  }
  C.zoom = zoom; C.updateProjectionMatrix();
  return pose;
}

export function makeArena(board) {
  const R = board.R, root = new T.Group();
  root.name = 'Saga IV · the Sun Court';
  model.position.y = FLOOR;
  root.add(model);
  // The model brings its own 7x8 floor, so the plain board furniture steps aside. Tiles stay pickable and show only their hints.
  const hiding = board.S.children.filter(x => x === board.midline || x === board.disc || x === board.dais || x.material === board.floorTrim);
  const seen = hiding.map(x => x.visible);
  for (const x of hiding) x.visible = false;
  const tileState = board.tiles.map(t => [t.material.transparent, t.material.depthWrite, t.material.opacity]);
  function paint() {
    for (const x of hiding) x.visible = false;
    for (const t of board.tiles) {
      const m = t.material;
      if (!m.transparent) { m.transparent = true; m.depthWrite = false; m.needsUpdate = true; }
      m.opacity = m.color.equals(t.userData.base) && m.emissive.getHex() === 0 ? 0 : .45;
    }
    R.render(board.S, board.C);
  }
  return {
    A: {fog: [0xdcc298, 34, 82], hemi: [0xfff2d8, 0x735840, 1.24], sun: [0xffe9c2, 2.18, -7, 16, 9], exposure: .95, dais: 0x3b2f24},
    root, nocturne: true, paint,
    update(t) { hour.value = t; },
    align() {},
    dispose() {
      hiding.forEach((x, i) => { x.visible = seen[i]; });
      board.tiles.forEach((t, i) => { const m = t.material; [m.transparent, m.depthWrite, m.opacity] = tileState[i]; m.needsUpdate = true; });
      model.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const v of Object.values(o.material)) if (v?.isTexture) v.dispose(); o.material.dispose(); } });
      root.remove(model);
    }
  };
}
