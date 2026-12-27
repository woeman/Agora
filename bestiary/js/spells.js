// Each philosopher's own spell, in the colours of their portrait (Will, Dec 25). A cast gathers at the wand's tip, flies
// to one of their own champions and opens there as the philosopher's best-known idea: Socrates leaves a question,
// Plato a Form with its shadow, Nietzsche brings the hammer. It is all for show: no rule, stat or random number changes.
// Everything is drawn with the fight's shared brush (nocturne-effects.js), so a spell adds no material and no shader.
import * as T from 'three';
const V=T.Vector3,{sin,cos,PI}=Math,tau=2*PI;

// glow, pale core, second colour
export const COLOURS={
  socrates:[0x3f7bff,0xe8f0ff,0xe0693a], plato:[0xa965ea,0xf6e6ff,0xf0bc4e], aristotle:[0x3fc97c,0xf4edb8,0xe2b64a],
  diogenes:[0xffb347,0xfff0c8,0x7fc0f5], confucius:[0xe0463e,0xffe0a0,0xff9fbc], descartes:[0x6fb6ff,0xe4f3ff,0xffb84d],
  hobbes:[0xa9bccd,0xf0f5fa,0xd94a3a], kant:[0x7d8cff,0xe6e8ff,0xc9b8ff], nietzsche:[0xd23a4a,0xffe2a8,0xffb63e],
  ibnsina:[0x5f7dff,0xfff0cc,0xf2b950], alfarabi:[0xe9a53a,0xfff2cf,0x3fbf9a], alghazali:[0xc8573c,0xfff3e2,0x9fd8ff],
  ibnkhaldun:[0xff8a3c,0xffedcf,0xd9ad4c], amo:[0xf0bf58,0xfff6dc,0x8db6ff], hypatia:[0x4fd6bd,0xf0fff8,0xf2c65a]
};
export const PLAIN=[0xbfe0ff,0xffffff,0xbfe0ff];

// When the spell leaves the wand, when it arrives, and when the last of it is gone (seconds).
export const LEAVES=.7,LANDS=1.4,LIFE=3.1;

const p=new V(),q=new V(),r=new V(),w=new V(),m=new V(),h=new V();

// ---- What the spells are made of: light, fire, smoke and lightning. No outlines and no props (Will, Dec 25: "less
// cartoony, more epic").
const NIGHT=0x0a0812;
// a beam: a thin hot core in a wide fall of light, over a breath of shadow that lets it show on pale stone
function line(b,from,to,width,col,a){
  w.subVectors(to,from).cross(b.view).normalize().multiplyScalar(width*3);
  b.smoke.strip(from,w,to,w,NIGHT,a*.16,a*.16);b.glow.strip(from,w,to,w,col,a,a);
}
function path(b,f,width,col,a,n=18){b.curve(f,width*2.6,col,a,n);}
const flat=(b,o,c,x,y)=>o.copy(c).addScaledVector(b.right,x).addScaledVector(b.up,y);
const round=(o,c,rad,ang,y=0)=>o.set(c.x+rad*cos(ang),c.y+y,c.z+rad*sin(ang));
const few=(b,n)=>b.lite?Math.ceil(n*.5):n;
// a column of light from the floor
function pillar(b,foot,tall,wide,col,core,a){
  p.copy(foot).setY(.04);q.copy(foot).setY(tall);
  w.copy(b.right).multiplyScalar(wide);b.smoke.strip(p,w,q,w,NIGHT,.3*a,0);b.glow.strip(p,w,q,w,col,.85*a,0);
  w.multiplyScalar(.34);b.glow.strip(p,w,q,w,core,a,0);
}
// tongues of flame winding up round a champion, drawn in towards the top
function fire(b,foot,rad,tall,n,colours,a,t,s,turn=1.5,width=.3){
  n=few(b,n);
  for(let i=0;i<n;i++){
    const g=i*tau/n+t*turn+s,high=tall*(.7+.45*b.rand(s+i));
    b.curve((o,u)=>round(o,foot,rad*(1-.42*u),g+1.25*u*Math.sign(turn)+.12*sin(u*6+t*5+i),.03+high*u),
      width*(.8+.4*b.rand(s+i+7)),colours[i%colours.length],a,8,6,t*1.1+i*.7);
  }
}
// slow cloud turning about a point
function cloud(b,c,rad,n,col,a,t,s,flatness=.45,puff=.62){
  n=few(b,n);
  for(let i=0;i<n;i++){
    const g=i*2.4+t*.7,far=rad*(.35+.65*b.rand(s+i)),z=.85+.3*b.rand(s+i+5);
    round(h,c,far,g,(b.rand(s+i+9)-.5)*rad*flatness);
    b.smoke.tile(h,b.right,b.up,rad*puff*z,rad*puff*.8*z,col,a,2,s*.13+i+t*.45);
  }
}
// lightning along any course; it strikes, gutters and strikes again
function bolt(b,course,width,col,a,t,s,jag=.13,n=20){
  const beat=Math.floor(t*14),live=.55+.45*b.rand(beat+s);
  for(let j=0;j<(b.lite?1:2);j++)b.curve((o,u)=>{course(o,u);const k=jag*(j?1.9:1)*sin(u*PI)**.4;
    o.addScaledVector(b.right,(b.rand(s+j*7+u*53+beat)-.5)*k).addScaledVector(b.up,(b.rand(s+j*7+u*91+beat+3)-.5)*k);},
    width*(j?1.3:3),j?col:0xffffff,a*live*(j?.8:1),n);
  b.curve(course,width*7,col,a*live*.55,Math.ceil(n*.5));
}
// embers or motes carried upwards
function rise(b,foot,rad,tall,n,colours,a,t,s,size=.06){
  n=few(b,n);
  for(let i=0;i<n;i++){
    const u=(b.rand(s+i)+t*(.35+.35*b.rand(s+i+3)))%1,g=i*2.4+t*1.1+u*2;
    round(p,foot,rad*(.3+.7*b.rand(s+i+11)),g,.05+tall*u);
    b.gleam(p,size*(.6+.9*b.rand(s+i+21)),colours[i%colours.length],a*sin(u*PI)*1.3);
  }
}
// an engraved seal hung upright behind the champion, turning
function halo(b,c,rad,col,a,turn,kind=4,t=0){
  const x=cos(turn),y=sin(turn);
  q.copy(b.right).multiplyScalar(x).addScaledVector(b.up,y);r.copy(b.right).multiplyScalar(-y).addScaledVector(b.up,x);
  p.copy(c).addScaledVector(b.view,-.35);
  b.glow.tile(p,q,r,rad,rad,col,a,kind,t);b.glow.tile(p,q,r,rad*1.15,rad*1.15,col,a*.35,1);
}
// shafts of light falling from one point, fanned over the floor
function shafts(b,from,foot,spread,n,wide,col,a,t,s){
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)/Math.max(1,(n-1)/2);
    m.copy(foot).addScaledVector(b.right,x*spread).setY(.03);h.copy(from).addScaledVector(b.right,x*spread*.22);
    w.subVectors(m,h).cross(b.view).normalize().multiplyScalar(wide*(.8+.35*sin(t*1.7+i*2.3+s)));
    b.glow.strip(h,w,m,w,col,a*(.55+.3*sin(t*2.3+i*1.9)),a*.5);
  }
}

