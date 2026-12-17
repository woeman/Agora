// Ground orbiters run on the same floor as their opponents. The knots are
// [time in ms, x, z]. Close knots make sharp cuts, wider ones give the
// Manticore room to round a corner. No path grants a hit by itself.
const first=3170, second=7030;
const clamp=x=>Math.max(0,Math.min(1,x));
function ease(t,a,b){
  const f=clamp((t-a)/(b-a));
  return f*f*(3-2*f);
}
function pulse(t,start,peak,end){return ease(t,start,peak)*(1-ease(t,peak,end))}
function wrap(r){return Math.atan2(Math.sin(r),Math.cos(r))}

// Cubic paths have a shared tangent at every knot and across the loop
// seam. Adjacent velocities cancel at a plant, sparing the feet a skid.
function sample(path,t,duration){
  const n=path.length;
  t=(t+duration)%duration;
  let i=n-1;
  while(i>0&&path[i][0]>t)i--;
  const before=path[(i+n-1)%n],a=path[i],b=path[(i+1)%n],after=path[(i+2)%n];
  const span=(b[0]-a[0]+duration)%duration;
  const dtA=(a[0]-before[0]+duration)%duration,dtB=(after[0]-b[0]+duration)%duration;
  const f=(t-a[0])/span,k=f*f*(3-2*f);
  function coord(d){
    const v=(b[d]-a[d])/span;
    const enter=(a[d]-before[d])/dtA,exit=(after[d]-b[d])/dtB;
    return a[d]+(b[d]-a[d])*k+.5*span*f*(1-f)*((1-f)*(enter+v)-f*(exit+v));
  }
  return {x:coord(1),z:coord(2)};
}

// A broken approach, a snap from the left and an immediate backstep.
// The same feint from the right is read and punished the second time.
const serpent=[
  [0,1.97,1.20],[320,2.48,.50],[600,1.92,-.28],[950,2.16,-1.41],
  [1300,1.06,-2.14],[1580,.12,-1.73],[1850,-.88,-2.4],[2160,-1.65,-1.56],
  [2480,-2.67,-1.21],[2720,-2.41,-.30],[2840,-2.47,.02],[first,-1.12,.14],
  [3330,-1.40,.16],[3710,-2.53,.62],[4130,-1.69,1.54],[4450,-1.21,2.37],
  [4860,-.14,1.82],[5240,.78,2.49],[5610,1.43,1.51],[6010,2.54,1.01],
  [6420,2.21,-.16],[6640,2.62,-.60],[second,1.14,-.1],[7500,2.57,-.55],
  [7860,2.13,-1.39],[8310,1.74,-.52],[8690,2.45,.20],[9200,1.65,1.49]
];

// The Manticore's near shoulder brushes the target, then the line
// continues to the opposite flank without passing through the opponent.
const lion=[
  [0,1.56,1.87],[800,2.56,-.48],[1560,1.07,-2.19],[2140,-1.51,-2.08],
  [2570,-2.65,-.51],[2760,-2.49,.32],[first,-.66,.99],[3500,1.1,1.12],
  [3950,2.54,.47],[4660,1.96,-1.64],[5280,.30,-2.31],[5930,-1.52,-1.89],
  [6420,-2.61,-.46],[6630,-2.43,-.48],[second,-.68,-.97],[7370,1.03,-1.18],
  [7820,2.6,-.9],[8370,2.73,.53],[8990,1.34,1.19],[9320,1.12,1.89]
];

// Two independent orbits. The serpent catches the lion at the first
// crossing. At the second it is still turning when the lion slips past.
const chase=[
  [0,1.25,1.89],[430,-.12,1.29],[810,-1.02,2.08],[1290,-2.18,.68],
  [1680,-1.81,-.43],[2100,-2.51,-1.12],[2390,-1.76,-1.61],[2770,-2.48,-.41],
  [first,-.89,.12],[3550,-2.28,.61],[3900,-1.79,1.31],[4220,-2.48,1.78],
  [4760,-1.27,2.34],[5090,-.49,1.71],[5430,-.21,.83],[5750,-1.27,.26],
  [6080,-1.13,-.82],[6440,-2.14,-1.12],[6710,-1.55,-.21],[second,-.36,-.18],
  [7460,.46,-1.08],[7820,1.19,-.88],[8170,2.31,-1.48],[8510,1.58,-.27],
  [8830,2.37,.09],[9220,2.27,1.45]
];
const pass=[
  [0,-1.72,-1.77],[960,.31,-2.14],[1650,2.34,-1.15],[2180,2.46,.74],
  [2700,1.12,.89],[first,.30,.10],[3490,1.07,-.30],[4250,1.83,-1.78],
  [4810,.34,-2.38],[5590,-.09,-1.63],[6150,1.71,-1.09],[6500,2.53,.05],
  [6740,2.01,.74],[second,.28,.82],[7370,-1.52,.65],[7750,-2.55,.18],
  [8160,-2.39,-.91],[8740,-1.47,-1.11],[9130,-2.31,-1.32]
];

