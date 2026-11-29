'use strict';
// =====================================================================
// HONORARY DEGREES — satirical achievements. Conferred after a debate or at the close of a session,
// kept in local storage, shown on the result screen when new, on the closing recap, and on the title
// (a small gown button opens the full transcript). Presentation only: it reads B and S, never changes them.
// =====================================================================
const DEGREES = [
  // after a debate
  {id: 'flawless',  n: 'Summa Cum Laude',                     how: 'Win a debate without losing a single thinker.', at: 'debate', ok: c => c.win && c.mine.every(u => !u.dead)},
  {id: 'filibuster',n: 'Doctor of Filibuster',                how: 'Win a debate when the chair calls time.', at: 'debate', ok: c => c.win && B.timeout},
  {id: 'speechless',n: 'Emeritus of Silence',                 how: 'Lose a debate in under twelve seconds.', at: 'debate', ok: c => !c.win && B.t < 12},
  {id: 'contrarian',n: 'MPhil in Contrarianism',              how: 'Win a debate with nobody on their real side.', at: 'debate', ok: c => c.win && c.mine.length >= 3 && c.mine.every(u => !u.conv)},
  {id: 'groupthink',n: 'BA in Groupthink',                    how: 'Win a debate with four or more thinkers from one school.', at: 'debate', ok: c => c.win && Object.values(c.mine.reduce((o, u) => (o[u.d.f] = (o[u.d.f] || 0) + 1, o), {})).some(n => n >= 4)},
  {id: 'socratic',  n: 'Doctorate in Annoying Questions',     how: 'Win a debate with three Questioners on the floor.', at: 'debate', ok: c => c.win && c.mine.filter(u => hasTrait(u.d, 'questioner')).length >= 3},
  {id: 'viral',     n: 'Honorary Degree in Going Viral',      how: 'Go viral with The Spectacle.', at: 'debate', ok: c => B.viral && B.viral[0]},
  {id: 'selfish',   n: 'Objectivist Fellowship',              how: 'Win a debate with Ayn Rand still standing, unhelped.', at: 'debate', ok: c => c.win && c.mine.some(u => u.id === 'rand' && !u.dead)},
  {id: 'cynic',     n: 'Honorary Cynic',                      how: 'Win a debate with Diogenes on the floor.', at: 'debate', ok: c => c.win && c.mine.some(u => u.id === 'diogenes')},
  {id: 'unbearable',n: 'Alumnus of the Unbearable Take',      how: 'Hold the Line of the debate with one of your own.', at: 'debate', ok: c => typeof TK !== 'undefined' && TK.units === B.units && TK.best && TK.best.u.team === 0},
  {id: 'triple',    n: 'Postdoc in Self-Plagiarism',          how: 'Field a ★★★ thinker: the same idea, three times.', at: 'debate', ok: c => c.mine.some(u => u.star >= 3)},
  {id: 'mba',       n: 'MBA (Invisible Hand)',                how: 'Hold 50 obols at once.', at: 'debate', ok: c => S.gold >= 50},
  {id: 'pauper',    n: 'Fellowship in Poverty',               how: 'Win a debate with no obols to your name.', at: 'debate', ok: c => c.win && S.gold <= 0},
  {id: 'underdog',  n: 'Adjunct of the Year',                 how: 'Win a debate with only 1- and 2-cost thinkers.', at: 'debate', ok: c => c.win && c.mine.length >= 4 && c.mine.every(u => u.d.c <= 2)},
  // at the close of a session
  {id: 'grace',     n: 'PhD in Losing Gracefully',            how: 'Lose three debates in a session and still finish it standing.', at: 'final', ok: c => c.ok && S.record.filter(x => !x.win).length >= 3},
  {id: 'tenure',    n: 'Tenured Professor',                   how: 'Finish the Ten Motions with reputation to spare.', at: 'final', ok: c => c.ok && S.form === 'motions'},
  {id: 'rigour',    n: 'Rigorously Peer-Reviewed',            how: 'Finish a Rigorous session standing.', at: 'final', ok: c => c.ok && S.hard},
  {id: 'chancellor',n: 'Chancellor of the Assembly',          how: 'Carry an Assembly or a Small Council in first place.', at: 'final', ok: c => c.place === 1},
  {id: 'dailyd',    n: 'Daily Dialectician',                  how: 'Finish a Daily Dialectic.', at: 'final', ok: c => S.form === 'daily'},
  {id: 'valedict',  n: 'Valedictorian of the Day',            how: 'Win all five debates of a Daily Dialectic.', at: 'final', ok: c => S.form === 'daily' && S.record.length >= 5 && S.record.every(x => x.win)},
  {id: 'dropout',   n: 'Distinguished Dropout',               how: 'Be out-argued completely. Many great minds were.', at: 'final', ok: c => !c.ok},
];
const DEGM = {}; DEGREES.forEach(d => DEGM[d.id] = d);
function degHeld() { try { return store.get('degrees') || {}; } catch (e) { return {}; } }
function degGive(list) { const held = degHeld(), got = []; for (const d of list) if (!held[d.id]) { held[d.id] = Date.now(); got.push(d); }
  if (got.length) { try { store.set('degrees', held); } catch (e) {} if (typeof S !== 'undefined') (S.degNew = S.degNew || []).push(...got.map(d => d.id)); } return got; }
