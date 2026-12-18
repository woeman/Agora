// Falak's light is local to the moving skeleton. Scrubbing a clip or pausing
// the board must stop the spiral and the inward drift at the same instant.
import * as T from 'three';

const {sin,cos,PI,floor} = Math;
const tau = PI*2;
const fract = x => x-floor(x);
const hash = i => fract(18241.17*sin(i*7.31+1.256));
const smooth = T.MathUtils.smoothstep;
const pulse = (t,a,b,c,d) => smooth(t,a,b)*(1-smooth(t,c,d));

// Fine streams of incandescent dust are baked once per texture. The throat
// and target use mesh planes, so the rings foreshorten with the camera.
function glowMap(kind,lite,scarlet) {
  const canvas=document.createElement('canvas');
  const n=kind==='light'?96:lite?160:320;
  canvas.width=canvas.height=n;
  const c=canvas.getContext('2d'), r=n/2;
  c.translate(r,r);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  const warm=scarlet?'#fa3246':'#aa73ff';
  const pale=scarlet?'#ffaf91':'#ead7ff';
  const stops=kind==='light'?
    [[0,'#ffffff'],[.09,'#fffdfbfe'],[.18,'#ffdfefce'],[.32,'#f5c3fa86'],[.59,'#bc92f233'],[1,'#cca9fe00']]:
    [[0,'#020107ff'],[.30,'#06010afa'],[.344,'#290e26f8'],[.37,pale],[.403,warm+'ed'],
      [.48,warm+'87'],[.61,warm+'36'],[1,warm+'00']];
  for(const [t,col] of stops)g.addColorStop(t,col);
  c.fillStyle=g;
  c.fillRect(-r,-r,n,n);
  if(kind!=='light'){
    for(let i=0;i<108;i++){
      const phase=i*2.4, radius=.37+.53*hash(i)**3;
      const length=.12+1.27*hash(i+9);
      c.beginPath();
      for(let j=0;j<=14;j++){
        const t=j/14, a=phase+t*length;
        const k=r*(.35+(radius-.35)*(1-t)+.022*sin(3*a+i));
        c.lineTo(k*cos(a),k*sin(a));
      }
      c.globalAlpha=.15+.67*hash(i+4);
      c.strokeStyle=i%4?warm:pale;
      c.lineWidth=r*(.004+.013*hash(i+7));
      c.stroke();
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function disc(name,lite,scarlet) {
  const o=new T.Mesh(new T.PlaneGeometry(1,1), new T.MeshBasicMaterial({
    map:glowMap('disc',lite,scarlet),transparent:true,depthWrite:false,toneMapped:false
  }));
  o.name=name;
  return o;
}

// One batch of tapered dark fragments and hot filaments. They spiral in
// from beyond the teeth and disappear before the closing edges meet.
function drift(head,maw,lite) {
  const count=lite?24:56;
  const geom=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(count*9),3).setUsage(T.DynamicDrawUsage);
  const rgb=new T.BufferAttribute(new Float32Array(count*9),3);
  geom.setAttribute('position',pos);
  geom.setAttribute('color',rgb);
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:T.DoubleSide,toneMapped:false});
  mat.forceSinglePass=true;
  const shards=new T.Mesh(geom,mat);
  shards.name='FalakDebris';
  shards.frustumCulled=false;
  shards.renderOrder=2;
  head.add(shards);
  const bits=[];
  for(let i=0;i<count;i++){
    const hot=i%3===0;
    bits.push({start:hash(i),a:tau*hash(i+82),r:.65+.69*hash(i+3),
      size:(hot?.012:.016+.044*hash(i+6))*(maw?1:.74),hot});
    rgb.setXYZ(i*3,.13,.06,.17);
    rgb.setXYZ(i*3+1,.028,.012,.053);
    rgb.setXYZ(i*3+2,hot?1:.51,hot?.88:.32,maw?.52:1);
  }
  function update(u,power,centre){
    shards.visible=power>.002;
    if(!shards.visible)return;
    mat.opacity=power;
    for(let i=0;i<count;i++){
      const b=bits[i], t=fract(b.start+u*1.77), d=1-t*t;
      const a=b.a+d*3.83, dx=cos(a),dy=sin(a);
      const r=b.r*d*(maw?1:.71);
      const size=b.size*pulse(t,0,.14,.8,1);
      const x=centre.x+r*dx, y=centre.y+r*dy-.67*d;
      const z=centre.z+d*(maw?1.2:.81);
      const blade=size*(b.hot?4.8:1.95);
      pos.setXYZ(3*i,x+dy*size,y-dx*size,z);
      pos.setXYZ(3*i+1,x-dy*size,y+dx*size,z+size);
      pos.setXYZ(3*i+2,x-blade*(dx-dy),y-blade*(dy+dx),z-blade);
    }
    pos.needsUpdate=true;
  }
  return {update,dispose(){shards.removeFromParent();mat.dispose();geom.dispose()}};
}

