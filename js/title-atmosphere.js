import {burn} from '../bestiary/js/firelight.js';
import {eveningClouds} from '../bestiary/js/clouds.js';
import {quietMotion} from '../bestiary/js/display.js';

const title=document.getElementById('title'),canvas=document.getElementById('tatm'),c=canvas&&canvas.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const cloud=eveningClouds(),TAU=Math.PI*2;
let raf=0,last=0,time=0,w=0,h=0,d=1;

function glowSprite(){
  const cv=document.createElement('canvas');cv.width=cv.height=128;
  const g=cv.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'rgba(255,246,186,.98)');r.addColorStop(.14,'rgba(255,174,58,.74)');
  r.addColorStop(.5,'rgba(255,78,10,.18)');r.addColorStop(1,'rgba(255,38,0,0)');
  g.fillStyle=r;g.fillRect(0,0,128,128);return cv;
}
const glow=glowSprite();

function resize(){
  w=Math.max(1,title.clientWidth);h=Math.max(1,title.clientHeight);
  d=Math.min(devicePixelRatio||1,innerWidth>700?1.5:1.15);
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  c.setTransform(d,0,0,d,0,0);
}
function flame(x,y,size,i,t){
  const f=burn(t,i),r=size*(1.55+.5*f.heat);
  c.save();c.translate(x*w,y*h);c.globalCompositeOperation='screen';
  c.globalAlpha=.32*f.heat;c.drawImage(glow,-r,-r,2*r,2*r);
  c.globalAlpha=.12*f.heat;c.scale(1.8,.65);c.drawImage(glow,-r,-r*.55,2*r,2*r);
  c.scale(1/1.8,1/.65);
  const lean=f.lean*size*.12,fh=size*(.75+.2*f.stretch);
  c.beginPath();c.moveTo(-size*.12,0);c.bezierCurveTo(-size*.2,-fh*.4,lean-size*.04,-fh*.72,lean,-fh);
  c.bezierCurveTo(lean+size*.05,-fh*.6,size*.2,-fh*.36,size*.12,0);
  c.fillStyle='#ffd05b';c.globalAlpha=.75*f.heat;c.fill();c.restore();
}
function cloudLight(t,tall){
  c.save();c.beginPath();c.rect(0,0,w,h*(tall?.45:.43));c.clip();
  c.globalCompositeOperation='screen';const scale=Math.max(w/1180,h/900)*(tall?1.25:1);
  const cw=930*scale,ch=202*scale,step=cw*.82,off=(t*7)%step;
  c.globalAlpha=tall?.055:.08;
  for(let x=-step;x<w+step;x+=step)c.drawImage(cloud,x+off,-ch*.12,cw,ch);
  c.restore();
  const sx=((t*22)%(w+w*.8))-w*.4;
  const shadow=c.createLinearGradient(sx-w*.24,0,sx+w*.24,0);
  shadow.addColorStop(0,'rgba(17,12,28,0)');shadow.addColorStop(.5,'rgba(17,12,28,'+(tall?.075:.12)+')');shadow.addColorStop(1,'rgba(17,12,28,0)');
  c.fillStyle=shadow;c.fillRect(0,0,w,h);
  c.save();c.globalCompositeOperation='screen';
  const sun=c.createRadialGradient(w*.54,h*(tall?.31:.34),0,w*.54,h*(tall?.31:.34),Math.max(w,h)*.4);
  sun.addColorStop(0,'rgba(255,218,137,'+(.035+.025*Math.sin(t*.24))+')');sun.addColorStop(1,'rgba(255,185,70,0)');
  c.fillStyle=sun;c.fillRect(0,0,w,h);c.restore();
}
function fountain(x,y,t,i){
  c.save();c.globalCompositeOperation='screen';c.strokeStyle='#d8fbff';c.lineCap='round';
  for(let n=-2;n<=2;n++){
    const sway=Math.sin(t*1.8+n+i)*1.3;
    c.globalAlpha=.12+(n===0?.16:.04);c.lineWidth=n===0?1.5:.8;
    c.beginPath();c.moveTo(x*w+n*1.5,y*h-19);c.quadraticCurveTo(x*w+n*4+sway,y*h-8,x*w+n*2,y*h+2);c.stroke();
  }
  for(let n=0;n<3;n++){
    const p=(t*.32+n/3+i*.11)%1;
    c.beginPath();c.ellipse(x*w,y*h+4,8+p*38,2+p*5,0,0,TAU);
    c.globalAlpha=.22*(1-p);c.stroke();
  }
  c.restore();
}
function bird(x,y,t,i){
  const travel=(t*(.013+i*.0015)+i*.21)%1;
  const bx=(x+travel*.48)*w,by=(y+Math.sin(t*.6+i)*.008)*h;
  const s=Math.max(2.5,Math.min(w,h)*.0055),wing=Math.sin(t*8+i*1.7)*s;
  c.save();c.strokeStyle='rgba(22,16,22,.46)';c.lineWidth=Math.max(1,s*.18);c.lineCap='round';
  c.beginPath();c.moveTo(bx-s,by+wing*.12);c.quadraticCurveTo(bx-s*.45,by-wing,bx,by);
  c.quadraticCurveTo(bx+s*.45,by-wing,bx+s,by+wing*.12);c.stroke();c.restore();
}
function plantSway(t,tall){
  c.save();c.lineCap='round';c.strokeStyle='rgba(139,176,108,.16)';
  const beds=tall?[[.04,.86,.18,13],[.82,.86,.96,13]]:[[.01,.57,.18,17],[.82,.57,.99,17]];
  for(const bed of beds){
    for(let i=0;i<bed[3];i++){
      const x=(bed[0]+(bed[2]-bed[0])*(i/(bed[3]-1)))*w,base=bed[1]*h;
      const len=(tall?18:24)+(i*13%22),lean=Math.sin(t*.7+i*.8)*3.2;
      c.lineWidth=1+(i%3)*.3;c.beginPath();c.moveTo(x,base);c.quadraticCurveTo(x+lean*.3,base-len*.55,x+lean,base-len);c.stroke();
    }
  }
  c.restore();
}
function paint(t){
  c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
  const ts=globalThis.titleStage,tall=!!(ts&&ts.tall);
  cloudLight(t,tall);
  if(tall){
    [[.078,.575,24],[.255,.625,16],[.35,.65,10],[.65,.65,10],[.75,.625,16],[.923,.575,24]].forEach((p,i)=>flame(p[0],p[1],p[2],i,t));
  }else{
    [[.01,.63,23],[.16,.63,19],[.255,.64,10],[.302,.625,8],[.35,.63,7],[.65,.63,7],[.70,.625,8],[.745,.64,10],[.84,.63,19],[.99,.63,23]].forEach((p,i)=>flame(p[0],p[1],p[2],i,t));
    fountain(.205,.69,t,1);fountain(.796,.69,t,2);
  }
  plantSway(t,tall);
  if(!tall){bird(.16,.24,t,0);bird(.24,.28,t,1);bird(.33,.22,t,2);}
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
}
function shouldRun(){
  const ts=globalThis.titleStage;
  return c&&title.classList.contains('show')&&ts&&ts.on&&!document.hidden&&!reduced.matches&&!quietMotion();
}
function tick(now){
  if(!shouldRun()){sync();return}
  if(now-last>34){time+=Math.min(.12,(now-last)/1000);last=now;paint(time)}
  raf=requestAnimationFrame(tick);
}
function sync(){
  cancelAnimationFrame(raf);raf=0;
  if(!c)return;
  canvas.hidden=!shouldRun();
  if(canvas.hidden)return;
  resize();last=performance.now();paint(time);raf=requestAnimationFrame(tick);
}
if(c){
  new ResizeObserver(()=>{if(shouldRun()){resize();paint(time)}}).observe(title);
  new MutationObserver(sync).observe(title,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  window.addEventListener('motionchange',sync);
  window.addEventListener('pageshow',sync);
  sync();
}
