// Every mark is reconstructed from the fight clock. Seeking never leaves
// old projectiles on the board or spends a draw from the combat RNG.
import {tick} from './battle.mjs';

const {sin,cos,PI,hypot,max,min}=Math;
const tau=2*PI;
const clamp=n=>max(0,min(1,n));
const mix=(a,b,f)=>a+(b-a)*f;
const noise=n=>Math.abs(sin(n*427.137+7.9)*3916.17)%1;
const palette={
  Roc:0xffaa56,Huma:0xe9ca91,Simurgh:0x59efd3,Peri:0x95d5ff,
  Ifrit:0xff5a17,Algol:0xf59a76,Fafnir:0xff9229,Pazuzu:0xabce64,
  Anzu:0xa0b8ff,Garuda:0xffca54,Mushussu:0xc1e272,Manticore:0xf57955
};
const chest={Pazuzu:.88,Anzu:.80,Garuda:1.14,Peri:1.06,Ifrit:1.21,
  Fafnir:.86,Algol:.80,Roc:.59,Huma:.48,Simurgh:.58,Manticore:.93,Mushussu:.80};
const ivory=0xffeac0;
const span={Roc:1.38,Huma:.91,Simurgh:1.08};
// Lit and shaded vanes. The split at the trailing edge breaks the silhouette.
const quills={Roc:[0xdea46e,0x784438],Huma:[0xfff5d6,0xceab72],
  Simurgh:[0x64d6bf,0x246981],gold:[0xffdc92,0xc3803c]};
const vane=[[0,0,0],[.14,.11,.08],[.30,.77,.53],[.52,1,.61],
  [.60,.53,.57],[.63,.90,.55],[.81,.63,.42],[1,0,0]];
const contacts=new Set(['strike','clash','catch','swoop','snap','rake']);
const impacts=new Set([...contacts,'power','ember','spell','bolt']);

