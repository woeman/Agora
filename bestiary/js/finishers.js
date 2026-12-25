// Finishing moves (Will, Dec 25: "three-star spectacle"). When a three-star creature lands a killing blow the fight holds
// its breath, the creature's own finishing move fills the picture, and its victim falls as it lands.
//
// All of it is drawing. The battle is only held between two of its steps, never read back or changed, so every fight ends
// exactly as it would have. Each move is a short film (js/finishers/reels.js), shown by one sheet (film.js).
//
// When: every three-star creature gets one a fight, never two within a few seconds. With one foe left standing it is kept
// for the blow that ends the round. A tap cuts it short. With reduced motion, or a skipped fight, there are none, and a
// film that has not arrived yet is never waited for: its victim falls the ordinary way.
import {Vector3,VideoTexture,LinearFilter,NoColorSpace} from 'three';
import {byId} from './data.js';
import {begins,signatureOf} from './signatures.js';
import {createFilm,LAYER} from './finishers/film.js';
import {finishers} from './finishers/reels.js';
import {createStage,HIT,END,OPEN,SHUT,clamp,ease,rnd,TAU} from './finishers/stage.js';
export {HIT,END,finishers};

const APART=5,MOST=3;      // seconds of fighting between two, and how many in a fight besides the one that ends it
const KEPT=8;             // films held ready at once
const PATIENCE=3;          // a blow that was promised and never landed is forgotten after this long

