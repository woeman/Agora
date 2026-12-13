'use strict';
// =====================================================================
// COMBAT — real-time auto-battle on a 7×8 grid (four rows a side)
// =====================================================================
const B = {on: false, t: 0, units: [], ev: [], rule: null, side: 'A', esc: 0, nextFate: 6, nextCov: [4, 4], sideMul: [1, 1], obols: 0, ruleObols: 0, stats: {}, rep: {taken: {}, healed: {}, kos: {}, blk: {}}, cut: null, cutsUsed: 0, lastCut: -9, over: false, spoke: new Set()};
let UID = 1;
const alive = t => B.units.filter(u => !u.dead && !u.bench && (t === undefined || teamOf(u) === t));
const teamOf = u => u.charm > 0 ? 1 - u.team : u.team;
const enemiesOf = u => alive(1 - teamOf(u)).filter(v => !(v.banish > 0));
const alliesOf = u => alive(teamOf(u));
function tileOf(u) { return u.mv ? [u.mv.c1, u.mv.r1] : [u.c, u.r]; }
function cheb(a, b) { const [ac, ar] = tileOf(a), [bc, br] = tileOf(b); return Math.max(Math.abs(ac - bc), Math.abs(ar - br)); }
function near(c, r, rad, list) { return list.filter(v => { const [vc, vr] = tileOf(v); return Math.max(Math.abs(vc - c), Math.abs(vr - r)) <= rad; }); }
function nbrs(v, list, rad = 1) { const [c, r] = tileOf(v); return near(c, r, rad, list).filter(x => x !== v); }
function nearestTo(u, list) { let b = null, bd = 1e9; for (const v of list) { if (v === u) continue; const d = cheb(u, v) + Math.hypot(u.x - v.x, u.z - v.z) * .01 + srnd() * .05; if (d < bd) { bd = d; b = v; } } return b; }
function farthestFrom(u, list) { let b = null, bd = -1; for (const v of list) { if (v === u) continue; const d = cheb(u, v) + Math.hypot(u.x - v.x, u.z - v.z) * .01; if (d > bd) { bd = d; b = v; } } return b; }
const power = v => v.atk * (1 + buffV(v, 'dmg')) * (v.as || .7);
function strongest(list, n = 1) { return [...list].sort((a, b) => power(b) - power(a)).slice(0, n); }
function weakest(list) { return [...list].sort((a, b) => a.hp - b.hp)[0]; }
function lowestPct(list, n = 1) { return [...list].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, n); }
function densest(list) { let b = null, bn = -1; for (const v of list) { const n = nbrs(v, list).length; if (n > bn) { bn = n; b = v; } } return b; }
function occ(c, r, ex) { return B.units.some(u => !u.dead && !u.bench && u !== ex && (u.mv ? (u.mv.c1 === c && u.mv.r1 === r) : (u.c === c && u.r === r))); }
function freeNear(c, r, ex, maxd = 3) { let best = null, bd = 1e9; for (let dc = -maxd; dc <= maxd; dc++) for (let dr = -maxd; dr <= maxd; dr++) { const cc = c + dc, rr2 = r + dr; if (cc < 0 || rr2 < 0 || cc >= COLS || rr2 >= ROWS || occ(cc, rr2, ex)) continue; const d = Math.max(Math.abs(dc), Math.abs(dr)) + (Math.abs(dc) + Math.abs(dr)) * .01; if (d < bd) { bd = d; best = [cc, rr2]; } } return best; }

// ---------------------------------------------------------------- units
function makeUnit(id, star, team, c, r) {
  const d = CHM[id], rb = ROLEBASE[d.r], sm = STARMUL[star - 1];
  const hp = Math.round(rb.hp * (1 + .15 * (d.c - 1)) * sm), atk = rb.atk * (1 + .12 * (d.c - 1)) * sm;
  return {uid: UID++, id, d, star, team, c, r, x: cellX(c), z: cellZ(r), fy: 0, hp, maxHp: hp, hpLag: hp, atk, as: rb.as, rng: d.rng || rb.rng, arm: rb.arm, baseArm: rb.arm,
    mana: 0, maxMana: rb.mana, shield: 0, shieldT: 0, buffs: [], stun: 0, blind: 0, slow: 0, silence: 0, banish: 0, charm: 0, root: 0, dream: 0, taunt: null, shred: 0, empty: 0, mananull: 0,
    cd: .3 + srnd() * .5, mv: null, lunge: 0, lx: 0, lz: 0, flash: 0, rec: 0, rx: 0, rz: 0, castT: 0, dead: false, casts: 0, ph: srnd() * 6, ccImm: 0, conv: false, side: null, hop: 0, alpha: 1, lifesteal: 0};
}
function buffV(u, k) { let v = 0; for (const b of u.buffs) if (b.k === k) v += b.v; return v; }
function has(u, k) { return u.buffs.some(b => b.k === k); }
function addBuff(u, k, v, t, o = {}) { const ex = u.buffs.find(b => b.k === k && b.src === o.src && o.src); if (ex) { ex.t = Math.max(ex.t, t); ex.v = v; return ex; } const b = Object.assign({k, v, t}, o); u.buffs.push(b); return b; }
function stepBuffs(u, dt) { for (let i = u.buffs.length - 1; i >= 0; i--) { const b = u.buffs[i]; b.t -= dt; if (b.tick) { b.acc = (b.acc || 0) + dt; while (b.acc >= b.every) { b.acc -= b.every; b.tick(u, b); } } if (b.t <= 0) { u.buffs.splice(i, 1); if (b.end) b.end(u, b); } } }
const POS_BUFFS = ['dmg', 'as', 'arm', 'dr', 'immune', 'epoche', 'net'];
function stripBuffs(v) { const out = v.buffs.filter(b => POS_BUFFS.includes(b.k) && b.v > 0); v.buffs = v.buffs.filter(b => !out.includes(b)); return out; }
function cleanse(u) { u.stun = 0; u.blind = 0; u.slow = 0; u.silence = 0; u.root = 0; u.dream = 0; u.mananull = 0; u.empty = 0; u.taunt = null; u.buffs = u.buffs.filter(b => !['vuln', 'burn', 'dot', 'weak'].includes(b.k)); }
const ccOk = u => !(u.ccImm > 0 || has(u, 'immune'));
function stun(u, t) { if (u.dead || !ccOk(u)) return; u.stun = Math.max(u.stun, t); u.castT = 0; u.lunge = 0; }
function blind(u, t) { if (!u.dead && ccOk(u)) u.blind = Math.max(u.blind, t); }
function slowU(u, t) { if (!u.dead && ccOk(u)) u.slow = Math.max(u.slow, t); }
function silence(u, t) { if (!u.dead && ccOk(u)) { u.silence = Math.max(u.silence, t); u.mana = 0; } }
function rootU(u, t) { if (!u.dead && ccOk(u)) u.root = Math.max(u.root, t); }

