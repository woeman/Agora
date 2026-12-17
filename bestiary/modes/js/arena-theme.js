// An environment is a visual preference. It never changes the match's
// region, creature pool, rules or music.
export const ARENA_PREFERENCE = 'agora-arena-environment';
export const NOCTURNE = 'sapphire-nocturne';
const valid = value => value === NOCTURNE || value === 'sapphire-night' || value === 'regional';
const query = new URLSearchParams(location.search).get('arena');
const isAgora = /\/agora\.html$/.test(location.pathname);
function savedArena() {
  try {
    const value = localStorage.getItem(ARENA_PREFERENCE);
    if (valid(value)) return value;
  } catch { /* private browsing */ }
  return null;
}
let choice = valid(query) ? query : savedArena();
let babylon = false, sundering = false;

// Resolve defaults from the actual match, including Continue and Play again.
// Travelling to another region during the match must not change the controls.
export function useMatchArena(game) {
  sundering = !!game?.setup?.sundering;
  babylon = game?.home === 'mideast' && !game.setup.lesson;
}
export const isNocturne = () => isAgora && (sundering || (choice ? choice === NOCTURNE : babylon));

// Both title screens return from matches via the browser's back cache.
export function syncQuickPlay(link, picker) {
  const value = savedArena() || NOCTURNE;
  const name = value === NOCTURNE ? 'Sapphire Nocturne' : value === 'sapphire-night' ? 'Sapphire Night' : 'Regional arena';
  if (picker) picker.value = value;
  link.querySelector('small').textContent = name + ' · 3 rivals';
  const target = new URL(link.href);
  target.searchParams.set('arena', value);
  link.href = target.href;
}

export function arenaThemeFor(region) {
  // The Oracle shares the renderer, but keeps its own regional presentation.
  if (!isAgora) return query === 'sapphire-night' ? 'sapphire-night' : null;
  if (sundering) return 'sapphire-night';
  if (choice === 'regional') return null;
  return isNocturne() || choice === 'sapphire-night' || region === 'mideast' ? 'sapphire-night' : null;
}

export function applyArenaPresentation(region) {
  const theme = arenaThemeFor(region);
  if (document.documentElement.dataset.arenaTheme !== (theme || 'regional')) {
    document.documentElement.dataset.arenaTheme = theme || 'regional';
  }
  if (isNocturne()) document.documentElement.dataset.nocturne = '';
  else delete document.documentElement.dataset.nocturne;
  return theme;
}

export function setArenaPreference(value) {
  if (!valid(value)) return;
  choice = value;
  try { if (new URLSearchParams(location.search).get('preview') !== '1') localStorage.setItem(ARENA_PREFERENCE, value); } catch { /* this visit still works */ }
  // A preview URL must not undo a deliberate menu choice on the next reload.
  if (new URLSearchParams(location.search).has('arena')) {
    const url = new URL(location.href);
    url.searchParams.set('arena', value);
    history.replaceState(history.state, '', url);
  }
}
