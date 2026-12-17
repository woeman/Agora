// Run with node tools/test-sapphire-arena.mjs on Node 24.
// Exercise production Three geometry, Board, themes and preview event handlers
// without a GPU. Canvas drawing/image decode are stand-ins; shader compilation,
// CSS layout and native browser touch delivery belong to the browser checks.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const base = new URL('../bestiary/', import.meta.url);
const previewURL = new URL('js/sapphire-preview.js', base).href;
registerHooks({
  resolve(name, context, next) {
    // Only replace the preview's WebGL constructor. The fixture still uses
    // the actual Board prototype, scene builders, materials and frame method.
    if (name === './board.js' && context.parentURL === previewURL) {
      return {url: 'sapphire-test:board', shortCircuit: true};
    }
    const file = name === 'three' ? 'three.module.min.js' : name.startsWith('three/addons/') ? name.slice(6) : null;
    if (file) return {url: new URL('js/vendor/' + file, base).href, shortCircuit: true};
    return next(name, context);
  },
  load(url, context, next) {
    if (url === 'sapphire-test:board') return {format: 'module', shortCircuit: true,
      source: 'export class Board { constructor(canvas, overlay) { return globalThis.sapphireBoardFixture(canvas, overlay); } }'};
    return next(url, context);
  },
});

function events(object = {}) {
  const listeners = new Map();
  object.addEventListener = (type, listener) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(listener);
  };
  object.removeEventListener = (type, listener) => listeners.get(type)?.delete(listener);
  object.fire = (type, detail = {}) => {
    const event = {type, target: object, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...detail};
    for (const listener of listeners.get(type) || []) listener.call(object, event);
    return event;
  };
  return object;
}
function context2d() {
  const gradient = () => ({addColorStop() {}});
  return new Proxy({
    createImageData: (width, height) => ({data: new Uint8ClampedArray(width * height * 4), width, height}),
    createRadialGradient: gradient, createLinearGradient: gradient,
    measureText: text => ({width: String(text).length * 8}),
  }, {get: (target, key) => key in target ? target[key] : () => {}});
}
const pendingImages = [];
function element(tag = 'div') {
  const attributes = new Map(), rect = {left: 0, top: 0, width: 390, height: 342};
  const object = events({dataset: {}, style: {}, hidden: false, textContent: '', childElementCount: 0,
    rect, width: 390, height: 342, clientWidth: 390, clientHeight: 342,
    appendChild() {}, remove() {}, setPointerCapture() {},
    classList: {add() {}, remove() {}, toggle() {}},
    setAttribute: (name, value) => attributes.set(name, String(value)),
    getAttribute: name => attributes.get(name) ?? null,
    removeAttribute: name => attributes.delete(name),
    getBoundingClientRect: () => ({...rect, x: rect.left, y: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height}),
  });
  if (tag === 'canvas') {
    const ctx = context2d(); object.getContext = () => ctx;
  }
  if (tag === 'img') Object.defineProperty(object, 'src', {
    get() { return object.url; },
    set(url) { object.url = url; pendingImages.push(object); },
  });
  return object;
}
const storage = new Map([['agora-quality', 'low']]);
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key),
};
globalThis.location = new URL('https://agora.example/bestiary/modes/agora.html');
globalThis.history = {state: null, replaceState(_state, _title, url) { globalThis.location = new URL(url); }};
globalThis.document = events({hidden: false, documentElement: element(), body: element(),
  createElement: element, createElementNS: (_namespace, name) => element(name), getElementById: () => null});
globalThis.window = globalThis;
globalThis.matchMedia = () => ({matches: false});
globalThis.ResizeObserver = class { observe() {} disconnect() {} };

