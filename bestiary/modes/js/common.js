// =====================================================================
// AGORA · BESTIARY MODES — shared pieces for the sketch modes (Quest and Three Lanes).
// Reuses the Bestiary's creatures (../../js/data.js), stand-in figures (../../js/figures.js) and stats
// (../../js/sim.js). A creature shows its Meshy model from ../models/<id>.glb when one exists, and its
// stand-in figure until then, exactly as the autochess floor does.
// =====================================================================
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildFigure} from '../../js/figures.js';
import {byId, CREATURES, KINDS, REALMS} from '../../js/data.js';
import {statsOf} from '../../js/sim.js';
export {THREE, byId, CREATURES, KINDS, REALMS, statsOf};

export const YOU = 0x4fc3ff, THEM = 0xff4d5e, GOLD = 0xe2b766, WILD = 0xb9a27a;
export const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
export const isSmall = () => Math.min(innerWidth, innerHeight) < 560;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pickOne = a => a[Math.floor(Math.random() * a.length)];

// ------------------------------------------------------------------ renderer and light
export function makeRenderer(canvas) {
  const lite = isSmall() || isTouch();
  const R = new THREE.WebGLRenderer({canvas, antialias: !lite, powerPreference: 'high-performance'});
  R.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.5 : 2));
  R.shadowMap.enabled = !lite; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.lite = lite;
  return R;
}
// the Bestiary's warm lamp light; `span` is the half width of the area the key light's shadow must cover
export function addLights(S, span = 8, shadows = true) {
  S.add(new THREE.HemisphereLight(0xffe7c2, 0x1a1420, .95));
  const k = new THREE.DirectionalLight(0xffe2b0, 2.1); k.position.set(-span * .5, span * 1.4, span * .8);
  if (shadows) { k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, {left: -span, right: span, top: span, bottom: -span, far: span * 4}); k.shadow.bias = -.0008; }
  S.add(k); S.add(k.target);
  const rim = new THREE.DirectionalLight(0x8fb4ff, .6); rim.position.set(span * .6, span * .5, -span); S.add(rim);
  return k;
}
export function brazier(S, x, z, h = 1.1) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.16, .22, h, 8), new THREE.MeshStandardMaterial({color: 0x3a2c22, roughness: .8})); b.position.y = h / 2; g.add(b);
  const f = new THREE.Mesh(new THREE.ConeGeometry(.15, .38, 7), new THREE.MeshBasicMaterial({color: 0xffb35a})); f.position.y = h + .15; f.userData.flame = true; g.add(f);
  const p = new THREE.PointLight(0xff9a4a, 4, 6, 1.6); p.position.y = h + .3; g.add(p);
  S.add(g); return g;
}
export function flicker(S, t) { S.traverse(o => { if (o.userData.flame) o.scale.set(1, .85 + .3 * Math.sin(t * 13 + o.id), 1); }); }

