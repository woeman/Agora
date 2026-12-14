import {byId} from './data.js';
import {portrait} from '../modes/js/portraits.js';

// Observers only. Never sort the simulation array or consume combat RNG.
// A summon contributes to its own summoner, even with two Nasnas on a side.
const stats = {dealt:'Damage', dps:'DPS', taken:'Taken', blocked:'Blocked', healed:'Healing', shielded:'Shields'};
const totals=['dealt','taken','blocked','healed','shielded','basicDamage','powerDamage','otherDamage','casts','finishes'];
export function fightRows(B, side = 'A', stat = 'dealt') {
  const rows = new Map();
  for (const u of B.units) if (u.side === side && !u.clone) {
    rows.set(u.uid, {uid:u.uid, cid:u.cid, star:u.star, alive:!!u.alive,
      fellAt:u.fellAt, dealt:0, taken:0, blocked:0, healed:0, shielded:0,
      basicDamage:0,powerDamage:0,otherDamage:0,casts:0,finishes:0});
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

let closeLast;
export function startMeter(B, {base, compact = false, you = 'You', foe = 'Rival'} = {}) {
  closeLast?.();
  const panel = document.createElement('aside');
  panel.className = 'meter';
  panel.setAttribute('aria-label', 'Battle statistics');
  panel.innerHTML = '<button type="button" class="meter-head" aria-controls="fight-numbers"><i aria-hidden="true"></i><span></span><strong></strong><b aria-hidden="true">⌃</b></button>' +
    '<div id="fight-numbers"><div class="meter-tools"><button type="button"></button><button type="button"></button>' +
    '<select aria-label="Measure">' + Object.entries(stats).map(([key,name]) => '<option value="'+key+'">'+name+'</option>').join('') +
    '</select></div><ol aria-label="Ranked creatures"></ol><footer></footer></div>';
  const find = sel => panel.querySelector(sel);
  const head = find('.meter-head'), list = find('ol'), select = find('select'), body = find('#fight-numbers');
  const sides = [...panel.querySelectorAll('.meter-tools button')], nodes = new Map();
  const label = find('.meter-head span'), value = find('strong'), note = find('footer');
  let side = 'A', key = 'dealt', open = !compact && matchMedia('(min-aspect-ratio: 3/2) and (min-width: 1100px)').matches;
  const names = {A:you, B:foe};
  const format = new Intl.NumberFormat('en');
  function update() {
    const rows = fightRows(B, side, key), max = Math.max(1,rows[0]?.[key] || 0);
    const total = rows.reduce((s,u) => s + u[key],0);
    label.textContent = names[side] + ' · ' + stats[key];
    value.textContent = format.format(total);
    if (!open) return;
    note.textContent = key === 'dps' ? 'Damage per second of battle' :
      rows.some(u=>!u.alive) ? 'Fallen creatures keep their totals' : 'Bars relative to the leader';
    rows.forEach((u,i) => {
      let el = nodes.get(u.uid);
      if (!el) {
        el = document.createElement('li');
        const d = byId[u.cid];
        el.innerHTML = '<div class="meter-art">' + portrait(d, base, u.star) + '</div><span>' + d.name +
          ' <small>' + '★'.repeat(u.star) + '</small></span><b></b><i><em></em></i>';
        nodes.set(u.uid,el);
      }
      el.classList.toggle('fallen',!u.alive);
      el.querySelector('b').textContent = format.format(u[key]);
      el.querySelector('em').style.transform = 'scaleX('+u[key]/max+')';
      if (list.children[i] !== el) list.insertBefore(el, list.children[i] || null);
    });
  }
  sides.forEach((btn,i) => {
    const s = i ? 'B' : 'A';
    btn.textContent = names[s]; btn.title = names[s];
    btn.setAttribute('aria-pressed',String(s === side));
    btn.onclick = () => {
      if (side === s) return;
      side = s; list.replaceChildren(); panel.classList.toggle('enemy', i===1);
      sides.forEach(b=>b.setAttribute('aria-pressed',String(b===btn))); update();
    };
  });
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
