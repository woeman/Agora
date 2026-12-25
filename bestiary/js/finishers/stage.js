// The drawing board for finishing moves: the whole picture, whatever its shape. y runs from -1 at the bottom to 1 at the
// top, x from -W to W. Everything goes into the two meshes the battle effects already draw (nocturne-effects.js), on a
// sheet just in front of the camera, so a finishing move adds no mesh, no material, no light and no shader to build.
// Large areas are flat cut-outs, which cost a phone next to nothing; mist() is the one dear brush, so keep it small.
import {Vector3} from 'three';
import {shapeOf} from './shapes.js';

export const HIT=.95,END=1.8;            // seconds: the blow lands, the picture is given back
const NEAR=2;                            // how far in front of the camera the sheet hangs
const GLOW=0,GLEAM=1,MIST=2,SEAL=4,RING=7,DARK=12,ROUND=13,FLAT=14;       // the brushes in nocturne-effects.js
const {sin,cos,PI,min,max,hypot,floor}=Math;

export const clamp=x=>x<0?0:x>1?1:x;
export const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
export const seg=(x,a,b)=>clamp((x-a)/(b-a));      // 0 to 1 as x goes from a to b
export const out=x=>1-(1-clamp(x))**3;             // arrives fast, settles
export const slam=(x,n=4)=>clamp(x)**n;            // hangs back, then comes down at once
export const lerp=(a,b,t)=>a+(b-a)*t;
export const rnd=i=>{const k=sin(i*127.1+11.7)*43758.5453;return k-floor(k)};
export const TAU=2*PI;
export const mix=(a,b,t)=>{
  t=clamp(t);const u=1-t;
  return ((a>>16&255)*u+(b>>16&255)*t)<<16|((a>>8&255)*u+(b>>8&255)*t)<<8|((a&255)*u+(b&255)*t);
};

