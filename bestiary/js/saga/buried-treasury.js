// Saga, Map III: the Buried Treasury (Drowned Royal Vault), built from bestiary/saga/buried-treasury.glb.
// Fully underground chamber below the Drowned Shrine, lit strictly from three Cycles-baked sources:
//   1. One narrow shaft of cold pale light falling through a high ceiling crack onto the 7x8 floor (+ dust)
//   2. The Tablet of Destinies' amber glow inside its dark rear recess (gold light only in cut writing)
//   3. Six small oil lamps casting warm amber pools and reflecting in shallow black channel water.
// Zero new real-time lights; AgX tone mapping scoped strictly to this arena's render pass.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// The model's court is the board's own 7x8 floor. Lift it level with the pickable tiles the champions stand on.
const FLOOR = .036;
// Tablet of Destinies (in dark rear recess) + 6 small oil lamps (exact match with Cycles bake & water reflections).
const TABLET = [0, 2.74, -8.12];
const OIL_LAMPS = [
  [-2.65, 0.62, -4.55],
  [ 2.65, 0.62, -4.55],
  [-5.88, 1.94, -3.95],
  [-5.88, 1.68,  3.55],
  [ 5.88, 1.94, -4.05],
  [ 5.55, 0.98,  3.35],
];
const LAMPS = [
  [TABLET[0], TABLET[1], TABLET[2], 1.8, 30],
  ...OIL_LAMPS.map(([x, y, z]) => [x, y, z, .45, 14]),
];
// HDR scale factor used when encoding treasury_lightmap.webp (LM_SCALE = 1.6).
// Three.js MeshStandardMaterial multiplies lightMap irradiance by RECIPROCAL_PI (1/pi).
const LM_INTENSITY = 1.6 * Math.PI * 0.98;

let model = null;
export async function prepare(base = '../') {
  return model ??= await new GLTFLoader().loadAsync(base + 'saga/buried-treasury.glb').then(g => (relight(g.scene), g.scene));
}

// Preserved export signature for compatibility with shared saga helpers.
export function lampTint(p, n, out, lamps = LAMPS) {
  let sum = 0;
  for (const [x, y, z, w = 1, r2 = 16] of lamps) {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2) continue;
    const d = Math.sqrt(d2) || 1, face = Math.max(0, (dx * n.x + dy * n.y + dz * n.z) / d);
    sum += w * (.25 + .75 * face) / (.5 + d2) * (1 - d2 / r2);
  }
  sum = Math.min(1.0, sum * .7);
  return out.setRGB(1 + sum * .55, 1 + sum * .26, 1 + sum * .04);
}

const hour = {value: 0};

