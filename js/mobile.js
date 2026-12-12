'use strict';
// =====================================================================
// MOBILE — the touch presentation layer for phones (portrait and landscape)
// and tablets. The engine, the rules and the desktop interface are shared;
// this file adds what a phone needs instead of a shrunken desktop:
//   · a phase flow: Motion → Recruit → Position → Debate → Verdict
//   · a top bar + motion strip, a bottom dock, and bottom sheets (portrait)
//     or a side rail and side sheets (landscape) for the crowd, the schools and the motion
//   · a contextual unit bar for the selected champion: Inspect, move, hold-to-sell
//   · long-press on a crowd card opens the Folio; a tap buys
//   · a camera fit that gives the battlefield the whole screen during a debate
// Active when body.mob (phone) or body.tab (tablet); desktop is untouched.
// =====================================================================
const MOB = {sheet: 'shop', on: false, lpFired: false};
const PHONE_SHOP = [[-3.55, 0, .35 - FLOORZ], [3.55, 0, .35 - FLOORZ], [-3.95, -.6, FLOORZ + 1.05], [3.95, -.6, FLOORZ + 1.05], [-3, 1.25, -HALF], [3, 1.25, -HALF]];
const PHONE_BATTLE = [[-3.55, 0, .3 - FLOORZ], [3.55, 0, .3 - FLOORZ], [-3.65, 0, FLOORZ - .45], [3.65, 0, FLOORZ - .45], [-3, 1.45, -HALF], [3, 1.45, -HALF]];
const mobOn = () => PF.form !== 'desktop';
const phone = () => PF.form === 'phone';
function mobInit() {
  const add = (html) => { const t = document.createElement('div'); t.innerHTML = html.trim(); const el = t.firstChild; document.body.appendChild(el); return el; };
  add(`<div id="mstrip" role="button" tabindex="0" aria-label="The motion"><span class="ph"></span><span class="mq"></span><span class="ms"></span></div>`);
  add(`<nav id="dock" aria-label="Actions">
    <button type="button" data-s="traits"><i>✶</i><span>Schools</span></button>
    <button type="button" data-s="side"><i>⚖</i><span>Motion</span></button>
    <button type="button" data-s="shop" class="rec"><i>◈</i><span>Recruit</span></button>
    <button type="button" class="go" id="dGo"><i>▶</i><span>Debate</span></button></nav>`);
  add(`<div id="ubar" class="pan" aria-live="polite"></div>`);
  add(`<div id="mscrim"></div>`);
  for (const b of document.querySelectorAll('#dock [data-s]')) b.onclick = () => { unlock(); hapt('tick'); mobSheet(MOB.sheet === b.dataset.s ? null : b.dataset.s); };
  $('dGo').onclick = () => { unlock(); hapt('tick'); mobSheet(null); fight(); };
  $('mstrip').onclick = () => { if (S.mode === 'shop' || S.mode === 'intro') mobSheet(MOB.sheet === 'side' ? null : 'side'); };
  $('mscrim').onclick = () => mobSheet(phone() && !PF.land ? 'shop' : null);
  // a handle on each sheet: tap to close, swipe down to close
  for (const id of ['shop', 'traits', 'side']) { const el = $(id); const h = document.createElement('div'); h.className = 'grab'; h.innerHTML = '<i></i>'; el.prepend(h);
    let y0 = null; h.addEventListener('pointerdown', e => { y0 = e.clientY; h.setPointerCapture(e.pointerId); });
    h.addEventListener('pointerup', e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; if (dy > 30 || Math.abs(dy) < 6) mobSheet(null); });
    h.addEventListener('pointercancel', () => { y0 = null; }); }
  // long-press on a crowd card → Folio (and swallow the click so nothing is bought)
  const cards = $('cards'); let lp = null, sx = 0, sy = 0;
  cards.addEventListener('pointerdown', e => { const b = e.target.closest('.card'); if (!b || b.disabled || e.pointerType === 'mouse') return; MOB.lpFired = false; sx = e.clientX; sy = e.clientY;
    const i = [...cards.children].indexOf(b); clearTimeout(lp); lp = setTimeout(() => { const id = S.shop[i]; if (id) { MOB.lpFired = true; hapt('tick'); openFolio(id, 1); } }, 480); });
  cards.addEventListener('pointermove', e => { if (lp && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { clearTimeout(lp); lp = null; } });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) cards.addEventListener(ev, () => { clearTimeout(lp); lp = null; });
  cards.addEventListener('click', e => { if (MOB.lpFired) { e.stopPropagation(); e.preventDefault(); MOB.lpFired = false; } }, true);
  cards.addEventListener('contextmenu', e => { if (PF.touch) e.preventDefault(); });
  $('bResume').onclick = () => { unlock(); pfUnpause(); };
  MOB.on = true; mobMode();
}
// open one sheet (or none). On a portrait phone the crowd sheet is the resting state while recruiting.
function mobSheet(s) {
  MOB.sheet = s; const b = document.body;
  for (const k of ['shop', 'traits', 'side']) b.classList.toggle('sh-' + k, s === k);
  for (const x of document.querySelectorAll('#dock [data-s]')) x.classList.toggle('on', x.dataset.s === s);
  b.classList.toggle('sh-any', !!s); $('mscrim').classList.toggle('show', !!s && s !== 'shop');
  if (s) { S.sel = null; mobUnitBar(null); }
  mobUI(); layoutView();
}
function mobBack() { // Android back button and Escape on touch: close the top-most thing
  if ($('folio').classList.contains('show')) { closeFolio(); return true; }
  if ($('settings').classList.contains('show')) { closeSettings(); return true; }
  if ($('codex').classList.contains('show')) { closeCodex(); return true; }
  if (S.sel) { S.sel = null; mobUnitBar(null); return true; }
  if (MOB.sheet && MOB.sheet !== 'shop') { mobSheet('shop'); return true; }
  return false;
}
function mobMode() {
  if (!MOB.on) return; const m = S.mode;
  if (m === 'intro' && !MOB.sheet) MOB.sheet = 'shop';
  if (m === 'battle' || m === 'result' || m === 'final' || m === 'title') { for (const k of ['shop', 'traits', 'side']) document.body.classList.remove('sh-' + k); document.body.classList.remove('sh-any'); $('mscrim').classList.remove('show'); mobUnitBar(null); }
  else if (MOB.sheet) document.body.classList.add('sh-' + MOB.sheet, 'sh-any');
  if (m !== 'battle') pfUnpause();
}
const PHASES = {intro: 'Motion', shop: 'Recruit', battle: 'Debate', result: 'Verdict', final: 'Verdict'};
function mobUI() {
  if (!MOB.on || !mobOn()) return; const m = motion(); if (!m) return;
  const planning = S.mode === 'shop' || S.mode === 'intro';
  const ph = S.mode === 'shop' && MOB.sheet !== 'shop' ? 'Position' : PHASES[S.mode] || '';
  $('mstrip').querySelector('.ph').textContent = ph;
  $('mstrip').querySelector(".mq").textContent = `${rn(S.round)} · ${m.q}`;
  $('mstrip').querySelector('.ms').innerHTML = `<b class="${S.side === 'A' ? 'aye' : 'no'}">${sideName(S.side)}</b>`;
  const lim = floorLimit(), n = onBoard().length, act = Object.values(teamTiers(B.units.filter(u => u.team === 0 && !u.bench)).tiers).filter(x => x > 0).length;
  const dk = $('dock'); dk.querySelector('[data-s=traits] span').textContent = act ? `Schools · ${act}` : 'Schools';
  dk.querySelector('[data-s=shop] span').innerHTML = `Recruit <b>${S.gold}</b>`;
  dk.querySelector('#dGo span').textContent = `Debate · ${n}/${lim}`; $('dGo').disabled = !planning || !S.army.length;
  if (S.sel && planning) mobUnitBar(S.sel);
}
// the selected champion, with what you can do to them
function mobUnitBar(u) {
  const el = $('ubar'); if (!el) return; document.body.classList.toggle('ub', !!u);
  if (!u) { el.classList.remove('show'); el.innerHTML = ''; return; }
  const d = u.d || CHM[u.id], F = FACTIONS[d.f], star = u.star || 1, own = u.team === 0 && u.ref && (S.mode === 'shop' || S.mode === 'intro');
  const st = motion() && motion().st[d.id], val = d.c * 3 ** (star - 1), ep = epithet(d.id, star);
  el.style.setProperty('--fc', F.col);
  el.innerHTML = `<img src="${portraitURL(d.id)}" alt=""><div class="ui"><div class="un">${esc(d.short)} <span class="st">${'★'.repeat(star)}</span></div>
    <div class="us">${esc(stageOf(star).n)}${ep ? ' · ' + esc(ep) : ''}</div>
    <div class="us">${traitTags(d, 13, true)}${st ? ` · <b class="${st[0] === 'A' ? 'aye' : 'no'}">${sideName(st[0])}</b>` : ''}</div>
    <div class="us ab"><b>${esc(d.ab)}</b>${typeof fnPips === 'function' ? fnPips(u.items || (u.ref && u.ref.items)) : ''}</div></div>
    <div class="ua"><button type="button" class="uIns">Inspect</button>
    ${own ? `<button type="button" class="uMv">${u.ref.loc === 'board' ? 'To bench' : 'To floor'}</button><button type="button" class="uSell"><span class="fill"></span><span class="lbl">Hold to sell · ${val}</span></button>` : ''}
    <button type="button" class="uX" aria-label="Deselect">✕</button></div>`;
  el.classList.add('show');
  el.querySelector('.uIns').onclick = () => openFolio(d.id, star);
  el.querySelector('.uX').onclick = () => { S.sel = null; mobUnitBar(null); };
  const mv = el.querySelector('.uMv'); if (mv) mv.onclick = () => { const a = u.ref;
    if (a.loc === 'board') { const c = freeBench(); if (c < 0) { toast('Bench full. Even the waiting room has a waiting list.'); hapt('wrong'); return; } moveArmy(a, 'bench', c, 0); }
    else { const spot = freeCell(); if (!spot) { toast(`Only ${floorLimit()} may take the floor. Fire regulations.`); hapt('wrong'); return; } moveArmy(a, 'board', spot.c, spot.r); }
    autoSide(); syncUnits(); S.sel = B.units.find(x => x.ref === a) || null; ui(); saveRun(); mobUnitBar(S.sel); };
  const sb = el.querySelector('.uSell'); if (sb) holdButton(sb, 700, () => { const a = u.ref; S.sel = null; mobUnitBar(null); sellArmy(a); }, () => toast('Hold the button to sell.'));
}
function freeCell() { if (onBoard().length >= floorLimit()) return null; const used = new Set(S.army.filter(a => a.loc === 'board').map(a => a.c + ',' + a.r));
  for (const r of [OWN_ROWS[1], OWN_ROWS[0], ...OWN_ROWS.slice(2)]) for (const c of COL_ORDER) if (!used.has(c + ',' + r)) return {c, r}; return null; }
