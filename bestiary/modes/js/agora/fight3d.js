// =====================================================================
// AGORA · MODES PROTOTYPE — fights on the Bestiary's own 3D floor, shared by the Agora modes page and the Oracle.
// The same board, models, arenas and animations as the live Bestiary, loaded only when first needed. With no WebGL,
// or with the Cards button (remembered), play3d() returns false and the page uses its flat card floor. ?flat=1 forces cards.
// The page needs the #arena3d block (see agora.html) and css/fight3d.css.
// =====================================================================
import {readMix,createSoundscape} from './nocturne-sound.js';
import {createVoices,hasVoice} from '../../../js/creature-voices.js';
import {HIT} from '../../../js/finishers/stage.js';
import {playFor, cue, musicBase, toggleMusic as switchSound, musicOn, scoreVolume} from '../../../js/music.js';
import {framing, planningFraming, nocturneZoom} from '../../../js/framing.js';
import {HALF} from '../../../js/sim.js';
import {startMeter} from '../../../js/fight-stats.js';
import {byId} from '../../../js/data.js';
import {showTarget, finale} from '../../../js/readability.js';
import {isNocturne, applyArenaPresentation} from '../arena-theme.js';
import {createCameraChoices, matchCameraPose, courtCameraPose, flightCameraPose, adjustOrbit, COURT_VIEWS} from '../../../js/camera-views.js';
import {createFightCamera, FIGHT_VIEWS, home as homeLens, useLens, zoomLens, turnedPose, keepCourt, takeTurn, turnBy, cutaway, veil} from '../../../js/fight-camera.js';
import {flights} from '../../../js/sky-paths.js';
import {reducedMotion} from '../../../js/display.js';
import {makeMarks} from '../../../js/boss-marks.js';
import {makeLine} from '../../../js/horizon-line.js';
musicBase('../');
export {playFor, cue, musicOn};

const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const GAME_CAMERAS = /\/agora\.html$/.test(location.pathname);
export const FLAT = 'agora-modes-flat';
let B3 = null, b3fail = Q.get('flat') === '1' || localStorage.getItem(FLAT) === '1', skip = false, spd = () => 1, setSpd = null;
export let b3on = false;
export const tall = () => innerHeight > innerWidth;

// Load the underwater sets only for this match. A missing WebGL module
// must never take down combat, saving, or the ordinary regional courts.
let branch = null, makeCourt = null;
const SAGA_ARENAS = {
  sanctuary:         {path: '../../../js/saga/sanctuary.js',       label: 'the Drowned Shrine'},
  'buried-treasury': {path: '../../../js/saga/buried-treasury.js', label: 'the Buried Treasury'},
  'sun-court':       {path: '../../../js/saga/sun-court.js',       label: 'the Sun Court'},
  'ishtar-gate':     {path: '../../../js/saga/ishtar-gate.js',     label: 'the Ishtar Gate'},
  'black-land':      {path: '../../../js/saga/black-land.js',      label: 'the Black Land'},
  'salt-road':       {path: '../../../js/saga/salt-road.js',       label: 'the Salt Road'},
  'last-pool':       {path: '../../../js/saga/last-pool.js',       label: 'the Last Pool'},
  'house-of-stone':  {path: '../../../js/saga/house-of-stone.js',  label: 'the House of Stone'},
  'sealed-door':     {path: '../../../js/saga/sealed-door.js',     label: 'the Sealed Door'},
  ...Object.fromEntries(['', '-2', '-3', '-4', '-5'].map(n => ['horizon' + n, {path: `../../../js/saga/horizon${n}.js`, label: 'the Horizon'}])), // Giza, five times in one night
  'salt-sea':        {path: '../../../js/saga/salt-sea.js',        label: 'the salt sea'},      // the bosses' two (boss.js)
  'black-night':     {path: '../../../js/saga/black-night.js',     label: 'the Black Land by night'},
};
const sagaLoaded = new Map();
// The Sundering Depths ('shrine') keep one camera, set in stone, in planning and in fights (Will, Dec 20: "the camera angle keeps
// changing on the seafloor ... we just need one set in stone camera angle"). No views or turning there while planning; you can
// still zoom in and move about. Saga's painted arenas keep the same rule. Fights have their own camera on every map
// (js/fight-camera.js; Will, Dec 26: "i'm really, really zoomed out and can hardly see the fight").
export const fixedCamera = () => (branch==='shrine' || !!SAGA_ARENAS[branch]) && B3?.arenaTheme==='sundering';
const VIEW_KEY = 'agora-fight-view', TOUCH_VIEW_KEY = 'concord.agora-fight-view.touch';
// Concord's touch users start with the entire board. Keep a distinct choice
// so explicitly selecting Action, or switching to desktop, is not overridden.
const concordTouch = () => !!window.CONCORD?.combatSound && matchMedia('(pointer:coarse)').matches;
const fight = createFightCamera({
  get: () => { try { return localStorage.getItem(concordTouch() ? TOUCH_VIEW_KEY : VIEW_KEY) || (concordTouch() ? 'whole' : null); } catch { return concordTouch() ? 'whole' : null; } },
  set: id => { try { localStorage.setItem(concordTouch() ? TOUCH_VIEW_KEY : VIEW_KEY, id); } catch {} },
});
const concordWhole = () => !!window.CONCORD?.combatSound && fight.view.id === 'whole';
let planLens = homeLens(); // zooming and moving about while planning; the shop, the tiles and the taps all follow it
const fighting = () => !planHost && B3?.cameraChoices?.phase === 'combat';
const painted = () => !!B3?.arena?.film;
export async function openSundering(level) {
  const was=branch; branch=level;
  if (SAGA_ARENAS[level]) {
    if (!sagaLoaded.has(level) && !b3fail) {
      try { const m=await import(SAGA_ARENAS[level].path); await m.prepare('../'); sagaLoaded.set(level, m); }
      catch(error) { console.warn('Could not load ' + SAGA_ARENAS[level].label, error); }
    }
    if (B3 && was && was!==level) { B3.arenaMode=null; B3.cameraChoices?.reset(); planLens = homeLens(); syncCameraControls(); } // starting again from another arena
    return;
  }
  if (branch && !makeCourt && !b3fail) {
    try { makeCourt=(await import('../../../js/sundering/arena.js')).makeArena; }
    catch(error) { console.warn('Could not load The Sundering',error); }
  }
  if (B3?.arenaTheme==='sundering' && branch) B3.arena.align(branch);
}
// The finale walks through all five arenas. The next one is fetched while the last act is played, and swapped behind a curtain.
export async function fetchArena(level) {
  if (!SAGA_ARENAS[level] || sagaLoaded.has(level) || b3fail || flatOn()) return;
  try { const m = await import(SAGA_ARENAS[level].path); await m.prepare('../'); sagaLoaded.set(level, m); }
  catch (error) { console.warn('Could not load ' + SAGA_ARENAS[level].label, error); }
}
export async function changeArena(level) {
  if (branch === level || b3fail || flatOn()) return;
  if (level === 'shrine') { if (!makeCourt) { branch = level; await openSundering(level); if (!makeCourt) return; } } // the Descent ends on the Sundering's own lower floor
  else await fetchArena(level);
  if (level !== 'shrine' && !sagaLoaded.has(level)) return; // without it the match goes on where it is
  branch = level;
  if (!B3) return;
  B3.arenaMode = null; clearPointers(); B3.cameraChoices?.reset(); planLens = homeLens(); syncCameraControls(); // setSceneArena builds the new one on the next drawing
}
let sea = [0, 0];
export function seaLevel(mine, theirs) { sea = [mine, theirs]; B3?.arena?.sea?.(...sea); }
let crops = [];
// the Black Land: [{c, r, open}] for every square that is a field, on either half
export function fieldTiles(list) { if (list.length === crops.length && list.every((f, i) => f.c === crops[i].c && f.r === crops[i].r && !!f.open === !!crops[i].open)) return; crops = list.map(f => ({c: f.c, r: f.r, open: !!f.open})); B3?.arena?.fields?.(crops); }
export async function crossSundering(sequence, next, auto=false) {
  const arena=B3?.arenaTheme==='sundering' ? B3.arena : null;
  if (arena && !auto && !b3fail && !B3.still && !reducedMotion()) {
    soundPause(true);
    scoreVolume(0);
    try {
      for(const kind of sequence) await arena.play(kind);
    } catch(error) {
      console.warn('Cinematic interrupted, continuing the match',error);
    } finally {
      soundPause(false);
      balance();
    }
  }
  branch=next;
  arena?.align(next);
  planLens = homeLens();
  if (fixedCamera()) { clearPointers(); B3.cameraChoices?.reset(); syncCameraControls(); }
  // Re-frame for the new depth at once: the shrine's framing keeps the sleeping face on the wall in view. Without this
  // the gate's framing stayed on after the fall and cropped the face off the top (Will, Dec 18).
  if (B3 && b3on) { if (planHost) framePlan(B3, planWhole); else frameFight(B3); }
}
function setSceneArena(board, region, phase) {
  if(board.cameraChoices?.phase!==phase)clearPointers();
  board.cameraChoices?.court(isNocturne());
  board.cameraChoices?.enter(phase);
  const theme = applyArenaPresentation(region);
  const build = SAGA_ARENAS[branch] ? sagaLoaded.get(branch)?.makeArena : branch && makeCourt;
  if (build) {
    const was = board.arena;
    board.setArena(region, theme, b=>build(b,branch,effects));
    if (board.arena !== was) { board.arena.sea?.(...sea); board.arena.fields?.(crops); board.arena.walls?.(laid, true); }
  } else {
    board.setArena(region, theme);
    board.nocturne?.(isNocturne());
  }
  // One continuous set of lights, fog and water through the handover.
  board.setArenaPhase(isNocturne() && phase === 'planning' ? 'combat' : phase);
}

