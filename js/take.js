'use strict';
// =====================================================================
// THE MOST UNBEARABLE TAKE — a small box under the Waffle log that holds the line doing the most damage so far.
// A line is credited with the damage its speaker deals in the few seconds after saying it (up to their next
// line), so the take that lands hardest wins. It changes at most a few times a fight, with a flash. The winning
// line of each debate becomes the "Line of the debate" on the result screen, and the best of the session goes
// into the closing recap. Presentation only: it reads B.stats and the Waffle log, and never touches the battle.
// =====================================================================
const TK = {el: null, lines: [], best: null, shown: null, changes: 0, lastT: -99, units: null, sig: ''};
const TK_WIN = 4.5, TK_MAX = 3, TK_GAP = 4;
const tkOn = () => typeof CFG === 'undefined' || CFG.debateLog !== false;
const tkFmt = n => Math.round(n).toLocaleString('en-GB');
// what the box says about the leader; one per change, so it reads as an escalating feud
const TK_TAG = ['Currently unbearable', 'Somehow worse', 'Peak insufferable', 'Beyond parody'];

function tkReset() { TK.lines = []; TK.best = null; TK.shown = null; TK.changes = 0; TK.lastT = -99; TK.units = B.units; if (TK.el) { TK.el.classList.remove('has'); TK.el.querySelector('.tk-b').innerHTML = '<span class="tk-wait">Waiting for someone to say something unforgivable…</span>'; } }
// called by the Waffle log for every spoken line
function tkHear(e) {
  if (!e || !e.u || !e.body || typeof B === 'undefined' || !B.stats) return; if (TK.units !== B.units) tkReset();
  for (const l of TK.lines) if (l.u === e.u && l.open) l.open = false; // a new line from the same speaker closes their last one
  TK.lines.push({u: e.u, body: e.body, t: B.t, d0: B.stats[e.u.uid] || 0, dmg: 0, open: true});
}
function tkScore() {
  for (const l of TK.lines) if (l.open) { l.dmg = (B.stats[l.u.uid] || 0) - l.d0; if (B.t - l.t > TK_WIN || l.u.dead) l.open = false; }
  let best = null; for (const l of TK.lines) if (l.dmg > 0 && (!best || l.dmg > best.dmg)) best = l; TK.best = best; return best;
}
function tkShow(l, flash) {
  TK.shown = l; const el = TK.el; if (!el) return;
  el.querySelector('.tk-b').innerHTML = `<img src="${portraitURL(l.u.id)}" alt=""><div><div class="tk-who"><b class="${l.u.team === 0 ? 'you' : 'them'}">${esc(l.u.d.short)}</b> <span>${tkFmt(l.dmg)} damage · ${TK_TAG[Math.min(TK_TAG.length - 1, TK.changes - 1)]}</span></div><div class="tk-q">${l.body}</div></div>`;
  el.classList.add('has'); if (flash) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
}
function tkStep() {
  if (!TK.el || typeof B === 'undefined' || !B.units || TK.units !== B.units) return;
  const best = tkScore(); if (!best) return;
  if (TK.shown === best) { const n = TK.el.querySelector('.tk-who span'); if (n) n.textContent = `${tkFmt(best.dmg)} damage · ${TK_TAG[Math.min(TK_TAG.length - 1, TK.changes - 1)]}`; return; }
  const can = TK.changes < TK_MAX && B.t - TK.lastT >= TK_GAP && (!TK.shown || best.dmg > TK.shown.dmg * 1.15);
  if (can) { TK.changes++; TK.lastT = B.t; tkShow(best, true); }
}
// the result screen's "Line of the debate", and the session's best for the closing recap
function tkLineHTML() {
  const l = TK.units === B.units && tkScore(); if (!l) return '';
  if (typeof S !== 'undefined' && l.u.team === 0) { const b = S.bestLine; if (!b || l.dmg > b.dmg) S.bestLine = {id: l.u.id, body: l.body, dmg: Math.round(l.dmg)}; }
  return `<div class="tk-res"><div class="lbl">Line of the debate</div><div class="tk-rb"><img src="${portraitURL(l.u.id)}" alt=""><div><b class="${l.u.team === 0 ? 'you' : 'them'}">${esc(l.u.d.short)}</b> <small>${tkFmt(l.dmg)} damage, delivered with a straight face</small><div class="tk-q">${l.body}</div></div></div></div>`;
}
function tkRecapHTML() {
  const b = typeof S !== 'undefined' && S.bestLine; if (!b || typeof CHM === 'undefined' || !CHM[b.id]) return '';
  return `<div class="tk-res"><div class="lbl">Line of the session</div><div class="tk-rb"><img src="${portraitURL(b.id)}" alt=""><div><b class="you">${esc(CHM[b.id].short)}</b> <small>${tkFmt(b.dmg)} damage. They will be quoting this at parties.</small><div class="tk-q">${b.body}</div></div></div></div>`;
}
// sit just under the Waffle log; on an upright phone, above it on the left (the tally has the right)
function tkPlace() {
  const el = TK.el, dl = document.getElementById('dlog'); if (!el || !dl) return;
  const r = dl.getBoundingClientRect(), port = document.body.classList.contains('mob') && document.body.classList.contains('port');
  if (port) { el.style.top = ''; el.style.left = ''; el.style.width = ''; el.style.bottom = (innerHeight - r.top + 6) + 'px'; return; }
  el.style.bottom = ''; el.style.left = r.left + 'px'; el.style.width = r.width + 'px'; el.style.top = (r.bottom + 8) + 'px';
}
let tkLast = 0;
function tkPump(now) {
  requestAnimationFrame(tkPump); if (typeof S === 'undefined' || typeof B === 'undefined' || !TK.el) return;
  const show = tkOn() && S.mode === 'battle' && B.units && B.units.length > 0 && document.body.classList.contains('dl-show');
  document.body.classList.toggle('tk-show', !!show); if (!show || now - tkLast < 250) return; tkLast = now;
  if (TK.units !== B.units) tkReset(); tkStep(); tkPlace();
}
if (typeof document !== 'undefined') {
  const st = document.createElement('style'); st.textContent = `
#take{position:fixed;z-index:7;display:none;right:14px;width:min(310px,28vw);background:linear-gradient(180deg,rgba(26,14,20,.9),rgba(14,9,12,.84));border:1px solid rgba(240,120,130,.45);border-radius:6px;box-shadow:0 8px 30px rgba(0,0,0,.45);padding:5px 9px 7px;font-family:'Cormorant Garamond',Georgia,serif;pointer-events:none}
body.tk-show #take{display:block}
#take .tk-hd{font:700 11px 'Cinzel',serif;letter-spacing:.12em;color:#f08a94;margin-bottom:3px}
#take .tk-b{display:flex;gap:7px;align-items:flex-start;min-height:30px}
#take .tk-b img{width:30px;height:30px;border-radius:50%;object-fit:cover;border:1px solid rgba(255,255,255,.25);flex:0 0 30px}
#take .tk-who{font:600 13px 'Cormorant Garamond',Georgia,serif;color:#e8dcc8}#take .tk-who span{color:var(--dim);font-size:12px}
#take .tk-q{font:italic 500 14px/1.25 'Cormorant Garamond',Georgia,serif;color:#f6ead0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
#take .tk-q cite{display:none}#take .tk-wait{font:italic 500 13px 'Cormorant Garamond',Georgia,serif;color:var(--dim)}
#take b.you,.tk-res b.you{color:#f0c060}#take b.them,.tk-res b.them{color:#e8707a}
#take.flash{animation:tkFlash .9s ease-out}
@keyframes tkFlash{0%{box-shadow:0 0 0 0 rgba(255,200,120,.9),0 8px 30px rgba(0,0,0,.45);border-color:#ffd890;transform:scale(1.04)}100%{box-shadow:0 0 0 14px rgba(255,200,120,0),0 8px 30px rgba(0,0,0,.45);transform:scale(1)}}
body.rm #take.flash{animation:none}
body.mob.port #take{left:calc(8px + var(--sal,0px));right:auto;width:calc(100% - 180px - var(--sal,0px));padding:4px 7px 5px}
body.mob.port #take .tk-q{-webkit-line-clamp:2;font-size:13px}body.mob.port #take .tk-b img{width:24px;height:24px;flex-basis:24px}
body.mob.land #take{width:220px}body.mob.land #take .tk-q{-webkit-line-clamp:2}
.tk-res{margin:4px 0 12px}.tk-rb{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border:1px solid rgba(240,120,130,.35);border-radius:6px;background:rgba(240,120,130,.06)}
.tk-rb img{width:40px;height:40px;border-radius:50%;object-fit:cover}.tk-rb b{font:700 15px 'Cinzel',serif}.tk-rb small{font:500 13px 'Cormorant Garamond',Georgia,serif;color:var(--dim)}
.tk-rb .tk-q{font:italic 500 17px/1.3 'Cormorant Garamond',Georgia,serif;color:#f6ead0;margin-top:2px}.tk-rb .tk-q cite{display:block;font-size:13px;color:var(--dim)}`;
  document.head.appendChild(st);
  const d = document.createElement('aside'); d.id = 'take'; d.setAttribute('aria-label', 'The most unbearable take so far');
  d.innerHTML = '<div class="tk-hd">🔥 Most Unbearable Take</div><div class="tk-b"></div>'; document.body.appendChild(d); TK.el = d;
  requestAnimationFrame(tkPump);
}
