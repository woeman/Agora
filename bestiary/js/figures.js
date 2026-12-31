// =====================================================================
// AGORA · BESTIARY — a stand-in sculpture for every creature, built from simple shapes until its Meshy model
// (models/<id>.glb) arrives. Each one keeps the creature's own outline: the Cyclops's one eye, Cerberus's three
// heads, Sleipnir's eight legs, the Hut's chicken legs. Figures face +z, stand on y = 0 and are about 1 unit tall.
// =====================================================================
import * as THREE from 'three';

const EYE = new THREE.MeshStandardMaterial({color: 0xfff2c0, emissive: 0xffd27a, emissiveIntensity: 1.3});
const DARK = new THREE.MeshStandardMaterial({color: 0x120c0c, roughness: .9});
const IVORY = new THREE.MeshStandardMaterial({color: 0xf1e4c4, roughness: .5, flatShading: true});
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({color: new THREE.Color(c), roughness: .62, metalness: .06, flatShading: true, ...o});
const glow = (c, k = 1.1) => new THREE.MeshStandardMaterial({color: new THREE.Color(c), emissive: new THREE.Color(c), emissiveIntensity: k, roughness: .4});

// Eyes glow in the creature's cost colour, solid with no pupil (Will, Dec 12): silver, emerald, sapphire, violet, gold; dragons burn red
export const TIER_EYE = [0, 0xdfe8f5, 0x1fff72, 0x2f7dff, 0xb347ff, 0xffc21a];
export const DRAGON_EYE = 0xff3a10;
export const eyeColour = d => d.dragon ? DRAGON_EYE : TIER_EYE[Math.max(1, Math.min(5, d.cost))];
const EYES = {};
// unlit and not tone-mapped, so the eye shows its true tier colour (a strong emissive glow came out white)
export const eyeMat = d => { const c = eyeColour(d); return EYES[c] || (EYES[c] = new THREE.MeshBasicMaterial({color: new THREE.Color(c), toneMapped: false})); };
let tierEye = null; // set while one creature is being built

// a tiny kit: every helper adds to the group `g` and returns the mesh so it can be tweaked
function kit(g) {
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); parent.add(o); return o; };
  const grp = (x = 0, y = 0, z = 0, parent = g) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
  const ball = (r, m, x, y, z, p, sx = 1, sy = 1, sz = 1) => { const o = add(new THREE.IcosahedronGeometry(r, 1), m, x, y, z, 0, 0, 0, p); o.scale.set(sx, sy, sz); return o; };
  const limb = (r1, r2, len, m, x, y, z, rx = 0, rz = 0, p) => add(new THREE.CylinderGeometry(r1, r2, len, 6), m, x, y, z, rx, 0, rz, p);
  const cone = (r, h, m, x, y, z, rx = 0, rz = 0, p, seg = 6) => add(new THREE.ConeGeometry(r, h, seg), m, x, y, z, rx, 0, rz, p);
  const tube = (pts, r, m, p, seg = 32) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a => new THREE.Vector3(...a))), seg, r, 7), m, 0, 0, 0, 0, 0, 0, p);
  const eyes = (y, z, w, p, r = .035, m = EYE) => { m = tierEye || m; ball(r, m, -w, y, z, p); ball(r, m, w, y, z, p); };
  const horns = (x, y, z, len, curl, m, p) => { for (const s of [-1, 1]) tube([[s * x, y, z], [s * (x + len * .5), y + len * .25, z], [s * (x + len * .7), y + len * (.45 + curl), z + len * .15 * curl]], .028, m, p, 10); };
  const wing = (x, y, z, span, m, p, up = .5, bat = false) => {
    for (const s of [-1, 1]) {
      const w = grp(s * x, y, z, p); w.rotation.z = s * -up;
      w.userData.wingSide = s;
      add(new THREE.BoxGeometry(span, .02, .26), m, s * span / 2, 0, -.04, 0, 0, 0, w);
      if (bat) for (let i = 0; i < 3; i++) limb(.012, .012, .3, m, s * (span * (.35 + i * .25)), 0, -.08, Math.PI / 2, 0, w);
      else for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(span * .28, .018, .14), m, s * (span * (.55 + i * .12)), -.01, -.2 - i * .02, 0, s * .2 * i, 0, w);
    }
  };
  return {add, grp, ball, limb, cone, tube, eyes, horns, wing};
}

