// =====================================================================
// THE ORACLE · the page. Today's board, the shelf, six tries, the riddle after two misses, and a line to share.
// The puzzle itself (themes, twists, the fight, the solver) is oracle.js.
// URL: ?day=N (a past or future Oracle, as practice) · ?theme=troy&twist=calm (practice any board)
// =====================================================================
import * as O from './oracle.js';
import {byId, REALMS, KINDS, ROLES} from '../../../js/data.js';
import {statsOf} from '../../../js/sim.js';
import {play3d, scene, board3d, planReady, plan3d, pick3d, flatOn, show3d} from './fight3d.js';
import './tutorial.js';
import {ORACLE_PAGES} from './howto.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const Q = new URLSearchParams(location.search);
const ART = new Set('airavata ammit anzu apep bahamut banshee bennu djinn draugr fafnir falak fenrir garuda ghoul girtablilu huma humbaba ifrit jackal jormungandr karkadann kinnara kraken kusarikku lamassu makara manticore marid mummy mushussu naga nasnas pazuzu peri rakshasa roc scarab shahmaran simurgh sleipnir sobek sphinx tiamat vetala vritra whitediv yali zahhak'.split(' '));
const initials = n => n.replace(/^(The|Great) /, '').split(/[\s-]+/).slice(0, 2).map(w => w[0]).join('');
const costCls = c => 'c' + Math.min(6, c);
const stars = s => '★'.repeat(s);
const {COLS, ROWS, HALF} = O;

