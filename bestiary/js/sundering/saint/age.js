// Anatomical folds in the sculptor's local coordinates. Each stroke
// describes the valley where two planes meet. Tissue displaced by a
// valley gathers mostly on one side of it. Neither side is a flat line.
import * as T from 'three';
const {sin,cos,exp,abs,floor,ceil,min,max,sqrt,tanh}=Math;
const W=768,H=1152,D=512,cy=608,cx=W/2;
const bell=(x,y=0)=>exp(-x*x-y*y);
const clamp=x=>min(1,max(0,x));
function ease(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
let cache;
function cast(){
 const h=new Float32Array(W*H),occlusion=new Float32Array(W*H);
 let seed=10433;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 // Cubic interpolation along the dominant axis keeps every texel
 // covered just once. Depth, width and curvature vary independently.
 function trace(vertical,width,depth,bank,points,scarcity=0){
  const path=points.map(([x,y])=>vertical?[cy+D*y,cx+D*x]:[cx+D*x,cy+D*y]);
  if(path[0][0]>path.at(-1)[0])path.reverse();
  const L=path.length,phase=rnd()*62,from=path[0][0],to=path[L-1][0];
  const deriv=(i)=>{
    const a=path[max(0,i-1)],b=path[min(L-1,i+1)];
    return (b[1]-a[1])/(b[0]-a[0]);
  };
  let last=0;
  for(let j=0;j<L-1;j++){
   const [p,v]=path[j],[q,u]=path[j+1],span=q-p;
   const m=span*deriv(j),n=span*deriv(j+1);
   for(let i=ceil(p);i<q;i++){
    const k=(i-p)/span,t=(i-from)/(to-from);
    const curve=v+(u-v)*k*k*(3-2*k)+m*k*(1-k)*(1-k)-n*k*k*(1-k);
    const slope=(6*k*(1-k)*(u-v)+m*(1-4*k+3*k*k)+n*(3*k*k-2*k))/span;
    const w=sin(i*.071+phase)+.48*sin(.173*i-phase)+.21*sin(i*.463+phase);
    last=.77*last+.23*(rnd()-.5);
    const centre=curve+min(1.96,.29*width*D)*(w+1.23*last);
    const taper=ease(0,.17,t)*ease(1,.815,t);
    const r=max(.84,width*D*sqrt(1+slope*slope)*(.73+.25*taper+.122*sin(.145*i+phase)+.23*last));
    const gap=ease(.16,.85,.5+.44*sin(phase*2+i*.089)+.27*sin(.175*i+phase));
    const z=.846*depth*taper*(1-scarcity*gap)*(.943+.173*sin(i*.047+2*phase)+.56*last);
    const side=bank<0?-1:1;
    for(let a=ceil(centre-5.5*r);a<=centre+5.5*r;a++){
     const b=vertical?a+W*i:i+W*a;
     const d=(a-centre)/r*side;
     const trough=bell(d*1.28),roll=bell((d-1.65)*.56);
     const low=bell((d+1.41)*.93);
     h[b]+=z*(abs(bank)*roll+.18*low-trough);
     occlusion[b]+=z*(.65*trough+.35*bell(d*.59))*(.51+.49*min(1,.0054/width));
    }
   }
  }
 }
 const across=(w,d,b,p,a)=>trace(false,w,d,b,p,a);
 const along=(w,d,b,p,a)=>trace(true,w,d,b,p,a);
 // The horizontal folds split and change level above the inner
 // brow. Leave the far right temple and the centre of the vault quiet.
 across(.015,.008,.76,[[-.488,.328],[-.37,.375],[-.302,.39],[-.21,.376],[-.147,.385],[-.063,.413],[.011,.414],[.099,.389],[.196,.394],[.311,.425],[.422,.43],[.512,.398]],.23);
 across(.004,.0028,.51,[[-.445,.346],[-.334,.394],[-.26,.4],[-.19,.391],[-.106,.41]],.54);
 across(.006,.0032,.48,[[.075,.375],[.173,.368],[.267,.39],[.369,.423]],.33);
 across(.0105,.0068,.81,[[-.502,.467],[-.376,.478],[-.29,.481],[-.2,.494],[-.091,.53],[.021,.517],[.116,.526],[.199,.545],[.317,.552],[.457,.512]],.24);
 across(.004,.0032,.55,[[-.448,.431],[-.37,.459],[-.272,.46],[-.183,.481],[-.132,.496]],.37);
 across(.0042,.0024,.46,[[.063,.506],[.128,.503],[.237,.528],[.34,.536]],.45);
 across(.0088,.0038,.65,[[-.374,.583],[-.26,.589],[-.139,.63],[-.007,.633],[.143,.649],[.308,.642]],.59);
 across(.0035,.002,.47,[[-.321,.561],[-.24,.575],[-.18,.604],[-.076,.617]],.61);
 across(.005,.0027,.53,[[-.294,.715],[-.192,.708],[-.114,.731],[-.03,.734],[.1,.735],[.265,.722]],.53);
 // Glabella and the short transverse compression at the nasal root.
 along(.012,.0067, .78,[[-.134,.185],[-.086,.231],[-.052,.281],[-.054,.341],[-.044,.396]],.09);
 along(.010,.0065,-.68,[[.127,.179],[.096,.231],[.082,.269],[.076,.325],[.046,.39]],.13);
 along(.0055,.0034,.47,[[-.061,.186],[-.024,.231],[-.012,.289],[-.014,.335],[.002,.369]],.26);
 along(.0065,.0046, .74,[[-.205,.228],[-.15,.282],[-.141,.327],[-.104,.398]],.47);
 along(.0053,.004,-.82,[[.189,.224],[.161,.252],[.132,.319],[.123,.368]],.32);
 across(.007,.0048,.55,[[-.121,.109],[-.068,.137],[-.012,.143],[.05,.136],[.112,.115]],.12);
 across(.004,.0028,.5,[[-.091,.094],[-.042,.11],[.033,.112],[.098,.084]],.19);
 across(.004,.0022,.65,[[-.066,.07],[-.026,.081],[.025,.078],[.061,.069]],.37);
 for(const s of [-1,1]){
  // The sockets are set at unequal heights. Keep those offsets in
  // the eyelid folds, including in the very first, sleeping pose.
  const rise=s<0?-.01:.011;
  const hand=(arr,eye=false)=>arr.map(([x,y])=>[s*(x+.004*sin(11*y+7*x+s*1.1)),y+(eye?rise:.004*s)+.004*sin(21*x+11*y+1.6*s)]);
  const arc=(w,d,b,p,a=.24)=>across(w,d,b,hand(p,true),a);
  const vert=(w,d,b,p,a=.24)=>along(w,d,b*s,hand(p),a);
  arc(.008,.0063, .59,[[.153,.122],[.21,.148],[.288,.186],[.382,.186],[.463,.158],[.536,.111]],.12);
  arc(.004,.0031, .73,[[.196,.121],[.27,.158],[.357,.17],[.42,.153],[.476,.13]],.39);
  arc(.0056,.0031,-.41,[[.14,.207],[.21,.23],[.296,.263],[.373,.268],[.485,.245]],.63);
  // Eyelid pouch, tear trough and discontinuous fan of compression.
  arc(.008,.0071,-.64,[[.167,.012],[.218,-.044],[.301,-.081],[.369,-.078],[.45,-.048],[.509,.017]],.15);
  arc(.0052,.0032,.66,[[.193,-.03],[.277,-.067],[.353,-.06],[.439,-.022],[.504,.026]],.42);
  arc(.0067,.0043,-.61,[[.187,-.013],[.226,-.088],[.286,-.131],[.348,-.14],[.445,-.092]],.17);
  arc(.0037,.0025,-.68,[[.224,-.053],[.268,-.091],[.33,-.115],[.399,-.103]],.45);
  arc(.004,.0026,-.75,[[.218,-.103],[.291,-.155],[.328,-.162],[.398,-.141]],.37);
  arc(.0046,.0031,-.6,[[.238,-.081],[.318,-.147],[.397,-.196]],.49);
  arc(.0047,.0034, .49,[[.345,-.063],[.409,-.039],[.492,.005],[.585,.02]],.36);
  arc(.0055,.0042,.57,[[.439,.056],[.495,.062],[.551,.091],[.623,.153]],.25);
  arc(.004,.0033,.42,[[.466,.071],[.531,.069],[.586,.078],[.649,.112]],.37);
  arc(.0066,.0046,.52,[[.463,.051],[.517,.044],[.564,.054],[.641,.039]],.12);
  arc(.0048,.0037,.47,[[.477,.052],[.528,.021],[.581,.002],[.636,-.034]],.28);
  arc(.004,.0025,.63,[[.452,.014],[.505,.003],[.574,-.046]],.46);
  arc(.004,.0028,.52,[[.469,.019],[.515,-.02],[.536,-.051],[.59,-.069]],.31);
  // The fold runs down from the ala, departing from the corner of
  // the lips at mid-cheek. It is broken where the jaw folds in.
  vert(.020,.0107,.76,[[.188,-.30],[.201,-.356],[.234,-.416],[.268,-.486],[.29,-.55],[.309,-.609],[.32,-.683]],.08);
  vert(.0046,.0037,.59,[[.243,-.395],[.269,-.456],[.309,-.548],[.323,-.625]],.38);
  vert(.009,.008,.73,[[.188,-.198],[.192,-.263],[.2,-.305],[.192,-.359],[.156,-.391]],.2);
  vert(.0121,.0086,.67,[[.278,-.638],[.289,-.705],[.304,-.773],[.291,-.84],[.257,-.942]],.18);
  vert(.0042,.0036,.61,[[.28,-.722],[.287,-.772],[.264,-.827],[.245,-.847]],.23);
  vert(.0068,.0039,.65,[[.372,-.63],[.354,-.711],[.34,-.787],[.315,-.82]],.41);
  vert(.0053,.0039,.58,[[.48,-.346],[.427,-.425],[.407,-.511],[.395,-.614]],.61);
  vert(.0034,.0029,.72,[[.456,-.492],[.418,-.567],[.411,-.624],[.375,-.719]],.61);
  vert(.0036,.0032,.54,[[.514,-.28],[.48,-.354],[.474,-.432],[.44,-.526]],.53);
  // Fine, irregular fan above the upper lip. Separate strokes beneath
  // the lower lip run out over the two soft lobes of the chin.
  for(let i=0;i<11;i++){
   const x=.013+.0206*i+.01*(rnd()-.5),b=-.623-.53*x*x-.013*rnd();
   const len=(.061+.131*rnd())*(1-.89*x);
   vert(.0025+.0026*rnd(),.00235+.00325*rnd(),.59,[[x,b],[x*.957,b+.24*len],[x*.888+.009*rnd(),b+.56*len],[x*.771,b+len]],.42);
  }
  for(let i=0;i<9;i++){
   const x=.008+.0267*i+.013*rnd(),u=-.662-.038*rnd(),l=.072+.104*rnd();
   vert(.003+.0029*rnd(),.0021+.0023*rnd(),.65,[[x,u],[x*1.06,u-.058],[x*1.21+.017*rnd(),u-l]],.47);
  }
  vert(.0047,.0024,.57,[[.042,-.79],[.054,-.867],[.092,-.935],[.161,-1.022]],.41);
  vert(.0069,.0038,.61,[[.179,-.73],[.224,-.778],[.238,-.838],[.276,-.907]],.42);
 }
 across(.008,.005,-.58,[[-.214,-.801],[-.102,-.811],[.016,-.816],[.108,-.809],[.172,-.814]],.45);
 // Fine compressions split away from the heavier forms. Avoid putting
 // the same branches on opposite cheeks or running them through a lip.
 for(const side of [-1,1]){
  const yOff=side*.01;
  for(let i=0;i<32;i++){
   const a=.19+.219*rnd(),len=.034+.082*rnd(),high=rnd()<.48;
   const yy=(high?.155:-.094)+yOff+(rnd()-.45)*.079;
   const bow=(high?-1:1)*1.72;
   const slant=.35*(rnd()-.5);
   const line=(dt)=>[side*(a+dt),yy+bow*(a+dt-.331)**2+dt*slant+.005*(rnd()-.5)];
   across(.0018+.002*rnd(),.0011+.002*rnd(),.62,[line(0),line(len*.38),line(len*.68),line(len)],.5);
  }
  for(let i=0;i<58;i++){
   const a=.19+.29*rnd(),len=.018+.114*rnd(),height=-.12-.733*rnd();
   const slope=.55*rnd()-.161+.77*(height+.26);
   const line=dt=>[side*(a+dt*slope+.009*(rnd()-.5)),height-dt];
   along(.0017+.0019*rnd(),.00081+.0021*rnd(),.66*side,
    [line(0),line(.38*len),line(.78*len),line(len)],.38);
  }
  for(let i=0;i<35;i++){
   const a=.032+.387*rnd(),len=.049+.103*rnd();
   const yy=.349+rnd()*.42,slant=.036+.19*rnd()-.67*(a-.09);
   const line=dt=>[side*(a+dt),yy+slant*dt+.008*(rnd()-.5)];
   across(.0017+.0014*rnd(),.001+.00163*rnd(),.5,[line(0),line(len*.48),line(len)],.52);
  }
  for(let i=0;i<22;i++){
   const u=.007+rnd()*.211,b=-.632-.431*u*u+.017*side*u;
   const start=b+(rnd()<.45?.004:-.005),length=(rnd()<.59?1:-1)*(.024+.053*rnd());
   const path=t=>[side*(u+.008*(rnd()-.5)-.43*length*t*u),start+t*length];
   along(.0016+.002*rnd(),.0018+.0027*rnd(),.37*side,[path(0),path(.47),path(1)],.24);
  }
 }
 // During the last years the loose skin gathers into broken fans
 // below the lips and near the fixed corners of the eyes. Vary spacing
 // and direction along each side so the two banks never mirror.
 for(const s of [-1,1]){
  for(let i=0;i<46;i++){
   const x=.009+.298*rnd(),y=-.735-.147*rnd()-.048*x;
   const d= .042+.088*rnd(),lean=.032+1.11*x+.84*(rnd()-.5);
   const line=t=>[s*(x+lean*d*t+.008*(rnd()-.5)),y-t*d];
   along(.0024+.0022*rnd(),.00123+.00199*rnd(),.58*s,
     [line(0),line(.35),line(.67),line(1)],.41);
  }
  for(let i=0;i<29;i++){
   const r=.161+.291*rnd(),u=r-.349;
   const h=-.057-.069*rnd()+1.59*u*u+.009*s,d=.027+.085*rnd();
   const bank=t=>[s*(r+d*t),h+2.96*(u+t*d*.51)*t*d+.008*(rnd()-.5)];
   across(.0024+.0018*rnd(),.0017+.0032*rnd(),-.65,
      [bank(0),bank(.31),bank(.71),bank(1)],.33);
  }
 }
 // Sparse pale filaments on the superciliary ridge. Follow the grain
 // of the arch and let the short inner fibres stand more upright.
 // Bake late so their interrupted tips travel with the moving brow.
 const fibres=new Float32Array(W*H);
 for(const side of [-1,1]){
  for(let i=0;i<137;i++){
   const a=.128+.38*rnd();
   const top=.29-1.12*(a-.35)**2+.014*side+.007*sin(32*a+side);
   const density=sin(Math.PI*(a-.125)/.39);
   const x=side*a,y=top+(.021*rnd()+.017*rnd()+.034*rnd()-.037)*(.39+.61*density);
   const L=.023+.07*rnd();
   const theta=1.14-3.55*(a-.126)+.82*(rnd()-.5);
   const bend=.05+.63*rnd(),value=(.06+.94*rnd()**2)*(.63+.37*density);
   let xx=cx+x*D,yy=cy+y*D;
   const count=ceil(L*D*1.7);
   for(let k=1;k<count;k++){
    const t=k/count;
    xx+=side*cos(theta-t*bend+.073*sin(t*10))*.58;
    yy+=sin(theta-t*bend+.076*sin(9*t+2*a))*.58;
    const c=value*ease(0,.16,t)*ease(1,.62,t);
    const X=floor(xx),Y=floor(yy);
    for(let v=Y;v<=Y+1;v++)for(let u=X;u<=X+1;u++){
     const ink=c*bell((u-xx)*1.23,(v-yy)*1.23);
     const k=u+W*v;fibres[k]=max(fibres[k],ink);
    }
   }
  }
 }
 // R is the signed height or a pale raised fibre above .75.
 // G encodes local pocket occlusion. BA are
 // negative slopes in the coordinate system of the unposed carving.
 const rgba=new Uint8Array(W*H*4);
 for(let j=0;j<h.length;j++){
  const z=h[j],k=j*4;
  rgba[k]=Math.round(255*(fibres[j]>.014?.753+.247*fibres[j]:min(.75,clamp(.5+30*z))));
  rgba[k+1]=Math.round(255*clamp(78*occlusion[j]));
  if(z===0&&occlusion[j]===0){rgba[k+2]=rgba[k+3]=128;continue}
  const slope=(i)=>(h[j-i]-h[j+i])*(.5*D);
  rgba[k+2]=Math.round(255*clamp(.5+.424*slope(1)));
  rgba[k+3]=Math.round(255*clamp(.5+.424*slope(W)));
 }
 return {rgba,h};
}
export function foldMap(){
 const tile=new T.DataTexture((cache??=cast()).rgba,W,H,T.RGBAFormat);
 tile.name='The Last Witness • folded planes';
 tile.magFilter=T.LinearFilter;
 tile.minFilter=T.LinearMipmapLinearFilter;
 tile.generateMipmaps=true;tile.needsUpdate=true;
 return tile;
}

// The low-frequency component is real geometry. Keep sub-vertex falls
// for the fragment normals, which also carry the faint crows' feet.
export function carveFolds(mesh){
 const {h}=cache??=cast();
 const {position,color}=mesh.geometry.attributes;
 const p=position.array,c=color.array;
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2],a=abs(x);
  if(z<.3||a>.697||y< -1.085||y>.94)continue;
  const front=ease(.31,.619,z)*ease(.697,.57,a);
  const u=cx+Math.round(x*D),v=cy+Math.round(y*D);
  const k=u+W*v;
  const radial=(o)=>h[k-o]+h[k+o];
  const mean=(4*h[k]+2*(radial(3)+radial(3*W))+radial(3*W+3)+radial(3*W-3))/16;
  const hold=1-ease(.11,.168,a)*ease(.62,.487,a)*ease(.113,.039,abs(y-.056));
  const free=hold*(1-.94*bell(a/.312,(y+.634+.57*x*x)/.049));
  const tone=tanh(x*25);
  let dz=mean*.762*free,dy=0,shade=0;
  if(y>.085){
   const forehead=ease(.085,.224,y)*ease(.94,.74,y);
   const centre=bell(x/.151,(y-.31)/.166);
   const lateral=bell((a-.463)/.204,(y-.304-.029*tone)/.124);
   const bowl=bell((a-.532)/.205,(y-.57)/.214);
   const shelf=bell((a-.339)/.22,(y-.237-.026*tone+.497*(a-.39)**2)/.069);
   const crease=bell((a-.364)/.208,(y-.188-.019*tone+.66*(a-.345)**2)/.044);
   const recess=a-.073-.31*(y-.245)-.013*tone;
   const paired=bell(recess/.036,(y-.301-.017*tone)/.123);
   const knot=bell((recess-.063)/.063,(y-.294)/.102);
   const stress=bell((x+.006)/.052,(y-.251)/.104);
   const mound=bell((a-.264)/.179,(y-.385-.114*a)/.102);
   dz+=forehead*(-.024*bowl+.022*lateral+.013*centre-.0125*paired+.018*knot
        -.011*mound+.006*stress+.014*shelf);
   dz-=.0085*crease*ease(.093,.156,y);
   const eyeCap=bell((a-.342)/.135,(y-.129+.85*(a-.348)**2-.012*tone)/.044);
   dz+=.016*eyeCap*ease(.091,.136,y);
   shade+=.093*eyeCap*ease(.091,.136,y);
   dy-=forehead*(.031*lateral+.009*shelf-.007*knot);
   shade+=forehead*(-.109*paired-.091*bowl+.034*mound)-.088*crease*ease(.093,.156,y);
  }
  p[i+1]+=dy*front;p[i+2]+=dz*front;
  const ao=1+front*shade;
  for(let b=0;b<3;b++)c[i+b]*=ao;
 }
}