const T = await import('three');
const {Board} = await import('../bestiary/js/board.js');
const {planningFraming, framing} = await import('../bestiary/js/framing.js');
const {createCameraChoices, MATCH_VIEWS, matchCameraPose} = await import('../bestiary/js/camera-views.js');
const {reducedMotion} = await import('../bestiary/js/display.js');
const R = await import('../bestiary/modes/js/agora/rules.js');
let wallTime = 0;
function newBoard(canvas = element('canvas'), overlay = element()) {
  const board = Object.create(Board.prototype), modelLoads = [];
  Object.assign(board, {
    cv: canvas, ov: overlay, base: '../', still: reducedMotion(),
    S: new T.Scene(), C: new T.PerspectiveCamera(38, 1, .1, 80),
    tiles: [], benchTiles: [], figs: new Map(), models: {}, fx: [], ray: new T.Raycaster(),
    clock: {elapsedTime: 0, previous: wallTime, getDelta() {
      const dt = wallTime - this.previous; this.previous = wallTime; this.elapsedTime += dt; return dt;
    }},
    R: {domElement: canvas, paints: 0, toneMappingExposure: 1,
      capabilities: {getMaxAnisotropy: () => 4}, getPixelRatio: () => 1,
      setSize(width, height) { canvas.width = width; canvas.height = height; },
      render(scene, camera) { this.paints++; scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); }},
    loader: {load(url, next, _progress, error) { modelLoads.push({url, next, error}); }},
    modelLoads, podiums() {},
  });
  board.light(); board.floor();
  return board;
}
function advance(board, seconds = 1 / 60, frames = 1) {
  for (let i = 0; i < frames; i++) { wallTime += seconds; board.frame(); }
}
function requestedSince(index, suffix) {
  const image = pendingImages.slice(index).find(image => image.url.endsWith(suffix));
  assert(image, 'expected request for ' + suffix); return image;
}
function resourcesOf(arena) {
  const resources = new Set([arena.tileMap, arena.daisMap].filter(Boolean));
  arena.root.traverse(object => {
    if (object.geometry) resources.add(object.geometry);
    for (const material of [].concat(object.material || [])) {
      resources.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
      for (const uniform of Object.values(material.uniforms || {})) if (uniform?.value?.isTexture) resources.add(uniform.value);
    }
  });
  return resources;
}
function trackDisposals(resources) {
  const counts = new Map();
  for (const resource of resources) resource.addEventListener('dispose', () => counts.set(resource, (counts.get(resource) || 0) + 1));
  return counts;
}
const b = newBoard(), tilePositions = b.tiles.map(tile => tile.position.toArray());
const defaultDisposals = trackDisposals([b.defaultTile]);
const firstRequest = pendingImages.length;
b.setArena('mideast', 'sapphire-night');
const first = b.arena, firstPaint = requestedSince(firstRequest, 'sapphire-stone.webp');
assert(b.tiles.every(tile => tile.material.map === first.tileMap));
assert.equal(b.dais.material.map, first.daisMap);
assert.equal(b.gardenLight, null);
b.setArena('mideast', 'sapphire-night');
assert.equal(b.arena, first, 'unchanged environment should reuse its scene');

