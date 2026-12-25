// Two dynamic meshes for the whole battle. Soft occluding smoke and deep water
// go first, then light. Geometry is world-sized and depth tested against the court.
import * as T from 'three';
const V=T.Vector3, tau=2*Math.PI;
const clamp=t=>Math.min(1,Math.max(0,t));
const ease=t=>{const x=clamp(t);return x*x*(3-2*x)};
const sin=Math.sin,cos=Math.cos;
const rand=i=>{const k=sin(i*174.29+14.05)*39273;return k-Math.floor(k)};
const vertexShader=`
  attribute vec4 tint;
  attribute vec2 brush;
  varying vec4 ink;
  varying vec2 st,pen;
  void main(){
    st=uv;pen=brush;ink=tint;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  varying vec4 ink;
  varying vec2 st,pen;
  float rnd(vec2 p){
    vec3 f=fract(p.xyx*vec3(.1031,.1030,.0973));
    f+=dot(f,f.yzx+33.33);
    return fract((f.x+f.y)*f.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),f.x),f.y);
  }
  float vapour(vec2 p){
    mat2 turn=mat2(1.61,1.2,-1.2,1.61);
    float a=noise(p);p=turn*p;
    a+=.51*noise(p);p=turn*p;
    return a+.27*noise(p)+.13*noise(turn*p);
  }
  float line(float d,float w){return 1.-smoothstep(w*.35,w+max(.001,fwidth(d)*.7),abs(d));}
  void main(){
    vec2 p=st;
    float k=pen.x,t=pen.y,r=length(p),a=ink.a;
    vec3 c=ink.rgb;
    if(k<.5){
      // A hot, narrow core in a much broader convolution of scattered light.
      float width=abs(p.y);
      a*=exp(-width*width*9.)*(.36+.64*exp(-width*width*95.));
      c=mix(c,vec3(1.),.46*exp(-width*width*90.));
    }else if(k<1.5){
      a*=(.46*exp(-6.*r*r)+.75*exp(-50.*r*r)+.22*exp(-r*4.))*(1.-smoothstep(.78,1.,r));
      c=mix(c,vec3(1.,.96,.89),.52*exp(-44.*r*r));
    }else if(k<2.5){
      // Turbulent silhouette. Scroll the inner octaves faster than the boundary.
      float h=vapour(p*2.5+vec2(t*.71,-t*1.63));
      float v=vapour(p*4.+vec2(h-t,-t*2.6));
      a*=smoothstep(.06,.65,.69-r+.47*(v-.83))*smoothstep(.48,1.26,h);
      c*=.39+.5*v;
    }else if(k<3.5){
      // Twin lancets and a six-lobed rose window etched into a shield.
      p.x=abs(p.x);
      float arch=length(vec2(p.x+.30,max(0.,p.y-.04)))-1.08;
      vec2 lancet=vec2(abs(p.x-.365),max(0.,p.y+.28));
      float inner=length(lancet+vec2(.19,0.))-.514;
      vec2 q=p-vec2(0.,.434);
      float ang=atan(q.y,q.x),rose=length(q);
      float trace=line(arch,.018)+line(arch+.057,.009)+line(inner,.013)
        +line(rose-.242,.014)+line(rose-.117-.072*cos(ang*6.),.010)
        +line(p.x-.37,.009)*step(p.y,-.16);
      float dust=noise(22.*p+vec2(0,t))*.42;
      a*=smoothstep(-1.,-.65,p.y)*(1.-smoothstep(-.02,.04,arch))*
         (.045+dust*.32+trace*.75+.27*exp(-abs(arch)*17.));
      c=mix(c,vec3(1.,.962,.8),clamp(trace*.34,0.,1.));
    }else if(k<4.5){
      // Oblique, engraved broken lines around a floor seal.
      float ang=atan(p.y,p.x);
      float seg=abs(fract(ang*3.81972+.5)-.5);
      float band=line(r-.76,.009)+line(r-.83,.013)+line(r-.545,.009);
      float petals=line(r-.38-.156*cos(ang*8.),.013);
      float ticks=line(seg,.03)*step(.57,r)*step(r,.75);
      float point=line(r-.879+.28*seg,.011);
      a*=.22*exp(-r*r*3.)+.79*(band+petals+ticks+point)*(.46+.48*noise(13.*p+t));
    }else if(k<5.5){
      // Flecks of refracted light running up the crest of a surge.
      float h=vapour(p*vec2(9.,2.)+vec2(-t*2.,t*3.));
      float edge=p.y-.45*(h-1.);
      a*=(.21+.7*line(edge-.37,.1)+.35*line(edge-.14,.07)+.33*h)
        *smoothstep(-1.,-.18,p.y)*(1.-smoothstep(.29,.61,edge))*(1.-smoothstep(.78,1.,abs(p.x)));
      c=mix(c,vec3(.92,1.,1.),smoothstep(.08,.47,edge)*.87);
    }else if(k<6.5){
      float plume=vapour(vec2(p.x*4.-t*5.,p.y*2.4));
      float heat=(1.-abs(p.y))*.86+.61*(plume-.86);
      a*=smoothstep(.27,.96,heat)*(1.-smoothstep(.61,1.,abs(p.x)))*(1.-smoothstep(.76,1.,abs(p.y)));
      c=mix(c,vec3(1.,.95,.68),smoothstep(.63,1.16,heat));
    }else if(k<7.5){
      float phi=atan(p.y,p.x);
      float d=r+.053*noise(12.*p+t)+.021*sin(phi*12.+t*5.);
      a*=(line(d-.76,.018)*.97+.22*line(d-.71,.071)+.29*line(d-.61,.019)
          +.14*line(d-.31,.021)+.35*exp(-r*r*4.))*(.61+.39*noise(p*27.+t));
    }else if(k<8.5){
      // Irregular scorched footprints, with a clear, dark centre.
      a*=(1.-smoothstep(.58,.98,r+.125*(vapour(7.*p+t)-.8)));
    }else if(k>11.5){
      // A finishing move's cut-outs (finishers/stage.js): 15 engraved, 14 flat, 13 a
      // hard round, 12 the dark that closes round a pair.
      if(k<12.5)a*=smoothstep(.05,.34,r);
      else if(k<13.5)a*=1.-smoothstep(1.-max(.004,fwidth(r)*1.5),1.,r);
      if(t>0.){
        // Cut like an old plate: lines that thicken as the colour darkens. t is the size of a pixel, so they never crawl.
        vec2 g=gl_FragCoord.xy/t;
        float l=dot(c,vec3(.3,.59,.11));
        float cut=sin(g.x*.72+g.y*.9+2.4*sin(g.y*.031+g.x*.013));
        c*=mix(.42,1.,smoothstep(-.3,.5,cut+l*4.2-.75));
        c*=.93+.16*rnd(floor(g*.8));
      }
    }else{
      // Pigmented ridges and a paired row of suckers on a twisting arm.
      float rough=noise(p*vec2(47.,5.));
      float d=length(vec2(fract(p.x*9.)-.5,(abs(p.y)-.51)*2.2));
      c*=.33+.58*(1.-p.y*p.y)+.29*rough;
      c+=line(d-.255,.062)*vec3(.34,.47,.39)+vec3(.48,.56,.7)*line(p.y-.81,.095);
      a*=1.-smoothstep(.91,1.,abs(p.y));
    }
    gl_FragColor=vec4(c,clamp(a,0.,1.));
  }`;

