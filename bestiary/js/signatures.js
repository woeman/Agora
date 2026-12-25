// Every creature fights like itself (Will, Dec 25). This file runs the moves; js/signatures/*.js describe them, one entry
// per creature: how it throws its body into a blow and a spell, what mark the blow leaves, how it takes a hit, how it dies.
//
// It is all drawing. The simulation, its random numbers, its clock and the moment a blow lands are never read back from
// here. And it is cheap: poses are a few numbers added to the figure once a frame, and every mark goes into the two
// meshes nocturne-effects.js already draws, so a new move adds no mesh, no material, no light and no shader.
import {Vector3,Quaternion} from 'three';
import {flying} from './signatures/flying.js';
import {beasts} from './signatures/beasts.js';
import {spirits} from './signatures/spirits.js';
import {africa} from './signatures/africa.js';

export const signatures={...flying,...beasts,...spirits,...africa};
export const signatureOf=f=>signatures[f?.cid];

import {clamp,ease} from './signatures/moves.js';
const PACE=1.3; // a death is over, gate and all, before the round is
const FALL={T:1.15,gate:.42,sink:.55};

// The offsets a pose writes. One object is shared by every figure, so posing makes no garbage.
//   x y z    metres in the figure's own frame: x to its side, y up, z forward, towards its foe
//   rx ry rz radians: rx pitches it forward, ry turns it, rz rolls it
//   scale    whole-body size, for creatures that shrink away as they die
//   turn(bone, axis, angle)  bends one joint about 'x', 'y' or 'z' of the figure, on top of the clip that is playing
const o={x:0,y:0,z:0,rx:0,ry:0,rz:0,scale:1,f:null,turn(name,axis,angle){
  if(!angle)return;
  const bone=boneOf(o.f,name);if(!bone?.parent)return;
  const list=o.f.bent||=[];
  let was=null;
  for(let i=0;i<list.n;i++)if(list[i].bone===bone){was=list[i];break}
  if(!was){
    list.n??=0;
    was=list[list.n]||=({bone:null,q:new Quaternion()});list.n++;
    was.bone=bone;was.q.copy(bone.quaternion);
  }
  // The joint's parent as it stood in the last drawn frame, against the figure's own frame.
  bone.parent.matrixWorld.decompose(_p,_q,_s);
  _q.invert().multiply(_f);
  _v.copy(AXES[axis]).applyQuaternion(_q);
  bone.quaternion.premultiply(_t.setFromAxisAngle(_v,angle));
}};
const AXES={x:new Vector3(1,0,0),y:new Vector3(0,1,0),z:new Vector3(0,0,1)};
const _p=new Vector3(),_s=new Vector3(),_v=new Vector3(),_q=new Quaternion(),_f=new Quaternion(),_t=new Quaternion();
function boneOf(f,name){
  if(!f.joints || f.joints.mixer!==f.mixer){ // a stand-in picture has no mixer, and no bones either
    f.joints={mixer:f.mixer,map:new Map()};
    f.body.traverse(n=>{if(n.isBone && !f.joints.map.has(n.name))f.joints.map.set(n.name,n)});
  }
  return f.joints.map.get(name);
}
function begin(f){
  o.x=o.y=o.z=o.rx=o.ry=o.rz=0;o.scale=1;o.f=f;
  f.g.getWorldQuaternion(_f);
}
// Keep the pose until the board, and for a flier its flight, have placed the body.
function keep(f){
  const l=f.lay||={};
  l.on=true;l.x=o.x;l.y=o.y;l.z=o.z;l.rx=o.rx;l.ry=o.ry;l.rz=o.rz;l.scale=o.scale;
}
export function settle(f){
  const l=f.lay,b=f.body,s=f.size||1;
  if(!l.on)return;
  l.on=false;
  b.position.x+=l.x*s;b.position.y+=l.y*s;b.position.z+=l.z*s;
  b.rotation.x+=l.rx;b.rotation.y+=l.ry;b.rotation.z+=l.rz;
  const F=f.dead && f.fall;if(!F)return;
  b.scale.setScalar(s*Math.max(.001,l.scale));
  const k=ease((F.t-F.sink)/(F.T-F.sink));
  f.g.position.y=-k*k*(F.d.drop??1.8)*s;f.fade=1-k;
  if(F.t>=F.T){f.g.visible=false;f.fade=0}
}
// Undo the bends before the clip moves on, after anything that bent the joints later has undone its own: three.js only rewrites the joints whose clip value changed.
export function straighten(f){
  const list=f.bent;if(!list?.n)return;
  for(let i=list.n-1;i>=0;i--)list[i].bone.quaternion.copy(list[i].q);
  list.n=0;
}
export function resetSignature(f){straighten(f);if(f.act?.clip)f.act.clip.timeScale=1;f.act=f.hurt=f.fall=null;f.body?.scale.setScalar(f.size||1)}

