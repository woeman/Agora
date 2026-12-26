// =====================================================================
// AGORA · MODES PROTOTYPE — the page: the setup screen (Civ-style layer boxes) and the card floor.
// Rules live in rules.js and layers.js; this file only draws them and turns taps into the verbs there.
// URL: ?mode=classic|scholar|pantheon|agora  &layers=a,b  &region=mideast  &seed=1  &auto=1 (plays itself)
// =====================================================================
import * as R from './rules.js';
import {depth, cuts} from './sundering-state.js';
import {openSundering, crossSundering, fetchArena, changeArena, seaLevel, lineAt, bossFloor, bossRises, bossBlow} from './fight3d.js';
import * as Giant from './boss-view.js';
import * as L from './layers.js';
import * as Boss from './boss.js';
import * as D from './descent.js';
import {counselHall, counselMini, openPlaque, counselReport} from './counsel-cards.js';
import * as Saga from '../saga-progress.js';
import {scene as tale, sceneHtml} from './saga-story.js';
import {traitsOf, byId, REALMS, KINDS, ROLES, TRAITS, MAXLVL, XPNEED, LVL_ODDS} from '../../../js/data.js';
import {traitCounts, tierOf, COLS, ROWS, HALF} from '../../../js/sim.js';
import {icon,usesFor,bestForge,applyUse,effect} from './equipment.js';
import {crest,openTraits,traitPreview} from './traits.js';
import {openArmoury} from './armoury.js';
import {isComp, itemName, itemTxt} from '../../../js/items.js';
import {logBattle,chronicle} from './chronicle.js';
import {soundLevels,setSoundLevel,soundPhase,soundPause,soundResult} from './fight3d.js';
import {floodTiles, fieldTiles, wallTiles, shoreAt, counselMoment} from './fight3d.js';
import {openTally} from './waterside.js';
import {tombScreen, buriable, fightsLeft} from './tomb.js';
import {playFor, toggleMusic, musicOn, sfx, pick3, play3d, scene, show3d, enter3d, flatOn, board3d, planReady, plan3d, pick3d, celebrate, guideTiles, cameraLooking, cameraViewLabel, cycleCameraView, returnToBoard, cameraKey, setGrabTest, fixedCamera} from './fight3d.js';
import {arenaOf, matchOptions, toQuery, fromQuery} from '../shallows-setup.js';
import {SUNDERING, isNocturne, applyArenaPresentation, arenaChoice, arenaName, useMatchArena} from '../arena-theme.js';
import {setTableau, standingFace, sockets, mountFalls, nocturneOffer} from './nocturne.js';
import {championPanel, pinnedBar} from './champion.js';
import {attributes, ability} from '../../../js/attributes.js';
import {reducedMotion} from '../../../js/display.js';
import {giveItem} from '../../../js/items.js';
import {partCard} from './part-card.js';
import {inspectUnit, placement, gains, spending, ledger, itemLine} from './inspector.js';
import {bonds, bondButton, bondDetail, emblem} from '../../../js/synergies.js';
import {previewMove, describeChanges, moveOptions, changeList, tierChanges, canField} from './formation.js';
import {openingOf, scoutBody, comparisonReport} from './scout.js';
import {watchBattle} from './watch.js';
import './tutorial.js';
import './parl-howto.js';
import {emblemArt, EMOJI} from './emblems.js';
import {fillWaffle} from '../../../js/waffle.js';
import {openCoach} from './coach.js';
import {matScreen, firstBid} from './market.js';
import {howTo, LAYER_TIPS, SAGA_TIPS, FIRST_STEPS, ORACLE_PAGES, DESCENT_PAGES} from './howto.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const Q = new URLSearchParams(location.search);
import {nightForm} from '../../../js/nocturne-ranks.js';
import {showRanks} from './rank-view.js';
import {rankForm,promotionStar} from '../../../js/rank-forms.js';
import {portrait, painting} from '../portraits.js';
import {shopPainting, bindShopArtFallback} from '../shop-art.js';
bindShopArtFallback();
const HEADS = new Set('heraclitus diogenes marcus epictetus plato laozi socrates aristotle hobbes nietzsche descartes smith keynes confucius epicurus avicenna alfarabi alghazali'.split(' '));
const icons = ids => Object.fromEntries(ids.map(id => [id, emblemArt(id)]));
const RELIC_IC = icons(L.RELICS.map(r => r.id)), GOD_IC = icons(L.BLESSINGS.map(b => b.id)), SM_IC = icons(L.STATESMEN.map(x => x.id)), ODD_IC = icons(D.RELICS.map(r => r.id));
const initials = n => n.replace(/^(The|Great) /, '').split(/[\s-]+/).slice(0, 2).map(w => w[0]).join('');
const costCls = c => 'c' + Math.min(6, c);
const stars = s => '★'.repeat(s);
const starsOf = u => stars(u.star + (u.plat ? 1 : 0)); // platinum (Saga) is a three-star with a fourth

let G = null, sel = null, busy = false, speed = +(localStorage.getItem('agora-modes-speed') || 1), auto = Q.get('auto') === '1';
let toastT = 0;
// ------------------------------------------------------------------ the tutorial: how-to sheets, the guided first game, first-time tips
// Shareable previews never replace a player's match or records.
const previewOnly = Q.get('preview') === '1';
let exhibition=previewOnly && Q.get('chronicle')==='1' && Q.get('mode')==='classic';
const T = window.AgoraTut, TUT = !previewOnly && !auto && Q.get('tut') !== '0';
if (Q.get('tut') === 'reset') T.reset();
let guided = false, coach = null; // coach: Socrates (coach.js), made at the foot of this file
const tipOK = () => TUT && !coach?.on && G && !G.setup.lesson && Object.keys(G.on).length && !busy && !T.busy() && !$('modal').classList.contains('show');
const drawn = t => ({...t, svg: emblemArt(EMOJI[t.icon]), list: t.list?.map(([i, b, r]) => [i, b, r, emblemArt(EMOJI[i])])}); // a card's emoji gives way to its emblem where there is one
const sagaTip = k => k === 'monumental' && R.inFinale(G) ? 'saga-sea' : G?.setup.saga && SAGA_TIPS[k] ? 'saga-' + k : k; // Saga plays some layers by rules of its own
function tipOnce(k) { if (G?.descent && ['loss', 'level', 'hatched'].includes(k)) return; const id = 'tip-' + sagaTip(k), t = sagaTip(k) !== k ? SAGA_TIPS[sagaTip(k).slice(5)] : LAYER_TIPS[k]; if (!tipOK() || T.seen(id) || !t) return; T.tip(id, {kicker: 'New', ...drawn(t)}); }
const PICK_TIP = {blessing: 'divine', counsel: 'scholarly', relic: 'mythic', tile: 'terrestrial', statesman: 'political', senate: 'political'}; // the carousel explains itself in its own pick
let tipWait = 0, tipLvl = 0, tipRound = 0; const owed = []; // tips earned while a pick was still open
function tipsNow() { // what the floor shows right now that the player has never been told about
  if (!tipOK() || R.openingCounsel(G)) return;
  clearTimeout(tipWait); if ($('toast').classList.contains('show')) { tipWait = setTimeout(tipsNow, 700); return; } // one message at a time
  const me = R.you(G);
  while (owed.length) { const k = owed.shift(); if (!T.seen('tip-' + sagaTip(k))) { tipOnce(k); return; } }
  if (tipRound !== G.round) { const k = ['water', 'fields', 'mats', 'oasis', 'walls', 'line', 'tomb', 'mercantile', 'monumental', 'caravans', 'odyssey'].find(k => G.on[k] && !T.seen('tip-' + sagaTip(k))); if (k) { tipRound = G.round; tipOnce(k); } } // one layer a round, so the full Agora doesn't open with a stack of cards
  if (Giant.meeting(G) && !T.seen('tip-giant')) return tipOnce('giant');
  if (me.tray.length) tipOnce('items');
  if (me.shop.some(cid => cid && [...me.board, ...me.bench].filter(u => u.cid === cid && u.star === 1).length >= 2)) tipOnce('pair');
  if ([...me.board, ...me.bench].some(u => u.star >= 2)) tipOnce('star');
  if (tipLvl && me.lvl > tipLvl) tipOnce('level'); tipLvl = me.lvl;
}
function howToFor(id) { // id: a preset, or null for the game in play
  if (id === 'oracle') return T.deck(ORACLE_PAGES, {title: 'The Oracle · how to play'});
  if (id === 'parliament') return T.deck(window.AgoraParlHowto, {title: 'Parliament · how to play'});
  if (!id && G?.descent) return T.deck(DESCENT_PAGES, {title: 'The Endless Descent', key: 'howto-descent', done: 'Back to the game'});
  const layers = id ? L.PRESETS.find(p => p.id === id).layers : G ? Object.keys(G.on).filter(k => G.on[k]) : setup.layers;
  const p = id || presetFor(layers);
  return T.deck(howTo(layers, p, G ? {playing: true, saga: G.setup.saga && sagaHere().n} : {}).map(drawn), {title: 'How to play · ' + (G?.setup.saga ? sagaHere().name : ((L.PRESETS.find(x => x.id === p) || {}).name || 'your mix')), key: 'howto-' + (G?.setup.saga ? sagaHere().mode : p), done: G ? 'Back to the game' : 'Got it'});
}
function toast(s, ms = 2400) { const t = $('toast'); t.textContent = s; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
function banner(t, p = '') { $('banT').textContent = t; $('banP').textContent = p; const b = $('banner'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function sizeFloor() {
  const w = Math.min(innerWidth - 20, innerWidth > 820 ? 520 : 470), cs = Math.max(30, Math.min(66, Math.floor((w - 2) / 7)));
  document.documentElement.style.setProperty('--cs', cs + 'px'); return cs;
}
let CS = sizeFloor();
addEventListener('resize', () => { CS = sizeFloor(); if (G && !busy) drawFloor(); });

// ------------------------------------------------------------------ creature pictures
function disc(cid, star) {
  const d = byId[cid], [a, b] = d.look || ['#555', '#999'];
  return `<div class="disc" style="--a:${a};--b:${b};--tc:${a}">${portrait(d, undefined, star)}</div>`;
}
function token(u, side, extra = '') {
  const items = (u.items || []).map(it => isNocturne()?icon(it):`<i class="${isComp(it) ? '' : 'full'}"></i>`).join('');
  const relic = G && G.on.mythic && R.you(G).relics.find(r => r.uid === u.uid);
  return `<div class="u ${side} ${extra}${u.plat ? ' plat' : ''}" data-uid="${u.uid}">${disc(u.cid,u.star)}<div class="st">${starsOf(u)}</div>${items ? `<div class="its">${items}</div>` : ''}${relic ? `<span class="rel">${RELIC_IC[relic.id]}</span>` : ''}${u.scars ? `<span class="scar" title="Your carried champion">${'/'.repeat(Math.min(3, u.scars))}</span>` : ''}</div>`;
}
const pic = (src, fallback) => src ? `<span class="pic"><img src="${src}" alt=""></span>` : `<span class="pic">${esc(fallback)}</span>`;
// a counsellor's head: its own art, or a shared one (Saga's Ibn Sina wears the main game's Avicenna)
const headSrc = id => { const c = L.COUNSEL_BY[id], h = c?.head || id; return HEADS.has(h) ? '../../art/h/' + h + '.webp' : null; };

// ================================================================== the setup screen
import {RIGGED} from '../../../js/roster.js';
import {isUnlocked} from '../../../js/regions.js';
import {fullRoster, saveSlot} from '../../../js/edition.js';
const SAVE = fullRoster ? 'agora-modes-setup' : 'agora-rigs-setup';
let setup = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || null; } catch { return null; } })() || {preset: 'classic', layers: [], region: 'mideast'};
// your record in each mode: games, first places, best place and the furthest round, kept on this device
const RECK = fullRoster ? 'agora-modes-records' : 'agora-rigs-records';
const records = (() => { try { return JSON.parse(localStorage.getItem(RECK)) || {}; } catch { return {}; } })();
function recordGame(preset, place, round) {
  const r = records[preset] = records[preset] || {played: 0, firsts: 0, best: 9, far: 0};
  const was = {...r}; r.played++; if (place === 1) r.firsts++; r.best = Math.min(r.best, place); r.far = Math.max(r.far, round);
  try { if (!previewOnly) localStorage.setItem(RECK, JSON.stringify(records)); } catch {}
  return {r, newBest: was.played > 0 && place < was.best, first: was.played === 0};
}
function presetFor(layers) { const k = [...layers].sort().join(); const p = L.PRESETS.find(p => p.layers && [...p.layers].sort().join() === k); return p ? p.id : 'custom'; }
// The old setup screen (homelands, presets, layer ticks) is gone (Will, Dec 18): every mode starts from the Game Modes page.
$('menuBtn').onclick = () => { if (G && !busy && (!G.pending.length || R.openingCounsel(G))) menu(); };

const SLOT = saveSlot;
// Saving matches is switched off for now (Will, 18 Dec 2026): every visit starts a
// fresh game, so throw away any match an older version left behind. ?saves=1 keeps
// the save machinery working for the automated layout tests.
const SAVING = Q.get('saves') === '1';
if (!SAVING) for (const key of new Set([SLOT,'agora-court-v1','agora-court-rigs-v1'])) { try { localStorage.removeItem(key); } catch {} }
let inspecting = false;
// ChatGPT's Drowned Shrine (js/saga/sanctuary.js): Saga's second map, and one of the Shallows' arenas
const inShrine = g => D.arenaFor(g)==='sanctuary' || g.setup.sagaMap===2 || (R.inFinale(g) && g.act===2) || g.setup.shallows?.arena==='drowned-shrine';
// Saga's arenas III to V: also picked in the Shallows, or opened by their own preview address
const PREVIEW_ARENAS = {
  'buried-treasury': {name: 'Buried Treasury'},
  'sun-court':       {name: 'Sun Court'},
  'ishtar-gate':     {name: 'Ishtar Gate'},
  'black-land':      {name: 'The Black Land'},
  'salt-road':       {name: 'The Salt Road'},
  'last-pool':       {name: 'The Last Pool'},
  'house-of-stone':  {name: 'The House of Stone'},
  'sealed-door':     {name: 'The Sealed Door'},
  'horizon':         {name: 'The Horizon'},
  'horizon-2':       {name: 'The Horizon'},
  'horizon-3':       {name: 'The Horizon'},
  'horizon-4':       {name: 'The Horizon'},
  'horizon-5':       {name: 'The Horizon'},
  'salt-sea':        {name: 'The Salt Sea'},
  'black-night':     {name: 'The Black Land by Night'},
};
const sagaPreview = g => [D.arenaFor(g), R.inActs(g) && actArenas(g)[g.act - 1], g.setup.saga && Saga.encounter(g.setup.sagaMap || 1)?.arena, g.setup.previewArena, g.setup.shallows?.arena].find(id => PREVIEW_ARENAS[id]) || null;
// the finale plays each act on its encounter's own arena
const ACT_ARENAS = ['gate', 'sanctuary', 'buried-treasury', 'sun-court', 'ishtar-gate'];
// Africa's stays at Giza while the night passes: one place, five hours
const HOURS = ['horizon', 'horizon-2', 'horizon-3', 'horizon-4', 'horizon-5'], actArenas = g => R.inHorizon(g) ? HOURS : ACT_ARENAS;
let lastSave, previous = [], saveFailed = false, comparison = null;
function saved() { if (previewOnly || !SAVING) return null; try { const data = localStorage.getItem(SLOT); return data && R.restore(data); } catch { return null; } }
function persist() {
  if (!SAVING || previewOnly || auto || busy || G.setup.lesson || (G.pending.length && !R.openingCounsel(G))) return;
  try {
    const data = R.snapshot(G);
    if (data && data !== lastSave) { localStorage.setItem(SLOT, data); lastSave = data; }
  } catch { if (!saveFailed) toast('Saving is unavailable on this device.'); saveFailed = true; }
}
function begin(opts = {}) {
  const layers = opts.layers || setup.layers, region = opts.region || setup.region;
  const existing = !opts.resume && !opts.lesson && !auto && !opts.confirmed && saved();
  if (existing) {
    modal('<h2>Game in progress</h2><p>Round ' + R.label(existing) + ' is saved on this device. Starting a new game replaces it.</p><div class="row"><button class="btn pri" data-resume>Continue</button><button class="btn" data-new>Start new game</button><a class="btn" href="../../index.html">Menu</a></div>', false);
    $('box').onclick = e => {
      if (e.target.closest('[data-resume]')) { guided = false; begin({resume: existing}); }
      else if (e.target.closest('[data-new]')) begin({...opts, confirmed: true});
    };
    return;
  }
  close();
  let arriving = opts.trial || (opts.saga ? Saga.arriving(opts.sagaMap || 1) : null);
  if (arriving && Saga.encounter(opts.sagaMap)?.boss) arriving = arriving.cid ? {...arriving, now: true} : null; // a boss match is short: your champion is there from the start
  G = opts.resume || R.newGame({carry: arriving?.cid ? arriving : undefined, alone: !!arriving?.alone, layers, region, seed: opts.seed, lesson: !!opts.lesson, quick: !!opts.quick, prototypeGame: !!opts.prototypeGame, relaxed: !!opts.relaxed, saga: !!opts.saga, trial: !!opts.trial, sagaMap: opts.sagaMap, boss: opts.sagaMap && Saga.encounter(opts.sagaMap).boss, left: opts.sagaMap === 6 && !opts.trial ? Saga.leftBehind(6) : undefined, shallows: opts.shallows, previewArena: opts.previewArena, descent: !!opts.descent});
  // Every mode, the lesson included, plays on the chosen arena: Sapphire Nocturne or The Sundering.
  // The Shallows names its own arena (js/shallows-setup.js).
  if (!opts.resume && !opts.sagaMap && !opts.previewArena && !opts.descent && (opts.shallows ? opts.shallows.arena.startsWith(SUNDERING) : opts.sundering || arenaChoice() === SUNDERING)) G.setup.sundering=true;
  useMatchArena(G);
  const initialDepth = D.arenaFor(G) || sagaPreview(G) || (inShrine(G) ? 'sanctuary' : R.inFinale(G) ? 'gate' : depth(G));
  seaLevel(0, 0); actShown = 0; bandShown = 0;
  const opening=openSundering(initialDepth);
  if(initialDepth) document.documentElement.dataset.sundering=initialDepth;
  else delete document.documentElement.dataset.sundering;
  if (previewOnly && isNocturne() && Q.get('tableau') === '1' && !G.setup.lesson && !layers.length && !opts.resume) setTableau(G);
  sel = null; busy = false; inspecting = false; preview = null; previous = []; lastSave = null;
  $('game').hidden = false; $('menuBtn').hidden = false;
  $('game').classList.toggle('lesson', !!G.setup.lesson); $('game').classList.toggle('descent', !!G.descent); document.body.classList.toggle('descent', !!G.descent);
  if (G.setup.saga) { const back = document.querySelector('.top .back'); back.href = sagaMap(); back.innerHTML = '<span>‹<span class="back-of"> Saga</span><span class="back-to"> map</span></span>'; }
  const p = L.PRESETS.find(p => p.id === presetFor(G.setup.layers));
  tideDrawn = null;
  $('sub').textContent = G.descent ? 'Endless Descent' : G.setup.saga ? 'Saga ' + Saga.title(sagaHere()) : sagaPreview(G) ? PREVIEW_ARENAS[sagaPreview(G)].name : G.setup.shallows ? arenaOf(G.setup.shallows.arena).name : initialDepth ? (initialDepth==='gate' ? 'Processional Gate' : 'Sundering Depths') : G.setup.lesson ? 'Formation lesson' : G.setup.prototypeGame ? 'Quick Play' : G.setup.quick ? 'Quick match' : G.setup.relaxed ? 'Practice' : p?.name || 'Your own mix';
  soundPhase('planning');
  playFor(G.region); scrollTo(0, 0); tipLvl = 0;
  if(exhibition && isNocturne() && !layers.length && !G.setup.lesson){
    exhibition=false;
    // This separate, unsaved example uses the normal bots, combat and rewards.
    for(let i=0;i<100 && !G.over;i++){
      R.autoTurn(G);
      const label=R.roundAt(G).label,F=R.startFight(G);
      if(!F)continue;
      const opening=openingOf(F.B);
      const result=R.finishFight(G);
      recordBattle(F.B,result,label,opening);
    }
    if(G.over){G.sample=true;render()}
  }
  const story = tellStory(opening), dealt = G;
  if (G.descent) crossBand(opening).then(() => { if (G === dealt) next(); });
  else if (R.inActs(G)) { busy = true; story.then(() => G === dealt && crossAct(opening).then(() => next())); }
  else if(initialDepth && (!flatOn() || G.setup.saga)) {
    busy=true;
    const game=G;
    story.then(()=>{
      if(G!==game)return;
      busy=false;next();
    });
  } else next();
  if (guided && TUT) { guided = false; setTimeout(guide, 500); }
  news = travelNews();
  tellNews();
}
// The Saga's story (saga-story.js): the scene before a match, told once, while its arena is built behind it. A trial link
// tells it every time; &story=0 leaves it out. The first encounter's swim up into the court comes first, and is not covered.
const heard = new Set(), noStory = Q.get('story') === '0';
async function tellStory(opening) {
  if (!G.setup.saga || auto || previewOnly || noStory) return opening;
  const game = G, e = sagaHere(), s = tale(e.n, 'before'), first = e.n === 1;
  if (!s || heard.has(e.n) || !G.setup.trial && Saga.told().includes(e.n)) return opening;
  if (first) {
    await opening; if (G !== game) return;
    if (!flatOn()) { await board3d(); if (G !== game) return; }
    busy = false; render(); busy = true; // the court stands before the scene is read over it
    const root = document.documentElement.dataset;
    for (let i = 0; i < 80 && (root.ascending || root.arriving); i++) await new Promise(done => setTimeout(done, 200));
    if (G !== game) return;
  }
  const el = $('tale') || document.body.appendChild(Object.assign(document.createElement('div'), {id: 'tale'}));
  const row = e.num === 'Finale' ? Saga.inRegion(Saga.regionOf(e)).slice(0, 5) : [e];
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', e.name);
  el.innerHTML = `<div class="tale-in"><div class="tale-lamps" aria-hidden="true">${e.boss ? `<img class="giant" src="../art/${e.boss}.webp" alt="">` : row.map(x => `<img src="../art/saga/lamp-${x.n}.webp" alt="">`).join('')}</div>
    <small>${esc(e.num)}</small><h2>${esc(e.name)}</h2>${sceneHtml(e.n, 'before')}<button type="button" class="begin">Begin</button></div>`;
  el.className = 'on' + (first ? ' open' : '') + (Saga.regionOf(e) === 'africa' ? ' africa' : '');
  const go = el.querySelector('button'); el.onkeydown = k => k.stopPropagation(); // the match's own keys wait
  go.focus({preventScroll: true});
  await new Promise(done => { go.onclick = done; });
  heard.add(e.n); if (!G.setup.trial) Saga.tell(e.n);
  go.disabled = true; go.textContent = 'Opening…';
  await opening;
  el.className = el.className.replace('on', 'off'); setTimeout(() => { if (el.classList.contains('off')) el.remove(); }, 700);
}
let news = ''; // what this Saga match brings, said once the opening choice is out of the way
function travelNews() {
  const k = R.you(G).carry; if (!k || k.now) return G.foes ? 'Rivals wear items here.' : '';
  const hunter = G.players.find(p => p.carry?.nemesis);
  if (R.inFinale(G)) return `${byId[k.cid].name} waits outside. ${needs(k)} So does its shadow, for the Other You.`;
  return `${byId[k.cid].name} waits outside. ${needs(k)}${hunter ? ` ${hunter.name} brings its nemesis: ${byId[hunter.carry.cid].name}.` : ''}`;
}
const needs = k => k.now ? '' : `It enters from ${R.entryStage(G)}-1, once you ${L.ENTRY[k.by].ask}${R.inActs(G) ? `, or at ${L.FINALE.door}-1 regardless` : ''}.`;
const soonToast = s => { const game = G; setTimeout(() => { if (G === game && !busy) toast(s, 7000); }, auto ? 0 : 1500); };
// Said whenever the board is yours again: first the news, then whoever has just walked in.
function tellNews() {
  tellRisen();
  if (!G || G.pending.length || busy || G.over) return;
  if (G.setup.saga && G.round === 1 && !G.opened) { // the encounter's name and one line, then what this match brings
    G.opened = true; if (!R.inActs(G)) banner(sagaHere().name, sagaHere().line); if (news) { const n = news, game = G; news = ''; setTimeout(() => { if (G === game && !busy) toast(n, 7000); }, auto ? 0 : 2600); }
    if (!G.entrances?.length) return;
  }
  const come = G.entrances || []; G.entrances = [];
  if (R.you(G).shutOut === G.round) { const k = byId[R.you(G).carry.cid].name; news = ''; soonToast(`${k} is at the door, but there is nowhere to stand. Sell or place a creature from your bench, and ${k} comes in next round.`); if (!come.length) return; }
  if (!come.length) { if (news) { toast(news, 7000); news = ''; } return; }
  news = '';
  const mine = come.find(e => e.p === 0), theirs = come.filter(e => e.p !== 0), hunter = theirs.find(e => e.nemesis), yours = R.you(G).carry;
  const line = e => e.shadow ? `The Other You kept a ${byId[e.cid].name} too.` : `${G.players[e.p].name} brings in ${byId[e.cid].name} ${stars(e.star)}${e.left ? ', whom you left behind' : ''}.`;
  // the nemesis is news; the other rivals' champions are only worth saying on a quiet round (the log has them all)
  const say = (hunter ? line(hunter) : mine ? '' : theirs.map(line).join(' ')) + (hunter?.shadow ? (theirs.some(e => e.left) ? ' ' + line(theirs.find(e => e.left)) : '') : hunter && yours ? ` It hunts ${byId[yours.cid].name}. ${L.NEMESIS_WORDS[L.threatOf(byId[yours.cid])]}` : '');
  const game = G, soon = (ms, f) => setTimeout(() => { if (G === game && !busy) f(); }, auto ? 0 : ms);
  soon(1500, () => { // let the last fight's result be read first, and the name be read before the small print
    const e = mine || hunter; if (e) banner(byId[e.cid].name + ' ' + stars(e.star), mine ? 'has come for you' : e.shadow ? 'your own shadow enters' : 'your nemesis enters');
    if (mine) enter3d(mine.uid);
    soon(e ? 2400 : 0, () => {
      const cost = mine && R.upkeepOf(G), benched = mine && R.you(G).bench.some(u => u.uid === mine.uid);
      toast([benched && 'It waits on your bench.', cost && `Upkeep: ${cost} gold a round, held back for you.`, say].filter(Boolean).join(' ') || 'The gallery is on its feet.', 6000);
    });
  });
}
const scarWord = n => n + (n === 1 ? ' scar' : ' scars');
const scarLine = n => scarWord(n) + ': ' + Math.round(100 * L.scarHealth(n) - 100) + '% health, +' + Math.round(100 * L.scarDamage(n) - 100) + '% damage.' + (n >= L.SCAR_MAX ? ' More scars change nothing now.' : '');
function change(fn) {
  const before = R.snapshot(G), result = fn();
  if (before && before !== R.snapshot(G)) {
    previous.push(before);
    if (previous.length > 15) previous.shift();
  }
  return result;
}
function undo() {
  if (!previous.length || busy || (G.pending.length && !R.openingCounsel(G))) return;
  G = R.restore(previous.pop()); sel = null; render();
}
// the guided first game: a spotlight walks through one shop turn and into the first fight
function guide() {
  if (!G) return;
  const me = () => R.you(G), owned = () => me().board.length + me().bench.length, start = owned();
  const at = {
    shop: {el: '#shop', wait: () => owned() > start},
    bench: {el: '#bench', wait: () => sel && sel.type === 'unit', skipIf: () => !me().bench.length},
    floor: {el: '#floor', wait: () => me().board.length >= 1, skipIf: () => me().board.length >= 1},
    more: {el: () => document.querySelector('#bench .u') ? '#bench' : '#floor', wait: () => !me().bench.length || R.places(me()) >= me().lvl, skipIf: () => !me().bench.length || R.places(me()) >= me().lvl},
    bar: {el: '#shopbar'},
    traits: {el: () => $('traits').getClientRects().length ? $('traits') : $('tools').querySelector('[data-bonds]')},
    fight: {el: () => document.querySelector('[data-a="fight"]'), wait: () => busy || G.round > 1, delay: 0},
  };
  const steps = FIRST_STEPS.map(s => ({...s, ...at[s.id], el: typeof at[s.id].el === 'function' ? at[s.id].el : at[s.id].el}));
  steps.forEach(s => { if (typeof s.el === 'function') { const f = s.el; s.el = () => { const v = f(); return typeof v === 'string' ? document.querySelector(v) : v; }; } });
  T.coach(steps, {title: 'Your first turn', key: 'first'});
}

