// Saga, Map V: the Ishtar Gate, built from bestiary/saga/ishtar-gate.glb.
// Uses Blender Cycles 256-sample baked colored lightmap (uv1 -> lightMap) and contact AO (uv1 -> aoMap),
// two-sided translucent date-palm foliage shading, dual-scale world-space sand anti-tiling,
// atmospheric desert sky dome, and AgX tone mapping scoped strictly to this arena's render pass.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// The model's court is the board's own 7x8 floor. Lift it level with the pickable tiles the champions stand on.
const FLOOR = .036;
// Flanking gate lanterns (warm local accents; Cycles lightmap already holds shadowed fire bounce + sun/sky shadows).
const LAMPS = [
  [-6.85, 2.01, -7.20],
  [ 6.85, 2.01, -7.20],
];
// Low warm afternoon sun direction matching the Cycles bake (left-front-west).
const SUN_DIR = new T.Vector3(-15.0, 9.2, 8.2).normalize();
// HDR scale factor used when encoding ishtar_lightmap.webp (LM_SCALE = 2.4).
// Three.js MeshStandardMaterial multiplies lightMap irradiance by RECIPROCAL_PI (1/pi).
const LM_INTENSITY = 2.4 * Math.PI * 0.96;

let model = null;
export async function prepare(base = '../') {
  return model ??= await new GLTFLoader().loadAsync(base + 'saga/ishtar-gate.glb').then(g => (relight(g.scene), g.scene));
}

// Preserved export signature for compatibility with shared saga helpers.
export function lampTint(p, n, out, lamps = LAMPS) {
  let sum = 0;
  for (const [x, y, z] of lamps) {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 14) continue;
    const d = Math.sqrt(d2) || 1, face = Math.max(0, (dx * n.x + dy * n.y + dz * n.z) / d);
    sum += (.25 + .75 * face) / (.6 + d2) * (1 - d2 / 14);
  }
  sum = Math.min(.55, sum * .65);
  return out.setRGB(1 + sum * .42, 1 + sum * .20, 1 + sum * .04);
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

