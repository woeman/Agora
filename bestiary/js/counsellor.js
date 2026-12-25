import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {skinClone} from './pose.js';
import {RIGGED} from './roster.js';
import {arm} from './wand.js';
import {wear,shed} from './detail.js';

// The imported idle is a combat stance. Pose the upper body from rest,
// leaving the hips, robe and feet planted. All angles are relative to bind.
// With a lectern (`desk`, two points in the model's own space) the free hand rests on the open book, and the gestures are
// made above it.
export function observe(model, id, desk) {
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
  // Put a hand on a point: the elbow bends down and outward as far as the two bones need.
  const shoulder=new T.Vector3(), elbow=new T.Vector3(), wrist=new T.Vector3(), goal=new T.Vector3(), along=new T.Vector3(), out=new T.Vector3();
  function rest(side,s,at,lift){
    const a=bones[side+'Arm']?.b,b=bones[side+'ForeArm']?.b,c=bones[side+'Hand']?.b;
    if(!a||!b||!c)return;
    model.updateWorldMatrix(true,false);a.updateWorldMatrix(true,true);
    for(const [o,p] of [[a,shoulder],[b,elbow],[c,wrist]])model.worldToLocal(o.getWorldPosition(p));
    const upper=shoulder.distanceTo(elbow),fore=elbow.distanceTo(wrist);
    along.copy(goal.copy(at).setY(at.y+lift)).sub(shoulder);
    const far=Math.min(along.length(),(upper+fore)*.995),k=(upper*upper-fore*fore+far*far)/(2*far);
    along.normalize();out.set(s*.75,-1,-.25);out.addScaledVector(along,-out.dot(along)).normalize();
    const bend=Math.sqrt(Math.max(0,upper*upper-k*k));
    aim(side+'Arm',side+'ForeArm',along.x*k+out.x*bend,along.y*k+out.y*bend,along.z*k+out.z*bend);
    elbow.copy(shoulder).addScaledVector(along,k).addScaledVector(out,bend);
    goal.copy(shoulder).addScaledVector(along,far).sub(elbow);
    b.parent.updateWorldMatrix(true,false);
    aim(side+'ForeArm',side+'Hand',goal.x,goal.y,goal.z);
    // the fingers run down the hand's own y: lay them up the slope of the page
    c.parent.updateWorldMatrix(true,false);c.parent.getWorldQuaternion(world).invert();model.getWorldQuaternion(q);
    from.set(0,1,0).applyQuaternion(c.quaternion);
    c.quaternion.premultiply(q.setFromUnitVectors(from,v.set(-s*.25,.44,.86).normalize().applyQuaternion(q).applyQuaternion(world)));
    c.rotateY(s*1.3); // palm down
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
        // over a lectern the hand talks in the open, clear of the face; without one it is drawn in to the chest
        aim(side+'ForeArm',side+'Hand',s*((desk?.02:-.76)+.06*slow+(desk?.3:.84)*sweep),
          (thoughtful?.86+.18*pause:.32+.22*pause)*(1-.79*sweep)+.7*gloat,(desk?.62:.16)+.065*look+(desk?.46:.92)*sweep);
        bones[side+'Hand']?.b.rotateY(s*(.08+.44*sweep));
        bones[side+'Hand']?.b.rotateX(-.09*sweep);
      }else if(desk){
        rest(side,s,desk[side],.012*slow+.03*gloat);
      }else{
        aim(side+'Arm',side+'ForeArm',s*(wide+.025*slow-.08*bow),-1,.035+.12*bow);
        aim(side+'ForeArm',side+'Hand',s*.055,-1,.24+.04*slow+.16*sweep);
      }
    }
  }
  pose.react=(event,t)=>{cue=event; start=t};
  return pose;
}

