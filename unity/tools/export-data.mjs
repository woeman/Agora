#!/usr/bin/env node
// =====================================================================
// AGORA -> Unity: export the Bestiary's game data as JSON the Unity project loads.
//
//   node unity/tools/export-data.mjs          writes unity/Agora/Assets/Agora/Resources/AgoraData/*.json
//   node unity/tools/export-data.mjs --check  fails (exit 1) if the committed JSON is out of step with the web source
//
// The web game stays the source of truth while both exist: this script imports the very modules the web game runs
// (bestiary/js/data.js, items.js, dragons.js, pool.js, lobby.js, formation.js, sim.js and the Agora-modes layers),
// so a change there shows up here the next time it runs. Nothing in the web game is changed.
//
// Shapes are plain arrays of objects with fixed field names, so Unity's own JsonUtility can read them as well as
// the hand-rolled reader in Agora.Core (no packages needed).
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const OUT = path.join(ROOT, 'unity/Agora/Assets/Agora/Resources/AgoraData');
const CHECK = process.argv.includes('--check');
const load = p => import(pathToFileURL(path.join(ROOT, p)).href);

const D = await load('bestiary/js/data.js');
const I = await load('bestiary/js/items.js');
const G = await load('bestiary/js/dragons.js');
const P = await load('bestiary/js/pool.js');
const Lb = await load('bestiary/js/lobby.js');
const F = await load('bestiary/js/formation.js');
const S = await load('bestiary/js/sim.js');
const {RIGGED} = await load('bestiary/js/roster.js');
const LY = await load('bestiary/modes/js/agora/layers.js');
const AR = await load('bestiary/modes/js/agora/rules.js');
const LN = await load('bestiary/js/lines.js');

const src = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const num = (text, re, what) => { const m = text.match(re); if (!m) throw new Error('could not read ' + what); return +m[1]; };
// board.js and main.js need three.js and the DOM, so they can't be imported in Node; their few numbers are read from source.
// main.js holds the player's shop prices inline (it needs the DOM, so it can't be imported in Node)
const MAIN = src('bestiary/js/main.js');
const BENCH = num(src('bestiary/js/board.js'), /export const BENCH = (\d+)/, 'BENCH');
const START_GOLD = num(MAIN, /hp: START_HP, gold: (\d+), lvl: START_LVL/, 'start gold');
const ROLL_COST = num(MAIN, /function roll\(\) \{[^}]*S\.gold < (\d+)/, 'roll cost');
const XP_COST = num(MAIN, /function buyXP\(\) \{[^}]*S\.gold < (\d+)/, 'xp cost');
const XP_PER_BUY = num(MAIN, /S\.gold -= \d+; gainXP\((\d+)\)/, 'xp per buy');
const SHOP_SLOTS = num(MAIN, /S\.shop = Array\.from\(\{length: (\d+)\}/, 'shop slots');
const ROUND_XP = num(MAIN, /S\.gold \+= income; gainXP\((\d+)\)/, 'xp per round');
const MODELS = new Set(fs.readdirSync(path.join(ROOT, 'bestiary/models')).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)));

// ------------------------------------------------------------------ helpers
const clean = o => JSON.parse(JSON.stringify(o)); // drop undefined, functions, Sets
const trait = (id, t, group, extra = {}) => ({id, group, name: t.name, colour: t.col, thresholds: t.th, about: t.about || '', tiers: t.txt || [], ...extra});
const ability = a => clean({
  name: a.name, type: a.type || null, power: a.p ?? 0, n: a.n ?? 0, radius: a.r ?? 0, stun: a.stun ?? 0, duration: a.dur ?? 0,
  poison: a.poison ?? 0, heal: a.heal ?? 0, weak: a.weak ?? 0, taunt: a.taunt ?? 0, exec: a.exec ?? 0, miss: a.miss ?? 0,
  shieldAllies: a.shieldAllies ?? 0, cleanse: !!a.cleanse, text: a.txt || '',
});
const quest = q => q && clean({
  text: q.txt, name: q.name || '', flavour: q.flavour || q.flavor || '', unlock: q.unlock || '',
  wins: q.wins ?? 0, streak: q.streak ?? 0, losses: q.losses ?? 0, low: q.low ?? 0, flawless: !!q.flawless, gold: q.gold ?? 0,
  three: !!q.three, starsRealm: q.stars?.realm || '', starsCount: q.stars?.n ?? 0,
  need: Object.entries(q.need || {}).map(([trait, count]) => ({trait, count})), goal: G.goalOf(q),
});
const creature = c => clean({
  id: c.id, name: c.name, cost: c.cost, wasCost: c.wasCost ?? 0, realm: c.realm || '', region: c.realm ? D.REALMS[c.realm]?.region || '' : '',
  kind: c.kinds[0], role: c.role || '', dragonkin: !!c.dragonkin, dragon: !!c.dragon, philosopher: !!c.philo,
  traits: D.traitsOf(c).filter(k => D.TRAITS[k]), range: c.range || 1, mana: c.mana || 80, revive: c.revive ?? 0, grab: c.grab ?? 0,
  hpMul: c.hpMul ?? 1, atkMul: c.atkMul ?? 1, move: F.moveOf(c), skyborne: D.isSkyborne(c),
  ability: ability(c.ab), quest: c.dragon ? quest(c.quest) : null, lore: c.lore ? {title: c.lore.title || '', text: c.lore.txt || '', fact: c.lore.fact || ''} : null, epithet: c.epithet || '', line: c.line || '',
  myth: c.myth || '', look: c.look || [], meshy: c.meshy || '', vellum: c.vellum || '', story: c.story || '',
  model: MODELS.has(c.id) ? `bestiary/models/${c.id}.glb` : '', rigged: RIGGED.has(c.id), modelled: D.MODELLED.has(c.id),
});

