// Explore the same court that the live game uses, without starting a match.
import {Board} from './board.js';
import {OrthographicCamera} from 'three';
import {planningFraming} from './framing.js';

const $=id=>document.getElementById(id), canvas=$('court');
try {
  const board=new Board(canvas,$('overlays'),{deferArena:true});
  const perspective=board.C;
  const tactical=new OrthographicCamera(-4,4,4,-4,.1,80);
  const camera={yaw:-.18,pitch:.35,distance:22};
  let view='explore', moving=!board.still, hidden=document.hidden;
  let pointers=new Map(), previousPinch=null, lastInteraction=performance.now();
  board.setArena('mideast','sapphire-night');
  board.setArenaPhase('preview');
  board.intro=null;board.drift=0;
  board.benchTiles.forEach(t=>t.visible=false);
  for(const o of board.S.children)if(o.isMesh&&Math.abs(o.position.z-5.35)<.01)o.visible=false;

  function pose(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(view==='tactical'){
      const p=planningFraming(w/h);board.C=tactical;
      Object.assign(tactical,{left:p.left,right:p.right,top:p.top,bottom:p.bottom,aspect:w/h});
      tactical.position.fromArray(p.home);tactical.lookAt(...p.look);
      tactical.updateProjectionMatrix();
    }else{
      board.C=perspective;perspective.aspect=w/h;perspective.fov=48;perspective.updateProjectionMatrix();
      // A phone sees more of the height, while the whole court remains framed.
      const distance=camera.distance*(w/h<.8?1.33:1);
      const r=Math.cos(camera.pitch)*distance;
      perspective.position.set(Math.sin(camera.yaw)*r,Math.sin(camera.pitch)*distance,Math.cos(camera.yaw)*r-1.3);
      perspective.lookAt(0,3.2,-2);
    }
    board.C.updateMatrixWorld();
  }
  function paint(){
    // Orbiting a paused view changes which cloud lies in front of the moon.
    board.arena?.lighting?.(board,board.arenaTime ?? 0);
    board.paintFrame();
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    board.R.setSize(w,h,false);pose();paint();
  }
  function setView(next){
    view=next;lastInteraction=performance.now();
    $('scene').dataset.view=view;
    board.setArenaPhase(view==='tactical'?'planning':'preview');
    $('explore').setAttribute('aria-pressed',String(view==='explore'));
    $('tactical').setAttribute('aria-pressed',String(view==='tactical'));
    $('hint').textContent=view==='tactical'?'The same close planning view used in the game':'Drag to look around · pinch or scroll to move closer';
    syncMotion();
    pose();paint();
  }
  function syncMotion(){
    board.still=!moving||hidden;
    $('motion').textContent=moving?'Pause motion':'Animate court';
    canvas.setAttribute('aria-label',`Sapphire Night three-dimensional arena. ${view==='tactical'?'Tactical board view.':'Drag to look around; arrow keys orbit and plus or minus zoom.'}`);
  }
  const frame=board.frame.bind(board);
  let mapVersion=board.arena.tileMap.version;
  board.frame=()=>{
    if(hidden||!moving){
      const t=board.clock.elapsedTime;board.clock.getDelta();board.clock.elapsedTime=t;
      // The generated stone can finish loading after a reduced-motion frame.
      // Repaint once when it changes, without restarting any animation.
      const version=board.arena.tileMap.version;
      if(!hidden&&version!==mapVersion){mapVersion=version;paint();}
      return;
    }
    frame();
  };
  board.onTick=dt=>{
    if(view==='explore'&&moving&&!pointers.size&&performance.now()-lastInteraction>4500){camera.yaw+=dt*.016;pose();}
  };
  $('explore').onclick=()=>setView('explore');
  $('tactical').onclick=()=>setView('tactical');
  $('motion').onclick=()=>{moving=!moving;syncMotion();paint();};
  function touchDistance(){const a=[...pointers.values()];return a.length===2?Math.hypot(a[1].x-a[0].x,a[1].y-a[0].y):null;}
  canvas.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);lastInteraction=performance.now();previousPinch=touchDistance();});
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(view!=='explore')return;
    const pinch=touchDistance();
    if(pinch&&previousPinch)camera.distance=Math.max(12,Math.min(32,camera.distance*previousPinch/pinch));
    else {camera.yaw-=dx*.005;camera.pitch=Math.max(.27,Math.min(1.22,camera.pitch+dy*.004));}
    previousPinch=pinch;lastInteraction=performance.now();pose();paint();
  });
  const release=e=>{pointers.delete(e.pointerId);previousPinch=touchDistance();};
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('wheel',e=>{if(view!=='explore')return;e.preventDefault();camera.distance=Math.max(12,Math.min(32,camera.distance*Math.exp(e.deltaY*.001)));lastInteraction=performance.now();pose();paint();},{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(view!=='explore')return;
    const actions={ArrowLeft:()=>camera.yaw-=.12,ArrowRight:()=>camera.yaw+=.12,ArrowUp:()=>camera.pitch=Math.min(1.22,camera.pitch+.07),ArrowDown:()=>camera.pitch=Math.max(.27,camera.pitch-.07),'+':()=>camera.distance=Math.max(12,camera.distance-1),'-':()=>camera.distance=Math.min(32,camera.distance+1)};
    if(!actions[e.key])return;e.preventDefault();actions[e.key]();lastInteraction=performance.now();pose();paint();
  });
  document.addEventListener('visibilitychange',()=>{hidden=document.hidden;syncMotion();if(!hidden){const t=board.clock.elapsedTime;board.clock.getDelta();board.clock.elapsedTime=t;resize();}});
  new ResizeObserver(resize).observe(canvas);
  syncMotion();resize();$('loading').hidden=true;
  window.__sapphireScene={board,camera,setView,pose,get view(){return view}};
}catch(error){
  console.error('Sapphire court could not open',error);
  $('loading').innerHTML='This view needs WebGL to show the court. <a href="modes/agora.html">Return to Agora</a>.';
}