// Pieces that never move apart are one mesh, their colours painted on: a podium used to take twenty drawing calls and ten
// more for its shadow, twice over, in every frame (measured Dec 24).
function welded(pieces,look){
  const paint=new T.Color(),parts=pieces.map(([shape,color,place])=>{
    const g=shape.index?shape.toNonIndexed():shape,n=g.attributes.position.count,tint=new Float32Array(n*3);
    if(place)g.applyMatrix4(place);
    paint.set(color);for(let i=0;i<n;i++)paint.toArray(tint,i*3);
    return g.setAttribute('color',new T.BufferAttribute(tint,3));
  });
  const geometry=mergeGeometries(parts,false);
  for(const g of parts)g.dispose();
  return new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,...look}));
}

// Worn stone, worked out here rather than fetched: soft blotches, a fine grain and a few pits. Every podium shares it.
let grain;
function stoneGrain(){
  if(grain)return grain;
  const n=256,data=new Uint8Array(n*n*4);
  let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const layer=cells=>{const g=Float32Array.from({length:cells*cells},rnd),k=cells/n,e=t=>t*t*(3-2*t);
    return (x,y)=>{const X=x*k,Y=y*k,i=X|0,j=Y|0,u=e(X-i),v=e(Y-j),at=(a,b)=>g[(b%cells)*cells+a%cells];
      return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;};};
  const wide=layer(5),mid=layer(17),fine=layer(61);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const pit=fine(x,y)>.86&&mid(x,y)>.55?.3:0,v=.62+.2*wide(x,y)+.14*mid(x,y)+.1*fine(x,y)+.06*rnd()-pit,i=(y*n+x)*4;
    data[i]=data[i+1]=data[i+2]=255*Math.min(1,Math.max(0,v));data[i+3]=255;
  }
  grain=new T.DataTexture(data,n,n);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;grain.anisotropy=4;grain.needsUpdate=true;
  return grain;
}

// The podium's plan: round behind the philosopher, drawn out to a narrower round under the lectern. +z is where he faces.
const BACK=-.16,FRONT=.36;
function slab(back,front,y,height,bevel){
  const turn=Math.acos((back-front)/(FRONT-BACK)),plan=new T.Shape(); // where the straight sides leave each round
  plan.absarc(0,-BACK,back,Math.PI/2-(Math.PI-turn),Math.PI/2+(Math.PI-turn),false);
  plan.absarc(0,-FRONT,front,-Math.PI/2-turn,-Math.PI/2+turn,false);
  plan.closePath();
  const g=new T.ExtrudeGeometry(plan,{depth:height-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:2,curveSegments:20});
  // extruded along z with the plan's -y forward: stand it up
  return g.rotateX(-Math.PI/2).translate(0,y+bevel,0);
}

