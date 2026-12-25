import * as THREE from 'three';
// Living fire on a rigged model (Will, Dec 13): the Ifrit's flame body and his hair ripple upward and flicker like real flames.
// A small vertex wobble (rising waves, bigger toward the flame's tip) and a flickering glow, added to the model's own material,
// masked by height in the model's own coordinates and by the texture's flame colour, so the rest of him (horns, sash) stays solid. Cheap enough for phones: no extra geometry.
const FLAME = {ifrit: {tail: [-.42, -.18], hair: [.62, .76], cx: .03, hx: [.12, .22]}};
const uFT = {value: 0}, uVH = {value: 800};
export function flameTick(dt, vh) { uFT.value += dt; if (vh) uVH.value = vh; }
export function flameIt(id, root) {
  if (id === 'tiamat') { try { blueFlames(root); } catch (e) { console.warn('blue flames', e); } return; }
  if (id === 'kraken') { try { boneFire(root, /^tentacle_/, WATER_F, 70, 18, .5, WATER_V, THREE.NormalBlending); } catch (e) { console.warn('kraken water', e); } return; }   // water streaming off his arms (Will, Dec 13)
  if (id === 'bahamut') { try { boneFire(root, /^tailfin_02$/, FIRE_F, 30, 6, .8); } catch (e) { console.warn('tail fire', e); } return; }   // a little flame off the red tip of his tail (Will, Dec 13)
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

// These clouds used to be one drawing call per bone, 22 for a Kraken. Now each kind of cloud is one draw. Every frame the drops
// are placed by their bones here, a handful of sums, and handed over farthest bone first, the order they were drawn in before.
class Cloud extends THREE.Points {
  constructor(geometry, material) { super(geometry, material); this.frustumCulled = false; this.crew = []; this.bones = null; }
  copy(from, deep) { super.copy(from, deep); this.crew = from.crew; this.bones = null; return this; }   // a copied model has bones of its own
  onBeforeRender(renderer, scene, camera) {
    if (!this.bones) { const named = {}; this.parent.traverse(o => { if (o.isBone) named[o.name] ??= o; }); this.bones = this.crew.map(c => named[c.bone]); this.line = this.crew.map((c, i) => ({c, i, far: 0})); }
    const {uAt, uSeed} = this.material.uniforms, look = camera.matrixWorldInverse; let n = 0;
    for (const x of this.line) x.far = this.bones[x.i] ? _at.copy(x.c.middle).applyMatrix4(this.bones[x.i].matrixWorld).applyMatrix4(look).z : 0;
    this.line.sort((a, b) => a.far - b.far || a.i - b.i);
    for (const {c, i} of this.line) {
      const m = this.bones[i]?.matrixWorld, e = m?.elements, size = m ? Math.hypot(e[0], e[1], e[2]) : 0;
      for (let k = 0; k < c.base.length; k += 3, n += 4) {
        if (m) _at.fromArray(c.base, k).applyMatrix4(m);
        uAt.value[n] = _at.x; uAt.value[n + 1] = _at.y; uAt.value[n + 2] = _at.z; uAt.value[n + 3] = size;
        for (let j = 0; j < 4; j++) uSeed.value[n + j] = c.seed[k / 3 * 4 + j];
      }
    }
    this.material.uniformsNeedUpdate = true;   // two Krakens share the material
  }
}
const _at = new THREE.Vector3();
// `by`: for each bone, its drops as [place, speed, size, kind]
function cloud(root, by, vertexShader, fragmentShader, blending, renderOrder) {
  const crew = [], all = []; let top = null;
  for (const [b, xs] of by) {
    const base = new Float32Array(xs.length * 3), seed = new Float32Array(xs.length * 4);
    xs.forEach(([p, sp, sz, k], i) => { const l = b.worldToLocal(p.clone()); base.set([l.x, l.y, l.z], i * 3); seed.set([Math.random(), sp, sz, k], i * 4); all.push(p); });
    crew.push({bone: b.name, base, seed, middle: new THREE.Box3().setFromArray(base).getCenter(new THREE.Vector3())}); top ||= b;
  }
  if (!top) return;
  while (top.isBone && top.parent) top = top.parent;
  const n = all.length, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({length: n * 3}, (_, i) => i % 3 ? 0 : i / 3), 3));
  g.boundingSphere = new THREE.Sphere().setFromPoints(all.map(p => top.worldToLocal(p.clone())));
  const uniforms = {uFT, uVH, uAt: {value: new Float32Array(n * 4)}, uSeed: {value: new Float32Array(n * 4)}};
  const pts = new Cloud(g, new THREE.ShaderMaterial({uniforms, vertexShader: `uniform vec4 uAt[${n}], uSeed[${n}];\n` + vertexShader, fragmentShader, transparent: true, depthWrite: false, blending}));
  pts.crew = crew; pts.renderOrder = renderOrder; top.add(pts);
}