// ---------------------------------------------------------------- traits
let TT = [{cnt: {}, tiers: {}}, {cnt: {}, tiers: {}}];
function teamCounts(list) { const seen = new Set(), cnt = {}; for (const u of list) { if (seen.has(u.id)) continue; seen.add(u.id); for (const k of traitsOf(u.d)) cnt[k] = (cnt[k] || 0) + 1; } return cnt; }
function tierOf(key, n) { const T = FACTIONS[key] || ROLES[key]; let t = 0; T.th.forEach((th, i) => { if (n >= th) t = i + 1; }); return t; }
function teamTiers(list) { const cnt = teamCounts(list), tiers = {}; for (const k in cnt) tiers[k] = tierOf(k, cnt[k]); return {cnt, tiers}; }
const fac = (u, k) => u.d.f === k ? (TT[u.team].tiers[k] || 0) : 0;
const rol = (u, k) => (u.d.r === k && !u.d.solo) || u.d.r2 === k ? (TT[u.team].tiers[k] || 0) : 0;
const tier = (team, k) => TT[team].tiers[k] || 0;

// ---------------------------------------------------------------- battle setup
// The simulation owns logical positions (u.x/u.z) during a battle and draws only from the seeded stream,
// so the same units, motion, side and seed always give the same battle.
const SIM_DT = 0.02;
function startBattle(units, motion, side, seed = 1) {
  SIMRNG.seed(seed); for (const u of units) { if (!u.bench) { u.x = cellX(u.c); u.z = cellZ(u.r); u.mv = null; } }
  Object.assign(B, {onEnd: null, seed, acc: 0, timeout: false, hitstop: 0, slowmo: null, on: true, t: 0, units, ev: [], rule: motion.id, motion, side, esc: 0, nextFate: 6, nextCov: [4, 4], sideMul: [1, 1], obols: 0, ruleObols: 0, stats: {}, rep: {taken: {}, healed: {}, kos: {}, blk: {}}, cut: null, cutsUsed: 0, lastCut: -9, over: false, spoke: new Set(), crown: [null, null], parl: typeof parlOn === 'function' && parlOn(), castBy: null});
  if (B.parl) for (const u of units) if (!u.bench) { u.rng = 99; const st = parlSeat(u); u.x = st.x; u.z = st.z; u.fy = st.fy; } // Parliament: every member reaches the far bench, and nobody crosses the floor
  for (const team of [0, 1]) TT[team] = teamTiers(alive(team));
  B.hype = [0, 0]; B.viral = [false, false]; B.lastCast = [null, null];
  for (const u of alive()) {
    if (u.id === 'rand') u.noAid = true; // refuses all help, on principle
    const st = motion.st[u.id]; const mySide = u.team === 0 ? side : (side === 'A' ? 'N' : 'A');
    u.side = st ? st[0] : null; u.conv = !!(st && st[0] === mySide);
    if (u.conv) { u.maxHp *= 1.2; u.hp = u.maxHp; u.mana += 20; }
    const bw = rol(u, 'bulwark'); if (bw) { u.arm += [0, 25, 55, 90][bw]; }
    const ag = rol(u, 'agitator'); if (ag) u.lifesteal += [0, .15, .25, .35][ag];
    const ci = fac(u, 'citadel'); if (ci) { u.shield = u.maxHp * (ci >= 2 ? .35 : .2); u.shieldT = 99; if (ci >= 2) u.ccImm = 99; }
    const lo = fac(u, 'logical'); if (lo) u.mana += lo >= 2 ? u.maxMana : 40;
    const ar = fac(u, 'architects'); if (ar >= 2) u.maxMana = Math.max(30, u.maxMana - 20);
    if (B.rule === 'self') u.mana = u.maxMana - srr(0, 18);
    if (B.rule === 'image') { u.shield += u.maxHp * .15; u.shieldT = 99; }
    u.mana = Math.min(u.mana, u.maxMana); u.hpLag = u.hp; u.cd = .25 + srnd() * .55;
  }
  // footnotes, then doctrines (js/footnotes.js), before the alliances
  B.doc = [[], []]; B.docObols = 0;
  if (typeof applyItems === 'function') for (const u of alive()) applyItems(u);
  if (typeof applyDoctrines === 'function') for (const team of [0, 1]) { const r = applyDoctrines(team, alive(team), TT[team].tiers); B.doc[team] = r.on; if (team === 0) B.docObols = r.obol; }
  applyEntanglements();
  if (typeof dailyApply === 'function') dailyApply(alive()); else B.twist = null;
  for (const team of [0, 1]) { // crowns
    const list = alive(team); if (!list.length) continue; const top = [...list].sort((a, b) => b.d.c * 3 ** (b.star - 1) - a.d.c * 3 ** (a.star - 1) || b.maxHp - a.maxHp)[0];
    const sv = tier(team, 'sovereign'); if (sv) { top.crownF = sv; const m = sv >= 2 ? 1.6 : 1.3; top.maxHp *= m; top.hp = top.maxHp; }
    if (B.rule === 'state') { top.crownM = true; top.maxHp *= 1.3; top.hp = top.maxHp; B.crown[team] = top; }
    if (top.crownF || top.crownM) fxAdd({k: 'pillar', x: top.x, z: top.z, col: '#ffd870', life: .9, w: .4});
  }
  for (const u of alive()) u.hpLag = u.hp;
  // agitators leap at the weakest rival
  if (!B.parl) later(.15, () => { for (const u of alive()) if (rol(u, 'agitator') >= 2) { const v = weakest(enemiesOf(u)); if (v) leapTo(u, v, .5); } });
}
// intellectual entanglements: alliances among allies, rivalries across the floor (js/content/entanglements.js)
let ENT_ENABLED = true; // the simulator switches this off to measure what entanglements are worth
function applyEntanglements() {
  B.ent = {all: [[], []], riv: []}; if (typeof ALLIANCES === 'undefined' || !ENT_ENABLED) return;
  for (const team of [0, 1]) { const list = alive(team); const ids = [...new Set(list.map(u => u.id))];
    for (const {a, present} of activeAlliances(ids)) { B.ent.all[team].push(a.id); const f = a.fx;
      for (const u of list) { if (!present.includes(u.id)) continue; (u.entAl = u.entAl || []).push(a);
        if (f.mana) u.mana = Math.min(u.maxMana, u.mana + f.mana); if (f.arm) u.arm += f.arm; if (f.shield) { u.shield += u.maxHp * f.shield; u.shieldT = 99; }
        u.entDmg = (u.entDmg || 0) + (f.dmg || 0); u.entAs = (u.entAs || 0) + (f.as || 0); u.entAb = (u.entAb || 0) + (f.ab || 0); } } }
  const all = alive(); for (const r of activeRivalries(alive(0).map(u => u.id), alive(1).map(u => u.id))) { B.ent.riv.push(r.id);
    for (const u of all) { if (u.id !== r.a && u.id !== r.b) continue; const other = u.id === r.a ? r.b : r.a; const foes = all.filter(v => v.id === other && v.team !== u.team); if (foes.length) { u.rivals = (u.rivals || []).concat(foes); u.rivalOf = r; } } }
  if (typeof entangleFx === 'function') entangleFx(B.ent);
}
const RIVAL_DMG = .18;
function sharedAlliance(u, v, key) { if (!u.entAl || !v.entAl) return null; return u.entAl.find(a => a.fx[key] && v.entAl.includes(a)) || null; }
function later(t, fn) { B.ev.push({t: B.t + t, fn}); }

