'use strict';
// =====================================================================
// SKIN3D — champions as rigged, animated 3D models (made with Meshy from their
// paintings; see tools/meshy.js and tools/glb-pack.js). A model replaces the
// sculpted figurine where art/m/<id>.agm is in the manifest; every other
// champion keeps its figurine. Models are drawn by the figure shader in gl3d.js
// with GPU skinning (uB bones, aJ/aWt attributes), lit like the figurines.
//
// Clips (all from the Meshy library, retargeted to each rig):
//   idle · talk, argue, point, deny (the four ways of making a case) · bow ·
//   hit · cheer · fall · cast. Presentation only: nothing here touches the simulation.
// =====================================================================
const SK = {files: {}, pend: {}, fail: {}};
const SK_H = 1.2;            // model height in world units, the same as a sculpted figurine
const SK_FADE = .22;        // seconds to cross-fade between clips
const SK_TALK = ['talk', 'argue', 'point', 'deny'];

function skAsset(id) { const a = typeof ASSETS !== 'undefined' && ASSETS.byId[`champ.${id}.model`]; return a && a.status === 'present' ? a : null; }
// the loaded model for this context, or null (starting the load on first ask)
function skModel(id, C = G.cur) {
  if (!G.ok || !C || SK.fail[id]) return null; const m = C.sk && C.sk[id]; if (m) return m.ready ? m : null;
  const a = skAsset(id); if (!a) return null;
  (C.sk = C.sk || {})[id] = {ready: false}; skLoad(id, a, C); return null; }
async function skFile(id, a) { // parsed once, uploaded per GL context
  if (SK.files[id]) return SK.files[id];
  if (!SK.pend[id]) SK.pend[id] = (async () => {
    const r = await fetch(assetURL(a.path)); if (!r.ok) throw new Error('model ' + r.status); let buf = await r.arrayBuffer();
    if (new Uint8Array(buf, 0, 2)[0] === 0x1f && new Uint8Array(buf, 0, 2)[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const dv = new DataView(buf); if (String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== 'AGM1') throw new Error('not a model file');
    const hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), o = 8 + hl;
    const blob = (k, T) => { const [off, len] = H.blobs[k]; return new T(buf, o + off, len / T.BYTES_PER_ELEMENT); };
    const im = await loadImg(a.texture);
    const F = {H, im, pos: blob('pos', Int16Array), nor: blob('nor', Int8Array), uv: blob('uv', Uint16Array), jnt: blob('jnt', Uint8Array), wgt: blob('wgt', Uint8Array), idx: blob('idx', Uint16Array), ibm: blob('ibm', Float32Array), clips: {}};
    for (const c of H.clips) F.clips[c.name] = {dur: c.dur, n: c.frames, rot: blob('rot.' + c.name, Int16Array), tra: blob('tra.' + c.name, Float32Array)};
    // the shared emotes (dances, the flop): every rig has the same joints, so the rotations carry over and the hips' height is rescaled
    const E = await skEmotes().catch(() => null);
    if (E && E.H.joints.join() === H.joints.map(j => j.name).join()) { const k = (H.joints[H.root].t[1] || E.H.hipY) / (E.H.hipY || 1);
      for (const c in E.clips) if (!F.clips[c]) { const e = E.clips[c]; F.clips[c] = {...e, tra: e.tra.map(v => v * k)}; } }
    const q = H.q; F.deq = new Float32Array([q[3], 0, 0, 0, 0, q[3], 0, 0, 0, 0, q[3], 0, q[0], q[1], q[2], 1]); // int16 positions back to metres
    // normalise: feet on the ground, centred, SK_H tall
    const lo = H.lo, hi = H.hi; F.k = SK_H / (hi[1] - lo[1]); F.off = [-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2];
    return (SK.files[id] = F); })();
  return SK.pend[id]; }
// the shared clip pack (art/m/_emotes.agm, tools/glb-pack.js --clips-only), fetched once
let SK_EMO = null;
function skEmotes() { const a = typeof ASSETS !== 'undefined' && ASSETS.byId['anim.emotes']; if (!a || a.status === 'missing') return Promise.resolve(null);
  return SK_EMO || (SK_EMO = (async () => { const r = await fetch(assetURL(a.path)); if (!r.ok) throw new Error('emotes ' + r.status); let buf = await r.arrayBuffer();
    if (new Uint8Array(buf)[0] === 0x1f) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const dv = new DataView(buf), hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), o = 8 + hl;
    const blob = (k, T) => { const [off, len] = H.blobs[k]; return new T(buf, o + off, len / T.BYTES_PER_ELEMENT); }, clips = {};
    for (const c of H.clips) clips[c.name] = {dur: c.dur, n: c.frames, rot: blob('rot.' + c.name, Int16Array), tra: blob('tra.' + c.name, Float32Array)};
    return {H, clips}; })()); }
