// Tiamat's sea lives on the presentation clock. Nothing in this file moves
// a unit, selects a victim, or advances the simulation's random stream.
import * as T from 'three';

const {PI, sin, cos, abs, min, max, hypot} = Math;
const tau = 2*PI;
const sat = x => min(1,max(0,x));
const smooth = T.MathUtils.smoothstep;
const pulse = (t,a,b,c,d) => smooth(t,a,b)*(1-smooth(t,c,d));
const fract = x => x-Math.floor(x);
const hash = i => fract(sin(19.44*i+32.1)*67151.61);

// First bite. The doubles have a second, purely visual closure at .664.
export function tiamatRelease(clip) {
  return clip.duration*(clip.name==='attack3'||clip.name==='attack4' ? .284 : .435);
}

function waterMesh(name,columns,rows,spray=0) {
  const geometry=new T.BufferGeometry(), index=[];
  const count=(columns+1)*rows+spray*3;
  for(let j=0;j<rows-1;j++)for(let i=0;i<columns;i++){
    const a=i+j*(columns+1), b=a+columns+1;
    index.push(a,b,a+1,a+1,b,b+1);
  }
  for(let i=0;i<spray*3;i++)index.push((columns+1)*rows+i);
  geometry.setIndex(index);
  const attribute=n=>new T.BufferAttribute(new Float32Array(count*n),n).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',attribute(3));
  geometry.setAttribute('color',attribute(4));
  const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:T.DoubleSide,toneMapped:false});
  material.forceSinglePass=true;
  const o=new T.Mesh(geometry,material);
  o.name=name;
  o.frustumCulled=false;
  o.visible=false;
  o.renderOrder=1;
  return o;
}

function shine(parent,name,color,map) {
  const o=new T.Sprite(new T.SpriteMaterial({map,color,depthWrite:false,
    blending:T.AdditiveBlending,transparent:true,toneMapped:false}));
  o.name=name;
  o.visible=false;
  parent.add(o);
  return o;
}

function glint() {
  const n=64, data=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const d=hypot(i+.5-n/2,j+.5-n/2)*2/n;
    const k=4*(i+j*n);
    data[k]=data[k+1]=data[k+2]=255;
    data[k+3]=255*sat(1-d)**3*(.68+.32*sat(1-5*d));
  }
  const tex=new T.DataTexture(data,n,n);
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

// Both the shore at her feet and the advancing wave use a shaded radial
// sheet. The impact footprint bows towards the four corners of the 3×3
// area. Its leading edge rises, curls over and breaks into ballistic spray.
function surf(rank,lite,impact) {
  const cols=impact ? (lite?48:88) : (lite?32:56);
  const rows=impact ? (lite?12:20) : (lite?8:12);
  const drops=impact?(lite?68:192):(lite?12:36);
  const mesh=waterMesh(impact?'TiamatBreaker':'TiamatFoam',cols,rows,drops);
  const {position:xyz,color:rgba}=mesh.geometry.attributes;
  const spokes=[], seeds=[];
  for(let i=0;i<=cols;i++){
    const a=i*tau/cols, x=cos(a), z=sin(a);
    const corner=impact?1/(x**4+z**4)**.25:1;
    spokes.push({a,x,z,corner,edge:.032*sin(5*a+rank)+.021*cos(11*a)+.014*sin(17*a)});
  }
  for(let i=0;i<drops;i++){
    const k=i*6;
    seeds.push({spoke:spokes[Math.floor(cols*hash(k))],delay:hash(k+1),weight:hash(k+2),
      drift:hash(k+3),size:hash(k+4),phase:hash(k+5)});
  }
  function update(time,power,elapsed=0) {
    const t=time+rank*1.8;
    const travel=1-(1-sat(elapsed/.58))**3;
    const radius=impact ? .55+.92*travel : .531+.034*rank+.034*power;
    for(let i=0;i<=cols;i++){
      const s=spokes[i], {a,x,z}=s;
      const curl=sin(7*a+4.8*t+.7*cos(4*a-6*t)), gust=cos(13*a-4*t)+.6*sin(23*a+7*t);
      const cap=sat(.44+.34*curl+.28*gust);
      const rim=radius*s.corner*(1+s.edge+.027*curl+.018*gust);
      const bar=.842+.043*curl+.019*gust;
      const rise=impact?(.036+(.15+.044*rank)*power)*(.24+.76*cap):
        (.042+.015*rank+.126*power)*(.21+.79*cap);
      s.r=rim*bar;
      s.lift=rise;
      for(let j=0;j<rows;j++){
        // Concentrate samples at the lip, away from the quiet centre.
        const f=j/(rows-1), u=f<.3?f*1.98:.42+.58*f;
        const wave=sin(35*u-6*t+1.93*curl)+.57*sin(75*u-11*t+gust+.82*curl);
        const shard=sin(33*a+44*u-9.6*t)+.45*sin(51*a-52*u+7*t);
        const crest=sat(1-abs(u-bar+.009*shard)/.122);
        const breaker=crest*crest*(3-2*crest);
        const r=rim*u+rise*breaker*.36;
        const foam=sat((breaker*(.72+.57*cap)+.28*shard+.21*wave-.56)*1.55);
        const light=.021+.051*sat(.5+.49*wave)+.041*cap+.062*breaker;
        const pale=foam**2*.88+.129*sat(1-abs(wave)*5);
        const wash=.18*power+.037*rank;
        // Leave the team-colour inlay and the units' feet legible.
        const rimGap=impact?1:1-.72*pulse(r,.314,.367,.426,.46);
        const alpha=smooth(1-u,0,.08)*rimGap*(.35+.24*breaker+.51*foam+.13*power);
        const pool=impact?.065:.043+.069*(1-smooth(r,.315,.419));
        const y=pool+.011*wave+.006*shard+rise*breaker;
        const k=i+j*(cols+1);
        xyz.setXYZ(k,x*r,y,z*r);
        rgba.setXYZW(k,.23*light+.78*pale,.034+light+pale+wash*breaker,
          .086+1.23*light+pale+.91*wash*breaker,sat(alpha));
      }
    }
    for(let i=0;i<drops;i++){
      const {spoke:s,delay,weight,drift,size,phase}=seeds[i], {x,z}=s;
      const p=impact?sat((elapsed-.155*delay)/(.24+.164*phase)):fract(delay+time*(1.29+phase));
      const flight=4*p*(1-p), h=(impact?.158:.031)+s.lift*(.54+weight**2*1.67);
      const r=s.r+p*(impact?.33:.063)*drift, w=(impact?.013:.005)*(.62+size)*flight;
      const y=.057+h*flight;
      const k=(cols+1)*rows+3*i;
      xyz.setXYZ(k,x*r-z*w,y,z*r+x*w);
      xyz.setXYZ(k+1,x*r+z*w,y,z*r-x*w);
      xyz.setXYZ(k+2,x*(r+3*w),y+w*7*(1-2*p),z*(r+3*w));
      rgba.setXYZW(k,.38,.78,.91,.72*flight);
      rgba.setXYZW(k+1,.9,.98,1,.89*flight);
      rgba.setXYZW(k+2,.62,.82,.88,.03);
    }
    xyz.needsUpdate=rgba.needsUpdate=true;
  }
  return {mesh,update};
}

