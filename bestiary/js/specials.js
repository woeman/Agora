// Special-attack effects (Will, Dec 13): every champion's special gets a charge glow, a burst in its own colour and a jolt of the view,
// and a few get effects of their own: White Div's rock spikes, Ifrit's great fireball, Pazuzu's wind gusts.
// Every effect here is a short-lived 'gen' entry in the board's fx list; the board calls upd(x, k, dt) each frame, with k going
// from below 0 (still waiting) to 1, and then removes and disposes its mesh. Counts are kept small so phones keep up.
import * as THREE from 'three';

const AB = THREE.AdditiveBlending;
const glow = (col, op = 1) => new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: op, blending: AB, depthWrite: false, toneMapped: false});
const sm = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const put = (B, m, life, upd, delay = 0) => { B.S.add(m); B.fx.push({m, t: -delay, life, kind: 'gen', upd}); return m; };
const shake = (B, s) => { B.shake = Math.max(B.shake || 0, s); };
const at = (f, h) => f.g.position.clone().setY(h * (f.size || 1));
const later = (B, s, fn) => setTimeout(fn, s * 1000);
const alive = (B, f) => f && B.figs.has(f.key) && !f.dead;

// a ball of light that swells at the caster's chest, then pops
function charge(B, f, col, dur = .45, h = .7, r = .28) {
  const g = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(r * .5, 12, 8), glow(0xffffff)), halo = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), glow(col, .5));
  g.add(core, halo); g.position.copy(at(f, h));
  put(B, g, dur, (x, k) => { const q = Math.max(0, k); g.position.copy(at(f, h)); const s = .2 + 1.2 * sm(q / .85) * (q > .85 ? 1 + (q - .85) * 6 : 1); g.scale.setScalar(s); halo.material.opacity = .5 * (q > .85 ? 1 - (q - .85) / .15 : 1); core.material.opacity = q > .85 ? 1 - (q - .85) / .15 : 1; });
}
// sparks thrown out from a point
function sparks(B, p, col, n = 22, spd = 2.4, life = .6, delay = 0) {
  const pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2 - .2; vel.push(new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e) + .4, Math.sin(a) * Math.cos(e)).multiplyScalar(spd * (.5 + Math.random() * .7))); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(geo, new THREE.PointsMaterial({color: col, size: .09, transparent: true, blending: AB, depthWrite: false})); m.position.copy(p);
  put(B, m, life, (x, k, dt) => { m.visible = k > 0; if (k <= 0) return; const P = geo.attributes.position; for (let i = 0; i < n; i++) { const v = vel[i]; v.y -= 4 * dt; P.setXYZ(i, P.getX(i) + v.x * dt, Math.max(.02, P.getY(i) + v.y * dt), P.getZ(i) + v.z * dt); } P.needsUpdate = true; m.material.opacity = 1 - k * k; }, delay);
}
// a burst of light on a spot: a bright ball and a flat shock ring
function burst(B, p, col, s = 1, delay = 0) {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.3 * s, 14, 10), glow(col, .9)); ball.position.copy(p);
  put(B, ball, .35, (x, k) => { ball.visible = k > 0; const q = Math.max(0, k); ball.scale.setScalar(.5 + 1.6 * q); ball.material.opacity = .9 * (1 - q); }, delay);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.25, .36, 40), glow(col)); ring.rotation.x = -Math.PI / 2; ring.position.copy(p).setY(.1);
  ring.material.side = THREE.DoubleSide;
  put(B, ring, .55, (x, k) => { ring.visible = k > 0; const q = Math.max(0, k); ring.scale.setScalar(1 + 3.2 * s * sm(q)); ring.material.opacity = 1 - q; }, delay);
}
// a column of light rising round the caster
function pillar(B, f, col) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.42, .5, 1, 24, 1, true), glow(col, .55)); m.material.side = THREE.DoubleSide;
  put(B, m, .7, (x, k) => { const q = Math.max(0, k); m.position.copy(f.g.position).setY(.8 * q * (f.size || 1)); m.scale.set(1 - .3 * q, 1.8 * sm(q / .4) * (f.size || 1), 1 - .3 * q); m.material.opacity = .55 * (1 - q); });
}

// every champion's special: charge, pillar, sparks, a burst in its own colour, a small jolt, and a burst on each target as the blow lands
export function genericCast(B, f, col, tg) {
  const c = new THREE.Color(col);
  if (!B.still) { charge(B, f, c, .35); pillar(B, f, c); sparks(B, at(f, .7), c, 18, 2.2, .7, .3); }
  burst(B, at(f, .5), c, 1.1, B.still ? 0 : .3); later(B, B.still ? 0 : .3, () => shake(B, .14));
  tg.slice(0, 6).forEach((v, i) => burst(B, at(v, .55), c, .7, (B.still ? 0 : .38) + i * .03));
}