// ------------------------------------------------------------------ body plans
// four legs: horse, dog, lion, bull, wolf, elephant, sauropod
function quad(g, K, o) {
  const {c1, c2} = o, B = mat(c1), A = mat(c2), len = o.len || .42, h = o.h || .3, girth = o.girth || .17;
  K.add(new THREE.CapsuleGeometry(girth, len, 4, 10), B, 0, h + .04, 0, Math.PI / 2).scale.set(o.wide || 1, 1, 1);
  const legs = o.legs || 4, lr = o.legR || .045;
  for (let i = 0; i < legs / 2; i++) { const z = len / 2 - (legs === 4 ? i * len : i * len / (legs / 2 - 1)); for (const s of [-1, 1]) { K.limb(lr * 1.1, lr, h, B, s * girth * .62, h / 2, z * .95); if (o.hooves) K.limb(lr * 1.2, lr * 1.25, .05, DARK, s * girth * .62, .025, z * .95); } }
  // neck and head(s)
  const heads = o.heads || 1, nk = o.neck || .22, hy = h + .1 + nk * .8, hz = len / 2 + girth * .6;
  for (let i = 0; i < heads; i++) {
    const x = heads === 1 ? 0 : (i - (heads - 1) / 2) * .17, H = K.grp(x, hy, hz + nk * .4); H.rotation.y = x * -1.2;
    K.limb(girth * .55, girth * .7, nk, B, x * .5, h + .1 + nk * .35, hz - .02, .7, -x);
    const hr = o.headR || .12; K.ball(hr, B, 0, 0, 0, H, 1, .95, 1.1);
    if (o.snout !== 0) K.add(new THREE.BoxGeometry(hr * 1.05, hr * .8, (o.snout || .16)), o.snoutM || B, 0, -hr * .25, hr * .9 + (o.snout || .16) / 2 - .04, 0, 0, 0, H);
    if (o.ears) for (const s of [-1, 1]) K.cone(.035, .1, B, s * hr * .6, hr * .85, -.02, 0, s * -.3, H, 4);
    if (o.horns) K.horns(hr * .55, hr * .55, 0, o.horns, o.curl ?? .4, IVORY, H);
    if (o.tusks) for (const s of [-1, 1]) K.tube([[s * .05, -.08, .12], [s * .08, -.16, .2], [s * .06, -.12, .3]], .018, IVORY, H, 8);
    if (o.trunk) K.tube([[0, -.03, .16], [0, -.15, .24], [0, -.27, .22], [0, -.33, .27]], .035, B, H, 12);
    if (o.nemes) { K.add(new THREE.ConeGeometry(hr * 1.5, hr * 2.2, 4, 1, true), mat(c2, {side: THREE.DoubleSide}), 0, -hr * .2, -.02, 0, Math.PI / 4, 0, H); }
    if (o.mane) for (let k = 0; k < 7; k++) K.cone(.045, .16, A, 0, hr * .4 - k * .02, -hr * .6 - k * .04, -1.7 - k * .05, 0, H, 4);
    if (o.lionMane) K.add(new THREE.TorusGeometry(hr * 1.05, hr * .45, 5, 10), A, 0, -.01, -.04, 0, 0, 0, H);
    if (o.beak) K.cone(.05, .16, mat(0xe8b84a), 0, -.02, hr + .07, Math.PI / 2, 0, H, 5);
    const ey = o.eyeM || EYE; K.eyes(hr * .25, hr * .85, hr * .45, H, .03, ey);
    if (o.collar) K.add(new THREE.TorusGeometry(girth * .62, .025, 4, 12), o.collar, x * .5, h + .12 + nk * .1, hz - .06, Math.PI / 2 - .7, 0, 0);
  }
  // tail
  if (o.tail === 'snake') { K.tube([[0, h + .06, -len / 2 - girth * .5], [0, h + .2, -len / 2 - .25], [0, h + .38, -len / 2 - .22]], .035, A); K.ball(.055, A, 0, h + .4, -len / 2 - .17, g, 1, .8, 1.3); }
  else if (o.tail === 'long') K.tube([[0, h + .05, -len / 2 - girth * .4], [0, h - .02, -len / 2 - .3], [.08, .05, -len / 2 - .55]], .05, B);
  else if (o.tail === 'serpent') K.tube([[0, h + .03, -len / 2 - girth * .4], [.15, .12, -len / 2 - .3], [-.1, .06, -len / 2 - .55], [.05, .15, -len / 2 - .7]], .07, B, g, 24);
  else K.tube([[0, h + .08, -len / 2 - girth * .45], [0, h - .02, -len / 2 - .17], [0, h - .14, -len / 2 - .2]], .022, o.tailM || A, g, 8);
  if (o.wings) K.wing(girth * .7, h + girth * .9, .02, .42, A, g, .5, o.bat);
  if (o.hump) K.ball(girth * .75, B, 0, h + girth * .9, len * .15, g, 1, .7, 1.1);
  return g;
}

