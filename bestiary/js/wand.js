// Each philosopher holds a wand of their own and casts in the colours of their own portrait (Will, Dec 18 and 25). The
// wand is built here from plain shapes and held in the gesturing hand; its head glows. While a fight runs, the
// philosopher sends their spell (spells.js) to one of their own side's champions every few seconds. They also raise it
// over the wand for a choice, a promotion or a win, and a loss makes it sputter. All of it is visual; no rule, stat or
// random number changes.
import * as T from 'three';
import {welded} from './welded.js';
import {wandHand} from './grip.js';
import {COLOURS,PLAIN,LIFE,drawCast,drawFlourish,drawFizzle} from './spells.js';

const GOLD=0xd2a24a,BRONZE=0x9a6a34,STEEL=0x9aa7b3,IRON=0x33343b,EBONY=0x21170f,PI=Math.PI;

// Shapes, placed along the wand: y is up it, from the palm (0) to the head (about .36).
const at=(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz));
const rod=(top,foot,y0,y1,col,n=8)=>[new T.CylinderGeometry(top,foot,y1-y0,n),col,at(0,(y0+y1)/2,0)];
const hoop=(r,thick,y,col,rx=PI/2,ry=0,arc=2*PI,rz=0)=>[new T.TorusGeometry(r,thick,6,18,arc),col,at(0,y,0,rx,ry,rz)];
const ball=(r,y,col,x=0,z=0)=>[new T.SphereGeometry(r,12,9),col,at(x,y,z)];
const ring=(n,f)=>Array.from({length:n},(_,i)=>f(i*2*PI/n,i));

