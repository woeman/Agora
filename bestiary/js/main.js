// =====================================================================
// AGORA · BESTIARY — the session: mode picker, shop, bench, floor, rounds and the rival's armies.
// Rules of the fight live in sim.js; drawing lives in board.js.
// =====================================================================
import {bonds,bondButton,bondDetail} from './synergies.js';
import {MODES, KINDS, REALMS, ROLES, DRAGONKIN, TRAITS, CREATURES, byId, poolOf, shopPoolOf, dragonsOf, realmsOf, vellumLink, playable, hasTrait, traitsOf, placesOf, MAXLVL, START_LVL, XPNEED, LVL_ODDS} from './data.js';
import {makeEggs, hatched, goalOf, questsAfter, dragonSlot, DRAGON_LVL} from './dragons.js';
import {COPIES, STAR_COPIES, makePool, left, take, give, draw as drawCard} from './pool.js';
import {formationWanted} from './formation.js';
const FORMATION = formationWanted(); // formation fights: advance and hold
import {createBattle, traitCounts, tierOf, statsOf, rng, COLS, ROWS, HALF} from './sim.js';
import {Board, BENCH} from './board.js';
import {flightCameraPose} from './camera-views.js';
import {playFor, toggleMusic, musicOn, cue, resume} from './music.js';
import {ANNOUNCER, TIPS} from './lines.js';
import {COMPONENTS, ITEMS, isComp, itemName, itemArt, itemStats, itemTxt, giveItem, applyItems, randomComponent, randomItem} from './items.js';
import {START_HP, roundOf, damageFor, income as incomeOf, makeLobby, alive, boardOf, placeArmy, wildArmy, wildLoot, pairings, rivalFight, ghostFight, knockOut, rivalsEndRound, carouselOffer, carouselOrder, rivalPick, flip} from './lobby.js';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
import {painting} from '../modes/js/portraits.js';
import {bindShopArtFallback} from '../modes/js/shop-art.js';
bindShopArtFallback();
import {decorateRegionCards} from './region-motion.js';
const ITEM_ART = a => '../art/items/' + a + '.jpg';
// the picture of an item: one icon, or a full item's two components overlapping
const itemIcon = id => { const a = itemArt(id); return `<span class="ii ${a.length > 1 ? 'full' : ''}">${a.map(x => `<img src="${ITEM_ART(x)}" alt="">`).join('')}</span>`; };
// a creature's stats with its star and items, as the fight will start it (before synergies)
function liveStats(cid, star, items) {
  const s = statsOf(cid, star), u = {atk: s.atk, as: s.as, hp: s.hp, maxhp: s.hp, arm: s.arm, mana: 0, maxMana: s.mana, abMul: 1, dmgMul: 1, abTaken: 1, crit: 0, dodge: 0, leech: 0, splash: 0, regen: 0, shield: 0};
  applyItems(u, items);
  return {hp: u.maxhp, atk: u.atk, as: u.as, arm: u.arm, range: s.range, mana: s.mana, start: u.mana, crit: u.crit, dodge: u.dodge, shield: u.shield, ab: u.abMul};
}
const spd = x => x.toFixed(2).replace(/0$/, '');
// the stat strip on a card: health, attack and range always; speed and armour where the card is wide enough
const statStrip = (cid, star = 1, items) => { const s = liveStats(cid, star, items);
  return `<span class="cs"><span><small>HP</small>${s.hp}</span><span><small>ATK</small>${s.atk}</span><span class="wx"><small>SPD</small>${spd(s.as)}</span><span class="wx"><small>ARM</small>${s.arm}</span><span><small>RNG</small>${s.range}</span></span>`; };
// one card: art on its homeland's colour, cost, name, stats, trait chips
const cardHtml = (d, cls, attrs, star = 1) => `<button type="button" data-tier="${d.cost}" class="card ${cardCls(d)} ${cls || ''}" ${attrs || ''} style="--k1:${KINDS[d.kinds[0]].col};--rc:${REALMS[d.realm].col}">
      <span class="art" style="--a:${d.look[0]};--b:${d.look[1]}">${painting(d, 'art/', star)}</span>
      <span class="cn">${esc(d.name)}</span><span class="cost">${d.cost}</span>
      ${statStrip(d.id)}
      <span class="ct">${chips(d)}</span>`;
// a creature's trait chips: homeland, kind, role, and Dragonkin where it has it
const chips = d => traitsOf(d).map(k => `<i style="--c:${TRAITS[k].col}">${esc(TRAITS[k].name)}</i>`).join('');
const cardCls = d => 'c' + Math.min(5, d.cost) + (d.dragon ? ' dragon' : '');
const BEST_KEY = 'agora-bestiary-lobby-v1', PLACE = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
import {startMeter} from './fight-stats.js';
let stopMeter;
let S = null, board = null, KEY = 1, battle = null, speed = 1;

// ------------------------------------------------------------------ start
// A board needs WebGL 2. On a browser without it the trial can still show
// the actual Blender turnarounds and offer the existing flat Classic mode.
function showTrialRenders() {
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = 'css/trial.css';
  document.head.append(sheet);
  const page = document.createElement('main');
  page.className = 'gate-study';
  page.innerHTML = `<header><p>The Bestiary · Mesopotamia</p><h1>Girtablilu</h1></header>
    <section aria-label="Star ranks">${['First Watch','The Broken Gate','Eater of the Sun'].map((name,i) =>
      `<figure><img width="680" height="680" alt=""><figcaption><span>${'★'.repeat(i+1)}</span>${name}</figcaption></figure>`).join('')}</section>
    <footer><button type="button">View from behind</button>
      <p role="status">This browser couldn’t start WebGL 2. You’re seeing stills of the three models. Open this link in a browser with 3D graphics enabled to fight.</p>
      <nav><a href="?trial=girtablilu">Retry 3D</a><a href="modes/agora.html?mode=classic&amp;region=mideast&amp;flat=1">Play Classic with cards</a></nav>
    </footer>`;
  const turn = page.querySelector('button');
  function pose(rear) {
    page.querySelectorAll('img').forEach((image,i) => {
      image.src = `ranks/girtablilu-${i+1}-${rear ? 'rear' : 'court'}.webp`;
      image.alt = `Girtablilu, ${i+1} star${i ? 's' : ''}, ${rear ? 'back' : 'front'} view`;
    });
    turn.textContent = rear ? 'View from the front' : 'View from behind';
    turn.onclick = () => pose(!rear);
  }
  pose(false);
  document.body.replaceChildren(page);
}

