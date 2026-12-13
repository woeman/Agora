'use strict';
// =====================================================================
// GAME — run state, shop, rivals, input, the frame loop
// =====================================================================
const S = {mode: 'title', round: 0, gold: 8, rep: 20, wins: 0, army: [], shop: [], sel: null, motions: [], side: 'A', speed: 1, sound: true, cutins: true, record: [], seed: 1, streak: 0, sideSet: false};
const START_GOLD = 8;
const motion = () => MOTM[S.motions[S.round]];

// ---------------------------------------------------------------- run
// with no options, the player first chooses the form of the session (js/modes.js)
function newRun(opts) {
  if (!opts) { if (typeof showFormPick === 'function') { showFormPick(); return; } opts = {form: 'motions'}; }
  clearRun(); const seed = opts.form === 'daily' && typeof dailySeed === 'function' ? dailySeed(opts.day) : (Date.now() % 1e9) | 0; const ms = modeNewState(opts.form, seed, opts.tenets, opts.hard);
  Object.assign(S, {round: 0, gold: START_GOLD, rep: ms.rep, wins: 0, army: [], shop: [], sel: null, motions: ms.motions, side: 'A', record: [], seed, streak: 0, sideSet: false, attempt: 0, locked: false,
    form: ms.form, lvl: ms.lvl, xp: 0, tenets: [], tenetsOn: ms.tenetsOn, offer: null, lobby: ms.lobby, freeRoll: false, items: [], iOffer: null, itemRound: -1, hard: !!opts.hard, tally: {}, bestLine: null, dailyDay: opts.form === 'daily' ? opts.day : null, dRoll: 0});
  hideTitle(); startRound();
}
async function startRound() {
  modeRoundStart(); if (S.form === 'daily' && typeof dailyTwist === 'function' && S.dailyDay && dailyTwist(S.dailyDay).id === 'grant') S.gold += 2;
  const m = motion(); S.mode = 'intro'; S.sel = null; S.sideSet = false; resetFx();
  await prepArena(m); buildArena(m); preloadSplash(m);
  // a locked crowd carries over (bought slots stay empty); otherwise a fresh one. A fully bought locked crowd rolls fresh.
  if (S.form === 'parliament') S.side = defaultSide(); // in Parliament the side comes first: the crowd is drawn from your side of the House
  if (!(S.locked && S.shop && S.shop.some(Boolean))) { S.shop = rollShop(); S.locked = false; } S.side = defaultSide(); syncUnits(); layoutView(true); ui();
  showBanner(m); music('shop'); sfx('reveal'); if (typeof parlTeach === 'function') parlTeach();
}
function startShop() { S.mode = 'shop'; ui(); layoutView(); saveRun(); maybeOfferTenet(); if (typeof fnMaybeOffer === 'function') fnMaybeOffer(); if (typeof parlTeach === 'function') parlTeach(); }
function resetFx() { PT.length = 0; FX.length = 0; NUMS.length = 0; PJ.length = 0; B.ev = []; B.on = false; B.cut = null; R.flashes = []; $('subs').innerHTML = ''; $('cutin').classList.remove('on'); }
function defaultSide() { const m = motion(); let a = 0, n = 0; for (const x of S.army) { const st = m.st[x.id]; if (!st) continue; const w = x.loc === 'board' ? 2 : 1; if (st[0] === 'A') a += w; else n += w; } return n > a ? 'N' : 'A'; }
function autoSide() { if (S.sideSet || S.form === 'parliament') return; const d = defaultSide(); if (d !== S.side) { S.side = d; setTimeout(() => toast(`Your champions lean ${sideName(d)}, so you argue ${sideName(d)}. Your rivals now argue ${sideName(d === 'A' ? 'N' : 'A')}.`), 60); setTimeout(flashRival, 30); } }
function setSide(sd) { if (S.mode !== 'shop' && S.mode !== 'intro') return; if (S.side === sd) return; S.side = sd; S.sideSet = true; if (S.form === 'parliament' && S.shop) S.shop = parlFilterShop(S.shop, motion(), sd); /* crossing the floor: the crowd follows you */ sfx('rally'); syncUnits(); ui(); flashRival(); }
function flashRival() { for (const u of B.units) if (u.team === 1) { u.flash = 1; fxAdd({k: 'ring', x: u.x, z: u.z, r0: .1, r1: .7, col: '#ff6a7a', life: .5}); } }

// ---------------------------------------------------------------- shop & pool
// the pool is shared by every school in a lobby; the odds of each cost follow your level (LVL_ODDS in modes.js)
function poolLeft(id) { return POOL[CHM[id].c] - (allUsed()[id] || 0); }
function rollShop() { const sh = rollCrowd(S, motion(), allUsed(), S.form === 'daily' && typeof dailyRng === 'function' ? dailyRng() : rnd); return S.form === 'parliament' ? parlFilterShop(sh, motion(), S.side) : sh; }
// thinkers who held a view on the motion (either side) turn up a little more often; the weight is side-blind on purpose
const RELEVANT_W = 1.5;
function pickRelevant(ids, m) { if (!m) return pick(ids); const w = ids.map(id => m.st[id] ? RELEVANT_W : 1), tot = w.reduce((a, b) => a + b, 0); let r = rnd() * tot; for (let i = 0; i < ids.length; i++) { r -= w[i]; if (r < 0) return ids[i]; } return ids[ids.length - 1]; }
const onBoard = () => S.army.filter(a => a.loc === 'board');
function freeBench() { for (let i = 0; i < BENCHN; i++) if (!S.army.some(a => a.loc === 'bench' && a.c === i)) return i; return -1; }
function buy(i) {
  if (S.mode !== 'shop' && S.mode !== 'intro') return; const id = S.shop[i]; if (!id) return; const d = CHM[id], pc = typeof shopPrice === 'function' ? shopPrice(id) : d.c;
  if (S.gold < pc) { toast(`${d.short} costs ${pc} obol${pc > 1 ? 's' : ''}.${pc > d.c ? ' Crossbenchers drive a harder bargain.' : ' Thinking is free; thinkers are not.'}`); sfx('wrong'); return; }
  const three = S.army.filter(a => a.id === id && a.star === 1).length >= 2; const c = freeBench();
  if (c < 0 && !three) { toast('Bench full. Even the waiting room has a waiting list.'); sfx('wrong'); return; }
  S.gold -= pc; S.shop[i] = null; sfx('buy'); hapt('recruit');
  if (c >= 0) S.army.push({id, star: 1, loc: 'bench', c, r: 0}); else S.army.push({id, star: 1, loc: 'bench', c: -1, r: 0});
  combine(); autoSide(); syncUnits(); ui(); saveRun();
}
function combine() {
  for (let pass = 0; pass < 3; pass++) { let did = false;
    for (const d of CH) for (const st of [1, 2]) { const set = S.army.filter(a => a.id === d.id && a.star === st); if (set.length < 3) continue;
      set.sort((a, b) => (b.loc === 'board') - (a.loc === 'board') || (b.c >= 0) - (a.c >= 0)); const three = set.slice(0, 3), keep = three[0];
      for (const a of three) if (a !== keep) { if (a.items && a.items.length) (S.items = S.items || []).push(...a.items); S.army.splice(S.army.indexOf(a), 1); }
      keep.star = st + 1; if (keep.loc === 'bench' && keep.c < 0) keep.c = freeBench();
      did = true; S.combined = keep; sfx('combine'); }
    if (!did) break; }
  S.army = S.army.filter(a => a.c >= 0 || a.loc === 'board');
}
function sellArmy(a) { if (S.mode !== 'shop' && S.mode !== 'intro') return; const v = CHM[a.id].c * 3 ** (a.star - 1); S.gold += v; if (a.items && a.items.length) (S.items = S.items || []).push(...a.items); S.army.splice(S.army.indexOf(a), 1); S.sel = null; sfx('coin'); hapt('sell'); toast(`Sold ${CHM[a.id].short} for ${v}. They’re calling it a sabbatical.`); autoSide(); syncUnits(); ui(); saveRun(); }
function refresh() { if (S.mode !== 'shop' && S.mode !== 'intro') return; if (S.freeRoll) S.freeRoll = false; else { if (S.gold < 2) { toast('A fresh crowd costs 2 obols. Philosophers don’t loiter for free.'); sfx('wrong'); return; } S.gold -= 2; } S.locked = false; S.shop = rollShop(); sfx('shuffle'); if (typeof crowdQuip === 'function') crowdQuip(); ui(); saveRun(); }
function toggleLock() { if (S.mode !== 'shop' && S.mode !== 'intro') return; S.locked = !S.locked; sfx(S.locked ? 'place' : 'shuffle'); hapt('tick'); toast(S.locked ? 'Crowd locked: these thinkers will wait for you next round.' : 'Crowd unlocked.'); ui(); saveRun(); }
function moveArmy(a, loc, c, r) {
  const lim = floorLimit(); const other = S.army.find(x => x !== a && x.loc === loc && x.c === c && (loc === 'bench' || x.r === r));
  if (loc === 'board' && a.loc !== 'board' && !other && onBoard().length >= lim) { toast(`Only ${lim} may take the floor. Fire regulations.`); sfx('wrong'); return false; }
  if (other) { other.loc = a.loc; other.c = a.c; other.r = a.r; }
  a.loc = loc; a.c = c; a.r = r; sfx('place'); hapt('place'); return true;
}
function autoFill() { const lim = floorLimit(); const bench = S.army.filter(a => a.loc === 'bench').sort((a, b) => b.star * 10 + CHM[b.id].c - (a.star * 10 + CHM[a.id].c));
  for (const a of bench) { if (onBoard().length >= lim) break; const melee = CHM[a.id].r === 'bulwark' || CHM[a.id].r === 'questioner' || CHM[a.id].r === 'agitator'; const rows = melee ? OWN_ROWS : OWN_ROWS.slice().reverse();
    let spot = null; for (const r of rows) { for (const c of COL_ORDER) if (!S.army.some(x => x.loc === 'board' && x.c === c && x.r === r)) { spot = [c, r]; break; } if (spot) break; } if (spot) { a.loc = 'board'; a.c = spot[0]; a.r = spot[1]; } } }

