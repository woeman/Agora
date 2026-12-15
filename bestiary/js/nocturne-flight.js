// Ravens along the outer parapets. One dynamic triangle list, no extra
// lights, sprites or shadow passes. Local axes are span, height and beak.
import * as T from 'three';
const {cos,sin,PI}=Math;
export function ravens(lite){
  const count=lite?4:9,positions=[],colours=[],faces=[];
  const ink=0x0c1022,mantle=0x222e49,edge=0x647aa0;
  function tri(i,j,k,c){
    faces.push(i,j,k);
    const colour=new T.Color(c);
    for(let n=0;n<3;n++){
      positions.push(0,0,0);colours.push(colour.r,colour.g,colour.b);
    }
  }
  // A keeled body, tapered tail, nape and bill.
  tri(0,1,2,mantle);tri(0,3,1,ink);tri(0,2,3,ink);tri(1,3,2,ink);
  tri(4,5,6,ink);tri(0,1,7,edge);tri(0,7,2,mantle);tri(7,1,8,ink);tri(2,7,8,ink);
  for(let j=0;j<2;j++){
    const b=9+j*10;
    tri(0,b,b+1,edge);tri(0,b+1,4,mantle);tri(b,b+2,b+1,mantle);
    tri(b,b+3,b+2,edge);tri(b+2,b+4,b+1,ink);
    for(let k=3;k<9;k++)tri(b+2,b+k,b+k+1,k%2?ink:mantle);
  }
  const geo=new T.BufferGeometry(),vertices=new T.BufferAttribute(new Float32Array(positions.length*count),3);
  vertices.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',vertices);
  geo.setAttribute('color',new T.Float32BufferAttribute(Array(count).fill(colours).flat(),3));
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false}));
  mesh.name='Nocturne · ravens';mesh.frustumCulled=false;mesh.visible=false;
  const pts=Array.from({length:29},()=>new T.Vector3());
  const turn=new T.Quaternion(),euler=new T.Euler();
  let alarm=-Infinity;
  function fly(t){
    const elapsed=t-alarm,flush=elapsed<4.2;
    const cycle=(Number.isFinite(alarm)?elapsed+12:t+2)%32,dir=Math.floor((t+2)/32)%2?1:-1;
    // A passing flock at intervals, then a burst from both gateposts at the horn.
    const u=flush?elapsed/4.2:cycle/11;
    mesh.visible=u>=0 && u<1;
    if(!mesh.visible)return;
    mesh.material.opacity=Math.min(1,u*12,(1-u)*8);
    for(let i=0;i<count;i++){
      const sign=flush?(i%2?1:-1):dir;
      const f=i/count,lag=f*.13,q=Math.max(0,u-lag),h=PI*q;
      const x=sign*(flush?1.92+14*q*(.44+q):22*q-10);
      const y=(flush?1.95+5.8*q:4.38)+.37*Math.sin(i*81)+.76*sin(h)+.11*sin(5*t+i);
      const z=flush?-6.52+q*(4.1+2.65*sin(i*14)):-9.58+.85*cos(i*15)+1.81*sin(h);
      const beat=t*(flush?21:13.8)+i*2.4+sin(t+i);
      const stroke=(flush?1:.5+.47*sin(2*t+i))*(q>0?1:.05);
      const arm=.15+.76*stroke*sin(beat),hand=arm-.24+.67*stroke*sin(beat-1.23);
      const bank=sign*(.31*cos(h)+.12*sin(t+i));
      turn.setFromEuler(euler.set(flush?-.34:-.11,sign*(PI/2-(flush?.53:.21)*cos(h)),bank,'YXZ'));
      pts[0].set(0,.07,.1);pts[1].set(-.076,0,.08);pts[2].set(.076,0,.08);
      pts[3].set(0,-.052,-.2);pts[4].set(0,0,-.13);
      pts[5].set(-.115,.025,-.395);pts[6].set(.115,.025,-.395);
      pts[7].set(0,.081,.24);pts[8].set(0,.018,.36);
      for(let j=0;j<2;j++){
        const b=9+j*10,s=j?1:-1,w=.31*cos(arm),lift=.31*sin(arm);
        pts[b].set(s*w,lift,.15);pts[b+1].set(s*w*.84,lift,-.17);
        pts[b+2].set(s*w,lift,-.023);
        for(let k=0;k<=6;k++){
          const length=.26+.099*sin(k*.79)+(k%2?-.058:0);
          pts[b+k+3].set(s*(w+length*cos(hand)),lift+length*sin(hand),.12-.052*k-.07*stroke);
        }
      }
      const scale=(flush?.63:.77)*(1-.24*f);
      for(const p of pts)p.multiplyScalar(scale).applyQuaternion(turn);
      for(let k=0;k<faces.length;k++){
        const p=pts[faces[k]];
        vertices.setXYZ(i*faces.length+k,x+p.x,y+p.y,z+p.z);
      }
    }
    vertices.needsUpdate=true;
  }
  return {mesh,fly,scatter(t){alarm=t},reset(){alarm=-Infinity;mesh.visible=false}};
}