// ================================================================== drawing the game
function render() { if (!G) return; if (R.inFinale(G) && !busy) seaLevel(R.atSea(G, R.you(G)) ? 1 : 0, G.act === 5 ? 1 : 0); if(!busy)soundPhase(G.over?'results':'planning'); dismissReadout(); applyArenaPresentation(G.region || G.home); drawWater(); armyBack(); drawStats(); drawLobby(); drawStrip(); drawSky(); drawCouncil(); drawFloor(); drawBench(); drawTray(); drawShop(); drawSel(); drawTraits(); drawLog(); planning(); fitStrip(); persist(); coach?.refresh(); if (Object.keys(G.on).length) setTimeout(tipsNow, 600); }
let preview = null, expanded = false;
function watching(me) {
  if (R.openingCounsel(G)) {
    const options = G.pending[0].options;
    return options.includes(preview) ? preview : options[0];
  }
  return me.observer || me.counsel.at(-1);
}
function layout() {
  const choose = R.openingCounsel(G);
  $('expand').hidden = choose || G.setup.lesson;
  $('expand').setAttribute('aria-pressed',String(expanded));
  $('expand').title = isNocturne() && planReady() ? 'Hide controls (H) · Tap the court to restore' :
    expanded ? 'Show side panels' : 'Expand board';
  $('expand').setAttribute('aria-label',$('expand').title);
  $('game').classList.toggle('expanded',expanded && !(isNocturne() && planReady()) && !choose && !G.setup.lesson);
  $('game').classList.toggle('choosing',choose);
  $('game').classList.toggle('has-items',!!R.you(G).tray.length);
}
// Inspect the live formation with absolutely no HUD. A transparent button
// captures the return tap, so it cannot move a selected piece underneath.
const BARE_KEY = 'agora-bare-seen';
function bareCourt(on) {
  dismissReadout();
  const back = $('restoreHud'), battle = $('arena3d').classList.contains('on');
  back.hidden = !on;
  // Until the player has once brought the controls back in a fight, say that a tap does it.
  back.classList.toggle('cue', on && battle && !localStorage.getItem(BARE_KEY));
  document.body.classList.toggle('bare-court',on);
  if (on) {
    if (!battle) guideTiles(null);
    hideTip();
    back.focus({preventScroll:true});
  } else {
    if (!battle) guideTiles(tileGuide(sel?.uid,cursor));
    $(battle ? 'b3speed' : 'expand').focus({preventScroll:true});
  }
}
$('restoreHud').onclick = () => {
  if ($('arena3d').classList.contains('on')) try { localStorage.setItem(BARE_KEY, '1'); } catch {}
  bareCourt(false);
};
$('gl3').addEventListener('click', () => {
  if (isNocturne() && $('arena3d').classList.contains('on')) bareCourt(true);
});
$('expand').onclick = () => {
  if (isNocturne() && planReady()) {
    if (!locked() && !drag) bareCourt(true);
    return;
  }
  expanded = !expanded; layout();
};
function drawCouncil() {
  layout();
  const box = $('council');
  box.hidden = !R.openingCounsel(G);
  if (box.hidden) { box.innerHTML = ''; return; }
  const me = R.you(G), active = watching(me), c = L.COUNSEL_BY[active];
  const expandedBonus = box.dataset.counsel === active && box.querySelector('.counsel-more')?.open;
  const portraits = G.pending[0].options.map(id => counselMini(id, id === active)).join('');
  const fits = c.fit(me.board,R.ctxOf(G,me));
  box.innerHTML = `<h3>Choose counsel</h3><div class="faces">${portraits}</div>
    <div class="teaching" aria-live="polite"><b>${esc(c.name)}</b><button type="button" class="counsel-look" data-look>Full picture</button>
      <p>${esc(c.base)}</p><details class="counsel-more" ${expandedBonus ? 'open' : ''}><summary>Full bonus</summary><p class="${fits ? 'fits' : ''}">${esc(c.big)}</p></details></div>
    <button type="button" class="btn" data-invite>Invite ${esc(c.name)}</button>`;
  box.dataset.counsel = active;
}
$('council').onclick = e => {
  if (busy || !G || !R.openingCounsel(G)) return;
  const pick = e.target.closest('[data-preview]');
  if (pick) {
    preview = pick.dataset.preview;
    drawCouncil(); drawFloor();
    $('council').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  } else if (e.target.closest('[data-look]')) next(true);
  else if (e.target.closest('[data-invite]')) {
    const id = watching(R.you(G));
    change(() => R.answer(G,id));
    render();
    $('shopbar').querySelector('[data-a=fight]').focus({preventScroll:true});
  }
};
function drawStats() {
  const me = R.you(G), need = XPNEED[me.lvl];
  if (G.descent) { $('stats').innerHTML = `<span title="Lamps left" aria-label="${me.hp} lamps left">${emblemArt('lamp')} <b>${Math.max(0, me.hp)}</b></span><span>Lv <b>${me.lvl}</b></span>`; return; }
  $('stats').innerHTML = `<span>♥ <b>${Math.max(0, me.hp)}</b></span><span>Lv <b>${me.lvl}</b>${me.lvl < MAXLVL ? ` <small>${me.xp}/${need}</small>` : ''}</span>`;
}
const shortName = p => p.short || p.name.split(' ')[0];
function drawLobby() {
  if (isNocturne() && !G.setup.sundering && !R.inActs(G) && !inShrine(G) && !sagaPreview(G) && !reducedMotion()) mountFalls();
  if (G.descent) return drawBelow();
  const fighting = G.fight && G.fight.opp;
  const sorted=G.players.slice().sort((a,b)=>b.hp-a.hp || a.id-b.id);
  const mine=R.you(G);
  $('lobby').dataset.place=String(sorted.indexOf(mine)+1);
  $('lobby').innerHTML=sorted.map((p,i)=>{
    const you=p===mine, hp=Math.max(0,p.hp);
    const label=esc((you?'You':p.name)+', rank '+(i+1)+' of '+sorted.length+', '+hp+' health');
    return `<button class="pl ${you?'me':''} ${hp<=0?'out':''} ${fighting===p.id?'foe':''}" data-pid="${p.id}" data-place="${i+1}"
      aria-label="${label}" title="${label}"${you?' aria-current="true"':''}>
      ${isNocturne()?standingFace(p):''}<span class="n">${hp}</span><b>${you?'You':esc(shortName(p))}</b>${G.tablet===p.id?`<em class="holds" title="Holds the Tablet of Destinies">${TABLET_IC}</em>`:''}
      <div class="hpb"><i style="width:${hp/G.startHp*100}%"></i></div></button>`;
  }).join('');
}
$('lobby').onclick = e => { const b = e.target.closest('[data-pid]'); if (b) showPlayer(G.players[+b.dataset.pid]); else if (e.target.closest('[data-foe]')) groupSheet(); };
function lawChip() { if (!G.on.political) return ''; if (!G.law) return `<span class="chipx law" data-k="law">${emblemArt('law')}<b>No law yet</b></span>`; return `<span class="chipx law" data-k="law">${emblemArt('law')}<b>${esc(R.lawName(G.law).name)}</b></span>`; }
function drawStrip() {
  const me = R.you(G), rd = R.roundAt(G), kind = G.descent ? groupName() : rd.kind === 'pve' ? 'Wild creatures' : rd.kind === 'carousel' ? restDay().name : G.boss ? Giant.nameOf(G) : 'A rival';
  let h = `<span class="chipx round" data-k="round" title="${kind}">${rd.label}<span class="encounter"> · ${kind}</span></span>`;
  if (G.on.odyssey) h += `<span class="chipx" data-k="odyssey">${emblemArt('compass')} ${esc(R.regionName(G.region).replace(/^the /, ''))}</span>`;
  h += lawChip();
  if (G.on.divine && me.blessing) h += `<span class="chipx" data-k="bless">${GOD_IC[me.blessing]} <b>${esc(L.BLESSING_BY[me.blessing].name)}</b></span>`;
  if (G.on.walls) { const n = me.stones || 0, up = (me.walls || []).length; h += `<button class="chipx walls${n ? ' high' : ''}" data-k="walls" title="Your walls" aria-label="${up} standing, ${n} to lay">${emblemArt('wall')} <b>${n || up}</b> <i>${n ? 'to lay' : up === 1 ? 'wall' : 'walls'}</i></button>`; }
  if (G.on.tomb) { const t = me.tomb; h += `<button class="chipx tomb${t ? '' : ' high'}" data-k="tomb" title="Your tomb" aria-label="${t ? `${esc(byId[t.u.cid].name)} is in your tomb for ${fightsLeft(t.left)}` : 'Your tomb is empty'}">${emblemArt('tomb')} <b>${t ? t.left : 'Empty'}</b> <i>${t ? t.left === 1 ? 'fight to go' : 'fights to go' : 'tomb'}</i></button>`; }
  if (G.on.line) { const n = R.lineOf(G); h += `<button class="chipx line${n > 0 ? ' mine' : n < 0 ? ' lost' : ''}" data-k="line" title="The line" aria-label="The line: ${n > 0 ? 'you hold a row of theirs' : n < 0 ? 'they hold a row of yours' : 'in the middle'}">${emblemArt('horizon')} <b>${n > 0 ? '+1 row' : n < 0 ? '−1 row' : 'Level'}</b></button>`; }
  if (G.on.oasis) { const n = me.board.filter(u => L.isBank(u.c, u.r)).length; h += `<button class="chipx tide" data-k="oasis" title="The pool" aria-label="${n} of yours at the water">${emblemArt('pool')} <b>${n}</b> <i>at the water</i></button>`; }
  if (G.on.scholarly) for (const id of me.counsel) { const c = L.COUNSEL_BY[id]; const fits = c.fit(me.board, R.ctxOf(G, me)); h += `<button class="chipx" data-k="c:${id}" aria-pressed="${(me.observer || me.counsel.at(-1))===id}" title="Invite ${esc(c.name)} to the terrace" aria-label="Invite ${esc(c.name)} to the terrace">${headSrc(id) ? `<img src="${headSrc(id)}" alt="">` : initials(c.name)}${fits ? '✦' : ''}</button>`; }
  if (G.on.water) { const lv = L.tideOf(R.stageOf(G)), high = lv >= L.TIDE_HIGH; if (R.inFinale(G) && G.act === 5) { const wet = R.atSea(G, me); h += `<span class="chipx tide${wet ? ' sea' : ' high'}" data-k="tide" title="The sea">${emblemArt('tide')} <b>${wet ? 'The sea is in' : 'Held back'}</b></span>`; } else h += `<span class="chipx tide${high ? ' high' : ''}" data-k="tide" title="The tide">${emblemArt('tide')} <b>${high ? 'High tide' : esc(L.TIDE[lv][0].toUpperCase() + L.TIDE[lv].slice(1))}</b></span>`; }
  if (G.on.fields) { const n = (me.fields || []).length; h += `<button class="chipx field" data-k="fields" title="Your fields" aria-label="You hold ${n} field${n === 1 ? '' : 's'}">${emblemArt('field')} <b>${n ? `${n} field${n === 1 ? '' : 's'}` : 'No fields'}</b></button>`; }
  if (G.on.mats) { const n = R.nextMarket(G); if (n) h += `<button class="chipx market-day" data-k="mats" title="The silent trade" aria-label="The silent trade opens ${n === 1 ? 'next round' : `in ${n} rounds`}">${emblemArt('mat')} <b>${n === 1 ? 'Trade next' : `Trade in ${n}`}</b></button>`; }
  if (G.on.political && me.statesman) h += `<span class="chipx" data-k="sm">${SM_IC[me.statesman]} ${esc(L.STATESMAN_BY[me.statesman].name)}</span>`;
  if (G.tablet != null) { const mine = G.tablet === me.id; h += `<button class="chipx tablet${mine ? ' mine' : ''}" data-k="tablet" title="The Tablet of Destinies" aria-label="The Tablet of Destinies: held by ${mine ? 'you' : esc(G.players[G.tablet].name)}">${TABLET_IC}<b>${mine ? 'Yours' : esc(shortName(G.players[G.tablet]))}</b></button>`; }
  if (R.inFinale(G) && sagaGate() && !R.openCourse(G)) { const by = G.wonders[L.LAST_GATE.id].by; h += `<button class="chipx gate${by === me.id ? ' mine' : ''}" data-k="gate" title="The Ishtar Gate" aria-label="The Ishtar Gate: ${by === me.id ? 'yours' : esc(G.players[by].name) + '’s'}">${GATE_IC}<b>${by === me.id ? 'Yours' : esc(shortName(G.players[by]))}</b></button>`; }
  else if (sagaGate()) { const w = R.openCourse(G), W = w && G.wonders[w.id]; h += `<button class="chipx gate" data-k="gate" title="The Ishtar Gate" aria-label="${w ? `${w.name}: ${W.prog[me.id] || 0} of ${w.cost} bricks` : 'The Ishtar Gate is finished'}">${GATE_IC}<b>${w ? `${w.short} ${W.prog[me.id] || 0}/${w.cost}` : 'Finished'}</b></button>`; }
  if (G.on.mythic) for (const r of me.relics) h += `<span class="chipx" data-k="r:${r.id}">${RELIC_IC[r.id]}</span>`;
  if (G.on.terrestrial) {
    if (G.dice) h += `<span class="chipx" data-k="dice"><span class="die roll">${G.dice[0]}</span><span class="die roll">${G.dice[1]}</span></span>`;
    for (const t of me.tiles) { const T = L.TERRAIN[t.t]; h += `<span class="chipx tile ${G.raid === t.n ? 'raided' : ''}" data-k="tile" style="border-color:${T.col}">${T.icon}<span class="num ${t.n === 6 || t.n === 8 ? 'hot' : ''}">${t.n}</span></span>`; }
    if (me.relics.some(r => r.id === 'tripod') && me.tripodStage !== R.stageOf(G)) h += `<span class="chipx" data-k="tripod">${RELIC_IC.tripod} Roll again</span>`;
  }
  if (G.descent) h += descentChips();
  if (me.carry && !me.entered) h += `<button class="chipx waits" data-k="waits" title="${esc(byId[me.carry.cid].name)} waits outside" aria-label="${esc(byId[me.carry.cid].name)} waits outside"><span class="chron-face">${portrait(byId[me.carry.cid], undefined, Math.min(3, me.carry.star))}</span><b>${esc(byId[me.carry.cid].name)} waits</b></button>`;
  document.body.classList.toggle('finale', R.inActs(G));
  $('strip').innerHTML = h; Giant.draw(G);
  if (R.inActs(G)) { // five rules' worth of chips: what this act turns on comes straight after the round
    const first = (R.inHorizon(G) ? [['fields'], ['mats', 'waits'], ['oasis'], ['walls', 'fields'], ['line', 'tomb', 'walls']] : [['tide'], ['waits', 'bless'], ['tablet'], ['law', 'tablet'], ['gate', 'tide', 'tablet']])[G.act - 1], round = $('strip').firstElementChild;
    for (const k of first.reverse()) { const c = $('strip').querySelector(`[data-k="${k}"]`); if (c) round.after(c); }
  }
  fitStrip();
}
// Chips that don't fit lose their words first; what still doesn't fit waits behind a "+2" that lists everything in force.
function fitStrip() {
  const strip = $('strip'), chips = [...strip.querySelectorAll('.chipx:not(.round,.more)')];
  strip.querySelector('.more')?.remove(); strip.classList.remove('tight'); for (const c of chips) c.hidden = false;
  const over = () => strip.scrollWidth > strip.clientWidth + 1;
  if (!strip.clientWidth || !over()) return;
  strip.classList.add('tight'); if (!over()) return;
  const more = Object.assign(document.createElement('button'), {className: 'chipx more', type: 'button'}); more.dataset.k = 'more'; strip.append(more);
  let n = 0;
  for (let i = chips.length - 1; i > 0; i--) { chips[i].hidden = true; more.textContent = '+' + ++n; more.setAttribute('aria-label', n + ' more in force'); if (!over()) break; }
}
let fitting = 0;
new ResizeObserver(() => { cancelAnimationFrame(fitting); fitting = requestAnimationFrame(() => { if (G) fitStrip(); }); }).observe($('strip')); // the board's own layout arrives after the first drawing
function inForce() {
  const name = c => c.title && !/^Invite /.test(c.title) ? c.title : c.dataset.k.startsWith('c:') ? L.COUNSEL_BY[c.dataset.k.slice(2)].name : c.dataset.k.startsWith('r:') ? L.RELIC_BY[c.dataset.k.slice(2)].name : c.dataset.k === 'house' ? 'House rule' : c.dataset.k === 'strange' ? 'Strange relics' : c.dataset.k === 'law' ? 'The law' : c.dataset.k === 'bless' ? 'Your god' : '';
  modal(`<h2>In force</h2><div class="in-force">${[...$('strip').querySelectorAll('.chipx:not(.round,.more)')].map(c => { const b = c.querySelector('b')?.textContent || '', n = name(c), pic = c.querySelector('img,svg,.chron-face')?.outerHTML || '';
    return `<button type="button" data-k="${esc(c.dataset.k)}">${pic}<span><b>${esc(n || c.textContent.trim())}</b>${n && b && b !== n ? `<small>${esc(b)}</small>` : ''}</span></button>`; }).join('')}</div><div class="row"><button class="btn pri" data-done>Done</button></div>`, false);
  $('box').onclick = e => {
    const b = e.target.closest('[data-k]'); if (b) { close(); return stripChip(b.dataset.k); }
    if (e.target.closest('[data-done]')) close();
  };
}
Giant.onTap(() => { if (!G?.boss || busy || G.pending.length) return; if (!Giant.meeting(G)) return toast(roundTip(), 4500); modal(Giant.sheet(G), false); $('box').onclick = e => { if (e.target.closest('[data-done]')) close(); }; });
$('strip').onclick = e => { const b = e.target.closest('[data-k]'); if (b && G) stripChip(b.dataset.k); };
function stripChip(k) {
  const me = R.you(G);
  if (k === 'more') return inForce();
  if (k === 'house' || G.descent && k === 'round') return groupSheet();
  if (k === 'strange') return strangeSheet();
  if (k === 'law') toast(G.law ? `${R.lawName(G.law).name}: ${R.lawName(G.law).txt}${G.law.stages > 1 ? ' Set in stone: it stands through the next senate too.' : ''}` : `The senate first meets at ${G.setup.saga ? '2-1' : '2-2'}.`, 4000);
  else if (k === 'tablet') toast(`The Tablet of Destinies. ${L.TABLET_TXT}`, 7000);
  else if (k === 'gate') wondersModal();
  else if (k === 'bless') toast(`${L.BLESSING_BY[me.blessing].name}: ${L.BLESSING_BY[me.blessing].txt}`, 4500);
  else if (k.startsWith('c:')) { me.observer=k.slice(2); drawStrip(); drawFloor(); persist(); const c = L.COUNSEL_BY[k.slice(2)], fits = c.fit(me.board, R.ctxOf(G, me)); toast(`${c.name}. ${c.base} ${fits ? 'Your board fits: ' : 'If your board fits: '}${c.big}`, 6000); }
  else if (k === 'sm') { const s = L.STATESMAN_BY[me.statesman]; toast(`${s.name} of ${s.from}. ${s.txt} ${s.move}: ${s.moveTxt}`, 6000); }
  else if (k.startsWith('r:')) { const r = L.RELIC_BY[k.slice(2)]; relicSheet(r.id); }
  else if (k === 'dice') toast(G.raid ? `Last roll ${G.dice[0] + G.dice[1]}. Raiders hold every ${G.raid} until the next seven.` : `Last roll ${G.dice[0] + G.dice[1]}.`, 3500);
  else if (k === 'tile') toast('Your lands pay when their number is rolled. 6 and 8 come up most and pay least; 2 and 12 are rare and pay most. A seven sends raiders.', 6000);
  else if (k === 'tripod') { const d = R.tripodReroll(G); if (d) toast(`The Pythia rolls ${d[0] + d[1]} for your lands.`); render(); }
  else if (k === 'odyssey') toast('The Odyssey: each stage moves the lobby to a new region, with its own creatures and wonders.', 4500);
  else if (k === 'waits') toast(`${byId[me.carry.cid].name} ${stars(me.carry.star)} is waiting outside. ${me.shutOut === G.round ? 'Your bench is full: free a space and it comes in next round.' : needs(me.carry)}${L.UPKEEP[me.carry.star] ? ` Then ${L.UPKEEP[me.carry.star]} gold a round.` : ''}`, 6000);
  else if (k === 'round') toast(roundTip(), 4500);
  else if (k === 'tide') toast(tideTip(), 6500);
  else if (k === 'fields') toast(fieldTip(), 7500);
  else if (k === 'walls') { if (R.you(G).stones > 0 && !busy) wallInHand(); else toast(wallTip(), 7500); }
  else if (k === 'tomb') { if (busy) return; tombModal(); }
  else if (k === 'line') toast(lineTip(), 8000);
  else if (k === 'oasis') toast(`Every second of a fight, the side with more creatures on the damp squares heals ${Math.round(L.POOL.heal * 100)}% of its health. Level, and nobody does. Each stage your rivals get thirstier.`, 7500);
  else if (k === 'mats') toast('Twice a stage. Leave a creature on your mat and rivals put gold beside it. Then put gold beside something of theirs. In the middle of a stage every mat has an item part on it too.', 7500);
}
// Saga's walls: what one does, and laying one
const wallTip = () => `Behind a wall of yours, right in front of it, a creature takes ${Math.round(L.WALLS.cover.less * 100)}% less and hits ${Math.round(L.WALLS.cover.more * 100)}% harder. You get one each stage, and one from every rival you beat who has any. Lose to a rival and yours goes to them.`;
const walls = opp => G.on.walls ? [...R.you(G).walls || [], ...(opp?.walls || []).map(w => ({c: w.c, r: ROWS - 1 - w.r}))] : [];
function wallInHand() { sel = sel?.type === 'wall' ? null : {type: 'wall'}; render(); }
const wallGuide = ({zone, c, r}) => zone === 'board' && r >= top0() && !R.wallReason(G, R.you(G), c, r) ? 'ok' : '';
function layAt(c, r) {
  const why = R.wallReason(G, R.you(G), c, r); if (why) return toast(why);
  change(() => R.layWall(G, c, r)); sfx(pick3('thud'), .5); sel = null; render();
}
const wallButton = () => { const n = G.on.walls && R.you(G).stones || 0; return n && !G.pending.length ? `<button type="button" class="lay-wall" data-lay aria-pressed="${sel?.type === 'wall'}">${emblemArt('wall')}<span>${sel?.type === 'wall' ? 'Tap a lit square' : n > 1 ? `Lay a wall · ${n}` : 'Lay a wall'}</span></button>` : ''; };
// Saga's tomb: who goes in, and until when
let tombPassed = 0;
function tombModal() {
  let picked = sel?.type === 'unit' ? sel.uid : null; sel = null;
  const draw = () => { const at = $('box').scrollTop; modal(tombScreen(G, picked, {esc, painting, starsOf})); $('box').scrollTop = at; };
  draw();
  $('box').onclick = e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.body) { picked = picked === +b.dataset.body ? null : +b.dataset.body; draw(); return $('box').querySelector(`[data-body="${b.dataset.body}"]`)?.focus({preventScroll: true}); }
    if ('seal' in b.dataset) return seal(picked);
    if ('dig' in b.dataset) { change(() => R.digUp(G)); sfx(pick3('thud'), .4); toast('Back out it comes, looking well rested.', 2600); }
    else if (!R.you(G).tomb) tombPassed = G.round;
    close(); render();
  };
}
function seal(uid) {
  const why = R.tombReason(G, R.you(G), uid); if (why) return toast(why);
  const u = [...R.you(G).board, ...R.you(G).bench].find(x => x.uid === uid); change(() => R.bury(G, uid));
  close(); sel = null; sfx(pick3('thud'), .6); toast(`${byId[u.cid].name} goes in. The door is sealed for ${L.TOMB.fights} fights.`, 3200); render();
}
const tombButton = () => G.on.tomb && !R.you(G).tomb && !G.pending.length && tombPassed !== G.round && buriable(G).length ? `<button type="button" class="lay-wall" data-tomb>${emblemArt('tomb')}<span>Bury a creature</span></button>` : '';
// whoever came out of the ground this round
function tellRisen() {
  const up = G.risen?.[0]; if (!up || busy || G.pending.length || G.over) return; G.risen = [];
  const game = G; setTimeout(() => { if (G !== game || busy) return; banner(`${byId[up.cid].name} ${stars(up.star)}`, 'is back, and grander'); sfx('levelup', .5); }, auto ? 0 : 1500);
}
// Saga's fields: what one does, who has them, when they pay
function fieldTip() {
  const n = p => (p.fields || []).length, top = R.rivals(G).sort((a, b) => n(b) - n(a))[0];
  return `Whoever starts a fight on a field gains ${Math.round((L.FIELD.hp - 1) * 100)}% health. Win, and your best survivor’s square becomes one, or you take the loser’s newest. Each pays ${L.FIELD.pay} gold on the carousel’s day. You can hold ${L.FIELD.max}.` + (top && n(top) ? ` ${top.name} has ${n(top)}.` : '');
}
function lineTip() {
  const n = R.lineOf(G), more = Math.round(L.HORIZON.held * 100);
  return (n > 0 ? 'You hold a row of their ground, so you place on five rows and they have three.' : n < 0 ? 'They hold a row of yours, so you place on three rows and they have five.' : 'The line is in the middle.')
    + ` Beat a rival and it moves a row their way; lose and it moves a row yours, never more than one. Whoever starts on won ground hits ${more}% harder.`;
}
// yours, and while a fight is on, your opponent's across the line
const fields = opp => G.on.fields ? [...R.you(G).fields || [], ...(opp?.fields || []).map(f => ({c: f.c, r: ROWS - 1 - f.r}))].map(f => ({...f, open: !(G.fight?.B.units || R.you(G).board).some(u => u.c === f.c && u.r === f.r)})) : [];
// Saga's water: a few words, then the numbers
function tideTip() {
  const st = R.stageOf(G), lv = L.tideOf(st), high = lv >= L.TIDE_HIGH;
  if (R.inFinale(G) && G.act === 5) return R.atSea(G, R.you(G)) ? `The sea is in. In every fight your creatures lose ${+(100 * L.FINALE.sea).toFixed(1)}% of their health a second; sea creatures don’t mind. Finish the gate and it stops at your side.` : 'Your gate holds. The sea stops in the middle of the floor, and your rivals fight in it.';
  return `The water is ${L.TIDE[lv]}. It rises every stage. ` + (high ? `High tide: Marid and Bahamut gain ${Math.round((L.TIDE_HP - 1) * 100)}% health and ${Math.round((L.TIDE_DMG - 1) * 100)}% damage. ` : `At waist-deep (stage 3) it turns high: Marid and Bahamut grow stronger. `)
    + `The flooded square: sea creatures there hit ${Math.round((L.FLOOD_SEA_DMG - 1) * 100)}% harder; anyone else attacks ${Math.round((1 - L.FLOOD_SLOW) * 100)}% slower.`;
}
// the water over the page: rain on wild rounds, and a surge up the screen when the tide rises
let tideDrawn = null;
function drawWater() {
  let w = $('sagaWater');
  if (!G.on.water) { if (w) w.hidden = true; delete document.documentElement.dataset.tide; return; }
  if (!w) { w = document.createElement('div'); w.id = 'sagaWater'; w.setAttribute('aria-hidden', 'true'); w.innerHTML = '<i class="rain"></i><i class="surge"></i>'; document.body.append(w); }
  w.hidden = false;
  const st = R.stageOf(G), lv = L.tideOf(st);
  document.documentElement.dataset.tide = lv;
  w.classList.toggle('raining', !!G.rain && !G.over);
  if (tideDrawn != null && lv > tideDrawn && !reducedMotion()) { w.classList.remove('rising'); void w.offsetWidth; w.classList.add('rising'); }
  if (tideDrawn != null && lv > tideDrawn && !R.inFinale(G)) toast(`The tide rises: ${L.TIDE[lv]}.` + (lv === L.TIDE_HIGH ? ' High tide: Marid and Bahamut wake.' : ''), 4000);
  tideDrawn = lv;
}
// the flooded square on both floors (yours and, mirrored, the rival's)
const floods = () => G.on.water ? [L.floodTile(G.seed, 'A', COLS, ROWS), L.floodTile(G.seed, 'B', COLS, ROWS)] : [];
function roundTip() {
  const rd = R.roundAt(G);
  return rd.kind === 'pve' ? 'Wild creatures this round: win for item components.' : rd.kind === 'carousel' ? restDay().txt : G.boss ? `This round ${Giant.nameOf(G)} is waiting. Tap its health bar for what it will do.` : 'This round you face one of your rivals, chosen as the fight opens.';
}

