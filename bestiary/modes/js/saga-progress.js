// Saga's progress: which encounters are won, and who walked out of each. Winning one opens the next, and one champion
// travels on (Will, Dec 22). A match in play is still never saved.
// layers: the one system the encounter teaches (layers.js). arena: a map of js/saga/, where it isn't the Sundering or the shrine.
export const KEY = 'agora-saga';
export const ENCOUNTERS = [
  {n: 1, num: 'I', name: 'The Sundering', mode: 'saga', layers: ['scholarly', 'water'], line: 'The tide rises. Take advice.'},
  {n: 2, num: 'II', name: 'The Drowned Shrine', mode: 'saga2', layers: ['divine'], line: 'A god is listening. Choose which.'},
  {n: 3, num: 'III', name: 'The Buried Treasury', mode: 'saga3', layers: ['mythic'], arena: 'buried-treasury', line: 'One Tablet. Four keepers.'},
  {n: 4, num: 'IV', name: 'The Sun Court', mode: 'saga4', layers: ['political'], arena: 'sun-court', line: 'The law is whatever passes.'},
  {n: 5, num: 'V', name: 'The Ishtar Gate', mode: 'saga5', layers: ['monumental'], arena: 'ishtar-gate', line: 'Build it, or watch it built.'},
  {n: 6, num: 'Finale', name: 'The Confluence', mode: 'saga6', layers: ['scholarly', 'water'], line: 'Five acts. Every rule comes back, and stays.'}, // its other layers join act by act (layers.js FINALE_LAYERS)
  {n: 7, num: 'I', name: 'The Black Land', region: 'africa', mode: 'saga7', layers: ['scholarly', 'fields'], arena: 'black-land', line: 'Win ground. Keep it.'},
  {n: 8, num: 'II', name: 'The Salt Road', region: 'africa', mode: 'saga8', layers: ['scholarly', 'mats'], arena: 'salt-road', line: 'No one speaks. The prices do.'},
  {n: 9, num: 'III', name: 'The Last Pool', region: 'africa', mode: 'saga9', layers: ['scholarly', 'oasis'], arena: 'last-pool', line: 'Enough for everyone. That has never helped.'},
  {n: 10, num: 'IV', name: 'The House of Stone', region: 'africa', mode: 'saga10', layers: ['scholarly', 'walls'], arena: 'house-of-stone', line: 'No mortar. No gate. No comment.'},
  {n: 11, num: 'V', name: 'The Sealed Door', region: 'africa', mode: 'saga11', layers: ['scholarly', 'tomb'], arena: 'sealed-door', line: 'Sealed for eternity. Eternity is two rounds.'},
  {n: 12, num: 'Finale', name: 'The Horizon', region: 'africa', mode: 'saga12', layers: ['scholarly', 'fields'], arena: 'horizon', line: 'Night falls on five rules. The sun is due.'}, // its other layers join act by act (layers.js HORIZON_LAYERS)
];
// One giant for each region (js/agora/boss.js), a match of its own beside the numbered ones: nothing after it waits on it.
export const BOSSES = [
  {n: 101, num: 'Boss', name: 'Tiamat', mode: 'boss-tiamat', boss: 'tiamat', layers: ['scholarly'], arena: 'salt-sea', line: 'The first sea. Stand where the water isn’t.'},
  {n: 102, num: 'Boss', name: 'Apep', region: 'africa', mode: 'boss-apep', boss: 'apep', layers: ['scholarly'], arena: 'black-night', line: 'It eats the sun. Stand in the light.'},
];
// Numbers run on through the regions, so the champion who leaves the Confluence walks into Africa. An encounter without a
// region is in the Middle East.
export const SAGA_REGIONS = [
  {id: 'mideast', name: 'The Middle East', ask: 'What do you carry when the water takes everything else?'},
  {id: 'africa', name: 'Africa', ask: 'What do you keep when everyone can reach it?'},
];
export const regionOf = e => e?.region || 'mideast';
export const inRegion = id => ENCOUNTERS.filter(e => regionOf(e) === id);
export const encounter = n => [...ENCOUNTERS, ...BOSSES].find(e => e.n === n);
export const title = e => e.boss ? e.name : e.num + ' · ' + e.name;
export const href = e => 'agora.html?mode=' + e.mode;

// {won: [1], from: {1: {cid, star, scars, by}}}: `from` holds who left each encounter, or {alone: true}. Kept per encounter, so
// replaying an early one changes only who enters the next.
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); return d && typeof d === 'object' ? d : {}; } catch { return {}; }
}
function store(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
export function wins() {
  const {won} = load();
  return Array.isArray(won) ? [...ENCOUNTERS, ...BOSSES].map(e => e.n).filter(n => won.includes(n)) : [];
}
// Settle a win, or change who travels on from it. Returns true once it is really on this device.
export function win(n, traveller) {
  const from = {...load().from}; if (traveller) from[n] = traveller;
  return store({...load(), won: [...new Set([...wins(), n])].sort((a, b) => a - b), from});
}
// the encounter that opens n. A boss waits on the last one built in its region, so it moves back as the region grows.
export const before = n => { const b = BOSSES.find(e => e.n === n); return b ? inRegion(regionOf(b)).findLast(e => e.mode).n : n - 1; };
// who comes into encounter n: {cid, star, scars, by}, {alone: true}, or null when nothing was ever chosen
export function arriving(n) {
  const t = load().from?.[before(n)];
  return t?.alone ? {alone: true} : typeof t?.cid === 'string' && t.scars > 0 ? {cid: t.cid, star: [2, 3, 4].includes(t.star) ? t.star : 1, scars: Math.floor(t.scars), by: t.by || 'ibnsina'} : null;
}
// the finale: champions who walked out of an earlier encounter and were then left behind, newest first
export function leftBehind(n) {
  const from = load().from || {}, now = from[n - 1]?.cid, seen = new Set([now]), out = [];
  for (let k = n - 2; k > 0; k--) { const t = from[k]; if (typeof t?.cid === 'string' && t.scars > 0 && !seen.has(t.cid)) { seen.add(t.cid); out.push({cid: t.cid, scars: Math.floor(t.scars)}); } }
  return out;
}
// the scenes before a match (js/agora/saga-story.js) play once; the map's "The story so far" tells them again
export function told() { const {told} = load(); return Array.isArray(told) ? told : []; }
export function tell(n) { return store({...load(), told: [...new Set([...told(), n])]}); }
export function reset() { try { localStorage.removeItem(KEY); } catch {} }

export const unlocked = (n, won = wins()) => n === 1 || won.includes(before(n)) || BOSSES.some(e => e.n === n) && won.includes(n); // a boss once beaten stays open
export const playable = (n, won = wins()) => !!encounter(n)?.mode && unlocked(n, won);
// where the journey stands: the first encounter not yet won, whether or not it is built
export const current = (won = wins()) => ENCOUNTERS.find(e => !won.includes(e.n)) || null;
