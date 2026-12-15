// =====================================================================
// AGORA · BESTIARY — music. Gemini songs (made by Will, 12 Dec 2026), one per realm plus a title theme.
// The title theme plays on the region picker; in a game the region's realm songs play one after another.
// A second batch (12 Dec, evening) adds more realm songs plus cues: the carousel round, the Codex (book),
// a dragon taking the floor (lair), a dragon hatching (quest, played once) and winning the game (victory).
// Browsers only let sound start after a tap, so play() waits for the first one. A header button mutes it.
// =====================================================================
const SONGS = {
  title: 'title', olympus: 'olympus', north: 'north', celtic: 'celtic', central: 'central', south: 'south',
  mesopotamia: 'mesopotamia', india: 'india', japan: 'japan', americas: 'americas',
  'olympus-2': 'olympus-2', 'olympus-3': 'olympus-3', nile: 'nile', 'nile-2': 'nile-2', west: 'west',
  'central-2': 'central-2', 'central-3': 'central-3', 'mesopotamia-2': 'mesopotamia-2', arabia: 'arabia', 'arabia-2': 'arabia-2',
  china: 'china', 'asia-garden': 'asia-garden',
  carousel: 'carousel', book: 'book', victory: 'victory', 'dragon-lair': 'dragon-lair', 'dragon-quest': 'dragon-quest',
};
// which songs each region plays; a region with no songs of its own yet falls back to the title theme
const BY_MODE = {
  europe: ['olympus', 'north', 'celtic', 'olympus-2', 'olympus-3'],
  africa: ['nile', 'west', 'central', 'south', 'nile-2', 'central-2', 'central-3'],
  mideast: ['mesopotamia', 'arabia', 'mesopotamia-2', 'arabia-2'],
  asia: ['india', 'china', 'japan', 'asia-garden'], americas: ['americas'], fusion: ['olympus', 'mesopotamia', 'central', 'india', 'north', 'japan', 'south', 'celtic'],
};
const KEY = 'agora-bestiary-music-v1', VOL = .45;
const el = new Audio(); el.preload = 'none'; el.volume = VOL;
let list = ['title'], at = 0, home = null, once = false, on = localStorage.getItem(KEY) !== 'off', unlocked = false;

const DROP = {};   // AI drop-ins (AI-GUIDE.md): songs merged into music/dropins/<region>/ join that region's playlist
let BASE = ''; // a page in another folder (the modes prototype) points the songs back up a level
export const musicBase = p => { BASE = p; };
const src = name => DROP[name] || BASE + 'music/' + SONGS[name] + '.mp3';
if (typeof window !== 'undefined' && window.DROPINS) window.DROPINS.ready.then(() => window.DROPINS.list('bestiary-music').forEach(it => {
  const name = 'drop-' + it.group + '-' + it.name;
  if (SONGS[name] || !BY_MODE[it.group]) return;
  SONGS[name] = name; DROP[name] = window.DROPINS.url(it); BY_MODE[it.group].push(name);
}));
function load() { el.src = src(list[at % list.length]); el.loop = list.length === 1; if (on && unlocked) el.play().catch(() => {}); }
el.addEventListener('ended', () => { if (once) return resume(); at = (at + 1) % list.length; load(); });

// title screen, or a region's playlist (shuffled start so each game opens on a different song)
export function playFor(mode) {
  home = mode; once = false;
  const next = mode ? (BY_MODE[mode] || ['title']) : ['title'];
  if (next.join() === list.join() && !el.paused) return;
  list = next; at = mode ? Math.floor(Math.random() * list.length) : 0; load();
}
// a moment's own song: loops until resume(), or with oneShot plays once and then goes back to the region's songs
export function cue(name, oneShot = false) {
  if (!SONGS[name] || (list.length === 1 && list[0] === name && !el.paused)) return;
  const h = home; list = [name]; at = 0; once = oneShot; load(); home = h;
}
export function resume() { playFor(home); }
export const musicOn = () => on;
// Each mode owns its playback balance. Restore the regional volume on exit.
export function scoreVolume(fraction=1){el.volume=VOL*Math.min(1,Math.max(0,fraction))}
export function toggleMusic() {
  on = !on; localStorage.setItem(KEY, on ? 'on' : 'off');
  if (on) { unlocked = true; if (!el.src) load(); el.play().catch(() => {}); } else el.pause();
  return on;
}
// the first tap anywhere starts the music
addEventListener('pointerdown', function first() { unlocked = true; if (on && el.paused) { if (!el.src) load(); el.play().catch(() => {}); } removeEventListener('pointerdown', first); });
