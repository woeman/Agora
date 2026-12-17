import * as T from 'three';
import {createCourt,courtRadius} from './court.mjs';
import {actor,reachFor,haloMap} from './actors.mjs';
import {createBattleVFX} from './battle-vfx.mjs';

const {min,max,sin,cos,PI}=Math;
const clamp=x=>min(1,max(0,x));
const colors={A:'#7edcff',B:'#ff877d'};
const cap={Roc:1.90,Huma:1.65,Simurgh:1.52,Peri:2.08,Garuda:2.13,Anzu:1.54,
  Pazuzu:1.42,Fafnir:2.14,Ifrit:2.27,Algol:1.59,Manticore:1.90,Mushussu:1.55};
const vector=new T.Vector3();
// World-space bounds apply to every rendered pose, including fractional
// frames, recoil and the old positions used to draw a wingtip trail.
const WING_SCALE=1.13,COURT_SCALE=1.84;
const scaleFor=u=>u.role==='pure'?WING_SCALE:
  ['Ifrit','Algol','Pazuzu','Peri'].includes(u.name)?1.38:1.30;
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export const impactHold=1000/12;
// Reserve the length of an extended primary plus a strip of stone inside
// the lip. Ease off the radial component as the bird banks into the turn.
const flightLimit=courtRadius*COURT_SCALE-3*WING_SCALE-.36;
function keepOverStone(u){
  const r=Math.hypot(u.x,u.z),start=flightLimit-.65;
  if(r<=start)return;
  const fraction=(start+.65*Math.tanh((r-start)/.65))/r;
  u.x*=fraction;u.z*=fraction;
}
// One short hold per exchange. In a flurry, prioritise the decisive
// contact. Keep incidental bolts and damage-over-time from stalling play.
export function impactTimes(events){
  const chosen=[];
  for(const e of events){
    const rank=e.kind==='clash'?4:e.kind==='death'?3:
      e.kind==='power'&&e.ability?2:['swoop','slam'].includes(e.kind)?1:0;
    if(!rank)continue;
    const last=chosen.at(-1);
    if(!last||e.at-last.at>=200)chosen.push({at:e.at,rank});
    else if(rank>last.rank)Object.assign(last,{at:e.at,rank});
  }
  return chosen.map(q=>q.at);
}
export function battlePresentation(sim){
  const clashes=[],hits=[];
  for(const e of sim.events){
    if(e.kind==='poison'||(e.kind!=='clash'&&!e.damage&&!e.absorbed))continue;
    const i=sim.names.indexOf(e.from),j=sim.names.indexOf(e.to);
    const frame=sim.at(e.at),a=frame[i],b=frame[j];
    const dx=b.x-a.x,dz=b.z-a.z,gap=Math.hypot(dx,dz);
    const heavy=e.kind==='clash'||e.kind==='slam'||e.kind==='swoop'||e.kind==='power'||!b.alive;
    const kick=(heavy?.37:.15)/max(.2,gap);
    hits.push({at:e.at,j,x:dx*kick,z:dz*kick,flash:e.kind==='clash'||!b.alive?1:heavy?.52:.13});
    if(e.kind!=='clash'||clashes.at(-1)?.at===e.at)continue;
    const separation=a.name==='Roc'||b.name==='Roc'?1.96:1.42;
    const spread=.5*max(0,separation-gap)/max(.01,gap);
    clashes.push({...e,i,j,x:dx*spread,z:dz*spread});
  }
  function poseAt(t){
    const frame=sim.poseAt(t).map(u=>({...u,displayScale:scaleFor(u),hitFlash:0}));
    const e=clashes.find(q=>q.at-t<280&&t-q.at<360);
    if(e){
      const q=smooth(1-Math.abs(t-e.at)/(t<e.at?280:360));
      for(const i of [e.i,e.j]){
        const u=frame[i],f=i===e.i?-q:q;
        u.x+=f*e.x;u.z+=f*e.z;
      }
    }
    // Reconstruct from the event log, so scrubbing backwards restores
    // the underlying pose and never adds a second physical impulse.
    for(const hit of hits){
      const age=t-hit.at;
      if(age<0)break;
      if(age>=360)continue;
      const u=frame[hit.j];
      u.hitFlash=max(u.hitFlash,hit.flash*(1-smooth(age/116)));
      if(u.grab||u.state==='grappled')continue;
      const recoil=(1-(1-clamp(age/97))**3)*(1-smooth((age-97)/263));
      u.x+=recoil*hit.x;u.z+=recoil*hit.z;
    }
    // Apply the same corridor before a hybrid jumps and after landing,
    // otherwise crossing zero height would shift its feet sideways.
    for(const u of frame)if(u.role==='pure'||u.role==='hybrid')keepOverStone(u);
    return frame;
  }
  return {clashes,poseAt};
}