function balustrade(group, posts, trim, look) {
  // A low, open rail behind the philosopher. Keep the view from the board unobstructed.
  const stone=[],brass=[],r=.435,arc=Math.PI*.86,start=(Math.PI-arc)/2;
  const turned=[[.034,0],[.034,.022],[.019,.034],[.017,.05],[.031,.095],[.028,.125],[.014,.18],[.013,.2],[.024,.214],[.024,.232]].map(p=>new T.Vector2(...p));
  for(let i=0;i<=8;i++){
    const a=start+i*arc/8;
    stone.push([new T.LatheGeometry(turned,12),posts,new T.Matrix4().makeTranslation(r*Math.cos(a),.36,BACK-r*Math.sin(a))]);
  }
  stone.push([new T.TorusGeometry(r,.03,8,40,arc),posts,
    new T.Matrix4().makeRotationFromEuler(new T.Euler(-Math.PI/2,0,start)).setPosition(0,.608,BACK)]);
  for(const a of [start,start+arc])brass.push([new T.SphereGeometry(.046,14,10),trim,new T.Matrix4().makeTranslation(r*Math.cos(a),.615,BACK-r*Math.sin(a))]);
  const rail=welded(stone,look),knobs=welded(brass,{metalness:.45,roughness:.36});
  rail.castShadow=rail.receiveShadow=knobs.castShadow=true;
  group.add(rail,knobs);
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
function lightSeat(world,h,rival){
  const lamp=counselLamps(world)[rival];
  lamp.color.setHex(0xffdfa6);lamp.intensity=2.6;lamp.distance=2.45;lamp.decay=1.55;
  h.lampSpot.getWorldPosition(lamp.position);
}

// The podium's tiers from the floor up, then its balustrade: night-blue enamel in the Sapphire court, worn limestone with
// bronze trim everywhere else (Will, Dec 23: a podium in place of the cage).
const PODIUM={
  enamel:{tiers:[0x10284a,0xf3be69,0x196775,0xf9ce79,0x163353],posts:0x184560,trim:0xe4aa54},
  stone:{tiers:[0xa39479,0x94703f,0xc4b596,0x94703f,0xb0a182],posts:0xbdad8d,trim:0xa9793c}
};
// The lectern: how large it stands, how far in front, and where a hand rests on its open book (in the stand's units).
const LECTERN={scale:1.06,z:.36,book:[.13,.68,.215]};
const FACING=.86; // each philosopher looks half across the board and half out to you

// In the Sundering Depths each philosopher floats in one slow bubble of air (Will, Dec 23). A plain clear one looked too
// plain (Dec 18), so the skin wavers, its rim shifts between sea-green and rose, and light slides over it.
function airBubble() {
  const skin=new T.Mesh(new T.SphereGeometry(1,48,32),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:`uniform float time;varying vec3 n;varying vec3 v;varying vec3 p;
      void main(){p=position;vec3 q=position*(1.+.014*sin(position.y*4.+time*1.3)+.011*sin(position.x*5.-time*1.7));
        vec4 w=modelViewMatrix*vec4(q,1.);n=normalize(normalMatrix*normal);v=normalize(-w.xyz);gl_Position=projectionMatrix*w;}`,
    fragmentShader:`uniform float time;varying vec3 n;varying vec3 v;varying vec3 p;
      void main(){vec3 N=normalize(n);float rim=pow(1.-max(0.,dot(N,normalize(v))),2.6);
        float film=.5+.5*sin(p.y*5.+2.*sin(p.x*3.+time*.35)+time*.5);
        vec3 tint=mix(vec3(.42,.86,.84),vec3(.86,.66,.86),film*.55);
        float window=smoothstep(.93,.985,dot(N,normalize(vec3(-.5,.66,.56))));
        float low=smoothstep(.95,.995,dot(N,normalize(vec3(.52,-.6,.6))));
        float shine=.6*window+.28*low;
        gl_FragColor=vec4(mix(tint,vec3(.94,1.,1.),min(1.,shine*1.4)),clamp(.035+.62*rim+shine,0.,.8));}`}));
  skin.name='Air bubble';skin.scale.set(.98,1.17,.98);skin.position.y=1.24;skin.renderOrder=3;
  return skin;
}