// mid-stage there is no fight. Usually the carousel turns; Saga IV and V spend the day their own way.
const restDay = () => G.setup.saga && (G.setup.sagaMap === 4 || R.inFinale(G) && G.act === 4) ? {name: 'The senate sits', txt: 'The senate sits today instead of the carousel. Every keeper is paid an item part.'}
  : G.setup.saga && (G.setup.sagaMap === 5 || R.inFinale(G) && G.act === 5) ? {name: 'A building day', txt: 'No fight today. Lay bricks, take wages, or borrow tools.'}
  : G.on.mats ? {name: 'A trading day', txt: 'No fight today. The mats are out, and everything on them comes with an item part.'}
  : {name: 'The carousel', txt: 'The carousel: everyone takes a creature with an item, the lowest health first.'};
const sagaGate = () => !!G.setup.saga && (G.setup.sagaMap === 5 || R.inFinale(G) && G.act === 5);
const TABLET_IC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l1 3v12l-1 3H6l-1-3V6Z" fill="#2c4f86" stroke="#f3d58c" stroke-width="1.6"/><path d="M8 8h3l1-1M14 8h2M8 12h2l1 1M13 12h3M8 16h4M14 16l2-1" stroke="#f3d58c" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>';
const GATE_IC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21V7l1-1V4h2v2h1V4h2v3h6V4h2v2h1V4h2v2l1 1v14h-6v-6a3 3 0 0 0-6 0v6Z" fill="#2558a5" stroke="#f3d58c" stroke-width="1.5" stroke-linejoin="round"/></svg>';
// who holds which relic, and one tap to change it
function relicSheet(id) {
  const me = R.you(G), r = L.RELIC_BY[id], held = me.relics.find(x => x.id === id); if (!held || busy) return;
  const all = [...me.board, ...me.bench];
  modal(`<h2>${RELIC_IC[id]} ${esc(r.name)}</h2><p>${esc(r.txt)}</p>${['draupnir', 'sampo', 'pandora', 'tripod'].includes(id) ? '<p class="fine">It works for you whoever carries it.</p>' : `<p class="fine">Who carries it?</p><div class="relic-row">${all.map(u =>
    `<button type="button" data-uid="${u.uid}" aria-pressed="${held.uid === u.uid}"><span class="chron-face">${portrait(byId[u.cid], undefined, u.star)}</span><b>${esc(byId[u.cid].name)}</b><small>${starsOf(u)}${me.bench.includes(u) ? ' · bench' : ''}</small></button>`).join('')}</div>`}
    <p class="fine">${me.bench.some(u => u.uid === held.uid) && !['draupnir', 'sampo', 'pandora', 'tripod'].includes(id) ? 'Its carrier is on the bench. A relic only works in the fight.' : ''}</p>
    <div class="row"><button class="btn pri" data-done>Done</button></div>`, false);
  $('box').onclick = e => {
    const b = e.target.closest('[data-uid]'); if (b) { change(() => R.equipRelic(G, id, +b.dataset.uid)); render(); return relicSheet(id); }
    if (e.target.closest('[data-done]')) close();
  };
}

// ------------------------------------------------------------------ the sky and its wonders
const SHAPES = {
  terraces: 'M5 50 H75 V40 H68 V30 H58 V20 H22 V30 H12 V40 H5 Z',
  gate: 'M8 50 V14 L16 8 L24 14 V20 H56 V14 L64 8 L72 14 V50 H50 V34 A10 10 0 0 0 30 34 V50 Z',
  columns: 'M4 50 V44 H76 V50 Z M8 44 V20 H14 V44 Z M22 44 V20 H28 V44 Z M36 44 V20 H42 V44 Z M50 44 V20 H56 V44 Z M64 44 V20 H70 V44 Z M4 20 L40 6 L76 20 Z',
  pyramid: 'M2 50 L40 6 L78 50 Z',
  walls: 'M2 50 V22 H8 V16 H14 V22 H22 V16 H28 V22 H36 V10 H44 V22 H52 V16 H58 V22 H66 V16 H72 V22 H78 V50 Z',
  statue: 'M30 50 V42 H50 V50 Z M36 42 L34 20 L40 12 L46 20 L44 42 Z M46 22 L56 6 L58 8 L48 24 Z',
  hall: 'M6 50 V26 L40 8 L74 26 V50 Z M34 50 V36 H46 V50 Z',
  castle: 'M12 50 V32 H68 V50 Z M18 32 L40 22 L62 32 Z M24 24 V18 H56 V24 Z M28 18 L40 10 L52 18 Z',
  ziggurat: 'M4 50 H76 V42 H68 V34 H60 V26 H50 V18 H30 V26 H20 V34 H12 V42 H4 Z',
  tower: 'M28 50 L32 24 H48 L52 50 Z M33 24 V16 H47 V24 Z M36 16 V8 H44 V16 Z M38 8 L40 3 L42 8 Z',
  stones: 'M6 50 V22 H14 V50 Z M22 50 V22 H30 V50 Z M4 22 V16 H32 V22 Z M44 50 V24 H52 V50 Z M60 50 V24 H68 V50 Z M42 24 V18 H70 V24 Z M34 50 V36 H40 V50 Z M72 50 V34 H78 V50 Z',
  ranks: 'M6 36 V27 H12 V36 Z M7 27 V22 H11 V27 Z M16 36 V27 H22 V36 Z M17 27 V22 H21 V27 Z M26 36 V27 H32 V36 Z M27 27 V22 H31 V27 Z M36 36 V27 H42 V36 Z M37 27 V22 H41 V27 Z M46 36 V27 H52 V36 Z M47 27 V22 H51 V27 Z M56 36 V27 H62 V36 Z M57 27 V22 H61 V27 Z M66 36 V27 H72 V36 Z M67 27 V22 H71 V27 Z M2 50 V41 H8 V50 Z M3 41 V36 H7 V41 Z M12 50 V41 H18 V50 Z M13 41 V36 H17 V41 Z M22 50 V41 H28 V50 Z M23 41 V36 H27 V41 Z M32 50 V41 H38 V50 Z M33 41 V36 H37 V41 Z M42 50 V41 H48 V50 Z M43 41 V36 H47 V41 Z M52 50 V41 H58 V50 Z M53 41 V36 H57 V41 Z M62 50 V41 H68 V50 Z M63 41 V36 H67 V41 Z M72 50 V41 H78 V50 Z M73 41 V36 H77 V41 Z',
};
function drawSky() {
  const sky = $('sky');
  if (!G.on.monumental || sagaGate()) { sky.className = 'sky none'; sky.innerHTML = ''; return; }
  sky.className = 'sky';
  const ws = R.regionWonders(G), me = R.you(G);
  let svg = `<svg viewBox="0 0 300 58" preserveAspectRatio="xMidYMax meet"><defs>`;
  ws.forEach((w, i) => {
    const W = G.wonders[w.id], best = Math.max(0, ...Object.values(W.prog)), f = W.by != null ? 1 : Math.min(1, best / w.cost);
    svg += `<clipPath id="wc${i}"><rect x="0" y="${50 - 50 * f}" width="80" height="${60}"/></clipPath>`;
  });
  svg += `</defs>`;
  const gap = 300 / ws.length, sc = Math.min(1, (gap - 4) / 80), x0 = (gap - 80 * sc) / 2;
  ws.forEach((w, i) => {
    const W = G.wonders[w.id], x = x0 + i * gap, col = W.by === me.id ? '#8fe0ff' : W.by != null ? '#ff8a96' : '#e2b766';
    svg += `<g transform="translate(${x},${4 + 50 * (1 - sc)}) scale(${sc})"><path d="${SHAPES[w.shape]}" fill="rgba(255,240,210,.06)" stroke="rgba(226,183,102,.35)" stroke-width="1"/>
      <path d="${SHAPES[w.shape]}" fill="${col}" opacity="${W.by != null ? .95 : .55}" clip-path="url(#wc${i})"/></g>`;
  });
  sky.innerHTML = svg + `</svg><span class="lbl">Wonders · tap to build</span>`;
}
$('sky').onclick = () => { if (G && G.on.monumental && !busy) wondersModal(); };

// ------------------------------------------------------------------ the floor in the shop
// While shopping only your half shows, under a thin strip for the far side; the fight opens the whole floor.
const TOP = 24, top0 = () => G ? R.frontRow(G) : HALF; // the first row that is yours to stand on
// A combat token is exactly one cell wide and tall. Relative translations
// keep it on the same square through rotation, even with the clock stopped.
function fightPosition(c, r) { return `translate(${c * 100}%,${r * 100}%)`; }
function cellXY(c, r, shop) {
  return shop ? `transform:translate(${c * CS}px,${TOP + (r - top0()) * CS}px)` : 'transform:' + fightPosition(c, r);
}
let cursor=null;
function tileGuide(uid,target=null) {
  const p=R.you(G), u=[...p.board,...p.bench].find(x=>x.uid===uid);
  if(!u) return ()=> '';
  const centre=target || (p.board.includes(u)?u:null), range=byId[u.cid].range || 1;
  return ({zone,c,r})=>{
    if(zone!=='board') return '';
    if(target && c===target.c && r===target.r) {
      const move=R.placementAt(G,uid,c,r);
      return move.reason?'blocked':move.there?'swap':'target';
    }
    if(u.c===c && u.r===r) return 'sel';
    const reach=centre && Math.max(Math.abs(r-centre.r),Math.abs(c-centre.c))<=range;
    if(r<R.frontRow(G)) return reach?'reach':'';
    const move=R.placementAt(G,uid,c,r);
    return move.reason?'':move.there?'swap':reach?'reach':'ok';
  };
}
function previewTile(target) {
  if(sel?.type!=='unit' || busy || !G) return;
  if(target && (target.r<R.frontRow(G) || target.r>=ROWS || target.c<0 || target.c>=COLS)) target=null;
  if(cursor?.r===target?.r && cursor?.c===target?.c) return;
  cursor=target;
  const hi=tileGuide(sel.uid,target);
  if(planReady()) guideTiles(hi);
  else for(const square of $('floor').querySelectorAll('.cell')) square.dataset.mark=hi({zone:'board',c:+square.dataset.c,r:+square.dataset.r});
  const hint=$('floor').querySelector('.aim-note');
  if(!hint) return;
  if(!target){hint.textContent='';return}
  const {c,r}=target, {there,reason,changes}=previewMove(G,sel.uid,c,r);
  const u=[...R.you(G).board,...R.you(G).bench].find(u=>u.uid===sel.uid);
  const row=r===R.frontRow(G)?'Front':r===ROWS-1?'Back':'Middle';
  hint.textContent=reason || `${String.fromCharCode(65+c)}${r-R.frontRow(G)+1} · ${row} · ${there?'Swap with '+byId[there.cid].name:'Range '+byId[u.cid].range}${changes.length?' · '+describeChanges(changes):''}`;
}
function tileAt(el,x,y) {
  if(!el?.closest('#floor')) return null;
  const t=pick3d(x,y) || el.closest('.cell')?.dataset ||
    R.you(G).board.find(u=>u.uid===+el.closest('.u')?.dataset.uid);
  return t && (!t.zone || t.zone==='board')?{c:+t.c,r:+t.r}:null;
}
const aimNote='<span class="aim-note" aria-live="polite"></span>';
function drawFloor() {
  cursor=null;
  if (busy) return;
  const me = R.you(G), f = $('floor'), selU = sel && sel.type === 'unit' ? sel.uid : null;
  if (planReady()) return drawFloor3d(me, f, selU);
  f.classList.remove('in3d'); if (f.querySelector('#gl3') || $('arena3d').classList.contains('planning')) show3d(null);
  f.classList.add('shopping'); f.style.height = (TOP + (ROWS - top0()) * CS + 2) + 'px';
  let h = `<div class="mid" style="top:${TOP - 2}px"></div>`;
  for (const t of floods()) if (t.r >= top0()) h += `<div class="flood" title="Flooded" style="left:${t.c * CS}px;top:${TOP + (t.r - top0()) * CS}px;width:${CS}px;height:${CS}px"></div>`;
  for (const t of fields().filter(t => t.r >= top0())) h += `<div class="field-sq" title="Your field" style="left:${t.c * CS}px;top:${TOP + (t.r - top0()) * CS}px;width:${CS}px;height:${CS}px"></div>`;
  if (G.on.oasis) for (let r = top0(); r < ROWS; r++) for (let c = 0; c < COLS; c++) { const wet = R.solidAt(G, me, c, r); if (wet || L.isBank(c, r)) h += `<div class="${wet ? 'pool-sq' : 'bank-sq'}" title="${wet ? 'The pool' : 'At the water'}" style="left:${c * CS}px;top:${TOP + (r - top0()) * CS}px;width:${CS}px;height:${CS}px"></div>`; }
  for (const w of walls().filter(w => w.r >= top0())) h += `<div class="wall-sq" title="Your wall" style="left:${w.c * CS}px;top:${TOP + (w.r - top0()) * CS}px;width:${CS}px;height:${CS}px"></div>`;
  if (sel?.type === 'wall') for (let r = top0(); r < ROWS; r++) for (let c = 0; c < COLS; c++) h += `<div class="cell drop" data-mark="${wallGuide({zone: 'board', c, r})}" data-c="${c}" data-r="${r}" style="left:${c * CS}px;top:${TOP + (r - top0()) * CS}px"></div>`;
  const guide=tileGuide(selU);
  if (selU != null) for (let r = top0(); r < ROWS; r++) for (let c = 0; c < COLS; c++) h += `<div class="cell drop" data-mark="${guide({zone:'board',c,r})}" data-c="${c}" data-r="${r}" style="left:${c * CS}px;top:${TOP + (r - top0()) * CS}px"></div>`;
  const fit = sel?.type === 'item' ? itemFit(sel.idx) : null;
  for (const u of me.board) h += token(u, 'A', u.uid === selU ? 'sel' : fit ? 'fit-' + fit(u) : '').replace('class="u', `style="${cellXY(u.c, u.r, true)}" class="u`);
  if (!me.board.length && me.bench.length && selU == null) h += `<span class="hint" style="top:${TOP + CS * 1.6}px">Tap a creature on your bench, then a square here.</span>`;
  const rd = R.roundAt(G);
  h += `<span class="foecap">${rd.kind === 'carousel' ? 'No fight this round' : G.descent ? 'Below: ' + esc(groupName()) : rd.kind === 'pve' ? 'Next: wild creatures' : G.boss ? Giant.caption(G) : 'Next: a rival, chosen as the fight opens'}</span>`;
  h += `<span class="cap">${R.places(me)}/${me.lvl} places</span>`;
  f.innerHTML = h+aimNote+wallButton()+tombButton();
}
// In Nocturne the floor is a full-screen hit surface over the combat canvas.
const courtHit = el => el.id === 'gl3' || (isNocturne() && planReady() && el === $('floor'));
function drawFloor3d(me, f, selU) {
  f.classList.add('shopping', 'in3d'); f.style.height = Math.round(CS * COLS * .7) + 'px';
  for (const el of [...f.children]) if (el.id !== 'gl3' && el.id !== 'ov3') el.remove();
  const rd = R.roundAt(G), selAt = selU != null ? me.board.find(u => u.uid === selU) : null;
  let h = `<span class="foecap">${rd.kind === 'carousel' ? 'No fight this round' : G.descent ? 'Below: ' + esc(groupName()) : rd.kind === 'pve' ? 'Next: wild creatures' : G.boss ? Giant.caption(G) : 'Next: a rival, chosen as the fight opens'}</span>`;
  if (!me.board.length && me.bench.length && selU == null) h += `<span class="hint" style="top:38%">Tap a creature on your bench, then a square here.</span>`;
  else if (selU != null && !selAt) h += `<span class="hint low">Tap a lit square to place it.</span>`;
  h += `<span class="cap">${R.places(me)}/${me.lvl} places</span>`;
  f.insertAdjacentHTML('beforeend', h+aimNote+wallButton()+tombButton());
  floodTiles(floods()); fieldTiles(fields()); wallTiles(walls(), true); shoreAt(G.on.oasis ? L.isBank : null); lineAt(G.on.line ? R.lineOf(G) : null);
  plan3d(f, G.region || G.home, me.board.map(u => ({key: 'my' + u.uid, cid: u.cid, star: u.star, plat: u.plat, side: 'A', zone: 'board', c: u.c, r: u.r})).concat(Giant.seated(G)),
    sel?.type==='item' ? itemGuide(sel.idx) : sel?.type==='wall' ? wallGuide : tileGuide(selU), false, watching(me))?.trackPromotions(me);
  if (G.boss) {
    bossFloor(Giant.floor(G));
    if (Giant.meeting(G) && G.boss.risen !== G.round) { G.boss.risen = G.round; bossRises(); }
  }
  // Warm the models you are likely to see next (bench, shop and every rival's army) while you plan.
  if (planReady()) board3d().then(b => b?.preload?.([...me.bench, ...me.shop.filter(Boolean).map(cid => ({cid: cid.cid || cid, star: 1})),
    ...G.boss ? Giant.cast(G) : [], ...G.players.filter(p => p !== me && p.hp > 0).flatMap(p => [...p.board, ...p.roster])]));
}
// Any camera view works for placing and tapping champions (Will, Dec 18): the chosen view is kept, never snapped back.
function tap3d(e) {
  const s = pick3d(e.clientX, e.clientY), me = R.you(G);
  if (!s || s.zone !== 'board') return;
  if (sel?.type === 'wall') return s.r < top0() ? (sel = null, render()) : layAt(s.c, s.r);
  if (!sel && s.r >= top0() && R.hasWall(me, s.c, s.r)) return toast(wallTip(), 7500);
  const u = me.board.find(x => x.c === s.c && x.r === s.r);
  if (u) return destination(u);
  if (s.r < R.frontRow(G)) { if (sel) { sel = null; render(); } return; }
  if (sel && sel.type === 'unit') placeAt(sel.uid, s.c, s.r); else if (sel) { sel = null; render(); }
}
function destination(u) {
  if (sel?.type === 'unit' && sel.uid !== u.uid) return placeAt(sel.uid, u.c, u.r);
  return tapUnit(u.uid);
}
function placeAt(uid, c, r) {
  // A destination from a scenic view must never become a placement. Restore
  // the stable board first, then let the player choose the square afresh.
  const {reason,changes}=previewMove(G,uid,c,r);
  if(reason) {render();return toast(reason)}
  if(!change(()=>R.place(G,uid,c,r))) return;
  sfx(pick3('thud'), .25); sel = null; render();
  if(changes.length)toast(describeChanges(changes));
}
$('floor').onclick = e => {
  if (busy || !G || e.target.closest('[data-camera-action]')) return;
  if (e.target.closest('[data-lay]')) return wallInHand();
  if (e.target.closest('[data-tomb]')) return tombModal();
  if (courtHit(e.target)) return tap3d(e);
  const tok = e.target.closest('.u'), cell = e.target.closest('.cell');
  if (cell && sel?.type === 'wall') return layAt(+cell.dataset.c, +cell.dataset.r);
  if (tok) return destination(R.you(G).board.find(u => u.uid === +tok.dataset.uid));
  if (cell && sel && sel.type === 'unit') placeAt(sel.uid, +cell.dataset.c, +cell.dataset.r);
};
$('floor').addEventListener('camera-viewchange', () => { if (G && !busy) planning(); });
function tapUnit(uid) {
  const me = R.you(G);
  if (inspecting && isNocturne() && !sel) return showUnitDetails(uid);
  if (sel?.type === 'item') return equipNow(uid,sel.idx);
  if (sel && sel.type === 'relic') { change(() => R.equipRelic(G, sel.id, uid)); toast(`${L.RELIC_BY[sel.id].name} is given.`); sel = null; render(); return; }
  sel = sel && sel.uid === uid ? null : {type: 'unit', uid}; render();
}