function boot() {
  const trial = new URLSearchParams(location.search).get('trial') === 'girtablilu';
  try {
    board = new Board($('#gl'), $('#ov'), {deferArena: trial});
  } catch (err) {
    if (trial && /Error creating WebGL context/.test(err.message)) return showTrialRenders();
    throw err;
  }
  const fit = () => { const top = $('#top').offsetHeight, dock = $('#dock').offsetHeight; const c = $('#gl'); document.documentElement.style.setProperty('--dockH', dock + 'px'); document.documentElement.style.setProperty('--topH', top + 'px'); c.style.top = top + 'px'; c.style.height = (innerHeight - top - dock) + 'px'; $('#ov').style.top = top + 'px'; $('#ov').style.height = c.style.height; board.resize(innerWidth, innerHeight - top - dock); };
  // The standalone Bestiary and its sandbox have no modes camera director.
  // Always fit from the normal bench view, never from a previous zoom.
  let baseline, scene, lift=0;
  function aim(pose){
    board.home.fromArray(pose.home); board.look.fromArray(pose.look);
    board.C.position.copy(board.home); board.C.lookAt(board.look);
  }
  function frameRoc(){
    aim(flightCameraPose(baseline,board.C.aspect,board.C.getEffectiveFOV(),lift,true));
  }
  function resize(){
    fit();
    baseline={home:board.home.toArray(),look:board.look.toArray()};
    if(board.wideRoc)frameRoc();
  }
  addEventListener('resize', resize); new ResizeObserver(resize).observe($('#dock')); resize();
  board.onTick = dt => {
    tick(dt);
    if(scene!==board.battle){
      if(board.wideRoc)aim(baseline);
      scene=board.battle; lift=0;
      board.wideRoc=!!scene && !board.still && scene.units.some(u=>u.cid==='roc');
    }
    if(board.wideRoc && lift<1){
      lift=Math.min(1,lift+dt*Math.min(4,board.playbackRate||1)/.55);
      frameRoc();
    }
  };
  $('#gl').addEventListener('pointerup', e => { if (S && S.proto && battle) panFocus(board.figAt(e.clientX, e.clientY)); else if (S && S.phase === 'fight' && battle) statTap(board.figAt(e.clientX, e.clientY)); else if (S && S.proto === 'sandbox') { if (S.phase === 'plan') sbTap(board.pick(e.clientX, e.clientY)); } else tap(board.pick(e.clientX, e.clientY)); });
  $('#ustat').addEventListener('click', e => { if (e.target.closest('[data-all]')) { statAll = !statAll; statDraw(); } else if (e.target.closest('[data-x]')) statTap(null); });
  $('#bRoll').onclick = roll; $('#bXP').onclick = buyXP; $('#bFight').onclick = () => S && S.proto === 'sandbox' ? sbFight() : fight(); $('#bLock').onclick = () => { S.lock = !S.lock; draw(); };
  $('#bSell').onclick = () => S && S.proto === 'sandbox' ? sbRemove() : sellSel(); $('#bInfo').onclick = () => S.sel && folio(S.sel.u.cid, S.sel.u);
  const mus = () => { $('#bMusic').classList.toggle('off', !musicOn()); $('#bMusic').title = musicOn() ? 'Music on: tap to mute' : 'Music off: tap to play'; };
  $('#bMusic').onclick = () => { toggleMusic(); mus(); window.agoraMusicSync?.(); }; mus();
  window.agoraMusicToggle = () => { const on = toggleMusic(); mus(); return on; }; // the tiny corner button (music-chip.js)
  $('#bSand').onclick = () => sandbox(); $('#pSand').onclick = () => sandbox(); $('#bClear').onclick = sbClear; document.querySelectorAll('#sbTabs [data-side]').forEach(b => b.onclick = () => { if (S && S.proto === 'sandbox' && S.phase === 'plan') { S.side = b.dataset.side; S.sel = null; draw(); } }); $('#bCodex').onclick = codex; $('#bModes').onclick = picker; $('#bSpeed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; $('#bSpeed').textContent = speed + '×'; };
  document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) { const md = c.closest('.modal'); md.classList.remove('show'); if (md.id === 'codex') resume(); } });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.modal.show').forEach(m => m.classList.remove('show'));
    if (!S || S.phase !== 'plan' || document.querySelector('.modal.show')) return;
    if (S.proto === 'sandbox') { if (e.key === 'Enter') sbFight(); else if (e.key === 'e' || e.key === 'E' || e.key === 'Delete' || e.key === 'Backspace') sbRemove(); return; }
    if (e.key >= '1' && e.key <= '5') buy(+e.key - 1); else if (e.key === 'd' || e.key === 'D') roll(); else if (e.key === 'f' || e.key === 'F') buyXP(); else if (e.key === 'Enter') fight(); else if (e.key === 'e' || e.key === 'E') sellSel();
  });
  document.querySelectorAll('.fpan .ftab').forEach(b => b.onclick = () => b.parentElement.classList.toggle('open'));
  // Link directly to an editable, unsaved sparring session. Normal launches
  // still open the region picker and new sandbox recruits start at one star.
  if (trial) {
    const line = (cid, r) => [1, 2, 3].map(star => ({cid, star, c: star * 2 - 1, r}));
    sandbox({side: 'A', A: line('girtablilu', HALF), B: line('humbaba', HALF - 1)});
    banner('Girtablilu', 'One to three stars, left to right. Move them or press Fight.');
  } else if (new URLSearchParams(location.search).get('lineup') === 'formation') {
    // Formation prototype (Dec 17): two lines a side, every movement type on both teams. Move them or press Fight.
    const p = (cid, c, r, star = 1) => ({cid, star, c, r});
    sandbox({side: 'A', A: [p('pazuzu', 2, 4), p('humbaba', 3, 4), p('mushussu', 4, 4), p('ifrit', 2, 6), p('simurgh', 3, 6), p('anzu', 4, 6)],
      B: [p('manticore', 2, 3), p('ghoul', 3, 3, 2), p('garuda', 4, 3), p('roc', 2, 1, 2), p('peri', 3, 1), p('huma', 4, 1)]});
    banner('Formations', 'Melee fighters advance and hold; ranged champions and fliers keep their place. Press Fight.');
  } else picker();
}

function picker() {
  const best = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
  $('#modes').innerHTML = MODES.map(m => `<button type="button" class="mode ${m.ready ? '' : 'soon'} ${m.art ? 'pic' : ''}" data-mode="${m.id}" style="--mc:${m.col}${m.art ? `;--mart:url('${new URL(m.art, location.href).href}')` : ''}" ${m.ready ? '' : 'disabled'}>
    <span class="mn">${esc(m.name)}</span><span class="ms">${esc(m.sub)}</span>
    <span class="mb">${m.ready ? (poolOf(m.id).length + ' creatures' + (best[m.id] ? ' · best: ' + PLACE(best[m.id]) : '')) : (m.wait || 'Coming next')}</span></button>`).join('');
  decorateRegionCards();
  $('#modes').querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { $('#picker').classList.remove('show'); start(b.dataset.mode); });
  $('#pTip').textContent = tipLine();
  $('#picker').classList.add('show'); playFor(null); board.setArena('hall');
}

