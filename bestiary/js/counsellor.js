import * as T from 'three';
import {skinClone} from './pose.js';
import {RIGGED} from './roster.js';
import {arm} from './wand.js';

const STREAM=9, BURST=64, DRIPS=34, WATER=.03, shade=new T.Color();

// The imported idle is a combat stance. Pose the upper body from rest,
// leaving the hips, robe and feet planted. All angles are relative to bind.
export function observe(model, id) {
  const v=new T.Vector3(), q=new T.Quaternion(), world=new T.Quaternion();
  const bones={}, from=new T.Vector3();
  model.traverse(b=>{ if(b.isBone) bones[b.name]={b,rest:b.quaternion.clone()}; });
  const thoughtful=['socrates','aristotle','descartes','hobbes'].includes(id);
  const raised=['confucius','plato','diogenes'].includes(id)?'Left':'Right';
  const phase=id.charCodeAt(1)*.66;
  function aim(key,end,x,y,z){
    const b=bones[key]?.b, child=bones[end]?.b;
    if(!b||!child) return;
    b.parent.getWorldQuaternion(world).invert();
    model.getWorldQuaternion(q);
    const to=v.set(x,y,z).normalize().applyQuaternion(q).applyQuaternion(world);
    from.copy(child.position).normalize().applyQuaternion(b.quaternion);
    b.quaternion.premultiply(q.setFromUnitVectors(from,to));
  }
  const joints=['LeftArm','RightArm','RightForeArm','LeftForeArm','Spine','Head','LeftHand','RightHand'];
  let cue='', start=0;
  const tempo={socrates:.49,aristotle:.56,descartes:.43,hobbes:.47,plato:.63,
    diogenes:.7,nietzsche:.54,confucius:.42}[id] || .5;
  function pose(t) {
    const slow=Math.sin(t*.71+phase), look=Math.sin(t*.39+phase);
    const pause=(.5+.5*Math.cos(t*.61+phase))**4;
    // The end of a fight is held, not nodded at (Will, Dec 18): the winner's philosopher throws its chin and its hand
    // up and gloats, the loser's slumps and hangs its head, for a few seconds.
    const held=cue==='win'||cue==='loss', elapsed=t-start, p=Math.min(1,Math.max(0,elapsed/(cue==='choose'?2.4:held?3.4:1.62)));
    const beat=!cue?0:held?Math.min(1,p*6)*Math.min(1,(1-p)*3.5):Math.sin(Math.PI*p)**2, bow=cue==='loss'?beat:0, gloat=cue==='win'?beat:0;
    const nod=cue==='upgrade'?beat*(.55-.45*Math.cos(p*4*Math.PI)):cue==='win'?beat*.25*(.5-.5*Math.cos(p*6*Math.PI)):0;
    // Long intervals of observation, then an unhurried, open-handed aside.
    const wave=(.5+.5*Math.cos(t*tempo+phase))**5;
    const sweep=wave*(thoughtful?.7:.94)*(1-beat)+(cue==='loss'?0:beat*.96);
    for(const key of joints) if(bones[key])bones[key].b.quaternion.copy(bones[key].rest);
    const spine=bones.Spine?.b, head=bones.Head?.b;
    if(spine){
      spine.rotateX(.045+.018*slow+.34*bow-.13*gloat-.047*sweep);
      spine.rotateZ(.032+.023*look);
      spine.rotateY(.055*look+.083*sweep);
    }
    if(head){
      head.rotateY(.09+.24*look+.17*sweep);
      head.rotateX(.14+.105*pause+.024*slow+.23*nod+.38*bow-.32*gloat-.1*sweep);
      head.rotateZ(-.055+.055*slow-.08*bow+.12*gloat);
    }
    for(const side of ['Left','Right']){
      const s=side==='Left'?1:-1, wide=id==='confucius'?.44:.21;
      if(side===raised){
        // Keep the elbow outside the sleeve as the forearm unfolds.
        aim(side+'Arm',side+'ForeArm',s*(wide+.19*sweep),-.68-.3*bow+.95*gloat,(thoughtful?.82:.48)+.13*sweep);
        aim(side+'ForeArm',side+'Hand',s*(-.76+.06*slow+.84*sweep),
          (thoughtful?.86+.18*pause:.32+.22*pause)*(1-.79*sweep)+.7*gloat,.16+.065*look+.92*sweep);
        bones[side+'Hand']?.b.rotateY(s*(.08+.44*sweep));
        bones[side+'Hand']?.b.rotateX(-.09*sweep);
      }else{
        aim(side+'Arm',side+'ForeArm',s*(wide+.025*slow-.08*bow),-1,.035+.12*bow);
        aim(side+'ForeArm',side+'Hand',s*.055,-1,.24+.04*slow+.16*sweep);
      }
    }
  }
  pose.react=(event,t)=>{cue=event; start=t};
  return pose;
}