// Project real tile centres, use Board.pick, then independently raycast the
// scenery to catch a decorative mesh obscuring an otherwise pickable square.
let tileChecks = 0;
function checkPlanningTiles(board, width, height, tactical, selectedPose = null, liveCourt = false) {
  Object.assign(board.cv.rect, {width, height});
  if (!liveCourt) {
    const pose = selectedPose || (tactical ? planningFraming(width / height) : framing(width / height, 38, false, false));
    board.C = tactical ? new T.OrthographicCamera(pose.left, pose.right, pose.top, pose.bottom, .1, 80) : new T.PerspectiveCamera(38, width / height, .1, 80);
    board.C.position.fromArray(pose.home); board.C.lookAt(...pose.look); board.C.updateMatrixWorld(true);
  }
  board.S.updateMatrixWorld(true);
  for (const tile of board.tiles.filter(tile => liveCourt || selectedPose || tile.userData.r >= 4)) {
    const centre = tile.position.clone(); centre.y = .04; centre.project(board.C);
    assert(Math.abs(centre.x) < 1 && Math.abs(centre.y) < 1, 'legal tile outside the planning view');
    const picked = board.pick((centre.x + 1) * width / 2, (1 - centre.y) * height / 2);
    assert.equal(picked?.c, tile.userData.c); assert.equal(picked?.r, tile.userData.r);
    const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(centre.x, centre.y), board.C);
    const hit = ray.intersectObject(tile)[0]; assert(hit);
    const blockers = ray.intersectObject(board.arena.root, true).filter(intersection => {
      if (intersection.distance >= hit.distance - .001) return false;
      for (let object = intersection.object; object; object = object.parent) if (!object.visible) return false;
      const material = Array.isArray(intersection.object.material) ? intersection.object.material[intersection.face.materialIndex] : intersection.object.material;
      return material && !material.transparent && material.opacity > .98;
    });
    assert.equal(blockers.length, 0, `scenery covers tile ${tile.userData.c},${tile.userData.r} at ${width}×${height}: ${blockers.map(hit => hit.object.name).join(', ')}`);
    tileChecks++;
  }
}
for (const size of [[320,260,true],[390,342,true],[430,375,true],[844,300,false],[1280,480,false]]) checkPlanningTiles(b, ...size);
// Nocturne uses the combat camera for placement, even on a phone.
const original = b.tiles.map(t => t.userData.base.getHex());
b.nocturne(true);
const sentries = b.arena.root.getObjectByName('Nocturne · silver guardians');
assert(sentries?.visible && sentries.children.length > 0);
const night = b.arena.root.getObjectByName('Nocturne · the court of the twin moons');
const orbits = night.getObjectsByProperty('name','Nocturne · armillary band');
assert.equal(orbits.length,6);
const hour = night.getObjectByName('Nocturne · eclipse').material.uniforms.hour;
assert.equal(hour,night.getObjectByName('Nocturne · star pool').material.uniforms.hour);
assert.equal(hour,night.getObjectByName('Nocturne · chased wind rose').material.uniforms.hour);
{
  const part = name => night.getObjectByName('Nocturne · ' + name);
  const water = first.root.getObjectByName('sapphire-water').material.uniforms;
  assert.equal(part('chased wind rose').material.uniforms.fires, water.uFire);
  assert.equal(part('star pool').material.uniforms.cover, water.uCover);
  for (const name of ['glacial horizon','mist in the ravines','hanging wisteria','spruce branches','embroidered standards']) {
    assert.equal(part(name).material.uniforms.hour, hour, name + ' must respect pause and reduced motion');
  }
  assert.equal(part('embroidered standards').count, 4);
  assert(part('spruce branches').count > 100);
  for (const [name,texture] of [['glacial horizon','peaks'],['hanging wisteria','wisteria'],['spruce branches','fir']]) {
    const ready = part(name).material.uniforms.ready;
    assert.equal(ready.value, 0);
    requestedSince(firstRequest, 'nocturne-' + texture + '.webp').fire('load');
    assert.equal(ready.value, 1);
  }
  const shadow = part('contact shadows'), pose = new T.Matrix4();
  const unit = {g:new T.Group(), fade:1};
  const squad = new Map([['walker',unit]]);
  for (const [x,z] of [[2,-3.75],[-1,.25]]) {
    unit.g.position.set(x,0,z);
    first.placeShadows(squad);
    assert.equal(shadow.count, 1);
    shadow.getMatrixAt(0, pose);
    assert.equal(pose.elements[12], x);
    assert.equal(pose.elements[14], z);
  }
  unit.g.visible = false;
  first.placeShadows(squad);
  assert.equal(shadow.count, 0);
}
{
  const part=name=>night.getObjectByName('Nocturne · '+name);
  const pulse=part('eclipse').material.uniforms.echo;
  assert.equal(pulse,part('star pool').material.uniforms.echo);
  assert.equal(pulse,part('chased wind rose').material.uniforms.echo);
  const birds=part('ravens');
  b.arena.respond('combat');b.arena.update(.38);
  const before=birds.geometry.attributes.position.array.slice();
  assert(birds.visible && before.every(Number.isFinite));
  b.arena.update(.52);assert.notDeepEqual(birds.geometry.attributes.position.array,before);
  for(const [i,outcome] of ['A','B','draw'].entries()){
    b.arena.respond(outcome);b.arena.update(i+1);
    assert(pulse.value.r>0&&pulse.value.b>0);
    if(i===0)assert(pulse.value.r>pulse.value.b);
  }
  b.arena.update(9);assert.equal(pulse.value.getHex(),0);
  b.arena.respond(null);
  console.log('PASS animated raven flight and synchronised gate, pool and stone');
}
const afterDressing = pendingImages.length;
b.arena.update(.25);
const firstAngle = orbits[0].quaternion.clone();
b.arena.update(1.75);
assert(!firstAngle.equals(orbits[0].quaternion));
assert.equal(hour.value,1.75);
assert(!b.midline.visible);
assert.equal(b.sun.shadow.intensity,.52);
b.nocturne(false); assert(!sentries.visible);
assert.equal(b.R.toneMappingExposure, first.A.exposure);
assert.equal(b.S.fog.near, first.A.fog[1]);
assert.equal(b.S.fog.far, first.A.fog[2]);
assert(!night.visible && b.midline.visible);
assert.equal(b.sun.shadow.intensity,1);
b.arena.update(2.5); assert.equal(hour.value,1.75,'hidden court should stop advancing');
b.nocturne(true); assert(sentries.visible);
assert.equal(pendingImages.length, afterDressing, 'reopening Nocturne reuses its textures');
assert(night.visible && b.arena.root.getObjectByName(night.name) === night);
assert.equal(b.arena.root.getObjectByName(sentries.name),sentries);
globalThis.Audio = class {addEventListener() {}};
events(globalThis);
globalThis.location = new URL('https://agora.example/bestiary/modes/agora.html?arena=sapphire-nocturne');
const {framePlan,frameFight} = await import('../bestiary/modes/js/agora/fight3d.js');
const courtTheme = await import('../bestiary/modes/js/arena-theme.js');
assert(courtTheme.isNocturne());
b.cameraChoices = createCameraChoices();
b.perspectiveCamera = new T.PerspectiveCamera(38,1,.1,80);
const snapshot = () => b.tiles.map(tile => tile.position.clone().project(b.C).toArray());
let pairs = 0;
for (const [width,height] of [[320,568],[390,844],[430,932],[768,1024],[900,900],
    [844,390],[1024,768],[1440,900],[1920,1080],[2560,1080]]) {
  for (const visible of [false,true]) {
    b.terrace = {visible};
    Object.assign(b.cv.rect,{width,height});
    b.cameraChoices.enter('planning');
    framePlan(b);
    assert.equal(b.C,b.perspectiveCamera);
    assert(b.C.zoom > 0 && b.C.zoom <= 1);
    if (width === 1920 || width === 390) assert.equal(b.C.zoom,1,'native fight size expected');
    const before = snapshot(), size = b.courtSize;
    checkPlanningTiles(b,width,height,false,null,true);
    const wing = Math.min(.19*height,.15*width) + .007*height;
    const dock = Math.min(.25*height,220);
    for (const tile of b.tiles) for (const dx of [-.49,.49]) for (const dz of [-.49,.49]) {
      const point = tile.position.clone().add(new T.Vector3(dx,.04,dz)).project(b.C);
      const x = (point.x+1)*width/2, y = (1-point.y)*height/2;
      if (width >= height) assert(x>wing && x<width-wing && y>.115*height && y<height,'rail obstructs a tile');
      else assert(y>dock && y<height-dock && x>0 && x<width,'dock obstructs a tile');
    }
    b.cameraChoices.enter('combat');
    frameFight(b);
    assert.equal(b.C,b.perspectiveCamera);
    assert.equal(b.courtSize,size,'the renderer resized at the bell');
    assert.deepEqual(snapshot(),before,'the board jumped on Fight');
    b.cameraChoices.enter('planning');
    framePlan(b);
    assert.deepEqual(snapshot(),before,'the board jumped on return');
    for (let view = 0; view < 3; view++) b.cameraChoices.next();
    framePlan(b);
    assert.equal(b.cameraChoices.view.id,'arena');
    const centre = night.getObjectByName('Nocturne · eclipse').position.clone().project(b.C);
    assert(Math.abs(centre.x) < 1 && Math.abs(centre.y) < 1 && Math.abs(centre.z) < 1);
    b.cameraChoices.reset();
    framePlan(b);
    assert.deepEqual(snapshot(),before,'the sightseeing view changed the placement camera');
    pairs++;
  }
}
delete b.terrace; delete b.cameraChoices;
courtTheme.setArenaPreference('sapphire-night');
console.log('PASS',pairs,'Nocturne planning / combat / planning transitions, including adviser, edge clearance and all 56 positions');
b.nocturne(false);
assert.deepEqual(b.tiles.map(t=>t.userData.base.getHex()),original);
assert(b.tiles.every(t=>t.scale.x === 1 && t.scale.z === 1));
assert.equal(b.midline.scale.z,1);
const views = createCameraChoices(); views.enter('combat');
for (const [width,height] of [[390,844],[1280,720]]) for (let i=0;i<MATCH_VIEWS.length;i++) {
  views.index=i; views.rotating=true;
  for (const turn of [Math.PI/.4,3*Math.PI/.4]) {
    views.turn=turn;
    checkPlanningTiles(b,width,height,false,matchCameraPose(width/height,38,views));
  }
}
console.log('PASS', tileChecks, 'tile centres: real picking, projection and no opaque scenery obstruction in planning and bounded match views');

