'use strict';
// =====================================================================
// MODES — the forms a session can take, shop levels, tenets, and the Assembly (a lobby of AI schools)
//
//   The Ten Motions      the classic session: ten motions against the champions who held the other side
//   The Assembly         eight schools, you and seven AI rivals, each building from one shared pool;
//                        paired every round, reputation lost on defeat, last school standing wins
//   The Small Council    the same with four schools and a shorter fuse, for a short sitting
//
// Shop levels: every school has a level (3 to 10). The level is the number of champions it may put on the
// floor, and it sets the odds of each cost in the crowd. Study (4 obols for 4 study) raises it faster;
// every round brings some study for free.
//
// Tenets: at set rounds a school chooses one of three tenets. Each bends what a good build is (a school
// to devote to, small or great minds, a bigger floor, a richer treasury), so two sessions play differently.
//
// The first half of this file is pure rules: no DOM, no S. tools/lobby-sim.js and the debate worker load it
// beside the combat files. The page glue follows, and only runs in the browser.
// Rules: AI choices draw from seeded streams (srng), never from srnd, which belongs to the battle.
// =====================================================================

const FORMS = {
  motions: {id: 'motions', name: 'The Ten Motions', short: 'Ten Motions', players: 1, hp: 20, rounds: 10, xpRound: 2, tenetAt: [1, 4, 7],
    blurb: 'The classic session. Ten motions, each against the champions who held the other side. Lose all your reputation and your school is out-argued.'},
  assembly: {id: 'assembly', name: 'The Assembly of Eight', short: 'Assembly', players: 8, hp: 100, rounds: 0, xpRound: 2, tenetAt: [2, 8, 14],
    blurb: 'Eight schools draw from one pool of thinkers. Each round you face another school’s floor. Defeats cost reputation; the last school standing carries the Assembly.'},
  daily: {id: 'daily', name: 'The Daily Dialectic', short: 'Daily', players: 1, hp: 12, rounds: 5, xpRound: 3, tenetAt: [1, 3],
    blurb: 'Five motions and one twist, the same for everyone today. Share the result. Gloat responsibly.'},
  council: {id: 'council', name: 'The Small Council', short: 'Council', players: 4, hp: 60, rounds: 0, xpRound: 3, tenetAt: [1, 5, 10],
    blurb: 'Four schools and a shorter fuse: the Assembly for a short sitting.'},
  // a prototype (js/parliament.js): the Ten Motions played on facing benches, with spells for arguments
  parliament: {id: 'parliament', name: 'Parliament', short: 'Parliament', players: 1, hp: 16, rounds: 7, xpRound: 2, tenetAt: [1, 4],
    blurb: 'Take a side of the House. Your crowd comes from your benches and the crossbenches; nobody crosses the floor, and every argument is a spell.'},
};

// ---------------------------------------------------------------- shop levels
const MAXLVL = 10, START_LVL = 3, XP_GAIN = 4;
// study needed to rise from level i to level i + 1
const XPNEED = [0, 2, 2, 6, 10, 16, 24, 36, 48, 60, 0];
// odds of each cost (1 to 5) in the crowd, by level. Early crowds are almost all 1s and 2s.
const LVL_ODDS = [null, [100, 0, 0, 0, 0], [100, 0, 0, 0, 0], [75, 25, 0, 0, 0], [55, 30, 15, 0, 0], [45, 33, 20, 2, 0], [30, 40, 25, 5, 0], [19, 30, 35, 15, 1], [17, 24, 32, 24, 3], [10, 18, 25, 35, 12], [5, 10, 20, 40, 25]];
const SHOP_REL_W = 1.5; // the motion-relevance weight, as in game.js
const hasTenet = (p, id) => !!(p.tenets && p.tenets.includes(id));
const xpCost = p => hasTenet(p, 'tutors') ? 3 : 4;
const interestCap = p => hasTenet(p, 'patronage') ? 5 : 3;
const floorCap = p => Math.min(MAXLVL + 1, (p.lvl || START_LVL) + (hasTenet(p, 'openfloor') ? 1 : 0));
// returns the number of levels gained
function addXp(p, n) { p.xp = (p.xp || 0) + n; let up = 0; while (p.lvl < MAXLVL && p.xp >= XPNEED[p.lvl]) { p.xp -= XPNEED[p.lvl]; p.lvl++; up++; } if (p.lvl >= MAXLVL) p.xp = 0; return up; }
function rollCost(lvl, r) { const w = LVL_ODDS[clamp(lvl | 0, 1, MAXLVL)]; let x = r() * 100; for (let k = 0; k < 5; k++) { if (x < w[k]) return k + 1; x -= w[k]; } return 1; }
// copies of each champion held across every school (a ★★ holds three, a ★★★ nine)
function poolUsed(armies) { const u = {}; for (const ar of armies) for (const a of ar || []) u[a.id] = (u[a.id] || 0) + 3 ** (a.star - 1); return u; }
function poolLeftIn(used, id) { return POOL[CHM[id].c] - (used[id] || 0); }
function wpick(ids, wf, r) { const w = ids.map(wf), tot = w.reduce((a, b) => a + b, 0); let x = r() * tot; for (let i = 0; i < ids.length; i++) { x -= w[i]; if (x < 0) return ids[i]; } return ids[ids.length - 1]; }
// a crowd of n for a school: costs by its level, champions from what the pool has left, weighted toward
// thinkers with a view on the motion, and toward a school the school is devoted to
function rollCrowd(p, m, used, r, n = 5) {
  const dev = devotionOf(p), out = [];
  for (let i = 0; i < n; i++) { const cost = rollCost(p.lvl, r);
    let ids = CH.filter(c => c.c === cost && poolLeftIn(used, c.id) > 0).map(c => c.id); if (!ids.length) ids = CH.filter(c => c.c <= cost).map(c => c.id);
    out.push(wpick(ids, id => (m && m.st[id] ? SHOP_REL_W : 1) * (dev && CHM[id].f === dev ? 2 : 1), r)); }
  return out;
}

// ---------------------------------------------------------------- tenets
// combat tenets scale Conviction (health) and attack of the school's floor before a debate opens;
// they never touch the simulation's random stream or its rules, so a debate still replays from its seed
const TENETS = {
  treasury:     {name: 'The Treasury', kind: 'eco', txt: 'Take 12 obols now.'},
  patronage:    {name: 'Patronage', kind: 'eco', txt: 'Take 6 obols now, and interest pays up to 5: one for every 10 you hold, up to 50.'},
  tutors:       {name: 'Private Tutors', kind: 'eco', txt: 'Study costs 3 obols, not 4, and you study 4 at once now.'},
  disputation:  {name: 'Disputation', kind: 'eco', txt: 'Your first fresh crowd each round is free.'},
  dialectic:    {name: 'The Dialectic', kind: 'eco', txt: 'Every debate you lose gives you 4 study and 2 obols.'},
  openfloor:    {name: 'The Open Floor', kind: 'floor', txt: 'Your floor holds one more champion than your level.'},
  smallschools: {name: 'Small Schools', kind: 'combat', txt: 'Your 1- and 2-cost champions gain 30% Conviction and attack.', k: u => u.d.c <= 2 ? 1.3 : 1},
  greatminds:   {name: 'Great Minds', kind: 'combat', txt: 'Your 4- and 5-cost champions gain 15% Conviction and attack, and you study 6 now.', k: u => u.d.c >= 4 ? 1.15 : 1},
  zeal:         {name: 'Zeal', kind: 'combat', txt: 'Champions who argue their own recorded view gain a further 15% Conviction and attack.', k: (u, conv) => conv ? 1.15 : 1},
  contrarian:   {name: 'The Contrarian', kind: 'combat', txt: 'Champions with no recorded view on the motion gain 25% Conviction and attack.', k: (u, conv, st) => st ? 1 : 1.25},
  companions:   {name: 'Fellowship', kind: 'combat', txt: 'Every ★★ or ★★★ champion on your floor gains 12% Conviction and attack.', k: u => u.star >= 2 ? 1.12 : 1},
  scholarch:    {name: 'The Scholarch', kind: 'combat', txt: 'Your most valuable champion on the floor gains 45% Conviction and attack.'},
};
// devotion to one of the thirteen schools: a reason to build one you would not otherwise build
for (const f of Object.keys(FACTIONS)) TENETS['dev_' + f] = {name: 'Devotees of ' + FACTIONS[f].name.replace(/^The /, 'the '), kind: 'devotion', fac: f,
  txt: `${FACTIONS[f].name} champions gain 20% Conviction and attack and turn up twice as often in your crowd. One joins you now.`, k: u => u.d.f === f ? 1.2 : 1};
