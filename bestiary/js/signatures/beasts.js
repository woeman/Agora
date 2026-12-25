// Beasts, serpents and the great dragons. See ../signatures.js for how an entry works.
import {Vector3} from 'three';
import {clamp,ease,bump,swell,shiver} from './moves.js';

const {sin,cos,PI}=Math,A=new Vector3(),B=new Vector3(),W=new Vector3();
const between=(t,a,b)=>clamp((t-a)/(b-a));
// Seconds into a death. The last kill of a fight plays slowly, so this follows the body's own clock, not the mark's.
const into=(e,t,T)=>e.actor?.fall?.t??t*T;
// The head as it is this frame, or a stand-in above the body before the model has one.
const skull=(e,out)=>e.actor?.headB?e.actor.headB.getWorldPosition(out):out.copy(e.p).setY(e.p.y+.3);
// A point beside `p` on the plane that faces the camera.
const on=(k,out,p,x,y)=>out.copy(p).addScaledVector(k.right,x).addScaledVector(k.up,y);
// Marks are drawn a little towards the camera, so that a large attacker does not stand in front of its own.
const N=new Vector3(),near=(k,p)=>N.copy(p).addScaledVector(k.view,.42);
// The big ones are drawn at very different scales; what they do to the floor stays within reach of their own square.
const girth=e=>Math.min(1.1,Math.max(.85,e.size));
// The joints of one row bent together, as a serpent bends.
const bend=(o,names,axis,angle)=>{if(angle)for(let i=0;i<names.length;i++)o.turn(names[i],axis,angle)};
const NAPE=['spine8','spine7','spine6','spine5','spine4'],THROAT=['spine3','spine2','spine1'];
const WINDING=['spine24','spine21','spine18','spine15','spine12','spine9','spine6','spine3'];
const NECK=['neck0','neck1','neck2','neck3'],CREST=['neck4','neck5','neck6'];
const SPAR=['wake6','wake4','wake2','wake0'],MAST=['wake12','wake9','wake6','wake3'];
const SCRUFF=['neck_01','neck_02','neck_03','neck_04'],TAIL=['tail_01','tail_02','tail_03','tail_04','tail_05','tail_06'];
const STING=[...TAIL,'tail_07','tail_08','tail_09'];
const ARMS=[1,2,3,4,5,6,7,8].map(n=>`tentacle_${n}_02`);
// Solid pieces thrown from `p`, which fall, land and lie there: coins, quills, glazed brick. `s` is seconds since they left.
function shed(k,p,s,seed,n,power,len,width,a,b,fade,layer){
  if(k.lite)n=Math.ceil(n*.55);
  for(let i=0;i<n;i++){
    const j=seed+i*7.7,u=k.rand(j)*2*PI,v=(.35+k.rand(j+1))*power,rise=(.7+1.5*k.rand(j+2))*power;
    const y=p.y+rise*s-4.9*s*s,down=y<.09,f=down?(rise+Math.sqrt(rise*rise+19.6*Math.max(0,p.y-.09)))/9.8:s;
    A.set(p.x+cos(u)*v*f,Math.max(.09,y),p.z+sin(u)*v*f);
    const turn=j+f*(5+9*k.rand(j+3));
    B.set(cos(turn)*len,down?0:sin(turn)*len,sin(turn*.7)*len).add(A);
    W.subVectors(B,A).cross(down?k.Y:k.view).normalize().multiplyScalar(width);
    layer.strip(A,W,B,W,i%3?a:b,fade,fade,9,0,0,0); // brush 9 with no length along it is a plain solid slab
  }
}
const coins=(k,p,s,seed,n,power,fade)=>{
  shed(k,p,s,seed,n,power,.055,.027,0xffb52e,0xffe08a,fade,k.smoke);
  for(let i=0;i<n;i+=4){ // a few of them catch the light
    const j=seed+i*7.7,u=k.rand(j)*2*PI,v=(.35+k.rand(j+1))*power,rise=(.7+1.5*k.rand(j+2))*power;
    A.set(p.x+cos(u)*v*s,Math.max(.1,p.y+rise*s-4.9*s*s),p.z+sin(u)*v*s);
    if(A.y>.1)k.gleam(A,.16,0xffd06a,fade*(.6+.6*sin(s*30+i)));
  }
};

