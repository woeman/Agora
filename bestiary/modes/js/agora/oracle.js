// =====================================================================
// AGORA · THE ORACLE — a daily puzzle. One fixed, themed board a day; you get a purse, a few places and
// a short shelf of creatures, and six tries to find the build that beats it. The fight is the same
// for everyone on the day (one seed), so results can be shared like a word game's.
// Pure: no page, no storage. The page is oracle-view.js; the checks are in tools/test-agora-modes.mjs.
// =====================================================================
import {fullRoster} from '../../../js/edition.js';
import {RIGGED} from '../../../js/roster.js';
import {byId} from '../../../js/data.js';
import {createBattle, COLS, ROWS, HALF} from '../../../js/sim.js';
import {placeArmy, flip} from '../../../js/lobby.js';

export const TRIES = 6;
export const COPIES = [0, 1, 3];            // a 2-star creature takes three copies, as in the shop
export const EPOCH = Date.UTC(2026, 11, 1); // Oracle #1 is 1 December 2026
const DAY = 864e5;

// --------------------------------------------------------------- the themed boards
// foes: {cid, star, c, r, items}; rows 0-3 are the far side (row 0 the back, row 3 the front).
// offers: the shelf. The first six are open from the start; the seventh and eighth open with progress.
// riddle: the hint that shows after two misses. Written to point at the answer, not to name it.
const archive = [
  {id: 'troy', name: 'The Siege of Troy', icon: '🐴',
    line: 'Bronze-clad guards hold the gate while archers rain arrows from the walls.',
    foes: [
      {cid: 'cyclops', star: 1, c: 2, r: 3}, {cid: 'griffin', star: 1, c: 3, r: 3}, {cid: 'cyclops', star: 1, c: 4, r: 3},
      {cid: 'medusa', star: 1, c: 3, r: 2},
      {cid: 'centaur', star: 1, c: 1, r: 0}, {cid: 'centaur', star: 1, c: 5, r: 0}],
    offers: ['peri', 'harpy', 'tengu', 'mummy', 'lamassu', 'sphinx', 'garuda', 'djinn'],
    riddle: 'One hero alone falls at the gate. Bring a full host, and let something wrapped and patient take the first arrows.'},
  {id: 'ragnarok', name: 'Ragnarök', icon: '🐺',
    line: 'The wolf has slipped his chain and the drowned dead march beside him.',
    foes: [
      {cid: 'fenrir', star: 1, c: 3, r: 3}, {cid: 'draugr', star: 1, c: 2, r: 3}, {cid: 'draugr', star: 1, c: 4, r: 3},
      {cid: 'sleipnir', star: 1, c: 3, r: 2}, {cid: 'banshee', star: 2, c: 1, r: 0}, {cid: 'banshee', star: 1, c: 5, r: 0}],
    offers: ['lamassu', 'mushussu', 'kusarikku', 'peri', 'ghoul', 'huma', 'humbaba', 'pazuzu'],
    riddle: 'Cold hands strike slow. Between two rivers stand gates that blunt every blow.'},
  {id: 'cedar', name: 'The Cedar Forest', icon: '🌲',
    line: 'Humbaba keeps the cedars, and his gate-guards stand shoulder to shoulder.',
    foes: [
      {cid: 'humbaba', star: 1, c: 3, r: 3}, {cid: 'lamassu', star: 1, c: 2, r: 3}, {cid: 'lamassu', star: 1, c: 4, r: 3},
      {cid: 'mushussu', star: 2, c: 3, r: 2}, {cid: 'girtablilu', star: 2, c: 3, r: 1}],
    offers: ['shahmaran', 'naga', 'makara', 'manticore', 'peri', 'ifrit', 'ninki', 'marid'],
    riddle: 'Guards who shrug off swords still bleed from a slow bite.'},
  {id: 'heart', name: 'The Weighing of the Heart', icon: '⚖',
    line: 'In the hall of judgement the devourer waits beside the scales, and the dead rise twice.',
    foes: [
      {cid: 'ammit', star: 1, c: 3, r: 3}, {cid: 'mummy', star: 1, c: 2, r: 3}, {cid: 'mummy', star: 2, c: 4, r: 3},
      {cid: 'jackal', star: 1, c: 1, r: 3}, {cid: 'sphinx', star: 1, c: 3, r: 2}, {cid: 'bennu', star: 1, c: 3, r: 0}],
    offers: ['manticore', 'karkadann', 'huma', 'lamassu', 'peri', 'shahmaran', 'simurgh', 'whitediv'],
    riddle: 'The firebird at the back keeps the hall alive. Send something with wings around the scales to find it.'},
  {id: 'roc', name: 'The Roc’s Nest', icon: '🪶',
    line: 'Ghouls and tricksters guard the nest, and the great bird drops on whoever comes close.',
    foes: [
      {cid: 'roc', star: 1, c: 3, r: 3}, {cid: 'ghoul', star: 2, c: 2, r: 3}, {cid: 'ghoul', star: 2, c: 4, r: 3},
      {cid: 'nasnas', star: 1, c: 1, r: 3}, {cid: 'ifrit', star: 1, c: 5, r: 2}, {cid: 'djinn', star: 1, c: 3, r: 0}],
    offers: ['lamassu', 'girtablilu', 'kusarikku', 'humbaba', 'peri', 'huma', 'manticore', 'karkadann'],
    riddle: 'Thieves strike the softest first. Give them nothing soft to find.'},
  {id: 'whitediv', name: 'Rostam and the White Div', icon: '🗡',
    line: 'The White Div blinds all who face him, and his court of beasts closes in behind the dark.',
    foes: [
      {cid: 'whitediv', star: 1, c: 3, r: 3}, {cid: 'karkadann', star: 1, c: 2, r: 3}, {cid: 'manticore', star: 1, c: 4, r: 3},
      {cid: 'shahmaran', star: 1, c: 3, r: 2}, {cid: 'peri', star: 1, c: 1, r: 0}, {cid: 'peri', star: 1, c: 5, r: 0}],
    offers: ['mummy', 'ghoul', 'kinnara', 'jackal', 'lamassu', 'ammit', 'garuda', 'bennu'],
    riddle: 'Blindness takes the eyes. The jackal and the devourer of hearts hunt by other senses.'},
  {id: 'parade', name: 'The Night Parade', icon: '🏮',
    line: 'Lanterns bob through the dark street as foxes, cats and river imps come marching.',
    foes: [
      {cid: 'oni', star: 1, c: 3, r: 3}, {cid: 'bakeneko', star: 2, c: 2, r: 3}, {cid: 'kappa', star: 2, c: 4, r: 3},
      {cid: 'jorogumo', star: 1, c: 3, r: 2}, {cid: 'tengu', star: 2, c: 1, r: 3}, {cid: 'kitsune', star: 1, c: 3, r: 0}],
    offers: ['haetae', 'baku', 'pixiu', 'qilin', 'jiangshi', 'gumiho', 'jiutou', 'baize'],
    riddle: 'The parade is all claws and tricks. Four wardens, standing together, hold the street.'},
  {id: 'anansi', name: 'Anansi’s Web', icon: '🕸',
    line: 'The spider spins at the back while swamp-breath and branch-ambushers wait in the web.',
    foes: [
      {cid: 'sasabonsam', star: 1, c: 3, r: 3}, {cid: 'ijapa', star: 1, c: 2, r: 3}, {cid: 'adze', star: 1, c: 4, r: 3},
      {cid: 'ninki', star: 1, c: 3, r: 2}, {cid: 'anansi', star: 1, c: 3, r: 0}],
    offers: ['abada', 'kholumolumo', 'popobawa', 'impundulu', 'tokoloshe', 'kishi', 'nandibear', 'hai-uri'],
    riddle: 'A web holds the clever, not the crooked horn that charges straight through it.'},
  {id: 'hut', name: 'The Hut on Hen’s Legs', icon: '🛖',
    line: 'The hut turns to face you, the water-horses wait at the ford, and the deathless king stands behind.',
    foes: [
      {cid: 'hut', star: 1, c: 3, r: 3}, {cid: 'kelpie', star: 2, c: 2, r: 3}, {cid: 'kelpie', star: 1, c: 4, r: 3},
      {cid: 'koschei', star: 2, c: 3, r: 1}],
    offers: ['fenrir', 'griffin', 'draugr', 'sleipnir', 'banshee', 'harpy', 'cyclops', 'centaur'],
    riddle: 'The deathless king stands up once more. Unchain the wolf and bring the drowned dead, who drink back what they lose.'},
  {id: 'labyrinth', name: 'The Labyrinth', icon: '🌀',
    line: 'In the dark turns of the maze the bull-headed one charges, and every head you cut grows back.',
    foes: [
      {cid: 'minotaur', star: 2, c: 3, r: 3}, {cid: 'minotaur', star: 2, c: 2, r: 3}, {cid: 'hydra', star: 1, c: 3, r: 2},
      {cid: 'harpy', star: 2, c: 1, r: 1}, {cid: 'harpy', star: 1, c: 5, r: 1}],
    offers: ['mummy', 'jackal', 'ammit', 'sphinx', 'scarab', 'bennu', 'sobek', 'apep'],
    riddle: 'The charge breaks one at a time. A rolling sun that shields its friends holds the turns of the maze.'},
  {id: 'pit', name: 'The Pit of Diamonds', icon: '💎',
    line: 'Deep under the hills the great snake coils on its diamonds, and lightning birds circle the cave mouth.',
    foes: [
      {cid: 'grootslang', star: 1, c: 3, r: 3}, {cid: 'kholumolumo', star: 1, c: 2, r: 3}, {cid: 'tokoloshe', star: 2, c: 4, r: 3},
      {cid: 'impundulu', star: 1, c: 2, r: 1}, {cid: 'impundulu', star: 1, c: 4, r: 1}],
    offers: ['abada', 'kishi', 'popobawa', 'arwe', 'nandibear', 'ijapa', 'aziza', 'buffalo'],
    riddle: 'The snake swallows whoever is weak. Keep your host whole and strong, and it chokes on horn and hide.'},
  {id: 'gate', name: 'The Dragon Gate', icon: '⛩',
    line: 'Carp leap the falls to become dragons, and the gate’s guardians test everyone who climbs.',
    foes: [
      {cid: 'jiutou', star: 1, c: 3, r: 3}, {cid: 'haetae', star: 2, c: 2, r: 3}, {cid: 'pixiu', star: 1, c: 4, r: 3},
      {cid: 'fenghuang', star: 1, c: 3, r: 2}],
    offers: ['oni', 'kitsune', 'nue', 'tengu', 'kappa', 'jorogumo', 'baku', 'bakeneko'],
    riddle: 'The guardians hold the gate shoulder to shoulder. Tie them up in river and silk, and the gate opens.'},
];
// Keep the other puzzles on file until their entire casts are rigged.
const editions = {
  cedar: {offers:['lamassu','ifrit','marid','girtablilu','peri','manticore','djinn','humbaba'],
    riddle:'Send Peri over the line while a guardian buys Ifrit time.'},
  whitediv: {riddle:'Give the two winged raiders a guard to meet in the back row.',replace:{shahmaran:'huma'},offers:['kusarikku','mushussu','lamassu','marid','ifrit','peri','simurgh','djinn']}
};
export const THEMES = fullRoster ? archive : archive.map(t => {
  const patch = editions[t.id];
  if (!patch) return t;
  return {...t, ...patch, foes:t.foes.map(u=>({...u,cid:patch.replace?.[u.cid] || u.cid}))};
}).filter(t=>t.foes.every(u=>RIGGED.has(u.cid)) && t.offers.every(id=>RIGGED.has(id)));
export const THEME_BY = Object.fromEntries(THEMES.map(t => [t.id, t]));