// ------------------------------------------------------------------ sound: the region's songs (music.js) and Agora's own sound effects
// A short struck partial, a falling pair on a shield, a rising fifth on revival.
// Build the context on an actual gesture. Browsers with no audio support keep playing.
let instrument, lastAccent=-Infinity, courtAudio, phase='', paused=false;
const mix=readMix(localStorage),playing=new Set();
const active=()=>!!phase && isNocturne();
// In linked Concord, its master gain governs all game effects independently
// of the shared score. Standalone Agora retains the existing music/sound gate.
const effects=()=>{
  const shared=window.CONCORD?.combatSound;
  if(shared ? !shared.level() : !musicOn()) return 0;
  return active()?(document.hidden?0:mix.effects/100):1;
};
function balance(){
  const night=active(),hidden=!!document.hidden;
  scoreVolume(night?(hidden?0:mix.music/100):1);
  for(const a of playing)a.volume=a.level*effects();
  if(courtAudio&&(!night||!musicOn()||!mix.court)){
    courtAudio.dispose();courtAudio=null;
  }
  if(night&&instrument&&musicOn()&&mix.court&&!courtAudio){
    try{courtAudio=createSoundscape(instrument)}catch{/* optional on older audio devices */}
  }
  courtAudio?.set(night?phase:'',musicOn()&&!hidden&&!paused?mix.court:0);
}
export function soundPhase(next){
  const name=isNocturne()?next:'';
  if(name===phase)return;
  phase=name;paused=false;balance();
  if(name==='combat')courtAudio?.strike(name);
}
export function soundPause(value){
  if(!active()||paused===value)return;
  paused=value;balance();
}
export function soundResult(winner){
  if(!active())return;
  soundPhase('settled');
  courtAudio?.strike(winner==='A'?'win':winner==='B'?'loss':'draw');
}
export function toggleMusic(){
  const on=switchSound();
  if(on)prime();
  balance();
  return on;
}
export const soundLevels=()=>({...mix});
export function setSoundLevel(key,value){
  if(!Object.hasOwn(mix,key)||!Number.isFinite(value))return;
  mix[key]=Math.max(0,Math.min(100,Math.round(value)));
  try{localStorage.setItem('nocturne-mix',JSON.stringify(mix))}catch{}
  balance();
}
document.addEventListener?.('visibilitychange',balance);
window.addEventListener('pagehide',()=>{courtAudio?.dispose();courtAudio=null});
window.addEventListener('pageshow',balance);
function prime() {
  if ((!musicOn() && !window.CONCORD?.combatSound?.level()) || !window.AudioContext) return;
  B3?.arena?.unlock?.();
  try {
    instrument ||= new AudioContext();
    if(instrument.state==='suspended') instrument.resume().catch(()=>{});
    if(!courtAudio&&active()&&mix.court)balance();
  } catch { /* browser policy */ }
}
// Android only counts a touch as a gesture once the finger lifts.
for(const gesture of ['pointerdown','pointerup','click','keydown'])window.addEventListener(gesture,prime);
function accent(kind) {
  const ctx=instrument;
  if (!effects() || !ctx || ctx.state!=='running' || ctx.currentTime-lastAccent<.21) return;
  lastAccent=ctx.currentTime;
  const tones=kind==='rise'?[392,587]:kind==='block'?[440,293]:[660,988];
  tones.forEach((hz,i)=>{
    const source=ctx.createOscillator(), gain=ctx.createGain(), t=ctx.currentTime+i*.044;
    source.frequency.value=hz; source.type=kind==='block'?'triangle':'sine';
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.032*effects(),t+.007);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.23);
    source.connect(gain).connect(ctx.destination); source.start(t);source.stop(t+.24);
    source.onended=()=>{source.disconnect();gain.disconnect()};
  });
}
// Each creature's own sounds (js/creature-voices.js). They share the one audio context and the Combat & shop level.
const voices=createVoices({context:()=>instrument,level:effects});
// left to right as the player sees it
const panOf=f=>{
  const b=B3;if(!b?.C || !f)return 0;
  const e=b.C.matrixWorldInverse.elements,p=f.g.position,x=e[0]*p.x+e[4]*p.y+e[8]*p.z+e[12];
  return Math.max(-.5,Math.min(.5,x*.09));
};
const say=(f,part,o)=>!!f && voices.play(f.cid,part,{star:f.star||1,pan:panOf(f),speed:B3?.playbackRate||1,...o});
const SFX = {}, sfxAt = {};
export function sfx(n, vol = .5, rate = 1) {
  if (!effects()) return; const now = performance.now(); if (sfxAt[n] && now - sfxAt[n] < 70) return; sfxAt[n] = now;
  const cue=n==='damavand'?'zahhak':n==='nasnas'?'nasnas':null;
  const url=n==='ruby'?'../ranks/nocturne/bahamut-lance.wav':n==='algol'?'../ranks/nocturne/ghoul-unmask.wav':cue?'../ranks/nocturne/'+cue+'-cast.wav':'../../audio/sfx/' + n + '.mp3';
  const a = (SFX[n] = SFX[n] || new Audio(url)).cloneNode(); a.level=vol; a.volume=vol*effects();
  if(cue||n==='ruby')a.playbackRate=Math.max(.5,Math.min(4,rate));
  playing.add(a);
  a.onended=a.onerror=()=>playing.delete(a);
  a.play().catch(()=>playing.delete(a));
}
export const pick3 = n => n + Math.floor(Math.random() * 3);

// Sounds for the footwork (Will, Dec 18): drawn in Web Audio, so they need no files. A dodge is a short rush of air,
// a block or a blade lock rings like steel on steel (a lock grinds as well), and a heavy blow lands with a low thud.
let hiss, voiceAt={};
function noise(ctx){
  if(hiss?.sampleRate===ctx.sampleRate)return hiss;
  const n=ctx.sampleRate*.6|0;hiss=ctx.createBuffer(1,n,ctx.sampleRate);const d=hiss.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
  return hiss;
}
export function moveSound(kind,delay=0,strength=1){
  const ctx=instrument,v=effects()*strength;
  if(!v||!ctx||ctx.state!=='running')return;
  const t0=ctx.currentTime+Math.max(0,delay);
  if(voiceAt[kind]>t0-.08)return;voiceAt[kind]=t0;
  const out=ctx.createGain();out.gain.value=v;out.connect(ctx.destination);
  const nodes=[out],end=at=>setTimeout(()=>nodes.forEach(x=>x.disconnect()),(at-ctx.currentTime)*1000+80);
  const env=(g,at,peak,attack,life)=>{g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(peak,at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+life)};
  const air=(at,life,from,to,q,peak,type='bandpass')=>{
    const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
    src.buffer=noise(ctx);f.type=type;f.Q.value=q;f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(to,at+life);
    env(g,at,peak,Math.min(.06,life*.4),life);src.connect(f).connect(g).connect(out);src.start(at);src.stop(at+life+.02);nodes.push(src,f,g);
  };
  const tone=(at,hz,to,life,peak,type='sine')=>{
    const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(hz,at);
    if(to!==hz)o.frequency.exponentialRampToValueAtTime(to,at+life*.6);
    env(g,at,peak,.004,life);o.connect(g).connect(out);o.start(at);o.stop(at+life+.02);nodes.push(o,g);
  };
  let last=t0+.3;
  if(kind==='dodge'){const up=Math.random()<.5;air(t0,.24,up?520:2300,up?2300:600,1.3,.16);}
  else if(kind==='block'||kind==='lock'){
    const f=(kind==='lock'?430:560)*(.94+Math.random()*.12);
    for(const [r,a,l] of [[1,.05,.55],[2.76,.034,.36],[5.4,.022,.22],[8.93,.012,.14]])tone(t0,f*r,f*r,l*(kind==='lock'?1.4:1),a,'triangle');
    air(t0,.05,6000,3000,.7,.07,'highpass');
    if(kind==='lock'){tone(t0+.07,f*1.03,f*1.03,.5,.03,'triangle');air(t0+.04,.45,2600,1800,6,.05);last=t0+.9;}
  }
  else if(kind==='finish'){tone(t0,88,27,1.15,.5);tone(t0,176,40,.3,.22,'triangle');air(t0,.7,1500,90,.6,.3,'lowpass');last=t0+1.3;}
  else if(kind==='heavy'){tone(t0,120,42,.4,.34);air(t0,.16,900,180,.8,.18,'lowpass');last=t0+.5;}
  end(last);
}