// two legs: giants, imps, warriors, ghouls
function biped(g, K, o) {
  const {c1, c2} = o, B = mat(c1), A = mat(c2), skin = o.skin ? mat(o.skin) : B, t = o.tall || 1, w = o.wide || 1;
  const legY = .26 * t;
  if (o.oneLeg) K.limb(.06 * w, .05, legY * 1.05, skin, 0, legY / 2, 0);
  else if (!o.floating) for (const s of [-1, 1]) K.limb(.06 * w, .05, legY, skin, s * .09 * w, legY / 2, 0, 0, o.hooked ? s * -.25 : 0);
  if (o.hooked) for (const s of [-1, 1]) K.tube([[s * .15, .02, 0], [s * .2, .0, .08], [s * .16, .06, .14]], .02, IVORY, g, 8);
  const ty = legY + .2 * t;
  if (o.floating) K.add(new THREE.ConeGeometry(.24 * w, .7 * t, 8, 1, true), mat(c2, {side: THREE.DoubleSide, transparent: true, opacity: .85}), 0, .38 * t, 0);
  else K.add(new THREE.CapsuleGeometry(.14 * w, .22 * t, 4, 8), A, 0, ty, 0).scale.set(1.1, 1, o.hunch ? 1.25 : .85);
  // arms
  const arms = o.oneArm ? [1] : [-1, 1];
  for (const s of arms) { const a = K.limb(.042 * w, .035, .36 * t * (o.longArms ? 1.45 : 1), skin, s * (.2 * w), ty - .02 * t - (o.longArms ? .08 : 0), .03, .15, s * .18); }
  // head
  const hy = ty + .26 * t, hr = .13 * (o.bigHead || 1), H = K.grp(0, hy, o.hunch ? .08 : 0);
  K.ball(hr, skin, 0, 0, 0, H, 1, 1.05, 1);
  if (o.oneEye) { if (tierEye) K.ball(hr * .42, tierEye, 0, hr * .15, hr * .82, H); else { K.ball(hr * .42, glow(0xfff6d6, .6), 0, hr * .15, hr * .82, H); K.ball(hr * .18, DARK, 0, hr * .15, hr * 1.18, H); } }
  else K.eyes(hr * .15, hr * .85, hr * .38, H, .028, o.eyeM || EYE);
  if (o.bullHead) { K.add(new THREE.BoxGeometry(hr * 1.1, hr * .9, hr * 1.2), skin, 0, -hr * .3, hr * .7, 0, 0, 0, H); K.horns(hr * .75, hr * .5, 0, .32, -.2, IVORY, H); K.add(new THREE.TorusGeometry(.035, .01, 4, 10), mat(0xd9b25a, {metalness: .7}), 0, -hr * .7, hr * 1.25, 0, 0, 0, H); }
  if (o.helmet) { K.add(new THREE.SphereGeometry(hr * 1.08, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(o.helmet, {metalness: .5}), 0, hr * .05, 0, 0, 0, 0, H); if (o.helmHorns) K.horns(hr * .9, hr * .5, 0, .18, .5, IVORY, H); }
  if (o.crown) for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; K.cone(.025, .1, mat(0xe2b766, {metalness: .8}), Math.sin(a) * hr * .8, hr * .95, Math.cos(a) * hr * .8, 0, 0, H, 4); }
  if (o.antlers) for (const s of [-1, 1]) { K.tube([[s * .06, hr * .8, 0], [s * .18, hr * 1.8, -.03], [s * .3, hr * 2.6, .02]], .022, A, H, 10); K.tube([[s * .14, hr * 1.5, -.02], [s * .05, hr * 2.4, .03]], .016, A, H, 6); }
  if (o.bigEars) for (const s of [-1, 1]) K.cone(.07, .22, skin, s * hr * 1.1, hr * .3, 0, 0, s * -1.1, H, 4);
  if (o.snakeHair) for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, x = Math.sin(a) * hr * .8, z = Math.cos(a) * hr * .8 - .02; K.tube([[x, hr * .5, z], [x * 1.6, hr * 1.1, z * 1.4], [x * 2, hr * 1.2, z * 1.9]], .016, A, H, 8); }
  if (o.longHair) K.add(new THREE.ConeGeometry(hr * 1.2, hr * 3.2, 8, 1, true), mat(o.longHair, {side: THREE.DoubleSide}), 0, -hr * .9, -.04, .15, 0, 0, H);
  if (o.scream) K.ball(hr * .3, DARK, 0, -hr * .45, hr * .85, H, 1, 1.4, .5);
  if (o.beard) K.cone(hr * .7, hr * 1.6, mat(o.beard), 0, -hr * 1.1, hr * .35, Math.PI, 0, H, 7);
  if (o.backFace) { K.add(new THREE.BoxGeometry(hr * .7, hr * .6, hr * .9), mat(0x6b5a3a), 0, -hr * .2, -hr * 1.1, 0, 0, 0, H); K.eyes(hr * .1, -hr * 1.05, hr * .35, H, .026, glow(0xff5030)); for (const s of [-1, 1]) K.cone(.03, .09, mat(0x6b5a3a), s * hr * .5, hr * .65, -hr * .6, 0, s * -.3, H, 4); }
  if (o.hood) K.add(new THREE.ConeGeometry(hr * 1.35, hr * 2.4, 8, 1, true), mat(o.hood, {side: THREE.DoubleSide}), 0, hr * .25, -.03, -.12, 0, 0, H);
  // things held and worn
  const hx = .24 * w, hy2 = ty - .22 * t;
  if (o.club) K.limb(.05, .025, .4 * t, mat(0x6a4a2e), hx + .02, hy2 + .12, .1, .5, -.2);
  if (o.boulder) K.ball(.13, mat(0x8a8478), hx + .02, hy2 + .02, .16);
  if (o.axe) { K.limb(.015, .015, .5, mat(0x5a4028), hx, hy2 + .15, .08); K.add(new THREE.BoxGeometry(.03, .14, .16), mat(0xb8c0c8, {metalness: .7}), hx, hy2 + .36, .14); }
  if (o.sword) K.add(new THREE.BoxGeometry(.03, .48, .05), mat(0xc8d0d8, {metalness: .8}), hx, hy2 + .2, .12, .3, 0, 0);
  if (o.staff) { K.limb(.016, .016, .9 * t, mat(0x4a3420), hx, .45 * t, .06); K.ball(.04, glow(0x9fe88f), hx, .9 * t, .06); }
  if (o.cape) K.add(new THREE.PlaneGeometry(.38 * w, .6 * t), mat(o.cape, {side: THREE.DoubleSide}), 0, ty - .05, -.13, .12, 0, 0);
  if (o.needle) K.ball(.035, glow(0x9ff0ff, 1.6), 0, ty, .13);
  if (o.moss) for (let i = 0; i < 6; i++) K.ball(.06, mat(0x5c7a3a), Math.sin(i * 1.7) * .14, ty + .1 - i * .05, .1 + Math.cos(i) * .04);
  if (o.wings) K.wing(.12, ty + .05, -.08, .5, mat(o.wingC || c2), g, .35, o.bat);
  return g;
}

