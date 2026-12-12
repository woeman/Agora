// Small touches that make two dragons feel alive (Will, Dec 13). Phone-cheap: a few glow sprites and short-lived puffs.
// Fafnir: his chest rises and falls with slow breaths, his eyes and the back of his jaws glow like coals, thin smoke curls
// from his mouth, and now and then, at random, he lets out a light puff of embers, up, down or to one side.
// Apep: darker, glossier scales with a slow green shimmer running along them, glowing eyes, and a cobra's slow sway when idle.
import * as THREE from 'three';
const AB = THREE.AdditiveBlending;
let DOT;
function dotTex() {   // a soft round glow
  if (DOT) return DOT; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return DOT = new THREE.CanvasTexture(c);
}
const spr = (col, op, add = true) => new THREE.Sprite(new THREE.SpriteMaterial({map: dotTex(), color: col, transparent: true, opacity: op, blending: add ? AB : THREE.NormalBlending, depthWrite: false, toneMapped: false}));
const wpos = (o, v = new THREE.Vector3()) => o.getWorldPosition(v);
function wscale(o) { const v = new THREE.Vector3(); o.getWorldScale(v); return v.x; }

export function looks(f, root) {
  const named = {}; root.traverse(o => { if (o.isBone) named[o.name] = o; });
  if (f.cid === 'fafnir' && named.mouth) {
    const L = f.look = {kind: 'fafnir', B: named, t: 0, nextEmber: 4 + Math.random() * 8, smokeT: 0, eyes: []};
    for (const n of ['eye_L', 'eye_R']) if (named[n]) { const s = spr(0xffb040, .8); s.scale.setScalar(.05); named[n].add(s); L.eyes.push(s); }
    L.jaw = spr(0xff6a1a, .5); L.jaw.scale.setScalar(.12); named.mouth.add(L.jaw);
    L.spine = named.spine_02; if (L.spine) L.spine0 = L.spine.scale.clone();   // the rest size the breath swells from
  }
  if (f.cid === 'apep') {
    const L = f.look = {kind: 'apep', B: named, t: 0, eyes: []};
    root.traverse(o => { if (!o.isMesh || o.userData.apepGloss) return; const m = o.material = o.material.clone(); o.userData.apepGloss = true;
      m.color = (m.color || new THREE.Color(1, 1, 1)).clone().multiplyScalar(.7); m.roughness = .32; m.metalness = .25;
      m.onBeforeCompile = sh => { sh.uniforms.uSh = L.uSh = {value: 0};
        sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = 'uniform float uSh; varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float band = pow(.5 + .5 * sin(vWp.x * 7. + vWp.z * 5. - uSh * .9), 3.);   // a slow, soft shimmer rather than a sharp neon pulse (Will, Dec 13)
          float rim = pow(1. - abs(dot(normalize(vNormal), vec3(0., 0., 1.))), 3.);
          totalEmissiveRadiance += vec3(.08, .34, .18) * (band * .22 + rim * .2);`); };
      m.customProgramCacheKey = () => 'apep-gloss'; });
    // his eyes: two small green coals either side of the head, just behind the jaws
    // (found on the model in Blender: the gold eye on his right at -.615, -.645, .645, the other mirrored across the head; glTF swaps y and z)
    const sc0 = root.children[0];
    if (named.head && sc0) { root.updateMatrixWorld(true); for (const x of [-.615, -.69]) { const s = spr(0x9dff4a, .9), w = sc0.localToWorld(new THREE.Vector3(x, .645, .645));
      s.position.copy(named.head.worldToLocal(w)); s.scale.setScalar(.06 * wscale(sc0) / Math.max(1e-6, wscale(named.head))); named.head.add(s); L.eyes.push(s); } }
  }
}

export function lookTick(f, dt, B, T) {
  const L = f.look; if (!L) return; L.t += dt;
  const idleW = f.acts?.idle ? f.acts.idle.getEffectiveWeight() : 1;
  if (L.kind === 'fafnir') {
    const br = Math.sin(L.t * 1.25);   // slow, deep breaths
    // Set from the rest size every frame: multiplying the live scale compounded and grew his head without end.
    if (L.spine) L.spine.scale.copy(L.spine0).multiplyScalar(1 + .035 * br);
    const glow = .55 + .25 * br + .12 * Math.sin(L.t * 7.3);
    for (const e of L.eyes) e.material.opacity = .55 + .3 * Math.max(0, Math.sin(L.t * 2.1)) * (.6 + .4 * Math.random());
    L.jaw.material.opacity = .25 + .3 * glow; L.jaw.scale.setScalar(.1 + .05 * glow);
    if (B.still || !B.figs.has(f.key)) return;
    L.smokeT -= dt; if (L.smokeT <= 0) { L.smokeT = .55 + Math.random() * .5; puff(B, L.B.mouth, 0x3a3532, .28, 1.6, .12, false); }
    L.nextEmber -= dt; if (L.nextEmber <= 0 && idleW > .5) { L.nextEmber = 7 + Math.random() * 10; embers(B, L.B.mouth); }
  }
  if (L.kind === 'apep') {
    if (L.uSh) L.uSh.value = L.t;
    for (const e of L.eyes) e.material.opacity = .65 + .25 * Math.sin(L.t * 3 + e.id);
    const h = L.B.head, b7 = L.B.body_07 || L.B.body_06;
    if (idleW > .01 && h) {   // a cobra's slow sway before it strikes
      const k = idleW; h.rotateZ(.16 * k * Math.sin(L.t * .9)); h.rotateX(.06 * k * Math.sin(L.t * 1.8 + 1));
      if (b7) b7.rotateZ(-.1 * k * Math.sin(L.t * .9 - .5));
    }
  }
}
function puff(B, bone, col, op, life, sz, add) {   // a wisp of smoke drifting up off the mouth
  const s = spr(col, op, add), p = wpos(bone), sc = wscale(bone), v = new THREE.Vector3((Math.random() - .5) * .12, .35 + Math.random() * .2, (Math.random() - .5) * .12).multiplyScalar(sc);
  s.position.copy(p); B.S.add(s);
  B.fx.push({m: s, t: 0, life, kind: 'gen', upd: (x, k, dt) => { s.position.addScaledVector(v, dt); s.scale.setScalar(sz * sc * (1 + 2.2 * k)); s.material.opacity = op * Math.sin(Math.PI * Math.min(1, k * 1.2)) * (1 - k); }});
}
function embers(B, bone) {   // a light puff of embers, sometimes up, sometimes down, sometimes to the side
  const p = wpos(bone), sc = wscale(bone), dir = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -.6, 0), new THREE.Vector3(1, .3, 0), new THREE.Vector3(-1, .3, 0), new THREE.Vector3(0, .3, 1)][Math.floor(Math.random() * 5)];
  for (let i = 0; i < 14; i++) {
    const s = spr([0xffd27a, 0xff8a2a, 0xff5a10][i % 3], .95), v = dir.clone().add(new THREE.Vector3((Math.random() - .5) * .6, (Math.random() - .5) * .6, (Math.random() - .5) * .6)).normalize().multiplyScalar((.5 + Math.random() * .7) * sc), life = .9 + Math.random() * .7;
    s.position.copy(p); s.scale.setScalar(.03 * sc); B.S.add(s);
    B.fx.push({m: s, t: -i * .015, life, kind: 'gen', upd: (x, k, dt) => { s.visible = k > 0; if (k <= 0) return; s.position.addScaledVector(v, dt); v.y += .25 * sc * dt; v.multiplyScalar(.985);
      s.material.opacity = .95 * (1 - k) * (.6 + .4 * Math.sin(k * 40 + i)); s.scale.setScalar((.03 + .02 * Math.sin(k * 25 + i)) * sc); }});
  }
  puff(B, bone, 0xff7a2a, .35, .5, .1, true);
}
