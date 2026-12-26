// =====================================================================
// AGORA · WATCH ME PLAY — the show. It opens the game in a frame, one encounter at a time, and plays real matches in it.
// Every match was won by the real rules (tools/watch-record.mjs) and its moves written down in watch-runs.json. Here they are
// made again through the same doors a player's taps go through; rounds between the good ones are played with the lights down.
// watch-inside.js keeps it all away from the player's saves. The camera only ever turns its lens: Saga's arenas are film sets.
//   watch.html?style=persia   one keeper through the Middle East, champion in hand. Also mesopotamia, nile, south
//              style=marathon persia, then on into Africa      style=finals   the last fight of each match
//              style=giants   Tiamat, then Apep                style=places   every arena, slowly
//   &chapter=3 one encounter alone   &tv=1 inside the channel   &quick=8 for checks
// =====================================================================
import {encounter} from '../saga-progress.js';
import {cardCatalogue} from '../portraits.js';
import {byId} from '../../../js/data.js';
import {itemName} from '../../../js/items.js';
import {icon} from './equipment.js';
import * as L from './layers.js';

const Q = new URLSearchParams(location.search), $ = s => document.querySelector(s), QUICK = Math.max(1, +Q.get('quick') || 1);
const framed = window.parent !== window, TV = Q.get('tv') === '1' && framed;
const HOMES = [...new Set(['https://woeman.github.io', location.origin])];
const tell = m => { if (framed) for (const to of HOMES) try { window.parent.postMessage({app: 'watch', ...m}, to); } catch { /* not that origin */ } };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ------------------------------------------------------------------ the clock: everything here waits by it, so pause is a pause
let paused = false; const waking = [];
const nap = ms => new Promise(done => setTimeout(done, ms));
async function wait(ms) { let left = ms / QUICK; while (left > 0 || paused) { const t = performance.now(); await nap(Math.min(60, Math.max(8, left))); if (!paused) left -= performance.now() - t; } }
async function until(ok, most) { let t = 0; while (!ok()) { if (t > most) return false; await nap(60); if (!paused) t += 60; } return true; }
function pause(on) { if (paused === on) return; paused = on; document.body.classList.toggle('held', on); if (!on) waking.splice(0).forEach(f => f()); }
addEventListener('message', e => { if (HOMES.includes(e.origin) && e.data?.app === 'watch') { if (e.data.do === 'pause') pause(true); if (e.data.do === 'play') pause(false); } });

// ------------------------------------------------------------------ what is on
const saga = await fetch(new URL('watch-runs.json', import.meta.url)).then(r => r.json());
const run = (id, how) => (saga[id] || []).map(m => ({m, how}));
const some = (id, ns, how) => run(id, how).filter(c => ns.includes(c.m.n));
const weave = (a, b) => a.flatMap((x, i) => [x, b[i]]).filter(Boolean);
const STYLES = {
  persia: () => run('persia', 'match'), mesopotamia: () => run('mesopotamia', 'match'), nile: () => run('nile', 'match'), south: () => run('south', 'match'),
  marathon: () => [...run('persia', 'match'), ...run('nile', 'match')],
  finals: () => weave(run('mesopotamia', 'final').filter((c, i) => i % 2), run('persia', 'final').filter((c, i) => i % 2 === 0)).concat(run('nile', 'final').slice(0, 4)),
  giants: () => [...some('persia', [101], 'match'), ...some('nile', [102], 'match')],
  places: () => [...run('mesopotamia', 'place'), ...run('nile', 'place')].filter(c => c.m.n !== 6 && c.m.n !== 12),
};
const pickStyle = () => { // a different one each visit, remembered for this tab only
  const ids = Object.keys(STYLES).filter(k => STYLES[k]().length); let at = 0;
  try { at = (+sessionStorage.getItem('agora-watch-last') || 0) % ids.length; sessionStorage.setItem('agora-watch-last', at + 1); } catch { at = Math.floor(Math.random() * ids.length); }
  return ids[at];
};
const style = STYLES[Q.get('style')] ? Q.get('style') : pickStyle();
let show = STYLES[style](); const only = +Q.get('chapter'); if (only && show[only - 1]) show = [show[only - 1]];
const LONG = {match: m => m.secs + 9, final: () => 52, place: () => 34};
const seconds = show.reduce((n, c) => n + LONG[c.how](c.m), 0);