function ring(radius,color,bird){
  const geometry=new T.RingGeometry(radius-(bird?.047:.032),radius,72);
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
    color,side:T.DoubleSide,depthWrite:false,transparent:true,toneMapped:false
  }));
  mesh.rotation.x=-PI/2;
  return mesh;
}

export function battleView(canvas,layer){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.15;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(16,1,.08,480);
  const arena=createCourt(T,scene,COURT_SCALE,true),map=haloMap();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let presentation;
  const fx=createBattleVFX(T,scene,map,WING_SCALE);
  scene.add(new T.HemisphereLight(0xe3edff,0xb88568,1.54));
  for(const [color,power,x,y,z] of [[0xffddae,2.84,-3,5,3],[0x8bcaff,3.3,2,3,-4],[0xffab6d,1.25,4,1,2]]){
    const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
  }
  const ink=layer.getContext('2d'),cast=new Map(),settings={angle:0,tilt:0,zoom:1,track:null,pair:null,mode:0,labels:1};
  let w,h;
  function resize(){
    w=max(1,canvas.clientWidth);h=max(1,canvas.clientHeight);
    renderer.setPixelRatio(min(devicePixelRatio,1.6,Math.sqrt(1650000/(w*h))));
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    const scale=min(2,devicePixelRatio);
    layer.width=w*scale;layer.height=h*scale;ink.setTransform(scale,0,0,scale,0,0);
  }
  async function prepare(sim,notify){
    rail.clear();presentation=battlePresentation(sim);
    const list=sim.at(0);
    // Decode in pairs to keep transient image and GLB memory bounded.
    for(let i=0;i<list.length;i+=2){
      await Promise.all(list.slice(i,i+2).map(async u=>{
        let a=cast.get(u.name);
        if(a&&a.rank!==u.star){
          a.base.geometry.dispose();a.base.material.dispose();a.dispose();cast.delete(u.name);a=null;
        }
        if(!a){
          a=await actor(u.name,map,u.star,true);
          const bird=u.role==='pure';
          a.root.scale.setScalar(scaleFor(u));
          a.rank=u.star;
          a.base=ring(u.name==='Fafnir'?1.22:bird?.85:u.bodyRadius?.97:.75,colors[u.side],bird);
          a.base.renderOrder=1;
          a.group.add(a.base);scene.add(a.group);cast.set(u.name,a);
        }
        a.base.material.color.set(colors[u.side]);
      }));
      notify?.(i+2);
    }
    resize();
  }
  // Pick a clear, three-quarter view on a portrait tap. The angle stays
  // fixed afterwards, so another champion crossing never spins the camera.
  function follow(sim,name,t,event){
    reset();
    settings.track=name;
    if(event?.kind==='clash'||event?.kind==='evade')settings.pair=event;
    const tilt=camera.aspect<1?1.24:1.26;
    settings.tilt=tilt-.87;
    let best=Infinity;
    for(let j=0;j<16;j++){
      const a=j*PI/8;
      let cost=0;
      for(let k=0;k<11;k++){
        const units=sim.at(t+200*k),hero=units.find(u=>u.name===name);
        if(!hero.alive)break;
        const weight=1-k/14;
        cost+=weight*.38*Math.abs(cos(hero.yaw-a)-.40);
        for(const v of units){
          if(!v.alive||v===hero)continue;
          const x=v.x-hero.x,y=v.height-hero.height,z=v.z-hero.z;
          const h=x*sin(a)+z*cos(a);
          // View the encounter side-on, including the two exit lanes.
          // A rival directly behind the subject can hide the entire pass.
          if(v.name===settings.pair?.to){
            const phase=t+k*200-event.at;
            const priority=phase>=0&&phase<=550?3.6:1;
            const side=x*cos(a)-z*sin(a);
            const projected=Math.hypot(side,y*cos(tilt)-h*sin(tilt));
            cost+=priority*(4*Math.abs(h)/max(.1,Math.hypot(x,z))+
              7*max(0,1-projected/min(2.65,max(.1,Math.hypot(x,z)))));
          }
          const depth=h*cos(tilt)+y*sin(tilt);
          if(depth<.15)continue;
          const gap=Math.hypot(x*cos(a)-z*sin(a),y*cos(tilt)-h*sin(tilt));
          const clear=v.name==='Fafnir'||v.role==='pure'?1.82:1.27;
          cost+=weight*max(0,1-gap/clear)**2*5;
        }
      }
      if(cost<best){best=cost;settings.angle=a-.19}
    }
  }
  // Fit the entire company in camera space. Each bound includes its own
  // depth, so even a ground fighter close to the lens keeps its feet.
  // Include the floor under airborne figures as well as the top of a wing.
  let railKey='';
  const rail=new Map();
  function shot(sim,t){
    const {track,mode,pair}=settings,high=mode===1;
    const a=settings.angle+(high?0:.19);
    const tilt=max(.25,min(1.52,(high?1.49:track?.87:1.25)+settings.tilt));
    const axis=new T.Vector3(sin(a)*cos(tilt),sin(tilt),cos(a)*cos(tilt));
    const right=new T.Vector3(cos(a),0,-sin(a));
    const up=new T.Vector3().crossVectors(axis,right);
    const sy=Math.tan(camera.fov*PI/360)*.895,sx=sy*camera.aspect;
    const key=[a,tilt,sx,track,pair?.at,pair?.start,pair?.end].join('/');
    if(railKey!==key){rail.clear();railKey=key}
    function frame(first,last){
      if(rail.has(first))return rail.get(first);
      let left=Infinity,rightmost=-Infinity,bottom=Infinity,top=-Infinity;
      let x=0,y=0,n=0;
      function include(u,h,w,v,d){
        vector.set(u.x,h,u.z);
        const r=vector.dot(right),s=vector.dot(up),z=vector.dot(axis)+d;
        left=min(left,r-w-sx*z);rightmost=max(rightmost,r+w+sx*z);
        bottom=min(bottom,s-v-sy*z);top=max(top,s+v+sy*z);
      }
      for(let at=first;at<=last;at+=80){
        const fixed=pair?.start!=null;
        const involved=e=>!track||e.from===track||e.to===track;
        const active=pair&&Math.abs(at-pair.at)<1460?pair:
          presentation.clashes.find(e=>involved(e)&&Math.abs(at-e.at)<1460);
        const favour=active?smooth((1460-Math.abs(at-active.at))/720):0;
        for(const u of presentation.poseAt(at)){
          if(!u.alive&&min(at,sim.duration)-u.deathAt>1000)continue;
          const bird=u.role==='pure',large=u.name==='Fafnir'||u.bodyRadius;
          const h=u.height+u.arc+(bird?.72:1.05);
          const span=bird?(u.name==='Roc'?2.21:2.04):large?2.20:1.62;
          include(u,h,span,bird?2.14:large?2.10:1.94,.48);
          include(u,0,bird?.94:.85,bird?.93:.85,0);
          const inDuel=u.name===active?.from||u.name===active?.to;
          const weight=u.name===track?1:fixed?Number(u.name===pair.to):
            inDuel&&(track||(!high&&!reduced))?favour:0;
          if(weight){
            vector.set(u.x,h,u.z);
            x+=weight*vector.dot(right);y+=weight*vector.dot(up);n+=weight;
          }
        }
      }
      let cx=(left+rightmost)*.5,cy=(bottom+top)*.5;
      // Fade back to a neutral board when the pair breaks away.
      const bias=track?1:.5*smooth(n/30);
      x=n?(track?x/n:cx+(x/n-cx)*bias):cx;
      y=n?(track?y/n:cy+(y/n-cy)*bias):cy;
      // Use any spare horizontal room to favour a selected duel.
      const distance=max(5.24/sy,7.20/sx,(rightmost-left)/2/sx,(top-bottom)/2/sy);
      cx=max(rightmost-distance*sx,min(left+distance*sx,cx*.60+x*.40));
      cy=max(top-distance*sy,min(bottom+distance*sy,cy*.82+y*.18));
      const result=new T.Vector3(cx,cy,distance);
      rail.set(first,result);
      return result;
    }
    // Interpolate overlapping three-second windows. All three cover the
    // current frame, including the fast dive out of an otherwise quiet glide.
    // A selected film interval stays on one lens from beginning to end.
    const view=new T.Vector3();
    if(pair?.start!=null)view.copy(frame(pair.start,pair.end+80));
    else{
      const step=960,k=Math.floor(t/step),q=t/step-k;
      for(let j=0;j<3;j++){
        const first=(k+j-2)*step;
        const w=j===0?.5*(1-q)**2:j===1?.5+q*(1-q):.5*q*q;
        view.addScaledVector(frame(first,first+3*step),w);
      }
    }
    const center=right.clone().multiplyScalar(view.x).addScaledVector(up,view.y);
    const zoom=view.z/settings.zoom;
    if(!reduced){
      const hit=presentation.clashes.find(e=>t>=e.at&&t-e.at<155);
      if(hit){
        const q=(t-hit.at)/155;
        const kick=(1-q)**3*cos(q*7)*min(zoom,20);
        center.addScaledVector(right,.0017*kick*Math.sign(hit.x*right.x+hit.z*right.z));
        center.addScaledVector(up,.0025*kick);
      }
    }
    camera.position.copy(center).addScaledVector(axis,zoom);
    camera.lookAt(center);camera.updateMatrixWorld();
  }
  function project(x,y,z){
    vector.set(x,y,z).project(camera);
    return {x:(1+vector.x)*.5*w,y:(1-vector.y)*.5*h};
  }
  // Greedy vertical lanes keep health readable when silhouettes cross.
  function markers(units,sim,t){
    ink.clearRect(0,0,w,h);
    if(!settings.labels)return;
    const slim=w<630||h<370,dense=settings.labels===2;
    const size=slim?29:Math.min(58,36+w/90);
    const tags=[];
    for(const u of units){
      if(!u.alive)continue;
      const body=project(u.x,u.height+u.arc+(cap[u.name]-.32*u.crouch)*u.displayScale,u.z);
      if(body.x<0||body.x>w||body.y< -6||body.y>h)continue;
      // The animated head can lead the body by more than a full body
      // length during a lunge. Keep the bar clear of the face.
      const head=cast.get(u.name).bones.head;
      let y=body.y;
      if(head){
        vector.setFromMatrixPosition(head.matrixWorld).project(camera);
        y=min(y,(1-vector.y)*.5*h);
      }
      const name=dense||settings.track===u.name||u.stun>0||u.state==='staggered';
      const x=max(size*.5+2,min(w-size*.5-2,body.x));
      tags.push({u,x,y:max(10,y-(slim?9:14)),name});
    }
    tags.sort((a,b)=>b.y-a.y);
    const placed=[];
    for(const tag of tags){
      const {u,x,name}=tag;
      const overlaps=other=>Math.abs(x-other.x)<(name||other.name?max(size+5,55):size+5);
      const rows=placed.filter(overlaps);
      let y=tag.y;
      for(const other of rows){
        const gap=other.name?24:12;
        if(y>=other.y-gap&&y<=other.y+(name?24:12))y=other.y-gap;
      }
      if(y<(name?22:6)){
        y=name?22:6;
        for(const other of rows.reverse())if(Math.abs(y-other.y)<24)y=other.y+(name?24:12);
      }
      y=Math.round(y);
      placed.push({x,y,name});
      if(Math.abs(y-tag.y)>13){
        ink.strokeStyle=colors[u.side]+'88';ink.lineWidth=1;ink.beginPath();
        ink.moveTo(x,y);ink.lineTo(x,tag.y+4);ink.stroke();
      }
      ink.fillStyle='#050917df';ink.fillRect(x-size/2-2,y-3,size+4,10);
      ink.fillStyle='#364050';ink.fillRect(x-size/2,y-1,size,4);
      ink.fillStyle=colors[u.side];ink.fillRect(x-size/2,y-1,size*u.hp/u.maxhp,4);
      ink.fillStyle='#e3bc71';ink.fillRect(x-size/2,y+4,size*u.mana/u.maxMana,1.4);
      if(name){
        ink.font='bold '+(slim?10:12)+'px Georgia';ink.textAlign='center';
        const text=u.state==='staggered'?'Pinned':u.stun>0?'Stunned':u.name;
        ink.lineWidth=3;ink.strokeStyle='#020815';ink.strokeText(text,x,y-6);
        ink.fillStyle='#fff2d7';ink.fillText(text,x,y-6);
      }
    }
  }
  function draw(sim,t){
    const units=presentation.poseAt(t);
    shot(sim,t);
    for(const u of units){
      const a=cast.get(u.name);
      const age=u.alive?0:t-u.deathAt;
      a.group.visible=age<1060;
      if(!a.group.visible)continue;
      a.base.visible=u.alive;
      a.base.position.set(u.x,.022,u.z);
      a.base.scale.setScalar(1);
      a.base.material.opacity=settings.track===u.name?1:.72;
      a.root.rotation.z=0;
      a.pose(u,t,'battle');
      if(u.role==='pure'||u.height>0||u.arc>0){
        // Keep the shadow on the stone, directly below the flight path.
        // The team ring is a floor projection, never a combat target.
        const h=clamp((u.height+u.arc)/3.6);
        const span=u.name==='Roc'?4.05:u.role==='pure'?3.76:2.95;
        const diameter=span*(1-.40*h);
        a.shadow.position.set(u.x,.016,u.z);
        a.shadow.scale.set(diameter,diameter*.78,1);
        a.shadow.material.opacity=.96-.37*h;
        a.base.material.opacity=.93-.13*h;
        a.base.scale.setScalar(1-.175*h);
      }
      if(!u.alive){
        const collapse=clamp(age/580);
        a.root.rotation.z=.88*collapse;
        a.root.position.y-=.32*collapse+3.5*clamp((age-510)/550)**2;
        a.shadow.material.opacity*=1-clamp(age/870);
      }
    }
    for(const u of units)if(u.alive&&u.grab){
      const other=cast.get(u.grab);
      if(other?.group.visible)reachFor(cast.get(u.name),other,Math.max(u.hold,.68*u.leap));
    }
    arena.update(t/1000);fx(t,sim,units,camera,presentation.poseAt);
    renderer.render(scene,camera);markers(units,sim,t);
    return units;
  }
  function reset(){Object.assign(settings,{angle:0,tilt:0,zoom:1,track:null,pair:null,mode:0})}
  return {prepare,settings,draw,resize,reset,follow};
}
