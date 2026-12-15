// One entry per distinct model and painting. A champion without an entry
// continues to use the ordinary drop-in GLB and its original portrait.
const forms = new Map([
  ['girtablilu', [
    ['First Watch',       52, 24],
    ['The Broken Gate',   51, 29],
    ['Eater of the Sun',  50, 25]
  ]]
]);
// Each champion can ship independently. The profile only activates once
// the corresponding three models and their paintings are registered.
const finishes = {
  humbaba: {
    motif:'cedar', colour:0x68ffae, light:4.4
  },
  pazuzu: {
    ranks:[["The Starved",56,45],["The Defiler",65,38],["King of the Western Wind",65,37]],
    // The board already enlarges promoted units. Keep the smaller silhouette
    // legible when the gallery fits each individual rig to the same frame.
    galleryScale:[.72,.87,1],
    boardScale:[.72,1.01,1.28],
    motif:'gale', colour:0xcc7dff, light:4.1
  },
  lamassu: {
    motif:'gate', colour:0xffd17b, light:3.5
  },
  karkadann: {
    motif:'dust', colour:0xffac48, light:3.4
  },
  peri: {
    motif:'petals', colour:0xffb2d7, light:3.1
  },
  kraken: {
    motif:'tide', colour:0x4ae8ff, light:4.6
  }
};
for(const [id,finish] of Object.entries(finishes)) {
  if(finish.ranks) forms.set(id,finish.ranks);
}
for(const [id, ranks] of forms) {
  forms.set(id,ranks.map(([title,x,y],i)=>({
    title,x,y,star:i+1,
    finish:finishes[id],
    key:(i || finishes[id]) ? 'ranks/'+id+'-'+(i+1) : id,
    image:new URL('../ranks/'+id+'-'+(i+1)+'-painting.webp',import.meta.url).href
  })));
}
export function rankForm(id,star=1){return forms.get(id)?.[star-1]}
export function modelFile(key){return (key.startsWith('ranks/') ? key : 'models/'+key)+'.glb'}

// Preview only the result of buying this copy. The shop still sells one
// one-star creature. Two existing pairs can produce a double promotion.
export function promotionStar(owned,id) {
  if(!forms.has(id))return 1;
  const pair=n=>owned.filter(u=>u.cid===id && u.star===n).length>=2;
  return !pair(1) ? 1 : pair(2) ? 3 : 2;
}