// ---------------------------------------------------------------- rivals: the champions who held the other side
function rivalTeam(round, side) {
  const m = MOTM[S.motions[round]], rs = side === 'A' ? 'N' : 'A'; const r = srng(S.seed + round * 977 + (side === 'A' ? 1 : 2)); const n = LIMIT[round];
  const exp = [1.4, 1.7, 2, 2.4, 2.7, 3, 3.3, 3.6, 4, 4.4][round];
  const maxC = [2, 3, 3, 4, 4, 5, 5, 5, 5, 5][round], topN = round >= 7 ? 9 : 1;
  const ranked = CH.filter(c => m.st[c.id] && m.st[c.id][0] === rs).map(c => ({c, k: Math.abs(c.c - exp) + r() * 1.6})).sort((a, b) => a.k - b.k).map(x => x.c);
  const team = []; let tops = 0; for (const c of ranked) { if (team.length >= n || c.c > maxC) continue; if (c.c === maxC && maxC >= 4) { if (tops >= topN) continue; tops++; } team.push(c); }
  if (team.length < n) { const facs = new Set(team.map(c => c.f)); const fill = CH.filter(c => !team.includes(c) && c.c < maxC + (round >= 7 ? 1 : 0) && !(m.st[c.id] && m.st[c.id][0] === side)).map(c => ({c, k: (facs.has(c.f) ? 0 : 2) + Math.abs(c.c - exp) * .6 + r() * 1.5})).sort((a, b) => a.k - b.k).map(x => x.c); while (team.length < n && fill.length) team.push(fill.shift()); }
  const list = team.map(c => ({id: c.id, star: 1, c}));
  const target = RIVALPOW[round] * (S.hard ? 1 + .05 * round : 1); const pw = () => list.reduce((s, x) => s + x.c.c * 3 ** (x.star - 1), 0);
  const cap = round >= 8 || (S.hard && round >= 6) ? 3 : round >= 3 ? 2 : 1; let guard = 0;
  while (pw() < target * .92 && guard++ < 40) { const cand = list.filter(x => x.star < cap).sort((a, b) => a.c.c * 3 ** (a.star - 1) - b.c.c * 3 ** (b.star - 1)); if (!cand.length) break; const x = cand[0]; if (pw() + x.c.c * 3 ** (x.star - 1) * 2 > target * 1.25) break; x.star++; }
  const mul = clamp(Math.sqrt(target / pw()), .7, 1.35) / 1.12; // rivals all argue with Conviction, so trim them a little
  // placement: melee to the front row (HALF − 1) and forward-most rows, ranged from the back row (0)
  const melee = list.filter(x => ['bulwark', 'questioner', 'agitator'].includes(x.c.r)), ranged = list.filter(x => !melee.includes(x));
  const used = new Set(); const place = (x, rows) => { for (const row of rows) for (const c of COL_ORDER) if (!used.has(c + ',' + row)) { used.add(c + ',' + row); x.cc = c; x.rr = row; return; } };
  for (const x of melee) place(x, RIVAL_ROWS); for (const x of ranged) place(x, RIVAL_ROWS.slice().reverse());
  // footnotes: as many components as you have had by now; on Rigorous, more, and always the right recipe
  if (typeof aiDress === 'function') aiDress(list, itemsByRound('motions', round) + (S.hard ? 1 + Math.floor(round / 2) : 0), r, S.hard ? 1 : .75);
  return {list, mul};
}
function syncUnits() {
  const units = S.army.map(a => { const u = makeUnit(a.id, a.star, 0, a.loc === 'bench' ? 0 : a.c, a.loc === 'bench' ? ROWS - 1 : a.r); u.bench = a.loc === 'bench'; u.ref = a; if (a.items && a.items.length) u.items = a.items.slice(); if (u.bench) { u.x = benchX(a.c); u.z = BENCHZ; u.fy = BENCHY; } return u; });
  const rv = S.lobby ? lobbyRivalTeam() : rivalTeam(S.round, S.side); for (const x of rv.list) { const u = makeUnit(x.id, x.star, 1, x.cc, x.rr); if (x.items && x.items.length) u.items = x.items.slice(); u.maxHp = Math.round(u.maxHp * rv.mul); u.hp = u.hpLag = u.maxHp; u.atk *= rv.mul; units.push(u); }
  B.units = units; for (const u of units) { const st = motion().st[u.id]; u.side = st ? st[0] : null; const my = u.team === 0 ? S.side : (S.side === 'A' ? 'N' : 'A'); u.conv = !!(st && st[0] === my); }
  if (S.combined) { const u = units.find(x => x.ref === S.combined); if (u) starUp(u); S.combined = null; }
  TT[0] = teamTiers(units.filter(u => u.team === 0 && !u.bench)); TT[1] = teamTiers(units.filter(u => u.team === 1));
}
function starUp(u) { u.ascAt = R.t; hapt(u.star >= 3 ? 'ascend' : 'upgrade'); if (typeof arenaEvent === 'function') arenaEvent('ascend', {u}); ascendCard(u.d, u.star);
  if (!RM) for (let i = 0; i < 10; i++) later2(.12 * i, () => { const [x, y, z] = wpos(u, rr(.1, 1.3)); part({x: x + rr(-.4, .4), y, z, vy: rr(.8, 1.6), life: 1.1, col: u.star >= 3 ? '#ffd870' : FACTIONS[u.d.f].col, k: 'glow', s: .05}); });
  starBurst(u); }
// cosmetic timers (shop time, not simulation time)
function later2(t, f) { setTimeout(f, t * 1000); }
function starBurst(u) { const col = u.star >= 3 ? '#ffd870' : '#e8eef8'; fxAdd({k: 'pillar', x: u.x, z: u.z, col, life: 1, w: .5}); const [x, y, z] = wpos(u, .7); burst(x, y, z, col, 30, 3); part({x, y, z, life: .6, col, k: 'flare', s: 1.6}); fxAdd({k: 'ring', x: u.x, z: u.z, h: u.fy, r0: .2, r1: 1.2, col, life: .6}); flash(col, .12); }

