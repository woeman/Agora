import * as T from 'three';
import {createCourt} from './court.mjs';
import {actor,reachFor,haloMap} from './actors.mjs';
import {createSound,score} from './sound.mjs';
import {createWake} from './wake.mjs';
import {trial,defaults,groups,champions,windowMs,mix,fade,clamp} from './trials.mjs';

const $=id=>document.getElementById(id);
const canvas=$('court'),loading=$('loading');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer;
try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
}catch(e){
  $('loadLabel').textContent='This court requires WebGL 2. Open it in a hardware-accelerated browser.';
  throw e;
}
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.10;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.06,95);
const arena=createCourt(T,scene),map=haloMap(),wake=createWake(scene,map);
scene.add(new T.HemisphereLight(0xe3edff,0xb88568,1.36));
function light(colour,power,x,y,z){
  const l=new T.DirectionalLight(colour,power);
  l.position.set(x,y,z);scene.add(l);return l;
}
light(0xffddae,2.84,-3,5,3);
light(0x8bcaff,3.18,2,3,-4);
light(0xffab6d,1.25,4,1,2);
let settings={...defaults,mode:'orbit',orbiter:'Mushussu',opponent:'Manticore',rival:'Simurgh',advantage:-1},sim,cast=[],clock=0,paused=reduced,speed=1,manual=false;
let view=0,angle=0,tilt=0,drag,prev=0,dirty=true,audio,enabled=false,stop=0;
const cache=new Map(),bars=[],numbers=[];
const cameras=['Ringside','Tactical','Close'];
const frameTime=()=>Math.min(clock,sim.duration);
const deck=$('fighters');
let cues=[];
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,Math.sqrt(2150000/(w*h))));
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;
}
new ResizeObserver(resize).observe(canvas);
resize();
function portrait(name){
  const [cid,rank]=champions[name];
  const path=cid==='garuda'||cid==='anzu'?'art/portraits/'+cid+'.webp':
    cid==='peri'||cid==='pazuzu'||cid==='mushussu'?'art/portraits/'+cid+'-'+rank+'.jpg':'ranks/nocturne/'+cid+'-'+rank+'.webp';
  return '<span class="portrait"><img alt="" src="'+(globalThis.arenaPortrait?.(path)??'../../'+path)+'"></span>';
}
const icon=k=>'<svg aria-hidden="true"><use href="#'+k+'"/></svg>';
function switchPause(next){
  paused=next;
  if(paused)audio?.stop();
  $('toggle').innerHTML=icon(paused?'play':'pause');
  $('toggle').setAttribute('aria-label',paused?'Play':'Pause');
  prev=performance.now();dirty=true;
}
function line(id,text){if($(id).textContent!==text)$(id).textContent=text}
function groundStory(t){
  const [first,second]=sim.events;
  if(!sim.encounter){
    const h=sim.names[1];
    if(t<1400)return ['Ground orbit','Peri circles '+h+' with her feet on the court.'];
    if(t<2900)return ['Moonfire','Peri casts from the outer edge of her orbit.'];
    if(t<second.at)return ['Closing in','Watch the gap as Peri turns towards '+h+'.'];
    if(t<5900)return [h+' connects',h==='Ifrit'?'Ifrit reaches Peri with fire before she gets close.':'Peri passes within reach. '+h+' strikes on the inside turn.'];
    return ['Breaking away','Peri widens the circle and casts again.'];
  }
  const e=t<4210?first:second;
  const hunter=e.kind==='snap'||e.kind==='rake';
  if(t<1920)return sim.names.includes('Mushussu')?['The feint','Mushussu cuts across the court in short bursts.']:
    ['On the prowl','Manticore circles wide, looking for an open flank.'];
  if(t>4210&&t<5770)return ['Changing sides',second.from+' watches for an opening on the return pass.'];
  if(t>8340)return ['Breaking away','The fighters separate and reset their distance.'];
  if(hunter&&t<e.at-350)return e.kind==='snap'?
    ['The wait','Mushussu drops low and fixes his gaze on '+e.to+'.']:
    ['Ready to spring','Manticore sinks onto its haunches and waits.'];
  if(e.kind==='spell')return ['Moonfire','Peri keeps moving as she fires across the court.'];
  if(e.kind==='snap')return ['Snap and retreat','Mushussu darts in for a bite and recoils.'];
  if(e.kind==='rake')return ['Through the flank','Manticore rakes '+e.to+' and runs through to the far side.'];
  return ['Reading the turn',e.from+' catches '+e.to+' on the second pass.'];
}