// In Nocturne this runs on the contact frame, including when a player
// pauses a spell in flight or changes the replay rate.
function contactSound(e,critical=false,source=null){
  const f=B3?.byUid?.(e.u);
  if(critical)accent('crit');
  if (e.t==='block') moveSound('block');
  if (e.t==='crit' || e.t==='rise') accent(e.t);
  else if (e.t === 'die') { if (!say(f,'death')) sfx('ko', .35); }
  else if (e.t === 'dmg') {
    const spell=e.how==='ab',big=critical || e.n >= (f?.unit?.maxhp || Infinity) / 8;
    // A spell has already sounded its landing (onCast), so only its victim answers here. Poison and light make no blow,
    // so nothing thuds: poison bites every second or so, and in a poisoned crowd that was a steady drumming.
    const struck=source && !spell && say(source,'strike',{gain:critical?1.25:big?1.1:.85});
    if (e.how!=='poison') say(f,'hit',{gain:big?1.15:.8});
    const blow=e.how!=='poison' && e.how!=='light';
    if (blow && !struck && !(spell && source && hasVoice(source.cid))) sfx(pick3(spell || e.n >= 120 ? 'punch' : 'thud'), spell || e.n >= 120 ? .3 : big ? .2 : .14);
    if (big) moveSound('heavy', 0, spell || e.n >= 120 ? 1 : .8);
  }
}

// The flat card floor is retired as a choice (Will, Dec 18): it shows only where WebGL fails or for ?flat=1 tests.
try { localStorage.removeItem(FLAT); } catch {}
export function flatOn() { return Q.get('flat') === '1'; }