function phaseWeight(arena) {
  let value;
  arena.root.traverse(object => {
    for (const material of [].concat(object.material || [])) if (material.uniforms?.uPhase) value = material.uniforms.uPhase.value;
  });
  assert.equal(typeof value, 'number'); return value;
}
const effects = first.root.userData.sapphireEffects;
const weights = [];
for (const phase of ['planning', 'combat', 'preview']) {
  b.setArenaPhase(phase); assert.equal(first.phase, phase); assert.equal(effects.phase, phase);
  weights.push(phaseWeight(first)); assert.equal(b.arena, first);
}
assert(weights[0] < weights[1] && weights[1] <= weights[2], 'planning must keep atmosphere quieter than combat/exploration');
const time0 = effects.time;
let flames;
first.root.traverse(object => { if (object.geometry?.attributes.aHeat) flames = object.geometry.attributes.aHeat; });
assert(flames, 'animated fire geometry missing');
const heat0 = [...flames.array];
advance(b, 1 / 60, 20);
assert(effects.time > time0); assert.notDeepEqual([...flames.array], heat0, 'live flame state did not change');
const frozen = {time: effects.time, heat: [...flames.array], sun: b.sun.intensity, arenaTime: b.arenaTime};
b.still = true; advance(b, .25, 4);
assert.equal(effects.time, frozen.time); assert.deepEqual([...flames.array], frozen.heat);
assert.equal(b.sun.intensity, frozen.sun); assert.equal(b.arenaTime, frozen.arenaTime);
b.setArenaPhase('planning');
assert.equal(effects.time, frozen.time, 'changing phase while paused must not rewind the visible atmosphere');
assert.deepEqual([...flames.array], frozen.heat);
b.still = false; advance(b);
assert(effects.time > frozen.time, 'explicit resume should animate a previously still scene');
console.log('PASS atmosphere phase hierarchy, live fire, reduced motion, paused phase continuity and resume');

