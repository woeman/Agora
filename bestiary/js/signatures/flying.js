// Winged creatures. See ../signatures.js for how an entry works.
import {clamp,ease,bump,swell,shiver} from './moves.js';
const {sin,cos,PI}=Math,TAU=2*PI;

// Both wings together: `up` lifts them, `back` sweeps them towards the tail.
const wings=(o,l,r,up,back)=>{o.turn(l,'z',up);o.turn(r,'z',-up);o.turn(l,'y',back);o.turn(r,'y',-back)};

// One plume at x y z, turned to face us: a solid vane, or with `light` one that burns, with a bright quill.
function plume(k,x,y,z,angle,len,width,col,a,light=false){
  const c=cos(angle),s=sin(angle);
  const spine=(at,v)=>{
    const u=(v-.5)*len,b=.11*len*(1-4*(v-.5)**2);
    at.set(x,y,z).addScaledVector(k.right,c*u-s*b).addScaledVector(k.up,s*u+c*b);
  };
  k.curve(spine,width,col,a,light&&len>.5?7:light?4:5,8,0,light?k.glow:k.smoke);
  if(light)k.curve(spine,width*.35,k.pearl,a*.8,len>.5?6:3);
}
// Feathers knocked loose: a short burst outwards, then they rock down to the floor. p is where they came from.
function shed(k,p,t,seed,n,reach,len,one,two,a){
  const count=k.lite?Math.ceil(n*.6):n,out=1-(1-t)**3;
  for(let i=0;i<count;i++){
    const j=seed+i*7.7,turn=k.rand(j)*TAU,far=reach*(.35+.65*k.rand(j+1))*out,rock=sin(t*7+j);
    const y=p.y+(.18+.5*k.rand(j+2))*reach*out-(.55+.5*k.rand(j+3))*t*t;
    plume(k,p.x+cos(turn)*far+rock*.07,Math.max(.1,y),p.z+sin(turn)*far,turn+rock*.7,len*(.75+.5*k.rand(j+4)),len*.17,i%3?one:two,a*(1-t)**.6);
  }
}