const devotionOf = p => { const t = (p.tenets || []).find(x => x.startsWith('dev_')); return t ? TENETS[t].fac : null; };
// three tenets to choose from: one devotion, two others, none already held
function tenetOffer(p, r) {
  const held = new Set(p.tenets || []), hasDev = !!devotionOf(p);
  const devs = Object.keys(TENETS).filter(k => k.startsWith('dev_') && !held.has(k)), rest = Object.keys(TENETS).filter(k => !k.startsWith('dev_') && !held.has(k));
  shuffle(devs, r); shuffle(rest, r);
  return (hasDev ? rest.slice(0, 3) : [devs[0], rest[0], rest[1]]).filter(Boolean);
}
// what a tenet does the moment it is taken; returns a champion id to give, if any
function tenetNow(p, id, used, r) {
  if (id === 'treasury') p.gold += 12;
  if (id === 'patronage') p.gold += 6;
  if (id === 'tutors') addXp(p, 4);
  if (id === 'greatminds') addXp(p, 6);
  const T = TENETS[id]; if (T && T.fac) { const ids = CH.filter(c => c.f === T.fac && c.c <= 3 && poolLeftIn(used, c.id) > 0).sort((a, b) => a.c - b.c).map(c => c.id); return ids.length ? ids[Math.floor(r() * Math.min(ids.length, 3))] : null; }
  return null;
}
// apply a school's combat tenets to its floor, before startBattle (which then adds Conviction for the convinced)
function applyTenets(units, team, tenets, motion, side) {
  if (!tenets || !tenets.length) return; const mySide = team === 0 ? side : (side === 'A' ? 'N' : 'A');
  const mine = units.filter(u => u.team === team && !u.bench);
  let top = null; if (tenets.includes('scholarch')) for (const u of mine) if (!top || u.d.c * 3 ** (u.star - 1) > top.d.c * 3 ** (top.star - 1)) top = u;
  for (const u of mine) { const st = motion.st[u.id], conv = !!(st && st[0] === mySide); let k = 1;
    for (const id of tenets) { const T = TENETS[id]; if (T && T.k) k *= T.k(u, conv, st); }
    if (u === top) k *= 1.45;
    if (k !== 1) { u.maxHp *= k; u.hp = u.maxHp; u.hpLag = u.hp; u.atk *= k; } }
}

// ---------------------------------------------------------------- the Assembly: schools, pairing, damage
const HOUSES = [
  {n: 'The Academy', col: '#7fb4ff'}, {n: 'The Lyceum', col: '#ffb15a'}, {n: 'The Stoa', col: '#9be08a'}, {n: 'The Garden', col: '#f08ad0'},
  {n: 'Cynosarges', col: '#e0d36a'}, {n: 'Nalanda', col: '#ff8a6a'}, {n: 'The Jixia Academy', col: '#6ad8d0'}, {n: 'The House of Wisdom', col: '#c79bff'},
  {n: 'Port-Royal', col: '#d6dbe6'}, {n: 'The Vienna Circle', col: '#8ad0ff'}, {n: 'The Sorbonne', col: '#ffd28a'}, {n: 'Frankfurt', col: '#ff9aa8'}];
// AI temperaments: how a rival school spends. Names are what the standings show.
const PERSONAS = {
  flex:   {n: 'Pragmatists', lv: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 6, 7]},
  fast:   {n: 'Ambitious', lv: [0, 0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 5, 5, 6, 6, 6, 7, 7, 7]},
  reroll: {n: 'Disciples', lv: [0, 0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6]},
  school: {n: 'Partisans', lv: [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7]},
  role:   {n: 'Specialists', lv: [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7]},
};
const MELEE = {bulwark: 1, questioner: 1, agitator: 1};
const unitVal = a => CHM[a.id].c * 3 ** (a.star - 1);
function newPlayer(i, house, persona, hp, r) {
  return {i, name: house.n, col: house.col, ai: true, persona, skill: .75 + r() * .25, hp, lvl: START_LVL, xp: 0, gold: 8, army: [], streak: 0, tenets: [], alive: true, place: 0, last: null, hist: [], fav: null, favRole: null};
}
// a new lobby: player 0 is you (or, in the simulator, an AI standing in for you)
function lobbyNew(form, seed, meAI) {
  const F = FORMS[form], r = srng(seed * 7 + 13), houses = shuffle(HOUSES.slice(), r);
  const pers = shuffle(['flex', 'fast', 'reroll', 'school', 'role', 'school', 'flex', 'fast', 'reroll', 'role', 'flex'], r);
  const players = []; for (let i = 0; i < F.players; i++) players.push(newPlayer(i, houses[i], i === 0 && !meAI ? 'you' : pers[i], F.hp, r));
  if (!meAI) { players[0].ai = false; players[0].name = 'Your school'; players[0].col = '#7fe0ff'; }
  return {form, seed, players, pairs: [], round: -1, results: [], ghost: null};
}
const aliveP = L => L.players.filter(p => p.alive);
// pair the living schools; avoid a repeat of last round where possible. An odd school out faces the
// floor of another living school (a 'ghost'): the ghost's school loses nothing either way.
function lobbyPair(L, round) {
  const r = srng(L.seed * 31 + round * 7919 + 5), live = aliveP(L).map(p => p.i); let best = null, bs = 1e9;
  for (let k = 0; k < 12; k++) { const o = shuffle(live.slice(), r); let s = 0; for (let i = 0; i + 1 < o.length; i += 2) { const a = L.players[o[i]], b = L.players[o[i + 1]]; if (a.last === b.i) s += 10; if (a.hist.slice(-3).includes(b.i)) s += 2; } if (s < bs) { bs = s; best = o; } if (!s) break; }
  const pairs = []; for (let i = 0; i + 1 < best.length; i += 2) pairs.push([best[i], best[i + 1], false]);
  if (best.length % 2) { const odd = best[best.length - 1], others = live.filter(x => x !== odd); pairs.push([odd, others[Math.floor(r() * others.length)], true]); }
  L.pairs = pairs; return pairs;
}
// reputation lost on defeat: a base that grows with the round, plus each champion still standing
const stageDmg = round => round < 3 ? 1 : Math.min(15, 2 + Math.floor((round - 3) * .6));
const survivorDmg = left => left.reduce((s, x) => s + x.star + (CHM[x.id].c >= 4 ? 1 : 0), 0);
const streakGold = s => { const a = Math.abs(s); return a >= 5 ? 3 : a >= 4 ? 2 : a >= 2 ? 1 : 0; };
// apply one finished pairing to the lobby (a, b player indices; ghost: b is a copy and loses nothing)
function lobbyApply(L, round, a, b, ghost, winA, leftA, leftB) {
  const A = L.players[a], Bp = L.players[b], base = stageDmg(round);
  if (winA) { if (!ghost) Bp.hp -= base + survivorDmg(leftA); } else A.hp -= base + survivorDmg(leftB);
  const res = (p, w) => { p.streak = w ? Math.max(1, p.streak + 1) : Math.min(-1, p.streak - 1); p.hist.push(w ? 'W' : 'L'); };
  res(A, winA); if (!ghost) res(Bp, !winA); A.last = b; if (!ghost) Bp.last = a;
  L.results.push({round, a, b, ghost, winA, dmg: winA ? (ghost ? 0 : base + survivorDmg(leftA)) : base + survivorDmg(leftB)});
}
// after every pairing of a round: who has fallen, and in what place
function lobbyEliminate(L, round) {
  const dead = aliveP(L).filter(p => p.hp <= 0).sort((x, y) => x.hp - y.hp); let n = aliveP(L).length; const out = [];
  if (dead.length && dead.length === n) dead.pop().hp = 1; // someone has to carry the Assembly: the best of the fallen holds on
  for (const p of dead) { p.alive = false; p.place = n--; p.out = round; out.push(p.i); }
  const live = aliveP(L); if (live.length === 1) { live[0].place = 1; }
  return out;
}