const owned = resourcesOf(first), disposed = trackDisposals(owned);
const requestBeforeRegional = pendingImages.length;
b.setArena('mideast');
assert.equal(b.arenaTheme, null); assert.equal(typeof b.gardenLight, 'function');
assert.equal(b.S.getObjectById(first.root.id), undefined);
for (const resource of owned) assert.equal(disposed.get(resource), 1, `custom ${resource.type || 'texture'} disposed more or less than once`);
assert.equal(defaultDisposals.get(b.defaultTile) || 0, 0);
const retiredVersion = first.tileMap.version;
firstPaint.fire('load');
assert.equal(first.tileMap.version, retiredVersion, 'retired custom texture callback mutated its disposed map');
for (const suffix of ['court-ivory.webp', 'court-lapis.webp', 'court-silver.webp']) {
  const image = pendingImages.slice(0, requestBeforeRegional).find(request => request.src?.endsWith(suffix));
  assert(image, 'missing dedicated material request: ' + suffix);
  image.fire('load');
  assert.equal(first.tileMap.version, retiredVersion, 'retired material repainted the disposed arena: ' + suffix);
}
const enamelImage = requestedSince(requestBeforeRegional, 'art/paving.jpg');
const regionalDais = requestedSince(requestBeforeRegional, 'mideast-stone.jpg');
const lateModel = b.modelLoads.at(-1); assert(lateModel);
const secondRequest = pendingImages.length;
b.setArena('mideast', 'sapphire-night');
const second = b.arena;
enamelImage.fire('load'); regionalDais.fire('load');
assert(b.tiles.every(tile => tile.material.map === second.tileMap), 'late Babylon paving replaced custom tiles');
assert.equal(b.dais.material.map, second.daisMap, 'late regional stone replaced the custom dais');
const staleModel = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({map: new T.Texture()}));
const modelDisposals = trackDisposals([staleModel.geometry, staleModel.material, staleModel.material.map]);
lateModel.next({scene: staleModel});
assert([...modelDisposals.values()].every(count => count === 1) && modelDisposals.size === 3, 'stale model was not released');
requestedSince(secondRequest, 'sapphire-stone.webp').fire('error');
assert.equal(typeof second.tileMap.image.getContext, 'function', 'missing painting should retain the procedural material');
const enamel = b.enamel, enamelDisposals = trackDisposals([enamel]);
b.setArena('mideast');
assert(b.tiles.every(tile => tile.material.map === enamel), 'regional paving did not restore');
b.setArena('europe');
assert(b.tiles.every(tile => tile.material.map === b.defaultTile));
assert.equal(b.gardenLight, null);
assert.equal(b.sun.intensity, b.arena.A.sun[1], 'custom light modulation survived a regional switch');
assert.equal(enamelDisposals.get(enamel) || 0, 0); assert.equal(defaultDisposals.get(b.defaultTile) || 0, 0);
assert.deepEqual(b.tiles.map(tile => tile.position.toArray()), tilePositions, 'environment switching moved a playable tile');
console.log('PASS', owned.size, 'resources released once; stale custom/regional/model loads, missing-paint fallback and retained default textures');

// Exercise both graphics budgets against the same usable tile envelope.
const lowParticles = second.root.userData.sapphireEffects.particles;
localStorage.setItem('agora-quality', 'high');
b.setArena('mideast', 'sapphire-night');
assert(b.arena.root.userData.sapphireEffects.particles > lowParticles, 'low quality did not reduce particles');
checkPlanningTiles(b, 390, 342, true); checkPlanningTiles(b, 844, 300, false);
localStorage.setItem('agora-quality', 'low');
console.log('PASS normal and low graphics budgets preserve planning visibility and picking');

