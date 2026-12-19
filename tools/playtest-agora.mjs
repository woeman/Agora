// node tools/playtest-agora.mjs [--duels 400] [--games 120] [--seed 1] [--only duels|dragons|games] [--mix] [--traits a,b] [--md out.md]
// --mix: odd rival seats play the old synergy-blind rival, to compare against the rivals that read synergies.
// Bot playtests for the live Bestiary game (bestiary/modes, the creatures that have models), to check the balance of
// the synergies and dragons. Three parts:
//   duels    every synergy at every tier it can reach: the same formation fights run with the bonus on and off,
//            so the gap is the bonus alone. A healthy bonus lifts the win rate; one that does nothing or wins
//            almost every fight on its own is flagged.
//   dragons  each dragon against two five-gold creatures in the same two places, beside the same five allies.
//   games    whole eight-keeper games with every seat played by a bot (seat 0 by autoTurn, the rest by the rivals'
//            own turn): placement by homeland and kind, by the synergies on the final board, and with or
//            without a dragon; how often the player's eggs hatch, and how long a game lasts.
// Everything is seeded, so a run repeats exactly.
import {TRAITS, REALMS, KINDS, ROLES, byId, traitsOf, hasTrait} from '../bestiary/js/data.js';
import {createBattle, traitCounts, tierOf} from '../bestiary/js/sim.js';
import {placeArmy, flip} from '../bestiary/js/lobby.js';
import * as G0 from '../bestiary/modes/js/agora/rules.js';
import fs from 'node:fs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const DUELS = +arg('duels', 400), GAMES = +arg('games', 120), SEED = +arg('seed', 1), ONLY = arg('only', ''), MD = arg('md', ''), MIX = process.argv.includes('--mix'), PICK = arg('traits', '') && arg('traits').split(',');
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const pct = x => (x * 100).toFixed(0) + '%', sgn = x => (x >= 0 ? '+' : '') + (x * 100).toFixed(0);
const out = []; const say = (s = '') => { console.log(s); out.push(s); };

// the live pool: every creature that can turn up in any region's shop, and the dragons that can hatch
const SHOP = [...new Map(G0.REGIONS.flatMap(r => G0.regionPool(r)).map(c => [c.id, c])).values()];
const DRAGONS = [...new Map(G0.REGIONS.flatMap(r => G0.regionDragons(r)).map(c => [c.id, c])).values()];
const LIVE = [...SHOP, ...DRAGONS];

function fight(a, b, seed) {
  const B = createBattle(flip(placeArmy(a)), placeArmy(b), seed, {formation: true});
  let n = 0; while (!B.over && n++ < 2000) B.step(.05);
  return B.winner === 'A' ? 1 : B.winner === 'B' ? 0 : .5;
}
const off = (k, f) => { const th = TRAITS[k].th; TRAITS[k].th = th.map(() => 999); try { return f(); } finally { TRAITS[k].th = th; } };
const star = R => R() < .4 ? 2 : 1;
// n distinct creatures from list, none from `not`
function some(R, list, n, not = new Set()) { const pool = list.filter(c => !not.has(c.id)), got = []; while (got.length < n && pool.length) got.push(pool.splice(Math.floor(R() * pool.length), 1)[0]); return got; }
// a rival army costing about the same as `a`: one creature of the same cost for each of a's (dragons stand in as two five-golds)
function matched(R, a) {
  const used = new Set(), b = [];
  for (const u of a) for (const cost of byId[u.cid].dragon ? [5, 5] : [byId[u.cid].cost]) {
    const opts = SHOP.filter(c => !used.has(c.id) && Math.abs(c.cost - cost) <= (SHOP.some(x => !used.has(x.id) && x.cost === cost) ? 0 : 1));
    const c = opts[Math.floor(R() * opts.length)] || some(R, SHOP, 1, used)[0]; used.add(c.id); b.push({cid: c.id, star: u.star});
  }
  return b;
}