let loading;
export async function board3d() {
  if (b3fail) return null;
  if (B3) return B3;
  // Planning, setup and a fast first click may all request the same canvas.
  return loading || (loading = initialiseBoard());
}
async function initialiseBoard() {
  try {
    const t = document.createElement('canvas'); if (!(t.getContext('webgl2') || t.getContext('webgl'))) throw new Error('no webgl');
    const [{Board}, {OrthographicCamera}] = await Promise.all([import('../../../js/board.js'), import('three')]);
    const b = new Board($('gl3'), $('ov3'), {base: '../', deferArena: true});
    b.onAlgolReveal=()=>{if(b3on)sfx('algol',.73)};
    b.onRocDive=()=>{if(!skip&&b3on)sfx(pick3('whoosh'),.35)};
    b.onCast=(f,contact)=>{if(!skip&&b3on)say(f,'cast',{contact})};
    b.onContact=(event,critical,source)=>{
      if(skip||!b3on)return;
      contactSound(event,critical,source);
      if(event.t==='die')b.arena?.knockout?.(b.byUid(event.u)?.g.position); // Saga II's gallery stands
    };
    // A finishing move brings its film's own sound, over one deep blow. Until that is decoded, the creature's spell stands in.
    b.onReel=voices.film;
    b.onFinisher=(part,a,v,at)=>{
      if(part==='over')return voices.stopFilm();
      if(skip||!b3on)return;
      if(part==='sound' && !voices.playFilm(a.cid,at))say(a,'cast',{contact:(HIT-at.at)/at.rate,speed:1,gain:1.2});
      else if(part==='land')moveSound('finish',0,.6);
    };
    b.onMove=(kind,f,delay)=>{if(!skip&&b3on)moveSound(kind,delay)};
    b.perspectiveCamera = b.C;
    b.placementCamera = new OrthographicCamera(-4, 4, 4, -4, b.C.near, b.C.far);
    b.cameraChoices = GAME_CAMERAS ? createCameraChoices() : null;
    const onTick = b.onTick;
    b.onTick = dt => {
      onTick?.call(b,dt);
      b.marks?.tick(dt*(b.battle?Math.min(4,b.playbackRate||1):1),b.still);
      const choices = b.cameraChoices;
      // Ease out with takeoff. Nocturne also follows the landing back to
      // planning, while Classic keeps its existing victory close-up.
      if (b.battle && b.flightView != null && !b.still && (!b.battle.over || b.arena?.nocturne)) {
        // Clear the rear rank before the first downstroke peaks. Roc's
        // wider frame already allows for his folded wings at the start.
        const advance=dt*Math.min(4,b.playbackRate || 1)/(b.wideRoc?.55:.26);
        const t=b.battle.over ? Math.max(0,b.flightView-dt/1.48) : Math.min(1,b.flightView+advance);
        const changed=t!==b.flightView;
        b.flightView=t;
        if (changed && !fixedCamera() && !(fighting() && (fight.pose || fight.follows)) && !choices?.orbit && !choices?.rotating) {
          if (choices?.index) poseChoice(b); else compose(b,true);
        }
      }
      driveLens(b, dt);
      if (!choices?.rotating || choices.phase === 'preview') return;
      if (b.still || reducedMotion()) { choices.toggle(true); syncCameraControls(); return; }
      if (choices.tick(dt)) poseChoice(b);
    };
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => { if (planHost && b3on) framePlan(b, planWhole); }).observe($('gl3'));
    }
    const run = b.frame.bind(b);
    let frozen = false, paintedArena = null, paintedMapVersion = -1;
    b.frame = () => {
      if (!b3on) return;
      if (b.watch?.paused) {
        // Discard wall time without advancing the animation clock on resume.
        const elapsed = b.clock.elapsedTime;
        b.clock.getDelta();
        b.clock.elapsedTime = elapsed;
        const arena = b.arena, version = arena?.tileMap?.version;
        if (!frozen || paintedArena !== arena || paintedMapVersion !== version) {
          b.paintFrame(); paintedArena = arena; paintedMapVersion = version;
        }
        frozen = true;
        return;
      }
      frozen = false;
      run();
      paintedArena = b.arena; paintedMapVersion = b.arena?.tileMap?.version;
    }; // draw only while the 3D floor is showing
    b.fit = () => {
      // Every full-screen fit uses Board.resize, which needs a perspective
      // field of view. scene() can call fit directly after phone planning.
      b.C = b.perspectiveCamera; b.C.zoom = 1; bareLens(b.C); b.courtSize = null;
      const r = $('arena3d').getBoundingClientRect();
      if (r.width && r.height) b.resize(r.width, r.height);
    };
    addEventListener('resize', () => { if (!b3on) return; if (planHost) return framePlan(b, planWhole); if ($('arena3d').classList.contains('bg')) frameFight(b, tall() ? .9 : .84); else frameFight(b); });
    $('b3skip').onclick = () => { skip = true; voices.hush(); b.finishers.cancel(); };
    $('b3speed').onclick = () => { if (!setSpd) return; const s = spd() >= 4 ? 1 : spd() * 2; setSpd(s); $('b3speed').textContent = s + '×'; };
    // these pages keep their own nine-place bench, so the Bestiary's eight-place 3D bench is left out
    for (const o of b.S.children) if (o.isMesh && Math.abs(o.position.z - (8 / 2 + 1.35)) < .01) o.visible = false;
    b.benchTiles.forEach(t => { t.visible = false; });
    B3 = window.__b3 = b;
    if (GAME_CAMERAS) { mountBattleCamera(); bindOrbit(); addEventListener('resize', roomForFight); }
  } catch (e) { console.warn('3D floor unavailable, using cards', e); b3fail = true; B3 = null; }
  return B3;
}
// a close framing of the floor (the bench sits empty in a fight) under a slow sway of the view
function compose(b,whole,court) {
  if (SAGA_ARENAS[branch] && b.arenaTheme==='sundering') {
    const saga = sagaLoaded.get(branch); // each arena brings the one camera its picture was taken from
    if (saga) return aimCamera(b, saga.cameraPose(b.C));
  }
  const drowned = branch==='shrine' && b.arenaTheme==='sundering' && !!court;
  // Fit the four corners at the shrine while keeping the arch and the
  // sleeping face in the upper third. Alternate and flight views still
  // use the same live controls and placement rays as every other court.
  const pose=framing(b.C.aspect,b.C.fov,whole,!!b.terrace?.visible);
  let optical=1;
  if(drowned){
    const narrow=1-Math.min(1,Math.max(0,(b.C.aspect-.65)/.57));
    const pitch=.485+.198*narrow, radius=17.8;
    const x=pose.look[0], y=.79, sn=Math.sin(pitch), cs=Math.cos(pitch);
    const height=(4.35*sn+y*cs)/(radius-4.35*cs-y*sn);
    const width=(3.68+Math.abs(x))/(b.C.aspect*(radius-4.35*cs-1.2*sn));
    pose.look=[x,y,0];pose.home=[x,y+radius*sn,radius*cs];
    optical=Math.tan(b.C.fov*Math.PI/360)/Math.max(height/.84,width/.934,.239);
  }
  // Measure HUD clearance from the same baseline in planning and combat.
  if (court) {
    aimCamera(b,pose);
    b.C.zoom=optical;
    b.C.updateProjectionMatrix();
    b.C.zoom=optical*nocturneZoom(b.C,court.width,court.height);
    b.C.updateProjectionMatrix();
    if (drowned) return clearFace(b,court); // one camera here: fliers don't pull it back either
    if (!b.battle || (!b.flightView && !b.wideRoc) || (fighting() && fight.follows)) return;
  }
  poseCamera(b,pose);
}
// While planning in the Sundering Depths the title banner, the round strip and the phone tool rows sit over the top
// of the court. On wide and landscape screens they covered the sleeping face on the wall (Will, Dec 20: "the face
// is missing from the wall"). Pull the view back just enough for the face to sit below the lowest of them.
// Brow to chin of the carved face, in court tiles. Index 1 is the top of the brow.
const FACE = [[-.52,.8,-6.9],[.09,1.72,-6.9],[.7,.8,-6.9]];
// The fit is measured while planning, when the bars are showing, and kept for fights on the same screen so the view
// never jumps between the two.
function clearFace(b,court) {
  const box = b.cv.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const key = court.width + 'x' + court.height;
  if (!planHost) {
    if (b.faceFit?.key === key) { b.C.zoom *= b.faceFit.k; b.C.updateProjectionMatrix(); }
    return;
  }
  b.faceFit = {key, k: 1};
  b.C.updateMatrixWorld();
  const p = b.C.position.clone(), pts = FACE.map(f => p.set(...f).project(b.C).clone());
  const left = box.left + (Math.min(...pts.map(q => q.x)) + 1) / 2 * box.width;
  const right = box.left + (Math.max(...pts.map(q => q.x)) + 1) / 2 * box.width;
  let floor = box.top;
  for (const el of document.querySelectorAll('header.top, header.top *, #tools, #tray')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.right < left || r.left > right || r.bottom > box.top + box.height * .45) continue;
    if (getComputedStyle(el).visibility === 'hidden') continue;
    floor = Math.max(floor, r.bottom);
  }
  const crown = pts[1].y, want = 1 - 2 * (floor + 6 - box.top) / box.height;
  if (crown <= want || crown <= 0 || want <= 0) return;
  b.faceFit.k = Math.max(.68, want / crown);
  b.C.zoom *= b.faceFit.k;
  b.C.updateProjectionMatrix();
}
function poseCamera(b,pose) {
  if (b.battle && (b.flightView || b.wideRoc) && !b.cameraChoices?.orbit && !(fighting() && fight.follows)) // following makes its own room for wings
    pose=flightCameraPose(pose,b.C.aspect,b.C.getEffectiveFOV(),b.flightView,b.wideRoc);
  aimCamera(b,pose);
}
function aimCamera(b,pose) {
  b.look ??= b.C.position.clone(); b.home ??= b.C.position.clone();
  b.look.fromArray(pose.look); b.home.fromArray(pose.home);
  b.C.position.copy(b.home); b.C.lookAt(b.look);
  b.C.updateMatrixWorld();
}
function poseChoice(b) {
  b.intro = null; b.drift = 0;
  if(b.arena?.nocturne){
    poseCamera(b,courtCameraPose(b.C.aspect,b.C.fov,b.cameraChoices,!!b.terrace?.visible));
    return;
  }
  poseCamera(b,matchCameraPose(b.C.aspect,b.C.fov,b.cameraChoices,!!b.terrace?.visible));
}
export const cameraLooking = () => !!planHost && !!B3?.cameraChoices?.looking;
export const cameraViewLabel = () => B3?.cameraChoices?.view.label || 'Board';
function repaintCamera(b) {
  b.arena?.lighting?.(b,b.arenaTime ?? 0);
  b.paintFrame();
}
function changedCamera() {
  const b = B3;
  if (!b?.cameraChoices || !b3on) return;
  b.intro = null; b.drift = 0;
  if (planHost) framePlan(b,planWhole); else frameFight(b);
  syncCameraControls(); repaintCamera(b);
  planHost?.dispatchEvent(new Event('camera-viewchange'));
}
export function cycleCameraView() {
  if (!B3?.cameraChoices || !b3on) return;
  if (fighting()) return chooseFightView(fight.index + 1);
  if (fixedCamera()) return;
  clearPointers(); planLens = homeLens(); B3.cameraChoices.next(); changedCamera();
}
export function returnToBoard() {
  const choices = B3?.cameraChoices;
  if (!choices || (!choices.index && !choices.rotating && !choices.orbit && !zoomedPlan())) return false;
  clearPointers(); planLens = homeLens(); choices.reset(); changedCamera(); return true;
}
// Only scenic views, the bare display and combat can own an orbit gesture.
// A drag on a normal planning board always belongs to the formation.
const pointers=new Map();
let moved=false, blockClick=false, blockTimer;
function clearPointers(){pointers.clear();moved=false;fight.turning=false;}
// view.js says whether a press lands on something it will pick up (a champion, a tray item): that press is a drag, not an orbit.
let grabTest=null;
export function setGrabTest(fn){grabTest=fn;}
function canLook(){
  return !!(B3?.cameraChoices && b3on && isNocturne() && !B3.comparing &&
    (planHost || $('arena3d').classList.contains('on')) && !$('modal').classList.contains('show'));
}
function takeOrbit(){
  const b=B3,c=b.cameraChoices;
  const entering=!c.orbit, tracking=c.rotating;
  if(entering||tracking)c.free(b.home.toArray(),b.look.toArray());
  // Preserve the apparent scale at the board centre when leaving the
  // inset placement camera. Free mode uses distance for further zoom.
  if(entering && b.C.zoom!==1)adjustOrbit(c.orbit,0,0,1/b.C.zoom);
  if(entering || tracking)changedCamera();
}
export function freeCamera(){
  if(!canLook()||fixedCamera())return;
  clearPointers();
  const c=B3.cameraChoices;
  if(c.orbit){
    c.orbit=null;c.rotating=false;c.turn=0;
    if(!c.index)c.index=3;
    changedCamera();
  }
  takeOrbit();
}
function turnOrbit(yaw,pitch) {
  takeOrbit();
  adjustOrbit(B3.cameraChoices.orbit,yaw,pitch);
  poseChoice(B3);
  if(B3.watch?.paused || B3.still)repaintCamera(B3);
}
// ------------------------------------------------------------------ the lens: following the fight, and moving about by hand
function bareLens(C) { if (C.view?.enabled) C.clearViewOffset(); if (C.near !== .1) { C.near = .1; C.updateProjectionMatrix(); } }
// Every frame, and after anything that re-aims the camera: put the lens back on, moved along if it is following.
function driveLens(b, dt) {
  const C = b.C; if (!b.cameraChoices || !C.isPerspectiveCamera) return;
  const inFight = fighting(), film = painted(), still = b.still || reducedMotion();
  if (inFight) {
    if (fight.auto && fight.turn && !still && !film && !fight.turning) { turnBy(fight.turn, Math.min(.05, dt) * .135, 0); aimCamera(b, turnedPose(fight.turn)); }
    if (fight.follows && !b.finishers?.on) { if (C.view?.enabled) C.clearViewOffset(); C.updateMatrixWorld(); fight.follow(b, dt * Math.max(1, Math.min(2, b.playbackRate || 1)), still); }
  }
  useLens(C, inFight ? fight.lens : planHost ? planLens : null);
  const pose = inFight ? fight.pose : null; // the sheet a finishing move is drawn on hangs just in front of the camera
  cutaway(C, b.finishers?.on ? null : pose, film); if (film) b.arena.veil?.(pose ? veil(pose) : 0);
}
// The part of the screen no panel covers, measured when a fight opens and when a panel changes, never per frame.
function roomForFight() {
  if (!fighting() || !b3on) return;
  const W = innerWidth, H = innerHeight, box = q => { const e = document.querySelector(q), r = e?.getBoundingClientRect(); return r?.width && r.height ? r : null; };
  let top = 12, right = 0, foot = 14;
  for (const q of ['.hud3', '#boss']) { const r = box(q); if (r && r.top < H * .3) top = Math.max(top, r.bottom + 6); }
  const m = box('.meter'); if (m) { const aside = (W - m.left) / W, above = m.bottom / H; if (aside < above) right = (W - m.left) * .6; // it only covers the upper corner, so the fight gives way to it in part
    else top = Math.max(top, m.bottom + 6); }
  for (const q of ['#battleCamera', '#b3skip']) { const r = box(q); if (r && r.bottom > H * .7) foot = Math.max(foot, H - r.top + 6); }
  top = Math.min(top, H * .3); foot = Math.min(foot, H * .25);
  fight.free = {l: -.96, r: 1 - 2 * Math.max(.02, right / W), b: -1 + 2 * foot / H, t: 1 - 2 * top / H};
}
function lensMoved() {
  const b = B3, inFight = fighting(), lens = inFight ? fight.lens : planLens;
  if (inFight) fight.held = true;
  useLens(b.C, lens); keepCourt(b.C, lens, painted() && !(inFight && fight.pose)); useLens(b.C, lens);
  if (inFight) cutaway(b.C, fight.pose, painted());
  syncCameraControls(); if (b.watch?.paused || b.still) repaintCamera(b);
}
const onScreen = (x, y) => { const r = B3.cv.getBoundingClientRect(); return {x: (x - r.left) / r.width * 2 - 1, y: 1 - (y - r.top) / r.height * 2}; };
function zoomAt(times, x = innerWidth / 2, y = innerHeight / 2) {
  zoomLens(fighting() ? fight.lens : planLens, times, onScreen(x, y), painted() ? 1 : fighting() && fight.pose ? .75 : .6); lensMoved();
}
function panBy(dx, dy) {
  const lens = fighting() ? fight.lens : planLens, r = B3.cv.getBoundingClientRect();
  lens.x -= 2 * dx / r.width / lens.s; lens.y += 2 * dy / r.height / lens.s; lensMoved();
}
// Turning a fight keeps following it; the pivot is whatever is in the middle of the screen when the hand goes down.
function turnFight(yaw, pitch) {
  const b = B3;
  if (!fight.turning) { takeTurn(fight, b.C, b.look); fight.turning = true; fight.box = null; b.C.zoom = 1; }
  turnBy(fight.turn, yaw, pitch, painted()); b.intro = null; b.drift = 0;
  if (b.C.view?.enabled) b.C.clearViewOffset(); aimCamera(b, turnedPose(fight.turn)); driveLens(b, 0);
  syncCameraControls(); if (b.watch?.paused || b.still) repaintCamera(b);
}
function turnAny(yaw, pitch) { if (fighting()) turnFight(yaw, pitch); else if (!fixedCamera()) turnOrbit(yaw, pitch); }
function chooseFightView(i) { clearPointers(); fight.choose(i); changedCamera(); }
function resetFight() { clearPointers(); fight.reset(); changedCamera(); }
export function cameraKey(e) {
  if(!canLook() || e.altKey || e.metaKey || e.ctrlKey || e.target.matches('input,textarea,select'))return false;
  const k=e.key.toLowerCase(), inFight=fighting();
  if(k==='r' && !e.repeat){if(inFight)dragMode();else freeCamera();return true;}
  if(k==='v' && !e.repeat){cycleCameraView();return true;}
  const zoom={'+':1.1,'=':1.1,'-':1/1.1}[k];
  if(zoom){zoomAt(zoom);return true;}
  const way={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,1],arrowdown:[0,-1]}[k];
  if(way && (inFight ? fight.drag==='turn' || e.shiftKey : B3.cameraChoices.orbit)){turnAny(way[0]*.085,way[1]*.055);fight.turning=false;return true;}
  if(way && inFight){panBy(-way[0]*60,way[1]*60);return true;}
  if(k==='escape' && $('restoreHud').hidden){
    if(inFight){if(!fight.touched)return false;resetFight();return true;}
    if(B3.cameraChoices.orbit||zoomedPlan()){returnToBoard();return true;}
  }
  return false;
}
const zoomedPlan=()=>!!planHost && Math.abs(planLens.s-1)+Math.abs(planLens.x)+Math.abs(planLens.y)>.02;
function dragMode(){ fight.drag=fight.drag==='turn'?'move':'turn'; syncCameraControls(); }
function bindOrbit(){
  const active=()=>canLook() && (cameraLooking() || !$('restoreHud').hidden || fighting() || zoomedPlan());
  const spread=()=>{
    const [a,b]=pointers.values();
    return {gap:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:Math.atan2(b.y-a.y,b.x-a.x)};
  };
  // Pinch and the scroll wheel always zoom, in every view (Will, Dec 18). A one-finger drag still belongs to the
  // formation on the plain board view, and to whatever champion it starts on in any view.
  const zoomable=e=>canLook() && !e.target.closest('button:not(#restoreHud),.camera-look,.battle-camera,[data-camera-action]');
  function start(e){
    if(!zoomable(e) || e.button>2 || pointers.size>=2)return;
    if(e.button===0 && !pointers.size && grabTest?.(e))return;
    if(!pointers.size){moved=false;blockClick=false;}
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button});
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  // A plain drag moves the view or turns it, as the button in the panel says; the right button or Shift does the other.
  const turns=(p,e)=>{
    const plain=fighting()?fight.drag==='turn':!!B3.cameraChoices.orbit||(cameraLooking() && !zoomedPlan());
    return p.button===1?false:(p.button===2||e.shiftKey)?!plain:plain;
  };
  function move(e){
    const p=pointers.get(e.pointerId);
    if(!p || !canLook())return;
    if(pointers.size===1 && p.button===0 && !active())return; // the plain board view: one finger places champions
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!moved && pointers.size===1 && Math.hypot(dx,dy)<5)return;
    moved=true;
    const before=pointers.size===2?spread():null;
    p.x=e.clientX;p.y=e.clientY;
    if(before){ // two fingers: pinch to zoom, slide to move, twist to turn
      const now=spread(),twist=Math.atan2(Math.sin(now.angle-before.angle),Math.cos(now.angle-before.angle));
      panBy(now.x-before.x,now.y-before.y);zoomAt(now.gap/before.gap,now.x,now.y);
      if(fighting() && now.gap>70){twisted+=twist;if(Math.abs(twisted)>.2){turnFight(twist,0);}}
    }
    else if(turns(p,e))turnAny(-dx*5/Math.max(300,innerWidth),dy*2.15/Math.max(340,innerHeight));
    else panBy(dx,dy);
    e.preventDefault();
  }
  let twisted=0;
  function end(e){
    if(!pointers.delete(e.pointerId))return;
    twisted=0;fight.turning=false;
    // A tap on a champion mid-fight draws a line to whoever it is attacking (Dec 18).
    if(!moved && e.type==='pointerup' && B3?.battle && b3on && !planHost) { const f=B3.figAt(e.clientX,e.clientY); if(f) showTarget(B3,f); }
    if(moved){
      blockClick=true;
      clearTimeout(blockTimer);blockTimer=setTimeout(()=>{blockClick=false;},400);
    }
  }
  for(const el of [$('floor'),$('gl3'),$('restoreHud')]){
    el.addEventListener('pointerdown',start);
    el.addEventListener('pointermove',move);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,end);
    el.addEventListener('contextmenu',e=>{if(canLook())e.preventDefault();});
    el.addEventListener('wheel',e=>{
      if(!zoomable(e))return;
      e.preventDefault();
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)*(e.ctrlKey?5:1); // a trackpad pinch arrives as a small wheel turn with Ctrl
      zoomAt(Math.exp(-Math.max(-.45,Math.min(.45,delta*.0014))),e.clientX,e.clientY);
    },{passive:false});
    el.addEventListener('click',e=>{
      if(!blockClick||e.detail===0||e.target.closest('[data-camera-action]'))return;
      blockClick=false;e.stopImmediatePropagation();e.preventDefault();
    },true);
  }
  window.addEventListener('blur',clearPointers);
  document.addEventListener('click',e=>{if(fighting() && e.target.closest?.('.meter'))setTimeout(roomForFight,60);});
}
function rotateCamera() {
  if (fighting()) {
    if (painted() || B3.still || reducedMotion()) return;
    if (!fight.auto && !fight.turn) { takeTurn(fight, B3.C, B3.look); fight.box = null; }
    fight.auto = !fight.auto; return changedCamera();
  }
  if (fixedCamera()) return;
  B3?.cameraChoices?.toggle(B3.still || reducedMotion()); changedCamera();
}
const freeButton='<button class="btn" type="button" data-camera-action="free" aria-pressed="false" title="Drag to rotate, pinch or scroll to zoom (R)">Free rotate</button>';
const viewPicker='<select class="view-picker" data-camera-action="choose" aria-label="Camera angle" hidden>'+
  COURT_VIEWS.map((v,i)=>'<option value="'+i+'">'+v.label+'</option>').join('')+
  '<option value="free">Free rotate</option></select>';