// coils: serpents and dragons
function serpent(g, K, o) {
  const {c1, c2} = o, B = mat(c1), A = mat(c2), r = o.r || .075, rise = o.rise || .5, turns = o.turns || 2.2, rad = o.rad || .24;
  const pts = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2 * turns / 2; pts.push([Math.cos(a) * rad * (1 - i / 30), .06 + (i / 18) ** 1.4 * rise, Math.sin(a) * rad * (1 - i / 30) - .02]); }
  K.tube(pts, r, B, g, 60);
  for (let i = 1; i < 16; i += 3) K.ball(r * .45, A, pts[i][0], pts[i][1] + r * .8, pts[i][2], g); // a row of scales or spines
  const top = pts[18], heads = o.heads || 1;
  for (let i = 0; i < heads; i++) {
    const sp = heads === 1 ? 0 : (i - (heads - 1) / 2) * .16, hx = top[0] * .4 + sp * 1.2, hyy = top[1] + .2 + (heads > 1 ? Math.cos(sp * 6) * .08 : .05), hz = .12 + Math.abs(sp) * -.3;
    K.tube([top, [top[0] * .6 + sp * .5, top[1] + .1, top[2] * .5 + .05], [hx, hyy, hz]], r * .8, B, g, 14);
    const H = K.grp(hx, hyy, hz); H.rotation.x = .2;
    if (o.horseHead) { K.add(new THREE.BoxGeometry(.13, .14, .26), B, 0, 0, .08, .2, 0, 0, H); for (let k = 0; k < 6; k++) K.cone(.04, .15, A, 0, .06 - k * .02, -.02 - k * .05, -1.6, 0, H, 4); }
    else { K.ball(r * 1.6, B, 0, 0, 0, H, 1, .8, 1.3); K.cone(r * 1.1, r * 2.6, B, 0, -.01, r * 2, Math.PI / 2, 0, H, 6); }
    K.eyes(.03, r * 1.3, r * .9, H, .026, o.eyeM || EYE);
    if (o.horns) K.horns(.04, .04, -.02, .14, .6, IVORY, H);
    if (o.crown) for (let k = 0; k < 5; k++) K.cone(.022, .09, mat(0xe2b766, {metalness: .8}), (k - 2) * .03, .09, -.01, 0, 0, H, 4);
    if (o.crest) for (let k = 0; k < 4; k++) K.cone(.03, .14, A, 0, .08, -.03 - k * .05, -.4, 0, H, 4);
    if (o.tusks) for (const s of [-1, 1]) K.tube([[s * .05, -.03, .14], [s * .09, -.08, .22], [s * .07, -.04, .3]], .018, IVORY, H, 8);
  }
  if (o.wings) K.wing(.05, top[1] - .05, top[2] - .05, .4, A, g, .55);
  if (o.fins) for (let i = 3; i < 15; i += 4) K.add(new THREE.ConeGeometry(.08, .18, 3), A, pts[i][0] * 1.25, pts[i][1], pts[i][2] * 1.25, 0, 0, Math.PI / 2 * (pts[i][0] > 0 ? -1 : 1));
  if (o.ouroboros) K.add(new THREE.TorusGeometry(.34, .05, 6, 28), B, 0, .06, 0, Math.PI / 2);
  if (o.dark) K.ball(.35, mat(0x0d0a12, {transparent: true, opacity: .35}), 0, .25, 0, g, 1, .6, 1);
  return g;
}

function bird(g, K, o) {
  const {c1, c2} = o, B = mat(c1), A = mat(c2), legH = o.legH || .2;
  for (const s of [-1, 1]) K.limb(.018, .015, legH, mat(0xd8a040), s * .07, legH / 2, 0);
  const by = legH + .16; K.ball(.18, o.bodyM || B, 0, by, 0, g, .95, 1, 1.25);
  const nk = o.neck || .14, H = K.grp(0, by + .1 + nk, .18);
  if (o.neck) K.limb(.05, .07, nk + .05, B, 0, by + .08 + nk / 2, .12, .4);
  K.ball(.1, B, 0, 0, 0, H);
  K.cone(.035, o.beakL || .15, mat(o.beakC || 0xe0b048), 0, -.01, .1 + (o.beakL || .15) / 2, Math.PI / 2, 0, H, 5);
  K.eyes(.03, .07, .06, H, .024, o.eyeM || EYE);
  if (o.crest) for (let k = 0; k < (o.crest || 3); k++) K.tube([[0, .07, -.02], [0, .16 + k * .03, -.1 - k * .03], [0, .2 + k * .02, -.2 - k * .05]], .012, o.crestM || A, H, 8);
  K.wing(.12, by + .05, -.02, o.span || .5, o.wingM || A, g, o.up ?? .5);
  // tail feathers
  const n = o.plumes || 3; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .06; K.tube([[x, by, -.2], [x * 2, by + .05, -.45], [x * 3.5, by + (o.plumeLift || .2), -(o.plumeLen || .65)]], .022, o.plumeM || A, g, 12); }
  if (o.disc) K.add(new THREE.CircleGeometry(.12, 20), glow(0xffb43a, 1.4), 0, by + .1 + nk + .16, .16, 0, 0, 0);
  if (o.bolt) { const pts = [[.25, by + .45, .05], [.12, by + .3, .1], [.22, by + .22, .08], [.08, by + .02, .12]]; K.tube(pts, .018, glow(0xbfe0ff, 2.2), g, 12); }
  return g;
}