// ------------------------------------------------------------------ the sandbox (Will, Dec 13): an empty floor and every champion in a strip at the bottom
// Hover the strip and it opens to scroll the whole roster; tap a champion to set it on the side you are building, any number a side.
// "Your side" and "Their side" switch which half a tap fills. Fight starts the 3, 2, 1 with the champion cards and battle stats beside it.
const SB_COLS = [3, 2, 4, 1, 5, 0, 6]; // the middle first, then outwards
// for now the sandbox offers only the creatures with a Blender rig (Will, Dec 13); the gallery still shows every Meshy one.
// The build verifies a skinned mesh and idle clip before updating roster.js.
import {RIGGED} from './roster.js';
const sbRoster = () => [...MODES.map(m => [m.name, CREATURES.filter(c => playable(c) && RIGGED.has(c.id) && REALMS[c.realm] && REALMS[c.realm].region === m.id).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name))]).filter(([, l]) => l.length)];
const sbSideOf = r => r >= HALF ? 'A' : 'B';
function sandbox(keep) {
  stopMeter?.();
  document.querySelectorAll('.modal.show').forEach(m => m.classList.remove('show'));
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0, mode = 'mideast';
  S = {mode, seed, R: rng(seed), ri: 1, hp: START_HP, gold: 0, lvl: 10, xp: 0, streak: 0, lock: false, shop: [], bench: Array(BENCH).fill(null), phase: 'plan', sel: null, log: [], proto: 'sandbox', items: [], itemSel: -1, startIn: 0, waiting: false,
    side: keep ? keep.side : 'A', sb: {A: [], B: []}};
  for (const s of ['A', 'B']) S.sb[s] = (keep ? keep[s] : []).map(p => ({u: unit(p.cid, p.star ?? 1), c: p.c, r: p.r}));
  S.board = S.sb.A;
  S.pool = makePool(poolOf(mode)); S.eggs = makeEggs(mode); S.lobby = makeLobby(mode, S.pool, seed); playFor(mode); board.setArena(mode);
  battle = null; sbPicker(); draw();
  if (!keep) banner('Sandbox', 'Pick champions from the strip below. Switch to Their side to set up the opposition, then press Fight.');
}
const sbPiece = b => ({cid: b.u.cid, star: b.u.star, c: b.c, r: b.r});
const sbSave = () => ({side: S.side, A: S.sb.A.map(sbPiece), B: S.sb.B.map(sbPiece)});
const sbArmy = list => list.map(b => ({...sbPiece(b), items: []}));
const sbName = u => esc(byId[u.cid].name) + (u.star > 1 ? ' ' + '★'.repeat(u.star) : '');
// each champion in the strip shows its numbers too (Will: can't see their stats)
const sbStats = d => { const s = liveStats(d.id, 1, []); return `<span class="sbs"><span>♥${s.hp}</span><span>⚔${s.atk}</span><span>${s.range > 1 ? '➶' + s.range : 'melee'}</span></span>`; };
function sbPicker() {
  const tile = d => `<button type="button" data-tier="${d.cost}" class="sbc ${d.philo ? 'ph' : cardCls(d)}" data-cid="${d.id}" title="${esc(d.name)}" style="--rc:${d.philo ? d.look[1] : REALMS[d.realm].col}">
    <span class="art" style="--a:${d.look[0]};--b:${d.look[1]}">${d.philo ? `<b>${esc(d.name[0])}</b>` : painting(d, 'art/')}</span>
    <span class="cn">${esc(d.name)}</span>${d.philo ? '' : `<span class="cost">${d.cost}</span>`}${sbStats(d)}</button>`;
  $('#cards').innerHTML = `<div class="sbwrap">${sbRoster().map(([name, l]) => `<h5>${esc(name)}</h5><div class="sbg">${l.map(tile).join('')}</div>`).join('')}</div>`;
  $('#cards').querySelectorAll('.sbc').forEach(b => { b.onclick = () => sbAdd(b.dataset.cid); b.oncontextmenu = e => { e.preventDefault(); if (!byId[b.dataset.cid].philo) folio(b.dataset.cid); }; });
}
// a new champion takes the first free square on the side being built: fighters at the front, ranged at the back, the middle first
function sbAdd(cid) {
  if (!S || S.proto !== 'sandbox' || S.phase !== 'plan') return;
  const side = S.side, list = S.sb[side], d = byId[cid];
  const rows = side === 'A' ? [...Array(HALF)].map((_, i) => HALF + i) : [...Array(HALF)].map((_, i) => HALF - 1 - i);
  const order = d.range > 1 ? rows.slice().reverse() : rows;
  for (const r of order) for (const c of SB_COLS) if (!list.some(b => b.c === c && b.r === r)) { list.push({u: unit(cid, 1), c, r}); S.sel = null; draw(); return; }
  toast((side === 'A' ? 'Your' : 'Their') + ' half of the floor is full.');
}
function sbTap(p) {
  if (!p || p.zone !== 'board') { S.sel = null; draw(); return; }
  const side = sbSideOf(p.r), here = S.sb[side].find(b => b.c === p.c && b.r === p.r);
  if (!S.sel) { if (here) S.sel = {u: here.u}; else { S.side = side; } draw(); return; }
  const from = S.sb.A.find(b => b.u === S.sel.u) || S.sb.B.find(b => b.u === S.sel.u);
  if (!from || here === from) { S.sel = null; draw(); return; }
  const fromSide = sbSideOf(from.r);
  if (here) { here.c = from.c; here.r = from.r; if (side !== fromSide) { S.sb[side] = S.sb[side].filter(b => b !== here); S.sb[fromSide].push(here); } }
  if (side !== fromSide) { S.sb[fromSide] = S.sb[fromSide].filter(b => b !== from); S.sb[side].push(from); }
  from.c = p.c; from.r = p.r; S.board = S.sb.A; S.sel = null; draw();
}
function sbRemove() {
  if (!S.sel) return; const u = S.sel.u;
  for (const s of ['A', 'B']) S.sb[s] = S.sb[s].filter(b => b.u !== u);
  S.board = S.sb.A; S.sel = null; draw();
}
function sbClear() { S.sb[S.side] = []; S.board = S.sb.A; S.sel = null; draw(); }
function sbFight(keep) {
  if (!S.sb.A.length || !S.sb.B.length) return toast(!S.sb.A.length ? 'Put at least one champion on your side first.' : 'Switch to Their side and give them at least one champion.');
  S.save = keep || sbSave(); S.phase = 'fight'; S.sel = null;
  // the fight stays on the floor you set up on (Will, Dec 13)
  battle = createBattle(sbArmy(S.sb.A), sbArmy(S.sb.B), S.seed, {formation: FORMATION});
  board.sync(battle.units.map(u => ({key: 'b' + u.uid, cid: u.cid, star: u.star, side: u.side, zone: 'board', c: u.c, r: u.r, unit: u})), battle);
  S.startIn = 3.4; draw(); panBuild();
}
function sbDraw() {
  const plan = S.phase === 'plan', sel = S.sel && S.sel.u;
  $('#mName').textContent = 'Sandbox'; document.body.classList.toggle('fighting', !plan);
  $('#cnt').textContent = S.sb.A.length + ' v ' + S.sb.B.length; $('#bFight').disabled = !plan;
  document.querySelectorAll('#sbTabs [data-side]').forEach(b => { const on = b.dataset.side === S.side; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('#bClear').textContent = 'Clear ' + (S.side === 'A' ? 'yours' : 'theirs');
  drawBonds(S.sb.A.map(b=>b.u).filter(u=>!byId[u.cid].philo));
  // the selection's bar sits in a fixed spot at the board's lower right corner, away from the champion, instead of joining the
  // column, so picking a champion never pushes the page about (Will, Dec 13)
  const sb = $('#selbar'); if (sb.parentNode !== document.body) document.body.appendChild(sb); sb.hidden = !sel || !plan; sb.classList.add('float'); // out of the dock: on a wide screen the dock is shifted with a transform, which would carry a fixed bar off-screen
  if (sel) { const d = byId[sel.cid], st = liveStats(sel.cid, sel.star, []), mine = S.sb.A.some(b => b.u === sel);
    $('#selN').innerHTML = `${sbName(sel)} <small>${mine ? 'your side' : 'their side'} · HP ${st.hp} · ATK ${st.atk} · SPD ${spd(st.as)} · ARM ${st.arm} · RNG ${st.range}</small>`;
    $('#bSell').textContent = 'Remove'; $('#bInfo').hidden = !!d.philo; }
  if (!plan) return board.highlight(() => '');
  // the champion cards and the battle stats show while you set up too, not only once the fight starts (Will, Dec 13)
  const key = [...S.sb.A, ...S.sb.B].map(b => b.u.key + '@' + b.c + ',' + b.r).join(' ');
  if (key !== S.previewKey) { S.previewKey = key; S.preview = key ? createBattle(sbArmy(S.sb.A), sbArmy(S.sb.B), S.seed, {formation: FORMATION}) : null; panBuild(); }
  const at = sel && [...S.sb.A, ...S.sb.B].find(b => b.u === sel), pu = at && S.preview && S.preview.units.find(x => x.c === at.c && x.r === at.r);
  if (pu) panFocus({unit: pu}); else document.querySelectorAll('#pcards .pc.lit').forEach(x => x.classList.remove('lit'));
  const fig = (b, side) => ({key: b.u.key, cid: b.u.cid, star: b.u.star, side, zone: 'board', c: b.c, r: b.r});
  board.sync([...S.sb.A.map(b => fig(b, 'A')), ...S.sb.B.map(b => fig(b, 'B'))]);
  const from = sel && (S.sb.A.find(b => b.u === sel) || S.sb.B.find(b => b.u === sel));
  board.highlight(t => t.zone !== 'board' ? '' : from && from.c === t.c && from.r === t.r ? 'sel' : (sel || sbSideOf(t.r) === S.side) ? 'ok' : '');
}
// ------------------------------------------------------------------ the prototype's side panels (Will, Dec 13)
// left: a card for every champion (picture, health and power bars, its special and its own effects); right: the running battle stats
const pct = x => Math.round(x * 100) + '%';
function abText(d) { return d.ab.txt ? d.ab.txt.replace('{p}', d.ab.p).replace('{n}', d.ab.n || '') : `A feeble argument: ${d.ab.p} damage to its target.`; }
function inherent(u, d) {
  const out = [];
  if (d.philo) out.push(`A philosopher: ${pct(d.hpMul)} of a fighter’s health and ${pct(d.atkMul)} of its attack. Monsters are not persuaded.`);
  if (d.grab) out.push(`Opens every fight by seizing the farthest rival and dragging it into reach, held for ${d.grab} seconds.`);
  if (u.revive) out.push(`Rises once at ${pct(u.revive)} health.`);
  if (u.steal) out.push(`Heals for ${pct(u.steal)} of the damage its attacks deal.`);
  if (u.leech) out.push(`Heals for ${pct(u.leech)} of all the damage it deals.`);
  if (u.venom) out.push(`Its attacks poison for ${u.venom} a second over 3 seconds.`);
  if (u.dodge) out.push(`Dodges ${pct(u.dodge)} of attacks.`);
  if (u.crit) out.push(`${pct(u.crit)} chance to strike twice as hard.`);
  if (u.regen) out.push(`Regains ${pct(u.regen)} of its health a second.`);
  if (u.shield) out.push(`Starts with a ${Math.round(u.shield)} shield.`);
  if (d.range > 1) out.push(`Attacks from ${d.range} squares away.`);
  if (!out.length) out.push('No effects of its own: it fights with its attack and its special.');
  return out;
}
// the cards stack like the floor (Will, Dec 13): their side at the top, the far end, and your side at the bottom, nearest you
const panSrc = () => battle || (S && S.preview), panUnits = () => panSrc() ? panSrc().units.filter(u => !u.clone).slice().sort((a, b) => (a.side === b.side ? 0 : a.side === 'B' ? -1 : 1)) : [];
function panBuild() {
  const kinds = d => (d.kinds || []).map(k => KINDS[k] ? `<i style="--k:${KINDS[k].col}">${esc(KINDS[k].name)}</i>` : '').join('');
  $('#pcards .fbody').innerHTML = panUnits().map(u => { const d = byId[u.cid];
    return `<article class="pc ${u.side === 'A' ? 'you' : 'them'}" data-uid="${u.uid}">
      <div class="pch"><span class="art" style="--a:${d.look[0]};--b:${d.look[1]}">${d.philo ? `<b>${esc(d.name[0])}</b>` : painting(d, 'art/', u.star)}</span>
        <div><h4>${sbName(u)} <small>${d.philo ? 'Philosopher' : d.cost + '◉'} · ${u.side === 'A' ? 'your side' : 'their side'}</small></h4><div class="kn">${kinds(d)}</div>
        <div class="bar hp"><i></i><span></span></div><div class="bar mp"><i></i><span></span></div></div></div>
      <p><b>Special · ${esc(d.ab.name)}</b> ${esc(abText(d))} <small>Casts at ${u.maxMana} power.</small></p>
      <ul>${inherent(u, d).map(t => `<li>${esc(t)}</li>`).join('')}</ul></article>`; }).join('');
  panStatsLast = ''; panDraw();
}
let panStatsLast = '';
function panDraw() {
  const on = !!(S && S.proto && panSrc()); document.querySelectorAll('.fpan').forEach(p => p.classList.toggle('show', on)); if (!on) return;
  const n = x => Math.round(x || 0);
  for (const el of document.querySelectorAll('#pcards .pc')) {
    const u = panSrc().units.find(x => x.uid === +el.dataset.uid); if (!u) continue;
    const hp = el.querySelector('.hp'), mp = el.querySelector('.mp');
    hp.firstElementChild.style.width = Math.max(0, u.hp / u.maxhp * 100) + '%'; hp.lastElementChild.textContent = `${Math.max(0, n(u.hp))} / ${n(u.maxhp)}${u.shield > 0 ? ' +' + n(u.shield) : ''}`;
    mp.firstElementChild.style.width = Math.min(100, u.mana / u.maxMana * 100) + '%'; mp.lastElementChild.textContent = `${n(u.mana)} / ${n(u.maxMana)} power`;
    el.classList.toggle('dead', !u.alive);
  }
  const rows = panUnits().sort((a, b) => (b.dealt || 0) - (a.dealt || 0));
  const html = `<table><tr><th></th><th>Damage</th><th>Blocked</th><th>Healed</th><th>Shields</th></tr>${rows.map(u => `<tr class="${u.side === 'A' ? 'you' : 'them'}${u.alive ? '' : ' dead'}"><td>${sbName(u)}</td><td>${n(u.dealt)}</td><td>${n(u.blocked)}</td><td>${n(u.healed)}</td><td>${n(u.shielded)}</td></tr>`).join('')}</table>
    <p class="fine">Blocked counts damage stopped by armour and shields. Healed counts health a champion restored to itself or others. Shields counts shield it gave out.</p>`;
  if (html !== panStatsLast) { $('#pstats .fbody').innerHTML = html; panStatsLast = html; }
}
// tapping a champion on the floor opens and lights up its card
function panFocus(f) {
  if (!f || !f.unit) return; const el = document.querySelector(`#pcards .pc[data-uid="${f.unit.uid}"]`); if (!el) return;
  $('#pcards').classList.add('open'); document.querySelectorAll('#pcards .pc.lit').forEach(x => x.classList.remove('lit')); el.classList.add('lit'); el.scrollIntoView({block: 'nearest', behavior: 'smooth'});
}

function start(mode) {
  stopMeter?.();
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  S = {mode, seed, R: rng(seed), ri: 1, hp: START_HP, gold: 4, lvl: START_LVL, xp: 0, streak: 0, lock: false, shop: [], bench: Array(BENCH).fill(null), board: [], phase: 'plan', sel: null, log: []};
  S.pool = makePool(poolOf(mode)); S.eggs = makeEggs(mode); playFor(mode); board.setArena(mode);
  const ones = shopPoolOf(mode).filter(c => c.cost === 1), first = ones[Math.floor(S.R() * ones.length)].id; take(S.pool, first); S.bench[0] = unit(first, 1);
  // seven AI rivals share the pool with you; each favours one realm and one kind
  S.lobby = makeLobby(mode, S.pool, seed);
  S.items = [randomComponent(S.R)]; S.itemSel = -1; // one item to start, and one from every wild round
  rollShop(); draw(); banner('Stage 1 · Wild creatures', pick(ANNOUNCER.start) + ' Buy creatures, tap one and tap a square to place it. Three alike become stronger. Tap an item, then a creature, to equip it.');
  const host = S.lobby.rivals[Math.floor(S.R() * 7)]; setTimeout(() => say(host, 'greeting'), 3400);
}
const unit = (cid, star, items = []) => ({key: KEY++, cid, star, items});

// ------------------------------------------------------------------ the shop
function rollShop() {
  const pool = shopPoolOf(S.mode), odds = LVL_ODDS[S.lvl], eggs = hatched(S.eggs);
  for (const cid of S.shop) if (cid) give(S.pool, cid, 1, byId[cid].cost); // unbought cards go back into the pool
  S.shop = Array.from({length: 5}, () => {
    const dr = dragonSlot(S.pool, eggs, S.lvl, S.R); if (dr) return dr; // a hatched dragon, from level 7
    let x = S.R() * 100, cost = 1; for (let i = 0; i < 5; i++) { if (x < odds[i]) { cost = i + 1; break; } x -= odds[i]; }
    return drawCard(S.pool, pool, cost, S.R);
  });
}
function roll() { if (S.phase !== 'plan' || S.gold < 2) return nope('#bRoll'); S.gold -= 2; rollShop(); draw(); }
function buyXP() { if (S.phase !== 'plan' || S.gold < 4 || S.lvl >= MAXLVL) return nope('#bXP'); S.gold -= 4; gainXP(4); draw(); }
function gainXP(n) { S.xp += n; while (S.lvl < MAXLVL && S.xp >= XPNEED[S.lvl]) { S.xp -= XPNEED[S.lvl]; S.lvl++; toast('Level ' + S.lvl + ': ' + S.lvl + ' places on the floor' + (S.lvl === DRAGON_LVL && hatched(S.eggs).length ? '. Your hatched dragons can now show in the shop.' : '')); } if (S.lvl >= MAXLVL) S.xp = 0; }
function buy(i) {
  const cid = S.shop[i]; if (!cid || S.phase !== 'plan') return;
  const d = byId[cid]; if (S.gold < d.cost) return nope('#cards [data-i="' + i + '"]');
  const slot = S.bench.indexOf(null), copies = all().filter(u => u.cid === cid && u.star === 1).length;
  if (slot < 0 && copies < 2) return toast('Your bench is full. Sell something or place it on the floor.');
  S.gold -= d.cost; S.shop[i] = null;
  if (slot >= 0) S.bench[slot] = unit(cid, 1); else S.bench.push(unit(cid, 1));
  merge(cid); draw();
}
const all = () => [...S.bench.filter(Boolean), ...S.board.map(b => b.u)];
function merge(cid) {
  for (let star = 1; star <= 2; star++) {
    const same = all().filter(u => u.cid === cid && u.star === star);
    if (same.length < 3) continue;
    const three = same.slice(0, 3), onBoard = S.board.find(b => three.includes(b.u));
    S.bench = S.bench.map(u => three.includes(u) ? null : u).slice(0, BENCH); while (S.bench.length < BENCH) S.bench.push(null);
    const up = unit(cid, star + 1);
    // the three's items pass to the risen creature (components forge as they go); what does not fit goes back to the tray
    for (const it of three.flatMap(u => u.items || [])) { const g = giveItem(up.items, it); if (g) up.items = g.items; else S.items.push(it); }
    if (onBoard) { S.board = S.board.filter(b => !three.includes(b.u)); S.board.push({u: up, c: onBoard.c, r: onBoard.r}); }
    else { S.board = S.board.filter(b => !three.includes(b.u)); S.bench[S.bench.indexOf(null)] = up; }
    toast(byId[cid].name + ' rises to ' + '★'.repeat(star + 1)); S.sel = null;
  }
}
const sellValue = u => byId[u.cid].cost * (u.star === 1 ? 1 : u.star === 2 ? 3 : 9) - (u.star > 1 ? 1 : 0);
function sellSel() {
  if (!S.sel || S.phase !== 'plan') return; const u = S.sel.u;
  S.gold += sellValue(u); give(S.pool, u.cid, STAR_COPIES[u.star], byId[u.cid].cost);
  if (u.items && u.items.length) { S.items.push(...u.items); toast(byId[u.cid].name + '’s items go back to your tray.'); } S.bench = S.bench.map(x => x === u ? null : x); S.board = S.board.filter(b => b.u !== u); S.sel = null; draw();
}

// ------------------------------------------------------------------ tapping the floor and bench
function tap(p) {
  if (!S || S.phase !== 'plan' || !p) return;
  const here = p.zone === 'bench' ? S.bench[p.i] : (S.board.find(b => b.c === p.c && b.r === p.r) || {}).u;
  if (S.itemSel >= 0) { if (here && (p.zone === 'bench' || p.r >= HALF)) equip(here); else { S.itemSel = -1; draw(); } return; }
  if (p.zone === 'board' && p.r < HALF) { S.sel = null; draw(); return; }
  if (!S.sel) { if (here) S.sel = {u: here}; draw(); return; }
  const u = S.sel.u; if (here === u) { S.sel = null; draw(); return; }
  const fromBench = S.bench.indexOf(u), fromBoard = S.board.find(b => b.u === u);
  if (p.zone === 'bench') {
    if (fromBench >= 0) { S.bench[fromBench] = here || null; S.bench[p.i] = u; }
    else { S.board = S.board.filter(b => b !== fromBoard); if (here) S.board.push({u: here, c: fromBoard.c, r: fromBoard.r}); S.bench[p.i] = u; }
  } else {
    const occ = S.board.find(b => b.c === p.c && b.r === p.r);
    if (fromBoard) { if (occ) { occ.c = fromBoard.c; occ.r = fromBoard.r; } fromBoard.c = p.c; fromBoard.r = p.r; }
    else {
      const d = byId[u.cid], rest = S.board.filter(b => b !== occ);
      if (d.dragon && rest.some(b => byId[b.u.cid].dragon)) { toast('Only one dragon can take the floor at a time.'); return; }
      if (placesOf([...rest.map(b => b.u), u]) > S.lvl) { toast('Your floor holds ' + S.lvl + ' places at level ' + S.lvl + (d.dragon ? ', and a dragon takes two' : '') + '. Level up to place more.'); return; }
      S.bench[fromBench] = occ ? occ.u : null; if (occ) S.board = S.board.filter(b => b !== occ); S.board.push({u, c: p.c, r: p.r}); if (d.dragon) cue('dragon-lair', true);
    }
  }
  S.sel = null; draw();
}

// ------------------------------------------------------------------ items: tap one in the tray, then tap a creature
function pickItem(i) {
  if (!S || !['plan', 'carousel'].includes(S.phase)) return;
  S.itemSel = S.itemSel === i ? -1 : i; S.sel = null; draw();
  if (S.itemSel >= 0) { const id = S.items[i]; toast(itemName(id) + ': ' + itemStats(id) + '. Tap a creature to give it.' + (isComp(id) ? ' Two components on one creature forge a full item.' : ''), 4200); }
}
function equip(u) {
  const id = S.items[S.itemSel], g = giveItem(u.items, id), d = byId[u.cid];
  if (!g) { toast(d.name + ' already holds three items.'); return; }
  u.items = g.items; S.items.splice(S.itemSel, 1); S.itemSel = -1; S.sel = {u};
  toast(g.made ? d.name + ' forges ' + itemName(g.made) + '! ' + itemTxt(g.made) : d.name + ' takes the ' + itemName(id) + '.', 3200);
  draw();
}
function itemTray() {
  const el = $('#items'); if (!el) return;
  const any = S.items.length || all().some(u => u.items && u.items.length);
  el.hidden = !any || S.proto;
  el.innerHTML = '<span class="eh">Items</span>' + (S.items.length ? S.items.map((id, i) => `<button type="button" class="it ${i === S.itemSel ? 'on' : ''} ${isComp(id) ? '' : 'full'}" data-t="${i}" title="${esc(itemName(id) + ': ' + itemStats(id))}">${itemIcon(id)}</button>`).join('')
    : '<span class="empty">Wild rounds drop items.</span>') + (S.itemSel >= 0 ? `<span class="ith"><b>${esc(itemName(S.items[S.itemSel]))}</b> ${esc(itemStats(S.items[S.itemSel]))}</span>` : '');
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => pickItem(+b.dataset.t));
}

// ------------------------------------------------------------------ the rivals
const rivalBy = id => S.lobby.rivals[id - 1];
// this round's opponent: a rival keeper's board, or the wild creatures
function opponent() {
  const R = roundOf(S.ri);
  if (R.kind === 'pve') return {name: 'Wild creatures', army: wildArmy(S.lobby, S.ri)};
  S.pair = pairings(S.lobby, true); const r = rivalBy(S.pair.you);
  return {name: r.name, rival: r, army: armRival(placeArmy(boardOf(r)), R.stage)};
}

// rival keepers forge items too: one full item for each stage past the first, up to four, given to their strongest
function armRival(army, stage) {
  const R = rng(S.seed + S.ri * 101), n = Math.min(4, stage - 1), order = army.slice().sort((a, b) => byId[b.cid].cost * b.star - byId[a.cid].cost * a.star);
  for (let i = 0; i < n && order.length; i++) { const u = order[i % Math.min(order.length, 2)]; if ((u.items = u.items || []).length < 3) u.items.push(randomItem(R)); }
  return army;
}

// ------------------------------------------------------------------ the fight
function fight() {
  if (S.phase !== 'plan') return;
  if (!S.board.length) return toast('Place at least one creature on your half of the floor first.');
  // anything left over the floor limit goes back to the bench
  while (placesOf(S.board.map(b => b.u)) > S.lvl) { const b = S.board.pop(); const i = S.bench.indexOf(null); if (i >= 0) S.bench[i] = b.u; else { S.gold += sellValue(b.u); give(S.pool, b.u.cid, STAR_COPIES[b.u.star], byId[b.u.cid].cost); } }
  S.phase = 'fight'; S.sel = null;
  const mine = S.board.map(b => ({cid: b.u.cid, star: b.u.star, c: b.c, r: b.r, items: b.u.items}));
  S.itemSel = -1; S.foe = opponent(); toast('You face ' + S.foe.name, 1800);
  battle = createBattle(mine, S.foe.army, S.seed + S.ri, {formation: FORMATION});
  stopMeter = startMeter(battle,{base:'art/',compact:true});
  board.sync(battle.units.map(u => ({key: 'b' + u.uid, cid: u.cid, star: u.star, side: u.side, zone: 'board', c: u.c, r: u.r, unit: u})), battle);
  draw();
}
function tick(dt) {
  if (!battle || !S || S.phase !== 'fight') return;
  if (S.waiting) { board.events(battle.events.splice(0)); panDraw(); return; } // waiting for the Fight press
  if (S.startIn > 0) { // a short look at both sides and a 3, 2, 1 before a showcase fight (Will, Dec 13)
    S.startIn -= dt; const n = Math.ceil(S.startIn), el = $('#count');
    if (S.startIn <= 0) { el.textContent = 'Fight!'; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show', 'go'); setTimeout(() => el.classList.remove('show', 'go'), 700); }
    else if (el.textContent !== String(n)) { el.textContent = n; el.classList.remove('show', 'go'); void el.offsetWidth; el.classList.add('show'); }
    board.events(battle.events.splice(0)); return; }
  board.playbackRate = speed;
  let left = dt * speed; while (left > 0 && !battle.over) { const s = Math.min(.05, left); battle.step(s); left -= s; }
  if (battle.units.some(u => !board.figs.has('b' + u.uid))) board.sync(battle.units.map(u => ({key: 'b' + u.uid, cid: u.cid, star: u.star, side: u.side, zone: 'board', c: u.c, r: u.r, unit: u})), battle);
  board.events(battle.events.splice(0)); statDraw(); if (S.proto) panDraw();
  if (battle.over && !S.ending) { S.ending = true; if (S.proto) { const me = S; setTimeout(() => { if (S === me) protoOver(); }, 1600); } else setTimeout(endFight, 900); }
}
// ------------------------------------------------------------------ the fight's stat card (Will, Dec 13)
// tap any creature mid-fight to see its stats, the damage it has done and how much its armour and shields have blocked
let statU = null, statAll = false, statLast = '';
function statTap(f) { statU = f && f.unit ? f.unit : null; statAll = statAll && !!statU; statLast = ''; statDraw(); }
function statDraw() {
  const el = $('#ustat'); if (!statU || !battle || !battle.units.includes(statU)) { el.classList.remove('show'); return; }
  const u = statU, d = byId[u.cid], mine = u.side === 'A', n = x => Math.round(x || 0);
  let html = `<button type="button" class="x" data-x aria-label="Close">×</button><h3 class="${mine ? 'you' : 'them'}">${esc(d.name)} ${'★'.repeat(u.star)}<small>${mine ? 'your side' : 'their side'}${u.alive ? '' : ' · fallen'}</small></h3>
    <div class="fst"><span><small>Health</small>${Math.max(0, n(u.hp))} / ${n(u.maxhp)}</span><span><small>Attack</small>${n(u.atk * (u.dmgMul || 1))}</span><span><small>Speed</small>${spd(u.as * (u.asMul || 1))}/s</span>
    <span><small>Armour</small>${n(u.arm)}</span><span><small>Range</small>${u.range}</span><span><small>Power</small>${n(u.mana)} / ${n(u.maxMana)}</span>
    <span class="hi"><small>Damage done</small>${n(u.dealt)}</span><span class="hi"><small>Blocked</small>${n(u.blocked)}</span><span><small>Damage taken</small>${n(u.taken)}</span></div>
    <p class="ab"><b>${esc(d.ab.name)}:</b> ${esc(d.ab.txt.replace('{p}', d.ab.p).replace('{n}', d.ab.n || ''))}</p>
    <button type="button" class="all" data-all>${statAll ? 'Hide the table' : 'Every creature'}</button>`;
  if (statAll) html += `<table><tr><th></th><th>Done</th><th>Blocked</th></tr>${battle.units.filter(x => !x.clone).sort((a, b) => (b.dealt || 0) - (a.dealt || 0)).map(x => `<tr class="${x.side === 'A' ? 'you' : 'them'}${x === u ? ' me' : ''}"><td>${esc(byId[x.cid].name)}${x.alive ? '' : ' †'}</td><td>${n(x.dealt)}</td><td>${n(x.blocked)}</td></tr>`).join('')}</table>`;
  if (html !== statLast) { el.innerHTML = html; statLast = html; } el.classList.add('show');
}
// a showcase fight ends once, with a result and a choice, instead of replaying on its own (Will, Dec 13)
function protoOver() {
  stopMeter?.();
  const w = battle.winner;
  $('#overT').textContent = w === 'draw' ? 'A draw' : w === 'A' ? 'Your side wins' : 'Their side wins';
  const left = side => battle.units.filter(u => u.alive && u.side === side && !u.clone).length;
  $('#overP').textContent = w === 'draw' ? 'Nobody is left standing.' : (w === 'A' ? left('A') : left('B')) + ' still standing.';
  const top = battle.units.filter(u => !u.clone).sort((a, b) => (b.dealt || 0) - (a.dealt || 0))[0];
  $('#overTip').textContent = top && top.dealt ? 'Most damage: ' + byId[top.cid].name + ', ' + Math.round(top.dealt) + '. Most blocked: ' + (b => byId[b.cid].name + ', ' + Math.round(b.blocked || 0))(battle.units.filter(u => !u.clone).sort((a, b) => (b.blocked || 0) - (a.blocked || 0))[0]) + '.' : ''; $('#bAgain').textContent = 'Fight again'; $('#bOtherMode').textContent = 'Change the teams'; $('#over').classList.add('show');
}
function endFight() {
  stopMeter?.();
  const B = battle, won = B.winner === 'A', R = roundOf(S.ri), foe = S.foe, L = S.lobby;
  const surv = side => B.units.filter(u => u.alive && u.side === side);
  const flawless = B.units.filter(u => u.side === 'A' && !u.clone).every(u => u.alive), counts = traitCounts(S.board.map(b => b.u));
  let hurt = 0, dealt = 0, loot = 0;
  if (won) { if (foe.rival) { dealt = damageFor(R.stage, surv('A')); foe.rival.hp -= dealt; foe.rival.streak = Math.min(-1, foe.rival.streak - 1); } else loot = wildLoot(S.ri); }
  else if (B.winner === 'draw') { hurt = damageFor(R.stage, []); if (foe.rival) foe.rival.hp -= hurt; }
  else { hurt = damageFor(R.stage, surv('B')); if (foe.rival) foe.rival.streak = Math.max(1, foe.rival.streak + 1); }
  S.hp -= hurt; if (foe.rival) S.streak = won ? Math.max(1, S.streak + 1) : Math.min(-1, S.streak - 1);
  battle = null; S.ending = false;
  // the other keepers fight their own matches out of sight
  const results = {}; if (foe.rival) results[foe.rival.id] = won ? 'lost' : 'won';
  if (R.kind === 'pvp') {
    S.pair.pairs.forEach(([a, b], k) => { const w = rivalFight(L, rivalBy(a), rivalBy(b), R.stage, S.seed + S.ri * 31 + k); results[a] = w === 'A' ? 'won' : 'lost'; results[b] = w === 'B' ? 'won' : 'lost'; });
    if (S.pair.ghost) ghostFight(L, rivalBy(S.pair.ghost), R.stage, S.seed + S.ri * 37);
  }
  const was = alive(L); knockOut(L, S.pool, was.length + (S.hp > 0 ? 1 : 0));
  const gone = was.filter(r => r.out), fell = gone.length;
  if (gone.length) say(gone[0], 'out'); else if (foe.rival) say(foe.rival, won ? 'lose' : 'win');
  if (S.hp <= 0) return gameOver(alive(L).length + 1);
  if (!alive(L).length) return gameOver(1);
  const income = incomeOf(S.gold, S.streak, won && !!foe.rival) + loot;
  const head = won ? 'Victory' : B.winner === 'draw' ? 'Stalemate' : 'Defeat';
  const line = (won ? (foe.rival ? foe.name + ' loses ' + dealt + ' health.' : 'The wild creatures scatter.') : 'You lose ' + hurt + ' health.') + ' +' + income + ' gold.'
    + (fell ? ' ' + (fell > 1 ? fell + ' keepers fall. ' : gone[0].name + ' falls. ') + pick(ANNOUNCER.out) : alive(L).length === 1 ? ' ' + pick(ANNOUNCER.final) : foe.rival ? '' : ' ' + pick(ANNOUNCER.close));
  S.gold += income; gainXP(2); rivalsEndRound(L, S.pool, R.stage, results);
  let drop = ''; if (R.kind === 'pve') { const it = randomComponent(S.R); S.items.push(it); drop = ' The wild creatures leave behind ' + (/^[AEIOU]/.test(COMPONENTS[it].n) ? 'an ' : 'a ') + COMPONENTS[it].n + '.'; }
  const hatch = questsAfter(S.eggs, {rival: !!foe.rival, won, lost: B.winner === 'B', counts, hp: S.hp, flawless, gold: S.gold, units: all(), floor: S.board.map(b => b.u)});
  const born = hatch.length ? ' ' + hatch.map(id => named(byId[id]) + (byId[id].epithet ? ',' : '')).join(' and ') + (hatch.length > 1 ? ' hatch' : ' hatches') + '! ' + (S.lvl >= DRAGON_LVL ? 'Watch your shop for ' + (hatch.length > 1 ? 'them.' : 'it.') : 'From level ' + DRAGON_LVL + ' ' + (hatch.length > 1 ? 'they' : 'it') + ' can show in your shop.') : '';
  next(head, line + drop + born);
  if (hatch.length) { setTimeout(() => dragonSays(hatch[0]), 1200); cue('dragon-quest', true); } // after any keeper's line
}
// a hatched dragon speaks its line (Grok's), in the same bubble the keepers use
function dragonSays(id) { const d = byId[id], q = d.quest; if (q.unlock) say({name: named(d), lines: {hatch: [q.unlock]}}, 'hatch'); }
// on to the next round; a carousel round stops for your pick, then goes straight on
function next(head, line) {
  S.ri++; S.phase = 'plan';
  if (roundOf(S.ri).kind === 'carousel') { draw(); return carousel(head, line); }
  if (!S.lock) rollShop(); S.lock = false;
  const N = roundOf(S.ri), fresh = N.step === 1 && N.stage > 1;
  draw(); banner(fresh ? head + ' · Stage ' + N.stage : head, line + (fresh ? ' ' + pick(ANNOUNCER.stage) : '') + ' Next: ' + N.label + (N.kind === 'pve' ? ', wild creatures.' : '.'));
}

// ------------------------------------------------------------------ the carousel
function carousel(head, line) {
  const L = S.lobby, R = roundOf(S.ri), offer = carouselOffer(L, S.pool, R.stage), order = carouselOrder(L, S.hp), took = [];
  const pickRivals = ids => ids.forEach(id => { const cid = rivalPick(L, rivalBy(id), offer); if (cid) took.push({cid, by: rivalBy(id).name}); });
  const me = order.indexOf(0); pickRivals(order.slice(0, me));
  S.phase = 'carousel'; draw();
  $('#cTitle').textContent = 'Carousel · ' + R.label;
  $('#cLede').textContent = head + '. ' + line + ' ' + pick(ANNOUNCER.carousel) + ' The lowest health picks first' + (me ? '; ' + me + (me > 1 ? ' keepers have' : ' keeper has') + ' already chosen.' : ', and that is you.') + ' Choose one creature to keep, free.';
  $('#cTaken').innerHTML = took.length ? took.map(t => `<span>${esc(byId[t.cid].name)} <small>to ${esc(t.by)}</small></span>`).join('') : '';
  $('#cCards').innerHTML = offer.map((cid, i) => cardHtml(byId[cid], '', `data-c="${i}"`) + '</button>').join('');
  $('#cCards').querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
    const cid = offer.splice(+b.dataset.c, 1)[0]; $('#carousel').classList.remove('show'); resume();
    const slot = S.bench.indexOf(null), copies = all().filter(u => u.cid === cid && u.star === 1).length;
    if (slot >= 0) { S.bench[slot] = unit(cid, 1); merge(cid); } else if (copies >= 2) { S.bench.push(unit(cid, 1)); merge(cid); } else { S.gold += byId[cid].cost; give(S.pool, cid, 1, byId[cid].cost); toast('Your bench is full, so you take ' + byId[cid].cost + ' gold instead.'); }
    pickRivals(order.slice(me + 1));
    for (const left of offer) give(S.pool, left, 1, byId[left].cost); // whatever nobody took goes back
    S.ri++; S.phase = 'plan'; if (!S.lock) rollShop(); S.lock = false; draw();
    banner('You keep ' + byId[cid].name, 'Next: ' + roundOf(S.ri).label + '.');
  });
  $('#carousel').classList.add('show'); cue('carousel');
}

