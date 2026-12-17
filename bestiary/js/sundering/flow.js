import * as T from 'three';
// A small incompressible velocity field stores the wake separately from
// the optical deformation. Positive y points up. The grid cells are square.
export function createWake(q){
 const width=[72,112,152][q],height=[54,80,108][q],n=width*height;
 let u=new Float32Array(n),v=u.slice(),d=u.slice(),p=u.slice();
 let x=u.slice(),y=u.slice(),ink=u.slice(),div=u.slice(),p2=u.slice();
 const data=new Uint8Array(4*n),tex=new T.DataTexture(data,width,height);
 tex.magFilter=tex.minFilter=T.LinearFilter;
 let active=false,energy=0,ax=-1,ay=-1;
 function clear(){
  u.fill(0);v.fill(0);d.fill(0);p.fill(0);
  for(let i=0;i<4*n;i+=4){data[i]=data[i+1]=128;data[i+2]=0;data[i+3]=255}
  tex.needsUpdate=true;energy=0;ax=ay=-1;active=false;
 }
 clear();
 function advect(a,i,s,t){
  return (a[i]+s*(a[i+1]-a[i]))*(1-t)+(a[i+width]+s*(a[i+width+1]-a[i+width]))*t;
 }
 function step(dt,touch,aspect){
  const px=(touch.x+1)*.5*width,py=(touch.y+1)*.5*height;
  const power=Math.max(0,Math.min(1,touch.power)),speed=Math.min(4,Math.hypot(touch.vx*aspect,touch.vy));
  if(power<.015&&!active)return;
  if(dt<=0)return;
  dt=Math.min(.05,dt); const hz=dt*60;
  const ratio=aspect*height/width;
  const vx=Math.min(1,Math.max(-1,touch.vx*aspect*.42)),vy=Math.min(1,Math.max(-1,touch.vy*.42));
  if(power>.017){
   active=true;energy=1;
   if(ax<0||Math.hypot(px-ax,py-ay)>width*.4){ax=px;ay=py}
   // Inject momentum and pairs of counter-rotating eddies along the stroke.
   const steps=Math.max(1,Math.ceil(Math.hypot(px-ax,py-ay)/2));
   const size=height*(.042+.007*speed)*Math.min(1,aspect);
   for(let s=0;s<steps;s++){
    const a=(s+1)/steps,bx=ax+(px-ax)*a,by=ay+(py-ay)*a;
    for(let j=Math.max(1,Math.floor(by-3*size));j<=Math.min(height-2,by+3*size);j++)
    for(let i=Math.max(1,Math.floor(bx-3*size/ratio));i<=Math.min(width-2,bx+3*size/ratio);i++){
     const k=j*width+i,fx=(i-bx)*ratio/size,fy=(j-by)/size,r=fx*fx+fy*fy;
     const f=Math.exp(-r*.98)*power*(1-Math.exp(-hz*.37/steps));
     const swirl=(fy*vx-fx*vy)*.4;
     u[k]+=f*(vx*.88+.73*fx-fy*swirl-u[k]);v[k]+=f*(vy*.88+.73*fy+fx*swirl-v[k]);
     d[k]=Math.min(1,d[k]+f*(1+.42*speed));
    }
   }
   ax=px;ay=py;
  }else{ax=ay=-1;energy*=Math.exp(-dt*2.42);if(energy<.002){clear();return}}
  const fade=Math.exp(-dt*1.95),bleed=Math.exp(-dt*2.42);
  for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
   const k=j*width+i,bx=Math.max(0,Math.min(width-1.01,i-u[k]*dt*height*.56/ratio)),by=Math.max(0,Math.min(height-1.01,j-v[k]*dt*height*.56));
   const l=~~bx+width*~~by,s=bx%1,r=by%1;
   x[k]=advect(u,l,s,r)*fade;y[k]=advect(v,l,s,r)*fade;ink[k]=advect(d,l,s,r)*bleed;
  }
  [d,ink]=[ink,d];
  const w=width,r2=ratio*ratio;
  for(let i=w;i<n-w;i++){div[i]=.5*((x[i+1]-x[i-1])/ratio+y[i+w]-y[i-w]);p[i]*=.65}
  for(let k=0;k<4;k++){
   for(let i=w;i<n-w;i++)p2[i]=(p[i-1]+p[i+1]+r2*(p[i+w]+p[i-w]-div[i]))/(2+2*r2);
   [p,p2]=[p2,p];
  }
  for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
   const k=j*width+i;
   u[k]=x[k]-.5*(p[k+1]-p[k-1])/ratio;v[k]=y[k]-.5*(p[k+w]-p[k-w]);
   data[k*4]=Math.max(0,Math.min(255,Math.round(128+u[k]*235)));
   data[k*4+1]=Math.max(0,Math.min(255,Math.round(128+v[k]*235)));
   data[k*4+2]=Math.round(255*d[k]);
  }
  tex.needsUpdate=true;
 }
 return {tex,step,clear,dispose:()=>tex.dispose()};
}
