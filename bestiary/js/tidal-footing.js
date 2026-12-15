// A shallow skirt of water and a second, broken crest carried by the
// same surface. Time runs across changes of action, never resets at idle.
import * as T from 'three';
const {sin,cos,PI,abs,max,min}=Math, tau=2*PI;
const sat=x=>min(1,max(0,x)), smooth=x=>(x=sat(x),x*x*(3-2*x));
const rng=i=>{const x=sin(134.92*i+16.2)*17671.676;return x-Math.floor(x)};
const contacts={attack:.30,attack2:.40,attack3:.367,attack4:.467,cast:.60};
const colors=[0xe2f6f7,0xfdfcf5,0xb1e0e5,0x7eacba].map(c=>new T.Color(c));
const dust=[0x8d5840,0xc69464,0x653832,0xd86535,0xcca16c].map(c=>new T.Color(c));

function surface(root,base,board,lite){
  const na=board?(lite?88:128):(lite?184:320);
  const nr=board?(lite?18:27):(lite?34:55), stride=nr+1;
  const n=na*stride, geo=new T.BufferGeometry(),tris=[];
  const pos=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage);
  const col=new T.BufferAttribute(new Float32Array(4*n),4).setUsage(T.DynamicDrawUsage);
  const rays=[],rows=[];
  for(let j=0;j<=nr;j++)rows.push(1-(1-j/nr)**1.66);
  for(let i=0;i<na;i++){
    const a=tau*i/na;
    rays.push({a,c:cos(a),s:sin(a),coast:1+.031*sin(5*a+.8)+.021*cos(7*a)+.013*sin(17*a-.7)+.008*cos(31*a)});
    for(let j=1;j<=nr;j++){
      const k=i*stride+j,l=((i+1)%na)*stride+j;
      tris.push(k-1,l-1,k,k,l-1,l);
    }
  }
  geo.setIndex(tris);geo.setAttribute('position',pos);geo.setAttribute('color',col);
  const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true,toneMapped:false,side:T.DoubleSide});
  mat.forceSinglePass=true;
  const sea=new T.Mesh(geo,mat);sea.frustumCulled=false;sea.renderOrder=-2;sea.name='Run of foam';root.add(sea);
  const edge=new Float32Array(na),height=new Float32Array(na);
  function update(t,age,strength,move){
    // Overlapping groups of waves have different speeds and phase. Foam
    // travels from the arms to the irregular shoreline, thins and reforms.
    const wash=smooth(age*8)*smooth((.65-age)*2.3)*strength;
    const ebb=t*1.67;
    for(let i=0;i<na;i++){
      const {a,c,s,coast}=rays[i];
      const front=max(0,s), flank=move==='attack4'?.5+.5*sin(a+age*8):front*front;
      const push=wash*(.22+.78*flank);
      const swell=.51+.25*sin(3*a+ebb)+.16*sin(7*a-2.07*t)+.08*cos(15*a+3.49*t);
      const lace=sin(19*a-2*t)+.66*cos(37*a+3.17*t)+.36*sin(63*a-5.9*t);
      const radius=base*(coast+.042*(swell-.5)+.009*lace+.023*sin(4.61*t+2*a)+.084*push);
      const run=sin(a*4-1.8*t)+.39*cos(9*a+2.8*t);
      const shiver=sin(11*a+1.52*t)+.53*cos(23*a-1.33*t);
      const band=.94-.038*swell+.017*run+.009*lace;
      edge[i]=radius; height[i]=swell;
      for(let j=0;j<=nr;j++){
        const k=i*stride+j,u=rows[j];
        const corrugation=sin(39*u+run*1.4-4.22*t+shiver)+.58*cos(24*u-3*shiver+2*run-3.27*t);
        const grit=sin(67*a+117*u-4*t+1.74*lace)+cos(47*a-103*u+5.66*t+3.1*shiver)+.54*sin(89*a+331*u+3*corrugation-t);
        const strengthBand=.065+.043*swell+.031*push;
        const distance=abs(u-band+.012*grit+.018*corrugation);
        const lip=sat(1-distance/strengthBand);
        const line=smooth(4*(lip-.31)+.62*grit+.45*lace);
        const roll=sin(32*u-5*t+1.3*run+.74*shiver+.48*corrugation);
        const wake=smooth((u-.49)*3.3)*smooth((roll-.72)*4)*smooth((.5*grit+.53*lace+.2)*1.2);
        const shock=sat(1-abs(u-(.27+age*1.76))/.149)*push;
        const white=sat(.93*line+.43*wake+.22*lip+.57*shock);
        const braid=smooth(3.23*(u-.57))*smooth((.98-u)*5.7);
        const light=smooth(u*2.8)*sat(.04+.21*u+.17*roll+.107*corrugation+.06*grit+.2*braid+.26*shock);
        const fleck=smooth((light-.675)*4.2)*smooth((grit+.3)*1.4);
        const glint=.031+light*.076+.26*fleck+.049*braid;
        const dark=.63+.37*front;
        const alpha=(.63+.20*u+.19*white)*smooth((1-u)*(board?19:25));
        const foam=white*(.87+.047*grit+.05*lace);
        col.setXYZW(k,glint*dark+.82*foam,(.052+light*.204+.39*fleck)*dark+.79*foam,(.078+light*.246+.41*fleck)*dark+.734*foam,sat(alpha));
        const r=radius*u;
        const h=board ? .021+.083*(1-smooth((r-.332)*9)) : .009;
        const crest=(.016+.025*swell+.014*push)*lip*lip;
        const y=h+u*(.004+.0031*corrugation+.0028*roll+.015*wake+crest+.048*shock);
        pos.setXYZ(k,r*c,y,r*s);
      }
    }
    pos.needsUpdate=col.needsUpdate=true;
  }
  return {sea,edge,height,na,update};
}
export function footing(parent,id,star,{board=false,lite=false,offset=0}={}){
  const tide=id==='kraken';
  if(!tide&&id!=='pazuzu')return null;
  const root=new T.Group();parent.add(root);
  root.name=tide?'Living shore':'Sirocco grit';
  const base=(board?[0,.535,.589,.641]:[0,.649,.725,.791])[star];
  const water=tide?surface(root,base,board,lite):null;
  const ambient=tide?(board?48:lite?92:180):0;
  const count=ambient+(board?42:lite?83:150);
  const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,opacity:tide?.88:.74});
  const dustGeo=tide?new T.SphereGeometry(1,5,3):new T.OctahedronGeometry(1,0);
  const spray=new T.InstancedMesh(dustGeo,mat,count);
  spray.name=tide?'Salt and spindrift':'Wind and grit';
  spray.frustumCulled=false;spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(spray);
  const stamp=new T.Object3D(),numbers=[];
  for(let i=0;i<count;i++){
    numbers.push([rng(i),rng(i+107),rng(i*3+11),rng(i+407)]);
    spray.setColorAt(i,tide?colors[i%4]:dust[i%5]);
  }
  let clock=offset;
  function update(dt,name,secs,fade=1){
    clock+=dt;
    const t=clock,cast=name==='cast',contact=tide?(cast?.36:.394):contacts[name];
    const age=contacts[name]===undefined?-1:secs-contact;
    const weight=(cast?1.42:name==='attack2'?1.09:.75)*(.73+star*.09);
    if(water){
      water.update(t,age,weight,name);
      water.sea.material.opacity=fade;
    }
    spray.visible=tide||(age>=-.086&&age<.918);
    spray.material.opacity=fade*(tide?.93:.84);
    if(!spray.visible)return;
    for(let i=0;i<count;i++){
      const [v,q,w,b]=numbers[i];
      let a,r,y,size,stretch,p,drift=0;
      if(i<ambient){
        p=(t*(.74+.92*q)+v)%1;
        a=tau*w+.063*p*sin(31*b);
        const j=Math.floor(a*water.na/tau+water.na)%water.na;
        const wind=water.height[j],launch=4*p*(1-p);
        r=water.edge[j]*(.826+.142*p+.064*b);
        y=(board?.025:.012)+launch*(.009+.037*wind+.054*b*b*wind);
        size=(.0017+.0056*q*q)*(board?1.47:1)*launch;
        stretch=1.24+1.16*abs(1-p*2);
      }else{
        const landing=!tide&&cast&&i%2===0;
        p=sat((age-.121*q-(landing?.345:0)+(tide?.008:.032))/(.235+.256*w));
        const front=(name==='attack4'||cast);
        a=front?tau*b:PI*(.079+.846*b);
        r=(tide?.28:.17)+(.19+.62*v)*p+.23*b;
        drift=(tide?.04:.25)*(1-p);
        const high=(tide?.13:.105)+.38*w*w;
        y=(board?.087:.012)+4*p*(1-p)*weight*high+(front&&!tide&&!landing?.18*(1-p):0);
        size=(.002+.009*v*v)*weight*smooth(p*9)*smooth((1-p)*4);
        stretch=tide?1.36+3.3*abs(1-2*p):1.54+1.67*b;
      }
      stamp.position.set(r*cos(a),y,r*sin(a)+drift);
      stamp.rotation.set(sin(a)*(.33+2.19*p),a+8*p*w,-cos(a)*(.33+2.19*p));
      stamp.scale.set(size,size*stretch,size*.83);
      stamp.updateMatrix();spray.setMatrixAt(i,stamp.matrix);
    }
    spray.instanceMatrix.needsUpdate=true;
  }
  update(0,'idle',0);
  return {root,update,dispose(){
    root.removeFromParent();spray.dispose();dustGeo.dispose();mat.dispose();
    if(water){water.sea.geometry.dispose();water.sea.material.dispose()}
  }};
}