// ------------------------------------------------------------------ one sculpture per creature
const BUILD = {
  // ---- Olympus
  cyclops: (g, K, c) => biped(g, K, {...c, oneEye: true, bigHead: 1.2, wide: 1.3, skin: 0xb88a68, club: true, boulder: false}),
  minotaur: (g, K, c) => biped(g, K, {...c, bullHead: true, wide: 1.25, skin: 0x7a4a30, axe: true}),
  pegasus: (g, K, c) => quad(g, K, {...c, neck: .3, headR: .1, snout: .14, mane: true, hooves: true, wings: true, ears: true, tailM: mat(0xf0d070)}),
  cerberus: (g, K, c) => quad(g, K, {...c, heads: 3, neck: .16, headR: .1, snout: .11, ears: true, tail: 'snake', collar: mat(0x6a6058, {metalness: .6}), eyeM: glow(0xff5a2a, 1.6), girth: .19}),
  medusa: (g, K, c) => { serpent(g, K, {...c, rise: .25, heads: 0, r: .08}); const top = K.grp(0, .2, .05); biped(top, kit(top), {...c, floating: false, snakeHair: true, eyeM: glow(0x9fff7a, 2), skin: 0x9fbf8a, tall: .8}); top.children.slice(0, 2).forEach(m => m.visible = false); return g; },
  hydra: (g, K, c) => serpent(g, K, {...c, heads: 5, rise: .35, r: .085, rad: .28, crest: true}),
  chimera: (g, K, c) => { quad(g, K, {...c, lionMane: true, headR: .12, snout: .1, ears: true, tail: 'snake', girth: .18}); const H = K.grp(0, .52, -.05); K.ball(.08, mat(0xcfc6b0), 0, 0, 0, H); K.horns(.05, .04, 0, .2, .8, IVORY, H); K.eyes(.01, .07, .04, H, .02); return g; },
  griffin: (g, K, c) => quad(g, K, {...c, beak: true, snout: 0, headR: .1, neck: .2, wings: true, ears: true, mane: false, tail: 'thin'}),
  // ---- The North
  draugr: (g, K, c) => biped(g, K, {...c, skin: 0x7f8c94, helmet: 0x6a5a48, helmHorns: false, axe: true, eyeM: glow(0x9fe0ff, 2), hunch: true, cape: 0x3a3430}),
  kelpie: (g, K, c) => quad(g, K, {...c, neck: .3, headR: .1, snout: .14, mane: true, hooves: true, ears: true, eyeM: glow(0x7affc8, 1.8), tailM: mat(0x2f5a3a)}),
  sleipnir: (g, K, c) => quad(g, K, {...c, legs: 8, len: .55, neck: .3, headR: .1, snout: .14, mane: true, hooves: true, ears: true, legR: .035}),
  banshee: (g, K, c) => biped(g, K, {...c, floating: true, skin: 0xd8dce4, longHair: 0xe6e8f0, scream: true, eyeM: glow(0xbfe8ff, 2), oneArm: false}),
  hut: (g, K, c) => {
    const B = mat(c.c1), A = mat(c.c2), leg = mat(0xd8a24a);
    for (const s of [-1, 1]) { K.tube([[s * .12, .5, 0], [s * .16, .3, -.08], [s * .14, .08, .04]], .04, leg, g, 10); for (const t of [-.3, 0, .3]) K.limb(.012, .008, .12, leg, s * .14 + Math.sin(t) * .08, .03, .06 + Math.cos(t) * .06, Math.PI / 2 - .3, t); }
    K.add(new THREE.BoxGeometry(.5, .36, .44), B, 0, .7, 0); for (let i = 0; i < 4; i++) K.limb(.035, .035, .52, mat(0x6a4a2e), 0, .55 + i * .09, .23, 0, Math.PI / 2);
    K.add(new THREE.ConeGeometry(.42, .34, 4), A, 0, 1.05, 0, 0, Math.PI / 4, 0); K.add(new THREE.BoxGeometry(.08, .2, .08), mat(0x5a4a40), .14, 1.1, -.06);
    K.add(new THREE.PlaneGeometry(.12, .1), glow(0xffc060, 1.6), -.12, .74, .225); K.add(new THREE.PlaneGeometry(.12, .2), DARK, .1, .64, .225); return g;
  },
  firebird: (g, K, c) => bird(g, K, {...c, bodyM: glow(c.c1, .5), wingM: glow(c.c2, .7), plumeM: glow(0xffd04a, 1.3), plumes: 5, plumeLen: .8, plumeLift: .35, crest: 3, crestM: glow(0xffe08a, 1.5), up: .7}),
  koschei: (g, K, c) => biped(g, K, {...c, skin: 0xcfc6b0, wide: .75, tall: 1.15, crown: true, sword: true, cape: 0x2a1830, needle: true, eyeM: glow(0x9ff0ff, 2)}),
  fenrir: (g, K, c) => quad(g, K, {...c, girth: .2, len: .5, h: .34, headR: .13, snout: .17, ears: true, collar: mat(0x8a8a8a, {metalness: .8}), eyeM: glow(0xffd040, 1.8), tail: 'thin'}),
  jormungandr: (g, K, c) => serpent(g, K, {...c, ouroboros: true, rise: .55, r: .09, rad: .26, fins: true, eyeM: glow(0xffe060, 1.8)}),
  leshy: (g, K, c) => biped(g, K, {...c, tall: 1.25, skin: 0x6a4a2e, antlers: true, beard: 0x5c7a3a, moss: true, staff: true}),
  kraken: (g, K, c) => {
    const B = mat(c.c1), A = mat(c.c2); K.ball(.26, B, 0, .52, -.04, g, 1, 1.25, 1); K.eyes(.5, .22, .12, g, .05, glow(0xffe08a, 1.6));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); K.tube([[x * .15, .3, z * .15], [x * .32, .12, z * .32], [x * .46, .05, z * .46], [x * .55, .18 + (i % 2) * .1, z * .55]], .04, i % 2 ? A : B, g, 14); }
    return g;
  },
  // the Norse five, until their Meshy models arrive
  dwarfsmith: (g, K, c) => biped(g, K, {...c, tall: .72, wide: 1.25, bigHead: 1.15, skin: 0xd8a080, beard: 0xd8642a, axe: true, cape: 0x5a3a24, eyeM: glow(0xffb040, 1.6)}),
  troll: (g, K, c) => biped(g, K, {...c, tall: 1.1, wide: 1.35, bigHead: 1.2, hunch: true, longArms: true, skin: 0x8a8478, club: true, moss: true, eyeM: glow(0xd8ff7a, 1.6)}),
  valkyrie: (g, K, c) => biped(g, K, {...c, skin: 0xe0c0a0, helmet: 0xb8c0c8, helmHorns: false, longHair: 0xe8c860, wings: true, wingC: 0xf0f0f0, sword: true, eyeM: glow(0x9fe0ff, 2)}),
  emeraldserpent: (g, K, c) => serpent(g, K, {...c, r: .1, rad: .27, rise: .55, horns: true, crest: true, eyeM: glow(0xffe060, 1.8)}),
  frostgiant: (g, K, c) => biped(g, K, {...c, tall: 1.25, wide: 1.25, skin: 0xa8c4e0, beard: 0xf0f4ff, club: true, cape: 0x6a5a48, eyeM: glow(0xbfe8ff, 2.2)}),
  // ---- The Nile
  sphinx: (g, K, c) => quad(g, K, {...c, h: .18, legR: .06, headR: .12, snout: .06, snoutM: mat(0xc8946a), nemes: true, tail: 'thin', girth: .19, len: .48}),
  ammit: (g, K, c) => quad(g, K, {...c, headR: .11, snout: .26, snoutM: mat(0x4a6a3a), lionMane: true, girth: .2, wide: 1.1, tail: 'thin', eyeM: glow(0xffb040, 1.6)}),
  apep: (g, K, c) => serpent(g, K, {...c, r: .1, rad: .3, rise: .6, turns: 3, dark: true, eyeM: glow(0xff3a3a, 2), fins: true}),
  bennu: (g, K, c) => bird(g, K, {...c, legH: .36, neck: .2, beakL: .26, crest: 2, disc: true, plumes: 3, plumeLen: .5, up: .3}),
  // ---- West Africa
  anansi: (g, K, c) => {
    const B = mat(c.c1), A = mat(c.c2); K.ball(.18, B, 0, .32, -.1, g, 1, .9, 1.2); K.ball(.11, A, 0, .34, .13, g); K.eyes(.38, .23, .05, g, .025);
    K.ball(.02, tierEye || EYE, -.02, .42, .22); K.ball(.02, tierEye || EYE, .02, .42, .22);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = .12 - i * .1; K.tube([[s * .08, .32, z], [s * .3, .48, z + .03], [s * .42, .02, z + .06]], .02, B, g, 10); }
    K.add(new THREE.CylinderGeometry(.07, .09, .08, 10), A, 0, .47, .13); K.add(new THREE.CylinderGeometry(.13, .13, .015, 14), A, 0, .43, .13); return g;
  },
  ijapa: (g, K, c) => {
    const B = mat(c.c1), A = mat(c.c2); K.add(new THREE.SphereGeometry(.3, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), A, 0, .12, 0).scale.set(1, .85, 1.1);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; K.add(new THREE.CircleGeometry(.07, 6), mat(c.c1), Math.sin(a) * .17, .3, Math.cos(a) * .19, -Math.PI / 2 + Math.cos(a) * .6, 0, -Math.sin(a) * .6); }
    K.add(new THREE.CylinderGeometry(.3, .3, .04, 16), B, 0, .12, 0).scale.set(1, 1, 1.1);
    const H = K.grp(0, .2, .36); K.ball(.09, B, 0, 0, 0, H, 1, .9, 1.2); K.eyes(.03, .08, .045, H, .02); K.add(new THREE.TorusGeometry(.04, .008, 4, 10, Math.PI), DARK, 0, -.03, .1, 0, 0, Math.PI, H);
    for (const [x, z] of [[-.2, .18], [.2, .18], [-.2, -.2], [.2, -.2]]) K.limb(.05, .05, .12, B, x, .06, z); return g;
  },
  adze: (g, K, c) => {
    const B = mat(c.c1), L = glow(0xc8ff5a, 2); K.ball(.1, B, 0, .55, .05, g, 1, 1, 1.4); K.ball(.13, L, 0, .5, -.16, g, 1, 1, 1.3);
    K.eyes(.6, .18, .05, g, .03, glow(0xff5a3a, 2));
    for (const s of [-1, 1]) K.add(new THREE.PlaneGeometry(.32, .14), mat(0xd8e8ff, {transparent: true, opacity: .55, side: THREE.DoubleSide}), s * .2, .68, 0, -Math.PI / 2 + .3, 0, s * .4);
    K.ball(.3, mat(0xc8ff5a, {transparent: true, opacity: .12}), 0, .5, 0); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) K.limb(.008, .008, .16, B, s * .07, .42, .1 - i * .07, 0, s * .6); return g;
  },
  ninki: (g, K, c) => serpent(g, K, {...c, horseHead: true, horns: true, fins: true, rise: .5, r: .085, eyeM: glow(0xffd04a, 1.8)}),
  sasabonsam: (g, K, c) => { const top = K.grp(0, .55, 0); biped(top, kit(top), {...c, skin: 0x5a3a3a, hooked: true, wings: true, bat: true, wingC: 0x2a1a20, eyeM: glow(0xff3a3a, 2), hunch: true, longArms: true, tall: .9}); K.limb(.015, .015, .55, mat(0x4a3420), 0, .9, 0, 0, Math.PI / 2); return g; },
  buffalo: (g, K, c) => quad(g, K, {...c, girth: .23, len: .52, h: .3, headR: .14, snout: .12, horns: .42, curl: -.1, hump: true, hooves: true, tail: 'thin', eyeM: glow(0xff6a3a, 1.6)}),
  // ---- Central and East Africa
  abada: (g, K, c) => quad(g, K, {...c, girth: .15, len: .36, h: .27, headR: .1, snout: .13, ears: true, horns: .2, curl: .9, hooves: true, tail: 'thin'}),
  kishi: (g, K, c) => biped(g, K, {...c, skin: 0x8a5a3a, backFace: true, cape: 0x3a2a20}),
  mokele: (g, K, c) => { quad(g, K, {...c, girth: .22, len: .5, h: .26, legR: .07, neck: .55, headR: .08, snout: .06, tail: 'long'}); return g; },
  arwe: (g, K, c) => serpent(g, K, {...c, crown: true, r: .09, rise: .6, rad: .27, eyeM: glow(0xffe060, 1.8)}),
  // ---- Southern Africa
  tokoloshe: (g, K, c) => biped(g, K, {...c, tall: .7, bigHead: 1.3, bigEars: true, skin: 0x5a4030, longArms: true, eyeM: glow(0xffd03a, 2)}),
  impundulu: (g, K, c) => bird(g, K, {...c, crest: 2, bolt: true, plumes: 4, plumeLen: .55, up: .65, span: .55, beakC: 0xe04a3a, eyeM: glow(0xbfe0ff, 2)}),
  kholumolumo: (g, K, c) => { const B = mat(c.c1), A = mat(c.c2); K.ball(.36, B, 0, .42, 0, g, 1.05, .9, 1.15); K.add(new THREE.TorusGeometry(.17, .04, 6, 16, Math.PI), DARK, 0, .38, .38, 0, 0, Math.PI); for (let i = 0; i < 6; i++) K.cone(.025, .07, IVORY, -.13 + i * .052, .37, .37, Math.PI, 0, g, 4); K.eyes(.58, .33, .13, g, .04); for (const [x, z] of [[-.2, .18], [.2, .18], [-.2, -.2], [.2, -.2]]) K.limb(.07, .07, .16, B, x, .08, z); for (let i = 0; i < 5; i++) K.ball(.06, A, Math.sin(i * 1.3) * .2, .7, Math.cos(i * 1.3) * .2 - .1); return g; },
  'hai-uri': (g, K, c) => biped(g, K, {...c, oneLeg: true, oneArm: true, skin: 0x8a6a4a, wide: .8, tall: 1.1}),
  grootslang: (g, K, c) => quad(g, K, {...c, girth: .22, len: .44, h: .26, legR: .07, headR: .14, snout: 0, ears: true, tusks: true, trunk: true, tail: 'serpent', eyeM: glow(0xffd040, 1.6)}),
  inkanyamba: (g, K, c) => serpent(g, K, {...c, horseHead: true, wings: true, r: .09, rise: .65, rad: .26, eyeM: glow(0xbfe0ff, 2)}),
};
BUILD['hai_uri'] = BUILD['hai-uri'];

