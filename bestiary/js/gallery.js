// =====================================================================
// AGORA · BESTIARY — the gallery: every creature, one at a time, large and turning in the light.
// Shows models/<id>.glb where it exists (fitted the same way as on the floor, with glowing eyes in the cost colour),
// otherwise the hand-built figure from figures.js. Which models exist is found at runtime: models/manifest.json if
// there is one, else a quick HEAD request per creature, so new models show up here with nothing else to change.
// =====================================================================
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CREATURES, REALMS, KINDS, ROLES, MODES, byId, vellumLink} from './data.js';
import {buildFigure, eyeMat, eyeColour} from './figures.js';
import {MODEL_EYES} from './model-eyes.js';
import {placeholder} from './board.js';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const REGION = Object.fromEntries(MODES.map(m => [m.id, m]));
// realms in region order, then the creatures of each, cheapest first
const REALM_IDS = Object.keys(REALMS).filter(k => CREATURES.some(c => c.realm === k));
const ALL = REALM_IDS.flatMap(k => CREATURES.filter(c => c.realm === k).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name)));
const RANGE = r => r <= 1 ? 'Melee' : r === 2 ? 'Reach' : 'Ranged';
const has = {}; // id -> true (model), false (none), undefined (not known yet)
let list = ALL, cur = 0, realm = 'all';

// ------------------------------------------------------------------ the 3D view
const cv = $('#gGl');
const R = new THREE.WebGLRenderer({canvas: cv, antialias: true});
R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.outputColorSpace = THREE.SRGBColorSpace;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const S = new THREE.Scene(); S.background = new THREE.Color(0x07060a); S.fog = new THREE.Fog(0x07060a, 6, 14);
const C = new THREE.PerspectiveCamera(32, 1, .05, 50);
S.add(new THREE.HemisphereLight(0xffe7c2, 0x1a1420, 1));
const key = new THREE.DirectionalLight(0xffe2b0, 2.4); key.position.set(-2.5, 4.5, 3.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, {left: -1.5, right: 1.5, top: 1.5, bottom: -1.5}); key.shadow.bias = -.0008; S.add(key);
const rim = new THREE.DirectionalLight(0x8fb4ff, .9); rim.position.set(3, 2.5, -4); S.add(rim);
const dais = new THREE.Mesh(new THREE.CylinderGeometry(.82, .9, .12, 48), new THREE.MeshStandardMaterial({color: 0x2a2228, roughness: .85}));
dais.position.y = -.06; dais.receiveShadow = true; S.add(dais);
const band = new THREE.Mesh(new THREE.TorusGeometry(.84, .014, 6, 64), new THREE.MeshBasicMaterial({color: 0xe2b766})); band.rotation.x = Math.PI / 2; band.position.y = .002; S.add(band);
const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshStandardMaterial({color: 0x100c12, roughness: 1})); floor.rotation.x = -Math.PI / 2; floor.position.y = -.12; floor.receiveShadow = true; S.add(floor);
const turn = new THREE.Group(); S.add(turn); // the creature sits in here and turns
let shown = null, mixer = null, yaw = .5, tilt = .32, dist = 3.1, spinWait = 0;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

function resize() {
  const r = cv.parentElement.getBoundingClientRect(); R.setSize(r.width, r.height, false); C.aspect = r.width / Math.max(1, r.height);
  // pull back on a narrow screen so the whole creature fits across
  dist = 2.9 / Math.min(1, C.aspect * 1.05); C.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(cv.parentElement); addEventListener('resize', resize);

const clock = new THREE.Clock();
(function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, clock.getDelta());
  if (spinWait > 0) spinWait -= dt; else if (!still) yaw += dt * .35;
  turn.rotation.y = yaw;
  if (mixer) mixer.update(dt);
  const y = .52; C.position.set(0, y + Math.sin(tilt) * dist, Math.cos(tilt) * dist); C.lookAt(0, y, 0);
  R.render(S, C);
})();

// drag (mouse or touch) to turn; the wheel moves in and out
let drag = null;
cv.addEventListener('pointerdown', e => { drag = {x: e.clientX, y: e.clientY, yaw, tilt}; cv.setPointerCapture(e.pointerId); spinWait = 1e9; });
cv.addEventListener('pointermove', e => { if (!drag) return; yaw = drag.yaw + (e.clientX - drag.x) * .012; tilt = Math.max(-.05, Math.min(1.1, drag.tilt + (e.clientY - drag.y) * .006)); });
const up = () => { if (drag) { drag = null; spinWait = 2.5; } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(1.6, Math.min(6, dist * (1 + Math.sign(e.deltaY) * .08))); }, {passive: false});

