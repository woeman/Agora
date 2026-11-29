'use strict';
// =====================================================================
// DEBATE LOG and JUDGES: the battle told as an argument.
//
// The log turns what happens on the floor into a running exchange: an opening statement from each side, a
// reply each time a champion makes a move or wins the upper hand in a dispute, a concession each time
// someone is persuaded, then a closing statement from the side left standing and the judges' verdict.
// It is written from the battle as it happens, so whoever wins the debate on the floor wins the argument.
//
// The words in quotation marks are the thinkers' own (js/content/sayings.js, with sources); lines marked ≈
// paraphrase a view they held (the motion's position lines, SAYINGS 'p', the champion's idea). The narrator
// writes everything else: who answers whom, who presses, who yields.
//
// The judges are three thinkers with no recorded view on the motion. Each leans, by a light on their
// portrait, toward the side that is ahead, and they vote at the end.
//
// Presentation only: the hooks below call the real functions first and only read what happened, they draw
// from the cosmetic stream (rnd), and the headless simulator never loads this file.
// =====================================================================
const DL = {units: null, lines: [], used: new Set(), q: [], last: null, lastSide: null, nextOut: 0, nextPress: 0, pressed: new Map(),
  judges: [], lean: [0, 0, 0], start: [1, 1], ended: false, spokeIds: new Set(), opened: false};
const DL_MAX = 40;          // lines kept in the record
const DL_GAP = 1.15;        // seconds between lines, so a phone can keep up
const DL_PRESS = .45;       // a dispute this lopsided (duel sway) earns a line for whoever is ahead
const dlOn = () => typeof CFG !== 'undefined' && CFG.debateLog !== false;
const jdOn = () => typeof CFG !== 'undefined' && CFG.judges !== false;
// only a battle the player is watching (not the in-page parity check, which sets B.onEnd)
const dlLive = () => typeof S !== 'undefined' && (S.mode === 'battle' || S.mode === 'result') && B.units === DL.units && !B.onEnd;

const dlTeamOf = u => (typeof teamOf === 'function' ? teamOf(u) : u.team);
const sideOfTeam = t => t === 0 ? S.side : (S.side === 'A' ? 'N' : 'A');
const nm = u => esc(u.d.short);
const who = u => `<b class="${dlTeamOf(u) === 0 ? 'you' : 'them'}">${nm(u)}</b>`;
const pickR = a => a[Math.floor(rnd() * a.length)];

// ---------------------------------------------------------------- what each thinker can say
// first their position on this motion, then their recorded sayings, then their central idea; nothing twice
function lineFor(u, prefer) {
  const id = u.id, m = B.motion, out = [];
  const st = m && m.st[id]; if (st) out.push({t: st[1], k: 'p', motion: true, key: id + ':m'});
  const say = (typeof SAYINGS !== 'undefined' && SAYINGS[id]) || [];
  say.forEach((s, i) => out.push({t: s[0], k: s[1], src: s[2], key: id + ':' + i}));
  if (u.d.idea) out.push({t: u.d.idea, k: 'p', key: id + ':idea'});
  const norm = t => t.toLowerCase().replace(/[^a-z]/g, '');
  const free = out.filter(x => !DL.used.has(x.key) && !DL.used.has(norm(x.t)));
  if (!free.length) return null;
  let pick = free[0];
  if (prefer !== 'motion') { const rest = free.filter(x => !x.motion); if (rest.length && (!free[0].motion || prefer === 'saying')) pick = rest[Math.floor(rnd() * Math.min(2, rest.length))]; }
  DL.used.add(pick.key); DL.used.add(norm(pick.t)); return pick;
}
const quoteHtml = l => l.k === 'q'
  ? `<q>${esc(l.t)}</q>${l.src ? `<cite>${esc(l.src)}</cite>` : ''}`
  : `<span class="para" title="A paraphrase of their view, not their own words">≈ ${esc(l.t)}</span>`;