// ---------------------------------------------------------------- AI schools
function aiCounts(p) { const f = {}, ro = {}, seen = new Set(); for (const a of p.army) { if (seen.has(a.id)) continue; seen.add(a.id); const d = CHM[a.id]; f[d.f] = (f[d.f] || 0) + 1; ro[d.r] = (ro[d.r] || 0) + 1; } return {f, ro}; }
// how much the school wants one more copy of id
function aiWant(p, id, round, r) {
  const d = CHM[id], own = p.army.filter(a => a.id === id), ones = own.filter(a => a.star === 1).length, twos = own.filter(a => a.star === 2).length, P = p.persona;
  let v = 1 + d.c * .55;
  if (own.some(a => a.star === 3)) return 0;
  v += ones * (P === 'reroll' && d.c <= 2 ? 2.4 : 1.5);
  if (twos && !ones) v += (P === 'reroll' || round >= 10) ? .8 : -.6;
  if (!own.length) { const {f, ro} = aiCounts(p); const fc = f[d.f] || 0, rc = ro[d.r] || 0;
    if (fc === 1 || fc === 3) v += 1.3; else if (fc) v += .4; if (rc === 1 || rc === 3 || rc === 5) v += .8; else if (rc) v += .3; }
  if (P === 'school' && p.fav && d.f === p.fav) v *= 2;
  if (P === 'role' && p.favRole && d.r === p.favRole) v *= 1.8;
  if (P === 'reroll') v *= d.c <= 2 ? 1.4 : d.c >= 4 ? .7 : 1;
  if (P === 'fast') v *= d.c >= 4 ? 1.5 : d.c === 1 && round > 5 ? .6 : 1;
  const dev = devotionOf(p); if (dev && d.f === dev) v *= 1.8;
  if (hasTenet(p, 'smallschools') && d.c <= 2) v *= 1.4; if (hasTenet(p, 'greatminds') && d.c >= 4) v *= 1.3;
  if (d.c < p.lvl - 4 && !ones) v *= .6;
  return v * (1 - (1 - p.skill) * .8 + r() * (1 - p.skill) * 1.6);
}
function aiCombine(p) {
  for (let pass = 0; pass < 3; pass++) { let did = false;
    for (const st of [1, 2]) { const by = {}; for (const a of p.army) if (a.star === st) (by[a.id] = by[a.id] || []).push(a);
      for (const id in by) { const set = by[id]; if (set.length < 3) continue; set.sort((x, y) => (y.loc === 'board') - (x.loc === 'board')); const keep = set[0];
        for (const a of set.slice(1, 3)) p.army.splice(p.army.indexOf(a), 1); keep.star = st + 1; did = true; } }
    if (!did) break; }
}
const benchCount = p => p.army.filter(a => a.loc !== 'board').length;
function aiBuy(p, id, round, r) {
  const d = CHM[id]; if (p.gold < d.c) return false;
  const pairs = p.army.filter(a => a.id === id && a.star === 1).length >= 2;
  if (!pairs && p.army.length >= floorCap(p) + BENCHN - 1) { // full: sell the least wanted that is not this
    let worst = null, wv = 1e9; for (const a of p.army) { if (a.star > 1) continue; const v = aiWant(p, a.id, round, r) - 1 + CHM[a.id].c * .3; if (v < wv) { wv = v; worst = a; } }
    if (!worst || wv >= aiWant(p, id, round, r)) return false; p.gold += CHM[worst.id].c; p.army.splice(p.army.indexOf(worst), 1); }
  p.gold -= d.c; p.army.push({id, star: 1, loc: 'bench', c: 0, r: 0}); aiCombine(p); return true;
}
function aiShop(p, shop, round, used, r, keep) {
  const thr = 2.1 + round * .07, short = p.army.length < floorCap(p);
  const order = shop.map((id, i) => ({id, i, v: id ? aiWant(p, id, round, r) : -1})).sort((a, b) => b.v - a.v);
  for (const o of order) { if (!o.id || o.v < (short ? 1 : thr)) continue; const d = CHM[o.id], pairs = p.army.filter(a => a.id === o.id && a.star === 1).length >= 2;
    if (p.gold - d.c < (short ? 0 : keep) && !pairs && o.v < thr * 1.8) continue; if (poolLeftIn(used, o.id) <= 0) continue;
    if (aiBuy(p, o.id, round, r)) { used[o.id] = (used[o.id] || 0) + 1; shop[o.i] = null; } }
}
// obols the school holds back for interest, unless it is in danger
function aiReserve(p, round) {
  const hpK = p.hp / (FORMS[p.form || 'assembly'] || FORMS.assembly).hp;
  if (round < 3 || hpK < .3) return 0; if (p.persona === 'reroll' && round >= 6 && round <= 9) return 10;
  return Math.min(interestCap(p) * 10, Math.floor(p.gold / 10) * 10);
}
function aiTargetLvl(p, round) { const t = PERSONAS[p.persona] ? PERSONAS[p.persona].lv : PERSONAS.flex.lv; return Math.min(MAXLVL, START_LVL + t[Math.min(round, t.length - 1)] + (round >= 22 ? 1 : 0)); }
// a whole AI turn: tenet, study, buy, roll, place
function aiTurn(L, p, round, m, used) {
  const r = srng(L.seed * 131 + round * 7919 + p.i * 104729 + 3), F = FORMS[L.form];
  p.form = L.form;
  if (F.tenetAt.includes(round) && L.tenets !== false) { const off = tenetOffer(p, r); const pickT = aiPickTenet(p, off, r); if (pickT) { p.tenets.push(pickT); const g = tenetNow(p, pickT, used, r); if (g) { p.army.push({id: g, star: 1, loc: 'bench', c: 0, r: 0}); used[g] = (used[g] || 0) + 1; aiCombine(p); } } }
  if (round === 3 || (!p.fav && round > 3)) { const {f, ro} = aiCounts(p); const dev = devotionOf(p); p.fav = dev || (Object.entries(f).sort((a, b) => b[1] - a[1])[0] || [Object.keys(FACTIONS)[p.i % 12]])[0]; p.favRole = (Object.entries(ro).sort((a, b) => b[1] - a[1])[0] || ['scholar'])[0]; }
  const danger = p.hp / F.hp < .35, P = p.persona, cap = interestCap(p) * 10;
  const econ = round < 3 || danger ? 0 : Math.min(cap, Math.floor(p.gold / 10) * 10);
  // study toward the temperament's level for this round, keeping a cushion once the economy matters
  const tgt = aiTargetLvl(p, round) + (danger && round > 8 ? 1 : 0), cushion = danger || round < 5 ? 0 : 10;
  while (p.lvl < tgt && p.gold - xpCost(p) >= cushion) { p.gold -= xpCost(p); addXp(p, XP_GAIN); }
  let free = hasTenet(p, 'disputation'); let shop = rollCrowd(p, m, used, r); aiShop(p, shop, round, used, r, econ);
  // rolling: disciples roll at their level from the mid game; the rest roll down once they reach 7 or 8,
  // everyone rolls when in danger, and no one sits on obols beyond the interest cap
  let floor = Infinity;
  if (danger) floor = 0; else if (P === 'reroll' && round >= 5) floor = round >= 12 ? 10 : 20;
  else if (p.lvl >= 8 && round >= 11) floor = 10; else if (p.lvl >= 7 && round >= 8 && P !== 'fast') floor = 30;
  if (p.gold > cap + 8) floor = Math.min(floor, cap);
  let rolls = 0;
  while (rolls < 18 && (free || p.gold - 2 >= floor)) { if (free) free = false; else p.gold -= 2; rolls++; shop = rollCrowd(p, m, used, r); aiShop(p, shop, round, used, r, Math.min(floor, econ)); }
  aiPlace(p);
  // footnotes: the same drops as you; on Rigorous, half again plus one, and every school picks the right recipe
  if (typeof aiDress === 'function') { const n = itemsByRound(L.form, round); if (n) aiDress(p.army.filter(a => a.loc === 'board'), L.hard ? Math.round(n * 1.5) + 1 : n, srng(L.seed * 53 + round * 11 + p.i), L.hard ? 1 : p.skill); }
}
function aiPickTenet(p, off, r) { if (!off.length) return null; const score = id => { const T = TENETS[id]; let s = 1 + r() * .8; if (T.fac) { const {f} = aiCounts(p); s += (f[T.fac] || 0) * .7 + (p.persona === 'school' ? .8 : 0); }
  if (id === 'smallschools' && p.persona === 'reroll') s += 1.2; if (id === 'greatminds' && p.persona === 'fast') s += 1.2; if (T.kind === 'eco' && p.persona === 'fast') s += .4; if (id === 'openfloor') s += .6; return s; };
  return off.slice().sort((a, b) => score(b) - score(a))[0]; }
