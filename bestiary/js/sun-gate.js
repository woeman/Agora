// Presentation only. All contact times are seconds on the board clock.
import * as T from 'three';
import {JOINED} from './joined-parts.js';

const names = ['attack', 'attack2', 'attack3', 'attack4', 'cast'];
const contacts = [9, 12, 11, 14, 18].map(frame => frame / 30);
const tips = [['gateJaw0'], ['gateJaw1'], ['gateJaw0', 'gateJaw1'], ['gateJaw1'], ['gateTip']];
const smooth = x => T.MathUtils.smoothstep(x, 0, 1);
const V = T.Vector3;

// Horizontal reach, yaw and height of the contact socket in each fitted model.
// For the double clamp the centre between the two tips is the aim point.
const reach = [
  [[.659,.253,.313], [.680,.349,.326], [.643,.301,.311], [.677,.341,.345], [.577,.185,.443]],
  [[.634,.282,.318], [.656,.358,.329], [.619,.321,.312], [.647,.335,.348], [.547,.197,.422]],
  [[.612,.290,.326], [.634,.349,.335], [.596,.321,.317], [.620,.312,.355], [.522,.185,.407]]
];

// Sample the opponent once late in the wind-up. The same broad chest, narrow waist or
// projecting forelegs can face either side of the board. Keep a fixed budget
// across all skinned parts and ignore outstretched wings and raised hands.
function contact(f, target, big) {
  const from = new V().subVectors(f.g.position, target.g.position).setY(0).normalize();
  const point = new V(), size = target.size;
  const height = .1 + (big ? .53 : .42)*size;
  // Ignore extended hands, wings and props. The nearest point on the torso is
  // a much steadier reference when two attackers are moving at the same time.
  const depth = ({lamassu:.52, ghoul:.061, pazuzu:.12, humbaba:.151, falak:.46}[target.cid] ?? .184)*size;
  const parts = [];
  let count = 0, best = -Infinity, radius = depth, side = 0, lift = 0;
  target.g.updateMatrixWorld(true);
  target.body.traverse(m => {
    if (m.isSkinnedMesh && m.visible && m.name !== JOINED) {
      parts.push(m);
      count += m.geometry.attributes.position.count;
    }
  });
  const stride = Math.max(1, Math.ceil(count/1200));
  for (const m of parts) {
    for (let i=0; i<m.geometry.attributes.position.count; i+=stride) {
      m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld).sub(target.g.position);
      const ahead=point.dot(from), cross=point.z*from.x-point.x*from.z;
      const rise=point.y-height;
      if (ahead<-.04 || Math.abs(cross)>.16*size || Math.abs(rise)>.14*size) continue;
      const score = -Math.abs(ahead-depth) - 1.2*Math.abs(cross) - 1.5*Math.abs(rise);
      if (score<=best) continue;
      best=score;
      radius=T.MathUtils.clamp(ahead,Math.max(.01,depth-.078),depth+.06);
      side=.65*cross;
      lift=rise;
    }
  }
  return {radius,side,height:height+lift};
}

