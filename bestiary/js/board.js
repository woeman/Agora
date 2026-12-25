import {closeHand} from './grip.js';
import {healingFeather} from './healing-feather.js';
import {mountRuby,fireRuby} from './ruby-lance.js';
import {skyFire} from './sky-fire.js';
import {evade} from './sky-hunt.js';
import {prepareJinn,jinnMotion} from './jinn.js';
import {airPoint,airStrike,winged,airborne,fly,land,meetGround,restoreWings,airGap,MEET_TIME} from './winged-flight.js';
import {winter,biteTime,serpentStrike} from './damavand.js';
import {contact as lamassuTime,lamassuStrike} from './lamassu.js';
import {cueOssuary,ossuaryFrame} from './ossuary.js';
import {runningBull,cueBull,bullFrame} from './last-door.js';
import {combatLayer,castRehearsal} from './combat-layer.js';
import {holdShaders,commonEffects} from './shader-keeper.js';
// =====================================================================
// AGORA · BESTIARY — the 3D floor (three.js). Draws the 7×8 floor (four rows a side), the bench, the creatures and the fight.
// Models: each creature loads models/<id>.glb if it exists (drop a Meshy export there, nothing else to do);
// until then it is a placeholder figure built from simple shapes in the creature's colours.
// =====================================================================
import * as THREE from 'three';
const MAX_PIXELS = 6.3e6;
import {nocturneEffects} from './nocturne-effects.js';
import {hoardFire} from './hoard-fire.js';
import {playNocturne,fafnirStrike} from './nocturne-combat.js';
import {sunMetal, eclipse} from './sun-metal.js';
import {rankForm,modelFile} from './rank-forms.js';
import {createRankPodium, createPodiums} from './rank-podium.js';
import {cueGate, gateFrame} from './sun-gate.js';
import {fourthRig,fourthCast,fourthShot,fourthAura,removeFourthAura,finalRig,finalShot,finalCast,alignImpact,legendary,legendGrab,legendCast,legendShot} from './bestiary-batch-four.js';
import {thirdRig,thirdCast,thirdBlow} from './bestiary-batch-three.js';
import {secondRig,secondCast,secondBlow} from './bestiary-batch-two.js';
import {palaceGate, lamassuImpact} from './palace-gate.js';

import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {seat, seatRival, counselLamps} from './counsellor.js';
import {courtSolid} from './court-solid.js';
import {plinth, createPlinths, createSquares} from './plinths.js';
import {join, part, gather as gatherJoined, disguise} from './joined-parts.js';
import {lighten, wear, shed, chooseDetail, shadowSolids} from './detail.js';
import {createBackstage} from './backstage.js';
import {fullRoster} from './edition.js';
import {RIGGED} from './roster.js';
import {moveOf} from './formation.js';
import {sidestep,stagger,heavy,footwork,impact, fell, stepRate} from './footwork.js';
import {createFinishers} from './finishers.js';
import {LAYER as FILM} from './finishers/film.js';
import {straighten,perform,settle,resetSignature} from './signatures.js';
import {windup, dropWind, targetLine, flinch, flinchFrame, critFlash, cheerFrame, pullIn, dust} from './readability.js';
import {buildFigure, eyeMat, eyeColour, SLITHER} from './figures.js';
import {startUnmask, cancelUnmask, tickAlgol, paintUnmask, trackAlgol} from './algol.js';
import {splitNasnas,releaseNasnas,tickNasnas,veilRim,splitRehearsal} from './nasnas.js';
import {deepEyes} from './deep-eyes.js';
import {flameIt, flameTick} from './flames.js';
import {krakenPool, krakenPoolTick, krakenDrips} from './kraken-pool.js';
import {looks, lookTick} from './beast-looks.js';
import {genericCast, rockCast, ifritCast, fireShot, gust, venomSpit, bahamutCast, tideShot, tiamatCast, karkadannCast, apepCast, krakenSplash, krakenCast} from './specials.js';
// rigs.js (vertex-shader walk and nod) is kept for later rigged models, but no longer bends the Meshy meshes (Will, Dec 13: it read as stretching)
import {byId, KINDS} from './data.js';
import {COLS, ROWS, HALF} from './sim.js';
import {buildSapphireArena} from './arena-sapphire.js';

// the starting screen's champions: [id, x, z, scale], in an arc behind the floor, the biggest in the middle
const PODIUMS = [['lamassu', -6.8, -4.6, 1.8], ['kraken', -5.1, -5.7, 2], ['zahhak', -3.2, -6.5, 2], ['tiamat', -1.1, -7, 2.5], ['fafnir', 1.1, -7, 2.4], ['simurgh', 3.2, -6.5, 2], ['huma', 5.1, -5.7, 1.9], ['manticore', 6.8, -4.6, 1.8]]; // Kraken, Fafnir and Banshee joined (Will, Dec 13)
const YOU = 0x4fc3ff, THEM = 0xff4d5e, GOLD = 0xe2b766;
export const BENCH = 8;
const MODEL_SCALE = {girtablilu: .86, lamassu: 1.14, apep: .8, whitediv: 1.18, fafnir: 1.18, karkadann: 1.3, sobek: 1.13, scarab: .88}; // Karkadann much bigger (Will, Dec 18; with the size pass it stands about 1.45x its old size) // White Div and Fafnir a bit bigger (Will, Dec 13) // Apep stays dragon-big but a little smaller than she was (Will, Dec 13)
import {graphics, reducedMotion} from './display.js';
import {seaMotion,tiamatRelease} from './tiamat-sea.js';
import {voidMotion,falakRelease} from './falak-void.js';
import {eclipseMotion} from './apep-eclipse.js';
import {tidalMotion} from './jormungandr-tide.js';
import {nightForm} from './nocturne-ranks.js';
import {divBattleClips} from './div-violet.js';
import {finishRank,rankMetal,rankPerformance} from './nocturne-finish.js';
import {platinum} from './saga/platinum.js';
import {prepareModel, placeFirstBlood, skinClone, CLIP_SWAP} from './pose.js';
import {sharePictures, retire} from './shared-pictures.js';
import {paving, guardianGate} from './court.js';
// Size pass (Will, Dec 18): cost counts for more, so the 4- and 5-cost beasts and the legends tower over the 1-costs.
const figureSize=(id,star)=>.84+Math.min(10,byId[id].cost)*.08+(star-1)*.12;
const BOSS_SIZE=2.4; // a Saga boss fills nine squares (modes/js/agora/boss.js)
function tagHeight(f,fallback){
  const effect=f.seaFx || f.voidFx || f.eclipse || f.tide;
  return effect ? effect.tagHeight/f.size : fallback;
}
// Cast the main silhouette only. Fire, water, particles and small ornaments
// add hundreds of shadow draws to a full board, often for subpixel details.
function jinnShadow(material){
  return !material.transparent && /^(Night sky|Obsidian|Ifrit \||Hadal scales|Tarnished scales|Steel grey|Salt frost)/.test(material.name);
}
const BITE = new Set(['fafnir']); // champions whose melee blow is a big, readable bite (Will, Dec 13)
const faceAt = new THREE.Vector3();
const cellPos = (c, r) => new THREE.Vector3(c - (COLS - 1) / 2, 0, r - (ROWS - 1) / 2 + .25 * (r >= HALF ? 1 : -1));
const benchPos = i => new THREE.Vector3(i - (BENCH - 1) / 2, 0, ROWS / 2 + 1.35);

// Regional arenas share geometry and materials within one scene. Release
// each asset once, including the dais map held outside the arena's root.
function disposeArenaAssets(root, maps = [], retained = []) {
  const geometries = new Set(), materials = new Set(), textures = new Set(maps.filter(Boolean));
  root.traverse(o => {
    if (o.geometry) geometries.add(o.geometry);
    for (const material of [].concat(o.material || [])) materials.add(material);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    material.dispose();
  }
  for (const geometry of geometries) geometry.dispose();
  for (const texture of textures) if (!retained.includes(texture)) texture.dispose();
}

// Motion for creatures that can't animate themselves: the 3D models (rigs.js) and the snake-bodied figures.
// Each mesh's material gets a vertex-shader pass that works in the creature's own fitted space: legs step in a walk
// cycle, joints turn parts of the body (tails, heads, wings, arms), and snakes ripple from head to tail.
// Uniforms are refreshed every frame from the figure's position, facing, scale and how fast it is moving.
const NJ = 6, V4 = () => new THREE.Vector4(), RIGU = {};
function rigUniforms(id, rig) {
  const key = id + (rig ? ':r' : ':n'); if (RIGU[key]) return RIGU[key];
  const J = (rig && rig.joints) || [], u = {P: [], C: [], R: [], A: []};
  for (let i = 0; i < NJ; i++) {
    const j = J[i];
    if (!j) { u.P.push(V4()); u.C.push(V4()); u.R.push(new THREE.Vector4(1, 1, 1, 1)); u.A.push(new THREE.Vector4(1, 0, 0, 0)); continue; }
    const ax = new THREE.Vector3(j[9], j[10], j[11]).normalize();
    u.P.push(new THREE.Vector4(j[0], j[1], j[2], j[12])); u.C.push(new THREE.Vector4(j[3], j[4], j[5], j[13]));
    u.R.push(new THREE.Vector4(j[6], j[7], j[8], j[14])); u.A.push(new THREE.Vector4(ax.x, ax.y, ax.z, j[15]));
  }
  const L = rig ? rig.leg : [0, 0, 0, 0], Z = rig ? rig.legZone : [0, 1, 0, 1];
  u.leg = new THREE.Vector4(...L); u.zone = new THREE.Vector4(...Z); u.yaw = rig ? rig.yaw || 0 : 0;
  return RIGU[key] = u;
}
function animate(f, root, id, rig, slither) {
  if (!f.an) {
    const r = rigUniforms(id, rig);
    f.rig = rig; f.slither = slither; f.ph = Math.random() * 6; f.mv = 0;
    f.an = {uT: {value: 0}, uA: {value: 0}, uH: {value: 1}, uMv: {value: 0}, uPh: {value: 0}, uK: {value: 0}, uYaw: {value: r.yaw},
      uO: {value: new THREE.Vector3()}, uF: {value: new THREE.Vector3(0, 0, 1)}, uS: {value: new THREE.Vector3(1, 0, 0)}, uU: {value: new THREE.Vector3(0, 1, 0)},
      uLeg: {value: r.leg}, uZone: {value: r.zone}, uJP: {value: r.P}, uJC: {value: r.C}, uJR: {value: r.R}, uJA: {value: r.A}};
  }
  root.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(m => moving(m, f.an)) : moving(o.material, f.an); });
}
const ANIM_VS = `
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vec3 rel = wp.xyz - uO;
  vec3 p = vec3(dot(rel, uS), dot(rel, uU), dot(rel, uF)) / uH, q = p;
  if (uLeg.x > 0.0) {
    float cy = cos(uYaw), sy = sin(uYaw), lat = p.x * cy - p.z * sy - uZone.z, fwd = p.x * sy + p.z * cy;
    float k = (1.0 - smoothstep(0.0, uLeg.x, p.y)) * (1.0 - smoothstep(0.75 * uZone.y, uZone.y, abs(fwd - uZone.x))) * (1.0 - smoothstep(0.75 * uZone.w, uZone.w, abs(lat)));
    float ph = uPh + mix(3.14159, 0.0, smoothstep(-0.02, 0.02, lat)) + fwd * uLeg.w;
    float sw = sin(ph) * uLeg.y * k * uMv;
    q += vec3(sy, 0.0, cy) * sw; q.y += max(0.0, cos(ph)) * uLeg.z * k * uMv;
  }
  for (int i = 0; i < ${NJ}; i++) {
    if (uJP[i].w == 0.0) continue;
    float w = 1.0 - smoothstep(0.55, 1.0, length((p - uJC[i].xyz) / uJR[i].xyz));
    if (w <= 0.0) continue;
    float a = uJP[i].w * w * sin(uPh * uJR[i].w + uJC[i].w) * (uJA[i].w > 0.5 ? uMv : 0.45 + 0.55 * uMv) * uK;
    vec3 ax = uJA[i].xyz, v = q - uJP[i].xyz; float c = cos(a), s = sin(a);
    q = uJP[i].xyz + v * c + cross(ax, v) * s + ax * dot(ax, v) * (1.0 - c);
  }
  if (uA > 0.0) { // the slither
    float h = clamp(p.y / 1.15, 0.0, 1.0), sw = (1.0 - smoothstep(0.55, 1.0, h)) * (0.35 + 0.65 * smoothstep(0.0, 0.25, h));
    q.x += sin((h * 1.6 - p.z * 0.8) * 7.5 - uT * 5.0) * uA * sw;
  }
  wp.xyz = uO + (uS * q.x + uU * q.y + uF * q.z) * uH;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;`;