// ---- the 27 creatures added for the 100 set (simple stand-ins until their Meshy models arrive)
Object.assign(BUILD, {
  harpy: (g, K, c) => biped(g, K, {...c, skin: 0xc8a080, hooked: true, wings: true, wingC: c.c1, longHair: 0x3a2a20, tall: .9}),
  centaur: (g, K, c) => { quad(g, K, {...c, heads: 0, hooves: true, h: .32, tail: 'long'}); const top = K.grp(0, .2, .24); biped(top, kit(top), {...c, skin: 0xc89a70, beard: 0x4a3020, tall: .8}); top.children.slice(0, 2).forEach(m => m.visible = false); return g; },
  pixiu: (g, K, c) => quad(g, K, {...c, lionMane: true, wings: true, horns: .15, curl: .2, snout: .08, ears: true, girth: .19}),
  baize: (g, K, c) => quad(g, K, {...c, horns: .25, curl: .6, ears: true, mane: true, girth: .2, eyeM: glow(0xbfe0ff, 1.6)}),
  bakeneko: (g, K, c) => biped(g, K, {...c, skin: c.c1, tall: .8, bigEars: true, hood: 0xd8c8a0, eyeM: glow(0xffe04a, 2)}),
  jorogumo: (g, K, c) => { BUILD.anansi(g, K, c); const top = K.grp(0, .3, .12); biped(top, kit(top), {...c, floating: true, longHair: 0x1a1010, skin: 0xe8d0b8, tall: .6}); return g; },
  nue: (g, K, c) => quad(g, K, {...c, ears: true, snout: .08, tail: 'snake', girth: .17, eyeM: glow(0xffe04a, 1.8)}),
  orochi: (g, K, c) => serpent(g, K, {...c, heads: 8, rise: .35, r: .085, rad: .3, eyeM: glow(0xff3a2a, 2)}),
  mummy: (g, K, c) => biped(g, K, {...c, skin: 0xd8cca8, hunch: true, eyeM: glow(0x7ab0ff, 2)}),
  jackal: (g, K, c) => biped(g, K, {...c, skin: 0x2a2420, bigEars: true, staff: true, eyeM: glow(0xffc040, 1.8)}),
  scarab: (g, K, c) => {
    const B = mat(c.c1, {metalness: .4}), A = glow(c.c2, 1.3); K.ball(.3, B, 0, .26, -.05, g, 1.1, .65, 1.3); K.ball(.11, B, 0, .24, .33);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) K.limb(.02, .015, .3, DARK, s * .3, .12, .15 - i * .18, 0, s * 1.1);
    K.ball(.16, A, 0, .62, .25); return g;
  },
  sobek: (g, K, c) => quad(g, K, {...c, girth: .17, len: .62, h: .12, legR: .05, headR: .1, snout: .34, tail: 'long', eyeM: glow(0xffd040, 1.8)}),
  aziza: (g, K, c) => biped(g, K, {...c, tall: .6, wings: true, wingC: 0xd8f0a0, skin: 0x6a4a2a, eyeM: glow(0xf0e060, 2)}),
  mamiwata: (g, K, c) => { serpent(g, K, {...c, rise: .25, heads: 0, r: .08, fins: true}); const top = K.grp(0, .2, .05); biped(top, kit(top), {...c, longHair: 0x1a1010, skin: 0x6a4a30, tall: .8}); top.children.slice(0, 2).forEach(m => m.visible = false); return g; },
  kusarikku: (g, K, c) => biped(g, K, {...c, bullHead: true, skin: 0xa07a4a, wide: 1.1, staff: true}),
  pazuzu: (g, K, c) => biped(g, K, {...c, skin: 0x6a6050, hooked: true, wings: true, wingC: c.c2, bigEars: true, eyeM: glow(0xffa030, 2)}),
  huma: (g, K, c) => bird(g, K, {...c, plumes: 5, plumeLen: .85, crest: 3, up: .6, span: .6, bodyM: glow(c.c1, .3)}),
  karkadann: (g, K, c) => quad(g, K, {...c, girth: .22, len: .48, h: .26, legR: .07, headR: .13, snout: .14, ears: true, horns: .35, curl: -.2, hooves: true, tail: 'thin'}),
  whitediv: (g, K, c) => biped(g, K, {...c, wide: 1.3, tall: 1.2, skin: 0xe8e8e0, helmet: 0xe0e0d8, helmHorns: true, club: true, eyeM: glow(0xff3a3a, 2)}),
  ifrit: (g, K, c) => biped(g, K, {...c, floating: true, skin: 0xc04a2a, helmet: 0x3a1a10, helmHorns: true, eyeM: glow(0xffe04a, 2)}),
  marid: (g, K, c) => biped(g, K, {...c, floating: true, skin: 0x3a6a9a, wide: 1.2, tall: 1.2, beard: 0x2a4a7a, eyeM: glow(0xbfe8ff, 2)}),
  falak: (g, K, c) => serpent(g, K, {...c, r: .12, rad: .34, rise: .7, turns: 3, fins: true, dark: true, eyeM: glow(0xc070ff, 2)}),
  kinnara: (g, K, c) => biped(g, K, {...c, skin: 0xd8a878, hooked: true, wings: true, wingC: c.c2, crown: true}),
  yali: (g, K, c) => quad(g, K, {...c, lionMane: true, trunk: true, tusks: true, horns: .2, ears: true, girth: .2, eyeM: glow(0xffd040, 1.6)}),
  mamlambo: (g, K, c) => serpent(g, K, {...c, horseHead: true, r: .1, rise: .6, rad: .28, eyeM: glow(0x7affc8, 2)}),
  popobawa: (g, K, c) => biped(g, K, {...c, oneEye: true, wings: true, bat: true, wingC: 0x2a1a20, skin: 0x3a2a30, bigEars: true, tall: .8}),
  nandibear: (g, K, c) => quad(g, K, {...c, girth: .22, len: .42, h: .3, headR: .13, snout: .12, ears: true, hump: true, tail: 'thin', eyeM: glow(0xffb040, 1.8)}),
});