// --------------------------------------------------------------- the day's twist
// Each twist changes the day in one plain way. fx runs on the battle before the first step.
export const TWISTS = [
  {id: 'calm', name: 'A calm day', txt: 'Nothing changes today.'},
  {id: 'lean', name: 'A lean year', txt: 'Your purse is 2 gold lighter.', purse: -2},
  {id: 'crowd', name: 'A narrow field', txt: 'You have one place fewer.', places: -1},
  {id: 'bronze', name: 'Bronze armour', txt: 'Their creatures have 15 more armour.', fx: B => B.units.forEach(u => { if (u.side === 'B') u.arm += 15; })},
  {id: 'omen', name: 'A good omen', txt: 'Your creatures start with half their power.', fx: B => B.units.forEach(u => { if (u.side === 'A') u.mana = Math.max(u.mana, u.maxMana / 2); })},
  {id: 'wind', name: 'A hot wind', txt: 'Everyone attacks 20% faster.', fx: B => B.units.forEach(u => { u.asMul *= 1.2; })},
  {id: 'rich', name: 'A full treasury', txt: 'Your purse is 2 gold heavier, but they hit 15% harder.', purse: 2, fx: B => B.units.forEach(u => { if (u.side === 'B') u.dmgMul *= 1.15; })},
];
export const TWIST_BY = Object.fromEntries(TWISTS.map(t => [t.id, t]));

