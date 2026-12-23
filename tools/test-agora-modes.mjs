// Plays whole games of the modes prototype in Node, one per preset and a few seeds, and checks nothing breaks.
// node tools/test-agora-modes.mjs
import * as G0 from '../bestiary/modes/js/agora/rules.js';
import {PRESETS, LAYERS} from '../bestiary/modes/js/agora/layers.js';
import * as L0 from '../bestiary/modes/js/agora/layers.js';
import {CREATURES, byId} from '../bestiary/js/data.js';
import {HALF} from '../bestiary/js/sim.js';
import {roundOf} from '../bestiary/js/lobby.js';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const games = [];
for (const p of PRESETS.filter(p => !p.page)) for (const region of ['mideast', 'europe', 'africa', 'asia']) for (const seed of [1, 2]) games.push({name: p.id, layers: p.layers, region, seed});
for (const L of LAYERS) games.push({name: 'only ' + L.id, layers: [L.id], region: 'mideast', seed: 7});
for (const g of games) {
  const t0 = Date.now(); let G, rounds = 0, err = null, fights = 0;
  try {
    G = G0.newGame({layers: g.layers, region: g.region, seed: g.seed});
    while (!G.over && rounds++ < 80) {
      G0.autoTurn(G);
      const F = G0.startFight(G);
      if (F) { fights++; G0.finishFight(G); }
      for (const p of G.players) { if (!(p.gold >= 0)) throw new Error(p.name + ' gold ' + p.gold); if (!Number.isFinite(p.hp)) throw new Error('hp NaN'); }
      for (const cid in G.pool) if (G.pool[cid] < 0) throw new Error('pool below 0 ' + cid);
    }
  } catch (e) { err = e; }
  ok(!err, `${g.name} ${g.region} ${g.seed}: ${err && err.stack}`);
  ok(G && G.over, `${g.name} ${g.region} ${g.seed} ended (round ${G && G.round})`);
  if (G) console.log(`${g.name.padEnd(18)} ${g.region.padEnd(8)} seed ${g.seed}: ${G.over ? (G.over.won ? 'won' : 'place ' + G.over.place) : 'unfinished'} at ${G0.label(G)}, ${fights} fights, ${Date.now() - t0} ms` +
    (g.layers.includes('political') ? `, law ${G.law ? G.law.id : '-'}` : '') + (g.layers.includes('monumental') ? `, wonders built ${Object.values(G.wonders).filter(w => w.by != null).length}` : ''));
}