// White Div (Will, Dec 13): rock spikes burst out of the ground one after another, running from him to each foe, with dust and a jolt,
// then sink back. Returns how long until the spikes reach the foes, so the board can hold the hit flashes till then.
export function rockCast(B, f, tg) {
  const lines = tg.filter(Boolean).sort((a, b) => a.g.position.distanceTo(f.g.position) - b.g.position.distanceTo(f.g.position)).slice(0, 5);
  const o = f.g.position.clone().setY(0), stoneCol = [0x392943, 0x281e38, 0x59466d];
  let reach = .35;
  lines.forEach((v, li) => {
    const d = v.g.position.clone().setY(0).sub(o), L = d.length(); if (L < .1) return; d.normalize();
    const side = new THREE.Vector3(-d.z, 0, d.x), n = Math.min(8, Math.max(3, Math.round(L / .42)));
    for (let i = 0; i < n; i++) {
      const s = (i + 1) / n, delay = .3 + i * .055 + li * .02, h = .35 + .45 * s + Math.random() * .2, r = .11 + .07 * s;
      const p = o.clone().addScaledVector(d, .35 + (L - .35) * s).addScaledVector(side, (Math.random() - .5) * .22 + (i % 2 ? .1 : -.1));
      const g = new THREE.Group(); g.position.copy(p);
      const rock = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), new THREE.MeshStandardMaterial({color: stoneCol[i % 3], emissive: 0x7013cd, roughness: .68, flatShading: true}));
      rock.castShadow = !B.still; rock.rotation.set((Math.random() - .5) * .35 + d.z * .25, Math.random() * Math.PI, (Math.random() - .5) * .35 - d.x * .25);
      const shard = new THREE.Mesh(new THREE.ConeGeometry(r * .55, h * .6, 4), rock.material.clone()); shard.position.set(r * .9, -h * .2, 0); shard.rotation.z = -.5; rock.add(shard);
      g.add(rock);
      const life = 1.25 - i * .05;
      put(B, g, life, (x, k) => { g.visible = k > 0; if (k <= 0) return; const tm = k * life;
        const up = tm < .12 ? sm(tm / .12) * 1.12 : tm < .2 ? 1.12 - .12 * sm((tm - .12) / .08) : 1, down = sm((k - .72) / .28); // shoots up past its height, settles, later sinks
        rock.material.emissiveIntensity = shard.material.emissiveIntensity = .14 + (1 - k) ** 3 * (.72 + .32 * f.star);
        rock.position.y = h * (up - .5) - h * 1.05 * down; }, delay);
      if (i % 2 === 0 || i === n - 1) { // dust kicked up round the rocks
        const dust = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), new THREE.MeshBasicMaterial({color: 0x8e53cc, transparent: true, opacity: .45, depthWrite: false})); dust.position.copy(p).setY(.12);
        put(B, dust, .7, (x, k) => { dust.visible = k > 0; const q = Math.max(0, k); dust.scale.set(1 + 2.4 * q, .6 + 1.2 * q, 1 + 2.4 * q); dust.position.y = .12 + .25 * q; dust.material.opacity = .45 * (1 - q); }, delay);
      }
      if (i === n - 1) { reach = Math.max(reach, delay + .1); later(B, delay + .08, () => { shake(B, .3); if (alive(B, v)) burst(B, at(v, .3), 0xe4baff, .8); }); }
    }
  });
  if (!B.still) charge(B, f, new THREE.Color(0xb456ff), .3, .9, .22);
  return reach;
}