function moving(m, U) {
  m = m.clone();
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `uniform float uT, uA, uH, uMv, uPh, uK, uYaw; uniform vec3 uO, uF, uS, uU; uniform vec4 uLeg, uZone, uJP[${NJ}], uJC[${NJ}], uJR[${NJ}], uJA[${NJ}];\n` +
      sh.vertexShader.replace('#include <project_vertex>', ANIM_VS);
  };
  m.customProgramCacheKey = () => 'anim';
  return m;
}
const _q = new THREE.Quaternion(), _s = new THREE.Vector3();
// a rigged model's clips (the Kraken's Blender rig: idle, attack, hit, death): idle loops on its own timing, the rest play once and ease back to idle
// Apep's venom foam, deep at the back of his jaws behind the fangs (Will, Dec 13): a little cluster of vivid green bubbles
// that swell and pop on the mouth bone, with a faint glow; it boils up just before he spits. Cheap: a dozen tiny spheres.
const FROTH_GEO = new THREE.SphereGeometry(1, 8, 6), FROTH_COLS = [0x39ff14, 0x5cff1e, 0x9dff4a, 0x1fd400, 0xc8ff8a];
function froth(f) {
  const g = new THREE.Group(), b = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(FROTH_GEO, new THREE.MeshBasicMaterial({color: FROTH_COLS[i % 5], transparent: true, opacity: .95, toneMapped: false}));
    m.userData = {r: .007 + Math.random() * .011, ph: Math.random(), sp: .7 + Math.random() * .9, p: new THREE.Vector3()};
    g.add(m); b.push(m);
  }
  const halo = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), new THREE.MeshBasicMaterial({color: 0x39ff14, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}));
  g.add(halo); f.mouthB.add(g); f.froth = {b, halo, up: 0};
}
function frothTick(f, dt) {
  const F = f.froth, up = F.up > 0 ? Math.sin(Math.min(1, F.up / .5) * Math.PI) : 0; if (F.up > 0) F.up -= dt;
  for (const m of F.b) { const u = m.userData; u.ph += dt * u.sp * (1 + 2.5 * up);
    if (u.ph >= 1) { u.ph -= 1; u.p.set((Math.random() - .5) * .05, (Math.random() - .5) * .03, (Math.random() - .5) * .04); }
    const life = u.ph, s = u.r * (1 + 1.2 * up) * Math.sin(Math.min(1, life / .85) * Math.PI * .5) * (life > .85 ? 1 - (life - .85) / .15 : 1);
    m.position.copy(u.p).multiplyScalar(1 + up); m.position.y += life * .012; m.scale.setScalar(Math.max(.0001, s)); }
  F.halo.material.opacity = .16 + .05 * Math.sin(performance.now() * .002) + .16 * up; F.halo.scale.setScalar(1 + .3 * up);   // a gentle swell (Will, Dec 13)
}
// the jewel on Bahamut's bull glows and flares now and then, as if it powers the fish (Will, Dec 13); brighter when he strikes
function jewel(f) {
  const m = c => new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});
  const core = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8), m(0xffe0ef)), halo = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 10), m(0xff3d8a));
  f.jewelB.add(core, halo); f.jewel = {core, halo, up: 0, ph: Math.random() * 6};
}
function jewelTick(f, dt) {
  const J = f.jewel; J.ph += dt; if (J.up > 0) J.up = Math.max(0, J.up - dt);
  const pulse = Math.pow(Math.max(0, Math.sin(J.ph * 1.7)), 10) + .5 * Math.pow(Math.max(0, Math.sin(J.ph * 4.3 + 1)), 16), u = Math.min(1, J.up);
  J.halo.material.opacity = .18 + .55 * pulse + .7 * u; J.halo.scale.setScalar(1 + .8 * pulse + 2.2 * u); J.core.material.opacity = .45 + .5 * Math.max(pulse, u);
}
// a few of ChatGPT's rigged moves don't suit the board, so those creatures play a calmer clip of their own in that slot (Dec 13 review):
// Garuda's taunt flies off the floor
export {CLIP_SWAP} from './pose.js';
function clipSet(f, root, clips) {
  f.mixer = new THREE.AnimationMixer(root); const by = Object.fromEntries(clips.map(c => [c.name, c]));
  const sw = CLIP_SWAP[f.cid]; if (sw) for (const k in sw) { const src = sw[k]; if (src && by[src]) { by[k] = by[src]; delete by[src]; } else if (!src) delete by[k]; }
  const named = {}; root.traverse(o => { if (o.isBone) named[o.name] = o; }); f.tents = []; f.headB = named.head || null; f.mouthB = named.mouth || null; f.jewelB = named.jewel || null;
  if (f.cid==='bahamut') mountRuby(f,root);
  if (f.jewelB) jewel(f);
  for (let k = 1; named[`tentacle_${k}_01`]; k++) { const c = []; for (let i = 1; named[`tentacle_${k}_${String(i).padStart(2, '0')}`]; i++) c.push(named[`tentacle_${k}_${String(i).padStart(2, '0')}`]); f.tents.push(c); }
  if (f.cid === 'girtablilu' && named.gateTip && named.gateJaw0 && named.gateJaw1) f.gateTips = named;
  if (!by.idle) { f.mixer.clipAction(clips[0]).play(); return; }
  f.acts = {};
  for (const n in by) { const a = f.acts[n] = f.mixer.clipAction(by[n]); if (n !== 'idle' && n !== 'walk' && !(f.cid==='simurgh' && n==='flight')) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
  // The eight-point seal reaches its target at 71% of the take. Match the
  // existing 600 ms impact without speeding up the Gallery's full-length clip.
  if(f.cid==='anzu' && named.book && named.seal)f.acts.cast?.setDuration(.84);
  f.acts.idle.time = Math.random() * by.idle.duration; f.acts.idle.play();
  // Hold the final pose through the cross-fade. If Three disables it first,
  // the rest pose bleeds through for a frame after every strike.
  f.mixer.addEventListener('finished', e => {
    if (f.dead || e.action !== f.active) return;
    f.active = null;
    e.action.fadeOut(.15);
    f.walking = false;
    restClip(f).reset().fadeIn(.15).play();
  });
}
const attacking = f => ['attack', 'attack2', 'attack3', 'attack4', 'cast', 'breath'].some(k => f.acts?.[k]?.isRunning());
// White Div and other multi-attack rigs have up to four authored swings.
function atkClip(f) {
  // Use each take once before repeating. Only the presentation uses this bag.
  if (!f.takes?.length) {
    f.takes = ['attack','attack2','attack3','attack4'].filter(n => f.acts?.[n]);
    for (let i = f.takes.length-1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i+1));
      [f.takes[i], f.takes[j]] = [f.takes[j], f.takes[i]];
    }
    if (f.takes.length > 1 && f.takes.at(-1) === f.lastTake) f.takes.unshift(f.takes.pop());
  }
  f.lastTake = f.takes.pop() || 'attack';
  return f.lastTake;
}
function playClip(f, n) {
  if((f.seaFx || f.voidFx || f.eclipse || f.tide || f.combat || f.jinn || f.cid==='whitediv' || f.cid==='anzu' || f.cid==='simurgh') && n?.startsWith('attack') && f.acts?.cast?.isRunning())return;
  const a = f.acts?.[n]; if (!a || (f.dead && n !== 'death') || ((n === 'hit' || n === 'hit2') && attacking(f))) return;
  for (const k in f.acts) if (k !== n && f.acts[k].isRunning()) f.acts[k].fadeOut(.12);
  f.active = a;
  a.reset().setEffectiveWeight(1).fadeIn(.08).play(); f.walking = false;
}
// while a rigged creature travels between cells it crawls (the Kraken's tentacles roll it along), and settles back to idle when it stops
function restClip(f) {
  return f.cid==='simurgh' && f.inBattle && f.acts.flight || f.acts.idle;
}
function walkClip(f) {
  // Simurgh hovers on the bench and beats her wings continuously in combat,
  // even when the simulator holds her over a single cell.
  if (f.cid==='simurgh' && f.acts?.flight && !f.dead) {
    const loop=restClip(f);
    if (!f.active && !loop.isRunning()) {
      (f.inBattle?f.acts.idle:f.acts.flight).fadeOut(.15);
      loop.reset().fadeIn(.15).play();
    }
    return;
  }
  if (f.pushed || !f.acts?.walk || f.dead || attacking(f) || ['hit', 'hit2', 'death'].some(k => f.acts[k]?.isRunning())) return;
  // it keeps striding through the short pause between one cell and the next, rather than flicking back to idle each step
  const travel = Math.hypot(f.g.position.x - f.to.x, f.g.position.z - f.to.z) > .04;
  // footwork (circling a foe, a sidestep, a stagger) moves the body over the cell: the legs step with it (Will, Dec 18)
  const foot = !travel && (f.footSpeed || 0) > .07, go = travel || foot; f.walkHold = travel ? .35 : foot ? .2 : Math.max(0, (f.walkHold || 0) - f.dtLast);
  const mv = go || f.walkHold > 0; if (f.walking) f.acts.walk.timeScale = stepRate(f, foot ? f.footSpeed : f.pace || 2.4, foot) ?? (foot ? Math.min(1.7, Math.max(.45, f.footSpeed / .7)) : Math.min(f.cid === 'falak' ? 1.32 : f.cid === 'mushussu' ? 1.65 : 2.6, Math.max(1.2, (f.pace || 2.4) / 1.4)));
  if (mv === !!f.walking) return;
  f.walking = mv;
  const a = f.acts.walk, b = f.acts.idle;
  (mv ? b : a).fadeOut(.15);
  if (mv) for (const name of ['watch','salute','display','taunt']) {
    const pose = f.acts[name];
    if (!pose?.isRunning()) continue;
    pose.fadeOut(.15);
    if (f.active === pose) f.active = null;
  }
  (mv ? a : b).reset().fadeIn(.15).play();
}
const sm = t => t * t * (3 - 2 * t);
// The Kraken's real tentacle reaching across the hexes: one arm straightens toward the target and stretches along its bones to touch it,
// then draws back. In a grab it also curls its tip round the catch and follows it in as the catch is hauled close (Will, Dec 13).
const _Y = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3(), _t = new THREE.Vector3(), _w = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _I = new THREE.Quaternion();
function startReach(f, tgt, grab) {
  if (!f.tents?.length || !tgt) return false;
  f.g.updateMatrixWorld(true); const sx = Math.sign(f.g.worldToLocal(tgt.g.position.clone()).x) || 1;
  const order = [f.tents[2], f.tents[3], f.tents[0], f.tents[1]].filter(c => c && c.length >= 3);  // the middle arms reach best
  const c = order.find(c => (Math.sign(f.g.worldToLocal(c[1].getWorldPosition(_p)).x) || 1) === sx) || order[0];
  if (!c) return false;
  f.reach = {c, tgt, grab, t: 0, dur: grab ? .9 : .8}; return true; // a grab is fast and violent; a strike is a windmill slap from above (Will)
}
function stepReach(f, dt) {
  const R = f.reach; R.t += dt; const p = R.t / R.dur, c = R.c;
  if (p >= 1) { c[0].scale.set(1, 1, 1); f.reach = null; return; }
  f.g.updateMatrixWorld(true);
  const b0 = c[0], par = b0.parent, base = b0.getWorldPosition(_p), T = _t.copy(R.tgt.g.position); T.y += .45 * (R.tgt.size || 1);
  const dir = T.sub(base), dist = dir.length(); dir.normalize();
  let k, curl = 0, stretch, hit = false;
  if (R.grab) { // shoot out past the catch, clamp on, curl round it and yank it in
    k = p < .18 ? 1.18 * sm(p / .18) : p < .28 ? 1.18 - .18 * sm((p - .18) / .1) : p < .8 ? 1 : 1 - sm((p - .8) / .2); stretch = k;
    curl = p < .15 ? 0 : p < .24 ? sm((p - .15) / .09) : p < .8 ? 1 : 1 - sm((p - .8) / .12);
    if (!R.hit && p >= .18) R.hit = hit = true;
  } else { // the windmill: the arm swings back and up, over the top, and slaps down on the target from above, then rises slowly
    const h = _w.set(dir.x, 0, dir.z).normalize(), at = Math.asin(Math.max(-1, Math.min(1, -dir.y)));
    let al;
    if (p < .32) al = -Math.PI / 2 - (Math.PI / 2 + .35) * sm(p / .32);                   // lift and wind back, behind and low
    else if (p < .5) { const e = (p - .32) / .18; al = -Math.PI - .35 + (Math.PI + .35 + at + .25) * e * e; } // over the top, accelerating
    else if (p < .58) al = at + .25 - .25 * sm((p - .5) / .08);                             // slap, a touch past, and settle on it
    else al = at;
    dir.copy(h).multiplyScalar(Math.cos(al)).addScaledVector(_Y, -Math.sin(al));
    k = p < .1 ? sm(p / .1) : p < .72 ? 1 : 1 - sm((p - .72) / .28);
    stretch = p < .34 ? 0 : p < .5 ? sm((p - .34) / .16) : k;
    if (!R.hit && p >= .5) R.hit = hit = true;
  }
  _qa.setFromUnitVectors(_Y, dir); par.getWorldQuaternion(_qb).invert(); _qc.copy(_qb).multiply(_qa);  // the aim, in the parent's frame
  b0.quaternion.slerp(_qc, Math.min(1, k));
  for (let i = 1; i < c.length; i++) { c[i].quaternion.slerp(_I, Math.min(1, k)); if (curl && i >= c.length - 2) c[i].quaternion.multiply(_qa.setFromAxisAngle(_w.set(1, 0, 0), .95 * curl)); }
  let len = 0; for (let i = 1; i < c.length; i++) len += c[i].position.length(); len += c[c.length - 1].position.length() * .8;
  par.getWorldScale(_w); const sy = Math.max(1, dist * .97 / (len * _w.y)), s = 1 + (sy - 1) * stretch, th = 1 / Math.pow(s, .3);
  b0.scale.set(th, s, th);
  return hit;
} // smoothstep: every move starts and stops gently
// Formation fights: ease out to the foe, hold for the blow, ease back. The simulation keeps the champion on its home cell.
function sortieTo(f, dt) {
  const S = f.sortie; S.t += dt;
  const tgt = S.b.g.position, home = f.to;
  if (!S.dest || S.t <= S.go) { // track the foe while closing; stop a body-length short (ranged: at their range)
    const d = tgt.clone().sub(home).setY(0), L = d.length(), stop = S.range > 1 ? Math.min(L, S.range * .95) : Math.min(L, .78);
    S.dest = home.clone().addScaledVector(d.normalize(), Math.max(0, L - stop));
  }
  const back = S.t - S.go - S.hold, k = S.t < S.go ? sm(S.t / S.go) : back < 0 ? 1 : 1 - sm(back / S.go);
  if (back >= S.go) { f.sortie = null; return; }
  S.lift = S.hop && S.t < S.go ? Math.sin(Math.PI * S.t / S.go) * (.5 + .25 * S.go / .14) : 0; // a half-winged champion bounds over the front row
  f.to = home.clone().lerp(S.dest, k);
}
function aim(f, T, dt, still) {
  const U = f.an, x = f.g.position.x, z = f.g.position.z;
  const v = f.px === undefined ? 0 : Math.hypot(x - f.px, z - f.pz) / Math.max(dt, 1e-3); f.px = x; f.pz = z;
  f.mv += (Math.min(1, v / 1.2 + (f.lunge > 0 ? .5 : 0)) - f.mv) * Math.min(1, dt * 5);
  f.ph += dt * (f.rig ? f.rig.spd : 5) * (.55 + .45 * f.mv);
  f.body.updateWorldMatrix(true, false); f.body.getWorldPosition(U.uO.value); f.body.getWorldQuaternion(_q); f.body.getWorldScale(_s);
  U.uF.value.set(0, 0, 1).applyQuaternion(_q); U.uS.value.set(1, 0, 0).applyQuaternion(_q); U.uU.value.set(0, 1, 0).applyQuaternion(_q);
  const on = !(still || f.dead);
  U.uH.value = _s.x; U.uT.value = T; U.uPh.value = f.ph; U.uMv.value = on ? f.mv : 0; U.uK.value = on && f.rig ? 1 : 0;
  U.uA.value = on && f.slither ? .05 * (.3 + .7 * f.mv) : 0; // a faint ripple at rest, a fuller one on the move
}

// The health bar (0) and mana bar (1) over a champion. They glide to their new length, and the page is only touched when
// one has visibly moved. A scale leaves the page's layout alone, where a width had it worked out again in every frame.
function fillBar(f, i, want, dt) {
  const bars = f.bars ||= ['.hp i', '.mp i'].map(at => ({el: f.el.querySelector(at), now: null, drawn: null})), b = bars[i];
  want = Math.max(0, Math.min(1, want || 0));
  b.now = dt === undefined || b.now === null || Math.abs(want - b.now) < .004 ? want : b.now + (want - b.now) * Math.min(1, dt * 18);
  const drawn = Math.round(b.now * 200) / 200;
  if (drawn !== b.drawn) b.el.style.transform = `scaleX(${b.drawn = drawn})`;
}
function markTag(f, name, on) {
  const marks = f.marks ||= {};
  if (marks[name] !== on) f.el.classList.toggle(name, marks[name] = on);
}

