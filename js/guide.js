'use strict';
// =====================================================================
// GUIDED DEBATE: a first session walked through step by step, with Socrates as the guide.
//
// It is an ordinary Ten Motions session with three things fixed so the lessons land: the first motion is
// "Is pleasure the highest good?", the first crowd is 1- and 2-costs with two Abyss thinkers who argued Nay, and no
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
const GD_SHOP = ['kierkegaard', 'schopenhauer', 'epictetus', 'diogenes', 'pyrrho']; // 1- and 2-costs only, as a level-3 shop would be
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
  kierkegaard: {q: 'Kierkegaard. Cheer up?', r: 1, a: 'That’s a no.'},
  schopenhauer: {q: 'Schopenhauer. Any good news?', r: 0, a: 'Lovely. You two will get on.'},
  epictetus: {q: 'Epictetus. Rivals incoming. Worried?', r: 1, a: 'That’s a no, but calmer.'},
  diogenes: {q: 'Diogenes. Found an honest man yet?', r: 1, a: 'He said that to Alexander the Great.'},
  pyrrho: {q: 'Pyrrho. Who wins today?', r: 2, a: 'Helpful.'},
  seneca: {q: 'Seneca. “Life is short,” says the millionaire.', r: 2, a: 'Fair.'},
  bentham: {q: 'Bentham. Rate this chat out of ten.', r: 0, a: 'So, low.'},
  epicurus: {q: 'Epicurus. A pleasure fan, on a pleasure motion. Convenient.', r: 'motion', a: 'He means bread and friends. Calm down.'},
  marcus: {q: 'Marcus. An emperor who wrote himself a self-help book.', r: 1, a: 'Did it work? Unclear.'},
  plato: {q: 'Plato! You wrote down everything I said. Plus extras.', r: 0, a: 'See?'},
  aristotle: {q: 'Aristotle. Disagreed with Plato about everything.', r: 2, a: 'The middle way. Classic.'},
  mill: {q: 'Mill. Learned Greek at three. Show-off.', r: 0, a: 'He’s been waiting to say that.'},
};
function gdBanter(id) {
  const d = CHM[id], st = MOTM.pleasure.st[id], b = GD_BANTER[id], mine = S.side, nm = esc(d.short);
  if (b) return {q: b.q, line: gdLine(id, b.r), a: b.a};
  if (!st) return {q: `${nm}. No view on this at all?`, line: gdLine(id, 0), a: 'Bold.'};
  if (st[0] === mine) return {q: `${nm}. You actually believe this?`, line: gdLine(id, 'motion'), a: 'Good. Hold onto that.'};
  return {q: `${nm}. Arguing the opposite of what you wrote?`, line: gdLine(id, 'motion'), a: 'Philosophers. Honestly.'};
}
function gdTourSteps() {
  if (typeof autoFill === 'function' && onBoard().length < floorLimit()) { autoFill(); if (typeof syncUnits === 'function') syncUnits(); if (typeof ui === 'function') ui(); }
  const ids = [...new Set(onBoard().map(a => a.id))].slice(0, 3); if (!ids.length) return [];
  const out = [{at: () => gdMob() ? null : $('cv') && {left: innerWidth * .3, top: innerHeight * .18, width: innerWidth * .4, height: innerHeight * .5}, anim: 'point', enter: () => sheet(null), mid: true,
    html: `Quick chat with your team first.`, gag: 'hop'}];
  for (const id of ids) { const b = gdBanter(id), l = b.line, d = CHM[id];
    out.push({at: () => unitRect(id), anim: 'point', face: true, enter: () => sheet(null), mid: true, html: `${b.q}<div class="gd-rep"><img src="${portraitURL(id)}" alt=""><div><b>${esc(d.short)}</b>${l.k === 'q' ? `<q>${esc(l.t)}</q>${l.src ? `<cite>${esc(l.src)}</cite>` : ''}` : `<span class="para">≈ ${esc(l.t)}</span>`}</div></div><p class="gd-aside">${esc(b.a)}</p>`}); }
  return out;
}

