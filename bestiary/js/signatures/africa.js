// The Nile, West Africa and the South: linen, scales, dawn, webs, swamps, diamonds. See ../signatures.js for how an entry works.
import {Vector3} from 'three';
import {clamp,ease,bump,swell,shiver} from './moves.js';
const {sin,cos,abs,sqrt,exp,max,min,floor,atan2,PI}=Math,TAU=2*PI;
const between=(t,a,b)=>clamp((t-a)/(b-a));
// Seconds into a death, on the body's own clock: the last kill of a fight plays slowly.
const into=(e,t,T)=>e.falling?.t??t*T;
const A=new Vector3(),B=new Vector3(),C=new Vector3(),W=new Vector3(),W2=new Vector3(),D=new Vector3(),E1=new Vector3(),B0=new Vector3(),AIM=new Vector3(),P=new Vector3(),Q=new Vector3(),N=new Vector3();
const AX=new Vector3(),AY=new Vector3(); // the two directions the flat shapes below are drawn along
// A point beside p on the plane that faces the camera.
const on=(k,out,p,x,y)=>out.copy(p).addScaledVector(k.right,x).addScaledVector(k.up,y);
// Marks sit a little towards the camera, so that a large attacker does not stand in front of its own.
const near=(k,p,d=.36)=>N.copy(p).addScaledVector(k.view,d);
const face=(k,n=0)=>{AX.copy(k.right).multiplyScalar(cos(n)).addScaledVector(k.up,sin(n));AY.copy(k.up).multiplyScalar(cos(n)).addScaledVector(k.right,-sin(n))};
const bend=(o,names,axis,n)=>{if(n)for(let i=0;i<names.length;i++)o.turn(names[i],axis,n)};
// A joint of the figure in the world, or a stand-in above its middle.
const joint=(e,name,out,up=.3)=>{const b=e.actor?.joints?.map.get(name)||(name==='head'&&e.actor?.headB);return b?b.getWorldPosition(out):out.copy(e.p).setY(e.p.y+up)};

// ---- brushes shared by this file
// An even line of light. (dash is brighter at one end.)
const bar=(k,a,b,width,col,al)=>{W.subVectors(b,a).cross(k.view).normalize().multiplyScalar(width);k.glow.strip(a,W,b,W,col,al,al,0)};
// A solid wedge from a to b, as wide at each end as asked: tooth, chip, splinter, stone.
const wedge=(k,a,b,w0,w1,col,al,layer=k.smoke)=>{W.subVectors(b,a).cross(k.view).normalize();W2.copy(W).multiplyScalar(w1);W.multiplyScalar(w0);layer.strip(a,W,b,W2,col,al,al,9,0,0,0)};
// A flat strip of cloth along a path. `flat` is the way its width runs; without it, it turns to face us.
function ribbon(k,path,width,col,al,n,flat=null,layer=k.smoke){
  if(al<.01)return;
  if(k.lite)n=max(3,Math.ceil(n*.6));
  path(P,0);
  for(let i=1;i<=n;i++){
    path(Q,i/n);
    if(flat)W2.copy(flat);else W2.subVectors(Q,P).cross(k.view).normalize();
    W2.multiplyScalar(width);if(i===1)W.copy(W2);
    layer.strip(P,W,Q,W2,col,al,al,9,0,0,0);
    P.copy(Q);W.copy(W2);
  }
}
// A filled outline: `edge` gives its top and bottom at x from -1 to 1, along AX and AY.
const H=[0,0];
function shape(k,c,s,n,edge,col,al,layer=k.smoke){
  if(al<.01||s<=0)return;
  for(let i=0;i<=n;i++){
    const x=2*i/n-1;edge(x);
    Q.copy(c).addScaledVector(AX,x*s).addScaledVector(AY,(H[0]+H[1])*.5*s);W2.copy(AY).multiplyScalar(max(.001,(H[0]-H[1])*.5*s));
    if(i)layer.strip(P,W,Q,W2,col,al,al,9,0,0,0);
    P.copy(Q);W.copy(W2);
  }
}
const heartEdge=x=>{const b=abs(x);H[0]=.3+.52*sqrt(max(0,1-(2*b-1)**2));H[1]=.3-1.25*(1-b**1.35)};
const plumeEdge=x=>{const w=.2*sqrt(max(0,1-x*x))*(1.1-.35*x);H[0]=w+.1*x*x;H[1]=-w+.1*x*x};
// A heart: dark, wet, hung a little askew as a real one is, with the cut vessels at the top, and lit from inside.
function heart(k,c,s,al){
  if(al<.01)return;face(k,-.24);
  A.copy(c).addScaledVector(AY,.35*s);
  B.copy(c).addScaledVector(AX,.12*s).addScaledVector(AY,1.18*s);wedge(k,A,B,.2*s,.15*s,0x8c1420,al);
  if(!k.lite){B.copy(c).addScaledVector(AX,-.42*s).addScaledVector(AY,1.02*s);wedge(k,A,B,.15*s,.1*s,0x5e2a58,al)}
  shape(k,c,s,k.lite?6:10,heartEdge,0xa80f20,al);
  k.gleam(c,s*1.7,0xff3a30,al*.5);k.gleam(on(k,A,c,-.4*s,.3*s),s*.42,0xffd0c0,al*.8);
}
// The feather of Ma'at.
function feather(k,c,s,n,al,col=0xf4f0e0){
  face(k,n);shape(k,c,s,k.lite?5:7,plumeEdge,col,al);
  bar(k,A.copy(c).addScaledVector(AX,-1.25*s).addScaledVector(AY,.12*s),B.copy(c).addScaledVector(AX,.95*s).addScaledVector(AY,.09*s),.02,k.pearl,al);
}
// Straight strokes between listed points, in units of s about c; a gap in the list lifts the pen.
function sign(k,c,s,pts,width,col,al,n=0){
  if(al<.01)return;face(k,n);
  for(let i=0,up=true;i<pts.length;i++){
    const q=pts[i];if(!q){up=true;continue}
    B.copy(c).addScaledVector(AX,q[0]*s).addScaledVector(AY,q[1]*s);
    if(!up)bar(k,A,B,width,col,al);
    A.copy(B);up=false;
  }
}
const ANKH=[[0,-1],[0,0],null,[-.5,0],[.5,0],null,[0,0],[-.3,.36],[-.3,.72],[0,1],[.3,.72],[.3,.36],[0,0]];
const EYE=[[-1,0],[-.5,.42],[0,.55],[.5,.42],[1.05,0],[.5,-.34],[0,-.42],[-.5,-.32],[-1,0],null,[-.95,.42],[-.4,.86],[.4,.86],[1,.5],null,[-.12,-.42],[-.2,-1],null,[.2,-.4],[.62,-.86],[.92,-.8],[.86,-.6]];
// Little marks for a ring of writing: reed, water, seat, sun, hook, bread, door, staff.
const GLYPHS=[[[0,-1],[0,1],[.4,.4]],[[-1,0],[-.5,.5],[0,0],[.5,.5],[1,0]],[[-.6,-.8],[.6,-.8],[.6,0],[0,0],[0,.9]],[[-.6,0],[0,.6],[.6,0],[0,-.6],[-.6,0]],[[-.3,-1],[-.3,.5],[.2,.9],[.5,.4]],[[-.8,-.4],[-.4,.4],[.4,.4],[.8,-.4],[-.8,-.4]],[[-.5,-.9],[-.5,.8],[.5,.8],[.5,-.9]],[[0,-1],[0,.8],null,[-.5,.5],[.5,.5]]];
// Solid pieces thrown from p: they tumble, land and lie there. `s` is seconds since they left.
function shed(k,p,s,seed,n,power,len,width,one,two,al,fall=4.9,az=0,push=0){
  if(s<0||al<=.01)return;
  if(k.lite)n=Math.ceil(n*.6);
  const drag=(1-exp(-2.4*s))/2.4;
  for(let i=0;i<n;i++){
    const j=seed+i*7.7,b=k.rand(j)*TAU,v=(.45+1.2*k.rand(j+1))*power,y=p.y+(.5+1.5*k.rand(j+2))*power*drag-fall*s*s,down=y<.09;
    A.set(p.x+(cos(b)*v+cos(az)*push)*drag,down?.09:y,p.z+(sin(b)*v+sin(az)*push)*drag);
    const turn=down?j:j+s*(7+6*k.rand(j+3)),l=len*(.7+.6*k.rand(j+4));
    B.copy(A).addScaledVector(k.right,cos(turn)*l).addScaledVector(k.up,down?.02:sin(turn)*l);
    wedge(k,A,B,width,width*.55,i%3?one:two,al);
  }
}
// Loose ends of cloth, leaf or hide, rocking down through the air.
function drift(k,p,s,seed,n,reach,len,width,one,two,al){
  if(s<0||al<=.01)return;
  if(k.lite)n=Math.ceil(n*.6);
  const out=1-exp(-3*s);
  for(let i=0;i<n;i++){
    const j=seed+i*9.1,b=k.rand(j)*TAU,r=reach*(.35+.65*k.rand(j+1))*out,rock=sin(s*7+j),y=max(.1,p.y+.5*reach*k.rand(j+2)*out-(.5+.6*k.rand(j+3))*s*s);
    const cx=p.x+cos(b)*r+.08*rock,cz=p.z+sin(b)*r,l=len*(.7+.6*k.rand(j+4)),n1=j+rock*.8;
    ribbon(k,(at,v)=>{const u=(v-.5)*l;at.set(cx,y,cz).addScaledVector(k.right,cos(n1)*u).addScaledVector(k.up,sin(n1)*u+.35*l*sin(v*PI+s*6)*(i%2?1:-1))},width,i%3?one:two,al,3);
  }
}
// A cowrie shell: a pale oval with a dark slit.
const cowrie=(k,c,s,n,al)=>{face(k,n);A.copy(c).addScaledVector(AX,-s);B.copy(c).addScaledVector(AX,s);wedge(k,A,c,s*.22,s*.66,0xf2e6cc,al);wedge(k,c,B,s*.66,s*.22,0xe0cfa8,al);A.copy(c).addScaledVector(AX,-.7*s);B.copy(c).addScaledVector(AX,.7*s);wedge(k,A,B,s*.09,s*.09,0x4a3020,al)};
// A cut diamond: table, crown and point.
function diamond(k,c,s,n,al){
  if(al<.01)return;face(k,n);
  A.copy(c).addScaledVector(AY,.55*s);B.copy(c).addScaledVector(AY,.12*s);wedge(k,A,B,.52*s,s,0xe8f6ff,al);
  A.copy(c).addScaledVector(AY,-1.05*s);wedge(k,B,A,s,.004,0x86bce8,al);k.gleam(c,s*1.7,0xcfe8ff,al*(.45+.45*sin(n*3)));
}
// The sorceress: a tall robed woman in a headwrap, arms open, all light.
const gown=[.52,.44,.37,.31,.26,.22,.18,.18,.24,.3,.13,.09,.21,.28,.25,.07];
const gownEdge=x=>{const u=(x+1)*7.5,i=min(14,floor(u));H[0]=(gown[i]+(gown[i+1]-gown[i])*(u-i))*.8;H[1]=-H[0]};
function spirit(k,c,s,al,t,col,hot){
  if(al<.01)return;AX.copy(k.Y);AY.copy(k.right);
  shape(k,c,s,k.lite?10:15,gownEdge,0x4a2a66,al*.75);shape(k,c,s,k.lite?10:15,gownEdge,col,al*.6,k.glow);
  for(let w=-1;w<=1;w+=2){
    ribbon(k,(at,v)=>on(k,at,c,w*(.16+.6*v)*s,(.2-.14*sin(v*PI)+.42*v*v+.04*sin(t*6+v*3))*s),.055*s,0x9a5ad0,al*.95,5);
    k.curve((at,v)=>on(k,at,c,w*(.2+.5*v)*s,(.14-.62*v*v+.3*v+.05*sin(t*7+v*6))*s),.17*s,col,al*.6,6,6,t);
    k.curve((at,v)=>{const x=1-2*v;gownEdge(x);on(k,at,c,w*H[0]*s,x*s)},.02,hot,al*.7,9);k.gleam(on(k,A,c,w*.78*s,.62*s),.22*s,hot,al);
  }
  if(!k.lite)for(let i=0;i<4;i++){on(k,D,c,(i-1.5)*.3*s,(-.98+.05*sin(t*8+i))*s);k.smoke.tile(D,k.right,k.up,.36*s,.24*s,i%2?col:0x6a3a96,al*.9,2,t+i)} // the hem is only mist
  // a dark face under the headwrap
  face(k,PI/2);shape(k,on(k,D,c,0,.6*s),.15*s,4,x=>{H[0]=.72*sqrt(max(0,1-x*x));H[1]=-H[0]},0x24101a,al);
  k.gleam(on(k,A,c,0,.86*s),.24*s,hot,al*.7);
}
// A thing hanging by its feet with its wings wrapped round it: how wide it is, from the hooks down to the ears.
const hung=[.05,.12,.22,.32,.4,.44,.42,.3,.2,.24,.12];
const hungEdge=x=>{const u=(x+1)*5,i=min(9,floor(u));H[0]=hung[i]+(hung[i+1]-hung[i])*(u-i);H[1]=-H[0]};
// Half of a man, cut straight down the middle, from the one foot to the crown: how far it reaches to its side.
const halved=[.36,.12,.13,.16,.22,.26,.28,.24,.27,.36,.46,.36,.09,.25,.31,.25,.09];
const halfAt=x=>{const u=(x+1)*8,i=min(15,floor(u));return halved[i]+(halved[i+1]-halved[i])*(u-i)};
const halfEdge=x=>{H[0]=halfAt(x);H[1]=.004};
function half(k,c,s,w,col,al,line){
  if(al<.01)return;AX.copy(k.Y);AY.copy(k.right).multiplyScalar(w);
  shape(k,c,s,k.lite?8:16,halfEdge,0x2a2418,al*.45);shape(k,c,s,k.lite?8:16,halfEdge,col,al*.42,k.glow);
  k.curve((at,v)=>{const x=2*v-1;on(k,at,c,w*halfAt(x)*s,x*s)},line,col,al,k.lite?9:16);
  ribbon(k,(at,v)=>on(k,at,c,w*(.32+.16*sin(v*2.2))*s,(.26-.62*v)*s),.045*s,0x9a8a64,al*.8,3); // the arm
}
// One hexagonal plate of a tortoise's shell round c, standing on the axes AX and AY.
function plate(k,c,r,width,col,al){
  for(let i=0;i<=6;i++){const n=i*PI/3;B.copy(c).addScaledVector(AX,cos(n)*r).addScaledVector(AY,sin(n)*r);if(i)bar(k,A,B,width,col,al);A.copy(B)}
}
// Flat water: rings that travel outwards, broken by the light.
const water=(k,c,r,col,al,t)=>{k.floor(c,r,0x0c3a44,al*.8,8,t,k.smoke);k.floor(c,r*1.05,col,al*.75,7,t);k.floor(c,r*.62,0xd8fff0,al*.4,7,t+3)};

const LINEN=0xe2d6b0,OLD=0xb09a6c;
const SPINE=['spine_01','spine_02','spine_03'],SWAN=['neck_01','neck_02','neck_03','neck_04','neck_05'];
const TAIL=['tail_01','tail_02','tail_03','tail_04','tail_05','tail_06'],COIL=['tail_02','tail_04','tail_06','tail_08','tail_10','tail_12'];
const TRUNK=['trunk_01','trunk_02','trunk_03','trunk_04','trunk_05'],REAR=['spine_02','spine_03','spine_04','neck_01','neck_02'];
const LEGS=['leg_L1_01','leg_L2_01','leg_L3_01','leg_L4_01'],LEGS_R=['leg_R1_01','leg_R2_01','leg_R3_01','leg_R4_01'];
const wings=(o,up,back)=>{o.turn('wing_L_01','z',up);o.turn('wing_R_01','z',-up);o.turn('wing_L_01','y',back);o.turn('wing_R_01','y',-back)};