function balustrade(group) {
  // A low, open reading terrace. Keep the view from the board unobstructed.
  const enamel=new T.MeshStandardMaterial({color:0x184560,roughness:.58});
  const brass=new T.MeshStandardMaterial({color:0xe4aa54,metalness:.38,roughness:.38});
  const post=new T.CylinderGeometry(.039,.05,.32,8);
  const cap=new T.OctahedronGeometry(.071);
  const rail=new T.TorusGeometry(.53,.033,6,24,Math.PI*.85);
  for(let i=0;i<=6;i++){
    const a=.72+i*Math.PI*.85/6;
    for(const [geo,mat,y] of [[post,enamel,.46],[cap,brass,.67]]){
      const part=new T.Mesh(geo,mat);
      part.position.set(.53*Math.cos(a),y,-.53*Math.sin(a));group.add(part);
    }
  }
  const rim=new T.Mesh(rail,brass);
  rim.rotation.set(-Math.PI/2,0,.72);rim.position.y=.618;group.add(rim);
}

// One lamp for each philosopher's seat, in the scene from the start and dark while the seat is empty. A lamp that came and
// went with the rival changed the number of lights at the start and end of every fight, and three.js then rebuilt the
// shader of everything on the board: the longest freeze in a match (measured Dec 22).
export function counselLamps(world){
  if(!world.counselLamps){
    world.counselLamps=[0,1].map(i=>{const l=new T.PointLight(0xffffff,0,2.6,1.6);l.name='Philosopher lamp '+i;world.S.add(l);return l;});
  }
  return world.counselLamps;
}
const TERRACE_LAMP=[0xffdfa6,2.6,2.45,1.55], CAGE_LAMP=[0xb8d4e0,2.4,2.6,1.6];
function lightSeat(world,h,rival){
  const lamp=counselLamps(world)[rival], [colour,power,reach,decay]=h.terraceKind==='bubble'?CAGE_LAMP:TERRACE_LAMP;
  lamp.color.setHex(colour);lamp.intensity=power;lamp.distance=reach;lamp.decay=decay;
  h.lampSpot.getWorldPosition(lamp.position);
}
const hash=n=>{const k=Math.sin(n*127.1+31.7)*43758.5453;return k-Math.floor(k)};