export function createStage(){
  const right=new Vector3(),up=new Vector3(),middle=new Vector3(),spot=new Vector3(),w=new Vector3(),z=new Vector3(),p=new Vector3(),q=new Vector3(),X=new Vector3(),Y=new Vector3();
  const at=new Float32Array(12);
  let smoke=null,glow=null,grain=1,px=[],py=[];
  // t seconds since it began; p 0 to 1 up to the blow; q 0 to 1 after it
  const s={W:1,R:1,t:0,p:0,q:0,lite:false,col:0,at:{x:0,y:0},from:{x:0,y:0},dir:1,veil:1};
  const place=(v,x,y)=>v.copy(middle).addScaledVector(right,x).addScaledVector(up,y);
  const put=(i,x,y)=>{place(spot,x,y);at[i*3]=spot.x;at[i*3+1]=spot.y;at[i*3+2]=spot.z};
  const layer=bright=>bright?glow:smoke;
  const tile=(x,y,rx,ry,col,a,k,bright,t=0,turn=0)=>{
    if(a*s.veil<.004||rx<=0||ry<=0)return;
    if(turn){const c=cos(turn),d=sin(turn);X.copy(right).multiplyScalar(c).addScaledVector(up,d);Y.copy(up).multiplyScalar(c).addScaledVector(right,-d)}
    layer(bright).tile(place(p,x,y),turn?X:right,turn?Y:up,rx,ry,col,a*s.veil,k,t);
  };

  // tall: the height of the drawing in pixels, which sets how fine the engraving is
  s.open=(camera,s0,g0,tall=900)=>{
    smoke=s0;glow=g0;grain=Math.max(.45,tall/900);
    const e=camera.matrixWorld,h=NEAR*Math.tan((camera.fov||38)*PI/360)/(camera.zoom||1);
    right.setFromMatrixColumn(e,0).multiplyScalar(h);up.setFromMatrixColumn(e,1).multiplyScalar(h);
    middle.setFromMatrixPosition(e).addScaledVector(z.setFromMatrixColumn(e,2),-NEAR);
    s.W=camera.aspect||1;s.R=min(1,s.W*1.3);
  };
  // Where something in the fight is on the sheet, kept off the very edge.
  s.find=(v,camera,to)=>{
    spot.copy(v).project(camera);
    to.x=max(-.8,min(.8,spot.x))*s.W;to.y=max(-.72,min(.72,spot.y));return to;
  };
  // ---- brushes. `bright` adds light; without it the paint covers what is under it.
  s.wash=(col,a,bright=false)=>tile(0,0,s.W*1.15,1.15,col,a,FLAT,bright);
  s.dark=(x,y,col,a)=>{const r=(hypot(s.W,1)+.8)*1.5;tile(x,y,r,r,col,a,DARK,false)};
  s.box=(x,y,rx,ry,col,a,turn=0,bright=false)=>tile(x,y,rx,ry,col,a,FLAT,bright,bright?0:grain,turn);
  s.round=(x,y,r,col,a,bright=false,ry=r)=>tile(x,y,r,ry,col,a,ROUND,bright,bright?0:grain);
  s.lamp=(x,y,r,col,a)=>tile(x,y,r,r,col,a,GLEAM,true);
  s.ring=(x,y,r,col,a)=>tile(x,y,r,r,col,a,RING,true,s.t);
  s.seal=(x,y,r,col,a,turn=0)=>tile(x,y,r,r,col,a,SEAL,true,s.t,turn);
  s.mist=(x,y,rx,ry,col,a,t=s.t)=>{const k=min(1,s.W/.85);tile(x,y,rx*k,ry*k,col,a,MIST,false,t)};   // smaller on an upright phone
  // From one point to another, w0 wide at the start and w1 at the end (half widths).
  s.line=(x0,y0,x1,y1,w0,w1,col,a,bright=false,k=bright?GLOW:FLAT)=>{
    const d=hypot(x1-x0,y1-y0);if(d<1e-5||a*s.veil<.004)return;
    const nx=-(y1-y0)/d,ny=(x1-x0)/d;
    w.copy(right).multiplyScalar(nx*w0).addScaledVector(up,ny*w0);z.copy(right).multiplyScalar(nx*w1).addScaledVector(up,ny*w1);
    layer(bright).strip(place(p,x0,y0),w,place(q,x1,y1),z,col,a*s.veil,a*s.veil,k,0);
  };
  // A curve: to(u) gives [x,y] for u from 0 to 1. `width` may be a number or a function of u.
  s.path=(to,n,width,col,a,bright=false,low=col)=>{
    if(a*s.veil<.004)return;
    if(s.lite)n=max(5,Math.ceil(n*.7));
    for(let i=0;i<=n;i++){const v=to(i/n);px[i]=v[0];py[i]=v[1]}
    let lx=0,ly=0,rx=0,ry=0;
    for(let i=0;i<=n;i++){
      const a0=max(0,i-1),b0=min(n,i+1),dx=px[b0]-px[a0],dy=py[b0]-py[a0],d=hypot(dx,dy)||1,h=typeof width==='function'?width(i/n):width;
      const ax=px[i]-dy/d*h,ay=py[i]+dx/d*h,bx=px[i]+dy/d*h,by=py[i]-dx/d*h;
      if(i){
        put(0,lx,ly);put(1,ax,ay);put(2,bx,by);put(3,rx,ry);
        const c0=low===col?col:mix(col,low,(i-1)/n),c1=low===col?col:mix(col,low,i/n);
        // Glow across the curve reads its place from the corner numbers: along, then across.
        layer(bright).corners(at,c0,c1,c1,c0,a*s.veil,bright?GLOW:FLAT,bright?0:grain);
      }
      lx=ax;ly=ay;rx=bx;ry=by;
    }
  };
  // Everything between two curves that share their x: water, gums, eyelids. a(u) and b(u) give y as u runs along x0 to x1.
  s.fill=(x0,x1,n,ya,yb,ca,cb,a)=>{
    if(a*s.veil<.004)return;
    if(s.lite)n=Math.ceil(n*.6);
    for(let i=0;i<n;i++){
      const u=i/n,v=(i+1)/n,xa=x0+(x1-x0)*u,xb=x0+(x1-x0)*v;
      put(0,xa,yb(u));put(1,xb,yb(v));put(2,xb,ya(v));put(3,xa,ya(u));
      smoke.corners(at,cb,cb,ca,ca,a*s.veil,FLAT,grain);
    }
  };
  // A cut-out from shapes.js. top and low colour it from its highest point to its lowest; rim lights its edge.
  s.shape=(name,x,y,size,{turn=0,flip=1,tall=1,a=1,top=0x1a1a24,low=top,rim=0,edge=.012,shine=1,bright=false}={})=>{
    a=clamp(a);if(a*s.veil<.004||!size)return;
    const S=shapeOf(name),c=cos(turn),d=sin(turn),n=S.points.length,span=S.high-S.low;
    for(let i=0;i<n;i++){const g=S.points[i],gx=g.x*flip*size,gy=g.y*tall*size;px[i]=x+gx*c-gy*d;py[i]=y+gx*d+gy*c}
    const tint=i=>top===low?top:mix(low,top,(S.points[i].y-S.low)/span);
    for(const f of S.faces){
      put(0,px[f[0]],py[f[0]]);put(1,px[f[1]],py[f[1]]);put(2,px[f[2]],py[f[2]]);put(3,px[f[2]],py[f[2]]);
      const c2=tint(f[2]);layer(bright).corners(at,tint(f[0]),tint(f[1]),c2,c2,a*s.veil,FLAT,bright?0:grain);
    }
    if(rim)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      s.line(px[i],py[i],px[j],py[j],edge,edge,rim,a*shine,true);
    }
  };
  // Where a point of a cut-out has ended up, for eyes, teeth and the like.
  s.on=(gx,gy,x,y,size,turn=0,flip=1)=>{const c=cos(turn),d=sin(turn),a=gx*flip*size,b=gy*size;return [x+a*c-b*d,y+a*d+b*c]};
  const ray=(x0,y0,x1,y1,wide,col,a)=>{       // widens, and fades to nothing
    const d=hypot(x1-x0,y1-y0);if(d<1e-5||a*s.veil<.004)return;const nx=-(y1-y0)/d,ny=(x1-x0)/d;
    w.copy(right).multiplyScalar(nx*wide*.12).addScaledVector(up,ny*wide*.12);z.copy(right).multiplyScalar(nx*wide).addScaledVector(up,ny*wide);
    glow.strip(place(p,x0,y0),w,place(q,x1,y1),z,col,a*s.veil,0,FLAT,0);
  };
  // Blades of light from a point.
  s.rays=(x,y,n,r0,r1,wide,col,a,turn=0)=>{
    if(s.lite)n=Math.ceil(n*.65);
    for(let i=0;i<n;i++){
      const b=turn+i/n*TAU+rnd(i+n)*.18,l=r1*(.65+.35*rnd(i*3+n));
      ray(x+cos(b)*r0,y+sin(b)*r0,x+cos(b)*l,y+sin(b)*l,wide,col,a*.7);
    }
  };
  // Lines rushing in towards a point, or out from it.
  s.rush=(x,y,n,k,col,a)=>{
    if(s.lite)n=Math.ceil(n*.6);
    for(let i=0;i<n;i++){
      const b=rnd(i*5.1)*TAU,far=s.W+1.2,r=far*(1.1-((k*1.6+rnd(i*2.3))%1));if(r<.24)continue;
      s.line(x+cos(b)*r,y+sin(b)*r,x+cos(b)*(r+.2+.25*rnd(i)),y+sin(b)*(r+.2+.25*rnd(i)),.002,.009,col,a*clamp((r-.2)*2),true);
    }
  };
  // Solid pieces thrown from a point: `u` is seconds since they left.
  s.bits=(x,y,u,seed,n,power,size,one,two,a=1,fall=1.7,up0=.5)=>{
    if(u<=0||a<=.01)return;if(s.lite)n=Math.ceil(n*.6);
    for(let i=0;i<n;i++){
      const j=seed+i*7.3,b=rnd(j)*TAU,v=power*(.3+.9*rnd(j+1)),l=size*(.5+rnd(j+2)),g=j+u*(5+8*rnd(j+3));
      const cx=x+cos(b)*v*u,cy=y+(sin(b)*v+up0*power)*u-fall*u*u;
      s.line(cx-cos(g)*l,cy-sin(g)*l,cx+cos(g)*l,cy+sin(g)*l,l*.55,l*.3,i%3?one:two,a);
    }
  };
  s.sparks=(x,y,u,seed,n,power,col,a=1,fall=1.2)=>{
    if(u<=0||a<=.01)return;if(s.lite)n=Math.ceil(n*.6);
    for(let i=0;i<n;i++){
      const j=seed+i*5.9,b=rnd(j)*TAU,v=power*(.3+rnd(j+1)),life=.35+.5*rnd(j+2);if(u>life)continue;
      const d=(1-Math.exp(-3*u))/3,cx=x+cos(b)*v*d*2,cy=y+sin(b)*v*d*2-fall*u*u,l=.05*v*(1-u/life);
      s.line(cx,cy,cx+cos(b)*l,cy+sin(b)*l,.004,.011,i%4?col:0xfff4dc,a*(1-u/life),true);
    }
  };
  // Splits in the ground (or the picture) running out from a point.
  s.cracks=(x,y,k,n,r,col,a,seed=1)=>{
    for(let i=0;i<n;i++){
      let b=TAU*(i+.4*rnd(seed+i))/n+seed,cx=x,cy=y;const steps=s.lite?4:6,l=r*(.6+.4*rnd(seed+i*3))*out(k)/steps;
      for(let j=0;j<steps;j++){
        const g=b+(rnd(seed+i*17+j)-.5)*1.1,nx=cx+cos(g)*l,ny=cy+sin(g)*l*.8,t=.014*(1-j/steps)+.002;
        s.line(cx,cy,nx,ny,t*1.6,t*1.4,0x04030a,a);s.line(cx,cy,nx,ny,t*1.6,t,col,a*.8,true);cx=nx;cy=ny;
      }
    }
  };
  // What every blow has in common: one short flare and a ring, in the creature's colour.
  s.burst=(x,y,col,power=1)=>{
    const u=s.t-HIT;if(u<0||u>.6)return;const k=u/.6,f=1-k;
    s.lamp(x,y,(.45+.45*k)*power*1.15,col,f*f*.8);s.lamp(x,y,.24*power*(1+k),0xfff6e4,.85*clamp(1-u*6));
    const r=(.12+1.5*out(k))*power;
    s.path(v=>[x+cos(v*TAU)*r,y+sin(v*TAU)*r],48,.035*f+.004,col,f*.8,true);
    s.rays(x,y,14,.1+.5*k,(.6+1.1*out(k*1.4))*power,.04*f,col,f*f);
    s.sparks(x,y,u,s.seed,26,1.5*power,col);
  };
  return s;
}