export const flying={
  // The storm-bird who stole the Tablet of Destinies. He roars, and the sky answers with one crooked bolt. He dies as
  // Ninurta left him: on his knees, wings dropped, with the stolen writing pouring back out of him.
  anzu:{
    col:0xffc24d,
    strike:{
      recover:.55,life:.5,
      pose(p,o){
        const draw=swell(p,0,.6,.72,1),roar=swell(p,.74,1,1.2,2);
        o.rx=-.14*draw+.13*roar;o.z=.1*roar;
        o.turn('chest','x',-.26*draw+.2*roar);o.turn('head','x',-.22*draw+.12*roar);
        wings(o,'wing_L_1','wing_R_1',.5*draw-.2*roar,.25*draw-.5*roar);
      },
      mark(k,e,t){ // one bolt, straight down out of the storm
        const {p,col,seed,size}=e,fade=(1-t)**2*(t<.16||t>.26?1:.35),top=2.1*size;
        k.a.set(p.x+.35,top,p.z);
        for(let i=1;i<=6;i++){
          const u=i/6,wide=.3*(1-u);
          k.b.set(p.x+.35*(1-u)+(k.rand(seed+i)-.5)*wide*2,top+(.08-top)*u,p.z+(k.rand(seed+i+9)-.5)*wide);
          k.dash(k.a,k.b,.24,col,fade);k.dash(k.a,k.b,.075,k.pearl,fade*1.6);
          if(i===3){k.c.copy(k.b);k.c.x-=.38;k.c.y-=.4;k.dash(k.b,k.c,.045,col,fade)}
          k.a.copy(k.b);
        }
        k.gleam(p,.5,col,fade*.7);k.floor(p,.6*size,col,fade*.7,1);
        k.haze(k.c.copy(p).setY(.1),t,seed,.6,0x9a7a4c,.5,4);k.sparks(k.c.setY(.15),t*.7,seed,col,.8,10);
      }
    },
    cast:{
      after:.75,
      pose(p,o){ // reaches out, closes his talons, and wrenches it home
        const reach=swell(p,0,.75,.9,1.15),pull=swell(p,1,1.3,1.45,2);
        o.rx=.14*reach-.18*pull;o.z=.12*reach-.1*pull;
        o.turn('chest','x',.16*reach-.24*pull);o.turn('arm_R','x',-.7*reach+.35*pull);
        wings(o,'wing_L_1','wing_R_1',.25*reach+.5*pull,.2*pull);
      },
      draw(k,e,t){ // the writing of its power, wedge by wedge, goes from the one it robs into the thief
        const start=e.contact/e.life;
        for(let i=0;i<10;i++){
          const q=(t-start-i*.018)/(.94-start-.18);if(q<=0||q>=1)continue;
          const u=ease(q),lift=sin(q*PI)*(.5+.4*k.rand(e.seed+i)),side=(k.rand(e.seed+i+20)-.5)*.5*sin(q*PI);
          k.a.lerpVectors(e.to,e.p,u);k.a.y+=lift;k.a.x+=side;
          const s=.09+.04*k.rand(i),n=i*1.9+q*3;
          k.b.copy(k.a).addScaledVector(k.right,cos(n)*s).addScaledVector(k.up,sin(n)*s);
          k.dash(k.b,k.a,.075,e.col,1.3*sin(q*PI));k.gleam(k.a,.1,e.col,.8*sin(q*PI));
        }
      }
    },
    hit:{
      T:.44,give:.8,life:.75,
      pose(t,o,h){
        const s=bump(t)*h.power;o.rx=-.07*s;
        o.turn('chest','y',.24*s*h.side);o.turn('head','z',.22*s*h.side);
        o.turn(h.side>0?'wing_L_1':'wing_R_1','z',.6*s*h.side);
      },
      draw(k,e,t){shed(k,e.p,t,e.seed,5,.55,.24,0x7a4a24,0xd9a24e,.95);k.haze(e.p,t,e.seed,.36,0x9a7a4c,.4,2)}
    },
    death:{
      T:1.4,gate:.74,sink:.9,
      pose(q,o,F,t){
        const struck=bump(clamp(t/.3),.35),knees=ease((t-.12)/.26),bow=ease((t-.44)/.28);
        o.rx=-.2*struck+.12*knees+.62*bow;o.y=-.24*knees+.06*bow;o.z=-.4*bow;o.rz=.12*bow*F.side;
        o.turn('hip_L','x',-.95*knees);o.turn('hip_R','x',-.7*knees);o.turn('knee_L','x',1.7*knees);o.turn('knee_R','x',1.6*knees);
        o.turn('chest','x',-.3*struck+.25*bow);o.turn('head','x',-.5*struck+.45*bow);
        o.turn('arm_L','x',.3*bow);o.turn('arm_R','x',-.3*bow);
        wings(o,'wing_L_1','wing_R_1',.95*struck*(1-bow)-.25*bow,-.1*bow);
      },
      draw(k,e,t){
        const s=t*1.4,q=clamp((s-.1)/1),{size,seed}=e;
        for(let i=0;i<14;i++){ // cuneiform, going back to the gods it was taken from
          const u=q*1.5-i*.036;if(u<=0||u>=1)continue;
          const turn=i*2.4+u*2.6,r=(.18+.34*u)*size,l=.075+.03*(i%3);
          k.a.set(e.p.x+cos(turn)*r,.3+u*1.2*size,e.p.z+sin(turn)*r);
          k.b.copy(k.a).addScaledVector(k.right,i%2?l:0).addScaledVector(k.up,i%2?.02:-l*1.3);
          k.dash(k.b,k.a,.085,e.col,1.5*sin(u*PI));if(i%2)k.gleam(k.a,.12,e.col,.7*sin(u*PI));
        }
        if(s>.45)k.haze(k.c.copy(e.p).setY(.1),clamp((s-.45)/.8),seed,.85*size,0x9a7a4c,.6,7);
      }
    }
  },

  // King of birds, killer of serpents. Four burning claws, left hand then right. He dies standing as long as he can:
  // wings thrown open to the sky, then one knee, then they close over him while his feathers go up as embers.
  garuda:{
    col:0xff7a2c,
    strike:{
      recover:.5,life:.45,
      pose(p,o,a){
        const s=a.n%2?1:-1,wind=swell(p,0,.6,.72,.98),rip=swell(p,.76,1,1.12,2);
        o.ry=s*(-.3*wind+.34*rip);o.rx=-.08*wind+.16*rip;o.y=.06*wind;o.z=.13*rip;
        o.turn('chest','y',s*(-.3*wind+.36*rip));o.turn('head','y',s*(.35*wind-.3*rip));
        o.turn(s>0?'arm_R_01':'arm_L_01','x',-1*wind+.3*rip);
        wings(o,'wing_L_1','wing_R_1',.6*wind-.15*rip,.3*rip);
      },
      mark(k,e,t){ // four claws, raked across and down
        const {p,col,size}=e,s=e.blow%2?1:-1,q=ease(t*5),fade=(1-t)**1.7;
        for(let i=0;i<4;i++)k.curve((at,v)=>{
          const u=v*q,x=s*(-.55+1.1*u)*size*(1-.07*i),y=(.42-.72*u+.3*sin(u*PI)-i*.14)*size;
          at.copy(p).addScaledVector(k.right,x).addScaledVector(k.up,y).addScaledVector(k.view,.25);
        },i===1?.105:.085,i===1?k.pearl:col,fade*1.25,9);
        k.gleam(p,.48,col,fade*.55);
        k.sparks(p,t*.75,e.seed,col,.85,12,e.heading,.5);
      }
    },
    cast:{
      pose(p,o){ // wings shut like a falcon's for the dive, thrown wide to stop it
        const tuck=swell(p,0,.4,.7,1),brake=swell(p,.85,1.1,1.25,2);
        o.rx=.36*tuck-.2*brake;
        o.turn('head','x',-.25*tuck);wings(o,'wing_L_1','wing_R_1',-.3*tuck+.75*brake,.55*tuck-.15*brake);
        o.turn('hip_L','x',-.5*brake);o.turn('hip_R','x',-.5*brake);
      },
      mark(k,e,t){ // the serpent under his foot: a coil of light, broken where he lands
        const {p,col,size}=e,q=ease(t*4),fade=(1-t)**1.4;
        for(let j=0;j<2;j++)k.curve((at,v)=>{
          const a=j*PI+v*3.6,r=(.25+.75*v)*size*(.45+.65*q);
          at.set(p.x+cos(a)*r,.09+.05*sin(v*16),p.z+sin(a)*r);
        },.12*(1-t*.5),j?0xffc45a:col,fade*1.3,16);
        k.gleam(p,.6,col,fade*.6);k.cracks(k.c.copy(p).setY(.08),t,e.seed,.7*size,col,4);
      }
    },
    hit:{
      T:.36,give:.75,life:.6,
      pose(t,o,h){
        const s=bump(t)*h.power;o.ry=.16*s*h.side;o.rx=-.06*s;
        o.turn('spine_01','z',.14*s*h.side);o.turn('head','y',-.4*s*h.side);
        wings(o,'wing_L_1','wing_R_1',.35*s,-.1*s);
      },
      draw(k,e,t){shed(k,e.p,t,e.seed,5,.5,.23,0xa5231a,0xe98a2e,1);k.sparks(e.p,t*.6,e.seed,e.col,.55,6)}
    },
    death:{
      T:1.45,gate:.8,sink:.95,
      pose(q,o,F,t){
        const rise=swell(t,0,.26,.4,.66),knee=ease((t-.3)/.3),fold=ease((t-.5)/.32);
        o.rx=-.17*rise+.34*fold;o.y=.05*rise-.2*knee;o.rz=.07*knee*F.side;
        o.turn('chest','x',-.3*rise+.28*fold);o.turn('head','x',-.45*rise+.5*fold);
        o.turn('hip_L','x',-1*knee);o.turn('knee_L','x',1.25*knee);o.turn('hip_R','x',.25*knee);o.turn('knee_R','x',.85*knee);
        o.turn('arm_L_01','z',.55*rise);o.turn('arm_R_01','z',-.55*rise);
        wings(o,'wing_L_1','wing_R_1',1.05*rise-.15*fold,-.1*rise-.55*fold);
        wings(o,'wing_L_2','wing_R_2',.3*rise-.1*fold,-.35*fold);
      },
      draw(k,e,t){
        const s=t*1.45,{size,seed}=e,n=k.lite?7:11;
        for(let i=0;i<n;i++){ // his feathers go up burning
          const u=(s-.3-i*.05)/.62;if(u<=0||u>=1)continue;
          const turn=i*2.4+seed,r=(.42-.24*u)*size,x=e.p.x+cos(turn+u)*r,z=e.p.z+sin(turn+u)*r,y=.25+(1.05*u*u+.3*u)*size;
          plume(k,x,y,z,1.2+.6*sin(u*7+i),.3,.07,i%3?e.col:0xffc45a,1.1*sin(u*PI),true);
        }
        const glow=swell(s,.25,.6,.8,1.2);k.floor(e.p,.8*size,e.col,glow*.55,1);
        k.c.copy(e.p).setY(.55*size);k.gleam(k.c,.75*size,e.col,glow*.32);
      }
    }
  },

  // The bird that never lands, whose shadow makes kings. Its blow closes like a crown. It comes down as a leaf does,
  // turning, trains streaming above it, and the only thing it leaves on the floor is that shadow.
  huma:{
    col:0xc07bff,
    strike:{
      recover:.55,life:.55,
      pose(p,o,a){
        const s=a.n%2?1:-1,lift=swell(p,0,.6,.74,1),throw_=swell(p,.78,1,1.15,2);
        o.rx=-.3*lift+.26*throw_;o.rz=.16*s*throw_;o.y=.1*lift;
        o.turn('neck','x',-.4*lift+.45*throw_);
        wings(o,'wing_L_1','wing_R_1',.45*lift-.4*throw_,-.15*throw_);
        o.turn('tail0','x',.35*lift-.7*throw_);o.turn('tail2','x',-.45*throw_);
      },
      mark(k,e,t){ // a crown, dropped over its foe's head
        const {p,col,size}=e,q=ease(t*3.4),fade=(1-t)**1.3,r=(.7-.36*q)*size,y=p.y+(.62-.4*q)*size;
        k.curve((at,v)=>at.set(p.x+cos(v*6.7)*r,y,p.z+sin(v*6.7)*r),.075,0xffcf6a,fade*1.25,22);
        for(let i=0;i<7;i++){
          const a=i/7*TAU+t*.7;
          k.a.set(p.x+cos(a)*r,y,p.z+sin(a)*r);
          k.b.set(p.x+cos(a)*r*1.22,y+(i%2?.2:.32)*size,p.z+sin(a)*r*1.22);
          k.dash(k.a,k.b,.055,i%2?col:0xffcf6a,fade*1.4);k.gleam(k.b,i%2?.08:.12,i%2?col:k.pearl,fade);
        }
        k.gleam(p,.42,col,(1-ease(t*3))*.8);k.sparks(p,t*.6,e.seed,col,.6,8);
      }
    },
    cast:{
      after:.8,
      pose(p,o){
        const open=swell(p,0,.6,1.25,2);
        o.rx=-.32*open;o.y=.16*open;
        wings(o,'wing_L_1','wing_R_1',.4*open,-.2*open);wings(o,'wing_L_2','wing_R_2',.15*open,0);
        o.turn('neck','x',-.3*open);o.turn('tail0','x',.4*open);
      },
      draw(k,e,t){ // its shadow, grown vast, crosses the floor under it with a gilded edge
        const a=swell(t,.05,.35,.7,1),beat=.13*sin(t*13),r=(1.1+.7*ease(t*1.6))*e.size,x=e.p.x,z=e.p.z;
        for(let s=-1;s<=1;s+=2){
          k.curve((at,v)=>at.set(x+s*v*r*1.15,.075,z-(.2+beat)*r*sin(v*2.6)+v*v*.12*r),.36*r,0x140a2c,a*.85,8,8,0,k.smoke);
          k.curve((at,v)=>at.set(x+s*v*r*1.15,.085,z-(.2+beat)*r*sin(v*2.6)+v*v*.12*r-.2*r*sin(v*PI)),.05,0xffcf6a,a*.9,8);
          k.curve((at,v)=>at.set(x+s*(.06+.16*sin(v*4))*r,.075,z+v*1.15*r),.075*r,0x140a2c,a*.8,7,8,0,k.smoke);
        }
        k.curve((at,v)=>at.set(x,.076,z+(-.62+1.15*v)*r),.17*r,0x140a2c,a*.9,5,8,0,k.smoke);
      }
    },
    hit:{
      T:.48,give:1.25,life:.85,
      pose(t,o,h){
        const s=bump(t)*h.power;o.y=.1*s;o.rz=.32*s*h.side;o.ry=.25*s*h.side;
        wings(o,'wing_L_1','wing_R_1',.5*s,0);o.turn('tail0','z',-.45*s*h.side);
      },
      draw(k,e,t){shed(k,e.p,t,e.seed,4,.45,.32,0xe2b04a,0x7a3fc0,1);k.gleam(e.p,.3,e.col,(1-t)**3*.6)}
    },
    death:{
      T:1.45,gate:.85,sink:.98,air:.72,
      pose(q,o,F,t){
        const go=ease(t/.2),rest=ease((t-.62)/.25);
        o.ry=F.side*3.6*ease(t/.95);o.rz=.42*sin(t*8.5)*go*(1-rest)*F.side;o.rx=-.22*go*(1-rest)+.1*rest;o.y=.06*rest;
        wings(o,'wing_L_1','wing_R_1',.75*go*(1-rest)-.1*rest,.1*rest);wings(o,'wing_L_2','wing_R_2',.3*go*(1-rest),0);
        o.turn('neck','x',.55*rest);o.turn('head','x',.4*go);
        o.turn('tail0','x',.8*go*(1-rest));o.turn('tail1','x',.4*go*(1-rest));
      },
      draw(k,e,t){
        const s=t*1.45,x=e.p.x,z=e.p.z,{size,col}=e,a=swell(s,.05,.6,.95,1.4),r=(.3+.75*ease(s/.8))*size;
        k.floor(e.p,r,0x140a2c,a*.95,8,t,k.smoke); // the shadow waits for it
        k.curve((at,v)=>at.set(x+cos(v*6.7)*r*.92,.08,z+sin(v*6.7)*r*.92),.05,0xffcf6a,a*1.2,28);
        for(let i=0;i<3;i++)k.curve((at,v)=>{ // the path it turned down through the air
          const n=i*2.1+v*3.4-s*5,w=(.14+.3*v)*size;
          at.set(x+cos(n)*w,e.p.y+v*1.15*size,z+sin(n)*w);
        },.05,i?col:0xffcf6a,swell(s,.04,.3,.6,1)*(i?.8:1.1),12);
        shed(k,e.from,clamp(s/1.3),e.seed,4,.5,.34,0xe2b04a,0x7a3fc0,.95);
      }
    }
  },

  // Gate guardian, carved from one block. He rears and lets the block fall. Nothing makes him flinch; he only chips. He
  // dies as a palace does: seams open through the stone, he goes down on his forelegs, and settles into his own dust.
  lamassu:{
    col:0xe8bd72,
    strike:{
      recover:.6,life:.65,
      pose(p,o){
        const rear=swell(p,0,.62,.78,1),drop=swell(p,.84,1,1.15,2);
        o.rx=-.3*rear+.1*drop;o.y=.1*rear-.03*drop;o.z=.08*drop;
        o.turn('front_leg_L_01','x',-.6*rear);o.turn('front_leg_R_01','x',-.45*rear);
        o.turn('neck_01','x',-.1*rear+.2*drop);
        wings(o,'wing_fold','wing_fold_R',.4*rear-.18*drop,0);
      },
      mark(k,e,t){ // the flagstones break: two square courses jump round the hooves
        const {p,col,size,seed}=e,q=ease(t*5),fade=(1-t)**1.3,c=cos(e.heading),s=sin(e.heading);
        k.c.copy(p).setY(.08);k.cracks(k.c,t,seed,.8*size,col,4);
        for(let j=0;j<2;j++){
          const r=(.3+.36*j)*size*(.6+.4*q),y=.08+(j?.05:.12)*sin(clamp(t*2.4)*PI);
          for(let i=0;i<4;i++){
            const x0=i<2?1:-1,z0=i===0||i===3?1:-1,x1=i===0||i===3?1:-1,z1=i<2?-1:1;
            k.a.set(p.x+(c*x0-s*z0)*r,y,p.z+(s*x0+c*z0)*r);k.b.set(p.x+(c*x1-s*z1)*r,y,p.z+(s*x1+c*z1)*r);
            k.dash(k.a,k.b,j?.09:.12,j?col:k.pearl,fade*(j?1:1.3));
          }
        }
        k.haze(k.c,t,seed,.62*size,0xa8926c,.6,4);
        rubble(k,p,t,seed,7,.75*size,.07,1-t*t);
      }
    },
    cast:{
      pose(p,o){
        const stand=swell(p,.1,.8,1.3,2);
        o.y=.05*stand;o.rx=-.07*stand;o.turn('neck_01','x',-.2*stand);o.turn('head','x',-.12*stand);
        wings(o,'wing_fold','wing_fold_R',.5*stand,0);
      }
    },
    hit:{
      T:.3,give:.25,life:.6,
      pose(t,o,h){const s=bump(t,.15)*h.power;o.rz=.035*s*h.side;o.rx=.02*s;o.turn('head','x',.14*s);wings(o,'wing_fold','wing_fold_R',-.12*s,0)},
      draw(k,e,t){rubble(k,e.p,t,e.seed,7,.55,.06,1-t**3);k.haze(e.p,t,e.seed,.32,0xb8a27c,.55,2)}
    },
    death:{
      T:1.5,gate:.86,sink:1,
      pose(q,o,F,t){
        const crack=ease(t/.12)*(1-ease((t-.4)/.1)),kneel=ease((t-.4)/.2),set=ease((t-.66)/.2);
        o.x=.012*sin(t*85)*crack;o.rx=.2*kneel-.12*set;o.y=-.1*kneel-.08*set;o.rz=(.05*kneel+.1*set)*F.side;
        o.turn('front_leg_L_01','x',-.85*kneel);o.turn('front_leg_R_01','x',-.7*kneel);
        o.turn('front_leg_L_02','x',1.5*kneel);o.turn('front_leg_R_02','x',1.35*kneel);
        o.turn('hind_leg_L_01','x',-.5*set);o.turn('hind_leg_R_01','x',-.5*set);o.turn('hind_leg_L_02','x',.7*set);o.turn('hind_leg_R_02','x',.7*set);
        o.turn('neck_01','x',-.14*crack+.35*kneel);o.turn('head','x',.3*set);
        wings(o,'wing_fold','wing_fold_R',.12*crack-.45*kneel-.35*set,0);
      },
      draw(k,e,t){
        const s=t*1.5,{p,size,seed,col}=e,grow=ease(s/.36),seam=grow*(1-ease((s-.7)/.4));
        if(seam>0)for(let i=0;i<5;i++){ // light through the seams, before the block gives way
          const turn=i*2.2+seed,low=.12+.5*k.rand(seed+i);
          k.a.copy(p).addScaledVector(k.right,cos(turn)*.1*size).addScaledVector(k.view,.42*size);k.a.y=low*size;
          for(let j=1;j<=3;j++){
            const r=(.1+.13*j*grow)*size;
            k.b.copy(p).addScaledVector(k.right,cos(turn)*r+(k.rand(seed+i*5+j)-.5)*.17).addScaledVector(k.view,.42*size);k.b.y=(low+sin(turn)*.09*j*grow+.05*j)*size;
            k.dash(k.a,k.b,.055-.01*j,col,seam*1.5);k.a.copy(k.b);
          }
        }
        if(s>.42){
          const q=clamp((s-.42)/.95);k.c.copy(p).setY(.1);
          k.haze(k.c,q,seed,1.1*size,0xa8926c,.8,9);k.cracks(k.c,q,seed,.85*size,col,5);
          k.c.setY(.6*size);rubble(k,k.c,q,seed,12,.95*size,.07,1-q**4);
        }
      }
    }
  },

  // King of the wind demons. The scorpion tail comes over his own head, and a sick wind winds up out of the wound. His
  // death is the wind leaving him: he hangs on it a moment, it unwinds upwards, and the husk drops.
  pazuzu:{
    col:0xb6d85e,
    strike:{
      recover:.55,life:.6,
      pose(p,o,a){
        const s=a.n%2?1:-1,coil=swell(p,0,.6,.75,1),sting=swell(p,.8,1,1.1,2);
        o.rx=-.1*coil+.2*sting;o.ry=.16*s*coil;o.z=.12*sting;o.y=-.05*coil;
        o.turn('spine_01','x',.22*coil+.1*sting);o.turn('head','x',-.3*coil-.15*sting);
        o.turn('tail_01','x',.9*coil+1.3*sting);o.turn('tail_02','x',.45*coil+.55*sting);o.turn('tail_03','x',.3*coil+.6*sting);
        wings(o,'wing_L_01','wing_R_01',.5*coil-.25*sting,-.3*sting);
      },
      mark(k,e,t){ // a little whirlwind, wound tight and let go
        const {p,col,size,seed}=e,q=ease(t*2.6),fade=(1-t)**1.2;
        for(let i=0;i<4;i++)k.curve((at,v)=>{
          const a=i*PI/2+v*5-t*9,r=(.07+.42*v*v)*size*(.6+.6*t);
          at.set(p.x+cos(a)*r,.08+v*1.2*size*q,p.z+sin(a)*r);
        },i%2?.12:.05,i%2?0x5c6238:col,fade*(i%2?.95:1.15),11,i%2?6:0,t*.7,i%2?k.smoke:k.glow);
        k.gleam(p,.36,col,(1-ease(t*3))*.8);k.haze(k.c.copy(p).setY(.1),t,seed,.5,0x6b6a3a,.5,3);
      }
    },
    cast:{
      pose(p,o){ // breathes all of it in, then all of it out
        const inhale=swell(p,0,.65,.8,1),blow=swell(p,.84,1.02,1.4,2);
        o.rx=-.2*inhale+.16*blow;
        o.turn('spine_02','x',-.32*inhale+.24*blow);o.turn('head','x',-.35*inhale+.1*blow);
        o.turn('arm_L_01','z',.4*inhale);o.turn('arm_R_01','z',-.4*inhale);
        wings(o,'wing_L_01','wing_R_01',.7*inhale-.2*blow,.25*inhale-.5*blow);
      }
    },
    hit:{
      T:.42,give:.95,life:.6,
      pose(t,o,h){
        const s=bump(t)*h.power,j=shiver(t,34)*h.power;o.rz=.1*s*h.side;o.ry=.05*j;
        o.turn('spine_02','y',.32*s*h.side);o.turn('head','z',.35*s*h.side);o.turn('tail_01','y',-.6*s*h.side);
      },
      draw(k,e,t){ // it bleeds wind
        for(let i=0;i<2;i++)k.curve((at,v)=>{
          const a=e.heading+(i?.8:-.8)+v*1.7,r=(.12+.75*v)*ease(t*2.2);
          at.set(e.p.x+cos(a)*r,e.p.y+.3*v*t+.08*sin(v*6),e.p.z+sin(a)*r);
        },.1,i?0x6b6a3a:e.col,(1-t)*(i?.9:.8),9,i?6:0,t,i?k.smoke:k.glow);
        k.haze(e.p,t,e.seed,.34,0x74703f,.55,3);
      }
    },
    death:{
      T:1.45,gate:.82,sink:.96,
      pose(q,o,F,t){ // the death clip carries the fall; the wind only holds him up on his toes first
        const held=swell(t,0,.24,.42,.62);
        o.y=.17*held;o.ry=.45*held*F.side;o.rx=-.1*held;
        o.turn('head','x',-.4*held);wings(o,'wing_L_01','wing_R_01',.8*held,0);
        o.turn('arm_L_01','z',.5*held);o.turn('arm_R_01','z',-.5*held);
      },
      draw(k,e,t){
        const s=t*1.45,{size,p,col}=e,a=swell(s,.02,.25,.7,1.25),up=ease((s-.35)/.8);
        for(let i=0;i<5;i++)k.curve((at,v)=>{
          const n=i*1.257+v*(5-2.6*up)-s*8,r=(.2+.36*v)*size*(1+.5*up);
          at.set(p.x+cos(n)*r,.1+(v*1.15+.6*up)*size,p.z+sin(n)*r);
        },i%2?.05:.19,i%2?col:0x565c34,a*(i%2?.7:1),14,i%2?0:6,s*.6,i%2?k.glow:k.smoke);
        if(s>.55)k.haze(k.c.copy(p).setY(.1),clamp((s-.55)/.8),e.seed,.75*size,0x6b6a3a,.6,6);
      }
    }
  },

  // Quick, lovely, not always kind. She flicks a hand and a flower opens where it hurts. She dies like one: wings closed
  // round her, down on her knees, and then there is nothing in the robe but petals.
  peri:{
    col:0xffa3d6,
    strike:{
      recover:.5,life:.55,
      pose(p,o,a){
        const s=a.n%2?1:-1,turn=swell(p,0,.6,.72,1),flick=swell(p,.78,1,1.14,2);
        o.ry=s*(-.6*turn+.4*flick);o.rz=s*.1*turn;o.rx=-.1*turn+.1*flick;o.y=.08*turn;
        o.turn(s>0?'arm_R_01':'arm_L_01','x',.35*turn-.9*flick);o.turn('head','y',s*(.45*turn-.25*flick));
        wings(o,'wing_L_01','wing_R_01',.2*turn-.1*flick,-.35*turn+.4*flick);
        o.turn('tail_02','z',s*(.35*turn-.45*flick));
      },
      mark(k,e,t){ // six petals, opening
        const {p,col,size}=e,q=ease(t*3.6),fade=(1-t)**1.2;
        for(let i=0;i<6;i++){
          const n=i/6*TAU+.26+t*.5,c=cos(n),s=sin(n);
          const petal=(at,v)=>at.copy(p).addScaledVector(k.right,c*(.07+.52*v)*size*q).addScaledVector(k.up,s*(.07+.52*v)*size*q).addScaledVector(k.view,.22);
          k.curve(petal,.15*size*q,i%2?0xffc9a0:col,fade*.75,6,8);k.curve(petal,.04,k.pearl,fade*.8,4);
        }
        k.gleam(p,.26,k.pearl,fade*.9);k.sparks(p,t*.55,e.seed,col,.5,6);
      }
    },
    cast:{
      life:.6,
      pose(p,o){
        const shut=swell(p,0,.5,.72,.95),open=swell(p,.85,1.05,1.25,2);
        o.y=.12*shut;o.rx=.14*shut-.12*open;
        wings(o,'wing_L_01','wing_R_01',0,-.7*shut+.35*open);
        o.turn('arm_L_01','z',.8*open);o.turn('arm_R_01','z',-.8*open);o.turn('head','x',-.2*open);
      },
      mark(k,e,t){ // her wings, open behind it before it can turn round
        const {p,col,size}=e,q=ease(t*4.5),fade=(1-t)**1.4,beat=.82+.18*cos(t*11);
        for(let s=-1;s<=1;s+=2)for(let j=0;j<2;j++){
          const n=j?-.62:.62,c=cos(n)*s,d=sin(n),l=(j?.52:.8)*size*q;
          k.curve((at,v)=>{
            const g=v*TAU,x=(.5-.5*cos(g))*l*beat,y=sin(g)*l*.3*s;
            at.copy(p).addScaledVector(k.right,x*c-y*d).addScaledVector(k.up,x*d+y*c).addScaledVector(k.view,-.1);
          },j?.06:.085,j?0x9fe8ff:col,fade*1.4,14);
        }
        k.gleam(p,.5,col,fade*.6);k.sparks(p,t*.6,e.seed,col,.6,8);
      }
    },
    hit:{
      T:.46,give:1.2,life:.75,
      pose(t,o,h){
        const s=bump(t)*h.power;o.ry=.5*s*h.side;o.rz=.12*s*h.side;o.y=.05*s;
        o.turn('spine_02','x',-.22*s);o.turn('head','z',.25*s*h.side);wings(o,'wing_L_01','wing_R_01',.15*s,-.3*s);
      },
      draw(k,e,t){shed(k,e.p,t,e.seed,6,.5,.13,0xf2a0c8,0xffe6d2,1);k.gleam(e.p,.26,e.col,(1-t)**3*.7)}
    },
    death:{
      T:1.35,gate:.78,sink:.9,air:.46,
      pose(q,o,F,t){
        const close=ease(t/.4),kneel=ease((t-.38)/.28),gone=ease((t-.62)/.5);
        o.ry=1.5*F.side*ease(t/.7);o.y=-.16*kneel;o.rx=.2*kneel;
        wings(o,'wing_L_01','wing_R_01',-.1*close,-.95*close);
        o.turn('spine_02','x',.3*kneel);o.turn('head','x',.3*close+.3*kneel);
        o.turn('arm_L_01','x',-.8*close);o.turn('arm_R_01','x',-.8*close);
        o.scale=1-.45*gone;
      },
      draw(k,e,t){
        const s=t*1.35,{size,col,p}=e,n=k.lite?8:13;
        for(let i=0;i<n;i++){ // petals, lifting off her in a slow turn
          const u=(s-.34-i*.035)/.66;if(u<=0||u>=1)continue;
          const a=i*2.4+u*3.4,r=(.14+.5*u)*size;
          plume(k,p.x+cos(a)*r,(.2+.07*(i%6)+u*1.15)*size,p.z+sin(a)*r,a*1.6,.19,.075,i%3?0xf2a0c8:0xffe6d2,clamp(sin(u*PI)*2));
          if(i%3===0){k.a.set(p.x+cos(a+1)*r,(.3+1.4*u)*size,p.z+sin(a+1)*r);k.gleam(k.a,.1,i%2?0x9fe8ff:col,sin(u*PI))}
        }
        k.c.copy(p);k.gleam(k.c,.62*size,col,swell(s,.3,.62,.7,1.1)*.55);
      }
    }
  },

  // It hunts elephants. Four talons shut on its prey like a fist. When it falls it falls as a tree does, one wing gone
  // from under it, and the floor knows about it.
  roc:{
    col:0xff8f30,
    strike:{
      recover:.6,life:.6,
      pose(p,o){
        const flare=swell(p,.2,.78,.9,1.12),grip=swell(p,.8,1,1.18,2);
        o.rx=-.32*flare-.08*grip;o.z=.1*grip;
        o.turn('thigh_L','x',-.85*flare-.55*grip);o.turn('thigh_R','x',-.7*flare-.7*grip);
        o.turn('talon_L','x',-.35*flare+.5*grip);o.turn('talon_R','x',-.35*flare+.5*grip);
        o.turn('neck','x',.35*flare+.25*grip);
        wings(o,'wing_L_1','wing_R_1',.42*flare-.5*grip,-.12*flare);
        o.turn('tail0','x',-.4*flare);
      },
      mark(k,e,t){ // the talons close: four hooks, from the four corners, to one point
        const {p,col,size}=e,shut=ease(t*4.2),fade=(1-t)**1.4;
        for(let i=0;i<4;i++){
          const a=e.heading+PI/4+i*PI/2,c=cos(a),s=sin(a);
          k.curve((at,v)=>{
            const r=(.72-.42*shut)*size*sin(v*2.5+.35)*(1-.45*v*shut);
            at.set(p.x+c*r,p.y+(.62-1.05*v)*size*(.75+.25*shut),p.z+s*r);
          },.15,i%2?0xffc067:col,fade*1.35,9);
        }
        k.gleam(p,.42,col,ease(t*6)*fade*.8);
        k.c.copy(p).setY(.1);k.haze(k.c,t,e.seed,.95*size,0x9c8059,.55,6);k.floor(k.c,(.4+1.1*t)*size,0xc9a77a,fade*.5,7,t);
      }
    },
    cast:{
      pose(p,o){ // wings shut for the stoop, then everything open at once
        const stoop=swell(p,.1,.5,.74,.95),seize=swell(p,.84,1,1.25,2);
        o.rx=.22*stoop-.26*seize;
        wings(o,'wing_L_1','wing_R_1',.3*stoop+.25*seize,.45*stoop-.15*seize);
        o.turn('neck','x',-.2*stoop+.3*seize);o.turn('thigh_L','x',-.95*seize);o.turn('thigh_R','x',-.95*seize);
      }
    },
    hit:{
      T:.42,give:.4,life:.95,
      pose(t,o,h){
        const s=bump(t)*h.power;o.rz=.07*s*h.side;
        o.turn('neck','x',-.25*s);o.turn('head','z',.25*s*h.side);wings(o,'wing_L_1','wing_R_1',.28*s,0);
      },
      draw(k,e,t){shed(k,e.p,t,e.seed,4,.6,.44,0x5e3a1e,0xd9b98a,1)}
    },
    death:{
      T:1.5,gate:.9,sink:1.02,air:.5,
      pose(q,o,F,t){
        const go=ease(t/.3),land=ease((t-.46)/.14),still=ease((t-.62)/.25);
        const good=F.side>0?'wing_L_1':'wing_R_1',bad=F.side>0?'wing_R_1':'wing_L_1',g=F.side;
        o.rz=-g*(.7*go+.5*land);o.rx=.42*go-.2*land;o.y=.2*land;o.x=-g*.38*land;o.ry=-g*.5*go;
        o.turn(good,'z',g*(.75*go+.3*land));o.turn(bad,'z',g*(.5*go-.7*land-.9*still));o.turn(bad,'y',-g*.5*go*(1-still));
        o.turn('neck','x',-.45*go*(1-land)+.45*land+.25*still);o.turn('head','x',.25*still);
        o.turn('thigh_L','x',-.5*go);o.turn('thigh_R','x',-.25*go);o.turn('tail0','x',.35*go*(1-land));
      },
      draw(k,e,t){
        const s=t*1.5,{size,seed}=e;
        k.floor(e.p,(.35+.95*ease(s/.5))*size,0x0b0a12,.85*swell(s,0,.45,.8,1.3),8,0,k.smoke); // it blots out the sun one last time
        const q=clamp((s-.5)/.95);if(q<=0)return;
        k.c.copy(e.p).setY(.1);
        k.haze(k.c,q,seed,1.5*size,0x9c8059,.85,12);k.cracks(k.c,q,seed,1.15*size,e.col,6);
        k.floor(k.c,(.5+1.5*ease(q*1.6))*size,0xd9b98a,(1-q)**2*.8,7,q);
        k.b.copy(e.p).setY(.45*size);shed(k,k.b,q,seed,7,1.05*size,.46,0x5e3a1e,0xd9b98a,1);
      }
    }
  },

  // The healer. Even her blow is a tail spread: five eyes opening. She comes down on level wings, bows, and leaves what
  // she left Zal, one feather, burning.
  simurgh:{
    col:0x52e6d2,
    strike:{
      recover:.6,life:.6,
      pose(p,o){
        const gather=swell(p,0,.62,.76,1),cast=swell(p,.8,1,1.2,2);
        o.rx=-.24*gather+.18*cast;o.y=.08*gather;
        o.turn('neck','x',-.38*gather+.42*cast);o.turn('head','x',.18*gather-.2*cast);
        wings(o,'wing_L_1','wing_R_1',.35*gather-.38*cast,-.28*cast);
        o.turn('tail0','x',.5*gather-.35*cast);
      },
      mark(k,e,t){ // a peacock's fan
        const {p,col,size}=e,q=ease(t*3.4),fade=(1-t)**1.3;
        for(let i=0;i<5;i++){
          const n=PI/2+(i-2)*.52*q,l=(.72-.05*Math.abs(i-2))*size*(.35+.65*q),c=cos(n),s=sin(n);
          k.curve((at,v)=>at.copy(p).addScaledVector(k.right,c*l*v+.1*(i-2)*v*v*q).addScaledVector(k.up,s*l*v-.18*size).addScaledVector(k.view,.2),.1,i%2?0x3f9dff:col,fade*1.2,6);
          k.a.copy(p).addScaledVector(k.right,c*l+.1*(i-2)*q).addScaledVector(k.up,s*l-.18*size).addScaledVector(k.view,.22);
          k.gleam(k.a,.28*q,i%2?col:0x3f9dff,fade*1.1);k.gleam(k.a,.13*q,0xffcf5e,fade*1.6);
        }
        k.gleam(p,.36,col,(1-ease(t*3))*.8);k.sparks(p,t*.6,e.seed,0xffcf5e,.6,7);
      }
    },
    cast:{
      pose(p,o){
        const give=swell(p,0,.7,1.2,2);
        o.y=.1*give;o.rx=-.26*give;
        wings(o,'wing_L_1','wing_R_1',.3*give,-.42*give);o.turn('neck','x',.4*give);o.turn('head','x',.2*give);o.turn('tail0','x',.35*give);
      }
    },
    hit:{
      T:.46,give:.85,life:.9,
      pose(t,o,h){
        const s=bump(t)*h.power;o.rz=.16*s*h.side;o.rx=-.08*s;
        o.turn('neck','y',.35*s*h.side);wings(o,'wing_L_1','wing_R_1',.4*s,-.12*s);o.turn('tail0','y',-.3*s*h.side);
      },
      draw(k,e,t){shed(k,e.p,t,e.seed,5,.55,.34,0x1f7f84,0xe0a63c,1);k.gleam(e.p,.3,e.col,(1-t)**3*.6)}
    },
    death:{
      T:1.5,gate:.9,sink:1.02,air:.62,
      pose(q,o,F,t){
        const glide=ease(t/.24),land=ease((t-.5)/.2),bow=ease((t-.62)/.24);
        o.rx=-.2*glide*(1-land)+.08*bow;o.rz=.14*sin(t*6)*glide*(1-land)*F.side;o.y=.1*land;
        wings(o,'wing_L_1','wing_R_1',.42*glide*(1-land)-.22*bow,-.15*glide);
        o.turn('neck','x',-.3*glide*(1-land)+.6*bow);o.turn('head','x',.4*bow);
        o.turn('tail0','x',.55*glide*(1-land));
      },
      draw(k,e,t){
        const s=t*1.5,{size,seed,p,col}=e;
        shed(k,e.from,clamp(s/1.4),seed,4,.55,.34,0x1f7f84,0xe0a63c,.95);
        const u=clamp((s-.5)/.95);if(u<=0)return;
        const a=swell(u,0,.25,.6,1),y=(.35+1.05*ease(u))*size,lean=1.35+.18*sin(u*6);
        plume(k,p.x,y,p.z,lean,1*size,.15*size,0xffa62e,a*1.2,true); // the feather that calls her back
        k.a.copy(p).setY(y+.44*size);k.gleam(k.a,.24*size,col,a);k.gleam(k.a,.1*size,0xffcf5e,a*1.3);
        k.b.copy(p).setY(y-.4*size);k.sparks(k.b,u*.8,seed,0xffa63a,.75,12);
        k.floor(p,.95*size,col,a*.5,4,t);
      }
    }
  }
};