// Shallow black subterranean floodwater that subtly ripples and mirrors the 6 oil lamps,
// the Tablet's amber glow, and a hushed cool glint from the overhead ceiling crack (zero extra lights!).
function blackReflectiveWater() {
  const lampUniforms = OIL_LAMPS.map(([x, y, z]) => new T.Vector3(x, y + FLOOR, z));
  const tabletPos = new T.Vector3(TABLET[0], TABLET[1] + FLOOR, TABLET[2]);
  const m = new T.MeshStandardMaterial({
    name: 'water',
    color: 0x05090e,
    roughness: 0.14,
    metalness: 0.18,
    transparent: true,
    opacity: 0.90,
    depthWrite: false,
  });
  m.onBeforeCompile = s => {
    s.uniforms.hour = hour;
    s.uniforms.uLamps = {value: lampUniforms};
    s.uniforms.uTablet = {value: tabletPos};
    s.vertexShader = 'varying vec3 vWPos;\n' + s.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
    );
    s.fragmentShader = `
      varying vec3 vWPos;
      uniform float hour;
      uniform vec3 uLamps[6];
      uniform vec3 uTablet;
    ` + s.fragmentShader.replace('#include <normal_fragment_maps>', `
      vec2 p = vWPos.xz;
      vec2 wave = vec2(
        sin(p.x * 2.6 + p.y * 1.4 + hour * 0.65) + 0.55 * sin(p.x * 5.8 - p.y * 4.1 - hour * 0.95),
        sin(p.y * 2.9 - p.x * 1.1 + hour * 0.55) + 0.55 * sin(p.y * 5.2 + p.x * 4.7 + hour * 0.85)
      );
      normal = normalize(normal + mat3(viewMatrix) * vec3(wave.x, 0.0, wave.y) * 0.030);
    `).replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      // Keep water genuinely dark black-slate; reflections carry the light!
      reflectedLight.directDiffuse *= 0.08;
      reflectedLight.indirectDiffuse *= 0.16;
      reflectedLight.directSpecular *= 0.22;

      vec3 wN = normalize(vec3(
        (sin(vWPos.x * 2.6 + vWPos.z * 1.4 + hour * 0.65) + 0.5 * cos(vWPos.x * 5.8 - vWPos.z * 4.1 - hour * 0.95)) * 0.055,
        1.0,
        (sin(vWPos.z * 2.9 - vWPos.x * 1.1 + hour * 0.55) + 0.5 * cos(vWPos.z * 5.2 + vWPos.x * 4.7 + hour * 0.85)) * 0.055
      ));
      vec3 wV = normalize(cameraPosition - vWPos);
      vec3 wR = reflect(-wV, wN);
      float fres = pow(1.0 - clamp(dot(wN, wV), 0.0, 1.0), 3.0) * 0.65 + 0.35;

      vec3 waterRefl = vec3(0.0);
      // 1. Crisp rippling amber reflection trails of all 6 small oil lamps on the shallow black floodwater!
      for (int i = 0; i < 6; i++) {
        vec3 toL = uLamps[i] - vWPos;
        float dist = length(toL);
        vec3 lDir = toL / max(0.001, dist);
        // Tight rippling mirror reflection streak (looks like true black water, NOT blurry fog!)
        float spec = pow(max(0.0, dot(wR, lDir)), 78.0);
        float glow = pow(max(0.0, dot(wR, lDir)), 14.0) * 0.14;
        float atten = 1.0 / (0.50 + dist * dist * 0.24);
        float flicker = 0.94 + 0.06 * sin(hour * 5.3 + float(i) * 2.1);
        waterRefl += vec3(1.00, 0.50, 0.09) * (spec * 3.8 + glow) * atten * flicker;
      }
      // 2. Deep warm amber reflection of the Tablet of Destinies in the rear channels
      {
        vec3 toT = uTablet - vWPos;
        float dT = length(toT);
        vec3 tDir = toT / max(0.001, dT);
        float specT = pow(max(0.0, dot(wR, tDir)), 34.0) * 1.85 + pow(max(0.0, dot(wR, tDir)), 8.0) * 0.12;
        float attenT = 1.0 / (1.0 + dT * dT * 0.09);
        waterRefl += vec3(1.00, 0.52, 0.10) * specT * attenT;
      }
      // 3. Subtle cold pale reflection from the high diagonal ceiling crack above the middle of the board
      {
        vec3 toC = vec3(-2.40, 13.40, -2.10) - vWPos;
        vec3 cDir = normalize(toC);
        float specC = pow(max(0.0, dot(wR, cDir)), 14.0) * 0.24;
        float nearBoard = exp(-dot(vWPos.xz, vWPos.xz) * 0.018);
        waterRefl += vec3(0.55, 0.74, 0.98) * specC * nearBoard;
      }
      reflectedLight.directSpecular += waterRefl * fres;
    `);
  };
  m.customProgramCacheKey = () => 'saga-treasury-black-water-v1';
  return m;
}

// Gossamer translucent volumetric cold light shaft descending from the ceiling crack onto the 7x8 board.
function makeDustShaftMaterial() {
  return new T.ShaderMaterial({
    name: 'dust-shaft',
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      hour,
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      uniform float hour;
      void main() {
        // Soft cylindrical Fresnel edge fade so cone silhouettes vanish completely!
        float ndv = abs(dot(normalize(vNormalV), normalize(vViewPos)));
        float edgeFade = pow(clamp(ndv, 0.0, 1.0), 1.65);
        // Smooth vertical fade near top crack and soft dissolve just above the board floor
        float vFade = smoothstep(0.0, 0.10, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        // Inner core cone clearly visible cold pale dusty beam cutting through the dim tomb!
        float layerGain = mix(0.26, 0.082, clamp(vUv.x, 0.0, 1.0));
        // Subtle drifting dusty ray striations inside the cold beam
        float dustWisp = 0.78 + 0.22 * sin(vUv.y * 18.0 - hour * 0.26 + vUv.x * 15.0);
        float alpha = edgeFade * vFade * layerGain * dustWisp;
        vec3 col = vec3(0.66, 0.84, 1.00);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
}

// Slowly drifting suspended dust specks catching light strictly inside the cold shaft.
function makeDustMotesMaterial() {
  return new T.ShaderMaterial({
    name: 'dust-motes',
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      hour,
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vPhase;
      varying float vHeight;
      uniform float hour;
      void main() {
        vUv = uv;
        vPhase = fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vHeight = clamp(position.y / 13.0, 0.0, 1.0);
        float ph = vPhase * 6.28318;
        vec3 p = position;
        p.x += sin(hour * 0.26 + ph) * 0.11;
        p.y += cos(hour * 0.20 + ph * 1.7) * 0.15;
        p.z += sin(hour * 0.23 + ph * 1.3) * 0.11;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vPhase;
      varying float vHeight;
      uniform float hour;
      void main() {
        // Soft circular dust speck (zero square polygon edges even in close-up!)
        float d = length(vUv - vec2(0.5));
        float circle = smoothstep(0.48, 0.08, d);
        if (circle < 0.01) discard;
        float twinkle = 0.45 + 0.55 * sin(hour * 0.85 + vPhase * 24.0);
        float vFade = smoothstep(0.04, 0.20, vHeight) * smoothstep(0.96, 0.78, vHeight);
        float a = 0.85 * circle * twinkle * vFade;
        gl_FragColor = vec4(vec3(0.78, 0.91, 1.00) * a, a);
      }
    `,
  });
}