// ------------------------------------------------------------------ bench and tray
function drawBench() {
  const me = R.you(G), selU = sel && sel.type === 'unit' ? sel.uid : null, onBoard = selU != null && me.board.some(u => u.uid === selU);
  let h = '';
  const fit = sel?.type === 'item' ? itemFit(sel.idx) : null;
  for (let i = 0; i < R.BENCH; i++) { const u = me.bench[i]; h += `<div class="slot ${!u && onBoard ? 'drop' : ''}${u && fit ? ' fit-' + fit(u) : ''}" data-i="${i}" ${!u && onBoard ? 'role="button" tabindex="0" aria-label="Move selected creature to reserves"' : ''}>${u ? token(u, '', u.uid === selU ? 'sel' : '') : isNocturne() ? sockets(i) : ''}</div>`; }
  $('bench').innerHTML = h;
  if (me.tomb) { const s = $('bench').lastElementChild, d = byId[me.tomb.u.cid]; s.className = 'slot buried'; s.removeAttribute('role'); s.removeAttribute('tabindex'); s.innerHTML = `<button type="button" data-tomb aria-label="${esc(d.name)} is in your tomb">${portrait(d, undefined, me.tomb.u.star)}<b>${me.tomb.left}</b></button>`; }
  $('bench').dataset.count = `${R.seated(me)}/${R.BENCH}`;
  $('bench').setAttribute('aria-label', `Reserves, ${me.bench.length} of ${R.BENCH} occupied. Swipe sideways for more reserves.`);
}
$('bench').onclick = e => {
  if (busy || !G) return; if (e.target.closest('[data-tomb]')) return tombModal(); const tok = e.target.closest('.u'); if (tok) return tapUnit(+tok.dataset.uid);
  const s = e.target.closest('.slot.drop'); if (s && sel) { change(() => R.toBench(G, sel.uid)); sel = null; render(); }
};
// Items (Will, Dec 18: too much clicking): tap an item then a champion, or drag the item onto it, and it is equipped
// at once. No confirm step: Undo (Z) takes it back. The court lights who can take it (gold: forges a full item).
function equipNow(uid,idx) {
  const p=R.you(G), u=[...p.board,...p.bench].find(x=>x.uid===uid), it=p.tray[idx];
  if (!u || !it) { sel=null; render(); return; }
  const result=giveItem(u.items,it);
  if (!result) { toast('All three slots are full. Choose another champion.'); return; }
  const ok=change(()=>R.giveItemTo(G,idx,uid));
  sel=null;
  if (ok) gaveItem(u.cid,result.made||it,!!result.made);
  render();
}
// What a tray item would do to each champion: 'forge' (makes a full item), 'hold' (takes the component), 'full' (no room).
function itemFit(idx) {
  const it=R.you(G).tray[idx];
  return u=>{ if(!it) return ''; const r=giveItem(u.items,it); return !r?'full':r.made?'forge':'hold'; };
}
function itemGuide(idx) {
  const me=R.you(G), fit=itemFit(idx);
  return ({zone,c,r})=>{
    if(zone!=='board') return '';
    const u=me.board.find(x=>x.c===c&&x.r===r); if(!u) return '';
    const f=fit(u); return f==='forge'?'target':f==='hold'?'ok':'blocked';
  };
}
function equipPreview(uid,idx) {
  const p=R.you(G), u=[...p.board,...p.bench].find(x=>x.uid===uid), it=p.tray[idx];
  if (!u || !it) return;
  const result=giveItem(u.items,it);
  if (!result) return toast('All three slots are full. Choose another creature.');
  const before=inspectUnit(G,u), after=inspectUnit(G,u,result.items);
  modal(`<h2>${result.made?'Forge':'Equip'} · ${esc(byId[u.cid].name)}</h2>
    ${result.made?'<p>'+esc(itemName(u.items.find(isComp)))+' + '+esc(itemName(it))+'</p>':''}
    ${itemLine(result.made||it)}<div class="row"><button class="btn pri" data-equip>${result.made?'Forge and equip':'Equip'}</button><button class="btn" data-done>Cancel</button></div>
    ${attributes(after,before,p.board.includes(u),true)}`, false);
  $('box').onclick=e=>{
    if (e.target.closest('[data-done]')) return close();
    if (!e.target.closest('[data-equip]')) return;
    const ok=change(()=>R.giveItemTo(G,idx,uid));
    close();
    if (ok) { sel={type:'unit',uid}; sfx('coin',.35); }
    render();
  };
}
function hideTip(){ $('itemTip').hidden=true; }
function showTip(b) {
  const tip=$('itemTip'), p=G&&R.you(G), it=b && p.tray[+b.dataset.i];
  // A lifted item must not reopen the card: it would cover the champion it is dropped on.
  if (!it || busy || drag?.el || $('modal').classList.contains('show') || !b.getBoundingClientRect) return hideTip();
  const night=isNocturne()&&!G.setup.lesson, r=b.getBoundingClientRect();
  tip.innerHTML=night?partCard(p,+b.dataset.i):itemLine(it)+'<small>Tap or drag it onto a champion. Gold: forges a full item.</small>';
  tip.classList.toggle('part-card',night);
  tip.classList.toggle('pinned',night&&sel?.type==='item'&&sel.idx===+b.dataset.i);
  tip.hidden=false;
  const w=tip.offsetWidth,h=tip.offsetHeight,rail=night&&b.closest('.quick-items')?.getBoundingClientRect();
  let x=r.left+r.width/2-w/2,y=r.top>h+10?r.top-h-7:r.bottom+7;
  if(rail){ // under the row of parts, else over it, else beside it, so the parts and Cancel stay in reach
    if(rail.bottom+h+12<innerHeight)y=rail.bottom+6;
    else if(rail.top>h+12)y=rail.top-h-6;
    else {x=rail.right+8;y=(innerHeight-h)/2;}
    if(x!==rail.right+8&&innerWidth>innerHeight)x=rail.left;
  }
  tip.style.left=Math.max(8,Math.min(innerWidth-w-8,x))+'px';
  tip.style.top=Math.max(8,y)+'px';
}
// a row on the pinned card: forge or give it there and then
$('itemTip').onclick=e=>{
  if(e.target.closest('[data-shut]')){sel=null;render();return;}
  const row=e.target.closest('[data-use]');
  if(!row||busy||sel?.type!=='item')return;
  const idx=sel.idx,use=usesFor(R.you(G),idx)[+row.dataset.use];
  if(!use)return;
  const ok=change(()=>applyUse(G,idx,use));
  sel=null;
  if(ok)gaveItem(use.u.cid,use.kind==='hold'?use.u.items.at(-1):use.id,use.kind==='forge');
  render();
};
function gaveItem(cid,it,forged){
  sfx('coin',.35);
  toast(byId[cid].name+(forged?' forged ':' took ')+itemName(it)+': '+effect(it).replace(/\.$/,'')+' · Undo'+(matchMedia('(hover:hover)').matches?' (Z)':''),3600);
}
function pinnedTip(){ if (sel?.type==='item') showTip($('tray').querySelector('[data-i="'+sel.idx+'"]')); else hideTip(); }
$('tray').onpointerover=$('tray').onfocusin=e=>showTip(e.target.closest('[data-i]'));
$('tray').onpointerleave=$('tray').onfocusout=pinnedTip;
window.addEventListener('resize',hideTip);
document.addEventListener('scroll',hideTip,true);
function drawTray() {
  const me=R.you(G),night=isNocturne()&&!G.setup.lesson;
  // Gold: the two parts (or one, if a champion holds the other) that forge the best item for someone on the board now.
  const gold=new Set(),best=night&&bestForge(me);
  if(best){gold.add(best.index);if(!best.held)gold.add(me.tray.findIndex((it,i)=>i!==best.index&&it===best.other));}
  const buttons=me.tray.map((it,i)=>{
    const active=sel?.type==='item'&&sel.idx===i;
    return `<button class="it ${active?'on':''}${gold.has(i)?' ready':''}" data-i="${i}" aria-describedby="itemTip" aria-label="${esc(itemName(it))}" aria-pressed="${active}">${icon(it)}</button>`;
  }).join('');
  const chosen=sel?.type==='item'&&me.tray[sel.idx];
  const label=chosen?'Cancel':'Armoury';
  $('tray').innerHTML=night?
    `<button class="arm-toggle" data-armoury aria-haspopup="dialog" title="Armoury (A) · ${me.tray.length} in your tray">${icon(chosen||'chest')}<span>${label}</span>${!chosen&&me.tray.length?'<b>'+me.tray.length+'</b>':''}</button>`+
    (buttons?'<div class="quick-items">'+buttons+(G.round<=3&&!chosen?'<small>Tap one</small>':'')+'</div>':''):
    buttons+'<small>'+(buttons?'Tap an item, then a creature':'Items you win land here.')+'</small>';
  pinnedTip();
}
function armoury(unit,id,back=close) {
  if(!G||busy||G.setup.lesson||!isNocturne())return;
  const p=R.you(G);
  const target=unit||[...p.board,...p.bench].find(x=>x.uid===sel?.uid);
  openArmoury({G,modal,box:$('box'),unit:target,id,back,change,
    equip(idx){
      close();inspecting=false;
      sel={type:'item',idx};render();
      toast('Tap a champion to give it '+itemName(p.tray[idx])+'. Gold: forges a full item.');
    },
    complete(u,it){
      close();inspecting=false;
      sel={type:'unit',uid:u.uid};sfx('coin',.35);render();
      toast(byId[u.cid].name+' equipped '+itemName(it)+'.');
    }
  });
}
$('tray').onclick=e=>{
  if(busy)return;
  if(e.target.closest('[data-armoury]')){
    if(sel?.type==='item'){sel=null;render();return;}
    return armoury();
  }
  const b=e.target.closest('[data-i]');
  if(!b)return;
  const i=+b.dataset.i;
  sel=sel?.type==='item'&&sel.idx===i?null:{type:'item',idx:i};
  render();
};
async function compareRanks(cid='pazuzu',star=1){
  if(!isNocturne() || !planReady() || busy || G.setup.lesson)return;
  const b=await board3d();
  if(b && !busy && !b.battle && !b.comparing){
    dismissReadout();hideTip();
    showRanks(b,cid,star,drawFloor);
  }
}
function gearAction(e,u,refresh,rank){
  if(e.target.closest('[data-ascension]')){compareRanks(u.cid,rank);return true}
  const level=e.target.closest('[data-rank]');
  if(level){
    refresh(+level.dataset.rank);
    $('box').querySelector('[data-rank][aria-pressed=true]')?.focus({preventScroll:true});
    return true;
  }
  const b=e.target.closest('[data-gear]');
  if(!b)return false;
  const top=$('box').scrollTop;
  armoury(u,b.dataset.gear,()=>{refresh(rank);$('box').scrollTop=top;});
  return true;
}

// Reading is independent of purchase and placement. Delay the desktop
// preview so crossing a populated board does not flash a dozen cards.
let readTimer, reading;
function dismissReadout(){
  if(reading==null)return;
  clearTimeout(readTimer); reading=null;
  $('readout').hidden=true;
}
function readTrait(b) {
  const k=b.dataset.bond,key='trait-'+k;
  if(reading===key)return;
  dismissReadout();reading=key;
  readTimer=setTimeout(()=>{
    if(key!==reading||locked()||drag)return dismissReadout();
    const el=$('readout'), r=b.getBoundingClientRect();
    el.innerHTML=traitPreview(G,k);
    el.dataset.side='right';
    el.style.setProperty('--trait-y',(r.top+r.height/2)+'px');
    el.hidden=false;
  },135);
}
$('traits').addEventListener('focusin',e=>{
  const b=e.target.closest('[data-bond]');
  if(b && b.matches(':focus-visible') && isNocturne() && !locked() && innerWidth>=760 && innerHeight>=530) readTrait(b);
});
$('traits').addEventListener('focusout',dismissReadout);
$('traits').addEventListener('scroll',dismissReadout);
// Champions no longer pop a hover panel (Will, Dec 20): tap one and the slim bar at the top pins it.
// Hovering a team trait still previews it.
function readUnit(e) {
  if(!isNocturne() || locked() || drag ||
      e.buttons || e.pointerType==='touch' || innerWidth<760 || innerHeight<530) return dismissReadout();
  const bond=e.target.closest('#traits [data-bond]');
  if(bond)return readTrait(bond);
  dismissReadout();
}
$('game').addEventListener('pointermove',readUnit);
$('game').addEventListener('pointerleave',dismissReadout);
$('game').addEventListener('pointerdown',dismissReadout);
window.addEventListener('blur',dismissReadout);
for(const node of [$('floor'),$('bench')])node.addEventListener('contextmenu',e=>{
  if(!isNocturne() || locked())return;
  const uid=+e.target.closest('.u')?.dataset.uid;
  const tile=!uid && courtHit(e.target) && pick3d(e.clientX,e.clientY);
  const id=uid || (tile && R.you(G).board.find(u=>u.c===tile.c&&u.r===tile.r)?.uid);
  if(id){e.preventDefault();showUnitDetails(id);}
});

// ------------------------------------------------------------------ the shop
function drawShop() {
  const me = R.you(G), rd = R.roundAt(G), rc = R.rollCost(G, me), held = R.upkeepOf(G), purse = R.spendable(G);
  const next = rd.kind === 'carousel' ? (isNocturne() ? 'Next' : 'Next round ›') : isNocturne() ? 'Fight' : 'Fight ›';
  $('shopbar').innerHTML = `<button class="gold" data-a="economy" aria-label="${me.gold} ${G.descent ? 'picks' : 'gold'}${held ? `, ${held} held for upkeep` : ''}, view income and shop odds" title="Income and shop odds" aria-live="polite" aria-atomic="true"><i aria-hidden="true"></i><b>${me.gold}</b>${held ? `<em>${held} held</em>` : ''}<span>${G.descent ? 'picks' : 'gold'} ▾</span></button><span class="lv">Lv ${me.lvl}${me.lvl < MAXLVL && !G.descent ? ` · ${me.xp}/${XPNEED[me.lvl]}` : ''}</span>
    <button class="btn" data-a="roll" ${rc && purse < rc ? 'disabled' : ''}>Roll ${rc ? '· ' + rc : 'free'}</button>
    ${G.descent ? '<button class="btn" data-a="xp" aria-haspopup="dialog" title="Who is waiting below">Below</button>' : `<button class="btn" data-a="xp" ${purse < R.XPBUY || me.lvl >= MAXLVL ? 'disabled' : ''}>+4 XP · 4</button>`}
    <button class="btn" data-a="lock" aria-pressed="${me.lock}" title="Keep this shop next round">${me.lock ? 'Unlock' : 'Lock'}</button>
    ${G.on.monumental ? `<button class="btn" data-a="wonders">${sagaGate() ? 'The gate' : 'Wonders'}</button>` : ''}
    <button class="btn pri fight" data-a="fight"${isNocturne() && planReady() ? ' title="Fight · Tap the battlefield to show controls"' : ''}>${R.openingCounsel(G) ? 'Counsel' : next}</button>`;
  const owned = [...me.board, ...me.bench];
  $('shop').innerHTML = me.shop.map((cid, i) => {
    if (!cid) return `<div class="card empty"></div>`;
    const d = byId[cid], p = R.priceOf(G, cid), base = d.cost, n = owned.filter(u => u.cid === cid && u.star === 1).length;
    const bonus=gains(me.board,cid).find(x=>x.up);
    // Will (Dec 18): an offer always shows the champion's own one-star painting, so it is recognisable; the ★★ and
    // ★★★ art appears only on the champion once it has actually been promoted. The tag still says it would upgrade.
    const rank = promotionStar(owned,cid,isNocturne());
    const tr = rank>1 ? '→ '+stars(rank) : n >= 2 ? 'Upgrade now' : n === 1 ? 'Pair · 2 of 3' : bonus ? '✦ '+bonus.T.name : d.range === 1 ? 'Front line' : d.range >= 3 ? 'Back line' : 'Mid line';
    const card=`<button class="card ${costCls(d.cost)} ${n >= 2 ? 'pair' : ''}" data-long="${d.name.length > 10}" data-tier="${d.cost}" data-i="${i}" ${isNocturne()?'aria-label':'title'}="${esc(d.name + ' · ' + REALMS[d.realm].name + ' · ' + KINDS[d.kinds[0]].name + ' · ' + cost(p))}" ${!inspecting && purse < p ? 'disabled' : ''}>
      <span class="art" style="--a:${d.look[0]};--b:${d.look[1]}">${isNocturne() ? nocturneOffer(d,1) : shopPainting(d,undefined,1)}</span>
      <span class="pr ${p > base ? 'up' : p < base ? 'down' : ''}">${p !== base ? `<s>${base}</s>` : ''}${p}</span>
      <span class="nm">${esc(d.name)}</span><span class="tr">${bonus && !n ? emblem(bonus.k) : ''}${esc(tr.replace(/^✦ /,''))}</span><span class="origin">${esc(REALMS[d.realm].name)} · ${esc(KINDS[d.kinds[0]].name)}</span></button>`;
    if (!isNocturne() || !planReady() || G.setup.lesson) return card;
    return `<div class="offer-case">${card}<button type="button" class="offer-info" data-i="${i}" data-read aria-haspopup="dialog" aria-label="Inspect ${esc(d.name)} without recruiting"><i>i</i></button></div>`;
  }).join('');
}
$('shopbar').onclick = e => {
  const b = e.target.closest('[data-a]'); if (!b || busy || !G) return; const a = b.dataset.a;
  if (G.descent && a === 'economy') return picksSheet();
  if (G.descent && a === 'xp') return groupSheet();
  if (a==='economy') {
    modal(ledger(G),false);
    $('box').onclick=e=>{ if(e.target.closest('[data-done]')) close(); };
    return;
  }
  if (a === 'roll') { if (R.roll(G)) previous = []; sfx(pick3('whoosh'), .4); } // a roll is final: undoing one would be a free look at the next shop
  if (a === 'xp') { change(() => R.buyXP(G)); sfx('levelup', .4); } if (a === 'lock') change(() => R.toggleLock(G)); if (a === 'wonders') return wondersModal();
  if (a === 'fight') return fight();
  render();
};
$('shop').onclick = e => {
  const b = e.target.closest('[data-i]'); if (!b || busy) return; const me = R.you(G), cid = me.shop[+b.dataset.i];
  if (inspecting || b.dataset.read!=null) return inspectOffer(+b.dataset.i);
  recruit(+b.dataset.i, cid);
};
function recruit(index, cid) {
  const me = R.you(G);
  const was=new Map([...me.bench,...me.board].map(u=>[u.uid,u.star]));
  if (!change(() => R.buy(G, index))) { sfx('wrong', .35); toast(R.seated(me) >= R.BENCH ? me.tomb ? 'Your bench is full: one place is kept for whoever is in the tomb.' : 'Your bench is full. Sell one first.' : G.descent ? 'No picks left for that. Fight on.' : 'Not enough gold.'); return; }
  sfx('buy', .45); if (G.setup.lesson) { arrangeLesson(false); return; }
  const promoted=[...me.bench,...me.board].find(u=>u.cid===cid && u.star>(was.get(u.uid)||1));
  render();
  if (!promoted) return toast(byId[cid].name+' joins your bench.',1400);
  celebrate(promoted.uid,promoted.star);
  const tokenEl=document.querySelector('.u[data-uid="'+promoted.uid+'"]');
  if (tokenEl && !reducedMotion()) {
    tokenEl.animate?.([
      {transform:'scale(.94)'},{transform:'scale(1.09)',filter:'drop-shadow(0 0 9px #ffd77a)'},{transform:'scale(1)'}
    ],{duration:680,easing:'ease-out'});
  }
  sfx('levelup',.5);
  toast(byId[cid].name+' rose to '+stars(promoted.star)+'.',1800);
}
$('inspect').onclick = () => {
  if (busy || !G || G.setup.lesson) return;
  inspecting = !inspecting; sel = null;
  if(isNocturne()) {
    if(inspecting)toast('Tap a champion on the board, bench or in the shop.');
  }
  render();
};
$('shop').oncontextmenu=e=>{
  const b=e.target.closest('[data-i]'); if (!b || busy) return;
  e.preventDefault(); inspectOffer(+b.dataset.i);
};
function inspectOffer(index,level=1) {
  const available=R.you(G).shop.flatMap((cid,i)=>cid?[i]:[]);
  const me = R.you(G), cid = me.shop[index], d = byId[cid];
  if (!d) return;
  const offer={cid,star:1,items:[]};
  const price=R.priceOf(G,cid),stats=inspectUnit(G,offer,[],level);
  const night=isNocturne();
  const copies = [...me.bench,...me.board].filter(x => x.cid === cid && x.star === 1).length;
  const rank=promotionStar([...me.bench,...me.board],cid,night);
  const blocked=R.seated(me)>=R.BENCH && copies<2;
  const siblings=available.length>1;
  const step=dir=>inspectOffer(available[(available.indexOf(index)+dir+available.length)%available.length]);
  modal(`<section class="shop-look">
    <div class="browse">${siblings?'<button class="btn" data-prev aria-label="Previous offer">‹</button>':''}
      <strong>Offer ${available.indexOf(index)+1} of ${available.length}</strong>
      ${siblings?'<button class="btn" data-next aria-label="Next offer">›</button>':''}
      <button class="btn" data-done>Back</button></div>
    ${night?championPanel(stats,'Shop',me.tray,false,1,traitTags(d),planReady()&&!G.setup.lesson&&RIGGED.has(cid)):`<div class="offer art">${shopPainting(d,undefined,1)}</div><h2>${esc(d.name)}</h2>`}
    ${night?'':traitTags(d)}
    <p class="cost-line">${spending(G,price)} · ${rank>1?'Combines into '+((nightForm(cid,rank)||rankForm(cid,rank))?.title||esc(d.name))+' '+stars(rank)+'.':copies>=2?'Three copies combine now.':copies+' of 3 copies owned.'}</p>
    ${blocked?'<p>Bench full. Field or sell a reserve first.</p>':''}
    <button class="btn pri" data-buy ${blocked||R.spendable(G)<price?'disabled':''}>Recruit · ${cost(price)}</button>
    ${night?'':ability(stats)}${placement(me.board,cid)}${attributes(stats)}${galleryLink(d,rank)}</section>`,false);
  $('box').onclick = e => {
    if(night&&gearAction(e,offer,n=>inspectOffer(index,n),level))return;
    if(e.target.closest('[data-prev]'))return step(-1);
    if(e.target.closest('[data-next]'))return step(1);
    const bond=e.target.closest('[data-bond]');
    if(bond)return teamSheet(bond.dataset.bond,()=>inspectOffer(index,level));
    if (e.target.closest('[data-buy]')) { close(); inspecting = false; recruit(index,cid); render(); }
    else if (e.target.closest('[data-done]')) close();
  };
}

