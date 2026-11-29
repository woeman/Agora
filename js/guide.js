'use strict';
// =====================================================================
// GUIDED DEBATE: a first session walked through step by step, with Socrates as the guide.
//
// It is an ordinary Ten Motions session with three things fixed so the lessons land: the first motion is
// "Is pleasure the highest good?", the first crowd holds two Citadel thinkers who argued Nay, and no
// tenets are offered. A card speaks each step and a soft spotlight shows what it is about; some steps wait
// for the player to do the thing, and in the debate the guide pauses the floor (B.hold) to explain.
// After the first verdict the guide bows out and the session simply carries on.
//
// Socrates stands on the card as his animated 3D model (art/m/socrates, js/skin3d.js) in a GL context of his own:
// he bows to open, talks while he explains, points toward what he is showing, and cheers or protests at the
// verdict. The card glides to sit beside whatever is lit up. Before the debate he walks along your floor and
// questions each of your champions, who answer in their own recorded words (SAYINGS) or a marked paraphrase.
//
// The guide's words are the game's, not Socrates's, and the card says so (rule 3 in docs/DEVLOG.md).
// Lines in quotation marks are the thinkers' own, from SAYINGS.
// =====================================================================
const GD = {on: false, i: -1, steps: [], wait: null, paused: false, done: {}};
const GD_SHOP = ['epictetus', 'seneca', 'diogenes', 'bentham', 'epicurus'];
const gdMob = () => typeof mobOn === 'function' && mobOn();
const gdEl = sel => { const e = typeof sel === 'function' ? sel() : document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 ? e : null; };
const owns = id => S.army.some(a => a.id === id);
const sheet = s => { if (gdMob() && typeof mobSheet === 'function') mobSheet(s); };
const holdOn = () => { GD.paused = true; if (B) B.hold = 1e9; };
const holdOff = () => { GD.paused = false; if (B && B.hold > 1e8) B.hold = 0; };

// a champion of yours on the floor, as a screen rectangle (CSS pixels) for the spotlight
function unitRect(id) { if (!B.units) return null; const u = B.units.find(v => v.team === 0 && !v.bench && v.id === id); if (!u || typeof unitScreen !== 'function') return null;
  const b = unitScreen(u), [x, y] = toScreen(b.x, b.y), k = R.view.s; return {left: x - 6, top: y - 6, width: b.w * k + 12, height: b.h * k + 12}; }
// what a champion says back: a recorded saying or their position on the motion, never words put in their mouth
function gdLine(id, k) { const sy = (SAYINGS[id] || []); const st = MOTM.pleasure.st[id];
  if (k === 'motion' && st) return {t: st[1], k: 'p'}; const x = sy[k] || sy[0]; if (x) return {t: x[0], k: x[1], src: x[2]}; return st ? {t: st[1], k: 'p'} : {t: CHM[id].idea, k: 'p'}; }
