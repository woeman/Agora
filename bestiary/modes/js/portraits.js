// One catalogue for the shop, the Bestiary, inspection and the Unity importer.
// Each row is the focal point of the original concept painting, in percent.
// A single entry means the illustration is shared by all ranks. A missing
// entry in a multi-rank set must never quietly resolve to another rank.
const paintings = {
  anzu:[[40,22],[43,31],[39,30]],
  apep:[[55,49],[56,31],[52,35]],
  bahamut:[[42,38],[39,36],[41,38]],
  djinn:[[51,34],[53,30],[49,39]],
  fafnir:[[43,55],[37,46],[40,42]],
  falak:[[67,63],[39,29],[51,39]],
  garuda:[[44,33],[49,33],[52,37]],
  ghoul:[[50,44],[46,34],[51,44]],
  girtablilu:[[52,32],[50,32],[50,34]],
  huma:[[66,38],[61,32],[48,27]],
  humbaba:[[46,35],[52,31],[51,33]],
  ifrit:[[58,37],[52,31],[45,37]],
  jormungandr:[[39,36],[38,34],[40,36]],
  karkadann:[[38,42],[39,55],[37,54]],
  kraken:[[50,51],[50,50],[52,49]],
  kusarikku:[[62,42],[65,40],[64,31]],
  lamassu:[[49,34],[60,35],[52,35]],
  manticore:[[19,49],[18,51],[37,58]],
  marid:[[51,34],[52,33],[48,28]],
  mushussu:[[32,61],[33,28],[42,27]],
  nasnas:[[50,39],[43,28],[42,26]],
  pazuzu:[[58,48],[62,48],[62,41]],
  peri:[[58,19],[58,20],[59,19]],
  roc:[[66,45],[65,45],[51,42]],
  simurgh:[[12,44],[10,44],[9,44]],
  tiamat:[[64,49],[33,35],[51,29]],
  whitediv:[[44,35],[49,26],[49,35]],
  zahhak:[[49,37],[51,38],[48,38]],
  banshee:[[43,22]], draugr:[[42,35]], fenrir:[[32,42]],
  shahmaran:[[46,28]], sleipnir:[[25,30]], sphinx:[[46,45]],
  dwarfsmith:[[50,22]], troll:[[54,28]], valkyrie:[[50,16]],
  emeraldserpent:[[28,20]], frostgiant:[[50,14]],
};

// Full-roster illustrations (3:2). Follow the subject even on a narrow phone.
const illustrated = {
  cyclops:[53,15], minotaur:[54,34], pegasus:[52,18], cerberus:[56,22],
  medusa:[54,20], hydra:[53,22], chimera:[31,41], griffin:[58,10], harpy:[64,34],
  centaur:[45,11], kelpie:[61,31], hut:[63,31], firebird:[67,18], koschei:[51,22],
  leshy:[59,22], ammit:[53,17], bennu:[55,22], mummy:[58,17],
  jackal:[47,22], scarab:[55,38], sobek:[53,24], anansi:[55,28], ijapa:[61,11],
  adze:[58,31], ninki:[55,25], sasabonsam:[66,19], buffalo:[55,36],
  aziza:[56,20], mamiwata:[57,14], abada:[57,45], kishi:[53,22], mokele:[29,14],
  arwe:[58,22], popobawa:[62,34], nandibear:[27,46], tokoloshe:[59,21],
  impundulu:[57,20], kholumolumo:[54,10], 'hai-uri':[54,17], grootslang:[59,18],
  inkanyamba:[63,19], mamlambo:[60,17], vetala:[52,65], naga:[53,33], makara:[43,29],
  rakshasa:[53,22], airavata:[54,26], kinnara:[57,20], yali:[56,20], jiangshi:[45,22],
  haetae:[57,26], gumiho:[59,30], jiutou:[50,19], qilin:[64,25],
  fenghuang:[66,24], long:[64,34], pixiu:[67,28], baize:[63,23], kappa:[65,35],
  baku:[45,23], tengu:[59,26], oni:[53,25], kitsune:[53,25],
  bakeneko:[62,19], jorogumo:[57,17], nue:[40,36], orochi:[49,26], ladon:[57,23],
  zmey:[49,22], aido:[58,11], vritra:[57,27],
};

const jpeg = new Set('mokele mummy naga nandibear ninki nue oni orochi pegasus pixiu popobawa qilin rakshasa sasabonsam scarab sobek tengu tokoloshe vetala vritra yali zmey'.split(' '));

// File paths are rooted at the project, so offline bundles and Unity can
// import the same assets independently of the current HTML page.
export const cardCatalogue = Object.create(null);
for (const [id, poses] of Object.entries(paintings)) {
  cardCatalogue[id] = poses.map(([x,y], i) => ({
    file:'bestiary/art/paintings/'+id+'-'+(i+1)+'.jpg',
    x,y,ratio:1,zoom:1,limit:1.35
  }));
}
for (const [id, [x,y]] of Object.entries(illustrated)) {
  cardCatalogue[id] = [{
    file:'bestiary/art/portraits/'+id+(jpeg.has(id)?'.jpg':'.webp'),
    x,y,ratio:1.5,zoom:1,limit:1.65
  }];
}

const root = new URL('../../../',import.meta.url);
const back = '<span class="painting" aria-hidden="true"><span class="mount"></span></span>';
export function painting({id}, _base, star = 1) {
  const cards = cardCatalogue[id];
  if (!cards) return back;
  const rank = cards.length === 1 ? 1 : Number(star);
  const card = cards[rank-1];
  if (!card) return back;
  const {file,x,y,ratio,zoom,limit} = card;
  const url = new URL(file,root);
  // Refresh previously cached paintings on a first visit without a service
  // worker. Keep the catalogue's file paths stable for the Unity importer.
  if (id === 'simurgh' || id === 'manticore') url.searchParams.set('v','persia-01');
  const vars = `--eye-x:${x}%;--eye-y:${y}%;--ratio:${ratio};--zoom:${zoom};--limit:${limit}`;
  return `<span class="painting nocturne-face" aria-hidden="true" data-rank="${rank}" data-portrait="${id}" style="${vars}"><span class="mount"><img class="card-source rank-face" src="${url}" alt="" loading="lazy" decoding="async"></span></span>`;
}
export const portrait = painting;

// Every draw creates a fresh image. Never look up a slot by position when
// a request resolves: a reroll may already have replaced that entire card.
const bound = new WeakSet();
export function bindShopArtFallback(container = document) {
  if (bound.has(container)) return;
  bound.add(container);
  container.addEventListener('load', async ({target: img}) => {
    if (!img?.matches?.('img.card-source')) return;
    const url = img.src;
    try {
      if (img.decode) await img.decode();
    } catch { return; } // Undecodable art leaves the engraved back in place.
    if (img.isConnected && img.naturalWidth && img.src === url && img.currentSrc === url)
      img.classList.add('ready');
  }, true);
  container.addEventListener('error', ({target: img}) => {
    if (img?.matches?.('img.card-source')) img.remove();
  }, true);
}
// Lanes and Quest also use the portrait helper without importing the shop.
if (typeof document !== 'undefined' && document.addEventListener) bindShopArtFallback();