let themeCase = 0;
async function themeContext(path, preference = null) {
  globalThis.location = new URL(path, 'https://agora.example/bestiary/modes/');
  if (preference) localStorage.setItem('agora-arena-environment', preference);
  else localStorage.removeItem('agora-arena-environment');
  return import(new URL('modes/js/arena-theme.js?case=' + themeCase++, base).href);
}
let theme = await themeContext('agora.html');
assert.equal(theme.arenaThemeFor('mideast'), 'sapphire-night');
assert.equal(theme.arenaThemeFor('europe'), null);
theme.applyArenaPresentation('mideast'); assert.equal(document.documentElement.dataset.arenaTheme, 'sapphire-night');
theme.applyArenaPresentation('asia'); assert.equal(document.documentElement.dataset.arenaTheme, 'regional');
// Check the actual Quick Play destinations, not just a Nocturne preview URL.
for (const [page,id] of [['../index.html','play'], ['modes/index.html','first']]) {
  const html = readFileSync(new URL(page,base),'utf8');
  const href = html.match(new RegExp('id="'+id+'"[^>]*href="([^"]+)"'))[1].replaceAll('&amp;','&');
  const url = new URL(href,new URL(page,'https://agora.example/Agora/bestiary/'));
  assert.equal(url.pathname,'/Agora/bestiary/modes/agora.html');
  assert.equal(url.searchParams.get('mode'),'prototype');
  assert.equal(url.searchParams.get('arena'),'sapphire-nocturne');
  const small={}, picker={}, link={href:url.href,querySelector:()=>small};
  const title = await themeContext(page);
  for(const [value,name] of [[null,'Sapphire Nocturne'],['regional','Regional arena'],['sapphire-night','Sapphire Night'],['sapphire-nocturne','Sapphire Nocturne']]){
    if(value) localStorage.setItem(title.ARENA_PREFERENCE,value);
    title.syncQuickPlay(link,picker);
    assert.equal(small.textContent,name+' · 3 rivals');
    const target = new URL(link.href);
    assert.equal(picker.value,value || title.NOCTURNE);
    assert.equal(target.searchParams.get('arena'),picker.value);
    assert.equal(target.searchParams.get('mode'),'prototype');
    assert.equal(localStorage.getItem(title.ARENA_PREFERENCE),value);
  }
}
const babylonGame = R.newGame({seed:41,region:'mideast',quick:true,prototypeGame:true,layers:['scholarly']});
const savedStart = R.snapshot(babylonGame);
for (const mode of ['prototype','classic','quick','practice','resume']) {
  const entry = await themeContext('agora.html?mode='+mode);
  const started = mode==='resume' ? R.restore(savedStart) : babylonGame;
  entry.useMatchArena(started);
  entry.applyArenaPresentation(started.region);
  assert(entry.isNocturne() && 'nocturne' in document.documentElement.dataset, mode);
  assert.equal(localStorage.getItem(entry.ARENA_PREFERENCE),null);
  assert.equal(R.snapshot(started),savedStart);
  entry.useMatchArena(null);
  assert(!entry.isNocturne());
}
for (const saved of ['sapphire-night','regional']) {
  const entry=await themeContext('agora.html?mode=resume',saved);
  entry.useMatchArena(babylonGame);
  assert(!entry.isNocturne());
  assert.equal(entry.arenaThemeFor('mideast'),saved==='regional'?null:saved);
}
theme=await themeContext('agora.html?mode=classic&region=europe');
theme.useMatchArena({home:'europe',setup:{}});
assert(!theme.isNocturne() && !theme.arenaThemeFor('europe'));
theme.useMatchArena({home:'mideast',setup:{lesson:true}});
assert(!theme.isNocturne());
console.log('PASS title, modes, Continue and Babylon defaults preserve explicit arena choices and saved games');
theme = await themeContext('oracle.html', 'sapphire-night'); assert.equal(theme.arenaThemeFor('mideast'), null);
theme = await themeContext('oracle.html?arena=sapphire-night'); assert.equal(theme.arenaThemeFor('europe'), 'sapphire-night');
theme = await themeContext('agora.html?arena=regional', 'sapphire-night'); assert.equal(theme.arenaThemeFor('mideast'), null);
theme = await themeContext('agora.html?arena=sapphire-night&region=europe', 'regional');
assert.equal(theme.arenaThemeFor('europe'), 'sapphire-night');
theme.setArenaPreference('regional');
assert.equal(location.searchParams.get('arena'), 'regional'); assert.equal(location.searchParams.get('region'), 'europe');
assert.equal(localStorage.getItem('agora-arena-environment'), 'regional');

const {setTableau, nocturneOffer, standingFace} = await import('../bestiary/modes/js/agora/nocturne.js');
const {byId,CREATURES} = await import('../bestiary/js/data.js');
const demo = R.newGame({region:'mideast',layers:[],seed:17});
setTableau(demo);
const me = R.you(demo);
assert.equal(new Set(demo.players.map(standingFace)).size,8);
assert(me.shop.every(id=>nocturneOffer(byId[id],1).includes('nocturne-face')));
assert(me.board.every(({r})=>r>=4 && r<8));
assert.equal(me.gold,30);
assert(R.buy(demo,0)); assert.equal(me.gold,29);
assert(R.startFight(demo).B.units.length >= 5);
console.log('PASS Nocturne portraits, practice placement, purchase and combat');