// ------------------------------------------------------------------ which Oracle, and your record
const today = O.dayNumber();
const qDay = +Q.get('day') || 0, qTheme = Q.get('theme'), qTwist = Q.get('twist');
const practice = !!(qDay && qDay !== today) || !!qTheme || !!qTwist;
const P = O.puzzleFor(qDay || today, qTheme, qTwist);
const KEY = 'agora-oracle-v1';
const store = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
store.days = store.days || {}; store.solved = store.solved || 0; store.streak = store.streak || 0;
const practiceRec = {tries: [], builds: []};
const rec = practice ? practiceRec : (store.days[P.n] = store.days[P.n] || {tries: [], builds: []});
const save = () => { if (!practice) try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
const done = () => rec.tries.includes('win') || rec.tries.length >= O.TRIES;

// ------------------------------------------------------------------ small bits of page
let toastT = 0;
function toast(s, ms = 2400) { const t = $('toast'); t.textContent = s; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
function banner(t, p = '') { $('banT').textContent = t; $('banP').textContent = p; const b = $('banner'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function modal(html) { $('box').innerHTML = html; $('modal').classList.add('show'); }
const close = () => $('modal').classList.remove('show');
$('modal').onclick = e => { if (e.target.id === 'modal') close(); };
function sizeFloor() {
  const w = Math.min(innerWidth - 20, innerWidth > 820 ? 520 : 470), cs = Math.max(40, Math.min(66, Math.floor(w / 7)));
  document.documentElement.style.setProperty('--cs', cs + 'px'); return cs;
}
let CS = sizeFloor();
addEventListener('resize', () => { CS = sizeFloor(); if (!busy) drawFloor(); });
const disc = cid => { const d = byId[cid], [a, b] = d.look || ['#555', '#999']; return `<div class="disc" style="--a:${a};--b:${b};--tc:${a}">${ART.has(cid) ? `<img src="../art/${cid}.webp" alt="" loading="lazy">` : `<span class="ini">${esc(initials(d.name))}</span>`}</div>`; };
const tokenHtml = (key, cid, star, side, extra, c, r, bars) => `<div class="u ${side} ${extra}" data-k="${key}" style="transform:translate(${c * CS}px,${r * CS}px)">${disc(cid)}${bars ? '<div class="bars"><div class="hp"><i></i></div><div class="mp"><i></i></div></div>' : ''}<div class="st">${stars(star)}</div></div>`;

// ------------------------------------------------------------------ your build
let pick = {}, moved = {}, sel = null, busy = false, playSpeed = 1.5;
const shelfOpen = new Set(O.openOffers(P, practice ? 99 : store.solved));
function spots() {
  const auto = O.autoSpots(pick), taken = new Set(), out = [];
  for (const s of auto) { const m = moved[s.cid]; if (m && !taken.has(m.c + ',' + m.r)) { out.push({...s, c: m.c, r: m.r}); taken.add(m.c + ',' + m.r); } }
  for (const s of auto) {
    if (out.some(o => o.cid === s.cid)) continue;
    let c = s.c, r = s.r;
    if (taken.has(c + ',' + r)) { outer: for (const rr of [r, HALF, HALF + 1, HALF + 2, ROWS - 1]) for (const cc of [3, 2, 4, 1, 5, 0, 6]) if (!taken.has(cc + ',' + rr)) { c = cc; r = rr; break outer; } }
    taken.add(c + ',' + r); out.push({...s, c, r});
  }
  return out;
}
const sig = () => spots().map(s => `${s.cid}${s.star}@${s.c}${s.r}`).sort().join(' ');

// ------------------------------------------------------------------ drawing
function render() { backScene(); drawHead(); drawFloor(); drawTries(); drawBar(); drawShelf(); drawSel(); drawRiddle(); }
function drawHead() {
  const date = O.dateOf(P.n).toLocaleDateString(undefined, {day: 'numeric', month: 'short', timeZone: 'UTC'});
  $('sub').textContent = practice ? `Practice · ${P.theme.name}` : `No. ${P.n} · ${date}`;
  $('stats').innerHTML = practice ? '' : `<span title="Oracles solved">✓ ${store.solved}</span><span title="Days in a row">🔥 ${store.streak}</span>`;
  $('day').innerHTML = `<div class="ic">${P.theme.icon}</div><div><h2>${esc(P.theme.name)}</h2><p>${esc(P.theme.line)}</p>
    <div class="chips"><span class="chip tw" title="${esc(P.twist.txt)}">${esc(P.twist.name)}: ${esc(P.twist.txt)}</span>
    <span class="chip pr">⛁ ${P.purse} purse · ${P.places} places</span>${practice ? '<span class="chip practice">Practice: not counted</span>' : ''}</div></div>`;
}
function drawFloor() {
  if (busy) return;
  if (planReady()) return drawFloor3d();
  const f = $('floor'); f.classList.remove('shopping', 'in3d'); f.style.height = ''; if (f.querySelector('#gl3')) show3d(null);
  let h = '<div class="mid"></div>';
  if (sel) for (let r = HALF; r < ROWS; r++) for (let c = 0; c < COLS; c++) h += `<div class="cell drop" data-c="${c}" data-r="${r}" style="left:${c * CS}px;top:${r * CS}px"></div>`;
  P.theme.foes.forEach((u, i) => { h += tokenHtml('f' + i, u.cid, u.star, 'B', '', u.c, u.r); });
  for (const s of spots()) h += tokenHtml('m' + s.cid, s.cid, s.star, 'A', sel === s.cid ? 'sel' : '', s.c, s.r);
  if (!Object.keys(pick).length && !done()) h += `<span class="hint" style="top:${CS * 5.3}px">Tap creatures on the shelf to take them. Tap again for two stars.</span>`;
  h += `<span class="foecap">${esc(P.theme.name)}</span><span class="foecap mine">${O.placesOf(pick)}/${P.places} places</span>`;
  f.innerHTML = h;
}
// the same board as models on the 3D floor: the Oracle's creatures at the top, yours below the line (Will, Dec 13: 3D where it can)
function drawFloor3d() {
  const f = $('floor'); f.classList.add('in3d'); f.style.height = Math.round(CS * COLS * .95) + 'px';
  for (const el of [...f.children]) if (el.id !== 'gl3' && el.id !== 'ov3') el.remove();
  const mine = spots(), selAt = sel ? mine.find(s => s.cid === sel) : null;
  let h = `<span class="foecap">${esc(P.theme.name)}</span><span class="foecap mine">${O.placesOf(pick)}/${P.places} places</span>`;
  if (!Object.keys(pick).length && !done()) h += `<span class="hint low">Tap creatures on the shelf to take them. Tap again for two stars.</span>`;
  else if (sel) h += `<span class="hint low">Tap a lit square to move it.</span>`;
  f.insertAdjacentHTML('beforeend', h);
  plan3d(f, themeRegion, [...P.theme.foes.map((u, i) => ({key: 'of' + i, cid: u.cid, star: u.star, side: 'B', zone: 'board', c: u.c, r: u.r})),
    ...mine.map(s => ({key: 'om' + s.cid, cid: s.cid, star: s.star, side: 'A', zone: 'board', c: s.c, r: s.r}))],
    t => t.zone !== 'board' ? '' : selAt && selAt.c === t.c && selAt.r === t.r ? 'sel' : sel && t.r >= HALF ? 'ok' : '', true);
}
function drawTries() {
  $('tries').innerHTML = Array.from({length: O.TRIES}, (_, i) => { const t = rec.tries[i]; return `<span class="${t || ''}">${t ? O.MARK[t] : i + 1}</span>`; }).join('');
}
function drawBar() {
  const cost = O.costOf(pick), left = P.purse - cost, fin = done();
  $('bar').innerHTML = `<span class="purse ${left < 0 ? 'over' : ''}">⛁ ${left} left</span>
    <button class="btn" data-a="clear" ${Object.keys(pick).length && !fin ? '' : 'disabled'}>Clear</button>
    ${fin ? `<button class="btn pri fight" data-a="result">${rec.tries.includes('win') ? 'Solved · share it ›' : 'See the answer ›'}</button>`
      : `<button class="btn pri fight" data-a="fight" ${Object.keys(pick).length ? '' : 'disabled'}>Consult the Oracle · try ${rec.tries.length + 1} of ${O.TRIES} ›</button>`}`;
}
function drawShelf() {
  const cost = O.costOf(pick), n = O.placesOf(pick), solved = practice ? 99 : store.solved;
  $('shelf').innerHTML = P.theme.offers.map((cid, i) => {
    const d = byId[cid], open = shelfOpen.has(cid), st = pick[cid] || 0;
    const tr = [REALMS[d.realm].name, KINDS[d.kinds[0]].name, ROLES[d.role] ? ROLES[d.role].name : ''].filter(Boolean).join(' · ');
    const nextCost = st === 0 ? d.cost : st === 1 ? d.cost * 2 : 0;
    const can = open && !done() && (st === 2 || (st === 0 ? n < P.places && cost + nextCost <= P.purse : cost + nextCost <= P.purse) || st === 1);
    return `<button class="card ${costCls(d.cost)} ${st ? 'on' : ''} ${open ? '' : 'locked'}" data-cid="${cid}" ${open ? '' : 'disabled'} ${can || st ? '' : 'aria-disabled="true"'}>
      <span class="art" style="--a:${d.look[0]};--b:${d.look[1]}">${ART.has(cid) ? `<img src="../art/${cid}.webp" alt="" loading="lazy">` : `<span class="ini">${esc(initials(d.name))}</span>`}</span>
      ${open ? '' : `<span class="lk">🔒 Opens after ${O.OPEN_AT[i]} solves</span>`}
      <span class="take">${stars(st)}</span><span class="pr">${d.cost}</span>
      <span class="nm">${esc(d.name)}</span><span class="tr">${esc(tr)}</span></button>`;
  }).join('');
  void solved;
}
let info = null; // {cid, star, foe}
function drawSel() {
  const el = $('sel'); if (!info) { el.hidden = true; return; }
  const d = byId[info.cid], s = statsOf(info.cid, info.star), ab = d.ab || {};
  const txt = (ab.txt || '').replace('{p}', Math.round((ab.p || 0) * (info.star === 2 ? 1.5 : 1)));
  el.hidden = false;
  el.innerHTML = `<h3>${esc(d.name)} ${stars(info.star)}${info.foe ? ' · theirs' : ''}</h3><div class="meta">Cost ${d.cost} · ${esc(REALMS[d.realm].name)} · ${d.kinds.map(k => esc(KINDS[k].name)).join(' · ')} · ${ROLES[d.role] ? esc(ROLES[d.role].name) : ''} · range ${d.range}</div>
    <div class="stats2">Health ${s.hp} · Attack ${s.atk}</div><p><b>${esc(ab.name || '')}.</b> ${esc(txt)}</p>
    ${!info.foe && pick[info.cid] ? '<div class="row"><span class="stats2">Tap a blue square to move it.</span></div>' : ''}`;
}
function drawRiddle() {
  const misses = rec.tries.filter(t => t !== 'win').length, el = $('riddle');
  if (misses < 2 || rec.tries.includes('win')) { el.hidden = true; return; }
  el.hidden = false; el.innerHTML = `<b>The Oracle speaks</b>${esc(P.theme.riddle)}`;
}

// ------------------------------------------------------------------ taps
$('shelf').onclick = e => {
  const b = e.target.closest('[data-cid]'); if (!b || busy || done()) return; const cid = b.dataset.cid;
  if (!shelfOpen.has(cid)) return;
  const st = pick[cid] || 0, d = byId[cid], cost = O.costOf(pick);
  if (st === 0) {
    if (O.placesOf(pick) >= P.places) return toast(`You have ${P.places} places. Tap a taken creature to let it go.`);
    if (cost + d.cost > P.purse) return toast('Not enough in the purse.');
    pick[cid] = 1;
  } else if (st === 1) {
    if (cost + d.cost * 2 <= P.purse) pick[cid] = 2; else { delete pick[cid]; delete moved[cid]; toast('Not enough for two stars, so it goes back.'); }
  } else { delete pick[cid]; delete moved[cid]; }
  info = pick[cid] ? {cid, star: pick[cid]} : null; sel = null; render();
};
$('floor').onclick = e => {
  if (busy) { if (playSpeed < 8) { playSpeed = 8; toast('Hurrying to the end.', 1200); } return; }
  if (e.target.id === 'gl3') return tap3d(e);
  const tok = e.target.closest('.u'), cell = e.target.closest('.cell');
  if (cell && sel) return moveTo(+cell.dataset.c, +cell.dataset.r);
  if (!tok) { sel = null; render(); return; }
  tapKey(tok.dataset.k);
};
// once you place anything by hand, the whole layout is yours: every creature keeps its square when you add, drop or star up others
function moveTo(c, r) {
  const here = spots().find(s => s.c === c && s.r === r), mine = spots().find(s => s.cid === sel);
  for (const s of spots()) if (!moved[s.cid]) moved[s.cid] = {c: s.c, r: s.r};
  if (here && mine && here.cid !== sel) moved[here.cid] = {c: mine.c, r: mine.r};
  moved[sel] = {c, r}; sel = null; render();
}
function tap3d(e) {
  const s = pick3d(e.clientX, e.clientY); if (!s || s.zone !== 'board') { if (sel) { sel = null; render(); } return; }
  const fi = P.theme.foes.findIndex(u => u.c === s.c && u.r === s.r); if (fi >= 0) return tapKey('f' + fi);
  const m = spots().find(x => x.c === s.c && x.r === s.r);
  if (sel && s.r >= HALF && (!m || m.cid !== sel)) return moveTo(s.c, s.r);
  if (m) return tapKey('m' + m.cid);
  if (sel) { sel = null; render(); }
}
function tapKey(k) {
  if (k[0] === 'f') { const f = P.theme.foes[+k.slice(1)]; info = {cid: f.cid, star: f.star, foe: true}; sel = null; render(); return; }
  const cid = k.slice(1); if (done()) return;
  sel = sel === cid ? null : cid; info = {cid, star: pick[cid]}; render();
}
$('bar').onclick = e => {
  const b = e.target.closest('[data-a]'); if (!b || busy) return; const a = b.dataset.a;
  if (a === 'clear') { pick = {}; moved = {}; sel = null; info = null; render(); }
  if (a === 'fight') fight();
  if (a === 'result') resultModal();
};
$('menuBtn').onclick = () => moreModal();

// ------------------------------------------------------------------ the fight
function fight() {
  if (done() || !Object.keys(pick).length) return;
  if (!O.legal(P, pick)) return toast('That build is over the purse or the places.');
  const s = sig();
  if (rec.builds.includes(s)) return toast('You tried that exact build already. The Oracle answers the same way twice.');
  const B = O.battleFor(P, spots());
  sel = null; info = null; busy = true; playSpeed = 1.5;
  banner(P.theme.name, `Try ${rec.tries.length + 1} of ${O.TRIES}`);
  play(B, () => {
    busy = false; const v = O.verdict(B);
    rec.tries.push(v); rec.builds.push(s);
    if (!practice) {
      if (v === 'win') { const before = store.solved; store.solved++; store.streak = store.lastWon === P.n - 1 ? store.streak + 1 : 1; store.lastWon = P.n; const nu = O.OPEN_AT.find(x => x > before); rec.unlocked = nu && store.solved >= nu ? nu : 0; }
      else if (rec.tries.length >= O.TRIES) store.streak = 0;
      save();
    }
    render();
    if (v === 'win' || rec.tries.length >= O.TRIES) setTimeout(resultModal, 500);
    else toast(v === 'draw' ? 'A draw: time ran out with both sides standing.' : `Not this time. ${O.TRIES - rec.tries.length} tries left.`, 2600);
  });
}
// the Oracle's board stands in 3D behind the page, in the region its creatures come from
const themeRegion = (() => { const n = {}; for (const f of P.theme.foes) { const r = REALMS[byId[f.cid].realm]?.region; if (r) n[r] = (n[r] || 0) + 1; } return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 'mideast'; })();
async function backScene() {
  if (busy) return;
  if (!planReady() && !flatOn()) { const b = await board3d(); if (b && !busy) drawFloor(); return; } // the 3D floor takes over the board as soon as it is ready
  if (planReady()) return;
  scene(themeRegion, [...P.theme.foes.map((f, i) => ({key: 'of' + i, cid: f.cid, star: f.star, side: 'B', zone: 'board', c: f.c, r: f.r})),
    ...spots().map(s => ({key: 'om' + s.cid, cid: s.cid, star: s.star, side: 'A', zone: 'board', c: s.c, r: s.r}))], .28);
}
async function play(B, after) {
  const ok = await play3d(B, {region: themeRegion, foe: P.theme.name, you: 'You', timeLimit: 60, banner,
    end: w => [w === 'A' ? 'The Oracle is answered' : w === 'B' ? 'Defeat' : 'A draw', '']}, () => { after(); });
  if (!ok) playFlat(B, after);
}
function playFlat(B, after) {
  const f = $('floor'), els = {};
  let h = '<div class="mid"></div>';
  for (const u of B.units) h += tokenHtml('b' + u.uid, u.cid, u.star, u.side, 'fighting', u.c, u.r, true);
  f.innerHTML = h;
  for (const u of B.units) els[u.uid] = f.querySelector(`[data-k="b${u.uid}"]`);
  let evN = B.events.length, acc = 0, last = performance.now();
  const known = new Set(B.units.map(u => u.uid)), byUid = uid => B.units.find(v => v.uid === uid);
  const floatAt = (u, txt, cls = '') => { if (!u) return; const d = document.createElement('div'); d.className = 'fl ' + cls; d.textContent = txt; d.style.left = (u.c + .5) * CS + 'px'; d.style.top = u.r * CS + 'px'; f.appendChild(d); setTimeout(() => d.remove(), 900); };
  const frame = now => {
    const dt = Math.min(.1, (now - last) / 1000); last = now; acc += dt * playSpeed;
    while (acc >= .05 && !B.over) { B.step(.05); acc -= .05; }
    for (const u of B.units) if (!known.has(u.uid)) { known.add(u.uid); f.insertAdjacentHTML('beforeend', tokenHtml('b' + u.uid, u.cid, u.star, u.side, 'fighting', u.c, u.r, true)); els[u.uid] = f.lastElementChild; }
    if (B.events.length < evN) evN = Math.max(0, evN - 1000);
    for (; evN < B.events.length; evN++) {
      const e = B.events[evN], u = byUid(e.u);
      if (e.t === 'dmg' && (e.how === 'ab' || e.n >= 150)) floatAt(u, e.n, e.how === 'ab' ? 'big' : '');
      else if (e.t === 'heal' && e.n >= 40) floatAt(u, '+' + e.n, 'he');
      else if (e.t === 'cast') { const el = els[e.u]; if (el) { el.classList.remove('cast'); void el.offsetWidth; el.classList.add('cast'); } floatAt(u, e.name, 'word'); }
      else if (e.t === 'rise') floatAt(u, 'Rises', 'word');
      if (e.t === 'dmg' && els[e.u]) { const el = els[e.u]; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
    }
    for (const u of B.units) {
      const el = els[u.uid]; if (!el) continue;
      el.style.transform = `translate(${u.c * CS}px,${u.r * CS}px)`;
      el.classList.toggle('dead', !u.alive); el.classList.toggle('stun', u.stun > 0); el.classList.toggle('hidden-u', !!u.hidden);
      const hp = el.querySelector('.hp i'), mp = el.querySelector('.mp i');
      if (hp) hp.style.width = Math.max(0, u.hp / u.maxhp * 100) + '%'; if (mp) mp.style.width = Math.min(100, u.mana / u.maxMana * 100) + '%';
    }
    if (B.over || B.t > 60) {
      if (!B.over) { B.over = true; B.winner = 'draw'; }
      banner(B.winner === 'A' ? 'The Oracle is answered' : B.winner === 'B' ? 'Defeat' : 'A draw'); setTimeout(after, 1100); return;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ the end of the day, and the menu
function resultModal() {
  const won = rec.tries.includes('win'), line = O.shareLine(P, rec.tries);
  let answer = '';
  if (!won) {
    const r = O.solve(P, [...shelfOpen]), w = r.wins[0] || O.solve(P, P.theme.offers).wins[0];
    answer = w ? `<h3>One answer</h3><p>${Object.entries(w).map(([cid, st]) => `${esc(byId[cid].name)} ${stars(st)}`).join(', ')}, standing where the Oracle first puts them.</p>` : '';
  }
  const nu = !practice && rec.unlocked ? `<p>A new creature on the shelf opens from tomorrow, for ${rec.unlocked} solves.</p>` : '';
  const next = !practice ? `<p class="fine">A new board comes at midnight.${O.nextUnlock(store.solved) ? ` ${O.nextUnlock(store.solved) - store.solved} more solves open another shelf place.` : ''}</p>` : '';
  modal(`<h1>${won ? 'Answered' : 'Not today'}</h1><p style="text-align:center">${won ? `You found it in ${rec.tries.length} ${rec.tries.length === 1 ? 'try' : 'tries'}.` : 'Six tries are spent.'}</p>
    ${answer}<div class="share">${esc(line)}</div>
    <div class="row"><button class="btn pri" data-a="copy">Copy result</button>${navigator.share ? '<button class="btn" data-a="share">Share</button>' : ''}<button class="btn" data-a="close">Close</button></div>${nu}${next}`);
  $('box').onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'close') return close();
    if (b.dataset.a === 'copy') { try { await navigator.clipboard.writeText(line); toast('Copied.'); } catch { toast('Copying is blocked here. Select the text instead.'); } }
    if (b.dataset.a === 'share') { try { await navigator.share({text: line}); } catch {} }
  };
}
function moreModal() {
  const tw = O.TWISTS.map(t => `<li><b>${esc(t.name)}:</b> ${esc(t.txt)}</li>`).join('');
  modal(`<h2>How the Oracle works</h2>
    <div class="row" style="margin:6px 0 4px"><button class="btn pri" data-a="how">❔ Show me how, step by step</button></div>
    <p>Each day brings one fixed board and one twist. You have a purse, a few places and a short shelf. Take creatures, tap again for two stars, move them by tapping one and then a square, and consult the Oracle. The fight goes the same way for everyone, so a build that won once always wins.</p>
    <p>You get ${O.TRIES} tries. After two misses the Oracle gives a riddle. Solving opens more of the shelf: a seventh creature at 3 solves and an eighth at 7.</p>
    <h3>The twists</h3><ul style="margin:4px 0 0;padding-left:18px">${tw}</ul>
    <h3>Practise any board</h3><p class="fine">Practice doesn't count toward solves.</p>
    <div class="days">${O.THEMES.map(t => `<button class="btn" data-t="${t.id}"><b>${t.icon} ${esc(t.name)}</b><span>A calm day, every shelf place open</span></button>`).join('')}</div>
    <div class="row">${practice ? '<button class="btn pri" data-a="today">Back to today’s Oracle</button>' : ''}<button class="btn" data-a="close">Close</button></div>`);
  $('box').onclick = e => {
    const t = e.target.closest('[data-t]'); if (t) { location.search = `?theme=${t.dataset.t}&twist=calm`; return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'how') { close(); return teach(true); }
    if (b.dataset.a === 'today') location.search = ''; else close();
  };
}

// ------------------------------------------------------------------ the tutorial: the how-to sheet, then a short spotlight tour
const T = window.AgoraTut, TUT = Q.get('tut') !== '0';
if (Q.get('tut') === 'reset') T.reset();
async function teach(again) {
  if (!TUT || busy) return;
  await T.deck(ORACLE_PAGES, {title: 'The Oracle · how to play', key: 'howto-oracle', done: 'Show me'});
  if (done() && !again) return;
  const n0 = Object.keys(pick).length;
  T.coach([
    {el: '#floor', title: 'Today’s board', text: 'The enemy stands at the top. Tap any of them to read what it does. Your creatures stand below the line.'},
    {el: '#shelf', title: 'The shelf', text: 'Tap a creature to take it. Tap it again to make it two stars. Your purse is the gold shown above.', wait: () => Object.keys(pick).length > n0 || done(), doing: 'Take a creature'},
    {el: '#tries', title: 'Six tries', text: 'Each number is one of your tries. Every build can be tried once, and after two misses the Oracle gives a riddle.', skipIf: () => !document.querySelector('#tries') || !document.querySelector('#tries').offsetHeight},
    {el: () => document.querySelector('#bar [data-a="fight"]') || document.querySelector('#bar'), title: 'Consult the Oracle', text: 'When your build is ready, tap here to fight. The same build always ends the same way.', next: 'Play'},
  ], {title: 'The Oracle', key: 'coach-oracle'});
}
render();
if (done() && !practice) setTimeout(resultModal, 400);
else if (TUT && !T.seen('howto-oracle')) setTimeout(() => teach(false), 700);