// ------------------------------------------------------------------ Saga, Encounter 1 (Middle East / Water)
{
  const SAGA = new Set(L0.SAGA_COUNSEL_IDS);
  ok(L0.SAGA_COUNSEL_IDS.join() === 'ibnsina,alfarabi,alghazali', 'Saga counsel is Ibn Sina, Al-Farabi, Al-Ghazali');
  const units = ids => ids.map(cid => ({cid, star: 1}));
  const C = L0.COUNSEL_BY, kinds = k => CREATURES.filter(c => c.kinds[0] === k).map(c => c.id);
  ok(C.ibnsina.fit(units(kinds('guardian').slice(0, 2))) && !C.ibnsina.fit(units(kinds('guardian').slice(0, 1))), 'Ibn Sina fits two Guardians');
  ok(C.alfarabi.fit(units(kinds('trickster').slice(0, 2))) && !C.alfarabi.fit(units(kinds('guardian').slice(0, 2))), 'Al-Farabi fits two Tricksters');
  ok(C.alghazali.fit(units(kinds('deathless').slice(0, 2))) && !C.alghazali.fit(units(kinds('trickster').slice(0, 2))), 'Al-Ghazali fits two Deathless');
  ok(byId.bahamut.kinds[0] === 'guardian' && byId.marid.kinds[0] === 'trickster', 'Bahamut is a Guardian and Marid a Trickster (the fits in disguise)');
  ok(L0.TIDE_SEA.has('marid') && L0.TIDE_SEA.has('bahamut') && !L0.TIDE_SEA.has('kraken') && L0.TIDE_SEA.size === 2, 'tide-high pair is Marid and Bahamut only');
  ok(!L0.tideHigh(1) && !L0.tideHigh(2) && L0.tideHigh(3) && L0.tideHigh(7), 'tide is high from stage 3');
  ok(G0.newGame({layers: ['scholarly'], region: 'mideast', quick: true, prototypeGame: true, seed: 1}).startHp === 32, 'Quick Play stays at 32 health');
  // Quick Play and the Sundering share the Middle East's three; every other game keeps the wide pool
  for (const setup of [{layers: ['scholarly'], region: 'mideast', quick: true, prototypeGame: true, seed: 3}, {layers: ['scholarly'], region: 'mideast', seed: 3}]) {
    const Q = G0.newGame(setup), offers = [];
    for (let n = 0; !Q.over && n < 40; n++) { for (const q of Q.pending) if (q.kind === 'counsel') offers.push(...q.options); G0.autoTurn(Q); if (G0.startFight(Q)) G0.finishFight(Q); }
    ok(offers.length && offers.every(id => SAGA.has(id) === !!setup.prototypeGame), `${setup.prototypeGame ? 'Quick Play offers only' : 'Scholar never offers'} the Middle East's three (${offers.join(',')})`);
  }
  for (const seed of [1, 2, 7, 11]) {
    const S = G0.newGame({layers: ['scholarly', 'water'], region: 'mideast', quick: true, saga: true, sundering: true, seed});
    ok(S.startHp === L0.SAGA_HP && S.players[0].hp === L0.SAGA_HP && S.players.length === 4 && S.players[0].gold === 5 && S.players[0].lvl === 3, 'Saga encounter is Saga health, 4 players, 5 gold, level 3');
    const offered = [], rounds = []; let n = 0, tideSeen = false, floodSeen = false, rainWilds = 0, guards = 0, wilds = 0, err = null;
    try {
      while (!S.over && n++ < 80) {
        for (const q of S.pending) if (q.kind === 'counsel') { offered.push(...q.options); rounds.push(G0.label(S)); }
        // stand a sea creature on the flooded square when there is one, to see the flood at work
        G0.autoTurn(S);
        if (n < 45) G0.you(S).hp = Math.max(G0.you(S).hp, 30); // the test keeper stays in long enough to see every counsel round and high tide
        const me = G0.you(S), f = L0.floodTile(S.seed, 'A');
        if (me.board.length && !me.board.some(u => u.c === f.c && u.r === f.r)) G0.place(S, me.board[0].uid, f.c, f.r);
        const F = G0.startFight(S);
        if (F) {
          if (F.kind === 'pve') { ok(S.rain, 'wild rounds rain'); rainWilds++; for (const u of F.B.units) if (u.side === 'B') { wilds++; if (u.d.kinds[0] === 'guardian') guards++; } }
          for (const u of F.B.units) {
            if (u.tide) { tideSeen = true; ok(L0.TIDE_SEA.has(u.cid) && L0.tideHigh(G0.stageOf(S)), 'only Marid/Bahamut at high tide get the tide'); }
            if (u.flooded) { floodSeen = true; const t = L0.floodTile(S.seed, u.side); ok(u.c === t.c && u.r === t.r && (u.side === 'A' ? u.r >= HALF : u.r < HALF), 'flooded square sits on its own side'); }
          }
          G0.finishFight(S);
        } else ok(true, '');
      }
    } catch (e) { err = e; }
    ok(!err, `saga seed ${seed}: ${err && err.stack}`);
    ok(S.over, `saga seed ${seed} ended`);
    ok(offered.length && offered.every(id => SAGA.has(id)), `saga offers only its trio (${offered.join(',')})`);
    ok(rounds[0] === '1-1' && rounds.slice(1).every(r => L0.COUNSEL_ROUNDS.slice(1).includes(r)), `saga counsel at ${rounds.join(',')} (1-1, 3-2, 4-2)`);
    for (const p of S.players.slice(1)) ok(p.counsel.every(id => SAGA.has(id)), 'saga rivals take Saga counsel');
    ok(floodSeen, `saga seed ${seed}: the flooded square changed a fighter`);
    ok(wilds && guards / wilds > .4, `saga seed ${seed}: wild rounds are mostly shrine guardians (${guards}/${wilds})`);
    console.log(`saga               mideast  seed ${seed}: ${S.over ? (S.over.won ? 'won' : 'place ' + S.over.place) : 'unfinished'} at ${G0.label(S)}, counsel ${rounds.join(' ')}, tide bonus seen ${tideSeen}`);
  }
  // the tide bonus itself: a Bahamut and a Marid at high tide against the same pair at low tide
  const T = G0.newGame({layers: ['water'], region: 'mideast', quick: true, saga: true, seed: 5}), me = G0.you(T);
  const army = [{cid: 'bahamut', star: 1, c: 0, r: 7, items: []}, {cid: 'marid', star: 1, c: 6, r: 7, items: []}, {cid: 'kraken', star: 1, c: 0, r: 6, items: []}];
  const hp = round => { T.round = round; const B = G0.makeBattle(T, me, army, null, [{cid: army[0].cid, star: 1, c: 3, r: 0, items: []}], 9); G0.applyLayers(T, B, 'A', me, army); return B.units.filter(u => u.side === 'A').map(u => [u.cid, u.maxhp, !!u.tide]); };
  const low = hp(2), high = hp(roundAt('3-1'));
  ok(high[0][1] > low[0][1] && high[1][1] > low[1][1] && high[0][2] && high[1][2], 'Bahamut and Marid gain health at high tide');
  ok(high[2][1] === low[2][1] && !high[2][2], 'Kraken gets no tide bonus');
}