const SK_DANCE = ['dance1', 'dance2', 'dance3', 'dance4'];
const SK_WIN = ['breakdance', 'breakdance', 'dance1', 'breakdance', 'dance3', 'breakdance', 'dance4']; // what winners do on the result screen: mostly breakdancing
async function skLoad(id, a, C) {
  try {
    const F = await skFile(id, a); if (F.H.joints.length > SK_MAXJ) throw new Error(`${F.H.joints.length} bones, the shader takes ${SK_MAXJ}`);
    const gl = C.gl, mk = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (F.im) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, F.im); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 190, 170, 255]));
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const nj = F.H.joints.length, nv = F.H.nv;
    Object.assign(C.sk[id], {F, tex, nj, pos: mk(F.pos), nor: mk(F.nor), uv: mk(F.uv), jnt: mk(F.jnt), wgt: mk(F.wgt), idx: mk(F.idx, gl.ELEMENT_ARRAY_BUFFER), n: F.idx.length,
      bones: new Float32Array(SK_MAXJ * 16), ready: true, nv});
  } catch (e) { console.warn('3D model unavailable for', id, e); SK.fail[id] = true; }
}

// ---------------------------------------------------------------- pose
// local pose of clip c at time t into q (quaternions, nj x 4) and the root's translation tr
function skSample(F, c, t, loop, q, tr) {
  const C = F.clips[c] || F.clips.idle, nj = F.H.joints.length; let x = (loop ? ((t % C.dur) + C.dur) % C.dur : Math.min(t, C.dur)) * F.H.fps;
  let i = Math.floor(x), k = x - i; if (i >= C.n - 1) { i = C.n - 1; k = 0; } const i2 = Math.min(C.n - 1, i + 1);
  for (let j = 0; j < nj; j++) { const a = (i * nj + j) * 4, b = (i2 * nj + j) * 4; let d = 0; for (let c4 = 0; c4 < 4; c4++) d += C.rot[a + c4] * C.rot[b + c4]; const s = d < 0 ? -1 : 1;
    let l = 0; for (let c4 = 0; c4 < 4; c4++) { const v = C.rot[a + c4] * (1 - k) + C.rot[b + c4] * k * s; q[j * 4 + c4] = v; l += v * v; } l = 1 / Math.sqrt(l || 1); for (let c4 = 0; c4 < 4; c4++) q[j * 4 + c4] *= l; }
  for (let c3 = 0; c3 < 3; c3++) tr[c3] = C.tra[i * 3 + c3] * (1 - k) + C.tra[i2 * 3 + c3] * k;
  // root motion: champions stay on their plinths. Steps and drift are taken out; a reel or a fall keeps a little of its travel
  const rk = SK_ROOT[c] || 0, lim = SK_ROOTLIM * rk; for (const a of [0, 2]) { const d = (tr[a] - C.tra[a]) * rk; tr[a] = C.tra[a] + Math.max(-lim, Math.min(lim, d)); } }
