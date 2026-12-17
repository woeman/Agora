// Broad changes in the resting tissue. Keep the projected landmarks fixed
// so the fracture, mouth seam and eye sockets use their original coordinates.
const {abs,exp,min,max,tanh}=Math;
const hill=(u,v)=>exp(-u*u-v*v);
function ease(a,b,x){
 const t=min(1,max(0,(x-a)/(b-a)));
 return t*t*(3-2*t);
}

export function maturePlanes(mesh){
 const {position,color}=mesh.geometry.attributes;
 const p=position.array,c=color.array;
 for(let j=0;j<p.length;j+=3){
  const x=p[j],r=abs(x),h=-p[j+1],z=p[j+2];
  if(h<=.055||h>=1.184||z<=.342||r>=.714)continue;
  const s=tanh(x*13);
  const seam=h-.634-.629*x*x+.018*x;
  const protect=ease(.284,.226,r)*ease(.095,.024,abs(seam));
  const face=(1-protect)*ease(.342,.658,z)*ease(.714,.531,r)*ease(.055,.119,h)*ease(1.184,1.051,h);
  let relief=0,shade=0;
  if(h<.77&&r>.135){
   // The medial cheek loses support beneath the orbital rim. Preserve
   // the short ledge of bone farther out before hollowing the side plane.
   const band=ease(.135,.222,r)*ease(.77,.65,h);
   const tear=hill((r-.273)/.115,(h-.159-.48*(r-.265)-.008*s)/.078);
   const socket=hill((r-.356)/.156,(h-.129+.149*(r-.35))/.075);
   const crest=hill((r-.493)/.136,(h-.215+.304*(r-.49)-.007*s)/.095);
   const malar=hill((r-.355)/.167,(h-.295+.35*(r-.35))/.167);
   const hollow=hill((r-.468+.326*(h-.44))/.139,(h-.444-.014*s)/.196);
   relief+=band*(.017*crest-.013*socket-.014*tear-.021*malar-.035*hollow);
   shade-=band*(.055*tear+.049*socket+.062*hollow);
  }
  if(h>.277){
   // The descending cheek gathers outside the fixed edge of the
   // upper lip. The two sides sit at slightly different heights.
   const band=ease(.277,.422,h)*ease(.161,.222,r);
   const d=h-.353;
   const line=.203+.555*d-.601*d*d+.003*s;
   const bank=hill((r-line-.056)/.067,(h-.514-.012*s)/.148);
   const lower=hill((r-.365+.15*(h-.643))/.095,(h-.637-.014*s)/.128);
   const plane=hill((r-line+.033)/.063,(h-.503)/.135);
   const crease=hill((r-line)/.032,(h-.488-.008*s)/.156);
   relief+=band*((.024+.003*s)*bank+.017*lower-.006*plane-.005*crease);
   shade-=band*(.063*crease+.031*plane);
   shade-=band*.043*plane;
  }
  if(h>.452){
   // A little less bulk above the mouth, with a separate soft pad
   // below each corner. Hold the actual contact and the cupid's bow.
   const lip=ease(.453,.513,h);
   const upper=hill((r-.135)/.111,(h-.532-.129*r)/.072);
   const corner=hill((r-.276)/.063,(h-.709+.009*s)/.071);
   relief-=lip*.009*upper+.009*corner*ease(.235,.301,r);
   shade-=.044*corner;

   // Jaw volume settles outside the mental crease. The small hollow
   // in front of it keeps the chin distinct when the jaw tightens.
   const jaw=ease(.591,.701,h);
   const line=.302-2.07*(h-.781)*(h-.781)+.004*s;
   const pad=hill((r-line-.071)/.092,(h-.821+.011*s)/.14);
   const notch=hill((r-line+.042)/.079,(h-.854)/.109);
   const chin=hill((x+.007)/.181,(h-.972+.397*r*r)/.126);
   const shelf=hill((x-.009)/.179,(h-.823+.211*r*r)/.057);
   relief+=jaw*((.022-.002*s)*pad-.016*notch+.011*chin-.012*shelf);
   shade-=jaw*(.051*notch+.042*shelf);
  }
  p[j+2]+=face*relief;
  const occlusion=1+face*shade;
  c[j]*=occlusion;c[j+1]*=occlusion;c[j+2]*=occlusion;
 }
}