// Each patch is a quad, or a section of a curved strip. Only the written
// range is transferred. A crowded frame can drop decoration, never a result.
function batch(group,add,limit){
  const geo=new T.BufferGeometry(), data=new Float32Array(limit*44);
  const buffer=new T.InterleavedBuffer(data,11).setUsage(T.DynamicDrawUsage);
  for(const [name,size,offset] of [['position',3,0],['uv',2,3],['tint',4,5],['brush',2,9]])
    geo.setAttribute(name,new T.InterleavedBufferAttribute(buffer,size,offset));
  const index=new Uint16Array(6*limit);
  for(let i=0;i<limit;i++){
    const j=4*i;index.set([j,j+1,j+2,j,j+2,j+3],6*i);
  }
  geo.setIndex(new T.BufferAttribute(index,1));
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,
    side:T.DoubleSide,toneMapped:false,blending:add?T.AdditiveBlending:T.NormalBlending});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(geo,mat);
  mesh.name=add?'Nocturne · fire and glints':'Nocturne · smoke and undertow';
  mesh.frustumCulled=false;mesh.renderOrder=add?10:9;mesh.visible=false;group.add(mesh);
  let n=0;
  function write(x,y,z,u,v,col,a,k,t){
    data[n++]=x;data[n++]=y;data[n++]=z;data[n++]=u;data[n++]=v;
    data[n++]=(col>>16)/255;data[n++]=((col>>8)&255)/255;data[n++]=(col&255)/255;
    data[n++]=a;data[n++]=k;data[n++]=t;
  }
  function side(p,w,sign,u,col,a,k,t){
    write(p.x+sign*w.x,p.y+sign*w.y,p.z+sign*w.z,u,sign,col,a,k,t);
  }
  return {
    strip(p,w,q,z,c,a,b,k=0,t=0,u=-1,v=1){
      if(n>=data.length||Math.max(a,b)<.003)return;
      side(p,w,-1,u,c,a,k,t);side(q,z,-1,v,c,b,k,t);
      side(q,z,1,v,c,b,k,t);side(p,w,1,u,c,a,k,t);
    },
    tile(p,x,y,rx,ry,c,a,k,t=0){
      if(n>=data.length||a<.003)return;
      const dx=rx*x.x,dy=rx*x.y,dz=rx*x.z,hx=ry*y.x,hy=ry*y.y,hz=ry*y.z;
      write(p.x-dx-hx,p.y-dy-hy,p.z-dz-hz,-1,-1,c,a,k,t);
      write(p.x+dx-hx,p.y+dy-hy,p.z+dz-hz,1,-1,c,a,k,t);
      write(p.x+dx+hx,p.y+dy+hy,p.z+dz+hz,1,1,c,a,k,t);
      write(p.x-dx+hx,p.y-dy+hy,p.z-dz+hz,-1,1,c,a,k,t);
    },
    // Four corners placed by hand, each with its own colour. Position triples in `at`, in order round the edge.
    corners(at,c0,c1,c2,c3,a,k,t=0){
      if(n>=data.length||a<.003)return;
      write(at[0],at[1],at[2],-1,-1,c0,a,k,t);write(at[3],at[4],at[5],1,-1,c1,a,k,t);
      write(at[6],at[7],at[8],1,1,c2,a,k,t);write(at[9],at[10],at[11],-1,1,c3,a,k,t);
    },
    front(on){mesh.renderOrder=(on?900:0)+(add?10:9)},
    end(){
      mesh.visible=n>0;geo.setDrawRange(0,n/44*6);
      if(n){buffer.clearUpdateRanges();buffer.addUpdateRange(0,n);buffer.needsUpdate=true}
      n=0;
    },
    dispose(){geo.dispose();mat.dispose()}
  };
}