// Socrates's questions (the game's words) for the first crowd and a few others; anyone else gets one fitted to their stance
const GD_BANTER = {
  epictetus: {q: 'Epictetus. You were born a slave and ended up teaching Romans what freedom is. So tell me: in the debate to come, what can your rivals actually take from you?', r: 1, a: 'Then keep the part that is in your power near the front, and let the rest go hang.'},
  seneca: {q: 'Seneca! You wrote at length that life is short, and then became one of the richest men in Rome. Does that not strike you as a little inconsistent?', r: 2, a: 'Spoken like a man who has never sat through one of my conversations.'},
  diogenes: {q: 'Diogenes. They say you walk the streets in daylight with a lamp, looking for an honest man. Any luck?', r: 1, a: 'He said that to Alexander the Great, you know. I am flattered to be in such company.'},
  bentham: {q: 'Bentham, you would weigh every pleasure and pain on a scale. How many units of pleasure would you say this conversation is worth?', r: 0, a: 'Not many, then. Noted.'},
  epicurus: {q: 'Epicurus! The philosopher of pleasure, on a floor asking whether pleasure is the highest good. Rather convenient for you, is it not?', r: 'motion', a: 'He means a modest garden: bread, water and friends. Do not let the word "pleasure" fool you.'},
  marcus: {q: 'Marcus Aurelius, an emperor who wrote a whole book telling himself to be humble. Did it work?', r: 1, a: 'An emperor taking advice from himself. At least he listened.'},
  plato: {q: 'Plato! My student. You wrote down everything I ever said, and a great deal I am fairly sure I never did.', r: 0, a: 'You see what I mean.'},
  aristotle: {q: 'Aristotle, my student’s student. I hear you disagreed with Plato about almost everything. Good. Which of you was right?', r: 2, a: 'The middle way. How very like him.'},
  mill: {q: 'Mill, you were taught Greek at three. By the time you came to me, were there any questions left?', r: 0, a: 'He has been waiting his whole life to say that to my face.'},
};
function gdBanter(id) {
  const d = CHM[id], st = MOTM.pleasure.st[id], b = GD_BANTER[id], mine = S.side, nm = esc(d.short);
  if (b) return {q: b.q, line: gdLine(id, b.r), a: b.a};
  if (!st) return {q: `${nm}, you left no recorded view on this question at all. Either you are very wise or very quiet. Which is it?`, line: gdLine(id, 0), a: 'Wise, then. Or quiet. I still cannot tell.'};
  if (st[0] === mine) return {q: `${nm}, you argued ${esc(sideName(st[0]))} on this long before today. Are you here to win the argument, or only to be right?`, line: gdLine(id, 'motion'), a: 'Both, I see. Ambitious.'};
  return {q: `${nm}, you once argued ${esc(sideName(st[0]))}, and today you will argue ${esc(sideName(mine))}. I admire a thinker who can change their mind. Or is it only their employer?`, line: gdLine(id, 'motion'), a: 'We shall see how long that lasts.'};
}
function gdTourSteps() {
  if (typeof autoFill === 'function' && onBoard().length < floorLimit()) { autoFill(); if (typeof syncUnits === 'function') syncUnits(); if (typeof ui === 'function') ui(); }
  const ids = [...new Set(onBoard().map(a => a.id))].slice(0, 3); if (!ids.length) return [];
  const out = [{at: () => gdMob() ? null : $('cv') && {left: innerWidth * .3, top: innerHeight * .18, width: innerWidth * .4, height: innerHeight * .5}, anim: 'point', enter: () => sheet(null), mid: true,
    html: `Before we begin, let me meet your champions. I find people are much more interesting once you have asked them a few awkward questions.`}];
  for (const id of ids) { const b = gdBanter(id), l = b.line, d = CHM[id];
    out.push({at: () => unitRect(id), anim: 'point', face: true, enter: () => sheet(null), mid: true, html: `${b.q}<div class="gd-rep"><img src="${portraitURL(id)}" alt=""><div><b>${esc(d.short)}</b>${l.k === 'q' ? `<q>${esc(l.t)}</q>${l.src ? `<cite>${esc(l.src)}</cite>` : ''}` : `<span class="para">≈ ${esc(l.t)}</span>`}</div></div><p class="gd-aside">${esc(b.a)}</p>`}); }
  return out;
}

