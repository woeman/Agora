// Saga, Map III: the Buried Treasury (Drowned Royal Vault), built from bestiary/saga/buried-treasury.glb.
// Fully underground chamber below the Drowned Shrine, textured with sharp wet limestone, worn carved reliefs,
// stratified bedrock, flood silt, tarnished bronze, dull old gold & broken pottery, lit strictly from three
// Cycles-baked sources (soft uneven cold ceiling-fissure shaft + dust, strong sacred amber Tablet of Destinies
// glow in its dark recess, and 8 small warm oil lamps). Still shallow black channel water reflects both lamps
// and fluted stone piers. Zero new real-time lights; AgX tone mapping scoped strictly to this arena's pass.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// The model's court is the board's own 7x8 floor. Lift it level with the pickable tiles the champions stand on.
const FLOOR = .036;
const TABLET = [0, 2.78, -8.10];
const OIL_LAMPS = [
  [-2.65, 0.62, -4.55],
  [ 2.65, 0.62, -4.55],
  [-5.88, 1.94, -3.95],
  [-5.88, 1.68,  3.55],
  [ 5.88, 1.94, -4.05],
  [ 5.55, 0.98,  3.35],
  [-5.82, 0.78, -1.65],
  [ 5.82, 0.78, -5.25],
];
const LAMPS = [
  [TABLET[0], TABLET[1], TABLET[2], 2.2, 34],
  ...OIL_LAMPS.map(([x, y, z]) => [x, y, z, .48, 14]),
];
// HDR scale factor used when encoding treasury_lightmap.webp (LM_SCALE = 1.8).
const LM_INTENSITY = 1.8 * Math.PI * 0.98;

let model = null;
export async function prepare(base = '../') {
  return model ??= await new GLTFLoader().loadAsync(base + 'saga/buried-treasury.glb').then(g => (relight(g.scene), g.scene));
}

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