// ------------------------------------------------------------------ models
const loader = new GLTFLoader(), models = {};
function loadModel(id) {
  return models[id] || (models[id] = new Promise(ok => loader.load('models/' + id + '.glb', gl => {
    const sc = gl.scene, box = new THREE.Box3().setFromObject(sc), sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const k = 1.15 / Math.max(sz.y, sz.x * .75, sz.z * .75); sc.position.set(-ctr.x * k, -box.min.y * k, -ctr.z * k); sc.scale.setScalar(k);
    const wrap = new THREE.Group(); wrap.add(sc); glowEyes(id, wrap, sc); ok({scene: wrap, clips: gl.animations});
  }, undefined, () => ok(null))));
}
// the same solid glowing eyes the floor gives a model (board.js, model-eyes.js)
function glowEyes(id, wrap, sc) {
  const d = byId[id], mat = eyeMat(d), pts0 = MODEL_EYES[id];
  if (pts0 && pts0.length) {
    const pts = pts0.length === 1 && pts0[0][0] ? [pts0[0], [-pts0[0][0], ...pts0[0].slice(1)]] : pts0;
    for (const [x, y, z, r] of pts) { const e = new THREE.Mesh(new THREE.SphereGeometry(r || .025, 10, 8), mat); e.position.set(x, y, z); wrap.add(e); }
  } else sc.traverse(o => { if (o.isMesh && /eye/i.test(o.name + ' ' + (o.material?.name || ''))) o.material = mat; });
}
function put(obj, clips) {
  if (shown) { turn.remove(shown); if (shown.userData.fig) shown.traverse(o => o.geometry?.dispose()); } // a model is kept for next time; a figure is rebuilt
  mixer = null; shown = obj; obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); turn.add(obj);
  if (clips && clips.length) { mixer = new THREE.AnimationMixer(obj); mixer.clipAction(clips[0]).play(); }
}
function figureOf(d) { const g = buildFigure(d) || placeholder(d); const s = new THREE.Group(); s.add(g); s.scale.setScalar(1.05); s.userData.fig = true; return s; }

