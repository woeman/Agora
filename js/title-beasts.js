// =====================================================================
// TITLE BEASTS — the title's left half belongs to the Bestiary and the right half to the Philosophers (Will, Dec 13).
// On wide screens the left half shows the rigged Bestiary creatures in turn, alive in 3D and playing their own clips.
// The rotation is every creature whose model has a rig: tools/build-web.js lists them in bestiary/models/rigged.json,
// so a newly rigged beast joins by itself. Tap a creature to open the Bestiary. Presentation only.
// =====================================================================
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {flameIt, flameTick} from '../bestiary/js/flames.js';

const SPLIT = matchMedia('(min-width:1000px) and (orientation:landscape)'), STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
const YAW = {fafnir: .8}; // Meshy laid Fafnir on a diagonal; this turns him to face forward (as in the Bestiary)
const NAME = id => id.charAt(0).toUpperCase() + id.slice(1);
const box = document.getElementById('tbeast'), title = document.getElementById('title');
let R, scene, cam, clock, list = ['kraken', 'fafnir'], i = 0, cur = null, t = 0, started = false, swapAt = 0;
const loader = new GLTFLoader(), got = {};

function setup() {
  const cv = box.querySelector('canvas');
  R = new THREE.WebGLRenderer({canvas: cv, alpha: true, antialias: true}); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, .1, 50); cam.position.set(0, 1.25, 5.6); cam.lookAt(0, .8, 0);
  scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x2a1a10, 1.5));
  const key = new THREE.DirectionalLight(0xffe2b0, 2.4); key.position.set(-2, 4, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fe0c0, 1.6); rim.position.set(3, 2, -3); scene.add(rim);
  // the creature stands on a stone podium, like the plinths on the board (Will, Dec 13)
  const stone = new THREE.MeshStandardMaterial({color: 0x7a6a55, roughness: .9, flatShading: true}), pod = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, .22, 10), stone); base.position.y = -.11;
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, .05, 10), stone); lip.position.y = .025;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.155, 1.155, .06, 10, 1, true), new THREE.MeshStandardMaterial({color: 0x2f7d66, roughness: .6})); band.position.y = -.12;
  pod.add(base, lip, band); pod.position.y = -.0; scene.add(pod);
  clock = new THREE.Clock();
  box.querySelector('canvas').onclick = () => document.getElementById('bMyth')?.click();
  fetch('bestiary/models/rigged.json').then(r => r.ok ? r.json() : null).then(a => { if (Array.isArray(a) && a.length) list = a; }).catch(() => {});
}
function load(id) {
  return got[id] ||= new Promise(ok => loader.load('bestiary/models/' + id + '.glb', gl => {
    const wrap = new THREE.Group(), root = gl.scene; wrap.add(root); root.rotation.y = YAW[id] || 0; flameIt(id, root);
    const b = new THREE.Box3().setFromObject(root), sz = b.getSize(new THREE.Vector3()), s = 1.75 / Math.max(sz.y, sz.x * .6, sz.z * .6);
    root.scale.setScalar(s); b.setFromObject(root); const c = b.getCenter(new THREE.Vector3()); root.position.set(-c.x, .05 - b.min.y, -c.z);
    const holder = new THREE.Group(); holder.add(wrap); holder.rotation.y = -.45; // a three-quarter view
    const mixer = new THREE.AnimationMixer(root), by = Object.fromEntries(gl.animations.map(a => [a.name, a]));
    const idle = by.idle && mixer.clipAction(by.idle); if (idle) idle.play();
    mixer.addEventListener('finished', e => { e.action.fadeOut(.2); idle?.reset().fadeIn(.2).play(); });
    ok({id, holder, mixer, by, idle});
  }, undefined, () => ok(null)));
}
async function show() {
  const id = list[i % list.length]; i++; const m = await load(id); if (!m) return;
  if (cur) scene.remove(cur.holder); cur = m; scene.add(m.holder); t = 0; swapAt = 9;
  box.querySelector('.bn').textContent = NAME(id); box.classList.remove('fade'); void box.offsetWidth; box.classList.add('in');
}
// now and then the creature shows off (its attack or breath), so the title isn't only breathing
function flourish() {
  const n = cur && ['breath', 'attack'].find(k => cur.by[k]); if (!n) return;
  const a = cur.mixer.clipAction(cur.by[n]); a.setLoop(THREE.LoopOnce); cur.idle?.fadeOut(.2); a.reset().fadeIn(.15).play();
}
function frame() {
  requestAnimationFrame(frame);
  if (!SPLIT.matches || !title.classList.contains('show') || document.hidden) { clock.getDelta(); return; }
  const dt = Math.min(.05, clock.getDelta()), cv = R.domElement, w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * R.getPixelRatio()) || cv.height !== Math.round(h * R.getPixelRatio())) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  if (cur && !STILL) {
    cur.mixer.update(dt); flameTick(dt); t += dt;
    if (t > 4 && t - dt <= 4) flourish();
    if (list.length > 1 && t > swapAt) { swapAt = Infinity; box.classList.add('fade'); setTimeout(show, 600); }
  }
  R.render(scene, cam);
}
function start() { if (started || !SPLIT.matches) return; started = true; setup(); show(); frame(); }
if (box) { start(); SPLIT.addEventListener('change', start); }