// Still, shallow black subterranean floodwater with glassy mirror reflections of ALL 8 oil lamps,
// the Tablet of Destinies' golden glow, AND upside-down fluted stone pillars & corbelled vault arches,
// broken gently by delicate concentric drip rings and micro-ripples so it reads unmistakably as water!
function blackReflectiveWater() {
  const lampUniforms = OIL_LAMPS.map(([x, y, z]) => new T.Vector3(x, y + FLOOR, z));
  const tabletPos = new T.Vector3(TABLET[0], TABLET[1] + FLOOR, TABLET[2]);
  const m = new T.MeshStandardMaterial({
    name: 'water',
    color: 0x010306,
    roughness: 0.035,
    metalness: 0.25,
    transparent: true,
    opacity: 0.93,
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
      uniform vec3 uLamps[8];
      uniform vec3 uTablet;
    ` + s.fragmentShader.replace('#include <normal_fragment_maps>', `
      vec2 p = vWPos.xz;
      vec2 wave = vec2(
        sin(p.x * 4.2 + p.y * 2.1 + hour * 0.52) + 0.45 * sin(p.x * 9.5 - p.y * 6.2 - hour * 0.78),
        sin(p.y * 4.6 - p.x * 1.9 + hour * 0.46) + 0.45 * sin(p.y * 8.4 + p.x * 7.1 + hour * 0.70)
      );
      normal = normalize(normal + mat3(viewMatrix) * vec3(wave.x, 0.0, wave.y) * 0.008);
    `).replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      reflectedLight.directDiffuse *= 0.015;
      reflectedLight.indirectDiffuse *= 0.035;
      reflectedLight.directSpecular *= 0.08;

      // Ultra-still subterranean black mirror water surface normal + very delicate water-drip micro-ripples!
      float ripX = (sin(vWPos.x * 4.2 + vWPos.z * 2.1 + hour * 0.52) + 0.45 * cos(vWPos.x * 9.5 - vWPos.z * 6.2 - hour * 0.78)) * 0.008;
      float ripZ = (sin(vWPos.z * 4.6 - vWPos.x * 1.9 + hour * 0.46) + 0.45 * cos(vWPos.z * 8.4 + vWPos.x * 7.1 + hour * 0.70)) * 0.008;
      vec2 d1 = vWPos.xz - vec2(-5.45, -2.50);
      vec2 d2 = vWPos.xz - vec2( 5.20, -3.40);
      vec2 d3 = vWPos.xz - vec2(-5.55,  1.20);
      float r1 = length(d1), r2 = length(d2), r3 = length(d3);
      float ring1 = sin(r1 * 18.0 - hour * 3.4) * exp(-r1 * 2.4) * 0.0045;
      float ring2 = sin(r2 * 18.0 - hour * 3.1 - 1.7) * exp(-r2 * 2.4) * 0.0045;
      float ring3 = sin(r3 * 18.0 - hour * 3.7 - 3.1) * exp(-r3 * 2.4) * 0.0045;
      ripX += (d1.x / max(0.08, r1)) * ring1 + (d2.x / max(0.08, r2)) * ring2 + (d3.x / max(0.08, r3)) * ring3;
      ripZ += (d1.y / max(0.08, r1)) * ring1 + (d2.y / max(0.08, r2)) * ring2 + (d3.y / max(0.08, r3)) * ring3;

      vec3 wN = normalize(vec3(ripX, 1.0, ripZ));
      vec3 wV = normalize(cameraPosition - vWPos);
      vec3 wR = reflect(-wV, wN);
      float fres = pow(1.0 - clamp(dot(wN, wV), 0.0, 1.0), 2.2) * 0.76 + 0.24;

      vec3 waterRefl = vec3(0.0);

      // 1. CRISP UPSIDE-DOWN MIRROR REFLECTIONS OF FLUTED STONE PILLARS & VAULT ARCHES IN BLACK WATER!
      float sideSign = vWPos.x >= 0.0 ? 1.0 : -1.0;
      float wallDist = max(0.0, 6.25 - abs(vWPos.x));
      if (wallDist < 3.2 && vWPos.z > -8.8 && vWPos.z < 8.4) {
        float reflZ = vWPos.z + wR.z * (wallDist * 0.55) + ripZ * 1.4;
        float reflH = wallDist * 1.9 + 0.30;
        float pPhase = abs(fract((reflZ + 8.0 + 1.95) / 3.9) - 0.5) * 3.9;
        float isPier = 1.0 - smoothstep(0.56, 0.84, pPhase);
        float flute = 0.68 + 0.32 * cos(pPhase * 19.0);
        float course = 0.86 + 0.14 * sin(reflH * 10.5 + ripX * 16.0);
        float distFade = exp(-wallDist * 0.48);
        float warmRefl = 0.0;
        for (int i = 2; i < 8; i++) {
          float dzL = reflZ - uLamps[i].z;
          float sxMatch = (uLamps[i].x * sideSign > 0.0) ? 1.0 : 0.0;
          warmRefl += sxMatch * exp(-(dzL * dzL) * 0.55);
        }
        // Crisp slate-blue upside-down fluted pillar reflection contrasting dark alcove blackness!
        vec3 stoneMirror = vec3(0.24, 0.35, 0.50) * (0.015 + 0.28 * isPier * flute * course);
        stoneMirror += vec3(1.00, 0.48, 0.09) * warmRefl * (0.10 + 0.24 * isPier * flute) * smoothstep(2.4, 0.15, wallDist);
        waterRefl += stoneMirror * distFade;
      }
      if (wR.z < -0.04) {
        float tZ = (-7.85 - vWPos.z) / wR.z;
        if (tZ > 0.1 && tZ < 26.0) {
          vec3 hitZ = vWPos + wR * tZ;
          if (hitZ.y > 0.0 && hitZ.y < 11.0 && abs(hitZ.x) < 7.8) {
            float jamb = smoothstep(3.6, 2.2, abs(hitZ.x)) * smoothstep(1.2, 2.1, abs(hitZ.x));
            float hF = smoothstep(8.5, 0.5, hitZ.y);
            float fluteZ = 0.80 + 0.20 * cos(hitZ.x * 12.0 + ripX * 18.0);
            waterRefl += vec3(0.24, 0.36, 0.52) * (0.02 + 0.18 * jamb * fluteZ) * hF * exp(-tZ * 0.075);
          }
        }
      }

      // 2. CRISP LIQUID-GOLD VERTICAL SHIMMER STREAKS FROM ALL 8 OIL LAMPS!
      for (int i = 0; i < 8; i++) {
        vec3 toL = uLamps[i] - vWPos;
        float dist = length(toL);
        vec3 lDir = toL / max(0.001, dist);
        vec3 hL = normalize(lDir + wV);
        float ndh = max(0.0, dot(wN, hL));
        float core = pow(max(0.0, dot(wR, lDir)), 420.0) * 16.0;
        vec2 dHoriz = vWPos.xz - uLamps[i].xz;
        float xSpread = abs(dHoriz.x + ripX * 3.8);
        float zDist = max(0.0, dHoriz.y);
        float streak = exp(-(xSpread * xSpread) * 26.0) * exp(-zDist * 0.62) * smoothstep(-0.28, 0.12, dHoriz.y);
        float shimmer = 0.55 + 0.45 * sin(vWPos.z * 26.0 + ripZ * 40.0 - hour * 2.2 + float(i) * 1.9);
        float atten = 1.0 / (0.35 + dist * dist * 0.28);
        float flicker = 0.93 + 0.07 * sin(hour * 5.1 + float(i) * 2.3);
        vec3 flameCol = mix(vec3(1.00, 0.44, 0.05), vec3(1.00, 0.84, 0.42), clamp(core * 0.40, 0.0, 1.0));
        waterRefl += flameCol * (core * atten + streak * shimmer * 0.95 + pow(ndh, 160.0) * 1.6 * atten) * flicker;
      }

      // 3. SACRED GOLDEN REFLECTION OF THE TABLET OF DESTINIES SHIMMERING IN THE DARK WATER!
      {
        vec3 toT = uTablet - vWPos;
        float dT = length(toT);
        vec3 tDir = toT / max(0.001, dT);
        float specT = pow(max(0.0, dot(wR, tDir)), 110.0) * 7.5 + pow(max(0.0, dot(wR, tDir)), 28.0) * 0.40;
        float attenT = 1.0 / (0.60 + dT * dT * 0.042);
        float shimT = 0.72 + 0.28 * sin(vWPos.z * 20.0 + ripX * 28.0 - hour * 1.6);
        waterRefl += vec3(1.00, 0.56, 0.10) * specT * attenT * shimT;
      }

      // 4. Cold pale ceiling-fissure skylight sheen gleaming crisply across the obsidian black water
      {
        vec3 cDir = normalize(vec3(-1.35, 13.40, -1.30) - vWPos);
        float specC = pow(max(0.0, dot(wR, cDir)), 42.0) * 0.34;
        float nearBoard = exp(-dot(vWPos.xz, vWPos.xz) * 0.020);
        waterRefl += vec3(0.54, 0.76, 1.00) * specC * nearBoard;
      }

      // Subtle glossy edge meniscus right along the stone curb & tiny delicate drip glint
      float dCurb = min(abs(abs(vWPos.x) - 3.88), abs(vWPos.z + 4.58));
      float meniscus = exp(-dCurb * 8.0) * 0.11;
      float dripGlint = (abs(ring1) + abs(ring2) + abs(ring3)) * 2.2;
      reflectedLight.directSpecular += waterRefl * fres + vec3(0.32, 0.46, 0.62) * (meniscus + dripGlint);
    `);
  };
  m.customProgramCacheKey = () => 'saga-treasury-still-black-water-v4';
  return m;
}

