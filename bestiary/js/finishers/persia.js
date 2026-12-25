// Finishing moves of Persia. See mesopotamia.js for how an entry works.
import {clamp,ease,seg,out,slam,lerp,rnd,mix,TAU,HIT} from './stage.js';
const {sin,cos,abs,PI,max,min}=Math;

export const persia={
  // Whoever its shadow falls on will be king. Nobody asked how heavy the crown is.
  huma:{title:'Crowning Achievement',dusk:0x0c0616,draw(s){
    const {p,q,W,R,at}=s,over=lerp(-W*1.9,W*1.9,ease(p*.9)),flap=.35*sin(s.t*8);
    for(const f of [-1,1])s.shape('wing',over,.35,1.05*max(.8,W*.6),{flip:f,turn:f*(.1+flap),top:0x2c1848,low:0x0a0414,rim:0xc890ff,edge:.012,a:.95});
    s.shape('leaf',over,.2,.5,{turn:.2,top:0x3a2060,low:0x120822,rim:0xc890ff,edge:.009});
    const g=slam(p,4),y=lerp(1.7,at.y+.22,g),size=.55*R,a=1-ease(q*1.8-.5);
    for(let i=0;i<5;i++)s.line(at.x+(i-2)*.16*R,1.2,at.x+(i-2)*.1*R,at.y-.2,.09,.05,0xffd66a,.22*seg(p,.2,.6)*(1-q),true);
    s.shape('crown',at.x,y,size,{turn:.25*(1-g)*sin(p*7),top:0xfff0a0,low:0xb8741c,rim:0xffffff,edge:.01,a});
    s.box(at.x,y-.5*size,.84*size,.1*size,0xe8a83a,a);
    for(let i=-2;i<=2;i++){s.shape('gem',at.x+i*.33*size,y-.5*size,.07*size,{top:i%2?0xff4a6a:0x8a5aff,low:0x3a1050,a});s.lamp(at.x+i*.33*size,y-.5*size,.1*size,i%2?0xff6a8a:0xb08aff,a)}
    for(const [x,z] of [[-.95,.5],[-.3,.75],[.3,.75],[.95,.5]])s.lamp(at.x+x*size,y+z*size,.17*size,0xfff4c0,a*1.2);
    s.cracks(at.x,at.y-.12,q*2,8,.8,0xffd66a,1-q,4);s.sparks(at.x,at.y,s.t-HIT,8,26,1.7,0xc890ff);
  }},
  // The whole of the argument, in one point.
  karkadann:{title:'The Point, at Last',dusk:0x100a05,draw(s){
    const {p,q,W,R,at}=s,d=s.dir,g=slam(p,5),b=-d*(PI/2-.42),far=lerp(2.6,.72,g)-.2*out(q*4);
    const cx=at.x-d*cos(.42)*far*1,cy=at.y-sin(.42)*far,size=1.15,a=1-ease(q*1.9-.5),wide=1.35;
    // dust of the charge
    for(let i=0;i<(s.lite?5:9);i++){const v=(p*1.7+i/9)%1;s.mist(lerp(-d*W,at.x,v),-.75+.12*rnd(i),.26,.18,0xb89a70,.45*(1-v)*(1-q))}
    s.line(cx-d*cos(.42)*2.2,cy-sin(.42)*2.2,cx-d*cos(.42)*1.0,cy-sin(.42)*1.0,.75,.28,0x3a2a1e,a);
    const c=Math.cos(b),n=Math.sin(b);
    s.line(cx-d*cos(.42)*1.05,cy-sin(.42)*1.05,cx+d*cos(.42)*size,cy+sin(.42)*size,.24*wide,.004,0xe8cf9c,a);
    s.line(cx-d*cos(.42)*1.05-n*0,cy-sin(.42)*1.05-.1,cx+d*cos(.42)*size,cy+sin(.42)*size,.12*wide,.002,0x8a6844,a*.8);
    for(let i=0;i<9;i++){const v=i/9,x=lerp(cx-d*cos(.42)*1.0,cx+d*cos(.42)*size,v),y=lerp(cy-sin(.42)*1.0,cy+sin(.42)*size,v),h=.25*wide*(1-v);s.line(x-sin(.42)*-d*h-.05*d,y+cos(.42)*h,x+sin(.42)*-d*h+.07*d,y-cos(.42)*h,.018*(1.2-v),.018*(1.2-v),0x5a3c22,a)}
    s.line(cx,cy+.1,cx+d*cos(.42)*size,cy+sin(.42)*size,.02,.03,0xfff4cc,a,true);
    s.lamp(cx+d*cos(.42)*size,cy+sin(.42)*size,.3+.5*q,0xffe8a8,seg(p,.5,1)*(1-q));
    const out2=out(q*3);s.line(at.x,at.y,at.x+d*2.4*out2,at.y+1.07*out2,.09*(1-q),.003,0xffe0a0,1-q,true);
    s.cracks(at.x,at.y,q*2.4,11,1.5,0xffd080,1-q,7);
  }},
  // Three rows of teeth, and every spine in its tail.
  manticore:{title:'Pointed Remarks',dusk:0x140404,draw(s){
    const {p,q,W,R,at}=s,n=s.lite?18:30;
    for(let r=0;r<3;r++){                                                          // the smile
      const k=out(seg(p,r*.08,.35+r*.08)),grin=1-ease(seg(p,.8,1)),teeth=s.lite?9:13;
      for(let i=0;i<teeth;i++){
        const u=(i+.5)/teeth*2-1,x=u*W*(1.05-.16*r),bow=.2*u*u,h=(.24-.04*r)*(1-.35*abs(u));
        s.line(x,1.02-.17*r-.02,x,1.02-.17*r-h*k-bow*.2,W/teeth*.85,.003,mix(0xfff2dc,0xa88a72,r/2.4),k*(1-q));
        s.line(x,-1.02+.17*r,x,-1.02+.17*r+h*k+bow*.2,W/teeth*.85,.003,mix(0xfff2dc,0xa88a72,r/2.4),k*(1-q)*(grin*.3+.7));
      }
      s.box(0,1.08-.17*r+.02,W*1.1,.055,0x7a1418,k*(1-q));s.box(0,-1.08+.17*r-.02,W*1.1,.055,0x7a1418,k*(1-q));
    }
    for(let i=0;i<n;i++){
      const b=PI*(.12+.76*rnd(i*3)),go=slam(seg(p,.25+.35*rnd(i),.62+.38*rnd(i)),2),ox=(rnd(i+9)-.5)*.5*R,oy=(rnd(i+4)-.5)*.34;
      const r=lerp(2.2,0,go),x=at.x+ox+cos(b)*r,y=at.y+oy+sin(b)*r,l=.34*R;if(go<=0)continue;
      s.line(x+cos(b)*l,y+sin(b)*l,x,y,.028*R,.003,0x5a1210,1-q);s.line(x+cos(b)*l*1.1,y+sin(b)*l*1.1,x,y,.012,.004,0xff8a5a,1-q,true);
      if(go<1)s.line(x+cos(b)*l,y+sin(b)*l,x+cos(b)*(l+.7),y+sin(b)*(l+.7),.02,.002,0xff5a3a,.6,true);
    }
    s.sparks(at.x,at.y,s.t-HIT,5,34,1.8,0xff7a4a);
  }},
  // Petals, perfume, and seven cuts you don't notice until afterwards.
  peri:{title:'Killed with Kindness',dusk:0x0e0818,draw(s){
    const {p,q,W,R,at}=s;
    for(const f of [-1,1])for(let i=0;i<2;i++)s.shape('leaf',at.x*.5+f*(.42-.06*i)*R,.12-.42*i+.05,(.72-.2*i)*R*out(p*1.8),{turn:-f*(.95+.75*i+.12*sin(s.t*12)),top:0xf8d8ff,low:0x7a5ab8,rim:0xffffff,edge:.008,a:.42*(1-q),bright:true});
    for(let i=0;i<(s.lite?16:28);i++){
      const v=(rnd(i)+p*.8+q*.5)%1,x=lerp(-W,W,rnd(i*3))+.16*sin(s.t*3+i),y=lerp(1.1,-1.1,v);
      s.shape('leaf',x,y,.05+.035*rnd(i+5),{turn:i+s.t*(2+rnd(i)*3),top:0xffc8e4,low:0xe87ab0,a:out(p*3)*(1-q)});
    }
    for(let i=0;i<7;i++){                                                            // the cuts: thin, bright and polite
      const k=seg(p,.36+i*.075,.46+i*.075),b=i*2.39+.4,l=1.5*max(R,W*.9);if(!k)continue;
      const fade=p<1?1-.6*seg(p,.46+i*.075,1):(1-q)*(1+2*(q<.1)),x0=at.x-cos(b)*l,y0=at.y-sin(b)*l,e=out(k)*2*l;
      s.line(x0,y0,x0+cos(b)*e,y0+sin(b)*e,.004,.026,i%2?0xffb0e0:0xd0c0ff,fade,true);
      s.line(x0,y0,x0+cos(b)*e,y0+sin(b)*e,.001,.006,0xffffff,fade);
    }
    for(let i=0;i<8;i++){const b=i/8*TAU+q;s.shape('leaf',at.x+cos(b)*.34*R*out(q*2),at.y+sin(b)*.34*R*out(q*2),.3*R*out(q*2),{turn:b-PI/2,top:0xffe4f4,low:0xf080c0,rim:0xffffff,edge:.006,a:(1-q)*(q>0)})}
  }},
  // It gave away the feather that heals. This is the other one.
  simurgh:{title:'Light as a Feather',dusk:0x03100f,draw(s){
    const {p,q,W,R,at}=s,n=s.lite?9:13;
    for(let i=0;i<n;i++){                                                             // the fan of the tail
      const u=i/(n-1)*2-1,k=out(seg(p,abs(u)*.18,.5+abs(u)*.18)),b=u*1.35,l=1.35*max(.85,W*.7)*k,x=at.x*.3+sin(b)*l*.62,y=-1.05+cos(b)*l*.75;
      s.shape('feather',x,y,.62*max(.85,W*.62)*k,{turn:-b,top:i%2?0x2aa89a:0x1a7a8a,low:0x06242c,rim:0x8affe0,edge:.007,a:.95*(1-q*1.3)});
      const ex=at.x*.3+sin(b)*l*1.03,ey=-1.05+cos(b)*l*1.2;
      s.round(ex,ey,.085,0xf0b040,k*(1-q*1.3));s.round(ex,ey,.052,0x14506a,k*(1-q*1.3));s.lamp(ex,ey,.1,0x9affea,k*(1-q));
    }
    const g=slam(p,5),sway=(1-g)*.5*sin(p*8),y=lerp(1.75,at.y+.62*R,g),a=1-ease(q*1.7-.5);  // drifts, drifts, and lands like a cathedral
    s.shape('feather',at.x+sway*.6,y,.8*R,{turn:PI+sway,top:0xffd070,low:0xc85a20,rim:0xfff4c0,edge:.012,a});
    s.line(at.x+sway*.6-sin(sway)*.7*R*-1,y+.75*R,at.x+sway*.6,y-.8*R,.016,.003,0xfff8dc,a);
    s.lamp(at.x+sway*.6,y,1.1*R,0xffb040,.35*a);
    s.cracks(at.x,at.y,q*2.2,10,1.2,0xffd070,1-q,6);
  }},
  // The army of Persia went blind in his cave. So does the camera.
  whitediv:{title:'Blind Review',dusk:0x0a0812,draw(s){
    const {p,q,W,R,at}=s,k=ease(p*1.25),fog=1-ease(q*1.8);
    s.wash(0xd8d4e4,.72*k*fog);
    for(let i=0;i<(s.lite?3:5);i++)s.mist((i/4*2-1)*W*.8+.2*sin(s.t*2+i),-.5+.9*rnd(i),.5,.4,0xffffff,.4*k*fog);
    const loom=out(seg(p,.2,1)),x=at.x*.5,y=.12,size=lerp(.55,1.05,loom)*R*1.05;
    s.shape('demon',x,y,size,{top:0xf4f0fa,low:0x5a4a78,rim:0xb456ff,edge:.012,a:seg(p,.15,.5)*fog});
    for(const f of [-1,1]){
      const [ex,ey]=s.on(f*.22,.06,x,y,size),[gx,gy]=s.on(f*.38,.16,x,y,size),[hx,hy]=s.on(f*.08,-.04,x,y,size);
      s.line(gx,gy,hx,hy,.045*size,.012*size,0x1c0830,seg(p,.3,.5)*fog);s.lamp(ex,ey,.36*size,0xc060ff,1.4*seg(p,.45,.7)*fog);
    }
    for(let i=0;i<5;i++){const [tx,ty]=s.on(-.22+i*.11,-.5+.03*(i%2),x,y,size);s.line(tx,ty,tx,ty-.16*size,.035*size,.003,0x241038,seg(p,.3,.5)*fog)}
    // and then he puts his hand over your eyes
    const h=slam(seg(p,.55,1),3);if(h>0)s.shape('hand',at.x,lerp(-1.9,at.y-.12,h),.95*R,{top:0xffffff,low:0xa898c8,rim:0x8a30e0,edge:.012,a:1-ease(q*1.8-.4)});
    s.cracks(at.x,at.y,q*2,9,1.2,0xb456ff,1-q,9);
  }},
  // The shoulders have opinions of their own.
  zahhak:{title:'Shoulder to Shoulder',dusk:0x080610,draw(s){
    const {p,q,W,R,at}=s,k=out(p*1.5),g=slam(seg(p,.55,1),3),a=1-ease(q*1.7-.3);
    s.shape('mountain',at.x*.3,-.55,max(1,W*.75),{tall:.55,top:0x241a34,low:0x07050c,rim:0x6a5a9a,edge:.007,a:k*(1-q)});
    for(let i=0;i<5;i++)s.line(at.x*.3-.1+i*.05,-.1+rnd(i)*.03,at.x*.3-.2+i*.1,.5+.3*rnd(i+2),.03,.06,0x6a6480,.18*k*(1-q),true);
    for(const f of [-1,1]){
      const hx=lerp(f*W*.72,at.x+f*.3*R,g),hy=lerp(.52,at.y+.1*f,g),coil=u=>[lerp(f*W*1.25,hx,u)+f*.2*sin(u*PI*2+s.t*4)*(1-u*u),lerp(-1.15,hy,u)+.34*sin(u*PI)*(f>0?1:.8)];
      s.path(coil,20,u=>(.19-.07*u)*R*k,0x2a4a2c,a,false,0x7ac870);
      for(let i=2;i<14;i++){const [x,y]=coil(i/14);s.round(x,y,(.075-.03*i/14)*R,0x142816,a*.8)}
      s.shape('snake',hx+f*.02,hy,.46*R*k,{flip:-f,turn:f*(.15-.35*g),top:0x8ad87c,low:0x18341c,rim:0xc8ffb0,edge:.01,a});
      const [ex,ey]=s.on(.28,.22,hx+f*.02,hy,.46*R,f*(.15-.35*g),-f);s.lamp(ex,ey,.12*R,0xff5030,1.3*a);
      const fl=sin(s.t*30)*.03;s.line(hx-f*.26*R,hy-.06,hx-f*.5*R,hy-.08+fl,.008,.003,0xff4a5a,a*(1-g));
    }
    // the chains of Damavand
    for(let i=0;i<9;i++){const u=i/8*2-1,x=u*W,y=.86-.16*(1-u*u);s.ring(x,y,.08,0xb8a8e0,.7*k*(1-q))}
    s.sparks(at.x,at.y,s.t-HIT,7,30,1.7,0x9fe9a9);
  }}
};