// choose the floor: the most valuable champions, nudged toward completing schools and roles
function aiPlace(p) {
  const cap = floorCap(p); for (const a of p.army) a.loc = 'bench';
  const chosen = [], pool = p.army.slice();
  const score = (a, set) => { let s = unitVal(a) + (a.star - 1) * 1.5; const d = CHM[a.id]; if (set.some(x => x.id === a.id)) return -1;
    const fc = set.filter(x => CHM[x.id].f === d.f).length, rc = set.filter(x => traitsOf(CHM[x.id]).some(k => k !== d.f && hasTrait(d, k))).length;
    if (fc === 1 || fc === 3) s += 1.6; if (rc === 1 || rc === 3 || rc === 5) s += 1; const dev = devotionOf(p); if (dev && d.f === dev) s += 1; return s; };
  while (chosen.length < cap && pool.length) { let best = null, bs = -1; for (const a of pool) { const s = score(a, chosen); if (s > bs) { bs = s; best = a; } } if (!best || bs < 0) break; chosen.push(best); pool.splice(pool.indexOf(best), 1); }
  const used = new Set(), cols = COL_ORDER;
  const put = (a, rows) => { for (const row of rows) for (const c of cols) if (!used.has(c + ',' + row)) { used.add(c + ',' + row); a.loc = 'board'; a.c = c; a.r = row; return; } };
  for (const a of chosen.filter(a => MELEE[CHM[a.id].r])) put(a, OWN_ROWS); for (const a of chosen.filter(a => !MELEE[CHM[a.id].r])) put(a, OWN_ROWS.slice().reverse());
  let i = 0; for (const a of p.army) if (a.loc !== 'board') a.c = i++;
}
// a school's side on a motion: where its floor leans (ties: Aye)
function leanOf(army, m) { let a = 0, n = 0; for (const x of army) { if (x.loc !== 'board') continue; const st = m.st[x.id]; if (!st) continue; if (st[0] === 'A') a++; else n++; } return n > a ? 'N' : 'A'; }
const boardOf = p => p.army.filter(a => a.loc === 'board').map(a => ({id: a.id, star: a.star, c: a.c, r: a.r, items: a.items && a.items.length ? a.items.slice() : undefined}));
// income at the end of a round (AI schools; your own is in endBattle)
function aiIncome(p, won, F) { const interest = Math.min(interestCap(p), Math.floor(p.gold / 10)); p.gold += 5 + (p.hardBonus || 0) + interest + (won ? 1 : 0) + (F.players > 1 ? streakGold(p.streak) : 0) + (!won && hasTenet(p, 'dialectic') ? 2 : 0); if (!won && hasTenet(p, 'dialectic')) addXp(p, 4); }
// a cheap estimate of a debate, for when the worker cannot run one
function quickVerdict(a, b, r) { const pw = t => t.reduce((s, x) => s + CHM[x.id].c * 3 ** (x.star - 1), 0) || .1; const pa = pw(a) ** 2, pb = pw(b) ** 2, win = r() < pa / (pa + pb);
  const w = win ? a : b, k = Math.abs(pa - pb) / (pa + pb); const left = w.slice().sort((x, y) => unitVal(y) - unitVal(x)).slice(0, Math.max(1, Math.round(w.length * (.25 + k * .6))));
  return {win, left: left.map(x => ({id: x.id, star: x.star}))}; }

// the debates of a round between AI schools (and the odd school's ghost), as worker jobs
function lobbyJobs(L, round, m, meIdx) {
  const jobs = []; for (const [a, b, ghost] of L.pairs) { if (a === meIdx || (b === meIdx && !ghost)) continue;
    const A = L.players[a], Bp = L.players[b], side = leanOf(A.army, m);
    jobs.push({a, b, ghost, side, motion: m.id, seed: hashStr(L.seed + ':' + round + ':' + a + ':' + b) % 2147483646, A: boardOf(A), B: boardOf(Bp), tA: A.tenets.slice(), tB: Bp.tenets.slice()}); }
  return jobs;
}

if (typeof module !== 'undefined') module.exports = {FORMS};

// =====================================================================
// PAGE GLUE (browser only below this line is called; definitions are harmless in Node and the worker)
// =====================================================================
const formOf = () => FORMS[S.form] || FORMS.motions;
const isLobby = () => formOf().players > 1;
const floorLimit = () => floorCap(S);
const rn = i => { const R = ['M', 1000, 'CM', 900, 'D', 500, 'CD', 400, 'C', 100, 'XC', 90, 'L', 50, 'XL', 40, 'X', 10, 'IX', 9, 'V', 5, 'IV', 4, 'I', 1]; let n = i + 1, s = ''; for (let k = 0; k < R.length; k += 2) while (n >= R[k + 1]) { s += R[k]; n -= R[k + 1]; } return s; };
const lastRound = () => !isLobby() && S.round >= formOf().rounds - 1;
const roundName = () => isLobby() ? `Round ${rn(S.round)}` : `Debate ${rn(S.round)} of ${rn(formOf().rounds - 1)}`;
const meP = () => S.lobby && S.lobby.players[0];
function meSync() { const L = S.lobby; if (!L) return; const p = L.players[0]; Object.assign(p, {hp: S.rep, lvl: S.lvl, xp: S.xp, gold: S.gold, army: S.army, streak: S.streak, tenets: S.tenets}); }
function allUsed() { if (!S.lobby) return poolUsed([S.army]); meSync(); return poolUsed(S.lobby.players.filter(p => p.alive).map(p => p.army)); }
function oppOf() { const L = S.lobby; if (!L) return null; const pr = L.pairs.find(x => x[0] === 0 || (x[1] === 0 && !x[2])); if (!pr) return null; return {p: L.players[pr[0] === 0 ? pr[1] : pr[0]], ghost: pr[2] && pr[0] === 0, home: pr[0] === 0, pr}; }

