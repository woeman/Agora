import * as THREE from 'three';
// Living fire on a rigged model (Will, Dec 13): the Ifrit's flame body and his hair ripple upward and flicker like real flames.
// A small vertex wobble (rising waves, bigger toward the flame's tip) and a flickering glow, added to the model's own material,
// masked by height in the model's own coordinates and by the texture's flame colour, so the rest of him (horns, sash) stays solid. Cheap enough for phones: no extra geometry.
const FLAME = {ifrit: {tail: [-.42, -.18], hair: [.62, .76], cx: .03, hx: [.12, .22]}};
const uFT = {value: 0}, uVH = {value: 800};
export function flameTick(dt, vh) { uFT.value += dt; if (vh) uVH.value = vh; }
export function flameIt(id, root) {
  const c = FLAME[id]; if (!c) return;
  root.traverse(o => {
    if (!o.isMesh) return; const m = o.material = o.material.clone();
    m.customProgramCacheKey = () => 'flame2-' + id;
    m.onBeforeCompile = sh => {
      sh.uniforms.uFT = uFT;
      sh.vertexShader = 'uniform float uFT; varying float vFlame; varying float vFy;\n#ifdef USE_MAP\nuniform sampler2D map;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float fTail = 1.0 - smoothstep(${c.tail[0].toFixed(3)}, ${c.tail[1].toFixed(3)}, position.y);
        float fHair = smoothstep(${c.hair[0].toFixed(3)}, ${c.hair[1].toFixed(3)}, position.y) * (1.0 - smoothstep(${c.hx[0].toFixed(3)}, ${c.hx[1].toFixed(3)}, abs(position.x - ${c.cx.toFixed(3)})));
        // only the fire itself moves (Will, Dec 13): the texture's own colour picks the flame (bright orange) from the horns and sash (dark),
        // (the sampled colour is linear, so it goes back to sRGB first, where these thresholds were measured), so the horns stay rigid on his head however close they sit to the hair
        #ifdef USE_MAP
          vec3 fc = pow(texture2D(map, vMapUv).rgb, vec3(.4545)); float hot = smoothstep(.18, .38, fc.r - fc.b) * smoothstep(.45, .65, fc.r);
          fTail *= hot; fHair *= hot;
        #endif
        float fl = max(fTail, fHair); vFlame = fl; vFy = position.y;
        float amp = fTail * (.03 + .07 * (1.0 - smoothstep(-.95, -.3, position.y))) + fHair * .035;
        transformed.x += amp * (sin(position.y * 14. - uFT * 9. + position.z * 6.) + .5 * sin(position.y * 31. - uFT * 15. + position.x * 4.));
        transformed.z += amp * cos(position.y * 11. - uFT * 7. + position.x * 5.);
        transformed.y += fHair * .03 * (.5 + .5 * sin(uFT * 12. + position.x * 25. + position.z * 9.));`);
      sh.fragmentShader = 'uniform float uFT; varying float vFlame; varying float vFy;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fk = .5 + .5 * sin(uFT * 13. + vFy * 22.) * sin(uFT * 7.3 + vFy * 37.);   // heat shifting through the flame: white-gold where it's hottest, deep red where it cools
        totalEmissiveRadiance += mix(vec3(.75, .16, .02), vec3(1.0, .7, .3), fk) * vFlame * (.32 + .2 * fk + .1 * sin(uFT * 29. + vFy * 51.));`);
    };
  });
  try { flameParticles(c, root); } catch (e) { console.warn('flame particles', e); }
}

// Real-looking fire on top of the model (Will, Dec 13: less cartoony, and smoke at the bottom of his fire):
// soft flame wisps that rise off his hair and his fiery lower body, shifting from white-gold through orange to red as they cool,
// a few embers drifting higher, and dark smoke curling up off the bottom of the flame. Each cloud rides the nearest bone,
// so it follows him as he moves. All in one shader per cloud; nothing to update but a clock.
const PV = `uniform float uFT, uVH; attribute vec3 aBase; attribute vec4 aSeed; varying float vT, vK, vS;
  void main(){ float k = aSeed.w, t = fract(uFT * aSeed.y + aSeed.x);
    vec4 wp = modelMatrix * vec4(aBase, 1.); float sc = length(modelMatrix[0].xyz);
    float rise = k < .5 ? .28 : k < 1.5 ? 1.1 : .55;
    wp.y += t * rise * sc;
    wp.x += sc * t * (.04 * sin(uFT * 3.1 + aSeed.x * 41.) + (k > 1.5 ? .18 * cos(aSeed.x * 77.) : 0.));
    wp.z += sc * t * (.04 * cos(uFT * 2.7 + aSeed.x * 23.) + (k > 1.5 ? .18 * sin(aSeed.x * 77.) : 0.));
    vec4 mv = viewMatrix * wp; gl_Position = projectionMatrix * mv;
    float sz = aSeed.z * sc * (k < .5 ? .25 + .75 * (1. - t) : k < 1.5 ? 1. : .5 + 1.6 * t);
    gl_PointSize = clamp(sz * projectionMatrix[1][1] * uVH * .5 / max(.1, -mv.z), 1., 90.);
    vT = t; vK = k; vS = aSeed.x; }`;
