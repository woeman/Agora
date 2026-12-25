// Finishing moves (Will, Dec 25: "three-star spectacle"). When a three-star creature lands a killing blow the fight holds
// its breath, the creature's own finishing move fills the picture, and its victim falls as it lands.
//
// All of it is drawing. The battle is only held between two of its steps, never read back or changed, so every fight ends
// exactly as it would have. js/finishers/*.js hold the pictures, one per creature; stage.js is what they are drawn with.
//
// When: every three-star creature gets one a fight, never two within a few seconds. With one foe left standing it is kept
// for the blow that ends the round. A tap cuts it short. With reduced motion, or a skipped fight, there are none.
import {Vector3,VideoTexture,TextureLoader,SRGBColorSpace,LinearFilter} from 'three';
import {byId} from './data.js';
import {begins,signatureOf} from './signatures.js';
import {createFilm} from './finishers/film.js';
import {reelOf} from './finishers/reels.js';
import {createStage,HIT,END,clamp,ease,rnd,TAU} from './finishers/stage.js';
import {mesopotamia} from './finishers/mesopotamia.js';
import {persia} from './finishers/persia.js';
import {arabia} from './finishers/arabia.js';
import {africa} from './finishers/africa.js';
import {north} from './finishers/north.js';
export {HIT,END};

export const finishers={...mesopotamia,...persia,...arabia,...africa,...north};
export const finisherOf=cid=>finishers[cid];
const APART=5,MOST=3;      // seconds of fighting between two, and how many in a fight besides the one that ends it
const PATIENCE=3;          // a blow that was promised and never landed is forgotten after this long