// The Saga is still behind its password: outside the channel, only someone who has it may watch.
if (!TV) {
  let open = false; try { open = localStorage.getItem('agora-saga-open') === '1' || sessionStorage.getItem('agora-saga-open') === '1'; } catch { /* storage off */ }
  if (!open && !framed) location.replace('../../index.html?saga=locked');
}
const leave = () => { if (!TV && !framed) location.href = '../../index.html'; };
for (const e of ['pointerdown', 'keydown', 'touchstart']) addEventListener(e, leave);
if (!TV) (function pads() { try { if ([...navigator.getGamepads()].some(p => p?.buttons.some(b => b.pressed))) leave(); } catch { return; } setTimeout(pads, 300); })();

// ------------------------------------------------------------------ words and pictures
const art = (cid, star = 1) => { const c = cardCatalogue[cid]; return c ? '../../' + (c[Math.min(c.length, Math.max(1, Math.min(3, star))) - 1]).file : ''; };
const FILM = {2: 'drowned-shrine', 3: 'buried-treasury', 4: 'sun-court', 5: 'ishtar-gate', 6: 'ishtar-gate', 7: 'black-land', 8: 'salt-road', 9: 'last-pool', 10: 'house-of-stone', 11: 'sealed-door', 12: 'horizon-5', 102: 'horizon-3'};
const plateOf = n => FILM[n] ? `../saga/film/${FILM[n]}-desk.webp` : '../art/sundering-gate.jpg';
const loaded = src => new Promise(done => { const i = new Image(); i.onload = () => (i.decode?.() || Promise.resolve()).then(done, done); i.onerror = done; i.src = src; });
let capT = 0, cardT = 0;
const say = (s, ms = 2600) => { const el = $('#cap'), mine = ++capT; el.querySelector('b').textContent = s; el.classList.add('on'); wait(ms).then(() => mine === capT && el.classList.remove('on')); };
const hush = () => { capT++; cardT++; for (const s of ['#cap', '#card', '#sage']) $(s).classList.remove('on'); };
function card(pic, title, line, kind, ms) {
  const el = $('#card'), mine = ++cardT; capT++; $('#cap').classList.remove('on');
  el.className = kind; void el.offsetWidth; el.querySelector('.pic').innerHTML = pic; el.querySelector('b').textContent = title; el.querySelector('i').textContent = line;
  el.classList.add('on'); wait(ms).then(() => mine === cardT && el.classList.remove('on'));
}
const creature = (cid, star, kind, ms) => card(`<img src="${art(cid, star)}" alt="">`, byId[cid].name, '★'.repeat(star), kind, ms);
const fade = async on => { $('#fade').classList.toggle('on', on); await wait(on ? 600 : 350); };

// ------------------------------------------------------------------ the game's own page, in a frame
let G, W, B, hands, R, brain, depth = 0, resumed = 0;
let arrive;
window.agoraShow = {
  memory: () => ({'agora-bestiary-music-v1': 'off', 'agora-saga-open': '1', 'agora-saga': JSON.stringify(depth), ...QUICK > 1 && {'agora-quality': 'low'}}),
  paused: () => paused, onresume: f => { const again = () => { f(); waking.push(again); }; waking.push(again); }, touched: leave,
  enter: (win, h) => arrive?.(win, h),
};
async function open(m) {
  const e = encounter(m.n), from = {}; if (m.carry) from[m.n > 100 ? (m.n === 101 ? 6 : 12) : m.n - 1] = m.carry;
  depth = {won: Array.from({length: 12}, (_, i) => i + 1), from, told: []}; // what the game reads as "how far you are": enough to open this door
  const el = document.createElement('iframe'); el.setAttribute('allow', 'autoplay'); el.tabIndex = -1;
  const here = new Promise((done, fail) => { arrive = (win, h) => done([win, h]); setTimeout(() => fail(Error('the game did not open')), 90000); });
  el.src = `agora.html?mode=${e.mode}&seed=${m.seed}&tut=0&story=0`; $('#stage').replaceChildren(el);
  [W, hands] = await here;
  [brain, R] = await Promise.all(['coach-brain', 'rules'].map(f => W.eval(`import('${new URL(f + '.js', import.meta.url)}')`)));
  if (!await until(() => hands.game() && W.__b3?.arena && W.__b3.home && !hands.busy(), 80000)) throw Error('no 3D floor');
  G = hands.game(); B = W.__b3; G.opened = true; lens();
}
function shut() {
  const el = $('#stage iframe'); if (!el) return;
  waking.length = 0; try { W.__b3?.R?.dispose?.(); W.__b3?.R?.forceContextLoss?.(); } catch { /* already gone */ }
  el.src = 'about:blank'; el.remove(); W = B = G = hands = R = brain = null;
}

