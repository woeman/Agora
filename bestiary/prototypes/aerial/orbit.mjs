// A ground encounter is a sequence of runs, plants and lunges. Each knot
// is [time in ms, x, z]. Duplicate positions are deliberate holds. A
// pounce still needs a range check against the target on the contact tick.
const first=3170, second=7030;
const clamp=x=>Math.max(0,Math.min(1,x));
function ease(t,a,b){
  const f=clamp((t-a)/(b-a));
  return f*f*(3-2*f);
}
function envelope(t,a,b,c,d){return ease(t,a,b)*(1-ease(t,c,d))}
function wrap(r){return Math.atan2(Math.sin(r),Math.cos(r))}

// The incoming and outgoing segments share one velocity at each knot.
// A stationary interval needs zero velocity at *both* ends. Letting the
// previous or following segment pull on this tangent causes foot sliding.
function sample(path,t,duration){
  const n=path.length;
  t=(t+duration)%duration;
  let i=n-1;
  while(i>0&&path[i][0]>t)i--;
  const before=path[(i+n-1)%n],a=path[i],b=path[(i+1)%n],after=path[(i+2)%n];
  const span=(b[0]-a[0]+duration)%duration;
  const dtA=(a[0]-before[0]+duration)%duration,dtB=(after[0]-b[0]+duration)%duration;
  const f=(t-a[0])/span,k=f*f*(3-2*f);
  const same=(a,b)=>a[1]===b[1]&&a[2]===b[2];
  if(same(a,b))return {x:a[1],z:a[2]};
  const stopA=same(a,before),stopB=same(b,after);
  function coord(d){
    const v=(b[d]-a[d])/span;
    const enter=stopA?0:(a[d]-before[d])/dtA+v;
    const exit=stopB?0:(after[d]-b[d])/dtB+v;
    return a[d]+(b[d]-a[d])*k+.5*span*f*(1-f)*((1-f)*enter-f*exit);
  }
  return {x:coord(1),z:coord(2)};
}

// Against a stationary defender the serpent tests the distance with
// several short cuts, crouches, strikes and springs back along the same
// line. The defender reads the repeat from the other side.
const serpent=[
  [0,2.06,1.52],[380,2.62,.35],[640,1.62,-.47],[940,1.32,-2.03],
  [1190,.32,-2.37],[1400,-.49,-1.62],[1660,-1.72,-2.24],
  [1950,-2.53,-1.35],[2180,-2.88,.16],[2810,-2.88,.16],
  [first,-1.21,.08],[3210,-1.21,.08],[3590,-2.69,.63],[3810,-2.69,.63],
  [4150,-2.09,1.84],[4400,-.77,1.56],[4660,.47,2.55],[4960,1.71,2.09],
  [5300,2.69,.92],[5550,1.92,-.21],[5810,2.57,-1.35],[6050,2.81,-1.03],
  [6690,2.81,-1.03],[second,1.16,-.31],[7410,2.68,-1.24],[7750,2.68,-1.24],
  [8060,2.14,-.20],[8310,2.72,.68],[8650,2.06,1.52],[9320,2.06,1.52]
];

// The lion takes a wider route, loads its haunches and rakes on the
// near side. It stays at speed until the far shoulder is well clear.
const lion=[
  [0,1.95,1.70],[670,2.63,-.57],[1150,.95,-2.40],[1600,-1.65,-2.11],
  [2140,-2.84,.35],[2780,-2.84,.35],[first,-.61,1.06],[3480,1.76,1.13],
  [3920,2.78,.17],[4380,1.65,-2.03],[4910,-1.33,-2.28],[5420,-2.65,-.21],
  [5800,-2.77,.53],[6100,-2.77,.53],[6720,-1.98,-.82],[second,-.64,-1.05],
  [7110,-.58,-1.12],[7390,-1.54,-2.06],[7610,-1.54,-2.06],[7890,-2.56,-1.06],
  [8290,-1.94,1.81],[8740,.14,2.61],[9150,1.95,1.70],[9390,1.95,1.70]
];