function gameOver(place) {
  S.phase = 'over';
  const best = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
  if (!best[S.mode] || place < best[S.mode]) { best[S.mode] = place; localStorage.setItem(BEST_KEY, JSON.stringify(best)); }
  draw();
  $('#overT').textContent = place === 1 ? 'The bestiary is yours' : 'Your menagerie scatters';
  const champ = place > 1 && alive(S.lobby).length === 1 ? alive(S.lobby)[0] : null;
  $('#overP').textContent = (place === 1 ? 'You outlasted all seven keepers in ' + MODES.find(m => m.id === S.mode).name + ', at stage ' + roundOf(S.ri).label + '.' : 'You finish ' + PLACE(place) + ' of 8, at stage ' + roundOf(S.ri).label + '.')
    + (champ ? ' ' + champ.name + ', ' + champ.title + ': “' + pick(champ.lines.first) + '”' : '');
  $('#overTip').textContent = tipLine(); $('#bAgain').textContent = 'Play again'; $('#bOtherMode').textContent = 'Another region';
  $('#over').classList.add('show'); if (place === 1) cue('victory');
}

// ------------------------------------------------------------------ the ladder: all eight keepers
function ladder() {
  const L = S.lobby, foeId = S.phase === 'fight' && S.foe && S.foe.rival ? S.foe.rival.id : 0;
  const list = [{id: 0, name: 'You', hp: Math.max(0, S.hp), out: S.hp <= 0}, ...L.rivals.map(r => ({id: r.id, name: r.name, hp: r.hp, out: !!r.out, place: r.out}))].sort((a, b) => (a.out - b.out) || b.hp - a.hp);
  $('#ladder').style.top = $('#top').offsetHeight + 'px';
  $('#ladder').innerHTML = list.map(p => `<button type="button" class="kp ${p.id ? '' : 'me'} ${p.out ? 'out' : ''} ${p.id === foeId ? 'foe' : ''}" data-k="${p.id}" title="${esc(p.name)}"><span class="kn">${esc(p.name.replace(/^The /, ''))}</span><span class="kh"><i style="width:${Math.max(0, p.hp)}%"></i></span><b>${p.out ? PLACE(p.place) : p.hp}</b></button>`).join('');
  $('#ladder').querySelectorAll('[data-k]').forEach(b => b.onclick = () => +b.dataset.k && scout(+b.dataset.k));
}
// scouting a rival: what it fields now
function scout(id) {
  const r = rivalBy(id), list = boardOf(r), n = traitCounts(list), keys = Object.keys(n).filter(k => tierOf(k, n[k]));
  $('#fBody').innerHTML = `<h2>${esc(r.name)}</h2><p class="myth">${esc(r.title)}. ${esc(r.style)}</p><p class="stats">Health ${Math.max(0, r.hp)} · Level ${r.lvl} · favours ${esc(REALMS[r.realm].name)} and ${esc(KINDS[r.kind].name)}</p>
    ${r.out ? `<p>Out in ${PLACE(r.out)} place.</p>` : `<p>${list.length ? list.map(u => esc(byId[u.cid].name) + ' ' + '★'.repeat(u.star)).join(' · ') : 'Nothing on the floor yet.'}</p>
    ${keys.length ? `<p class="stats">Active: ${keys.map(k => esc(TRAITS[k].name) + ' ' + n[k]).join(' · ')}</p>` : ''}`}`;
  $('#folio').classList.add('show');
}