// Real-looking fire on top of the model (Will, Dec 13: less cartoony, and smoke at the bottom of his fire):
// soft flame wisps that rise off his hair and his fiery lower body, shifting from white-gold through orange to red as they cool,
// a few embers drifting higher, and dark smoke curling up off the bottom of the flame. Each cloud rides the nearest bone,
// so it follows him as he moves. All in one shader per cloud; nothing to update but a clock.
const PV = `uniform float uFT, uVH; varying float vT, vK, vS;
  void main(){ vec4 at = uAt[int(position.x)], aSeed = uSeed[int(position.x)]; float k = aSeed.w, t = fract(uFT * aSeed.y + aSeed.x);
    vec4 wp = vec4(at.xyz, 1.); float sc = at.w;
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
    if (vK > .5) { c = mix(vec3(1., .5, .16), vec3(.7, .12, .03), vT); a *= (.45 + .55 * sin(uFT * 31. + vS * 90.)) * (.55 + .45 * sin(uFT * 4.3 + vS * 17.)); }   // embers cool from orange to deep red and flicker unevenly
    a *= pow(1. - vT, 1.3) * smoothstep(0., .08, vT) * (vK > .5 ? .75 : .75);
    gl_FragColor = vec4(c * a, a); }`;
// a dim red haze, glowing coals seen through smoke, that softens the flames and hides their edges (Will, Dec 13: less cartoony)
const SHROUD_F = `varying float vT, vK, vS;
  void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
    float a = pow(1. - d, 2.2) * sin(3.1416 * vT) * .16;
    gl_FragColor = vec4(mix(vec3(.55, .08, .02), vec3(.3, .03, .01), vT) * a, a); }`;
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
    const by = new Map(); for (const [s, ...x] of list) { const b = near(s.p); if (!by.has(b)) by.set(b, []); by.get(b).push([s.p, ...x]); }
    cloud(root, by, PV, frag, blend, blend === THREE.AdditiveBlending ? 3 : 2);
  };
  build(smokeParts, SMOKE_F, THREE.NormalBlending);
  build(parts, FIRE_F, THREE.AdditiveBlending);
  const shroud = fire.length ? pick(fire, 22).map(s => [s, .35 + Math.random() * .2, .2 + Math.random() * .14, 2]) : [];
  build(shroud, SHROUD_F, THREE.AdditiveBlending);
}

// Tiamat's cold blue fire (Will, Dec 13): slim wisps of blue-white flame curl off her fins, frills and tail tip, cooling to deep
// blue as they rise, with a few pale embers drifting higher. Each wisp rides the fin or tail bone it grew from, so it follows her
// flutter. Points only, one shader per bone, nothing to update but the shared clock: cheap on phones.
const BLUE_F = `uniform float uFT; varying float vT, vK, vS;
  void main(){ vec2 q = gl_PointCoord - .5; q.x += .18 * sin(vT * 8. + vS * 20. + uFT * 3.) * (q.y + .5); q.y *= 1.4;
    float d = length(q) * 2.; if (d > 1.) discard;
    float a = pow(1. - d, 1.8);
    vec3 c = vT < .2 ? mix(vec3(.85, .96, 1.), vec3(.3, .62, 1.), vT / .2) : mix(vec3(.3, .62, 1.), vec3(.05, .12, .6), (vT - .2) / .8);
    if (vK > .5) { c = vec3(.6, .85, 1.); a *= .6 + .4 * sin(uFT * 31. + vS * 90.); }
    a *= pow(1. - vT, 1.4) * smoothstep(0., .1, vT) * (vK > .5 ? 1. : .55);
    gl_FragColor = vec4(c * a, a); }`;