// ---------------------------------------------------------------- the record
function dlPush(e) { // queue a line; important ones jump the queue, and a backlog of minor ones is dropped
  if (e.hi) { DL.q = DL.q.filter(x => x.hi); DL.q.push(e); } else { if (DL.q.length >= 2) return; DL.q.push(e); }
}
function dlEmit(e) {
  const el = $('dlog'); if (!el) return; const list = el.querySelector('.dl-list');
  const row = document.createElement('div'); row.className = 'dl-row ' + (e.cls || '') + (e.u ? (dlTeamOf(e.u) === 0 ? ' you' : ' them') : ' narr');
  const more = e.more ? `<details class="dl-more"><summary>The Clerk’s full reasoning (unabridged)</summary><p>${e.more}</p></details>` : '';
  row.innerHTML = e.u ? `<img src="${portraitURL(e.u.id)}" alt=""><div class="dl-t"><div class="dl-h">${e.head}</div>${e.body ? `<div class="dl-b">${e.body}</div>` : ''}</div>` : `<div class="dl-t"><div class="dl-n">${e.head}</div>${more}</div>`;
  list.appendChild(row); while (list.children.length > DL_MAX) list.removeChild(list.firstChild);
  requestAnimationFrame(() => { row.classList.add('in'); list.scrollTop = list.scrollHeight; });
  if (e.u) { DL.last = e.u; DL.lastSide = dlTeamOf(e.u); }
  DL.lines.push(e); if (typeof tkHear === 'function') tkHear(e);
}

// a champion speaks: the narrator frames it as an answer, a press or a rally, depending on who spoke last and who is ahead
function dlSpeak(u, target, how, extra) {
  if (!u || DL.spokeIds.size > 400) return; const line = lineFor(u, how === 'open' ? 'motion' : how === 'close' ? 'motion' : null); if (!line) return;
  const me = dlTeamOf(u), last = DL.last, mom = momentum() * (me === 0 ? 1 : -1);
  let head;
  if (how === 'open') head = `${who(u)} opens for ${esc(sideName(sideOfTeam(me)))}`;
  else if (how === 'close') head = `${who(u)} closes for ${esc(sideName(sideOfTeam(me)))}`;
  else if (how === 'reply' && target) head = pickR([`${who(u)} answers ${esc(target.d.short)}`, `${who(u)} hits back`, `${who(u)} replies to ${esc(target.d.short)}`, `${who(u)} is not done yet`]);
  else if (last && DL.lastSide !== me && last !== u && !last.dead) head = pickR([`${who(u)} answers ${esc(last.d.short)}`, `${who(u)} retorts`, `${who(u)} turns ${esc(last.d.short)}’s point around`, `${who(u)} will not let that stand`, `${who(u)} counters`]);
  else if (mom < -.18) head = pickR([`${who(u)} rallies ${esc(sideName(sideOfTeam(me)))}`, `${who(u)} refuses to give ground`, `${who(u)} digs in`]);
  else if (target && !target.dead) head = pickR([`${who(u)} presses ${esc(target.d.short)}`, `${who(u)} goes after ${esc(target.d.short)}`, `${who(u)} drives the point home`]);
  else head = `${who(u)} takes the floor`;
  if (extra) head += ` <span class="dl-mv">· ${esc(extra)}</span>`;
  DL.spokeIds.add(u.uid);
  // pressed hard, the other thinker usually answers back: that is what makes it an exchange rather than a list
  const reply = how == null && target && rnd() < .65 ? () => { if (!DL.ended && !target.dead && dlLive() && !DL.lines.slice(-2).some(e => e.u === target)) dlSpeak(target, u, 'reply'); } : null;
  dlPush({u, head, body: quoteHtml(line), hi: how === 'close' || how === 'open', after: reply});
}

