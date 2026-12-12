// =====================================================================
// AGORA · BESTIARY — the session: mode picker, shop, bench, floor, rounds and the rival's armies.
// Rules of the fight live in sim.js; drawing lives in board.js.
// =====================================================================
import {MODES, KINDS, REALMS, CREATURES, byId, poolOf, realmsOf, vellumLink, MAXLVL, START_LVL, XPNEED, LVL_ODDS} from './data.js';
import {COPIES, STAR_COPIES, makePool, left, take, give, draw as drawCard} from './pool.js';
import {createBattle, traitCounts, tierOf, statsOf, rng, COLS} from './sim.js';
import {Board, BENCH} from './board.js';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const ROUNDS = 15, START_HP = 30, CARD_ART = id => 'art/' + id + '.png';
const BEST_KEY = 'agora-bestiary-best-v1';
let S = null, board = null, KEY = 1, battle = null, speed = 1;

// ------------------------------------------------------------------ start
function boot() {
  board = new Board($('#gl'), $('#ov'));
  const fit = () => { const top = $('#top').offsetHeight, dock = $('#dock').offsetHeight; const c = $('#gl'); document.documentElement.style.setProperty('--dockH', dock + 'px'); c.style.top = top + 'px'; c.style.height = (innerHeight - top - dock) + 'px'; $('#ov').style.top = top + 'px'; $('#ov').style.height = c.style.height; board.resize(innerWidth, innerHeight - top - dock); };
  addEventListener('resize', fit); new ResizeObserver(fit).observe($('#dock')); fit();
  board.onTick = dt => tick(dt);
  $('#gl').addEventListener('pointerup', e => tap(board.pick(e.clientX, e.clientY)));
  $('#bRoll').onclick = roll; $('#bXP').onclick = buyXP; $('#bFight').onclick = fight; $('#bLock').onclick = () => { S.lock = !S.lock; draw(); };
  $('#bSell').onclick = sellSel; $('#bInfo').onclick = () => S.sel && folio(S.sel.u.cid);
  $('#bCodex').onclick = codex; $('#bModes').onclick = picker; $('#bSpeed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; $('#bSpeed').textContent = speed + '×'; };
  document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) c.closest('.modal').classList.remove('show'); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.modal.show').forEach(m => m.classList.remove('show'));
    if (!S || S.phase !== 'plan' || document.querySelector('.modal.show')) return;
    if (e.key >= '1' && e.key <= '5') buy(+e.key - 1); else if (e.key === 'd' || e.key === 'D') roll(); else if (e.key === 'f' || e.key === 'F') buyXP(); else if (e.key === 'Enter') fight(); else if (e.key === 'e' || e.key === 'E') sellSel();
  });
  picker();
}

function picker() {
  const best = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
  $('#modes').innerHTML = MODES.map(m => `<button type="button" class="mode ${m.ready ? '' : 'soon'} ${m.art ? 'pic' : ''}" data-mode="${m.id}" style="--mc:${m.col}${m.art ? `;--mart:url('${new URL(m.art, location.href).href}')` : ''}" ${m.ready ? '' : 'disabled'}>
    <span class="mn">${esc(m.name)}</span><span class="ms">${esc(m.sub)}</span>
    <span class="mb">${m.ready ? (poolOf(m.id).length + ' creatures' + (best[m.id] ? ' · best: ' + (best[m.id] > ROUNDS ? 'won' : 'round ' + best[m.id]) : '')) : 'Coming next'}</span></button>`).join('');
  $('#modes').querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { $('#picker').classList.remove('show'); start(b.dataset.mode); });
  $('#picker').classList.add('show');
}

function start(mode) {
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  S = {mode, seed, R: rng(seed), round: 1, hp: START_HP, gold: 4, lvl: START_LVL, xp: 0, streak: 0, lock: false, shop: [], bench: Array(BENCH).fill(null), board: [], phase: 'plan', sel: null, log: []};
  // the rival favours one realm and one kind this session, so its armies have a shape
  const realms = realmsOf(mode); S.rivalRealm = realms[Math.floor(S.R() * realms.length)]; S.rivalKind = Object.keys(KINDS)[Math.floor(S.R() * 6)];
  S.pool = makePool(poolOf(mode)); S.rivalHold = {};
  const ones = poolOf(mode).filter(c => c.cost === 1), first = ones[Math.floor(S.R() * ones.length)].id; take(S.pool, first); S.bench[0] = unit(first, 1);
  rollShop(); draw(); banner('Round 1', 'Buy creatures, then tap one and tap a square to place it. Three alike become stronger.');
}
const unit = (cid, star) => ({key: KEY++, cid, star});