const FIRE_F = `uniform float uFT; varying float vT, vK, vS;
  void main(){ vec2 q = gl_PointCoord - .5; q.y *= 1.25; float d = length(q) * 2.; if (d > 1.) discard;
    float a = pow(1. - d, 1.7);
    vec3 c = vT < .25 ? mix(vec3(1., .92, .62), vec3(1., .55, .12), vT / .25) : mix(vec3(1., .55, .12), vec3(.55, .07, .01), (vT - .25) / .75);
    if (vK > .5) { c = vec3(1., .72, .3); a *= .6 + .4 * sin(uFT * 31. + vS * 90.); }
    a *= pow(1. - vT, 1.3) * smoothstep(0., .08, vT) * (vK > .5 ? 1. : .75);
    gl_FragColor = vec4(c * a, a); }`;
const SMOKE_F = `varying float vT, vK, vS;
  void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
    float a = pow(1. - d, 1.4) * sin(3.1416 * vT) * .32;
    gl_FragColor = vec4(vec3(.11, .095, .09) + .05 * vS, a); }`;
function hotTest(map) {   // the model's own texture says which bits are fire (bright orange) and which are horns or sash
  const img = map && map.image; if (!img || typeof document === 'undefined') return null;
  const W = 128, cv = document.createElement('canvas'); cv.width = cv.height = W; const x = cv.getContext('2d', {willReadFrequently: true}); x.drawImage(img, 0, 0, W, W);
  const px = x.getImageData(0, 0, W, W).data;
  return (u, v) => { const i = (Math.min(W - 1, Math.max(0, Math.floor(v * W))) * W + Math.min(W - 1, Math.max(0, Math.floor(u * W)))) * 4, r = px[i] / 255, b = px[i + 2] / 255; return r - b > .26 && r > .52; };
}
function flameParticles(c, root) {
  root.updateMatrixWorld(true);
  const bones = []; root.traverse(o => { if (o.isBone) bones.push(o); });
  const fire = [], smoke = [], v = new THREE.Vector3();
  root.traverse(o => {
    if (!o.isMesh) return; const P = o.geometry.attributes.position, UV = o.geometry.attributes.uv, hot = UV ? hotTest(o.material.map) : null;
    const step = Math.max(1, Math.floor(P.count / 6000));
    for (let i = 0; i < P.count; i += step) {
      const y = P.getY(i), x = P.getX(i), sm = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
      const tail = 1 - sm(c.tail[0], c.tail[1], y), hair = sm(c.hair[0], c.hair[1], y) * (1 - sm(c.hx[0], c.hx[1], Math.abs(x - c.cx)));
      if (Math.max(tail, hair) < .5) continue; if (hot && !hot(UV.getX(i), UV.getY(i))) continue;
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); fire.push({p: v.clone(), y, hair: hair > tail});
    }
  });
  if (!fire.length) return;
  const ys = fire.filter(s => !s.hair).map(s => s.y).sort((a, b) => a - b), low = ys.length ? ys[Math.floor(ys.length * .15)] : -1e9;
  for (const s of fire) if (!s.hair && s.y <= low) smoke.push(s);
  const pick = (arr, n) => Array.from({length: n}, () => arr[Math.floor(Math.random() * arr.length)]);
  const hairS = fire.filter(s => s.hair), tailS = fire.filter(s => !s.hair);
  const parts = [];   // [sample, seed, speed, size, kind]
  if (hairS.length) { pick(hairS, 34).forEach(s => parts.push([s, .9 + Math.random() * .7, .06 + Math.random() * .05, 0])); pick(hairS, 6).forEach(s => parts.push([s, .35 + Math.random() * .25, .014, 1])); }
  if (tailS.length) { pick(tailS, 46).forEach(s => parts.push([s, .8 + Math.random() * .6, .07 + Math.random() * .06, 0])); pick(tailS, 8).forEach(s => parts.push([s, .3 + Math.random() * .25, .016, 1])); }
  const smokeParts = smoke.length ? pick(smoke, 14).map(s => [s, .28 + Math.random() * .18, .16 + Math.random() * .12, 2]) : [];
  const near = p => { let best = root, bd = 1e9; for (const b of bones) { const d = b.getWorldPosition(v).distanceToSquared(p); if (d < bd) { bd = d; best = b; } } return best; };
  const build = (list, frag, blend) => {
    const by = new Map(); for (const x of list) { const b = near(x[0].p); if (!by.has(b)) by.set(b, []); by.get(b).push(x); }
    for (const [b, xs] of by) {
      const base = new Float32Array(xs.length * 3), seed = new Float32Array(xs.length * 4);
      xs.forEach(([s, sp, sz, k], i) => { const l = b.worldToLocal(s.p.clone()); base.set([l.x, l.y, l.z], i * 3); seed.set([Math.random(), sp, sz, k], i * 4); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3)); g.setAttribute('aBase', new THREE.BufferAttribute(base, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
      const pts = new THREE.Points(g, new THREE.ShaderMaterial({uniforms: {uFT, uVH}, vertexShader: PV, fragmentShader: frag, transparent: true, depthWrite: false, blending: blend}));
      pts.frustumCulled = false; pts.renderOrder = blend === THREE.AdditiveBlending ? 3 : 2; b.add(pts);
    }
  };
  build(smokeParts, SMOKE_F, THREE.NormalBlending);
  build(parts, FIRE_F, THREE.AdditiveBlending);
}