// ---------------------------------------------------------------- the judges
function pickJudges(m, units) {
  const busy = new Set(units.map(u => u.id)); let pool = CH.filter(c => !m.st[c.id] && !busy.has(c.id));
  if (pool.length < 3) pool = CH.filter(c => !busy.has(c.id));
  const out = [], facs = new Set();
  for (let tries = 0; out.length < 3 && tries < 80; tries++) { const c = pool[Math.floor(rnd() * pool.length)]; if (!c || out.includes(c) || (facs.has(c.f) && tries < 60)) continue; out.push(c); facs.add(c.f); }
  return out.map(c => ({c, bias: (rnd() - .5) * .16}));
}
// how far ahead your side is, from -1 to 1: the share of each side's opening resolve still standing
function momentum() {
  if (!B.units) return 0; const share = t => { let h = 0; for (const u of B.units) if (u.team === t && !u.bench && !u.dead) h += u.hp / Math.max(1, u.maxHp); return h / Math.max(1, DL.start[t]); };
  return clamp(share(0) - share(1), -1, 1);
}
function judgesRender(final) {
  const el = $('judges'); if (!el) return; const mom = momentum();
  el.querySelectorAll('.jd').forEach((d, i) => { const j = DL.judges[i]; if (!j) return;
    const lean = final != null ? final[i] : (mom + j.bias); const s = final != null ? (lean > 0 ? 1 : -1) : Math.abs(lean) < .06 ? 0 : lean > 0 ? 1 : -1;
    d.classList.toggle('you', s > 0); d.classList.toggle('them', s < 0); d.classList.toggle('mid', s === 0);
    d.querySelector('.jv').textContent = s === 0 ? '·' : sideName(sideOfTeam(s > 0 ? 0 : 1)).slice(0, 1); });
}

