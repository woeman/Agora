import {TRAITS, REALMS, KINDS, byId, traitsOf} from './data.js';
import {tierOf, traitCounts} from './sim.js';

// Single-stroke silhouettes. Keep the shape, the name and the count together
// so a player never has to distinguish schools by colour alone.
const marks = {
  olympus: 'M2 9 12 3 22 9H2M5 12v7m5-7v7m4-7v7m5-7v7M3 21h18',
  norse: 'M8 22V2l10 6-10 5 10 7M4 7l4 5',
  wild: 'M12 22V4M7 20h10M12 2 5 10h3l-5 6h18l-5-6h3z',
  nile: 'M12 22V11C1 11 7 2 12 2s11 9 0 9M4 13h16M9 22h6',
  west: 'M12 22C0 18 4 10 7 7l1 5C14 9 12 5 12 2c8 5 12 16 0 20ZM12 22q-4-3 0-7 4 4 0 7',
  central: 'M3 5q4-3 9 0t9 0M3 12q4-3 9 0t9 0M3 19q4-3 9 0t9 0',
  south: 'M14 2 4 14h7l-1 8 10-12h-7z',
  mesopotamia: 'M12 2l2 7 5-4-4 5 7 2-7 2 4 5-5-4-2 7-2-7-5 4 4-5-7-2 7-2-4-5 5 4z',
  persia: 'M12 16 3 9V5l9 6 9-6v4zM4 13l4 3m12-3-4 3M10 20h4M12 4v2',
  arabia: 'M14 3a9 9 0 1 0 7 12A8 8 0 0 1 14 3ZM18 4v6m-3-3h6',
  india: 'M12 19Q4 13 12 3q8 10 0 16ZM8 12 2 9q0 11 10 10 10 1 10-10l-6 3M7 22h10',
  china: 'M3 6q9-1 9-4 0 3 9 4H3ZM6 7l-3 5h18l-3-5M7 12v7m10-7v7M3 21h18m-9-5v4',
  japan: 'M3 4q9 3 18 0M4 10h16M7 6 5 21M17 6l2 15M12 6v4',
  beast: 'M6 17q6-11 12 0c3 8-5 2-6 3-1-1-9 5-6-3ZM4 9v2m5-7v3m6-3v3m5 2v2',
  serpent: 'M16 5q-6-5-8 1-1 4 6 5 8 1 5 7T4 18m12-13-4 2m4-2h5M5 14h7',
  winged: 'M3 21C3 5 13 9 22 3q-2 7-13 9m10-3q-2 6-11 7m7-2q-2 6-12 7',
  guardian: 'M12 2 3 6v5q1 7 9 11 8-4 9-11V6zM12 6v11M7 10h10',
  trickster: 'M2 6 12 9l10-3-2 10-8 6-8-6zM6 12l3 1m6 0 3-1m-8 5h4',
  deathless: 'M8 21v-4C-1 14 3 3 12 3s13 11 4 14v4zM7 11l2 1m6 0 2-1m-5 7v3',
  bulwark: 'M4 3v6l3 3-2 9h14l-2-9 3-3V3h-4v4h-2V3h-4v4H8V3zM12 17v4',
  juggernaut: 'M3 5q0 6 6 5l3-5 3 5q6 1 6-5 2 8-4 9l-2 6H9l-2-6Q1 13 3 5ZM10 16h4',
  brawler: 'M4 11V7q0-2 4-2 2-4 5-1h4l3 3v7l-4 6H8l-5-6v-3h10l-2 4H9M8 6v2m4-4v4m4-3v3',
  assassin: 'M3 12 8 4h8l5 8-9 9zM5 12h14m-11 0 2 3m6-3-2 3',
  devourer: 'M3 6q9-4 18 0l-4 10-3-9h-4l-3 9zM4 16l8 5 8-5',
  hunter: 'M12 4a8 8 0 1 0 .01 0M12 1v6m0 10v6M1 12h6m10 0h6M12 12h.1',
  sorcerer: 'M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10ZM4 3v3m-1-1h3M20 18v3m-2-2h3',
  hexer: 'M2 12Q12 0 22 12 12 24 2 12ZM12 9a3 3 0 1 0 .01 0M12 2v2m0 16v2',
  trapper: 'M12 2 3 7v10l9 5 9-5V7zM12 2v20M3 7l18 10M3 17 21 7M12 7l-5 3v4l5 3 5-3v-4z',
  mystic: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  dragonkin: 'M3 5l8 3 6-5-1 6 5 5-2 4-8-2-5 5 1-8-4-2 5-1zM14 12h1'
};

