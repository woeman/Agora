// A single transparent draw per active caster. Use bone space so the breath follows the actual bite.
import * as T from 'three';
// The rigs have different neck lengths. Each row samples a jaw in root
// space during its release window, including the direction of the fangs.
const release={"1":[[[-0.15283,1.20449,0.71398,0.11416,-0.28184,0.95265],[-0.15801,1.18991,0.71957,0.09707,-0.29282,0.95123],[-0.16347,1.17522,0.72475,0.07987,-0.30363,0.94944],[-0.17009,1.1677,0.72635,0.06744,-0.3079,0.94902],[-0.17749,1.16625,0.72518,0.05905,-0.30682,0.94993],[-0.18487,1.16482,0.72391,0.05065,-0.30574,0.95077],[-0.19436,1.16602,0.72056,0.04164,-0.30223,0.95233],[-0.20579,1.16965,0.71515,0.03202,-0.29644,0.95451],[-0.21713,1.17324,0.70951,0.02232,-0.29066,0.95657],[-0.23111,1.17942,0.70135,0.01242,-0.2845,0.9586]],[[0.24429,1.20378,0.65463,-0.27472,-0.19675,0.94118],[0.22796,1.19326,0.6636,-0.29183,-0.18676,0.93806],[0.21611,1.18983,0.66733,-0.3068,-0.17546,0.93546],[0.20988,1.19508,0.6653,-0.31932,-0.16255,0.9336],[0.20366,1.20033,0.66317,-0.33183,-0.14971,0.93138],[0.19947,1.20588,0.65989,-0.34112,-0.13838,0.92978],[0.19804,1.21185,0.65513,-0.34604,-0.12906,0.9293],[0.19661,1.21778,0.65032,-0.35095,-0.11977,0.9287],[0.19609,1.22555,0.64361,-0.35648,-0.11165,0.92761],[0.19698,1.23607,0.63393,-0.36293,-0.10535,0.92584]]],"2":[[[-0.07737,1.16258,0.97277,0.18826,-0.27984,0.94141],[-0.08538,1.14164,0.98126,0.17135,-0.29139,0.94113],[-0.09385,1.12048,0.98916,0.15431,-0.3028,0.94048],[-0.10362,1.10953,0.9923,0.14198,-0.30748,0.9409],[-0.11421,1.10722,0.99174,0.13365,-0.30663,0.9424],[-0.12479,1.10493,0.99104,0.1253,-0.30578,0.94382],[-0.13816,1.10659,0.98808,0.11636,-0.30238,0.94606],[-0.15411,1.1119,0.98284,0.1068,-0.29659,0.94901],[-0.16997,1.11716,0.9773,0.09715,-0.2908,0.95184],[-0.18952,1.1262,0.96829,0.0873,-0.28457,0.95467]],[[0.20126,1.1713,0.91729,-0.34586,-0.1876,0.91934],[0.1785,1.15775,0.9306,-0.36257,-0.17804,0.91479],[0.16217,1.15352,0.93651,-0.37717,-0.1672,0.91093],[0.15394,1.16077,0.93425,-0.38936,-0.15481,0.90798],[0.1457,1.168,0.93186,-0.40153,-0.14249,0.90469],[0.14042,1.1757,0.92823,-0.41055,-0.13163,0.90229],[0.13913,1.184,0.92303,-0.41532,-0.12268,0.90136],[0.13785,1.19226,0.91775,-0.42009,-0.11378,0.90032],[0.13794,1.20316,0.90962,-0.42546,-0.10598,0.89875],[0.14016,1.21795,0.89701,-0.4317,-0.09991,0.89647]]],"3":[[[0.0312,1.21371,1.229,0.29672,-0.22981,0.9269],[0.04256,1.15086,1.23569,0.26899,-0.24526,0.93139],[0.05213,1.0878,1.23905,0.23821,-0.26095,0.9355],[0.0511,1.05635,1.2396,0.22041,-0.27275,0.9365],[0.04224,1.05126,1.23978,0.21523,-0.28118,0.93521],[0.03336,1.0462,1.23987,0.21001,-0.28959,0.93383],[0.02157,1.04944,1.23968,0.2067,-0.29391,0.93322],[0.007,1.06047,1.23905,0.20517,-0.29441,0.9334],[-0.00763,1.07149,1.23809,0.2036,-0.29491,0.93358],[-0.02612,1.09104,1.23665,0.20371,-0.29147,0.93464]],[[0.26192,1.15439,1.25378,-0.08649,-0.17078,0.98151],[0.21105,1.11965,1.25192,-0.12455,-0.19185,0.97349],[0.18045,1.10437,1.24884,-0.14916,-0.20144,0.96808],[0.17413,1.11193,1.24653,-0.1578,-0.19782,0.96745],[0.1678,1.11947,1.24415,-0.16639,-0.19427,0.96674],[0.16372,1.12643,1.24118,-0.17391,-0.19316,0.96563],[0.1627,1.13263,1.23746,-0.1799,-0.1954,0.96408],[0.16172,1.13879,1.2337,-0.18568,-0.19775,0.96251],[0.16074,1.14567,1.22972,-0.19245,-0.2007,0.96056],[0.15977,1.15365,1.2254,-0.2008,-0.20453,0.95804]]]};