// Batch the bright strokes, halos and dust separately. Only the active
// prefix of each preallocated buffer is uploaded, even in a crowded fight.
function batch(T,scene,limit,map,mode='light'){
  const smoke=mode==='dust',floor=mode==='floor';
  const geo=new T.BufferGeometry(),idx=[],uv=[];
  const pos=new T.BufferAttribute(new Float32Array(limit*12),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(limit*16),4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',pos);geo.setAttribute('color',rgba);
  for(let i=0;i<limit*4;i+=4){
    idx.push(i,i+1,i+2,i,i+2,i+3);
    if(map)uv.push(0,0,1,0,1,1,0,1);
  }
  geo.setIndex(idx);
  if(map)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mat=new T.MeshBasicMaterial({
    vertexColors:true,map:map||null,transparent:true,side:T.DoubleSide,
    depthWrite:false,toneMapped:false,forceSinglePass:true,
    blending:smoke||mode==='feather'?T.NormalBlending:T.AdditiveBlending
  });
  // A ground flash multiplies the colour already in the framebuffer.
  // The gold catches light, the deep seams stay dark, and the shadows
  // drawn afterwards still anchor the birds to the floor.
  if(floor)Object.assign(mat,{
    premultipliedAlpha:true,blending:T.CustomBlending,
    blendSrc:T.DstColorFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
  });
  const mesh=new T.Mesh(geo,mat),color=new T.Color();
  mesh.frustumCulled=false;mesh.renderOrder=floor?-1:smoke?3:mode==='feather'?3.5:map?4:5;
  scene.add(mesh);
  let n=0;
  return {
    quad(a,b,c,d,hue,alpha){
      if(n>=limit*4||alpha<=.001)return;
      color.setHex(hue);
      pos.setXYZ(n,a.x,a.y,a.z);pos.setXYZ(n+1,b.x,b.y,b.z);
      pos.setXYZ(n+2,c.x,c.y,c.z);pos.setXYZ(n+3,d.x,d.y,d.z);
      for(let i=0;i<4;i++)rgba.setXYZW(n++,color.r,color.g,color.b,alpha);
    },
    flush(){
      mesh.visible=n>0;
      geo.setDrawRange(0,n*1.5);
      if(n)for(const attr of [pos,rgba]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;
      }
      n=0;
    },
    dispose(){mesh.removeFromParent();geo.dispose();mat.dispose()}
  };
}

export function createBattleVFX(T,scene,map,wingScale=1){
  const lines=batch(T,scene,1100),glow=batch(T,scene,140,map),dust=batch(T,scene,140,map,'dust');
  const floor=batch(T,scene,24,map,'floor'),feathers=batch(T,scene,640,null,'feather');
  const v=()=>new T.Vector3();
  const a=v(),b=v(),c=v(),d=v(),up=v(),right=v(),forward=v(),wide=v();
  const start=v(),end=v(),p=v(),prev=v(),loc=v(),tip=v(),base=v();
  const scaleOf=u=>u.displayScale??(u.role==='pure'?wingScale:1);
  function soft(pool,x,y,z,w,h,hue,opacity){
    a.set(x,y,z).addScaledVector(right,-w).addScaledVector(up,-h);
    b.copy(a).addScaledVector(right,2*w);
    c.copy(b).addScaledVector(up,2*h);
    d.copy(c).addScaledVector(right,-2*w);
    pool.quad(a,b,c,d,hue,opacity);
  }
  function flare(x,y,z,r,col,opacity){soft(glow,x,y,z,r,r,col,opacity)}
  function stroke(u,v,w0,w1,col,opacity){
    wide.subVectors(v,u).cross(forward).normalize();
    a.copy(u).addScaledVector(wide,w0);b.copy(v).addScaledVector(wide,w1);
    c.copy(v).addScaledVector(wide,-w1);d.copy(u).addScaledVector(wide,-w0);
    lines.quad(a,b,c,d,col,opacity);
  }
  function ring(x,y,z,r,thickness,col,alpha,arc=tau,offset=0){
    const n=Math.ceil(50*arc/tau);
    for(let i=0;i<=n;i++){
      const theta=offset+arc*i/n,dx=sin(theta),dz=cos(theta);
      b.set(x+r*dx,y,z+r*dz);
      c.set(b.x-thickness*dx,y,b.z-thickness*dz);
      if(i)lines.quad(a,b,c,d,col,alpha*(arc===tau?1:sin(PI*(i-.5)/n)));
      a.copy(b);d.copy(c);
    }
  }
  function burst(x,y,z,t,col,count,intensity,key){
    if(t>.48)return;
    for(let i=0;i<count;i++){
      const j=i+key,angle=2.4*j,speed=(1.3+noise(j)*2.8)*intensity;
      const s=speed*t,dy=.44+noise(j+2)*1.8,f=clamp(1-t*(1.8+noise(j-8)));
      tip.set(x+s*sin(angle),y+s*dy-7*t*t,z+s*cos(angle));
      if(tip.y<.025)continue;
      base.set(tip.x-.10*f*sin(angle),tip.y-(.08*dy-.23*t)*f,tip.z-.1*f*cos(angle));
      stroke(base,tip,.003,.018*f,i%4?col:ivory,.96*f);
    }
  }

  // World-aligned, with the same soft falloff as the existing light map.
  function reflect(x,z,t,r,strength){
    if(t>=.30)return;
    const fade=1-t/.30;
    r*=1+.22*(1-fade);
    const y=.004;
    a.set(x-r,y,z-r);b.set(x+r,y,z-r);c.set(x+r,y,z+r);d.set(x-r,y,z+r);
    floor.quad(a,b,c,d,0xffc385,strength*fade*fade);
  }

  // A quill tumbles in the plane of its flight, then rolls about its
  // curved shaft. The darker narrow vane occasionally turns edge-on.
  const axis=v(),across=v(),stem=v(),left=v(),rightEdge=v();
  function plumage(x,y,z,t,theta,key,bird,size,count){
    for(let i=0;i<count;i++){
      const j=key+i*3.7,age=t+.062,life=.46+.30*noise(j+2);
      if(t>=life)continue;
      const angle=theta+i*2.40+noise(j)-.5,sx=sin(angle),cz=cos(angle);
      const drift=(1-Math.exp(-4.3*age))*size*(.95+1.38*noise(j+1));
      const lift=(1.6+3.7*noise(j+6))*age-6.4*age*age;
      const yaw=sin(age*13+j)*age*.38;
      p.set(x+drift*sx+yaw*cz,y+lift,z+drift*cz-yaw*sx);
      const fade=clamp((life-t)*6)*clamp((p.y-.035)*5);
      if(!fade)continue;
      const turn=j+(i%2?-1:1)*(1-Math.exp(-1.8*age))*(6+4*noise(j+5));
      const roll=j*3+age*(6+8*noise(j+7));
      axis.set(sx*cos(turn),sin(turn),cz*cos(turn));
      across.set(cz*cos(roll)-sx*sin(turn)*sin(roll),cos(turn)*sin(roll),
        -sx*cos(roll)-cz*sin(turn)*sin(roll));
      const len=(.28+.26*noise(j+3))*size;
      const [light,dark]=i%3===1?quills.gold:quills[bird];
      for(let k=0;k<vane.length;k++){
        const [q,l,r]=vane[k],w=len*.18;
        stem.copy(p).addScaledVector(axis,len*(q-.46)).addScaledVector(across,-w*q*q);
        left.copy(stem).addScaledVector(across,l*w);
        rightEdge.copy(stem).addScaledVector(across,-r*w);
        if(k){
          feathers.quad(a,left,stem,b,light,fade);
          feathers.quad(b,stem,rightEdge,c,dark,fade);
        }
        a.copy(left);b.copy(stem);c.copy(rightEdge);
      }
      base.copy(p).addScaledVector(axis,-.56*len);
      tip.copy(p).addScaledVector(axis,.29*len).addScaledVector(across,-len*.082);
      stroke(base,tip,len*.023,.001,ivory,.62*fade);
    }
  }

  // Pre-roll the spray to clear the talons on the held contact frame.
  // Sparks brake hard while the heavier feathers carry on past them.
  function contact(x,y,z,t,theta,key,bird,size){
    reflect(x,z,t,2.65*size,1.09*size);
    if(quills[bird])plumage(x,y,z,t,theta,key,bird,size,Math.round(9*size));
    if(t>=.44)return;
    const heat=clamp(1-t/.18);
    const r=size*(.74+.26*heat);
    flare(x,y,z,1.29*r,0xffac52,.65*heat);
    flare(x,y,z,.5*r,0xfff2d4,heat);
    soft(glow,x,y,z,1.52*r,.155*r,ivory,.82*heat*heat);
    const count=Math.round(35*size);
    for(let i=0;i<count;i++){
      const j=key+i,age=t+.055;
      const life=.17+.27*noise(j+2),fade=clamp(1-t/life);
      if(!fade)continue;
      const angle=theta+2.4*i+.61*noise(j);
      const speed=(6.1+9.7*noise(j+9))*size,vertical=sin(2.1*i+key)*.88+.20;
      const vx=sin(angle)*speed,vz=cos(angle)*speed,vy=vertical*speed;
      const trail=age-(.021+.029*noise(j+7))*fade;
      const h=(1-Math.exp(-6*age))/6,k=(1-Math.exp(-6*trail))/6;
      tip.set(x+h*vx,y+h*vy-6*age*age,z+h*vz);
      if(tip.y<.025)continue;
      base.set(x+k*vx,y+k*vy-6*trail*trail,z+k*vz);
      const w=(.016+.019*noise(j+4))*fade*size;
      stroke(base,tip,.002,w,i%3&&fade>.56?ivory:0xff9d49,fade);
      if(i%3===0)flare(tip.x,tip.y,tip.z,.122*size,0xffae57,.74*fade);
    }
  }

  function bolt(source,target,f,col,key){
    const id=source.name,spine=id==='Manticore',fire=id==='Ifrit',wind=id==='Pazuzu';
    const electric=id==='Anzu',lift=fire?.32:spine?.16:.51;
    const y=source.height+scaleOf(source)*(spine?1.86:chest[id]||.8);
    start.set(source.x,y,source.z);
    end.set(target.x,target.height+scaleOf(target)*(chest[target.name]||.8)+(target.arc||0),target.z);
    const theta=Math.atan2(end.x-start.x,end.z-start.z);
    const dx=cos(theta),dz=-sin(theta);
    const head=spine?.055:fire?.107:.073;
    for(let i=0;i<=10;i++){
      const q=i/10,k=max(0,f-q*(spine?.22:.43)),curve=sin(k*PI);
      const zig=electric?(noise(key+Math.floor(k*20))-.5)*.19:0;
      const drift=zig+curve*(wind?.18:.06)*sin(k*11);
      p.lerpVectors(start,end,k);
      p.y+=lift*curve+zig;p.x+=dx*drift;p.z+=dz*drift;
      if(!i){
        flare(p.x,p.y,p.z,head*5.3,col,.80);
        flare(p.x,p.y,p.z,head*1.75,ivory,1);
      }else{
        const r=head*(1-q);
        stroke(prev,p,r+.005,r*.65,col,.94*(1-q*q));
        if(i<=4)stroke(prev,p,r*.46,r*.23,ivory,.89);
        if(fire&&i%2===0)flare(p.x,p.y,p.z,r*5.6,0xfd4b0b,.50);
      }
      prev.copy(p);
    }
  }

  function swipes(x,y,z,theta,t,id,col){
    // The arc lies across the incoming direction. The leading edge bites
    // down first, followed by the other claws and a tapered afterimage.
    const count=id==='rake'?3:id==='snap'?2:1;
    for(let k=0;k<count;k++){
      const f=clamp((t-k*.016)/.245);
      if(f>=1||!f)continue;
      const far=min(1,f*2.7),near=max(0,f*1.52-.52);
      for(let i=0;i<=8;i++){
        const u=i/8,h=mix(near,far,u),r=(h-.5)*.94;
        const offset=.13*cos(h*PI*2),sx=sin(theta),cz=cos(theta);
        p.set(x+cz*r+sx*offset,y+.11*k+(id==='snap'&&k?1:-1)*r*.65,z-sx*r+cz*offset);
        if(i)stroke(prev,p,.037*sin(PI*(u-.125)),.037*sin(PI*u),k?col:ivory,.94*(1-f));
        prev.copy(p);
      }
    }
  }

  function pulse(x,y,z,t,col,death,key){
    if(t>=1.2)return;
    for(let i=0;i<(death?18:8);i++){
      const s=t-.21*noise(i+key),k=clamp(s);
      if(!k||k>=1)continue;
      const r=(.26+.41*noise(key+i+1))*(1-.62*k),theta=i*2.4+k*(death?1.5:3.4);
      tip.set(x+r*sin(theta),y+k*(.78+noise(key-i)*1.45),z+r*cos(theta));
      base.set(tip.x-.024*cos(theta),tip.y-.15,tip.z+.024*sin(theta));
      stroke(base,tip,.003,.022*sin(PI*k),i%3?col:ivory,.92*(1-k*k));
    }
    if(t<.64)flare(x,y+.42+t*.75,z,.64+t,col,.54*(1-t/.64));
  }
  function shock(x,z,t,col,radius,stomp,key){
    if(t>=.84)return;
    const f=t/.84,r=radius*(1-(1-f)**3),weight=(1-f)**2;
    ring(x,.041,z,r,.08*(1-f),col,.95*weight);
    for(let j=0;j<9;j++){
      const angle=j*2.4+key,sx=sin(angle),cz=cos(angle);
      const h=r*(.5+noise(j+key)*.48),w=(.27+.38*f);
      soft(dust,x+h*sx,.11+f*.29,z+h*cz,w,w*.75,stomp?0xb6642a:0xaba298,.42*weight);
      if(stomp){
        prev.set(x,.045,z);
        for(let n=1;n<=4;n++){
          const k=n/4,dev=.24*(noise(j*6+n)-.5);
          p.set(x+h*k*sx+dev*cz,.045,z+h*k*cz-dev*sx);
          stroke(prev,p,.032*(1-k+.25),.032*(1-k),n===1?ivory:col,.82*weight);
          prev.copy(p);
        }
      }
    }
  }
  // Sample the swept primaries in world space. Each packet of air stays
  // where it was shed, rolling outwards as the bird passes. A short wake
  // survives the flare without attaching itself to the landed bird.
  const packet=()=>({center:v(),fringe:v(),strength:0});
  const wake=Array.from({length:10},packet),smoothed=[packet(),packet()];
  function slipstream(ms,at,units,duration){
    const first=Math.ceil(ms/tick)-1;
    const life=8*tick;
    for(let i=0;i<units.length;i++){
      if(units[i].role!=='pure')continue;
      for(let sign=-1;sign<=1;sign+=2){
        let last=null,tail=null;
        for(let j=0;j<wake.length;j++){
          const time=j?(first-j+1)*tick:ms;
          if(time<0||ms-time>life)break;
          const u=j?at(time)[i]:units[i];
          const f=(ms-time)/life;
          const power=u.alive&&time<=duration?u.wind:0;
          const point=wake[j];
          if(!power&&(!last||!last.strength)){last=tail=null;point.strength=0;continue}
          const sx=sin(u.yaw),cz=cos(u.yaw);
          const sweep=.18+.43*u.fold+.12*u.stream;
          const radius=wingScale*span[u.name]*(1-.42*u.fold)+.34*f*f;
          const lateral=sign*radius*cos(u.bank);
          const y=u.height+wingScale*(chest[u.name]+.10+sweep*sin(u.pitch))+
            sign*radius*sin(u.bank)+.08*sin(5*f+sign)*f;
          const back=wingScale*sweep*cos(u.pitch)+.22*f;
          point.center.set(u.x+cz*lateral-sx*back,max(.075,y),u.z-sx*lateral-cz*back);
          const curl=4.7*f+time*.012+sign;
          const edge=sign*(.13+.14*f+.045*cos(curl));
          point.fringe.copy(point.center);
          point.fringe.x+=cz*edge;point.fringe.z-=sx*edge;
          point.fringe.y+=.07*sin(curl)+.12*f;
          point.strength=(power||0)*(1-f*f);
          if(last){
            // Corner cutting smooths the 40 ms samples into curved
            // filaments, even when the next tick changes heading.
            if(!power&&j>1&&wake[j-2].strength){
              point.center.lerpVectors(wake[j-2].center,last.center,1.65);
              point.fringe.lerpVectors(wake[j-2].fringe,last.fringe,1.65);
            }
            tail??=last;
            for(let k=0;k<2;k++){
              const r=k?.75:.25,cut=smoothed[k];
              cut.center.lerpVectors(last.center,point.center,r);
              cut.fringe.lerpVectors(last.fringe,point.fringe,r);
              cut.strength=mix(last.strength,point.strength,r);
              const lo=tail.strength,hi=cut.strength,m=(lo+hi)/2;
              // Thin silver core and a broader, translucent edge. Use the
              // existing depth-tested stroke batch, no additional draws.
              stroke(tail.center,cut.center,.090*lo,.090*hi,0xADD6EE,.19*m);
              stroke(tail.center,cut.center,.027*lo,.027*hi,0xEDFBFF,.81*m);
              if(m>.28){
                const fragment=clamp(.58+.79*sin(7*f+ms*.017+sign));
                stroke(tail.fringe,cut.fringe,.014*lo,.014*hi,0xDBF5FF,.64*m*fragment);
              }
              tail=cut;
            }
          }
          last=point;
        }
      }
    }
  }
  function tracks(ms,at,units){
    // One history lookup per slice for the entire board. Dust stays at
    // the push-off point even when the attacker has already changed lane.
    for(let j=0;j<6;j++){
      const k=Math.floor(ms/80)-j;
      if(k<0)continue;
      const h=at(k*80),f=(ms-k*80)/480;
      for(let i=0;i<units.length;i++){
        const u=h[i];
        if(!u.alive)continue;
        if(u.name==='Peri'||(u.role==='pure'&&u.height>.65)){
          const peri=u.name==='Peri',r=.02*(1-f);
          const x=u.x+sin(k)*.11,z=u.z+cos(k*1.4)*.11,y=u.height+.16+noise(k)*.1;
          base.set(x,y-r*1.6,z);tip.set(x,y+r*1.6,z);
          stroke(base,tip,r*.62,.001,palette[u.name],.87*(1-f));
          if(peri)flare(x,y,z,.14,palette[u.name],.34*(1-f));
        }
        const kick=max(u.bound||0,u.scurry||0,u.surge||0,(u.flail||0)*.65);
        if(kick>.14&&u.height<.04&&u.arc<.06){
          const w=(.24+f*.43)*kick,side=k%2?.21:-.21;
          const x=u.x-.48*sin(u.yaw)+side*cos(u.yaw),z=u.z-.48*cos(u.yaw)-side*sin(u.yaw);
          soft(dust,x,.075+f*.12,z,w,w*.68,0xb29a78,.37*(1-f));
        }
      }
    }
  }

  // Consult earlier events, never the previous render. Chained hits and
  // area spells get a smaller accent even on the first frame after seeking.
  function repeated(events,i){
    const e=events[i];
    for(let j=i-1;j>=0&&e.at-events[j].at<245;j--){
      const prev=events[j];
      if(impacts.has(prev.kind)&&(prev.to===e.to||prev.from===e.from))return true;
    }
    return false;
  }

  function update(ms,sim,units,camera,displayPoseAt=sim.at){
    // One displayed pose per historical tick, shared by both wings of
    // every flyer, the trails and any contact at the same instant.
    const samples=new Map([[ms,units]]);
    function at(time){
      if(!samples.has(time))samples.set(time,displayPoseAt(time));
      return samples.get(time);
    }
    up.set(0,1,0).applyQuaternion(camera.quaternion);
    right.set(1,0,0).applyQuaternion(camera.quaternion);
    forward.set(0,0,1).applyQuaternion(camera.quaternion);
    tracks(ms,at,units);
    slipstream(ms,at,units,sim.duration);
    const events=sim.events;
    let hi=events.length,lo=0;
    while(lo<hi){
      const m=(lo+hi)>>1;
      if(events[m].at<=ms)lo=m+1;else hi=m;
    }
    let lastClash=-1;
    for(let i=lo-1;i>=0;i--){
      const e=events[i],t=(ms-e.at)/1000,id=e.kind;
      if(t>1.3)break;
      if(id==='miss'||id==='dodge'||id==='poison')continue;
      const col=palette[e.from]||ivory;
      const key=e.at*.017+i;
      const target=units.find(u=>u.name===e.to);
      if(id==='shot'){
        if(t*1000<e.travel&&target){
          const from=at(e.at).find(u=>u.name===e.from);
          if(from)bolt(from,target,t*1000/e.travel,col,key);
        }
        continue;
      }
      if(id==='death'){
        const victim=at(e.at).find(u=>u.name===e.to);
        pulse(victim.x,victim.height+.09,victim.z,t,palette[e.to]||ivory,true,key);
        continue;
      }
      if(id==='spring'){
        if(t<.46){
          const from=sim.at(e.at).find(u=>u.name===e.from),h=t/.46;
          const dir=from?.yaw||0;
          for(const k of [-1,1]){
            const x=e.x-(.57+.44*h)*sin(dir)+k*.25*cos(dir);
            const z=e.z-(.57+.44*h)*cos(dir)-k*.25*sin(dir);
            soft(dust,x,.07+.2*h,z,.46+.3*h,.29+.25*h,0xb7a88a,.40*(1-h));
          }
        }
        continue;
      }
      if(id==='blink'){
        if(t<.35){
          const old=sim.at(max(0,e.at-1)).find(u=>u.name===e.from);
          const next=sim.at(e.at).find(u=>u.name===e.from);
          if(old&&next){
            const f=t/.35;
            for(let j=0;j<10;j++){
              const q=j/10;
              const x=mix(old.x,next.x,q),z=mix(old.z,next.z,q);
              const y=.42+.65*sin(q*PI)+f*.23;
              flare(x,y,z,.21,col,.32*(1-f));
              tip.set(x,y+.10,z);base.set(x,y-.1,z);
              stroke(base,tip,.018,.002,col,.72*(1-f));
            }
          }
        }
        continue;
      }
      if(id==='heal'||id==='haste'||id==='rise'){
        if(target?.alive){
          // Passive drain can tick repeatedly. Reserve the full spiralling
          // mote effect for actual cast healing and a return to life.
          if(e.from===e.to&&id==='heal'){
            if(t<.27)flare(target.x,target.height+.60,target.z,.55,0x56edbb,.35*(1-t/.27));
          }else pulse(target.x,target.height+.06,target.z,t,id==='heal'?0x56edbb:col,false,key);
        }
        continue;
      }
      if(id==='stomp'||id==='slam'){
        const stomp=id==='stomp';
        const {x,z}=stomp?e:at(e.at).find(u=>u.name===e.to);
        if(stomp)reflect(x,z,t,2.12,.56);
        else contact(x,.29,z,t,0,key,e.to,.89);
        shock(x,z,t,stomp?0xff842b:ivory,stomp?3.30:1.91,stomp,key);
        if(stomp)burst(e.x,.21,e.z,t,col,13,1.05,key);
        continue;
      }
      if(id==='cast'&&e.from==='Pazuzu'&&t<1.24){
        const f=t/1.24;
        for(let k=0;k<8;k++){
          const theta=t*4+k*2.4,r=(.70+noise(k)*.94)*clamp(t*3);
          soft(dust,e.x+r*sin(theta),e.y+.18+f*.55,e.z+r*cos(theta),
            .55,.30+.46*f,0x9eab53,.39*(1-f));
        }
      }
      if(t>.76)continue;
      if(id==='cast'){
        const actor=units.find(u=>u.name===e.from);
        if(t<.5&&actor?.alive){
          const y=actor.height+scaleOf(actor)*(chest[e.from]||.8),f=t*2;
          flare(actor.x,y,actor.z,.78,col,.68*(1-f));
          for(let j=0;j<2;j++)ring(actor.x,actor.height+.24+f*.74,actor.z,
            .79-.39*f,.045,col,.85*(1-f),PI*.86,t*6+j*PI);
        }
        continue;
      }
      if(!impacts.has(id))continue;
      const frame=at(e.at),from=frame.find(u=>u.name===e.from),other=frame.find(u=>u.name===e.to);
      if(!from||!other)continue;
      if(id==='clash'){
        // Mutual hits count as one contact even with a heal in between.
        if(lastClash===e.at)continue;
        lastClash=e.at;
        // Huma's short feet reach less far beyond her breast.
        const f=from.name==='Huma'?.32:other.name==='Huma'?.68:.5;
        const dx=other.x-from.x,dz=other.z-from.z;
        contact(from.x+f*dx,(from.height+other.height)/2+(f===.5?.46:.52)*wingScale,
          from.z+f*dz,t,Math.atan2(dx,dz),key,e.to,1);
        continue;
      }
      const dx=other.x-from.x,dz=other.z-from.z,dist=hypot(dx,dz),angle=Math.atan2(dx,dz);
      const close=contacts.has(id),scale=scaleOf(other);
      const frac=close?min(.5,scale*(other.bodyRadius||.46)/max(.1,dist)):0;
      const y=other.height+(other.arc||0)+scale*(id==='catch'?.29:chest[e.to]||.79);
      loc.set(other.x-dx*frac,y,other.z-dz*frac);
      if(id==='power'&&span[e.from]&&e.ability){
        contact(loc.x,y,loc.z,t,angle,key,span[e.to]?e.to:e.from,1.14);
      }else if(id==='swoop'||id==='catch'){
        contact(loc.x,y,loc.z,t,angle,key,span[e.to]?e.to:e.from,id==='catch'?.71:.78);
      }else{
        const quick=repeated(events,i),size=quick?.68:1;
        if(span[e.to]&&!quick)plumage(loc.x,y,loc.z,t,angle,key,e.to,.62,3);
        reflect(loc.x,loc.z,t,close?1.48:1.22,(close?.41:.32)*size);
        if(t<.22){
          const f=1-t/.22;
          flare(loc.x,y,loc.z,(.65+.31*f)*size,col,.84*f*size);
          flare(loc.x,y,loc.z,.39*size,ivory,f);
        }
        burst(loc.x,y,loc.z,t,col,quick?5:id==='power'?13:9,.82*size,key);
      }
      if(close&&t<.29)swipes(loc.x,y,loc.z,angle,t,id,col);
    }
    lines.flush();dust.flush();glow.flush();floor.flush();feathers.flush();
  }
  update.dispose=()=>{lines.dispose();dust.dispose();glow.dispose();floor.dispose();feathers.dispose()};
  return update;
}