// ------------------------------------------------------------------ drawing the panels
function draw() {
  if (!S || S.phase !== 'fight') { statU = null; $('#ustat').classList.remove('show'); }
  if (!S || !S.proto) document.querySelectorAll('.fpan').forEach(p => p.classList.remove('show'));
  document.body.classList.toggle('sandbox', !!(S && S.proto === 'sandbox'));
  if (!S) return;
  if (S.proto === 'sandbox') return sbDraw();
  const mode = MODES.find(m => m.id === S.mode);
  $('#mName').textContent = mode.name;
  const RD = roundOf(S.ri); $('#rd').textContent = RD.label; $('#rk').textContent = RD.kind === 'pve' ? 'Wild' : RD.kind === 'carousel' ? 'Carousel' : S.phase === 'fight' && S.foe ? 'vs ' + S.foe.name.replace(/^The /, '') : 'Rival';
  ladder(); $('#hp').textContent = Math.max(0, S.hp); $('#gd').textContent = S.gold;
  $('#lv').textContent = S.lvl; $('#xp').textContent = S.lvl >= MAXLVL ? 'max' : S.xp + '/' + XPNEED[S.lvl];
  $('#cnt').textContent = placesOf(S.board.map(b => b.u)) + '/' + S.lvl;
  eggRow(); itemTray();
  const plan = S.phase === 'plan';
  document.body.classList.toggle('fighting', !plan);
  $('#bRoll').disabled = !plan || S.gold < 2; $('#bXP').disabled = !plan || S.gold < 4 || S.lvl >= MAXLVL; $('#bFight').disabled = !plan;
  $('#bLock').classList.toggle('on', S.lock); $('#bLock').setAttribute('aria-pressed', S.lock);
  // shop
  const owned = all();
  $('#cards').innerHTML = S.shop.map((cid, i) => {
    if (!cid) return `<div class="card gone">Bought</div>`;
    const d = byId[cid], have = owned.filter(u => u.cid === cid).length;
    return cardHtml(d, S.gold < d.cost ? 'poor' : '', `data-i="${i}"`, 1 /* the one-star painting: promoted art shows only once promoted (Will, Dec 18) */) + `${have ? `<span class="have">${'●'.repeat(Math.min(have, 2))}</span>` : ''}</button>`;
  }).join('');
  $('#cards').querySelectorAll('.card[data-i]').forEach(b => { b.onclick = () => buy(+b.dataset.i); b.oncontextmenu = e => { e.preventDefault(); folio(S.shop[+b.dataset.i]); }; });
  // synergies
  drawBonds(S.board.map(b=>b.u));
  // selection
  const sel = S.sel && S.sel.u;
  // the selection's bar sits in a fixed spot at the board's lower right corner, away from the champion, instead of joining the
  // column, so picking a champion never pushes the page about (Will, Dec 13)
  const sb = $('#selbar'); if (sb.parentNode !== document.body) document.body.appendChild(sb); sb.hidden = !sel || !plan; sb.classList.add('float'); // out of the dock: on a wide screen the dock is shifted with a transform, which would carry a fixed bar off-screen
  if (sel) { const d = byId[sel.cid], st = liveStats(sel.cid, sel.star, sel.items);
    $('#selN').innerHTML = `${esc(d.name)} ${'★'.repeat(sel.star)} <small>HP ${st.hp} · ATK ${st.atk} · SPD ${spd(st.as)} · ARM ${st.arm} · RNG ${st.range}</small>${(sel.items || []).map(id => `<span class="si" title="${esc(itemName(id) + ': ' + itemStats(id))}">${itemIcon(id)}</span>`).join('')}`;
    $('#bSell').textContent = 'Sell · ' + sellValue(sel); $('#bInfo').hidden = false; }
  // the floor
  if (plan) {
    board.sync([...S.bench.map((u, i) => u && {key: u.key, cid: u.cid, star: u.star, side: 'A', zone: 'bench', i}).filter(Boolean),
      ...S.board.map(b => ({key: b.u.key, cid: b.u.cid, star: b.u.star, side: 'A', zone: 'board', c: b.c, r: b.r}))]);
    const selAt = sel && (S.board.find(b => b.u === sel) || {i: S.bench.indexOf(sel)});
    board.highlight(t => { if (selAt && ((t.zone === 'bench' && selAt.i === t.i) || (t.zone === 'board' && selAt.c === t.c && selAt.r === t.r))) return 'sel'; if (sel && t.zone === 'board' && t.r >= HALF) return 'ok'; return ''; });
  } else board.highlight(() => '');
}

