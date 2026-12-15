// An environment is a visual preference. It never changes the match's
// region, creature pool, rules or music.
export const ARENA_PREFERENCE = 'agora-arena-environment';
export const NOCTURNE = 'sapphire-nocturne';
const valid = value => value === NOCTURNE || value === 'sapphire-night' || value === 'regional';
const query = new URLSearchParams(location.search).get('arena');
const isAgora = /\/agora\.html$/.test(location.pathname);
let saved = null;
try { saved = localStorage.getItem(ARENA_PREFERENCE); } catch { /* private browsing */ }
let choice = valid(query) ? query : valid(saved) ? saved : null;

export const isNocturne = () => isAgora && choice === NOCTURNE;

export function arenaThemeFor(region) {
  // The Oracle shares the renderer, but keeps its own regional presentation.
  if (!isAgora) return query === 'sapphire-night' ? 'sapphire-night' : null;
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
