'use strict';
// =====================================================================
// FOOTNOTES on the page: the satchel of unworn footnotes beside the bench, the pick when one arrives,
// footnote pips on the floor, a thinker's suggested build, and the doctrines in the schools panel.
// Tap a footnote, then tap one of your thinkers to give it to them. Two components on one thinker combine.
// =====================================================================
const IT = {sel: -1, el: null};
const fnName = id => (itemDef(id) || {n: id}).n, fnIc = id => (itemDef(id) || {ic: '?'}).ic;
const fnRecipe = id => isComp(id) ? '' : id.split('+').map(c => COMPONENTS[c].ic).join(' + ');
function fnPips(items) { return items && items.length ? `<span class="fn-pips">${items.map(id => `<i title="${esc(fnName(id))}">${fnIc(id)}</i>`).join('')}</span>` : ''; }
function fnDrawPips(g, items, x, y, bh) { const s = Math.max(11, Math.round(bh * 2.4)); g.font = `${s}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; g.textAlign = 'left'; g.textBaseline = 'top';
  items.forEach((id, i) => { const px = x + i * (s + 3); g.fillStyle = 'rgba(6,5,8,.8)'; g.fillRect(px - 1, y - 1, s + 2, s + 2); g.fillStyle = isComp(id) ? 'rgba(255,255,255,.08)' : 'rgba(240,200,110,.18)'; g.fillRect(px, y, s, s); g.fillText(fnIc(id), px + 1, y + 1); }); }
// the info panel: what they wear, and what would suit them
function fnInfoHTML(u, d) {
  const worn = u.items || (u.ref && u.ref.items) || [];
  const want = itemsFor(d).slice(0, 3), pals = partnersOf(d.id, 3);
  return `<div class="fn-info">${worn.length ? `<div class="fn-worn">${worn.map(id => `<span class="fn-chip ${isComp(id) ? '' : 'full'}" title="${esc(itemStats(id))}">${fnIc(id)} ${esc(fnName(id))}</span>`).join('')}</div>` : ''}
    <div class="fn-sug"><b>Build</b> ${want.map(id => `<span title="${esc(fnName(id) + ': ' + itemStats(id))}">${fnIc(id)} <small>${fnRecipe(id)}</small></span>`).join(' ')}</div>
    ${pals.length ? `<div class="fn-sug"><b>Pairs with</b> ${pals.map(id => esc(CHM[id].short)).join(', ')}</div>` : ''}</div>`;
}
// the satchel
function fnRender() {
  const el = IT.el; if (!el || typeof S === 'undefined') return;
  const plan = S.mode === 'shop' || S.mode === 'intro', items = S.items || [];
  const show = plan && (items.length > 0 || IT.hint); el.classList.toggle('show', show); document.body.classList.toggle('fn-on', show);
  if (IT.sel >= items.length) IT.sel = -1;
  el.innerHTML = `<div class="fn-hd">Footnotes${IT.sel >= 0 ? ' <span>· tap a thinker</span>' : ''}</div><div class="fn-row">${items.map((id, i) => `<button type="button" class="fn-it ${isComp(id) ? '' : 'full'} ${i === IT.sel ? 'on' : ''}" data-i="${i}" title="${esc(fnName(id) + ': ' + itemStats(id))}">${fnIc(id)}</button>`).join('')}</div>${IT.sel >= 0 ? `<div class="fn-tip"><b>${esc(fnName(items[IT.sel]))}</b> ${esc(itemStats(items[IT.sel]))}${isComp(items[IT.sel]) ? '<br><small>Two on one thinker make a full footnote.</small>' : `<br><small>${esc(ITEMS[items[IT.sel]].txt)}</small>`}</div>` : ''}`;
  for (const b of el.querySelectorAll('.fn-it')) b.onclick = e => { e.stopPropagation(); const i = +b.dataset.i; IT.sel = IT.sel === i ? -1 : i; if (typeof sfx === 'function') sfx('place'); fnRender(); };
  fnPlace();
}
function fnPlace() { const el = IT.el; if (!el || !el.classList.contains('show')) return;
  const mob = document.body.classList.contains('mob'), sh = document.getElementById(mob ? 'dock' : 'shop'); const r = sh && sh.getBoundingClientRect();
  el.style.bottom = r && r.height ? Math.max(8, innerHeight - r.top + 8) + 'px' : ''; }
// a tap while a footnote is chosen: give it to the thinker under the finger (true = handled)
function fnTapUnit(u) {
  if (IT.sel < 0 || !(S.mode === 'shop' || S.mode === 'intro')) return false;
  const id = (S.items || [])[IT.sel]; if (!id) { IT.sel = -1; fnRender(); return false; }
  if (!u || u.team !== 0 || !u.ref) { IT.sel = -1; fnRender(); return true; }
  const a = u.ref; if (!slotsFree(a.items)) { toast(`${CHM[a.id].short} already has three footnotes.`); sfx('wrong'); return true; }
  const res = giveItem(a.items || (a.items = []), id); if (!res) { toast('No room.'); sfx('wrong'); return true; }
  a.items = res.slots; S.items.splice(IT.sel, 1); IT.sel = -1;
  if (res.made) { toast(`${ITEMS[res.made].ic} ${ITEMS[res.made].n}! ${ITEMS[res.made].txt}`); sfx('combine'); if (typeof hapt === 'function') hapt('upgrade'); }
  else { toast(`${CHM[a.id].short} now cites ${fnName(id)}.`); sfx('buy'); }
  syncUnits(); ui(); saveRun(); return true;
}
// a footnote arrives: choose one of three components
function fnMaybeOffer() { if (!S.iOffer || !S.iOffer.length || !(S.mode === 'shop' || S.mode === 'intro')) return; if ($('tenetPick') && $('tenetPick').classList.contains('show')) { setTimeout(fnMaybeOffer, 600); return; } fnShowPick(); }
function fnShowPick() {
  const box = $('itemPick').querySelector('.fpbox'), off = S.iOffer;
  box.innerHTML = `<h2>A footnote arrives</h2><p class="fpsub">Pick one. Two on one thinker combine into something worse for the other side.</p>
    <div class="tpgrid">${off.map((id, i) => { const C = COMPONENTS[id]; const makes = COMP_IDS.map(o => ITEMS[itemKey(id, o)]).slice(0, 5); return `<button type="button" class="tpc fn-pc" data-c="${id}"><div class="tk"><span class="fn-big">${C.ic}</span> <kbd>${i + 1}</kbd></div><div class="tn">${esc(C.n)}</div><p>${esc(C.txt)}</p><p class="fn-makes">${makes.map(I => `<span title="${esc(I.n)}">${I.ic}</span>`).join('')}</p></button>`; }).join('')}</div>`;
  for (const b of box.querySelectorAll('.tpc')) b.onclick = () => { unlock(); fnTake(b.dataset.c); };
  $('itemPick').classList.add('show');
}
function fnTake(id) { if (!S.iOffer || !S.iOffer.includes(id)) return; S.iOffer = null; (S.items = S.items || []).push(id); $('itemPick').classList.remove('show'); IT.sel = S.items.length - 1; sfx('reveal'); toast(`${COMPONENTS[id].ic} ${COMPONENTS[id].n}. Tap a thinker to give it.`); ui(); saveRun(); }
// the schools panel: doctrines awake, and the ones a single trait away
function fnDoctrinesHTML(cnt, tiers) {
  const on = doctrinesOf(tiers), near = doctrinesNear(cnt, tiers).slice(0, 3); if (!on.length && !near.length) return '';
  const nm = k => (FACTIONS[k] || ROLES[k]).name.replace('The ', '');
  return `<h3 class="eh3">Doctrines</h3>` + on.map(x => `<div class="tr act fn-doc"><span class="eg">✦</span><div><div class="tn">${esc(x.n)}</div><div class="tx">${esc(nm(x.a))} + ${esc(nm(x.b))}: ${esc(x.txt)}</div></div></div>`).join('')
    + near.map(x => `<div class="tr fn-doc near"><span class="eg">✧</span><div><div class="tn">${esc(x.n)}</div><div class="tx">Wake ${esc(nm((tiers[x.a] || 0) >= 1 ? x.b : x.a))} too: ${esc(x.txt)}</div></div></div>`).join('');
}
if (typeof document !== 'undefined') {
  const css = `
#fnotes{position:fixed;z-index:9;left:calc(14px + var(--sal,0px));bottom:200px;display:none;max-width:min(320px,44vw);background:linear-gradient(180deg,rgba(14,10,16,.9),rgba(10,8,12,.84));border:1px solid var(--line);border-radius:6px;padding:5px 8px 7px;box-shadow:0 8px 24px rgba(0,0,0,.45)}
#fnotes.show{display:block}
#fnotes .fn-hd{font:700 11px 'Cinzel',serif;letter-spacing:.12em;color:var(--gold);margin-bottom:4px}#fnotes .fn-hd span{color:var(--dim);letter-spacing:0;font-family:'Cormorant Garamond',Georgia,serif;font-size:13px}
#fnotes .fn-row{display:flex;flex-wrap:wrap;gap:5px}
#fnotes .fn-it{width:36px;height:36px;border-radius:5px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.05);font-size:20px;line-height:1;cursor:pointer;padding:0}
#fnotes .fn-it.full{border-color:rgba(240,200,110,.6);background:rgba(240,200,110,.12)}
#fnotes .fn-it.on{outline:2px solid var(--gold2);transform:translateY(-2px)}
#fnotes .fn-tip{margin-top:5px;font:500 14px/1.25 'Cormorant Garamond',Georgia,serif;color:#e8dcc8}#fnotes .fn-tip small{color:var(--dim)}
.fn-pips{margin-left:6px;letter-spacing:2px}
.fn-info{margin:6px 0 2px;font:500 14px/1.3 'Cormorant Garamond',Georgia,serif}
.fn-worn{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:4px}.fn-chip{white-space:nowrap;border:1px solid rgba(255,255,255,.18);border-radius:3px;padding:0 5px;font-size:13px}.fn-chip.full{border-color:rgba(240,200,110,.55);color:#f6e2b0}
.fn-sug{color:var(--dim)}.fn-sug b{font:700 10px 'Cinzel',serif;letter-spacing:.1em;color:var(--gold);margin-right:4px}.fn-sug span{white-space:nowrap;margin-right:6px;color:#efe4cc}.fn-sug small{font-size:11px;color:var(--dim)}
#itemPick{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;background:rgba(6,5,8,.78);backdrop-filter:blur(3px);padding:16px}#itemPick.show{display:flex}
.fn-big{font-size:26px}.fn-makes{letter-spacing:3px;font-size:15px;opacity:.85}
.fn-doc.near{opacity:.6}
body.m-battle #traits .fn-doc .tx,body.m-battle #traits .fn-doc.near{display:none}body.m-battle #traits .fn-doc .tn{font-size:11px;line-height:1.15}body.mob.m-battle #traits .fn-doc{display:none}
body.fn-on:not(.mob) #info,body.fn-on:not(.mob) #traits{max-height:calc(100vh - 372px)}
body.mob #fnotes{left:calc(8px + var(--sal,0px));max-width:62vw;padding:4px 6px 5px}body.mob #fnotes .fn-it{width:32px;height:32px;font-size:18px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const d = document.createElement('div'); d.id = 'fnotes'; d.setAttribute('aria-label', 'Footnotes'); document.body.appendChild(d); IT.el = d;
  const pk = document.createElement('div'); pk.id = 'itemPick'; pk.setAttribute('role', 'dialog'); pk.setAttribute('aria-label', 'Choose a footnote'); pk.innerHTML = '<div class="fpbox pan orn"></div>'; document.body.appendChild(pk);
  addEventListener('keydown', e => { if (pk.classList.contains('show') && e.key >= '1' && e.key <= '3') { const b = pk.querySelectorAll('.tpc')[+e.key - 1]; if (b) b.click(); } });
  addEventListener('resize', fnPlace);
  // re-render with the rest of the page
  const hook = () => { if (typeof ui !== 'function' || ui.__fn) return; const orig = ui; ui = function () { const r = orig.apply(this, arguments); try { fnRender(); } catch (e) { console.error(e); } return r; }; ui.__fn = true; };
  hook(); setTimeout(hook, 0);
}