// your rival floor in a lobby: the paired school's floor, mirrored onto the far half
function lobbyRivalTeam() { const o = oppOf(); if (!o) return {list: [], mul: 1}; return {list: boardOf(o.p).map(x => ({id: x.id, star: x.star, cc: COLS - 1 - x.c, rr: ROWS - 1 - x.r, items: x.items})), mul: 1}; }
// a fresh session of the chosen form
function modeNewState(form, seed, tenetsOn, hard) {
  const F = FORMS[form] || FORMS.motions, r = srng(seed);
  const n = F.rounds || 60, order = []; let last = null; while (order.length < n) { const sh = shuffle(MOTIONS.map(m => m.id), r); if (sh[0] === last) sh.push(sh.shift()); order.push(...sh); last = order[order.length - 1]; }
  const st = {form: F.id, rep: F.hp, lvl: START_LVL, xp: 0, tenets: [], tenetsOn: tenetsOn !== false, offer: null, motions: order.slice(0, n), lobby: null, freeRoll: false};
  if (F.players > 1) { st.lobby = lobbyNew(F.id, seed, false); st.lobby.tenets = st.tenetsOn; if (hard) { st.lobby.hard = true; for (const p of st.lobby.players) if (p.ai) { p.skill = 1; p.hardBonus = 1; } } }
  return st;
}
// at the top of each round: free study, tenet offers, and (in a lobby) the AI schools' turns and the pairing
function modeRoundStart() {
  const F = formOf(); let up = S.round > 0 ? addXp(S, F.xpRound) : 0;
  // in the Ten Motions each debate sets a floor at least as wide as it always was (LIMIT); study takes you past it
  if (!S.lobby && typeof LIMIT !== 'undefined' && S.lvl < LIMIT[S.round]) { S.lvl = LIMIT[S.round]; S.xp = Math.min(S.xp, XPNEED[S.lvl] - 1); up = 1; }
  if (up) setTimeout(() => toast(`Your school rises to level ${S.lvl}: ${floorLimit()} may take the floor.`), 900);
  S.freeRoll = hasTenet(S, 'disputation');
  if (S.tenetsOn && F.tenetAt.includes(S.round) && !S.offer) S.offer = tenetOffer(S, srng(S.seed * 17 + S.round * 101));
  if (typeof itemAt === 'function' && itemAt(S.form, S.round) && !S.iOffer && (S.itemRound || -1) < S.round) { S.iOffer = itemOffer(srng(S.seed * 31 + S.round * 7)); S.itemRound = S.round; }
  const L = S.lobby; if (!L || L.round === S.round) return;
  meSync(); const m = motion(); const used = allUsed();
  for (const p of L.players) if (p.alive && p.ai) { if (S.round > 0) addXp(p, F.xpRound); aiTurn(L, p, S.round, m, used); }
  L.round = S.round; L.results = []; lobbyPair(L, S.round);
}
function buyXp() {
  if (S.mode !== 'shop' && S.mode !== 'intro') return; if (S.lvl >= MAXLVL) { toast('Top level. Nowhere left to climb but the ivory tower’s roof.'); sfx('wrong'); return; }
  const c = xpCost(S); if (S.gold < c) { toast(`Study costs ${c} obols. Tuition, sadly, is real.`); sfx('wrong'); return; }
  S.gold -= c; const up = addXp(S, XP_GAIN); sfx(up ? 'levelup' : 'coin'); hapt(up ? 'upgrade' : 'tick');
  if (up) toast(`Level ${S.lvl}: ${floorLimit()} may take the floor. The tenure committee is mildly impressed.`);
  ui(); saveRun();
}
function takeTenet(id) {
  if (!S.offer || !S.offer.includes(id)) return; S.offer = null; S.tenets.push(id); const r = srng(S.seed * 23 + S.round);
  const give = tenetNow(S, id, allUsed(), r); if (give) { const c = freeBench(); if (c >= 0) { S.army.push({id: give, star: 1, loc: 'bench', c, r: 0}); combine(); toast(`${CHM[give].short} joins your school.`); } else { S.gold += CHM[give].c; toast(`Your bench was full, so ${CHM[give].short}'s fee came to you instead.`); } }
  if (id === 'disputation') S.freeRoll = true;
  $('tenetPick').classList.remove('show'); sfx('reveal'); hapt('upgrade'); syncUnits(); ui(); saveRun();
}
function maybeOfferTenet() { if (!S.offer || !S.offer.length || (S.mode !== 'shop' && S.mode !== 'intro')) return; showTenetPick(); }