// ------------------------------------------------------------------ figures
const mat = c => new THREE.MeshStandardMaterial({color: new THREE.Color(c), roughness: .6, flatShading: true});
// a plain stand-in for a creature that has no sculpted figure yet
function plain(d) {
  const g = new THREE.Group(), [a, b] = d.look || ['#888', '#ccc'];
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.22, .4, 4, 10), mat(a)); body.position.y = .45; g.add(body);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 1), mat(b)); head.position.y = .92; g.add(head);
  return g;
}
const loader = new GLTFLoader(), MODELS = {};
// load ../models/<id>.glb once and hand a clone to every figure that asked for it
function model(id, cb) {
  let m = MODELS[id];
  if (!m) {
    m = MODELS[id] = {state: 'loading', wait: []};
    loader.load('../models/' + id + '.glb', gl => {
      const sc = gl.scene, box = new THREE.Box3().setFromObject(sc), sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
      const k = 1.15 / Math.max(sz.y, sz.x * .75, sz.z * .75); sc.position.set(-ctr.x * k, -box.min.y * k, -ctr.z * k); sc.scale.setScalar(k);
      const wrap = new THREE.Group(); wrap.add(sc); m.scene = wrap; m.clips = gl.animations; m.state = 'ok'; m.wait.forEach(f => f()); m.wait = [];
    }, undefined, () => { m.state = 'none'; m.wait = []; });
  }
  if (m.state === 'ok') cb(); else if (m.state === 'loading') m.wait.push(cb);
}
// A creature on a team-coloured base. Returns {g, body, mixer?}. `size` scales the creature, `color` the base ring.
export function creatureFigure(id, {size = 1, color = YOU, base = true, shadows = true} = {}) {
  const d = byId[id], g = new THREE.Group(), body = new THREE.Group(); body.position.y = base ? .07 : 0; body.scale.setScalar(size); g.add(body);
  if (base) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.4, .04, 6, 28), new THREE.MeshBasicMaterial({color})); ring.rotation.x = Math.PI / 2; ring.position.y = .06; g.add(ring);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(.37, .39, .05, 22), new THREE.MeshStandardMaterial({color: 0x1a1418, roughness: .6})); disc.position.y = .04; g.add(disc);
    g.userData.ring = ring;
  }
  body.add(buildFigure(d) || plain(d));
  const F = {g, body, id};
  if (shadows) g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  model(id, () => {
    const m = MODELS[id]; body.clear(); const s = m.scene.clone(true); s.traverse(o => { if (o.isMesh) o.castShadow = shadows; }); body.add(s);
    if (m.clips && m.clips.length) { F.mixer = new THREE.AnimationMixer(s); F.mixer.clipAction(m.clips[0]).play(); }
  });
  return F;
}
// ids of creatures that have a sculpted stand-in (they read best on a busy map)
export const SCULPTED = CREATURES.filter(c => !!buildFigure({...c, look: c.look || ['#888', '#ccc']})).map(c => c.id);

// ------------------------------------------------------------------ powers, kept simple for real-time modes
// Every Bestiary power falls into one of four families here: hurt (one target), burst (an area), mend (heal or
// shield allies) or rally (speed allies up). Stuns, poison and charges carry over where the power has them.
const MEND = new Set(['heal', 'shield']), RALLY = new Set(['haste', 'rage', 'frenzy']);
const BURST = new Set(['gaze', 'stomp', 'scream', 'cleave', 'multi', 'hydra', 'storm', 'stampede', 'chain', 'cloud', 'web', 'row', 'roots', 'taunt']);
export function powerOf(id) {
  const ab = byId[id].ab || {name: 'Strike', type: 'strike', p: 150};
  const fam = MEND.has(ab.type) ? 'mend' : RALLY.has(ab.type) ? 'rally' : BURST.has(ab.type) ? 'burst' : 'hurt';
  return {name: ab.name, fam, type: ab.type, p: ab.p > 2 ? ab.p : 160, stun: ab.stun || (ab.type === 'silence' || ab.type === 'blind' ? .8 : 0), poison: ab.poison || 0,
    drain: ab.type === 'drain' || ab.type === 'devour', r: ab.r || (fam === 'burst' ? 1.6 : 0), txt: ab.txt};
}

// ------------------------------------------------------------------ the little tags and numbers over units
export class Overlay {
  constructor(el, camera, canvas) { this.el = el; this.C = camera; this.cv = canvas; this.v = new THREE.Vector3(); }
  screen(pos, y = 0) { const r = this.cv.getBoundingClientRect(); this.v.copy(pos); this.v.y += y; this.v.project(this.C); return {x: (this.v.x + 1) / 2 * r.width, y: (1 - this.v.y) / 2 * r.height, on: this.v.z < 1 && Math.abs(this.v.x) < 1.2 && Math.abs(this.v.y) < 1.2}; }
  tag(cls, label = '') { const t = document.createElement('div'); t.className = 'tag ' + cls; t.innerHTML = `${label ? `<div class="nm">${label}</div>` : ''}<div class="hp"><i></i></div><div class="mp"><i></i></div>`; this.el.appendChild(t); t.hpI = t.querySelector('.hp i'); t.mpI = t.querySelector('.mp i'); return t; }
  place(t, pos, y, hp, mp) {
    const s = this.screen(pos, y); t.style.display = s.on ? '' : 'none'; if (!s.on) return;
    t.style.transform = `translate(${s.x}px,${s.y}px)`; t.hpI.style.width = clamp(hp, 0, 1) * 100 + '%'; if (mp != null) t.mpI.style.width = clamp(mp, 0, 1) * 100 + '%';
  }
  num(pos, text, cls = '') {
    const s = this.screen(pos, 1.1); if (!s.on) return;
    const n = document.createElement('div'); n.className = 'num ' + cls; n.textContent = text; n.style.transform = `translate(${s.x + rand(-10, 10)}px,${s.y}px)`;
    this.el.appendChild(n); n.animate([{opacity: 1, translate: '0 0'}, {opacity: 0, translate: '0 -38px'}], {duration: 900, easing: 'ease-out'}).onfinish = () => n.remove();
  }
}

