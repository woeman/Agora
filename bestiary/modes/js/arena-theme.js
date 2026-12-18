// An arena is a visual preference. It never changes the match's rules,
// creature pool or music.
// Will (Dec 18): only two arenas exist, Sapphire Nocturne and The Sundering.
// The regional courts and the older Sapphire Night are gone from every mode.
export const ARENA_PREFERENCE = 'agora-arena-environment';
export const NOCTURNE = 'sapphire-nocturne';
export const SUNDERING = 'sundering';
export const ARENAS = [[NOCTURNE, 'Sapphire Nocturne'], [SUNDERING, 'The Sundering']];
const valid = value => value === NOCTURNE || value === SUNDERING;
const isAgora = /\/agora\.html$/.test(location.pathname);
const query = () => new URLSearchParams(location.search);
function savedArena() {
  try {
    const value = localStorage.getItem(ARENA_PREFERENCE);
    if (valid(value)) return value;
  } catch { /* private browsing */ }
  return NOCTURNE; // older choices (Sapphire Night, regional) become Nocturne
}
// The arena for a new match: an explicit link wins, then the saved choice.
export function arenaChoice() {
  const q = query();
  if (q.get('mode') === 'sundering') return SUNDERING;
  return valid(q.get('arena')) ? q.get('arena') : savedArena();
}
export const arenaName = value => (ARENAS.find(a => a[0] === value) || ARENAS[0])[1];

export function useMatchArena() { /* every Agora match is on a Sapphire Nocturne or Sundering court */ }
export const isNocturne = () => isAgora;

export function arenaThemeFor() { return 'sapphire-night'; } // the shared base style both courts build on

export function applyArenaPresentation() {
  const theme = arenaThemeFor();
  if (document.documentElement.dataset.arenaTheme !== theme) document.documentElement.dataset.arenaTheme = theme;
  if (isNocturne()) document.documentElement.dataset.nocturne = '';
  else delete document.documentElement.dataset.nocturne;
  return theme;
}

export function setArenaPreference(value) {
  if (!valid(value)) return;
  try { localStorage.setItem(ARENA_PREFERENCE, value); } catch { /* this visit still works */ }
}

// Links to modes carry the arena, so the choice holds even where storage is off.
export function arenaHref(href, value = savedArena()) {
  const target = new URL(href, location.href);
  if (target.searchParams.get('mode') !== 'sundering') target.searchParams.set('arena', value);
  return target.href;
}
export const currentArena = savedArena;
