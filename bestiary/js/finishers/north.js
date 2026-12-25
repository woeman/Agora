// Finishing moves of the North. See mesopotamia.js for how an entry works.
import {clamp,ease,seg,out,slam,lerp,rnd,mix,TAU,HIT} from './stage.js';
const {sin,cos,abs,PI,max,min,hypot}=Math;

export const north={
  // She only ever announces it. The timing is a coincidence.
  banshee:{col:0xb8d4ff,title:'Notice of Decease',dusk:0x04060c,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.4),a=1-ease(q*1.6-.3),x=at.x*.5,y=.18,size=lerp(.5,.72,p)*R,cry=ease(seg(p,.35,.8));
    for(let i=0;i<(s.lite?12:22);i++){const u=i/(s.lite?11:21)*2-1,b=PI/2-u*2.75,l=(1.1+.5*rnd(i))*k;s.path(v=>[x+cos(b)*(.36*size+v*l)+.09*sin(v*6-s.t*8+i)*v,y+.25*size+sin(b)*(.5*size+v*l*.8)+.06*sin(v*5+s.t*6+i)*v],8,v=>.034*(1.05-v)*(1+rnd(i)),i%3?0xa8b8cc:0x4a5a78,.8*k*a)}
    s.shape('face',x,y,size,{tall:1.2,top:0xd8e4f4,low:0x3a4a68,rim:0xffffff,edge:.01,a:k*a});
    for(const f of [-1,1]){s.shape('leaf',x+f*.22*size,y+.22*size,.24*size,{turn:-f*.5,flip:1.5,top:0x04060e,a:k*a});s.lamp(x+f*.22*size,y+.2*size,.13*size,0x9ad0ff,1.2*k*a)}
    const m=.08+.3*cry;s.round(x,y-.36*size,.17*size+.05*size*cry,0x04060e,k*a,false,m*size);
    for(let i=0;i<7;i++){const v=(s.t*1.7+i/7)%1;if(cry>.02){const cx=lerp(x,at.x,v),cy=lerp(y-.36*size,at.y,v);s.path(u=>[cx+cos(u*TAU)*(.08+1.1*v)*max(R,.7),cy+sin(u*TAU)*(.08+1.1*v)*max(R,.7)*(1+.04*sin(u*40))],s.lite?16:26,.016,0xc4dcf4,cry*(1-v)*a,true)}}
    s.cracks(at.x,at.y,q*2.4,12,1.4,0xe8f4ff,1-q,2);   // glass
  }},
  // It guards its mound. There is room for one more.
  draugr:{col:0x7affd0,title:'Grave Consequences',dusk:0x040a08,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.5),g=slam(seg(p,.35,1),2.6),a=1-ease(q*1.7-.5);
    s.round(at.x*.4,-1.5,1.15*max(1,W*.8),0x14201c,k*(1-q*.8));s.path(u=>[at.x*.4+cos(PI*(1-u))*1.15*max(1,W*.8),-1.5+sin(PI*u)*1.15*max(1,W*.8)],18,.014,0x8fd3b8,.7*k*(1-q),true);
    for(let i=0;i<7;i++){                                                                  // hands, out of the ground, reaching for the same place
      const u=i/6*2-1,h=ease(seg(p,.12+rnd(i)*.2,.6+rnd(i)*.15)),x=at.x+u*.95*max(R,W*.7),turn=-u*.7+.08*sin(s.t*9+i),y=lerp(-1.7,-.72+.2*(1-abs(u)),h)-g*.05-q*.7,size=(.42+.1*rnd(i+3))*R;
      s.shape('hand',lerp(x,at.x+u*.5*R,g),y,size,{flip:i%2?1:-1,turn:turn*(1-g*.2),top:0x6a8a7a,low:0x0c1612,rim:0x88d8b8,edge:.006,a:min(1,h*4)*a});
    }
    const y=lerp(1.7,at.y+.2,g),size=.72*R;                                               // the headstone, already carved
    s.shape('stone',at.x,y,size,{turn:.12*(1-g),top:0x7a8a86,low:0x303c3a,rim:0xc0ffe4,edge:.012,a});
    for(let i=0;i<4;i++){const rx=at.x+(i-1.5)*.22*size;s.line(rx,y+.5*size,rx,y+.02*size,.018*size,.018*size,0x101a18,a);s.line(rx,y+(.42-.1*(i%2))*size,rx+.1*size,y+(.28-.1*(i%2))*size,.018*size,.014*size,0x101a18,a);s.lamp(rx+.03*size,y+.27*size,.17*size,0x7affd0,seg(p,.8,1)*a*.8)}
    s.line(at.x-.42*size,y-.18*size,at.x+.42*size,y-.18*size,.014*size,.014*size,0x101a18,a);
    s.cracks(at.x,at.y-.12,q*2,8,1.1,0x8fd3b8,1-q,7);s.bits(at.x,at.y-.2,s.t-HIT,4,22,1.4,.045,0x4a3c2c,0x24302c);
  }},
  // It has some gold. It would like you to have fire instead.
  fafnir:{title:'Hostile Takeover',dusk:0x120400,draw(s){
    const {p,q,W,R,at}=s,d=s.dir,k=out(p*1.5),a=1-ease(q*1.6-.35),size=.95*max(R,min(1,W*.62)),x=lerp(-d*(W+.9),-d*(W-.42*size),k),y=.3+.03*sin(s.t*5),mx=x+d*.8*size,my=y-.22*size;
    // the hoard
    for(let i=0;i<(s.lite?16:28);i++){const u=rnd(i)*2-1,h=(1-u*u)*.32,cx=u*W,cy=-1.02+h*rnd(i+3)*1.6*k,w=.045+.03*rnd(i+7);s.round(cx,cy,w,i%3?0xe8b030:0xb87818,k*a,false,w*(.35+.3*rnd(i+9)));if(i%4===0)s.lamp(cx,cy,.09,0xffe890,(.5+.5*sin(s.t*10+i))*k*a)}
    const blast=seg(p,.42,.9),reach=out(blast)*1.25;
    if(blast>0){const ex=lerp(mx,at.x+d*.25,min(1,reach)),ey=lerp(my,at.y,min(1,reach));
      s.line(mx,my,ex,ey,.06,.75*blast*(1+.5*q),0xff3a08,.9*a,true);s.line(mx,my,ex,ey,.04,.45*blast,0xff9a20,a,true);s.line(mx,my,ex,ey,.02,.14*blast,0xfff0b0,a,true);
      const n=s.lite?10:18;for(let i=0;i<n;i++){const v=((i/n)+s.t*2.2)%1,b=(rnd(i)-.5)*1.1*v*blast,l=(.14+.32*v)*(1+q);s.shape('flame',lerp(mx,ex,v)+b*.3,lerp(my,ey,v)+b,l,{turn:d*-PI/2+(rnd(i+2)-.5),flip:i%2?1:-1,top:i%2?0xffc83a:0xff5a10,low:0xd83a08,a:(1-v*.5)*a})}}
    s.shape('dragon',x,y,size,{flip:d,turn:d*.1*sin(p*3),top:0x8a5420,low:0x140804,rim:0xffb850,edge:.013,a});
    const [ex,ey]=s.on(.34,.16,x,y,size,0,d);s.lamp(ex,ey,.2,0xffe040,1.5*a);s.lamp(mx,my,.4,0xff7a20,(.5+blast)*a);
    s.sparks(at.x,at.y,s.t-HIT,5,34,2,0xffb040);
    for(let i=0;i<9;i++){const u=s.t-HIT;if(u>0)s.round(at.x+(rnd(i)-.5)*1.6*u*1.6,at.y+.9*u-2*u*u+rnd(i)*.2,.045,0xffd050,a,false,.045*abs(sin(s.t*14+i)))}   // it pays you a little, on impact
  }},
  // They bound him with a ribbon. It was a very good ribbon.
  fenrir:{col:0xa8c0ff,title:'Off the Leash',dusk:0x05070e,draw(s){
    const {p,q,W,R,at}=s,d=s.dir,k=out(p*1.4),snap=seg(p,.4,.5),g=slam(seg(p,.5,1),3),a=1-ease(q*1.7-.4);
    s.round(-at.x*.3,.5,.44*R*k,0xb8c4e4,.95*(1-q));s.lamp(-at.x*.3,.5,1.2*k,0x7a94e0,.35*(1-q));
    const size=lerp(.62,1.3,g)*R,x=lerp(-d*.55*W,at.x-d*.42*size,g),y=lerp(-.05,at.y+.12*size,g)+.02*sin(s.t*40)*(1-snap);
    s.shape('wolf',x,y,size,{flip:d,turn:d*(.22*(1-g)-.1*g),top:0x4a5472,low:0x06070e,rim:0xdce6ff,edge:.013,a:k*a});
    const [ex,ey]=s.on(.12,.24,x,y,size,d*(.22*(1-g)),d);s.lamp(ex,ey,.17*size+.05,0xffd040,1.5*k*a);
    for(let j=0;j<4;j++){                                                                     // the ribbon, then the pieces of it
      const w=snap>0?out(seg(p,.4,.75)):0,y0=.72-.42*j;for(const f of [-1,1]){s.path(u=>{const v=f*(W*1.1-(W*1.1)*u*(1-w*.75));return [v,y0+f*.16*(1-u)*(j%2?1:-1)-.13*w*sin(u*7+s.t*18+j)*(1+w)]},10,.024,0xe8c0d8,(1-seg(p,.75,1))*k*a,false,0xffffff)}
      if(snap>0&&snap<1)s.lamp((rnd(j)-.5)*.3,y0,.5,0xffffff,1-snap);
    }
    for(let i=0;i<4;i++){const c=out(q*5),o=(i-1.5)*.17*R,x0=at.x-d*.5*R+o,y0=at.y+.62*R;s.line(x0,y0,lerp(x0,x0+d*1.0*R,c),lerp(y0,y0-1.2*R,c),.004,.05*(1-q*.6),0xf0f6ff,(q>0)*(1-q),true);s.line(x0,y0,lerp(x0,x0+d*1.0*R,c),lerp(y0,y0-1.2*R,c),.001,.022*(1-q),0x04050a,(q>0)*(1-q))}
  }},
  // So long that it goes all the way round. You are what it was going round.
  jormungandr:{title:'What Goes Around',dusk:0x010a10,draw(s){
    const {p,q,W,R,at}=s,k=ease(p*1.25),g=slam(seg(p,.55,1),3),a=1-ease(q*1.7-.4),rx=lerp(W*.94,.36*R,g),ry=lerp(.88,.34*R,g),cx=at.x*g,cy=at.y*g,wide=lerp(.17,.13,g)*max(R,.72),turn=2.2+s.t*1.1+g*3,len=k*(TAU-.42);
    for(let i=0;i<4;i++)s.path(u=>[-W+u*2*W,-.8+.32*i+.05*sin(u*8+s.t*3+i)],12,.012,0x3a9ab0,.3*k*(1-q),true);
    const ring=u=>{const b=turn-u*len;return [cx+cos(b)*rx,cy+sin(b)*ry]};
    s.path(ring,s.lite?28:44,u=>wide*min(1,.12+(1-u)*2.4)*(u<.04?.8:1),0x24707e,a,false,0x081c2c);
    s.path(ring,s.lite?28:44,u=>wide*.34*min(1,.1+(1-u)*2.4),0x78c0b4,.5*a);
    const m=s.lite?16:30;for(let i=1;i<m;i++){const u=i/m*.95,[x,y]=ring(u),b=turn-u*len;s.shape('leaf',x+cos(b)*wide*.8,y+sin(b)*wide*.8,wide*.62,{turn:b-PI/2,flip:.8,top:0x8affea,low:0x145a6a,a})}
    const b=turn+.06,hx=cx+cos(b)*rx,hy=cy+sin(b)*ry;
    s.shape('snake',hx,hy,.34*max(R,.75),{turn:b+PI/2,flip:1,top:0x8ae8d8,low:0x123a50,rim:0xd8fff6,edge:.01,a});s.lamp(hx+cos(b)*.03,hy+sin(b)*.03,.12,0xffd850,1.5*a);
    s.sparks(at.x,at.y,s.t-HIT,3,30,1.9,0x9ff0e8);
  }},
  // Sailors took it for an island. It was offended.
  kraken:{title:'Getting a Grip',dusk:0x020812,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.4),a=1-ease(q*1.6-.35),n=s.lite?6:8;
    s.round(at.x*.4,-1.12,.72*R*k+.05,0x4a1828,a);for(const f of [-1,1]){const x=at.x*.4+f*.3*R,y=-.78;s.round(x,y,.13*R*k,0xffc850,a);s.box(x,y,.1*R*k,.022,0x100408,a);s.lamp(x,y,.36*R,0xffa030,.6*k*a)}
    for(let i=0;i<n;i++){
      const f=i%2?1:-1,j=Math.floor(i/2)/(n/2-1||1),sx=f*(W+.12),sy=lerp(1.15,-.9,j),grow=ease(seg(p,.06*i,.45+.05*i)),g=slam(seg(p,.62,1),3);
      const tx=lerp(f*W*.35,at.x+f*.12*R,g),ty=lerp(sy*.5+.25,at.y+.14*(.5-j),g);
      const arm=u=>{const v=u*grow,c=(1-g)*.24;return [lerp(sx,tx,v)+c*sin(v*8+s.t*4+i)*v*.8,lerp(sy,ty,v)+c*cos(v*7+s.t*3.4+i)*(v)+.22*sin(v*PI)*(1-j*1.4)]};
      const w=u=>(.125*(1-u)**.8+.012)*max(R,.72);
      s.path(arm,s.lite?12:18,w,0x3a101c,a,false,0x9a4450);s.path(u=>{const v=arm(u);return [v[0],v[1]-w(u)*.55]},s.lite?12:18,u=>w(u)*.3,0xd89a88,.8*a);
      for(let c=1;c<(s.lite?5:8);c++){const u=c/8,[x,y]=arm(u);s.round(x,y-w(u)*.5,w(u)*.3,0x5a1c2c,a)}
    }
    for(let i=0;i<9;i++){const v=(s.t*.8+rnd(i))%1;s.ring((rnd(i*3)*2-1)*W,lerp(-1,1,v),.04+.05*rnd(i),0x9fe0f4,.7*(1-v)*k*a)}
    if(q>0)s.path(u=>[at.x+cos(u*TAU*2)*.3*R*(1-.4*out(q*3))*(1-u*.2),at.y-.2+u*.45],24,.055*R,0xa84a5c,a,false,0xffa090);
    s.sparks(at.x,at.y,s.t-HIT,4,28,1.8,0x9fe8ff);
  }},
  // Eight legs, and it makes a point of using all of them.
  sleipnir:{col:0x9fcfff,title:'Eight Valid Points',dusk:0x050912,draw(s){
    const {p,q,W,R,at}=s,d=s.dir,k=out(p*1.6),a=1-ease(q*1.7-.4);
    s.shape('horse',lerp(-d*(W+.6),at.x*.3-d*.18*R,k),.36+.05*abs(sin(s.t*11)),.8*max(R,min(1,W*.6)),{flip:d,top:0x8a98b4,low:0x0c1220,rim:0xe8f4ff,edge:.012,a});
    {const hx=lerp(-d*(W+.6),at.x*.3-d*.18*R,k),hy=.36+.05*abs(sin(s.t*11)),z=.8*max(R,min(1,W*.6)),[ex,ey]=s.on(.26,.3,hx,hy,z,0,d);s.lamp(ex,ey,.13,0x9fe0ff,1.5*a);
      for(let i=0;i<7;i++)s.path(u=>{const [mx,my]=s.on(-.16-.1*i-u*.42,.66-.17*i+.12*sin(u*5+s.t*9+i),hx,hy,z,0,d);return [mx,my]},7,u=>.045*(1.05-u),i%2?0xe8eef8:0x8a9ab8,a)}
    for(let i=0;i<8;i++){                                                                   // one, two, three, four...
      const last=i===7,t0=.22+i*.098,g=last?slam(seg(p,.72,1),3):slam(seg(p,t0-.1,t0),2);if(!g)continue;
      const u=i/7,x=last?at.x:at.x+((i%2?1:-1)*(.85-.1*i))*max(R,W*.75),y0=last?at.y:-.62+.22*rnd(i),size=(last?.6:.34)*R,up=last?0:out(seg(p,t0+.02,t0+.2));
      s.shape('hoof',x,lerp(1.8,y0+.95*size,g)+up*2.2,size,{flip:d,top:0xd8e0ee,low:0x2a3448,rim:0xffffff,edge:.009,a});
      const after=p>=1?1:seg(p,last?1:t0,(last?1:t0)+.35);if(g>=1&&!last){s.cracks(x,y0,after*2,5,.34*R,0x9fcfff,(1-after*.5)*a,i);s.ring(x,y0,.1+.4*after,0x9fcfff,1-after)}
    }
    s.cracks(at.x,at.y,q*2.4,11,1.4,0x9fcfff,1-q,3);s.bits(at.x,at.y,s.t-HIT,8,20,1.5,.04,0xb8c8e0,0x4a5a78);
  }}
};