export function gateFrame(f) {
  const s = f.gateStrike;
  if (!s) return;
  if (f.dead || f.active !== s.action || !f.inBattle) {
    f.gateStrike = null;
    return;
  }
  const t = s.action.time - s.at;
  const weight = smooth((t + .204) / .204) * (1 - smooth((t - .055) / .38));
  if (t > .44) { f.gateStrike = null; return; }
  if (s.target && !s.target.dead) {
    if (t>=-.17 && !s.aimed) {
      const aim = contact(f, s.target, s.big);
      s.aimed=true;
      s.steer=Math.atan2(aim.side,s.reach);
      s.pitch=T.MathUtils.clamp((.1+s.high-aim.height)/s.reach,-.171,.127);
      s.reach=s.reach*Math.cos(s.steer)+s.high*s.pitch;
      s.radius=aim.radius;
    }
    const d = s.direction.subVectors(s.target.g.position, f.g.position).setY(0);
    const length = d.length();
    // Close the last gap on a diagonal. Don't chase a displaced or distant target.
    if (length > .02 && length <= 1.94) {
      d.multiplyScalar(1 / length);
      s.step = T.MathUtils.clamp(length - s.reach - s.radius, -.18, 1.26);
      s.dx = d.x;
      s.dz = d.z;
    }
  }
  const yaw = f.g.rotation.y, co = Math.cos(yaw), si = Math.sin(yaw);
  const x = s.dx * co - s.dz * si, z = s.dx * si + s.dz * co;
  // The cast already pulls the torso back over planted feet. Only add wind-up to the claws.
  const wind = s.big ? 0 : smooth(s.action.time / (s.at - .13)) * (1 - smooth((t + .13) / .095));
  const travel = weight * s.step - wind * .044;
  f.body.position.x += x * travel;
  f.body.position.z += z * travel;
  f.body.rotation.y = weight * (T.MathUtils.clamp(Math.atan2(x,z), -.35, .35) - s.angle + s.steer);
  f.body.rotation.x += weight*s.pitch;
}

// A camera-facing strip through the most recent positions of an actual fingertip.
// Fixed storage, with no new geometry or per-frame allocations during the swing.
function streak(parent, joint, big) {
  const n = 9, data = new T.BufferAttribute(new Float32Array(n * 6), 3);
  data.setUsage(T.DynamicDrawUsage);
  const geo = new T.BufferGeometry(), indices = [], colors = [];
  const trail = Array.from({length:n}, () => new V()), time = new Float32Array(n);
  const side = new V(), dir = new V(), facing = new V(), light = new T.Color();
  for (let i=0; i<n; i++) {
    const k = i * 2;
    if (i) indices.push(k-2,k-1,k,k-1,k+1,k);
    light.setRGB(1, .76 - .71*i/n, .22 - .21*i/n);
    colors.push(light.r,light.g,light.b, .87,.042,.006);
  }
  geo.setAttribute('position', data);
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  const mat = new T.MeshBasicMaterial({vertexColors:true, transparent:true, depthWrite:false,
    side:T.DoubleSide, blending:T.AdditiveBlending, toneMapped:false});
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(geo,mat);
  mesh.frustumCulled = false;
  parent.add(mesh);
  let count = 0;
  return (camera,t) => {
    if (t < (big ? -.32 : -.17) || t > .18) { mesh.visible=false; return; }
    mesh.visible = true;
    for (let i=n-1;i>0;i--) { trail[i].copy(trail[i-1]); time[i]=time[i-1]; }
    joint.getWorldPosition(trail[0]); time[0]=t; count=Math.min(n,count+1);
    facing.set(0,0,1).applyQuaternion(camera.quaternion);
    const span = big ? .163 : .108;
    for (let i=0;i<n;i++) {
      const a = Math.min(i,count-1), p = trail[a];
      const fade = Math.max(0,1-(t-time[a])/span);
      dir.subVectors(trail[Math.max(0,a-1)],trail[Math.min(count-1,a+1)]);
      side.crossVectors(facing,dir).normalize().multiplyScalar((big ? .036:.019)*fade);
      data.setXYZ(i*2,p.x-side.x,p.y-side.y,p.z-side.z);
      data.setXYZ(i*2+1,p.x+side.x,p.y+side.y,p.z+side.z);
    }
    data.needsUpdate=true;
    mat.opacity=.86*smooth((t+(big ? .32:.17))/.073)*(1-smooth((t-.016)/.164));
  };
}

function luminous(group, geometry, color) {
  const mat = new T.MeshBasicMaterial({color, transparent:true, blending:T.AdditiveBlending,
    depthWrite:false, side:T.DoubleSide, toneMapped:false});
  mat.forceSinglePass = true;
  const obj = new T.Mesh(geometry,mat);
  group.add(obj);
  return obj;
}