const SK_ROOT = {hit: .5, fall: .6, flop: .5, cheer: .3, cast: .3}, SK_ROOTLIM = .3; // share of the clip's own travel kept, and its cap in metres
function skBlend(q, tr, q2, tr2, w, nj) { // nlerp q towards q2 by w
  for (let j = 0; j < nj; j++) { let d = 0; for (let c = 0; c < 4; c++) d += q[j * 4 + c] * q2[j * 4 + c]; const s = d < 0 ? -1 : 1; let l = 0;
    for (let c = 0; c < 4; c++) { const v = q[j * 4 + c] * (1 - w) + q2[j * 4 + c] * w * s; q[j * 4 + c] = v; l += v * v; } l = 1 / Math.sqrt(l || 1); for (let c = 0; c < 4; c++) q[j * 4 + c] *= l; }
  for (let c = 0; c < 3; c++) tr[c] = tr[c] * (1 - w) + tr2[c] * w; }
// bone matrices (world x inverse bind) for the shader
function skBones(m, q, tr) {
  const F = m.F, H = F.H, nj = m.nj, W = m.W || (m.W = Array.from({length: nj}, () => new Float32Array(16)));
  for (let j = 0; j < nj; j++) { const J = H.joints[j], t = j === H.root ? tr : J.t, L = qtrs(t, q.subarray(j * 4, j * 4 + 4), J.s);
    W[j] = J.parent >= 0 ? M4.mul(W[J.parent], L) : M4.mul(H.pre, L); m.bones.set(M4.mul(M4.mul(W[j], F.ibm.subarray(j * 16, j * 16 + 16)), F.deq), j * 16); } }
function qtrs(t, q, s) { const [x, y, z, w] = q, m = new Float32Array(16);
  m[0] = (1 - 2 * (y * y + z * z)) * s[0]; m[1] = 2 * (x * y + z * w) * s[0]; m[2] = 2 * (x * z - y * w) * s[0];
  m[4] = 2 * (x * y - z * w) * s[1]; m[5] = (1 - 2 * (x * x + z * z)) * s[1]; m[6] = 2 * (y * z + x * w) * s[1];
  m[8] = 2 * (x * z + y * w) * s[2]; m[9] = 2 * (y * z - x * w) * s[2]; m[10] = (1 - 2 * (x * x + y * y)) * s[2];
  m[12] = t[0]; m[13] = t[1]; m[14] = t[2]; m[15] = 1; return m; }

// ---------------------------------------------------------------- what each champion is doing
// The state lives on the unit (u.sk) and is driven by the presentation signals the duel already sets:
// lunge (making a point), rec (struck by an argument), castT (a move), lev (the winners' celebration), dead.
// the part of a long clip worth playing in a duel: [start, end] in seconds
const SK_CUT = {strike: [0, 1.5], bow: [1.3, 3.9], argue: [0, 5.2], deny: [0, 4.2], fall: [1.2, 4.4]};
// some clips play faster than authored: the opening bow is a quick nod, not a curtain call
const SK_RATE = {bow: 2};
const skTime = (s, now) => s.rate ? s.c0 + (now - s.ts) * s.rate : now - s.t0;
function skPlay(s, clip, loop, now) { if (s.clip === clip && loop) return; s.pclip = s.clip; s.pt = skTime(s, now); s.prate = s.rate || 1; s.ploop = s.loop; s.fade = now; s.clip = clip; s.loop = loop;
  const c0 = SK_CUT[clip] ? SK_CUT[clip][0] : 0; s.t0 = now - c0; s.rate = SK_RATE[clip] || 0; s.c0 = c0; s.ts = now; }