// ---------------------------------------------------------------- the debate
function fight() {
  if (S.mode !== 'shop' && S.mode !== 'intro') return; hideBanner();
  if (onBoard().length < floorLimit()) autoFill(); if (!onBoard().length) { toast('Buy a champion first, then place them on your side of the floor.'); return; }
  if ($('tenetPick') && $('tenetPick').classList.contains('show')) return;
  syncUnits(); S.mode = 'battle'; S.sel = null; resetFx(); layoutView(); ui(); setLayers(); music('battle'); sfx('horn');
  const m = motion(); applyTenets(B.units, 0, S.tenets, m, S.side); if (S.lobby) { const o = oppOf(); if (o) applyTenets(B.units, 1, o.p.tenets, m, S.side); lobbyFightsStart(); }
  S.battleSeed = battleSeed(); startBattle(B.units, m, S.side, S.battleSeed); B.said = []; showVs(m); B.hold = 1.15;
  flash(m.light, .18, .5); for (const u of alive()) if (u.conv) { fxAdd({k: 'ring', x: u.x, z: u.z, r0: .1, r1: .9, col: SIDEC[u.side], life: .7}); }
  preloadCuts();
}
// each debate has its own seed, derived from the run seed, the round and how many times it has been fought
function battleSeed() { return hashStr(S.seed + ':' + S.round + ':' + (S.attempt || 0)) % 2147483646; }
function endBattle(win) {
  if (S.mode !== 'battle') return; S.mode = 'result'; B.on = false; B.winTeam = win ? 0 : 1; B.endT = R.t; const m = motion(); hapt(win ? 'win' : 'loss');
  const left = B.units.filter(u => u.team === 1 && !u.dead).length; let loss = win ? 0 : 1 + Math.ceil(left / 2) + Math.floor(S.round / 4);
  if (S.lobby) { // a lobby: reputation lost = the round's base + the champions left standing (lobbyFinish in modes.js)
    const standing = t => B.units.filter(u => u.team === t && !u.dead && !u.bench).map(u => ({id: u.id, star: u.star})); const before = S.rep; lobbyFinish(win, standing(0), standing(1)); loss = before - S.rep; if (win) S.wins++; }
  else { S.rep -= loss; if (win) { S.wins++; S.streak = Math.max(1, S.streak + 1); } else S.streak = Math.min(-1, S.streak - 1); }
  if (!win && hasTenet(S, 'dialectic')) { addXp(S, 4); S.gold += 2; }
  const interest = Math.min(interestCap(S), Math.floor(S.gold / 10)); const rf = tier(0, 'reformer') >= 2 ? 1 : 0; const entOb = (B.ent ? B.ent.all[0] : []).reduce((n, id) => n + ((ALLIANCES.find(a => a.id === id) || {fx: {}}).fx.obol || 0), 0); B.entObols = entOb;
  const inc = 5 + interest + (win ? 1 : 0) + rf + B.obols + B.ruleObols + entOb + (B.docObols || 0) + (S.lobby ? streakGold(S.streak) : 0); S.gold += inc;
  let best = null, bv = -1; for (const u of B.units) if (u.team === 0 && (B.stats[u.uid] || 0) > bv) { bv = B.stats[u.uid] || 0; best = u; }
  const said = []; const seen = new Set(); for (const u of B.units) { const st = m.st[u.id]; if (!st || seen.has(u.id)) continue; seen.add(u.id); said.push({id: u.id, side: st[0], line: st[1], team: u.team, conv: u.conv}); }
  const carried = win ? S.side : (S.side === 'A' ? 'N' : 'A');
  S.record.push({m: m.id, side: S.side, win, carried, said: said.map(x => [x.id, x.side])});
  // the session's running tally, for the closing recap (presentation only)
  { const T = S.tally || (S.tally = {}); for (const u of B.units) { if (u.team !== 0 || u.bench) continue; const t = T[u.id] || (T[u.id] = {dmg: 0, taken: 0, blk: 0, ko: 0, n: 0, best: 0});
    const dm = B.stats[u.uid] || 0; t.dmg += dm; t.best = Math.max(t.best, dm); t.taken += (B.rep.taken[u.uid] || 0); t.blk += ((B.rep.blk || {})[u.uid] || 0); t.ko += (B.rep.kos[u.uid] || 0); t.n++; } }
  showResult({win, loss, inc, interest, best, bv, said, carried, m, timeout: B.timeout, obols: B.obols + B.ruleObols});
  music('result', win); saveRun();
}
async function nextRound() {
  if (S.mode !== 'result' || nextRound.busy) return;
  if (S.lobby) { nextRound.busy = true; try { if (S._lobbyDone) await S._lobbyDone; } finally { nextRound.busy = false; } $('result').classList.remove('show'); if (!meP().alive || aliveP(S.lobby).length <= 1) { finalScreen(); return; } S.round++; startRound(); return; }
  $('result').classList.remove('show'); if (S.rep <= 0 || lastRound()) { finalScreen(); return; } S.round++; startRound(); }

// developer check: run one battle synchronously in the page, with every visual effect live, and return the
// digest. tools/test.js compares it with the headless simulator to prove the two run the same battle.
function simBattleSync({a, b, motion = 'god', side = 'A', seed = 1, maxT = 70, gold = 0}) {
  const keep = {mode: S.mode, units: B.units, gold: S.gold, side: S.side}; S.mode = 'simcheck'; S.gold = gold; S.side = side; let done = null;
  const units = simUnits(a, b); startBattle(units, MOTM[motion], side, seed); B.onEnd = w => { done = {win: w}; };
  let guard = 0; while (!done && guard++ < maxT / SIM_DT) { if (B.cut) { const f = B.cut.fn; B.cut = null; f(); } battleStep(SIM_DT); }
  const out = {win: done ? done.win : null, t: +B.t.toFixed(2), hash: battleDigest(units), rngCalls: SIMRNG.calls};
  B.on = false; B.onEnd = null; B.units = keep.units; S.mode = keep.mode; S.gold = keep.gold; S.side = keep.side; resetFx(); return out;
}

// ---------------------------------------------------------------- saves & settings
function saveRun() { store.set('run', {v: RUN_VERSION, round: S.round, gold: S.gold, rep: S.rep, wins: S.wins, army: S.army, shop: S.shop, motions: S.motions, side: S.side, record: S.record, seed: S.seed, streak: S.streak, attempt: S.attempt || 0, lvl: S.lvl, xp: S.xp, locked: S.locked, form: S.form, tenets: S.tenets, tenetsOn: S.tenetsOn, offer: S.offer, lobby: S.lobby, freeRoll: S.freeRoll, items: S.items || [], iOffer: S.iOffer || null, itemRound: S.itemRound ?? -1, hard: !!S.hard, dailyDay: S.dailyDay || null, dRoll: S.dRoll || 0, tally: S.tally || {}, bestLine: S.bestLine || null}); }
function clearRun() { store.del('run'); }
function loadRun() { const r = migrateRun(store.get('run')); return validRun(r, CHM, MOTM) ? r : null; }
async function continueRun() { const r = loadRun(); if (!r) { newRun(); return; } Object.assign(S, {dailyDay: r.dailyDay || null, dRoll: r.dRoll || 0, round: r.round, gold: r.gold, rep: r.rep, wins: r.wins, army: r.army, motions: r.motions, side: r.side, record: r.record || [], seed: r.seed, streak: r.streak || 0, attempt: r.attempt || 0, locked: !!r.locked, sel: null,
    form: FORMS[r.form] ? r.form : 'motions', lvl: r.lvl || LIMIT[r.round] || START_LVL, xp: r.xp || 0, tenets: r.tenets || [], tenetsOn: !!r.tenetsOn, offer: r.offer || null, lobby: r.lobby || null, freeRoll: !!r.freeRoll, items: r.items || [], iOffer: r.iOffer || null, itemRound: r.itemRound ?? -1, hard: !!r.hard, tally: r.tally || {}, bestLine: r.bestLine || null, _lobbyDone: null, _aiDone: null});
  // a lobby saved after its debate was heard resumes at the next round
  if (S.lobby && S.lobby.results.some(x => x.round === S.round)) { hideTitle(); meSync(); lobbyEliminate(S.lobby, S.round); S.rep = meP().hp; if (!meP().alive || aliveP(S.lobby).length <= 1) { finalScreen(); return; } S.round++; startRound(); return; }
  hideTitle(); const m = motion(); S.mode = 'intro'; await prepArena(m); buildArena(m); preloadSplash(m); S.shop = r.shop && r.shop.length ? r.shop : rollShop(); syncUnits(); layoutView(true); ui(); showBanner(m); music('shop'); }