// ------------------------------------------------------------------ the lens: it only crops and enlarges the arena's one camera, so no film set is torn
const at = {z: 1, x: .5, y: .5, vz: 0, vx: 0, vy: 0}; let shot = {kind: 'wide'}, shotAt = 0;
const look = (kind, more = {}) => { shot = {kind, slow: 1.1, ...more}; shotAt = performance.now(); W?.document.documentElement.classList.toggle('planning-shot', kind !== 'battle'); };
function lens() {
  const b = B, tick = b.onTick, frame = b.frame, v = b.home.clone();
  Object.assign(at, {z: 1, x: .5, y: .5, vz: 0, vx: 0, vy: 0});
  const seen = (f, up = .55) => { v.copy(f.g.position); v.y += up * (f.size || 1); v.project(b.C); return [(v.x + 1) / 2, (1 - v.y) / 2]; };
  const around = (figs, low, high, padX, padY) => {
    if (!figs.length) return [1, .5, .5]; const p = figs.flatMap(f => [seen(f, 0), seen(f, 1.3)]), xs = p.map(q => q[0]), ys = p.map(q => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return [clamp(1 / Math.max(x1 - x0 + padX, y1 - y0 + padY), low, high), (x0 + x1) / 2, (y0 + y1) / 2];
  };
  function aim() {
    const T = (performance.now() - shotAt) / 1000, all = [...b.figs.values()].filter(f => f.g.visible), mine = all.filter(f => String(f.key).startsWith('my'));
    if (b.finishers?.on || b.finishers?.covers) return [1, .5, .5, .25];
    switch (shot.kind) {
      case 'unit': { const f = b.figs.get('my' + shot.uid) || mine.find(f => f.cid === shot.cid); if (f) { const [x, y] = seen(f, .75); return [(shot.z || 2.1) + .035 * T, x, y, shot.slow]; } return [...around(mine, 1.15, 1.7, .34, .34), shot.slow]; }
      case 'team': { const [z, x, y] = around(mine, 1.12, 1.75, .3, .36); return [z + .012 * T, x, y, shot.slow]; }
      case 'battle': { const up = all.filter(f => f.unit?.alive); const [z, x, y] = around(up, 1.08, up.length < 4 ? 2.05 : 1.75, .24, .3); return [z, x, y, shot.slow]; }
      case 'roam': { const s = T * .11 + (shot.from || 0); return [1.42 + .3 * Math.sin(s * 1.3 - 1.2), .5 + .27 * Math.sin(s), .43 + .15 * Math.sin(s * 1.7 + .8), 2.4]; }
      default: return [1.015 + .006 * Math.min(12, T), .5, .5, 1.6];
    }
  }
  const spring = (k, vk, to, slow, dt) => { const w = 2 / slow, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = at[k] - to, t = (at[vk] + w * d) * dt; at[vk] = (at[vk] - w * t) * e; at[k] = to + (d + t) * e; };
  let last = performance.now();
  b.onTick = dt => {
    b.C.clearViewOffset?.(); tick?.call(b, dt); b.C.updateMatrixWorld();
    const now = performance.now(), d = Math.min(.1, (now - last) / 1000) * QUICK; last = now;
    if (b.finishers?.covers) Object.assign(at, {z: 1, x: .5, y: .5, vz: 0, vx: 0, vy: 0});
    const [z, x, y, slow] = aim(); spring('z', 'vz', z, slow, d); spring('x', 'vx', x, slow, d); spring('y', 'vy', y, slow, d);
    const zoom = Math.max(1, at.z), H = 1000, w = H * b.C.aspect, half = .5 / zoom;
    if (zoom > 1.0005) b.C.setViewOffset?.(w, H, (clamp(at.x, half, 1 - half) - half) * w, (clamp(at.y, half, 1 - half) - half) * H, w / zoom, H / zoom);
  };
  b.frame = function () { frame.call(b); if (b.C.view?.enabled) b.C.clearViewOffset(); };
}

// ------------------------------------------------------------------ playing
let memo;
const own = () => [...R.you(G).board, ...R.you(G).bench];
function dark(m) { // a move or a fight nobody sees
  if (m.do === 'fight' || m.do === 'rest') { if (R.startFight(G)) R.finishFight(G); G.built = []; G.refund = 0; return; }
  if (!brain.perform(G, memo, m)) throw Error('the match went another way');
}
const PICKS = {blessing: 'BLESSING_BY', relic: 'RELIC_BY', bargain: 'RELIC_BY', statesman: 'STATESMAN_BY'};
// one move, with what there is to see of it. Returns how long to look, in seconds.
function light(m, k) {
  const was = new Map(own().map(u => [u.uid, u.star])), ms = s => s * 1000 * k;
  if (m.do === 'rest') { hands.fight(); return .5; }
  if (hands.act(m, () => brain.perform(G, memo, m)) === false && m.do !== 'buy') throw Error('the match went another way');
  const up = own().find(u => u.star > (was.get(u.uid) || 1));
  if (up) { creature(up.cid, up.star, 'rise', ms(up.star > 2 ? 3.6 : 2.3)); look('unit', {uid: up.uid, cid: up.cid, z: up.star > 2 ? 2.5 : 2}); return up.star > 2 ? 3.7 : 2.4; }
  switch (m.do) {
    case 'buy': creature(m.cid, 1, byId[m.cid].dragon ? 'rise' : '', ms(byId[m.cid].dragon ? 3.2 : 1.5)); return byId[m.cid].dragon ? 3.2 : .95;
    case 'stand': look('team', {slow: .9}); return 1.7;
    case 'item': { const u = own().find(u => u.uid === m.uid), id = u?.items.at(-1); if (!id) return .2; card(icon(id), itemName(id), byId[u.cid].name, 'item', ms(2)); look('unit', {uid: u.uid, cid: u.cid, z: 1.9}); return 1.7; }
    case 'answer': {
      if (m.kind === 'counsel') { const c = L.COUNSEL_BY[m.choice]; $('#sage img').src = `../../art/counsel/${c.id}.webp`; $('#sage b').textContent = c.name; $('#sage').classList.add('on'); wait(ms(3.6)).then(() => $('#sage').classList.remove('on')); return 3.9; }
      if (m.kind === 'carousel' && m.cid) { creature(m.cid, 1, '', ms(1.8)); return 1.5; }
      if (m.kind === 'senate' && G.law) { say(R.lawName(G.law).name, ms(2.4)); return 2; }
      const x = PICKS[m.kind] && L[PICKS[m.kind]]?.[m.choice]; if (x) { say(x.name, ms(2.4)); return 2; }
      return .2;
    }
    case 'wall': case 'lay': case 'bury': return .7;
  }
  return .12;
}
const WEIGH = {buy: 1, item: 1.7, stand: 1.7, answer: 2.4};
async function turn(moves, most) {
  const k = Math.min(1, most / Math.max(1, moves.reduce((n, m) => n + (WEIGH[m.do] || .15), 0) * 1.25)); look('team');
  for (const m of moves) { const s = light(m, Math.max(.62, k)); G = hands.game(); await wait(Math.max(s * k, .1) * 1000); if (hands.busy()) await until(() => !hands.busy(), 30000); }
}
async function bout(last) {
  const label = R.label(G); hands.setSpeed(QUICK); look('battle', {slow: 1}); hands.fight();
  const F = G.fight, foe = F?.opp != null ? G.players[F.opp] : null, hp = R.you(G).hp;
  say(foe ? foe.name : 'Wild creatures', 2600); // the game holds a moment before the first blow
  let t = 0; while (hands.busy()) { await nap(100); if (!paused) t += .1 * QUICK; if (t > 24) hands.setSpeed(1.7 * QUICK); if (t > 150) throw Error('a fight that never ends: ' + label); }
  if (last || G.over) return;
  const lost = hp - R.you(G).hp; look('team');
  if (foe && foe.hp <= 0) say(foe.name + ' is out', 2000); else if (lost > 0) say(R.you(G).hp + ' health left', 2000);
  await wait(900);
}
const ready = most => until(() => [...B.figs.values()].filter(f => !f.dead).every(f => f.modelKey && B.models[f.modelKey]?.scene), most);
const coming = (m, i) => { const me = R.you(G); B.preload?.([...m.rounds[i].filter(x => x.do === 'buy').map(x => ({cid: x.cid, star: 1})), ...me.board.map(u => ({cid: u.cid, star: u.star}))]); };

async function chapter({m, how}, first) {
  const e = encounter(m.n), plate = $('#plate'), hero = plate.querySelector('.hero'), beast = m.n > 100 ? e.boss : m.carry?.cid || (how === 'match' ? m.leaves?.cid : '');
  await loaded(plateOf(m.n)); shut();
  const far = plate.querySelector('.far').cloneNode(); far.style.backgroundImage = `url("${plateOf(m.n)}")`; plate.querySelector('.far').replaceWith(far);
  hero.className = 'hero' + (beast && how !== 'place' ? ' has' : ''); if (beast) hero.src = art(beast, m.n > 100 ? 3 : m.carry?.star || 1);
  plate.querySelector('b').textContent = e.name; plate.querySelector('i').textContent = how === 'place' ? '' : m.carry && m.n < 100 ? byId[m.carry.cid].name + ' travels on' : e.line;
  plate.classList.add('on'); $('#fade').classList.remove('on');
  if (first) tell({event: 'ready', game: 'agora', style, seconds});
  tell({event: 'chapter', title: e.name});
  const read = wait(6200); await open(m);
  memo = brain.newMemo(); const shows = how === 'match' ? m.show : [m.rounds.length - 1]; let i = 0;
  const skipTo = to => { for (; i < to; i++) { for (const x of m.rounds[i]) dark(x); if (i < to - 1) { G.entrances = []; dark({do: 'fight'}); G.entrances = []; } else { G.entrances = []; dark({do: 'fight'}); } } };
  let lit = false;
  for (const s of shows) {
    const gap = s > i;
    if (gap && lit) { hush(); await fade(true); }
    skipTo(s); if (gap) { hands.close(); hands.render(); }
    if (how === 'place') { for (const x of m.rounds[i]) dark(x); hands.close(); hands.render(); }
    coming(m, i); look(how === 'place' ? 'roam' : lit ? 'team' : 'wide', {from: m.n});
    if (!lit) { await read; await ready(30000); await nap(500); lit = true; plate.classList.remove('on'); $('#fade').classList.remove('on'); await wait(how === 'place' ? 24000 : 3600); if (how === 'place') return; }
    else { if (gap) { await ready(9000); await fade(false); } }
    if (R.you(G).entered === G.round && G.entrances?.length) { hands.next(); const u = R.you(G).board.find(R.isCarried) || own().find(R.isCarried); if (u) { creature(u.cid, u.star, 'rise', 3600); look('unit', {uid: u.uid, cid: u.cid, z: 2.2}); await wait(4000); } }
    await turn(m.rounds[i], how === 'final' ? 9 : 14); hush();
    await ready(6000); await bout(s === shows.at(-1)); i++;
    if (!G.over && G.players[0].hp !== m.hps[i - 1]) throw Error('the match went another way');
  }
  hush(); // it is won: whoever carried the day, close, and a last look round
  const star = own().filter(u => R.you(G).board.includes(u)).sort((a, b) => R.isCarried(b) - R.isCarried(a) || b.star * byId[b.cid].cost - a.star * byId[a.cid].cost)[0];
  await until(() => !hands.busy(), 9000); look('team', {slow: 1.4}); say(e.boss ? e.name + ' falls' : 'Won, with ' + R.you(G).hp + ' health left', 3000); await wait(3000);
  if (star) look('unit', {uid: star.uid, cid: star.cid, z: 2.3, slow: 1.8}); await wait(3800);
}

// ------------------------------------------------------------------ on air
let fine = 0; const trouble = [];
window.agoraWatchLog = {style, seconds, done: [], trouble};
for (const [k, c] of show.entries()) {
  try { await chapter(c, !k); fine++; agoraWatchLog.done.push(c.m.n); }
  catch (error) { console.warn('Watch:', error); trouble.push(c.m.n + ': ' + error.message); hush(); }
  if (k < show.length - 1) { hush(); await fade(true); }
}
if (fine) tell({event: 'ended'}); else tell({event: 'failed', reason: trouble[0] || 'nothing to show'});
agoraWatchLog.ended = true;
