'use strict';
// =====================================================================
// THE DAILY DIALECTIC — one seeded challenge a day, the same for everyone: five motions, one twist rule,
// the same crowds (the shop draws from a seeded stream) and the same rivals. It ends with a shareable
// result line, Wordle-style. The twist is applied in startBattle (js/combat.js) through dailyTwistOf().
// =====================================================================
const DAILY_EPOCH = Date.UTC(2026, 10, 30); // Daily Dialectic #1 is 30 November 2026
const DAILY_TWISTS = [
  {id: 'peer',    n: 'Peer Review Week', txt: 'All damage +25%. Reviewer 2 is everywhere.'},
  {id: 'tenure',  n: 'Tenure Track',     txt: 'Everyone gains 30 armour. Nobody can be fired.'},
  {id: 'publish', n: 'Publish or Perish', txt: 'Everyone starts at half mana. Deadlines focus the mind.'},
  {id: 'adjunct', n: 'Adjunct Uprising', txt: '1- and 2-cost thinkers get +30% Conviction and attack. Finally, a living wage.'},
  {id: 'office',  n: 'Office Hours',     txt: 'Healing and shields are 50% stronger. Nobody comes, but it’s nice.'},
  {id: 'grant',   n: 'Grant Season',     txt: '+2 obols at the start of every debate. Spend it before the audit.'},
];
const dailyDayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dailyNum = key => { const [y, m, d] = key.split('-').map(Number); return Math.max(1, Math.round((Date.UTC(y, m - 1, d) - DAILY_EPOCH) / 864e5) + 1); };
const dailySeed = key => hashStr('agora-daily:' + key) % 1e9;
const dailyTwist = key => DAILY_TWISTS[hashStr('twist:' + key) % DAILY_TWISTS.length];
// the twist in force for the battle being fought (null outside a Daily)
function dailyTwistOf() { return typeof S !== 'undefined' && S.form === 'daily' && S.dailyDay ? dailyTwist(S.dailyDay).id : null; }
// combat hooks (called from startBattle; deterministic, no dice)
function dailyApply(units) {
  const tw = dailyTwistOf(); B.twist = tw; if (!tw) return;
  if (tw === 'peer') B.sideMul = [B.sideMul[0] * 1.25, B.sideMul[1] * 1.25];
  for (const u of units) { if (u.dead || u.bench) continue;
    if (tw === 'tenure') u.arm += 30;
    if (tw === 'publish') u.mana = Math.max(u.mana, Math.round(u.maxMana * .5));
    if (tw === 'adjunct' && u.d.c <= 2) { u.maxHp *= 1.3; u.hp = u.maxHp; u.hpLag = u.hp; u.atk *= 1.3; } }
}
// the crowd draws from a seeded stream, so everyone sees the same thinkers on the same day
function dailyRng() { S.dRoll = (S.dRoll || 0) + 1; return srng(S.seed + S.round * 7919 + S.dRoll * 131); }

// ---------------------------------------------------------------- results, the share line and the title button
const DAILY_STORE = 'daily';
function dailyRecord() { try { return store.get(DAILY_STORE) || {}; } catch (e) { return {}; } }
function dailyShareText(key, rec) {
  const grid = rec.map(x => x.win ? '🟩' : '🟥').join('') + '⬛'.repeat(Math.max(0, FORMS.daily.rounds - rec.length));
  const wins = rec.filter(x => x.win).length, tw = dailyTwist(key);
  const T = S.tally || {}, mvp = Object.keys(T).filter(id => CHM[id]).sort((a, b) => T[b].dmg - T[a].dmg)[0];
  const verdict = wins === 5 ? 'Valedictorian.' : wins >= 4 ? 'Cum laude.' : wins >= 3 ? 'A pass, technically.' : wins >= 1 ? 'Resubmit with revisions.' : 'Rejected without review.';
  return `AGORA · Daily Dialectic #${dailyNum(key)}\n${grid} ${wins}/${FORMS.daily.rounds} · ${verdict}\nTwist: ${tw.n}${mvp ? `\nMVP: ${CHM[mvp].short}` : ''}\nwoeman.github.io/Agora`;
}
function dailyFinalHTML() {
  if (S.form !== 'daily' || !S.dailyDay) return '';
  const key = S.dailyDay, txt = dailyShareText(key, S.record), wins = S.record.filter(x => x.win).length;
  try { const all = dailyRecord(); const prev = all[key]; if (!prev || wins > prev.wins) all[key] = {wins, of: S.record.length, txt}; all.last = key; store.set(DAILY_STORE, all); } catch (e) {}
  return `<div class="dd-res"><div class="lbl">Daily Dialectic #${dailyNum(key)} · ${esc(dailyTwist(key).n)}</div><pre class="dd-share">${esc(txt)}</pre><button type="button" id="bShare">Share the result</button><p class="dd-fine">A new motion, twist and crowd at midnight. Same for everyone, so excuses are personal.</p></div>`;
}
function dailyWireShare() {
  const b = document.getElementById('bShare'); if (!b) return; const txt = document.querySelector('.dd-share').textContent;
  b.onclick = async () => { try { if (navigator.share && PF.form === 'phone') { await navigator.share({text: txt}); return; } await navigator.clipboard.writeText(txt); toast('Copied. Post it somewhere insufferable.'); } catch (e) { if (e && e.name === 'AbortError') return; toast('Sharing was refused here.'); } };
}
function dailyStart() { const key = dailyDayKey(); newRun({form: 'daily', tenets: true, day: key}); }
function dailyTitle() {
  const b = document.getElementById('bDaily'); if (!b) return; const key = dailyDayKey(), done = dailyRecord()[key], tw = dailyTwist(key);
  b.innerHTML = `☀ Daily Dialectic #${dailyNum(key)} <small>${done ? `done · ${done.wins}/${done.of}` : esc(tw.n)}</small>`;
  b.title = `Today's twist: ${tw.n}. ${tw.txt}`;
}
if (typeof document !== 'undefined') {
  const st = document.createElement('style'); st.textContent = `
#bDaily small{display:block;font:500 12px 'Cormorant Garamond',Georgia,serif;letter-spacing:0;text-transform:none;opacity:.8}
.dd-res{margin:6px 0 14px;padding:10px 12px;border:1px solid rgba(180,255,74,.35);border-radius:8px;background:rgba(180,255,74,.05);text-align:center}
.dd-share{font:500 15px/1.45 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;margin:6px auto 10px;color:var(--ink);text-align:left;display:inline-block}
.dd-fine{font:italic 13px 'Cormorant Garamond',Georgia,serif;color:var(--dim);margin:8px 0 0}
.dd-tw{display:block;margin-top:4px;font:600 13px 'Cormorant Garamond',Georgia,serif;color:#b4ff4a}`;
  document.head.appendChild(st);
}
