#!/usr/bin/env node
// AGORA test suite: node tools/test.js
// Runs headless (no browser). Covers content integrity, art files, the asset manifest,
// entanglement ids, determinism, an all-champions fuzz, save migration and stage content.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const {api, runBattle, ROOT} = require('./simcore');
let pass = 0, fail = 0; const failures = [];
function t(name, fn) { try { const r = fn(); if (r === false) throw new Error('returned false'); pass++; console.log('  ok  ' + name); } catch (e) { fail++; failures.push(name + ': ' + e.message); console.log('  FAIL ' + name + ' — ' + e.message); } }
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m || ''} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const ok = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const A = api();

console.log('content');
t('67 champions, 13 factions: 5 per school, 7 in The Spectacle', () => { eq(A.CH.length, 67); eq(Object.keys(A.FACTIONS).length, 13); for (const f of Object.keys(A.FACTIONS)) eq(A.CH.filter(c => c.f === f).length, f === 'spectacle' ? 7 : 5, f); });
t('every champion has a signature ability implementation', () => { const miss = A.CH.filter(c => typeof A.ABIL[c.id] !== 'function').map(c => c.id); eq(miss.join(','), ''); });
t('every champion has required fields', () => { for (const c of A.CH) for (const k of ['id', 'name', 'short', 'f', 'r', 'c', 'dates', 'idea', 'ab', 'abd', 'work']) ok(c[k] !== undefined && c[k] !== '', c.id + '.' + k); });
t('The Spectacle builds Hype from every cast and goes viral once; Rand refuses aid', () => { const {runBattle} = require('./simcore');
  const a = ['postman', 'watts', 'barthes', 'mcluhan', 'debord', 'rand'].map((id, i) => ({id, star: 2, c: i, r: i < 3 ? 1 : 2}));
  const b = ['socrates', 'plato', 'kant', 'hume', 'marx', 'nietzsche'].map((id, i) => ({id, star: 2, c: i, r: i < 3 ? 1 : 2}));
  runBattle({a, b, motion: 'god', seed: 3}); ok(A.B.hype[0] >= 6 && A.B.hype[0] <= 15, 'hype ' + A.B.hype[0]); eq(A.B.hype[1], 0); ok(A.B.viral[0]);
  const r = A.B.units.find(u => u.id === 'rand'); ok(r.noAid); });
t('the Daily Dialectic: stable number, seed and twist per day, and the twist reaches the battle', () => { const {runBattle} = require('./simcore'), D = A.daily; ok(D);
  eq(D.dailyNum('2026-11-30'), 1); eq(D.dailyNum('2026-12-01'), 2); eq(D.dailySeed('2026-12-01'), D.dailySeed('2026-12-01')); ok(D.dailySeed('2026-12-01') !== D.dailySeed('2026-12-02'));
  const day = Array.from({length: 40}, (_, k) => '2027-01-' + String(k % 28 + 1).padStart(2, '0')).find(k => D.dailyTwist(k).id === 'tenure'); ok(day, 'some day has Tenure Track');
  const S = require('./simcore').ctx().S; S.form = 'daily'; S.dailyDay = day;
  const a = [{id: 'kant', c: 3, r: 1}], b = [{id: 'hume', c: 3, r: 1}]; runBattle({a, b, seed: 2, maxT: .1}); eq(A.B.twist, 'tenure');
  S.form = undefined; S.dailyDay = undefined; runBattle({a, b, seed: 2, maxT: .1}); eq(A.B.twist, null); });
