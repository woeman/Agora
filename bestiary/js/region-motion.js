import {burn} from './firelight.js';
import {eveningClouds} from './clouds.js';
import {quietMotion} from './display.js';

const W=1200,H=480,TAU=Math.PI*2;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const cloud=eveningClouds();
const items=[];
let raf=0,last=0,time=0;

function glowSprite(){
  const cv=document.createElement('canvas');cv.width=cv.height=128;
  const g=cv.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(255,249,190,.96)');
  r.addColorStop(.14,'rgba(255,172,54,.7)');
  r.addColorStop(.48,'rgba(255,82,12,.2)');
  r.addColorStop(1,'rgba(255,42,0,0)');
  g.fillStyle=r;g.fillRect(0,0,128,128);return cv;
}
const glow=glowSprite();

function fit(item){
  const w=Math.max(1,item.el.clientWidth),h=Math.max(1,item.el.clientHeight);
  const d=Math.min(devicePixelRatio||1,1.5);
  if(item.w===w&&item.h===h&&item.d===d)return;
  item.w=w;item.h=h;item.d=d;
  item.cv.width=Math.round(w*d);item.cv.height=Math.round(h*d);
}
function begin(item){
  fit(item);
  const s=Math.max(item.w/W,item.h/H);
  const ox=(item.w-W*s)*.5,oy=(item.h-H*s)*.4;
  item.c.setTransform(item.d*s,0,0,item.d*s,ox*item.d,oy*item.d);
  item.c.clearRect(-ox/s,-oy/s,item.w/s,item.h/s);
}
function line(c,x1,y1,x2,y2,a,w,col){
  c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);
  c.strokeStyle=col||'#d8ffff';c.globalAlpha=a;c.lineWidth=w;c.stroke();
}
function clouds(c,t,a,y,scale){
  const cw=930*scale,ch=202*scale,step=cw*.88,off=(t*9)%step;
  c.save();c.globalAlpha=a;c.globalCompositeOperation='screen';
  for(let x=-step;x<W+step;x+=step)c.drawImage(cloud,x+off,y,cw,ch);
  c.restore();
}
function shade(c,t,strength){
  const x=((t*34)%(W+620))-310;
  const gr=c.createLinearGradient(x-280,0,x+280,0);
  gr.addColorStop(0,'rgba(12,12,28,0)');
  gr.addColorStop(.5,'rgba(12,12,28,'+strength+')');
  gr.addColorStop(1,'rgba(12,12,28,0)');
  c.fillStyle=gr;c.fillRect(0,0,W,H);
}
function ripple(c,x,y,rx,ry,a,p){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);
  c.strokeStyle='#d9fbff';c.globalAlpha=a*(1-p);c.lineWidth=1.4;c.stroke();
}
function waterGlints(c,t,y0,y1,x0,x1,col){
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<32;i++){
    const q=(i*.6180339+t*.045)%1,x=x0+(x1-x0)*q;
    const y=y0+(y1-y0)*((i*.379+t*.032)%1);
    const wave=.5+.5*Math.sin(i*5.3-t*3.2);
    line(c,x-(8+22*wave),y,x+(8+22*wave),y,(.06+.2*wave),1.2,col);
  }
  c.restore();
}
function flame(c,t,x,y,size,i){
  const f=burn(t,i),r=size*(1.4+.45*f.heat);
  c.save();c.translate(x,y);c.globalCompositeOperation='screen';
  c.globalAlpha=.34*f.heat;c.drawImage(glow,-r,-r,2*r,2*r);
  const lean=f.lean*size*.12,h=size*(.72+.22*f.stretch);
  c.beginPath();c.moveTo(-size*.12,0);
  c.bezierCurveTo(-size*.2,-h*.45,lean-size*.04,-h*.72,lean,-h);
  c.bezierCurveTo(lean+size*.05,-h*.6,size*.22,-h*.35,size*.12,0);
  c.fillStyle='#ffc748';c.globalAlpha=.82*f.heat;c.fill();
  c.restore();
}
function birds(c,t,x0,y0,n){
  c.save();c.strokeStyle='#151119';c.lineCap='round';c.lineWidth=2;
  for(let i=0;i<n;i++){
    const x=(x0+t*(15+i*1.7)+i*53)%(W+80)-40,y=y0+i*9+Math.sin(t*.7+i)*5;
    const wing=5*Math.sin(t*7+i*1.8);
    c.globalAlpha=.42-i*.05;c.beginPath();c.moveTo(x-9,y+wing*.2);c.quadraticCurveTo(x-4,y-wing,x,y);
    c.quadraticCurveTo(x+4,y-wing,x+9,y+wing*.2);c.stroke();
  }
  c.restore();
}
function grass(c,t,x0,x1,y0,n,col){
  c.save();c.strokeStyle=col;c.lineWidth=1.4;c.globalAlpha=.25;
  for(let i=0;i<n;i++){
    const x=x0+(x1-x0)*(i/(n-1)),h=26+(i*17%45),lean=Math.sin(t*1.15+i*.7)*8;
    c.beginPath();c.moveTo(x,y0);c.quadraticCurveTo(x+lean*.3,y0-h*.55,x+lean,y0-h);c.stroke();
  }
  c.restore();
}
function europe(c,t){
  shade(c,t,.13);clouds(c,t,.11,-28,1);
  c.save();c.globalCompositeOperation='screen';
  const pulse=.8+.2*Math.sin(t*.36),gr=c.createLinearGradient(480,20,720,330);
  gr.addColorStop(0,'rgba(255,232,146,0)');gr.addColorStop(.48,'rgba(255,219,123,'+(.12*pulse)+')');gr.addColorStop(1,'rgba(255,196,74,0)');
  c.fillStyle=gr;c.beginPath();c.moveTo(470,0);c.lineTo(700,0);c.lineTo(560,390);c.lineTo(420,390);c.closePath();c.fill();
  c.restore();
  for(let i=0;i<8;i++){const p=(t*.22+i/8)%1;line(c,70+i*3,165,76+i*4,294,.08+.22*(1-p),1.2,'#dff9ff');ripple(c,108,310,18+p*96,3+p*7,.26,p);}
  waterGlints(c,t,292,446,0,635,'#b8e9f3');flame(c,t,955,355,24,2);birds(c,t,290,116,3);
}
function africa(c,t){
  shade(c,t,.17);clouds(c,t,.12,-18,1.05);
  const cycle=(t*.105)%1,flash=cycle<.035?Math.sin(cycle/.035*Math.PI):0;
  if(flash>0){
    c.save();c.globalCompositeOperation='screen';c.fillStyle='rgba(226,235,255,'+(.14*flash)+')';c.fillRect(620,0,580,270);
    c.strokeStyle='rgba(235,242,255,'+(.75*flash)+')';c.lineWidth=2.2;c.beginPath();c.moveTo(914,22);c.lineTo(875,78);c.lineTo(907,74);c.lineTo(850,145);c.stroke();c.restore();
  }
  c.save();c.globalCompositeOperation='screen';const sun=c.createRadialGradient(536,282,0,536,282,150);
  sun.addColorStop(0,'rgba(255,121,30,.18)');sun.addColorStop(1,'rgba(255,80,0,0)');c.fillStyle=sun;c.fillRect(380,130,320,300);c.restore();
  grass(c,t,0,1200,474,58,'#f5b044');birds(c,t,590,225,4);
}
function mideast(c,t){
  shade(c,t,.09);clouds(c,t,.08,-32,1.1);
  waterGlints(c,t,284,476,0,910,'#ffd989');
  for(let i=0;i<5;i++){const p=(t*.13+i*.2)%1;ripple(c,720,359,16+p*116,2+p*7,.24,p);}
  c.save();c.globalAlpha=.22;c.strokeStyle='#84c78b';c.lineWidth=2;
  for(let i=0;i<15;i++){const x=910+i*19,y=392+(i%4)*10,d=Math.sin(t*.85+i)*5;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+d,y-24,x+d*1.5,y-44);c.stroke();}
  c.restore();
  [[64,304,10],[122,303,9],[192,294,8],[246,297,7],[330,315,6]].forEach((p,i)=>flame(c,t,p[0],p[1],p[2],i+7));
  birds(c,t,500,142,3);
}
function asia(c,t){
  shade(c,t,.11);clouds(c,t,.1,45,.75);
  waterGlints(c,t,287,470,140,890,'#a8ffff');
  for(let i=0;i<9;i++){
    const p=(t*.28+i/9)%1,x=170+p*690,y=352+38*Math.sin(p*5+i);
    line(c,x-22,y,x+30,y,(1-p)*.34,1.6,'#d9ffff');
  }
  for(let i=0;i<5;i++){const p=(t*.18+i*.2)%1;ripple(c,618,344,12+p*95,2+p*6,.2,p);}
  [[1058,284,18],[924,306,9],[881,316,7]].forEach((p,i)=>flame(c,t,p[0],p[1],p[2],i+15));
  c.save();c.fillStyle='#d47854';
  for(let i=0;i<10;i++){const p=(t*.045+i*.1)%1,x=70+i*77+Math.sin(t+i)*16,y=18+p*430;c.globalAlpha=.12*(1-p);c.save();c.translate(x,y);c.rotate(Math.sin(t+i)*.8);c.fillRect(-3,-1,7,3);c.restore();}
  c.restore();
}
function americas(c,t){
  shade(c,t,.1);clouds(c,t,.1,-24,1);
  waterGlints(c,t,326,478,240,1180,'#ffd477');
  for(let i=0;i<6;i++){const p=(t*.14+i/6)%1;ripple(c,612,377,16+p*150,3+p*7,.22,p);}
  grass(c,t,15,255,462,23,'#e7b35b');grass(c,t,880,1190,452,27,'#6abf75');
  birds(c,t,380,177,5);
}
const paintBy={europe,africa,mideast,asia,americas};