// ------------------------------------------------------------------ what is selected
function galleryLink(d,star=1) {
  const cheat=!isUnlocked(d) && G?.setup.shallows?.all; // the Shallows' test mode: the Bestiary's own link that opens every model
  const query='?'+[cheat && 'roster=full', rankForm(d.id,star) && star>1 && 'star='+star].filter(Boolean).join('&');
  return RIGGED.has(d.id) && (isUnlocked(d) || cheat)?'<a class="btn view-model" target="_blank" rel="noopener" href="../gallery.html'+query+'#'+d.id+'">View in 3D ↗</a>':'';
}
function traitTags(d) {
  return '<div class="bond-tags">'+traitsOf(d).filter(k=>TRAITS[k]).map(k=>
    '<button type="button" data-bond="'+k+'" aria-haspopup="dialog">'+(isNocturne()?crest(k):emblem(k))+TRAITS[k].name+'</button>').join('')+'</div>';
}
function fieldChoices(uid) {
  const html=moveOptions(G,uid);
  if(!html)return;
  modal('<div class="browse"><button class="btn" data-done>Cancel</button></div>'+html,false);
  $('box').onclick=e=>{
    if(e.target.closest('[data-done]'))return close();
    const b=e.target.closest('[data-move]');
    if(!b||b.disabled)return;
    const [c,r]=b.dataset.move.split(',').map(Number);
    close();placeAt(uid,c,r);
  };
}
function drawSel() {
  const box = $('sel'), me = R.you(G);
  if (!sel || sel.type !== 'unit') { box.hidden = true; return; }
  const u = [...me.board, ...me.bench].find(x => x.uid === sel.uid); if (!u) { sel = null; box.hidden = true; return; }
  const d = byId[u.cid], field = me.board.includes(u);
  box.hidden = false;
  if(isNocturne() && planReady()) {
    box.dataset.uid=String(u.uid);
    box.innerHTML=pinnedBar(inspectUnit(G,u),me.tray,{actual:u.star+(u.plat?1:0),sell:R.sellValue(G,u),carried:u.scars?scarWord(u.scars):''});
    return;
  }
  box.innerHTML = `<div class="selection-head"><h3><span class="selection-name">${esc(d.name)}</span> <span class="selection-stars" aria-label="${u.plat ? 'Platinum' : u.star + ' star'}">${starsOf(u)}</span></h3>
    <button type="button" class="dismiss" data-a="dismiss" aria-label="Clear selection">×</button></div>
    <p class="selection-hint">${field ? 'Tap a lit tile to move or swap.' : 'Tap a lit tile to place your reserve.'}</p>
    <div class="selection-actions"><button type="button" class="btn" data-a="details" aria-haspopup="dialog">Details</button>
    <button type="button" class="btn" data-a="moves" aria-label="Compare placements" aria-haspopup="dialog">Place</button>
    ${field ? '<button type="button" class="btn" data-a="bench">Bench</button>' : ''}
    ${u.scars ? `<small class="veteran">Carried · ${scarWord(u.scars)}</small>` : `<button type="button" class="btn sell-now" data-a="sell" title="Sell (E) · or drag it onto the shop">Sell <b>+${R.sellValue(G,u)}</b><i class="coin" aria-hidden="true"></i></button>`}</div>`;
  box.dataset.uid = String(u.uid);
}
function showUnitDetails(uid,level) {
  const me = R.you(G), u = [...me.board, ...me.bench].find(x => x.uid === uid);
  if (!u) return;
  level??=u.star;
  const d=byId[u.cid],s=inspectUnit(G,u,u.items,level),form=rankForm(u.cid,level);
  const relics = G.on.mythic ? me.relics : [];
  const field=me.board.includes(u), night=isNocturne();
  const lost=field?tierChanges(me.board,me.board.filter(x=>x!==u)):[];
  modal(`<section class="unit-look"><div class="browse"><strong>Creature details</strong><button type="button" class="btn" data-done>Back to board</button></div>
    ${u.scars ? `<p class="fine">Your carried champion${u.plat ? ', now platinum: +' + Math.round(100 * L.PLATINUM.hp - 100) + '% health and damage' : ''}. ${scarLine(u.scars)} It can only be traded between matches.</p>` : ''}
    ${night?championPanel(s,field?'Formation':'Reserve',me.tray,false,u.star,traitTags(d),planReady()&&!G.setup.lesson&&RIGGED.has(u.cid)):`<h2>${esc(d.name)} ${starsOf(u)}</h2>`}
    <div class="meta">${form ? esc(form.title)+' · ' : ''}Cost ${d.cost} · range ${d.range}${d.dragon?' · 2 places':''}</div>
    <button type="button" class="btn compare-moves" data-a="moves">Compare placements</button>
    ${night?'':traitTags(d)}
    ${night?'':`<div class="stats2">Health ${s.maxhp} · Attack ${Math.round(s.atk*s.atkMul*s.dmgMul)} · Power ${s.maxMana}</div>${ability(s)}`}
    ${u.items.map(itemLine).join('')}
    ${attributes(s,null,field)}
    ${lost.length?'<div class="withdraw">If removed'+changeList(lost)+'</div>':''}
    <div class="row">${u.scars ? '' : `<button class="btn" data-a="sell">${G.descent ? 'Let go' : `Sell for ⛁${R.sellValue(G, u)}`}</button>`}
    ${field ? `<button class="btn" data-a="bench">To the bench</button>` : ''}
    ${G.on.tomb && planReady() && !R.tombReason(G, me, u.uid) ? '<button class="btn" data-a="bury">Bury it</button>' : ''}
    ${galleryLink(d,u.star)}
    ${relics.map(r => r.uid === u.uid ? '' : `<button class="btn" data-a="relic" data-id="${r.id}">Give ${RELIC_IC[r.id]}</button>`).join('')}</div></section>`, false);
  $('box').onclick = e => {
    if(night&&gearAction(e,u,n=>showUnitDetails(uid,n),level))return;
    if (e.target.closest('[data-done]')) {
      close(); $('sel').querySelector('[data-a=details]')?.focus({preventScroll:true}); return;
    }
    const bond = e.target.closest('[data-bond]');
    if (bond) return teamSheet(bond.dataset.bond, () => showUnitDetails(uid,level), 'Back to creature');
    const b = e.target.closest('[data-a]');
    if (!b || busy) return;
    const action = b.dataset.a;
    close();
    unitAction(action, uid, b.dataset.id);
    if (action === 'relic') showUnitDetails(uid);
  };
}
function unitAction(a, uid, relicId) {
  const u = [...R.you(G).board, ...R.you(G).bench].find(x => x.uid === uid);
  if (!u || busy) return;
  if (a === 'details') return showUnitDetails(uid);
  if (a === 'moves') return fieldChoices(uid);
  if (a === 'dismiss') sel = null;
  if (a === 'bury') { sel = {type: 'unit', uid}; return tombModal(); }
  if (a === 'sell' && R.isCarried(u)) toast(byId[u.cid].name + ' travels with you. You can part between matches, not now.');
  else if (a === 'sell') { const v = R.sellValue(G, u); change(() => R.sell(G, uid)); sfx('coin', .5); toast(G.descent ? `${byId[u.cid].name} goes back up${v ? `, and leaves you ${cost(v)}` : ''}.` : `Sold for ${v} gold.`, 1400); sel = null; }
  if (a === 'bench') { if (!change(() => R.toBench(G, uid))) toast('Your bench is full.'); sel = null; }
  if (a === 'relic') { change(() => R.equipRelic(G, relicId, uid)); toast(`${L.RELIC_BY[relicId].name} is given.`); }
  render();
}
$('sel').onclick = e => {
  const gear = e.target.closest('[data-gear]');
  if (gear && !busy && sel?.type === 'unit') {
    const me = R.you(G), u = [...me.board, ...me.bench].find(x => x.uid === sel.uid);
    if (u) return armoury(u, gear.dataset.gear || undefined);
  }
  const b = e.target.closest('[data-a]');
  if (!b || busy || sel?.type !== 'unit') return;
  unitAction(b.dataset.a, sel.uid, b.dataset.id);
};

// ------------------------------------------------------------------ synergies, routes
function drawTraits() {
  const p = R.you(G);
  const night=isNocturne();
  let h = night?'<button class="trait-title" data-catalogue aria-haspopup="dialog" title="Browse all traits (T)">Team traits ›</button>':'';
  for(const entry of bonds(p.board)){
    const button=bondButton(entry);
    h+=night?button.replace(emblem(entry.k),crest(entry.k)):button;
  }
  if (G.on.caravans) {
    const held = L.routesHeld(p.board);
    h += held.length ? held.map(r => `<button class="tr2 on" style="--c:#e2b766" data-route="${r.id}">${emblemArt('camel')} ${esc(r.name)}</button>`).join('') :
      '<button class="tr2" style="--c:#a99f90" data-route="">'+emblemArt('camel')+' No trade route</button>';
  }
  $('traits').innerHTML = h || '<span class="fine" style="margin:0">Field creatures to see their synergies.</span>';
}
function teamSheet(key=null,returnTo=null,returnLabel='Back to offer') {
  const p=R.you(G);
  if(isNocturne()){
    const box=$('box'), top=box.scrollTop, source=document.activeElement;
    return openTraits({G,box,modal,key,returnLabel,
      close:()=>{close();source?.focus?.({preventScroll:true});dismissReadout();},
      returnTo:returnTo&&(()=>{returnTo();box.scrollTop=top;box.querySelector('[data-bond="'+key+'"]')?.focus({preventScroll:true});})
    });
  }
  const back='<div class="bond-back">'+(returnTo?'<button class="btn" data-offer>'+esc(returnLabel)+'</button>':key?'<button class="btn" data-list>All traits</button>':'')+
    '<button class="btn pri" data-done>Close</button></div>';
  const list = $('traits').innerHTML;
  modal(back+(key ? bondDetail(key,p.board,p.bench,p.shop,[...R.shopList(G),...R.eggList(G)]) :
    '<h2>Team synergies</h2><p class="bond-tip">Tap an emblem to see the bonuses and which creatures count.</p><div class="bond-list">'+list+'</div>'),false);
  $('box').onclick = e => {
    if(e.target.closest('[data-done]'))return close();
    if(e.target.closest('[data-offer]'))return returnTo();
    if(e.target.closest('[data-list]'))return teamSheet();
    $('traits').onclick(e);
  };
}
$('traits').onclick = e => {
  const b = e.target.closest('[data-bond]'), r = e.target.closest('[data-route]');
  if (b) return teamSheet(b.dataset.bond);
  if(e.target.closest('[data-catalogue]'))return teamSheet();
  if (r) { const regionRoutes = L.ROUTES.filter(x => REALMS[x.a].region === G.region || REALMS[x.b].region === G.region); toast(`Trade routes pay ${L.ROUTE_GOLD} gold a round each. Field two of each realm: ${regionRoutes.map(x => `${x.name} (${L.realmName(x.a)} and ${L.realmName(x.b)})`).join('; ')}.`, 7000); }
};
function drawLog() { $('log').innerHTML = G.log.slice().reverse().map(l => `<p><b>${l.r}</b>${esc(l.s)}</p>`).join(''); }

