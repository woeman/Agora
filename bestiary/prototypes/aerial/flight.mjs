// Flight paths use [milliseconds, x, altitude above the court, z]. For the
// duel, +x is each flier's own side and both axes mirror across the centre.
// Share a velocity at every knot so the wings can bank into the next arc.
import {flights} from '../../js/sky-paths.js';

const {min,max,sin,cos,atan2,PI}=Math;
const limit=f=>max(0,min(1,f));
const mix=(a,b,f)=>a+(b-a)*f;
const angle=a=>atan2(sin(a),cos(a));
const turn=(a,b,f)=>a+angle(b-a)*f;
function ramp(t,a,b){
  const f=limit((t-a)/(b-a));
  return f*f*(3-2*f);
}
const windowed=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d));

function curve(keys){
  const v=keys.map((k,i)=>{
    const a=keys[i-1],b=keys[i+1];
    if(!a||!b)return [0,0,0,0];
    return k.map((p,j)=>{
      const l=(p-a[j])/(k[0]-a[0]),r=(b[j]-p)/(b[0]-k[0]);
      if(!j || l*r<=0)return 0;
      return 2*l*r/(l+r);
    });
  });
  return t=>{
    let i=0;
    while(i<keys.length-2&&t>keys[i+1][0])i++;
    const a=keys[i],b=keys[i+1],span=b[0]-a[0];
    const f=limit((t-a[0])/span),s=f*f*(3-2*f);
    function at(j){return mix(a[j],b[j],s)+span*f*(1-f)*((1-f)*v[i][j]-f*v[i+1][j])}
    return {x:at(1),y:at(2),z:at(3)};
  };
}
function steer(u,t,line,sign,look,lock,rate=.065){
  const before=line(t-72),after=line(t+72);
  const bearing=atan2(sign*(after.x-before.x),sign*(after.z-before.z));
  const target=turn(bearing,look,lock);
  const error=angle(target-u.yaw);
  u.yaw=t?u.yaw+max(-rate,min(rate,error)):target;
}

// Downstrokes quicken during a climb. The first two beats haul the body up;
// once it levels out the same clock runs on under the folded wings.
export function stroke(u,t,start,effort,flare=0){
  const [,,,,hz]=flights[u.cid];
  u.effort=limit(effort);
  u.flare=limit(flare);
  if(t<=start)u.beat=(t-start)*.010;
  else u.beat+=.01*hz*(1.02+1.05*u.effort);
}

const approach=curve([
  [240,-.78,0,-.54],[490,-.44,.76,-.68],[895,.02,1.82,-1.54],
  [1270,-.52,2.12,-2.32],[1770,-1.87,2.28,-2.47],[2190,-2.74,2.62,-1.78],
  [2590,-2.98,2.86,-.98],[2860,-2.78,2.76,-.54],[3190,-2.08,2.32,-.16],
  [3430,-1.11,1.85,-.04],[3600,-.47,1.65,0]
]);

export function stoop(u,t,profile,guard){
  const p=approach(t),launch=ramp(t,240,1270),dive=ramp(t,2640,3530);
  u.x=p.x;u.z=p.z;
  u.bank=-.58*windowed(t,480,1040,1870,3020)+.17*windowed(t,1670,1970,2200,2590);
  u.stream=windowed(t,580,1490,3270,3560);
  u.fold=windowed(t,2410,2890,3250,3550);
  u.claw=.70*ramp(t,3330,3590);
  u.pitch=-.35*windowed(t,200,500,610,1110)+.18*launch+
    .49*windowed(t,2550,3000,3220,3520)-.27*ramp(t,3350,3600);
  u.crouch=.165*windowed(t,10,190,230,370);
  const sight=atan2(guard.x-u.x,guard.z-u.z);
  const target=t<600?atan2(2.01,.58):sight;
  steer(u,t,approach,1,target,1-windowed(t,220,570,2770,3470));
  const trim=u.cid==='huma'?-.19:u.cid==='simurgh'?-.08:0;
  return p.y+launch*(1-dive)*(trim+.22*(profile.y-2)+.05*sin(u.beat-1.3));
}

// The dash exits tangentially into a rising turn. Pull out of the bank
// before committing to the home leg so the bird can brake with both wings.
export function depart(x,z,leave){
  const span=10900-leave;
  return curve([
    [0,x,0,z],[.092,x-.76,1.02,z-.17],[.24,-3.13,1.96,.11],
    [.39,-2.62,2.24,-1.54],[.55,-1.22,2.41,-2.01],
    [.72,-.54,1.94,-1.56],[.88,-.71,.57,-.79],[1,-.78,0,-.54]
  ].map(([f,...p])=>[leave+span*f,...p]));
}
export function home(u,t,line,leave){
  const p=line(t),rise=ramp(t,leave,leave+760),returning=ramp(t,9640,10900);
  u.x=p.x;u.z=p.z;
  u.stream=.86*rise*(1-returning);
  u.bank=.57*windowed(t,leave+140,leave+850,9690,10370);
  u.pitch=.18*u.scurry-.38*windowed(t,leave-80,leave+225,leave+310,leave+820)
    +.21*u.stream+.24*windowed(t,9700,10140,10190,10600)-.31*u.flare;
  const homeYaw=atan2(2.01,.58);
  steer(u,t,line,1,t<leave+400?-1.34:homeYaw,
    1-windowed(t,leave,leave+190,10050,10860));
  u.crouch+=.12*windowed(t,10820,10940,10950,11180);
  return p.y+.06*rise*(1-returning)*sin(u.beat-1.2);
}

