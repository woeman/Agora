// Saga, Map IV: the Sun Court (Hammurabi's Senate), built from bestiary/saga/sun-court.glb.
// Uses Blender Cycles 256-sample baked colored lightmap (uv1 -> lightMap) and contact AO (uv1 -> aoMap)
// under a hard white high-noon sun with deep cool blue shade beneath the sagging woven gallery awnings,
// sculpted robed Mesopotamian lawmakers in muted mineral dyes, three unique carved diorite law stelae,
// two-sided backlit canal date palms, and AgX tone mapping scoped strictly to this arena's render pass.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// The model's court is the board's own 7x8 floor. Lift it level with the pickable tiles the champions stand on.
const FLOOR = .036;
const LAMPS = [
  [-2.13, 2.57, -7.19], [2.17, 2.57, -7.19],
  [-4.92, 1.87, -3.95], [-4.92, 1.87,  1.95],
  [ 4.92, 1.87, -3.95], [ 4.92, 1.87,  1.95],
];
// Steep high-noon hard white sun direction matching the Cycles bake (~67 deg elevation, slightly front-left).
const SUN_DIR = new T.Vector3(-5.4, 18.5, 5.6).normalize();
// HDR scale factor used when encoding suncourt_lightmap.webp (LM_SCALE = 2.6).
const LM_INTENSITY = 2.6 * Math.PI * 0.96;

let model = null;
export async function prepare(base = '../') {
  return model ??= await new GLTFLoader().loadAsync(base + 'saga/sun-court.glb').then(g => (relight(g.scene), g.scene));
}

export function lampTint(p, n, out, lamps = LAMPS) {
  let sum = 0;
  for (const [x, y, z] of lamps) {
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 22) continue;
    const d = Math.sqrt(d2) || 1, face = Math.max(0, (dx * n.x + dy * n.y + dz * n.z) / d);
    sum += (.28 + .72 * face) / (.45 + d2) * (1 - d2 / 22);
  }
  sum = Math.min(1.2, sum * 1.15);
  return out.setRGB(1 + sum * .62, 1 + sum * .30, 1 + sum * .06);
}