const corners=n=>Array.from({length:n},()=>new V());
const OCTA=corners(6),OCTA_EDGES=[[0,1],[1,2],[2,3],[3,0],[4,0],[4,1],[4,2],[4,3],[5,0],[5,1],[5,2],[5,3]];
const DIPPER=[[-.78,.1],[-.5,.24],[-.24,.2],[.02,.1],[.1,-.13],[.46,-.12],[.5,.14]];
const STARS=corners(7);

// What each spell opens into. c: colours; at: {mid, foot, head, size} of the one it reaches; k: 0 to 1; a: how strongly
// it shows; t: seconds since it opened; s: a seed.
export const SPELLS={
  // A storm that asks a question. The lightning is in the shape of one.
  socrates(b,c,at,k,a,t,s){
    const {foot,head,size}=at,hook=(o,u)=>{
      if(u<.7){const g=PI-u/.7*1.5*PI;flat(b,o,head,.52*size*cos(g),.52*size*sin(g)+1.35*size);}
      else flat(b,o,head,0,(.83-(u-.7)/.3*1.05)*size);
    };
    cloud(b,m.copy(head).setY(head.y+1.5*size).clone(),1.05*size,9,0x1a2c5c,.8*a,t,s,.4);
    bolt(b,hook,.034*size,c[0],a*(k<.72?1:.4),t,s,.14*size,26);
    b.gleam(flat(b,p,head,0,-.3*size),.5*size,c[0],a*(.7+.3*sin(t*31)));
    fire(b,foot,.72*size,1.15*size,6,[c[0],0x8fc0ff],.8*a,t,s);
    b.floor(foot,1.25*size,c[0],.7*a,4,t*.4);rise(b,foot,.9*size,2*size,12,[c[1],c[0]],a,t,s);
  },
  // The cave, then the sun outside it, and the Form turning in its light.
  plato(b,c,at,k,a,t,s){
    const {mid,foot,head,size}=at,dawn=b.ease(k*2.6),y=head.y+.75*size;
    cloud(b,mid,1.35*size,11,0x1c0d30,.85*a,t,s,.9);
    m.copy(head).setY(y);const sun=m.clone();
    shafts(b,sun,foot,1.25*size,b.lite?4:7,.26*size,c[2],.55*a*dawn,t,s);
    halo(b,sun,1.05*size*dawn,c[0],.75*a,t*.35);
    b.gleam(sun,1.1*size*dawn,c[2],.5*a);
    for(let i=0;i<4;i++)round(OCTA[i],sun,.5*size*dawn,t*.9+i*PI/2);
    OCTA[4].copy(sun).setY(y+.62*size*dawn);OCTA[5].copy(sun).setY(y-.62*size*dawn);
    for(const [i,j] of OCTA_EDGES)line(b,OCTA[i],OCTA[j],.018*size,c[1],.75*a);
    for(let i=0;i<6;i++)b.gleam(OCTA[i],.2*size,c[1],a);
    b.floor(foot,1.3*size,c[0],.8*a,4,-t*.3);rise(b,foot,size,1.9*size,10,[c[2],c[0]],a,t,s);
  },
  // Too much comes down, too little comes up, and where they meet everything grows.
  aristotle(b,c,at,k,a,t,s){
    const {mid,foot,size}=at,meet=b.ease(k*2.6),bloom=b.ease((k-.3)*3);
    for(const i of [-1,1]){
      p.copy(mid);p.y=Math.max(.09,mid.y+i*(1-meet)*1.5*size);const R=1.05*size;
      b.glow.tile(p,b.X,b.Z,R,R,i>0?c[2]:c[0],a,4,t*i*.8);b.glow.tile(p,b.X,b.Z,R,R,i>0?c[2]:c[0],.5*a,1);
    }
    const flash=Math.max(0,1-Math.abs(k-.36)*7);if(flash>0)b.gleam(mid,2*size,c[1],flash*a);
    pillar(b,foot,3*size,.55*size,c[0],c[1],a*bloom*(1-k*.5));
    for(let i=0,n=few(b,30);i<n;i++){
      const u=(b.rand(s+i)+t*.5)%1,g=i*2.4+t*2.6+u*3,R=(.55+.55*b.rand(s+i+4))*size;
      round(p,foot,R,g,.1+2.1*u*size);round(q,foot,R,g+.17,.16+2.1*u*size);leaf(b,p,q,.07*size,i%4?c[0]:c[2],a*bloom*sin(u*PI)**.5);
    }
    fire(b,foot,.8*size,1.1*size,4,[c[0],c[2]],.45*a*bloom,t,s);
  },
  // He asked for one thing: to stop standing in the daylight.
  diogenes(b,c,at,k,a,t,s){
    const {mid,foot,head,size}=at,open=b.ease(k*3);
    const sun=new V().copy(head).addScaledVector(b.right,-.7*size).setY(head.y+2.1*size);
    cloud(b,sun,1.1*size,6,0x4a3216,.55*a,t,s,.35);
    b.gleam(sun,1.5*size*open,c[0],a);b.gleam(sun,.6*size*open,c[1],a*1.2);
    shafts(b,sun,foot,1.2*size*open,b.lite?5:9,.3*size,c[0],.62*a,t,s);
    b.floor(foot,1.5*size*open,c[0],.9*a,1);b.floor(foot,1.15*size*open,c[1],.45*a,7,t*.3);
    b.gleam(mid,1.1*size*open,c[0],.4*a);
    rise(b,foot,1.05*size,2.3*size,26,[c[1],c[0],c[1],c[2]],a*.9,t*.45,s,.05);
  },
  // The gate opens, everyone is in their right place, and the blossom comes through.
  confucius(b,c,at,k,a,t,s){
    const {foot,size}=at,grow=b.ease(k*2.8);
    for(const j of b.lite?[0]:[-1,1,0]){
      const tall=(j?.95:1.45)*size*grow;
      p.copy(foot).addScaledVector(b.right,j*1.05*size).addScaledVector(b.view,-.45);p.y=tall+.04;
      b.glow.tile(p,b.right,b.Y,(j?.55:.85)*size,tall,j?c[0]:c[2],a*(j?.7:1),3,t*2);
    }
    cloud(b,m.copy(foot).setY(.35).clone(),1.2*size,7,0x4a1016,.6*a,t,s,.2);
    b.floor(foot,1.3*size,c[0],.9*a,4,t*.35);b.floor(foot,1.5*size,c[0],.5*a,1);
    fire(b,foot,.95*size,.8*size,5,[c[0],0xffb060],.6*a,t,s,-1.3);
    for(let i=0,n=few(b,30);i<n;i++){
      const u=(b.rand(s+i)*.8+t*.5)%1,g=i*2.4+t*1.9+u*2.4,far=(.35+.85*b.rand(s+i+9))*size;
      round(p,foot,far,g,(2.3-2.25*u)*size+.08);
      const spin=t*5+i;q.set(p.x+.09*size*cos(spin),p.y+.06*size*sin(spin*1.3),p.z+.09*size*sin(spin));
      leaf(b,p,q,.055*size,i%3?c[2]:0xffd9e4,a*sin(u*PI)**.5);
    }
  },
  // Something vast and dark deceives him about everything. One point of light it cannot touch.
  descartes(b,c,at,k,a,t,s){
    const {mid,foot,head,size}=at,sure=b.ease((k-.16)*4),dark=1-.6*sure;
    cloud(b,m.copy(head).setY(head.y+.5*size).clone(),1.35*size,12,0x0c1222,a*dark,t,s,.95);
    for(const i of [-1,1])b.gleam(flat(b,p,head,i*.3*size,.95*size),.24*size,0xff5a3c,a*(1-sure));
    for(let i=0;i<3;i++){ // the three axes, as beams through the point
      const g=t*.25+i*2*PI/3;
      if(i<2){round(p,mid,-2.1*size*sure,g*1);round(q,mid,2.1*size*sure,g*1);p.y=q.y=.09;}else{p.copy(foot).setY(.05);q.copy(foot).setY(3.2*size*sure);}
      line(b,p,q,.055*size,i===2?c[1]:c[0],a*sure);
    }
    halo(b,mid,1.3*size*sure,c[0],.7*a,t*.3);b.floor(foot,1.35*size*sure,c[0],a,4,-t*.4);
    b.gleam(mid,(1.2+.15*sin(t*9))*size*sure,c[0],.6*a);b.gleam(mid,.45*size*sure,0xffffff,a);
    if(sure>.5)for(let j=0;j<few(b,3);j++){const g=j*2.1+Math.floor(t*5);bolt(b,(o,u)=>round(o,mid,1.25*size*u,g+.4*u,(.5-j*.4)*u*size),.016*size,c[0],.8*a,t,s+j,.2*size,9);}
    rise(b,foot,size,2*size,10,[c[1],c[2]],a*sure,t,s);
  },
  // Leviathan gets up out of the dark, crowned, and everyone agrees to behave.
  hobbes(b,c,at,k,a,t,s){
    const {head,foot,size}=at,up=b.ease(k*2.2),top=.4*size+1.45*size*up;
    b.floor(foot,1.5*size*up,0x05070b,a,8,t*.2,b.smoke);
    for(let i=0,n=few(b,16);i<n;i++){
      const v=i/(n-1),g=i*2.4+t*.9;round(p,foot,(.75-.3*v)*size,g,.15+top*v);
      b.smoke.tile(p,b.right,b.up,(.72-.12*v)*size,(.62-.1*v)*size,i%3?0x1b2532:0x435670,a,2,s+i+t*.5);
    }
    const brow=new V().copy(foot).setY(top+.12*size);
    for(const i of [-1,1]){flat(b,p,brow,i*.2*size,-.12*size);b.gleam(p,.26*size,c[2],a*b.ease(k*5-1));b.gleam(p,.08*size,0xffe0c0,1.3*a*b.ease(k*5-1));}
    for(let i=0;i<9;i++){ // the crown: blades of cold light
      const g=i*tau/9+t*.3,tall=(i%2?.4:.62)*size*b.ease(k*4-.8);
      round(p,brow,.42*size,g,.12*size);round(q,brow,.52*size,g,.12*size+tall);
      w.subVectors(q,p).cross(b.view).normalize().multiplyScalar(.085*size);r.copy(w).multiplyScalar(.15);
      b.glow.strip(p,w,q,r,c[0],a,.9*a);
    }
    for(let j=0;j<few(b,3);j++){const g=j*2.1+Math.floor(t*4)*1.7;bolt(b,(o,u)=>round(o,foot,(.25+.75*u)*size,g+u*.8,top*(1-u)+.06),.022*size,c[0],a,t,s+j,.3*size,12);}
    b.floor(foot,1.45*size,c[2],.55*a,7,t*.5);
  },
  // The starry heavens above, the moral law within.
  kant(b,c,at,k,a,t,s){
    const {mid,head,foot,size}=at,sky=new V().copy(head).setY(head.y+1.35*size),night=b.ease(k*3);
    cloud(b,sky,1.7*size,13,0x10143a,.9*a*night,t*.5,s,.42);
    for(let i=0,n=few(b,34);i<n;i++){
      const x=(b.rand(s+i)*2-1)*1.6,y=(b.rand(s+i+50)*2-1)*.62;
      flat(b,p,sky,x*size,(y+.18*x)*size);b.gleam(p,(.04+.09*b.rand(s+i+90)**3)*size,i%5?0xcfd8ff:c[2],a*night*(.55+.45*sin(t*7+i*2)));
    }
    for(let i=0;i<7;i++){
      flat(b,STARS[i],sky,DIPPER[i][0]*1.6*size,DIPPER[i][1]*1.5*size);const v=b.ease(k*6-i*.3);
      b.gleam(STARS[i],.34*size*v,c[0],a);b.gleam(STARS[i],.13*size*v,0xffffff,a*1.3);
    }
    const law=b.ease(k*3-.9);
    if(law>0){
      shafts(b,sky,foot,.5*size,3,.3*size,c[0],.6*a*law,t,s);
      p.copy(sky);q.lerpVectors(sky,h.copy(foot).setY(.05),law);line(b,p,q,.075*size,c[1],a);
      b.gleam(mid,(1+.15*sin(t*6))*size*law,c[0],a);b.floor(foot,1.3*size*law,c[0],a,4,0);b.floor(foot,1.5*size*law,c[0],.6*a,1);
    }
  },
  // The sun falls out of the sky like a hammer. What follows, follows forever.
  nietzsche(b,c,at,k,a,t,s){
    const {head,foot,mid,size}=at,blow=.2,fall=k<blow?(k/blow)**2.4:1,hot=[0xff7a26,c[0],c[2]];
    if(k<blow){
      const sun=new V().copy(head).addScaledVector(b.right,1.3*size*(1-fall));sun.y+=2.4*size*(1-fall);
      const back=new V().copy(sun).addScaledVector(b.right,.75*size);back.y+=1.5*size;
      b.gleam(sun,1.3*size,0xff5a1e,a);b.gleam(sun,.6*size,c[1],1.3*a);
      for(let j=0;j<few(b,4);j++)b.curve((o,u)=>{o.lerpVectors(back,sun,u);o.addScaledVector(b.right,.16*(j-1.5)*(1-u)*size);},.42*size,hot[j%3],a,7,6,t*3+j);
      b.lamp(sun,0xff7a26,1.2);return;
    }
    const u=(k-blow)/(1-blow),burst=Math.max(0,1-u*4);
    if(burst>0){b.gleam(mid,3.1*size,0xff6a22,burst);b.gleam(mid,1.4*size,c[1],burst*1.3);}
    b.floor(foot,1.45*size*b.ease(u*6),0x120404,.95*a,8,t*.1,b.smoke);
    b.floor(foot,(.5+2.2*b.ease(u*1.6))*size,0xff7a2a,(1-u)*1.1,7,t);
    b.cracks(foot,b.clamp(u*.8),s,1.7*size,0xff6a22,b.lite?5:8);
    b.sparks(mid,b.clamp(u*1.1),s,c[2],1.7*size,b.lite?14:34);
    for(const i of [-1,1])fire(b,foot,(i>0?.72:1.1)*size,(i>0?1.7:.95)*size,6,hot,a,t,s+i,i*2.6,.36*size); // two wheels of fire, against each other
    cloud(b,m.copy(head).setY(head.y+.9*size).clone(),.95*size,6,0x2a1412,.6*a*b.ease(u*3),t,s,.5);
    b.lamp(mid,0xff7a26,1.1*(1-u));
  },
  // The man floating in empty air, still sure that he is.
  ibnsina(b,c,at,k,a,t,s){
    const {foot,head,size}=at,open=b.ease(k*2.4),S=.95*size,man=new V().copy(head).setY(head.y+(.1+.42*open)*size+.05*sin(t*2)*size);
    const behind=new V().copy(man).setY(man.y+.25*S);
    halo(b,behind,1.12*size*open,c[2],.85*a,t*.3);
    const limb=(x0,y0,x1,y1,x2,y2,wide)=>{ // light, not a drawing: each limb a soft stroke over a softer one
      for(let j=0;j<2;j++)b.curve((o,u)=>{const v=1-u;flat(b,o,man,S*(v*v*x0+2*u*v*x1+u*u*x2),S*(v*v*y0+2*u*v*y1+u*u*y2));},wide*S*(j?1:2.4),j?0xbcd0ff:c[0],a*open*(j?.6:.5),9);
    };
    limb(0,-.1,0,.3,0,.72,.17);const lift=.1*sin(t*1.7);
    for(const i of [-1,1]){limb(i*.02,.62,i*.34,.6,i*.62,.78+lift,.07);limb(i*.04,.02,i*.13,-.3,i*.1,-.75,.085);}
    flat(b,p,man,0,.93*S);b.gleam(p,.26*S,c[0],.9*a*open);b.gleam(p,.13*S,0xdfe8ff,.9*a*open);
    flat(b,p,man,0,.42*S);b.gleam(p,.2*S,c[2],1.2*a*open*(.7+.3*sin(t*6)));b.gleam(p,.8*S,c[0],.22*a*open);
    b.floor(foot,1.3*size,c[2],.9*a,4,-t*.3);pillar(b,foot,1.5*size,.5*size,c[0],c[1],.35*a);
    rise(b,foot,.95*size,2.4*size,16,[c[1],c[2],c[0]],a,t,s);
  },
  // The ideal city turns out to be in tune: every wave of it can be seen.
  alfarabi(b,c,at,k,a,t,s){
    const {mid,foot,size}=at;
    for(let i=0,n=few(b,6);i<n;i++){ // chords going up through the air
      const u=(i/n+t*.5)%1,R=(.65+1.05*u)*size;p.copy(foot).setY(.1+2.3*u*size);
      b.glow.tile(p,b.X,b.Z,R,R,i%2?c[0]:c[2],a*sin(u*PI)*.5,7,t+i);
    }
    for(let i=0;i<5;i++)b.curve((o,u)=>round(o,mid,(.95+.12*sin(u*9+t*4+i))*size,t*1.5+u*5+i*.12,(.2*(i-2)+.3*sin(u*6+t*3+i*.35))*size),(i%2?.04:.08)*size,i%2?c[1]:c[0],.5*a,24);
    halo(b,m.copy(mid).setY(mid.y+.6*size).clone(),1.35*size*b.ease(k*3),c[0],.38*a,t*.25);
    b.gleam(mid,1.2*size,c[0],.22*a*(.75+.25*sin(t*12)));b.floor(foot,1.4*size,c[0],.65*a,4,t*.4);
    fire(b,foot,.85*size,1.4*size,4,[c[0],c[2]],.4*a,t,s,2);rise(b,foot,size,2.3*size,14,[c[1],c[0],c[2]],a,t,s);
  },
  // The cotton touches the flame. The cotton burns. He would like you to notice that these are two separate events.
  alghazali(b,c,at,k,a,t,s){
    const {mid,foot,head,size}=at,grow=b.ease(k*2.6);
    cloud(b,m.copy(head).setY(head.y+.7*size).clone(),1.05*size,7,0x2a1712,.7*a,t,s,.6);
    fire(b,foot,1.05*size,1.5*size*grow,b.lite?8:9,[0xff8a34,c[0],0xffb85a],a,t,s,1.7,.36*size);
    fire(b,foot,.55*size,2.3*size*grow,4,[c[2],0xe8f6ff],.75*a,t,s+3,-1.4,.24*size); // a cool flame inside that burns nothing
    b.floor(foot,1.45*size,0xff7a30,.8*a,1);b.floor(foot,1.35*size*grow,c[2],.8*a,4,t*.25);
    b.gleam(mid,.95*size,c[2],.45*a);rise(b,foot,1.05*size,2.6*size,18,[0xffc27a,0xff8a34,c[2]],a,t*1.4,s);
  },
  // Four dynasties go up, each on the ruins of the last, and each comes down as sand. What holds is the fire they shared.
  ibnkhaldun(b,c,at,k,a,t,s){
    const {mid,foot,head,size}=at,sand=0x8a5a2e,R=1.12*size;
    cloud(b,m.copy(foot).setY(.5*size).clone(),1.35*size,10,sand,.6*a,t*1.3,s,.35);
    for(let i=0;i<4;i++){
      const life=(k-.05-i*.15)/.42;if(life<=0)continue;
      const up=b.ease(life*3.2),down=b.ease((life-.55)*2.4),tall=(1.5+.28*i)*size*up*(1-.86*down),g=i*PI/2+.6+t*.12;
      round(p,foot,R,g,.03);round(q,foot,R,g,.03+tall);
      w.subVectors(q,p).cross(b.view).normalize().multiplyScalar(.34*size);
      b.smoke.strip(p,w,q,w,NIGHT,.35*a*up*(1-down),0);b.glow.strip(p,w,q,w,i%2?c[2]:c[0],.75*a*(1-.7*down),.2*a*(1-down));
      w.multiplyScalar(.3);b.glow.strip(p,w,q,w,c[1],.9*a*(1-down),.25*a*(1-down));
      b.gleam(q,.42*size*up*(1-down),c[1],a);
      if(down>0)for(let j=0,n=few(b,9);j<n;j++){ // it runs out like an hourglass
        const u=(b.rand(s+i*11+j)+t*.8)%1;round(p,foot,R+(b.rand(s+j+i*7)-.5)*.5*size,g+(b.rand(s+j*3+i)-.5)*.5,(1.6+.28*i)*size*(1-u)*(1-.5*down));
        b.gleam(p,.075*size,j%3?c[2]:0xffd9a0,a*(1-u)*(1-.6*down));
      }
    }
    halo(b,m.copy(head).setY(head.y+.35*size).clone(),1.2*size*b.ease(k*3),c[2],.5*a,-t*.3);
    fire(b,foot,.66*size,1.35*size*b.ease(k*3),7,[c[0],0xffb65a,c[0]],a,t,s,1.6,.32*size); // one fire for all of them
    b.floor(foot,1.45*size,c[0],.75*a,4,t*.3);b.gleam(mid,.95*size,c[0],.3*a);
    rise(b,foot,1.05*size,2.3*size,16,[c[1],c[0],c[2]],a,t,s);
  },
  // The body is struck, repeatedly. The mind has been informed.
  amo(b,c,at,k,a,t,s){
    const {mid,foot,head,size}=at,calm=b.ease(k*3),R=1.12*size,o0=new V().copy(mid);o0.y+=.1*size;
    const above=new V().copy(head).setY(head.y+1.75*size);
    cloud(b,above,1.35*size,10,0x1a2238,.95*a,t*1.4,s,.32);
    for(let j=0;j<few(b,5);j++){ // each stroke comes down on the calm and runs off round it
      const beat=Math.floor(t*3.1+j*.37),g=b.rand(s+beat*3+j)*tau,x=(b.rand(s+beat+j*5)-.5)*1.5*size,struck=1-((t*3.1+j*.37)%1);
      bolt(b,(o,u)=>{
        if(u<.42)o.set(above.x+x*(1-u),above.y,above.z).lerp(h.copy(o0).setY(o0.y+R),u/.42);
        else{const v=(u-.42)/.58*PI*.62;o.set(o0.x+R*sin(v)*cos(g),o0.y+R*cos(v),o0.z+R*sin(v)*sin(g));if(o.y<.06)o.y=.06;}
      },.024*size,c[2],a*struck,t,s+j*3+beat,.12*size,18);
    }
    for(let i=0;i<3;i++){ // the edge of it: three circles that do not so much as tremble
      const y=(i-.9)*.62*size,rr=Math.sqrt(Math.max(.05,R*R-y*y))*calm;p.copy(o0);p.y=Math.max(.05,o0.y+y);
      b.glow.tile(p,b.X,b.Z,rr*1.12,rr*1.12,c[0],.5*a,7,0);
    }
    b.gleam(o0,1.75*size*calm,c[0],.3*a);
    flat(b,p,head,0,.42*size);b.gleam(p,.62*size*calm,c[0],.9*a);b.gleam(p,.24*size*calm,0xffffff,1.1*a);
    halo(b,p.clone(),.72*size*calm,c[0],.8*a,0);
    pillar(b,foot,2.3*size,.5*size*calm,c[0],c[1],.4*a);b.floor(foot,1.35*size*calm,c[0],.95*a,4,0);b.floor(foot,1.6*size,c[2],.45*a,7,t*2);
    rise(b,foot,1.3*size,2*size,10,[c[2],c[1]],.8*a,t*1.5,s);
  },
  // A cone, cut every way it can be, the heavens keeping time round it, and one line that is perfectly straight.
  hypatia(b,c,at,k,a,t,s){
    const {mid,foot,head,size}=at,grow=b.ease(k*2.6),tall=2.35*size*grow,wide=.98*size,apex=new V().copy(foot).setY(.05+tall+.5*size);
    const base=.12*size,rad=y=>wide*Math.max(0,(apex.y-y)/(apex.y-base));
    cloud(b,m.copy(head).setY(head.y+.5*size).clone(),1.5*size,10,0x0c2030,.75*a,t*.5,s,.8);
    for(let i=0,n=b.lite?7:12;i<n;i++){round(p,foot,wide*grow,i*tau/n+t*.22,base);line(b,apex,p,.013*size,c[0],.6*a);}
    for(let i=0;i<4;i++){ // circle, ellipse, wider ellipse, parabola
      const v=b.ease(k*5-.5-i*.55),y=base+(apex.y-base)*(.74-.2*i),tilt=[0,.38,.72,1.05][i],turn=t*(.5+.12*i)+i*1.7;if(v<=0)continue;
      b.curve((o,u)=>{const g=u*tau*v,r0=rad(y)/(1+tilt*.62*cos(g));round(o,foot,r0,g+turn,y+tilt*.62*r0*cos(g)*(apex.y-base)/wide*.55);if(o.y<.05)o.y=.05;},(i%2?.075:.055)*size,i%2?c[2]:c[1],a,b.lite?18:28);
    }
    b.gleam(apex,.6*size*grow,c[0],a);b.gleam(apex,.22*size*grow,0xffffff,1.2*a);
    for(let i=0;i<4;i++){ // the wandering stars, each on its own circle
      const r0=(1.15+.2*i)*size,g=t*(1.5-.28*i)+i*1.9+s,lean=.2+.1*i;
      b.curve((o,u)=>{const z=g-u*2.3;round(o,mid,r0,z,.25*size+lean*size*sin(z+i));},.05*size,i%2?c[2]:c[0],.55*a*grow,12);
      round(p,mid,r0,g,.25*size+lean*size*sin(g+i));b.gleam(p,(.16+.03*(i%3))*size,i%2?c[2]:c[1],1.1*a*grow);
    }
    const far=2.5*size*b.ease(k*4-.8);
    if(far>.05){p.copy(foot).addScaledVector(b.right,-far).setY(.09);q.copy(foot).addScaledVector(b.right,far).setY(.09);line(b,p,q,.07*size,c[1],a);b.gleam(p,.3*size,c[0],a);b.gleam(q,.3*size,c[0],a);}
    b.floor(foot,1.4*size*grow,c[0],.85*a,4,-t*.2);rise(b,foot,size,2.2*size,10,[c[1],c[2]],a,t*.7,s);
  },
  // for a thinker whose own hasn't been drawn yet
  plain(b,c,at,k,a,t,s){
    pillar(b,at.foot,2.6*at.size,.5*at.size,c[0],c[1],a);b.floor(at.foot,1.25*at.size,c[0],a,4,t*.4);
    b.gleam(at.mid,at.size,c[0],.6*a);rise(b,at.foot,at.size,2*at.size,14,[c[1],c[0]],a,t,s);
  }
};
// a small bright leaf or petal, lying from one point to the other
const lie=new V(),wide=new V();
function leaf(b,from,to,width,col,a){
  lie.subVectors(to,from);const half=lie.length()*.8;lie.normalize();wide.crossVectors(lie,b.view).normalize();
  w.copy(from).lerp(to,.5);
  b.smoke.tile(w,lie,wide,half,width,col,a,1);b.glow.tile(w,lie,wide,half,width,col,.8*a,1);
}

