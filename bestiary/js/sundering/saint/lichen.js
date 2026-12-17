// The Saint's encrustations are grown once in the same rest-space atlas as
// the age cast. R stores coverage, G is premultiplied mineral tone (dark
// cups through green thallus to pale tips), BA are .5 - .4 * grad(height).
import * as T from 'three';
const W=768,H=1152;
const {cos,sin,min,max,abs,floor,ceil,sqrt}=Math;
const sat=x=>max(0,min(x,1));
let cache;
function grow(){
 const h=new Float32Array(W*H),rgba=new Uint8Array(4*W*H);
 let seed=108947;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const signed=()=>rand()*2-1;
 // Foliose lobes taper back towards their point of attachment. A shared
 // distortion field breaks up even the smallest silhouetted rims.
 function stamp(x,y,a,r,b,z,v,cup=false){
  const f=cos(a),g=sin(a),d=max(r,b)*1.52+1;
  const lo=max(1,ceil(x-d)),hi=min(W-2,floor(x+d)),top=min(H-2,floor(y+d));
  const bend=.29*signed(),phase=rand()*6.28;
  for(let j=max(1,ceil(y-d));j<=top;j++) for(let i=lo;i<=hi;i++){
   const p=j*W+i,dx=i-x,dy=j-y;
   const u=(dx*f+dy*g)/r;
   if(abs(u)>1.39)continue;
   const t=((dy*f-dx*g)/b+bend*(u*u-.45))/(cup?1:.96+.28*u);
   const grain=signed();
   const e=sqrt(u*u+t*t)+.1*sin(6*t+phase)*sin(5*u-phase)+.06*sin(.73*i+.57*j)+.08*grain;
   const edge=(1-e)*min(b,r),o=sat(.45+edge);
   if(o<=0)continue;
   const rim=sat(1-abs(edge-.48)/1.18),pit=cup?sat((.76-e)*3.8):0;
   const height=z*(.62+.2*u+.32*rim+.13*grain+.12*sin(4*t+phase)-.34*pit);
   if(o*height<h[p])continue;
   const tint=v+.09*grain+.055*sin(.36*i-.24*j)+.21*rim+.05*u-.39*pit;
   const cover=max(rgba[p*4]/255,o);
   rgba[p*4]=Math.round(255*cover);
   rgba[p*4+1]=Math.round(255*cover*sat(tint));
   h[p]=o*height;
  }
 }
 function rosette(x,y,r,tone){
  const phase=rand()*6.28,n=floor(6+rand()*7);
  const z=.62+.053*r;
  for(let i=0;i<n;i++){
   if(rand()<.18)continue;
   const a=phase+6.283*(i+.28*signed())/n;
   const len=r*(.67+.5*rand()),w=max(1.25,len*(.15+.145*rand()));
   const tx=x+cos(a)*len*.53,ty=y+sin(a)*len*.53;
   const v=tone+.096*signed(),k=z*(1+.25*signed());
   stamp(tx,ty,a,.56*len,w,k,v);
   if(w>2.1 && rand()<.72){
    const dir=a+.62*signed();
    stamp(tx+.46*len*cos(dir),ty+.46*len*sin(dir),dir,.31*len,w*.75,k*1.17,v+.035);
   }
  }
  for(let j=0,m=rand()*r*.72;j<m;j++){
   const b=.91+rand()*min(2.45,r*.19);
   stamp(x+r*signed()*.42,y+r*signed()*.45,rand()*6.28,b,b*.89,z*1.64,tone-.043,true);
  }
 }
 // Seeds take hold along specific fault banks. Most satellites fail to
 // spread beyond a few grains. Spare the wet margins and expression folds.
 function bed(x,y,sx,sy,count,scale,tone){
  for(let i=0;i<count;i++){
   const a=rand()*6.283,l=sqrt(rand()),k=rand();
   const X=x+cos(a)*sx*l,Y=y+sin(a)*sy*l;
   const r=scale*(.3+.74*k*k)*(1-.5*l*l);
   const u=384+512*X,v=608+512*Y,c=tone+.135*signed();
   if(abs(X)<.52+r/512 && abs(Y-.056)<.112+r/512)continue;
   if(abs(X)<.307+r/512 && abs(Y+.646)<.104+r/512)continue;
   if(r>4.2)rosette(u,v,r,c);
   for(let j=0,m=4+rand()*16;j<m;j++){
    const b=.55+rand()**2*2.25;
    stamp(u+signed()*r*1.48,v+signed()*r*1.48,rand()*6.28,b,b*.72,.54+b*.34,c-.12,rand()<.35);
   }
  }
 }
 for(const bank of [
  [-.481,.583,.102,.158,59,23,.53],[-.395,.673,.105,.069,21,16,.46],
  [-.554,.401,.048,.144,28,16,.33],[-.429,.477,.104,.077,14,14,.49],
  [-.29,.804,.15,.06,20,18,.36],[-.167,.726,.047,.093,14,16,.49],
  [-.224,.538,.046,.046,7,12,.4],[-.112,.595,.034,.088,11,10,.36],
  [.508,.524,.074,.113,38,19,.47],[.446,.477,.086,.057,18,14,.38],
  [.548,.662,.071,.121,22,13,.32],[.304,.502,.056,.038,9,11,.51],
  [.446,.351,.049,.066,12,14,.5],[.177,.857,.15,.06,19,17,.37],
  [.493,-.3,.057,.107,36,17,.49],[.448,-.388,.071,.045,19,13,.44],
  [.364,-.278,.038,.068,13,11,.4],[.504,-.185,.048,.044,8,11,.38],
  [.31,-.471,.034,.05,7,11,.36],[.206,-.894,.05,.11,22,14,.52],
  [-.496,-.224,.065,.071,15,14,.43],[-.459,-.551,.071,.116,21,13,.41],
  [-.39,-.586,.065,.053,9,11,.32],[-.384,-.307,.041,.054,7,9,.49]
  ,[-.393,.531,.084,.14,23,18,.52],[.48,-.393,.072,.132,17,18,.49],
  [-.441,-.249,.05,.052,15,17,.51],[-.421,-.521,.06,.11,16,12,.49],
  [.212,.703,.049,.153,13,13,.49],[.346,.476,.077,.041,15,16,.57],
  [.213,-.823,.036,.09,8,14,.44],[-.269,.806,.092,.049,15,15,.6]
 ])bed(...bank);
 for(let p=0;p<h.length;p++){
  const i=p*4;
  rgba[i+2]=rgba[i+3]=128;
  if(!rgba[i])continue;
  rgba[i+2]=Math.round(255*sat(.5+.2*(h[p-1]-h[p+1])));
  rgba[i+3]=Math.round(255*sat(.5+.2*(h[p-W]-h[p+W])));
 }
 return rgba;
}
export function growthMap(){
 const map=new T.DataTexture(cache??=grow(),W,H,T.RGBAFormat);
 map.name='Saint • mineral colonies';
 map.magFilter=T.LinearFilter;
 map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;
 map.needsUpdate=true;
 return map;
}