// ---------------------------------------------------------------- damage pipeline
function dmgMul(src, kind) {
  let m = 1 + buffV(src, 'dmg') - buffV(src, 'weak'); const T = TT[src.team].tiers;
  if (src.conv) m += .2;
  if (src.entDmg) m += src.entDmg; if (src.itDmg) m += src.itDmg;
  if (src.crownF) m += src.crownF >= 2 ? .6 : .3; if (src.crownM) m += .3;
  if ((T.hellenic || 0) >= 2) m += .15;
  const sp = fac(src, 'spectacle'); if (sp && B.hype) m += .03 * B.hype[src.team];
  if (src.hotT && B.t < 5) m += src.hotT;
  const ab = fac(src, 'abyss'); if (ab) m += (ab >= 2 ? 1 : .5) * (1 - src.hp / src.maxHp);
  if (fac(src, 'invisible') >= 2) m += Math.min(.4, (S.gold || 0) * .01);
  if (kind === 'atk') { const sc = rol(src, 'scholar'); if (sc) m += [0, .15, .3, .5][sc]; }
  if (B.rule === 'nature' && src.hp < src.maxHp * .5) m += .3;
  if (B.rule === 'history') m += B.esc * .15;
  return m * B.sideMul[src.team];
}
function effArm(v) { let a = v.arm + buffV(v, 'arm') - v.shred; if (v.empty > 0) return 0;
  const cr = B.units.find(x => !x.dead && !x.bench && x.team === v.team && x.crownF >= 2); if (cr && cr !== v && cheb(cr, v) <= 1) a += 25; return Math.max(0, a); }
