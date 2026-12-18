import {nightForm} from './nocturne-ranks.js';
// One entry per distinct model and painting. A champion without an entry
// continues to use the ordinary drop-in GLB and its original portrait.
const forms = new Map([
  ['girtablilu', [
    ['First Watch',       52, 24],
    ['The Broken Gate',   51, 29],
    ['Eater of the Sun',  50, 25]
  ]]
]);
for(const [id, ranks] of forms) {
  forms.set(id,ranks.map(([title,x,y],i)=>({
    title,x,y,star:i+1,
    key:i ? 'ranks/'+id+'-'+(i+1) : id,
    image:new URL('../ranks/'+id+'-'+(i+1)+'-painting.webp',import.meta.url).href
  })));
}
forms.set('kusarikku',[1,2,3].map(n=>nightForm('kusarikku',n)));
// The Gallery and the classic boards share the Nocturne assets for these ranks.
for(const id of ['karkadann','mushussu','bahamut','anzu','garuda','whitediv','tiamat','falak','apep','jormungandr','marid','djinn','ifrit','roc','huma','simurgh','humbaba','nasnas','zahhak','kraken','pazuzu','peri','manticore','lamassu','fafnir'])forms.set(id,[1,2,3].map(n=>nightForm(id,n)));
forms.set('ghoul',[1,2,3].map(n=>nightForm('ghoul',n)));
export function rankForm(id,star=1){return forms.get(id)?.[star-1]}
export function modelFile(key){return (key.startsWith('ranks/') ? key : 'models/'+key)+'.glb'}

// Preview only the result of buying this copy. The shop still sells one
// one-star creature. Two existing pairs can produce a double promotion.
export function promotionStar(owned,id,all=false) {
  if(!all&&!forms.has(id))return 1;
  const pair=n=>owned.filter(u=>u.cid===id && u.star===n).length>=2;
  return !pair(1) ? 1 : pair(2) ? 3 : 2;
}