// Sacred warm amber glow aura framing the Tablet of Destinies inside its dark recess (never hides cuneiform!).
function makeTabletRecessGlow() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255, 198, 72, 0.85)');
  g.addColorStop(0.28, 'rgba(255, 140, 24, 0.48)');
  g.addColorStop(0.62, 'rgba(210, 82, 8, 0.14)');
  g.addColorStop(1.0, 'rgba(120, 40, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.SpriteMaterial({map: tex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.62});
  const sp = new T.Sprite(mat);
  // Placed inside the recess air right beside the Tablet slab (front of stone backing at Z=-8.35, slightly behind glowing front face!)
  sp.position.set(TABLET[0], TABLET[1] + FLOOR, TABLET[2] - 0.16);
  sp.scale.set(3.45, 3.85, 1);
  return sp;
}

// Tiny warm additive oil-lamp flame halos (zero real-time lights!) so every wick reads warm fiery gold, never flat white!
function makeOilLampHalos() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0.0, 'rgba(255, 224, 130, 0.92)');
  g.addColorStop(0.25, 'rgba(255, 132, 20, 0.56)');
  g.addColorStop(0.65, 'rgba(200, 68, 6, 0.14)');
  g.addColorStop(1.0, 'rgba(120, 30, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.SpriteMaterial({map: tex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.72});
  const grp = new T.Group();
  for (const [lx, ly, lz] of OIL_LAMPS) {
    const sp = new T.Sprite(mat);
    sp.position.set(lx, ly + FLOOR + 0.01, lz);
    sp.scale.set(0.62, 0.62, 1);
    grp.add(sp);
  }
  return {grp, tex, mat};
}