export const africa={
  // Three thousand years of linen. Its blow leaves a bandage round you; its spell is to wrap itself up tighter; and when it
  // dies there is nothing in the wrappings but the soul they were keeping.
  mummy:{
    col:0x6fb4ff,
    strike:{
      recover:.55,life:.7,lands:{attack:.38,attack2:.41,attack3:.41,attack4:.42},
      pose(p,o,a){
        const late=ease((p-.2)/.5)*(1-ease((p-.8)/.2)),fall=swell(p,.8,1,1.15,2),s=a.n%2?1:-1;
        o.rx=-.09*late+.13*fall;o.rz=.06*s*fall;o.y=-.03*fall;
        bend(o,SPINE,'x',-.05*late+.06*fall);o.turn('head','z',.22*s*fall);o.turn('sash_01','x',-.4*fall);
      },
      mark(k,e,t){ // one length of linen whips round, twice, and pulls tight
        const {p,col,size}=e,q=ease(t*4),r=(.56-.2*ease((t-.1)/.3))*size,fade=1-ease((t-.62)/.38);
        ribbon(k,(at,v)=>{const n=e.heading+PI+v*q*12.2,b=r*(1+.1*sin(n*3));at.set(p.x+cos(n)*b,.18+(.16+.72*v)*size+.05*sin(n*2),p.z+sin(n)*b)},.07*Math.min(size,1.1),LINEN,fade,size>1.8?44:24,k.Y);
        if(t>.3)ribbon(k,(at,v)=>{const n=e.heading+PI+q*12.2;at.set(p.x+cos(n)*(r+.42*v),.18+(.88-.2*v*v)*size+.1*sin(v*5+t*14)*v,p.z+sin(n)*(r+.42*v))},.06*Math.min(size,1.1),LINEN,fade,5,k.Y);
        k.gleam(near(k,p),.5,col,(1-ease(t*2.6))*.9);k.haze(p,t,e.seed,.55,0xa8946a,.55,4);
        shed(k,p,t*.6,e.seed,6,1,.09,.02,OLD,LINEN,fade,3,e.heading,.6);
      }
    },
    cast:{
      recover:.7,after:.75,wards:true,lands:{cast:.55},
      pose(p,o){
        const wrap=swell(p,.1,.95,1.35,2),shut=swell(p,.75,1,1.2,2);
        o.y=.05*wrap-.05*shut;o.ry=.5*sin(p*PI);bend(o,SPINE,'x',-.05*wrap+.06*shut);o.turn('head','x',.2*shut);
      },
      draw(k,e,t){ // the bandages climb round it from the floor, cross over, and the amulet locks them
        const {p,col,size}=e,s=t*e.life,up=ease(s/(e.contact*1.05)),fade=1-ease((t-.72)/.28),shut=ease((s-e.contact*.8)/(e.contact*.3)),burst=s-e.contact;
        for(let h=0;h<2;h++)ribbon(k,(at,v)=>{
          const n=(h?-1:1)*(v*up*9.6+s*(2.4-1.8*shut))+h*PI,r=(.62-.2*shut)*size*(1-.26*v*v);
          at.set(p.x+cos(n)*r,.12+1.12*size*v*up,p.z+sin(n)*r);
        },.075*size,h?LINEN:0xcfc093,fade,k.lite?18:22,k.Y);
        for(let i=0;i<4;i++){ // loose ends creep out over the floor, to everything beside it
          const n=i*PI/2+.4+e.seed,l=1.05*size*ease((s-e.contact*.5)/.4);
          ribbon(k,(at,v)=>{const r=(.3+v*l/size)*size,b=n+.35*sin(v*5+i+s*2)*v;at.set(p.x+cos(b)*r,.09,p.z+sin(b)*r);},.045*size,OLD,fade,5);
        }
        joint(e,'spine_03',C).addScaledVector(k.view,.32);
        if(burst>-.12){
          const f=(1-ease(burst/.55))*ease((burst+.12)/.12);
          for(let w=-1;w<=1;w+=2)k.curve((at,v)=>on(k,at,C,w*(.08+.5*v)*size,(.34*sin(v*2.4)-.1*v)*size),.05,col,1.3*f,7);
          k.gleam(C,.6*size,col,f);k.gleam(C,.2*size,k.pearl,1.3*f);k.lamp(C,col,1.4*f);k.floor(p,(.5+.8*ease(burst/.5))*size,col,f,7,s);
        }
      }
    },
    hit:{
      T:.5,give:.8,life:.85,
      pose(t,o,h){ // stiff as a board: it rocks on its heels, whole
        const s=bump(t,.2)*h.power,w=shiver(t,18)*ease(t*6)*h.power;
        o.rx=-.17*s;o.rz=.07*w*h.side;o.turn('head','z',.35*s*h.side);o.turn('trail_01','x',.5*s);o.turn('sash_01','z',.4*s*h.side);
      },
      draw(k,e,t){drift(k,A.copy(e.p),t*.8,e.seed,3,.55,.4,.034,LINEN,OLD,1-ease((t-.6)/.4));k.haze(e.p,t,e.seed,.55,0xbfa878,.75,5)}
    },
    death:{
      T:1.45,gate:.8,sink:1,lands:.95,
      pose(q,o,F,t){
        const reel=bump(t/.5,.4),gone=ease((t-.45)/.5);
        o.ry=F.side*2.6*ease(t/.95);o.y=.06*reel;o.scale=1-.32*gone;o.turn('head','x',-.4*reel);
        o.turn('arm_L_01','z',.7*reel);o.turn('arm_R_01','z',-.7*reel);
      },
      draw(k,e,t){ // it comes unwound; the ba-bird, all that was inside, goes up
        const s=into(e,t,1.45),{p,col,size}=e,out=ease(s/.7),fade=1-ease((s-.95)/.4);
        for(let h=0;h<3;h++)ribbon(k,(at,v)=>{
          const n=h*TAU/3+v*(7-3.4*out)-s*7.5,r=(.24+out*(.25+.75*v))*size;
          at.set(p.x+cos(n)*r,max(.09,(.2+(1.05-.3*h)*v*(1-.75*ease((s-.35)/.6)))*size+.07*sin(v*9+s*9)),p.z+sin(n)*r);
        },.066*size*(1-.3*out),h%2?OLD:LINEN,fade,k.lite?12:15,k.Y);
        k.haze(A.copy(p).setY(.15),between(s,.3,1.35),e.seed,.9*size,0xb8a274,.7,6);
        const fly=s-.3;if(fly<=0)return;
        const a=ease(fly/.18)*(1-ease((fly-.75)/.3)),y=(.55+1.05*ease(fly/1.05))*size,flap=sin(fly*17);
        C.copy(p).setY(y).addScaledVector(k.view,.25);
        for(let w=-1;w<=1;w+=2)for(let i=0;i<3;i++)k.curve((at,v)=>on(k,at,C,w*(.05+(.46-.07*i)*v)*size,((.34*flap+.06)*v-.1*i*v-.16*v*v+.02)*size),.06,i?col:0xd8ecff,a*1.2,5);
        k.gleam(C,.5*size,col,a*.8);k.gleam(on(k,A,C,0,.09*size),.17*size,k.pearl,a*1.3);k.lamp(C,col,a);
      }
    }
  },

  // The Devourer. Crocodile's teeth, then a heart on its way down. What it has eaten gets out of it at the end.
  ammit:{
    col:0xff8a5c,
    strike:{
      recover:.5,life:.55,lands:{attack:.33,attack2:.4,attack3:.43,attack4:.34},
      pose(p,o,a){
        const gape=swell(p,.1,.7,.8,1),snap=swell(p,.82,1,1.12,2),s=a.n%2?1:-1;
        o.rx=-.1*gape+.09*snap;o.z=.1*snap;o.y=.03*gape;
        o.turn('neck_01','x',-.16*gape+.2*snap);o.turn('jaw','x',.3*gape);o.turn('head','z',.24*s*snap);
      },
      mark(k,e,t){ // two straight rows of a crocodile's teeth, meeting
        const p=near(k,e.p),{size}=e,shut=ease(t*6.5),fade=1-ease((t-.5)/.5),open=(.5*(1-shut)+.045+.03*sin(clamp(t*2)*PI))*size,n=k.lite?5:7,lean=.16*(e.blow%2?1:-1);
        for(let w=-1;w<=1;w+=2){
          C.copy(p);
          k.curve((at,v)=>{const x=(v-.5)*1.18*size;on(k,at,p,x,w*(open+.2*size-.22*x*x)+lean*x)},.055,0xffb07a,fade,8);
          for(let i=0;i<n;i++){
            const x=((i+.5)/n-.5+(w>0?.035:-.035))*1.1*size,big=(i%2?.2:.27)*size;
            on(k,A,p,x,w*(open+.2*size-.22*x*x)+lean*x);on(k,B,p,x*.96,w*(open+.2*size-big-.22*x*x)+lean*x);
            wedge(k,A,B,.062*size,.004,0xfff4d8,fade);
          }
        }
        k.gleam(p,.62,0xe0301c,fade*.8*shut);k.sparks(p,t*.6,e.seed,0xff4a2c,.85,9);
        if(e.crit)k.lamp(p,e.col,fade);
      }
    },
    cast:{
      recover:.75,after:.72,life:.75,lands:{cast:.6},
      pose(p,o){
        const gape=swell(p,.2,.9,1.2,1.6),gulp=swell(p,1.35,1.6,1.65,2);
        o.rx=-.07*gape;o.turn('neck_01','x',-.14*gape-.24*gulp);o.turn('head','x',-.1*gape-.2*gulp);o.turn('jaw','x',.38*gape);
      },
      draw(k,e,t){ // the heart, out of its owner and into the mouth
        const s=t*e.life,{size}=e,go=s-e.contact;joint(e,'jaw',C);
        const show=ease((s-e.contact*.35)/.16)*(1-ease((go-.5)/.1));if(show<=0)return;
        const u=ease(go/.48),beat=1+.2*max(0,sin(s*21));
        D.lerpVectors(e.to,C,u);D.y+=.55*sin(u*PI)*size+.04;D.addScaledVector(k.view,.4*(1-u)+.1);
        if(go>0)for(let i=0;i<3;i++){ // what it was fastened by
          k.curve((at,v)=>{at.lerpVectors(e.to,D,v);at.y+=.4*sin(v*PI)*u*size+.05*sin(v*9+i*2+s*20);at.addScaledVector(k.right,(i-1)*.09*(1-v))},.036,i===1?0xff8a6a:0xc02030,show*(1-u)*1.2,8);
        }
        heart(k,D,.27*size*beat*(1-.45*u*u),show);
        if(go>.45){k.gleam(C,.75*size,0xff5a38,swell(go,.45,.52,.54,.72));k.lamp(C,0xff5a38,swell(go,.45,.52,.54,.72)*1.4)}
      },
      mark(k,e,t){ // it weighed more than the feather, which is left hanging there
        const {p,size,col}=e,f=(1-t)**1.2;near(k,p);
        k.gleam(N,.8*size,0xe0301c,(1-ease(t*3))*1.1);k.sparks(p,t*.7,e.seed,0xff4030,1.05,14);
        k.floor(p,(.4+.6*ease(t*2.4))*size,col,f*.8,7,t);
        const y=.62-.95*t;on(k,C,N,(.5+.13*sin(t*8))*size,y*size);
        feather(k,C,.24*size,.4+.5*sin(t*8),min(1,3*(1-t))*ease(t*8));k.gleam(C,.35*size,0xfff0c8,f*.45);
      }
    },
    hit:{
      T:.4,give:.45,life:.75,
      pose(t,o,h){const s=bump(t)*h.power;o.ry=.07*s*h.side;o.turn('neck_01','y',.26*s*h.side);o.turn('jaw','x',.3*s);bend(o,SPINE,'z',.06*s*h.side)},
      draw(k,e,t){drift(k,B.copy(e.p),t*.7,e.seed,5,.55,.2,.022,0x9a4a1c,0xd08a40,1-ease((t-.55)/.45));shed(k,e.p,t*.6,e.seed+4,4,1,.07,.03,0x56683c,0x7d8a55,1-ease((t-.6)/.4))}
    },
    death:{
      T:1.45,gate:.85,sink:1.02,lands:1.15,
      pose(q,o,F,t){
        const heave=swell(t,.05,.24,.34,.6),slump=ease((t-.5)/.35);
        o.rx=-.1*heave;o.y=.04*heave;o.turn('neck_01','x',-.42*heave+.18*slump);o.turn('jaw','x',.55*heave+.15*slump);o.turn('head','x',-.2*heave);
      },
      draw(k,e,t){ // every heart it ever ate, up and out
        const s=into(e,t,1.45),{p,size,seed}=e;joint(e,'jaw',C);if(s<.5)(e.maw||=new Vector3()).copy(C);
        const from=e.maw||C,n=k.lite?4:7;
        for(let i=0;i<n;i++){
          const u=(s-.2-i*.075)/.72;if(u<=0||u>=1)continue;
          const b=seed+i*2.4+u*1.6,r=(.12+.62*u)*size,a=min(1,u*7)*(1-ease((u-.72)/.28));
          D.set(from.x+(p.x-from.x)*u*.6+cos(b)*r,from.y+(1.15*u+.1*sin(u*9+i))*size,from.z+(p.z-from.z)*u*.6+sin(b)*r).addScaledVector(k.view,.2);
          heart(k,D,(.1+.05*k.rand(seed+i))*size*(1+.14*sin(s*22+i)),a);
        }
        k.gleam(from,.6*size,0xff4a2c,swell(s,.12,.3,.5,.9)*.8);
        if(s>.66)k.haze(A.copy(p).setY(.09),between(s,.66,1.4),seed,size,0x7a5a40,.75,6);
      }
    }
  },

  // The warden of the hall. Staff and ankh; then the scales themselves, a heart in one pan and a feather in the other.
  jackal:{
    col:0xffd27a,
    strike:{
      recover:.5,life:.6,lands:{attack:.36,attack2:.36,attack3:.42,attack4:.38},
      pose(p,o,a){
        const s=a.n%2?1:-1,set=swell(p,0,.65,.76,1),cut=swell(p,.78,1,1.1,2);
        o.ry=s*(.24*set-.2*cut);o.rx=.07*cut;o.z=.08*cut;o.turn('spine_03','y',s*(.16*set-.18*cut));o.turn('head','y',-s*(.2*set-.14*cut));
        o.turn('ear_L_01','x',-.35*cut);o.turn('ear_R_01','x',-.35*cut);
      },
      mark(k,e,t){ // a black sickle with a gilded edge, and the sign it signs with
        const p=near(k,e.p),{size,col}=e,w=e.blow%2?1:-1,q=ease(t*5),fade=(1-t)**1.3;
        const cut=(at,v,r)=>{const n=2.5-3.5*v*q;on(k,at,p,w*cos(n)*r*size,(sin(n)*r*.92-.05)*size)};
        ribbon(k,(at,v)=>cut(at,v,.6),.085*size,0x0e0b12,fade,12);
        k.curve((at,v)=>cut(at,v,.69),.075,col,fade*1.35,13);k.curve((at,v)=>cut(at,v,.72),.03,k.pearl,fade,11);
        sign(k,on(k,C,p,0,-.04*size),.3*size*(1+.25*t),ANKH,.05,0xffe2a0,ease((t-.08)*9)*(1-ease((t-.55)/.45))*1.25);
        k.gleam(p,.45,col,fade*.5);k.sparks(p,t*.6,e.seed,col,.7,8,e.heading,.5);
      }
    },
    cast:{
      recover:.7,after:.85,life:.6,lands:{cast:.74},
      pose(p,o){
        const raise=swell(p,.1,.85,1.3,2),judge=swell(p,.9,1.05,1.2,2);
        o.y=.05*raise;o.rx=-.08*raise+.1*judge;o.turn('head','x',-.16*raise+.24*judge);o.turn('arm_L_01','z',.2*raise);
      },
      draw(k,e,t){ // the weighing
        const s=t*e.life,{col,size}=e,rise=ease(s/(e.contact*.7)),fade=1-ease((t-.76)/.24),fell=ease((s-e.contact*.92)/.16),nod=.1*sin(s*13)*(1-fell)*rise,tip=nod+.42*fell+.07*shiver(between(s,e.contact,e.contact+.5),30)*fell;
        const c=C.copy(e.to).setY(max(.95,e.to.y+.62)).addScaledVector(k.view,.3),half=.66*size*rise,a=rise*fade;
        // the post, the beam, and Ma'at's plume at the top of it
        on(k,A,c,0,.18*size);on(k,B,c,0,-.92*size*rise);bar(k,A,B,.06,col,a*.9);
        const ex=cos(tip)*half,ey=sin(tip)*half;on(k,A,c,-ex,-ey);on(k,B,c,ex,ey);wedge(k,A,B,.035*size,.035*size,0xb8842c,a);bar(k,A,B,.075,col,a*1.2);
        k.gleam(on(k,A,c,0,.18*size),.24*size,col,a);
        for(let w=-1;w<=1;w+=2){
          const x=w*ex,y=w*ey,drop=.44*size;
          for(let i=-1;i<=1;i+=2)bar(k,on(k,A,c,x,y),on(k,B,c,x+i*.2*size,y-drop),.022,0xffe2a0,a);
          face(k);on(k,D,c,x,y-drop);shape(k,D,.25*size,5,u=>{H[0]=0;H[1]=-.42*sqrt(max(0,1-u*u))},0xd8a03c,a);
          bar(k,on(k,A,D,-.27*size,0),on(k,B,D,.27*size,0),.04,col,a*1.1);
          if(w<0)heart(k,on(k,E1,D,0,.15*size),.17*size*(1+.12*max(0,sin(s*19))),a);
          else{feather(k,on(k,E1,D,0,.13*size),.2*size,.5,a);k.gleam(E1,.3*size,0xfff4d8,a*.6)}
        }
        if(fell>0){const f=(1-ease((s-e.contact)/.4))*fell;on(k,D,c,-ex,-ey-.44*size);k.gleam(D,.7*size,0xff5a3a,f*.9);k.floor(e.to,(.5+.6*fell)*size,col,f,7,s);k.lamp(D,col,1.2*f)}
      },
      mark(k,e,t){ // found wanting: a bar of judgement straight down through it
        const {p,col,size}=e,f=(1-t)**1.6,w=.13*(1-.6*t)*size;
        A.copy(p).setY(1.5*size);B.copy(p).setY(.09);wedge(k,A,B,w*1.5,w*.8,0x120c08,f);
        bar(k,on(k,A,A,w*1.4,0),on(k,B,B,w*.8,0),.06,col,f*1.2);A.copy(p).setY(1.5*size);B.copy(p).setY(.09);bar(k,on(k,A,A,-w*1.4,0),on(k,B,B,-w*.8,0),.06,col,f*1.2);
        k.gleam(near(k,p),.6*size,col,f*.8);k.cracks(D.copy(p).setY(.08),t,e.seed,.65*size,col,3);k.sparks(p,t*.6,e.seed,col,.9,8);
      }
    },
    hit:{
      T:.38,give:.75,life:.6,
      pose(t,o,h){ // he gives a pace, never his bearing
        const s=bump(t,.16)*h.power;o.rx=-.06*s;o.ry=.16*s*h.side;o.turn('spine_02','z',.1*s*h.side);o.turn('head','y',-.3*s*h.side);o.turn('ear_L_01','x',.6*s);o.turn('ear_R_01','x',.6*s);
      },
      draw(k,e,t){const f=1-ease((t-.55)/.45);shed(k,e.p,t*.6,e.seed,8,1.15,.07,.028,0xe8b64a,0x15121a,f,4.4,e.heading,.7);k.gleam(near(k,e.p),.42,e.col,(1-t)**3*.8);sign(k,N,.2*e.size,GLYPHS[e.seed%8],.03,e.col,(1-t)**2)}
    },
    death:{
      T:1.45,gate:.88,sink:1.02,lands:.95,
      pose(q,o,F,t){
        const look=swell(t,0,.22,.34,.6),bow=ease((t-.42)/.4);
        o.y=.05*look;o.turn('head','x',-.35*look+.2*bow);o.rz=.08*bow*F.side;o.scale=1-.22*ease((t-.62)/.4);
      },
      draw(k,e,t){ // the false door in the tomb wall opens behind him, and black sand goes back through it
        const s=into(e,t,1.45),{p,col,size}=e,rise=ease(s/.3),fade=1-ease((s-1.02)/.35),open=ease((s-.28)/.3);
        const c=C.copy(p).addScaledVector(k.view,-.55*size).setY(.06),h=1.62*size*rise;face(k);AY.copy(k.Y);
        for(let j=0;j<3;j++){ // three frames, one inside the other, narrowing upwards
          const w=(.62-.13*j)*size,y=h-j*.13*size,l=.88*w;
          A.copy(c).addScaledVector(AX,-w);B.copy(c).addScaledVector(AX,-l).addScaledVector(AY,y);wedge(k,A,B,.055*size,.055*size,0x7a5a30,fade*rise);bar(k,A,B,.05,j?col:0xffe2a0,fade*rise);
          A.copy(c).addScaledVector(AX,w);D.copy(c).addScaledVector(AX,l).addScaledVector(AY,y);wedge(k,A,D,.055*size,.055*size,0x7a5a30,fade*rise);bar(k,A,D,.05,j?col:0xffe2a0,fade*rise);bar(k,B,D,.065,j?col:0xffe2a0,fade*rise);
        }
        A.copy(c);B.copy(c).setY(h-.3*size);W.copy(AX).multiplyScalar(.3*size*open);k.smoke.strip(A,W,B,W,0x050308,fade,fade,9,0,0,0);
        W.multiplyScalar(.55);k.glow.strip(A,W,B,W,col,.55*fade*open,.9*fade*open,0);k.lamp(B,col,fade*open);
        const n=k.lite?9:16;
        for(let i=0;i<n;i++){const u=(s-.45-.35*k.rand(e.seed+i))/.5;if(u<=0||u>=1)continue;
          D.set(p.x+(k.rand(i+e.seed+3)-.5)*.6*size,(.15+.95*k.rand(i+e.seed+7))*size,p.z+(k.rand(i+e.seed+5)-.5)*.6*size).lerp(B.copy(c).setY(.7*size),ease(u));
          k.smoke.tile(D,k.right,k.up,.09*(1.2-u),.06*(1.2-u),0x0c0a10,1-u*u,8,i);if(i%3===0)k.gleam(D,.09,col,1-u)}
      }
    }
  },

  // Sandstone that asks questions. The paw comes down like a block being laid. The riddle closes round your mouth.
  sphinx:{
    col:0xffcf74,
    strike:{
      recover:.55,life:.65,lands:{attack:.4,attack2:.44,attack3:.33,attack4:.4},
      pose(p,o,a){
        const s=a.n%2?1:-1,lift=swell(p,0,.66,.78,1),lay=swell(p,.82,1,1.14,2);
        o.rx=-.1*lift+.08*lay;o.rz=.06*s*lift-.04*s*lay;o.y=.03*lift-.03*lay;o.turn('neck_01','x',-.14*lift+.14*lay);o.turn('head','y',.18*s*lift);bend(o,TAIL.slice(0,4),'y',.1*s*(lift-lay));
      },
      mark(k,e,t){ // a lion's paw in stone: pad and four toes, stamped, with sand jumping out from under
        const {p,size,col}=e,q=ease(t*7),fade=1-ease((t-.5)/.5),c=C.copy(near(k,p)),drop=(1-q)*.5*size,s=.52*size;
        c.y+=drop;face(k);
        shape(k,on(k,D,c,0,-.26*s),.62*s,7,x=>{H[0]=.55*sqrt(max(0,1-x*x))+.12*(1-abs(x));H[1]=-.5*sqrt(max(0,1-x*x))+.16*(1-x*x)},0xd6b06c,fade);
        for(let i=0;i<4;i++){
          const x=(i-1.5)*.42*s,y=(.4-.13*abs(i-1.5))*s;
          on(k,D,c,x,y);face(k,PI/2-(i-1.5)*.18);shape(k,D,.27*s,4,u=>{H[0]=.62*sqrt(max(0,1-u*u));H[1]=-H[0]},0xd6b06c,fade);
          on(k,A,c,x*1.12,y+.24*s);on(k,B,c,x*1.24,y+.24*s+.24*s*q);wedge(k,A,B,.05*size,.004,0xfff0cc,fade);
        }
        k.gleam(p,.75*size,col,(1-ease(t*3))*.9);
        k.haze(A.copy(p).setY(.1),t,e.seed,.8*size,0xcaa566,.8,6);k.floor(p,(.35+.75*ease(t*2.5))*size,col,(1-t)*.7,7,t);
        shed(k,p,t*.65,e.seed,8,1.35,.08,.05,0xc49a58,0xe8cc90,fade);
      }
    },
    cast:{
      recover:.7,after:.35,life:.95,lands:{cast:.64},
      pose(p,o){
        const ask=swell(p,.1,.85,1.2,2);o.rx=-.07*ask;o.y=.03*ask;o.turn('neck_01','x',-.14*ask);o.turn('head','z',.24*ask);o.turn('head','x',.1*ask);
      },
      draw(k,e,t){ // the eye that sees the answer opens over it, and the question goes across, sign by sign
        const s=t*e.life,{size,col}=e,open=ease(s/.24),fade=1-ease((t-.66)/.34);joint(e,'head',C,.6);C.y+=.5*size;C.addScaledVector(k.view,.12);
        face(k);sign(k,C,.42*size,EYE,.042,col,open*fade*1.25);k.gleam(C,.34*size*open,0x5aa8ff,fade);k.gleam(C,.13*size*open,k.pearl,fade*1.4);k.gleam(C,.9*size,col,open*fade*.35);
        for(let i=0;i<6;i++){
          const u=(s-.1-i*.045)/(e.contact-.08);if(u<=0||u>=1)continue;
          D.lerpVectors(C,e.to,ease(u));D.y+=.42*sin(u*PI)*(i%2?1:.5);D.addScaledVector(k.right,.2*sin(u*PI)*(i%3-1));
          sign(k,D,.125*size,GLYPHS[(e.seed+i)%8],.04,i%2?col:0xfff0c0,min(1,6*u)*1.3,.4*sin(u*5+i));k.gleam(D,.2,col,.5);
        }
      },
      mark(k,e,t){ // a collar of writing turns, tightens, and a seal comes down over the mouth
        const {p,col,size}=e,q=ease(t*4),shut=ease((t-.12)/.25),fade=1-ease((t-.74)/.26),r=(.85-.38*shut)*size,y=p.y+.24*size,n=k.lite?6:8;
        for(let h=0;h<2;h++)k.curve((at,v)=>at.set(p.x+cos(v*6.7)*r,y+(h?-.15:.15)*size,p.z+sin(v*6.7)*r),.042,col,fade*q*1.1,k.lite?20:18);
        for(let i=0;i<n;i++){const b=i*TAU/n+t*2.6;D.set(p.x+cos(b)*r,y,p.z+sin(b)*r);sign(k,D,.115*size,GLYPHS[(i+e.seed)%8],.034,sin(b-e.heading)>0?0xfff0c0:col,fade*q*1.2)}
        on(k,C,near(k,p,.5),0,.24*size);const z=ease((t-.25)/.12)*fade*.24*size,big=1+.8*(1-ease((t-.25)/.12));
        if(z>.01){for(let w=-1;w<=1;w+=2){on(k,A,C,-z*big,w*z*big);on(k,B,C,z*big,-w*z*big);bar(k,A,B,.095,0x4f96ff,fade*1.2);bar(k,A,B,.035,k.pearl,fade)}k.gleam(C,.45*size,0x3f86ff,fade*.8)}
        k.floor(p,.85*size,col,fade*q*.6,4,t);
      }
    },
    hit:{
      T:.36,give:.4,life:.75,
      pose(t,o,h){const s=bump(t,.14)*h.power;o.rz=.04*s*h.side;o.turn('neck_01','y',.16*s*h.side);o.turn('head','x',-.12*s);bend(o,TAIL.slice(0,4),'x',-.1*s)},
      draw(k,e,t){ // sand runs out of the place
        const f=1-ease((t-.6)/.4);shed(k,e.p,t*.65,e.seed,6,1,.075,.045,0xc49a58,0x2f5a9a,f);
        for(let i=0;i<4;i++){const x=(i-1.5)*.07;on(k,A,near(k,e.p,.3),x,0);B.copy(A).setY(max(.1,A.y-1.5*t));bar(k,A,B,.022,0xf0cf8c,f*.8)}
        k.haze(A.copy(e.p).setY(.1),t,e.seed,.45,0xcaa566,.6,3);
      }
    },
    death:{
      T:1.5,gate:.92,sink:1.06,lands:1.2,
      pose(q,o,F,t){ // it lies down as it has lain for four thousand years, and wears away
        const calm=ease(t/.3),wear=ease((t-.6)/.5);
        o.turn('head','x',-.12*calm+.4*wear);o.turn('neck_01','x',-.08*calm+.25*wear);o.y=-.1*wear;o.scale=1-.25*wear;
      },
      draw(k,e,t){
        const s=into(e,t,1.5),{p,col,size,seed}=e,up=ease(s/.42),fade=1-ease((s-1.02)/.38);
        // the pyramids behind it, for as long as it lasts
        for(let j=0;j<3;j++){
          const h=[1.5,1.05,.7][j]*size*up,x=[0,.95,-.85][j]*size,w=h*.78;
          C.copy(p).addScaledVector(k.view,-(.65+.1*j)*size).addScaledVector(k.right,x).setY(.06);D.copy(C).setY(h);
          A.copy(C).addScaledVector(k.right,-w);B.copy(C).addScaledVector(k.right,w);
          bar(k,A,D,.055,col,fade*up);bar(k,B,D,.055,col,fade*up);bar(k,C.addScaledVector(k.right,w*.28),D,.03,0xfff0c0,fade*up*.8);if(j)continue;
          k.gleam(D,.5*size,0xfff0c0,fade*up);
        }
        const run=s-.3;if(run<=0)return;
        for(let i=0;i<(k.lite?6:11);i++){ // and the sand runs down off its flanks
          const x=(k.rand(seed+i)-.5)*1.15*size,z=(k.rand(seed+i+20)-.5)*.5,h=(.35+.6*k.rand(seed+i+40))*size*(1-.55*between(s,.6,1.2)),l=ease((run-.25*k.rand(i+seed+60))/.2);
          A.copy(p).addScaledVector(k.right,x).addScaledVector(k.view,.35*size+z*.2).setY(h);B.copy(A).setY(max(.09,h*(1-l)));ribbon(k,(at,v)=>at.lerpVectors(A,B,v),.028*size,i%3?0xd8b26c:0xf4dca0,fade,2);
        }
        k.haze(A.copy(p).setY(.1),between(s,.4,1.45),seed,1.2*size,0xcaa566,.85,10);
        k.floor(p,1.1*size*ease(run/.6),0xb08a50,fade*.9,8,0,k.smoke);
      }
    }
  },

  // The heron on the first mound. Her blow is a beak with the sunrise behind it; her spell is the first morning; and she
  // burns on her own nest and leaves the egg.
  bennu:{
    col:0xffb27a,
    strike:{
      recover:.55,life:.6,lands:{attack:.33,attack2:.44,attack3:.5,attack4:.37},
      pose(p,o){
        const draw=swell(p,0,.66,.78,1),dart=swell(p,.8,1,1.08,2);
        o.rx=-.1*draw+.13*dart;o.z=-.04*draw+.1*dart;o.turn('neck_01','x',-.16*draw+.12*dart);o.turn('neck_04','x',.2*draw-.1*dart);wings(o,.35*draw-.16*dart,.25*dart);
      },
      mark(k,e,t){ // half a sun comes up out of a line of water
        const p=near(k,e.p),{size,col}=e,q=ease(t*4),fade=(1-t)**1.25,r=.3*size*q;
        on(k,C,p,0,-.12*size);
        k.curve((at,v)=>on(k,at,C,cos(v*PI)*r,sin(v*PI)*r),.075,k.pearl,fade*1.2,10);face(k);shape(k,C,r,6,x=>{H[0]=sqrt(max(0,1-x*x));H[1]=0},0xff7a30,fade*.9);
        for(let i=0;i<7;i++){const n=PI*(i+.5)/7,l=(i%2?.62:.86)*size*q;bar(k,on(k,A,C,cos(n)*r*1.25,sin(n)*r*1.25),on(k,B,C,cos(n)*l,sin(n)*l),.045,i%2?0xffd8a0:col,fade)}
        for(let i=0;i<3;i++){const l=(.66-.17*i)*size*q,y=-.05-.1*i;k.curve((at,v)=>on(k,at,C,(2*v-1)*l,y*size+.02*sin(v*14+t*16+i)),.036,i?0x8fd8ff:0xffe2b0,fade*1.1,6)}
        k.gleam(C,.8*size,col,fade*.6);k.lamp(C,col,fade*.7);
      }
    },
    cast:{
      recover:.95,after:1,lands:{cast:.62},
      pose(p,o){const open=swell(p,.1,.9,1.4,2);o.y=.1*open;o.rx=-.1*open;wings(o,.18*open,-.12*open);o.turn('head','x',-.16*open);o.turn('tail_01','x',.25*open)},
      draw(k,e,t){ // the first dawn, behind her, over the first water
        const s=t*e.life,{p,size,col}=e,up=ease(s/(e.contact*1.15)),fade=ease(s/.15)*(1-ease((t-.7)/.3)),r=.62*size;
        for(let i=0;i<3;i++){const g=(s*.75+i/3)%1;k.floor(p,(.35+1.35*g)*size,i%2?0x8fd8ff:col,fade*(1-g)*.9,7,s+i)}
        k.floor(p,1.25*size,0x123c52,fade*.7,8,s,k.smoke);
        C.copy(p).addScaledVector(k.view,-.6*size).setY((-.15+1.05*up)*size);
        for(let i=0;i<(k.lite?10:16);i++){
          const n=i*TAU/16*(k.lite?1.6:1)+s*.35,l=r*(1.45+(i%2?.3:.85)*up);B.set(0,0,0);on(k,A,C,cos(n)*r*1.12,sin(n)*r*1.12);on(k,B,C,cos(n)*l,sin(n)*l);
          if(A.y>.08&&B.y>.08){W.subVectors(B,A).cross(k.view).normalize().multiplyScalar(.07*size);W2.copy(W).multiplyScalar(.3);k.glow.strip(A,W,B,W2,i%2?0xffd8a0:col,fade*up*1.1,0,0)}
        }
        k.smoke.tile(C,k.right,k.up,r,r,0xff6a26,fade*.85,8);k.gleam(C,r*2.3,col,fade*.75);
        k.curve((at,v)=>{on(k,at,C,cos(v*6.5)*r,sin(v*6.5)*r);at.y=max(.07,at.y)},.075,0xfff0c8,fade*1.3,k.lite?26:22);k.lamp(D.copy(p).setY(size),col,1.5*fade*up);
        for(let i=0;i<8;i++){const u=(s*.8+k.rand(e.seed+i))%1,b=i*2.4+u*2;D.set(p.x+cos(b)*(.3+.6*u)*size,(.1+1.4*u)*size,p.z+sin(b)*(.3+.6*u)*size);k.gleam(D,.11,i%2?0xffe2b0:col,fade*sin(u*PI)*1.3)}
      }
    },
    hit:{
      T:.44,give:1,life:.9,
      pose(t,o,h){const s=bump(t)*h.power;o.rz=.1*s*h.side;o.y=.04*s;bend(o,SWAN,'z',.09*s*h.side);wings(o,.45*s,-.1*s)},
      draw(k,e,t){ // grey feathers, long and thin, each with one bright edge
        for(let i=0;i<(k.lite?3:5);i++){const j=e.seed+i*7.7,b=k.rand(j)*TAU,r=.65*(.4+.6*k.rand(j+1))*(1-(1-t)**3),n=j+.7*sin(t*7+j);
          C.set(e.p.x+cos(b)*r,max(.1,e.p.y+.25*k.rand(j+2)-(.45+.4*k.rand(j+3))*t*t),e.p.z+sin(b)*r);feather(k,C,.15*e.size,n,(1-t)**.6,i%2?0x7f93a8:0xe4e6e8)}
        k.gleam(e.p,.32,e.col,(1-t)**3*.8);
      }
    },
    death:{
      T:1.5,gate:.95,sink:1.05,lands:1.2,
      pose(q,o,F,t){
        const rise=swell(t,0,.24,.36,.62),fold=ease((t-.5)/.35);
        o.y=.08*rise;bend(o,SWAN,'x',-.07*rise);wings(o,.5*rise+.12*fold,-.35*fold);o.scale=1-.55*ease((t-.62)/.42);
      },
      draw(k,e,t){
        const s=into(e,t,1.5),{p,size,col,seed}=e,burn=ease((s-.12)/.3)*(1-ease((s-.95)/.3)),nest=ease(s/.3)*(1-ease((s-1.2)/.25));
        for(let i=0;i<(k.lite?8:14);i++){ // a nest of cinnamon and myrrh
          const b=i*2.4+seed,r=(.5+.1*(i%3))*size,h=.1+.05*(i%4);A.set(p.x+cos(b)*r,h,p.z+sin(b)*r);B.set(p.x+cos(b+.75)*r*.95,h+.09,p.z+sin(b+.75)*r*.95);wedge(k,A,B,.026,.012,i%3?0x6a3c1c:0x9a6a34,nest);
        }
        for(let i=0;i<7;i++){
          const b=i*TAU/7+seed,r=(.42-.24*ease((s-.4)/.6))*size,h=(.75+.7*k.rand(seed+i))*size*burn;
          k.curve((at,v)=>{const n=b+v*1.5+s*2,w=r*(1-.65*v);at.set(p.x+cos(n)*w+.05*sin(v*8-s*12+i),.1+h*v,p.z+sin(n)*w)},.2*size,i%2?0xff5a1c:col,burn*.95,k.lite?8:9,6,s+i);
        }
        k.floor(p,.95*size,0xff7a30,burn*.9,1);k.lamp(D.copy(p).setY(.5),col,1.6*burn);
        const egg=ease((s-.72)/.25)*(1-ease((s-1.28)/.2));
        if(egg>0){C.copy(p).setY((.24+.55*ease((s-.85)/.55))*size).addScaledVector(k.view,.25);face(k,PI/2);shape(k,C,.2*size*egg,6,x=>{H[0]=.72*sqrt(max(0,1-x*x))*(1-.16*x);H[1]=-H[0]},0xffe6b8,egg);k.gleam(C,.75*size,0xffc070,egg*1.1);k.gleam(C,.24*size,k.pearl,egg)}
      }
    }
  },

  // Khepri. The sun has weight here: it rolls, it scorches the floor, and at the end it goes out.
  scarab:{
    col:0xffd45c,
    strike:{
      recover:.55,life:.6,lands:{attack:.36,attack2:.4,attack3:.5,attack4:.36},
      pose(p,o){
        const brace=swell(p,0,.64,.76,1),shove=swell(p,.8,1,1.12,2);
        o.rx=.07*brace-.1*shove;o.z=-.04*brace+.14*shove;o.turn('case_L','z',.35*shove);o.turn('case_R','z',-.35*shove);o.turn('head','x',.16*brace-.16*shove);
      },
      mark(k,e,t){ // the winged sun, as it is cut over every temple door; high, so that the beetle does not stand on it
        const {size,col}=e,p=near(k,e.p,.7);p.y+=.5*size;
        const q=ease(t*4.5),fade=(1-t)**1.25,r=.19*size*(.6+.4*q);
        face(k);shape(k,p,r,6,x=>{H[0]=sqrt(max(0,1-x*x));H[1]=-H[0]},0xffa020,fade);k.curve((at,v)=>on(k,at,p,cos(v*6.5)*r*1.1,sin(v*6.5)*r*1.1),.05,k.pearl,fade*1.3,12);
        const n=k.lite?4:6;
        for(let w=-1;w<=1;w+=2)for(let i=0;i<n;i++){
          const a=.34-i*.21,l=(.95-.1*i)*size*q;on(k,A,p,w*r*1.15,(.07-.035*i)*size);on(k,B,p,w*(r+cos(a)*l*.82),(.07-.035*i)*size+sin(a)*l*.8);
          wedge(k,A,B,.022*size,.052*size,[0x1f5f8a,0xd89a2c,0x2a8a7a][i%3],fade);if(i<3)bar(k,A,B,.034,i%2?0x7fe0ff:col,fade*.9);
        }
        k.gleam(p,.65*size,col,fade*.8);k.sparks(p,t*.6,e.seed,col,.9,10,e.heading,.5);k.lamp(p,col,.8*fade);
      }
    },
    cast:{
      recover:.8,after:.7,life:.7,lands:{cast:.8},
      pose(p,o){
        const heave=swell(p,.1,.6,.72,1),push=swell(p,.75,1,1.25,2);
        o.rx=-.1*heave+.12*push;o.y=.05*heave;o.z=.12*push;o.turn('case_L','z',.7*push);o.turn('case_R','z',-.7*push);o.turn('hind_L','z',.35*push);o.turn('hind_R','z',-.35*push);
      },
      draw(k,e,t){ // it grows between the claws, then it rolls: over the one in front, and on
        const s=t*e.life,{p,to,size,col}=e,grow=ease(s/(e.contact*.55)),go=(s-e.contact*.5)/(e.contact*.5),fade=1-ease((t-.8)/.2);
        AIM.subVectors(to,p).setY(0);const far=AIM.length();if(far>.01)AIM.multiplyScalar(1/far);
        const start=min(.7*size,far*.6),roll=go<=0?start:start+(far-start)*(go<1?go*go*(1.6-.6*go):1+(go-1)*.75),r=.5*size*grow,turn=roll/max(.2,r);
        C.copy(p).addScaledVector(AIM,roll).setY(r+.06);
        // the groove it leaves
        if(roll>start+.05){A.copy(p).addScaledVector(AIM,start).setY(.085);B.copy(C).setY(.085);W.set(-AIM.z,0,AIM.x).multiplyScalar(.3*size);k.smoke.strip(A,W,B,W,0x1c0c06,.8*fade,.9*fade,9,0,0,0);W.multiplyScalar(.75);k.glow.strip(A,W,B,W,0xff6a1c,.12*fade,1.1*fade,0)}
        k.smoke.tile(C,k.right,k.up,r*1.12,r*1.12,0xff8a18,fade,8,floor(s*8));k.gleam(C,r*2.5,col,fade*.75);
        const n=k.lite?5:8;
        for(let i=0;i<n;i++){ // bands of fire round the ball turn over with it, so that it is seen to roll
          const b=i*PI/n+turn;
          k.curve((at,v)=>{const u=(v-.5)*PI,c=cos(u)*r*1.02,h=sin(b),f=cos(b);at.copy(C);at.x+=AIM.x*f*c-AIM.z*sin(u)*r;at.z+=AIM.z*f*c+AIM.x*sin(u)*r;at.y+=h*c;at.addScaledVector(k.view,.06)},.06*size,i%2?0xfff0b0:0xff7a20,fade*1.15,k.lite?6:7);
        }
        for(let i=0;i<9;i++){const b=i*TAU/9-turn*.6;on(k,A,C,cos(b)*r*1.05,sin(b)*r*1.05);on(k,B,C,cos(b+.22)*r*(1.4+.18*sin(s*19+i*2)),sin(b+.22)*r*(1.4+.18*sin(s*19+i*2)));if(B.y<.07)continue;W.subVectors(B,A).cross(k.view).normalize().multiplyScalar(.13*size);k.glow.strip(A,W,B,W2.copy(W).multiplyScalar(.15),i%2?0xff8a24:col,fade*grow,0,0)}
        k.floor(C,1.15*size*grow,0xff9a30,fade*.8,1);k.lamp(C,col,1.9*fade*grow);
        if(go>.1&&go<2.2)k.sparks(D.copy(C).setY(.12),(s*1.7)%.5,e.seed+floor(s*3.4),0xffa030,1.1,10,atan2(-AIM.z,-AIM.x),.9);
      },
      mark(k,e,t){ // pressed flat and glowing
        const {p,size,col}=e,f=(1-t)**1.3;
        k.floor(p,1.05*size,0x180a06,f,8,e.seed,k.smoke);k.floor(p,(.5+.8*ease(t*2.4))*size,col,f*1.1,7,t);k.cracks(D.copy(p).setY(.08),t,e.seed,.95*size,0xff8a24,k.lite?3:5);
        for(let i=0;i<5;i++){const b=i*TAU/5+e.seed,x=p.x+cos(b)*.36*size,z=p.z+sin(b)*.36*size;k.curve((at,v)=>at.set(x+.05*sin(v*7-t*14+i),.08+.7*size*v*f,z),.13,i%2?0xff6a1c:col,f*.9,6,6,t+i)}
      }
    },
    hit:{
      T:.32,give:.3,life:.5,
      pose(t,o,h){const s=bump(t,.18)*h.power;o.y=-.05*s;o.rz=.035*s*h.side;o.turn('case_L','z',-.08*s);o.turn('head','x',.3*s);o.turn('feeler_L','y',.5*s);o.turn('feeler_R','y',-.5*s)},
      draw(k,e,t){ // it glances off: one hard line along the shell, and enamel
        const f=(1-t)**1.5,w=e.seed%2?1:-1,p=near(k,e.p,.45);on(k,A,p,-w*.12,-.16);on(k,B,p,w*(.2+.75*ease(t*4)),.2+.5*ease(t*4));bar(k,A,B,.06,0x9ff0ff,f*1.3);bar(k,A,B,.022,k.pearl,f);
        k.gleam(p,.45,0x5fd8e8,(1-ease(t*3)));shed(k,e.p,t*.6,e.seed,8,1.35,.08,.045,0x1f6a7e,0xe0ae3c,1-ease((t-.6)/.4),4.9,e.heading,.5);
      }
    },
    death:{
      T:1.5,gate:.95,sink:1.06,lands:1.25,
      pose(q,o,F,t){
        const open=swell(t,0,.2,.4,.75),still=ease((t-.75)/.25);
        o.y=.08*open;o.turn('case_L','z',.8*open);o.turn('case_R','z',-.8*open);o.turn('hind_L','z',.5*open+.12*open*sin(t*60));o.turn('hind_R','z',-.5*open-.12*open*sin(t*60));o.rz=.06*still*F.side;
      },
      draw(k,e,t){ // the sun sets on it; then small ones, by the dozen, go to look for another
        const s=into(e,t,1.5),{p,size,col,seed}=e,set=ease((s-.16)/.62),a=ease(s/.14)*(1-ease((s-.72)/.16)),r=.5*size;
        if(a>0){
          C.copy(p).addScaledVector(k.view,-.62*size).setY((1.42-1.35*set)*size);const hot=set>.5?0xff5a24:col;
          k.gleam(C,r*2.1,hot,a*.75);k.curve((at,v)=>{on(k,at,C,cos(v*6.5)*r,sin(v*6.5)*r);at.y=max(.08,at.y)},.075,0xffe0a0,a*1.3,k.lite?24:20);
          for(let i=0;i<10;i++){const n=i*TAU/10+s,l=r*(1.3+.5*(1-set));on(k,A,C,cos(n)*r*1.1,sin(n)*r*1.1);on(k,B,C,cos(n)*l,sin(n)*l);if(B.y>.08&&A.y>.08)bar(k,A,B,.05,hot,a*(1-.5*set))}
          for(let i=0;i<4;i++){const l=r*(1.5-.28*i);A.copy(C).setY(.09+.075*i).addScaledVector(k.right,-l);B.copy(C).setY(.09+.075*i).addScaledVector(k.right,l);bar(k,A,B,.026,hot,a*set*.9)}
        }
        const n=k.lite?7:12,go=s-.58;
        if(go>0)for(let i=0;i<n;i++){
          const b=i*TAU/n+.3*k.rand(seed+i),g=clamp((go-.1*k.rand(seed+i+9))/.8);if(g<=0||g>=1)continue;
          const d=(.2+1.25*g)*size,w=b+.25*sin(g*14+i),f=min(1,6*(1-g))*min(1,g*8);
          A.set(p.x+cos(w)*d,.11,p.z+sin(w)*d);B.set(p.x+cos(w)*(d+.15*size),.11,p.z+sin(w)*(d+.15*size));wedge(k,A,B,.062*size,.05*size,i%2?0x1f6a7e:0x174a66,f);k.gleam(B,.1*size,col,f*1.1);
        }
        k.haze(A.copy(p).setY(.09),between(s,.6,1.4),seed,size,0x6a5638,.7,5);
      }
    }
  },

  // The river with teeth. He takes hold and rolls. His spell is the Nile itself opening its mouth under you.
  sobek:{
    col:0x6fd0b0,
    strike:{
      recover:.55,life:.65,lands:{attack:.33,attack2:.5,attack3:.43,attack4:.33},
      pose(p,o,a){
        const s=a.n%2?1:-1,low=swell(p,0,.66,.78,1),roll=swell(p,.8,1.02,1.18,2);
        o.y=-.03*low+.03*roll;o.z=.13*roll;o.rz=.26*s*roll;o.turn('jaw','x',.28*low);o.turn('head','z',.3*s*roll);bend(o,TAIL,'y',.08*s*(low-roll));
      },
      mark(k,e,t){ // the death roll: a corkscrew of brown water along the line of the bite
        const {p,size,col}=e,c=cos(e.heading),z=sin(e.heading),q=ease(t*3.4),fade=1-ease((t-.5)/.5),w=e.blow%2?1:-1;
        const screw=(at,v,ph,r)=>{const n=ph+w*(v*8+t*9),l=(v-.42)*1.5*size*q,b=r*size*sin(.35+v*2.5);at.set(p.x+c*l-z*cos(n)*b,max(.09,p.y+sin(n)*b),p.z+z*l+c*cos(n)*b)};
        E1.set(c,0,z);for(let i=0;i<2;i++)ribbon(k,(at,v)=>screw(at,v,i*PI,.44),.085*size,i?0x2f7a68:0x3c5f3c,fade,k.lite?22:20,E1);
        for(let i=0;i<2;i++)k.curve((at,v)=>screw(at,v,i*PI+.45,.47),.05,i?0xe0fff0:col,fade*1.2,14);
        for(let i=0;i<4;i++){screw(A,(i+.5)/4,i%2*PI+.2,.5);screw(B,(i+.5)/4,i%2*PI+.2,.24);wedge(k,A,B,.055*size,.004,0xfff6de,fade)}
        k.sparks(p,t*.65,e.seed,0xc8fff0,1.05,11);k.floor(p,(.4+.7*ease(t*2))*size,col,fade*.8,7,t);
      }
    },
    cast:{
      recover:.8,after:.85,life:.7,lands:{cast:.6},
      pose(p,o){
        const sink=swell(p,.1,.7,.85,1.05),up=swell(p,.88,1.02,1.25,2);
        o.y=-.08*sink+.05*up;o.rx=.05*sink-.1*up;o.turn('jaw','x',.4*sink);o.turn('neck_01','x',.1*sink-.2*up);bend(o,TAIL,'x',.06*sink-.03*up);
      },
      draw(k,e,t){ // two jaws as long as a boat come up out of the flood on either side, and meet
        const s=t*e.life,{p,to,size}=e,pool=ease(s/(e.contact*.6))*(1-ease((t-.8)/.2)),rise=ease((s-e.contact*.35)/(e.contact*.4)),shut=ease((s-e.contact*.78)/(e.contact*.24)),down=ease((s-e.contact-.28)/.42),fade=1-ease((t-.86)/.14);
        water(k,D.copy(to),1.25*size*pool,0x8fe8cc,pool,s);
        AIM.subVectors(to,p).setY(0).normalize();if(AIM.lengthSq()<.5)AIM.set(1,0,0);
        const L=1.02*size,open=1.12*(1-shut)+.1;
        if(rise>0)for(let w=-1;w<=1;w+=2){
          // hinged at the floor, each jaw a long shape from the hinge to the nostrils
          AX.copy(k.right).multiplyScalar(w*sin(open)).addScaledVector(k.Y,cos(open));AY.copy(k.right).multiplyScalar(-w*cos(open)).addScaledVector(k.Y,sin(open)); // AY points into the bite
          C.copy(to).setY(.06-(1-rise)*1.5*L-down*1.7*L).addScaledVector(k.right,w*.12*size).addScaledVector(k.view,.3).addScaledVector(AX,L*.62);
          const lift=C.y;if(lift+L*.6<0)continue;
          shape(k,C,L*.72,k.lite?6:9,x=>{const wide=.3-.19*x+(x>.5?.1*sin((x-.5)*6.3):0);H[1]=-wide-.09*abs(sin(x*14));H[0]=.02},w>0?0x2a4630:0x345638,fade);
          for(let i=0;i<(k.lite?5:7);i++){const x=-.55+i*(k.lite?.36:.25);A.copy(C).addScaledVector(AX,x*L*.72);B.copy(A).addScaledVector(AY,(i%2?.17:.26)*L);if(A.y<.08)continue;wedge(k,A,B,.055*L,.004,0xfff6de,fade)}
          B.copy(C).addScaledVector(AX,-.25*L).addScaledVector(AY,-.24*L);if(B.y>.1)k.gleam(B,.17*size,0xffd84a,fade*1.3);
        }
        if(shut>.9){const f=1-ease((s-e.contact)/.4);k.gleam(D.copy(to).setY(.6*size),.8*size,0xd8fff0,f*.9);k.lamp(D,0x8fe8cc,1.3*f)}
        k.sparks(D.copy(to).setY(.12),between(s,e.contact*.4,e.contact*.4+.8),e.seed,0xc8fff0,1.5,k.lite?14:18);
      },
      mark(k,e,t){ // the splash as it closes
        const {p,size}=e,f=(1-t)**1.3,n=k.lite?6:9;
        for(let i=0;i<n;i++){const b=i*TAU/n+e.seed,h=(.7+.5*k.rand(e.seed+i))*size*sin(clamp(t*1.25)*PI),r=(.3+.75*t)*size;k.curve((at,v)=>at.set(p.x+cos(b)*r*(.55+.6*v),.08+h*v*(1.35-.6*v),p.z+sin(b)*r*(.55+.6*v)),.075,i%2?0xe0fff4:0x7fdcc0,f,5)}
        k.floor(p,(.4+1.15*ease(t*1.8))*size,0xb8fff0,f,7,t);
      }
    },
    hit:{
      T:.44,give:.3,life:.7,
      pose(t,o,h){const s=bump(t,.2)*h.power;o.rz=.05*s*h.side;o.turn('neck_01','y',.18*s*h.side);o.turn('jaw','x',.35*s);bend(o,TAIL,'y',-.09*bump(t,.4)*h.power*h.side)},
      draw(k,e,t){const f=1-ease((t-.6)/.4);shed(k,e.p,t*.6,e.seed,7,1.1,.1,.05,0x35543a,0xc9a24a,f);k.sparks(e.p,t*.6,e.seed+3,0xb8fff0,.9,9);k.floor(e.p,(.3+.6*ease(t*1.8))*e.size,e.col,(1-t)*.6,7,t)}
    },
    death:{
      T:1.5,gate:.95,sink:.98,lands:.9,drop:1.3,
      pose(q,o,F,t){
        const last=swell(t,.05,.24,.36,.62),under=ease((t-.5)/.6);
        o.rx=-.1*last+.07*under;o.turn('neck_01','x',-.2*last);o.turn('jaw','x',.45*last);o.y=-.12*under;o.rz=.12*under*F.side;bend(o,TAIL,'y',.09*sin(t*8)*(1-under));
      },
      draw(k,e,t){ // the Nile rises for him, with its lotus open on it, and takes him home
        const s=into(e,t,1.5),{p,size,seed}=e,flood=ease(s/.55),fade=1-ease((s-1.15)/.3),r=1.45*size*flood;
        water(k,D.copy(p),r,0x8fe8cc,fade,s);
        for(let i=0;i<4;i++)k.curve((at,v)=>{const b=i*PI/2+v*1.9+s*1.1,d=r*(.55+.12*i);at.set(p.x+cos(b)*d,.12+.05*sin(v*12+s*9+i),p.z+sin(b)*d)},.055,i%2?0xe4fff4:0x7fdcc0,fade*.9,8);
        const n=k.lite?4:6;
        for(let i=0;i<n;i++){
          const b=i*TAU/n+seed-s*.45,d=(.72+.28*(i%2))*r,o1=ease((s-.3-i*.06)/.35);if(o1<=0)continue;
          C.set(p.x+cos(b)*d,.13+.02*sin(s*8+i),p.z+sin(b)*d);
          for(let j=0;j<7;j++){const g=(j-3)*.42*o1;on(k,B,C,sin(g)*.2*size,cos(g)*.2*size);wedge(k,C,B,.045*size,.006,j%2?0xf2a8c8:0xfde8f0,fade*o1)}
          k.gleam(on(k,A,C,0,.05),.13*size,0xffe08a,fade*o1);
        }
        const sun=swell(s,.05,.3,.5,1.05);if(sun>0){C.copy(p).setY((1.05-.75*ease((s-.35)/.65))*size).addScaledVector(k.view,.1);k.curve((at,v)=>on(k,at,C,cos(v*6.5)*.2*size,sin(v*6.5)*.2*size),.055,0xffd46a,sun*1.2,14);k.gleam(C,.5*size,0xffb84a,sun*.8)}
        k.haze(A.copy(p).setY(.12),between(s,.4,1.4),seed,1.1*size,0x9fd0c0,.35,5);
      }
    }
  },

  // Anansi keeps hornets in a gourd and every story in a box. The first is for his enemies; the second he spins them into.
  anansi:{
    col:0xffc95e,
    strike:{
      recover:.5,life:.7,lands:{attack:.36,attack2:.35,attack3:.44,attack4:.35},
      pose(p,o,a){
        const s=a.n%2?1:-1,back=swell(p,0,.62,.76,1),jab=swell(p,.78,1,1.1,2);
        o.rx=-.13*back+.1*jab;o.z=-.04*back+.12*jab;o.ry=.1*s*jab;o.turn('leg_L1_01','x',-.3*back);o.turn('leg_R1_01','x',-.3*back);o.turn('abdomen_01','x',-.2*back+.24*jab);o.turn('head','z',.14*s*jab);
      },
      mark(k,e,t){ // the hornets
        const {p,size,col}=e,n=k.lite?5:7,fade=1-ease((t-.68)/.32);
        for(let i=0;i<n;i++){
          const j=e.seed+i*3.3,sp=(k.rand(j)<.5?-1:1)*(9+4*k.rand(j+1)),path=(at,u)=>{const b=j+u*sp,r=(.62-.34*abs(sin(u*9+i)))*size;at.set(p.x+cos(b)*r,p.y+(.12+.36*sin(b*1.3+i))*size,p.z+sin(b)*r)};
          path(C,t);path(D,t-.018);
          k.curve((at,v)=>path(at,max(0,t-.1*(1-v))),.032,col,fade*.85,k.lite?3:4);
          A.copy(C);B.copy(C).lerp(D,1.6);wedge(k,B,A,.052*size,.018*size,0x2a1808,fade);on(k,B,C,0,.07*size);k.gleam(B,.1*size,0xfff0c0,fade*(.6+.5*sin(t*90+i)));k.gleam(C,.11*size,col,fade);
        }
        k.gleam(near(k,p),.45,col,(1-ease(t*3))*.9);
        for(let i=0;i<3;i++){const g=t*3-i*.7;if(g<=0||g>=1)continue;on(k,C,N,(i-1)*.2*size,(.1-.12*(i%2))*size);k.gleam(C,.26*size,0xff7a3a,(1-g)*1.2)}
      }
    },
    cast:{
      recover:.8,after:.25,life:1.15,lands:{cast:.62},
      pose(p,o){
        const spin=swell(p,.05,.8,.92,1.1),fling=swell(p,.88,1.02,1.25,2);
        o.rx=-.18*spin+.08*fling;o.y=.06*spin;o.turn('abdomen_01','x',.45*spin-.2*fling);o.turn('leg_L1_01','z',.35*spin);o.turn('leg_R1_01','z',-.35*spin);o.turn('head','x',.12*spin);
      },
      draw(k,e,t){ // eight lines out of his hands, each with something written on it
        const s=t*e.life,{p,to,size,col}=e,go=ease((s-e.contact*.3)/(e.contact*.66)),fade=1-ease((t-.68)/.32),n=k.lite?5:8;joint(e,'head',C,.1);if(go<=0)return;
        for(let i=0;i<n;i++){
          const b=i*TAU/n,r=.55*size;D.copy(to).addScaledVector(k.right,cos(b)*r).addScaledVector(k.Y,sin(b)*r*.8+.1);D.y=max(.08,D.y);
          const path=(at,v)=>{const u=v*go;at.lerpVectors(C,D,u);at.y+=.35*sin(u*PI)*(1+.5*sin(b))*size};
          k.curve(path,.03,i%2?0xfff6e0:0xf0dcb0,fade*1.2,6);path(A,1);k.gleam(A,.13*size,col,fade);
        }
      },
      mark(k,e,t){ // a web, properly made: guys to the floor, spokes, a spiral, and the stories hung in it
        const {p,size,col}=e,n=k.lite?6:9,rings=k.lite?3:4,q=ease(t*5),shut=ease((t-.1)/.2),fade=1-ease((t-.8)/.2),R=.92*size,top=p.y+.72*size,shake=.05*shiver(t,46);
        const spot=(out,i,v)=>{const b=i*TAU/n+.35,r=R*(1-.34*shut*sin(v*PI))*sqrt(max(0,1-v*v))*(.35+.65*q);return out.set(p.x+cos(b)*r+shake*cos(i),.08+(top-.08)*v,p.z+sin(b)*r)};
        for(let i=0;i<n;i++){
          for(let j=0;j<4;j++){spot(A,i,j/4*q);spot(B,i,(j+1)/4*q);bar(k,A,B,.05,0xfff8e8,fade)}
          for(let j=0;j<rings;j++){
            const g=ease((t-.05-.035*j-.006*i)*14);if(g<=0)continue;const v=.16+j*(k.lite?.27:.2);
            spot(A,i,v);spot(B,i+1,v);C.lerpVectors(A,B,.5);C.x+=(p.x-C.x)*.14;C.z+=(p.z-C.z)*.14;C.y-=.045*size;bar(k,A,C,.042,0xfff0d0,fade*g);bar(k,C,B,.042,0xfff0d0,fade*g);
          }
        }
        for(let i=0;i<(k.lite?3:5);i++){spot(D,i*2%n,.2+.15*i);D.addScaledVector(k.view,.06);const f=fade*ease((t-.2-.05*i)*8)*(.8+.3*sin(t*22+i*2));k.gleam(D,.17*size,col,f);sign(k,D,.075*size,GLYPHS[(e.seed+i)%8],.024,0xfff0c0,f)}
        k.gleam(D.set(p.x,top,p.z),.3*size,col,fade*(1-t));k.floor(p,R*1.15,col,fade*.35,1);
      }
    },
    hit:{
      T:.42,give:1.1,life:.6,
      pose(t,o,h){ // all eight legs go in at once
        const s=bump(t,.16)*h.power;o.y=-.09*s;o.ry=.2*s*h.side;bend(o,LEGS,'z',.24*s);bend(o,LEGS_R,'z',-.24*s);o.turn('head','x',.28*s);o.turn('abdomen_01','x',.3*s);
      },
      draw(k,e,t){ // hairs, a thread snapped, and a bell off his waistcoat
        const f=1-ease((t-.55)/.45);shed(k,e.p,t*.6,e.seed,9,1.15,.12,.009,0x2a1a10,0x8a5a2c,f,2.4,e.heading,.6);
        k.curve((at,v)=>on(k,at,near(k,e.p),(-.35+.75*v)*(1+t),.2*sin(v*8+t*18)*(1-t)+.25*v),.05,0xfff6e0,f,9);
        C.set(e.p.x+cos(e.heading+1)*.6*t,max(.13,e.p.y+.7*t-3*t*t),e.p.z+sin(e.heading+1)*.6*t);k.gleam(C,.15,e.col,f*1.2);
      }
    },
    death:{
      T:1.45,gate:.9,sink:1.02,lands:1.05,
      pose(q,o,F,t){ // jerked up on his own last thread, and let go
        const hung=swell(t,.02,.22,.44,.6);o.y=.42*hung;o.ry=F.side*3.2*ease(t/.7)*(1-.2*hung);bend(o,LEGS,'z',-.28*hung);bend(o,LEGS_R,'z',.28*hung);o.turn('abdomen_01','x',.3*hung);
      },
      draw(k,e,t){
        const s=into(e,t,1.45),{p,size,col,seed}=e,line=ease(s/.12),cut=ease((s-.46)/.3);
        C.set(p.x,(.95-.3*cut)*size,p.z);
        if(cut<1)k.curve((at,v)=>{at.set(p.x+.16*sin(v*10+s*16)*cut,0,p.z);at.y=C.y+(3-C.y)*v*line*(1-cut*.6)+cut*.9*v},.034,0xfff8e8,(1-cut)*1.3*line,10);
        if(s>.42&&s<.7)k.gleam(D.set(p.x,1.5*size,p.z),.42*size,k.pearl,1-(s-.42)/.28);
        // the box he bought from the sky god: the lid is off, and the stories go back out into the world
        const box=ease((s-.3)/.18)*(1-ease((s-1.12)/.25)),lid=ease((s-.5)/.16);
        if(box>0){
          const r=.24*size,F0=B0.copy(p).addScaledVector(k.view,.5*size).setY(.08);A.copy(F0).addScaledVector(k.right,-r);B.copy(F0).addScaledVector(k.right,r);A.y=B.y=.08+.14*size;wedge(k,A,B,.14*size,.14*size,0x7a4a1c,box);
          for(let i=0;i<4;i++){A.copy(F0).addScaledVector(k.right,(i/3*2-1)*r*.92).setY(.09);B.copy(A).setY(.08+.27*size);bar(k,A,B,.03,col,box)}
          A.copy(F0).addScaledVector(k.right,-r).setY(.08+.29*size);B.copy(A).addScaledVector(k.right,cos(lid*1.9)*2*r);B.y+=sin(lid*1.9)*2*r;wedge(k,A,B,.035*size,.035*size,0xa86a28,box);
          k.gleam(D.copy(F0).setY(.36*size),.7*size,col,box*lid);k.lamp(D,col,1.3*box*lid);
          const n=k.lite?7:12;
          for(let i=0;i<n;i++){const u=(s-.54-i*.026)/.62;if(u<=0||u>=1)continue;const b=seed+i*2.4+u*2.4,d=(.06+.95*u)*size;D.set(F0.x+cos(b)*d,(.32+1.35*u**.8)*size,F0.z+sin(b)*d);
            sign(k,D,(.06+.075*u)*size,GLYPHS[(seed+i)%8],.033,i%3?col:0xfff4d0,sin(u*PI)*1.5,.5*sin(u*6+i))}
        }
      }
    }
  },

  // Old, greedy, and quicker with a stick than he looks. Then he goes indoors.
  ijapa:{
    col:0xffa552,
    strike:{
      recover:.6,life:.65,lands:{attack:.42,attack2:.41,attack3:.43,attack4:.43},
      pose(p,o,a){
        const s=a.n%2?1:-1,sly=swell(p,0,.6,.74,1),knock=swell(p,.8,1,1.1,2);
        o.rz=.08*s*sly-.1*s*knock;o.rx=-.06*sly+.12*knock;o.y=-.03*sly;o.turn('neck_01','x',-.16*sly+.16*knock);o.turn('head','z',-.2*s*sly);
      },
      mark(k,e,t){ // a good crack on the head: a burst, a lump of stars going round
        const {p,size,col}=e,q=ease(t*7),f=1-ease((t-.2)/.35);on(k,C,near(k,p),0,.12*size);
        if(f>0)for(let i=0;i<9;i++){const n=i*TAU/9+.2,l=(i%2?.42:.66)*size*q;on(k,A,C,cos(n)*l*.35,sin(n)*l*.35);on(k,B,C,cos(n)*l,sin(n)*l);wedge(k,A,B,.075*size,.004,i%2?0xffd070:0xfff0c8,f)}
        k.gleam(C,.6*size,col,f*.9);
        const ring=ease((t-.12)*6)*(1-ease((t-.72)/.28)),y=p.y+.62*size;
        for(let i=0;i<4;i++){const b=i*PI/2+t*8;D.set(p.x+cos(b)*.42*size,y+.04*sin(b*2),p.z+sin(b)*.42*size);
          for(let j=0;j<5;j++){const n=j*TAU/5+PI/2+b;on(k,B,D,cos(n)*.13*size,sin(n)*.13*size);wedge(k,D,B,.042*size,.003,0xffd860,ring)}k.gleam(D,.16*size,col,ring*.6)}
        k.haze(p,t,e.seed,.45,0xb49468,.5,3);
      }
    },
    cast:{
      recover:.9,after:.95,wards:true,lands:{cast:.62},
      pose(p,o){
        const tuck=swell(p,.35,1,1.5,2);
        o.y=-.14*tuck;o.rx=.1*tuck;o.turn('neck_01','x',.35*tuck);o.turn('head','x',.3*tuck);o.turn('arm_L_01','z',-.3*tuck);o.turn('arm_R_01','z',.3*tuck);
      },
      draw(k,e,t){ // the shell he carries, grown to a house: plates come in from outside and lock, rim first
        const s=t*e.life,{p,size,col}=e,fade=1-ease((t-.78)/.22),R=.92*size;C.copy(p).setY(.08);
        const rows=k.lite?[[.32,5],[.95,3]]:[[.24,8],[.78,6],[1.28,2]];
        for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j][1];i++){
          const [lat,n]=rows[j],b=(i+.5*(j%2))*TAU/n+.2,g=ease((s-e.contact*(.28+.24*j)-.012*i)/.2);if(g<=0)continue;
          const r=R*(1.65-.65*g),c=cos(lat),h=sin(lat);D.set(C.x+cos(b)*c*r,C.y+h*r*1.12,C.z+sin(b)*c*r);
          AX.set(-sin(b),0,cos(b));AY.set(-cos(b)*h,c,-sin(b)*h);
          const w=R*[.36,.38,.36][j],lit=1+.8*max(0,1-abs(s-e.contact*(.5+.24*j))*9);
          W.copy(AX).multiplyScalar(w*.8);A.copy(D).addScaledVector(AY,-w*.7);B.copy(D).addScaledVector(AY,w*.7);k.smoke.strip(A,W,B,W,(i+j)%2?0x7a5a28:0x94703a,.6*fade*g,.6*fade*g,9,0,0,0);
          plate(k,D,w,.04,col,fade*g*lit);if(!k.lite&&j)plate(k,D,w*.55,.024,0xffe0a0,fade*g*.7);
        }
        const lock=s-e.contact;k.floor(p,1.12*R,col,fade*ease(s/.25)*.8,4,t);
        if(lock>0){const f=(1-ease(lock/.4));k.floor(p,(1+.7*ease(lock/.4))*R,0xffe0a0,f,7,s);k.gleam(D.copy(p).setY(.7*size),1.1*size,col,f*.6);k.lamp(D,col,f)}
      }
    },
    hit:{
      T:.48,give:.45,life:.5,
      pose(t,o,h){const s=bump(t,.15)*h.power;o.y=-.05*s;o.rz=.08*s*h.side;o.turn('neck_01','x',.3*s);o.turn('neck_02','x',.2*s);o.turn('spine_01','y',.12*s*h.side)},
      draw(k,e,t){ // one plate of the shell takes it
        const f=(1-t)**1.4,p=near(k,e.p,.42);face(k,e.heading);plate(k,p,.3*e.size*(1+.25*t),.055,e.col,f*1.4);plate(k,p,.17*e.size*(1+.5*t),.03,0xffe8b8,f*1.2);k.gleam(p,.4,e.col,(1-ease(t*3))*.8);
        shed(k,e.p,t*.55,e.seed,5,1,.06,.035,0x6a5028,0xb08a48,1-ease((t-.6)/.4));
      }
    },
    death:{
      T:1.5,gate:.98,sink:1.08,lands:1.15,
      pose(q,o,F,t){const totter=swell(t,0,.2,.3,.5);o.z=.6*ease((t-.35)/.35);o.rz=.18*sin(t*13)*totter;o.y=.03*totter;o.turn('head','x',-.3*totter);o.scale=1-.2*ease((t-.8)/.3)},
      draw(k,e,t){ // it broke once before, when he fell out of the sky. Every joint in it lights, and it comes apart again
        const s=into(e,t,1.5),{p,size,col,seed}=e,crack=ease((s-.3)/.25)*(1-ease((s-.66)/.1)),go=s-.62,n=k.lite?6:10;
        if(crack>0){C.copy(p).setY(.5*size).addScaledVector(k.view,.45*size);for(let i=0;i<3;i++){const b=i*TAU/3+.5;face(k,.2*i);plate(k,on(k,D,C,cos(b)*.24*size,sin(b)*.24*size),.23*size,.05,0xffe0a0,crack*1.3)}k.gleam(C,.7*size,col,crack*.7)}
        if(go>0){
          const f=1-ease((go-.45)/.35);
          for(let i=0;i<n;i++){
            const b=i*TAU/n+seed,v=(.7+.6*k.rand(seed+i)),d=(.2+1.5*v*(1-exp(-2.6*go))/2.6)*size,y=max(.11,.5*size+(1.6+k.rand(seed+i+5))*go-5.2*go*go),turn=y>.12?go*(6+3*k.rand(i))+i:i;
            D.set(p.x+cos(b)*d,y,p.z+sin(b)*d);AX.copy(k.right).multiplyScalar(cos(turn)).addScaledVector(k.up,sin(turn));AY.copy(k.up).multiplyScalar(cos(turn)).addScaledVector(k.right,-sin(turn)).multiplyScalar(.45+.5*abs(cos(turn*.7)));
            const r=.17*size;W.copy(AY).multiplyScalar(r*.85);W2.copy(AY).multiplyScalar(r*.45);A.copy(D).addScaledVector(AX,-r);B.copy(D).addScaledVector(AX,r);k.smoke.strip(A,W2,D,W,i%2?0x7a5a28:0xa8803c,f,f,9,0,0,0);k.smoke.strip(D,W,B,W2,i%2?0x7a5a28:0xa8803c,f,f,9,0,0,0);if(i%2)plate(k,D,r,.022,col,f*.9);
          }
          k.gleam(D.copy(p).setY(.4*size),.9*size,col,(1-ease(go/.35))*.9);k.haze(A.copy(p).setY(.1),clamp(go/.8),seed,.9*size,0xa88a5c,.7,6);
        }
      }
    }
  },

  // The thing in the Gambia river. Everything about it is mud, reeds, and air you should not breathe.
  ninki:{
    col:0xb6d95c,
    strike:{
      recover:.55,life:.7,lands:{attack:.36,attack2:.42,attack3:.37,attack4:.37},
      pose(p,o,a){
        const s=a.n%2?1:-1,coil=swell(p,0,.62,.76,1),whip=swell(p,.78,1,1.1,2);
        o.turn('neck_02','y',.16*s*coil-.12*s*whip);o.turn('neck_04','y',-.2*s*coil+.12*s*whip);o.turn('spine_03','y',.08*s*coil);o.z=.08*whip;bend(o,TAIL.slice(0,5),'y',.09*s*(whip-coil));
      },
      mark(k,e,t){ // mud flies, and reeds stand up out of the floor where it bit
        const {p,size,col}=e,q=ease(t*4),f=1-ease((t-.62)/.38),n=k.lite?6:9;
        k.floor(p,.72*size*q,0x232a14,f,8,e.seed,k.smoke);
        for(let i=0;i<n;i++){
          const b=i*2.4+e.seed,r=(.3+.3*k.rand(e.seed+i))*size,h=(.55+.5*k.rand(e.seed+i+9))*size*ease(t*5-.05*i),x=p.x+cos(b)*r,z=p.z+sin(b)*r,l=.16*sin(t*9+i);
          ribbon(k,(at,v)=>at.set(x+cos(b)*.18*v*v+l*v*v,.08+h*v,z+sin(b)*.18*v*v),.026*size,i%2?0x5d7a34:0x7f9a44,f,3);
          if(i%3===0){A.set(x+cos(b)*.18+l,.08+h*.92,z+sin(b)*.18);B.copy(A).setY(A.y+.17*size);wedge(k,A,B,.036*size,.03*size,0x6a3f1e,f)}
        }
        for(let w=-1;w<=1;w+=2)k.curve((at,v)=>on(k,at,near(k,p),w*(.4-.3*v*q)*size,(.45-.72*v*q)*size),.07,w>0?col:0xe8f6b0,(1-t)**1.6*1.3,7);
        shed(k,p,t*.65,e.seed,8,1.35,.08,.06,0x2c3018,0x4a4a24,f);
      }
    },
    cast:{
      recover:.9,after:1.05,lands:{cast:.85},
      pose(p,o){
        const fill=swell(p,.05,.6,.7,.95),blow=swell(p,.72,1,1.4,2);
        o.rx=-.06*fill+.07*blow;o.z=.07*blow;bend(o,SWAN,'x',-.07*fill+.05*blow);o.turn('head','x',.12*fill-.14*blow);o.turn('spine_04','x',-.08*fill);
      },
      draw(k,e,t){ // it breathes out, and the breath rolls, bubbles, and stays
        const s=t*e.life,{p,to,size,col,seed}=e,go=between(s,e.contact*.45,e.contact),fade=1-ease((t-.78)/.22),stay=s-e.contact*.9;joint(e,'head',C,.4);
        if(go>0&&stay<.35){
          const f=1-ease(stay/.35);
          for(let i=0;i<(k.lite?12:26);i++){const u=((i+.5)/(k.lite?12:26)+s*1.6)%1;if(u>go)continue;D.lerpVectors(C,to,u);const w=(.08+.36*u)*size,n=u*9-s*12+i;D.y+=.12*sin(u*PI)+cos(n)*w*.35;D.addScaledVector(k.right,sin(n)*w*.35);k.smoke.tile(D,k.right,k.up,.12+w*1.9,.1+w*1.6,i%3?0x8fae38:0x4c6424,f,2,s+i)}
          for(let i=0;i<(k.lite?4:8);i++){const u=(i/8+s*2.1)%1;if(u>go)continue;D.lerpVectors(C,to,u);D.y+=.2*sin(i*2.3+s*6)*u;D.addScaledVector(k.right,.25*sin(i*4.1)*u);k.gleam(D,(.12+.3*u)*size,col,f*.55)}
          k.gleam(C,.45*size,col,f*go);
        }
        if(stay>0){
          const q=ease(stay/.3),r=1.15*size*q;
          k.floor(to,r,0x1c2610,fade*.9,8,seed,k.smoke);k.floor(to,r*1.05,col,fade*.6,7,s);
          for(let i=0;i<(k.lite?6:11);i++){const b=i*2.4+s*(i%2?.7:-.5),d=r*(.2+.65*k.rand(seed+i)),h=(.15+.5*k.rand(seed+i+7))*size+.06*sin(s*3+i);D.set(to.x+cos(b)*d,h,to.z+sin(b)*d);const w=(.52+.26*k.rand(i+seed+3))*size*q;k.smoke.tile(D,k.right,k.up,w,w*.75,i%3?0x7d9c30:0xa8c448,.95*fade,2,s*.8+i)}
          for(let i=0;i<8;i++){const u=(s*1.1+k.rand(seed+i*5))%1,b=k.rand(seed+i*3)*TAU,d=r*.75*k.rand(seed+i*9),y=.1+.75*u*size,w=(.05+.07*u)*size;D.set(to.x+cos(b)*d,y,to.z+sin(b)*d).addScaledVector(k.view,.2);const f=fade*(u<.88?1:0);k.curve((at,v)=>on(k,at,D,cos(v*6.5)*w,sin(v*6.5)*w),.022,0xe8ffa0,f*1.2,6);if(u>=.88)k.gleam(D,.2*size,0xe8ffa0,fade*(1-u)*8)}
          // the sign of what it does to you
          k.lamp(D.copy(to).setY(.5),col,.8*fade);
        }
      }
    },
    hit:{
      T:.5,give:.65,life:.7,
      pose(t,o,h){const s=h.power*h.side;o.turn('neck_01','y',.16*s*bump(t,.15));o.turn('neck_03','y',.2*s*bump(t,.24));o.turn('neck_06','y',-.24*s*bump(t,.36));o.turn('spine_02','y',-.08*s*bump(t,.4));o.rx=-.04*h.power*bump(t,.2)},
      draw(k,e,t){const f=1-ease((t-.6)/.4);shed(k,e.p,t*.62,e.seed,9,1.15,.075,.055,0x2c3018,0x5f7a34,f);k.haze(e.p,t,e.seed,.5,0x7c9436,.6,4);k.sparks(e.p,t*.5,e.seed,e.col,.6,5)}
    },
    death:{
      T:1.5,gate:.95,sink:.86,lands:1.02,drop:1.6,
      pose(q,o,F,t){const up=swell(t,.02,.24,.4,.66),sink=ease((t-.5)/.6);bend(o,SWAN,'x',-.09*up);o.turn('head','x',-.2*up);o.y=-.1*sink;bend(o,TAIL.slice(0,5),'x',-.07*up);o.rz=.1*sink*F.side},
      draw(k,e,t){ // the swamp comes up and has it back; the reeds close, and the lights come out over them
        const s=into(e,t,1.5),{p,size,col,seed}=e,open=ease(s/.42),fade=1-ease((s-1.18)/.3),r=1.3*size*open,n=k.lite?10:18;
        k.floor(p,r,0x141a0c,fade,8,seed,k.smoke);k.floor(p,r*1.05,0x7f9a34,fade*.55,7,s);
        for(let i=0;i<n;i++){
          const b=i*TAU/n+.4*k.rand(seed+i),d=r*(.72+.24*k.rand(seed+i+30)),h=(.55+.75*k.rand(seed+i+9))*size*ease((s-.18-.015*i)/.4),lean=-.3*ease((s-.6)/.5),x=p.x+cos(b)*d,z=p.z+sin(b)*d,w=.05*sin(s*5+i);
          ribbon(k,(at,v)=>at.set(x+(cos(b)*lean+w)*v*v,.08+h*v,z+sin(b)*lean*v*v),.024*size,i%2?0x3f5a24:0x6f8a3a,fade,3);if(i%3!==0){A.set(x,.1+h*.15,z);B.set(x+.2*sin(i*2.7)+cos(b)*lean+w,.08+h*(.85+.3*k.rand(i)),z);wedge(k,A,B,.05*size,.004,i%2?0x6f9038:0x4c6a2a,fade)}
          if(i%3===0){A.set(x+cos(b)*lean+w,.08+h*.95,z+sin(b)*lean);B.copy(A).setY(A.y+.18*size);wedge(k,A,B,.038*size,.032*size,0x6a3f1e,fade)}
        }
        for(let i=0;i<7;i++){const u=(s*1.3+k.rand(seed+i*5))%1,b=k.rand(seed+i*3)*TAU,d=r*.6*k.rand(seed+i*9),w=.12*size*sin(u*PI);D.set(p.x+cos(b)*d,.12,p.z+sin(b)*d);k.curve((at,v)=>at.set(D.x+cos(v*PI)*w,.1+sin(v*PI)*w,D.z),.03,0xc8e878,fade*open*(1-u)*1.3,5)}
        for(let i=0;i<6;i++){const g=ease((s-.55-i*.05)/.25),b=i*2.4+s*1.3;D.set(p.x+cos(b)*.75*size,(.4+.45*k.rand(seed+i)+.35*between(s,.6,1.4))*size,p.z+sin(b)*.75*size);k.gleam(D,.2*size,col,g*fade*(.7+.4*sin(s*14+i*2)));k.gleam(D,.07*size,k.pearl,g*fade)}
      }
    }
  },

  // It hangs by its feet from the high branches, and its feet are iron.
  sasabonsam:{
    col:0xe0644a,
    strike:{
      recover:.5,life:.6,lands:{attack:.33,attack2:.35,attack3:.54,attack4:.46},
      pose(p,o,a){
        const s=a.n%2?1:-1,spread=swell(p,0,.64,.76,1),rip=swell(p,.78,1,1.12,2);
        o.y=.07*spread-.03*rip;o.rx=-.08*spread+.14*rip;o.ry=.14*s*(spread-rip);wings(o,.35*spread-.2*rip,.3*rip);o.turn('head','x',.14*rip);
      },
      mark(k,e,t){ // two iron hooks go in, and are pulled apart
        const p=near(k,e.p),{size,col}=e,q=ease(t*5),pull=ease((t-.2)/.35),fade=1-ease((t-.55)/.45);
        for(let w=-1;w<=1;w+=2){
          const x0=w*(.1+.3*pull)*size,y0=(.1-.14*pull)*size,hook=(at,v)=>{const n=v*4.1-1.1,r=.25*size;if(v<.42){const u=v/.42;on(k,at,p,x0+w*.25*size,y0+(.36-.36*u)*size*q+.05*(1-u))}else{const u=(v-.42)/.58*3.5;on(k,at,p,x0+w*cos(u)*r,y0-sin(u)*r)}};
          ribbon(k,hook,.048*size,0x33363e,fade,k.lite?18:13);k.curve((at,v)=>{hook(at,v);at.addScaledVector(k.right,-w*.02)},.03,0xc8d4e4,fade*.95,12);
          hook(A,1);k.gleam(A,.24*size,0xff4a30,fade*1.1);
          for(let i=0;i<2;i++)k.curve((at,v)=>on(k,at,p,w*(.06+(.3*pull+.05)*v)*size,(.12-.16*i-.1*v)*size+.03*sin(v*9)),.055,i?0xff8a5a:0xd8281c,fade*pull*1.2,5);
        }
        k.gleam(p,.6*size,col,(1-ease(t*3)));k.sparks(p,t*.6,e.seed,0xffb070,.85,8);
      }
    },
    cast:{
      recover:.75,after:.45,life:.85,lands:{cast:.85},
      pose(p,o){
        const fold=swell(p,.05,.55,.75,.95),drop=swell(p,.86,1.02,1.2,2);
        o.rx=.16*fold-.1*drop;wings(o,-.22*fold+.6*drop,.4*fold);o.turn('head','x',-.2*fold);o.y=.05*fold-.05*drop;
      },
      draw(k,e,t){ // over the one it has chosen, a branch; and something hanging from it, that lets go
        const s=t*e.life,{to,size}=e,grow=ease(s/(e.contact*.6)),fade=1-ease((t-.72)/.28),drop=ease((s-e.contact*.68)/(e.contact*.34)),top=1.82*size;
        C.copy(to).setY(top);
        ribbon(k,(at,v)=>on(k,at,C,(-1.25+2.1*v*grow)*size,(.16*sin(v*4)+.1*v)*size),.072*size,0x33231a,fade,8);
        for(let i=0;i<(k.lite?3:5);i++){const x=-.95+i*.4;if(x>-1.25+2.1*grow)continue;const l=(.42-.05*i)*size,w=i%2?1:-1;
          ribbon(k,(at,v)=>on(k,at,C,x*size+l*v*.8,(.08+w*.75*v*(1-.3*v))*l+.05),.026*size,0x4a3222,fade,3);
          for(let j=0;j<3;j++){on(k,A,C,x*size+l*(.3+.25*j)*.8,(.08+w*.55*(.3+.25*j))*l);on(k,B,A,.13*size*cos(j*2+i),.13*size*sin(j*2+i)-.05);wedge(k,A,B,.045*size,.004,j%2?0x3c5a2a:0x587a34,fade)}}
        if(grow>.4){ // the hanging shape: hooked feet, folded wings, two red eyes
          const y=(-.05-drop*1.5)*size,a=ease((grow-.4)*4)*(1-ease((drop-.75)/.25));on(k,D,C,.1*size,y-.48*size);AX.copy(k.up).negate();AY.copy(k.right);
          shape(k,D,.5*size,k.lite?6:10,hungEdge,0x2a1418,a);
          for(let w=-1;w<=1;w+=2){k.gleam(on(k,A,D,w*.065*size,-.37*size).addScaledVector(k.view,.1),.12*size,0xff3020,a*1.4)}
          if(drop>0)for(let i=0;i<4;i++){on(k,A,C,(i-1.5)*.13*size+.1*size,0);on(k,B,A,0,y);bar(k,A,B,.03,i%2?0xff8a5a:e.col,a*drop*.9)}
        }
      },
      mark(k,e,t){ // both feet
        const {p,size,col}=e,f=(1-t)**1.2,q=ease(t*6);k.floor(p,.95*size*q,0x140808,f,8,e.seed,k.smoke);
        for(let i=0;i<4;i++){const b=e.heading+PI/4+i*PI/2,c=cos(b),z=sin(b);ribbon(k,(at,v)=>{const u=v*3,r=(.2+.34*sin(u))*size*(1.35-.35*q);at.set(p.x+c*r,.12+(1.1-.36*u-.12*(1-cos(u)))*size,p.z+z*r)},.045*size,0x3a3d46,f,7);A.set(p.x+c*.27*size,.25*size,p.z+z*.27*size);k.gleam(A,.2*size,col,f)}
        k.gleam(near(k,p),.8*size,col,(1-ease(t*3)));k.cracks(D.copy(p).setY(.08),t,e.seed,.85*size,col,k.lite?3:4);
        drift(k,D.copy(p).setY(1.1*size),t*.85,e.seed,7,.95,.13,.05,0x3c5a2a,0x8a6a2c,f);k.haze(A.copy(p).setY(.1),t,e.seed,.8*size,0x5a4438,.6,5);
      }
    },
    hit:{
      T:.42,give:.8,life:.75,
      pose(t,o,h){const s=bump(t)*h.power;o.rx=-.1*s;o.ry=.14*s*h.side;o.turn(h.side>0?'wing_L_01':'wing_R_01','z',.45*s*h.side);o.turn('head','z',.3*s*h.side);o.turn('spine_02','x',-.14*s)},
      draw(k,e,t){drift(k,A.copy(e.p),t*.75,e.seed,5,.6,.2,.055,0x2a1614,0x5a2a24,1-ease((t-.55)/.45));k.sparks(e.p,t*.55,e.seed,0xff4a34,.8,8,e.heading,.6)}
    },
    death:{
      T:1.5,gate:.95,sink:1.04,lands:1.15,
      pose(q,o,F,t){const flail=swell(t,0,.18,.4,.66),shut=ease((t-.55)/.3);o.y=.12*flail;wings(o,.6*flail+.14*flail*sin(t*34)-.1*shut,-.2*shut);o.turn('head','x',-.35*flail);o.rz=.08*sin(t*17)*flail;o.scale=1-.3*ease((t-.7)/.4)},
      draw(k,e,t){ // the dark under its wings was bats
        const s=into(e,t,1.5),{p,size,seed}=e,n=k.lite?8:14;
        for(let i=0;i<n;i++){
          const u=(s-.24-i*.03)/.78;if(u<=0||u>=1)continue;
          const b=seed+i*2.4+u*3,d=(.15+1.15*u)*size,flap=sin(s*34+i*2),w=(.2+.1*k.rand(seed+i))*size,f=min(1,u*6)*(1-ease((u-.72)/.28));
          D.set(p.x+cos(b)*d,(.35+.35*k.rand(seed+i+4)+1.35*u*u+.3*u)*size,p.z+sin(b)*d);
          for(let v=-1;v<=1;v+=2){on(k,A,D,v*w*.5,w*(.18+.32*flap));wedge(k,D,A,.045*size,.085*size,0x1a0e12,f);on(k,B,A,v*w*.55,w*(-.1+.3*flap));wedge(k,A,B,.085*size,.004,0x241318,f)}
          if(i%2===0)k.gleam(D,.075*size,0xff4030,f*1.3);
        }
        k.haze(A.copy(p).setY(.55*size),between(s,.1,1.2),seed,.9*size,0x1c1014,.85,7);
        drift(k,B.copy(p).setY(1.7*size),s*.85,seed+5,k.lite?5:8,1.2,.13,.05,0x3c5a2a,0x8a6a2c,1-ease((s-1.1)/.35));
        if(s>.66)k.haze(C.copy(p).setY(.1),between(s,.66,1.45),seed+2,size,0x5a4438,.7,5);
      }
    }
  },

  // A woman of Do, in a buffalo's hide. The charge is the buffalo; the rest of it was always her.
  buffalo:{
    col:0xe8c48a,
    strike:{
      recover:.55,life:.6,lands:{attack:.38,attack2:.38,attack3:.42,attack4:.38},
      pose(p,o,a){
        const s=a.n%2?1:-1,drop=swell(p,0,.66,.8,1),hook=swell(p,.82,1,1.14,2);
        o.rx=.08*drop-.09*hook;o.y=-.03*drop+.04*hook;o.z=.12*hook;o.turn('neck_01','x',.1*drop-.12*hook);o.turn('head','z',.2*s*drop-.3*s*hook);
      },
      mark(k,e,t){ // the wide horns: down, out, and up at the tips, tossed from one side
        const p=near(k,e.p),{size,col}=e,s=e.blow%2?1:-1,q=ease(t*5),fade=1-ease((t-.45)/.55),lean=s*(.45-.8*ease(t*3));
        face(k,lean);const y0=(-.22+.3*ease(t*3))*size;
        for(let w=-1;w<=1;w+=2){
          const horn=(at,v)=>{const u=v*q;at.copy(p).addScaledVector(AX,w*(.06+.98*sin(u*1.75))*size*.8).addScaledVector(AY,y0+(-.34*sin(u*2.6)+.72*u*u*u)*size)};
          for(let i=0,n=k.lite?6:9;i<n;i++){horn(A,i/n);horn(B,(i+1)/n);wedge(k,A,B,.105*size*(1-i/n*.92),.105*size*(1-(i+1)/n*.92),0x3a3230,fade)}
          k.curve((at,v)=>{horn(at,v);at.addScaledVector(AY,.035)},.045,w>0?0xfff0d0:col,fade*1.2,10);horn(A,1);k.gleam(A,.3*size,col,fade);
        }
        for(let i=0;i<4;i++){const g=t*.6,b=e.seed+i*1.7;D.set(p.x+cos(b)*1.1*g,max(.12,p.y+(1+.3*i)*g-4.4*g*g),p.z+sin(b)*1.1*g);cowrie(k,D,.06*size,b+t*9,fade)}
        k.haze(A.copy(e.p).setY(.1),t,e.seed,.8*size,0xa8845a,.7,5);
      }
    },
    cast:{
      recover:.8,after:.85,life:.8,lands:{cast:.7},
      pose(p,o){
        const low=swell(p,.1,.7,.82,1),burst=swell(p,.84,1.02,1.3,2);
        o.rx=.09*low-.07*burst;o.z=.18*burst;o.y=-.04*low+.05*burst;o.turn('head','x',.2*low-.1*burst);
      },
      draw(k,e,t){ // she stands up out of it, arms wide; then the whole ghost herd goes by along the line
        const s=t*e.life,{p,to,size,col}=e,rise=ease(s/(e.contact*.75)),out=1-ease((s-e.contact*1.05)/.3),run=s-e.contact*.55,fade=1-ease((t-.82)/.18);
        if(out>0)spirit(k,E1.copy(p).setY((.6+.5*rise)*size).addScaledVector(k.view,.3),.5*size,rise*out,s,0xc890ff,0xffe2b0);
        AIM.subVectors(to,p).setY(0);const far=max(.6,AIM.length());AIM.normalize();if(AIM.lengthSq()<.5)AIM.set(0,0,1);
        if(run>0)for(let i=0;i<(k.lite?3:5);i++){
          const u=run/.42-i*.13;if(u<=0||u>=1.35)continue;const side=((i*2%5)-2)*.34*size,d=(far+1.1)*u,hop=.1*abs(sin(u*15+i)),f=fade*min(1,u*6)*(1-ease((u-1)/.35));
          C.copy(p).addScaledVector(AIM,d).setY((.62+hop)*size);C.x-=AIM.z*side;C.z+=AIM.x*side;face(k);
          for(let w=-1;w<=1;w+=2)k.curve((at,v)=>on(k,at,C,w*(.05+.42*sin(v*1.8))*size,(-.14*sin(v*2.6)+.4*v**3)*size),.075,i%2?0xc890ff:col,f*1.3,6);
          k.smoke.tile(on(k,A,C,0,-.16*size),k.right,k.up,.24*size,.3*size,0x24161c,f*.9,8,i);for(let w=-1;w<=1;w+=2)k.gleam(on(k,A,C,w*.09*size,-.1*size).addScaledVector(k.view,.05),.1*size,0xffd070,f*1.3);
          k.smoke.tile(D.copy(C).setY(.2*size).addScaledVector(AIM,-.3*size),k.right,k.up,.42*size,.3*size,0xa8845a,f*.6,2,s+i);
        }
      },
      mark(k,e,t){ // hoofprints, one after another, straight over the top
        const {p,size,col}=e,f=1-ease((t-.6)/.4),c=cos(e.heading),z=sin(e.heading);
        for(let i=0;i<6;i++){
          const g=(t-.055*i)*9;if(g<=0)continue;const l=(i-2.5)*.3*size,w=(i%2?.18:-.18)*size,hot=f*(1-.55*ease(g/4)),x=p.x+c*l-z*w,y=p.z+z*l+c*w,r=.17*size*(1+.6*(1-ease(g)));
          for(let h=-1;h<=1;h+=2)k.curve((at,v)=>{const n=v*2.7-1.35,a=r*cos(n)*1.15,b=h*(.035*size+r*.62*(.5+.5*sin(n+.2)));at.set(x+c*(a-.05)-z*b,.095,y+z*(a-.05)+c*b)},.085,i%2?0xffe0a8:col,hot*1.4,4);
        }
        k.gleam(near(k,p),.7*size,col,(1-ease(t*3))*.9);k.haze(A.copy(p).setY(.12),t,e.seed,size,0xa8845a,.85,7);k.cracks(D.copy(p).setY(.08),t,e.seed,.7*size,col,3);
      }
    },
    hit:{
      T:.38,give:.3,life:.65,
      pose(t,o,h){const s=bump(t,.18)*h.power,w=shiver(t,26)*ease(t*7)*h.power;o.rz=.03*s*h.side;o.turn('neck_01','x',.1*s);o.turn('head','z',.2*w*h.side);o.turn('head','x',.14*s);bend(o,TAIL.slice(0,4),'z',.22*w)},
      draw(k,e,t){const f=1-ease((t-.6)/.4);for(let i=0;i<4;i++){const g=t*.62,b=e.seed+i*1.7;D.set(e.p.x+cos(b)*1.2*g,max(.12,e.p.y+(.9+.35*i)*g-4.4*g*g),e.p.z+sin(b)*1.2*g);cowrie(k,D,.065*e.size,b+t*10,f)}shed(k,e.p,t*.6,e.seed,6,1,.09,.015,0x2a1c14,0x4a3020,f,2.6);k.haze(e.p,t,e.seed,.45,0x8a6a48,.5,3)}
    },
    death:{
      T:1.5,gate:.95,sink:1.06,lands:1.2,
      pose(q,o,F,t){const stop=swell(t,0,.18,.34,.6),knees=ease((t-.4)/.35);o.rx=-.06*stop;o.turn('neck_01','x',-.2*stop+.14*knees);o.turn('head','x',-.16*stop);o.scale=1-.16*ease((t-.75)/.35)},
      draw(k,e,t){ // the hide falls, and she gets up out of it and goes
        const s=into(e,t,1.5),{p,size,col,seed}=e,up=ease((s-.28)/.95),a=ease((s-.28)/.25)*(1-ease((s-1.12)/.32));
        if(a>0){C.copy(p).setY((.5+.5*up)*size).addScaledVector(k.view,.35);spirit(k,C,.58*size,a,s,0xc890ff,0xffe2b0);k.lamp(C,0xd8a8ff,1.3*a);k.floor(p,1.05*size,0xc890ff,a*.7,4,s*.4)}
        const go=s-.4;if(go>0){const f=1-ease((go-.7)/.3);for(let i=0;i<(k.lite?6:10);i++){const b=seed+i*2.4,v=.8+.8*k.rand(seed+i),g=go*.9,y=.7*size+(1.1+k.rand(i+seed))*g-4.6*g*g;D.set(p.x+cos(b)*v*g,max(.12,y),p.z+sin(b)*v*g);cowrie(k,D,.062*size,y>.12?b+go*10:b,f)}}
        if(s>.7)k.haze(A.copy(p).setY(.1),between(s,.7,1.45),seed,1.15*size,0x9a7850,.8,8);
      }
    }
  },

  // It swallowed every living thing but one woman. Even its hurts go inward. And one day someone cut it open.
  kholumolumo:{
    col:0xd9b48c,
    strike:{
      recover:.6,life:.65,lands:{attack:.42,attack2:.42,attack3:.42,attack4:.42},
      pose(p,o){
        const suck=swell(p,.05,.66,.8,1),clap=swell(p,.82,1,1.15,2);
        o.rx=-.08*suck+.1*clap;o.z=.1*clap;o.y=.03*suck-.04*clap;o.turn('jaw','x',.34*suck);o.turn('neck_01','x',-.12*suck+.16*clap);
      },
      mark(k,e,t){ // a mouth, all lip and dark, shuts on it from every side
        const p=near(k,e.p),{size,col}=e,shut=ease(t*3.6),fade=1-ease((t-.42)/.38),rx=.62*size*(1-.18*shut),ry=.55*size*(1-shut)+.035*size;
        face(k);shape(k,p,rx*.92,8,x=>{H[0]=ry/rx*sqrt(max(0,1-x*x));H[1]=-H[0]},0x1a080a,fade);
        for(let w=-1;w<=1;w+=2){
          ribbon(k,(at,v)=>{const n=v*PI;on(k,at,p,cos(n)*rx,w*(sin(n)*ry+.05*size*sin(n))+(.2*cos(n)**2-.08)*size*shut)},.085*size,w>0?0x9a6a58:0x84584a,fade,10);
          for(let i=0;i<4;i++){const x=(i-1.5)*.3*rx,y=w*ry*sqrt(1-(x/rx)**2);wedge(k,on(k,A,p,x,y),on(k,B,p,x,y-w*min(.15*size,ry*.9+.03)),.062*size,.045*size,0xf0e0c0,fade)}
        }
        for(let i=0;i<8;i++){const n=i*TAU/8+e.seed,g=clamp(t*3.2),d=(1.15-.75*g)*size;if(g<1)k.dash(on(k,A,p,cos(n)*(d+.3),sin(n)*(d+.3)),on(k,B,p,cos(n)*d,sin(n)*d),.05,col,1.2*sin(g*PI))}
        k.gleam(p,.7*size,col,swell(t,.2,.3,.32,.6)*.8);k.haze(e.p,t,e.seed,.55,0x8a6a52,.5,3);
      }
    },
    cast:{
      recover:.95,after:.95,wards:true,lands:{cast:.7},
      pose(p,o){
        const wide=swell(p,.1,.7,1.15,1.5),full=swell(p,1.1,1.5,1.7,2);
        o.rx=-.08*wide;o.y=.04*wide-.04*full;o.turn('jaw','x',.34*wide);o.turn('neck_01','x',-.1*wide+.14*full);bend(o,SPINE,'x',-.03*wide+.04*full);
      },
      draw(k,e,t){ // everything loose for two squares round goes down its throat
        const s=t*e.life,{p,size,col,seed}=e,a=ease(s/.18)*(1-ease((t-.74)/.26));joint(e,'jaw',C,.1);C.addScaledVector(k.view,.12);
        for(let i=0;i<(k.lite?5:7);i++)k.curve((at,v)=>{const u=v,b=i*TAU/7*(k.lite?1.4:1)+seed+(1-u)*2.6-s*4.2,r=1.55*size*(1-u)**1.35;at.set(C.x+(p.x-C.x)*(1-u)+cos(b)*r,.1+(C.y-.1)*u*u,C.z+(p.z-C.z)*(1-u)+sin(b)*r)},i%2?.055:.12*size,i%2?0xfff0d8:col,a*(i%2?1:.8),k.lite?9:11,i%2?0:6,s+i);
        for(let i=0;i<(k.lite?9:16);i++){ // stones, leaves, and light off its enemies' blows
          const u=(s*1.05+k.rand(seed+i))%1,b=seed+i*2.4+u*3.4,r=1.45*size*(1-u)**1.2;D.set(C.x+(p.x-C.x)*(1-u)+cos(b)*r,.12+(C.y-.12)*u*u+.1*sin(u*PI),C.z+(p.z-C.z)*(1-u)+sin(b)*r);
          on(k,B,D,.08*size*cos(b*3),.08*size*sin(b*3));wedge(k,D,B,.04*size*(1.1-u),.03*size*(1.1-u),i%3?0x7a6048:0x56683c,a*min(1,8*(1-u)));if(i%4===0)k.gleam(D,.14*size,col,a);
        }
        k.floor(p,1.5*size,0x1a100c,a*.65,8,seed,k.smoke);for(let i=0;i<3;i++){const g=1-(s*1.4+i/3)%1;k.floor(p,1.5*size*g,col,a*(1-g)*1.2,7,s+i)}
        const belly=swell(s,e.contact*.8,e.contact*1.25,e.contact*1.6,e.life);joint(e,'spine_02',D);k.gleam(D.addScaledVector(k.view,.4*size),.95*size,0xffb060,belly*.8);k.lamp(D,0xffb060,belly*1.2);
      }
    },
    hit:{
      T:.55,give:.25,life:.55,
      pose(t,o,h){const s=bump(t,.22)*h.power,w=sin(t*15)*(1-t)**2*ease(t*6)*h.power;bend(o,SPINE,'z',.05*w*h.side);o.rz=.035*w*h.side;o.y=-.03*s;o.turn('neck_01','y',.1*s*h.side)},
      draw(k,e,t){ // the blow is drawn in where it landed, and the flesh closes over it
        const p=near(k,e.p,.42),f=1-ease((t-.65)/.35),r=.62*(1-ease(t*1.5))*e.size;face(k);
        for(let i=0;i<3;i++){const g=r*(1-.27*i);if(g>.03)k.curve((at,v)=>on(k,at,p,cos(v*6.5)*g,sin(v*6.5)*g*.85),.055,i%2?0xfff0d8:e.col,f,12)}
        k.gleam(p,.32,0xffc88a,swell(t,.35,.55,.6,1)*1.1);k.haze(e.p,t,e.seed,.4,0x8a6a52,.45,3);
      }
    },
    death:{
      T:1.5,gate:.98,sink:1.1,lands:1.15,
      pose(q,o,F,t){const swell_=bump(t/.6,.5);o.y=.05*swell_;o.rz=.05*sin(t*22)*swell_;bend(o,SPINE,'x',-.06*swell_);o.turn('jaw','x',.45*swell_);o.turn('neck_01','x',-.16*swell_);o.scale=1-.38*ease((t-.62)/.45)},
      draw(k,e,t){ // light down the length of its belly; and out they all walk, the people and the cattle
        const s=into(e,t,1.5),{p,size,seed}=e,slit=ease((s-.12)/.24)*(1-ease((s-1.02)/.3)),wide=ease((s-.34)/.3);
        C.copy(p).setY(.42*size).addScaledVector(k.view,.55*size);
        if(slit>0){
          face(k,.12);shape(k,C,.6*size*slit,k.lite?6:9,x=>{H[0]=(.05+.34*wide)*(1-x*x);H[1]=-H[0]},0xffc060,slit);
          for(let w=-1;w<=1;w+=2)k.curve((at,v)=>{const x=2*v-1;at.copy(C).addScaledVector(AX,x*.6*size*slit).addScaledVector(AY,w*(.05+.34*wide)*(1-x*x)*.6*size)},.055,0xfff4d8,slit*1.3,9);
          k.gleam(C,.9*size,0xffa040,slit*.4);k.lamp(C,0xffc878,1.8*slit);
        }
        const n=k.lite?6:11;
        for(let i=0;i<n;i++){
          const g=(s-.42-.035*i)/.72;if(g<=0||g>=1)continue;
          const x=(i/(n-1)-.5)*2.5*size*ease(g*1.2),f=min(1,g*7)*min(1,(1-g)*5),step=abs(sin(g*22+i))*.04,cow=i%3===1,h=(cow?.2:.31)*size,wy=x<0?-1:1;
          D.copy(p).addScaledVector(k.view,(.6+.75*g)*size).addScaledVector(k.right,x).setY(.09+step);
          if(cow){on(k,A,D,-.14*size,h*.85);on(k,B,D,.14*size,h*.85);wedge(k,A,B,.075*size,.065*size,0xc87a34,f);for(let v=-1;v<=1;v+=2)bar(k,on(k,A,D,v*.11*size,h*.8),on(k,B,D,v*.11*size+.03*sin(g*22+i),0),.034,0xffd890,f);on(k,A,D,wy*.2*size,h*1.25);k.gleam(A,.1*size,0xfff0c8,f);bar(k,on(k,A,D,wy*.15*size,h*1.75),on(k,B,D,wy*.25*size,h*1.75),.022,0xfff0c8,f)}
          else{on(k,A,D,0,0);on(k,B,D,0,h);wedge(k,A,B,.085*size,.035*size,[0xe08a3c,0xc85a3a,0xf0c060][i%3],f);on(k,A,D,0,h);on(k,B,D,0,h+.1*size);wedge(k,A,B,.036*size,.036*size,0x5a3018,f);k.gleam(on(k,A,D,0,h*.6),.34*size,0xffc060,f*.4);bar(k,on(k,A,D,0,h*.85),on(k,B,D,.13*size*wy,h*(.6+.6*max(0,sin(g*8+i)))),.03,0xfff0c8,f)}
        }
        if(s>.66)k.haze(A.copy(p).setY(.1),between(s,.66,1.45),seed,1.05*size,0x7a6250,.65,6);
      }
    }
  },

  // One side of a man, hopping; the other side is there, but nobody has seen it. Half of all it does is drawn; the rest is only
  // where the dust jumps.
  'hai-uri':{
    col:0xd8d2c0,
    strike:{
      recover:.5,life:.6,lands:{attack:.4,attack2:.52,attack3:.58,attack4:.4},
      pose(p,o,a){
        const s=a.n%2?1:-1,crouch=swell(p,0,.4,.5,.7),hop=swell(p,.45,.78,.82,1.04),land=swell(p,.86,1.02,1.12,2);
        o.y=-.06*crouch+.2*hop-.04*land;o.rz=.1*s*(crouch-land);o.ry=.3*s*hop;o.rx=.07*crouch+.1*land;o.z=.08*land;o.turn('head','x',-.14*crouch+.16*land);bend(o,['pelt_R_01','pelt_L_01'],'x',-.35*hop+.2*land);o.turn('flap_01','x',-.3*hop);
      },
      mark(k,e,t){ // three claws you can see, from one side; three you can only see the wind of, from the other
        const p=near(k,e.p),{size,col}=e,w=e.blow%2?1:-1,q=ease(t*5.5),fade=(1-t)**1.3;
        for(let i=0;i<3;i++){
          const claw=(at,v,s)=>on(k,at,p,s*(.62-.68*v+.1*i)*size,(.5-.22*i-.6*v+.24*sin(v*PI))*size);
          ribbon(k,(at,v)=>claw(at,v*q,w),.045*size*(1-.2*i),0x3a3228,fade,7);k.curve((at,v)=>claw(at,v*q,w),.055,i===1?k.pearl:col,fade*1.25,7);
          for(let j=0;j<4;j++){const u=(t-.14-.03*j)*5;if(u<=0)continue;claw(D,j/3.4,-w);k.smoke.tile(D,k.right,k.up,(.035+.075*u*.5)*size,(.03+.05*u*.5)*size,0xd8c8a0,.75*fade*max(0,1-u*.3),8,i+j)}
        }
        on(k,A,p,0,.55*size);on(k,B,p,0,-.5*size);bar(k,A,B,.026,k.pearl,(1-ease(t*3)));k.haze(A.copy(e.p).setY(.09),t,e.seed,.5*size,0xc0a878,.6,3);
      }
    },
    cast:{
      recover:.75,after:.75,lands:{cast:.6},
      pose(p,o){const split=swell(p,.15,.92,1.1,2);o.rz=.2*split;o.x=.1*split;o.y=.05*split;o.ry=.05*sin(p*26)*split;o.turn('head','z',-.3*split);o.turn('arm_R_01','z',.35*split);o.turn('nub','z',.3*split)},
      draw(k,e,t){ // the outline of its other side comes loose in dashes, steps away, and leaves one-footed prints
        const s=t*e.life,{p,size,col}=e,a=ease(s/(e.contact*.6))*(1-ease((t-.72)/.28)),off=.95*size*ease((s-e.contact*.45)/(e.contact*.65)),hop=.16*abs(sin(off/size*PI*2))*size,seen=ease((s-e.contact*.9)/.2);
        for(let h=0;h<2;h++){
          const w=h?1:-1;C.copy(p).setY(.7*size+(h?hop:0)).addScaledVector(k.right,h?off:0).addScaledVector(k.view,.2);
          half(k,C,.66*size,w,h?0xfff0c8:col,a*(h?.35+.65*seen:.5),h?.05:.03);
          if(h){on(k,A,C,0,.62*size);on(k,B,C,0,-.6*size);bar(k,A,B,.02,k.pearl,a*(1-seen));k.gleam(on(k,A,C,.09*size,.46*size),.13*size,0xffe08a,a*seen*1.3)}
        }
        for(let i=0;i<4;i++){const x=(i+.6)*.25*size;if(x>off)continue;D.copy(p).addScaledVector(k.right,x).setY(.09);k.floor(D,.15*size,0x3a2e20,a,8,i,k.smoke);k.haze(D,clamp((off-x)*1.6),e.seed+i,.3*size,0xc0a878,.6,2)}
      }
    },
    hit:{
      T:.46,give:1.3,life:.6,
      pose(t,o,h){const s=bump(t,.18)*h.power,w=sin(t*13)*(1-t)*ease(t*6)*h.power;o.ry=.5*s*h.side;o.rz=.14*w;o.y=.1*abs(sin(t*TAU))*(1-t)*h.power;o.turn('arm_R_01','z',.5*s);o.turn('head','z',.3*w);o.turn('flap_01','x',-.4*s)},
      draw(k,e,t){ // half the blow lands. The other half goes on through the place where nobody is
        const p=near(k,e.p),f=(1-t)**1.4,l=ease(t*4);for(let i=0;i<3;i++){const y=(i-1)*.13;bar(k,on(k,A,p,.03,y),on(k,B,p,.03+.6*l,y+.08*i*l),.03,e.col,f);for(let j=0;j<3;j++){on(k,D,p,-(.12+.2*j)*l,y);k.smoke.tile(D,k.right,k.up,.05,.03,0xc8b488,f*.8,8,j+i)}}
        shed(k,e.p,t*.55,e.seed,5,1,.07,.03,0x6a543a,0xd8c8a0,1-ease((t-.6)/.4));k.haze(A.copy(e.p).setY(.08),t,e.seed,.45,0xc0a878,.55,3);
      }
    },
    death:{
      T:1.45,gate:.9,sink:1.02,lands:1.25,
      pose(q,o,F,t){const hop=abs(sin(clamp(t/.5)*PI*2))*(1-ease((t-.4)/.1)),over=ease((t-.42)/.3);o.y=.12*hop;o.rz=F.side*.14*sin(t*12)*(1-over);o.ry=.4*over*F.side;o.turn('arm_R_01','z',.5*hop);o.turn('head','x',-.25*hop+.2*over)},
      draw(k,e,t){ // for once both sides show: the unseen one stands a moment, whole, and is blown away as sand
        const s=into(e,t,1.45),{p,size,col}=e,a=ease((s-.2)/.18),go=ease((s-.55)/.55),fade=1-ease((s-.95)/.3);
        half(k,C.copy(p).setY(.74*size).addScaledVector(k.view,.12),.7*size,-1,0xfff0c8,a*(1-ease(go*2.2)),.05);
        for(let i=0,n=k.lite?14:30;i<n;i++){ // from the head down, it goes to sand
          const v=i/n,x=1-2*v,blow=max(0,go*1.6-v*.6);if(blow<=0)continue;const f=a*fade*min(1,blow*6);
          on(k,D,C,-(halfAt(x)*k.rand(i+e.seed)+.02)*.7*size-blow*(.4+.7*k.rand(i))*size,x*.7*size+blow*(.2+.5*k.rand(i*3))*size+.05*sin(s*12+i));
          k.smoke.tile(D,k.right,k.up,(.09+.08*blow)*size,(.05+.05*blow)*size,i%3?0xd8c290:0xa88a58,f*.85,8,i);if(i%4===0)k.gleam(D,.12*size,col,f);
        }
        if(s>.62)k.haze(A.copy(p).setY(.1),between(s,.62,1.3),e.seed,.85*size,0xc0a878,.7,6);
      }
    }
  },

  // The first elephant, and the first snake, before the gods thought better of it. It sleeps on diamonds, down a hole.
  grootslang:{
    col:0xbfe0ff,
    strike:{
      recover:.6,life:.65,lands:{attack:.42,attack2:.42,attack3:.44,attack4:.42},
      pose(p,o,a){
        const s=a.n%2?1:-1,rear=swell(p,0,.66,.78,1),fall=swell(p,.8,1,1.14,2);
        bend(o,REAR,'x',-.035*rear+.03*fall);bend(o,TRUNK,'x',-.16*rear);o.turn('head','z',.14*s*fall);o.turn('ear_L_01','y',-.4*fall);o.turn('ear_R_01','y',.4*fall);bend(o,COIL,'y',.05*s*(rear-fall));
      },
      mark(k,e,t){ // two long tusks cross in the middle of it, and what they strike is not flint
        const p=near(k,e.p),{size,col}=e,q=ease(t*5),fade=1-ease((t-.5)/.5);
        for(let w=-1;w<=1;w+=2){
          const tusk=(at,v)=>{const u=v*q;on(k,at,p,w*(.66-1.02*u+.12*sin(u*PI))*size,(-.44+.98*u-.42*sin(u*PI))*size)};
          for(let i=0,n=k.lite?6:9;i<n;i++){tusk(A,i/n);tusk(B,(i+1)/n);wedge(k,A,B,.095*size*(1-.9*i/n),.095*size*(1-.9*(i+1)/n),0xf6ecd2,fade)}
          k.curve((at,v)=>{tusk(at,v);at.addScaledVector(k.right,w*.05)},.04,col,fade*1.1,9);
        }
        for(let i=0;i<(k.lite?4:6);i++){const g=t*.65,b=e.seed+i*2.4,v=.9+.6*k.rand(e.seed+i);D.set(p.x+cos(b)*v*g,max(.13,p.y+(1.1+k.rand(i+e.seed))*g-4.4*g*g),p.z+sin(b)*v*g);diamond(k,D,(.075+.04*k.rand(i))*size,b+t*7,fade)}
        k.gleam(p,.6*size,0xeaf6ff,(1-ease(t*3))*1.1);k.sparks(p,t*.6,e.seed,0xeaf6ff,.9,7);
      }
    },
    cast:{
      recover:.85,after:.9,life:.6,lands:{cast:.72},
      pose(p,o){
        const tower=swell(p,.1,.8,.92,1.1),down=swell(p,.9,1.06,1.3,2);
        o.y=.04*tower;bend(o,REAR,'x',-.04*tower+.05*down);bend(o,COIL,'y',.06*sin(p*8)*tower);o.turn('ear_L_01','y',-.5*tower);o.turn('ear_R_01','y',.5*tower);
      },
      draw(k,e,t){ // the floor falls in under them: a shaft with stones for a rim, stars of diamond in it, and a tail
        const s=t*e.life,{to,size,seed,col}=e,open=ease((s-e.contact*.4)/(e.contact*.62))*(1-ease((t-.84)/.16)),r=1.02*size*open;if(open<=0)return;
        k.floor(to,r*1.55,0x02030a,1,8,seed,k.smoke);k.floor(to,r*1.18,0x02030a,1,8,seed+2,k.smoke);k.floor(to,r*1.3,col,open*.8,7,s);
        for(let i=0,n=k.lite?8:13;i<n;i++){ // slabs of floor, tipping inwards
          const b=i*TAU/n+.2*k.rand(seed+i),d=r*(1.12+.12*k.rand(seed+i+5)),tip=.3*ease((s-e.contact*.6)/.3),c=cos(b),z=sin(b);A.set(to.x+c*d*.86,.1-.04*tip,to.z+z*d*.86);B.set(to.x+c*d*1.2,.12+.45*tip*size*(.6+.5*k.rand(i)),to.z+z*d*1.2);wedge(k,A,B,.13*size,.09*size,i%3?0x3e4656:0x5a6474,open);
        }
        for(let i=0;i<(k.lite?8:14);i++){const b=k.rand(seed+i*3)*TAU,d=r*.85*sqrt(k.rand(seed+i*7)),f=open*(.35+.9*max(0,sin(s*9+i*2.1))**3);D.set(to.x+cos(b)*d,.1,to.z+sin(b)*d);k.gleam(D,.15*size,i%3?0xdff0ff:0x9fd0ff,f*1.3)}
        const grab=ease((s-e.contact*.8)/(e.contact*.35)),pull=ease((s-e.contact-.18)/.5); // the coil that comes up for them
        if(grab>0&&pull<1)k.curve((at,v)=>{const u=v*grab,n=seed+u*9.5,d=(.62-.2*u)*size;at.set(to.x+cos(n)*d,.05+(1.02*u*(1-.95*pull))*size,to.z+sin(n)*d)},.14*size,0x8a98a8,open*(1-pull*.5),k.lite?34:30,9,s,k.smoke);
        k.lamp(D.copy(to).setY(.2),0x9fd0ff,open*1.1);
      },
      mark(k,e,t){ // dust and dazzle up out of the shaft
        const {p,size,col}=e,f=(1-t)**1.3;
        for(let i=0;i<(k.lite?4:7);i++){const b=i*TAU/7+e.seed,r=(.25+.3*(i%2))*size;A.set(p.x+cos(b)*r,.08,p.z+sin(b)*r);B.copy(A).setY(.08+(1+.7*k.rand(e.seed+i))*size*ease(t*3));W.copy(k.right).multiplyScalar(.09*size);k.glow.strip(A,W,B,W2.copy(W).multiplyScalar(.5),i%2?0xeaf6ff:col,f,0,0)}
        for(let i=0;i<6;i++){const g=t*.6,b=e.seed+i*2.4;D.set(p.x+cos(b)*.9*g,max(.13,.3+(2+k.rand(i+e.seed))*g-4.6*g*g),p.z+sin(b)*.9*g);diamond(k,D,.09*size,b+t*8,f)}
        k.haze(A.copy(p).setY(.12),t,e.seed,.95*size,0x4a5464,.8,6);
      }
    },
    hit:{
      T:.52,give:.3,life:.6,
      pose(t,o,h){const s=bump(t,.2)*h.power;bend(o,REAR,'y',.05*s*h.side);o.turn('head','z',.16*s*h.side);bend(o,TRUNK,'x',.12*s);o.turn('ear_L_01','y',.35*s);o.turn('ear_R_01','y',-.35*s);bend(o,COIL,'y',-.05*bump(t,.45)*h.power*h.side)},
      draw(k,e,t){const f=1-ease((t-.6)/.4);for(let i=0;i<4;i++){const g=t*.6,b=e.seed+i*1.9;D.set(e.p.x+cos(b)*1.1*g,max(.13,e.p.y+(1+.3*i)*g-4.6*g*g),e.p.z+sin(b)*1.1*g);diamond(k,D,.075*e.size,b+t*9,f)}shed(k,e.p,t*.58,e.seed,6,1.05,.1,.05,0x5f7284,0x8ea2b4,f);k.gleam(near(k,e.p),.42,e.col,(1-ease(t*3))*.8)}
    },
    death:{
      T:1.5,gate:.98,sink:1.08,lands:1.2,drop:2.1,
      pose(q,o,F,t){const cry=swell(t,.02,.26,.4,.62),limp=ease((t-.6)/.3);bend(o,TRUNK,'x',-.3*cry+.06*limp);bend(o,REAR,'x',-.03*cry);o.turn('ear_L_01','y',-.5*cry);o.turn('ear_R_01','y',.5*cry);bend(o,COIL,'y',.07*sin(t*9)*(1-limp))},
      draw(k,e,t){ // the hoard: thrown up from below, big as fists, and it comes down like rain
        const s=into(e,t,1.5),{p,size,col,seed}=e,open=ease((s-.12)/.35)*(1-ease((s-1.2)/.25)),n=k.lite?9:17;
        k.floor(p,1.35*size*open,0x02030a,open,8,seed,k.smoke);k.floor(p,1.25*size*open,col,open*.9,7,s);
        for(let i=0;i<5;i++){const b=i*TAU/5+seed,l=ease((s-.2)/.3)*(1-ease((s-.8)/.35));A.set(p.x+cos(b)*.55*size,.08,p.z+sin(b)*.55*size);B.set(p.x+cos(b)*.95*size,1.9*size*l+.09,p.z+sin(b)*.95*size);W.copy(k.right).multiplyScalar(.12*size);k.glow.strip(A,W,B,W2.copy(W).multiplyScalar(1.7),i%2?0xeaf6ff:0x9fd0ff,.9*l,0,0)}
        for(let i=0;i<n;i++){
          const g=s-.24-.3*k.rand(seed+i);if(g<=0)continue;
          const b=seed+i*2.4,v=(.45+.85*k.rand(seed+i+6)),y=.1+(3.4+1.2*k.rand(seed+i+12))*g*size-5.4*g*g,land=y<.14;D.set(p.x+cos(b)*v*min(g,.95)*size*1.15,land?.14:y,p.z+sin(b)*v*min(g,.95)*size*1.15);
          diamond(k,D,(.08+.075*k.rand(seed+i+20))*size,land?b:b+g*8,1-ease((s-1.15)/.3));
        }
        k.lamp(D.copy(p).setY(.6),col,1.4*open);if(s>.7)k.haze(A.copy(p).setY(.1),between(s,.7,1.45),seed,1.15*size,0x5a6474,.7,7);
      }
    }
  }
};