// ------------------------------------------------------------------ effects: bolts, rings, flashes
export class FX {
  constructor(S) { this.S = S; this.list = []; }
  bolt(from, to, color = 0xffd27a, speed = 14, size = .09) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), new THREE.MeshBasicMaterial({color})); m.position.copy(from); this.S.add(m);
    const d = from.distanceTo(to); this.list.push({m, from: from.clone(), to: to.clone(), t: 0, dur: Math.max(.08, d / speed), kind: 'bolt'});
  }
  ring(pos, color = 0xe2b766, r = 1.2, dur = .45) {
    const m = new THREE.Mesh(new THREE.RingGeometry(.1, .18, 32), new THREE.MeshBasicMaterial({color, transparent: true, side: THREE.DoubleSide, depthWrite: false}));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos); m.position.y = .12; this.S.add(m); this.list.push({m, t: 0, dur, r, kind: 'ring'});
  }
  beam(from, to, color = 0xbfd4ff, dur = .18) {
    const g = new THREE.BufferGeometry().setFromPoints([from, to]); const m = new THREE.Line(g, new THREE.LineBasicMaterial({color, transparent: true}));
    this.S.add(m); this.list.push({m, t: 0, dur, kind: 'fade'});
  }
  step(dt) {
    this.list = this.list.filter(f => {
      f.t += dt; const k = Math.min(1, f.t / f.dur);
      if (f.kind === 'bolt') { f.m.position.lerpVectors(f.from, f.to, k); f.m.position.y += Math.sin(k * Math.PI) * .35; }
      else if (f.kind === 'ring') { f.m.scale.setScalar(1 + k * f.r * 6); f.m.material.opacity = 1 - k; }
      else f.m.material.opacity = 1 - k;
      if (k >= 1) { this.S.remove(f.m); f.m.geometry.dispose(); return false; }
      return true;
    });
  }
}

// ------------------------------------------------------------------ touch joystick (left thumb)
// A floating stick: touch anywhere in its zone and it appears under the thumb. `vec` is {x, y} in -1..1.
export class Joystick {
  constructor(zone) {
    this.zone = zone; this.vec = {x: 0, y: 0}; this.id = null;
    zone.innerHTML = '<div class="js-base"><div class="js-knob"></div></div>'; this.base = zone.firstChild; this.knob = this.base.firstChild;
    const R = 46;
    zone.addEventListener('pointerdown', e => { if (this.id !== null) return; this.id = e.pointerId; zone.setPointerCapture(e.pointerId); const r = zone.getBoundingClientRect(); this.ox = e.clientX; this.oy = e.clientY; this.base.style.left = (e.clientX - r.left) + 'px'; this.base.style.top = (e.clientY - r.top) + 'px'; this.base.classList.add('on'); e.preventDefault(); });
    zone.addEventListener('pointermove', e => { if (e.pointerId !== this.id) return; let dx = e.clientX - this.ox, dy = e.clientY - this.oy; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; } this.knob.style.transform = `translate(${dx}px,${dy}px)`; this.vec = {x: dx / R, y: dy / R}; });
    const up = e => { if (e.pointerId !== this.id) return; this.id = null; this.vec = {x: 0, y: 0}; this.knob.style.transform = ''; this.base.classList.remove('on'); };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
  }
}