function takenMul(v) {
  let m = 1 - buffV(v, 'dr') + buffV(v, 'vuln');
  const ea = fac(v, 'eastern'); if (ea) m *= ea >= 2 ? .65 : .8;
  if (tier(v.team, 'eastern') >= 2 && !ea && alive(v.team).some(x => x !== v && x.d.f === 'eastern' && cheb(x, v) <= 1)) m *= .9;
  if (v.itDR) m *= 1 - v.itDR;
  if (fac(v, 'spectacle') >= 3 && B.hype) m *= 1 - .02 * B.hype[v.team];
  if (has(v, 'epoche')) m = 0; return Math.max(0, m);
}
function damage(src, tgt, amt, kind = 'ab', o = {}) {
  if (!tgt || tgt.dead || tgt.banish > 0 || amt <= 0) return 0;
  const [tx, ty, tz] = wpos(tgt, .7);
  if (src && kind !== 'true' && kind !== 'reflect') amt *= dmgMul(src, kind);
  if (src && src.rivals && kind !== 'reflect' && src.rivals.includes(tgt)) amt *= 1 + RIVAL_DMG;
  if (src && kind === 'atk') { let miss = 0; if (src.blind > 0 || src.dream > 0) miss = .5; if (B.rule === 'certainty') miss = 1 - (1 - miss) * .8;
    if (srnd() < miss) { num(tx, ty, tz, src.dream > 0 ? 'dreaming' : B.rule === 'certainty' && !src.blind ? 'doubt' : 'miss', '#b8b0c8', {size: .75}); glyphs(tx, ty, tz, ['?'], '#c8c0ff', 1); return 0; } }
  let crit = false; if (src && kind === 'atk') { const cc = .15 + (fac(src, 'logical') >= 2 ? .2 : 0) + (src.itCrit || 0); if (srnd() < cc) { amt *= 1.5; crit = true; } }
  let arm = effArm(tgt); if (src && kind === 'ab' && fac(src, 'deconstructors') >= 2) arm = 0; if (o.pierce) arm = 0;
  let d = (kind === 'true' || kind === 'reflect') ? amt : amt * 100 / (100 + arm);
  d *= takenMul(tgt); if (d <= 0) { if (has(tgt, 'epoche')) num(tx, ty, tz, 'suspended', '#c8b6ff', {size: .7}); return 0; }
  // spontaneous order: the network shares the blow
  const net = tgt.buffs.find(b => b.k === 'net'); if (net && !o.shared) { const mem = alive(tgt.team).filter(x => x.buffs.some(b => b.k === 'net' && b.g === net.g)); if (mem.length > 1) { for (const x of mem) if (x !== tgt) damage(src, x, d / mem.length, 'true', {shared: true, quiet: true}); d = d / mem.length; } }
  let toHp = d, absorbed = 0; if (tgt.shield > 0) { const a = Math.min(tgt.shield, toHp); tgt.shield -= a; toHp -= a; absorbed = a; }
  // abyss: refuse the first fall
  if (toHp >= tgt.hp && fac(tgt, 'abyss') >= 2 && !tgt.refused) { tgt.refused = true; tgt.undying = 1.5; fxAdd({k: 'ring', x: tgt.x, z: tgt.z, r0: .2, r1: 1, col: '#b06cff', life: .6}); num(tx, ty + .3, tz, 'refuses', '#d0a0ff', {size: .8}); }
  if (tgt.undying > 0) toHp = Math.min(toHp, Math.max(0, tgt.hp - 1));
  tgt.hp -= toHp; const total = d;
  // mana from being struck
  if (!(tgt.mananull > 0)) tgt.mana = Math.min(tgt.maxMana, tgt.mana + total / tgt.maxHp * 42 * (B.rule === 'desire' ? 2 : 1) * (tgt.mslow > 0 ? .6 : 1));
  if (tgt.scene > 0 && total > 0) hypeAdd(tgt.team, 1);
  if (B.rule === 'reason') tgt.trial = Math.min(15, (tgt.trial || 0) + 1);
  // reactions
  if (!o.quiet) { tgt.flash = Math.max(tgt.flash, kind === 'atk' ? .7 : 1); if (d > tgt.maxHp * .1) tgt.sq = Math.min(1, (tgt.sq || 0) + d / tgt.maxHp * 2.2); if (src) { const dx = tgt.x - src.x, dz = tgt.z - src.z, l = Math.hypot(dx, dz) || 1; tgt.rec = 1; tgt.rx = dx / l; tgt.rz = dz / l; }
    const col = crit ? '#ffd23a' : kind === 'atk' ? '#ffffff' : kind === 'dot' ? '#ffa860' : '#ffe8c0';
    if (total >= 1) num(tx, ty, tz, Math.round(total) + (crit ? '!' : ''), col, {size: crit ? 1.3 : kind === 'atk' ? .8 : kind === 'dot' ? .72 : 1.05, crit, tgt: tgt.uid});
    if (crit) { stopT(.05); shake(2.5); sparks(tx, ty, tz, '#ffd23a', 10, 5); } }
  if (B.rep) B.rep.taken[tgt.uid] = (B.rep.taken[tgt.uid] || 0) + total; // post-battle report only; never read by the simulation
  if (B.rep && B.rep.blk) B.rep.blk[tgt.uid] = (B.rep.blk[tgt.uid] || 0) + Math.max(0, amt - d) + absorbed; // armour and shields: the live tally only
  if (src) { B.stats[src.uid] = (B.stats[src.uid] || 0) + total;
    const ls = src.lifesteal + (B.rule === 'pleasure' ? .15 : 0); if (ls > 0 && !src.dead && kind !== 'reflect') heal(src, total * ls, true);
    if (B.rule === 'morality' && kind !== 'reflect' && kind !== 'true' && !src.dead) damage(null, src, total * .2, 'reflect', {quiet: true}); }
  if (src && tgt.itThorns && kind === 'atk' && !src.dead) damage(null, src, total * tgt.itThorns, 'reflect', {quiet: true});
  if (src && kind === 'atk') { const dc = fac(src, 'deconstructors'); if (dc) tgt.shred = Math.min(60, tgt.shred + (dc >= 2 ? 12 : 6)); }
  if (tgt.hp <= 0.5 && !(tgt.undying > 0)) ko(tgt, src);
  return total;
}
function heal(u, amt, quiet) { if (u.dead || amt <= 0 || u.noAid) return; if (B.rule === 'god') amt *= 1.5; if (B.twist === 'office') amt *= 1.5; const before = u.hp; u.hp = Math.min(u.maxHp, u.hp + amt); const got = u.hp - before; if (B.rep) B.rep.healed[u.uid] = (B.rep.healed[u.uid] || 0) + got; if (G.ok && got > u.maxHp * .08) light(u.x, 1, u.z + .3, '#8affa0', .9, 1.6, .5, {follow: u});
  if (!quiet || got > 30) { const [x, y, z] = wpos(u, .5); for (let i = 0; i < 5; i++) part({x: x + srr(-.25, .25), y: y + srr(-.3, .3), z, vy: srr(.8, 1.5), life: srr(.6, 1), col: '#a8ffb0', k: 'glow', s: srr(.05, .09)}); if (got >= 40 && !quiet) num(x, y + .2, z, '+' + Math.round(got), '#9cf5a4', {size: .72}); } }
