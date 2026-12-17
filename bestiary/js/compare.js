import {TRAITS,traitsOf} from './data.js';
import {previewFormation} from './sim.js';
import {emblem} from './synergies.js';
import {metrics,ability} from './attributes.js';
import {rankForm} from './rank-forms.js';
import {painting} from '../modes/js/portraits.js';

const specimen=(d,star)=>previewFormation([{cid:d.id,star,c:0,r:0,items:[]}],false).units[0];
const heading=(d,star)=>`<th scope="col"><div class="art">${painting(d,'art/',rankForm(d.id,star)?.star)}</div>${d.name}<small>${'★'.repeat(star)}</small></th>`;

export function comparison(a,b,starA,starB) {
  const left=specimen(a,starA),right=specimen(b,starB);
  const stats=metrics(left), other=metrics(right);
  const matches=traitsOf(a).filter(k=>TRAITS[k] && traitsOf(b).includes(k));
  const rows=[['Gold',a.cost,b.cost],['Places',a.dragon?2:1,b.dragon?2:1],
    ...stats.map(([name,n],i)=>[name,n,other[i][1]])];
  return `<table class="compare-grid"><thead><tr><th scope="col">Base stats</th>${heading(a,starA)}${heading(b,starB)}</tr></thead>
    <tbody>${rows.map(([title,x,y])=>`<tr${x!==y?' class="diff"':''}><th scope="row">${title}</th><td>${x}</td><td>${y}</td></tr>`).join('')}</tbody>
    </table><p class="compare-note">Gold shows the shop price of one copy. Highlighted rows differ. Stats exclude items and formation bonuses.</p>
    ${matches.length?'<h3>Shared traits</h3><div class="shared">'+matches.map(k=>'<span>'+emblem(k)+TRAITS[k].name+'</span>').join('')+'</div>':''}
    <h3>${a.name} · ${'★'.repeat(starA)}</h3>${ability(left)}
    <h3>${b.name} · ${'★'.repeat(starB)}</h3>${ability(right)}`;
}
