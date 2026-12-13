// The same portrait source across the draft, roster, Oracle and Quests.
const ART = new Set('airavata ammit anzu apep bahamut banshee bennu djinn draugr fafnir falak fenrir garuda ghoul girtablilu huma humbaba ifrit jackal jormungandr karkadann kinnara kraken kusarikku lamassu makara manticore marid mummy mushussu naga nasnas pazuzu peri rakshasa roc scarab shahmaran simurgh sleipnir sobek sphinx tiamat vetala vritra whitediv yali zahhak'.split(' '));
const atlas = ['cyclops','minotaur','medusa','centaur','firebird','cerberus','griffin','koschei','anansi'];
export function portrait(d) {
  if (ART.has(d.id)) return '<img src="../art/' + d.id + '.webp" alt="" loading="lazy">';
  const i = atlas.indexOf(d.id);
  if (i >= 0) return '<span aria-hidden="true" class="keeper" style="--x:' + i%3*50 + '%;--y:' + Math.floor(i/3)*50 + '%"></span>';
  return '<span class="crest" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2"><path d="M32 3 56 15v18Q54 49 32 61 10 49 8 33V15Z M32 12l5 14 13 5-13 4-5 15-5-15-13-4 13-5Z"/><circle cx="32" cy="31" r="4"/></svg></span>';
}