// Peri keeps her smooth floor-level glide. The beast has to cut in
// towards her moving position instead of charging at the court centre.
const fairy=[
  [0,-1.86,.88],[1000,-1.35,-1.37],[1960,.31,-1.89],[2640,1.57,-1.16],
  [first,1.68,-.08],[4030,.83,1.49],[5090,-1.24,1.54],[6060,-1.66,.18],
  [second,-.40,-.28],[7570,.22,-.87],[8160,-.67,-1.41],[9040,-1.98,-.60]
];
const stalk=[
  [0,1.88,-.63],[400,2.19,.53],[850,1.1,.91],[1420,.70,2.34],
  [1770,-.35,1.63],[2160,-1.37,2.22],[2650,-1.97,.78],[first,-1.15,.28],
  [3560,-2.27,-.36],[3980,-1.47,-1.42],[4470,-.67,-1.10],[4960,.28,-2.12],
  [5440,1.23,-1.19],[5900,2.45,-1.41],[6310,1.8,-.42],[6650,2.37,.08],
  [second,.73,-.15],[7460,2.15,.33],[7840,1.62,1.23],[8320,2.45,.88],
  [8790,1.56,.12],[9100,1.10,-1.08]
];
const flank=[
  [0,2.53,.25],[490,2.19,-.75],[1210,.74,.75],[1710,.06,2.16],[2510,-1.96,1.41],
  [first,-1.19,.13],[3810,-1.83,-1.19],[4740,.27,-2.23],[5710,2.47,-1.22],
  [6340,2.63,.21],[6740,1.84,.94],[second,.24,.71],[7420,-1.57,.62],
  [7770,-2.43,.40],[8300,-.79,1.77],[8840,1.59,1.54]
];

// Tune step length to the turns on each circuit. Each clip ends within
// half a percent of its opening gait phase when the scene repeats.
const strideLength=new Map([
  [serpent,1.487],[chase,1.560],[stalk,1.555],
  [lion,1.954],[pass,1.914],[flank,2.006]
]);

function drive(u,foe,path,t,duration,aim,charge,wind){
  const back=sample(path,t-80,duration),next=sample(path,t+80,duration);
  const dx=next.x-back.x,dz=next.z-back.z;
  const track=Math.atan2(dx,dz),target=Math.atan2(foe.x-u.x,foe.z-u.z);
  const desired=track+wrap(target-track)*aim;
  const turn=t?Math.max(-.081,Math.min(.081,wrap(desired-u.yaw))):0;
  u.yaw=t?u.yaw+turn:desired;
  u.look=Math.max(-.55,Math.min(.55,wrap(target-u.yaw)))*(.35+.65*charge);
  u.run=clamp(Math.hypot(dx,dz)/.33);
  u.surge=charge;
  const lean=.105*Math.tanh(turn*19)*u.run*(1-ease(t,duration-380,duration));
  u.bank+=.14*(lean-u.bank);
  u.pitch=.06*charge;
  u.crouch=.12*wind;
  // Advance the gait by distance along the facing axis. The serpent
  // can plant, recoil and take two backward steps without moonwalking.
  const step=t?sample(path,t-10,duration):u;
  const advance=(u.x-step.x)*Math.sin(u.yaw)+(u.z-step.z)*Math.cos(u.yaw);
  u.stride=(u.stride||0)+advance/strideLength.get(path);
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
    const wind=pulse(t,impact-780,impact-370,impact-160);
    const surge=pulse(t,impact-420,impact-90,impact+(u===m?450:190));
    const aim=u===m
      ? .36*pulse(t,impact-340,impact,impact+150)
      : Math.max(pulse(t,first-640,first,first+830),pulse(t,second-680,second,second+820));
    drive(u,foe,paths[i],t,duration,aim,surge,wind);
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
