// Beasts, serpents and the great dragons. See ../signatures.js for how an entry works.
import {clamp,ease,bump} from './moves.js';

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
  }
};