// each step: html (the guide's words), at (what to light up), until (wait for the player), enter/leave, pause (hold the debate)
function gdSteps() {
  const m = MOTM.pleasure; const own = SAYINGS.socrates[1];
  const steps = [
    {anim: 'bow', html: `Ah, a newcomer. Come in, come in. I am Socrates of Athens. I asked so many questions that in the end the city asked me to drink hemlock, so I take it as a compliment that you have come to me for answers.<br><br>I have none, I am afraid. But I have a great many questions, and by the end of this debate you will be asking them too.`},
    {html: `<b>AGORA is a war of ideas.</b> Each debate puts a motion to the floor. Your school of thinkers argues it against a rival school, and a debate is won by persuading every rival on the floor.<br><br>Win enough debates and your school carries the day. Let us see how it is done.`},
    {at: '#banner h1', html: `Here is the motion: <i>${esc(m.q)}</i> Under it you can see who really argued each side. Your rivals will come from the side you do not take.<br><br>Every motion also bends the rules of the floor. This one is <b>${esc(m.rule.name)}</b>: ${esc(m.rule.txt)}`,
      leave: () => { if (S.mode === 'intro') hideBanner(); }},
    {at: '#top .stats', html: `<b>Obols</b> are your coin: you hire thinkers with them, earn more after every debate, and get one extra for every ten you save.<br><br><b>Reputation</b> is your standing: lose a debate and some of it goes. If it runs out, the session is over. In Ten Motions you are trying to reach the tenth motion with reputation left.`},
    {at: () => gdMob() ? $('side') : document.querySelector('#shop .mside'), enter: () => sheet('side'), until: () => S.sideSet,
      html: `Now, which side will you argue? Choose <b>Aye</b> or <b>Nay</b>. I argued Nay on this one myself: <q>${esc(own[0])}</q> <cite>${esc(own[2])}</cite>`},
    {at: '#cards', enter: () => sheet('shop'), until: () => owns('epictetus'),
      html: `This is <b>the crowd</b>: thinkers for hire. The number on each card is what they cost in obols, and the badge shows which side they really held on this motion.<br><br>Hire <b>Epictetus</b> by tapping his card.`},
    {html: `Epictetus held Nay. Each thinker has <b>Conviction</b>, the bar over their head: when it runs out, they are persuaded and leave the floor.<br><br>A thinker who argues the side they really held argues <b>with Conviction</b>, which gives +20% Conviction and a head start on their move. Diogenes has no recorded view here, so he would argue without it. Bentham and Epicurus held Aye, so they only argue with Conviction if you argue Aye.`},
    {at: '#cards', enter: () => sheet('shop'), until: () => owns('seneca'), html: `Now hire <b>Seneca</b> as well.`},
    {at: () => gdMob() ? $('traits') : $('traits'), enter: () => { S.sel = null; if (typeof ui === 'function') ui(); sheet('traits'); }, leave: () => sheet('shop'),
      html: `Seneca and Epictetus both belong to <b>the Inner Citadel</b>. That is a <b>synergy</b>: two champions from the same school wake its first bonus (here, both begin the debate shielded), and four wake a stronger one. Roles work the same way.<br><br>This panel lists your schools and roles, and how many more you need for the next bonus.`},
    {html: `Each thinker also has a <b>role</b>: Questioner, Visionary, Bulwark, Agitator, Scholar or Reformer. In a debate, champions pair off into one-to-one disputes, and each role has the measure of the next: Questioners unpick Visionaries, Visionaries outflank Bulwarks, Bulwarks outlast Agitators, Agitators drown out Scholars, Scholars out-cite Reformers, and Reformers answer Questioners.<br><br>The dotted cords on the floor show who will face whom, and an arrow marks whoever has the edge. Drag your champions to change the pairings.`},
    {at: () => gdMob() ? $('cards') : document.querySelector('#shop .rr'), enter: () => sheet('shop'),
      html: `Three copies of the same thinker combine into a <b>★★</b> version, twice as strong, and three of those make <b>★★★</b>.<br><br><b>New crowd</b> rerolls the crowd for 2 obols. <b>Lock</b> keeps the current crowd for the next round.`},
    {at: '#count', html: `Only so many thinkers may take the floor at once: three for now, and more as the session goes on. Anyone you hire beyond that waits on the bench.<br><br>Later on, you will also be offered <b>tenets</b>, lasting rules your school lives by. You can also <b>study</b>, 4 obols for 4 experience, to raise your <b>level</b>: a higher level lets more thinkers onto the floor and brings costlier, rarer ones into the crowd.`},
    {tour: true},
    {at: () => gdMob() ? $('dGo') : $('bFight'), until: () => S.mode === 'battle', enter: () => sheet('shop'),
      html: `That is enough talk; the rest is learned by arguing. When you are ready, <b>begin the debate</b>. Any empty places on the floor are filled from your bench.`},
    {when: () => S.mode === 'battle' && B.t > .6, pause: true, at: '#judges',
      html: `Watch the cords between the thinkers: each one is a dispute. The diamond bead slides toward whoever is losing it.<br><br>Up here are <b>the judges</b>: three thinkers with no recorded view on this motion. Each one's ring turns blue or red as the floor leans one way or the other, and they give the verdict at the end.`},
    {pause: true, at: '#dlog', html: `And this is <b>the record</b>. Every move is answered in the thinker's own words, in quotation marks with the source, or in a paraphrase of their view, marked ≈. The words in between, such as "answers", "presses" and "yields", are the narrator's.<br><br>Whoever wins on the floor wins the argument. Tap the record to open it out.`},
    {when: () => S.mode === 'battle' && B.units.some(u => u.team === 0 && u.casts > 0), pause: true, at: '#dlog',
      html: `A move! Under each Conviction bar is a thinner bar that fills as a thinker argues. When it is full, they make their <b>move</b>, which is named in the record. Every one of the sixty has their own.`},
    {when: () => S.mode !== 'battle' || B.units.some(u => u.dead && !u.bench), pause: true,
      html: `When a thinker is persuaded, they yield and leave the floor. A side wins when the other side has no one left. If neither side has given way after 48 seconds, the judges weigh what is left standing.`},
    {when: () => S.mode === 'result' && $('result').classList.contains('show'), at: '#result', anim: () => S.record && S.record.length && S.record[S.record.length - 1].win ? 'cheer' : 'deny',
      html: `<b>The verdict.</b> A win earns you an extra obol. A loss costs some reputation, and the more rivals are left standing, the more it costs. After each debate you collect your income and go back to the crowd for the next motion.<br><br>That is all of it. I leave you to the Assembly, which is as it should be: no one can do your examining for you. Good luck.`,
      last: true},
  ];
  for (const st of steps) { if (st.when) break; st.pre = true; } // the planning steps, before the debate opens
  return steps;
}

