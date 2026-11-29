'use strict';
// =====================================================================
// TALLY — a small live scoreboard for your thinkers during a debate: damage dealt (⚔), taken (🩸) and
// blocked by armour and shields (🛡). It sits above the Waffle log on wide screens and just above it on an
// upright phone. Read-only: it reads B.stats and B.rep (filled by combat.damage), never writes them.
// =====================================================================
const TL = {mode: 'dealt', el: null, last: 0, sig: ''};
const TL_MODES = [['dealt', '⚔', 'Dealt'], ['taken', '🩸', 'Taken'], ['blk', '🛡', 'Blocked']];
const tlOn = () => typeof CFG === 'undefined' || CFG.tally !== false;
function tlVal(u, k) { return k === 'dealt' ? (B.stats && B.stats[u.uid]) || 0 : (B.rep && B.rep[k] && B.rep[k][u.uid]) || 0; }
const tlFmt = n => n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n));
function tlRender() {
  const el = TL.el; if (!el) return;
  const k = TL.mode, few = document.body.classList.contains('mob') && document.body.classList.contains('port') ? 3 : 9;
  const side = t => B.units.filter(u => u.team === t && !u.bench).map(u => ({u, v: tlVal(u, k)})).sort((a, b) => b.v - a.v);
  const rows = side(0), them = side(1).slice(0, few), top = Math.max(1, ...rows.map(r => r.v), ...them.map(r => r.v));
  const all = [...rows, ...them], sig = k + all.map(r => r.u.uid + ':' + Math.round(r.v) + (r.u.dead ? 'x' : '')).join(',');
  if (sig === TL.sig) return; TL.sig = sig;
  // the same thinkers in the same order: update the bars and numbers in place rather than rebuilding the rows (cheaper on phones)
  const order = k + all.map(r => r.u.uid + (r.u.dead ? 'x' : '')).join(','), box = el.querySelector('.tl-rows');
  if (order === TL.order && box.children.length) { const rs = box.querySelectorAll('.tl-r'); all.forEach(({u, v}, i) => { const r = rs[i]; if (!r) return; r.querySelector('i').style.width = (v / top * 100).toFixed(1) + '%'; r.querySelector('b').textContent = tlFmt(v); r.title = `${u.d.short}: ${Math.round(v)}`; }); return; }
  TL.order = order;
  const col = k === 'dealt' ? '#f0a040' : k === 'taken' ? '#e0505a' : '#7fb8e8';
  const line = (col2) => ({u, v}) => `<div class="tl-r${u.dead ? ' out' : ''}" title="${esc(u.d.short)}: ${Math.round(v)}"><img src="${portraitURL(u.id)}" alt=""><span class="tl-n">${esc(u.d.short)}</span><i style="width:${(v / top * 100).toFixed(1)}%;background:${col2}"></i><b>${tlFmt(v)}</b></div>`;
  el.querySelector('.tl-rows').innerHTML = rows.map(line(col)).join('') + (them.length ? `<div class="tl-sep">Rivals</div>` + them.map(line('#9a5a66')).join('') : '');
  el.querySelectorAll('.tl-tab').forEach(b => b.classList.toggle('on', b.dataset.k === k));
}
// keep it clear of the Waffle log: above it on wide screens, just above it on an upright phone
function tlPlace() {
  const el = TL.el, dl = document.getElementById('dlog'); if (!el) return;
  const port = document.body.classList.contains('mob') && document.body.classList.contains('port');
  const dlVis = dl && getComputedStyle(dl).display !== 'none';
  if (port) { el.style.top = ''; el.style.bottom = dlVis ? (innerHeight - dl.getBoundingClientRect().top + 6) + 'px' : ''; if (dl) dl.style.top = dl.style.maxHeight = ''; return; }
  el.style.bottom = ''; if (!dl) return; const t = el.getBoundingClientRect().bottom + 8;
  dl.style.top = dlVis ? t + 'px' : ''; dl.style.maxHeight = dlVis && !document.body.classList.contains('mob') ? Math.max(160, innerHeight - t - 210) + 'px' : '';
}
function tlPump(now) {
  requestAnimationFrame(tlPump);
  if (typeof S === 'undefined' || typeof B === 'undefined' || !TL.el) return;
  const show = tlOn() && (S.mode === 'battle' || S.mode === 'result') && B.units && B.units.length > 0 && !(document.body.classList.contains('mob') && document.body.classList.contains('port') && S.mode === 'result');
  const was = document.body.classList.contains('tl-show');
  if (show !== was) { document.body.classList.toggle('tl-show', show); TL.sig = ''; if (!show) { const dl = document.getElementById('dlog'); if (dl) dl.style.top = dl.style.maxHeight = ''; } }
  if (!show || now - TL.last < 250) return; TL.last = now; tlRender(); tlPlace();
}