// a ball of fire: a white-hot core, an orange body and a red halo, flickering
function fireball(r) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r * .55, 14, 10), glow(0xfff2c0)), new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), glow(0xff8a1a, .8)), new THREE.Mesh(new THREE.SphereGeometry(r * 1.6, 14, 10), glow(0xd02a00, .35)));
  return g;
}
const flick = (g, T, s) => { g.children[1].scale.setScalar(1 + .12 * Math.sin(T * 37)); g.children[2].scale.setScalar(1 + .18 * Math.sin(T * 23 + 1)); g.scale.setScalar(s); };
// embers that fall from a moving fire
function trail(B, g, n, life) {
  for (let i = 0; i < n; i++) { const e = new THREE.Mesh(new THREE.SphereGeometry(.05 + Math.random() * .05, 6, 4), glow(new THREE.Color().setHSL(.04 + Math.random() * .06, 1, .55)));
    let p0 = null; put(B, e, .45, (x, k) => { e.visible = k > 0; if (k <= 0) return; if (!p0) { p0 = g.position.clone().add(new THREE.Vector3((Math.random() - .5) * .2, (Math.random() - .5) * .2, (Math.random() - .5) * .2)); } e.position.copy(p0).setY(p0.y - .3 * k * k); e.scale.setScalar(1 - k); e.material.opacity = 1 - k; }, life * i / n); }
}
// fire flaring out on the floor round a spot
function fireRing(B, p, rad, n = 18, delay = 0) {
  const c = p.clone().setY(.25);
  for (let i = 0; i < n; i++) {
    const ang = i / n * Math.PI * 2 + Math.random() * .3, m = new THREE.Mesh(new THREE.SphereGeometry(.15 + Math.random() * .12, 8, 6), glow(new THREE.Color().setHSL(.03 + Math.random() * .07, 1, .5 + Math.random() * .15)));
    const to = c.clone().add(new THREE.Vector3(Math.cos(ang) * rad, .1 + Math.random() * .5, Math.sin(ang) * rad));
    put(B, m, .6, (x, k) => { m.visible = k > 0; const q = Math.max(0, k); m.position.lerpVectors(c, to, sm(q * 1.4)); m.scale.setScalar(.6 + 1.5 * q); m.material.opacity = 1 - q * q; }, delay + Math.random() * .06);
  }
}
// flames that cling to a burning champion for a while, licking up round it
function burning(B, v, life) {
  if (B.still || !alive(B, v)) return;
  const g = new THREE.Group(), fl = [];
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(.08, .34, 6), glow(new THREE.Color().setHSL(.04 + i * .015, 1, .55), .85)); const a = i / 5 * Math.PI * 2; m.position.set(Math.cos(a) * .22, .2, Math.sin(a) * .22); m.userData.ph = Math.random() * 6; g.add(m); fl.push(m); }
  put(B, g, life, (x, k) => { const on = alive(B, v); g.position.copy(v.g.position); g.scale.setScalar(v.size || 1); const fade = Math.min(1, (1 - k) * 4) * (on ? 1 : 0), T = performance.now() / 1000;
    for (const m of fl) { const s = .7 + .45 * Math.abs(Math.sin(T * 9 + m.userData.ph)); m.scale.set(1, s, 1); m.position.y = .1 + .17 * s; m.material.opacity = .85 * fade; } g.rotation.y += .02; });
}
// Ifrit's ordinary attack (Will, Dec 13: much more forceful): a big fireball hurled at the foe with embers falling behind, bursting on it
export function fireShot(B, a, b) {
  const from = at(a, .95), to = at(b, .55), life = Math.min(.42, .2 + from.distanceTo(to) * .06), g = fireball(.16);
  put(B, g, life, (x, k) => { const q = Math.max(0, k); g.position.lerpVectors(from, to, q).setY(from.y + (to.y - from.y) * q + Math.sin(q * Math.PI) * .35); flick(g, x.t, 1); });
  if (!B.still) trail(B, g, 5, life);
  B.schedule(() => {
    if (B.figs.get(b.key) !== b) return;
    burst(B, to, 0xff8a2a, .6); fireRing(B, b.g.position, .55, B.still ? 6 : 10); shake(B, .08);
  }, life * 1000);
}
// Ifrit's Smokeless Fire (Will, Dec 13): arms up, a great fireball swells over his head with embers swirling into it, he hurls it,
// it bursts over the foe and its neighbours, the view flashes and shakes, and flames cling to everyone it hit. Returns when it lands.
export function ifritCast(B, a, tg) {
  const main = tg[0]; if (!main) return 0;
  const chg = B.still ? 0 : .6, fly = B.still ? 0 : .3, land = chg + fly;
  const top = () => at(a, 1.75), g = fireball(.3), dst = at(main, .6);
  if (!B.still) {
    put(B, g, chg + fly, (x, k) => { const tm = Math.max(0, k) * (chg + fly);
      if (tm < chg) { g.position.copy(top()); flick(g, x.t, .25 + .95 * sm(tm / chg)); }
      else { const q = (tm - chg) / fly, s = top(); g.position.lerpVectors(s, dst, q * q).setY(s.y + (dst.y - s.y) * q * q + Math.sin(q * Math.PI) * .25); flick(g, x.t, 1.2); } });
    for (let i = 0; i < 14; i++) { const e = new THREE.Mesh(new THREE.SphereGeometry(.04, 6, 4), glow(0xffb040)); const a0 = Math.random() * Math.PI * 2, r0 = .7 + Math.random() * .4, y0 = Math.random() * .6 - .2;
      put(B, e, chg, (x, k) => { const q = Math.max(0, k); const r = r0 * (1 - q), an = a0 + q * 6; e.position.copy(top()).add(new THREE.Vector3(Math.cos(an) * r, y0 * (1 - q), Math.sin(an) * r)); e.material.opacity = q < .9 ? 1 : (1 - q) * 10; }); }
    trail(B, g, 6, fly);
    B.schedule(() => shake(B, .06), chg * 1000);
  }
  B.schedule(() => {
    if (B.figs.get(main.key) !== main) return;
    const c = main.g.position.clone();
    burst(B, c.clone().setY(.6), 0xffc060, 1.6); burst(B, c.clone().setY(.4), 0xff4a10, 1.2, .05);
    fireRing(B, c, 1.25, B.still ? 8 : 24); sparks(B, c.clone().setY(.5), 0xffa040, B.still ? 0 : 24, 3, .7);
    tg.forEach(v => { if (v !== main && alive(B, v)) fireRing(B, v.g.position, .5, 8, .08); burning(B, v, 3); });
    shake(B, .4); if (B.flash) B.flash(0xff8a3a, .35);
  }, land * 1000);
  return land;
}