// ------------------------------------------------------------------ dragon eggs: each dragon's quest and how far along it is
function eggRow() {
  const el = $('#eggs'); if (!el || !S.eggs) return;
  el.innerHTML = '<span class="eh">Dragons</span>' + dragonsOf(S.mode).map(d => { const e = S.eggs[d.id], g = goalOf(d.quest);
    return `<button type="button" class="egg ${e.done ? 'done' : ''}" data-c="${d.id}" style="--c:${REALMS[d.realm].col}" title="${esc(questLine(d))}">${esc(d.name)} <b>${e.done ? 'hatched' : g > 1 ? e.n + '/' + g : ''}</b></button>`; }).join('');
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const d = byId[b.dataset.c]; toast(d.name + ' · ' + REALMS[d.realm].name + ' · ' + d.cost + ' gold. ' + (S.eggs[d.id].done ? 'Hatched: from level ' + DRAGON_LVL + ' it can show in your shop.' : 'To hatch it: ' + questLine(d) + '.'), 5000); });
}
// a dragon by name and the announcer's epithet for it: "Ladon, the Sleepless Coil"
const named = d => d.name + (d.epithet ? ', ' + d.epithet.replace(/^The /, 'the ') : '');
// a dragon's quest as one line: Grok's name for it, then what to do
const questLine = d => (d.quest.name ? d.quest.name + ': ' : '') + d.quest.txt;
function dragonLore(d) {
  const q = d.quest, L = d.lore, done = S && S.eggs && S.eggs[d.id] && S.eggs[d.id].done;
  return `${d.epithet ? `<p class="stats">${esc(d.epithet)}</p>` : ''}
    <p class="stats">Dragon: takes two places on the floor, counts as 3 toward ${esc(REALMS[d.realm].name)}, and only one can take the floor.</p>
    <h3>${done ? 'Hatched' : 'Quest'}${q.name ? ': ' + esc(q.name) : ''}</h3>
    ${q.flavour ? `<p class="myth">${esc(q.flavour)}</p>` : ''}<p>To hatch it: ${esc(q.txt)}.</p>${q.unlock ? `<p>On hatching: “${esc(q.unlock)}”</p>` : ''}
    ${L ? `<h3>${esc(L.title || 'Lore')}</h3><p>${esc(L.txt)}</p>${L.fact ? `<p><b>Real fact:</b> ${esc(L.fact)}</p>` : ''}` : `<p class="myth">${esc(d.myth)}</p>`}`;
}

