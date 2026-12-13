// Deliberately unlisted. Use ?roster=full to play the development catalogue.
// A link only changes this page. It never changes the next normal game.
export const fullRoster = typeof location !== 'undefined' &&
  new URLSearchParams(location.search).get('roster') === 'full';
export const saveSlot = fullRoster ? 'agora-court-v1' : 'agora-court-rigs-v1';
