// Saga, Map V: the Ishtar Gate, built from bestiary/saga/ishtar-gate.glb.
// Loaded as a standalone preview via ?mode=ishtar-gate, matching sanctuary.js's lighting and floor conventions.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// The model's court is the board's own 7x8 floor. Lift it level with the pickable tiles the champions stand on.
const FLOOR = .036;
// Flanking gate lanterns (shifted outward alongside the moved lamassu statues so dragon reliefs stay unobstructed).
const LAMPS = [
  [-6.85, 2.01, -7.20],
  [ 6.85, 2.01, -7.20],
];

let model = null;
export async function prepare(base = '../') {
  return model ??= await new GLTFLoader().loadAsync(base + 'saga/ishtar-gate.glb').then(g => (relight(g.scene), g.scene));
}

// Gentle warm gate-lantern accent + soft daylight wash over the pale 7x8 limestone board so dark champions read clearly.
export function lampTint(p, n, out, lamps = LAMPS) {
  let sum = 0;
  for (const [x, y, z] of lamps) {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 18) continue;
    const d = Math.sqrt(d2) || 1, face = Math.max(0, (dx * n.x + dy * n.y + dz * n.z) / d);
    sum += (.25 + .75 * face) / (.5 + d2) * (1 - d2 / 18);
  }
  sum = Math.min(1.1, sum * 1.15);
  // Uniform soft overhead daylight lift across the pale fighting floor (zero glare hotspots, crisp champion contrast).
  const onBoard = n.y > .7 && Math.abs(p.x) < 3.6 && Math.abs(p.z) < 4.35 && Math.abs(p.y) < .2 ? .07 : 0;
  return out.setRGB(1 + onBoard + sum * .62, 1 + onBoard * .96 + sum * .30, 1 + onBoard * .88 + sum * .06);
}

const hour = {value: 0};
function ripple(m) {
  m.onBeforeCompile = s => {
    s.uniforms.hour = hour;
    s.vertexShader = 'varying vec2 pool;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npool=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = 'varying vec2 pool;uniform float hour;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `
      vec2 wave=vec2(sin(pool.x*2.3+pool.y*1.1+hour*.8)+.5*sin(pool.x*5.1-pool.y*3.7-hour*1.2),
                     sin(pool.y*2.6-pool.x*.9+hour*.7)+.5*sin(pool.y*4.5+pool.x*4.0+hour*1.0));
      normal=normalize(normal+mat3(viewMatrix)*vec3(wave.x,0.,wave.y)*.05);`);
  };
  m.customProgramCacheKey = () => 'saga-ishtar-water';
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
        name, color: 0x1d4e64, roughness: .26, metalness: .10, transparent: true, opacity: .68, depthWrite: false,
      }));
      m.dispose();
      return;
    }
    if (name === 'flame' || name === 'lamp-glass') {
      if (name === 'flame') {
        m.emissive.setRGB(1, .82, .52);
        m.emissiveIntensity = 1.65;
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
      // Matte stone floor: prevents bright specular sunlight hotspots that could mimic highlighted tiles.
      m.roughness = 1;
      m.metalness = 0;
    } else if (name === 'cobalt-brick' || name === 'gate-relief') {
      // Preserve glazed ceramic brick vs matte mortar-joint ORM roughness map.
      m.roughness = 1;
      m.metalness = name === 'gate-relief' ? 1 : 0;
    } else if (name === 'lapis') {
      m.metalness = 0;
      m.roughness = .58;
    } else if (m.metalnessMap && name !== 'aged-gold') {
      m.metalness = 0;
    }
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

// One camera framing the Ishtar Gate cleanly on both upright phones and wide desktops:
// keeps the 7x8 floor, both dragon and aurochs reliefs, deep cobalt arch, moved statues, and stepped battlements in view.
export function cameraPose(C) {
  const wide = C.aspect >= 1, pitch = wide ? .41 : .45, radius = 19.6;
  const look = wide ? [0, 3.15, -2.5] : [0, 2.85, -2.75];
  const pose = {look, home: [0, look[1] + radius * Math.sin(pitch), look[2] + radius * Math.cos(pitch)]};
  C.zoom = 1; C.position.fromArray(pose.home); C.lookAt(...look); C.updateMatrixWorld(); C.updateProjectionMatrix();
  const p = C.position.clone(); let zoom = 4;
  for (const [x, y, z, right, top, bottom] of wide
    ? [[3.85, 0, 4.5, .72, 1, .92], [7.6, 4.2, -5.2, .94, .92, 1], [6.5, 10.6, -8.6, .92, .74, 1]]
    : [[3.72, 0, 4.4, .93, 1, .49], [6.1, 4.6, -8.5, .95, .64, 1], [6.4, 10.6, -8.6, .95, .56, 1]]) {
    p.set(x, y, z).project(C);
    zoom = Math.min(zoom, right / Math.abs(p.x), p.y > 0 ? top / p.y : bottom / -p.y);
  }
  C.zoom = zoom; C.updateProjectionMatrix();
  return pose;
}

export function makeArena(board) {
  const R = board.R, root = new T.Group();
  root.name = 'Saga V · the Ishtar Gate';
  model.position.y = FLOOR;
  root.add(model);
  // Hide default plain board furniture; keep pickable tiles transparent unless highlighted.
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
    // Clear, haze-free foreground so the glazed cobalt gate stays deep and rich, transitioning into warm golden
    // desert haze past 34m along the Processional Way and distant Babylonian city skyline beyond the arch.
    A: {fog: [0xe3cda8, 34, 88], hemi: [0xfff4df, 0x765c45, 1.36], sun: [0xffebd0, 1.80, -8, 16, 11], exposure: .95, dais: 0x3b3025},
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
