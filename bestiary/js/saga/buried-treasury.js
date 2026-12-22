// Saga, Map III: the Buried Treasury (Relic Vaults), built from bestiary/saga/buried-treasury.glb.
// Loaded as a standalone preview via ?mode=buried-treasury, matching sanctuary.js's lighting and floor conventions.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// The model's court is the board's own 7x8 floor. Lift it level with the pickable tiles the champions stand on.
const FLOOR = .036;
// Tablet of Destinies (brightest centerpiece) + every hanging shrine lamp and dais lantern in the vault.
// Each entry: [x, y, z, weight, radius2]
const TABLET = [0, 2.66, -7.42]; // halo sits behind the Tablet so front cuneiform glyphs stay razor-sharp
const LAMPS = [
  [0, 2.66, -7.15, 2.4, 42],        // Tablet of Destinies — brightest amber-gold radiance in the room
  [-2.45, 1.01, -5.00, .48, 16],    // left dais lamp
  [ 2.45, 1.01, -5.00, .48, 16],    // right dais lamp
  [-6.00, 2.47, -3.30, .42, 16],    // western vault lamps
  [-6.00, 2.47,  0.10, .42, 16],
  [-6.00, 2.47,  3.50, .42, 16],
  [ 6.20, 2.36, -5.90, .40, 16],    // eastern breach lamps
  [ 6.20, 2.17, -2.30, .40, 16],
  [ 6.20, 1.76,  1.70, .40, 16],
  [ 6.20, 2.36,  4.70, .40, 16],
];

let model = null;
export async function prepare(base = '../') {
  return model ??= await new GLTFLoader().loadAsync(base + 'saga/buried-treasury.glb').then(g => (relight(g.scene), g.scene));
}

// Warm golden light baked once per vertex at load; strongest radiance spills from the Tablet of Destinies.
export function lampTint(p, n, out, lamps = LAMPS) {
  let sum = 0;
  for (const [x, y, z, w = 1, r2 = 20] of lamps) {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2) continue;
    const d = Math.sqrt(d2) || 1, face = Math.max(0, (dx * n.x + dy * n.y + dz * n.z) / d);
    sum += w * (.28 + .72 * face) / (.42 + d2) * (1 - d2 / r2);
  }
  sum = Math.min(2.2, sum * 1.45);
  return out.setRGB(1 + sum * 1.05, 1 + sum * .56, 1 + sum * .12);
}

const hour = {value: 0};
function ripple(m) {
  m.onBeforeCompile = s => {
    s.uniforms.hour = hour;
    s.vertexShader = 'varying vec2 pool;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npool=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = 'varying vec2 pool;uniform float hour;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `
      vec2 wave=vec2(sin(pool.x*2.1+pool.y*1.3+hour*.7)+.5*sin(pool.x*4.7-pool.y*3.4-hour*1.1),
                     sin(pool.y*2.4-pool.x*.8+hour*.6)+.5*sin(pool.y*4.3+pool.x*3.9+hour*.9));
      normal=normalize(normal+mat3(viewMatrix)*vec3(wave.x,0.,wave.y)*.045);`);
  };
  m.customProgramCacheKey = () => 'saga-treasury-water';
  return m;
}

function makeTabletAura() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255, 240, 175, 0.92)');
  g.addColorStop(0.28, 'rgba(255, 198, 78, 0.56)');
  g.addColorStop(0.62, 'rgba(230, 136, 26, 0.18)');
  g.addColorStop(1.0, 'rgba(180, 80, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.SpriteMaterial({map: tex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .64});
  const sp = new T.Sprite(mat);
  sp.position.set(TABLET[0], TABLET[1], TABLET[2]);
  sp.scale.set(2.3, 2.55, 1);
  return sp;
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
      // Deep, matte-calm sunken vault water — no harsh white specular glare spots.
      o.material = ripple(new T.MeshStandardMaterial({
        name, color: 0x183c42, roughness: .36, metalness: .05, transparent: true, opacity: .72, depthWrite: false,
      }));
      m.dispose();
      return;
    }
    if (name === 'tablet-glow') {
      // Make the Tablet of Destinies unmistakably the brightest thing in the room.
      m.color.setRGB(1, .97, .82);
      m.emissive.setRGB(1, .88, .40);
      m.emissiveIntensity = 5.4;
      m.roughness = .22;
      m.metalness = .04;
      m.side = T.DoubleSide;
      return;
    }
    if (name === 'flame' || name === 'lamp-glass') {
      // Subordinate to the Tablet of Destinies while still reading warmly.
      m.emissiveIntensity = name === 'flame' ? 1.45 : .92;
      return;
    }
    if (name === 'ritual-stone') {
      m.roughness = 1;
      m.metalness = 0;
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

// One camera framing the Buried Treasury cleanly on both upright phones and wide desktops:
// keeps the 7x8 floor, flanking relic plinths, lamassu, radiant Tablet of Destinies, and open sanctuary arch in view.
export function cameraPose(C) {
  const wide = C.aspect >= 1, pitch = wide ? .50 : .54, radius = 18.5;
  const look = wide ? [0, 1.85, -1.9] : [0, 1.65, -2.25];
  const pose = {look, home: [0, look[1] + radius * Math.sin(pitch), look[2] + radius * Math.cos(pitch)]};
  C.zoom = 1; C.position.fromArray(pose.home); C.lookAt(...look); C.updateMatrixWorld(); C.updateProjectionMatrix();
  const p = C.position.clone(); let zoom = 4;
  for (const [x, y, z, right, top, bottom] of wide
    ? [[3.85, 0, 4.5, .72, 1, .92], [6.8, 4.8, -5.8, .94, .88, 1], [3.6, 7.2, -9.2, .90, .75, 1]]
    : [[3.72, 0, 4.4, .93, 1, .49], [5.1, 2.2, -5.8, .95, .75, 1], [3.1, 7.2, -9.0, .92, .56, 1]]) {
    p.set(x, y, z).project(C);
    zoom = Math.min(zoom, right / Math.abs(p.x), p.y > 0 ? top / p.y : bottom / -p.y);
  }
  C.zoom = zoom; C.updateProjectionMatrix();
  return pose;
}

export function makeArena(board) {
  const R = board.R, root = new T.Group();
  root.name = 'Saga III · the Buried Treasury';
  model.position.y = FLOOR;
  root.add(model);
  const aura = makeTabletAura();
  aura.position.y += FLOOR;
  root.add(aura);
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
    A: {fog: [0xc7aa82, 32, 82], hemi: [0xeadbc4, 0x3b2d22, .92], sun: [0xffe0b2, 1.55, -6, 13, 9], exposure: .93, dais: 0x2b231d},
    root, nocturne: true, paint,
    update(t) {
      hour.value = t;
      const pulse = 1 + .05 * Math.sin(t * 2.1);
      aura.scale.set(2.3 * pulse, 2.55 * pulse, 1);
      aura.material.opacity = .60 + .08 * Math.sin(t * 2.1);
    },
    align() {},
    dispose() {
      hiding.forEach((x, i) => { x.visible = seen[i]; });
      board.tiles.forEach((t, i) => { const m = t.material; [m.transparent, m.depthWrite, m.opacity] = tileState[i]; m.needsUpdate = true; });
      aura.material.map.dispose();
      aura.material.dispose();
      model.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const v of Object.values(o.material)) if (v?.isTexture) v.dispose(); o.material.dispose(); } });
      root.remove(model);
    }
  };
}
