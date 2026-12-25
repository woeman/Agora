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
];
export const encounter = n => ENCOUNTERS.find(e => e.n === n);
export const title = e => e.num + ' · ' + e.name;
export const href = e => 'agora.html?mode=' + e.mode;

// {won: [1], from: {1: {cid, star, scars, by}}}: `from` holds who left each encounter, or {alone: true}. Kept per encounter, so
// replaying an early one changes only who enters the next.
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); return d && typeof d === 'object' ? d : {}; } catch { return {}; }
}
function store(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
export function wins() {
  const {won} = load();
  return Array.isArray(won) ? ENCOUNTERS.map(e => e.n).filter(n => won.includes(n)) : [];
}
// Settle a win, or change who travels on from it. Returns true once it is really on this device.
export function win(n, traveller) {
  const from = {...load().from}; if (traveller) from[n] = traveller;
  return store({won: [...new Set([...wins(), n])].sort((a, b) => a - b), from});
}
// who comes into encounter n: {cid, star, scars, by}, {alone: true}, or null when nothing was ever chosen
export function arriving(n) {
  const t = load().from?.[n - 1];
  return t?.alone ? {alone: true} : typeof t?.cid === 'string' && t.scars > 0 ? {cid: t.cid, star: [2, 3, 4].includes(t.star) ? t.star : 1, scars: Math.floor(t.scars), by: t.by || 'ibnsina'} : null;
}
// the finale: champions who walked out of an earlier encounter and were then left behind, newest first
export function leftBehind(n) {
  const from = load().from || {}, now = from[n - 1]?.cid, seen = new Set([now]), out = [];
  for (let k = n - 2; k > 0; k--) { const t = from[k]; if (typeof t?.cid === 'string' && t.scars > 0 && !seen.has(t.cid)) { seen.add(t.cid); out.push({cid: t.cid, scars: Math.floor(t.scars)}); } }
  return out;
}
export function reset() { try { localStorage.removeItem(KEY); } catch {} }

export const unlocked = (n, won = wins()) => n === 1 || won.includes(n - 1);
export const playable = (n, won = wins()) => !!encounter(n)?.mode && unlocked(n, won);
// where the journey stands: the first encounter not yet won, whether or not it is built
export const current = (won = wins()) => ENCOUNTERS.find(e => !won.includes(e.n)) || null;