function blueFlames(root) { tiamatEyes(root); boneFire(root, /^(fin_|tail_0[78])/, BLUE_F, 52, 10, .55); }
function boneFire(root, re, frag, nF, nE, minW, vert = PV, blend = THREE.AdditiveBlending) {
  root.updateMatrixWorld(true); const v = new THREE.Vector3(), pool = [];
  root.traverse(o => {
    if (!o.isSkinnedMesh) return; const P = o.geometry.attributes.position, SI = o.geometry.attributes.skinIndex, SW = o.geometry.attributes.skinWeight, bs = o.skeleton.bones;
    for (let i = 0; i < P.count; i++) {
      let bi = SI.getX(i), w = SW.getX(i);
      for (let j = 1; j < 4; j++) if (SW.getComponent(i, j) > w) { w = SW.getComponent(i, j); bi = SI.getComponent(i, j); }
      const b = bs[bi]; if (!b || w < minW || !re.test(b.name)) continue;
      pool.push({b, p: v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).clone()});
    }
  });
  if (!pool.length) return;
  const by = new Map(), add = (n, sp, sz, k) => { for (let i = 0; i < n; i++) { const s = pool[Math.floor(Math.random() * pool.length)]; if (!by.has(s.b)) by.set(s.b, []); by.get(s.b).push([s.p, sp(), sz(), k]); } };
  add(nF, () => .7 + Math.random() * .5, () => .05 + Math.random() * .05, 0);   // the flames
  add(nE, () => .25 + Math.random() * .2, () => .012, 1);                        // embers drifting higher
  cloud(root, by, vert, frag, blend, 3);
}

// Tiamat's eyes (Will, Dec 13): a faint light-blue glow sitting just on each eye, found on the model in Blender
// (glTF space, surface point and its outward normal), riding the head bone. Small and soft so it reads as a gleam, not a lamp.
const T_EYES = [[[-.5145, .3748, .5398], [.582, -.573, .577]], [[-.69, .3982, .408], [-.971, -.041, .237]]];
let EYEDOT;
function eyeTex() {
  if (EYEDOT || typeof document === 'undefined') return EYEDOT; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.6)'); g.addColorStop(.6, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return EYEDOT = new THREE.CanvasTexture(c);
}
function tiamatEyes(root) {
  let head = null; root.traverse(o => { if (o.isBone && o.name === 'head') head = o; }); const sc0 = root.children[0]; if (!head || !sc0) return;
  const ws = o => o.getWorldScale(new THREE.Vector3()).x, k = ws(sc0) / Math.max(1e-6, ws(head));
  for (const [p, n] of T_EYES) {
    const at = new THREE.Vector3(...p).addScaledVector(new THREE.Vector3(...n), .006), w = sc0.localToWorld(at);
    for (const [col, size, op] of [[0x7fd4ff, .05, .45], [0xe8f8ff, .016, .9]]) {   // a soft halo and a bright core
      const s = new THREE.Sprite(new THREE.SpriteMaterial({map: eyeTex(), color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}));
      s.position.copy(head.worldToLocal(w.clone())); s.scale.setScalar(size * k); s.renderOrder = 4; head.add(s);
    }
  }
}

// The Kraken's water (Will, Dec 13: he couldn't see any): drops gather on his arms, slide a little and fall, speeding up as they go,
// and thin sheets of water run slowly down the limbs. Normal blending with a bright core, so it reads on light and dark floors alike.
const WATER_V = `uniform float uFT, uVH; varying float vT, vK, vS;
  void main(){ vec4 at = uAt[int(position.x)], aSeed = uSeed[int(position.x)]; float k = aSeed.w, t = fract(uFT * aSeed.y + aSeed.x);
    vec4 wp = vec4(at.xyz, 1.); float sc = at.w;
    if (k < .5) wp.y -= sc * (t < .3 ? t * .05 : .015 + (t - .3) * (t - .3) * 2.4); else wp.y -= sc * t * .14;
    vec4 mv = viewMatrix * wp; gl_Position = projectionMatrix * mv;
    float sz = aSeed.z * sc * (k < .5 ? (t < .3 ? .7 + t : 1.) : 1.6);
    gl_PointSize = clamp(sz * projectionMatrix[1][1] * uVH * .5 / max(.1, -mv.z), 2., 40.);
    vT = t; vK = k; vS = aSeed.x; }`;
const WATER_F = `varying float vT, vK, vS;
  void main(){ vec2 q = gl_PointCoord - .5; if (vK > .5) q.x *= 2.2; else q.y *= .8; float d = length(q) * 2.; if (d > 1.) discard;
    vec3 c = mix(vec3(.82, .9, .88), vec3(.2, .4, .42), smoothstep(.0, .8, d));   // sea water, not neon
    c = mix(c, vec3(.96, .97, .96), step(.5, fract(vS * 13.7)) * .7 * (1. - d));   // half the drops catch the light white, like spray
    float a = (1. - d * d) * smoothstep(0., .08, vT) * smoothstep(1., .85, vT) * (vK > .5 ? .35 : .9);
    gl_FragColor = vec4(c, a); }`;
