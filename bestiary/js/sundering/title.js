// Keep the title fully navigable during the first load and on non-WebGL devices.
import {graphics, reducedMotion} from '../display.js';
const canvas = document.getElementById('gateScene');
const link = document.getElementById('sundering');
// Quick Play (Sapphire Nocturne) leaves by the ascent instead of the dive (Will, Dec 18).
const rise = document.getElementById('play') || document.getElementById('first');
const fallback = document.querySelector('.dusk, .gateway');
let renderer, gate, frameId, time = 5.5, last = 0, start = 0, travelling = false;
let width = 0, height = 0, slow = 0, budget = 0, departure, swirl, route = 'dive';
const ASCENT = 6400; // Will (Dec 18): much slower than the first cut
const pointer = {x:0,y:0,vx:0,vy:0,power:0};
function fail(error) {
  if (error) console.warn('Processional Gate unavailable', error);
  cancelAnimationFrame(frameId);
  canvas.hidden = true;
  fallback.hidden = false;
  if (travelling) location.assign(target().href);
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
    const leg = travelling ? Math.min(1,(now-start)/(route==='rise'?ASCENT:3400)) : 0;
    const dive = route==='dive' ? leg : 0, ascend = route==='rise' ? leg : 0;
    gate.frame(time,still?0:dt,dive,pointer,{still,ascend});
    if (ascend>0) swirl?.draw(time,ascend,width/height);
    canvas.hidden=false;
    fallback.hidden=true;
    const decay=Math.exp(-dt*8);
    pointer.power*=decay;pointer.vx*=decay;pointer.vy*=decay;
    if (travelling && (leg===1 || still)) {
      clearTimeout(departure);
      if (!still) handOver(time,route==='rise'?'nocturne-arrival':'sundering-arrival');
      location.assign(target().href);
    } else if (!still) frameId=requestAnimationFrame(tick);
  } catch (error) { fail(error); }
}
// Leave the last frame of the dive for the match page. It holds this exact
// view over the court until its own 3D board is drawn, then glides from here
// into the playing camera, so the dive runs straight into the match.
function handOver(t,key='sundering-arrival') {
  try {
    const scale=Math.min(1,1280/canvas.width), still=document.createElement('canvas');
    still.width=Math.round(canvas.width*scale);still.height=Math.round(canvas.height*scale);
    still.getContext('2d').drawImage(canvas,0,0,still.width,still.height);
    sessionStorage.setItem(key,JSON.stringify({at:Date.now(),t,shot:still.toDataURL('image/jpeg',.84)}));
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
  document.body.classList.remove('diving','rising');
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
const target = () => route==='rise' ? rise : link;
function travel(e,kind){
  if (!gate || canvas.hidden || reducedMotion() || e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  e.preventDefault();
  if (travelling) {location.assign(target().href);return}
  route=kind;travelling=true;
  document.body.classList.add(kind==='rise'?'rising':'diving');
  start=performance.now();
  departure=setTimeout(()=>location.assign(target().href),(kind==='rise'?ASCENT:3400)+750);
  refresh();
}
link?.addEventListener('click',e=>travel(e,'dive'));
rise?.addEventListener('click',e=>travel(e,'rise'));
// The light the ascent rises into (Will, Dec 18: realistic, not the earlier painted purple swirl). Sunlight
// breaking through the surface far above: soft shafts that fan down from a bright source, a faint shimmer of
// caustics, and a glow that grows until it fills the picture. The turning comes from the camera itself (gate.js).
function makeLight(T,renderer){
  const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),u={time:{value:0},k:{value:0},ratio:{value:1}},size=new T.Vector2();
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;uniform float time,k,ratio;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
        vec2 p=(v-vec2(.5,.62))*vec2(ratio,1.);float r=length(p);
        vec2 dir=p/max(r,1e-3);                                            // seamless: no angle, no seam
        float shafts=n(dir*5.+vec2(time*.15,0.))*.65+n(dir*11.-vec2(0.,time*.11))*.35;
        shafts=smoothstep(.35,.95,shafts)*smoothstep(1.3,.05,r);
        float caustic=n(p*9.+vec2(time*.6,time*.4))*n(p*13.-vec2(time*.5,time*.7));
        float core=exp(-r*r/(.02+.5*k*k));                                 // the bright source, widening as we near it
        vec3 c=vec3(.86,.95,1.)*(core*1.6+shafts*.55+caustic*.25*(1.-k))+vec3(1.,.99,.95)*k*k;
        float alpha=clamp(k*(core+.45*shafts+.12*caustic)+smoothstep(.55,1.,k),0.,1.);
        gl_FragColor=vec4(min(c,vec3(1.)),alpha);
        #include <colorspace_fragment>
      }`}));
  mesh.frustumCulled=false;
  return {draw(t,leg,ratio){u.time.value=t;u.k.value=Math.min(1,Math.max(0,(leg-.6)/.4));u.ratio.value=ratio;
    const prev=renderer.autoClear;renderer.autoClear=false;renderer.setRenderTarget(null);renderer.setScissorTest(false);
    renderer.getDrawingBufferSize(size);renderer.setViewport(0,0,size.x/renderer.getPixelRatio(),size.y/renderer.getPixelRatio());
    try{renderer.render(mesh,cam)}finally{renderer.autoClear=prev}}};
}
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
    swirl=makeLight(T,renderer);
    refresh();
  } catch(error) { fail(error); }
})();
