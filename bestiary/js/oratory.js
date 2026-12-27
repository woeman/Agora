// How the philosophers move: recorded human performances (gestures-data.js, cut by tools/gestures/bake.py) played on
// their own skeletons. A quiet listening pose runs underneath; every few seconds each makes a speech with his whole body,
// in his own manner; a spell, a choice, a promotion, a win and a loss have their own. The feet stay planted, a hand with
// nothing to say goes back to the lectern, and the wand is turned on whoever the spell is for.
import * as T from 'three';
import {FPS,WIDTH,CLIPS,DATA} from './gestures-data.js';
import {wandHand} from './grip.js';

const raw=atob(DATA),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)),FRAMES=new Int16Array(bytes.buffer);
// our joint for each recorded one, in the order they are stored; the mirror image of each; and how much of it we take
const JOINTS=['Hips','Spine02','Spine01','Spine','neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand'];
const MIRROR=[0,1,2,3,4,5,10,11,12,13,6,7,8,9],PARENT=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12],N=JOINTS.length;

// Everyone's manner: the speeches, the ways to cast, and how long between speeches (in peace, in a fight).
const TALK=['explain','insist','weigh','reason','survey','lecture','point','count'];
const MANNER={
  socrates:{talk:['explain','weigh','open','insist','count','laugh'],cast:['summon','heave'],gap:[4,1.8]},           // asks, and asks
  plato:{talk:['survey','lecture','adagio','beckon','wide'],cast:['crescendo','summon'],gap:[6,2.5]},                 // pointing at what is not there
  aristotle:{talk:['reason','count','lecture','weigh','explain'],cast:['heave','allegro'],gap:[6,2.5]},
  diogenes:{talk:['guffaw','laugh','dismiss','quarrel','accuse','point'],cast:['hurl','slash'],gap:[3,1.5]},          // no manners at all
  confucius:{talk:['reason','weigh','open2','beckon','survey'],cast:['summon','heave'],gap:[8,3.5]},
  descartes:{talk:['count','point','argue','explain','open'],cast:['slash','summon'],gap:[5,2.2]},
  hobbes:{talk:['order','accuse','insist','dismiss','quarrel2'],cast:['hurl','allegro'],gap:[5,2]},                   // gives orders
  kant:{talk:['count','reason','lecture','weigh'],cast:['summon','allegro'],gap:[7,3]},
  nietzsche:{talk:['quarrel','quarrel2','appeal','insist','conduct','order'],cast:['crescendo','slash','hurl'],gap:[3,1.4]}, // shouting
  ibnsina:{talk:['survey','explain','lecture','weigh','beckon'],cast:['conjure','summon'],gap:[6,2.4]},
  alfarabi:{talk:['conduct','conduct2','adagio','open','conduct'],cast:['sweep','crescendo'],gap:[4,1.6]},            // conducts
  alghazali:{talk:['appeal','insist','accuse','survey','dismiss'],cast:['conjure','heave'],gap:[5,2.2]},
  ibnkhaldun:{talk:['survey','weigh','count','dismiss','beckon','explain'],cast:['summon','heave'],gap:[6,2.4]},     // has seen it all before, four times
  amo:{talk:['reason','argue','count','point','lecture'],cast:['summon','slash'],gap:[7,2.8]},                        // exact, and not to be hurried
  hypatia:{talk:['survey','point','explain','wide','open'],cast:['crescendo','summon'],gap:[5,2.2]}                // draws it in the air for you
};
export const mannerOf=id=>MANNER[id]||{talk:TALK,cast:['summon','heave'],gap:[5,2.2]};
const WIN=['triumph','triumph2','triumph3'],CHOSEN=['wide','quarrel2','appeal'],PROMOTED=['summon','heave'];
export const LEAVES=.7; // when a spell leaves the wand after the cast begins (spells.js)

const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
const UP=new T.Vector3(0,1,0),QUICKEST=15; // radians a second