// This group never enters board.figs, picking, combat, pathfinding or stats.
function seatIn(world,h,id,rival) {
  if(h.observerId===id)return;
  h.observerId=id;
  h.observe=null;
  h.wand?.dispose();h.wand=null;
  counselLamps(world)[rival].intensity=0;
  if(h.terrace) {
    h.terrace.visible=false;
    h.guest.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose()});
    h.guest.clear();
  }
  if(!id||!RIGGED.has('ph-'+id))return;
  const underwater=world.arenaTheme==='sundering';
  if(h.terrace && h.terraceKind!==(underwater?'bubble':'terrace')){world.S.remove(h.terrace);h.terrace=null;h.bubble=null;}
  if(!h.terrace && !underwater){
    const group=h.terrace=new T.Group();world.S.add(group);
    for(const [r,y,h,c] of [[.57,.03,.27,0x10284a],[.6,.17,.06,0xf3be69],[.5,.24,.105,0x196775],[.49,.31,.04,0xf9ce79],[.44,.34,.04,0x163353]]){
      const m=new T.Mesh(new T.CylinderGeometry(r,r,h,12),new T.MeshStandardMaterial({color:c,metalness:.22,roughness:.54}));
      m.position.y=y;m.castShadow=m.receiveShadow=true;group.add(m);
    }
    balustrade(group);
    const spot=h.lampSpot=new T.Object3D();spot.position.set(.95,1.96,.97);group.add(spot);
    const guest=h.guest=new T.Group();guest.position.y=.36;guest.rotation.y=rival?1.02+Math.PI:1.02;guest.scale.setScalar(1.66);group.add(guest);
    group.position.set(rival?4.37:-4.37,.02,rival?-1.43:1.43);
    h.terraceKind='terrace';
  }
  if(!h.terrace){
    // Underwater, the philosopher is held in a hanging gothic cage (Will, Dec 18: the clear air bubble looked too plain;
    // he wants something darker and more ornate, like the philosopher is trapped in a prison). Blackened iron bars rise
    // from an eight-sided floor and close in a pointed lancet arch, bound by three bands with small spikes, a finial on
    // top and a chain running up out of sight. A faint skin of trapped air still clings inside, and a thread of small
    // bubbles escapes through the roof. It sways slowly on its chain. It never enters picking, combat or stats.
    // In the ankle-deep court it hangs in the open air instead (Will, Dec 22: no bubbles there): it comes up streaming, then drips.
    const group=h.terrace=new T.Group();world.S.add(group);
    const cage=new T.Group();group.add(cage);
    const iron=new T.MeshStandardMaterial({color:0x17151b,metalness:.85,roughness:.42,emissive:0x0b1714,emissiveIntensity:.6});
    const rust=new T.MeshStandardMaterial({color:0x2a2228,metalness:.7,roughness:.6});
    const R=.7,wall=1.42,apex=2.3,bars=12;
    for(let i=0;i<bars;i++){
      const th=i/bars*Math.PI*2,c=Math.cos(th),sn=Math.sin(th),pts=[];
      for(let k=0;k<=4;k++)pts.push(new T.Vector3(R*c,.1+k/4*(wall-.1),R*sn));
      // the pointed arch: the radius closes faster near the top, so the bars meet in a lancet point
      for(let k=1;k<=8;k++){const q=k/8,r=R*Math.cos(q*Math.PI/2)**.8;pts.push(new T.Vector3(r*c,wall+(apex-wall)*Math.sin(q*Math.PI/2)**1.1,r*sn));}
      const bar=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),40,i%3?.017:.026,6,false),iron);
      bar.castShadow=true;cage.add(bar);
    }
    for(const [y,r,t] of [[.11,R,.035],[.78,R,.022],[wall,R,.03],[apex-.36,R*.43,.018]]){
      const band=new T.Mesh(new T.TorusGeometry(r,t,8,48),iron);band.rotation.x=Math.PI/2;band.position.y=y;cage.add(band);
    }
    // small spikes along the top band, pointing outwards and up, and gothic trefoil rings between the bars below it
    const spike=new T.ConeGeometry(.022,.16,5);
    for(let i=0;i<bars;i++){
      const th=(i+.5)/bars*Math.PI*2;
      const s1=new T.Mesh(spike,iron);s1.position.set(Math.cos(th)*(R+.03),wall+.07,Math.sin(th)*(R+.03));
      s1.rotation.set(Math.sin(th)*.5,0,-Math.cos(th)*.5);cage.add(s1);
      const ring=new T.Mesh(new T.TorusGeometry(.075,.009,6,20),rust);
      ring.position.set(Math.cos(th)*R,wall-.14,Math.sin(th)*R);ring.lookAt(0,wall-.14,0);cage.add(ring);
    }
    const floor=new T.Mesh(new T.CylinderGeometry(R+.06,R+.11,.1,8),new T.MeshStandardMaterial({color:0x5a5258,metalness:.45,roughness:.7}));floor.position.y=.05;floor.receiveShadow=true;cage.add(floor);
    const keel=new T.Mesh(new T.ConeGeometry(R*.55,.42,8),iron);keel.rotation.x=Math.PI;keel.position.y=-.21;cage.add(keel);
    const finial=new T.Mesh(new T.ConeGeometry(.05,.34,6),iron);finial.position.y=apex+.15;cage.add(finial);
    const eye=new T.Mesh(new T.TorusGeometry(.07,.016,6,16),iron);eye.position.y=apex+.36;cage.add(eye);
    for(let k=0;k<26;k++){ // the chain it hangs from, rising out of view
      const link=new T.Mesh(new T.TorusGeometry(.055,.014,5,12),rust);
      link.scale.y=1.5;link.position.y=apex+.48+k*.15;link.rotation.y=k%2?Math.PI/2:0;cage.add(link);
    }
    const skin=new T.Mesh(new T.SphereGeometry(1,40,24),new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.FrontSide,
      uniforms:{tint:{value:new T.Color(0x6f8fa6)},time:{value:0}},
      vertexShader:`varying vec3 n;varying vec3 v;void main(){vec4 w=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-w.xyz);gl_Position=projectionMatrix*w;}`,
      fragmentShader:`uniform vec3 tint;uniform float time;varying vec3 n;varying vec3 v;
        void main(){float f=1.-max(0.,dot(normalize(n),normalize(v)));float rim=pow(f,3.);
          gl_FragColor=vec4(tint*(.6+.5*rim),clamp(.02+.28*rim,0.,.4));}`}));
    skin.scale.set(R*.96,1.05,R*.96);skin.position.y=1.05;skin.renderOrder=3;cage.add(skin); // the trapped air, only a faint rim
    const air=new T.Mesh(new T.CircleGeometry(.6,32),new T.MeshBasicMaterial({color:0x8fb3c4,transparent:true,opacity:.08,depthWrite:false}));
    air.rotation.x=-Math.PI/2;air.position.y=.105;cage.add(air);
    const beads=new T.InstancedMesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({color:0xcfe6ee,transparent:true,opacity:.45,depthWrite:false}),BURST);
    beads.frustumCulled=false;cage.add(beads);
    const drops=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:0xd8eef2,transparent:true,opacity:.7,depthWrite:false}),DRIPS);
    const rings=new T.InstancedMesh(new T.RingGeometry(.91,1,28).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}),DRIPS);
    for(const m of [drops,rings]){m.frustumCulled=false;group.add(m);}
    for(let i=0;i<DRIPS;i++)rings.setColorAt(i,shade.setRGB(0,0,0));
    const spot=h.lampSpot=new T.Object3D();spot.position.set(.2,1.75,.3);cage.add(spot); // cold light from above, enough to see the prisoner
    const guest=h.guest=new T.Group();guest.rotation.y=rival?1.02+Math.PI:1.02;guest.scale.setScalar(1.66);guest.position.y=.1;cage.add(guest);
    group.position.set(rival?4.37:-4.37,.3,rival?-1.43:1.43);
    const dummy=new T.Object3D();
    // Water off the iron: from the floor's rim and the band above the bars, down to the water, a ring where each drop lands.
    function drip(t){
      const age=t-(h.bubble.since??=t);
      for(let i=0;i<DRIPS;i++){
        const span=1.5+1.3*hash(i),turn=t/span+hash(i+50),k=turn%1,n=Math.floor(turn);
        const flow=.16+.84*Math.exp(-Math.max(0,age-k*span)/2.4), on=hash(i*7.3+n)<flow;
        const low=i%2,th=hash(i+n*3.1)*Math.PI*2,r=low?.79:.745,top=low?.02:1.39,floorY=WATER-group.position.y;
        const x=r*Math.cos(th),z=r*Math.sin(th);
        // gather for a moment, let go, fall, then spread
        const hang=.3*span,fallen=Math.max(0,k*span-hang),y=top-3.4*fallen*fallen,land=Math.sqrt((top-floorY)/3.4);
        const size=on&&y>floorY?.017*Math.min(1,k*span/.25):0;
        dummy.rotation.set(0,0,0);dummy.position.set(x,Math.max(y,floorY),z);
        dummy.scale.set(size,size*(1+Math.min(1,fallen*4)*(1.2+5*flow)),size);dummy.updateMatrix();drops.setMatrixAt(i,dummy.matrix);
        const q=(fallen-land)/.75,wet=on&&q>0&&q<1;
        dummy.position.y=floorY+.004;dummy.scale.setScalar(wet?.03+.19*Math.sqrt(q):0);dummy.updateMatrix();rings.setMatrixAt(i,dummy.matrix);
        rings.setColorAt(i,shade.setRGB(.15,.23,.24).multiplyScalar(wet?(1-q)**1.5:0));
      }
      drops.instanceMatrix.needsUpdate=rings.instanceMatrix.needsUpdate=rings.instanceColor.needsUpdate=true;
    }
    // burst: 0 for the thin stream of the depths, up to 1 as the cage plunges with the falling court
    h.bubble={skin,air,beads,drops,rings,guest,cage,size:1,fit(){},tick(t,burst=0,shallow=world.arena?.level==='gate'){
      // it hangs from the chain: the whole cage swings from a pivot high above, and drifts up and down a little
      group.position.y=.3+.05*Math.sin(t*.7)+.02*Math.sin(t*1.7+1);
      cage.rotation.z=.03*Math.sin(t*.5);cage.rotation.x=.022*Math.sin(t*.37+2);
      skin.material.uniforms.time.value=t;
      skin.visible=air.visible=beads.visible=!shallow;
      drops.visible=rings.visible=shallow;
      if(shallow)return drip(t);
      beads.count=burst>0?BURST:STREAM;
      for(let i=0;i<beads.count;i++){
        if(i>=STREAM){ // the burst: air torn out between the bars on every side
          const k=(t*(.55+.5*hash(i))+hash(i+9))%1,a=hash(i+3)*Math.PI*2+k*1.4,r=.3+.55*hash(i+5)+.25*k;
          dummy.position.set(r*Math.cos(a),.1+2*hash(i+7)+k*1.9,r*Math.sin(a));
          dummy.scale.setScalar(burst*(.02+.05*hash(i+11)**2)*Math.sin(Math.PI*k));
          dummy.updateMatrix();beads.setMatrixAt(i,dummy.matrix);continue;
        }
        const k=(t*.2+i/9)%1,sway=.06*Math.sin(t*2.1+i*1.7);
        dummy.position.set(.12*Math.sin(i*2.3)+sway,apex-.2+k*2,.08*Math.cos(i*1.9));
        dummy.scale.setScalar((.02+.025*((i*7)%3)/2)*(1-k*.5)*(k<.04?k/.04:1));
        dummy.updateMatrix();beads.setMatrixAt(i,dummy.matrix);
      }
      beads.instanceMatrix.needsUpdate=true;
    }};
    h.terraceKind='bubble';h.bubble.fit();h.bubble.tick(0);
  }
  h.terrace.visible=true;
  if(h.bubble){h.bubble.since=undefined;h.bubble.tick(world.still?0:world.clock?.elapsedTime||0);}
  lightSeat(world,h,rival);
  world.loadModel('ph-'+id,m=>{
    if(h.observerId!==id)return;
    const guest=skinClone(m.scene);
    guest.traverse(o=>{if(o.isMesh)o.castShadow=true});
    h.guest.clear();h.guest.add(guest);
    const pose=observe(guest,id),bubble=h.bubble;
    h.wand?.dispose();h.wand=arm(world,h,guest,id,rival);
    const wand=h.wand;
    h.observe=t=>{pose(t);bubble?.tick(t);lightSeat(world,h,rival);wand?.tick(t);};
    h.observe.react=(event,t)=>{pose.react(event,t);wand?.react(t);};
    const t=world.still?0:world.clock?.elapsedTime||0;
    h.observe(t); if(!world.still) h.observe.react('choose',t);
  });
}

// Your counsel watches from your side of the court; the rival's sits across the water from it (Will, Dec 18:
// "why doesn't the enemy have a philosopher?"). The rival's is seated as each fight opens, and leaves after it.
export function seat(board,id){seatIn(board,board,id,0);}
export function seatRival(board,id){seatIn(board,board.rival??={},id,1);}