// ================================================================== picks (blessing, counsel, relic, tile, carousel, statesman, senate)
function modal(html, wide = true) { dismissReadout(); hideTip(); $('box').className = 'box pan' + (wide ? ' wide' : ''); $('box').innerHTML = html; $('modal').classList.add('show'); $('box').scrollTop=0; $('box').querySelector('[data-done]')?.focus({preventScroll:true}); if (G?.pending.length) coach?.refresh(true); }
function close() { $('modal').classList.remove('show'); }
const shownHall = new WeakSet();
function next(forceChoice = false) {
  if (!G) return;
  if (G.over) return gameOver();
  const q = G.pending[0]; if (!q) { close(); render(); tellNews(); if (auto) setTimeout(autoStep, 250); return; }
  if (auto) { R.autoTurn(G); return next(); }
  if (!forceChoice && R.openingCounsel(G)) {
    close(); render();
    // the cards come out by themselves once; after that they are a tap away on the board
    if (!shownHall.has(G) && !guided && !coach?.on) { shownHall.add(G); const game = G; setTimeout(() => { if (G === game && !busy && R.openingCounsel(G) && !$('modal').classList.contains('show')) next(true); }, 700); }
    return;
  }
  const me = R.you(G), ctx = R.ctxOf(G, me);
  const card = (i, picHtml, title, sub, body, extra = '') => `<button class="choice" data-i="${i}">${picHtml}<div><b>${esc(title)}</b>${sub ? `<i>${esc(sub)}</i>` : ''}<span>${body}</span>${extra}</div></button>`;
  let h = `<h2>${esc(q.title)}</h2>`;
  switch (q.kind) {
    case 'blessing': h += `<p>One god of the ancient world watches over you to the end.${R.inFinale(G) ? ' The Other You takes whichever you turn down.' : ''}</p><div class="choices">${q.options.map(id => { const b = L.BLESSING_BY[id]; return card(id, `<span class="pic" style="border-color:${b.col}">${GOD_IC[id]}</span>`, b.name, b.pantheon, esc(b.txt)); }).join('')}</div>`; break;
    case 'counsel': h = counselHall(q.title, q.options, id => L.COUNSEL_BY[id].fit(me.board, ctx), R.openingCounsel(G)); break;
    case 'relic': h += `<p>A relic of the myths. It stays with one creature, and you can move it between fights.</p><div class="choices">${q.options.map(id => { const r = L.RELIC_BY[id]; return card(id, `<span class="pic">${RELIC_IC[id]}</span>`, r.name, r.from, esc(r.txt)); }).join('')}</div>`; break;
    case 'bargain': { const k = me.carry && byId[me.carry.cid].name;
      h += `<p>Something in the vault will part with a relic for ${L.BARGAIN.hp} health${k ? `, and a scar on ${esc(k)}` : ''}. It is not saying what it does with them.</p><div class="choices">${q.options.map(id => { if (id === 'refuse') return card(id, '<span class="pic">' + emblemArt('refuse') + '</span>', 'Walk away', '', 'Keep your health. You have ' + me.hp + '.'); const r = L.RELIC_BY[id]; return card(id, `<span class="pic">${RELIC_IC[id]}</span>`, r.name, r.from, esc(r.txt), `<span class="bigx price">−${L.BARGAIN.hp} health${k ? ' · +1 scar' : ''}</span>`); }).join('')}</div>`; break; }
    case 'labour': { const w = R.openCourse(G), W = w && G.wonders[w.id], n = R.masonsOf(me);
      h += `<p>${w ? `<b>${esc(w.name)}</b> ${R.inFinale(G) ? 'keeps the sea off whoever finishes it' : 'are rising'}: you have ${W.prog[me.id] || 0} of ${w.cost} bricks. ${n ? `${n > 1 ? `Your ${n} Mesopotamian creatures already lay ${n}` : 'Your Mesopotamian creature already lays one'} a round.` : 'Field Mesopotamian creatures and each lays a brick a round.'}` : 'The gate is finished, and everyone still wants paying.'}</p><div class="choices">${q.options.map(id => { const x = L.LABOUR.find(y => y.id === id); return card(id, `<span class="pic">${emblemArt(id)}</span>`, x.name, '', esc(x.txt)); }).join('')}</div>`; break; }
    case 'tile': h += `<p>Your land pays when its number comes up on the two dice rolled each round. Common numbers pay small; rare ones pay big. A seven sends raiders.</p><div class="choices">${q.options.map((t, i) => { const T = L.TERRAIN[t.t]; return card(i, `<span class="pic" style="border-color:${T.col}">${T.icon}</span>`, `${T.name} ${t.n}`, `Comes up ${L.ODDS36(t.n)} time${L.ODDS36(t.n) === 1 ? '' : 's'} in 36 · pays ${L.PAYS[t.n]}`, esc(T.txt)); }).join('')}</div>`; break;
    case 'carousel': h += `<p>Take one creature and the item it carries. Lower health picks first.</p><div class="choices two">${q.options.map((o, i) => { const d = byId[o.cid]; return card(i, `<span class="pic">${painting(d)}</span>`, d.name, `Cost ${d.cost} · ${REALMS[d.realm].name}`, `<em class="carries">${icon(o.item)}${esc(itemName(o.item))}</em>${esc(itemTxt(o.item))}`); }).join('')}</div>`; break;
    case 'statesman': h += `<p>A statesman takes your seat in the senate: extra votes, and a special move once a stage.</p><div class="choices">${q.options.map(id => { const s = L.STATESMAN_BY[id]; return card(id, `<span class="pic">${SM_IC[id]}</span>`, s.name, `of ${s.from}`, esc(s.txt), `<span class="bigx">${esc(s.move)}: ${esc(s.moveTxt)}</span>`); }).join('')}</div>`; break;
    case 'senate': return senateModal(q);
    case 'mat': return marketModal(q);
    case 'strange': h += `<p>${q.options.includes('footnote') ? 'You have nearly everything. The footnotes remain.' : 'It works for the whole team, for the whole run, for reasons nobody will go into.'}</p><div class="choices">${q.options.map(id => { const r = D.RELIC_BY[id]; return card(id, `<span class="pic">${ODD_IC[id]}</span>`, r.name, r.rare ? 'Rare' : '', esc(r.txt)); }).join('')}</div>`; break;
    case 'landing': h += `<p>A flat bit. You have ${lampsLeft()}. Do one thing, then keep going down.</p><div class="choices">${q.options.map(id => { const x = D.LANDING_BY[id]; return card(id, `<span class="pic">${emblemArt(x.icon)}</span>`, x.name, '', esc(x.txt())); }).join('')}</div>`; break;
  }
  modal(h);
  $('box').onclick = e => {
    if (e.target.closest('[data-later]')) return close();
    const b = e.target.closest('[data-i]') || e.target.closest('.sage')?.querySelector('[data-i]'); if (!b) return; const v = b.dataset.i, choice = q.kind === 'tile' || q.kind === 'carousel' ? +v : v;
    if (R.openingCounsel(G)) {
      change(() => R.answer(G,choice));
      return next();
    }
    R.answer(G, choice); next(); afterPick(q.kind);
  };
}
function afterPick(kind) { const k = PICK_TIP[kind]; if (k && !owed.includes(k)) owed.push(k); setTimeout(tipsNow, 450); }
// the Salt Road: your mat, their gold, their mats (market.js draws each step; every answer is a rule in rules.js)
function marketModal(q) {
  const kit = {esc, painting, starsOf, icon, itemName, itemTxt}, draft = {i: null, gold: 0};
  const stand = i => { draft.i = i; draft.gold = firstBid(G, q, i); };
  if (q.step === 'mats' && q.put) stand(q.put.i);
  const draw = () => { const at = $('box').scrollTop; modal(matScreen(G, q, draft, kit)); $('box').scrollTop = at; };
  const settle = (choice, sound) => {
    const step = q.step; R.answer(G, choice); if (sound) sfx(sound, .45); drawStrip();
    if (G.pending[0] === q) { modal(matScreen(G, q, draft, kit)); if (q.put) stand(q.put.i); draw(); return; }
    const sold = G.lastTrade; if (step === 'mats' && sold) toast(G.log.at(-1).s, 4500);
    render(); next(); afterPick('mat');
  };
  draw();
  $('box').onclick = e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.leave) return settle(d.leave === 'none' ? 'none' : +d.leave, d.leave === 'none' ? '' : pick3('thud'));
    if (d.pile) return settle(d.pile === 'keep' ? 'keep' : +d.pile, d.pile === 'keep' ? '' : 'coin');
    if (d.mat) { if (!q.put) stand(+d.mat); return draw(); }
    if (d.by) { draft.gold += +d.by; draw(); return $('box').querySelector(`[data-by="${d.by}"]:not(:disabled)`)?.focus({preventScroll: true}); }
    if ('put' in d) return settle({i: draft.i, gold: draft.gold}, 'coin');
    if ('pass' in d) return settle('none');
  };
}
function senateModal(q) {
  const me = R.you(G), sm = me.statesman ? L.STATESMAN_BY[me.statesman] : null, code = id => L.CODE_LAWS.find(l => l.id === id), ready = sm && R.moveReady(G);
  let pick = null, buy = 0;
  const draw = () => {
    const votes = R.votesOf(G), holds = R.inFinale(G) && G.tablet != null, vc = R.voteCost(G);
    let h = `<div class="senate"><h2>The senate meets</h2><p>Every keeper votes on one law. ${R.inFinale(G) && R.roundAt(G).step === 3 ? 'This one stands to the end.' : 'It stands until the next sitting.'}${G.law && G.setup.saga ? ` In force now: ${esc(R.lawName(G.law).name)}.` : ''} You have ${votes} vote${votes > 1 ? 's' : ''}${sm ? `, with ${esc(sm.name)}` : ''}.${holds ? G.tablet === me.id ? ' The Tablet casts one of them.' : ` ${esc(G.players[G.tablet].name)} has 2: the Tablet votes too.` : ''} The rivals vote for what suits their boards.</p>
      <div class="choices">${q.options.map((x, i) => { const n = R.lawName(x); return `<button class="choice ${pick === i ? 'on' : ''}" data-law="${i}"><span class="pic${code(x.id) ? ' code' : ''}">${emblemArt(code(x.id) ? 'hammurabi' : 'law')}</span><div><b>${esc(n.name)}</b>${code(x.id) ? `<i>The Code of Hammurabi, law ${code(x.id).no}</i>` : ''}<span>${esc(n.txt)}</span></div></button>`; }).join('')}</div>`;
    if (q.bribe) { const b = G.players[q.bribe.from], n = R.lawName(q.options[q.bribe.law]); h += `<div class="bribe">${esc(b.name)} offers you <b>${q.bribe.gold} gold</b> to vote for <b>${esc(n.name)}</b>. <button class="btn" data-a="bribe">Take the gold and vote</button></div>`; }
    h += `<div class="vote">Buy votes (⛁${vc} each): <button class="btn" data-a="minus">−</button><b>${buy}</b><button class="btn" data-a="plus" ${buy < 3 && (buy + 1) * vc <= R.spendable(G) ? '' : 'disabled'}>+</button></div>`;
    if (sm) h += `<div class="vote"><label><input type="checkbox" id="smMove" ${ready ? '' : 'disabled'}> ${esc(sm.move)}: ${esc(sm.moveTxt)} ${ready ? '' : '(used this stage)'}</label></div>`;
    if (sm && sm.id === 'cleopatra' && ready) h += `<div class="vote">Her alliance names: <select id="cleo">${R.lawBook(G).filter(l => !l.who).map(l => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select></div>`;
    h += `<div class="row"><button class="btn pri" data-a="vote" ${pick == null ? 'disabled' : ''}>Cast your vote</button><button class="btn" data-a="abstain">Abstain</button></div></div>`;
    modal(h);
  };
  draw();
  $('box').onclick = e => {
    const l = e.target.closest('[data-law]'); if (l) { pick = +l.dataset.law; return draw(); }
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'minus') { buy = Math.max(0, buy - 1); return draw(); }
    if (a === 'plus') { if ((buy + 1) * R.voteCost(G) <= R.spendable(G) && buy < 3) buy++; return draw(); }
    const move = !!($('smMove') && $('smMove').checked), cleo = $('cleo') && $('cleo').value;
    if (a === 'vote' || a === 'bribe' || a === 'abstain') {
      R.answer(G, a === 'abstain' ? {law: null, move} : {law: pick, buy, bribe: a === 'bribe', move, pick: move && cleo ? cleo : null});
      const g = G.log[G.log.length - 1]; if (g) toast(g.s, 3500);
      render(); next(); afterPick('senate');
    }
  };
}
function wondersModal() {
  const me = R.you(G), ws = R.regionWonders(G);
  const gate = sagaGate();
  const draw = () => {
    const now = gate && R.openCourse(G), n = gate && R.masonsOf(me);
    let h = R.inFinale(G) ? `<h2>The Ishtar Gate</h2><p>One gate, one owner. The first keeper to ${L.LAST_GATE.cost} bricks stops the sea at their side; the rest get half their bricks back as gold. ${n ? `Your Mesopotamian creatures lay ${n} free a round.` : 'Each Mesopotamian creature on your floor lays a free brick every round.'}</p><div class="wlist">`
      : gate ? `<h2>The Ishtar Gate</h2><p>Three courses, one after another. Whoever finishes a course keeps its power; the rest get half their bricks back as gold. ${n ? n > 1 ? `Your ${n} Mesopotamian creatures lay ${n} free bricks a round.` : 'Your Mesopotamian creature lays a free brick a round.' : 'Each Mesopotamian creature on your floor lays a free brick every round.'}</p><div class="wlist">`
      : `<h2>Wonders of ${esc(R.regionName(G.region))}</h2><p>Lay stone with gold, a little each round. The first to finish a wonder keeps it; the others get half their stone back as gold.</p><div class="wlist">`;
    for (const w of ws) {
      const W = G.wonders[w.id], mine = W.prog[me.id] || 0, top = Math.max(0, ...Object.entries(W.prog).filter(([k]) => +k !== me.id).map(([, v]) => v));
      const by = W.by != null ? (W.by === me.id ? 'Yours' : 'Built by ' + G.players[W.by].name) : '';
      h += `<div class="wonder ${W.by != null ? 'built' : ''} ${W.by === me.id ? 'mine' : ''}"><div class="dn"><b>${esc(w.name)}</b> <small>${mine}/${w.cost} ${gate ? 'bricks' : 'stone'}${top ? ` · a rival has ${top}` : ''}</small><span>${esc(w.txt)}</span>
        <div class="bar"><i style="width:${Math.min(100, mine / w.cost * 100)}%"></i><u style="left:${Math.min(100, top / w.cost * 100)}%"></u></div>${by ? `<small>${esc(by)}</small>` : ''}</div>
        ${gate && W.by == null && w !== now ? '<div><small>Waits its turn</small></div>' : W.by == null ? `<div>${[2, 5].map(k => Math.min(k, w.cost - mine)).filter((k, i, all) => all.indexOf(k) === i).map(k => `<button class="btn" data-w="${w.id}" data-n="${k}" ${R.spendable(G) < k ? 'disabled' : ''}>${k === w.cost - mine ? 'Finish it' : 'Lay ' + k} ⛁${k}</button>`).join('<br>')}</div>` : ''}</div>`;
    }
    const held = Math.min(me.gold, R.upkeepOf(G));
    h += `</div><p class="fine">You have ${R.spendable(G)} gold to spend${held ? `, and ${held} held for upkeep` : ''}.</p><div class="row"><button class="btn pri" data-a="close">Done</button></div>`;
    modal(h, false);
  };
  draw();
  $('box').onclick = e => {
    const b = e.target.closest('[data-w]'); if (b) { change(() => R.layStone(G, b.dataset.w, +b.dataset.n)); sfx('coin', .5); render(); tellBuilt(); if (G.pending.length) { close(); return next(); } return draw(); }
    if (e.target.closest('[data-a="close"]')) { close(); render(); }
  };
}
function standings(){
  modal('<h2>Standings</h2><p class="fine">You’re #'+$('lobby').dataset.place+' of '+G.players.length+'. Choose a keeper to scout their formation.</p><div class="lobby overview">' +
    $('lobby').innerHTML + '</div><button class="btn pri" data-done>Back</button>', false);
  $('box').onclick = e => {
    const target=e.target.closest('[data-pid]');
    if(target) showPlayer(G.players[+target.dataset.pid]);
    else if(e.target.closest('[data-done]')) close();
  };
}
function showPlayer(p) {
  if (busy || !p) return;
  if (p.boss) { modal(Giant.sheet(G), false); $('box').onclick = e => { if (e.target.closest('[data-done]')) close(); }; return; }
  const army=R.armyOf(G,p);
  const reserves=p.bot?p.roster.filter(u=>!army.some(x=>x.uid0===u.uid)):p.bench;
  let h = `<h2>${esc(p.bot ? p.name : 'You')}</h2>${p.title ? `<p><i>${esc(p.title)}</i></p>` : ''}<p>Health ${Math.max(0, p.hp)} · level ${p.lvl}${p.bot ? ` · ${p.gold} gold` : ''}${p.streak > 1 ? ` · won ${p.streak} in a row` : p.streak < -1 ? ` · lost ${-p.streak} in a row` : ''}</p>`;
  const bits = [];
  if (G.on.divine && p.blessing) bits.push(`${L.BLESSING_BY[p.blessing].name}`);
  if (G.on.scholarly && p.counsel.length) bits.push('Counsel: ' + p.counsel.map(id => L.COUNSEL_BY[id].name).join(', '));
  if (G.on.political && p.statesman) bits.push(`${L.STATESMAN_BY[p.statesman].name}`);
  if (p.other && !G.lastStand) bits.push('Can’t be knocked out until everyone else is');
  if (G.tablet === p.id) bits.push('Holds the Tablet of Destinies');
  if (p.tomb) bits.push(`In the tomb: ${byId[p.tomb.u.cid].name} ${stars(p.tomb.u.star)}, worth ${R.lootOf(G, p)} gold to whoever beats ${p.bot ? 'them' : 'you'}`);
  if (G.on.mythic && p.relics.length) bits.push(p.relics.map(r => L.RELIC_BY[r.id].name).join(', '));
  if (G.on.monumental) { const w = R.wondersOf(G, p); if (w.length) bits.push('Wonders: ' + w.map(id => L.WONDER_BY[id].name).join(', ')); }
  if (bits.length) h += `<p>${bits.map(esc).join(' · ')}</p>`;
  if (p.bot && p.carry && p.entered) { const k = p.carry, name = byId[k.cid].name, yours = R.you(G).carry;
    h += `<p class="fine"><b>${k.nemesis ? 'Your nemesis: ' : 'Its champion: '}${esc(name)} ${stars(k.star)}</b>, ${scarWord(k.scars)}.${k.nemesis && yours && !k.shadow ? ` It hunts ${esc(byId[yours.cid].name)}. ${esc(L.NEMESIS_WORDS[L.threatOf(byId[yours.cid])])}` : ''}</p>`; }
  const live=G.players.filter(x=>x.hp>0);
  const tabs='<div class="browse"><button class="btn" data-standings>Standings</button>'+
    '<button class="btn" data-other>Next keeper</button><button class="btn" data-done>Close</button></div>';
  h += p.hp<=0 ? '<p class="fine">Eliminated</p>' : scoutBody(army,reserves,p.bot);
  modal(tabs+h,false);
  $('box').onclick=e=>{
    if(e.target.closest('[data-standings]'))return standings();
    if(e.target.closest('[data-other]'))return showPlayer(live[(live.indexOf(p)+1)%live.length]);
    if(e.target.closest('[data-done]'))close();
  };
}
function soundPanel(){
  const levels=soundLevels();
  const row=(key,name)=>'<label><span>'+name+'</span><input type="range" min="0" max="100" value="'+levels[key]+'" data-mix="'+key+'" aria-label="'+name+' volume"><output>'+levels[key]+'%</output></label>';
  return '<fieldset class="night-sound"><legend>Sound mix</legend>'+row('music','Music')+row('court','Wind, water & bells')+row('effects','Combat & shop')+
    (musicOn()?'':'<small>Sound is off. Your levels are saved.</small>')+'</fieldset>';
}
function menu() {
  if (!G) return;
  const on = L.LAYERS.filter(l => G.on[l.id]);
  // Will (Dec 18): a short menu. The Armoury, traits and views live on the board; C and S still open the chronicle and star ranks.
  const arena = G.descent ? D.BANDS[D.bandAt(G.descent.depth)].name + ', depth ' + G.descent.depth + '.' : G.setup.saga ? 'Saga ' + Saga.title(sagaHere()) + '.' : sagaPreview(G) ? PREVIEW_ARENAS[sagaPreview(G)].name + '.' : inShrine(G) ? 'Drowned Shrine.' : G.setup.sundering ? 'The Sundering · ' + (depth(G)==='gate' ? 'the court falls when the first keeper is out.' : 'the Sundering Depths.') : (G.setup.shallows ? arenaOf(G.setup.shallows.arena).name : arenaName('sapphire-nocturne')) + '.';
  modal(`<h2>Menu</h2><p class="fine">Arena: ${arena}${on.length ? '<br>Layers: ' + on.map(l => esc(l.name)).join(', ') : ''}</p>
    <div class="row"><button class="btn pri" data-a="close">Back to the game</button>${G.history?.length&&!G.setup.lesson?'<button class="btn" data-a="chronicle">Match chronicle</button>':''}<button class="btn" data-a="how">How to play</button>${G.setup.lesson||!coach?.knows?'':`<button class="btn" data-a="coach" aria-pressed="${coach.on}">Socrates: ${coach.on?'on':'off'}</button>`}<button class="btn" data-a="speed">Fight speed: ${speed}×</button><button class="btn" data-a="look">UI style: ${esc(uiStyle.name)}</button><button class="btn" data-a="again">Start again</button>${G.setup.shallows ? `<button class="btn" data-a="change">${G.descent ? 'The Shallows' : 'Change match'}</button>` : ''}<button class="btn" data-a="setup">${G.setup.saga ? 'Saga map' : 'Main menu'}</button></div>
    <details class="mix"><summary>Sound</summary>${soundPanel()}</details>`, false);
  for(const slider of $('box').querySelectorAll('[data-mix]'))slider.oninput=()=>{
    setSoundLevel(slider.dataset.mix,Number(slider.value));
    slider.nextElementSibling.textContent=slider.value+'%';
  };
  $('box').onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if(a==='chronicle')return showChronicle();
    if (a === 'speed') { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; localStorage.setItem('agora-modes-speed', speed); return menu(); }
    if (a === 'look') { close(); return uiStyle.open(); }
    if (a === 'how') { close(); return howToFor(null); }
    if (a === 'coach') { close(); return coach.set(!coach.on); }
    if (a === 'again') { close(); return askLeave(restart, 'Start again?', 'Start again'); }
    if (a === 'change') { close(); return askLeave(() => leaveGame()); }
    if (a === 'setup') { close(); return askLeave(() => G.setup.shallows ? leaveGame('../../index.html') : leaveGame()); }
    close();
  };
}
function showChronicle(state={}){
  if(!G?.history?.length)return;
  state.at??=G.history.length-1;
  const box=$('box');
  const draw=(focus='')=>{
    const scroll=box.scrollTop;
    if(state.saga)state.travel=travelChoice();
    modal(chronicle(G,state),false);
    if(focus){
      box.scrollTop=scroll;
      box.querySelector(focus)?.focus({preventScroll:true});
    }
    const selector=box.querySelector('[data-battle]');
    selector.onchange=()=>{state.at=+selector.value;state.scope='battle';draw('[data-battle]')};
    box.onclick=e=>{
      const button=e.target.closest('button');
      if(!button)return;
      const d=button.dataset;
      if(d.stat){state.metric=d.stat;return draw('[data-stat="'+d.stat+'"]')}
      if(d.scope){state.scope=d.scope;return draw('[data-scope="'+d.scope+'"]')}
      if(d.step){
        state.at+=Number(d.step);state.scope='battle';
        return draw(state.at===0||state.at===G.history.length-1?'[data-battle]':'[data-step="'+d.step+'"]');
      }
      if(d.breakdown!=null)return recap(+d.breakdown,()=>showChronicle(state));
      if(d.travel!=null){
        G.travels=G.travellers.find(t=>t.cid===d.travel)||{alone:true};
        Saga.win(sagaHere().n,G.travels);
        return draw('[data-travel="'+d.travel+'"]');
      }
      if(d.a==='next'){location.assign(Saga.href(state.next));return}
      if(d.a==='again'){close();return restart()}
      if(d.a==='setup'){close();leaveGame();return}
      if('done' in d)close();
    };
  };
  draw();
}
// Leaving a match goes to the title, never the old setup screen (Will, Dec 18). Only the Shallows has a setup page of
// its own (Will, Dec 22), so a finished Shallows match goes back there, with the same choices ticked.
// A Saga match goes back to the Saga map, where its progress shows.
// the corner link sits a thumb away from the game, and a match in progress is never saved
document.querySelector('.top .back').addEventListener('click', e => {
  if (!G || G.over || G.round < 2 || G.setup.lesson || previewOnly || e.ctrlKey || e.metaKey) return;
  e.preventDefault(); const to = e.currentTarget.href;
  if (busy) return location.assign(to);
  askLeave(() => location.assign(to));
});
// anything that throws the match away asks once, unless there is nothing to lose yet
function askLeave(go, title = 'Leave this match?', yes = 'Leave') {
  if (G.over || G.round < 2 || G.setup.lesson || previewOnly) return go();
  modal('<h2>' + title + '</h2><p>A match in progress isn’t saved. You are at ' + R.label(G) + '.</p><div class="row"><button class="btn pri" data-done>Keep playing</button><button class="btn" data-leave>' + yes + '</button></div>', false);
  $('box').onclick = e => { if (e.target.closest('[data-leave]')) { close(); go(); } else if (e.target.closest('[data-done]')) { close(); if (G.pending.length) next(); } };
}
function leaveGame(to = G.setup.saga ? sagaMap() : G.setup.shallows ? 'shallows.html?' + toQuery(fromQuery(location.search)) : '../../index.html'){
  location.assign(to);
  G=null;
  useMatchArena(null);
  openSundering(null);
  delete document.documentElement.dataset.sundering; document.body.classList.remove('finale');
  soundPhase('');
}
// Saga: which encounter this is, and what its results screen offers. The win itself is kept as soon as it is settled.
const sagaHere = () => Saga.encounter(G.setup.sagaMap || 1);
const sagaMap = (e = sagaHere()) => 'saga.html?region=' + Saga.regionOf(e);
function keepSagaWin() {
  if (!G.setup.saga || G.setup.trial || !G.over?.won || G.sagaKept != null) return;
  G.travellers = travellers();
  G.sagaKept = !previewOnly && !auto && Saga.win(sagaHere().n, G.travels = G.travellers[0]);
}
// Who could travel on: the final team, one of each, every one that fought with a scar from this match. The carried champion comes
// first and stays the choice unless you change it, otherwise whoever did the most damage.
function travellers() {
  const me = R.you(G), dealt = {}, best = {};
  for (const h of G.history || []) for (const u of h.crew || []) dealt[u.cid] = (dealt[u.cid] || 0) + (u.dealt || 0);
  // The champion waits next time for whoever advised you first. One that came with three stars and won again is platinum.
  const k = me.carry, by = k?.by || me.counsel[0];
  for (const u of [...me.board, ...me.bench]) {
    const star = u.scars && (u.plat || k?.star >= 3) ? 4 : u.star, was = best[u.cid];
    best[u.cid] = {cid: u.cid, star: Math.max(was?.star || 1, star), scars: Math.max(was?.scars || 1, (u.scars || 0) + 1), by};
  }
  if (k && !me.entered) best[k.cid] = {...k}; // it never came in, so it leaves as it arrived
  return Object.values(best).sort((a, b) => b.scars - a.scars || (dealt[b.cid] || 0) - (dealt[a.cid] || 0));
}
function travelChoice() {
  if (!G.travellers || !G.sagaKept || G.boss) return ''; // nobody travels on from a boss: the road goes on without it
  const now = G.travels, name = now?.cid && byId[now.cid].name;
  return `<section class="travel"><h3>${R.inFinale(G) ? 'Who walks through the gate with you?' : R.inHorizon(G) ? 'Who watches the sun come up with you?' : 'Who travels on with you?'}</h3><div class="travel-row" role="group" aria-label="Your final team">${G.travellers.map(t =>
    `<button type="button" data-travel="${t.cid}" aria-pressed="${t.cid === now?.cid}"${t.star > 3 ? ' class="plat"' : ''}><span class="chron-face">${portrait(byId[t.cid], undefined, Math.min(3, t.star))}</span><b>${esc(byId[t.cid].name)}</b><small>${stars(t.star)}</small></button>`).join('')}
    <button type="button" data-travel="" aria-pressed="${!name}"><i aria-hidden="true">—</i><b>No one</b></button></div>
    <p aria-live="polite">${name && R.inFinale(G) ? `<b>${esc(name)}</b> walks through the gate beside you. ${scarLine(now.scars)}` : name && R.inHorizon(G) ? `<b>${esc(name)}</b> sits down beside you in the sand. ${scarLine(now.scars)}` : name ? `<b>${esc(name)}</b> ${now.star > 3 ? 'is platinum. It ' : ''}joins you partway through the next match, stars and all, without its items. ${scarLine(now.scars)}${L.UPKEEP[now.star] ? ` Once in, it costs ${L.UPKEEP[now.star]} gold a round.` : ''}` : R.inHorizon(G) ? 'You watch it on your own.' : !R.inFinale(G) ? `You go alone, with ${L.SAGA_ALONE} less health.` : 'You walk through alone.'}</p></section>`;
}
// the one thing most worth changing next time, read off the match that was just lost
function postMortem() {
  const me = R.you(G), k = me.carry, empty = me.lvl - R.places(me), rest = me.tray.length;
  if (R.inHorizon(G) && G.act === 5 && R.lineOf(G) < 0) return 'They held a row of your floor at the end. One win takes it back, so spend for the round after a loss.';
  if (k && !me.entered) return `${byId[k.cid].name} never got in. To open the door: ${L.ENTRY[k.by].ask}.`;
  if (R.inFinale(G) && G.act === 5 && G.wonders[L.LAST_GATE.id].by !== me.id) return G.wonders[L.LAST_GATE.id].by == null ? 'The gate was never finished, and the sea fought every round. Bring gold to Act V and lay bricks first.' : `${G.players[G.wonders[L.LAST_GATE.id].by].name} finished the gate, so you fought in the sea. Bring gold to Act V and lay bricks first.`;
  if (empty > 0 && me.bench.length) return `${empty === 1 ? 'A place' : empty + ' places'} on your floor stood empty while your bench watched.`;
  if (rest >= 3) return `${rest} item parts never left your tray. They fight better on someone.`;
  if (me.gold >= 20) return `You fell with ${me.gold} gold in hand. When health runs low, spend it.`;
  const pairs = me.board.filter(u => u.star === 1).length;
  if (pairs * 2 > me.board.length) return `Most of your team was still one-star. Three alike beat three different.`;
  const team = [...me.board].sort((a, b) => (b.items?.length || 0) - (a.items?.length || 0));
  if (R.stageOf(G) >= 3 && !team[0]?.items?.length) return 'No one was carrying an item.';
  const lit = Object.entries(traitCounts(me.board.map(u => ({cid: u.cid, star: u.star, d: byId[u.cid]})))).filter(([t, n]) => TRAITS[t] && tierOf(t, n)).length;
  if (lit < 3) return 'Few of your traits were lit. Shared homelands and kinds make the whole team stronger.';
  const r = G.report; return r?.opponent != null ? `${G.players[r.opponent].name} finished it. Scout them under Rivals before the end next time.` : 'It was close enough to try again.';
}
function sagaEnding() {
  if (G.boss) return Giant.ending(G, G.setup.trial, G.sagaKept);
  const here = sagaHere(), next = Saga.encounter(here.n + 1);
  if (!G.over.won) return {title: R.inActs(G) ? 'Lost in Act ' + actsHere().of[G.act - 1].num : ordinal(G.over.place) + ' place', record: postMortem() + ' Finish first to clear ' + (R.inActs(G) ? 'the finale' : Saga.title(here)) + '. What you have unlocked is safe.'};
  const kept = G.setup.trial ? 'A trial match: nothing is saved.' : G.sagaKept ? 'Progress saved.' : 'Progress was not saved on this device.';
  if (R.inFinale(G)) return {title: 'The water is gone', next: G.sagaKept && next?.mode ? next : null, record: 'The first journey is over. ' + kept + (G.travels?.cid ? ' You asked what you would carry. Here is your answer.' : G.setup.trial ? '' : ' You carried no one, and the gate opened anyway.') + (next?.mode ? ' Beyond it is wet black mud, and it already has owners.' : '')};
  if (R.inHorizon(G)) return {title: 'The sun is up', next: G.sagaKept && next?.mode ? next : null, record: 'The second journey is over. ' + kept + ' The horizon has been informed that it was never the owner.'};
  return {title: here.name + ' cleared', next: G.sagaKept && next?.mode ? next : null,
    record: next?.mode ? Saga.title(next) + ' is open. ' + kept : next ? kept + ' ' + Saga.title(next) + ' is still being built.' : kept};
}
function gameOver(returning=false) {
  if (G.descent) return descentOver(returning);
  keepSagaWin();
  if (!previewOnly && !auto && !G.setup.lesson) { try { localStorage.removeItem(SLOT); } catch {} }
  const o = G.over, me = R.you(G), preset = G.setup.saga ? sagaHere().mode : G.setup.shallows ? 'shallows' : G.setup.sundering ? 'sundering' : G.setup.quick ? 'quick' : G.setup.relaxed ? 'practice' : presetFor(Object.keys(G.on));
  const {r, newBest, first} = G.sample ? {} : G.recorded || (G.recorded = recordGame(preset, o.place, G.round));
  const n = traitCounts(me.board.map(u => ({cid: u.cid, star: u.star, d: byId[u.cid]})));
  const syn = Object.keys(n).filter(k => TRAITS[k] && tierOf(k, n[k])).sort((a, b) => tierOf(b, n[b]) - tierOf(a, n[a]) || n[b] - n[a]).slice(0, 3);
  if(isNocturne()&&!G.setup.lesson&&G.history?.length){
    soundPhase('results');
    if(!returning&&!G.sample)sfx(o.won?'levelup':'wrong',.4);
    const record=previewOnly?'Unsaved preview':(newBest?'New personal best · ':first?'First game · ':'')+
      r.played+' played · '+r.firsts+' won · Best '+ordinal(r.best);
    if(G.setup.saga)return showChronicle({...sagaEnding(),saga:true,story:G.over.won?sceneHtml(sagaHere().n,'after'):'',traits:syn.map(k=>TRAITS[k].name)});
    return showChronicle({title:o.won?'First place':ordinal(o.place)+' place',record,sample:G.sample,traits:syn.map(k=>TRAITS[k].name)});
  }
  const best = me.board.slice().sort((a, b) => b.star - a.star || byId[b.cid].cost - byId[a.cid].cost)[0];
  if (!returning) sfx(o.won ? 'levelup' : 'wrong', .5);
  modal(`<div class="res"><div class="big2 ${o.won ? 'win' : ''}">${o.won ? 'First place' : ordinal(o.place) + ' place'}</div>${newBest ? '<div class="newbest">New best in this mode</div>' : ''}<p class="lede">${o.won ? 'The last keeper standing. The lobby is yours.' : 'Your creatures are spent.'}</p>
    <div class="sum"><span><b>${R.label(G)}</b>reached</span><span><b>${me.pvpWins}</b>rival wins</span><span><b>${me.lvl}</b>level</span></div>
    ${best ? `<p class="star-of">Star of the run: <b>${esc(byId[best.cid].name)} ${stars(best.star)}</b>${syn.length ? ` · ${syn.map(k => esc(TRAITS[k].name)).join(', ')}` : ''}</p>` : ''}
    <p class="fine">${esc((L.PRESETS.find(x => x.id === preset) || {name: G.setup.saga ? 'Saga' : G.setup.shallows ? 'The Shallows' : G.setup.quick ? 'Quick match' : G.setup.relaxed ? 'Practice' : 'Your own mix'}).name)}: ${r.played} played${r.firsts ? `, ${r.firsts} won` : ''}, best ${ordinal(r.best)}.${first ? ' Your first game in this mode.' : ''}</p>
    <div class="row">${G.report?'<button class="btn" data-a="review">Review battles</button>':''}<button class="btn pri" data-a="again">Play again</button><button class="btn" data-a="setup">Main menu</button></div></div>`, false);
  $('box').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; if(b.dataset.a==='review')return recap(); close(); if (b.dataset.a === 'again') restart(); else { leaveGame(); } };
}
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || Math.floor(n % 100 / 10) === 1 ? 0 : n % 10] || 'th');