export function falakVoid(model,star,lite=false,lureScale=1) {
  const head=model.getObjectByName('head')||model, jaw=head.getObjectByName('jaw');
  const beacon=head.getObjectByName('beacon'), maw=star===3;
  const map=maw?null:glowMap('light',lite,false);
  function light(name,parent){
    const o=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,toneMapped:false}));
    o.name=name;
    parent.add(o);
    return o;
  }
  const lure=beacon?light('FalakLure',beacon):null;
  const source=maw?disc('FalakVortex',lite,true):light('FalakThroat',head);
  if(maw)head.add(source);
  const bits=drift(head,maw,lite), lower=new T.Vector3();
  function update(clip,u){
    const t=clip==='cast'?u:0;
    const power=pulse(t,.064,.373,.54,.658);
    const fade=clip==='death'?1-smooth(u,.1,.65):1;
    if(maw){
      // Collapse before the teeth cross. Both the single and double strikes
      // have a short hold after contact before the hinges relax.
      const shut=clip==='attack'||clip==='attack2'?pulse(u,.328,.391,.464,.586)
        :clip==='attack3'||clip==='attack4'?pulse(u,.213,.26,.32,.387)+pulse(u,.575,.628,.689,.772)
        :pulse(t,.583,.637,.701,.81);
      source.position.set(0,0,.454);
      source.rotation.z=-tau*u*(t?2:1);
      source.scale.setScalar(1.41+.065*sin(2*tau*u)+.12*power);
      source.material.opacity=fade*(1-shut)*(.63+.37*power);
    }else{
      if(lure){
        lure.scale.setScalar(lureScale*(.73+.05*cos(2*tau*u)+.31*power));
        lure.material.opacity=fade*Math.min(1,.78+.13*cos(2*tau*u-.8)+.05*sin(4*tau*u)+.19*power);
        lure.visible=lure.material.opacity>0;
      }
      // The lower hinge slides forward and down as the serpent opens its
      // jaws. Follow the midpoint without reading a stale world matrix.
      source.position.set(0,-.083,.68);
      if(jaw)source.position.lerp(lower.set(0,.027,.55).applyQuaternion(jaw.quaternion).add(jaw.position),.46);
      source.scale.setScalar(.53+.34*power);
      source.material.opacity=power*.58;
    }
    source.visible=source.material.opacity>.001;
    bits.update(t,power,source.position);
  }
  update('idle',0);
  return {source,update,dispose(){
    bits.dispose();
    source.removeFromParent();source.material.dispose();
    if(maw){source.geometry.dispose();source.material.map.dispose()}
    if(lure){lure.removeFromParent();lure.material.dispose()}
    map?.dispose();
  }};
}

// Release on the first full jaw closure, including the double strikes.
export function falakRelease(clip) {
  return clip.duration * (clip.name==='attack3'||clip.name==='attack4' ? .253 : .375);
}

// Only the board adds the target-side rift. Capture the struck tile once,
// leaving the simulation's targets, impact times and movement untouched.
export function voidMotion(board,f,lite=false) {
  const life=falakVoid(f.body,f.star,lite,f.star===1 ? 1.65 : 1.4);
  const rest=[0,1.70,2.17,2.32][f.star], lift=[0,.18,.22,.16][f.star];
  let age=0,duration=0,rift=null,placed=false;
  const api={active:false,source:life.source,tagHeight:rest,start,update,cancel,dispose};
  function start(targets=[],impact=.60){
    if(board.still||f.dead)return false;
    age=0;duration=impact/.64;
    api.active=true;
    if(rift)rift.visible=false;
    const target=targets[0]?.g?.position;
    placed=!!target;
    if(placed){
      if(!rift){
        rift=disc('FalakRift',lite,f.star===3);
        rift.rotation.x=-PI/2;
        board.S.add(rift);
      }
      rift.position.set(target.x,.072,target.z);
      rift.visible=false;
      rift.material.opacity=0;
    }
    return true;
  }
  function cancel(){
    api.active=false;api.tagHeight=rest;
    if(rift)rift.visible=false;
    life.update('idle',0);
  }
  function update(dt){
    if(f.dead||board.still||!board.battle){
      if(api.active)cancel();
      if(f.dead){life.update('death',1);return}
      if(board.still){life.update('idle',0);return}
    }
    if(api.active){
      age+=dt;
      const u=age/duration;
      if(u<1){
        life.update('cast',u);
        const pull=pulse(u,.14,.526,.615,.855);
        if(placed){
          rift.visible=pull>.001;
          rift.material.opacity=pull;
          rift.scale.setScalar((2.48+.39*f.star)*(.53+.47*pull));
          rift.rotation.z=-tau*u;
        }
        api.tagHeight=rest+lift*pulse(u,.135,.34,.54,.76);
        return;
      }
      cancel();
    }
    const action=f.active||(f.walking&&f.acts?.walk)||f.acts?.idle;
    if(action){
      const clip=action.getClip();
      life.update(clip.name,action.time/clip.duration);
    }
  }
  function dispose(){
    cancel();life.dispose();
    if(rift){rift.removeFromParent();rift.material.map.dispose();rift.material.dispose();rift.geometry.dispose()}
  }
  return api;
}