// ------------------------------------------------------------------ folio, codex, traits
function folio(cid, u) {
  const d = byId[cid], star = u ? u.star : 1, items = u ? u.items || [] : [], st = liveStats(cid, star, items), mstate = board.hasModel(cid);
  const by = k => [1, 2, 3].map(n => statsOf(cid, n)[k]).join(' / ');
  $('#fBody').innerHTML = `<div class="fart" style="--a:${d.look[0]};--b:${d.look[1]};--rc:${REALMS[d.realm].col}">${painting(d, 'art/', star)}</div>
    <div class="ftxt"><h2>${esc(d.name)}</h2>
    <p class="tr">${chips(d)} <span class="cost c${Math.min(5, d.cost)}">${d.cost}</span></p>
    ${d.dragon ? dragonLore(d) : `<p class="myth">${esc(d.myth)}</p>`}
    <h3>${esc(d.ab.name)}</h3><p>${esc(d.ab.txt.replace('{p}', d.ab.p).replace('{n}', d.ab.n || ''))}</p>
    ${S && S.pool ? `<p class="stats">Copies left in the pool: ${left(S.pool, cid)} of ${COPIES[d.cost]}</p>` : ''}
    <h3>Stats${u ? ' · ' + '★'.repeat(star) + (items.length ? ', with items' : '') : ''}</h3>
    <div class="fst"><span><small>Health</small>${st.hp}</span><span><small>Attack</small>${st.atk}</span><span><small>Attack speed</small>${spd(st.as)}/s</span>
      <span><small>Armour</small>${st.arm}</span><span><small>Range</small>${st.range}${st.range === 1 ? ' (melee)' : ''}</span><span><small>Power</small>${st.start ? st.start + ' of ' : ''}${st.mana}</span>
      ${st.crit ? `<span><small>Crit</small>${Math.round(st.crit * 100)}%</span>` : ''}${st.dodge ? `<span><small>Dodge</small>${Math.round(st.dodge * 100)}%</span>` : ''}${st.shield ? `<span><small>Shield</small>${st.shield}</span>` : ''}</div>
    ${u ? '' : `<p class="stats">By star (★ / ★★ / ★★★): health ${by('hp')} · attack ${by('atk')}</p>`}
    ${items.length ? `<h3>Items</h3>${items.map(id => `<p class="fit">${itemIcon(id)} <span><b>${esc(itemName(id))}</b> ${esc(itemStats(id))}${isComp(id) ? '' : '<br><i>' + esc(itemTxt(id)) + '</i>'}</span></p>`).join('')}` : ''}
    <p><a class="vel" href="${vellumLink(d)}" target="_blank" rel="noopener">Read the myth in Vellum ›</a></p>
    <p class="mdl">3D model: ${mstate === 'ok' ? 'loaded from models/' + d.id + '.glb' : 'placeholder (add models/' + d.id + '.glb)'}</p></div>`;
  $('#folio').classList.add('show');
}
function codex() {
  const mode = S ? S.mode : 'europe', pool = poolOf(mode).slice().sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  $('#cxBody').innerHTML = `<h3>Realms</h3>${realmsOf(mode).map(k => `<p class="cxr" style="--c:${REALMS[k].col}"><b>${esc(REALMS[k].name)}</b> (${REALMS[k].th.join(', ')}): ${esc(REALMS[k].txt.join('; '))}</p>`).join('')}
    <h3>Kinds</h3>${Object.keys(KINDS).map(k => `<p class="cxr" style="--c:${KINDS[k].col}"><b>${esc(KINDS[k].name)}</b> (${KINDS[k].th.join(', ')}): ${esc(KINDS[k].txt.join('; '))}</p>`).join('')}
    <h3>Roles</h3>${Object.keys(ROLES).map(k => `<p class="cxr" style="--c:${ROLES[k].col}"><b>${esc(ROLES[k].name)}</b> (${ROLES[k].th.join(', ')}): ${esc(ROLES[k].txt.join('; '))}</p>`).join('')}
    <p class="cxr" style="--c:${DRAGONKIN.col}"><b>Dragonkin</b> (${DRAGONKIN.th.join(', ')}): ${esc(DRAGONKIN.txt.join('; '))}</p>
    <h3>Dragons</h3><p>Dragons cost 6 to 10, take two places on the floor, count as 3 toward their homeland, and only one can take the floor at a time. Finish a dragon's quest to hatch it; from level ${DRAGON_LVL} it can then show in your shop.</p>
    ${dragonsOf(mode).map(d => `<p class="cxr" style="--c:${REALMS[d.realm].col}"><b>${esc(named(d))}</b> (${esc(REALMS[d.realm].name)}, ${d.cost} gold): ${esc(questLine(d))}${S && S.eggs && S.eggs[d.id] && S.eggs[d.id].done ? ' · hatched' : ''}</p>`).join('')}
    <h3>Creatures</h3><div class="cxg">${pool.map(d => `<button type="button" data-tier="${d.cost}" class="cxc ${cardCls(d)}" data-c="${d.id}" style="--rc:${REALMS[d.realm].col}"><span class="art" style="--a:${d.look[0]};--b:${d.look[1]}">${painting(d, 'art/')}</span><span>${esc(d.name)}</span></button>`).join('')}</div>`;
  $('#cxBody').querySelectorAll('[data-c]').forEach(b => b.onclick = () => folio(b.dataset.c));
  $('#codex').classList.add('show'); cue('book');
}
function drawBonds(boardUnits) {
  const strip = $('#syn');
  strip.innerHTML = bonds(boardUnits).map(bondButton).join('') ||
    '<span class="empty">Field creatures to see your synergies.</span>';
  strip.onclick = e => {
    const button=e.target.closest('[data-bond]');
    if(!button)return;
    const sandbox=S.proto==='sandbox';
    $('#fBody').innerHTML=bondDetail(button.dataset.bond,boardUnits,
      sandbox?[]:S.bench,sandbox?[]:S.shop,poolOf(S.mode));
    $('#folio').classList.add('show');
    $('#folio .box').scrollTop=0;
    $('#folio [data-close]').focus({preventScroll:true});
  };
}

