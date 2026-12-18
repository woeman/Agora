import * as T from 'three';
import {skinClone} from './pose.js';
import {RIGGED} from './roster.js';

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
    const elapsed=t-start, p=Math.min(1,Math.max(0,elapsed/(cue==='choose'?2.4:1.62)));
    const beat=cue?Math.sin(Math.PI*p)**2:0, bow=cue==='loss'?beat:0;
    const nod=cue==='win'||cue==='upgrade'?beat*(.55-.45*Math.cos(p*4*Math.PI)):0;
    // Long intervals of observation, then an unhurried, open-handed aside.
    const wave=(.5+.5*Math.cos(t*tempo+phase))**5;
    const sweep=wave*(thoughtful?.7:.94)*(1-beat)+(cue==='loss'?0:beat*.96);
    for(const key of joints) if(bones[key])bones[key].b.quaternion.copy(bones[key].rest);
    const spine=bones.Spine?.b, head=bones.Head?.b;
    if(spine){
      spine.rotateX(.045+.018*slow+.12*bow-.047*sweep);
      spine.rotateZ(.032+.023*look);
      spine.rotateY(.055*look+.083*sweep);
    }
    if(head){
      head.rotateY(.09+.24*look+.17*sweep);
      head.rotateX(.14+.105*pause+.024*slow+.23*nod+.18*bow-.1*sweep);
      head.rotateZ(-.055+.055*slow-.08*bow);
    }
    for(const side of ['Left','Right']){
      const s=side==='Left'?1:-1, wide=id==='confucius'?.44:.21;
      if(side===raised){
        // Keep the elbow outside the sleeve as the forearm unfolds.
        aim(side+'Arm',side+'ForeArm',s*(wide+.19*sweep),-.68-.18*bow,(thoughtful?.82:.48)+.13*sweep);
        aim(side+'ForeArm',side+'Hand',s*(-.76+.06*slow+.84*sweep),
          (thoughtful?.86+.18*pause:.32+.22*pause)*(1-.79*sweep),.16+.065*look+.92*sweep);
        bones[side+'Hand']?.b.rotateY(s*(.08+.44*sweep));
        bones[side+'Hand']?.b.rotateX(-.09*sweep);
      }else{
        aim(side+'Arm',side+'ForeArm',s*(wide+.025*slow),-1,.035+.04*bow);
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

// This group never enters board.figs, picking, combat, pathfinding or stats.
function seatIn(world,h,id,rival) {
  if(h.observerId===id)return;
  h.observerId=id;
  h.observe=null;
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
    const glow=new T.PointLight(0xffdfa6,2.6,2.45,1.55);
    glow.position.set(.95,1.96,.97);
    group.add(glow);
    const guest=h.guest=new T.Group();guest.position.y=.36;guest.rotation.y=rival?1.02+Math.PI:1.02;guest.scale.setScalar(1.66);group.add(guest);
    group.position.set(rival?4.37:-4.37,.02,rival?-1.43:1.43);
    h.terraceKind='terrace';
  }
  if(!h.terrace){
    // The philosopher's air bubble (Will, Dec 18: standing on a little terrace at the side looked awkward). Underwater,
    // the counsel is sealed in a floating bubble of air: a clear skin with a bright rim, a sheen, and a thread of small
    // bubbles escaping from the top. It bobs slowly. It never enters picking, combat or stats.
    const group=h.terrace=new T.Group();world.S.add(group);
    const skin=new T.Mesh(new T.SphereGeometry(1,48,32),new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.FrontSide,
      uniforms:{tint:{value:new T.Color(0xbfefff)},time:{value:0}},
      vertexShader:`varying vec3 n;varying vec3 v;varying vec3 p;void main(){vec4 w=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-w.xyz);p=position;gl_Position=projectionMatrix*w;}`,
      fragmentShader:`uniform vec3 tint;uniform float time;varying vec3 n;varying vec3 v;varying vec3 p;
        void main(){float f=1.-max(0.,dot(normalize(n),normalize(v)));
          float rim=pow(f,2.4);
          float film=.5+.5*sin(9.*p.y+4.*p.x+time*1.3);           // a faint soap-film shimmer at the rim
          vec3 rainbow=mix(vec3(.75,.95,1.),vec3(.85,.75,1.),film);
          float sheen=pow(max(0.,dot(normalize(n),normalize(vec3(-.45,.6,.65)))),48.); // the window of light on the skin
          float a=.035+.6*rim+.75*sheen;
          gl_FragColor=vec4(mix(tint,rainbow,rim)*(.75+.6*rim)+sheen,clamp(a,0.,.9));}`}));
    skin.renderOrder=3;group.add(skin);
    const air=new T.Mesh(new T.CircleGeometry(.6,32),new T.MeshBasicMaterial({color:0xd8f6ff,transparent:true,opacity:.14,depthWrite:false}));
    air.rotation.x=-Math.PI/2;group.add(air); // the pocket of air the philosopher stands on
    const beads=new T.InstancedMesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({color:0xe6fbff,transparent:true,opacity:.55,depthWrite:false}),9);
    beads.frustumCulled=false;group.add(beads);
    const glow=new T.PointLight(0xdff4ff,2.2,2.6,1.6);group.add(glow);
    const guest=h.guest=new T.Group();guest.rotation.y=rival?1.02+Math.PI:1.02;guest.scale.setScalar(1.66);group.add(guest);
    group.position.set(rival?4.37:-4.37,.3,rival?-1.43:1.43);
    const dummy=new T.Object3D();
    h.bubble={skin,air,beads,glow,guest,size:1,fit(){
      // A fixed size: skinned models report loose bounds. The philosopher stands on the air near the bottom of the skin.
      const r=.95;this.size=r;
      skin.scale.setScalar(r);skin.position.y=r;
      guest.position.y=.2;air.position.y=.2;air.scale.setScalar(.85);
      glow.position.set(.3*r,1.6*r,.4*r);
    },tick(t){
      group.position.y=.3+.07*Math.sin(t*.8)+.025*Math.sin(t*1.9+1);
      group.rotation.z=.025*Math.sin(t*.55);
      skin.material.uniforms.time.value=t;
      const r=this.size;
      for(let i=0;i<9;i++){
        const k=(t*.22+i/9)%1,sway=.08*Math.sin(t*2.1+i*1.7);
        dummy.position.set(.15*Math.sin(i*2.3)+sway,2*r+.05+k*1.9,.1*Math.cos(i*1.9));
        dummy.scale.setScalar((.025+.03*((i*7)%3)/2)*(1-k*.5)*(k<.04?k/.04:1));
        dummy.updateMatrix();beads.setMatrixAt(i,dummy.matrix);
      }
      beads.instanceMatrix.needsUpdate=true;
    }};
    h.terraceKind='bubble';h.bubble.fit();h.bubble.tick(0);
  }
  h.terrace.visible=true;
  world.loadModel('ph-'+id,m=>{
    if(h.observerId!==id)return;
    const guest=skinClone(m.scene);
    guest.traverse(o=>{if(o.isMesh)o.castShadow=true});
    h.guest.clear();h.guest.add(guest);
        const pose=observe(guest,id),bubble=h.bubble;
    h.observe=bubble?t=>{pose(t);bubble.tick(t);}:pose;
    if(bubble)h.observe.react=pose.react;
    const t=world.still?0:world.clock?.elapsedTime||0;
    h.observe(t); if(!world.still) h.observe.react('choose',t);
  });
}

// Your counsel watches from your side of the court; the rival's sits across the water from it (Will, Dec 18:
// "why doesn't the enemy have a philosopher?"). The rival's is seated as each fight opens, and leaves after it.
export function seat(board,id){seatIn(board,board,id,0);}
export function seatRival(board,id){seatIn(board,board.rival??={},id,1);}
