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
  ibnsina:[0x5f7dff,0xfff0cc,0xf2b950], alfarabi:[0xe9a53a,0xfff2cf,0x3fbf9a], alghazali:[0xc8573c,0xfff3e2,0x9fd8ff]
};
export const PLAIN=[0xbfe0ff,0xffffff,0xbfe0ff];

// When the spell leaves the wand, when it arrives, and when the last of it is gone (seconds).
export const LEAVES=.7,LANDS=1.4,LIFE=3.1;

const p=new V(),q=new V(),r=new V(),w=new V(),m=new V();
const SOFT={line:.85,path:.8};
// An even stroke: tinted ink under the light, so that it still shows against pale sandstone.
function line(b,from,to,width,col,a){
  w.subVectors(to,from).cross(b.view).normalize().multiplyScalar(width*1.7);
  b.smoke.strip(from,w,to,w,col,a*SOFT.line,a*SOFT.line);
  w.multiplyScalar(1/1.7);b.glow.strip(from,w,to,w,col,a,a);
}
function path(b,f,width,col,a,n=18){
  b.curve(f,width*1.7,col,a*SOFT.path,n,0,0,b.smoke);b.curve(f,width,col,a,n);
}
// a point on the picture plane, or on a level circle, around c
const flat=(b,o,c,x,y)=>o.copy(c).addScaledVector(b.right,x).addScaledVector(b.up,y);
const round=(o,c,rad,ang,y=0)=>o.set(c.x+rad*cos(ang),c.y+y,c.z+rad*sin(ang));
// edges between corners, each growing from its first end
function wire(b,corners,edges,grow,width,col,a){
  if(grow<=0)return;
  for(const [i,j] of edges)line(b,corners[i],r.lerpVectors(corners[i],corners[j],Math.min(1,grow)),width,col,a);
}
const corners=n=>Array.from({length:n},()=>new V());

const OCTA=corners(6),OCTA_EDGES=[[0,1],[1,2],[2,3],[3,0],[4,0],[4,1],[4,2],[4,3],[5,0],[5,1],[5,2],[5,3]];
const CUBE=corners(8),CUBE_EDGES=[[0,1],[1,3],[3,2],[2,0],[4,5],[5,7],[7,6],[6,4],[0,4],[1,5],[2,6],[3,7]];
const HEAD=corners(4),SQUARE=corners(4),SQUARE_EDGES=[[0,1],[1,2],[2,3],[3,0]];
const DIPPER=[[-.78,.1],[-.5,.24],[-.24,.2],[.02,.1],[.1,-.13],[.46,-.12],[.5,.14]];
const DIPPER_EDGES=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,3]],STARS=corners(7);

function question(b,at,size,draw,col,a,lean){
  const c=cos(lean),s=sin(lean),put=(o,x,y)=>flat(b,o,at,size*(x*c-y*s),size*(x*s+y*c));
  path(b,(o,u)=>{
    const v=u*draw;
    if(v<.74){const g=PI-v/.74*1.5*PI;put(o,.27*cos(g),.27*sin(g)+.12);}
    else put(o,0,-.15-.24*(v-.74)/.26);
  },.05*size,col,a,34);
  if(draw>.95)b.gleam(put(q,0,-.56),.17*size,col,1.5*a);
}