// ------------------------------------------------------------------ the shop
function rollShop() {
  const pool = poolOf(S.mode), odds = LVL_ODDS[S.lvl];
  for (const cid of S.shop) if (cid) give(S.pool, cid, 1, byId[cid].cost); // unbought cards go back into the pool
  S.shop = Array.from({length: 5}, () => {
    let x = S.R() * 100, cost = 1; for (let i = 0; i < 5; i++) { if (x < odds[i]) { cost = i + 1; break; } x -= odds[i]; }
    return drawCard(S.pool, pool, cost, S.R);
  });
}
function roll() { if (S.phase !== 'plan' || S.gold < 2) return nope('#bRoll'); S.gold -= 2; rollShop(); draw(); }
function buyXP() { if (S.phase !== 'plan' || S.gold < 4 || S.lvl >= MAXLVL) return nope('#bXP'); S.gold -= 4; gainXP(4); draw(); }
function gainXP(n) { S.xp += n; while (S.lvl < MAXLVL && S.xp >= XPNEED[S.lvl]) { S.xp -= XPNEED[S.lvl]; S.lvl++; toast('Level ' + S.lvl + ': ' + S.lvl + ' creatures on the floor'); } if (S.lvl >= MAXLVL) S.xp = 0; }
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
    if (onBoard) { S.board = S.board.filter(b => !three.includes(b.u)); S.board.push({u: up, c: onBoard.c, r: onBoard.r}); }
    else { S.board = S.board.filter(b => !three.includes(b.u)); S.bench[S.bench.indexOf(null)] = up; }
    toast(byId[cid].name + ' rises to ' + '★'.repeat(star + 1)); S.sel = null;
  }
}
const sellValue = u => byId[u.cid].cost * (u.star === 1 ? 1 : u.star === 2 ? 3 : 9) - (u.star > 1 ? 1 : 0);
function sellSel() {
  if (!S.sel || S.phase !== 'plan') return; const u = S.sel.u;
  S.gold += sellValue(u); give(S.pool, u.cid, STAR_COPIES[u.star], byId[u.cid].cost); S.bench = S.bench.map(x => x === u ? null : x); S.board = S.board.filter(b => b.u !== u); S.sel = null; draw();
}

// ------------------------------------------------------------------ tapping the floor and bench
function tap(p) {
  if (!S || S.phase !== 'plan' || !p) return;
  const here = p.zone === 'bench' ? S.bench[p.i] : (S.board.find(b => b.c === p.c && b.r === p.r) || {}).u;
  if (p.zone === 'board' && p.r < 3) { S.sel = null; draw(); return; }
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
      if (!occ && S.board.length >= S.lvl) { toast('Your floor holds ' + S.lvl + ' at level ' + S.lvl + '. Level up to place more.'); return; }
      S.bench[fromBench] = occ ? occ.u : null; if (occ) S.board = S.board.filter(b => b !== occ); S.board.push({u, c: p.c, r: p.r});
    }
  }
  S.sel = null; draw();
}

// ------------------------------------------------------------------ the rival
function rivalArmy(round) {
  const R = rng(S.seed + round * 7919), pool = poolOf(S.mode);
  const n = Math.min(9, 2 + Math.floor(round * .55)), lvl = Math.min(MAXLVL, 2 + Math.floor(round / 2)), odds = LVL_ODDS[lvl];
  const army = [];
  for (let k = 0; k < n; k++) {
    let x = R() * 100, cost = 1; for (let i = 0; i < 5; i++) { if (x < odds[i]) { cost = i + 1; break; } x -= odds[i]; }
    let opts = pool.filter(c => c.cost === cost); const fav = opts.filter(c => c.realm === S.rivalRealm || c.kinds.includes(S.rivalKind));
    if (fav.length && R() < .6) opts = fav;
    const d = opts[Math.floor(R() * opts.length)];
    const star = R() < Math.min(.7, Math.max(0, (round - 2) * .07)) ? (round >= 12 && R() < .25 ? 3 : 2) : 1;
    army.push({cid: d.id, star});
  }
  // melee in front, reach in the middle, ranged at the back; spread across the columns
  const rows = {0: [], 1: [], 2: []}; for (const a of army) { const rg = byId[a.cid].range; rows[rg >= 3 ? 0 : rg === 2 ? 1 : 2].push(a); }
  const out = []; for (const r of [2, 1, 0]) { const list = rows[r]; const start = Math.floor((COLS - Math.min(COLS, list.length)) / 2); list.forEach((a, i) => { const rr = i < COLS ? r : (r === 0 ? 1 : r - 1); out.push({...a, c: (start + i) % COLS, r: rr}); }); }
  // no two on one square
  const seen = new Set(); return out.filter(a => { const k = a.c + ',' + a.r; if (seen.has(k)) { for (let c = 0; c < COLS; c++) for (let r = 0; r < 3; r++) if (!seen.has(c + ',' + r)) { a.c = c; a.r = r; seen.add(c + ',' + r); return true; } return false; } seen.add(k); return true; });
}

