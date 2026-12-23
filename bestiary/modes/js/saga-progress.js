// Saga's progress: which encounters are won, and who walked out of each. Winning one opens the next, and one champion
// travels on (Will, Dec 22). A match in play is still never saved. To add an encounter, give it a `mode` here.
export const KEY = 'agora-saga';
export const ENCOUNTERS = [
  {n: 1, num: 'I', name: 'The Sundering', mode: 'saga'},
  {n: 2, num: 'II', name: 'The Drowned Shrine', mode: 'saga2'},
  {n: 3, num: 'III', name: 'Mythic', mode: 'saga3'},
  {n: 4, num: 'IV', name: 'Political', mode: 'saga4'},
  {n: 5, num: 'V', name: 'Monumental', mode: 'saga5'},
];
export const encounter = n => ENCOUNTERS.find(e => e.n === n);
export const title = e => e.num + ' · ' + e.name;
export const href = e => 'agora.html?mode=' + e.mode;

// {won: [1], from: {1: {cid, star, scars, by, corrupt?}}, traded: [{cid, star, scars, at}]}: `from` holds who left each
// encounter, or {alone: true}. `traded` quietly remembers champions given away for the later Confluence finale.
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); return d && typeof d === 'object' ? d : {}; } catch { return {}; }
}
function store(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }
export function wins() {
  const {won} = load();
  return Array.isArray(won) ? ENCOUNTERS.map(e => e.n).filter(n => won.includes(n)) : [];
}
export function traded() {
  const {traded: list} = load();
  return Array.isArray(list) ? list.filter(t => t && typeof t.cid === 'string') : [];
}
// Quietly record a champion traded away during Saga (saved for the Confluence, never shown on screen).
export function recordTrade(entry) {
  if (!entry || typeof entry.cid !== 'string') return false;
  const d = load(), list = traded();
  list.push({cid: entry.cid, star: [2, 3, 4].includes(entry.star) ? entry.star : 1, scars: Math.max(0, Math.floor(entry.scars || 0)), at: Math.floor(entry.at || 3)});
  return store({won: wins(), from: {...d.from}, traded: list});
}
// Settle a win, or change who travels on from it. Returns true once it is really on this device.
export function win(n, traveller) {
  const d = load(), from = {...d.from}, list = traded();
  if (traveller) from[n] = traveller;
  return store({won: [...new Set([...wins(), n])].sort((a, b) => a - b), from, ...(list.length && {traded: list})});
}
// who comes into encounter n: {cid, star, scars, by, corrupt?}, {alone: true}, or null when nothing was ever chosen
export function arriving(n) {
  const t = load().from?.[n - 1];
  return t?.alone ? {alone: true} : typeof t?.cid === 'string' && t.scars > 0
    ? {cid: t.cid, star: [2, 3, 4].includes(t.star) ? t.star : 1, scars: Math.floor(t.scars), by: t.by || 'ibnsina', ...(t.corrupt && {corrupt: true})}
    : null;
}
export function reset() { try { localStorage.removeItem(KEY); } catch {} }

export const unlocked = (n, won = wins()) => n === 1 || won.includes(n - 1);
export const playable = (n, won = wins()) => !!encounter(n)?.mode && unlocked(n, won);
// where the journey stands: the first encounter not yet won, whether or not it is built
export const current = (won = wins()) => ENCOUNTERS.find(e => !won.includes(e.n)) || null;