// A single mesh for all eight alternating long and short points of the star.
function star(group) {
  const p=[];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4, x=Math.cos(a), y=Math.sin(a), len=i%2 ? .56:1;
    p.push(-y*.056,x*.056,0, x*len,y*len,0, y*.056,-x*.056,0);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  return luminous(group,g,0xffdf86);
}

export function gateStrike(B,f,target,clip) {
  const k=names.indexOf(clip);
  if (B.still || k<0 || !f.gateTips) return;
  const [length,angle,height] = reach[f.modelKey === f.cid ? 0 : f.star - 1][k];
  const big = k===4, at=contacts[k], action=f.acts[clip], nodes=tips[k].map(n=>f.gateTips[n]);
  const near=target && target.g.position.distanceTo(f.g.position)<=1.94;
  f.faceT=at+.09;
  f.lunge=0;
  f.gateStrike={action,at,target:near?target:null,reach:length*f.size,high:height*f.size,
    angle,big,steer:0,pitch:0,radius:.19,step:big ? .095:.04,
    dx:Math.sin(f.yaw),dz:Math.cos(f.yaw),direction:new V()};
  // Nocturne keeps the measured jaw motion and draws contact in the shared pass.
  if(B.arena?.nocturne)return;
  const m = new T.Group();
  m.name=big?'Sun Gate':'Pincer';
  const ribbons=nodes.map(j=>streak(m,j,big));
  const burst=new T.Group(), ray=star(burst);
  const ring=luminous(burst,new T.RingGeometry(.932,1,48),0xff6c29);
  const ward=big && luminous(m,new T.RingGeometry(.968,1,56),0xffbd58);
  const charge=big && luminous(m,new T.IcosahedronGeometry(1,1),0xffc347);
  const end=new V(), tmp=new V();
  let landed=false;
  burst.visible=false;
  m.add(burst);
  B.S.add(m);
  B.fx.push({m,kind:'gen',t:0,life:at+(big ? .57:.24),upd(effect) {
    if (f.dead || B.figs.get(f.key)!==f || (!landed && action!==f.active)) {
      m.visible=false; return;
    }
    const t=effect.t-at;
    for(const paint of ribbons)paint(B.C,t);
    if (big) {
      nodes[0].getWorldPosition(charge.position);
      charge.scale.setScalar(.037*f.size*smooth((t+.46)/.36)*(1-smooth(t/.084)));
      ward.rotation.x=-Math.PI/2;
      ward.position.copy(f.g.position).setY(.117);
      ward.scale.setScalar(.29+.52*smooth(t/.31));
      ward.material.opacity=.94*smooth(t/.056)*(1-smooth((t-.135)/.4));
    }
    if(t< -1e-6) return;
    if(!landed) {
      landed=true;
      for(const n of nodes)end.add(n.getWorldPosition(tmp));
      burst.position.copy(end).multiplyScalar(1/nodes.length);
    }
    burst.visible=true;
    burst.quaternion.copy(B.C.quaternion);
    const r=(big ? .39:.152)*(.93+.08*(f.star-1));
    ray.scale.setScalar(r*(1-smooth(t/(big ? .19:.12))));
    ring.scale.setScalar(r*(.19+.84*smooth(t/(big ? .29:.18))));
    ring.material.opacity=1-smooth(t/(big ? .34:.205));
  }});
}

// A mana proc may follow a basic in the very next simulation tick (or vice versa).
// Hold only the presentation until the preceding contact has cleared.
export function cueGate(B, f, target, clip, play, landed=true) {
  const now = f.mixer.time;
  const wait = Math.max(0, (f.gateReady ?? now) - now);
  const contact = contacts[names.indexOf(clip)];
  f.gateReady = now + wait + contact + .09;
  B.schedule(() => {
    if (B.figs.get(f.key)!==f || f.dead || !f.inBattle || B.still) return;
    play(f,clip);
    if (landed) gateStrike(B,f,target,clip);
  }, wait*1000);
  return wait + contact;
}