// the rival keeps its army's copies out of the shared pool until its next army replaces it
function holdRival(army) {
  for (const [cid, n] of Object.entries(S.rivalHold)) give(S.pool, cid, n, byId[cid].cost);
  S.rivalHold = {}; for (const a of army) S.rivalHold[a.cid] = (S.rivalHold[a.cid] || 0) + take(S.pool, a.cid, STAR_COPIES[a.star]);
}

// ------------------------------------------------------------------ the fight
function fight() {
  if (S.phase !== 'plan') return;
  if (!S.board.length) return toast('Place at least one creature on your half of the floor first.');
  // anything left over the floor limit goes back to the bench
  while (S.board.length > S.lvl) { const b = S.board.pop(); const i = S.bench.indexOf(null); if (i >= 0) S.bench[i] = b.u; }
  S.phase = 'fight'; S.sel = null;
  const mine = S.board.map(b => ({cid: b.u.cid, star: b.u.star, c: b.c, r: b.r})), theirs = rivalArmy(S.round);
  holdRival(theirs);
  battle = createBattle(mine, theirs, S.seed + S.round);
  board.sync(battle.units.map(u => ({key: 'b' + u.uid, cid: u.cid, star: u.star, side: u.side, zone: 'board', c: u.c, r: u.r, unit: u})), battle);
  draw();
}
function tick(dt) {
  if (!battle || !S || S.phase !== 'fight') return;
  let left = dt * speed; while (left > 0 && !battle.over) { const s = Math.min(.05, left); battle.step(s); left -= s; }
  if (battle.units.some(u => !board.figs.has('b' + u.uid))) board.sync(battle.units.map(u => ({key: 'b' + u.uid, cid: u.cid, star: u.star, side: u.side, zone: 'board', c: u.c, r: u.r, unit: u})), battle);
  board.events(battle.events.splice(0));
  if (battle.over && !S.ending) { S.ending = true; setTimeout(endFight, 900); }
}
function endFight() {
  const B = battle, won = B.winner === 'A';
  const left = B.units.filter(u => u.alive && u.side === 'B');
  const hurt = won ? 0 : Math.min(15, 2 + left.reduce((s, u) => s + u.star, 0) + Math.floor(S.round / 4));
  S.hp -= hurt; S.streak = won ? Math.max(1, S.streak + 1) : Math.min(-1, S.streak - 1);
  battle = null; S.ending = false;
  if (S.hp <= 0) return gameOver(false);
  if (won && S.round >= ROUNDS) return gameOver(true);
  S.round++; S.phase = 'plan';
  const interest = Math.min(5, Math.floor(S.gold / 10)), streak = Math.abs(S.streak) >= 3 ? (Math.abs(S.streak) >= 5 ? 2 : 1) : 0, income = 5 + interest + streak + (won ? 1 : 0);
  S.gold += income; gainXP(2); if (!S.lock) rollShop(); S.lock = false;
  draw();
  banner(won ? 'Victory' : B.winner === 'draw' ? 'Stalemate' : 'Defeat', (won ? 'The floor is yours.' : 'You lose ' + hurt + ' health.') + ' +' + income + ' gold' + (interest ? ' (' + interest + ' interest)' : '') + '. Round ' + S.round + ' of ' + ROUNDS + '.');
}
function gameOver(win) {
  S.phase = 'over';
  const best = JSON.parse(localStorage.getItem(BEST_KEY) || '{}'), reached = win ? ROUNDS + 1 : S.round;
  if (reached > (best[S.mode] || 0)) { best[S.mode] = reached; localStorage.setItem(BEST_KEY, JSON.stringify(best)); }
  draw();
  $('#overT').textContent = win ? 'The bestiary is yours' : 'Your menagerie scatters';
  $('#overP').textContent = win ? 'You held the floor for all ' + ROUNDS + ' rounds of ' + MODES.find(m => m.id === S.mode).name + '.' : 'You fell in round ' + S.round + ' of ' + ROUNDS + '.';
  $('#over').classList.add('show');
}