// each step: html (the guide's words), at (what to light up), until (wait for the player), enter/leave, pause (hold the debate)
const gdWon = () => !!(S.record && S.record.length && S.record[S.record.length - 1].win);
function gdSteps() {
  const m = MOTM.pleasure; const own = SAYINGS.socrates[1];
  const steps = [
    {anim: 'bow', gag: 'hop', html: `Hello. I’m Socrates.<br>Philosophers argue here. It’s mostly waffle.<br>Let’s skip to the good bit.`},
    {at: '#banner h1', gag: 'shrug', html: `Here’s the question.<br><b>Pick a side. Your thinkers fight the other side. Last one talking wins.</b><br>That’s it. That’s philosophy.`,
      leave: () => { if (S.mode === 'intro') hideBanner(); }},
    {at: '#top .stats', html: `<b>Obols</b> buy thinkers.<br><b>Reputation</b> is your life. Lose a debate, lose some. Hit zero, you’re out.`},
    {at: () => gdMob() ? $('side') : document.querySelector('#shop .mside'), enter: () => sheet('side'), until: () => S.sideSet,
      html: `Pick a side: <b>Aye</b> or <b>Nay</b>.<br>(I’d say Nay. But I would.)`},
    {at: '#cards', enter: () => sheet('shop'), until: () => owns('kierkegaard'), gag: 'point',
      html: `The shop. Tap <b>Kierkegaard</b>.<br>He’s cheap. He’s sad. He’s perfect.`},
    {gag: 'cheer', html: `A <b>✓</b> on a card means they really believe your side. Bonus: <b>Conviction</b>.<br>The bar over a thinker’s head is how much fight they have left.`},
    {at: '#cards', enter: () => sheet('shop'), until: () => owns('schopenhauer'), html: `Now hire <b>Schopenhauer</b>. Even gloomier. Great.`},
    {at: () => $('traits'), enter: () => { S.sel = null; if (typeof ui === 'function') ui(); showInfo(null); document.body.classList.add('gd-noinfo'); sheet('traits'); }, leave: () => { document.body.classList.remove('gd-noinfo'); sheet('shop'); }, gag: 'spin',
      html: `Two from the same school (the Abyss) = a <b>synergy</b>. Free bonus.<br>Match more for bigger bonuses. Some thinkers count for three things; loners count for one.`},
    {at: () => $('traits'), enter: () => { showInfo(null); document.body.classList.add('gd-noinfo'); sheet('traits'); }, leave: () => { document.body.classList.remove('gd-noinfo'); sheet('shop'); }, gag: 'shrug',
      html: `Bigger combo: a <b>school + a role</b>, both awake, is a <b>doctrine</b>.<br>Abyss + Questioner = Existential Crisis. Very deep. Very marketable.`},
    {at: () => $('fnotes'), enter: () => { if (!(S.items || []).length && !S.army.some(a => a.items && a.items.length)) { S.items = ['ink', 'ink']; } if (typeof sheet === 'function') sheet(null); if (typeof ui === 'function') ui(); },
      until: () => S.army.some(a => (a.items || []).some(i => !isComp(i))), gag: 'cast',
      html: `<b>Footnotes</b> are items. Here’s some ink.<br>Tap it, tap a thinker. Twice. Two make a proper one.`},
    {gag: 'rps', html: `Every thinker has a <b>role</b>. Roles beat each other in a loop: rock, paper, scissors, but with beards.<br>Dotted lines show who argues with whom. Drag to rearrange.`},
    {at: () => gdMob() ? $('cards') : document.querySelector('#shop .rr'), enter: () => sheet('shop'),
      html: `Three of the same thinker merge into a <b>★★</b>. Twice the waffle.<br><b>New crowd</b> rerolls the shop. <b>Lock</b> keeps it.`},
    {at: '#count', html: `Only 3 seats on the floor for now.<br><b>Study</b> to level up: more seats, pricier thinkers.`},
    {tour: true},
    {at: () => gdMob() ? $('dGo') : $('bFight'), until: () => S.mode === 'battle', enter: () => sheet('shop'), gag: 'point',
      html: `Enough chat. <b>Begin the debate.</b>`},
    {when: () => S.mode === 'battle' && B.t > .6, pause: true, at: '#judges', gag: 'peer',
      html: `Lines between thinkers are arguments. The bead slides toward whoever’s losing.<br>Up top: <b>the judges</b>. They watch, they lean, they judge. Easy job.`},
    {pause: true, at: '#dlog', gag: 'shrug', html: `The <b>Waffle log</b>. All the long words go here, so you don’t have to read them.<br>Real quotes in “ ”. Paraphrases marked ≈.`},
    {when: () => S.mode === 'battle' && B.units.some(u => u.team === 0 && u.casts > 0), pause: true, at: '#dlog', gag: 'cast',
      html: `A move! When the thin bar fills, they use their special. Everyone has one.`},
    {when: () => S.mode !== 'battle' || B.units.some(u => u.dead && !u.bench), pause: true, gag: 'faint',
      html: `Persuaded! They’re out.<br>Knock out the whole other side to win.`},
    {when: () => S.mode === 'result' && $('result').classList.contains('show'), at: '#result', anim: () => gdWon() ? 'cheer' : 'deny', gag: () => gdWon() ? 'victory' : 'tantrum',
      html: `Win: coins. Lose: reputation. Then shop, fight, repeat.<br>You now know everything. I knew nothing, and look how I did.`,
      last: true},
  ];
  for (const st of steps) { if (st.when) break; st.pre = true; } // the planning steps, before the debate opens
  return steps;
}