// Pazuzu's wind (Will, Dec 13): rings of wind and streaks rushing from him to the foe, a swirl where it lands.
// The ordinary attack is a pale gust; West Wind, his special, a big sickly green one.
export function gust(B, a, b, big) {
  const col = new THREE.Color(big ? 0x9fdc5a : 0xe4ecf4), from = at(a, .9), to = at(b, .55), dir = to.clone().sub(from), L = dir.length(); dir.normalize();
  const life = big ? .5 : .32, q0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir), side = new THREE.Vector3(-dir.z, 0, dir.x);
  const nr = B.still ? 1 : big ? 4 : 2;
  for (let i = 0; i < nr; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(big ? .26 : .18, big ? .045 : .03, 6, 28), glow(col, .9)); m.quaternion.copy(q0);
    put(B, m, life, (x, k) => { m.visible = k > 0; const q = Math.max(0, k); m.position.copy(from).addScaledVector(dir, L * q); m.scale.setScalar(.6 + (big ? 1.4 : .8) * q); m.rotateZ(.3); m.material.opacity = .9 * (1 - q * q); }, i * (big ? .07 : .06));
  }
  const ns = B.still ? 0 : big ? 10 : 5;
  for (let i = 0; i < ns; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(.025, .025, .5), glow(col, .7)); m.quaternion.copy(q0); const off = side.clone().multiplyScalar((Math.random() - .5) * (big ? .7 : .4)).setY((Math.random() - .5) * .4);
    put(B, m, life * .9, (x, k) => { m.visible = k > 0; const q = Math.max(0, k); m.position.copy(from).add(off).addScaledVector(dir, L * sm(q)); m.scale.z = .5 + 2 * Math.sin(q * Math.PI); m.material.opacity = .7 * (1 - q); }, Math.random() * .12);
  }
  later(B, life * .8, () => { if (!B.figs.has(b.key)) return;
    if (big && !B.still) { // a green swirl hanging round the foe
      const pts = 40, pos = new Float32Array(pts * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const sw = new THREE.Points(geo, new THREE.PointsMaterial({color: col, size: .08, transparent: true, blending: AB, depthWrite: false}));
      put(B, sw, 1, (x, k) => { sw.position.copy(b.g.position); const P = geo.attributes.position; for (let i = 0; i < pts; i++) { const u = i / pts, an = u * 14 + x.t * 7, r = .25 + .45 * u * (1 - k * .5); P.setXYZ(i, Math.cos(an) * r, .1 + u * 1.1, Math.sin(an) * r); } P.needsUpdate = true; sw.material.opacity = 1 - k; });
      shake(B, .16);
    }
    burst(B, to, col, big ? .9 : .45);
  });
  return life * .8;
}

