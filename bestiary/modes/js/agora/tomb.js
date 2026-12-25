// The Sealed Door's tomb (rules.js, "bury"): who could go in, who is in there, and what breaking in would pay.
// view.js shows it and carries the choice back.
import {byId} from '../../../js/data.js';
import * as R from './rules.js';

const ORDINAL = ['', 'one', 'two', 'three'];
export const fightsLeft = n => n === 1 ? 'one more fight' : `${ORDINAL[n] || n} more fights`;
export const buriable = G => { const me = R.you(G); return [...me.board, ...me.bench].filter(u => !R.tombReason(G, me, u.uid)); };

// picked: the uid you are holding over the hole, or null
export function tombScreen(G, picked, {esc, painting, starsOf}) {
  const me = R.you(G), row = html => `<div class="row">${html}</div>`, face = (u, star) => `<span class="goods"><span class="face">${painting(byId[u.cid])}</span><em>${star}</em></span>`;
  const theirs = R.rivals(G).filter(p => p.tomb), next = theirs.length ? `<div class="other-tombs"><h3>The neighbours’ tombs</h3>${theirs.map(p => `<p><span class="face">${painting(byId[p.tomb.u.cid])}</span><span><b>${esc(p.name)}</b><small>${esc(byId[p.tomb.u.cid].name)} ${starsOf(p.tomb.u)}. Beat them now and it pays you ${R.lootOf(G, p)} gold.</small></span></p>`).join('')}</div>` : '';
  if (me.tomb) {
    const {u, left} = me.tomb, d = byId[u.cid];
    return `<div class="market tomb"><h2>Sealed</h2><p>${esc(d.name)} misses ${fightsLeft(left)}, then comes back at ${'★'.repeat(u.star + 1)}.</p>
      <div class="your-mat">${face(u, starsOf(u))}<b>${esc(d.name)}</b></div>
      <p class="risk">Lose to a rival before then and they break in. ${esc(d.name)} comes back as it was, and they leave with ${R.lootOf(G, me)} gold.</p>
      ${next}${row(`${R.wet(G) ? `<button class="btn" data-dig>Dig it up again</button>` : ''}<button class="btn pri" data-done>Leave it be</button>`)}</div>`;
  }
  const all = buriable(G).sort((a, b) => byId[b.cid].cost - byId[a.cid].cost || b.star - a.star), u = all.find(x => x.uid === picked), full = me.bench.length >= R.BENCH && !all.length;
  return `<div class="market tomb"><h2>Your tomb is empty</h2><p>${all.length ? `Whoever goes in misses ${ORDINAL[R.tombFights(G)]} ${R.tombFights(G) === 1 ? 'fight and comes back a star higher. Lose that fight, and they break in.' : 'fights and comes back a star higher. If you lose to a rival before that, they break in.'}${R.inHorizon(G) ? ' The Heir gets a double.' : ''}` : full ? 'Your bench is full. Leave whoever you bury a place to come back to.' : 'You have nobody who could go in. Three stars, dragons and your own champion are excused.'}</p>
    <div class="stall">${all.map(x => { const d = byId[x.cid]; return `<button class="mat-of${x === u ? ' on' : ''}" data-body="${x.uid}" aria-pressed="${x === u}" aria-label="${esc(d.name)}, ${x.star} star">${face(x, starsOf(x))}<b>${esc(d.name)}</b><small>${me.board.includes(x) ? 'Fighting' : 'Reserve'}</small></button>`; }).join('')}</div>
    ${u ? `<p class="risk">${esc(byId[u.cid].name)} would come back at ${'★'.repeat(u.star + 1)}. A robber would get ${R.sellValue(G, u)} gold.</p>` : ''}
    ${next}${row(`${all.length ? `<button class="btn pri" data-seal${u ? '' : ' disabled'}>${u ? 'Seal the door' : 'Choose somebody'}</button>` : ''}<button class="btn${all.length ? '' : ' pri'}" data-done>${all.length ? 'Leave it empty' : 'Close'}</button>`)}</div>`;
}