// The air drawn in to the tip: smoke and sparks winding inwards, a ring closing, the light growing until it has to go.
function gather(b,c,tip,u,s){
  for(let i=0,n=few(b,5);i<n;i++){const g=i*1.26+u*4,far=.42*(1-u)+.08;flat(b,p,tip,far*cos(g),far*sin(g));b.smoke.tile(p,b.right,b.up,.26,.22,c[0],.4*u*(1-u*.5),2,s+i+u);}
  for(let i=0,n=few(b,16);i<n;i++){
    const v=(u*1.5+b.rand(s+i))%1,g=i*2.4+v*3.4+s,far=(.35+.5*b.rand(s+i+8))*(1-v)**1.4;
    flat(b,p,tip,far*cos(g),far*sin(g));flat(b,q,tip,far*.8*cos(g+.3),far*.8*sin(g+.3));
    b.dash(p,q,.02,c[i%3?0:2],1.2*u*v);
  }
  const ring=.75*(1-u)+.12;b.glow.tile(tip,b.right,b.up,ring,ring,c[0],.9*u,7,u*3);
  b.gleam(tip,.16+.62*u*u,c[0],u);b.gleam(tip,.06+.2*u*u,0xffffff,1.2*u);b.lamp(tip,c[0],.9*u);
}
const from=new V(),to=new V(),side=new V();
function arc(o,u){o.lerpVectors(from,to,u);o.y+=sin(u*PI)*(.55+.13*from.distanceTo(to));return o;}
// a comet: burning, smoking and shedding sparks
function fly(b,c,u,t,s){
  const tail=Math.max(0,u-.42),grown=Math.min(1,u*5); // no wider than it is long as it leaves
  side.subVectors(to,from).cross(b.Y).normalize();
  for(let i=0,n=few(b,7);i<n;i++){const z=tail+(u-tail)*i/n;arc(p,z);const d=.12+.2*(1-i/n);b.smoke.tile(p,b.right,b.up,d*1.5,d*1.2,c[0],.42*(i+1)/n,2,s+i+t*2);}
  for(let j=0;j<few(b,4);j++)b.curve((o,v)=>{
    const z=tail+(u-tail)*v;arc(o,z);const g=z*11+j*tau/4-t*7,far=.14*sin(v*PI);o.addScaledVector(side,far*cos(g));o.y+=far*sin(g);
  },.3*grown,j%2?c[2]:c[0],.95*grown,9,6,t*3+j);
  path(b,(o,v)=>arc(o,tail+(u-tail)*v),.075*grown,c[1],1,12);
  for(let i=0,n=few(b,12);i<n;i++){const z=u-.4*b.rand(s+i),drop=(u-z)*2.2;if(z<0)continue;arc(p,z);p.y-=drop*drop*.5;p.addScaledVector(side,(b.rand(s+i+5)-.5)*drop*.8);b.gleam(p,.06*(1-drop*.8),c[i%2?1:2],1-drop);}
  arc(p,u);b.gleam(p,.72,c[0],1);b.gleam(p,.26,0xffffff,1.3);b.lamp(p,c[0],.9);
}

