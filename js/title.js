'use strict';
// =====================================================================
// TITLE — the agora at dusk. A painted square (ui.title.far / farp) with an empty speaking platform, and on it two
// champions who really argued opposite sides of a motion, in 3D, disputing: one makes a point, a mote of argument
// crosses to the other, who gives ground and answers. Every ten seconds the pair dissolves and the next motion's
// rivals take the platform. Everything here is presentation only; nothing touches the simulation.
// The stage (painting, figures, effects) sits in one wrapper so the slow camera drift moves them together.
// =====================================================================
// where the platform's top surface is in each painting, as fractions of the image: centre x, y, half-width
const TITLE_STAGE = {far: {x: .505, y: .862, rx: .28}, farp: {x: .5, y: .78, rx: .37}};
// each motion's rivals on the platform: [motion, Aye champion, Nay champion]
const TITLE_PAIRS = [['state', 'hobbes', 'proudhon'], ['god', 'aquinas', 'russell'], ['markets', 'smith', 'marx'], ['certainty', 'descartes', 'hume'],
  ['freewill', 'sartre', 'spinoza'], ['history', 'hegel', 'popper'], ['desire', 'schopenhauer', 'nietzsche'], ['pleasure', 'epicurus', 'marcus'],
  ['death', 'camus', 'socrates'], ['self', 'kant', 'buddha'], ['morality', 'confucius', 'zhuangzi'], ['reason', 'leibniz', 'locke'], ['nature', 'rousseau', 'machiavelli']];
const TS = {on: false, C: null, cv: null, fx: null, i: 0, t: 0, last: 0, pair: null, motes: [], embers: [], beat: 0, img: null};
const TS_CYCLE = 10, TS_FADE = 1.1;
globalThis.titleStage = TS; // js/title-beasts.js stands a Bestiary creature on the left podium using this layout (Will, Dec 13)

function titlePairs() { return TITLE_PAIRS.filter(([m, a, b]) => MOTM[m] && CHM[a] && CHM[b] && MOTM[m].st[a] && MOTM[m].st[a][0] === 'A' && MOTM[m].st[b] && MOTM[m].st[b][0] === 'N'); }
function titleInit() {
  if (TS.cv) return; const st = $('tstage'); if (!st) return;
  TS.cv = $('tgl'); TS.fx = $('tfx'); TS.g = TS.fx.getContext('2d');
  if (G.ok) { try { TS.C = ctxMake(TS.cv); } catch (e) { TS.C = null; } if (TS.C) TS.C.det = PF.form === 'desktop' ? FIG_DET.view : FIG_DET.board; }
  if (!TS.C) TS.cv.style.display = 'none';
  TS.list = titlePairs(); TS.i = Math.floor(Math.random() * TS.list.length);
  addEventListener('resize', () => { if (TS.on) titleLayout(); });
}
function titleShow() {
  titleInit(); TS.on = true; TS.t = 0; TS.last = 0; TS.motes.length = 0; titleLayout(); titlePair(TS.list[TS.i % TS.list.length]);
  const el = $('title'); el.classList.remove('lit', 'done'); void el.offsetWidth; el.classList.add('lit'); clearTimeout(TS.doneT); TS.doneT = setTimeout(() => el.classList.add('done'), 3200); // then the entrance styles are dropped, so nothing keeps repainting // replays the logo's entrance
}
function titleHide() { TS.on = false; }
// fit the painting (cover, centred) and find the platform on screen
function titleLayout() {
  const W = innerWidth, H = innerHeight, tall = H > W * 1.1, key = tall ? 'farp' : 'far', im = assetImg('ui.title.' + key) || assetImg('ui.title.far');
  const bg = $('tbg'); if (im && TS.img !== im) { TS.img = im; bg.style.backgroundImage = `url(${im.src})`; }
  const iw = im ? im.naturalWidth || im.width : 16, ih = im ? im.naturalHeight || im.height : 9, s = Math.max(W / iw, H / ih), fw = iw * s, fh = ih * s, ox = (W - fw) / 2, oy = (H - fh) / 2;
  const P = TITLE_STAGE[im === assetImg('ui.title.farp') ? 'farp' : 'far'];
  TS.plat = {x: ox + P.x * fw, y: oy + P.y * fh, rx: P.rx * fw}; TS.W = W; TS.H = H; TS.tall = tall;
  $('tstage').style.transformOrigin = `${TS.plat.x}px ${TS.plat.y}px`;
  // phones draw the title's figures at a modest resolution: the painting carries the detail, and the GPU stays cool
  const dpr = Math.min(PF.form === 'desktop' ? 2 : 1.35, devicePixelRatio || 1) * (Q() === QUALITY.low ? .75 : 1);
  for (const c of [TS.cv, TS.fx]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } TS.dpr = dpr;
  // the two speakers stand either side of the platform's centre; a narrow screen brings them closer
  const sep = Math.min(TS.plat.rx * (tall ? .56 : .58), W * (tall ? .27 : .2));
  TS.feet = [[TS.plat.x - sep, TS.plat.y - TS.plat.rx * .02], [TS.plat.x + sep, TS.plat.y - TS.plat.rx * .02]];
  TS.figH = Math.min(H * (tall ? .21 : .37), W * (tall ? .5 : .3));
  $('title').style.setProperty('--capy', Math.round(TS.plat.y - TS.figH * 1.1) + 'px');
}
function titlePair(p) {
  const [mid, a, b] = p; TS.pair = {m: MOTM[mid], u: [titleUnit(a, 0), titleUnit(b, 1)]};
  if (TS.C) { const c = G.cur; useCtx(TS.C); const pre = id => typeof skAsset === 'function' && skAsset(id) ? skModel(id) : fig(id); pre(a); pre(b); const n = TS.list[(TS.i + 1) % TS.list.length]; pre(n[1]); pre(n[2]); useCtx(c); } // the next pair builds while this one argues
  // the left podium belongs to the Bestiary: each new motion brings the next rigged creature (js/title-beasts.js), the right keeps the philosopher
  const TB = globalThis.titleBeast; if (TB && TS.t > 0) TB.next();
  const tq = $('tq'); if (tq) tq.textContent = MOTM[mid].q; // the small line inside The Philosophers' panel on the opening choice
  const cap = $('tcap'); if (cap) { cap.querySelector('.q').textContent = MOTM[mid].q; const nm = cap.querySelectorAll('.nm');
    nm[0].innerHTML = TB && TB.name ? `<b style="--fc:#4fb89a">${TB.name}</b><i>Bestiary</i>` : `<b style="--fc:${FACTIONS[CHM[a].f].col}">${CHM[a].short}</b><i>Aye</i>`; nm[1].innerHTML = `<i>Nay</i><b style="--fc:${FACTIONS[CHM[b].f].col}">${CHM[b].short}</b>`;
  }
}
function titleUnit(id, side) { return {id, d: CHM[id], side, ph: side * 2.1 + Math.random(), dead: false, lunge: 0, rec: 0, castT: 0, stun: 0, lev: 0, x: 0, z: 0, lx: side ? -1 : 1, lz: 0, rx: side ? 1 : -1, rz: 0, rng: 3}; }

