// What a boss match shows (rules in boss.js, the floor's marks in js/boss-marks.js): its three bars across the top, the order
// its attacks come in, and what a meeting settled. view.js calls these; none of them knows about any other mode.
import * as R from './rules.js';
import * as Boss from './boss.js';
import {byId} from '../../../js/data.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
export const nameOf = G => byId[Boss.bossOf(G).cid].name;
export const meeting = G => !!G?.boss && !G.over && R.roundAt(G).kind === 'boss';
const badge = m => `<em${m.light ? ' class="light"' : ''}>${m.n}</em>`; // gold: the squares that carry it are safe
const placed = G => R.you(G).board.map(u => ({c: u.c, r: u.r}));
export const plan = G => Boss.attacks(G, placed(G));

// the giant on its seat while you shop, for the 3D floor's list of figures
export const seated = G => meeting(G) ? [{key: 'boss', cid: Boss.bossOf(G).cid, star: 3, side: 'B', zone: 'board', ...Boss.SEAT, big: Boss.BIG}] : [];
export const floor = G => meeting(G) ? {plan: plan(G), taken: placed(G), dark: !!Boss.bossOf(G).dark} : null;
// everything it may bring, so the models are ready before they are needed
export const cast = G => { const b = Boss.bossOf(G); return [{cid: b.cid, star: 3}, ...[...new Set(b.phases.flatMap(p => p.brood || []))].map(cid => ({cid, star: 1}))]; };
export const caption = G => { const b = Boss.bossOf(G); return b.dark ? `Next: ${nameOf(G)}. Gold squares are safe` : `Next: ${nameOf(G)}. Red squares are struck`; };

// one line an attack: its number, its name, what it does, and how many of yours it would catch where they stand now
export function attackList(G) {
  const army = placed(G);
  return plan(G).map(m => { const n = army.filter(u => Boss.struck(m, u)).length;
    return `<li class="${m.light ? 'light' : ''}"><b>${m.n}</b><span><strong>${esc(m.name)}</strong> ${esc(m.txt)}</span><em class="${n ? 'hit' : ''}">${n ? `catches ${n}` : 'catches no one'}</em></li>`; }).join('');
}
export function sheet(G) {
  const b = Boss.bossOf(G), P = Boss.phaseOf(G), last = G.boss.phase === b.phases.length - 1;
  return `<h2>${esc(nameOf(G))} · ${esc(P.name)}</h2><p>${esc(P.line)}</p><ol class="boss-attacks">${attackList(G)}</ol>
    <p class="fine">They land every ${P.gap} seconds, in this order, over and over. Creatures don’t dodge: where they stand is the dodge. Those who fight up close walk to the row in front of it, so mind which column they start in.</p>
    <p class="fine">Its wounds stay between fights. ${last ? 'This is its last bar.' : 'Break this bar and it changes.'} If your team falls first, you lose health.</p><div class="row"><button class="btn pri" data-done>Got it</button></div>`;
}