export function duelPaths(actors,advantage){
  const names=actors.map(u=>u.name);
  const lock=names.includes('Roc')?(names.includes('Huma')?.54:.68):.433;
  const paths=actors.map((u,i)=>{
    const sign=i?1:-1,loser=sign===advantage;
    const high=advantage?(loser?-.24:.31):sign*.23;
    const onset=loser?110:0;
    // The leader climbs for leverage. The other bird starts late and
    // raises just one foot while still climbing to meet its opponent.
    const lead=[
      [300+onset,1.95,0,.60],[610+onset,1.67,1.03,1.02],
      [1150+onset,2.14,1.81,1.54],[1690,2.81,2.22+high,.60],
      [2110,2.95,2.50+high,-.65],[2510,2.59,2.51+high,-1.27],
      [2860,1.78,2.14+high,-.73],[3070,lock+.44,1.84+high*.39,-.21],
      [3220,lock,1.68,0]
    ];
    // A losing bird is carried backwards by the force of the other
    // bird's strike. It falls below the victor, folds into a slipping
    // turn and pulls out over the floor. Both retain forward motion.
    const follow=!advantage?[
      [3390,lock+.05,1.58+sign*.08,.32],[3750,.25,1.69+sign*.34,1.31],
      [4160,-.98,2.15+sign*.36,1.89],[4630,-1.52,2.32+sign*.23,.76],
      [5230,-.27,2.32,-.71],[5660,1.42,1.92,-1.2]
    ]:loser?[
      [3390,lock+.57,1.40,-.08],[3760,lock+1.45,.80,-.53],
      [4110,lock+1.92,.43,-1.26],[4440,2.31,.84,-1.93],
      [4910,1.08,1.84,-2.29],[5300,.71,2.14,-1.45],[5660,1.52,1.83,-.84]
    ]:[
      [3390,lock-.45,1.75,.05],[3760,lock-1.12,2.16,-.42],
      [4230,lock-1.70,2.60,-1.37],[4660,-.61,2.62,-2.14],
      [5160,.62,2.29,-2.01],[5660,1.65,1.94,-1.33]
    ];
    return curve([...lead,...follow,[6060,2.16,1.25,-.37],[6440,2.12,.39,.36],[6710,1.95,0,.60]]);
  });
  return {lock,paths};
}

export function dogfight(u,i,t,advantage,line,profile){
  const s=i?1:-1,loser=s===advantage;
  const start=300+(loser?110:0);
  const p=line(t);
  const climb=ramp(t,start,start+1040),leave=1-ramp(t,5550,6710);
  const neutral=advantage===0;
  const drive=windowed(t,3220,loser?3620:3480,3870,loser?4660:4340);
  const recover=windowed(t,3910,4330,4680,5200);
  const braking=windowed(t,5970,6410,6630,6910);
  const effort=windowed(t,start-180,start,900,1560)+.42*windowed(t,1580,1960,2140,2440)
    +(loser?.96:.65)*recover+.56*braking+.63*windowed(t,3000,3250,3310,3540);
  stroke(u,t,start,effort,braking);
  u.x=s*p.x;u.z=s*p.z;
  u.stream=.87*windowed(t,620,1370,2530,3010)+.83*windowed(t,4310,4900,5550,6200);
  u.cautious=loser?1:0;
  u.leadSide=s;
  u.claw=windowed(t,loser?2570:2820,3160,3350,loser?3590:3830);
  u.fold=.73*windowed(t,2110,2570,2700,3010);
  u.breakaway=loser?recover:0;
  u.flail=loser?.93*drive:0;
  u.crouch=.15*windowed(t,start-270,start-70,start,start+120)+
    .14*windowed(t,6600,6740,6770,7030);
  u.pitch=climb*leave*.16-.32*windowed(t,start,start+220,start+370,start+870)
    +(loser?.15:.38)*windowed(t,2210,2720,2790,3080)
    -.56*u.claw+(loser?-.47:neutral?.21:-.21)*drive
    +(loser?-.43:-.14)*recover+.17*windowed(t,5550,5920,6010,6370)-.35*braking;
  u.bank=-.55*windowed(t,start+90,1050,1780,2560)
    +(loser?1.04:neutral?-.55:.64)*drive
    +(loser?-.72:.49)*windowed(t,4170,4650,5110,5520)+.36*windowed(t,5420,5860,6040,6380);
  const look=t<980||t>=5800?atan2(-s*1.95,-s*.6):-s*PI/2;
  const track=windowed(t,start,start+500,2440,3060)
     +windowed(t,loser?3420:3380,loser?4020:3730,6070,6690);
  steer(u,t,line,s,look,1-track,.061);
  const trim=.18*(profile.y-2)+.067*sin(u.beat-1.38)*u.effort;
  return p.y+climb*leave*trim*(1-windowed(t,2610,3160,3450,4070));
}