// The picture each spell opens into. c: colours; at: {mid, foot, head, size} of the one it reaches; k: 0 to 1; a: how
// strongly it shows; t: seconds since it opened; s: a seed.
export const SPELLS={
  // The question. Answer it and there are two more.
  socrates(b,c,at,k,a,t,s){
    const {head,size}=at,up=.1*b.ease(k*2);
    question(b,p.copy(head).setY(head.y+up+.42*size),size*1.05,b.ease(k*3),c[0],a,.08*sin(t*3));
    for(const i of [-1,1]){
      const v=b.ease((k-.3-.08*i)*3.4);
      if(v>0)question(b,flat(b,m,head,i*.56*size,(.06+.1*v)*size),size*.5,v,c[i<0?2:0],a*v,-i*.3);
    }
    b.floor(at.foot,.85*size,c[0],.5*a,4,t*.4);
  },
  // The Form, turning slowly, and on the floor the shadow the rest of us are allowed to see.
  plato(b,c,at,k,a,t){
    const {mid,foot,size}=at,R=.92*size,H=1.05*size,y=mid.y+.06*sin(t*2);
    for(let i=0;i<4;i++)OCTA[i].set(mid.x+R*cos(t*.9+i*PI/2),y,mid.z+R*sin(t*.9+i*PI/2));
    OCTA[4].set(mid.x,y+H,mid.z);OCTA[5].set(mid.x,Math.max(.08,y-H),mid.z);
    wire(b,OCTA,OCTA_EDGES,b.ease(k*2.6),.03*size,c[0],a);
    for(let i=0;i<6;i++)b.gleam(OCTA[i],.15*size,c[2],a);
    b.floor(foot,.95*size,0x160a24,.75*a,8,t*.2,b.smoke);
    for(let i=0;i<4;i++){p.copy(OCTA[i]).setY(.08);q.copy(OCTA[(i+1)%4]).setY(.08);b.dash(p,q,.03,c[0],.4*a);}
  },
  // Too much comes down, too little comes up, and they agree in the middle. Then laurels.
  aristotle(b,c,at,k,a,t,s){
    const {mid,foot,size}=at,meet=b.ease(k*2.4),R=.72*size;
    for(const i of [-1,1]){
      const y=(1-meet)*i*.85*size;
      path(b,(o,u)=>{round(o,mid,R,u*tau+i*t,y);o.y=Math.max(.08,o.y);},.045*size,i>0?c[2]:c[0],a,26);
    }
    const flash=meet>.98?Math.max(0,1-(k-.42)*4):0;
    if(flash>0)b.gleam(mid,1.1*size,c[1],flash*a);
    for(let i=0;i<(b.lite?7:14);i++){
      const v=b.clamp(k*1.5-.3-.02*i),g=i*2.4+t*1.3;
      if(v<=0)continue;
      round(p,mid,R*(1+.25*v),g,.1*sin(i*3)*size);round(q,mid,R*(1.1+.25*v),g+.2,.1*sin(i*3)*size+.13*size);
      leaf(b,p,q,.11*size,i%3?c[0]:c[2],a*Math.min(1,v*3));
    }
    b.floor(foot,.8*size,c[2],.45*a,4,t*.3);
  },
  // He asked for one thing: to stop standing in the daylight. It comes down in a shaft, with the dust in it.
  diogenes(b,c,at,k,a,t,s){
    const {mid,foot,head,size}=at,open=b.ease(k*3);
    p.set(mid.x-.5*size,mid.y+2.9*size,mid.z-.3*size);q.copy(foot).setY(.05);
    for(let i=-2;i<=2;i++){ // five even rays, fanned: one widening strip would crease
      m.copy(q).addScaledVector(b.right,i*.24*size*open);r.copy(p).addScaledVector(b.right,i*.09*size);
      w.subVectors(m,r).cross(b.view).normalize().multiplyScalar((.34+.05*sin(t*2+i*2))*size*open);
      b.smoke.strip(r,w,m,w,0xffd98a,.05*a,.26*a);b.glow.strip(r,w,m,w,c[0],.08*a,.34*a);
    }
    b.floor(foot,1.15*size*open,c[0],.8*a,1);b.floor(foot,.95*size*open,c[1],.4*a,7,t*.3);
    for(let i=0;i<(b.lite?8:18);i++){
      const u=(b.rand(s+i)+t*.13)%1,g=i*2.4+t*.4;
      round(m,foot,(.2+.55*u)*size*b.rand(s+i+40),g,(1-u)*2*size+.1);
      b.gleam(m,.06*size,i%4?c[1]:c[2],a*sin(u*PI)*1.2);
    }
  },
  // Heaven is round, earth is square, and everyone is in the right place under the blossom.
  confucius(b,c,at,k,a,t,s){
    const {mid,foot,size}=at,grow=b.ease(k*2.5),R=.95*size;
    m.copy(foot).setY(.085);
    path(b,(o,u)=>round(o,m,R,u*tau*grow-PI/2),.045*size,c[0],a,30);
    for(let i=0;i<4;i++)round(SQUARE[i],m,R*.96,i*PI/2+PI/4);
    wire(b,SQUARE,SQUARE_EDGES,b.ease(k*3-.5),.036*size,c[1],a);
    for(let i=0;i<(b.lite?10:22);i++){
      const u=(b.rand(s+i)*.6+t*.42)%1,g=i*2.4+t*1.1+u*2,far=(.35+.65*b.rand(s+i+9))*size;
      round(p,foot,far,g,(1.75-1.7*u)*size+.1);
      const spin=t*4+i;q.copy(p);q.x+=.13*size*cos(spin);q.y+=.07*size*sin(spin*1.3);q.z+=.13*size*sin(spin);
      leaf(b,p,q,.12*size,i%4?c[2]:0xffd9e4,a*sin(u*PI)**.5);
    }
  },
  // Three axes, one box, and a point he is certain of.
  descartes(b,c,at,k,a,t){
    const {mid,foot,size}=at,R=.62*size,low=Math.max(.09,mid.y-R),turn=.5+.15*sin(t*.8),far=1.75*b.ease(k*3);
    for(let i=0;i<8;i++){
      const x=(i&1?1:-1)*R,z=(i&2?1:-1)*R;
      CUBE[i].set(mid.x+x*cos(turn)-z*sin(turn),low+(i&4?2*R:0),mid.z+x*sin(turn)+z*cos(turn));
    }
    wire(b,CUBE,CUBE_EDGES,b.ease(k*3-.7),.026*size,c[0],a);
    for(const i of [1,2,4]){ // the axes run out along the box's own edges from its first corner
      p.copy(CUBE[0]);q.lerpVectors(CUBE[0],CUBE[i],far);line(b,p,q,.034*size,c[2],a);b.gleam(q,.16*size,c[2],a);
    }
    q.lerpVectors(CUBE[7],mid,.25+.1*sin(t*2));
    const sure=b.ease(k*4-1.6);
    b.gleam(q,.3*size*sure,c[1],a*1.3);
    for(const i of [3,5,6])b.dash(q,p.lerpVectors(q,CUBE[i],sure),.016*size,c[1],.7*a);
  },
  // Everyone agrees to be frightened of the same hat.
  hobbes(b,c,at,k,a,t,s){
    const {head,foot,size}=at,drop=b.ease(k*2.8),R=.4*size;
    m.copy(head);m.y+=(.95-.8*drop)*size;
    path(b,(o,u)=>round(o,m,R,u*tau+t*.5),.05*size,c[0],a,22);
    path(b,(o,u)=>round(o,m,R,u*tau+t*.5,.09*size),.03*size,c[0],a,22);
    for(let i=0;i<8;i++){
      const g=i*tau/8+t*.5,tall=(i%2?.24:.4)*size;
      round(p,m,R,g-.2,.09*size);round(q,m,R*1.12,g,.09*size+tall);line(b,p,q,.026*size,c[0],a);
      round(p,m,R,g+.2,.09*size);line(b,p,q,.026*size,c[0],a);
      b.gleam(q,.12*size,i%2?c[1]:c[2],a*1.2);
    }
    const set=b.clamp((k-.34)*4);
    b.floor(foot,1.05*size*b.ease(set),0x0b0f16,.8*a,8,t*.2,b.smoke);
    b.floor(foot,1.1*size*b.ease(set),c[2],.8*a*set,7,t*.5);
    b.haze(foot,b.clamp(k*1.1),s,.95*size,0x5d6b78,.5*a,7);
  },
  // The starry heavens above, the moral law within, and a perfectly straight line between them.
  kant(b,c,at,k,a,t){
    const {mid,head,size}=at;
    for(let i=0;i<7;i++){
      flat(b,STARS[i],head,DIPPER[i][0]*1.25*size,DIPPER[i][1]*1.2*size+.52*size);
      const v=b.ease(k*7-i*.45);
      b.gleam(STARS[i],(.2+.05*sin(t*5+i*2))*size*v,c[1],a*1.3);
      flat(b,p,STARS[i],0,.13*size*v);flat(b,q,STARS[i],0,-.13*size*v);b.dash(p,q,.014*size,c[0],a);
      flat(b,p,STARS[i],.13*size*v,0);flat(b,q,STARS[i],-.13*size*v,0);b.dash(p,q,.014*size,c[0],a);
    }
    DIPPER_EDGES.forEach(([i,j],n)=>{const v=b.ease(k*7-n*.45-.4);if(v>0)line(b,STARS[i],r.lerpVectors(STARS[i],STARS[j],v),.017*size,c[0],.8*a);});
    const law=b.ease(k*3-1.3);
    if(law>0){
      p.copy(STARS[3]);q.lerpVectors(p,mid,law);line(b,p,q,.024*size,c[2],a);
      b.gleam(mid,(.55+.12*sin(t*6))*size*law,c[0],a);b.floor(at.foot,.85*size*law,c[0],.6*a,4,0);
    }
  },
  // He philosophises with a hammer. The champion is the anvil, and rings like it. What follows, follows forever.
  nietzsche(b,c,at,k,a,t,s){
    const {head,foot,mid,size}=at,blow=.24,fall=k<blow?(k/blow)**3:1,back=k<blow?0:.35*b.ease((k-blow)*3);
    const lean=1.35*(1-fall)+back,L=1.05*size;
    // the hand end of the handle stays put; the head swings down onto the champion's
    flat(b,p,head,.95*size,.2*size);
    const g=PI-lean;q.copy(p).addScaledVector(b.right,L*cos(g)).addScaledVector(b.up,L*sin(g));
    const fade=a*(1-b.ease((k-.5)*3));
    if(fade>.01){
      line(b,p,q,.07*size,0xb06f38,fade);
      const nx=-sin(g),ny=cos(g);
      flat(b,m,q,nx*.24*size,ny*.24*size);const far=flat(b,r,q,-nx*.24*size,-ny*.24*size);
      w.subVectors(far,m).cross(b.view).normalize().multiplyScalar(.24*size);
      for(let i=0;i<3;i++)b.smoke.strip(m,w,far,w,0x3b3842,fade,fade);
      w.multiplyScalar(.5);
      HEAD[0].copy(m).add(w);HEAD[1].copy(far).add(w);HEAD[2].copy(far).sub(w);HEAD[3].copy(m).sub(w);
      for(let i=0;i<4;i++)line(b,HEAD[i],HEAD[(i+1)%4],.035*size,c[2],fade);
    }
    if(k>blow){
      const u=(k-blow)/(1-blow);
      b.gleam(p.copy(head).setY(head.y+.05),1.2*size,c[1],Math.max(0,1-u*5));
      b.sparks(p,b.clamp(u*1.1),s,c[2],1.2*size,b.lite?12:26);
      b.cracks(foot,b.clamp(u),s,.95*size,c[0],6);
      for(const i of [0,1])path(b,(o,v)=>round(o,mid,.82*size,t*4.4+i*PI+v*2.6,.12*size*sin(t*4.4+v*2.6)),.055*size*(1-.3*i),i?c[2]:c[0],a*Math.min(1,u*4),18);
    }
  },
  // The man floating in empty air, still sure that he is. An astrolabe keeps the time for him.
  ibnsina(b,c,at,k,a,t,s){
    const {mid,foot,size}=at,open=b.ease(k*2.6),R=.86*size*open;
    for(let i=0;i<3;i++){
      const tip=[.25,1.15,-1.05][i],turn=t*(.8-.35*i)+i*2,ring=(o,ang)=>{
        const x=cos(ang),y=sin(ang)*sin(tip),z=sin(ang)*cos(tip),R1=R*(1-.1*i);
        o.set(mid.x+R1*(x*cos(turn)-z*sin(turn)),Math.max(.07,mid.y+R1*y),mid.z+R1*(x*sin(turn)+z*cos(turn)));
      };
      path(b,(o,u)=>ring(o,u*tau),.034*size,c[i===1?2:0],a,30);
      for(let j=0;j<(b.lite?2:4);j++){ring(p,j*tau/4+t);b.gleam(p,.17*size,c[1],a);}
    }
    b.floor(foot,.95*size,c[2],.6*a,4,t*.3);
    for(let i=0;i<(b.lite?5:10);i++){
      const u=(b.rand(s+i)+t*.45)%1;round(p,foot,.45*size,i*2.4+t,.1+1.7*u*size);
      b.gleam(p,.075*size,i%2?c[1]:c[2],a*sin(u*PI));
    }
  },
  // He wrote the great book of music. The ideal city turns out to be in tune.
  alfarabi(b,c,at,k,a,t,s){
    const {mid,foot,size}=at,open=b.ease(k*2.4),turn=t*1.2;
    const stave=(o,i,u)=>round(o,mid,.84*size,turn+u*4.6*open,(.13*(i-2)+.13*sin(u*7+t*3))*size);
    for(let i=0;i<5;i++)path(b,(o,u)=>stave(o,i,u),.018*size,i%2?c[1]:c[0],a,24);
    for(let i=0;i<(b.lite?4:7);i++){
      const v=b.ease(k*6-.5*i);if(v<=0)continue;
      stave(p,i*3%5,.08+.13*i);p.y+=.05*size*sin(t*6+i);
      note(b,p,size*v,i%3?c[2]:c[0],a);
    }
    b.floor(foot,.9*size,c[0],.6*a,4,t*.4);
  },
  // The cotton touches the flame. The cotton burns. He would like you to notice that these are two separate events.
  alghazali(b,c,at,k,a,t,s){
    const {mid,foot,head,size}=at,grow=b.ease(k*2.4);
    m.copy(foot).setY(.085);
    for(const h of [0,1]){for(let i=0;i<4;i++)round(SQUARE[i],m,.98*size,i*PI/2+h*PI/4+t*.25);wire(b,SQUARE,SQUARE_EDGES,grow,.036*size,h?c[1]:c[0],a);}
    for(let i=0;i<(b.lite?5:9);i++){
      const g=i*tau/9+t*.25,tall=(.75+.35*b.rand(s+i))*size*grow;
      b.curve((o,u)=>{round(o,foot,(.74-.2*u)*size,g+.25*sin(u*4+t*3+i),.08+tall*u);},.17*size,i%3?c[0]:c[2],.85*a,9,6,t*.6+i);
    }
    p.copy(head);p.y+=(.26+.07*sin(t*2))*size;
    for(let i=0;i<7;i++){round(q,p,.17*size,i*2.4,.13*size*sin(i*3));for(let j=0;j<2;j++)b.smoke.tile(q,b.right,b.up,.24*size,.23*size,0xf4ead8,a,1);}
    b.gleam(p,.5*size,c[0],.35*a);
  },
  // for a thinker whose own hasn't been drawn yet
  plain(b,c,at,k,a,t){
    b.floor(at.foot,.95*at.size,c[0],a,4,t*.4);b.gleam(at.mid,.8*at.size,c[0],.6*a);
  }
};
// a soft-edged leaf or petal, lying from one point to the other
const lie=new V(),wide=new V();
function leaf(b,from,to,width,col,a){
  lie.subVectors(to,from);const half=lie.length()*.8;lie.normalize();wide.crossVectors(lie,b.view).normalize();
  w.copy(from).lerp(to,.5);
  for(let i=0;i<2;i++)b.smoke.tile(w,lie,wide,half,width,col,a,1);
  b.glow.tile(w,lie,wide,half,width,col,.6*a,1);
}
function note(b,at,size,col,a){
  b.smoke.tile(at,b.right,b.up,.1*size,.08*size,col,a,1);b.gleam(at,.14*size,col,1.3*a);
  flat(b,q,at,.055*size,.02*size);flat(b,r,at,.055*size,.3*size);line(b,q,r,.016*size,col,a);
  flat(b,q,at,.16*size,.2*size);line(b,r,q,.024*size,col,a);
}