const X=new V(1,0,0), Y=new V(0,1,0), Z=new V(0,0,1);
const pearl=0xfff1ce, sea=0x89e6fb, gold=0xffb354;
export function nocturneEffects(scene,lite){
  const group=new T.Group();
  group.name='Nocturne · battle light'; scene.add(group);
  const glow=batch(group,true,lite?1100:3500), smoke=batch(group,false,lite?620:1100);
  // Keep the number of lights fixed, so individual impacts cannot force the
  // renderer to recompile all the champion and court shaders.
  const lamps=Array.from({length:lite?1:2},()=>{
    const l=new T.PointLight(0xffffff,0,2.68,2);group.add(l);return l;
  });
  const right=new V(),up=new V(),view=new V(),tmp=new V(),w=new V(),q=new V();
  const p0=new V(),p1=new V(),w0=new V(),w1=new V(),tangent=new V();
  const cues=[];
  let seed=7,glowMeshActive=false;
  function lamp(p,col,value){
    let dim=lamps[0];
    if(lamps[1]&&lamps[1].intensity<dim.intensity)dim=lamps[1];
    if(dim.intensity>=value)return;
    dim.color.setHex(col);dim.position.copy(p);dim.position.y+=.24;dim.intensity=value;
  }
  function gleam(p,r,col,a){glow.tile(p,right,up,r,r,col,a,1)}
  function floor(p,r,col,a,k,t=0,layer=glow){
    layer.tile(tmp.copy(p).setY(.068),X,Z,r,r,col,a,k,t);
  }
  function dash(p,end,width,c,a){
    w.subVectors(end,p).cross(view).normalize().multiplyScalar(width);
    glow.strip(p,w,end,w,c,a*.21,a);
  }
  // The curve writes a centreline point at u. The strip keeps its physical
  // width when orbiting, with separate profiles for mist, ribbon and tentacle.
  function curve(path,width,c,a,n=18,k=0,t=0,layer=glow){
    if(a<.003)return;
    if(lite)n=Math.max(4,Math.ceil(n*.62));
    path(p0,0);
    let previous=0;
    for(let i=1;i<=n;i++){
      const u=i/n;path(p1,u);
      tangent.subVectors(p1,p0);
      if(k===5)w1.copy(Y);
      else w1.crossVectors(tangent,view).normalize();
      w1.multiplyScalar(width*(k===9?1-.86*u:k===0?.26+.74*sin(u*3.14159):1));
      if(i===1)w0.copy(w1);
      const alpha=k===9?a:a*clamp(sin(u*3.14159)*5);
      layer.strip(p0,w0,p1,w1,c,k===9?a:previous,alpha,k,t,2*(i-1)/n-1,2*u-1);
      previous=alpha;p0.copy(p1);w0.copy(w1);
    }
  }
  function sparks(p,t,s,col,power,count,az=0,drift=0){
    for(let i=0;i<(lite?Math.ceil(count*.52):count);i++){
      const j=s+i*18.3, angle=rand(j)*tau;
      const life=(.31+.42*rand(j+1))*power;
      const z=t-rand(j+2)*.064;
      if(z<0||z>=life)continue;
      const speed=(.61+rand(j+3)*1.99)*power, vy=(.38+rand(j+4)*2.51)*power;
      const vx=cos(angle)*speed+cos(az)*drift,vz=sin(angle)*speed+sin(az)*drift;
      const drag=1-Math.exp(-2.12*z), height=p.y+vy*z-4.9*z*z;
      if(height<.07)continue;
      const fade=(1-z/life)**1.3;
      const end=q.set(p.x+vx*drag*.48,height,p.z+vz*drag*.48);
      const len=(.016+.054*rand(j+6))*(1-.35*z);
      const start=tmp.set(end.x-vx*(1-drag)*len,end.y-(vy-9.8*z)*len,end.z-vz*(1-drag)*len);
      dash(start,end,(lite?.046:.031)+.024*rand(j+7),i%4?col:pearl,1.55*fade);
      if(i%2===0)gleam(end,.083*power,col,fade*.71);
    }
  }
  function haze(p,t,s,r,col,a,n){
    for(let i=0;i<(lite?Math.ceil(n/2):n);i++){
      const j=s+i*17.9, u=rand(j)*tau;
      const v=t-.18*rand(j+1);
      if(v<0||v>1)continue;
      const spread=r*(.09+.56*v)*(.6+rand(j+2));
      q.set(p.x+cos(u)*spread,p.y+r*v*(.23+rand(j+3)*.51),p.z+sin(u)*spread);
      const m=r*(.22+.6*v);
      smoke.tile(q,right,up,m,m*.78,col,a*sin(v*Math.PI),2,s+i+v);
    }
  }
  // Short, branching fissures over the marble. Their ends cool first.
  function cracks(p,t,s,r,c,n){
    const size=ease(t*4.8)*r;
    for(let i=0;i<n;i++){
      const a=tau*((i+.27*rand(s+i))/n)+s;
      let x=p.x,z=p.z;
      const len=size*(.63+.37*rand(s+i+41))/7;
      for(let j=0;j<7;j++){
        const d=a+(rand(s+i*135+j)-.5)*1.27;
        tmp.set(x,.073,z);x+=len*cos(d);z+=len*sin(d);q.set(x,.073,z);
        dash(tmp,q,.062-j*.006,c,(1-t)*(1-.08*j)*1.22);
        if(j===3)dash(tmp,q.set(x+len*cos(d+1.12),.073,z+len*sin(d+1.12)),.026,c,.65*(1-t));
      }
    }
  }
  const centre=new V(),foot=new V(),point=new V(),base=new V(),top=new V(),along=new V(),across=new V();
  function ward(p,size,t,c,major){
    const a=ease(t*4)*(1-ease((t-.49)*1.96));
    const h=size*(.21+.79*ease(t*3.5));
    // A triptych, with the two outside leaves receding from the centre.
    for(let j=major?-1:0;j<=(major?1:0);j++){
      const r=j?.49:.74;
      point.copy(p).addScaledVector(right,j*size*.86).addScaledVector(view,-.16-Math.abs(j)*.21);
      point.y=h*r+.05;
      along.copy(right).addScaledVector(view,-j*.54).normalize();
      glow.tile(point,along,Y,r*size*.91,r*h,c,a*(j?.53:.96),3,t*2);
      if(!j)gleam(point,size*1.14,c,a*.29);
    }
    floor(p,size*1.08,c,a*.74,4,t);
  }
  function impact(e,t){
    const {kind,p,col,seed:s,power:r,heading}=e;
    const a=1-t;
    const g=foot.copy(p).setY(.084);
    const pop=1-ease(t*3.4);
    if(kind==='fall'){
      const size=r*.64*ease(t*5)*(1-ease((t-.62)/.38));
      floor(p,size*1.23,0x070511,1,8,t,smoke);
      floor(p,size*1.22,0xff641a,.87,7,t);
      floor(p,size*1.42,0xff761c,.6,1);
      lamp(g,0xff641f,.88*size);
      haze(g,t,s,r,0x493241,.72,7); sparks(g,t,s,gold,1.53,28);
      return;
    }
    if(kind==='ward'||kind==='block'){
      ward(p,r,t,col,false);
      sparks(p,t,s,col,r*.73,kind==='block'?17:8);
      return;
    }
    if(kind==='heal'||kind==='rise'){
      const scale=kind==='rise'?1.21:.66;
      floor(p,scale,col,sin(Math.PI*t)*.72,4,t);
      for(let i=0;i<(lite?4:9);i++){
        const v=t-rand(s+i)*.27;
        if(v<0)continue;
        const b=i*2.4+v*1.51;
        point.set(p.x+cos(b)*scale*.47,.18+v*1.28,p.z+sin(b)*scale*.47);
        dash(tmp.copy(point).addScaledVector(Y,-.16),point,.026,col,a);
        gleam(point,.12,pearl,a);
      }
      return;
    }
    if(kind==='poison'){
      haze(p,t,s,.56,col,.45,3);gleam(p,.35,col,a*.49);return;
    }
    const big=kind!=='hit';
    gleam(p,.68*r,col,pop*.96);
    gleam(p,.186*r,pearl,pop*1.11);
    floor(p,1.12*r,col,pop*.76,1);
    lamp(p,col,(big?1.27:.69)*r*pop);
    sparks(p,t*.73,s,col,r,big?36:14,heading,big?.64:.35);
    haze(p,t,s,.64*r,0x77626b,.42,big?5:2);
    if(big){
      // A glancing edge, not a screen flash.
      along.copy(right).multiplyScalar(cos(s)).addScaledVector(up,sin(s));
      tmp.copy(p).addScaledVector(along,-.74*r*pop);
      point.copy(p).addScaledVector(along,.74*r*pop);
      dash(tmp,point,.073,col,pop);
      if(kind==='critical')cracks(g,t,s,r*.83,col,5);
    }
  }
  function passage(e,t){
    const {kind,from,to,col,power:r,seed:s}=e;
    const a=sin(t*Math.PI),u=ease(t*1.27);
    const d=along.subVectors(to,from).normalize();
    const side=across.set(d.z,0,-d.x);
    if(kind==='grasp'){
      const reach=ease(t*1.98)*(1-ease((t-.62)/.38));
      const arm=(p,v)=>{
        p.lerpVectors(from,to,v*reach).addScaledVector(side,.22*sin(v*7.4-t*5.)*v);
        p.y+=sin(v*Math.PI)*.48*reach+.21*sin(v*8.2-t*6.2)*v;
      };
      curve(arm,.156*r,0x367184,1,37,9,t,smoke);
      gleam(to,.51,sea,a*.64);
      floor(to,.85*reach,sea,a*.66,7,t);return;
    }
    if(kind==='bolt'){
      for(let j=0;j<(lite?1:3);j++){
        const phase=Math.floor(t*5);
        curve((p,v)=>{
          const scale=sin(v*Math.PI);
          p.lerpVectors(from,to,v).addScaledVector(right,(rand(s+j+v*49+phase)-.5)*.33*scale);
          p.y+=.26*scale*(1+j*.36)+.17*scale*rand(100*v+j+phase);
        },j?.041:.086,j?col:pearl,a*(j?.59:1),19);
      }
      gleam(to,.62,col,a);return;
    }
    const wind=kind==='wind',water=kind==='tide',fire=kind==='fire',phantom=kind==='blink';
    const wide=wind||water||fire||phantom;
    const path=(p,v,j)=>{
      const z=wide?v*u:clamp(t*1.16-.41*(1-v));
      p.lerpVectors(from,to,z);
      const ang=z*9-6*t+j*2.4, spread=sin(z*Math.PI)*r;
      p.y+=spread*(.29+(wide?.22:.06)*sin(ang));
      p.addScaledVector(side,spread*(wide?.32:.14)*cos(ang));
      if(wind)p.addScaledVector(side,.26*z*sin(j+4*t));
    };
    if(fire||wind){
      for(let j=0;j<(lite?1:3);j++){
        curve((p,v)=>path(p,v,j),r*(fire?.37:.36),j?col:fire?0xed5411:0x605572,a*(fire?.85:.58),15,6,t+j,j||fire?glow:smoke);
      }
    }
    if(water){
      curve((p,v)=>path(p,v,1),.38*r,col,a*.94,20,5,t);
    }
    for(let j=0;j<(wide?(lite?4:7):2);j++){
      curve((p,v)=>path(p,v,j),r*(j?.023:.071),j?col:pearl,a*(j?.61:.98),wide?22:12);
    }
    path(centre,1,0);
    gleam(centre,.39*r,col,a*1.29);floor(centre,.78*r,col,a*.58,1);
    if(wide)lamp(centre,col,r*a*.78);
  }
  function invocation(e,t){
    const {kind,p,col,power:r,seed:s}=e;
    const a=sin(t*Math.PI);
    const g=foot.copy(p).setY(.083);
    if(kind==='ascend'||kind==='coronation'){
      const high=kind==='coronation',n=high?3:2;
      const radius=r*(.5+.27*ease(t*4));
      floor(g,radius,col,a*.84,4,t);
      for(let j=0;j<n;j++){
        const angle=j*tau/n+s+2*t;
        curve((pt,v)=>{
          const w=angle+v*2.6,span=radius*(.87-.58*v);
          pt.set(g.x+span*cos(w),g.y+r*v*1.58*ease(t*2.8),g.z+span*sin(w));
        },.028,j?col:pearl,a*.87,20);
      }
      lamp(g,col,a*1.33);sparks(g,t,s,col,r*1.4,high?24:16);
      return;
    }
    const wave=kind==='tidepool',gale=kind==='tempest',dark=kind==='abyss';
    if(kind==='gate'){ward(g,r,t,col,true);lamp(g,col,a);sparks(g,t,s,gold,1.31,23);return}
    if(kind==='fissure'||kind==='seven'){
      const size=r*ease(t*3.4);
      floor(p,size,0x2a181a,(1-t)*.83,8,t,smoke);
      cracks(p,t,s,r,col,kind==='seven'?7:11);
      haze(g,t,s,r*.81,0x826f64,.77,7);
      if(kind==='seven'){
        for(let j=0;j<7;j++){
          const b=j*tau/7+s+t*.20;
          // Separate high arcs for the seven cedar spirits.
          curve((pt,v)=>{
            const reach=size*(.31+.68*v), y=.75*size*sin(v*Math.PI)*(1-t);
            pt.set(g.x+reach*cos(b),g.y+y,g.z+reach*sin(b));
          },.076,j%2?pearl:col,1-t,16);
          point.set(g.x+size*cos(b)*.86,.11,g.z+size*sin(b)*.86);
          sparks(point,Math.max(0,t-.15)*.59,s+j,0xd6be77,.81,7);
        }
      }
      sparks(g,t*.86,s,col,1.4,32);lamp(g,col,(1-t)**3*1.69);
      return;
    }
    if(kind==='blessing'){
      floor(p,r,col,a*.88,4,t);
      for(let j=-1;j<=1;j+=2)for(let l=0;l<(lite?3:7);l++){
        curve((pt,v)=>{
          pt.copy(g).addScaledVector(right,j*(.1+.94*v-.062*l)*r);
          pt.y+=r*(.16+.83*v+.35*v*v-.064*l*v+.17*sin(v*3.14)+t*.22);
        },.043,col,a*.76,13);
      }
      sparks(g,t,s,col,r,17);return;
    }
    if(kind==='charge'){
      const size=r*(1.18-.52*t);
      floor(p,size,col,.85*a,4,t);
      gleam(p,.62*r,col,a*.66);lamp(p,col,a*.65);
      for(let j=0;j<(lite?4:10);j++){
        const b=j*2.4+s+t*1.74;
        point.set(p.x+cos(b)*size*.66,.12+t*t*(.46+rand(j+s)*.56),p.z+sin(b)*size*.66);
        gleam(point,.082,col,a*.9);
      }
      return;
    }
    const size=r*(.21+.79*ease(t*2.84));
    if(dark){
      floor(p,size*1.12,0x080619,a,8,t,smoke);
      floor(p,size*1.21,col,a*.86,7,t);
    }else if(wave)floor(p,size,0x134566,a*.86,8,t,smoke);
    floor(p,size*1.18,col,.6*a,7,t);
    if(gale||dark)haze(g,t,s,r,dark?0x413661:0x5b705a,.91,11);
    const count=lite?4:9;
    for(let j=0;j<count;j++){
      const band=(pt,v)=>{
        const phase=j*2.4+v*(wave?1.52:3.94)+t*(dark?-4.2:4.8);
        const dist=size*(wave?.49+.47*rand(j+s):.29+.68*v)*(.94+.075*sin(phase*3+j));
        const crest=wave?.68+.32*cos(phase*2.+t*5.):1;
        const h=r*(gale?.94*v:wave?.48*crest:.23*(1-v));
        pt.set(g.x+cos(phase)*dist,g.y+h*a,g.z+sin(phase)*dist);
      };
      if(wave||gale)curve(band,(wave?.273:.174)*r,wave?0x3879ad:0x59627d,a*.83,21,wave?5:6,j+t,smoke);
      curve(band,j===0?.084:.048,j%4?col:pearl,a*(gale?.69:.96),26);
      band(point,.48);
      if(wave&&j<6)sparks(point,t*.49,s+j,sea,.92,11);
      if(gale){
        // Torn leaf edges travel with the air instead of rising like embers.
        for(let h=1;h<=4;h++){
          const v=(t+rand(j+h*7))%1;
          band(point,v);band(tmp,v+.018);
          dash(point,tmp,.039,h%3?0xb4cbb0:0xdeb06a,sin(v*Math.PI)*a);
        }
      }
    }
    lamp(g,col,a*.97);
  }
  function add(style,kind,at,life,col,power=1,source=null,target=null,heading=0){
    if(cues.length>=(lite?64:128)){
      // Old debris yields to a fresh impact.
      const i=cues.findIndex(q=>q.age>=0&&(q.style==='impact'||q.style==='sign'&&!q.follow));cues.splice(i<0?0:i,1);
    }
    const p=at.clone();
    cues.push({style,kind,age:0,life,col,power,p,seed:seed++%251,heading,source,target,from:p.clone(),to:p.clone()});
  }
  // A creature's own mark (signatures.js). `draw` gets these brushes, the cue and its age from 0 to 1, and writes into
  // the same two meshes as everything above, so it costs a few quads and never a new material.
  const brush={gleam,floor,dash,curve,sparks,haze,cracks,lamp,glow,smoke,right,up,view,rand,ease,clamp,lite,pearl,X,Y,Z,
    a:new V(),b:new V(),c:new V(),d:new V()};
  function sign(draw,f,{at,life,heading=0,crit=false,power=0,col=gold,contact=0,follow=false,target=null,blow=0,falling=null}){
    add('sign','sign',at||anchor(f,point),life,col,1,follow?f:null,target,heading);
    const e=cues.at(-1);
    e.draw=draw;e.crit=crit;e.hard=power;e.contact=contact;e.follow=follow;e.size=f.size||1;e.star=f.star||1;e.actor=f;e.blow=blow;e.falling=falling;
  }
  // The hellmouth under a fallen champion.
  function gate(f,life){add('impact','fall',point.copy(f.g.position).setY(.3),life,gold,Math.min(1.17,f.size||1))}
  function tick(dt){
    for(let i=cues.length-1;i>=0;i--){
      const e=cues[i];
      if(e.falling&&e.falling===e.actor.fall)e.age=e.falling.t;else e.age+=dt; // a death's drawing keeps time with its body
      if(e.age>=e.life){cues.splice(i,1);continue}
      if(e.source?.g.visible&&e.source.g.position.y>=0){
        if(e.style==='passage'){
          // The launch point is fixed once the projectile is in flight.
          if(e.age<=dt||e.kind==='grasp'||e.kind==='fire'){
            const bone=e.source.mouthB||e.source.headB;
            if(bone&&['tide','fire','wind'].includes(e.kind))bone.getWorldPosition(e.from);
            else anchor(e.source,e.from);
          }
        }else if(e.source.air&&e.style!=='field')anchor(e.source,e.p);
        else e.p.copy(e.source.g.position).setY(.49*e.source.size);
      }
      if(e.target?.g.visible)anchor(e.target,e.to);
    }
  }
  function anchor(f,p){
    p.copy(f.body?.position||f.g.position);
    if(f.body)p.applyQuaternion(f.g.quaternion).add(f.g.position);
    p.y=Math.max(.12,p.y+.39*f.size);
    return p;
  }
  // `over` draws a finishing move across the whole picture, after everything else.
  function paint(camera,over=null){
    if(!cues.length&&!glowMeshActive&&!over)return;
    glowMeshActive=cues.length>0||!!over;
    smoke.front(!!over);glow.front(!!over);
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1);
    view.setFromMatrixColumn(camera.matrixWorld,2);
    for(const l of lamps)l.intensity=0;
    for(const e of cues){
      const t=e.age/e.life;
      if(e.style==='passage')passage(e,t);
      else if(e.style==='impact')impact(e,t);
      else if(e.style==='sign')e.draw(brush,e,t);
      else invocation(e,t);
    }
    over?.(smoke,glow,camera);
    smoke.end();glow.end();
  }
  function reset(){
    cues.length=0;glowMeshActive=false;for(const l of lamps)l.intensity=0;
    smoke.end();glow.end();
  }
  return {add,sign,gate,tick,paint,reset,anchor,group,dispose(){reset();scene.remove(group);smoke.dispose();glow.dispose()}};
}