// Apep's attack (Will, Dec 13): she rears and strikes, and at the strike a glob of dark venom leaves her jaws and flies to the foe,
// trailing drips, and splashes green on it
export function venomSpit(B, a, b) {
  const lag = B.still ? 0 : .34;
  later(B, lag, () => {
    if (!B.figs.has(a.key) || !B.figs.has(b.key)) return;
    const from = new THREE.Vector3();
    const mb = a.mouthB || a.headB; if (mb) { mb.getWorldPosition(from); const d = b.g.position.clone().sub(a.g.position).setY(0).normalize(); from.addScaledVector(d, .16 * (a.size || 1)); } else from.copy(at(a, .8));
    const to = at(b, .55), life = Math.min(.4, .18 + from.distanceTo(to) * .06), g = new THREE.Group();
    // a bright green glob with a long glowing streak behind it (Will, Dec 13)
    const tail = new THREE.Mesh(new THREE.ConeGeometry(.06, .7, 10, 1, true), glow(0x5aff2a, .55)); tail.rotation.x = -Math.PI / 2; tail.position.z = -.35;
    const tail2 = new THREE.Mesh(new THREE.ConeGeometry(.03, .45, 8, 1, true), glow(0xd8ffb0, .7)); tail2.rotation.x = -Math.PI / 2; tail2.position.z = -.22;
    g.add(new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), glow(0xeaffd0)), new THREE.Mesh(new THREE.SphereGeometry(.08, 10, 8), glow(0x6aff2a, .85)), new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), glow(0x2ad010, .3)), tail, tail2);   // smaller (Will, Dec 13: the green blob was too big)
    // straight on at the target (Will, Dec 13), no lob
    put(B, g, life, (x, k) => { const q = Math.max(0, k); g.position.lerpVectors(from, to, q); g.lookAt(to); tail.scale.y = .3 + .7 * Math.min(1, q * 4); tail2.scale.y = tail.scale.y; });
    // venom drips off it as it flies, falls to the ground and leaves small green splats that fade
    if (!B.still) for (let i = 0; i < 7; i++) { const dl = life * (i + .5) / 7, s = {p: null}, fall = .32;
      const dr = new THREE.Mesh(new THREE.SphereGeometry(.035, 6, 4), glow(0x4cf01c, .95));
      put(B, dr, fall, (x, k) => { dr.visible = k > 0; if (k <= 0) return; s.p ||= g.position.clone(); dr.position.copy(s.p).setY(s.p.y + (.03 - s.p.y) * k * k); dr.scale.set(1, 1 + k, 1); }, dl);
      const sp = new THREE.Mesh(new THREE.CircleGeometry(.08, 12), glow(0x39e014, .85)); sp.rotation.x = -Math.PI / 2; sp.visible = false;
      put(B, sp, 1.3, (x, k) => { sp.visible = k > 0 && !!s.p; if (!sp.visible) return; sp.position.set(s.p.x, .025, s.p.z); sp.scale.setScalar(.4 + .8 * Math.min(1, k * 8)); sp.material.opacity = .85 * (1 - k); }, dl + fall); }
    later(B, life, () => { if (!B.figs.has(b.key)) return; burst(B, to, 0x7aff3a, .38); sparks(B, to, 0x5ad02a, B.still ? 0 : 14, 1.6, .5); });
  });
}

// Bahamut's special (Will, Dec 13): the bull springs off the fish's back, the jewel fires a laser down at each target in turn,
// then the bull lands with a golden shockwave round them both
function beam(B, from, to, col, life = .38) {
  const d = to.clone().sub(from), L = d.length(), g = new THREE.Group(); g.position.copy(from).addScaledVector(d, .5);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const core = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 8, 1, true), glow(0xffffff)), halo = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, 1, 10, 1, true), glow(col, .6));
  g.add(core, halo); g.scale.set(1, L, 1);
  put(B, g, life, (x, k) => { const q = Math.max(0, k), w = q < .15 ? q / .15 : 1 - Math.max(0, q - .6) / .4; core.scale.set(w, 1, w); halo.scale.set(w * (1 + .25 * Math.sin(q * 60)), 1, w * (1 + .25 * Math.sin(q * 60))); halo.material.opacity = .6 * w; });
}
export function bahamutCast(B, f, tg) {
  const T = B.still ? [0, 0, 0] : [.62, .14, 1.25], col = 0xff3d8a;
  if (f.jewel) f.jewel.up = 2;
  const hits = tg.filter(Boolean).slice(0, 4);
  hits.forEach((v, i) => later(B, T[0] + i * T[1], () => {
    if (!alive(B, f) || !B.figs.has(v.key)) return;
    const from = new THREE.Vector3(); if (f.jewelB) f.jewelB.getWorldPosition(from); else from.copy(at(f, 1.6));
    const to = at(v, .45); beam(B, from, to, col); burst(B, to, col, .9); sparks(B, to, 0xffd0e6, B.still ? 0 : 16, 2.2, .45); shake(B, .18);
  }));
  later(B, T[2], () => { if (!alive(B, f)) return;
    const o = f.g.position.clone().setY(.04), ring = new THREE.Mesh(new THREE.RingGeometry(.6, .8, 40, 1), glow(0xffd36b, .9)); ring.rotation.x = -Math.PI / 2; ring.position.copy(o);
    put(B, ring, .7, (x, k) => { const q = Math.max(0, k); ring.scale.setScalar(.4 + 2.4 * q); ring.material.opacity = .9 * (1 - q); });
    burst(B, o.clone().setY(.3), 0xffd36b, 1.2); sparks(B, o.clone().setY(.2), 0xffe7a8, B.still ? 0 : 20, 3, .5); shake(B, .45); });
  return B.still ? 0 : T[0] + .1;
}

// Tiamat's breath (Will, Dec 13): a light blue bolt of sea water out of her mouth, with a long glowing trail and spray
const mouthAt = (a, fwd, b) => { const p = new THREE.Vector3(), mb = a.mouthB || a.headB;
  if (mb) { mb.getWorldPosition(p); if (b) p.addScaledVector(b.g.position.clone().sub(a.g.position).setY(0).normalize(), fwd * (a.size || 1)); } else p.copy(at(a, 1.1)); return p; };