function paint(item,t){
  begin(item);const fn=paintBy[item.kind];if(fn)fn(item.c,t);
  item.c.globalAlpha=1;item.c.globalCompositeOperation='source-over';
}
function tick(now){
  if(now-last>38){time+=Math.min(.12,(now-last)/1000);last=now;for(const item of items)paint(item,time);}
  raf=requestAnimationFrame(tick);
}
function active(){
  const picker=document.getElementById('picker');
  return picker&&picker.classList.contains('show')&&!document.hidden&&!reduced.matches&&!quietMotion()&&items.length;
}
function sync(){
  cancelAnimationFrame(raf);raf=0;
  for(const item of items)item.cv.hidden=!active();
  if(!active())return;
  last=performance.now();for(const item of items)paint(item,time);raf=requestAnimationFrame(tick);
}
export function decorateRegionCards(){
  items.splice(0);
  document.querySelectorAll('#modes .mode.pic[data-mode]').forEach(el=>{
    const cv=document.createElement('canvas');cv.className='region-motion';cv.hidden=true;cv.setAttribute('aria-hidden','true');
    el.prepend(cv);const c=cv.getContext('2d');if(c)items.push({el,cv,c,kind:el.dataset.mode,w:0,h:0,d:0});
  });
  sync();
}
document.addEventListener('visibilitychange',sync);
reduced.addEventListener('change',sync);
window.addEventListener('motionchange',sync);
window.addEventListener('resize',()=>{for(const item of items)item.w=0;if(active())for(const item of items)paint(item,time)});
new MutationObserver(sync).observe(document.getElementById('picker'),{attributes:true,attributeFilter:['class']});