// ------------------------------------------------------------------ duels: each synergy's bonus on and off
const PLACES = 7;
const kindOf = k => REALMS[k] ? 'homeland' : KINDS[k] ? 'kind' : ROLES[k] ? 'role' : 'bloodline';
export function duelTable(N = DUELS, seed = SEED) {
  const rows = [];
  for (const k of Object.keys(TRAITS).filter(k => !PICK || PICK.includes(k))) {
    const members = LIVE.filter(c => hasTrait(c, k)), others = SHOP.filter(c => !hasTrait(c, k));
    TRAITS[k].th.forEach((need, i) => {
      // reach `need` with as few places as possible: at most one dragon, which counts three for its homeland
      const R = rnd(seed * 7919 + i * 31 + k.length * 101 + k.charCodeAt(0));
      let on = 0, offW = 0, games = 0;
      for (let g = 0; g < N * 3 && games < N; g++) {
        const team = [], used = new Set(); let count = 0, places = 0, dragon = false;
        for (const c of some(R, members, members.length)) {
          if (count >= need) break; if (c.dragon && (dragon || places + 2 > PLACES)) continue;
          team.push(c); used.add(c.id); count += c.dragon && c.realm === k ? 3 : 1; places += c.dragon ? 2 : 1; if (c.dragon) dragon = true;
        }
        if (count < need || places > PLACES) continue;
        for (const c of some(R, others, PLACES - places, used)) team.push(c);
        const a = team.map(c => ({cid: c.id, star: star(R)}));
        if (traitCounts(a)[k] !== need && tierOf(k, traitCounts(a)[k]) !== i + 1) continue; // fillers pushed it past the tier
        const b = matched(R, a), s = 1 + Math.floor(R() * 2e9);
        on += fight(a, b, s); offW += off(k, () => fight(a, b, s)); games++;
      }
      rows.push({k, kind: kindOf(k), tier: i + 1, need, games, on: games ? on / games : null, off: games ? offW / games : null, members: members.length});
    });
  }
  return rows;
}

// ------------------------------------------------------------------ dragons against two five-golds
export function dragonTable(N = DUELS, seed = SEED) {
  const fives = SHOP.filter(c => c.cost === 5), rows = [];
  for (const d of DRAGONS) {
    const R = rnd(seed * 104729 + d.id.length * 7 + d.id.charCodeAt(0)); let w = 0, n = 0;
    const kin = SHOP.filter(c => c.realm === d.realm);
    for (let g = 0; g < N; g++) {
      const st = star(R), pair = some(R, fives, 2);
      // five allies, two of its homeland where it has them, so the dragon's three count toward something real
      const allies = some(R, kin.filter(c => c.cost < 5), 2); allies.push(...some(R, SHOP.filter(c => c.cost < 5), 5 - allies.length, new Set(allies.map(c => c.id))));
      const five = allies.map(c => ({cid: c.id, star: star(R)}));
      const a = [{cid: d.id, star: st}, ...five], b = [...pair.map(c => ({cid: c.id, star: st})), ...five.map(u => ({...u}))];
      const s = 1 + Math.floor(R() * 2e9); w += fight(a, b, s) + (1 - fight(b, a, s + 1)); n += 2;
    }
    rows.push({id: d.id, cost: d.cost, realm: d.realm, win: w / n});
  }
  return rows;
}

// ------------------------------------------------------------------ whole games, every seat a bot
export function playGames(N = GAMES, seed = SEED, mix = false) {
  const P = {homeland: {}, kind: {}, top: {}, dragon: {with: [], without: []}, smart: [], plain: []}, hatch = {}, eggs = {}, len = [], winners = [];
  const add = (m, k, place) => { (m[k] = m[k] || []).push(place); };
  for (let g = 0; g < N; g++) {
    const region = G0.REGIONS[g % G0.REGIONS.length], G = G0.newGame({region, seed: seed * 1000 + g, layers: [], untilLast: true});
    if (mix) for (const p of G.players) if (p.bot && p.id % 2) p.plain = true; // odd seats play the old synergy-blind rival
    const last = {}, fielded = {};
    let guard = 0;
    while (!G.over && guard++ < 120) {
      if (G0.you(G).hp <= 0) { G0.playOn(G); } else { G0.autoTurn(G); const F = G0.startFight(G); if (F) G0.finishFight(G); }
      for (const p of G.players) if (p.hp > 0) { const army = G0.armyOf(G, p); if (army.length) { last[p.id] = army; if (army.some(u => byId[u.cid].dragon)) fielded[p.id] = true; } }
    }
    for (const id of Object.keys(G.eggs)) { eggs[id] = (eggs[id] || 0) + 1; if (G.eggs[id].done) hatch[id] = (hatch[id] || 0) + 1; }
    len.push(G.round);
    for (const p of G.players) {
      const place = p.out || 1, army = last[p.id] || [], tc = traitCounts(army);
      if (p.bot) { add(P.homeland, p.realm, place); add(P.kind, p.kind, place); (p.plain ? P.plain : P.smart).push(place); }
      (fielded[p.id] ? P.dragon.with : P.dragon.without).push(place);
      for (const k of Object.keys(tc)) if (tierOf(k, tc[k]) >= 1) add(P.top, k + ' ' + tierOf(k, tc[k]), place);
      if (place === 1) winners.push(army.map(u => u.cid + (u.star > 1 ? '*' + u.star : '')).join(' '));
    }
  }
  return {P, hatch, eggs, len, winners};
}
const avg = a => a.reduce((s, x) => s + x, 0) / a.length;