// ---------------------------------------------------------------- running it
function guideStart() {
  if (typeof unlock === 'function') unlock();
  GD.on = true; GD.i = -1; GD.steps = gdSteps(); GD.shopOnce = true;
  const orig = modeNewState; modeNewState = function () { const st = orig.apply(this, arguments); const i = st.motions.indexOf('pleasure'); if (i !== 0) { if (i > 0) st.motions.splice(i, 1); else st.motions.pop(); st.motions.unshift('pleasure'); } return st; };
  try { newRun({form: 'motions', tenets: false}); } finally { modeNewState = orig; }
  gdNext();
}
function guideStop() {
  GD.on = false; GD.wait = null; holdOff(); document.body.classList.remove('gd-on', 'gd-noinfo'); const c = $('gdCard'); if (c) c.classList.remove('show'); const s = $('gdSpot'); if (s) s.classList.remove('show');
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
  const g = typeof st.gag === 'function' ? st.gag() : st.gag; if (g) gdGag(g);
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
  const r = cv.getBoundingClientRect(), dpr = Math.min(document.body.classList.contains('mob') ? 1.5 : 2, devicePixelRatio || 1), w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  useCtx(GDV.C); const m = skModel('socrates');
  if (!m) { useCtx(G.main); if (SK.fail.socrates) c.classList.remove('fig3d'); return; }
  if (!GDV.ok) { GDV.ok = true; c.classList.add('fig3d'); GD.placed = false; gdPlace(); }
  const gl = G.gl, U = G.u, now = R.t, F = m.F; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // the clip: a talking gesture after another while he explains, then he idles; one-off clips return to idle
  const dur = k => { const cl = F.clips[k] || F.clips.idle, cut = SK_CUT[k]; return cut ? Math.min(cut[1], cl.dur) : cl.dur; }, el = now - GDV.t0;
  if (!GDV.loop && el >= dur(GDV.clip) - SK_FADE) { if (GDV.after) { const nx = GDV.after; GDV.after = null; gdPlay(nx, false); } else if (now < GDV.talkTill) gdPlay(SK_TALK[Math.floor(now * 7) % SK_TALK.length], false); else gdPlay('idle', true); }
  else if (GDV.loop && now < GDV.talkTill && !GDV.down) gdPlay('talk', false);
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
  const fx = gdFx(now); skDraw(m, skMatrix(m, 0, fx.y, 0, GDV.yaw + fx.yaw, fx.pitch, fx.roll, 1), {spec: .22, glow: .04, glowCol: [1, .9, .6]});
  useCtx(G.main);
}
// slapstick: clips plus a few whole-body tricks (hops, spins, a jittery tirade, a dramatic faint and recovery)
const GD_POKE = ['Excuse me.', 'I’m working.', 'Is that a question?', 'Ow. Define “ow”.', 'Hemlock was gentler.', 'Careful, I bruise like a Platonic Form.', 'Again? Fascinating.'];
function gdGag(g) { const now = R.t; const F = GDV; const set = (k, d) => { F.fx[k] = {t0: now, d}; };
  if (!F.fx) F.fx = {};
  if (g === 'hop') set('hop', .9);
  else if (g === 'shrug') { gdPlay('deny', false); set('hop', .5); }
  else if (g === 'point') gdPlay('point', false);
  else if (g === 'cheer') { gdPlay('cheer', false); set('hop', 1.2); }
  else if (g === 'spin') { gdPlay('cheer', false); set('spin', .9); }
  else if (g === 'rps') { gdPlay('argue', false); set('jit', 1.4); }
  else if (g === 'peer') { gdPlay('point', false); set('lean', 1.6); }
  else if (g === 'cast') { gdPlay('cast', false); set('hop', .6); }
  else if (g === 'faint') { F.talkTill = 0; gdPlay('fall', false); F.after = 'bow'; set('wob', 2.8); }
  else if (g === 'victory') { gdPlay('cheer', false); set('spin', 1.1); set('hop', 1.6); }
  else if (g === 'tantrum') { F.talkTill = 0; gdPlay('deny', false); set('jit', 1.6); set('hop', 1.6); F.after = 'fall'; }
}
function gdFx(now) { const o = {y: 0, yaw: 0, pitch: 0, roll: 0}, f = GDV.fx || {}; const k = n => { const e = f[n]; if (!e) return -1; const t = (now - e.t0) / e.d; return t >= 1 ? -1 : t; };
  let t; if ((t = k('hop')) >= 0) o.y = Math.abs(Math.sin(t * Math.PI * 3)) * .16 * (1 - t);
  if ((t = k('spin')) >= 0) o.yaw += t * t * (3 - 2 * t) * Math.PI * 2;
  if ((t = k('jit')) >= 0) { o.yaw += Math.sin(now * 38) * .22 * (1 - t); o.roll = Math.sin(now * 29) * .06 * (1 - t); }
  if ((t = k('lean')) >= 0) o.pitch = Math.sin(t * Math.PI) * .22;
  if ((t = k('wob')) >= 0 && t > .7) o.roll = Math.sin((t - .7) * 40) * .05 * (1 - t);
  return o; }