function chooseCamera(e){
  if(e.target.dataset.cameraAction!=='choose'||!isNocturne())return;
  if(fighting())return e.target.value==='mine'||chooseFightView(Number(e.target.value));
  if(fixedCamera())return;
  if(e.target.value==='free')return freeCamera();
  const c=B3.cameraChoices, i=Number(e.target.value);
  if(!c.views[i])return;
  clearPointers();planLens=homeLens();c.reset();c.index=i;changedCamera();
  if(!i && planHost)$('planningView')?.focus();
}
function mountBattleCamera() {
  if ($('battleCamera')) return;
  const panel = document.createElement('div');
  panel.id = 'battleCamera'; panel.className = 'battle-camera';
  panel.setAttribute('role','group'); panel.setAttribute('aria-label','Fight camera');
  panel.innerHTML = '<select id="fightView" class="view-picker" data-camera-action="choose" aria-label="Camera angle" title="Camera angle (V)">'+
    FIGHT_VIEWS.map((v,i)=>'<option value="'+i+'">'+v.label+'</option>').join('')+'<option value="mine" hidden>My angle</option></select>'+
    '<button class="btn" id="fightDrag" type="button" data-camera-action="drag" title="What dragging does (R). Right-drag or hold Shift for the other. Scroll or pinch to zoom.">Drag: move</button>'+
    '<button class="btn" id="fightOrbit" type="button" data-camera-action="orbit" aria-pressed="false">Auto</button><button class="btn" id="battleReset" type="button" data-camera-action="reset" title="Follow the fight again (Esc)">Reset</button>';
  panel.onchange=chooseCamera; panel.onclick = cameraClick; $('arena3d').append(panel); syncCameraControls();
}
function cameraClick(e) {
  const action = e.target.closest('[data-camera-action]')?.dataset.cameraAction;
  if (!action || action==='choose') return;
  e.preventDefault(); e.stopPropagation();
  if (action === 'view') cycleCameraView();
  else if (action === 'orbit') rotateCamera();
  else if (action === 'free') freeCamera();
  else if (action === 'drag') dragMode();
  else if (fighting()) resetFight();
  else {
    // Reset also cancels a victory close-in when already on the Board preset.
    clearPointers(); planLens = homeLens(); B3.cameraChoices.reset(); changedCamera();
    if (planHost) $('planningView')?.focus();
  }
}
function syncCameraControls() {
  const choices = B3?.cameraChoices; if (!choices) return;
  const looking = cameraLooking(), quiet = B3.still || reducedMotion();
  planHost?.classList.toggle('camera-looking',looking);
  let panel = $('cameraLook');
  if (looking && !panel) {
    panel = document.createElement('div'); panel.id = 'cameraLook'; panel.className = 'camera-look';
    panel.setAttribute('role','group'); panel.setAttribute('aria-label','Looking around');
    panel.innerHTML = '<span class="camera-status" role="status"></span>'+viewPicker+freeButton+'<button class="btn" id="planningOrbit"  type="button" data-camera-action="orbit" aria-pressed="false">Rotate</button><button class="btn" id="planningReset" type="button" data-camera-action="reset">Return to board</button>';
    panel.onchange=chooseCamera; panel.onclick = cameraClick; planHost.append(panel);
  }
  if (panel) {
    panel.hidden = !looking;
    panel.querySelector('.camera-status').textContent = choices.orbit ?
      'Drag to rotate · Pinch or scroll to zoom' : isNocturne() ?
      'Choose an angle or drag to rotate' : 'Looking around · ' + choices.view.label;
  }
  document.body.classList.toggle('free-orbit',b3on && (!!choices.orbit || fighting() || zoomedPlan()));
  for(const button of document.querySelectorAll('[data-camera-action="free"]')){
    button.hidden=!isNocturne();
    button.setAttribute('aria-pressed',String(!!choices.orbit));
    button.textContent=choices.orbit?'Recenter':'Free rotate';
  }
  const battle = $('battleCamera'); if (battle) battle.hidden = choices.phase !== 'combat' || !b3on;
  syncFightPanel(quiet);
  let back = $('lensReset');
  if (!back && planHost && zoomedPlan()) { back = document.createElement('button'); back.id = 'lensReset'; back.type = 'button'; back.className = 'btn'; back.dataset.cameraAction = 'reset'; back.textContent = 'Reset view'; back.onclick = returnToBoard; planHost.append(back); }
  else if (back && back.parentNode !== planHost && planHost) planHost.append(back);
  if (back) back.hidden = !zoomedPlan() || looking;
  for(const picker of document.querySelectorAll('.view-picker:not(#fightView)')){
    picker.hidden=!isNocturne();
    picker.value=choices.orbit?'free':String(choices.index);
  }
  for (const button of document.querySelectorAll('[data-camera-action="orbit"]:not(#fightOrbit)')) {
    button.textContent=isNocturne()?'Auto':'Rotate';
    button.disabled = quiet;
    button.setAttribute('aria-pressed',String(choices.rotating));
    button.title = quiet ? 'Rotation is off with reduced motion' : 'Slowly rotate the camera';
  }
  for (const button of document.querySelectorAll('[data-camera-view]')) {
    button.setAttribute('aria-label','Change camera view, currently ' + choices.view.label);
    button.title = 'Change view · ' + choices.view.label;
  }
}
function syncFightPanel(quiet) {
  const pick = $('fightView'); if (!pick || !fighting()) return;
  pick.value = fight.turn ? 'mine' : String(fight.index);
  const drag = $('fightDrag'), auto = $('fightOrbit'), back = $('battleReset');
  drag.textContent = fight.drag === 'turn' ? 'Drag: turn' : 'Drag: move';
  auto.hidden = painted() || quiet; auto.setAttribute('aria-pressed', String(fight.auto)); auto.title = 'Slowly turn round the fight';
  back.hidden = !fight.touched;
}
// Nocturne's canvas never moves into the shop panel. Placement and battle
// share the renderer, projection and full viewport. In particular, pressing
// Fight does not clear the WebGL buffer with a redundant setSize().
function frameCourt(b) {
  const {width,height} = b.cv.getBoundingClientRect();
  if (!width || !height) return;
  if (b.courtSize?.width !== width || b.courtSize?.height !== height) {
    b.R.setSize(width,height,false);
    b.courtSize = {width,height};
  }
  b.C = b.perspectiveCamera;
  b.C.aspect = width / height;
  b.C.zoom = 1;
  bareLens(b.C);
  b.C.updateProjectionMatrix();
  if (fighting() && fight.pose) aimCamera(b, turnedPose(fight.pose));
  else if (!fighting() && !fixedCamera() && (b.cameraChoices?.index || b.cameraChoices?.rotating || b.cameraChoices?.orbit)) poseChoice(b);
  else compose(b,true,b.courtSize);
  driveLens(b, 0);
  if (b.watch?.paused) repaintCamera(b);
}
export function frameFight(b, k) {
  if (!k && isNocturne()) return frameCourt(b);
  // Restore the original camera before Board.resize reads its field of view.
  // The Oracle, background scenes and full-screen fights retain perspective.
  if (b.perspectiveCamera) b.C = b.perspectiveCamera;
  b.fit();
  if (!k) {
    if (b.cameraChoices && (b.cameraChoices.index || b.cameraChoices.rotating)) poseChoice(b);
    else compose(b,true);
    if (b.watch?.paused) repaintCamera(b);
    return;
  }
  const s = k || (tall() ? .84 : .8), d = b.home.clone().sub(b.look).multiplyScalar(s);
  b.look.set(0, 0, .15); b.home.copy(b.look).add(d);
  if (b.intro == null) { b.C.position.copy(b.home); b.C.lookAt(b.look); }
}
// the end of a fight: the view leans in on whoever is still standing
function closeIn(b, B, w) {
  if (isNocturne() || concordWhole()) return;
  const choices = b.cameraChoices, revision = choices?.revision;
  if (choices && (choices.index || choices.rotating)) return;
  const keep = B.units.filter(u => u.alive && (w === 'B' ? u.side !== 'A' : u.side === 'A')).map(u => b.byUid(u.uid)).filter(Boolean); if (!keep.length) return;
  const cx = keep.reduce((t, f) => t + f.g.position.x, 0) / keep.length, cz = keep.reduce((t, f) => t + f.g.position.z, 0) / keep.length;
  const L0 = b.look.clone(), H0 = b.home.clone(), film = b.arena?.film; // a film set is torn open by a close look, so there the camera only leans
  const L1 = film ? L0.clone().add({x: cx * .06, y: 0, z: cz * .06}) : L0.clone().set(cx * .6, 0, cz * .7), H1 = L1.clone().add(H0.clone().sub(L0).multiplyScalar(film ? .95 : .72)); let t = 0, last = performance.now();
  const go = now => {
    if (!b3on || (choices && (choices.phase !== 'combat' || choices.revision !== revision))) return;
    t = Math.min(1, t + (now - last) / 1300); last = now;
    const e = 1 - Math.pow(1 - t, 3); b.look.lerpVectors(L0, L1, e); b.home.lerpVectors(H0, H1, e);
    if (t < 1) requestAnimationFrame(go);
  };
  b.drift = .18; requestAnimationFrame(go);
}
export function pop(t) { const el = $('cnt3'); el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
export function show3d(how) { home3d(); const a = $('arena3d'); a.classList.toggle('on', how === 'fight'); a.classList.toggle('bg', how === 'bg'); b3on = !!how; syncCameraControls(); }

// ------------------------------------------------------------------ planning on the 3D floor (Will, Dec 13: 3D models in the shop, not picture tokens)
// The classic layouts embed the canvas in the floor box. Nocturne uses
// the transparent floor for pointer events above the existing fight canvas.
let planHost = null, planWhole = false;
function home3d() {
  const a = $('arena3d'), g = $('gl3');
  a.classList.remove('planning');
  if (g && g.parentNode !== a) { a.prepend($('ov3')); a.prepend(g); }
  planHost?.classList.remove('camera-looking');
  $('cameraLook')?.remove(); planHost = null;
}
export const planReady = () => !!B3 && !flatOn() && Q.get('flat') !== '1';
export function plan3d(host, region, list, hi, whole = false, counsel = null) {
  const b = B3; if (!b || !planReady()) return null; planWhole = whole;
  if(b.comparing)return b;
  const a = $('arena3d'), dock = isNocturne() ? a : host;
  if ($('gl3').parentNode !== dock) { dock.prepend($('ov3')); dock.prepend($('gl3')); }
  planHost = host;
  a.classList.remove('on', 'bg');
  a.classList.toggle('planning',isNocturne());
  b3on = true; b.drift = 0; setSceneArena(b,region,'planning'); b.intro = null; playFor(region);
  voices.ready(list.map(u=>u.cid)); b.seat(counsel); b.seatRival?.(null); b.sync(list); framePlan(b, planWhole); lightTiles(b, hi); syncCameraControls(); return b;
}
// A boss match's marked floor (js/boss-marks.js): {plan, taken, dark}, or null for a floor with nothing coming.
export function bossFloor(what) {
  const b = B3; if (!b) return null;
  if (what && !b.marks) { b.marks = makeMarks(b); b.S.add(b.marks.root); }
  if (!b.marks) return null;
  b.marks.visible(!!what); if (what) { b.marks.clear(); b.marks.set(what.plan, what.taken, what.dark); }
  return b.marks;
}
// It comes up through the floor, or sinks back.
export function bossRises() {
  const f = B3?.figs.get('boss'); if (!f || B3.still) return;
  f.leap = {from: f.g.position.clone(), t: 0, T: 1.5, h: 0, drop: -4.2}; B3.jolt = Math.max(B3.jolt || 0, .2); moveSound('heavy', .1, 1.6); moveSound('heavy', .9, 1.3);
}
export function bossBlow(hits) { if (!B3) return; if (!B3.still) B3.shake = Math.max(B3.shake || 0, hits ? .5 : .28); moveSound('heavy', 0, 1.5); moveSound('dodge', 0, 1.6); sfx(pick3('whoosh'), .5); }
// squares you can place on glow clearly blue, the chosen creature's square gold (stronger than the Bestiary's own tint)
const BLUE = {r: .31, g: .76, b: 1}, GOLDC = {r: .94, g: .78, b: .45};
export function guideTiles(hi) {
  if (planReady() && planHost && !B3.battle) lightTiles(B3,hi);
}
// Saga's flooded squares: tinted toward the water under every other highlight, so they read in planning and in the fight
let flooded = [];
const FLOODC = {r: .05, g: .55, b: .85};
export function floodTiles(list) { flooded = list || []; }
// the House of Stone: [{c, r}] for every wall, on either half. `quiet` clears the other side's away without a tumble, between fights
let laid = [];
export function wallTiles(list, quiet = false) {
  const same = (a, b) => a.length === b.length && a.every((w, i) => w.c === b[i].c && w.r === b[i].r); if (same(list, laid)) return;
  const arena = B3?.arena; if (quiet && laid.some(w => w.r < HALF)) arena?.walls?.(laid.filter(w => w.r >= HALF), true);
  laid = list.map(w => ({c: w.c, r: w.r})); arena?.walls?.(laid);
}
// the Last Pool: the squares at the water, damp until a side drinks from them, then lit for that side
let shore = null, drinking = null;
const DAMP = {r: .1, g: .5, b: .55}, DRINK = {A: {r: .1, g: .62, b: 1}, B: {r: 1, g: .22, b: .16}}, GLOW = {A: [.02, .2, .36], B: [.36, .05, .03]};
export function shoreAt(has) { shore = has; }
// the Horizon: 1 if you hold a row of theirs, -1 if they hold one of yours, null where the middle never moves
export function lineAt(n) {
  const b = B3; if (!b) return;
  if (n == null) { if (b.line) b.line.mesh.visible = false; return; }
  const fresh = !b.line; if (fresh) { b.line = makeLine(); b.S.add(b.line.mesh); }
  b.line.mesh.visible = true; b.line.set(n, fresh || b.still || reducedMotion());
}
export function shoreTiles(side) { if (side === drinking) return; drinking = side; if (B3?.battle) lightTiles(B3, null); }
const isFlooded = d => flooded.some(f => f.c === d.c && f.r === d.r);
function lightTiles(b, hi) {
  for (const t of b.tiles) { const h = hi ? hi(t.userData) : '', c = t.material.color; c.copy(t.userData.base);
    if (isFlooded(t.userData) && !h) { c.lerp(FLOODC, .85); t.material.emissive?.setRGB(0, .16, .26); continue; }
    if (!h && shore?.(t.userData.c, t.userData.r)) { c.lerp(drinking ? DRINK[drinking] : DAMP, .8); t.material.emissive?.setRGB(...drinking ? GLOW[drinking] : [0, .07, .08]); continue; }
    if(h==='target' || h==='swap' || h==='blocked') {
      const active=h==='target', swap=h==='swap';
      c.lerp(active?GOLDC:swap?{r:.55,g:.24,b:1}:{r:.78,g:.1,b:.08},.8);
      t.material.emissive.setHex(active?0x956422:swap?0x422276:0x631307); continue;
    }
    if (h === 'reach') c.lerp({r:.055,g:.88,b:.65},.62); else if (h === 'ok') c.lerp(BLUE, .5); else if (h === 'sel') c.lerp(GOLDC, .7);
    t.material.emissive && t.material.emissive.setRGB(h === 'ok' ? .05 : h === 'sel' ? .12 : 0, h === 'reach' ? .19 : h === 'ok' ? .14 : h === 'sel' ? .09 : 0, h === 'ok' ? .26 : 0); }
}
// Look down on your own half (rows 4 to 7). Phone placement has a stable,
// steeper view with equal-sized rows; desktop keeps its scenic perspective.
// whole: the full floor, both sides (the Oracle plans against a board it can see)
export function framePlan(b, whole = false) {
  if (isNocturne()) return frameCourt(b);
  b.courtSize = null;
  if (b.perspectiveCamera) b.perspectiveCamera.zoom = 1;
  const r = $('gl3').getBoundingClientRect(); if (!r.width || !r.height) return;
  const looking = b.cameraChoices?.looking;
  const tactical = !looking && !whole && innerWidth <= 600 && b.placementCamera;
  b.C = tactical ? b.placementCamera : b.perspectiveCamera || b.C;
  b.R.setSize(r.width, r.height, false);
  b.C.aspect = r.width / r.height;
  if (tactical) {
    const pose = planningFraming(b.C.aspect);
    for (const key of ['left', 'right', 'top', 'bottom']) b.C[key] = pose[key];
    b.C.updateProjectionMatrix();
    poseCamera(b,pose);
  } else {
    b.C.updateProjectionMatrix();
    if (looking) poseChoice(b); else compose(b,whole);
  }
}
export function celebrate(uid,star) {
  if (!planReady() || B3.still || B3.battle) return;
  B3.observe?.react?.('upgrade',B3.clock.elapsedTime);
  if(active())courtAudio?.strike(star===3?'gold':'silver');
  const f=B3.figs.get('my'+uid);
  if (!f) return; // Bench promotions are drawn in the tray.
  if(f.night || (f.cid==='ghoul' && star===3)) B3.promote(f);
  else {
    B3.ringFx(f,'#67e3db',.74);
    B3.ringFx(f,'#ffd588',1.09,.15);
  }
  B3.num(f,'★'.repeat(star),'cast');
}
// Saga: the champion you carried walks in. The gallery rises, the court strikes gold and the light goes up around it.
export function enter3d(uid, tries = 24) {
  if (!planReady() || B3.battle) return;
  if (tries === 24) { if (!B3.still) B3.arena?.respond?.('A'); if (active()) courtAudio?.strike('gold'); }
  const f = B3.figs.get('my' + uid); if (B3.still) return;
  if (!f?.modelKey) { if (tries) setTimeout(() => enter3d(uid, tries - 1), 250); return; } // on the bench, or its model is still loading
  f.leap = {from: f.g.position.clone(), t: 0, T: .75, h: 0, drop: 5}; // it falls in from the gallery's height
  for (const [col, size, late] of [['#fff2cf', .8, 0], ['#ffd588', 1.3, .18], ['#9edaff', 1.9, .4]]) B3.ringFx(f, col, size, late);
  B3.battleLight?.add('field', 'coronation', f.g.position, 1.7, 0xffe1a0, 1.3, f);
}
// your philosopher casts because the boon has just done something, not only by the clock (counsel-cards.js)
export function counselMoment() { if (b3on && B3?.battle && !B3.still) B3.observe?.cast?.(B3.clock.elapsedTime); }
export function pick3d(x, y) { return planHost && B3 ? B3.pick(x, y) : null; } // works from any camera view (Will, Dec 18)

// a quiet scene behind the page: a region, some figures on the floor, the view swaying round them
export async function scene(region, list, drift = .3) {
  applyArenaPresentation(region);
  const b = await board3d(); if (!b) return null;
  if (!$('arena3d').classList.contains('bg')) { show3d('bg'); b.fit(); }
  b.drift = drift; setSceneArena(b,region,'preview'); playFor(region);
  b.seat(null); b.seatRival?.(null); b.sync(list); frameFight(b, tall() ? .9 : .84); return b;
}

// play a battle on the 3D floor. o: {region, foe (name shown), you (label), auto, speed: () => n, setSpeed, timeLimit,
// end: winner => [title, line] for the banner, banner(title, line)}. Resolves false when there is no 3D floor.
export async function play3d(B, o, done) {
  const b = await board3d(); if (!b) return false;
  spd = o.speed || (() => 1); setSpd = o.setSpeed || null;
  const list = () => B.units.map(u => ({key: 'b' + u.uid, cid: u.cid, star: u.star, plat: u.plat, shade: u.shadow, big: u.big, side: u.side, zone: 'board', c: u.c, r: u.r, unit: u}));
  b.highlight(() => ''); for (const t of b.tiles) t.material.emissive && t.material.emissive.setRGB(0, 0, 0); setSceneArena(b,o.region || 'mideast','combat'); skip = false; show3d('fight'); b.drift = 0; $('b3speed').textContent = spd() + '×'; $('b3speed').hidden = !setSpd;
  if(b.arena?.nocturne && !o.auto)b.arena.respond?.('combat');
  b.flightView=!b.still && B.units.some(u=>flights[u.cid]) ? 0 : null;
  b.wideRoc=b.flightView!=null && B.units.some(u=>u.cid==='roc');
  // The pre-fight look is in wall time. Keep the first wingbeat and camera
  // on that clock even when the player has selected accelerated combat.
  const aerialOpening=b.flightView!=null && !o.auto;
  if(aerialOpening)b.playbackRate=1;
  b.intro = null; voices.ready(B.units.map(u=>u.cid)); b.seat(o.counsel || null); b.seatRival?.(o.rivalCounsel || null); b.sync(list(), B); fight.begin(); frameFight(b);
  const stopMeter = startMeter(B,{you:o.you,foe:o.foeShort || o.foe});
  b.watch=o.watchBattle?.(B,{three:true}); roomForFight(); if (o.auto) fight.ring();
  $('h3t').textContent = o.foe || '';
  let acc = 0, last = performance.now(), hold = o.auto ? 0 : 1.6, said = false, score = ''; // a beat to look at both sides before the first blow
  sfx('horn', .45);
  b.noFinishers = !!o.auto;
  const frame = now => {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    soundPause(!!b.watch?.paused && !skip);
    if(b.watch?.paused && !skip){requestAnimationFrame(frame);return}
    b.playbackRate=aerialOpening && hold>0 ? 1 : spd();
    // A finishing move holds the fight between two steps. The one that ends the round is waited for before the result.
    if(!skip && b.finishers.on){requestAnimationFrame(frame);return}
    if (hold > 0) { hold -= dt; if (hold <= .45 && !said) { said = true; fight.ring(); pop('Fight!'); sfx(pick3('whoosh'), .5); } } else acc += dt * spd() * (o.auto ? 6 : 1);
    if (skip) { while (!B.over && !(o.timeLimit && B.t > o.timeLimit)) B.step(.05); acc = 0; }
    while (acc >= .05 && !B.over) { B.step(.05); acc -= .05; }
    if (o.timeLimit && !B.over && B.t > o.timeLimit) { B.over = true; B.winner = 'draw'; }
    if (B.units.some(u => !b.figs.has('b' + u.uid))) b.sync(list(), B);
    const ev = B.events.splice(0); if (skip) ev.length = 0;
    // Classic usually plays sounds immediately. Keep Roc's hit and KO
    // with the dive, using the same clock as the pose and damage label.
    let delayed=null,roc=null;
    for (const e of ev) {
      if(!b.still&&!b.arena?.nocturne && (e.t==='cast'||e.t==='atk')){
        const actor=b.byUid(e.t==='cast'?e.u:e.a);
        roc=actor?.cid==='roc'?actor:null;
      }
      if (e.t === 'zap' && !b.arena?.nocturne) { const f = b.byUid(e.u); if (f) b.ringFx(f, e.col || '#ffd27a', .8); }
      else if(e.ruby && !b.still)sfx('ruby',.38,b.playbackRate);
      else if(e.t==='cast' && b.arena?.nocturne && voices.loaded(b.byUid(e.u)?.cid)){/* its own voice: onCast */}
      else if(e.t==='cast' && ev.some(x=>x.t==='spawn' && b.byUid(x.u)?.nasEcho && b.byUid(x.u).unit.originUid===e.u))sfx('nasnas',.4,b.playbackRate);
      else if (e.t === 'cast' && b.byUid(e.u)?.performance?.damavand) sfx('damavand',.32,b.playbackRate);
      else if (e.t === 'cast') {
        // Roc's rush of air belongs to the fold, after his silent glide.
        if(b.still||b.byUid(e.u)?.cid!=='roc')sfx(pick3('whoosh'),.35);
      }
      else if (roc && (e.t==='crit'||e.t==='block'||e.t==='die'||(e.t==='dmg'&&(e.how==='atk'||e.how==='ab')))) {
        (delayed??=[]).push([roc,e]);
      }
      else if (!b.arena?.nocturne) contactSound(e);
    }
    o.onEvents?.(ev, B);
    b.events(ev);
    if(delayed)for(const [actor,event] of delayed){
      const cue=actor.air?.strike;
      if(cue && cue.target?.unit?.uid===event.u)
        b.schedule(()=>{if(!skip&&b3on&&b.battle===B)contactSound(event)},cue.delay*1000);
      else contactSound(event);
    }
    const a = B.units.filter(u => u.alive && u.side === 'A').length, n = B.units.filter(u => u.alive && u.side !== 'A').length;
    if (score !== a + '/' + n) { // only when it changes: rewriting it every frame made the page lay itself out again each time
      score = a + '/' + n;
      $('h3a').textContent = (o.you || 'You') + ' ' + a; $('h3b').textContent = n + (o.foeShort ? ' ' + o.foeShort : '');
    }
    if (B.over && (skip || !(b.finishers.on || b.finishers.coming))) {
      b.watch?.stop();
      b.watch=null;
      const w = B.winner, [t, p] = o.end ? o.end(w) : [w === 'A' ? 'Victory' : w === 'B' ? 'Defeat' : 'A draw', ''];
      if (!skip && !b.still && w!=='draw') b.observe?.react?.(w==='A'?'win':'loss',b.clock.elapsedTime);
      if (!skip && !b.still && w!=='draw') b.rival?.observe?.react?.(w==='B'?'win':'loss',b.clock.elapsedTime); // the rival's counsel gloats or slumps too
      if (!skip && !o.auto) finale(b, B, w, top => { // the camera eases in, the winners cheer, the top damage dealer is named
        let el = $('mvp3'); if (!el) { el = document.createElement('div'); el.id = 'mvp3'; $('arena3d').appendChild(el); }
        const name = byId[top.cid]?.name || top.cid;
        el.innerHTML = `${w === 'A' ? 'Your' : 'Their'} top damage: <b>${name}</b> ${'★'.repeat(top.star || 1)} · ${Math.round(top.dealt).toLocaleString()}`;
        el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
      });
      // Keep the final blow/cheer effects, but do not pull the whole-board
      // view towards a winner. Other camera presets retain their native shot.
      if (concordWhole()) b.pull = null;
      if(b.arena?.nocturne){
        if(!skip && !o.auto)b.arena.respond?.(w);
        soundResult(w);
      }
      if (o.banner) o.banner(t, p);
      if (w === 'A') { cue('victory', true); sfx('rally', .5); } else sfx(pick3('thud'), .5);
      if (!o.auto && !skip && !b.still) closeIn(b, B, w);
      setTimeout(() => { stopMeter(); b.playbackRate=1; show3d(null); done(); }, o.auto || skip ? 300 : 1800); return;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return true;
}
