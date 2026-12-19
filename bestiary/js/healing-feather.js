// Healing Feather. Only the simulation chooses recipients and restores HP.
// One streamed mesh per cast, including the trail, eye feathers and the
// translucent wings. Board.release owns the buffers, including on reset.
import * as T from 'three';
import {airPoint} from './winged-flight.js';

const V=T.Vector3, pi=Math.PI, tau=pi*2;
const ease=x=>T.MathUtils.smoothstep(x,0,1);
const colour=h=>new T.Color(h);
const ivory=colour(0xfff9d7),mint=colour(0xc2fff1),gold=colour(0xffc66f);
const ranks=[
  [colour(0x399baf),colour(0x67dfeb),gold],
  [colour(0x0b9a87),colour(0x61ffd2),mint],
  [colour(0x30c4ba),colour(0xffcf6a),ivory]
];

// Points are in world space. The moving planes of the feathers use the
// camera basis so the barbs read at both board and low arena angles.
function painter(rank,lite){
  const [base,edge,tip]=ranks[rank-1];
  const inks=[base,ivory,gold];
  // Three simultaneous trails and wing pairs peak below 1,600 vertices.
  const geometry=new T.BufferGeometry(),cap=lite?1024:2048;
  const buffer=(n,k)=>new T.BufferAttribute(new Float32Array(n*k),k).setUsage(T.DynamicDrawUsage);
  const p=buffer(cap,3),c=buffer(cap,4);
  const ix=new T.BufferAttribute(new Uint16Array(cap*6),1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',p);
  geometry.setAttribute('color',c);
  geometry.setIndex(ix);geometry.setDrawRange(0,0);
  const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false});
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Healing Feather';
  mesh.frustumCulled=false;
  mesh.renderOrder=8;
  const right=new V(),up=new V(),view=new V(),centre=new V(),a=new V(),b=new V(),n=new V();
  let nv=0,ni=0;
  function point(pos,col,alpha){
    p.setXYZ(nv,pos.x,pos.y,pos.z);
    c.setXYZW(nv,col.r,col.g,col.b,alpha);
    return nv++;
  }
  function triangle(i,j,k){
    ix.array[ni++]=i;ix.array[ni++]=j;ix.array[ni++]=k;
  }
  function strip(i){
    triangle(i-2,i-1,i);triangle(i-1,i+1,i);
  }
  function offset(pos,x,y,z=0){
    return centre.copy(pos).addScaledVector(right,x).addScaledVector(up,y).addScaledVector(view,z);
  }
  function glint(pos,rx,ry,col,alpha,spokes=8){
    const root=point(pos,col,alpha);
    for(let i=0;i<spokes;i++){
      const angle=tau*i/spokes;
      point(a.copy(pos).addScaledVector(right,rx*Math.cos(angle)).addScaledVector(up,ry*Math.sin(angle)),col,0);
      triangle(root,root+1+i,root+1+(i+1)%spokes);
    }
  }
  function prepare(camera){
    nv=ni=0;
    right.set(1,0,0).applyQuaternion(camera.quaternion);
    up.set(0,1,0).applyQuaternion(camera.quaternion);
    view.crossVectors(right,up);
  }
  function finish(){
    geometry.setDrawRange(0,ni);
    for(const [attr,len] of [[p,nv*3],[c,nv*4],[ix,ni]]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,len);attr.needsUpdate=true;
    }
    mesh.visible=ni>0;
  }
  function charge(pos,t){
    if(t<0||t>1.42)return;
    const w=ease(t)*ease((1.42-t)/.35);
    glint(pos,.42,.42,base,.86*w,12);
    glint(pos,.14,.14,ivory,.97*w);
    glint(pos,.67,.033,tip,.86*w);
    for(let j=0;j<(lite?8:18);j++){
      const angle=j*2.39996+t*3,rad=(1.3-Math.min(1,t))*(.26+.018*j);
      glint(offset(pos,rad*Math.cos(angle),rad*Math.sin(angle),.11),.02,.04,j%3?mint:gold,.85*w,4);
    }
  }
  function plume(v,t){
    const count=lite?10:18,fade=ease(t*8)*ease((1.12-t)*8);
    const pos=v.here;
    const turn=(t+.03)*tau+v.index*2;
    const angle=-pi*.5+.38*Math.sin(turn)+.47*v.side;
    const x=Math.cos(angle),y=Math.sin(angle);
    const size=(.38+.035*rank)*(.78+.36*Math.sin(t*pi));
    function local(u,width){
      const along=(u-.47)*size,lat=(width+.077*Math.sin(pi*u))*size;
      return offset(pos,x*along-y*lat,x*lat+y*along,.02);
    }
    glint(pos,.32,.27,base,fade*.55);
    for(let i=0;i<=count;i++){
      const u=i/count,span=Math.sin(pi*u)**.70*(.108+.041*Math.cos(turn))*(i%3===1?.77:1);
      const lo=point(local(u,-span),base,.88*fade);
      point(local(u,0),tip,.96*fade);
      point(local(u,span),edge,.68*fade);
      if(i)for(let k=lo;k<=lo+1;k++){triangle(k-3,k-2,k);triangle(k,k-2,k+1)}
    }
    glint(local(.78,0),.045,.043,ivory,.96*fade);
    glint(local(.08,0),.018,.09,tip,.64*fade);
  }
  function passage(v,t){
    // Curve towards the current body, including a travelling or airborne
    // ally. If she heals herself, a feather first arcs out of the fan.
    const q=t*(1-t),reach=v.self?.92:.57;
    const along=u=>{
      const k=u*(1-u);
      return b.lerpVectors(v.from,v.to,ease(u))
        .addScaledVector(right,k*reach*(3.5*v.side+.68*Math.sin(tau*u)))
        .addScaledVector(up,k*(1.3+v.index*.36)).addScaledVector(view,k*.78);
    };
    const num=lite?10:17,alpha=ease(t*8)*ease((1.32-t)*3.125);
    for(let layer=0;layer<(lite?2:3);layer++){
      for(let i=0;i<=num;i++){
        const k=i/num,u=Math.max(0,t-.51*(1-k)),h=Math.min(1,u);
        const width=(layer===0?.073:layer===1?.014:.007)*(.16+k*.84);
        a.copy(along(h));
        n.subVectors(along(h+.008),a).cross(view).normalize();
        if(layer===2)a.addScaledVector(n,.05*Math.sin(pi*k+u*7));
        const col=inks[layer],w=alpha*k*(layer?.82:.23);
        const idx=point(a.addScaledVector(n,-width),col,w);
        point(a.addScaledVector(n,width*2),col,w);
        if(i)strip(idx);
      }
    }
    if(q>=0){v.here.copy(along(t));plume(v,t)}
  }
  function embrace(pos,t,size){
    const open=ease(t*4),curl=ease((t-.28)*1.85),fade=open*ease((1-t)*1.8);
    const r=size*(.72+.28*open),count=lite?5:8,steps=lite?5:8;
    glint(pos,.75*r,.83*r,base,.39*fade);
    glint(pos,.43*r,.42*r,ivory,.72*open*ease((.45-t)*3.3));
    // Primaries unfold first. The arc bends back in and curls around the
    // ally at the tips, leaving the face and health bar unobstructed.
    for(const s of [-1,1])for(let i=0;i<count;i++){
      const f=i/(count-1);
      for(let j=0;j<=steps;j++){
        const u=j/steps,arch=Math.sin(pi*u),alpha=fade*(.4+.46*u);
        const width=.056*arch*r;
        const x=s*r*(.09+.28*arch+(.15+.37*f)*u-.18*curl*u*u);
        const y=r*(-.43+u*(.51+.63*f)*(.61+.39*open)+.12*curl);
        const z=r*(.08+.36*arch+.17*curl);
        const idx=point(offset(pos,x-s*width,y+width,z),mint,alpha);
        point(offset(pos,x+s*width,y-width,z),i%3===0?edge:base,alpha*.43);
        if(j)strip(idx);
      }
    }
    for(let i=0;i<(lite?6:16);i++){
      const angle=i*2.4+t*1.6;
      glint(offset(pos,.60*r*Math.cos(angle),r*(t-.36+.22*Math.sin(angle)),.16),.021,.050,i%4?mint:gold,fade,4);
    }
  }
  return {mesh,prepare,finish,charge,passage,embrace};
}

