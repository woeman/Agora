// The philosophers' cards: each one painted from head to foot, with what they do for you in one large number (Will, Dec 25).
// And the plaque that keeps their score while a fight runs.
import * as L from './layers.js';
import {ledger, playAlone, verdict} from './counsel-ledger.js';
import {reducedMotion} from '../../../js/display.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
export const paintingOf = id => `../../art/counsel/${id}.webp`;
const art = (c, eager) => `<img src="${paintingOf(c.id)}" width="720" height="1080" alt="${esc(c.name)}, full length" ${eager ? '' : 'loading="lazy" '}decoding="async">`;
const number = ([n, what]) => `<strong>${esc(n)}</strong><small>${esc(what)}</small>`;

// One large card. fits: your board already earns the greater boon.
export function counselCard(id, fits) {
  const c = L.COUNSEL_BY[id];
  return `<article class="sage${fits ? ' fits' : ''}"><div class="sage-art">${art(c, true)}</div>
    <div class="sage-words"><h3>${esc(c.name)}</h3><i>${esc(c.school)}</i>
      <div class="sage-gift">${number(fits ? c.greater : c.gift)}</div>
      <p>${esc(c.base)}</p><p class="sage-more">${fits ? '✦ Your board fits now. ' : ''}${esc(c.big)}</p></div>
    <button type="button" class="btn pri" data-i="${id}">Invite ${esc(c.name)}</button></article>`;
}
export const counselHall = (title, ids, fits, later) => `<div class="sages"><header><h2>${esc(title)}</h2>${later ? '<button type="button" data-later>See the board first</button>' : ''}</header>
  <div class="sage-row">${ids.map(id => counselCard(id, fits(id))).join('')}</div></div>`;
// The small full-length cards on the planning board
export const counselMini = (id, on) => `<button type="button" data-preview="${id}" title="${esc(L.COUNSEL_BY[id].name)}" aria-label="Preview ${esc(L.COUNSEL_BY[id].name)}" aria-pressed="${on}">${art(L.COUNSEL_BY[id], true)}</button>`;

// ------------------------------------------------------------------ in a fight
// It opens on the whole painting while the two sides look at each other, then settles into a small card that counts what
// your counsel has done so far. When the fight ends, it says how the same fight goes without them.
const fmt = n => n.toLocaleString('en');
let openNow = null;
export function openPlaque(F, {mine, theirs, foe, quick, moment}) {
  openNow?.();
  const root = document.createElement('div'); root.id = 'counsel3'; root.setAttribute('aria-live', 'off');
  const lead = L.COUNSEL_BY[mine.at(-1)], rival = theirs && L.COUNSEL_BY[theirs], still = reducedMotion();
  const card = (ids, side) => ids.length ? `<div class="deed ${side}">${art(L.COUNSEL_BY[ids[0]], true)}<ul>${ids.map(id => `<li data-id="${id}"><span>${esc(L.COUNSEL_BY[id].name)}</span><b></b><small></small><em></em></li>`).join('')}</ul><p hidden></p></div>` : '';
  const fits = lead && mine.fits?.has(lead.id);
  root.innerHTML = (lead && !quick ? `<div class="entrance">${art(lead, true)}<div><h3>${esc(lead.name)}</h3><div class="sage-gift">${number(fits ? lead.greater : lead.gift)}</div></div></div>` : '')
    + card([...mine].reverse(), 'ours') + (rival ? card([rival.id], 'theirs') : '');
  document.body.appendChild(root);
  if (still) root.classList.add('still');
  const entrance = root.querySelector('.entrance'); if (entrance) setTimeout(() => entrance.remove(), 2150);
  const seen = new Map(), lines = new Map([...root.querySelectorAll('.deed')].flatMap(d => [...d.querySelectorAll('li')].map(li => [d.className + li.dataset.id, li])));
  const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  let told = 0;
  function draw(side, ids, cls) {
    for (const {id, n, what, more} of ledger(F.B, side, ids)) {
      const li = lines.get('deed ' + cls + id); if (!li) continue;
      const b = li.querySelector('b'), was = seen.get(cls + id) || 0;
      write(b, fmt(n)); write(li.querySelector('small'), what); write(li.querySelector('em'), more);
      if (n > was) {
        seen.set(cls + id, n);
        if (!still && was !== n) { b.classList.remove('up'); void b.offsetWidth; b.classList.add('up'); }
        if (cls === 'ours' && id === lead.id && F.B.t > .5 && performance.now() - told > 4500) { told = performance.now(); moment?.(); }
      }
    }
  }
  const update = () => { draw('A', mine, 'ours'); if (rival) draw('B', [rival.id], 'theirs'); };
  const tick = () => { if (!F.B.over) playAlone(F); update(); };
  for (const [key, li] of lines) if (!ledger(F.B, key.includes('ours') ? 'A' : 'B', [li.dataset.id]).length) { const c = L.COUNSEL_BY[li.dataset.id]; li.querySelector('b').textContent = c.gift[0]; li.querySelector('small').textContent = c.gift[1]; }
  update(); const timer = setInterval(tick, 200);
  let gone = false, account = null;
  function stop() { if (gone) return; gone = true; clearInterval(timer); root.remove(); if (openNow === stop) openNow = null; }
  openNow = stop;
  return {stop,
    // the fight is over: the last count, and the verdict. Returns what the round's report keeps.
    end() {
      if (account) return account;
      clearInterval(timer); update();
      const says = lead ? verdict(F, mine.map(id => L.COUNSEL_BY[id].name)) : '';
      const p = root.querySelector('.ours p'); if (p && says) { p.textContent = says; p.hidden = false; }
      root.classList.add('over'); setTimeout(() => root.classList.add('leaving'), 5200); setTimeout(stop, 5700);
      return account = {says, deeds: ledger(F.B, 'A', mine)};
    }};
}
// The same account in the battle report
export function counselReport(r) {
  if (!r.counsel?.deeds.length) return '';
  return `<section class="ledger counsel-story">${r.counsel.deeds.map(d => `<div class="deed-line"><img src="${paintingOf(d.id)}" alt="" loading="lazy"><span><b>${esc(L.COUNSEL_BY[d.id].name)}</b> ${fmt(d.n)} ${esc(d.what)}${d.more ? ` · ${esc(d.more)}` : ''}</span></div>`).join('')}${r.counsel.says ? `<p>${esc(r.counsel.says)}</p>` : ''}</section>`;
}