// ---------------------------------------------------------------- view framing
// what each view must show, in world units: the dais (z = ±FLOORZ), the bench ledge (to FLOORZ + 1.3) and the heads of the rival back row (z = −HALF)
const SHOPBOX = [[-3.9, 0, -FLOORZ], [3.9, 0, -FLOORZ], [-4.5, -.6, FLOORZ + 1.2], [4.5, -.6, FLOORZ + 1.2], [-3, 1.55, -HALF], [3, 1.55, -HALF]];
const BATTLEBOX = [[-4.15, 0, -FLOORZ], [4.15, 0, -FLOORZ], [-4.3, -.35, FLOORZ + .5], [4.3, -.35, FLOORZ + .5], [-3, 1.6, -HALF], [3, 1.6, -HALF]];
function layoutView(snap) {
  const W = R.W, H = R.H; const wide = W >= 980; const top = 58; let tv;
  if (S.mode === 'battle' || S.mode === 'result') tv = fitBox(BATTLEBOX, {x: wide ? 96 : 4, y: top + 42, w: W - (wide ? 192 : 8), h: H - top - 42 - (wide ? 112 : 150)});
  else if (S.mode === 'title' || S.mode === 'final') tv = fitBox(SHOPBOX, {x: 0, y: 0, w: W, h: H});
  else if (wide) { const shopH = $('shop').offsetHeight || 200; const tl = $('traits'), sd = $('side'); const lx = tl && tl.offsetWidth ? tl.offsetLeft + tl.offsetWidth + 10 : 236, rx = sd && sd.offsetWidth ? W - sd.offsetLeft + 10 : 342;
    tv = fitBox(SHOPBOX, {x: lx, y: top + 6, w: W - lx - rx, h: H - top - shopH - 20}); }
  else { const shopH = $('shop').offsetHeight || 210; tv = fitBox(SHOPBOX, {x: 6, y: top + 50, w: W - 12, h: H - top - 50 - shopH - 8}); }
  R.tv = tv; if (snap) R.view = {...tv};
}

// ---------------------------------------------------------------- input
const IN = {drag: null, hover: null, hoverTile: null, px: 0, py: 0, pid: null, touch: false, lp: null};
// an interrupted gesture: the champion returns to where it stood; nothing is bought, sold or moved
function cancelDrag(keepSel) { if (IN.lp) { clearTimeout(IN.lp); IN.lp = null; } const d = IN.drag; IN.drag = null; IN.hoverTile = null; IN.pid = null; $('shop').classList.remove('sellzone'); if (d) { syncUnits(); if (keepSel) S.sel = B.units.find(x => x.ref === d.u.ref) || null; } }
function unitScreen(u) { if (figReady(u.id)) return figBox(u); const k = proj(u.x, (u.fy || 0), u.z)[2]; const w = TOK_WU * k, h = w * TOKH / TOKW; const p = proj(u.x, (u.fy || 0) + (u.lift || 0), u.z); return {x: p[0] - w / 2, y: p[1] - h + w * .05, w, h}; }
function unitAt(px, py) { const [bx, by] = fromScreen(px, py); const list = B.units.filter(u => !u.dead).sort((a, b) => b.z - a.z); for (const u of list) { const r = unitScreen(u); if (bx >= r.x + r.w * .08 && bx <= r.x + r.w * .92 && by >= r.y + r.h * .06 && by <= r.y + r.h) return u; } return null; }
function spotAt(px, py) { const [bx, by] = fromScreen(px, py); const p = unproj(bx, by, 0); const c = Math.round(p[0] + (COLS - 1) / 2), r = Math.round(p[2] + (ROWS - 1) / 2); if (c >= 0 && c < COLS && r >= 0 && r < ROWS && Math.abs(p[0]) < COLS / 2 + .1 && Math.abs(p[2]) < HALF + .1) return {loc: 'board', c, r};
  const q = unproj(bx, by, BENCHY); if (q[2] > BENCHZ - .6 && q[2] < BENCHZ + .7) { const i = Math.round(q[0] + (BENCHN - 1) / 2); if (i >= 0 && i < BENCHN) return {loc: 'bench', c: i, r: 0}; } return null; }
function initInput() {
  // One pointer model for mouse, pen and touch:
  //   tap own champion → select it (the floor shows where it may go) · tap a valid tile/bench slot → move it there
  //   drag → move · long-press (480 ms, no movement) → Folio · tap empty floor → deselect
  // Selling by drag works only with a mouse; on touch, selling is the hold-to-sell control (no accidental sales).
  // pointercancel (a call, a system gesture, a second finger) puts the champion back where it was.
  const cv = R.cv, planning = () => S.mode === 'shop' || S.mode === 'intro';
  const clearLP = () => { if (IN.lp) { clearTimeout(IN.lp); IN.lp = null; } };
  cv.addEventListener('pointerdown', e => {
    unlock(); if (IN.pid != null && IN.pid !== e.pointerId) { cancelDrag(); return; } // a second finger cancels
    IN.pid = e.pointerId; IN.touch = e.pointerType !== "mouse"; IN.px = IN.sx = e.clientX; IN.py = IN.sy = e.clientY;
    const u = unitAt(e.clientX, e.clientY);
    if (typeof fnTapUnit === 'function' && fnTapUnit(u)) { IN.pid = null; return; }
    if (u && u.team === 0 && planning()) {
      IN.drag = {u, sx: e.clientX, sy: e.clientY, moved: false}; cv.setPointerCapture(e.pointerId); hideBanner();
      clearLP(); IN.lp = setTimeout(() => { IN.lp = null; const d = IN.drag; if (d && !d.moved) { cancelDrag(true); hapt('tick'); openFolio(d.u.id, d.u.star); } }, 480);
      return; }
    if (u) { clearLP(); if (IN.touch) { IN.lp = setTimeout(() => { IN.lp = null; hapt('tick'); openFolio(u.id, u.star); }, 480); } S.sel = u; showInfo(u); return; }
    // tap-to-place: a champion is selected and the tap lands on a legal spot
    if (S.sel && S.sel.team === 0 && S.sel.ref && planning()) { const sp = spotAt(e.clientX, e.clientY);
      if (sp && (sp.loc === 'bench' || sp.r >= HALF)) { if (moveArmy(S.sel.ref, sp.loc, sp.c, sp.r)) { autoSide(); syncUnits(); S.sel = B.units.find(x => x.ref === S.sel.ref) || null; ui(); saveRun(); showInfo(S.sel); } return; }
      if (sp && sp.r < HALF) { toast('That half belongs to your rivals. Respect the dialectic.'); hapt('wrong'); return; } }
    S.sel = null; showInfo(null); });
  cv.addEventListener('pointermove', e => { if (IN.pid != null && e.pointerId !== IN.pid) return; IN.px = e.clientX; IN.py = e.clientY; const d = IN.drag;
    if (IN.lp && Math.hypot(e.clientX - IN.sx, e.clientY - IN.sy) > 10) clearLP();
    if (d) { if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > (IN.touch ? 10 : 6)) { d.moved = true; clearLP(); sfx('place'); S.sel = d.u; }
      if (d.moved) { const [bx, by] = fromScreen(e.clientX, e.clientY); const p = unproj(bx, by + (IN.touch ? 60 : 30), 0); d.u.x = p[0]; d.u.z = p[2]; d.u.fy = .35; IN.hoverTile = spotAt(e.clientX, e.clientY - (IN.touch ? 30 : 0)); if (!IN.touch) $('shop').classList.toggle('sellzone', overShop(e.clientX, e.clientY)); } return; }
    if (IN.touch) return; // no hover on touch screens
    const u = unitAt(e.clientX, e.clientY); if (u !== IN.hover) { IN.hover = u; cv.style.cursor = u && u.team === 0 && S.mode !== 'battle' ? 'grab' : u ? 'pointer' : 'default'; if (!S.sel) showInfo(u, true); } });
  const up = e => { if (IN.pid != null && e.pointerId !== IN.pid) return; IN.pid = null; clearLP(); const d = IN.drag; if (!d) return; IN.drag = null; const tile = IN.hoverTile; IN.hoverTile = null; $('shop').classList.remove('sellzone');
    if (!d.moved) { S.sel = d.u; showInfo(d.u); hapt('tick'); return; }
    if (!IN.touch && overShop(e.clientX, e.clientY)) { sellArmy(d.u.ref); return; }
    const sp = IN.touch ? tile : spotAt(e.clientX, e.clientY); if (sp && (sp.loc === 'bench' || sp.r >= HALF)) moveArmy(d.u.ref, sp.loc, sp.c, sp.r); else if (sp && sp.r < HALF) { toast('That half belongs to your rivals. Respect the dialectic.'); hapt('wrong'); }
    autoSide(); syncUnits(); S.sel = B.units.find(x => x.ref === d.u.ref) || null; ui(); saveRun(); showInfo(S.sel); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => cancelDrag());
  cv.addEventListener('contextmenu', e => { if (IN.touch) e.preventDefault(); });
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase();
    if (S.mode === 'shop' || S.mode === 'intro') { if (k === 'd' || k === 'r') refresh(); else if (k === 'l') toggleLock(); else if (k === 'f' || k === 'enter') fight(); else if (k >= '1' && k <= '5') buy(+k - 1); else if (k === 'e' && S.sel && S.sel.team === 0) sellArmy(S.sel.ref); else if (k === 'a') setSide('A'); else if (k === 'n') setSide('N'); }
    else if (S.mode === 'result' && (k === 'enter' || k === ' ')) nextRound();
    if (k === 'i' && S.mode !== 'title') { const u = IN.hover || S.sel || (IN.shopHover && {id: IN.shopHover}); if (u) openFolio(u.id, u.star || 1); }
    if (k === 'escape') { if (typeof closeFolio === 'function' && closeFolio()) return; closeCodex(); hideBanner(); } });
}
function overShop(x, y) { const r = $('shop').getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }

// ---------------------------------------------------------------- unit animation & drawing
function animUnits(dt, sdt) {
  for (const u of B.units) {
    if (IN.drag && IN.drag.u === u && IN.drag.moved) continue;
    const seat = !u.bench && (S.mode === 'battle' || S.mode === 'result') && typeof parlOn === 'function' && parlOn() ? parlSeat(u) : null; // Parliament: members keep their bench seats
    const baseY = u.bench ? BENCHY : seat ? seat.fy : 0;
    const simOwned = B.on && S.mode === 'battle' && !u.bench; // the simulation sets x/z during a battle
    if (u.mv) { const t = ease(clamp(u.mv.t, 0, 1)); if (!simOwned) { u.x = lerp(cellX(u.mv.c0), cellX(u.mv.c1), t); u.z = lerp(cellZ(u.mv.r0), cellZ(u.mv.r1), t); } u.fy = baseY + Math.sin(Math.PI * t) * (u.mv.hop || .12); }
    else { const tx = u.bench ? benchX(u.ref ? u.ref.c : u.c) : seat ? seat.x : cellX(u.c), tz = u.bench ? BENCHZ : seat ? seat.z : cellZ(u.r); if (!simOwned) { u.x = lerp(u.x, tx, Math.min(1, dt * 14)); u.z = lerp(u.z, tz, Math.min(1, dt * 14)); } u.fy = lerp(u.fy || 0, baseY, Math.min(1, dt * 12)); }
    u.lev = Math.max(0, (u.lev || 0) - sdt); u.float3 = lerp(u.float3 || 0, u.lev > 0 ? .32 + Math.sin(R.t * 3 + u.ph) * .05 : 0, Math.min(1, dt * 6));
    u.lunge = Math.max(0, u.lunge - sdt * 4); u.rec = Math.max(0, u.rec - sdt * 6); u.flash = Math.max(0, u.flash - dt * 4.5); u.sq = Math.max(0, (u.sq || 0) - sdt * 5);
    if (u.dead) { if (u.dieT != null && u.dieT < 1) { u.dieT += sdt * (typeof skModel === 'function' && skModel(u.id, G.main) ? .45 : 1.25); if (rnd() < .8) { const [x, y, z] = wpos(u, rr(.2, 1.1)); part({x: x + rr(-.35, .35), y, z: z - .2, vy: rr(.6, 1.6), vx: rr(-.3, .3), life: rr(.6, 1.1), col: rnd() < .5 ? FACTIONS[u.d.f].col : '#ffc070', k: 'ember', s: rr(.025, .05), ph: rnd() * 6}); } } continue; }
    // turn a little toward the target, as a sculpture would
    const tg = u.target && !u.target.dead && S.mode === 'battle' ? u.target : null; let want = S.mode === 'battle' ? 0 : clamp(-u.x * .05, -.25, .25);
    if (tg) { let a = Math.atan2(tg.x - u.x, tg.z - u.z); if (Math.abs(a) > FACE_LIM) a = Math.sign(Math.abs(u.yaw || 0) > .2 ? u.yaw : (tg.x - u.x) || 1) * FACE_LIM; want = a; }
    let dy = want - (u.yaw || 0); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); u.yaw = (u.yaw || 0) + dy * Math.min(1, dt * 5);
    // afterimages while leaping
    if (u.mv && u.mv.hop > .5) { u.trail = u.trail || []; if (!u.trailT || R.t - u.trailT > .035) { u.trailT = R.t; const p = G.ok ? figPose(u) : {x: u.x, y: u.fy || 0, z: u.z}; u.trail.push({x: p.x, y: p.y, z: p.z, a: 0}); if (u.trail.length > 6) u.trail.shift(); } }
    if (u.trail) { for (const t of u.trail) t.a += dt * 3; u.trail = u.trail.filter(t => t.a < 1); if (!u.trail.length) u.trail = null; }
    u.hpLag = u.hpLag > u.hp ? Math.max(u.hp, u.hpLag - Math.max(u.maxHp * .5 * dt, (u.hpLag - u.hp) * dt * 2.2)) : u.hp;
    if (u.bench) continue;
    // status emitters
    if (has(u, 'burn') && rnd() < sdt * 14) { const [x, y, z] = wpos(u, rr(.2, 1)); part({x: x + rr(-.25, .25), y, z, vy: rr(.6, 1.2), life: .5, col: rnd() < .5 ? '#ff9a3a' : '#ff5a1a', k: 'glow', s: .07, s1: .01}); }
    if (u.star === 2 && rnd() < dt * 1.6) { const [x, y, z] = wpos(u, rr(.05, .3)); part({x: x + rr(-.3, .3), y, z, vy: rr(.2, .45), life: 1.1, col: FACTIONS[u.d.f].col, k: 'glow', s: .03}); }
    if (u.star === 3 && rnd() < dt * 5) { const [x, y, z] = wpos(u, rr(.1, 1.2)); part({x: x + rr(-.35, .35), y, z, vy: rr(.3, .7), life: 1, col: '#ffd870', k: 'glow', s: .04}); }
    if (u.conv && S.mode === 'battle' && rnd() < dt * 2.5) { const [x, y, z] = wpos(u, rr(.1, .4)); part({x: x + rr(-.35, .35), y, z, vy: rr(.4, .8), life: .9, col: SIDEC[u.side], k: 'glow', s: .035}); }
  }
}
function drawUnit(g, u) {
  if (u.dead) return; const dragging = IN.drag && IN.drag.u === u && IN.drag.moved;
  const baseH = u.bench ? BENCHY : 0;
  let ox = 0, oz = 0; if (u.lunge > 0) { const k = Math.sin(Math.PI * (1 - u.lunge)) * (u.rng <= 1 ? .32 : .08); ox += u.lx * k; oz += u.lz * k; } if (u.rec > 0) { ox += u.rx * u.rec * .12; oz += u.rz * u.rec * .12; }
  const bob = (S.mode === 'battle' && !u.bench ? Math.sin(R.t * 2.2 + u.ph) * .02 : 0) + (u.castT > 0 ? Math.sin(Math.PI * clamp(u.castT / .5, 0, 1)) * .18 : 0) + (dragging ? .25 : 0) + (S.sel === u || IN.hover === u ? .05 : 0);
  const X = u.x + ox, Z = u.z + oz, Y = (u.fy || 0) + bob; u.lift = bob;
  const [gx, gy, k] = proj(X, baseH, Z);
  // shadow
  const lift = Math.max(0, Y - baseH); g.save(); g.translate(gx, gy); g.scale(1, .5); const sr = (figReady(u.id) ? .32 : .42) * k * (1 - Math.min(.5, lift * .5)); const gr = g.createRadialGradient(0, 0, 0, 0, 0, sr); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(-sr, -sr, sr * 2, sr * 2); g.restore();
  // team ring
  if (u.team === 0 && u.side && !dragging) { const kk = proj(X, baseH, Z)[2]; g.save(); g.lineWidth = Math.max(2, kk * .045); if (u.conv) { g.strokeStyle = rgba('#ffd870', .85); g.shadowColor = '#ffd870'; g.shadowBlur = 8; } else { g.strokeStyle = 'rgba(150,140,160,.55)'; g.setLineDash([kk * .06, kk * .05]); }
    groundCircle(g, X, baseH + .012, Z, u.bench ? .27 : .335, 30); g.stroke(); g.restore(); }
  if (!u.bench) { const col = TEAMC[teamOf(u)]; g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(col, S.sel === u ? .95 : .55); g.lineWidth = Math.max(1.2, k * .025); groundCircle(g, X, baseH + .01, Z, figReady(u.id) ? .3 : .4, 28); g.stroke(); g.globalCompositeOperation = 'source-over'; }
  if (figReady(u.id)) { drawStage(g, u, X, baseH, Z, k); const t = figTop(u); u._bar = [t[0], t[1] + TOK_WU * k * TOKH / TOKW - TOK_WU * k * .05, TOK_WU * k * .92, TOK_WU * k * TOKH / TOKW]; return; }
  const tok = token(u.id, u.star, u.team); const w = TOK_WU * k, h = w * TOKH / TOKW; const [fx, fy] = proj(X, Y, Z);
  let lean = 0; if (u.lunge > 0) lean = Math.sin(Math.PI * (1 - u.lunge)) * .12 * Math.sign(u.lx || 1); if (u.rec > 0) lean -= u.rec * .08 * Math.sign(u.rx || 1); if (dragging) lean = Math.sin(R.t * 6) * .05;
  g.save(); g.translate(fx, fy); g.rotate(lean);
  let alpha = u.alpha ?? 1; if (u.banish > 0) alpha = .18 + .1 * Math.sin(R.t * 10);
  // aura behind
  if ((u.conv && S.mode === 'battle') || u.star === 3 || S.sel === u || IN.hover === u) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * (S.sel === u ? .9 : .5); const col = S.sel === u || IN.hover === u ? '#ffffff' : u.star === 3 ? '#ffd870' : SIDEC[u.side]; g.drawImage(silOf(tok, col), -w / 2 - w * .03, -h + w * .03, w * 1.06, h * 1.03); g.globalCompositeOperation = 'source-over'; }
  g.globalAlpha = alpha; g.drawImage(tok, -w / 2, -h + w * .05, w, h);
  if (u.flash > 0) { g.globalAlpha = Math.min(1, u.flash) * .75 * alpha; g.globalCompositeOperation = 'lighter'; g.drawImage(whiteOf(tok), -w / 2, -h + w * .05, w, h); g.globalCompositeOperation = 'source-over'; }
  if (u.charm > 0) { g.globalAlpha = .25; g.drawImage(silOf(tok, '#ff4a8a'), -w / 2, -h + w * .05, w, h); }
  if (u.empty > 0 || u.mananull > 0) { g.globalAlpha = .22; g.drawImage(silOf(tok, '#000000'), -w / 2, -h + w * .05, w, h); }
  g.restore(); g.globalAlpha = 1;
  // shield bubble
  if (u.shield > 1 && !u.bench) { const cy = fy - h * .5; g.globalCompositeOperation = 'lighter'; const r = w * .62; const gg = g.createRadialGradient(fx, cy, r * .6, fx, cy, r); gg.addColorStop(0, 'rgba(180,210,255,0)'); gg.addColorStop(.85, `rgba(190,220,255,${.16 + .06 * Math.sin(R.t * 5)})`); gg.addColorStop(1, 'rgba(220,240,255,0)'); g.fillStyle = gg; g.beginPath(); g.ellipse(fx, cy, r, r * 1.25, 0, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; }
  u._bar = [fx, fy, w, h];
}
// stage marks drawn beneath the WebGL figure: Enlightened gets a turning faction sigil on the floor,
// Ascendant a gilded sigil and a halo behind the head. Light only, so the floor stays readable.
function drawStage(g, u, X, Y, Z, k) {
  const st = u.star || 1, ak = G.ok ? ascK(u) : 0; if (st < 2 && !ak) return;
  const fc = FACTIONS[u.d.f].col, col = st === 3 ? '#ffd870' : fc, rot = R.t * (RM ? 0 : .35) + u.ph, n = st === 3 ? 12 : 6, r0 = u.bench ? .33 : .4;
  g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(col, .45 + ak * .5); g.lineWidth = Math.max(1, k * .012);
  groundCircle(g, X, Y + .012, Z, r0, 36); g.stroke();
  for (let i = 0; i < n; i++) { const a = rot + i / n * TAU, p1 = proj(X + Math.cos(a) * r0, Y + .012, Z + Math.sin(a) * r0), p2 = proj(X + Math.cos(a) * (r0 + .06), Y + .012, Z + Math.sin(a) * (r0 + .06)); g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke(); }
  if (st === 3 || ak) { const p = figPose(u), h = figH(u), c = proj(p.x, p.y + h * .86, p.z - .05), r = k * .2 * (1 + ak * .6), pulse = .55 + .15 * Math.sin(R.t * 2.4 + u.ph);
    const gr = g.createRadialGradient(c[0], c[1], r * .2, c[0], c[1], r * 1.6); gr.addColorStop(0, rgba('#fff0c0', .0)); gr.addColorStop(.55, rgba('#ffd870', .22 * pulse + ak * .3)); gr.addColorStop(1, rgba('#ffd870', 0)); g.fillStyle = gr; g.fillRect(c[0] - r * 1.6, c[1] - r * 1.6, r * 3.2, r * 3.2);
    g.strokeStyle = rgba('#ffe6a0', .5 * pulse + ak * .4); g.lineWidth = Math.max(1, k * .01); g.beginPath(); g.ellipse(c[0], c[1], r, r * .96, 0, 0, TAU); g.stroke(); }
  if (ak) { const b = proj(X, Y, Z), tp = proj(X, Y + 2.6, Z), w = k * .5 * ak; const gr = g.createLinearGradient(0, b[1], 0, tp[1]); gr.addColorStop(0, rgba(col, .45 * ak)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(b[0] - w / 2, tp[1], w, b[1] - tp[1]); }
  g.restore();
}
function drawBars(g, u) {
  if (u.dead || !u._bar || (u.bench && !figReady(u.id))) return; const [fx, fy, w, h] = u._bar; if (u.bench) { if (S.mode === 'battle' && IN.hover !== u) return; const fs = Math.max(11, Math.round(w * .12)); g.font = `700 ${fs}px Cinzel, serif`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = 3; g.strokeStyle = 'rgba(6,5,8,.9)'; const nm = u.d.short + (u.star > 1 ? ' ' + '★'.repeat(u.star) : '') + (u.side && u.team === 0 ? (u.conv ? ' ✓' : ' ✗') : ''); const ty = fy - h + w * .05; g.strokeText(nm, fx, ty); g.fillStyle = u.team === 0 && u.side ? (u.conv ? '#ffd870' : '#a8a0b4') : '#f4ead8'; g.fillText(nm, fx, ty); return; }
  const top = fy - h + w * .05 + h * .02, bw = w * .84, bh = Math.max(3.5, w * .055), bx = fx - bw / 2, by = top - bh * 2.6;
  g.fillStyle = 'rgba(6,5,8,.85)'; g.fillRect(bx - 1.5, by - 1.5, bw + 3, bh * 1.75 + 4);
  const tot = Math.max(u.maxHp, u.hp + u.shield); const hpw = bw * u.hp / tot, lagw = bw * Math.max(u.hp, u.hpLag) / tot, shw = bw * u.shield / tot;
  g.fillStyle = '#fff2dc'; g.fillRect(bx, by, lagw, bh);
  const hc = teamOf(u) === 0 ? ['#7fe0ff', '#2a9ad8'] : ['#ff8a8a', '#c8243a']; const hg = g.createLinearGradient(0, by, 0, by + bh); hg.addColorStop(0, hc[0]); hg.addColorStop(1, hc[1]); g.fillStyle = hg; g.fillRect(bx, by, hpw, bh);
  if (shw > 0) { g.fillStyle = '#f4f8ff'; g.fillRect(bx + hpw, by, Math.min(shw, bw - hpw), bh); }
  g.fillStyle = 'rgba(0,0,0,.35)'; const seg = u.maxHp > 2400 ? 500 : 250; for (let v = seg; v < tot; v += seg) g.fillRect(bx + bw * v / tot, by, 1, bh);
  const mw = bw * clamp(u.mana / u.maxMana, 0, 1); g.fillStyle = u.silence > 0 || u.mananull > 0 ? '#5a5a6a' : '#a8c4ff'; g.fillRect(bx, by + bh + 1.5, mw, bh * .55);
  if (u.items && u.items.length && typeof fnDrawPips === 'function') fnDrawPips(g, u.items, bx, by + bh * 1.6 + 5, bh);
  // stance badge
  // stance badge: which side this thinker really argued, and whether that is the side they fight for here.
  // Yours: bright with ✓ when they share your side; muted and struck through when they argue against it.
  if (u.side) { const mine = u.team === 0, txt = (u.side === 'A' ? 'AYE' : 'NAY') + (mine ? (u.conv ? ' ✓' : '') : ''); const fs = Math.max(10, Math.round(bh * 2.3)); g.font = `700 ${fs}px Cinzel, serif`; const tw = g.measureText(txt).width + 10; const x0 = bx - 2, y0 = by - fs - 5;
    g.fillStyle = u.conv ? SIDEC[u.side] : 'rgba(34,30,40,.94)'; g.fillRect(x0, y0, tw, fs + 3); if (mine && u.conv) { g.strokeStyle = '#fff3c8'; g.lineWidth = 1; g.strokeRect(x0 + .5, y0 + .5, tw - 1, fs + 2); }
    g.fillStyle = u.conv ? '#120e08' : '#8e889a'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(txt, x0 + 5, y0 + 2);
    if (mine && !u.conv) { g.strokeStyle = '#ff6a78'; g.lineWidth = Math.max(1.5, fs * .12); g.beginPath(); g.moveTo(x0 + 3, y0 + fs * .6); g.lineTo(x0 + tw - 3, y0 + fs * .6); g.stroke(); } }
  else if (u.team === 0 && S.mode !== 'battle') { const fs = Math.max(9, Math.round(bh * 2)); g.font = `600 ${fs}px Cinzel, serif`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillStyle = 'rgba(34,30,40,.85)'; const tw = g.measureText('NO STANCE').width + 8; g.fillRect(bx - 2, by - fs - 5, tw, fs + 3); g.fillStyle = '#8e889a'; g.fillText('NO STANCE', bx + 2, by - fs - 3); }
  if (u.crownM || u.crownF) { drawEmblem(g, 'crown', fx + bw * .42, by - bh * 2.2, bh * 1.5, '#ffd870'); }
  if (figReady(u.id) && (S.mode !== 'battle' || S.sel === u || IN.hover === u) && (PF.form !== 'phone' || S.sel === u || u.team === 0 && !u.bench && onBoard().length <= 3)) { const fs = Math.max(11, Math.round(bh * 2.2)); g.font = `700 ${fs}px Cinzel, serif`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = 3; g.strokeStyle = 'rgba(6,5,8,.9)'; const nm = u.d.short + (u.star > 1 ? ' ' + '★'.repeat(u.star) : ''); const ny = by - (u.side || (u.team === 0 && S.mode !== 'battle') ? Math.max(10, Math.round(bh * 2.3)) + 8 : 3); g.strokeText(nm, fx, ny); g.fillStyle = u.star === 3 ? '#ffd870' : '#f4ead8'; g.fillText(nm, fx, ny); }
  // statuses
  if (u.stun > 0) { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const a = R.t * 5 + i * TAU / 3; g.drawImage(flareSpr('#ffe8a0'), fx + Math.cos(a) * w * .32 - 7, by - 10 + Math.sin(a) * 4 - 7, 14, 14); } g.globalCompositeOperation = 'source-over'; }
  if (u.silence > 0) { g.font = `700 ${Math.round(bh * 3)}px Cinzel, serif`; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.fillText('…', fx, by - bh * 2); }
  if (u.taunt) { g.strokeStyle = 'rgba(255,170,90,.6)'; g.lineWidth = 1; }
}