// press and hold to confirm; releasing early cancels
function holdButton(b, ms, done, early) {
  let t0 = 0, raf = 0; const fill = b.querySelector('.fill');
  const stop = (fin) => { cancelAnimationFrame(raf); if (fill) fill.style.transform = 'scaleX(0)'; if (!fin && t0 && performance.now() - t0 < 140 && early) early(); t0 = 0; };
  const tick = () => { const k = Math.min(1, (performance.now() - t0) / ms); if (fill) fill.style.transform = `scaleX(${k})`; if (k >= 1) { stop(true); hapt('sell'); done(); return; } raf = requestAnimationFrame(tick); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); t0 = performance.now(); hapt('tick'); raf = requestAnimationFrame(tick); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { if (t0) stop(false); });
  b.addEventListener('contextmenu', e => e.preventDefault());
}
// camera framing for touch layouts: the board fills what the bars and sheets leave
function mobLayout() {
  const W = R.W, H = R.H, top = ($('top').getBoundingClientRect().bottom || 50) + (S.mode === 'battle' || S.mode === 'result' ? 30 : $('mstrip').offsetHeight + 4);
  const battle = S.mode === 'battle' || S.mode === 'result';
  let L = 4, Rr = W - 4, T = top, Bt = H - 6;
  if (PF.land && phone()) { if (!battle) { Rr = W - ($('dock').offsetWidth || 72) - 6; if (MOB.sheet && $(MOB.sheet)) Rr -= $(MOB.sheet).offsetWidth; } Bt = H - (battle ? 40 : 4); }
  else if (phone()) { if (battle) Bt = H - 74; else { const dk = $('dock').getBoundingClientRect(); Bt = dk.top - 4; const sh = MOB.sheet && $(MOB.sheet); if (sh && MOB.sheet === 'shop') Bt = sh.getBoundingClientRect().top - 2; if (S.sel) Bt = Math.min(Bt, $('ubar').getBoundingClientRect().top - 2 || Bt); } }
  else { // tablet: the desktop panels stay, but the crowd and the unit bar sit at the bottom
    if (!battle) { Bt = $('shop').getBoundingClientRect().top - 6; } else Bt = H - 90; }
  // phones crop the decorative border and, in a debate, the bench: the champions get the pixels
  const box = phone() ? (battle ? PHONE_BATTLE : PHONE_SHOP) : battle ? BATTLEBOX : SHOPBOX;
  return fitBox(box, {x: L, y: T, w: Math.max(100, Rr - L), h: Math.max(100, Bt - T)});
}
(function hook() {
  // wrap a few shared functions; on desktop they behave exactly as before
  const _lv = layoutView; layoutView = function (snap) { if (!MOB.on || !mobOn() || S.mode === 'title' || S.mode === 'final') return _lv(snap); R.tv = mobLayout(); if (snap) R.view = {...R.tv}; };
  const _si = showInfo; showInfo = function (u, soft) { if (MOB.on && PF.touch) { _si(null); if (!soft || !u) mobUnitBar(u && !soft ? u : (S.sel || null)); if (u && !soft && phone() && MOB.sheet === 'shop') { MOB.sheet = null; for (const k of ['shop', 'traits', 'side']) document.body.classList.remove('sh-' + k); document.body.classList.remove('sh-any'); mobUI(); } layoutView(); return; } return _si(u, soft); };
  const _sb = showBanner; showBanner = function (m) { _sb(m); if (!MOB.on || !mobOn()) return; const el = $('banner'), bi = el.querySelector('.bi'); clearTimeout(showBanner.h); // the motion is a phase of its own on touch: no auto-dismiss
    const go = bi.querySelector('.go'); if (go) go.textContent = 'Choose a side to begin recruiting';
    const row = document.createElement('div'); row.className = 'bsides';
    row.innerHTML = `<button type="button" class="aye">Argue Aye<small>${esc(m.aye)}</small></button><button type="button" class="no">Argue Nay<small>${esc(m.no)}</small></button>`;
    bi.appendChild(row); el.onclick = null;
    row.querySelector('.aye').onclick = e => { e.stopPropagation(); unlock(); setSide('A'); hideBanner(); mobSheet('shop'); hapt('tick'); };
    row.querySelector('.no').onclick = e => { e.stopPropagation(); unlock(); setSide('N'); hideBanner(); mobSheet('shop'); hapt('tick'); }; };
  const _ok = addEventListener; // Escape closes sheets on touch keyboards too
  addEventListener('keydown', e => { if (e.key === 'Escape' && MOB.on && PF.touch) mobBack(); });
})();