function makeDustShaftMaterial() {
  return new T.ShaderMaterial({
    name: 'dust-shaft',
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {hour},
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
        float ndv = abs(dot(normalize(vNormalV), normalize(vViewPos)));
        float edgeFade = pow(clamp(ndv, 0.0, 1.0), 1.85);
        float vFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
        float layerGain = mix(0.16, 0.055, clamp(vUv.x, 0.0, 1.0));
        float dustWisp = 0.76 + 0.24 * sin(vUv.y * 16.0 - hour * 0.24 + vUv.x * 14.0);
        float alpha = edgeFade * vFade * layerGain * dustWisp;
        gl_FragColor = vec4(vec3(0.66, 0.84, 1.00) * alpha, alpha);
      }
    `,
  });
}

function makeDustMotesMaterial() {
  return new T.ShaderMaterial({
    name: 'dust-motes',
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {hour},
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
        float d = length(vUv - vec2(0.5));
        float circle = smoothstep(0.48, 0.08, d);
        if (circle < 0.01) discard;
        float twinkle = 0.45 + 0.55 * sin(hour * 0.85 + vPhase * 24.0);
        float vFade = smoothstep(0.04, 0.20, vHeight) * smoothstep(0.96, 0.78, vHeight);
        float a = 0.82 * circle * twinkle * vFade;
        gl_FragColor = vec4(vec3(0.78, 0.91, 1.00) * a, a);
      }
    `,
  });
}

