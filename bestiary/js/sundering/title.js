// Keep the title fully navigable during the first load and on non-WebGL devices.
import {graphics, reducedMotion} from '../display.js';
const canvas = document.getElementById('gateScene');
const link = document.getElementById('sundering');
// Quick Play (Sapphire Nocturne) leaves by the ascent instead of the dive (Will, Dec 18).
const rise = document.getElementById('play') || document.getElementById('first');
const fallback = document.querySelector('.dusk, .gateway');
let renderer, gate, frameId, time = 5.5, last = 0, start = 0, travelling = false;
let width = 0, height = 0, slow = 0, budget = 0, departure, swirl, route = 'dive';
const ASCENT = 3900;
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
// The purple whirl the ascent passes through: rippling, swirling water that thickens until it fills the picture.
function makeSwirl(T,renderer){
  const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),u={time:{value:0},k:{value:0},ratio:{value:1}},size=new T.Vector2();
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;uniform float time,k,ratio;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
        vec2 p=(v-.5)*vec2(ratio,1.);float r=length(p),a=atan(p.y,p.x);
        float spin=a+k*(5.5/(r+.25))+time*(.6+2.4*k);
        vec2 ring=vec2(cos(spin),sin(spin));                              // seamless all the way round
        float ripple=sin(r*34.-time*7.+3.*sin(spin*3.));
        float flow=n(ring*1.7+vec2(r*6.-time*1.3,0.))*.6+n(ring*4.3+vec2(0.,r*13.+time))*.4;
        vec3 deep=vec3(.11,.03,.24),violet=vec3(.47,.18,.86),lilac=vec3(.86,.62,1.),teal=vec3(.18,.62,.78);
        vec3 c=mix(deep,violet,flow);c=mix(c,lilac,smoothstep(.55,1.,flow)*(.5+.5*ripple));
        c=mix(c,teal,.18*(1.-k)*smoothstep(.3,.9,n(ring*2.2+r*9.)));
        c+=vec3(.9,.7,1.)*pow(max(0.,1.-r*1.6),3.)*smoothstep(.6,1.,k); // the light we rise into
        float edge=smoothstep(1.15-k*1.2,.05,r)+k*k;                     // creeps in from the rim, then floods the centre
        float alpha=clamp(smoothstep(.12,.95,k)*(.35+.65*edge)+.1*ripple*k,0.,1.);
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`}));
  mesh.frustumCulled=false;
  return {draw(t,leg,ratio){u.time.value=t;u.k.value=Math.min(1,Math.max(0,(leg-.32)/.68));u.ratio.value=ratio;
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
    swirl=makeSwirl(T,renderer);
    refresh();
  } catch(error) { fail(error); }
})();