// The light drawn in to the tip, then the comet with two threads wound round it.
function gather(b,c,tip,u,s){
  const n=b.lite?5:10;
  b.gleam(tip,.1+.3*u*u,c[0],.9*u);b.gleam(tip,.05+.1*u,c[1],u);
  for(let i=0;i<n;i++){
    const v=(u*1.4+b.rand(s+i)*.8)%1,g=i*2.4+u*5,far=.5*(1-v);
    flat(b,p,tip,far*cos(g),far*sin(g));flat(b,q,tip,far*.72*cos(g+.25),far*.72*sin(g+.25));
    b.dash(p,q,.012,c[i%3?0:2],u*v);
  }
}
const from=new V(),to=new V(),side=new V();
function arc(o,u){o.lerpVectors(from,to,u);o.y+=sin(u*PI)*(.55+.13*from.distanceTo(to));return o;}
function fly(b,c,u,t){
  const tail=Math.max(0,u-.34);
  side.subVectors(to,from).cross(b.Y).normalize();
  for(let j=0;j<3;j++)path(b,(o,v)=>{
    const z=tail+(u-tail)*v;arc(o,z);
    if(!j)return;
    const g=z*17+j*PI-t*4,wide=.15*sin(v*PI);o.addScaledVector(side,wide*cos(g));o.y+=wide*sin(g);
  },j?.026:.07,c[j],j?.9:1,16);
  arc(p,u);b.gleam(p,.36,c[0],1);b.gleam(p,.15,c[1],1.2);b.lamp(p,c[0],.55);
}