export const beasts={
  // A war rhinoceros: head down, then the whole neck heaves the horn up through its foe. Nothing much moves it, and when
  // it goes it goes like a wall: knees, a breath, then over on its side in a cloud of steppe dust.
  karkadann:{
    col:0xf4c278,
    strike:{
      recover:.5,life:.55,
      pose(p,o){
        const dip=ease(p/.7)*(1-ease((p-.8)/.3)),toss=ease((p-.8)/.25)*(1-ease((p-1.15)/.8));
        o.rx=.16*dip-.2*toss;o.y=.05*toss;
        o.turn('neck_01','x',.3*dip-.42*toss);o.turn('head','x',.22*dip-.34*toss);
      },
      mark(k,e,t){ // the horn's path, straight up out of the ground
        const {p,col,size}=e,q=ease(t*4),fade=(1-t)**1.6;
        for(let i=0;i<3;i++)k.curve((at,v)=>{ // three strokes, bowed away from the beast like the horn itself
          at.set(p.x+Math.cos(e.heading)*(.34*v*v-.2+i*.05)*size,.1+(1.25-i*.22)*size*v*q,p.z+Math.sin(e.heading)*(.34*v*v-.2+i*.05)*size);
        },i?.05:.11,i?col:k.pearl,fade*(i?.6:1.1),12);
        k.gleam(p,.5,col,fade*.7);k.haze(k.c.copy(p).setY(.1),t,e.seed,.55,0x8a7358,.5,4);
        k.sparks(p,t*.8,e.seed,col,.9,12);
      }
    },
    hit:{
      T:.36,give:.35,
      pose(t,o,h){const s=bump(t)*h.power;o.rz=.05*s*h.side;o.turn('head','z',.2*s*h.side);o.turn('neck_01','y',.16*s*h.side)}
    },
    death:{
      T:1.35,gate:.7,sink:.85,
      pose(q,o,F,t){
        const knees=ease(t/.28),over=ease((t-.34)/.3);
        o.y=-.13*knees+.36*over;o.rx=.24*knees*(1-over);o.rz=1.25*over*F.side;
        o.turn('front_leg_L_01','x',-.8*knees);o.turn('front_leg_R_01','x',-.8*knees);
        o.turn('neck_01','x',.35*knees);o.turn('head','x',.2*knees);
      },
      draw(k,e,t){
        const s=t*1.35-.5;if(s<0)return; // when its flank hits the floor
        k.haze(k.a.copy(e.p).setY(.08),clamp(s/.8),e.seed,1.05*e.size,0x9a8060,.75,10);
        k.cracks(k.a.setY(.08),clamp(s/.8),e.seed,.75*e.size,e.col,5);
      }
    }
  },
  // The serpent who swallows the sun each night. He bites like an eclipse, and when he is killed the sun gets out again.
  apep:{
    col:0xffa24a,
    strike:{
      recover:.55,life:.6,
      pose(p,o){
        const cock=ease(p/.6)*(1-ease((p-.7)/.3)),lash=ease((p-.7)/.3)*(1-ease((p-1.1)/.9));
        bend(o,NAPE,'x',-.1*cock+.03*lash);bend(o,THROAT,'x',-.1*cock+.02*lash);
        o.turn('spine9','y',.22*cock-.16*lash);o.turn('head','x',.25*cock-.14*lash);o.z=.14*lash;
      },
      mark(k,e,t){ // a small eclipse: black sun, burning rim, and the bite taken out of it
        const col=e.col,p=near(k,e.p),open=ease(t*6),fade=1-ease((t-.45)/.55),r=.22*open;
        k.smoke.tile(p,k.right,k.up,r*1.4,r*1.4,0x07040c,fade,8);k.floor(p,.7*open,col,.6*fade,1);
        for(let i=0;i<2;i++)k.curve((at,v)=>{const a=e.seed+i*2.9+v*(4.9-2*t);on(k,at,p,cos(a)*r*(1.02+i*.1),sin(a)*r*(1.02+i*.1))},i?.03:.075,i?col:k.pearl,1.3*fade,i?12:18);
        k.sparks(p,t*.7,e.seed,col,.75,8);
      }
    },
    cast:{pose(p,o){const up=ease(p/.8)*(1-ease((p-1.15)/.8));bend(o,NAPE,'x',-.07*up);o.turn('head','x',-.12*up)}},
    hit:{
      T:.5,give:.6,
      pose(t,o,h){ // the blow runs back along the coils
        const s=h.power*h.side;
        o.turn('head','y',.3*s*bump(t,.15));o.turn('spine2','y',.2*s*bump(t,.25));
        o.turn('spine6','y',-.16*s*bump(t,.4));o.turn('spine12','y',.09*s*bump(t,.55));
      },
      draw(k,e,t){const f=1-ease(t);shed(k,e.p,t*.55,e.seed,8,1.1,.1,.034,0x8a4426,0xd99a48,f,k.smoke);k.sparks(e.p,t*.5,e.seed,e.col,.55,5)}
    },
    death:{
      T:1.5,gate:.86,sink:1.02,life:2.1,
      pose(q,o,F,t){
        const rear=ease(t/.36)*(1-ease((t-.68)/.26)),down=ease((t-.68)/.26),gag=shiver(between(t,.12,.7),22)*ease(t/.1);
        bend(o,NAPE,'x',-.17*rear+.07*down);bend(o,THROAT,'x',-.17*rear+.05*down);
        o.turn('head','x',-.2*rear+.15*down);o.turn('jaw','x',.45*rear);
        o.turn('spine5','y',.14*gag);o.turn('spine2','y',-.2*gag);o.turn('spine4','z',.5*down*F.side);
        o.y=.05*rear;
      },
      draw(k,e,t){
        const s=into(e,t,1.5);
        const out=ease((s-.26)/.3),rise=ease((s-.42)/.8),fade=1-ease((s-1.12)/.36);
        if(out<=0||fade<=0)return;
        skull(e,k.a);if(s<.62)e.top=k.a.y; // as high as he held it
        k.b.copy(e.p).setY(Math.max(1.95,(e.top||0)+.4));
        if(s>.5){k.a.lerp(e.p,ease((s-.5)/.3));k.a.y=Math.max(.5,e.top||0)}
        k.c.copy(k.a).lerp(k.b,rise);
        const r=.26*out*(.8+.35*rise)*girth(e);
        k.curve((at,v)=>at.copy(e.p).lerp(k.c,.25+.75*v),.14*out*rise,e.col,.4*fade,6);
        k.gleam(k.c,r*3.2,e.col,.7*fade*out);k.gleam(k.c,r*1.5,0xffe2a0,1.2*fade*out);
        k.curve((at,v)=>on(k,at,k.c,cos(v*6.6)*r,sin(v*6.6)*r),.05,k.pearl,1.2*fade*out,22);
        for(let i=0;i<14;i++){ // rays, turning slowly
          const a=i*PI/7+s*.5,far=r*(1.35+(i%2?.35:.8)*rise);
          k.dash(on(k,k.d,k.c,cos(a)*r*1.18,sin(a)*r*1.18),on(k,k.b,k.c,cos(a)*far,sin(a)*far),.036,e.col,fade*rise);
        }
        k.lamp(k.c,e.col,2*fade*out);
        k.haze(k.b.copy(e.p).setY(.1),between(s,.66,1.4),e.seed,1.2*e.size,0x2a1420,.8,7);
      }
    }
  },
  // The fish that carries the world. Every blow has the whole pile behind it; when he dies the pile comes down.
  bahamut:{
    col:0x8fd4ff,
    strike:{
      recover:.65,life:.65,
      pose(p,o){
        const back=ease(p/.65)*(1-ease((p-.72)/.28)),ram=ease((p-.72)/.28)*(1-ease((p-1.12)/.85));
        o.rx=-.2*back+.2*ram;o.z=-.1*back+.18*ram;o.y=.1*back-.07*ram;
        o.turn('body_02','y',.22*back-.18*ram);o.turn('body_03','y',.34*back-.42*ram);o.turn('tailfin_01','y',.4*back-.6*ram);
      },
      mark(k,e,t){ // weight, seen as pressure: rings in the floor and a bow wave off his brow
        const {p,col}=e,f=(1-t)**1.5,hx=cos(e.heading),hz=sin(e.heading);
        k.c.copy(p);
        for(let i=0;i<2;i++){const g=between(t,i*.16,1);if(g>0)k.floor(p,.35+1.05*ease(g*1.3),col,(1-g)*.95,7,t)}
        for(let i=0;i<3;i++)k.curve((at,v)=>{const a=(v-.5)*(2.5-i*.3),r=(.2+.5*ease(t*3.4)-i*.09);at.set(p.x+(hx*cos(a)-hz*sin(a))*r,.14+i*.23+.1*cos(a),p.z+(hz*cos(a)+hx*sin(a))*r)},.1-.022*i,i?col:k.pearl,f*(1.15-i*.25),12);
        if(e.crit)k.cracks(p,t,e.seed,.8,col,4);
        k.haze(k.c.setY(.1),t,e.seed,.6,0x5f7884,.5,4);
      }
    },
    cast:{pose(p,o){const down=swell(p,0,.55,.7,.95),up=ease((p-.7)/.3)*(1-ease((p-1.2)/.75));o.y=-.09*down+.13*up;o.rx=.1*down-.12*up}},
    hit:{
      T:.55,give:.25,
      pose(t,o,h){const s=bump(t,.3)*h.power;o.rz=.09*s*h.side;o.y=-.05*s;o.turn('body_03','y',.22*s*h.side);o.turn('tailfin_01','y',.3*s*h.side)},
      draw(k,e,t){const f=1-ease(t);shed(k,e.p,t*.55,e.seed,7,.8,.11,.04,0x3a5468,0xc99a5a,f,k.smoke);k.floor(e.p,.3+.6*ease(t*2),e.col,.5*f,7,t)}
    },
    death:{
      T:1.45,gate:.9,sink:1.03,life:2.1,
      pose(q,o,F,t){ // the light goes, he hangs a moment, then all of it settles
        const hang=ease(t/.3)*(1-ease((t-.34)/.3)),fall=ease((t-.4)/.28);
        o.y=.1*hang-.3*fall;o.rx=-.16*hang;o.ry=.3*fall*F.side;
        o.turn('body_03','y',.3*sin(t*9)*(1-fall)*ease(t/.1));o.turn('tailfin_01','y',.45*sin(t*9-1)*(1-fall)*ease(t/.1));
      },
      draw(k,e,t){
        const s=into(e,t,1.45),up=ease(s/.34),gone=1-ease((s-.36)/.42),hit=s-.62;
        if(gone>0){ // the ruby's light leaves him: a thread straight up to where the angel stood
          const jewel=e.actor?.jewelB;
          if(jewel)jewel.getWorldPosition(k.a);else k.a.copy(e.p).setY(1);
          k.b.copy(k.a).setY(k.a.y+1.1*up);
          k.dash(k.a,k.b,.1*gone+.02,0xff3b62,1.2*gone);k.dash(k.a,k.b,.035,k.pearl,gone);
          k.gleam(k.a,.55,0xff3b62,gone);k.gleam(k.b,.3+.35*up,0xff5a78,gone);k.lamp(k.a,0xff3b62,1.6*gone);
        }
        if(hit>0){
          const g=clamp(hit/.75);k.c.copy(e.p).setY(.09);
          k.cracks(k.c,g,e.seed,1.35*e.size,e.col,8);
          for(let i=0;i<3;i++){const w=between(g,i*.17,.62+i*.17);if(w>0&&w<1)k.floor(k.c,(.4+1.15*ease(w))*e.size,e.col,(1-w)*1.1,7,g)}
          k.haze(k.c,g,e.seed,1.35*e.size,0x73828a,.8,9);
        }
      }
    }
  },
  // A dwarf who became a dragon to sit on gold. He rakes like something defending a hoard, and dies as he does in the
  // tale: a sword up through the belly out of the pit, and the gold he lay on spilling away from him.
  fafnir:{
    col:0xffa53c,
    strike:{
      recover:.55,life:.6,
      pose(p,o,a){
        const side=a.n%2?1:-1,lift=ease(p/.7)*(1-ease((p-.78)/.22)),rake=ease((p-.78)/.22)*(1-ease((p-1.15)/.8));
        o.rx=-.13*lift+.1*rake;o.rz=.1*side*lift-.08*side*rake;o.y=.04*lift;
        o.turn('neck_02','x',-.14*lift+.18*rake);o.turn('head','x',-.12*lift+.16*rake);o.turn('neck_01','y',.2*side*(lift-rake));
        bend(o,TAIL,'y',.07*side*(rake-lift));
      },
      mark(k,e,t){ // four claws, hot in the wound, and coins
        const col=e.col,p=near(k,e.p),side=e.blow%2?1:-1,f=(1-t)**1.3,q=ease(t*6);
        for(let i=0;i<4;i++)k.curve((at,v)=>{const u=v*q;on(k,at,p,side*((i-1.5)*.17+.42*(.5-u)+.1*sin(u*PI)),.55-1.05*u-Math.abs(i-1.3)*.05)},.07,i===1||i===2?k.pearl:col,1.25*f,8);
        k.gleam(p,.6,0xff6a20,f*.75);
        if(t<.95)coins(k,p,t*.6,e.seed,7,1.15,f);
        k.haze(p,t,e.seed,.45,0x4a2c1c,.5,3);
      }
    },
    cast:{pose(p,o){const s=ease(p/.8)*(1-ease((p-1.3)/.65));o.y=-.04*s;o.rx=.04*s;o.turn('spine_02','x',-.08*s)}},
    hit:{
      T:.4,give:.3,
      pose(t,o,h){const s=bump(t)*h.power;o.rx=-.05*s;o.turn('neck_02','y',.24*s*h.side);o.turn('head','z',.22*s*h.side);o.turn('neck_04','x',-.16*s)},
      draw(k,e,t){const f=1-ease(t);shed(k,e.p,t*.55,e.seed,7,1.15,.12,.045,0x35504c,0x74887c,f,k.smoke);coins(k,e.p,t*.55,e.seed+9,4,1,f)}
    },
    death:{
      T:1.5,gate:.9,sink:1.05,life:2.1,
      pose(q,o,F,t){
        const rear=ease(t/.3)*(1-ease((t-.44)/.22)),down=ease((t-.44)/.22),limp=ease((t-.5)/.26);
        o.rx=-.42*rear+.05*down;o.y=.03*rear-.09*down;o.z=-.05*rear+.1*down;o.rz=.34*limp*F.side;
        bend(o,SCRUFF,'x',-.14*rear+.17*limp);o.turn('neck_01','y',.3*limp*F.side);
        o.turn('front_leg_L_01','x',-.7*rear-.5*down);o.turn('front_leg_R_01','x',-.7*rear-.5*down);
        bend(o,TAIL,'x',.12*rear-.13*limp);
      },
      draw(k,e,t){
        const s=into(e,t,1.5),c=k.c.copy(e.p).setY(.09);
        const thrust=ease((s-.1)/.13),blade=thrust*(1-ease((s-.46)/.2));
        if(blade>0){ // Sigurd's sword
          k.a.copy(c);k.b.copy(c).setY(.1+1.75*thrust);
          k.dash(k.a,k.b,.17,0x9fd8ff,.85*blade);k.dash(k.a,k.b,.062,k.pearl,1.5*blade);
          k.gleam(k.b,.45,k.pearl,blade);k.floor(c,.75*e.size,0x9fd8ff,.8*blade,1);k.lamp(k.b,0xcfeaff,1.5*blade);
        }
        const fall=s-.62;
        if(fall>0){
          const g=clamp(fall/.85),f=1-ease((g-.6)/.4);
          k.floor(c,1.35*e.size*ease(g*3),e.col,.95*f,1);
          coins(k,k.a.copy(c).setY(.35),fall,e.seed,40,1.5,f);
          k.haze(c,g,e.seed,1.15*e.size,0x5a4632,.75,7);k.lamp(k.a,e.col,1.6*f);
        }
      }
    }
  },
  // The serpent in the dark under everything, who would swallow creation if he dared. In the end he swallows himself.
  falak:{
    col:0xa66bff,
    strike:{
      recover:.6,life:.6,
      pose(p,o){
        const draw=ease(p/.7)*(1-ease((p-.76)/.24)),out=ease((p-.76)/.24)*(1-ease((p-1.1)/.9));
        bend(o,NAPE,'y',.07*draw-.05*out);bend(o,THROAT,'x',-.09*draw+.05*out);o.turn('head','x',.16*draw-.12*out);
        o.ry=.1*draw-.05*out;o.z=.1*out;
      },
      mark(k,e,t){ // a hole opens where he strikes, and the light nearby falls into it
        const {col,seed}=e,p=near(k,e.p),open=ease(t*5)*(1-ease((t-.5)/.5)),r=.25*open;
        k.floor(p,1.1*open,col,.7,1);k.smoke.tile(p,k.right,k.up,r*1.35,r*1.35,0x030108,1,8);
        for(let i=0;i<3;i++)k.curve((at,v)=>{const a=seed+i*2.09+t*5+v*2.3,d=r*(1.02+1.1*v*v);on(k,at,p,cos(a)*d,sin(a)*d*.8)},.05,i?col:k.pearl,1.15*open,10);
        for(let i=0;i<9;i++){const g=(t*1.9+k.rand(seed+i))%1,a=k.rand(seed+i*3)*2*PI,d=(1-g)*.75;k.gleam(on(k,k.a,p,cos(a)*d,sin(a)*d),.075,k.pearl,g*(1-t)*1.4)}
      }
    },
    cast:{pose(p,o){const s=ease(p/.8)*(1-ease((p-1.2)/.75));bend(o,NAPE,'x',-.06*s);o.turn('jaw','x',.25*s);o.y=.04*s}},
    hit:{
      T:.52,give:.6,
      pose(t,o,h){const s=bump(t,.2)*h.power;bend(o,NAPE,'x',-.06*s);o.turn('head','x',.28*s);o.turn('spine3','y',.22*s*h.side);o.turn('spine10','y',-.12*bump(t,.45)*h.power*h.side)},
      draw(k,e,t){ // stars come off him instead of blood
        const f=1-t;for(let i=0;i<7;i++){const a=k.rand(e.seed+i)*2*PI,d=.15+.65*ease(t*1.4)*(.5+k.rand(e.seed+i+9));k.gleam(on(k,k.a,e.p,cos(a)*d,sin(a)*d-.1*t),.11,i%3?0xd8c4ff:k.pearl,f*(.6+.5*sin(t*20+i*2)))}
        k.haze(e.p,t,e.seed,.5,0x1a0f33,.7,3);
      }
    },
    death:{
      T:1.5,gate:1,sink:1.12,life:2.1,drop:1.2,
      pose(q,o,F,t){
        const wind=ease(t/.95);
        o.scale=1-.78*ease((t-.36)/.62);o.ry=-5.2*wind*wind;o.y=.1*ease((t-.3)/.6);
        bend(o,WINDING,'y',.16*ease(t/.6));bend(o,THROAT,'x',.14*ease((t-.1)/.4));o.turn('jaw','x',.4*ease(t/.25));
      },
      draw(k,e,t){
        const s=into(e,t,1.5),open=ease(s/.3)*(1-ease((s-.86)/.2)),c=k.c.copy(e.p).setY(.08),r=1.3*girth(e)*(1-.55*ease((s-.35)/.6));
        if(open>0){
          k.floor(c,r*1.1*open,0x05020c,1,8,s,k.smoke);k.floor(c,r*1.22*open,e.col,1.1*open,7,s*2);
          for(let i=0;i<4;i++)k.curve((at,v)=>{const a=i*PI/2-s*(5+4*s)-v*2.6,d=r*(1.15-v*.98)*open;at.set(c.x+cos(a)*d,.11+.75*v*v*ease(s/.7),c.z+sin(a)*d)},.075,i%2?e.col:0xe3d2ff,open,12);
          for(let i=0;i<16;i++){ // every star in reach goes in after him
            const g=(s*1.5+k.rand(e.seed+i))%1,a=k.rand(e.seed+i*5)*2*PI-g*2.2,d=(1-g)*1.5*girth(e);
            k.a.set(c.x+cos(a)*d,.15+(1-g)*(.2+k.rand(e.seed+i*7)),c.z+sin(a)*d);k.gleam(k.a,.1,i%3?0xd8c4ff:k.pearl,open*g*1.6);
          }
          k.lamp(k.a.copy(c).setY(.6),e.col,1.5*open);
        }
        const end=swell(s,.86,.98,1,1.35);
        if(end>0){k.a.copy(c).setY(.5);k.gleam(k.a,.8*end,e.col,end);k.gleam(k.a,.28,k.pearl,1.5*end);}
      }
    }
  },
  // The Midgard Serpent, long enough to circle the world. His blow closes round its victim like the ring he makes of
  // himself; and he dies by Thor's hand, a mast of a thing struck from the sky and coming down across the board.
  jormungandr:{
    col:0x7fe3e0,
    strike:{
      recover:.6,life:.65,
      pose(p,o){
        const tower=ease(p/.7)*(1-ease((p-.76)/.24)),drop=ease((p-.76)/.24)*(1-ease((p-1.12)/.88));
        bend(o,NECK,'x',-.09*tower+.08*drop);bend(o,CREST,'x',.05*tower+.03*drop);o.turn('head','x',.12*tower-.1*drop);o.turn('neck0','y',.16*tower);
      },
      mark(k,e,t){ // the ring round the world, biting its own tail as it closes
        const {p,col}=e,shut=ease(t*3.2),f=1-ease((t-.5)/.5),r=(1.02-.56*shut)*(1+.25*ease((t-.5)/.5));
        for(let i=0;i<2;i++)k.curve((at,v)=>{const a=e.seed+t*3+v*(3.2+3*shut)+i*.12;at.set(p.x+cos(a)*r*(1+i*.12),.2+i*.17+.16*sin(a*2+e.seed),p.z+sin(a)*r*(1+i*.12))},i?.05:.13,i?k.pearl:col,1.15*f,22);
        k.floor(p,r*1.4,col,.6*f,7,t);k.gleam(p,.5,col,.7*f*(1-shut*.5));
        k.sparks(p,t*.7,e.seed,0xc8fff4,.8,8);
      }
    },
    cast:{pose(p,o){const s=ease(p/.8)*(1-ease((p-1.2)/.75));bend(o,NECK,'x',-.06*s);o.turn('head','x',.1*s)}},
    hit:{
      T:.6,give:.35,
      pose(t,o,h){const s=h.power*h.side;o.turn('neck0','z',.1*s*bump(t,.3));o.turn('neck3','z',.16*s*bump(t,.22));o.turn('neck6','z',-.12*s*bump(t,.4));o.turn('head','y',.24*s*bump(t,.15))},
      draw(k,e,t){k.sparks(e.p,t*.62,e.seed,0xaef0ff,.95,12);k.floor(e.p,.35+.7*ease(t*1.6),e.col,.6*(1-t),7,t);k.haze(e.p,t,e.seed,.42,0x4d7d86,.5,3)}
    },
    death:{
      T:1.5,gate:.95,sink:1.08,life:2.1,
      pose(q,o,F,t){
        const up=ease(t/.26)*(1-ease((t-.36)/.3)),sway=ease((t-.3)/.42),fall=sway*sway,settle=shiver(between(t,.72,1.15),26)*(t>.72?1:0);
        bend(o,NECK,'x',-.1*up+.05*fall);o.turn('head','x',-.35*up);o.turn('jaw','x',.35*up);
        const star=o.f?.star||1; // the higher ranks stand up on more of their length, so they break lower down
        if(star>1){bend(o,star>2?MAST:SPAR,'z',(.42*fall+.012*settle)*F.side);bend(o,NECK,'z',.1*fall*F.side);bend(o,NECK,'x',.08*fall)}
        else{bend(o,NECK,'z',.5*fall+.012*settle);bend(o,CREST,'z',(.02*settle-.04)*fall);o.y=-.06*fall}
        o.turn('head','y',.3*fall*F.side);
      },
      draw(k,e,t){
        const s=into(e,t,1.5),bolt=swell(s,0,.05,.14,.34),hit=s-.68;
        skull(e,k.a);
        if(bolt>0){ // Mjolnir's stroke
          const flick=Math.floor(s*24);let x=.5,y=2.5;
          for(let i=0;i<7;i++){
            on(k,k.b,k.a,x,y);x=i===6?0:(k.rand(e.seed+flick+i)-.5)*.62;y=2.5*(1-(i+1)/7);
            k.dash(k.b,on(k,k.d,k.a,x,y),.13,0x8fc8ff,bolt);k.dash(k.b,k.d,.045,k.pearl,1.5*bolt);
          }
          k.gleam(k.a,.85,0x9fd4ff,1.1*bolt);k.lamp(k.a,0xbfe2ff,2.4*bolt);
        }
        if(hit>0){ // the length of him meets the floor
          const g=clamp(hit/.8),f=1-ease(g);k.c.copy(e.p).setY(.09);k.a.setY(.1);
          k.a.setY(.2);k.sparks(k.a,hit*.9,e.seed,0xa8e8f4,1.65,26);k.a.setY(.1);
          k.floor(k.b.copy(k.c).lerp(k.a,.5),(.6+1.1*ease(g*1.4))*girth(e),e.col,1.1*f,7,g);
          k.haze(k.a,g,e.seed,1.1*e.size,0x5f8f6a,.85,8);k.cracks(k.c.lerp(k.a,.7),g,e.seed,.85*e.size,0x9fd4ff,4);
        }
      }
    }
  },
  // Large enough to be mistaken for an island. He slaps and wraps; and he dies like one of the ships he drowned,
  // listing over, going under by the stern, with his arms the last thing up.
  kraken:{
    col:0x6fd6d2,
    strike:{
      recover:.6,life:.6,
      pose(p,o){
        const heave=ease(p/.7)*(1-ease((p-.78)/.22)),slam=ease((p-.78)/.22)*(1-ease((p-1.12)/.85));
        o.rx=-.13*heave+.17*slam;o.turn('head','x',-.1*heave+.14*slam);
        o.turn('tentacle_1_02','x',-.4*heave+.3*slam);o.turn('tentacle_2_02','x',-.4*heave+.3*slam);
        o.turn('tentacle_3_02','z',-.25*heave);o.turn('tentacle_4_02','z',.25*heave);
      },
      mark(k,e,t){ // an arm winds round its prey, with ink off the end of it
        const {p,col}=e,wind=ease(t*3.4),f=1-ease((t-.45)/.55);
        k.curve((at,v)=>{const a=e.heading+PI+v*8.4*wind,r=.46-.13*v;at.set(p.x+cos(a)*r,.13+v*.72,p.z+sin(a)*r)},.115,0x2f6f78,f,26,9,t,k.smoke);
        k.floor(p,.5+.5*wind,col,.85*f,7,t);
        shed(k,p,t*.6,e.seed,9,1.2,.1,.04,0x0a1016,0x16303a,f,k.smoke);k.sparks(p,t*.6,e.seed,0xb9fbff,.8,8);
      }
    },
    cast:{pose(p,o){const s=ease(p/.7)*(1-ease((p-1.2)/.75));o.rx=.08*s;o.turn('head','x',.1*s)}},
    hit:{
      T:.55,give:.4,
      pose(t,o,h){ // boneless: the mantle rolls with it and the arms draw in
        const s=bump(t,.25)*h.power;o.rz=.06*s*h.side;o.turn('head','z',.2*s*h.side);
        for(let i=0;i<4;i++)o.turn(ARMS[i],'z',(i%2?-.28:.28)*s);
      },
      draw(k,e,t){k.haze(e.p,t,e.seed,.62,0x0b0f16,.95,5);shed(k,e.p,t*.55,e.seed,7,1,.09,.045,0x080c12,0x1b3540,1-ease(t),k.smoke)}
    },
    death:{
      T:1.5,gate:.72,sink:.72,drop:2.3,life:2.1,
      pose(q,o,F,t){
        const list=ease(t/.62),under=ease((t-.55)/.6),reach=ease((t-.12)/.5);
        o.rz=(.4*list+.22*under)*F.side;o.rx=-.28*list;o.y=.12*list;
        o.turn('head','z',.24*list*F.side);
        for(let i=0;i<8;i++){
          const out=i%2?1:-1,sway=sin(t*7+i*1.7)*.16*reach;
          o.turn(ARMS[i],'z',out*(.55+.1*(i>>1))*reach+sway);o.turn(ARMS[i],'x',sway);
        }
      },
      draw(k,e,t){
        const s=into(e,t,1.5),open=ease(s/.45)*(1-ease((s-1.12)/.36)),c=k.c.copy(e.p).setY(.08),r=1.35*girth(e);
        if(open<=0)return;
        k.floor(c,r*1.05*open,0x04141c,.95*(1-ease((s-.7)/.3)),8,s,k.smoke);
        for(let i=0;i<5;i++)k.curve((at,v)=>{const a=i*1.257+s*(4+2.5*s)+v*2.7,d=r*(1.02-.72*v)*open;at.set(c.x+cos(a)*d,.1+.1*(1-v),c.z+sin(a)*d)},i%2?.055:.12,i%2?0xe4ffff:e.col,.95*open,13);
        k.floor(c,r*1.25*open,e.col,.9*open,7,s);
        k.haze(k.a.copy(e.p).setY(.3),between(s,.05,1.2),e.seed,1.15*e.size,0x070b12,.95,9);
        k.sparks(k.a,between(s,.2,1.2),e.seed,0xb9fbff,1.2,12);
      }
    }
  },
  // The man-eater: three rows of teeth, and a tail that kills. It kills him too, last of all.
  manticore:{
    col:0xff7a52,
    strike:{
      recover:.5,life:.5,
      pose(p,o,a){
        const side=a.n%2?1:-1,crouch=ease(p/.65)*(1-ease((p-.72)/.28)),bite=ease((p-.72)/.28)*(1-ease((p-1.1)/.8));
        o.rx=.07*crouch-.09*bite;o.y=-.05*crouch+.06*bite;
        o.turn('neck','x',-.16*crouch+.2*bite);o.turn('head','z',.3*side*bite);o.turn('jaw','x',.35*crouch-.05*bite);
        bend(o,TAIL,'x',-.05*crouch+.07*bite);
      },
      mark(k,e,t){ // three rows of teeth, one closing inside the next
        const col=e.col,p=near(k,e.p),f=1-ease((t-.4)/.6);
        for(let row=0;row<3;row++){
          const shut=ease((t-row*.07)*7),r=.56-row*.15,n=k.lite?5:7-row;
          if(shut<=0)continue;
          const gape=1-.45*shut;
          for(let j=0;j<n;j++)for(let jaw=-1;jaw<2;jaw+=2){ // each tooth points in at the middle of the bite
            const a=((j+.5)/n*.86+.07)*PI,x=cos(a)*r,y=jaw*sin(a)*r*gape;
            k.dash(on(k,k.a,p,x*1.12,y+jaw*.05),on(k,k.b,p,x*.84,y*.84-jaw*.05),.075,row===1?col:k.pearl,1.3*f*shut);
          }
        }
        k.gleam(p,.6,0xd8281c,.8*f);k.sparks(p,t*.6,e.seed,col,.8,6);
      }
    },
    cast:{pose(p,o){const s=ease(p/.8)*(1-ease((p-1.1)/.75));o.rx=.06*s;o.turn('chest','x',.08*s);bend(o,TAIL,'x',-.05*ease(p/.55)*(1-ease((p-.7)/.3))+.06*ease((p-.75)/.25)*(1-ease((p-1.1)/.8)))}},
    hit:{
      T:.4,give:.75,
      pose(t,o,h){const s=bump(t)*h.power;o.rx=-.06*s;o.turn('neck','y',.3*s*h.side);o.turn('head','x',-.25*s);bend(o,STING,'y',.06*s*h.side)},
      draw(k,e,t){const f=1-ease(t);shed(k,e.p,t*.55,e.seed,10,1.1,.17,.014,0x8a3018,0xc05a30,f,k.smoke);k.haze(e.p,t,e.seed,.35,0x5a2418,.5,2)}
    },
    death:{
      T:1.45,gate:.88,sink:1.02,life:2.1,
      pose(q,o,F,t){
        const knees=ease(t/.26),stab=ease((t-.2)/.2),over=ease((t-.5)/.26);
        o.rx=.2*knees*(1-over);o.y=-.1*knees+.14*over;o.rz=1.35*over*F.side;
        o.turn('limb_front_L','x',-.9*knees);o.turn('limb_front_R','x',-.9*knees);o.turn('shin_front_L','x',1.1*knees);o.turn('shin_front_R','x',1.1*knees);
        bend(o,STING,'x',-.05*ease(t/.16)*(1-stab)+.13*stab*(1-.6*over));
        o.turn('neck','x',.25*knees-.75*stab*(1-over));o.turn('head','x',-.3*stab*(1-over));o.turn('jaw','x',.4*stab);
      },
      draw(k,e,t){
        const s=into(e,t,1.45),prick=swell(s,.34,.4,.46,.75),hit=s-.68;
        if(prick>0){ // the sting goes home between his own shoulders
          const sting=e.actor?.joints?.map.get('sting');
          if(sting)sting.getWorldPosition(k.a);else skull(e,k.a);k.a.addScaledVector(k.view,.3);
          k.gleam(k.a,.45,0xff3a24,.9*prick);k.gleam(k.a,.14,k.pearl,1.2*prick);k.lamp(k.a,0xff4a30,1.5*prick);
        }
        if(s>.4)k.haze(k.b.copy(e.p),between(s,.4,1.3),e.seed+3,.8*e.size,0x4a6a28,.7,5);
        if(hit>0){ // and every spine he had left goes off as he rolls
          const f=1-ease((hit-.35)/.4);k.c.copy(e.p).setY(.4);
          shed(k,k.c,hit,e.seed,24,1.6,.21,.011,0xc8562e,0xf0c89a,f,k.smoke);
          k.haze(k.c.setY(.09),clamp(hit/.75),e.seed,1.05*e.size,0x80604a,.8,8);
        }
      }
    }
  },
  // Marduk's dragon, who strides in glazed brick along the Ishtar Gate. He bites like a snake, chips like tile, and in
  // death goes back to being a wall, which breaks.
  mushussu:{
    col:0x5fa8ff,
    strike:{
      recover:.4,life:.5,
      pose(p,o){
        const cock=ease(p/.6)*(1-ease((p-.72)/.28)),dart=ease((p-.72)/.28)*(1-ease((p-1.08)/.8));
        o.turn('neck','x',-.5*cock+.28*dart);o.turn('head','x',.4*cock-.2*dart);o.z=.12*dart;o.rx=-.05*cock;
        bend(o,TAIL,'y',.09*sin(p*PI));
      },
      mark(k,e,t){ // two long fangs, and gold on blue
        const col=e.col,p=near(k,e.p),q=ease(t*7),f=(1-t)**1.2;
        for(let i=-1;i<2;i+=2){
          k.curve((at,v)=>{const u=v*q;on(k,at,p,i*(.24-.13*u*u),.46-.82*u)},.095,k.pearl,1.35*f,8);
          k.curve((at,v)=>{const u=v*q;on(k,at,p,i*(.33-.14*u*u),.46-.7*u)},.05,col,1.1*f,8);
        }
        k.gleam(p,.6,col,.85*f);k.haze(p,t,e.seed,.4,0x4f8a3c,.55,3);
        shed(k,p,t*.5,e.seed,6,1,.09,.05,0x2f6fd0,0xe8b94c,f,k.smoke);
      }
    },
    cast:{pose(p,o){const up=ease(p/.8)*(1-ease((p-1.15)/.8));o.turn('neck','x',-.3*up);o.turn('head','x',.18*up);o.turn('fore_R_01','x',-.5*up);bend(o,TAIL,'x',.08*up)}},
    hit:{
      T:.36,give:.95,
      pose(t,o,h){const s=bump(t)*h.power;o.turn('neck','y',.5*s*h.side);o.turn('head','z',.3*s*h.side);o.turn('spine_02','y',.16*s*h.side);bend(o,TAIL,'y',-.1*s*h.side)},
      draw(k,e,t){const f=1-ease(t);shed(k,e.p,t*.55,e.seed,9,1.15,.11,.055,0x2458b8,0xe8b94c,f,k.smoke);k.gleam(e.p,.35,e.col,.5*f)}
    },
    death:{
      T:1.4,gate:.8,sink:.96,life:2,
      pose(q,o,F,t){
        const set=ease(t/.26),over=ease((t-.46)/.22)**1.5;
        o.turn('neck','x',-.75*set);o.turn('head','x',.6*set);o.turn('fore_R_01','x',-.75*set);o.turn('hind_L_01','x',.4*set);
        bend(o,TAIL,'x',.1*set);
        o.rz=1.45*over*F.side;o.y=.04*set-.02*over;o.x=-.12*over*F.side;
      },
      draw(k,e,t){
        const s=into(e,t,1.4),set=ease(s/.24),fall=s-.44,f=1-ease((s-1)/.34);
        if(f<=0)return;
        const wide=.4*girth(e),high=.2*girth(e);
        for(let row=0;row<5;row++)for(let j=0;j<4;j++){ // the gate's wall, course by course, behind him
          const i=row*4+j,lay=ease((s-row*.035)/.12);
          if(lay<=0)continue;
          const x=(j-1.5+(row%2?.25:-.25))*wide;
          let drop=0,out=0,tilt=0;
          if(fall>0){const g=Math.max(0,fall-(4-row)*.035-.05*k.rand(e.seed+i));drop=4.9*g*g;out=g*(.3+.9*k.rand(e.seed+i*3));tilt=g*(k.rand(e.seed+i*5)-.5)*9}
          k.a.set(e.p.x,0,e.p.z).addScaledVector(k.right,x*(1+out*.5)).addScaledVector(k.view,-.4*e.size+out);
          const y=.17+row*high-drop,down=y<.09;k.a.y=Math.max(.09,y);
          const c=down?0:cos(tilt)*wide*.44,h=down?0:sin(tilt)*wide*.44;
          if(down)k.b.copy(k.X).multiplyScalar(wide*.44);else k.b.copy(k.right).multiplyScalar(c).setY(h);
          k.d.copy(k.a).add(k.b);k.a.sub(k.b);
          if(down)W.set(0,0,high*.4);else W.copy(k.Y).multiplyScalar(high*.46);
          k.smoke.strip(k.a,W,k.d,W,row===2?0xc9942f:i%3?0x173a80:0x224f9e,f*lay,f*lay,9,0,0,0);
        }
        if(fall>.22){const g=clamp((fall-.22)/.7);k.c.copy(e.p).setY(.09);k.haze(k.c,g,e.seed,.95*e.size,0x5d7da8,.7,7)}
      }
    }
  },
  // The first salt sea, older than the gods. Marduk split her in two and made the sky of one half and the earth of the other.
  tiamat:{
    col:0x6fe0e6,
    strike:{
      recover:.65,life:.65,
      pose(p,o){
        const gather=ease(p/.72)*(1-ease((p-.78)/.22)),surge=ease((p-.78)/.22)*(1-ease((p-1.15)/.82));
        o.turn('body_02','x',-.1*gather+.06*surge);o.turn('body_04','x',-.1*gather+.08*surge);o.turn('head','x',-.12*gather+.12*surge);
        o.y=-.04*gather;o.z=.1*surge;bend(o,TAIL,'x',-.04*gather+.05*surge);
      },
      mark(k,e,t){ // a crown of water stands up round what she strikes
        const {p,col}=e,up=ease(t*3.4),f=1-ease((t-.35)/.65),n=k.lite?6:9;
        for(let i=0;i<n;i++)k.curve((at,v)=>{const a=e.seed+i*2*PI/n,r=.26+.34*up*v*v+.1*t,h=(.5+.42*k.rand(e.seed+i))*up;at.set(p.x+cos(a)*r,.09+h*v-1.1*t*t*v*v,p.z+sin(a)*r)},.085,i%3?col:0xe4ffff,1.05*f,5);
        k.floor(p,.4+.75*up,col,.95*f,7,t);k.floor(p,.7*up,0x0d3d52,.7*f,8,t,k.smoke);
        k.sparks(p,t*.65,e.seed,0xd6ffff,.95,8);
      }
    },
    cast:{pose(p,o){const s=ease(p/.8)*(1-ease((p-1.15)/.8));o.turn('body_03','x',-.1*s);o.turn('head','x',-.08*s);o.y=.03*s}},
    hit:{
      T:.55,give:.3,
      pose(t,o,h){const s=bump(t,.2)*h.power;o.rz=.035*s*h.side;o.turn('body_04','y',.13*s*h.side);o.turn('head','y',.2*s*h.side);bend(o,TAIL,'y',-.05*bump(t,.4)*h.power*h.side)},
      draw(k,e,t){k.sparks(e.p,t*.6,e.seed,0xaef6ff,1.05,12);const f=1-ease(t);shed(k,e.p,t*.55,e.seed,5,.9,.13,.06,0x2c4a48,0xc9a560,f,k.smoke);k.floor(e.p,.4+.6*ease(t*1.5),e.col,.5*f,7,t)}
    },
    death:{
      T:1.5,gate:.95,sink:1.1,life:2.1,
      pose(q,o,F,t){
        const arch=ease(t/.3)*(1-ease((t-.42)/.26)),flat=ease((t-.42)/.26),shake=shiver(between(t,.05,.6),50)*ease(t/.08);
        o.turn('body_01','x',-.14*arch+.04*flat);o.turn('body_03','x',-.2*arch+.06*flat);o.turn('body_05','x',-.2*arch+.12*flat);o.turn('head','x',-.35*arch+.22*flat);
        o.rz=.03*shake;o.y=.02*arch-.1*flat;
        o.turn('mainLUpper','z',-.45*flat);o.turn('mainRUpper','z',.45*flat);o.turn('lowerLUpper','z',-.4*flat);o.turn('lowerRUpper','z',.4*flat);
        bend(o,STING,'x',.05*arch-.1*flat);
      },
      draw(k,e,t){
        const s=into(e,t,1.5),cut=swell(s,.04,.2,.42,.62),part=ease((s-.36)/.5),f=1-ease((s-1.12)/.36),c=k.c.copy(e.p).setY(.08);
        const g=e.actor?.g?.rotation?.y??0,dx=sin(g),dz=cos(g),L=1.2*girth(e);
        if(cut>0){ // the line of the cut, tail to brow
          k.curve((at,v)=>{const z=(v-.5)*2*L*ease(s/.2);at.set(c.x+dx*z,(.35+.75*sin(v*PI))*girth(e),c.z+dz*z)},.11,k.pearl,1.5*cut,14);
          k.lamp(k.a.copy(c).setY(1.2),0xcffcff,1.6*cut);
        }
        if(part<=0||f<=0)return;
        for(let i=0;i<4;i++)k.curve((at,v)=>{ // the upper half goes up and is the sky
          const a=v*PI,r=L*(.72+.42*part-i*.11);at.set(c.x+dx*cos(a)*r,.55*(1-part)+sin(a)*r*(.45+.85*part),c.z+dz*cos(a)*r);
        },i===0?.05:.13,i?i===1?0x3f7fe0:e.col:k.pearl,f*(1-i*.13)*part,24);
        for(let i=0;i<13;i++){
          const a=(.08+.84*k.rand(e.seed+i*3))*PI,r=L*(.45+.62*k.rand(e.seed+i))*(.6+.5*part);
          k.a.set(c.x+dx*cos(a)*r,.3+sin(a)*r*(.45+.85*part),c.z+dz*cos(a)*r);k.gleam(k.a,.13,i%3?0xd4f0ff:k.pearl,f*part*(.9+.5*sin(s*14+i)));
        }
        k.floor(c,L*(.6+.75*part),0x0b3a55,.85*f*(1-ease((s-.95)/.2)),8,s,k.smoke); // the lower half lies down and is the ground
        k.floor(c,L*(.65+.85*part),e.col,.85*f,7,s);k.floor(c,L*(.4+.55*part),0xb8fbff,.4*f,7,s+2);
        k.haze(c,between(s,.45,1.45),e.seed,1.2*e.size,0x2c6c7c,.6,6);
      }
    }
  }
};