// The spell can gain more victims over a match. Group those outcomes
// with the second jaw rather than delaying the end of an entire turn.
export const biteTime=index=>index>0?.80:.59;
const contacts={attack:[.30,.30,.283],attack2:[.4,.4,.367],
  attack3:[.367,.367,.317],attack4:[.467,.50,.433]};
const reaches={attack:[.41,.50,.49],attack2:[.37,.46,.46],
  attack3:[.41,.49,.49],attack4:[.44,.52,.54]};
export function serpentStrike(a,v,clip,play){
  const i=a.star-1,at=contacts[clip][i];
  // A melee result never interrupts the cast or adds a second lunge to it.
  if(a.acts.cast.isRunning())return 0;
  play(a,clip);
  if(v){
    const d=v.g.position.clone().sub(a.g.position).setY(0);
    a.lunge=a.lungeT=at/.4;
    a.lungeK=Math.min(.69,Math.max(.025,d.length()-reaches[clip][i]*a.size-.14*v.size));
    a.lungeDir=d.normalize();
    a.faceT=at+.12;
  }
  return at;
}

export function winter(root,star,lite=false,arena=false) {
 const pair=[0,1].map(i=>[root.getObjectByName('jaw'+i),root.getObjectByName('tongue'+i)]);
 if(pair.flat().some(x=>!x))return null;
 // The board reuses materials between figures. Only the six responsive
 // materials need per-figure state, so another king's attack cannot light this one.
 const fires=[];
 if(star===3)root.traverse(m=>{
   if(!m.isMesh || !/^zahhak (garnet|ember|skin|amber|pupil|seal)$/.test(m.material?.name))return;
   const original=m.material;
   m.material=original.clone();
   fires.push({m,original,part:original.name.split(' ')[1]});
 });
 const n=lite?9:17, N=2*n, pos=new T.BufferAttribute(new Float32Array(N*3),3), colour=new T.BufferAttribute(new Float32Array(N*4),4);
 const geo=new T.BufferGeometry();geo.setAttribute('position',pos);geo.setAttribute('color',colour);
 const texels=new Uint8Array(64*64*4);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++) {
   const u=(x-31.5)/31.5,v=(y-31.5)/31.5;
   const haze=Math.max(0,1-u*u-v*v)**2*(.72+.115*Math.cos(14*u+3*Math.sin(v*6))+.096*Math.sin(u*10+v*13)+.074*Math.cos(26*v+3*Math.cos(u*13)));
   texels.set([255,255,255,Math.round(haze*246)],(y*64+x)*4);
 }
 const map=new T.DataTexture(texels,64,64);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
 const mat=new T.PointsMaterial({size:arena?.116:.139,vertexColors:true,transparent:true,map,depthWrite:false,opacity:.73,toneMapped:false});
 const cloud=new T.Points(geo,mat);cloud.name='Damavand mist';cloud.frustumCulled=false;cloud.renderOrder=3;root.add(cloud);
 const base=root.getObjectByName('root'),space=new T.Matrix4();
 const rain=new T.InstancedMesh(new T.SphereGeometry(1,5,3),
   new T.MeshStandardMaterial({color:0x625d3a,metalness:.46,roughness:.19}),lite?18:32);
 rain.name='Venom';rain.frustumCulled=false;rain.visible=false;root.add(rain);
 const vel=new T.Vector3(),pose=new T.Object3D(),up=new T.Vector3(0,1,0);
 const face=root.getObjectByName('head');
 const light=arena?null:new T.PointLight([0,0xff9973,0x85c6a7,0xff9d55][star],.01,.53,2);
 if(light){light.name='Reflected light';root.add(light)}
 const q=new T.Vector3(),matrix=new T.Matrix4();
 const clock=x=>Math.exp(-x*x);
 const hems=arena && star===3 ? ['cloth0_0','cloth1_0']
   .map(name=>root.getObjectByName(name)).filter(Boolean)
   .map(bone=>({bone,rest:bone.scale.y})) : [];
 // Gather the two trailing panels during the low bow, leaving the
 // planted feet and the free ends of the chains in their authored poses.
 function gather(amount){
   for(const {bone,rest} of hems)bone.scale.y=rest*(1-.08*amount);
 }
 // Follow the selected target between actions and yield to the baked strike.
 const skull=arena&&star===3?root.getObjectByName('snake1_4'):null;
 const held=new T.Quaternion(),inverse=new T.Quaternion(),delta=new T.Quaternion();
 const forward=new T.Vector3(),anchor=new T.Vector3(),toward=new T.Vector3(),turnAxis=new T.Vector3(),right=new T.Vector3();
 let aimed=false,yaw=0,pitch=0;
 function restoreAim(){
   if(aimed){skull.quaternion.copy(held);aimed=false}
 }
 function follow(clip,phase,target,dt){
   if(!skull)return;
   let wantYaw=0,wantPitch=0;
   const calm=clip==='idle'||clip==='walk';
   if(calm&&target){
     pair[1][0].getWorldPosition(anchor);
     pair[1][1].getWorldPosition(forward).sub(anchor).normalize();
     target.getWorldPosition(toward).sub(anchor);
     const y=Math.atan2(toward.x,toward.z)-Math.atan2(forward.x,forward.z);
     const p=Math.asin(T.MathUtils.clamp(forward.y,-1,1))-Math.atan2(toward.y,Math.hypot(toward.x,toward.z));
     wantYaw=T.MathUtils.clamp(Math.atan2(Math.sin(y),Math.cos(y)),-.117,.294);
     wantPitch=T.MathUtils.clamp(p,-.061,.161);
   }
   const k=1-Math.exp(-(calm?4.9:26)*Math.min(.12,dt));
   yaw+=(wantYaw-yaw)*k;pitch+=(wantPitch-pitch)*k;
   if(!calm&&phase>.13){yaw=pitch=0}
   if(Math.abs(yaw)+Math.abs(pitch)<.0002)return;
   held.copy(skull.quaternion);aimed=true;
   skull.parent.getWorldQuaternion(inverse).invert();
   turnAxis.set(0,1,0).applyQuaternion(inverse);
   pair[1][0].getWorldPosition(anchor);
   pair[1][1].getWorldPosition(forward).sub(anchor).normalize();
   right.set(forward.z,0,-forward.x).normalize().applyQuaternion(inverse);
   skull.quaternion.premultiply(delta.setFromAxisAngle(right,pitch));
   skull.quaternion.premultiply(delta.setFromAxisAngle(turnAxis,yaw));
   skull.updateWorldMatrix(false,true);
 }
 function update(clip,phase,target=null,dt=0){
   if(skull)follow(clip,phase,target,dt);
   const spell=clip==='cast', attack=clip.startsWith('attack');
   if(hems.length)gather(spell?clock((phase-.5)*6):0);
   const burst=spell?clock((phase-.421)/.204):0;
   if(fires.length){
     const anticipation=spell?.283:clip==='attack'?.241:clip==='attack2'?.297:clip==='attack3'?.259:.309;
     const ignition=(spell||attack)?clock((phase-anticipation)/.139):0;
     const echo=spell?clock((phase-.466)/.119):0;
     const charge=ignition+.51*echo;
     const pulse=.5-.5*Math.cos(phase*Math.PI*(clip==='idle'?6:2));
     for(const f of fires){
       if(f.part==='seal')f.m.material.emissiveIntensity=(arena?.69:.37)+.13*pulse+1.98*charge;
       if(f.part==='garnet')f.m.material.emissiveIntensity=(arena?1.69:.88)+.25*pulse+1.96*charge;
       // A warm iris leads the first bite. The reflection dies before the mouth settles.
       if(f.part==='ember'||f.part==='skin'){
         const fire=spell?clock((phase-.291)/.12)+.49*clock((phase-.468)/.082):.233*ignition;
         f.m.material.emissiveIntensity=f.part==='skin'
           ? .84+.062*pulse+1.74*fire
           : (arena?1.33:1.01)+.087*pulse+2.87*fire;
       }
       if(f.part==='amber'||f.part==='pupil'){
        const ice=f.part==='pupil', ready=ice?clip!=='attack':clip!=='attack2';
        const when=spell?(ice?.438:.298):clip==='attack3'?(ice?.418:.221):anticipation;
        const wink=ready&&(spell||attack)?clock((phase-when)/.092):0;
        f.m.material.emissiveIntensity=(arena?1.12:.8)+.19*Math.sin(2*Math.PI*phase)**2+.56*wink;
       }
     }
   }
   cloud.visible=spell;rain.visible=spell;
   if(!spell && !light)return;
   root.updateWorldMatrix(true,false);
   matrix.copy(root.matrixWorld).invert();
   if(light&&face){
     face.getWorldPosition(light.position).applyMatrix4(matrix);
     light.position.z+=.183;light.position.y-=.094;
     light.intensity=[0,.0025,.0033,.0032][star]*(1+4.7*burst+.049*Math.sin(phase*4*Math.PI));
   }
   if(!cloud.visible)return;
   base.updateWorldMatrix(true,false);
   space.multiplyMatrices(matrix,base.matrixWorld);
   const t=phase*1.6,amount=space.getMaxScaleOnAxis();
   rain.count=0;
   for(let i=0;i<2;i++){
     const hit=biteTime(i),seed=release[star][i],count=lite?9:16;
     // Read the mouth at the release time. The vapour stays behind when the head recoils.
     for(let j=0;j<n;j++){
       let a=seed[(j*3+i)%10],id=i*n+j,age=t-hit+.017-.011*((j*3+i)%10),angle=j*2.4+1.037*i;
       let u=Math.min(1,Math.max(0,age/(.41+.18*(j%4)/3))),v=.161*(1-Math.exp(-u*4)),r=.01+.108*u;
       q.set(a[0]+a[3]*v+r*Math.sin(angle+u),a[1]+a[4]*v+r*Math.cos(angle+2*u)-.09*u*u,a[2]+a[5]*v+.061*u).applyMatrix4(space);
       pos.setXYZ(id,q.x,q.y,q.z);
       const a0=(arena?.194:.16)*Math.min(1,7*u)*(1-u)**1.52;
       colour.setXYZW(id,j%4?.008:.083,j%4?.012:.097,j%4?.014:.095,a0);
     }
     for(let j=0;j<count;j++){
       const h=(j*7+i*3)%10,a=seed[h],x=t-hit+.017-.011*h,w=j*2.437+i*3;
       let u=x/(.178+.108*(j%7)/6);
       if(u<=0||u>=1)continue;
       let speed=1.21+.55*Math.sin(w*5);
       vel.set(a[3]*speed+.42*Math.cos(w),a[4]*speed+.51*Math.sin(w),a[5]*speed);
       pose.position.fromArray(a).addScaledVector(vel,x);pose.position.y-=3.51*x*x;pose.position.applyMatrix4(space);
       vel.y-=7.02*x;vel.transformDirection(space);pose.quaternion.setFromUnitVectors(up,vel);
       let r=(.0038+.002*(j%3))*(1-u**3)*amount;
       pose.scale.set(r,r*(1.75+1.52*(1-u)),r);pose.updateMatrix();rain.setMatrixAt(rain.count++,pose.matrix);
     }
   }
   rain.visible=rain.count>0;rain.instanceMatrix.needsUpdate=true;
   pos.needsUpdate=colour.needsUpdate=true;
 }
 update('idle',0);
 return {
   damavand:true,update,restoreAim,
   get tracking(){return aimed},
   dispose(){
     restoreAim();gather(0);
     for(const f of fires){f.m.material.dispose();f.m.material=f.original}
     fires.length=0;
     root.remove(cloud,rain);
     rain.dispose();rain.geometry.dispose();rain.material.dispose();
     geo.dispose();mat.dispose();map.dispose();
     if(light){root.remove(light);light.dispose?.()}
   }
 };
}