// A tapered, turbulent column, emerging from between the upper and lower
// jaws. The leading edge propagates outwards, then the tail detaches as
// her teeth close. A fixed frame around the axis avoids twisting the foam.
function deluge(rank,lite) {
  const cols=lite?10:18, rows=lite?23:42;
  const mesh=waterMesh('TiamatFlood',cols,rows);
  const {position:xyz,color:rgba}=mesh.geometry.attributes;
  const side=new T.Vector3(), normal=new T.Vector3(), axis=new T.Vector3();
  function update(start,end,u,time) {
    const front=smooth(u,.49,.69), tail=smooth(u,.766,.931);
    axis.subVectors(end,start);
    const lift=min(.37,.17*hypot(axis.x,axis.z));
    if(hypot(axis.x,axis.z)>.001)side.set(axis.z,0,-axis.x).normalize();
    else side.set(1,0,0);
    normal.crossVectors(axis,side).normalize();
    for(let j=0;j<rows;j++){
      const f=j/(rows-1), p=tail+f*(front-tail);
      const bend=p*(1-p), w=p-4.1*time;
      const curl=sin(17*w+.47*sin(12*p-27*time));
      const x=start.x+axis.x*p+.048*bend*curl;
      const y=start.y+axis.y*p+4*lift*bend;
      const z=start.z+axis.z*p+.067*bend*cos(24*w);
      const radius=(.042+.008*rank+p*(.112+.028*rank))*(1+.072*curl+.051*cos(33*w));
      const coverage=pulse(f,-.01,.081,.942,1.01);
      for(let i=0;i<=cols;i++){
        const a=i*tau/cols, phase=a+.18*curl+.07*sin(38*w+a);
        const swell=cos(4*a+9*w+.5*curl)+.53*sin(7*a-16*w);
        const foam=sin(28*w+7*a+1.72*swell)+.6*sin(48*w+4*a+curl);
        const spray=sat((.84*foam+.56*swell-.63)*1.32);
        const r=radius*(1+.13*swell+.09*foam+.32*p*spray);
        const h=r*cos(phase), v=r*sin(phase);
        const k=i+j*(cols+1);
        xyz.setXYZ(k,x+side.x*h+normal.x*v,y+normal.y*v,z+side.z*h+normal.z*v);
        const light=sat(.38+.25*swell+.14*foam+.26*sin(a));
        const glint=.82*spray+.18*sat(1-abs(foam)*4);
        rgba.setXYZW(k,.006+.044*light+.91*glint,.036+.208*light+glint+.021*rank,
          .089+.20*light+glint,coverage*sat(.57+.19*swell+.49*spray));
      }
    }
    xyz.needsUpdate=rgba.needsUpdate=true;
  }
  return {mesh,update};
}