// The whole cast, as one mark for the shared brush. e.actor is the caster (wand.js): its tip, spell and colours.
export function drawCast(b,e){
  const me=e.actor,c=me.colours,age=e.age;
  if(age<LEAVES){gather(b,c,me.tip,age/LEAVES,e.seed);e.from.copy(me.tip);return;}
  from.copy(e.from);to.copy(e.to);
  if(age<LANDS){const u=(age-LEAVES)/(LANDS-LEAVES);fly(b,c,u*u*(1.6-.6*u),age);return;}
  open(b,e,age-LANDS,LIFE-LANDS,e.to,e.target.size||1,e.target.air?0:null);
}
// The same picture over the philosopher's own wand: a choice made, a champion promoted, a fight won.
export function drawFlourish(b,e){
  const me=e.actor,up=b.ease(e.age*2);
  to.copy(me.tip);to.y+=.2+.35*up;
  b.gleam(me.tip,.22,me.colours[0],1-e.age/e.life);
  open(b,e,e.age,e.life,to,.62);
}
// A lost fight: the wand coughs.
export function drawFizzle(b,e){
  const me=e.actor,t=e.age/e.life;
  b.haze(me.tip,t,e.seed,.5,0x5a5560,.6,6);b.sparks(me.tip,t,e.seed,me.colours[0],.4,8);
}
const place={mid:new V(),foot:new V(),head:new V(),size:1};
function open(b,e,t,life,at,size){
  const k=b.clamp(t/life),a=b.ease(k*7)*(1-b.ease((k-.74)/.26));
  place.size=Math.min(1.25,Math.max(.6,size));
  place.mid.copy(at);place.foot.copy(at).setY(0);place.head.copy(at);place.head.y+=.72*place.size;
  const burst=1-k*6;
  if(burst>0)b.gleam(at,.95*place.size,e.actor.colours[0],burst);
  (SPELLS[e.actor.id]||SPELLS.plain)(b,e.actor.colours,place,k,a,t,e.seed);
}
