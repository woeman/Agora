// Each philosopher holds a wand and casts in the colours of their own portrait (Will's queue, Dec 18). The wand is
// drawn in code and held in the gesturing hand; its tip glows. While a fight runs, the philosopher sends a stream of
// glowing motes from the tip to one of their own side's champions every few seconds (the counsel at work), and casts
// at once when they react to a choice, a win or an upgrade. All of it is visual; no rule, stat or random number changes.
import * as T from 'three';
import {airPoint} from './winged-flight.js';

// Colours picked from each painting (art/p): the glow, and a pale core for the brightest motes.
export const WAND_COLOURS={
  socrates:[0x3f7bff,0xe8f0ff], plato:[0xb07ae8,0xf3e6ff], aristotle:[0x4fd68a,0xf0e3a0],
  diogenes:[0xffb347,0xfff0c8], confucius:[0xe0463e,0xf6cf6a], descartes:[0x6fb6ff,0xe4f3ff],
  hobbes:[0xb8c6d4,0xd94a3a], kant:[0x7d8cff,0xe6e8ff], nietzsche:[0xd23a4a,0xffd27a],
  ibnsina:[0x5f7dff,0xffe2a6], alfarabi:[0x35c48a,0xffe9a8], alghazali:[0x9a6cf0,0xf0e6ff]
};
const RAISED={confucius:'Left',plato:'Left',diogenes:'Left'};
const MOTES=26, tmp=new T.Vector3(), s=new T.Vector3();

export function arm(world,h,model,id,side){
  const [glow,core]=WAND_COLOURS[id]||[0xbfe0ff,0xffffff];
  let hand=null;
  model.traverse(b=>{if(b.isBone&&b.name===(RAISED[id]||'Right')+'Hand')hand=b;});
  if(!hand)return null;
  model.updateWorldMatrix(true,true);
  hand.getWorldScale(s);
  const wand=new T.Group();wand.name='Wand of '+id;
  const wood=new T.Mesh(new T.CylinderGeometry(.009,.015,.36,7),new T.MeshStandardMaterial({color:0x2a1d16,roughness:.55,metalness:.15}));
  wood.position.y=.12;wand.add(wood);
  const band=new T.Mesh(new T.TorusGeometry(.016,.005,5,12),new T.MeshStandardMaterial({color:0xc9a45a,metalness:.8,roughness:.3}));
  band.rotation.x=Math.PI/2;band.position.y=.21;wand.add(band);
  const tip=new T.Mesh(new T.SphereGeometry(.024,10,8),new T.MeshBasicMaterial({color:core,toneMapped:false}));
  tip.position.y=.305;wand.add(tip);
  const halo=new T.Mesh(new T.SphereGeometry(.045,12,8),new T.MeshBasicMaterial({color:glow,transparent:true,opacity:.38,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  tip.add(halo);
  // the hand bone carries the rig's own units; undo its scale so the wand has the same size on every philosopher
  wand.scale.set(1/s.x,1/s.y,1/s.z);
  wand.rotation.set(.6,0,.35);
  wand.position.y=.075/s.y; // from the palm, not the wrist
  hand.add(wand);
  const motes=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:glow,transparent:true,opacity:.9,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),MOTES);
  motes.frustumCulled=false;motes.visible=false;motes.count=MOTES;world.S.add(motes);
  for(let i=0;i<MOTES;i++)motes.setColorAt(i,new T.Color(i%3?glow:core));
  const from=new T.Vector3(),to=new T.Vector3(),mid=new T.Vector3(),o=new T.Object3D();
  let cast=null,next=2.5+((id.charCodeAt(0)*.37)%2);
  function target(){
    const own=[...world.figs.values()].filter(f=>f.unit&&!f.dead&&f.side===(side?'B':'A')&&f.g.visible);
    return own.length?own[Math.floor(Math.random()*own.length)]:null;
  }
  function begin(t,f){
    if(!f||world.still)return;
    tip.getWorldPosition(from);
    cast={t0:t,f};
  }
  const self={wand,motes,
    react(t){begin(t,target())},
    tick(t){
      halo.scale.setScalar(1+.2*Math.sin(t*3.1)+(cast?.35:0));
      const live=world.battle&&!world.battle.over&&!world.still;
      if(live&&!cast&&t>next){begin(t,target());next=t+5+3*Math.random();}
      if(!cast){motes.visible=false;return;}
      const k=(t-cast.t0)/1.1,f=cast.f;
      if(k>=1.25||!world.figs.has(f.key)){cast=null;motes.visible=false;return;}
      tip.getWorldPosition(from);airPoint(f,to,.6);
      mid.lerpVectors(from,to,.5);mid.y+=1.2+.2*from.distanceTo(to);
      motes.visible=true;
      for(let i=0;i<MOTES;i++){
        const p=Math.min(1,Math.max(0,k*1.15-i*.012)),q=1-p;
        o.position.set(q*q*from.x+2*q*p*mid.x+p*p*to.x,q*q*from.y+2*q*p*mid.y+p*p*to.y,q*q*from.z+2*q*p*mid.z+p*p*to.z);
        o.position.x+=.05*Math.sin(i*2.1+t*9);o.position.y+=.05*Math.cos(i*1.7+t*8);
        const r=(p<=0||k>1.15&&p>=1)?0:(.045-.0012*i)*(p>=1?Math.max(0,1-(k-1)*5):1);
        o.scale.setScalar(Math.max(0,r));o.updateMatrix();motes.setMatrixAt(i,o.matrix);
      }
      motes.instanceMatrix.needsUpdate=true;
      if(!cast.landed&&k>=1){cast.landed=true;world.ringFx?.(f,'#'+glow.toString(16).padStart(6,'0'),.7);}
    },
    dispose(){hand.remove(wand);world.S.remove(motes);motes.dispose();}
  };
  return self;
}