// {made: what is lit by the court, glows: what gives light, tip: how far up the light sits}
const WANDS={
  // an olive twig, holding up the cup he was handed
  socrates:c=>({tip:.375,
    made:[[new T.CylinderGeometry(.01,.015,.2,7),0x6b5030,at(0,.02,0,0,0,.09)],[new T.CylinderGeometry(.008,.011,.2,7),0x7a5c38,at(.002,.2,0,0,0,-.13)],
      [new T.SphereGeometry(.014,8,6),0x6b5030,at(-.009,.11,0)],
      [new T.LatheGeometry([[.004,0],[.02,.006],[.008,.02],[.03,.034],[.044,.062],[.038,.062],[.026,.038]].map(q=>new T.Vector2(...q)),16),0xc0603a,at(.014,.295,0)]],
    glows:[[new T.SphereGeometry(.034,12,8),c[0],at(.014,.36,0,0,0,0,1,.75,1)],ball(.018,.375,c[1],.014)]}),
  plato:c=>({tip:.375,
    made:[rod(.008,.013,-.09,.3,0xc79a42),hoop(.016,.005,.02,0x5b2f86),hoop(.016,.005,.05,0x5b2f86),hoop(.055,.0045,.375,GOLD,0,.4),hoop(.055,.0045,.375,GOLD,PI/2,0)],
    glows:[[new T.OctahedronGeometry(.044),c[0],at(0,.375,0,0,.4,0,.85,1.15,.85)],[new T.OctahedronGeometry(.022),c[1],at(0,.375,0)]]}),
  aristotle:c=>({tip:.37,
    made:[rod(.009,.014,-.09,.34,0x3a2a18),hoop(.016,.005,.03,GOLD),
      ...Array.from({length:12},(_,i)=>{const g=i*2.4,y=.09+i*.02;return [new T.SphereGeometry(.02,7,5),i%3?0x3d8f55:GOLD,at(.02*Math.cos(g),y,.02*Math.sin(g),.5*Math.sin(g),-g,-.7*Math.cos(g),.55,1.35,.22)];})],
    glows:[ball(.032,.37,c[0]),ball(.018,.385,c[1])]}),
  // a stick from the street and the lamp he carried by day, looking for an honest man
  diogenes:c=>({tip:.355,
    made:[[new T.CylinderGeometry(.011,.015,.38,6),0x6a5233,at(0,.09,0,0,0,.04)],[new T.CylinderGeometry(.042,.046,.012,8),BRONZE,at(0,.296,0)],[new T.ConeGeometry(.052,.04,8),BRONZE,at(0,.428,0)],
      hoop(.014,.004,.458,BRONZE,0),...ring(4,g=>[new T.CylinderGeometry(.004,.004,.11,5),BRONZE,at(.038*Math.cos(g),.355,.038*Math.sin(g))])],
    glows:[[new T.SphereGeometry(.026,10,8),c[0],at(0,.35,0,0,0,0,1,1.5,1)],ball(.015,.345,c[1])]}),
  // a writing brush in red lacquer
  confucius:c=>({tip:.4,
    made:[rod(.012,.014,-.1,.27,0xa8241e,10),rod(.018,.015,.27,.31,GOLD,12),hoop(.015,.004,.2,GOLD),hoop(.018,.007,-.08,0x5fa67c),
      [new T.SphereGeometry(.024,12,9),0x2a2320,at(0,.33,0,0,0,0,.95,1.4,.95)]],
    glows:[[new T.ConeGeometry(.017,.06,10),c[0],at(0,.375,0)],ball(.013,.4,c[1])]}),
  descartes:c=>({tip:.375,
    made:[rod(.007,.012,-.09,.32,0x17151a),hoop(.013,.004,.04,0xd8dde4),hoop(.012,.004,.22,0xd8dde4),rod(.02,.009,.315,.33,GOLD,4),
      ...[[1,0,0],[0,1,0],[0,0,1]].map(([x,y,z])=>[new T.CylinderGeometry(.0028,.0028,.15,5),GOLD,at(0,.378,0,z?PI/2:0,0,x?PI/2:0)])],
    glows:[[new T.BoxGeometry(.058,.058,.058),c[0],at(0,.378,0,0,.5,0)],ball(.018,.453,c[1])]}),
  // a sceptre with a crown on it, in case anybody forgot
  hobbes:c=>({tip:.37,
    made:[rod(.011,.016,-.1,.3,IRON),hoop(.018,.006,0,STEEL),hoop(.017,.006,.12,STEEL),hoop(.036,.008,.325,STEEL),
      ...ring(7,(g,i)=>[new T.ConeGeometry(.011,i%2?.07:.1,5),STEEL,at(.036*Math.cos(g),.365,.036*Math.sin(g),.16*Math.sin(g),0,-.16*Math.cos(g))])],
    glows:[ball(.027,.362,c[2]),ball(.013,.392,c[1])]}),
  // perfectly straight, marked off at perfectly equal intervals
  kant:c=>({tip:.375,
    made:[rod(.0095,.0095,-.09,.33,0xe4dfd2,10),...Array.from({length:6},(_,i)=>hoop(.0105,.003,-.06+i*.07,0x2b3570)),hoop(.018,.004,.33,STEEL)],
    glows:[...[[0,0],[PI/2,0],[0,PI/2]].map(([rx,rz])=>[new T.OctahedronGeometry(.056),c[0],at(0,.385,0,rx,0,rz,.26,1,.26)]),ball(.017,.385,c[1])]}),
  nietzsche:c=>({tip:.345,
    made:[rod(.012,.016,-.1,.35,0x5a3820),hoop(.017,.005,-.06,GOLD),[new T.BoxGeometry(.13,.062,.062),IRON,at(0,.345,0)],
      [new T.BoxGeometry(.02,.07,.07),GOLD,at(.045,.345,0)],[new T.BoxGeometry(.02,.07,.07),GOLD,at(-.045,.345,0)]],
    glows:[[new T.CylinderGeometry(.026,.026,.012,12),c[2],at(.07,.345,0,0,0,PI/2)],[new T.CylinderGeometry(.026,.026,.012,12),c[0],at(-.07,.345,0,0,0,PI/2)],[new T.BoxGeometry(.05,.008,.066),c[2],at(0,.345,0)]]}),
  ibnsina:c=>({tip:.38,
    made:[rod(.008,.013,-.09,.32,EBONY),hoop(.015,.005,.03,GOLD),hoop(.013,.004,.26,GOLD),hoop(.062,.005,.382,GOLD,0),hoop(.052,.0042,.382,GOLD,PI/2,.45),hoop(.055,.0042,.382,GOLD,0,PI/2)],
    glows:[ball(.029,.382,c[0]),ball(.015,.382,c[1]),ball(.009,.447,c[1])]}),
  // the neck of an oud, pegs and all
  alfarabi:c=>({tip:.375,
    made:[rod(.013,.016,-.1,.26,0x7a431d),rod(.004,.004,-.1,.262,0xf0dfb8,4),[new T.BoxGeometry(.022,.13,.018),0x5a2f14,at(0,.305,-.02,-.5)],
      ...Array.from({length:6},(_,i)=>[new T.CylinderGeometry(.005,.007,.07,6),i%2?GOLD:0xe8d9b4,at(0,.275+i*.017,-.006-i*.008,0,0,PI/2)])],
    glows:[ball(.03,.385,c[0],0,-.052),ball(.016,.395,c[1],0,-.05),ball(.012,.35,c[2],.045,-.03),ball(.012,.35,c[2],-.045,-.03)]}),
  // a crescent, and in it a flame that nothing causes
  alghazali:c=>({tip:.385,
    made:[rod(.009,.014,-.09,.315,0x2a1512),hoop(.016,.005,.03,GOLD),hoop(.014,.004,.29,GOLD),hoop(.058,.009,.375,GOLD,0,0,PI*1.3,PI*.85)],
    glows:[[new T.SphereGeometry(.025,10,8),c[0],at(0,.365,0)],[new T.ConeGeometry(.0225,.075,10),c[0],at(0,.409,0)],ball(.014,.368,c[1])]}),
  // carved from a tent pole; four crowns on it, each smaller than the one before, and an ember that outlives them
  ibnkhaldun:c=>({tip:.375,
    made:[rod(.01,.015,-.1,.33,0x6b3f1e),hoop(.017,.005,-.05,GOLD),hoop(.016,.004,.02,0x8f2130),hoop(.0155,.004,.034,0x8f2130),
      ...[[.034,.15],[.029,.2],[.024,.245],[.019,.285]].flatMap(([r,y],j)=>[hoop(r,.0045,y,j%2?BRONZE:GOLD),...ring(5,g=>[new T.ConeGeometry(.006,.02,4),j%2?BRONZE:GOLD,at(r*Math.cos(g+j),y+.012,r*Math.sin(g+j))])])],
    glows:[[new T.SphereGeometry(.026,10,8),c[0],at(0,.355,0)],[new T.ConeGeometry(.022,.075,9),c[0],at(0,.4,0)],ball(.014,.362,c[1])]}),
  // a professor's pen
  amo:c=>({tip:.385,
    made:[rod(.0095,.0135,-.1,.27,0x141216,12),hoop(.0145,.004,-.08,GOLD),hoop(.012,.004,.12,0xcfd6dd),hoop(.012,.004,.135,0xcfd6dd),rod(.016,.012,.265,.292,GOLD,12),
      [new T.ConeGeometry(.024,.1,4),GOLD,at(0,.338,0,0,PI/4,0,1,1,.42)]],
    glows:[[new T.OctahedronGeometry(.03),c[1],at(0,.395,0,0,0,0,.42,1.35,.42)],[new T.OctahedronGeometry(.03),c[0],at(0,.395,0,0,0,PI/2,.34,1,.34)],ball(.013,.395,c[1])]}),
  // a bronze pointer with a cone on it, already cut in the interesting places
  hypatia:c=>({tip:.36,
    made:[rod(.008,.012,-.1,.28,0xa9793f,10),hoop(.014,.0045,-.03,0x2f7f6c),hoop(.013,.004,.05,GOLD),hoop(.05,.0045,.285,GOLD),hoop(.034,.0035,.33,GOLD,PI/2-.42),hoop(.019,.003,.372,GOLD),
      ...ring(4,g=>[new T.CylinderGeometry(.0024,.0024,.148,4),GOLD,at(.025*Math.cos(g),.354,.025*Math.sin(g),-.345*Math.sin(g),0,.345*Math.cos(g))])],
    glows:[[new T.ConeGeometry(.036,.11,18),c[0],at(0,.343,0)],ball(.013,.428,c[1])]}),
  plain:c=>({tip:.36,made:[rod(.009,.014,-.09,.34,EBONY),hoop(.016,.005,.21,GOLD)],glows:[ball(.026,.36,c[1])]})
};

