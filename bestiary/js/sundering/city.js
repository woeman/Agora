import * as T from 'three';
// Chipped limestone and tracery use the same sculptor's profiles as the
// sunken necropolis. The street plan is unique to the processional gate.
// All districts share one tiling relief. Red stores absorption, green
// stores pools of fine grey salt, and BA are central differences of height.
// UVs come from a projection onto the nearest local plane of the stone.
function carbonate(T,quality){
 const n=quality?256:128,mask=n-1,area=n*n;
 let s=816218;
 const rand=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
 const value=new Float32Array(area),ridge=new Float32Array(area);
 const smooth=a=>a*a*(3-2*a);
 for(let step=n>>2;step>=1;step>>=1){
  const count=n/step,d=count-1,weight=Math.pow(step/n,.39);
  const field=Float32Array.from({length:count*count},()=>rand()-.5);
  for(let y=0,i=0;y<n;y++){
   const row=(y/step)|0,a=row*count,b=((row+1)&d)*count,fy=smooth(y/step-row);
   for(let x=0;x<n;x++,i++){
    const j=(x/step)|0,k=(j+1)&d,fx=smooth(x/step-j);
    const l=field[a+j]+(field[a+k]-field[a+j])*fx;
    const h=field[b+j]+(field[b+k]-field[b+j])*fx;
    const f=l+(h-l)*fy;
    value[i]+=f*weight;ridge[i]+=(.27-Math.abs(f))*(step<8?.29:.15);
   }
  }
 }
 // Shell pits occur in colonies. A pale rim remains when the shell is gone.
 for(let j=0;j<area*.021;j++){
  const x=rand()*n,y=rand()*n,si=(y|0)*n+(x|0);
  if(value[si]<-.07&&rand()<.8)continue;
  const r=.58+2.62*rand()**3,h=.24+.71*rand();
  for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++){
   const dx=(x|0)+u-x,dy=(y|0)+v-y;
   const t=(dx*dx+.71*dy*dy)/(r*r);
   if(t>1.3)continue;
   const i=(((y|0)+v)&mask)*n+(((x|0)+u)&mask);
   const pit=t>.56?.16*(1.3-t):-.58*(1-t/.56);
   ridge[i]+=pit*h;
  }
 }
 const pixels=new Uint8Array(4*area),height=new Float32Array(area);
 const sat=a=>Math.max(0,Math.min(1,a));
 for(let i=0;i<area;i++){
  const salt=smooth(sat(.46+value[i]*1.55+ridge[i])),cavity=sat(-ridge[i]*3.2-.12);
  pixels[i*4]=255*sat(.5+.66*value[i]+.76*ridge[i]-.4*cavity);
  pixels[i*4+1]=255*salt;
  height[i]=.34*value[i]+.48*ridge[i]+.07*salt-.15*cavity;
 }
 for(let i=0;i<area;i++){
  const q=i*4,x=i&mask,y=i-x;
  pixels[q+2]=255*sat(.5+1.41*(height[y+((x-1)&mask)]-height[y+((x+1)&mask)]));
  pixels[q+3]=255*sat(.5+1.41*(height[(i-n)&(area-1)]-height[(i+n)&(area-1)]));
 }
 const tex=new T.DataTexture(pixels,n,n);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 tex.name='Hadal limestone';return tex;
}