function skDrive(u, F, now) {
  const s = u.sk || (u.sk = {clip: 'idle', loop: true, t0: now - (u.ph || 0) * 3, fade: -9, lastHit: -9, talkN: Math.floor((u.ph || 0) * 7)});
  const battle = S.mode === 'battle', dur = c => SK_CUT[c] ? Math.min(SK_CUT[c][1], (F.clips[c] || F.clips.idle).dur) : (F.clips[c] || F.clips.idle).dur, el = now - s.t0;
  const edge = (k, v) => { const was = s['_' + k] || 0; s['_' + k] = v; return v > was + .05; };
  const argued = (u.exp || 0) !== (s._exp ?? (u.exp || 0)); s._exp = u.exp || 0; // a duellist making a point (argue() counts them)
  const lunge = edge('lunge', u.lunge || 0) || argued, rec = edge('rec', u.rec || 0), cast = edge('cast', u.castT || 0), lev = edge('lev', u.lev || 0);
  if (u.dead && u.slump) { if (!s.frozen) { skPlay(s, 'idle', true, now); s.rate = .3; s.c0 = 0; s.ts = now; s.frozen = true; } return s; } // Parliament: the persuaded sit back, breathing slowly (a still frame read as a statue frozen mid-tilt)
  if (u.dead) { if (s.clip !== 'fall' && s.clip !== 'flop') skPlay(s, F.clips.flop && (u.uid || 0) % 3 === 1 ? 'flop' : 'fall', false, now); return s; } // one in three goes down like a landed salmon
  if (!battle) { s.bowed = false;
    // the winners dance on the result screen; between debates a thinker now and then vibes for a few seconds
    if (S.mode === 'result' && typeof B !== 'undefined' && B.winTeam === u.team && !u.bench && F.clips.dance1) { const w = SK_WIN[(u.uid || 0) % SK_WIN.length], d = F.clips[w] ? w : SK_DANCE[(u.uid || 0) % SK_DANCE.length]; if (s.clip !== d) skPlay(s, d, true, now); return s; }
    if (s.vibe) { if (now < s.vibe && S.mode === 'shop') return s; s.vibe = 0; skPlay(s, 'idle', true, now); return s; }
    if (S.mode === 'shop' && F.clips.dance1 && u.id) { if (!s.nextVibe) s.nextVibe = now + 8 + Math.random() * 30;
      else if (now > s.nextVibe) { s.nextVibe = now + 30 + Math.random() * 60; const d = SK_DANCE[Math.floor(Math.random() * SK_DANCE.length)]; skPlay(s, d, false, now); s.vibe = now + Math.min(4.2, dur(d)); return s; } }
    if (s.clip !== 'idle' && (!s.loop || s.clip === 'cheer' || SK_DANCE.includes(s.clip))) skPlay(s, 'idle', true, now); return s; }
  if (!s.bowed && !u.bench) { s.bowed = true; skPlay(s, 'bow', false, now); s.keep = now + (dur('bow') - SK_CUT.bow[0]) / SK_RATE.bow - SK_FADE; return s; }   // a duel opens with a quick bow to the opponent
  if (s.clip === 'bow' && u.mv) { s.keep = 0; skPlay(s, 'idle', true, now); return s; } // nobody walks while bowing: the step cuts it short
  if (lev) { skPlay(s, 'cheer', false, now); s.keep = now + dur('cheer'); return s; }
  if (s.keep > now) return s;
  if (cast) { skPlay(s, 'cast', false, now); s.keep = now + Math.min(dur('cast'), 2.2); return s; }
  if (rec && now - s.lastHit > 1.4 && (u.rec || 0) > .5) { s.lastHit = now; skPlay(s, 'hit', false, now); s.keep = now + Math.min(dur('hit'), 1.1); return s; }
  // close-range thinkers throw a punch (a Meshy strike clip, where the model has one); the rest keep gesturing
  if (lunge && parlOn() && now - (s.lastStrike || -9) > 1.1) { const c = {thrust: 'point', push: 'cast', palm: 'cast', point: 'point'}[parlPose(u)]; if (F.clips[c]) { s.lastStrike = s.engaged = now; skPlay(s, c, false, now); s.keep = now + Math.min(dur(c), 1.1) - SK_FADE; return s; } }
  if (lunge && u.rng <= 1 && F.clips.strike && now - (s.lastStrike || -9) > .9) { s.lastStrike = s.engaged = now; skPlay(s, 'strike', false, now); s.keep = now + Math.min(dur('strike'), 1.25) - SK_FADE; return s; }
  if (lunge) s.engaged = now;
  const talking = s.engaged && now - s.engaged < 3;
  if (SK_TALK.includes(s.clip)) { if (el >= dur(s.clip) - SK_FADE || !talking && el > 1.2) { if (talking) skPlay(s, SK_TALK[++s.talkN % SK_TALK.length], false, now); else skPlay(s, 'idle', true, now); } return s; }
  if (talking) { skPlay(s, SK_TALK[++s.talkN % SK_TALK.length], false, now); return s; }
  if (!s.loop && el >= dur(s.clip) - SK_FADE) skPlay(s, 'idle', true, now);
  return s; }
