// =====================================================================
// TITLE BEASTS — on the title's platform, the left podium holds a Bestiary creature and the right a philosopher (Will, Dec 13).
// The painting, the two podiums and the cord between them are js/title.js's; this file draws only the creature, in three.js,
// on a transparent canvas (#tbst) inside the same stage, standing where the left speaker would stand. Each new motion brings
// the next rigged creature: tools/build-web.js lists every model with a rig in bestiary/models/rigged.json, so a newly rigged
// beast joins by itself. Presentation only. If nothing loads, the left philosopher simply stays.
// =====================================================================
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {flameIt, flameTick} from '../bestiary/js/flames.js';

const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
const YAW = {fafnir: .8, apep: .34}; // Meshy laid Fafnir on a diagonal; this turns him to face forward (as in the Bestiary)
const NAME = id => id === 'whitediv' ? 'White Div' : id.charAt(0).toUpperCase() + id.slice(1);
const HT = 1.25, BASE = .15, BIG = 1.45; // creatures stand well over the philosophers (Will, Dec 13)
const TSCALE = {apep: .8, whitediv: 1.15, fafnir: 1.15, karkadann: 1.1};
// ranged creatures shoot across at the philosopher (the bolt and its hit are drawn by js/title.js); melee ones only taunt
const SHOT = {apep: [.34, '#8aff4a'], tiamat: [.5, '#8fe4ff'], ifrit: [.45, '#ffa040'], pazuzu: [.52, '#e8d6a8'], kraken: [.4, '#7a8cff']}; // the creature's height and the podium's top, in the title's world units (a philosopher is 1.2 tall)
const cv = document.getElementById('tbst');
let R, scene, cam, clock, list = ['kraken', 'fafnir'], i = -1, cur = null, want = null, flourished = false;
const loader = new GLTFLoader(), got = {};
// js/title.js asks for the next creature with each new motion and leaves the left podium to it once one has loaded
const TB = globalThis.titleBeast = {on: false, name: '', next};

function setup() {
  R = new THREE.WebGLRenderer({canvas: cv, alpha: true, antialias: true}); R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor(0, 0);
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(.5 * 180 / Math.PI, 1, .2, 60);
  // the painting's light: warm braziers from the left, a violet rim from behind
  scene.add(new THREE.HemisphereLight(0xffe4c4, 0x2a1820, 1.25));
  const key = new THREE.DirectionalLight(0xffc98a, 2.6); key.position.set(-2.2, 3.5, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xb28ad0, 1.4); rim.position.set(2.5, 2, -3); scene.add(rim);
  clock = new THREE.Clock();
  fetch('bestiary/models/rigged.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : null).then(a => { if (Array.isArray(a) && a.length) { list = a; if (!TB.on) { i = -1; next(); } } }).catch(() => {});
}
function load(id) {
  return got[id] ||= new Promise(ok => loader.load('bestiary/models/' + id + '.glb', gl => {
    const wrap = new THREE.Group(), root = gl.scene; wrap.add(root); root.rotation.y = YAW[id] || 0; flameIt(id, root);
    const b = new THREE.Box3().setFromObject(root), sz = b.getSize(new THREE.Vector3()), s = HT * BIG * (TSCALE[id] || 1) / Math.max(sz.y, sz.x * .55, sz.z * .55);
    root.scale.setScalar(s); b.setFromObject(root); const c = b.getCenter(new THREE.Vector3()); root.position.set(-c.x, .04 - b.min.y, -c.z); // on the flat disc, not the tall podium (Will, Dec 13)
    const holder = new THREE.Group(); holder.add(wrap);
    const mixer = new THREE.AnimationMixer(root), by = Object.fromEntries(gl.animations.map(a => [a.name, a]));
    const idle = by.idle && mixer.clipAction(by.idle); if (idle) idle.play();
    mixer.addEventListener('finished', e => { e.action.fadeOut(.2); idle?.reset().fadeIn(.2).play(); });
    ok({id, holder, mixer, by, idle});
  }, undefined, () => ok(null)));
}
// the next creature in the rotation; it takes the podium as soon as it has loaded (the title is fading in by then)
async function next() {
  if (!R) return; i++; const id = list[i % list.length]; want = id; TB.name = NAME(id);
  const m = await load(id); if (want !== id) return;
  if (!m) { if (!TB.on) TB.name = ''; return; }
  if (cur) scene.remove(cur.holder); cur = m; scene.add(m.holder); flourished = false; TB.on = true;
  load(list[(i + 1) % list.length]); // the next one loads while this one stands
}
// once per motion the creature shows off (its breath or its attack), aimed at the philosopher across the platform
function flourish() {
  const sh = cur && SHOT[cur.id], n = cur && (sh ? ['breath', 'attack'] : ['taunt']).find(k => cur.by[k]); if (!n) return;
  if (sh) TB.shot = {at: performance.now() / 1000 + (STILL ? 0 : sh[0]), col: sh[1]};
  const a = cur.mixer.clipAction(cur.by[n]); a.setLoop(THREE.LoopOnce); cur.idle?.fadeOut(.2); a.reset().fadeIn(.15).play();
}
// the same framing js/title.js gives a philosopher: a camera sized so the figure is TS.figH tall, then the picture shifted
// so the podium's foot lands on the left speaker's spot
function frame() {
  requestAnimationFrame(frame);
  const ts = globalThis.titleStage, on = ts && ts.on && ts.W && document.getElementById('title').classList.contains('show') && !document.hidden;
  if (!on || !cur) { clock.getDelta(); if (cv.style.opacity !== '0') cv.style.opacity = '0'; return; }
  const dt = Math.min(.05, clock.getDelta()), w = Math.round(ts.W * ts.dpr), h = Math.round(ts.H * ts.dpr);
  if (cv.width !== w || cv.height !== h) R.setSize(w, h, false);
  const ct = ts.t % 10, fade = ct < 1.1 ? 1 - ct / 1.1 : ct > 8.9 ? (ct - 8.9) / 1.1 : 0; cv.style.opacity = (1 - fade).toFixed(3);
  const tf = 1 / Math.tan(.25), ht = HT + BASE, D = ht * tf / 2 / (ts.figH / ts.H), el = .1;
  cam.aspect = ts.W / ts.H; cam.position.set(0, ht * .5 + Math.sin(el) * D, Math.cos(el) * D); cam.lookAt(0, ht * .5, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const o = new THREE.Vector3(0, 0, 0).project(cam), tx = ts.feet[0][0] / ts.W * 2 - 1, ty = 1 - ts.feet[0][1] / ts.H * 2;
  const P = cam.projectionMatrix.elements; P[8] -= tx - o.x; P[9] -= ty - o.y; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cur.holder.rotation.y = (ts.tall ? .9 : 1.05) * .8 + Math.sin(performance.now() / 2000) * .03; // turned toward the philosopher, three-quarter on
  if (!STILL) { cur.mixer.update(dt); flameTick(dt, R.domElement.height); if (!flourished && ct > 4.4 && ct < 8) { flourished = true; flourish(); } }
  else if (!cur.posed) { cur.posed = true; cur.mixer.update(0); }
  R.render(scene, cam);
}
if (cv) { setup(); next(); frame(); }
