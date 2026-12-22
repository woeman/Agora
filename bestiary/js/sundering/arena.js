import * as T from 'three';
import {createGate} from './gate.js';
import {createShrine} from './shrine.js';
import {spray} from './spray.js';
import {createSilt} from './silt.js';
import {createSound} from './sound.js';
import {reducedMotion} from '../display.js';

const zero = {x:0,y:0,vx:0,vy:0,power:0};
const impact = 3.72;
const duration = {fall:6.85, grasp:10.8};
const smooth = T.MathUtils.smoothstep;

// The two courts have the same 56 centres and central channel. Express the
// live match camera in the sculptor's units. This leaves all of Agora's
// pointer rays, damage numbers, flight paths and sideline figures untouched.
const upper = new T.Matrix4().makeScale(.68*5.7/7,.68*.79,.68*.765).setPosition(4.91,.836,-1.27);
const lower = new T.Matrix4();
const fromUpper = upper.clone().invert();
// The title's dive ends on this court. When the page was opened from it, start
// on the dive's last view and glide into the playing camera (see agora.html).
const glide = {hold:.45, span:1.9};
export function makeArena(board, level, volume) {
  const R = board.R, size = new T.Vector2(), root = new T.Group();
  const previousRatio = R.getPixelRatio();
  const lite = board.lite || innerWidth<750 || innerHeight<480;
  const q = lite ? 0 : 1;
  const score = createSound(), foam = spray(R,q);
  let gate, shrine, dust, age = 9, cutoff = false, last = 0, clock = 10;
  let arriving = level==='gate' && document.documentElement.dataset.arriving==='hold' ? 0 : -1;
  if (arriving===0 && Number.isFinite(window.sunderingArrival?.t)) clock = window.sunderingArrival.t;
  const between = new T.PerspectiveCamera();
  between.matrixAutoUpdate = false;
  const front = new T.Matrix4(), pos = new T.Vector3(), scale = new T.Vector3(), rot = new T.Quaternion();
  // Saga's first court is as underwater as the title above it (Will, Dec 22): the same fish cross the floor and scatter
  // from the mouse or a finger. The page marks a Saga water match with data-tide (view.js drawWater).
  const touch = {...zero}; let touched = 0;
  function stir(e) {
    const box=board.cv.getBoundingClientRect(); if(!box.width)return;
    const x=(e.clientX-box.left)/box.width*2-1, y=1-(e.clientY-box.top)/box.height*2;
    const dt=Math.max(.012,(e.timeStamp-touched)/1000);
    Object.assign(touch,{vx:(x-touch.x)/dt,vy:(y-touch.y)/dt,x,y,power:1});touched=e.timeStamp;
  }
  const inSaga=()=>document.documentElement.dataset.tide!==undefined;
  addEventListener('pointermove',stir,{passive:true});
  addEventListener('pointerdown',stir,{passive:true});
  function match(camera, mapping, k) {
    if (k<=0) return;
    const view=board.C;
    view.updateMatrixWorld();
    front.multiplyMatrices(mapping,view.matrixWorld);
    if (k>=1) {
      camera.matrixAutoUpdate=false;
      camera.matrix.copy(front);
      camera.projectionMatrix.copy(view.projectionMatrix);
    } else {
      front.decompose(pos,rot,scale);
      camera.position.lerp(pos,k);
      camera.quaternion.slerp(rot,k);
      camera.scale.lerp(scale,k);
      const dst=view.projectionMatrix.elements;
      const lens=camera.projectionMatrix.elements;
      for(let i=0;i<16;i++)lens[i]+=(dst[i]-lens[i])*k;
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld(true);
  }
  function resetCamera(cam) {
    cam.matrixAutoUpdate=true;
    cam.scale.setScalar(1);
    cam.near=.08;
    cam.far=140;
    cam.clearViewOffset();
  }
  function getGate() {
    return gate ??= createGate(R,q);
  }
  function getShrine() {
    if (!shrine) {
      shrine = createShrine(R,q);
      dust = createSilt(T,shrine.scene,lite);
    }
    return shrine;
  }
  // One WebGL context. Render the water and slate with their depth effects,
  // then the live rigged champions with Agora's own lights and contact shadows.
  function background(dt, kind='', seconds=0) {
    const fall = kind==='fall', final = kind==='grasp';
    const below = final || (fall ? seconds>=impact : level==='shrine');
    const oldShadow = R.shadowMap.enabled, tone = R.toneMapping;
    const still = board.still || reducedMotion();
    if(!still) clock+=dt;
    R.getDrawingBufferSize(size);
    try {
      R.shadowMap.enabled=false;
      R.toneMapping=T.NoToneMapping;
      if (!below) {
        const scene=getGate();
        resetCamera(scene.cam);
        const weight=fall?1-smooth(seconds,0,.54):arriving>=0?smooth(arriving,glide.hold,glide.hold+glide.span):1;
        const school=inSaga() ? (fall?1-smooth(seconds,0,.5):arriving>=0?smooth(arriving,glide.hold,glide.hold+glide.span):1) : 0;
        scene.frame(clock,dt,1,school?touch:zero,{still,school,fall:fall?seconds:0,lens:c=>match(c,upper,weight)});
      } else {
        touch.power=0;
        const scene=getShrine();
        resetCamera(scene.cam);
        const settling=fall?seconds-impact:age;
        const weight=fall?smooth(seconds,5.95,6.85):final?1-smooth(seconds,0,1.45):1;
        dust(settling,size.y);
        scene.frame(clock,dt,size.x/size.y,fall?settling:4,final?seconds:-1,c=>match(c,lower,weight));
      }
      if(fall)foam.draw(seconds,size.x/size.y);
    } finally {
      R.setRenderTarget(null);
      R.shadowMap.enabled=oldShadow;
      R.toneMapping=tone;
    }
  }
  const hiding=board.S.children.filter(x=>x===board.midline || x===board.disc ||
    x===board.dais || x.material===board.floorTrim);
  const tileState=board.tiles.map(t=>[t.material.transparent,t.material.depthWrite,t.material.opacity]);
  const shadow=new T.Mesh(new T.PlaneGeometry(7.1,8.51),new T.ShadowMaterial({opacity:.47,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.receiveShadow=true;
  root.add(shadow);
  function paint() {
    if (cutoff || board.comparing) return R.render(board.S,board.C);
    const now=performance.now();
    const dt=Math.min(.1,(now-last)/1000);
    last=now;
    age+=dt;
    const calm=Math.exp(-3*dt);touch.power*=calm;touch.vx*=calm;touch.vy*=calm;
    let view=board.C;
    try {
      if (arriving>=0 && (level!=='gate' || board.still || reducedMotion())) arriving=-1;
      background(dt);
      if (arriving>=0) {
        // Draw the live board from the same in-between camera as the water.
        const cam=getGate().cam;
        between.matrix.multiplyMatrices(fromUpper,cam.matrixWorld);
        between.matrixWorldNeedsUpdate=true;
        between.projectionMatrix.copy(cam.projectionMatrix);
        between.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
        view=between;
        if (arriving===0) dispatchEvent(new Event('sundering-arrived'));
        arriving+=dt;
        if (arriving>glide.hold+glide.span) arriving=-1;
      }
    } catch (error) {
      console.warn('Could not draw the submerged court',error);
      cutoff=true;
      restoreTiles();
      return R.render(board.S,board.C);
    }
    const bg=board.S.background, clear=R.autoClear;
    const visible=hiding.map(x=>x.visible);
    for(const x of hiding)x.visible=false;
    for(const t of board.tiles) {
      const m=t.material;
      if(!m.transparent){m.transparent=true;m.depthWrite=false;m.needsUpdate=true;}
      m.opacity=m.color.equals(t.userData.base) && m.emissive.getHex()===0 ? 0 : .45;
    }
    try {
      board.S.background=null;
      R.autoClear=false;
      R.clearDepth();
      R.render(board.S,view);
    } finally {
      hiding.forEach((o,i)=>o.visible=visible[i]);
      board.S.background=bg;
      R.autoClear=clear;
    }
  }
  function restoreTiles() {
    board.tiles.forEach((t,i)=>{
      const m=t.material;
      [m.transparent,m.depthWrite,m.opacity]=tileState[i];
      m.needsUpdate=true;
    });
  }
  function goto(next) {
    if(next===level)return;
    if(next==='shrine') {gate?.dispose();gate=null;}
    else {dust?.dispose();shrine?.dispose();dust=shrine=null;}
    level=next;
    age=9;
  }
  // Move surviving *live* figure roots with the court only during the cut.
  // No simulation tick is taken and the next planning draw reuses the board.
  async function play(kind) {
    if(cutoff || board.still || reducedMotion())return;
    const falling=kind==='fall';
    const actors=new T.Group(), riders=[];
    const under=getShrine();
    const cut=document.getElementById('arena3d');
    const skip=document.createElement('button');
    skip.className='skip-sundering';
    skip.textContent=falling?'Skip fall':'Skip ending';
    skip.type='button';
    const focus=document.activeElement;
    const host=board.cv.parentNode;
    const next=board.cv.nextSibling;
    const savedSize=R.getSize(new T.Vector2());
    const oldSize=board.courtSize;
    let stop, landed=false;
    function fit() {
      const rect=cut.getBoundingClientRect();
      if(rect.width && rect.height)R.setSize(rect.width,rect.height,false);
    }
    function key(e) {
      if(e.key==='Escape'||e.key==='Enter'||e.key===' ')stop?.();
      e.stopImmediatePropagation();e.preventDefault();
    }
    try {
      if(host!==cut)cut.prepend(board.cv);
      cut.dataset.cut=kind;
      cut.append(skip);
      skip.focus({preventScroll:true});
      fit();
      addEventListener('resize',fit);
      addEventListener('keydown',key,true);
      for(const f of board.figs.values()) {
        if(!f.dead && f.g.visible && f.unit?.alive!==false && f.g.parent===board.S) {
          riders.push(f.g);actors.add(f.g);
        }
      }
      actors.name='The Gate • combatants';
      if(falling){
        getGate().court.add(actors);
        actors.scale.set(5.7/7,.79,.765);
        // Compile and upload everything the fall will show before the score starts: the well of bells (rubble, ash and
        // shaft, visible from 0.49 s), the foam curtain (1.13 s to 5.15 s) and the lower gallery (from impact). Drawn only
        // at 0 and impact before, the shaft and foam compiled mid-fall and froze the picture on the frothing water (Will, Dec 18).
        // The champions ride down with the court and are handed to the gallery at impact, under the foam: draw them there
        // too, so their materials are already built for the gallery's lights when the cut comes.
        under.court.add(actors);actors.scale.setScalar(1);
        for(const at of [5.2,impact+.3,impact])background(0,kind,at);
        getGate().court.add(actors);actors.scale.set(5.7/7,.79,.765);
        for(const at of [impact-.3,2.6,1.6,.8])background(0,kind,at);
        R.getContext().finish?.();
      } else under.court.add(actors);
      background(0,kind,0);
      await new Promise((resolve,reject)=>{
        let raf, elapsed=0, previous=0;
        const reset=()=>{previous=0};
        const end=error=>{
          cancelAnimationFrame(raf);
          document.removeEventListener('visibilitychange',reset);
          if(error)reject(error);else resolve();
        };
        stop=()=>end();
        skip.onclick=stop;
        document.addEventListener('visibilitychange',reset);
        function tick(now) {
          try {
            if(reducedMotion() || R.getContext().isContextLost())return stop();
            if(!document.hidden) {
              if(!previous && !elapsed)score.play(kind,volume());
              const dt=previous?Math.min(.25,(now-previous)/1000):0;
              elapsed+=dt;previous=now;
              if(falling && elapsed>=impact && actors.parent!==under.court) {
                under.court.add(actors);actors.scale.setScalar(1);
              }
              if (falling && elapsed>=impact)actors.position.y=-1.8*(1-smooth(elapsed,5.95,6.47));
              background(dt,kind,elapsed);
              if(elapsed>=duration[kind]) {landed=true;return stop()}
            }
            raf=requestAnimationFrame(tick);
          } catch(error) { end(error) }
        }
        raf=requestAnimationFrame(tick);
      });
    } finally {
      score.stop();
      removeEventListener('keydown',key,true);
      removeEventListener('resize',fit);
      for(const g of riders)board.S.add(g);
      actors.removeFromParent();
      skip.remove();delete cut.dataset.cut;
      if(host!==cut)host.insertBefore(board.cv,next);
      R.setSize(savedSize.x,savedSize.y,false);
      board.courtSize=oldSize;
      focus?.focus?.({preventScroll:true});
      age=falling && landed ? duration.fall-impact : 9;
      last=performance.now();
    }
  }
  // The shrine's lighting is drawn several times a frame, so it keeps to about 1.2 million pixels. The cap stays
  // on the board too, or Board.pace would climb back to full resolution on a fast graphics card.
  board.ratioCap=Math.sqrt((lite?560000:1190000)/Math.max(1,innerWidth*innerHeight));
  R.setPixelRatio(Math.min(previousRatio,board.ratioCap));
  return {
    A:{fog:[0x09232a,21,60],hemi:[0xb9d5d6,0x365156,1.28],sun:[0xffe6c6,2.06,-4,10,6],exposure:.93,dais:0x142f36},
    root,nocturne:true,update(){},paint,play,
    unlock(){if(volume()>0)score.unlock()},
    align(next){
      const remaining=age;
      goto(next);
      if(next==='shrine')age=remaining;
    },
    dispose(){
      removeEventListener('pointermove',stir);removeEventListener('pointerdown',stir);
      restoreTiles();score.dispose();gate?.dispose();dust?.dispose();shrine?.dispose();foam.dispose();
      shadow.geometry.dispose();shadow.material.dispose();delete board.ratioCap;R.setPixelRatio(previousRatio);
      board.courtSize=null;
    }
  };
}