export function createCity(scene,q=1){
 const quality=q|0,seed=173,variant=0;
 const {cos,sin,PI,sqrt,abs,min,max,atan2,hypot}=Math,TAU=PI*2;
 let state=seed+31407+variant*837;
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 const between=(a,b)=>a+rand()*(b-a);
 const stone=0x3b4544, ash=0x61635c, silt=0x47504b, dark=0x1c2627, bronze=0x8d7751;
 const ink=0x070c0d, slate=0x28332f, salt=0x66695e, lead=0x282f2c, veil=0x686b61;
 const cache=new Map(),rgb=hex=>{if(!cache.has(hex))cache.set(hex,new T.Color(hex));return cache.get(hex)};

 const wallMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.914,metalness:.032});
 const ember={value:0},dusk={value:0};
 const mat={xyz:[],rgb:[],ix:[]},glass={xyz:[],rgb:[],ix:[],uv:[]};
 const lamps=[],seeds=[];
 function frame(x,y,z,a=0,k=1){
  const c=cos(a)*k,s=sin(a)*k;
  return (u,v,w)=>[x+c*u+s*w,y+k*v,z+c*w-s*u]
 }
 function sub(F,x,y,z,a=0,k=1){
  const c=cos(a)*k,s=sin(a)*k;
  return (u,v,w)=>F(x+c*u+s*w,y+k*v,z+c*w-s*u);
 }
 function face(col,f,a,b,c,d){
  const C=rgb(col),k=mat.xyz.length/3,r=C.r*f,g=C.g*f,l=C.b*f;
  const V=p=>{
   mat.xyz.push(...p);
   // Below the street level the stone retains very little bounce light.
   const t=min(1,max(.052,1+p[1]*.089));
   mat.rgb.push(r*t,g*t,l*t);
  };
  V(a);V(b);V(c);mat.ix.push(k,k+1,k+2);
  if(d){V(d);mat.ix.push(k,k+2,k+3)}
 }
 // A separate stream for stone damage keeps the skyline coherent when
 // the amount of close-up ornament changes between graphics settings.
 let damageState=seed+76281;
 const fault=()=>((damageState=Math.imul(damageState,22695477)+1>>>0)/4294967296);
 // A spalled, hand-dressed block. The eight arrises are cut individually.
 // The battered cap is clipped at the acute corner and recessed at the back.
 function ashlar(F,x,y,z,w,h,d,col,scale=1,drift=0,tint=1){
  const p=[],q=[],a=w*.5,b=d*.5;
  const setback=min(.11,a*.48,b*.51,h*.49);
  const wear=min(.046,.09*h),lip=min(.012,.064*h);
  for(let i=0;i<4;i++){
   const X=i===1||i===2?1:-1,Z=i<2?-1:1;
   const u=setback*(.13+.92*fault()),v=setback*(.17+.95*fault());
   const r=wear*(fault()-.49);
   const point=(dx,dz,top)=>{
    const k=top?scale:1,y1=top?h-lip+r:lip;
    return F(x+(a-dx)*X*k+(top?drift:0),y+y1,z+(b-dz)*Z*k);
   };
   for(let j=0;j<2;j++){
    const first=i%2===j;
    p.push(point(first?0:u,first?v:0,false));
    q.push(point(first?0:v,first?u:0,true));
   }
  }
  const top=F(x+drift,y+h+wear*.46,z);
  for(let j=0;j<8;j++){
   const i=(j+1)%8;
   face(col,tint*(j%2?.88+.13*fault():.64+.43*fault()),p[j],p[i],q[i],q[j]);
   face(col,tint*(1.04+.19*fault()),q[i],q[j],top);
  }
 }
 // Shards of broken stone and encrusted fragments rest in protected pockets.
 function spall(F,x,y,z,r,amount=5){
  for(let i=0;i<amount;i++){
   const a=TAU*fault(),k=r*fault(),u=x+k*cos(a),v=z+k*.43*sin(a);
   const s=r*(.071+.37*(1.-i/amount))*(.47+fault());
   const h=s*(.15+.64*fault()),K=sub(F,u,y-.018,v,a,s);
   const p=K(-.91,0,-.38),q=K(.41,-.1,-.62),t=K(.85,.18,.38),m=K(-.55,.18,.663),n=K(.021,h/s+.09,0);
   const dye=i%3===1?ash:stone;
   face(dye,.69,p,q,n);face(dye,.79,q,t,n);face(dye,.93,t,m,n);face(dye,.71,m,p,n);
  }
 }
 // Bent corner standards left standing when crockets or pinnacles snap off.
 function pinnacle(F,x,y,z,w,h,broken=false){
  const drift=(fault()-.5)*w*.33,N=sub(F,x,y,z,fault()*.47);
  const rise=h*(broken?.43+.34*fault():1);
  const m=quality&&w>.36?6:4;
  let prev;
  const levels=quality&&w>.36?[[0,.49],[.109,.52],[.167,.385],[.218,.474],[.703,broken?.334:.163],[1,broken?.299:.019]]:[[0,.5],[.21,.398],[1,broken?.24:.02]];
  for(const [f,r] of levels){
   const next=[];
   for(let i=0;i<m;i++){
    const a=i*TAU/m,k=1+.15*(fault()-.5),rad=w*r*k;
    const damage=broken&&f===1?(fault()-.43)*.4:0;
    next.push(N(f*drift+rad*cos(a),rise*(f+damage),rad*sin(a)));
   }
   if(prev)for(let j=0;j<m;j++){
    const a=(j+1)%m;
    face(f===.218?ash:stone,.76+.24*fault(),prev[j],prev[a],next[a],next[j]);
   }
   prev=next;
  }
  if(broken){
   const cap=N(drift,rise*.92,0);
   for(let j=0;j<m;j++)face(silt,.88,prev[j],prev[(j+1)%m],cap);
  }
 }
 function spire(F,height,major){
  // Ribbed octagonal flèche, with a sagging collar of slate and patches
  // of exposed structural stone. Crown ribs kick out at the springing.
  const count=major?12:8,tip=(fault()-.5)*.38;
  const levels=major?[[0,1.08],[.053,.863],[.109,.808],[.156,.721],[.489,.47],[.722,.248],[1,.018]]:[[0,.989],[.143,.758],[.529,.417],[1,.009]];
  const edge=Array.from({length:count},()=>.92+fault()*.128);
  const rail=(i,h,r,ox=0,oy=0)=>{
   const a=(i+.5)*TAU/count+ox;
   return F((r*edge[i])*cos(a)+h*tip,2.041+h*height+oy,r*edge[i]*sin(a));
  };
  let base;
  for(const [h,r] of levels){
   const band=[];
   for(let i=0;i<count;i++)band.push(rail(i,h,r));
   if(base)for(let i=0;i<count;i++){
    const j=(i+1)%count;
    if(fault()>.031||h<.135){
     face((i+1)%4?lead:slate,.78+.19*fault(),base[i],base[j],band[j],band[i]);
    }
   }
   base=band;
  }
  if(major){
   for(let i=0;i<count;i+=2){
    let last;
    for(const [h,r] of levels){
     const crown=rail(i,h,r+.032),left=rail(i,h,r,-.053),right=rail(i,h,r,.053);
     if(last){
      face(stone,.79,last[0],last[1],crown,left);
      face(silt,.91,last[1],last[2],right,crown);
     }
     last=[left,crown,right];
    }
    // Carved, crocket-like projections follow the outward ribs.
    if(quality>1)for(let k=1;k<=7;k++){
     const h=.226+.074*k,r=.838*(1-h)+.031;
     if(fault()<.28)continue;
     face(ash,.75,rail(i,h-.021,r+.011),rail(i,h,r,-.051),rail(i,h+.017,r+.066),rail(i,h,r,.043));
    }
   }
   for(let j=0;j<4;j++){
    const G=sub(F,0,0,0,PI*j*.5);
    const crown=.49+.35*fault();
    block(G,0,2.076,.799,.549,.593,.254,stone,.95);
    lancet(G,0,2.128,.938,.304,.436);
    arch(G,0,2.358,.918,.195,.242,.069,.112,silt,4);
    for(const d of [-1,1]){
     const p=G(d*.33,2.592,.973),b=G(0,2.592+crown,.717),a=G(0,2.579,.962);
     face(slate,.94,p,b,a);
     face(silt,.67,p,b,G(d*.371,2.592,.939));
     if(quality)neck(G,d*.217,2.119,.946,.053,.036,.461,ash,5,.86);
    }
   }
  }
 }

 // Frustum, allowing a small displaced crown on stones thrown out of plumb.
 function block(F,x,y,z,w,h,d,col=stone,taper=1,lean=0,fade=1){
  
  const a=w*.5,b=d*.5,a1=a*taper,b1=b*taper;
  const p0=F(x-a,y,z-b),p1=F(x+a,y,z-b),p2=F(x+a,y,z+b),p3=F(x-a,y,z+b);
  const r0=F(x-a1+lean,y+h,z-b1),r1=F(x+a1+lean,y+h,z-b1),r2=F(x+a1+lean,y+h,z+b1),r3=F(x-a1+lean,y+h,z+b1);
  face(col,fade,p3,p2,r2,r3);face(col,fade,p1,p0,r0,r1);
  face(col,fade*.96,p0,p3,r3,r0);face(col,fade*.96,p2,p1,r1,r2);
  face(col,fade*1.2,r3,r2,r1,r0);
  if(d>.2&&y<3)face(col,fade*.61,p0,p1,p2,p3);
 }
 // String courses, shaft flutes, and the flared carved feet of piers.
 function neck(F,x,y,z,r0,r1,h,col,n=7,fac=1){
  let a=F(x+r0,y,z),b=F(x+r1,y+h,z);
  for(let i=1;i<=n;i++){
   const si=sin(TAU*i/n),co=cos(TAU*i/n);
   const c=F(x+r0*co,y,z+r0*si),d=F(x+r1*co,y+h,z+r1*si);
   face(col,fac*(i%2?.93:1.06),c,a,b,d);a=c;b=d;
  }
 }

 function light(F,x,y,z,k){
   const a=F(x,y,z),scale=F(x+k,y,z);
   lamps.push(...a);seeds.push(fault()*6.28,(.78+.38*fault())*hypot(scale[0]-a[0],scale[2]-a[2]),fault());
 }
 function pendant(F,x,y,z,h,k=1){
  block(F,x,y-h,z,.011*k,h,.011*k,bronze);
  neck(F,x,y-h-.1*k,z,.101*k,.017*k,.1*k,bronze,6);
  neck(F,x,y-h-.25*k,z,.012*k,.101*k,.15*k,0x7c6240,6);
  if(rand()>.52)light(F,x,y-h-.136*k,z+.098*k,.85*k);
 }
 // Circular arcs meeting at a cusp, with a continuous stone intrados.
 function arch(F,x,y,z,r,h,t,d,col,n=6,broken=0){
  if(!quality)n=max(2,Math.round(n*.686));
  for(const side of [-1,1]){
   const vertex=(u,v,l)=>{
    const a=u*PI/3;
    return F(x+side*((2*r+v)*cos(a)-r),y+(2*h/sqrt(3)+v)*sin(a),z+l)
   };
   for(let i=0;i<n;i++){
    if(broken&&i>=n*(broken===side?.37:.64))continue;
    const gap=(.012+.023*fault())/n;
    const u=i/n+gap,v=(i+1)/n-gap,f=between(.584,1.139),a=d*(.44+.12*fault());
    const p=vertex(u,0,a),q=vertex(v,0,a),s=vertex(v,t,a),t0=vertex(u,t,a),
      b=vertex(u,0,-a),c=vertex(v,0,-a),e=vertex(v,t,-a),g=vertex(u,t,-a);
    face(col,f,p,q,s,t0);if(t>.083&&quality)face(col,f,c,b,g,e);
    face(col,f*.42,b,c,q,p);face(col,f*1.1,t0,s,e,g);
    // Dark returns on the exposed end of each voussoir.
    if(t>.083&&d>.13&&quality>1){
     face(col,f*.424,q,c,e,s);face(col,f*.427,b,p,t0,g);
     if(quality>1&&t>.109&&h>.42){
      const off=min(t*.15,d*.071);
      const a0=vertex(u,.017,a+.004),a1=vertex(v,.017,a+.004);
      const b0=vertex(u,.035,a+off),b1=vertex(v,.035,a+off);
      face(silt,.84,a0,a1,b1,b0);
      face(ash,.78,b0,b1,vertex(v,.059,a),vertex(u,.059,a));
     }
    }
    if(broken&&i<n*(broken===side?.37:.64)&&i+1>=n*(broken===side?.37:.64)){
     const M=vertex(v+.064,.57*t,.17*d);
     face(silt,.7,s,q,M);face(ash,.72,q,c,M);face(col,.61,c,e,M);face(lead,.63,e,s,M);
    }
   }
  }
 }
 function lancet(F,x,y,z,w,h,glazed=false){
  const arm=w*.5,rise=min(w*.96,h*.4),sill=y+h-rise;
  const l=F(x-arm,y,z),r=F(x+arm,y,z),a=F(x+arm,sill,z),b=F(x-arm,sill,z),o=F(x,sill+rise,z);
  const m=F(x+arm*.74,sill+rise*.61,z),n=F(x-arm*.74,sill+rise*.61,z);
  face(ink,1,l,r,a,b);face(ink,1,b,a,m,n);face(ink,1,n,m,o);
  if(fault()<(glazed?.87:.54)){
   // Glazed lancets break up the silhouette where the masonry is deep.
   // A warm gathering of light at each sill tints the window reveal.
   const seed=6.28*fault(),power=.277+1.13*fault()**1.46,v=glass.xyz.length/3;
   const A=x-.71*arm,B=x+.71*arm,wall=z+.032;
   for(const [u,a,g] of [[A,y+.032,.61],[B,y+.032,.61],[B,sill,.31],[A,sill,.31],[x,sill+.77*rise,.11]]){
     glass.xyz.push(...F(u,a,wall));glass.rgb.push(seed,g*power,.13+.73*fault());
     glass.uv.push((u-A)/(B-A),(a-y)/h);
   }
   glass.ix.push(v,v+1,v+2,v,v+2,v+3,v+2,v+3,v+4);
   if(fault()>.35)light(F,x,y+.178*h,z+.096,.781+.843*power);
  }
  if(glazed){
   const k=w*.09;
   face(ash,.58,F(x-k,y,z+.006),F(x+k,y,z+.006),F(x+k,sill+.24*rise,z+.006),F(x-k,sill+.24*rise,z+.006));
   if(rand()>.77)light(F,x+arm*.46,y+.14*h,z+.018,1.24);
  }
 }
 // Threads of anemone growth fixed to the undersides of the carved arches.
 function fringe(F,x,y,z,w,length,count){
  for(let j=0;j<count;j++){
   const xx=x+sin(j*2.41)*w,k=.4+.5*cos(j*5.2)**2;
   const col=j%3?0x525d34:0x879370,l=(.48+.48*sin(j*1.27))*length;
   const bend=.034+.098*cos(j*3.94);
   let a=F(xx,y,z),b=F(xx+.034*k,y,z);
   for(let i=1;i<=5;i++){
    const f=i/5,v=xx+bend*sin(f*5+j)*f+.056*f,ww=.052*k*(1-f*f)+.003;
    const c=F(v,y-f*l,z+.029*sin(j*3.16+f*3)),d=F(v+ww,y-f*l,z+.034*cos(j+f*1.28));
    face(col,1.-.75*f,a,b,d,c);a=c;b=d;
   }
  }
 }
 // A stone causeway, with an exposed section where the river broke the crown.
 function causeway(F,count,gap,broad,fall,tall=false){
  const w=.178*gap,h=.578*gap,depth=.24*gap,half=count*.5*gap;
  for(let i=0;i<=count;i++){
   const x=i*gap-half,cap=-h*.19;
   block(F,x,-34,0,w*1.39,34-h,depth*1.19,slate,.76);
   block(F,x,-h-.291,0,w*1.36,.241,depth*1.446,stone,1.13);
   block(F,x,-h-.041,0,w*1.59,.094,depth*1.697,ash,.925);
   if(i!==fall&&i!==fall+1)block(F,x,-h+.036,0,w*.68,h+cap,depth*.92,stone,.97);
   if(broad){
    for(const d of [-1,1]){
     block(F,x+d*w*.465,-h-5,depth*.542,w*.29,4.719,depth*.246,silt,.82);
     block(F,x+d*w*.465,-h-.306,depth*.542,w*.32,.064,depth*.336,ash);
    }
    block(F,x,-h-4.22,depth*.671,w*.363,4.221,depth*.456,stone,.73);
    block(F,x,-h-.02,depth*.671,w*.291,.348,depth*.41,ash,.36);
   }
   if(i>=count)continue;
   const c=x+.5*gap,r=.5*(gap-w*.93),broken=i===fall?(i%2?-1:1):0;
   arch(F,c,-h,0,r,h*.844,.133*gap,depth,stone,broad?7:4,broken);
   if(broad)arch(F,c,-h,.506*depth,r+.036*gap,h*.886,.025*gap,depth*.22,ash,7,broken);
   if(broken)continue;
   block(F,c,-.145*gap,0,gap,.111*gap,depth*1.11,silt);
   if(broad){
    for(let j=0;j<13;j++){
     const xx=x+(j+.5)*gap/13;
     block(F,xx,-.128*gap,depth*.544,.064*gap,.088*gap,depth*.074,j%3?silt:stone,.974,0,.82+.28*cos(j));
     if(quality&&j%2)block(F,xx,-.234*gap,depth*.47,.044*gap,.109*gap,depth*.234,ash,1.27);
    }
   }
   block(F,c,-.049*gap,0,gap,.049*gap,depth*1.31,ash);
   const n=broad?13:6;
   for(let j=0;j<n;j++){
    if(rand()<.18)continue;
    const v=x+gap*(j+.5)/n,top=between(.027,.079)*gap;
    const skew=between(-.043,.043);
    if(tall&&quality){
     ashlar(F,v,0,depth*.473,gap/n*.89,top,.139,stone,.923,skew);
     if(fault()>.51)spall(F,v,top,depth*.473,.137,3);
    }else block(F,v,0,depth*.473,gap/n*.87,top,.122,stone,.914,skew);
    if(rand()>.5)light(F,v,top+.058,depth*.46,1.051);
   }
   if(broad){
    for(let j=0;j<5;j++){
     const b=between(-.7,.7);
     if(rand()>.38)pendant(F,c+b*r,-h*(.139+.49*abs(b)),.641*depth,between(.19,1.21),between(.33,.79));
    }
    if(quality){
     fringe(F,c-r*.6,-h*.167,depth*.596,.18*gap,.5,12);
     fringe(F,c+r*.69,-h*.178,depth*.586,.14*gap,.868,11);
    }
    const p=between(.39,1.49);
    block(F,x,0,0,w*.72,p,depth*.66,silt,.8);
    block(F,x,p,0,w*.711,.068,depth*.69,ash);
    if(tall)pinnacle(F,x,p+.068,0,w*.611,.76+.844*fault(),fault()<.61);
    else block(F,x,p+.068,0,w*.6,.302,depth*.52,stone,.14);
   }
  }
 }
 function belfry(F,major,ruin){
  const sides=major?4:3,shell=major?stone:slate;
  const rows=major?4:2;
  block(F,0,-37,0,2.09,37,2.09,shell,.945,between(-.06,.06));
  block(F,0,-.41,0,2.08,.23,2.08,silt,1.11);
  block(F,0,-.157,0,2.29,.179,2.29,ash,.915);
  for(let j=0;j<sides;j++){
   const G=sub(F,0,0,0,j*PI*.5);
   // A narrow capital and shaft behind each recess make the dark lancets
   // remain legible against the silt, even when lit by a grazing key.
   for(let row=1;j!==2&&row<=rows;row++){
    const y=-row*2.23-.296;
    for(const sign of [-1,1]){
     const off=sign*.382;
     lancet(G,off,y,1.072,.56,1.718,major);
     if(major&&row===1){
      for(const sign of [-1,1]){
       block(G,off+sign*.293,-2.599,1.124,.045,1.372,.039,ash);
       arch(G,off+sign*.143,-1.454,1.109,.133,.273,.033,.072,ash,3);
      }
      arch(G,off,-1.259,1.075,.304,.502,.058,.092,ash,3);
      block(G,off,y-.052,1.1,.63,.071,.19,silt);
     }
    }
    if(row<rows)block(G,0,y-.274,1,2.02,.102,.294,silt);
   }
   const height=ruin?between(.37,1.97):between(1.962,2.032);
   block(G,-.869,-8.5,.869,.449,8.5,.449,stone,.793);
   block(G,-.87,0,.87,.331,height+.19,.331,shell,.768);
   if(major&&j!==2){
    // Broken piers expose the darker core of the wall. The lower ashlar
    // courses survive as irregular corbels on either side of each buttress.
    const rows=quality===3?9:6;
    for(let k=0;k<rows;k++){
     const m=(height+.18)/rows,r=.28-k*.008;
     ashlar(G,-.871,k*m,1.012,r,m,.173,k%3?stone:silt,.972,.008*(fault()-.5),.75+.29*fault());
    }
    if(ruin){
     spall(G,-.87,height+.192,.87,.33,6);
     for(let j=0;j<5;j++){
      const offset=.31*j-.63,h=.041+fault()*.42;
      ashlar(G,offset,0,.912,.274,h,.395,j%2?silt:stone,.72,(fault()-.5)*.19);
      if(j%2===1)spall(G,offset,h,.92,.161,4);
     }
    }
   }
   if(major&&j!==2){
    // Small bronze reliquaries on the carved outer cornice.
    for(let i=0;i<5;i++){
     const cx=(i-2)*.407;
     block(G,cx,-.693,1.041,.161,.423,.112,ash,1.162);
     block(G,cx,-.724,1.038,.165,.063,.148,silt,.89);
    }
    for(let i=0;i<4;i++){
     const x=.82-.129*i;
     block(G,x,-3,1.064,.099,2.948,.19,slate);
     block(G,x,-.158,1.111,.109,.147,.206,ash);
    }
    block(G,-.861,-6.769,1.093,.17,6.749,.326,ash,.828);
    block(G,-.856,-5.708,1.313,.27,3.404,.46,slate,.88);
    block(G,-.856,-2.304,1.313,.276,.32,.442,silt,.14,.013);
    block(G,0,0,.867,.166,height,.223,stone);
    for(const d of [-1,1])if(!ruin||rand()>.46){
     arch(G,d*.405,height*.721,.867,.354,height*.27,.103,.224,silt,4);
    }
   }else if(!ruin)arch(G,0,1.047,.863,.708,.881,.144,.206,stone,4);
   if(!ruin||rand()>.28){
    block(G,-.87,height+.18,.87,.32,.086,.32,ash);
    const spireHeight=between(.73,2.282);rand();
    pinnacle(G,-.87,height+.27,.87,.282,spireHeight,ruin||fault()<.11);
   }
  }
  if(!ruin){
   block(F,0,1.97,0,2.145,.119,2.145,silt);
   const y=between(2.1,5.41);
   spire(F,y+.36,major);
  }
 }

 function span(A,B,count,weight,fall=-4){
   // The old roads continue up the ridge, on a slight gradient.
   const dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2];
   const length=hypot(dx,dz),size=length/count/3.85;
   const ux=dx/length,uz=dz/length;
   const F=(x,y,z)=>[(B[0]+A[0])*.5+size*(ux*x-uz*z),
     (B[1]+A[1])*.5+size*(y+dy*x/length),(B[2]+A[2])*.5+size*(uz*x+ux*z)];
   causeway(F,count,3.85,weight>0,fall,weight===2);
   for(let j=0;j<count;j++){
     if(j===fall)continue;
     const x=(j-count*.5)*3.85;
     if(weight>0){
       const l=fault()>.18?1:.44;
       block(F,x+l*1.925,.225,.572,l*3.85,.064,.087,bronze);
       block(F,x+l*1.925,.281,.567,l*3.85,.025,.073,salt);
       for(let i=0;i<8*l;i++)block(F,x+.24+i*.479,-.03,.566,.058,.242,.074,stone);
       if(quality&&weight===2){
         // The upper galleries are open. Preserve the water and schools
         // visible through the lancet shapes instead of glazing the arches.
         for(const d of [.88,2.97]){
           arch(F,x+d,-.942,.61,.638,.422,.054,.086,ash,4);
           pendant(F,x+d,-.593,.611,between(.374,.864),.844);
         }
       }
     }
   }
 }
 // The upper promenade. Each spur between tall pointed arches contains
 // a second, much smaller passage, giving open silhouettes at distance.
 function viaduct(A,B,count,fall=-5,scale=1,taper=1){
   const dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],length=hypot(dx,dz);
   const L=length/count,U=dx/length,V=dz/length,k=L/4;
   const F=(x,y,z)=>[A[0]+k*(x*U-z*V),A[1]+x*k*dy/length+y*k*taper,A[2]+k*(x*V+z*U)];
   const St=0x67746b,Gr=0x898a72,Ve=0x6d6133,Och=0xc8ac6c;
   for(let j=0;j<=count;j++){
     const x=j*4,w=.28*scale;
     block(F,x,-43,0,w*1.9,40.62,.767,slate,.665);
     block(F,x,-2.38,0,w*1.267,2.242,.453,silt,.894);
     for(const d of [-1,1]){
       block(F,x+d*.118,-7.03,.249,.079,6.86,.161,stone,.663);
       block(F,x+d*.118,-2.44,.29,.095,.164,.172,ash,.77);
     }
     block(F,x,-2.507,.032,.54,.083,.672,St);
     block(F,x,-2.428,.023,.441,.057,.637,Gr);
     if(taper>.72){
       block(F,x,-.27,.29,.097,1.038,.099,St,.724);
       pinnacle(F,x,.75,.29,.135,.883+fault()*.53,j===0||j===fall);
       block(F,x,-.312,.286,.137,.09,.134,Gr,1.275);
       if(j%3===1)light(F,x,.81,.359,1.38);
     }
     if(j>=count)continue;
     const broken=j===fall?(j%2?1:-1):0;
     const c=x+2,depth=.36;
     arch(F,c,-2.38,0,1.818,2.12,.159,depth,stone,quality?9:6,broken);
     if(quality)arch(F,c,-2.38,.19,1.771,2.08,.053,.079,St,quality?8:5,broken);
     if(!broken){
       block(F,c,-.214,0,4.02,.174,.527,silt);
       block(F,c,-.062,0,4.01,.062,.59,Gr);
       block(F,c,-.18,.27,4.01,.026,.063,Ve);
       block(F,c,.176,.256,4.02,.024,.046,Och);
       block(F,c,.199,.258,4.01,.033,.039,ash);
       for(let l=0;l<12;l++){
         const X=x+l/3;
         if(fault()<.078)continue;
         const old=l%3===0;
         if(quality||old)block(F,X,-.025,.246,old?.065:.035,.245,.064,St);
         if(quality&&old)pinnacle(F,X,.22,.246,.112,.279*between(.63,1.34));
       }
       for(const d of [-1,1]){
         const root=c+d*1.807;
         for(let n=0;n<3;n++){
           const u=root-d*(n+.5)*.414;
           const drop=1.815-n*.533;
           block(F,u+d*.19,-drop,.089,.051,drop-.135,.189,silt);
           if(quality||n===0)arch(F,u,-.468,.104,.181,.296,.046,.138,St,3);
           if(n===0){
             block(F,u,-drop,.117,.046,1.365,.118,stone);
             light(F,u,-.43,.243,.77);
           }
         }
         if(quality&&taper>.65){
           fringe(F,c+d*1.572,-.219,.298,.259,1.61+(j%2)*.673,9);
           pendant(F,c+d*1.06,-.317,.278,.53,.47);
         }
       }
       if(A[1]>4.1||A[1]>1.8&&A[0]<0){
         // Rough crust follows the rail, with trailing kelp and rope.
         for(let b=0;b<7;b++){
           const u=x+.31+b*.561;
           const f=.47+.53*cos(u*3.37);
           if(f>.523||b===2){
             fringe(F,u,.176,.298,.182,.43+f*.49,quality?6:3);
             if(quality)spall(F,u,.226,.29,.216,7);
           }
         }
       }
       if(quality>1){
         // Stone voussoirs are dark on the soffit. Thin irregular gold
         // joints lead the eye up the span, breaking at a missed block.
         for(let l=0;l<18;l++){
           if(fault()<.25)continue;
           block(F,x+.11+l*.221,-.104,.272,.182,.058,.035,St,.842);
         }
       }
     }
   }
 }
 // The first span deliberately leaves open water below its crown. It is
 // approached along a slight incline toward the buttressed eastern nave.
 viaduct([-.02,7.68,-14.11],[2.79,8.43,-10.55],1,-1,.921,.895);
 viaduct([2.79,8.43,-10.55],[6.17,9.91,-8.36],2,-1,.91,.935);
 viaduct([-.025,5.46,-14.11],[2.79,6.48,-10.55],2,0,.91,.721);
 viaduct([2.79,6.48,-10.55],[6.17,7.94,-8.36],2,-1,.925,1.23);
 // The darker clerestory leans forwards over the cornice. It has no
 // masonry infill, so the far district shows between the paired lancets.
 viaduct([1.018,4.248,-10.71],[5.064,6.148,-6.27],3,-1,.928,1.09);
 viaduct([1.018,2.45,-10.71],[5.064,4.336,-6.27],3,1,.933,.985);
 viaduct([1.148,5.58,-13],[3.745,5.39,-10.46],2,-1,.791,.958);
 viaduct([-7.96,3.026,-8.86],[1.018,2.45,-10.71],3,1,.75,.82);
 viaduct([-6.96,3.424,-5.92],[-.28,2.533,-5.03],2,-1,.96,.892);
 viaduct([-.28,2.533,-5.03],[3.081,1.884,-5.24],2,-1,.984,1.127);
 viaduct([-2.67,.826,-1.27],[.71,.39,-3.68],2,-1,.919,1.127);
 viaduct([.71,.39,-3.68],[3.081,1.884,-5.24],2,0,.89,.844);
 viaduct([12.49,.824,-1.27],[14.74,2.41,-7.435],2,-1,.87,1.08);
 viaduct([-4.4,-1.54,-5.7],[12.64,-2.66,-11.31],5,3,.792,.969);
 viaduct([10.49,-5.61,2.71],[16.86,-4.68,3.685],5,2,.81,.968);
 // Needle tips and broken twin turrets at each crown. Vary the ratios of
 // height to breadth, keeping the light axis free and the slate court clear.
 function needle(x,y,z,k,aspect,rot,broken=false,large=false){
   const F=frame(x,y,z,rot,k);
   const G=(a,b,c)=>F(a,b*(b<0?max(aspect,1.34):aspect),c);
   belfry(G,large&&quality>0,broken);
   if(large&&quality){
      for(const d of [-1,1]){
        const H=sub(G,d*1.307,-1.74,.152,0,.5);
        block(H,0,-32,0,.721,33.553,.904,stone,.816);
        pinnacle(H,0,1.55,0,.839,3.87+fault()*.86,d<0&&broken);
        block(H,0,1.46,0,.801,.152,1.04,silt);
        lancet(H,0,-.59,.397,.516,1.753,true);
        neck(H,0,1.613,0,.459,.422,.093,bronze,8);
        arch(H,0,.722,.486,.288,.54,.074,.114,ash,5);
      }
   }
 }
 needle(-2.67,.783,-1.27,.467,1.57,.231,true);
 needle(12.49,.769,-1.27,.733,1.79,-.558,true);
 needle(-3.14,2.89,-5.46,.397,1.514,.38);
 needle(-.28,2.42,-5.03,.386,1.097,.197,true,true);
 needle(3.081,1.829,-5.24,.239,1.475,.1);
 needle(-.02,7.64,-14.11,.141,1.323,.451);
 needle(2.79,8.35,-10.55,.253,1.618,-.42,false,true);
 needle(6.17,9.83,-8.36,.313,1.55,-.51,false);
 needle(4.48,9.095,-9.458,.172,1.895,-.575);
 needle(1.018,4.186,-10.71,.159,1.045,.614);
 needle(5.064,6.066,-6.27,.342,1.939,-.315,false,true);
 needle(4.038,5.39,-7.18,.302,1.867,-.42,false,true);
 needle(14.74,2.385,-7.435,.694,1.846,-.426);
 needle(-3.7,4.39,-9.84,.44,1.531,-.341);
 needle(-2.29,2.369,-9.341,.29,1.691,.36);
 needle(-1.93,3.418,-20.036,.396,1.528,.296,false);
 needle(5.64,3.69,-18.329,.456,1.94,-.082,true);
 needle(7.91,6.3,-20.19,.452,2,-.142);
 
 
 needle(17.843,5.595,-12.745,.927,1.475,.421,true);
 span([-12.13,-3.14,-10.17],[11.22,-3.941,-26.731],6,0,3);
 span([-9.461,3.246,-14.79],[-1.93,3.418,-20.036],2,0,1);
 span([5.64,3.69,-18.329],[12.476,5.546,-21.347],3,0);
 // A few dimly visible towers between the arches of the court itself.
 for(const [x,y,z,w] of [[-1.77,-2.91,3.24,.319],[-5.19,-1.84,2.1,.64],[9.68,-2.71,1.84,.296],[11.92,-2.14,3.68,.61],[.166,-2.68,1.201,.392],[1.28,-2.488,-5.4,.427],[10.71,-3.82,4.92,.441],[2.08,-3.84,-6.75,.447]]){
   needle(x,y,z,w,1.08,.311,fault()<.32);
 }
 // Leaning turrets, staggered gables and pinpricks through the fog.
 let hazeSeed=44107;
 const R=()=>((hazeSeed=Math.imul(hazeSeed,1664525)+1013904223>>>0)/4294967296);
 for(let j=0;j<(q===0?51:98);j++){
   let x=-18+R()*51,z=-13-R()*31;
   const a=R()*1.67-.75,w=.47+1.49*R();
   const axis=Math.abs(x+.112*z+2.21);
   const fall=min(1,axis/10);
   let y=-5.1+R()*7.23+fall*6.94;
   if(x>-4&&x<5.2){y-=4.69;z-=10;}
   if(j%3===2){
     z=-13+17*R(); x= -7+22*R();
     y=-9+6*R();
     if(x>-2.45&&x<10.4&&z>-8.22)y=min(y,-2.24-3.27*w);
   }
   if(z< -14&&x>5.34&&x<13.81||x>1.76&&x<8.316&&z>-5.86&&z<2.567)continue;
   const F=frame(x,y,z,a,w);
   block(F,0,-44,0,1.04,44,1.17,j%2?slate:stone,.89,.014*R());
   block(F,0,-.29,0,1.01,.116,1.124,silt);
   for(const d of [-1,1]){
     block(F,d*.41,-4.14,.481,.126,4.39,.192,stone);
     if(j%3)pinnacle(F,d*.41,.241,.483,.156,.814+R()*.68);
     lancet(F,d*.17,-1.16,.537,.22,.78);
   }
   const h=R()*2.15+.71;
   if(j%5)pinnacle(F,0,0,0,.912,h,j%7===1);
   else block(F,0,0,0,.946,h*.45,1.096,lead,.13);
   if(j%3===2)light(F,.08,-.42,.61,1.246);
 }

 // Corroded limestone receives both the drifting light and a quiet teal
 // bounce from the iris of the sea. The old mortar is lost at distance.
 const crust=carbonate(T,q);
 wallMat.addEventListener('dispose',()=>crust.dispose());
 wallMat.customProgramCacheKey=()=>'gate-limestone-arcade-1';
 wallMat.onBeforeCompile=sh=>{
   sh.uniforms.carbonateRelief={value:crust};
   sh.vertexShader='varying vec3 ashlarP;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     ashlarP=position;
   `);
   sh.fragmentShader='varying vec3 ashlarP;\n'+sh.fragmentShader;
   sh.fragmentShader='uniform sampler2D carbonateRelief;\n'+sh.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 bedding=normalize(normal*mat3(viewMatrix));
    bool ledge=abs(bedding.y)>.65;
    vec3 tangentBed=ledge?vec3(1.,0.,0.):(abs(bedding.z)>abs(bedding.x)?vec3(1.,0.,0.):vec3(0.,0.,1.));
    vec3 axisBed=ledge?vec3(0.,0.,1.):vec3(0.,1.,0.);
    vec2 lime=vec2(dot(ashlarP,tangentBed),dot(ashlarP,axisBed));
    vec4 strataA=texture2D(carbonateRelief,lime*.49);
    vec4 strataB=texture2D(carbonateRelief,lime*1.94+strataA.ba*.046);
    vec4 drip=texture2D(carbonateRelief,.26*lime*vec2(3.27,.52)+.014*strataB.rg);
    vec2 pores=(strataA.ba-.5)*.39+(strataB.ba-.5)*.28;
    float waterWear=clamp(.44+strataA.r*.53+strataB.r*.31+drip.r*.31,.19,1.32);
    // A staggered bond with losses along the softer part of the bedding.
    vec2 course=lime*vec2(2.43,5.28)+.077*strataA.gr+.037*strataB.gr;
    course.x+=.5*mod(floor(course.y),2.);
    vec2 seam=fract(course)-.5;
    vec2 bed=vec2(.5)-abs(seam);
    float crevice=min(bed.x*1.91,bed.y);
    float joints=(1.-smoothstep(.009,.077,crevice))*(ledge?.32:1.)*(1.-smoothstep(.25,.93,fwidth(course.y)));
    vec2 edgeBed=bed.x*1.91<bed.y?vec2(sign(seam.x),0.):vec2(0.,sign(seam.y));
    pores+=edgeBed*joints*.21;
    vec3 reliefN=mat3(viewMatrix)*(pores.x*tangentBed+pores.y*axisBed);
    normal=normalize(normal+reliefN-normal*dot(reliefN,normal));
    float bloom=clamp(.21*strataB.g+.23*drip.g+.49*strataA.g-.25,0.,1.);
    vec3 oxideDye=mix(vec3(.76,.88,.84),vec3(1.13,1.05,.94),drip.g);
    diffuseColor.rgb*=oxideDye*waterWear*(1.-.43*joints);
    diffuseColor.rgb+=vec3(.021,.021,.017)*bloom*(.17+.83*max(0.,bedding.y))*(1.-joints);
    roughnessFactor=clamp(.95-.12*strataA.r+.061*joints,.79,.985);
   `);
  };
 const stained=new T.ShaderMaterial({
   uniforms:{time:ember,shadow:dusk},
   side:T.DoubleSide,
   vertexShader:`
   attribute vec3 pane;
   attribute vec2 quarry;
   varying vec2 lead;
   varying vec3 glow;
   uniform float time, shadow;
   void main(){
     float k=pane.x;
     vec4 p=modelViewMatrix*vec4(position,1.);
     float flame=.88+.14*sin(time*(3.48+.17*k)+k)+.091*cos(time*1.26-2.53*k)+.038*sin(12.81*time+3.81*k);
     float fog=exp(-abs(p.z)*.0324);
     lead=quarry;
     glow=vec3(pane.y*flame*fog*(1.-.145*shadow),pane.z,k);
     gl_Position=projectionMatrix*p;
   }`,
   fragmentShader:`
   varying vec2 lead;
   varying vec3 glow;
   void main(){
     // Several pieces of amber glass in a single pointed lancet. Wear and
     // missed panes are stable on the stone as the camera travels past.
     float k=glow.z;
     vec2 uv=lead*vec2(1.,3.7);
     vec2 line=vec2(uv.x+uv.y,uv.x-uv.y)+vec2(k,.47*k);
     float ruin=fract(sin(dot(floor(line),vec2(18.6,91.15))+k)*349.17);
     vec2 edge=abs(fract(line)-.5);
     float brace=max(edge.x,edge.y);
     float detail=1.-smoothstep(.29,.78,fwidth(uv.x)+fwidth(uv.y));
     float solder=1.-.73*smoothstep(.40,.475,brace);
     float patina=.63+.37*ruin;
     float tracery=mix(.71,patina*solder*smoothstep(.02,.15,ruin),detail);
     float x=abs(lead.x-.5),y=abs(lead.y-.175-.071*cos(k));
     float spill=exp(-x*x*4.3-y*y*26.);
     float hot=1.+.12*cos(2.47*k);
     vec3 fuel=mix(vec3(2.,.734,.204),vec3(2.91,1.42,.383),glow.y);
     vec3 light=fuel*tracery*hot*glow.x*(.637+.671*spill);
     gl_FragColor=vec4(vec3(.002,.009,.011)+light,1.);
     #include <colorspace_fragment>
   }`
 });
 const lights=new T.ShaderMaterial({
   uniforms:{time:ember,shadow:dusk},
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`
    attribute vec3 lit;
    varying vec2 fuel;
    uniform float time,shadow;
    void main(){
      float k=lit.x;
      vec4 p=modelViewMatrix*vec4(position,1.);
      float r=max(.5,-p.z);
      float flicker=.82+.16*sin(time*(2.65+.17*k)+k)+.079*sin(6.18*time+k*4.2)+.033*sin(13.86*time+1.71*k);
      fuel=vec2(flicker*exp(-r*.042)*(.854+.737*lit.y)*(1.-.084*shadow),lit.z);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(298.*projectionMatrix[1][1]*lit.y/r,7.67,42.);
    }`,
   fragmentShader:`
    varying vec2 fuel;
    void main(){
      vec2 uv=gl_PointCoord-.5;
      float r=dot(uv,uv);
      if(r>.25)discard;
      float core=exp(-r*394.);
      float flare=.184*exp(-r*58.)+.061*exp(-r*16.);
      vec3 c=vec3(1.,.404+.251*fuel.y,.093)*(core*1.572+flare)+vec3(.76,.43,.26)*core*core;
      gl_FragColor=vec4(c*fuel.x,1.);
      #include <colorspace_fragment>
    }`
 });
 // The same low-frequency sag is applied to pier, window and votive
 // positions. Fine wear is limited to the masonry surface.
 function age(p,c=null){
   for(let i=0;i<p.length;i+=3){
     const x=p[i],y=p[i+1],z=p[i+2];
     const edge=sin(7*x+3.2*y+z)*sin(z*10.2-y*5+x*3.4);
     const tide=sin(.371*z+.12*y)*cos(x*.47-.28*y);
     const strain=max(-.42,min(.33,.036*y))+.09;
     if(c){
       const scar=sin(3.97*x-3.49*y+.71*z)*cos(5.92*z+.31*y);
       const wear=.778+.16*scar+.127*edge,moss=.104*tide+.061*edge;
       c[i]*=wear*(1.-moss);c[i+1]*=wear;c[i+2]*=wear*(1.+moss*.52);
     }
     p[i]+=strain*tide+.015*edge;
     p[i+1]+=.076*tide+.016*edge;
     p[i+2]+=strain*.6*cos(.51*x+.37*y)+.009*edge;
   }
 }
 const group=new T.Group();group.name='The drowned processional precinct';scene.add(group);
 for(const [data,attribute,material,name] of [[mat,'color',wallMat,'The broken high walk'],[glass,'pane',stained,'Tarnished stained glass'],[{xyz:lamps,rgb:seeds},'lit',lights,'Lamps of the drowned district']]){
   age(data.xyz,data===mat?data.rgb:null);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(data.xyz,3));
   g.setAttribute(attribute,new T.Float32BufferAttribute(data.rgb,3));
   if(data.uv)g.setAttribute('quarry',new T.Float32BufferAttribute(data.uv,2));
   if(data.ix)g.setIndex(data.ix);
   if(data===mat)g.computeVertexNormals();
   g.computeBoundingSphere();
   const obj=data.ix?new T.Mesh(g,material):new T.Points(g,material);
   obj.name=name;group.add(obj);
   data.xyz.length=data.rgb.length=0;
   if(data.ix)data.ix.length=0;
 }
 return ({t,eclipse,still})=>{
   ember.value=still?0:t;
   dusk.value=eclipse||0;
 };
}