export function healingFeather(board,caster,tail,timed){
  const arrivals=new Map();
  if(board.still)return arrivals;
  const cast=caster.acts?.cast;
  const duration=cast?cast.getClip().duration/Math.max(.1,cast.timeScale||1):1.633;
  const release=duration*.255,flights=[];
  // The sim emits only positive heals, contiguously after the cast. Stop
  // before a later attack, leech, regen or the next champion's ability.
  for(const event of tail){
    if(event.t!=='heal'||flights.length===3)break;
    const ally=board.byUid(event.u);
    if(!ally||ally.side!==caster.side||arrivals.has(ally))continue;
    const index=flights.length,start=release+index*.036,arrival=start+.43;
    arrivals.set(ally,arrival);
    timed?.set(event,arrival);
    flights.push({ally,index,start,arrival,self:ally===caster,side:[-1,1,.33][index],here:new V(),to:new V(),from:new V()});
  }
  const origin=new V(),socket=caster.body?.getObjectByName('chest');
  const fx=painter(caster.star||1,board.lite);
  const live=f=>!f.dead&&f.g.visible&&board.figs.get(f.key)===f;
  const life=flights.length?flights.at(-1).arrival+.75:release*1.42;
  board.S.add(fx.mesh);
  board.fx.push({kind:'gen',m:fx.mesh,t:0,life,upd({t}){
    fx.prepare(board.C);
    if(live(caster)){
      if(socket)socket.localToWorld(origin.set(0,-.23,.39));
      else airPoint(caster,origin,.56);
      fx.charge(origin,t/release);
    }
    for(const v of flights){
      if(!live(v.ally))continue;
      if(!v.launched){
        if(!live(caster))continue;
        v.from.copy(origin);
        if(t<v.start)continue;
        v.launched=true;
      }
      airPoint(v.ally,v.to,.5);
      const elapsed=t-v.arrival;
      if(elapsed<.14)fx.passage(v,(t-v.start)/(v.arrival-v.start));
      if(elapsed>=0&&elapsed<.75)fx.embrace(v.to,elapsed/.75,Math.min(1.38,v.ally.size||1));
    }
    fx.finish();
  }});
  return arrivals;
}
