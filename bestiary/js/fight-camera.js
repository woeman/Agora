// The fight camera (Will, Dec 26: "I'm really, really zoomed out and can hardly see the fight"). It moves in on the
// creatures still standing and keeps them filling the screen, from any of a handful of angles, and can be dragged,
// turned and zoomed by hand. All of it is drawn, never simulated.
//
// Two parts. The POSE is where the camera stands: the arena's own planning pose, or a turn of it. The LENS is the part
// of that view the screen shows: a window {x, y, s}, its centre in the pose's own -1..1 screen space and how many times
// closer it looks. Following, panning and zooming only ever move the lens. The Saga's painted arenas are a picture that
// tears when the camera travels (js/saga/film.js), and a lens can close in on a picture for nothing.
import {Vector3} from 'three';
import {airPoint} from './winged-flight.js';

export const FIGHT_VIEWS = [
  {id: 'action', label: 'Action', follow: true},                                    // the board's own angle, close
  {id: 'whole', label: 'Whole board'},
  {id: 'low', label: 'Low', follow: true, yaw: 0, pitch: .3},
  {id: 'left', label: 'Left side', follow: true, yaw: -.72, pitch: .5},
  {id: 'right', label: 'Right side', follow: true, yaw: .72, pitch: .5},
  {id: 'overhead', label: 'Overhead', follow: true, yaw: 0, pitch: 1.32},
];
const REACH = 18, MIDDLE = [0, .5, -.2];       // how far off a posed camera stands, and what it looks at
const CLOSEST = 6, TILE = .2;                  // by hand, and following: a square is never more than this much of the screen
const PAINTED = {yaw: .85, low: .24, high: 1.42}; // how far round a painted arena can be seen
const {min, max, abs, exp, sin, cos, tan, hypot, PI} = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const step = (v, a, b) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

export const home = () => ({x: 0, y: 0, s: 1});

// The window that puts a box of the view inside the free part of the screen. Both are {l, r, b, t} in -1..1.
export function fitLens(box, free, closest = CLOSEST, widest = .8) {
  const s = clamp(min((free.r - free.l) / max(.01, box.r - box.l), (free.t - free.b) / max(.01, box.t - box.b)), widest, closest);
  return {x: (box.l + box.r) / 2 - (free.l + free.r) / 2 / s, y: (box.b + box.t) / 2 - (free.b + free.t) / 2 / s, s};
}
// A picture has edges: never look past them.
export function insidePicture(lens) {
  lens.s = max(1, lens.s); const room = 1 - 1 / lens.s;
  lens.x = clamp(lens.x, -room, room); lens.y = clamp(lens.y, -room, room); return lens;
}
// Zoom about a point of the screen (-1..1), which stays where it is under the finger.
export function zoomLens(lens, times, at = {x: 0, y: 0}, widest = .6) {
  const s = clamp(lens.s * times, widest, CLOSEST);
  lens.x += at.x / lens.s - at.x / s; lens.y += at.y / lens.s - at.y / s; lens.s = s; return lens;
}
export function useLens(camera, lens) {
  if (!lens || (abs(lens.s - 1) < 1e-4 && abs(lens.x) < 1e-4 && abs(lens.y) < 1e-4)) { if (camera.view?.enabled) camera.clearViewOffset(); return; }
  const H = 1000, W = H * camera.aspect, w = W / lens.s, h = H / lens.s;
  camera.setViewOffset(W, H, (lens.x + 1) / 2 * W - w / 2, (1 - lens.y) / 2 * H - h / 2, w, h);
}
export function turnedPose({yaw, pitch, look = MIDDLE, reach = REACH}) {
  const flat = reach * cos(pitch);
  return {look: look.slice(), home: [look[0] + flat * sin(yaw), look[1] + reach * sin(pitch), look[2] + flat * cos(yaw)]};
}
// How dark a painted arena's surroundings go: from the side or above, its picture has gaps no one ever painted.
export const veil = ({yaw, pitch}) => max(step(abs(yaw), .12, .6), step(pitch, .75, 1.15), .45 * step(-pitch, -.42, -.32));

