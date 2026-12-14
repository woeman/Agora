// Painted garden at 1672 × 941. Work in the artist's coordinates and use the
// same cover transform as the background, including the phone crop.
import {sunset} from './sunset-sky.js';
import {waterSurface,poolEdge,riverEdge} from './sunset-water.js';
const W=1672, H=941, pi=Math.PI, tau=2*pi;
import {quietMotion} from './display.js';
import {cascades} from './cascades.js';
const {sin,cos}=Math;

// Lip centre, waterline centre, width, throw. The head of each curtain is
// nearly horizontal. A vertical acceleration stretches the threads as they fall.
const falls=[
  [1096,475,1071,645,37,24],
  [1495,277,1467,381,44,23], [1339,258,1324,377,20,15],
  [1008,654,1003,701,34,5], [1105,654,1097,705,40,9],
  [1181,656,1175,708,26,6], [1288,658,1279,712,36,10]
];
const pads=[
  // x, waterline, radius, petal height. Pads and blossoms share a pivot.
  [988,883,25,25], [1218,861,23,26], [1311,887,26,25], [1439,854,23,23],
  [1474,822,18,16], [1374,807,15,14], [585,790,18,14], [631,781,15,14]
];

function scenery(canvas, art, court, water) {
  const c=canvas.getContext('2d');
  if (!c) return;
  const weather=sunset(c,art);
  const {samples,ripple,cascade}=cascades(c);
  const surface=new Path2D(poolEdge), river=new Path2D(riverEdge);
  function pool(t) {
    c.save();c.clip(river);
    for(let i=0;i<114;i++){
      const [a,b,d,e]=samples[i], x=289+369*a+4*sin(t+18*b);
      c.strokeStyle=x>546?'#ffbb77':'#ceb1da';
      c.globalAlpha=(.17+.21*e)*(.5+.5*cos(2*t+37*b+68*a));
      c.fillStyle=c.strokeStyle;
      c.fillRect(x,581+105*b+sin(2*t+d*73),d*11+1,.9);
    }
    c.restore();
    c.save();c.clip(surface);
    // Broken reflections follow the sunset, stonework and turquoise channels.
    for(const [a,b,d,e,f] of samples){
      const x=500+a*1020+sin(19*b+t*.79)*6;
      const y=705+237*b+cos(27*a+t*1.28)*2.4;
      const shine=.5+.5*sin(t*(1.38+e*1.8)+46*a+24*b);
      const len=(2+13*d)*(1+b)*(.58+.54*shine);
      c.strokeStyle=x>674&&x<823 || Math.abs(x-1264)<20?'#ffda77':(e>.24?'#a3fff5':'#00384a');
      c.lineWidth=.6+f*1.43;c.globalAlpha=shine*(.17+.6*e);
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+len*.5,y-1.6*shine,x+len,y);c.stroke();
    }
    for(const [x,y,r,h] of pads) {
      const p=(t*.31+x*.27)%1;
      ripple(x,y+4,r*(.68+p*1.3),.4*(1-p),.45);
      // Lift a bounded blossom and pad from the painting. A feather of
      // reflected light at the waterline masks the small change in draft.
      const dx=1.65*sin(t*.72+x), dy=1.4*cos(t*1.53+y)+.5*sin(t*2.2+x);
      c.save();c.translate(x+dx,y+dy);c.rotate(.024*sin(t*1.08+x));
      c.beginPath();c.ellipse(0,-h*.34,r+3,h*.81,0,0,tau);c.clip();
      c.globalAlpha=1;
      c.drawImage(art,x-r-4,y-h-6,2*r+8,h*2+9,-r-4,-h-6,2*r+8,h*2+9);
      c.restore();
    }
    c.restore();
  }
  // Palm ribs bend progressively from a fixed root. The leaflets on each side
  // follow the local tangent and have a lighter, windward edge.
  function palm(t,x,y,size) {
    c.save();c.translate(x,y);c.scale(size,size);
    for (let i=0;i<7;i++) {
      const side=i%2?1:-1, L=119-i*13, rise=43+11*i;
      const sway=sin(t*.96+x*.01+i*.19)*3+sin(2.29*t+i)*1.4;
      c.lineWidth=1;c.globalAlpha=.91;c.strokeStyle='#cda34f';
      c.beginPath();c.moveTo(0,0);
      for(let k=1;k<=22;k++) {
        const p=k/22, bend=sway*p*p;
        const u=side*L*p+bend,v=29*p*p-rise*(2*p-p*p)+bend*.66;
        c.lineTo(u,v);
      }
      c.stroke();
      for(let k=3;k<22;k++) {
        const p=k/22,bend=sway*p*p;
        const u=side*L*p+bend,v=29*p*p-rise*(2*p-p*p)+bend*.66;
        const len=sin(pi*p)*16+2;
        for(const s of [-1,1]){
          c.fillStyle=s<0?(i%2?'#637334':'#8b8d37'):(i%2?'#162e1b':'#2b4621');
          c.beginPath();c.moveTo(u,v);
          c.quadraticCurveTo(u+side*len*.67,v+s*len*.26-5,u+side*len,v+s*len*.67+5);
          c.quadraticCurveTo(u+side*len*.5,v+s*len*.4-1,u,v);c.fill();
        }
      }
    }
    c.restore();
  }
  return t=>{
    c.clearRect(0,0,W,H);
    const light=weather.sky(t);
    water?.draw(t,light);
    pool(t);
    for(let i=0;i<falls.length;i++)cascade(t,falls[i],i);
    c.globalAlpha=1;
    if(!court) {
      palm(t,1592,790,1.16);palm(t,1346,664,.82);
      palm(t,913,593,.49);
    }
    weather.lighting(t,light);
  };
}