// ---------------------------------------------------------------- the battle's story
function dlBegin() {
  DL.units = B.units; DL.lines = []; DL.used = new Set(); DL.q = []; DL.last = null; DL.lastSide = null; DL.nextOut = 0; DL.nextPress = 2.5; DL.pressed = new Map(); DL.ended = false; DL.spokeIds = new Set(); DL.opened = false;
  DL.start = [0, 1].map(t => B.units.filter(u => u.team === t && !u.bench).length || 1);
  const el = $('dlog'); if (el) { el.querySelector('.dl-list').innerHTML = ''; el.classList.remove('open'); }
  const m = B.motion; DL.judges = jdOn() ? pickJudges(m, B.units) : [];
  const je = $('judges'); if (je) { je.innerHTML = DL.judges.length ? `<span class="jl">Judges</span>${DL.judges.map(j => `<span class="jd mid" title="${esc(j.c.name)}: no recorded view on this motion"><img src="${portraitURL(j.c.id)}" alt="${esc(j.c.short)}"><i class="jv">·</i></span>`).join('')}` : ''; }
  dlPush({head: `The motion: <i>${esc(m.q)}</i>`, hi: true, cls: 'motion'});
  if (DL.judges.length) dlPush({head: `Judging: ${DL.judges.map(j => esc(j.c.short)).join(', ')}, who have no recorded view on it.`, hi: true});
  // each side opens with its most senior champion who really held that side, or failing that its most senior
  for (const t of [0, 1]) { const list = B.units.filter(u => u.team === t && !u.bench).sort((a, b) => (b.conv - a.conv) || (b.d.c * 3 ** (b.star - 1) - a.d.c * 3 ** (a.star - 1)));
    if (list[0]) dlSpeak(list[0], null, 'open'); }
  document.body.classList.toggle('dl-show', dlOn()); document.body.classList.toggle('jd-show', jdOn() && DL.judges.length > 0);
}
function dlCast(u) {
  if (!dlLive() || u.dead || DL.ended) return; const t = (u.target && !u.target.dead && dlTeamOf(u.target) !== dlTeamOf(u)) ? u.target : null;
  dlSpeak(u, t, null, u.d.ab);
}
function dlFall(u, src) {
  if (!dlLive() || DL.ended) return;
  const by = src && !src.dead && dlTeamOf(src) !== dlTeamOf(u) ? src : null;
  const head = by ? pickR([`${who(u)} is persuaded by ${esc(by.d.short)}`, `${who(u)} concedes the point to ${esc(by.d.short)}`, `${esc(by.d.short)} wins ${who(u)} over`]) : pickR([`${who(u)} is persuaded`, `${who(u)} falls silent`, `${who(u)} yields the floor`]);
  dlPush({u, head, cls: 'fall', hi: true});
  if (by && rnd() < .55) dlSpeak(by, null, null); // the winner of the exchange sometimes rubs it in
}
function dlEnd(team) {
  if (!dlLive() || DL.ended) return; DL.ended = true; const win = team, m = B.motion, sd = sideOfTeam(win);
  if (B.timeout) dlPush({head: 'Time is called. The judges weigh what is left standing.', hi: true});
  const standing = B.units.filter(u => u.team === win && !u.bench && !u.dead).sort((a, b) => (b.conv - a.conv) || b.hp - a.hp);
  if (standing[0]) { DL.last = null; dlSpeak(standing[0], null, 'close'); }
  const mom = Math.abs(momentum()); const n = DL.judges.length;
  const dissent = n === 3 && (B.timeout ? mom < .2 : mom < .12) ? Math.floor(rnd() * 3) : -1; // a close debate can split the bench
  const votes = DL.judges.map((j, i) => (i === dissent ? -1 : 1) * (win === 0 ? 1 : -1));
  const tally = n ? (dissent >= 0 ? ', two to one' : ', unanimously') : '';
  const res = (sd === 'A' ? m.aye : m.no).replace(/^(Aye|Nay)\s*[—–-]\s*/, ''); const resU = res.charAt(0).toUpperCase() + res.slice(1);
  const clerk = dlClerk(win, sd, m, dissent >= 0);
  dlPush({head: `${n ? 'The judges find' : 'The floor finds'} for <b class="${win === 0 ? 'you' : 'them'}">${esc(sideName(sd))}</b>${tally}: ${esc(resU)}.`, cls: 'verdict', hi: true, more: clerk, after: () => judgesRender(votes)});
}
// absurd complexity, on request: the Clerk of the Floor (a fictional functionary, not a real thinker) explains the verdict at length
function dlClerk(win, sd, m, split) {
  const mine = B.units.filter(u => u.team === win && !u.bench), them = B.units.filter(u => u.team !== win && !u.bench);
  const resid = mine.filter(u => !u.dead).reduce((a, u) => a + u.hp / u.maxHp, 0), fell = them.filter(u => u.dead).length, t = B.t.toFixed(2);
  const coef = (resid * 1.618 / Math.max(1, mine.length)).toFixed(3), conv = mine.filter(u => u.conv).length;
  const P = [
    `Having regard to the motion (<i>${esc(m.q)}</i>), and to the ${fell} interlocutor${fell === 1 ? '' : 's'} rendered aporetic over ${t} seconds of dialectical time, the Clerk notes a residual Conviction quotient of ${coef} (normalised per capita, golden-ratio adjusted, pending peer review).`,
    `Of the prevailing party, ${conv} spoke from genuine belief, which the Clerk weights at 1.2 in the hermeneutic ledger, while noting that belief is itself contested, as is the ledger, as is the Clerk.`,
    `The ${esc(sideName(sd))} position is therefore held to be <i>provisionally true in this room</i>, without prejudice to any other room, possible world or phenomenological horizon${split ? ', one judge having dissented on grounds the Clerk was not able to follow' : ''}.`,
    `Costs are awarded in obols. Appeals may be lodged with the Owl of Minerva, who sits only at dusk.`];
  return P.join(' ');
}
function dlStep() {
  if (!dlLive() || !B.on && !DL.ended && S.mode === 'battle') return;
  const t = B.t;
  // a dispute that has turned decisively gets a line for whoever is winning it
  if (B.duelMode && B.duel && t >= DL.nextPress && !DL.ended) { DL.nextPress = t + 2.2;
    let best = null, bs = DL_PRESS; for (const p of B.duel.pairs) { const s = Math.abs(p.sway); const key = p.a.uid + ':' + p.b.uid; if (s >= bs && !p.a.dead && !p.b.dead && (DL.pressed.get(key) || 0) < 1) { bs = s; best = p; } }
    if (best) { const key = best.a.uid + ':' + best.b.uid; DL.pressed.set(key, 1); const [u, v] = best.sway > 0 ? [best.a, best.b] : [best.b, best.a]; dlSpeak(u, v, null); } }
  if (jdOn() && !DL.ended) judgesRender();
}
// lines go out at a readable pace on real time (the battle may run at 4×)
let dlClock = 0;
function dlPump(now) {
  requestAnimationFrame(dlPump);
  if (typeof S === 'undefined' || typeof B === 'undefined') return;
  if (S.mode === 'battle' && B.on && B.units && B.units !== DL.units && !B.onEnd) dlBegin();
  if (S.mode !== 'battle' && S.mode !== 'result') { document.body.classList.remove('dl-show', 'jd-show'); return; }
  if (B.units !== DL.units) return;
  dlStep();
  const sec = now / 1000; if (DL.q.length && sec >= dlClock) { const e = DL.q.shift(); dlEmit(e); if (e.after) e.after(); dlClock = sec + DL_GAP * (e.hi ? .8 : 1); }
}

