// The Salt Road's mats (rules.js, "the silent trade"): what each step of the trade looks like. view.js shows it and
// carries the answers back. Nobody on this screen says anything; the captions do what they can.
import {byId, REALMS} from '../../../js/data.js';
import {STAR_COPIES} from '../../../js/pool.js';
import * as R from './rules.js';

// a heap of gold dust and nuggets, about as big as the sum. The same sum always makes the same heap.
export function heap(n) {
  const count = Math.min(26, Math.max(1, Math.round(n))), out = []; let left = count, row = Math.ceil((Math.sqrt(8 * count + 1) - 1) / 2), y = 0;
  while (left > 0 && row > 0) {
    const k = Math.min(row, left); left -= k;
    for (let i = 0; i < k; i++) {
      const j = (i * 37 + y * 53 + count * 11) % 10 / 10, x = 50 + (i - (k - 1) / 2) * 11 + (j - .5) * 4, yy = 50 - y * 7.4 + (j - .5) * 2, r = 5.4 + j * 1.7;
      out.push(`<ellipse cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" rx="${r.toFixed(1)}" ry="${(r * .74).toFixed(1)}" fill="url(#nugget)" transform="rotate(${Math.round(j * 50 - 25)} ${x.toFixed(1)} ${yy.toFixed(1)})"/>`);
    }
    row--; y++;
  }
  const top = Math.round(50 - y * 7.4 - 2);
  return `<svg class="heap" viewBox="0 ${top} 100 ${60 - top}" aria-hidden="true"><defs><radialGradient id="nugget" cx=".36" cy=".26" r=".85"><stop offset="0" stop-color="#fff1b8"/><stop offset=".32" stop-color="#e9b84a"/><stop offset=".75" stop-color="#8f5a14"/><stop offset="1" stop-color="#4a2a08"/></radialGradient></defs><ellipse cx="50" cy="54" rx="${Math.min(46, 14 + count * 1.8)}" ry="4.6" fill="#0007"/>${out.join('')}</svg>`;
}

const row = html => `<div class="row">${html}</div>`;
const others = n => n === 0 ? 'Nobody else is looking' : n === 1 ? 'One rival is looking' : `${n} rivals are looking`;

// draft: {i, gold}, the mat you are standing at and what you are about to put down
export function matScreen(G, q, draft, {esc, painting, starsOf, icon, itemName, itemTxt}) {
  const me = R.you(G), purse = R.spendable(G);
  const goods = (cid, star) => `<span class="goods"><span class="face">${painting(byId[cid])}</span>${star ? `<em>${star}</em>` : ''}</span>`;
  if (q.step === 'leave') {
    const all = [...me.board, ...me.bench].filter(R.canLeave);
    return `<div class="market"><h2>${esc(q.title)}</h2><p>${all.length ? 'Leave a creature on your mat. Each rival puts gold beside it, and you may still take it back.' : 'You have nothing you could leave on your mat.'}</p>
      <div class="stall">${all.map(u => { const d = byId[u.cid], n = all.filter(x => x.cid === u.cid && x.star === u.star).length; return `<button class="mat-of" data-leave="${u.uid}" aria-label="Leave ${esc(d.name)}, ${u.star} star, on the mat">${goods(u.cid, starsOf(u))}<b>${esc(d.name)}</b><small>${me.board.includes(u) ? 'Fighting' : 'Reserve'}${n > 1 ? ` · ${n} of ${STAR_COPIES[2]}` : ''}</small></button>`; }).join('')}</div>
      ${row(`<button class="btn pri" data-leave="none">Leave nothing</button>`)}</div>`;
  }
  if (q.step === 'offers') {
    const u = [...me.board, ...me.bench].find(x => x.uid === q.uid), d = byId[u.cid], top = Math.max(0, ...q.options.map(o => o.gold));
    return `<div class="market"><h2>Gold beside ${esc(d.name)}</h2><p>${q.options.length ? `Take one pile, and ${esc(d.name)} goes with whoever left it. The shop would give ${R.sellValue(G, u)}.` : 'They looked at it for some time, and left.'}</p>
      <div class="your-mat">${goods(u.cid, starsOf(u))}</div>
      <div class="piles">${q.options.map((o, i) => `<button class="pile${o.gold === top ? ' most' : ''}" data-pile="${i}" aria-label="Take ${o.gold} gold from ${esc(G.players[o.from].name)}">${heap(o.gold)}<b>${o.gold} gold</b><small>${esc(G.players[o.from].name)}</small>${o.third ? `<i>It would be their third</i>` : ''}</button>`).join('')}</div>
      ${row(`<button class="btn${q.options.length ? '' : ' pri'}" data-pile="keep">Take ${esc(d.name)} back</button>`)}</div>`;
  }
  const put = q.put, at = put ? put.i : draft.i, o = q.mats[at], low = put ? put.gold + 1 : 1, room = o && R.hasRoom(me, o.cid);
  const card = (x, i) => { const d = byId[x.cid], have = [...me.board, ...me.bench].filter(u => u.cid === x.cid && u.star === 1).length;
    return `<button class="mat-of theirs${i === at ? ' on' : ''}" data-mat="${i}"${put && i !== at ? ' disabled' : ''} aria-pressed="${i === at}">${goods(x.cid)}<b>${esc(d.name)}</b><small>${REALMS[d.realm].name}${have ? ` · you have ${have}` : ''}</small>${x.item ? `<span class="carries">${icon(x.item)}${esc(itemName(x.item))}</span>` : ''}<small>Usually ${x.usual} gold</small>${put && i === at ? `<span class="laid">${heap(put.gold)}</span>` : ''}</button>`; };
  return `<div class="market"><h2>${put ? 'They haven’t touched it' : 'Their mats'}</h2><p>${put ? `Your ${put.gold} gold isn’t enough for ${esc(byId[o.cid].name)}. Add to it once, or take it back.` : q.mats.length ? 'Put gold beside one. If it’s enough they take all of it, and you never learn how little would have done.' : 'The mats are empty today.'}</p>
    <div class="stall four">${q.mats.map(card).join('')}</div>
    ${o ? `<div class="bid"><p>${o.from == null ? 'The caravan’s mat' : esc(G.players[o.from].name) + '’s mat'}. ${others(o.eyes)}.${o.item ? ` ${esc(itemName(o.item))}: ${esc(itemTxt(o.item))}.` : ''}</p>
      ${!room ? '<p class="no">Your bench is full.</p>' : purse < low ? `<p class="no">You have ${purse} gold to spend.</p>` : `<div class="scale"><button class="btn" data-by="-1" aria-label="One gold less" ${draft.gold > low ? '' : 'disabled'}>−</button><span>${heap(draft.gold)}<b>${draft.gold} gold</b></span><button class="btn" data-by="1" aria-label="One gold more" ${draft.gold < purse ? '' : 'disabled'}>+</button></div>`}</div>` : ''}
    ${row(`${o && room && purse >= low ? `<button class="btn pri" data-put>${put ? `Make it ${draft.gold}` : 'Put it down'}</button>` : ''}<button class="btn${o && room && purse >= low ? '' : ' pri'}" data-pass>${put ? 'Take your gold back' : 'Walk on'}</button>`)}
    <p class="fine">You have ${purse} gold to spend.</p></div>`;
}
// where the stepper starts: the usual price, or two more than what they left lying there
export function firstBid(G, q, i) {
  const o = q.mats[i], purse = R.spendable(G); return !o ? 0 : Math.max(1, Math.min(purse, q.put ? Math.max(q.put.gold + 1, Math.min(o.usual + 1, q.put.gold + 2)) : o.usual));
}
