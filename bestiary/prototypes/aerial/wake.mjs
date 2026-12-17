import * as T from 'three';
import {clamp,fade,mix} from './trials.mjs';

// All the flight dust, sparks, projectiles and scatter are random-access
// functions of the contact clock. No particles persist across replays.
// A few curved primaries scatter as the birds separate. Each blade has
// a raised shaft, two vanes and a notched tip. They tumble in world space.
function looseFeathers(){
  const xyz=[],col=[],idx=[];
  for(let j=0;j<=13;j++){
    const v=j/13,w=.134*Math.sin(Math.PI*v)**.72;
    for(let side=-1;side<=1;side++){
      const x=.11*v*v+w*side*(side<0?.73:1)*((j+side)%6===0?.54:1);
      xyz.push(x,v-.42,.032*(1-Math.abs(side))+.098*v*v);
      const c=side===0?1:side<0?.33:.59;
      col.push(c,c,.91*c);
      if(side<1&&j<13){
        const k=j*3+side+1;
        idx.push(k,k+1,k+3,k+1,k+4,k+3);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({
    vertexColors:true,roughness:.78,side:T.DoubleSide
  }),14);
  mesh.frustumCulled=false;
  return mesh;
}
const quills={Roc:[0xefbc76,0xb3552b,0x683118],Simurgh:[0x58c8bc,0x577ebf,0xdeae67],
  Huma:[0xe5aaf5,0xce76dd,0xf3d2ad]};

export function createWake(scene,map){
  const ring=new T.Mesh(new T.RingGeometry(.978,1,96),new T.MeshBasicMaterial({
    color:0xffd696,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide
  }));
  ring.rotation.x=-Math.PI/2;
  const pool=new T.InstancedMesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial({
    toneMapped:false,transparent:true,opacity:.88,depthWrite:false,blending:T.AdditiveBlending
  }),350);
  pool.frustumCulled=false;
  const ash=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    color:0xd9c6a5,transparent:true,opacity:.27,depthWrite:false,map
  }),36);
  ash.frustumCulled=false;
  const grit=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    color:0xd6b589,transparent:true,opacity:.21,depthWrite:false,map
  }),24);
  grit.frustumCulled=false;
  const plumes=looseFeathers();
  scene.add(grit,plumes);
  const lamp=new T.PointLight(0xffa450,0,4);
  const flash=new T.Sprite(new T.SpriteMaterial({map,color:0xffd38e,depthWrite:false,
    transparent:true,blending:T.AdditiveBlending,toneMapped:false}));
  scene.add(ash,ring,pool,lamp,flash);
  const o=new T.Object3D(),colour=new T.Color();
  const seed=i=>Math.abs(Math.sin(i*356.98)*2342.134)%1;
  function spark(x,y,z,size,col,streak=1,angle=0){
    if(size<.0001||pool.count>=350)return;
    o.position.set(x,y,z);o.scale.set(size,size*streak,size);
    o.rotation.set(angle*.4,0,angle);o.updateMatrix();
    pool.setMatrixAt(pool.count,o.matrix);pool.setColorAt(pool.count++,colour.setHex(col));
  }
  return function update(ms,sim,units,camera){
    const t=ms/1000;
    ring.visible=flash.visible=false;lamp.intensity=0;pool.count=ash.count=grit.count=plumes.count=0;
    for(let i=0;i<96;i++){
      const a=i*2.4+t*.14,r=1+seed(i)*4;
      spark(Math.sin(a)*r,(seed(i+1)*3+.12*t)%3,Math.cos(a)*r,
        .009*seed(i+2)*(.6+.4*Math.cos(i+t)),i%4?0xffcd8b:0x9ceeff);
    }
    for(const [i,u] of units.entries()){
      // The small puffs stay where a paw or talon last pushed off.
      // Sample the motion history so they retrace exactly on a seek.
      if(u.bodyRadius||u.scurry||u.flail){
        for(let j=0;j<12;j++){
          const step=Math.floor(ms/54)-j,age=(ms-step*54)/650;
          const p=sim.at(step*54)[i];
          const power=Math.max(p.run*(.30+.70*p.surge),p.scurry,.7*p.flail);
          if(p.height>.01||p.arc>.025||!power||age>1||grit.count===24||step<0)continue;
          const off=(step%2?-.21:.21)*(1+age),s=seed(21+step)-.5;
          const skid=p.bound*(.51+.34*age);
          o.position.set(p.x+off*Math.cos(p.yaw)+s*age-skid*Math.sin(p.yaw),
            .04+age*(.18+.25*p.bound),p.z-off*Math.sin(p.yaw)-skid*Math.cos(p.yaw));
          o.quaternion.copy(camera.quaternion);
          const width=(.72+.82*p.bound)*power*(1-age**2);
          o.scale.set(width*1.55,width,1);o.updateMatrix();
          grit.setMatrixAt(grit.count++,o.matrix);
        }
      }
      if(u.name!=='Peri' && u.height<.2)continue;
      const peri=u.name==='Peri';
      for(let j=0;j<46;j++){
        const k=j/46,p=sim.at(ms-650*k)[i],a=2.4*j;
        const r=(peri?.16:.12)*Math.sin(a);
        const y=peri?.07+.16*Math.cos(a)**2:.14+.1*Math.sin(a);
        spark(p.x+r,p.height+y,p.z+.14*Math.cos(a),(.018+.009*Math.sin(a+t*8))*(1-k),
          peri?0x8de5ff:u.name==='Huma'?0xde9aff:u.name==='Simurgh'?0x62ffe6:0xffad56,1.4);
      }
    }
    for(const [idx,e] of sim.events.entries()){
      // The even clash has two simultaneous damage records at one point.
      if(idx&&e.kind==='clash'&&sim.events[idx-1].at===e.at)continue;
      if(e.kind==='miss')continue;
      const age=(ms-e.at)/1000;
      if(age<0 && e.travel && ms>=e.at-e.travel){
        const from=sim.at(e.at-e.travel).find(u=>u.name===e.from);
        const f=1+(ms-e.at)/e.travel;
        for(let i=0;i<20;i++){
          const k=Math.max(0,f-i*.016);
          spark(mix(from.x,e.x,k),mix(1.16,.63,k)+.28*Math.sin(k*Math.PI),mix(from.z,e.z,k),
            .078*(1-i/20),i<4?0xfffbdd:e.kind==='ember'?0xff6e12:0x73efff);
        }
      }
      if(age<0||age>2.1)continue;
      const slam=e.kind==='slam',catching=e.kind==='catch';
      const clash=e.kind==='clash';
      const beast=e.kind==='rake'||e.kind==='snap';
      const at=sim.at(e.at),source=at.find(u=>u.name===e.from),target=at.find(u=>u.name===e.to);
      const offset=beast&&target.bodyRadius?target.bodyRadius/Math.hypot(e.x-source.x,e.z-source.z):0;
      const x=clash?0:catching?e.x+.37:mix(e.x,source.x,offset);
      const z=clash?0:mix(e.z,source.z,offset);
      const y=e.y+(slam?.08:catching?.10:clash?.32:beast?.89:.64);
      if(slam||clash){
        for(let i=0;i<12;i++){
          const a=i*2.4,p=seed(i+19),v=age-.065*p;
          if(v<0)continue;
          const flight=(1-Math.exp(-2.6*v)),swirl=.13*Math.sin(8*v+a);
          const h=y+.38+flight*(.38+.86*seed(i+2))-v*(1.22+.88*p);
          const size=(.13+seed(i+11)*.17)*(1-fade(v,1.28,2.02));
          const flat=1-fade(h,.01,.22);
          o.position.set(x+Math.sin(a)*flight*(.77+1.67*p)+swirl,
            Math.max(.043,h),z+Math.cos(a)*flight*(.56+1.17*p));
          o.rotation.set(mix(4*v+a,Math.PI/2,flat),(.82+swirl)*(1-flat),2*a+3.8*v);
          o.scale.setScalar(size);o.updateMatrix();
          const pal=quills[clash&&!sim.advantage&&i%2?e.from:e.to];
          plumes.setMatrixAt(plumes.count,o.matrix);
          plumes.setColorAt(plumes.count++,colour.setHex(pal[i%3]));
        }
      }
      if(age>1.1)continue;
      const warm=e.kind!=='spell';
      if(age<.25){
        lamp.position.set(x,y+.35,z+.32);lamp.color.setHex(warm?0xff9848:0x8affed);
        lamp.intensity=(slam?4.5:beast?1.16:1.9)*(1-fade(age,0,.24));
        flash.position.set(x,y,z+.15);flash.scale.setScalar((slam?2.1:1.26)+age*2);
        flash.material.color.setHex(warm?0xffdfaf:0xacfcff);
        flash.material.opacity=(beast?.57:.9)*(1-fade(age,0,.24));flash.visible=true;
      }
      if(slam){
        ring.visible=true;ring.position.set(x,.025,z);
        ring.scale.setScalar(.26+2.48*(1-(1-clamp(age/.67))**3));
        ring.material.opacity=.66*(1-fade(age,.04,.52));
        ash.material.opacity=.33*(1-fade(age,.08,1.08));
        for(let i=0;i<36;i++){
          const a=2.4*i,r=.2+(.38+seed(i)*1.74)*(1-(1-age)**3);
          o.position.set(x+Math.sin(a)*r,.12+age*seed(i+7)*.46,z+Math.cos(a)*r);
          o.quaternion.copy(camera.quaternion);
          o.scale.setScalar(.58+age*1.1);o.updateMatrix();
          ash.setMatrixAt(ash.count++,o.matrix);
        }
      }
      for(let i=0;i<(slam?62:25);i++){
        const a=i*2.4,r=age*(1+seed(i)*2.1);
        const py=y+age*(seed(i+1)*(slam?3.6:2.9))-.5*9.81*age*age;
        if(py>.01)spark(x+r*Math.sin(a),py,z+r*Math.cos(a),.028*(1-clamp(age/.72)),
          warm?(i%4?0xffb24c:0xfff2dd):0x79ffee,2.5,a+age*5);
      }
    }
    pool.instanceMatrix.needsUpdate=pool.instanceColor.needsUpdate=true;
    if(plumes.count)plumes.instanceMatrix.needsUpdate=plumes.instanceColor.needsUpdate=true;
    if(ash.count)ash.instanceMatrix.needsUpdate=true;
    if(grit.count)grit.instanceMatrix.needsUpdate=true;
  };
}
