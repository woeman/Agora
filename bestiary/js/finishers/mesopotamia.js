// Finishing moves of Mesopotamia. An entry is {title, dusk (the colour the picture darkens to), draw(s)}; s is the
// drawing board in stage.js: s.p runs 0 to 1 up to the blow, s.q 0 to 1 after it, s.at is the victim, s.from the creature.
import {clamp,ease,seg,out,slam,lerp,rnd,mix,TAU,HIT} from './stage.js';
const {sin,cos,abs,PI,max,min}=Math;

export const mesopotamia={
  // Its wings close over the picture, then the stolen Tablet of Destinies comes down like a verdict.
  anzu:{title:'Set in Stone',dusk:0x140c06,draw(s){
    const {p,q,W,R,at}=s,open=out(p*1.6),beat=.12*sin(p*9)*(1-p);
    for(const f of [-1,1]){
      s.shape('wing',at.x*.5+f*.1,.12,1.35*max(.9,W*.78),{flip:f,turn:f*(.75-.6*open+beat),top:0x7a4c22,low:0x140a06,rim:0xffc970,edge:.014,shine:.8});
      for(let i=0;i<3;i++)s.path(u=>[f*(W*(1.1-u*1.5)),-.55+.3*i+.12*sin(u*5+p*6+i)],10,u=>.05*sin(u*PI),0xc8a878,.25*open*(1-q),true);
    }
    const y=lerp(1.5,at.y+.1,slam(p,2.4)),size=.72*R,tilt=.2*(1-slam(p,2.4));
    s.shape('tablet',at.x,y,size,{turn:tilt,top:0xc79a62,low:0x6b4524,rim:0xffe2a0,edge:.012,a:1-ease(q*1.6-.3)});
    // its writing: wedges, row by row
    for(let r=0;r<6;r++)for(let c=0;c<5;c++){
      if(rnd(r*7+c)<.18)continue;
      const [x,z]=s.on(-.5+c*.25,.68-r*.27,at.x,y,size,tilt),d=rnd(r+c*3)<.5;
      s.line(x,z,x+(d?.1:.02)*size,z-(d?.02:.13)*size,.03*size,.004,0x3a200e,1-ease(q*1.6-.3));
      s.lamp(x,z,.07*size,0xffb04a,seg(p,.3+r*.08,.5+r*.08)*.55*(1-q));
    }
    s.cracks(at.x,at.y,q*2,9,1.1,0xffc060,1-q,3);s.bits(at.x,at.y,s.t-HIT,11,26,1.4,.045,0xb5834c,0x6b4524);
  }},
  // Two mountains part, the sun stands in the gate, and the sting comes over the top.
  girtablilu:{title:'Gate Closed',dusk:0x160a04,draw(s){
    const {p,q,W,R,at}=s,gap=.5*R*out(p*1.5)*(1-slam(seg(q,0,.12),1)),sun=out(p*1.4);
    s.round(at.x,at.y+.15,.5*sun,0xffb63c,.8*(1-q));s.lamp(at.x,at.y+.15,1.5*sun,0xff9a2a,.8*(1-q));
    s.rays(at.x,at.y+.15,18,.45,1.7*sun,.05,0xffc860,.7*(1-q),p*.6);
    for(const f of [-1,1])s.shape('mountain',at.x+f*(gap+W*.62+.2),-.1,max(.95,W*.72),{flip:f,tall:1.15/max(.95,W*.72),top:0x5c3a22,low:0x150a08,rim:0xffc060,edge:.012});
    const g=slam(p,3),tip=[at.x,lerp(1.25,at.y+.1,g)],root=[at.x-s.dir*W*1.05,-1.1];
    const tail=u=>[lerp(root[0],tip[0],u)+(-s.dir)*.35*sin(u*PI)*R,lerp(root[1],tip[1],u)+1.15*sin(u*PI)*(1-.3*g)];
    s.path(tail,18,u=>(.13-.085*u)*R,0x8a4c20,1-q,false,0xd89040);
    for(let i=1;i<9;i++){const [x,y]=tail(i/9);s.round(x,y,(.15-.09*i/9)*R,i%2?0x6a3416:0x9c5a28,1-q)}
    const [ax,ay]=tail(.95);s.line(ax,ay+.06,tip[0],tip[1]-.1,.07*R,.004,0xffd68a,1-q);
    s.cracks(at.x,at.y,q*2,7,.9,0xffb040,1-q,5);
  }},
  // Seven faces, seven auras, one at a time, all looking the same way.
  humbaba:{title:'Seven Deadly Stares',dusk:0x070c06,draw(s){
    const {p,q,W,R,at}=s;
    for(let i=0;i<7;i++){
      const b=i/7*TAU+p*.9+PI/2,k=seg(p,i*.075,i*.075+.2);if(!k)continue;
      const far=lerp(.78,.08,slam(seg(p,.62,1),3)),x=at.x*.6+cos(b)*far*max(R,W*.8),y=at.y*.5+sin(b)*far*.95,size=(.3-.05*seg(p,.6,1))*R*out(k)*(1+q*1.5),a=1-q*1.5;
      s.lamp(x,y,size*2.6,[0xff7a4a,0xffc04a,0xc8ff6a,0x5affa0,0x6ad8ff,0x9a8aff,0xff7ad0][i],.5*a);
      s.shape('mask',x,y,size,{top:0x8a7a4a,low:0x26301a,rim:0xd8ff9a,edge:.007,a});
      for(let j=0;j<(s.lite?2:4);j++)s.path(u=>[x+size*(.62-.13*j)*cos(u*5+j)*(.95),y+size*(.8-.17*j)*sin(u*5+j)],8,.03*size,0x1a2010,a);  // a face like coiled entrails
      for(const f of [-1,1])s.lamp(x+f*.28*size,y+.15*size,.34*size,0xfff0a0,1.2*a);
      if(p<1)s.line(x,y+.1*size,at.x,at.y,.004,.03,0xe8ff9a,.5*seg(p,.45,.7),true);
    }
    s.cracks(at.x,at.y,q*2,7,1.2,0xb8ff70,1-q,2);
  }},
  // The doorkeeper lowers his head and puts you out through the frame.
  kusarikku:{title:'Not on the List',dusk:0x120805,draw(s){
    const {p,q,W,R,at}=s,x=at.x*.5,shut=out(p*1.7),kick=slam(p,4);
    for(const f of [-1,1]){
      s.box(x+f*(.62*R+.1),-.05,.12*R,1.1*shut,0x4a2c1a,.95*(1-q*1.4));s.box(x+f*(.62*R+.1),-.05,.02,1.1*shut,0xffa860,.8*(1-q));
      for(let i=0;i<5;i++)s.box(x+f*(.62*R+.1),-.85+i*.42,.12*R,.012,0x1a0c06,shut*(1-q*1.4));
    }
    s.box(x,.88,.86*R,.14,0x5c3620,shut*(1-q*1.4));s.box(x,.76,.86*R,.012,0xffa860,shut*(1-q));
    const size=lerp(.34,1.25,kick)*R*(1+q*.5),y=lerp(.1,at.y+.12,kick);
    s.shape('bull',x,y,size,{top:0xb98452,low:0x2a120a,rim:0xffb070,edge:.012,a:min(1,p*5)*(1-ease(q*2)),turn:.06*sin(p*24)*(1-p)});
    for(const f of [-1,1]){const [ex,ey]=s.on(f*.2,-.02,x,y,size);s.lamp(ex,ey,.17*size,0xff5a2a,1.3*(1-q));
      for(let i=0;i<3;i++)s.mist(x+f*size*(.2+.35*seg((p*3+i/3)%1,0,1)),y-.85*size,.12*size,.09*size,0xd8c8b8,.5*(1-q)*(1-(p*3+i/3)%1))}
    s.bits(at.x,at.y,s.t-HIT,4,30,1.8,.05,0x6a4022,0x3a2012);
  }},
  // Two stone colossi, one portcullis.
  lamassu:{title:'The Museum Is Closed',dusk:0x0c0906,draw(s){
    const {p,q,W,R,at}=s,rise=out(p*1.5);
    for(const f of [-1,1]){
      const x=f*W*(1.35-.6*rise);
      s.shape('wing',x+f*.1,.1,max(.8,W*.55),{flip:f,turn:f*.35,top:0xd8bf94,low:0x4c3826,rim:0xffe2ac,edge:.009,a:1-q});
      s.box(x,-.35,.2*max(.8,W*.6),.75,0x7a6248,1-q);
      s.shape('mask',x-f*.05,.42,.27*max(.9,W*.6),{tall:1.15,top:0xc8aa80,low:0x3a281a,rim:0xffe2ac,edge:.007,a:1-q});
      s.box(x-f*.05,.72,.2*max(.9,W*.6),.09,0xcaa870,1-q);
      for(let i=0;i<4;i++)s.box(x-f*.05,.18-i*.07,.17*max(.9,W*.6),.012,0x3a281a,1-q);           // the beard, in ranks
      for(const e of [-1,1])s.lamp(x-f*.05+e*.09,.46,.09,0x7ad8ff,rise*(1-q));
    }
    const y=lerp(1.75,at.y*.4,slam(p,2.8)),a=1-ease(q*1.7-.4);
    for(let i=-3;i<=3;i++){
      const x=at.x+i*.2*R;s.line(x,y+1.1,x,y-.62,.028,.028,0x3c3024,a);s.line(x,y-.6,x,y-.86,.04,.002,0xe8c890,a);s.line(x-.02,y+1.1,x-.02,y-.62,.004,.004,0xffe6b8,a*.8,true);
    }
    for(let i=0;i<4;i++)s.box(at.x,y-.45+i*.42,.72*R,.026,0x59452f,a);
    s.cracks(at.x,at.y-.3,q*2,8,.9,0x8ad8ff,1-q,8);
  }},
  // A wall of Babylon's blue bricks builds itself, the dragon walks along it, and then it all comes down on you.
  mushussu:{title:'Another Brick',dusk:0x040a1c,draw(s){
    const {p,q,W,R,at}=s,rows=7,cols=max(4,Math.round(W*5)),bw=W/cols,bh=1/rows,late=s.t-HIT;
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      const n=r*13+c,k=out(seg(p,(r/rows*.35+rnd(n)*.18),(r/rows*.35+rnd(n)*.18)+.22));if(!k)continue;
      let x=-W+(c*2+1+(r%2?.5:0))*bw,y=-1+(r*2+1)*bh+(1-k)*.8,turn=0,a=k;
      if(late>0){const b=Math.atan2(y-at.y,x-at.x),v=.6+1.5*rnd(n);x+=cos(b)*v*late;y+=sin(b)*v*late-1.9*late*late;turn=late*(rnd(n+1)-.5)*9;a=1-q}
      s.box(x,y,bw*.94,bh*.9,mix(0x12306e,0x2f66b8,rnd(n*3)),a*.93,turn);
      if(r===0||r===rows-1)s.box(x,y,bw*.94,bh*.16,0xf0c050,a,turn);
    }
    if(q<.3){
      const x=lerp(-W*1.3,at.x-s.dir*.1,out(seg(p,.35,.95)))*1,a=seg(p,.35,.45)*(1-q*4);
      s.shape('dragon',x,.05,.55*R,{flip:1,top:0xffd872,low:0xc08020,rim:0xfff0b0,edge:.008,a});
      const [ex,ey]=s.on(.32,.17,x,.05,.55*R);s.lamp(ex,ey,.1,0x7ad0ff,a*1.3);
    }
  }},
  // Four wings, one wind, and everything you stood on goes up it.
  pazuzu:{title:'Ill Wind',dusk:0x0e0a04,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.3),a=1-q,lift=ease(p),n=s.lite?10:17,wide=.62*max(R,W*.55);
    for(const f of [-1,1])for(let i=0;i<2;i++)                                   // four wings, behind it all
      s.shape('batwing',at.x*.5+f*.1,.3-.5*i,(1.3-.3*i)*max(.85,W*.85)*k,{flip:f,turn:f*(.3-.6*i+.1*sin(s.t*11+i)),top:0x54421f,low:0x0c0804,rim:0xb8903c,edge:.007,a:a*.9});
    for(let i=0;i<n;i++){                                                       // the funnel, band over band
      const v=i/(n-1),r=(.05+.95*v**1.5)*wide*(.35+.65*lift)*(1+q),y=at.y-.45+1.35*v,x=at.x+.14*sin(s.t*7+v*5)*v,h=.055*(.7+v);
      s.path(u=>{const b=PI+u*PI;return [x+cos(b)*r,y+sin(b)*r*.2]},9,h,mix(0x4a3818,0xb09050,(sin(s.t*16+i*1.9)+1)/2),a*.93*min(1,p*4),false,mix(0x2a1e0c,0xd8b878,(sin(s.t*16+i*1.9+2)+1)/2));
      if(i%2)s.path(u=>{const b=u*PI*1.1+s.t*(12-5*v)+i*1.7;return [x+cos(b)*r,y+sin(b)*r*.2]},8,.012,0xffe0a0,a*.7*lift,true);
    }
    for(let i=0;i<16;i++){const v=(p*1.4+rnd(i))%1,b=i*2.4+s.t*9,r=(.12+.95*v**1.5)*wide;s.box(at.x+cos(b)*r,at.y-.45+1.35*v,.03,.018,i%2?0x2a1e0c:0xd0b070,a*k,b*2)}
    s.mist(at.x,at.y-.4,.6*R,.2,0xb89868,.7*k*a);
    s.bits(at.x,at.y,s.t-HIT,3,18,1.6,.04,0xa88c58,0x4a3820,1,-.4,.8);
  }},
  // The salt sea stands up, heads and all, and then the picture is split into sky and earth.
  tiamat:{title:'Before There Was Anything',dusk:0x010814,draw(s){
    const {p,q,W,R,at}=s,rise=lerp(-1.4,.1,ease(p*1.1)),fall=slam(seg(p,.7,1),3);
    const crest=(x,j)=>rise-.22*j+.1*sin(x*4+s.t*5+j*2)+.05*sin(x*9-s.t*7+j);
    for(let i=0;i<5;i++){
      const f=i%2?1:-1,x=(i-2)*.42*max(R,W*.8),k=out(seg(p,.1+i*.06,.6+i*.05)),bite=slam(seg(p,.68,1),2);
      const hx=lerp(x,at.x-f*.18+(i-2)*.05,bite),hy=lerp(-1.3+1.75*k-.1*abs(i-2),at.y+.2-.07*i,bite);
      s.path(u=>[lerp(x*1.15,hx,u)+.16*sin(u*PI*1.4+i+s.t*2)*(1-u),lerp(-1.3,hy,u)],12,u=>(.12-.05*u)*R,0x123a5c,1-q*1.5,false,0x2f8fa8);
      s.shape('dragon',hx,hy,.27*R,{flip:hx<at.x?1:-1,turn:(hx<at.x?-1:1)*.9*bite,top:0x46b8c0,low:0x0c2c50,rim:0x9af4ff,edge:.007,a:1-q*1.5});
      s.lamp(hx+(hx<at.x?.08:-.08)*R,hy+.05*R,.08,0xffc860,k*(1-q*2));
    }
    for(let j=0;j<3;j++){
      s.fill(-W*1.05,W*1.05,20,u=>max(-1.2,crest(-W+u*2*W,j)),()=>-1.2,[0x1a6a92,0x11486e,0x0b3052][j],0x030c1e,.94*(1-q));
      s.path(u=>{const x=-W+u*2*W;return [x,crest(x,j)]},18,.022,0xa8f4ff,(.9-.25*j)*(1-q),true);
    }
    // Marduk's cut: a line of light, and the two halves draw apart
    const cut=out(q*3);s.box(0,at.y,W*1.1*cut,.012+.1*q,0xd8fcff,1-q,.05,true);s.lamp(at.x,at.y,1.6*cut,0x6ae8ff,1-q);
    s.sparks(at.x,at.y,s.t-HIT,6,30,2,0x9af4ff);
    if(fall)s.mist(at.x,at.y,.6*R,.25,0xc8f8ff,.7*fall*(1-q));
  }}
};