// All surfaces should agree on the same portrait, including after a purchase
// previews a promotion. Check the actual image rather than only its URL.
{
  const {rankForm} = await import('../bestiary/js/rank-forms.js');
  const {nightForm} = await import('../bestiary/js/nocturne-ranks.js');
  const {painting,portrait} = await import('../bestiary/modes/js/portraits.js');
  const {shopPainting} = await import('../bestiary/modes/js/shop-art.js');
  const owners = new Map();
  for (const d of CREATURES) {
    const sources = new Set();
    for (const star of [1,2,3]) {
      const form = rankForm(d.id,star) || nightForm(d.id,star);
      const html = painting(d,'art/',star);
      assert.equal(html,portrait(d,undefined,star),d.id);
      assert.equal(html,shopPainting(d,undefined,star),d.id);
      assert.equal(html,nocturneOffer(d,star),d.id);
      assert.ok(html.includes('data-rank="' + (form?.star || 1) + '"'),d.id);
      assert.ok(html.includes('data-portrait="' + d.id + '"'),d.id);
      const focus = html.match(/--eye-x:([\d.]+)%;--eye-y:([\d.]+)%/);
      assert.ok(focus && focus.slice(1).every(n=>+n>0 && +n<100),d.id);
      const src = html.match(/src="([^"]+)"/)?.[1];
      assert.ok(src,d.id);
      if (!owners.has(src)) {
        const file = readFileSync(new URL(src));
        assert.ok(file.length > 12,src);
        if (src.endsWith('.webp')) {
          assert.equal(file.toString('ascii',8,12),'WEBP',src);
        } else {
          assert.ok(src.endsWith('.jpg'),src);
          assert.equal(file.readUInt16BE(0),0xffd8,src);
        }
        owners.set(src,d.id);
      }
      assert.equal(owners.get(src),d.id,src);
      sources.add(src);
    }
    assert.equal(sources.size,rankForm(d.id) || nightForm(d.id) ? 3 : 1,d.id);
  }
  console.log('PASS',owners.size,'portraits across',CREATURES.length,'champions');
}

const game = R.newGame({seed: 41, region: 'mideast', quick: true, prototypeGame: true, layers: ['scholarly']});
R.answer(game, game.pending[0].options[0]);
const checkpoint = R.snapshot(game); assert(checkpoint);
const control = R.restore(checkpoint);
for (const choice of ['sapphire-nocturne', 'sapphire-night', 'regional', 'sapphire-night']) {
  theme.setArenaPreference(choice); b.setArena(game.region, theme.applyArenaPresentation(game.region));
  b.nocturne(theme.isNocturne());
  assert.equal('nocturne' in document.documentElement.dataset,choice==='sapphire-nocturne');
  advance(b, .1, 3);
  assert.equal(R.snapshot(game), checkpoint, 'environment preference changed the match');
}
R.roll(game); R.roll(control);
assert.equal(R.snapshot(game), R.snapshot(control), 'visual work changed the seeded shop/pool/currency state');
console.log('PASS environment defaults, query/local preference precedence, Oracle isolation and seeded game independence');

