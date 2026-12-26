// Where a finishing move is drawn: the whole picture, whatever its shape. y runs from -1 at the bottom to 1 at the top,
// x from -W to W, on a sheet just in front of the camera. The sparks over the film go into the mesh the battle effects
// already draw (nocturne-effects.js), so they add no mesh and no shader.
import {Vector3} from 'three';

export const HIT=1.2,END=2.3;            // seconds: the blow lands, the picture is given back. Every film is cut to these.
export const OPEN=.45,SHUT=.46;          // and how long it takes to burn open and away
const NEAR=2;                            // how far in front of the camera the sheet hangs
const {sin,PI,min,max,hypot,floor}=Math;

export const clamp=x=>x<0?0:x>1?1:x;
export const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
export const rnd=i=>{const k=sin(i*127.1+11.7)*43758.5453;return k-floor(k)};
export const TAU=2*PI;

export function createStage(){
  const right=new Vector3(),up=new Vector3(),middle=new Vector3(),spot=new Vector3(),w=new Vector3(),z=new Vector3(),p=new Vector3(),q=new Vector3();
  let glow=null;
  const s={W:1,t:0,lite:false,seed:0,at:{x:0,y:0},from:{x:0,y:0},dir:1};
  const place=(v,x,y)=>v.copy(middle).addScaledVector(right,x).addScaledVector(up,y);
  s.open=(camera,g)=>{
    glow=g;
    // read off the lens itself, so the sheet fills the screen however far the fight camera has closed in, and off centre
    const e=camera.matrixWorld,m=camera.projectionMatrix.elements,h=NEAR/m[5];
    right.setFromMatrixColumn(e,0);up.setFromMatrixColumn(e,1);
    middle.setFromMatrixPosition(e).addScaledVector(z.setFromMatrixColumn(e,2),-NEAR).addScaledVector(right,NEAR*m[8]/m[0]).addScaledVector(up,h*m[9]);
    right.multiplyScalar(h);up.multiplyScalar(h);
    s.W=camera.aspect||1;
  };
  // Where something in the fight is on the sheet, kept off the very edge.
  s.find=(v,camera,to)=>{
    spot.copy(v).project(camera);
    to.x=max(-.8,min(.8,spot.x))*s.W;to.y=max(-.72,min(.72,spot.y));return to;
  };
  // A streak of light from one point to another, w0 wide at the start and w1 at the end (half widths).
  s.line=(x0,y0,x1,y1,w0,w1,col,a)=>{
    const d=hypot(x1-x0,y1-y0);if(d<1e-5||a<.004)return;
    const nx=-(y1-y0)/d,ny=(x1-x0)/d;
    w.copy(right).multiplyScalar(nx*w0).addScaledVector(up,ny*w0);z.copy(right).multiplyScalar(nx*w1).addScaledVector(up,ny*w1);
    glow.strip(place(p,x0,y0),w,place(q,x1,y1),z,col,a,a,0,0);
  };
  return s;
}