const SKQ = {}; // scratch pose buffers by joint count
function skPose(m, u, now) {
  const F = m.F, nj = m.nj, b = SKQ[nj] || (SKQ[nj] = {q: new Float32Array(nj * 4), t: new Float32Array(3), q2: new Float32Array(nj * 4), t2: new Float32Array(3)});
  const s = u ? skDrive(u, F, now) : {clip: 'idle', loop: true, t0: 0, fade: -9};
  skSample(F, s.clip, skTime(s, now), s.loop, b.q, b.t);
  const fk = (now - s.fade) / SK_FADE; if (fk < 1 && s.pclip) { skSample(F, s.pclip, s.pt + (now - s.fade) * (s.prate || 1), s.ploop, b.q2, b.t2); skBlend(b.q, b.t, b.q2, b.t2, 1 - fk * fk * (3 - 2 * fk), nj); }
  skBones(m, b.q, b.t); }

// ---------------------------------------------------------------- draw
function skBind(m) { const gl = G.gl, a = G.a;
  gl.bindBuffer(gl.ARRAY_BUFFER, m.pos); gl.enableVertexAttribArray(a.pos); gl.vertexAttribPointer(a.pos, 3, gl.SHORT, true, 8, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.nor); gl.enableVertexAttribArray(a.nor); gl.vertexAttribPointer(a.nor, 3, gl.BYTE, true, 4, 0);
  if (a.uv >= 0) { gl.bindBuffer(gl.ARRAY_BUFFER, m.uv); gl.enableVertexAttribArray(a.uv); gl.vertexAttribPointer(a.uv, 2, gl.UNSIGNED_SHORT, true, 0, 0); }
  if (a.col >= 0) { gl.disableVertexAttribArray(a.col); gl.vertexAttrib4f(a.col, 1, 1, 1, 1); }  // all texture: the shader's painted-figure weight is 1
  if (a.m >= 0) { gl.disableVertexAttribArray(a.m); gl.vertexAttrib2f(a.m, 1, 0); }               // no baked occlusion, lit as cloth
  gl.bindBuffer(gl.ARRAY_BUFFER, m.jnt); gl.enableVertexAttribArray(a.j); gl.vertexAttribPointer(a.j, 4, gl.UNSIGNED_BYTE, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.wgt); gl.enableVertexAttribArray(a.w); gl.vertexAttribPointer(a.w, 4, gl.UNSIGNED_BYTE, true, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx); }
function skUnbind() { const gl = G.gl, a = G.a; gl.disableVertexAttribArray(a.j); gl.disableVertexAttribArray(a.w); gl.vertexAttrib4f(a.j, 0, 0, 0, 0); gl.vertexAttrib4f(a.w, 0, 0, 0, 0); gl.uniform1f(G.u.uSk, 0); }
function skDraw(m, M, o) { const gl = G.gl, U = G.u;
  gl.uniform1f(U.uMode, 2); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.uniform1f(U.uSk, 1); gl.uniformMatrix4fv(U.uB, false, m.bones);
  gl.uniformMatrix4fv(U.uM, false, M); gl.uniformMatrix3fv(U.uN, false, M4.nrm(M)); setCommon(o); skBind(m);
  gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); skUnbind(); }