function bolt(B, from, to, life, cols, r = 1) {
  const g = new THREE.Group();
  const tail = new THREE.Mesh(new THREE.ConeGeometry(.12 * r, 1.1 * r, 10, 1, true), glow(cols[1], .5)); tail.rotation.x = -Math.PI / 2; tail.position.z = -.55 * r;
  const tail2 = new THREE.Mesh(new THREE.ConeGeometry(.06 * r, .7 * r, 8, 1, true), glow(cols[0], .75)); tail2.rotation.x = -Math.PI / 2; tail2.position.z = -.35 * r;
  g.add(new THREE.Mesh(new THREE.SphereGeometry(.08 * r, 10, 8), glow(cols[0])), new THREE.Mesh(new THREE.SphereGeometry(.16 * r, 10, 8), glow(cols[1], .8)), new THREE.Mesh(new THREE.SphereGeometry(.26 * r, 10, 8), glow(cols[2], .3)), tail, tail2);
  put(B, g, life, (x, k) => { const q = Math.max(0, k); g.position.lerpVectors(from, to, q); g.lookAt(to); tail.scale.y = .3 + .7 * Math.min(1, q * 4); tail2.scale.y = tail.scale.y; g.children[1].scale.setScalar(1 + .15 * Math.sin(q * 50)); });
  return g;
}
function spray(B, p, n, col, delay = 0) {   // droplets thrown up and falling back
  for (let i = 0; i < (B.still ? 0 : n); i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.03 + Math.random() * .03, 6, 4), glow(col, .9)), v = new THREE.Vector3((Math.random() - .5) * 2.4, 1.4 + Math.random() * 1.6, (Math.random() - .5) * 2.4);
    put(B, d, .6, (x, k) => { d.visible = k > 0; if (k <= 0) return; const tm = k * .6; d.position.set(p.x + v.x * tm, p.y + v.y * tm - 4.5 * tm * tm, p.z + v.z * tm); d.material.opacity = .9 * (1 - k); }, delay); }
}
export function tideShot(B, a, b) {
  const lag = B.still ? 0 : .5;   // let the head rear and come forward first
  later(B, lag, () => {
    if (!B.figs.has(a.key) || !B.figs.has(b.key)) return;
    const from = mouthAt(a, .12, b), to = at(b, .55), life = Math.min(.42, .2 + from.distanceTo(to) * .06);
    burst(B, from, 0x9fe6ff, .45); bolt(B, from, to, life, [0xf2fdff, 0x7fdcff, 0x2a9de8]);
    later(B, life, () => { if (!B.figs.has(b.key)) return; burst(B, to, 0x9fe6ff, .75); spray(B, to, 10, 0xbdf0ff); shake(B, .1); });
  });
}
// her special, Primeval Sea: she rises and rears, the light blue torrent pours from her mouth onto the target, and the sea
// bursts up round it in a flooding ring with a column of water and spray (Will, Dec 13)
export function tiamatCast(B, f, main, tg) {
  const T = B.still ? 0 : .78, life = B.still ? .01 : .5;
  if (!B.still) { const c = new THREE.Mesh(new THREE.SphereGeometry(.18, 12, 8), glow(0xbdf0ff, .8)); let p0 = null;
    put(B, c, T, (x, k) => { if (k <= 0) return; c.position.copy(mouthAt(f, .08, main)); c.scale.setScalar(.4 + 1.6 * k * k); c.material.opacity = .8 * (k < .9 ? 1 : (1 - k) * 10); }); }
  later(B, T, () => {
    if (!alive(B, f) || !B.figs.has(main.key)) return;
    const from = mouthAt(f, .15, main), to = at(main, .4);
    for (let i = 0; i < 3; i++) bolt(B, from, to, life, [0xf2fdff, 0x7fdcff, 0x2a9de8], 1.6 - i * .3).position.copy(from);
    later(B, life, () => {
      const o = main.g.position.clone().setY(.04);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, 1, 14, 1, true), glow(0x7fdcff, .55)); col.position.copy(o);
      put(B, col, .8, (x, k) => { const q = Math.max(0, k), h = 2.2 * Math.sin(Math.min(1, q * 1.6) * Math.PI * .5) * (1 - Math.max(0, q - .6) / .4); col.scale.set(1 + q * .6, Math.max(.01, h), 1 + q * .6); col.position.y = h / 2; col.material.opacity = .55 * (1 - q * .7); });
      for (let r = 0; r < 2; r++) { const ring = new THREE.Mesh(new THREE.RingGeometry(.7, .95, 40, 1), glow(r ? 0xd8f8ff : 0x2a9de8, .85)); ring.rotation.x = -Math.PI / 2; ring.position.copy(o);
        put(B, ring, .8, (x, k) => { const q = Math.max(0, k); ring.scale.setScalar(.3 + 2.1 * q); ring.material.opacity = .85 * (1 - q); }, r * .12); }
      burst(B, o.clone().setY(.4), 0x9fe6ff, 1.3); spray(B, o.clone().setY(.3), 24, 0xbdf0ff); shake(B, .4);
      tg.filter(v => v && v !== main && B.figs.has(v.key)).forEach(v => { burst(B, at(v, .3), 0x7fdcff, .7, .1); spray(B, at(v, .2), 8, 0xbdf0ff, .1); });
    });
  });
  return B.still ? 0 : T + life;
}