const p = new Vector3(), q = new Vector3(), right = new Vector3();
// Where everyone still standing is, in the pose's own screen space: feet, head and the bar above it.
export function fightersBox(figs, camera, box = {}) {
  box.l = box.b = Infinity; box.r = box.t = -Infinity; let n = 0;
  right.setFromMatrixColumn(camera.matrixWorld, 0);
  for (const f of figs) {
    if (!f.unit?.alive || f.dead || !f.g.visible) continue;
    const size = f.size || 1, wide = f.air ? .8 : .55; n++;
    airPoint(f, p, 0);
    for (const y of f.air ? [-.25, 1.75] : [0, 1.55]) for (const x of [-wide, wide]) {
      q.copy(p).addScaledVector(right, x * size); q.y += y * size; q.project(camera);
      box.l = min(box.l, q.x); box.r = max(box.r, q.x); box.b = min(box.b, q.y); box.t = max(box.t, q.y);
    }
  }
  return n ? box : null;
}

// `saved` keeps the chosen angle for the next fight: {get(), set(id)}.
export function createFightCamera(saved = {get: () => null, set() {}}) {
  const cam = {
    index: max(0, FIGHT_VIEWS.findIndex(v => v.id === saved.get())),
    turn: null,        // the camera turned by hand: {yaw, pitch, look, reach}
    held: false,       // moved by hand, so the lens stays put until Reset
    turning: false,    // a hand is turning it now
    drag: 'move',      // what a plain drag does: move or turn
    auto: false,
    lens: home(), box: null, snap: false, bell: false, since: 0,
    free: {l: -.94, r: .94, b: -.86, t: .86}, // the part of the screen no panel covers

    get view() { return FIGHT_VIEWS[cam.index]; },
    // Where the camera stands, or null for the arena's own pose.
    get pose() { return cam.turn || (cam.view.yaw == null ? null : cam.view); },
    get follows() { return !!cam.view.follow && !cam.held; },
    get touched() { return cam.held || !!cam.turn || cam.auto; },

    choose(i) {
      cam.index = (i + FIGHT_VIEWS.length) % FIGHT_VIEWS.length; saved.set(cam.view.id); cam.reset();
    },
    reset() { cam.turn = null; cam.held = cam.turning = cam.auto = false; cam.lens = home(); cam.box = null; cam.snap = cam.view.yaw != null; },
    // A new fight opens on both armies, then moves in at the bell.
    begin() { cam.reset(); cam.bell = false; cam.since = 0; },
    ring() { cam.bell = true; cam.since = 0; },

    // One frame. The camera must hold its bare pose (no lens) when `frame` reads it. Returns true if the lens moved.
    follow(board, dt, still = false) {
      if (!cam.follows || cam.turning || !board.battle) return false;
      const C = board.C, painted = !!board.arena?.film && !cam.pose;
      const now = fightersBox(board.figs.values(), C, cam.now ??= {}); if (!now) return false;
      const first = !cam.box, b = cam.box ??= {...now}; cam.since += dt;
      // Make room at once, close in slowly: a flier's circuit or a leap never pumps the view in and out.
      const out = still ? 1 : 1 - exp(-dt * 5), into = still ? 0 : 1 - exp(-dt / (cam.since < 1.6 ? .5 : 2.6));
      if (cam.bell || first || still) {
        b.l += (now.l - b.l) * (now.l < b.l ? out : into); b.b += (now.b - b.b) * (now.b < b.b ? out : into);
        b.r += (now.r - b.r) * (now.r > b.r ? out : into); b.t += (now.t - b.t) * (now.t > b.t ? out : into);
      }
      // the last few standing are never blown up past a fifth of the screen to a square
      q.set(0, 0, 0).project(C); const x = q.x, y = q.y; q.setFromMatrixColumn(C.matrixWorld, 0).project(C);
      const square = hypot((q.x - x) * C.aspect, q.y - y) / 2, closest = clamp(TILE * min(1, C.aspect * 1.3) / max(.001, square), 1, CLOSEST);
      const goal = fitLens(b, cam.free, closest, painted ? 1 : cam.pose ? .4 : .8); if (painted) insidePicture(goal);
      if (!cam.bell && !cam.pose && !still) return false; // the opening look at both sides
      const l = cam.lens, k = still || cam.snap ? 1 : 1 - exp(-dt * 3.2); cam.snap = false;
      l.s *= (goal.s / l.s) ** k; l.x += (goal.x - l.x) * k; l.y += (goal.y - l.y) * k; if (painted) insidePicture(l);
      return true;
    },
  };
  return cam;
}