// ------------------------------------------------------------------ the files
const files = {};
const creatures = D.CREATURES.map(creature);
const philosophers = D.PHILOS.map(creature);
files['champions.json'] = {
  about: 'Every Bestiary champion (creature), dragons included, plus the prototype philosophers. Stats are by cost and kind: see rules.json.',
  champions: creatures, philosophers,
};
files['synergies.json'] = {
  about: 'The 30 synergies: 13 realms (homelands), 6 kinds, 10 roles and Dragonkin. A dragon counts 3 toward its realm. Effects are coded in Agora.Core (Synergies.cs), as in sim.js.',
  synergies: [
    ...Object.entries(D.REALMS).map(([k, t]) => trait(k, t, 'realm', {region: t.region})),
    ...Object.entries(D.KINDS).map(([k, t]) => trait(k, t, 'kind')),
    ...Object.entries(D.ROLES).map(([k, t]) => trait(k, t, 'role')),
    trait('dragonkin', D.DRAGONKIN, 'dragonkin'),
  ],
};
files['dragons.json'] = {
  about: 'Dragons start as eggs; finishing a quest hatches one, and from level dragonLevel it can show in the shop.',
  dragonLevel: G.DRAGON_LVL, shopOdds: G.DRAGON_ODDS, places: 2, perFloor: 1, realmWeight: 3,
  dragons: D.CREATURES.filter(c => c.dragon).map(c => ({id: c.id, region: D.REALMS[c.realm].region, cost: c.cost, quest: quest(c.quest)})),
};
files['items.json'] = {
  about: 'Eight components; two on one champion forge a full item (both components plus a bonus). Up to three items each.',
  maxItems: 3,
  components: Object.entries(I.COMPONENTS).map(([id, c]) => ({id, name: c.n, art: c.art, text: c.txt, fx: fx(c.fx)})),
  items: Object.entries(I.ITEMS).map(([id, it]) => ({id, a: id.split('+')[0], b: id.split('+')[1], name: it.n, text: it.txt, bonus: fx(it.bonus), fx: fx(I.itemFx(id))})),
};
function fx(o) { const z = {atk: 0, as: 0, ab: 0, dmg: 0, hp: 0, arm: 0, mana: 0, ward: 0, crit: 0, dodge: 0, leech: 0, splash: 0, shield: 0, regen: 0}; return {...z, ...o}; }
files['modes.json'] = {
  about: 'Regions are the Bestiary modes (each has its own shop pool). Presets and layers are the Agora-modes setup screen. Every fight is on the Sapphire court, or the Sundering for Agora modes; the old regional arenas are retired.',
  regions: D.MODES.map(m => ({id: m.id, name: m.name, sub: m.sub, ready: !!m.ready, colour: m.col, art: m.art || '',
    realms: D.realmsOf(m.id), champions: D.poolOf(m.id).filter(c => !c.dragon).map(c => c.id), dragons: D.CREATURES.filter(c => c.dragon && D.REALMS[c.realm].region === m.id).map(c => c.id)})),
  agoraRegions: AR.REGIONS,
  presets: LY.PRESETS.map(p => ({id: p.id, name: p.name, sub: p.sub, layers: p.layers || [], page: p.page || ''})),
  layers: LY.LAYERS.map(l => ({id: l.id, name: l.name, icon: l.icon, line: l.line, text: l.txt})),
  arenas: [
    {id: 'sapphire', name: 'Sapphire (Night / Nocturne)', use: 'every Bestiary fight', web: 'bestiary/js/arena-sapphire.js'},
    {id: 'sundering', name: 'The Sundering', use: 'Agora-modes fights (custom court)', web: 'bestiary/js/sundering/'},
  ],
};
files['rivals.json'] = {
  about: 'The rival keepers (names, styles and lines by Grok) and the announcer. Each rival favours one realm and one kind.',
  rivals: LN.RIVALS.map(r => ({name: r.name, title: r.title || '', home: r.home || '', kind: r.kind || '', style: r.style || '',
    lines: Object.entries(r.lines || {}).map(([when, list]) => ({when, list}))})),
  announcer: Object.entries(LN.ANNOUNCER || {}).map(([when, list]) => ({when, list})),
  tips: LN.TIPS || [],
};
files['rules.json'] = {
  about: 'Numbers the rules use. Shop, gold and level come from main.js, lobby.js and pool.js; stats and the fight from data.js, sim.js and formation.js.',
  board: {cols: S.COLS, rows: S.ROWS, half: S.HALF, maxFightSeconds: S.MAX_T, bench: BENCH, boardCap: Lb.BOARD_CAP},
  player: {startHp: Lb.START_HP, startGold: START_GOLD, startLevel: D.START_LVL, maxLevel: D.MAXLVL, players: Lb.PLAYERS},
  shop: {slots: SHOP_SLOTS, rollCost: ROLL_COST, xpCost: XP_COST, xpPerBuy: XP_PER_BUY, xpPerRound: ROUND_XP,
    xpNeed: D.XPNEED, levelOdds: D.LVL_ODDS.map(r => r || [0, 0, 0, 0, 0]), copies: P.COPIES, starCopies: P.STAR_COPIES},
  gold: {base: 5, interestPer: 10, interestMax: 5, streak: [{at: 2, gold: 1}, {at: 4, gold: 2}, {at: 5, gold: 3}], winBonus: 1, stageDamage: Lb.STAGE_DMG},
  stats: {baseHp: D.BASE.hp, baseAtk: D.BASE.atk, starHp: D.STAR.hp, starAtk: D.STAR.atk, starAbility: D.STAR.ab,
    kinds: Object.entries(D.KIND_MOD).map(([kind, m]) => ({kind, hp: m.hp, atk: m.atk, as: m.as, arm: m.arm || 0}))},
  formation: {strikeHold: F.STRIKE_HOLD, steps: Object.entries(F.STEP).map(([move, [windUp, perCell]]) => ({move, windUp, perCell})),
    moves: Object.entries(F.MOVES).map(([id, move]) => ({id, move})), names: Object.entries(F.MOVE_NAMES).map(([move, text]) => ({move, text}))},
};