// ------------------------------------------------------------------ drawing the panels
function draw() {
  if (!S) return;
  const mode = MODES.find(m => m.id === S.mode);
  $('#mName').textContent = mode.name;
  $('#rd').textContent = S.round + '/' + ROUNDS; $('#hp').textContent = Math.max(0, S.hp); $('#gd').textContent = S.gold;
  $('#lv').textContent = S.lvl; $('#xp').textContent = S.lvl >= MAXLVL ? 'max' : S.xp + '/' + XPNEED[S.lvl];
  $('#cnt').textContent = S.board.length + '/' + S.lvl;
  const plan = S.phase === 'plan';
  document.body.classList.toggle('fighting', !plan);
  $('#bRoll').disabled = !plan || S.gold < 2; $('#bXP').disabled = !plan || S.gold < 4 || S.lvl >= MAXLVL; $('#bFight').disabled = !plan;
  $('#bLock').classList.toggle('on', S.lock); $('#bLock').setAttribute('aria-pressed', S.lock);
  // shop
  $('#cards').innerHTML = S.shop.map((cid, i) => {
    if (!cid) return `<div class="card gone">Bought</div>`;
    const d = byId[cid], have = all().filter(u => u.cid === cid).length;
    return `<button type="button" class="card c${d.cost} ${S.gold < d.cost ? 'poor' : ''}" data-i="${i}" style="--k1:${KINDS[d.kinds[0]].col};--rc:${REALMS[d.realm].col}">
      <span class="art" style="--a:${d.look[0]};--b:${d.look[1]}"><img src="${CARD_ART(cid)}" alt="" loading="lazy" onerror="this.remove()"></span>
      <span class="cn">${esc(d.name)}</span><span class="cost">${d.cost}</span>
      <span class="ct">${[d.realm, ...d.kinds].map(k => `<i style="--c:${(KINDS[k] || REALMS[k]).col}">${esc((KINDS[k] || REALMS[k]).name)}</i>`).join('')}</span>
      ${have ? `<span class="have">${'●'.repeat(Math.min(have, 2))}</span>` : ''}</button>`;
  }).join('');
  $('#cards').querySelectorAll('.card[data-i]').forEach(b => { b.onclick = () => buy(+b.dataset.i); b.oncontextmenu = e => { e.preventDefault(); folio(S.shop[+b.dataset.i]); }; });
  // synergies
  const n = traitCounts(S.board.map(b => b.u));
  const keys = Object.keys(n).sort((a, b) => tierOf(b, n[b]) - tierOf(a, n[a]) || n[b] - n[a]);
  $('#syn').innerHTML = keys.length ? keys.map(k => { const T = KINDS[k] || REALMS[k], t = tierOf(k, n[k]); return `<button type="button" class="sy ${t ? 'on' : ''}" data-k="${k}" style="--c:${T.col}" title="${esc(T.txt.join(' · '))}"><b>${n[k]}</b>${esc(T.name)}<small>${T.th.join(' · ')}</small></button>`; }).join('') : '<span class="empty">Synergies show here as you place creatures.</span>';
  $('#syn').querySelectorAll('.sy').forEach(b => b.onclick = () => trait(b.dataset.k));
  // selection
  const sel = S.sel && S.sel.u;
  $('#selbar').hidden = !sel || !plan;
  if (sel) { const d = byId[sel.cid]; $('#selN').textContent = d.name + ' ' + '★'.repeat(sel.star); $('#bSell').textContent = 'Sell · ' + sellValue(sel); }
  // the floor
  if (plan) {
    board.sync([...S.bench.map((u, i) => u && {key: u.key, cid: u.cid, star: u.star, side: 'A', zone: 'bench', i}).filter(Boolean),
      ...S.board.map(b => ({key: b.u.key, cid: b.u.cid, star: b.u.star, side: 'A', zone: 'board', c: b.c, r: b.r}))]);
    const selAt = sel && (S.board.find(b => b.u === sel) || {i: S.bench.indexOf(sel)});
    board.highlight(t => { if (selAt && ((t.zone === 'bench' && selAt.i === t.i) || (t.zone === 'board' && selAt.c === t.c && selAt.r === t.r))) return 'sel'; if (sel && t.zone === 'board' && t.r >= 3) return 'ok'; return ''; });
  } else board.highlight(() => '');
}

