// World coordinates on the 7 × 8 court. One revolution is measured in
// simulation seconds. These profiles affect presentation only.
// period, lateral radius, depth radius, altitude, wing frequency, bank, path
export const flights={
  bennu:      [9.6,2.74,3.09,1.98,5.0,.31,'thermal'],
  sasabonsam: [6.7,2.68,2.97,1.62,7.0,.47,'dart'],
  roc:        [11.1,4.43,5.12,2.18,5.3,.41,'perimeter'],
  huma:       [9.3,2.92,2.69,1.85,6.7,.43,'eight'],
  simurgh:    [10.1,2.79,3.14,2.16,4.6,.26,'thermal'],
  pazuzu:     [5.8,2.66,3.03,1.47,9.5,.57,'dart'],
  lamassu:    [9.9,2.58,3.13,1.48,4.8,.26,'heavy'],
  zmey:       [9.1,2.92,3.16,1.70,5.4,.39,'serpent'],
  pegasus:    [7.8,2.70,3.15,1.52,6.1,.38,'canter'],
  griffin:    [7.3,2.91,2.98,1.65,6.2,.43,'soar'],
  harpy:      [5.7,2.57,2.91,1.53,9.9,.55,'dart'],
  firebird:   [7.6,2.73,3.24,1.92,6.8,.39,'thermal'],
  popobawa:   [6.3,2.64,3.03,1.55,9.3,.51,'dart'],
  impundulu:  [6.4,2.78,3.08,1.82,8.2,.48,'dart'],
  anzu:       [8.4,2.95,3.27,1.55,5.1,.34,'heavy'],
  peri:       [8.6,2.53,2.58,1.75,11.9,.38,'eight'],
  garuda:     [6.9,2.81,3.07,1.67,6.3,.45,'canter'],
  kinnara:    [8.9,2.69,2.68,1.87,8.3,.35,'eight'],
  jiutou:     [8.8,2.79,3.13,1.86,5.9,.43,'serpent'],
  tengu:      [6.1,2.74,2.94,1.49,8.5,.55,'dart']
};

const tau=2*Math.PI;
export function orbit(id,age,seed,side=1,out={}){
  const [period,rx,rz,h,,bank,path]=flights[id]||flights.griffin;
  // A separate harmonic varies the spacing of multiple copies of one species.
  const drift=seed*2.71;
  const t=seed+side*age*tau/period;
  const a=path==='perimeter'?t:t+.07*Math.sin(2*t+drift);
  const c=Math.cos(a),s=Math.sin(a);
  let x=c*rx,z=s*rz,y=h+.115*Math.cos(a+drift),roll=bank;
  switch(path){
    // Round the corners out past the end ranks. A plain oval of the
    // same width would still cross the corner tiles twice on each turn.
    case 'perimeter':
      x*=1+.44*s*s;z*=1+.44*c*c;
      y+=.10*Math.sin(2*a);roll*=.44+.64*Math.sin(2*a)**2;
      break;
    case 'eight': z=rz*Math.sin(2*a);y+=.26*s;roll*=-Math.tanh(3*c);break;
    case 'thermal': x*=.945+.055*Math.cos(3*a);y+=.15*Math.sin(2*a);break;
    case 'dart': x+=.31*Math.sin(4*a);z+=.19*Math.sin(5*a);y+=.23*Math.cos(4*a);roll*=.62+.68*Math.cos(4*a);break;
    case 'heavy': y+=.102*Math.sin(2*a);x*=.94+.06*Math.cos(2*a);break;
    case 'canter': y+=.15*Math.sin(3*a);z+=.23*Math.sin(2*a);break;
    case 'serpent': x+=.27*Math.sin(3*a);z+=.29*Math.sin(2*a);y+=.19*Math.sin(3*a);roll*=.7+.64*Math.cos(3*a);break;
    default: y+=.12*Math.sin(2*a);roll*=.79+.21*Math.cos(2*a);break;
  }
  const lane=path==='perimeter'?.985+.015*Math.sin(drift):.963+.037*Math.sin(drift);
  out.x=x*lane;out.y=y+.087*Math.sin(drift)-.082*side;out.z=z*lane;
  out.bank=side*roll;
  return out;
}