// Karkadann's special (Will, Dec 13): he backs off, charges and drives his head down in a huge bash; the horn flashes as it
// lands, the ground cracks open in a ring of dust and stone round the target
export function karkadannCast(B, f, main, tg) {
  const T = B.still ? 0 : 1.08;
  later(B, T * .55, () => { if (alive(B, f)) charge(B, f, 0xfff2d0, T * .45, 1.0, .22); });
  later(B, T, () => {
    if (!alive(B, f) || !B.figs.has(main.key)) return;
    const o = main.g.position.clone().setY(.04);
    for (let r = 0; r < 2; r++) { const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .8, 36, 1), glow(r ? 0xffe2a0 : 0x9a7a52, r ? .8 : .7)); ring.rotation.x = -Math.PI / 2; ring.position.copy(o);
      put(B, ring, .65, (x, k) => { const q = Math.max(0, k); ring.scale.setScalar(.3 + 2 * q); ring.material.opacity = (r ? .8 : .7) * (1 - q); }, r * .08); }
    if (!B.still) for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rock = new THREE.Mesh(new THREE.ConeGeometry(.07, .3, 4), new THREE.MeshStandardMaterial({color: 0x6b6258, flatShading: true}));
      const v = new THREE.Vector3(Math.cos(a) * 1.6, 2.2 + Math.random(), Math.sin(a) * 1.6);
      put(B, rock, .6, (x, k) => { const tm = Math.max(0, k) * .6; rock.position.set(o.x + v.x * tm, Math.max(.05, .1 + v.y * tm - 6 * tm * tm), o.z + v.z * tm); rock.rotation.set(tm * 9, tm * 5, 0); }); }
    burst(B, at(main, .5), 0xfff0c8, 1.1); sparks(B, at(main, .5), 0xffe2a0, B.still ? 0 : 18, 2.6, .5); shake(B, .55);
    tg.filter(v => v && v !== main && B.figs.has(v.key)).forEach(v => burst(B, at(v, .3), 0xc9b79a, .6, .1));
  });
  return B.still ? 0 : T + .05;
}