function shieldU(u, amt, t = 99) { if (u.dead || u.noAid) return; if (B.rule === 'god') amt *= 1.5; if (B.twist === 'office') amt *= 1.5; u.shield += amt; u.shieldT = Math.max(u.shieldT, t); fxAdd({k: 'ring', x: u.x, z: u.z, r0: .2, r1: .7, col: '#cfe6ff', life: .45}); if (G.ok) light(u.x, 1, u.z + .3, '#bcd8ff', .8, 1.6, .5, {follow: u}); }
function ko(u, src) {
  if (u.dead) return; u.dead = true; u.hp = 0; if (src && B.rep) B.rep.kos[src.uid] = (B.rep.kos[src.uid] || 0) + 1; if (B.rep) (B.rep.died || (B.rep.died = {}))[u.uid] = B.t; sfx('ko'); shake(4); stopT(.07); arenaEvent('fall', {u});
  if (B.parl) { u.slump = true; u.dieT = 0; const col = parlCol(u), [x0, y0, z0] = wpos(u, .9); burst(x0, y0, z0, col, 14, 1.6); fxAdd({k: 'ring', x: u.x, z: u.z, h: u.fy || 0, r0: .2, r1: .9, col, life: .6, w: .06}); }
  else if (figReady(u.id)) { u.dieT = 0; const col = FACTIONS[u.d.f].col; gfx({k: 'soul', x: u.x, y: (u.fy || 0) + .2, z: u.z, col: lighten(col, .3), r: .26, h: 1.5, life: 1.3, spin: 5}); gfx({k: 'wave', x: u.x, y: u.fy || 0, z: u.z, col, r: 1.5, life: .7}); const [x0, y0, z0] = wpos(u, .7); debris(x0, y0, z0, col, 10, 2.6, {glow: .8}); burst(x0, y0, z0, col, 22, 3); sparks(x0, y0, z0, '#ffffff', 10, 5); light(x0, y0, z0, col, 2.4, 3.2, .6); fxAdd({k: 'ring', x: u.x, z: u.z, r0: .2, r1: 1.4, col, life: .6, w: .08}); fxAdd({k: 'pillar', x: u.x, z: u.z, col, life: .9, w: .35}); }
  else shatter(u);
  const [x, y, z] = wpos(u, 1.1); fxAdd({k: 'text', x, y, z, txt: typeof koQuip === 'function' ? koQuip() : 'persuaded', col: '#e8dcc8', life: 1.3, small: true});
  if (B.crown && B.crown[u.team] === u) { B.sideMul[u.team] *= .85; fxAdd({k: 'text', x, y: y + .35, z, txt: 'the crown falls', col: '#ffd870', life: 1.6}); flash('#ffd870', .2); }
  const killer = 1 - u.team;
  if (killer === 0) { const iv = tier(0, 'invisible'); if (iv && B.obols < (iv >= 2 ? 5 : 2)) { B.obols++; coinFountain(x, y, z); }
    if (B.rule === 'markets' && B.ruleObols < 4) { B.ruleObols++; coinFountain(x, y, z); } }
  if (u.entAl) for (const v of alive(u.team)) { const a = sharedAlliance(u, v, 'grief'); if (a) { heal(v, v.maxHp * a.fx.grief); fxAdd({k: 'ring', x: v.x, z: v.z, r0: .1, r1: .8, col: '#e8d8ff', life: .7}); } }
  for (const v of alive(u.team)) { const va = fac(v, 'vanguard'); if (va) { addBuff(v, 'as', .15, 99); if (va >= 2) heal(v, v.maxHp * .15); fxAdd({k: 'ring', x: v.x, z: v.z, r0: .1, r1: .6, col: '#ff5a3c', life: .5}); } }
  if (B.rule === 'death') { later(.12, () => { u.lastWords = true; doCast(u, true, true); }); }
}
function coinFountain(x, y, z) { sfx('coin'); for (let i = 0; i < 8; i++) part({x, y, z, vx: srr(-1.2, 1.2), vy: srr(2.5, 4.5), vz: srr(-.6, .6), g: -9, life: 1.1, k: 'coin', add: false, s: .09, ph: srnd() * 6, floor: .05}); }

// ---------------------------------------------------------------- movement
function moveTo(u, c, r, dur = .38, hop = 0) { if (B.parl) return false; if (c < 0 || r < 0 || c >= COLS || r >= ROWS || occ(c, r, u)) return false; u.mv = {c0: u.c, r0: u.r, c1: c, r1: r, t: 0, dur, hop}; return true; }
function leapTo(u, v, dur = .45) { if (u.dead || !v || B.parl) return false; const [vc, vr] = tileOf(v); const f = freeNear(vc, vr, u, 2); if (!f) return false; u.mv = {c0: u.c, r0: u.r, c1: f[0], r1: f[1], t: 0, dur, hop: 1.1}; const ox = u.x, oz = u.z;
  later(dur, () => { if (u.dead) return; fxAdd({k: 'ring', x: u.x, z: u.z, r0: .1, r1: 1, col: FACTIONS[u.d.f].col, life: .4}); smoke(u.x, 0, u.z, '#3a3040', 3); shake(2); }); return true; }