// --------------------------------------------------------------- which puzzle is today
export const BASE_PURSE = 16, BASE_PLACES = 5;
export function dayNumber(date = new Date()) {
  const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.max(1, Math.floor((local - EPOCH) / DAY) + 1);
}
export function dateOf(n) { return new Date(EPOCH + (n - 1) * DAY); }
export function puzzleFor(n, themeId, twistId) {
  const theme = THEME_BY[themeId] || THEMES[(n - 1) % THEMES.length];
  const twist = TWIST_BY[twistId] || TWISTS[(n * 5 + Math.floor((n - 1) / THEMES.length)) % TWISTS.length];
  return {n, theme, twist, purse: BASE_PURSE + (twist.purse || 0), places: BASE_PLACES + (twist.places || 0), seed: 9001 + n * 7919};
}

// --------------------------------------------------------------- progress opens the shelf
// solved: how many Oracles you have ever solved.
export const OPEN_AT = [0, 0, 0, 0, 0, 0, 3, 7];
export const openOffers = (P, solved) => P.theme.offers.filter((_, i) => solved >= OPEN_AT[i]);
export const nextUnlock = solved => OPEN_AT.find(x => x > solved);

// --------------------------------------------------------------- a build: {cid: star}
export function costOf(pick) { return Object.entries(pick).reduce((s, [cid, st]) => s + byId[cid].cost * COPIES[st], 0); }
export function placesOf(pick) { return Object.values(pick).filter(Boolean).length; }
export function legal(P, pick) { return costOf(pick) <= P.purse && placesOf(pick) <= P.places; }