// creatures whose whole body is a snake's (or a snake's tail): the board runs a ripple down them so they slither
export const SLITHER = new Set(['medusa', 'hydra', 'jormungandr', 'emeraldserpent', 'apep', 'ninki', 'mamiwata', 'arwe', 'inkanyamba', 'mamlambo', 'tiamat', 'shahmaran', 'falak', 'naga', 'long', 'orochi', 'ladon', 'aido', 'vritra']);
export function hasFigure(id) { return !!BUILD[id]; }
// a philosopher: a robed, bearded figure with a scroll. Built once per philosopher, then cloned, so a full board shares its geometry.
const PHILO_FIG = {};
function philosopher(g, K, c, d) {
  biped(g, K, {...c, skin: 0xd8b48c, beard: d.beard || undefined, cape: c.c2, staff: d.id === 'ph-diogenes'});
  K.add(new THREE.CylinderGeometry(.035, .035, .2, 8), mat(0xf0e6cc), .2, .5, .12, 0, 0, Math.PI / 2); // the scroll
  return g;
}
export function buildFigure(d) {
  if (d.philo) { if (!PHILO_FIG[d.id]) { const g = new THREE.Group(); tierEye = eyeMat(d); try { philosopher(g, kit(g), {c1: d.look[0], c2: d.look[1]}, d); } finally { tierEye = null; } PHILO_FIG[d.id] = fit(g); } return PHILO_FIG[d.id].clone(); }
  const f = BUILD[d.id]; if (!f) return null;
  const g = new THREE.Group(), K = kit(g); tierEye = eyeMat(d); try { f(g, K, {c1: d.look[0], c2: d.look[1]}); } finally { tierEye = null; }
  // settle it on the floor and fit it to about one unit tall
  return fit(g);
}
function fit(g) {
  g.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(g), sz = box.getSize(new THREE.Vector3());
  const k = Math.min(1.1 / Math.max(sz.y, .4), 1.25 / Math.max(sz.x, sz.z, .4));
  const wrap = new THREE.Group(); g.position.y = -box.min.y; wrap.add(g); wrap.scale.setScalar(k); return wrap;
}
