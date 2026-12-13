// Canvas ribbons, wake arcs and spray shared by both Babylon paintings.
const {sin,cos,sqrt,PI:pi}=Math, tau=2*pi;
export function cascades(c) {
  let seed=6089;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const samples=Array.from({length:240},()=>[rand(),rand(),rand(),rand(),rand()]);
  const mist=document.createElement('canvas');
  mist.width=mist.height=80;
  const m=mist.getContext('2d'), haze=m.createRadialGradient(40,40,0,40,40,40);
  haze.addColorStop(0,'#f5fffaab');haze.addColorStop(1,'#fff5df00');
  m.fillStyle=haze;m.fillRect(0,0,80,80);
  function ripple(x,y,r,opacity,phase) {
    c.globalAlpha=opacity;
    c.strokeStyle='#b8ffef';c.lineWidth=.95;c.beginPath();
    c.ellipse(x,y,r,r*.18,0,phase,phase+2.15);
    c.stroke();
  }
  function cascade(t,[sx,sy,ex,ey,width,reach],index){
    const h=ey-sy, large=h>80, spread=large?1:.55;
    const px=p=>sx-reach*sqrt(p)+(ex-sx+reach)*p;
    const count=large?122:63;
    // The curtain is made up of adjacent moving ribbons. Each ribbon
    // follows the ballistic path from its lip, with highlights travelling
    // along the length of the sheet and breaking up near the foot.
    for(let i=0;i<width;i+=1.5) {
      const u=i/width, off=i-width*.5;
      const speed=(.91+.25*sin(i*.91))/sqrt(h/145);
      const travel=t*speed+index*.63;
      const opacity=sin(pi*u)**.6;
      let x=px(0)+off,y=sy;
      for(let k=1;k<=13;k++){
        const f=k/13,p=f*f;
        const wave=sin(16*(f-travel)+i*.64)+.49*cos(27*(f-travel)+3*i);
        const next=px(p)+off*(1-.16*p)+spread*f*(wave+1.08*sin(5*f+t*2.3+i*.54));
        c.globalAlpha=opacity*(.45+.14*wave);
        c.strokeStyle=wave>.52?'#f1ffff':wave>-.23?'#a1d6df':wave>-.9?'#63a5b7':'#35677c';
        c.lineWidth=1.78;c.beginPath();c.moveTo(x,y);c.lineTo(next,sy+h*p);c.stroke();
        x=next;y=sy+h*p;
      }
    }
    c.lineCap='round';
    for(let i=0;i<count;i++){
      const [a,b,d,e,f]=samples[(i+index*19)%samples.length];
      const clock=(t*(.82+.51*b)/sqrt(h/145)+a)%1;
      const p=clock*clock, q=Math.max(0,clock-.038-d*.048)**2;
      const offset=(e-.5)*width, flutter=sin(23*e+t*3+p*9)*spread;
      const x0=px(q)+offset*(1-.16*q)+flutter, x1=px(p)+offset*(1-.16*p)+flutter;
      c.strokeStyle=i%5===0?'#1b6578':(f<.32?'#bbfaff':'#fff9e9');
      c.globalAlpha=(.11+.47*f)*sin(pi*clock);
      c.lineWidth=.55+1.85*d;
      c.beginPath();c.moveTo(x0,sy+h*q);
      c.quadraticCurveTo(x1,sy+h*q+(p-q)*h*.31,x1,sy+h*p);c.stroke();
    }
    // Parabolic spray, drifting mist and broken crests at each landing.
    for(let i=0;i<(large?56:26);i++){
      const [a,b,d,e,f]=samples[118+i+index*6];
      const p=(t*(1.21+b*.92)+a)%1;
      const x=ex+width*(e-.5)+(e-.5)*p*48*spread;
      const y=ey+2*f-p*(1-p)*(9+d*96)*spread;
      c.globalAlpha=(1-p)*(.31+.56*b);
      c.fillStyle='#efffff';c.beginPath();c.arc(x,y,.45+1.45*f*spread,0,tau);c.fill();
      if(i<9){
        const size=spread*(19+26*a);
        c.globalAlpha=.14+.17*sin(p*pi);
        c.drawImage(mist,x-size*.5,ey-size*(.46+.32*p),size,size*.72);
      }
    }
    for(let i=0;i<4;i++){
      const p=(t*.96+i*.25+index*.37)%1;
      ripple(ex+sin(i*72)*10,ey+2,(.28+p*.56)*width,.65*(1-p),.26);
    }
  }
  return {samples,ripple,cascade};
}
