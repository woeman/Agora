import {createPlunge} from './plunge.js';
import * as T from 'three';
import {createArch} from './arch.js';
import {createCourt} from './court.js';
import {createSaint} from './saint/idol.js';
import {createCity} from './city.js';
import {createTide} from './tide.js';
import {createShoals} from './shoals.js';
import {createWake} from './flow.js';
import {water} from './water.js';
export function createGate(renderer,q){
 const {sin,cos,max,min,PI}=Math,tau=PI*2;
 const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x)),mix=(x,y,u)=>x+(y-x)*u;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.08,140),size=new T.Vector2();
 const sun=new T.DirectionalLight(0xfff5d8,1.85),rim=new T.DirectionalLight(0x92eedd,1.21),sky=new T.HemisphereLight(0xbde8d9,0x224751,1.04);
 scene.background=new T.Color(0x153a40);scene.fog=new T.FogExp2(0x062330,.0129);
 sun.position.set(-6,12,6);rim.position.set(5,10,-11);scene.add(sky,sun,rim);
 const wake=createWake(q),film=water(renderer,q);
 const ticks=[createArch(scene,q),createCity(scene,q),createCourt(scene,q),createTide(scene,q),createShoals(scene,q),createSaint(scene,q)];
 const saint=scene.getObjectByName('Saint of the Drowned City'),court=scene.getObjectByName('The sunken processional court'),arc=scene.getObjectByName('The Processional Gate');
 court.position.set(4.91,.836,-1.27);court.scale.setScalar(.68);
 const plunge=createPlunge(scene,court,q);
 const look=new T.Vector3();
 const drift=new T.Vector3();
 function frame(t,dt,dive,pointer,settings={}){
  renderer.getDrawingBufferSize(size);const aspect=size.x/size.y;
  const {still=false,specimen=0,turn=0,pass=-1,blue=false}=settings;
  const phone=1-ease((aspect-.73)/.47),lift=mix(0,1,phone);
  let phase=(t+14.45)%47,wide=aspect>1.9;
  let rayPass=pass===1?settings.event/9:clamp((t%31.7-4.7)/10.6);
  let leviathan=pass===2?settings.event/14:clamp((phase-34)/13);
  if(pass===1)leviathan=0;if(pass===2)rayPass=0;
  let eclipse=ease((leviathan-.154)/.329)*(1-ease((leviathan-.577)/.273))*(1-dive)*(!specimen);
  if(still){eclipse=0;leviathan=0;rayPass=0}
  const float=still?0:1-dive;
  let sway=.192*sin(t*.19)+.076*cos(t*.408);
  let y=5.766+lift*.793+float*.127*sin(t*.243+.75);
  let x=lift*.31+float*sway;
  // Climb ever so slightly over the outer sill, then come to rest in the play position.
  const d=ease(dive),glide=ease(dive*1.169),bank=sin(d*PI),board=2*Math.atan(max(.431,.559/aspect))*180/PI;
  cam.fov=mix(mix(wide?40:43,Math.max(64,2*Math.atan(.243/aspect)*180/PI),phone),board,d)-bank*1.43;
  cam.aspect=aspect;cam.updateProjectionMatrix();
  cam.position.set(mix(x,4.91,glide)-.47*bank,mix(y,4.406,d)-.558*bank,mix(18+lift,4.306,d));
  look.set(mix(lift*6.02+(1-lift)*max(0,1.53-aspect)*3.82,4.91,glide)+bank*.61,
   mix(4.436-5.18*lift,.836,d)+bank*.45,-1.04*lift*(1-d)-bank*.84);
  // Quick Play's ascent (Will, Dec 18, second pass: the first rushed straight at the face and looked like a cartoon).
  // Now it plays like swimming: drift back a little, slowly; swim off to the left; kick upwards fast; the camera
  // rises into the bright light under the surface and, as it does, we turn over (a roll of the camera itself, no
  // painted swirl). title.js draws the light; the match page carries on the turn and fades from it into the court.
  const ascend=settings.ascend||0;
  let roll=0;
  if(ascend>0){
   const out=ease(ascend/.3),swim=ease((ascend-.2)/.38),up=ease((ascend-.5)/.32)**1.6,turn=ease((ascend-.62)/.38);
   const stroke=sin(ascend*tau*2.6)*swim*(1-up);                    // the slow pulse of each stroke
   drift.set(-3*swim,.15*out-.35*swim+.12*stroke+19*up,2.4*out-.5*swim);
   cam.position.add(drift);
   look.add(drift).add(new T.Vector3(-2.2*swim,-2.2*out*(1-up)+9*up,-2.5*up));     // look where we swim, a little down so the plain tops of the stonework stay out of frame, then up to the light
   cam.fov+=12*up;cam.updateProjectionMatrix();
   roll=-.16*swim*(1-up)+.05*stroke+2.6*turn**1.7;                  // lean into the swim, then turn over
  }
  cam.lookAt(look);cam.rotateZ(.0041*cos(.321*t)*float-.019*sin(d*tau)*bank+roll);
  cam.updateMatrixWorld(true);
  sun.intensity=(1.93+.241*sin(t*.657)+.193*cos(t*.273))*(1-.721*eclipse);
  sun.position.x=-6+1.61*cos(.417*t);rim.intensity=1.02+.16*sin(.338*t);
  sky.intensity=(1.06+.141*sin(.317*t))*(1-.411*eclipse);
  const f={cam,aspect,t,dt,pointer,dive:d,flow:wake.tex,ray:rayPass,rayPass,leviathan,eclipse,still,specimen,turn,blue,height:size.y};
  if(still)wake.clear();else wake.step(dt,pointer,aspect);
  f.fall=settings.fall||0;f.school=settings.school||0;plunge(f);
  settings.lens?.(cam);
  for(let update of ticks)update(f);
  saint.position.set(11.21+.16*phone,7.42,-11.35);saint.rotation.y=-.331;
  saint.scale.setScalar(5.22-phone*.781);
  arc.scale.y=1.+.397*phone;arc.position.y=-.274-2.239*phone;
  arc.scale.x=1.+.074*phone;
  arc.children[0].position.x+=1.75*phone;arc.children[1].position.x-=1.76*phone;
  film.paint(scene,f);
  return f;
 }
 return {frame,scene,cam,court,dispose(){
  wake.dispose();film.dispose();scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()});
 }};
}