// ---------------------------------------------------------------- hooks (read-only: the real function runs first)
if (typeof document !== 'undefined') {
  const wrapAfter = (name, after) => { const orig = globalThis[name]; if (typeof orig !== 'function') return; globalThis[name] = function () { const r = orig.apply(this, arguments); try { after.apply(this, arguments); } catch (e) { console.error(e); } return r; }; };
  { const orig = globalThis.ko; globalThis.ko = function (u, src) { const was = u && u.dead; const r = orig.apply(this, arguments); try { if (u && !was && u.dead) dlFall(u, src); } catch (e) { console.error(e); } return r; }; }
  wrapAfter('castFx', u => dlCast(u));
  wrapAfter('celebrate', team => dlEnd(team));
  // the log carries the champions' words, so the floating subtitles stand down while it is showing
  { const orig = globalThis.speak; if (orig) globalThis.speak = function (u, st) { if (dlOn() && document.body.classList.contains('dl-show')) { say(st[1]); if (B.said) B.said.push(u.id); return; } return orig.apply(this, arguments); }; }

  const css = `
#dlog{position:fixed;z-index:7;display:none;flex-direction:column;right:14px;top:112px;width:min(310px,28vw);max-height:calc(100vh - 230px);background:linear-gradient(180deg,rgba(14,10,16,.86),rgba(10,8,12,.78));border:1px solid var(--line);border-radius:6px;box-shadow:0 8px 30px rgba(0,0,0,.45);overflow:hidden}
body.dl-show #dlog{display:flex}
#dlog .dl-hd{display:flex;align-items:center;gap:8px;padding:7px 10px;font:700 12px 'Cinzel',serif;letter-spacing:.12em;color:var(--gold);border-bottom:1px solid var(--line);cursor:pointer;user-select:none}
#dlog .dl-hd small{margin-left:auto;font:500 11px 'Cormorant Garamond',Georgia,serif;letter-spacing:0;color:var(--dim)}
#dlog .dl-list{overflow-y:auto;padding:6px 8px 8px;display:flex;flex-direction:column;gap:6px;scrollbar-width:thin;overscroll-behavior:contain}
.dl-row{display:flex;gap:7px;align-items:flex-start;opacity:0;transform:translateY(6px);transition:opacity .35s,transform .35s}
.dl-row.in{opacity:1;transform:none}
.dl-row img{width:26px;height:32px;object-fit:cover;object-position:50% 20%;border-radius:3px;flex:none;border:1px solid rgba(255,255,255,.12)}
.dl-row.you img{border-color:var(--you)}.dl-row.them img{border-color:var(--them)}
.dl-t{min-width:0;flex:1}
.dl-h{font:600 13px 'Cormorant Garamond',Georgia,serif;color:var(--dim);line-height:1.2}
.dl-h b.you,.dl-n b.you{color:var(--you)}.dl-h b.them,.dl-n b.them{color:var(--them)}.dl-h b{font-weight:700}
.dl-mv{font:600 10px 'Cinzel',serif;letter-spacing:.06em;color:var(--gold);opacity:.8;white-space:nowrap}
.dl-b{font:500 15px/1.25 'Cormorant Garamond',Georgia,serif;color:var(--ink);margin-top:1px}
.dl-b q{quotes:'“' '”'}.dl-b cite{display:block;font:italic 500 11px 'Cormorant Garamond',Georgia,serif;color:var(--dim);margin-top:1px}
.dl-b .para{font-style:italic;color:#d9cfbf}
.dl-n{font:italic 500 13px/1.25 'Cormorant Garamond',Georgia,serif;color:var(--dim);padding:2px 0}
.dl-row.motion .dl-n{color:var(--gold2);font-style:normal}.dl-row.motion .dl-n i{font-style:italic}
.dl-row.fall .dl-h{font-style:italic}
.dl-row.verdict .dl-n{font:600 15px/1.25 'Cormorant Garamond',Georgia,serif;color:var(--gold2);font-style:normal;border-top:1px solid var(--line);padding-top:6px}
.dl-more{margin-top:4px;font:500 12px/1.3 'Cormorant Garamond',Georgia,serif;color:var(--dim)}.dl-more summary{cursor:pointer;font-style:italic;color:var(--gold);opacity:.8}.dl-more p{margin:4px 0 0;font-size:11.5px;text-align:justify;hyphens:auto}
#judges{position:fixed;z-index:6;top:58px;left:calc(50% + 165px);display:none;align-items:center;gap:6px;padding:3px 8px 3px 10px;background:rgba(10,8,12,.6);border:1px solid var(--line);border-radius:20px}
body.jd-show #judges{display:flex}
#judges .jl{font:700 10px 'Cinzel',serif;letter-spacing:.14em;color:var(--gold);opacity:.85;margin-right:2px}
#judges .jd{position:relative;width:28px;height:28px;border-radius:50%;overflow:visible}
#judges .jd img{width:28px;height:28px;border-radius:50%;object-fit:cover;object-position:50% 18%;border:2px solid var(--gold);box-sizing:border-box;transition:border-color .4s,box-shadow .4s;filter:saturate(.85)}
#judges .jd.you img{border-color:var(--you);box-shadow:0 0 8px var(--you)}#judges .jd.them img{border-color:var(--them);box-shadow:0 0 8px var(--them)}
#judges .jv{position:absolute;right:-3px;bottom:-3px;min-width:13px;height:13px;border-radius:7px;background:#0c0a0e;border:1px solid var(--line);font:700 8px/12px 'Cinzel',serif;font-style:normal;text-align:center;color:var(--gold2)}
#judges .jd.you .jv{color:var(--you)}#judges .jd.them .jv{color:var(--them)}
/* phones held upright: the record sits in the free space below the bench, last few lines, tap to open it up */
body.mob.port #dlog{left:calc(8px + var(--sal,0px));right:calc(8px + var(--sar,0px));width:auto;top:auto;bottom:calc(10px + var(--sab,0px));max-height:min(25vh,210px);transition:max-height .3s}
body.mob.port #dlog.open{max-height:62vh}
body.mob.port.m-result #dlog{display:none}
body.mob #dlog .dl-b{font-size:14px}body.mob #dlog .dl-h{font-size:12.5px}
body.mob #judges{top:calc(102px + var(--sat,0px));left:50%;transform:translateX(-50%)}
/* phones held sideways: a narrow column on the right, collapsed to its last lines */
body.mob.land #dlog{top:calc(84px + var(--sat,0px));right:calc(6px + var(--sar,0px));width:220px;max-height:calc(100vh - 150px)}
body.mob.land:not(.dl-open) #dlog:not(.open){max-height:128px}
body.mob.land #dlog .dl-hd small{display:none}
body.mob.land #judges{top:calc(84px + var(--sat,0px));left:calc(8px + var(--sal,0px));transform:none}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const mk = () => {
    const d = document.createElement('aside'); d.id = 'dlog'; d.setAttribute('aria-label', 'The Waffle log: the debate as an argument'); d.setAttribute('aria-live', 'polite');
    d.innerHTML = `<div class="dl-hd" role="button" tabindex="0"><span>⚖ The Waffle log</span><small>“ ” real words · ≈ paraphrase</small></div><div class="dl-list"></div>`;
    document.body.appendChild(d); d.querySelector('.dl-hd').onclick = () => { d.classList.toggle('open'); const l = d.querySelector('.dl-list'); setTimeout(() => { l.scrollTop = l.scrollHeight; }, 320); };
    const j = document.createElement('div'); j.id = 'judges'; j.setAttribute('aria-label', 'The judges'); document.body.appendChild(j);
    requestAnimationFrame(dlPump);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mk); else mk();
}