export function createFinishers(board){
  const stage=createStage(),mid=new Vector3(),lean=new Vector3(),view=new Vector3();
  const reels=new Map();
  let film=null;
  let on=null,due=null,battle=null,spent=new Set(),lastAt=-99,count=0,card=null;
  let time=0;const now=()=>time;      // the board's own time: a blow lands by it, however slow the device

  // A film is fetched whole when its three-star creature takes the floor, long before it can kill anything, and shown its
  // first frame then, so that nothing is loaded, decoded or uploaded for the first time in the middle of a fight.
  function prepare(cid){
    if(!finishers[cid] || board.still)return null;
    const old=reels.get(cid);
    if(old){reels.delete(cid);reels.set(cid,old);return old}      // the last one used is the last one dropped
    const reel={...finishers[cid],cid,ready:false,gone:false,texture:null,video:null,url:''};reels.set(cid,reel);
    if(!film){
      film=createFilm(board.S);board.warm?.(film.mesh);
      board.S.traverse(o=>{if(o.isLight)o.layers.enable(LAYER)});   // the court's lights stay as they are while it plays
    }
    makeRoom();
    fetch((board.base||'')+'art/finishers/'+cid+'.mp4').then(r=>r.ok?r.blob():Promise.reject(r.status)).then(async blob=>{
      if(reel.gone)return;
      board.onReel?.(cid,await blob.arrayBuffer());
      const v=reel.video=document.createElement('video');
      Object.assign(v,{muted:true,playsInline:true,preload:'auto'});v.setAttribute('playsinline','');
      v.src=reel.url=URL.createObjectURL(blob);
      await v.play();v.pause();                                    // some phones load nothing until a film has been played
      await rewind(v);
      if(reel.gone)return;
      const t=reel.texture=new VideoTexture(v);
      t.colorSpace=NoColorSpace;t.generateMipmaps=false;t.minFilter=LinearFilter;
      board.R?.initTexture?.(t);reel.ready=true;
    }).catch(()=>drop(reel));                                      // tried again the next time it is asked for
    return reel;
  }
  const rewind=v=>new Promise(done=>{
    if(!v.currentTime && v.readyState>1)return done();
    v.addEventListener('seeked',done,{once:true});v.currentTime=0;
  });
  function drop(reel){
    if(reel.gone)return;
    reel.gone=true;reel.ready=false;if(reels.get(reel.cid)===reel)reels.delete(reel.cid);
    board.onReel?.(reel.cid,null);
    reel.texture?.dispose();
    if(reel.video){reel.video.pause();reel.video.removeAttribute('src');reel.video.load()}
    if(reel.url)URL.revokeObjectURL(reel.url);
  }
  function makeRoom(){
    if(reels.size<=KEPT)return;
    const here=new Set([...board.figs?.values?.()||[]].filter(f=>f.star===3).map(f=>f.cid));
    for(const reel of [...reels.values()].slice(0,-1)){
      if(reels.size<=KEPT)return;
      if(!here.has(reel.cid) && reel!==on?.reel)drop(reel);
    }
  }

  // A champion is about to fall. Is it a three-star's doing, and is this the moment for it?
  function plan(f){
    const B=board.battle,u=f?.unit;
    if(B!==battle){battle=B;spent=new Set();lastAt=-99;count=0;due=null}
    if(!B || board.still || board.noFinishers || on || coming() || !board.battleLight || !u || u.slainBy==null)return null;
    const a=board.byUid(u.slainBy);
    if(!a || a.star!==3 || a.dead || a===f || !reels.get(a.cid)?.ready)return null;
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
    const art=finishers[a.cid],reel=reels.get(self.showAs||a.cid);
    if(!reel?.ready || a.dead || board.byUid(a.unit?.uid)!==a || !a.g.visible)return false;
    const speed=Math.min(4,board.playbackRate||1);
    on={a,v,art,reel,sound:false,stuck:false,falls:[fall],t:0,dt:0,rate:1+(speed-1)*.35,hit:false,col:art.col||signatureOf(a)?.col||0xffd27a};
    board.hitStop=board.slowMo=0;
    const turn=v.g.position.clone().sub(a.g.position);
    a.lunge=a.knock=0;a.faceT=.6;
    if(a!==v && turn.lengthSq()>.01)a.lungeDir=turn.setY(0).normalize();
    a.combat?.aim?.(v);
    play?.(a,a.acts?.cast?'cast':'attack');
    begins(board,a,{contact:HIT,cast:true,target:v,quiet:true});
    stage.seed=(Number(a.unit?.uid)||1)*3.7;
    title(a,art);
    const mine=on;
    reel.video.playbackRate=on.rate;
    reel.video.play()?.catch?.(()=>{mine.stuck=true});            // a phone saving its battery may refuse: tick() turns the pages
    board.onFinisher?.('begin',a,v);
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
    board.onFinisher?.('land',on.a,on.v);
    for(const fall of on.falls)fall();
    board.hitStop=board.slowMo=0;   // this is the slow motion
    board.jolt=Math.max(board.jolt||0,.32);
  }
  function end(){
    if(!on)return;
    if(!on.hit)land();
    board.hitStop=board.slowMo=0;
    close();
  }
  function close(){
    const v=on.reel.video;on=null;
    v.pause();v.currentTime=0;                                     // ready for the next fight
    film?.hide();show(false);board.onFinisher?.('over');
  }
  // Called at the head of every frame. Returns how fast the rest of the world may move, or null to leave it alone.
  function tick(dt){
    time+=dt;
    if(!on)return null;
    if(board.battle!==battle){close();return null}
    // The film leads and the fight follows it, so that the blow is felt on the frame that shows it.
    const v=on.reel.video;
    on.dt=dt*on.rate;
    if(on.stuck){if(!v.seeking && on.t-v.currentTime>.08)v.currentTime=on.t}
    else{
      const ahead=v.currentTime-on.t;
      on.dt=ahead>.2?ahead:on.dt*Math.max(.4,Math.min(1.6,1+ahead*4));     // a device that can't keep up skips frames, not the beat
    }
    on.t+=on.dt;
    if(!on.sound && (v.currentTime>0 || on.t>.15)){on.sound=true;board.onFinisher?.('sound',on.a,on.v,{at:on.t,rate:on.rate})}
    if(!on.hit && on.t>=HIT)land();
    if(on.t>=END){end();return null}
    return on.hit?on.dt*(.3+.6*clamp((on.t-HIT)/(END-HIT))):0;
  }
  // The two of them keep their own time.
  // It can begin halfway through a frame, before tick() has run: until then dt is 0, never undefined.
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
  function draw(glow,camera){
    const s=stage,{a,v}=on;
    s.open(camera,glow);
    s.find(view.copy(a.g.position).setY(.6*a.size),camera,s.from);
    s.find(view.copy(v.g.position).setY(.45*v.size),camera,s.at);
    s.t=on.t;s.lite=!!board.lite;s.dir=s.at.x-s.from.x<-.02?-1:1;
    film.show(s,on.reel,on.col);
    embers(s,on.col);
  }
  // Sparks torn off the burning edge, and thrown from the blow.
  function embers(s,col){
    const n=s.lite?26:54;
    for(let i=0;i<n;i++){
      const life=.7+.9*rnd(i+3),t=(s.t*.9+rnd(i*3.3)*life)%life,k=t/life,x0=(rnd(i*7.7)*2-1)*s.W*1.1,y0=-1.15+rnd(i*5.9)*1.1;
      const x=x0+Math.sin(t*5+i)*.05+t*.22*s.dir,y=y0+t*(.7+.9*rnd(i)),z=.004+.008*rnd(i*2.1);
      s.line(x,y,x-.03*s.dir*rnd(i),y-.02-.05*rnd(i*9),z,.001,col,.9*Math.sin(k*3.14)*ease(s.t/.4)*ease((END-s.t)/.4));
    }
    const u=s.t-HIT;
    if(u>0&&u<.7)for(let i=0;i<n;i++){
      const b=rnd(i*4.4)*TAU,v=(.5+2.2*rnd(i*6.1))*(1-Math.exp(-u*4)),l=.05+.16*rnd(i)*Math.exp(-u*4);
      const x=s.at.x+Math.cos(b)*v,y=s.at.y+Math.sin(b)*v-u*u*.6;
      s.line(x-Math.cos(b)*l,y-Math.sin(b)*l,x,y,.001,.009,col,1-u/.7);
    }
  }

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
  const self={showAs:null,plan,prepare,begin,holds,tick,clock,closer,end,
    draw,
    cancel(){due=null;if(on){const falls=on.hit?[]:on.falls;close();for(const fall of falls)fall()}},
    get on(){return !!on},
    // The film hides everything else, which then need not be drawn: that is what keeps it smooth on a phone.
    get covers(){return !!on && !!board.S && on.t>OPEN && on.t<END-SHUT},
    get age(){return on?.t??0},
    get coming(){return coming()}};
  return self;
}
