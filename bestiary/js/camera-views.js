// Camera choices are presentation state. They never enter a match snapshot.
export const MATCH_VIEWS = [
  {id:'board', label:'Board', yaw:0, pitch:1.04, space:1},
  {id:'left', label:'Left', yaw:-.35, pitch:1.04, space:1},
  {id:'right', label:'Right', yaw:.35, pitch:1.04, space:1},
  {id:'arena', label:'Arena', yaw:0, pitch:1.02, space:1.2},
];
// Opt-in inspection angles. They are never used for aiming a placement.
export const COURT_VIEWS = [...MATCH_VIEWS,
  {id:'overhead',label:'Overhead',yaw:0,pitch:1.533,space:1.01},
  {id:'east',label:'East gallery',yaw:1.03,pitch:.67,space:1},
  {id:'reverse',label:'Reverse',yaw:Math.PI,pitch:.93,space:1},
  {id:'river',label:'Water garden',yaw:-.21,pitch:.315,space:1},
];
const FREE={id:'free',label:'Free rotate'};
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export function orbitFromPose(home,look) {
  const [x,y,z]=home.map((v,i)=>v-look[i]);
  return {yaw:Math.atan2(x,z),pitch:Math.atan2(y,Math.hypot(x,z)),distance:Math.hypot(x,y,z),look:look.slice()};
}
export function adjustOrbit(orbit,yaw,pitch,zoom=1){
  orbit.yaw=(orbit.yaw+yaw)%(Math.PI*2);
  orbit.pitch=clamp(orbit.pitch+pitch,.14,1.54);
  orbit.distance=clamp(orbit.distance*zoom,4.4,44);
}
export function orbitPose({yaw,pitch,distance,look}) {
  // Lift the sightline over the arch as it crosses behind the court.
  // Keep the requested tilt so it returns smoothly on the other side.
  const s=Math.sin(yaw),c=Math.cos(yaw);
  const gate=Math.max(0,-c), side=Math.abs(s);
  const raised=Math.max(pitch,.15+.62*gate**3,.15+.44*side**4);
  const h=distance*Math.cos(raised);
  return {look:look.slice(),home:[look[0]+s*h,look[1]+distance*Math.sin(raised),look[2]+c*h]};
}
export function courtCameraPose(aspect,fov,choices,guest=false) {
  const view=choices.view;
  if(choices.orbit)return orbitPose(choices.orbit);
  const sway=choices.rotating?Math.sin(choices.turn*.20)*.08:0;
  if(view.id==='arena'){
    const distance=clamp(17.1/aspect,14.31,35);
    const yaw=sway-.147*clamp((aspect-.51)*1.55,0,1);
    return {look:[0,1.05,-1.75],home:[
      distance*Math.sin(yaw),1.05+distance*.318,distance*Math.cos(yaw)-1.75
    ]};
  }
  if(view.id==='river')return orbitPose({yaw:view.yaw*clamp(aspect-.49,0,1)+sway,
    pitch:view.pitch,distance:clamp(23/aspect,22.5,41),look:[0,1.71,.28]});
  return fitCameraView({aspect,fov,yaw:view.yaw+sway,pitch:view.pitch,
    points:boardEnvelope({guest}),space:view.space});
}

export const EXPLORE_VIEWS = [
  {id:'court', label:'Court', title:'Grand court', yaw:-.18, pitch:.35, distance:22, look:[0,3.2,-2]},
  {id:'left', label:'Left', title:'The western waters', yaw:-.65, pitch:.5, distance:22, look:[0,1.6,-1]},
  {id:'right', label:'Right', title:'The eastern terraces', yaw:.65, pitch:.5, distance:22, look:[0,1.6,-1]},
  {id:'wide', label:'Wide', title:'The moonlit arena', yaw:0, pitch:.6, distance:28, look:[0,2,-2]},
  {id:'board', label:'Board', title:'Your board'},
];

export function createCameraChoices() {
  return {
    phase:'preview', views:MATCH_VIEWS, orbit:null, index:0, rotating:false, turn:0, revision:0,
    get view() { return this.orbit ? FREE : this.views[this.index]; },
    court(active) {
      const views=active?COURT_VIEWS:MATCH_VIEWS;
      if(this.views!==views){this.views=views;this.reset();}
    },
    free(home,look) {
      if(!this.orbit)this.orbit=orbitFromPose(home,look);
      this.rotating=false;this.turn=0;this.revision++;
    },
    get looking() { return this.phase === 'planning' && (this.index !== 0 || this.rotating || !!this.orbit); },
    get yaw() {
      const offset = this.rotating ? Math.sin(this.turn * .2) * .08 : 0;
      return Math.max(-Math.PI / 7.2, Math.min(Math.PI / 7.2, this.view.yaw + offset));
    },
    enter(phase) { if (this.phase !== phase) { this.phase = phase; this.reset(); } },
    next() {
      this.orbit=null; this.index = (this.index + 1) % this.views.length;
      if (!this.index) this.rotating = false;
      this.turn = 0; this.revision++;
    },
    reset() { this.orbit=null; this.index = 0; this.rotating = false; this.turn = 0; this.revision++; },
    toggle(still = false) {
      if (still) { this.rotating = false; return; }
      this.rotating = !this.rotating; this.turn = 0; this.revision++;
    },
    tick(dt, still = false) {
      if (!this.rotating || still) return false;
      const elapsed=Math.max(0, Math.min(.05,dt));
      this.turn+=elapsed;
      if(this.orbit)adjustOrbit(this.orbit,elapsed*.135,0);
      return true;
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

// Fit the orbit plus a 1.5-unit half span, including the high wing stroke.
// A fixed envelope keeps the camera steady as the flock circles or dives.
const flightEnvelope = boardEnvelope();
for (let i=0;i<16;i++) {
  const a=i*Math.PI/8;
  flightEnvelope.push([4.7*Math.cos(a),3.56,5*Math.sin(a)]);
}
export function flightCameraPose(pose,aspect,fov,t) {
  if (!t) return pose;
  const {pitch,yaw,distance,look}=orbitFromPose(pose.home,pose.look);
  const fit=()=>fitCameraView({aspect,fov,pitch,yaw,look,points:flightEnvelope,
    padding:.95,minimum:distance});
  const extra=fit().distance-distance;
  if (extra<=0) return pose;
  // Raise the aim to use the space below the front row before pulling back.
  look[1]+=Math.min(1.24,extra*.46);
  const target=fit(), mix=t*t*(3-2*t);
  const blend=(p,q)=>p.map((n,i)=>n+mix*(q[i]-n));
  return {look:blend(pose.look,look),home:blend(pose.home,target.home)};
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