t('Parliament: nobody crosses the floor, the persuaded stay seated, a division replays from its seed, and other forms are untouched', () => {
  const C = require('./simcore').ctx(), S = C.S, a = ['socrates', 'diogenes', 'kant', 'hume', 'marx', 'nietzsche', 'confucius', 'machiavelli'], b = ['plato', 'aristotle', 'descartes', 'laozi', 'hobbes', 'rousseau', 'mill', 'spinoza'];
  const team = l => l.filter(id => A.CHM[id]).map((id, i) => ({id, star: 1 + (i % 2), c: i % A.COLS, r: A.HALF + Math.floor(i / A.COLS)}));
  const before = runBattle({a: team(a), b: team(b), seed: 7}).hash;
  if (!C.parlOn) { C.PED_H = .12; vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/parliament.js'), 'utf8'), C, {filename: 'js/parliament.js'}); }
  S.form = 'parliament';
  try { const r1 = runBattle({a: team(a), b: team(b), seed: 7}); ok(A.B.parl, 'parliament on'); ok(r1.win !== null, 'the division is decided');
    for (const u of A.B.units) { const s = C.parlSeat(u); ok(Math.abs(u.x - s.x) < 1e-9 && Math.abs(u.z - s.z) < 1e-9 && !u.mv, u.id + ' left its seat'); ok(u.rng === 99); if (u.dead) ok(u.slump, u.id + ' sits down when persuaded'); }
    ok(A.B.units.some(u => u.dead), 'someone is persuaded'); eq(runBattle({a: team(a), b: team(b), seed: 7}).hash, r1.hash, 'replay');
  } finally { S.form = undefined; }
  eq(runBattle({a: team(a), b: team(b), seed: 7}).hash, before, 'the normal form is unchanged'); ok(!A.B.parl); });
t('14 motions; every stance references a real champion', () => { eq(A.MOTIONS.length, 14); for (const m of A.MOTIONS) for (const id of Object.keys(m.st)) ok(A.CHM[id], m.id + ' → ' + id); });
t('every champion holds a position on at least one motion', () => { const none = A.CH.filter(c => !A.MOTIONS.some(m => m.st[c.id])).map(c => c.id); eq(none.join(','), ''); });

console.log('art and manifest');
// The Spectacle has paintings but no sculpted figurine head yet (they stand on the board as painted tokens)
t('portrait and splash art for all 67, head art for every figurine', () => { const miss = []; for (const c of A.CH) for (const d of ['p', 's', 'h']) if (d === 'h' && c.f === 'spectacle') continue; else if (!fs.existsSync(path.join(ROOT, `art/${d}/${c.id}.webp`))) miss.push(d + '/' + c.id); eq(miss.join(','), ''); });
const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8'));
t('manifest format and unique ids', () => { eq(man.format, 'agora-asset-manifest'); const ids = man.assets.map(a => a.id); eq(new Set(ids).size, ids.length, 'duplicate ids'); });
t('manifest: every "present" file exists on disk', () => { const miss = man.assets.filter(a => a.status === 'present' && !fs.existsSync(path.join(ROOT, a.path))).map(a => a.path); eq(miss.join(','), ''); });
t('manifest: no "planned" file is claimed present', () => { const bad = man.assets.filter(a => a.status === 'planned' && fs.existsSync(path.join(ROOT, a.path))).map(a => a.path); eq(bad.join(','), '', 'run tools/gen-manifest.js:'); });
t('manifest: every entry has id, path, category, status, priority', () => { for (const a of man.assets) for (const k of ['id', 'path', 'category', 'status', 'priority']) ok(a[k], a.id + ' ' + k); });
t('art brief exists and mentions every planned category', () => { const b = fs.readFileSync(path.join(ROOT, 'docs/ART_ASSET_BRIEF.md'), 'utf8'); for (const k of ['assets/arenas', 'assets/champions', 'assets/factions', 'assets/ui']) ok(b.includes(k), k); });

console.log('entanglements');
const E = A.ENT;
t('alliance members and rival ids are real champions', () => { for (const a of E.alliances) for (const m of a.members) ok(A.CHM[m], a.id + ' ' + m); for (const r of E.rivalries) { ok(A.CHM[r.a], r.id); ok(A.CHM[r.b], r.id); } });
t('every entanglement has a known relationship type and a note', () => { for (const e of E.alliances.concat(E.rivalries)) { ok(E.kinds[e.rel], e.id + ' rel ' + e.rel); ok(e.note && e.note.length > 20, e.id + ' note'); } });
t('entanglement ids unique', () => { const ids = E.alliances.concat(E.rivalries).map(e => e.id); eq(new Set(ids).size, ids.length); });
t('rivalries have exactly two invented lines', () => { for (const r of E.rivalries) eq((r.lines || []).length, 2, r.id); });
t('no champion is in more than 3 alliances (no mandatory web)', () => { const n = {}; for (const a of E.alliances) for (const m of a.members) n[m] = (n[m] || 0) + 1; const over = Object.entries(n).filter(([, v]) => v > 3); eq(over.length, 0, JSON.stringify(over)); });

console.log('determinism');
// rows in each side's own frame: HALF is the front row (4 on the 7×8 floor)
const H = A.HALF; const teamA = [{id: 'kant', star: 2, c: 2, r: H + 1}, {id: 'hobbes', star: 1, c: 3, r: H + 2}, {id: 'plato', star: 1, c: 4, r: H + 1}, {id: 'socrates', star: 1, c: 1, r: H}];
const teamB = [{id: 'nietzsche', star: 2, c: 3, r: H + 1}, {id: 'marx', star: 1, c: 2, r: H + 1}, {id: 'engels', star: 1, c: 4, r: H}, {id: 'locke', star: 1, c: 1, r: H + 2}];
t('same seed, same battle (hash, time, rng calls)', () => { const a = runBattle({a: teamA, b: teamB, motion: 'state', seed: 42}), b = runBattle({a: teamA, b: teamB, motion: 'state', seed: 42}); eq(a.hash, b.hash); eq(a.t, b.t); eq(a.rngCalls, b.rngCalls); });
t('different seeds diverge', () => { const h = new Set([1, 2, 3, 4, 5].map(s => runBattle({a: teamA, b: teamB, motion: 'god', seed: s}).hash)); ok(h.size >= 3, 'only ' + h.size + ' distinct'); });
t('every motion resolves without error', () => { for (const m of A.MOTIONS) { const r = runBattle({a: teamA, b: teamB, motion: m.id, seed: 7}); ok(r.win !== undefined, m.id); } });
t('entanglements on/off are both deterministic', () => { A.setEnt(false); const a = runBattle({a: teamA, b: teamB, seed: 9}), a2 = runBattle({a: teamA, b: teamB, seed: 9}); A.setEnt(true); eq(a.hash, a2.hash); });

console.log('fuzz');
t('every champion at every star fights and casts without throwing', () => { let casts = 0;
  for (const c of A.CH) for (const star of [1, 2, 3]) { const foe = A.CH[(A.CH.indexOf(c) * 7 + star) % 60].id;
    const r = runBattle({a: [{id: c.id, star, c: 3, r: H + 1}, {id: 'aristotle', star: 1, c: 2, r: H}], b: [{id: foe, star: 1, c: 3, r: H + 1}, {id: 'seneca', star: 1, c: 4, r: H}], motion: A.MOTIONS[star * 3 % 13].id, seed: star * 100 + A.CH.indexOf(c), maxT: 40});
    const me = r.units.find(u => u.id === c.id && u.team === 0); casts += me.casts || 0;
    for (const u of r.units) { ok(Number.isFinite(u.hp), c.id + ' hp NaN'); } }
  ok(casts > 120, 'only ' + casts + ' casts across 180 battles'); });
t('200 random full-board battles: no NaN, all end', () => { let to = 0;
  for (let i = 0; i < 200; i++) { const pick = k => Array.from({length: 5}, (_, j) => ({id: A.CH[(i * 13 + j * 11 + k * 29) % 60].id, star: 1 + ((i + j) % 3 === 0), c: j + 1, r: H + (j % 3)}));
    const r = runBattle({a: pick(0), b: pick(1), motion: A.MOTIONS[i % 13].id, seed: 1000 + i}); if (r.timeout) to++; for (const u of r.units) ok(Number.isFinite(u.hp) && Number.isFinite(u.dmg), 'NaN in battle ' + i); }
  ok(to < 20, to + ' timeouts'); });

console.log('saves and settings');
const SV = require('../js/save.js');
t('v1 run migrates to the current version with attempt counter', () => { const r = SV.migrateRun({v: 1, army: [{id: 'kant', star: 1}], motions: ['god'], gold: 5, round: 2}); eq(r.v, SV.RUN_VERSION); eq(r.attempt, 0); ok(Array.isArray(r.ent)); });
t('v2 run (three rows a side) moves its floor back one row; the bench stays', () => { const r = SV.migrateRun({v: 2, attempt: 1, ent: [], army: [{id: 'kant', star: 1, loc: 'board', c: 2, r: 3}, {id: 'hume', star: 1, loc: 'board', c: 4, r: 5}, {id: 'plato', star: 1, loc: 'bench', c: 0, r: 0}],
    lobby: {players: [{army: [{id: 'marx', star: 1, loc: 'board', c: 1, r: 4}]}]}, motions: ['god'], gold: 5, round: 2}); eq(r.v, 3); eq(r.army.map(a => a.r).join(','), '4,6,0'); eq(r.lobby.players[0].army[0].r, 5); });
t('unknown run version is rejected', () => { eq(SV.migrateRun({v: 99}), null); eq(SV.migrateRun('junk'), null); });
t('validRun rejects bad champions and stars', () => { ok(SV.validRun({army: [{id: 'kant', star: 2}], motions: ['god'], gold: 1, round: 1}, A.CHM, A.MOTM)); ok(!SV.validRun({army: [{id: 'nobody', star: 1}], motions: ['god'], gold: 1, round: 1}, A.CHM, A.MOTM)); ok(!SV.validRun({army: [{id: 'kant', star: 4}], motions: ['god'], gold: 1, round: 1}, A.CHM, A.MOTM)); });
t('v1 settings migrate (cutins → cinematics)', () => { eq(SV.migrateSettings({sound: false, cutins: false, speed: 2}).cinematics, 'off'); eq(SV.migrateSettings({cutins: true}).cinematics, 'normal'); eq(SV.migrateSettings({sound: false}).sound, false); });
t('profile migration fills defaults', () => { const p = SV.migrateProfile(null); eq(p.v, 1); ok(p.ent && p.seen); });

console.log('stages');
const ctx = {console, clamp: (v, a, b) => Math.max(a, Math.min(b, v))}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/content/stages.js'), 'utf8') + ';globalThis.__s={STAGES,EPITHETS,epithet,stageOf}', ctx);
const ST = ctx.__s;
t('three stages: Mortal, Enlightened, Ascendant', () => { eq(ST.STAGES.map(s => s.n).join(','), 'Mortal,Enlightened,Ascendant'); });
t('two epithets for every champion, none duplicated', () => { const all = []; for (const c of A.CH) { const e = ST.EPITHETS[c.id]; ok(e && e.length === 2 && e[0] && e[1], c.id); all.push(...e); } eq(new Set(all).size, all.length, 'duplicate epithet'); });
t('epithet(): none at Mortal, set at 2 and 3', () => { eq(ST.epithet('kant', 1), ''); ok(ST.epithet('kant', 2)); ok(ST.epithet('kant', 3)); });

console.log('page wiring');
const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const html = home + '\n' + fs.readFileSync(path.join(ROOT, 'sixty-minds.html'), 'utf8');
t('quick play has a direct entry point and, with saving off, there is no Continue', () => {
  ok(home.includes('bestiary/modes/agora.html?mode=prototype'));
  ok(!home.includes('mode=resume'));
  ok(!home.includes('src="js/game.js"'));
  for (const [,link] of home.matchAll(/<a [^>]*href="([^"?#]+)/g)) {
    ok(fs.existsSync(path.join(ROOT, link)), link);
  }
});
t('the title offers exactly Saga (password), The Shallows and the 3D Bestiary', () => {
  const nav = home.match(/<nav[\s\S]*?<\/nav>/)[0];
  eq([...nav.matchAll(/<(?:a|button)\b[^>]*id="([^"]+)"/g)].map(m => m[1]).join(','), 'saga,play,beasts');
  eq((nav.match(/<(?:a|button|summary)\b/g) || []).length, 3);
  // Every Saga address runs the lock before anything else on the page.
  for (const page of ['saga.html', 'agora.html']) eq(fs.readFileSync(path.join(ROOT, 'bestiary/modes', page), 'utf8').match(/<script[^>]*>/)[0], '<script src="../../js/saga-lock.js">', page);
});
t('every script tag points at a real file', () => { const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]); ok(srcs.length > 15); const miss = srcs.filter(s => !fs.existsSync(path.join(ROOT, s))); eq(miss.join(','), ''); });
t('every js file is loaded by the page', () => { const all = []; const walk = d => { for (const f of fs.readdirSync(path.join(ROOT, d))) { const p = d + '/' + f; if (fs.statSync(path.join(ROOT, p)).isDirectory()) walk(p); else if (f.endsWith('.js')) all.push(p); } }; walk('js'); const un = all.filter(f => !html.includes(`src="${f}"`)); eq(un.join(','), ''); });

console.log('installable app');
t('manifest, icons and fonts the page links to all exist', () => { const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8')); ok(man.display === 'standalone' && man.start_url);
  const refs = [...man.icons.map(i => i.src), ...[...html.matchAll(/<link [^>]*href="([^"]+)"/g)].map(m => m[1]).filter(h => !/^https?:/.test(h))];
  const css = fs.readFileSync(path.join(ROOT, 'fonts/fonts.css'), 'utf8'); refs.push(...[...css.matchAll(/url\(([^)]+)\)/g)].map(m => 'fonts/' + m[1]));
  eq(refs.filter(r => !fs.existsSync(path.join(ROOT, r))).join(','), ''); ok(man.icons.some(i => i.purpose === 'maskable')); ok(!html.includes('fonts.googleapis'), 'no network fonts'); });
t('offline updates reuse unchanged files and preserve the running game', () => {
  require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'tools/test-agora-cache.mjs')], {stdio: 'inherit'});
});
t('web build lists every file with a hash and the service worker is filled in', () => { const os = require('os'), out = fs.mkdtempSync(path.join(os.tmpdir(), 'agora-www-'));
  require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'tools/build-web.js'), out]);
  const sw = fs.readFileSync(path.join(out, 'sw.js'), 'utf8'); ok(!sw.includes('__VERSION__') && !sw.includes('__FILES__'));
  const files = JSON.parse(sw.match(/const FILES = (\{.*?\});/)[1]); for (const f of ['index.html', 'sixty-minds.html', 'manifest.webmanifest', 'js/game.js', 'fonts/fonts.css', 'icons/apple-touch-icon.png', 'audio/cello.json', 'art/s/socrates.webp', 'bestiary/index.html', 'bestiary/js/vendor/three.module.min.js']) ok(f in files, f);
  ok(Object.keys(files).every(f => fs.existsSync(path.join(out, f)))); fs.rmSync(out, {recursive: true, force: true}); });