// ---------------------------------------------------------------- running it
function guideStart() {
  if (typeof unlock === 'function') unlock();
  GD.on = true; GD.i = -1; GD.steps = gdSteps(); GD.shopOnce = true;
  const orig = modeNewState; modeNewState = function () { const st = orig.apply(this, arguments); const i = st.motions.indexOf('pleasure'); if (i > 0) { st.motions.splice(i, 1); st.motions.unshift('pleasure'); } return st; };
  try { newRun({form: 'motions', tenets: false}); } finally { modeNewState = orig; }
  gdNext();
}
function guideStop() {
  GD.on = false; GD.wait = null; holdOff(); document.body.classList.remove('gd-on'); const c = $('gdCard'); if (c) c.classList.remove('show'); const s = $('gdSpot'); if (s) s.classList.remove('show');
  try { const p = store.get('settings') || {}; p.guided = true; store.set('settings', p); } catch (e) {}
}
function gdNext() {
  const cur = GD.steps[GD.i]; if (cur && cur.leave) try { cur.leave(); } catch (e) {}
  if (cur && cur.pause) holdOff();
  if (cur && cur.last) { guideStop(); return; }
  GD.i++; let st = GD.steps[GD.i]; if (!st) { guideStop(); return; }
  if (st.tour) { GD.steps.splice(GD.i, 1, ...gdTourSteps()); st = GD.steps[GD.i]; if (!st) { guideStop(); return; } }
  if (st.when && !st.when()) { GD.wait = st; gdHide(); return; } // not yet: the pump shows it when its moment comes
  gdShow(st);
}
function gdShow(st) {
  GD.wait = null; if (st.enter) try { st.enter(); } catch (e) {}
  if (st.pause && S.mode === 'battle') holdOn();
  if (S.mode === 'intro' && typeof showBanner === 'function') clearTimeout(showBanner.h); // the motion banner waits for the guide
  const c = $('gdCard'); document.body.classList.add('gd-on');
  c.querySelector('.gd-x').innerHTML = st.html;
  const nx = c.querySelector('.gd-next'); nx.textContent = st.until ? 'Waiting for you…' : st.last ? 'Finish' : st.pause ? 'Continue' : 'Next'; nx.disabled = !!st.until;
  c.querySelector('.gd-n').textContent = `${GD.i + 1} / ${GD.steps.length}`;
  c.classList.add('show'); GD.shown = st; GD.placed = false; gdPlace();
  const a = typeof st.anim === 'function' ? st.anim() : st.anim; gdAnim(a || 'talk', st.html.length);
  const ga = c.querySelector('.gd-x'); ga.scrollTop = 0;
}
function gdHide() { const c = $('gdCard'); if (c) c.classList.remove('show'); const s = $('gdSpot'); if (s) s.classList.remove('show'); GD.shown = null; }
// light up the target, and glide the card to sit beside it (below or above it, or to one side when there is room)
function gdRect(at) { if (!at) return null; const v = typeof at === 'function' ? at() : document.querySelector(at); if (!v) return null;
  const r = v.getBoundingClientRect ? v.getBoundingClientRect() : v; return r.width > 4 && r.height > 4 ? r : null; }