// Chips of carved stone: they jump, fall, and stay where they fell. One square piece each.
function rubble(k,p,t,seed,n,reach,s,a){
  const count=k.lite?Math.ceil(n*.6):n;
  for(let i=0;i<count;i++){
    const j=seed+i*11.3,turn=k.rand(j)*TAU,u=t*1.5,far=reach*(.3+.7*k.rand(j+1))*(1-(1-clamp(u*1.3))**2);
    const y=Math.max(.09,p.y+(.8+1.1*k.rand(j+2))*u-4.2*u*u),n0=k.rand(j+3)*3+Math.min(u,.6)*7,r=s*(.55+.7*k.rand(j+4)),c=cos(n0)*r,d=sin(n0)*r;
    k.d.set(p.x+cos(turn)*far,y,p.z+sin(turn)*far);
    k.a.copy(k.d).addScaledVector(k.right,c).addScaledVector(k.up,d);
    k.b.copy(k.d).addScaledVector(k.right,-c).addScaledVector(k.up,-d);
    k.d.set(0,0,0).addScaledVector(k.right,-d*.9).addScaledVector(k.up,c*.9);
    k.smoke.strip(k.a,k.d,k.b,k.d,i%3?0xc4ab80:0x8a7654,a,a,8,j,0,.01);
  }
}
