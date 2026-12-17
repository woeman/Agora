import * as T from 'three';
import {createCourt} from './court.mjs';
import {actor,reachFor,haloMap} from './actors.mjs';
import {createBattleVFX} from './battle-vfx.mjs';

const {min,max,sin,cos,PI}=Math;
const clamp=x=>min(1,max(0,x));
const colors={A:'#7edcff',B:'#ff877d'};
const cap={Roc:1.90,Huma:1.65,Simurgh:1.52,Peri:2.08,Garuda:2.13,Anzu:1.54,
  Pazuzu:1.42,Fafnir:2.14,Ifrit:2.27,Algol:1.59,Manticore:1.90,Mushussu:1.55};
const vector=new T.Vector3();
function ring(radius,color){
  const geometry=new T.RingGeometry(radius-.028,radius,54);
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
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.08,138);
  const arena=createCourt(T,scene,1.84),map=haloMap();
  const fx=createBattleVFX(T,scene,map);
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
    const list=sim.at(0);
    // Decode in pairs to keep transient image and GLB memory bounded.
    for(let i=0;i<list.length;i+=2){
      await Promise.all(list.slice(i,i+2).map(async u=>{
        let a=cast.get(u.name);
        if(a&&a.rank!==u.star){
          a.base.geometry.dispose();a.base.material.dispose();a.dispose();cast.delete(u.name);a=null;
        }
        if(!a){
          a=await actor(u.name,map,u.star);
          a.rank=u.star;a.base=ring(u.name==='Fafnir'?1.04:u.bodyRadius?.82:.63,colors[u.side]);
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
    const tilt=camera.aspect<1?.55:.40;
    settings.tilt=tilt-.39;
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
  // Fit an envelope around the living fighters, averaged over a short
  // interval so a dive or a knockout does not cause a camera jump.
  function shot(sim,t){
    const track=settings.track;
    const high=settings.mode===1;
    const a=settings.angle+(high?0:.19);
    const tilt=max(.14,min(1.48,(high?1.26:track?.39:.77)+settings.tilt));
    const axis=new T.Vector3(sin(a)*cos(tilt),sin(tilt),cos(a)*cos(tilt));
    const right=new T.Vector3(cos(a),0,-sin(a));
    const up=new T.Vector3().crossVectors(axis,right);
    const f=Math.tan(camera.fov*PI/360);
    const center=new T.Vector3();
    let total=0,zoom=0;
    for(let k=-5;k<=5;k++){
      // Fast passes need a shorter tracking window than the overview.
      const time=t+k*(track?94:180),p=sim.at(time),weight=6-Math.abs(k);
      const focus=p.find(u=>u.name===track&&(u.alive||time-u.deathAt<900));
      const active=p.filter(u=>u.alive||time-u.deathAt<420);
      let x=0,z=0,y=0;
      for(const u of active){x+=u.x;z+=u.z;y+=u.height}
      const n=max(1,active.length);
      const c=focus?new T.Vector3(focus.x,focus.height+.83+.69*focus.arc,focus.z):
        new T.Vector3(.65*x/n,1.07+.82*y/n,.65*z/n);
      let radius=focus?max(track==='Fafnir'?10.4:8.9,6.55/camera.aspect):12.8;
      // For a selected aerial move keep both silhouettes in frame,
      // gradually returning to the chosen champion after the separation.
      const pair=settings.pair;
      if(focus&&pair){
        const other=active.find(u=>u.name===pair.to);
        const hold=clamp((time-pair.at+1250)/550)*clamp((pair.at+2260-time)/820);
        if(other&&hold>0){
          vector.set(other.x-focus.x,other.height-focus.height,other.z-focus.z);
          c.addScaledVector(vector,.5*hold);
          const margin=camera.aspect<1?2.27:1.68;
          const across=(.5*Math.abs(vector.dot(right))+margin)/camera.aspect;
          const above=.5*Math.abs(vector.dot(up))+1.85;
          const fit=.5*Math.abs(vector.dot(axis))+max(across,above)/f;
          radius+=hold*max(0,fit-radius);
        }
      }
      if(!focus)for(const u of active){
        vector.set(u.x,u.height+.93+u.arc,u.z).sub(c);
        const side=(Math.abs(vector.dot(right))+1.60)/camera.aspect;
        // The long train hangs behind a grounded bird. Leave room
        // for it at deployment and for a raised wing at the far rim.
        const plumage=u.role==='pure'?1:0;
        const train=plumage*(1-clamp(u.height))*(u.name==='Simurgh'?1.15:.53);
        const top=Math.abs(vector.dot(up))+1.42+plumage*.34+train;
        radius=max(radius,vector.dot(axis)+max(top,side)/f);
      }
      zoom+=weight*radius;center.addScaledVector(c,weight);total+=weight;
    }
    center.multiplyScalar(1/total);
    camera.position.copy(center).addScaledVector(axis,zoom/total/settings.zoom);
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
      const body=project(u.x,u.height+u.arc+cap[u.name]-.32*u.crouch,u.z);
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
    const units=sim.poseAt(t);
    shot(sim,t);
    for(const u of units){
      const a=cast.get(u.name);
      const age=u.alive?0:t-u.deathAt;
      a.group.visible=age<1060;
      if(!a.group.visible)continue;
      a.base.visible=u.alive&&u.height<.5&&u.state!=='grappled';
      a.base.position.set(u.x,.022,u.z);
      a.base.material.opacity=(settings.track===u.name?1:.74)*(1-clamp(u.height/.5));
      a.root.rotation.z=0;
      a.pose(u,t,'battle');
      if(!u.alive){
        const collapse=clamp(age/580);
        a.root.rotation.z=.88*collapse;
        a.root.position.y-=.32*collapse+3.5*clamp((age-510)/550)**2;
        a.group.children[1].material.opacity*=1-clamp(age/870);
      }
    }
    for(const u of units)if(u.alive&&u.grab){
      const other=cast.get(u.grab);
      if(other?.group.visible)reachFor(cast.get(u.name),other,Math.max(u.hold,.68*u.leap));
    }
    arena.update(t/1000);fx(t,sim,units,camera);
    renderer.render(scene,camera);markers(units,sim,t);
    return units;
  }
  function reset(){Object.assign(settings,{angle:0,tilt:0,zoom:1,track:null,pair:null,mode:0})}
  return {prepare,settings,draw,resize,reset,follow};
}