async function animate(container) {
  const art=new Image();
  art.src=new URL('../art/babylon-dusk.jpg',import.meta.url).href;
  try { await art.decode(); } catch { return; }
  const canvas=document.createElement('canvas');
  const court=document.body.classList.contains('court');
  // Only the entry screen takes a WebGL context. In a match the board
  // already owns one, and the visible margins use the lighter canvas tide.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let water=null;
  if(!court&&!reduced.matches) {
    try {water=waterSurface(art,container)} catch { /* retain the canvas tide */ }
  }
  const paint=scenery(canvas,art,court,water);
  if(!paint)return;
  const arena=document.getElementById('arena3d');
  const frameMs=1000/(court?15:30);
  let frame=0, last=0, elapsed=0;
  function resize() {
    const width=container.clientWidth,height=container.clientHeight;
    if (!width || !height) return;
    const scale=Math.max(width/W,height/H);
    const ratio=Math.min(devicePixelRatio||1,(court?1152:2000)/Math.max(width,height));
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    const crop=parseFloat(getComputedStyle(container).getPropertyValue('--crop'))/100;
    const x=(width-W*scale)*crop*ratio,y=(height-H*scale)*.5*ratio;
    canvas.getContext('2d').setTransform(scale*ratio,0,0,scale*ratio,x,y);
    water?.resize(canvas.width,canvas.height,scale*ratio,x,y);
    if (!canvas.hidden) paint(elapsed);
  }
  function tick(now){
    if(now-last>=frameMs-1){
      elapsed+=Math.min(.12,(now-last)/1000);
      last=now;paint(elapsed);
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    canvas.hidden=quietMotion()||reduced.matches||document.hidden||!!arena?.classList.contains('on')||document.documentElement.dataset.arenaTheme==='sapphire-night';
    water?.show(!canvas.hidden);
    if(!canvas.hidden){last=performance.now();resize();frame=requestAnimationFrame(tick)}
  }
  container.append(canvas);
  new ResizeObserver(resize).observe(container);
  if(arena)new MutationObserver(sync).observe(arena,{attributes:true,attributeFilter:['class']});
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-arena-theme']});
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);window.addEventListener('motionchange',sync);
  window.addEventListener('pageshow',sync);
  sync();
}
const garden=document.querySelector('.dusk');
if(garden) animate(garden);