// ------------------------------------------------------------------ folio, codex, traits
function folio(cid) {
  const d = byId[cid], st = statsOf(cid, 1), mstate = board.hasModel(cid);
  $('#fBody').innerHTML = `<div class="fart" style="--a:${d.look[0]};--b:${d.look[1]}"><img src="${CARD_ART(cid)}" alt="" onerror="this.remove()"></div>
    <div class="ftxt"><h2>${esc(d.name)}</h2>
    <p class="tr">${[d.realm, ...d.kinds].map(k => `<i style="--c:${(KINDS[k] || REALMS[k]).col}">${esc((KINDS[k] || REALMS[k]).name)}</i>`).join('')} <span class="cost c${d.cost}">${d.cost}</span></p>
    <p class="myth">${esc(d.myth)}</p>
    <h3>${esc(d.ab.name)}</h3><p>${esc(d.ab.txt.replace('{p}', d.ab.p).replace('{n}', d.ab.n || ''))}</p>
    ${S && S.pool ? `<p class="stats">Copies left in the pool: ${left(S.pool, cid)} of ${COPIES[d.cost]}</p>` : ''}
    <p class="stats">Health ${st.hp} · Attack ${st.atk} · Range ${st.range}${st.arm ? ' · Armour ' + st.arm : ''}</p>
    <p><a class="vel" href="${vellumLink(d)}" target="_blank" rel="noopener">Read the myth in Vellum ›</a></p>
    <p class="mdl">3D model: ${mstate === 'ok' ? 'loaded from models/' + d.id + '.glb' : 'placeholder (add models/' + d.id + '.glb)'}</p></div>`;
  $('#folio').classList.add('show');
}
function codex() {
  const mode = S ? S.mode : 'europe', pool = poolOf(mode).slice().sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  $('#cxBody').innerHTML = `<h3>Realms</h3>${realmsOf(mode).map(k => `<p class="cxr" style="--c:${REALMS[k].col}"><b>${esc(REALMS[k].name)}</b> (${REALMS[k].th.join(', ')}): ${esc(REALMS[k].txt.join('; '))}</p>`).join('')}
    <h3>Kinds</h3>${Object.keys(KINDS).map(k => `<p class="cxr" style="--c:${KINDS[k].col}"><b>${esc(KINDS[k].name)}</b> (${KINDS[k].th.join(', ')}): ${esc(KINDS[k].txt.join('; '))}</p>`).join('')}
    <h3>Creatures</h3><div class="cxg">${pool.map(d => `<button type="button" class="cxc c${d.cost}" data-c="${d.id}"><span class="art" style="--a:${d.look[0]};--b:${d.look[1]}"><img src="${CARD_ART(d.id)}" alt="" loading="lazy" onerror="this.remove()"></span><span>${esc(d.name)}</span></button>`).join('')}</div>`;
  $('#cxBody').querySelectorAll('[data-c]').forEach(b => b.onclick = () => folio(b.dataset.c));
  $('#codex').classList.add('show');
}
function trait(k) {
  const T = KINDS[k] || REALMS[k], n = traitCounts(S.board.map(b => b.u))[k] || 0, t = tierOf(k, n);
  const who = (KINDS[k] ? poolOf(S.mode).filter(c => c.kinds.includes(k)) : poolOf(S.mode).filter(c => c.realm === k)).map(c => c.name).join(', ');
  toast(`${T.name} ${n}: ${T.txt.map((x, i) => (i + 1 === t ? '▶ ' : '') + T.th[i] + ': ' + x).join(' · ')}. In this region: ${who}.`, 6000);
}

// ------------------------------------------------------------------ small things
let toastT = 0;
function toast(msg, ms = 2600) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms); }
function banner(t, p) { $('#banT').textContent = t; $('#banP').textContent = p; const b = $('#banner'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function nope(sel) { const el = typeof sel === 'string' ? $(sel) : sel; if (el) { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); } }

$('#bAgain').onclick = () => { $('#over').classList.remove('show'); start(S.mode); };
$('#bOtherMode').onclick = () => { $('#over').classList.remove('show'); picker(); };
boot();