// ---------------------------------------------------------------- render
function render() {
  if (typeof titleRender === 'function' && titleRender()) return; // the title is its own scene; the board behind it is not drawn
  const g = R.ctx, t = R.ctx2, dpr = R.dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#050407'; g.fillRect(0, 0, R.W, R.H);
  t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, R.cv2.width, R.cv2.height);
  const A = R.arena; if (!A) { if (G.ok) G.gl.clear(G.gl.COLOR_BUFFER_BIT); return; }
  const v = R.view; const px = ((v.ox + v.s * R.W / 2) - R.W / 2) * .06 + Math.sin(R.t * .05) * 6, py = ((v.oy + v.s * R.H / 2) - R.H / 2) * .06;
  g.drawImage(A.bg, -R.W * .04 + px, -R.H * .04 + py, R.W * 1.08, R.H * 1.08);
  arenaBack(g, A, px, py);
  if (!(A.ar && (A.ar.bespoke || A.painted))) drawRays(g);
  const sk = R.shake; R.shakeX = sk ? rr(-sk, sk) : 0; R.shakeY = sk ? rr(-sk, sk) * .7 : 0;
  const p1 = 1 + R.punch, s = v.s * p1, ox = (v.ox - R.W / 2) * p1 + R.W / 2 + R.shakeX, oy = (v.oy - R.H / 2) * p1 + R.H / 2 + R.shakeY;
  const wt = c => c.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
  wt(g); g.imageSmoothingQuality = 'high'; if (A.arch) { const M = A.archM; g.drawImage(A.arch, M.x, M.y, M.w, M.h); } g.drawImage(A.floor, 0, 0, R.W, R.H);
  arenaMid(g, A);
  if (typeof parlOn === 'function' && parlOn() && (S.mode === 'battle' || S.mode === 'result')) parlDrawChamber(g); // Parliament: the benches and the floor of the House
  drawBraziers(g);
  if (S.mode === 'shop' || S.mode === 'intro') drawPlanning(g);
  bloomed(g, wt, c => drawFx(c, 'ground'), .7); if (typeof duelDrawGround === 'function') { wt(g); duelDrawGround(g); }
  const list = [...B.units].sort((a, b) => a.z - b.z); for (const u of list) drawUnit(g, u);
  if (G.ok && G.impact > 0) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = 'rgba(6,4,10,.9)'; g.fillRect(0, 0, R.W, R.H); }
  // the figures
  if (G.ok) glRender({s, ox, oy});
  // effects above the figures
  bloomed(t, wt, c => { drawFx(c, 'top'); drawProj(c); drawParts(c); }, 1, true); if (typeof duelDrawTop === 'function') { wt(t); duelDrawTop(t); }
  wt(t); drawWeather(t); for (const u of list) drawBars(t, u);
  t.setTransform(dpr, 0, 0, dpr, 0, 0); drawNums(t);
  for (let i = R.flashes.length - 1; i >= 0; i--) { const f = R.flashes[i]; const a = f.a * (1 - f.t / f.life); t.globalCompositeOperation = 'lighter'; t.fillStyle = rgba(f.col, a); t.fillRect(0, 0, R.W, R.H); t.globalCompositeOperation = 'source-over'; }
  t.setTransform(dpr, 0, 0, dpr, 0, 0); arenaFront(t, A);
  const vg = t.createRadialGradient(R.W / 2, R.H * .5, Math.min(R.W, R.H) * .4, R.W / 2, R.H * .5, Math.max(R.W, R.H) * .72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); t.fillStyle = vg; t.fillRect(0, 0, R.W, R.H);
}
// draw a layer of effects offscreen, then add a soft glow of it (a cheap bloom from downsampled copies)
const BL = {};
function bloomed(dst, wt, draw, k, clear) {
  const W = dst.canvas.width, H = dst.canvas.height;
  const sc = Q().bloomHalf ? 2 : 1; if (BL.w !== W || BL.h !== H || BL.sc !== sc) { BL.w = W; BL.h = H; BL.sc = sc; for (const [n, d] of [['a', sc], ['b', 2 * sc], ['c', 4 * sc], ['d', 8 * sc], ['e', 16 * sc]]) { const c = BL[n] || document.createElement('canvas'); c.width = Math.max(1, Math.round(W / d)); c.height = Math.max(1, Math.round(H / d)); BL[n] = c; BL[n + 'g'] = c.getContext('2d'); } }
  // nothing to glow, or bloom switched off: draw straight into the destination (no full-screen copies)
  if ((!FX.length && !PT.length && !PJ.length) || !Q().bloom) { dst.save(); wt(dst); draw(dst); dst.restore(); dst.setTransform(1, 0, 0, 1, 0, 0); return; }
  const half = Q().bloomHalf, a = BL.ag; a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-over'; a.globalAlpha = 1; a.clearRect(0, 0, BL.a.width, BL.a.height); wt(a); if (half) { const m = a.getTransform(); a.setTransform(m.a * .5, m.b, m.c, m.d * .5, m.e * .5, m.f * .5); } draw(a); a.setTransform(1, 0, 0, 1, 0, 0);
  let prev = BL.a; for (const n of ['b', 'c', 'd', 'e']) { const c = BL[n], g = BL[n + 'g']; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.imageSmoothingEnabled = true; g.drawImage(prev, 0, 0, c.width, c.height); prev = c;
    if (n === 'd' && clear && PT.some(p => p.k === 'smoke')) { // only light should glow: dark smoke must not add opacity to a see-through layer
      const im = g.getImageData(0, 0, c.width, c.height), D = im.data; for (let i = 0; i < D.length; i += 4) { const m = Math.max(D[i], D[i + 1], D[i + 2]); if (m < 10) { D[i + 3] = 0; continue; } const f = 255 / m; D[i + 3] = D[i + 3] * m / 255; D[i] = Math.min(255, D[i] * f); D[i + 1] = Math.min(255, D[i + 1] * f); D[i + 2] = Math.min(255, D[i + 2] * f); } g.putImageData(im, 0, 0); } }
  dst.save(); dst.setTransform(1, 0, 0, 1, 0, 0); dst.imageSmoothingEnabled = true; dst.globalCompositeOperation = 'lighter';
  dst.globalAlpha = .9 * k; dst.drawImage(BL.e, 0, 0, W, H); dst.globalAlpha = .8 * k; dst.drawImage(BL.d, 0, 0, W, H);
  dst.globalAlpha = 1; dst.globalCompositeOperation = 'source-over'; if (half) dst.drawImage(BL.a, 0, 0, W, H); else dst.drawImage(BL.a, 0, 0); dst.restore();
}
function drawPlanning(g) {
  const A = R.arena; const dragging = (IN.drag && IN.drag.moved) || (S.sel && S.sel.team === 0 && S.sel.ref && (S.mode === 'shop' || S.mode === 'intro')); g.globalCompositeOperation = 'lighter';
  for (const t of A.tiles) { if (t.r < HALF) continue; const hov = IN.hoverTile && IN.hoverTile.loc === 'board' && IN.hoverTile.c === t.c && IN.hoverTile.r === t.r;
    g.beginPath(); t.q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fillStyle = hov ? 'rgba(120,200,255,.32)' : dragging ? `rgba(120,200,255,${PF.touch ? .13 + .05 * Math.sin(R.t * 4) : .07})` : 'rgba(120,200,255,.025)'; g.fill(); if (dragging && PF.touch && !hov) { g.strokeStyle = 'rgba(160,220,255,.35)'; g.lineWidth = 1; g.stroke(); } if (hov) { g.strokeStyle = 'rgba(160,220,255,.9)'; g.lineWidth = 1.5; g.stroke(); } }
  for (const b of A.bench) { const hov = IN.hoverTile && IN.hoverTile.loc === 'bench' && IN.hoverTile.c === b.i; if (!hov && !dragging) continue; g.beginPath(); b.q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fillStyle = hov ? 'rgba(255,220,150,.3)' : 'rgba(255,220,150,.06)'; g.fill(); }
  g.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- the loop
function frame(ts) {
  if (!pfShouldDraw(ts)) { requestAnimationFrame(frame); return; }
  const now = ts / 1000; let dt = Math.min(.05, now - (R.last || now)); if (R.last) pfFrame((now - R.last) * 1000); R.last = now; if (PF.paused) dt = 0; R.t += dt;
  if (G.ok) figPump();
  let sdt = dt;
  if (S.mode === 'battle' && B.on) {
    sdt = dt * S.speed;
    if (B.hold > 0) { B.hold -= dt; sdt = 0; }
    // a cut-in freezes simulated time (the cast resolves at the same instant with or without it); visuals crawl at 4%
    let simdt;
    if (B.cut) { B.cut.t -= dt; sdt *= .04; simdt = 0; if (B.cut.t <= 0) { const f = B.cut.fn; B.cut = null; f(); } }
    if (B.hitstop > 0) { B.hitstop -= dt; sdt *= .05; }
    if (B.slowmo && B.slowmo.t > 0) { B.slowmo.t -= dt; sdt *= B.slowmo.ts; }
    if (simdt === undefined) simdt = sdt;
    // fixed-step simulation: deterministic regardless of frame rate
    B.acc = (B.acc || 0) + simdt; let n = 0; while (B.acc >= SIM_DT && n++ < 40) { B.acc -= SIM_DT; battleStep(SIM_DT); }
    stepProj(sdt); updateHud();
  }
  arenaStep(dt); animUnits(dt, sdt); stepParts(sdt); stepFx(sdt); stepNums(dt); stepWeather(dt); if (G.ok) { stepGL(sdt); fvRender(dt); }
  R.shake = Math.max(0, R.shake - dt * 22); R.punch = Math.max(0, R.punch - dt * .2);
  for (let i = R.flashes.length - 1; i >= 0; i--) { R.flashes[i].t += dt; if (R.flashes[i].t >= R.flashes[i].life) R.flashes.splice(i, 1); }
  const k = Math.min(1, dt * (S.mode === 'battle' ? 1.7 : 5)); R.view.s = lerp(R.view.s, R.tv.s, k); R.view.ox = lerp(R.view.ox, R.tv.ox, k); R.view.oy = lerp(R.view.oy, R.tv.oy, k);
  render(); requestAnimationFrame(frame);
}
