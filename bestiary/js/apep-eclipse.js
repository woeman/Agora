// The eclipsed disc stays behind the lifted head. Only the solar flare
// follows the bite, on the actual sun bone in the third rank.
import * as T from 'three';

const smooth = T.MathUtils.smoothstep;
const {PI, sin, cos} = Math;
const noise = i => {const x=sin(i*38.523+7.12)*12171.7;return x-Math.floor(x)};

// Bake the hairline streamers once. No screen pass, dynamic light, or
// changes to the stage exposure when two serpents cast simultaneously.
function lightMap(disc,lite) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=disc ? (lite?192:384) : 96;
  const c=canvas.getContext('2d'), r=canvas.width/4;
  c.translate(2*r,2*r);
  const wash=(x,y,radius,stops)=>{
    const g=c.createRadialGradient(x,y,0,x,y,radius);
    for(const [t,col] of stops)g.addColorStop(t,col);
    c.fillStyle=g;c.beginPath();c.arc(x,y,radius,0,2*PI);c.fill();
  };
  if(disc){
    wash(0,0,2*r,[[0,'#ffcc91'],[.51,'#fff4ce'],[.54,'#ffc579df'],[.61,'#ff9a4f5c'],[.78,'#fc60381d'],[1,'#f4652800']]);
    for(let j=0;j<360;j++){
      const a=j*PI/180+.014*noise(j), k=.55+.26*cos(a*5)+.16*cos(21*a);
      const length=r*(1+k*(.16+.71*noise(3*j)));
      c.beginPath();c.moveTo(r*cos(a),r*sin(a));
      c.lineTo(length*cos(a+.024),length*sin(a+.024));
      c.lineWidth=r*(.005+.02*noise(j+32));
      c.strokeStyle='rgba(255,215,160,'+k*(.13+.44*noise(j+49))+')';
      c.stroke();
    }
    wash(0,0,r,[[0,'#080811'],[.88,'#171017'],[.96,'#321d20'],[.992,'#a05927'],[1,'#fff4c6']]);
    wash(-r*.69,r*.73,r*.44,[[0,'#ffffde'],[.17,'#ffe493ab'],[1,'#fa832600']]);
  }else{
    wash(0,0,2*r,[[0,'#fff6d5'],[.14,'#ffbf67da'],[.38,'#ff691e7f'],[.73,'#de381625'],[1,'#cd421800']]);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function apepSun(model,rank,lite=false) {
  const root=model.getObjectByName('root') || model;
  const sun=root.getObjectByName('Ra');
  const head=root.getObjectByName('head') || root;
  function sprite(parent,name,disc){
    const o=new T.Sprite(new T.SpriteMaterial({
      map:lightMap(disc,lite),transparent:true,toneMapped:false,depthWrite:false,
      blending:disc ? T.NormalBlending : T.AdditiveBlending
    }));
    o.name=name;
    parent.add(o);
    return o;
  }
  const sky=sprite(root,'ApepEclipse',true);
  const flare=sprite(sun||head,'ApepSunfire',false);
  if(!sun)flare.position.set(0,-.27,.64);
  const width=[0,1.59,2.04,2.43][rank], height=[0,1.56,2.97,3.63][rank];
  function update(clip,u){
    const cast=clip==='cast', t=cast?u:0;
    const power=smooth(t,.045,.364)*(1-smooth(t,.558,.838));
    sky.visible=power>0;
    sky.position.set([0,-.45,.57,.56][rank],height-.26*(1-power),-.36);
    sky.scale.setScalar(width*(.71+.29*power));
    sky.material.opacity=power;
    sky.material.rotation=.38*t;
    flare.visible=!!sun||sky.visible;
    flare.scale.setScalar(1.34+.84*power);
    flare.material.opacity=(sun ? .42+.057*sin(u*PI*8) : 0)+power*.49;
  }
  update('idle',0);
  return {source:sun||flare,update,dispose(){
    for(const o of [sky,flare]){
      o.removeFromParent();
      o.material.map.dispose();o.material.dispose();
    }
  }};
}

// Apep blinds every rival. Follow the existing ability volley rather than
// querying targets, and never delay a subsequent basic attack in that batch.
export function eclipseMotion(board,f,lite) {
  const sun=apepSun(f.body,f.star,lite);
  // The isometric view projects the back of the coil above the low head.
  const rest=[0,1.43,2.00,2.17][f.star];
  let elapsed=0, duration=1.2;
  const api={active:false,tagHeight:rest,source:sun.source,start,update,cancel,dispose};
  function start(_targets,impact=.6){
    if(board.still||f.dead)return false;
    elapsed=0;duration=impact*2;
    api.active=true;
    return true;
  }
  function cancel(){
    api.active=false;api.tagHeight=rest;
    sun.update('idle',0);
  }
  function update(dt){
    if(f.dead||!board.battle||board.still){
      if(api.active)cancel();
      return;
    }
    if(!api.active){
      const action=f.active || f.acts?.idle;
      if(action && f.star===3)sun.update('idle',action.time/action.getClip().duration);
      return;
    }
    elapsed+=dt;
    if(elapsed>=duration){cancel();return}
    const u=elapsed/duration;
    sun.update('cast',u);
    api.tagHeight=rest+.26*smooth(u,.02,.34)*(1-smooth(u,.56,.92));
  }
  function dispose(){cancel();sun.dispose()}
  return api;
}
