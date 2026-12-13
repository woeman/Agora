// Ishtar Gate. All stations are in the painted scene's coordinates.
// Both canals run towards the observer, from the bridges to the steps.
import {burn} from './firelight.js';
import {eveningClouds} from './clouds.js';
import {quietMotion} from './display.js';
import {cascades} from './cascades.js';
const {sin,cos,PI}=Math, tau=PI*2;
const W=1672,H=941;
const falls=[[147,468,161,563,32,-18],[1571,468,1555,563,35,18],
  [841,143,841,213,14,0],[841,92,841,125,7,0]];
const torches=[
  [124,698,74],[1555,699,73],[53,433,27],[1620,432,28],[158,428,16],[1544,430,16],
  [560,439,23],[1113,439,23],[89,277,20],[145,283,18],[25,252,10],[1527,324,18],
  [1545,322,10],[1591,321,10],[1625,319,9],[1650,316,8],[326,540,11],[1349,540,11],
  [425,510,8],[1245,510,8],[426,456,8],[460,455,10],[488,454,11],[1184,454,10],
  [1214,455,10],[1245,456,8],[790,434,9],[798,434,7],[805,434,6],[863,434,6],
  [872,434,7],[881,434,9],[836,437,8],[420,897,12],[1254,895,12]
];

function scene(c){
  const clouds=eveningClouds(), {cascade,samples,ripple}=cascades(c);
  const sky=new Path2D('M 228 15 L 319 0 H 1350 L 1390 121 L 1080 158 L 1070 133 L 1000 131 L 864 32 H 797 L 653 131 L 594 134 L 589 170 L 251 152 Z');
  const canal=new Path2D('M 133 560 L 198 550 L 211 586 L 303 575 L 432 518 L 456 497 L 490 496 L 526 520 L 263 664 L 249 615 L 222 589 L 162 590 Z M 219 579 L 383 542 L 453 506 L 505 513 L 286 622 Z');
  const fire=document.createElement('canvas');fire.width=fire.height=100;
  const g=fire.getContext('2d'), glow=g.createRadialGradient(50,50,0,50,50,50);
  for(const [p,col] of [[0,'#fff7bd'],[.13,'#ffb322d5'],[.5,'#ff500054'],[1,'#ff300000']]) glow.addColorStop(p,col);
  g.fillStyle=glow;g.fillRect(0,0,100,100);

  function lamp(t,[x,y,h],i){
    const {heat,lean,stretch}=burn(t,i);
    c.save();c.translate(x,y);c.scale(h,h);
    // The amber wash on the masonry and the white wick share the same gust.
    const r=1.7+.83*heat;
    c.globalCompositeOperation='screen';
    c.globalAlpha=.43*heat;c.drawImage(fire,-r,-r-.37,2*r,2*r);
    c.globalAlpha=.21*heat;c.drawImage(fire,-r,.02,2*r,1.6);
    for(let n=-1;n<=1;n++){
      const end=stretch*(n===0?1:.55+sin(8*t+i+n)*.14),tip=n*.32+lean+sin(8*t+n+i)*.12;
      const start=n*.26;
      c.beginPath();c.moveTo(start-.25,0);
      c.bezierCurveTo(start-.33,-end*.57,tip+.09,-end*.54,tip,-end);
      c.bezierCurveTo(tip+.04,-end*.67,start+.42,-end*.41,start+.21,0);
      c.fillStyle=n===0?'#ffce46':'#f77311';c.globalAlpha=.7*heat;c.fill();
    }
    if(h>14)for(let n=0;n<7;n++){
      const p=(t*(.53+n*.046)+i*.14+n*.618)%1;
      c.globalAlpha=(1-p)*.84;
      c.fillStyle='#fff3a3';
      c.fillRect(.35*sin(n*4+t*1.1)+p*.27,-.45-p*1.36,.036,.05);
    }
    c.restore();
  }
  function water(t,right){
    c.save();
    if(right){c.translate(W,0);c.scale(-1,1)}
    c.clip(canal);
    const source=burn(t,right?17:16).heat;
    for(const [a,b,d,e,f] of samples){
      const x=129+a*395+sin(b*25+1.4*t)*4;
      const y=491+174*((b+t*.061)%1);
      const wave=.5+.5*sin(37*a+16*b-3*t+sin(2.4*t+d*32));
      const hot=Math.abs(x-326)<13||Math.abs(x-424)<9||Math.abs(x-478)<14;
      c.fillStyle=hot?'#ffd570':e<.52?'#93fff5':'#06445c';
      c.globalAlpha=(.13+.54*wave)*(hot?source:1);
      c.fillRect(x,y,2+f*17*(1.3-wave*.64),.9+1.6*d);
    }
    c.restore();
  }
  function incense(t,x,y){
    c.save();c.translate(x,y);
    for(let i=0;i<19;i++){
      c.beginPath();c.moveTo(0,0);
      const drift=t*(1+i*.003)+x, speed=.45+.01*i;
      for(let j=1;j<=34;j++){
        const p=j/34;
        c.lineTo(p*(16*sin(drift*2-11*p)+13*cos(speed*drift-7*p)+i-8),-108*p);
      }
      c.strokeStyle='rgba(228,212,222,.036)';c.lineWidth=3;c.stroke();
    }
    c.restore();
  }
  return t=>{
    c.clearRect(0,0,W,H);
    c.save();c.clip(sky);
    for(let i=-1;i<2;i++){
      c.globalAlpha=.38;c.drawImage(clouds,190+i*930+t*8%930,-35,930,202);
    }
    for(const [x,y,r,f] of samples){
      c.globalAlpha=.26+.26*sin(t*(1.6+r)+f*35);c.fillStyle='#fffccc';
      c.fillRect(245+1170*x,93*y,r*1.6,r*1.6);
    }
    c.restore();
    const dusk=.5+.5*sin(t*.21-.7);
    c.fillStyle='rgba(12,13,66,'+(.05+.21*dusk)+')';c.fillRect(0,0,W,H);
    water(t,false);water(t,true);
    c.save();
    falls.forEach((fall,i)=>cascade(t,fall,i));
    for(const x of [161,1555])for(let j=0;j<4;j++){
      const p=(t*.5+j*.25)%1;
      ripple(x,563,11+p*51,(1-p)*.65,.1);
    }
    c.restore();
    incense(t,224,592);incense(t+4,1457,592);
    // Broken pools of ochre on the polished paving.
    c.save();c.globalCompositeOperation='screen';
    for(const [x,y,r,i] of [[560,502,48,6],[1113,502,48,7],[836,487,80,28],[1252,891,60,34],[420,891,60,33]]){
      c.globalAlpha=.22*burn(t,i).heat;c.drawImage(fire,x-r,y-r*.38,2*r,r*1.72);
    }
    c.restore();torches.forEach((lampData,i)=>lamp(t,lampData,i));
  };
}

const host=document.querySelector('.gateway');
if(host){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(c){
    host.append(canvas);
    let id=0,paint,last=0,t=0;
    function resize(){
      if(canvas.hidden)return;
      const w=host.clientWidth,h=host.clientHeight;
      const s=Math.max(w/W,h/H), d=Math.min(devicePixelRatio||1,1920/Math.max(w,h));
      const crop=parseFloat(getComputedStyle(host).getPropertyValue('--crop'))/100;
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
      c.setTransform(s*d,0,0,s*d,(w-s*W)*crop*d,(h-s*H)*.5*d);
      paint(t);
    }
    function tick(now){
      if(now-last>=32){t+=Math.min(.12,(now-last)/1000);last=now;paint(t)}
      id=requestAnimationFrame(tick);
    }
    function sync(){
      cancelAnimationFrame(id);canvas.hidden=quietMotion()||reduced.matches||document.hidden;
      if(canvas.hidden)return;
      paint??=scene(c);last=performance.now();resize();id=requestAnimationFrame(tick);
    }
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);window.addEventListener('motionchange',sync);window.addEventListener('pageshow',sync);
    sync();new ResizeObserver(resize).observe(host);
  }
}
