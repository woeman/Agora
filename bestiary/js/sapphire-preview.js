// Explore the same court that the live game uses, without starting a match.
import {Board} from './board.js';
import {OrthographicCamera} from 'three';
import {planningFraming} from './framing.js';
import {EXPLORE_VIEWS, exploreCameraPose} from './camera-views.js';
import {reducedMotion} from './display.js';

const $=id=>document.getElementById(id), canvas=$('court');
try {
  const board=new Board(canvas,$('overlays'),{deferArena:true});
  const perspective=board.C;
  const tactical=new OrthographicCamera(-4,4,4,-4,.1,180);
  const camera={yaw:0,pitch:0,distance:0};
  let index=0, view='explore', moving=!board.still, hidden=document.hidden;
  let rotating=false, turn=0, orbitStart=0;
  const pointers=new Map();
  let previousPinch=null;
  board.setArena('mideast','sapphire-night');
  board.setArenaPhase('preview');
  board.intro=null;board.drift=0;
  board.benchTiles.forEach(t=>t.visible=false);
  for(const o of board.S.children)if(o.isMesh&&Math.abs(o.position.z-5.35)<.01)o.visible=false;

  const preset=()=>EXPLORE_VIEWS[index];
  function resetPose(){
    rotating=false;turn=0;
    if(view==='explore'){
      const p=preset();Object.assign(camera,{yaw:p.yaw,pitch:p.pitch,distance:p.distance});
    }
  }
  function pose(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(view==='tactical'){
      const p=planningFraming(w/h);board.C=tactical;
      Object.assign(tactical,{left:p.left,right:p.right,top:p.top,bottom:p.bottom,aspect:w/h});
      tactical.position.fromArray(p.home);tactical.lookAt(...p.look);
      tactical.updateProjectionMatrix();
    }else{
      board.C=perspective;perspective.aspect=w/h;perspective.fov=48;perspective.far=180;
      perspective.updateProjectionMatrix();
      const p=exploreCameraPose(w/h,camera,preset());
      perspective.position.fromArray(p.home);perspective.lookAt(...p.look);
    }
    board.C.updateMatrixWorld();
  }
  function paint(){
    // Looking around a paused view can move a cloud in front of the moon.
    board.arena?.lighting?.(board,board.arenaTime ?? 0);
    board.paintFrame();
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    board.R.setSize(w,h,false);pose();paint();
  }
  function syncControls(){
    board.still=!moving||hidden;
    $('scene').dataset.view=view;
    $('scene').dataset.preset=preset().id;
    $('view').textContent='View: '+preset().label;
    $('view').setAttribute('aria-label','Change camera view, currently '+preset().title);
    $('tactical').setAttribute('aria-pressed',String(view==='tactical'));
    $('orbit').setAttribute('aria-pressed',String(rotating));
    $('orbit').disabled=view==='tactical'||reducedMotion();
    $('orbit').title=reducedMotion()?'Rotation is off with reduced motion':view==='tactical'?'Choose a scenic view to rotate':'Slowly rotate the camera';
    $('motion').textContent=moving?'Pause atmosphere':'Animate court';
    $('hint').textContent=view==='tactical'?'The same close planning view used in the game':preset().title+' · drag to look, pinch or scroll to zoom';
    canvas.setAttribute('aria-label',`Sapphire Night three-dimensional arena. ${view==='tactical'?'Tactical board view.':preset().title+'. Drag to look around; arrow keys orbit and plus or minus zoom.'}`);
  }
  function setPreset(id){
    const next=EXPLORE_VIEWS.findIndex(p=>p.id===id);if(next<0)return;
    index=next;view=preset().id==='board'?'tactical':'explore';
    resetPose();pointers.clear();previousPinch=null;
    board.setArenaPhase(view==='tactical'?'planning':'preview');
    syncControls();pose();paint();
  }
  function setView(next){setPreset(next==='tactical'?'board':'court');}
  function stopRotation(){
    if(!rotating)return;rotating=false;syncControls();
  }
  function rotateStep(dt){
    if(!rotating||hidden||pointers.size||view!=='explore')return false;
    if(reducedMotion()){stopRotation();return false;}
    turn+=Math.max(0,Math.min(.05,dt));
    // A slow bounded arc keeps the court in front; gestures can explore fully.
    camera.yaw=orbitStart+Math.sin(turn*.16)*.48;pose();return true;
  }
  const frame=board.frame.bind(board);
  let mapVersion=board.arena.tileMap.version;
  board.frame=()=>{
    if(hidden||!moving){
      const t=board.clock.elapsedTime,dt=board.clock.getDelta();board.clock.elapsedTime=t;
      // Camera rotation and atmosphere are independent. A frozen court can be
      // explored without advancing water, fire, fog or the animation clock.
      const moved=!hidden&&rotateStep(dt);
      const version=board.arena.tileMap.version;
      if(!hidden&&(moved||version!==mapVersion)){mapVersion=version;paint();}
      return;
    }
    frame();
  };
  board.onTick=rotateStep;
  $('view').onclick=()=>setPreset(EXPLORE_VIEWS[(index+1)%EXPLORE_VIEWS.length].id);
  $('tactical').onclick=()=>setView('tactical');
  $('reset').onclick=()=>{resetPose();syncControls();pose();paint();};
  $('orbit').onclick=()=>{
    if(view!=='explore'||reducedMotion())return;
    rotating=!rotating;turn=0;orbitStart=camera.yaw;syncControls();
  };
  $('motion').onclick=()=>{moving=!moving;syncControls();paint();};
  function touchDistance(){const a=[...pointers.values()];return a.length===2?Math.hypot(a[1].x-a[0].x,a[1].y-a[0].y):null;}
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!=null&&e.button!==0)return;
    stopRotation();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    canvas.setPointerCapture(e.pointerId);previousPinch=touchDistance();
  });
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(view!=='explore')return;
    const pinch=touchDistance();
    if(pinch&&previousPinch)camera.distance=Math.max(12,Math.min(38,camera.distance*previousPinch/pinch));
    else if(pointers.size===1){camera.yaw-=dx*.005;camera.pitch=Math.max(.27,Math.min(1.22,camera.pitch+dy*.004));}
    previousPinch=pinch;pose();paint();
  });
  const release=e=>{pointers.delete(e.pointerId);previousPinch=touchDistance();};
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
  canvas.addEventListener('wheel',e=>{
    if(view!=='explore')return;e.preventDefault();stopRotation();
    camera.distance=Math.max(12,Math.min(38,camera.distance*Math.exp(e.deltaY*.001)));pose();paint();
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Escape'){setView('tactical');e.preventDefault();return;}
    if(view!=='explore')return;
    const actions={ArrowLeft:()=>camera.yaw-=.12,ArrowRight:()=>camera.yaw+=.12,ArrowUp:()=>camera.pitch=Math.min(1.22,camera.pitch+.07),ArrowDown:()=>camera.pitch=Math.max(.27,camera.pitch-.07),'+':()=>camera.distance=Math.max(12,camera.distance-1),'-':()=>camera.distance=Math.min(38,camera.distance+1)};
    if(!actions[e.key])return;e.preventDefault();stopRotation();actions[e.key]();pose();paint();
  });
  document.addEventListener('visibilitychange',()=>{
    hidden=document.hidden;pointers.clear();previousPinch=null;syncControls();
    if(!hidden){const t=board.clock.elapsedTime;board.clock.getDelta();board.clock.elapsedTime=t;resize();}
  });
  new ResizeObserver(resize).observe(canvas);
  resetPose();syncControls();resize();$('loading').hidden=true;
  window.__sapphireScene={board,camera,setView,setPreset,pose,get view(){return view},get preset(){return preset().id},get rotating(){return rotating},get moving(){return moving}};
}catch(error){
  console.error('Sapphire court could not open',error);
  $('loading').innerHTML='This view needs WebGL to show the court. <a href="modes/agora.html">Return to Agora</a>.';
}