export class Board {
  constructor(canvas, overlay, opts = {}) {
    this.cv = canvas; this.ov = overlay; this.base = opts.base || ''; // base: where models/ sits, for a page in another folder
    const quality=graphics();
    this.lite=quality.lite;
    this.R = new THREE.WebGLRenderer({canvas, antialias: !quality.lite, alpha: false, powerPreference: 'high-performance'});
    this.topQuality = quality.ratio;
    this.R.setPixelRatio(this.ratioTop());
    this.watchContext(canvas);
    // three.js reads every shader's info log after linking by default, which makes the browser finish each compile
    // on the spot and stalls the frame. Only check while debugging (?shaders=check).
    this.R.debug.checkShaderErrors = typeof location !== 'undefined' && /[?&]shaders=check/.test(location.search);
    this.R.shadowMap.enabled = true; this.R.shadowMap.type = THREE.PCFSoftShadowMap;
    shadowSolids(this.R, () => this.understudy ? [this.understudy] : this.standing());
    this.R.outputColorSpace = THREE.SRGBColorSpace; this.R.toneMapping = THREE.ACESFilmicToneMapping; this.R.toneMappingExposure = 1.05;
    this.S = new THREE.Scene(); this.S.background = new THREE.Color(0x07060a); this.S.fog = new THREE.Fog(0x07060a, 16, 30);
    this.S.onBeforeRender = (_, __, camera) => this.stage(camera);
    this.C = new THREE.PerspectiveCamera(38, 1, .1, 80);
    this.still = reducedMotion(); this.figs = new Map(); this.fx = []; this.models = {}; this.loader = sharePictures(new GLTFLoader()); if (this.base) this.loader.setPath(this.base); this.clock = new THREE.Clock();
    this.finishers = createFinishers(this);
    this.onLand = f => dust(this, f); // a flier touching down to strike kicks up dust
    this.ray = new THREE.Raycaster(); this.tiles = []; this.benchTiles = [];
    this.light(); this.floor();
    // Embedded boards open directly into a region. Don't request the hall's
    // eight podium models and textures just to hide them on the first frame.
    if (!opts.deferArena) this.setArena('hall');
    const loop = () => { requestAnimationFrame(loop); this.frame(); }; loop();
  }
  light() {
    this.hemi = new THREE.HemisphereLight(0xffe7c2, 0x1a1420, .9); this.S.add(this.hemi);
    const k = this.sun = new THREE.DirectionalLight(0xffe2b0, 2.2); k.position.set(-4, 10, 6); k.castShadow = true;
    const {shadow}=graphics(); k.shadow.mapSize.set(shadow,shadow); Object.assign(k.shadow.camera, {left: -8, right: 8, top: 8, bottom: -8}); k.shadow.normalBias = .018; k.shadow.bias = -.00048; this.S.add(k);
    const rim = new THREE.DirectionalLight(0x9ad7ff, 1.18); rim.position.set(5, 4, -8); this.S.add(rim);
    const fill = new THREE.DirectionalLight(0xfff2d8, .56);
    fill.position.set(2, 3, 6); this.S.add(fill);
    // the corner lights and everything round the floor come with the setting (arena.js)
  }
  floor() {
    const dais = new THREE.Mesh(new THREE.BoxGeometry(COLS + 1, .35, ROWS + 1.3), new THREE.MeshStandardMaterial({color: 0x2a2228, roughness: .9}));
    dais.position.y = -.2; dais.receiveShadow = true; this.S.add(dais); this.dais = dais;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({color: 0x100c12, roughness: 1})); ground.rotation.x = -Math.PI / 2; ground.position.y = -.38; ground.receiveShadow = true; this.S.add(ground); this.disc = ground;
    const tg = new THREE.BoxGeometry(.966, .08, .966), map = this.defaultTile = paving();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const mine = r >= HALF, light = (r + c) % 2 === 0;
      const m = new THREE.MeshStandardMaterial({map, color: mine ? (light ? 0x95aeb1 : 0x819a9f) : (light ? 0xb29b90 : 0x9c8b84), roughness: .76, metalness: .08});
      const t = new THREE.Mesh(tg, m); t.position.copy(cellPos(c, r)); t.position.y = 0; t.receiveShadow = true; t.userData = {zone: 'board', c, r, base: m.color.clone(), original:m.color.clone()}; this.S.add(t); this.tiles.push(t);
    }
    const brass = this.floorTrim = new THREE.MeshStandardMaterial({color: 0xdca858, metalness:.34, roughness:.54});
    for (const side of [-1,1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(.052,.04,ROWS+.42), brass);
      edge.position.set(side*(COLS/2+.15),-.003,0); this.S.add(edge);
      const end = new THREE.Mesh(new THREE.BoxGeometry(COLS+.35,.04,.052), brass);
      end.position.set(0,-.003,side*(ROWS/2+.18)); this.S.add(end);
    }
    const line = this.midline = new THREE.Mesh(new THREE.BoxGeometry(COLS + .6, .1, .06), new THREE.MeshBasicMaterial({color: GOLD})); line.position.set(0, .02, 0); this.S.add(line);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(BENCH + .4, .2, 1.1), new THREE.MeshStandardMaterial({color: 0x3a2c22, roughness: .8})); bench.position.set(0, -.1, ROWS / 2 + 1.35); bench.receiveShadow = true; this.S.add(bench);
    for (let i = 0; i < BENCH; i++) { const m = new THREE.MeshStandardMaterial({color: 0x5a4636, roughness: .7}); const t = new THREE.Mesh(new THREE.CylinderGeometry(.4, .42, .06, 20), m); t.position.copy(benchPos(i)); t.position.y = .03; t.userData = {zone: 'bench', i, base: m.color.clone()}; this.S.add(t); this.benchTiles.push(t); }
  }
  // ------------------------------------------------------------------ the setting round the floor
  // Only two courts exist: Sapphire Nocturne (built here) and The Sundering (passed in as custom).
  setArena(mode, theme = null, custom = null) {
    // Will (Dec 17): every court is Sapphire or The Sundering; the old regional arenas never show.
    theme = custom ? 'sundering' : 'sapphire-night';
    if ((this.arenaMode === mode || theme === 'sapphire-night') && this.arenaTheme === theme) { this.arenaMode = mode; return; } // one Sapphire court serves every region
    this.endBattleLight();
    this.arenaMode = mode; this.arenaTheme = theme; this.arenaTime = 0;
    this.gardenLight = null;
    if (this.arena) {
      const old = this.arena;
      if (old.nocturne) {
        this.midline.visible = true;
        for(const f of this.figs.values())this.tintPlinth(f,false);
        this.sun.shadow.intensity = 1;
        this.midline.scale.z = 1;
        for (const tile of this.tiles) tile.scale.x = tile.scale.z = 1;
      }
      this.S.remove(old.root);
      // Custom arenas own their detached tile/dais maps as well as scenery.
      if (old.dispose) old.dispose();
      else disposeArenaAssets(old.root, [old.daisMap, this.daisMap], [this.defaultTile, this.enamel]);
    }
    this.daisMap = null;
    const a = this.arena = custom ? custom(this) : buildSapphireArena({lite:graphics().lite, still:this.still, base:this.base});
    const A = a.A; this.S.add(a.root);
    for (const t of this.tiles) {
      const {r,c,base,original} = t.userData;
      t.material.map = a.tileMap || this.defaultTile;
      if (a.tileColors) base.set(a.tileColors[(r >= HALF ? 0 : 2) + ((r+c)%2)]);
      else base.copy(original);
      t.material.color.copy(base);
      t.material.roughness = a.tileRoughness ?? .76;
      t.material.metalness = a.tileMetalness ?? .08;
      t.material.needsUpdate = true;
    }
    this.floorTrim.color.set(theme ? 0x9db8cd : 0xdca858);
    this.midline.material.color.set(theme ? 0xbacbd9 : GOLD);
    this.S.background = new THREE.Color(A.fog[0]); this.S.fog = new THREE.Fog(A.fog[0], A.fog[1], A.fog[2]);
    this.hemi.color.set(A.hemi[0]); this.hemi.groundColor.set(A.hemi[1]); this.hemi.intensity = A.hemi[2];
    this.sun.color.set(A.sun[0]); this.sun.intensity = A.sun[1]; this.sun.position.set(A.sun[2], A.sun[3], A.sun[4]);
    this.R.toneMappingExposure = A.exposure;
    const dm = this.dais.material;
    dm.map = this.daisMap = a.daisMap || null; dm.color.set(A.dais); dm.needsUpdate = true;
    this.disc.visible = !A.ground;
    this.intro = null;
    this.podiums(false);
    a.setPhase?.(this.arenaPhase || 'preview');
    // A night court's battle lamps join the scene now, not at the first blow: adding a light later
    // makes the renderer rebuild every champion and court shader in one frame (a 1-2 s freeze mid-fight).
    if (a.nocturne && !this.still && !this.battleLight) this.battleLight = nocturneEffects(this.S, graphics().lite);
    counselLamps(this); // the philosophers' two lamps too, dark until someone is seated
    this.rehearseEffects();
    a.lighting?.(this,0);
    a.update(0,this.gardenLight?.(0) || 0); // visible water and fire even with reduced motion
  }
  // Share Sapphire's landscape and GPU textures. Recolour the actual
  // pickable meshes, preserving their base colours for placement hints.
  nocturne(enabled) {
    const active = !!(enabled && this.arenaTheme === 'sapphire-night');
    if (this.arena.nocturne === active || (!active && !this.arena.nocturne)) return;
    if(!active)this.endBattleLight();
    else if(!this.still)this.battleLight=nocturneEffects(this.S,graphics().lite);
    this.arena.nocturne = active;
    this.arena.setNocturne(active);
    for(const f of this.figs.values())this.tintPlinth(f,active);
    const palette = active ? [0x637ea5,0x506990,0x766c8a,0x625d7c] : this.arena.tileColors;
    for (const tile of this.tiles) {
      const {r,c,base} = tile.userData;
      base.set(palette[(r >= HALF ? 0 : 2) + ((r+c)%2)]);
      tile.material.color.copy(base);
      tile.scale.x = tile.scale.z = active ? 1.021 : 1;
    }
    this.R.toneMappingExposure = active ? .96 : this.arena.A.exposure;
    this.S.fog.near = active ? 17 : this.arena.A.fog[1];
    this.S.fog.far = active ? 66 : this.arena.A.fog[2];
    this.S.fog.color.set(active ? 0x344977 : this.arena.A.fog[0]);
    this.dais.material.color.set(active ? 0x39486b : this.arena.A.dais);
    this.sun.shadow.intensity = active ? .52 : 1;
    this.midline.visible = !active;
    this.midline.material.color.set(active ? 0x8b91ab : 0xbacbd9);
  }
  setArenaPhase(phase) {
    if (this.arenaPhase === phase) return;
    this.arenaPhase = phase;
    this.arena?.setPhase?.(phase);
    const time = this.arenaTime ?? 0;
    this.arena?.lighting?.(this,time);
    this.arena?.update(time,this.gardenLight?.(time) || 0);
  }
  // ------------------------------------------------------------------ the starting screen's podiums
  // Meshy champions on stone podiums behind the floor while the picker is up, turning slowly (Will, Dec 13)
  podiums(on) {
    if (!on) { if (this.pods) this.pods.visible = false; return; }
    if (this.pods) { this.pods.visible = true; return; }
    const g = this.pods = new THREE.Group(); this.S.add(g); this.podTurn = []; this.podMix = [];
    const stone = new THREE.MeshStandardMaterial({color: 0x4a4048, roughness: .85}), band = new THREE.MeshStandardMaterial({color: GOLD, roughness: .35, metalness: .7});
    PODIUMS.forEach(([id, x, z, s], i) => {
      const p = new THREE.Group(); p.position.set(x, -.38, z); g.add(p);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.95, 1.05, .5, 32), stone); base.position.y = .25;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(.82, .9, .4, 32), stone); top.position.y = .7;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(.84, .84, .07, 32), band); ring.position.y = .92;
      for (const m of [base, top, ring]) { m.castShadow = m.receiveShadow = true; p.add(m); }
      if (id === 'kraken') p.add(krakenPool()); // water welling out from under him and spilling off the podium (Will, Dec 13)
      const lamp = new THREE.SpotLight(0xffe2b0, 18, 9, .5, .6, 1.4); lamp.position.set(0, 5.5, 1.6); lamp.target = p; p.add(lamp);
      const spin = new THREE.Group(); spin.position.y = .95; spin.scale.setScalar(s); spin.rotation.y = i * .7; p.add(spin); this.podTurn.push(spin); if (id === 'kraken') spin.add(krakenDrips()); // and running down his arms into it
      this.loadModel(id, m => { const c = skinClone(m.scene); c.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); spin.add(c); if (m.clips?.length) { const f = {}; clipSet(f, c, m.clips); this.podMix.push(f.mixer); } });
    });
  }
  // a creature's fitted model, loaded once and shared with the figures
  // everyone with a sculpted model on show: the champions and the two seated philosophers
  // three.js calls this once everything is in its place for a frame, just before it decides what to draw.
  stage(camera = this.C) {
    if (this.understudy || !this.figs) return;
    // Saga's courts bring their own floor and keep the squares only as hints, so most of the 56 are fully clear.
    (this.squares ||= createSquares(this)).gather();
    // the court's solid belongs to one court in one light; the night dress adds its own stonework
    if (this.arena && (this.solidOf !== this.arena || this.solidNight !== !!this.arena.nocturne)) {
      this.solid?.remove(); this.solidOf = this.arena; this.solidNight = !!this.arena.nocturne;
      this.solid = this.arena.root ? courtSolid(this.arena.root) : null;
    }
    if (this.figs.size && !this.plinths) this.plinths = createPlinths(this);
    this.plinths?.gather(this.figs.values());
    gatherJoined(this.figs.values());
    this.rankTrim?.gather(this.figs.values(), camera);
  }
  *standing() { if (this.figs) yield* this.figs.values(); for (const h of [this, this.rival]) if (h?.sitter && h.terrace?.visible) { yield h.sitter; if (h.desk) yield h.desk; } }
  seat(id) { seat(this,id); }
  seatRival(id) { seatRival(this,id); }
  loadModel(id, cb) {
    const m = this.models[id];
    if (m && m.state === 'ok') return cb(m);
    if (!m) { this.model(id, {podium: cb}); return; }
    if (m.state === 'loading') m.wait.push({podium: cb});
  }
  resize(w, h) {
    this.spanNow = null;
    this.R.setSize(w, h, false); this.C.aspect = w / h;
    // fit the floor and bench: wider screens look from further back and lower, phones from above
    const need = 9.2, tall = h > w;
    const vfov = THREE.MathUtils.degToRad(this.C.fov), hfov = 2 * Math.atan(Math.tan(vfov / 2) * this.C.aspect);
    const dist = Math.max(need / 2 / Math.tan(hfov / 2), ((tall ? 11.5 : 10) / 2 + (ROWS - 6) / 2 * (tall ? 1 : .5)) / Math.tan(vfov / 2)) * 1.02;
    const ang = tall ? .98 : .86;
    this.home = new THREE.Vector3(0, Math.sin(ang) * dist, Math.cos(ang) * dist + 1.2); this.look = new THREE.Vector3(0, 0, 1.1);
    if (this.intro == null) { this.C.position.copy(this.home); this.C.lookAt(this.look); } this.C.updateProjectionMatrix();
  }
  // the creature nearest a tap, for the fight's stat card (Will, Dec 13)
  figAt(x, y) {
    const rect = this.cv.getBoundingClientRect(); let best = null, bd = 60;
    for (const f of this.figs.values()) { if (!f.unit || !f.g.visible) continue; const p=airPoint(f,undefined,.6/f.size).project(this.C); const d = Math.hypot((p.x + 1) / 2 * rect.width + rect.left - x, (1 - p.y) / 2 * rect.height + rect.top - y); if (d < bd) { bd = d; best = f; } }
    return best;
  }
  pick(x, y) {
    const rect = this.cv.getBoundingClientRect(), v = new THREE.Vector2((x - rect.left) / rect.width * 2 - 1, -(y - rect.top) / rect.height * 2 + 1);
    this.ray.setFromCamera(v, this.C);
    const hits = this.ray.intersectObjects([...this.tiles, ...this.benchTiles], false);
    if (hits.length) return hits[0].object.userData;
    // a tap on a creature's body: find the nearest figure on screen
    let best = null, bd = 40;
    for (const f of this.figs.values()) { const p=airPoint(f,undefined,.6/f.size).project(this.C); const sx = (p.x + 1) / 2 * rect.width + rect.left, sy = (1 - p.y) / 2 * rect.height + rect.top; const d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = f; } }
    return best ? best.slot : null;
  }
  highlight(fn) { for (const t of [...this.tiles, ...this.benchTiles]) { const h = fn(t.userData); t.material.color.copy(t.userData.base); if (h === 'sel') t.material.color.lerp(new THREE.Color(GOLD), .55); else if (h === 'ok') t.material.color.lerp(new THREE.Color(YOU), .25); } }

  // ------------------------------------------------------------------ figures
  // list: [{key, cid, star, side, zone:'board'|'bench', c, r, i}] — figures not in the list are removed
  sync(list, battle) {
    if((this.algolCues?.size || this.algolPending) && (battle || this.comparing))cancelUnmask(this);
    if (this.battle && this.battle !== battle) {
      for(const f of this.figs.values())if(f.nasLink)releaseNasnas(f);
      for(const old of this.figs.values()){land(old);old.tide?.cancel();old.eclipse?.cancel();old.voidFx?.cancel();old.seaFx?.cancel()}
      this.battleLight?.reset();
      this.pendingFX = [];
      this.shake = 0; this.pull = null; // the lean towards the last blow ends with its fight
      for (const e of this.fx) this.release(e);
      this.fx.length=0;
    }
    if(battle && !this.battle)this.battleLight?.reset();
    this.battle = battle || null;
    const keep = new Set(list.map(u => u.key));
    for (const [k, f] of this.figs) if (!keep.has(k)) { this.dropFigure(f); this.figs.delete(k); }
    for (const u of list) {
      let f = this.figs.get(u.key);
      const echo=u.cid==='nasnas' && !!u.unit?.clone;
      if (!f || !!f.nasEcho !== echo || f.cid !== u.cid || f.star !== u.star || (f.big || 0) !== (u.big || 0) || !!f.plat !== !!u.plat || !!f.shade !== !!u.shade || f.side !== u.side || f.night !== !!this.arena?.nocturne) { if (f) { this.dropFigure(f); } f = this.figure(u); f.nasEcho=echo; this.figs.set(u.key, f); this.model(u.cid, f); }
      // Warm only the matching echo when its owner actually enters a fight.
      if(battle && u.cid==='nasnas' && !echo && !this.models[nightForm(u.cid,u.star).echoKey]){
        this.model(u.cid,{star:u.star,night:f.night,nasEcho:true,podium:()=>{}});
      }
      if (battle && f.inBattle && f.unit === u.unit && f.dead) continue;
      f.slot = u.zone === 'bench' ? {zone: 'bench', i: u.i} : {zone: 'board', c: u.c, r: u.r};
      f.to = u.zone === 'bench' ? benchPos(u.i) : cellPos(u.c, u.r); if (!battle || f.unit !== u.unit) resetSignature(f); f.unit = u.unit || null; f.dead = false; f.g.visible = true; f.fade = 1;
      if (!f.rankAura && u.star > 1) this.rankPodium(f); // power returns after a combat death/reset
      // Face the player in formation view. Combat turns the same model toward its target.
      if (!battle || f.yaw == null || !f.inBattle) {
        const turn = !battle && this.arena?.nocturne ? (3 - u.c) * .15 : 0;
        f.g.rotation.y = f.yaw = battle && u.side === 'A' ? Math.PI : turn || 0;
      }
      if (!f.inBattle) f.g.position.copy(f.to);
      this.homeMark(f, null); // advance and hold (Dec 18): champions leave their starting cell for good, so no ring is left behind
      f.inBattle = !!battle; f.el.classList.toggle('bench', u.zone === 'bench');
      if (!battle) { f.g.position.copy(f.to); fillBar(f, 0, 1); fillBar(f, 1, 0); }
    }
  }
  // the plinths' carvings (Will, Dec 13: more arcane): a ring of wedge-cut glyphs and circles on the top, a band of them round the side,
  // inlaid in old gold that glows faintly and slowly pulses like embers. Drawn once on canvases and shared by every plinth.
  glyphs() {
    if (this.gly) return this.gly;
    const rnd = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(7), gold = 'rgba(255,196,110,';
    const wedge = (g, x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-s * .5, -s * .35); g.lineTo(s * .5, 0); g.lineTo(-s * .5, s * .35); g.closePath(); g.fill(); g.restore(); };
    const top = document.createElement('canvas'); top.width = top.height = 256; let g = top.getContext('2d'); g.translate(128, 128);
    g.strokeStyle = gold + '.9)'; g.lineWidth = 3; for (const r of [122, 100, 58]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = gold + '.95)';
    for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, n = 1 + Math.floor(rnd() * 3); for (let j = 0; j < n; j++) wedge(g, Math.cos(a) * (106 + j * 5), Math.sin(a) * (106 + j * 5), a + (rnd() < .5 ? 0 : Math.PI / 2), 9); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.save(); g.rotate(a); g.fillRect(-1.5, -96, 3, 34); wedge(g, 0, -80, Math.PI / 2, 12); g.restore(); }
    const side = document.createElement('canvas'); side.width = 512; side.height = 32; g = side.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 32); g.fillStyle = gold + '1)';
    for (let x = 6; x < 506; x += 14) { const n = 1 + Math.floor(rnd() * 3); for (let j = 0; j < n; j++) wedge(g, x, 9 + j * 7, rnd() < .7 ? 0 : Math.PI / 2, 8); if (rnd() < .3) g.fillRect(x + 6, 4, 2, 24); }
    const tt = new THREE.CanvasTexture(top), st = new THREE.CanvasTexture(side); tt.colorSpace = st.colorSpace = THREE.SRGBColorSpace; st.wrapS = THREE.RepeatWrapping;
    const topMat = new THREE.MeshStandardMaterial({color: 0x6e5f4b, map: tt, emissive: 0xff8a2a, emissiveMap: tt, emissiveIntensity: .5, roughness: .9, transparent: true, depthWrite: false});
    const sideMat = c => new THREE.MeshStandardMaterial({color: c, emissive: 0xffa040, emissiveMap: st, emissiveIntensity: .5, roughness: .85, flatShading: true});
    return this.gly = {top: topMat, A: sideMat(0x2d5ea8), B: sideMat(0xa8322a)};
  }
  figure(u) {
    const d = byId[u.cid], g = new THREE.Group(), size = figureSize(u.cid,u.star)*(u.big?BOSS_SIZE:1);
    // an old carved stone plinth (Will: historic, not a glowing portal): the side painted in the team's colour, lapis blue or oxblood red
    const {parts, team} = plinth(this.glyphs(), {side: u.side, cost: eyeColour(d)});
    const body = new THREE.Group(); body.position.y = .1; body.scale.setScalar(size); g.add(body);
    if (fullRoster && !RIGGED.has(d.id)) body.add(buildFigure(d) || placeholder(d));
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.add(...parts);
    this.S.add(g);
    const el = document.createElement('div'); el.className = 'tag ' + (u.side === 'A' ? 'you' : 'them') + (u.big ? ' giant' : '');
    el.innerHTML = `<div class="st">${'★'.repeat(u.star + (u.plat ? 1 : 0))}</div><div class="hp"><i></i></div><div class="mp"><i></i></div>`;
    this.ov.appendChild(el);
    const f = {key: u.key, cid: u.cid, star: u.star, plat: !!u.plat, shade: !!u.shade, big: u.big, side: u.side, g, body, el, size, bob: Math.random() * 6, lunge: 0, knock: 0, fade: 1};
    f.night=!!this.arena?.nocturne;
    // Until its 3D model arrives, the champion stands on its plinth as its painted cut-out, so the board is never empty.
    if (!body.children.length && typeof Image !== 'undefined') try {
      const tex = this.standIns?.[u.cid] || ((this.standIns ||= {})[u.cid] = new THREE.TextureLoader().load(this.base + 'art/' + u.cid + '.webp', t => { t.colorSpace = THREE.SRGBColorSpace; }, undefined, () => {}));
      const stand = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false}));
      stand.scale.set(1.05 * size, 1.05 * size, 1); stand.position.y = .1 + .52 * size; stand.center.set(.5, .5);
      g.add(stand); f.stand = stand;
    } catch { /* a stand-in is optional */ }
    f.plinth=parts; f.teamCol=team;
    f.foot=parts[0].material; f.cap=parts[3].material;
    if(this.arena?.nocturne)this.tintPlinth(f,true);
    this.rankPodium(f);
    return f;
  }
  // Formation fights: a faint ring stays on each champion's own cell while it steps out, so the shape of both lines stays visible.
  homeMark(f, at) {
    if (!at) { if (f.homeMk) { this.S.remove(f.homeMk); f.homeMk.geometry.dispose(); f.homeMk.material.dispose(); f.homeMk = null; } return; }
    if (!f.homeMk) {
      f.homeMk = new THREE.Mesh(new THREE.RingGeometry(.39, .43, 48), new THREE.MeshBasicMaterial({color: f.teamCol, transparent: true, opacity: .35, toneMapped: false, depthWrite: false, side: THREE.DoubleSide}));
      f.homeMk.rotation.x = -Math.PI / 2; f.homeMk.renderOrder = 1; this.S.add(f.homeMk);
    }
    f.homeMk.position.copy(at).setY(.044);
  }
  tintPlinth(f,night) {
    f.foot.color.set(night?0x584123:0x7a6a55);
    f.foot.metalness=night?.46:0; f.foot.roughness=night?.46:.95;
    f.cap.color.set(night?(f.side==='A'?0x27365a:0x522335):0x8c7b63);
    f.cap.metalness=night?.23:0; f.cap.roughness=night?.76:.90;
  }
  rankPodium(f) {
    f.rankAura?.dispose();
    f.rankAura = f.dead ? null : createRankPodium({root:f.g, star:f.star, cid:f.cid, lite:graphics().lite, still:this.still, seed:f.key, together:true});
    if (f.rankAura && !this.rankTrim) this.warm((this.rankTrim = createPodiums(this)).group);
  }
  dropFigure(f){
    dropWind(this,f); if (this.aim?.f === f) this.aim = null;
    land(f); f.skyFire?.dispose(); f.jinn?.dispose(); f.tide?.dispose(); f.eclipse?.dispose(); f.voidFx?.dispose(); f.seaFx?.dispose();
    if(f.unmasked)cancelUnmask(this,f);
    if(f.cid==='nasnas')releaseNasnas(f);
    f.combat?.dispose();f.performance?.dispose(); f.coating?.dispose(); f.platinum?.dispose(); part(f); shed(f);
    removeFourthAura(f); f.rankAura?.dispose();
    // The carved top and painted band share the court's glyph materials, and every plinth the same shapes.
    for(const child of f.plinth||[]){
      if(!Object.values(this.gly||{}).includes(child.material))child.material.dispose();
    }
    if (f.stand) f.stand.material.dispose();
    f.g.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); // each copy has its own bones on the graphics card
    this.homeMark(f, null); this.S.remove(f.g); f.el.remove();
  }
  trackPromotions(me){
    trackAlgol(this,me,graphics().lite);
  }
  promote(f){
    const algol=f.cid==='ghoul' && f.star===3;
    if((!f.night && !algol) || this.still || this.battle || this.figs.get(f.key)!==f)return;
    if(!f.body.children.length){f.reveal=true;return}
    f.reveal=false;
    if(algol && f.acts?.unmask)return startUnmask(this,f,graphics().lite);
    if(!f.night)return;
    const gold=f.star===3;
    this.battleLight?.add('field',gold?'coronation':'ascend',f.g.position,gold?1.52:1.18,
      gold?0xffc261:0x9edaff,gold?1.12:.88,f);
  }
  // Load just the visible ranks. Shared ranks reuse the same cache in both arenas.
  model(id, f, fallback = false) {
    const classic=rankForm(id,f.star);
    const form = fallback ? classic?.finish?.firstBlood && rankForm(id,1)
      : f.night?nightForm(id,f.star):classic?.finish && classic;
    const key = fallback ? id : ((f.nasEcho && form?.echoKey) || form?.key || rankForm(id, f.star)?.key || id);
    f.modelKey = key;
    let m = this.models[key];
    if (m?.job && !f.preload) this.promoteLoad(m.job); // a warmed model is now wanted on the board: load it next
    if (!m) {
      m = this.models[key] = {state: 'loading', wait: []};
      this.queueLoad(m, modelFile(key), !!f.preload, gl => {
        m.kit = gl.kit; // what to free when nobody needs this model any more (shared-pictures.js)
        const sc = prepareModel(id, gl, form);
        if(form?.id==='jormungandr')this.R.localClippingEnabled=true;
        if(form?.finish?.jinn){
          // Split the continuous water and fire tracks once per cached rank.
          m.jinn=prepareJinn(sc,form,gl.animations);
        }else if(form?.finish?.firstBlood){
          finishRank(sc,form);
          placeFirstBlood(sc,form,form.scale/figureSize(id,form.star));
          if(id==='jormungandr'){
            const surface=[new THREE.Plane(new THREE.Vector3(0,1,0),-.053)];
            sc.traverse(o=>{if(o.isMesh){o.material.clippingPlanes=surface;o.material.clipShadows=true}});
          }
        }else if(form?.id==='ghoul'){
          // Use one physical scale per rank, independent of the halo and plinth.
          finishRank(sc,form);
          const k=form.scale/figureSize(id,form.star);
          sc.position.set(0,-new THREE.Box3().setFromObject(sc).min.y*k,0);
          sc.scale.setScalar(k);
        }else if(form?.id==='nasnas'){
          const k=form.scale/figureSize(id,form.star);
          sc.scale.setScalar(k);
          sc.position.set(0,.95175*k,0);
          sc.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
        }else if(form?.id==='fafnir'){
          // The tail changes the bounds with rank. Anchor the feet instead,
          // compensating for the cost and star scale on the figure's body.
          const k=form.scale/figureSize(id,form.star);
          sc.position.set(0,.955*k,0);
          sc.scale.setScalar(k);
        }else{
          if(form)finishRank(sc,form);
          if (id === 'girtablilu') sunMetal(sc, fallback ? 1 : f.star);
          if (id.startsWith('ph-')) closeHand(sc, id.slice(3)); // round the wand
          const box = new THREE.Box3().setFromObject(sc), sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
          // Upright champions stand 1.15 tall. Long, low beasts (rhinos, serpents, great birds) were held to the same
          // box and came out small; they may now stretch to 1.7 along the floor before their height is capped.
          const fit = id.startsWith('ph-') ? Math.max(sz.y, sz.x * .75, sz.z * .75) : Math.max(sz.y, Math.max(sz.x, sz.z) * 1.15 / 1.7);
          const k = 1.15 * (form?.scale || 1) * (MODEL_SCALE[id] || (id.startsWith('ph-') ? .82 : 1)) / fit;
          sc.position.set(-ctr.x * k, -box.min.y * k, -ctr.z * k); sc.scale.setScalar(k);
          if(id==='grootslang')sc.position.z-=.24; // it stands on its coil: that belongs on the tile, not the middle of its long tail
          if(['kusarikku','manticore','lamassu'].includes(form?.id))sc.position.z=0;
          if(form?.finish?.sky){
            // A long asymmetric tail mustn't move the feet off their tile.
            sc.position.x=sc.position.z=0;
            if(id==='huma')sc.position.y+=.105;
          }
        }
        const wrap = new THREE.Group(); wrap.add(sc);
        if(!m.jinn && !form?.finish?.firstBlood){
          if(!form || !['roc','huma','simurgh','nasnas','zahhak','pazuzu','peri','kusarikku','manticore','lamassu','fafnir'].includes(id))deepEyes(id, wrap);
          flameIt(id, wrap);
        }
        // Build the model's shaders before it is shown (in parallel where the browser allows), so a champion
        // arriving on the board doesn't freeze the frame while 10-30 programs compile.
        // Its special's effects are built with it: compiled once here, kept, and never drawn (shader-keeper.js).
        if(f.nasEcho && form?.echoKey===key)veilRim(wrap);
        m.rehearsal=castRehearsal(form,this.lite) || (form?.id==='nasnas' ? splitRehearsal(this.lite) : null);
        m.casts = o => m.jinn ? jinnShadow(o.material) : !((id==='peri'||form?.finish?.firstBlood) && o.material?.transparent);
        const ready = detail => { m.detail = detail; m.scene = wrap; m.clips = id==='whitediv' ? divBattleClips(gl.animations) : m.jinn?.actions ?? gl.animations; };
        const show = () => { m.state = 'ok'; m.wait.forEach(w => w.podium ? w.podium(m) : this.swap(w)); m.wait = []; };
        const built = Promise.all([this.warm(wrap), m.rehearsal && this.warm(m.rehearsal), this.R.compileAsync && lighten(wrap, m.casts, id.startsWith('ph-')).catch(() => null)]);
        // then a dress rehearsal out of sight, so its first real entrance doesn't stall the picture (backstage.js)
        if (this.R.compileAsync) built.then(([,, detail]) => { ready(detail);
          return (this.backstage ||= createBackstage(this)).rehearse({m, key, cid: id, star: f.star || 1, night: !!f.night, whole: !!byId[id] && !f.nasEcho, echo: !!f.nasEcho});
        }).then(show);
        else built.then(() => { ready(null); show(); });
      }, () => {
        m.state = 'none';
        if (key !== id) for (const w of m.wait) {
          if (w.podium || this.figs.get(w.key) === w) this.model(id, w, true);
        }
        m.wait = [];
      });
    }
    m.wanted = performance.now();
    if (m.state === 'none' && key !== id) return this.model(id, f, true);
    if (f.podium) { if (m.state === 'loading') m.wait.push(f); else if(m.state==='ok') f.podium(m); return; }
    if (m.state === 'ok') this.swap(f); else if (m.state === 'loading') m.wait.push(f);
  }
  // Champion models are big (4-7 MB each). Fetch and parse at most two at a time so a full board never stalls the page,
  // board figures first and warm-up loads (preload) after them; each one appears as soon as it is ready.
  queueLoad(m, url, low, ok, fail) {
    const q = this.loads || (this.loads = {busy: 0, now: [], later: []});
    m.job = {url, ok, fail, m}; (low ? q.later : q.now).push(m.job); this.pumpLoads();
  }
  promoteLoad(job) {
    const q = this.loads, i = q?.later.indexOf(job);
    if (i >= 0) { q.later.splice(i, 1); q.now.push(job); }
  }
  pumpLoads() {
    const q = this.loads;
    while (q.busy < 2 && (q.now.length || q.later.length)) {
      const job = q.now.shift() || q.later.shift(); q.busy++;
      const done = () => { job.m.job = null; q.busy--; this.pumpLoads(); };
      this.loader.load(job.url, gl => { try { job.ok(gl); } finally { done(); } }, undefined, e => { try { job.fail(e); } finally { done(); } });
    }
  }
  // Compile an object's shaders for this scene's lights and fog without blocking a frame (KHR_parallel_shader_compile).
  // Never waits more than 4 s: if the browser can't report progress the model still appears.
  warm(obj) {
    if (!this.R.compileAsync) return Promise.resolve();
    // three.js has compileAsync for this, but it fails for good if one of the materials is thrown away while it waits,
    // as a champion's can be when you sell it or the round moves on. A material that is gone has nothing left to wait for.
    if (!this.R.compile || !this.R.properties) return Promise.race([this.R.compileAsync(obj, this.C, this.S).catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
    return new Promise(done => {
      const bare = disguise(obj), waiting = [...this.R.compile(obj, this.C, this.S)], until = performance.now() + 4000;
      bare();
      const look = () => waiting.every(m => this.R.properties.get(m).currentProgram?.isReady() ?? true) || performance.now() > until ? done() : setTimeout(look, 10);
      setTimeout(look, 0);
    });
  }
  // The court's shared fight effects, built while the court opens. The battle lamps are skipped: compiling a group that
  // holds lights would count them twice.
  rehearseEffects() {
    if (this.still || !this.R.compileAsync) return;
    this.warm(this.rehearsal ??= commonEffects());
    this.warm((this.plinths ||= createPlinths(this)).group); this.warm((this.squares ||= createSquares(this)).mesh);
    this.warm((this.rankTrim ||= createPodiums(this)).group);
    for (const m of this.battleLight?.group.children || []) if (m.isMesh) this.warm(m);
  }
  // Warm the cache for champions likely to appear soon (your shop, bench and every rival's army).
  preload(list) {
    for (const {cid, star} of list) if (byId[cid]) this.model(cid, {star, night: !!this.arena?.nocturne, preload: true, podium: () => {}});
    retire(this);
  }
  swap(f) {
    const m = this.models[f.modelKey || f.cid]; if (!m || !m.scene || this.figs.get(f.key) !== f) return;
    if (f.star === 3) this.finishers?.prepare(f.cid); // its finishing move's picture, fetched long before it can be earned
    land(f);
    f.skyFire?.dispose(); f.skyFire=null;
    f.jinn?.dispose(); f.jinn=null;
    f.tide?.dispose(); f.tide=null;
    f.eclipse?.dispose(); f.eclipse=null;
    f.voidFx?.dispose(); f.voidFx=null;
    f.seaFx?.dispose(); f.seaFx=null;
    f.combat?.dispose();f.combat=null;
    f.performance?.dispose(); f.performance=null;
    f.platinum?.dispose(); f.platinum=null;
    f.coating?.dispose(); f.coating=null;
    const classic=rankForm(f.cid,f.star);
    const form=f.night?nightForm(f.cid,f.star):classic?.finish && classic;
    const custom=form && (f.nasEcho?form.echoKey:form.key)===f.modelKey;
    f.hollow=custom && form.id==='fafnir';
    f.bullStrike=null;f.ossuaryStrike=null;
    if(custom && form.id==='kusarikku')f.bullScale=f.size*m.scene.children[0].scale.x;
    if (f.stand) { f.g.remove(f.stand); f.stand.material.dispose(); f.stand = null; }
    removeFourthAura(f); f.body.clear(); f.mixer = null; f.acts = null;
    const s = skinClone(m.scene);
    s.traverse(o => { if (o.isMesh) {
      o.castShadow = m.jinn ? jinnShadow(o.material) : !(custom && (f.cid==='peri'||form.finish?.firstBlood) && o.material?.transparent);
      o.receiveShadow = true;
    } });
    f.body.add(s); f.an = null;
    part(f); shed(f); wear(f, s, m.detail);
    // A failed rank request can still resolve to the skinned one-star model.
    const seaRig=form?.id==='tiamat' && (custom || f.modelKey==='tiamat');
    if (SLITHER.has(f.cid) && !seaRig && !(custom && (f.cid==='jormungandr'||f.cid==='apep'||f.cid==='falak'))) animate(f, s, f.cid, null, true); // only serpents still ripple; everything else moves as one solid piece
    f.nasRig=custom && form.id==='nasnas' ? s.children[0] : null;
    if (f.modelKey === rankForm('girtablilu', 3)?.key) eclipse(s);
    if (m.clips?.length) {
      clipSet(f, s, m.clips);
      if(m.jinn){
        // Match this copy's idle phase once. Strikes and casts never reset the current.
        f.jinn=jinnMotion(s,m.jinn);
        f.jinn.seek(f.acts.idle.time);
      }else if(seaRig){
        // The wave hits at 69% of the cast. Change only board playback speed.
        f.acts.cast?.setDuration(.60/.69);
        f.seaFx=seaMotion(this,f,this.lite);
        f.mouthB=f.seaFx.source;
        f.look=null;
      }else if(custom && form.id==='falak'){
        // Close at 64% of the clip on the existing 600 ms impact.
        f.acts.cast?.setDuration(.60/.64);
        f.voidFx=voidMotion(this,f,this.lite);
        f.mouthB=f.voidFx.source;
        f.look=null;
      }else if(custom && form.id==='apep'){
        // The eclipse peaks at half the clip, on the existing 600 ms contact.
        f.acts.cast?.setDuration(1.2);
        f.eclipse=eclipseMotion(this,f,this.lite);
        f.mouthB=f.eclipse.source; // Both arenas launch the ember from the jaws.
        f.look=f.froth=null;
      }else if(custom && f.cid==='jormungandr'){
        f.acts.cast?.setDuration(1.05);
        f.tide=tidalMotion(this,f,this.lite);
      }else if(custom && form.finish?.sky){
        f.skyFire=skyFire(s,f.cid,f.star,graphics().lite);
      }else if(f.hollow){
        if(!this.still)f.combat=hoardFire(s.children[0],form,graphics().lite,true);
      }else if(custom && !f.nasRig){
        const lite=graphics().lite;
        f.combat=combatLayer(f.g,form,{board:true,lite,offset:f.bob,actor:f,landing:cellPos});
        if(!this.still)f.performance=f.cid==='zahhak'?winter(s,f.star,lite,true):rankPerformance(s,form,lite);
      }
      f.mixer.update(0); // a posed first frame, including reduced motion
    }
    if (f.cid === 'apep' && !f.eclipse && f.mouthB && !legendary(f)) froth(f);
    if(!f.seaFx && !f.voidFx && !f.eclipse && !f.hollow && !f.nasRig && !f.jinn)looks(f,s);
    if(f.night && !custom && f.cid!=='girtablilu')f.coating=rankMetal(s,f.star);
    if(f.plat||f.shade)f.platinum=platinum(s,f.g,{lite:graphics().lite,still:this.still,shade:f.shade});
    if (f.tents?.length && !f.ink && !f.combat) { // the Kraken bleeds a slow pool of dark ink round itself (Will: proper creepy)
      f.ink = new THREE.Mesh(new THREE.CircleGeometry(.62, 40), new THREE.MeshBasicMaterial({color: 0x07020d, transparent: true, opacity: .5, depthWrite: false}));
      f.ink.rotation.x = -Math.PI / 2; f.ink.position.y = .015; f.ink.renderOrder = -1; f.g.add(f.ink);
    }
    if(!this.wholeParts)join(f,s,m); // last, when every effect has dressed the pieces
    if(f.reveal)this.promote(f);
    this.rankPodium(f); // retire the placeholder's rank resources on model replacement
  }
  hasModel(id) {
    const getForm=this.arena?.nocturne && nightForm(id) ? nightForm : rankForm;
    if (getForm(id)) {
      const states = [1,2,3].map(star => this.models[getForm(id,star)?.key]?.state);
      if (states.includes('ok')) return 'ok';
      if (states.includes('loading')) return 'loading';
    }
    return this.models[id]?.state || 'unknown';
  }

  // ------------------------------------------------------------------ the fight
  // Run the movement studio's impact cues on the board's clock. They pause
  // with the board and cannot leak into another fight that reuses a unit ID.
  // A grounded attacker can only strike a flier at the cell it holds. When the flier is circling away from that
  // cell, call it down first and hold the swing and its result until it arrives, so the blow lands on the flier
  // and not on the empty tile under its flight path (Will, Dec 18: this came back twice).
  awaitFliers(list) {
    if (this.still || !this.battle) return list;
    const ends = ['atk', 'cast', 'stomp', 'hop', 'sortie', 'move', 'lock', 'grab', 'sky', 'zap', 'end'];
    let out = list;
    for (let i = 0; i < out.length; i++) {
      const e = out[i];
      // A grounded champion's close-up ability (Dec 20: the Ghoul's False Traveller) strikes the flier the same way as its swing.
      const close = e.t === 'cast' && !e.landed && this.closeCast(out, i);
      if ((e.t !== 'atk' || e.landed || e.ranged || e.clash) && !close) continue;
      const a = this.byUid(close ? e.u : e.a), b = close || this.byUid(e.b);
      if (!a || !b || b.dead || !airborne(b) || airGap(b) < .35) continue;
      if (a.cid !== 'anzu' && winged(a) && !(this.battle.formation && moveOf(byId[a.cid]) !== 'flier')) continue; // meets it in the air
      let j = i + 1;
      while (j < out.length && !ends.includes(out[j].t)) j++;
      const group = [{...e, landed: true}, ...out.slice(i + 1, j)], battle = this.battle;
      out = [...out.slice(0, i), ...out.slice(j)]; i--;
      meetGround(b, .4);
      this.schedule(() => { if (this.battle === battle) this.events(group); }, MEET_TIME * 1000);
    }
    return out;
  }
  // The one flier a cast hits, when the caster stands beside its cell (a close-up blow, not a spell from across the board).
  closeCast(list, i) {
    const c = this.byUid(list[i].u); if (!c?.unit) return null;
    const hit = new Set();
    for (let j = i + 1; j < list.length && !['atk', 'cast', 'stomp', 'grab', 'sky', 'zap', 'end'].includes(list[j].t); j++)
      if (list[j].t === 'dmg' && list[j].how === 'ab' && list[j].u !== list[i].u) hit.add(list[j].u);
    if (hit.size !== 1) return null;
    const v = this.byUid([...hit][0]);
    return v?.unit && v.side !== c.side && Math.max(Math.abs(v.unit.c - c.unit.c), Math.abs(v.unit.r - c.unit.r)) <= 1 ? v : null;
  }
  schedule(fn, ms) {
    if (this.still || !ms) { fn(); return; }
    (this.pendingFX ||= []).push({fn, remaining:ms/1000});
  }
  release(x) {
    x.releaseRuby?.();
    if (x.m) {
      this.S.remove(x.m);
      x.m.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose();});
    }
    x.el?.remove();
  }
  endBattleLight(){
    for(const f of this.figs.values())if(f.nasLink)releaseNasnas(f);
    if(!this.arena?.nocturne)return;
    this.finishers?.cancel();
    this.battleLight?.dispose();
    this.battleLight=null;
    this.pendingFX=[];
  }
  events(list) {
    if(!list.length)return;
    list=this.awaitFliers(list);
    if(!list.length)return;
    if(!this.still)for(const e of list)if(e.t==='spawn')splitNasnas(this,this.byUid(e.u),playClip);
    // The simulation owns the landing square. Slide a displaced champion
    // there quickly, without turning it around to walk away from the stomp.
    // Formation fights: a champion steps out to its foe, strikes and walks back to its own cell.
    // a half-winged champion's one bound over the front row (formation fights: advance and hold)
    for(const event of list)if(event.t==='hop'){const f=this.byUid(event.u);if(f&&!this.still){f.leap={from:f.g.position.clone(),t:0,T:event.go||.6,h:.55+.12*(event.cells||1)};playClip(f,'attack');}}
    for(const event of list)if(event.t==='sortie'){
      const a=this.byUid(event.a),b=this.byUid(event.b);
      if(a&&b&&!this.still)a.sortie={b,go:event.go,hold:event.hold,t:0,range:a.unit?.range||1,hop:event.hop,lift:0};
    }
    if(!this.still)for(const event of list)if(event.t==='push'){
      const victim=this.byUid(event.u);
      if(victim)victim.pushed=.22;
    }
    if(this.arena?.nocturne){
      if(!this.still&&!this.battleLight)this.battleLight=nocturneEffects(this.S,graphics().lite);
      return playNocturne(this,list,atkClip,playClip);
    }
    const timed = new Map(), replaced = new Set();
    const hold = new Map(); // champions whose hit flashes wait until a special's effect actually reaches them
    // Keep target references and timing local to the renderer.
    list=list.map(e=>e.t==='cast'?{...e}:e);
    list.forEach((e, i) => { // each special's targets: the ability's blows that follow it, up to the next special
      if (e.t !== 'cast') return; const tg = []; let main = null;
      const caster=this.byUid(e.u),effects=caster?.performance;
      if(caster?.seaFx || caster?.voidFx || caster?.eclipse || caster?.tide || effects?.ossuary || effects?.damavand){
        // Only this volley waits for the strike. A later attack in the same
        // batch, even against the same victim, keeps its own contact time.
        e.volley=[];
        for(let j=i+1;j<list.length;j++){
          const x=list[j];
          if(['cast','stomp','atk','grab','sky','zap','end'].includes(x.t))break;
          const v=this.byUid(x.u);
          if(!v)continue;
          if((x.t==='dmg'&&x.how==='ab')||x.t==='block'){
            if(!tg.includes(v))tg.push(v);
            e.volley.push(x);
          }else if((x.t==='die'||x.t==='rise')&&tg.includes(v))e.volley.push(x);
        }
        e.tg=tg;
        return;
      }
      for (let j = i + 1; j < list.length && list[j].t !== 'cast' && list[j].t !== 'stomp'; j++) { const x = list[j], v = this.byUid(x.u);
        if (x.t === 'dmg' && x.how === 'ab' && v && !tg.includes(v)) tg.push(v); if(x.t==='cloud' && v){
          main=main||v;
          // West Wind already marks the poisoned area on the ground.
          // Leave Swamp Breath, unranked fallback and still mode alone.
          const source=this.byUid(e.u);
          if(!this.still && source?.combat && source.cid==='pazuzu')replaced.add(x);
        } }
      e.tg = tg; e.main = main || tg[0] || null; });
    for (const e of list) {
      const f = this.byUid(e.u), a = this.byUid(e.a), b = this.byUid(e.b);
      if (replaced.has(e)) continue;
      if (e.t==='stomp') {
        hold.clear();
        continue;
      }
      if (timed.has(e) && f) {
        const snapshot = {...e, illustrated: true};
        this.schedule(() => { if (this.figs.get(f.key) === f) this.events([snapshot]); }, timed.get(e) * 1000);
        continue;
      }
      if ((e.t === 'dmg' || e.t === 'die') && f && hold.has(f)) { const ev = {...e, u: e.u}; this.schedule(() => { if (this.figs.get(f.key) === f) this.events([ev]); }, hold.get(f) * 1000); continue; }
      if (e.t === 'atk' && a && b) { // melee lunges in and bites; ranged rears back and looses a shot
        const to = (b.air ? airPoint(b, undefined, 0) : b.g.position.clone()).sub(a.g.position).setY(0), dist = to.length(); a.lungeDir = to.normalize();
        if(e.ruby && !this.still){
          const next=list[list.indexOf(e)+1];
          const missed=next?.t==='dodge'||next?.t==='miss';
          const at=fireRuby(this,a,b,missed);
          if(missed){
            timed.set(next,at);
            if(next.t==='dodge')evade(b,at);
          }else alignImpact(list,e,at,timed);
          a.lastAct=this.clock.elapsedTime;
          continue;
        }
        const swing = atkClip(a);
        if(!this.still && this.battle && a.cid!=='anzu' && (winged(a)||e.clash) && !(this.battle.formation && moveOf(byId[a.cid])!=='flier')){
          playClip(a,swing);
          const next=list[list.indexOf(e)+1];
          const hit=next?.u===e.b && ['crit','dmg','block'].includes(next.t);
          const at=airStrike(this,a,b,swing,hit,e);
          if(next?.t==='dodge' && next.u===e.b && b.cid==='huma'){
            evade(b,at);
            timed.set(next,at);
          }
          a.lastAct=this.clock.elapsedTime;
          if(alignImpact(list,e,at,timed)){
            this.schedule(()=>{
              if(this.figs.get(b.key)===b&&!b.dead)this.flashFx(b,'atk');
            },at*1000);
          }
          continue;
        }
        if(!this.still && this.battle && !e.ranged && airborne(b))meetGround(b);
        if (!this.still && (runningBull(a)||a.performance?.ossuary||a.performance?.damavand)) {
          const delay=a.performance?.damavand?serpentStrike(a,b,swing,playClip):
            a.performance?.ossuary?cueOssuary(a,[b],swing,playClip):cueBull(a,b,swing,playClip);
          a.lastAct=this.clock.elapsedTime;
          if(alignImpact(list,e,delay,timed)){
            this.schedule(()=>{if(this.figs.get(b.key)===b&&!b.dead)this.flashFx(b,'atk')},delay*1000);
          }
          continue;
        }
        if ((a.cid==='lamassu'||a.hollow) && a.combat && !this.still && !e.ranged) {
          const at=a.hollow?fafnirStrike(a,swing,playClip):lamassuStrike(a,b,swing,playClip);
          if(a.cid==='lamassu' && this.battle)meetGround(a,at);
          a.lastAct=this.clock.elapsedTime;
          if(alignImpact(list,e,at,timed)){
            this.schedule(()=>{
              if(this.figs.get(b.key)===b&&!b.dead)this.flashFx(b,'atk');
            },at*1000);
          }
          continue;
        }
        if (a.gateTips && !this.still && !e.ranged) {
          // An evaded attack still has a wind-up, but no contact flash.
          const contact = cueGate(this, a, b, swing, playClip, !['miss','dodge'].includes(list[list.indexOf(e)+1]?.t));
          meetGround(b,contact);
          alignImpact(list, e, contact, timed);
          a.lastAct = this.clock.elapsedTime;
          continue;
        }
        playClip(a, swing); a.faceT = .5; if (a.jewel) a.jewel.up = .7; if (a.cid === 'kraken' && !legendary(a)) krakenSplash(this, b, 1, .4); // snaps square on to its foe as it strikes
        a.lastAct = this.clock.elapsedTime;
        if (a.eclipse || a.voidFx || a.seaFx) {
          const strike=a.seaFx ? tiamatRelease : a.voidFx ? falakRelease : null;
          const release=strike && a.acts[swing] ? strike(a.acts[swing].getClip()) : ({attack:.30,attack2:.40,attack3:.367,attack4:.467})[swing]??.30;
          const contact=release+(e.ranged?.212:0);
          if(!this.still && alignImpact(list,e,contact,timed)){
            if(e.ranged)this.schedule(()=>{
              if(this.figs.get(a.key)===a && this.figs.get(b.key)===b && !a.dead)this.shot(a,b);
            },release*1000);
            this.schedule(()=>{if(this.figs.get(b.key)===b&&!b.dead)this.flashFx(b,'atk')},contact*1000);
          }
        } else if (!this.still && legendary(a)) {
          legendShot(this,a,b,swing,list,e,timed);
        } else if (!this.still && finalRig(a)) {
          finalShot(this,a,b,swing,list,e,timed);
        } else if (!this.still && e.ranged && fourthRig(a)) {
          fourthShot(this, a, b, swing, list, e, timed);
        } else if (e.ranged) { a.lunge = a.lungeT = .34; a.lungeK = -.06; if (a.cid === 'ifrit') fireShot(this, a, b); else if (a.cid === 'pazuzu') { a.lunge = a.lungeT = 1.3; a.lungeK = .22; this.schedule(() => { if (this.figs.has(a.key) && this.figs.has(b.key)) gust(this, a, b, false); }, this.still ? 0 : 520); } else if (a.cid === 'tiamat') tideShot(this, a, b); else if (a.cid === 'apep') { if (a.froth) a.froth.up = .5; venomSpit(this, a, b); } else if (this.still || !startReach(a, b, false)) this.shot(a, b); } else if (BITE.has(a.cid) && !this.still) { a.bite = a.biteT = .8; a.bitHit = false; } else { a.lunge = a.lungeT = .42; a.lungeK = Math.min(.38, Math.max(.18, dist * .3)); }
        if (a.cid === 'lamassu' && !e.ranged && a.acts?.cast) {
          const result = list[list.indexOf(e) + 1];
          if (result && result.u === e.b && ['crit', 'dmg', 'block'].includes(result.t)) {
            lamassuImpact(this, a, b, swing, dist);
            if (!this.still) alignImpact(list,e,swing==='attack2'||swing==='attack4'?8/30:6/30,timed);
          }
        }
        if (!this.still && !e.ranged && secondRig(a)) {
          const next = list[list.indexOf(e) + 1];
          if (next?.u === e.b && ['dmg','crit','block'].includes(next.t)) {
            const at = secondBlow(this, a, b, swing);
            if (at) alignImpact(list,e,at,timed);
          }
        }
        if (!this.still && !e.ranged && thirdRig(a)) {
          const next = list[list.indexOf(e) + 1];
          if (next?.u === e.b && ['dmg','crit','block'].includes(next.t)) {
            const at = thirdBlow(this, a, b, swing);
            if (at) alignImpact(list,e,at,timed);
          }
        }
      }
      else if (e.t === 'dmg' && f) { f.knock = f.knockT = .36; const crit = list[list.indexOf(e) - 1]?.t === 'crit'; if (!this.still && e.how !== 'poison' && heavy(f, e.n, crit)) { stagger(f); impact(this, f); } else if (!this.still && e.how !== 'poison') flinch(f); if (crit) critFlash(this, f); playClip(f, f.acts?.hit2 && !this.still && ((f.reacts=(f.reacts||0)+1)%2===0)?'hit2':'hit'); if (!e.illustrated) this.flashFx(f, e.how); this.num(f, '-' + e.n, e.how === 'ab' ? 'ab' : e.how === 'poison' ? 'po' : e.how === 'light' ? 'li' : ''); }
      else if (e.t === 'heal' && f) this.num(f, '+' + e.n, 'he');
      else if (e.t === 'cast' && f) { // every special gets its own show (Will, Dec 13)
        this.num(f, e.name, 'cast'); f.lastAct = this.clock.elapsedTime; const tg = e.tg || [];
        let lag = 0;
        if (this.still) {
          this.ringFx(f, KINDS[byId[f.cid].kinds[0]].col, .55);
        }
        else if (f.nasLink?.source===f && f.nasLink.age===0) playClip(f,'cast');
        else if (f.cid==='simurgh'){
          playClip(f,'cast');
          healingFeather(this,f,list.slice(list.indexOf(e)+1),timed);
        }
        else if (this.battle && f.cid==='roc' && tg[0]){
          playClip(f,'cast');
          lag=airStrike(this,f,tg[0],'cast',true,{special:true});
          if(legendary(f))legendCast(this,f,list,e,timed);
        }
        else if (f.eclipse || f.voidFx || f.seaFx) {
          playClip(f,'cast');
          // The primary tile can differ from the first damage or block event.
          const area=f.seaFx || f.voidFx;
          const centre=area && this.byUid(e.target);
          if((area || f.eclipse).start(centre ? [centre] : tg)){
            if(f.seaFx)f.faceT=.60;
            for(const hit of e.volley)timed.set(hit,.60);
            for(const victim of tg)this.schedule(()=>{
              if(this.figs.get(victim.key)===victim&&!victim.dead)this.flashFx(victim,'ab');
            },600);
          }
        }
        else if (f.tide) {
          playClip(f,'cast');
          if(f.tide.start(tg)){
            for(const hit of e.volley)timed.set(hit,.60);
          }else this.ringFx(f,'#83d9cf',.65);
        }
        else if (f.performance?.ossuary || f.performance?.damavand) {
          const damavand=f.performance.damavand;
          if(damavand)playClip(f,'cast');
          const release=damavand?0:cueOssuary(f,tg,'cast',playClip);
          for(const hit of e.volley){
            const delay=damavand?biteTime(tg.indexOf(this.byUid(hit.u))):release;
            timed.set(hit,delay);
            if(hit.t!=='dmg')continue;
            const victim=this.byUid(hit.u);
            this.schedule(()=>{
              if(this.figs.get(victim.key)===victim&&!victim.dead)this.flashFx(victim,'ab');
            },delay*1000);
          }
        }
        else if (runningBull(f)) {
          lag=cueBull(f,e.main || this.byUid(f.unit?.target?.uid),'cast',playClip);
        }
        else if (f.gateTips) {
          const victim=this.byUid(f.unit?.target?.uid);
          const contact=cueGate(this,f,victim,'cast',playClip);
          if(victim && victim.g.position.distanceTo(f.g.position)<=1.94)meetGround(victim,contact);
        }
        else if (f.hollow) {
          f.faceT=.4;
          playClip(f,'cast');
        }
        else if (f.combat && f.cid==='lamassu') {
          if(this.battle)meetGround(f,lamassuTime.cast);
          playClip(f,'cast');
          // The central gate already covers its caster. Delay only its adjacent shields.
          for(let j=list.indexOf(e)+1;j<list.length && list[j].t==='shield';j++){
            if(list[j].u===e.u)replaced.add(list[j]);
            else timed.set(list[j],lamassuTime.cast);
          }
        }
        else if (f.combat && f.cid!=='peri') {
          f.combat.aim(e.main);
          playClip(f,'cast');
          lag=f.combat.timing?.impact ?? (f.cid==='kraken'?.33:.60);
        }
        else if (legendary(f)) {
          playClip(f,f.cid==='fafnir'?'breath':'cast');
          legendCast(this,f,list,e,timed);
        }
        else if (f.cid === 'whitediv') { playClip(f, f.acts?.cast ? 'cast' : 'attack'); lag = rockCast(this, f, tg); }
        else if (f.cid === 'ifrit' && (e.main || tg[0])) {
          if(f.jinn)playClip(f,'cast');
          else this.schedule(() => playClip(f, 'attack'), 200);
          lag = ifritCast(this, f, tg.length ? tg : [e.main]);
        }
        else if (f.cid === 'pazuzu' && e.main) { playClip(f, 'attack'); f.lunge = f.lungeT = 1.3; f.lungeK = .26; f.lungeDir = e.main.g.position.clone().sub(f.g.position).setY(0).normalize(); const m = e.main, w = this.still ? 0 : .52; this.schedule(() => { if (this.figs.get(f.key) === f && this.figs.has(m.key)) gust(this, f, m, true); }, w * 1000); lag = w + .4; }
        else if (f.cid === 'karkadann' && f.acts?.cast && (e.main || tg[0])) { playClip(f, 'cast'); lag = karkadannCast(this, f, e.main || tg[0], tg); }
        else if (f.cid === 'tiamat' && f.acts?.cast && (e.main || tg[0])) { playClip(f, 'cast'); lag = tiamatCast(this, f, e.main || tg[0], tg); }
        else if (f.cid === 'kraken' && f.acts?.cast) { playClip(f, 'cast'); lag = krakenCast(this, f, tg.length ? tg : e.main ? [e.main] : []); }
        else if (f.cid === 'apep') { playClip(f, f.acts?.cast ? 'cast' : 'attack'); lag = apepCast(this, f, tg.length ? tg : e.main ? [e.main] : []); }
        else if (f.cid === 'bahamut' && f.acts?.cast) { playClip(f, 'cast'); lag = bahamutCast(this, f, tg.length ? tg : e.main ? [e.main] : []); }
        else if (f.cid === 'lamassu' && f.acts?.cast) { playClip(f, 'cast'); palaceGate(this, f); }
        else if (f.cid === 'girtablilu' && !finalRig(f)) { playClip(f,'attack'); guardianGate(this,f,false); }
        else if (secondRig(f)) {
          playClip(f, 'cast');
          const goal = f.unit ? cellPos(f.unit.c, f.unit.r) : f.g.position.clone();
          lag = secondCast(this, f, tg, goal);
        }
        else if (thirdRig(f)) {
          playClip(f, 'cast');
          lag = thirdCast(this, f, tg);
        }
        else if (!this.still && finalRig(f)) {
          playClip(f,'cast');
          finalCast(this,f,list,e,timed);
        }
        else if (!this.still && fourthRig(f)) {
          playClip(f, 'cast');
          const goal = f.unit ? cellPos(f.unit.c, f.unit.r) : f.g.position.clone();
          fourthCast(this, f, list, e, goal, timed, replaced);
        }
        else { playClip(f, f.acts?.cast ? 'cast' : 'attack'); genericCast(this, f, KINDS[byId[f.cid].kinds[0]].col, tg); lag = this.still ? 0 : .35; }
        if (lag > 0) tg.forEach(v => hold.set(v, lag)); }
      else if (e.t === 'die' && f) { impact(this, f, true); fell(this, f); playClip(f, 'hit'); f.dead = true; f.deadT = 0; f.bite = 0; f.lunge = 0; f.rankAura?.dispose(); f.rankAura = null; this.hellFx(f); }
      else if (e.t === 'feast' && f) this.num(f, 'Man-eater ×' + e.n, 'cast');
      else if (e.t === 'rise' && f) { this.ringFx(f, '#e8f0ff'); this.num(f, e.weigh ? 'Weighed and returned' : 'Rises', 'cast'); }
      else if (e.t === 'dodge' && f) {
        if(!this.still && !e.illustrated)evade(f,.19);
        if(!this.still){sidestep(f,e.illustrated?0:.19);this.onMove?.('dodge',f,e.illustrated?0:.19);}
        this.num(f, 'dodge', 'mi');
      }
      else if (e.t === 'miss' && f) this.num(f, 'miss', 'mi');
      else if (e.t==='block' && f) {
        if (!this.still) this.ringFx(f,'#91e5ff',.52);
        this.num(f,'Shield','mi');
      }
      // The schools' fighting styles (Dec 18)
      else if (e.t === 'guard' && f) { if (!this.still) { this.ringFx(f, '#f3cf7a', .5); f.lunge = f.lungeT = .25; f.lungeK = -.12; } this.num(f, 'Guard', 'mi'); }
      else if (e.t === 'shrug' && f) { if (!this.still) this.ringFx(f, '#d9d2c0', .6); this.num(f, 'Shrugs it off', 'cast'); }
      else if (e.t === 'freeze' && f) { if (!this.still) { this.ringFx(f, '#cfe8ff', .7); f.hold = .55; } this.num(f, '?', 'cast'); }
      else if (e.t === 'taunt' && f) this.num(f, 'Missed me!', 'cast');
      else if (e.t === 'feint' && f) this.num(f, 'Feint', 'mi');
      else if (e.t === 'lock' && a && b) { // blades lock: both lean in, sparks fly between them
        if (!this.still) { for (const [x, y] of [[a, b], [b, a]]) { x.lunge = x.lungeT = .5; x.lungeK = .32; x.lungeDir = (y.air ? airPoint(y, undefined, 0) : y.g.position.clone()).sub(x.g.position).setY(0).normalize(); playClip(x, 'attack'); }
          const m = a.g.position.clone().add(b.g.position).multiplyScalar(.5).setY(.8); this.boltFx(m.clone().setY(1.1), m, 0xffe2a0); this.ringFx(a, '#ffd27a', .4); this.onMove?.('lock', a, .12); }
        this.num(this.byUid(e.w) || a, 'Blade lock', 'cast'); }
      else if (e.t === 'shove' && f) { f.knock = f.knockT = .4; f.pushed = .35; if (!this.still) playClip(f, 'hit'); }
      else if (e.t === 'crit' && f) this.num(f, 'Critical', 'cast');
      else if ((e.t === 'sky') && f) this.boltFx(f.g.position.clone().setY(6), f.g.position.clone().setY(.6), 0xbfd4ff);
      else if (e.t === 'bolt' && a && b) this.boltFx(a.g.position.clone().setY(.7), b.g.position.clone().setY(.7), 0xe8f0ff);
      else if (e.t === 'shield' && f) this.ringFx(f, '#d7c27a');
      else if (e.t === 'cloud' && f) this.ringFx(f, '#7fd18a', 1.6);
      else if (e.t === 'spawn') this.pendingSpawn = true;
      else if (e.t === 'breath' && a && !a.hollow && (this.still || !legendary(a))) { // rears back, then fire rolls out all round to every rival it reaches
        const rig = !this.still && a.acts?.breath, d0 = rig ? .38 : 0; // a rigged Fafnir plays its own rear-and-thrust clip; the fire comes as the neck drives forward
        if (rig) playClip(a, 'breath'); else a.rear = a.rearT = .8;
        const hit = (e.all || [e.b]).map(u => this.byUid(u)).filter(Boolean), lite = hit.length > 3; hit.forEach((v, i) => this.fireFx(a, v, lite ? 12 : 22, d0 + i * .04));
        // a much bigger breath (Will, Dec 13): a glow builds in his throat as he rears, the fire pours from his jaws, the targets flare and the view jolts
        if (!this.still && a.headB) this.throatFx(a, d0 + .1);
        this.schedule(() => { this.shake = Math.max(this.shake || 0, .3); hit.forEach(v => { if (this.figs.has(v.key)) { this.flashFx(v, 'ab'); this.ringFx(v, '#ff9a3a', 1); } }); }, (d0 + .3) * 1000);
        for (let i = 0; i < 3; i++) this.ringFx(a, i ? '#ff7a1a' : '#ffd27a', (e.r || 1) * .7, d0 + i * .1); this.flameBurst(a, (e.r || 1) + .5); }
      else if (e.t === 'scream' && f) { for (let i = 0; i < 4; i++) this.ringFx(f, '#cfe4ff', (e.r || 2) * .55, i * .12); f.scream = .7;
        for (const u of e.all || []) { const v = this.byUid(u); if (v) this.weakFx(v, 3); } } // each rival it reached wears a pale wisp while it hits softer
      else if (e.t === 'pulled' && f) { if (a?.combat && !this.still) a.combat.aim(f); else if (a && legendary(a) && !this.still) legendGrab(this,a,f); else if (a) { if (this.still || !startReach(a, f, true)) this.armFx(a, f); playClip(a, 'attack'); a.lunge = a.lungeT = .6; a.lungeK = .4; } f.hold = .32; f.pulled = .9; this.num(f, 'Dragged in', 'cast'); }
      else if (e.t === 'grab' && a?.combat && b && !this.still) {
        a.combat.aim(b);playClip(a,'cast');
        b.hold=.32;b.pulled=.9;this.num(b,'Dragged in','cast');
      }
      else if (e.t === 'grab' && a && b) { if (legendary(a)&&!this.still) legendGrab(this,a,b); else if (this.still || !startReach(a, b, true)) this.armFx(a, b); playClip(a, 'attack'); b.hold = .32; b.pulled = .9; this.num(b, 'Dragged in', 'cast'); a.lunge = a.lungeT = .6; a.lungeK = .4; }
    }
  }
  // the whole view flashes a colour for a moment (Ifrit's fireball landing)
  flash(col, s = .3) { if (this.still) return; const el = document.createElement('div'); el.className = 'scrflash'; el.style.background = `radial-gradient(circle, #${new THREE.Color(col).getHexString()}cc, transparent 70%)`; this.ov.appendChild(el); requestAnimationFrame(() => { el.style.opacity = 0; }); setTimeout(() => el.remove(), s * 1000 + 400); }
  byUid(uid) { if (uid == null) return null; for (const f of this.figs.values()) if (f.unit && f.unit.uid === uid) return f; return null; }
  shot(a, b) {
    const col = new THREE.Color(a.seaFx ? 0x78cfdc : a.voidFx ? (a.star===3 ? 0xff6176 : 0xd4bcff) : a.eclipse ? 0xff963a : KINDS[byId[a.cid].kinds[0]].col);
    const m = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), new THREE.MeshBasicMaterial({color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(.17, 10, 8), new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false})); m.add(halo);
    const from=airPoint(a,undefined,.7), to=airPoint(b,undefined,.55);
    if(a.seaFx || a.voidFx || a.eclipse)a.mouthB.getWorldPosition(from);
    this.S.add(m); this.fx.push({m, t: 0, life: a.seaFx || a.voidFx || a.eclipse ? .212 : Math.min(.32, .12 + from.distanceTo(to) * .05), from, to, target:b, kind: 'shot'});
  }
  // a quick bright burst where a blow lands, in the colour of the blow
  flashFx(f, how) {
    const col = how === 'poison' ? 0x8dff7a : how === 'light' ? 0xbfe0ff : how === 'ab' ? 0xffd27a : 0xfff4e0;
    const m = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 8), new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false}));
    airPoint(f,m.position,.55); this.S.add(m); this.fx.push({m, t: 0, life: .16, kind: 'flash'});
  }
  // Fafnir's fire: pours from his jaws (it follows his head as the neck drives forward) to the target, widening as it goes:
  // a white-hot core, an orange outer flame and a little dark smoke rising off it (Will, Dec 13: much more epic)
  fireFx(a, b, n, delay = 0) {
    const to = b.g.position.clone().setY(.45 * b.size), base = a.g.position.clone().setY(.75 * a.size), dir = to.clone().sub(base).setY(0).normalize();
    for (let i = 0; i < n; i++) {
      const smoke = i % 7 === 6, core = !smoke && i % 3 === 0;
      const col = smoke ? new THREE.Color(0x2a2220) : new THREE.Color().setHSL(core ? .12 : .02 + Math.random() * .06, 1, core ? .78 : .5 + Math.random() * .12);
      const r = (core ? .07 : .12) + Math.random() * .1;
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: smoke ? .5 : 1, blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false}));
      const jit = new THREE.Vector3((Math.random() - .5) * (core ? .25 : .7), Math.random() * .3 + (smoke ? .7 : 0), (Math.random() - .5) * (core ? .25 : .7));
      this.S.add(m); this.fx.push({m, t: -i * .018 - delay, life: smoke ? .8 : core ? .3 : .42, from: base.clone(), to: to.clone().add(jit), kind: 'fire', src: a.headB, a, dir});
    }
  }
  // the glow building in Fafnir's throat while he rears back, then gone as the fire comes
  throatFx(a, life) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 8), new THREE.MeshBasicMaterial({color: 0xff8a2a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
    this.S.add(m); this.fx.push({m, t: 0, life, kind: 'throat', src: a.headB, a});
  }
  // the Banshee's mark: a pale, slowly turning ring of mist round a rival's feet while its blows are weakened
  weakFx(f, life) {
    if (f.weakM) { f.weakM.userData.t = 0; return; }
    const m = new THREE.Mesh(new THREE.TorusGeometry(.38, .05, 6, 28), new THREE.MeshBasicMaterial({color: 0xcfe4ff, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false}));
    m.rotation.x = -Math.PI / 2; m.position.y = .15; m.userData = {t: 0, life}; f.g.add(m); f.weakM = m;
  }
  // a wall of flame rolling outward on the floor round Fafnir
  flameBurst(a, rad) {
    const c = a.g.position.clone().setY(.25);
    for (let i = 0; i < 26; i++) {
      const ang = i / 26 * Math.PI * 2 + Math.random() * .2, col = new THREE.Color().setHSL(.03 + Math.random() * .07, 1, .5 + Math.random() * .12);
      const m = new THREE.Mesh(new THREE.SphereGeometry(.16 + Math.random() * .1, 8, 6), new THREE.MeshBasicMaterial({color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}));
      const to = c.clone().add(new THREE.Vector3(Math.cos(ang) * rad, .15 + Math.random() * .35, Math.sin(ang) * rad));
      this.S.add(m); this.fx.push({m, t: -.08 - Math.random() * .1, life: .55, from: c, to, kind: 'fire'});
    }
  }
  // the Kraken's arm: a thick tentacle reaches out, then hauls back with its catch
  armFx(a, b) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .11, 1, 8), new THREE.MeshStandardMaterial({color: 0x7a3a4a, roughness: .5, emissive: 0x2a0c14}));
    m.castShadow = true; this.S.add(m); this.fx.push({m, t: 0, life: .9, a, from: b.g.position.clone(), kind: 'arm'});
  }
  ringFx(f, col, s = 1, delay = 0) { const m = new THREE.Mesh(new THREE.RingGeometry(.3, .4, 32), new THREE.MeshBasicMaterial({color: new THREE.Color(col), transparent: true, side: THREE.DoubleSide})); m.rotation.x = -Math.PI / 2; m.position.copy(f.g.position).setY(.12); this.S.add(m); this.fx.push({m, t: -delay, life: .6, kind: 'ring', s}); }
  hellFx(f) { // a hellmouth on the square: a black pit, a burning rim and a glow, with embers flying up
    const g = new THREE.Group(), R0 = .5 * Math.max(.8, Math.min(1.4, f.size || 1)); g.position.copy(f.g.position).setY(.03);
    const flat = m => { m.rotation.x = -Math.PI / 2; return m; };
    const pit = flat(new THREE.Mesh(new THREE.CircleGeometry(R0, 40), new THREE.MeshBasicMaterial({color: 0x050000, depthWrite: false})));
    const rim = flat(new THREE.Mesh(new THREE.RingGeometry(R0 * .92, R0 * 1.12, 40, 1), new THREE.MeshBasicMaterial({color: 0xff4a12, transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false})));
    const glow = flat(new THREE.Mesh(new THREE.RingGeometry(R0 * .6, R0 * 1.6, 40, 1), new THREE.MeshBasicMaterial({color: 0xb81200, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false})));
    pit.position.y = .002; rim.position.y = .006; glow.position.y = .004;
    const n = this.still ? 0 : 36, pos = new Float32Array(Math.max(1, n) * 3), vel = [];
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * R0 * .9; pos.set([Math.cos(a) * r, Math.random() * .1, Math.sin(a) * r], i * 3); vel.push(.6 + Math.random() * 1.4); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const em = new THREE.Points(geo, new THREE.PointsMaterial({color: 0xffa040, size: .07, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false})); em.userData.v = vel;
    g.add(pit, rim, glow, em); this.S.add(g); this.fx.push({m: g, t: 0, life: 1.3, kind: 'hell'});
  }
  boltFx(p, q, col) { const g = new THREE.BufferGeometry().setFromPoints([p, p.clone().lerp(q, .33).add(new THREE.Vector3(.2, 0, -.1)), p.clone().lerp(q, .66).add(new THREE.Vector3(-.2, 0, .1)), q]); const m = new THREE.Line(g, new THREE.LineBasicMaterial({color: col, transparent: true})); this.S.add(m); this.fx.push({m, t: 0, life: .25, kind: 'bolt'}); }
  // Floating numbers (Will, Dec 18: in a busy fight they piled on top of each other). Quick small hits on the same
  // champion merge into one running total; each new label takes the next free row above the last instead of a random
  // spot; and a hit that takes an eighth of a champion's life or more is drawn large.
  num(f, txt, cls) {
    if (this.ov.childElementCount > 160) return;
    const m = /^([-−])(\d+)$/.exec(txt), n = m ? +m[2] : 0, mine = this.fx.filter(x => x.kind === 'num' && x.f === f && x.t < x.life);
    const big = cls === 'crit' || (n && f?.unit?.maxhp && n >= f.unit.maxhp / 8);
    if (m && !big) {
      const run = mine.find(x => x.val && !x.big && x.cls === cls && x.t < .35);
      if (run) { run.val += n; run.el.textContent = m[1] + run.val; run.t = Math.min(run.t, .08); run.big = run.val >= (f.unit?.maxhp || Infinity) / 8; run.el.classList.toggle('big', run.big); return; }
    }
    // At most three labels stack on one creature (two on a phone). Chatter (miss, dodge, guard) and small numbers wait
    // their turn; a named power or a big hit pushes the oldest small label off instead, so the floor never turns to soup.
    const cap = ((this.cv && this.span().width) || 1000) < 600 ? 2 : 3;
    if (mine.length >= cap) {
      const minor = cls === 'mi' || (m && !big);
      if (minor) return;
      const drop = mine.filter(x => !x.big && x.cls !== 'cast').sort((a, b) => b.t - a.t)[0];
      if (drop) { drop.el.remove(); drop.t = drop.life; }
    }
    const used = new Set(mine.filter(x => x.t < x.life).map(x => x.slot)); let slot = 0; while (used.has(slot)) slot++;
    const el = document.createElement('div'); el.className = 'num ' + cls + (big ? ' big' : ''); el.textContent = txt; this.ov.appendChild(el);
    this.fx.push({el, f, t: 0, life: cls === 'cast' ? 1.1 : big ? 1 : .8, kind: 'num', dx: (Math.random() - .5) * 8, slot, val: m ? n : 0, cls, big});
  }

  // Resolution follows the frame rate: when frames run slow for a second and a half (under 50 fps), render a quarter fewer
  // pixels per point, down to 1; when they run fast again for a while, step back up to the chosen quality. A sharp
  // screen keeps its full detail whenever it can afford it; a struggling one stays smooth.
  // The most pixels per point this screen may draw: the chosen quality, any cap an arena sets for its heavier
  // lighting (board.ratioCap), and a budget of about 6.3 million pixels in all. A big desktop monitor at a high
  // ratio would otherwise draw 8 to 15 million pixels a frame, and a fast graphics card kept climbing to it.
  // The canvas's size on the page. Asking the page makes it lay itself out there and then, which cost a millisecond in
  // every frame, so ask only when the browser says that the size changed.
  span() {
    if (!this.sizer && typeof ResizeObserver !== 'undefined') {
      this.sizer = new ResizeObserver(() => { this.spanNow = null; }); this.sizer.observe(this.cv);
    }
    if (this.spanNow && this.sizer) return this.spanNow;
    const {width, height} = this.cv.getBoundingClientRect?.() || {width: this.cv.clientWidth, height: this.cv.clientHeight};
    return this.spanNow = {width, height};
  }
  ratioTop() {
    const {width, height} = this.span(), w = width || globalThis.innerWidth || 1, h = height || globalThis.innerHeight || 1;
    return Math.max(.25, Math.min(this.topQuality ?? graphics().ratio, this.ratioCap ?? Infinity, Math.sqrt(MAX_PIXELS / (w * h))));
  }
  // A graphics driver can reset (Windows does it when one frame takes too long) and take the 3D view with it.
  // Say so and offer a reload instead of leaving a frozen picture; three.js redraws by itself if it comes back.
  watchContext(canvas) {
    if (!canvas?.addEventListener || typeof document === 'undefined') return;
    let note = null, timer = 0;
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault(); this.contextLost = true;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!this.contextLost || note) return;
        note = document.createElement('button'); note.type = 'button';
        note.textContent = 'The graphics card reset. Tap to reload.';
        note.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9999;padding:14px 20px;font:600 16px/1.3 serif;color:#f7dea7;background:#14100c;border:1px solid #b8914a;border-radius:8px;cursor:pointer';
        note.onclick = () => location.reload();
        document.body.appendChild(note);
      }, 2500);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false; clearTimeout(timer); note?.remove(); note = null;
      if (this.paceState) this.paceState.hold = 30; // come back gently
      this.R.setPixelRatio(Math.min(this.R.getPixelRatio(), 1, this.ratioTop()));
    });
  }
  pace(raw) {
    if (raw > .25 || !this.R.getPixelRatio) return; // a hidden tab or a stalled frame says nothing about the steady rate
    const top = this.ratioTop(), now = this.R.getPixelRatio(), P = this.paceState ||= {avg: 1 / 60, slow: 0, fast: 0, hold: 0};
    if (now > top + .01) { this.R.setPixelRatio(top); return; } // the window grew, or an arena set a lower cap
    if (this.still || this.backstage?.busy) return; // champions arriving make for uneven frames that fewer pixels wouldn't cure
    P.avg += (raw - P.avg) * .05; P.hold = Math.max(0, P.hold - raw);
    // Did the last step down help? If the picture runs no faster, something other than its sharpness is slow (or the
    // device holds itself to 30 frames to save power), so give the detail back and leave it alone for a minute.
    if (P.trial && (P.trial.t += raw) > 2.5) {
      const {from, was} = P.trial; P.trial = null;
      if (P.avg > was * .93) { this.R.setPixelRatio(Math.min(top, from)); P.slow = P.fast = 0; P.hold = P.rest = 60; return; }
    }
    if (P.rest > 0) P.rest -= raw;
    P.slow = P.avg > 1 / 50 ? P.slow + raw : 0; P.fast = P.avg < 1 / 56 ? P.fast + raw : 0;
    let next = now;
    const floor = Math.min(1, top);
    if (P.slow > 1.5 && now > floor && !P.trial && !(P.rest > 0)) next = Math.max(floor, now - .25);
    else if (P.fast > 8 && now < top - .01 && !P.hold) next = Math.min(top, now + .25);
    if (next === now) return;
    if (next < now) { P.hold = 20; P.trial = {t: 0, from: now, was: P.avg}; } // after easing off, wait before trying full detail again
    this.R.setPixelRatio(next); P.slow = P.fast = 0;
  }
  frame() {
    const raw = this.clock.getDelta(), dt = Math.min(.05, raw); const T = this.clock.elapsedTime;
    this.pace(raw);
    const rate = this.battle ? Math.min(4,this.playbackRate || 1) : 1;
    let elapsed = dt * rate;
    this.lastDt = dt;
    const held = this.finishers?.tick(dt); // a finishing move holds the rest of the floor still
    if (held != null) elapsed = held;
    else if (this.hitStop > 0) { this.hitStop -= dt; elapsed *= .08; } // a heavy blow holds the picture for an instant
    else if (this.slowMo > 0) { this.slowMo -= dt; elapsed *= .3 + .7 * Math.max(0, 1 - this.slowMo / .7) ** 2; } // the round's final blow, in slow motion
    if (this.pendingFX?.length) {
      const due=this.pendingFX.filter(x=>(x.remaining-=elapsed)<=0);
      this.pendingFX=this.pendingFX.filter(x=>x.remaining>0);
      for(const x of due)x.fn();
    }
    if (this.onTick) this.onTick(dt); if (!this.still) flameTick(dt, this.R.domElement.height); if (this.gly && !this.still) { const e = .42 + .22 * Math.sin(T * 1.7) + .06 * Math.sin(T * 5.3); this.gly.top.emissiveIntensity = this.gly.A.emissiveIntensity = this.gly.B.emissiveIntensity = e; } // the carvings breathe like embers
    const rect = this.span(), v = new THREE.Vector3();
    for (const f of this.figs.values()) {
      const dt = this.finishers ? this.finishers.clock(f, elapsed) : elapsed;
      const u = f.unit;
      if (u && this.battle) { f.to = cellPos(u.c, u.r); if (f.sortie) sortieTo(f, dt); }
      if (f.homeMk) f.homeMk.visible = !f.dead;
      // a creature with a walk clip walks between cells at a steady pace, so its legs have time to stride (Will, Dec 13: Fafnir slid across in one piece);
      // the others still ease in. Its pace speeds up only if it falls behind, and the stride rate follows the pace so the feet don't skate.
      if (f.leap && !f.dead) { const L = f.leap; L.t += dt; const p = Math.min(1, L.t / L.T); f.g.position.lerpVectors(L.from, f.to, sm(p)); L.lift = L.drop ? L.drop * (1 - p * p) : Math.sin(Math.PI * p) * L.h; if (p >= 1) f.leap = null; }
      else if (f.sortie && !f.dead) f.g.position.copy(f.to);
      else if (f.pushed>0 && !f.dead) {
        const portion=Math.min(1,dt/f.pushed);
        f.g.position.lerp(f.to,portion*(2-portion));
        f.pushed=Math.max(0,f.pushed-dt);
      }
      else if (f.hold > 0) f.hold -= dt;
      else if (f.acts?.walk && this.battle && !f.pulled && !f.dead) { const d = f.to.clone().sub(f.g.position).setY(0), L = d.length(), v = Math.max(2.4, L * 3);
        f.pace = L > .02 ? v : 0; if (L > .02) f.g.position.addScaledVector(d, Math.min(1, v * dt / L)); else f.g.position.copy(f.to); }
      else f.g.position.lerp(f.to, Math.min(1, dt * (f.pulled ? 4 : 9))); if (f.pulled > 0) f.pulled -= dt; // a grabbed creature waits for the arm, then is hauled in
      // Calm motion (Will, Dec 13): every creature moves as one solid piece, with no squash or stretch. At rest it barely
      // hovers and sways, each on its own slow timing; attacks step in and back, hits slide it back a touch, and every move eases.
      const fl = byId[f.cid]?.float, idle = this.still || f.dead || f.seaFx ? 0 : 1;
      // in a fight every champion turns to face the one it is fighting (Will, Dec 13), easing round rather than snapping
      if (u && this.battle && !f.dead) { const tf = f.rubyLock || f.bullStrike?.target || f.ossuaryStrike?.target || (u.target && u.target.alive && this.figs.get('b' + u.target.uid));
        const mv = !f.pushed && f.walking && f.to && Math.hypot(f.to.x - f.g.position.x, f.to.z - f.g.position.z) > .1; // a walker faces where it is going, then turns to its foe
        // Primeval Sea stays aimed at the flooded tile even after a retarget.
        const aim=f.seaFx?.targetPoint || (mv ? f.to : tf?.air ? airPoint(tf, faceAt, 0) : tf?.g?.position); // a flier is faced where it really is in the air, not its empty cell (Will, Dec 20)
        const want=aim ? Math.atan2(aim.x-f.g.position.x,aim.z-f.g.position.z) : (f.side==='A' ? Math.PI : 0);
        let d = want - f.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (f.faceT > 0) f.faceT -= dt; f.yaw += d * Math.min(1, dt * (this.still ? 30 : f.faceT > 0 ? 20 : tf?.air && !mv ? 12 : 7)); f.g.rotation.y = f.yaw; }
      const cy = Math.cos(f.g.rotation.y), sy = Math.sin(f.g.rotation.y), lx = f.lungeDir ? f.lungeDir.x * cy - f.lungeDir.z * sy : 0, lz = f.lungeDir ? f.lungeDir.x * sy + f.lungeDir.z * cy : 0; // the blow's direction in the body's own frame
      f.bob += dt * (fl ? .95 : .75); // bob starts at a random point for each creature, so they never move in step
      f.body.position.set(0, fl ? .45 + Math.sin(f.bob) * .04 * idle : .1 + Math.sin(f.bob) * .006 * idle, 0); // the Banshee hangs in the air
      if (f.sortie?.lift) f.body.position.y += f.sortie.lift;
      if (f.leap?.lift) f.body.position.y += f.leap.lift;
      f.body.rotation.x = Math.sin(f.bob * .47) * (fl ? .02 : .005) * idle; f.body.rotation.z = Math.sin(f.bob * .63 + 1.3) * (fl ? .03 : .01) * idle;
      if (f.lunge > 0) { // eases out to the target, then eases home, leaning only slightly into the blow
        f.lunge -= dt; const p = 1 - Math.max(0, f.lunge) / (f.lungeT || .3), k = (p < .4 ? sm(p / .4) : 1 - sm((p - .4) / .6)) * (f.lungeK ?? .2);
        f.body.position.x += lx * k; f.body.position.z += lz * k; f.body.rotation.x += k * .12;
      }
      if (f.bite > 0) { // Fafnir's bite (Will: more obvious): head pulled back and up, the neck snapping forward onto the target, a shake of the jaws, then back
        f.bite -= dt; const p = 1 - Math.max(0, f.bite) / f.biteT;
        const k = p < .35 ? -.4 * sm(p / .35) : p < .47 ? -.4 + 1.4 * sm((p - .35) / .12) : p < .62 ? 1 : 1 - sm((p - .62) / .38);
        f.body.position.z += k * .12; f.body.rotation.x += k * .04; // the body stays planted; the neck does the biting
        if (p >= .47 && p < .62) f.body.rotation.y = Math.sin(p * 90) * .06;
        if (p >= .47 && !f.bitHit) { f.bitHit = true; this.shake = Math.max(this.shake || 0, .14); const tf = f.unit?.target && this.figs.get('b' + f.unit.target.uid); if (tf) this.ringFx(tf, '#ff7a3a', .8); }
      } else f.body.rotation.y = 0;
      if(f.hollow && f.acts?.cast?.isRunning())f.knock=0;
      if (f.knock > 0) { // a blow pushes it back a little, then it settles where it stood
        f.knock -= dt; const p = 1 - Math.max(0, f.knock) / f.knockT, k = p < .25 ? sm(p / .25) : 1 - sm((p - .25) / .75);
        if (f.recoil && this.arena?.nocturne) {
          const d=f.recoil,s=f.recoilStrength*k;
          f.body.position.x+=(d.x*cy-d.z*sy)*s;
          f.body.position.z+=(d.x*sy+d.z*cy)*s;
        } else if (f.lungeDir) { f.body.position.x -= lx * k * .07; f.body.position.z -= lz * k * .07; }
        f.body.rotation.x -= k * .06; }
      if (this.battle && !this.still) { footwork(this, f, dt, cy, sy, T); flinchFrame(f, dt); }
      if (f.rear > 0) { // Fafnir rears up and back, holds, then pitches forward as the fire comes
        f.rear -= dt; const p = 1 - Math.max(0, f.rear) / f.rearT, k = p < .5 ? sm(p / .5) : (q => 1 - 1.25 * sm(Math.min(1, q / .45)) + .25 * sm(Math.max(0, (q - .45) / .55)))((p - .5) / .5);
        f.body.rotation.x += -.3 * k; f.body.position.y += .1 * Math.max(0, k); }
      if (f.scream > 0) { // the Banshee tips her head back and lifts as she screams, then settles
        f.scream -= dt; const k = Math.sin(sm(1 - Math.max(0, f.scream) / .7) * Math.PI); f.body.rotation.x -= .2 * k; f.body.position.y += .08 * k; }
      if (f.froth) frothTick(f, dt);
      if (f.jewel) jewelTick(f, dt);
      // a champion that can't get at a foe (waiting its turn, or blocked in) taunts now and then (Will, Dec 13): the rigged beasts
      // have their own gesture, the rest hop and shake
      if (!this.battle) f.openT = false; // the Kraken opens each fight with a threat: arms thrashing in front of his face (Will, Dec 13)
      else if (!f.openT && f.acts?.taunt && f.cid === 'kraken' && !this.still) { f.openT = true; if(!attacking(f))playClip(f, 'taunt'); }
      if (!this.battle && !this.still && f.acts && !f.active && f.slot.zone === 'board') {
        // Let a formation breathe between rounds, with independent, quiet gestures.
        f.restIn = (f.restIn ?? (2.4 + f.bob % 5)) - dt;
        if (f.restIn <= 0) {
          f.restIn = 8 + Math.random() * 7;
          if (f.acts.watch) playClip(f, 'watch');
          else if (f.acts.salute) playClip(f, 'salute');
        }
      }
      if (u && this.battle && !f.dead && !this.still && u.alive) {
        const busy = f.walking || f.lunge > 0 || f.bite > 0 || f.rear > 0 || f.reach || u.stun > 0 || (f.to && Math.hypot(f.to.x - f.g.position.x, f.to.z - f.g.position.z) > .05);
        if (f.lastAct == null || busy) f.lastAct = T; f.tauntCd = (f.tauntCd ?? Math.random() * 1.5) - dt;
        if (T - f.lastAct > 2.2 && f.tauntCd <= 0 && !attacking(f)) {
          f.tauntCd=4+Math.random()*2;
          const choices=['watch','display','salute','taunt'].filter(n=>f.acts?.[n]);
          f.gestures=(f.gestures??0)+1;
          if(choices.length) playClip(f,choices[f.gestures%choices.length]);
        }
      }
      if (f.taunt > 0) { f.taunt -= dt; const p = 1 - Math.max(0, f.taunt) / f.tauntT;
        f.body.position.y += .16 * Math.sin(Math.min(1, p / .4) * Math.PI) + .05 * Math.sin(Math.min(1, Math.max(0, (p - .45) / .3)) * Math.PI); f.body.rotation.y += Math.sin(p * 28) * .22 * (1 - p); }
      f.body.scale.setScalar(f.size);
      if (f.weakM) { const w = f.weakM; w.userData.t += dt; w.rotation.z += dt * 1.5; w.position.y = .15 + Math.sin(T * 3) * .05; w.material.opacity = .8 * Math.min(1, (w.userData.life - w.userData.t) * 2);
        if (w.userData.t >= w.userData.life || f.dead) { f.g.remove(w); w.geometry.dispose(); w.material.dispose(); f.weakM = null; } }
      if (f.an) aim(f, T, dt, this.still);
      if (f.ink) { const p = Math.sin(T * 1.1 + String(f.key).length) * .5 + .5; f.ink.scale.setScalar((f.dead ? 1.25 : 1) * (.92 + .16 * p)); f.ink.material.opacity = f.fade === undefined ? .5 : .5 * f.fade; }
      restoreWings(f);
      f.tide?.restore();
      if (f.mixer && !this.still) { if (f.to) { f.dtLast = dt; walkClip(f); } f.performance?.restoreAim?.(); straighten(f); f.mixer.update(dt); if (f.look) lookTick(f, dt, this, T); if (f.reach) { const tg = f.reach.tgt; if (stepReach(f, dt) && tg) { this.shake = .28; this.ringFx(tg, '#9fe8ff', 1.1); this.ringFx(tg, '#ffffff', .7, .05); } } }
      if (f.act || f.hurt || f.fall) perform(this, f, dt); // its own bends, before the effects that hang on its joints
      if((f.performance || f.combat) && f.acts && !this.still && f.g.visible){
        const take=f.active || (f.walking && f.acts.walk) || f.acts.idle;
        if(take){
          const clip=take.getClip();
          if(f.performance?.damavand && f.star===3){
            const target=this.battle && !f.dead && u?.alive && u.target?.alive && !u.target.hidden ? this.byUid(u.target.uid) : null;
            const point=target && !target.dead ? (target.headB || target.g) : null;
            f.performance.update(clip.name,take.time/clip.duration,point,dt);
          }else f.performance?.update(clip.name,take.time/clip.duration);
          f.combat?.update(dt,clip.name,take.time,f.dead?Math.max(0,1-3*(f.deadT||0)):1);
        }
      }
      if (f.ossuaryStrike && !this.still) ossuaryFrame(f);
      if (f.bullStrike && !this.still) bullFrame(f);
      if (f.gateStrike && !this.still) gateFrame(f);
      if(f.air || (u && this.battle && airborne(f)))fly(this,f,dt);
      if(f.skyFire && f.g.visible)f.skyFire.update(this.still?0:dt);
      if(f.jinn && !this.still && f.g.visible)f.jinn.update(dt);
      if (f.dead && f.fall) f.deadT = f.fall.t; // its own death: signatures.js, below
      else if (f.dead) { // the gates of hell open under it and it drops through, upright, then they close (Will, Dec 13)
        // First it buckles (knees go, it pitches over to one side) so the blow reads as fatal; then it drops through.
        f.deadT = (f.deadT || 0) + dt * (this.slowMo > 0 ? .6 : 1); const t = f.deadT, b = f.slump ? sm(Math.min(1, t / .42)) : 0;
        f.body.rotation.x = b * .5; f.body.rotation.z = b * .38 * (f.slump || 0);
        const s = t < .45 ? 0 : sm(Math.min(1, (t - .45) / .55)); f.g.position.y = -b * .14 * (f.size || 1) - s * s * 1.7 * (f.size || 1); f.fade = 1 - s;
        f.body.rotation.y = s * 1.2; if (t > 1) f.g.visible = false; } else { f.g.position.y = 0; if (f.cheer) cheerFrame(f, dt); }
      if (f.lay) settle(f); // ... and the weight of the whole body, after everything that places it
      if (u && this.battle) {
        if (u.alive && !f.dead) f.g.visible = true;
        fillBar(f, 0, u.hp / u.maxhp, dt); fillBar(f, 1, u.mana / u.maxMana, dt);
        markTag(f, 'sh', u.shield > 0); markTag(f, 'stun', u.stun > 0);
        windup(this, f, u, T);
      } else if (f.wind) dropWind(this, f);
      f.tide?.update(dt);
      f.eclipse?.update(dt);
      f.voidFx?.update(dt);
      f.seaFx?.update(dt);
      if (!this.still && f.acts && !f.seaFx && !f.voidFx && !f.eclipse && !f.tide && !f.nasRig && !f.hollow && !f.jinn && !(f.combat && f.cid==='kraken')) fourthAura(this, f, T);
      if (f.rankAura) {
        if (f.dead) { f.rankAura.dispose(); f.rankAura = null; }
        else {
          f.rankAura.group.visible = f.g.visible;
          f.rankAura.update(T, !this.still, this.battle ? (attacking(f) ? .34 : .64) : f.slot?.zone === 'bench' ? .72 : 1, this.R.domElement.height);
        }
      }
      const seen = f.g.visible ? f.fade : 0; if (f.seen !== seen) f.el.style.opacity = f.seen = seen;
    }
    if(!this.still)tickNasnas(this,elapsed,this.lite);
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const x = this.fx[i], dt = elapsed; x.t += dt; const k = Math.min(1,x.t / x.life);
      if (x.kind === 'shot') {
        if(x.target?.air)airPoint(x.target,x.to,.55);
        x.m.position.lerpVectors(x.from,x.to,k);
        x.m.position.y+=Math.sin(k*Math.PI)*.4;
      }
      else if (x.kind === 'throat') { x.src.getWorldPosition(x.m.position); x.m.scale.setScalar(.4 + 1.6 * k * k); x.m.material.opacity = .25 + .75 * k; }
      else if (x.kind === 'fire') { if (x.src && k <= 0) { x.src.getWorldPosition(x.from); x.from.addScaledVector(x.dir, .22 * (x.a.size || 1)); } // until it leaves, it sits at his jaws
        x.m.visible = k > 0; const q = Math.max(0, k); x.m.position.lerpVectors(x.from, x.to, Math.min(1, q * 1.3)); x.m.scale.setScalar(.6 + q * 1.6); x.m.material.opacity = 1 - q * q; }
      else if (x.kind === 'arm') { // reach out to where the catch stood, then shrink back to the Kraken as the catch slides in
        const s = x.a.g.position.clone().setY(.35), e = (k < .35 ? x.from : x.from.clone().lerp(s, (k - .35) / .65)).clone().setY(.4), d = e.clone().sub(s), L = d.length() * (k < .35 ? k / .35 : 1);
        x.m.position.copy(s).addScaledVector(d.normalize(), L / 2); x.m.scale.set(1, Math.max(.01, L), 1); x.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); }
      else if (x.kind === 'ring') { x.m.visible = k > 0; x.m.scale.setScalar(1 + Math.max(0, k) * 2.2 * x.s); x.m.material.opacity = 1 - Math.max(0, k); }
      else if (x.kind === 'bolt') x.m.material.opacity = 1 - k;
      else if (x.kind === 'hell') { // opens fast, holds while the champion falls in, then shuts; embers rise out of it
        const o = k < .2 ? sm(k / .2) : k < .7 ? 1 : 1 - sm((k - .7) / .3), [pit, rim, glow, em] = x.m.children;
        pit.scale.setScalar(Math.max(.001, o)); rim.scale.setScalar(Math.max(.001, o)); rim.rotation.z += dt * 1.6; glow.scale.setScalar(Math.max(.001, o * 1.15));
        glow.material.opacity = .55 * o * (.85 + .15 * Math.sin(x.t * 30)); rim.material.opacity = o;
        const P = em.geometry.attributes.position, V = em.userData.v; for (let j = 0; j < V.length; j++) { P.setY(j, P.getY(j) + V[j] * dt); P.setX(j, P.getX(j) * (1 + dt * .6)); P.setZ(j, P.getZ(j) * (1 + dt * .6)); }
        P.needsUpdate = true; em.material.opacity = k < .15 ? k / .15 : 1 - sm((k - .15) / .85); }
      else if (x.kind === 'gen') x.upd(x, k, dt);
      else if (x.kind === 'flash') { x.m.scale.setScalar(.6 + k * 1.2); x.m.material.opacity = .85 * (1 - k); }
      if (k >= 1) { this.release(x); this.fx.splice(i,1); }
    }
    if (this.pods && this.pods.visible && !this.still) { for (const t of this.podTurn) t.rotation.y += dt * .35; krakenPoolTick(dt); for (const x of this.podMix) x.update(dt); }
    if (this.observe && !this.still) this.observe(T);
    if (this.rival?.observe && !this.still) this.rival.observe(T);
    if (this.arena && !this.still) {
      this.arenaTime = T;
      this.arena.lighting?.(this,T);
      this.arena.update(T,this.gardenLight?.(T) || 0);
    }
    if (this.intro != null && this.home) { // the sweep in: from low over the scenery, round and up to the floor
      this.intro += dt; const k = Math.min(1, this.intro / 2.6), e = 1 - Math.pow(1 - k, 3), ang = (1 - e) * .55;
      const from = new THREE.Vector3(Math.sin(ang) * this.home.z * 1.15, 2.4, Math.cos(ang) * this.home.z * 1.15);
      this.C.position.lerpVectors(from, this.home, e); this.C.lookAt(v.set(0, 2.2, -8).lerp(this.look, e));
      if (k >= 1) { this.intro = null; this.C.position.copy(this.home); this.C.lookAt(this.look); }
    }
    if (this.shake > 0 && this.intro == null && this.home) { // the Kraken's slam jolts the view for a moment
      this.shake -= dt; const a = this.still ? 0 : .07 * Math.max(0, this.shake) / .28;
      this.C.position.copy(this.home).add(v.set((Math.random() - .5) * a, (Math.random() - .5) * a, 0)); this.C.lookAt(this.look);
      if (this.shake <= 0) { this.C.position.copy(this.home); this.C.lookAt(this.look); }
    }
    if (this.drift && this.intro == null && !(this.shake > 0) && this.home && !this.still) { // an optional slow sway of the view (the modes prototype's fights)
      const a = Math.sin(T * .13) * this.drift, dx = this.home.x - this.look.x, dz = this.home.z - this.look.z;
      this.C.position.set(this.look.x + dx * Math.cos(a) + dz * Math.sin(a), this.home.y, this.look.z - dx * Math.sin(a) + dz * Math.cos(a)); this.C.lookAt(this.look);
    }
    if(this.algolCues?.size)tickAlgol(this,elapsed);
    this.battleLight?.tick(elapsed);
    this.paintFrame(rect, v);
  }

  // Resizing clears the WebGL buffer, even when the fight is paused. Paint the
  // same pose and project its overlays with the freshly updated camera matrix.
  paintFrame(rect = this.span(), v = new THREE.Vector3()) {
    const back=this.finishers?.closer();
    try{
      if(this.algolCues?.size)return paintUnmask(this,()=>this.paintBoard(rect,v));
      this.paintBoard(rect,v);
    }finally{back?.()}
  }
  // A finishing move's film covers the whole frame: draw it and its sparks, and leave the court and its shadows alone.
  paintFilm() {
    this.battleLight.paint(this.C,this.finishers);
    const {layers}=this.C,mask=layers.mask,{shadowMap}=this.R,auto=shadowMap.autoUpdate;
    layers.set(FILM);shadowMap.autoUpdate=false;
    try{this.R.render(this.S,this.C)}
    finally{layers.mask=mask;shadowMap.autoUpdate=auto}
  }
  paintBoard(rect,v) {
    if(this.finishers?.covers)return this.paintFilm();
    this.arena?.placeShadows?.(this.figs);
    this.battleLight?.paint(this.C,this.finishers?.on?this.finishers:null);
    chooseDetail(this);
    this.backstage?.tick();
    // On a phone the perimeter view can put the camera more than forty
    // units from the court. Keep the fog at the same depth past the tiles.
    const fog=this.wideRoc && this.battle ? this.S?.fog : null;
    const retreat=fog && this.look && !this.cameraChoices?.orbit
      ? Math.max(0,this.C.position.distanceTo(this.look)-17) : 0;
    // the camera's jolt on a heavy blow: offset for this frame's render only, so no camera mode is ever moved
    targetLine(this, this.lastDt || .016);
    const pulled = pullIn(this, this.lastDt || .016, this._pull ??= new THREE.Vector3());
    const jolt = this.jolt > 0 && !this.still ? this.jolt : 0, shift = this._jolt ??= new THREE.Vector3();
    if (jolt) { this.jolt -= this.lastDt || .016; const a = .06 * Math.min(1, jolt / .17); shift.set((Math.random() - .5) * a, (Math.random() - .5) * a, (Math.random() - .5) * a * .5); this.C.position.add(shift); this.C.updateMatrixWorld(); }
    try {
    if(this.arena?.paint) this.arena.paint();
    else if(retreat){
      const {near,far}=fog;
      fog.near=near+retreat;fog.far=far+retreat;
      try{this.R.render(this.S,this.C)}
      finally{fog.near=near;fog.far=far}
    }else this.R.render(this.S,this.C);
    holdShaders(this.R, this.C, this.S);
    } finally { if (jolt) { this.C.position.sub(shift); this.C.updateMatrixWorld(); } pulled?.(); }
    for (const f of this.figs.values()) {
      airPoint(f,v,tagHeight(f,f.air?.94:1.25)).project(this.C);
      const x = (v.x + 1) / 2 * rect.width, y = (1 - v.y) / 2 * rect.height;
      if (!f.at || Math.abs(f.at.x - x) + Math.abs(f.at.y - y) > .02) { f.at = {x, y}; f.el.style.transform = `translate(${x}px,${y}px)`; }
    }
    for (const x of this.fx) if (x.kind === 'num') {
      const k = Math.min(1, x.t / x.life);
      airPoint(x.f,v,tagHeight(x.f,x.f.air?.83:1.1)).project(this.C);
      x.el.style.transform = `translate(${(v.x + 1) / 2 * rect.width + x.dx}px,${(1 - v.y) / 2 * rect.height - k * 40 - (x.slot || 0) * 17}px)${x.big ? ` scale(${1 + .35 * Math.max(0, 1 - x.t / .18)})` : ''}`;
      x.el.style.opacity = 1 - k * k;
    }
  }
}