function knock(u, from, n = 1) { if (u.dead || !ccOk(u) || B.parl) return; const [fc, fr] = tileOf(from), [c, r] = tileOf(u); const dc = Math.sign(c - fc), dr = Math.sign(r - fr) || (u.team ? -1 : 1); for (let k = n; k > 0; k--) if (moveTo(u, c + dc * k, r + dr * k, .22, .4)) return; }
function teleport(u, c, r) { if (B.parl) return; u.c = c; u.r = r; u.x = cellX(c); u.z = cellZ(r); u.mv = null; }
function stepToward(u, t) { if (u.root > 0 || B.parl) return; const [tc, tr] = tileOf(t); let best = null, bd = 1e9;
  for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) { if (!dc && !dr) continue; const c = u.c + dc, r = u.r + dr; if (c < 0 || r < 0 || c >= COLS || r >= ROWS || occ(c, r, u)) continue;
    const d = Math.max(Math.abs(tc - c), Math.abs(tr - r)) + Math.hypot(tc - c, tr - r) * .02 + (dc && dr ? .01 : 0); if (d < bd) { bd = d; best = [c, r]; } }
  const cur = Math.max(Math.abs(tc - u.c), Math.abs(tr - u.r)); if (best && bd < cur + .5) moveTo(u, best[0], best[1], .38 * (u.slow > 0 ? 1.8 : 1)); }
function findTarget(u) {
  if (u.taunt && u.taunt.t > 0 && !u.taunt.by.dead) return u.taunt.by;
  const pool = enemiesOf(u); if (!pool.length) return null;
  if (u.rivals) { const rv = u.rivals.find(v => !v.dead && !(v.banish > 0) && teamOf(v) !== teamOf(u) && cheb(u, v) <= u.rng + 1); if (rv) return rv; }
  if (u.target && !u.target.dead && !(u.target.banish > 0) && teamOf(u.target) !== teamOf(u) && cheb(u, u.target) <= u.rng) return u.target;
  return nearestTo(u, pool);
}

