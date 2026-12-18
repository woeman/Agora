// Keep the title fully navigable during the first load and on non-WebGL devices.
import {graphics, reducedMotion} from '../display.js';
const canvas = document.getElementById('gateScene');
const link = document.getElementById('sundering');
const fallback = document.querySelector('.dusk');
let renderer, gate, frameId, time = 5.5, last = 0, start = 0, travelling = false;
let width = 0, height = 0, slow = 0, budget = 0, departure;
const pointer = {x:0,y:0,vx:0,vy:0,power:0};
function fail(error) {
  if (error) console.warn('Processional Gate unavailable', error);
  cancelAnimationFrame(frameId);
  canvas.hidden = true;
  fallback.hidden = false;
  if (travelling) location.assign(link.href);
  gate?.dispose();
  renderer?.dispose();
  gate = null;
}
function wake(e) {
  if (travelling || reducedMotion()) return;
  const x = e.clientX/innerWidth*2 - 1, y = 1 - e.clientY/innerHeight*2;
  const dt = Math.max(.012,(e.timeStamp - (pointer.at || 0))/1000);
  pointer.vx = (x-pointer.x)/dt;
  pointer.vy = (y-pointer.y)/dt;
  Object.assign(pointer,{x,y,power:1,at:e.timeStamp});
}
function tick(now) {
  if (document.hidden || !gate) return;
  try {
    const still = reducedMotion();
    const elapsed = last ? (now-last)/1000 : 0;
    const dt = Math.min(.087,elapsed);
    last = now;
    if (!travelling && elapsed>.044 && elapsed<.4 && ++slow>26 && budget>340000) {
      budget = Math.max(330000,budget*.72);
      slow=width=0;
    }
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    if (width!==w || height!==h) {
      width=w; height=h;
      const ratio = Math.min(1.6,devicePixelRatio||1,Math.sqrt(budget/(w*h)));
      renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    }
    if (!still) time+=dt;
    const dive = travelling ? Math.min(1,(now-start)/3400) : 0;
    gate.frame(time,still?0:dt,dive,pointer,{still});
    canvas.hidden=false;
    fallback.hidden=true;
    const decay=Math.exp(-dt*8);
    pointer.power*=decay;pointer.vx*=decay;pointer.vy*=decay;
    if (travelling && (dive===1 || still)) {
      clearTimeout(departure);
      if (!still) handOver(time);
      location.assign(link.href);
    } else if (!still) frameId=requestAnimationFrame(tick);
  } catch (error) { fail(error); }
}
// Leave the last frame of the dive for the match page. It holds this exact
// view over the court until its own 3D board is drawn, then glides from here
// into the playing camera, so the dive runs straight into the match.
function handOver(t) {
  try {
    const scale=Math.min(1,1280/canvas.width), still=document.createElement('canvas');
    still.width=Math.round(canvas.width*scale);still.height=Math.round(canvas.height*scale);
    still.getContext('2d').drawImage(canvas,0,0,still.width,still.height);
    sessionStorage.setItem('sundering-arrival',JSON.stringify({at:Date.now(),t,shot:still.toDataURL('image/jpeg',.84)}));
  } catch (error) { console.warn('Could not hand the dive over',error); }
}
function refresh() {
  cancelAnimationFrame(frameId);
  last=0;
  if (gate && !document.hidden) frameId=requestAnimationFrame(tick);
}
addEventListener('pageshow',()=>{
  clearTimeout(departure);
  travelling=false;
  document.body.classList.remove('diving');
  refresh();
});
addEventListener('pagehide',()=>{clearTimeout(departure);cancelAnimationFrame(frameId)});
addEventListener('resize',refresh);
addEventListener('motionchange',refresh);
document.addEventListener('visibilitychange',refresh);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',refresh);
canvas.addEventListener('webglcontextlost',()=>fail());
canvas.addEventListener('pointermove',wake);
canvas.addEventListener('pointerdown',wake);
link.addEventListener('click',e=>{
  if (!gate || canvas.hidden || reducedMotion() || e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  e.preventDefault();
  if (travelling) {location.assign(link.href);return}
  travelling=true;
  document.body.classList.add('diving');
  start=performance.now();
  departure=setTimeout(()=>location.assign(link.href),4150);
  refresh();
});
(async()=>{
  try {
    const config=graphics();
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false});
    if(!gl)return;
    const [T,{createGate}]=await Promise.all([import('three'),import('./gate.js')]);
    const low=config.lite||innerWidth<720||innerHeight<480;
    budget=low?580000:1280000;
    renderer=new T.WebGLRenderer({canvas,context:gl,antialias:false});
    gate=createGate(renderer,low?0:1);
    refresh();
  } catch(error) { fail(error); }
})();