// model matrix: world placement x normalisation (centred, feet at 0, SK_H tall)
function skMatrix(m, x, y, z, yaw, pitch, roll, sc) { const F = m.F, k = F.k * sc; return M4.mul(M4.trs(x, y, z, yaw, pitch, roll, k, k, k), M4T(F.off[0], F.off[1], F.off[2])); }
// the board: returns false when this champion has no model (the figurine is drawn instead)
function drawSkinned(u) {
  const m = skModel(u.id); if (!m) return false;
  const p = figPose(u), sc = (u.bench ? .86 : 1) * STAGE_SCALE[(u.star || 1) - 1], ak = ascK(u), dg = DIG();
  // the clips carry the body; figPose's lean and recoil would double it, so only position, facing and ascension are kept
  const yaw = p.yaw, pitch = u.dead ? (u.slump ? p.pitch * .45 : 0) : p.pitch * .25;
  skPose(m, u, R.t);
  const fc = hex2rgb(FACTIONS[u.d.f].col).map(v => v / 255), sel = S.sel === u || IN.hover === u;
  const o = {flash: Math.min(1, u.flash || 0) * (dg ? .22 : .85), dis: u.dead && !u.slump ? clamp((u.dieT - .7) / .3, 0, 1) : 0, edge: fc, spec: .2,
    ghost: u.banish > 0 ? .25 : (u.alpha ?? 1) < 1 ? .15 : 0,
    tint: u.charm > 0 ? [1, .3, .55] : (u.empty > 0 || u.mananull > 0) ? [.05, .03, .08] : [0, 0, 0], tintK: u.charm > 0 ? .25 : (u.empty > 0 || u.mananull > 0) ? .3 : 0,
    glow: (sel ? .3 : 0) + (u.castT > 0 ? .4 * Math.sin(Math.PI * clamp(u.castT / .5, 0, 1)) : 0) + (u.conv && S.mode === 'battle' ? .06 : 0) + (u.star === 3 ? .07 + .05 * Math.sin(R.t * 3) : 0) + ak * .9,
    glowCol: sel ? [1, 1, 1] : u.castT > 0 ? fc : ak > 0 || u.star === 3 ? [1, .85, .4] : u.side ? (u.side === 'A' ? [1, .8, .4] : [.85, .9, 1]) : fc};
  if (u.slump) { o.tint = [.05, .05, .07]; o.tintK = .4 * parlSlump(u); o.glow = 0; }
  skDraw(m, skMatrix(m, p.x, p.y, p.z, yaw, pitch, p.roll, sc), o);
  return true; }
// the close-up viewer: a bow, then the champion idles and makes a point every few seconds
const SKV = {};
function skViewer(id, yaw, o) {
  const m = skModel(id); if (!m) return false; const now = R.t, v = SKV[id] || (SKV[id] = {d: {f: CHM[id].f}, ph: .3, lunge: 0, dead: false, next: now + 3});
  if (now > v.next) { v.lunge = 1; v.next = now + 5.5; } v.lunge = Math.max(0, v.lunge - .1);
  const fz = window.__skFreeze; // look-dev (tools/skin-shots.js): hold one clip at one moment
  if (fz) { const nj = m.nj, b = SKQ[nj] || (SKQ[nj] = {q: new Float32Array(nj * 4), t: new Float32Array(3), q2: new Float32Array(nj * 4), t2: new Float32Array(3)}); skSample(m.F, fz.c, fz.t, false, b.q, b.t); skBones(m, b.q, b.t); }
  else { const mode = S.mode; S.mode = 'battle'; skPose(m, v, now); S.mode = mode; }
  skDraw(m, skMatrix(m, 0, .15, 0, yaw, 0, 0, 1), o); return true; }
