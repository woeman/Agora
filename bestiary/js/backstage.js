// A fight used to open on a frozen picture: for each champion new to the screen the browser built its shaders, sent its
// textures and geometry to the graphics card and drew it, all in one frame (0.9 s for a late round, measured Dec 24).
// Compiling the bare model ahead of time (Board.warm) wasn't enough, because a champion only gets its rank's metals,
// flames and plinth when it takes the stage. So each model now has a dress rehearsal while you plan: one complete
// champion is put together out of sight, compiled, and sent to the graphics card a few pieces per frame.
import * as T from 'three';
import {skinClone} from './pose.js';
import {wear,shed,setLevel} from './detail.js';
import {join,part} from './joined-parts.js';

const WINGS=new T.Vector3(0,-60,60);   // below the floor and behind the seats
const LAYER=5;                         // only the rehearsal's own camera sees this layer
const BYTES=6e6, BYTES_IN_FIGHT=2.5e6; // sent to the graphics card per frame
const GIVE_UP=6000;                    // a champion never waits longer than this to appear

const pictureBytes=t=>{const i=t.image;return i?.width?i.width*i.height*5.3:0};
function costume(root){
  const parts=[],pictures=new Set();
  root.traverse(o=>{
    if(!o.layers.mask || (!o.isMesh && !o.isPoints && !o.isSprite && !o.isLine))return; // a plinth's pieces are only handles (plinths.js)
    parts.push(o);
    for(const m of [o.material].flat()){
      if(!m)continue;
      for(const v of Object.values(m))if(v?.isTexture)pictures.add(v);
      for(const u of Object.values(m.uniforms||{}))if(u?.value?.isTexture)pictures.add(u.value);
    }
  });
  return {parts,pictures:[...pictures].filter(t=>!t.isRenderTargetTexture && !t.isCompressedTexture && !t.isVideoTexture && t.image)};
}

export function createBackstage(board){
  const queue=[],camera=new T.PerspectiveCamera(40,1,.1,40),sent=new WeakSet(),met=new WeakSet();
  const shaderOf=m=>m && board.R.properties?.get(m).currentProgram;
  camera.position.copy(WINGS).add(new T.Vector3(0,1,6));camera.lookAt(WINGS);camera.layers.set(LAYER);
  let now=null,seen=0,timer=0;
  const size=new T.Vector4(),scissor=new T.Vector4();

  // Put the champion together. A philosopher, or a model that only appears mid-spell, goes on as it is.
  function dress(job){
    const {m,key,cid,star,night,whole,echo}=job;
    let f;
    if(whole){
      f=board.figure({key:'~'+key,cid,star,side:'A',zone:'board',c:0,r:0});
      f.el.remove();
      Object.assign(f,{night,modelKey:key,slot:{zone:'board',c:0,r:0},unit:null,dead:false,yaw:0});
      f.to=WINGS.clone();
      board.figs.set(f.key,f);
      try{board.swap(f)}finally{board.figs.delete(f.key)}
    }else{
      const g=new T.Group(),body=new T.Group(),copy=skinClone(m.scene);
      copy.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
      g.add(body);body.add(copy);board.S.add(g);f={g,body};wear(f,copy,m.detail);
      if(echo)join(Object.assign(f,{cid,star,night,nasEcho:true}),copy,m);
    }
    job.f=f;f.g.position.copy(WINGS);
    setLevel(f,2);
    Object.assign(job,costume(f.g));
    f.g.traverse(o=>{if(o.layers.mask)o.layers.set(LAYER);o.frustumCulled=false});
    for(const o of job.parts){for(let p=o.parent;p && p!==f.g.parent;p=p.parent)p.visible=true;o.visible=false;}
    if(f.detail?.shade)job.parts=job.parts.filter(o=>o!==f.detail.shade);
    job.ready=false;
    board.warm(f.g).then(()=>{job.ready=true});
  }
  function strike(job){
    const f=job.f;job.f=null;
    if(!f)return;
    if(job.whole)board.dropFigure(f);else{part(f);shed(f);f.g.removeFromParent()}
    f.g.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose()});
  }
  function finish(job){
    if(job.done)return;job.done=true;
    try{strike(job)}catch(error){console.warn('Rehearsal left something behind',error)}
    if(now===job)now=null;
    job.resolve();
  }
  // Draw a few parts into one pixel, just before the real frame paints over it.
  function show(list){
    const R=board.R,f=now.f;
    board.S.traverse(o=>{if(o.isLight)o.layers.enable(LAYER)});
    for(const o of list)o.visible=true;
    R.getViewport(size);R.getScissor(scissor);const cut=R.getScissorTest(),bg=board.S.background;
    board.S.background=null;
    try{
      R.setScissorTest(true);R.setScissor(0,0,1,1);
      board.understudy=f;
      R.render(board.S,camera);
    }finally{
      board.understudy=null;board.S.background=bg;
      R.setViewport(size);R.setScissor(scissor);R.setScissorTest(cut);
      for(const o of list)o.visible=false;
    }
  }
  function step(){
    if(!now){
      now=queue.shift();if(!now)return false;
      try{dress(now)}catch(error){console.warn('Could not rehearse',now.key,error);finish(now)}
      return false;
    }
    let left=board.battle?BYTES_IN_FIGHT:BYTES;
    while(now.pictures.length && left>0){
      const t=now.pictures.pop();
      if(sent.has(t.source))continue;
      sent.add(t.source);left-=pictureBytes(t);
      try{board.R.initTexture(t)}catch{/* drawn later, the ordinary way */}
    }
    if(left<=0 || !now.ready)return false;
    // The first drawing with a new shader waits for the graphics card to finish building it, so meet one new one per frame.
    const list=[];
    let strangers=0;
    while(now.parts.length && left>0){
      const o=now.parts.at(-1),g=o.geometry,news=[o.material].flat().map(shaderOf).filter(p=>p && !met.has(p));
      if(news.length && strangers++)break;
      for(const p of news)met.add(p);
      now.parts.pop();list.push(o);
      if(g && !sent.has(g)){sent.add(g);for(const a of Object.values(g.attributes))if(!sent.has(a)){sent.add(a);left-=a.array?.byteLength||a.data?.array.byteLength||0}}
    }
    const job=now;
    if(list.length)show(list);
    if(!job.parts.length)finish(job);
    return list.length>0;
  }
  function tick(){
    if(!now && !queue.length)return;
    try{step()}catch(error){console.warn('Rehearsal stopped',error);if(now)finish(now)}
  }
  // The board drives this from its own frames. While it isn't drawing, a slow timer does.
  function idle(){
    timer=0;
    if(!now && !queue.length)return;
    if(performance.now()-seen>300){
      tick();
      if(now?.ready)board.paintFrame?.();
    }
    timer=setTimeout(idle,60);
  }
  return {
    // Resolves when the model can take the stage without a stall.
    rehearse(job){
      return new Promise(resolve=>{
        const mine={...job,resolve,pictures:[],parts:[]};
        queue.push(mine);
        setTimeout(()=>{const i=queue.indexOf(mine);if(i>=0)queue.splice(i,1);finish(mine)},GIVE_UP);
        timer||=setTimeout(idle,60);
      });
    },
    // from Board.paintBoard, before the picture is drawn
    tick(){seen=performance.now();tick()},
    get busy(){return !!now||queue.length>0}
  };
}