function skyStory(t){
  const [f,h]=sim.names;
  if(t<1480)return ['Two take flight',f+' and '+h+' push off from opposite sides.'];
  if(t>=5550)return ['Back to earth','Both birds spread their wings to brake before touchdown.'];
  if(!sim.advantage){
    if(t<3220)return ['On a collision course','Both fliers commit with both feet.'];
    if(t<4200)return ['Talons locked','Both strikes land at the crossing point.'];
    return ['The break','The pair wheel apart and regain height.'];
  }
  const {from,to}=sim.events[0];
  if(t<2550)return ['The high line',from+' climbs above '+to+' before turning in.'];
  if(t<3220)return ['One foot forward',to+' reaches with one foot and keeps the other tucked.'];
  if(t<4280)return [from+' drives through',to+' loses height as the clash carries both birds '+(sim.advantage>0?'right.':'left.')];
  return ['Regaining height',to+' beats back up while '+from+' holds the high line.'];
}

function catchStory(t){
  const [f,h,g]=sim.names;
  if(t<1150)return ['Taking flight',f+' rises above the court. '+g+' holds position.'];
  if(t<2640)return ['Above the fray',g+' waits for '+f+' to come within reach.'];
  if(t<3600)return ['The dive',f+' leads with the beak and tucks both feet back.'];
  if(t<4280)return sim.caught?['Caught in flight',h+' catches '+f+' and twists towards the stone.']:
    ['The catch misses',f+' slips past the guard and finishes the dive.'];
  if(t<(sim.caught?4950:5350))return sim.caught?['Down on one wing',f+' crumples onto one wing. '+g+' closes in.']:
    ['A clean landing',f+' flares and lands under control.'];
  if(t<5830)return [g+' steps in',g==='Ifrit'?'Ifrit sends fire across the court.':g==='Fafnir'?'Fafnir lunges at the grounded '+f+'.':'Algol gets close enough to rake '+f+' with his claws.'];
  if(!sim.caught&&t<7030)return [f+' fights back','The clean landing leaves time for another strike.'];
  if(sim.caught&&t<6430)return ['Off balance',f+' beats unevenly and tries to get both feet under the body.'];
  if(t<(sim.caught?7540:7930))return ['Scramble for space',f+' scurries between the defenders.'];
  if(t<9640)return ['Back in the air',f+' clears the melee and climbs into a turn.'];
  return ['The return',f+' banks back into the court and lands.'];
}

function info(t){
  const label=sim.mode==='orbit'?groundStory(t):sim.mode==='sky'?skyStory(t):catchStory(t);
  line('title',label[0]);line('note',label[1]);
  const status=t<3600?'Interception':t>=7540?'Recovery':sim.caught?'Captured':'Escaped';
  line('chapter',sim.mode==='catch'?(manual?(t<3600?'Your catch':sim.caught?'On time':'Missed'):'Trial I')+
    '  ·  '+status:sim.mode==='orbit'?'Trial II  ·  Ground orbit':'Trial III  ·  Sky duel');
  const live=manual&&!Number.isFinite(sim.jump)&&t<3600;
  const go=live&&t>=windowMs.open&&t<=windowMs.close;
  $('cue').hidden=!live;
  if(live){
    line('prompt',go?'Intercept now':t<windowMs.open?'Wait for gold':'Too late');
    $('cue').style.setProperty('--cursor',100*clamp((t-2620)/1000)+'%');
  }
  $('take').classList.toggle('go',go);
  line('take',manual?live?'Intercept  ·  F':'Try again':'Time the catch');
  line('pass',!manual&&settings.launch===3240?'See a miss':'Auto catch');
}
function openPicker(i){
  const key=sim.mode==='orbit'?(i?'opponent':'orbiter'):i===0?'flier':sim.mode==='sky'?'rival':i===1?'hybrid':'ground';
  const k=key==='hybrid'?1:key==='ground'?2:sim.mode==='orbit'?3:0;
  line('role',key==='opponent'?'Choose an opponent':['Choose a flier','Choose an interceptor','Choose a ground fighter','Choose an orbiter'][k]);
  $('choices').replaceChildren();
  const options=key==='opponent'?[...groups[3],...groups[2]]:groups[k];
  for(const name of options){
    if(key==='opponent'&&settings.orbiter===name)continue;
    const btn=document.createElement('button');
    btn.setAttribute('aria-pressed',name===settings[key]);
    const movement={Peri:'Glide',Mushussu:'Dart in',Manticore:'Run through'};
    const role=movement[name]??(groups[2].includes(name)?'Reach '+(name==='Ifrit'?2:1):k===1?'Hybrid':'Pure wing');
    btn.innerHTML=portrait(name)+name+'<small>'+role+'</small>';
    btn.onclick=()=>{
      $('picker').close();
      if(name===settings[key])return;
      if(key==='flier'&&name===settings.rival)settings.rival=settings.flier;
      if(key==='rival'&&name===settings.flier)settings.flier=settings.rival;
      if(key==='orbiter'&&name===settings.opponent)settings.opponent=settings.orbiter;
      settings[key]=name;loadTrial();
    };
    $('choices').append(btn);
  }
  $('picker').showModal();
}