// ------------------------------------------------------------------ Saga, Encounter 3 (Mythic)
{
  for (const seed of [1, 2, 7]) {
    const M = G0.newGame({layers: ['mythic'], region: 'mideast', quick: true, saga: true, sagaMap: 3, seed, carry: {cid: 'girtablilu', star: 2, scars: 1, by: 'ibnsina'}});
    let n = 0, relicCarousels = 0, tabletAt2 = false, midSeen = false, err = null;
    try {
      while (!M.over && n++ < 80) {
        for (const q of M.pending) {
          if (q.kind === 'relic') { relicCarousels++; if (G0.stageOf(M) === 2 && q.options.includes('tablet')) tabletAt2 = true; }
          if (q.kind === 'midpoint') midSeen = true;
        }
        G0.autoTurn(M);
        if (n < 35) G0.you(M).hp = Math.max(G0.you(M).hp, 30);
        if (G0.startFight(M)) G0.finishFight(M);
      }
    } catch (e) { err = e; }
    ok(!err, `saga3 seed ${seed}: ${err && err.stack}`);
    ok(M.over, `saga3 seed ${seed} ended`);
    ok(tabletAt2, `saga3 seed ${seed}: Tablet of Destinies offered at stage 2`);
    ok(relicCarousels >= 2, `saga3 seed ${seed}: relics offered across stages (${relicCarousels})`);
    ok(midSeen, `saga3 seed ${seed}: midpoint trade offered before stage 4`);
    console.log(`saga3              mideast  seed ${seed}: ${M.over ? (M.over.won ? 'won' : 'place ' + M.over.place) : 'unfinished'} at ${G0.label(M)}, relics ${relicCarousels}, midpoint ${midSeen}`);
  }
}

// ------------------------------------------------------------------ Saga, Encounter 4 (Political)
{
  const sagaLawIds = new Set(L0.SAGA_LAWS.map(l => l.id));
  for (const seed of [1, 2, 7]) {
    const P = G0.newGame({layers: ['political'], region: 'mideast', quick: true, saga: true, sagaMap: 4, seed, carry: {cid: 'lamassu', star: 2, scars: 1, by: 'ibnsina'}});
    let n = 0, senates = 0, carousels = 0, badLaw = false, err = null;
    try {
      while (!P.over && n++ < 80) {
        for (const q of P.pending) {
          if (q.kind === 'carousel') carousels++;
          if (q.kind === 'senate') { senates++; if (q.options.some(o => !sagaLawIds.has(o.id))) badLaw = true; }
        }
        G0.autoTurn(P);
        if (n < 30) G0.you(P).hp = Math.max(G0.you(P).hp, 30);
        if (G0.startFight(P)) G0.finishFight(P);
        for (const p of P.players) if (!(p.gold >= 0)) throw new Error(p.name + ' gold ' + p.gold);
      }
    } catch (e) { err = e; }
    ok(!err, `saga4 seed ${seed}: ${err && err.stack}`);
    ok(P.over, `saga4 seed ${seed} ended`);
    ok(carousels === 0, `saga4 seed ${seed}: no carousels`);
    ok(senates >= 3, `saga4 seed ${seed}: senate sat every stage (${senates})`);
    ok(!badLaw, `saga4 seed ${seed}: only Hammurabi laws offered`);
    ok(P.players.every(p => p.statesman === 'hammurabi'), `saga4 seed ${seed}: Hammurabi seated`);
    console.log(`saga4              mideast  seed ${seed}: ${P.over ? (P.over.won ? 'won' : 'place ' + P.over.place) : 'unfinished'} at ${G0.label(P)}, senates ${senates}, law ${P.law ? P.law.id : '-'}`);
  }
}

// ------------------------------------------------------------------ Saga, Encounter 5 (Monumental)
{
  for (const seed of [1, 2, 7]) {
    const V = G0.newGame({layers: ['monumental'], region: 'mideast', quick: true, saga: true, sagaMap: 5, seed, carry: {cid: 'girtablilu', star: 2, scars: 1, by: 'ibnsina'}});
    let n = 0, carousels = 0, err = null;
    try {
      while (!V.over && n++ < 80) {
        if (G0.roundKind(V) === 'carousel') carousels++;
        for (const q of V.pending) if (q.kind === 'carousel') carousels++;
        G0.autoTurn(V);
        if (n < 30) G0.you(V).hp = Math.max(G0.you(V).hp, 30);
        if (G0.startFight(V)) G0.finishFight(V);
        for (const p of V.players) if (!(p.gold >= 0)) throw new Error(p.name + ' gold ' + p.gold);
      }
    } catch (e) { err = e; }
    const W = V.wonders.ishtargate, totalProg = Object.values(W.prog).reduce((a, b) => a + b, 0);
    ok(!err, `saga5 seed ${seed}: ${err && err.stack}`);
    ok(V.over, `saga5 seed ${seed} ended`);
    ok(carousels === 0, `saga5 seed ${seed}: no carousels`);
    ok(G0.regionWonders(V).length === 1 && G0.regionWonders(V)[0].id === 'ishtargate', `saga5 seed ${seed}: Ishtar Gate only`);
    console.log(`saga5              mideast  seed ${seed}: ${V.over ? (V.over.won ? 'won' : 'place ' + V.over.place) : 'unfinished'} at ${G0.label(V)}, gate by ${W.by == null ? 'none' : V.players[W.by].name} (prog ${totalProg})`);
  }
}
function roundAt(label) { for (let r = 1; r < 80; r++) if (roundOf(r).label === label) return r; return 1; }

console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