// A soft round light. Every wand shares the picture.
let blur;
function softLight(){
  if(blur)return blur;
  const n=64,data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const d=Math.min(1,Math.hypot((i%n+.5)/n*2-1,((i/n|0)+.5)/n*2-1));
    data.set([255,255,255,255*(.75*Math.exp(-9*d*d)+.25*Math.exp(-2.5*d))*(1-d*d)],i*4);
  }
  blur=new T.DataTexture(data,n,n);blur.magFilter=blur.minFilter=T.LinearFilter;blur.needsUpdate=true;
  return blur;
}

export function arm(world,h,model,id,side){
  const colours=COLOURS[id]||PLAIN;
  let hand=null;
  model.traverse(b=>{if(b.isBone&&b.name===wandHand(id)+'Hand')hand=b;});
  if(!hand)return null;
  model.updateWorldMatrix(true,true);
  const s=hand.getWorldScale(new T.Vector3());
  const {made,glows,tip:height}=(WANDS[id]||WANDS.plain)(colours),wand=new T.Group();wand.name='Wand of '+id;
  const body=welded(made,{metalness:.35,roughness:.45}),light=welded(glows);
  // its head burns: pale at heart, the colour is in the light around it
  {const k=light.geometry.attributes.color;for(let i=0;i<k.count*k.itemSize;i++)if(i%k.itemSize<3)k.array[i]+=(1-k.array[i])*.5;}
  light.material.dispose();light.material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const tip=new T.Object3D();tip.position.y=height;
  const halo=new T.Sprite(new T.SpriteMaterial({map:softLight(),color:colours[0],transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  halo.raycast=()=>{};tip.add(halo);
  wand.add(body,light,tip);
  // the hand bone carries the rig's own units; undo its scale so the wand has the same size on every philosopher
  const size=1.1;
  wand.scale.set(size/s.x,size/s.y,size/s.z);
  let grip=null;model.traverse(o=>{grip||=o.userData.hands?.[wandHand(id)]});
  if(grip?.shaft){ // through the closed fingers (grip.js), the wand's own front turned the way the palm faces
    const y=new T.Vector3(...grip.shaft),x=new T.Vector3(...grip.n),z=x.clone().cross(y).normalize();
    wand.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x.crossVectors(y,z),y,z));wand.position.fromArray(grip.hold);
  }else wand.position.y=.075/s.y;
  hand.add(wand);
  // what the brush needs to know about the caster
  const me={id,colours,tip:new T.Vector3(),seat:new T.Vector3(),size:1,star:1};
  let busy=0,next=2.5+((id.charCodeAt(0)*.37)%2),flare=0;
  function target(){
    const own=[...world.figs.values()].filter(f=>f.unit&&!f.dead&&f.side===(side?'B':'A')&&f.g.visible);
    return own.length?own[Math.floor(Math.random()*own.length)]:null;
  }
  model.getWorldPosition(me.seat);
  const self={wand,gesture:null,
    cast(t,f=target()){
      if(!f||world.still||!world.battleLight)return false;
      tip.getWorldPosition(me.tip);
      world.battleLight.sign(drawCast,me,{at:me.tip,life:LIFE,col:colours[0],target:f});
      busy=t+LIFE;flare=t;self.gesture?.(t,f);
      return true;
    },
    // a cast that has been earned: sooner than the clock would have it, but never over the last one
    due(t){if(t>busy&&self.cast(t))next=t+6+3*Math.random();},
    react(event,t){
      if(world.still||!world.battleLight)return;
      tip.getWorldPosition(me.tip);model.getWorldPosition(me.seat);flare=t;
      if(event==='loss')world.battleLight.sign(drawFizzle,me,{at:me.tip,life:1.3,col:colours[0]});
      else world.battleLight.sign(drawFlourish,me,{at:me.tip,life:event==='win'?3.2:2.2,col:colours[0]});
      next=Math.max(next,t+3);
    },
    tick(t){
      if(world.battle&&!world.battle.over&&!world.still&&t>next&&t>busy&&self.cast(t))next=t+6+3*Math.random();
      tip.getWorldPosition(me.tip);
      const warm=flare&&t-flare<1.4?Math.sin((t-flare)/1.4*PI):0;
      halo.scale.setScalar(.34+.03*Math.sin(t*3.1)+.3*warm);
    },
    dispose(){
      hand.remove(wand);
      for(const m of [body,light]){m.geometry.dispose();m.material.dispose();}
      halo.material.dispose();
    }
  };
  self.tick(world.still?0:world.clock?.elapsedTime||0);
  return self;
}