export function createFinishers(board){
  const stage=createStage(),mid=new Vector3(),lean=new Vector3(),view=new Vector3();
  const reels=new Map();
  let film=null;
  let on=null,due=null,battle=null,spent=new Set(),lastAt=-99,count=0,card=null;
  let time=0;const now=()=>time;      // the board's own time: a blow lands by it, however slow the device

  // Pictures are fetched when a three-star creature takes the floor, long before it can kill anything.
  function prepare(cid){
    const r=reelOf(cid);if(!r||reels.has(cid))return reels.get(cid);
    const reel={...r,ready:false,texture:null};reels.set(cid,reel);
    if(!film){film=createFilm(board.S);board.warm?.(film.mesh)}
    const path=(board.base||'')+r.file,good=t=>{
      t.colorSpace=SRGBColorSpace;t.generateMipmaps=false;t.minFilter=LinearFilter;reel.texture=t;
      board.R.initTexture?.(t);reel.ready=true;
    };
    if(r.film){
      const v=reel.video=document.createElement('video');
      Object.assign(v,{muted:true,playsInline:true,preload:'auto',src:path});v.setAttribute('playsinline','');
      v.addEventListener('canplaythrough',()=>reel.ready||good(new VideoTexture(v)),{once:true});
      v.addEventListener('error',()=>reels.delete(cid),{once:true});v.load();
    }else new TextureLoader().load(path,good,undefined,()=>reels.delete(cid));
    return reel;
  }

  // A champion is about to fall. Is it a three-star's doing, and is this the moment for it?
  function plan(f){
    const B=board.battle,u=f?.unit;
    if(B!==battle){battle=B;spent=new Set();lastAt=-99;count=0;due=null}
    if(!B || board.still || board.noFinishers || on || coming() || !board.battleLight || !u || u.slainBy==null)return null;
    const a=board.byUid(u.slainBy);
    if(!a || a.star!==3 || a.dead || a===f || !finishers[a.cid])return null;
    const left=B.units.reduce((n,x)=>n+(x.alive && x.side===f.side?1:0),0),last=B.over && !left;
    if(last?B.t-lastAt<2:left<2 || spent.has(u.slainBy) || count>=MOST || B.t-lastAt<APART)return null;
    spent.add(u.slainBy);lastAt=B.t;count++;
    return due={a,v:f,last,until:now()+PATIENCE};
  }
  const coming=()=>{if(due && now()>due.until)due=null;return !!due};

  // The killing blow has landed. `fall` is what would have happened to the victim now; it happens when the move lands.
  function begin(job,fall,play){
    if(job!==due)return false;
    due=null;
    const {a,v}=job;
    if(a.dead || board.byUid(a.unit?.uid)!==a || !a.g.visible)return false;
    const art=finishers[a.cid],speed=Math.min(4,board.playbackRate||1);
    on={a,v,art,falls:[fall],t:0,rate:1+(speed-1)*.35,hit:false,col:art.col||signatureOf(a)?.col||0xffd27a};
    board.hitStop=board.slowMo=0;
    const turn=v.g.position.clone().sub(a.g.position);
    a.lunge=a.knock=0;a.faceT=.6;
    if(a!==v && turn.lengthSq()>.01)a.lungeDir=turn.setY(0).normalize();
    a.combat?.aim?.(v);
    play?.(a,a.acts?.cast?'cast':'attack');
    begins(board,a,{contact:HIT,cast:true,target:v,quiet:true});
    stage.seed=(Number(a.unit?.uid)||1)*3.7;
    title(a,art);
    const v0=reels.get(a.cid)?.video;if(v0){v0.currentTime=0;v0.playbackRate=on.rate;v0.play().catch(()=>{})}
    board.onFinisher?.('begin',a,v,HIT/on.rate);
    return true;
  }
  // Others the same blow has killed go down with the first.
  function holds(fall){
    if(!on || on.hit)return false;
    on.falls.push(fall);return true;
  }
  function land(){
    if(on.hit)return;
    on.hit=true;
    board.onFinisher?.('land',on.a,on.v,0);
    for(const fall of on.falls)fall();
    board.hitStop=board.slowMo=0;   // this is the slow motion
    board.jolt=Math.max(board.jolt||0,.32);
  }
  function end(){
    if(!on)return;
    if(!on.hit)land();
    on=null;board.hitStop=board.slowMo=0;
    film?.hide();show(false);
  }
  // Called at the head of every frame. Returns how fast the rest of the world may move, or null to leave it alone.
  function tick(dt){
    time+=dt;
    if(!on)return null;
    if(board.battle!==battle){on=null;film?.hide();show(false);return null}
    on.dt=dt*on.rate;on.t+=on.dt;
    if(!on.hit && on.t>=HIT)land();
    if(on.t>=END){end();return null}
    return on.hit?on.dt*(.3+.6*clamp((on.t-HIT)/(END-HIT))):0;
  }
  // The two of them keep their own time.
  const clock=(f,elapsed)=>!on?elapsed:f===on.a?on.dt:f===on.v?on.dt*(on.hit?1:.2):elapsed;

  // The camera leans in for as long as it lasts. Returns the way back, so that no camera mode is ever moved.
  function closer(){
    if(!on || !board.C?.isPerspectiveCamera)return null;
    const C=board.C,k=ease(on.t/.3)*(1-ease((on.t-END+.4)/.4));
    mid.copy(on.a.g.position).lerp(on.v.g.position,.6).setY(.5);
    lean.copy(mid).sub(C.position).multiplyScalar(.15*k);
    C.position.add(lean);C.updateMatrixWorld();
    return ()=>{C.position.sub(lean);C.updateMatrixWorld()};
  }
  function draw(smoke,glow,camera){
    const s=stage,{a,v,art}=on;
    s.open(camera,smoke,glow,board.R?.domElement?.height);
    s.find(view.copy(a.g.position).setY(.6*a.size),camera,s.from);
    s.find(view.copy(v.g.position).setY(.45*v.size),camera,s.at);
    s.t=on.t;s.p=clamp(on.t/HIT);s.q=clamp((on.t-HIT)/(END-HIT));s.lite=!!board.lite;s.col=on.col;
    s.dir=s.at.x-s.from.x<-.02?-1:1;
    s.veil=ease(on.t/.13)*(1-ease((on.t-END+.42)/.42));
    const reel=reels.get(self.showAs||a.cid);
    if(reel?.ready){
      film.show(s,reel,on.col);
      embers(s,on.col);
      return;
    }
    s.wash(art.dusk??0x05040c,.52*(1-.35*s.q));      // a sunlit court has to go down before any light shows on it
    s.dark((s.at.x+s.from.x)/2,(s.at.y+s.from.y)/2,art.dusk??0x05040c,.86);
    s.rush(s.at.x,s.at.y,16,s.p,on.col,.5*(1-s.q*3));
    try{art.draw(s)}
    catch(error){console.warn('Finishing move',a.cid,error);on.art={...art,draw(){}}}
    s.burst(s.at.x,s.at.y,on.col);
    const flash=on.t-HIT;
    if(flash>=0 && flash<.16)s.wash(mix2(on.col),.2*(1-flash/.16),true);   // one soft flash, never a strobe
  }
  // Sparks torn off the burning edge, and thrown from the blow.
  function embers(s,col){
    const n=s.lite?26:54;
    for(let i=0;i<n;i++){
      const life=.7+.9*rnd(i+3),t=(s.t*.9+rnd(i*3.3)*life)%life,k=t/life,x0=(rnd(i*7.7)*2-1)*s.W*1.1,y0=-1.15+rnd(i*5.9)*1.1;
      const x=x0+Math.sin(t*5+i)*.05+t*.22*s.dir,y=y0+t*(.7+.9*rnd(i)),z=.004+.008*rnd(i*2.1);
      s.line(x,y,x-.03*s.dir*rnd(i),y-.02-.05*rnd(i*9),z,.001,col,.9*Math.sin(k*3.14)*ease(s.t/.4),true);
    }
    const u=s.t-HIT;
    if(u>0&&u<.7)for(let i=0;i<n;i++){
      const b=rnd(i*4.4)*TAU,v=(.5+2.2*rnd(i*6.1))*(1-Math.exp(-u*4)),l=.05+.16*rnd(i)*Math.exp(-u*4);
      const x=s.at.x+Math.cos(b)*v,y=s.at.y+Math.sin(b)*v-u*u*.6;
      s.line(x-Math.cos(b)*l,y-Math.sin(b)*l,x,y,.001,.009,col,1-u/.7,true);
    }
  }
  const mix2=c=>((c>>16)+255>>1)<<16|((c>>8&255)+255>>1)<<8|(c&255)+255>>1;

  // ---- the name of the thing, on the page
  function title(a,art){
    const host=board.ov?.parentNode;if(!host || !document.createElement)return;
    if(!card){
      card=document.createElement('div');card.className='finisher';card.setAttribute('aria-hidden','true');
      card.innerHTML='<i></i><i></i><p><small></small><b></b></p>';
    }
    if(card.parentNode!==host){
      host.appendChild(card);
      host.addEventListener('pointerdown',e=>{if(on && !e.target.closest?.('button'))end()},true);
    }
    card.querySelector('small').textContent=(byId[a.cid]?.name||'')+' ★★★';
    card.querySelector('b').textContent=art.title;
    card.style.setProperty('--glow','#'+on.col.toString(16).padStart(6,'0'));
    card.classList.toggle('theirs',a.side!=='A');
    show(true);
  }
  function show(yes){
    if(!card)return;
    card.classList.toggle('on',yes);
    card.parentNode?.classList.toggle('finishing',yes);
  }
  const self={plan,prepare,begin,holds,tick,clock,closer,end,
    draw:(...x)=>on && draw(...x),
    cancel(){due=null;if(on){const falls=on.hit?[]:on.falls;on=null;film?.hide();show(false);for(const fall of falls)fall()}},
    get on(){return !!on},
    get age(){return on?.t??0},
    get coming(){return coming()}};
  return self;
}