// This group never enters board.figs, picking, combat, pathfinding or stats.
function seatIn(world,h,id,rival) {
  if(h.observerId===id)return;
  h.observerId=id;
  h.observe=null;
  h.wand?.dispose();h.wand=null;
  counselLamps(world)[rival].intensity=0;
  if(h.terrace) {
    h.terrace.visible=false;
    if(h.sitter)shed(h.sitter);
    h.guest.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose()});
    h.guest.clear();
  }
  if(!id||!RIGGED.has('ph-'+id))return;
  const kind=world.arenaTheme==='sapphire-night'?'enamel':'stone';
  if(h.terrace&&h.terraceKind!==kind){world.S.remove(h.terrace);h.terrace=null;}
  if(!h.terrace){
    const group=h.terrace=new T.Group(),podium=new T.Group(),{tiers,posts,trim}=PODIUM[kind];world.S.add(group);group.add(podium);
    const facing=rival?-FACING:FACING,worn={map:stoneGrain(),bumpMap:stoneGrain(),bumpScale:kind==='stone'?1.6:.5};
    podium.rotation.y=facing;
    const stack=welded([[.6,.44,-.09,.2],[.575,.415,.11,.04],[.55,.39,.15,.14],[.525,.365,.29,.025],[.51,.35,.315,.045]].map(([back,front,y,h],i)=>
      [slab(back,front,y,h,Math.min(.012,h*.3)),tiers[i]]),{metalness:.06,roughness:.8,...worn});
    stack.castShadow=stack.receiveShadow=true;podium.add(stack);
    balustrade(podium,posts,trim,{metalness:.04,roughness:.78,...worn});
    const spot=h.lampSpot=new T.Object3D();spot.position.set(rival?-.95:.95,1.96,.97);group.add(spot);
    // the philosopher and his lectern keep together, on the podium or afloat
    const stand=new T.Group();stand.rotation.y=facing;stand.position.y=.36;group.add(stand);
    const guest=h.guest=new T.Group();guest.position.z=BACK+.02;guest.scale.setScalar(1.66);stand.add(guest);
    const lectern=new T.Group();lectern.name='Lectern';lectern.position.z=LECTERN.z;lectern.rotation.y=Math.PI;lectern.scale.setScalar(LECTERN.scale);stand.add(lectern);
    world.loadModel('ph-lectern',m=>{
      const wood=m.scene.clone();
      wood.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
      lectern.add(wood);
      wear(h.desk={g:group,body:lectern},wood,m.detail);
    });
    const x=kind==='stone'?4.2:4.37; // a little closer in, clear of the Sun Court's desks
    group.position.set(rival?x:-x,.02,rival?-1.43:1.43);
    h.terraceKind=kind;
    const bubble=kind==='stone'?airBubble():null;
    if(bubble)group.add(bubble);
    // On the podium, or afloat in the bubble. The Sundering's fall passes `deep` itself, before the level changes.
    h.settle=(t,deep=world.arena?.level==='shrine')=>{
      podium.visible=!deep;
      if(bubble){bubble.visible=deep;bubble.material.uniforms.time.value=t;}
      const p=rival*2.1;
      group.position.y=deep?.3+.08*Math.sin(t*.6+p):.02;
      group.rotation.set(deep?.025*Math.sin(t*.43+p):0,0,deep?.03*Math.sin(t*.37+p):0);
    };
  }
  h.terrace.visible=true;
  h.settle(world.still?0:world.clock?.elapsedTime||0);
  lightSeat(world,h,rival);
  world.loadModel('ph-'+id,m=>{
    if(h.observerId!==id)return;
    const guest=skinClone(m.scene);
    guest.traverse(o=>{if(o.isMesh)o.castShadow=true});
    h.guest.clear();h.guest.add(guest);
    h.sitter??={g:h.terrace,body:h.guest};
    shed(h.sitter);wear(h.sitter,guest,m.detail);
    // the book's two pages, seen from inside the model
    const [x,y,z]=LECTERN.book,page=side=>guest.worldToLocal(h.guest.parent.localToWorld(new T.Vector3(side*x,y,z)));
    h.terrace.updateWorldMatrix(true,true);
    const pose=observe(guest,id,{Left:page(1),Right:page(-1)});
    h.wand?.dispose();h.wand=arm(world,h,guest,id,rival);
    const wand=h.wand;
    h.observe=t=>{pose(t);h.settle(t);lightSeat(world,h,rival);wand?.tick(t);};
    h.observe.react=(event,t)=>{pose.react(event,t);wand?.react(t);};
    const t=world.still?0:world.clock?.elapsedTime||0;
    h.observe(t); if(!world.still) h.observe.react('choose',t);
  });
}

// Your counsel watches from your side of the court; the rival's sits across the water from it (Will, Dec 18:
// "why doesn't the enemy have a philosopher?"). The rival's is seated as each fight opens, and leaves after it.
export function seat(board,id){seatIn(board,board,id,0);}
export function seatRival(board,id){seatIn(board,board.rival??={},id,1);}