function gdPoke() { if (RM) return; const pool = ['hop', 'spin', 'faint', 'rps', 'shrug']; gdGag(pool[Math.floor(rnd() * pool.length)]); const b = $('gdBub'); if (!b) return;
  b.textContent = GD_POKE[Math.floor(rnd() * GD_POKE.length)]; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); if (typeof hapt === 'function') hapt('tick'); }
(function gdFigLoop(ts) { requestAnimationFrame(gdFigLoop); const now = ts / 1000, dt = Math.min(.05, now - (GDV.last || now)); GDV.last = now; if (GD.on) try { gdFigure(dt); } catch (e) { console.warn('guide figure', e); GDV.cv = null; } })(0);

if (typeof document !== 'undefined') {
  const css = `
#gdCard{position:fixed;z-index:70;left:50%;top:80px;width:min(440px,calc(100vw - 20px));box-sizing:border-box;display:none;gap:10px;padding:12px 14px 10px;background:linear-gradient(180deg,rgba(24,18,28,.97),rgba(14,11,18,.96));border:1px solid var(--gold);border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.6);transition:left .45s var(--ease,ease),top .45s var(--ease,ease)}
#gdCard.jump,body.rm #gdCard{transition:none}
#gdCard.show{display:flex}
#gdCard .gd-p{flex:none;width:54px;height:68px;border-radius:5px;object-fit:cover;object-position:50% 18%;border:1px solid var(--gold)}
#gdCard .gd-fig{display:none;position:absolute;left:0;bottom:2px;width:116px;height:210px;pointer-events:none}
#gdCard.fig3d .gd-fig{display:block}#gdCard.fig3d .gd-p{visibility:hidden;width:96px;height:1px}
#gdCard .gd-fig canvas{width:100%;height:100%;display:block;filter:drop-shadow(0 6px 8px rgba(0,0,0,.55));pointer-events:auto;cursor:pointer;touch-action:manipulation}
#gdCard .gd-bub{position:absolute;left:62%;top:4px;white-space:nowrap;font:italic 600 13px 'Cormorant Garamond',Georgia,serif;color:#1a1208;background:#f3e4c2;border-radius:10px;padding:3px 8px;opacity:0;transform:translateY(4px);pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.4)}
#gdCard .gd-bub.on{animation:gdBub 1.8s forwards}@keyframes gdBub{12%{opacity:1;transform:none}80%{opacity:1;transform:none}100%{opacity:0}}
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
body.mob #gdCard .gd-fig{width:88px;height:160px;bottom:2px}body.mob #gdCard.fig3d .gd-p{width:70px}
body.mob.land #gdCard{width:min(420px,52vw)}body.mob.land #gdCard .gd-x{max-height:40vh}
`;
  const stl = document.createElement('style'); stl.textContent = css; document.head.appendChild(stl);
  const mk = () => {
    const c = document.createElement('div'); c.id = 'gdCard'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Guide'); c.setAttribute('aria-live', 'polite');
    c.innerHTML = `<div class="gd-fig"><canvas aria-hidden="true" title="Poke Socrates"></canvas><span id="gdBub" class="gd-bub"></span></div><img class="gd-p" src="${portraitURL('socrates')}" alt=""><div class="gd-m"><div class="gd-who">Socrates, your guide<small>A guide in his manner: these words are the game’s, not his</small></div><div class="gd-x"></div><div class="gd-row"><span class="gd-n"></span><button type="button" class="gd-skip">Skip guide</button><button type="button" class="gd-next">Next</button></div></div>`;
    document.body.appendChild(c); GDV.cv = c.querySelector('.gd-fig canvas'); GDV.cv.addEventListener('pointerdown', e => { e.stopPropagation(); gdPoke(); }); const sp = document.createElement('div'); sp.id = 'gdSpot'; document.body.appendChild(sp);
    c.querySelector('.gd-next').onclick = () => { if (!GD.shown) return; if (typeof hapt === 'function') hapt('tick'); gdNext(); };
    c.querySelector('.gd-skip').onclick = () => guideStop();
    // a button on the title screen
    const row = $('bTCodex') && $('bTCodex').parentElement; if (row && !$('bGuide')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'bGuide'; b.textContent = 'Guided debate'; b.title = 'Learn the game in one debate, with Socrates as your guide'; b.onclick = guideStart; row.insertBefore(b, row.firstChild); }
    // the guided session's first crowd is fixed: two Abyss thinkers who argued Nay, Epictetus (Nay), and two loners with no view
    if (typeof rollShop === 'function') { const o = rollShop; rollShop = function () { if (GD.on && GD.shopOnce) { GD.shopOnce = false; return GD_SHOP.slice(); } return o.apply(this, arguments); }; }
    addEventListener('resize', () => { if (GD.on) gdPlace(); });
    requestAnimationFrame(gdPump);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mk); else mk();
}