// ---------------------------------------------------------------- the debates of other schools: a worker
// The worker runs the same combat files as the page, with presentation stubbed, as tools/simcore.js does.
const AIW = {w: null, failed: false, n: 0, wait: {}};
const AIW_FILES = ['js/util.js', 'js/grid.js', 'js/data.js', 'js/content/entanglements.js', 'js/footnotes.js', 'js/combat.js', 'js/abilities.js', 'js/duel.js', 'js/modes.js'];
async function aiwSource() {
  const inl = [...document.scripts].filter(s => !s.src).map(s => s.textContent); const parts = [];
  for (const f of AIW_FILES) { const tag = `/* ${f} */`; const hit = inl.find(t => t.startsWith(tag) || t.startsWith('\n' + tag) || t.slice(0, 80).includes(tag));
    if (hit) { parts.push(hit); continue; } const r = await fetch(f); if (!r.ok) throw new Error(f); parts.push(await r.text()); }
  const pre = `'use strict';var document=undefined;` + ['fxAdd', 'part', 'burst', 'sparks', 'dirSparks', 'smoke', 'glyphs', 'shatter', 'num', 'shake', 'flash', 'punch', 'light', 'gfx', 'debris', 'sfx', 'impactFrame', 'speak', 'cutin', 'arenaEvent', 'entangleFx', 'ascendFx'].map(n => `function ${n}(){}`).join('') +
    `function wantCut(){return false}function figReady(){return false}function proj(){return [0,0,1]}function glowSpr(){return null}var TRAIL={},FXDRAW={},G={ok:false,lights:[]},R={t:0,arena:{m:{floor:'marble'}},flashes:[]},S={gold:0,side:'A',mode:'battle',cutins:false};var __res=null;function endBattle(w){__res={win:w}}\n`;
  const post = `\nonmessage=function(e){var q=e.data,out=[];DUEL.on=!!q.duel;for(var j of q.jobs){try{__res=null;S.side=j.side;var units=simUnits(j.A,j.B),m=MOTM[j.motion];applyTenets(units,0,j.tA,m,j.side);applyTenets(units,1,j.tB,m,j.side);startBattle(units,m,j.side,j.seed);var g=0;while(!__res&&g++<70/SIM_DT)battleStep(SIM_DT);
    var w=__res?__res.win:false;out.push({ok:true,win:w,leftA:units.filter(function(u){return u.team===0&&!u.dead}).map(function(u){return{id:u.id,star:u.star}}),leftB:units.filter(function(u){return u.team===1&&!u.dead}).map(function(u){return{id:u.id,star:u.star}})});}catch(err){out.push({ok:false,err:String(err)})}}postMessage({id:q.id,out:out});};`;
  // the page's scripts declare top-level consts; in one worker script they share a scope, so join them in a block-free concatenation
  return pre + parts.join('\n;\n') + post;
}
async function aiwStart() {
  if (AIW.w || AIW.failed) return AIW.w; if (AIW.starting) return AIW.starting;
  AIW.starting = (async () => { try { const src = await aiwSource(); const url = URL.createObjectURL(new Blob([src], {type: 'application/javascript'})); const w = new Worker(url);
    w.onmessage = e => { const f = AIW.wait[e.data.id]; if (f) { delete AIW.wait[e.data.id]; f(e.data.out); } }; w.onerror = e => { console.warn('debate worker failed', e.message); AIW.failed = true; AIW.w = null; for (const k in AIW.wait) { AIW.wait[k](null); delete AIW.wait[k]; } };
    AIW.w = w; return w; } catch (e) { console.warn('debate worker unavailable', e); AIW.failed = true; return null; } })();
  return AIW.starting;
}
// resolves to [{win, leftA, leftB}] per job; falls back to an estimate if the worker is unavailable or slow
async function aiwRun(jobs) {
  if (!jobs.length) return []; const fallback = () => { const r = srng(jobs[0].seed); return jobs.map(j => { const v = quickVerdict(j.A, j.B, r); return {ok: true, win: v.win, leftA: v.win ? v.left : [], leftB: v.win ? [] : v.left, est: true}; }); };
  const w = await aiwStart(); if (!w) return fallback();
  const id = ++AIW.n; const p = new Promise(res => { AIW.wait[id] = res; }); w.postMessage({id, jobs, duel: CFG.combat === 'duel'});
  const out = await Promise.race([p, new Promise(res => setTimeout(() => res(null), 25000))]);
  if (!out) return fallback(); const fb = fallback(); return out.map((o, i) => o && o.ok ? o : fb[i]);
}
// at the start of your debate: send every other pairing to the worker
function lobbyFightsStart() {
  const L = S.lobby; if (!L) return; meSync(); const m = motion(); const jobs = lobbyJobs(L, S.round, m, 0);
  S._aiJobs = jobs; S._aiDone = aiwRun(jobs).then(res => ({jobs, res}));
}
// after your debate: your pairing, everyone else's, eliminations. Returns a promise of the round's summary.
function lobbyFinish(win, leftMine, leftTheirs) {
  const L = S.lobby, o = oppOf(); meSync();
  if (o) { if (o.home) lobbyApply(L, S.round, 0, o.p.i, o.ghost, win, leftMine, leftTheirs); else lobbyApply(L, S.round, o.p.i, 0, false, !win, leftTheirs, leftMine); }
  S.rep = L.players[0].hp; S.streak = L.players[0].streak;
  const done = (S._aiDone || Promise.resolve({jobs: [], res: []})).then(({jobs, res}) => {
    jobs.forEach((j, k) => { const r = res[k]; lobbyApply(L, S.round, j.a, j.b, j.ghost, r.win, r.leftA, r.leftB); });
    for (const p of L.players) if (p.alive && p.ai) { const last = L.results.filter(x => x.a === p.i || (x.b === p.i && !x.ghost)).pop(); const won = last ? (last.a === p.i ? last.winA : !last.winA) : false; aiIncome(p, won, formOf()); }
    const out = lobbyEliminate(L, S.round); S.rep = L.players[0].hp; S._aiDone = null; saveRun(); return {out};
  });
  S._lobbyDone = done; return done;
}