// ================================================================== the fight
function fight() {
  if (busy) return;
  dismissReadout();
  if (!$('restoreHud').hidden) bareCourt(false);
  if (G.pending.length) return next(true);
  if (G.setup.lesson && !lessonReady()) return toast('Recruit Ifrit first.');
  previous = [];
  inspecting = false;
  const reversed = G.setup.lesson && R.you(G).board.find(u => u.cid === 'ifrit').r === HALF;
  sel = null;
  const rd = R.roundAt(G), F = R.startFight(G);
  if (F && R.atSea(G, R.you(G)) && !G.seaSaid) { G.seaSaid = true; toast(`The sea is in: your creatures lose health every second until you hold the gate.`, 5000); }
  if (!F) { banner(rd.label, restDay().name === 'The carousel' ? 'The carousel turns' : G.on.mats ? 'The mats are rolled up' : 'The day is over'); render(); tellBuilt(); return next(); }
  const opp = F.opp != null ? G.players[F.opp] : null;
  if (G.descent) banner(groupName(), rd.label + (rule() && !D.veiled(G) ? ` · ${rule().name}` : ''));
  else banner(opp ? `${opp.name}` : 'Wild creatures', G.boss && opp ? G.boss.met ? Boss.phaseOf(G).name : Boss.bossOf(G).ask : opp ? `${rd.label} · ${opp.title || 'a rival'}` : rd.label);
  const opening=openingOf(F.B);
  soundPhase('combat');
  if (R.inFinale(G)) seaLevel(R.atSea(G, R.you(G)) ? 1 : 0, opp && R.atSea(G, opp) ? 1 : 0);
  if (G.on.fields) fieldTiles(fields(opp));
  if (G.on.walls) wallTiles(walls(opp).filter(w => !(opp && R.lineOf(G) > 0 && w.r === HALF - 1))); // they lose a wall with the ground it stood on
  busy = true; drawLobby(); play(F.B, async () => {
    const before = depth(G);
    const res = R.finishFight(G);
    keepSagaWin(); // before the closing scene, so leaving during it loses nothing
    const sequence = cuts(G,before);
    if (sequence.length) {
      // The lobby has settled. Commit the planning checkpoint before the
      // camera moves so a reload cannot repeat that elimination.
      if(SAVING && !previewOnly && !auto) {
        try {
          if(G.over)localStorage.removeItem(SLOT);
          else {
            const saved = R.snapshot(G);
            if(saved) { localStorage.setItem(SLOT,saved); lastSave=saved; }
          }
        } catch { /* persist() handles unavailable local storage */ }
      }
      await crossSundering(sequence,depth(G),auto);
      document.documentElement.dataset.sundering=G.over?'ended':'shrine';
      if(!G.setup.saga)$('sub').textContent='Sundering Depths';
    }
    if (!G.over && R.inActs(G) && G.act !== actShown) await crossAct();
    if (!G.over && G.descent && D.arenaFor(G) !== bandShown) await crossBand();
    busy = false;
    if (res) {
      coach?.fought(res.won ? 'won' : res.lost ? 'lost' : 'draw');
      recordBattle(F.B,res,rd.label,opening);
      if (G.setup.lesson){soundPhase('planning');return lessonResult(reversed)}
      const parts = [];
      if (G.descent) parts.push(res.won ? `Depth ${res.depth} cleared` : res.spared ? 'Defeat, but you have been here before. No lamp lost' : `A lamp goes out. ${R.you(G).hp ? lampsLeft() + ' to go on with' : 'It was the last'}`, ...(res.picks ? ['+' + cost(res.picks)] : []));
      else if (res.boss) parts.push(Giant.told(G, res), ...res.dmg ? [`−${res.dmg} health`] : []);
      else if (res.won) parts.push('Victory'); else { const hurt = res.dmg ? `−${res.dmg} health` : 'no health lost'; parts.push(res.lost ? `Defeat: ${hurt}` : `A draw: ${hurt}`); }
      if (res.loot && res.loot.length) parts.push(res.loot.map(itemName).join(', '));
      if (G.report.gold && !G.descent) parts.push('+' + G.report.gold + ' gold');
      if (res.tablet && !G.over) parts.push(res.tablet === 'won' ? 'You take the Tablet of Destinies' : 'The Tablet of Destinies is taken from you');
      if (res.wall && !G.over) parts.push('You pull down a wall of theirs, and keep the stones');
      if (res.wallLost && !G.over) parts.push('They pull down your newest wall');
      if (res.robbed && !G.over) parts.push(`You break into their tomb: +${res.robbed.gold} gold`);
      if (res.robbery && !G.over) parts.push(`They break into your tomb. ${byId[res.robbery.cid].name} is back early, no grander`);
      if (res.field && !G.over) parts.push(res.field.from != null ? 'You take their newest field' : 'You win a field');
      if (res.fieldLost?.from === 0 && !G.over) parts.push('They take your newest field');
      if (res.line && !G.over) parts.push(res.line > 0 ? 'The line moves their way' : 'The line moves yours');
      if (!G.over || !before) toast(parts.join(' · '), 3200);
      if (res.lost && !G.over) setTimeout(() => tipOnce('loss'), 3400);
      if (res.hatched && res.hatched.length) setTimeout(() => tipOnce('hatched'), 3600);
    }
    render(); tellBuilt(); tellLast(); next();
  });
}
// The finale: a curtain between acts. It names the act and its rule while the next arena is built behind it.
const actsHere = () => R.inHorizon(G) ? {name: 'The Horizon', of: Saga.inRegion('africa').slice(0, 5), lines: HOUR_LINES} : {name: 'The Confluence', of: ACTS, lines: ACT_LINES};
const HOUR_LINES = [
  'Midnight at Giza. Win ground, and keep it.',
  'The mats come out in the dark. Whatever you sell, the Heir gets.',
  'The pool rises through the floor. It has no manners about fields.',
  'Two stones each. Build something you can see over.',
  'Sunrise. The tomb is open, and the line in the middle moves.',
];
const ACTS = Saga.ENCOUNTERS.slice(0, 5), ACT_LINES = [
  'The water rises again. So does the advice.',
  'Choose a god. Your champion wants in, and so does its shadow.',
  'One Tablet again. Beat whoever holds it.',
  'The senate sits twice, and the Tablet has a vote of its own.',
  'The sea is coming in. Whoever finishes the gate stops it.',
];
let actShown = 0;
async function crossAct(opening) {
  const game = G, act = G.act, here = actsHere(), e = here.of[act - 1], arenas = actArenas(G); actShown = act; busy = true;
  const el = $('act') || document.body.appendChild(Object.assign(document.createElement('div'), {id: 'act'}));
  el.innerHTML = `<div class="act-in" role="status">${act === 1 ? `<em>${here.name}</em>` : ''}<div class="act-lamps" aria-hidden="true">${here.of.map((x, i) => `<img src="../art/saga/lamp-${x.n}.webp" alt="" class="${i + 1 < act ? 'lit' : i + 1 === act ? 'lit now' : ''}">`).join('')}</div>
    <small>Act ${e.num}</small><h2>${esc(e.name)}</h2><p>${esc(here.lines[act - 1])}</p></div>`;
  el.className = ''; void el.offsetWidth; el.className = 'on';
  const wait = ms => new Promise(done => setTimeout(done, auto ? 0 : ms));
  const read = Promise.race([wait(reducedMotion() ? 2600 : 3600), new Promise(done => { el.onclick = done; })]);
  await wait(reducedMotion() ? 0 : 450); // the curtain is fully drawn before anything behind it moves
  if (opening) await opening; else await changeArena(arenas[act - 1]);
  if (G !== game) { el.className = ''; return; }
  document.documentElement.dataset.sundering = arenas[act - 1];
  sel = null; render();
  await Promise.all([read, wait(300)]);
  el.className = 'off'; el.onclick = null;
  if (G !== game) return;
  busy = false; fetchArena(arenas[act]); // the next act's arena comes down the line while this one is played
}
// ------------------------------------------------------------------ the Endless Descent (descent.js)
const cost = n => G?.descent ? n + (n === 1 ? ' pick' : ' picks') : n + ' gold';
const lampsLeft = () => { const n = R.you(G).hp; return n + (n === 1 ? ' lamp' : ' lamps'); };
const groupName = () => D.veiled(G) ? 'Nobody can say' : D.groupOf(G).name;
const rule = () => D.CONDITION_BY[D.groupOf(G).cond];
function descentChips() {
  const n = G.descent.relics.length, r = rule();
  return (r ? `<button class="chipx house" data-k="house" title="House rule">${emblemArt('law')}<b>${D.veiled(G) ? 'A house rule' : esc(r.name)}</b></button>` : '')
    + (n ? `<button class="chipx strange" data-k="strange" title="Strange relics" aria-label="${n} strange relic${n === 1 ? '' : 's'}">${ODD_IC[G.descent.relics.at(-1)]}<b>${n} relic${n === 1 ? '' : 's'}</b></button>` : '');
}
// where the standings would be: who is waiting, the strongest first
function drawBelow() {
  const all = D.groupOf(G).army.slice().sort((a, b) => byId[b.cid].cost * 3 ** b.star - byId[a.cid].cost * 3 ** a.star), show = all.length > 8 ? 7 : 8;
  $('lobby').dataset.place = '1';
  $('lobby').innerHTML = D.veiled(G) ? '<button class="pl veil" data-foe><b>Behind the veil</b><span class="n">Nobody can say</span></button>' : all.slice(0, show).map(u => `<button class="pl" data-foe aria-label="${esc(byId[u.cid].name)}, ${u.star} star" title="${esc(byId[u.cid].name)}">
    <span class="sentinel" aria-hidden="true">${portrait(byId[u.cid], undefined, u.star)}</span><span class="n">${stars(u.star)}</span><b>${esc(byId[u.cid].name)}</b></button>`).join('') + (all.length > 8 ? `<button class="pl" data-foe aria-label="${all.length - 7} more"><span class="n">+${all.length - 7}</span><b>more</b></button>` : '');
}
function groupSheet() {
  if (busy) return;
  const g = D.groupOf(G), r = rule(), more = Math.round((g.might - 1) * 100);
  modal(`<div class="browse"><strong>Depth ${G.descent.depth}</strong><button class="btn" data-done>Close</button></div><h2>${esc(groupName())}</h2>` + (D.veiled(G) ? '<p>You took the Veil of Ignorance. This is what it does.</p>' :
    `${r ? `<p class="house-rule">${emblemArt('law')} <b>${esc(r.name)}.</b> ${esc(r.txt)}</p>` : ''}${more ? `<p class="fine">This far down, they have ${more}% more health and hit ${Math.round(more * .6)}% harder.</p>` : ''}${scoutBody(g.army, [], true)}`), false);
  $('box').onclick = e => { if (e.target.closest('[data-done]')) close(); };
}
const strangeList = () => { const n = {}; for (const id of G.descent.relics) n[id] = (n[id] || 0) + 1;
  return `<div class="in-force strange-list">${Object.entries(n).map(([id, k]) => `<div>${ODD_IC[id]}<span><b>${esc(D.RELIC_BY[id].name)}${k > 1 ? ' × ' + k : ''}</b><small>${esc(D.RELIC_BY[id].txt)}</small></span></div>`).join('')}</div>`; };
