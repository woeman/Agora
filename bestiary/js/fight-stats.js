import {byId} from './data.js';
import {portrait} from '../modes/js/portraits.js';

// Observers only. Never sort the simulation array or consume combat RNG.
// A summon contributes to its own summoner, even with two Nasnas on a side.
const stats = {dealt:'Damage', dps:'DPS', taken:'Taken', blocked:'Blocked', healed:'Healing', shielded:'Shields'};
const totals=['dealt','taken','blocked','healed','shielded','basicDamage','powerDamage','otherDamage','casts','finishes','drowned'];
export function fightRows(B, side = 'A', stat = 'dealt') {
  const rows = new Map();
  for (const u of B.units) if (u.side === side && !u.clone) {
    rows.set(u.uid, {uid:u.uid, cid:u.cid, star:u.star, alive:!!u.alive,
      fellAt:u.fellAt, dealt:0, taken:0, blocked:0, healed:0, shielded:0,
      basicDamage:0,powerDamage:0,otherDamage:0,casts:0,finishes:0,drowned:0});
  }
  for (const u of B.units) if (u.side === side) {
    const r = rows.get(u.originUid ?? u.uid);
    if (!r) continue;
    for (const key of totals) r[key] += u[key] || 0;
  }
  for (const r of rows.values()) {
    r.aid = Math.round(r.healed + r.shielded);
    r.dps = B.t > 0 ? Math.round(r.dealt / B.t) : 0;
    for (const key of Object.keys(stats)) r[key] = Math.round(r[key]);
  }
  return [...rows.values()].sort((a,b) => b[stat]-a[stat] || a.uid-b.uid);
}

// Both armies on one scale, so a bar on your side can be read against any bar on theirs.
// `share` is your part of the two totals, an even half until somebody scores.
export function compareSides(B, stat = 'dealt') {
  const mine = fightRows(B,'A',stat), theirs = fightRows(B,'B',stat);
  const sum = rows => rows.reduce((n,u) => n + u[stat],0);
  const a = sum(mine), b = sum(theirs);
  return {mine, theirs, a, b, share:a + b ? a / (a + b) : .5,
    max:Math.max(1, mine[0]?.[stat] || 0, theirs[0]?.[stat] || 0)};
}

let closeLast;
export function startMeter(B, {base, compact = false, you = 'You', foe = 'Rival'} = {}) {
  closeLast?.();
  const panel = document.createElement('aside');
  panel.className = 'meter';
  panel.setAttribute('aria-label', 'Battle statistics, your side against theirs');
  panel.innerHTML = '<button type="button" class="meter-head" aria-controls="fight-numbers">' +
    '<span class="meter-you"><small></small><strong></strong></span><span class="meter-what"><small></small><b aria-hidden="true">⌃</b></span>' +
    '<span class="meter-foe"><small></small><strong></strong></span><i class="meter-tug" aria-hidden="true"><em></em></i></button>' +
    '<div id="fight-numbers"><div class="meter-sides"><ol></ol><ol class="theirs"></ol></div>' +
    '<label class="meter-tools">Compare <select>' + Object.entries(stats).map(([key,name]) => '<option value="'+key+'">'+name+'</option>').join('') +
    '</select></label></div>';
  const find = sel => panel.querySelector(sel);
  const head = find('.meter-head'), select = find('select'), body = find('#fight-numbers');
  const measure = find('.meter-what small'), tug = find('.meter-tug em');
  const [mineList, theirList] = panel.querySelectorAll('ol'), [mineSum, theirSum] = panel.querySelectorAll('strong');
  const nodes = new Map(), format = new Intl.NumberFormat('en');
  let key = 'dealt', open = !compact && matchMedia('(min-aspect-ratio: 3/2) and (min-width: 1100px)').matches;
  find('.meter-you small').textContent = you; find('.meter-foe small').textContent = foe;
  mineList.setAttribute('aria-label', you + ', ranked'); theirList.setAttribute('aria-label', foe + ', ranked');
  // The page is only touched where a number has really moved.
  const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const stretch = (el, part) => { const t = 'scaleX('+part.toFixed(3)+')'; if (el.dataset.t !== t) { el.dataset.t = t; el.style.transform = t; } };
  function row(u) {
    const el = document.createElement('li'), d = byId[u.cid];
    el.title = d.name + ' ' + '★'.repeat(u.star);
    el.innerHTML = '<div class="meter-art">' + portrait(d, base, u.star) + '<small>' + '★'.repeat(u.star) + '</small></div><span>' + d.name +
      '</span><b></b><i><em></em></i>';
    const made = {el, value:el.querySelector('b'), bar:el.querySelector('em')};
    nodes.set(u.uid,made);
    return made;
  }
  function fill(list, rows, max) {
    rows.forEach((u,i) => {
      const n = nodes.get(u.uid) || row(u);
      n.el.classList.toggle('fallen',!u.alive);
      write(n.value, format.format(u[key]));
      stretch(n.bar, u[key]/max);
      if (list.children[i] !== n.el) list.insertBefore(n.el, list.children[i] || null);
    });
  }
  function update() {
    const now = compareSides(B, key);
    write(measure, stats[key]);
    write(mineSum, format.format(now.a)); write(theirSum, format.format(now.b));
    stretch(tug, now.share);
    if (!open) return;
    fill(mineList, now.mine, now.max); fill(theirList, now.theirs, now.max);
  }
  select.onchange = () => { key = select.value; update(); };
  function expand(on) {
    open = on; body.hidden = !on; head.setAttribute('aria-expanded',String(on)); update();
  }
  head.onclick = () => expand(!open);
  panel.onkeydown = e => {
    if (e.key === 'Escape' && open) { expand(false); head.focus(); }
    e.stopPropagation();
  };
  document.body.appendChild(panel);
  expand(open);
  const timer = setInterval(update,125);
  function stop() { clearInterval(timer); panel.remove(); if (closeLast === stop) closeLast = null; }
  closeLast = stop;
  return stop;
}
