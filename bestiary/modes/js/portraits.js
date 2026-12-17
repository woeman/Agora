import {rankForm} from '../../js/rank-forms.js';
import {nightForm} from '../../js/nocturne-ranks.js';

// Eye positions in source percentages, followed by an optional magnification.
// The ten square rank sets already match their models. Use the original files.
const square = {
  marid:[[53,35,1.26],[47,39,1.2],[51,45,1.12]],
  djinn:[[47,36,1.28],[54,39,1.24],[50,48,1.12]],
  ifrit:[[54,37,1.18],[47,38,1.16],[50,46,1.1]],
  nasnas:[[50,42,1.16],[48,42,1.16],[49,42,1.16]],
  ghoul:[[50,45],[50,45],[50,45]],
  roc:[[57,47],[55,48],[49,49]],
  huma:[[55,47],[52,48],[48,45]],
  simurgh:[[54,49],[53,47],[48,45]],
  fafnir:[[51,53],[51,55],[48,55]],
  zahhak:[[54,37,1.33],[49,40,1.18],[50,40,1.1]],
};
// Portraits rendered directly from the remaining 6:5 model plates.
const ranked = {
  girtablilu:[[49,39],[48,43],[50,45]],
  humbaba:[[50,42],[50,40],[50,45]],
  mushussu:[[46,40],[52,44],[52,46]],
  pazuzu:[[55,56],[44,59],[51,59]],
  kraken:[[49,45],[50,46],[50,45]],
  kusarikku:[[52,42],[52,46],[51,46]],
  lamassu:[[50,41],[49,46],[49,51]],
  peri:[[51,41],[56,45],[48,53]],
  manticore:[[49,49],[53,52],[50,56]],
  karkadann:[[45,63],[51,65],[50,67]],
};
const single = {
  jormungandr:[44,50], apep:[50,46], anzu:[49,45], tiamat:[48,57],
  whitediv:[47,34], bahamut:[50,43], falak:[53,45], garuda:[51,42],
  draugr:[47,40], banshee:[46,35], shahmaran:[51,45], fenrir:[53,48],
  sleipnir:[55,37], sphinx:[49,41],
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

const preserveHeight = new Set(['bahamut','karkadann','peri','pazuzu','mushussu','tiamat','whitediv']);
const jpeg = new Set('mokele mummy mushussu naga nandibear ninki nue oni orochi pazuzu pegasus peri pixiu popobawa qilin rakshasa sasabonsam scarab shahmaran sleipnir sobek sphinx tengu tiamat tokoloshe vetala vritra whitediv yali zmey'.split(' '));

export function painting({id}, base = '../art/', star = 1) {
  if (![1,2,3].includes(+star)) star = 1;
  const form = rankForm(id,star) || nightForm(id,star);
  const rank = form?.star || 1;
  const positions = square[id] || ranked[id];
  const focus = positions?.[rank-1] || single[id] || illustrated[id];
  // Future drop-ins without a dedicated card can still use their cutout.
  if (!focus) return `<img src="${form?.image || base+id+'.webp'}" alt="" loading="lazy">`;
  const [x,y,zoom=1] = focus;
  const aspect = square[id] ? 1 : illustrated[id] ? 1.5 : 1.2;
  const filename = id + (positions ? '-'+rank : '') + (id==='girtablilu' ? '-portrait' : '');
  const extension = jpeg.has(id) ? '.jpg' : '.webp';
  const url = square[id] ? form.image : new URL('../../art/portraits/'+filename+extension,import.meta.url).href;
  // Leave room for horns, crowns and both of Bahamut’s faces.
  const limit = preserveHeight.has(id) ? 1.2 : square[id] ? 1.23 : illustrated[id] ? 1.65 : 1.35;
  const vars = `--eye-x:${x}%;--eye-y:${y}%;--ratio:${aspect};--zoom:${zoom};--limit:${limit}`;
  return `<span class="painting nocturne-face" aria-hidden="true" data-rank="${rank}" data-portrait="${id}" style="${vars}"><span class="mount"><img class="card-source rank-face" src="${url}" alt="" loading="lazy" decoding="async"></span></span>`;
}

export const portrait = painting;