// Patch baked subterranean vault materials so Cycles 256-sample lightMap + aoMap drive the entire
// cold-stone-vs-amber lighting hierarchy cleanly without unshadowed board lights washing out the dark vault!
function patchBakedVaultMaterial(m, opts = {}) {
  const {
    hemiKeep = 0.04,      // Keep real-time hemi near zero; Cycles holds true 3-source light + cool gloom bounce!
    directDiff = 0.08,    // Subtle live raking detail strictly masked by Cycles illumination
    directSpec = 0.35,    // Subtle specular gleam on treasure/wet ledges strictly in lit areas
    isFloor = false,
  } = opts;
  m.onBeforeCompile = s => {
    // Subtle cold blue-slate subterranean gloom clamp (modulated by AO) so carved walls never crush into plain #000000,
    // plus selective warm-hue restoration so clipped oil-lamp/Tablet hotspots stay pure deep amber while cold stone stays crisp blue-grey!
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_maps>',
      `irradiance *= ${hemiKeep.toFixed(3)};\n#include <lights_fragment_maps>\nfloat warmHue = clamp((irradiance.r - irradiance.b) * 0.45, 0.0, 1.0);\nirradiance *= mix(vec3(0.95, 1.00, 1.06), vec3(1.22, 0.72, 0.45), warmHue);\nirradiance += vec3(0.018, 0.036, 0.068);`
    );
    // 2. Mask unshadowed real-time champion lights by baked Cycles lightMap luminance & AO
    //    (keeps deep vault shadows cold & hushed while letting live champion shadows ground cleanly on the 7x8 floor!)
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      #ifdef USE_LIGHTMAP
        vec3 lmTex = texture2D(lightMap, vLightMapUv).rgb;
        float lmLuma = dot(lmTex, vec3(0.299, 0.587, 0.114));
        float litVis = smoothstep(0.08, 0.46, lmLuma);
      #else
        float litVis = 0.5;
      #endif
      #ifdef USE_AOMAP
        float aoVis = (texture2D(aoMap, vAoMapUv).r - 1.0) * aoMapIntensity + 1.0;
      #else
        float aoVis = 1.0;
      #endif
      float directMask = litVis * mix(0.45, 1.0, aoVis);
      reflectedLight.directDiffuse *= (${isFloor ? '0.28' : directDiff.toFixed(3)} * directMask);
      reflectedLight.directSpecular *= (${directSpec.toFixed(3)} * directMask);
      `
    );
  };
  m.customProgramCacheKey = () => `saga-treasury-vault-v1-${m.name}-${isFloor ? 1 : 0}`;
  return m;
}

function relight(scene) {
  scene.updateMatrixWorld(true);
  // Extract the embedded 2048x2048 Cycles colored Lightmap WebP from the hidden carrier mesh!
  let cyclesLightMap = null;
  const carriers = [];
  scene.traverse(o => {
    if (o.isMesh && (o.name === '__lightmap_carrier' || o.material?.name === '__lightmap')) {
      if (o.material?.map) {
        cyclesLightMap = o.material.map;
        cyclesLightMap.channel = 1;
        cyclesLightMap.colorSpace = T.SRGBColorSpace;
        cyclesLightMap.needsUpdate = true;
      }
      carriers.push(o);
    }
  });
  for (const c of carriers) c.parent?.remove(c);

  scene.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material, name = m.name;
    o.receiveShadow = name === 'ritual-stone';
    o.castShadow = false;

    if (name === 'water') {
      o.material = blackReflectiveWater();
      o.renderOrder = 1;
      m.dispose();
      return;
    }
    if (name === 'dust-shaft') {
      o.material = makeDustShaftMaterial();
      o.renderOrder = 4;
      o.frustumCulled = false;
      m.dispose();
      return;
    }
    if (name === 'dust-motes') {
      o.material = makeDustMotesMaterial();
      o.renderOrder = 5;
      o.frustumCulled = false;
      m.dispose();
      return;
    }
    if (name === 'drips') {
      o.material = new T.MeshBasicMaterial({
        name: 'drips',
        color: 0x7e99b5,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      o.renderOrder = 3;
      m.dispose();
      return;
    }
    if (name === 'tablet-glow') {
      // Deep blue lapis Tablet of Destinies with gold light strictly inside the incised cuneiform cuts!
      m.color.setRGB(0.85, 0.90, 1.0);
      m.emissive.setRGB(1.0, 0.72, 0.22);
      m.emissiveIntensity = 3.2;
      m.roughness = 0.55;
      m.metalness = 0.12;
      return;
    }
    if (name === 'flame') {
      m.emissive.setRGB(1.0, 0.62, 0.16);
      m.emissiveIntensity = 2.6;
      return;
    }

    // Bind Cycles 256-sample Lightmap & Contact AO on every baked static mesh (uv1)!
    const hasUV1 = !!o.geometry.attributes.uv1;
    if (hasUV1 && cyclesLightMap) {
      m.lightMap = cyclesLightMap;
      m.lightMapIntensity = name === 'ritual-stone' ? LM_INTENSITY * 0.92 : LM_INTENSITY;
    }
    if (m.aoMap) {
      m.aoMap.channel = 1;
      m.aoMapIntensity = name === 'ritual-stone' ? 0.75
        : name === 'bedrock' ? 0.95
        : name === 'silt' ? 0.85
        : 0.90;
    }

    if (name === 'ritual-stone') {
      m.roughness = 0.92;
      m.metalness = 0.0;
      patchBakedVaultMaterial(m, {hemiKeep: 0.05, directDiff: 0.28, directSpec: 0.15, isFloor: true});
    } else if (name === 'treasure') {
      m.roughness = 0.46;
      m.metalness = 0.35;
      patchBakedVaultMaterial(m, {hemiKeep: 0.04, directDiff: 0.10, directSpec: 0.65});
    } else {
      // vault-stone, bedrock, silt, oil-lamps: crisp cold blue-grey subterranean slate
      if (name === 'vault-stone') m.color.setRGB(0.24, 0.30, 0.39);
      else if (name === 'bedrock') m.color.setRGB(0.16, 0.21, 0.29);
      m.roughness = name === 'oil-lamps' ? 0.72 : 0.92;
      m.metalness = name === 'oil-lamps' ? 0.22 : 0.0;
      patchBakedVaultMaterial(m, {hemiKeep: 0.03, directDiff: 0.08, directSpec: 0.22});
    }
    m.needsUpdate = true;
  });
}

// Camera framing showing the full 7x8 board clearly on both 390x844 phones and 1280x800 desktops,
// with the open front, black reflective channels, cracked alcoves, collapsed corner, dark Tablet recess,
// vault ribs disappearing into darkness, and the cold shaft falling onto the middle of the board.
export function cameraPose(C) {
  const wide = C.aspect >= 1, pitch = wide ? .47 : .52, radius = 18.4;
  const look = wide ? [0, 1.95, -1.85] : [0, 1.72, -2.15];
  const pose = {look, home: [0, look[1] + radius * Math.sin(pitch), look[2] + radius * Math.cos(pitch)]};
  C.zoom = 1; C.position.fromArray(pose.home); C.lookAt(...look); C.updateMatrixWorld(); C.updateProjectionMatrix();
  const p = C.position.clone(); let zoom = 4;
  for (const [x, y, z, right, top, bottom] of wide
    ? [[3.85, 0, 4.5, .72, 1, .92], [7.2, 5.2, -5.8, .94, .88, 1], [3.8, 7.8, -9.2, .90, .78, 1]]
    : [[3.72, 0, 4.4, .93, 1, .49], [5.4, 2.4, -5.8, .95, .75, 1], [3.2, 7.6, -9.0, .92, .58, 1]]) {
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
    // Scope AgX filmic tone mapping strictly to this arena's render pass (preserves deep cold shadows & rich amber glow)
    const prevTM = R.toneMapping;
    R.toneMapping = T.AgXToneMapping;
    try {
      R.render(board.S, board.C);
    } finally {
      R.toneMapping = prevTM;
    }
  }

  return {
    // Subterranean cold blue-slate darkness (NO desert sky/fog!); cold high-crack sun aligns with baked shaft
    // so live champion shadows & highlights match the cold pale light falling on the 7x8 board!
    A: {
      fog: [0x060b12, 14, 34],
      hemi: [0x92bbe4, 0x1c140e, 0.76],
      sun: [0xcce2ff, 1.90, -2.6, 14.5, -2.2],
      exposure: 1.00,
      dais: 0x161d26,
    },
    root, nocturne: true, paint,
    update(t) { hour.value = t; },
    align() {},
    dispose() {
      hiding.forEach((x, i) => { x.visible = seen[i]; });
      board.tiles.forEach((t, i) => { const m = t.material; [m.transparent, m.depthWrite, m.opacity] = tileState[i]; m.needsUpdate = true; });
      const disposedTex = new Set();
      model.traverse(o => {
        if (o.isMesh) {
          o.geometry.dispose();
          for (const v of Object.values(o.material)) {
            if (v?.isTexture && !disposedTex.has(v)) { disposedTex.add(v); v.dispose(); }
          }
          o.material.dispose();
        }
      });
      root.remove(model);
    }
  };
}