// Apep's special (Will, Dec 13): no clean ring. A pool of poison spreads out on the ground as a lumpy, uneven blob,
// a new shape every time: a dark toxic core, a sickly bright rim, bubbles that swell and pop, and a green haze rising.
function blobGeo(r, seed) {
  const h = [2, 3, 4, 5, 7].map(k => [(.22 + Math.random() * .18) / Math.sqrt(k - 1), Math.random() * 6.28, k]), s = new THREE.Shape(), N = 40;
  for (let i = 0; i <= N; i++) { const t = i / N * 6.2832; let q = 1; for (const [a, p, k] of h) q += a * Math.sin(k * t + p + seed); q += (Math.random() - .5) * .08;
    const x = Math.cos(t) * r * Math.max(.45, q), y = Math.sin(t) * r * Math.max(.45, q); i ? s.lineTo(x, y) : s.moveTo(x, y); }
  return new THREE.ShapeGeometry(s);
}
const VENOM = {rim: 0x4fc42a, core: 0x1d5a08, sheen: 0x2aa818, bub: [0x7ad84a, 0x39b814, 0xb0e88a], haze: 0x2aa818, grow: 1.1, glow: .65};   // a deeper, less neon green that spreads slowly (Will, Dec 13)
const SEA = {rim: 0xb8f0ff, core: 0x0d4a66, sheen: 0x4fc8e8, bub: [0xe8fbff, 0x9fe6ff, 0x5fd0f0], haze: 0xbfeaff, grow: .45, glow: 1};
export function poisonPool(B, p, r = 1, delay = 0, life = 1.7, K = VENOM) {
  const seed = Math.random() * 6.28, g = new THREE.Group(); g.position.copy(p).setY(.035); g.rotation.y = Math.random() * 6.28;
  const rim = new THREE.Mesh(blobGeo(r, seed), glow(K.rim, .55)), core = new THREE.Mesh(blobGeo(r * .8, seed + .7), new THREE.MeshBasicMaterial({color: K.core, transparent: true, opacity: .85, depthWrite: false})),
    sheen = new THREE.Mesh(blobGeo(r * .45, seed + 2.1), glow(K.sheen, .5));
  [rim, core, sheen].forEach((m, i) => { m.rotation.x = -Math.PI / 2; m.position.y = i * .006; g.add(m); });
  put(B, g, life, (x, k) => { g.visible = k > 0; if (k <= 0) return; const tm = k * life, grow = sm(Math.min(1, tm / K.grow)), fade = 1 - sm((k - .65) / .35);
    g.scale.set(grow * (1 + .06 * Math.sin(tm * 7 + seed)), 1, grow * (1 + .06 * Math.cos(tm * 6 + seed)));   // it keeps oozing, never quite round
    sheen.rotation.z = tm * .4; const gl = K.glow * fade * (.4 + .6 * grow); rim.material.opacity = .55 * gl; core.material.opacity = .85 * fade; sheen.material.opacity = .5 * gl * (.85 + .15 * Math.sin(tm * 4)); }, delay);
  if (B.still) return;
  for (let i = 0; i < Math.round(7 * r + 3); i++) {   // bubbles that swell and pop on the pool
    const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r * .7, b = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), glow(K.bub[i % 3], .9)), st = .2 + Math.random() * (life - .7), sz = .03 + Math.random() * .05 * r;
    b.position.set(p.x + Math.cos(a) * d, .05, p.z + Math.sin(a) * d);
    put(B, b, .45, (x, k) => { b.visible = k > 0 && k < 1; const q = Math.max(0, k); b.scale.setScalar(sz * (q < .8 ? sm(q / .8) : 1 + 2 * (q - .8))); b.material.opacity = q < .8 ? .9 : .9 * (1 - (q - .8) * 5); }, delay + st);
  }
  for (let i = 0; i < 4; i++) {   // a low green haze lifting off it
    const m = new THREE.Mesh(new THREE.SphereGeometry(.22 * r, 8, 6), glow(K.haze, .22)); m.position.set(p.x + (Math.random() - .5) * r, .15, p.z + (Math.random() - .5) * r);
    put(B, m, 1.1, (x, k) => { m.visible = k > 0; const q = Math.max(0, k); m.scale.set(1 + q, .6 + q * .8, 1 + q); m.position.y = .15 + .5 * q; m.material.opacity = .22 * (1 - q); }, delay + .2 + i * .12);
  }
}
export function apepCast(B, f, tg) {
  const w = B.still ? 0 : .4;
  if (f.froth) f.froth.up = 1.2;
  if (!B.still) { const c = new THREE.Color(0x39e014); charge(B, f, c, .35); sparks(B, mouthAt(f, .1), 0x9dff4a, 12, 1.6, .5, .25); }
  later(B, w, () => { if (!alive(B, f)) return; poisonPool(B, f.g.position, .85 * (f.size || 1), 0, 1.9); shake(B, .2); });
  tg.filter(Boolean).slice(0, 6).forEach((v, i) => later(B, w + .15 + i * .05, () => { if (!B.figs.has(v.key)) return; poisonPool(B, v.g.position, .38 + Math.random() * .12, 0, 1.6); spray(B, at(v, .3), 6, 0x6aff2a); }));
  return w + .2;
}

// The Kraken (Will, Dec 13): sea water splashes off every blow, and his special throws a storm of it.
export function krakenSplash(B, v, big = 1, delay = 0) {
  if (B.still) return; const p = at(v, .25);
  spray(B, p, Math.round(14 * big), 0x9fe6ff, delay); spray(B, p, Math.round(6 * big), 0xffffff, delay + .03);
  poisonPool(B, v.g.position, .45 * big, delay, 1.1, SEA);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.12 * big, .3 * big, 1, 10, 1, true), glow(0xbfeaff, .5)); col.material.side = THREE.DoubleSide;
  put(B, col, .5, (x, k) => { col.visible = k > 0; const q = Math.max(0, k); col.position.copy(v.g.position).setY(.45 * big * sm(q / .3)); col.scale.set(1 + q, .9 * big * sm(q / .3) * (1 - .6 * q) + .01, 1 + q); col.material.opacity = .5 * (1 - q); }, delay);
}
export function krakenCast(B, f, tg) {
  const w = B.still ? 0 : .95;   // his arms thrash in front of his face first, then hurl forward as the wave breaks
  if (!B.still) { poisonPool(B, f.g.position, 1.1 * (f.size || 1), .1, 1.6, SEA); for (let i = 0; i < 5; i++) spray(B, at(f, .2 + Math.random() * .3), 6, 0x9fe6ff, .15 + i * .15); }
  later(B, w, () => { if (!alive(B, f)) return; poisonPool(B, f.g.position, 1.6 * (f.size || 1), 0, 1.4, SEA); spray(B, at(f, .3), 26, 0xbfeaff); shake(B, .35); });
  tg.filter(Boolean).slice(0, 6).forEach((v, i) => later(B, w + .12 + i * .06, () => { if (B.figs.has(v.key)) { krakenSplash(B, v, 1.5); shake(B, .2); } }));
  return w + .15;
}