// The gallery operates in turntable space, the board in world space.
// Sample the moving jaw in head coordinates so a seek needs no previous frame.
function sea(model,rank,lite,ground,scene,gallery) {
  const head=model.getObjectByName('head')||model, jaw=head.getObjectByName('mouth');
  const map=glint(), source=shine(head,'TiamatThroat',0xa6faff,map);
  const rib=model.getObjectByName('body_03');
  const seam=rank>1&&rib?shine(rib,'TiamatSeam',0x20e4dd,map):null;
  if(seam)seam.position.set(0,0,.59);
  const wake=surf(rank,lite,false), lower=new T.Vector3();
  ground.add(wake.mesh);
  if(gallery){
    wake.mesh.scale.set(1.25,.55,1.25);
    wake.mesh.position.y=-.012;
  }else wake.mesh.renderOrder=-1;
  const start=new T.Vector3(), end=new T.Vector3();
  let jet=null, wave=null;
  function place(tile){
    if(!jet){
      jet=deluge(rank,lite);
      wave=surf(rank,lite,true);
      scene.add(jet.mesh,wave.mesh);
      if(gallery)wave.mesh.scale.set(.235,.52,.235);
    }
    wave.mesh.position.set(tile.x,0,tile.z);
    end.copy(wave.mesh.position);
    end.y=gallery?.05:.139;
    return wave.mesh.position;
  }
  function stop(){
    if(jet)jet.mesh.visible=wave.mesh.visible=false;
    source.visible=false;
    if(seam)seam.visible=false;
  }
  function update(t,u,elapsed,showWater,refresh,fade=1){
    const charge=pulse(u,.12,.53,.685,.806);
    source.position.set(0,-.14,.74);
    if(jaw)source.position.lerp(lower.set(0,.02,.67).applyQuaternion(jaw.quaternion).add(jaw.position),.467);
    source.visible=charge>.001;
    source.material.opacity=.91*charge;
    source.scale.setScalar(.62+charge*.52);
    if(seam){
      seam.visible=fade>.001;
      seam.scale.setScalar(1.31+.88*charge);
      seam.material.opacity=(rank===3?.38:.19)*(.27+.73*charge)*fade;
    }
    wake.mesh.visible=showWater && fade>.001;
    wake.mesh.material.opacity=fade;
    if(wake.mesh.visible && refresh)wake.update(t,charge);
    if(!jet)return;
    jet.mesh.visible=u>.49 && u<.931;
    if(jet.mesh.visible){
      source.getWorldPosition(start);
      if(gallery)scene.worldToLocal(start);
      jet.mesh.material.opacity=pulse(u,.49,.545,.855,.931);
      jet.update(start,end,u,t);
    }
    wave.mesh.visible=elapsed>=0 && elapsed<.58;
    if(wave.mesh.visible){
      wave.mesh.material.opacity=1-smooth(elapsed,.256,.58);
      wave.update(t,1-smooth(elapsed,.13,.485),elapsed);
    }
  }
  function dispose(){
    for(const o of [source,seam,wake.mesh,jet?.mesh,wave?.mesh])if(o){
      o.removeFromParent();
      if(!o.isSprite)o.geometry.dispose();
      o.material.dispose();
    }
    map.dispose();
  }
  return {source,place,stop,update,dispose};
}

export function seaGallery(model,rank,lite=false){
  const life=sea(model,rank,lite,model,model,true);
  life.place({x:0,z:[0,1.37,1.24,1.13][rank]});
  return {update(clip,t){
    const u=clip==='cast'?t:0;
    const fade=clip==='death'?1-smooth(t,.086,.648):1;
    life.update(t*(u?2.72:4),u,(u-.69)*2.72,true,true,fade);
  },dispose:life.dispose};
}

export function seaMotion(board,f,lite=false){
  const life=sea(f.body,f.star,lite,f.g,board.S,false);
  const rest=[0,1.4,2.01,2.37][f.star];
  let age=0,hit=.60,time=0,next=0;
  const api={active:false,source:life.source,tagHeight:rest,targetPoint:null,start,update,cancel,dispose};
  function cancel(){
    api.active=false;
    api.tagHeight=rest;
    api.targetPoint=null;
    life.stop();
    next=0;
  }
  function start(targets=[],impact=.60){
    cancel();
    const tile=targets[0]?.g?.position;
    if(!tile||board.still||f.dead||!(impact>0))return false;
    api.targetPoint=life.place(tile);
    api.active=true;
    age=0;
    hit=impact;
    return true;
  }
  function update(dt){
    if(api.active && (f.dead || board.still || !board.battle))cancel();
    if(!board.still)time+=dt;
    if(api.active){
      age+=dt;
      if(age>=hit+.58)cancel();
    }
    const u=api.active ? .69*age/hit : 0;
    if(u>=.931)api.targetPoint=null; // The last spray can settle while she turns.
    api.tagHeight=rest+.095*pulse(u,.19,.429,.498,.685);
    const refresh=api.active || time>=next;
    if(refresh)next=time+(lite?1/20:1/30);
    life.update(time,u,api.active?age-hit:-1,f.slot?.zone!=='bench',refresh,f.dead?0:1);
  }
  function dispose(){cancel();life.dispose()}
  update(0);
  return api;
}