function degCheck(at, c) { const out = []; for (const d of DEGREES) { if (d.at !== at) continue; let ok = false; try { ok = !!d.ok(c); } catch (e) {} if (ok) out.push(d); } return degGive(out); }
const degCard = (d, cls = '') => `<div class="dg ${cls}"><span class="dg-ic">🎓</span><div><b>${esc(d.n)}</b><small>${esc(d.how)}</small></div></div>`;
// the result screen: anything conferred by this debate
function degDebateHTML(win) {
  const mine = (B.units || []).filter(u => u.team === 0 && !u.bench); const got = degCheck('debate', {win, mine}); if (!got.length) return '';
  return `<div class="dg-new"><div class="lbl">Honorary degree${got.length > 1 ? 's' : ''} conferred</div>${got.map(d => degCard(d, 'pop')).join('')}</div>`;
}
// the closing recap: the session's own, plus the final ones
function degFinalHTML(ok, place) {
  degCheck('final', {ok, place}); const ids = [...new Set(S.degNew || [])]; S.degNew = [];
  const held = Object.keys(degHeld()).filter(id => DEGM[id]).length; if (!ids.length) return `<div class="dg-sum"><small>🎓 ${held} of ${DEGREES.length} honorary degrees held. None conferred this session. The committee is “reviewing”.</small></div>`;
  return `<div class="dg-new"><div class="lbl">Degrees conferred this session · ${held} of ${DEGREES.length} held</div>${ids.map(id => DEGM[id] ? degCard(DEGM[id]) : '').join('')}</div>`;
}
// the title: a small button and the full transcript
function degTitle() { const b = document.getElementById('bDeg'); if (!b) return; const n = Object.keys(degHeld()).filter(id => DEGM[id]).length; b.textContent = `🎓 Degrees ${n}/${DEGREES.length}`; }
function degShow() {
  let el = document.getElementById('degrees'); if (!el) { el = document.createElement('div'); el.id = 'degrees'; el.className = 'modal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Honorary degrees'); document.body.appendChild(el); }
  const held = degHeld(), n = DEGREES.filter(d => held[d.id]).length;
  el.innerHTML = `<div class="dgbox pan orn"><div class="shd"><h2>Honorary Degrees</h2><button type="button" class="sclose">Close</button></div><p class="dg-sub">${n} of ${DEGREES.length} conferred. None of them are accredited. All of them are framed.</p><div class="dg-list">${DEGREES.map(d => degCard(d, held[d.id] ? 'on' : 'off')).join('')}</div></div>`;
  el.classList.add('show'); el.querySelector('.sclose').onclick = () => el.classList.remove('show'); el.onclick = e => { if (e.target === el) el.classList.remove('show'); };
}
if (typeof document !== 'undefined') {
  const st = document.createElement('style'); st.textContent = `
.dg-new{margin:6px 0 12px}.dg-new .lbl{margin-bottom:4px}
.dg{display:flex;gap:9px;align-items:center;padding:6px 10px;margin:4px 0;border:1px solid rgba(240,200,110,.4);border-radius:6px;background:linear-gradient(90deg,rgba(240,200,110,.12),rgba(240,200,110,.03));text-align:left}
.dg .dg-ic{font-size:22px}.dg b{display:block;font:700 15px 'Cinzel',serif;color:#f0c060}.dg small{font:500 13px 'Cormorant Garamond',Georgia,serif;color:var(--dim)}
.dg.pop{animation:dgPop .7s ease-out}@keyframes dgPop{0%{transform:scale(.85);opacity:0}60%{transform:scale(1.04);opacity:1}100%{transform:scale(1)}}body.rm .dg.pop{animation:none}
.dg.off{opacity:.42;filter:grayscale(1)}.dg.off b{color:var(--ink)}
.dg-sum{margin:4px 0 10px;text-align:center;color:var(--dim)}
#degrees{position:fixed;inset:0;z-index:66;display:none;place-items:center;background:rgba(3,2,5,.78)}#degrees.show{display:grid}
#degrees .dgbox{max-width:620px;width:calc(100% - 24px);max-height:86vh;overflow:auto;padding:14px 16px}
#degrees .shd{display:flex;justify-content:space-between;align-items:center}
#degrees .dg-sub{font:italic 14px 'Cormorant Garamond',Georgia,serif;color:var(--dim);margin:2px 0 8px}
#degrees .dg-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:2px 10px}`;
  document.head.appendChild(st);
}
