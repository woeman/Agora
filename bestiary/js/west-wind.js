// West Wind. Everything here uses the skinned cast's clock, including on
// reverse seeks. Dust is lit by its own sandy colour, with normal blending.
import * as T from 'three';
const sat=x=>Math.max(0,Math.min(x,1));
const smooth=x=>(x=sat(x),x*x*(3-2*x));
const seed=n=>{const v=Math.sin(n*19.717+1.29)*32100.33;return v-Math.floor(v)};

// One shared, soft-edged mask. Warp the coarse noise with finer eddies so
// stretching the cloud along the floor leaves little gaps and torn edges.
let mask;
function dustMask(){
  if(mask)return mask;
  const n=128, bytes=new Uint8Array(4*n*n);
  const grid=Float32Array.from({length:128*128},(_,i)=>seed(i));
  const at=(x,y)=>grid[(x&127)+128*(y&127)];
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
    return (1-v)*((1-u)*at(i,j)+u*at(i+1,j))+v*((1-u)*at(i,j+1)+u*at(i+1,j+1));
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(x+.5)/n,v=(y+.5)/n,k=4*(x+y*n);
    const a=5*u+1.8*noise(6*u,3*v),b=4*v+.85*noise(12*u,8*v);
    const f=.49*noise(a,b)+.275*noise(2.4*a,2.4*b)+.15*noise(6*a,6*b)+.085*noise(17*a,17*b);
    const edge=smooth(1-4*((u-.5)**2+(v-.5)**2));
    bytes[k]=bytes[k+1]=bytes[k+2]=255;
    bytes[k+3]=Math.round(255*edge*smooth((f-.255)*2.55));
  }
  mask=new T.DataTexture(bytes,n,n);
  mask.magFilter=T.LinearFilter;mask.minFilter=T.LinearMipmapLinearFilter;
  mask.generateMipmaps=true;mask.needsUpdate=true;
  return mask;
}

export function westWind(form,lite=false,target=null){
  const root=new T.Group();
  root.name='West Wind';
  const force=[0,.73,.87,1][form.star];
  const n=Math.ceil((lite?26:46)*force);
  const pos=new T.BufferAttribute(new Float32Array(12*n),3).setUsage(T.DynamicDrawUsage);
  const col=new T.BufferAttribute(new Float32Array(16*n),4).setUsage(T.DynamicDrawUsage);
  const uv=[],indices=[],patches=[];
  const palette=[0x4b3831,0xa27a57,0x775643,0x5c4336,0xb99870].map(c=>new T.Color(c));
  for(let i=0;i<n;i++){
    const k=4*i,u=i%2,v=(i>>1)%2;
    uv.push(u,v,1-u,v,1-u,1-v,u,1-v);
    indices.push(k,k+1,k+2,k,k+2,k+3);
    patches.push({a:seed(i),b:seed(96+i),c:seed(197+i),tint:palette[i%5]});
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',pos);geo.setAttribute('color',col);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  const mat=new T.MeshBasicMaterial({map:dustMask(),vertexColors:true,transparent:true,
    depthWrite:false,side:T.DoubleSide,toneMapped:false});
  mat.forceSinglePass=true;
  const dust=new T.Mesh(geo,mat);
  dust.name='Scoured earth';dust.frustumCulled=false;root.add(dust);

  function update(t){
    // Aim in the floor's local plane. Only the moving front crosses cells.
    const distance=target?Math.hypot(target.x,target.z):1.14;
    root.rotation.y=target&&distance>.01?Math.atan2(target.x,target.z):0;
    const reach=distance>.01?distance:1.14;
    for(let i=0;i<n;i++){
      const {a,b,c,tint}=patches[i],side=i%2?1:-1;
      const landing=i%7<2, wing=!landing&&i%7<4;
      const start=landing?.905+.084*a:wing?.245+.136*b:.353+.1*a;
      const p=sat((t-start)/(landing?.42+.15*b:wing?.47+.24*c:.61+.26*b));
      const spread=p*(2-p),lift=4*p*(1-p);
      const alpha=smooth(p*6)*smooth((1-p)*1.48)*(lite?.54:.4)*(.55+.6*c)*force;
      let x,z,y;
      if(wing){
        // Air driven down and back from the two wings as the body rises.
        x=side*force*(.28+.28*a+(.28+.37*c)*spread);
        z=.08-.16*b-(.29+.58*a)*spread;
        y=.068+.065*a+lift*(.055+.2*b*b);
      }else if(landing){
        x=side*force*(.105+(.22+.48*b)*spread);
        z=force*(.38+.16*c+(.52*a-.14)*spread);
        y=.046+lift*(.051+.085*c);
      }else{
        // Break the leading edge up. Its centre reaches the victim at 0.60s.
        const travel=sat((t-start)/(.6-start+.077*b*b));
        x=side*force*(.095+.35*b+spread*(.54*a-.065));
        z=reach*(.09+.91*travel)+(.63*c+.11)*spread-.27*b;
        y=.074+(.085+.25*a*a)*lift+.032*Math.sin(9*p+i);
      }
      const width=force*(landing?.21:.24)*(.83+.77*b+spread);
      const height=width*(.42+.49*c);
      const angle=side*(wing?1.03-.36*a:.34+.87*c)+.19*p;
      const dx=Math.cos(angle),dz=Math.sin(angle);
      // Interleave low, almost horizontal layers with tufts that peel up.
      const tilt=.17+.97*a;
      const vertical=height*Math.sin(tilt),depth=height*Math.cos(tilt);
      for(let j=0;j<4;j++){
        const k=4*i+j,h=j<2?-1:1,w=(j===0||j===3?-1:1)*width;
        pos.setXYZ(k,x+dx*w-h*dz*depth,Math.max(.016,y+h*vertical),z+dz*w+h*dx*depth);
        const shade=h>0?1:.46;
        col.setXYZW(k,tint.r*shade,tint.g*shade,tint.b*shade,alpha);
      }
    }
    col.needsUpdate=pos.needsUpdate=true;
  }
  return {root,update};
}
