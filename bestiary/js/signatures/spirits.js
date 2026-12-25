// Jinn, the dead, and the gate guardians. See ../signatures.js for how an entry works.
import {Vector3} from 'three';
import {clamp,ease,bump,swell,shiver} from './moves.js';
const {sin,cos,abs,exp,PI}=Math,TAU=2*PI,ax=new Vector3(),ay=new Vector3(); // two shared directions, for tiles that lie at an angle

// Solid scraps: bark, chitin, cloth, fur, ash. `s` is seconds since they broke off, `fall` how fast they drop (a chip 4.9,
// a rag 1), and `az`/`push` the way the blow threw them. Each one tumbles, and lies still once it lands.
function shed(k,p,s,seed,col,r,n,power,fall,az=0,push=0,a=1){
  if(s<0||a<=0)return;
  if(k.lite)n=Math.ceil(n*.6);
  const drag=(1-exp(-2.6*s))/2.6;
  for(let i=0;i<n;i++){
    const j=seed+i*7.7,b=k.rand(j)*TAU,v=(.5+1.3*k.rand(j+1))*power,m=r*(.55+.8*k.rand(j+2));
    const y=p.y+(.2+1.1*k.rand(j+3))*power*drag*1.2-fall*s*s,down=y<.07;
    k.d.set(p.x+(cos(b)*v+cos(az)*push)*drag+cos(b)*.08,down?.07:y,p.z+(sin(b)*v+sin(az)*push)*drag+sin(b)*.08);
    const spin=down?j:j+s*(9+5*k.rand(j+4));
    ax.copy(k.right).multiplyScalar(cos(spin*.6)).addScaledVector(k.up,sin(spin*.6));
    ay.copy(k.up).multiplyScalar(cos(spin*.6)).addScaledVector(k.right,-sin(spin*.6));
    k.smoke.tile(k.d,ax,ay,m*1.15,m*(.16+.36*abs(sin(spin))),col,a,8,j);
  }
}
// One tongue of flame standing at x,z.
function tongue(k,x,y,z,h,w,s,col,a,n=9,layer=k.glow){
  k.curve((at,v)=>{const b=.16*h*v*sin(v*5-s*9+x*7+z*5);at.set(x+b,y+h*v,z+b*.5)},w,col,a,n,6,s,layer);
}
// An iron chain from the floor to a point, one flat link and one on edge, still hot from under the mountain.
function chain(k,x,z,p,h,reach,sag,a,n){
  const dx=p.x-x,dy=h-.09,dz=p.z-z;
  for(let i=0;i<n;i++){
    const u=(i+.5)/n;if(u>reach)break;
    k.d.set(x+dx*u,Math.max(.1,.09+dy*u-sag*sin(u*PI)),z+dz*u);
    ax.set(dx,dy-sag*PI*cos(u*PI),dz);const len=ax.length()/n;ax.normalize();ay.crossVectors(ax,k.view).normalize();
    k.smoke.tile(k.d,ax,ay,len*.8,i%2?.1:.055,0x80604a,a,8,i);
    k.glow.tile(k.d,ax,ay,len*.6,i%2?.08:.05,0xff8a3c,a*.6,0);
  }
}