// An attack or a spell has begun. `contact` is when it lands, in seconds; it is the fight's, and is only read here.
export function begins(board,f,{contact,cast,target,ranged,quiet}){
  const s=signatureOf(f),move=s?.[cast?'cast':'strike'];
  if(!move || board.still || f.dead)return;
  if(f.act?.clip)f.act.clip.timeScale=1;
  f.act={move,t:0,contact:Math.max(.12,contact||.3),ranged:!!ranged,n:f.blows=(f.blows||0)+1,clip:null};
  // A clip whose swing lands later than the fight does winds up quicker, then finishes at its own pace.
  const swing=move.lands?.[f.active?.getClip().name];
  if(swing){f.act.clip=f.active;f.active.timeScale=swing/f.act.contact}
  if(cast && move.draw && !quiet)board.battleLight?.sign(move.draw,f,{life:Math.max(.3,(contact||.3)+(move.after??.5)),contact:contact||.3,follow:true,target,col:s.col});
}
// The mark an ordinary blow leaves, and the way the one it hit takes it. Returns true if it drew the mark.
export function lands(board,source,f,p,{spell,crit,power,heading}){
  const fx=board.battleLight,s=signatureOf(source),mine=signatureOf(f);
  if(!fx || board.still)return false;
  const mark=spell?s?.cast?.mark:s?.strike?.mark;
  if(mark)fx.sign(mark,f,{at:p,life:s[spell?'cast':'strike'].life??.5,heading,crit,power,col:s.col,blow:source.blows||0});
  if(mine?.hit){
    if(!f.hurt || f.hurt.t>f.hurt.T*.45 || crit)
      f.hurt={t:0,T:mine.hit.T??.42,power:clamp(power*5+(crit?.45:0)+.25),side:(f.hits=(f.hits||0)+1)%2?1:-1};
    const now=board.clock.elapsedTime;
    if(mine.hit.draw && (crit || !(now-f.shedAt<.4))){f.shedAt=now;fx.sign(mine.hit.draw,f,{at:p,life:mine.hit.life??.55,heading,crit,power,col:mine.col})}
  }
  return !!mark;
}
// How far a knock carries this one: a mountain barely rocks, a wisp is thrown.
export const give=f=>signatureOf(f)?.hit?.give??1;

// A champion has fallen. Its own death plays, then the gates of hell open under it and take it (Will, Dec 13).
export function falls(board,f){
  const d=signatureOf(f)?.death;
  if(!d || board.still)return false;
  if(f.act?.clip)f.act.clip.timeScale=1;
  f.act=f.hurt=null;f.slump=0;
  f.fall={d,t:0,T:d.T??FALL.T,gate:d.gate??FALL.gate,sink:d.sink??FALL.sink,side:Math.random()<.5?-1:1,open:false,air:f.air?d.air??.27:0};
  // A death clip that takes its time is played so that the body is down before the floor opens.
  if(d.lands && f.acts?.death)f.acts.death.timeScale=Math.max(1,d.lands*PACE/f.fall.sink);
  if(d.draw)board.battleLight?.sign(d.draw,f,{life:d.life??f.fall.T,follow:true,falling:f.fall,col:signatureOf(f).col});
  return true;
}
export const fallTime=f=>(f.fall?.air||.27)/(f.fall?PACE:1);

// Once a frame for each figure, straight after its clip. Bends its joints; settle() then moves the body.
export function perform(board,f,dt){
  if(f.fall && f.dead)return dying(board,f,dt);
  const a=f.act,h=f.hurt;
  if(!a && !h)return;
  if(f.dead || board.still || !board.battle){if(a?.clip)a.clip.timeScale=1;f.act=f.hurt=null;return}
  begin(f);
  if(a){
    a.t+=dt;
    // p runs 0 to 1 up to the moment the blow lands, then 1 to 2 as the creature recovers
    const back=a.move.recover??.45,p=a.t<a.contact?a.t/a.contact:1+(a.t-a.contact)/back;
    if(a.clip && p>=1){a.clip.timeScale=1;a.clip=null}
    if(p>=2)f.act=null;else a.move.pose?.(p,o,a);
  }
  if(h){
    h.t+=dt;
    if(h.t>=h.T)f.hurt=null;else signatureOf(f).hit.pose?.(h.t/h.T,o,h);
  }
  keep(f);
}
function dying(board,f,dt){
  const F=f.fall;
  F.t+=dt*PACE; // the board already slows the clock for a round's last blow
  const t=F.t;
  if(!F.open && t>=F.gate){F.open=true;board.battleLight?.gate(f,(F.T-F.gate)/PACE+.15)}
  begin(f);
  F.d.pose?.(clamp(t/F.T),o,F,t);
  keep(f);
}