// where a build stands if you don't move it: melee in front, ranged at the back (your half, rows 4-7)
// Sorted by cost then name, so the same build stands the same way whatever order it was picked in.
export function autoSpots(pick) {
  const list = Object.entries(pick).filter(([, s]) => s).map(([cid, star]) => ({cid, star}))
    .sort((x, y) => byId[y.cid].cost - byId[x.cid].cost || (x.cid < y.cid ? -1 : 1));
  return flip(placeArmy(list));
}

// the fight: specs are [{cid, star, c, r}] on your half
export function battleFor(P, specs) {
  const foes = P.theme.foes.map(f => ({...f, items: f.items || []}));
  const B = createBattle(specs.map(s => ({cid: s.cid, star: s.star, c: s.c, r: s.r, items: []})), foes, P.seed);
  if (P.twist.fx) P.twist.fx(B);
  for (const u of B.units) u.mana = Math.min(u.mana, u.maxMana);
  return B;
}
export function runOut(B) { let n = 0; while (!B.over && n++ < 2400) B.step(.05); if (!B.over) { B.over = true; B.winner = 'draw'; } return B; }
export const verdict = B => B.winner === 'A' ? 'win' : B.winner === 'B' ? 'loss' : 'draw';

// --------------------------------------------------------------- sharing
export const MARK = {win: '🟩', draw: '🟨', loss: '🟥'};
export function shareLine(P, tries) {
  const won = tries.includes('win');
  return `Agora Oracle #${P.n} · ${P.theme.name} ${P.theme.icon}\n${won ? tries.length : 'X'}/${TRIES} · ${P.twist.name}\n${tries.map(t => MARK[t]).join('')}`;
}

// --------------------------------------------------------------- the solver (for the checks, and for a hint count)
// Every build on the open shelf that fits the purse and places, standing where autoSpots puts it.
export function* builds(P, shelf) {
  const ids = shelf.slice(), n = ids.length;
  const rec = function* (i, pick, cost, places) {
    if (i === n) { if (places) yield {...pick}; return; }
    yield* rec(i + 1, pick, cost, places);
    for (const st of [1, 2]) {
      const c = cost + byId[ids[i]].cost * COPIES[st];
      if (c > P.purse || places + 1 > P.places) continue;
      pick[ids[i]] = st; yield* rec(i + 1, pick, c, places + 1); delete pick[ids[i]];
    }
  };
  yield* rec(0, {}, 0, 0);
}
export function solve(P, shelf, {all = false} = {}) {
  let tried = 0, wins = [];
  for (const pick of builds(P, shelf)) {
    tried++;
    if (verdict(runOut(battleFor(P, autoSpots(pick)))) === 'win') { wins.push(pick); if (!all) break; }
  }
  return {tried, wins};
}
export {COLS, ROWS, HALF};
export const byIdCheck = byId;
