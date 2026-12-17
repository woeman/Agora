import {maturePlanes} from './maturity.js';
import {carveFolds} from './age.js';
// Rest-pose corrections on the uncut limestone. Use the coordinates of the
// sculptor's packed rings, so coarser silhouettes share the same landmarks.
// Apply once, before sampling either the fracture bed or the breathing poses.
const {abs,exp,sin,min,max}=Math;
const bell=(u,v=0)=>exp(-u*u-v*v);
function ramp(a,b,x){
 const u=min(1,max(0,(x-a)/(b-a)));
 return u*u*(3-2*u);
}

export function refineCarving(mesh){
 const g=mesh.geometry,{position,color}=g.attributes;
 const p=position.array,c=color.array;
 for(let j=0;j<p.length;j+=3){
  const x=p[j],y=p[j+1],z=p[j+2];
  if(z<.45||abs(x)>.35||y<-.972||y>.31)continue;
  const r=abs(x+.009*sin(4.51*y+.57)+.011*bell((y+.191)/.284));
  const mask=ramp(.45,.63,z)*ramp(.35,.279,abs(x))*ramp(-.972,-.838,y)*ramp(.31,.195,y);
  // Pin the crease, canthi and lid margins to their measured paths.
  const nose=mask*(1-ramp(.118,.177,abs(x))*ramp(-.148,-.017,y));
  const tip=bell((y+.288)/.096),shaft=bell((y+.085)/.235);
  const width=.086+.025*tip+.012*bell((y-.206)/.148);
  const bridge=bell(r/width),side=bell((r-.112)/.071);
  // Broaden the transition from the bony dorsum to the midface and
  // turn the two tip cartilages under in one quiet, rounded plane.
  let dz=shaft*(.039*side-.030*bridge)
      +tip*(.011*side-.034*bridge+.012*bell(r/.047)+.004*bell((r-.068)/.039));
  // The underside of the alar cartilage casts a softer shadow than
  // the deep core of the naris. Retain a real return inside the rim.
  const alar=bell((r-.126)/.087,(y+.37)/.075);
  const edge=y+.393-.171*(r-.111)-.011*bell((r-.118)/.043)-.011*x
      +.009*bell(r/.113,(y+.333)/.065)-.003*bell(r/.169,(y+.414)/.041);
  const aperture=((r-.116)/.0435)**2+(edge/.0195)**2;
  const hollow=ramp(1.98,.134,aperture);
  dz+=.033*hollow-.011*bell((r-.12)/.066,(edge-.024)/.021)
      +.013*bell((r-.208)/.05,(y+.33)/.079)
      -.011*bell((r-.126)/.077,(edge+.035)/.022);
  const wing=.001*bell((r-.117)/.044)-.127*(r-.105)-.005+.008*x;
  p[j+1]+=nose*wing*alar;
  p[j+2]+=nose*dz;
  const shadow=bell((r-.119)/.073,(edge+.028)/.026);
  for(let k=0;k<3;k++){
   c[j+k]+=nose*(.023*hollow-.39*shadow*c[j+k]);
  }
  if(y>=-.32)continue;
  // Fade the paired philtrum ridges and soften the plane beneath
  // the lower lip. Leave the mouth centre seated for the lip rig.
  const seam=-.633-.037*(r/.286)**2-.009*bell(r/.071)+.007*bell((r-.117)/.058)+.024*x;
  const d=y-seam,zone=mask*ramp(-.32,-.456,y);
  const philtrum=bell((y+.509)/.08);
  const fold=r-.218+.49*(y+.354)+.059*bell((y+.746)/.144);
  const crest=bell((d-.052)/.047,r/.236);
  const lower=bell((d+.073)/.057,r/.219);
  const corner=ramp(.081,.284,r)*bell(d/.122);
  const tuck=bell((r-.257)/.062,d/.061);
  const ridge=bell((r-.053+.095*(y+.5))/.026);
  const fluting=.0015*sin(81*x+7*d)+.0009*sin(163*x-6*d);
  // A smoother central tubercle, a shorter philtrum on one side and
  // a taper beyond the lower lip. Keep the carved contact line intact.
  const bow=.008*bell(r/.064)-.006*bell((r-.114)/.054);
  const roll=bell(d/.077,r/.224);
  p[j+1]+=zone*ramp(-.829,-.751,y)*(corner*(-.020-.006*x)
      +roll*(bow+.0024*sin(35*x-.29)+.0016*sin(53*x+.7)));
  p[j+2]+=zone*(philtrum*(.008*bell(r/.036)-.011*ridge)
      +.009*bell(fold/.041,(y+.53)/.166)+.010*tuck
      +(.016+fluting)*bell(r/.21,(y+.789)/.06)
      +(.014+fluting)*crest+(.002+fluting)*lower
      +.024*bell(d/.013,r/.254)+.009*roll+.004*bell((r-.253)/.039,d/.04));
  // Break the continuous dark contour at the two compressed corners.
  const contact=zone*bell(d/.015)*ramp(.28,.207,r);
  const broken=.008+.017*ramp(.055,.189,r)+.005*sin(43*x+.86);
  for(let k=0;k<3;k++)c[j+k]+=contact*broken;
 }
 for(let j=0;j<p.length;j+=3)anatomy(p,c,j);
 maturePlanes(mesh);
 carveFolds(mesh);
 position.needsUpdate=color.needsUpdate=true;
 g.computeVertexNormals();
 g.computeBoundingSphere();
}