// ---------------------------------------------------------------- the closing recap: MVP and awards for the whole session
const RECAP_JOKE = {
  role: {scholar: 'mostly footnotes', questioner: 'mostly rhetorical questions', agitator: 'mostly shouting', bulwark: 'mostly refusing to move', visionary: 'mostly grand theories', reformer: 'mostly policy proposals'},
  fac: {abyss: 'mostly despair', eastern: 'mostly meaningful silence', logical: 'mostly pedantry', deconstructors: 'mostly scare quotes', invisible: 'mostly invoicing', covenant: 'mostly divine authority', vanguard: 'mostly pamphlets', citadel: 'mostly not minding', spectacle: 'mostly engagement'},
  id: {hume: 'mostly sarcasm', baudrillard: 'mostly a copy of someone else', rand: 'mostly herself', watts: 'mostly vibes, professionally', mcluhan: 'mostly the medium', debord: 'mostly making a scene', socrates: 'mostly asking what you mean by that', diogenes: 'mostly rudeness', nietzsche: 'mostly moustache', kant: 'mostly on schedule', wittgenstein: 'mostly whereof one cannot speak', descartes: 'mostly doubt', sartre: 'mostly bad faith (yours)', camus: 'mostly boulder', marx: 'mostly the means of production', bentham: 'mostly arithmetic', zeno: 'mostly halfway there'},
};
const recapJoke = d => RECAP_JOKE.id[d.id] || RECAP_JOKE.fac[d.f] || RECAP_JOKE.role[d.r] || 'mostly vibes';
function recapHTML() {
  const T = S.tally || {}, ids = Object.keys(T).filter(id => CHM[id]); if (!ids.length) return '';
  const by = k => ids.slice().sort((a, b) => T[b][k] - T[a][k]);
  const mvp = by('dmg')[0], wall = ids.slice().sort((a, b) => (T[b].taken + T[b].blk) - (T[a].taken + T[a].blk))[0], killer = by('ko')[0];
  const regulars = ids.filter(id => T[id].n >= 2), dud = regulars.length > 2 ? regulars.slice().sort((a, b) => T[a].dmg / T[a].n - T[b].dmg / T[b].n)[0] : null;
  const tot = k => ids.reduce((s, id) => s + T[id][k], 0), f = n => Math.round(n).toLocaleString('en-GB'), d = id => CHM[id];
  const award = (ic, title, id, line) => id ? `<div class="rcp-aw"><img src="${portraitURL(id)}" alt=""><div><small>${ic} ${title}</small><b>${esc(d(id).short)}</b><span>${line}</span></div></div>` : '';
  return `<div class="rcp"><div class="rcp-mvp"><img src="${portraitURL(mvp)}" alt=""><div><small>MVP</small><b>${esc(d(mvp).short)}</b><span>${f(T[mvp].dmg)} damage, ${esc(recapJoke(d(mvp)))}.</span></div></div>
    <div class="rcp-aws">${wall !== mvp ? award('🛡', 'Human shield', wall, `${f(T[wall].taken + T[wall].blk)} absorbed. Didn’t flinch. Didn’t think, either.`) : ''}
    ${T[killer].ko && killer !== mvp ? award('⚰', 'Most persuasive', killer, `${T[killer].ko} rivals persuaded. Some may never recover.`) : ''}
    ${dud && dud !== mvp ? award('📎', 'Footnote of the session', dud, `${f(T[dud].dmg / T[dud].n)} a debate. Present, technically.`) : ''}</div>
    <div class="rcp-st"><span>⚔ <b>${f(tot('dmg'))}</b> dealt</span><span>🩸 <b>${f(tot('taken'))}</b> taken</span><span>🛡 <b>${f(tot('blk'))}</b> blocked</span><span>⚰ <b>${f(tot('ko'))}</b> persuaded</span></div></div>`;
}
if (typeof document !== 'undefined') {
  const css = `
#tally{position:fixed;z-index:7;display:none;right:14px;top:112px;width:min(310px,28vw);background:linear-gradient(180deg,rgba(14,10,16,.86),rgba(10,8,12,.78));border:1px solid var(--line);border-radius:6px;box-shadow:0 8px 30px rgba(0,0,0,.45);padding:4px 8px 6px;font-family:'Cormorant Garamond',Georgia,serif}
body.tl-show #tally{display:block}
#tally .tl-tabs{display:flex;gap:4px;margin-bottom:3px}
#tally .tl-tab{flex:1;background:none;border:1px solid transparent;border-radius:3px;color:var(--dim);font:700 11px 'Cinzel',serif;letter-spacing:.06em;padding:3px 2px;cursor:pointer;white-space:nowrap}
#tally .tl-tab.on{color:var(--gold);border-color:var(--line);background:rgba(255,255,255,.04)}
#tally .tl-r{display:grid;grid-template-columns:20px 74px 1fr 38px;align-items:center;gap:6px;height:22px;position:relative}
#tally .tl-r img{width:20px;height:20px;border-radius:50%;object-fit:cover;border:1px solid rgba(255,255,255,.25)}
#tally .tl-n{font:600 13px 'Cormorant Garamond',Georgia,serif;color:#e8dcc8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tally .tl-r i{display:block;height:7px;border-radius:4px;min-width:2px;transition:width .3s}
#tally .tl-r b{font:700 12px 'Cinzel',serif;color:#f1e6d0;text-align:right}
#tally .tl-r.out{opacity:.45}#tally .tl-r.out img{filter:grayscale(1)}
body.mob #tally .tl-r{height:18px;grid-template-columns:16px 1fr 34px}body.mob #tally .tl-n{display:none}body.mob #tally .tl-r img{width:16px;height:16px}
body.mob.port #tally{left:auto;right:calc(8px + var(--sar,0px));top:auto;bottom:calc(10px + var(--sab,0px));width:150px;padding:3px 6px 4px}
body.mob.port #tally .tl-tab{font-size:12px;padding:1px}body.mob.port #tally .tl-tab span{display:none}
body.mob.land #tally{top:calc(84px + var(--sat,0px));right:calc(6px + var(--sar,0px));width:220px}
body.gd-on #tally{pointer-events:none}
#tally .tl-sep{font:700 10px 'Cinzel',serif;letter-spacing:.14em;color:#e8707a;margin:4px 0 1px;border-top:1px solid var(--line);padding-top:3px}
.rcp{margin:10px 0 12px;display:grid;gap:8px}
.rcp-mvp{display:flex;gap:12px;align-items:center;padding:10px;border:1px solid var(--gold2);border-radius:6px;background:linear-gradient(90deg,rgba(240,200,110,.16),rgba(240,200,110,.03))}
.rcp-mvp img{width:64px;height:64px;border-radius:50%;object-fit:cover;border:2px solid var(--gold2)}
.rcp small{display:block;font:700 11px 'Cinzel',serif;letter-spacing:.14em;color:var(--gold)}.rcp b{display:block;font:700 20px 'Cinzel',serif;color:#f6ead0}.rcp span{font:italic 500 16px/1.25 'Cormorant Garamond',Georgia,serif;color:#e8dcc8}
.rcp-aws{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}
.rcp-aw{display:flex;gap:8px;align-items:center;padding:6px 8px;border:1px solid var(--line);border-radius:5px;background:rgba(255,255,255,.03)}.rcp-aw img{width:38px;height:38px;border-radius:50%;object-fit:cover}.rcp-aw b{font-size:15px}.rcp-aw span{font-size:14px}
.rcp-st{display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:center}.rcp-st span{font:500 15px 'Cormorant Garamond',Georgia,serif;font-style:normal;color:var(--dim)}.rcp-st b{display:inline;font-size:16px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const d = document.createElement('div'); d.id = 'tally'; d.setAttribute('aria-label', 'Damage tally');
  d.innerHTML = `<div class="tl-tabs">${TL_MODES.map(([k, ic, nm]) => `<button class="tl-tab" data-k="${k}" title="${nm}">${ic}<span> ${nm}</span></button>`).join('')}</div><div class="tl-rows"></div>`;
  document.body.appendChild(d); TL.el = d;
  d.querySelectorAll('.tl-tab').forEach(b => { b.onclick = e => { e.stopPropagation(); TL.mode = b.dataset.k; TL.sig = ''; tlRender(); }; });
  requestAnimationFrame(tlPump);
}
