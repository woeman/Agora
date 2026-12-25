// Finishing moves of Arabia, and of the king of birds. See mesopotamia.js for how an entry works.
import {clamp,ease,seg,out,slam,lerp,rnd,mix,TAU,HIT} from './stage.js';
const {sin,cos,abs,PI,max,min,hypot}=Math;

const flames=(s,y,h,a,one,two,seed=0)=>{       // tongues of flat fire along a line, from one side of the picture to the other
  const {W,t}=s,n=s.lite?9:15;
  for(let i=0;i<n;i++){
    const x=-W+(i+.5)/n*2*W,l=h*(.55+.45*sin(t*9+i*2.1+seed)*rnd(i)+.4*rnd(i+3+seed)),lean=.1*sin(t*7+i+seed);
    s.shape('flame',x+lean*.4,y+l*.55,l*.75,{turn:-lean,flip:(i%2?1:-1)*W/n*3.4/l,top:two,low:one,a});
  }
};

export const arabia={
  // Fish, bull, ruby, angel, world. It has put them all down on you.
  bahamut:{title:'The Weight of the World',dusk:0x020a16,draw(s){
    const {p,q,W,R,at}=s,g=slam(p,3.2),a=1-ease(q*1.7-.4),f=.95*max(R,W*.62),x=at.x*(.5+.5*g),y=lerp(.55,at.y+.08,g)+.03*sin(s.t*5)*(1-g),show=seg(p,.05,.35);
    for(let i=0;i<5;i++)s.path(u=>[-W+u*2*W,-.9+.2*i+.05*sin(u*9+s.t*3+i*2)],12,.012,0x4a9ac8,.35*(1-q),true);
    s.round(at.x,at.y-.22,(.25+.6*p)*R,0x000000,.6*show*(1-q),false,.05+.1*p);
    // from the bottom of the pile to the top
    s.shape('fish',x,y,f,{flip:s.dir,tall:.85,top:0x3a7aa4,low:0x061426,rim:0xa8e4ff,edge:.012,a:a*show});
    s.lamp(x+s.dir*f*.72,y+.05,.1,0xffe08a,1.3*a*show);s.round(x+s.dir*f*.72,y+.05,.03*f,0x05080c,a*show);
    for(let i=0;i<6;i++)s.path(u=>[x+s.dir*f*(.5-.17*i)-s.dir*.07*sin(u*PI),y+(.5-u)*.42*f*(1-.12*i)],5,.007,0xa8e4ff,.7*a*show,true);
    const oy=y+.3*f+.32*R;s.shape('ox',x,oy,.42*R,{flip:s.dir,top:0x8a5c34,low:0x1c0e08,rim:0xffd8a0,edge:.008,a:a*show});
    const gy=oy+.5*R;s.shape('gem',x,gy,.24*R,{top:0xff5a6a,low:0x4a0416,rim:0xffd0d8,edge:.008,a:a*show});s.lamp(x,gy,.5*R,0xff3a5a,.5*a*show);
    for(const w of [-1,1])s.shape('wing',x,gy+.3*R,.4*R,{flip:w,turn:w*.35,top:0xe8eefc,low:0x6a7aa0,rim:0xffffff,edge:.006,a:a*show});
    s.cracks(at.x,at.y,q*2.2,12,1.6,0x7adfff,1-q,2);s.bits(at.x,at.y,s.t-HIT,2,24,1.6,.05,0x3a6a88,0x16324a);
  }},
  // Three thousand years in the bottle. Your turn.
  djinn:{title:'Bottled Up',dusk:0x0a0618,draw(s){
    const {p,q,W,R,at}=s,size=.52*R,bx=at.x,by=min(-.05,at.y-.1)-.94*size+.02,a=1-ease(q*1.7-.5),suck=slam(p,2),neck=by+.95*size;
    // smoke going round and down into the neck, taking you with it
    for(let j=0;j<5;j++)s.path(u=>{const b=j*TAU/5+s.t*6+u*6.5,r=(1-u)**1.3*(1.05-.25*suck)*max(R*1.1,W*.62);return [bx+cos(b)*r,lerp(1.05,neck,u)+.16*sin(b)*(1-u)]},20,u=>(.19*sin(min(1,u*3+.15)*PI/2)*(1-u)+.02)*R,[0x2a3488,0x5a3a9a,0x18205a,0x7a4a2a,0x3a2a70][j],.72*out(p*2.5)*(1-ease(q*3)),false,[0x7a8aff,0xb088ff,0x4a5ad0,0xffb060,0x8a70e0][j]);
    s.shape('bottle',bx,by,size,{top:0xc88a30,low:0x2a1406,rim:0xffd88a,edge:.012,a:a*out(p*3)});
    for(let j=0;j<3;j++)s.path(u=>[bx+cos(PI+u*PI)*(.56-.02*j)*size,by-(.3+.18*j)*size+sin(PI+u*PI)*.12*size],8,.014*size,0xffe8a8,a*out(p*3));
    for(let i=0;i<5;i++)s.shape('gem',bx+(i-2)*.2*size,by-.44*size-.035*size*(2-abs(i-2)),.065*size,{top:0x6ad0ff,low:0x1a3a8a,a:a*out(p*3)});
    s.lamp(bx,by-.4*size,.75*size,0x5a7aff,(.3+1.1*q)*a);
    if(q>0)for(const f of [-1,1])s.shape('hand',bx+f*.2*size,by-.62*size,.2*size,{flip:f,top:0x9ab0ff,low:0x3a4aa0,rim:0xd8e0ff,edge:.004,a:a*seg(q,.08,.2)});   // on the inside of the glass
    const cork=slam(seg(p,.8,1),2);s.box(bx,lerp(1.4,by+1.02*size,cork),.17*size,.12*size,0x6a4022,a);s.seal(bx,by+1.02*size,.5*size,0xffc060,(1-q)*(q>0));
    // a face in the smoke, pleased about all this
    const f=seg(p,.12,.35)*(1-seg(p,.8,1)),fy=max(.5,at.y+.3);
    for(const e of [-1,1]){s.line(bx+e*.36*R,fy+.13,bx+e*.1*R,fy,.03,.012,0xffd070,f,true);s.lamp(bx+e*.22*R,fy+.03,.18,0xffb040,1.2*f)}
    s.path(u=>[bx+(u-.5)*.62*R,fy-.2-.1*sin(u*PI)],8,.02,0xffb050,f,true);
  }},
  // It swallowed the world. You were in it.
  falak:{title:'The Void Stares Back',dusk:0x030108,draw(s){
    const {p,q,W,R,at}=s,far=hypot(W,1)+.5,r=lerp(hypot(W,1)*.92,.1,ease(p)**1.6),teeth=s.lite?14:22,a=1-ease(q*1.6-.35);
    const n=s.lite?18:28;                                                  // the dark closing in: one ring, cut in blocks
    for(let i=0;i<n;i++){const b=(i+.5)/n*TAU,h=(far*1.35-r)/2,x=at.x+cos(b)*(r+h),y=at.y+sin(b)*(r+h);s.line(at.x+cos(b)*r,at.y+sin(b)*r,at.x+cos(b)*(r+2*h),at.y+sin(b)*(r+2*h),r*PI/n*1.06,(r+2*h)*PI/n*1.06,0x05020e,.96*a)}
    for(let l=0;l<3;l++)for(let i=0;i<teeth;i++){
      const b=(i+l*.33)/teeth*TAU+s.t*.35*(l%2?1:-1),r1=r+.12+.27*l*(.4+r),h=(.2+.12*l)*(.35+.65*min(1,r));
      s.line(at.x+cos(b)*r1,at.y+sin(b)*r1,at.x+cos(b)*max(.01,r1-h),at.y+sin(b)*max(.01,r1-h),r1*PI/teeth*.8,.003,mix(0xf0e4ff,0x4a2a78,l/2.6),a);
    }
    s.path(u=>[at.x+cos(u*TAU)*r,at.y+sin(u*TAU)*r],26,.022,0xb48aff,a*.9,true);
    if(q>0){                                                               // and the eye
      const o=out(q*3)*(1-seg(q,.6,1));s.shape('leaf',at.x,at.y,.62*R,{turn:PI/2,flip:o*1.2,top:0xff5a78,low:0x7a1a8a,rim:0xffb0d0,edge:.01,a});
      s.shape('leaf',at.x,at.y,.3*R*o,{flip:.6,top:0x05010a,a});s.lamp(at.x,at.y,1.1*R,0xa040ff,.7*o);
    }
  }},
  // The king of birds does not hunt serpents. He tidies them.
  garuda:{title:'Out of the Blue',dusk:0x140604,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.4),g=slam(p,3),a=1-ease(q*1.7-.4);
    s.round(at.x,.5,.62*k,0xffa030,.85*(1-q));s.lamp(at.x,.5,1.6*k,0xff6a1a,.4*(1-q));s.rays(at.x,.5,20,.5,1.9*k,.045,0xffa040,.6*(1-q),s.t*.4);
    const y=lerp(1.0,at.y+.42*R,g);
    for(const f of [-1,1])s.shape('wing',at.x+f*.03,y+.1,1.3*max(R,W*.72),{flip:f,turn:f*(.5-.6*g+.08*sin(s.t*14)),top:0xe89a2a,low:0x5a0e0c,rim:0xffe6a0,edge:.012,a});
    for(const f of [-1,1])s.shape('talon',at.x+f*.28*R,y-.12*R,.62*R,{flip:f,turn:f*.14,top:0xffc050,low:0x4a1408,rim:0xffe090,edge:.01,a});
    for(let i=0;i<3;i++){const cut=q>0?out(q*2)*(.3+.2*i):0;s.path(u=>[at.x+(u-.5)*(.95+cut)*R*(1+.2*i)*1.2,at.y-.3-.14*i+.08*sin(u*11+s.t*12+i*2)-(q>0?q*q*1.2:0)],14,u=>.06*sin(u*PI)*R+.004,0x0e3a20,.95*k*a,false,0x8ad86a)}
    s.bits(at.x,at.y,s.t-HIT,12,22,1.5,.05,0xffb83a,0xc83a1c,1,.9);
  }},
  // Algol, the demon star. It winks once.
  ghoul:{title:'Wink of an Eye',dusk:0x0c0204,draw(s){
    const {p,q,W,R,at}=s,x=at.x*.5,y=.1,open=out(seg(p,.1,.5))*(1-slam(seg(p,.72,.95),2))+out(q*5)*(1-q),wide=1.05*max(R,W*.62);
    for(let i=0;i<(s.lite?16:30);i++){const sx=(rnd(i)*2-1)*W,sy=rnd(i+40)*2-1;s.lamp(sx,sy,.03+.03*rnd(i+7),0xffd8c0,(.4+.6*sin(s.t*8+i))*(1-q))}
    const lid=u=>sin(u*PI)*.52*open*R;
    s.fill(x-wide,x+wide,20,u=>y+lid(u),()=>y,0x6a3430,0xf0d0b0,1-q*q);s.fill(x-wide,x+wide,20,()=>y,u=>y-lid(u),0xf0d0b0,0x8a4a40,1-q*q);
    const iris=.44*R;if(open>.15){
      s.round(x,y,min(iris,lid(.5)),0xc83018,1-q,false,min(iris,lid(.5)));s.rays(x,y,20,.12*R,min(iris,lid(.5)),.02,0xffb050,.9*(1-q),s.t*.3);
      s.shape('leaf',x,y,min(.4*R,lid(.5)*.95),{flip:.45,top:0x080002,a:1-q*q});s.lamp(x+.13*R,y+.13*R,.12,0xffffff,open*(1-q));
    }
    for(const f of [-1,1]){s.path(u=>[x+(u*2-1)*wide*1.04,y+f*lid(u)],18,u=>.03*(1.1-abs(u*2-1)*.7),0x12040a,1-q);s.path(u=>[x+(u*2-1)*wide*1.04,y+f*(lid(u)+.02)],18,.02,0xff7a4a,.9*(1-q),true)}
    for(let i=0;i<7;i++){const u=(i+1)/8,b=PI/2-(u-.5)*1.5;s.line(x+(u*2-1)*wide,y+lid(u),x+(u*2-1)*wide+cos(b)*.2,y+lid(u)+sin(b)*(.14+.12*open),.018,.002,0x1c060c,1-q)}
    // the light it was holding back
    if(q>0)s.line(x,y,at.x,at.y,.05,.16*(1-q),0xff8a4a,1-q,true);
    s.cracks(at.x,at.y,q*2.2,8,1,0xff6a3a,1-q,4);
  }},
  // Of smokeless fire. The smoke is yours.
  ifrit:{title:'Not Entirely Smokeless',dusk:0x140200,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.3),a=1-ease(q*1.7-.3),x=at.x*.6,size=lerp(.6,1.02,ease(p))*R,y=.08+.1*k;
    flames(s,-1.15,1.1*k,.95*a,0xd82a08,0xff8a1c);
    s.lamp(x,y,1.5*k,0xff4a10,.6*a);
    s.shape('demon',x,y,size,{top:0xe8701a,low:0x3a0402,rim:0xffd070,edge:.013,a:seg(p,.08,.35)*a});
    for(const f of [-1,1]){const [ax,ay]=s.on(f*.4,.2,x,y,size),[bx,by]=s.on(f*.1,.0,x,y,size);s.line(ax,ay,bx,by,.06*size,.015*size,0x2a0200,seg(p,.2,.4)*a);s.lamp((ax+bx)/2,(ay+by)/2,.22*size,0xffffa0,seg(p,.3,.5)*a)}
    const gape=slam(seg(p,.5,1),2)*(1-q);s.round(x,y-.46*size,.13*size+.16*size*gape,0x2a0200,seg(p,.2,.4)*a,false,.05*size+.26*size*gape);
    flames(s,-1.2,.7*k+.5*q,.95*a,0xff5a10,0xffd84a,5);
    for(let i=0;i<(s.lite?3:5);i++)s.mist(at.x+(rnd(i)-.5)*.5,at.y+.2+q*.7+.1*i,.18+.2*q,.16+.2*q,0x2a2224,.75*(q>0)*(1-q));
    s.sparks(at.x,at.y,s.t-HIT,3,34,2,0xffb040,1,-.6);
  }},
  // It grants wishes only when it must. Somebody wished.
  marid:{title:'Wish Granted',dusk:0x01101c,draw(s){
    const {p,q,W,R,at}=s,d=s.dir,a=1-ease(q*1.5-.4),far=lerp(-W*.55,at.x*d+.02,slam(p,1.8))+q*1.4,lift=out(p*1.6),x0=-W*1.1-.3;
    // a wall of water from the marid's side: a back as steep as a house and a lip that curls over
    const face=(j)=>u=>lerp(-1.15,(.86-.16*j)*lift+.06*sin(u*9+s.t*6+j*2),1-(1-u)**2*.75);
    for(let j=0;j<3;j++)s.fill(x0*d,(far-.34*j*R)*d,16,face(j),()=>-1.2,[0x0f4a74,0x17608c,0x2478a0][j],0x020c1a,.95*a);
    const cx=far-.02,cy=.86*lift-.34*R,lip=u=>{const b=PI*.62-u*4.4,r=.36*R*(1-u*.55);return [(cx+cos(b)*r*1.15)*d,cy+sin(b)*r]};
    s.fill((far-.02)*d,(far+.24*R)*d,6,u=>cy+.33*R*(1-u*u*.7),u=>lerp(-1.2,cy-.2*R,u**.35),0x0f4a74,0x020c1a,.95*a);
    s.path(lip,22,u=>(.13*(1-u*.75))*R,0x3a9ac0,a,false,0xd8f8ff);s.path(lip,22,.03,0xffffff,.9*a,true);
    s.path(u=>[(x0+(far-x0)*u)*d,face(0)(u)],14,.022,0xd8f8ff,.9*a,true);
    for(let i=0;i<(s.lite?8:16);i++){const v=(s.t*2+rnd(i+9))%1;s.lamp((cx+(rnd(i)-.2)*.6*R)*d,cy+.4*R*rnd(i+3)-.7*v*v,.06,0xe8fcff,(1-v)*a)}
    // his face, in it
    const e=seg(p,.2,.5)*(1-q),ex=far-.62*R,ey=.36*lift;
    for(const f of [-1,1]){s.line((ex+f*.3*R)*d,ey+.12,(ex+f*.08*R)*d,ey+.02,.034,.012,0xf0ffff,e,true);s.lamp((ex+f*.18*R)*d,ey+.03,.2,0x9ff0ff,1.2*e)}
    s.path(u=>[(ex+(u-.5)*.6*R)*d,ey-.2-.07*sin(u*PI)],8,.018,0xc8f4ff,e,true);
    s.mist(at.x,at.y-.05,.55*R,.3,0xe0f8ff,.8*(q>0)*(1-q));s.sparks(at.x,at.y,s.t-HIT,8,34,2,0xbff0ff);
  }},
  // One half from the left, one half from the right. You are in the middle of its reunion.
  nasnas:{title:'Two Halves, One Hole',dusk:0x080410,draw(s){
    const {p,q,W,R,at}=s,g=slam(p,4),a=1-ease(q*1.7-.4),size=.95,x=lerp(W*.72,0,g),hop=abs(sin(p*PI*3))*.18*(1-g);
    for(const f of [-1,1]){
      for(let i=2;i>=0;i--){const lag=i*.07,x1=lerp(W*.72,0,slam(max(0,p-lag),4));s.shape('half',at.x+f*(x1+.004),-.02+hop,size,{flip:f,top:f>0?0xd8c0ff:0x5a3a98,low:f>0?0x4a2a80:0x140824,rim:0xe8d8ff,edge:.012,a:a*(i?.16:1)})}
      const ex=at.x+f*(x+.15),ey=.72+hop;s.lamp(ex,ey,.15,0xfff0a0,1.4*a);
      s.path(u=>[at.x+f*(x+.02+u*.13),.6+hop-.03*sin(u*PI)],5,.012,0x120420,a);
      s.line(at.x+f*x,-1.1,at.x+f*x,1.1,.012,.012,0xcbadfa,.8*(1-q),true);
    }
    if(q>0){s.line(at.x,-1.2,at.x,1.2,.3*(1-q),.3*(1-q),0xe0c8ff,1-q,true);s.cracks(at.x,at.y,q*2,8,1.1,0xcbadfa,1-q,3)}
  }},
  // It hunts elephants. It does not always hold on to them.
  roc:{title:'Air Freight',dusk:0x0a0c14,draw(s){
    const {p,q,W,R,at}=s,carry=ease(seg(p,0,.45)),drop=slam(seg(p,.5,1),2),size=.68*max(R,min(1.1,W*.75)),a=1-ease(q*1.7-.5);
    const bx=lerp(-s.dir*W*1.6,at.x,carry),by=.78+.05*sin(s.t*9)+.7*seg(p,.55,.95),flap=.4*sin(s.t*9);
    for(const f of [-1,1])s.shape('wing',bx,by,1.25*max(.85,W*.68),{flip:f,turn:f*(.05+flap),top:0xa8794a,low:0x2a180e,rim:0xffd8a0,edge:.012,a:1-q});
    const ex=lerp(bx,at.x,drop),ey=lerp(by-.72*size-.25,at.y+.28*size,drop),turn=drop*.5*-s.dir*(1-seg(drop,.8,1))+.05*sin(s.t*14)*(1-drop);
    s.shape('elephant',ex,ey,size,{flip:s.dir,turn,top:0x8a8e9a,low:0x20222c,rim:0xe8ecff,edge:.011,a});
    {const [x0,y0]=s.on(.66,-.06,ex,ey,size,turn,s.dir),[x1,y1]=s.on(1.02,-.2,ex,ey,size,turn,s.dir);s.line(x0,y0,x1,y1,.05*size,.004,0xfff4dc,a);
      const [cx,cy]=s.on(.52,.26,ex,ey,size,turn,s.dir);s.round(cx,cy,.05*size,0xffffff,a);s.round(cx+.01,cy,.026*size,0x101018,a);
      s.path(u=>s.on(.3+.24*sin(u*PI),.44-.52*u,ex,ey,size,turn,s.dir),6,.012,0x24262e,a)}
    if(p<.55)for(const f of [-1,1])s.shape('talon',bx+f*.24*size,by-.3,.36*size+.1,{flip:f,top:0xd8a050,low:0x5a3414,rim:0xffe0a0,edge:.008});
    // the shadow that gives it away
    if(drop>.6)s.round(at.x,at.y-.26,(.12+.5*seg(p,.45,1))*R,0x000000,.6*seg(p,.45,.7)*(1-q),false,(.04+.12*seg(p,.45,1)));
    if(drop>0&&q<=0)for(let i=0;i<8;i++){const x=ex+(rnd(i)-.5)*1.4*size;s.line(x,ey+.5*size,x,ey+.5*size+.7*drop,.012,.002,0xe8f0ff,.6*drop,true)}
    s.cracks(at.x,at.y-.12,q*2.5,12,1.5,0xffd8a0,1-q,5);
    for(let i=0;i<(s.lite?4:7);i++){const f=i/6*2-1;s.mist(at.x+f*(.3+.9*out(q)),at.y-.2,.2+.15*q,.15,0xb8a890,.7*(q>0)*(1-q))}
  }}
};