// sanity: the income formula above must match lobby.js
for (const g of [0, 9, 10, 35, 50, 90]) for (const s of [-6, -4, -2, 0, 1, 3, 5]) for (const w of [true, false]) {
  const r = files['rules.json'].gold, streak = Math.abs(s), bonus = r.streak.filter(x => streak >= x.at).reduce((m, x) => Math.max(m, x.gold), 0);
  const mine = r.base + Math.min(r.interestMax, Math.floor(g / r.interestPer)) + bonus + (w ? r.winBonus : 0);
  if (mine !== Lb.income(g, s, w)) throw new Error(`income drifted from lobby.js at gold ${g}, streak ${s}: ${mine} vs ${Lb.income(g, s, w)}`);
}

// ------------------------------------------------------------------ write or check
const stamp = {source: 'woeman/Agora web game', generator: 'unity/tools/export-data.mjs'};
let stale = [];
fs.mkdirSync(OUT, {recursive: true});
for (const [name, body] of Object.entries(files)) {
  const text = JSON.stringify({...stamp, ...body}, null, 1) + '\n';
  const file = path.join(OUT, name), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (old === text) continue;
  if (CHECK) stale.push(name); else fs.writeFileSync(file, text);
}
if (CHECK && stale.length) { console.error('Unity data is out of step with the web game: ' + stale.join(', ') + '\nRun: node unity/tools/export-data.mjs'); process.exit(1); }
console.log(`${CHECK ? 'checked' : 'wrote'} ${Object.keys(files).length} files: ${creatures.length} champions (${creatures.filter(c => c.dragon).length} dragons), ` +
  `${philosophers.length} philosophers, ${files['synergies.json'].synergies.length} synergies, ${files['items.json'].components.length} components, ${files['items.json'].items.length} items, ${D.MODES.length} regions`);
