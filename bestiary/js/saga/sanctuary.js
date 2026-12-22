// Saga, Map II: the Drowned Shrine built from ChatGPT's approved v07 model (models/saga/drowned-shrine.glb),
// with a spectators' gallery along the tops of its arches (gallery.js). Used by ?mode=saga2 only. The Sundering's
// own code-built shrine (js/sundering/shrine.js) is a different room and is untouched.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createGallery} from './gallery.js';
import {graphics} from '../display.js';

// The model's court is the board's own 7x8 floor. Lift it level with the pickable tiles the champions stand on.
const FLOOR = .036;
// Every lamp in the model: its light is worked out once per vertex at load, so no real lights are added.
const LAMPS = [[-5.45,2.04,4.7],[-5.45,2.27,1.48],[-5.45,2.42,-1.7],[-5.45,2.7,-4.9],[5.45,2.04,4.7],[5.45,2.27,1.48],
  [5.45,2.42,-1.7],[5.45,2.7,-4.9],[-2.64,1.11,-5.38],[2.64,1.11,-5.38],[-3.65,2.21,-9.2],[3.65,2.21,-9.2],[-2.85,1.51,-17.9],[2.85,1.51,-17.9]];

let model = null;
// Load before the match is drawn: Board.setArena builds a court synchronously.
export async function prepare(base = '../') {
  return model ??= await new GLTFLoader().loadAsync(base + 'models/saga/drowned-shrine.glb').then(g => (relight(g.scene), g.scene));
}
// Lamplight on stone, as a warm tint in the vertex colours.
export function lampTint(p, n, out, lamps = LAMPS) {
  let sum = 0;
  for (const [x,y,z] of lamps) {
    const dx = x-p.x, dy = y-p.y, dz = z-p.z, d2 = dx*dx+dy*dy+dz*dz;
    if (d2 > 20) continue;
    const d = Math.sqrt(d2) || 1, face = Math.max(0,(dx*n.x+dy*n.y+dz*n.z)/d);
    sum += (.25+.75*face)/(.35+d2)*(1-d2/20);
  }
  sum = Math.min(2.6,sum*2.5);
  return out.setRGB(1+sum*1.5,1+sum*.72,1+sum*.2);
}
const hour = {value: 0};
function ripple(m) {
  m.onBeforeCompile = s => {
    s.uniforms.hour = hour;
    s.vertexShader = 'varying vec2 pool;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npool=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = 'varying vec2 pool;uniform float hour;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec2 wave=vec2(sin(pool.x*2.3+pool.y*1.1+hour*.8)+.6*sin(pool.x*5.1-pool.y*3.7-hour*1.3),
                     sin(pool.y*2.7-pool.x*.9+hour*.7)+.6*sin(pool.y*4.6+pool.x*4.1+hour*1.1));
      normal=normalize(normal+mat3(viewMatrix)*vec3(wave.x,0.,wave.y)*.07);`);
  };
  m.customProgramCacheKey = () => 'saga-shrine-water';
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
      // The export's glass water makes three.js draw the whole room twice. A thin reflective sheet costs one draw.
      // Shallow and clear over the court, so the floor, plinths and hints read; deeper in the aisles.
      const P = o.geometry.attributes.position, C = new Float32Array(P.count*4).fill(1);
      for (let i = 0; i < P.count; i++) {
        p.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);
        C[4*i+3] = T.MathUtils.lerp(.12,.52,T.MathUtils.smoothstep(Math.max(Math.abs(p.x)-3.4,Math.abs(p.z)-4.15),0,.9));
      }
      o.geometry.setAttribute('color',new T.BufferAttribute(C,4));
      o.material = ripple(new T.MeshStandardMaterial({name, color: 0x1f5a5c, roughness: .2, metalness: .1, vertexColors: true, transparent: true, depthWrite: false}));
      m.dispose();
      return;
    }
    if (name === 'draining-water') { m.depthWrite = false; m.opacity = .3; return; }
    if (name === 'flame' || name === 'lamp-glass') { m.emissiveIntensity = name === 'flame' ? 2.4 : 1.5; return; }
    if (m.metalnessMap && name !== 'aged-gold') m.metalness = 0;
    turn.getNormalMatrix(o.matrixWorld);
    const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, C = new Float32Array(P.count*3);
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);
      n.fromBufferAttribute(N,i).applyMatrix3(turn).normalize();
      lampTint(p,n,c).toArray(C,i*3);
    }
    o.geometry.setAttribute('color',new T.BufferAttribute(C,3));
    m.vertexColors = true;
  });
}

export function makeArena(board) {
  const R = board.R, root = new T.Group(), lite = graphics().lite || innerWidth < 750 || innerHeight < 480;
  root.name = 'Saga II · the Drowned Shrine';
  model.position.y = FLOOR;
  root.add(model);
  const stone = {};
  model.traverse(o => { if (o.material?.name === 'basalt') stone.dark = o.material; if (o.material?.name === 'sandstone') stone.pale = o.material; });
  const gallery = createGallery({lite, lamps: LAMPS, tint: lampTint, stone});
  gallery.root.position.y = FLOOR;
  root.add(gallery.root);
  // The model brings its own floor, so the plain board furniture steps aside. Tiles stay pickable and show only their hints.
  const hiding = board.S.children.filter(x => x === board.midline || x === board.disc || x === board.dais || x.material === board.floorTrim);
  const seen = hiding.map(x => x.visible);
  for (const x of hiding) x.visible = false;
  const tileState = board.tiles.map(t => [t.material.transparent,t.material.depthWrite,t.material.opacity]);
  function paint() {
    for (const x of hiding) x.visible = false; // setArena shows the ground disc again after building a court
    for (const t of board.tiles) {
      const m = t.material;
      if (!m.transparent) { m.transparent = true; m.depthWrite = false; m.needsUpdate = true; }
      m.opacity = m.color.equals(t.userData.base) && m.emissive.getHex() === 0 ? 0 : .45;
    }
    R.render(board.S,board.C);
  }
  return {
    A: {fog: [0x0d2a30,24,62], hemi: [0xa9d2d4,0x24403f,1.25], sun: [0xe4f1e6,1.9,-4,10,6], exposure: .98, dais: 0x142f36},
    root, nocturne: true, paint,
    update(t) { hour.value = t; gallery.tick(t); },
    align() {},
    // fight3d.js calls these: a champion going down, the bell, and the result
    knockout(at) { if (!board.still) gallery.react(at); },
    respond(event) { if (!board.still && event !== 'combat') gallery.ovation(event); },
    dispose() {
      hiding.forEach((x,i) => { x.visible = seen[i]; });
      board.tiles.forEach((t,i) => { const m = t.material; [m.transparent,m.depthWrite,m.opacity] = tileState[i]; m.needsUpdate = true; });
      gallery.dispose();
      // Free the graphics memory but keep the parsed model: a rematch uploads it again without another download.
      model.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const v of Object.values(o.material)) if (v?.isTexture) v.dispose(); o.material.dispose(); } });
      root.remove(model);
    }
  };
}
