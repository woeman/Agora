// The Shallows' match setup: what can be chosen, and how a choice travels in the page address. Pure data, no DOM, so
// the setup page (shallows.js), the match (agora/view.js) and tools/test-shallows.mjs all read the same rules.
// A setup keeps what was switched OFF, not on, so a champion added later joins everyone's Shallows by itself.
import {CREATURES} from '../../js/data.js';
import {RIGGED} from '../../js/roster.js';
import {UNLOCKED, isUnlocked} from '../../js/regions.js';
import {LAYERS, PRESETS, RELICS, WONDERS} from './agora/layers.js';

// "Sundering Depths" is the Sundering's own lower floor. "Drowned Shrine" is ChatGPT's separate v07 model.
export const ARENAS = [
  {id: 'sapphire-nocturne', name: 'Sapphire Realm', line: 'A moonlit court above the clouds'},
  {id: 'sundering', name: 'The Sundering', line: 'The floor falls at the first knockout'},
  {id: 'sundering-depths', name: 'Sundering Depths', line: 'Start at the bottom'},
  {id: 'drowned-shrine', name: 'Drowned Shrine', line: 'Fight before a full gallery'},
  {id: 'buried-treasury', name: 'Buried Treasury', line: 'Fight for the Tablet of Destinies'},
  {id: 'sun-court', name: 'Sun Court', line: 'The lawmakers are watching'},
  {id: 'ishtar-gate', name: 'Ishtar Gate', line: 'Beneath the blue gate of Babylon'},
  {id: 'black-land', name: 'The Black Land', line: 'First light on the Nile at Elephantine'},
];
export const arenaOf = id => ARENAS.find(a => a.id === id) || ARENAS[0];

// Odyssey travels through every region, so it opens with the second one. Water belongs to Saga.
export const layerOpen = id => id !== 'odyssey' || UNLOCKED.size > 1;
export const SHALLOWS_LAYERS = LAYERS.filter(l => l.id !== 'water');
export const MODES = PRESETS.filter(p => p.layers).map(p => ({...p, layers: p.layers.filter(layerOpen)}));

export const playable = c => isUnlocked(c) && RIGGED.has(c.id);
export const CHAMPIONS = CREATURES.filter(playable);
export const OPEN_WONDERS = WONDERS.filter(w => UNLOCKED.has(w.region));
export const MIN = {champions: 8, relics: 3, wonders: 1};

const key = list => [...list].sort().join();
export const modeOf = layers => MODES.find(m => key(m.layers) === key(layers)) || null;

// arena, layers (on), rivals (3 or 7), and three sets of ids left out
export const fresh = () => ({arena: ARENAS[0].id, layers: ['scholarly'], rivals: 3,
  champions: new Set(), relics: new Set(), wonders: new Set()});
const OPTIONS = {champions: CHAMPIONS, relics: RELICS, wonders: OPEN_WONDERS};
export const chosen = (setup, kind) => OPTIONS[kind].filter(o => !setup[kind].has(o.id)).map(o => o.id);
// Dragons only hatch from quests, so they can't fill a shop and don't count towards the eight.
const enough = (setup, kind) => (kind === 'champions' ? CHAMPIONS.filter(c => !c.dragon && !setup.champions.has(c.id)).length
  : chosen(setup, kind).length) >= MIN[kind];

// why this match can't start yet, or null
export function problem(setup) {
  if (!enough(setup, 'champions')) return `Pick at least ${MIN.champions} champions, not counting dragons`;
  if (setup.layers.includes('mythic') && !enough(setup, 'relics')) return `Pick at least ${MIN.relics} relics, or switch Relics off`;
  if (setup.layers.includes('monumental') && !enough(setup, 'wonders')) return 'Pick a wonder, or switch Wonders off';
  return null;
}

export function toQuery(setup) {
  const q = new URLSearchParams({arena: setup.arena, layers: setup.layers.join(), rivals: setup.rivals});
  for (const kind of Object.keys(OPTIONS)) if (setup[kind].size) q.set('no-' + kind, [...setup[kind]].join());
  return q.toString();
}
// Anything unknown, locked or too small to play is dropped, so an old or hand-typed address still starts a match.
export function fromQuery(search) {
  const q = new URLSearchParams(search), setup = fresh(), list = k => (q.get(k) || '').split(',');
  setup.arena = arenaOf(q.get('arena')).id;
  if (q.has('layers')) setup.layers = SHALLOWS_LAYERS.map(l => l.id).filter(id => layerOpen(id) && list('layers').includes(id));
  if (q.get('rivals') === '7') setup.rivals = 7;
  for (const kind of Object.keys(OPTIONS)) setup[kind] = new Set(OPTIONS[kind].map(o => o.id).filter(id => list('no-' + kind).includes(id)));
  return setup;
}
// the options for a match (rules.js newGame through view.js begin)
export function matchOptions(search) {
  const setup = fromQuery(search);
  for (const kind of Object.keys(OPTIONS)) if (!enough(setup, kind)) setup[kind].clear();
  return {layers: setup.layers, region: 'mideast', quick: setup.rivals === 3, prototypeGame: true,
    shallows: {arena: setup.arena, champions: chosen(setup, 'champions'), relics: chosen(setup, 'relics'), wonders: chosen(setup, 'wonders')}};
}
