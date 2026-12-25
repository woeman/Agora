// Finishing moves of the Nile, West Africa and the South. See mesopotamia.js for how an entry works.
import {clamp,ease,seg,out,slam,lerp,rnd,mix,TAU,HIT} from './stage.js';
const {sin,cos,abs,PI,max,min,hypot,atan2}=Math;

export const africa={
  // Your heart is weighed. It is over the limit.
  ammit:{col:0xa8d860,title:'Heart Failure',dusk:0x0c0a04,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.8),tip=.42*ease(seg(p,.3,.7)),a=1-ease(q*1.8-.2),y=.62,span=.62*R,x=at.x*.6;
    s.line(x,1.2,x,-.1,.022,.022,0xc89a40,k*a);s.round(x,y,.06,0xffe08a,k*a);
    s.line(x-span*cos(tip),y-span*sin(tip),x+span*cos(tip),y+span*sin(tip),.028,.028,0xe8b850,k*a);
    const pan=(f)=>{const px=x+f*span*cos(tip),py=y+f*span*sin(tip);for(const e of [-1,1])s.line(px,py,px+e*.16*R,py-.36,.006,.006,0xffd880,k*a);s.path(u=>[px+(u*2-1)*.2*R,py-.36-.07*sin(u*PI)],8,.024,0xe8b850,k*a);return [px,py-.36]};
    const [hx,hy]=pan(-1),[fx,fy]=pan(1);
    s.shape('feather',fx,fy+.12,.17*R,{turn:.5+.1*sin(s.t*5),top:0xffffff,low:0xc8d8e8,rim:0xffffff,edge:.005,a:k*a});
    const slip=slam(seg(p,.62,1),2),cx=lerp(hx,at.x,slip),cy=lerp(hy+.12,at.y,slip),beat=1+.14*abs(sin(s.t*13));
    s.shape('heart',cx,cy,.17*R*beat,{turn:-.3-slip*2,top:0xff4a50,low:0x7a0c18,rim:0xff9a90,edge:.008,a:k*(1-seg(q,0,.12))});s.lamp(cx,cy,.4*R,0xff3a30,.5*k*(1-q));
    // and something under the scales opens its mouth
    const open=lerp(.1,.62,ease(seg(p,.35,.8)))*(1-slam(seg(p,.88,1),2)),size=1.5*max(R,W*.66),jx=at.x-s.dir*size*.62;
    s.shape('jawlow',jx,at.y-.12,size,{flip:s.dir,turn:-s.dir*open*.55,top:0x8a9a58,low:0x20280e,rim:0xe0f090,edge:.011,a:seg(p,.3,.5)*a});
    s.shape('jawtop',jx,at.y-.02,size,{flip:s.dir,turn:s.dir*open,top:0x9aaa62,low:0x3a4420,rim:0xe0f090,edge:.011,a:seg(p,.3,.5)*a});
    const [ex,ey]=s.on(.2,.26,jx,at.y-.02,size,s.dir*open,s.dir);s.lamp(ex,ey,.13,0xffb030,1.4*seg(p,.4,.55)*a);
    s.sparks(at.x,at.y,s.t-HIT,6,26,1.5,0xff5a4a);
  }},
  // All stories are his. This is how yours goes.
  anansi:{col:0xffc060,title:'And That Is the End',dusk:0x0a0604,draw(s){
    const {p,q,W,R,at}=s,n=s.lite?10:14,far=hypot(W,1)+.4,pull=slam(seg(p,.6,1),3),a=1-ease(q*1.8-.2);
    const spoke=i=>i/n*TAU+.2*rnd(i),reach=i=>far*out(seg(p,i/n*.25,.2+i/n*.25));
    for(let i=0;i<n;i++){const b=spoke(i),r=reach(i);s.line(at.x,at.y,at.x+cos(b)*r,at.y+sin(b)*r,.005,.009,0xf0e8d8,.95*a)}
    for(let j=1;j<=(s.lite?5:8);j++){                                                     // round and round, then all of it at once
      const r=(.13+.17*j)*lerp(1,.16,pull)*(1+q),k=seg(p,.18+j*.045,.3+j*.045);if(!k)continue;
      for(let i=0;i<n*k;i++){const b=spoke(i),c=i===n-1?spoke(0)+TAU:spoke(i+1),m=(b+c)/2,x0=at.x+cos(b)*r,y0=at.y+sin(b)*r,x1=at.x+cos(c)*r,y1=at.y+sin(c)*r,mx=at.x+cos(m)*r*.86,my=at.y+sin(m)*r*.86;
        s.line(x0,y0,mx,my,.005,.005,0xf8f0e0,a);s.line(mx,my,x1,y1,.005,.005,0xf8f0e0,a)}
    }
    for(let i=0;i<8;i++){                                                                // eight legs, from every corner
      const f=i<4?-1:1,h=(i%4)/3,k=ease(seg(p,.3+.05*(i%4),.7+.05*(i%4))),x0=f*(W+.15),y0=lerp(1.05,-1.1,h),x2=lerp(x0,at.x+f*.1,k*.97),y2=lerp(y0,at.y+.06*(1.5-i%4),k*.97),mx=(x0+x2)/2,my=max(y0,y2)+.34*(1-pull*.5);
      s.line(x0,y0,mx,my,.055,.036,0x2a1a10,a*(k>0));s.line(mx,my,x2,y2,.036,.004,0x5a3a1c,a*(k>0));
      s.line(x0,y0+.03,mx,my+.02,.01,.01,0xffc060,.8*a*(k>0),true);s.line(mx,my+.02,x2,y2,.01,.004,0xffc060,.8*a*(k>0),true);s.round(mx,my,.042,0xe0a040,a*(k>0));
    }
    s.sparks(at.x,at.y,s.t-HIT,2,26,1.5,0xffe0a0);
  }},
  // It ate the sun. There is an emergency exit, but you can't see it.
  apep:{col:0xb070ff,title:'Lights Out',dusk:0x000000,draw(s){
    const {p,q,W,R,at}=s,x=at.x*.4,y=.34,r=.42*R,slide=ease(seg(p,.05,.55)),mx=lerp(x+s.dir*1.4,x,slide),night=seg(p,.35,.6)*(1-ease(q*1.6));
    s.lamp(x,y,1.7,0xff9a30,.7*(1-night)*(1-q)*out(p*4));s.round(x,y,r,0xffc050,(1-q)*out(p*4));
    s.rays(x,y,24,r,r*(2+.4*sin(s.t*3)),.045,0xffb050,.8*(1-q)*(1-.8*seg(p,.7,.9)),s.t*.2);
    s.wash(0x020106,.84*night);
    s.round(mx,y,r*1.03,0x04020a,1-q);
    for(let i=0;i<3;i++)s.path(u=>[mx+cos(u*TAU)*r*(1.05+.03*i),y+sin(u*TAU)*r*(1.05+.03*i)],26,.02+.012*i,i?0xff7a2a:0xffe8b0,(.9-.25*i)*seg(slide,.75,1)*(1-seg(p,.75,.95))*(1-q),true);
    // the coil that did it
    s.path(u=>{const b=2.6+u*6.6;return [x+cos(b)*r*(1.95-.5*u),y-.06+sin(b)*r*(1.5-.38*u)]},26,u=>.085*R*(1.1-.3*u),0x140820,seg(p,.2,.5)*(1-q),false,0x5a3478);
    s.path(u=>{const b=2.6+u*6.6;return [x+cos(b)*r*(2.05-.5*u),y-.02+sin(b)*r*(1.6-.38*u)]},26,.01,0xffc850,.8*seg(p,.2,.5)*(1-seg(p,.75,.95))*(1-q),true);
    // in the dark: two eyes, then the rest of it
    const g=slam(seg(p,.6,1),3),size=lerp(.36,1.15,g)*R,hx=at.x-s.dir*size*.42,hy=lerp(-.35,at.y+.05,g),k=seg(p,.5,.65)*(1-ease(q*1.8-.2));
    s.shape('snake',hx,hy,size,{flip:s.dir,top:0x5a2c78,low:0x0c0416,rim:0xffb84a,edge:.012,a:k});
    const [ex,ey]=s.on(.3,.24,hx,hy,size,0,s.dir);s.lamp(ex,ey,.26*size,0xffd030,1.5*k);
    s.sparks(at.x,at.y,s.t-HIT,4,28,1.8,0xffb84a);
  }},
  // The first morning. It is too early for this.
  bennu:{col:0xffa040,title:'Rise and Shine',dusk:0x120608,draw(s){
    const {p,q,W,R,at}=s,rise=ease(p*1.05),x=at.x*.5,y=lerp(-1.5,-.28,rise),r=.66*R,a=1-ease(q*1.6-.2);
    for(let i=0;i<4;i++)s.fill(-W*1.05,W*1.05,2,()=>-.5+.5*i+.001,()=>-1+.5*i,[0xd8502a,0x8a2c40,0x40204c,0x0e0a24][i],[0xffa040,0xd8502a,0x8a2c40,0x40204c][i],.75*rise*a);
    s.rays(x,y,26,r,2.6*rise,.09,0xffd080,.75*a,s.t*.12);s.lamp(x,y,1.9,0xff8a30,.45*a);
    s.round(x,y,r,0xffc860,a);s.round(x,y,r*.92,0xffe6a0,.8*a);
    for(let i=0;i<4;i++)s.box(x,-.86-.05*i+.02*sin(s.t*5+i),r*(1.2-.2*i),.012,0xfff0c0,.8*a);       // the first waters
    const up=out(seg(p,.25,.8)),size=.72*R;
    for(const f of [-1,1])s.shape('wing',x+f*.04,lerp(-1.6,-.25,up),1.25*max(R,W*.72)*ease(seg(p,.3,.8)),{flip:f,turn:f*(.45-.1*sin(s.t*8)),top:0xd8641e,low:0x24060e,rim:0xffe0a0,edge:.011,a:.95*a});
    s.shape('heron',x-.02,lerp(-1.6,-.08,up),size,{flip:s.dir,top:0x2a1420,low:0x0c060c,rim:0xffd890,edge:.012,a});
    for(let i=0;i<2;i++)s.path(u=>{const [hx,hy]=s.on(-.05-u*(.7+.1*i),.72+.18*sin(u*2.4)-.12*i*u,x-.02,lerp(-1.6,-.08,up),size,0,s.dir);return [hx,hy]},8,u=>.016*(1.1-u),0x1a0c14,a);
    const beam=slam(seg(p,.7,1),3);s.line(x,y+r*.4,at.x,at.y,.12*beam,.3*beam*(1-q)+.001,0xfff0b8,a*beam,true);
    s.sparks(at.x,at.y,s.t-HIT,9,32,1.6,0xffc860,1,-.9);
  }},
  // One sorceress. A great many buffalo.
  buffalo:{col:0xe8a860,title:'Herd Mentality',dusk:0x0e0704,draw(s){
    const {p,q,W,R,at}=s,d=s.dir,n=s.lite?7:11,a=1-ease(q*1.7-.5);
    for(let i=0;i<n;i++){                                                                 // back row first
      const row=i/n,size=lerp(.2,.62,row)*R,k=seg(p,.1+rnd(i)*.2,1),run=slam(k,1.7),lane=((i*.618)%1)*2-1,x=lerp(lane*W*1.1,at.x*.6+lane*.9*W,run),y=lerp(.42,-.38,row)+abs(sin(s.t*13+i*2))*.07-run*.12*row+(q>0?-.5*q:0),grow=1+run*.7+q*1.1;
      s.shape('buffalo',x,y,size*grow,{turn:.09*sin(s.t*13+i),top:mix(0x2a1c14,0x7a5436,row),low:0x100806,rim:mix(0x8a6a48,0xffdc98,row),edge:.006+.007*row,a:min(1,k*6)*a});
      if(row>.5)for(const f of [-1,1]){const [ex,ey]=s.on(f*.22,-.02,x,y,size*grow,0);s.lamp(ex,ey,.13*size*grow,0xffa040,1.1*min(1,k*6)*a)}
    }
    for(let i=0;i<(s.lite?4:7);i++)s.mist(-W+(i+.5)/7*2*W*(s.lite?1.7:1),-.82+.1*sin(s.t*6+i),.32,.2,0xb08a60,.6*out(p*2)*a);
    // her charms swing in front of it all
    for(let i=0;i<9;i++){const u=i/8*2-1,x=u*W*.9,y=.92-.13*(1-u*u)+.02*sin(s.t*8+i);s.round(x,y,.042,0xf2e6cc,out(p*2)*a,false,.028);s.line(x-.026,y,x+.026,y,.005,.005,0x4a3020,out(p*2)*a)}
    s.cracks(at.x,at.y-.1,q*2.2,9,1.2,0xe8c48a,1-q,5);
  }},
  // Your heart is lighter than a feather. That was not the good news you hoped for.
  jackal:{col:0xffd060,title:'Case Dismissed',dusk:0x080602,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.6),shut=slam(p,3.4),a=1-ease(q*1.6-.35),size=.95*R;
    for(const f of [-1,1]){const x=at.x*.3+f*(W<.7?W*.95:W*.62-.06);s.shape('jackal',x,.28-.4*(1-k),size*.72,{flip:-f,top:0x24202e,low:0x040306,rim:0xffd060,edge:.012,a:k*a*(1-seg(p,.85,1))});
      const [ex,ey]=s.on(.18,.14,x,.28-.4*(1-k),size*.72,0,-f);s.lamp(ex,ey,.13,0xffe080,1.4*seg(p,.2,.4)*(1-seg(p,.85,1))*a)}
    for(const f of [-1,1]){                                                               // the doors of the tomb
      const edge=lerp(W+1.1,0,shut),half=max(W,.9)*1.05,x=at.x+f*(edge+half);
      s.box(x,0,half,1.1,0x6a5232,.97*a);s.box(at.x+f*(edge+.03),0,.03,1.1,0xe0b050,a);
      for(let r=0;r<6;r++)for(let c=0;c<3;c++){const gx=at.x+f*(edge+.2+c*.26),gy=.8-r*.32,m=(r*3+c)%4;
        if(m===0)s.round(gx,gy,.055,0x2a1c0c,a);else if(m===1){s.line(gx,gy-.08,gx,gy+.05,.012,.012,0x2a1c0c,a);s.round(gx,gy+.07,.035,0x2a1c0c,a)}else if(m===2)s.line(gx-.08,gy,gx+.08,gy,.02,.02,0x2a1c0c,a);else s.shape('leaf',gx,gy,.09,{turn:PI/2,top:0x2a1c0c,a})}
    }
    if(q>0){s.line(at.x,-1.1,at.x,1.1,.09*(1-q),.09*(1-q),0xffd060,1-q,true);s.seal(at.x,at.y,.55*R,0xffd060,1.2*(1-q))}
    s.bits(at.x,at.y,s.t-HIT,5,18,1.1,.035,0xc8a468,0x6a5232);
  }},
  // Tightly wrapped. Very tightly.
  mummy:{col:0x6fb4ff,title:'That’s a Wrap',dusk:0x08080c,draw(s){
    const {p,q,W,R,at}=s,n=11,pull=slam(seg(p,.72,1),3),a=1-ease(q*1.7-.3);
    for(let i=0;i<n;i++){
      const k=out(seg(p,i*.055,.2+i*.055));if(!k)continue;
      const f=i%2?1:-1,b=(rnd(i*3)-.5)*.75,cy=lerp((i/(n-1)*2-1)*.95,at.y+(i/(n-1)*2-1)*.3,pull),far=(W+.5)/cos(b),h=lerp(.13,.055,pull),x0=-f*far,x1=lerp(-f*far,f*far,k);
      const cx=at.x*pull,line=u=>[cx+lerp(x0,x1,u)*cos(b),cy+lerp(x0,x1,u)*sin(b)+.02*sin(u*8+s.t*6+i)*(1-pull)];
      s.path(line,8,h,mix(0xe8dcb8,0xb8a880,rnd(i)),.97*a);
      s.path(u=>{const v=line(u);return [v[0],v[1]-h*.92]},8,.008,0x5a4c34,a);s.path(u=>{const v=line(u);return [v[0],v[1]+h*.3]},6,.004,0x9a8a64,.8*a);
      if(k<1)s.lamp(line(1)[0],line(1)[1],.16,0x7ab8ff,1);
    }
    // the seal goes on last
    const g=slam(seg(p,.8,1),3),size=lerp(.8,.26,g)*R;if(g>0){s.shape('scarab',at.x,at.y,size,{top:0x5ac0ff,low:0x1a3a8a,rim:0xffe08a,edge:.01,a:min(1,g*4)*a});s.line(at.x,at.y+.5*size,at.x,at.y-.9*size,.01,.01,0xffe08a,g*a);s.lamp(at.x,at.y,.9*R,0x6fb4ff,.7*g*a)}
    s.sparks(at.x,at.y,s.t-HIT,7,24,1.5,0x9fd0ff);
  }},
  // Khepri rolls the sun across the sky each morning. You are in the road.
  scarab:{col:0xffb040,title:'The Daily Grind',dusk:0x0a0602,draw(s){
    const {p,q,W,R,at}=s,d=s.dir,r=.62*R,x=lerp(-d*(W+.45),at.x,slam(p,1.7))+d*q*(W+1.6),y=max(-.3,at.y+.25),spin=-x/r*1,a=1-seg(q,.75,1);
    s.path(u=>[lerp(-d*(W+.2),x,u),y-r+.02+.01*sin(u*40)],12,.03,0xff9a30,.9*(1-q*.6),true);   // what is left of the road
    s.lamp(x,y,1.9,0xffa030,.35*a);s.round(x,y,r,0xc86a14,a);s.round(x,y,r*.9,0xf0a828,a);
    for(let i=0;i<7;i++){const b=spin+i/7*TAU;s.line(x+cos(b)*r*.25,y+sin(b)*r*.25,x+cos(b)*r*.84,y+sin(b)*r*.84,.05*R,.02*R,0x8a3c08,.85*a)}
    s.round(x,y,r*.2,0xffe08a,a);s.rays(x,y,18,r,r*1.7,.04,0xffc850,.8*a,spin);
    const bx=x-d*(r+.36*R),size=.5*R;
    for(let i=0;i<3;i++)for(const f of [-1,1]){const b=.5*sin(s.t*22+i*2+f);s.line(bx+(i-1)*.2*R,y-.1,bx+(i-1)*.3*R+b*.12,y-r*.98,.026*R,.01*R,0x123038,a)}
    s.shape('scarab',bx,y-.06,size,{turn:-d*PI/2,top:0x2a8a94,low:0x061a26,rim:0xa8fff0,edge:.011,a});
    s.line(bx+d*.28*size,y-.06,bx-d*.95*size,y-.06,.008,.008,0xa8fff0,a);
    for(const f of [-1,1])s.line(bx+d*.8*size,y+.04+f*.1,x-d*r*.8,y+.24+f*.2,.028*R,.012*R,0x1a4a54,a);
    if(q>0){s.round(at.x,at.y-.12,.36*R,0x1a0c04,1-q,false,.05);s.cracks(at.x,at.y-.12,q*2,7,.8,0xffb040,1-q,3)}
  }},
  // In a while.
  sobek:{col:0x6ae0a0,title:'See You Later',dusk:0x020c08,draw(s){
    const {p,q,W,R,at}=s,d=s.dir,shut=slam(seg(p,.62,1),3.4),open=lerp(1.0,.7,ease(p*1.4))*(1-shut),a=1-ease(q*1.6-.45),n=s.lite?9:14;
    // the top of the picture is his top jaw, and the bottom is his bottom jaw. The hinge is on his side.
    const run=u=>d>0?u:1-u,lip=(u,f)=>at.y+f*(.05+open*(.45+.75*run(u)))+.035*sin(u*17+f);
    for(const f of [-1,1]){
      s.fill(-W*1.05,W*1.05,20,u=>lip(u,f),()=>f*1.9,f>0?0x5a8a48:0x7a9a58,f>0?0x0c2214:0x08180e,a);
      for(let r=0;r<(s.lite?2:3);r++)for(let i=0;i<n;i++){const u=(i+.5+(r%2)*.5)/n,x=(u*2-1)*W,y=lip(u,f)+f*(.2+.19*r);s.shape('shell',x,y,W/n*.85,{tall:f*.8,top:f>0?0x3a6a38:0x54743c,low:0x0e2614,a:a*.9})}   // his hide
      for(let i=0;i<n;i++){const u=(i+(f>0?.5:1))/n,x=(u*2-1)*W,h=(.17+.12*rnd(i+f))*(i%3?1:1.45);s.line(x,lip(u,f)+f*.03,x,lip(u,f)-f*h,.05*max(R,.8),.002,0xf4e6c4,a);s.line(x-.012,lip(u,f),x,lip(u,f)-f*h*.9,.008,.002,0xffffff,a*.7,true)}
      s.path(u=>[-W+u*2*W,lip(u,f)],18,.014,0xd0f090,.9*a,true);
    }
    const ex=-d*W*.62,ey=lip(d>0?.19:.81,1)+.34;s.round(ex,ey,.15,0x0c1c0e,a);s.round(ex,ey,.115,0xe0a820,a);s.shape('leaf',ex,ey,.105,{flip:.45,top:0x0a0a04,a});s.lamp(ex,ey,.3,0xffc030,.6*a);
    s.sparks(at.x,at.y,s.t-HIT,8,36,2.1,0xc8fff0);
  }},
  // What walks on four legs, then two, then none?
  sphinx:{col:0xffd070,title:'Wrong Answer',dusk:0x0a0804,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.5),a=1-ease(q*1.7-.35),x=at.x*.4,y=.16,size=.98*max(R,min(1,W*.6));
    s.shape('nemes',x,y-.35*(1-k),size,{top:0xe8c888,low:0x6a4a28,rim:0xffe8b0,edge:.012,a:k*a});
    for(const f of [-1,1])for(let i=0;i<5;i++){const [ax,ay]=s.on(f*(.42+.02*i),.62-i*.2,x,y-.35*(1-k),size),[bx,by]=s.on(f*(.56+.09*i),.45-i*.24,x,y-.35*(1-k),size);s.line(ax,ay,bx,by,.028*size,.034*size,0x2a5a9a,k*a)}
    {const yy=y-.35*(1-k);s.shape('mask',x,yy+.02*size,.42*size,{tall:1.25,top:0xf0d49a,low:0xa87c4c,a:k*a});
      const lit=seg(p,.45,.6);for(const f of [-1,1]){const [ex,ey]=s.on(f*.16,.1,x,yy,size);s.shape('leaf',ex,ey,.1*size,{turn:PI/2,flip:.7,top:0x2a1a0c,a:k*a});s.lamp(ex,ey,.26*size,0xffd060,1.5*lit*a)}
      const [mx,my]=s.on(0,-.26,x,yy,size);s.line(mx-.11*size,my,mx+.11*size,my,.014*size,.014*size,0x5a3418,k*a);const [nx,ny]=s.on(0,.08,x,yy,size);s.line(nx,ny,nx,ny-.2*size,.014*size,.05*size,0xa07448,k*a)}
    // the question
    const w=seg(p,.12,.5)*(1-seg(p,.72,.86)),qs=.3*R,qx=at.x,qy=at.y+.24;
    s.path(u=>{const v=u*w,b=PI-v*4.1;return v<.78?[qx+cos(b)*qs*.62,qy+.2*R+sin(b)*qs*.62]:[lerp(qx+cos(PI-.78*4.1)*qs*.62,qx,min(1,(v-.78)*9)),lerp(qy+.2*R+sin(PI-.78*4.1)*qs*.62,qy-.12*R,(v-.78)/.22)]},20,.05,0xffd870,w>0?1.2*(1-seg(p,.72,.86)):0,true);
    s.lamp(qx,qy-.28*R,.16,0xffe8a0,seg(p,.45,.5)*(1-seg(p,.72,.86))*1.5);
    // time's up: a paw
    const g=slam(seg(p,.7,1),3);if(g>0)s.shape('paw',at.x,lerp(2.1,at.y+.62*R,g),.85*R,{top:0xd8b070,low:0x8a6234,rim:0xffe8b0,edge:.013,a});
    s.cracks(at.x,at.y-.1,q*2.3,10,1.3,0xffd060,1-q,6);s.bits(at.x,at.y,s.t-HIT,7,22,1.5,.045,0xd8b070,0x8a6234);
  }},
  // He goes into his shell. Then the shell goes into you.
  ijapa:{col:0xe8c860,title:'Slow and Not Steady',dusk:0x080a04,draw(s){
    const {p,q,W,R,at}=s,g=slam(p,6),a=1-ease(q*1.7-.4),size=.92*R,creep=ease(seg(p,0,.75)),x=lerp(at.x-s.dir*.5*W,at.x,creep),y=lerp(.95,.6,creep)*(1-g)+g*(at.y+.18),turn=.09*sin(s.t*5)*(1-g);
    // he takes most of the time he is given just getting there
    s.shape('shell',x,y,size,{turn,top:0xc8a458,low:0x4a3a18,rim:0xffe8a0,edge:.013,a});
    for(let i=-1;i<=1;i++){const [cx,cy]=s.on(i*.5,.26-.06*abs(i),x,y,size,turn);for(let j=0;j<6;j++){const b=j/6*TAU+PI/6,c=b+PI/3,h=.2*size;s.line(cx+cos(b)*h,cy+sin(b)*h*.9,cx+cos(c)*h,cy+sin(c)*h*.9,.014*size,.014*size,0x3a2a10,a)}s.lamp(cx,cy,.24*size,0xffd070,.35*a)}
    const tuck=1-seg(p,.6,.78),[nx,ny]=s.on(.98*s.dir,-.12,x,y,size,turn);
    if(tuck>0){s.line(nx-s.dir*.1,ny,nx+s.dir*.24*R*tuck,ny+.08,.085*R,.075*R,0x8a8a4a,a);s.round(nx+s.dir*.27*R*tuck,ny+.1,.11*R,0x9a9a54,a*(tuck>.1));s.round(nx+s.dir*.31*R*tuck,ny+.14,.026*R,0xffffff,a*(tuck>.1));s.round(nx+s.dir*.318*R*tuck,ny+.14,.013*R,0x101008,a*(tuck>.1));
      for(const f of [-.55,.45]){const [lx,ly]=s.on(f,-.4,x,y,size,turn);s.line(lx,ly+.05,lx+.05*sin(s.t*6+f*9),ly-.15*R*tuck,.075*R,.06*R,0x7a7a40,a)}}
    if(g>.02&&q<=0)for(let i=0;i<7;i++){const sx=x+(i/6*2-1)*size*.8;s.line(sx,y+.7*size,sx,y+.7*size+.9*g,.014,.002,0xffe8a0,.7,true)}
    s.cracks(at.x,at.y-.12,q*2.4,11,1.5,0xffc860,1-q,4);s.bits(at.x,at.y-.1,s.t-HIT,9,24,1.7,.045,0xa88a4a,0x5a4a20);
  }},
  // See it and you fall sick. You have now seen it.
  ninki:{col:0xb8f040,title:'Something in the Water',dusk:0x050a02,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.4),a=1-ease(q*1.6-.3),level=lerp(-1.3,-.35,ease(p))+.03*sin(s.t*4);
    const hx=lerp(at.x-s.dir*.9*R,at.x-s.dir*.42*R,slam(p,3)),hy=lerp(-1.2,.5,out(p*1.3))-.32*slam(p,3);
    s.path(u=>[lerp(at.x-s.dir*(W*.7+.2),hx,u)-s.dir*.24*sin(u*PI),lerp(-1.3,hy,u)],14,u=>(.2-.09*u)*R,0x2a4220,a,false,0x7a9a3c);
    for(let i=1;i<8;i++){const u=i/8,x=lerp(at.x-s.dir*(W*.7+.2),hx,u)-s.dir*.24*sin(u*PI),y=lerp(-1.3,hy,u);s.shape('leaf',x-s.dir*(.17-.05*u)*R,y+.06,.12*R,{turn:s.dir*.9,flip:.8,top:0xe0e870,low:0x5a7020,a})}
    s.shape('dragon',hx,hy,.5*R,{flip:s.dir,turn:-s.dir*.35*slam(p,3),top:0x9ab848,low:0x24381a,rim:0xe8ff8a,edge:.011,a});
    const [ex,ey]=s.on(.3,.18,hx,hy,.5*R,0,s.dir);s.lamp(ex,ey,.14,0xffe040,1.4*k*a);
    const breath=seg(p,.45,.95);for(let i=0;i<(s.lite?5:8);i++){const v=clamp(breath*1.5-i*.07);if(v>0)s.mist(lerp(hx+s.dir*.42*R,at.x,v)+(rnd(i)-.5)*.3*v,lerp(hy-.1,at.y,v)+(rnd(i+5)-.5)*.3*v,.1+.26*v+.1*q,.09+.2*v+.1*q,i%2?0xa8c83a:0x5a8a2a,.85*a)}
    s.box(0,(level-1.2)/2,W*1.1,max(0,(level+1.2)/2),0x1c2c12,.9*k*a);s.path(u=>[-W+u*2*W,level+.02*sin(u*14+s.t*4)],14,.018,0xc8e070,.8*k*a,true);
    for(let i=0;i<(s.lite?7:12);i++){const v=(s.t*(.7+rnd(i))+rnd(i+2))%1,x=(rnd(i*3)*2-1)*W;s.ring(x,lerp(-1,level+.06,v),.05+.06*rnd(i+8),0xc8f060,(v<.92?1:.0)*k*a)}
    for(const f of [-1,1])for(let i=0;i<4;i++){const x=f*(W-.05-.07*i);s.path(u=>[x-f*.07*u*u+.02*sin(s.t*3+i)*u,-1.1+u*(1+.25*rnd(i+f))],6,u=>.016*(1.1-u),0x1a2a10,k*a);s.line(x-f*.06,-.32+.25*rnd(i+f),x-f*.07,-.1+.25*rnd(i+f),.026,.02,0x4a3418,k*a)}
  }},
  // It hangs from the high branches by its feet. It has let go.
  sasabonsam:{col:0xff5a40,title:'Dropping In',dusk:0x0a0406,draw(s){
    const {p,q,W,R,at}=s,k=out(p*2),g=slam(seg(p,.55,1),3),a=1-ease(q*1.7-.4);
    for(const f of [-1,1])for(let i=0;i<5;i++)s.shape('leaf',f*W*(.98-.17*i)+.02*sin(s.t*3+i),.98-.08*rnd(i),.24,{turn:f*(1.9+.4*rnd(i+f)),top:0x2a3a20,low:0x0c1408,a:k*(1-q)});
    s.path(u=>[-W*1.1+u*2.2*W,.84+.05*sin(u*7)+.02*sin(u*19)],14,u=>.055+.02*sin(u*9),0x2c1a10,k*(1-q));
    const swing=.13*sin(s.t*4)*(1-g),y=lerp(.32,at.y+.42*R,g),size=.62*R,turn=swing+PI*ease(seg(p,.55,.85));
    for(const f of [-1,1])s.shape('batwing',at.x+f*.08*R,y,lerp(.8*R,1.25*max(R,W*.66),ease(seg(p,.5,.85))),{flip:f*lerp(.42,1,ease(seg(p,.5,.85))),turn:f*lerp(-1.25,.2-.45*g,ease(seg(p,.5,.85))),top:0x6a201c,low:0x100406,rim:0xff8a60,edge:.011,a});
    s.shape('hanger',at.x+swing*.4*(1-g),y,size,{turn,top:0x5a2a26,low:0x24100e,rim:0xff7a54,edge:.012,a:k*a});
    for(const f of [-1,1]){const [ex,ey]=s.on(f*.11,-.58,at.x+swing*.4*(1-g),y,size,turn);s.lamp(ex,ey,.14*R,0xff3020,1.5*(.6+.4*sin(s.t*9))*a)}
    for(const f of [-1,1]){const hx=at.x+f*.2*R,hy=y-.42*R-.1;if(g>0)s.path(u=>[hx+f*(.13*sin(u*PI*1.3))*R,hy-u*.3*R+.16*R*seg(u,.6,1)],8,u=>.035*(1.15-u)*R,0xc8ccd8,g*a)}    // iron feet first
    s.cracks(at.x,at.y,q*2.2,8,1.1,0xff6a4a,1-q,6);s.bits(at.x,.8,s.t-HIT+.4,3,14,.5,.05,0x2a3a20,0x44582c,1-q,.8,0);
  }},
  // Diamonds are at the bottom. Off you go.
  grootslang:{col:0xa8d8ff,title:'The Bottomless Argument',dusk:0x03060a,draw(s){
    const {p,q,W,R,at}=s,k=ease(p*1.1),a=1-ease(q*1.5-.4),n=s.lite?6:9;
    for(let i=0;i<n;i++){                                                               // the pit, going down
      const u=i/n,r=lerp(1.35,.12,u)*k*max(R,W*.75)*(1+.25*q),y=at.y-.1-.12*u;
      s.round(at.x,y,r,mix(0x3a4452,0x020306,u*1.15),.96*a,false,r*.62);s.path(v=>[at.x+cos(v*TAU)*r,y+sin(v*TAU)*r*.62],s.lite?14:22,.006,0x9ac8f0,(.65-.5*u)*a,true);
    }
    for(let i=0;i<(s.lite?9:15);i++){const b=i*2.4+s.t*(1.4+p*2),v=(rnd(i)+p*.8)%1,r=lerp(1.1,.1,v)*max(R,W*.7),x=at.x+cos(b)*r,y=at.y-.1+sin(b)*r*.62,h=.075*(1.2-v)*R;s.shape('gem',x,y,h,{turn:b,top:0xffffff,low:0x6ab0f0,rim:0xe0f4ff,edge:.004,a:k*a});if(i%2)s.lamp(x,y,h*3,0xbfe0ff,(.4+.6*sin(s.t*12+i))*a)}
    const g=slam(seg(p,.35,1),2.4);                                                      // tusks, from below
    for(const f of [-1,1])s.path(u=>{const b=-1.25+u*2.3;return [at.x+f*(lerp(1.15,.52,g)*R*(.25+cos(b)*.95)),lerp(-2.1,at.y-.42,g)+.85*R*(sin(b)+.6)]},14,u=>.12*(1.05-u)*R,0xb8a888,a,false,0xfffaec);
    s.path(u=>[at.x+.14*sin(u*9+s.t*7)*(1-u*.4)*R,lerp(-1.3,lerp(-1.3,at.y+.1,g),u)],16,u=>(.17-.11*u)*R,0x3a4048,a,false,0x8a98a8);   // and the trunk that is also a snake
    if(q>0)s.lamp(at.x,at.y-.2,.9*R*(1-q),0xbfe8ff,1.2*(1-q));
  }},
  // It hops, half of it never seen. This is the half with the foot.
  'hai-uri':{col:0xffd090,title:'One Small Step',dusk:0x0a0804,draw(s){
    const {p,q,W,R,at}=s,d=s.dir,a=1-ease(q*1.7-.4);
    for(let i=0;i<5;i++){                                                               // prints of one foot, coming nearer
      const k=seg(p,.06+i*.12,.1+i*.12),u=i/5,x=lerp(-d*W*.95,at.x,u),y=lerp(-.75,at.y-.2,u)+.09*(i%2?1:-1),h=lerp(.2,.13,u)*R;if(!k)continue;
      s.round(x,y,h*.62,0x1a1006,.9*(1-q),false,h);s.path(v=>[x+cos(v*TAU)*h*.66,y+sin(v*TAU)*h*1.04],12,.006,0xe8d8b0,.8*(1-q),true);
      for(let j=0;j<4;j++)s.round(x+(j-1.5)*h*.36,y+h*1.25-abs(j-1)*.05*h,h*.17,0x1a1006,.9*(1-q));
      s.ring(x,y,h*(1+2.5*seg(p,.06+i*.12,.26+i*.12)),0xe8d8b0,.8*(1-seg(p,.06+i*.12,.26+i*.12)));
    }
    const g=slam(seg(p,.45,1),2.4),size=1.25*R;                                              // and the sixth
    if(g>0){s.round(at.x+.18*R,at.y-.1,.85*R*g,0x000000,.55*(1-q),false,.16*g);
      const y=lerp(2.6,at.y+.83*size,g);s.shape('foot',at.x-.12*R*d,y,size,{flip:d,top:0x3a2814,low:0xa8814c,rim:0xffeab8,edge:.014,a});
      for(let i=0;i<4;i++){const [tx,ty]=s.on(.72-.13*i,-.68+.03*i,at.x-.12*R*d,y,size,0,d);s.path(v=>[tx+cos(v*PI)*.05*size,ty+sin(v*PI)*.06*size],5,.008,0x3a2410,a)}
      // the side of it you can't see is only a line
      s.line(at.x-.42*R*d,y+size,at.x-.42*R*d,y-.1*size,.01,.01,0xffffff,.8*a,true)}
    s.cracks(at.x,at.y-.1,q*2.4,12,1.5,0xe8d8b0,1-q,8);s.bits(at.x,at.y-.1,s.t-HIT,6,26,1.6,.045,0xa88a5a,0x5a4224);
  }},
  // It swallowed every living thing it met. A boy is expected shortly.
  kholumolumo:{col:0xff6a70,title:'Swallowed Whole',dusk:0x100406,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.4),shut=slam(seg(p,.6,1),3),a=1-ease(q*1.6-.5),x=at.x*.4;
    // seen from inside: a throat behind, ribbed, and the way out closing
    const arch=(u,f)=>at.y*shut+f*(1-shut)*(1.0-.42*(u*2-1)**2)+(1-k)*f*.6;
    for(let i=0;i<5;i++)s.round(x,-.05,(.95-.17*i)*max(R,W*.6)*(1-shut),mix(0x5a1420,0x080002,i/4),.85*k*a,false,(.78-.14*i)*(1-shut));
    const lick=ease(seg(p,.15,.5))*(1-shut);if(lick>.02)s.path(u=>[at.x*.5+.12*sin(u*4+s.t*8)*u,lerp(-1.15,at.y,u*lick)],12,u=>(.3-.2*u)*R,0x5a1220,a,false,0xc04a58);
    const n=s.lite?9:15;
    for(const f of [-1,1]){
      for(let r=1;r>=0;r--)for(let i=0;i<n;i++){const u=(i+.5+r*.5)/n,tx=(u*2-1)*W,y=arch(u,f)-f*.05*r,h=(.2+.12*rnd(i+3*f+r*9))*(r?.75:1);s.line(tx,y+f*.05,tx+.03*sin(i*3),y-f*h,W/n*.72,.002,r?0x8a6a54:0xf0dcb8,a)}
      s.fill(-W*1.05,W*1.05,18,u=>arch(u,f),()=>f*1.25,0xa03a44,0x1c0408,.98*a);
      for(let r=0;r<3;r++)s.path(u=>[-W+u*2*W,arch(u,f)+f*(.05+.12*r)+.012*sin(u*20+r)],14,.012,r?0x6a1c28:0xe88a88,.9*a);
      for(let i=0;i<5;i++){const u=(i+.5)/5,dx=(u*2-1)*W;s.line(dx,arch(u,f)-f*.15,dx+.02*sin(s.t*6+i),arch(u,f)-f*(.3+.15*rnd(i)),.012,.004,0xe0c0b0,.5*a*(1-shut))}
    }
    // later, a very small knife
    if(q>.4){const c=seg(q,.4,.55);s.line(at.x-.3*R,at.y-.5,lerp(at.x-.3*R,at.x+.3*R,c),lerp(at.y-.5,at.y+.55,c),.02,.05,0xfff8d8,1.4*(1-seg(q,.8,1)),true)}
  }}
};