// which creatures have a model: a manifest if one exists, else a HEAD request each (a few at a time)
async function findModels() {
  try {
    const r = await fetch('models/manifest.json', {cache: 'no-cache'});
    if (r.ok) {
      const j = await r.json(), arr = Array.isArray(j) ? j : (j.models || j.files || Object.keys(j));
      const ids = new Set(arr.map(x => String(typeof x === 'string' ? x : x.id || x.file || x.path || '').replace(/^.*\//, '').replace(/\.glb$/, '')));
      for (const c of ALL) has[c.id] = ids.has(c.id);
      return mark();
    }
  } catch (e) { /* no manifest: ask for each file */ }
  const todo = ALL.map(c => c.id); let i = 0;
  const one = async () => { while (i < todo.length) { const id = todo[i++]; if (has[id] !== undefined) continue;
    try { const r = await fetch('models/' + id + '.glb', {method: 'HEAD'}); if (r.ok) has[id] = true; else if (r.status === 404) has[id] = false; } catch (e) { /* unknown: tried when shown */ }
    markOne(id); } };
  await Promise.all([one(), one(), one(), one(), one(), one()]); mark();
}

// ------------------------------------------------------------------ showing one creature
let token = 0;
function show(i) {
  if (!list.length) return;
  cur = (i + list.length) % list.length; const d = list[cur], my = ++token;
  info(d); history.replaceState(null, '', '#' + d.id);
  document.querySelectorAll('#gList .gi').forEach(b => b.classList.toggle('on', b.dataset.id === d.id));
  reveal($('#gList .gi.on'));
  put(figureOf(d)); badge(has[d.id] === false ? 'fig' : has[d.id] ? 'wait' : 'fig');
  if (has[d.id] !== false) loadModel(d.id).then(m => {
    has[d.id] = !!m; markOne(d.id);
    if (my !== token) return;
    if (m) { put(m.scene, m.clips); badge('model'); } // one creature at a time, so the loaded scene itself is shown (no clone, which would unbind a skinned model) else badge('fig');
  });
}
// keep the chosen creature in view in the list, scrolling only the list (never the page)
function reveal(b) {
  if (!b) return; const L = $('#gList'), lr = L.getBoundingClientRect(), br = b.getBoundingClientRect();
  if (br.top < lr.top) L.scrollTop += br.top - lr.top - 34; else if (br.bottom > lr.bottom) L.scrollTop += br.bottom - lr.bottom + 8;
}
function badge(k) { const b = $('#gBadge'); b.className = 'gBadge ' + k; b.textContent = k === 'model' ? 'Model' : k === 'wait' ? 'Model…' : 'Hand-built'; b.title = k === 'fig' ? 'Built from simple shapes until its 3D model arrives' : 'Imported 3D model'; }
function info(d) {
  const rl = REALMS[d.realm], rg = REGION[rl.region], kinds = d.kinds.map(k => KINDS[k]), role = ROLES[d.role];
  $('#gName').textContent = d.name;
  $('#gStage').style.setProperty('--rc', rl.col); $('#gStage').style.setProperty('--ec', '#' + eyeColour(d).toString(16).padStart(6, '0'));
  $('#gMeta').innerHTML = `<span class="gCost c${Math.min(5, d.cost)}${d.dragon ? ' dragon' : ''}" title="Cost">${d.dragon ? 'Dragon · ' : ''}${d.cost}</span>`
    + `<i style="--c:${rl.col}" title="${esc(rg ? rg.name : '')}">${esc(rl.name)}</i>`
    + kinds.map(k => `<i style="--c:${k.col}">${esc(k.name)}</i>`).join('')
    + (role ? `<i style="--c:${role.col}">${esc(role.name)}</i>` : '')
    + `<small>${RANGE(d.range)}</small>`;
  $('#gMyth').innerHTML = esc(d.myth || '') + (d.vellum ? ` <a href="${esc(vellumLink(d))}" target="_blank" rel="noopener">Read the myth ›</a>` : '');
}

// ------------------------------------------------------------------ the list and the realm filter
function buildList() {
  const groups = REALM_IDS.filter(k => realm === 'all' || k === realm);
  $('#gList').innerHTML = groups.map(k => `<section class="gGroup" style="--rc:${REALMS[k].col}"><h2>${esc(REALMS[k].name)} <small>${esc(REGION[REALMS[k].region]?.name || '')}</small></h2><div class="gRow">`
    + list.filter(c => c.realm === k).map(c => `<button type="button" class="gi c${Math.min(5, c.cost)}" data-id="${c.id}" style="--a:${c.look[0]};--b:${c.look[1]}">
      <span class="art"><img src="art/${c.id}.webp" alt="" loading="lazy" onerror="this.remove()"></span><span class="gn">${esc(c.name)}</span><span class="gm" title="Has a 3D model"></span></button>`).join('')
    + '</div></section>').join('');
  $('#gList').querySelectorAll('.gi').forEach(b => b.onclick = () => show(list.findIndex(c => c.id === b.dataset.id)));
  mark();
}
function markOne(id) { const b = document.querySelector(`#gList .gi[data-id="${id}"]`); if (b) b.classList.toggle('hasModel', has[id] === true); count(); }
function mark() { for (const c of list) markOne(c.id); count(); }
function count() { const n = ALL.filter(c => has[c.id]).length; $('#gCount').textContent = `${list.length} creature${list.length === 1 ? '' : 's'}` + (n ? ` · ${n} with models` : ''); }
function setRealm(k) {
  const id = list[cur]?.id; realm = k; list = k === 'all' ? ALL : ALL.filter(c => c.realm === k); buildList();
  const at = list.findIndex(c => c.id === id); show(at >= 0 ? at : 0);
}
{
  const byRegion = MODES.map(m => [m, REALM_IDS.filter(k => REALMS[k].region === m.id)]).filter(([, ks]) => ks.length);
  $('#gRealm').innerHTML = '<option value="all">All realms</option>' + byRegion.map(([m, ks]) => `<optgroup label="${esc(m.name)}">${ks.map(k => `<option value="${k}">${esc(REALMS[k].name)}</option>`).join('')}</optgroup>`).join('');
  $('#gRealm').onchange = e => setRealm(e.target.value);
}
$('#gPrev').onclick = () => show(cur - 1); $('#gNext').onclick = () => show(cur + 1);
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('select')) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1); } else if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1); }
});

// start on the creature named in the address (gallery.html#tiamat), else the first
buildList(); resize();
{ const want = decodeURIComponent(location.hash.slice(1)), at = ALL.findIndex(c => c.id === want); show(at >= 0 ? at : 0); }
findModels();