t('every champion splash has a face box inside the image', () => { const src = fs.readFileSync(path.join(ROOT, 'js/meta.js'), 'utf8'); const F = vm.runInNewContext(src + ';ART_FACE');
  for (const c of A.CH) { const b = F[c.id]; ok(b && b.length === 4 && b[0] >= 0 && b[1] >= 0 && b[2] <= 1 && b[3] <= 1 && b[2] > b[0] + .05 && b[3] > b[1] + .05, c.id); } });

console.log('forms, shop levels, tenets and the Assembly');
{ const LS = require('./lobby-sim'), C = LS.ctx, M = C.__m;
  const odds = vm.runInContext('LVL_ODDS', C), need = vm.runInContext('XPNEED', C);
  t('shop odds: every level sums to 100, early levels are 1s and 2s, 5-costs only from level 7', () => { for (let l = 1; l <= M.MAXLVL; l++) eq(odds[l].reduce((a, b) => a + b, 0), 100, 'level ' + l); ok(odds[3][0] + odds[3][1] === 100); for (let l = 1; l < 7; l++) eq(odds[l][4], 0, 'level ' + l); for (let k = 3; k < 5; k++) for (let l = 2; l <= M.MAXLVL; l++) ok(odds[l][k] >= odds[l - 1][k], `cost ${k + 1} level ${l}`); });
  t('study: levels rise at the thresholds and stop at the top', () => { const p = {lvl: 3, xp: 0}; eq(C.addXp(p, 4), 0); eq(C.addXp(p, 2), 1); eq(p.lvl, 4); eq(p.xp, 0); C.addXp(p, 999); eq(p.lvl, M.MAXLVL); eq(p.xp, 0); for (let l = 1; l < M.MAXLVL; l++) ok(need[l] >= need[l - 1]); });
  t('the floor holds as many as the level (one more with The Open Floor)', () => { const fc = vm.runInContext('floorCap', C); eq(fc({lvl: 5, tenets: []}), 5); eq(fc({lvl: 5, tenets: ['openfloor']}), 6); });
  t('a crowd never offers a champion the shared pool has run out of', () => { const r = C.srng(9), used = {}; for (const c of A.CH) if (c.c === 1 && c.id !== 'diogenes') used[c.id] = A.POOL[1]; const p = {lvl: 1, tenets: []};
    for (let k = 0; k < 40; k++) for (const id of C.rollCrowd(p, null, used, r)) eq(id, 'diogenes'); });
  t('tenet offers: three distinct tenets, none already held, at most one devotion', () => { for (let s = 1; s < 40; s++) { const p = {tenets: s % 2 ? ['dev_citadel'] : []}; const o = C.tenetOffer(p, C.srng(s)); eq(o.length, 3); eq(new Set(o).size, 3); ok(!o.some(x => p.tenets.includes(x))); ok(o.filter(x => x.startsWith('dev_')).length <= (p.tenets.length ? 0 : 1)); for (const x of o) ok(M.TENETS[x] && M.TENETS[x].txt); } });
  t('combat tenets scale only the owning side, before the debate opens', () => { const u = A.simUnits([{id: 'diogenes', star: 1, c: 3, r: A.HALF}, {id: 'kant', star: 1, c: 2, r: A.HALF}], [{id: 'diogenes', star: 1, c: 3, r: A.HALF}]); const hp = u.map(x => x.maxHp);
    C.applyTenets(u, 0, ['smallschools'], A.MOTM.god, 'A'); ok(Math.abs(u[0].maxHp / hp[0] - 1.3) < 1e-9); eq(u[1].maxHp, hp[1]); eq(u[2].maxHp, hp[2]); });
  const g1 = LS.playLobby(5), g2 = LS.playLobby(5);
  t('an Assembly plays to one winner, with every place from 1 to 8 given once', () => { const pl = g1.players.map(p => p.place).sort((a, b) => a - b); eq(pl.join(','), '1,2,3,4,5,6,7,8'); ok(g1.rounds >= 10 && g1.rounds <= 40, 'rounds ' + g1.rounds); });
  t('an Assembly replays exactly from its seed', () => { eq(JSON.stringify(g1.players), JSON.stringify(g2.players)); eq(g1.rounds, g2.rounds); });
  t('pairing: everyone alive debates once a round; an odd school meets a ghost', () => { const L = C.lobbyNew('assembly', 3, true); L.players[7].alive = false; const pr = C.lobbyPair(L, 4); const seen = pr.flatMap(x => x[2] ? [x[0]] : [x[0], x[1]]).sort(); eq(seen.join(','), '0,1,2,3,4,5,6'); eq(pr.filter(x => x[2]).length, 1); });
  t('the debate worker is built from files that exist', () => { const src = fs.readFileSync(path.join(ROOT, 'js/modes.js'), 'utf8'); const list = JSON.parse(src.match(/AIW_FILES = (\[[^\]]+\])/)[1].replace(/'/g, '"')); for (const f of list) ok(fs.existsSync(path.join(ROOT, f)), f); ok(html.includes('js/modes.js')); });
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log(failures.join('\n')); process.exit(1); }