function strangeSheet() {
  if (busy) return;
  modal(`<div class="browse"><strong>Strange relics</strong><button class="btn" data-done>Close</button></div>${G.descent.relics.length ? '<p class="fine">All of these are on, for everyone, all the time.</p>' + strangeList() : '<p>None yet. Win a fight and something will turn up.</p>'}`, false);
  $('box').onclick = e => { if (e.target.closest('[data-done]')) close(); };
}
function picksSheet() {
  const me = R.you(G), odds = LVL_ODDS[Math.min(MAXLVL, me.lvl)];
  modal(`<h2>${cost(me.gold)}</h2><p>Any card costs one pick, a dragon two. You get ${cost(D.RULES.picks + (D.veiled(G) ? 1 : 0))} after every fight, won or lost, and unspent ones keep.</p>
    <div class="ledger"><div><span>Roll the cards</span><b>First one free, then a pick</b></div><div><span>Places on your floor</span><b>${me.lvl}</b></div>${me.lvl < 9 ? `<div><span>One more at</span><b>Depth ${[...Array(20).keys()].find(d => d > G.descent.depth && D.levelAt(d) > D.levelAt(G.descent.depth))}</b></div>` : ''}</div>
    <div class="ledger"><b>Card odds at this depth</b>${odds.map((v, i) => `<div><span>Cost ${i + 1}</span><b>${v}%</b></div>`).join('')}</div>
    <div class="row"><button class="btn pri" data-done>Back</button></div>`, false);
  $('box').onclick = e => { if (e.target.closest('[data-done]')) close(); };
}
// the curtain between arenas on the way down
let bandShown = 0;
const PICTURE = {sanctuary: 'drowned-shrine', shrine: 'sundering-depths'};
async function crossBand(opening) {
  const game = G, n = D.bandAt(G.descent.depth), b = D.BANDS[n]; bandShown = b.arena; busy = true;
  const el = $('act') || document.body.appendChild(Object.assign(document.createElement('div'), {id: 'act'})), from = n * D.BAND + 1;
  el.innerHTML = `<div class="act-in" role="status">${opening ? '<em>The Endless Descent</em>' : ''}<img class="pit" src="../art/arena/pick-${PICTURE[b.arena] || b.arena}.webp" alt="">
    <small>${n === D.BANDS.length - 1 ? `Depth ${from} and down` : `Depths ${from} to ${from + D.BAND - 1}`}</small><h2>${esc(b.name)}</h2><p>${esc(b.line)}</p></div>`;
  el.className = ''; void el.offsetWidth; el.className = 'on';
  const wait = ms => new Promise(done => setTimeout(done, auto ? 0 : ms));
  const read = Promise.race([wait(2800), new Promise(done => { el.onclick = done; })]);
  await wait(reducedMotion() ? 0 : 450);
  if (opening) await opening; else await changeArena(b.arena);
  if (G !== game) { el.className = ''; return; }
  document.documentElement.dataset.sundering = b.arena;
  sel = null; busy = false; render(); busy = true;
  await Promise.all([read, wait(300)]);
  el.className = 'off'; el.onclick = null;
  if (G !== game) return;
  busy = false; if (D.BANDS[n + 1]) fetchArena(D.BANDS[n + 1].arena);
}
function descentOver(returning) {
  const d = G.over.depth, rec = G.kept || (G.kept = previewOnly || auto ? {...D.record(), deeper: false} : D.keepRecord(d)), me = R.you(G);
  if (!returning) { soundPhase('results'); sfx(rec.deeper && !rec.first ? 'levelup' : 'wrong', .45); }
  const dealt = {}; for (const h of G.history) for (const u of h.crew || []) dealt[u.cid] = (dealt[u.cid] || 0) + (u.dealt || 0);
  const star = me.board.slice().sort((a, b) => (dealt[b.cid] || 0) - (dealt[a.cid] || 0))[0], n = G.descent.relics.length;
  modal(`<div class="res deep"><div class="chron-kicker">The last lamp went out at</div><div class="big2 win">Depth ${d}</div>${rec.deeper && !rec.first ? '<div class="newbest">Your deepest yet</div>' : ''}
    <p class="lede">${esc(D.verdict(d))}</p>
    <div class="sum"><span><b>${G.history.filter(h => h.won).length}</b>fights won</span><span><b>${n}</b>strange relic${n === 1 ? '' : 's'}</span><span><b>${Math.max(rec.best, d)}</b>deepest</span></div>
    <div class="last-team">${me.board.map(u => `<span><span class="chron-face">${portrait(byId[u.cid], undefined, u.star)}</span><small>${stars(u.star)}</small></span>`).join('')}</div>
    ${star ? `<p class="star-of">Did most of the work: <b>${esc(byId[star.cid].name)} ${stars(star.star)}</b></p>` : ''}
    <div class="row"><button class="btn pri" data-a="again">Go down again</button>${G.report ? '<button class="btn" data-a="review">Last fight</button>' : ''}<button class="btn" data-a="setup">The Shallows</button></div>
    ${n ? `<details class="held"><summary>What you were carrying</summary>${strangeList()}</details>` : ''}</div>`, false);
  $('box').onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'review') recap(); else if (a) { close(); a === 'again' ? restart() : leaveGame(); } };
}
// only two keepers left: you, and the one who chose otherwise
function tellLast() {
  if (!R.inActs(G) || !G.lastStand || G.lastSaid || G.over) return; G.lastSaid = true;
  const o = G.players.find(p => p.other), game = G;
  setTimeout(() => { if (G === game) { banner(o.name, `rises with ${o.hp} health. Only you two are left.`); sfx('levelup', .5); } }, auto ? 0 : 900);
}
// a course of the Ishtar Gate has just been finished, by anyone
function tellBuilt() {
  const w = (G.built || []).map(id => L.WONDER_BY[id]).pop(); G.built = []; if (!w || G.over || !sagaGate()) return;
  const mine = G.wonders[w.id].by === R.you(G).id, game = G, back = G.refund; G.refund = 0;
  setTimeout(() => { if (G !== game) return; banner(w.name, mine ? 'Yours. ' + w.txt : 'Finished by ' + G.players[G.wonders[w.id].by].name + (back ? '. Your bricks return ' + back + ' gold.' : '')); if (mine) sfx('levelup', .5); }, auto ? 0 : 900);
}
let showFor = null;
// while you shop, your own floor stands in 3D in the region behind the panels, as the Bestiary shows it
async function armyBack() {
  if (!G || busy) return; showFor = null;
  if (flatOn()) { show3d(null); return; }
  if (!planReady()) { const b = await board3d(); if (b && G && !busy) { layout(); drawFloor(); drawShop(); drawSel(); planning(); } return; } // the 3D floor takes over as soon as it is ready
  if (planReady()) return;
  await scene(G.region || G.home, R.you(G).board.map(u => ({key: 'my' + u.uid, cid: u.cid, star: u.star, plat: u.plat, side: 'A', zone: 'board', c: u.c, r: u.r})), .26);
}
let counselTold = null; // what your philosophers did in the fight just finished, for its report
async function play(B, done) {
  const opp = G.fight && G.fight.opp != null ? G.players[G.fight.opp] : null; showFor = null;
  const rivalCounsel = G.on.scholarly && opp ? (opp.observer || opp.counsel?.at(-1) || null) : null;
  const me = R.you(G), F = G.fight, lead = me.observer || me.counsel.at(-1), mine = G.on.scholarly && !G.setup.lesson ? [...me.counsel.filter(id => id !== lead), ...(lead ? [lead] : [])] : [];
  mine.fits = new Set(mine.filter(id => L.COUNSEL_BY[id].fit(me.board, R.ctxOf(G, me))));
  const plaque = !auto && F && (mine.length || rivalCounsel) ? openPlaque(F, {mine, theirs: rivalCounsel, moment: counselMoment}) : null;
  const dry = B.water && !auto ? openTally(B) : null;
  const finish = done; done = () => { dry?.(); counselTold = plaque?.end() || null; finish(); };
  const ok = await play3d(B, {watchBattle, rivalCounsel, counsel:R.you(G).observer || R.you(G).counsel.at(-1), region: G.region || G.home, foe: opp ? opp.name : G.descent ? groupName() : 'Wild creatures', foeShort: opp ? shortName(opp) : G.descent ? 'below' : 'wild', auto,
    speed: () => speed, onEvents: G.boss && ((ev, B) => Giant.follow(G, B, ev, window.__b3?.marks, {warn() {}, hit: (m, n) => bossBlow(n)})), setSpeed: s => { speed = s; localStorage.setItem('agora-modes-speed', s); },
    banner: (title, line) => {
      if (!$('restoreHud').hidden) bareCourt(false);
      banner(title,line);
      plaque?.end();
    }}, () => {
      if (!$('restoreHud').hidden) bareCourt(false);
      done();
    });
  if (!ok) playFlat(B, done);
  else if (isNocturne() && !auto && !G.setup.lesson) bareCourt(true);
}
import {startMeter, fightRows} from '../../../js/fight-stats.js';
function playFlat(B, done) {
  const stopMeter = startMeter(B,{compact:true});
  let skip=false;
  const controls=watchBattle(B,{
    speed:()=>speed, setSpeed:n=>{speed=n;localStorage.setItem('agora-modes-speed',n)},
    skip:()=>{skip=true}
  });
  const f = $('floor'), els = {};
  f.classList.remove('shopping'); f.style.height = '';
  let h = '<div class="mid"></div>';
  for (const k of B.solid || []) h += `<div class="${G.on.walls ? 'wall-sq' : 'pool-sq'}" style="left:${k % COLS * CS}px;top:${Math.floor(k / COLS) * CS}px;width:${CS}px;height:${CS}px"></div>`;
  for (const u of B.units) {
    const side = u.side === 'A' ? 'A' : G.fight.kind === 'pve' ? 'B wild' : 'B';
    h += token({uid: 'b' + u.uid, cid: u.cid, star: u.star, plat: u.plat, items: []}, side, 'fighting').replace('class="u', `style="${cellXY(u.c, u.r)}" class="u`).replace('</div><div class="st">', '</div><div class="bars"><div class="hp"><i></i></div><div class="mp"><i></i></div></div><div class="st">');
  }
  f.innerHTML = h;
  for (const u of B.units) els[u.uid] = f.querySelector(`[data-uid="b${u.uid}"]`);
  let evN = B.events.length, acc = 0, last = performance.now(), shown = 0;
  const known = new Set(B.units.map(u => u.uid));
  const floatAt = (u, txt, cls = '') => { if (!u || shown > 14) return; shown++; const d = document.createElement('div'); d.className = 'fl ' + cls; d.textContent = txt; d.style.left = (u.c + .5) * CS + 'px'; d.style.top = u.r * CS + 'px'; f.appendChild(d); setTimeout(() => d.remove(), 900); };
  const zap = (u, col) => { if (!u) return; const d = document.createElement('div'); d.className = 'zap'; d.style.cssText = `left:${u.c * CS}px;top:${u.r * CS}px;--zc:${col}`; f.appendChild(d); setTimeout(() => d.remove(), 500); };
  const byUid = uid => B.units.find(v => v.uid === uid);
  const frame = now => {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    soundPause(controls.paused&&!skip);
    if(controls.paused && !skip){requestAnimationFrame(frame);return}
    if(skip){
      while(!B.over)B.step(.05);
      evN=B.events.length;
    }
    acc += dt * speed * (auto ? 6 : 1); shown = 0;
    while (acc >= .05 && !B.over) { B.step(.05); acc -= .05; }
    // newcomers (clones, spawns)
    for (const u of B.units) if (!known.has(u.uid)) { known.add(u.uid); f.insertAdjacentHTML('beforeend', token({uid: 'b' + u.uid, cid: u.cid, star: u.star, items: []}, u.side === 'A' ? 'A' : 'B', 'fighting').replace('class="u', `style="${cellXY(u.c, u.r)}" class="u`).replace('</div><div class="st">', '</div><div class="bars"><div class="hp"><i></i></div><div class="mp"><i></i></div></div><div class="st">')); els[u.uid] = f.lastElementChild; }
    if (B.events.length < evN) evN = Math.max(0, evN - 1000);
    for (; evN < B.events.length; evN++) {
      const e = B.events[evN], u = byUid(e.u);
      if (e.t === 'dmg' && (e.how === 'ab' || e.n >= 150)) floatAt(u, e.n, e.how === 'ab' ? 'big' : '');
      else if (e.t === 'heal' && e.n >= 40) floatAt(u, '+' + e.n, 'he');
      else if (e.t === 'cast') { const el = els[e.u]; if (el) { el.classList.remove('cast'); void el.offsetWidth; el.classList.add('cast'); } floatAt(u, e.name, 'word'); }
      else if (e.t === 'zap') zap(u, e.col);
      else if (e.t === 'rise') floatAt(u, e.weigh ? 'Weighed, and rises' : 'Rises', 'word');
      if (e.t === 'dmg' && els[e.u]) { const el = els[e.u]; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
    }
    for (const u of B.units) {
      const el = els[u.uid]; if (!el) continue;
      el.style.transform = fightPosition(u.c, u.r);
      el.classList.toggle('dead', !u.alive); el.classList.toggle('stun', u.stun > 0); el.classList.toggle('hidden-u', !!u.hidden);
      const hp = el.querySelector('.hp i'), mp = el.querySelector('.mp i');
      if (hp) hp.style.width = Math.max(0, u.hp / u.maxhp * 100) + '%'; if (mp) mp.style.width = Math.min(100, u.mana / u.maxMana * 100) + '%';
    }
    if (B.over) { soundResult(B.winner); controls.stop(); stopMeter(); setTimeout(done, auto || skip ? 200 : 900); const w = B.winner; banner(w === 'A' ? 'Victory' : w === 'B' ? 'Defeat' : 'A draw'); return; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ playing itself (?auto=1), for screenshots and checks
function autoStep() { if (!G || G.over || busy) return; R.autoTurn(G); render(); setTimeout(() => fight(), 300); }

// The lesson uses the real shop, formation rules and simulator. Both trials
// start from the same seed, down to the opponents and ability rolls.
function restart() {
  if (G.setup.lesson) return lesson();
  begin({layers: G.setup.saga ? G.setup.layers : Object.keys(G.on), region: G.home, quick: G.setup.quick, prototypeGame: G.setup.prototypeGame, sundering: G.setup.sundering, relaxed: G.setup.relaxed, descent: G.setup.descent, saga: G.setup.saga, sagaMap: G.setup.sagaMap, trial: G.setup.trial && {...G.setup.carry}, shallows: G.setup.shallows, previewArena: G.setup.previewArena});
}
function lesson(reverse = null) {
  if (reverse === null) comparison = null;
  begin({region: 'mideast', layers: [], seed: 134, lesson: true});
  if (reverse !== null) {
    R.buy(G, R.you(G).shop.indexOf('ifrit'));
    arrangeLesson(reverse);
  }
}
function lessonReady() { return R.you(G).board.length === 2; }
function arrangeLesson(reverse) {
  const p = R.you(G);
  for (const u of [...p.board, ...p.bench]) {
    R.place(G, u.uid, 3, (u.cid === 'ifrit') === reverse ? HALF : ROWS - 1);
  }
  sel = null; render();
}
function recordBattle(B,res,label,opening){
  if(G.report)G.olderReports=[G.report,...(G.olderReports||[])].slice(0,2);
  G.report=report(B,res,label,opening);
  if(counselTold){G.report.counsel=counselTold;counselTold=null}
  if(isNocturne()&&!G.setup.lesson)logBattle(G,G.report);
}
function report(B, res, label, opening) {
  const team = fightRows(B), rival = fightRows(B,'B');
  const income=G.over?0:(G.lastIncome||[]).reduce((n,part)=>n+part[1],0);
  return {team, rival, label, opening, opponent:res.opp, duration:B.t, water:B.water && {A:Math.round(B.water.healed.A), B:Math.round(B.water.healed.B)}, gold:income+(res.gold||0), loot:res.loot||[], result: res.won ? 'Victory' : res.lost ? 'Defeat' : 'Draw', loss: res.dmg || 0};
}
function tableOf(r) {
  return counselReport(r)+battleStory(r)+comparisonReport(r)+breakdown(r.team) + (r.rival?.length ? '<details class="rival-report"><summary>Opponent’s numbers</summary>' + breakdown(r.rival) + '</details>' : '');
}
function battleStory(r) {
  if(!r.duration || !r.team.length) return '';
  const lead=r.team[0], total=r.team.reduce((n,u)=>n+u.dealt,0);
  const fallen=r.team.filter(x=>x.fellAt!=null).sort((a,b)=>a.fellAt-b.fellAt)[0];
  const defence=r.team.reduce((n,x)=>n+(x.blocked||0),0);
  const story=fallen?esc(byId[fallen.cid].name)+' fell first on your side at '+fallen.fellAt.toFixed(1)+'s. '+
    (fallen.casts?'':byId[fallen.cid].range>1?'Try covering them with a front-line guardian.':'A shield may buy time for a first cast.'):'Your whole formation survived.';
  return `<section class="ledger battle-story"><b>${r.duration.toFixed(1)} seconds · ${defence} blocked</b>
    ${r.water?'<div><span>The water healed you</span><b>'+r.water.A+'</b></div><div><span>and them</span><b>'+r.water.B+'</b></div>':''}
    ${total?'<div><span>'+esc(byId[lead.cid].name)+'</span><b>'+Math.round(100*lead.dealt/total)+'% of damage</b></div>':''}
    <p>${story}</p>${r.gold?'<small>Income and loot · +'+r.gold+' gold</small>':''}
    ${r.loot.map(itemLine).join('')}</section>`;
}
function combatDetails(u) {
  if(u.casts==null) return '';
  const pct=n=>u.dealt?100*n/u.dealt:0;
  return `<details class="ledger fighter"><summary>${esc(byId[u.cid].name)} ${stars(u.star)} · ${u.dps} DPS</summary>
    <div><span>Attacks · ${u.basicDamage}</span><b>Powers · ${u.powerDamage}</b></div>
    <div class="split"><i style="width:${pct(u.basicDamage)}%"></i><i style="width:${pct(u.powerDamage)}%"></i></div>
    ${u.otherDamage?'<small>Other damage · '+u.otherDamage+'</small>':''}
    <div><span>${u.casts} casts</span><b>${u.finishes} finishing blows</b></div>
    <div><span>Damage blocked</span><b>${u.blocked}</b></div>
    <div><span>Healing · ${u.healed}</span><b>Shields · ${u.shielded}</b></div></details>`;
}
function breakdown(team) {
  const max = Math.max(1, ...team.map(u => u.dealt)), sea = team.reduce((n, u) => n + (u.drowned || 0), 0);
  return '<table class="recap"><thead><tr><th>Creature</th><th>Dealt</th><th>Taken</th><th>Aid</th></tr></thead><tbody>' +
    team.map(u => '<tr><th scope="row">' + esc(byId[u.cid].name) +
      '<small>' + (u.alive ? 'Survived' : u.fellAt!=null ? 'Fell · '+u.fellAt.toFixed(1)+'s' : 'Fell') + '</small></th><td><b>' + u.dealt +
      '</b><i style="width:' + (100*u.dealt/max) + '%"></i></td><td>' + u.taken + '</td><td>' + u.aid + '</td></tr>').join('') +
    '</tbody></table><p class="fine">Aid counts healing and shields granted. DPS is averaged across the full fight.'+(sea?' The sea took '+sea+' of the health lost.':'')+'</p>'+team.map(combatDetails).join('');
}
function lessonResult(reverse) {
  const r = G.report, front = reverse ? 'Ifrit' : 'Girtablilu';
  const other = comparison && comparison.front !== front ? comparison : null;
  const dealt = r.team.find(u => u.cid === 'ifrit')?.dealt || 0;
  modal('<h2>' + r.result + ' · ' + front + ' in front</h2><p>' +
    (reverse ? 'Ifrit came into reach early. Put your guardian between him and the enemy to buy time for his spell.' :
    'Girtablilu met the first attack. From the back row Ifrit could keep casting.') + '</p>' +
    (other ? '<p class="compare">Ifrit dealt <b>' + dealt + '</b> damage this time, compared with <b>' + other.dealt +
    '</b> with ' + other.front + ' in front. Only the formation changed.</p>' : '') +
    tableOf(r) + '<div class="row"><button class="btn ' + (other ? '' : 'pri') + '" data-swap>Try ' +
    (reverse ? 'Girtablilu' : 'Ifrit') + ' in front</button><a class="btn ' + (other ? 'pri' : '') +
    '" href="agora.html?mode=quick">Quick match</a><a class="btn" href="../../index.html">Menu</a></div>', false);
  comparison = {front, dealt};
  $('box').onclick = e => { if (e.target.closest('[data-swap]')) lesson(!reverse); };
}
function recap(at=0,back=null) {
  const recent=[G.report,...(G.olderReports||[])], r=recent[at];
  if (!r) return;
  const opponent=r.opponent===null?(G.descent?'':'Wild creatures'):G.players[r.opponent]?.name;
  const select=recent.length>1?'<select aria-label="Select battle" data-round>'+
    recent.map((entry,i)=>`<option value="${i}" ${i===at?'selected':''}>${esc(entry.label)} · ${esc(entry.result)}</option>`).join('')+'</select>':'';
  modal('<div class="browse">'+select+'<button class="btn" data-done>'+(!back&&G.over?'Results':'Back')+'</button></div>'+
    '<h2>'+esc(r.label)+' · '+esc(r.result)+'</h2><p>'+(opponent?esc(opponent)+' · ':'')+(G.descent?(r.loss?'A lamp went out.':'No lamp lost.'):r.loss?r.loss+' health lost.':'No health lost.')+
    '</p>'+(!back&&isNocturne()&&G.history?.length?'<button class="btn rank-compare" data-story>Match chronicle (C)</button>':'')+tableOf(r),false);
  const selector=$('box').querySelector('[data-round]');
  if(selector)selector.onchange=e=>recap(+e.target.value,back);
  $('box').onclick = e => {
    if(e.target.closest('[data-story]'))return showChronicle({at:Math.max(0,G.history.length-1-at)});
    if(!e.target.closest('[data-done]'))return;
    if(back)return back();
    if(G.over)gameOver(true);else close();
  };
}
function advice(p) {
  if (sel?.type === 'wall') return 'Tap a lit square to lay the wall. It stays where you put it.';
  if (sel?.type === 'item' || sel?.type === 'relic') return 'Choose a creature to equip it. Tap the item again to cancel.';
  if (sel) {
    const u = [...p.board, ...p.bench].find(x => x.uid === sel.uid);
    const d = byId[u.cid];
    return d.name + ' · ' + (d.range === 1 ? 'Try the front row.' : d.range > 2 ? 'Keep behind your front line.' : 'Try a middle row.') + ' Tap a tile or use arrows and Enter.';
  }
  if (R.roundAt(G).kind === 'carousel') return 'No fight this round. Finish shopping, then advance.';
  if (!p.board.length && p.bench.length) return 'Drag ' + byId[p.bench[0].cid].name + ' onto the board, or tap Fill to place your reserves.';
  if (!p.board.length) return 'Recruit a creature from the shop before you fight.';
  if (p.bench.length && R.places(p) < p.lvl && p.bench.some(u => !byId[u.cid].dragon || (p.lvl - R.places(p) >= 2 && !p.board.some(x => byId[x.cid].dragon)))) return 'Space on the board. Field another creature from your bench.';
  if (p.shop.some(cid => cid && p.gold >= R.priceOf(G,cid) && [...p.bench,...p.board].filter(u => u.cid === cid && u.star === 1).length >= 2)) return 'A third copy is in the shop. Recruit it to upgrade immediately.';
  const forge = bestForge(p);
  if (forge) return byId[forge.u.cid].name + ' can forge ' + itemName(forge.id) + '. Tap a gold item to do it.';
  if (G.round <= 3 && p.tray.length) return 'Tap an item to see who wants it. Fight when ready.';
  if (G.descent) return p.gold ? `${cost(p.gold)} left. Any card costs one, a dragon two.` : D.veiled(G) ? 'Nobody can say who is below. Fight when ready.' : `Below: ${groupName()}. Tap Below to see how they stand.`;
  if (p.lock) return 'Shop locked. These offers will stay for the next round.';
  if (G.report?.loss) return 'Lost ' + G.report.loss + ' health. Check the recap before moving your front line.';
  return 'Ready when you are. Three matching creatures combine into a stronger one.';
}
function planning() {
  const p = R.you(G);
  let hint = advice(p);
  const tools = $('tools');
  tools.innerHTML = '<button class="btn" data-fill>Fill</button><button class="btn" data-undo ' +
    (previous.length ? '' : 'disabled') + '>Undo</button>' + (G.report ? '<button class="btn" data-report><span class="outcome">' + G.report.result + ' ·&nbsp;</span>Recap</button>' : '') +
    '<button class="btn" data-scout>' + (G.descent ? 'Relics' : 'Rivals') + '</button><button class="btn" data-bonds aria-haspopup="dialog">Traits</button>' +
    (planReady() && !fixedCamera() ? '<button class="btn" id="planningView" type="button" data-camera-view aria-label="Change camera view, currently '+cameraViewLabel()+'" title="Change view · '+cameraViewLabel()+'">View</button>' : '');
  if (G.setup.lesson) {
    const ready = lessonReady();
    const reverse = ready && p.board.some(u => u.cid === 'ifrit' && u.r === HALF);
    hint = ready ? (reverse ? 'Ifrit leads. Fight to see how long he can cast under pressure.' :
      'Girtablilu guards the front. Fight, then try reversing the rows.') :
      'Recruit Ifrit for 2 gold. He will join Girtablilu, your guardian.';
    tools.innerHTML = ready ? '<button class="btn" data-switch>Swap rows</button>' : '<span>Step 1 of 2 · Recruit</span>';
    for (const el of $('shop').querySelectorAll('button')) {
      el.disabled = ready || p.shop[+el.dataset.i] !== 'ifrit';
      el.classList.toggle('target', !el.disabled);
    }
    $('shopbar').querySelector('[data-a=fight]').disabled = !ready;
  }
  if (R.openingCounsel(G) && !sel) hint = 'Choose your adviser and recruit from the shop.';
  $('advice').textContent = inspecting ? 'Choose a shop card to read its abilities before buying.' : hint;
  $('inspect').hidden = !!G.setup.lesson;
  $('inspect').textContent=inspecting?'Done':'Inspect';
  $('inspect').title=isNocturne()?'Read a shop, bench or board champion':'Read a shop offer';
  $('inspect').setAttribute('aria-pressed', String(inspecting));
  for (const tok of $('bench').querySelectorAll('.u')) {
    const u = p.bench.find(x => x.uid === +tok.dataset.uid);
    tok.tabIndex = 0; tok.setAttribute('role','button'); tok.setAttribute('aria-label', byId[u.cid].name + ', bench, ' + u.star + ' star');
  }
  if (G.setup.lesson) return;
  const fill = tools.querySelector('[data-fill]');
  fill.disabled = !p.bench.some(u=>canField(G,u));
  fill.title = 'Fill empty places, keeping your current formation';
}
$('tools').onclick = e => {
  if (!G || busy) return;
  const b = e.target.closest('button'); if (!b) return;
  if (b.hasAttribute('data-camera-view')) {
    if (drag) return;
    sel = null; inspecting=false; cursor = null; cycleCameraView(); render();
    $('planningView')?.focus(); return;
  }
  if (b.hasAttribute('data-undo')) undo();
  if (b.hasAttribute('data-fill')) { change(() => R.autoPlace(G)); sel = null; render(); }
  if (b.hasAttribute('data-report')) recap();
  if (b.hasAttribute('data-switch')) arrangeLesson(R.you(G).board.some(u => u.cid === 'ifrit' && u.r !== HALF));
  if (b.hasAttribute('data-bonds')) return teamSheet();
  if (b.hasAttribute('data-scout')) return G.descent ? strangeSheet() : standings();
};
// A press on one of your champions picks it up, whatever the camera view; anywhere else on the court may turn the view.
setGrabTest(e => { if (!G || busy || locked() || e.pointerType === 'mouse' && e.button !== 0) return false;
  if (e.target.closest('.u')) return true;
  const pos = courtHit(e.target) && pick3d(e.clientX, e.clientY);
  return !!(pos && pos.zone === 'board' && R.you(G).board.some(u => u.c === pos.c && u.r === pos.r)); });
// Pointer capture keeps a drag alive across the bench / canvas boundary.
let drag = null, suppress = false;
const locked = () => !$('restoreHud').hidden || !G || busy || G.setup.lesson || $('modal').classList.contains('show') || T?.busy();
$('game').addEventListener('pointerdown', e => {
  if (!e.isPrimary && drag) { drag.el?.remove(); document.body.classList.remove('carrying'); drag = null; sel = null; render(); return; } // a pinch: zoom, not a drag
  if (locked() || !e.isPrimary || e.button !== 0) return;
  const trayItem = e.target.closest('#tray [data-i]');
  if (trayItem) { drag = {item: +trayItem.dataset.i, x: e.clientX, y: e.clientY}; return; }
  if (!e.target.closest('#floor,#bench')) return;
  if (e.target.closest('[data-camera-action]')) return;
  const pos = courtHit(e.target) && pick3d(e.clientX,e.clientY);
  const uid = +(e.target.closest('.u')?.dataset.uid || 0) || (pos && R.you(G).board.find(u => u.c === pos.c && u.r === pos.r)?.uid);
  if (uid && !(isNocturne() && inspecting) && (!sel || sel.type === 'unit')) drag = {uid, x:e.clientX, y:e.clientY,
    scrollBench: e.pointerType === 'touch' && !!e.target.closest('#bench') && $('bench').scrollWidth > $('bench').clientWidth + 1};
});
$('game').addEventListener('dragstart', e => e.preventDefault());
window.addEventListener('pointermove', e => {
  if (!e.isPrimary) return;
  if (!drag) {
    if (sel?.type==='unit' && !locked()) previewTile(tileAt(e.target,e.clientX,e.clientY));
    return;
  }
  if (!drag.el && Math.hypot(e.clientX-drag.x,e.clientY-drag.y) > 8) {
    if (locked()) { drag = null; return; }
    // A sideways swipe browses the reserve rail; lift vertically to drag a
    // creature to the board. Do not capture a native horizontal scroll.
    if (drag.scrollBench && Math.abs(e.clientX-drag.x) > Math.abs(e.clientY-drag.y) * 1.15) { drag = null; return; }
    if (drag.item != null) { // an item lifted off the tray: the court lights who can take it
      const it = R.you(G).tray[drag.item]; if (!it) { drag = null; return; }
      sel = {type:'item', idx:drag.item}; hideTip(); drawFloor(); drawBench();
      drag.el = document.createElement('div'); drag.el.className = 'carried carried-item'; drag.el.innerHTML = icon(it); document.body.append(drag.el);
      $('game').setPointerCapture(e.pointerId);
      drag.el.style.transform = 'translate(' + (e.clientX-28) + 'px,' + (e.clientY-55) + 'px)';
      return;
    }
    sel = {type:'unit',uid:drag.uid}; drawFloor();
    const u = [...R.you(G).board,...R.you(G).bench].find(u => u.uid === drag.uid);
    drag.el = document.createElement('div'); drag.el.className = 'carried'; drag.el.innerHTML = disc(u.cid,u.star); document.body.append(drag.el);
    $('shop').dataset.sell = 'Drop here to sell · +' + R.sellValue(G,u) + ' gold'; document.body.classList.add('carrying');
    $('game').setPointerCapture(e.pointerId);
  }
  if (drag.el && drag.item != null) { drag.el.style.transform = 'translate(' + (e.clientX-28) + 'px,' + (e.clientY-55) + 'px)'; return; }
  if (drag.el) { const over = document.elementFromPoint(e.clientX,e.clientY); previewTile(tileAt(over,e.clientX,e.clientY)); $('shop').classList.toggle('sell-over', !!over?.closest('#shop')); }
  if (drag.el) drag.el.style.transform = 'translate(' + (e.clientX-28) + 'px,' + (e.clientY-55) + 'px)';
});
function endDrag(e) {
  if (!e.isPrimary) return;
  const d = drag; drag = null; if (!d?.el) return;
  d.el.remove(); suppress = true; setTimeout(() => { suppress = false; }, 0);
  document.body.classList.remove('carrying'); $('shop').classList.remove('sell-over');
  if (locked()) return;
  if (d.item != null) { // dropped an item: onto a champion equips it, anywhere else puts it back
    const el = e.type === 'pointerup' && document.elementFromPoint(e.clientX,e.clientY), me = R.you(G);
    const pos = el && courtHit(el) && pick3d(e.clientX,e.clientY);
    const uid = +(el?.closest?.('.u')?.dataset.uid || 0) || (pos && me.board.find(u => u.c === pos.c && u.r === pos.r)?.uid);
    if (uid) return equipNow(uid, d.item);
    sel = null; render(); return;
  }
  if (e.type === 'pointerup') {
    const el = document.elementFromPoint(e.clientX,e.clientY);
    if (el?.closest('#shop')) { unitAction('sell', d.uid); return; }
    if (el?.closest('#bench')) change(() => R.toBench(G,d.uid));
    else if (el?.closest('#floor')) {
      const t = pick3d(e.clientX,e.clientY) || el.closest('.cell')?.dataset ||
        R.you(G).board.find(u => u.uid === +el.closest('.u')?.dataset.uid);
      if (t && +t.r >= R.frontRow(G) && (!t.zone || t.zone === 'board')) return placeAt(d.uid,+t.c,+t.r);
    }
  }
  sel = null; render();
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);
$('game').addEventListener('click', e => {
  if (suppress || busy || (G?.setup.lesson && e.target.closest('#floor,#bench,#tray,#sel'))) {
    e.preventDefault(); e.stopPropagation();
  }
},true);
document.addEventListener('keydown', e => {
  if(document.getElementById('rankStage')?.open)return;
  if(e.key.toLowerCase()==='c'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!drag&&!locked()&&
      isNocturne()&&G.history?.length&&!e.target.matches('input,textarea,select')){e.preventDefault();return showChronicle()}
  if(e.key.toLowerCase()==='s'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!drag&&!locked()&&
      isNocturne()&&planReady()&&!e.target.matches('input,textarea,select')){e.preventDefault();return compareRanks()}
  if(e.key==='Escape' && reading!=null){dismissReadout();e.preventDefault();return;}
  if(e.key.toLowerCase()==='e'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!drag&&!locked()&&
      sel?.type==='unit'&&!e.target.matches('input,textarea,select')){e.preventDefault();return unitAction('sell',sel.uid);}
  if(e.key.toLowerCase()==='t'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!drag&&!locked()&&
      isNocturne()&&!e.target.matches('input,textarea,select')){e.preventDefault();return teamSheet();}
  if(e.key.toLowerCase()==='a'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!drag&&!locked()&&
      isNocturne()&&!e.target.matches('input,textarea,select')){e.preventDefault();return armoury();}
  const toggleHud = e.key.toLowerCase() === 'h' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.repeat;
  if(!drag && !G?.setup.lesson && !T?.busy() && !sel && !$('modal').classList.contains('show') &&
    (e.key!=='Escape'||$('restoreHud').hidden) && cameraKey(e)){
    dismissReadout();e.preventDefault();return;
  }
  if (!$('restoreHud').hidden) {
    if (e.key === 'Escape' || toggleHud) { e.preventDefault(); bareCourt(false); }
    return;
  }
  if ($('modal').classList.contains('show') && e.target.matches('input,textarea,select') && e.key!=='Escape')return;
  if (toggleHud && isNocturne() && $('arena3d').classList.contains('on') && !document.querySelector('dialog[open]')) {
    e.preventDefault(); bareCourt(true); return;
  }
  if(e.key==='Escape' && $('modal').classList.contains('show')) { const out=$('box').querySelector('[data-done]')||$('box').querySelector('[data-a=close]'); if(out){ out.click(); return; } }
  if (locked() || e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.target.matches('input,textarea,select')) return;
  if (toggleHud && isNocturne() && planReady() && !$('expand').hidden && !drag) {
    e.preventDefault(); bareCourt(true); return;
  }
  if (e.key === 'Escape' && shutLog()) return;
  if (e.key === 'Escape') { returnToBoard(); sel = null; inspecting = false; render(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('#bench .u,#bench .slot.drop')) {e.preventDefault();return e.target.click()}
  if(!cameraLooking() && sel?.type==='unit' && !e.target.closest('button,summary,a')) {
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
    if(dir) {
      e.preventDefault();
      const at=cursor || R.you(G).board.find(x=>x.uid===sel.uid) || {c:3,r:R.frontRow(G)};
      previewTile({c:Math.max(0,Math.min(COLS-1,at.c+dir[0])),r:Math.max(R.frontRow(G),Math.min(ROWS-1,at.r+dir[1]))});
      return;
    }
    if(cursor && e.key==='Enter'){e.preventDefault(); return placeAt(sel.uid,cursor.c,cursor.r)}
  }
  if (e.key.toLowerCase() === 'z') undo();
  if (e.key.toLowerCase() === 'd') $('shopbar').querySelector('[data-a=roll]').click();
  if (e.key.toLowerCase() === 'f') $('shopbar').querySelector('[data-a=xp]').click();
});

// ------------------------------------------------------------------ Socrates the coach (coach.js)
// His moves go through the same functions a tap does. `run` makes the move in the rules; false means it was refused.
const hands = {game: () => G, busy: () => busy, toast,
  act(m, run) {
    sel = null; inspecting = false; let ok;
    switch (m.do) {
      case 'fight': return fight();
      case 'buy': recruit(m.slot, m.cid); return R.you(G).shop[m.slot] !== m.cid;
      case 'sell': ok = [...R.you(G).bench]; unitAction('sell', m.uid); return ok.length > R.you(G).bench.length;
      case 'roll': ok = run(); if (ok) previous = []; sfx(pick3('whoosh'), .4); break; // final, like the button
      case 'answer': {
        const senate = m.kind === 'senate'; ok = R.openingCounsel(G) ? change(run) : run();
        if (senate) { const g = G.log.at(-1); if (g) toast(g.s, 3500); render(); }
        next(); return ok;
      }
      default: ok = change(run); if (ok) sfx(m.do === 'xp' ? 'levelup' : m.do === 'stand' ? pick3('thud') : 'coin', .35);
    }
    render(); if (m.do === 'lay') tellBuilt();
    return ok;
  }};
if (!auto && !previewOnly && !window.agoraWatch) coach = openCoach(hands, Q.get('coach'));
window.agoraWatch?.({...hands, fight, render, next, close, setSpeed: n => { speed = n; }}); // "watch me play" (watch-inside.js)

// ------------------------------------------------------------------ start
// a creature's joke entry is fetched when its myth is first opened (toggle doesn't bubble, so it is caught on the way down)
addEventListener('toggle', e => { const box = e.target.open && e.target.querySelector?.('[data-waffle]'); if (box && !box.firstChild) fillWaffle(box, box.dataset.waffle); }, true);
// the match log is a plain <details>: Escape or a tap anywhere else folds it away again
function shutLog() { const d = document.querySelector('#game .logbox[open]'); if (d) d.open = false; return !!d; }
addEventListener('pointerdown', e => { if (!e.target.closest('.logbox')) shutLog(); }, true);
window.agoraMusicToggle = () => toggleMusic(); // the tiny corner button (music-chip.js)
const qm = Q.get('mode'), ql = Q.get('layers'), qr = Q.get('region');
if (qm === 'lesson') lesson();
else if (qm === 'sundering') begin({layers:['scholarly'],region:'mideast',quick:true,prototypeGame:true,sundering:true,
  seed:/^\d{1,9}$/.test(Q.get('seed')) ? Number(Q.get('seed')) : undefined});
// Saga (js/saga-progress.js), reached from saga.html. Encounter 1: Water, on The Sundering.
else if (qm === 'saga') begin({layers:['scholarly','water'],region:'mideast',quick:true,saga:true,sundering:true,
  seed:/^\d{1,9}$/.test(Q.get('seed')) ? Number(Q.get('seed')) : undefined});
// Encounters 2 to 5, the finale, and Africa's (7 on), each opened by winning the one before. What each one teaches, and where, is in saga-progress.js.
// The bosses (boss.js) open the same way, once their region is walked.
else if (/^(saga([2-9]|1[0-2])|boss-\w+)$/.test(qm) && [...Saga.ENCOUNTERS, ...Saga.BOSSES].some(e => e.mode === qm)) {
  const here = [...Saga.ENCOUNTERS, ...Saga.BOSSES].find(e => e.mode === qm);
  // ?champion=peri&stars=4 tries a carried champion out: nothing is saved. &wait=1 makes it earn its entrance.
  const trial = RIGGED.has(Q.get('champion')) ? {cid: Q.get('champion'), star: Math.max(1, Math.min(4, Math.floor(Q.get('stars')) || 3)), scars: 1, by: Q.get('by') || 'ibnsina', now: Q.get('wait') !== '1'} : undefined;
  if (!previewOnly && !auto && !trial && !Saga.playable(here.n)) location.replace(sagaMap(here));
  else begin({layers:here.layers,region:Saga.regionOf(here),quick:true,saga:true,sagaMap:here.n,trial,
    seed:/^\d{1,9}$/.test(Q.get('seed')) ? Number(Q.get('seed')) : undefined});
}
else if (PREVIEW_ARENAS[qm]) begin({layers: ql != null ? ql.split(',').filter(x => L.LAYER[x]) : [], region: 'mideast', quick: true, previewArena: qm,
  seed: /^\d{1,9}$/.test(Q.get('seed')) ? Number(Q.get('seed')) : undefined});
// The Shallows: the arena, champions, layers, relics and wonders picked on shallows.html, carried in the address.
else if (qm === 'shallows') begin({...matchOptions(location.search),
  seed:/^\d{1,9}$/.test(Q.get('seed')) ? Number(Q.get('seed')) : undefined});
else if (qm === 'descent') begin({...matchOptions(location.search), layers: ['scholarly'], quick: false, descent: true,
  seed:/^\d{1,9}$/.test(Q.get('seed')) ? Number(Q.get('seed')) : undefined});
else if (qm === 'prototype') begin({layers:['scholarly'],region:'mideast',quick:true,prototypeGame:true,
  seed:/^\d{1,9}$/.test(Q.get('seed')) ? Number(Q.get('seed')) : undefined});
else if (qm === 'quick' || qm === 'practice') begin({layers: [], region: 'mideast', quick: qm === 'quick', relaxed: qm === 'practice'});
else if (qm === 'resume') {
  const resume = saved();
  if (resume) begin({resume});
  else begin({layers:['scholarly'],region:'mideast',quick:true,prototypeGame:true}); // old Continue links
} else if (qm || ql) {
  const p = L.PRESETS.find(p => p.id === qm);
  if (p && p.page === 'parliament') location.replace('../../parliament.html');
  else {
    const go = () => begin({layers: ql != null ? ql.split(',').filter(x => L.LAYER[x]) : p ? p.layers : setup.layers, region: R.REGIONS.includes(qr) ? qr : setup.region, seed: Q.get('seed') ? +Q.get('seed') : undefined});
    go();
  }
} else location.replace('../../index.html'); // the old setup screen is gone (Will, Dec 18): every way out lands on the Agora menu
