import {rankForm} from '../../js/rank-forms.js';

// The same portrait source across the draft, roster, Oracle and Quests.
const ART = new Set('airavata ammit anzu apep bahamut banshee bennu djinn draugr fafnir falak fenrir garuda ghoul girtablilu huma humbaba ifrit jackal jormungandr karkadann kinnara kraken kusarikku lamassu makara manticore marid mummy mushussu naga nasnas pazuzu peri rakshasa roc scarab shahmaran simurgh sleipnir sobek sphinx tiamat vetala vritra whitediv yali zahhak'.split(' '));
const atlas = ['cyclops','minotaur','medusa','centaur','firebird','cerberus','griffin','koschei','anansi'];
export function portrait(d, base = '../art/', star = 1) {
  const form=rankForm(d.id,star);
  if(form) return `<img class="rank-face" src="${form.image}" style="--x:${form.x}%;--y:${form.y}%" alt="" loading="lazy">`;
  if (ART.has(d.id)) return '<img src="' + base + d.id + '.webp" alt="" loading="lazy">';
  const i = atlas.indexOf(d.id);
  if (i >= 0) return '<span aria-hidden="true" class="keeper" style="--x:' + i%3*50 + '%;--y:' + Math.floor(i/3)*50 + '%"></span>';
  return '<span class="crest" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2"><path d="M32 3 56 15v18Q54 49 32 61 10 49 8 33V15Z M32 12l5 14 13 5-13 4-5 15-5-15-13-4 13-5Z"/><circle cx="32" cy="31" r="4"/></svg></span>';
}

// Four painted busts per sheet. Only the sheets visible in the shop load.
// The focus is the centre of the face, measured within the individual panel.
export const PAINTINGS = [
  'girtablilu', 'ifrit', 'lamassu', 'humbaba',
  'djinn', 'peri', 'kusarikku', 'ghoul',
  'marid', 'karkadann', 'manticore', 'nasnas',
  'huma', 'roc', 'simurgh', 'whitediv',
  'pazuzu', 'anzu', 'mushussu', 'bahamut',
  'garuda', 'kraken', 'apep', 'jormungandr',
  'fafnir', 'tiamat', 'zahhak', 'falak',
];
const focus = {
  peri:[52,26], djinn:[48,34], ghoul:[52,27], kusarikku:[53,33], marid:[49,23],
  manticore:[44,35], nasnas:[58,33], huma:[45,22], roc:[58,27], simurgh:[56,23],
  whitediv:[54,28], anzu:[50,25], mushussu:[41,30], bahamut:[42,39],
  garuda:[48,28], kraken:[55,43], apep:[42,30], jormungandr:[37,25],
  fafnir:[47,41], tiamat:[46,34], zahhak:[52,28], falak:[39,34], karkadann:[43,52],
};
export function painting(d, base = '../art/', star = 1) {
  const form=rankForm(d.id,star);
  if(form) return `<span class="painting" aria-hidden="true" data-rank="${form.star}" style="--face-x:${form.x}%;--face-y:${form.y}%"><i style="background-image:url('${form.image}');background-size:cover"></i></span>`;
  const i = PAINTINGS.indexOf(d.id);
  if (i < 0) return portrait(d, base);
  const [x,y] = focus[d.id] || [50,35];
  const url = base + 'portraits-' + Math.floor(i / 4) + '.jpg';
  return `<span class="painting" aria-hidden="true" style="--face-x:${x}%;--face-y:${y}%"><i style="background-image:url('${url}');background-position:${i%2*100}% ${i%4<2?0:100}%"></i></span>`;
}