function gdPlace() {
  const st = GD.shown, c = $('gdCard'), sp = $('gdSpot'); if (!st || !c) return;
  const r = gdRect(st.at), W = innerWidth, H = innerHeight, cw = c.offsetWidth, ch = c.offsetHeight, fig = c.classList.contains('fig3d') ? (gdMob() ? 84 : 110) : 0, gap = 12;
  const topMin = 52 + fig, botMax = H - 8;
  let x, y;
  if (r) { const p = 6; sp.style.cssText = `left:${r.left - p}px;top:${r.top - p}px;width:${r.width + p * 2}px;height:${r.height + p * 2}px`; sp.classList.add('show');
    const cx = r.left + r.width / 2; x = clamp(cx - cw / 2, 10, W - cw - 10);
    const below = r.top + r.height + gap + fig, above = r.top - gap - ch;
    const side = W - cw > 2 * r.width && W > 700; // wide screens: beside the target if it is tall
    if (below + ch <= botMax && (!side || r.height < H * .4)) y = below;
    else if (above >= topMin && (!side || r.height < H * .4)) y = above;
    else { y = clamp(r.top + r.height / 2 - ch / 2, topMin, botMax - ch); x = r.left + r.width / 2 > W / 2 ? clamp(r.left - cw - gap, 10, W - cw - 10) : clamp(r.left + r.width + gap, 10, W - cw - 10);
      if (x < r.left + r.width && x + cw > r.left) y = r.top + r.height / 2 > H / 2 ? topMin : botMax - ch; }
    GD.face = (cx - (x + 40)) / Math.max(1, W); }
  else { sp.classList.remove('show'); x = (W - cw) / 2; y = st.mid ? (H - ch) / 2 : S.mode === 'intro' ? H - ch - 24 : topMin + 18; GD.face = 0; }
  y = clamp(y, topMin, Math.max(topMin, botMax - ch));
  if (!GD.placed) c.classList.add('jump'); c.style.left = Math.round(x) + 'px'; c.style.top = Math.round(y) + 'px';
  if (!GD.placed) { void c.offsetWidth; c.classList.remove('jump'); GD.placed = true; }
}
function gdPump() {
  requestAnimationFrame(gdPump); if (!GD.on) return;
  if (S.mode === 'title' || S.mode === 'final') { guideStop(); return; }
  if (S.mode === 'intro' && typeof showBanner === 'function') clearTimeout(showBanner.h); // the motion banner waits for the guide
  if (GD.wait && GD.wait.when()) gdShow(GD.wait);
  const st = GD.shown; if (!st) return;
  // the player went ahead and began the debate: skip the remaining planning steps
  if (st.pre && S.mode !== 'intro' && S.mode !== 'shop') { if (st.leave) try { st.leave(); } catch (e) {} const k = GD.steps.findIndex(x => x.when); GD.i = k - 1; gdNext(); return; }
  if (st.until && st.until()) { gdNext(); return; }
  if (st.pause && S.mode === 'battle' && B.hold < 1e8) holdOn();
  gdPump.n = (gdPump.n || 0) + 1; if (gdPump.n % 6 === 0) gdPlace(); // follow sheets and figures as they move
}