// ---------------------------------------------------------------- page UI: picker, study, tenets, standings
function modesCSS() {
  if (typeof document === 'undefined' || document.getElementById('modesCSS')) return; const st = document.createElement('style'); st.id = 'modesCSS';
  st.textContent = `
#formPick,#tenetPick{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;background:rgba(6,5,8,.78);backdrop-filter:blur(3px);padding:16px}
#formPick.show,#tenetPick.show{display:flex}
.fpbox{max-width:980px;width:100%;max-height:calc(100vh - 32px);overflow:auto;padding:22px 22px 18px;border-radius:14px}
.fpbox h2{font-family:Cinzel,serif;margin:0 0 4px;font-size:26px;letter-spacing:.06em;color:#f3e3c0}
.fpbox .fpsub{opacity:.75;margin:0 0 16px;font-size:14px}
.fpgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.fpc{position:relative;text-align:left;border:1px solid rgba(243,198,97,.28);background:linear-gradient(160deg,rgba(40,32,24,.92),rgba(16,13,12,.95));border-radius:12px;padding:14px 14px 12px;color:#efe6d6;cursor:pointer;transition:transform .15s,border-color .15s,box-shadow .15s;font:inherit}
.fpc:hover,.fpc:focus-visible{transform:translateY(-2px);border-color:#f3c661;box-shadow:0 8px 30px rgba(243,198,97,.15)}
.fpc.on{border-color:#f3c661;box-shadow:0 0 0 2px rgba(243,198,97,.55),0 8px 30px rgba(243,198,97,.18)}
.fpc .fn{font-family:Cinzel,serif;font-size:18px;color:#f3e3c0;margin-bottom:6px;display:flex;gap:8px;align-items:center}
.fpc .seats{display:flex;gap:3px;margin:6px 0 8px}.fpc .seats i{width:12px;height:12px;border-radius:50%;background:var(--c,#888);opacity:.9;box-shadow:0 0 6px var(--c,#888)}
.fpc p{margin:0;font-size:13.5px;line-height:1.45;opacity:.86}
.fpc .new{font:700 10px/1 Inter,sans-serif;letter-spacing:.12em;background:#f3c661;color:#1a1206;padding:3px 6px;border-radius:4px}
.fprow{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-top:16px}
.fprow label{display:flex;gap:8px;align-items:center;font-size:14px;cursor:pointer}.fprow label input{width:18px;height:18px;accent-color:#f3c661}
.fprow .tl{opacity:.7;font-size:12.5px;max-width:520px}
.fprow .go{font-family:Cinzel,serif;font-size:17px;padding:10px 26px;border-radius:6px;border:1px solid #f3c661;background:linear-gradient(180deg,#f3d27a,#c89b3c);color:#1a1206;font-weight:700;cursor:pointer;min-height:44px}
.tpgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.tpc{text-align:left;border:1px solid rgba(243,198,97,.3);background:linear-gradient(170deg,rgba(46,36,22,.95),rgba(18,14,12,.96));border-radius:12px;padding:16px;color:#efe6d6;cursor:pointer;font:inherit;transition:transform .15s,border-color .15s}
.tpc:hover,.tpc:focus-visible{transform:translateY(-3px);border-color:#f3c661}
.tpc .tk{font:700 10px/1 Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;opacity:.65;margin-bottom:8px;display:flex;gap:6px;align-items:center}
.tpc .tn{font-family:Cinzel,serif;font-size:18px;color:#f3e3c0;margin-bottom:8px}.tpc p{margin:0;font-size:13.5px;line-height:1.45;opacity:.9}
.tpc[style*="--fc"]{border-color:color-mix(in srgb,var(--fc) 55%,transparent)}.tpc[style*="--fc"] .tn{color:var(--fc)}
#lvlrow{display:flex;gap:6px;align-items:stretch}
#lvlbox{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:4px;padding:2px 2px}
#lvlbox .l1{display:flex;align-items:center;gap:7px}
#lvlbox .lv{font-family:Cinzel,serif;font-weight:700;font-size:14px;white-space:nowrap;color:#f3e3c0}
#lvlbox .xpb{flex:1;min-width:30px;height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden}#lvlbox .xpb i{display:block;height:100%;background:linear-gradient(90deg,#8ac8ff,#e8f4ff);transition:width .3s}
#lvlbox .xpt{font-size:11px;opacity:.7;white-space:nowrap}
#lvlbox .odd{display:flex;gap:3px;font:600 10px/1 var(--f-body,sans-serif)}#lvlbox .odd span{flex:1;text-align:center;padding:2px 0;border-radius:3px;background:rgba(0,0,0,.35);color:var(--cc);white-space:nowrap}#lvlbox .odd span b{opacity:.6;margin-right:2px;font-weight:700}#lvlbox .odd span.z{opacity:.28}
#bXp{white-space:nowrap;min-width:96px;flex:none}
#pips.lob{display:flex;gap:4px}#pips.lob i{font-style:normal;display:flex;align-items:center;gap:3px;padding:2px 6px 2px 4px;border-radius:10px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08);font:600 11px/1.2 Inter,sans-serif;color:#efe6d6}
#pips.lob i b{width:8px;height:8px;border-radius:50%;background:var(--c);box-shadow:0 0 5px var(--c)}#pips.lob i.me{border-color:#7fe0ff}#pips.lob i.op{border-color:#ff8a8a;background:rgba(120,20,30,.45)}#pips.lob i.dead{opacity:.3;text-decoration:line-through}
.lobt{width:100%;border-collapse:collapse;font-size:12.5px;margin:4px 0 8px}.lobt td{padding:3px 4px;border-bottom:1px solid rgba(255,255,255,.06);vertical-align:middle}
.lobt .sw{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--c);box-shadow:0 0 5px var(--c);margin-right:5px}
.lobt tr.me td{color:#bff0ff}.lobt tr.op td{color:#ffc0c0}.lobt tr.dead td{opacity:.38}
.lobt td:not(:first-child){width:1%;white-space:nowrap}.lobt .hp i{width:84px;display:block;height:5px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden}.lobt .hp i b{display:block;height:100%;background:var(--c)}
.lobt .hs{font-family:monospace;font-size:10.5px;letter-spacing:1px;opacity:.75}.lobt .hs .w{color:#9be08a}.lobt .hs .l{color:#ff8a8a}
.oppc{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:10px;background:rgba(120,20,30,.25);border:1px solid rgba(255,138,138,.25);margin:4px 0 6px}
.oppc .sw{width:14px;height:14px;border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c);flex:none}.oppc b{font-family:Cinzel,serif;font-size:15px}.oppc small{display:block;opacity:.75}
.tenl .tr .eg{font-size:15px}
.lobres{margin:10px 0 6px}.lobres .pend{opacity:.7;font-style:italic;font-size:13px}
.lobres .fell{color:#ff9a9a;font-size:13px;margin:6px 0 0}
.placebig{font-family:Cinzel,serif;font-size:44px;letter-spacing:.06em;color:#f3e3c0;margin:4px 0}
body.mob #lvlrow{flex:1 1 100%;order:-1}body.mob #bXp{min-height:40px;min-width:88px}
body.mob #pips.lob{display:none}
@media (max-width:700px){.fpbox{padding:16px 14px}.fpbox h2{font-size:21px}.fpc .fn{font-size:16px}}
`;
  document.head.appendChild(st);
}
function modesInit() {
  modesCSS();
  const add = html => { const t = document.createElement('div'); t.innerHTML = html.trim(); const el = t.firstChild; document.body.appendChild(el); return el; };
  add(`<div id="formPick" role="dialog" aria-label="Choose the form of the session"><div class="fpbox pan orn"></div></div>`);
  add(`<div id="tenetPick" role="dialog" aria-label="Choose a tenet"><div class="fpbox pan orn"></div></div>`);
  $('formPick').addEventListener('click', e => { if (e.target.id === 'formPick') $('formPick').classList.remove('show'); });
  // the study control sits in the shop's control row, before the crowd buttons
  const cnt = $('count'); if (cnt && !$('bXp')) { const row = document.createElement('div'); row.id = 'lvlrow'; row.innerHTML = '<div id="lvlbox"></div><button id="bXp" type="button" title="Study: 4 study for 4 obols. Your level is how many may take the floor, and it shifts the odds of the crowd toward costlier thinkers (X)"></button>';
    cnt.parentNode.insertBefore(row, cnt); $('bXp').onclick = () => { unlock(); buyXp(); }; }
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(); if ((S.mode === 'shop' || S.mode === 'intro') && k === 'x' && !$('tenetPick').classList.contains('show')) buyXp();
    if ($('tenetPick').classList.contains('show') && k >= '1' && k <= '3') { const b = $('tenetPick').querySelectorAll('.tpc')[+k - 1]; if (b) b.click(); }
    if (k === 'escape') $('formPick').classList.remove('show'); });
}
let FP = {form: 'assembly', tenets: true, hard: false};
function showFormPick() {
  try { const s = store.get('settings'); if (s && s.lastForm && FORMS[s.lastForm]) FP.form = s.lastForm; if (s && 'lastTenets' in s) FP.tenets = !!s.lastTenets; if (s && 'lastHard' in s) FP.hard = !!s.lastHard; } catch (e) {}
  const box = $('formPick').querySelector('.fpbox'); const seats = n => `<div class="seats">${HOUSES.slice(0, n).map((h, i) => `<i style="--c:${i ? h.col : '#7fe0ff'}"></i>`).join('')}</div>`;
  const card = f => `<button type="button" class="fpc ${FP.form === f.id ? 'on' : ''}" data-f="${f.id}"><div class="fn">${esc(f.name)}${f.id !== 'motions' ? ' <span class="new">NEW</span>' : ''}</div>${seats(f.players)}<p>${esc(f.blurb)}</p></button>`;
  box.innerHTML = `<h2>Choose the form of the session</h2><p class="fpsub">Every form now has shop levels: study to widen your floor and to draw costlier thinkers.</p>
    <div class="fpgrid">${['assembly', 'council', 'motions', 'parliament'].map(k => card(FORMS[k])).join('')}</div>
    <div class="fprow"><label><input type="checkbox" id="fpTen" ${FP.tenets ? 'checked' : ''}> Tenets</label><span class="tl">Three times a session, choose one of three tenets: a school to devote yourself to, small or great minds, a bigger floor, a richer treasury. They reward a different build each time.</span>
    <button type="button" class="pri go" id="fpGo">Begin</button></div>
    <div class="fprow"><label><input type="checkbox" id="fpHard" ${FP.hard ? 'checked' : ''}> Rigorous</label><span class="tl">Hard. Rivals bring bigger floors, more footnotes and the right recipes. Bring a plan.</span></div>`;
  for (const b of box.querySelectorAll('.fpc')) { b.onclick = () => { FP.form = b.dataset.f; for (const x of box.querySelectorAll('.fpc')) x.classList.toggle('on', x === b); }; b.ondblclick = () => $('fpGo').click(); }
  $('fpTen').onchange = e => { FP.tenets = e.target.checked; }; $('fpHard').onchange = e => { FP.hard = e.target.checked; };
  $('fpGo').onclick = () => { unlock(); $('formPick').classList.remove('show'); try { const s = store.get('settings') || {}; s.lastForm = FP.form; s.lastTenets = FP.tenets; s.lastHard = FP.hard; store.set('settings', s); } catch (e) {} newRun({form: FP.form, tenets: FP.tenets, hard: FP.hard}); };
  $('formPick').classList.add('show'); setTimeout(() => { const on = box.querySelector('.fpc.on'); if (on) on.focus(); }, 30);
}
function showTenetPick() {
  const box = $('tenetPick').querySelector('.fpbox'); const off = S.offer || []; const kinds = {eco: 'Treasury', floor: 'Floor', combat: 'Debate', devotion: 'Devotion'};
  box.innerHTML = `<h2>Choose a tenet</h2><p class="fpsub">${roundName()} · it holds for the rest of the session${S.tenets.length ? ` · you hold ${S.tenets.map(t => esc(TENETS[t].name)).join(', ')}` : ''}.</p>
    <div class="tpgrid">${off.map((id, i) => { const T = TENETS[id], F = T.fac ? FACTIONS[T.fac] : null; return `<button type="button" class="tpc" data-t="${id}" ${F ? `style="--fc:${F.col}"` : ''}><div class="tk">${F ? emb(T.fac, 16) : ''}${kinds[T.kind]} <kbd>${i + 1}</kbd></div><div class="tn">${esc(T.name)}</div><p>${esc(T.txt)}</p></button>`; }).join('')}</div>`;
  for (const b of box.querySelectorAll('.tpc')) b.onclick = () => { unlock(); takeTenet(b.dataset.t); };
  $('tenetPick').classList.add('show');
}
// the level row in the shop: level, study bar, the odds at this level, and the study button
function renderLevel() {
  const lb = $('lvlbox'), bx = $('bXp'); if (!lb || !bx) return; const w = LVL_ODDS[S.lvl], need = XPNEED[S.lvl];
  lb.innerHTML = `<div class="l1"><span class="lv" title="Your level: ${floorLimit()} may take the floor">Level ${S.lvl}</span>${S.lvl < MAXLVL ? `<span class="xpb" title="${S.xp} of ${need} study to level ${S.lvl + 1}"><i style="width:${Math.round(S.xp / need * 100)}%"></i></span><span class="xpt">${S.xp}/${need}</span>` : '<span class="xpt">highest</span>'}</div>
    <div class="odd" title="Odds of each cost in the crowd at level ${S.lvl}">${w.map((x, k) => `<span class="${x ? '' : 'z'}" style="--cc:${COSTC[k + 1]}"><b>${k + 1}</b>${x}%</span>`).join('')}</div>`;
  bx.innerHTML = `Study · ${xpCost(S)} <kbd>X</kbd>`; bx.disabled = S.lvl >= MAXLVL || !(S.mode === 'shop' || S.mode === 'intro');
  const rf = $('bRefresh'); if (rf) rf.innerHTML = S.freeRoll ? 'New crowd · free <kbd>D</kbd>' : 'New crowd · 2 <kbd>D</kbd>';
}
function lobbyPips() {
  const L = S.lobby, o = oppOf(); meSync();
  return L.players.slice().sort((a, b) => (b.alive - a.alive) || b.hp - a.hp).map(p => `<i class="${p.i === 0 ? 'me' : ''} ${o && o.p.i === p.i ? 'op' : ''} ${p.alive ? '' : 'dead'}" style="--c:${p.col}" title="${esc(p.name)} · ${Math.max(0, p.hp)} reputation · level ${p.lvl}"><b></b>${Math.max(0, p.hp)}</i>`).join('');
}
function lobbyTable(dmg) {
  const L = S.lobby, o = oppOf(); meSync(); const hp = FORMS[L.form].hp;
  const rows = L.players.slice().sort((a, b) => (b.alive - a.alive) || (a.alive ? b.hp - a.hp : a.place - b.place)).map(p => { const d = dmg && dmg[p.i];
    return `<tr class="${p.i === 0 ? 'me' : ''} ${o && o.p.i === p.i && S.mode !== 'final' ? 'op' : ''} ${p.alive ? '' : 'dead'}" style="--c:${p.col}"><td><span class="sw"></span>${esc(p.name)}${p.ai ? ` <small style="opacity:.55">${esc(PERSONAS[p.persona] ? PERSONAS[p.persona].n : '')}</small>` : ''}</td>
      <td class="hp"><i><b style="width:${clamp(p.hp / hp * 100, 0, 100)}%"></b></i></td><td>${p.alive ? Math.max(0, p.hp) : ordinal(p.place)}${d ? ` <small style="color:#ff9a9a">−${d}</small>` : ''}</td><td>Lv ${p.lvl}</td>
      <td class="hs">${p.hist.slice(-5).map(h => `<span class="${h === 'W' ? 'w' : 'l'}">${h === 'W' ? '●' : '○'}</span>`).join('')}</td></tr>`; }).join('');
  return `<table class="lobt"><tbody>${rows}</tbody></table>`;
}
const ordinal = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
const PLACEW = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
// the opponent block for the motion panel
function lobbySideHTML(rs) {
  const o = oppOf(); if (!o) return ''; const p = o.p;
  return `<div class="lbl">${o.ghost ? 'You face a reflection of' : 'You face'}</div><div class="oppc" style="--c:${p.col}"><span class="sw"></span><div><b>${esc(p.name)}</b><small>${o.ghost ? 'their floor, as it stands; they lose nothing · ' : ''}level ${p.lvl} · ${Math.max(0, p.hp)} reputation${p.tenets.length ? ' · ' + p.tenets.map(t => esc(TENETS[t].name)).join(', ') : ''}</small></div></div>
    <div class="lbl">They argue ${sideName(rs)}</div>`;
}
function lobbyStandHTML() { return S.lobby ? `<div class="lbl">The ${esc(formOf().short === 'Council' ? 'Council' : 'Assembly')}</div>${lobbyTable()}` : ''; }
function tenetsHTML() { if (!S.tenets || !S.tenets.length) return ''; return `<h3 class="eh3">Your tenets</h3><div class="tenl">${S.tenets.map(id => { const T = TENETS[id]; return `<div class="tr act" ${T.fac ? `style="--tc:${FACTIONS[T.fac].col}"` : ''}><span class="eg">${T.fac ? emb(T.fac, 18) : '❖'}</span><div><div class="tn">${esc(T.name)}</div><div class="tt">${esc(T.txt)}</div></div></div>`; }).join('')}</div>`; }
// the result screen's lobby section, filled in when the other debates are heard
function lobbyResultHTML() { return `<div class="lobres" id="lobres"><div class="lbl">The ${formOf().short === 'Council' ? 'Council' : 'Assembly'}</div><p class="pend">The other debates are still being heard…</p></div>`; }
function lobbyResultFill(sum) {
  const el = $('lobres'); if (!el) return; const L = S.lobby, dmg = {}; for (const x of L.results) if (x.round === S.round) { const loser = x.winA ? (x.ghost ? null : x.b) : x.a; if (loser != null) dmg[loser] = (dmg[loser] || 0) + x.dmg; }
  const fell = (sum && sum.out || []).map(i => L.players[i]); el.innerHTML = `<div class="lbl">The ${formOf().short === 'Council' ? 'Council' : 'Assembly'} after ${roundName().toLowerCase()}</div>${lobbyTable(dmg)}${fell.length ? `<p class="fell">${fell.map(p => `${esc(p.name)} ${p.i === 0 ? 'are' : 'is'} out-argued, ${ordinal(p.place)} of ${L.players.length}.`).join(' ')}</p>` : ''}`;
  const bn = $('bNext'); if (bn) { bn.disabled = false; if (S.rep <= 0 || aliveP(L).length <= 1) bn.innerHTML = 'See the record <kbd>Enter</kbd>'; }
}
function lobbyFinalHTML() {
  const L = S.lobby, me = L.players[0]; const place = me.alive ? 1 : me.place; const ok = place <= Math.ceil(L.players.length / 2);
  return {ok, head: `<div class="lbl">${esc(FORMS[L.form].name)} closes</div><div class="placebig">${PLACEW[place] || ordinal(place)}</div><h2>${place === 1 ? 'Your school carries the Assembly' : ok ? 'Your school is heard' : 'Your school is out-argued'}</h2><div class="ver">${place === 1 ? 'The last school standing' : ordinal(place) + ' of ' + L.players.length} · ${S.wins} of ${S.record.length} debates carried · level ${S.lvl}${S.tenets.length ? ' · ' + S.tenets.map(t => esc(TENETS[t].name)).join(', ') : ''}</div>${lobbyTable()}`};
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', modesCSS); else modesCSS(); }