// One frame's worth of a performance: how far each joint is turned from standing arms-out, and the hips' sway.
const sheet=()=>({q:JOINTS.map(()=>new T.Quaternion()),sway:new T.Vector3()});
const qa=new T.Quaternion(),qb=new T.Quaternion();
function readJoint(q,o){const x=FRAMES[o]/32767,y=FRAMES[o+1]/32767,z=FRAMES[o+2]/32767;return q.set(x,y,z,Math.sqrt(Math.max(0,1-x*x-y*y-z*z)));}
export function sample(name,time,mirrored,out){
  const c=CLIPS[name],x=Math.min(c.n-1.001,Math.max(0,time*FPS)),i=x|0,k=x-i,o=(c.at+i)*WIDTH;
  for(let j=0;j<N;j++){
    const s=mirrored?MIRROR[j]:j,q=out.q[j];
    readJoint(qa,o+s*3);readJoint(qb,o+WIDTH+s*3);q.copy(qa).slerp(qb,k);
    if(mirrored)q.set(q.x,-q.y,-q.z,q.w);
  }
  const p=o+N*3,at=d=>(FRAMES[p+d]*(1-k)+FRAMES[p+WIDTH+d]*k)/32767;
  out.sway.set(mirrored?-at(0):at(0),at(1),at(2));
  return out;
}
// Part of the way from a to b. Which way round is settled when a blend begins and kept: two moving poses can pass through
// being half a turn apart, and the short way would then jump to the other side.
function between(a,b,k,signs,j){
  let d=a.dot(b);
  if(!signs[j]||Math.abs(d)>.5)signs[j]=d<0?-1:1;
  const s=signs[j];d=Math.min(1,Math.max(-1,d*s));
  const th=Math.acos(d),sn=Math.sin(th);let x=1-k,y=k;
  if(sn>1e-3){x=Math.sin((1-k)*th)/sn;y=Math.sin(k*th)/sn;}
  y*=s;return a.set(a.x*x+b.x*y,a.y*x+b.y*y,a.z*x+b.z*y,a.w*x+b.w*y).normalize();
}
const lengthOf=name=>(CLIPS[name].n-1)/FPS;

