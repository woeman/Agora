// =====================================================================
// AGORA · BESTIARY — music. Gemini songs (made by Will, 12 Dec 2026), one per realm plus a title theme.
// The title theme plays on the region picker; in a game the region's realm songs play one after another.
// Browsers only let sound start after a tap, so play() waits for the first one. A header button mutes it.
// =====================================================================
const SONGS = {
  title: 'title', olympus: 'olympus', north: 'north', celtic: 'celtic', central: 'central', south: 'south',
  mesopotamia: 'mesopotamia', india: 'india', japan: 'japan', americas: 'americas',
};
// which songs each region plays; a region with no songs of its own yet falls back to the title theme
const BY_MODE = {
  europe: ['olympus', 'north', 'celtic'], africa: ['central', 'south'], mideast: ['mesopotamia'],
  asia: ['india', 'japan'], americas: ['americas'], fusion: ['olympus', 'mesopotamia', 'central', 'india', 'north', 'japan', 'south', 'celtic'],
};
const KEY = 'agora-bestiary-music-v1', VOL = .45;
const el = new Audio(); el.preload = 'none'; el.volume = VOL;
let list = ['title'], at = 0, on = localStorage.getItem(KEY) !== 'off', unlocked = false;

const src = name => 'music/' + SONGS[name] + '.mp3';
function load() { el.src = src(list[at % list.length]); el.loop = list.length === 1; if (on && unlocked) el.play().catch(() => {}); }
el.addEventListener('ended', () => { at = (at + 1) % list.length; load(); });

// title screen, or a region's playlist (shuffled start so each game opens on a different song)
export function playFor(mode) {
  const next = mode ? (BY_MODE[mode] || ['title']) : ['title'];
  if (next.join() === list.join() && !el.paused) return;
  list = next; at = mode ? Math.floor(Math.random() * list.length) : 0; load();
}
export const musicOn = () => on;
export function toggleMusic() {
  on = !on; localStorage.setItem(KEY, on ? 'on' : 'off');
  if (on) { unlocked = true; if (!el.src) load(); el.play().catch(() => {}); } else el.pause();
  return on;
}
// the first tap anywhere starts the music
addEventListener('pointerdown', function first() { unlocked = true; if (on && el.paused) { if (!el.src) load(); el.play().catch(() => {}); } removeEventListener('pointerdown', first); });