// The two beasts exchange flanks, break stride and watch each other.
// Mušḫuššu gets the first opening. The lion yields to the bite, circles
// out and waits for the serpent to expose its flank on the return.
const chase=[
  [0,1.93,1.75],[420,.39,1.16],[690,-.73,2.22],[910,-1.73,1.96],
  [1210,-1.53,.59],[1480,-2.48,-.50],[1680,-2.71,-.47],
  [2040,-2.8,.91],[2810,-2.8,.91],[first,-1.05,.20],[3210,-1.05,.20],
  [3610,-2.37,.86],[3850,-2.37,.86],[4230,-1.76,2.07],[4490,-.43,1.54],
  [4700,.53,2.27],[5000,1.88,1.99],[5310,2.34,.86],[5550,1.57,.54],
  [5940,-.52,.43],[second,-.52,.43],[7290,-.49,1.30],[7660,-.49,1.30],
  [7980,.39,2.1],[8230,1.59,1.03],[8500,2.56,1.47],
  [8910,1.93,1.75],[9340,1.93,1.75]
];
const pass=[
  [0,-1.94,-1.64],[370,-.90,-2.35],[870,1.35,-2.14],[1280,2.50,-.62],
  [1610,2.24,.55],[2080,1.04,.19],[2430,1.12,-.20],[first,1.12,-.20],
  [3410,1.63,-.67],[3600,1.63,-.67],[3970,1.35,-2.19],[4510,-.63,-2.59],
  [4840,-1.58,-1.85],[5150,-.67,-1.38],[5500,1.81,-1.93],[5800,2.76,-.68],
  [6640,2.76,-.68],[second+65,1.19,-.29],[7345,-1.10,-1.07],[7570,-2.53,-1.13],
  [7990,-2.58,.78],[8350,-1.79,1.45],[8770,-1.12,.40],
  [9260,-1.94,-1.64],[9390,-1.94,-1.64]
];

// Peri keeps her smooth floor-level glide. The hunter has to lead her
// moving position on the second crossing.
const fairy=[
  [0,-1.86,.88],[1000,-1.35,-1.37],[1960,.31,-1.89],[2640,1.57,-1.16],
  [first,1.68,-.08],[4030,.83,1.49],[5090,-1.24,1.54],[6060,-1.66,.18],
  [second,-.40,-.28],[7570,.22,-.87],[8160,-.67,-1.41],[9040,-1.98,-.60]
];
const stalk=[
  [0,1.88,-.63],[420,2.19,.53],[670,1.10,.91],[1030,.55,2.13],
  [1300,-.35,1.63],[1570,-1.37,2.22],[2130,-2.35,.42],[2730,-2.35,.42],
  [first,-1.15,.28],[3460,-2.32,-.04],[3660,-2.32,-.04],[3940,-1.47,-1.42],[4180,-.67,-1.10],
  [4460,.28,-2.12],[4700,1.32,-1.19],[5080,2.36,-1.12],[5390,2.12,-.42],
  [5730,2.74,.21],[6670,2.74,.21],[second,.79,-.15],[7070,.79,-.15],
  [7450,2.62,.33],[7680,2.62,.33],[8040,2.01,1.49],[8420,2.87,1.2],
  [8790,2.24,.13],[9180,1.88,-.63],[9380,1.88,-.63]
];
const flank=[
  [0,2.53,.25],[570,1.94,-.54],[1080,.85,1.53],[1470,-.25,2.39],
  [2080,-2.37,.81],[2630,-2.37,.81],[first,-1.19,.13],[3430,-2.15,-.10],[3630,-2.15,-.10],
  [4250,.27,-2.23],[4970,2.25,-1.37],[5480,2.29,-.43],[5970,2.74,.44],
  [6640,2.74,.44],[second,.24,.71],[7310,-1.81,.74],[7650,-2.54,1.52],
  [8140,-.79,1.98],[8630,1.61,1.64],[9100,2.53,.25],[9390,2.53,.25]
];