// ------------------------------------------------------------------ small things
const pick = list => list[Math.floor(Math.random() * list.length)];
// a rival keeper speaks: greeting, win, lose, out or first, from Grok's lines
const tipLine = () => { const t = pick(TIPS); return ({strategy: 'Tip', myth: 'Lore', joke: 'From the scholar'}[t.kind] || 'Tip') + ': ' + t.text; };
let sayT = 0;
function say(r, kind) {
  const lines = r && r.lines && r.lines[kind]; if (!lines || !lines.length) return;
  const el = $('#say'); el.innerHTML = `<b>${esc(r.name)}</b> ${esc(pick(lines))}`; el.classList.add('show');
  clearTimeout(sayT); sayT = setTimeout(() => el.classList.remove('show'), 3800);
}
let toastT = 0;
function toast(msg, ms = 2600) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms); }
function banner(t, p) { $('#banT').textContent = t; $('#banP').textContent = p; const b = $('#banner'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function nope(sel) { const el = typeof sel === 'string' ? $(sel) : sel; if (el) { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); } }

$('#bAgain').onclick = () => { $('#over').classList.remove('show'); if (S && S.proto) { const k = S.save; sandbox(k); sbFight(k); } else start(S.mode); };
$('#bOtherMode').onclick = () => { $('#over').classList.remove('show'); if (S && S.proto) sandbox(S.save); else picker(); };
// The Bestiary has no "new version" prompt of its own, so a newer build used to wait until every Agora tab was closed.
// On opening it now looks for one straight away and, before any fight starts, switches to it and reloads once.
function freshBuild() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const opened = performance.now(), go = w => { if (w && navigator.serviceWorker.controller && !S?.mode && performance.now() - opened < 20000) w.postMessage('skip-waiting'); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!sessionStorage.getItem('bxUpd')) { sessionStorage.setItem('bxUpd', '1'); location.reload(); } });
  navigator.serviceWorker.getRegistration().then(reg => {
    if (!reg) return; if (reg.waiting) return go(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') go(w); }); });
    reg.update().catch(() => {});
  }).catch(() => {});
  setTimeout(() => sessionStorage.removeItem('bxUpd'), 30000);
}
freshBuild();
boot();