// ------------------------------------------------------------------ by hand
// The spot on the floor under a point of the screen, or null above the horizon.
export function floorAt(camera, x = 0, y = 0, height = .3) {
  camera.updateMatrixWorld(); p.setFromMatrixPosition(camera.matrixWorld); q.set(x, y, .5).unproject(camera).sub(p);
  if (q.y > -1e-4) return null;
  return q.multiplyScalar((height - p.y) / q.y).add(p).clone();
}
// Keep the court in sight: the middle of the screen stays over the floor. `camera` has the lens on.
export function keepCourt(camera, lens, painted = false) {
  if (painted) insidePicture(lens);
  const at = lens.s > 1 ? floorAt(camera) : null; if (lens.s > 1 && !at) return lens;
  if (!at) { lens.x = clamp(lens.x, -.6, .6); lens.y = clamp(lens.y, -.6, .6); return lens; }
  const x = clamp(at.x, -4.4, 4.4), z = clamp(at.z, -5, 5); if (x === at.x && z === at.z) return lens;
  at.x = x; at.z = z; at.project(camera); lens.x += at.x / lens.s; lens.y += at.y / lens.s;
  return painted ? insidePicture(lens) : lens;
}
// Start turning about whatever is in the middle of the screen, with nothing on it changing size or place.
export function takeTurn(cam, camera, look) {
  const at = floorAt(camera) || new Vector3(...look.toArray()), from = new Vector3().setFromMatrixPosition(camera.matrixWorld).sub(at);
  const reach = from.length(), pitch = Math.asin(clamp(from.y / reach, -1, 1)), yaw = Math.atan2(from.x, from.z);
  // the same size at the pivot from a camera REACH away with no zoom of its own
  cam.lens = {x: 0, y: 0, s: clamp(cam.lens.s * (camera.zoom || 1) * REACH / reach, .75, CLOSEST)};
  cam.turn = {yaw, pitch, look: at.toArray(), reach: REACH}; return cam.turn;
}
export function turnBy(turn, yaw, pitch, painted = false) {
  turn.yaw += yaw; turn.pitch += pitch;
  if (painted) { turn.yaw = clamp(turn.yaw, -PAINTED.yaw, PAINTED.yaw); turn.pitch = clamp(turn.pitch, PAINTED.low, PAINTED.high); }
  else { turn.yaw = (turn.yaw + PI) % (2 * PI) - PI; if (turn.yaw < -PI) turn.yaw += 2 * PI; turn.pitch = clamp(turn.pitch, .2, 1.52); }
  return turn;
}
// On a painted arena, walls between a turned camera and the floor are cut away: nothing nearer than the lowest strip of
// floor on screen is drawn, with room left for a creature standing tall at the front.
export function cutaway(camera, pose, painted) {
  let near = .1;
  if (painted && pose) {
    const floor = floorAt(camera, 0, -1, 0);
    if (floor) near = max(.1, -floor.applyMatrix4(camera.matrixWorldInverse).z - .5 - 3.4 * sin(pose.pitch));
  }
  if (abs(camera.near - near) > .02) { camera.near = near; camera.updateProjectionMatrix(); }
}
