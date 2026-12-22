// Saga's progress: which encounters are won. Winning one opens the next, and that is all that is kept between
// matches (Will, Dec 22). A match in play is still never saved. To add an encounter, give it a `mode` here.
export const KEY = 'agora-saga';
export const ENCOUNTERS = [
  {n: 1, num: 'I', name: 'The Sundering', mode: 'saga'},
  {n: 2, num: 'II', name: 'The Drowned Shrine', mode: 'saga2'},
  {n: 3, num: 'III', name: 'Mythic'},
  {n: 4, num: 'IV', name: 'Political'},
  {n: 5, num: 'V', name: 'Monumental'},
];
export const encounter = n => ENCOUNTERS.find(e => e.n === n);
export const title = e => e.num + ' · ' + e.name;
export const href = e => 'agora.html?mode=' + e.mode;

export function wins() {
  try {
    const won = JSON.parse(localStorage.getItem(KEY))?.won;
    return Array.isArray(won) ? ENCOUNTERS.map(e => e.n).filter(n => won.includes(n)) : [];
  } catch { return []; }
}
// true once the win is really on this device
export function win(n) {
  try { localStorage.setItem(KEY, JSON.stringify({won: [...new Set([...wins(), n])].sort((a, b) => a - b)})); } catch {}
  return wins().includes(n);
}
export function reset() { try { localStorage.removeItem(KEY); } catch {} }

export const unlocked = (n, won = wins()) => n === 1 || won.includes(n - 1);
export const playable = (n, won = wins()) => !!encounter(n)?.mode && unlocked(n, won);
// where the journey stands: the first encounter not yet won, whether or not it is built
export const current = (won = wins()) => ENCOUNTERS.find(e => !won.includes(e.n)) || null;