// Patch baked arena materials so Cycles lightMap + aoMap drive shadows and crevices cleanly
// without unshadowed real-time rim/fill/hemi lights (tuned for champions) washing out baked shadows.
function patchBakedMaterial(m, opts = {}) {
  const {
    hemiKeep = 0.12,        // keep only tiny real-time hemi fraction; Cycles lightmap holds true sky+bounce
    directDiff = 0.22,      // subtle live raking normal detail masked by baked Cycles sun visibility
    directSpec = 0.85,      // live specular gleam on sunlit glazed bricks/stone, occluded in baked shadows
    isSand = false,
    isLeaf = false,
    isFloor = false,
  } = opts;
  m.onBeforeCompile = s => {
    if (isSand || isLeaf) {
      s.vertexShader = 'varying vec3 vArenaWorld;\n' + s.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvArenaWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      );
      s.fragmentShader = 'varying vec3 vArenaWorld;\n' + s.fragmentShader;
    }
    if (isSand) {
      // Dual-scale rotated anti-tiling + organic desert wind-drift variation (eliminates countable sand repeats)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 sUv1 = vMapUv;
          mat2 sRot = mat2(0.819, -0.574, 0.574, 0.819);
          vec2 sUv2 = sRot * (vMapUv * 0.37) + vec2(0.41, 0.19);
          vec2 sUv3 = mat2(0.423, 0.906, -0.906, 0.423) * (vMapUv * 0.15) + vec2(0.13, 0.67);
          float sMix1 = 0.5 + 0.5 * sin(vArenaWorld.x * 0.17 + vArenaWorld.z * 0.13 + sin(vArenaWorld.z * 0.07) * 1.4);
          float sMix2 = 0.5 + 0.5 * cos(vArenaWorld.x * 0.09 - vArenaWorld.z * 0.11);
          vec4 tS1 = texture2D(map, sUv1);
          vec4 tS2 = texture2D(map, sUv2);
          vec4 tS3 = texture2D(map, sUv3);
          vec4 sampledDiffuseColor = mix(mix(tS1, tS2, smoothstep(0.22, 0.78, sMix1) * 0.55), tS3, sMix2 * 0.28);
          float macroDrift = 0.94 + 0.11 * sin(vArenaWorld.x * 0.065 + vArenaWorld.z * 0.045) * cos(vArenaWorld.x * 0.04 - vArenaWorld.z * 0.08);
          sampledDiffuseColor.rgb *= vec3(macroDrift * 1.01, macroDrift, macroDrift * 0.97);
          diffuseColor *= sampledDiffuseColor;
        #endif`
      );
    }
    // 1. Damp real-time hemi irradiance right before adding our Cycles colored lightMap irradiance
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_maps>',
      `irradiance *= ${hemiKeep.toFixed(3)};\n#include <lights_fragment_maps>`
    );
    // 2. Mask unshadowed real-time directDiffuse & directSpecular by Cycles lightMap/AO shadow visibility
    //    (so inside the arch, behind statues, under ledges & wall-floor seams stay genuinely dark & cool!)
    const shadowMaskCode = isLeaf
      ? `
        // Two-sided foliage sunlit wrap + warm translucent palm transmission (fixes pitch-black undersides!)
        float lmVis = 0.75;
        #ifdef USE_LIGHTMAP
          vec3 lmRaw = texture2D(lightMap, vLightMapUv).rgb;
          lmVis = clamp(dot(lmRaw, vec3(0.30, 0.59, 0.11)) * 1.65, 0.25, 1.15);
        #endif
        vec3 sunDirV = normalize((viewMatrix * vec4(${SUN_DIR.x.toFixed(4)}, ${SUN_DIR.y.toFixed(4)}, ${SUN_DIR.z.toFixed(4)}, 0.0)).xyz);
        float wrapDiff = clamp(abs(dot(geometryNormal, sunDirV)) * 0.65 + 0.35, 0.30, 1.0);
        float backTrans = pow(clamp(dot(geometryViewDir, -sunDirV), 0.0, 1.0), 2.2) * 0.38 + 0.22;
        reflectedLight.directDiffuse = reflectedLight.directDiffuse * 0.32 + diffuseColor.rgb * vec3(0.56, 0.52, 0.34) * (wrapDiff * 0.42 + backTrans * 0.30) * lmVis;
        reflectedLight.directSpecular *= 0.20;
      `
      : `
        #ifdef USE_LIGHTMAP
          vec3 lmTex = texture2D(lightMap, vLightMapUv).rgb;
          float lmLuma = dot(lmTex, vec3(0.299, 0.587, 0.114));
          // Sunlit surfaces have high warm lightmap luminance (>0.38); shadowed crevices drop below ~0.26
          float sunVis = smoothstep(0.18, 0.52, lmLuma);
        #else
          float sunVis = 1.0;
        #endif
        #ifdef USE_AOMAP
          float aoVis = (texture2D(aoMap, vAoMapUv).r - 1.0) * aoMapIntensity + 1.0;
        #else
          float aoVis = 1.0;
        #endif
        float directMask = sunVis * mix(0.45, 1.0, aoVis);
        reflectedLight.directDiffuse *= (${isFloor ? '0.42' : directDiff.toFixed(3)} * directMask);
        reflectedLight.directSpecular *= (${directSpec.toFixed(3)} * directMask);
      `;
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>\n${shadowMaskCode}`
    );
  };
  m.customProgramCacheKey = () => `saga-ishtar-v2-${m.name}-${isSand ? 1 : 0}-${isLeaf ? 1 : 0}-${isFloor ? 1 : 0}`;
  return m;
}

function relight(scene) {
  scene.updateMatrixWorld(true);
  // Extract the embedded 2048x2048 Cycles colored Lightmap WebP from the hidden zero-area carrier mesh!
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

    if (name === 'sky') {
      o.material = new T.MeshBasicMaterial({
        name: 'sky',
        vertexColors: true,
        side: T.FrontSide,
        fog: false,
        depthWrite: false,
      });
      o.renderOrder = -10;
      o.frustumCulled = false;
      m.dispose();
      return;
    }

    if (name === 'water') {
      o.material = ripple(new T.MeshStandardMaterial({
        name, color: 0x264b59, roughness: .32, metalness: .08, transparent: true, opacity: .62, depthWrite: false,
      }));
      m.dispose();
      return;
    }

    if (name === 'flame' || name === 'lamp-glass') {
      if (name === 'flame') {
        m.emissive.setRGB(1, .76, .42);
        m.emissiveIntensity = 1.55;
      } else {
        m.emissive.setRGB(.90, .40, .10);
        m.emissiveIntensity = 0.95;
      }
      return;
    }

    // Bind Cycles 256-sample Lightmap & AO on every baked static mesh (uv1)!
    const hasUV1 = !!o.geometry.attributes.uv1;
    if (hasUV1 && cyclesLightMap) {
      m.lightMap = cyclesLightMap;
      // Floor receives slightly stronger real-time sun so live champion shadows stay crisp!
      m.lightMapIntensity = name === 'ritual-stone' ? LM_INTENSITY * 0.78
        : name === 'leaf' ? LM_INTENSITY * 0.72
        : LM_INTENSITY;
    }
    if (m.aoMap) {
      m.aoMap.channel = 1;
      m.aoMapIntensity = name === 'ritual-stone' ? 0.82
        : name === 'guardian-stone' ? 1.12
        : name === 'basalt' ? 0.55
        : name === 'sand' ? 0.86
        : name === 'leaf' ? 0.65
        : 1.04;
    }

    // Material-specific physical calibration (strictly non-plastic, ceramic glaze vs matte stone/mudbrick)
    if (name === 'leaf') {
      m.side = T.DoubleSide;
      m.metalness = 0;
      m.roughness = 0.88;
      patchBakedMaterial(m, {hemiKeep: 0.24, directDiff: 0.32, directSpec: 0.20, isLeaf: true});
    } else if (name === 'ritual-stone') {
      m.roughness = 1.0;
      m.metalness = 0;
      patchBakedMaterial(m, {hemiKeep: 0.14, directDiff: 0.42, directSpec: 0.22, isFloor: true});
    } else if (name === 'cobalt-brick' || name === 'gate-relief' || name === 'lapis') {
      // True glazed ceramic brick (zero metalness! soft ceramic satin shine from ORM roughness map!)
      m.roughness = 1.0;
      m.metalness = 0;
      patchBakedMaterial(m, {hemiKeep: 0.10, directDiff: 0.22, directSpec: 0.95});
    } else if (name === 'sand') {
      m.roughness = 1.0;
      m.metalness = 0;
      if (m.normalScale) m.normalScale.set(1.55, 1.55);
      patchBakedMaterial(m, {hemiKeep: 0.10, directDiff: 0.32, directSpec: 0.22, isSand: true});
    } else if (name === 'aged-gold') {
      m.roughness = 1.0;
      m.metalness = 1.0;
      patchBakedMaterial(m, {hemiKeep: 0.12, directDiff: 0.22, directSpec: 0.85});
    } else {
      // earthen-brick, sandstone, guardian-stone, palm-bark, rubble, basalt: strictly matte ancient masonry/stone
      m.roughness = 1.0;
      m.metalness = 0;
      patchBakedMaterial(m, {hemiKeep: 0.10, directDiff: 0.20, directSpec: 0.35});
    }

    if (o.geometry.attributes.color) {
      m.vertexColors = true;
    }
    m.needsUpdate = true;
  });
}

// One camera framing the Ishtar Gate cleanly on both upright phones and wide desktops:
// keeps the 7x8 floor, both dragon and aurochs reliefs, deep lapis arch, guardian statues, and battlements in view.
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

  // Expand far clip plane cleanly so our atmospheric sky dome & distant hazy Babylon skyline never clip; restored on dispose.
  const prevFar = board.C.far;
  board.C.far = 165;
  board.C.updateProjectionMatrix();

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
    // Use AgX filmic tone mapping strictly for this arena pass (soft desaturated highlights, natural lapis & sand),
    // restoring the renderer's tone mapping immediately so champions in other arenas are completely unchanged.
    const prevTM = R.toneMapping;
    R.toneMapping = T.AgXToneMapping;
    try {
      R.render(board.S, board.C);
    } finally {
      R.toneMapping = prevTM;
    }
  }

  return {
    // Late-afternoon warm gold horizon mist fading smoothly past 26m so distant Babylon glows warmly against clear blue sky.
    // Sun direction matches the Cycles low-left-front warm late-afternoon sun so live champion shadows align with baked shadows!
    A: {
      fog: [0xebb970, 26, 86],
      hemi: [0xd2e4f8, 0x856642, 0.96],
      sun: [0xffc680, 2.06, -15, 9.2, 8.2],
      exposure: 1.02,
      dais: 0x3b3025,
    },
    root, nocturne: true, paint,
    update(t) { hour.value = t; },
    align() {},
    dispose() {
      board.C.far = prevFar;
      board.C.updateProjectionMatrix();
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