function report() {
  say('# Bestiary playtest');
  say(`Live pool: ${SHOP.length} creatures and ${DRAGONS.length} dragons (${DRAGONS.map(d => d.id).join(', ')}). Seed ${SEED}.`);
  if (!ONLY || ONLY === 'duels') {
    const t0 = Date.now(), rows = duelTable();
    say(`\n## Synergies, bonus on against off (${DUELS} fights a tier, cost-matched rivals, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    say('| synergy | type | tier | needs | win with bonus | without | gain | flag |'); say('|---|---|---|---|---|---|---|---|');
    for (const r of rows) {
      if (!r.games) { say(`| ${TRAITS[r.k].name} | ${r.kind} | ${r.tier} | ${r.need} | - | - | - | out of reach (${r.members} in play) |`); continue; }
      const gain = r.on - r.off, flag = gain < .04 ? 'weak' : gain > .3 + .05 * r.tier ? 'strong' : '';
      say(`| ${TRAITS[r.k].name} | ${r.kind} | ${r.tier} | ${r.need} | ${pct(r.on)} | ${pct(r.off)} | ${sgn(gain)} | ${flag} |`);
    }
  }
  if (!ONLY || ONLY === 'dragons') {
    const rows = dragonTable();
    say(`\n## Dragons against two five-gold creatures in the same places (${DUELS * 2} fights each, both sides of the floor)`);
    say('| dragon | cost | homeland | win |'); say('|---|---|---|---|');
    for (const r of rows) say(`| ${byId[r.id].name} | ${r.cost} | ${TRAITS[r.realm].name} | ${pct(r.win)} |`);
  }
  if (!ONLY || ONLY === 'games') {
    const t0 = Date.now(), {P, hatch, eggs, len, winners} = playGames(GAMES, SEED, MIX);
    const line = (name, list) => `| ${name} | ${list.length} | ${avg(list).toFixed(2)} | ${pct(list.filter(x => x <= 4).length / list.length)} | ${pct(list.filter(x => x === 1).length / list.length)} |`;
    say(`\n## ${GAMES} whole games, eight bot keepers (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    say(`Average length ${avg(len).toFixed(1)} rounds. Expected average place is 4.5; top four is 50%, first is 12.5%.`);
    say('\n| rival favours homeland | keepers | avg place | top 4 | first |'); say('|---|---|---|---|---|');
    for (const [k, l] of Object.entries(P.homeland).sort((a, b) => avg(a[1]) - avg(b[1]))) say(line(TRAITS[k].name, l));
    say('\n| rival favours kind | keepers | avg place | top 4 | first |'); say('|---|---|---|---|---|');
    for (const [k, l] of Object.entries(P.kind).sort((a, b) => avg(a[1]) - avg(b[1]))) say(line(TRAITS[k].name, l));
    say('\n| active on the last board | keepers | avg place | top 4 | first |'); say('|---|---|---|---|---|');
    for (const [k, l] of Object.entries(P.top).filter(e => e[1].length >= 15).sort((a, b) => avg(a[1]) - avg(b[1]))) { const [t, n] = k.split(' '); say(line(TRAITS[t].name + ' ' + n, l)); }
    say('\n| dragon | keepers | avg place | top 4 | first |'); say('|---|---|---|---|---|');
    say(line('fielded a dragon', P.dragon.with)); say(line('never did', P.dragon.without));
    if (MIX) { say('\n| rival | keepers | avg place | top 4 | first |'); say('|---|---|---|---|---|'); say(line('reads synergies (seats 2, 4, 6)', P.smart)); say(line('old, synergy-blind (seats 1, 3, 5, 7)', P.plain)); }
    say('\nYour eggs hatched (seat 0, autoTurn): ' + Object.keys(eggs).map(id => `${byId[id].name} ${hatch[id] || 0}/${eggs[id]}`).join(', ') + '.');
    say('\nSome winning boards: ' + winners.slice(0, 4).map(w => '`' + w + '`').join('; '));
  }
  if (MD) fs.writeFileSync(MD, out.join('\n') + '\n');
}
if (import.meta.url === 'file://' + process.argv[1]) report();