// called from render(): while the title is up it replaces the board's frame entirely (the board is hidden behind it)
function titleRender() {
  if (!TS.on || S.mode !== 'title') return false;
  // a dialog over the title (form of session, Codex, settings) holds the scene still, so the blur behind it costs nothing
  if (['formPick', 'codex', 'settings'].some(id => { const e = document.getElementById(id); return e && e.classList.contains('show'); })) { TS.last = 0; return true; }
  // on phones the title runs at 30 frames a second (every other frame is skipped; the scene moves slowly)
  if (PF.form !== 'desktop' && (TS.skip = !TS.skip)) return true;
  const now = R.t, dt = TS.last ? clamp(now - TS.last, 0, .1) : 0; TS.last = now; TS.t += dt; const still = RM;
  if (!TS.pair) return true;
  // the cycle: fade in, dispute, fade out, next pair
  const ct = TS.t % TS_CYCLE; if (TS.t >= TS_CYCLE) { TS.t -= TS_CYCLE; TS.i++; titlePair(TS.list[TS.i % TS.list.length]); }
  const fade = ct < TS_FADE ? 1 - ct / TS_FADE : ct > TS_CYCLE - TS_FADE ? (ct - (TS_CYCLE - TS_FADE)) / TS_FADE : 0;
  const [A, B] = TS.pair.u;
  for (const u of TS.pair.u) { u.lunge = Math.max(0, u.lunge - dt / .75); u.rec = Math.max(0, u.rec - dt / .6); u.castT = Math.max(0, u.castT - dt); u.lev = Math.max(0, u.lev - dt * .8); }
  // the exchange: a point every 1.6 s, alternating, the second speaker answering with more force near the end
  if (!still && ct > 1.4 && ct < TS_CYCLE - 1.6) { const beat = Math.floor((ct - 1.4) / 1.6); if (beat !== TS.beat) { TS.beat = beat; const sp = TS.pair.u[beat % 2], other = TS.pair.u[1 - beat % 2];
      if (beat === 4) sp.castT = .5; else sp.lunge = 1; TS.motes.push({from: sp.side, t: 0, big: beat === 4, hit: other}); } } else if (ct < 1.4) TS.beat = -1;
  for (let i = TS.motes.length - 1; i >= 0; i--) { const m = TS.motes[i]; m.t += dt / .7; if (m.t >= 1 && !m.done) { m.done = true; m.hit.rec = m.big ? 1 : .6; } if (m.t > 1.5) TS.motes.splice(i, 1); }
  const cap = $('tcap'), co = (1 - fade) ** 1.5; if (Math.abs((TS.capO ?? -1) - co) > .02) { TS.capO = co; cap.style.opacity = co.toFixed(2); const tq = $('tq'); if (tq) tq.parentElement.style.opacity = (.3 + .7 * co).toFixed(2); }
  const heads = titleGL(fade);
  titleFX(dt, fade, heads);
  return true;
}
// the figures, in their own GL context; returns each speaker's chest point on screen (for the cords and motes)
function titleGL(fade) {
  const out = [], C = TS.C; if (!C) return TS.feet.map(f => [f[0], f[1] - TS.figH * .62]);
  useCtx(C); const gl = G.gl, U = G.u, w = TS.cv.width, h = TS.cv.height, dpr = TS.dpr; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform3fv(U.uAmb, [.3, .26, .3]); gl.uniform3fv(U.uKeyDir, vnorm([.35, -.55, -.75])); gl.uniform3fv(U.uKeyCol, [1, .78, .52]); gl.uniform3fv(U.uRimCol, [.7, .42, .55]);
  const LP = new Float32Array(48), LC = new Float32Array(48); const fl = .85 + .15 * Math.sin(R.t * 9) * Math.sin(R.t * 5.3);
  LP.set([-2.2, 1.6, -1.2, 6], 0); LC.set([1, .6, .3, .5 * fl], 0); LP.set([2.2, 1.6, -1.2, 6], 4); LC.set([1, .6, .3, .5 * fl], 4); LP.set([0, 2.4, 2.6, 7], 8); LC.set([.55, .5, .8, .35], 8);
  gl.uniform4fv(U.uLP, LP); gl.uniform4fv(U.uLC, LC); gl.uniform1i(U.uNL, 3); gl.uniform1f(U.uImpact, 0); gl.uniform1i(U.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.uniform4f(U.uBack, 0, 0, 0, 0); gl.uniform1f(U.uDetK, 0);
  const asp = w / h, fov = .5, tf = 1 / Math.tan(fov / 2);
  for (const u of TS.pair.u) {
    const beast = u.side === 0 && globalThis.titleBeast && globalThis.titleBeast.on; // the creature is drawn by js/title-beasts.js; only its podium here
    const sk = beast ? null : typeof skModel === 'function' ? skModel(u.id) : null, f = sk || beast ? null : fig(u.id); if (!f && !sk && !beast) { out.push([TS.feet[u.side][0], TS.feet[u.side][1] - TS.figH * .62]); continue; }
    const ht = beast ? 1.4 : (sk ? SK_H : f.top * f.scale * FIG_SCALE) + .15, D = ht * tf / 2 / (TS.figH / TS.H), el = .1, tgt = [0, ht * .5, 0], eye = [0, tgt[1] + Math.sin(el) * D, Math.cos(el) * D];
    const n = .2, fa = 60, P = new Float32Array([tf / asp, 0, 0, 0, 0, tf, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]);
    const z = vnorm(vsub(eye, tgt)), x = vnorm(vcross([0, 1, 0], z)), y = vcross(z, x), V = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -vdot(x, eye), -vdot(y, eye), -vdot(z, eye), 1]);
    // shift the picture in clip space so this figure's feet land on its spot on the platform
    const PV = M4.mul(P, V), q = [PV[12], PV[13], PV[15]], nx = q[0] / q[2], ny = q[1] / q[2], tx = TS.feet[u.side][0] / TS.W * 2 - 1, ty = 1 - TS.feet[u.side][1] / TS.H * 2, dx = tx - nx, dy = ty - ny;
    P[8] -= dx; P[9] -= dy; // w = −z_eye, so this adds dx·w to x and dy·w to y in clip space: a pure shift on screen
    gl.uniformMatrix4fv(U.uP, false, P); gl.uniformMatrix4fv(U.uV, false, V); gl.uniform3fv(U.uCam, eye);
    const yaw = (u.side ? -1 : 1) * (TS.tall ? .9 : 1.05) + Math.sin(R.t * .5 + u.ph) * .03;
    const pr = beast ? 2.3 : 1.3, ph = beast ? .04 : .15; // a creature stands on a broad, flat disc so big legs never hang off the edge (Will, Dec 13)
    gl.uniform1f(U.uMode, 2.5); drawMesh(pedMesh([.8, .76, .7], null, 2), M4.trs(0, 0, 0, yaw, 0, 0, pr, ph / .122, pr), {spec: .5, dis: fade});
    if (beast) { out.push([TS.feet[0][0] + TS.figH * .12, TS.feet[0][1] - TS.figH * .62]); continue; }
    const fo = {spec: .24, dis: fade, glow: u.castT > 0 ? .5 * Math.sin(Math.PI * clamp(u.castT / .5, 0, 1)) : 0, glowCol: [1, .82, .45], edge: hex2rgb(FACTIONS[u.d.f].col).map(v => v / 255)};
    if (sk && !u.sk) u.sk = {clip: 'idle', loop: true, t0: R.t - (u.ph || 0) * 3, fade: -9, lastHit: -9, talkN: Math.floor((u.ph || 0) * 7), bowed: true}; // no bow here: the close framing clipped it
    if (sk) { const mode = S.mode; S.mode = 'battle'; skPose(sk, u, R.t); S.mode = mode; skDraw(sk, skMatrix(sk, 0, .15, 0, yaw, 0, 0, 1), fo); } // an animated champion: bow, gestures, reeling back
    else {
    gl.uniform1f(U.uMode, 2); gl.bindTexture(gl.TEXTURE_2D, f.tex);
    const sc = FIG_SCALE * f.scale; let px = 0, pz = 0, pitch = 0;
    if (u.lunge > 0) { const k = Math.sin(Math.PI * (1 - u.lunge)); px += Math.sin(yaw) * k * .06; pz += Math.cos(yaw) * k * .06; pitch += k * .08; }
    if (u.rec > 0) { px -= Math.sin(yaw) * u.rec * .05; pz -= Math.cos(yaw) * u.rec * .05; pitch -= u.rec * .07; }
    const M = M4.mul(M4.trs(px, .15, pz, yaw, pitch, 0, sc, sc, sc), M4T(0, -f.base, 0));
    drawFigParts(f, M, figAnim(u, f), fo); }
    // the chest point on screen
    const cp = [Math.sin(yaw) * .12, .15 + ht * .62, Math.cos(yaw) * .12], PVc = M4.mul(P, V), cw = PVc[3] * cp[0] + PVc[7] * cp[1] + PVc[11] * cp[2] + PVc[15];
    out.push([((PVc[0] * cp[0] + PVc[4] * cp[1] + PVc[8] * cp[2] + PVc[12]) / cw + 1) / 2 * TS.W, (1 - (PVc[1] * cp[0] + PVc[5] * cp[1] + PVc[9] * cp[2] + PVc[13]) / cw) / 2 * TS.H]);
  }
  useCtx(G.main); return out;
}
// the 2D layer: light on the platform, the cord between the speakers, motes of argument, embers from the braziers
function titleFX(dt, fade, ch) {
  const g = TS.g, W = TS.W, H = TS.H, dpr = TS.dpr, t = R.t, low = Q() === QUALITY.low, vis = 1 - fade; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  // a pool of warm light where they stand, and a contact shadow is already in the painting
  const P = TS.plat; let gr = g.createRadialGradient(P.x, P.y, 0, P.x, P.y, P.rx * 1.1); gr.addColorStop(0, `rgba(255,190,120,${.16 + .04 * Math.sin(t * 1.3)})`); gr.addColorStop(1, 'rgba(255,170,90,0)');
  g.save(); g.translate(P.x, P.y); g.scale(1, .3); g.translate(-P.x, -P.y); g.fillStyle = gr; g.fillRect(P.x - P.rx * 1.2, P.y - P.rx * 1.2, P.rx * 2.4, P.rx * 2.4); g.restore();
  // the cord: a fine gilt thread that sags between them and tightens as they argue
  const [a, b] = ch, TB = globalThis.titleBeast;
  // a ranged creature's bolt flies across and bursts on the philosopher (Will, Dec 13)
  if (TB && TB.on && TB.shot && a && b) { const k = (performance.now() / 1000 - TB.shot.at) / .45, c = TB.shot.col;
    if (k > 0 && k < 1) { const x0 = a[0] + TS.figH * .1, y0 = a[1] - TS.figH * .35, x = lerp(x0, b[0], k), y = lerp(y0, b[1], k) - Math.sin(k * Math.PI) * TS.figH * .05;
      for (let j = 5; j >= 0; j--) { const kk = Math.max(0, k - j * .04), z = (18 - j * 2.4) * (1 + .2 * Math.sin(t * 40)); g.globalAlpha = vis * (1 - j / 6); g.drawImage(glowSpr(c), lerp(x0, b[0], kk) - z, lerp(y0, b[1], kk) - Math.sin(kk * Math.PI) * TS.figH * .05 - z, z * 2, z * 2); }
      g.globalAlpha = vis; g.drawImage(glowSpr('#ffffff'), x - 7, y - 7, 14, 14); g.globalAlpha = 1; }
    else if (k >= 1 && k < 2.2) { const k2 = (k - 1) / 1.2, r = 14 + k2 * 70; g.globalAlpha = vis * (1 - k2); g.drawImage(glowSpr(c), b[0] - r, b[1] - r, r * 2, r * 2);
      g.strokeStyle = c; g.lineWidth = 3 * (1 - k2); g.beginPath(); g.ellipse(b[0], b[1], r * .8, r * .5, 0, 0, TAU); g.stroke(); g.globalAlpha = 1;
      if (!TB.shot.hit) { TB.shot.hit = true; const u = TS.pair.u[1]; if (u) u.knock = .35; } }
    else if (k >= 2.2) TB.shot = null; }
  // no cord between a creature and the philosopher (Will, Dec 13)
  if (a && b && vis > .02 && !(TB && TB.on)) { const tight = TS.pair.u.some(u => u.lunge > 0 || u.castT > 0) ? 1 : 0; TS.tight = lerp(TS.tight || 0, tight, Math.min(1, dt * 3));
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + (1 - TS.tight) * H * .03 + Math.sin(t * 1.1) * 3;
    for (const [lw, al] of [[5, .08], [1.4, .5]]) { g.strokeStyle = `rgba(255,214,140,${al * vis})`; g.lineWidth = lw; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(mx, my, b[0], b[1]); g.stroke(); }
    const lz = 6 + 3 * Math.sin(t * 2); g.globalAlpha = vis; g.drawImage(glowSpr('#ffd890'), mx - lz * 2, (a[1] + b[1] + 2 * my) / 4 - lz * 2, lz * 4, lz * 4); g.globalAlpha = 1;
    // motes of argument run along it
    for (const m of TS.motes) { const k = clamp(m.t, 0, 1), s = m.from ? 1 - k : k, x = (1 - s) * (1 - s) * a[0] + 2 * (1 - s) * s * mx + s * s * b[0], y = (1 - s) * (1 - s) * a[1] + 2 * (1 - s) * s * my + s * s * b[1];
      if (m.t <= 1) { const z = (m.big ? 16 : 10) * (1 + .3 * Math.sin(t * 20)); g.globalAlpha = vis; g.drawImage(glowSpr(m.big ? '#fff0c0' : '#ffc870'), x - z, y - z, z * 2, z * 2); g.globalAlpha = 1; }
      else { const k2 = (m.t - 1) / .5, r = 10 + k2 * 40; g.strokeStyle = `rgba(255,220,150,${(1 - k2) * .6 * vis})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, r, r * .55, 0, 0, TAU); g.stroke(); } } }
  // embers drifting up from the painting's braziers and dust in the light
  if (!low && !RM) { const n = PF.form === 'desktop' ? 60 : 32; while (TS.embers.length < n) TS.embers.push({x: Math.random() * W, y: H * (.4 + Math.random() * .6), vy: -(8 + Math.random() * 22), vx: (Math.random() - .5) * 8, s: .6 + Math.random() * 1.6, ph: Math.random() * TAU, a: Math.random()});
    for (const e of TS.embers) { e.y += e.vy * dt; e.x += (e.vx + Math.sin(t * .8 + e.ph) * 6) * dt; if (e.y < -10) { e.y = H + 10; e.x = Math.random() * W; }
      const z = 2 + e.s * 2.5, al = (.25 + .35 * Math.sin(t * 1.7 + e.ph) ** 2) * clamp(e.y / H * 1.4, 0, 1); g.globalAlpha = al; g.drawImage(glowSpr(e.s > 1.6 ? '#ffb050' : '#ffd8a0'), e.x - z, e.y - z, z * 2, z * 2); } g.globalAlpha = 1; }
  g.globalCompositeOperation = 'source-over';
}
