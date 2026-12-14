// Camera choices are presentation state. They never enter a match snapshot.
export const MATCH_VIEWS = [
  {id:'board', label:'Board', yaw:0, pitch:1.04, space:1},
  {id:'left', label:'Left', yaw:-.35, pitch:1.04, space:1},
  {id:'right', label:'Right', yaw:.35, pitch:1.04, space:1},
  {id:'arena', label:'Arena', yaw:0, pitch:1.02, space:1.2},
];
export const EXPLORE_VIEWS = [
  {id:'court', label:'Court', title:'Grand court', yaw:-.18, pitch:.35, distance:22, look:[0,3.2,-2]},
  {id:'left', label:'Left', title:'The western waters', yaw:-.65, pitch:.5, distance:22, look:[0,1.6,-1]},
  {id:'right', label:'Right', title:'The eastern terraces', yaw:.65, pitch:.5, distance:22, look:[0,1.6,-1]},
  {id:'wide', label:'Wide', title:'The moonlit arena', yaw:0, pitch:.6, distance:28, look:[0,2,-2]},
  {id:'board', label:'Board', title:'Your board'},
];

export function createCameraChoices() {
  return {
    phase:'preview', index:0, rotating:false, turn:0, revision:0,
    get view() { return MATCH_VIEWS[this.index]; },
    get looking() { return this.phase === 'planning' && (this.index !== 0 || this.rotating); },
    get yaw() {
      const offset = this.rotating ? Math.sin(this.turn * .2) * .08 : 0;
      return Math.max(-Math.PI / 7.2, Math.min(Math.PI / 7.2, this.view.yaw + offset));
    },
    enter(phase) { if (this.phase !== phase) { this.phase = phase; this.reset(); } },
    next() {
      this.index = (this.index + 1) % MATCH_VIEWS.length;
      if (!this.index) this.rotating = false;
      this.turn = 0; this.revision++;
    },
    reset() { this.index = 0; this.rotating = false; this.turn = 0; this.revision++; },
    toggle(still = false) {
      if (still) { this.rotating = false; return; }
      this.rotating = !this.rotating; this.turn = 0; this.revision++;
    },
    tick(dt, still = false) {
      if (!this.rotating || still) return false;
      this.turn += Math.max(0, Math.min(.05, dt)); return true;
    },
  };
}

export function boardEnvelope({whole = true, guest = false, head = 2.3} = {}) {
  const points = [];
  for (const x of [-3.6,3.6]) for (const z of [whole ? -4.3 : .2,4.3]) {
    points.push([x,0,z], [x,head,z]);
  }
  if (guest) points.push([-5.1,0,1],[-5.1,2.3,2.2]);
  return points;
}

// Solve the horizontal AND vertical frustum inequalities in the chosen
// camera basis. Rotating a front-fitted distance would crop the near corners.
export function fitCameraView({aspect, fov = 38, yaw = 0, pitch = 1.04,
  look = [0,.55,.1], points = boardEnvelope(), padding = .9, space = 1, minimum = 0}) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const direction = [sy*cp,sp,cy*cp], right = [cy,0,-sy], up = [-sy*sp,cp,-cy*sp];
  const half = Math.tan(fov * Math.PI / 360), safeAspect = Math.max(.1,aspect);
  let distance = minimum;
  for (const point of points) {
    const p = point.map((n,i) => n-look[i]);
    const dot = axis => p.reduce((sum,n,i) => sum+n*axis[i],0);
    distance = Math.max(distance, dot(direction) + Math.max(
      Math.abs(dot(right)) / (half*safeAspect*padding), Math.abs(dot(up)) / (half*padding)));
  }
  distance *= space;
  return {look:look.slice(), home:look.map((n,i) => n+direction[i]*distance), distance};
}

export function matchCameraPose(aspect, fov, choices, guest = false) {
  return fitCameraView({aspect, fov, yaw:choices.yaw, pitch:choices.view.pitch,
    points:boardEnvelope({guest}), space:choices.view.space});
}

export function exploreCameraPose(aspect, camera, preset) {
  const points = [...boardEnvelope(),[-6,6,-8],[6,6,-8]];
  const pose = fitCameraView({aspect, fov:48, yaw:camera.yaw, pitch:camera.pitch,
    look:preset.look, points, padding:.87, minimum:preset.distance});
  // Deliberate zoom in exploration may move closer than the fitted overview.
  const zoom = camera.distance / preset.distance;
  pose.home = pose.home.map((n,i) => pose.look[i] + (n-pose.look[i])*zoom);
  return pose;
}