// A short pivot on planted paws before the next run prevents sliding
// sideways during the first strides. Zero marks the beginning of a loop.
const departures=new Map([
  [serpent,[[0],[3810],[7750]]],[lion,[[0],[7610]]],
  [chase,[[0],[3850],[7660,350]]],[pass,[[0,330],[3600]]],
  [stalk,[[0],[3660],[7680]]],[flank,[[0],[3630]]]
]);
function drive(u,foe,path,t,duration,impact){
  const isLion=u.name==='Manticore';
  const back=sample(path,t-10,duration),next=sample(path,t+10,duration);
  const dx=next.x-back.x,dz=next.z-back.z;
  const target=Math.atan2(foe.x-u.x,foe.z-u.z);
  const track=Math.atan2(dx,dz);
  const speed=Math.hypot(dx,dz)*50;
  // Recoil and the serpent's backstep both keep the head on the prey.
  const recoil=path===pass?envelope(t,first-70,first,3400,3570):envelope(t,first-70,first,3630,3750);
  const secondStep=envelope(t,second-80,second,7480,7600);
  const attack=envelope(t,impact-420,impact-70,impact,impact+150);
  const aim=Math.max(attack*(isLion?.21:1),impact===first&&isLion?0:recoil,
    impact===second&&isLion?0:secondStep);
  let desired=track+wrap(target-track)*Math.max(aim,1-ease(speed,.25,1.65));
  for(const [at,lead=200] of departures.get(path)){
    const dt=at===0&&t>=duration-lead?t-duration:t-at;
    if(dt< -lead||dt>65)continue;
    const p=sample(path,at,duration),q=sample(path,at+70,duration);
    desired=Math.atan2(q.x-p.x,q.z-p.z);
  }
  const turn=t?Math.max(-.098,Math.min(.098,wrap(desired-u.yaw)*.48)):0;
  u.yaw=t?u.yaw+turn:desired;
  // Let the gaze release when the prey passes behind. Taking a sine
  // avoids snapping the head from one side to the other at ±π.
  const gaze=Math.max(-.69,Math.min(.69,Math.sin(target-u.yaw)))*(.46+.54*Math.max(aim,attack));
  u.look=t?u.look+.26*(gaze-u.look):gaze;
  u.speed=speed;
  u.run=ease(speed,.07,1.8);
  u.bound=ease(speed,2.4,4.75);
  const dt=t-impact;
  // The other predator braces without springing. Peri's glide and a
  // stationary defender keep their own independent timing.
  const brace=path===pass?envelope(t,2370,2830,3040,3240):
    path===chase?envelope(t,5880,6540,6870,7050):0;
  u.stalk=envelope(dt,-1150,-405,-380,-180)+.38*brace;
  u.pounce=envelope(dt,-375,-110,35,isLion?290:180);
  u.surge=envelope(dt,-390,-120,40,isLion?390:210);
  // The little hop is a rig offset. Ground targeting remains active
  // while gathering, springing and absorbing the landing.
  const jump=clamp((dt+270)/(isLion?480:350));
  u.arc=(isLion?.30:.17)*4*jump*(1-jump);
  u.bank+=.16*(.145*Math.tanh(turn*19)*u.run-u.bank);
  u.crouch=u.pitch=0;
  const length=isLion?1.28+.90*u.bound:1.04+.80*u.bound;
  const advance=(u.x-back.x)*Math.sin(u.yaw)+(u.z-back.z)*Math.cos(u.yaw);
  if(t)u.stride+=advance/length;
}

export function orbitEncounter({actors,now:t,hit,mark,reach,face,duration}){
  const [a,b]=actors;
  const peri=actors.find(u=>u.name==='Peri'),m=actors.find(u=>u.name==='Manticore');
  const fixed=actors.find(u=>u.role==='ground');
  const one=fixed?actors.find(u=>u!==fixed):peri||actors.find(u=>u.name==='Mushussu');
  const two=one===a?b:a;
  const paths=fixed?[m?lion:serpent,null]:peri?[fairy,m?flank:stalk]:[chase,pass];
  const order=[one,two];
  for(const [i,u] of order.entries()){
    if(!paths[i])continue;
    const pos=sample(paths[i],t,duration);
    u.x=pos.x;u.z=pos.z;
  }
  for(const [i,u] of order.entries()){
    const foe=order[1-i];
    if(u===peri||!paths[i]){
      face(u,foe);
      if(u===peri)u.bank=.095*Math.sin(t*Math.PI*2/duration);
      continue;
    }
    const impact=i?second:first;
    drive(u,foe,paths[i],t,duration,impact);
  }
  function strike(u,v,at){
    const spell=u===peri,fire=u.cid==='ifrit',ranged=spell||fire;
    const kind=spell?'spell':fire?'ember':u===m?'rake':u.name==='Mushussu'?'snap':'counter';
    const wind=spell?770:fire?440:330;
    if(t===at-wind)mark(u,spell?'cast':fire?'attack2':'attack',t,spell?1050:fire?810:690);
    if(t===at)hit(u,v,kind,reach(u),ranged?(spell?365:250):0);
  }
  strike(one,two,first);
  strike(two,one,second);
}