function patterns(){
  const menu=$('patterns');
  menu.replaceChildren();menu.hidden=sim.mode==='catch';
  if(menu.hidden)return;
  function choice(title,selected,action){
    const btn=document.createElement('button');
    btn.textContent=title;
    if(selected!==null)btn.setAttribute('aria-pressed',selected);
    btn.onclick=action;
    menu.append(btn);
  }
  if(sim.mode==='sky'){
    for(const lead of [1,0,-1]){
      const label=lead===0?'Even':sim.names[lead===1?0:1]+' leads';
      choice(label,settings.advantage===lead,()=>{
        settings.advantage=lead;compile();patterns();rewind();
      });
    }
  }else{
    const presets=[['Mushussu','Manticore'],['Peri','Mushussu'],['Peri','Manticore'],['Peri','Algol']];
    const current=presets.findIndex(([a,b])=>settings.orbiter===a&&settings.opponent===b);
    const select=([a,b])=>{settings.orbiter=a;settings.opponent=b;loadTrial()};
    choice('Beast duel',current===0,()=>select(presets[0]));
    choice('Peri’s orbit',current===3,()=>select(presets[3]));
    choice('Next pair',null,()=>select(presets[(current+1)%presets.length]));
  }
}
function buildBars(){
  deck.replaceChildren();bars.length=0;
  sim.names.forEach((name,i)=>{
    const btn=document.createElement('button');
    btn.className='fighter';
    btn.setAttribute('aria-label','Change '+name);
    btn.innerHTML=portrait(name)+'<span class="name">'+name+'</span><span><span class="health"><i></i></span><small></small></span>'+icon('drop');
    btn.onclick=()=>openPicker(i);
    deck.append(btn);
    bars.push([btn.querySelector('i'),btn.querySelector('small')]);
  });
  $('tactic').hidden=sim.mode!=='catch';patterns();
  for(const btn of document.querySelectorAll('nav button'))btn.setAttribute('aria-pressed',btn.dataset.mode===sim.mode);
}
function compile(){
  audio?.stop();
  sim=trial(settings);cues=score(sim);
  $('scrub').max=sim.duration;line('length',(sim.duration/1000).toFixed(2));
  $('marks').replaceChildren();$('numbers').replaceChildren();numbers.length=0;
  let last=-1;
  for(const e of sim.events){
    if(e.at!==last){
      const mark=document.createElement('i');
      mark.style.left=100*e.at/sim.duration+'%';
      $('marks').append(mark);last=e.at;
    }
    if(!e.damage)continue;
    const n=document.createElement('span');n.textContent='−'+e.damage;$('numbers').append(n);numbers.push([e,n]);
  }
  dirty=true;
}
async function loadTrial(){
  if(manual)settings.launch=null;
  compile();clock=stop=0;loading.hidden=false;
  line('loadLabel',sim.names.join('   ·   '));
  try{
    const list=await Promise.all(sim.names.map(async name=>{
      if(!cache.has(name))cache.set(name,await actor(name,map));
      return cache.get(name);
    }));
    for(const a of cast)a.group.removeFromParent();
    cast=list;
    for(const a of cast)scene.add(a.group);
    // Keep only one spare model for quick comparisons on phones.
    for(const [name,a] of cache)if(cache.size>cast.length+1&&!cast.includes(a)){
      a.dispose();cache.delete(name);
    }
    buildBars();resize();render();
    loading.hidden=true;switchPause(false);
  }catch(error){
    console.error(error);line('loadLabel','The court could not load. '+error.message);$('retry').hidden=false;
  }
}
function shoot(t,units){
  const ratio=camera.aspect,catching=sim.mode==='catch',orbiting=sim.mode==='orbit';
  const low=view!==1,close=view===2;
  const dive=catching?fade(t,2300,3780)*(1-fade(t,5350,7350)):
    orbiting?0:fade(t,1930,3200)*(1-fade(t,3500,5400));
  const altitude=Math.max(...units.map(u=>u.height));
  const spread=sim.mode==='sky'?fade(t,990,1940)*(1-fade(t,2440,3170)):0;
  const split=sim.mode==='sky'?fade(t,3290,4060)*(1-fade(t,4830,5700)):0;
  const height=orbiting?.82:catching?.80+altitude*.60:.80+(units[0].height+units[1].height)*.47;
  const clash=sim.encounter?Math.max(...[3170,7030].map(ms=>
    fade(t,ms-1000,ms)*(1-fade(t,ms+160,ms+1230)))):0;
  const centre=(units[0].x+units[1].x)*.5;
  const escape=catching?fade(t,6120,7860)*(1-fade(t,9160,11100)):0;
  const follow=sim.mode==='sky'?.80*centre:sim.encounter?(.12+.36*clash)*centre:0;
  const focus=new T.Vector3(catching?mix(mix(-.43,0,dive),units[0].x*.46,escape):follow,height,0);
  // Fit the action to the narrower axis. Let the spectator at the
  // edge leave the frame briefly while the camera follows the grab.
  const midair=fade(t,2800,3560)*(1-fade(t,3810,4500));
  const width=orbiting?(sim.encounter?9.8-3.88*clash:8.1):
    catching?mix(8.6,8.1,dive)-3.15*midair:mix(8.45,5.8,dive)+2.5*spread+1.05*split;
  const horizontal=width/(2*Math.tan(camera.fov*Math.PI/360));
  const beasts=sim.names.includes('Mushussu')&&sim.names.includes('Manticore');
  const radius=Math.max(horizontal/ratio,low?
    mix(orbiting?9.95:9.65,catching?7.78:7.28,dive)-(beasts?2.85:2.57)*clash+
      1.84*spread+3.35*split:11.8)*(close?.81:1);
  // Keep the first leap in profile. Move around the shoulder to show
  // the rake as the lion runs through to the opposite flank.
  const sweep=beasts?.29-.29*Math.cos((t-3010)*Math.PI*2/sim.duration):
    sim.mode==='sky'?(sim.advantage?-.43*sim.advantage*split:.31*Math.sin(t*.0016)*split):
    .09*Math.sin(t*.00069);
  const theta=angle+(reduced?0:sweep);
  const elevation=Math.min(1.3,Math.max(.09,(low?(orbiting?
    sim.encounter?.48-.18*clash+.25*fade(t,4400,6280)*clash:.40:
    .226-.115*split):.83)+tilt));
  const r=radius*Math.cos(elevation);
  camera.position.set(focus.x+r*Math.sin(theta),focus.y+radius*Math.sin(elevation),r*Math.cos(theta));
  const age=(t-4280)/1000;
  if(catching&&sim.caught&&!reduced&&age>=0&&age<.38){
    const amplitude=.064*(1-age/.38)**2;
    camera.position.y+=amplitude*Math.sin(84*age);
    focus.x+=amplitude*Math.cos(66*age);
  }
  if(!reduced)for(const e of sim.events){
    const elapsed=t-e.at;
    if(elapsed<0||elapsed>185||!['rake','snap','clash'].includes(e.kind))continue;
    const k=(e.kind==='snap'?.026:.042)*(1-elapsed/185)**2;
    focus.x+=k*Math.sin(elapsed*.066);
    camera.position.y+=k*Math.sin(elapsed*.082);
    break;
  }
  camera.lookAt(focus);camera.updateMatrixWorld();
}
function render(){
  const t=frameTime(),units=sim.poseAt(t);
  shoot(t,units);
  for(const [i,u] of units.entries()){
    cast[i].pose(u,t,sim.mode);
    bars[i][0].style.transform='scaleX('+u.hp/u.maxhp+')';
    const hp=u.hp+' / '+u.maxhp;
    if(bars[i][1].textContent!==hp)bars[i][1].textContent=hp;
  }
  if(sim.mode==='catch'){
    const reach=sim.caught?fade(t,Math.max(3330,sim.jump),3600)*(1-fade(t,4280,4570)):units[1].leap*.55;
    reachFor(cast[1],cast[0],reach);
  }
  arena.update(t/1000);
  wake(t,sim,units,camera);
  for(const [e,n] of numbers){
    const life=(t-e.at)/720;n.hidden=life<0||life>1;
    if(n.hidden)continue;
    const point=new T.Vector3(e.x,e.y+1.31+life*.53,e.z).project(camera);
    n.style.left=(point.x+1)*50+'%';n.style.top=(1-point.y)*50+'%';
    n.style.opacity=1-fade(life,.48,1);
  }
  $('scrub').value=t;$('scrub').style.setProperty('--pct',100*t/sim.duration+'%');
  line('clock',(t/1000).toFixed(2));info(t);
  renderer.render(scene,camera);
  dirty=false;
}
function rewind(){
  audio?.stop();
  if(manual){settings.launch=null;compile()}
  stop=clock=0;switchPause(false);
}
function take(){
  if(sim.mode!=='catch')return;
  if(!manual||clock>=3600||settings.launch!=null){manual=true;rewind();return}
  settings.launch=clock;compile();switchPause(false);
}
function frame(at){
  requestAnimationFrame(frame);
  if(!loading.hidden||document.hidden||document.querySelector('dialog[open]')){prev=at;return}
  const dt=clamp((at-prev)/90)*90;prev=at;
  if(!paused){
    const before=clock;
    if(stop>0)stop-=dt;
    else{
      const slow=manual&&clock>2600&&clock<3600&&settings.launch==null?.4:1;
      clock+=dt*speed*slow;
      if(enabled)for(const [time,key] of cues)if(time>before&&time<=clock)audio.play(key);
      for(const e of sim.events)if(e.at>before&&e.at<=clock){
        if(!reduced&&['slam','catch','clash','rake','snap'].includes(e.kind)){
          stop=e.kind==='slam'?95:60;clock=e.at;
        }
      }
      if(clock>sim.duration+520){
        if(manual)switchPause(true);
        else clock=0;
      }
    }
  }
  if(!paused||dirty)render();
}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{
  if(b.dataset.mode===settings.mode)return;
  settings.mode=b.dataset.mode;manual=false;settings.launch=3240;loadTrial();
};
function seek(t){
  switchPause(true);clock=t;stop=0;
}
const scrub=$('scrub');
scrub.oninput=()=>seek(Number(scrub.value));
// Snap a tap near a diamond to the exact impact. Dragging and the
// arrow keys still give access to individual 10 ms samples.
let tap;
scrub.onpointerdown=e=>tap=e.clientX;
scrub.onpointercancel=()=>tap=null;
scrub.onpointerup=e=>{
  if(tap==null||Math.abs(e.clientX-tap)>4)return;
  tap=null;
  const rect=scrub.getBoundingClientRect();
  let best=8,at;
  for(const event of sim.events){
    const gap=Math.abs(rect.x+7+(rect.width-14)*event.at/sim.duration-e.clientX);
    if(gap<best){best=gap;at=event.at}
  }
  if(at!=null)seek(at);
};
$('toggle').onclick=()=>paused&&clock>=sim.duration?rewind():switchPause(!paused);
$('reset').onclick=rewind;
$('take').onclick=take;
$('pass').onclick=()=>{
  settings.launch=manual||settings.launch!==3240?3240:2940;manual=false;compile();rewind();
};
$('camera').onclick=()=>{
  angle=tilt=0;view=(view+1)%3;$('camera').querySelector('span').textContent=cameras[view];dirty=true;
};
$('speed').onclick=()=>{
  speed=speed===1?.5:speed===.5?.25:1;
  line('speed',speed+'×');
};
$('help').onclick=()=>$('guide').showModal();
$('audio').onclick=()=>{
  audio??=createSound();
  enabled=!enabled;
  if(enabled)audio.resume();else audio.stop();
  $('audio').setAttribute('aria-pressed',enabled);$('audio').innerHTML=icon(enabled?'speaker':'quiet');
};
$('retry').onclick=()=>location.reload();
for(const dialog of document.querySelectorAll('dialog'))dialog.onclick=e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
};
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle,tilt};
};
canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  angle=drag.angle-(e.clientX-drag.x)*.008;
  tilt=drag.tilt+(e.clientY-drag.y)*.005;dirty=true;
};
canvas.onlostpointercapture=()=>drag=null;
document.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.altKey||e.ctrlKey||!loading.hidden||document.querySelector('dialog[open]'))return;
  if(e.code==='BracketLeft'||e.code==='BracketRight'){
    e.preventDefault();
    const next=e.code==='BracketRight';
    const event=next?sim.events.find(v=>v.at>clock):[...sim.events].reverse().find(v=>v.at<clock);
    seek(event?.at??(next?sim.duration:0));return;
  }
  const id={Space:'toggle',KeyR:'reset',KeyC:'camera',KeyS:'speed',KeyF:'take'}[e.code];
  if(id){e.preventDefault();$(id).click()}
});
document.addEventListener('visibilitychange',()=>{prev=performance.now();if(document.hidden)audio?.stop()});
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();loading.hidden=false;line('loadLabel','The graphics context was lost.');$('retry').hidden=false;
});
loadTrial().then(()=>{if(reduced)switchPause(true);requestAnimationFrame(frame)});