// ---------------------------------------------------------------- Socrates in 3D, standing on the card
const GDV = {C: null, cv: null, clip: 'idle', loop: true, t0: 0, pclip: null, pt: 0, ploop: true, fade: -9, talkTill: 0, yaw: .3, over: 0, last: 0, ok: false};
function gdAnim(clip, len) {
  const now = R.t; GDV.talkTill = clip === 'talk' || clip === 'point' ? now + clamp((len || 200) / 40, 2.5, 7) : clip === 'bow' ? now + 7 : 0;
  gdPlay(clip === 'talk' ? 'talk' : clip, false); }
function gdPlay(clip, loop) { const now = R.t; GDV.pclip = GDV.clip; GDV.pt = now - GDV.t0; GDV.ploop = GDV.loop; GDV.fade = now; GDV.clip = clip; GDV.loop = loop; GDV.t0 = now - (typeof SK_CUT !== 'undefined' && SK_CUT[clip] ? SK_CUT[clip][0] : 0); }
function gdFigure(dt) {
  const cv = GDV.cv, c = $('gdCard'); if (!cv || !c.classList.contains('show') || !G.ok || typeof skModel !== 'function') return;
  if (!GDV.C) { try { GDV.C = ctxMake(cv); } catch (e) { GDV.C = null; } if (!GDV.C) { GDV.cv = null; return; } }
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  useCtx(GDV.C); const m = skModel('socrates');
  if (!m) { useCtx(G.main); if (SK.fail.socrates) c.classList.remove('fig3d'); return; }
  if (!GDV.ok) { GDV.ok = true; c.classList.add('fig3d'); GD.placed = false; gdPlace(); }
  const gl = G.gl, U = G.u, now = R.t, F = m.F; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // the clip: a talking gesture after another while he explains, then he idles; one-off clips return to idle
  const dur = k => { const cl = F.clips[k] || F.clips.idle, cut = SK_CUT[k]; return cut ? Math.min(cut[1], cl.dur) : cl.dur; }, el = now - GDV.t0;
  if (!GDV.loop && el >= dur(GDV.clip) - SK_FADE) { if (now < GDV.talkTill) gdPlay(SK_TALK[Math.floor(now * 7) % SK_TALK.length], false); else gdPlay('idle', true); }
  else if (GDV.loop && now < GDV.talkTill) gdPlay('talk', false);
  const nj = m.nj, b = SKQ[nj] || (SKQ[nj] = {q: new Float32Array(nj * 4), t: new Float32Array(3), q2: new Float32Array(nj * 4), t2: new Float32Array(3)});
  skSample(F, GDV.clip, now - GDV.t0, GDV.loop, b.q, b.t);
  const fk = (now - GDV.fade) / SK_FADE; if (fk < 1 && GDV.pclip) { skSample(F, GDV.pclip, GDV.pt + (now - GDV.fade), GDV.ploop, b.q2, b.t2); skBlend(b.q, b.t, b.q2, b.t2, 1 - fk * fk * (3 - 2 * fk), nj); }
  skBones(m, b.q, b.t);
  // he turns toward what he is showing
  const want = clamp((GD.face || 0) * 2.4, -.9, .9) + .15; GDV.yaw += (want - GDV.yaw) * Math.min(1, dt * 4);
  const ht = SK_H + .1, asp = w / h, fov = .5, tgt = [0, ht * .5, 0], D = Math.max(ht * .56 / Math.tan(fov / 2), .5 / (Math.tan(fov / 2) * asp)), el2 = .1, eye = [0, tgt[1] + Math.sin(el2) * D, Math.cos(el2) * D];
  const t = 1 / Math.tan(fov / 2), n = .2, fa = 40, P = new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]);
  const z = vnorm(vsub(eye, tgt)), x = vnorm(vcross([0, 1, 0], z)), y = vcross(z, x), V = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -vdot(x, eye), -vdot(y, eye), -vdot(z, eye), 1]);
  gl.uniformMatrix4fv(U.uP, false, P); gl.uniformMatrix4fv(U.uV, false, V); gl.uniform3fv(U.uCam, eye);
  gl.uniform3fv(U.uAmb, [.36, .33, .32]); gl.uniform3fv(U.uKeyDir, vnorm([-.55, -.62, -.56])); gl.uniform3fv(U.uKeyCol, [.98, .86, .7]); gl.uniform3fv(U.uRimCol, [.5, .46, .36]);
  const LP = new Float32Array(48), LC = new Float32Array(48); LP.set([-2.5, 2.4, 2.2, 7], 0); LC.set([1, .66, .38, .45], 0); LP.set([2.4, 1.6, -1.6, 6], 4); LC.set([.6, .55, .4, .5], 4); gl.uniform4fv(U.uLP, LP); gl.uniform4fv(U.uLC, LC); gl.uniform1i(U.uNL, 2);
  gl.uniform1f(U.uImpact, 0); gl.uniform1i(U.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.uniform4f(U.uBack, 0, 0, 0, 0); gl.uniform1f(U.uDetK, 0);
  skDraw(m, skMatrix(m, 0, 0, 0, GDV.yaw, 0, 0, 1), {spec: .22, glow: .04, glowCol: [1, .9, .6]});
  useCtx(G.main);
}
(function gdFigLoop(ts) { requestAnimationFrame(gdFigLoop); const now = ts / 1000, dt = Math.min(.05, now - (GDV.last || now)); GDV.last = now; if (GD.on) try { gdFigure(dt); } catch (e) { console.warn('guide figure', e); GDV.cv = null; } })(0);