// `desk` holds the two pages of the open book in the model's space; `busy()` says whether a fight is on.
export function orator(model,id,desk,busy=()=>false){
  const bone={},bind={},place={},m=new T.Matrix4(),v=new T.Vector3(),w=new T.Vector3(),q=new T.Quaternion(),r=new T.Quaternion();
  model.updateMatrixWorld(true);
  const home=model.matrixWorld.clone().invert(),none=new T.Vector3();
  model.traverse(b=>{
    if(!b.isBone)return;
    bone[b.name]=b;bind[b.name]=new T.Quaternion();place[b.name]=new T.Vector3();
    m.multiplyMatrices(home,b.matrixWorld).decompose(place[b.name],bind[b.name],w);
  });
  if(!JOINTS.every(j=>bone[j]))return null;
  const hands=model.userData.hands||{};let userHands=null;model.traverse(o=>{userHands||=o.userData.hands});
  const palms=hands.Left?hands:userHands||{};
  const main=wandHand(id),left=main==='Left',manner=mannerOf(id);
  // Our figures stand with their arms down; the recordings start from arms straight out, palms down. `set[j]` is our
  // joint's own turn once it is brought to that pose.
  const set=JOINTS.map(j=>bind[j].clone());
  const reach={};
  for(const [side,s,k] of [['Left',1,6],['Right',-1,10]]){
    const arm=place[side+'Arm'],fore=place[side+'ForeArm'],hand=place[side+'Hand'],out=v.set(s,0,0).clone();
    const raise=new T.Quaternion().setFromUnitVectors(w.subVectors(fore,arm).normalize(),out);
    set[k+1]=raise.clone().multiply(bind[side+'Arm']);
    const straight=new T.Quaternion().setFromUnitVectors(w.subVectors(hand,fore).normalize(),out),p=palms[side];
    set[k+2]=straight.clone().multiply(bind[side+'ForeArm']);
    set[k+3]=straight.clone().multiply(bind[side+'Hand']);
    if(p){ // the palm flat to the floor, fingers outwards; the forearm takes half of whatever twist that needs
      const f=new T.Vector3(...p.f).applyQuaternion(set[k+3]),flat=new T.Quaternion().setFromUnitVectors(f.normalize(),out);
      set[k+3].premultiply(flat);
      const n=new T.Vector3(...p.n).applyQuaternion(set[k+3]);
      const twist=Math.atan2(v.crossVectors(n,w.set(0,-1,0)).dot(out),n.dot(w));
      set[k+3].premultiply(q.setFromAxisAngle(out,twist));set[k+2].premultiply(q.setFromAxisAngle(out,twist*.5));
    }
    reach[side]={s,k,upper:arm.distanceTo(fore),fore:fore.distanceTo(hand),rest:1};
  }
  const legs=['Left','Right'].map(side=>({s:side==='Left'?1:-1,hip:side+'UpLeg',knee:side+'Leg',foot:side+'Foot',
    a:place[side+'UpLeg'].distanceTo(place[side+'Leg']),b:place[side+'Leg'].distanceTo(place[side+'Foot'])}));
  const leg=place.LeftUpLeg.y-place.LeftFoot.y;

  // ---- what is being performed
  const now=sheet(),was=sheet(),held=sheet(),turns=JOINTS.map(()=>new T.Quaternion());
  let seed=0;for(const c of id)seed=(seed*31+c.charCodeAt(0))>>>0;
  const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
  const quiet=i=>({name:i%2?'listen2':'listen',flip:rnd()<.5,quiet:true});
  let play={...quiet(0),from:-3*rnd()},before=null,fade=0,fadeFor=1,frozen=false,nextTalk=null,last='',count=0,clock=null;
  let gaze={yaw:0,pitch:0,to:[0,0],next:0},aim=null;
  const ways=JOINTS.map(()=>0),laid=JOINTS.map(()=>0);
  function start(t,what,over,offset=0){
    // already between two performances: hold the mixture we have and leave from there
    if(before&&t<fade+fadeFor){for(let j=0;j<N;j++)held.q[j].copy(now.q[j]);held.sway.copy(now.sway);frozen=true;}else frozen=false;
    ways.fill(0);before=play;play={...what,from:t-offset};fade=t;fadeFor=over;
  }
  const pick=list=>{let k=list[Math.floor(rnd()*list.length)];if(k===last&&list.length>1)k=list[(list.indexOf(k)+1)%list.length];return last=k;};
  function conductor(t){
    const end=play.from+lengthOf(play.name);
    if(play.quiet){
      nextTalk??=t+1.2+rnd()*2;
      if(t>=nextTalk){const name=pick(manner.talk);start(t,{name,flip:left!==(rnd()<.3)},.5);}
      else if(t>end-.9)start(t,quiet(++count),.9);
    }else if(t>end-.6){
      start(t,quiet(++count),.75,1+rnd()*4);aim=null;
      nextTalk=t+manner.gap[busy()?1:0]*(.35+.65*rnd());
    }
  }

  // ---- the body
  const world=JOINTS.map(()=>new T.Quaternion()),spot=JOINTS.map(()=>new T.Vector3());
  const offset=JOINTS.map((j,i)=>i?w.subVectors(place[j],place[JOINTS[PARENT[i]]]).clone().applyQuaternion(q.copy(bind[JOINTS[PARENT[i]]]).invert()):place.Hips.clone());
  const settle=i=>{const p=PARENT[i];if(p<0)return;spot[i].copy(offset[i]).applyQuaternion(world[p]).add(spot[p]);};
  const along=new T.Vector3(),out=new T.Vector3(),mid=new T.Vector3(),goal=new T.Vector3(),want=new T.Quaternion();
  // swing joint i so that its far end points down `dir`
  const swing=(i,j,dir,share)=>{v.copy(offset[j]).applyQuaternion(world[i]).normalize();q.setFromUnitVectors(v,dir);if(share<1)q.slerp(none4,1-share);world[i].premultiply(q);};
  const none4=new T.Quaternion();
  function lay(side,share){ // the hand back to the lectern: the free one flat on its page, the other holding the wand up beside it
    const {s,k,upper,fore}=reach[side],wand=side===main;
    goal.copy(desk[side]);if(wand)goal.set(goal.x+s*.075,goal.y+.12,goal.z-.05);else goal.y+=.012;
    settle(k);settle(k+1);
    along.subVectors(goal,spot[k+1]);const far=Math.min(along.length(),(upper+fore)*.99),cut=(upper*upper-fore*fore+far*far)/(2*far);
    along.normalize();out.set(s*.7,-1,-.3);out.addScaledVector(along,-out.dot(along)).normalize();
    const bend=Math.sqrt(Math.max(0,upper*upper-cut*cut));
    mid.copy(along).multiplyScalar(cut).addScaledVector(out,bend);
    const keep=[world[k+1].clone(),world[k+2].clone(),world[k+3].clone()];
    const rel=q.copy(world[k+1]).invert().multiply(world[k+2]).clone(),relHand=q.copy(world[k+2]).invert().multiply(world[k+3]).clone();
    swing(k+1,k+2,w.copy(mid).normalize(),1);world[k+2].copy(world[k+1]).multiply(rel);
    swing(k+2,k+3,w.copy(along).multiplyScalar(far).sub(mid).normalize(),1);world[k+3].copy(world[k+2]).multiply(relHand);
    const p=palms[side];
    if(p){
      // fingers up the slope of the page, palm down on it; round the wand, palm inwards and the thumb uppermost
      const f=wand?w.set(s*.12,.05,.95):w.set(-s*.3,.36,.88),n=wand?v.set(-s*.95,-.2,.1):v.set(-s*.12,-.9,.38);
      f.normalize();n.addScaledVector(f,-n.dot(f)).normalize();
      m.makeBasis(f,n,out.crossVectors(f,n));want.setFromRotationMatrix(m);
      m.makeBasis(v.set(...p.f),w.set(...p.n),out.crossVectors(v,w));want.multiply(q.setFromRotationMatrix(m).invert());
      world[k+3].copy(want);
    }
    // blended joint by joint down the arm, as above
    for(let i=2;i>=0;i--){const u=i?keep[i-1]:null,W=world[k+1+i];if(u){keep[i].premultiply(q.copy(u).invert());W.premultiply(r.copy(world[k+i]).invert());}W.copy(between(keep[i],W,share,laid,k+1+i));}
    for(let i=1;i<3;i++)world[k+1+i].premultiply(world[k+i]);
  }
  const apply=(name,parent,turn,most=0)=>{
    const o=bone[name].quaternion;q.copy(parent).invert().multiply(turn);
    if(most)o.rotateTowards(q,most);else o.copy(q); // no joint outruns a living one, whatever is being mixed
  };

  function pose(t){
    const dt=clock===null?0:Math.min(.1,Math.max(0,t-clock));clock=t;
    conductor(t);
    sample(play.name,t-play.from,play.flip,now);
    const k=ease((t-fade)/fadeFor);
    if(before&&k<1){
      const old=frozen?held:sample(before.name,t-before.from,before.flip,was);
      // each joint against its parent, children first so that their parents are still unblended
      for(let j=N-1;j>=0;j--){
        const u=PARENT[j];q.copy(old.q[j]);
        if(u>=0){q.premultiply(r.copy(old.q[u]).invert());now.q[j].premultiply(r.copy(now.q[u]).invert());}
        now.q[j].copy(between(q,now.q[j],k,ways,j));
      }
      for(let j=1;j<N;j++)now.q[j].premultiply(now.q[PARENT[j]]);
      now.sway.lerpVectors(old.sway,now.sway,k);
    }
    // eyes: on the spell's target while casting, otherwise from the board to the book and back, never fixed for long
    if(t>gaze.next){gaze.to=rnd()<.3?[(rnd()-.5)*.2,.2]:[(left?-1:1)*.1+(rnd()-.5)*.55,(rnd()-.6)*.12];gaze.next=t+1.4+rnd()*3.2;}
    const on=aim?ease((t-aim.t)/.35)*ease((aim.t+2.1-t)/.6):0,look=aim?aim.yaw*on:0,rate=1-Math.exp(-dt*5);
    gaze.yaw+=(gaze.to[0]*(1-on)-gaze.yaw)*rate;gaze.pitch+=(gaze.to[1]*(1-on)-gaze.pitch)*rate;
    const breath=Math.sin(t*1.55+seedPhase)*.014;
    // the whole trunk goes with the arm, a little further than life
    // the performers had open floor in front of them and he has a book: a deep bow stops short of it
    v.copy(UP).applyQuaternion(now.q[3]);const bow=Math.max(0,Math.atan2(v.z,v.y)-.32)*.8;
    for(let j=0;j<N;j++){
      turns[j].copy(now.q[j]);if(bow)turns[j].premultiply(q.setFromAxisAngle(w.set(1,0,0),-bow*([.4,.6,.8][j]||1)));
      if(j<4){turns[j].premultiply(q.setFromAxisAngle(UP,look*[.2,.35,.5,.62][j]));if(j===3)turns[j].multiply(q.setFromAxisAngle(w.set(1,0,0),-breath));}
      else if(j<6)turns[j].premultiply(q.setFromAxisAngle(UP,look*(j===4?.8:1)+gaze.yaw*(j===4?.4:1))).multiply(q.setFromAxisAngle(w.set(1,0,0),gaze.pitch*(j===4?.4:1)+.06));
      else turns[j].premultiply(q.setFromAxisAngle(UP,look*.62));
      world[j].copy(turns[j]).multiply(set[j]);
    }
    spot[0].copy(place.Hips);spot[0].x+=T.MathUtils.clamp(now.sway.x,-.09,.09)*leg;spot[0].z+=T.MathUtils.clamp(now.sway.z,-.06,.06)*leg;spot[0].y+=T.MathUtils.clamp(now.sway.y,-.1,0)*leg;
    for(const l of legs){ // no further than both legs can follow with their feet on the floor
      v.subVectors(place[l.hip],place.Hips).applyQuaternion(q.copy(bind.Hips).invert()).applyQuaternion(world[0]).add(spot[0]);
      const x=v.x-place[l.foot].x,z=v.z-place[l.foot].z,most=place[l.foot].y+Math.sqrt(Math.max(0,((l.a+l.b)*.999)**2-x*x-z*z));
      if(v.y>most)spot[0].y-=v.y-most;
    }
    for(let i=1;i<N;i++)settle(i);
    if(palms[main]){ // the wrist cocked, so that the wand runs on from the forearm rather than across it like a hammer
      const p=palms[main],i=reach[main].k+3;
      world[i].multiply(q.setFromAxisAngle(v.set(...p.a).cross(w.set(...p.f)).normalize(),.5));
    }
    // a hand that hangs has nothing to say
    for(const side of ['Left','Right']){
      const r=reach[side],hang=(spot[r.k+1].y-spot[r.k+3].y)/(r.upper+r.fore),idle=ease((hang-.5)/.28);
      r.rest+=(idle-r.rest)*(1-Math.exp(-dt*(idle>r.rest?4:9)));if(!dt)r.rest=idle;
      if(desk&&r.rest>.002)lay(side,ease(r.rest));else laid.fill(0,r.k+1,r.k+4);
    }
    const h=reach[main].k+3,grip=palms[main];
    if(on>0&&grip?.shaft){ // the wrist turns the wand on whoever it is for, as far as a wrist goes
      const near=ease((t-aim.t-LEAVES+.32)/.25)*ease((aim.t+LEAVES+.6-t)/.4);
      v.set(...grip.shaft).applyQuaternion(world[h]);w.set(Math.sin(aim.yaw),.12,Math.cos(aim.yaw)).normalize();
      q.setFromUnitVectors(v,w);const a=2*Math.acos(Math.min(1,Math.abs(q.w)));
      world[h].premultiply(r.identity().slerp(q,near*Math.min(1,.9/Math.max(a,.001))));
    }
    // onto the bones
    const b=bone.Hips;b.position.copy(spot[0]).applyMatrix4(hipsIn);b.quaternion.copy(hipsUp).multiply(world[0]);
    for(let i=1;i<N;i++)apply(JOINTS[i],world[PARENT[i]],world[i],dt*QUICKEST);
    for(const l of legs){ // knees give; feet don't move
      const hip=v.subVectors(place[l.hip],place.Hips).applyQuaternion(q.copy(bind.Hips).invert()).applyQuaternion(world[0]).add(spot[0]);
      along.subVectors(place[l.foot],hip);const far=Math.min(along.length(),(l.a+l.b)*.9995),cut=(l.a*l.a-l.b*l.b+far*far)/(2*far);
      along.normalize();out.set(l.s*.25,0,1);out.addScaledVector(along,-out.dot(along)).normalize();
      mid.copy(along).multiplyScalar(cut).addScaledVector(out,Math.sqrt(Math.max(0,l.a*l.a-cut*cut)));
      const thigh=turnTo(l.hip,l.knee,w.copy(mid).normalize(),new T.Quaternion()),shin=turnTo(l.knee,l.foot,w.copy(along).multiplyScalar(far).sub(mid).normalize(),new T.Quaternion());
      apply(l.hip,world[0],thigh);apply(l.knee,thigh,shin);apply(l.foot,shin,bind[l.foot]);
    }
  }
  const seedPhase=rnd()*6;
  function turnTo(from,to,dir,into){v.subVectors(place[to],place[from]).normalize();return into.setFromUnitVectors(v,dir).multiply(bind[from]);}
  // the hips' parent (an armature, scaled) never moves
  const hipsIn=m.multiplyMatrices(home,bone.Hips.parent.matrixWorld).clone().invert(),hipsUp=new T.Quaternion();hipsIn.decompose(w,hipsUp,v);
  // `yaw`: where a spell is going, in the figure's own frame
  pose.react=(event,t,yaw=0)=>{
    aim=null;
    if(event==='cast'){
      const name=pick(manner.cast);aim={t,yaw:T.MathUtils.clamp(yaw,-1.1,1.1)};
      return start(t,{name,flip:left},.32,Math.max(0,CLIPS[name].beat-LEAVES));
    }
    if(event==='win')return start(t,{name:pick(WIN),flip:left},.4);
    if(event==='loss')return start(t,{name:'despair',flip:left},.6);
    start(t,{name:pick(event==='choose'?CHOSEN:PROMOTED),flip:left},.4);
  };
  pose.manner=manner;
  pose.playing=()=>play.name;
  pose.show=(name,t,flip=left)=>start(t,{name,flip},.01);
  return pose;
}
