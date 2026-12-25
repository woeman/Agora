// Reading a fight (Will, Dec 18: the third batch of refinements). All of it is drawn, never simulated: the battle,
// its random numbers and every tile stay exactly as they were.
//  - wind-up: a champion whose mana is nearly full glows at its feet and marks the tile of the foe its spell will
//    go for, and its mana bar pulses, so a big spell is seen coming rather than only seen landing;
//  - target line: tap a champion mid-fight to see a line to whoever it is attacking (and a ring on that foe);
//  - finale: the round's end eases the camera in on the last blow, the winners hop and cheer, and the side's top
//    damage dealer is named;
//  - hit reactions: light hits flinch, heavy ones stagger (footwork.js), crits flash white on the body;
//  - landing dust: a flier coming down to strike kicks up a puff of dust.
import * as THREE from 'three';

const READY = .8; // the share of a full mana bar at which the wind-up shows
const ringGeo = () => new THREE.RingGeometry(.36, .46, 40);
const flat = m => { m.rotation.x = -Math.PI / 2; return m; };
const glowMat = col => new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});

let soft;
function softTexture() {
  if (soft) return soft;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.45, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return soft = new THREE.CanvasTexture(c);
}

export function manaReady(u) {
  return !!u && u.alive && u.maxMana > 0 && Number.isFinite(u.maxMana) && u.mana >= u.maxMana * READY && !(u.stun > 0);
}

// Called for every figure, every frame of a battle.
export function windup(board, f, u, T) {
  const on = !board.still && board.battle && manaReady(u) && !f.dead;
  if (f.ready !== !!on) { f.ready = !!on; f.el?.classList?.toggle('ready', f.ready); }
  if (!on && !f.wind) return;
  if (!f.wind) {
    const col = f.side === 'A' ? 0x7fc8ff : 0xff7aa0;
    const self = flat(new THREE.Mesh(ringGeo(), glowMat(col))), mark = flat(new THREE.Mesh(new THREE.RingGeometry(.28, .4, 4, 1), glowMat(col)));
    board.S.add(self, mark); f.wind = {self, mark, k: 0};
  }
  const w = f.wind, full = on ? Math.min(1, (u.mana / u.maxMana - READY) / (1 - READY)) : 0;
  w.k += ((on ? .45 + .55 * full : 0) - w.k) * Math.min(1, (board.lastDt || .016) * 10);
  const pulse = .7 + .3 * Math.sin(T * (6 + 6 * full));
  w.self.position.copy(f.g.position).setY(.06); w.self.scale.setScalar((f.size || 1) * (1 + .12 * pulse));
  w.self.material.opacity = .75 * w.k * pulse; w.self.visible = w.k > .02;
  const foe = u?.target?.alive && !u.target.hidden ? board.byUid?.(u.target.uid) : null;
  w.mark.visible = !!foe && w.k > .02;
  if (foe) { w.mark.position.copy(foe.g.position).setY(.07); w.mark.rotation.z = T * 1.5; w.mark.scale.setScalar((foe.size || 1) * (1.15 - .15 * pulse)); w.mark.material.opacity = .9 * w.k * pulse; }
  if (!on && w.k < .02) dropWind(board, f);
}
export function dropWind(board, f) {
  if (!f.wind) return;
  for (const m of [f.wind.self, f.wind.mark]) { board.S.remove(m); m.geometry.dispose(); m.material.dispose(); }
  f.wind = null; f.ready = false; f.el?.classList?.toggle('ready', false);
}

// Tap a champion in a fight: a line to whoever it is attacking, and a ring under that foe, for a few seconds.
export function showTarget(board, f) {
  if (!board.battle || !f?.unit) return false;
  board.aim = {f, t: 0, life: 3.2};
  return true;
}
export function targetLine(board, dt) {
  const a = board.aim;
  if (!a) { if (board.aimLine) board.aimLine.g.visible = false; return; }
  a.t += dt;
  const u = a.f.unit, foe = u?.alive && u.target?.alive && !u.target.hidden ? board.byUid?.(u.target.uid) : null;
  if (a.t > a.life || !board.battle || a.f.dead || !a.f.g.visible) { board.aim = null; if (board.aimLine) board.aimLine.g.visible = false; return; }
  if (!board.aimLine) {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({color: 0xffe6a8, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false, toneMapped: false});
    const strip = flat(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat)), ring = flat(new THREE.Mesh(ringGeo(), mat)), mine = flat(new THREE.Mesh(ringGeo(), mat));
    strip.rotation.order = 'YXZ'; g.add(strip, ring, mine); board.S.add(g); board.aimLine = {g, strip, ring, mine, mat};
  }
  const L = board.aimLine, fade = Math.min(1, a.t / .12) * Math.min(1, (a.life - a.t) / .5);
  L.g.visible = true; L.mat.color.set(a.f.side === 'A' ? 0x9fd6ff : 0xff9ab4); L.mat.opacity = .85 * fade;
  const p = a.f.g.position; L.mine.position.set(p.x, .08, p.z); L.mine.scale.setScalar((a.f.size || 1) * .9);
  L.strip.visible = L.ring.visible = !!foe;
  if (!foe) return;
  const q = foe.g.position, dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz);
  L.strip.position.set((p.x + q.x) / 2, .09, (p.z + q.z) / 2);
  L.strip.rotation.set(-Math.PI / 2, Math.atan2(dx, dz), 0, 'YXZ'); L.strip.scale.set(.07, Math.max(.01, len - .7), 1);
  L.ring.position.set(q.x, .08, q.z); L.ring.scale.setScalar((foe.size || 1) * (1.05 + .08 * Math.sin(a.t * 9)));
}