export function emblem(k) {
  return `<svg class="sigil" aria-hidden="true" viewBox="0 0 24 24" style="--hue:${TRAITS[k].col}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${marks[k]}"/></svg>`;
}

export function bonds(board) {
  const counts = traitCounts(board);
  return Object.entries(counts).map(([k,n]) => {
    const t = tierOf(k,n), T = TRAITS[k];
    return {k,n,t,T,next:T.th[t]};
  }).sort((a,b) => b.t-a.t || b.n-a.n || a.T.name.localeCompare(b.T.name));
}

function bondFace({k,n,t,T,next}) {
  return `${emblem(k)}<span>${T.name}<small>${t?'Active · '+T.th[t-1]:'Inactive'}</small></span>
    <strong>${n}${next?'/'+next:' MAX'}</strong>`;
}

// The guide uses a real formation. Its illustration has no tap action.
export function bondExample(board,k) {
  const b=bonds(board).find(entry=>entry.k===k);
  return b ? `<div class="bond bond-example${b.t?' lit':''}">${bondFace(b)}</div>` : '';
}

export function bondButton(entry) {
  const {k,n,t,T,next}=entry;
  return `<button type="button" class="bond${t?' lit':''}" data-bond="${k}" aria-haspopup="dialog"
    aria-label="${T.name}, ${t?'active tier '+t:'inactive'}, ${n} counted, ${next?'next at '+next:'maximum tier'}">
    ${bondFace(entry)}</button>`;
}

// The detail sheet is shared by the court, collection and sandbox.
export function thresholds(k, count) {
  const T = TRAITS[k], tier = tierOf(k,count);
  return '<ol class="thresholds">'+T.th.map((n,i)=>
    `<li${tier===i+1?' aria-current="step"':''}><b>${n}</b><div>${tier===i+1?'<strong>Active</strong> ':tier===i?'<strong>Next</strong> ':''}${T.txt[i]}</div></li>`
  ).join('')+'</ol>';
}

export function bondDetail(k, board, bench=[], shop=[], pool=[]) {
  const T=TRAITS[k], count=traitCounts(board)[k]||0, tier=tierOf(k,count), next=T.th[tier];
  const kind=REALMS[k]?'Homeland':KINDS[k]?'Kind':k==='dragonkin'?'Bloodline':'Role';
  const listed=new Set();
  function names(label, ids) {
    const entries=[];
    for(const id of ids){
      const d=byId[id];
      if(!d || listed.has(id) || !traitsOf(d).includes(k))continue;
      listed.add(id);
      entries.push(d.name+(d.dragon && d.realm===k?' ×3':''));
    }
    return entries.length ? '<p><b>'+label+'</b> '+entries.join(' · ')+'</p>':'';
  }
  return `<section class="bond-detail"><header>${emblem(k)}<div><small>${kind}</small><h2>${T.name}</h2></div></header>
    <p>${count} counted · ${next?next-count+' more for '+next:'Maximum tier'}</p>
    ${thresholds(k,count)}
    ${names('On the board',board.map(u=>u.cid))}
    ${names('On the bench',bench.filter(Boolean).map(u=>u.cid))}
    ${names('In the shop',shop)}
    ${names('Other matches',pool.map(d=>d.id))}
    <p class="bond-rule">Only distinct creatures on the board count. ${REALMS[k]?'A dragon counts three times for its homeland.':''}</p></section>`;
}