// ---------------------------------------------------------------------- placeholders
// A small sculpture per kind, in the creature's own two colours, facing +z. Swapped out when a model exists.
export function placeholder(d) {
  const [c1, c2] = d.look.map(c => new THREE.Color(c));
  const M = c => new THREE.MeshStandardMaterial({color: c, roughness: .6, metalness: .08, flatShading: true});
  const body = M(c1), acc = M(c2), eye = eyeMat(d);
  const g = new THREE.Group(), add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const eyes = (y, z, w = .09) => { add(new THREE.SphereGeometry(.035, 6, 4), eye, -w, y, z); add(new THREE.SphereGeometry(.035, 6, 4), eye, w, y, z); };
  switch (d.kinds[0]) {
    case 'beast':
      add(new THREE.CapsuleGeometry(.2, .32, 3, 8), body, 0, .36, 0, Math.PI / 2);
      add(new THREE.IcosahedronGeometry(.17, 0), body, 0, .52, .3);
      add(new THREE.ConeGeometry(.04, .18, 5), acc, -.1, .68, .3, 0, 0, .5); add(new THREE.ConeGeometry(.04, .18, 5), acc, .1, .68, .3, 0, 0, -.5);
      for (const [x, z] of [[-.12, .18], [.12, .18], [-.12, -.18], [.12, -.18]]) add(new THREE.CylinderGeometry(.045, .04, .26, 6), body, x, .13, z);
      eyes(.55, .45, .07); break;
    case 'serpent': {
      const pts = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2.2; pts.push(new THREE.Vector3(Math.cos(a) * .24 * (1 - i / 22), .08 + i / 14 * .55, Math.sin(a) * .24 * (1 - i / 22))); }
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .075, 7), body, 0, 0, 0);
      const h = add(new THREE.ConeGeometry(.11, .26, 6), acc, pts[14].x, .72, pts[14].z + .08, Math.PI / 2.4); h.lookAt(0, .7, 1);
      eyes(.75, pts[14].z + .14, .05); break;
    }
    case 'winged':
      add(new THREE.SphereGeometry(.2, 7, 5), body, 0, .42, 0).scale.set(1, 1.15, 1.25);
      add(new THREE.ConeGeometry(.06, .2, 5), acc, 0, .52, .27, Math.PI / 2);
      add(new THREE.BoxGeometry(.5, .025, .26), acc, -.32, .55, -.02, 0, 0, .45); add(new THREE.BoxGeometry(.5, .025, .26), acc, .32, .55, -.02, 0, 0, -.45);
      add(new THREE.ConeGeometry(.12, .3, 4), body, 0, .35, -.3, -Math.PI / 2.2);
      eyes(.56, .19, .08); break;
    case 'guardian':
      add(new THREE.BoxGeometry(.46, .42, .34), body, 0, .34, 0);
      add(new THREE.BoxGeometry(.26, .22, .24), body, 0, .66, .03);
      add(new THREE.BoxGeometry(.6, .1, .2), acc, 0, .56, 0);
      add(new THREE.CylinderGeometry(.06, .06, .2, 6), body, -.13, .07, 0); add(new THREE.CylinderGeometry(.06, .06, .2, 6), body, .13, .07, 0);
      eyes(.68, .16, .06); break;
    case 'trickster':
      add(new THREE.CylinderGeometry(.11, .2, .5, 7), body, 0, .3, 0);
      add(new THREE.SphereGeometry(.15, 8, 6), body, 0, .66, 0);
      add(new THREE.ConeGeometry(.15, .38, 6), acc, 0, .92, -.02, -.25);
      add(new THREE.TorusGeometry(.17, .02, 4, 16), acc, 0, .32, 0, Math.PI / 2);
      eyes(.67, .13, .055); break;
    default: // deathless
      add(new THREE.CapsuleGeometry(.17, .46, 3, 8), body, 0, .42, 0);
      add(new THREE.ConeGeometry(.2, .36, 7, 1, true), acc, 0, .82, -.02);
      add(new THREE.ConeGeometry(.26, .28, 7), acc, 0, .12, 0);
      eyes(.72, .14, .06);
  }
  // a second kind shows as a small emblem on the back
  if (d.kinds[1]) add(new THREE.OctahedronGeometry(.07, 0), new THREE.MeshStandardMaterial({color: new THREE.Color(KINDS[d.kinds[1]].col), emissive: new THREE.Color(KINDS[d.kinds[1]].col), emissiveIntensity: .4}), 0, .75, -.25);
  return g;
}