// Rebuild the transition between the thin, mobile margins and the heavier
// facial planes. The original lip cleft and both lid margins remain intact.
// Use soft fields along the muscle directions. Applying these before the
// plate is cut makes both fracture edges share exactly the same contour.
function anatomy(p,c,j){
 const x=p[j],y=p[j+1],z=p[j+2],a=abs(x),s=Math.tanh(14*x);
 if(z<.39||a>.726||y< -1.22||y>.68)return;
 const cap=ramp(.39,.66,z)*ramp(.726,.51,a);
 const r=abs(x+.009*sin(4.51*y+.57)+.011*bell((y+.191)/.284));
 let dx=0,dy=0,dz=0,light=0;
 if(y>-.52){
  // Oblique cheek pad. Fill the hollow in the bony orbit gradually,
  // leaving a narrow, asymmetric groove where the lower lid turns under.
  const ox=a-.341,oy=y-(x<0?.048:.063);
  const crest=oy+.138-.193*ox-2.25*ox*ox-.008*s;
  const area=ramp(.013,-.043,oy)*ramp(-.418,-.305,oy);
  const deep=bell(ox/.163,(crest+.002)/.057);
  const halfMoon=bell(ox/.156,(crest+.005-.13*ox)/.028);
  const trough=bell((ox+.073)/.139,(oy+.127+.492*(ox+.046)-1.6*ox*ox)/.033);
  const curve=bell((ox-.065)/.197,(y+.204-.284*ox)/.133);
  dz+=area*(.043*deep+.013*halfMoon-.008*trough-.027*curve+.012*bell(ox/.215,(y+.204)/.21));
  light+=area*(.34*deep+.38*halfMoon-.069*curve-.056*trough);
  const tired=bell((ox-.051)/.161,(oy+.10-.19*ox-1.86*ox*ox)/.017);
  dz-=.0036*area*tired;
  light-=.14*area*tired;
  const canthus=bell((a-.51)/.114,(y+.035-.03*s)/.084);
  const cheek=bell((a-.423-.237*(y+.391))/.186,(y+.394)/.202);
  dz+=.026*cheek+.008*canthus*ramp(.035,-.014,y);
  // Blend the orbital arch into the temple while keeping the brow bone.
  const brow=ramp(.14,.252,y)*ramp(.65,.46,y);
  dz+=brow*(.021*bell((a-.404)/.235,(y-.203-.085*s)/.14)
          -.013*bell((a-.256)/.18,(y-.288-.133*a)/.084));
  light-=brow*.117*bell((a-.309)/.235,(y-.256-.096*a)/.078);
 }
 if(y<.162&&a<.346){
  // A narrower alar base, paired domes, and a small return below the
  // nostril. Keep separation between the wing and cartilage of the tip.
  const weight=ramp(.346,.223,a)*ramp(.162,-.022,y)*ramp(-.572,-.448,y);
  const ala=bell((r-.158)/.094,(y+.356)/.081);
  const wing=bell((r-.191+.22*(y+.351))/.028,(y+.35)/.065);
  const vault=bell(r/.13,(y+.329)/.087);
  const naris=bell((r-.116)/.056,(y+.387-.113*(r-.115))/.029);
  const root=bell((r-.131)/.052,(y+.157)/.199);
  dx-=weight*(.011*s*ala+.004*s*root);
  dy+=weight*(.003*ala-.013*vault+.006*Math.tanh((y+.388)*43)*naris);
  dz+=weight*(.007*ala-.009*wing-.009*root+.006*vault
    -.006*bell((r-.073)/.029,(y+.376)/.046));
  light-=weight*(.092*wing+.186*naris+.075*root);
 }
 if(y<-.287){
  const groove=r-.214+.456*(y+.369)+.044*bell((y+.737)/.192);
  const fold=bell(groove/.033,(y+.497)/.137);
  const cushion=bell((groove-.048)/.071,(y+.528)/.17);
  const rampM=ramp(-.287,-.447,y)*ramp(-1.202,-1.04,y);
  dz+=rampM*(.012*cushion-.006*fold+.01*bell((r-.242)/.106,(y+.584)/.206));
  light-=rampM*.092*fold;
  // Roll the upper margin forward on either side of the philtrum.
  // The lower lip has a much broader plane and a short return into
  // the shadow above the chin. The corners stay narrow and uninflated.
  const d=y+.634+.652*x*x-.018*x, span=ramp(.307,.14,r);
  const extent=bell(d/.14)*ramp(.423,.273,r);
  const roll=bell((d+.057+.011*bell(r/.072))/.049,r/.222);
  const ball=bell((r-.083)/.094,(d+.061)/.05);
  const cupid=bell((r-.074)/.054,(d-.058)/.032);
  const pillar=bell((r-.058+.092*(y+.5))/.031,(y+.499)/.092);
  const sulcus=bell(r/.188,(d+.144)/.057);
  const contact=bell(d/.014);
  dx+=.06*x*extent*ramp(.377,.188,x);
  dy+=span*bell(d/.131)*(.009*Math.tanh(d/.065)-.005*bell(r/.063)+.003*s)
      +.008*bell((r-.251)/.079,d/.072)
      -.0062*Math.tanh(d/.018)*bell(d/.064)*ramp(.295,.114,r);
  dz+=rampM*(span*(.007*cupid+.014*contact+.004*pillar+.012*roll+.008*ball
        -.012*sulcus+.011*bell((d+.031)/.027,r/.156)
        -.006*bell((d-.041)/.051,r/.14))
        -.003*bell((r-.262)/.04,d/.043)
        +.019*bell((r-.15)/.202,(y+.977)/.129));
  light+=span*(.048*roll-.132*sulcus-.09*bell(r/.038,(y+.525)/.056));
 }
 p[j]+=dx*cap;p[j+1]+=dy*cap;p[j+2]+=dz*cap;
 for(let k=0;k<3;k++)c[j+k]*=1+light*cap;
}
