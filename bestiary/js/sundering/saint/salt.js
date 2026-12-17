// The calcium rim shares its height and colour fields with the pit it
// surrounds. Bake object-space slopes once so there is no screen noise
// or per-frame cell search. This is a material sample, not a portrait.
import * as T from 'three';
let data;
const N=512, wrap=N-1;
function carve(){
 const h=new Float32Array(N*N), iron=new Float32Array(N*N);
 const sat=x=>Math.max(0,Math.min(1,x));
 const id=(x,y)=>(x&wrap)+N*(y&wrap);
 let state=53003;
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<h.length;i++) h[i]=(random()+random()+random()-1.5)*.052;
 function pit(x,y,r,depth){
  const k=.64+.58*random(),s=random()-.5;
  const d=Math.ceil(1.8*r);
  for(let v=-d;v<=d;v++)for(let u=-d;u<=d;u++){
   const a=(u+.3*s*v)/r,b=v/(k*r),f=(a*a+b*b)*(.77+.47*random());
   if(f>2.1)continue;
   const p=id(x+u,y+v);
   // The sheltered side accumulates iron before the core dissolves.
   const rim=Math.max(0,1-Math.abs(f-.85)*2);
   const hollow=Math.max(0,1-f*1.37);
   h[p]+=depth*(rim*(.17+.17*random())-hollow*(.72+.36*random()));
   iron[p]=Math.max(iron[p],sat(depth*(1.05-f*.53)));
  }
 }
 for(let i=0;i<1700;i++){
  const x=N*random()|0,y=N*random()|0,large=random()**5;
  pit(x,y,.64+large*3.15,.18+.55*random()+.2*large);
  if(large>.46)for(let j=0;j<6;j++){
   pit(x+Math.round((random()-.5)*17),y+Math.round((random()-.5)*23),.8+random()**3*1.5,.16+.49*random());
  }
 }
 // Use continuous, skewed mineral beds. Iron weathers out of the
 // sheltered pockets and elongated grains split at their boundaries.
 // Draw the same relief into the height and its two gradients.
 let saltSeed=805123;
 const rng=()=>((saltSeed=Math.imul(saltSeed,1664525)+1013904223>>>0)/4294967296);
 const grid=Float32Array.from({length:N*N},()=>rng()-.5);
 function noise(x,y,n){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const a=u*u*(3-2*u),b=v*v*(3-2*v),m=n-1;
  const r=i&m,s=i+1&m,l=(j&m)*N,t=(j+1&m)*N;
  return ((1-a)*grid[r+l]+a*grid[s+l])*(1-b)+((1-a)*grid[r+t]+a*grid[s+t])*b;
 }
 for(let y=0,j=0;y<N;y++)for(let x=0;x<N;x++,j++){
  const w=noise(x/32,y/32,16),k=noise(y/16,x/16,32);
  const u=x+13*w+3.7*k+.9*grid[j],v=y+4*w+6*k;
  const bed=noise(u*.125,v*.125,64);
  const vein=noise((u-v)*.25,v*.25,128);
  const fibre=noise((u-v)*.5,(u+v)*.5,256);
  const mark=.64*bed+.43*vein+.27*fibre+.21*w;
  const slender=noise((u-.5*v)*.5,v*.125,64);
  const flake=sat((mark+.23*w-.153)*6.2);
  const undercut=sat(1-Math.abs(mark-.237+.19*w)*24);
  h[j]=.71*h[j]+.098*bed+.081*vein+.115*fibre+.052*grid[j]
      +.052*slender+.071*flake-.086*undercut;
  iron[j]=sat(iron[j]*.86+.51*undercut+.35*sat(-.27-mark));
 }
 const bytes=new Uint8Array(N*N*4);
 for(let y=0,j=0;y<N;y++)for(let x=0;x<N;x++,j++){
  const sx=h[id(x-1,y)]-h[id(x+1,y)],sy=h[id(x,y-1)]-h[id(x,y+1)];
  bytes[4*j]=Math.round(255*sat(.5+.73*h[j]));
  bytes[4*j+1]=Math.round(255*iron[j]);
  bytes[4*j+2]=Math.round(255*sat(.5+sx*.87));
  bytes[4*j+3]=Math.round(255*sat(.5+sy*.87));
 }
 return bytes;
}
export function rindMap(){
 const tile=new T.DataTexture(data??=carve(),N,N,T.RGBAFormat);
 tile.name='Calcite • salt bloom and open pores';
 tile.wrapS=tile.wrapT=T.RepeatWrapping;
 tile.magFilter=T.LinearFilter;
 tile.minFilter=T.LinearMipmapLinearFilter;
 tile.generateMipmaps=true;tile.needsUpdate=true;
 return tile;
}