// The whole cast, as one mark for the shared brush. e.actor is the caster (wand.js): its tip, spell and colours.
export function drawCast(b,e){
  const me=e.actor,c=me.colours,age=e.age;
  if(age<LEAVES){gather(b,c,me.tip,age/LEAVES,e.seed);e.from.copy(me.tip);return;}
  if(age<LEAVES+.1)e.from.copy(me.tip); // it is still on the wand as the arm comes over
  from.copy(e.from);to.copy(e.to);
  if(age<LANDS){const u=(age-LEAVES)/(LANDS-LEAVES);fly(b,c,u*u*(1.6-.6*u),age,e.seed);return;}
  open(b,e,age-LANDS,LIFE-LANDS,e.to,e.target.size||1,e.target.air?0:null);
}
// The same picture over the philosopher's own wand: a choice made, a champion promoted, a fight won.
export function drawFlourish(b,e){
  const me=e.actor,up=b.ease(e.age*2);
  to.copy(me.seat);to.y+=.8+.25*up; // about him, on his podium
  b.gleam(me.tip,.22,me.colours[0],1-e.age/e.life);
  open(b,e,e.age,e.life,to,.8,me.seat.y);
}
// A lost fight: the wand coughs.
export function drawFizzle(b,e){
  const me=e.actor,t=e.age/e.life;
  b.haze(me.tip,t,e.seed,.5,0x5a5560,.6,6);b.sparks(me.tip,t,e.seed,me.colours[0],.4,8);
}
const place={mid:new V(),foot:new V(),head:new V(),size:1};
function open(b,e,t,life,at,size,ground=0){
  const k=b.clamp(t/life),a=b.ease(k*7)*(1-b.ease((k-.74)/.26));
  place.size=Math.min(1.25,Math.max(.6,size));
  place.mid.copy(at);place.foot.copy(at).setY(ground);place.head.copy(at);place.head.y+=.72*place.size;
  const c=e.actor.colours,burst=1-k*5,{mid,foot}=place;
  if(burst>0){ // it lands: a flash, a ring racing out over the floor, dust, sparks and a column of light
    b.gleam(at,2.1*place.size,c[0],burst);b.gleam(at,.9*place.size,0xffffff,burst*burst);b.lamp(mid,c[0],1.1*burst);
  }
  if(k<.42){
    const u=k/.42;
    b.floor(foot,(.4+2*b.ease(u))*place.size,c[0],1.1*(1-u),7,t*2);b.haze(foot,u,e.seed,.9*place.size,0x6a6470,.4,5);
    b.sparks(mid,u,e.seed,c[2],1.3*place.size,b.lite?8:18);pillar(b,foot,3.4*place.size,(.75-.45*u)*place.size,c[0],c[1],(1-u)*.9);
  }
  (SPELLS[e.actor.id]||SPELLS.plain)(b,c,place,k,a,t,e.seed);
}