if (typeof document !== 'undefined') {
  const css = `
#gdCard{position:fixed;z-index:70;left:50%;top:80px;width:min(440px,calc(100vw - 20px));box-sizing:border-box;display:none;gap:10px;padding:12px 14px 10px;background:linear-gradient(180deg,rgba(24,18,28,.97),rgba(14,11,18,.96));border:1px solid var(--gold);border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.6);transition:left .45s var(--ease,ease),top .45s var(--ease,ease)}
#gdCard.jump,body.rm #gdCard{transition:none}
#gdCard.show{display:flex}
#gdCard .gd-p{flex:none;width:54px;height:68px;border-radius:5px;object-fit:cover;object-position:50% 18%;border:1px solid var(--gold)}
#gdCard .gd-fig{display:none;position:absolute;left:0;bottom:calc(100% - 100px);width:116px;height:210px;pointer-events:none}
#gdCard.fig3d .gd-fig{display:block}#gdCard.fig3d .gd-p{visibility:hidden;width:96px;height:1px}
#gdCard .gd-fig canvas{width:100%;height:100%;display:block;filter:drop-shadow(0 6px 8px rgba(0,0,0,.55))}
#gdCard .gd-m{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
#gdCard .gd-who{font:700 13px 'Cinzel',serif;letter-spacing:.08em;color:var(--gold2)}#gdCard .gd-who small{display:block;font:italic 500 11px 'Cormorant Garamond',Georgia,serif;letter-spacing:0;color:var(--dim)}
#gdCard .gd-x{font:500 16px/1.3 'Cormorant Garamond',Georgia,serif;color:var(--ink);max-height:42vh;overflow-y:auto}
#gdCard .gd-x q{font-style:italic}#gdCard .gd-x cite{font:italic 500 12px 'Cormorant Garamond',Georgia,serif;color:var(--dim)}
#gdCard .gd-rep{display:flex;gap:8px;align-items:flex-start;margin:8px 0 4px;padding:6px 8px;background:rgba(79,195,255,.07);border-left:2px solid var(--you);border-radius:3px;opacity:0;animation:gdIn .5s 1.3s forwards}
#gdCard .gd-rep img{width:32px;height:40px;object-fit:cover;object-position:50% 20%;border-radius:3px;flex:none}
#gdCard .gd-rep b{display:block;font:700 12px 'Cinzel',serif;color:var(--you)}#gdCard .gd-rep q{display:block}#gdCard .gd-rep cite{display:block}#gdCard .gd-rep .para{font-style:italic;color:#d9cfbf}
#gdCard .gd-aside{margin:4px 0 0;font-style:italic;color:var(--dim);opacity:0;animation:gdIn .5s 2.6s forwards}
@keyframes gdIn{to{opacity:1}}
body.rm #gdCard .gd-rep,body.rm #gdCard .gd-aside{animation:none;opacity:1}
#gdCard .gd-row{display:flex;align-items:center;gap:8px}#gdCard .gd-n{font:600 11px 'Cinzel',serif;color:var(--dim);margin-right:auto;white-space:nowrap}
#gdCard button{font:700 12px 'Cinzel',serif;letter-spacing:.06em;padding:7px 12px;border-radius:4px;border:1px solid var(--line);background:rgba(255,255,255,.04);color:var(--ink);cursor:pointer}
#gdCard .gd-next{background:linear-gradient(180deg,#e9c77a,#b98a4a);color:#1a1208;border-color:#e9c77a}#gdCard .gd-next:disabled{background:rgba(255,255,255,.06);color:var(--dim);border-color:var(--line);cursor:default}
#gdSpot{position:fixed;z-index:69;display:none;pointer-events:none;border:2px solid var(--gold2);border-radius:8px;box-shadow:0 0 0 9999px rgba(4,3,6,.42),0 0 18px rgba(246,220,160,.6);transition:left .25s,top .25s,width .25s,height .25s}
#gdSpot.show{display:block}
body.rm #gdSpot{transition:none}
body.mob #gdCard .gd-x{font-size:15px;max-height:30vh}body.mob #gdCard .gd-p{width:44px;height:56px}
body.mob #gdCard .gd-fig{width:88px;height:160px;bottom:calc(100% - 76px)}body.mob #gdCard.fig3d .gd-p{width:70px}
body.mob.land #gdCard{width:min(420px,52vw)}body.mob.land #gdCard .gd-x{max-height:40vh}
`;
  const stl = document.createElement('style'); stl.textContent = css; document.head.appendChild(stl);
  const mk = () => {
    const c = document.createElement('div'); c.id = 'gdCard'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Guide'); c.setAttribute('aria-live', 'polite');
    c.innerHTML = `<div class="gd-fig"><canvas aria-hidden="true"></canvas></div><img class="gd-p" src="${portraitURL('socrates')}" alt=""><div class="gd-m"><div class="gd-who">Socrates, your guide<small>A guide in his manner: these words are the game’s, not his</small></div><div class="gd-x"></div><div class="gd-row"><span class="gd-n"></span><button type="button" class="gd-skip">Skip guide</button><button type="button" class="gd-next">Next</button></div></div>`;
    document.body.appendChild(c); GDV.cv = c.querySelector('.gd-fig canvas'); const sp = document.createElement('div'); sp.id = 'gdSpot'; document.body.appendChild(sp);
    c.querySelector('.gd-next').onclick = () => { if (!GD.shown) return; if (typeof hapt === 'function') hapt('tick'); gdNext(); };
    c.querySelector('.gd-skip').onclick = () => guideStop();
    // a button on the title screen
    const row = $('bTCodex') && $('bTCodex').parentElement; if (row && !$('bGuide')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'bGuide'; b.textContent = 'Guided debate'; b.title = 'Learn the game in one debate, with Socrates as your guide'; b.onclick = guideStart; row.insertBefore(b, row.firstChild); }
    // the guided session's first crowd is fixed (two Citadel thinkers who argued Nay, a cynic with no view, two who argued Aye)
    if (typeof rollShop === 'function') { const o = rollShop; rollShop = function () { if (GD.on && GD.shopOnce) { GD.shopOnce = false; return GD_SHOP.slice(); } return o.apply(this, arguments); }; }
    addEventListener('resize', () => { if (GD.on) gdPlace(); });
    requestAnimationFrame(gdPump);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mk); else mk();
}