// Patch baked subterranean PBR materials: sharp wet tide-line sheen near water, crisp Cycles lightmap/AO,
// warm specular glints on hammered dull gold & tarnished bronze hoard pieces!
function patchBakedVaultMaterial(m, opts = {}) {
  const {
    hemiKeep = 0.04,
    directDiff = 0.12,
    directSpec = 0.40,
    isFloor = false,
    isWetStone = false,
    isMetalHoard = false,
  } = opts;
  const lampUniforms = OIL_LAMPS.map(([x, y, z]) => new T.Vector3(x, y + FLOOR, z));
  m.onBeforeCompile = s => {
    if (isWetStone || isMetalHoard) {
      s.uniforms.uLamps = {value: lampUniforms};
      s.vertexShader = 'varying vec3 vVaultWPos;\n' + s.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvVaultWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      );
      s.fragmentShader = 'varying vec3 vVaultWPos;\nuniform vec3 uLamps[8];\n' + s.fragmentShader;
    }
    if (isWetStone) {
      // Lower stone within ~0.85m of the floodwater surface is genuinely wet (lower roughness -> damp specular sheen!)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float wetBand = 1.0 - smoothstep(-0.10, 0.82, vVaultWPos.y);
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.42, wetBand);`
      );
    }
    // 1. Damp unshadowed board hemi + selective warm-hue preservation + hushed upper-vault shadow falloff!
    const upperVaultFade = isWetStone
      ? '\nfloat upperFall = mix(1.0, 0.26, smoothstep(5.6, 11.4, vVaultWPos.y));\nirradiance *= upperFall;'
      : '';
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_maps>',
      `irradiance *= ${hemiKeep.toFixed(3)};\n#include <lights_fragment_maps>\nfloat warmHue = clamp((irradiance.r - irradiance.b) * 0.45, 0.0, 1.0);\nirradiance *= mix(vec3(0.95, 1.00, 1.06), vec3(1.26, 0.74, 0.42), warmHue);${upperVaultFade}\nirradiance += vec3(0.014, 0.028, 0.052);`
    );
    // 2. Mask real-time champion lights by baked Cycles illumination & AO + add warm metallic oil-lamp glints on hoard!
    const hoardGlint = isMetalHoard
      ? `
        // Live warm oil-lamp specular glints on hammered dull gold & tarnished bronze hoards in the cracked alcoves!
        vec3 wN_h = normalize(mat3(inverse(viewMatrix)) * geometryNormal);
        vec3 wV_h = normalize(cameraPosition - vVaultWPos);
        for (int i = 0; i < 8; i++) {
          vec3 toL = uLamps[i] - vVaultWPos;
          float d2 = dot(toL, toL);
          if (d2 < 18.0) {
            vec3 lD = toL * inversesqrt(max(0.01, d2));
            vec3 hV = normalize(lD + wV_h);
            float ndl = max(0.0, dot(wN_h, lD));
            float sp = pow(max(0.0, dot(wN_h, hV)), 26.0);
            float att = 1.0 / (0.35 + d2 * 0.42);
            reflectedLight.directSpecular += diffuseColor.rgb * vec3(1.25, 0.72, 0.22) * (sp * 1.65 + ndl * 0.28) * att;
          }
        }
      `
      : '';
    s.fragmentShader = s.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      #ifdef USE_LIGHTMAP
        vec3 lmTex = texture2D(lightMap, vLightMapUv).rgb;
        float lmLuma = dot(lmTex, vec3(0.299, 0.587, 0.114));
        float litVis = smoothstep(0.06, 0.42, lmLuma);
      #else
        float litVis = 0.5;
      #endif
      #ifdef USE_AOMAP
        float aoVis = (texture2D(aoMap, vAoMapUv).r - 1.0) * aoMapIntensity + 1.0;
      #else
        float aoVis = 1.0;
      #endif
      float directMask = litVis * mix(0.42, 1.0, aoVis);
      reflectedLight.directDiffuse *= (${isFloor ? '0.32' : directDiff.toFixed(3)} * directMask);
      reflectedLight.directSpecular *= (${directSpec.toFixed(3)} * directMask);
      ${hoardGlint}
      `
    );
  };
  m.customProgramCacheKey = () => `saga-treasury-pbr-v2-${m.name}-${isFloor ? 1 : 0}-${isWetStone ? 1 : 0}-${isMetalHoard ? 1 : 0}`;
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
        name: 'drips', color: 0x8aa8c6, transparent: true, opacity: 0.24, depthWrite: false,
      });
      o.renderOrder = 3;
      m.dispose();
      return;
    }
    if (name === 'tablet-glow') {
      // Deep blue lapis Tablet of Destinies with unmistakable luminous sacred gold glow strictly inside the cut writing!
      m.color.setRGB(0.84, 0.90, 1.0);
      m.emissive.setRGB(1.0, 0.72, 0.16);
      m.emissiveIntensity = 8.4;
      m.roughness = 0.42;
      m.metalness = 0.16;
      return;
    }
    if (name === 'flame') {
      m.color.setRGB(1.0, 0.56, 0.10);
      m.emissive.setRGB(1.0, 0.46, 0.07);
      m.emissiveIntensity = 1.95;
      return;
    }

    const hasUV1 = !!o.geometry.attributes.uv1;
    if (hasUV1 && cyclesLightMap) {
      m.lightMap = cyclesLightMap;
      m.lightMapIntensity = name === 'ritual-stone' ? LM_INTENSITY * 0.94 : LM_INTENSITY;
    }
    if (m.aoMap) {
      m.aoMap.channel = 1;
      m.aoMapIntensity = name === 'ritual-stone' ? 0.76
        : name === 'bedrock' ? 0.94
        : name === 'silt' ? 0.85
        : 0.88;
    }

    if (name === 'ritual-stone') {
      m.roughness = 1.0;
      m.metalness = 0.0;
      patchBakedVaultMaterial(m, {hemiKeep: 0.06, directDiff: 0.32, directSpec: 0.18, isFloor: true});
    } else if (name === 'dull-gold' || name === 'tarnished-bronze') {
      m.roughness = 1.0;
      m.metalness = 1.0;
      patchBakedVaultMaterial(m, {hemiKeep: 0.05, directDiff: 0.18, directSpec: 0.95, isMetalHoard: true});
    } else if (name === 'vault-stone' || name === 'carved-relief' || name === 'bedrock') {
      m.roughness = 1.0;
      m.metalness = 0.0;
      patchBakedVaultMaterial(m, {hemiKeep: 0.03, directDiff: 0.12, directSpec: 0.45, isWetStone: true});
    } else {
      // silt, broken-pottery, oil-lamps
      m.roughness = 1.0;
      m.metalness = name === 'oil-lamps' ? 1.0 : 0.0;
      patchBakedVaultMaterial(m, {hemiKeep: 0.04, directDiff: 0.12, directSpec: 0.35});
    }
    if (o.geometry.attributes.color) {
      m.vertexColors = true;
    }
    m.needsUpdate = true;
  });
}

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

  const tabletAura = makeTabletRecessGlow();
  root.add(tabletAura);
  const lampHalos = makeOilLampHalos();
  root.add(lampHalos.grp);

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
    A: {
      fog: [0x060b12, 15, 36],
      hemi: [0x96bee6, 0x1e150e, 0.78],
      sun: [0xd0e6ff, 1.92, -1.8, 14.5, -1.5],
      exposure: 1.02,
      dais: 0x161d26,
    },
    root, nocturne: true, paint,
    update(t) {
      hour.value = t;
      const p = 1.0 + 0.035 * Math.sin(t * 1.9);
      tabletAura.scale.set(3.55 * p, 3.95 * p, 1);
      tabletAura.material.opacity = 0.68 + 0.06 * Math.sin(t * 1.9);
      lampHalos.mat.opacity = 0.68 + 0.08 * Math.sin(t * 5.2);
    },
    align() {},
    dispose() {
      hiding.forEach((x, i) => { x.visible = seen[i]; });
      board.tiles.forEach((t, i) => { const m = t.material; [m.transparent, m.depthWrite, m.opacity] = tileState[i]; m.needsUpdate = true; });
      tabletAura.material.map.dispose();
      tabletAura.material.dispose();
      lampHalos.tex.dispose();
      lampHalos.mat.dispose();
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