// A light hit (not heavy, not a crit) flinches; a crit flashes white on the body.
export function flinch(f) { if (f && !f.dead) f.flinch = {t: 0, T: .2, side: Math.random() < .5 ? -1 : 1}; }
export function flinchFrame(f, dt) {
  const st = f.flinch; if (!st) return;
  st.t += dt; const k = Math.sin(Math.PI * Math.min(1, st.t / st.T));
  f.body.position.z -= .07 * (f.size || 1) * k; f.body.rotation.x -= .07 * k; f.body.rotation.z += .05 * st.side * k;
  if (st.t >= st.T) f.flinch = null;
}
export function critFlash(board, f) {
  if (!board || board.still || !f?.g) return;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: softTexture(), color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}));
  const size = f.size || 1; f.g.getWorldPosition(s.position); s.position.y += .7 * size; board.S.add(s);
  board.fx.push({m: s, t: 0, life: .22, kind: 'gen', upd: (x, k) => { s.scale.setScalar(size * (1.1 + 1.3 * k)); s.material.opacity = .95 * (1 - k) * (1 - k); s.position.copy(f.g.position); s.position.y += .7 * size; }});
}

// Dust kicked up where a flier comes down to strike.
export function dust(board, f) {
  if (!board || board.still || !f?.g) return;
  const size = f.size || 1, at = f.g.position;
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + Math.random() * .5, v = new THREE.Vector3(Math.cos(a), .25 + Math.random() * .2, Math.sin(a)).multiplyScalar((.55 + Math.random() * .4) * size);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map: softTexture(), color: 0xb8a88a, transparent: true, opacity: 0, depthWrite: false}));
    s.position.set(at.x, .1, at.z); board.S.add(s);
    board.fx.push({m: s, t: -i * .01, life: .7, kind: 'gen', upd: (x, k, dt) => { s.visible = k > 0; if (k <= 0) return; s.position.addScaledVector(v, dt); v.multiplyScalar(.92); s.scale.setScalar(size * (.25 + .5 * k)); s.material.opacity = .5 * (1 - k); }});
  }
}

// The end of a round: the camera eases in on the last blow (an offset for the render only, as with the jolt, so
// no camera mode is ever moved), the winners hop and cheer, and the winning side's top damage dealer is named.
export function finale(board, battle, winner, show) {
  if (!board || board.still || !battle || winner === 'draw' || !winner) return null;
  const won = battle.units.filter(u => u.side === winner);
  const alive = won.filter(u => u.alive).map(u => board.byUid?.(u.uid)).filter(Boolean);
  alive.forEach((f, i) => { f.cheer = {t: -.15 - i * .09, n: 2}; });
  const at = board.lastKill?.g?.position || (alive[0] && alive[0].g.position);
  if (at) board.pull = {t: 0, T: 2.2, at: at.clone()};
  const top = won.slice().sort((a, b) => (b.dealt || 0) - (a.dealt || 0))[0];
  if (top && top.dealt > 0) show?.(top);
  return top || null;
}
export function cheerFrame(f, dt) {
  const c = f.cheer; if (!c || f.dead) return;
  c.t += dt; if (c.t < 0) return;
  const k = c.t / .42, n = Math.floor(k);
  if (n >= c.n) { f.cheer = null; return; }
  f.g.position.y += Math.sin(Math.PI * (k - n)) * .24 * (f.size || 1);
}
// Bring a point nearer for this frame's render: k is how much of the way to go. Returns the way back.
// A film set (js/saga/film.js) is a picture that only looks right from where it was painted, so there the lens closes in
// on the point and the camera stays put; moving it would tear the picture along every edge.
const leanAt = new THREE.Vector3();
export function leanIn(board, at, k, shift) {
  const C = board.C;
  if (board.arena?.film) {
    const was = C.projectionMatrix.clone();
    leanAt.copy(at).project(C);
    const m = C.projectionMatrix.elements, s = 1 / (1 - k), x = (1 - s) * leanAt.x, y = (1 - s) * leanAt.y;
    for (let i = 0; i < 16; i += 4) { m[i] = m[i] * s + m[i + 3] * x; m[i + 1] = m[i + 1] * s + m[i + 3] * y; }
    C.projectionMatrixInverse.copy(C.projectionMatrix).invert();
    return () => { C.projectionMatrix.copy(was); C.projectionMatrixInverse.copy(was).invert(); };
  }
  shift.copy(at).sub(C.position).multiplyScalar(k);
  C.position.add(shift); C.updateMatrixWorld();
  return () => { C.position.sub(shift); C.updateMatrixWorld(); };
}
// Close in on the last blow for this frame's render; returns the way back, or null when there is nothing to do.
export function pullIn(board, dt, shift) {
  const P = board.pull; if (!P || board.still) return null;
  P.t += dt; if (P.t >= P.T) { board.pull = null; return null; }
  return leanIn(board, blow.copy(P.at).setY(.4), .2 * Math.sin(Math.PI * Math.min(1, P.t / P.T)) ** .6, shift);
}
const blow = new THREE.Vector3();