const hour = {value: 0};
function rippleWater() {
  const m = new T.MeshStandardMaterial({
    name: 'water',
    color: 0x1a3b42,
    roughness: 0.14,
    metalness: 0.14,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  m.onBeforeCompile = s => {
    s.uniforms.hour = hour;
    s.vertexShader = 'varying vec2 pool;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\npool=(modelMatrix*vec4(position,1.)).xz;'
    );
    s.fragmentShader = 'varying vec2 pool;uniform float hour;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `
      vec2 wave=vec2(sin(pool.x*2.4+pool.y*1.2+hour*.8)+.55*sin(pool.x*5.0-pool.y*3.6-hour*1.2),
                     sin(pool.y*2.6-pool.x*.9+hour*.7)+.55*sin(pool.y*4.5+pool.x*4.0+hour*1.0));
      normal=normalize(normal+mat3(viewMatrix)*vec3(wave.x,0.,wave.y)*.055);`);
  };
  m.customProgramCacheKey = () => 'saga-sun-court-water-v2';
  return m;
}

// Patch baked Sun Court PBR materials so Cycles 256-sample high-noon lightmap & AO drive razor-crisp sunlight
// and DEEP COOL BLUE SHADE under the sagging awnings & galleries without real-time champion lights washing it out.
function patchBakedMaterial(m, opts = {}) {
  const {
    hemiKeep = 0.08,
    directDiff = 0.22,
    directSpec = 0.45,
    isSand = false,
    isLeaf = false,
    isFloor = false,
    isCloth = false,
  } = opts;
  m.onBeforeCompile = s => {
    if (isSand || isLeaf) {
      s.vertexShader = 'varying vec3 vCourtWorld;\n' + s.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvCourtWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      );
      s.fragmentShader = 'varying vec3 vCourtWorld;\n' + s.fragmentShader;
    }
    if (isSand) {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 sUv1 = vMapUv;
          mat2 sRot = mat2(0.819, -0.574, 0.574, 0.819);
          vec2 sUv2 = sRot * (vMapUv * 0.37) + vec2(0.41, 0.19);
          vec2 sUv3 = mat2(0.423, 0.906, -0.906, 0.423) * (vMapUv * 0.15) + vec2(0.13, 0.67);
          float sMix1 = 0.5 + 0.5 * sin(vCourtWorld.x * 0.17 + vCourtWorld.z * 0.13 + sin(vCourtWorld.z * 0.07) * 1.4);
          float sMix2 = 0.5 + 0.5 * cos(vCourtWorld.x * 0.09 - vCourtWorld.z * 0.11);
          vec4 sampledDiffuseColor = mix(
            mix(texture2D(map, sUv1), texture2D(map, sUv2), smoothstep(0.22, 0.78, sMix1) * 0.55),
            texture2D(map, sUv3), sMix2 * 0.28
          );
          float macroDrift = 0.95 + 0.09 * sin(vCourtWorld.x * 0.065 + vCourtWorld.z * 0.045) * cos(vCourtWorld.x * 0.04 - vCourtWorld.z * 0.08);
          sampledDiffuseColor.rgb *= vec3(macroDrift * 1.01, macroDrift, macroDrift * 0.98);
          diffuseColor *= sampledDiffuseColor;
        #endif`
      );
    }
    // 1. Damp unshadowed hemi + enrich luminous DEEP COOL BLUE SHADE under galleries & awnings (never muddy black!)
    const clothUnderside = isCloth
      ? `\nif (!gl_FrontFacing) { irradiance = irradiance * 0.56 + vec3(0.30, 0.24, 0.18); }`
      : '';
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_maps>',
      `irradiance *= ${hemiKeep.toFixed(3)};\n#include <lights_fragment_maps>${clothUnderside}\nfloat shadeAmt = 1.0 - smoothstep(0.14, 0.44, dot(irradiance, vec3(0.3, 0.59, 0.11)));\nirradiance += vec3(0.036, 0.064, 0.112) * shadeAmt;`
    );

    // 2. Mask real-time champion lights strictly by Cycles sun visibility + contact AO so deep gallery shade stays deep!
    const shadowMaskCode = isLeaf
      ? `
        float lmVis = 0.80;
        #ifdef USE_LIGHTMAP
          vec3 lmRaw = texture2D(lightMap, vLightMapUv).rgb;
          lmVis = clamp(dot(lmRaw, vec3(0.30, 0.59, 0.11)) * 1.55, 0.25, 1.15);
        #endif
        vec3 sunDirV = normalize((viewMatrix * vec4(${SUN_DIR.x.toFixed(4)}, ${SUN_DIR.y.toFixed(4)}, ${SUN_DIR.z.toFixed(4)}, 0.0)).xyz);
        float wrapDiff = clamp(abs(dot(geometryNormal, sunDirV)) * 0.65 + 0.35, 0.32, 1.0);
        float backTrans = pow(clamp(dot(geometryViewDir, -sunDirV), 0.0, 1.0), 2.0) * 0.34 + 0.22;
        reflectedLight.directDiffuse = reflectedLight.directDiffuse * 0.34 + diffuseColor.rgb * vec3(0.56, 0.55, 0.40) * (wrapDiff * 0.42 + backTrans * 0.28) * lmVis;
        reflectedLight.directSpecular *= 0.18;
      `
      : `
        #ifdef USE_LIGHTMAP
          vec3 lmTex = texture2D(lightMap, vLightMapUv).rgb;
          float lmLuma = dot(lmTex, vec3(0.299, 0.587, 0.114));
          // High-noon crisp shadow boundary: direct sunlight sits above ~0.36; deep gallery shade drops well below 0.24!
          float sunVis = smoothstep(0.18, 0.46, lmLuma);
        #else
          float sunVis = 1.0;
        #endif
        #ifdef USE_AOMAP
          float aoVis = (texture2D(aoMap, vAoMapUv).r - 1.0) * aoMapIntensity + 1.0;
        #else
          float aoVis = 1.0;
        #endif
        float directMask = sunVis * mix(0.42, 1.0, aoVis);
        reflectedLight.directDiffuse *= (${isFloor ? '0.44' : directDiff.toFixed(3)} * directMask);
        reflectedLight.directSpecular *= (${directSpec.toFixed(3)} * directMask);
      `;
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>\n${shadowMaskCode}`
    );
  };
  m.customProgramCacheKey = () => `saga-suncourt-v2-${m.name}-${isSand ? 1 : 0}-${isLeaf ? 1 : 0}-${isFloor ? 1 : 0}-${isCloth ? 1 : 0}`;
  return m;
}

function relight(scene) {
  scene.updateMatrixWorld(true);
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
      o.material = rippleWater();
      m.dispose();
      return;
    }

    if (name === 'flame' || name === 'lamp-glass') {
      if (name === 'flame') {
        m.emissive.setRGB(1.0, 0.72, 0.34);
        m.emissiveIntensity = 1.65;
      } else {
        m.emissive.setRGB(0.95, 0.42, 0.08);
        m.emissiveIntensity = 1.05;
      }
      return;
    }

    // Keep tiny 6cm clay/wax desk seals cleanly lit without sub-pixel baked lightmap artifacts!
    const hasUV1 = !!o.geometry.attributes.uv1 && name !== 'terracotta' && name !== 'wax';
    if (hasUV1 && cyclesLightMap) {
      m.lightMap = cyclesLightMap;
      m.lightMapIntensity = name === 'ritual-stone' ? LM_INTENSITY * 0.78
        : name === 'leaf' ? LM_INTENSITY * 0.76
        : LM_INTENSITY;
    }
    if (m.aoMap && name !== 'terracotta' && name !== 'wax') {
      m.aoMap.channel = 1;
      m.aoMapIntensity = name === 'ritual-stone' ? 0.78
        : name === 'guardian-stone' ? 1.08
        : name === 'law-relief' ? 0.90
        : name === 'sandstone' ? 0.86
        : name === 'skin' || name === 'hair' ? 0.45
        : name === 'cloth-crimson' || name === 'cloth-cream' || name === 'cloth-indigo' ? 0.72
        : name === 'aged-gold' ? 0.58
        : name === 'sand' ? 0.82
        : name === 'leaf' ? 0.65
        : 0.92;
    } else if (name === 'terracotta' || name === 'wax') {
      m.aoMap = null;
    }

    if (name === 'leaf') {
      m.side = T.DoubleSide;
      m.metalness = 0;
      m.roughness = 0.88;
      patchBakedMaterial(m, {hemiKeep: 0.22, directDiff: 0.34, directSpec: 0.18, isLeaf: true});
    } else if (name === 'ritual-stone') {
      m.roughness = 1.0;
      m.metalness = 0;
      patchBakedMaterial(m, {hemiKeep: 0.10, directDiff: 0.44, directSpec: 0.20, isFloor: true});
    } else if (name === 'cloth-crimson' || name === 'cloth-cream' || name === 'cloth-indigo') {
      m.side = T.DoubleSide;
      m.roughness = 1.0;
      m.metalness = 0;
      patchBakedMaterial(m, {hemiKeep: 0.14, directDiff: 0.22, directSpec: 0.14, isCloth: name !== 'cloth-indigo'});
    } else if (name === 'skin' || name === 'hair') {
      m.roughness = 1.0;
      m.metalness = 0;
      patchBakedMaterial(m, {hemiKeep: 0.22, directDiff: 0.26, directSpec: 0.14});
    } else if (name === 'sand') {
      m.roughness = 1.0;
      m.metalness = 0;
      if (m.normalScale) m.normalScale.set(1.55, 1.55);
      patchBakedMaterial(m, {hemiKeep: 0.08, directDiff: 0.28, directSpec: 0.20, isSand: true});
    } else if (name === 'law-relief' || name === 'basalt') {
      m.roughness = 1.0;
      m.metalness = 0;
      patchBakedMaterial(m, {hemiKeep: 0.12, directDiff: 0.26, directSpec: 0.76});
    } else if (name === 'lapis') {
      m.roughness = 1.0;
      m.metalness = 0;
      patchBakedMaterial(m, {hemiKeep: 0.10, directDiff: 0.22, directSpec: 0.90});
    } else if (name === 'aged-gold') {
      // Antique hammered bronze braziers & gilded rosettes: warm specular bronze gleam with zero pitch-black faces!
      m.roughness = 0.68;
      m.metalness = 0.26;
      patchBakedMaterial(m, {hemiKeep: 0.34, directDiff: 0.46, directSpec: 1.25});
    } else if (name === 'terracotta' || name === 'wax') {
      m.roughness = 0.80;
      m.metalness = 0;
      m.color.setRGB(1.02, 0.98, 0.92);
    } else {
      // earthen-brick, sandstone, guardian-stone, palm-bark
      m.roughness = 1.0;
      m.metalness = 0;
      patchBakedMaterial(m, {hemiKeep: 0.08, directDiff: 0.18, directSpec: 0.28});
    }

    if (o.geometry.attributes.color) {
      m.vertexColors = true;
    }
    m.needsUpdate = true;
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

  // Expand far clip plane so the bright high-noon sky dome & distant desert skyline never clip; restored on dispose.
  const prevFar = board.C.far;
  board.C.far = 165;
  board.C.updateProjectionMatrix();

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
    const prevTM = R.toneMapping;
    R.toneMapping = T.AgXToneMapping;
    try {
      R.render(board.S, board.C);
    } finally {
      R.toneMapping = prevTM;
    }
  }

  return {
    // High noon: bright sun-bleached midday desert haze, hard white steep sun casting crisp vertical champion shadows,
    // and cool midday sky hemi contrasting deep gallery shade!
    A: {
      fog: [0xe6d4b5, 32, 90],
      hemi: [0xcce2ff, 0x766450, 0.94],
      sun: [0xfff9ec, 2.28, -5.4, 18.5, 5.6],
      exposure: 1.02,
      dais: 0x3b2f24,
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