export const spirits={
  // Smokeless fire poured out of a brass lamp. It bends where a body would break, and dies by being drawn back in.
  djinn:{
    col:0x6f9cff,
    strike:{
      recover:.5,life:.6,
      pose(p,o){
        const draw=ease(p/.65)*(1-ease((p-.75)/.25)),throwIt=swell(p,.75,1,1.1,1.95);
        o.ry=.5*draw-.22*throwIt;o.rx=-.1*draw+.16*throwIt;o.y=.07*draw;
        o.turn('spine_02','y',.45*draw-.3*throwIt);o.turn('arm_R_01','x',.5*draw-1.1*throwIt);
        o.turn('tail_02','z',.2*draw-.25*throwIt);o.turn('tail_03','z',.25*draw-.3*throwIt);
      },
      mark(k,e,t){ // blue petals of flame close over the one it burns
        const {p,col,size}=e,q=ease(t*3.2),fade=(1-t)**1.2;
        for(let i=0;i<5;i++)k.curve((at,v)=>{
          const b=i*TAU/5+e.seed+v*1.7+t*2.2,r=size*(.12+.4*sin(v*PI))*(1-.45*t);
          at.set(p.x+cos(b)*r,.08+1.15*size*v*q,p.z+sin(b)*r);
        },i%2?.1:.2,i%2?0xbcd2ff:col,fade*(i%2?.9:.75),9,i%2?0:6,t+i);
        k.gleam(p,.42,col,fade*.8);k.floor(p,.75*size*q,col,fade*.5,7,t);
        if(t<.5)k.lamp(p,col,.8*(1-2*t));
      }
    },
    cast:{
      recover:.6,
      pose(p,o){
        const rise=ease(p/.7)*(1-ease((p-.85)/.9)),part=swell(p,.55,1,1.15,1.95);
        o.y=.16*rise;o.rx=-.14*rise+.18*part;
        o.turn('arm_L_01','z',.75*rise);o.turn('arm_R_01','z',-.75*rise);o.turn('head','x',-.25*rise+.25*part);
      }
    },
    hit:{
      T:.5,give:1.35,life:.5,
      pose(t,o,h){ // the blow goes through it like wind through a flame
        const s=bump(t,.18)*h.power,w=sin(t*13)*(1-t)*ease(t*8)*h.power;
        o.rx=-.12*s;o.turn('spine_01','x',-.3*s);o.turn('spine_02','z',.3*w*h.side);o.turn('neck','x',-.25*s);
        o.turn('tail_01','z',-.25*w*h.side);o.turn('tail_03','x',.45*s);
      },
      draw(k,e,t){
        const {p,col}=e,a=(1-t)*.95;
        for(let i=0;i<3;i++)k.curve((at,v)=>{ // torn wisps, blown out behind it
          const r=(.15+.75*v)*ease(t*2.4),b=e.heading+(i-1)*.55+.5*sin(v*4+i+t*5)*v;
          at.set(p.x+cos(b)*r,p.y+.12+(i-1)*.12+.4*v*t+.09*sin(v*6-t*7),p.z+sin(b)*r);
        },.13,i%2?0xc4d8ff:col,a,8,i%2?0:6,t+i);
      }
    },
    death:{
      T:1.25,gate:.7,sink:.85,
      pose(q,o,F,t){
        const gasp=bump(t/.4,.5),drawn=ease((t-.18)/.62);
        o.y=.1*gasp;o.ry=F.side*9*drawn*drawn;o.scale=1-.84*drawn;
        o.turn('spine_01','x',-.35*gasp);o.turn('head','x',-.5*gasp);
        o.turn('arm_L_01','z',1.1*gasp+1.1*drawn);o.turn('arm_R_01','z',-1.1*gasp-1.1*drawn);
      },
      draw(k,e,t){ // everything it was winds down into the mouth of the lamp
        const s=t*1.25,{p,col,size}=e,a=ease(s*4)*(1-ease((s-.68)/.22)),pull=ease((s-.15)/.6);
        if(a>0)for(let i=0;i<5;i++)k.curve((at,v)=>{
          const b=i*TAU/5+v*4.2-s*9,r=size*(.05+.62*v*v*(1-.8*pull));
          at.set(p.x+cos(b)*r,.1+1.55*size*v*(1-.72*pull),p.z+sin(b)*r);
        },i%2?.08:.18,i%2?0xc4d8ff:0x4a78ff,a*(i%2?.9:.6),12,i%2?0:6,s+i);
        const glint=swell(s,.55,.76,.8,1.05);
        k.gleam(k.a.copy(p).setY(.16),.5*size,0xffd9a0,glint*1.2);k.floor(p,.5*size,col,a*.5,7,t);
      }
    }
  },

  // Algol, the ghoul: a crouched thing that rakes with both hands, and has to be dragged below by the claws.
  ghoul:{
    col:0xf0402c,
    strike:{
      recover:.42,life:.48,
      pose(p,o,a){
        const w=a.n%2?1:-1,coil=ease(p/.6)*(1-ease((p-.72)/.24)),rake=swell(p,.72,1,1.08,1.9);
        o.y=-.05*coil+.05*rake;o.rx=.14*coil-.06*rake;o.ry=w*(.5*coil-.42*rake);o.rz=w*.12*rake;
        o.turn('head','z',-w*.35*rake);o.turn('spine_02','y',w*(.3*coil-.35*rake));
      },
      mark(k,e,t){ // four claws, one pull, from the other side each time
        const {p,col,size}=e,w=e.blow%2?1:-1,cut=ease(t*5),fade=(1-t)**1.5;
        for(let i=0;i<4;i++){
          const off=(i-1.5)*.17*size,long=(i===0||i===3?.3:.42)*size;
          const path=(at,v)=>{const u=(2*v-1)*cut;at.copy(p).addScaledVector(k.right,w*(u*long*.75+off*.85)+.16*w*u*u).addScaledVector(k.up,-u*long+off*.6*w*w)};
          k.curve(path,.13,0x1a0406,fade*.8,7,8,0,k.smoke);
          k.curve(path,.1,i%3?col:0xff8a62,fade*1.35,7);
        }
        k.gleam(p,.4,col,fade*.5);k.sparks(p,t*.6,e.seed,col,.75,8,e.heading,.6);
      }
    },
    cast:{
      recover:.5,
      pose(p,o){ // it folds itself up behind its own hands, then opens as something else
        const hide=ease(p/.5)*(1-ease((p-.68)/.3)),out=swell(p,.68,1,1.15,1.95);
        o.y=-.1*hide+.06*out;o.rx=.3*hide-.12*out;o.ry=.6*hide;
        o.turn('head','x',.45*hide-.3*out);o.turn('spine_02','x',.3*hide-.2*out);
      }
    },
    hit:{
      T:.4,give:1.15,life:.75,
      pose(t,o,h){
        const s=bump(t,.18)*h.power;
        o.rx=-.16*s;o.ry=.3*s*h.side;o.rz=.1*s*h.side;
        o.turn('head','z',.5*s*h.side);o.turn('head','y',.4*s*h.side);o.turn('spine_02','x',-.2*s);
      },
      draw(k,e,t){ // rags off its red mantle
        shed(k,k.a.copy(e.p).setY(e.p.y+.12),t*.75,e.seed,0xa81e14,.1,7,1.2,1.5,e.heading,1.5,1-ease((t-.55)/.45));
      }
    },
    death:{
      T:1.35,gate:.5,sink:.86,
      pose(q,o,F,t){
        const arch=swell(t,0,.16,.2,.42),drop=ease((t-.24)/.3),claw=ease((t-.5)/.12),heave=claw*sin((t-.5)*15)*(1-ease((t-.8)/.2));
        o.y=.05*arch-.08*drop;o.rx=-.34*arch+.62*drop+.1*heave;o.rz=F.side*(.3*drop+.07*heave);o.ry=F.side*.3*drop;
        o.turn('spine_02','x',-.35*arch+.15*drop);o.turn('head','x',-.5*arch-.35*claw);
        o.turn('arm_L_01','x',-.7*arch-.7*claw-.35*heave);o.turn('arm_R_01','x',-.7*arch-.7*claw+.35*heave);
      },
      draw(k,e,t){ // two hands' worth of furrows, dragged in towards the mouth of the pit
        const s=t*1.35,{p,size}=e;
        shed(k,k.a.copy(p),s,e.seed,0xa81e14,.11,8,1.2,1.3,0,0,1-ease((s-.6)/.3));
        const pull=ease((s-.56)/.42),a=ease((s-.5)*9)*(1-ease((s-1.05)/.28));
        if(a<=0)return;
        const ahead=PI/2-(e.actor?.g.rotation.y||0); // under its own two hands
        for(let h=-1;h<=1;h+=2)for(let i=0;i<4;i++){
          const b=ahead+h*.42+(i-1.5)*.13,far=(.98-.05*abs(i-1.5))*size,near=far-(.08+.5*pull)*size,c=b+.1*h;
          k.a.set(p.x+cos(b)*far,.1,p.z+sin(b)*far);k.b.set(p.x+cos(c)*near,.1,p.z+sin(c)*near);
          k.dash(k.a,k.b,.06,e.col,a*1.2);
        }
      }
    }
  },

  // The scorpion-man at the sunrise gate: planted on its legs, the tail does the killing.
  girtablilu:{
    col:0xffb440,
    strike:{
      recover:.5,life:.5,
      pose(p,o){
        const cock=ease(p/.62)*(1-ease((p-.76)/.24)),stab=swell(p,.78,1,1.12,1.85);
        o.y=-.05*cock;o.rx=-.07*cock+.15*stab;
        o.turn('sting0','x',-.25*cock+.3*stab);o.turn('sting2','x',-.2*cock+.35*stab);o.turn('sting4','x',.45*stab);
        o.turn('claw0','y',-.35*cock+.25*stab);o.turn('claw1','y',.35*cock-.25*stab);o.turn('chest','x',.18*stab);
      },
      mark(k,e,t){ // the sting comes over the top; where it went in, venom wells
        const {p,col,size}=e,c=cos(e.heading),z=sin(e.heading),fade=(1-t)**1.7,head=ease(t*9);
        for(let i=0;i<2;i++)k.curve((at,v)=>{
          const u=1-v*head,b=u*1.9;
          at.set(p.x-c*(1-cos(b))*.62*size,p.y+sin(b)*.85*size,p.z-z*(1-cos(b))*.62*size);
        },i?.05:.24,i?k.pearl:col,fade*1.25,12);
        k.gleam(p,.26,k.pearl,(1-ease(t*3))*1.2);k.floor(p,.7*size*ease(t*3),col,fade*.8,7,t);
        for(let i=0;i<(k.lite?3:5);i++){
          const s=t*.6-i*.035;if(s<0)continue;
          const y=p.y-.02-3.2*s*s;if(y<.09)continue;
          k.gleam(k.a.copy(p).addScaledVector(k.right,(i-2)*.055).setY(y),.095,0xd8e04a,1-t);
        }
      }
    },
    cast:{ // the gate itself is drawn elsewhere; the keeper rears up in it
      recover:.7,
      pose(p,o){
        const rear=ease(p/.8)*(1-ease((p-1.1)/.85));
        o.rx=-.17*rear;o.y=.05*rear;o.turn('claw0','y',-.6*rear);o.turn('claw1','y',.6*rear);
        o.turn('chest','x',-.12*rear);o.turn('sting1','x',-.22*rear);o.turn('sting3','x',-.18*rear);
      }
    },
    hit:{
      T:.38,give:.5,life:.6,
      pose(t,o,h){ // it squats and shuts its pincers in front of it
        const s=bump(t)*h.power;
        o.y=-.07*s;o.rx=.05*s;o.turn('claw0','y',.4*s);o.turn('claw1','y',-.4*s);
        o.turn('sting2','z',.22*s*h.side);o.turn('chest','z',.1*s*h.side);o.turn('head','x',.2*s);
      },
      draw(k,e,t){
        shed(k,e.p,t*.6,e.seed,0x7a3d34,.085,7,1.5,4.2,e.heading,.7,1-ease((t-.7)/.3));k.sparks(e.p,t*.5,e.seed,e.col,.6,5);
      }
    },
    death:{
      T:1.4,gate:.78,sink:.92,
      pose(q,o,F,t){
        const rear=swell(t,0,.2,.24,.44),fall=ease((t-.28)/.2),curl=ease((t-.42)/.34);
        o.rx=-.3*rear+.12*fall;o.y=.05*rear-.17*fall;o.rz=F.side*.16*curl;
        o.turn('sting0','x',.25*rear-1.15*fall);o.turn('sting1','x',-.8*fall);o.turn('sting2','x',.2*rear-.5*fall);o.turn('sting3','x',-.2*fall);
        o.turn('chest','x',-.2*rear+.5*curl);o.turn('head','x',.35*curl);
        o.turn('claw0','y',-.5*rear+.4*curl);o.turn('claw1','y',.5*rear-.4*curl);
        o.turn('leg0_0','z',.4*curl);o.turn('leg1_0','z',-.4*curl);o.turn('leg4_0','z',.4*curl);o.turn('leg5_0','z',-.4*curl);
      },
      draw(k,e,t){ // the sun it kept goes down behind it, ray by ray; then the tail hits the floor
        const s=t*1.4,{p,col,size}=e,up=ease(s*5),set=ease((s-.12)/.62),a=up*(1-ease((s-.66)/.2));
        if(a>0){
          k.b.copy(p).addScaledVector(k.view,-.5*size).setY((.78-.7*set)*size);
          for(let i=0;i<(k.lite?7:11);i++){
            const b=PI*(i+.5)/(k.lite?7:11),r=(.42+(i%2?.3:.52)*(1-.5*set))*size;
            k.a.copy(k.b).addScaledVector(k.right,cos(b)*r);k.a.y+=sin(b)*r;
            k.c.copy(k.b).addScaledVector(k.right,cos(b)*.36*size);k.c.y+=sin(b)*.36*size;
            k.dash(k.a,k.c,.045,i%2?col:k.pearl,a*1.1);
          }
          k.curve((at,v)=>{at.copy(k.b).addScaledVector(k.right,cos(v*PI)*.33*size);at.y+=sin(v*PI)*.33*size},.06,col,a*1.2,14);
          k.gleam(k.b,.55*size,col,a*.7);
        }
        if(s>.44)k.haze(k.a.copy(p).setY(.08),clamp((s-.44)/.75),e.seed,.95*size,0x8b6a48,.7,6);
      }
    }
  },

  // The keeper of the Cedar Forest, and half a tree himself. He swings like timber and he is felled like it.
  humbaba:{
    col:0xb6d06a,
    strike:{
      recover:.55,life:.6,
      pose(p,o){
        const back=ease(p/.68)*(1-ease((p-.76)/.24)),swing=swell(p,.76,1,1.14,1.9);
        o.ry=-.38*back+.3*swing;o.rx=-.1*back+.17*swing;o.rz=.07*back-.08*swing;
        o.turn('spine_01','y',-.25*back+.3*swing);o.turn('head','x',.2*swing);
      },
      mark(k,e,t){ // one great bough through the air, bark and needles after it
        const {p,col,size}=e,h=e.heading,q=ease(t*4.5),fade=(1-t)**1.5;
        for(let i=0;i<3;i++)k.curve((at,v)=>{
          const b=h+PI-1.5+(2.7*v*q),r=(.62+.09*i)*size;
          at.set(p.x+cos(h)*.42*size+cos(b)*r,p.y+(.5-.62*v*q-i*.07)*size,p.z+sin(h)*.42*size+sin(b)*r);
        },i?.05+.03*i:.2,i?col:0x4a3018,fade*(i?.9:1.2),12,i?0:8,t,i?k.glow:k.smoke);
        shed(k,p,t*.6,e.seed,0x6b4827,.1,8,1.9,4.4,h,1.1,1-ease((t-.7)/.3));
        shed(k,p,t*.6,e.seed+31,0x5d7d34,.07,5,1.5,1.3,h,1,1-ease((t-.6)/.4));
        k.floor(p,.85*size*q,col,fade*.55,1);if(e.crit)return;
        k.gleam(p,.4,col,fade*.6);
      }
    },
    cast:{ // his leap and the grove he raises are already his own
      recover:.6,
      pose(p,o){
        const gather=ease(p/.5)*(1-ease((p-.7)/.3)),land=swell(p,.8,1,1.2,1.95);
        o.turn('arm_L_01','z',.5*gather);o.turn('arm_R_01','z',-.5*gather);o.turn('spine_02','x',-.22*gather+.32*land);o.turn('head','x',-.25*gather+.2*land);
      }
    },
    hit:{
      T:.46,give:.35,life:.6,
      pose(t,o,h){ // a trunk taking an axe: a shudder from the root up
        const s=bump(t,.16)*h.power,w=shiver(t,34)*h.power*ease(t*9);
        o.rz=.05*s*h.side+.022*w;o.rx=-.05*s;o.turn('spine_02','z',.1*s*h.side);o.turn('head','z',-.16*s*h.side+.08*w);
      },
      draw(k,e,t){
        shed(k,e.p,t*.6,e.seed,0x7a5230,.095,8,1.6,4.6,e.heading+PI,.8,1-ease((t-.7)/.3));
      }
    },
    death:{
      T:1.5,gate:.95,sink:1.08,
      pose(q,o,F,t){
        const creak=ease(t/.34),go=clamp((t-.3)/.4),fall=go*go*go,land=swell(t,.7,.75,.77,.9);
        o.rz=F.side*(.13*creak+1.24*fall);o.rx=-.06*creak-.12*fall;o.y=.09*fall+.05*land;o.x=F.side*.4*fall;
        o.turn('arm_L_01','z',.5*creak);o.turn('arm_R_01','z',-.5*creak);o.turn('head','x',-.2*creak+.25*land);
      },
      draw(k,e,t){ // the seven auras go out one by one; then the length of him hits the forest floor
        const s=t*1.5,{p,size}=e;
        for(let i=0;i<7;i++){
          const out=.1+i*.085,a=ease(s*9)*(1-ease((s-out)/.1));if(a<=0)continue;
          const b=PI*(i+.5)/7,r=.95*size;
          k.a.copy(p).addScaledVector(k.right,cos(b)*r*.8).addScaledVector(k.up,.25*size+sin(b)*r*.72);
          k.gleam(k.a,(.26+.3*(1-a))*size,i%2?0xffd487:e.col,a*1.3);
          k.gleam(k.a,.1*size,k.pearl,a);
        }
        const d=s-.68;if(d<0)return;
        k.haze(k.a.copy(p).setY(.08),clamp(d/.8),e.seed,1.2*size,0x6f6242,.8,9);
        shed(k,k.a.setY(.3),d,e.seed,0x5b3d22,.08,8,2,4.6,0,0,1-ease((d-.3)/.25));
        shed(k,k.a,d,e.seed+31,0x4d6b2c,.055,6,2,1.2,0,0,1-ease((d-.35)/.3));
        if(d<.5)k.cracks(p,d/.5,e.seed,.8*size,e.col,k.lite?3:4);
      }
    }
  },

  // An ifrit in fetters: a grudge with fire in it. Struck, he leans in. Dead, he is only ash that held a shape.
  ifrit:{
    col:0xff7a2a,
    strike:{
      recover:.45,life:.6,
      pose(p,o){
        const wind=ease(p/.65)*(1-ease((p-.74)/.26)),lash=swell(p,.74,1,1.1,1.9);
        o.ry=-.45*wind+.3*lash;o.rx=-.1*wind+.2*lash;o.z=.1*lash;
        o.turn('chest','y',-.3*wind+.3*lash);o.turn('head','x',-.15*wind+.2*lash);
      },
      mark(k,e,t){ // a burning lash laid across the body, and what it leaves on the floor
        const {p,col,size}=e,w=e.blow%2?1:-1,q=ease(t*5),fade=(1-t)**1.2;
        k.floor(p,.62*size,0x160a08,(1-t)*.85*q,8,e.seed,k.smoke);
        for(let i=0;i<3;i++)k.curve((at,v)=>{
          const u=(2*v-1)*q;
          at.copy(p).addScaledVector(k.right,w*u*.68*size).addScaledVector(k.up,(-.42*u+.2*(1-u*u)*(1+t)+.1*sin(v*9+t*6)*(i-1))*size);
        },i===1?.075:.3-.08*i,i===1?0xffe2a0:i?0xff4a12:col,fade*(i===1?1.3:1),11,i===1?0:6,t+i);
        for(let i=0;i<3;i++)tongue(k,p.x+(i-1)*.26*size,.08,p.z+.14*(i%2?1:-1)*size,(.3+.25*k.rand(e.seed+i))*size*(1-.6*t),.12,t*.6+i,i%2?0xff4a12:col,fade*q,6);
        k.gleam(p,.42,col,fade*.6);if(t<.4)k.lamp(p,col,1-2.5*t);
      }
    },
    cast:{
      recover:.6,
      pose(p,o){
        const breath=ease(p/.6)*(1-ease((p-.72)/.28)),roar=swell(p,.72,1,1.2,1.95);
        o.rx=-.17*breath+.2*roar;o.y=.03*breath;o.z=.12*roar;
        o.turn('chest','x',-.2*breath+.16*roar);o.turn('head','x',-.35*breath+.2*roar);
      }
    },
    hit:{
      T:.42,give:.65,life:.55,
      pose(t,o,h){ // rocked, then his head comes back lower than it was
        const s=bump(t,.13)*h.power,glare=swell(t,.22,.5,.6,1)*h.power;
        o.rx=-.1*s+.13*glare;o.ry=.16*s*h.side;o.turn('chest','z',.16*s*h.side);o.turn('head','x',-.25*s+.3*glare);o.z=.05*glare;
      },
      draw(k,e,t){
        const {p,col}=e;k.sparks(p,t*.6,e.seed,col,1.1,16,e.heading,.7);
        k.gleam(p,.4,0xff4a12,(1-t)**2);shed(k,p,t*.55,e.seed,0x1b1210,.09,5,1.3,2.4,e.heading,.8,1-ease((t-.6)/.4));
      }
    },
    death:{
      T:1.4,gate:.8,sink:.92,
      pose(q,o,F,t){
        const flare=swell(t,0,.18,.26,.44),knees=ease((t-.36)/.26),slump=ease((t-.58)/.24);
        o.rx=-.2*flare+.14*knees+.3*slump;o.y=.04*flare-.27*knees;o.rz=F.side*.1*slump;
        o.turn('chest','x',-.3*flare+.25*slump);o.turn('head','x',-.5*flare+.5*slump);
        o.turn('leg_L','x',-.25*knees);o.turn('leg_R','x',-.25*knees);o.turn('shin_L','x',1.5*knees);o.turn('shin_R','x',1.5*knees);
        o.turn('arm_L','z',.7*flare);o.turn('arm_R','z',-.7*flare);
      },
      draw(k,e,t){ // one last blaze right up through him, and the wind has the rest
        const s=t*1.4,{p,col,size}=e,blaze=ease(s*7)*(1-ease((s-.3)/.34));
        if(blaze>0){
          for(let i=0;i<6;i++){
            const b=i*TAU/6+e.seed,r=(i%2?.34:.2)*size;
            tongue(k,p.x+cos(b)*r,.08,p.z+sin(b)*r,(i%2?.8+.3*k.rand(e.seed+i):1.45+.4*k.rand(e.seed+i))*size*(.35+.65*blaze),(i%2?.17:.25)*size,s+i,i%2?0xff4a12:col,blaze,8);
          }
          k.lamp(p,col,1.2*blaze);k.floor(p,.8*size,col,blaze*.6,1);
        }
        const d=s-.36;if(d<0)return;
        k.haze(k.a.copy(p).setY(.35*size),clamp(d/.95),e.seed,.95*size,0x241b1a,.95,9);
        for(let i=0;i<(k.lite?6:12);i++){ // flakes going up, still lit at the edge
          const v=d-.3*k.rand(e.seed+i),b=i*2.4+v*2;if(v<0||v>.8)continue;
          k.a.set(p.x+cos(b)*(.2+.5*v)*size,(.25+.5*k.rand(i+e.seed+9)+1.1*v)*size,p.z+sin(b)*(.2+.5*v)*size);
          k.smoke.tile(k.a,k.right,k.up,.05,.05*abs(cos(v*11+i)),0x0d0a0a,1-v,8,i);
          if(i%2)k.gleam(k.a,.07,col,1-v*1.25);
        }
      }
    }
  },

  // The bull-man of the doorway. He hits with the horns, and goes down on one knee before he goes down.
  kusarikku:{
    col:0xffa860,
    strike:{
      recover:.5,life:.55,
      pose(p,o){
        const low=ease(p/.66)*(1-ease((p-.8)/.22)),hook=swell(p,.8,1.04,1.15,1.9);
        o.rx=.24*low-.14*hook;o.y=-.06*low+.05*hook;
        o.turn('spine_02','x',.18*low-.2*hook);o.turn('neck','x',.25*low-.25*hook);o.turn('head','x',.3*low-.4*hook);
      },
      mark(k,e,t){ // a pair of horns, open to the sky
        const {p,col,size}=e,q=ease(t*4.2),fade=(1-t)**1.5;
        for(let w=-1;w<=1;w+=2)for(let i=0;i<2;i++)k.curve((at,v)=>{
          const u=v*q,b=u*2.5;
          at.copy(p).addScaledVector(k.right,w*(.07+.44*sin(b))*size).addScaledVector(k.up,(-.24+.42*u+.52*u*u-.04*i)*size);
        },i?.045:.17,i?k.pearl:col,fade*1.2,11);
        k.gleam(k.a.copy(p).addScaledVector(k.up,-.2*size),.36,col,fade*.8);
        k.haze(k.a.copy(p).setY(.09),t,e.seed,.55,0x8d7358,.55,3);k.sparks(p,t*.6,e.seed,col,.8,8,e.heading,.5);
      }
    },
    cast:{
      recover:.55,
      pose(p,o){
        const paw=ease(p/.35)*(1-ease((p-.6)/.3)),ram=swell(p,.6,.95,1.1,1.9);
        o.rx=.1*paw+.2*ram;o.y=-.04*paw;o.turn('head','x',.2*paw+.3*ram);o.turn('head','z',.16*sin(p*16)*paw);
        o.turn('leg_R_01','x',.35*paw*sin(p*22));
      },
      draw(k,e,t){ // hooves: dust kicked back while he paws
        if(t>.75)return;
        k.haze(k.a.copy(e.p).setY(.09),t/.75,e.seed,.8*e.size,0x8d7358,.75,6);
      }
    },
    hit:{
      T:.42,give:.5,life:.5,
      pose(t,o,h){ // he tosses the blow off his horns
        const s=bump(t,.2)*h.power,shake=sin(t*24)*(1-t)*ease(t*6)*h.power;
        o.rx=-.08*s;o.y=-.03*s;o.turn('spine_02','y',.2*s*h.side);o.turn('head','z',.24*shake);o.turn('neck','y',.2*shake);
      },
      draw(k,e,t){ // hair off the shoulder and dust from under the hooves
        shed(k,e.p,t*.55,e.seed,0x4a2f1f,.075,7,1.3,2.2,e.heading,.8,1-ease((t-.6)/.4));
        k.haze(k.a.copy(e.p).setY(.08),t,e.seed,.5,0x8d7358,.45,3);
      }
    },
    death:{
      T:1.45,gate:.85,sink:1,
      pose(q,o,F,t){
        const one=ease(t/.22),two=ease((t-.3)/.2),over=ease((t-.6)/.26),L=F.side>0?one:two,R=F.side>0?two:one;
        o.y=-.13*one-.13*two+.1*over;o.rz=F.side*(.12*one-.12*two+.2*over);o.rx=.1*one+.08*two+.75*over;
        o.turn('leg_L_02','x',1.3*L);o.turn('leg_R_02','x',1.3*R);o.turn('leg_L_01','x',-.3*L);o.turn('leg_R_01','x',-.3*R);
        o.turn('head','x',.2*one-.35*two*(1-over)+.35*over);o.turn('spine_02','x',.15*two);
      },
      draw(k,e,t){ // the two posts of the door he kept come down on either side of him
        const s=t*1.45,{p,col,size}=e,a=ease(s*6)*(1-ease((s-.82)/.24)),go=clamp((s-.42)/.36),b=1.5*go*go;
        if(a>0)for(let w=-1;w<=1;w+=2){
          k.a.copy(p).addScaledVector(k.right,w*.6*size).setY(.08);
          k.c.copy(k.a).addScaledVector(k.right,w*sin(b)*1.05*size);k.c.y+=cos(b)*1.05*size;
          k.curve((at,v)=>{at.lerpVectors(k.a,k.c,v*1.35-.2)},.12,0x7a4f2a,a,5,8,0,k.smoke); // a post of bundled reed, and its finial
          for(let i=-1;i<=1;i+=2){
            k.b.copy(k.right).multiplyScalar(i*.075*cos(b)).addScaledVector(k.up,-i*w*.075*sin(b));
            k.a.add(k.b);k.c.add(k.b);k.dash(k.a,k.c,.045,col,a);k.a.sub(k.b);k.c.sub(k.b);
          }
          k.gleam(k.b.lerpVectors(k.a,k.c,.97),.2,col,a);
          if(s>.76)k.haze(k.c.setY(.08),clamp((s-.76)/.6),e.seed+w,.6*size,0x8d7358,.65,4);
        }
        if(s>.7)k.haze(k.a.copy(p).setY(.08),clamp((s-.7)/.7),e.seed,.8*size,0x8d7358,.7,5);
      }
    }
  },

  // The proudest of the jinn. He does not lunge: the sea does it for him. And he goes out with the tide, head up.
  marid:{
    col:0x7fe3f2,
    strike:{
      recover:.6,life:.7,
      pose(p,o){
        const swellUp=ease(p/.7)*(1-ease((p-.85)/.4)),sweep=swell(p,.7,1,1.15,1.95);
        o.y=.1*swellUp;o.rx=-.1*swellUp+.08*sweep;o.ry=-.16*swellUp+.12*sweep;
        o.turn('arm_R_01','x',-.95*sweep);o.turn('spine_02','y',-.2*swellUp+.2*sweep);o.turn('head','x',-.14*swellUp);
      },
      mark(k,e,t){ // a breaker stands up behind the foe's guard and comes down on it
        const {p,col,size}=e,c=cos(e.heading),z=sin(e.heading),up=ease(t*4),down=ease((t-.32)/.4),a=ease(t*8)*(1-ease((t-.5)/.5));
        for(let i=0;i<2;i++)k.curve((at,v)=>{
          const u=2*v-1,arc=1-u*u,push=(-.34+.5*down+i*.12-.3*u*u)*size;
          at.set(p.x+c*push-z*u*.78*size,.16+(.72*up*(1-.8*down)*(.3+.7*arc)-i*.1)*size,p.z+z*push+c*u*.78*size);
        },(.42-.12*i)*size,i?col:0x2f86ad,a*(i?1:.9),12,5,t+i*.4,i?k.glow:k.smoke);
        k.curve((at,v)=>{const u=2*v-1,push=(-.2+.6*down-.3*u*u)*size;at.set(p.x+c*push-z*u*.7*size,.2+.98*up*(1-.85*down)*(1-.6*u*u)*size,p.z+z*push+c*u*.7*size)},.07,0xe8ffff,a*1.1,12);
        const s=t*.7-.24;if(s>0)k.sparks(k.a.copy(p).setY(.14),s,e.seed,0xd6fbff,1.25,14);
        k.floor(p,(.3+.75*down)*size,col,down*(1-t)*1.1,7,t);
      }
    },
    cast:{
      recover:.7,
      pose(p,o){ // both arms lift the sea, and let it go
        const lift=ease(p/.75)*(1-ease((p-.85)/.35)),go=swell(p,.82,1.02,1.2,1.95);
        o.y=.13*lift;o.rx=-.12*lift+.15*go;
        o.turn('arm_L_01','x',-1.1*lift-.5*go);o.turn('arm_R_01','x',-1.1*lift-.5*go);o.turn('head','x',-.22*lift+.14*go);
      }
    },
    hit:{
      T:.55,give:.55,life:.6,
      pose(t,o,h){ // a swell passes through him; the chin stays up
        const s=bump(t,.25)*h.power,r=sin(t*10)*(1-t)*ease(t*6)*h.power;
        o.rz=.07*r*h.side;o.turn('spine_01','z',.14*r*h.side);o.turn('tail_02','z',-.2*r*h.side);o.turn('head','x',-.16*s);
      },
      draw(k,e,t){ // struck water: a crown of drops off the chest, a ring at the foot
        const {p,col}=e,s=t*.6;
        for(let i=0;i<(k.lite?6:11);i++){
          const j=e.seed+i*5.3,b=e.heading+PI+(k.rand(j)-.5)*2.4,v=(.6+1.1*k.rand(j+1)),y=p.y+(1.1+1.5*k.rand(j+2))*s-4.9*s*s;if(y<.08)continue;
          k.a.set(p.x+cos(b)*v*s,y,p.z+sin(b)*v*s);
          k.b.set(p.x+cos(b)*v*(s+.035),p.y+(1.1+1.5*k.rand(j+2))*(s+.035)-4.9*(s+.035)**2,p.z+sin(b)*v*(s+.035));
          k.dash(k.a,k.b,.055,i%3?col:0xeaffff,1.3*(1-t*.5));
        }
        k.floor(p,(.25+.55*ease(t*1.4))*(e.size||1),col,(1-t)*.7,7,t);
      }
    },
    death:{
      T:1.45,gate:.9,sink:1,drop:1.4,
      pose(q,o,F,t){
        const stand=ease(t/.2)*(1-ease((t-.26)/.2)),ebb=ease((t-.24)/.62);
        o.y=.09*stand-.72*ebb;o.ry=F.side*.7*ebb;o.rz=F.side*.05*sin(t*9)*ebb*(1-ebb)*4;
        o.turn('head','x',-.25*stand-.3*ebb);o.turn('arm_L_01','z',.35*stand+.8*ebb);o.turn('arm_R_01','z',-.35*stand-.8*ebb);
        o.turn('spine_02','x',-.12*ebb);
      },
      draw(k,e,t){ // the wave he stood on falls in a ring about him and runs away over the tiles
        const s=t*1.45,{p,col,size}=e,run=ease((s-.16)/.75),a=ease((s-.1)*6)*(1-ease((s-.72)/.36));if(a<=0)return;
        k.floor(p,(.4+.95*run)*size,0x0d4860,a*.92,8,t,k.smoke);
        for(let i=0;i<2;i++)k.curve((at,v)=>{
          const b=v*TAU+e.seed+i,r=(.34+.85*run-i*.2)*size;
          at.set(p.x+cos(b)*r,.1+(.42*(1-run)+.07*sin(b*5+s*8))*size,p.z+sin(b)*r);
        },(.34*(1-.65*run)+.05)*size,i?col:0x4fb9cf,a*(i?.9:1),18,5,s+i*.5);
        k.floor(p,(.45+.95*run)*size,col,a*.85,7,t);
        const d=s-.3;if(d>0&&d<.8)k.sparks(k.a.copy(p).setY(.2),d,e.seed,0xd6fbff,1.35,16);
      }
    }
  },

  // Half a person: one leg, one arm, never quite in balance. Its blow lands once here and once, a breath later, over there.
  nasnas:{
    col:0xb9a2ff,
    strike:{
      recover:.42,life:.55,
      pose(p,o){
        const crouch=ease(p/.3)*(1-ease((p-.36)/.2)),hop=swell(p,.4,.72,.76,1.02),slap=swell(p,.76,1,1.1,1.9);
        o.y=-.07*crouch+.24*hop;o.rz=.12*crouch-.16*slap;o.ry=-.5*hop+.35*slap;o.rx=.12*crouch+.12*slap;
        o.turn('reach0','x',.5*hop-.6*slap);o.turn('hop1','x',.7*hop);
      },
      mark(k,e,t){ // half a moon, then the half that was missing
        const {p,col,size}=e,w=e.blow%2?1:-1;
        for(let h=0;h<2;h++){
          const s=clamp((t-h*.2)/(1-h*.2)),fade=(1-s)**1.6*ease(s*12);if(t<h*.2||fade<=0)continue;
          const side=h?-w:w,q=ease(s*5),gap=(.05+.16*s*s)*side*size;
          for(let i=0;i<2;i++)k.curve((at,v)=>{
            const b=PI*v*q,r=(i?.45:.48)*size;
            at.copy(p).addScaledVector(k.right,gap+side*sin(b)*r).addScaledVector(k.up,cos(b)*r);
          },i?.04:h?.2:.14,i?k.pearl:h?0x7d4dff:0xffe0a8,fade*(h?1:1.2),11);
        }
        k.gleam(p,.3,col,(1-t)**2*.8);
      }
    },
    cast:{
      recover:.7,
      pose(p,o){ // it shudders down its cut side as the other half pulls loose
        const pull=ease(p/.8)*(1-ease((p-1)/.7));
        o.rz=-.26*pull;o.x=-.1*pull;o.y=.05*pull;o.ry=.05*sin(p*30)*pull;o.turn('chest','z',.2*pull);o.turn('head','z',.28*pull);o.turn('reach0','z',.4*pull);
      }
    },
    hit:{
      T:.55,give:1.4,life:.6,
      pose(t,o,h){ // knocked round on its one foot, hopping to keep it
        const s=bump(t,.2)*h.power,w=sin(t*12)*(1-t)*ease(t*6)*h.power;
        o.ry=.8*s*h.side;o.rz=.2*w*h.side;o.y=.14*abs(sin(t*PI*2))*(1-t)*h.power;
        o.turn('reach0','z',.6*w);o.turn('head','z',-.25*w*h.side);o.turn('veil1','x',.4*s);
      },
      draw(k,e,t){
        shed(k,e.p,t*.6,e.seed,0x3b2f7a,.095,5,1.3,1.4,e.heading,1,1-ease((t-.5)/.5));
        k.haze(k.a.copy(e.p).setY(.08),t,e.seed,.45,0x8d7358,.5,3);
      }
    },
    death:{
      T:1.3,gate:.72,sink:.88,
      pose(q,o,F,t){
        const one=bump(t/.26,.5),two=bump((t-.2)/.26,.5)*(t>.2?1:0),over=clamp((t-.42)/.3),fall=over*over;
        o.rz=F.side*(.26*one-.36*two+1.3*fall);o.y=.05*one+.07*two+.06*fall;
        o.turn('reach0','z',F.side*(-.9*one+1.1*two));o.turn('reach0','x',-.8*fall);o.turn('hop1','x',.5*two+.9*fall);o.turn('head','z',F.side*(-.3*one+.4*two-.2*fall));
      },
      draw(k,e,t){ // its other half, all this time a shadow, stands a moment longer and then goes too
        const s=t*1.3,{p,col,size}=e,a=ease((s-.3)/.2)*(1-ease((s-.72)/.38)),up=ease((s-.4)/.8);
        if(a>0){
          const g=e.actor,ry=g?.g.rotation.y||0,way=(g?.fall?.side||-1)*(cos(ry)*k.right.x-sin(ry)*k.right.z)>0?-1:1; // the side it is falling to
          for(let h=0;h<2;h++){ // the gold half tips over with the body, the violet one drifts up and away
            const lean=h?.12*up:1.3*up*up,w=h?-way:way,cx=w*(.03+.24*up)*size,cy=(h?.7+.45*up:.7-.5*up)*size;
            for(let i=0;i<3;i++)k.curve((at,v)=>{
              const b=i<2?PI*v:0,x=i<2?w*sin(b):0,y=i<2?cos(b):1-2*v,c=cos(lean),z=sin(lean)*w,r=(i?.5:.46)*size;
              at.copy(p).addScaledVector(k.right,cx+(x*c+y*z)*r);at.y=cy+(y*c-x*z)*r;
            },i?.06:.16,i===2?k.pearl:h?0x8a5cff:0xffd694,a*(i?1.1:.75),i===2?5:10);
          }
        }
        const d=s-.7;if(d>0)k.haze(k.a.copy(p).setY(.08),clamp(d/.55),e.seed,.7*size,0x8d7358,.7,5);
      }
    }
  },

  // The White Div of Mazandaran. The club comes down and takes the light with it.
  whitediv:{
    col:0xb58cff,
    strike:{
      recover:.6,life:.65,
      lands:{attack:.48,attack2:.5,attack3:.5,attack4:.52}, // when the club comes down in each clip
      pose(p,o){
        const heave=ease(p/.7)*(1-ease((p-.8)/.2)),smash=swell(p,.8,1,1.1,1.75);
        o.rx=-.15*heave+.2*smash;o.y=.06*heave-.03*smash;
        o.turn('spine_02','x',-.12*heave+.2*smash);o.turn('head','x',.15*smash);
      },
      mark(k,e,t){ // a hole in the light, a pale rim thrown wide, broken floor
        const {p,col,size}=e,q=ease(t*4.5),fade=(1-t)**1.3;
        k.floor(p,.95*size*q,0x05030d,fade*1,8,e.seed,k.smoke);
        k.floor(p,(.45+.85*ease(t*2))*size,0xe9ddff,fade*1.1,7,t);k.gleam(p,.55,col,(1-ease(t*3))*1.1);
        if(!e.crit)k.cracks(p,t,e.seed,.85*size,col,k.lite?3:4);
        shed(k,k.a.copy(p).setY(.12),t*.65,e.seed,0x2f2a3d,.08,8,2,4.7,0,0,1-ease((t-.7)/.3));
        k.haze(k.a.copy(p).setY(.1),t,e.seed,.75*size,0x120c22,.85,5);
      }
    },
    cast:{
      recover:.7,
      pose(p,o){
        const heave=ease(p/.7)*(1-ease((p-.82)/.18)),down=swell(p,.82,1,1.25,1.95);
        o.rx=-.13*heave+.14*down;o.turn('spine_02','x',-.14*heave+.12*down);o.turn('arm_L_01','z',.5*heave);o.turn('head','x',-.25*heave+.2*down);
      }
    },
    hit:{
      T:.44,give:.35,life:.75,
      pose(t,o,h){ // the mane shakes; the mountain does not
        const s=bump(t,.2)*h.power,m=sin(t*20)*(1-t)*ease(t*6)*h.power;
        o.rz=.04*s*h.side;o.rx=-.04*s;o.turn('head','y',.26*m);o.turn('head','x',-.18*s);o.turn('spine_02','y',.1*s*h.side);
      },
      draw(k,e,t){ // tufts of white hair, slow to come down
        shed(k,k.a.copy(e.p).setY(e.p.y+.2),t*.75,e.seed,0xe4e0f0,.1,9,1.3,1.1,e.heading,.9,1-ease((t-.6)/.4));
      }
    },
    death:{
      T:1.5,gate:.95,sink:1.08,
      pose(q,o,F,t){ // his own clip brings him to his knees; this lets the weight go out of him
        const reel=bump(t/.34,.4),bow=ease((t-.62)/.3);
        const knees=ease((t-.46)/.3);
        o.rx=-.12*reel+.24*bow;o.y=-.24*knees;o.rz=F.side*(.07*reel+.12*bow);
        o.turn('leg_L_02','x',1.3*knees);o.turn('leg_R_02','x',1.3*knees);o.turn('leg_L_01','x',-.3*knees);o.turn('leg_R_01','x',-.3*knees);o.turn('head','x',-.4*reel+.4*bow);o.turn('head','z',F.side*.2*bow);
        o.turn('arm_L_01','z',.45*reel);
      },
      draw(k,e,t){ // the darkness he kept over the king's eyes leaves him, and the light comes back behind it
        const s=t*1.5,{p,size}=e,a=ease(s*4)*(1-ease((s-.85)/.4));
        for(let i=0;i<3;i++){const d=clamp((s-i*.13)/.95);if(d>0&&d<1)k.haze(k.a.copy(p).setY((.55+.2*i)*size),d,e.seed+i*40,(.8+.2*i)*size,i?0x0c0619:0x1d1038,1.1,6)}
        k.floor(p,.9*size,0x05030d,a*.85,8,e.seed,k.smoke);
        const dawn=swell(s,.5,.86,.92,1.3);
        k.gleam(k.a.copy(p).setY(.4*size),1.1*size,0xf3ecff,dawn*.6);k.floor(p,1.25*size*ease((s-.45)/.6),0xe9ddff,dawn,7,t);
        if(s>.62)k.haze(k.a.copy(p).setY(.08),clamp((s-.62)/.8),e.seed,.95*size,0x5a5470,.32,4);
      }
    }
  },

  // The serpent king. He hardly stoops to strike; they do it, one from each shoulder. The chains of Damavand come for him.
  zahhak:{
    col:0x9be05a,
    strike:{
      recover:.55,life:.55,
      pose(p,o){
        const rear=ease(p/.68)*(1-ease((p-.78)/.22)),bite=swell(p,.78,1,1.08,1.7);
        o.rx=-.07*rear+.09*bite;o.turn('head','x',-.12*rear+.08*bite);
        for(let i=0;i<2;i++){
          const w=i?-1:1;
          o.turn(i?'snake1_1':'snake0_1','x',-.4*rear+.55*bite);o.turn(i?'snake1_2':'snake0_2','x',-.3*rear+.5*bite);o.turn(i?'snake1_3':'snake0_3','z',w*(.3*rear-.15*bite));
        }
      },
      mark(k,e,t){ // two bodies whip in from either side and close on one point
        const {p,col,size}=e,c=cos(e.heading),z=sin(e.heading),q=ease(t*6),fade=(1-t)**1.4;
        for(let w=-1;w<=1;w+=2){
          const path=(at,v)=>{
            const u=1-v*q,s=w*(.62*u+.24*sin(u*7)*u)*size;
            at.set(p.x-c*u*.5*size-z*s,p.y+(.55*u*u+w*.05)*size,p.z-z*u*.5*size+c*s);
          };
          k.curve(path,.2,0x22361a,fade*1.2,11,8,0,k.smoke);k.curve(path,.09,col,fade,11);
          for(let i=-1;i<=1;i+=2)k.gleam(k.a.copy(p).addScaledVector(k.right,w*.13+i*.05).addScaledVector(k.up,w*.06),.15,0xf2ffc8,q*fade*1.4);
        }
        k.gleam(p,.38,col,fade*.6);k.haze(p,t,e.seed,.4,0x35521c,.5,3);
      }
    },
    cast:{
      recover:.7,after:.35,
      pose(p,o){
        const rear=ease(p/.72)*(1-ease((p-.8)/.2)),loose=swell(p,.8,1,1.2,1.9);
        o.rx=-.1*rear+.1*loose;o.turn('chest','x',-.1*rear+.1*loose);
        o.turn('snake0_1','x',-.45*rear+.6*loose);o.turn('snake1_1','x',-.45*rear+.6*loose);
        o.turn('snake0_2','z',.35*rear);o.turn('snake1_2','z',-.35*rear);
        o.turn('arm0_0','z',.3*rear);o.turn('arm1_0','z',-.3*rear);
      },
      draw(k,e,t){ // shadows of the serpents leave his shoulders and arrive with the bite
        const life=Math.max(.3,e.contact+.35),s=t*life,go=ease((s-.12)/Math.max(.1,e.contact-.12)),a=ease((s-.1)*9)*(1-ease((s-e.contact-.05)/.28));if(a<=0)return;
        const {p,to,col,size}=e,tail=ease((s-e.contact+.12)/.35),n=k.c.subVectors(to,p).setY(0).normalize(),x=n.x,z=n.z;
        for(let w=-1;w<=1;w+=2){
          const path=(at,v)=>{
            const u=go*(tail+(1-tail)*v),b=w*(.24*(1-u)+.2*sin(u*7-s*8)*sin(u*PI))*size;
            at.lerpVectors(p,to,u);at.x-=z*b;at.z+=x*b;at.y+=(.3*(1-u)+.16*sin(u*PI)+.05*sin(u*9-s*9))*size;
          };
          k.curve(path,.13,0x2c4420,a*1.2,20,8,0,k.smoke);k.curve(path,.06,col,a*.8,20);
          path(k.a,1);k.gleam(k.a,.2,0xe6ffb0,a*.8);
        }
        k.floor(p,.8*size,col,a*.55,7,t);
      }
    },
    hit:{
      T:.46,give:.5,life:.6,
      pose(t,o,h){ // the king is still; the snakes are not
        const s=bump(t)*h.power,w=sin(t*22)*(1-t)*ease(t*6)*h.power;
        o.rx=-.06*s;o.ry=.08*s*h.side;o.turn('head','x',.12*s);
        o.turn('snake0_1','x',.45*s);o.turn('snake1_1','x',.45*s);o.turn('snake0_2','z',.4*w);o.turn('snake1_2','z',-.4*w);
      },
      draw(k,e,t){ // black scales and a hiss of venom
        shed(k,e.p,t*.6,e.seed,0x33481f,.075,8,1.4,3.4,e.heading,.8,1-ease((t-.65)/.35));k.haze(e.p,t,e.seed,.4,0x4d6e2a,.55,3);
      }
    },
    death:{
      T:1.5,gate:.9,sink:1.02,drop:2.1,
      pose(q,o,F,t){
        const jerk=bump((t-.2)/.3,.25)*(t>.2?1:0),down=ease((t-.42)/.34),w=sin(t*19)*(1-ease((t-.35)/.4))*ease(t*8),limp=ease((t-.6)/.25);
        o.rx=-.14*ease(t/.2)*(1-down)+.1*jerk+.24*down;o.y=-.3*down;o.rz=F.side*(.12*jerk+.08*down);
        o.turn('head','x',-.35*ease(t/.2)*(1-limp)+.45*limp);
        o.turn('arm0_0','z',.75*ease((t-.2)/.15));o.turn('arm1_0','z',-.75*ease((t-.2)/.15));
        o.turn('snake0_1','z',.5*w);o.turn('snake1_1','z',-.5*w);o.turn('snake0_2','x',.7*limp-.3*w);o.turn('snake1_2','x',.7*limp+.3*w);o.turn('snake0_1','x',.7*limp);o.turn('snake1_1','x',.7*limp);
      },
      draw(k,e,t){ // six chains out of the floor: they take hold, draw tight, and go down with him
        const s=t*1.5,{p,size}=e,reach=ease(s/.24),tight=ease((s-.18)/.12),a=ease(s*9)*(1-ease((s-1.12)/.3)),n=k.lite?4:5;
        for(let i=0;i<n;i++){
          const b=i*TAU/n+.4+e.seed,r=.88*size*(1-.35*ease((s-.8)/.4)),h=(.42+.14*(i%3))*size*(1-.55*ease((s-.42)/.34));
          const x=p.x+cos(b)*r,z=p.z+sin(b)*r;
          chain(k,x,z,p,h,reach,.3*(1-tight),a,k.lite?7:10);
          k.gleam(k.a.set(x,.1,z),.17,0xff7a2a,a);
        }
        if(s>.62)k.haze(k.a.copy(p).setY(.08),clamp((s-.62)/.8),e.seed,.9*size,0x4a3a34,.7,5);
      }
    }
  }
};