// Run the real showcase module with a CPU renderer. Drive its actual event
// handlers so visibility/resume and reduced-motion texture invalidation cannot
// pass merely because a test repeats the wrapper's implementation.
const nodes = Object.fromEntries(['court','scene','overlays','view','orbit','reset','tactical','motion','hint','loading'].map(id => [id, element(id === 'court' ? 'canvas' : 'div')]));
document.getElementById = id => nodes[id];
localStorage.setItem('agora-calm', '1');
globalThis.sapphireBoardFixture = (canvas, overlay) => newBoard(canvas, overlay);
const previewRequest = pendingImages.length;
await import(previewURL);
const preview = window.__sapphireScene; assert(preview, nodes.loading.innerHTML || 'preview failed to initialize');
const pb = preview.board, pe = pb.arena.root.userData.sapphireEffects;
assert(pb.still); assert.equal(nodes.motion.textContent, 'Animate court');
assert(!preview.rotating && nodes.orbit.disabled, 'reduced motion must start without automatic rotation');
nodes.orbit.onclick(); assert(!preview.rotating);
const stillTime = pe.time, initialPaints = pb.R.paints;
requestedSince(previewRequest, 'sapphire-stone.webp').fire('load'); advance(pb);
assert(pb.R.paints > initialPaints, 'paused preview did not repaint its newly loaded texture');
assert.equal(pe.time, stillTime);
for (const suffix of ['court-ivory.webp', 'court-lapis.webp', 'court-silver.webp']) {
  const before = pb.R.paints;
  requestedSince(previewRequest, suffix).fire('load'); advance(pb);
  assert(pb.R.paints > before, 'paused preview did not repaint its late decorative material: ' + suffix);
  assert.equal(pe.time, stillTime, 'a material download resumed the atmosphere');
}
nodes.motion.onclick(); advance(pb, 1 / 60, 10);
assert(!pb.still && pe.time > stillTime);
nodes.motion.onclick();
const pausedTime = pe.time, pausedClock = pb.clock.elapsedTime;
advance(pb, .5, 3); assert.equal(pe.time, pausedTime); assert.equal(pb.clock.elapsedTime, pausedClock);
nodes.tactical.onclick(); assert.equal(pb.arenaPhase, 'planning'); assert(pb.C.isOrthographicCamera);
assert.equal(pe.time, pausedTime, 'paused view switch rewound the atmosphere');
nodes.view.onclick(); assert.equal(pb.arenaPhase, 'preview'); assert(pb.C.isPerspectiveCamera);
const yaw = preview.camera.yaw, distance = preview.camera.distance, beforeInput = pb.R.paints;
nodes.court.fire('pointerdown', {pointerId: 1, clientX: 100, clientY: 120});
nodes.court.fire('pointermove', {pointerId: 1, clientX: 140, clientY: 130});
assert.notEqual(preview.camera.yaw, yaw, 'drag did not orbit');
nodes.court.fire('pointerdown', {pointerId: 2, clientX: 200, clientY: 130});
nodes.court.fire('pointermove', {pointerId: 2, clientX: 250, clientY: 130});
assert(preview.camera.distance < distance, 'spreading two fingers did not zoom in');
nodes.court.fire('pointerup', {pointerId: 1}); nodes.court.fire('pointerup', {pointerId: 2});
const key = nodes.court.fire('keydown', {key: 'ArrowRight'});
assert(key.defaultPrevented); assert(pb.R.paints > beforeInput); assert.equal(pe.time, pausedTime);
localStorage.removeItem('agora-calm');
nodes.reset.onclick(); assert(!preview.rotating);
const staticYaw=preview.camera.yaw;
nodes.motion.onclick(); advance(pb,1/60,8);
assert.equal(preview.camera.yaw,staticYaw,'atmosphere animation silently started camera rotation');
assert(pe.time>pausedTime);
nodes.motion.onclick();
const frozenAtmosphere=pe.time, frozenClock=pb.clock.elapsedTime;
nodes.orbit.onclick(); assert(preview.rotating); advance(pb,1/60,8);
assert.notEqual(preview.camera.yaw,staticYaw,'camera cannot rotate a frozen atmosphere');
assert.equal(pe.time,frozenAtmosphere); assert.equal(pb.clock.elapsedTime,frozenClock);
nodes.court.fire('pointerdown',{pointerId:9,clientX:100,clientY:100});
assert(!preview.rotating,'manual gesture did not stop automatic rotation');
nodes.court.fire('lostpointercapture',{pointerId:9});
nodes.view.onclick(); assert.equal(preview.preset,'left');
const savedCamera={...preview.camera}; preview.pose(); assert.deepEqual(preview.camera,savedCamera);
nodes.reset.onclick(); assert.equal(preview.preset,'left'); assert(!preview.rotating);
nodes.tactical.onclick(); assert.equal(preview.preset,'board'); assert(nodes.orbit.disabled);
nodes.view.onclick(); assert.equal(preview.preset,'court');
nodes.motion.onclick(); advance(pb);
document.hidden = true; document.fire('visibilitychange');
const hiddenClock = pb.clock.elapsedTime, hiddenTime = pe.time, hiddenPaints = pb.R.paints;
advance(pb, 60);
assert.equal(pb.clock.elapsedTime, hiddenClock); assert.equal(pe.time, hiddenTime); assert.equal(pb.R.paints, hiddenPaints);
document.hidden = false; document.fire('visibilitychange'); advance(pb);
assert(pe.time > hiddenTime && pe.time - hiddenTime < .05, 'hidden-tab resume jumped ahead in visual time');
assert(!pb.still && pb.R.paints > hiddenPaints);
assert(pb.C.projectionMatrix.elements.every(Number.isFinite) && pb.C.matrixWorld.elements.every(Number.isFinite));
console.log('PASS actual preview handlers: paused texture repaint, independent atmosphere/rotation, presets/reset, reduced motion, drag/pinch/keyboard and hidden-tab resume');

b.arena.dispose(); pb.arena.dispose();
console.log('PASS Sapphire arena CPU suite;', tileChecks, 'projected tile/picking/opaque-occlusion checks. Browser rendering remains a separate gate.');