// ---------------------------------------------------------------- the step
function battleStep(dt) {
  B.t += dt;
  for (let i = B.ev.length - 1; i >= 0; i--) { if (B.ev[i].t <= B.t) { const e = B.ev.splice(i, 1)[0]; try { e.fn(); } catch (err) { console.error(err); } } }
  if (B.over) return;
  if (B.rule === 'history' && B.t >= (B.esc + 1) * 6) { B.esc++; dialecticPulse(); }
  if (B.rule === 'freewill' && B.t >= B.nextFate) { B.nextFate += 6; fatePulse(); }
  for (const team of [0, 1]) { const cv = tier(team, 'covenant'); if (cv && B.t >= B.nextCov[team]) { B.nextCov[team] += cv >= 2 ? 3 : 4; const v = lowestPct(alive(team))[0]; if (v) { heal(v, v.maxHp * (cv >= 2 ? .2 : .1)); fxAdd({k: 'pillar', x: v.x, z: v.z, col: '#ffe7a8', life: .7, w: .3}); } } }
  for (const u of B.units) {
    if (u.dead || u.bench) continue;
    stepBuffs(u, dt);
    for (const k of ['stun', 'blind', 'slow', 'silence', 'root', 'dream', 'empty', 'mananull', 'ccImm', 'mslow', 'scene']) if (u[k] > 0) u[k] -= dt;
    if (u.charm > 0) { u.charm -= dt; if (u.charm <= 0) u.target = null; }
    if (u.banish > 0) { u.banish -= dt; if (u.banish <= 0 && u.onReturn) { const f = u.onReturn; u.onReturn = null; f(); } continue; }
    if (u.taunt) { u.taunt.t -= dt; if (u.taunt.t <= 0) u.taunt = null; }
    if (u.undying > 0) { u.undying -= dt; if (u.undying <= 0 && u.hp <= 1.01) ko(u, null); }
    if (u.shieldT < 90 && u.shield > 0) { u.shieldT -= dt; if (u.shieldT <= 0) u.shield = 0; }
    if (u.castT > 0) u.castT -= dt;
    if (u.itRegen && u.hp < u.maxHp) heal(u, u.maxHp * u.itRegen * dt, true);
    if (u.mv) { u.mv.t += dt / u.mv.dur; if (u.mv.t >= 1) { u.c = u.mv.c1; u.r = u.mv.r1; u.mv = null; u.x = cellX(u.c); u.z = cellZ(u.r); } else { const k = ease(clamp(u.mv.t, 0, 1)); u.x = lerp(cellX(u.mv.c0), cellX(u.mv.c1), k); u.z = lerp(cellZ(u.mv.r0), cellZ(u.mv.r1), k); } continue; }
    if (u.stun > 0) continue;
    const t = findTarget(u); u.target = t; if (!t) continue;
    if (u.mana >= u.maxMana && !(u.silence > 0) && u.castT <= 0) { doCast(u); continue; }
    if (cheb(u, t) <= u.rng) {
      u.cd -= dt;
      if (u.cd <= 0) { let asm = 1 + buffV(u, 'as'); const rf = tier(teamOf(u), 'reformer'); asm += [0, .08, .16, .25][rf]; if (u.slow > 0) asm *= .6;
        if (u.entAs) asm += u.entAs;
        if (fac(u, 'enlightened')) asm += .06 * Math.min(u.exp || 0, fac(u, 'enlightened') >= 2 ? 10 : 5);
        if (B.rule === 'reason') asm += Math.min(.6, (u.trial || 0) * .04);
        u.cd = 1 / (u.as * asm); attack(u, t); }
    } else { u.cd = Math.max(u.cd, .15); stepToward(u, t); }
  }
  const a0 = alive(0).length, a1 = alive(1).length;
  if ((!a0 || !a1 || B.t > 48) && !B.over) { B.over = true; let win = a0 > 0 && !a1; if (B.t > 48 && a0 && a1) { const p = t => alive(t).reduce((s, u) => s + u.hp / u.maxHp, 0); win = p(0) >= p(1); B.timeout = true; } later(1.1, () => (B.onEnd || endBattle)(win)); if (!a1 || !a0) { slowmo(.3, 1.2); } celebrate(win ? 0 : 1); }
}
// a compact fingerprint of a finished battle: identical in the browser and the headless simulator
function battleDigest(units) { const per = units.map(u => [u.id, u.team, u.star, u.dead ? 1 : 0, Math.round(u.hp), Math.round(B.stats[u.uid] || 0), u.casts]); const s = JSON.stringify(per) + ':' + B.t.toFixed(4);
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
// build the two sides exactly as the simulator does: team 1 is given in its own frame (rows HALF..ROWS−1) and mirrored
function simUnits(a, b) { const units = [];
  for (const x of a) { const u = makeUnit(x.id, x.star || 1, 0, x.c, x.r); u.bench = false; if (x.items) u.items = x.items.slice(); units.push(u); }
  for (const x of b) { const r = x.r >= HALF ? ROWS - 1 - x.r : x.r; const u = makeUnit(x.id, x.star || 1, 1, COLS - 1 - x.c, r); u.bench = false; if (x.items) u.items = x.items.slice(); units.push(u); }
  return units; }
// a projectile whose hit is resolved on simulation time; the visual (shoot) is cosmetic and optional
function launch(o) { if (B.parl && B.castBy) o = parlLaunch(o); const a = o.from, b = o.to; const dist = Math.hypot(b[0] - a[0], b[2] - a[2]) || .1; const dur = o.dur || dist / (o.sp || 9); const hit = o.hit;
  if (hit) later(dur, hit); if (typeof shoot === 'function') shoot(Object.assign({}, o, {dur, hit: null})); }
function slowmo(ts, t) { B.slowmo = {ts, t}; }
function celebrate(team) { later(.25, () => { for (const u of alive(team)) { u.lev = 1.6; u.castT = .5; const c2 = team === 0 ? (S.side === 'A' ? '#f3c661' : '#dfe8f6') : (S.side === 'A' ? '#dfe8f6' : '#f3c661');
  fxAdd({k: 'pillar', x: u.x, z: u.z, col: c2, life: 1.2, w: .3}); const [x, y, z] = wpos(u, 1); for (let i = 0; i < 10; i++) part({x: x + srr(-.4, .4), y: y + srr(0, .6), z, vy: srr(.5, 1.4), vx: srr(-.3, .3), life: srr(1, 1.8), col: c2, k: 'glow', s: srr(.04, .08)}); } }); }
function stopT(t) { B.hitstop = Math.max(B.hitstop || 0, t); }
function attack(u, t) {
  const melee = u.rng <= 1; u.lunge = 1; const dx = t.x - u.x, dz = t.z - u.z, l = Math.hypot(dx, dz) || 1; u.lx = dx / l; u.lz = dz / l;
  u.mana = Math.min(u.maxMana, u.mana + (u.mananull > 0 ? 0 : 10 * (B.rule === 'desire' ? 2 : 1) * (u.mslow > 0 ? .6 : 1))); u.exp = (u.exp || 0) + 1;
  const dmg = u.atk; const col = FACTIONS[u.d.f].col;
  const first = !u.firstHit; u.firstHit = true;
  const onHit = () => { if (t.dead) return; const dealt = damage(u, t, dmg, 'atk');
    const qs = rol(u, 'questioner'); if (first && qs && dealt > 0) { stun(t, [0, 1, 1.6, 2.2][qs]); const [x, y, z] = wpos(t, 1.5); glyphs(x, y, z, ['?'], '#d8c0ff', 1, {s: .4, vy: .6, life: 1}); sfx('question'); }
    const sc = rol(u, 'scholar'); if (sc >= 2 && dealt > 0) for (const v of nbrs(t, enemiesOf(u))) damage(u, v, dmg * (sc >= 3 ? .5 : .3), 'atk', {quiet: false});
    const [x, y, z] = wpos(t, .7); const hc = melee ? col : (TRAIL[u.d.atk] || col); if (melee) dirSparks(x, y, z, u.lx, u.lz, hc, 9, 5); else sparks(x, y, z, hc, 5, 3); part({x, y, z, life: .18, col: hc, k: 'flare', s: .35}); if (G.ok) { light(x, y + .2, z + .3, hc, .9, 1.8, .22); gfx({k: 'shell', x, y, z, col: hc, r: melee ? .3 : .24, sq: melee ? .8 : 1, life: .2}); } };
  if (melee) { later(.11, () => { if (u.dead) return; const p = wpos(t, .75); fxAdd({k: 'slash', p, col, life: .28, r: .55, rot: srr(-.5, .5), a0: srr(-3, -1.8)}); sfx('hit'); onHit(); }); }
  else if (B.parl) { later(.12, () => { if (u.dead) return; sfx('shoot'); const a0 = wpos(u, .95), b0 = wpos(t, .6); launch({from: parlCharge(u), to: b0, dur: (Math.hypot(b0[0] - a0[0], b0[2] - a0[2]) || .1) / 10, target: t, kind: 'spell', col: parlCol(u), big: u.d.c >= 4, arc: .35, hit: () => { sfx('hitR'); onHit(); }}); }); }
  else { later(.08, () => { if (u.dead) return; sfx('shoot'); launch({from: wpos(u, .95), to: wpos(t, .6), target: t, kind: u.d.atk, sp: 11, arc: u.d.atk === 'flask' || u.d.atk === 'grain' ? 1.2 : .3, hit: () => { sfx('hitR'); onHit(); }}); }); }
}
function dialecticPulse() { flash('#ff9a5a', .12, .5); sfx('strife'); fxAdd({k: 'ring', x: 0, z: 0, r0: .5, r1: 6, col: '#ffb070', life: 1, w: .1}); const [x, y, z] = [0, 2.4, 0]; fxAdd({k: 'text', x, y, z, txt: 'the debate escalates · +' + B.esc * 15 + '%', col: '#ffc890', life: 1.8}); }
function fatePulse() { sfx('gong'); flash('#c8d0ff', .18, .6); fxAdd({k: 'circle', x: 0, z: 0, r: 4.2, col: '#b8c4ff', life: 1.4, chars: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'], n: 12, step: 5, spin: .6});
  const us = sshuffle(alive()); us.forEach((u, i) => later(.05 + i * .06, () => { if (!u.dead && !(u.banish > 0)) doCast(u, true, true); })); }

// ---------------------------------------------------------------- casting
function abPower(u) { let s = ABMUL[u.star - 1]; const v = rol(u, 'visionary'); if (v) s *= 1 + [0, .25, .55, .9][v]; const a = fac(u, 'architects'); if (a) s *= a >= 2 ? 1.6 : 1.3; if (u.entAb) s *= 1 + u.entAb; if (u.itAb) s *= 1 + u.itAb; return s; }
function doCast(u, forced, quick) {
  if (!ABIL[u.id]) return; const t = (u.target && !u.target.dead && teamOf(u.target) !== teamOf(u)) ? u.target : nearestTo(u, enemiesOf(u));
  if (!forced) u.mana = 0; u.castT = .5; u.casts++;
  if (B.hype) { B.lastCast[u.team] = u.id; hypeAdd(0, 1); hypeAdd(1, 1); }
  // the death of the author: a muted move is spent and means nothing
  if (u.muted) { u.muted = false; const [mx, my, mz] = wpos(u, 1.75); fxAdd({k: 'text', x: mx, y: my, z: mz, txt: 'means nothing', col: '#b8b0c8', life: 1.2, small: true}); return; }
  if (B.rule === 'desire' && !u.dead) damage(null, u, u.maxHp * .08, 'true', {quiet: true});
  if (fac(u, 'hellenic')) for (const v of alliesOf(u)) if (v !== u && v.d.f === 'hellenic') v.mana = Math.min(v.maxMana, v.mana + 25);
  if (u.entAl) for (const v of alliesOf(u)) { if (v === u) continue; const a = sharedAlliance(u, v, 'teach'); if (a) v.mana = Math.min(v.maxMana, v.mana + a.fx.teach); }
  let fire = () => { if (!u.lastWords && u.dead) return; castFx(u); try { ABIL[u.id](u, t || u, abPower(u)); } catch (e) { console.error(u.id, e); } };
  if (B.parl) fire = () => { if (!u.lastWords && u.dead) return; parlCast(u, t || u, () => { try { ABIL[u.id](u, t || u, abPower(u)); } catch (e) { console.error(u.id, e); } }); };
  // speak to the motion
  const st = B.motion.st[u.id]; if (st && !B.spoke.has(u.uid) && typeof speak === 'function') { B.spoke.add(u.uid); speak(u, st); }
  const [x, y, z] = wpos(u, 1.75); if (!forced) fxAdd({k: 'text', x, y, z, txt: u.d.ab, col: lighten(FACTIONS[u.d.f].col, .3), life: 1.1, small: true});
  if (!quick && typeof wantCut === 'function' && wantCut(u)) { B.cut = {t: 1.05, fn: fire}; cutin(u); } else fire();
}
// THE SPECTACLE: Hype is shared by the school, built by every move anyone casts (and every hit on Debord mid-scene)
function hypeAdd(team, n) { const sp = tier(team, 'spectacle'); if (!sp || !B.hype) return; const cap = sp >= 2 ? 15 : 10;
  const was = B.hype[team]; B.hype[team] = Math.min(cap, was + n); if (B.hype[team] === was) return;
  if (sp >= 2 && !B.viral[team] && B.hype[team] >= (sp >= 3 ? 6 : 10)) { B.viral[team] = true; later(.2, () => goViral(team)); } }
function goViral(team) { const rid = B.lastCast[1 - team]; if (!rid || !ABIL[rid] || B.over) return;
  const c = alive(team).filter(u => u.d.f === 'spectacle').sort((a, b) => b.d.c * 3 ** (b.star - 1) - a.d.c * 3 ** (a.star - 1) || a.uid - b.uid)[0]; if (!c) return;
  const t = nearestTo(c, enemiesOf(c)); if (!t) return; const [x, y, z] = wpos(c, 1.9);
  fxAdd({k: 'text', x, y, z, txt: 'goes viral: ' + CHM[rid].ab, col: '#b4ff4a', life: 1.6}); ringAt(c, '#b4ff4a', 1.4, .7); castFx(c);
  try { ABIL[rid](c, t, abPower(c)); } catch (e) { console.error('viral', rid, e); } }
function castFx(u) { const col = FACTIONS[u.d.f].col; fxAdd({k: 'circle', x: u.x, z: u.z, h: u.fy || 0, r: .62, col, life: .8, n: 5, step: 2, spin: 2}); const [x, y, z] = wpos(u, .6);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; part({x: x + Math.cos(a) * .4, y: y - .5, z: z + Math.sin(a) * .4, vy: srr(1.5, 2.8), life: srr(.4, .7), col, k: 'spark', s: .025, drag: 1}); }
  part({x, y: y + .2, z, life: .35, col, k: 'flare', s: .9}); sfx('cast', u.d.f); arenaEvent('cast', {u});
  if (G.ok) { light(x, y + .3, z, col, 1.6, 3.2, .7); const b = u.fy || 0; gfx({k: 'helix', x: u.x, y: b, z: u.z, col, r: .4, h: 1.9, life: .85, follow: u}); gfx({k: 'helix', x: u.x, y: b, z: u.z, col, r: .3, h: 1.6, life: .75, rev: 1, spin: 6, follow: u, a: .6}); gfx({k: 'wave', x: u.x, y: b, z: u.z, col, r: .95, life: .5}); } }