// ------------------------------------------------------------------ the bar across the top
let el = null, drawn = '';
export function draw(G) {
  if (!G?.boss || G.over) { if (el) el.hidden = true; document.body.classList.remove('boss-match'); return; }
  if (!el) { el = document.createElement('button'); el.type = 'button'; el.id = 'boss'; document.body.append(el); }
  document.body.classList.add('boss-match');
  const b = Boss.bossOf(G), P = Boss.phaseOf(G), html = `<span class="boss-name"><b>${esc(nameOf(G))}</b><i>${esc(P.name)}</i></span><span class="boss-bars">${G.boss.bars.map((n, i) => `<u style="flex:${n}"><s></s></u>`).join('')}</span><span class="boss-next"></span>`;
  el.hidden = false; el.dataset.boss = b.id; if (drawn !== html) { el.innerHTML = drawn = html; el.shown = []; }
  el.setAttribute('aria-label', `${nameOf(G)}, ${P.name}: ${Boss.health(G)}% health left. Its attacks`);
  requestAnimationFrame(place); bars(G, G.boss.left); // next frame: the tray is drawn after this
  next(meeting(G) ? '<small>Attacks</small>' + plan(G).map(m => `${badge(m)} <span>${esc(m.name)}</span>`).join(' ') : R.roundAt(G).kind === 'carousel' ? 'It rests. So does the carousel, eventually.' : `It arrives in ${3 - G.round} ${G.round === 2 ? 'round' : 'rounds'}`);
}
// Under whatever the header and the tools take up at this size; in a fight, when those are gone, boss.css puts it at the top.
function place() {
  const all = [...document.querySelectorAll('#strip,#tray,#tools,#stats,.quick-items')].map(e => e.getBoundingClientRect()).filter(r => r.height && r.top < innerHeight / 2 && r.right > innerWidth * .4 && r.left < innerWidth * .6 && r.width < innerWidth);
  const top = Math.round(Math.max(56, ...all.map(r => r.bottom)) + 6) + 'px'; if (el.top !== top) el.style.setProperty('--under', el.top = top);
}
addEventListener('resize', () => { if (el && !el.hidden) requestAnimationFrame(place); });
function bars(G, left) {
  [...el.querySelectorAll('s')].forEach((s, i) => { const k = i < G.boss.phase ? 0 : i > G.boss.phase ? 1 : Math.max(0, left / G.boss.bars[i]), t = 'scaleX(' + k.toFixed(3) + ')'; if (el.shown[i] !== t) s.style.transform = el.shown[i] = t; });
}
const next = html => { const n = el.querySelector('.boss-next'); if (n.last !== html) n.innerHTML = n.last = html; };
export const onTap = fn => addEventListener('click', e => { if (e.target.closest?.('#boss')) fn(); });

// ------------------------------------------------------------------ while a meeting is fought
// ev: this frame's events. marks: the floor (js/boss-marks.js), or null on the flat floor.
export function follow(G, B, ev, marks, act) {
  if (!B.boss || !el) return;
  const b = Boss.bossOf(G), plan = B.boss.plan, u = B.units.find(u => u.uid === B.boss.uid);
  const show = i => { marks?.set(plan, B.units.filter(v => v.alive && !v.big), !!b.dark, i); next(`Next: ${badge(plan[i])} ${esc(plan[i].name)}`); };
  bars(G, u.hp);
  if (!B.boss.shown) { B.boss.shown = true; marks?.clear(); show(0); }
  for (const e of ev) {
    if (e.t === 'omen') { marks?.warn(e.i, e.lag); act.warn(plan[e.i]); el.classList.add('coming'); next(`${badge(plan[e.i])} <strong>${esc(plan[e.i].name)}!</strong>`); }
    else if (e.t === 'smite') { show((e.i + 1) % plan.length); marks?.hit(e.i, b.color); el.classList.remove('coming'); act.hit(plan[e.i], e.hits.length); }
    else if (['move', 'hop', 'jump', 'die', 'push', 'shove', 'pulled'].includes(e.t)) marks?.occupy(B.units.filter(v => v.alive && !v.big));
  }
  if (B.over) { marks?.clear(); marks?.visible(false); el.classList.remove('coming'); }
}

// ------------------------------------------------------------------ in words
export function told(G, res) {
  const x = res.boss, name = nameOf(G);
  if (x.slain) return `${name} is dead`;
  if (x.broke) return `You break the bar. ${name} sinks away with ${Boss.health(G)}% left`;
  return `You take ${x.took || 'less than 1'}% off ${name}` + (x.caught ? ` · its attacks caught ${x.caught}` : '');
}
export function ending(G, trial, kept) {
  const b = Boss.bossOf(G), name = nameOf(G);
  if (G.over.won) return {title: `${name} is dead`, record: `${G.boss.met} meetings, ${R.you(G).hp} health to spare. ` + (trial ? 'A trial match: nothing is saved.' : kept ? 'Saved on the map.' : 'This was not saved on this device.')};
  const caught = (G.history || []).reduce((n, h) => n + (h.caught || 0), 0);
  return {title: `${name} had ${Boss.health(G)}% left`, record: (caught > 6 ? `Its marked attacks caught your creatures ${caught} times. Every one of those squares was drawn on the floor first.` : 'You read the floor well. A stronger team gets there: level up sooner and finish your three-of-a-kinds.') + ' It will wait for you.'};
}
