#!/usr/bin/env node
// =====================================================================
// AGORA -> Unity: export what a whole match needs on top of export-data.mjs: the rival keepers and their lines,
// and the tables behind the Agora-modes layers (counsel, blessings, relics, routes, laws, statesmen, wonders, lands).
//
//   node unity/tools/export-match.mjs          writes unity/Agora/Assets/Agora/Resources/AgoraData/match.json
//   node unity/tools/export-match.mjs --check  fails (exit 1) if the committed JSON is out of step with the web source
//
// The effects themselves are code: Agora.Core Match.cs and MatchLayers.cs, ported from modes/js/agora/rules.js.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'unity/Agora/Assets/Agora/Resources/AgoraData/match.json');
const load = p => import(pathToFileURL(path.join(ROOT, p)).href);
const {RIVALS, ANNOUNCER, TIPS} = await load('bestiary/js/lines.js');
const {RIGGED} = await load('bestiary/js/roster.js');
const L = await load('bestiary/modes/js/agora/layers.js');
const R = await load('bestiary/modes/js/agora/rules.js');

const lines = o => Object.entries(o || {}).map(([when, say]) => ({when, say: [].concat(say)}));
const body = {
  source: 'woeman/Agora web game', generator: 'unity/tools/export-match.mjs',
  about: 'The rival keepers and the tables behind the Agora-modes layers. The effects are code: Match.cs and MatchLayers.cs.',
  match: {bench: R.BENCH, shop: R.SHOP, roll: R.ROLL, xpBuy: R.XPBUY, regions: R.REGIONS, odysseyHp: L.ODYSSEY_HP, routeGold: L.ROUTE_GOLD,
    statesmanQuest: L.STATESMAN_QUEST, counselRounds: L.COUNSEL_ROUNDS, journey: L.REGION_ORDER},
  rivals: RIVALS.map(r => ({name: r.name, title: r.title, home: r.home || '', kind: r.kind || '', style: r.style || '', lines: lines(r.lines)})),
  announcer: lines(ANNOUNCER), tips: TIPS.map(t => typeof t === 'string' ? t : t.txt || t.text || ''),
  counsel: L.COUNSEL.map(c => ({id: c.id, name: c.name, school: c.school, base: c.base, big: c.big, stoic: !!c.stoic, econ: !!c.econ, rigged: RIGGED.has('ph-' + c.id)})),
  blessings: L.BLESSINGS.map(b => ({id: b.id, name: b.name, pantheon: b.pantheon, realms: b.realms, colour: b.col, text: b.txt})),
  relics: L.RELICS.map(r => ({id: r.id, name: r.name, from: r.from, text: r.txt})),
  routes: L.ROUTES.map(r => ({id: r.id, name: r.name, a: r.a, b: r.b})),
  laws: L.LAWS.map(l => ({id: l.id, name: l.name, who: l.who || '', text: l.txt})),
  statesmen: L.STATESMEN.map(s => ({id: s.id, name: s.name, from: s.from, tier: s.tier, votes: s.votes, text: s.txt, move: s.move, moveText: s.moveTxt})),
  wonders: L.WONDERS.map(w => ({id: w.id, region: w.region, name: w.name, shape: w.shape, cost: w.cost, text: w.txt})),
  terrain: Object.entries(L.TERRAIN).map(([id, t]) => ({id, name: t.name, yields: t.yields, colour: t.col, text: t.txt})),
  pays: Object.entries(L.PAYS).map(([n, pays]) => ({n: +n, pays})),
  fire: [...L.FIRE], sea: [...L.SEA],
};
const text = JSON.stringify(body, null, 1) + '\n', old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
if (process.argv.includes('--check')) {
  if (old !== text) { console.error('match.json is out of step with the web game. Run: node unity/tools/export-match.mjs'); process.exit(1); }
  console.log('match.json is up to date');
} else { fs.writeFileSync(OUT, text); console.log(`wrote match.json: ${body.rivals.length} rivals, ${body.counsel.length} counsel, ${body.tips.filter(Boolean).length} tips`); }
