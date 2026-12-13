import {eveningClouds} from './clouds.js';
import {burn} from './firelight.js';

const {max,min,cos,sin,exp}=Math;
const tau=Math.PI*2;
const clamp=x=>max(0,min(1,x));
const ease=x=>{const k=clamp(x);return k*k*(3-2*k)};
const birds=[[787,340],[790,330],[806,323],[818,348],[846,340],[868,315],
  [872,306],[888,297],[912,293],[950,291],[908,318]];
const lamps=[
  // Centre of each light, flame length, reflection on the pool (if visible).
  [1176,574,12,1156],[1258,562,13,1264],[1278,547,8,null],
  [1146,622,7,1134],[1013,534,6,1021],[1091,345,5,null],
  [1249,228,5,null],[1419,204,5,null],[1481,170,4,null],
  [854,607,5,862],[824,606,4,832],[790,663,4,784],
  [515,598,2.2,null],[564,586,2,null],[475,599,2.1,null]
];

// A painted cloud bank at the height of the sun. Generate optical depth
// once, retaining the alpha field so the lighting follows the actual cloud.
function lowCloud() {
  const tile=document.createElement('canvas');
  const w=tile.width=512, h=tile.height=88;
  const c=tile.getContext('2d'), image=c.createImageData(w,h);
  const density=new Float32Array(w*h);
  let seed=381;
  const values=Float32Array.from({length:4096},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  function noise(x,y){
    const a=Math.floor(x),b=Math.floor(y);
    const f=ease(x-a),g=ease(y-b);
    const at=(i,j)=>values[(i+j*163)&4095];
    return (1-g)*((1-f)*at(a,b)+f*at(a+1,b))+g*((1-f)*at(a,b+1)+f*at(a+1,b+1));
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const centre=46+4*sin(x*.069)+3*cos(.027*x);
    const billow=exp(-(((x-245)/70)**2))+.47*exp(-(((x-316)/78)**2))+.44*exp(-(((x-161)/57)**2));
    const n=noise(x*.036,y*.061)*.56+noise(x*.093,y*.13)*.29+noise(x*.28,y*.39)*.15;
    const v=y-centre, size=8.5+billow*12;
    const d=clamp((billow*.86+.83*n-.43-(v/size)**2)*1.39);
    density[y*w+x]=d*ease(x/84)*ease((w-x)/84);
  }
  for(let i=0;i<density.length;i++){
    const d=density[i], j=i*4;
    const rim=clamp(.65*(1-d)+.57*max(0,d-(density[i-4*w]||0)));
    image.data[j]=130+122*rim;
    image.data[j+1]=72+105*rim;
    image.data[j+2]=110+22*rim;
    image.data[j+3]=Math.round(246*d);
  }
  c.putImageData(image,0,0);
  return {tile,occlusion:left=>{
    let amount=0,n=0;
    // The city wall already hides the bottom half of the disc.
    for(let y=-18;y<=0;y+=3)for(let x=-18;x<=18;x+=3) {
      if(x*x+y*y>380)continue;
      n++;
      const u=Math.floor(726+x-left);
      if(u>=0&&u<w)amount+=density[(y+56)*w+u];
    }
    return amount/n;
  }};
}

// Free up the sky occupied by the painted flock. Feather a narrow strip
// of sky immediately above or below each bird, then draw the live flock.
function clearRoost(art) {
  const sheet=document.createElement('canvas');
  sheet.width=208;sheet.height=93;
  const brush=sheet.getContext('2d');
  for(const [x,y] of birds) {
    const u=x-762,v=y-269;
    const patch=brush.createRadialGradient(u,v,0,u,v,14);
    patch.addColorStop(0,'#fff');patch.addColorStop(.68,'#fff');patch.addColorStop(1,'#fff0');
    brush.fillStyle=patch;brush.fillRect(u-15,v-15,30,30);
  }
  brush.globalCompositeOperation='source-in';
  brush.drawImage(art,762,269,208,93,0,0,208,93);
  // Restrict each replacement to its own patch so nearby birds never reappear.
  for(const [x,y] of birds) {
    const u=x-762,v=y-269,offset=(x===787||x===868||x===818||x===908)?12:-12;
    brush.save();brush.beginPath();brush.ellipse(u,v,9,5.5,0,0,tau);brush.clip();
    brush.globalCompositeOperation='source-over';
    brush.drawImage(art,x-10,y+offset-6,20,12,u-10,v-6,20,12);brush.restore();
  }
  return sheet;
}

function flight(c,t){
  // Arrive from behind the palms, spread into a loose V and climb out to
  // the west. One downstroke per beat, with short glides and flexing wrists.
  const pass=(t+5)%26-5;
  if(pass>17)return;
  for(let i=0;i<birds.length;i++){
    const [sx,sy]=birds[i], shift=i*2.4;
    const x=sx-pass*(38+2*cos(shift))+7*sin(.78*pass+shift);
    const y=sy-pass*11-.18*pass*pass+7*sin(pass*.58+i*.6);
    const wing=pass*(2.62+.16*cos(shift))*tau+shift;
    const glide=ease((sin(pass*1.26+shift)-.45)*2.8);
    const beat=sin(wing)*(1-glide);
    const size=(.79+.29*cos(shift))*(1+.034*pass);
    c.save();
    c.globalAlpha=.9*ease((pass+5)/2)*ease((17-pass)/4)*ease((1080-x)/114);
    c.translate(x,y+.94*beat);c.rotate(-.14+.21*sin(.95*pass+shift));c.scale(size,size);
    c.fillStyle='#342238';
    c.beginPath();c.ellipse(-.5,0,2.1,.85,.15,0,tau);c.fill();
    for(const side of [-1,1]){
      const tip=6*beat+1.44*(1-glide)*sin(wing-.8)-2.65;
      const elbow=beat*2.64-1.75;
      const span=side*(9.9-1.5*beat*beat);
      c.beginPath();c.moveTo(0,-.66);
      c.quadraticCurveTo(side*3.1,elbow-1,side*4.9,elbow);
      c.quadraticCurveTo(side*7.4,elbow+.4*(tip-elbow),span,tip);
      c.quadraticCurveTo(side*6.2,elbow+1,side*4.4,elbow+1.15);
      c.lineTo(0,.89);c.closePath();c.fill();
    }
    c.restore();
  }
}

function radiance(size,stops){
  const tile=document.createElement('canvas');tile.width=tile.height=size;
  const c=tile.getContext('2d'),r=size/2,g=c.createRadialGradient(r,r,0,r,r,r);
  for(const [at,col] of stops)g.addColorStop(at,col);
  c.fillStyle=g;c.fillRect(0,0,size,size);
  return tile;
}

export function sunset(c,art) {
  const high=eveningClouds(), low=lowCloud(),empty=clearRoost(art);
  const halo=radiance(128,[[0,'#ffefaa'],[.14,'#ffb23bcc'],[.42,'#ff76045c'],[1,'#e3410000']]);
  const sunlight=radiance(400,[[0,'#ffed82bf'],[.18,'#ffac4470'],[.57,'#ff662531'],[1,'#ff5c0b00']]);
  const skyline=new Path2D('M 410 0 H 1050 V 210 L 958 340 L 901 394 L 872 430 L 807 450 L 796 483 L 747 486 L 677 487 L 617 483 L 472 503 L 398 450 Z');
  const edges=c.createLinearGradient(410,0,1040,0);
  edges.addColorStop(0,'#0000');edges.addColorStop(.22,'#000');
  edges.addColorStop(.77,'#000');edges.addColorStop(1,'#0000');
  function sky(t) {
    c.save();
    c.clip(skyline);
    c.drawImage(empty,762,269);
    const w=720, left=390;
    for(let i=0;i<2;i++){
      const drift=t*(i?9.3:15.7)%w;
      c.globalAlpha=i?.34:.52;
      for(let j=-1;j<1;j++)c.drawImage(high,left+drift+w*j,i?195:13,w,i?180:239);
    }
    // The same optical depth controls the sun, the colour of the terraces,
    // the sun path on the river and the brightness of the waterfall spray.
    const dx=19.2*t,base=300+dx%512;
    const cover=low.occlusion(base)+low.occlusion(base-512);
    const light=1-.91*ease(cover*1.12);
    c.globalCompositeOperation='screen';
    c.globalAlpha=.54*light;
    c.drawImage(sunlight,485,321,480,323);
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
    for(let j=-1;j<=1;j++)c.drawImage(low.tile,base+j*512,430);
    c.globalCompositeOperation='destination-in';
    c.fillStyle=edges;c.fillRect(0,0,1672,941);
    c.restore();
    flight(c,t);
    return light;
  }
  function lighting(t,light) {
    c.save();
    // Overcast light is cooler and softer. Keep all type and buttons outside
    // this pass, so they never pulse or lose contrast with the weather.
    c.globalAlpha=(1-light)*.32;c.fillStyle='#0f1c42';c.fillRect(0,0,1672,941);
    c.globalCompositeOperation='screen';
    c.globalAlpha=light*.21;c.drawImage(sunlight,568,78,1060,837);
    for(let i=0;i<lamps.length;i++){
      const [x,y,h,rx]=lamps[i], {heat,stretch,lean}=burn(t,i+7);
      const r=h*(2.7+heat*1.1), height=h*stretch;
      c.globalAlpha=(.76-.25*light)*heat;
      c.drawImage(halo,x-r,y-r-height*.46,2*r,2*r);
      c.globalAlpha=min(1,.86*heat);
      c.fillStyle='#ffb536';
      c.beginPath();c.moveTo(x,y);
      c.bezierCurveTo(x-.44*h,y-.33*h,x+lean*h,y-.72*h,x+lean*h,y-height);
      c.bezierCurveTo(x+lean*h*.4,y-.69*h,x+.45*h,y-.32*h,x,y);c.fill();
      c.fillStyle='#fffad4';c.beginPath();c.ellipse(x,y-.31*height,.126*h,.31*height,lean,0,tau);c.fill();
      if(rx==null)continue;
      // Facets stretch each flame into flickering, broken dashes in the water.
      for(let j=0;j<19;j++){
        const k=j/19, phase=t*3.6-j*1.52+i;
        const u=rx+sin(phase*.6)*h+cos(phase*.43)*h*k;
        const len=h*(.32+.67*k)*(.9+.56*cos(phase));
        c.fillStyle='#ffba4e';c.globalAlpha=(.47-.31*k)*heat*(.6+.4*sin(phase));
        c.fillRect(u-len*.5,710+6.7*j+sin(phase),len,1.1+k*.92);
      }
    }
    c.restore();
  }
  return {sky,lighting};
}
